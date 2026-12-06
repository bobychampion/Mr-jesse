import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { calendarItems, kindStyle, type CalendarItem } from "@/lib/calendar";
import { todayLagos } from "@/lib/document-meta";
import { CompanyBadge } from "@/components/company-badge";

export const metadata: Metadata = { title: "Calendar" };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(s + "T00:00:00Z");
const addDays = (s: string, n: number) => {
  const d = utc(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(utc(s));

/** Items showing on a day: one-day items on their date, longer ones on every day they cover. */
const onDay = (items: CalendarItem[], day: string) => items.filter((i) => (i.endDate ? i.date <= day && i.endDate >= day : i.date === day));

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const today = todayLagos();
  const month = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : today.slice(0, 7);
  const first = `${month}-01`;
  const last = addDays(iso(new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 1))), -1);
  // The grid runs Monday to Sunday, from the week of the 1st to the week of the last day.
  const gridStart = addDays(first, -((utc(first).getUTCDay() + 6) % 7));
  const gridEnd = addDays(last, 6 - ((utc(last).getUTCDay() + 6) % 7));
  const items = await calendarItems(viewer, gridStart, gridEnd);
  const prev = addDays(first, -1).slice(0, 7);
  const next = addDays(last, 1).slice(0, 7);
  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);
  const showCompany = viewer.scope.length > 1;
  const agenda = days.filter((d) => d >= first && d <= last && onDay(items, d).length > 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="mt-1 text-muted">Meetings, plus every deadline from the Hub: tasks, tax dates, renewals, leave and contracts.</p>
        </div>
        <Link href={`/calendar/new${month !== today.slice(0, 7) ? `?date=${first}` : ""}`} className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add meeting or event
        </Link>
      </div>
      {sp.added && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Added to the calendar.</p>}

      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/calendar?m=${prev}`} className="btn-ghost px-2.5" aria-label="Previous month">
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <h2 className="min-w-40 text-center text-lg font-semibold">{fmt(first, { month: "long", year: "numeric" })}</h2>
        <Link href={`/calendar?m=${next}`} className="btn-ghost px-2.5" aria-label="Next month">
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        {month !== today.slice(0, 7) && (
          <Link href="/calendar" className="text-sm font-medium text-muted hover:text-ink">
            This month
          </Link>
        )}
        <ul className="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {Object.entries(kindStyle).map(([k, s]) => (
            <li key={k} className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${s.dot}`} aria-hidden="true" /> {s.label}
            </li>
          ))}
        </ul>
      </div>

      {/* Month grid (larger screens) */}
      <div className="panel hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-line bg-canvas text-xs font-semibold text-muted">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div key={d} className="px-2 py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const list = onDay(items, d);
            const out = d < first || d > last;
            return (
              <div key={d} className={`min-h-28 border-r border-b border-line p-1.5 text-xs [&:nth-child(7n)]:border-r-0 ${out ? "bg-gray-50/70" : ""}`}>
                <p className={`mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full font-semibold ${d === today ? "bg-ink text-white" : out ? "text-gray-400" : ""}`}>{+d.slice(8)}</p>
                <ul className="space-y-1">
                  {list.slice(0, 4).map((i) => (
                    <li key={i.key}>
                      <Link href={i.href} title={i.title} className="flex items-center gap-1 truncate rounded px-1 py-0.5 hover:bg-canvas">
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${kindStyle[i.kind].dot}`} aria-hidden="true" />
                        <span className="truncate">
                          {i.time && <span className="text-muted">{i.time} </span>}
                          {i.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                  {list.length > 4 && <li className="px-1 text-muted">+{list.length - 4} more</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day-by-day list (phones, and a summary on larger screens) */}
      <section aria-label="This month, day by day" className="space-y-3 md:hidden">
        {agenda.length === 0 ? (
          <div className="panel flex flex-col items-center px-6 py-12 text-center">
            <CalendarDays className="h-8 w-8 text-muted" aria-hidden="true" />
            <p className="mt-3 text-sm text-muted">Nothing this month.</p>
          </div>
        ) : (
          agenda.map((d) => (
            <div key={d} className="panel p-4">
              <p className={`text-sm font-semibold ${d === today ? "text-blue-700" : ""}`}>{d === today ? "Today" : fmt(d, { weekday: "long", day: "numeric", month: "long" })}</p>
              <ul className="mt-2 space-y-2">
                {onDay(items, d).map((i) => (
                  <li key={i.key}>
                    <Link href={i.href} className="flex items-center gap-2 text-sm">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${kindStyle[i.kind].dot}`} aria-hidden="true" />
                      {showCompany && <CompanyBadge company={i.company} size={18} />}
                      <span className="min-w-0 flex-1 truncate">
                        {i.time && <span className="text-muted">{i.time} </span>}
                        {i.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
