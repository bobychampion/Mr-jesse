"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { activity, membership, task, taskComment, taskStatusEnum, type TaskStatus } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { isManager, loadTask } from "@/lib/tasks";
import type { FormState } from "@/components/form-bits";

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const str = (form: FormData, k: string) => String(form.get(k) ?? "").trim();

const details = z.object({
  title: z.string().min(2, "Say what needs doing").max(200),
  notes: z.string().max(4000).transform((v) => v || null),
  dueOn: z
    .string()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Choose a valid date")
    .transform((v) => v || null),
  assignedTo: z.string().transform((v) => v || null),
  urgent: z.boolean(),
  linkHref: z
    .string()
    .refine((v) => v === "" || /^\/[a-z]/.test(v), "Bad link")
    .transform((v) => v || null),
  linkLabel: z.string().max(200).transform((v) => v || null),
});

function read(form: FormData) {
  return details.safeParse({
    title: str(form, "title"),
    notes: str(form, "notes"),
    dueOn: str(form, "dueOn"),
    assignedTo: str(form, "assignedTo"),
    urgent: form.get("urgent") === "on",
    linkHref: str(form, "linkHref"),
    linkLabel: str(form, "linkLabel"),
  });
}

async function isMember(userId: string, companyId: string) {
  const [m] = await db.select({ id: membership.id }).from(membership).where(and(eq(membership.userId, userId), eq(membership.companyId, companyId)));
  return Boolean(m);
}

const log = (userId: string, companyId: string, action: string, target: string, taskId: string) =>
  db.insert(activity).values({ userId, companyId, action, target, meta: { taskId } });

export async function createTask(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const companyId = str(form, "companyId");
  if (!roleIn(viewer, companyId)) return { error: "Choose one of your companies.", fields: echo(form) };
  const parsed = read(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: echo(form) };
  const d = parsed.data;
  if (d.assignedTo && !(await isMember(d.assignedTo, companyId))) return { error: "That person isn’t in this company.", fields: echo(form) };
  const [row] = await db
    .insert(task)
    .values({ ...d, companyId, createdBy: viewer.user.id })
    .returning({ id: task.id });
  await log(viewer.user.id, companyId, "task.add", d.title, row.id);
  revalidatePath("/tasks");
  redirect(str(form, "back") === "board" ? "/tasks?added=1" : `/tasks/${row.id}`);
}

export async function updateTask(id: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const found = await loadTask(viewer, id);
  if (!found?.canEdit) return { error: "You can’t change this task." };
  const parsed = read(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message, fields: echo(form) };
  const d = parsed.data;
  if (d.assignedTo && !(await isMember(d.assignedTo, found.t.companyId))) return { error: "That person isn’t in this company.", fields: echo(form) };
  await db.update(task).set(d).where(eq(task.id, id));
  await log(viewer.user.id, found.t.companyId, "task.update", d.title, id);
  revalidatePath("/tasks");
  redirect(`/tasks/${id}`);
}

export async function setTaskStatus(id: string, status: TaskStatus) {
  if (!taskStatusEnum.enumValues.includes(status)) return;
  const viewer = await getViewer();
  const found = await loadTask(viewer, id);
  if (!found?.canEdit || found.t.status === status) return;
  await db
    .update(task)
    .set({ status, completedAt: status === "done" ? new Date() : null })
    .where(eq(task.id, id));
  if (status === "done") await log(viewer.user.id, found.t.companyId, "task.done", found.t.title, id);
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
  revalidatePath("/");
}

/** Take an unassigned task. */
export async function takeTask(id: string) {
  const viewer = await getViewer();
  const found = await loadTask(viewer, id);
  if (!found || found.t.assignedTo) return;
  await db.update(task).set({ assignedTo: viewer.user.id }).where(eq(task.id, id));
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${id}`);
}

export async function addTaskComment(id: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  const found = await loadTask(viewer, id);
  if (!found) return { error: "Not found." };
  const body = str(form, "body");
  if (!body) return { error: "Write something first." };
  if (body.length > 4000) return { error: "That is too long.", fields: echo(form) };
  await db.insert(taskComment).values({ taskId: id, userId: viewer.user.id, body });
  revalidatePath(`/tasks/${id}`);
  return undefined;
}

export async function deleteTask(id: string) {
  const viewer = await getViewer();
  const found = await loadTask(viewer, id);
  if (!found || !(isManager(roleIn(viewer, found.t.companyId)) || found.t.createdBy === viewer.user.id)) return;
  await db.delete(task).where(eq(task.id, id));
  await log(viewer.user.id, found.t.companyId, "task.delete", found.t.title, id);
  revalidatePath("/tasks");
  redirect("/tasks?deleted=1");
}
