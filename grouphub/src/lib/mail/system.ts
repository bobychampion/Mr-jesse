import "server-only";
import nodemailer from "nodemailer";
import { heloName } from "./smtp";

/**
 * Alerts and reminders the Hub sends by itself (not from a person's mailbox).
 * SYSTEM_SMTP_URL is any SMTP account, e.g. a hub@ mailbox on cPanel or a
 * transactional email service: smtps://user:password@mail.example.com:465
 * Without it, alerts are skipped (and logged to the console).
 */
export const systemMailOn = () => Boolean(process.env.SYSTEM_SMTP_URL);

export async function sendSystemMail(msg: { to: string[]; subject: string; text: string }) {
  if (!msg.to.length) return false;
  const url = process.env.SYSTEM_SMTP_URL;
  if (!url) {
    console.info(`[hub mail off] Would send "${msg.subject}" to ${msg.to.length} people. Set SYSTEM_SMTP_URL to send alerts.`);
    return false;
  }
  // ?name= in the URL sets the greeting name (see heloName), unless the URL already has one.
  const withName = new URL(url);
  if (!withName.searchParams.has("name")) withName.searchParams.set("name", heloName());
  const transport = nodemailer.createTransport(withName.toString());
  try {
    // One message per person, so nobody sees who else got it.
    for (const to of msg.to) {
      await transport.sendMail({
        from: process.env.SYSTEM_MAIL_FROM || "Xanthos Group Hub <hub@xanthosfarms.com>",
        to,
        subject: msg.subject,
        text: `${msg.text.trimEnd()}\n\n--\nXanthos Group Hub. You get this because of your role in the Hub.\n`,
      });
    }
    return true;
  } finally {
    transport.close();
  }
}

export const hubUrl = (path = "") => `${(process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "")}${path}`;
