"use client";
import { useActionState, useState } from "react";
import { FormError, type FormState } from "@/components/form-bits";

export function FolderForm({ action, value }: { action: (s: FormState, f: FormData) => Promise<FormState>; value: string | null }) {
  const [open, setOpen] = useState(!value);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await action(prev, fd);
    if (!r?.error) setOpen(false);
    return r;
  }, undefined);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-medium text-muted underline hover:text-ink">
        Change folder
      </button>
    );
  return (
    <form action={formAction} className="space-y-2">
      <label htmlFor="driveFolderUrl" className="label">
        Link to the company’s Google Drive folder
      </label>
      <div className="flex flex-wrap gap-2">
        <input id="driveFolderUrl" name="driveFolderUrl" type="url" inputMode="url" defaultValue={state?.fields?.driveFolderUrl ?? value ?? ""} placeholder="https://drive.google.com/drive/folders/…" className="field min-w-56 flex-1" />
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <p className="text-xs text-muted">In Google Drive, open the folder, click Share → Copy link. Share the folder with the staff who should see it.</p>
      <FormError error={state?.error} />
    </form>
  );
}
