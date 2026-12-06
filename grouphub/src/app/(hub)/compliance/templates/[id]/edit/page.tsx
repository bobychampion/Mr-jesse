import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { loadTemplate } from "@/lib/compliance";
import { CompanyBadge } from "@/components/company-badge";
import { saveTemplate } from "../../../actions";
import { TemplateForm } from "../../template-form";

export const metadata = { title: "Change obligation" };

export default async function EditTemplatePage({ params }: PageProps<"/compliance/templates/[id]/edit">) {
  const { id } = await params;
  const found = await loadTemplate(await getViewer(), id);
  if (!found) notFound();
  const { t, company } = found;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/compliance/templates" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Dates and obligations
      </Link>
      <div>
        <p className="flex items-center gap-2 text-sm text-muted">
          <CompanyBadge company={company} size={22} /> {company.name}
        </p>
        <h1 className="mt-2 text-2xl font-bold">Change {t.name}</h1>
        <p className="mt-1 text-muted">New dates apply to items not yet filed. Filed records keep their dates.</p>
      </div>
      <TemplateForm
        action={saveTemplate.bind(null, t.id)}
        initial={{
          name: t.name,
          authority: t.authority ?? "",
          frequency: t.frequency,
          dueDay: String(t.dueDay),
          dueMonth: t.dueMonth ? String(t.dueMonth) : "",
          notes: t.notes ?? "",
          confirmed: t.confirmed,
        }}
        submitLabel="Save"
      />
    </div>
  );
}
