"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { activity, company, frequencyEnum, obligation, obligationTemplate } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canManageCompliance, ensureObligations, loadObligation, loadTemplate, redateOpenItems } from "@/lib/compliance";
import { dueDateFor, parseNaira, periodLabel } from "@/lib/compliance-meta";
import { todayLagos } from "@/lib/document-meta";
import { discardStored, saveUpload, UploadError } from "@/lib/storage";

export type ComplianceFormState = { error?: string; fields?: Record<string, string> } | undefined;

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const log = (userId: string, companyId: string, action: string, target: string, meta: Record<string, string>) =>
  db.insert(activity).values({ userId, companyId, action, target, meta });

/* ------------------------------------------------------------------ */
/* Filing one item                                                     */
/* ------------------------------------------------------------------ */

/** Mark an item filed (or paid), with the date, amount, receipt number and proof. */
export async function markFiled(id: string, _: ComplianceFormState, form: FormData): Promise<ComplianceFormState> {
  const viewer = await getViewer();
  const found = await loadObligation(viewer, id);
  if (!found) return { error: "You can’t update this item." };
  const filedOn = String(form.get("filedOn") ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(filedOn)) return { error: "Enter the date it was filed or paid.", fields: echo(form) };
  if (filedOn > todayLagos()) return { error: "The filing date can’t be in the future.", fields: echo(form) };
  const amountKobo = parseNaira(String(form.get("amount") ?? ""));
  if (Number.isNaN(amountKobo)) return { error: "Enter the amount as a number, e.g. 125000 or 125,000.50.", fields: echo(form) };
  const reference = String(form.get("reference") ?? "").trim().slice(0, 120) || null;
  const notes = String(form.get("notes") ?? "").trim().slice(0, 1000) || null;

  const f = form.get("proof");
  const file = f instanceof File && f.size > 0 ? f : null;
  let proof: { proofPath: string; proofName: string; proofMime: string; proofSize: number } | null = null;
  if (file) {
    try {
      const s = await saveUpload(file, `${found.company.slug}-compliance`);
      proof = { proofPath: s.filePath, proofName: s.fileName, proofMime: s.mimeType, proofSize: s.sizeBytes };
    } catch (e) {
      if (e instanceof UploadError) return { error: e.message, fields: echo(form) };
      throw e;
    }
  }
  try {
    await db
      .update(obligation)
      .set({ status: "filed", filedOn, filedBy: viewer.user.id, amountKobo, reference, notes, ...proof })
      .where(eq(obligation.id, id));
  } catch (e) {
    if (proof) await discardStored(proof.proofPath);
    throw e;
  }
  // A replaced proof file goes.
  if (proof && found.o.proofPath) await discardStored(found.o.proofPath).catch(() => {});
  await log(viewer.user.id, found.o.companyId, "compliance.filed", `${found.t.name}, ${periodLabel(found.o.period)}`, { obligationId: id });
  revalidatePath("/compliance", "layout");
  redirect(`/compliance/${id}?filed=1`);
}

/** Nothing to file this period (e.g. no WHT deducted). */
export async function markNotApplicable(id: string) {
  const viewer = await getViewer();
  const found = await loadObligation(viewer, id);
  if (!found || found.o.status !== "due") return;
  await db.update(obligation).set({ status: "not_applicable", filedBy: viewer.user.id, filedOn: todayLagos() }).where(eq(obligation.id, id));
  await log(viewer.user.id, found.o.companyId, "compliance.not_applicable", `${found.t.name}, ${periodLabel(found.o.period)}`, { obligationId: id });
  revalidatePath("/compliance", "layout");
  redirect(`/compliance/${id}`);
}

/** Undo "filed" or "not needed". The proof file is kept until a new one replaces it. */
export async function reopen(id: string) {
  const viewer = await getViewer();
  const found = await loadObligation(viewer, id);
  if (!found || found.o.status === "due") return;
  await db.update(obligation).set({ status: "due", filedOn: null, filedBy: null }).where(eq(obligation.id, id));
  await log(viewer.user.id, found.o.companyId, "compliance.reopened", `${found.t.name}, ${periodLabel(found.o.period)}`, { obligationId: id });
  revalidatePath("/compliance", "layout");
  redirect(`/compliance/${id}`);
}

/* ------------------------------------------------------------------ */
/* Templates (the recurring obligations)                               */
/* ------------------------------------------------------------------ */

const templateSchema = z
  .object({
    name: z.string().trim().min(2, "Give it a name").max(120),
    authority: z
      .string()
      .trim()
      .max(120)
      .transform((v) => v || null),
    frequency: z.enum(frequencyEnum.enumValues, { message: "Choose how often it is due" }),
    dueDay: z.coerce.number({ message: "Enter the day it is due" }).int().min(1, "The day must be 1 to 31").max(31, "The day must be 1 to 31"),
    dueMonth: z.coerce.number().int().min(1).max(12).nullable(),
    notes: z
      .string()
      .trim()
      .max(1000)
      .transform((v) => v || null),
    confirmed: z.boolean(),
  })
  .refine((d) => d.frequency !== "annual" || d.dueMonth, { message: "Choose the month it is due", path: ["dueMonth"] });

function readTemplate(form: FormData) {
  const s = (k: string) => String(form.get(k) ?? "");
  return templateSchema.safeParse({
    name: s("name"),
    authority: s("authority"),
    frequency: s("frequency"),
    dueDay: s("dueDay"),
    dueMonth: s("frequency") === "annual" ? s("dueMonth") || null : null,
    notes: s("notes"),
    confirmed: form.get("confirmed") === "on",
  });
}

export async function saveTemplate(id: string | null, _: ComplianceFormState, form: FormData): Promise<ComplianceFormState> {
  const viewer = await getViewer();
  const existing = id ? await loadTemplate(viewer, id) : null;
  if (id && !existing) return { error: "You can’t change this obligation." };
  const companyId = existing?.t.companyId ?? String(form.get("companyId") ?? "");
  if (!canManageCompliance(roleIn(viewer, companyId))) return { error: "You can’t add obligations for that company.", fields: echo(form) };
  const parsed = readTemplate(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: echo(form) };
  const d = parsed.data;

  let templateId: string;
  if (existing) {
    // The period scheme can't change under existing items (months vs years).
    if (existing.t.frequency !== d.frequency) {
      const [used] = await db.select({ id: obligation.id }).from(obligation).where(eq(obligation.templateId, existing.t.id)).limit(1);
      if (used) return { error: "How often it is due can’t change once items exist. Switch this one off and add a new one instead.", fields: echo(form) };
    }
    await db.update(obligationTemplate).set(d).where(eq(obligationTemplate.id, existing.t.id));
    await redateOpenItems(existing.t.id, (period) => dueDateFor(d, period));
    templateId = existing.t.id;
  } else {
    const [c] = await db.select({ id: company.id }).from(company).where(eq(company.id, companyId));
    if (!c) return { error: "Choose a company.", fields: echo(form) };
    const [row] = await db.insert(obligationTemplate).values({ ...d, companyId }).returning({ id: obligationTemplate.id });
    templateId = row.id;
  }
  await ensureObligations([companyId]);
  await log(viewer.user.id, companyId, existing ? "compliance.template_update" : "compliance.template_add", d.name, { templateId });
  revalidatePath("/compliance", "layout");
  redirect("/compliance/templates?saved=1");
}

/** Switch an obligation off (or back on). Items already filed stay on record; open ones are hidden. */
export async function toggleTemplate(id: string) {
  const viewer = await getViewer();
  const found = await loadTemplate(viewer, id);
  if (!found) return;
  await db.update(obligationTemplate).set({ active: !found.t.active }).where(eq(obligationTemplate.id, id));
  if (!found.t.active) await ensureObligations([found.t.companyId]);
  await log(viewer.user.id, found.t.companyId, found.t.active ? "compliance.template_off" : "compliance.template_on", found.t.name, { templateId: id });
  revalidatePath("/compliance", "layout");
}

/** The accountant has checked this obligation's dates. */
export async function confirmTemplate(id: string) {
  const viewer = await getViewer();
  const found = await loadTemplate(viewer, id);
  if (!found || found.t.confirmed) return;
  await db.update(obligationTemplate).set({ confirmed: true }).where(eq(obligationTemplate.id, id));
  await log(viewer.user.id, found.t.companyId, "compliance.template_confirm", found.t.name, { templateId: id });
  revalidatePath("/compliance", "layout");
}
