import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { company, document, documentVersion, user } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canArchiveDocs, canManageDocs, canSeeDoc } from "@/lib/documents";

/** A document the viewer may open, with its company and every version. 404 otherwise. */
export const loadDocument = cache(async (id: string) => {
  const viewer = await getViewer();
  const [row] = await db.select({ doc: document, company }).from(document).innerJoin(company, eq(document.companyId, company.id)).where(eq(document.id, id));
  // Same answer for "missing" and "not yours", so ids can't be probed.
  if (!row || !canSeeDoc(viewer, row.doc)) notFound();
  const versions = await db
    .select({ v: documentVersion, by: user.name })
    .from(documentVersion)
    .leftJoin(user, eq(documentVersion.uploadedBy, user.id))
    .where(eq(documentVersion.documentId, id))
    .orderBy(desc(documentVersion.uploadedAt));
  const role = roleIn(viewer, row.doc.companyId);
  return {
    ...row,
    versions,
    current: versions.find((x) => x.v.id === row.doc.currentVersionId)?.v ?? null,
    canEdit: canManageDocs(role) && !row.doc.archivedAt,
    canArchive: canArchiveDocs(role) && !row.doc.archivedAt,
  };
});
