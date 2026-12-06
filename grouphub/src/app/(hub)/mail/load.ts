import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { mailbox } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { loadUsable, managesMail, usableMailboxes } from "@/lib/mail/access";
import { explain, } from "@/lib/mail/smtp";
import { listFolders, type Folder } from "@/lib/mail/imap";

/** Everything the mail pages share: the viewer, their mailboxes and the one open. Cached per request. */
export const loadMail = cache(async (mailboxId?: string) => {
  const viewer = await getViewer();
  const mailboxes = await usableMailboxes(viewer);
  const canManage = viewer.memberships.some((m) => managesMail(m.role));
  if (!mailboxId) return { viewer, mailboxes, canManage, mb: null };
  const mb = await loadUsable(viewer, mailboxId);
  if (!mb) notFound();
  // A mailbox from a company outside the current view still opens; list it too.
  if (!mailboxes.some((m) => m.id === mb.id)) {
    const all = await usableMailboxes(viewer, { allCompanies: true });
    const extra = all.find((m) => m.id === mb.id);
    if (extra) mailboxes.push(extra);
  }
  return { viewer, mailboxes, canManage, mb, manager: managesMail(roleIn(viewer, mb.companyId)) };
});

/** Folders of a mailbox, or the reason the server could not be reached (also saved on the mailbox). */
export const loadFolders = cache(async (mailboxId: string): Promise<{ folders: Folder[]; error: string | null }> => {
  const { mb } = await loadMail(mailboxId);
  try {
    const folders = await listFolders(mb!);
    if (mb!.lastError) await db.update(mailbox).set({ lastError: null, lastCheckedAt: new Date() }).where(eq(mailbox.id, mb!.id));
    return { folders, error: null };
  } catch (e) {
    const error = explain(e);
    await db.update(mailbox).set({ lastError: error, lastCheckedAt: new Date() }).where(eq(mailbox.id, mb!.id));
    return { folders: [], error };
  }
});
