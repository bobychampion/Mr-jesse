import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, CornerUpLeft, ReplyAll, Forward, MailOpen, Trash2, Paperclip, Download, ImageIcon } from "lucide-react";
import { clearUnread, getMessage } from "@/lib/mail/imap";
import { explain } from "@/lib/mail/smtp";
import { emailDocument, hasRemoteImages } from "@/lib/mail/html";
import { formatAddr, shortAddr } from "@/lib/mail/addresses";
import { fullDate } from "@/lib/mail/format";
import { formatBytes } from "@/lib/document-meta";
import { loadFolders, loadMail } from "../../load";
import { MailError, MailShell } from "../../mail-shell";
import { MessageBody } from "../../message-body";
import { ActionButton } from "../../confirm-button";
import { markUnread, trashMessage } from "../../actions";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const load = cache(async (mailboxId: string, folder: string, uid: number) => {
  const ctx = await loadMail(mailboxId);
  if (!Number.isInteger(uid) || uid < 1) notFound();
  try {
    const msg = await getMessage(ctx.mb!, folder, uid);
    if (!msg) notFound();
    clearUnread(ctx.mb!.id);
    return { ...ctx, msg, error: null };
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_")) throw e;
    return { ...ctx, msg: null, error: explain(e) };
  }
});

export async function generateMetadata({ params, searchParams }: PageProps<"/mail/[mailboxId]/[uid]">): Promise<Metadata> {
  const { mailboxId, uid } = await params;
  const { msg } = await load(mailboxId, one((await searchParams).f) || "INBOX", Number(uid));
  return { title: msg?.subject || "Email" };
}

export default async function MessagePage({ params, searchParams }: PageProps<"/mail/[mailboxId]/[uid]">) {
  const { mailboxId, uid: uidParam } = await params;
  const sp = await searchParams;
  const folder = one(sp.f) || "INBOX";
  const uid = Number(uidParam);
  const { mailboxes, mb, canManage, msg, error } = await load(mailboxId, folder, uid);
  const { folders } = await loadFolders(mailboxId);
  const inBin = folders.find((f) => f.path === folder)?.special === "\\Trash";
  const back = `/mail/${mailboxId}${folder !== "INBOX" ? `?f=${encodeURIComponent(folder)}` : ""}`;

  if (!msg) {
    return (
      <MailShell mailboxes={mailboxes} current={mailboxId} folders={folders} folder={folder} canManage={canManage}>
        <MailError title="Couldn’t open this email" detail={`The mail server said: ${error}`} />
      </MailShell>
    );
  }

  const showImages = one(sp.images) === "1";
  const remote = msg.html ? hasRemoteImages(msg.html) : false;
  const files = msg.attachments.filter((a) => !a.inline);
  const compose = (mode: string) => `/mail/compose?from=${mailboxId}&mode=${mode}&f=${encodeURIComponent(folder)}&uid=${uid}`;
  const others = [...msg.to, ...msg.cc].filter((a) => a.address.toLowerCase() !== mb!.address.toLowerCase());
  const attachmentUrl = (i: number, download = false) =>
    `/api/mail/${mailboxId}/attachment?f=${encodeURIComponent(folder)}&uid=${uid}&i=${i}${download ? "&download=1" : ""}`;

  return (
    <MailShell mailboxes={mailboxes} current={mailboxId} folders={folders} folder={folder} canManage={canManage}>
      <article className="space-y-4">
        <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
        </Link>

        <div className="flex flex-wrap gap-2">
          <Link href={compose("reply")} className="btn-primary">
            <CornerUpLeft className="h-4 w-4" aria-hidden="true" /> Reply
          </Link>
          {others.length > 1 && (
            <Link href={compose("all")} className="btn-ghost">
              <ReplyAll className="h-4 w-4" aria-hidden="true" /> Reply all
            </Link>
          )}
          <Link href={compose("forward")} className="btn-ghost">
            <Forward className="h-4 w-4" aria-hidden="true" /> Forward
          </Link>
          <ActionButton action={markUnread.bind(null, mailboxId, folder, uid)}>
            <MailOpen className="h-4 w-4" aria-hidden="true" /> Mark unread
          </ActionButton>
          <ActionButton
            action={trashMessage.bind(null, mailboxId, folder, uid)}
            confirmText={inBin ? "Delete this email for good? It cannot be brought back." : undefined}
            pendingText="Deleting…"
            className="btn-ghost text-red-700"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> {inBin ? "Delete for good" : "Delete"}
          </ActionButton>
        </div>

        <div className="panel overflow-hidden">
          <header className="border-b border-line p-5 sm:p-6">
            <h1 className="text-xl font-bold break-words">{msg.subject || "(no subject)"}</h1>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-muted">From</dt>
              <dd className="min-w-0 break-words">
                <span className="font-medium">{shortAddr(msg.from)}</span>
                {msg.from?.name && <span className="text-muted"> &lt;{msg.from.address}&gt;</span>}
              </dd>
              <dt className="text-muted">To</dt>
              <dd className="min-w-0 break-words">{msg.to.map(formatAddr).join(", ") || "—"}</dd>
              {msg.cc.length > 0 && (
                <>
                  <dt className="text-muted">Cc</dt>
                  <dd className="min-w-0 break-words">{msg.cc.map(formatAddr).join(", ")}</dd>
                </>
              )}
              <dt className="text-muted">Date</dt>
              <dd>{fullDate(msg.date)}</dd>
            </dl>
          </header>

          {remote && !showImages && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas px-5 py-2.5 text-sm sm:px-6">
              <span className="flex items-center gap-2 text-muted">
                <ImageIcon className="h-4 w-4" aria-hidden="true" /> Pictures from the internet are hidden, so the sender can’t tell you opened this.
              </span>
              <Link href={`?${new URLSearchParams({ ...(folder !== "INBOX" ? { f: folder } : {}), images: "1" })}`} className="font-medium underline">
                Show pictures
              </Link>
            </div>
          )}

          <div className="p-5 sm:p-6">
            {msg.html ? (
              <MessageBody doc={emailDocument(msg.html, showImages)} title={`Email: ${msg.subject}`} />
            ) : (
              <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">{msg.text || "(This email has no text.)"}</p>
            )}
          </div>

          {files.length > 0 && (
            <footer className="border-t border-line p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Paperclip className="h-4 w-4" aria-hidden="true" /> {files.length} attachment{files.length === 1 ? "" : "s"}
              </h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {files.map((a) => (
                  <li key={a.index} className="flex items-center gap-3 rounded-lg border border-line p-3 text-sm">
                    <a href={attachmentUrl(a.index)} target="_blank" rel="noopener" className="min-w-0 flex-1 hover:underline">
                      <span className="block truncate font-medium">{a.filename}</span>
                      <span className="text-xs text-muted">{formatBytes(a.size)}</span>
                    </a>
                    <a href={attachmentUrl(a.index, true)} className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label={`Download ${a.filename}`}>
                      <Download className="h-4 w-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </footer>
          )}
        </div>
      </article>
    </MailShell>
  );
}
