"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { clientIp, getAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { groups, members, roundMembers } from "@/lib/db/schema";
import { rateLimit } from "@/lib/ratelimit";
import { currentRound, logEvent, newMemberCredentials } from "@/lib/wichtel";
import type { FormState } from "@/components/ui/forms";

export async function joinAction(code: string, _p: FormState, fd: FormData): Promise<FormState> {
  const [group] = await db.select().from(groups).where(eq(groups.joinCode, code)).limit(1);
  if (!group) return { error: "Diese Gruppe gibt es nicht." };
  const round = await currentRound(group.id);
  if (!group.joinOpen || !round || round.status !== "planung") return { error: "Die Anmeldung ist geschlossen." };
  const name = String(fd.get("name") ?? "")
    .trim()
    .slice(0, 40);
  if (!name) return { error: "Wie heißt du?" };
  // Schon dabei (z. B. auf einem anderen Gerät eingetragen oder vom Organisator angelegt)? Nicht doppelt anlegen.
  const [twin] = await db
    .select({ name: members.name })
    .from(members)
    .where(and(eq(members.groupId, group.id), isNull(members.removedAt), sql`lower(${members.name}) = ${name.toLowerCase()}`))
    .limit(1);
  if (twin) {
    return {
      error: `„${twin.name}“ ist in dieser Gruppe schon dabei. Bist du das? Dann öffne deinen persönlichen Link – oder hol dir auf deinem anderen Gerät einen Geräte-Code (Link unten). Bist du jemand anderes, nimm bitte einen unterscheidbaren Namen, z. B. „${twin.name} M.“.`,
    };
  }
  const ip = await clientIp();
  if (!(await rateLimit(`join:${ip}`, 25, 3600))) return { error: "Zu viele Anmeldungen von hier. Bitte später nochmal." };
  const account = await getAccount();
  const creds = newMemberCredentials();
  const [m] = await db
    .insert(members)
    .values({
      groupId: group.id,
      name,
      avatar: String(fd.get("avatar") ?? "").slice(0, 16) || "🎅",
      household:
        String(fd.get("household") ?? "")
          .trim()
          .slice(0, 40) || null,
      accountId: account?.id ?? null,
      tokenHash: creds.tokenHash,
      tokenEnc: creds.tokenEnc,
      claimedAt: new Date(),
      lastSeenAt: new Date(),
    })
    .returning({ id: members.id });
  await db.insert(roundMembers).values({ roundId: round.id, memberId: m.id });
  await logEvent(group.id, round.id, "join", `👋 ${name} ist dabei!`);
  redirect(`/m/${creds.token}?willkommen=1`);
}
