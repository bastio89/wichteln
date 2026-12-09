import "server-only";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "./db";
import { accounts, adminInvites, groupAdmins, groups, type Group } from "./db/schema";
import { hashToken, randomToken } from "./crypto";

export type OrgaRole = "owner" | "admin";

/** Darf dieses Konto die Gruppe organisieren? Besitzer oder Mit-Organisator. */
export async function organizerAccess(groupId: string, accountId: string): Promise<{ group: Group; role: OrgaRole } | null> {
  const [row] = await db
    .select({ group: groups, adminId: groupAdmins.accountId })
    .from(groups)
    .leftJoin(groupAdmins, and(eq(groupAdmins.groupId, groups.id), eq(groupAdmins.accountId, accountId)))
    .where(eq(groups.id, groupId))
    .limit(1);
  if (!row) return null;
  if (row.group.ownerAccountId === accountId) return { group: row.group, role: "owner" };
  if (row.adminId) return { group: row.group, role: "admin" };
  return null;
}

/** Alle Gruppen, die das Konto organisiert (eigene und mitorganisierte). */
export async function organizedGroups(accountId: string): Promise<(Group & { role: OrgaRole })[]> {
  const rows = await db
    .select({ group: groups })
    .from(groups)
    .leftJoin(groupAdmins, and(eq(groupAdmins.groupId, groups.id), eq(groupAdmins.accountId, accountId)))
    .where(or(eq(groups.ownerAccountId, accountId), eq(groupAdmins.accountId, accountId)))
    .orderBy(desc(groups.createdAt));
  return rows.map((r) => ({ ...r.group, role: (r.group.ownerAccountId === accountId ? "owner" : "admin") as OrgaRole }));
}

/** Organisator-Team einer Gruppe: Besitzer zuerst, dann Mit-Organisatoren. */
export async function orgaTeam(group: Pick<Group, "id" | "ownerAccountId">) {
  const [owner, admins] = await Promise.all([
    db
      .select({ id: accounts.id, displayName: accounts.displayName, username: accounts.username })
      .from(accounts)
      .where(eq(accounts.id, group.ownerAccountId))
      .limit(1),
    db
      .select({ id: accounts.id, displayName: accounts.displayName, username: accounts.username, since: groupAdmins.createdAt })
      .from(groupAdmins)
      .innerJoin(accounts, eq(accounts.id, groupAdmins.accountId))
      .where(eq(groupAdmins.groupId, group.id))
      .orderBy(groupAdmins.createdAt),
  ]);
  return { owner: owner[0] ?? null, admins };
}

const INVITE_DAYS = 7;

/** Neuer Einladungslink für Mit-Organisatoren; gespeichert wird nur der Hash. */
export async function createAdminInvite(groupId: string): Promise<string> {
  const token = randomToken(24);
  await db.insert(adminInvites).values({
    groupId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 3600 * 1000),
  });
  return token;
}

/** Offene, gültige Einladung zum Token – sonst null. */
export async function findAdminInvite(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const [row] = await db
    .select({ invite: adminInvites, group: groups })
    .from(adminInvites)
    .innerJoin(groups, eq(groups.id, adminInvites.groupId))
    .where(and(eq(adminInvites.tokenHash, hashToken(token)), isNull(adminInvites.usedAt), gt(adminInvites.expiresAt, new Date())))
    .orderBy(desc(adminInvites.createdAt))
    .limit(1);
  return row ?? null;
}
