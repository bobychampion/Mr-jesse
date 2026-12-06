"use client";
import { useTransition } from "react";

export function ActionButton({ action, label, busy, className = "btn-ghost", question }: { action: () => Promise<void>; label: string; busy: string; className?: string; question?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!question || confirm(question)) start(() => action());
      }}
      className={className}
    >
      {pending ? busy : label}
    </button>
  );
}
