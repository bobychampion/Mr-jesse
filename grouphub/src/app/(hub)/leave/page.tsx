import type { Metadata } from "next";
import { Plane } from "lucide-react";
import { getViewer } from "@/lib/viewer";
import { awayFrom, myLeave, pendingForApproval } from "@/lib/leave";
import { dateRange, leaveKindLabel, leaveStatusStyle, workingDays } from "@/lib/leave-meta";
import { todayLagos } from "@/lib/document-meta";
import { timeAgo } from "@/lib/enquiry-meta";
import { CompanyBadge } from "@/components/company-badge";
import { ActionButton } from "@/components/action-button";
import { cancelLeave, decideLeave, requestLeave } from "./actions";
import { DecideForm, LeaveForm } from "./forms";

export const metadata: Metadata = { title: "Leave" };

const Pill = ({ status }: { status: keyof typeof leaveStatusStyle }) => (
  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${leaveStatusStyle[status].style}`}>{leaveStatusStyle[status].label}</span>
);

export default async function LeavePage({ searchParams }: PageProps<"/leave">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const today = todayLagos();
  const [mine, pending, away] = await Promise.all([myLeave(viewer), pendingForApproval(viewer), awayFrom(viewer, today)]);
  const approved = away.filter((r) => r.l.status === "approved");
  const showCompany = viewer.scope.length > 1;
  const days = (from: string, to: string) => {
    const n = workingDays(from, to);
    return `${n} working day${n === 1 ? "" : "s"}`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Leave</h1>
        <p className="mt-1 text-muted">Ask for time off, and see who is away.</p>
      </div>
      {sp.sent && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">Sent. Your manager will see it on their Today screen.</p>}

      {pending.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6" aria-labelledby="approve-h">
          <h2 id="approve-h" className="font-semibold">
            Waiting for your decision
          </h2>
          <ul className="mt-3 divide-y divide-amber-200">
            {pending.map((r) => (
              <li key={r.l.id} className="py-4">
                <div className="flex flex-wrap items-center gap-2">
                  {showCompany && <CompanyBadge company={r.company} size={22} />}
                  <span className="font-semibold">{r.name}</span>
                  <span className="text-sm text-muted">
                    · {leaveKindLabel(r.l.kind)} · {dateRange(r.l.startsOn, r.l.endsOn)} ({days(r.l.startsOn, r.l.endsOn)})
                  </span>
                </div>
                {r.l.reason && <p className="mt-1 text-sm">“{r.l.reason}”</p>}
                <p className="mt-1 text-xs text-muted">Asked {timeAgo(r.l.createdAt)}</p>
                <DecideForm approve={decideLeave.bind(null, r.l.id, true)} decline={decideLeave.bind(null, r.l.id, false)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="panel p-5 sm:p-6" aria-labelledby="away-h">
            <h2 id="away-h" className="font-semibold">
              Away now and coming up
            </h2>
            {approved.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nobody has approved leave coming up.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {approved.map((r) => (
                  <li key={r.l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                    {showCompany && <CompanyBadge company={r.company} size={22} />}
                    <span className="font-medium">{r.name}</span>
                    <span className="text-muted">{dateRange(r.l.startsOn, r.l.endsOn)}</span>
                    {r.l.startsOn <= today && <span className="ml-auto rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">Away now</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5 sm:p-6" aria-labelledby="mine-h">
            <h2 id="mine-h" className="font-semibold">
              Your requests
            </h2>
            {mine.length === 0 ? (
              <div className="mt-4 flex flex-col items-center py-6 text-center">
                <Plane className="h-7 w-7 text-muted" aria-hidden="true" />
                <p className="mt-2 text-sm text-muted">You haven’t asked for leave yet.</p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {mine.map((r) => (
                  <li key={r.l.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{leaveKindLabel(r.l.kind)}</span>
                      <span className="text-muted">
                        {dateRange(r.l.startsOn, r.l.endsOn)} · {days(r.l.startsOn, r.l.endsOn)}
                      </span>
                      <span className="ml-auto">
                        <Pill status={r.l.status} />
                      </span>
                    </div>
                    {r.l.decisionNote && (
                      <p className="mt-1 text-muted">
                        {r.decidedBy ?? "Manager"}: “{r.l.decisionNote}”
                      </p>
                    )}
                    {["pending", "approved"].includes(r.l.status) && r.l.endsOn >= today && (
                      <ActionButton action={cancelLeave.bind(null, r.l.id)} confirmText="Cancel this leave request?" className="mt-1 text-xs font-medium text-muted underline hover:text-ink">
                        Cancel request
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="panel h-fit p-5 sm:p-6" aria-labelledby="ask-h">
          <h2 id="ask-h" className="mb-4 font-semibold">
            Ask for leave
          </h2>
          <LeaveForm action={requestLeave} companies={viewer.memberships.map((m) => ({ id: m.company.id, name: m.company.name }))} today={today} />
        </section>
      </div>
    </div>
  );
}
