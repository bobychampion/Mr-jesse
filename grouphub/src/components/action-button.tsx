"use client";
import { useTransition } from "react";

/** A button that runs a server action, optionally after a confirmation. */
export function ActionButton({
  action,
  confirmText,
  children,
  pendingText,
  className = "btn-ghost",
}: {
  action: () => Promise<void>;
  confirmText?: string;
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!confirmText || confirm(confirmText)) start(() => action());
      }}
      className={className}
    >
      {pending && pendingText ? pendingText : children}
    </button>
  );
}
