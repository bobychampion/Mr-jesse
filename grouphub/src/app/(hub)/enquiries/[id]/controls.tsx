"use client";
import { useActionState, useTransition } from "react";
import type { EnquiryStatus } from "@/db/schema";
import { statuses } from "@/lib/enquiry-meta";
import { addNote, assign, setStatus } from "../actions";

/** The status flow as buttons: New → Contacted → Quoted → Won / Lost. */
export function StatusButtons({ id, status, manager }: { id: string; status: EnquiryStatus; manager: boolean }) {
  const [pending, start] = useTransition();
  const shown = statuses.filter((s) => s.id !== "spam" || manager);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
      {shown.map((s) => (
        <button
          key={s.id}
          type="button"
          disabled={pending || (status === "spam" && !manager)}
          aria-pressed={s.id === status}
          onClick={() => start(() => setStatus(id, s.id))}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors disabled:opacity-60 ${
            s.id === status ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-gray-50"
          }`}
        >
          {s.id === "spam" && status !== "spam" ? "Mark as spam" : s.label}
        </button>
      ))}
    </div>
  );
}

export function AssignSelect({ id, value, people }: { id: string; value: string; people: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Handled by"
      value={value}
      disabled={pending}
      onChange={(e) => start(() => assign(id, e.target.value))}
      className="field"
    >
      <option value="">Nobody yet</option>
      {people.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

export function NoteForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(addNote.bind(null, id), {});
  return (
    <form action={action} key={state.ok ?? 0} className="space-y-2">
      <label htmlFor="note" className="sr-only">
        Add a note
      </label>
      <textarea id="note" name="note" rows={3} placeholder="Add a note: who you spoke to, what was agreed, the quote amount…" className="field" />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-ghost">
        {pending ? "Saving…" : "Add note"}
      </button>
    </form>
  );
}
