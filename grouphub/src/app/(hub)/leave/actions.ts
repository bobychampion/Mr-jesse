"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { activity, leaveRequest, user } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { isManager } from "@/lib/tasks";
import { dateRange, leaveKinds } from "@/lib/leave-meta";
import { todayLagos } from "@/lib/document-meta";
import type { FormState } from "@/components/form-bits";

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

export async function requestLeave(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const companyId = str(form, "companyId");
  if (!roleIn(viewer, companyId)) return { error: "Choose your company.", fields: echo(form) };
  const kind = str(form, "kind");
  if (!leaveKinds.some((k) => k.id === kind)) return { error: "Choose the kind of leave.", fields: echo(form) };
  const startsOn = str(form, "startsOn");
  const endsOn = str(form, "endsOn") || startsOn;
  if (!isDate(startsOn) || !isDate(endsOn)) return { error: "Choose the first and last day.", fields: echo(form) };
  if (endsOn < startsOn) return { error: "The last day is before the first day.", fields: echo(form) };
  // Sick leave is often recorded afterwards; anything else is asked for ahead.
  if (kind !== "sick" && endsOn < todayLagos()) return { error: "Those days have passed. For sick leave, choose “Sick leave”.", fields: echo(form) };
  const reason = str(form, "reason").slice(0, 1000) || null;
  await db.insert(leaveRequest).values({ companyId, userId: viewer.user.id, kind, startsOn, endsOn, reason });
  await db.insert(activity).values({ userId: viewer.user.id, companyId, action: "leave.request", target: dateRange(startsOn, endsOn), meta: {} });
  revalidatePath("/leave");
  redirect("/leave?sent=1");
}

async function decidable(id: string) {
  const viewer = await getViewer();
  const [l] = await db.select().from(leaveRequest).where(eq(leaveRequest.id, id));
  if (!l || l.status !== "pending" || !isManager(roleIn(viewer, l.companyId))) return null;
  return { viewer, l };
}

export async function decideLeave(id: string, approve: boolean, _: FormState, form: FormData): Promise<FormState> {
  const found = await decidable(id);
  if (!found) return { error: "This request has already been decided or you can’t decide it." };
  const { viewer, l } = found;
  const note = str(form, "note").slice(0, 500) || null;
  if (!approve && !note) return { error: "Say why, so they know what to change." };
  await db
    .update(leaveRequest)
    .set({ status: approve ? "approved" : "declined", decidedBy: viewer.user.id, decidedAt: new Date(), decisionNote: note })
    .where(eq(leaveRequest.id, id));
  const [who] = await db.select({ name: user.name }).from(user).where(eq(user.id, l.userId));
  await db.insert(activity).values({ userId: viewer.user.id, companyId: l.companyId, action: approve ? "leave.approve" : "leave.decline", target: who?.name ?? "", meta: { leaveId: id } });
  revalidatePath("/leave");
  revalidatePath("/");
  return undefined;
}

/** Cancel your own request (before it ends). */
export async function cancelLeave(id: string) {
  const viewer = await getViewer();
  const [l] = await db.select().from(leaveRequest).where(eq(leaveRequest.id, id));
  if (!l || l.userId !== viewer.user.id || !["pending", "approved"].includes(l.status) || l.endsOn < todayLagos()) return;
  await db.update(leaveRequest).set({ status: "cancelled" }).where(eq(leaveRequest.id, id));
  revalidatePath("/leave");
}
