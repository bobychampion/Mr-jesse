/** Enquiry statuses and small helpers. Safe in client components. */
import type { EnquiryStatus } from "@/db/schema";

export const statuses: { id: EnquiryStatus; label: string; style: string }[] = [
  { id: "new", label: "New", style: "bg-blue-50 text-blue-700 ring-blue-200" },
  { id: "contacted", label: "Contacted", style: "bg-violet-50 text-violet-700 ring-violet-200" },
  { id: "quoted", label: "Quoted", style: "bg-amber-50 text-amber-800 ring-amber-200" },
  { id: "won", label: "Won", style: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  { id: "lost", label: "Lost", style: "bg-gray-100 text-gray-600 ring-gray-200" },
  { id: "spam", label: "Spam", style: "bg-red-50 text-red-700 ring-red-200" },
];
export const statusOf = (id: EnquiryStatus) => statuses.find((s) => s.id === id)!;

/** Inbox tabs. "Open" is everything still being worked on. */
export const tabs: { id: string; label: string; match: EnquiryStatus[] }[] = [
  { id: "open", label: "Open", match: ["new", "contacted", "quoted"] },
  { id: "new", label: "New", match: ["new"] },
  { id: "won", label: "Won", match: ["won"] },
  { id: "lost", label: "Lost", match: ["lost"] },
  { id: "spam", label: "Spam", match: ["spam"] },
];

/** "08031234567" or "+234 803 123 4567" → "2348031234567" for wa.me links. */
export function whatsappNumber(phone: string | null) {
  if (!phone) return null;
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 11) d = "234" + d.slice(1);
  return d.length >= 10 && d.length <= 15 ? d : null;
}

export function timeAgo(d: Date, now = Date.now()) {
  const m = Math.round((now - d.getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const days = Math.round(h / 24);
  if (days < 14) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }).format(d);
}
