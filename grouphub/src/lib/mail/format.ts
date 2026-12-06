/** Client-safe display helpers for mail. */
const tz = "Africa/Lagos";
const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);

/** "14:05" today, "5 Dec" this year, "5 Dec 2025" before. */
export function listDate(d: Date | null) {
  if (!d) return "";
  const now = new Date();
  if (day(d) === day(now)) return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);
  const sameYear = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: tz }).format(d) === new Intl.DateTimeFormat("en", { year: "numeric", timeZone: tz }).format(now);
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: tz }).format(d);
}

export const fullDate = (d: Date | null) =>
  d ? new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d) : "";
