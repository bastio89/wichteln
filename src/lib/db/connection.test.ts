import { describe, expect, it } from "vitest";
import { connectionOptions } from "./connection";

const INTEGRATION =
  "postgres://postgres.abcref:geheim@aws-1-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x";

describe("connectionOptions", () => {
  it("nimmt DATABASE_URL unverändert, wenn gesetzt", () => {
    expect(connectionOptions({ DATABASE_URL: "postgres://a:b@h/d", POSTGRES_URL: INTEGRATION })).toEqual({
      url: "postgres://a:b@h/d",
    });
  });

  it("nutzt den Pooler-Host der Integration, aber die eigene Rolle und das eigene Passwort", () => {
    const o = connectionOptions({ POSTGRES_URL: INTEGRATION, WICHTELN_DB_PASSWORD: "pw" });
    expect(o).toEqual({
      host: "aws-1-eu-central-1.pooler.supabase.com",
      port: 6543,
      database: "postgres",
      username: "wichteln_app.abcref",
      password: "pw",
      ssl: "require",
    });
    // Superuser-Passwort und Supabase-Zusatzparameter dürfen nicht durchrutschen
    expect(JSON.stringify(o)).not.toContain("geheim");
    expect(JSON.stringify(o)).not.toContain("supa=");
  });

  it("ermittelt die Projekt-Ref notfalls aus der Supabase-URL und erzwingt den Transaktions-Pooler", () => {
    const o = connectionOptions({
      POSTGRES_URL: "postgres://postgres:x@aws-0-eu-central-1.pooler.supabase.com:5432/postgres",
      NEXT_PUBLIC_SUPABASE_URL: "https://abcref.supabase.co",
      WICHTELN_DB_PASSWORD: "pw",
    });
    expect(o.username).toBe("wichteln_app.abcref");
    expect(o.port).toBe(6543);
  });

  it("meldet fehlende Konfiguration klar", () => {
    expect(() => connectionOptions({})).toThrow(/nicht konfiguriert/);
    expect(() => connectionOptions({ POSTGRES_URL: INTEGRATION })).toThrow(/nicht konfiguriert/);
  });
});
