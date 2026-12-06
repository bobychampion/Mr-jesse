import Link from "next/link";
import { AlertCircle, MessageSquare } from "lucide-react";
import type { TaskListRow } from "@/lib/tasks";
import { dueLabel } from "@/lib/task-meta";
import { CompanyBadge } from "@/components/company-badge";

export function TaskCard({ r, today, showCompany }: { r: TaskListRow; today: string; showCompany: boolean }) {
  const due = dueLabel(r.t.dueOn, today, r.t.status === "done");
  return (
    <Link href={`/tasks/${r.t.id}`} className={`block rounded-xl border bg-white p-3.5 transition-shadow hover:shadow-md ${r.t.urgent && r.t.status !== "done" ? "border-red-200" : "border-line"}`}>
      <div className="flex items-start gap-2">
        {showCompany && <CompanyBadge company={r.company} size={20} />}
        <p className={`min-w-0 flex-1 text-sm font-medium ${r.t.status === "done" ? "text-muted line-through" : ""}`}>{r.t.title}</p>
        {r.t.urgent && r.t.status !== "done" && <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-label="Urgent" />}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className={r.assignee ? "text-muted" : "font-medium text-amber-700"}>{r.assignee ?? "Not given to anyone"}</span>
        {due && <span className={`font-medium ${due.tone}`}>{due.label}</span>}
        {r.comments > 0 && (
          <span className="inline-flex items-center gap-1 text-muted">
            <MessageSquare className="h-3 w-3" aria-hidden="true" /> {r.comments}
          </span>
        )}
      </div>
    </Link>
  );
}
