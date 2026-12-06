"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { frequencyLabel, monthName } from "@/lib/compliance-meta";
import type { ComplianceFormState } from "../actions";

type Values = Partial<Record<"companyId" | "name" | "authority" | "frequency" | "dueDay" | "dueMonth" | "notes", string>> & { confirmed?: boolean };

export function TemplateForm({
  action,
  companies,
  initial = {},
  submitLabel,
}: {
  action: (s: ComplianceFormState, f: FormData) => Promise<ComplianceFormState>;
  /** Companies to choose from; omit when editing (the company can't change). */
  companies?: { id: string; name: string }[];
  initial?: Values;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: (ComplianceFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v = { ...initial, ...state?.fields, confirmed: state?.fields ? state.fields.confirmed === "on" : initial.confirmed };
  const [frequency, setFrequency] = useState(v.frequency ?? "monthly");
  const dayHint = frequency === "monthly" ? "of the month after the period" : frequency === "quarterly" ? "of the month after the quarter ends" : "";

  return (
    <form key={state?.n ?? 0} action={formAction} className="panel space-y-5 p-5 sm:p-6">
      {companies && (
        <div>
          <label htmlFor="companyId" className="label">
            Company
          </label>
          <select id="companyId" name="companyId" defaultValue={v.companyId} required className="field">
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="label">
            Name
          </label>
          <input id="name" name="name" required maxLength={120} defaultValue={v.name} placeholder="e.g. Development levy" className="field" />
        </div>
        <div>
          <label htmlFor="authority" className="label">
            Paid or filed to <span className="font-normal text-muted">optional</span>
          </label>
          <input id="authority" name="authority" maxLength={120} defaultValue={v.authority} placeholder="e.g. Bayelsa State IRS" className="field" />
        </div>
      </div>

      <fieldset>
        <legend className="label">How often</legend>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(frequencyLabel) as (keyof typeof frequencyLabel)[]).map((f) => (
            <label key={f} className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm has-checked:border-ink has-checked:ring-1 has-checked:ring-ink">
              <input type="radio" name="frequency" value={f} defaultChecked={frequency === f} onChange={() => setFrequency(f)} className="accent-ink" />
              {frequencyLabel[f]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        {frequency === "annual" && (
          <div>
            <label htmlFor="dueMonth" className="label">
              Due month
            </label>
            <select id="dueMonth" name="dueMonth" defaultValue={v.dueMonth ?? ""} required className="field">
              <option value="" disabled>
                Choose…
              </option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {monthName(i + 1)}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="dueDay" className="label">
            Due day
          </label>
          <input id="dueDay" name="dueDay" type="number" min={1} max={31} required defaultValue={v.dueDay} className="field" aria-describedby="dueDay-hint" />
          <p id="dueDay-hint" className="mt-1 text-xs text-muted">
            {frequency === "annual" ? "Of the year after the one it covers (e.g. 2026 accounts due June 2027)." : `The day ${dayHint}.`} Days past a month’s end use its last day.
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="notes" className="label">
          Notes <span className="font-normal text-muted">optional</span>
        </label>
        <textarea id="notes" name="notes" rows={3} maxLength={1000} defaultValue={v.notes} className="field" />
      </div>

      <label className="flex items-start gap-3 rounded-lg bg-canvas p-3 text-sm">
        <input type="checkbox" name="confirmed" defaultChecked={v.confirmed} className="mt-0.5 h-4 w-4 accent-ink" />
        <span>
          <span className="font-medium">The accountant has checked this date</span>
          <span className="block text-muted">Leave unticked if you aren’t sure yet. The calendar shows a reminder to check it.</span>
        </span>
      </label>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href="/compliance/templates" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
