/** Websites and domains: labels and status. Safe to use in client components. */
import type { SiteCheck } from "@/db/schema";
import { expiry, formatDate, todayLagos, type Expiry } from "./document-meta";

/** Starting list, loaded once into an empty table (domains confirmed 2026-12-05). */
export const DEFAULT_SITES: { companySlug: string; domain: string }[] = [
  { companySlug: "farms", domain: "xanthosfarms.com" },
  { companySlug: "energy", domain: "xanthosenergy.org" },
  { companySlug: "acilles", domain: "acilles.org" },
];
export const DEFAULT_HOSTING = { registrar: "Namecheap", hostingProvider: "Namecheap cPanel hosting", hostingServer: "server265.web-hosting.com" };

/** The padlock is renewed automatically by cPanel (AutoSSL): only warn when that seems to have failed. */
export const SSL_WARN_DAYS = 7;

/** "https://www.Example.com/path" → "example.com". Returns null when it isn't a domain name. */
export function cleanDomain(input: string) {
  const d = input
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/:\d+$/, "")
    .replace(/^www\./, "")
    .replace(/\.$/, "");
  return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d) ? d : null;
}

/** The domain expiry date to go by: the registry's when it answered, else the one typed in. */
export const domainExpiry = (s: { domainExpiresOn: string | null; check: SiteCheck | null }) => s.check?.registry?.expiresOn ?? s.domainExpiresOn;

export type Light = "good" | "warn" | "bad" | "unknown";
export const lightStyle: Record<Light, string> = {
  good: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warn: "bg-amber-50 text-amber-800 ring-amber-200",
  bad: "bg-red-50 text-red-700 ring-red-200",
  unknown: "bg-gray-50 text-gray-600 ring-gray-200",
};
const fromExpiry = (e: Expiry): Light => (e.kind === "expired" ? "bad" : e.kind === "soon" ? "warn" : e.kind === "none" ? "unknown" : e.kind === "upcoming" ? "warn" : "good");

type SiteLike = { domainExpiresOn: string | null; hostingRenewsOn: string | null; check: SiteCheck | null; checkedAt: Date | null };

/** One line per thing on a site's card: what it is, a traffic light and a short label. */
export function siteStatus(s: SiteLike, today = todayLagos()) {
  const c = s.check;
  const web: { light: Light; label: string; detail?: string } = !c
    ? { light: "unknown", label: "Not checked yet" }
    : c.web.ok
      ? { light: "good", label: "Up", detail: c.web.ms !== undefined ? `answered in ${(c.web.ms / 1000).toFixed(1)}s` : undefined }
      : { light: "bad", label: "Not answering", detail: c.web.error ?? (c.web.status ? `error ${c.web.status}` : undefined) };

  const sslDays = c?.ssl.validTo ? expiry(c.ssl.validTo, today).days : null;
  const ssl: { light: Light; label: string; detail?: string } = !c
    ? { light: "unknown", label: "Not checked yet" }
    : !c.ssl.ok
      ? { light: "bad", label: "Problem", detail: c.ssl.error }
      : sslDays !== null && sslDays <= SSL_WARN_DAYS
        ? { light: "warn", label: `Ends in ${sslDays} day${sslDays === 1 ? "" : "s"}`, detail: "Automatic renewal may have failed" }
        : { light: "good", label: "Secure", detail: c.ssl.validTo ? `renews itself before ${formatDate(c.ssl.validTo)}` : undefined };

  const dExp = domainExpiry(s);
  const de = expiry(dExp, today);
  const domain: { light: Light; label: string; detail?: string } = dExp
    ? { light: fromExpiry(de), label: de.kind === "valid" ? `Renews ${formatDate(dExp)}` : de.label, detail: c?.registry?.expiresOn ? "date from the registry" : "date typed in" }
    : { light: "unknown", label: "Renewal date unknown", detail: c?.registry?.error ? "the registry didn’t answer" : undefined };

  const he = expiry(s.hostingRenewsOn, today);
  const hosting: { light: Light; label: string; detail?: string } = s.hostingRenewsOn
    ? { light: fromExpiry(he), label: he.kind === "valid" ? `Renews ${formatDate(s.hostingRenewsOn)}` : he.label }
    : { light: "unknown", label: "Add the renewal date" };

  const d = c?.dns;
  const emailOk = d && !d.error ? [!!d.mx?.length, !!d.spf, !!d.dkim, !!d.dmarc] : null;
  const email: { light: Light; label: string; detail?: string } = !emailOk
    ? { light: "unknown", label: d?.error ? "Couldn’t read DNS" : "Not checked yet" }
    : emailOk.every(Boolean)
      ? { light: "good", label: "Set up correctly", detail: "MX, SPF, DKIM and DMARC found" }
      : !emailOk[0]
        ? { light: "bad", label: "No mail server (MX) record" }
        : {
            light: "warn",
            label: `Missing ${["SPF", "DKIM", "DMARC"].filter((_, i) => !emailOk[i + 1]).join(", ")}`,
            detail: "Mail may land in spam",
          };

  const lights = [web.light, ssl.light, domain.light, hosting.light, email.light];
  const overall: Light = lights.includes("bad") ? "bad" : lights.includes("warn") ? "warn" : web.light === "unknown" ? "unknown" : "good";
  return { web, ssl, domain, hosting, email, overall, domainDays: de.days, hostingDays: he.days };
}
