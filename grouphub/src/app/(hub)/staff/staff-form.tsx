"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { StaffFormState } from "./actions";

type Values = Partial<
  Record<"companyId" | "name" | "jobTitle" | "department" | "phone" | "email" | "startDate" | "birthday" | "nextOfKinName" | "nextOfKinPhone" | "notes", string>
>;

export function StaffForm({
  action,
  companies,
  initial = {},
  hasPhoto,
  submitLabel,
  cancelHref,
}: {
  action: (state: StaffFormState, form: FormData) => Promise<StaffFormState>;
  /** Omit when editing: a record stays with its company. */
  companies?: { id: string; name: string }[];
  initial?: Values;
  hasPhoto?: boolean;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: (StaffFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v: Values = { ...initial, ...state?.fields };
  const field = (name: keyof Values, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div>
      <label htmlFor={name} className="label">
        {label} {!props.required && <span className="font-normal text-muted">(optional)</span>}
      </label>
      <input id={name} name={name} defaultValue={v[name]} className="field" {...props} />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );

  return (
    <form key={state?.n ?? 0} action={formAction} className="panel space-y-6 p-5 sm:p-6">
      {companies && companies.length > 1 && (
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
      {companies && companies.length === 1 && <input type="hidden" name="companyId" value={companies[0].id} />}

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">Work</legend>
        <div className="sm:col-span-2">{field("name", "Full name", { required: true, autoComplete: "off", placeholder: "e.g. Ebiere Tari Ogbe" })}</div>
        {field("jobTitle", "Job title", { placeholder: "e.g. Site Supervisor" })}
        {field("department", "Department", { placeholder: "e.g. Operations" })}
        {field("phone", "Phone", { type: "tel", placeholder: "+234 …" })}
        {field("email", "Work email", { type: "email", placeholder: "name@company.com" })}
        {field("startDate", "Start date", { type: "date" })}
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">Personal</legend>
        {field("birthday", "Birthday", { type: "date" }, "Shown on Today in the week of their birthday (day and month only).")}
        <div className="hidden sm:block" />
        {field("nextOfKinName", "Next of kin")}
        {field("nextOfKinPhone", "Next of kin’s phone", { type: "tel" })}
      </fieldset>

      <div>
        <label htmlFor="photo" className="label">
          Photo <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="photo"
          name="photo"
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          className="field file:mr-3 file:rounded-md file:border-0 file:bg-canvas file:px-3 file:py-1 file:text-sm file:font-medium"
        />
        {hasPhoto && (
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" name="removePhoto" className="h-4 w-4" /> Remove the current photo
          </label>
        )}
      </div>

      <div>
        <label htmlFor="notes" className="label">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="notes" name="notes" rows={3} defaultValue={v.notes} className="field" />
      </div>

      <p className="text-xs text-muted">Keep only what the company needs. Personal details are visible to the owner and this company’s admins, never to other staff.</p>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link href={cancelHref} className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
