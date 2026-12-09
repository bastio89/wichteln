"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { clientIp, createSession, destroySession, getAccount, requireAccount } from "@/lib/auth";
import { hashPassword, hashToken, randomCode, verifyPassword } from "@/lib/crypto";
import { db } from "@/lib/db";
import { accounts, passkeys, recoveryCodes } from "@/lib/db/schema";
import { rateLimit } from "@/lib/ratelimit";

export type AuthState = { error?: string; ok?: string; codes?: string[] } | null;

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Der Benutzername braucht mindestens 3 Zeichen.")
  .max(30, "Der Benutzername darf höchstens 30 Zeichen haben.")
  .regex(/^[a-z0-9._-]+$/, "Bitte nur Kleinbuchstaben, Zahlen, Punkt, Minus oder Unterstrich.");

const passwordSchema = z.string().min(8, "Das Passwort braucht mindestens 8 Zeichen.").max(200);

function safeNext(next: FormDataEntryValue | null): string {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/konto";
}

async function newRecoveryCodes(accountId: string): Promise<string[]> {
  const codes = Array.from({ length: 8 }, () => `${randomCode(4)}-${randomCode(4)}`);
  await db.delete(recoveryCodes).where(eq(recoveryCodes.accountId, accountId));
  await db.insert(recoveryCodes).values(codes.map((c) => ({ accountId, codeHash: hashToken(`rc:${c}`) })));
  return codes;
}

export async function registerAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const parsed = z
    .object({
      username: usernameSchema,
      displayName: z.string().trim().min(1, "Wie heißt du?").max(40),
      password: passwordSchema,
    })
    .safeParse({ username: fd.get("username"), displayName: fd.get("displayName"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const ip = await clientIp();
  if (!(await rateLimit(`register:${ip}`, 8, 3600))) return { error: "Zu viele Versuche. Bitte probiere es später noch einmal." };

  const { username, displayName, password } = parsed.data;
  const exists = await db.select({ id: accounts.id }).from(accounts).where(sql`lower(${accounts.username}) = ${username}`).limit(1);
  if (exists.length) return { error: "Diesen Benutzernamen gibt es schon. Wie wäre es mit einer Variante?" };

  const [account] = await db
    .insert(accounts)
    .values({ username, displayName, passwordHash: await hashPassword(password) })
    .returning({ id: accounts.id });
  await createSession(account.id);
  const codes = await newRecoveryCodes(account.id);
  return { ok: "Konto angelegt!", codes };
}

export async function loginAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const ip = await clientIp();
  if (!(await rateLimit(`login:${ip}:${username}`, 10, 900)) || !(await rateLimit(`login-ip:${ip}`, 40, 900)))
    return { error: "Zu viele Versuche. Bitte warte ein paar Minuten." };
  const [account] = await db.select().from(accounts).where(sql`lower(${accounts.username}) = ${username}`).limit(1);
  if (!account || !(await verifyPassword(password, account.passwordHash)))
    return { error: "Benutzername oder Passwort stimmen nicht." };
  await createSession(account.id);
  redirect(safeNext(fd.get("weiter")));
}

export async function recoveryLoginAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const code = String(fd.get("code") ?? "").trim().toLowerCase();
  const ip = await clientIp();
  if (!(await rateLimit(`recover:${ip}`, 10, 3600))) return { error: "Zu viele Versuche. Bitte warte etwas." };
  const [account] = await db.select().from(accounts).where(sql`lower(${accounts.username}) = ${username}`).limit(1);
  if (!account) return { error: "Benutzername oder Code stimmen nicht." };
  const [match] = await db
    .update(recoveryCodes)
    .set({ usedAt: new Date() })
    .where(
      and(eq(recoveryCodes.accountId, account.id), eq(recoveryCodes.codeHash, hashToken(`rc:${code}`)), isNull(recoveryCodes.usedAt)),
    )
    .returning({ id: recoveryCodes.id });
  if (!match) return { error: "Benutzername oder Code stimmen nicht." };
  await createSession(account.id);
  redirect("/konto?wiederhergestellt=1");
}

export async function logoutAction() {
  await destroySession();
  redirect("/");
}

export async function changePasswordAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const account = await requireAccount();
  const parsed = passwordSchema.safeParse(fd.get("password"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  await db.update(accounts).set({ passwordHash: await hashPassword(parsed.data) }).where(eq(accounts.id, account.id));
  return { ok: "Neues Passwort gespeichert." };
}

export async function updateProfileAction(_prev: AuthState, fd: FormData): Promise<AuthState> {
  const account = await requireAccount();
  const name = String(fd.get("displayName") ?? "").trim().slice(0, 40);
  if (!name) return { error: "Bitte gib einen Namen ein." };
  await db.update(accounts).set({ displayName: name }).where(eq(accounts.id, account.id));
  revalidatePath("/konto");
  return { ok: "Gespeichert." };
}

export async function regenerateCodesAction(): Promise<AuthState> {
  const account = await getAccount();
  if (!account) return { error: "Bitte melde dich an." };
  return { ok: "Neue Codes erstellt.", codes: await newRecoveryCodes(account.id) };
}

export async function deletePasskeyAction(fd: FormData) {
  const account = await requireAccount();
  const id = String(fd.get("id") ?? "");
  await db.delete(passkeys).where(and(eq(passkeys.id, id), eq(passkeys.accountId, account.id)));
  revalidatePath("/konto");
}
