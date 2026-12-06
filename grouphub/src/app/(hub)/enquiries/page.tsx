import type { Metadata } from "next";
import Link from "next/link";
import { Inbox, Search } from "lucide-react";
import { getViewer, roleIn } from "@/lib/viewer";
import { listEnquiries, seesAllEnquiries } from "@/lib/enquiries";
import { tabs, timeAgo } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";
import { StatusPill } from "./status-pill";

export const metadata: Metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/enquiries">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const tab = tabs.find((t) => t.id === one("tab")) ?? tabs[0];
  const q = one("q").trim().toLowerCase();

  const viewer = await getViewer();
  const manager = viewer.scope.some((c) => seesAllEnquiries(roleIn(viewer, c.id)));
  const all = await listEnquiries(viewer);
  const counts = Object.fromEntries(tabs.map((t) => [t.id, all.filter((r) => t.match.includes(r.e.status)).length]));
  const rows = all.filter(
    (r) => tab.match.includes(r.e.status) && (!q || [r.e.name, r.e.organisation, r.e.email, r.e.phone, r.e.message].some((s) => s?.toLowerCase().includes(q))),
  );
  const showCompany = viewer.scope.length > 1;
  const visibleTabs = manager ? tabs : tabs.filter((t) => t.id !== "spam");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Enquiries</h1>
        <p className="mt-1 text-muted">
          {manager ? "Messages sent through the company websites." : "Website enquiries handed to you."}
          {viewer.current ? ` ${viewer.current.name}.` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
        {visibleTabs.map((t) => (
          <Link
            key={t.id}
            href={`/enquiries?tab=${t.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset ${
              t.id === tab.id ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-gray-50"
            }`}
          >
            {t.label} <span className={t.id === tab.id ? "opacity-70" : "text-muted"}>{counts[t.id]}</span>
          </Link>
        ))}
        <form action="/enquiries" className="relative ml-auto min-w-56 flex-1 sm:max-w-xs">
          <input type="hidden" name="tab" value={tab.id} />
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <label htmlFor="q" className="sr-only">
            Search enquiries
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Search name, email, message" className="field pl-9" />
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <Inbox className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">{all.length === 0 ? "No enquiries yet" : "Nothing here"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {all.length === 0
              ? manager
                ? "When someone fills in the contact form on a company website, it lands here."
                : "When an enquiry is handed to you, it appears here."
              : q
                ? "Try a different search."
                : `No ${tab.label.toLowerCase()} enquiries.`}
          </p>
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {rows.map((r) => (
            <li key={r.e.id}>
              <Link href={`/enquiries/${r.e.id}`} className="flex gap-4 px-4 py-4 hover:bg-canvas/60 sm:px-5">
                {showCompany && (
                  <span className="pt-0.5">
                    <CompanyBadge company={r.company} size={28} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`truncate ${r.e.status === "new" ? "font-bold" : "font-medium"}`}>{r.e.name}</span>
                    {r.e.organisation && <span className="truncate text-sm text-muted">· {r.e.organisation}</span>}
                    <span className="ml-auto shrink-0 text-xs text-muted">{timeAgo(r.e.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-ink/80">{r.e.typeLabel}</p>
                  <p className="mt-0.5 line-clamp-1 text-sm text-muted">{r.e.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <StatusPill status={r.e.status} />
                    {r.assignee ? <span>With {r.assignee}</span> : manager && r.e.status !== "spam" && <span className="text-amber-700">Not assigned</span>}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
