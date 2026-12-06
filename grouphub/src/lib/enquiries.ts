import "server-only";
import { and, desc, eq, inArray, ne, or, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { company, enquiry, membership, user, type Role } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";

/** Owner and admins see every enquiry in their companies; anyone else only the ones assigned to them. */
export const seesAllEnquiries = (role: Role | null) => role === "owner" || role === "admin";

export function canSeeEnquiry(viewer: Viewer, e: { companyId: string; assignedTo: string | null }) {
  const role = roleIn(viewer, e.companyId);
  return Boolean(role) && (seesAllEnquiries(role) || e.assignedTo === viewer.user.id);
}

/** SQL condition: enquiries in the companies in view that this viewer may see. */
export function visibleEnquiries(viewer: Viewer, companyIds = viewer.scope.map((c) => c.id)): SQL {
  const all = companyIds.filter((id) => seesAllEnquiries(roleIn(viewer, id)));
  const mine = companyIds.filter((id) => !all.includes(id));
  const parts: SQL[] = [];
  if (all.length) parts.push(inArray(enquiry.companyId, all));
  if (mine.length) parts.push(and(inArray(enquiry.companyId, mine), eq(enquiry.assignedTo, viewer.user.id))!);
  return parts.length ? or(...parts)! : eq(enquiry.id, "__none__");
}

export async function listEnquiries(viewer: Viewer, opts: { excludeSpam?: boolean } = {}) {
  const where = opts.excludeSpam ? and(visibleEnquiries(viewer), ne(enquiry.status, "spam")) : visibleEnquiries(viewer);
  return db
    .select({
      e: enquiry,
      company: { id: company.id, name: company.name, shortName: company.shortName, logo: company.logo, colour: company.colour },
      assignee: user.name,
    })
    .from(enquiry)
    .innerJoin(company, eq(enquiry.companyId, company.id))
    .leftJoin(user, eq(enquiry.assignedTo, user.id))
    .where(where)
    .orderBy(desc(enquiry.createdAt))
    .limit(500);
}

/** People an enquiry in this company can be handed to: everyone in the company. */
export async function assignableIn(companyId: string) {
  return db
    .select({ id: user.id, name: user.name, role: membership.role })
    .from(membership)
    .innerJoin(user, eq(membership.userId, user.id))
    .where(eq(membership.companyId, companyId))
    .orderBy(user.name);
}
