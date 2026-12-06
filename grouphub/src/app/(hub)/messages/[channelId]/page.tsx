import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, inArray, isNull, lt } from "drizzle-orm";
import { ArrowLeft, Download, FileText, Megaphone, Pin, PinOff, Trash2, CheckCircle2 } from "lucide-react";
import { db } from "@/db/client";
import { channel, company, message, messageAck, user } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { audience, canAnnounce, canOpen, markRead, publish, unreadCounts, visibleChannels } from "@/lib/messages";
import { Avatar } from "@/components/avatar";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "../../mail/confirm-button";
import { acknowledge, deleteMessage, sendMessage, togglePin } from "../actions";
import { MessagesShell } from "../shell";
import { Composer, ScrollToEnd } from "./client";
import { dayKey, dayLabel, linkParts, timeLabel } from "../format";

export const metadata = { title: "Messages" };

const PAGE = 80;

/** "Dr. Allen-Ameri Jessie Domokuma" → "Dr. Allen-Ameri"; "Ada Obi" → "Ada". */
function callName(name: string) {
  const m = name.match(/^((?:Dr|Mr|Mrs|Ms|Engr|Chief|Prof)\.?)\s+(\S+)/i);
  return m ? `${m[1]} ${m[2]}` : name.split(/\s+/)[0];
}

export default async function ConversationPage({ params, searchParams }: PageProps<"/messages/[channelId]">) {
  const { channelId } = await params;
  const sp = await searchParams;
  const before = typeof sp.before === "string" && !Number.isNaN(Date.parse(sp.before)) ? new Date(sp.before) : null;
  const viewer = await getViewer();
  const [ch] = await db.select().from(channel).where(eq(channel.id, channelId));
  if (!ch || !(await canOpen(viewer, ch))) notFound();

  const channels = await visibleChannels(viewer);
  let view = channels.find((c) => c.channel.id === ch.id);
  if (!view) {
    // A company outside the switcher's current view: still open it.
    const [co] = ch.companyId ? await db.select().from(company).where(eq(company.id, ch.companyId)) : [];
    view = { channel: ch, label: co?.shortName ?? "Conversation", company: co ?? null, other: null };
  }

  const rows = await db
    .select({ m: message, author: user.name })
    .from(message)
    .leftJoin(user, eq(user.id, message.authorId))
    .where(and(eq(message.channelId, ch.id), before ? lt(message.createdAt, before) : undefined))
    .orderBy(desc(message.createdAt))
    .limit(PAGE + 1);
  const older = rows.length > PAGE;
  const list = rows.slice(0, PAGE).reverse();
  const pinned = await db
    .select({ m: message, author: user.name })
    .from(message)
    .leftJoin(user, eq(user.id, message.authorId))
    .where(and(eq(message.channelId, ch.id), eq(message.pinned, true), isNull(message.deletedAt)))
    .orderBy(desc(message.createdAt));

  // Who has confirmed each announcement on screen.
  const announcementIds = [...new Set([...list, ...pinned].filter((r) => r.m.announcement && !r.m.deletedAt).map((r) => r.m.id))];
  const acks = announcementIds.length ? await db.select({ messageId: messageAck.messageId, userId: messageAck.userId }).from(messageAck).where(inArray(messageAck.messageId, announcementIds)) : [];
  const people = announcementIds.length ? await audience(ch) : [];
  const ackedBy = (id: string) => new Set(acks.filter((a) => a.messageId === id).map((a) => a.userId));
  const moderator = canAnnounce(viewer, ch);
  const me = viewer.user.id;

  const unread = await unreadCounts(viewer, channels.map((c) => c.channel.id));
  await markRead(me, ch.id);
  // The menu badge was worked out alongside this page, before the read was saved:
  // nudge this person's open pages to refresh once so it drops.
  if (unread[ch.id]) publish({ channelId: ch.id, userIds: [me] });
  unread[ch.id] = 0;

  const subtitle =
    ch.kind === "group" ? "Everyone in the three companies" : ch.kind === "company" ? `Everyone at ${view.company?.name ?? view.label}` : "Only the two of you";

  const announcementBox = (r: (typeof pinned)[number], compact = false) => {
    const read = ackedBy(r.m.id);
    const mine = r.m.authorId === me;
    const notYet = people.filter((p) => !read.has(p.id));
    return (
      <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {read.has(me) ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {mine ? "Your announcement" : "You confirmed you read this"}
            </span>
          ) : (
            <ActionButton action={acknowledge.bind(null, r.m.id)} className="btn bg-amber-600 px-3 py-1.5 text-white hover:bg-amber-700">
              I have read this
            </ActionButton>
          )}
          {(moderator || mine) && (
            <details className="text-amber-950/80">
              <summary className="cursor-pointer">
                Read by {people.length - notYet.length} of {people.length}
              </summary>
              {notYet.length > 0 && <p className="mt-1">Not yet: {notYet.map((p) => p.name).join(", ")}</p>}
            </details>
          )}
          {compact && (
            <a href={`#m-${r.m.id}`} className="text-amber-950/70 underline-offset-2 hover:underline">
              Go to message
            </a>
          )}
        </div>
      </div>
    );
  };

  // A new day gets a divider; quick follow-ups from the same person skip the name line.
  const shown = list.map((r, i) => {
    const prev = list[i - 1];
    const newDay = !prev || dayKey(prev.m.createdAt) !== dayKey(r.m.createdAt);
    const grouped = !newDay && prev.m.authorId === r.m.authorId && r.m.createdAt.getTime() - prev.m.createdAt.getTime() < 5 * 60_000 && !r.m.announcement;
    return { r, newDay, grouped };
  });

  return (
    <MessagesShell channels={channels} unread={unread} current={ch.id} showListOnMobile={false}>
      <div className="panel flex min-h-[70vh] flex-col">
        <header className="flex items-center gap-3 border-b border-line p-3 sm:p-4">
          <Link href="/messages" className="rounded-lg p-1.5 text-muted hover:bg-canvas lg:hidden" aria-label="All conversations">
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          {view.company ? (
            <CompanyBadge company={view.company} size={36} />
          ) : view.other ? (
            <Avatar name={view.other.name} size={36} />
          ) : (
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-white">
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h1 className="truncate font-semibold">{view.label}</h1>
            <p className="truncate text-xs text-muted">{subtitle}</p>
          </div>
        </header>

        {pinned.length > 0 && (
          <section aria-label="Pinned" className="space-y-3 border-b border-line bg-amber-50/40 p-3 sm:p-4">
            {pinned.map((r) => (
              <div key={r.m.id} className="text-sm">
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-amber-800 uppercase">
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" /> {r.m.announcement ? "Announcement" : "Pinned"} · {r.author ?? "Someone"} · {dayLabel(r.m.createdAt)}
                </p>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap">{r.m.body || r.m.fileName}</p>
                {r.m.announcement && announcementBox(r, true)}
              </div>
            ))}
          </section>
        )}

        <div className="flex-1 space-y-1 overflow-y-auto p-3 sm:p-4" aria-live="polite">
          {older && (
            <div className="pb-3 text-center">
              <Link href={`/messages/${ch.id}?before=${encodeURIComponent(list[0].m.createdAt.toISOString())}`} className="btn-ghost px-3 py-1.5 text-xs">
                Show older messages
              </Link>
            </div>
          )}
          {before && (
            <div className="pb-3 text-center">
              <Link href={`/messages/${ch.id}`} className="text-xs font-medium text-muted hover:text-ink">
                Back to the latest messages
              </Link>
            </div>
          )}
          {list.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center text-sm text-muted">
              <p className="font-medium text-ink">No messages yet</p>
              <p className="mt-1">Say hello, or share a file or photo.</p>
            </div>
          )}
          {shown.map(({ r, newDay, grouped }) => {
            const mine = r.m.authorId === me;
            const image = r.m.mimeType?.startsWith("image/");
            return (
              <div key={r.m.id}>
                {newDay && (
                  <div className="my-4 flex items-center gap-3 text-xs font-medium text-muted">
                    <span className="h-px flex-1 bg-line" />
                    {dayLabel(r.m.createdAt)}
                    <span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <article id={`m-${r.m.id}`} className={`group flex gap-3 rounded-lg px-1 ${grouped ? "py-0.5" : "pt-2 pb-0.5"} ${r.m.announcement ? "bg-amber-50/50" : ""}`}>
                  <div className="w-9 shrink-0">{!grouped && <Avatar name={r.author ?? "?"} size={36} />}</div>
                  <div className="min-w-0 flex-1">
                    {!grouped && (
                      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <span className="font-semibold">{r.author ?? "Former member"}</span>
                        <time className="text-xs text-muted" dateTime={r.m.createdAt.toISOString()}>
                          {timeLabel(r.m.createdAt)}
                        </time>
                        {r.m.announcement && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            <Megaphone className="h-3 w-3" aria-hidden="true" /> Announcement
                          </span>
                        )}
                      </p>
                    )}
                    {r.m.deletedAt ? (
                      <p className="text-sm text-muted italic">Message removed</p>
                    ) : (
                      <>
                        {r.m.body && (
                          <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                            {linkParts(r.m.body).map((p, i) =>
                              p.href ? (
                                <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow" className="text-blue-700 underline underline-offset-2">
                                  {p.text}
                                </a>
                              ) : (
                                p.text
                              ),
                            )}
                          </p>
                        )}
                        {r.m.fileName &&
                          (image ? (
                            <a href={`/api/messages/file/${r.m.id}`} target="_blank" rel="noopener" className="mt-1.5 block w-fit">
                              {/* eslint-disable-next-line @next/next/no-img-element -- access-checked route */}
                              <img src={`/api/messages/file/${r.m.id}`} alt={r.m.fileName} loading="lazy" className="max-h-64 max-w-full rounded-lg border border-line object-contain" />
                            </a>
                          ) : (
                            <a
                              href={`/api/messages/file/${r.m.id}`}
                              target="_blank"
                              rel="noopener"
                              className="mt-1.5 inline-flex max-w-full items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm hover:bg-canvas"
                            >
                              <FileText className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                              <span className="truncate font-medium">{r.m.fileName}</span>
                              <Download className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                            </a>
                          ))}
                        {r.m.announcement && announcementBox(r)}
                      </>
                    )}
                  </div>
                  {!r.m.deletedAt && (mine || moderator) && (
                    <div className="flex shrink-0 items-start gap-0.5 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                      {moderator && (
                        <ActionButton action={togglePin.bind(null, r.m.id)} className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink">
                          {r.m.pinned ? <PinOff className="h-4 w-4" aria-label="Unpin" /> : <Pin className="h-4 w-4" aria-label="Pin to the top" />}
                        </ActionButton>
                      )}
                      <ActionButton
                        action={deleteMessage.bind(null, r.m.id)}
                        confirmText="Remove this message for everyone?"
                        className="rounded-md p-1.5 text-muted hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-label="Remove message" />
                      </ActionButton>
                    </div>
                  )}
                </article>
              </div>
            );
          })}
          <ScrollToEnd marker={`${list.length}:${list.at(-1)?.m.id ?? ""}`} />
        </div>

        {!before && (
          <Composer
            action={sendMessage.bind(null, ch.id)}
            canAnnounce={moderator}
            placeholder={`Message ${view.other ? callName(view.other.name) : view.label}`}
          />
        )}
      </div>
    </MessagesShell>
  );
}
