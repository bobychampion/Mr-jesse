"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { activity, membership, roleEnum, twoFactor, user, type Role } from "@/db/schema";
import { getViewer, type Viewer } from "@/lib/viewer";
import { createAccount, removeFromCompany, setPassword, temporaryPassword } from "@/lib/staff";
import { allCompanies, emailTaken, loadUser } from "@/lib/users";

/** What the Users forms get back: an error, a note, or a one-time password to show. */
export type UserFormState = { error?: string; ok?: string; password?: string; email?: string; userId?: string; fields?: Record<string, string> } | undefined;

const echo = (form: FormData) => Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
const str = (form: FormData, k: string, max = 200) => String(form.get(k) ?? "").trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function superadmin(): Promise<Viewer | null> {
  const viewer = await getViewer();
  return viewer.isSuperadmin ? viewer : null;
}

const log = (by: string, action: string, target: string, userId: string) => db.insert(activity).values({ userId: by, action, target, meta: { userId } });

/** The role chosen for each company in the form ("" means no access). */
async function readAccess(form: FormData) {
  const companies = await allCompanies();
  const picked: { companyId: string; role: Role | null }[] = [];
  for (const c of companies) {
    const v = str(form, `role_${c.id}`);
    if (v && !roleEnum.enumValues.includes(v as Role)) return { error: "Choose a role for each company." };
    picked.push({ companyId: c.id, role: (v || null) as Role | null });
  }
  return { picked };
}

/** A new Hub account with a temporary password, shown once. */
export async function createUser(_: UserFormState, form: FormData): Promise<UserFormState> {
  const viewer = await superadmin();
  if (!viewer) return { error: "Only the superadmin can create accounts." };
  const name = str(form, "name", 120);
  const email = str(form, "email").toLowerCase();
  if (name.length < 2) return { error: "Enter the person’s full name.", fields: echo(form) };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address.", fields: echo(form) };
  if (await emailTaken(email)) return { error: "Someone already has a Hub account with that email. Open them in the list to change their access.", fields: echo(form) };
  const a = await readAccess(form);
  if (!a.picked) return { error: a.error, fields: echo(form) };
  const chosen = a.picked.filter((p) => p.role);
  if (!chosen.length) return { error: "Give them access to at least one company.", fields: echo(form) };

  const password = temporaryPassword();
  const userId = await createAccount(name, email, password);
  await db.insert(membership).values(chosen.map((p) => ({ userId, companyId: p.companyId, role: p.role! })));
  await log(viewer.user.id, "user.create", name, userId);
  revalidatePath("/users");
  return { password, email, userId };
}

/** Name, email and the role in each company. "No access" everywhere locks them out. */
export async function saveUser(id: string, _: UserFormState, form: FormData): Promise<UserFormState> {
  const viewer = await superadmin();
  if (!viewer) return { error: "Only the superadmin can change accounts." };
  const found = await loadUser(id);
  if (!found) return { error: "This account no longer exists." };
  if (found.superadmin) return { error: "Change your own details in Settings." };
  const name = str(form, "name", 120);
  const email = str(form, "email").toLowerCase();
  if (name.length < 2) return { error: "Enter the person’s full name.", fields: echo(form) };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address.", fields: echo(form) };
  if (await emailTaken(email, id)) return { error: "Another account already uses that email.", fields: echo(form) };
  const a = await readAccess(form);
  if (!a.picked) return { error: a.error, fields: echo(form) };

  await db.update(user).set({ name, email }).where(eq(user.id, id));
  const had = new Map(found.access.map((m) => [m.companyId, m.role]));
  for (const p of a.picked) {
    const before = had.get(p.companyId);
    if (!p.role && before) await removeFromCompany(id, p.companyId);
    else if (p.role && !before) await db.insert(membership).values({ userId: id, companyId: p.companyId, role: p.role });
    else if (p.role && before !== p.role)
      await db.update(membership).set({ role: p.role }).where(and(eq(membership.userId, id), eq(membership.companyId, p.companyId)));
  }
  await log(viewer.user.id, "user.update", name, id);
  revalidatePath("/users");
  revalidatePath(`/users/${id}`);
  const none = a.picked.every((p) => !p.role);
  return { ok: none ? `Saved. ${name} can no longer sign in to any company and has been signed out.` : "Saved." };
}

export async function resetUserPassword(id: string): Promise<UserFormState> {
  const viewer = await superadmin();
  if (!viewer) return { error: "Only the superadmin can reset passwords here." };
  const found = await loadUser(id);
  if (!found || found.superadmin) return { error: "Change your own password in Settings." };
  const password = temporaryPassword();
  await setPassword(id, password);
  await log(viewer.user.id, "user.password_reset", found.name, id);
  return { password, email: found.email };
}

/** For someone who lost their phone and backup codes. */
export async function resetUserTwoFactor(id: string): Promise<UserFormState> {
  const viewer = await superadmin();
  if (!viewer) return { error: "Only the superadmin can do this." };
  const found = await loadUser(id);
  if (!found || found.superadmin) return { error: "Manage your own two-step sign-in in Settings." };
  await db.delete(twoFactor).where(eq(twoFactor.userId, id));
  await db.update(user).set({ twoFactorEnabled: false }).where(eq(user.id, id));
  await log(viewer.user.id, "user.two_factor_reset", found.name, id);
  revalidatePath(`/users/${id}`);
  return { ok: `Two-step sign-in is off for ${found.name}. They sign in with their password and can turn it on again in Settings.` };
}
