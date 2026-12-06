import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { membership, user } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { managesMail } from "@/lib/mail/access";

/** Companies whose mailboxes the viewer may set up, with their people and a suggested signature. */
export async function settingsContext() {
  const viewer = await getViewer();
  const companies = viewer.memberships.filter((m) => managesMail(m.role)).map((m) => m.company);
  if (!companies.length) redirect("/mail");
  const rows = await db
    .select({ companyId: membership.companyId, id: user.id, name: user.name, role: membership.role })
    .from(membership)
    .innerJoin(user, eq(membership.userId, user.id))
    .where(inArray(membership.companyId, companies.map((c) => c.id)))
    .orderBy(asc(user.name));
  const peopleBy: Record<string, { id: string; name: string; role: string }[]> = {};
  for (const r of rows) (peopleBy[r.companyId] ??= []).push({ id: r.id, name: r.name, role: r.role });
  const signatures = Object.fromEntries(
    companies.map((c) => [c.id, [c.name, c.address, c.websiteUrl?.replace(/^https?:\/\//, "")].filter(Boolean).join("\n")]),
  );
  return { viewer, companies, peopleBy, signatures };
}
