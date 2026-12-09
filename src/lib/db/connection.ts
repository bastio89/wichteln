import type postgres from "postgres";

const APP_ROLE = "wichteln_app";

/**
 * Verbindungsdaten ermitteln:
 * 1. DATABASE_URL, falls gesetzt (lokal oder manuell in Vercel eingetragen).
 * 2. Sonst Host aus POSTGRES_URL der Supabase-Vercel-Integration, aber immer mit der
 *    eingeschränkten Rolle wichteln_app und WICHTELN_DB_PASSWORD – nie als postgres-Superuser.
 */
type ConnOptions = Pick<
  postgres.Options<Record<string, never>>,
  "host" | "port" | "database" | "username" | "password" | "ssl"
> & {
  url?: string;
};

export function connectionOptions(env: Record<string, string | undefined> = process.env): ConnOptions {
  if (env.DATABASE_URL) return { url: env.DATABASE_URL };

  const password = env.WICHTELN_DB_PASSWORD;
  const integrationUrl = env.POSTGRES_URL;
  if (!password || !integrationUrl) {
    throw new Error("Datenbank nicht konfiguriert: DATABASE_URL oder WICHTELN_DB_PASSWORD + POSTGRES_URL setzen");
  }
  const u = new URL(integrationUrl);
  const host = u.hostname;
  const pooler = host.endsWith(".pooler.supabase.com");
  // Pooler-Benutzer haben die Form <rolle>.<projekt-ref>
  const ref =
    decodeURIComponent(u.username).split(".")[1] ||
    (env.NEXT_PUBLIC_SUPABASE_URL ? new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0] : "");
  if (pooler && !ref) throw new Error("Supabase-Projekt-Ref nicht ermittelbar");
  return {
    host,
    // Transaktions-Pooler (6543) – passt zu vielen kurzlebigen Serverless-Funktionen
    port: pooler ? 6543 : Number(u.port || 5432),
    database: u.pathname.slice(1) || "postgres",
    username: pooler ? `${APP_ROLE}.${ref}` : APP_ROLE,
    password,
    ssl: "require",
  };
}
