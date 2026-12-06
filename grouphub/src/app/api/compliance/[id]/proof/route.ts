import { getViewer } from "@/lib/viewer";
import { loadObligation } from "@/lib/compliance";
import { contentDisposition, INLINE_TYPES, readStored } from "@/lib/storage";

/** The receipt or filing acknowledgement for one item, for the owner, admins and accountant. */
export async function GET(req: Request, { params }: RouteContext<"/api/compliance/[id]/proof">) {
  const { id } = await params;
  const viewer = await getViewer();
  const found = await loadObligation(viewer, id);
  if (!found?.o.proofPath || !found.o.proofMime || !found.o.proofName) return new Response("Not found", { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await readStored(found.o.proofPath);
  } catch {
    return new Response("The file is missing from storage. Ask the administrator to restore it from backup.", { status: 410 });
  }
  const download = new URL(req.url).searchParams.has("download") || !INLINE_TYPES.has(found.o.proofMime);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": found.o.proofMime,
      "Content-Length": String(bytes.length),
      "Content-Disposition": contentDisposition(download ? "attachment" : "inline", found.o.proofName),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
