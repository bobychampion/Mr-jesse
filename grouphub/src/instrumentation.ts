/**
 * Starts the Hub's hourly tick when the server starts. The work itself runs in
 * the /api/cron/daily route, so it uses the same code and checks as everything else.
 * Set HUB_SCHEDULER=off to turn it off (e.g. when a system cron calls the route instead).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.HUB_SCHEDULER === "off") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const g = globalThis as unknown as { __hubTick?: NodeJS.Timeout };
  if (g.__hubTick) return;

  // Without a configured secret, a random one for this process keeps the route closed to everyone else.
  process.env.CRON_SECRET ||= Array.from(globalThis.crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join("");
  const port = process.env.PORT || "3000";

  const tick = async () => {
    // Reminders go out in working hours, Lagos time.
    const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Africa/Lagos" }).format(new Date()));
    if (hour < 7 || hour > 19) return;
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/cron/daily`, { method: "POST", headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
      if (!res.ok) console.error(`[hub] hourly jobs answered ${res.status}`);
    } catch (e) {
      console.error("[hub] hourly jobs failed:", e instanceof Error ? e.message : e);
    }
  };
  setTimeout(tick, 60_000).unref();
  g.__hubTick = setInterval(tick, 60 * 60_000);
  g.__hubTick.unref();
}
