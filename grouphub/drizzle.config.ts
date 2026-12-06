import { defineConfig } from "drizzle-kit";

// `npm run db:generate` only reads the schema and writes SQL migrations to ./drizzle.
// Migrations are applied by `npm run db:migrate` (scripts/migrate.ts), which works
// with both PGlite (local) and PostgreSQL (DATABASE_URL).
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  casing: "snake_case",
});
