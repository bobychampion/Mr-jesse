import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck2, CircleAlert, Settings2, Paperclip } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { complianceCompanies, listObligations, unconfirmedCount, type ObligationListRow } from "@/lib/compliance";
import { daysUntil, naira, periodLabel } from "@/lib/compliance-meta";
import { formatDate, todayLagos } from "@/lib/document-meta";
import { CompanyBadge } from "@/components/company-badge";
import { DuePill } from "./due-pill";

export const metadata = { title: "Tax & compliance" };

export default async function CompliancePage({ searchParams }: PageProps<"/compliance">) {
  const viewer = await getViewer();
  const companies = complianceCompanies(viewer);
  if (!companies.length) redirect("/");
  const sp = await searchParams;
  const done = sp.show === "done";
  const today = todayLagos();
  const all = await listObligations(viewer);
  const open = all.filter((r) => r.o.status === "due" && r.t.active);
  const closed = all.filter((r) => r.o.status !== "due").sort((a, b) => b.o.dueOn.localeCompare(a.o.dueOn));
  const unconfirmed = await unconfirmedCount(companies.map((c) => c.id));
  const showCompany = viewer.scope.length > 1;

  const groups = done
    ? [{ title: "Filed or not needed", rows: closed.slice(0, 60) }]
    : [
        { title: "Overdue", rows: open.filter((r) => daysUntil(r.o.dueOn, today) < 0), alert: true },
        { title: "Due in the next 30 days", rows: open.filter((r) => daysUntil(r.o.dueOn, today) >= 0 && daysUntil(r.o.dueOn, today) <= 30) },
        { title: "Later", rows: open.filter((r) => daysUntil(r.o.dueOn, today) > 30) },
      ];
  const overdue = groups[0].rows.length;

  const row = (r: ObligationListRow) => (
    <li key={r.o.id}>
      <Link href={`/compliance/${r.o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-canvas/60 sm:px-5">
        {showCompany && <CompanyBadge company={r.company} size={28} />}
        <div className="min-w-0 flex-1 basis-56">
          <p className="truncate font-medium">{r.t.name}</p>
          <p className="truncate text-sm text-muted">
            {periodLabel(r.o.period)} · due {formatDate(r.o.dueOn)}
            {showCompany && ` · ${r.company.shortName}`}
          </p>
        </div>
        <span className="flex items-center gap-3 text-sm">
          {r.o.amountKobo !== null && <span className="text-muted">{naira(r.o.amountKobo)}</span>}
          {r.o.proofUrl && <Paperclip className="h-4 w-4 text-muted" aria-label="Proof attached" />}
          <DuePill status={r.o.status} dueOn={r.o.dueOn} today={today} />
        </span>
      </Link>
    </li>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Tax &amp; compliance</h1>
          <p className="mt-1 text-muted">Filing and payment dates{viewer.current ? ` for ${viewer.current.name}` : ""}. Mark each one filed and link the receipt in Google Drive.</p>
        </div>
        <Link href="/compliance/templates" className="btn-ghost">
          <Settings2 className="h-4 w-4" aria-hidden="true" /> Dates and obligations
        </Link>
      </div>

      {unconfirmed > 0 && (
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>
              {unconfirmed} due date{unconfirmed === 1 ? " is" : "s are"} still to be checked{viewer.role === "accountant" ? "" : " by the accountant"}.
            </strong>{" "}
            The starting dates follow the usual rules, but the 2025 tax reforms changed some of them.{" "}
            <Link href="/compliance/templates" className="font-medium underline underline-offset-2">
              Review the dates
            </Link>
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
        {[
          { href: "/compliance", label: "To do", n: open.length, on: !done, alert: overdue > 0 },
          { href: "/compliance?show=done", label: "Done", n: closed.length, on: done, alert: false },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.on ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset ${t.on ? "bg-ink text-white ring-ink" : t.alert ? "bg-red-50 text-red-700 ring-red-200" : "bg-white ring-line hover:bg-gray-50"}`}
          >
            {t.label} <span className={t.on ? "opacity-70" : "text-muted"}>{t.n}</span>
          </Link>
        ))}
      </div>

      {groups.every((g) => g.rows.length === 0) ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <CalendarCheck2 className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">{done ? "Nothing filed yet" : "Nothing due"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">{done ? "Items you mark as filed appear here with their receipts." : "Everything is filed. New items appear about ten weeks before they fall due."}</p>
        </div>
      ) : (
        groups
          .filter((g) => g.rows.length)
          .map((g) => (
            <section key={g.title} aria-label={g.title}>
              <h2 className={`text-sm font-semibold tracking-wide uppercase ${"alert" in g && g.alert ? "text-red-700" : "text-muted"}`}>
                {g.title} <span className="font-normal">({g.rows.length})</span>
              </h2>
              <ul className="panel mt-2 divide-y divide-line">{g.rows.map(row)}</ul>
            </section>
          ))
      )}
    </div>
  );
}
