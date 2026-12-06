import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, UserPlus, Users, KeyRound, Phone } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { listStaff, staffCompanies } from "@/lib/staff";
import { CompanyBadge } from "@/components/company-badge";
import { Avatar, staffPhotoUrl } from "@/components/avatar";

export const metadata = { title: "Staff" };

const views = [
  { id: "active", label: "Active" },
  { id: "exited", label: "Exited" },
  { id: "all", label: "All" },
] as const;

export default async function StaffPage({ searchParams }: PageProps<"/staff">) {
  const viewer = await getViewer();
  if (!staffCompanies(viewer).length) redirect("/");
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").trim().toLowerCase();
  const view = views.find((v) => v.id === one("show")) ?? views[0];

  const all = await listStaff(viewer);
  const counts = { active: all.filter((r) => r.s.status === "active").length, exited: all.filter((r) => r.s.status === "exited").length, all: all.length };
  const rows = all.filter(
    (r) =>
      (view.id === "all" || r.s.status === view.id) &&
      (!q || [r.s.name, r.s.jobTitle, r.s.department, r.s.email, r.s.phone].some((v) => v?.toLowerCase().includes(q))),
  );
  const showCompany = viewer.scope.length > 1;
  const link = (show: string) => {
    const p = new URLSearchParams({ ...(show !== "active" && { show }), ...(q && { q }) });
    return p.size ? `/staff?${p}` : "/staff";
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Staff</h1>
          <p className="mt-1 text-muted">Staff records{viewer.current ? ` for ${viewer.current.name}` : ""}. Only the owner and company admins see this page.</p>
        </div>
        <Link href="/staff/new" className="btn-primary">
          <UserPlus className="h-4 w-4" aria-hidden="true" /> Add a person
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {views.map((v) => (
            <Link
              key={v.id}
              href={link(v.id)}
              aria-current={view.id === v.id ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset ${view.id === v.id ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-gray-50"}`}
            >
              {v.label} <span className={view.id === v.id ? "opacity-70" : "text-muted"}>{counts[v.id]}</span>
            </Link>
          ))}
        </div>
        <form action="/staff" className="relative min-w-56 flex-1">
          {view.id !== "active" && <input type="hidden" name="show" value={view.id} />}
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <label htmlFor="q" className="sr-only">
            Search staff
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Search name, job, department or phone" className="field pl-9" />
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <Users className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">{all.length === 0 ? "No staff records yet" : "Nobody matches"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {all.length === 0 ? "Add each person who works for the company. You can give them a Hub sign-in from their record." : "Try a different search."}
          </p>
          {all.length === 0 && (
            <Link href="/staff/new" className="btn-primary mt-6">
              Add the first person
            </Link>
          )}
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {rows.map((r) => (
            <li key={r.s.id}>
              <Link href={`/staff/${r.s.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-canvas/60 sm:px-5">
                <Avatar name={r.s.name} src={staffPhotoUrl(r.s)} size={40} />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate font-medium">
                    {r.s.name}
                    {r.s.status === "exited" && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-muted">Left</span>}
                  </p>
                  <p className="truncate text-sm text-muted">{[r.s.jobTitle, r.s.department, showCompany && r.company.shortName].filter(Boolean).join(" · ") || "No job title yet"}</p>
                </div>
                <span className="flex items-center gap-4 text-sm text-muted">
                  {r.s.phone && (
                    <span className="hidden items-center gap-1.5 sm:inline-flex">
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      {r.s.phone}
                    </span>
                  )}
                  {r.hubRole && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800" title="Can sign in to the Hub">
                      <KeyRound className="h-3 w-3" aria-hidden="true" /> Hub
                    </span>
                  )}
                  {showCompany && <CompanyBadge company={r.company} size={24} />}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
