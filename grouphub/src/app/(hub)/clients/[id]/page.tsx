import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArrowLeft, FileText, Globe, Mail, MapPin, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { loadClient } from "@/lib/clients";
import { naira } from "@/lib/compliance-meta";
import { formatDate } from "@/lib/document-meta";
import { timeAgo } from "@/lib/enquiry-meta";
import { dateRange } from "@/lib/leave-meta";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "@/components/action-button";
import { StatusPill } from "../../enquiries/status-pill";
import { addContact, archiveClient, removeContact, saveClient, saveContract } from "../actions";
import { ClientForm, ContactForm, ContractForm } from "../forms";

export const metadata: Metadata = { title: "Client" };

const contractStatus: Record<string, { label: string; style: string }> = {
  draft: { label: "Being agreed", style: "bg-amber-50 text-amber-800 ring-amber-200" },
  active: { label: "Running", style: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  completed: { label: "Completed", style: "bg-gray-50 text-gray-700 ring-gray-200" },
  cancelled: { label: "Cancelled", style: "bg-red-50 text-red-700 ring-red-200" },
};

export default async function ClientPage({ params, searchParams }: PageProps<"/clients/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const found = await loadClient(await getViewer(), id);
  if (!found) notFound();
  const { c, company, contacts, contracts, enquiries } = found;

  if (sp.edit) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold">Edit client</h1>
        <ClientForm action={saveClient.bind(null, id)} initial={c} submitLabel="Save" cancelHref={`/clients/${id}`} />
      </div>
    );
  }
  const editing = typeof sp.contract === "string" ? contracts.find((k) => k.id === sp.contract) : undefined;
  const total = contracts.filter((k) => k.status !== "cancelled").reduce((n, k) => n + (k.valueKobo ?? 0), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/clients" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Clients
      </Link>
      {sp.added && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Client added.</p>}

      <div className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm text-muted">
              <CompanyBadge company={company} size={22} /> Client of {company.shortName}
              {c.sector && ` · ${c.sector}`}
            </p>
            <h1 className="mt-2 text-2xl font-bold break-words">{c.name}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/clients/${id}?edit=1`} className="btn-ghost">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </Link>
            <Link href={`/tasks/new?company=${c.companyId}&link=/clients/${id}&label=${encodeURIComponent(c.name)}`} className="btn-ghost">
              <Plus className="h-4 w-4" aria-hidden="true" /> Task
            </Link>
          </div>
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {c.phone && (
            <li className="flex items-center gap-1.5">
              <Phone className="h-4 w-4 text-muted" aria-hidden="true" />
              <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">
                {c.phone}
              </a>
            </li>
          )}
          {c.email && (
            <li className="flex items-center gap-1.5">
              <Mail className="h-4 w-4 text-muted" aria-hidden="true" />
              <Link href={`/mail/compose?to=${encodeURIComponent(c.email)}`} className="hover:underline">
                {c.email}
              </Link>
            </li>
          )}
          {c.website && (
            <li className="flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-muted" aria-hidden="true" />
              <a href={/^https?:/.test(c.website) ? c.website : `https://${c.website}`} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {c.website.replace(/^https?:\/\//, "")}
              </a>
            </li>
          )}
          {c.address && (
            <li className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-muted" aria-hidden="true" /> {c.address}
            </li>
          )}
        </ul>
        {c.notes && <p className="mt-4 text-sm whitespace-pre-wrap text-muted">{c.notes}</p>}
      </div>

      <section className="panel p-5 sm:p-6" aria-labelledby="people-h">
        <h2 id="people-h" className="font-semibold">
          People
        </h2>
        {contacts.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
            {contacts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span className="font-medium">{p.name}</span>
                {p.role && <span className="text-muted">{p.role}</span>}
                {p.phone && (
                  <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="text-muted hover:text-ink hover:underline">
                    {p.phone}
                  </a>
                )}
                {p.email && (
                  <Link href={`/mail/compose?to=${encodeURIComponent(p.email)}`} className="text-muted hover:text-ink hover:underline">
                    {p.email}
                  </Link>
                )}
                <ActionButton action={removeContact.bind(null, id, p.id)} confirmText={`Remove ${p.name}?`} className="ml-auto rounded-md p-1.5 text-muted hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="h-4 w-4" aria-label={`Remove ${p.name}`} />
                </ActionButton>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <ContactForm action={addContact.bind(null, id)} />
        </div>
      </section>

      <section id="contracts" className="panel scroll-mt-6 p-5 sm:p-6" aria-labelledby="contracts-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="contracts-h" className="font-semibold">
            Contracts
          </h2>
          {total > 0 && <p className="text-sm text-muted">Total value {naira(total)}</p>}
        </div>
        {contracts.length > 0 && (
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
            {contracts.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{k.title}</span>
                  <span className="text-muted">
                    {[k.startsOn && k.endsOn ? dateRange(k.startsOn, k.endsOn) : k.endsOn ? `Ends ${formatDate(k.endsOn)}` : k.startsOn ? `From ${formatDate(k.startsOn)}` : null, k.valueKobo ? naira(k.valueKobo) : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${contractStatus[k.status].style}`}>{contractStatus[k.status].label}</span>
                {k.driveUrl && (
                  <a href={k.driveUrl} target="_blank" rel="noopener noreferrer" className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label="Open the contract in Drive">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                <Link href={`/clients/${id}?contract=${k.id}#contract-form`} className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink" aria-label={`Edit ${k.title}`}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div id="contract-form" className="mt-5 scroll-mt-6 border-t border-line pt-5">
          <h3 className="mb-4 text-sm font-semibold">{editing ? `Edit “${editing.title}”` : "Add a contract"}</h3>
          <ContractForm
            key={editing?.id ?? "new"}
            action={saveContract.bind(null, id, editing?.id ?? null)}
            initial={editing ? { ...editing, value: editing.valueKobo ? String(editing.valueKobo / 100) : "" } : undefined}
            cancelHref={editing ? `/clients/${id}#contracts` : undefined}
          />
        </div>
      </section>

      <section className="panel p-5 sm:p-6" aria-labelledby="enq-h">
        <h2 id="enq-h" className="font-semibold">
          Website enquiries
        </h2>
        {enquiries.length === 0 ? (
          <p className="mt-2 text-sm text-muted">None linked. Open an enquiry and choose “Turn into client” or link it to this client.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {enquiries.map((e) => (
              <li key={e.id}>
                <Link href={`/enquiries/${e.id}`} className="flex flex-wrap items-center gap-3 py-2.5 text-sm hover:opacity-80">
                  <span className="font-medium">{e.name}</span>
                  <span className="text-muted">{e.typeLabel}</span>
                  <span className="ml-auto flex items-center gap-2">
                    <StatusPill status={e.status} /> <span className="text-xs text-muted">{timeAgo(e.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex justify-end">
        <ActionButton action={archiveClient.bind(null, id)} confirmText={`Archive ${c.name}? It leaves the list; contracts and history are kept.`} className="btn-ghost text-muted">
          <Archive className="h-4 w-4" aria-hidden="true" /> Archive client
        </ActionButton>
      </div>
    </div>
  );
}
