"use client";
import { useActionState } from "react";

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

/**
 * useActionState with what was typed kept after an error. React resets a form
 * after its action runs, so the form is remounted (`key`) with the typed values
 * as defaults: `val("title", initial.title)`.
 */
export function useHubForm(action: (s: FormState, f: FormData) => Promise<FormState>) {
  const [state, formAction, pending] = useActionState(
    async (prev: (FormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const val = (key: string, fallback?: string | null) => state?.fields?.[key] ?? fallback ?? "";
  const checked = (key: string, fallback: boolean) => (state?.fields ? state.fields[key] === "on" : fallback);
  return { state, formAction, pending, val, checked, key: state?.n ?? 0 };
}

export function FormError({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
      {error}
    </p>
  );
}

export function Optional() {
  return <span className="font-normal text-muted">(optional)</span>;
}
