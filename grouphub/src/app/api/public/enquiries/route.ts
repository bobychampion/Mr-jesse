import { and, count, eq, gt, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { activity, company, enquiry } from "@/db/schema";

/**
 * Public endpoint the company websites' contact forms post to.
 * Only the companies' own websites (plus ENQUIRY_EXTRA_ORIGINS in development)
 * may call it, and each website may only file enquiries for its own company.
 */

const body = z.object({
  site: z.string().max(20),
  type: z.string().regex(/^[a-z0-9-]{1,40}$/),
  typeLabel: z.string().trim().min(1).max(100),
  name: z.string().trim().min(2, "Please enter your name.").max(120),
  organisation: z.string().trim().max(200).optional().default(""),
  email: z.email("Please enter a valid email address.").max(200),
  phone: z.string().trim().max(40).optional().default(""),
  message: z.string().trim().min(5, "Please write a short message.").max(5000),
  page: z.string().max(500).optional().default(""),
  botcheck: z.unknown().optional(),
  /** When the visitor opened the page (ms since epoch); bots submit instantly. */
  startedAt: z.number().optional(),
});

const host = (u: string) => {
  try {
    return new URL(u).host.replace(/^www\./, "");
  } catch {
    return null;
  }
};

/** Map of allowed origin → company slug it may post for ("*" = any, development only). */
async function allowedOrigins() {
  const rows = await db.select({ slug: company.slug, url: company.websiteUrl }).from(company).where(isNotNull(company.websiteUrl));
  const map = new Map<string, string>();
  for (const r of rows) {
    const h = host(r.url!);
    if (h) for (const o of [`https://${h}`, `https://www.${h}`]) map.set(o, r.slug);
  }
  for (const o of (process.env.ENQUIRY_EXTRA_ORIGINS ?? "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean)) map.set(o, "*");
  return map;
}

function cors(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

const json = (data: object, status: number, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { ...headers, "Cache-Control": "no-store" } });

export async function OPTIONS(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  if (!(await allowedOrigins()).has(origin)) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: cors(origin) });
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const origins = await allowedOrigins();
  const allowedFor = origins.get(origin);
  if (!allowedFor) return json({ ok: false, error: "Not allowed." }, 403);
  const headers = cors(origin);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  // At most 5 enquiries per connection per 10 minutes. Counted in the database,
  // so it holds across the host's many short-lived server instances.
  const [{ n: recent }] = await db
    .select({ n: count() })
    .from(enquiry)
    .where(and(eq(enquiry.ip, ip), gt(enquiry.createdAt, new Date(Date.now() - 10 * 60_000))));
  if (recent >= 5) {
    return json({ ok: false, error: "Too many messages from your connection. Please try again later or email us." }, 429, headers);
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ ok: false, error: "Bad request." }, 400, headers);
  }
  const parsed = body.safeParse(raw);
  if (!parsed.success) return json({ ok: false, error: parsed.error.issues[0].message }, 400, headers);
  const d = parsed.data;

  // Bots: pretend it worked so they learn nothing, but keep nothing.
  if (d.botcheck || (d.startedAt && Date.now() - d.startedAt < 3000)) return json({ ok: true }, 200, headers);

  if (allowedFor !== "*" && allowedFor !== d.site) return json({ ok: false, error: "Not allowed." }, 403, headers);
  const [co] = await db.select({ id: company.id }).from(company).where(eq(company.slug, d.site));
  if (!co) return json({ ok: false, error: "Unknown website." }, 400, headers);

  // Messages stuffed with links are almost always spam; keep them, but out of the inbox.
  const links = (d.message.match(/https?:\/\/|www\./gi) ?? []).length;
  const [row] = await db
    .insert(enquiry)
    .values({
      companyId: co.id,
      type: d.type,
      typeLabel: d.typeLabel,
      name: d.name,
      organisation: d.organisation || null,
      email: d.email.toLowerCase(),
      phone: d.phone || null,
      message: d.message,
      sourceUrl: d.page || null,
      status: links > 2 ? "spam" : "new",
      ip,
      userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    })
    .returning({ id: enquiry.id });
  await db.insert(activity).values({ companyId: co.id, action: "enquiry.received", target: d.name, meta: { enquiryId: row.id } });
  return json({ ok: true }, 201, headers);
}

