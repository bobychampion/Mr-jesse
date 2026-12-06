import Link from "next/link";
import { and, count, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { AlertTriangle, ArrowRight, Cake, Circle, ExternalLink, Megaphone, PartyPopper } from "lucide-react";
import { db } from "@/db/client";
import { activity, membership, user } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { nav } from "@/lib/nav";
import { knownDeadlines, setupChecklist } from "@/lib/setup";
import { listDocuments } from "@/lib/documents";
import { listEnquiries } from "@/lib/enquiries";
import { timeAgo } from "@/lib/enquiry-meta";
import { expiry, todayLagos } from "@/lib/document-meta";
import { ExpiryPill } from "./documents/expiry-pill";
import { DuePill } from "./compliance/due-pill";
import { complianceCompanies, listObligations } from "@/lib/compliance";
import { daysUntil as daysTo, periodLabel } from "@/lib/compliance-meta";
import { usableMailboxes } from "@/lib/mail/access";
import { unreadCount, within } from "@/lib/mail/imap";
import { CompanyBadge } from "@/components/company-badge";
import { NavIcon } from "@/components/icons";
import { pendingAnnouncements, unreadCounts, visibleChannels } from "@/lib/messages";
import { listStaff } from "@/lib/staff";
import { daysToNext, shortDate, yearsBetween } from "@/lib/staff-meta";
import { Avatar, staffPhotoUrl } from "@/components/avatar";
import { listSites, siteCompanies } from "@/lib/sites";
import { siteStatus } from "@/lib/site-meta";
import { LightPill } from "./websites/light-pill";

export const metadata = { title: "Today" };

const lagos = "Africa/Lagos";
const daysUntil = (iso: string) => Math.ceil((new Date(iso + "T23:59:59+01:00").getTime() - Date.now()) / 86_400_000);

function greeting() {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: lagos }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const actionLabel: Record<string, string> = {
  "auth.sign_in": "signed in",
  "auth.two_factor_reset": "had two-step sign-in reset",
  "document.create": "added",
  "document.update": "edited",
  "document.upload": "uploaded the scan of",
  "document.renew": "uploaded a renewed",
  "document.archive": "archived",
  "document.download": "downloaded",
  "document.tender_pack": "made a tender pack for",
  "enquiry.received": "New website enquiry from",
  "enquiry.contacted": "marked as contacted:",
  "enquiry.quoted": "marked as quoted:",
  "enquiry.won": "marked as won:",
  "enquiry.lost": "marked as lost:",
  "enquiry.spam": "marked as spam:",
  "enquiry.new": "reopened the enquiry from",
  "mail.send": "sent an email from",
  "mail.mailbox_add": "connected the mailbox",
  "mail.mailbox_update": "changed the settings of",
  "mail.mailbox_remove": "removed the mailbox",
  "staff.add": "added the staff record for",
  "staff.update": "updated the staff record for",
  "staff.file_upload": "uploaded a staff paper for",
  "staff.file_delete": "deleted a staff paper of",
  "staff.file_open": "opened a staff paper of",
  "staff.access_grant": "gave Hub access to",
  "staff.access_remove": "removed the Hub access of",
  "staff.role": "changed the Hub role of",
  "staff.password_reset": "reset the Hub password of",
  "staff.exit": "marked as left:",
  "staff.reinstate": "marked as active again:",
  "message.announce": "posted an announcement:",
  "compliance.filed": "marked as filed:",
  "compliance.not_applicable": "marked as not needed:",
  "compliance.reopened": "reopened",
  "compliance.template_add": "added the obligation",
  "compliance.template_update": "changed the dates of",
  "compliance.template_off": "switched off",
  "compliance.template_on": "switched on",
  "compliance.template_confirm": "confirmed the dates of",
  "site.add": "added the website",
  "site.update": "changed the details of",
  "site.remove": "removed the website",
};

const attention = [
  { icon: "documents", title: "Renewals due", href: "/documents" },
  { icon: "compliance", title: "Tax & compliance due", href: "/compliance" },
  { icon: "enquiries", title: "New website enquiries", href: "/enquiries" },
  { icon: "mail", title: "Unread email", href: "/mail" },
  { icon: "messages", title: "Team messages", href: "/messages" },
  { icon: "websites", title: "Websites & domains", href: "/websites" },
  { icon: "clients", title: "Contracts ending soon", href: "/clients" },
] as const;

export default async function TodayPage() {
  const viewer = await getViewer();
  const manager = viewer.role === "owner" || viewer.role === "admin";
  const scopeIds = viewer.scope.map((c) => c.id);

  const people = await db
    .select({ companyId: membership.companyId, n: count() })
    .from(membership)
    .where(inArray(membership.companyId, scopeIds))
    .groupBy(membership.companyId);
  const peopleBy = Object.fromEntries(people.map((p) => [p.companyId, p.n]));

  const recent = manager
    ? await db
        .select({ at: activity.at, action: activity.action, target: activity.target, name: user.name })
        .from(activity)
        .leftJoin(user, eq(activity.userId, user.id))
        // Admins see their own companies' records, plus sign-ins by their people.
        .where(
          viewer.isOwner
            ? undefined
            : or(
                inArray(activity.companyId, scopeIds),
                and(
                  isNull(activity.companyId),
                  inArray(activity.userId, db.select({ id: membership.userId }).from(membership).where(inArray(membership.companyId, scopeIds))),
                ),
              ),
        )
        .orderBy(desc(activity.at))
        .limit(6)
    : [];

  // "Dr. Allen-Ameri Jessie Domokuma" → "Dr. Allen-Ameri"; "Ada Obi" → "Ada".
  const [, title, rest] = viewer.user.name.match(/^((?:Dr|Mr|Mrs|Ms|Engr|Chief|Prof)\.?)\s+(.*)$/i) ?? [, "", viewer.user.name];
  const today = todayLagos();
  const docs = (await listDocuments(viewer)).map((r) => ({ ...r, exp: expiry(r.doc.expiresOn, today) }));
  const due = docs.filter((r) => r.exp.kind === "expired" || r.exp.kind === "soon" || r.exp.kind === "upcoming");
  const expiredN = due.filter((r) => r.exp.kind === "expired").length;
  const tracking = docs.some((r) => r.doc.expiresOn);
  const enquiries = await listEnquiries(viewer, { excludeSpam: true });
  const fresh = enquiries.filter((r) => r.e.status === "new");
  // Unread mail per inbox, straight from the mail servers (a slow server is skipped, not waited for).
  const boxes = await usableMailboxes(viewer);
  const unread = await Promise.all(boxes.map((b) => within(unreadCount(b), 2500, null)));
  const unreadTotal = unread.reduce<number>((n, u) => n + (u ?? 0), 0);
  const busiest = boxes.map((b, i) => ({ address: b.address, n: unread[i] ?? 0 })).filter((b) => b.n > 0);
  // Team messages: unread chat and announcements still to confirm.
  const channels = await visibleChannels(viewer);
  const [unreadMsgs, toConfirm] = await Promise.all([unreadCounts(viewer, channels.map((c) => c.channel.id)), pendingAnnouncements(viewer, channels)]);
  const unreadMsgTotal = Object.values(unreadMsgs).reduce((a, b) => a + b, 0);
  // Birthdays and work anniversaries in the next 7 days (managers only: personal data).
  const thisWeek = manager
    ? (await listStaff(viewer))
        .filter((r) => r.s.status === "active")
        .flatMap((r) => [
          ...(r.s.birthday && daysToNext(r.s.birthday, today) <= 6 ? [{ r, kind: "birthday" as const, days: daysToNext(r.s.birthday, today), years: 0 }] : []),
          ...(r.s.startDate && daysToNext(r.s.startDate, today) <= 6 && yearsBetween(r.s.startDate, today) + (daysToNext(r.s.startDate, today) === 0 ? 0 : 1) >= 1
            ? [{ r, kind: "anniversary" as const, days: daysToNext(r.s.startDate, today), years: yearsBetween(r.s.startDate, today) + (daysToNext(r.s.startDate, today) === 0 ? 0 : 1) }]
            : []),
        ])
        .sort((a, b) => a.days - b.days)
    : [];
  // Tax and compliance: overdue, or due within 14 days (owner, admins, accountant).
  const tax = complianceCompanies(viewer).length
    ? (await listObligations(viewer)).filter((r) => r.o.status === "due" && r.t.active && daysTo(r.o.dueOn, today) <= 14)
    : null;
  // Websites: anything down, insecure or due for renewal (owner and admins).
  const sites = siteCompanies(viewer).length ? (await listSites(viewer)).map((r) => ({ ...r, st: siteStatus(r.s, today) })) : null;
  const siteIssues = (sites ?? [])
    .filter((r) => r.st.overall === "bad" || r.st.overall === "warn")
    .map((r) => {
      const parts = [
        { what: "Website", ...r.st.web },
        { what: "Padlock", ...r.st.ssl },
        { what: "Domain", ...r.st.domain },
        { what: "Hosting", ...r.st.hosting },
        { what: "Email setup", ...r.st.email },
      ];
      const worst = parts.find((p) => p.light === "bad") ?? parts.find((p) => p.light === "warn")!;
      return { ...r, worst };
    })
    .sort((a, b) => (a.st.overall === b.st.overall ? 0 : a.st.overall === "bad" ? -1 : 1));
  const sitesDown = (sites ?? []).filter((r) => r.st.web.light === "bad").length;
  const taxLate = tax?.filter((r) => daysTo(r.o.dueOn, today) < 0).length ?? 0;
  const stats: Partial<Record<string, { text: string; tone: string }>> = {
    ...(tax && {
      "/compliance": tax.length
        ? { text: [taxLate && `${taxLate} overdue`, tax.length - taxLate && `${tax.length - taxLate} due within 14 days`].filter(Boolean).join(" · "), tone: taxLate ? "text-red-700" : "text-amber-700" }
        : { text: "Nothing due in the next 14 days.", tone: "text-muted" },
    }),
    ...(sites && {
      "/websites": sitesDown
        ? { text: `${sitesDown} site${sitesDown === 1 ? " is" : "s are"} not answering`, tone: "text-red-700" }
        : siteIssues.length
          ? { text: `${siteIssues.length} need${siteIssues.length === 1 ? "s" : ""} attention`, tone: "text-amber-700" }
          : { text: sites.length ? `All ${sites.length} site${sites.length === 1 ? "" : "s"} up and secure.` : "No websites added yet.", tone: "text-muted" },
    }),
    "/messages": toConfirm.length
      ? { text: [`${toConfirm.length} announcement${toConfirm.length === 1 ? "" : "s"} to read`, unreadMsgTotal && `${unreadMsgTotal} unread message${unreadMsgTotal === 1 ? "" : "s"}`].filter(Boolean).join(" · "), tone: "text-amber-700" }
      : unreadMsgTotal
        ? { text: `${unreadMsgTotal} unread message${unreadMsgTotal === 1 ? "" : "s"}`, tone: "text-blue-700" }
        : { text: "All caught up.", tone: "text-muted" },
    "/mail": !boxes.length
      ? { text: "No mailbox connected yet.", tone: "text-muted" }
      : unreadTotal
        ? { text: busiest.map((b) => `${b.n} unread in ${b.address}`).join(" · "), tone: "text-blue-700" }
        : { text: unread.every((u) => u === null) ? "Mail server not answering." : "All read.", tone: "text-muted" },
    "/enquiries": fresh.length
      ? { text: `${fresh.length} new, the oldest ${timeAgo(fresh[fresh.length - 1].e.createdAt)}`, tone: "text-blue-700" }
      : { text: enquiries.length ? "No new enquiries." : "No enquiries yet.", tone: "text-muted" },
    "/documents": due.length
      ? { text: [expiredN && `${expiredN} expired`, due.length - expiredN && `${due.length - expiredN} due within 60 days`].filter(Boolean).join(" · "), tone: expiredN ? "text-red-700" : "text-amber-700" }
      : { text: docs.length ? "Nothing due in the next 60 days." : "No documents in the vault yet.", tone: "text-muted" },
  };

  const firstName = title ? `${title} ${rest.split(/\s+/)[0]}` : rest.split(/\s+/)[0];
  const dateLine = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: lagos }).format(new Date());

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <p className="text-sm text-muted">{dateLine}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
          {greeting()}, {firstName}
        </h1>
        <p className="mt-1 text-muted">
          {viewer.current ? `Viewing ${viewer.current.name}.` : `Viewing all ${viewer.scope.length} companies.`}
        </p>
      </div>

      {manager &&
        !tracking &&
        knownDeadlines.map((d) => {
          const left = daysUntil(d.date);
          if (left < 0) return null;
          return (
            <div key={d.title} className="flex gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              <div>
                <p className="font-semibold text-amber-900">
                  {d.title} in {left} day{left === 1 ? "" : "s"}
                </p>
                <p className="mt-1 text-sm text-amber-900/80">{d.detail}</p>
              </div>
            </div>
          );
        })}

      {tax && tax.length > 0 && (
        <section className="panel p-5 sm:p-6" aria-labelledby="tax-h">
          <div className="flex items-center justify-between gap-4">
            <h2 id="tax-h" className="font-semibold">
              Tax &amp; compliance due
            </h2>
            <Link href="/compliance" className="text-sm font-medium text-muted hover:text-ink">
              See all
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {tax.slice(0, 6).map((r) => (
              <li key={r.o.id}>
                <Link href={`/compliance/${r.o.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:opacity-80">
                  {viewer.scope.length > 1 && <CompanyBadge company={r.company} size={24} />}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {r.t.name} <span className="font-normal text-muted">· {periodLabel(r.o.period)}</span>
                  </span>
                  <DuePill status={r.o.status} dueOn={r.o.dueOn} today={today} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {siteIssues.length > 0 && (
        <section className="panel p-5 sm:p-6" aria-labelledby="sites-h">
          <div className="flex items-center justify-between gap-4">
            <h2 id="sites-h" className="font-semibold">
              Websites and domains
            </h2>
            <Link href="/websites" className="text-sm font-medium text-muted hover:text-ink">
              See all
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {siteIssues.map((r) => (
              <li key={r.s.id}>
                <Link href={`/websites#site-${r.s.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:opacity-80">
                  {viewer.scope.length > 1 && <CompanyBadge company={r.company} size={24} />}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    {r.s.domain} <span className="font-normal text-muted">· {r.worst.what}</span>
                  </span>
                  <LightPill light={r.worst.light} label={r.worst.label} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {due.length > 0 && (
        <section className="panel p-5 sm:p-6" aria-labelledby="renewals-h">
          <div className="flex items-center justify-between gap-4">
            <h2 id="renewals-h" className="font-semibold">
              Renewals
            </h2>
            <Link href="/documents?status=due" className="text-sm font-medium text-muted hover:text-ink">
              See all
            </Link>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {due.slice(0, 6).map((r) => (
              <li key={r.doc.id}>
                <Link href={`/documents/${r.doc.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 hover:opacity-80">
                  {viewer.scope.length > 1 && <CompanyBadge company={r.company} size={24} />}
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.doc.title}</span>
                  <ExpiryPill expiresOn={r.doc.expiresOn} today={today} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {toConfirm.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:p-6" aria-labelledby="announce-h">
          <h2 id="announce-h" className="flex items-center gap-2 font-semibold text-amber-950">
            <Megaphone className="h-4 w-4" aria-hidden="true" /> Announcement{toConfirm.length === 1 ? "" : "s"} for you to read
          </h2>
          <ul className="mt-3 divide-y divide-amber-200">
            {toConfirm.slice(0, 4).map((a) => (
              <li key={a.m.id}>
                <Link href={`/messages/${a.m.channelId}#m-${a.m.id}`} className="block py-2.5 hover:opacity-80">
                  <p className="text-xs font-medium text-amber-900/70">
                    {a.author ?? "Someone"} in {a.channelLabel} · {timeAgo(a.m.createdAt)}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-amber-950">{a.m.body || a.m.fileName}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {thisWeek.length > 0 && (
        <section className="panel p-5 sm:p-6" aria-labelledby="week-h">
          <h2 id="week-h" className="font-semibold">
            Birthdays and work anniversaries this week
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {thisWeek.map(({ r, kind, days, years }) => (
              <li key={`${r.s.id}-${kind}`}>
                <Link href={`/staff/${r.s.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                  <Avatar name={r.s.name} src={staffPhotoUrl(r.s)} size={32} />
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="font-medium">{r.s.name}</span>
                    <span className="text-muted">
                      {" "}
                      {kind === "birthday" ? "birthday" : `${years} year${years === 1 ? "" : "s"} at ${r.company.shortName}`} ·{" "}
                      {days === 0 ? "today" : days === 1 ? "tomorrow" : shortDate(kind === "birthday" ? r.s.birthday : r.s.startDate, false)}
                    </span>
                  </span>
                  {kind === "birthday" ? <Cake className="h-4 w-4 text-rose-500" aria-hidden="true" /> : <PartyPopper className="h-4 w-4 text-amber-500" aria-hidden="true" />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="attention-h">
        <h2 id="attention-h" className="text-sm font-semibold tracking-wide text-muted uppercase">
          Needs your attention
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {attention.map((a) => {
            const item = nav.find((n) => n.href === a.href)!;
            if (!item.roles.includes(viewer.role)) return null;
            return (
              <Link key={a.title} href={a.href} className="panel group flex flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-ink">
                    <NavIcon name={a.icon} className="h-5 w-5" />
                  </span>
                  {item.comingWeek && <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-muted">From week {item.comingWeek}</span>}
                </div>
                <p className="mt-4 font-semibold">{a.title}</p>
                {stats[a.href] ? (
                  <p className={`mt-1 flex-1 text-sm font-medium ${stats[a.href]!.tone}`}>{stats[a.href]!.text}</p>
                ) : (
                  <p className="mt-1 flex-1 text-sm text-muted">{item.blurb}</p>
                )}
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-ink/70 group-hover:text-ink">
                  Open {item.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="companies-h">
        <h2 id="companies-h" className="text-sm font-semibold tracking-wide text-muted uppercase">
          {viewer.scope.length > 1 ? "Your companies" : "Company"}
        </h2>
        <div className={`mt-3 grid gap-4 ${viewer.scope.length > 1 ? "md:grid-cols-3" : "max-w-md"}`}>
          {viewer.scope.map((c) => (
            <div key={c.id} className="panel overflow-hidden">
              <div className="h-1.5" style={{ background: c.colour }} />
              <div className="p-5">
                <div className="flex items-center gap-3">
                  <CompanyBadge company={c} size={36} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{c.name}</p>
                    <p className="text-xs text-muted">{c.rc ? `RC ${c.rc}` : "RC number to confirm"}</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">People on the Hub</dt>
                    <dd className="font-semibold">{peopleBy[c.id] ?? 0}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="shrink-0 text-muted">Website</dt>
                    <dd className="min-w-0 truncate font-semibold">
                      {c.websiteUrl ? (
                        <a href={c.websiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                          {c.websiteUrl.replace(/^https?:\/\/(www\.)?/, "")}
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="font-normal text-muted">In progress</span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          ))}
        </div>
      </section>

      {manager && (
        <div className="grid gap-6 lg:grid-cols-2">
          {viewer.isOwner && (
            <section className="panel p-5 sm:p-6" aria-labelledby="setup-h">
              <h2 id="setup-h" className="font-semibold">
                Getting set up
              </h2>
              <p className="mt-1 text-sm text-muted">What the Hub needs from you to go live.</p>
              <ul className="mt-4 space-y-3">
                {setupChecklist.map((s) => (
                  <li key={s.title} className="flex gap-3">
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium">{s.title}</p>
                      <p className="text-sm text-muted">{s.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="panel p-5 sm:p-6" aria-labelledby="activity-h">
            <h2 id="activity-h" className="font-semibold">
              Recent activity
            </h2>
            {recent.length === 0 ? (
              <p className="mt-4 text-sm text-muted">Nothing yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {recent.map((r, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <span>
                      {r.action !== "enquiry.received" && <span className="font-medium">{r.name ?? "Someone"} </span>}
                      {actionLabel[r.action] ?? r.action}
                      {r.target && (r.action.startsWith("document.") || r.action.startsWith("enquiry.") || r.action.startsWith("compliance.")) && <> “{r.target}”</>}
                      {r.target && (r.action.startsWith("mail.") || r.action.startsWith("staff.") || r.action.startsWith("site.")) && <> {r.target}</>}
                      {r.target && r.action.startsWith("message.") && <> “{r.target}”</>}
                    </span>
                    <time className="shrink-0 text-xs text-muted" dateTime={r.at.toISOString()}>
                      {new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: lagos }).format(r.at)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
