import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Pencil, ExternalLink, FileText } from "lucide-react";
import { categoryLabel, formatDate, REMINDER_DAYS, todayLagos } from "@/lib/document-meta";
import { drivePreviewUrl } from "@/lib/drive";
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
  const notice = sp.added ? "Document saved." : sp.uploaded ? "New copy saved." : null;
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
            <a href={current.driveUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
              <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open in Drive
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
              {drivePreviewUrl(current.driveUrl) ? (
                <iframe src={drivePreviewUrl(current.driveUrl)!} title={`Preview of ${doc.title}`} className="h-[70vh] min-h-96 w-full bg-canvas" allow="autoplay" />
              ) : (
                <div className="flex flex-col items-center px-6 py-12 text-center">
                  <FileText className="h-8 w-8 text-muted" aria-hidden="true" />
                  <p className="mt-3 text-sm text-muted">No preview for this link. Open it in Drive.</p>
                </div>
              )}
              <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
                The preview shows when you are signed in to a Google account that can open the file. Sharing is set in Google Drive.
              </p>
            </section>
          ) : (
            <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-5 text-sm text-amber-900">
              No scan linked yet. {canEdit ? "Put the scan in Google Drive and add its link." : "Ask an administrator to add it."}
            </div>
          )}
          {canEdit && <RenewForm action={uploadVersion.bind(null, doc.id)} hasFile={Boolean(current)} />}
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
                Renewal reminders: {REMINDER_DAYS.filter(Boolean).join(", ")} days before expiry and on the day. They show on Today and in the daily
                reminder email.
              </p>
            )}
          </section>

          <section className="panel p-5" aria-labelledby="versions-h">
            <h2 id="versions-h" className="font-semibold">
              Versions
            </h2>
            {versions.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No copies linked yet.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {versions.map(({ v, by }) => (
                  <li key={v.id} className="text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <a href={v.driveUrl} target="_blank" rel="noopener noreferrer" className="min-w-0 truncate font-medium hover:underline">
                        {v.expiresOn ? `Copy valid to ${formatDate(v.expiresOn)}` : `Copy added ${when(v.uploadedAt)}`}
                      </a>
                      {v.id === doc.currentVersionId && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">Current</span>}
                    </div>
                    <p className="text-muted">
                      {when(v.uploadedAt)} · {by ?? "Unknown"}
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
