"use client";
import Link from "next/link";
import { useState } from "react";
import { FormError, Optional, useHubForm, type FormState } from "@/components/form-bits";

type Person = { id: string; name: string; companyId: string };
type Values = { companyId?: string; title?: string; notes?: string | null; dueOn?: string | null; assignedTo?: string | null; urgent?: boolean; linkHref?: string | null; linkLabel?: string | null };

export function TaskForm({
  action,
  companies,
  people,
  initial = {},
  submitLabel,
  cancelHref,
  back,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  /** Omit when editing: a task stays in its company. */
  companies?: { id: string; name: string }[];
  people: Person[];
  initial?: Values;
  submitLabel: string;
  cancelHref: string;
  back?: "board";
}) {
  const f = useHubForm(action);
  const [companyId, setCompanyId] = useState(f.val("companyId", initial.companyId ?? companies?.[0]?.id));
  const choices = people.filter((p) => p.companyId === companyId);
  return (
    <form key={f.key} action={f.formAction} className="panel space-y-5 p-5 sm:p-6">
      {back && <input type="hidden" name="back" value={back} />}
      <input type="hidden" name="linkHref" value={initial.linkHref ?? ""} />
      <input type="hidden" name="linkLabel" value={initial.linkLabel ?? ""} />
      {companies && companies.length > 1 && (
        <div>
          <label htmlFor="companyId" className="label">
            Company
          </label>
          <select id="companyId" name="companyId" value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="field">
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
          What needs doing
        </label>
        <input id="title" name="title" required maxLength={200} defaultValue={f.val("title", initial.title)} placeholder="e.g. Send the quote to Shell for the Nembe clean-up" className="field" />
      </div>
      {initial.linkHref && (
        <p className="rounded-lg bg-canvas px-3 py-2 text-sm">
          About: <span className="font-medium">{initial.linkLabel ?? initial.linkHref}</span>
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="assignedTo" className="label">
            For
          </label>
          <select id="assignedTo" name="assignedTo" defaultValue={f.val("assignedTo", initial.assignedTo)} className="field">
            <option value="">Not given to anyone yet</option>
            {choices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dueOn" className="label">
            Due date <Optional />
          </label>
          <input id="dueOn" name="dueOn" type="date" defaultValue={f.val("dueOn", initial.dueOn)} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="notes" className="label">
          Details <Optional />
        </label>
        <textarea id="notes" name="notes" rows={4} maxLength={4000} defaultValue={f.val("notes", initial.notes)} className="field" />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <input type="checkbox" name="urgent" defaultChecked={f.checked("urgent", initial.urgent ?? false)} className="h-4 w-4" />
        <span className="font-medium">Urgent</span>
      </label>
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
