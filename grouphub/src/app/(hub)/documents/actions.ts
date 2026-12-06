"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { activity, company, document, documentCategoryEnum, documentVersion } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canArchiveDocs, canManageDocs } from "@/lib/documents";
import { discardStored, saveUpload, UploadError, type StoredFile } from "@/lib/storage";

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

const isoDate = z
  .string()
  .trim()
  .transform((v) => v || null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date");

const details = z
  .object({
    category: z.enum(documentCategoryEnum.enumValues, { message: "Choose a category" }),
    title: z.string().trim().min(2, "Give the document a title").max(200),
    issuer: z.string().trim().max(200),
    number: z.string().trim().max(100),
    issuedOn: isoDate,
    expiresOn: isoDate,
    notes: z.string().trim().max(2000),
    shared: z.boolean(),
  })
  .refine((d) => !d.issuedOn || !d.expiresOn || d.expiresOn >= d.issuedOn, { message: "The expiry date is before the issue date", path: ["expiresOn"] });

function readDetails(form: FormData) {
  const s = (k: string) => String(form.get(k) ?? "");
  return details.safeParse({
    category: s("category"),
    title: s("title"),
    issuer: s("issuer"),
    number: s("number"),
    issuedOn: s("issuedOn"),
    expiresOn: s("expiresOn"),
    notes: s("notes"),
    shared: form.get("shared") === "on",
  });
}

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const fileFrom = (form: FormData) => {
  const f = form.get("file");
  return f instanceof File && f.size > 0 ? f : null;
};

async function store(file: File, companyId: string): Promise<StoredFile | string> {
  const [c] = await db.select({ slug: company.slug }).from(company).where(eq(company.id, companyId));
  try {
    return await saveUpload(file, c?.slug ?? "misc");
  } catch (e) {
    if (e instanceof UploadError) return e.message;
    throw e;
  }
}

/** Add a document, with or without its file (a scan can follow later). */
export async function createDocument(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const companyId = String(form.get("companyId") ?? "");
  if (!canManageDocs(roleIn(viewer, companyId))) return { error: "You can’t add documents for that company.", fields: echo(form) };
  const parsed = readDetails(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: echo(form) };
  const d = parsed.data;

  const file = fileFrom(form);
  const stored = file ? await store(file, companyId) : null;
  if (typeof stored === "string") return { error: stored, fields: echo(form) };

  let id: string;
  try {
    id = await db.transaction(async (tx) => {
      const [doc] = await tx.insert(document).values({ ...d, companyId, createdBy: viewer.user.id }).returning({ id: document.id });
      if (stored) {
        const [v] = await tx
          .insert(documentVersion)
          .values({ ...stored, documentId: doc.id, issuedOn: d.issuedOn, expiresOn: d.expiresOn, uploadedBy: viewer.user.id })
          .returning({ id: documentVersion.id });
        await tx.update(document).set({ currentVersionId: v.id }).where(eq(document.id, doc.id));
      }
      await tx.insert(activity).values({ userId: viewer.user.id, companyId, action: "document.create", target: d.title, meta: { documentId: doc.id } });
      return doc.id;
    });
  } catch (e) {
    if (stored) await discardStored(stored.filePath);
    throw e;
  }
  revalidatePath("/documents");
  redirect(`/documents/${id}?added=1`);
}

/** Load a document the viewer may change, or null. */
async function editable(id: string) {
  const viewer = await getViewer();
  const [doc] = await db.select().from(document).where(eq(document.id, id));
  if (!doc || doc.archivedAt) return null;
  const role = roleIn(viewer, doc.companyId);
  return canManageDocs(role) ? { viewer, doc, role } : null;
}

export async function updateDocument(id: string, _: FormState, form: FormData): Promise<FormState> {
  const found = await editable(id);
  if (!found) return { error: "You can’t edit this document." };
  const parsed = readDetails(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: echo(form) };
  await db.transaction(async (tx) => {
    await tx.update(document).set(parsed.data).where(eq(document.id, id));
    await tx.insert(activity).values({
      userId: found.viewer.user.id,
      companyId: found.doc.companyId,
      action: "document.update",
      target: parsed.data.title,
      meta: { documentId: id },
    });
  });
  revalidatePath("/documents");
  redirect(`/documents/${id}`);
}

/** Upload a renewed (or first) copy. Earlier files stay as older versions. */
export async function uploadVersion(id: string, _: FormState, form: FormData): Promise<FormState> {
  const found = await editable(id);
  if (!found) return { error: "You can’t update this document." };
  const file = fileFrom(form);
  if (!file) return { error: "Choose the file to upload.", fields: echo(form) };
  const dates = z.object({ issuedOn: isoDate, expiresOn: isoDate }).safeParse({ issuedOn: String(form.get("issuedOn") ?? ""), expiresOn: String(form.get("expiresOn") ?? "") });
  if (!dates.success) return { error: dates.error.issues[0].message, fields: echo(form) };
  const { issuedOn, expiresOn } = dates.data;
  if (issuedOn && expiresOn && expiresOn < issuedOn) return { error: "The expiry date is before the issue date", fields: echo(form) };

  const stored = await store(file, found.doc.companyId);
  if (typeof stored === "string") return { error: stored, fields: echo(form) };
  try {
    await db.transaction(async (tx) => {
      const [v] = await tx
        .insert(documentVersion)
        .values({ ...stored, documentId: id, issuedOn, expiresOn, uploadedBy: found.viewer.user.id })
        .returning({ id: documentVersion.id });
      await tx.update(document).set({ currentVersionId: v.id, issuedOn, expiresOn }).where(eq(document.id, id));
      await tx.insert(activity).values({
        userId: found.viewer.user.id,
        companyId: found.doc.companyId,
        action: found.doc.currentVersionId ? "document.renew" : "document.upload",
        target: found.doc.title,
        meta: { documentId: id, versionId: v.id },
      });
    });
  } catch (e) {
    await discardStored(stored.filePath);
    throw e;
  }
  revalidatePath("/documents");
  redirect(`/documents/${id}?uploaded=1`);
}

/** Take a document out of the vault. Files and history are kept. */
export async function archiveDocument(id: string) {
  const found = await editable(id);
  if (!found || !canArchiveDocs(found.role)) return;
  await db.transaction(async (tx) => {
    await tx.update(document).set({ archivedAt: new Date() }).where(eq(document.id, id));
    await tx.insert(activity).values({
      userId: found.viewer.user.id,
      companyId: found.doc.companyId,
      action: "document.archive",
      target: found.doc.title,
      meta: { documentId: id },
    });
  });
  revalidatePath("/documents");
  redirect("/documents?archived=1");
}
