import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { ArrowLeft, Mail, Phone, MessageCircle, ExternalLink, CheckCircle2, Handshake, ListPlus } from "lucide-react";
import { db } from "@/db/client";
import { client, company, enquiry, enquiryEvent, user } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { assignableIn, canSeeEnquiry, seesAllEnquiries } from "@/lib/enquiries";
import { statusOf, timeAgo, whatsappNumber } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";
import { usableMailboxes } from "@/lib/mail/access";
import { StatusPill } from "../status-pill";
import { canManageClients, listClients } from "@/lib/clients";
import { linkEnquiry } from "../../clients/actions";
import { LinkClientForm } from "../../clients/forms";
import { AssignSelect, NoteForm, StatusButtons } from "./controls";

const load = cache(async (id: string) => {
  const viewer = await getViewer();
  const [row] = await db.select({ e: enquiry, company }).from(enquiry).innerJoin(company, eq(enquiry.companyId, company.id)).where(eq(enquiry.id, id));
  if (!row || !canSeeEnquiry(viewer, row.e)) notFound();
  return { viewer, ...row };
});

export async function generateMetadata({ params }: PageProps<"/enquiries/[id]">): Promise<Metadata> {
  const { e } = await load((await params).id);
  return { title: `Enquiry from ${e.name}` };
}

export default async function EnquiryPage({ params, searchParams }: PageProps<"/enquiries/[id]">) {
  const { id } = await params;
  const sent = (await searchParams).sent;
  const { viewer, e, company: co } = await load(id);
  const manager = seesAllEnquiries(roleIn(viewer, e.companyId));
  const [linked] = e.clientId ? await db.select({ id: client.id, name: client.name }).from(client).where(eq(client.id, e.clientId)) : [];
  const sameCompanyClients =
    !linked && canManageClients(roleIn(viewer, e.companyId)) ? (await listClients(viewer)).filter((r) => r.c.companyId === e.companyId).map((r) => ({ id: r.c.id, name: r.c.name })) : [];
  const [events, people] = await Promise.all([
    db
      .select({ ev: enquiryEvent, by: user.name })
      .from(enquiryEvent)
      .leftJoin(user, eq(enquiryEvent.userId, user.id))
      .where(eq(enquiryEvent.enquiryId, id))
      .orderBy(asc(enquiryEvent.at)),
    assignableIn(e.companyId),
  ]);
  // Reply from inside the Hub when the viewer can send from one of this company's mailboxes.
  const canMail = (await usableMailboxes(viewer, { allCompanies: true })).some((m) => m.companyId === e.companyId);
  const nameOf = (uid: unknown) => people.find((p) => p.id === uid)?.name ?? "someone";
  const when = (d: Date) =>
    new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(d);
  const wa = whatsappNumber(e.phone);
  const firstName = e.name.split(/\s+/)[0];
  const subject = `Re: your enquiry to ${co.name}`;
  const greeting = `Dear ${firstName},\n\nThank you for contacting ${co.name}.\n\n`;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/enquiries" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All enquiries
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-muted">
            <CompanyBadge company={co} size={22} /> {co.name} · {e.typeLabel}
          </div>
          <h1 className="mt-2 text-2xl font-bold break-words">
            {e.name}
            {e.organisation && <span className="font-normal text-muted"> · {e.organisation}</span>}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Received {when(e.createdAt)} ({timeAgo(e.createdAt)})
          </p>
        </div>
        <StatusPill status={e.status} />
      </div>

      {sent && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Your reply was sent{sent === "nocopy" ? " (a copy could not be saved in Sent)" : " and saved in Sent"}. It is in the timeline below.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="panel p-5 sm:p-6" aria-label="Message">
            <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">{e.message}</p>
            {e.sourceUrl && (
              <p className="mt-4 border-t border-line pt-3 text-xs text-muted">
                Sent from{" "}
                <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                  {e.sourceUrl.replace(/^https?:\/\//, "")} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </p>
            )}
          </section>

          <section className="flex flex-wrap gap-2" aria-label="Reply">
            {canMail ? (
              <Link href={`/mail/compose?enquiry=${e.id}`} className="btn-primary">
                <Mail className="h-4 w-4" aria-hidden="true" /> Reply by email
              </Link>
            ) : (
              <a href={`mailto:${e.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(greeting)}`} className="btn-primary">
                <Mail className="h-4 w-4" aria-hidden="true" /> Reply by email
              </a>
            )}
            {e.phone && (
              <a href={`tel:${e.phone.replace(/[^\d+]/g, "")}`} className="btn-ghost">
                <Phone className="h-4 w-4" aria-hidden="true" /> Call
              </a>
            )}
            {wa && (
              <a href={`https://wa.me/${wa}?text=${encodeURIComponent(greeting)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
              </a>
            )}
          </section>
          {!canMail && (
            <p className="-mt-3 text-xs text-muted">This opens your email app. Once {co.shortName}’s mailbox is connected in the Hub, replies go from the company address and are kept here.</p>
          )}

          <section className="panel p-5 sm:p-6" aria-labelledby="progress-h">
            <h2 id="progress-h" className="font-semibold">
              Progress
            </h2>
            <div className="mt-3">
              <StatusButtons id={e.id} status={e.status} manager={manager} />
            </div>
            <ol className="mt-6 space-y-4 border-l border-line pl-5">
              <li className="relative text-sm">
                <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-blue-500 ring-4 ring-white" aria-hidden="true" />
                <p>
                  <span className="font-medium">Received</span> from the website
                </p>
                <p className="text-xs text-muted">{when(e.createdAt)}</p>
              </li>
              {events.map(({ ev, by }) => (
                <li key={ev.id} className="relative text-sm">
                  <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full bg-gray-300 ring-4 ring-white" aria-hidden="true" />
                  {ev.kind === "email" ? (
                    <div className="rounded-lg border border-line p-3">
                      <p className="text-xs text-muted">
                        <Mail className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
                        Emailed from {(ev.meta as { from?: string }).from} · {(ev.meta as { subject?: string }).subject}
                      </p>
                      <p className="mt-2 line-clamp-6 break-words whitespace-pre-wrap">{ev.body}</p>
                    </div>
                  ) : ev.kind === "note" ? (
                    <div className="rounded-lg bg-canvas p-3">
                      <p className="break-words whitespace-pre-wrap">{ev.body}</p>
                    </div>
                  ) : ev.kind === "status" ? (
                    <p>
                      Marked <span className="font-medium">{statusOf((ev.meta as { to: never }).to).label.toLowerCase()}</span>
                    </p>
                  ) : (
                    <p>{(ev.meta as { to: string | null }).to ? <>Handed to <span className="font-medium">{nameOf((ev.meta as { to: string }).to)}</span></> : "Unassigned"}</p>
                  )}
                  <p className="mt-1 text-xs text-muted">
                    {by ?? "Someone"} · {when(ev.at)}
                  </p>
                </li>
              ))}
            </ol>
            <div className="mt-6">
              <NoteForm id={e.id} />
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="panel p-5" aria-labelledby="contact-h">
            <h2 id="contact-h" className="font-semibold">
              Contact
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-muted">Email</dt>
                <dd className="font-medium break-all">
                  <a href={`mailto:${e.email}`} className="hover:underline">
                    {e.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted">Phone</dt>
                <dd className="font-medium">{e.phone ? <a href={`tel:${e.phone.replace(/[^\d+]/g, "")}`}>{e.phone}</a> : "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Organisation</dt>
                <dd className="font-medium">{e.organisation || "—"}</dd>
              </div>
            </dl>
          </section>
          <section className="panel p-5" aria-labelledby="handler-h">
            <h2 id="handler-h" className="font-semibold">
              Handled by
            </h2>
            <div className="mt-3">
              {manager ? (
                <AssignSelect id={e.id} value={e.assignedTo ?? ""} people={people} />
              ) : (
                <p className="text-sm font-medium">{e.assignedTo ? nameOf(e.assignedTo) : "Nobody yet"}</p>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">The person you choose sees this enquiry in their own Enquiries list.</p>
          </section>
          <section className="panel p-5" aria-labelledby="next-h">
            <h2 id="next-h" className="font-semibold">
              Next steps
            </h2>
            <div className="mt-3 space-y-3">
              <Link href={`/tasks/new?company=${e.companyId}&link=/enquiries/${e.id}&label=${encodeURIComponent(`Enquiry from ${e.name}`)}`} className="btn-ghost w-full">
                <ListPlus className="h-4 w-4" aria-hidden="true" /> Make a task
              </Link>
              {canManageClients(roleIn(viewer, e.companyId)) &&
                (linked ? (
                  <Link href={`/clients/${linked.id}`} className="btn-ghost w-full">
                    <Handshake className="h-4 w-4" aria-hidden="true" /> Client: {linked.name}
                  </Link>
                ) : (
                  <>
                    <Link href={`/clients/new?enquiry=${e.id}`} className="btn-primary w-full">
                      <Handshake className="h-4 w-4" aria-hidden="true" /> Turn into client
                    </Link>
                    {sameCompanyClients.length > 0 && <LinkClientForm action={linkEnquiry.bind(null, e.id)} clients={sameCompanyClients} />}
                  </>
                ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
