import type { Metadata } from "next";
import { getViewer } from "@/lib/viewer";
import { peopleIn } from "@/lib/tasks";
import { createTask } from "../actions";
import { TaskForm } from "../task-form";

export const metadata: Metadata = { title: "New task" };

/** ?link=/enquiries/…&label=…&company=<id> fills in what the task is about (from an enquiry, document or tax item). */
export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const viewer = await getViewer();
  const companies = viewer.scope.map((c) => ({ id: c.id, name: c.name }));
  const people = await peopleIn(companies.map((c) => c.id));
  const company = companies.find((c) => c.id === one("company"))?.id;
  const link = /^\/[a-z]/.test(one("link")) ? one("link") : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">New task</h1>
      <TaskForm
        action={createTask}
        companies={company ? companies.filter((c) => c.id === company) : companies}
        people={people}
        initial={{ assignedTo: viewer.user.id, linkHref: link, linkLabel: link ? one("label").slice(0, 200) || null : null, title: one("title").slice(0, 200) }}
        submitLabel="Add task"
        cancelHref={link ?? "/tasks"}
        back={link ? undefined : "board"}
      />
    </div>
  );
}
