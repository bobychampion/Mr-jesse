import crypto from "node:crypto";
import { runDailyDigest } from "@/lib/digest";
import { checkStaleSites } from "@/lib/sites";

/**
 * The daily job, in small parts so each call stays well inside a serverless
 * time limit:
 *   POST ?part=sites   checks one website not checked in 12 hours; answers { remaining }
 *   POST ?part=digest  sends the daily digest of deadlines
 * Called each morning by the Netlify scheduled function (netlify/functions/daily.mts),
 * or any cron, with Authorization: Bearer $CRON_SECRET. Each digest step goes
 * out once, so extra calls are harmless.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || given.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return new Response("Not found", { status: 404 });
  }
  const part = new URL(req.url).searchParams.get("part");
  const json = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "no-store" } });
  if (part === "sites") {
    const { checked, remaining } = await checkStaleSites(12 * 60, undefined, 1);
    return json({ ok: true, checked: checked.length, remaining });
  }
  if (part === "digest") return json({ ok: true, digest: await runDailyDigest() });
  return new Response("Say which part: ?part=sites or ?part=digest", { status: 400 });
}
