import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { complianceCompanies } from "@/lib/compliance";
import { saveTemplate } from "../../actions";
import { TemplateForm } from "../template-form";

export const metadata = { title: "Add obligation" };

export default async function NewTemplatePage() {
  const viewer = await getViewer();
  const companies = complianceCompanies(viewer);
  if (!companies.length) redirect("/");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/compliance/templates" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Dates and obligations
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Add obligation</h1>
        <p className="mt-1 text-muted">Something a company files or pays on a regular date, such as a levy or permit fee.</p>
      </div>
      <TemplateForm
        action={saveTemplate.bind(null, null)}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        initial={{ companyId: viewer.current?.id ?? companies[0].id, frequency: "monthly" }}
        submitLabel="Add obligation"
      />
    </div>
  );
}
