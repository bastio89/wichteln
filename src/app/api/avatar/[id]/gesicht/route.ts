import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { avatarPhotos } from "@/lib/db/schema";

/** Nur das Gesicht (ohne Rahmen) zum Profilbild – gleiche Regeln wie /api/avatar/[id]. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
    return new Response("Nicht gefunden", { status: 404 });
  }
  const [photo] = await db
    .select({ data: avatarPhotos.faceData, mime: avatarPhotos.faceMime })
    .from(avatarPhotos)
    .where(and(eq(avatarPhotos.id, id), isNotNull(avatarPhotos.faceData)))
    .limit(1);
  if (!photo?.data || !photo.mime) return new Response("Nicht gefunden", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
