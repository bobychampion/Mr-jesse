"use client";
import Link from "next/link";
import { useActionState, useRef } from "react";
import { FormError, Optional, useHubForm, type FormState } from "@/components/form-bits";
import type { ClientRow, ContractRow } from "@/db/schema";

type Action = (s: FormState, f: FormData) => Promise<FormState>;

export function ClientForm({
  action,
  companies,
  initial = {},
  enquiryId,
  submitLabel,
  cancelHref,
}: {
  action: Action;
  companies?: { id: string; name: string }[];
  initial?: Partial<ClientRow>;
  enquiryId?: string;
  submitLabel: string;
  cancelHref: string;
}) {
  const f = useHubForm(action);
  const field = (name: keyof ClientRow, label: string, opts: { type?: string; optional?: boolean; wide?: boolean; placeholder?: string } = {}) => (
    <div className={opts.wide ? "sm:col-span-2" : ""}>
      <label htmlFor={name} className="label">
        {label} {opts.optional !== false && name !== "name" && <Optional />}
      </label>
      <input id={name} name={name} type={opts.type ?? "text"} required={name === "name"} defaultValue={f.val(name, initial[name] as string | null | undefined)} placeholder={opts.placeholder} className="field" />
    </div>
  );
  return (
    <form key={f.key} action={f.formAction} className="panel space-y-5 p-5 sm:p-6">
      {enquiryId && <input type="hidden" name="enquiryId" value={enquiryId} />}
      {companies && companies.length > 1 && (
        <div>
          <label htmlFor="companyId" className="label">
            Client of
          </label>
          <select id="companyId" name="companyId" defaultValue={f.val("companyId", initial.companyId ?? companies[0].id)} className="field">
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      {companies && companies.length === 1 && <input type="hidden" name="companyId" value={companies[0].id} />}
      <div className="grid gap-5 sm:grid-cols-2">
        {field("name", "Name of the organisation or person", { wide: true })}
        {field("sector", "Sector", { placeholder: "e.g. Oil and gas, Government, NGO" })}
        {field("phone", "Phone", { type: "tel" })}
        {field("email", "Email", { type: "email" })}
        {field("website", "Website")}
        {field("address", "Address", { wide: true })}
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

export function ContactForm({ action }: { action: Action }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await action(prev, fd);
    if (!r?.error) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={formAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto] sm:items-end">
      {[
        ["name", "Name", "text"],
        ["role", "Job title", "text"],
        ["phone", "Phone", "tel"],
        ["email", "Email", "email"],
      ].map(([n, l, t]) => (
        <div key={n}>
          <label htmlFor={`c-${n}`} className="label">
            {l}
          </label>
          <input id={`c-${n}`} name={n} type={t} required={n === "name"} defaultValue={state?.fields?.[n]} className="field" />
        </div>
      ))}
      <button type="submit" disabled={pending} className="btn-ghost">
        {pending ? "Adding…" : "Add"}
      </button>
      <div className="sm:col-span-5">
        <FormError error={state?.error} />
      </div>
    </form>
  );
}

export function ContractForm({ action, initial, cancelHref }: { action: Action; initial?: ContractRow & { value: string }; cancelHref?: string }) {
  const f = useHubForm(action);
  return (
    <form key={f.key} action={f.formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="k-title" className="label">
            Contract
          </label>
          <input id="k-title" name="title" required maxLength={200} defaultValue={f.val("title", initial?.title)} placeholder="e.g. Shoreline clean-up, Nembe, 2027" className="field" />
        </div>
        <div>
          <label htmlFor="k-value" className="label">
            Value (₦) <Optional />
          </label>
          <input id="k-value" name="value" inputMode="decimal" defaultValue={f.val("value", initial?.value)} placeholder="12,500,000" className="field" />
        </div>
        <div>
          <label htmlFor="k-status" className="label">
            Status
          </label>
          <select id="k-status" name="status" defaultValue={f.val("status", initial?.status ?? "active")} className="field">
            <option value="draft">Being agreed</option>
            <option value="active">Running</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div>
          <label htmlFor="k-start" className="label">
            Starts <Optional />
          </label>
          <input id="k-start" name="startsOn" type="date" defaultValue={f.val("startsOn", initial?.startsOn)} className="field" />
        </div>
        <div>
          <label htmlFor="k-end" className="label">
            Ends <Optional />
          </label>
          <input id="k-end" name="endsOn" type="date" defaultValue={f.val("endsOn", initial?.endsOn)} className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="k-drive" className="label">
            Google Drive link to the signed contract <Optional />
          </label>
          <input id="k-drive" name="driveUrl" type="url" inputMode="url" defaultValue={f.val("driveUrl", initial?.driveUrl)} placeholder="https://drive.google.com/file/d/…" className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="k-notes" className="label">
            Notes <Optional />
          </label>
          <textarea id="k-notes" name="notes" rows={2} maxLength={2000} defaultValue={f.val("notes", initial?.notes)} className="field" />
        </div>
      </div>
      <FormError error={f.state?.error} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={f.pending} className="btn-primary">
          {f.pending ? "Saving…" : initial ? "Save contract" : "Add contract"}
        </button>
        {cancelHref && (
          <Link href={cancelHref} className="btn-ghost">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}

export function LinkClientForm({ action, clients }: { action: Action; clients: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="min-w-48 flex-1">
        <label htmlFor="clientId" className="label">
          Or link to an existing client
        </label>
        <select id="clientId" name="clientId" required defaultValue="" className="field">
          <option value="" disabled>
            Choose…
          </option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" disabled={pending} className="btn-ghost">
        {pending ? "Linking…" : "Link"}
      </button>
      <div className="w-full">
        <FormError error={state?.error} />
      </div>
    </form>
  );
}
