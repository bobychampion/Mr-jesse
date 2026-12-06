import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { activity, document, documentVersion } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { canSeeDoc } from "@/lib/documents";
import { contentDisposition, INLINE_TYPES, readStored } from "@/lib/storage";

/** Serve a stored file after checking the viewer may see its document. */
export async function GET(req: Request, { params }: RouteContext<"/api/files/[versionId]">) {
  const { versionId } = await params;
  const viewer = await getViewer();
  const [row] = await db
    .select({ v: documentVersion, doc: document })
    .from(documentVersion)
    .innerJoin(document, eq(documentVersion.documentId, document.id))
    .where(eq(documentVersion.id, versionId));
  if (!row || !canSeeDoc(viewer, row.doc)) return new Response("Not found", { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await readStored(row.v.filePath);
  } catch {
    return new Response("The file is missing from storage. Ask the administrator to restore it from backup.", { status: 410 });
  }

  const download = new URL(req.url).searchParams.has("download") || !INLINE_TYPES.has(row.v.mimeType);
  if (download) {
    await db.insert(activity).values({
      userId: viewer.user.id,
      companyId: row.doc.companyId,
      action: "document.download",
      target: row.doc.title,
      meta: { documentId: row.doc.id, versionId },
    });
  }
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": row.v.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": contentDisposition(download ? "attachment" : "inline", row.v.fileName),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
