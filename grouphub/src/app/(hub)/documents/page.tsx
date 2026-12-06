import type { Metadata } from "next";
import Link from "next/link";
import { FileText, FilePlus2, Package, Search, Paperclip, CircleAlert } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { listDocuments, manageableCompanies } from "@/lib/documents";
import { categories, categoryLabel, expiry, todayLagos, type ExpiryKind } from "@/lib/document-meta";
import type { DocumentCategory } from "@/db/schema";
import { CompanyBadge } from "@/components/company-badge";
import { ExpiryPill } from "./expiry-pill";

export const metadata: Metadata = { title: "Certificates" };

const filters: { id: string; label: string; match: (k: ExpiryKind) => boolean }[] = [
  { id: "expired", label: "Expired", match: (k) => k === "expired" },
  { id: "due", label: "Due in 60 days", match: (k) => k === "soon" || k === "upcoming" },
  { id: "valid", label: "Valid", match: (k) => k === "valid" },
  { id: "none", label: "No expiry", match: (k) => k === "none" },
];

export default async function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const q = one("q").trim().toLowerCase();
  const cat = one("cat") as DocumentCategory | "";
  const status = filters.find((f) => f.id === one("status"));

  const viewer = await getViewer();
  const canAdd = manageableCompanies(viewer).length > 0;
  const today = todayLagos();
  const all = (await listDocuments(viewer)).map((r) => ({ ...r, exp: expiry(r.doc.expiresOn, today) }));

  const counts = Object.fromEntries(filters.map((f) => [f.id, all.filter((r) => f.match(r.exp.kind)).length]));
  const noFile = all.filter((r) => !r.file).length;
  const rows = all.filter(
    (r) =>
      (!cat || r.doc.category === cat) &&
      (!status || status.match(r.exp.kind)) &&
      (!q || [r.doc.title, r.doc.number, r.doc.issuer, r.company.name].some((s) => s?.toLowerCase().includes(q))),
  );
  const showCompany = viewer.scope.length > 1;
  const link = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(cat && { cat }), ...(status && { status: status.id }), ...patch });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/documents${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Certificates</h1>
          <p className="mt-1 text-muted">Certificates, licences and registrations with expiry dates, scans kept in Google Drive{viewer.current ? ` for ${viewer.current.name}` : ""}.</p>
        </div>
        {canAdd && (
          <div className="flex flex-wrap gap-2">
            <Link href="/documents/tender" className="btn-ghost">
              <Package className="h-4 w-4" aria-hidden="true" /> Tender pack
            </Link>
            <Link href="/documents/new" className="btn-primary">
              <FilePlus2 className="h-4 w-4" aria-hidden="true" /> Add document
            </Link>
          </div>
        )}
      </div>

      {one("archived") && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Document archived. Its files and history are kept.</p>}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        <Link href={link({ status: "" })} className={chip(!status)}>
          All <span className="text-muted">{all.length}</span>
        </Link>
        {filters.map((f) => (
          <Link key={f.id} href={link({ status: f.id })} className={chip(status?.id === f.id, f.id === "expired" && counts[f.id] > 0)}>
            {f.label} <span className={status?.id === f.id ? "opacity-70" : "text-muted"}>{counts[f.id]}</span>
          </Link>
        ))}
      </div>

      <form className="flex flex-wrap gap-3" action="/documents">
        {status && <input type="hidden" name="status" value={status.id} />}
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <label htmlFor="q" className="sr-only">
            Search
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Search title, number or issuer" className="field pl-9" />
        </div>
        <label htmlFor="cat" className="sr-only">
          Category
        </label>
        <select id="cat" name="cat" defaultValue={cat} className="field w-auto">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <button className="btn-ghost">Filter</button>
      </form>

      {canAdd && noFile > 0 && (
        <p className="flex items-center gap-2 text-sm text-muted">
          <CircleAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
          {noFile} document{noFile === 1 ? " is" : "s are"} waiting for a scan.
        </p>
      )}

      {rows.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <FileText className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">{all.length === 0 ? "No documents yet" : "Nothing matches"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {all.length === 0
              ? canAdd
                ? "Start with the certificates that expire on 31 December: tax clearance, NSITF, ITF, PenCom and BPP."
                : "Certificates shared with staff will appear here."
              : "Try a different search or filter."}
          </p>
          {all.length === 0 && canAdd && (
            <Link href="/documents/new" className="btn-primary mt-6">
              Add the first document
            </Link>
          )}
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {rows.map((r) => (
            <li key={r.doc.id}>
              <Link href={`/documents/${r.doc.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-canvas/60 sm:px-5">
                {showCompany && <CompanyBadge company={r.company} size={28} />}
                <div className="min-w-0 flex-1 basis-56">
                  <p className="truncate font-medium">{r.doc.title}</p>
                  <p className="truncate text-sm text-muted">
                    {categoryLabel(r.doc.category)}
                    {r.doc.number && ` · ${r.doc.number}`}
                    {showCompany && ` · ${r.company.shortName}`}
                  </p>
                </div>
                <span className="flex items-center gap-3">
                  {r.file ? (
                    <Paperclip className="h-4 w-4 text-muted" aria-label="Scan linked" />
                  ) : (
                    <span className="text-xs font-medium text-amber-700">No scan yet</span>
                  )}
                  <ExpiryPill expiresOn={r.doc.expiresOn} today={today} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function chip(active: boolean, alert = false) {
  return `inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset ${
    active ? "bg-ink text-white ring-ink" : alert ? "bg-red-50 text-red-700 ring-red-200 hover:bg-red-100" : "bg-white ring-line hover:bg-gray-50"
  }`;
}
