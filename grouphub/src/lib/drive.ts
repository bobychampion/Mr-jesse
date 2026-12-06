/**
 * Company files live in Google Drive. The Hub keeps only the link, so it needs
 * no file storage of its own; who can open a file is set in Drive's own sharing.
 */

export const DRIVE_HINT = "In Google Drive: right-click the file → Share → Copy link, then paste it here.";

const DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com"]);

/** Checks a pasted Drive link. Empty → null. */
export function parseDriveLink(input: string): { url: string } | { error: string } | null {
  const raw = input.trim();
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { error: "That doesn’t look like a link. " + DRIVE_HINT };
  }
  if (u.protocol !== "https:" || !DRIVE_HOSTS.has(u.hostname)) return { error: "Paste a Google Drive link (drive.google.com or docs.google.com)." };
  if (raw.length > 1000) return { error: "That link is too long." };
  return { url: u.toString() };
}

/** Reads a Drive link from a form field: the link, null when empty, or an error message. */
export function driveField(form: FormData, key: string): { url: string | null; error?: string } {
  const r = parseDriveLink(String(form.get(key) ?? ""));
  if (!r) return { url: null };
  if ("error" in r) return { url: null, error: r.error };
  return { url: r.url };
}

function fileId(url: string) {
  try {
    const u = new URL(url);
    const m = u.pathname.match(/\/(file|document|spreadsheets|presentation)\/d\/([\w-]+)/);
    if (m) return { kind: m[1], id: m[2] };
    const id = u.searchParams.get("id");
    if (id && /^[\w-]+$/.test(id)) return { kind: "file", id };
  } catch {}
  return null;
}

/**
 * A link Drive allows inside a frame on our page. It shows the file to anyone
 * signed in to a Google account that may open it; otherwise Drive asks them to sign in.
 */
export function drivePreviewUrl(url: string) {
  const f = fileId(url);
  if (!f) return null;
  return f.kind === "file" ? `https://drive.google.com/file/d/${f.id}/preview` : `https://docs.google.com/${f.kind}/d/${f.id}/preview`;
}

/** Drive's simple folder listing, for showing a company folder inside the Hub. */
export function driveFolderEmbedUrl(url: string) {
  try {
    const m = new URL(url).pathname.match(/\/folders\/([\w-]+)/);
    return m ? `https://drive.google.com/embeddedfolderview?id=${m[1]}#list` : null;
  } catch {
    return null;
  }
}
