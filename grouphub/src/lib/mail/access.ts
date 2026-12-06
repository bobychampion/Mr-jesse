import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { company, mailbox, mailboxAccess, type Role, type MailboxRow } from "@/db/schema";
import { roleIn, type Viewer } from "@/lib/viewer";

/**
 * Who may use a mailbox:
 * - Shared inboxes (info@): the company's owner and admins, plus anyone listed.
 * - Personal mailboxes: only the people listed. The owner does not see staff
 *   mailboxes unless the staff member's mailbox lists him (privacy rule, PLAN §3.2).
 * Using a mailbox means reading and sending from it.
 */
export const managesMail = (role: Role | null) => role === "owner" || role === "admin";

export async function canUseMailbox(viewer: Viewer, mb: MailboxRow) {
  const role = roleIn(viewer, mb.companyId);
  if (!role) return false;
  if (mb.shared && managesMail(role)) return true;
  const [row] = await db
    .select({ id: mailboxAccess.id })
    .from(mailboxAccess)
    .where(and(eq(mailboxAccess.mailboxId, mb.id), eq(mailboxAccess.userId, viewer.user.id)));
  return Boolean(row);
}

export type UsableMailbox = MailboxRow & { company: { id: string; name: string; shortName: string; logo: string | null; colour: string } };

/** Mailboxes the viewer can use, in the companies in view (or all their companies). */
export async function usableMailboxes(viewer: Viewer, opts: { allCompanies?: boolean } = {}): Promise<UsableMailbox[]> {
  const ids = (opts.allCompanies ? viewer.memberships.map((m) => m.company.id) : viewer.scope.map((c) => c.id));
  if (!ids.length) return [];
  const [rows, granted] = await Promise.all([
    db
      .select({ mb: mailbox, company: { id: company.id, name: company.name, shortName: company.shortName, logo: company.logo, colour: company.colour } })
      .from(mailbox)
      .innerJoin(company, eq(mailbox.companyId, company.id))
      .where(inArray(mailbox.companyId, ids))
      .orderBy(asc(company.name), asc(mailbox.shared), asc(mailbox.address)),
    db.select({ id: mailboxAccess.mailboxId }).from(mailboxAccess).where(eq(mailboxAccess.userId, viewer.user.id)),
  ]);
  const mine = new Set(granted.map((g) => g.id));
  return rows
    .filter(({ mb }) => mine.has(mb.id) || (mb.shared && managesMail(roleIn(viewer, mb.companyId))))
    // Shared inboxes first, then personal ones.
    .sort((a, b) => a.company.name.localeCompare(b.company.name) || Number(b.mb.shared) - Number(a.mb.shared) || a.mb.address.localeCompare(b.mb.address))
    .map(({ mb, company }) => ({ ...mb, company }));
}

/** Loads a mailbox the viewer may use, or null. */
export async function loadUsable(viewer: Viewer, id: string) {
  const [mb] = await db.select().from(mailbox).where(eq(mailbox.id, id));
  if (!mb || !(await canUseMailbox(viewer, mb))) return null;
  return mb;
}
