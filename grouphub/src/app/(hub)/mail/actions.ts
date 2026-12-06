"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { activity, enquiry, enquiryEvent, mailbox, mailboxAccess, membership, mailSecurityEnum } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { canSeeEnquiry } from "@/lib/enquiries";
import { loadUsable, managesMail } from "@/lib/mail/access";
import { parseRecipients } from "@/lib/mail/addresses";
import { clearUnread, forget, getMessage, saveSent, setFlag, trash } from "@/lib/mail/imap";
import { checkConnection, explain, sendFrom } from "@/lib/mail/smtp";
import { seal } from "@/lib/secret-box";
import { MAX_MAIL_ATTACHMENTS_BYTES } from "@/lib/http";

export type MailFormState = { error?: string; fields?: Record<string, string> } | undefined;

const fieldsOf = (form: FormData) =>
  Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string") as [string, string][]);

/* ------------------------------------------------------------------ */
/* Sending                                                             */
/* ------------------------------------------------------------------ */

export async function sendMessage(_: MailFormState, form: FormData): Promise<MailFormState> {
  const viewer = await getViewer();
  const fields = fieldsOf(form);
  const fail = (error: string): MailFormState => ({ error, fields });

  const mb = await loadUsable(viewer, String(form.get("from") ?? ""));
  if (!mb) return fail("Choose a mailbox to send from.");

  const to = parseRecipients(String(form.get("to") ?? ""));
  const cc = parseRecipients(String(form.get("cc") ?? ""));
  const bcc = parseRecipients(String(form.get("bcc") ?? ""));
  const bad = [...to.bad, ...cc.bad, ...bcc.bad];
  if (bad.length) return fail(`Check ${bad.length === 1 ? "this address" : "these addresses"}: ${bad.join(", ")}`);
  if (!to.good.length) return fail("Add at least one address in To.");
  if (to.good.length + cc.good.length + bcc.good.length > 50) return fail("Send to 50 people or fewer at a time.");
  const subject = String(form.get("subject") ?? "").trim();
  if (!subject) return fail("Add a subject.");
  const text = String(form.get("body") ?? "").replace(/\r\n/g, "\n");
  if (text.length > 200_000) return fail("The message is too long.");

  // The message being replied to or forwarded (it may be in another mailbox than the one sending).
  const mode = String(form.get("mode") ?? "");
  const srcId = String(form.get("srcMailbox") ?? "");
  const srcFolder = String(form.get("srcFolder") ?? "");
  const srcUid = Number(form.get("srcUid") ?? 0);
  const src = srcId && srcUid ? await loadUsable(viewer, srcId) : null;

  const attachments: { filename: string; content: Buffer; contentType?: string }[] = [];
  for (const f of form.getAll("files")) {
    if (f instanceof File && f.size > 0) attachments.push({ filename: f.name, content: Buffer.from(await f.arrayBuffer()), contentType: f.type || undefined });
  }
  const keep = form.getAll("keep").map(Number);
  if (mode === "forward" && src && keep.length) {
    const orig = await getMessage(src, srcFolder, srcUid, { markSeen: false }).catch(() => null);
    if (!orig) return fail("The message being forwarded could not be opened. Try again.");
    for (const a of orig.attachments) if (keep.includes(a.index)) attachments.push({ filename: a.filename, content: a.content, contentType: a.contentType });
  }
  const total = attachments.reduce((n, a) => n + a.content.length, 0);
  if (total > MAX_MAIL_ATTACHMENTS_BYTES) return fail("Attachments add up to more than 4.5 MB. Send fewer or smaller files, or share a Google Drive link in the email instead.");

  let references: string[] = [];
  try {
    references = z.array(z.string().max(1000)).max(50).parse(JSON.parse(String(form.get("references") || "[]")));
  } catch {}

  let raw: Buffer;
  try {
    raw = await sendFrom(mb, {
      to: to.good.map((a) => (a.name ? `"${a.name.replace(/"/g, "")}" <${a.address}>` : a.address)),
      cc: cc.good.map((a) => a.address),
      bcc: bcc.good.map((a) => a.address),
      subject,
      text,
      inReplyTo: String(form.get("inReplyTo") || "") || null,
      references,
      attachments,
    });
  } catch (e) {
    return fail(`The message was not sent: ${explain(e)}`);
  }

  // Sent. Everything after this is bookkeeping and must not report a failure.
  const sentCopy = await saveSent(mb, raw).then(
    () => true,
    () => false,
  );
  if ((mode === "reply" || mode === "all") && src) await setFlag(src, srcFolder, srcUid, "\\Answered", true).catch(() => {});

  const enquiryId = String(form.get("enquiry") ?? "");
  if (enquiryId) {
    const [e] = await db.select().from(enquiry).where(eq(enquiry.id, enquiryId));
    if (e && canSeeEnquiry(viewer, e)) {
      await db.transaction(async (tx) => {
        await tx.insert(enquiryEvent).values({
          enquiryId,
          userId: viewer.user.id,
          kind: "email",
          body: text.slice(0, 4000),
          meta: { from: mb.address, to: to.good.map((a) => a.address), subject },
        });
        if (e.status === "new") {
          await tx.update(enquiry).set({ status: "contacted" }).where(eq(enquiry.id, enquiryId));
          await tx.insert(enquiryEvent).values({ enquiryId, userId: viewer.user.id, kind: "status", meta: { from: "new", to: "contacted" } });
        }
      });
      revalidatePath(`/enquiries/${enquiryId}`);
      revalidatePath("/enquiries");
    }
  }
  // Shared inboxes are company business; personal mail stays out of the activity log.
  if (mb.shared) await db.insert(activity).values({ userId: viewer.user.id, companyId: mb.companyId, action: "mail.send", target: mb.address });

  revalidatePath("/mail", "layout");
  revalidatePath("/");
  const note = sentCopy ? "sent=1" : "sent=nocopy";
  redirect(enquiryId ? `/enquiries/${enquiryId}?${note}` : `/mail/${mb.id}?${note}`);
}

/* ------------------------------------------------------------------ */
/* Message actions                                                     */
/* ------------------------------------------------------------------ */

async function usable(mailboxId: string) {
  const viewer = await getViewer();
  const mb = await loadUsable(viewer, mailboxId);
  if (!mb) throw new Error("Not found");
  return mb;
}

export async function trashMessage(mailboxId: string, folder: string, uid: number) {
  const mb = await usable(mailboxId);
  await trash(mb, folder, uid);
  clearUnread(mb.id);
  revalidatePath("/mail", "layout");
  redirect(`/mail/${mb.id}?f=${encodeURIComponent(folder)}&deleted=1`);
}

export async function markUnread(mailboxId: string, folder: string, uid: number) {
  const mb = await usable(mailboxId);
  await setFlag(mb, folder, uid, "\\Seen", false);
  clearUnread(mb.id);
  revalidatePath("/mail", "layout");
  redirect(`/mail/${mb.id}?f=${encodeURIComponent(folder)}`);
}

export async function toggleFlag(mailboxId: string, folder: string, uid: number, on: boolean) {
  const mb = await usable(mailboxId);
  await setFlag(mb, folder, uid, "\\Flagged", on);
  revalidatePath("/mail", "layout");
}

/* ------------------------------------------------------------------ */
/* Mailbox settings (owner and admins)                                 */
/* ------------------------------------------------------------------ */

const settingsSchema = z.object({
  companyId: z.string().min(1, "Choose a company."),
  address: z.email("Enter the full email address, e.g. info@xanthosfarms.com.").max(200).transform((s) => s.toLowerCase()),
  displayName: z.string().trim().min(1, "Enter the name people see, e.g. Xanthos Energy.").max(100),
  shared: z.enum(["shared", "personal"]),
  password: z.string().max(500),
  host: z.string().trim().max(200).regex(/^[a-z0-9.-]*$/i, "The server name has letters, numbers, dots and dashes only."),
  imapPort: z.coerce.number().int().min(1).max(65535),
  smtpPort: z.coerce.number().int().min(1).max(65535),
  security: z.enum(mailSecurityEnum.enumValues),
  username: z.string().trim().max(200),
  signature: z.string().max(2000),
});

export async function saveMailbox(id: string | null, _: MailFormState, form: FormData): Promise<MailFormState> {
  const viewer = await getViewer();
  const fields = fieldsOf(form);
  const fail = (error: string): MailFormState => ({ error, fields: { ...fields, password: "" } });

  const existing = id ? (await db.select().from(mailbox).where(eq(mailbox.id, id)))[0] : null;
  if (id && !existing) return fail("That mailbox no longer exists.");
  const parsed = settingsSchema.safeParse({ ...fields, companyId: existing?.companyId ?? fields.companyId });
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const d = parsed.data;
  if (!managesMail(roleIn(viewer, d.companyId))) return fail("Only the owner or an admin of this company can set up its mailboxes.");
  if (!existing && !d.password) return fail("Enter the mailbox password.");
  if (d.security === "none" && process.env.NODE_ENV === "production") return fail("Choose SSL or STARTTLS: passwords must not travel unencrypted.");

  // MAIL_DEFAULT_HOST is the hosting server's own name (e.g. server265.web-hosting.com), whose
  // certificate is always valid; mail.<domain> only works once the host has issued one for it.
  const host = d.host || process.env.MAIL_DEFAULT_HOST || `mail.${d.address.split("@")[1]}`;
  const username = d.username || d.address;
  const password = d.password || (existing ? (await import("@/lib/secret-box")).open(existing.passwordEnc) : "");

  // Try the login before saving, so a typo shows now rather than in the inbox.
  const problem = await checkConnection({ host, imapPort: d.imapPort, smtpPort: d.smtpPort, security: d.security, username, password });
  if (problem) return fail(problem);

  // People who may use it: members of this company only.
  const wanted = form.getAll("people").map(String);
  const members = wanted.length
    ? (await db.select({ userId: membership.userId }).from(membership).where(and(eq(membership.companyId, d.companyId), inArray(membership.userId, wanted)))).map((m) => m.userId)
    : [];
  if (d.shared === "personal" && !members.length) return fail("Tick the person (or people) whose mailbox this is.");

  const values = {
    address: d.address,
    displayName: d.displayName,
    shared: d.shared === "shared",
    host,
    imapPort: d.imapPort,
    smtpPort: d.smtpPort,
    security: d.security,
    username,
    signature: d.signature.trim() || null,
    lastError: null,
    lastCheckedAt: new Date(),
    ...(d.password ? { passwordEnc: seal(d.password) } : {}),
  };
  let savedId = id;
  try {
    await db.transaction(async (tx) => {
      if (existing) {
        await tx.update(mailbox).set(values).where(eq(mailbox.id, existing.id));
      } else {
        const [row] = await tx
          .insert(mailbox)
          .values({ ...values, companyId: d.companyId, passwordEnc: seal(password), createdBy: viewer.user.id })
          .returning({ id: mailbox.id });
        savedId = row.id;
      }
      await tx.delete(mailboxAccess).where(eq(mailboxAccess.mailboxId, savedId!));
      if (members.length) await tx.insert(mailboxAccess).values(members.map((userId) => ({ mailboxId: savedId!, userId })));
      await tx.insert(activity).values({
        userId: viewer.user.id,
        companyId: d.companyId,
        action: existing ? "mail.mailbox_update" : "mail.mailbox_add",
        target: d.address,
      });
    });
  } catch (e) {
    if (String((e as Error).message).includes("unique") || (e as { code?: string }).code === "23505") return fail("That address is already in the Hub.");
    throw e;
  }
  if (savedId) {
    forget(savedId);
    clearUnread(savedId);
  }
  revalidatePath("/mail", "layout");
  redirect("/mail/settings?saved=1");
}

export async function removeMailbox(id: string) {
  const viewer = await getViewer();
  const [mb] = await db.select().from(mailbox).where(eq(mailbox.id, id));
  if (!mb || !managesMail(roleIn(viewer, mb.companyId))) return;
  await db.delete(mailbox).where(eq(mailbox.id, id));
  await db.insert(activity).values({ userId: viewer.user.id, companyId: mb.companyId, action: "mail.mailbox_remove", target: mb.address });
  forget(id);
  revalidatePath("/mail", "layout");
  redirect("/mail/settings?removed=1");
}
