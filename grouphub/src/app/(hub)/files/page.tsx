import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, FolderOpen } from "lucide-react";
import { getViewer, roleIn } from "@/lib/viewer";
import { isManager } from "@/lib/tasks";
import { driveFolderEmbedUrl } from "@/lib/drive";
import { CompanyBadge } from "@/components/company-badge";
import { setDriveFolder } from "./actions";
import { FolderForm } from "./folder-form";

export const metadata: Metadata = { title: "Company files" };

/**
 * Company files live in Google Drive, which is free and already has sharing,
 * search and phone apps. The Hub shows each company's folder and opens it.
 */
export default async function FilesPage() {
  const viewer = await getViewer();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Company files</h1>
        <p className="mt-1 text-muted">
          Letters, reports, photos and other company files are kept in Google Drive. Who can open a folder is set in Drive’s own sharing. Certificates with expiry dates go in{" "}
          <Link href="/documents" className="font-medium underline">
            Certificates
          </Link>
          .
        </p>
      </div>
      <div className={`grid gap-6 ${viewer.scope.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {viewer.scope.map((c) => {
          const manager = isManager(roleIn(viewer, c.id));
          const embed = c.driveFolderUrl ? driveFolderEmbedUrl(c.driveFolderUrl) : null;
          return (
            <section key={c.id} className="panel flex flex-col overflow-hidden" aria-labelledby={`f-${c.id}`}>
              <div className="h-1.5" style={{ background: c.colour }} />
              <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
                <h2 id={`f-${c.id}`} className="flex items-center gap-2 font-semibold">
                  <CompanyBadge company={c} size={26} /> {c.shortName}
                </h2>
                {c.driveFolderUrl && (
                  <a href={c.driveFolderUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                    <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open in Google Drive
                  </a>
                )}
              </div>
              {embed ? (
                <iframe src={embed} title={`${c.shortName} files`} className="h-96 w-full border-y border-line bg-white" />
              ) : (
                <div className="mx-5 flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-10 text-center">
                  <FolderOpen className="h-8 w-8 text-muted" aria-hidden="true" />
                  <p className="mt-3 text-sm text-muted">{manager ? "Add the link to this company’s Google Drive folder below." : "No folder linked yet. Ask the owner or an admin."}</p>
                </div>
              )}
              <div className="mt-auto p-5 pt-3">
                {embed && <p className="mb-2 text-xs text-muted">The list shows when you are signed in to a Google account that can open the folder.</p>}
                {manager && <FolderForm action={setDriveFolder.bind(null, c.id)} value={c.driveFolderUrl} />}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
