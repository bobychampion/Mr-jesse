import fs from "node:fs";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * Database connection.
 * - Production / staging: set DATABASE_URL=postgres://... (real PostgreSQL,
 *   e.g. Neon's free plan; use its pooled connection string, the host with -pooler).
 * - Local development: leave DATABASE_URL empty and an embedded PGlite database
 *   is stored in ./.data/pglite (no install needed).
 *
 * The connection opens on first use, not on import, so `next build` (which
 * imports every route) never touches the database.
 */
const closers: (() => Promise<void>)[] = [];

function create() {
  const url = process.env.DATABASE_URL;
  if (url && url.startsWith("postgres")) {
    // Serverless instances are many and short-lived: a few connections each,
    // closed when idle, so the database's connection limit is never reached.
    const serverless = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.HUB_SERVERLESS);
    const pool = new Pool({ connectionString: url, max: serverless ? 2 : 10, idleTimeoutMillis: serverless ? 5_000 : 30_000 });
    closers.push(() => pool.end());
    return drizzlePg(pool, { schema });
  }
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  claimPgliteLock(dir);
  const client = new PGlite(dir);
  closers.push(() => client.close());
  return drizzlePglite(client, { schema }) as unknown as ReturnType<typeof drizzlePg<typeof schema>>;
}

/**
 * PGlite is single-process: two processes writing the same folder corrupt it.
 * A lock file holding the owner's process id makes a second process fail with
 * a clear message instead.
 */
function claimPgliteLock(dir: string) {
  const lock = path.resolve(dir + ".lock");
  try {
    const pid = Number(fs.readFileSync(lock, "utf8"));
    if (pid && pid !== process.pid && isAlive(pid)) {
      throw new Error(
        `The local database (${dir}) is in use by process ${pid}. Stop the other process (usually \`npm run dev\`) and try again.`,
      );
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
  }
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  fs.writeFileSync(lock, String(process.pid));
  process.once("exit", () => {
    try {
      if (fs.readFileSync(lock, "utf8") === String(process.pid)) fs.rmSync(lock);
    } catch {}
  });
}

function isAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

type DB = ReturnType<typeof create>;

// One connection per process, reused across hot reloads in development.
const g = globalThis as unknown as { __hubDb?: DB };
const get = () => g.__hubDb ?? (g.__hubDb = create());

export const db = new Proxy({} as DB, {
  get(_, prop) {
    const real = get();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
export type { DB };

/** True when running on the embedded PGlite database. */
export const usingPglite = () => !(process.env.DATABASE_URL ?? "").startsWith("postgres");

/** Close the connection cleanly. Scripts call this before exiting. */
export async function closeDb() {
  await Promise.all(closers.splice(0).map((c) => c()));
}
