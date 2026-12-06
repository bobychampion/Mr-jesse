"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";

/** Shown once after creating an account or resetting a password. */
export function PasswordSlip({ email, password }: { email: string; password: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
      <p className="font-semibold text-emerald-900">Give them these sign-in details</p>
      <dl className="mt-3 grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-x-4">
        <dt className="text-emerald-900/70">Address</dt>
        <dd className="font-medium break-all">{typeof window === "undefined" ? "" : window.location.origin}</dd>
        <dt className="text-emerald-900/70">Email</dt>
        <dd className="font-medium break-all">{email}</dd>
        <dt className="text-emerald-900/70">Temporary password</dt>
        <dd className="flex items-center gap-2">
          <code className="rounded bg-white px-2 py-1 font-mono text-base tracking-wider">{password}</code>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(password).then(() => setCopied(true))}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </dd>
      </dl>
      <p className="mt-3 text-emerald-900/80">
        This password is shown only now. Tell them in person or by phone, not by email, and ask them to change it in Settings after signing in.
      </p>
    </div>
  );
}
