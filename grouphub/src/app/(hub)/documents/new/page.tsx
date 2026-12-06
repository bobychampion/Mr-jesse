import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/viewer";
import { manageableCompanies } from "@/lib/documents";
import { ACCEPT } from "@/lib/storage";
import { DocumentForm } from "../document-form";
import { createDocument } from "../actions";

export const metadata: Metadata = { title: "Add document" };

export default async function NewDocumentPage() {
  const viewer = await getViewer();
  const companies = manageableCompanies(viewer);
  if (companies.length === 0) redirect("/documents");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Add document</h1>
        <p className="mt-1 text-muted">A certificate, licence, contract or other company paper.</p>
      </div>
      <DocumentForm
        action={createDocument}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        initial={{ companyId: viewer.current?.id ?? companies[0].id }}
        withFile
        accept={ACCEPT}
        submitLabel="Save document"
        cancelHref="/documents"
      />
    </div>
  );
}
