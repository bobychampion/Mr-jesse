import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { enquiry } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { clientCompanies } from "@/lib/clients";
import { canSeeEnquiry } from "@/lib/enquiries";
import { saveClient } from "../actions";
import { ClientForm } from "../forms";

export const metadata: Metadata = { title: "Add client" };

/** ?enquiry=<id> fills the form from a website enquiry and links the two. */
export default async function NewClientPage({ searchParams }: PageProps<"/clients/new">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const companies = clientCompanies(viewer).map((c) => ({ id: c.id, name: c.name }));
  if (!companies.length) redirect("/");
  const [e] = typeof sp.enquiry === "string" ? await db.select().from(enquiry).where(eq(enquiry.id, sp.enquiry)) : [];
  const from = e && canSeeEnquiry(viewer, e) && companies.some((c) => c.id === e.companyId) ? e : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Add client</h1>
        {from && <p className="mt-1 text-muted">From the website enquiry by {from.name}. They are added as the first contact person.</p>}
      </div>
      <ClientForm
        action={saveClient.bind(null, null)}
        companies={from ? companies.filter((c) => c.id === from.companyId) : companies}
        initial={from ? { name: from.organisation || from.name, email: from.organisation ? null : from.email, phone: from.organisation ? null : from.phone, companyId: from.companyId } : {}}
        enquiryId={from?.id}
        submitLabel="Add client"
        cancelHref={from ? `/enquiries/${from.id}` : "/clients"}
      />
    </div>
  );
}
