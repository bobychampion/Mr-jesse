/**
 * Creates the Hub's one superadmin, and the three companies if they are missing.
 * The superadmin then creates everyone else, Mr Jesse included, on the Users page.
 *
 * Live database (PowerShell, from the grouphub folder):
 *   $env:DATABASE_URL="<Neon string>"; $env:SUPERADMIN_EMAIL="you@example.com"; $env:SUPERADMIN_NAME="Your Name"; npm run create-superadmin
 *
 * Prints a temporary password once; change it in Settings after signing in.
 * If an account with that email already exists it is made superadmin and keeps
 * its password. There can only ever be one superadmin.
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { randomInt, randomUUID } from "node:crypto";

function temporaryPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const group = () => Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join("");
  return `${group()}-${group()}-${group()}`;
}

async function main() {
  const email = (process.env.SUPERADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.SUPERADMIN_NAME ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || name.length < 2) {
    throw new Error('Set SUPERADMIN_EMAIL and SUPERADMIN_NAME first, e.g. $env:SUPERADMIN_EMAIL="you@example.com"; $env:SUPERADMIN_NAME="Your Name"');
  }
  const { db, closeDb, usingPglite } = await import("../src/db/client");
  const { account, activity, company, user } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const { hashPassword } = await import("better-auth/crypto");
  const { companies } = await import("./companies");
  console.log(usingPglite() ? "Using the local development database." : "Using the database in DATABASE_URL.");

  // Bring the database up to date first, so this works before or after a deploy.
  const { migrate } = usingPglite() ? await import("drizzle-orm/pglite/migrator") : await import("drizzle-orm/node-postgres/migrator");
  await migrate(db as never, { migrationsFolder: "./drizzle" });

  // Companies: add any that are missing, never overwrite ones already edited.
  for (const c of companies) await db.insert(company).values(c).onConflictDoNothing({ target: company.slug });

  const [current] = await db.select({ email: user.email }).from(user).where(eq(user.superadmin, true));
  if (current && current.email !== email) throw new Error(`There is already a superadmin (${current.email}). There can only be one.`);
  if (current) {
    console.log(`${email} is already the superadmin. Nothing changed.`);
    return closeDb();
  }

  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  let password: string | null = null;
  let userId: string;
  if (existing) {
    userId = existing.id;
    await db.update(user).set({ superadmin: true }).where(eq(user.id, userId));
  } else {
    userId = randomUUID();
    password = temporaryPassword();
    const hash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx.insert(user).values({ id: userId, name, email, emailVerified: false, superadmin: true });
      await tx.insert(account).values({ id: randomUUID(), userId, accountId: userId, providerId: "credential", password: hash });
    });
  }
  await db.insert(activity).values({ userId, action: "user.create", target: name, meta: { by: "script", superadmin: true } });
  await closeDb();

  console.log(`\n${name} <${email}> is now the superadmin.`);
  if (password) {
    console.log(`Temporary password: ${password}`);
    console.log("It is shown only now. Sign in, then change it in Settings and turn on two-step sign-in.");
  } else {
    console.log("That account already existed, so it keeps its current password.");
  }
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
