/** Tax and compliance calendar: defaults, period maths and labels. Safe in client components. */
import type { Frequency } from "@/db/schema";

export type TemplateDefaults = {
  code: string;
  name: string;
  authority: string;
  frequency: Frequency;
  dueDay: number;
  dueMonth?: number;
  notes: string;
};

/**
 * PLAN §3.7 starting points. Every one must be checked by the company's
 * accountant (the 2025 tax reforms and the move to the NRS changed some rules),
 * so they start unconfirmed and are all editable.
 */
export const DEFAULT_TEMPLATES: TemplateDefaults[] = [
  { code: "paye", name: "PAYE (staff income tax)", authority: "Bayelsa State Internal Revenue Service", frequency: "monthly", dueDay: 10, notes: "Tax deducted from salaries, remitted by the 10th of the next month." },
  { code: "vat", name: "VAT return and payment", authority: "Nigeria Revenue Service (NRS)", frequency: "monthly", dueDay: 21, notes: "File even in a month with no VAT to pay." },
  { code: "wht", name: "Withholding tax (WHT)", authority: "Nigeria Revenue Service (NRS)", frequency: "monthly", dueDay: 21, notes: "WHT deducted from supplier payments. WHT on individuals may go to the state instead; check with the accountant." },
  { code: "pension", name: "Pension contributions", authority: "PenCom / staff PFAs", frequency: "monthly", dueDay: 7, notes: "Due within 7 working days of paying salaries. Set the day to suit the payroll date." },
  { code: "cit", name: "Company income tax return", authority: "Nigeria Revenue Service (NRS)", frequency: "annual", dueDay: 30, dueMonth: 6, notes: "Six months after the financial year end (31 December assumed)." },
  { code: "cac", name: "CAC annual return", authority: "Corporate Affairs Commission", frequency: "annual", dueDay: 30, dueMonth: 6, notes: "Filed once a year. Check the exact date with the company secretary." },
  { code: "itf", name: "ITF contribution", authority: "Industrial Training Fund", frequency: "annual", dueDay: 1, dueMonth: 4, notes: "1% of the year’s payroll, for companies with 5 or more staff or turnover above ₦50m." },
  { code: "nsitf", name: "NSITF contribution", authority: "Nigeria Social Insurance Trust Fund", frequency: "annual", dueDay: 31, dueMonth: 3, notes: "Employees’ Compensation Scheme. Some companies pay monthly; confirm with the accountant." },
];

export const frequencyLabel: Record<Frequency, string> = { monthly: "Every month", quarterly: "Every quarter", annual: "Every year" };

const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthName = (m: number) => monthNames[m - 1];

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(Math.min(d, lastDay(y, m)))}`;

type Rule = { frequency: Frequency; dueDay: number; dueMonth: number | null };

/** The due date of one period, e.g. VAT "2026-11" → "2026-12-21". */
export function dueDateFor(rule: Rule, period: string): string {
  if (rule.frequency === "monthly") {
    const [y, m] = period.split("-").map(Number);
    return m === 12 ? iso(y + 1, 1, rule.dueDay) : iso(y, m + 1, rule.dueDay);
  }
  if (rule.frequency === "quarterly") {
    const [y, q] = [Number(period.slice(0, 4)), Number(period.slice(6))];
    const after = q * 3 + 1; // month after the quarter ends
    return after > 12 ? iso(y + 1, after - 12, rule.dueDay) : iso(y, after, rule.dueDay);
  }
  return iso(Number(period) + 1, rule.dueMonth ?? 12, rule.dueDay);
}

/** The period just before this one. */
function previous(frequency: Frequency, period: string): string {
  if (frequency === "monthly") {
    const [y, m] = period.split("-").map(Number);
    return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`;
  }
  if (frequency === "quarterly") {
    const [y, q] = [Number(period.slice(0, 4)), Number(period.slice(6))];
    return q === 1 ? `${y - 1}-Q4` : `${y}-Q${q - 1}`;
  }
  return String(Number(period) - 1);
}

/** The period that contains a date. */
function periodOf(frequency: Frequency, date: string): string {
  const [y, m] = [Number(date.slice(0, 4)), Number(date.slice(5, 7))];
  if (frequency === "monthly") return `${y}-${pad(m)}`;
  if (frequency === "quarterly") return `${y}-Q${Math.ceil(m / 3)}`;
  return String(y);
}

/**
 * Periods whose due date falls between `from` and `to` (inclusive), oldest
 * first. Used to create the items to file: nothing due before the obligation
 * was added, and up to a few months ahead.
 */
export function periodsDueBetween(rule: Rule, from: string, to: string): { period: string; dueOn: string }[] {
  const out: { period: string; dueOn: string }[] = [];
  // The period containing `to` is the latest that could fall due by then; walk back.
  let p = periodOf(rule.frequency, to);
  for (let i = 0; i < 40; i++) {
    const dueOn = dueDateFor(rule, p);
    if (dueOn < from) break;
    if (dueOn <= to) out.unshift({ period: p, dueOn });
    p = previous(rule.frequency, p);
  }
  return out;
}

/** "2026-11" → "November 2026"; "2026-Q4" → "Oct–Dec 2026"; "2026" → "Year 2026". */
export function periodLabel(period: string) {
  if (/^\d{4}-\d{2}$/.test(period)) return `${monthName(Number(period.slice(5)))} ${period.slice(0, 4)}`;
  const q = period.match(/^(\d{4})-Q([1-4])$/);
  if (q) return `${["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"][Number(q[2]) - 1]} ${q[1]}`;
  return `Year ${period}`;
}

/** "Due 21st of the next month" etc., for the templates list. */
export function ruleText(rule: Rule) {
  const nth = (d: number) => `${d}${d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"}`;
  if (rule.frequency === "monthly") return `By the ${nth(rule.dueDay)} of the next month`;
  if (rule.frequency === "quarterly") return `By the ${nth(rule.dueDay)} of the month after the quarter`;
  return `By ${rule.dueDay} ${monthName(rule.dueMonth ?? 12)} of the next year`;
}

const dayNumber = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86_400_000;
export const daysUntil = (dueOn: string, today: string) => dayNumber(dueOn) - dayNumber(today);

export type DueKind = "overdue" | "today" | "soon" | "later" | "filed" | "na";
export function dueState(o: { status: string; dueOn: string }, today: string): { kind: DueKind; label: string } {
  if (o.status === "filed") return { kind: "filed", label: "Filed" };
  if (o.status === "not_applicable") return { kind: "na", label: "Not needed" };
  const d = daysUntil(o.dueOn, today);
  if (d < 0) return { kind: "overdue", label: `Overdue by ${-d} day${d === -1 ? "" : "s"}` };
  if (d === 0) return { kind: "today", label: "Due today" };
  if (d <= 7) return { kind: "soon", label: `Due in ${d} day${d === 1 ? "" : "s"}` };
  return { kind: "later", label: `Due in ${d} days` };
}
export const dueStyle: Record<DueKind, string> = {
  overdue: "bg-red-50 text-red-700 ring-red-200",
  today: "bg-red-50 text-red-700 ring-red-200",
  soon: "bg-amber-50 text-amber-800 ring-amber-200",
  later: "bg-gray-50 text-gray-700 ring-gray-200",
  filed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  na: "bg-gray-50 text-gray-500 ring-gray-200",
};

/** ₦ from kobo: 1250050 → "₦12,500.50". */
export const naira = (kobo: number | null) =>
  kobo === null ? "" : `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** "12,500.50" or "₦12500" → kobo, or null if empty; NaN if it isn't a number. */
export function parseNaira(input: string): number | null {
  const s = input.replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}
