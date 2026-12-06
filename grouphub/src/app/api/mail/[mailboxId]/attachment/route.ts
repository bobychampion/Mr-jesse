import { getViewer } from "@/lib/viewer";
import { loadUsable } from "@/lib/mail/access";
import { getMessage } from "@/lib/mail/imap";
import { contentDisposition, INLINE_TYPES } from "@/lib/storage";

/** Download one attachment of a message, after checking the viewer may use the mailbox. */
export async function GET(req: Request, { params }: RouteContext<"/api/mail/[mailboxId]/attachment">) {
  const { mailboxId } = await params;
  const viewer = await getViewer();
  const mb = await loadUsable(viewer, mailboxId);
  if (!mb) return new Response("Not found", { status: 404 });

  const url = new URL(req.url);
  const folder = url.searchParams.get("f") || "INBOX";
  const uid = Number(url.searchParams.get("uid"));
  const index = Number(url.searchParams.get("i"));
  if (!Number.isInteger(uid) || uid < 1 || !Number.isInteger(index) || index < 0) return new Response("Bad request", { status: 400 });

  const msg = await getMessage(mb, folder, uid, { markSeen: false }).catch(() => null);
  const a = msg?.attachments[index];
  if (!a) return new Response("Not found", { status: 404 });

  // Only PDFs and pictures open in the browser; anything else (and anything risky, like SVG or HTML) downloads.
  const inline = INLINE_TYPES.has(a.contentType) && !url.searchParams.has("download");
  return new Response(new Uint8Array(a.content), {
    headers: {
      "Content-Type": inline ? a.contentType : "application/octet-stream",
      "Content-Length": String(a.content.length),
      "Content-Disposition": contentDisposition(inline ? "inline" : "attachment", a.filename),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
