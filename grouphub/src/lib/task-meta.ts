import type { TaskStatus } from "@/db/schema";

export const taskStatuses: { id: TaskStatus; label: string; style: string }[] = [
  { id: "todo", label: "To do", style: "bg-gray-50 text-gray-700 ring-gray-200" },
  { id: "doing", label: "In progress", style: "bg-blue-50 text-blue-700 ring-blue-200" },
  { id: "done", label: "Done", style: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
];
export const taskStatusOf = (id: TaskStatus) => taskStatuses.find((s) => s.id === id)!;

const dayNumber = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;
export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

/** "Due today", "2 days late", "Due Fri 12 Dec". */
export function dueLabel(dueOn: string | null, today: string, done = false): { label: string; tone: string } | null {
  if (!dueOn) return null;
  const d = daysBetween(today, dueOn);
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(dueOn + "T00:00:00Z"));
  if (done) return { label: `Due ${date}`, tone: "text-muted" };
  if (d < 0) return { label: `${-d} day${d === -1 ? "" : "s"} late`, tone: "text-red-700" };
  if (d === 0) return { label: "Due today", tone: "text-amber-700" };
  if (d === 1) return { label: "Due tomorrow", tone: "text-amber-700" };
  return { label: `Due ${date}`, tone: d <= 7 ? "text-ink" : "text-muted" };
}
