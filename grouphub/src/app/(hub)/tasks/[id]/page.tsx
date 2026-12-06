import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Hand, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { db } from "@/db/client";
import { user } from "@/db/schema";
import { getViewer, roleIn } from "@/lib/viewer";
import { isManager, loadTask, peopleIn, taskComments } from "@/lib/tasks";
import { dueLabel, taskStatusOf } from "@/lib/task-meta";
import { todayLagos } from "@/lib/document-meta";
import { timeAgo } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "@/components/action-button";
import { addTaskComment, deleteTask, setTaskStatus, takeTask, updateTask } from "../actions";
import { TaskForm } from "../task-form";
import { CommentForm } from "./comment-form";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params, searchParams }: PageProps<"/tasks/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const viewer = await getViewer();
  const found = await loadTask(viewer, id);
  if (!found) notFound();
  const { t, company, canEdit } = found;
  const canDelete = isManager(roleIn(viewer, t.companyId)) || t.createdBy === viewer.user.id;
  const today = todayLagos();

  if (sp.edit && canEdit) {
    const people = await peopleIn([t.companyId]);
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-bold">Edit task</h1>
        <TaskForm action={updateTask.bind(null, id)} people={people} initial={{ ...t, companyId: t.companyId }} submitLabel="Save" cancelHref={`/tasks/${id}`} />
      </div>
    );
  }

  const nameOf = async (uid: string | null) => (uid ? (await db.select({ name: user.name }).from(user).where(eq(user.id, uid)))[0]?.name : undefined);
  const [comments, assignee, creatorName] = await Promise.all([taskComments(id), nameOf(t.assignedTo), nameOf(t.createdBy)]);
  const status = taskStatusOf(t.status);
  const due = dueLabel(t.dueOn, today, t.status === "done");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/tasks" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Tasks
      </Link>

      <div className="panel p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm text-muted">
          <CompanyBadge company={company} size={22} /> {company.name}
        </div>
        <h1 className="mt-3 flex items-start gap-2 text-2xl font-bold break-words">
          {t.urgent && t.status !== "done" && <AlertCircle className="mt-1.5 h-5 w-5 shrink-0 text-red-600" aria-label="Urgent" />}
          {t.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${status.style}`}>{status.label}</span>
          <span className={assignee ? "" : "font-medium text-amber-700"}>{assignee ? `For ${assignee}` : "Not given to anyone yet"}</span>
          {due && <span className={`font-medium ${due.tone}`}>{due.label}</span>}
        </div>
        {t.linkHref && (
          <Link href={t.linkHref} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-canvas px-3 py-2 text-sm font-medium hover:bg-gray-100">
            About: {t.linkLabel ?? t.linkHref} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
        {t.notes && <p className="mt-4 text-sm whitespace-pre-wrap">{t.notes}</p>}
        <p className="mt-4 text-xs text-muted">
          Added by {creatorName ?? "someone"} {timeAgo(t.createdAt)}
          {t.completedAt && ` · finished ${timeAgo(t.completedAt)}`}
        </p>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
          {canEdit && t.status === "todo" && (
            <ActionButton action={setTaskStatus.bind(null, id, "doing")} className="btn-ghost">
              <ArrowRight className="h-4 w-4" aria-hidden="true" /> Start
            </ActionButton>
          )}
          {canEdit && t.status !== "done" && (
            <ActionButton action={setTaskStatus.bind(null, id, "done")} className="btn-primary">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Mark done
            </ActionButton>
          )}
          {canEdit && t.status === "done" && (
            <ActionButton action={setTaskStatus.bind(null, id, "todo")} className="btn-ghost">
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reopen
            </ActionButton>
          )}
          {!t.assignedTo && t.status !== "done" && (
            <ActionButton action={takeTask.bind(null, id)} className="btn-ghost">
              <Hand className="h-4 w-4" aria-hidden="true" /> I’ll do it
            </ActionButton>
          )}
          {canEdit && (
            <Link href={`/tasks/${id}?edit=1`} className="btn-ghost">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </Link>
          )}
          {canDelete && (
            <ActionButton action={deleteTask.bind(null, id)} confirmText="Delete this task and its notes?" className="btn-ghost text-red-700 hover:bg-red-50">
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
            </ActionButton>
          )}
        </div>
      </div>

      <section className="panel p-5 sm:p-6" aria-labelledby="notes-h">
        <h2 id="notes-h" className="font-semibold">
          Notes and updates
        </h2>
        {comments.length > 0 && (
          <ol className="mt-4 space-y-4">
            {comments.map(({ c, name }) => (
              <li key={c.id} className="text-sm">
                <p className="text-xs text-muted">
                  <span className="font-medium text-ink">{name ?? "Someone"}</span> · {timeAgo(c.at)}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{c.body}</p>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-4">
          <CommentForm action={addTaskComment.bind(null, id)} />
        </div>
      </section>
    </div>
  );
}
