import type { LeaveStatus } from "@/db/schema";

export const leaveKinds = [
  { id: "annual", label: "Annual leave" },
  { id: "sick", label: "Sick leave" },
  { id: "casual", label: "Casual leave" },
  { id: "maternity", label: "Maternity or paternity leave" },
  { id: "other", label: "Other" },
] as const;
export const leaveKindLabel = (k: string) => leaveKinds.find((x) => x.id === k)?.label ?? "Leave";

export const leaveStatusStyle: Record<LeaveStatus, { label: string; style: string }> = {
  pending: { label: "Waiting for approval", style: "bg-amber-50 text-amber-800 ring-amber-200" },
  approved: { label: "Approved", style: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  declined: { label: "Declined", style: "bg-red-50 text-red-700 ring-red-200" },
  cancelled: { label: "Cancelled", style: "bg-gray-50 text-gray-600 ring-gray-200" },
};

/** Monday to Friday between two dates, both included. Public holidays are not taken off. */
export function workingDays(from: string, to: string) {
  let n = 0;
  for (let d = new Date(from + "T00:00:00Z"); d <= new Date(to + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 1)) {
    const day = d.getUTCDay();
    if (day !== 0 && day !== 6) n++;
  }
  return n;
}

export function dateRange(from: string, to: string) {
  const f = (iso: string, year: boolean) =>
    new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  return from === to ? f(from, true) : `${f(from, from.slice(0, 4) !== to.slice(0, 4))} – ${f(to, true)}`;
}
