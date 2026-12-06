"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function PasswordPanel() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const newPassword = String(form.get("new"));
    if (newPassword !== String(form.get("confirm"))) return setMsg({ ok: false, text: "The new passwords don’t match." });
    if (newPassword.length < 10) return setMsg({ ok: false, text: "Use at least 10 characters." });
    setBusy(true);
    const { error } = await authClient.changePassword({
      currentPassword: String(form.get("current")),
      newPassword,
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: "Your current password is not right." });
    formEl.reset();
    setMsg({ ok: true, text: "Password changed. You have been signed out on your other devices." });
  }

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="pw-h">
      <h2 id="pw-h" className="font-semibold">
        Password
      </h2>
      <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="current" className="label">
            Current password
          </label>
          <input id="current" name="current" type="password" autoComplete="current-password" required className="field" />
        </div>
        <div>
          <label htmlFor="new" className="label">
            New password
          </label>
          <input id="new" name="new" type="password" autoComplete="new-password" required minLength={10} className="field" />
        </div>
        <div>
          <label htmlFor="confirm" className="label">
            Repeat new password
          </label>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="field" />
        </div>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? "Saving…" : "Change password"}
          </button>
          {msg && (
            <p role="status" className={`text-sm ${msg.ok ? "text-emerald-700" : "text-red-600"}`}>
              {msg.text}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
