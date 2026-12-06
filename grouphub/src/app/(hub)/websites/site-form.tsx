"use client";
import { useActionState } from "react";
import Link from "next/link";
import type { SiteFormState } from "./actions";

type Values = Partial<Record<"companyId" | "domain" | "registrar" | "hostingProvider" | "hostingServer" | "hostingRenewsOn" | "domainExpiresOn" | "notes", string>>;

export function SiteForm({
  action,
  companies,
  initial = {},
  registryDate,
  submitLabel,
}: {
  action: (s: SiteFormState, f: FormData) => Promise<SiteFormState>;
  /** Companies to choose from; omit when editing. */
  companies?: { id: string; name: string }[];
  initial?: Values;
  /** The domain expiry the registry gave, if any (shown instead of asking). */
  registryDate?: string;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: (SiteFormState & { n?: number }) | undefined, fd: FormData) => ({ ...(await action(prev, fd)), n: (prev?.n ?? 0) + 1 }),
    undefined,
  );
  const v = { ...initial, ...state?.fields };

  return (
    <form key={state?.n ?? 0} action={formAction} className="panel space-y-5 p-5 sm:p-6">
      {companies && (
        <div>
          <label htmlFor="companyId" className="label">
            Company
          </label>
          <select id="companyId" name="companyId" defaultValue={v.companyId} required className="field">
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="domain" className="label">
            Domain name
          </label>
          <input id="domain" name="domain" required maxLength={260} defaultValue={v.domain} placeholder="e.g. xanthosfarms.com" className="field" autoCapitalize="none" spellCheck={false} />
        </div>
        <div>
          <label htmlFor="registrar" className="label">
            Domain bought from <span className="font-normal text-muted">optional</span>
          </label>
          <input id="registrar" name="registrar" maxLength={120} defaultValue={v.registrar} placeholder="e.g. Namecheap" className="field" />
        </div>
      </div>

      <div>
        <label htmlFor="domainExpiresOn" className="label">
          Domain renewal date <span className="font-normal text-muted">optional</span>
        </label>
        <input id="domainExpiresOn" name="domainExpiresOn" type="date" defaultValue={v.domainExpiresOn} className="field sm:max-w-xs" aria-describedby="domainExpiresOn-hint" />
        <p id="domainExpiresOn-hint" className="mt-1 text-xs text-muted">
          {registryDate ? `The registry says ${registryDate}, and that date is used. Fill this in only if the registry stops answering.` : "Leave blank: the Hub reads it from the domain registry. Fill it in only if the registry doesn’t answer."}
        </p>
      </div>

      <fieldset className="space-y-5 rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Hosting</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="hostingProvider" className="label">
              Hosting company and plan <span className="font-normal text-muted">optional</span>
            </label>
            <input id="hostingProvider" name="hostingProvider" maxLength={120} defaultValue={v.hostingProvider} placeholder="e.g. Namecheap cPanel hosting" className="field" />
          </div>
          <div>
            <label htmlFor="hostingServer" className="label">
              Server <span className="font-normal text-muted">optional</span>
            </label>
            <input id="hostingServer" name="hostingServer" maxLength={120} defaultValue={v.hostingServer} placeholder="e.g. server265.web-hosting.com" className="field" spellCheck={false} />
          </div>
        </div>
        <div>
          <label htmlFor="hostingRenewsOn" className="label">
            Hosting renewal date <span className="font-normal text-muted">optional</span>
          </label>
          <input id="hostingRenewsOn" name="hostingRenewsOn" type="date" defaultValue={v.hostingRenewsOn} className="field sm:max-w-xs" aria-describedby="hostingRenewsOn-hint" />
          <p id="hostingRenewsOn-hint" className="mt-1 text-xs text-muted">
            From the Namecheap dashboard (Hosting List). Sites on the same plan should have the same date: they are listed once as one bill.
          </p>
        </div>
      </fieldset>

      <div>
        <label htmlFor="notes" className="label">
          Notes <span className="font-normal text-muted">optional</span>
        </label>
        <textarea id="notes" name="notes" rows={3} maxLength={1000} defaultValue={v.notes} placeholder="e.g. Auto-renew is on, paid with the company card" className="field" />
      </div>

      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Saving and checking…" : submitLabel}
        </button>
        <Link href="/websites" className="btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
