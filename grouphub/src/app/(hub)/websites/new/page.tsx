import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { siteCompanies } from "@/lib/sites";
import { DEFAULT_HOSTING } from "@/lib/site-meta";
import { saveSite } from "../actions";
import { SiteForm } from "../site-form";

export const metadata = { title: "Add a website" };

export default async function NewSitePage() {
  const viewer = await getViewer();
  const companies = siteCompanies(viewer);
  if (!companies.length) redirect("/");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/websites" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Websites &amp; domains
      </Link>
      <div>
        <h1 className="text-2xl font-bold">Add a website</h1>
        <p className="mt-1 text-muted">The Hub starts checking it straight away.</p>
      </div>
      <SiteForm
        action={saveSite.bind(null, null)}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        initial={{ companyId: viewer.current?.id ?? companies[0].id, ...DEFAULT_HOSTING }}
        submitLabel="Add website"
      />
    </div>
  );
}
