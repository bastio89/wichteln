import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";

/**
 * Einfache Begrenzung pro Schlüssel und Zeitfenster.
 * Gibt true zurück, wenn die Aktion erlaubt ist.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.execute<{ count: number }>(sql`
    insert into wichteln.rate_limits (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when wichteln.rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else wichteln.rate_limits.count + 1 end,
      window_start = case when wichteln.rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then now() else wichteln.rate_limits.window_start end
    returning count
  `);
  const count = Number((rows as unknown as { count: number }[])[0]?.count ?? 0);
  return count <= limit;
}
