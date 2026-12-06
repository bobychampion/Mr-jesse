/** Small helpers for sending files back to the browser (mail attachments). */

/**
 * Serverless hosts cap a request at about 6 MB, so attachments sent from the
 * Hub must stay under that, with room for the rest of the form. Bigger files:
 * share a Google Drive link in the email instead.
 */
export const MAX_MAIL_ATTACHMENTS_BYTES = 4.5 * 1024 * 1024;

export const INLINE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

/** Content-Disposition header that survives non-ASCII file names. */
export function contentDisposition(kind: "inline" | "attachment", name: string) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
