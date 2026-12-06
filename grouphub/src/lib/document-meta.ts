/** Document categories, labels and expiry status. Safe to use in client components. */
import type { DocumentCategory } from "@/db/schema";

export const categories: { id: DocumentCategory; label: string; issuer: string }[] = [
  { id: "cac", label: "CAC", issuer: "Corporate Affairs Commission" },
  { id: "tax", label: "Tax (NRS)", issuer: "Nigeria Revenue Service" },
  { id: "pencom", label: "PenCom", issuer: "National Pension Commission" },
  { id: "nsitf", label: "NSITF", issuer: "Nigeria Social Insurance Trust Fund" },
  { id: "itf", label: "ITF", issuer: "Industrial Training Fund" },
  { id: "bpp", label: "BPP", issuer: "Bureau of Public Procurement" },
  { id: "professional", label: "COREN & professional", issuer: "" },
  { id: "hse", label: "HSE", issuer: "" },
  { id: "contract", label: "Contracts", issuer: "" },
  { id: "bank", label: "Bank references", issuer: "" },
  { id: "insurance", label: "Insurance", issuer: "" },
  { id: "other", label: "Other", issuer: "" },
];
export const categoryLabel = (id: DocumentCategory) => categories.find((c) => c.id === id)?.label ?? id;

/** Today's date in Lagos as YYYY-MM-DD. */
export const todayLagos = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

export type ExpiryKind = "none" | "expired" | "soon" | "upcoming" | "valid";
export type Expiry = { kind: ExpiryKind; days: number | null; label: string };

/** Reminder points from PLAN §3.4: 60, 30 and 7 days before expiry, and on the day. */
export const REMINDER_DAYS = [60, 30, 7, 0];

export function expiry(expiresOn: string | null, today = todayLagos()): Expiry {
  if (!expiresOn) return { kind: "none", days: null, label: "Does not expire" };
  const days = dayNumber(expiresOn) - dayNumber(today);
  if (days < 0) return { kind: "expired", days, label: `Expired ${-days} day${days === -1 ? "" : "s"} ago` };
  if (days === 0) return { kind: "soon", days, label: "Expires today" };
  if (days <= 30) return { kind: "soon", days, label: `Expires in ${days} day${days === 1 ? "" : "s"}` };
  if (days <= 60) return { kind: "upcoming", days, label: `Expires in ${days} days` };
  return { kind: "valid", days, label: `Valid until ${formatDate(expiresOn)}` };
}

export const expiryStyle: Record<ExpiryKind, string> = {
  expired: "bg-red-50 text-red-700 ring-red-200",
  soon: "bg-amber-50 text-amber-800 ring-amber-200",
  upcoming: "bg-yellow-50 text-yellow-800 ring-yellow-200",
  valid: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  none: "bg-gray-50 text-gray-600 ring-gray-200",
};

export function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
}

export function formatBytes(n: number) {
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}
