"use client";
import Link from "next/link";
import { FormError, Optional, useHubForm, type FormState } from "@/components/form-bits";

type Values = { title?: string; startsOn?: string; endsOn?: string | null; startsAt?: string | null; location?: string | null; notes?: string | null };

export function EventForm({
  action,
  companies,
  initial = {},
  submitLabel,
  cancelHref,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  companies?: { id: string; name: string }[];
  initial?: Values;
  submitLabel: string;
  cancelHref: string;
}) {
  const f = useHubForm(action);
  return (
    <form key={f.key} action={f.formAction} className="panel space-y-5 p-5 sm:p-6">
      {companies && companies.length > 1 && (
        <div>
          <label htmlFor="companyId" className="label">
            Company
          </label>
          <select id="companyId" name="companyId" defaultValue={f.val("companyId", companies[0].id)} className="field">
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {companies && companies.length === 1 && <input type="hidden" name="companyId" value={companies[0].id} />}
      <div>
        <label htmlFor="title" className="label">
          What
        </label>
        <input id="title" name="title" required maxLength={200} defaultValue={f.val("title", initial.title)} placeholder="e.g. Site visit, NDDC pre-bid meeting" className="field" />
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <div>
          <label htmlFor="startsOn" className="label">
            Date
          </label>
          <input id="startsOn" name="startsOn" type="date" required defaultValue={f.val("startsOn", initial.startsOn)} className="field" />
        </div>
        <div>
          <label htmlFor="startsAt" className="label">
            Time <Optional />
          </label>
          <input id="startsAt" name="startsAt" type="time" defaultValue={f.val("startsAt", initial.startsAt)} className="field" />
        </div>
        <div>
          <label htmlFor="endsOn" className="label">
            Last day <Optional />
          </label>
          <input id="endsOn" name="endsOn" type="date" defaultValue={f.val("endsOn", initial.endsOn && initial.endsOn !== initial.startsOn ? initial.endsOn : "")} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="location" className="label">
          Where <Optional />
        </label>
        <input id="location" name="location" maxLength={200} defaultValue={f.val("location", initial.location)} className="field" />
      </div>
      <div>
        <label htmlFor="notes" className="label">
          Notes <Optional />
        </label>
        <textarea id="notes" name="notes" rows={3} maxLength={2000} defaultValue={f.val("notes", initial.notes)} className="field" />
      </div>
      <FormError error={f.state?.error} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={f.pending} className="btn-primary">
          {f.pending ? "Saving…" : submitLabel}
        </button>
        <Link href={cancelHref} className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
