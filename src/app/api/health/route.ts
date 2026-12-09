import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Kurzer Gesundheitscheck: läuft die App und erreicht sie die Datenbank? */
export async function GET() {
  try {
    await db.execute(sql`select 1 from wichteln.rate_limits limit 1`);
    return NextResponse.json({ ok: true, db: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("health: Datenbank nicht erreichbar", err);
    return NextResponse.json({ ok: false, db: "nicht erreichbar" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
