"use client";
import { useActionState, useRef } from "react";
import type { FormState } from "@/components/form-bits";

export function CommentForm({ action }: { action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await action(prev, fd);
    if (!r?.error) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={formAction} className="space-y-3">
      <label htmlFor="body" className="sr-only">
        Add a note
      </label>
      <textarea id="body" name="body" rows={3} required maxLength={4000} defaultValue={state?.fields?.body} placeholder="Add a note or an update…" className="field" />
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-ghost">
        {pending ? "Adding…" : "Add note"}
      </button>
    </form>
  );
}
