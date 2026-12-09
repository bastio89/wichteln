"use server";
import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { adminInvites, groupAdmins } from "@/lib/db/schema";
import { findAdminInvite, organizerAccess } from "@/lib/orga";
import { currentRound, logEvent } from "@/lib/wichtel";

export async function acceptAdminInviteAction(token: string) {
  const account = await requireAccount(`/orga/${token}`);
  const found = await findAdminInvite(token);
  if (!found) redirect(`/orga/${token}`);
  const groupId = found.group.id;
  if (!(await organizerAccess(groupId, account.id))) {
    // Einladung atomar verbrauchen, damit ein Link nur einmal wirkt
    const used = await db
      .update(adminInvites)
      .set({ usedAt: new Date(), usedBy: account.id })
      .where(and(eq(adminInvites.id, found.invite.id), isNull(adminInvites.usedAt)))
      .returning({ id: adminInvites.id });
    if (used.length === 0) redirect(`/orga/${token}`);
    await db.insert(groupAdmins).values({ groupId, accountId: account.id }).onConflictDoNothing();
    const round = await currentRound(groupId);
    await logEvent(groupId, round?.id ?? null, "orga", `👑 ${account.displayName} organisiert jetzt mit.`);
  }
  redirect(`/gruppen/${groupId}`);
}
