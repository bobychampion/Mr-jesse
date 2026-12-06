/**
 * Netlify scheduled function: the Hub's daily job, at 07:00 Lagos time.
 * It checks the websites one at a time, then sends the daily digest email.
 * Needs CRON_SECRET set in the Netlify environment (any long random string).
 */
export default async function daily() {
  const base = process.env.URL; // the site's main address, set by Netlify
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("[hub] daily job: URL or CRON_SECRET is not set");
    return;
  }
  const call = async (part: string) => {
    const res = await fetch(`${base}/api/cron/daily?part=${part}`, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
    if (!res.ok) throw new Error(`${part} answered ${res.status}`);
    return (await res.json()) as { remaining?: number };
  };
  try {
    // At most 10 sites a day; any left over are checked tomorrow (or with "Check now").
    for (let i = 0; i < 10; i++) {
      const r = await call("sites");
      if (!r.remaining) break;
    }
  } catch (e) {
    console.error("[hub] website checks failed:", e instanceof Error ? e.message : e);
  }
  try {
    console.log("[hub] daily digest:", JSON.stringify(await call("digest")));
  } catch (e) {
    console.error("[hub] daily digest failed:", e instanceof Error ? e.message : e);
  }
}

// 06:00 UTC is 07:00 in Lagos.
export const config = { schedule: "0 6 * * *" };
