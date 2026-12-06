import "server-only";
import { ImapFlow, type FetchMessageObject, type ListResponse } from "imapflow";
import { simpleParser, type AddressObject } from "mailparser";
import type { MailboxRow } from "@/db/schema";
import { open } from "@/lib/secret-box";

/**
 * Reads mail straight from the mail server (IMAP). Nothing is copied into the
 * Hub's database: the server stays the one place mail lives, and webmail keeps
 * working alongside the Hub.
 *
 * On a normal server, one connection per mailbox is kept open and reused for
 * a few minutes, so moving between messages doesn't log in every time. On
 * serverless hosting (Netlify) each request logs in and out: a frozen
 * instance would otherwise hold a dead connection.
 */

export type ConnSettings = Pick<MailboxRow, "host" | "imapPort" | "security" | "username"> & { password: string };

export function settingsOf(mb: MailboxRow): ConnSettings {
  return { host: mb.host, imapPort: mb.imapPort, security: mb.security, username: mb.username, password: open(mb.passwordEnc) };
}

export function newClient(s: ConnSettings) {
  return new ImapFlow({
    host: s.host,
    port: s.imapPort,
    secure: s.security === "ssl",
    doSTARTTLS: s.security === "starttls" ? true : s.security === "none" ? false : undefined,
    auth: { user: s.username, pass: s.password },
    logger: false,
    disableAutoIdle: true,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 60_000,
    clientInfo: { name: "Xanthos Group Hub" },
  } as ConstructorParameters<typeof ImapFlow>[0]);
}

type Entry = { client: ImapFlow; ready: Promise<ImapFlow>; timer?: NodeJS.Timeout };
const g = globalThis as unknown as { __hubImap?: Map<string, Entry> };
const pool = (g.__hubImap ??= new Map());
const IDLE_MS = 5 * 60_000;
const serverless = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.HUB_SERVERLESS);

/** Runs fn with a logged-in connection for this mailbox. */
export async function withImap<T>(mb: MailboxRow, fn: (c: ImapFlow) => Promise<T>): Promise<T> {
  if (serverless) {
    const client = newClient(settingsOf(mb));
    client.on("error", () => {});
    await client.connect();
    try {
      return await fn(client);
    } finally {
      await client.logout().catch(() => client.close());
    }
  }
  // A changed password or server gives a new key, so stale connections are never reused.
  const key = `${mb.id}:${mb.updatedAt.getTime()}`;
  let entry = pool.get(key);
  if (!entry || !entry.client.usable) {
    for (const [k, e] of pool) if (k.startsWith(mb.id + ":")) drop(k, e);
    const client = newClient(settingsOf(mb));
    client.on("error", () => drop(key, entry!));
    client.on("close", () => pool.delete(key));
    entry = { client, ready: client.connect().then(() => client) };
    pool.set(key, entry);
    entry.ready.catch(() => pool.delete(key));
  }
  const client = await entry.ready;
  clearTimeout(entry.timer);
  const e = entry;
  try {
    return await fn(client);
  } finally {
    e.timer = setTimeout(() => drop(key, e), IDLE_MS);
    e.timer.unref?.();
  }
}

function drop(key: string, e: Entry | undefined) {
  pool.delete(key);
  if (!e) return;
  clearTimeout(e.timer);
  e.client.logout().catch(() => e.client.close());
}

/** Forget the open connection for a mailbox (after its settings change or it is removed). */
export function forget(mailboxId: string) {
  for (const [k, e] of pool) if (k.startsWith(mailboxId + ":")) drop(k, e);
}

/* ------------------------------------------------------------------ */
/* Folders                                                             */
/* ------------------------------------------------------------------ */

export type Folder = { path: string; label: string; special: string | null };

const specialOrder = ["\\Inbox", "\\Sent", "\\Drafts", "\\Junk", "\\Trash", "\\Archive"];
const specialLabel: Record<string, string> = {
  "\\Inbox": "Inbox",
  "\\Sent": "Sent",
  "\\Drafts": "Drafts",
  "\\Junk": "Spam",
  "\\Trash": "Bin",
  "\\Archive": "Archive",
};

export async function listFolders(mb: MailboxRow): Promise<Folder[]> {
  const all = await withImap(mb, (c) => c.list());
  const usable = all.filter((f: ListResponse) => !f.flags.has("\\Noselect") && !f.flags.has("\\NonExistent"));
  const folders = usable.map((f) => {
    const special = f.path.toUpperCase() === "INBOX" ? "\\Inbox" : (f.specialUse ?? null);
    return { path: f.path, label: special ? specialLabel[special] ?? f.name : f.path.replace(/^INBOX[./]/i, "").split(f.delimiter).join(" / "), special };
  });
  const rank = (f: Folder) => (f.special && specialOrder.includes(f.special) ? specialOrder.indexOf(f.special) : 99);
  return folders.sort((a, b) => rank(a) - rank(b) || a.label.localeCompare(b.label));
}

export const folderFor = (folders: Folder[], special: string) => folders.find((f) => f.special === special)?.path;

/* ------------------------------------------------------------------ */
/* Message list                                                        */
/* ------------------------------------------------------------------ */

export type Address = { name: string; address: string };
export type MessageSummary = {
  uid: number;
  from: Address | null;
  to: Address[];
  subject: string;
  date: Date | null;
  seen: boolean;
  answered: boolean;
  flagged: boolean;
  attachments: boolean;
  size: number;
};

export const PAGE_SIZE = 40;

export async function listMessages(mb: MailboxRow, folder: string, opts: { page?: number; q?: string } = {}) {
  return withImap(mb, async (c) => {
    const lock = await c.getMailboxLock(folder, { readOnly: true });
    try {
      const q = opts.q?.trim();
      const found = q ? await c.search({ or: [{ from: q }, { subject: q }, { to: q }] }, { uid: true }) : await c.search({ all: true }, { uid: true });
      const uids = (found || []).sort((a, b) => b - a);
      const pages = Math.max(1, Math.ceil(uids.length / PAGE_SIZE));
      const page = Math.min(Math.max(1, opts.page ?? 1), pages);
      const slice = uids.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      const items: MessageSummary[] = [];
      if (slice.length) {
        for await (const m of c.fetch(slice.join(","), { uid: true, flags: true, envelope: true, bodyStructure: true, size: true, internalDate: true }, { uid: true })) {
          items.push(summary(m));
        }
      }
      items.sort((a, b) => b.uid - a.uid);
      return { total: uids.length, page, pages, items };
    } finally {
      lock.release();
    }
  });
}

function summary(m: FetchMessageObject): MessageSummary {
  const env = m.envelope;
  const addr = (a?: { name?: string; address?: string }) => ({ name: a?.name ?? "", address: a?.address ?? "" });
  return {
    uid: m.uid,
    from: env?.from?.[0] ? addr(env.from[0]) : null,
    to: (env?.to ?? []).map(addr),
    subject: env?.subject ?? "",
    date: env?.date ? new Date(env.date) : m.internalDate ? new Date(m.internalDate) : null,
    seen: m.flags?.has("\\Seen") ?? false,
    answered: m.flags?.has("\\Answered") ?? false,
    flagged: m.flags?.has("\\Flagged") ?? false,
    attachments: hasAttachment(m.bodyStructure),
    size: m.size ?? 0,
  };
}

function hasAttachment(node?: FetchMessageObject["bodyStructure"]): boolean {
  if (!node) return false;
  if (node.disposition === "attachment") return true;
  if (node.childNodes?.some((n) => hasAttachment(n))) return true;
  return false;
}

/* ------------------------------------------------------------------ */
/* One message                                                         */
/* ------------------------------------------------------------------ */

const addrs = (a?: AddressObject | AddressObject[]): Address[] =>
  (Array.isArray(a) ? a : a ? [a] : []).flatMap((o) => o.value.map((v) => ({ name: v.name ?? "", address: v.address ?? "" })));

/** Fetches and parses a message. Opening it marks it read unless markSeen is false. */
export async function getMessage(mb: MailboxRow, folder: string, uid: number, opts: { markSeen?: boolean } = {}) {
  const raw = await withImap(mb, async (c) => {
    const lock = await c.getMailboxLock(folder);
    try {
      const m = await c.fetchOne(String(uid), { uid: true, source: true, flags: true }, { uid: true });
      if (!m || !m.source) return null;
      if (opts.markSeen !== false && !m.flags?.has("\\Seen")) await c.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true });
      return { source: m.source, flags: m.flags ?? new Set<string>() };
    } finally {
      lock.release();
    }
  });
  if (!raw) return null;
  // cid: pictures inside the message become data: URLs, so they show without any network request.
  const p = await simpleParser(raw.source);
  const refs = Array.isArray(p.references) ? p.references : p.references ? [p.references] : [];
  return {
    uid,
    folder,
    subject: p.subject ?? "",
    from: addrs(p.from)[0] ?? null,
    replyTo: addrs(p.replyTo),
    to: addrs(p.to),
    cc: addrs(p.cc),
    date: p.date ?? null,
    messageId: p.messageId ?? null,
    references: refs,
    html: typeof p.html === "string" ? p.html : null,
    text: p.text ?? "",
    flagged: raw.flags.has("\\Flagged"),
    attachments: p.attachments.map((a, index) => ({
      index,
      filename: a.filename || `attachment-${index + 1}`,
      contentType: a.contentType,
      size: a.size,
      // Pictures shown inside the message body are not listed as attachments.
      inline: a.contentDisposition === "inline" && Boolean(a.cid) && a.contentType.startsWith("image/"),
      content: a.content,
    })),
  };
}

export type FullMessage = NonNullable<Awaited<ReturnType<typeof getMessage>>>;

export async function setFlag(mb: MailboxRow, folder: string, uid: number, flag: "\\Seen" | "\\Flagged" | "\\Answered", on: boolean) {
  return withImap(mb, async (c) => {
    const lock = await c.getMailboxLock(folder);
    try {
      if (on) await c.messageFlagsAdd(String(uid), [flag], { uid: true });
      else await c.messageFlagsRemove(String(uid), [flag], { uid: true });
    } finally {
      lock.release();
    }
  });
}

/** Moves a message to the Bin; a message already in the Bin is deleted for good. */
export async function trash(mb: MailboxRow, folder: string, uid: number) {
  const folders = await listFolders(mb);
  const bin = folderFor(folders, "\\Trash");
  return withImap(mb, async (c) => {
    const lock = await c.getMailboxLock(folder);
    try {
      if (bin && bin !== folder) await c.messageMove(String(uid), bin, { uid: true });
      else await c.messageDelete(String(uid), { uid: true });
    } finally {
      lock.release();
    }
  });
}

/** Saves a copy of a sent message in the Sent folder (cPanel servers don't do this themselves). */
export async function saveSent(mb: MailboxRow, raw: Buffer) {
  const folders = await listFolders(mb);
  let sent = folderFor(folders, "\\Sent");
  await withImap(mb, async (c) => {
    if (!sent) {
      // cPanel (Dovecot) keeps folders under INBOX.
      const inbox = (await c.list()).find((f) => f.path.toUpperCase() === "INBOX");
      sent = inbox?.delimiter === "." ? "INBOX.Sent" : "Sent";
      await c.mailboxCreate(sent).catch(() => {});
    }
    await c.append(sent, raw, ["\\Seen"]);
  });
}

/* ------------------------------------------------------------------ */
/* Unread counts (cached briefly: Today and the mail list call this)   */
/* ------------------------------------------------------------------ */

const unreadCache = ((globalThis as unknown as { __hubUnread?: Map<string, { n: number; at: number }> }).__hubUnread ??= new Map());

export async function unreadCount(mb: MailboxRow, maxAgeMs = 60_000): Promise<number> {
  const hit = unreadCache.get(mb.id);
  if (hit && Date.now() - hit.at < maxAgeMs) return hit.n;
  const st = await withImap(mb, (c) => c.status("INBOX", { unseen: true }));
  const n = (st && st.unseen) || 0;
  unreadCache.set(mb.id, { n, at: Date.now() });
  return n;
}

export const clearUnread = (mailboxId: string) => unreadCache.delete(mailboxId);

/** Resolves to the value, or to fallback if the mail server is slow or unreachable. */
export function within<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms).unref?.())]);
}
