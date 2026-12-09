import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { assignments, groups, pushSubscriptions, reminderLog, roundMembers, rounds, thanksPosts, wishes } from "@/lib/db/schema";
import { pushConfigured, pushToMembers, type PushPayload } from "@/lib/push";
import { berlinDayDiff } from "@/lib/time";
import { modulesOf, revealOpen } from "@/lib/wichtel";

export const maxDuration = 60;

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Schickt eine Erinnerung höchstens einmal pro Person, Runde und Art. */
async function once(roundId: string, memberIds: string[], kind: string, payload: PushPayload): Promise<number> {
  if (!memberIds.length) return 0;
  const fresh = await db
    .insert(reminderLog)
    .values(memberIds.map((memberId) => ({ memberId, roundId, kind })))
    .onConflictDoNothing()
    .returning({ memberId: reminderLog.memberId });
  const ids = fresh.map((f) => f.memberId);
  await pushToMembers(ids, payload);
  return ids.length;
}

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "Nicht erlaubt" }, { status: 401 });
  if (!pushConfigured()) return NextResponse.json({ skipped: "Push ist nicht eingerichtet" });

  const active = await db
    .select({ round: rounds, groupName: groups.name })
    .from(rounds)
    .innerJoin(groups, eq(groups.id, rounds.groupId))
    .where(and(eq(rounds.imported, false), inArray(rounds.status, ["gezogen", "aufgeloest"])));

  const sent: Record<string, number> = {};
  const count = (k: string, n: number) => {
    if (n) sent[k] = (sent[k] ?? 0) + n;
  };

  for (const { round, groupName } of active) {
    const modules = modulesOf(round);
    if (!modules.reminders) continue;
    const ids = (await db.select({ id: roundMembers.memberId }).from(roundMembers).where(eq(roundMembers.roundId, round.id))).map((r) => r.id);
    if (!ids.length) continue;
    // Nur wer Benachrichtigungen aktiviert hat, ist überhaupt erreichbar
    const reachable = new Set(
      (await db.selectDistinct({ id: pushSubscriptions.memberId }).from(pushSubscriptions).where(inArray(pushSubscriptions.memberId, ids))).map(
        (r) => r.id,
      ),
    );
    if (!reachable.size) continue;
    const people = ids.filter((id) => reachable.has(id));
    const title = `🎁 ${groupName}`;
    const days = round.eventAt ? berlinDayDiff(round.eventAt) : null;

    if (round.status === "gezogen") {
      const pairs = await db
        .select({ giverId: assignments.giverId, revealedAt: assignments.revealedAt, giftStatus: assignments.giftStatus })
        .from(assignments)
        .where(eq(assignments.roundId, round.id));

      // 1) Los noch nicht geöffnet (nur Link-Modus, mindestens einen Tag nach der Ziehung)
      if (round.revealMode === "link" && revealOpen(round) && round.drawnAt && Date.now() - round.drawnAt.getTime() > 86_400_000) {
        const unopened = [...new Set(pairs.filter((p) => !p.revealedAt).map((p) => p.giverId))].filter((id) => reachable.has(id));
        count("los", await once(round.id, unopened, "los", { title, body: "Dein Los wartet noch auf dich – wen beschenkst du? 🤫", path: "#wichtel" }));
      }

      // 2) Wunschliste leer (frühestens einen Tag nach der Ziehung)
      if (modules.wishlist && round.drawnAt && Date.now() - round.drawnAt.getTime() > 86_400_000) {
        const withWishes = new Set(
          (await db.selectDistinct({ id: wishes.memberId }).from(wishes).where(inArray(wishes.memberId, people))).map((r) => r.id),
        );
        const empty = people.filter((id) => !withWishes.has(id));
        count(
          "wunschliste",
          await once(round.id, empty, "wunschliste", {
            title,
            body: "Dein Wichtel rätselt noch: Trag ein paar Wünsche ein, damit es ein Volltreffer wird! ✍️",
            path: "#wuensche",
          }),
        );
      }

      // 3) Countdown zur Bescherung: 7, 3 und 1 Tag(e) vorher
      if (days !== null && [7, 3, 1].includes(days)) {
        const notBought = new Set(pairs.filter((p) => p.giftStatus === "offen").map((p) => p.giverId));
        const label = days === 1 ? "Morgen ist Bescherung" : `Noch ${days} Tage bis zur Bescherung`;
        const late = people.filter((id) => modules.giftStatus && notBought.has(id));
        const fine = people.filter((id) => !late.includes(id));
        count(`tage-${days}`, await once(round.id, late, `tage-${days}`, { title, body: `${label} – hast du schon ein Geschenk? 🛍️`, path: "#wichtel" }));
        count(`tage-${days}`, await once(round.id, fine, `tage-${days}`, { title, body: `${label}! 🎄`, path: "" }));
      }
    }

    // 4) Nach der Bescherung: Dankeswand
    if (modules.thanksWall && days !== null && days <= -1 && days >= -3) {
      const posted = new Set(
        (await db.selectDistinct({ id: thanksPosts.memberId }).from(thanksPosts).where(eq(thanksPosts.roundId, round.id))).map((r) => r.id),
      );
      const quiet = people.filter((id) => !posted.has(id));
      count(
        "danke",
        await once(round.id, quiet, "danke", {
          title,
          body: "Wie war dein Geschenk? Sag Danke mit einem Foto auf der Dankeswand 📸",
          path: "#danke",
        }),
      );
    }
  }

  return NextResponse.json({ ok: true, sent });
}

// Vercel Cron ruft per GET auf; zusätzlich ist ein manueller Anstoß per POST möglich.
export const POST = GET;

