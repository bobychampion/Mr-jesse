"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { activity, event } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { loadEvent } from "@/lib/calendar";
import type { FormState } from "@/components/form-bits";

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();

function read(form: FormData) {
  const title = str(form, "title");
  const startsOn = str(form, "startsOn");
  const endsOn = str(form, "endsOn") || startsOn;
  const startsAt = str(form, "startsAt") || null;
  if (title.length < 2) return { error: "Give it a title." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(endsOn)) return { error: "Choose the date." };
  if (endsOn < startsOn) return { error: "The last day is before the first day." };
  if (startsAt && !/^\d{2}:\d{2}$/.test(startsAt)) return { error: "Choose a valid time." };
  return {
    data: { title: title.slice(0, 200), startsOn, endsOn, startsAt, location: str(form, "location").slice(0, 200) || null, notes: str(form, "notes").slice(0, 2000) || null },
  };
}

export async function createEvent(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const companyId = str(form, "companyId");
  if (!roleIn(viewer, companyId)) return { error: "Choose one of your companies.", fields: echo(form) };
  const r = read(form);
  if (!r.data) return { error: r.error, fields: echo(form) };
  await db.insert(event).values({ ...r.data, companyId, createdBy: viewer.user.id });
  await db.insert(activity).values({ userId: viewer.user.id, companyId, action: "event.add", target: r.data.title, meta: {} });
  revalidatePath("/calendar");
  redirect(`/calendar?m=${r.data.startsOn.slice(0, 7)}&added=1`);
}

export async function updateEvent(id: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const found = await loadEvent(viewer, id);
  if (!found?.canEdit) return { error: "You can’t change this." };
  const r = read(form);
  if (!r.data) return { error: r.error, fields: echo(form) };
  await db.update(event).set(r.data).where(eq(event.id, id));
  revalidatePath("/calendar");
  redirect(`/calendar/${id}`);
}

export async function deleteEvent(id: string) {
  const viewer = await getViewer();
  const found = await loadEvent(viewer, id);
  if (!found?.canEdit) return;
  await db.delete(event).where(eq(event.id, id));
  revalidatePath("/calendar");
  redirect(`/calendar?m=${found.e.startsOn.slice(0, 7)}`);
}
