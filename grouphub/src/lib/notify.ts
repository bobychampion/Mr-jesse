import "server-only";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { channel, company, document, enquiry, membership, message, obligation, obligationTemplate, reminderLog, site, user, type Role } from "@/db/schema";
import { ensureObligations, ensureTemplates } from "@/lib/compliance";
import { periodLabel } from "@/lib/compliance-meta";
import { REMINDER_DAYS, categoryLabel, formatDate, todayLagos } from "@/lib/document-meta";
import { hubUrl, sendSystemMail, systemMailOn } from "@/lib/mail/system";

/** Email alerts. Failures are logged, never thrown: an alert must not break the action that caused it. */

async function people(companyId: string, roles: Role[]) {
  return db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(membership)
    .innerJoin(user, eq(membership.userId, user.id))
    .where(and(eq(membership.companyId, companyId), inArray(membership.role, roles)));
}

const safely = (what: string, fn: () => Promise<unknown>) =>
  fn().catch((e) => console.error(`[hub] ${what} failed:`, e instanceof Error ? e.message : e));

/** A new website enquiry: tell the company's owner and admins. */
export function notifyNewEnquiry(enquiryId: string) {
  return safely("enquiry alert", async () => {
    const [row] = await db.select({ e: enquiry, co: company }).from(enquiry).innerJoin(company, eq(enquiry.companyId, company.id)).where(eq(enquiry.id, enquiryId));
    if (!row || row.e.status === "spam") return;
    const { e, co } = row;
    const to = (await people(co.id, ["owner", "admin"])).map((p) => p.email);
    await sendSystemMail({
      to,
      subject: `New enquiry for ${co.shortName}: ${e.name}${e.organisation ? ` (${e.organisation})` : ""}`,
      text: [
        `${e.typeLabel}`,
        ``,
        `From: ${e.name}${e.organisation ? `, ${e.organisation}` : ""}`,
        `Email: ${e.email}`,
        e.phone ? `Phone: ${e.phone}` : null,
        ``,
        e.message.length > 1200 ? e.message.slice(0, 1200) + "…" : e.message,
        ``,
        `Open it in the Hub to reply or hand it to someone:`,
        hubUrl(`/enquiries/${e.id}`),
      ]
        .filter((l) => l !== null)
        .join("\n"),
    });
  });
}

/** An enquiry was handed to someone: tell them (unless they did it themselves). */
export function notifyAssigned(enquiryId: string, toUserId: string, byUserId: string) {
  if (toUserId === byUserId) return Promise.resolve();
  return safely("assignment alert", async () => {
    const [row] = await db.select({ e: enquiry, co: company }).from(enquiry).innerJoin(company, eq(enquiry.companyId, company.id)).where(eq(enquiry.id, enquiryId));
    const [[to], [by]] = await Promise.all([
      db.select({ email: user.email, name: user.name }).from(user).where(eq(user.id, toUserId)),
      db.select({ name: user.name }).from(user).where(eq(user.id, byUserId)),
    ]);
    if (!row || !to) return;
    await sendSystemMail({
      to: [to.email],
      subject: `${by?.name ?? "Someone"} handed you an enquiry: ${row.e.name}`,
      text: `${row.co.shortName} · ${row.e.typeLabel}\n\n${row.e.message.slice(0, 600)}${row.e.message.length > 600 ? "…" : ""}\n\nOpen it in the Hub:\n${hubUrl(`/enquiries/${row.e.id}`)}`,
    });
  });
}

/* Messages: email people who are not on the Hub right now. */
const lastMessageMail = ((globalThis as unknown as { __hubMsgMail?: Map<string, number> }).__hubMsgMail ??= new Map());
const MESSAGE_MAIL_GAP = 30 * 60_000;

/**
 * A direct message or an announcement: email each recipient who isn't online.
 * Direct messages send at most one email per conversation every 30 minutes;
 * announcements always send. Ordinary channel chat sends no email.
 */
export function notifyMessage(messageId: string) {
  return safely("message alert", async () => {
    const { audience, isOnline } = await import("@/lib/messages");
    const [row] = await db
      .select({ m: message, ch: channel, author: user.name, co: company.shortName })
      .from(message)
      .innerJoin(channel, eq(message.channelId, channel.id))
      .leftJoin(user, eq(user.id, message.authorId))
      .leftJoin(company, eq(company.id, channel.companyId))
      .where(eq(message.id, messageId));
    if (!row || row.m.deletedAt || (row.ch.kind !== "direct" && !row.m.announcement)) return;
    const { m, ch } = row;
    const who = row.author ?? "Someone";
    const where = ch.kind === "group" ? "All Xanthos" : (row.co ?? "");
    const body = m.body.length > 800 ? m.body.slice(0, 800) + "…" : m.body;
    for (const p of await audience(ch)) {
      if (p.id === m.authorId || isOnline(p.id)) continue;
      const key = `${p.id}:${ch.id}`;
      if (!m.announcement && Date.now() - (lastMessageMail.get(key) ?? 0) < MESSAGE_MAIL_GAP) continue;
      lastMessageMail.set(key, Date.now());
      await sendSystemMail({
        to: [p.email],
        subject: m.announcement ? `Announcement from ${who} (${where})` : `${who} sent you a message`,
        text: [body || (m.fileName ? `(sent a file: ${m.fileName})` : ""), "", m.announcement ? "Please open it in the Hub and confirm you have read it:" : "Reply in the Hub:", hubUrl(`/messages/${ch.id}`)].join("\n"),
      });
    }
  });
}

const daysBetween =(from: string, to: string) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);

/**
 * Renewal reminders at 60, 30 and 7 days before a document expires, and on the
 * day. One email per person listing everything due, sent once per step.
 * Safe to run as often as you like.
 */
export async function runRenewalReminders(today = todayLagos()) {
  if (!systemMailOn()) return { sent: 0, items: 0, skipped: "SYSTEM_SMTP_URL not set" };
  const docs = await db
    .select({ doc: document, co: company })
    .from(document)
    .innerJoin(company, eq(document.companyId, company.id))
    .where(and(isNull(document.archivedAt), isNotNull(document.expiresOn)));
  const due = docs
    .map((r) => {
      const left = daysBetween(today, r.doc.expiresOn!);
      // The smallest step already reached, e.g. 20 days left → the 30-day reminder.
      const step = [...REMINDER_DAYS].sort((a, b) => a - b).find((s) => left <= s);
      return { ...r, left, step };
    })
    .filter((r) => r.step !== undefined);
  if (!due.length) return { sent: 0, items: 0 };

  const done = await db
    .select({ refId: reminderLog.refId, dueOn: reminderLog.dueOn, step: reminderLog.step })
    .from(reminderLog)
    .where(and(eq(reminderLog.kind, "document"), inArray(reminderLog.refId, due.map((d) => d.doc.id))));
  const pending = due.filter((d) => !done.some((x) => x.refId === d.doc.id && x.dueOn === d.doc.expiresOn && x.step === d.step));
  if (!pending.length) return { sent: 0, items: 0 };

  // Owner, admins and the accountant of each company look after its papers.
  const inbox = new Map<string, { email: string; name: string; items: typeof pending }>();
  for (const coId of new Set(pending.map((p) => p.co.id))) {
    for (const p of await people(coId, ["owner", "admin", "accountant"])) {
      const box = inbox.get(p.id) ?? { email: p.email, name: p.name, items: [] };
      box.items.push(...pending.filter((x) => x.co.id === coId));
      inbox.set(p.id, box);
    }
  }

  let sent = 0;
  for (const { email, items } of inbox.values()) {
    items.sort((a, b) => a.left - b.left);
    const expired = items.filter((i) => i.left < 0).length;
    const line = (i: (typeof items)[number]) =>
      `• ${i.doc.title} (${i.co.shortName}, ${categoryLabel(i.doc.category)}): ${
        i.left < 0 ? `EXPIRED ${formatDate(i.doc.expiresOn)}` : i.left === 0 ? "expires TODAY" : `expires ${formatDate(i.doc.expiresOn)}, in ${i.left} day${i.left === 1 ? "" : "s"}`
      }`;
    const ok = await sendSystemMail({
      to: [email],
      subject: expired
        ? `${expired} document${expired === 1 ? " has" : "s have"} expired${items.length > expired ? `, ${items.length - expired} more due soon` : ""}`
        : items.length === 1
          ? `Renewal due: ${items[0].doc.title} (${items[0].co.shortName})`
          : `${items.length} documents due for renewal`,
      text: `These company documents need renewing:\n\n${items.map(line).join("\n")}\n\nWhen the new certificate arrives, open the document in the Hub and upload it as a renewal:\n${hubUrl("/documents?status=due")}`,
    }).catch((e) => (console.error("[hub] reminder failed:", e), false));
    if (ok) sent++;
  }
  // If every email failed (mail server down), leave them pending for the next run.
  if (!sent) return { sent, items: pending.length };
  await db
    .insert(reminderLog)
    .values(pending.map((p) => ({ kind: "document", refId: p.doc.id, dueOn: p.doc.expiresOn!, step: p.step! })))
    .onConflictDoNothing();
  return { sent, items: pending.length };
}

/**
 * Tax and compliance reminders: 7 days before an item is due and on the day
 * (or the first run after, if missed). One email per person, sent once per step.
 */
export async function runComplianceReminders(today = todayLagos()) {
  if (!systemMailOn()) return { sent: 0, items: 0, skipped: "SYSTEM_SMTP_URL not set" };
  const companyIds = (await db.select({ id: company.id }).from(company)).map((c) => c.id);
  await ensureTemplates(companyIds);
  await ensureObligations(companyIds, today);
  const rows = await db
    .select({ o: obligation, name: obligationTemplate.name, co: company })
    .from(obligation)
    .innerJoin(obligationTemplate, eq(obligation.templateId, obligationTemplate.id))
    .innerJoin(company, eq(obligation.companyId, company.id))
    .where(and(eq(obligation.status, "due"), eq(obligationTemplate.active, true)));
  const due = rows
    .map((r) => {
      const left = daysBetween(today, r.o.dueOn);
      return { ...r, left, step: left <= 0 ? 0 : left <= 7 ? 7 : undefined };
    })
    .filter((r) => r.step !== undefined);
  if (!due.length) return { sent: 0, items: 0 };

  const done = await db
    .select({ refId: reminderLog.refId, dueOn: reminderLog.dueOn, step: reminderLog.step })
    .from(reminderLog)
    .where(and(eq(reminderLog.kind, "obligation"), inArray(reminderLog.refId, due.map((d) => d.o.id))));
  const pending = due.filter((d) => !done.some((x) => x.refId === d.o.id && x.dueOn === d.o.dueOn && x.step === d.step));
  if (!pending.length) return { sent: 0, items: 0 };

  const inbox = new Map<string, { email: string; items: typeof pending }>();
  for (const coId of new Set(pending.map((p) => p.co.id))) {
    for (const p of await people(coId, ["owner", "admin", "accountant"])) {
      const box = inbox.get(p.id) ?? { email: p.email, items: [] };
      box.items.push(...pending.filter((x) => x.co.id === coId));
      inbox.set(p.id, box);
    }
  }

  let sent = 0;
  for (const { email, items } of inbox.values()) {
    items.sort((a, b) => a.left - b.left);
    const late = items.filter((i) => i.left < 0).length;
    const line = (i: (typeof items)[number]) =>
      `• ${i.name}, ${periodLabel(i.o.period)} (${i.co.shortName}): ${
        i.left < 0 ? `OVERDUE since ${formatDate(i.o.dueOn)}` : i.left === 0 ? "due TODAY" : `due ${formatDate(i.o.dueOn)}, in ${i.left} day${i.left === 1 ? "" : "s"}`
      }`;
    const ok = await sendSystemMail({
      to: [email],
      subject: late
        ? `${late} tax or compliance item${late === 1 ? " is" : "s are"} overdue`
        : items.length === 1
          ? `Due ${items[0].left === 0 ? "today" : "soon"}: ${items[0].name} (${items[0].co.shortName})`
          : `${items.length} tax and compliance items due soon`,
      text: `These are due to be filed or paid:\n\n${items.map(line).join("\n")}\n\nWhen each is done, mark it filed in the Hub and attach the receipt:\n${hubUrl("/compliance")}`,
    }).catch((e) => (console.error("[hub] compliance reminder failed:", e), false));
    if (ok) sent++;
  }
  if (!sent) return { sent, items: pending.length };
  await db
    .insert(reminderLog)
    .values(pending.map((p) => ({ kind: "obligation", refId: p.o.id, dueOn: p.o.dueOn, step: p.step! })))
    .onConflictDoNothing();
  return { sent, items: pending.length };
}

/* ------------------------------------------------------------------ */
/* Websites and domains                                                */
/* ------------------------------------------------------------------ */

/**
 * Checks every site not checked in the last hour, emails the company's owner
 * and admins when a website has failed two checks in a row (and again when it
 * is back), then sends domain, hosting and padlock reminders.
 */
export async function runSiteJobs(today = todayLagos()) {
  const { checkStaleSites } = await import("@/lib/sites");
  const checked = await checkStaleSites(50);
  const mailOn = systemMailOn();
  let alerts = 0;

  if (mailOn) {
    const cos = await db.select({ id: company.id, shortName: company.shortName }).from(company);
    for (const { before, after } of checked) {
      const co = cos.find((c) => c.id === after.companyId);
      const failedTwice = after.downSince && !after.downAlertedAt && Date.now() - after.downSince.getTime() >= 40 * 60_000;
      const backUp = before.downAlertedAt && after.check?.web.ok;
      if (!failedTwice && !backUp) continue;
      const to = (await people(after.companyId, ["owner", "admin"])).map((p) => p.email);
      const ok = await sendSystemMail({
        to,
        subject: failedTwice ? `Website down: ${after.domain} (${co?.shortName ?? ""})` : `Website back up: ${after.domain}`,
        text: failedTwice
          ? `${after.domain} has not been answering since ${after.downSince!.toLocaleString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" })} (Lagos time).\n\nLast error: ${after.check?.web.error ?? (after.check?.web.status ? `error ${after.check.web.status}` : "no answer")}\n\nPlease tell Collab Tech. The Hub will email again when it is back.\n${hubUrl("/websites")}`
          : `${after.domain} is answering again.\n${hubUrl("/websites")}`,
      }).catch((e) => (console.error("[hub] site alert failed:", e), false));
      if (!ok) continue;
      alerts++;
      if (failedTwice) await db.update(site).set({ downAlertedAt: new Date() }).where(eq(site.id, after.id));
    }
  }
  const reminders = mailOn ? await runSiteReminders(today) : { sent: 0, items: 0, skipped: "SYSTEM_SMTP_URL not set" };
  return { checked: checked.length, alerts, reminders };
}

/**
 * Domain and hosting renewals at 60, 30 and 7 days and on the day; the padlock
 * (SSL) only when it is within a week of ending, which means automatic renewal
 * failed. Shared hosting is listed once with all its domains.
 */
export async function runSiteReminders(today = todayLagos()) {
  const { domainExpiry, SSL_WARN_DAYS } = await import("@/lib/site-meta");
  const rows = await db.select({ s: site, co: company }).from(site).innerJoin(company, eq(site.companyId, company.id));
  type Item = { kind: "domain" | "hosting" | "ssl"; s: typeof site.$inferSelect; co: typeof company.$inferSelect; dueOn: string; left: number; step: number };
  const items: Item[] = [];
  const stepFor = (left: number, steps: number[]) => [...steps].sort((a, b) => a - b).find((st) => left <= st);
  for (const { s, co } of rows) {
    const add = (kind: Item["kind"], dueOn: string | null | undefined, steps: number[]) => {
      if (!dueOn) return;
      const left = daysBetween(today, dueOn);
      const step = stepFor(left, steps);
      if (step !== undefined) items.push({ kind, s, co, dueOn, left, step });
    };
    add("domain", domainExpiry(s), REMINDER_DAYS);
    add("hosting", s.hostingRenewsOn, REMINDER_DAYS);
    add("ssl", s.check?.ssl.validTo, [SSL_WARN_DAYS, 0]);
  }
  if (!items.length) return { sent: 0, items: 0 };

  const kinds = ["domain", "hosting", "ssl"].map((k) => `site_${k}`);
  const done = await db
    .select({ kind: reminderLog.kind, refId: reminderLog.refId, dueOn: reminderLog.dueOn, step: reminderLog.step })
    .from(reminderLog)
    .where(and(inArray(reminderLog.kind, kinds), inArray(reminderLog.refId, [...new Set(items.map((i) => i.s.id))])));
  const pending = items.filter((i) => !done.some((x) => x.kind === `site_${i.kind}` && x.refId === i.s.id && x.dueOn === i.dueOn && x.step === i.step));
  if (!pending.length) return { sent: 0, items: 0 };

  const inbox = new Map<string, { email: string; items: Item[] }>();
  for (const coId of new Set(pending.map((p) => p.co.id))) {
    for (const p of await people(coId, ["owner", "admin"])) {
      const box = inbox.get(p.id) ?? { email: p.email, items: [] };
      box.items.push(...pending.filter((x) => x.co.id === coId));
      inbox.set(p.id, box);
    }
  }
  const when = (i: Item) =>
    i.left < 0 ? `EXPIRED ${formatDate(i.dueOn)}` : i.left === 0 ? "ends TODAY" : `${i.kind === "ssl" ? "ends" : "renews"} ${formatDate(i.dueOn)}, in ${i.left} day${i.left === 1 ? "" : "s"}`;

  let sent = 0;
  for (const { email, items: mine } of inbox.values()) {
    mine.sort((a, b) => a.left - b.left);
    const lines: string[] = [];
    // One line per shared hosting plan, naming every domain on it.
    const hostingSeen = new Set<string>();
    for (const i of mine) {
      if (i.kind === "hosting") {
        const key = `${i.s.hostingProvider}|${i.s.hostingServer}|${i.dueOn}`;
        if (hostingSeen.has(key)) continue;
        hostingSeen.add(key);
        const domains = mine.filter((x) => x.kind === "hosting" && `${x.s.hostingProvider}|${x.s.hostingServer}|${x.dueOn}` === key).map((x) => x.s.domain);
        lines.push(`• Hosting${i.s.hostingProvider ? ` (${i.s.hostingProvider})` : ""} for ${domains.join(", ")}: ${when(i)}`);
      } else if (i.kind === "domain") {
        lines.push(`• Domain ${i.s.domain}${i.s.registrar ? ` at ${i.s.registrar}` : ""}: ${when(i)}`);
      } else {
        lines.push(`• Padlock (SSL certificate) for ${i.s.domain}: ${when(i)}. It normally renews itself, so automatic renewal may have failed.`);
      }
    }
    const expired = mine.filter((i) => i.left < 0).length;
    const ok = await sendSystemMail({
      to: [email],
      subject:
        lines.length > 1
          ? `${lines.length} website renewals due${expired ? " (some overdue)" : ""}`
          : mine[0].kind === "hosting"
            ? `Hosting renewal ${expired ? "overdue" : "due"}: ${formatDate(mine[0].dueOn)}`
            : mine[0].kind === "domain"
              ? `Domain renewal ${expired ? "overdue" : "due"}: ${mine[0].s.domain}`
              : `Padlock (SSL) problem: ${mine[0].s.domain}`,
      text: `${lines.join("\n")}\n\nRenewals are paid in the Namecheap account. Please tell Collab Tech if you need help.\n${hubUrl("/websites")}`,
    }).catch((e) => (console.error("[hub] site reminder failed:", e), false));
    if (ok) sent++;
  }
  if (!sent) return { sent, items: pending.length };
  await db
    .insert(reminderLog)
    .values(pending.map((p) => ({ kind: `site_${p.kind}`, refId: p.s.id, dueOn: p.dueOn, step: p.step })))
    .onConflictDoNothing();
  return { sent, items: pending.length };
}
