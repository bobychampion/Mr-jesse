import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { staffCompanies } from "@/lib/staff";
import { saveStaff } from "../actions";
import { StaffForm } from "../staff-form";

export const metadata = { title: "Add a person" };

export default async function NewStaffPage() {
  const viewer = await getViewer();
  const companies = staffCompanies(viewer);
  if (!companies.length) redirect("/");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/staff" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Staff
      </Link>
      <h1 className="text-2xl font-bold">Add a person</h1>
      <StaffForm
        action={saveStaff.bind(null, null)}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        initial={{ companyId: viewer.current?.id ?? companies[0].id }}
        submitLabel="Add to staff"
        cancelHref="/staff"
      />
    </div>
  );
}
