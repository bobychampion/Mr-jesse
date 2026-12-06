"use client";
import { useActionState, useState } from "react";
import { Upload } from "lucide-react";
import type { FormState } from "../actions";

export function RenewForm({ action, accept, hasFile }: { action: (s: FormState, f: FormData) => Promise<FormState>; accept: string; hasFile: boolean }) {
  const [open, setOpen] = useState(!hasFile);
  const [state, formAction, pending] = useActionState(action, undefined);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-primary">
        <Upload className="h-4 w-4" aria-hidden="true" /> Upload renewed copy
      </button>
    );
  return (
    <form action={formAction} className="panel space-y-4 p-5">
      <div>
        <h2 className="font-semibold">{hasFile ? "Upload renewed copy" : "Upload the scan"}</h2>
        <p className="mt-1 text-sm text-muted">
          {hasFile ? "The current file is kept as an older version. Enter the dates printed on the new copy." : "Enter the dates printed on it."}
        </p>
      </div>
      <input name="file" type="file" required accept={accept} aria-label="File" className="field file:mr-3 file:rounded-md file:border-0 file:bg-canvas file:px-3 file:py-1 file:text-sm file:font-medium" />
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
          {pending ? "Uploading…" : "Upload"}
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
