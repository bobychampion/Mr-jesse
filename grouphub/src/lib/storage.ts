import "server-only";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Uploaded files live on the server's disk, outside /public, and are only
 * served through /api/files after an access check. Nightly off-site backup of
 * this folder is set up on the server (PLAN §4).
 */
// Runtime-only paths: tell Turbopack not to trace them into the build.
const root = path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || "./.data/files");

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** What we accept, checked against the file's first bytes, not just its name. */
const kinds = [
  { ext: ".pdf", mime: "application/pdf", magic: (b: Buffer) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  { ext: ".jpg", mime: "image/jpeg", magic: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: ".png", mime: "image/png", magic: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: ".webp", mime: "image/webp", magic: (b: Buffer) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP" },
  { ext: ".docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: isZip },
  { ext: ".xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: isZip },
  { ext: ".doc", mime: "application/msword", magic: isOle },
  { ext: ".xls", mime: "application/vnd.ms-excel", magic: isOle },
] as const;

function isZip(b: Buffer) {
  return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}
function isOle(b: Buffer) {
  return b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
}

export const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.doc,.xls";
export const INLINE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

export type StoredFile = { filePath: string; fileName: string; mimeType: string; sizeBytes: number; sha256: string };

export class UploadError extends Error {}

/** Validate and save an uploaded file. `folder` groups files by company. */
export async function saveUpload(file: File, folder: string): Promise<StoredFile> {
  if (file.size === 0) throw new UploadError("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("The file is larger than 20 MB. Scan at a lower resolution or split it.");
  const bytes = Buffer.from(await file.arrayBuffer());
  let ext = path.extname(file.name).toLowerCase();
  if (ext === ".jpeg") ext = ".jpg";
  const kind = kinds.find((k) => k.ext === ext && k.magic(bytes)) ?? kinds.find((k) => k.magic(bytes) && !["docx", "xlsx", "doc", "xls"].includes(k.ext.slice(1)));
  if (!kind) throw new UploadError("Upload a PDF, photo (JPG, PNG, WebP), Word or Excel file.");

  const rel = path.posix.join(folder.replace(/[^a-z0-9-]/gi, ""), String(new Date().getFullYear()), randomUUID() + kind.ext);
  const abs = resolveStored(rel);
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(abs), { recursive: true });
  await fs.writeFile(/*turbopackIgnore: true*/ abs, bytes, { flag: "wx" });
  const base = path.basename(file.name, path.extname(file.name)).replace(/[\/:*?"<>|\x00-\x1f]/g, "").trim().slice(0, 120) || "document";
  return {
    filePath: rel,
    fileName: base + kind.ext,
    mimeType: kind.mime,
    sizeBytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

/** Absolute path for a stored file, refusing anything outside the storage folder. */
export function resolveStored(rel: string) {
  const abs = path.resolve(/*turbopackIgnore: true*/ root, rel);
  if (!abs.startsWith(root + path.sep)) throw new Error("Bad file path");
  return abs;
}

export const readStored = (rel: string) => fs.readFile(/*turbopackIgnore: true*/ resolveStored(rel));

/** Remove a file saved moments ago when the database write after it failed. */
export async function discardStored(rel: string) {
  await fs.rm(/*turbopackIgnore: true*/ resolveStored(rel), { force: true });
}

/** Content-Disposition header that survives non-ASCII file names. */
export function contentDisposition(kind: "inline" | "attachment", name: string) {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
