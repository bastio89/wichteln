import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hashToken, randomToken } from "./crypto";
import { db } from "./db";
import { accountSessions, accounts, type Account } from "./db/schema";

const SESSION_COOKIE = "ww_session";
const SESSION_DAYS = 180;

export async function createSession(accountId: string) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.insert(accountSessions).values({ tokenHash: hashToken(token), accountId, expiresAt });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(accountSessions).where(eq(accountSessions.tokenHash, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

export const getAccount = cache(async (): Promise<Account | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ account: accounts })
    .from(accountSessions)
    .innerJoin(accounts, eq(accounts.id, accountSessions.accountId))
    .where(and(eq(accountSessions.tokenHash, hashToken(token)), gt(accountSessions.expiresAt, new Date())))
    .limit(1);
  return rows[0]?.account ?? null;
});

export async function requireAccount(next?: string): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect(`/konto/anmelden${next ? `?weiter=${encodeURIComponent(next)}` : ""}`);
  return account;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unbekannt";
}

/** Öffentliche Adresse der App, z. B. https://wichtelwerk.vercel.app */
export async function appOrigin(): Promise<string> {
  if (process.env.APP_ORIGIN) return process.env.APP_ORIGIN.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
