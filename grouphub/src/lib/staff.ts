import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/db/client";
import { account, company, mailbox, mailboxAccess, membership, session, staff, user, type Role } from "@/db/schema";
import { roleIn, type Viewer } from "./viewer";

/** PLAN §3.5: staff records are kept by the owner and the company admins. */
export const canManageStaff = (role: Role | null) => role === "owner" || role === "admin";

/** Companies in view whose staff the viewer looks after. */
export const staffCompanies = (viewer: Viewer) => viewer.scope.filter((c) => canManageStaff(roleIn(viewer, c.id)));

export async function listStaff(viewer: Viewer) {
  const ids = staffCompanies(viewer).map((c) => c.id);
  if (!ids.length) return [];
  return db
    .select({
      s: staff,
      company: { id: company.id, name: company.name, shortName: company.shortName, slug: company.slug, logo: company.logo, colour: company.colour },
      hubRole: membership.role,
    })
    .from(staff)
    .innerJoin(company, eq(staff.companyId, company.id))
    .leftJoin(membership, and(eq(membership.userId, staff.userId), eq(membership.companyId, staff.companyId)))
    .where(inArray(staff.companyId, ids))
    .orderBy(asc(staff.name));
}
export type StaffListRow = Awaited<ReturnType<typeof listStaff>>[number];

/** A staff record the viewer may manage, with its company and Hub access, or null. */
export async function loadStaff(viewer: Viewer, id: string) {
  const [row] = await db
    .select({ s: staff, company, hubRole: membership.role, account: { email: user.email, name: user.name } })
    .from(staff)
    .innerJoin(company, eq(staff.companyId, company.id))
    .leftJoin(membership, and(eq(membership.userId, staff.userId), eq(membership.companyId, staff.companyId)))
    .leftJoin(user, eq(user.id, staff.userId))
    .where(eq(staff.id, id));
  if (!row) return null;
  const role = roleIn(viewer, row.s.companyId);
  return canManageStaff(role) ? { ...row, viewerRole: role! } : null;
}

/* ------------------------------------------------------------------ */
/* Hub accounts                                                        */
/* ------------------------------------------------------------------ */

/** Easy to read out or type: no 0/O, 1/l/I. e.g. "k7Qm-x4Rt-p9Wd". */
export function temporaryPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const group = () => Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join("");
  return `${group()}-${group()}-${group()}`;
}

/** Creates a Hub sign-in (as Better Auth's own sign-up does, without signing anyone in). */
export async function createAccount(name: string, email: string, password: string) {
  const id = randomUUID();
  const hash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await tx.insert(user).values({ id, name, email, emailVerified: false });
    await tx.insert(account).values({ id: randomUUID(), userId: id, accountId: id, providerId: "credential", password: hash });
  });
  return id;
}

/** Sets a new password and signs the person out everywhere. */
export async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const updated = await db
    .update(account)
    .set({ password: hash })
    .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
    .returning({ id: account.id });
  if (!updated.length) await db.insert(account).values({ id: randomUUID(), userId, accountId: userId, providerId: "credential", password: hash });
  await db.delete(session).where(eq(session.userId, userId));
}

/**
 * May this viewer reset the person's password or change their access? Not for
 * the owner, not for yourself, and only when every company the person belongs
 * to is one the viewer manages (an admin of Energy can't lock someone out of Farms).
 */
export async function canControlAccount(viewer: Viewer, userId: string) {
  if (userId === viewer.user.id) return false;
  const [target] = await db.select({ superadmin: user.superadmin }).from(user).where(eq(user.id, userId));
  if (target?.superadmin) return false;
  const theirs = await db.select({ companyId: membership.companyId, role: membership.role }).from(membership).where(eq(membership.userId, userId));
  if (theirs.some((m) => m.role === "owner")) return false;
  return theirs.every((m) => canManageStaff(roleIn(viewer, m.companyId)));
}

/** Takes away someone's access to one company: membership, its mailboxes, and their sessions if nothing is left. */
export async function removeFromCompany(userId: string, companyId: string) {
  await db.transaction(async (tx) => {
    await tx.delete(membership).where(and(eq(membership.userId, userId), eq(membership.companyId, companyId)));
    await tx
      .delete(mailboxAccess)
      .where(and(eq(mailboxAccess.userId, userId), inArray(mailboxAccess.mailboxId, tx.select({ id: mailbox.id }).from(mailbox).where(eq(mailbox.companyId, companyId)))));
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(membership).where(eq(membership.userId, userId));
    if (n === 0) await tx.delete(session).where(eq(session.userId, userId));
  });
}
