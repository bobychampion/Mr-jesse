import { config } from "dotenv";
config({ path: ".env.local", override: true });

async function main() {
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
