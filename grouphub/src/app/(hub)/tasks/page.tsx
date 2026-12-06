import type { Metadata } from "next";
import Link from "next/link";
import { ListChecks, Plus } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { listTasks } from "@/lib/tasks";
import { taskStatuses } from "@/lib/task-meta";
import { todayLagos } from "@/lib/document-meta";
import { TaskCard } from "./task-card";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const view = sp.view === "everyone" ? "everyone" : sp.view === "mine" ? "mine" : viewer.role === "owner" || viewer.role === "admin" ? "everyone" : "mine";
  const rows = await listTasks(viewer, { mine: view === "mine" });
  const today = todayLagos();
  const showCompany = viewer.scope.length > 1;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="mt-1 text-muted">Who is doing what{viewer.current ? ` at ${viewer.current.name}` : ""}. Finished tasks stay here for two weeks.</p>
        </div>
        <Link href="/tasks/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> New task
        </Link>
      </div>

      {sp.added && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Task added.</p>}
      {sp.deleted && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Task deleted.</p>}

      <div className="flex gap-2" role="group" aria-label="Whose tasks">
        {[
          { id: "mine", label: "My tasks" },
          { id: "everyone", label: "Everyone’s" },
        ].map((t) => (
          <Link
            key={t.id}
            href={`/tasks?view=${t.id}`}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-inset ${t.id === view ? "bg-ink text-white ring-ink" : "bg-white ring-line hover:bg-gray-50"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-14 text-center">
          <ListChecks className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="mt-4 font-semibold">{view === "mine" ? "Nothing for you right now" : "No tasks yet"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">Add a task for yourself or give one to someone in the team. It shows on their Today screen.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {taskStatuses.map((s) => {
            const col = rows.filter((r) => r.t.status === s.id);
            return (
              <section key={s.id} aria-labelledby={`col-${s.id}`} className="rounded-2xl bg-gray-100/70 p-3">
                <h2 id={`col-${s.id}`} className="flex items-center justify-between px-1 pb-3 text-sm font-semibold">
                  {s.label} <span className="font-normal text-muted">{col.length}</span>
                </h2>
                <div className="space-y-2.5">
                  {col.map((r) => (
                    <TaskCard key={r.t.id} r={r} today={today} showCompany={showCompany} />
                  ))}
                  {col.length === 0 && <p className="px-1 pb-2 text-xs text-muted">Nothing here.</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
