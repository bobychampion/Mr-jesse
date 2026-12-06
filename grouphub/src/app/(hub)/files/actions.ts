"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { activity, company } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { isManager } from "@/lib/tasks";
import { parseDriveLink } from "@/lib/drive";
import type { FormState } from "@/components/form-bits";

/** Owner and admins set which Google Drive folder is the company's file room. */
export async function setDriveFolder(companyId: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!isManager(roleIn(viewer, companyId))) return { error: "Only the owner or an admin can change this." };
  const raw = String(form.get("driveFolderUrl") ?? "");
  const r = parseDriveLink(raw);
  if (r && "error" in r) return { error: r.error, fields: { driveFolderUrl: raw } };
  if (r && !/\/folders\//.test(r.url)) return { error: "That is a link to a file. Open the folder in Google Drive and copy its link instead.", fields: { driveFolderUrl: raw } };
  await db.update(company).set({ driveFolderUrl: r?.url ?? null }).where(eq(company.id, companyId));
  await db.insert(activity).values({ userId: viewer.user.id, companyId, action: "company.drive_folder", target: r ? "set" : "removed", meta: {} });
  revalidatePath("/files");
  return undefined;
}
