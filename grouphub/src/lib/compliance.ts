import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { company, obligation, obligationTemplate, type Role } from "@/db/schema";
import { DEFAULT_TEMPLATES, periodsDueBetween } from "./compliance-meta";
import { todayLagos } from "./document-meta";
import { roleIn, type Viewer } from "./viewer";

/** PLAN §3.1: the owner, admins and the accountant look after tax and compliance. */
export const canManageCompliance = (role: Role | null) => role === "owner" || role === "admin" || role === "accountant";
export const complianceCompanies = (viewer: Viewer) => viewer.scope.filter((c) => canManageCompliance(roleIn(viewer, c.id)));

/** Items are created this far ahead of their due date. */
const AHEAD_DAYS = 75;

const addDays = (isoDate: string, n: number) => new Date(Date.parse(isoDate + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

/** A company's first visit loads the default obligations (once: removed ones are only switched off). */
export async function ensureTemplates(companyIds: string[]) {
  if (!companyIds.length) return;
  const have = await db
    .select({ companyId: obligationTemplate.companyId })
    .from(obligationTemplate)
    .where(inArray(obligationTemplate.companyId, companyIds))
    .groupBy(obligationTemplate.companyId);
  const missing = companyIds.filter((id) => !have.some((h) => h.companyId === id));
  if (!missing.length) return;
  await db.insert(obligationTemplate).values(missing.flatMap((companyId) => DEFAULT_TEMPLATES.map((t) => ({ ...t, dueMonth: t.dueMonth ?? null, companyId }))));
}

/**
 * Creates the items to file for each active obligation: every period due
 * from when the obligation was added up to 75 days ahead. Safe to run often.
 */
export async function ensureObligations(companyIds: string[], today = todayLagos()) {
  if (!companyIds.length) return;
  const templates = await db
    .select()
    .from(obligationTemplate)
    .where(and(inArray(obligationTemplate.companyId, companyIds), eq(obligationTemplate.active, true)));
  const to = addDays(today, AHEAD_DAYS);
  const rows = templates.flatMap((t) => {
    const from = t.createdAt.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
    return periodsDueBetween(t, from, to).map((p) => ({ templateId: t.id, companyId: t.companyId, period: p.period, dueOn: p.dueOn }));
  });
  if (rows.length) await db.insert(obligation).values(rows).onConflictDoNothing({ target: [obligation.templateId, obligation.period] });
}

/** Everything the viewer looks after, in view, with its obligation and company. */
export async function listObligations(viewer: Viewer, opts: { companyIds?: string[] } = {}) {
  const ids = opts.companyIds ?? complianceCompanies(viewer).map((c) => c.id);
  if (!ids.length) return [];
  await ensureTemplates(ids);
  await ensureObligations(ids);
  return db
    .select({
      o: obligation,
      t: { id: obligationTemplate.id, name: obligationTemplate.name, authority: obligationTemplate.authority, frequency: obligationTemplate.frequency, active: obligationTemplate.active },
      company: { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour },
    })
    .from(obligation)
    .innerJoin(obligationTemplate, eq(obligation.templateId, obligationTemplate.id))
    .innerJoin(company, eq(obligation.companyId, company.id))
    .where(inArray(obligation.companyId, ids))
    .orderBy(asc(obligation.dueOn), asc(obligationTemplate.name));
}
export type ObligationListRow = Awaited<ReturnType<typeof listObligations>>[number];

/** One item the viewer may manage, or null. */
export async function loadObligation(viewer: Viewer, id: string) {
  const [row] = await db
    .select({ o: obligation, t: obligationTemplate, company })
    .from(obligation)
    .innerJoin(obligationTemplate, eq(obligation.templateId, obligationTemplate.id))
    .innerJoin(company, eq(obligation.companyId, company.id))
    .where(eq(obligation.id, id));
  return row && canManageCompliance(roleIn(viewer, row.o.companyId)) ? row : null;
}

/** A template the viewer may manage, or null. */
export async function loadTemplate(viewer: Viewer, id: string) {
  const [row] = await db.select({ t: obligationTemplate, company }).from(obligationTemplate).innerJoin(company, eq(obligationTemplate.companyId, company.id)).where(eq(obligationTemplate.id, id));
  return row && canManageCompliance(roleIn(viewer, row.t.companyId)) ? row : null;
}

/** After a template's dates change: move the unfiled items to the new due dates. */
export async function redateOpenItems(templateId: string, dueOn: (period: string) => string) {
  const open = await db
    .select({ id: obligation.id, period: obligation.period })
    .from(obligation)
    .where(and(eq(obligation.templateId, templateId), eq(obligation.status, "due")));
  for (const o of open) await db.update(obligation).set({ dueOn: dueOn(o.period) }).where(eq(obligation.id, o.id));
}

/** How many templates per company are still waiting for the accountant's check. */
export async function unconfirmedCount(companyIds: string[]) {
  if (!companyIds.length) return 0;
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(obligationTemplate)
    .where(and(inArray(obligationTemplate.companyId, companyIds), eq(obligationTemplate.active, true), eq(obligationTemplate.confirmed, false)));
  return r.n;
}
