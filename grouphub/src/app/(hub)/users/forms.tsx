"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { FormError } from "@/components/form-bits";
import { PasswordSlip } from "@/components/password-slip";
import { roleLabels } from "@/lib/staff-meta";
import type { UserFormState } from "./actions";

type Action = (s: UserFormState, f: FormData) => Promise<UserFormState>;

/**
 * useActionState that counts submissions. React resets a form after its action
 * runs, and dropdowns would drop back to their first value, so the form is
 * remounted (key) with what was chosen as its defaults.
 */
function useCountedAction(action: Action) {
  const [state, formAction, pending] = useActionState(
    async (prev: (UserFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  return { state, formAction, pending, key: state?.n ?? 0 };
}
type Company = { id: string; name: string };
const roleOrder = ["staff", "accountant", "admin", "owner"] as const;

/** One row per company: no access, or a role. */
function AccessPicker({ companies, initial, fields }: { companies: Company[]; initial: Record<string, string>; fields?: Record<string, string> }) {
  return (
    <fieldset>
      <legend className="label">What they can open</legend>
      <div className="mt-1 divide-y divide-line rounded-xl border border-line">
        {companies.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <label htmlFor={`role_${c.id}`} className="text-sm font-medium">
              {c.name}
            </label>
            <select id={`role_${c.id}`} name={`role_${c.id}`} defaultValue={fields?.[`role_${c.id}`] ?? initial[c.id] ?? ""} className="field w-auto min-w-44">
              <option value="">No access</option>
              {roleOrder.map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r].label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      <ul className="mt-3 space-y-1 text-xs text-muted">
        {roleOrder.map((r) => (
          <li key={r}>
            <span className="font-medium text-ink">{roleLabels[r].label}:</span> {r === "owner" ? "everything in that company, including staff records, mailboxes and making admins." : roleLabels[r].text}
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function NameEmail({ initial, fields }: { initial?: { name: string; email: string }; fields?: Record<string, string> }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor="name" className="label">
          Full name
        </label>
        <input id="name" name="name" required maxLength={120} autoComplete="off" defaultValue={fields?.name ?? initial?.name} className="field" />
      </div>
      <div>
        <label htmlFor="email" className="label">
          Email they sign in with
        </label>
        <input id="email" name="email" type="email" required autoComplete="off" defaultValue={fields?.email ?? initial?.email} className="field" />
      </div>
    </div>
  );
}

/** "Add another" starts a fresh form by remounting it. */
export function NewUserForm(props: { action: Action; companies: Company[] }) {
  const [round, setRound] = useState(0);
  return <NewUserRound key={round} {...props} onAnother={() => setRound((n) => n + 1)} />;
}

function NewUserRound({ action, companies, onAnother }: { action: Action; companies: Company[]; onAnother: () => void }) {
  const { state, formAction, pending, key } = useCountedAction(action);
  if (state?.password && state.email)
    return (
      <div className="space-y-4">
        <PasswordSlip email={state.email} password={state.password} />
        <div className="flex flex-wrap gap-3">
          <Link href={`/users/${state.userId}`} className="btn-primary">
            Open their account
          </Link>
          <Link href="/users" className="btn-ghost">
            Back to Users
          </Link>
          <button type="button" onClick={onAnother} className="btn-ghost">
            Add another
          </button>
        </div>
      </div>
    );
  return (
    <form key={key} action={formAction} className="panel space-y-6 p-5 sm:p-6">
      <NameEmail fields={state?.fields} />
      <AccessPicker companies={companies} initial={{}} fields={state?.fields} />
      <FormError error={state?.error} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Creating…" : "Create account"}
        </button>
        <Link href="/users" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}

export function EditUserForm({ action, companies, initial }: { action: Action; companies: Company[]; initial: { name: string; email: string; access: Record<string, string> } }) {
  const { state, formAction, pending, key } = useCountedAction(action);
  return (
    <form key={key} action={formAction} className="panel space-y-6 p-5 sm:p-6">
      <NameEmail initial={initial} fields={state?.fields} />
      <AccessPicker companies={companies} initial={initial.access} fields={state?.fields} />
      <FormError error={state?.error} />
      {state?.ok && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {state.ok}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

/** A one-click action with a confirm step (reset password, turn off two-step). */
export function AccountButton({ action, label, pendingLabel, confirmText }: { action: (s: UserFormState) => Promise<UserFormState>; label: string; pendingLabel: string; confirmText: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, undefined);
  if (state?.password && state.email)
    return (
      <div className="space-y-3">
        <PasswordSlip email={state.email} password={state.password} />
        <button type="button" onClick={() => router.refresh()} className="btn-ghost">
          Done
        </button>
      </div>
    );
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(confirmText)) e.preventDefault();
      }}
      className="space-y-3"
    >
      {state?.ok ? (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          {state.ok}
        </p>
      ) : (
        <button type="submit" disabled={pending} className="btn-ghost">
          {pending ? pendingLabel : label}
        </button>
      )}
      <FormError error={state?.error} />
    </form>
  );
}
