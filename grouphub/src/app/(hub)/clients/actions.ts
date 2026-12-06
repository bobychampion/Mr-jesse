"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { activity, client, clientContact, contract, contractStatusEnum, enquiry, type ContractStatus } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageClients, loadClient, loadContract } from "@/lib/clients";
import { canSeeEnquiry, seesAllEnquiries } from "@/lib/enquiries";
import { driveField } from "@/lib/drive";
import { parseNaira } from "@/lib/compliance-meta";
import type { FormState } from "@/components/form-bits";

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const str = (form: FormData, k: string, max = 200) => String(form.get(k) ?? "").trim().slice(0, max);
const opt = (form: FormData, k: string, max = 200) => str(form, k, max) || null;
const optDate = (form: FormData, k: string) => {
  const v = str(form, k);
  return v === "" ? null : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
};
const log = (userId: string, companyId: string, action: string, target: string, clientId: string) =>
  db.insert(activity).values({ userId, companyId, action, target, meta: { clientId } });

function readClient(form: FormData) {
  const name = str(form, "name");
  if (name.length < 2) return { error: "Enter the client’s name." };
  const email = opt(form, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Check the email address." };
  return { data: { name, sector: opt(form, "sector", 100), address: opt(form, "address"), phone: opt(form, "phone", 40), email, website: opt(form, "website"), notes: opt(form, "notes", 2000) } };
}

export async function saveClient(id: string | null, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const existing = id ? await loadClient(viewer, id) : null;
  if (id && !existing) return { error: "You can’t change this client." };
  const companyId = existing?.c.companyId ?? str(form, "companyId");
  if (!canManageClients(roleIn(viewer, companyId))) return { error: "Choose one of your companies.", fields: echo(form) };
  const r = readClient(form);
  if (!r.data) return { error: r.error, fields: echo(form) };

  let clientId: string;
  if (existing) {
    await db.update(client).set(r.data).where(eq(client.id, existing.c.id));
    clientId = existing.c.id;
  } else {
    const [row] = await db
      .insert(client)
      .values({ ...r.data, companyId, createdBy: viewer.user.id })
      .returning({ id: client.id });
    clientId = row.id;
    // From an enquiry: link it, and keep the person who wrote in as the first contact.
    const enquiryId = str(form, "enquiryId");
    if (enquiryId) {
      const [e] = await db.select().from(enquiry).where(and(eq(enquiry.id, enquiryId), eq(enquiry.companyId, companyId)));
      if (e && canSeeEnquiry(viewer, e)) {
        await db.update(enquiry).set({ clientId }).where(eq(enquiry.id, e.id));
        await db.insert(clientContact).values({ clientId, name: e.name, email: e.email, phone: e.phone });
      }
    }
  }
  await log(viewer.user.id, companyId, existing ? "client.update" : "client.add", r.data.name, clientId);
  revalidatePath("/clients");
  redirect(`/clients/${clientId}${existing ? "" : "?added=1"}`);
}

export async function archiveClient(id: string) {
  const viewer = await getViewer();
  const found = await loadClient(viewer, id);
  if (!found) return;
  await db.update(client).set({ archivedAt: new Date() }).where(eq(client.id, id));
  await log(viewer.user.id, found.c.companyId, "client.archive", found.c.name, id);
  revalidatePath("/clients");
  redirect("/clients?archived=1");
}

export async function addContact(clientId: string, _: FormState, form: FormData): Promise<FormState> {
  const found = await loadClient(await getViewer(), clientId);
  if (!found) return { error: "You can’t change this client." };
  const name = str(form, "name", 120);
  if (name.length < 2) return { error: "Enter the person’s name.", fields: echo(form) };
  await db.insert(clientContact).values({ clientId, name, role: opt(form, "role", 100), email: opt(form, "email", 200), phone: opt(form, "phone", 40) });
  revalidatePath(`/clients/${clientId}`);
  return undefined;
}

export async function removeContact(clientId: string, contactId: string) {
  const found = await loadClient(await getViewer(), clientId);
  if (!found) return;
  await db.delete(clientContact).where(and(eq(clientContact.id, contactId), eq(clientContact.clientId, clientId)));
  revalidatePath(`/clients/${clientId}`);
}

/** Add a contract to a client (contractId null) or change one. */
export async function saveContract(clientId: string, contractId: string | null, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const found = await loadClient(viewer, clientId);
  if (!found) return { error: "You can’t change this client." };
  if (contractId && !(await loadContract(viewer, contractId))) return { error: "You can’t change this contract." };
  const title = str(form, "title");
  if (title.length < 2) return { error: "Give the contract a title.", fields: echo(form) };
  const startsOn = optDate(form, "startsOn");
  const endsOn = optDate(form, "endsOn");
  if (startsOn === undefined || endsOn === undefined) return { error: "Choose valid dates.", fields: echo(form) };
  if (startsOn && endsOn && endsOn < startsOn) return { error: "The end date is before the start date.", fields: echo(form) };
  const valueText = str(form, "value");
  const valueKobo = valueText ? parseNaira(valueText) : null;
  if (valueKobo !== null && Number.isNaN(valueKobo)) return { error: "Enter the value as a number, e.g. 12,500,000.", fields: echo(form) };
  const status = str(form, "status") as ContractStatus;
  if (!contractStatusEnum.enumValues.includes(status)) return { error: "Choose the status.", fields: echo(form) };
  const link = driveField(form, "driveUrl");
  if (link.error) return { error: link.error, fields: echo(form) };
  const values = { title, startsOn, endsOn, valueKobo, status, driveUrl: link.url, notes: opt(form, "notes", 2000) };
  if (contractId) await db.update(contract).set(values).where(eq(contract.id, contractId));
  else await db.insert(contract).values({ ...values, clientId, companyId: found.c.companyId, createdBy: viewer.user.id });
  await log(viewer.user.id, found.c.companyId, contractId ? "contract.update" : "contract.add", title, clientId);
  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}#contracts`);
}

/** Link an enquiry to an existing client. */
export async function linkEnquiry(enquiryId: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const [e] = await db.select().from(enquiry).where(eq(enquiry.id, enquiryId));
  if (!e || !seesAllEnquiries(roleIn(viewer, e.companyId))) return { error: "You can’t change this enquiry." };
  const found = await loadClient(viewer, str(form, "clientId"));
  if (!found || found.c.companyId !== e.companyId) return { error: "Choose a client of the same company." };
  await db.update(enquiry).set({ clientId: found.c.id }).where(eq(enquiry.id, enquiryId));
  revalidatePath(`/enquiries/${enquiryId}`);
  revalidatePath(`/clients/${found.c.id}`);
  return undefined;
}
