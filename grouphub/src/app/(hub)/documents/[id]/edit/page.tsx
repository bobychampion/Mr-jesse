import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DocumentForm } from "../../document-form";
import { updateDocument } from "../../actions";
import { loadDocument } from "../load";

export const metadata: Metadata = { title: "Edit document" };

export default async function EditDocumentPage({ params }: PageProps<"/documents/[id]/edit">) {
  const { id } = await params;
  const { doc, company, canEdit } = await loadDocument(id);
  if (!canEdit) redirect(`/documents/${id}`);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Edit document</h1>
        <p className="mt-1 text-muted">{company.name}. To replace the file with a renewed copy, use “Upload renewed copy” on the document page instead.</p>
      </div>
      <DocumentForm
        action={updateDocument.bind(null, id)}
        initial={{
          category: doc.category,
          title: doc.title,
          issuer: doc.issuer ?? "",
          number: doc.number ?? "",
          issuedOn: doc.issuedOn ?? "",
          expiresOn: doc.expiresOn ?? "",
          notes: doc.notes ?? "",
          shared: doc.shared,
        }}
        submitLabel="Save changes"
        cancelHref={`/documents/${id}`}
      />
    </div>
  );
}
