/** Server-only DB: Postgres when DATABASE_URL is set, else in-memory PGlite. */
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
// On globalThis so every route in one process shares the same local database.
const cache = globalThis as unknown as { amiDbPool?: pg.Pool; amiDbLocal?: Promise<PGlite> };

export type Sql = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export function hasPostgres(): boolean {
  return databaseUrl !== "";
}

function pool(): pg.Pool {
  cache.amiDbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
  return cache.amiDbPool;
}

function localDb(): Promise<PGlite> {
  cache.amiDbLocal ??= startLocal().catch((error: unknown) => {
    cache.amiDbLocal = undefined;
    throw error;
  });
  return cache.amiDbLocal;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    return (await pool().query(text, params)).rows as T[];
  }
  return (await (await localDb()).query<T>(text, params)).rows;
}

/**
 * Runs `work` in one transaction that holds the named lock, so two callers
 * with the same lock name never interleave, even across server instances.
 */
export async function lockedTransaction<R>(lock: number, work: (tx: Sql) => Promise<R>): Promise<R> {
  if (databaseUrl !== "") {
    const client = await pool().connect();
    try {
      await client.query("begin");
      await client.query("select pg_advisory_xact_lock($1)", [lock]);
      const result = await work(async <T,>(text: string, params: unknown[] = []) =>
        (await client.query(text, params)).rows as T[],
      );
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await localDb();
  return db.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock($1)", [lock]);
    return work(async <T,>(text: string, params: unknown[] = []) => (await tx.query<T>(text, params)).rows);
  });
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
