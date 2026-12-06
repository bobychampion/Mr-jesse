import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Paperclip, Search, Star, CheckCircle2, CornerUpLeft } from "lucide-react";
import { listMessages } from "@/lib/mail/imap";
import { explain } from "@/lib/mail/smtp";
import { shortAddr } from "@/lib/mail/addresses";
import { listDate } from "@/lib/mail/format";
import { loadFolders, loadMail } from "../load";
import { MailError, MailShell } from "../mail-shell";

export async function generateMetadata({ params }: PageProps<"/mail/[mailboxId]">): Promise<Metadata> {
  const { mb } = await loadMail((await params).mailboxId);
  return { title: mb!.address };
}

export default async function MailboxPage({ params, searchParams }: PageProps<"/mail/[mailboxId]">) {
  const { mailboxId } = await params;
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const { mailboxes, mb, canManage } = await loadMail(mailboxId);
  const { folders, error } = await loadFolders(mailboxId);
  const folder = one(sp.f) || "INBOX";
  const q = one(sp.q).slice(0, 200);
  const page = Number(one(sp.page)) || 1;
  const here = folders.find((f) => f.path === folder);
  const sentFolder = here?.special === "\\Sent" || here?.special === "\\Drafts";

  let list: Awaited<ReturnType<typeof listMessages>> | null = null;
  let listError: string | null = error;
  if (!error) {
    try {
      list = await listMessages(mb!, folder, { page, q });
    } catch (e) {
      listError = explain(e);
    }
  }
  const link = (p: Record<string, string | number | undefined>) => {
    const s = new URLSearchParams();
    if (folder !== "INBOX") s.set("f", folder);
    for (const [k, v] of Object.entries(p)) if (v) s.set(k, String(v));
    const qs = s.toString();
    return `/mail/${mailboxId}${qs ? `?${qs}` : ""}`;
  };

  return (
    <MailShell mailboxes={mailboxes} current={mailboxId} folders={folders} folder={folder} canManage={canManage}>
      <div className="space-y-4">
        {one(sp.sent) && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {one(sp.sent) === "nocopy" ? "Sent. A copy could not be saved in Sent on the mail server." : "Your email was sent. A copy is in Sent."}
          </p>
        )}
        {one(sp.deleted) && (
          <p role="status" className="rounded-xl bg-canvas p-3 text-sm text-ink ring-1 ring-line">
            Moved to the Bin.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold">{here?.label ?? folder}</h1>
            <p className="truncate text-sm text-muted">
              {mb!.displayName} · {mb!.address}
            </p>
          </div>
          <form action={`/mail/${mailboxId}`} className="relative w-full sm:w-72" role="search">
            {folder !== "INBOX" && <input type="hidden" name="f" value={folder} />}
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input name="q" defaultValue={q} placeholder="Search sender or subject" aria-label="Search this folder" className="field pl-9" />
          </form>
        </div>

        {listError ? (
          <MailError title="Couldn’t reach this mailbox" detail={`The mail server said: ${listError}`} />
        ) : list && list.items.length === 0 ? (
          <div className="panel p-10 text-center text-sm text-muted">{q ? `Nothing matches “${q}”.` : "No messages here."}</div>
        ) : (
          list && (
            <>
              <ul className="panel divide-y divide-line overflow-hidden">
                {list.items.map((m) => {
                  const who = sentFolder ? `To: ${m.to.map((a) => shortAddr(a)).join(", ") || "(no recipient)"}` : shortAddr(m.from);
                  return (
                    <li key={m.uid}>
                      <Link
                        href={`/mail/${mailboxId}/${m.uid}${folder !== "INBOX" ? `?f=${encodeURIComponent(folder)}` : ""}`}
                        className={`grid grid-cols-[12px_1fr_auto] items-center gap-x-3 px-4 py-3 hover:bg-canvas/70 sm:grid-cols-[12px_220px_1fr_auto] ${m.seen ? "" : "bg-blue-50/40"}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${m.seen ? "" : "bg-blue-600"}`} aria-label={m.seen ? undefined : "Unread"} />
                        <span className={`truncate text-sm ${m.seen ? "" : "font-semibold"}`}>{who}</span>
                        <span className="col-start-2 col-end-3 row-start-2 flex min-w-0 items-center gap-1.5 text-sm sm:col-start-3 sm:row-start-1">
                          {m.answered && <CornerUpLeft className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Replied" />}
                          <span className={`truncate ${m.seen ? "text-ink/80" : "font-semibold"}`}>{m.subject || "(no subject)"}</span>
                        </span>
                        <span className="row-span-2 flex items-center gap-2 self-start text-xs whitespace-nowrap text-muted sm:row-span-1 sm:self-center">
                          {m.flagged && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-label="Starred" />}
                          {m.attachments && <Paperclip className="h-3.5 w-3.5" aria-label="Has attachments" />}
                          {listDate(m.date)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-between text-sm text-muted">
                <span>
                  {list.total} message{list.total === 1 ? "" : "s"}
                  {q && ` matching “${q}”`}
                </span>
                {list.pages > 1 && (
                  <span className="flex items-center gap-2">
                    {list.page > 1 ? (
                      <Link href={link({ q, page: list.page - 1 })} className="btn-ghost px-2 py-1.5" aria-label="Newer">
                        <ChevronLeft className="h-4 w-4" />
                      </Link>
                    ) : null}
                    Page {list.page} of {list.pages}
                    {list.page < list.pages ? (
                      <Link href={link({ q, page: list.page + 1 })} className="btn-ghost px-2 py-1.5" aria-label="Older">
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    ) : null}
                  </span>
                )}
              </div>
            </>
          )
        )}
      </div>
    </MailShell>
  );
}
