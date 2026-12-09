import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { avatarPhotos } from "@/lib/db/schema";

/**
 * Profilbilder. Die Adresse enthält eine zufällige ID (UUID) und ist nur für die Gruppe sichtbar –
 * so klappt die Anzeige auch auf dem Fernseher der Live-Show und in der Organisator-Ansicht.
 * Jedes neue Bild bekommt eine neue ID, deshalb darf der Browser es dauerhaft zwischenspeichern.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) {
    return new Response("Nicht gefunden", { status: 404 });
  }
  const [photo] = await db
    .select({ data: avatarPhotos.data, mime: avatarPhotos.mime })
    .from(avatarPhotos)
    .where(eq(avatarPhotos.id, id))
    .limit(1);
  if (!photo) return new Response("Nicht gefunden", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
