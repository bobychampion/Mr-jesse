"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import type { MailFormState } from "../actions";

type Person = { id: string; name: string; role: string };
export type MailboxValues = Partial<
  Record<"companyId" | "address" | "displayName" | "shared" | "host" | "imapPort" | "smtpPort" | "security" | "username" | "signature", string>
> & { people?: string[] };

export function MailboxForm({
  action,
  companies,
  peopleBy,
  signatures,
  initial,
  editing,
}: {
  action: (state: MailFormState, form: FormData) => Promise<MailFormState>;
  companies: { id: string; name: string }[];
  peopleBy: Record<string, Person[]>;
  /** Suggested signature per company. */
  signatures: Record<string, string>;
  initial: MailboxValues;
  editing: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: (MailFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v: MailboxValues = { ...initial, ...state?.fields };
  const [companyId, setCompanyId] = useState(v.companyId ?? companies[0]?.id ?? "");
  const [kind, setKind] = useState(v.shared ?? "shared");
  const people = peopleBy[companyId] ?? [];
  const ticked = new Set(initial.people ?? []);

  return (
    <form key={state?.n ?? 0} action={formAction} className="panel space-y-5 p-5 sm:p-6">
      {!editing && (
        <div>
          <label htmlFor="companyId" className="label">
            Company
          </label>
          <select id="companyId" name="companyId" value={companyId} onChange={(e) => setCompanyId(e.target.value)} className="field">
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <fieldset>
        <legend className="label">Type</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { id: "shared", title: "Shared inbox", text: "Like info@. The owner and admins can always use it; tick anyone else below." },
            { id: "personal", title: "Personal mailbox", text: "One person’s own address. Only the people ticked below can open it." },
          ].map((o) => (
            <label key={o.id} className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${kind === o.id ? "border-ink ring-2 ring-ink/10" : "border-line"}`}>
              <input type="radio" name="shared" value={o.id} checked={kind === o.id} onChange={() => setKind(o.id)} className="mt-0.5 h-4 w-4" />
              <span>
                <span className="font-medium">{o.title}</span>
                <span className="block text-muted">{o.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="address" className="label">
            Email address
          </label>
          <input id="address" name="address" type="email" defaultValue={v.address} required placeholder="info@xanthosfarms.com" className="field" />
        </div>
        <div>
          <label htmlFor="displayName" className="label">
            Name people see
          </label>
          <input id="displayName" name="displayName" defaultValue={v.displayName} required placeholder="Xanthos Farms" className="field" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="password" className="label">
            Password {editing && <span className="font-normal text-muted">(leave empty to keep the current one)</span>}
          </label>
          <input id="password" name="password" type="password" autoComplete="new-password" required={!editing} className="field" />
          <p className="mt-1 text-xs text-muted">The mailbox password set in cPanel. It is stored encrypted and never shown again.</p>
        </div>
      </div>

      <details className="rounded-lg border border-line p-3" open={Boolean(state?.error && /IMAP|SMTP|server|port|secure/i.test(state.error))}>
        <summary className="cursor-pointer text-sm font-medium">Server settings</summary>
        <p className="mt-2 text-xs text-muted">
          For cPanel mail these are usually right as they are. Find them in cPanel → Email Accounts → Connect Devices.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="host" className="label">
              Mail server
            </label>
            <input id="host" name="host" defaultValue={v.host} placeholder="mail.yourdomain.com (leave empty to use this)" className="field" />
          </div>
          <div>
            <label htmlFor="imapPort" className="label">
              Incoming (IMAP) port
            </label>
            <input id="imapPort" name="imapPort" type="number" defaultValue={v.imapPort ?? "993"} className="field" />
          </div>
          <div>
            <label htmlFor="smtpPort" className="label">
              Outgoing (SMTP) port
            </label>
            <input id="smtpPort" name="smtpPort" type="number" defaultValue={v.smtpPort ?? "465"} className="field" />
          </div>
          <div>
            <label htmlFor="security" className="label">
              Security
            </label>
            <select id="security" name="security" defaultValue={v.security ?? "ssl"} className="field">
              <option value="ssl">SSL/TLS (ports 993 and 465)</option>
              <option value="starttls">STARTTLS (ports 143 and 587)</option>
              <option value="none">None (local testing only)</option>
            </select>
          </div>
          <div>
            <label htmlFor="username" className="label">
              Username
            </label>
            <input id="username" name="username" defaultValue={v.username} placeholder="Same as the address" className="field" />
          </div>
        </div>
      </details>

      <div>
        <label htmlFor="signature" className="label">
          Signature <span className="font-normal text-muted">(added to every email sent from this address)</span>
        </label>
        {/* A new mailbox gets its company's suggested signature, refreshed when the company changes. */}
        <textarea
          key={editing ? "signature" : companyId}
          id="signature"
          name="signature"
          rows={4}
          defaultValue={v.signature ?? signatures[companyId] ?? ""}
          className="field"
        />
      </div>

      <fieldset>
        <legend className="label">{kind === "personal" ? "Whose mailbox is this?" : "Who else can use it?"}</legend>
        {people.length === 0 ? (
          <p className="text-sm text-muted">Nobody else in this company is on the Hub yet.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {people.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-2 rounded-lg border border-line p-2.5 text-sm">
                  <input type="checkbox" name="people" value={p.id} defaultChecked={ticked.has(p.id)} className="h-4 w-4" />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-muted capitalize">{p.role}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted">
          {kind === "personal"
            ? "Personal mail stays private: the owner only sees it if he is ticked here."
            : "Anyone ticked can read this inbox and send from it."}
        </p>
      </fieldset>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Checking the login…" : editing ? "Save" : "Connect mailbox"}
        </button>
        <Link href="/mail/settings" className="btn-ghost">
          Cancel
        </Link>
        <span className="text-xs text-muted">The Hub signs in to check the details before saving.</span>
      </div>
    </form>
  );
}
