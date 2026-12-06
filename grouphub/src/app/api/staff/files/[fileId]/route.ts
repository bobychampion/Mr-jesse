import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { activity, staffFile } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { loadStaff } from "@/lib/staff";
import { contentDisposition, INLINE_TYPES, readStored } from "@/lib/storage";

/** A staff paper (CV, ID, certificate), for the owner and the company's admins only. */
export async function GET(req: Request, { params }: RouteContext<"/api/staff/files/[fileId]">) {
  const { fileId } = await params;
  const viewer = await getViewer();
  const [f] = await db.select().from(staffFile).where(eq(staffFile.id, fileId));
  const found = f ? await loadStaff(viewer, f.staffId) : null;
  if (!f || !found) return new Response("Not found", { status: 404 });

  let bytes: Buffer;
  try {
    bytes = await readStored(f.filePath);
  } catch {
    return new Response("The file is missing from storage. Ask the administrator to restore it from backup.", { status: 410 });
  }
  const download = new URL(req.url).searchParams.has("download") || !INLINE_TYPES.has(f.mimeType);
  // Staff papers are personal data: every opening is recorded.
  await db.insert(activity).values({ userId: viewer.user.id, companyId: found.s.companyId, action: "staff.file_open", target: found.s.name, meta: { staffId: found.s.id, fileId } });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": contentDisposition(download ? "attachment" : "inline", f.fileName),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
