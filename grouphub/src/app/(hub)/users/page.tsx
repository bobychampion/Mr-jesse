import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, UserPlus } from "lucide-react";
import { requireSuperadmin } from "@/lib/viewer";
import { listUsers } from "@/lib/users";
import { roleLabels } from "@/lib/staff-meta";
import { timeAgo } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage() {
  const viewer = await requireSuperadmin();
  const companies = viewer.memberships.map((m) => m.company);
  const byId = new Map(companies.map((c) => [c.id, c]));
  const users = await listUsers();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Users</h1>
          <p className="mt-1 max-w-2xl text-muted">
            Everyone who can sign in to the Hub, and what they can open in each company. Only you, as superadmin, see this page.
          </p>
        </div>
        <Link href="/users/new" className="btn-primary">
          <UserPlus className="h-4 w-4" aria-hidden="true" /> Add user
        </Link>
      </div>

      <ul className="panel divide-y divide-line">
        {users.map((u) => {
          const row = (
            <>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {u.name}
                  {u.superadmin && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-white">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" /> Superadmin{u.id === viewer.user.id ? " (you)" : ""}
                    </span>
                  )}
                </span>
                <span className="block truncate text-sm text-muted">{u.email}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2 sm:justify-end">
                {u.superadmin ? (
                  <span className="text-sm text-muted">All companies</span>
                ) : u.access.length === 0 ? (
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700">No access</span>
                ) : (
                  u.access.map((a) => {
                    const c = byId.get(a.companyId);
                    return (
                      <span key={a.companyId} className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-2 py-0.5 text-xs">
                        {c && <CompanyBadge company={c} size={16} />}
                        {c?.shortName} · {roleLabels[a.role].label}
                      </span>
                    );
                  })
                )}
              </span>
              <span className="w-full text-xs text-muted sm:w-36 sm:text-right">
                {u.lastSignIn ? `Signed in ${timeAgo(u.lastSignIn)}` : "Never signed in"}
                {u.twoFactorEnabled && <span className="block">Two-step on</span>}
              </span>
            </>
          );
          return (
            <li key={u.id}>
              {u.superadmin ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">{row}</div>
              ) : (
                <Link href={`/users/${u.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 hover:bg-canvas/60 sm:px-5">
                  {row}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted">
        Staff records (job, next of kin, papers) are kept separately in Staff. An account made here doesn’t need one.
      </p>
    </div>
  );
}
