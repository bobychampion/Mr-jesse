import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, inArray } from "drizzle-orm";
import { ArrowLeft, CheckCircle2, CircleAlert, Pencil, Plus } from "lucide-react";
import { db } from "@/db/client";
import { obligationTemplate } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { complianceCompanies, ensureTemplates } from "@/lib/compliance";
import { frequencyLabel, ruleText } from "@/lib/compliance-meta";
import { CompanyBadge } from "@/components/company-badge";
import { confirmTemplate, toggleTemplate } from "../actions";
import { ActionButton } from "./buttons";

export const metadata = { title: "Dates and obligations" };

export default async function TemplatesPage({ searchParams }: PageProps<"/compliance/templates">) {
  const viewer = await getViewer();
  const companies = complianceCompanies(viewer);
  if (!companies.length) redirect("/");
  const sp = await searchParams;
  await ensureTemplates(companies.map((c) => c.id));
  const templates = await db
    .select()
    .from(obligationTemplate)
    .where(
      inArray(
        obligationTemplate.companyId,
        companies.map((c) => c.id),
      ),
    )
    .orderBy(asc(obligationTemplate.frequency), asc(obligationTemplate.name));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/compliance" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Tax &amp; compliance
      </Link>
      {sp.saved && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Saved. Dates on items not yet filed were updated.</p>}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Dates and obligations</h1>
          <p className="mt-1 max-w-2xl text-muted">
            What each company has to file or pay, and when. These started from the usual Nigerian rules; the accountant should check each one and tick it as confirmed.
          </p>
        </div>
        <Link href="/compliance/templates/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> Add obligation
        </Link>
      </div>

      {companies.map((c) => {
        const list = templates.filter((t) => t.companyId === c.id);
        return (
          <section key={c.id} aria-labelledby={`co-${c.id}`}>
            <h2 id={`co-${c.id}`} className="flex items-center gap-2 font-semibold">
              <CompanyBadge company={c} size={24} /> {c.name}
            </h2>
            <ul className="panel mt-3 divide-y divide-line">
              {list.map((t) => (
                <li key={t.id} className={`flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5 ${t.active ? "" : "bg-gray-50/70"}`}>
                  <div className="min-w-0 flex-1 basis-64">
                    <p className={`font-medium ${t.active ? "" : "text-muted line-through"}`}>{t.name}</p>
                    <p className="text-sm text-muted">
                      {frequencyLabel[t.frequency]} · {ruleText(t)}
                      {t.authority && ` · ${t.authority}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!t.active ? (
                      <span className="text-sm text-muted">Switched off</span>
                    ) : t.confirmed ? (
                      <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Confirmed
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1 text-sm text-amber-800">
                          <CircleAlert className="h-4 w-4" aria-hidden="true" /> To check
                        </span>
                        <ActionButton action={confirmTemplate.bind(null, t.id)} label="Date is right" busy="Saving…" className="btn-ghost py-1.5 text-sm" />
                      </>
                    )}
                    <Link href={`/compliance/templates/${t.id}/edit`} className="btn-ghost py-1.5 text-sm" aria-label={`Change ${t.name}`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Change
                    </Link>
                    <ActionButton
                      action={toggleTemplate.bind(null, t.id)}
                      label={t.active ? "Switch off" : "Switch on"}
                      busy="Saving…"
                      className="btn-ghost py-1.5 text-sm"
                      question={
                        t.active ? `Switch off ${t.name} for ${c.shortName}? Items not yet filed are hidden and no new ones are made. Filed records stay.` : undefined
                      }
                    />
                  </div>
                </li>
              ))}
              {list.length === 0 && <li className="px-5 py-6 text-sm text-muted">No obligations yet.</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
