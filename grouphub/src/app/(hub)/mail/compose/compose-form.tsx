"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { Paperclip, Send } from "lucide-react";
import { sendMessage, type MailFormState } from "../actions";

export type ComposeInitial = {
  from: string;
  to: string;
  cc: string;
  subject: string;
  body: string;
  mode: string;
  srcMailbox: string;
  srcFolder: string;
  srcUid: string;
  inReplyTo: string;
  references: string;
  enquiry: string;
};

export function ComposeForm({
  mailboxes,
  initial,
  forwarded,
  cancelHref,
}: {
  mailboxes: { id: string; label: string; signature: string | null }[];
  initial: ComposeInitial;
  forwarded: { index: number; filename: string; size: string }[];
  cancelHref: string;
}) {
  // Remount the form after each attempt so what was typed comes back (see document-form.tsx).
  const [state, action, pending] = useActionState(
    async (prev: (MailFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await sendMessage(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v = { ...initial, ...state?.fields };
  const [from, setFrom] = useState(v.from);
  const signature = mailboxes.find((m) => m.id === from)?.signature;

  return (
    <form key={state?.n ?? 0} action={action} className="panel space-y-4 p-5 sm:p-6">
      {(["mode", "srcMailbox", "srcFolder", "srcUid", "inReplyTo", "references", "enquiry"] as const).map((k) => (
        <input key={k} type="hidden" name={k} value={v[k]} />
      ))}

      <div className="grid items-center gap-x-3 gap-y-3 sm:grid-cols-[70px_1fr]">
        <label htmlFor="from" className="text-sm font-medium text-muted">
          From
        </label>
        <select id="from" name="from" value={from} onChange={(e) => setFrom(e.target.value)} className="field">
          {mailboxes.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <label htmlFor="to" className="text-sm font-medium text-muted">
          To
        </label>
        <input id="to" name="to" defaultValue={v.to} required autoFocus={!v.to} placeholder="name@example.com, another@example.com" className="field" />
        <label htmlFor="cc" className="text-sm font-medium text-muted">
          Cc
        </label>
        <input id="cc" name="cc" defaultValue={v.cc} className="field" />
        <label htmlFor="bcc" className="text-sm font-medium text-muted">
          Bcc
        </label>
        <input id="bcc" name="bcc" defaultValue={state?.fields?.bcc} placeholder="Hidden copies" className="field" />
        <label htmlFor="subject" className="text-sm font-medium text-muted">
          Subject
        </label>
        <input id="subject" name="subject" defaultValue={v.subject} required className="field" />
      </div>

      <div>
        <label htmlFor="body" className="sr-only">
          Message
        </label>
        <textarea id="body" name="body" rows={16} defaultValue={v.body} autoFocus={Boolean(v.to)} className="field font-[inherit] leading-relaxed" />
        {signature ? (
          <div className="mt-2 rounded-lg bg-canvas p-3 text-sm">
            <p className="text-xs font-medium text-muted">Signature added automatically</p>
            <p className="mt-1 whitespace-pre-wrap text-ink/80">{signature}</p>
          </div>
        ) : null}
      </div>

      {forwarded.length > 0 && (
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 text-sm font-medium">Attachments from the original email</legend>
          <ul className="space-y-1.5">
            {forwarded.map((a) => (
              <li key={a.index}>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="keep" value={a.index} defaultChecked className="h-4 w-4" />
                  <Paperclip className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                  <span className="truncate">{a.filename}</span>
                  <span className="text-xs text-muted">{a.size}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      <div>
        <label htmlFor="files" className="label">
          Attach files <span className="font-normal text-muted">(optional, up to 4.5 MB in all; for bigger files, paste a Google Drive link)</span>
        </label>
        <input
          id="files"
          name="files"
          type="file"
          multiple
          className="field file:mr-3 file:rounded-md file:border-0 file:bg-canvas file:px-3 file:py-1 file:text-sm file:font-medium"
        />
      </div>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
          {state.n ? " If you attached files, attach them again." : ""}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          <Send className="h-4 w-4" aria-hidden="true" /> {pending ? "Sending…" : "Send"}
        </button>
        <Link href={cancelHref} className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
