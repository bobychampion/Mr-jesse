import "server-only";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { company, document, membership, obligation, obligationTemplate, reminderLog, site, user, type Role } from "@/db/schema";
import { ensureObligations, ensureTemplates } from "@/lib/compliance";
import { periodLabel } from "@/lib/compliance-meta";
import { REMINDER_DAYS, categoryLabel, formatDate, todayLagos } from "@/lib/document-meta";
import { SSL_WARN_DAYS, domainExpiry } from "@/lib/site-meta";
import { hubUrl, sendSystemMail, systemMailOn } from "@/lib/mail/system";

/**
 * The Hub's only email: one short daily digest per person, sent only when a
 * deadline reaches a new step. Everything else shows on the Today screen.
 *
 * - Documents: 60, 30 and 7 days before expiry, and on the day.
 * - Tax and compliance: 7 days before and on the day.
 * - Domains and hosting: 60, 30 and 7 days before, and on the day; the padlock
 *   only within a week of ending (it normally renews itself).
 *
 * Each step goes out once (`reminder_log`), so the job can run as often as you like.
 */

type Item = {
  kind: string; // reminder_log kind
  refId: string;
  dueOn: string;
  step: number;
  left: number;
  companyId: string;
  roles: Role[];
  section: "Documents to renew" | "Tax and compliance" | "Websites and domains";
  line: string;
  /** Items with the same group key are listed once (shared hosting plans). */
  group?: string;
};

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);
const stepFor = (left: number, steps: number[]) => [...steps].sort((a, b) => a - b).find((st) => left <= st);
const when = (left: number, dueOn: string, verb = "due") =>
  left < 0 ? `OVERDUE since ${formatDate(dueOn)}` : left === 0 ? `${verb} TODAY` : `${verb} ${formatDate(dueOn)}, in ${left} day${left === 1 ? "" : "s"}`;

async function documentItems(today: string): Promise<Item[]> {
  const rows = await db
    .select({ doc: document, co: company.shortName })
    .from(document)
    .innerJoin(company, eq(document.companyId, company.id))
    .where(and(isNull(document.archivedAt), isNotNull(document.expiresOn)));
  return rows.flatMap(({ doc, co }) => {
    const left = daysBetween(today, doc.expiresOn!);
    const step = stepFor(left, REMINDER_DAYS);
    if (step === undefined) return [];
    return [{
      kind: "document", refId: doc.id, dueOn: doc.expiresOn!, step, left, companyId: doc.companyId,
      roles: ["owner", "admin", "accountant"], section: "Documents to renew",
      line: `${doc.title} (${co}, ${categoryLabel(doc.category)}): ${left < 0 ? `EXPIRED ${formatDate(doc.expiresOn)}` : when(left, doc.expiresOn!, "expires")}`,
    } satisfies Item];
  });
}

async function taxItems(today: string): Promise<Item[]> {
  const companyIds = (await db.select({ id: company.id }).from(company)).map((c) => c.id);
  await ensureTemplates(companyIds);
  await ensureObligations(companyIds, today);
  const rows = await db
    .select({ o: obligation, name: obligationTemplate.name, co: company.shortName })
    .from(obligation)
    .innerJoin(obligationTemplate, eq(obligation.templateId, obligationTemplate.id))
    .innerJoin(company, eq(obligation.companyId, company.id))
    .where(and(eq(obligation.status, "due"), eq(obligationTemplate.active, true)));
  return rows.flatMap(({ o, name, co }) => {
    const left = daysBetween(today, o.dueOn);
    const step = left <= 0 ? 0 : left <= 7 ? 7 : undefined;
    if (step === undefined) return [];
    return [{
      kind: "obligation", refId: o.id, dueOn: o.dueOn, step, left, companyId: o.companyId,
      roles: ["owner", "admin", "accountant"], section: "Tax and compliance",
      line: `${name}, ${periodLabel(o.period)} (${co}): ${when(left, o.dueOn)}`,
    } satisfies Item];
  });
}

async function siteItems(today: string): Promise<Item[]> {
  const rows = await db.select().from(site);
  const items: Item[] = [];
  for (const s of rows) {
    const add = (kind: "domain" | "hosting" | "ssl", dueOn: string | null | undefined, steps: number[]) => {
      if (!dueOn) return;
      const left = daysBetween(today, dueOn);
      const step = stepFor(left, steps);
      if (step === undefined) return;
      const base = { kind: `site_${kind}`, refId: s.id, dueOn, step, left, companyId: s.companyId, roles: ["owner", "admin"] as Role[], section: "Websites and domains" as const };
      if (kind === "domain") items.push({ ...base, line: `Domain ${s.domain}${s.registrar ? ` at ${s.registrar}` : ""}: ${when(left, dueOn, "renews")}` });
      else if (kind === "ssl") items.push({ ...base, line: `Padlock (SSL) for ${s.domain}: ${when(left, dueOn, "ends")}. It normally renews itself, so please tell Collab Tech.` });
      else {
        const group = `${s.hostingProvider}|${s.hostingServer}|${dueOn}`;
        const domains = rows.filter((x) => `${x.hostingProvider}|${x.hostingServer}|${x.hostingRenewsOn}` === group).map((x) => x.domain);
        items.push({ ...base, group, line: `Hosting${s.hostingProvider ? ` (${s.hostingProvider})` : ""} for ${domains.join(", ")}: ${when(left, dueOn, "renews")}` });
      }
    };
    add("domain", domainExpiry(s), REMINDER_DAYS);
    add("hosting", s.hostingRenewsOn, REMINDER_DAYS);
    add("ssl", s.check?.ssl.validTo, [SSL_WARN_DAYS, 0]);
  }
  return items;
}

export async function runDailyDigest(today = todayLagos()) {
  if (!systemMailOn()) return { sent: 0, items: 0, skipped: "SYSTEM_SMTP_URL not set" };
  const all = [...(await documentItems(today)), ...(await taxItems(today)), ...(await siteItems(today))];
  if (!all.length) return { sent: 0, items: 0 };

  const done = await db
    .select({ kind: reminderLog.kind, refId: reminderLog.refId, dueOn: reminderLog.dueOn, step: reminderLog.step })
    .from(reminderLog)
    .where(inArray(reminderLog.refId, [...new Set(all.map((i) => i.refId))]));
  const pending = all.filter((i) => !done.some((x) => x.kind === i.kind && x.refId === i.refId && x.dueOn === i.dueOn && x.step === i.step));
  if (!pending.length) return { sent: 0, items: 0 };

  // Who gets what: the roles each item needs, in its company.
  const members = await db
    .select({ id: user.id, email: user.email, companyId: membership.companyId, role: membership.role })
    .from(membership)
    .innerJoin(user, eq(membership.userId, user.id))
    .where(inArray(membership.companyId, [...new Set(pending.map((p) => p.companyId))]));
  const inbox = new Map<string, { email: string; items: Item[] }>();
  for (const m of members) {
    const mine = pending.filter((p) => p.companyId === m.companyId && p.roles.includes(m.role));
    if (!mine.length) continue;
    const box = inbox.get(m.id) ?? { email: m.email, items: [] };
    box.items.push(...mine);
    inbox.set(m.id, box);
  }

  let sent = 0;
  for (const { email, items } of inbox.values()) {
    const seen = new Set<string>();
    const sections = new Map<string, string[]>();
    for (const i of [...items].sort((a, b) => a.left - b.left)) {
      const key = i.group ?? `${i.kind}:${i.refId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sections.set(i.section, [...(sections.get(i.section) ?? []), `• ${i.line}`]);
    }
    const late = items.filter((i) => i.left < 0).length;
    const count = seen.size;
    const ok = await sendSystemMail({
      to: [email],
      subject: late ? `Hub: ${late} item${late === 1 ? " is" : "s are"} overdue` : `Hub: ${count} deadline${count === 1 ? "" : "s"} coming up`,
      text: `${[...sections].map(([title, lines]) => `${title}\n${lines.join("\n")}`).join("\n\n")}\n\nOpen the Hub to see everything that needs attention:\n${hubUrl("/")}`,
    }).catch((e) => (console.error("[hub] daily digest failed:", e), false));
    if (ok) sent++;
  }
  // If every email failed (mail server down), leave them pending for the next run.
  if (!sent) return { sent, items: pending.length };
  await db
    .insert(reminderLog)
    .values(pending.map((p) => ({ kind: p.kind, refId: p.refId, dueOn: p.dueOn, step: p.step })))
    .onConflictDoNothing();
  return { sent, items: pending.length };
}
