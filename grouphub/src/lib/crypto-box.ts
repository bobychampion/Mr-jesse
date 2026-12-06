/** Kept free of "server-only" so dev scripts can use it; app code imports ./secret-box. */
import crypto from "node:crypto";

/**
 * Encrypts small secrets (mailbox passwords) with AES-256-GCM.
 * The key is MAIL_ENCRYPTION_KEY: 32 random bytes, base64. Losing the key means
 * every mailbox password has to be entered again; it does not lose any mail.
 */
function key() {
  const raw = process.env.MAIL_ENCRYPTION_KEY;
  if (!raw) throw new Error("MAIL_ENCRYPTION_KEY is not set. Generate one (see .env.example) before adding mailboxes.");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("MAIL_ENCRYPTION_KEY must be 32 bytes, base64-encoded.");
  return k;
}

export function seal(plain: string) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

export function open(sealed: string) {
  const [v, iv, tag, data] = sealed.split(":");
  if (v !== "v1") throw new Error("Unknown secret format.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}
