"use client";
import { useActionState, useRef } from "react";
import Link from "next/link";
import { categories } from "@/lib/document-meta";
import type { FormState } from "./actions";

type Values = Partial<Record<"companyId" | "category" | "title" | "issuer" | "number" | "issuedOn" | "expiresOn" | "notes", string>> & { shared?: boolean };

export function DocumentForm({
  action,
  companies,
  initial = {},
  withFile,
  accept,
  submitLabel,
  cancelHref,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  /** Companies to choose from; omit when editing (the company can't change). */
  companies?: { id: string; name: string }[];
  initial?: Values;
  withFile?: boolean;
  accept?: string;
  submitLabel: string;
  cancelHref: string;
}) {
  // React resets a form after its action runs, and <select>s don't pick up new
  // defaults. Counting submissions and remounting the form keeps what was typed.
  const [state, formAction, pending] = useActionState(
    async (prev: (FormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v = { ...initial, ...state?.fields, shared: state?.fields ? state.fields.shared === "on" : initial.shared };
  const issuer = useRef<HTMLInputElement>(null);

  // Fill in the usual issuing body (and a title) when a category is picked,
  // without overwriting anything already typed.
  function onCategory(e: React.ChangeEvent<HTMLSelectElement>) {
    const cat = categories.find((c) => c.id === e.target.value);
    const defaults = categories.map((c) => c.issuer);
    if (issuer.current && cat && (issuer.current.value === "" || defaults.includes(issuer.current.value))) issuer.current.value = cat.issuer;
  }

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
          <label htmlFor="category" className="label">
            Category
          </label>
          <select id="category" name="category" defaultValue={v.category ?? ""} required onChange={onCategory} className="field">
            <option value="" disabled>
              Choose…
            </option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="title" className="label">
            Title
          </label>
          <input id="title" name="title" defaultValue={v.title} required placeholder="e.g. Tax Clearance Certificate 2026" className="field" />
        </div>
        <div>
          <label htmlFor="issuer" className="label">
            Issued by <span className="font-normal text-muted">(optional)</span>
          </label>
          <input ref={issuer} id="issuer" name="issuer" defaultValue={v.issuer} className="field" />
        </div>
        <div>
          <label htmlFor="number" className="label">
            Certificate or reference number <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="number" name="number" defaultValue={v.number} className="field" />
        </div>
        <div>
          <label htmlFor="issuedOn" className="label">
            Issue date <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="issuedOn" name="issuedOn" type="date" defaultValue={v.issuedOn} className="field" />
        </div>
        <div>
          <label htmlFor="expiresOn" className="label">
            Expiry date
          </label>
          <input id="expiresOn" name="expiresOn" type="date" defaultValue={v.expiresOn} className="field" />
          <p className="mt-1 text-xs text-muted">Leave empty if it never expires.</p>
        </div>
      </div>

      {withFile && (
        <div>
          <label htmlFor="file" className="label">
            File <span className="font-normal text-muted">(optional now, you can add the scan later)</span>
          </label>
          <input id="file" name="file" type="file" accept={accept} className="field file:mr-3 file:rounded-md file:border-0 file:bg-canvas file:px-3 file:py-1 file:text-sm file:font-medium" />
          <p className="mt-1 text-xs text-muted">PDF, photo, Word or Excel. Up to 20 MB.</p>
        </div>
      )}

      <div>
        <label htmlFor="notes" className="label">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="notes" name="notes" rows={3} defaultValue={v.notes} className="field" />
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-line p-3 text-sm">
        <input type="checkbox" name="shared" defaultChecked={v.shared} className="mt-0.5 h-4 w-4" />
        <span>
          <span className="font-medium">Staff can see this</span>
          <span className="block text-muted">Leave unticked for papers only the owner, admins and accountant should see.</span>
        </span>
      </label>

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
