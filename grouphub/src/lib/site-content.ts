import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";

/**
 * The website manager. Each company website keeps the parts the Hub may edit
 * (contact details, taglines, the notice banner and news) in one file,
 * `<site folder>/src/data/editable.json`, in the same GitHub repository as the
 * sites. Saving here commits that file through the GitHub API; Netlify sees the
 * commit and rebuilds the site, usually within two minutes. No server, no cost.
 *
 * Settings:
 *   GITHUB_TOKEN   fine-grained token with "Contents: read and write" on the repository only
 *   GITHUB_REPO    owner/name, e.g. bobychampion/Mr-jesse
 *   GITHUB_BRANCH  default main
 * For local development without GitHub, SITES_LOCAL_DIR points at the
 * repository folder (e.g. "..") and the files are read and written there.
 */

/** Company slug → the website's folder in the repository. */
export const SITE_FOLDERS: Record<string, string> = { farms: "xanthosfarms", energy: "xanthosenergy", acilles: "acilles" };

/** Sites whose pages show the notice banner and the News page (Acilles: after its redesign is finished). */
export const SITES_WITH_NEWS = new Set(["farms", "energy"]);

const phone = z.string().trim().min(7, "Enter each phone number in full, e.g. +234 703 554 5186").max(30).regex(/^\+?[\d\s()-]+$/, "Phone numbers may only have digits, spaces and +");

export const newsItemSchema = z.object({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  title: z.string().trim().min(3, "Give the news a title").max(150),
  body: z.string().trim().min(10, "Write a few lines of news").max(5000),
  image: z.string().optional(),
  imageAlt: z.string().max(200).optional(),
});
export type NewsItem = z.infer<typeof newsItemSchema>;

export const contentSchema = z
  .object({
    tagline: z.string().trim().min(3).max(120),
    strapline: z.string().trim().max(120),
    contact: z.object({
      address: z.string().trim().min(5, "Enter the address").max(200),
      addressShort: z.string().trim().min(3, "Enter the short address").max(100),
      phones: z.array(phone).min(1, "Enter at least one phone number").max(4),
      /** Digits only, with country code, e.g. 2347035545186. */
      whatsapp: z.string().regex(/^\d{10,15}$/, "Enter the WhatsApp number with the country code, e.g. 2347035545186"),
      email: z.string().trim().email("Enter a valid email address"),
      mapQuery: z.string().trim().min(3).max(200),
    }),
    banner: z.object({ show: z.boolean(), text: z.string().trim().max(200), link: z.string().trim().max(300) }),
    news: z.array(newsItemSchema).max(100),
  })
  .passthrough(); // keep any other keys the site adds later
export type SiteContent = z.infer<typeof contentSchema>;

const contentPath = (slug: string) => `${SITE_FOLDERS[slug]}/src/data/editable.json`;
const repo = () => process.env.GITHUB_REPO ?? "";
const branch = () => process.env.GITHUB_BRANCH || "main";
const localDir = () => process.env.SITES_LOCAL_DIR;

/** "github", "local" or null when the website manager is not set up. */
export function contentMode(): "github" | "local" | null {
  if (process.env.GITHUB_TOKEN && repo()) return "github";
  if (localDir()) return "local";
  return null;
}

async function gh(apiPath: string, init: RequestInit = {}) {
  const res = await fetch(`https://api.github.com${apiPath}`, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    headers: {
      authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "xanthos-group-hub",
      ...(init.body ? { "content-type": "application/json" } : {}),
    },
  });
  if (!res.ok) {
    const msg = ((await res.json().catch(() => ({}))) as { message?: string }).message ?? res.statusText;
    throw new SiteContentError(res.status === 409 ? "Someone else saved this website at the same moment. Open it again and redo your change." : `GitHub answered ${res.status}: ${msg}`);
  }
  return res.json();
}

export class SiteContentError extends Error {}

const local = (rel: string) => {
  const root = path.resolve(/*turbopackIgnore: true*/ localDir()!);
  const abs = path.resolve(/*turbopackIgnore: true*/ root, rel);
  if (!abs.startsWith(root + path.sep)) throw new Error("Bad path");
  return abs;
};

/** The site's editable content, and the version it was read at (to detect clashes). */
export async function readContent(slug: string): Promise<{ content: SiteContent; sha: string }> {
  if (!SITE_FOLDERS[slug]) throw new SiteContentError("This company has no website folder.");
  const mode = contentMode();
  if (!mode) throw new SiteContentError("The website manager is not set up yet (GITHUB_TOKEN and GITHUB_REPO).");
  let text: string, sha: string;
  if (mode === "github") {
    const r = (await gh(`/repos/${repo()}/contents/${contentPath(slug)}?ref=${encodeURIComponent(branch())}`)) as { content: string; sha: string };
    text = Buffer.from(r.content, "base64").toString("utf8");
    sha = r.sha;
  } else {
    text = await fs.readFile(/*turbopackIgnore: true*/ local(contentPath(slug)), "utf8");
    sha = "local";
  }
  const parsed = contentSchema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new SiteContentError(`The website's content file has a problem: ${parsed.error.issues[0].message}`);
  return { content: parsed.data, sha };
}

/** Save the content. Returns the commit's web address (GitHub) or null (local). */
export async function writeContent(slug: string, content: SiteContent, sha: string, message: string) {
  const text = JSON.stringify(contentSchema.parse(content), null, 2) + "\n";
  if (contentMode() === "local") {
    await fs.writeFile(/*turbopackIgnore: true*/ local(contentPath(slug)), text);
    return null;
  }
  const r = (await gh(`/repos/${repo()}/contents/${contentPath(slug)}`, {
    method: "PUT",
    body: JSON.stringify({ message, content: Buffer.from(text).toString("base64"), sha, branch: branch() }),
  })) as { commit: { html_url: string } };
  return r.commit.html_url;
}

/** Read, change and save in one go. */
export async function updateContent(slug: string, message: string, change: (c: SiteContent) => SiteContent) {
  const { content, sha } = await readContent(slug);
  return writeContent(slug, change(structuredClone(content)), sha, message);
}

export const MAX_NEWS_IMAGE_BYTES = 3 * 1024 * 1024;

/** Save a news photo into the site's public folder. Returns its address on the website, e.g. /uploads/news/2026-ab12cd.jpg. */
export async function uploadNewsImage(slug: string, file: File, title: string) {
  const bytes = Buffer.from(await file.arrayBuffer());
  const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes.subarray(0, 4).toString("latin1") === "\x89PNG";
  const isWebp = bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP";
  const ext = isJpg ? "jpg" : isPng ? "png" : isWebp ? "webp" : null;
  if (!ext) throw new SiteContentError("The photo must be a JPG, PNG or WebP picture.");
  if (bytes.length > MAX_NEWS_IMAGE_BYTES) throw new SiteContentError("The photo is larger than 3 MB. Use a smaller copy (phones can share a “medium” size).");
  const name = `${new Date().getFullYear()}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-|-$/g, "") || "news"}-${randomUUID().slice(0, 6)}.${ext}`;
  const rel = `${SITE_FOLDERS[slug]}/public/uploads/news/${name}`;
  if (contentMode() === "local") {
    await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(local(rel)), { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ local(rel), bytes);
  } else {
    await gh(`/repos/${repo()}/contents/${rel}`, {
      method: "PUT",
      body: JSON.stringify({ message: `${SITE_FOLDERS[slug]}: add news photo (from the Hub)`, content: bytes.toString("base64"), branch: branch() }),
    });
  }
  return `/uploads/news/${name}`;
}

export type Change = { message: string; at: string; url: string };

/** The last few saves to this website's content (GitHub only). */
export async function recentChanges(slug: string): Promise<Change[]> {
  if (contentMode() !== "github") return [];
  const r = (await gh(`/repos/${repo()}/commits?path=${encodeURIComponent(contentPath(slug))}&sha=${encodeURIComponent(branch())}&per_page=6`)) as {
    html_url: string;
    commit: { message: string; author: { date: string } };
  }[];
  return r.map((c) => ({ message: c.commit.message.split("\n")[0], at: c.commit.author.date, url: c.html_url }));
}

export const newNewsId = () => randomUUID().slice(0, 8);
