"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function TwoFactorPage() {
  const [useBackup, setUseBackup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const code = String(form.get("code")).replace(/\s+/g, "");
    const trustDevice = form.get("trust") === "on";
    const { error } = useBackup
      ? await authClient.twoFactor.verifyBackupCode({ code, trustDevice })
      : await authClient.twoFactor.verifyTotp({ code, trustDevice });
    if (error) {
      setError("That code didn’t work. Check the time on your phone and try again.");
      setBusy(false);
      return;
    }
    window.location.href = "/";
  }

  return (
    <>
      <h1 className="text-xl font-bold">Two-step sign-in</h1>
      <p className="mt-1 text-sm text-muted">
        {useBackup ? "Enter one of your backup codes." : "Enter the 6-digit code from your authenticator app."}
      </p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="code" className="label">
            {useBackup ? "Backup code" : "Code"}
          </label>
          <input
            id="code"
            name="code"
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode={useBackup ? "text" : "numeric"}
            className="field text-center font-mono text-lg tracking-[0.3em]"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="trust" className="h-4 w-4" /> Trust this device for 30 days
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Checking…" : "Continue"}
        </button>
        <button type="button" onClick={() => setUseBackup(!useBackup)} className="w-full text-center text-xs font-medium text-muted hover:text-ink">
          {useBackup ? "Use my authenticator app instead" : "Lost your phone? Use a backup code"}
        </button>
      </form>
    </>
  );
}
