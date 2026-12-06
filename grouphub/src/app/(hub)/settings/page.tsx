import type { Metadata } from "next";
import { getViewer } from "@/lib/viewer";
import { CompanyBadge } from "@/components/company-badge";
import { TwoFactorPanel } from "./two-factor-panel";
import { PasswordPanel } from "./password-panel";

export const metadata: Metadata = { title: "Settings" };

const roleLabel = { owner: "Owner", admin: "Administrator", staff: "Staff", accountant: "Accountant" } as const;

export default async function SettingsPage() {
  const viewer = await getViewer();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-muted">Your account and how you sign in.</p>
      </div>

      <section className="panel p-5 sm:p-6" aria-labelledby="profile-h">
        <h2 id="profile-h" className="font-semibold">
          Your profile
        </h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Name</dt>
            <dd className="font-medium">{viewer.user.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Email</dt>
            <dd className="font-medium break-all">{viewer.user.email}</dd>
          </div>
        </dl>
        <h3 className="mt-6 text-sm font-semibold text-muted">Your companies</h3>
        <ul className="mt-2 divide-y divide-line">
          {viewer.memberships.map((m) => (
            <li key={m.company.id} className="flex items-center gap-3 py-3">
              <CompanyBadge company={m.company} size={28} />
              <span className="flex-1 text-sm font-medium">{m.company.name}</span>
              <span className="text-xs text-muted">
                {roleLabel[m.role]}
                {m.jobTitle ? ` · ${m.jobTitle}` : ""}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">To change your name or role, ask the group owner.</p>
      </section>

      <TwoFactorPanel enabled={viewer.user.twoFactorEnabled} required={viewer.role === "owner" || viewer.role === "admin"} />
      <PasswordPanel />
    </div>
  );
}
