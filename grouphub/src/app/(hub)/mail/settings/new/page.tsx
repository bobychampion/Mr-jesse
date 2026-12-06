import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { saveMailbox } from "../../actions";
import { MailboxForm } from "../mailbox-form";
import { settingsContext } from "../shared";

export const metadata = { title: "Connect a mailbox" };

export default async function NewMailboxPage() {
  const { viewer, companies, peopleBy, signatures } = await settingsContext();
  const first = viewer.current && companies.some((c) => c.id === viewer.current!.id) ? viewer.current.id : companies[0].id;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href="/mail/settings" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Mailbox settings
      </Link>
      <h1 className="text-2xl font-bold">Connect a mailbox</h1>
      <MailboxForm
        action={saveMailbox.bind(null, null)}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
        peopleBy={peopleBy}
        signatures={signatures}
        initial={{ companyId: first, host: process.env.MAIL_DEFAULT_HOST || undefined }}
        editing={false}
      />
    </div>
  );
}
