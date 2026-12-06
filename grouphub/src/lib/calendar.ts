import "server-only";
import { and, asc, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { company, event, task, user } from "@/db/schema";
import type { Viewer } from "./viewer";
import { roleIn } from "./viewer";
import { isManager } from "./tasks";
import { complianceCompanies, listObligations } from "./compliance";
import { listDocuments } from "./documents";
import { awayFrom } from "./leave";
import { contractsEnding } from "./clients";
import { periodLabel } from "./compliance-meta";
import { leaveKindLabel } from "./leave-meta";

export type CalendarKind = "event" | "task" | "tax" | "document" | "leave" | "contract";
export type CalendarItem = {
  key: string;
  kind: CalendarKind;
  date: string;
  /** Last day, for items over several days. */
  endDate?: string;
  time?: string | null;
  title: string;
  href: string;
  company: { id: string; shortName: string; colour: string; logo: string | null; name: string; slug: string };
};

export const kindStyle: Record<CalendarKind, { label: string; dot: string }> = {
  event: { label: "Meeting or event", dot: "bg-blue-500" },
  task: { label: "Task due", dot: "bg-violet-500" },
  tax: { label: "Tax and compliance", dot: "bg-amber-500" },
  document: { label: "Document expires", dot: "bg-red-500" },
  leave: { label: "Leave", dot: "bg-emerald-500" },
  contract: { label: "Contract ends", dot: "bg-slate-500" },
};

const companyCols = { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour };
const inRange = (d: string | null | undefined, from: string, to: string): d is string => Boolean(d && d >= from && d <= to);

/**
 * Everything dated between from and to that this viewer may see: their own
 * events and deadlines from the other sections, each linking back to it.
 */
export async function calendarItems(viewer: Viewer, from: string, to: string): Promise<CalendarItem[]> {
  const ids = viewer.scope.map((c) => c.id);
  if (!ids.length) return [];
  const managerIds = ids.filter((id) => isManager(roleIn(viewer, id)));

  const [events, tasks, tax, docs, leave, contracts] = await Promise.all([
    db
      .select({ e: event, company: companyCols })
      .from(event)
      .innerJoin(company, eq(event.companyId, company.id))
      .where(and(inArray(event.companyId, ids), lte(event.startsOn, to), sql`coalesce(${event.endsOn}, ${event.startsOn}) >= ${from}`))
      .orderBy(asc(event.startsOn), asc(event.startsAt)),
    // Managers see every task's due date; others see their own.
    db
      .select({ t: task, company: companyCols, who: user.name })
      .from(task)
      .innerJoin(company, eq(task.companyId, company.id))
      .leftJoin(user, eq(task.assignedTo, user.id))
      .where(and(inArray(task.companyId, ids), ne(task.status, "done"), gte(task.dueOn, from), lte(task.dueOn, to))),
    complianceCompanies(viewer).length ? listObligations(viewer) : Promise.resolve([]),
    listDocuments(viewer),
    awayFrom(viewer, from, to),
    contractsEnding(viewer),
  ]);

  const items: CalendarItem[] = [];
  for (const { e, company: co } of events) items.push({ key: `e-${e.id}`, kind: "event", date: e.startsOn, endDate: e.endsOn && e.endsOn !== e.startsOn ? e.endsOn : undefined, time: e.startsAt, title: e.title, href: `/calendar/${e.id}`, company: co });
  for (const { t, company: co, who } of tasks) {
    if (!managerIds.includes(t.companyId) && t.assignedTo !== viewer.user.id) continue;
    items.push({ key: `t-${t.id}`, kind: "task", date: t.dueOn!, title: who && t.assignedTo !== viewer.user.id ? `${t.title} (${who})` : t.title, href: `/tasks/${t.id}`, company: co });
  }
  for (const r of tax) if (r.o.status === "due" && r.t.active && inRange(r.o.dueOn, from, to)) items.push({ key: `o-${r.o.id}`, kind: "tax", date: r.o.dueOn, title: `${r.t.name} · ${periodLabel(r.o.period)}`, href: `/compliance/${r.o.id}`, company: r.company });
  for (const r of docs) if (inRange(r.doc.expiresOn, from, to)) items.push({ key: `d-${r.doc.id}`, kind: "document", date: r.doc.expiresOn, title: `${r.doc.title} expires`, href: `/documents/${r.doc.id}`, company: r.company });
  for (const r of leave)
    items.push({
      key: `l-${r.l.id}`,
      kind: "leave",
      date: r.l.startsOn < from ? from : r.l.startsOn,
      endDate: r.l.endsOn,
      title: `${r.name}: ${leaveKindLabel(r.l.kind).toLowerCase()}${r.l.status === "pending" ? " (waiting for approval)" : ""}`,
      href: "/leave",
      company: r.company,
    });
  for (const r of contracts) if (inRange(r.k.endsOn, from, to)) items.push({ key: `k-${r.k.id}`, kind: "contract", date: r.k.endsOn, title: `${r.k.title} (${r.client}) ends`, href: `/clients/${r.k.clientId}`, company: r.company });

  return items.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "99").localeCompare(b.time ?? "99"));
}

export async function loadEvent(viewer: Viewer, id: string) {
  const [row] = await db.select({ e: event, company: companyCols, by: user.name }).from(event).innerJoin(company, eq(event.companyId, company.id)).leftJoin(user, eq(event.createdBy, user.id)).where(eq(event.id, id));
  if (!row || !roleIn(viewer, row.e.companyId)) return null;
  const canEdit = isManager(roleIn(viewer, row.e.companyId)) || row.e.createdBy === viewer.user.id;
  return { ...row, canEdit };
}
