"use client";
import { useTransition } from "react";
import { Archive } from "lucide-react";

export function ArchiveButton({ action }: { action: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Archive this document? It leaves the vault and reminders stop. Its files and history are kept.")) start(() => action());
      }}
      className="btn-ghost text-red-700"
    >
      <Archive className="h-4 w-4" aria-hidden="true" /> {pending ? "Archiving…" : "Archive"}
    </button>
  );
}
