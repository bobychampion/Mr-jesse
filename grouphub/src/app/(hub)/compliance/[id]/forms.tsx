"use client";
import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, CircleSlash, RotateCcw } from "lucide-react";
import type { ComplianceFormState } from "../actions";

type Initial = { filedOn: string; amount: string; reference: string; notes: string };

export function FileForm({
  action,
  accept,
  initial,
  hasProof,
  edit,
}: {
  action: (s: ComplianceFormState, f: FormData) => Promise<ComplianceFormState>;
  accept: string;
  initial: Initial;
  hasProof: boolean;
  edit: boolean;
}) {
  const [open, setOpen] = useState(!edit);
  // Remount after each try so what was typed comes back with the error.
  const [state, formAction, pending] = useActionState(
    async (prev: (ComplianceFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v = { ...initial, ...state?.fields };
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost">
        Change filing details
      </button>
    );
  return (
    <form key={state?.n ?? 0} action={formAction} className="panel space-y-4 p-5">
      <div>
        <h2 className="font-semibold">{edit ? "Change filing details" : "Mark as filed"}</h2>
        <p className="mt-1 text-sm text-muted">Record when it was filed or paid. Attach the receipt or acknowledgement so it is easy to find at audit time.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="f-on" className="label">
            Filed or paid on
          </label>
          <input id="f-on" name="filedOn" type="date" required defaultValue={v.filedOn} className="field" />
        </div>
        <div>
          <label htmlFor="f-amount" className="label">
            Amount paid (₦) <span className="font-normal text-muted">optional</span>
          </label>
          <input id="f-amount" name="amount" inputMode="decimal" placeholder="e.g. 125,000" defaultValue={v.amount} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="f-ref" className="label">
          Receipt or reference number <span className="font-normal text-muted">optional</span>
        </label>
        <input id="f-ref" name="reference" maxLength={120} defaultValue={v.reference} className="field" />
      </div>
      <div>
        <label htmlFor="f-proof" className="label">
          {hasProof ? "Replace the receipt" : "Receipt or acknowledgement"} <span className="font-normal text-muted">PDF or photo, optional</span>
        </label>
        <input
          id="f-proof"
          name="proof"
          type="file"
          accept={accept}
          className="field file:mr-3 file:rounded-md file:border-0 file:bg-canvas file:px-3 file:py-1 file:text-sm file:font-medium"
        />
      </div>
      <div>
        <label htmlFor="f-notes" className="label">
          Notes <span className="font-normal text-muted">optional</span>
        </label>
        <textarea id="f-notes" name="notes" rows={2} maxLength={1000} defaultValue={v.notes} className="field" />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {pending ? "Saving…" : edit ? "Save" : "Mark as filed"}
        </button>
        {edit && (
          <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export function ConfirmButton({ action, question, label, busy, kind }: { action: () => Promise<void>; question: string; label: string; busy: string; kind: "na" | "reopen" }) {
  const [pending, start] = useTransition();
  const Icon = kind === "na" ? CircleSlash : RotateCcw;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm(question)) start(() => action());
      }}
      className="btn-ghost"
    >
      <Icon className="h-4 w-4" aria-hidden="true" /> {pending ? busy : label}
    </button>
  );
}
