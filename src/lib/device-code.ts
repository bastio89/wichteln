import "server-only";
import { randomInt } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { deviceCodes, members } from "@/lib/db/schema";
import { hashToken } from "@/lib/crypto";
import { memberToken } from "@/lib/wichtel";
import { CODE_ALPHABET, CODE_LENGTH, normalizeCode } from "@/lib/device-code-format";

export const CODE_TTL_MINUTES = 15;

const codeHash = (code: string) => hashToken(`device:${code}`);

/** Neuer Geräte-Code für ein Mitglied – ältere Codes dieses Mitglieds werden ungültig. */
export async function createDeviceCode(memberId: string): Promise<{ code: string; expiresAt: Date }> {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60_000);
  await db.delete(deviceCodes).where(lt(deviceCodes.expiresAt, new Date()));
  await db.delete(deviceCodes).where(eq(deviceCodes.memberId, memberId));
  await db.insert(deviceCodes).values({ codeHash: codeHash(code), memberId, expiresAt });
  return { code, expiresAt };
}

/** Code einlösen (genau einmal, solange gültig) → persönlicher Token des Mitglieds. */
export async function redeemDeviceCode(input: string): Promise<string | null> {
  const code = normalizeCode(input);
  if (!code) return null;
  await db.delete(deviceCodes).where(lt(deviceCodes.expiresAt, new Date()));
  const [row] = await db
    .delete(deviceCodes)
    .where(and(eq(deviceCodes.codeHash, codeHash(code)), gt(deviceCodes.expiresAt, new Date())))
    .returning({ memberId: deviceCodes.memberId });
  if (!row) return null;
  const [member] = await db
    .select({ tokenEnc: members.tokenEnc })
    .from(members)
    .where(and(eq(members.id, row.memberId), isNull(members.removedAt)))
    .limit(1);
  return member ? memberToken(member) : null;
}
