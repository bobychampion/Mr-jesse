/** Client-safe labels for the staff directory. */

export const fileKinds = [
  { id: "cv", label: "CV" },
  { id: "id", label: "ID card or passport" },
  { id: "certificate", label: "Certificate" },
  { id: "other", label: "Other" },
] as const;
export const fileKindLabel = (k: string) => fileKinds.find((f) => f.id === k)?.label ?? "File";

export const roleLabels: Record<string, { label: string; text: string }> = {
  staff: { label: "Staff", text: "Their own mail, messages, shared documents and enquiries handed to them." },
  accountant: { label: "Accountant", text: "Also documents and the tax and compliance calendar." },
  admin: { label: "Company admin", text: "Everything in this company, including staff records and mailboxes." },
  owner: { label: "Owner", text: "Everything in every company." },
};

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-03-14" → "14 Mar 2026" (or "14 Mar" without the year). */
export function shortDate(iso: string | null, withYear = true) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${months[m - 1]}${withYear ? ` ${y}` : ""}`;
}

/** Whole years from start to today (both ISO dates). */
export function yearsBetween(from: string, to: string) {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return ty - fy - (tm < fm || (tm === fm && td < fd) ? 1 : 0);
}

/**
 * Days from today until the next time this day and month comes round (0 = today).
 * 29 February counts as 28 February in other years.
 */
export function daysToNext(iso: string, today: string) {
  const [, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  const t = Date.UTC(ty, tm - 1, td);
  const on = (y: number) => {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    return Date.UTC(y, m - 1, m === 2 && d === 29 && !leap ? 28 : d);
  };
  const next = on(ty) >= t ? on(ty) : on(ty + 1);
  return Math.round((next - t) / 86_400_000);
}
