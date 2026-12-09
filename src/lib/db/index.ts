import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { connectionOptions } from "./connection";

type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __wichtelDb?: DB; __wichtelSql?: postgres.Sql };

function create(): DB {
  const { url, ...conn } = connectionOptions();
  const opts = {
    ...conn,
    // Supabase-Pooler im Transaktionsmodus unterstützt keine Prepared Statements
    prepare: false,
    max: process.env.NODE_ENV === "production" ? 3 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
  };
  const sql = url ? postgres(url, opts) : postgres(opts);
  globalForDb.__wichtelSql = sql;
  return drizzle(sql, { schema });
}

export function getDb(): DB {
  if (!globalForDb.__wichtelDb) globalForDb.__wichtelDb = create();
  return globalForDb.__wichtelDb;
}

export const db = new Proxy({} as DB, {
  get(_t, prop) {
    const real = getDb() as unknown as Record<string | symbol, unknown>;
    const v = real[prop];
    return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(real) : v;
  },
});

export { schema };
