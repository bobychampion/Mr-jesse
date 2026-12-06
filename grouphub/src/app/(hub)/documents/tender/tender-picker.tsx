"use client";
import { useState } from "react";
import { Download, TriangleAlert } from "lucide-react";

type Doc = { id: string; title: string; category: string; expiryLabel: string; expired: boolean; hasFile: boolean };

export function TenderPicker({ companyId, docs }: { companyId: string; docs: Doc[] }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const usable = docs.filter((d) => d.hasFile);
  const toggle = (id: string) => setPicked((p) => (p.has(id) ? (p.delete(id), new Set(p)) : new Set(p.add(id))));
  const expiredPicked = docs.filter((d) => d.expired && picked.has(d.id)).length;

  if (usable.length === 0) {
    return <p className="panel p-6 text-sm text-muted">This company has no documents with a Drive link yet. Add the links in Certificates first.</p>;
  }

  return (
    <form method="post" action="/api/documents/tender-pack" className="space-y-5">
      <input type="hidden" name="companyId" value={companyId} />
      <div className="panel p-5 sm:p-6">
        <label htmlFor="tender" className="label">
          Tender name or reference
        </label>
        <input id="tender" name="tender" required maxLength={150} placeholder="e.g. NDDC/2027/045 Shoreline clean-up" className="field" />
      </div>

      <div className="panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <p className="text-sm font-medium">
            {picked.size} of {usable.length} selected
          </p>
          <div className="flex gap-3 text-sm">
            <button type="button" className="font-medium hover:underline" onClick={() => setPicked(new Set(usable.filter((d) => !d.expired).map((d) => d.id)))}>
              Select all valid
            </button>
            <button type="button" className="text-muted hover:underline" onClick={() => setPicked(new Set())}>
              Clear
            </button>
          </div>
        </div>
        <ul className="divide-y divide-line">
          {docs.map((d) => (
            <li key={d.id}>
              <label className={`flex items-center gap-4 px-5 py-3 ${d.hasFile ? "cursor-pointer hover:bg-canvas/60" : "opacity-50"}`}>
                <input type="checkbox" name="doc" value={d.id} disabled={!d.hasFile} checked={picked.has(d.id)} onChange={() => toggle(d.id)} className="h-4 w-4" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{d.title}</span>
                  <span className="block text-sm text-muted">
                    {d.category} · {d.hasFile ? d.expiryLabel : "No scan yet"}
                  </span>
                </span>
                {d.expired && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200">Expired</span>}
              </label>
            </li>
          ))}
        </ul>
      </div>

      {expiredPicked > 0 && (
        <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          {expiredPicked} selected document{expiredPicked === 1 ? " has" : "s have"} expired. Most tenders reject expired certificates.
        </p>
      )}
      <button type="submit" disabled={picked.size === 0} className="btn-primary">
        <Download className="h-4 w-4" aria-hidden="true" /> Download cover index
      </button>
    </form>
  );
}
