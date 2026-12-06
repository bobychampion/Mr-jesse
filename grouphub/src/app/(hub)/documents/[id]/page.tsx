import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, Pencil, ExternalLink, FileText } from "lucide-react";
import { categoryLabel, formatBytes, formatDate, REMINDER_DAYS, todayLagos } from "@/lib/document-meta";
import { ACCEPT, INLINE_TYPES } from "@/lib/storage";
import { CompanyBadge } from "@/components/company-badge";
import { ExpiryPill } from "../expiry-pill";
import { archiveDocument, uploadVersion } from "../actions";
import { loadDocument } from "./load";
import { RenewForm } from "./renew-form";
import { ArchiveButton } from "./archive-button";

export async function generateMetadata({ params }: PageProps<"/documents/[id]">): Promise<Metadata> {
  const { doc } = await loadDocument((await params).id);
  return { title: doc.title };
}

export default async function DocumentPage({ params, searchParams }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { doc, company, versions, current, canEdit, canArchive } = await loadDocument(id);
  const today = todayLagos();
  const notice = sp.added ? "Document saved." : sp.uploaded ? "File uploaded." : null;
  const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(d);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/documents" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All documents
      </Link>

      {notice && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {doc.archivedAt && <p className="rounded-lg bg-gray-100 p-3 text-sm">This document was archived on {when(doc.archivedAt)}.</p>}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-muted">
            <CompanyBadge company={company} size={22} /> {company.name} · {categoryLabel(doc.category)}
          </div>
          <h1 className="mt-2 text-2xl font-bold break-words">{doc.title}</h1>
          <div className="mt-2">
            <ExpiryPill expiresOn={doc.expiresOn} today={today} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {current && (
            <a href={`/api/files/${current.id}?download=1`} className="btn-ghost">
              <Download className="h-4 w-4" aria-hidden="true" /> Download
            </a>
          )}
          {canEdit && (
            <Link href={`/documents/${doc.id}/edit`} className="btn-ghost">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit details
            </Link>
          )}
          {canArchive && <ArchiveButton action={archiveDocument.bind(null, doc.id)} />}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {current ? (
            <section className="panel overflow-hidden" aria-label="Preview">
              {current.mimeType === "application/pdf" ? (
                <iframe src={`/api/files/${current.id}`} title={`Preview of ${doc.title}`} className="h-[70vh] min-h-96 w-full bg-canvas" />
              ) : INLINE_TYPES.has(current.mimeType) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/files/${current.id}`} alt={`Scan of ${doc.title}`} className="mx-auto max-h-[70vh] w-auto" />
              ) : (
                <div className="flex flex-col items-center px-6 py-12 text-center">
                  <FileText className="h-8 w-8 text-muted" aria-hidden="true" />
                  <p className="mt-3 font-medium">{current.fileName}</p>
                  <p className="text-sm text-muted">No preview for this file type. Download it to open.</p>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-sm">
                <span className="truncate text-muted">
                  {current.fileName} · {formatBytes(current.sizeBytes)}
                </span>
                {INLINE_TYPES.has(current.mimeType) && (
                  <a href={`/api/files/${current.id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-medium hover:underline">
                    Open full size <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </section>
          ) : (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-5 text-sm text-amber-900">
              No file yet. {canEdit ? "Upload the scan when you have it." : "Ask an administrator to upload it."}
            </div>
          )}
          {canEdit && <RenewForm action={uploadVersion.bind(null, doc.id)} accept={ACCEPT} hasFile={Boolean(current)} />}
        </div>

        <aside className="space-y-6">
          <section className="panel p-5" aria-labelledby="details-h">
            <h2 id="details-h" className="font-semibold">
              Details
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              {[
                ["Issued by", doc.issuer],
                ["Number", doc.number],
                ["Issue date", doc.issuedOn && formatDate(doc.issuedOn)],
                ["Expiry date", doc.expiresOn ? formatDate(doc.expiresOn) : "Does not expire"],
                ["Who can see it", doc.shared ? "Everyone in the company" : "Owner, admins and accountant"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-medium break-words">{v || "—"}</dd>
                </div>
              ))}
              {doc.notes && (
                <div>
                  <dt className="text-muted">Notes</dt>
                  <dd className="whitespace-pre-wrap">{doc.notes}</dd>
                </div>
              )}
            </dl>
            {doc.expiresOn && (
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                Renewal reminders: {REMINDER_DAYS.filter(Boolean).join(", ")} days before expiry and on the day. These show on Today now; email reminders start
                when company email is connected.
              </p>
            )}
          </section>

          <section className="panel p-5" aria-labelledby="versions-h">
            <h2 id="versions-h" className="font-semibold">
              Versions
            </h2>
            {versions.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No files uploaded.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {versions.map(({ v, by }) => (
                  <li key={v.id} className="text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <a href={`/api/files/${v.id}?download=1`} className="min-w-0 truncate font-medium hover:underline">
                        {v.fileName}
                      </a>
                      {v.id === doc.currentVersionId && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Current</span>}
                    </div>
                    <p className="text-muted">
                      {when(v.uploadedAt)} · {by ?? "Unknown"}
                      {v.expiresOn && ` · valid to ${formatDate(v.expiresOn)}`}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
