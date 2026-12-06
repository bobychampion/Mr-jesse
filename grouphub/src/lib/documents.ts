import "server-only";
import { and, asc, eq, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { company, document, documentVersion, type Role } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";

/** PLAN §3.4: the owner and admins manage; the accountant reads and updates. */
export const canManageDocs = (role: Role | null) => role === "owner" || role === "admin" || role === "accountant";
/** Archiving takes a document out of the vault, so only owner and admins may. */
export const canArchiveDocs = (role: Role | null) => role === "owner" || role === "admin";

/** Can this person open this document (and its files)? Staff only see shared ones. */
export function canSeeDoc(viewer: Viewer, doc: { companyId: string; shared: boolean; archivedAt: Date | null }) {
  const role = roleIn(viewer, doc.companyId);
  if (!role) return false;
  if (doc.archivedAt) return canArchiveDocs(role);
  return canManageDocs(role) || doc.shared;
}

/** Companies in view where the viewer may add and edit documents. */
export const manageableCompanies = (viewer: Viewer) => viewer.scope.filter((c) => canManageDocs(roleIn(viewer, c.id)));

/** SQL condition: documents in the companies in view that this viewer may see. */
function visibleIn(viewer: Viewer, companyIds = viewer.scope.map((c) => c.id)): SQL {
  const parts = companyIds.map((id) =>
    canManageDocs(roleIn(viewer, id)) ? eq(document.companyId, id) : and(eq(document.companyId, id), eq(document.shared, true))!,
  );
  return and(isNull(document.archivedAt), parts.length ? or(...parts)! : sql`false`)!;
}

/** Live documents in view, soonest expiry first, with company and current file. */
export async function listDocuments(viewer: Viewer, companyIds?: string[]) {
  return db
    .select({
      doc: document,
      company: { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour },
      file: { id: documentVersion.id, fileName: documentVersion.fileName, mimeType: documentVersion.mimeType, sizeBytes: documentVersion.sizeBytes },
    })
    .from(document)
    .innerJoin(company, eq(document.companyId, company.id))
    .leftJoin(documentVersion, eq(document.currentVersionId, documentVersion.id))
    .where(visibleIn(viewer, companyIds))
    .orderBy(sql`${document.expiresOn} asc nulls last`, asc(document.title));
}
export type DocumentListRow = Awaited<ReturnType<typeof listDocuments>>[number];

