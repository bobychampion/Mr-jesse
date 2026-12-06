"use server";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { activity, company, membership, staff, staffFile, user } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canControlAccount, canManageStaff, createAccount, loadStaff, removeFromCompany, setPassword, temporaryPassword } from "@/lib/staff";
import { fileKinds } from "@/lib/staff-meta";
import { discardStored, saveUpload, UploadError, type StoredFile } from "@/lib/storage";

export type StaffFormState = { error?: string; fields?: Record<string, string> } | undefined;
export type AccessState = { error?: string; ok?: string; password?: string; email?: string } | undefined;

const optionalDate = z
  .string()
  .trim()
  .transform((v) => v || null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date");
const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

const details = z.object({
  name: z.string().trim().min(2, "Enter the person’s full name").max(120),
  jobTitle: optional(120),
  department: optional(120),
  phone: optional(40),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .refine((v) => !v || z.email().safeParse(v).success, "The work email doesn’t look right")
    .transform((v) => v || null),
  startDate: optionalDate,
  birthday: optionalDate,
  nextOfKinName: optional(120),
  nextOfKinPhone: optional(40),
  notes: optional(2000),
});

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const fileFrom = (form: FormData, name: string) => {
  const f = form.get(name);
  return f instanceof File && f.size > 0 ? f : null;
};

async function store(file: File, companyId: string, imagesOnly = false): Promise<StoredFile | string> {
  const [c] = await db.select({ slug: company.slug }).from(company).where(eq(company.id, companyId));
  try {
    const saved = await saveUpload(file, `${c?.slug ?? "misc"}-staff`);
    if (imagesOnly && !saved.mimeType.startsWith("image/")) {
      await discardStored(saved.filePath);
      return "The photo must be a JPG, PNG or WebP picture.";
    }
    return saved;
  } catch (e) {
    if (e instanceof UploadError) return e.message;
    throw e;
  }
}

const log = (userId: string, companyId: string, action: string, target: string, staffId: string) =>
  db.insert(activity).values({ userId, companyId, action, target, meta: { staffId } });

/** Add a staff record, or update one (id given). */
export async function saveStaff(id: string | null, _: StaffFormState, form: FormData): Promise<StaffFormState> {
  const viewer = await getViewer();
  const existing = id ? await loadStaff(viewer, id) : null;
  if (id && !existing) return { error: "You can’t edit this staff record." };
  const companyId = existing?.s.companyId ?? String(form.get("companyId") ?? "");
  if (!canManageStaff(roleIn(viewer, companyId))) return { error: "Only the owner or an admin of that company can add staff.", fields: echo(form) };

  const s = (k: string) => String(form.get(k) ?? "");
  const parsed = details.safeParse(Object.fromEntries(Object.keys(details.shape).map((k) => [k, s(k)])));
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: echo(form) };

  const photo = fileFrom(form, "photo");
  const stored = photo ? await store(photo, companyId, true) : null;
  if (typeof stored === "string") return { error: stored, fields: echo(form) };
  const photoFields = stored
    ? { photoPath: stored.filePath, photoMime: stored.mimeType }
    : form.get("removePhoto") === "on"
      ? { photoPath: null, photoMime: null }
      : {};

  let staffId: string;
  try {
    if (existing) {
      await db.update(staff).set({ ...parsed.data, ...photoFields }).where(eq(staff.id, existing.s.id));
      staffId = existing.s.id;
    } else {
      const [row] = await db
        .insert(staff)
        .values({ ...parsed.data, ...photoFields, companyId, createdBy: viewer.user.id })
        .returning({ id: staff.id });
      staffId = row.id;
    }
  } catch (e) {
    if (stored) await discardStored(stored.filePath);
    throw e;
  }
  // The old photo goes once it has been replaced or removed.
  if (existing?.s.photoPath && "photoPath" in photoFields) await discardStored(existing.s.photoPath).catch(() => {});
  await log(viewer.user.id, companyId, existing ? "staff.update" : "staff.add", parsed.data.name, staffId);
  revalidatePath("/staff");
  redirect(`/staff/${staffId}${existing ? "" : "?added=1"}`);
}

/** Upload a CV, ID or certificate. */
export async function uploadStaffFile(id: string, _: StaffFormState, form: FormData): Promise<StaffFormState> {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found) return { error: "You can’t add files to this record." };
  const kind = String(form.get("kind") ?? "");
  if (!fileKinds.some((k) => k.id === kind)) return { error: "Choose what kind of file this is." };
  const file = fileFrom(form, "file");
  if (!file) return { error: "Choose the file to upload.", fields: echo(form) };
  const stored = await store(file, found.s.companyId);
  if (typeof stored === "string") return { error: stored, fields: echo(form) };
  try {
    await db.insert(staffFile).values({ ...stored, staffId: id, kind, uploadedBy: viewer.user.id });
  } catch (e) {
    await discardStored(stored.filePath);
    throw e;
  }
  await log(viewer.user.id, found.s.companyId, "staff.file_upload", found.s.name, id);
  revalidatePath(`/staff/${id}`);
  redirect(`/staff/${id}?uploaded=1#files`);
}

export async function deleteStaffFile(fileId: string) {
  const viewer = await getViewer();
  const [f] = await db.select().from(staffFile).where(eq(staffFile.id, fileId));
  if (!f) return;
  const found = await loadStaff(viewer, f.staffId);
  if (!found) return;
  await db.delete(staffFile).where(eq(staffFile.id, fileId));
  await discardStored(f.filePath).catch(() => {});
  await log(viewer.user.id, found.s.companyId, "staff.file_delete", found.s.name, found.s.id);
  revalidatePath(`/staff/${found.s.id}`);
}

/* ------------------------------------------------------------------ */
/* Hub access                                                          */
/* ------------------------------------------------------------------ */

const grantable = (viewerRole: string) => (viewerRole === "owner" ? ["staff", "accountant", "admin"] : ["staff", "accountant"]);

/**
 * Give a staff member a Hub sign-in for this company. New people get a
 * temporary password, shown once to the person giving access; someone who
 * already has a Hub account (from another company) keeps their password.
 */
export async function grantAccess(id: string, _: AccessState, form: FormData): Promise<AccessState> {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found) return { error: "You can’t change this person’s access." };
  if (found.s.status === "exited") return { error: "This person has left. Mark them as active first." };
  if (found.hubRole) return { error: "They already have access." };
  const role = String(form.get("role") ?? "");
  if (!grantable(found.viewerRole).includes(role)) return { error: "Choose what they can do in the Hub." };
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!z.email().safeParse(email).success) return { error: "Enter the email address they will sign in with." };

  const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  const [other] = taken ? await db.select({ id: staff.id }).from(staff).where(and(eq(staff.companyId, found.s.companyId), eq(staff.userId, taken.id))) : [];
  if (other && other.id !== id) return { error: "That email already belongs to another staff record in this company." };

  let password: string | undefined;
  let userId = taken?.id;
  if (!userId) {
    password = temporaryPassword();
    userId = await createAccount(found.s.name, email, password);
  }
  await db.transaction(async (tx) => {
    await tx
      .insert(membership)
      .values({ userId: userId!, companyId: found.s.companyId, role: role as "staff", jobTitle: found.s.jobTitle })
      .onConflictDoUpdate({ target: [membership.userId, membership.companyId], set: { role: role as "staff" } });
    await tx
      .update(staff)
      .set({ userId, email: found.s.email ?? email })
      .where(eq(staff.id, id));
  });
  await log(viewer.user.id, found.s.companyId, "staff.access_grant", found.s.name, id);
  // No revalidatePath here: refreshing now would replace the form before the
  // one-time password is shown. The form refreshes the page when "Done" is clicked.
  return password
    ? { password, email }
    : { ok: `${found.s.name} already had a Hub account, so they sign in with their usual password. They can now see ${found.company.shortName}.` };
}

export async function changeRole(id: string, _: AccessState, form: FormData): Promise<AccessState> {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found?.s.userId || !found.hubRole) return { error: "This person has no Hub access." };
  const role = String(form.get("role") ?? "");
  if (!grantable(found.viewerRole).includes(role)) return { error: "You can’t give that role." };
  if (found.hubRole === "owner" || found.s.userId === viewer.user.id) return { error: "You can’t change this person’s role." };
  if (found.hubRole === "admin" && found.viewerRole !== "owner") return { error: "Only the owner can change an admin’s role." };
  await db
    .update(membership)
    .set({ role: role as "staff" })
    .where(and(eq(membership.userId, found.s.userId), eq(membership.companyId, found.s.companyId)));
  await log(viewer.user.id, found.s.companyId, "staff.role", found.s.name, id);
  revalidatePath(`/staff/${id}`);
  return { ok: "Role changed." };
}

export async function resetPassword(id: string): Promise<AccessState> {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found?.s.userId || !found.account) return { error: "This person has no Hub access." };
  if (!(await canControlAccount(viewer, found.s.userId))) return { error: "You can’t reset this person’s password. Ask the owner." };
  const password = temporaryPassword();
  await setPassword(found.s.userId, password);
  await log(viewer.user.id, found.s.companyId, "staff.password_reset", found.s.name, id);
  return { password, email: found.account.email };
}

export async function removeAccess(id: string) {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found?.s.userId || !found.hubRole) return;
  if (found.hubRole === "owner" || found.s.userId === viewer.user.id) return;
  if (found.hubRole === "admin" && found.viewerRole !== "owner") return;
  await removeFromCompany(found.s.userId, found.s.companyId);
  await log(viewer.user.id, found.s.companyId, "staff.access_remove", found.s.name, id);
  revalidatePath(`/staff/${id}`);
  redirect(`/staff/${id}?removed=1`);
}

/** Someone has left: mark the record exited and take away their Hub access to this company in one go. */
export async function exitStaff(id: string, _: StaffFormState, form: FormData): Promise<StaffFormState> {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found) return { error: "You can’t change this staff record." };
  if (found.s.userId === viewer.user.id || found.hubRole === "owner") return { error: "You can’t mark yourself or the owner as exited." };
  if (found.hubRole === "admin" && found.viewerRole !== "owner") return { error: "Only the owner can mark an admin as exited." };
  const on = optionalDate.safeParse(String(form.get("exitedOn") ?? ""));
  if (!on.success || !on.data) return { error: "Enter their last day." };
  await db.update(staff).set({ status: "exited", exitedOn: on.data }).where(eq(staff.id, id));
  if (found.s.userId && found.hubRole) await removeFromCompany(found.s.userId, found.s.companyId);
  await log(viewer.user.id, found.s.companyId, "staff.exit", found.s.name, id);
  revalidatePath("/staff");
  redirect(`/staff/${id}?exited=1`);
}

export async function reinstateStaff(id: string) {
  const viewer = await getViewer();
  const found = await loadStaff(viewer, id);
  if (!found || found.s.status !== "exited") return;
  await db.update(staff).set({ status: "active", exitedOn: null }).where(eq(staff.id, id));
  await log(viewer.user.id, found.s.companyId, "staff.reinstate", found.s.name, id);
  revalidatePath("/staff");
  redirect(`/staff/${id}`);
}
