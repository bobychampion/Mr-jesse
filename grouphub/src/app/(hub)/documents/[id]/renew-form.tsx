"use client";
import { useActionState, useState } from "react";
import { Link2 } from "lucide-react";
import { DRIVE_HINT } from "@/lib/drive";
import type { FormState } from "../actions";

export function RenewForm({ action, hasFile }: { action: (s: FormState, f: FormData) => Promise<FormState>; hasFile: boolean }) {
  const [open, setOpen] = useState(!hasFile);
  const [state, formAction, pending] = useActionState(action, undefined);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-primary">
        <Link2 className="h-4 w-4" aria-hidden="true" /> Add renewed copy
      </button>
    );
  return (
    <form action={formAction} className="panel space-y-4 p-5">
      <div>
        <h2 className="font-semibold">{hasFile ? "Add renewed copy" : "Add the scan"}</h2>
        <p className="mt-1 text-sm text-muted">
          {hasFile ? "Put the new scan in Google Drive and paste its link. The current link is kept as an older version. Enter the dates printed on the new copy." : "Put the scan in Google Drive and paste its link. Enter the dates printed on it."}
        </p>
      </div>
      <div>
        <label htmlFor="r-link" className="label">
          Google Drive link
        </label>
        <input id="r-link" name="driveUrl" type="url" inputMode="url" required defaultValue={state?.fields?.driveUrl} placeholder="https://drive.google.com/file/d/…" className="field" />
        <p className="mt-1 text-xs text-muted">{DRIVE_HINT}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="r-issued" className="label">
            Issue date
          </label>
          <input id="r-issued" name="issuedOn" type="date" defaultValue={state?.fields?.issuedOn} className="field" />
        </div>
        <div>
          <label htmlFor="r-expires" className="label">
            Expiry date
          </label>
          <input id="r-expires" name="expiresOn" type="date" defaultValue={state?.fields?.expiresOn} className="field" />
        </div>
      </div>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save"}
        </button>
        {hasFile && (
          <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
