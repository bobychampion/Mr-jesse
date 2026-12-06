import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { company, membership, task, taskComment, user, type Role, type TaskRow } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";

/**
 * Tasks: everyone in a company sees that company's tasks, so the team knows
 * who is doing what. A task can be changed by the person it is for, the person
 * who made it, and the company's owner and admins.
 */
export const isManager = (role: Role | null) => role === "owner" || role === "admin";

export function canEditTask(viewer: Viewer, t: Pick<TaskRow, "companyId" | "assignedTo" | "createdBy">) {
  const role = roleIn(viewer, t.companyId);
  return Boolean(role) && (isManager(role) || t.assignedTo === viewer.user.id || t.createdBy === viewer.user.id);
}

const companyCols = { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour };

/** Open tasks, and tasks finished in the last 14 days, in the companies in view. */
export async function listTasks(viewer: Viewer, opts: { mine?: boolean; companyIds?: string[] } = {}) {
  const ids = opts.companyIds ?? viewer.scope.map((c) => c.id);
  if (!ids.length) return [];
  return db
    .select({ t: task, company: companyCols, assignee: user.name, comments: sql<number>`(select count(*) from ${taskComment} where ${taskComment.taskId} = ${task.id})`.mapWith(Number) })
    .from(task)
    .innerJoin(company, eq(task.companyId, company.id))
    .leftJoin(user, eq(task.assignedTo, user.id))
    .where(
      and(
        inArray(task.companyId, ids),
        opts.mine ? eq(task.assignedTo, viewer.user.id) : undefined,
        or(ne(task.status, "done"), gt(task.completedAt, new Date(Date.now() - 14 * 86_400_000))),
      ),
    )
    .orderBy(sql`${task.dueOn} asc nulls last`, desc(task.urgent), asc(task.createdAt))
    .limit(500);
}
export type TaskListRow = Awaited<ReturnType<typeof listTasks>>[number];

export async function loadTask(viewer: Viewer, id: string) {
  const [row] = await db.select({ t: task, company: companyCols }).from(task).innerJoin(company, eq(task.companyId, company.id)).where(eq(task.id, id));
  if (!row || !roleIn(viewer, row.t.companyId)) return null;
  return { ...row, canEdit: canEditTask(viewer, row.t) };
}

export async function taskComments(id: string) {
  return db
    .select({ c: taskComment, name: user.name })
    .from(taskComment)
    .leftJoin(user, eq(taskComment.userId, user.id))
    .where(eq(taskComment.taskId, id))
    .orderBy(asc(taskComment.at));
}

/** People in a company a task can be given to. */
export async function peopleIn(companyIds: string[]) {
  if (!companyIds.length) return [];
  return db
    .selectDistinct({ id: user.id, name: user.name, companyId: membership.companyId })
    .from(membership)
    .innerJoin(user, eq(membership.userId, user.id))
    .where(inArray(membership.companyId, companyIds))
    .orderBy(user.name);
}

/** Open tasks for one person (Today screen). */
export async function myOpenTasks(viewer: Viewer) {
  const ids = viewer.scope.map((c) => c.id);
  if (!ids.length) return [];
  return db
    .select({ t: task, company: companyCols })
    .from(task)
    .innerJoin(company, eq(task.companyId, company.id))
    .where(and(inArray(task.companyId, ids), eq(task.assignedTo, viewer.user.id), ne(task.status, "done")))
    .orderBy(sql`${task.dueOn} asc nulls last`, desc(task.urgent))
    .limit(50);
}

/** Open tasks nobody has taken (for managers on Today). */
export async function unassignedCount(viewer: Viewer) {
  const ids = viewer.scope.filter((c) => isManager(roleIn(viewer, c.id))).map((c) => c.id);
  if (!ids.length) return 0;
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(task)
    .where(and(inArray(task.companyId, ids), isNull(task.assignedTo), ne(task.status, "done")));
  return n;
}
