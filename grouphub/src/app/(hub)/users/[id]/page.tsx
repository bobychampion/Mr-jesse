import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSuperadmin } from "@/lib/viewer";
import { loadUser } from "@/lib/users";
import { timeAgo } from "@/lib/enquiry-meta";
import { resetUserPassword, resetUserTwoFactor, saveUser } from "../actions";
import { AccountButton, EditUserForm } from "../forms";

export const metadata: Metadata = { title: "User" };

export default async function UserPage({ params }: PageProps<"/users/[id]">) {
  const { id } = await params;
  const viewer = await requireSuperadmin();
  const u = await loadUser(id);
  if (!u) notFound();
  if (u.superadmin) redirect("/settings");
  const companies = viewer.memberships.map((m) => ({ id: m.company.id, name: m.company.name }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/users" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Users
      </Link>
      <div>
        <h1 className="text-2xl font-bold break-words">{u.name}</h1>
        <p className="mt-1 text-muted">
          {u.lastSignIn ? `Last signed in ${timeAgo(u.lastSignIn)}` : "Has not signed in yet"} · Two-step sign-in {u.twoFactorEnabled ? "on" : "off"}
        </p>
      </div>

      <EditUserForm
        action={saveUser.bind(null, id)}
        companies={companies}
        initial={{ name: u.name, email: u.email, access: Object.fromEntries(u.access.map((a) => [a.companyId, a.role])) }}
      />

      <section className="panel space-y-3 p-5 sm:p-6" aria-labelledby="pw-h">
        <h2 id="pw-h" className="font-semibold">
          Password
        </h2>
        <p className="text-sm text-muted">If they’ve forgotten it, give them a new temporary one. Their old password stops working and they’re signed out everywhere.</p>
        <AccountButton
          action={resetUserPassword.bind(null, id)}
          label="Reset password"
          pendingLabel="Resetting…"
          confirmText={`Give ${u.name} a new temporary password? Their current password stops working and they are signed out everywhere.`}
        />
      </section>

      {u.twoFactorEnabled && (
        <section className="panel space-y-3 p-5 sm:p-6" aria-labelledby="tf-h">
          <h2 id="tf-h" className="font-semibold">
            Two-step sign-in
          </h2>
          <p className="text-sm text-muted">Only if they’ve lost their phone and their backup codes. They can turn it on again in Settings.</p>
          <AccountButton
            action={resetUserTwoFactor.bind(null, id)}
            label="Turn off two-step sign-in"
            pendingLabel="Turning off…"
            confirmText={`Turn off two-step sign-in for ${u.name}? Only do this if you have checked it is really them.`}
          />
        </section>
      )}
    </div>
  );
}
