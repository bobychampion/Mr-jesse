import "server-only";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import type { MailboxRow } from "@/db/schema";
import { open } from "@/lib/secret-box";
import type { ConnSettings } from "./imap";

export type SmtpSettings = Pick<MailboxRow, "host" | "smtpPort" | "security" | "username"> & { password: string };

/**
 * The name the Hub gives when it greets the mail server (SMTP HELO). Left to
 * Nodemailer it is the machine name, which on Netlify is a bare internal address
 * ("[169.254.5.13]") and on a Windows PC "[127.0.0.1]": spam filters such as
 * Namecheap's outgoing one count that against the message. SMTP_HELO_NAME
 * overrides it; otherwise the Hub's own public address is used.
 */
export function heloName() {
  if (process.env.SMTP_HELO_NAME) return process.env.SMTP_HELO_NAME;
  try {
    const host = new URL(process.env.BETTER_AUTH_URL ?? "").hostname;
    if (host.includes(".") && !/^[\d.]+$/.test(host) && !host.endsWith(".localhost")) return host;
  } catch {}
  return "hub.xanthosfarms.com";
}

export function transportFor(s: SmtpSettings) {
  return nodemailer.createTransport({
    host: s.host,
    port: s.smtpPort,
    name: heloName(),
    secure: s.security === "ssl",
    requireTLS: s.security === "starttls",
    ignoreTLS: s.security === "none",
    auth: { user: s.username, pass: s.password },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 60_000,
  });
}

export type Outgoing = {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  text: string;
  inReplyTo?: string | null;
  references?: string[];
  attachments?: { filename: string; content: Buffer; contentType?: string }[];
};

/**
 * Sends from a mailbox and returns the raw message, so the caller can save a
 * copy to the Sent folder. The signature is added here, so it can't be forgotten.
 */
export async function sendFrom(mb: MailboxRow, msg: Outgoing) {
  const text = mb.signature?.trim() ? `${msg.text.trimEnd()}\n\n${mb.signature.trim()}\n` : msg.text;
  const node = new MailComposer({
    from: { name: mb.displayName, address: mb.address },
    to: msg.to,
    cc: msg.cc,
    bcc: msg.bcc,
    subject: msg.subject,
    text,
    inReplyTo: msg.inReplyTo ?? undefined,
    references: msg.references?.length ? msg.references : undefined,
    attachments: msg.attachments,
  }).compile();
  // Bcc goes in the envelope only, never in the saved copy's headers.
  const envelope = node.getEnvelope();
  const raw = await node.build();
  const transport = transportFor({ host: mb.host, smtpPort: mb.smtpPort, security: mb.security, username: mb.username, password: open(mb.passwordEnc) });
  try {
    await transport.sendMail({ envelope, raw });
  } finally {
    transport.close();
  }
  return raw;
}

/** Checks the login works on both IMAP and SMTP. Returns an error message, or null. */
export async function checkConnection(s: ConnSettings & { smtpPort: number }) {
  const { newClient } = await import("./imap");
  const client = newClient(s);
  try {
    await client.connect();
    await client.logout();
  } catch (e) {
    client.close();
    return `Could not sign in to read mail (IMAP ${s.host}:${s.imapPort}): ${explain(e)}`;
  }
  const t = transportFor({ ...s });
  try {
    await t.verify();
  } catch (e) {
    return `Could not sign in to send mail (SMTP ${s.host}:${s.smtpPort}): ${explain(e)}`;
  } finally {
    t.close();
  }
  return null;
}

export function explain(e: unknown) {
  const err = e as { code?: string; message?: string; authenticationFailed?: boolean; responseText?: string };
  if (err.authenticationFailed || /auth/i.test(err.code ?? "") || /authenticat|credentials|login/i.test(err.responseText ?? err.message ?? ""))
    return "wrong address or password.";
  if (err.code === "ENOTFOUND") return "server name not found.";
  if (err.code === "ECONNREFUSED") return "the server refused the connection (check the port).";
  if (err.code === "ETIMEDOUT" || /timeout/i.test(err.message ?? "")) return "the server did not answer in time.";
  if (/certificate|self.signed|TLS|SSL/i.test(err.message ?? "")) return "secure connection failed (check the security setting).";
  return err.responseText || err.message || "unknown error.";
}
