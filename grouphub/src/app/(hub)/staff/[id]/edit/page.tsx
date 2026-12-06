import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { loadStaff } from "@/lib/staff";
import { saveStaff } from "../../actions";
import { StaffForm } from "../../staff-form";

export const metadata = { title: "Edit staff record" };

export default async function EditStaffPage({ params }: PageProps<"/staff/[id]/edit">) {
  const { id } = await params;
  const found = await loadStaff(await getViewer(), id);
  if (!found) notFound();
  const { s } = found;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={`/staff/${id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {s.name}
      </Link>
      <h1 className="text-2xl font-bold">Edit staff record</h1>
      <StaffForm
        action={saveStaff.bind(null, id)}
        initial={{
          name: s.name,
          jobTitle: s.jobTitle ?? "",
          department: s.department ?? "",
          phone: s.phone ?? "",
          email: s.email ?? "",
          startDate: s.startDate ?? "",
          birthday: s.birthday ?? "",
          nextOfKinName: s.nextOfKinName ?? "",
          nextOfKinPhone: s.nextOfKinPhone ?? "",
          notes: s.notes ?? "",
        }}
        hasPhoto={Boolean(s.photoPath)}
        submitLabel="Save changes"
        cancelHref={`/staff/${id}`}
      />
    </div>
  );
}
