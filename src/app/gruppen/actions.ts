"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clientIp, requireAccount } from "@/lib/auth";
import { randomCode } from "@/lib/crypto";
import { db } from "@/lib/db";
import { groups, members, roundMembers, rounds } from "@/lib/db/schema";
import { rateLimit } from "@/lib/ratelimit";
import { currentYear } from "@/lib/time";
import { DEFAULT_MODULES, DEFAULT_RULES, THEMES } from "@/lib/constants";
import { newMemberCredentials } from "@/lib/wichtel";
import type { FormState } from "@/components/ui/forms";

export async function createGroupAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const account = await requireAccount("/gruppen/neu");
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Wie soll eure Gruppe heißen?").max(60),
      theme: z.enum(THEMES.map((t) => t.id) as [string, ...string[]]).catch("weihnachten"),
      year: z.coerce.number().int().min(2000).max(2100).catch(currentYear()),
      play: z.string().optional(),
      myName: z.string().trim().max(40).optional(),
      avatar: z.string().max(16).optional(),
    })
    .safeParse({
      name: fd.get("name"),
      theme: fd.get("theme"),
      year: fd.get("year"),
      play: fd.get("play") ?? undefined,
      myName: fd.get("myName") ?? undefined,
      avatar: fd.get("avatar") ?? undefined,
    });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const ip = await clientIp();
  if (!(await rateLimit(`group:${account.id}`, 20, 86400)) || !(await rateLimit(`group-ip:${ip}`, 30, 86400)))
    return { error: "Du hast heute schon sehr viele Gruppen angelegt. Morgen geht es weiter!" };

  const { name, theme, year, play, myName, avatar } = parsed.data;
  const groupId = await db.transaction(async (tx) => {
    const [group] = await tx
      .insert(groups)
      .values({ name, theme, ownerAccountId: account.id, joinCode: randomCode(10) })
      .returning({ id: groups.id });
    const [round] = await tx
      .insert(rounds)
      .values({ groupId: group.id, year, rules: DEFAULT_RULES, modules: DEFAULT_MODULES })
      .returning({ id: rounds.id });
    if (play) {
      const creds = newMemberCredentials();
      const [m] = await tx
        .insert(members)
        .values({
          groupId: group.id,
          name: myName || account.displayName,
          avatar: avatar || "🎅",
          accountId: account.id,
          tokenHash: creds.tokenHash,
          tokenEnc: creds.tokenEnc,
          claimedAt: new Date(),
        })
        .returning({ id: members.id });
      await tx.insert(roundMembers).values({ roundId: round.id, memberId: m.id });
    }
    return group.id;
  });
  redirect(`/gruppen/${groupId}?neu=1`);
}
