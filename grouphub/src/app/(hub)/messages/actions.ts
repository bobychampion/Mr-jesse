"use server";
import { and, eq, inArray } from "drizzle-orm";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { activity, channel, channelMember, membership, message, messageAck, user } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { audience, canAnnounce, canOpen, directKey, markRead, publish } from "@/lib/messages";
import { notifyMessage } from "@/lib/notify";
import { discardStored, saveUpload, UploadError } from "@/lib/storage";

export type ComposeState = { error?: string; body?: string; sent?: number } | undefined;

const MAX_BODY = 4000;

async function openChannel(channelId: string) {
  const viewer = await getViewer();
  const [ch] = await db.select().from(channel).where(eq(channel.id, channelId));
  if (!ch || !(await canOpen(viewer, ch))) return null;
  return { viewer, ch };
}

async function announceChange(ch: typeof channel.$inferSelect) {
  publish({ channelId: ch.id, userIds: (await audience(ch)).map((p) => p.id) });
}

export async function sendMessage(channelId: string, prev: ComposeState, form: FormData): Promise<ComposeState> {
  const found = await openChannel(channelId);
  if (!found) return { error: "You can’t post in this conversation." };
  const { viewer, ch } = found;
  const body = String(form.get("body") ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
  const f = form.get("file");
  const file = f instanceof File && f.size > 0 ? f : null;
  if (!body && !file) return { error: "Write a message or attach a file." };
  if (body.length > MAX_BODY) return { error: `Keep messages under ${MAX_BODY} characters.`, body };
  const announcement = form.get("announcement") === "on";
  if (announcement && !canAnnounce(viewer, ch)) return { error: "Only the owner or an admin can post announcements here.", body };

  let stored = null;
  if (file) {
    try {
      stored = await saveUpload(file, "messages");
    } catch (e) {
      if (e instanceof UploadError) return { error: e.message, body };
      throw e;
    }
  }
  let id: string;
  try {
    const [row] = await db
      .insert(message)
      .values({
        channelId,
        authorId: viewer.user.id,
        body,
        announcement,
        pinned: announcement,
        ...(stored && { filePath: stored.filePath, fileName: stored.fileName, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes }),
      })
      .returning({ id: message.id });
    id = row.id;
  } catch (e) {
    if (stored) await discardStored(stored.filePath);
    throw e;
  }
  if (announcement) {
    await db.insert(messageAck).values({ messageId: id, userId: viewer.user.id });
    await db.insert(activity).values({ userId: viewer.user.id, companyId: ch.companyId, action: "message.announce", target: body.slice(0, 80) || stored?.fileName, meta: { messageId: id, channelId } });
  }
  await markRead(viewer.user.id, channelId);
  await announceChange(ch);
  after(() => notifyMessage(id));
  revalidatePath(`/messages/${channelId}`);
  return { sent: (prev?.sent ?? 0) + 1 };
}

/** Open (or start) a direct conversation with someone who shares a company with you. */
export async function startDirect(otherId: string) {
  const viewer = await getViewer();
  if (otherId === viewer.user.id) redirect("/messages");
  const mine = viewer.memberships.map((m) => m.company.id);
  const [shared] = await db
    .select({ id: user.id })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.userId, otherId), inArray(membership.companyId, mine)))
    .limit(1);
  if (!shared) redirect("/messages/new?error=1");
  const key = directKey(viewer.user.id, otherId);
  await db.insert(channel).values({ key, kind: "direct" }).onConflictDoNothing({ target: channel.key });
  const [ch] = await db.select().from(channel).where(eq(channel.key, key));
  await db
    .insert(channelMember)
    .values([
      { channelId: ch.id, userId: viewer.user.id },
      { channelId: ch.id, userId: otherId },
    ])
    .onConflictDoNothing();
  redirect(`/messages/${ch.id}`);
}

async function ownMessage(messageId: string) {
  const [m] = await db.select().from(message).where(eq(message.id, messageId));
  if (!m) return null;
  const found = await openChannel(m.channelId);
  return found ? { ...found, m } : null;
}

/** "I have read this" on an announcement. */
export async function acknowledge(messageId: string) {
  const found = await ownMessage(messageId);
  if (!found || !found.m.announcement) return;
  await db.insert(messageAck).values({ messageId, userId: found.viewer.user.id }).onConflictDoNothing();
  await announceChange(found.ch);
  revalidatePath("/messages", "layout");
  revalidatePath("/");
}

export async function togglePin(messageId: string) {
  const found = await ownMessage(messageId);
  if (!found || !canAnnounce(found.viewer, found.ch)) return;
  await db.update(message).set({ pinned: !found.m.pinned }).where(eq(message.id, messageId));
  await announceChange(found.ch);
  revalidatePath(`/messages/${found.ch.id}`);
}

/** Authors can delete their own messages; the owner and admins can delete any in their channels. */
export async function deleteMessage(messageId: string) {
  const found = await ownMessage(messageId);
  if (!found) return;
  const { viewer, ch, m } = found;
  if (m.authorId !== viewer.user.id && !canAnnounce(viewer, ch)) return;
  await db.update(message).set({ deletedAt: new Date(), body: "", pinned: false, filePath: null, fileName: null, mimeType: null, sizeBytes: null }).where(eq(message.id, messageId));
  if (m.filePath) await discardStored(m.filePath).catch(() => {});
  await announceChange(ch);
  revalidatePath(`/messages/${ch.id}`);
}
