import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft, Unplug } from "lucide-react";
import { db } from "@/db/client";
import { mailbox, mailboxAccess } from "@/db/schema";
import { removeMailbox, saveMailbox } from "../../actions";
import { ActionButton } from "../../confirm-button";
import { MailboxForm } from "../mailbox-form";
import { settingsContext } from "../shared";

export const metadata = { title: "Mailbox settings" };

export default async function EditMailboxPage({ params }: PageProps<"/mail/settings/[id]">) {
  const { id } = await params;
  const { companies, peopleBy, signatures } = await settingsContext();
  const [mb] = await db.select().from(mailbox).where(eq(mailbox.id, id));
  if (!mb || !companies.some((c) => c.id === mb.companyId)) notFound();
  const people = (await db.select({ userId: mailboxAccess.userId }).from(mailboxAccess).where(eq(mailboxAccess.mailboxId, id))).map((p) => p.userId);
  const co = companies.find((c) => c.id === mb.companyId)!;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/mail/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mailbox settings
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{co.name}</p>
          <h1 className="text-2xl font-bold break-all">{mb.address}</h1>
        </div>
        <ActionButton
          action={removeMailbox.bind(null, id)}
          confirmText={`Remove ${mb.address} from the Hub? Its email stays on the mail server and in webmail; only the Hub’s connection is removed.`}
          pendingText="Removing…"
          className="btn-ghost text-red-700"
        >
          <Unplug className="h-4 w-4" aria-hidden="true" /> Remove from the Hub
        </ActionButton>
      </div>
      <MailboxForm
        action={saveMailbox.bind(null, id)}
        companies={[{ id: co.id, name: co.name }]}
        peopleBy={peopleBy}
        signatures={signatures}
        initial={{
          companyId: mb.companyId,
          address: mb.address,
          displayName: mb.displayName,
          shared: mb.shared ? "shared" : "personal",
          host: mb.host,
          imapPort: String(mb.imapPort),
          smtpPort: String(mb.smtpPort),
          security: mb.security,
          username: mb.username === mb.address ? "" : mb.username,
          signature: mb.signature ?? "",
          people,
        }}
        editing
      />
    </div>
  );
}
