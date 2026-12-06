import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db/client";
import { company, enquiry } from "@/db/schema";
import { getViewer } from "@/lib/viewer";
import { canSeeEnquiry } from "@/lib/enquiries";
import { loadUsable, usableMailboxes } from "@/lib/mail/access";
import { getMessage, type FullMessage } from "@/lib/mail/imap";
import { formatAddr } from "@/lib/mail/addresses";
import { fullDate } from "@/lib/mail/format";
import { formatBytes } from "@/lib/document-meta";
import { ComposeForm, type ComposeInitial } from "./compose-form";

export const metadata = { title: "Write an email" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const quote = (text: string) =>
  text
    .trim()
    .slice(0, 20_000)
    .split(/\r?\n/)
    .map((l) => `> ${l}`)
    .join("\n");
const prefix = (p: string, subject: string) => (new RegExp(`^${p}:`, "i").test(subject.trim()) ? subject.trim() : `${p}: ${subject.trim()}`);

export default async function ComposePage({ searchParams }: PageProps<"/mail/compose">) {
  const sp = await searchParams;
  const viewer = await getViewer();
  const mailboxes = await usableMailboxes(viewer, { allCompanies: true });

  if (!mailboxes.length) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <h1 className="text-2xl font-bold">No mailbox to send from</h1>
        <p className="mt-2 text-muted">Ask the owner or your company admin to connect a mailbox for you in the Hub.</p>
      </div>
    );
  }

  const initial: ComposeInitial = {
    from: mailboxes[0].id,
    to: one(sp.to).slice(0, 500),
    cc: "",
    subject: "",
    body: "",
    mode: "",
    srcMailbox: "",
    srcFolder: "",
    srcUid: "",
    inReplyTo: "",
    references: "[]",
    enquiry: "",
  };
  let cancelHref = "/mail";
  let forwarded: { index: number; filename: string; size: string }[] = [];
  let heading = "Write an email";

  const fromParam = one(sp.from);
  if (mailboxes.some((m) => m.id === fromParam)) {
    initial.from = fromParam;
    cancelHref = `/mail/${fromParam}`;
  }

  // Replying to, or forwarding, a message in one of the viewer's mailboxes.
  const mode = one(sp.mode);
  const uid = Number(one(sp.uid));
  const folder = one(sp.f) || "INBOX";
  let original: FullMessage | null = null;
  if (["reply", "all", "forward"].includes(mode) && uid > 0) {
    const src = await loadUsable(viewer, fromParam);
    original = src ? await getMessage(src, folder, uid, { markSeen: false }).catch(() => null) : null;
    if (original && src) {
      const me = src.address.toLowerCase();
      initial.mode = mode;
      initial.srcMailbox = src.id;
      initial.srcFolder = folder;
      initial.srcUid = String(uid);
      cancelHref = `/mail/${src.id}/${uid}${folder !== "INBOX" ? `?f=${encodeURIComponent(folder)}` : ""}`;
      const intro = `On ${fullDate(original.date)}, ${formatAddr(original.from)} wrote:`;
      if (mode === "forward") {
        heading = "Forward";
        initial.subject = prefix("Fwd", original.subject);
        initial.body = [
          "",
          "",
          "---------- Forwarded message ----------",
          `From: ${formatAddr(original.from)}`,
          `Date: ${fullDate(original.date)}`,
          `Subject: ${original.subject}`,
          `To: ${original.to.map(formatAddr).join(", ")}`,
          "",
          original.text.trim(),
        ].join("\n");
        forwarded = original.attachments.filter((a) => !a.inline).map((a) => ({ index: a.index, filename: a.filename, size: formatBytes(a.size) }));
      } else {
        heading = mode === "all" ? "Reply all" : "Reply";
        const replyTo = original.replyTo.length ? original.replyTo : original.from ? [original.from] : [];
        // Replying to your own sent message goes back to the people you wrote to.
        const target = replyTo.every((a) => a.address.toLowerCase() === me) ? original.to : replyTo;
        initial.to = target.map(formatAddr).join(", ");
        if (mode === "all") {
          const seen = new Set([me, ...target.map((a) => a.address.toLowerCase())]);
          initial.cc = [...original.to, ...original.cc]
            .filter((a) => !seen.has(a.address.toLowerCase()) && seen.add(a.address.toLowerCase()))
            .map(formatAddr)
            .join(", ");
        }
        initial.subject = prefix("Re", original.subject);
        initial.body = `\n\n${intro}\n${quote(original.text)}`;
        initial.inReplyTo = original.messageId ?? "";
        initial.references = JSON.stringify([...original.references, ...(original.messageId ? [original.messageId] : [])].slice(-20));
      }
    }
  }

  // Replying to a website enquiry from the company's own address.
  const enquiryId = one(sp.enquiry);
  if (enquiryId) {
    const [row] = await db.select({ e: enquiry, co: company }).from(enquiry).innerJoin(company, eq(enquiry.companyId, company.id)).where(eq(enquiry.id, enquiryId));
    if (row && canSeeEnquiry(viewer, row.e)) {
      const own = mailboxes.filter((m) => m.companyId === row.co.id);
      initial.from = (own.find((m) => m.shared) ?? own[0] ?? mailboxes[0]).id;
      initial.to = formatAddr({ name: row.e.name, address: row.e.email });
      initial.subject = `Re: your enquiry to ${row.co.name}`;
      const first = row.e.name.split(/\s+/)[0];
      initial.body = `Dear ${first},\n\nThank you for contacting ${row.co.name}.\n\n\n\nYou wrote:\n${quote(row.e.message)}`;
      initial.enquiry = row.e.id;
      cancelHref = `/enquiries/${row.e.id}`;
      heading = `Reply to ${row.e.name}`;
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link href={cancelHref} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
      </Link>
      <h1 className="text-2xl font-bold">{heading}</h1>
      <ComposeForm
        mailboxes={mailboxes.map((m) => ({ id: m.id, label: `${m.displayName} <${m.address}>`, signature: m.signature }))}
        initial={initial}
        forwarded={forwarded}
        cancelHref={cancelHref}
      />
    </div>
  );
}
