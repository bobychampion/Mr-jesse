import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Handshake, Plus, Search } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { clientCompanies, contractsEnding, listClients } from "@/lib/clients";
import { daysBetween } from "@/lib/task-meta";
import { formatDate, todayLagos } from "@/lib/document-meta";
import { CompanyBadge } from "@/components/company-badge";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/clients">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  if (!clientCompanies(viewer).length) redirect("/");
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const today = todayLagos();
  const [rows, contracts] = await Promise.all([listClients(viewer, q), contractsEnding(viewer)]);
  const ending = contracts.filter((r) => r.k.endsOn && daysBetween(today, r.k.endsOn) <= 60);
  const showCompany = viewer.scope.length > 1;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Clients</h1>
          <p className="mt-1 text-muted">Organisations you work for, their people and their contracts{viewer.current ? ` at ${viewer.current.name}` : ""}.</p>
        </div>
        <Link href="/clients/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add client
        </Link>
      </div>
      {sp.archived && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Client archived.</p>}

      {ending.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5" aria-labelledby="ending-h">
          <h2 id="ending-h" className="font-semibold">
            Contracts ending within 60 days
          </h2>
          <ul className="mt-2 divide-y divide-amber-200 text-sm">
            {ending.map((r) => (
              <li key={r.k.id}>
                <Link href={`/clients/${r.k.clientId}#contracts`} className="flex flex-wrap items-center gap-x-3 py-2 hover:opacity-80">
                  {showCompany && <CompanyBadge company={r.company} size={20} />}
                  <span className="font-medium">{r.k.title}</span>
                  <span className="text-muted">{r.client}</span>
                  <span className={`ml-auto font-medium ${r.k.endsOn! < today ? "text-red-700" : "text-amber-800"}`}>
                    {r.k.endsOn! < today ? "Ended" : "Ends"} {formatDate(r.k.endsOn)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form action="/clients" className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <label htmlFor="q" className="sr-only">
          Search clients
        </label>
        <input id="q" name="q" defaultValue={q} placeholder="Search name, sector, email" className="field pl-9" />
      </form>

      {rows.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <Handshake className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">{q ? "No match" : "No clients yet"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">{q ? "Try a different search." : "Add a client here, or turn a website enquiry into a client from the enquiry’s page."}</p>
        </div>
      ) : (
        <ul className="panel divide-y divide-line">
          {rows.map((r) => (
            <li key={r.c.id}>
              <Link href={`/clients/${r.c.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-canvas/60 sm:px-5">
                {showCompany && <CompanyBadge company={r.company} size={28} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.c.name}</span>
                  <span className="block truncate text-sm text-muted">{[r.c.sector, r.c.phone, r.c.email].filter(Boolean).join(" · ") || "No details yet"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
