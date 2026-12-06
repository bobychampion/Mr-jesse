import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { loadSite } from "@/lib/sites";
import { formatDate } from "@/lib/document-meta";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "../../../compliance/templates/buttons";
import { removeSite, saveSite } from "../../actions";
import { SiteForm } from "../../site-form";

export const metadata = { title: "Edit website" };

export default async function EditSitePage({ params }: PageProps<"/websites/[id]/edit">) {
  const { id } = await params;
  const found = await loadSite(await getViewer(), id);
  if (!found) notFound();
  const { s, company } = found;
  const registry = s.check?.registry?.expiresOn;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/websites" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Websites &amp; domains
      </Link>
      <div>
        <p className="flex items-center gap-2 text-sm text-muted">
          <CompanyBadge company={company} size={22} /> {company.name}
        </p>
        <h1 className="mt-2 text-2xl font-bold">{s.domain}</h1>
        <p className="mt-1 text-muted">These details are for the Hub’s reminders only. Nothing here changes the website or the Namecheap account.</p>
      </div>
      <SiteForm
        action={saveSite.bind(null, s.id)}
        initial={{
          domain: s.domain,
          registrar: s.registrar ?? "",
          hostingProvider: s.hostingProvider ?? "",
          hostingServer: s.hostingServer ?? "",
          hostingRenewsOn: s.hostingRenewsOn ?? "",
          domainExpiresOn: s.domainExpiresOn ?? "",
          notes: s.notes ?? "",
        }}
        registryDate={registry ? formatDate(registry) : undefined}
        submitLabel="Save"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line p-4 text-sm">
        <p className="text-muted">Stop checking this website and remove it from the Hub. The website itself is not affected.</p>
        <ActionButton action={removeSite.bind(null, s.id)} label="Remove from the Hub" busy="Removing…" className="btn-ghost text-red-700" question={`Remove ${s.domain} from the Hub? The website itself is not affected.`} />
      </div>
    </div>
  );
}
