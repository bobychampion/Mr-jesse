import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Globe, Info, Pencil, PenLine, Plus, Server } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { listSites, siteCompanies, type SiteListRow } from "@/lib/sites";
import { siteStatus, type Light } from "@/lib/site-meta";
import { SITE_FOLDERS } from "@/lib/site-content";
import { formatDate, todayLagos } from "@/lib/document-meta";
import { timeAgo } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";
import { CheckNowButton } from "./check-now-button";
import { LightPill } from "./light-pill";

export const metadata = { title: "Websites & domains" };

const overallLabel: Record<Light, string> = { good: "All good", warn: "Needs attention", bad: "Problem", unknown: "Not checked yet" };

export default async function WebsitesPage({ searchParams }: PageProps<"/websites">) {
  const viewer = await getViewer();
  const companies = siteCompanies(viewer);
  if (!companies.length) redirect("/");
  const sp = await searchParams;
  const today = todayLagos();
  const rows = (await listSites(viewer)).map((r) => ({ ...r, st: siteStatus(r.s, today) }));
  const showCompany = viewer.scope.length > 1;

  // Shared hosting plans, each listed once with its domains.
  const plans = new Map<string, { provider: string | null; server: string | null; renewsOn: string | null; domains: string[]; light: Light; label: string }>();
  for (const r of rows) {
    if (!r.s.hostingProvider && !r.s.hostingServer && !r.s.hostingRenewsOn) continue;
    const key = `${r.s.hostingProvider}|${r.s.hostingServer}|${r.s.hostingRenewsOn}`;
    const p = plans.get(key) ?? { provider: r.s.hostingProvider, server: r.s.hostingServer, renewsOn: r.s.hostingRenewsOn, domains: [], light: r.st.hosting.light, label: r.st.hosting.label };
    p.domains.push(r.s.domain);
    plans.set(key, p);
  }

  const row = (label: string, s: { light: Light; label: string; detail?: string }) => (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right">
        <LightPill light={s.light} label={s.label} />
        {s.detail && <p className="mt-0.5 text-xs text-muted">{s.detail}</p>}
      </dd>
    </div>
  );

  const card = (r: SiteListRow & { st: ReturnType<typeof siteStatus> }) => {
    const c = r.s.check;
    return (
      <article key={r.s.id} id={`site-${r.s.id}`} className="panel flex scroll-mt-6 flex-col overflow-hidden">
        <div className="h-1.5" style={{ background: r.company.colour }} />
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <a href={`https://${r.s.domain}`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 font-semibold hover:underline">
                <span className="truncate">{r.s.domain}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              </a>
              {showCompany && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <CompanyBadge company={r.company} size={18} /> {r.company.shortName}
                </p>
              )}
            </div>
            <LightPill light={r.st.overall} label={overallLabel[r.st.overall]} />
          </div>

          <dl className="mt-3 divide-y divide-line">
            {row("Website", r.st.web)}
            {row("Padlock (SSL)", r.st.ssl)}
            {row("Domain", r.st.domain)}
            {row("Hosting", r.st.hosting)}
            {row("Email setup", r.st.email)}
          </dl>

          {c && (
            <details className="mt-2 text-xs text-muted">
              <summary className="cursor-pointer font-medium hover:text-ink">Technical details</summary>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 break-all">
                {c.web.finalUrl && (
                  <>
                    <dt>Opens at</dt>
                    <dd>{c.web.finalUrl}</dd>
                  </>
                )}
                {c.dns.a?.length ? (
                  <>
                    <dt>Server IP</dt>
                    <dd>{c.dns.a.join(", ")}</dd>
                  </>
                ) : null}
                {c.dns.mx?.length ? (
                  <>
                    <dt>Mail server</dt>
                    <dd>{c.dns.mx.join(", ")}</dd>
                  </>
                ) : null}
                {c.ssl.issuer && (
                  <>
                    <dt>Padlock by</dt>
                    <dd>{c.ssl.issuer}</dd>
                  </>
                )}
                <dt>Registrar</dt>
                <dd>{c.registry?.registrar ?? r.s.registrar ?? "—"}</dd>
                {r.s.hostingServer && (
                  <>
                    <dt>Hosting</dt>
                    <dd>{r.s.hostingServer}</dd>
                  </>
                )}
              </dl>
            </details>
          )}
          {r.s.notes && <p className="mt-3 rounded-lg bg-canvas p-2.5 text-xs whitespace-pre-line">{r.s.notes}</p>}

          {SITE_FOLDERS[r.company.slug] && (
            <Link href={`/websites/edit/${r.company.slug}`} className="btn-primary mt-4">
              <PenLine className="h-4 w-4" aria-hidden="true" /> Edit website
            </Link>
          )}
          <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-xs text-muted">
            <span>{r.s.checkedAt ? `Checked ${timeAgo(r.s.checkedAt)}` : "Not checked yet"}</span>
            <Link href={`/websites/${r.s.id}/edit`} className="inline-flex items-center gap-1 font-medium text-ink/70 hover:text-ink">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Domain and hosting details
            </Link>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Websites &amp; domains</h1>
          <p className="mt-1 text-muted">Edit the company websites and see that each one is up, secure and paid for{viewer.current ? ` at ${viewer.current.name}` : ""}.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {rows.length > 0 && <CheckNowButton />}
          <Link href="/websites/new" className="btn-ghost">
            <Plus className="h-4 w-4" aria-hidden="true" /> Add a website
          </Link>
        </div>
      </div>

      {sp.added === "1" && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          Website added and checked.
        </p>
      )}

      <div className="flex gap-3 rounded-2xl bg-canvas p-4 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        <p>
          <strong>Edit website</strong> changes news, the notice banner and contact details on the live site. The Hub also checks each site every morning, shows
          problems on Today and lists coming renewals in the daily email. Domain and hosting renewals are paid in the Namecheap account.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <Globe className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">No websites yet</p>
          <p className="mt-1 max-w-sm text-sm text-muted">Add a company domain to start checking it.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{rows.map(card)}</div>
      )}

      {plans.size > 0 && (
        <section aria-labelledby="plans-h">
          <h2 id="plans-h" className="text-sm font-semibold tracking-wide text-muted uppercase">
            Hosting plans
          </h2>
          <ul className="panel mt-2 divide-y divide-line">
            {[...plans.values()].map((p) => (
              <li key={`${p.provider}|${p.server}|${p.renewsOn}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                <Server className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium">{p.provider ?? "Hosting"}</p>
                  <p className="text-sm text-muted">
                    {p.server ? `${p.server} · ` : ""}
                    {p.domains.length === 1 ? p.domains[0] : `${p.domains.length} sites: ${p.domains.join(", ")}`}
                  </p>
                </div>
                <span className="text-right">
                  <LightPill light={p.light} label={p.label} />
                  {!p.renewsOn && <span className="mt-0.5 block text-xs text-muted">Find it in Namecheap under Hosting List</span>}
                  {p.renewsOn && p.domains.length > 1 && <span className="mt-0.5 block text-xs text-muted">One bill for all {p.domains.length}, due {formatDate(p.renewsOn)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
