"use client";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check } from "lucide-react";
import { roleLabels, fileKinds } from "@/lib/staff-meta";
import type { AccessState, StaffFormState } from "../actions";

/** Shown once after creating an account or resetting a password. */
function PasswordSlip({ email, password }: { email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p className="font-semibold text-emerald-900">Give them these sign-in details</p>
      <dl className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-x-4">
        <dt className="text-emerald-900/70">Address</dt>
        <dd className="font-medium break-all">{typeof window === "undefined" ? "" : window.location.origin}</dd>
        <dt className="text-emerald-900/70">Email</dt>
        <dd className="font-medium break-all">{email}</dd>
        <dt className="text-emerald-900/70">Temporary password</dt>
        <dd className="flex items-center gap-2">
          <code className="rounded bg-white px-2 py-1 font-mono text-base tracking-wider">{password}</code>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(password).then(() => setCopied(true))}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </dd>
      </dl>
      <p className="mt-3 text-emerald-900/80">
        This password is shown only now. Tell them in person or by phone, not by email, and ask them to change it in Settings after signing in.
      </p>
    </div>
  );
}

function Feedback({ state }: { state: AccessState }) {
  if (!state) return null;
  if (state.password && state.email) return <PasswordSlip email={state.email} password={state.password} />;
  if (state.error)
    return (
      <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
        {state.ok}
      </p>
    );
  return null;
}

function RolePicker({ roles, current, name = "role" }: { roles: string[]; current?: string; name?: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="label">What can they do?</legend>
      {roles.map((r) => (
        <label key={r} className="flex cursor-pointer gap-3 rounded-lg border border-line p-3 text-sm has-checked:border-ink has-checked:ring-2 has-checked:ring-ink/10">
          <input type="radio" name={name} value={r} defaultChecked={r === (current ?? roles[0])} className="mt-0.5 h-4 w-4" />
          <span>
            <span className="font-medium">{roleLabels[r].label}</span>
            <span className="block text-muted">{roleLabels[r].text}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function GrantAccessForm({ action, roles, email }: { action: (s: AccessState, f: FormData) => Promise<AccessState>; roles: string[]; email: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const router = useRouter();
  if (state?.password || state?.ok)
    return (
      <div className="space-y-3">
        <Feedback state={state} />
        <button type="button" onClick={() => router.refresh()} className="btn-primary">
          Done
        </button>
      </div>
    );
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="access-email" className="label">
          Email they will sign in with
        </label>
        <input id="access-email" name="email" type="email" required defaultValue={email} className="field" />
        <p className="mt-1 text-xs text-muted">Usually their work email. If they already use the Hub for another company, enter the same address.</p>
      </div>
      <RolePicker roles={roles} />
      <Feedback state={state} />
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "Setting up…" : "Give Hub access"}
      </button>
    </form>
  );
}

export function RoleForm({ action, roles, current }: { action: (s: AccessState, f: FormData) => Promise<AccessState>; roles: string[]; current: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <RolePicker roles={roles} current={current} />
      <Feedback state={state} />
      <button type="submit" disabled={pending} className="btn-ghost">
        {pending ? "Saving…" : "Change role"}
      </button>
    </form>
  );
}

export function ResetPasswordButton({ action }: { action: (s: AccessState) => Promise<AccessState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm("Give them a new temporary password? Their current password stops working and they are signed out everywhere.")) e.preventDefault();
      }}
      className="space-y-3"
    >
      <Feedback state={state} />
      {!state?.password && (
        <button type="submit" disabled={pending} className="btn-ghost">
          {pending ? "Resetting…" : "Reset password"}
        </button>
      )}
    </form>
  );
}

export function FileUploadForm({ action }: { action: (s: StaffFormState, f: FormData) => Promise<StaffFormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="kind" className="label">
          Kind
        </label>
        <select id="kind" name="kind" defaultValue="cv" className="field w-auto">
          {fileKinds.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-40 flex-1">
        <label htmlFor="label" className="label">
          Name <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="label" name="label" defaultValue={state?.fields?.label} maxLength={120} placeholder="e.g. NYSC certificate" className="field" />
      </div>
      <div className="min-w-56 flex-[2]">
        <label htmlFor="driveUrl" className="label">
          Google Drive link
        </label>
        <input id="driveUrl" name="driveUrl" type="url" inputMode="url" required defaultValue={state?.fields?.driveUrl} placeholder="https://drive.google.com/file/d/…" className="field" />
      </div>
      <button type="submit" disabled={pending} className="btn-ghost">
        {pending ? "Saving…" : "Add"}
      </button>
      {state?.error && (
        <p role="alert" className="w-full rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function ExitForm({ action, name, hasAccess }: { action: (s: StaffFormState, f: FormData) => Promise<StaffFormState>; name: string; hasAccess: boolean }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [open, setOpen] = useState(false);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost text-red-700">
        {name.split(" ")[0]} has left the company
      </button>
    );
  return (
    <form action={formAction} className="space-y-3 rounded-xl border border-red-200 bg-red-50/50 p-4">
      <p className="text-sm">
        The record is kept and marked as left.{" "}
        {hasAccess ? <strong>Their Hub sign-in for this company stops working at once, including its mailboxes.</strong> : null}
      </p>
      <div className="max-w-xs">
        <label htmlFor="exitedOn" className="label">
          Last day
        </label>
        <input id="exitedOn" name="exitedOn" type="date" required defaultValue={today} className="field" />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="btn bg-red-700 text-white hover:bg-red-800">
          {pending ? "Saving…" : "Mark as left"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
