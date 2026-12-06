import type { Metadata } from "next";
import { getViewer } from "@/lib/viewer";
import { todayLagos } from "@/lib/document-meta";
import { createEvent } from "../actions";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: "Add to calendar" };

export default async function NewEventPage({ searchParams }: PageProps<"/calendar/new">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayLagos();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Add a meeting or event</h1>
      <EventForm action={createEvent} companies={viewer.scope.map((c) => ({ id: c.id, name: c.name }))} initial={{ startsOn: date }} submitLabel="Add to calendar" cancelHref="/calendar" />
    </div>
  );
}
