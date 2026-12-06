import crypto from "node:crypto";
import { runComplianceReminders, runRenewalReminders, runSiteJobs } from "@/lib/notify";

/**
 * Daily jobs (renewal and tax reminders, website checks). Called every hour by the Hub itself (see
 * src/instrumentation.ts); a server cron can call it too with
 * Authorization: Bearer $CRON_SECRET. Each reminder goes out once, so extra
 * calls are harmless.
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!secret || given.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return new Response("Not found", { status: 404 });
  }
  const reminders = await runRenewalReminders();
  const compliance = await runComplianceReminders();
  const sites = await runSiteJobs();
  return Response.json({ ok: true, reminders, compliance, sites }, { headers: { "Cache-Control": "no-store" } });
}
