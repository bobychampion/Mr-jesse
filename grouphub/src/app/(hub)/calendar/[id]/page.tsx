import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Pencil, Trash2 } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { loadEvent } from "@/lib/calendar";
import { dateRange } from "@/lib/leave-meta";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "@/components/action-button";
import { deleteEvent, updateEvent } from "../actions";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: "Calendar" };

export default async function EventPage({ params, searchParams }: PageProps<"/calendar/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const found = await loadEvent(await getViewer(), id);
  if (!found) notFound();
  const { e, company, by, canEdit } = found;

  if (sp.edit && canEdit) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold">Edit</h1>
        <EventForm action={updateEvent.bind(null, id)} initial={e} submitLabel="Save" cancelHref={`/calendar/${id}`} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/calendar?m=${e.startsOn.slice(0, 7)}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Calendar
      </Link>
      <div className="panel p-5 sm:p-6">
        <p className="flex items-center gap-2 text-sm text-muted">
          <CompanyBadge company={company} size={22} /> {company.name}
        </p>
        <h1 className="mt-3 text-2xl font-bold break-words">{e.title}</h1>
        <p className="mt-2 font-medium">
          {dateRange(e.startsOn, e.endsOn ?? e.startsOn)}
          {e.startsAt && ` at ${e.startsAt}`}
        </p>
        {e.location && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="h-4 w-4" aria-hidden="true" /> {e.location}
          </p>
        )}
        {e.notes && <p className="mt-4 text-sm whitespace-pre-wrap">{e.notes}</p>}
        <p className="mt-4 text-xs text-muted">Added by {by ?? "someone"}</p>
        {canEdit && (
          <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
            <Link href={`/calendar/${id}?edit=1`} className="btn-ghost">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </Link>
            <ActionButton action={deleteEvent.bind(null, id)} confirmText="Remove this from the calendar?" className="btn-ghost text-red-700 hover:bg-red-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Remove
            </ActionButton>
          </div>
        )}
      </div>
    </div>
  );
}
