import Link from "next/link";
import { Megaphone, PenSquare, Users } from "lucide-react";
import type { ChannelView } from "@/lib/messages";
import { CompanyBadge } from "@/components/company-badge";
import { Avatar } from "@/components/avatar";

/**
 * Conversations on the left, the open one on the right. On a phone the list
 * and the conversation are separate screens (`showListOnMobile`).
 */
export function MessagesShell({
  channels,
  unread,
  current,
  showListOnMobile,
  children,
}: {
  channels: ChannelView[];
  unread: Record<string, number>;
  current?: string;
  showListOnMobile: boolean;
  children: React.ReactNode;
}) {
  const shared = channels.filter((c) => c.channel.kind !== "direct");
  const direct = channels.filter((c) => c.channel.kind === "direct");
  const item = (c: ChannelView) => {
    const active = c.channel.id === current;
    const n = unread[c.channel.id];
    return (
      <li key={c.channel.id}>
        <Link
          href={`/messages/${c.channel.id}`}
          aria-current={active ? "page" : undefined}
          className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm ${active ? "bg-canvas font-semibold" : "hover:bg-canvas/70"}`}
        >
          {c.company ? (
            <CompanyBadge company={c.company} size={28} />
          ) : c.other ? (
            <Avatar name={c.other.name} size={28} />
          ) : (
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-white">
              <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
          <span className={`min-w-0 flex-1 truncate ${n ? "font-semibold" : ""}`}>{c.label}</span>
          {n ? <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">{n > 99 ? "99+" : n}</span> : null}
        </Link>
      </li>
    );
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[260px_1fr]">
      <aside className={`space-y-4 ${showListOnMobile ? "" : "hidden lg:block"}`} aria-label="Conversations">
        <h1 className="text-2xl font-bold lg:hidden">Messages</h1>
        <Link href="/messages/new" className="btn-primary w-full">
          <PenSquare className="h-4 w-4" aria-hidden="true" /> Message someone
        </Link>
        <nav className="panel p-2">
          <p className="px-2.5 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Channels</p>
          <ul className="space-y-0.5">{shared.map(item)}</ul>
          <p className="mt-3 px-2.5 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Direct messages</p>
          {direct.length ? (
            <ul className="space-y-0.5">{direct.map(item)}</ul>
          ) : (
            <p className="flex items-center gap-2 px-2.5 pb-2 text-sm text-muted">
              <Users className="h-4 w-4" aria-hidden="true" /> None yet
            </p>
          )}
        </nav>
      </aside>
      <div className={`min-w-0 ${showListOnMobile ? "hidden lg:block" : ""}`}>{children}</div>
    </div>
  );
}
