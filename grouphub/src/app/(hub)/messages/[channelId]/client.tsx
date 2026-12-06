"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Paperclip, Send, X } from "lucide-react";
import type { ComposeState } from "../actions";

/** Keeps the newest message in view when the conversation opens or grows. */
export function ScrollToEnd({ marker }: { marker: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "end" });
  }, [marker]);
  return <div ref={ref} />;
}

export function Composer({ action, canAnnounce, placeholder }: { action: (s: ComposeState, f: FormData) => Promise<ComposeState>; canAnnounce: boolean; placeholder: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [fileName, setFileName] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <form
      key={state?.sent ?? 0}
      ref={form}
      action={(fd) => {
        setFileName("");
        formAction(fd);
      }}
      className="sticky bottom-0 space-y-2 rounded-b-2xl border-t border-line bg-white p-3 sm:p-4"
    >
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex items-end gap-2">
        <label className="shrink-0 cursor-pointer rounded-lg p-2.5 text-muted hover:bg-canvas hover:text-ink" title="Attach a file or photo">
          <Paperclip className="h-5 w-5" aria-hidden="true" />
          <span className="sr-only">Attach a file or photo</span>
          <input
            ref={fileInput}
            type="file"
            name="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx,.doc,.xls"
            className="sr-only"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
          />
        </label>
        <label htmlFor="body" className="sr-only">
          Message
        </label>
        <textarea
          id="body"
          name="body"
          rows={2}
          defaultValue={state?.body}
          placeholder={placeholder}
          className="field max-h-48 min-h-11 resize-y"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
        />
        <button type="submit" disabled={pending} className="btn-primary shrink-0 px-3.5" aria-label="Send">
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{pending ? "Sending…" : "Send"}</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-12 text-sm">
        {fileName && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3 py-1">
            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="max-w-48 truncate">{fileName}</span>
            <button
              type="button"
              aria-label="Remove the file"
              onClick={() => {
                if (fileInput.current) fileInput.current.value = "";
                setFileName("");
              }}
              className="text-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        )}
        {canAnnounce && (
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" name="announcement" className="h-4 w-4" />
            <span>
              <span className="font-medium">Announcement</span> <span className="text-muted">(pinned; everyone confirms they have read it)</span>
            </span>
          </label>
        )}
        <span className="hidden text-xs text-muted sm:inline">Ctrl + Enter to send</span>
      </div>
    </form>
  );
}
