"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { notifyAssigned } from "@/lib/notify";
import { db } from "@/db/client";
import { activity, enquiry, enquiryEvent, enquiryStatusEnum, membership, type EnquiryStatus } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canSeeEnquiry, seesAllEnquiries } from "@/lib/enquiries";

async function load(id: string) {
  const viewer = await getViewer();
  const [e] = await db.select().from(enquiry).where(eq(enquiry.id, id));
  if (!e || !canSeeEnquiry(viewer, e)) throw new Error("Not found");
  return { viewer, e, manager: seesAllEnquiries(roleIn(viewer, e.companyId)) };
}

const done = (id: string) => {
  revalidatePath(`/enquiries/${id}`);
  revalidatePath("/enquiries");
  revalidatePath("/");
};

export async function setStatus(id: string, status: EnquiryStatus) {
  if (!enquiryStatusEnum.enumValues.includes(status)) return;
  const { viewer, e, manager } = await load(id);
  // Only managers can mark spam (it hides the enquiry from everyone's inbox).
  if ((status === "spam" || e.status === "spam") && !manager) return;
  if (status === e.status) return;
  await db.transaction(async (tx) => {
    await tx.update(enquiry).set({ status }).where(eq(enquiry.id, id));
    await tx.insert(enquiryEvent).values({ enquiryId: id, userId: viewer.user.id, kind: "status", meta: { from: e.status, to: status } });
    await tx.insert(activity).values({ userId: viewer.user.id, companyId: e.companyId, action: `enquiry.${status}`, target: e.name, meta: { enquiryId: id } });
  });
  done(id);
}

export async function assign(id: string, userId: string) {
  const { viewer, e, manager } = await load(id);
  if (!manager) return;
  const to = userId || null;
  if (to) {
    const [m] = await db.select({ id: membership.id }).from(membership).where(and(eq(membership.userId, to), eq(membership.companyId, e.companyId)));
    if (!m) return;
  }
  if (to === e.assignedTo) return;
  await db.transaction(async (tx) => {
    await tx.update(enquiry).set({ assignedTo: to }).where(eq(enquiry.id, id));
    await tx.insert(enquiryEvent).values({ enquiryId: id, userId: viewer.user.id, kind: "assign", meta: { to } });
  });
  if (to) after(() => notifyAssigned(id, to, viewer.user.id));
  done(id);
}

export async function addNote(id: string, _: unknown, form: FormData): Promise<{ error?: string; ok?: number }> {
  const { viewer } = await load(id);
  const text = String(form.get("note") ?? "").trim();
  if (!text) return { error: "Write something first." };
  if (text.length > 4000) return { error: "That note is too long." };
  await db.insert(enquiryEvent).values({ enquiryId: id, userId: viewer.user.id, kind: "note", body: text });
  done(id);
  return { ok: Date.now() };
}
