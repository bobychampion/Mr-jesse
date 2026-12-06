import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { ArrowLeft, CheckCircle2, AlertTriangle, Plus, Lock } from "lucide-react";
import { db } from "@/db/client";
import { mailbox, mailboxAccess, user } from "@/db/schema";
import { CompanyBadge } from "@/components/company-badge";
import { settingsContext } from "./shared";

export const metadata = { title: "Mailbox settings" };

export default async function MailSettingsPage({ searchParams }: PageProps<"/mail/settings">) {
  const sp = await searchParams;
  const { companies } = await settingsContext();
  const ids = companies.map((c) => c.id);
  const [boxes, access] = await Promise.all([
    db.select().from(mailbox).where(inArray(mailbox.companyId, ids)).orderBy(asc(mailbox.address)),
    db
      .select({ mailboxId: mailboxAccess.mailboxId, name: user.name })
      .from(mailboxAccess)
      .innerJoin(user, eq(mailboxAccess.userId, user.id))
      .innerJoin(mailbox, eq(mailboxAccess.mailboxId, mailbox.id))
      .where(inArray(mailbox.companyId, ids)),
  ]);
  const when = (d: Date | null) =>
    d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }).format(d) : "never";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/mail" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mail
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Mailbox settings</h1>
          <p className="mt-1 text-sm text-muted">Company mailboxes connected to the Hub, and who can use each one.</p>
        </div>
        <Link href="/mail/settings/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> Connect a mailbox
        </Link>
      </div>
      {sp.saved && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Saved. The Hub signed in to the mailbox successfully.
        </p>
      )}
      {sp.removed && (
        <p role="status" className="rounded-xl bg-canvas p-3 text-sm ring-1 ring-line">
          Removed from the Hub. The mailbox and its email are untouched on the mail server.
        </p>
      )}

      {companies.map((c) => {
        const list = boxes.filter((b) => b.companyId === c.id);
        return (
          <section key={c.id} className="panel p-5 sm:p-6" aria-labelledby={`co-${c.id}`}>
            <h2 id={`co-${c.id}`} className="flex items-center gap-2 font-semibold">
              <CompanyBadge company={c} size={24} /> {c.name}
            </h2>
            {list.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No mailboxes connected yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {list.map((b) => {
                  const who = access.filter((a) => a.mailboxId === b.id).map((a) => a.name);
                  return (
                    <li key={b.id}>
                      <Link href={`/mail/settings/${b.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:opacity-80">
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5 font-medium break-all">
                            {b.address} {!b.shared && <Lock className="h-3.5 w-3.5 text-muted" aria-label="Personal" />}
                          </span>
                          <span className="block text-sm text-muted">
                            {b.shared ? "Shared: owner and admins" : "Personal"}
                            {who.length ? `${b.shared ? ", plus " : ": "}${who.join(", ")}` : ""}
                          </span>
                        </span>
                        {b.lastError ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-red-200" title={b.lastError}>
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Can’t connect
                          </span>
                        ) : (
                          <span className="text-xs text-muted">Checked {when(b.lastCheckedAt)}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
