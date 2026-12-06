"use client";
import { useActionState } from "react";
import { FormError, Optional, useHubForm, type FormState } from "@/components/form-bits";
import { leaveKinds } from "@/lib/leave-meta";

type Action = (s: FormState, f: FormData) => Promise<FormState>;

export function LeaveForm({ action, companies, today }: { action: Action; companies: { id: string; name: string }[]; today: string }) {
  const f = useHubForm(action);
  return (
    <form key={f.key} action={f.formAction} className="space-y-4">
      {companies.length > 1 ? (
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
      ) : (
        <input type="hidden" name="companyId" value={companies[0]?.id} />
      )}
      <div>
        <label htmlFor="kind" className="label">
          Kind of leave
        </label>
        <select id="kind" name="kind" defaultValue={f.val("kind", "annual")} className="field">
          {leaveKinds.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="startsOn" className="label">
            First day
          </label>
          <input id="startsOn" name="startsOn" type="date" required defaultValue={f.val("startsOn", today)} className="field" />
        </div>
        <div>
          <label htmlFor="endsOn" className="label">
            Last day
          </label>
          <input id="endsOn" name="endsOn" type="date" required defaultValue={f.val("endsOn", today)} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="reason" className="label">
          Note for your manager <Optional />
        </label>
        <textarea id="reason" name="reason" rows={2} maxLength={1000} defaultValue={f.val("reason")} className="field" />
      </div>
      <FormError error={f.state?.error} />
      <button type="submit" disabled={f.pending} className="btn-primary">
        {f.pending ? "Sending…" : "Ask for leave"}
      </button>
    </form>
  );
}

export function DecideForm({ approve, decline }: { approve: Action; decline: Action }) {
  const [a, approveAction, approving] = useActionState(approve, undefined);
  const [d, declineAction, declining] = useActionState(decline, undefined);
  return (
    <form className="mt-3 space-y-2">
      <label htmlFor="note" className="sr-only">
        Note
      </label>
      <input name="note" maxLength={500} placeholder="Note (needed when declining)" className="field" />
      <FormError error={a?.error ?? d?.error} />
      <div className="flex gap-2">
        <button formAction={approveAction} disabled={approving || declining} className="btn-primary">
          {approving ? "Approving…" : "Approve"}
        </button>
        <button formAction={declineAction} disabled={approving || declining} className="btn-ghost">
          {declining ? "Declining…" : "Decline"}
        </button>
      </div>
    </form>
  );
}
