import "server-only";
import { eq, inArray } from "drizzle-orm";
import { sendNotification, setVapidDetails } from "web-push";
import { decrypt } from "./crypto";
import { db } from "./db";
import { members, pushSubscriptions } from "./db/schema";

let configured = false;
function configure(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  setVapidDetails(process.env.VAPID_SUBJECT || "mailto:wichtelwerk@example.org", pub, priv);
  configured = true;
  return true;
}

/** `path` wird an die persönliche Seite des Mitglieds angehängt, z. B. "" oder "#post". */
export type PushPayload = { title: string; body: string; path?: string; tag?: string };

export async function pushToMembers(memberIds: string[], payload: PushPayload) {
  if (!memberIds.length || !configure()) return;
  const subs = await db
    .select({ sub: pushSubscriptions, tokenEnc: members.tokenEnc })
    .from(pushSubscriptions)
    .innerJoin(members, eq(members.id, pushSubscriptions.memberId))
    .where(inArray(pushSubscriptions.memberId, memberIds));
  await Promise.all(
    subs.map(async ({ sub, tokenEnc }) => {
      const url = `/m/${decrypt(tokenEnc)}${payload.path ?? ""}`;
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title: payload.title, body: payload.body, url, tag: payload.tag }),
          { TTL: 60 * 60 * 24 },
        );
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
      }
    }),
  );
}

export function pushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}
