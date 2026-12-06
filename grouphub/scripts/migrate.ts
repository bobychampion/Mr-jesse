import { config } from "dotenv";
config({ path: ".env.local", override: true });

async function main() {
  // On Netlify the database must be Neon: without DATABASE_URL the build would
  // quietly migrate a throwaway local database and the live Hub would not work.
  if (process.env.NETLIFY && !(process.env.DATABASE_URL ?? "").startsWith("postgres")) {
    throw new Error("DATABASE_URL is not set. Add Neon's pooled connection string in Netlify: Site configuration > Environment variables.");
  }
  const { db, closeDb, usingPglite } = await import("../src/db/client");
  const { migrate } = usingPglite() ? await import("drizzle-orm/pglite/migrator") : await import("drizzle-orm/node-postgres/migrator");
  await migrate(db as never, { migrationsFolder: "./drizzle" });
  await closeDb();
  console.log("Migrations applied.");
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
