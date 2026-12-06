import Link from "next/link";
import { Inbox, Send, FileText, ShieldAlert, Trash2, Archive, Folder as FolderIcon, PenSquare, Settings, Lock } from "lucide-react";
import { CompanyBadge } from "@/components/company-badge";
import type { UsableMailbox } from "@/lib/mail/access";
import { unreadCount, within, type Folder } from "@/lib/mail/imap";

const folderIcon: Record<string, typeof Inbox> = { "\\Inbox": Inbox, "\\Sent": Send, "\\Drafts": FileText, "\\Junk": ShieldAlert, "\\Trash": Trash2, "\\Archive": Archive };

/** Mailboxes on the left, the selected mailbox's folders under it, content on the right. */
export async function MailShell({
  mailboxes,
  current,
  folders,
  folder,
  canManage,
  children,
}: {
  mailboxes: UsableMailbox[];
  current?: string;
  folders?: Folder[];
  folder?: string;
  canManage: boolean;
  children: React.ReactNode;
}) {
  // Unread counts come from the mail servers; a slow server just shows no number.
  const unread = await Promise.all(mailboxes.map((m) => within(unreadCount(m), 2500, null)));
  const composeHref = current ? `/mail/compose?from=${current}` : "/mail/compose";

  return (
    <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[250px_1fr]">
      <aside className="space-y-4" aria-label="Mailboxes">
        <Link href={composeHref} className="btn-primary w-full">
          <PenSquare className="h-4 w-4" aria-hidden="true" /> Write an email
        </Link>
        <nav className="panel p-2">
          <ul className="space-y-0.5">
            {mailboxes.map((m, i) => {
              const active = m.id === current;
              return (
                <li key={m.id}>
                  <Link
                    href={`/mail/${m.id}`}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${active ? "bg-canvas font-semibold" : "hover:bg-canvas/70"}`}
                  >
                    <CompanyBadge company={m.company} size={22} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{m.address}</span>
                      <span className="block truncate text-xs font-normal text-muted">
                        {m.shared ? `${m.company.shortName} · shared` : "Personal"}
                      </span>
                    </span>
                    {!m.shared && <Lock className="h-3.5 w-3.5 shrink-0 text-muted" aria-label="Personal mailbox" />}
                    {unread[i] ? <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">{unread[i]}</span> : null}
                  </Link>
                  {active && folders && (
                    <ul className="mt-0.5 mb-1.5 ml-4 space-y-0.5 border-l border-line pl-2">
                      {folders.map((f) => {
                        const Icon = (f.special && folderIcon[f.special]) || FolderIcon;
                        const on = f.path === folder;
                        return (
                          <li key={f.path}>
                            <Link
                              href={`/mail/${m.id}?f=${encodeURIComponent(f.path)}`}
                              aria-current={on ? "page" : undefined}
                              className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${on ? "bg-ink text-white" : "text-ink/80 hover:bg-canvas"}`}
                            >
                              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span className="truncate">{f.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        {canManage && (
          <Link href="/mail/settings" className="flex items-center gap-2 px-2 text-sm font-medium text-muted hover:text-ink">
            <Settings className="h-4 w-4" aria-hidden="true" /> Mailbox settings
          </Link>
        )}
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function MailError({ title, detail }: { title: string; detail: string }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{detail}</p>
      <p className="mt-2 text-red-800/80">Webmail still works while this is sorted out. If the password was changed in cPanel, update it in Mailbox settings.</p>
    </div>
  );
}
