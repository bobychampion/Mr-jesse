import "server-only";
import { cache } from "react";
import { headers, cookies } from "next/headers";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "@/db/client";
import { company, membership, user, type Company, type Role } from "@/db/schema";

export const COMPANY_COOKIE = "hub_company";

export type Membership = { role: Role; jobTitle: string | null; company: Company };

export type Viewer = {
  user: { id: string; name: string; email: string; twoFactorEnabled: boolean };
  memberships: Membership[];
  /** Owner of the group: sees every company and the "All companies" view. */
  isOwner: boolean;
  /** The one superadmin: owner of every company without membership, plus the Users page. */
  isSuperadmin: boolean;
  /** The company being viewed, or null for "All companies". */
  current: Company | null;
  /** Companies in view right now (one, or all the viewer belongs to). */
  scope: Company[];
  /** Highest role the viewer holds across the companies in view. */
  role: Role;
};

const rank: Record<Role, number> = { staff: 0, accountant: 1, admin: 2, owner: 3 };

/**
 * The Data Access Layer entry point. Every Hub page and server action calls this:
 * it verifies the session, loads the viewer's companies and works out which
 * company is in view. Cached per request.
 */
export const getViewer = cache(async (): Promise<Viewer> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const [me] = await db.select({ superadmin: user.superadmin }).from(user).where(eq(user.id, session.user.id));
  const isSuperadmin = Boolean(me?.superadmin);
  // The superadmin acts as owner of every company. It holds no membership rows,
  // so it never shows up in staff lists or "give this to" menus.
  const rows: Membership[] = isSuperadmin
    ? (await db.select().from(company).orderBy(asc(company.name))).map((c) => ({ role: "owner" as const, jobTitle: null, company: c }))
    : await db
        .select({ role: membership.role, jobTitle: membership.jobTitle, company })
        .from(membership)
        .innerJoin(company, eq(membership.companyId, company.id))
        .where(eq(membership.userId, session.user.id))
        .orderBy(asc(company.name));
  if (rows.length === 0) redirect("/login?error=no-access");

  const isOwner = rows.some((r) => r.role === "owner");
  const wanted = (await cookies()).get(COMPANY_COOKIE)?.value;
  let current: Company | null;
  if (wanted === "all" && rows.length > 1) current = null;
  else current = rows.find((r) => r.company.id === wanted)?.company ?? (isOwner && rows.length > 1 ? null : rows[0].company);

  const inView = current ? rows.filter((r) => r.company.id === current.id) : rows;
  const role = inView.reduce<Role>((best, r) => (rank[r.role] > rank[best] ? r.role : best), "staff");

  return {
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      twoFactorEnabled: Boolean((session.user as { twoFactorEnabled?: boolean }).twoFactorEnabled),
    },
    memberships: rows,
    isOwner,
    isSuperadmin,
    current,
    scope: inView.map((r) => r.company),
    role,
  };
});

/** Throw the viewer out unless they hold one of the roles in the company in view. */
export async function requireRole(...roles: Role[]) {
  const viewer = await getViewer();
  if (!roles.includes(viewer.role)) redirect("/?error=forbidden");
  return viewer;
}

/** Only the superadmin gets past this (the Users page). */
export async function requireSuperadmin() {
  const viewer = await getViewer();
  if (!viewer.isSuperadmin) redirect("/?error=forbidden");
  return viewer;
}

/** The viewer's role in one company, or null when they are not a member. */
export function roleIn(viewer: Viewer, companyId: string): Role | null {
  return viewer.memberships.find((m) => m.company.id === companyId)?.role ?? null;
}
