import "server-only";
import tls from "node:tls";
import dns from "node:dns/promises";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { company, site, type Role, type SiteCheck, type SiteRow } from "@/db/schema";
import { DEFAULT_HOSTING, DEFAULT_SITES } from "./site-meta";
import { roleIn, type Viewer } from "./viewer";

/** Owners and admins look after websites and hosting bills. */
export const canManageSites = (role: Role | null) => role === "owner" || role === "admin";
export const siteCompanies = (viewer: Viewer) => viewer.scope.filter((c) => canManageSites(roleIn(viewer, c.id)));

/** Loads the three company domains into an empty table, once. Removed ones stay removed. */
export async function ensureSites() {
  const [any] = await db.select({ id: site.id }).from(site).limit(1);
  if (any) return;
  const cos = await db.select({ id: company.id, slug: company.slug }).from(company);
  const rows = DEFAULT_SITES.flatMap((d) => {
    const co = cos.find((c) => c.slug === d.companySlug);
    return co ? [{ companyId: co.id, domain: d.domain, ...DEFAULT_HOSTING }] : [];
  });
  if (rows.length) await db.insert(site).values(rows).onConflictDoNothing();
}

const companyCols = { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour };

export async function listSites(viewer: Viewer, opts: { companyIds?: string[] } = {}) {
  const ids = opts.companyIds ?? siteCompanies(viewer).map((c) => c.id);
  if (!ids.length) return [];
  await ensureSites();
  return db.select({ s: site, company: companyCols }).from(site).innerJoin(company, eq(site.companyId, company.id)).where(inArray(site.companyId, ids)).orderBy(asc(company.name), asc(site.domain));
}
export type SiteListRow = Awaited<ReturnType<typeof listSites>>[number];

export async function loadSite(viewer: Viewer, id: string) {
  const [row] = await db.select({ s: site, company: companyCols }).from(site).innerJoin(company, eq(site.companyId, company.id)).where(eq(site.id, id));
  return row && canManageSites(roleIn(viewer, row.s.companyId)) ? row : null;
}

/* ------------------------------------------------------------------ */
/* The checks. Everything here reads public information only.          */
/* ------------------------------------------------------------------ */

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const errText = (e: unknown) => {
  const code = (e as { code?: string; cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code;
  const known: Record<string, string> = {
    ENOTFOUND: "domain name not found",
    ECONNREFUSED: "server refused the connection",
    ECONNRESET: "connection dropped",
    ETIMEDOUT: "timed out",
    UND_ERR_CONNECT_TIMEOUT: "timed out",
    CERT_HAS_EXPIRED: "certificate has expired",
    ERR_TLS_CERT_ALTNAME_INVALID: "certificate is for a different name",
    DEPTH_ZERO_SELF_SIGNED_CERT: "self-signed certificate",
  };
  if (code && known[code]) return known[code];
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return "timed out";
  return e instanceof Error ? e.message.slice(0, 120) : "unknown error";
};

async function checkWeb(domain: string): Promise<SiteCheck["web"]> {
  const once = async () => {
    const started = Date.now();
    const res = await fetch(`https://${domain}/`, { redirect: "follow", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "GroupHub-SiteCheck/1.0" }, cache: "no-store" });
    await res.body?.cancel().catch(() => {});
    return { ok: res.status < 400, status: res.status, ms: Date.now() - started, finalUrl: res.url };
  };
  try {
    const r = await once();
    if (r.ok) return r;
    return await once(); // One retry before calling it down.
  } catch {
    try {
      return await once();
    } catch (e) {
      return { ok: false, error: errText(e) };
    }
  }
}

function checkSsl(domain: string): Promise<SiteCheck["ssl"]> {
  return new Promise((resolve) => {
    const socket = tls.connect({ host: domain, port: 443, servername: domain, rejectUnauthorized: false, timeout: 10_000 });
    const done = (r: SiteCheck["ssl"]) => {
      socket.destroy();
      resolve(r);
    };
    socket.once("secureConnect", () => {
      const cert = socket.getPeerCertificate();
      if (!cert?.valid_to) return done({ ok: false, error: "no certificate" });
      const validTo = isoDay(new Date(cert.valid_to));
      const issuer = [cert.issuer?.O, cert.issuer?.CN].find((x) => typeof x === "string") as string | undefined;
      const authErr = socket.authorizationError as unknown as Error | string | null;
      if (!socket.authorized) return done({ ok: false, validTo, issuer, error: errText({ code: typeof authErr === "string" ? authErr : authErr?.message }) });
      done({ ok: true, validTo, issuer });
    });
    socket.once("timeout", () => done({ ok: false, error: "timed out" }));
    socket.once("error", (e) => done({ ok: false, error: errText(e) }));
  });
}

/**
 * The system's DNS servers, unless they don't answer direct record lookups (some
 * PCs and VPNs point at 127.0.0.1); then public ones. SITE_DNS_SERVERS overrides.
 */
let resolverPromise: Promise<dns.Resolver> | null = null;
function resolver() {
  return (resolverPromise ??= (async () => {
    const r = new dns.Resolver({ timeout: 5000, tries: 2 });
    const fixed = process.env.SITE_DNS_SERVERS?.split(",").map((s) => s.trim()).filter(Boolean);
    if (fixed?.length) {
      r.setServers(fixed);
      return r;
    }
    try {
      await r.resolveNs("org");
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === "ECONNREFUSED" || code === "ETIMEOUT" || code === "ESERVFAIL") r.setServers(["1.1.1.1", "8.8.8.8"]);
    }
    return r;
  })().catch((e) => {
    resolverPromise = null;
    throw e;
  }));
}

async function checkDns(domain: string): Promise<SiteCheck["dns"]> {
  const r = await resolver();
  const txt = async (name: string) => (await r.resolveTxt(name).catch(() => [] as string[][])).map((parts) => parts.join(""));
  try {
    const [a, mx, root, dmarc, dkim] = await Promise.all([
      r.resolve4(domain).catch(() => [] as string[]),
      r.resolveMx(domain).catch(() => [] as { exchange: string; priority: number }[]),
      txt(domain),
      txt(`_dmarc.${domain}`),
      // cPanel signs mail with the "default" DKIM selector.
      txt(`default._domainkey.${domain}`),
    ]);
    if (!a.length && !mx.length && !root.length) return { error: "no DNS records found" };
    return {
      a,
      mx: mx.sort((x, y) => x.priority - y.priority).map((m) => m.exchange),
      spf: root.some((t) => /^v=spf1\b/i.test(t)),
      dmarc: dmarc.some((t) => /^v=DMARC1\b/i.test(t)),
      dkim: dkim.some((t) => /\bp=[A-Za-z0-9+/]/.test(t)),
    };
  } catch (e) {
    return { error: errText(e) };
  }
}

/* RDAP: the registries' official lookup service. Which server answers for .com, .org… comes from IANA. */
const g = globalThis as unknown as { __hubRdap?: { at: number; map: Map<string, string> } };
async function rdapServer(tld: string) {
  if (!g.__hubRdap || Date.now() - g.__hubRdap.at > 7 * 86_400_000) {
    const res = await fetch("https://data.iana.org/rdap/dns.json", { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`IANA answered ${res.status}`);
    const data = (await res.json()) as { services: [string[], string[]][] };
    const map = new Map<string, string>();
    for (const [tlds, urls] of data.services) for (const t of tlds) map.set(t.toLowerCase(), urls.find((u) => u.startsWith("https://")) ?? urls[0]);
    g.__hubRdap = { at: Date.now(), map };
  }
  return g.__hubRdap.map.get(tld);
}

async function checkRegistry(domain: string): Promise<NonNullable<SiteCheck["registry"]>> {
  const at = new Date().toISOString();
  try {
    const base = await rdapServer(domain.split(".").pop()!);
    if (!base) return { at, error: "this kind of domain has no public registry lookup" };
    const res = await fetch(`${base.replace(/\/?$/, "/")}domain/${domain}`, { signal: AbortSignal.timeout(10_000), headers: { accept: "application/rdap+json" } });
    if (!res.ok) return { at, error: `registry answered ${res.status}` };
    const data = (await res.json()) as { events?: { eventAction: string; eventDate: string }[]; entities?: { roles?: string[]; vcardArray?: [string, [string, unknown, string, string][]] }[] };
    const exp = data.events?.find((e) => e.eventAction === "expiration")?.eventDate;
    const reg = data.entities?.find((e) => e.roles?.includes("registrar"))?.vcardArray?.[1]?.find((v) => v[0] === "fn")?.[3];
    return { at, expiresOn: exp ? isoDay(new Date(exp)) : undefined, registrar: reg };
  } catch (e) {
    return { at, error: errText(e) };
  }
}

/** Check one site now and save the result. The registry is asked at most once a day. */
export async function checkSite(row: SiteRow): Promise<SiteRow> {
  const prev = row.check?.registry;
  const registryDue = !prev || !!prev.error || Date.now() - Date.parse(prev.at) > 20 * 3_600_000;
  const [web, ssl, dnsResult, registry] = await Promise.all([checkWeb(row.domain), checkSsl(row.domain), checkDns(row.domain), registryDue ? checkRegistry(row.domain) : Promise.resolve(prev)]);
  // Keep yesterday's registry date if today's lookup failed.
  const reg = registry?.error && prev?.expiresOn ? { ...prev, error: registry.error } : registry;
  const check: SiteCheck = { web, ssl, dns: dnsResult, registry: reg };
  const now = new Date();
  const downSince = web.ok ? null : (row.downSince ?? now);
  const [saved] = await db
    .update(site)
    .set({ check, checkedAt: now, downSince })
    .where(eq(site.id, row.id))
    .returning();
  return saved;
}

/**
 * Sites not checked in the last `maxAgeMin` minutes, checked a few at a time.
 * `limit` caps how many are checked in this call (the daily job does one per
 * call to stay inside the host's time limit); `remaining` says how many are left.
 */
export async function checkStaleSites(maxAgeMin = 50, ids?: string[], limit = Infinity) {
  await ensureSites();
  const rows = await db.select().from(site).where(ids ? inArray(site.id, ids) : undefined);
  const stale = rows.filter((r) => !r.checkedAt || Date.now() - r.checkedAt.getTime() > maxAgeMin * 60_000);
  const now = stale.slice(0, limit);
  const checked: { before: SiteRow; after: SiteRow }[] = [];
  for (let i = 0; i < now.length; i += 4) {
    checked.push(...(await Promise.all(now.slice(i, i + 4).map(async (before) => ({ before, after: await checkSite(before) })))));
  }
  return { checked, remaining: stale.length - now.length };
}
