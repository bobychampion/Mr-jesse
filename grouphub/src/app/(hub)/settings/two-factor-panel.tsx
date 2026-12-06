"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Step = { kind: "idle" } | { kind: "scan"; qr: string; secret: string; backupCodes: string[] } | { kind: "done"; backupCodes: string[] };

export function TwoFactorPanel({ enabled, required }: { enabled: boolean; required: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function start(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const password = String(new FormData(e.currentTarget).get("password"));
    const { data, error } = await authClient.twoFactor.enable({ password });
    setBusy(false);
    if (error || !data) return setError("Your password is not right.");
    if (data.method !== "totp") return setError("Two-step sign-in could not start. Try again.");
    const qr = await QRCode.toDataURL(data.totpURI, { margin: 1, width: 220 });
    const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";
    setStep({ kind: "scan", qr, secret, backupCodes: data.backupCodes });
  }

  async function confirm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step.kind !== "scan") return;
    setBusy(true);
    setError(null);
    const code = String(new FormData(e.currentTarget).get("code")).replace(/\s+/g, "");
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (error) return setError("That code didn’t work. Check the time on your phone and try again.");
    setStep({ kind: "done", backupCodes: step.backupCodes });
    router.refresh();
  }

  async function turnOff(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const password = String(new FormData(e.currentTarget).get("password"));
    const { error } = await authClient.twoFactor.disable({ password });
    setBusy(false);
    if (error) return setError("Your password is not right.");
    router.refresh();
  }

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="tfa-h">
      <div className="flex items-start gap-3">
        {enabled || step.kind === "done" ? (
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
        ) : (
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        )}
        <div>
          <h2 id="tfa-h" className="font-semibold">
            Two-step sign-in {enabled || step.kind === "done" ? "is on" : "is off"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            After your password, the Hub asks for a 6-digit code from an app on your phone (Google Authenticator or Microsoft Authenticator).
            {required && !enabled && " Because you can see company documents and accounts, please turn this on."}
          </p>
        </div>
      </div>

      {step.kind === "done" && (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-semibold text-emerald-900">Done. Save these backup codes somewhere safe.</p>
          <p className="mt-1 text-sm text-emerald-900/80">Each code works once, if you lose your phone. They will not be shown again.</p>
          <BackupCodes codes={step.backupCodes} />
        </div>
      )}

      {step.kind === "scan" && (
        <div className="mt-5 grid gap-6 sm:grid-cols-[220px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={step.qr} alt="QR code to scan with your authenticator app" width={220} height={220} className="rounded-lg border border-line" />
          <form onSubmit={confirm} className="space-y-4">
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Open your authenticator app and add an account.</li>
              <li>Scan this QR code.</li>
              <li>Type the 6-digit code it shows.</li>
            </ol>
            <p className="text-xs text-muted">
              Can’t scan? Enter this key: <code className="font-mono break-all text-ink">{step.secret}</code>
            </p>
            <div>
              <label htmlFor="tfa-code" className="label">
                6-digit code
              </label>
              <input id="tfa-code" name="code" required inputMode="numeric" autoComplete="one-time-code" className="field max-w-40 font-mono tracking-widest" />
            </div>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Checking…" : "Turn on"}
            </button>
          </form>
        </div>
      )}

      {step.kind === "idle" && (
        <form onSubmit={enabled ? turnOff : start} className="mt-5 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="tfa-password" className="label">
              Your password
            </label>
            <input id="tfa-password" name="password" type="password" autoComplete="current-password" required className="field" />
          </div>
          <button type="submit" disabled={busy} className={enabled ? "btn-ghost" : "btn-primary"}>
            {busy ? "Please wait…" : enabled ? "Turn off" : "Set up two-step sign-in"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}
    </section>
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <>
      <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-5">
        {codes.map((c) => (
          <li key={c} className="rounded bg-white px-2 py-1 text-center">
            {c}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => navigator.clipboard.writeText(codes.join("\n"))} className="btn-ghost mt-3 text-sm">
        Copy codes
      </button>
    </>
  );
}
