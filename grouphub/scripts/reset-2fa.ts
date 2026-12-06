/**
 * Turn off two-step sign-in for one account (for when someone loses their phone
 * and their backup codes). Usage: npm run reset-2fa -- someone@company.com
 * Stop the dev server first when using the local PGlite database.
 */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npm run reset-2fa -- someone@company.com");
  const { db, closeDb } = await import("../src/db/client");
  const { user, twoFactor, activity } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const [u] = await db.select().from(user).where(eq(user.email, email));
  if (!u) throw new Error(`No account for ${email}`);
  await db.delete(twoFactor).where(eq(twoFactor.userId, u.id));
  await db.update(user).set({ twoFactorEnabled: false }).where(eq(user.id, u.id));
  await db.insert(activity).values({ userId: u.id, action: "auth.two_factor_reset", meta: { by: "script" } });
  console.log(`Two-step sign-in turned off for ${email}.`);
  await closeDb();
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
