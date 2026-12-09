import { and, eq, isNull, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { assignments, members, rounds, type Group, type Round } from "@/lib/db/schema";
import {
  activeLive,
  endLive,
  liveByScreenToken,
  publicLiveState,
  updateLive,
  type DrawShowState,
  type LiveSession,
  type ResolveShowState,
} from "@/lib/live";
import { currentRound, logEvent, memberByToken } from "@/lib/wichtel";

type Viewer =
  | { kind: "screen"; session: LiveSession; round: Round; group: Group }
  | { kind: "member"; memberId: string; session: LiveSession | null; round: Round; group: Group };

async function resolveViewer(screen: string | null, m: string | null): Promise<Viewer | null> {
  if (screen) {
    const found = await liveByScreenToken(screen);
    return found ? { kind: "screen", ...found } : null;
  }
  if (m) {
    const found = await memberByToken(m);
    if (!found) return null;
    const round = await currentRound(found.group.id);
    if (!round) return null;
    const session = await activeLive(round.id);
    return { kind: "member", memberId: found.member.id, session, round, group: found.group };
  }
  return null;
}

async function stateFor(v: Viewer) {
  if (!v.session) return { none: true };
  const [freshRound] = await db.select().from(rounds).where(eq(rounds.id, v.round.id));
  const pub = await publicLiveState(v.session, freshRound, v.group);
  if (v.kind === "member") {
    const mine = await db
      .select({ revealedAt: assignments.revealedAt })
      .from(assignments)
      .where(and(eq(assignments.roundId, v.round.id), eq(assignments.giverId, v.memberId)));
    return {
      ...pub,
      me: v.memberId,
      iDrew: mine.length > 0 && mine.every((x) => x.revealedAt),
      revealStyle: freshRound.revealStyle,
    };
  }
  return { ...pub, screen: true, groupId: v.group.id };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const v = await resolveViewer(url.searchParams.get("screen"), url.searchParams.get("m"));
  if (!v) return NextResponse.json({ error: "Kein Zugriff" }, { status: 403 });
  return NextResponse.json(await stateFor(v), { headers: { "Cache-Control": "no-store" } });
}

function shuffle<T>(a: T[]): T[] {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { screen?: string; m?: string; action?: string };
  const v = await resolveViewer(body.screen ?? null, body.m ?? null);
  if (!v || !v.session) return NextResponse.json({ error: "Keine laufende Show" }, { status: 403 });
  const session = v.session;
  const round = v.round;
  if (session.endedAt) return NextResponse.json({ error: "Die Show ist schon vorbei." }, { status: 409 });

  // ---------------------------------------------------------------- Auslosung
  if (session.kind === "auslosung") {
    if (v.kind === "member" && body.action === "present") {
      await updateLive<DrawShowState>(session.id, (s) => ({
        ...s,
        present: s.present.includes(v.memberId) ? s.present : [...s.present, v.memberId],
        // Wer während der Ziehung dazukommt, wird hinten angestellt
        order: s.phase === "ziehen" && !s.order.includes(v.memberId) ? [...s.order, v.memberId] : s.order,
      }));
      return NextResponse.json({ ok: true });
    }

    if (v.kind === "member" && body.action === "draw") {
      let receivers: { name: string; avatar: string; photoId: string | null }[] = [];
      let error: string | null = null;
      await updateLive<DrawShowState>(session.id, async (s, _session, tx) => {
        if (s.phase !== "ziehen" || s.order[s.index] !== v.memberId) {
          error = "Du bist gerade nicht dran.";
          return s;
        }
        const rows = await tx
          .select({ name: members.name, avatar: members.avatar, photoId: members.photoId })
          .from(assignments)
          .innerJoin(members, eq(members.id, assignments.receiverId))
          .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, v.memberId)));
        await tx
          .update(assignments)
          .set({ revealedAt: new Date() })
          .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, v.memberId), isNull(assignments.revealedAt)));
        receivers = rows;
        const index = s.index + 1;
        return { ...s, index, lastDrawn: v.memberId, lastAt: Date.now(), phase: index >= s.order.length ? "fertig" : "ziehen" };
      });
      if (error) return NextResponse.json({ error }, { status: 409 });
      return NextResponse.json({ receivers });
    }

    if (v.kind === "screen") {
      if (body.action === "start") {
        const drawn = await db
          .selectDistinct({ id: assignments.giverId })
          .from(assignments)
          .where(and(eq(assignments.roundId, round.id), isNotNull(assignments.revealedAt)));
        const drawnSet = new Set(drawn.map((d) => d.id));
        const givers = await db
          .selectDistinct({ id: assignments.giverId })
          .from(assignments)
          .where(eq(assignments.roundId, round.id));
        await updateLive<DrawShowState>(session.id, (s) => {
          const open = givers.map((g) => g.id).filter((id) => !drawnSet.has(id));
          const present = shuffle(open.filter((id) => s.present.includes(id)));
          const absent = shuffle(open.filter((id) => !s.present.includes(id)));
          const order = [...present, ...absent];
          return { ...s, phase: order.length ? "ziehen" : "fertig", order, index: 0, lastDrawn: null };
        });
      } else if (body.action === "skip") {
        await updateLive<DrawShowState>(session.id, (s) => {
          if (s.phase !== "ziehen") return s;
          const index = s.index + 1;
          return { ...s, index, phase: index >= s.order.length ? "fertig" : "ziehen" };
        });
      } else if (body.action === "end") {
        await updateLive<DrawShowState>(session.id, (s) => ({ ...s, phase: "fertig" }));
        await endLive(session);
        await logEvent(
          v.group.id,
          round.id,
          "live",
          "🎬 Die Live-Ziehung ist beendet. Wer noch nicht gezogen hat, öffnet sein Los über seinen Link.",
        );
      }
      return NextResponse.json({ ok: true });
    }
  }

  // ---------------------------------------------------------------- Auflösung
  if (session.kind === "aufloesung" && v.kind === "screen") {
    const finish = async () => {
      const [r] = await db.select({ status: rounds.status }).from(rounds).where(eq(rounds.id, round.id));
      if (r?.status === "gezogen") {
        await db.update(rounds).set({ status: "aufgeloest", resolvedAt: new Date() }).where(eq(rounds.id, round.id));
        await logEvent(
          v.group.id,
          round.id,
          "resolve",
          "🎉 Die große Auflösung ist vorbei – alle sehen jetzt, wer wen beschenkt hat.",
        );
      }
    };
    if (body.action === "start") {
      await updateLive<ResolveShowState>(session.id, (s) => ({ ...s, phase: s.order.length ? "raten" : "rangliste", index: 0 }));
    } else if (body.action === "reveal") {
      await updateLive<ResolveShowState>(session.id, (s) => (s.phase === "raten" ? { ...s, phase: "enthuellt" } : s));
    } else if (body.action === "next") {
      const next = await updateLive<ResolveShowState>(session.id, (s) => {
        if (s.phase !== "enthuellt") return s;
        const index = s.index + 1;
        return index >= s.order.length ? { ...s, phase: "rangliste" } : { ...s, index, phase: "raten" };
      });
      if (next.phase === "rangliste") await finish();
    } else if (body.action === "end") {
      await finish();
      await endLive(session);
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unbekannte Aktion" }, { status: 400 });
}
