import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { loadMail } from "./load";

export const metadata = { title: "Mail" };

export default async function MailHome() {
  const { mailboxes, canManage } = await loadMail();
  if (mailboxes.length) redirect(`/mail/${mailboxes[0].id}`);
  return (
    <div className="mx-auto max-w-xl py-10 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-ink ring-1 ring-line">
        <Mail className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-2xl font-bold">No mailboxes yet</h1>
      {canManage ? (
        <>
          <p className="mt-2 text-muted">Connect a company mailbox, such as info@, to read and send its email here. You need the address and its password from cPanel.</p>
          <Link href="/mail/settings/new" className="btn-primary mt-6">
            Connect a mailbox
          </Link>
        </>
      ) : (
        <p className="mt-2 text-muted">You don’t have a mailbox in the Hub yet. Ask the owner or your company admin to connect yours.</p>
      )}
    </div>
  );
}
