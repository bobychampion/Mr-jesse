import "server-only";
import { and, asc, eq, max } from "drizzle-orm";
import { db } from "@/db/client";
import { activity, company, membership, user, type Role } from "@/db/schema";

export type UserAccess = { companyId: string; role: Role };

/** Every Hub account with its companies and roles, for the superadmin's Users page. */
export async function listUsers() {
  const [people, access, lastIn] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, email: user.email, superadmin: user.superadmin, twoFactorEnabled: user.twoFactorEnabled, createdAt: user.createdAt })
      .from(user)
      .orderBy(asc(user.name)),
    db.select({ userId: membership.userId, companyId: membership.companyId, role: membership.role }).from(membership),
    db.select({ userId: activity.userId, at: max(activity.at) }).from(activity).where(eq(activity.action, "auth.sign_in")).groupBy(activity.userId),
  ]);
  const lastBy = new Map(lastIn.map((r) => [r.userId, r.at]));
  return people.map((p) => ({
    ...p,
    access: access.filter((a) => a.userId === p.id).map(({ companyId, role }) => ({ companyId, role })),
    lastSignIn: lastBy.get(p.id) ?? null,
  }));
}
export type UserRow = Awaited<ReturnType<typeof listUsers>>[number];

export async function loadUser(id: string) {
  const [u] = await db
    .select({ id: user.id, name: user.name, email: user.email, superadmin: user.superadmin, twoFactorEnabled: user.twoFactorEnabled, createdAt: user.createdAt })
    .from(user)
    .where(eq(user.id, id));
  if (!u) return null;
  const access = await db.select({ companyId: membership.companyId, role: membership.role, jobTitle: membership.jobTitle }).from(membership).where(eq(membership.userId, id));
  const [last] = await db
    .select({ at: max(activity.at) })
    .from(activity)
    .where(and(eq(activity.userId, id), eq(activity.action, "auth.sign_in")));
  return { ...u, access, lastSignIn: last?.at ?? null };
}

export const allCompanies = () => db.select({ id: company.id, name: company.name, shortName: company.shortName }).from(company).orderBy(asc(company.name));

export const emailTaken = async (email: string, exceptId?: string) => {
  const [u] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return Boolean(u && u.id !== exceptId);
};
