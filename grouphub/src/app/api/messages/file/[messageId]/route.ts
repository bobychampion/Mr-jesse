import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { channel, message } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { canOpen } from "@/lib/messages";
import { contentDisposition, INLINE_TYPES, readStored } from "@/lib/storage";

/** A file shared in a conversation, for people who can open that conversation. */
export async function GET(req: Request, { params }: RouteContext<"/api/messages/file/[messageId]">) {
  const { messageId } = await params;
  const viewer = await getViewer();
  const [row] = await db.select({ m: message, ch: channel }).from(message).innerJoin(channel, eq(message.channelId, channel.id)).where(eq(message.id, messageId));
  if (!row?.m.filePath || !row.m.mimeType || !row.m.fileName || row.m.deletedAt || !(await canOpen(viewer, row.ch))) return new Response("Not found", { status: 404 });
  let bytes: Buffer;
  try {
    bytes = await readStored(row.m.filePath);
  } catch {
    return new Response("The file is missing from storage.", { status: 410 });
  }
  const download = new URL(req.url).searchParams.has("download") || !INLINE_TYPES.has(row.m.mimeType);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": row.m.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": contentDisposition(download ? "attachment" : "inline", row.m.fileName),
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
