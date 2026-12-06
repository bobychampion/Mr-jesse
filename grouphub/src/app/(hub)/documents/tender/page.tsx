import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { listDocuments, manageableCompanies } from "@/lib/documents";
import { categoryLabel, expiry, todayLagos } from "@/lib/document-meta";
import { CompanyBadge } from "@/components/company-badge";
import { TenderPicker } from "./tender-picker";

export const metadata: Metadata = { title: "Tender pack" };

export default async function TenderPage({ searchParams }: PageProps<"/documents/tender">) {
  const viewer = await getViewer();
  const companies = manageableCompanies(viewer);
  if (companies.length === 0) redirect("/documents");
  const wanted = (await searchParams).company;
  const chosen = companies.length === 1 ? companies[0] : companies.find((c) => c.id === wanted);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/documents" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All documents
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Tender pack</h1>
        <p className="mt-1 text-muted">Tick the documents a tender asks for and download a cover index (PDF). Each title in it opens the scan in Google Drive. Put copies in a Drive folder for the tender and share that folder with the cover index.</p>
      </div>

      {!chosen ? (
        <section className="panel p-5 sm:p-6">
          <h2 className="font-semibold">Which company is bidding?</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {companies.map((c) => (
              <Link key={c.id} href={`/documents/tender?company=${c.id}`} className="flex items-center gap-3 rounded-xl border border-line p-4 hover:bg-canvas">
                <CompanyBadge company={c} size={32} />
                <span className="font-medium">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <TenderBody companyId={chosen.id} companyName={chosen.name} canChange={companies.length > 1} />
      )}
    </div>
  );
}

async function TenderBody({ companyId, companyName, canChange }: { companyId: string; companyName: string; canChange: boolean }) {
  const viewer = await getViewer();
  const today = todayLagos();
  const docs = (await listDocuments(viewer, [companyId])).map((r) => {
    const e = expiry(r.doc.expiresOn, today);
    return {
      id: r.doc.id,
      title: r.doc.title,
      category: categoryLabel(r.doc.category),
      expiryLabel: e.label,
      expired: e.kind === "expired",
      hasFile: Boolean(r.file),
    };
  });
  return (
    <>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        Bidding as <span className="font-semibold">{companyName}</span>
        {canChange && (
          <Link href="/documents/tender" className="text-muted underline hover:text-ink">
            change
          </Link>
        )}
      </p>
      <TenderPicker companyId={companyId} docs={docs} />
    </>
  );
}
