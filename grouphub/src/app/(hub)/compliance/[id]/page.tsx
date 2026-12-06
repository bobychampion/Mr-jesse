import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { ArrowLeft, Download, ExternalLink, Paperclip } from "lucide-react";
import { db } from "@/db/client";
import { obligation, user } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { loadObligation } from "@/lib/compliance";
import { frequencyLabel, naira, periodLabel, ruleText } from "@/lib/compliance-meta";
import { formatBytes, formatDate, todayLagos } from "@/lib/document-meta";
import { ACCEPT, INLINE_TYPES } from "@/lib/storage";
import { CompanyBadge } from "@/components/company-badge";
import { DuePill } from "../due-pill";
import { markFiled, markNotApplicable, reopen } from "../actions";
import { ConfirmButton, FileForm } from "./forms";

async function load(id: string) {
  const found = await loadObligation(await getViewer(), id);
  if (!found) notFound();
  return found;
}

export async function generateMetadata({ params }: PageProps<"/compliance/[id]">): Promise<Metadata> {
  const { o, t } = await load((await params).id);
  return { title: `${t.name}, ${periodLabel(o.period)}` };
}

export default async function ObligationPage({ params, searchParams }: PageProps<"/compliance/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { o, t, company } = await load(id);
  const today = todayLagos();
  const [by] = o.filedBy ? await db.select({ name: user.name }).from(user).where(eq(user.id, o.filedBy)) : [];
  const history = await db
    .select()
    .from(obligation)
    .where(and(eq(obligation.templateId, t.id), ne(obligation.id, o.id)))
    .orderBy(desc(obligation.dueOn))
    .limit(12);
  const isOpen = o.status === "due";
  const amount = o.amountKobo === null ? "" : (o.amountKobo / 100).toFixed(o.amountKobo % 100 ? 2 : 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/compliance" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Tax &amp; compliance
      </Link>

      {sp.filed && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Saved as filed.</p>}
      {!t.active && <p className="rounded-lg bg-gray-100 p-3 text-sm">This obligation is switched off, so new items aren’t created for it.</p>}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-muted">
            <CompanyBadge company={company} size={22} /> {company.name}
            {t.authority && ` · ${t.authority}`}
          </div>
          <h1 className="mt-2 text-2xl font-bold break-words">
            {t.name}, {periodLabel(o.period)}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            <DuePill status={o.status} dueOn={o.dueOn} today={today} />
            <span className="text-muted">Due {formatDate(o.dueOn)}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOpen ? (
            <ConfirmButton
              action={markNotApplicable.bind(null, o.id)}
              question={`Mark ${t.name} for ${periodLabel(o.period)} as not needed? Use this when there was nothing to file, e.g. no tax deducted that month.`}
              label="Not needed this time"
              busy="Saving…"
              kind="na"
            />
          ) : (
            <ConfirmButton action={reopen.bind(null, o.id)} question="Move this back to the to-do list?" label="Reopen" busy="Reopening…" kind="reopen" />
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {o.status === "filed" && (
            <section className="panel p-5" aria-labelledby="filed-h">
              <h2 id="filed-h" className="font-semibold">
                Filing record
              </h2>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                {[
                  ["Filed or paid on", formatDate(o.filedOn)],
                  ["Recorded by", by?.name],
                  ["Amount", naira(o.amountKobo)],
                  ["Reference", o.reference],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-medium break-words">{v || "—"}</dd>
                  </div>
                ))}
                {o.notes && (
                  <div className="sm:col-span-2">
                    <dt className="text-muted">Notes</dt>
                    <dd className="whitespace-pre-wrap">{o.notes}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}
          {o.status === "not_applicable" && (
            <p className="rounded-2xl border border-line bg-white p-5 text-sm">
              Marked as not needed on {formatDate(o.filedOn)}
              {by && ` by ${by.name}`}.
            </p>
          )}

          {o.proofPath && o.proofMime && (
            <section className="panel overflow-hidden" aria-label="Receipt">
              {o.proofMime === "application/pdf" ? (
                <iframe src={`/api/compliance/${o.id}/proof`} title="Receipt" className="h-[60vh] min-h-80 w-full bg-canvas" />
              ) : INLINE_TYPES.has(o.proofMime) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/compliance/${o.id}/proof`} alt="Receipt" className="mx-auto max-h-[60vh] w-auto" />
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-1.5 truncate text-muted">
                  <Paperclip className="h-4 w-4 shrink-0" aria-hidden="true" /> {o.proofName} · {formatBytes(o.proofSize ?? 0)}
                </span>
                <span className="flex gap-4">
                  {INLINE_TYPES.has(o.proofMime) && (
                    <a href={`/api/compliance/${o.id}/proof`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium hover:underline">
                      Open <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <a href={`/api/compliance/${o.id}/proof?download=1`} className="inline-flex items-center gap-1 font-medium hover:underline">
                    Download <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </span>
              </div>
            </section>
          )}

          {o.status !== "not_applicable" && (
            <FileForm
              key={o.status}
              action={markFiled.bind(null, o.id)}
              accept={ACCEPT}
              hasProof={Boolean(o.proofPath)}
              edit={o.status === "filed"}
              initial={{ filedOn: o.filedOn ?? today, amount, reference: o.reference ?? "", notes: o.notes ?? "" }}
            />
          )}
        </div>

        <aside className="space-y-6">
          <section className="panel p-5" aria-labelledby="rule-h">
            <h2 id="rule-h" className="font-semibold">
              About this obligation
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-muted">How often</dt>
                <dd className="font-medium">{frequencyLabel[t.frequency]}</dd>
              </div>
              <div>
                <dt className="text-muted">When</dt>
                <dd className="font-medium">{ruleText(t)}</dd>
              </div>
              {t.notes && (
                <div>
                  <dt className="text-muted">Notes</dt>
                  <dd className="whitespace-pre-wrap">{t.notes}</dd>
                </div>
              )}
            </dl>
            {!t.confirmed && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">The accountant hasn’t checked this date yet.</p>}
            <Link href={`/compliance/templates/${t.id}/edit`} className="mt-4 inline-block text-sm font-medium hover:underline">
              Change the dates
            </Link>
          </section>

          {history.length > 0 && (
            <section className="panel p-5" aria-labelledby="history-h">
              <h2 id="history-h" className="font-semibold">
                Other periods
              </h2>
              <ol className="mt-3 space-y-2.5">
                {history.map((h) => (
                  <li key={h.id}>
                    <Link href={`/compliance/${h.id}`} className="flex items-center justify-between gap-3 text-sm hover:underline">
                      <span className="truncate">{periodLabel(h.period)}</span>
                      <DuePill status={h.status} dueOn={h.dueOn} today={today} />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
