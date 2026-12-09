import "server-only";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { avatarPhotos, members } from "@/lib/db/schema";
import type { DancerInfo } from "@/components/dance/ElfDance";

/** Alle aktiven Mitglieder einer Gruppe als mögliche Tänzer (mit Info, ob ein freigestelltes Gesicht existiert). */
export async function groupDancers(groupId: string): Promise<DancerInfo[]> {
  const rows = await db
    .select({
      id: members.id,
      name: members.name,
      emoji: members.avatar,
      photoId: members.photoId,
      hasFace: isNotNull(avatarPhotos.faceData),
    })
    .from(members)
    .leftJoin(avatarPhotos, eq(avatarPhotos.id, members.photoId))
    .where(and(eq(members.groupId, groupId), isNull(members.removedAt)))
    .orderBy(asc(members.createdAt));
  return rows.map((r) => ({ ...r, hasFace: !!r.hasFace && !!r.photoId }));
}
