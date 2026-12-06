import "server-only";
import { aliasedTable, and, desc, eq, gte, inArray, lte, or } from "drizzle-orm";
import { db } from "@/db/client";
import { company, leaveRequest, user } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";
import { isManager } from "./tasks";

/**
 * Leave requests. Anyone with a Hub sign-in asks for leave in one of their
 * companies; that company's owner and admins approve or decline. Everyone in a
 * company can see who is away (approved leave), but not the reasons.
 */
export const approverCompanies = (viewer: Viewer) => viewer.scope.filter((c) => isManager(roleIn(viewer, c.id)));

const companyCols = { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour };
const decider = aliasedTable(user, "decider");

export async function myLeave(viewer: Viewer) {
  return db
    .select({ l: leaveRequest, company: companyCols, decidedBy: decider.name })
    .from(leaveRequest)
    .innerJoin(company, eq(leaveRequest.companyId, company.id))
    .leftJoin(decider, eq(leaveRequest.decidedBy, decider.id))
    .where(eq(leaveRequest.userId, viewer.user.id))
    .orderBy(desc(leaveRequest.startsOn))
    .limit(50);
}

/** Requests waiting for this viewer's decision. */
export async function pendingForApproval(viewer: Viewer) {
  const ids = approverCompanies(viewer).map((c) => c.id);
  if (!ids.length) return [];
  return db
    .select({ l: leaveRequest, company: companyCols, name: user.name })
    .from(leaveRequest)
    .innerJoin(company, eq(leaveRequest.companyId, company.id))
    .innerJoin(user, eq(leaveRequest.userId, user.id))
    .where(and(inArray(leaveRequest.companyId, ids), eq(leaveRequest.status, "pending")))
    .orderBy(leaveRequest.startsOn);
}

/** Approved leave overlapping from…to (to optional) (and, for approvers, pending too), in the companies in view. */
export async function awayFrom(viewer: Viewer, from: string, to?: string) {
  const ids = viewer.scope.map((c) => c.id);
  if (!ids.length) return [];
  const approve = approverCompanies(viewer).map((c) => c.id);
  return db
    .select({ l: leaveRequest, company: companyCols, name: user.name })
    .from(leaveRequest)
    .innerJoin(company, eq(leaveRequest.companyId, company.id))
    .innerJoin(user, eq(leaveRequest.userId, user.id))
    .where(
      and(
        inArray(leaveRequest.companyId, ids),
        gte(leaveRequest.endsOn, from),
        to ? lte(leaveRequest.startsOn, to) : undefined,
        or(eq(leaveRequest.status, "approved"), approve.length ? and(eq(leaveRequest.status, "pending"), inArray(leaveRequest.companyId, approve)) : undefined),
      ),
    )
    .orderBy(leaveRequest.startsOn)
    .limit(200);
}
