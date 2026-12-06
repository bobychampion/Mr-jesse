import "server-only";
import { EventEmitter } from "node:events";
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db/client";
import { channel, channelMember, membership, message, messageAck, user, type ChannelRow, type Company } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";

/**
 * Internal messaging (PLAN §3.6): "All Xanthos", one channel per company and
 * direct messages. Who sees a group or company channel follows company
 * membership, so someone who leaves a company loses its channel at once.
 */

export const GROUP_KEY = "all";
export const companyKey = (companyId: string) => `company:${companyId}`;
export const directKey = (a: string, b: string) => `dm:${[a, b].sort().join(":")}`;

/** The group channel and one channel per company always exist. */
export async function ensureChannels(companies: Pick<Company, "id">[]) {
  await db
    .insert(channel)
    .values([{ key: GROUP_KEY, kind: "group" as const }, ...companies.map((c) => ({ key: companyKey(c.id), kind: "company" as const, companyId: c.id }))])
    .onConflictDoNothing({ target: channel.key });
}

export type ChannelView = {
  channel: ChannelRow;
  label: string;
  company: Company | null;
  /** The other person, for a direct message. */
  other: { id: string; name: string } | null;
};

/** Channels the viewer can open, for the companies in view: group first, then companies, then direct messages. */
export async function visibleChannels(viewer: Viewer): Promise<ChannelView[]> {
  await ensureChannels(viewer.memberships.map((m) => m.company));
  const scopeIds = viewer.scope.map((c) => c.id);
  const me = viewer.user.id;
  const otherMember = alias(channelMember, "other_member");
  const [shared, direct] = await Promise.all([
    db
      .select()
      .from(channel)
      .where(or(eq(channel.key, GROUP_KEY), scopeIds.length ? inArray(channel.key, scopeIds.map(companyKey)) : sql`false`)),
    db
      .select({ channel, otherId: user.id, otherName: user.name })
      .from(channelMember)
      .innerJoin(channel, eq(channelMember.channelId, channel.id))
      .innerJoin(otherMember, and(eq(otherMember.channelId, channel.id), ne(otherMember.userId, me)))
      .innerJoin(user, eq(user.id, otherMember.userId))
      .where(and(eq(channelMember.userId, me), eq(channel.kind, "direct"))),
  ]);
  const byId = new Map(viewer.scope.map((c) => [c.id, c]));
  const group = shared.find((c) => c.kind === "group")!;
  return [
    { channel: group, label: "All Xanthos", company: null, other: null },
    ...shared
      .filter((c) => c.kind === "company" && c.companyId && byId.has(c.companyId))
      .map((c) => ({ channel: c, label: byId.get(c.companyId!)!.shortName, company: byId.get(c.companyId!)!, other: null }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    ...direct.map((d) => ({ channel: d.channel, label: d.otherName, company: null, other: { id: d.otherId, name: d.otherName } })).sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

/** Can the viewer open this channel? (Regardless of the company switcher.) */
export async function canOpen(viewer: Viewer, ch: ChannelRow) {
  if (ch.kind === "group") return true;
  if (ch.kind === "company") return Boolean(ch.companyId && roleIn(viewer, ch.companyId));
  const [m] = await db.select({ id: channelMember.id }).from(channelMember).where(and(eq(channelMember.channelId, ch.id), eq(channelMember.userId, viewer.user.id)));
  return Boolean(m);
}

/** Announcements and pins: the owner in "All Xanthos"; the owner and admins in a company channel. */
export function canAnnounce(viewer: Viewer, ch: ChannelRow) {
  if (ch.kind === "group") return viewer.isOwner;
  if (ch.kind === "company") {
    const role = ch.companyId ? roleIn(viewer, ch.companyId) : null;
    return role === "owner" || role === "admin";
  }
  return false;
}

/** Everyone who can read the channel. */
export async function audience(ch: ChannelRow): Promise<{ id: string; name: string; email: string }[]> {
  const cols = { id: user.id, name: user.name, email: user.email };
  if (ch.kind === "direct") return db.select(cols).from(channelMember).innerJoin(user, eq(user.id, channelMember.userId)).where(eq(channelMember.channelId, ch.id));
  if (ch.kind === "company") return db.selectDistinct(cols).from(membership).innerJoin(user, eq(user.id, membership.userId)).where(eq(membership.companyId, ch.companyId!));
  return db.selectDistinct(cols).from(membership).innerJoin(user, eq(user.id, membership.userId));
}

/**
 * Unread messages per channel: newer than the viewer's last visit (or, before
 * their first visit, than when their account was made), not their own.
 */
export async function unreadCounts(viewer: Viewer, channelIds: string[]) {
  if (!channelIds.length) return {} as Record<string, number>;
  const me = viewer.user.id;
  const rows = await db
    .select({ channelId: message.channelId, n: sql<number>`count(*)::int` })
    .from(message)
    .leftJoin(channelMember, and(eq(channelMember.channelId, message.channelId), eq(channelMember.userId, me)))
    .where(
      and(
        inArray(message.channelId, channelIds),
        isNull(message.deletedAt),
        or(isNull(message.authorId), ne(message.authorId, me)),
        gt(message.createdAt, sql`coalesce(${channelMember.lastReadAt}, (select ${user.createdAt} from ${user} where ${user.id} = ${me}))`),
      ),
    )
    .groupBy(message.channelId);
  return Object.fromEntries(rows.map((r) => [r.channelId, r.n])) as Record<string, number>;
}

/** Announcements the viewer still has to confirm (pinned ones, or from the last 60 days). */
export async function pendingAnnouncements(viewer: Viewer, channels: ChannelView[]) {
  const ids = channels.filter((c) => c.channel.kind !== "direct").map((c) => c.channel.id);
  if (!ids.length) return [];
  const me = viewer.user.id;
  const rows = await db
    .select({ m: message, author: user.name })
    .from(message)
    .leftJoin(user, eq(user.id, message.authorId))
    .leftJoin(messageAck, and(eq(messageAck.messageId, message.id), eq(messageAck.userId, me)))
    .where(
      and(
        inArray(message.channelId, ids),
        eq(message.announcement, true),
        isNull(message.deletedAt),
        isNull(messageAck.id),
        or(isNull(message.authorId), ne(message.authorId, me)),
        or(eq(message.pinned, true), gt(message.createdAt, sql`now() - interval '60 days'`)),
      ),
    )
    .orderBy(desc(message.createdAt));
  const label = new Map(channels.map((c) => [c.channel.id, c.label]));
  return rows.map((r) => ({ ...r, channelLabel: label.get(r.m.channelId) ?? "" }));
}

export async function markRead(userId: string, channelId: string) {
  await db
    .insert(channelMember)
    .values({ channelId, userId, lastReadAt: new Date() })
    .onConflictDoUpdate({ target: [channelMember.channelId, channelMember.userId], set: { lastReadAt: new Date() } });
}

/** Unread total (messages + announcements to confirm) for the nav badge. */
export async function messageBadge(viewer: Viewer) {
  const channels = await visibleChannels(viewer);
  const [unread, pending] = await Promise.all([unreadCounts(viewer, channels.map((c) => c.channel.id)), pendingAnnouncements(viewer, channels)]);
  return Object.values(unread).reduce((a, b) => a + b, 0) + pending.filter((p) => !unread[p.m.channelId]).length;
}

/* ------------------------------------------------------------------ */
/* Live updates and who is online (one server process; PLAN §4)        */
/* ------------------------------------------------------------------ */

export type LiveEvent = { channelId: string; userIds: string[] };
const g = globalThis as unknown as { __hubBus?: EventEmitter; __hubOnline?: Map<string, number> };
export const bus = (g.__hubBus ??= new EventEmitter().setMaxListeners(0));
const online = (g.__hubOnline ??= new Map());

export function publish(ev: LiveEvent) {
  bus.emit("message", ev);
}

export function setOnline(userId: string, delta: 1 | -1) {
  const n = (online.get(userId) ?? 0) + delta;
  if (n > 0) online.set(userId, n);
  else online.delete(userId);
}
export const isOnline = (userId: string) => (online.get(userId) ?? 0) > 0;
