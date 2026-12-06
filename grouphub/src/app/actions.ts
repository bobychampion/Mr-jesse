"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getViewer, COMPANY_COOKIE } from "@/lib/viewer";

/** Switch the company in view. "all" is only allowed for people in more than one company. */
export async function switchCompany(companyId: string) {
  const viewer = await getViewer();
  const allowed = companyId === "all" ? viewer.memberships.length > 1 : viewer.memberships.some((m) => m.company.id === companyId);
  if (!allowed) return;
  (await cookies()).set(COMPANY_COOKIE, companyId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}
