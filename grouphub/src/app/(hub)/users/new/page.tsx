import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireSuperadmin } from "@/lib/viewer";
import { createUser } from "../actions";
import { NewUserForm } from "../forms";

export const metadata: Metadata = { title: "Add user" };

export default async function NewUserPage() {
  const viewer = await requireSuperadmin();
  const companies = viewer.memberships.map((m) => ({ id: m.company.id, name: m.company.name }));
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/users" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Users
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Add user</h1>
        <p className="mt-1 text-muted">The Hub makes a temporary password, shown once. They change it in Settings after their first sign-in.</p>
      </div>
      <NewUserForm action={createUser} companies={companies} />
    </div>
  );
}
