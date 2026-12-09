import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { photos, rounds } from "@/lib/db/schema";
import { memberByToken } from "@/lib/wichtel";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = new URL(req.url).searchParams.get("m") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Nicht gefunden", { status: 404 });
  const found = await memberByToken(token);
  if (!found) return new Response("Kein Zugriff", { status: 403 });
  const [photo] = await db
    .select({ data: photos.data, mime: photos.mime })
    .from(photos)
    .innerJoin(rounds, eq(rounds.id, photos.roundId))
    .where(and(eq(photos.id, id), eq(rounds.groupId, found.group.id)))
    .limit(1);
  if (!photo) return new Response("Nicht gefunden", { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: {
      "Content-Type": photo.mime,
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
