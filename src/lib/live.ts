import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { decrypt, encrypt, hashToken, randomToken } from "./crypto";
import { db } from "./db";
import { assignments, groups, guesses, liveSessions, members, rounds, type Group, type LiveKind, type Round } from "./db/schema";
import { broadcastUpdate } from "./realtime";
import { roundParticipantIds } from "./wichtel";

export type DrawShowState = {
  phase: "lobby" | "ziehen" | "fertig";
  present: string[];
  order: string[];
  index: number;
  lastDrawn?: string | null;
  lastAt?: number;
};

export type ResolveShowState = {
  phase: "lobby" | "raten" | "enthuellt" | "rangliste";
  order: string[];
  index: number;
};

export type LiveSession = typeof liveSessions.$inferSelect;

function shuffle<T>(a: T[]): T[] {
  const arr = [...a];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function createLiveSession(round: Round, kind: LiveKind): Promise<string> {
  // Ältere Shows dieser Art beenden
  await db
    .update(liveSessions)
    .set({ endedAt: new Date() })
    .where(and(eq(liveSessions.roundId, round.id), eq(liveSessions.kind, kind), isNull(liveSessions.endedAt)));
  const token = randomToken(24);
  let state: DrawShowState | ResolveShowState;
  if (kind === "auslosung") {
    state = { phase: "lobby", present: [], order: [], index: 0 };
  } else {
    const receivers = await db
      .selectDistinct({ id: assignments.receiverId })
      .from(assignments)
      .where(eq(assignments.roundId, round.id));
    state = { phase: "lobby", order: shuffle(receivers.map((r) => r.id)), index: 0 };
  }
  await db.insert(liveSessions).values({
    roundId: round.id,
    kind,
    screenTokenHash: hashToken(token),
    screenTokenEnc: encrypt(token),
    channel: `ww-live-${randomToken(12)}`,
    state,
  });
  return token;
}

export async function activeLive(roundId: string, kind?: LiveKind): Promise<LiveSession | null> {
  const rows = await db
    .select()
    .from(liveSessions)
    .where(and(eq(liveSessions.roundId, roundId), isNull(liveSessions.endedAt), kind ? eq(liveSessions.kind, kind) : undefined))
    .orderBy(desc(liveSessions.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function hadLive(roundId: string, kind: LiveKind): Promise<boolean> {
  const rows = await db
    .select({ id: liveSessions.id })
    .from(liveSessions)
    .where(and(eq(liveSessions.roundId, roundId), eq(liveSessions.kind, kind)))
    .limit(1);
  return rows.length > 0;
}

export function screenToken(session: LiveSession): string {
  return decrypt(session.screenTokenEnc);
}

export async function liveByScreenToken(token: string): Promise<{ session: LiveSession; round: Round; group: Group } | null> {
  if (!token || token.length > 64) return null;
  const rows = await db
    .select({ session: liveSessions, round: rounds, group: groups })
    .from(liveSessions)
    .innerJoin(rounds, eq(rounds.id, liveSessions.roundId))
    .innerJoin(groups, eq(groups.id, rounds.groupId))
    .where(eq(liveSessions.screenTokenHash, hashToken(token)))
    .limit(1);
  return rows[0] ?? null;
}

/** Ändert den Show-Zustand atomar und stößt alle Geräte an. */
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function updateLive<T>(
  sessionId: string,
  fn: (state: T, session: LiveSession, tx: Tx) => T | Promise<T>,
): Promise<T> {
  const result = await db.transaction(async (tx) => {
    const [session] = await tx.select().from(liveSessions).where(eq(liveSessions.id, sessionId)).for("update").limit(1);
    if (!session) throw new Error("Show nicht gefunden");
    const next = await fn(session.state as T, session, tx);
    await tx
      .update(liveSessions)
      .set({ state: next as Record<string, unknown>, updatedAt: new Date() })
      .where(eq(liveSessions.id, sessionId));
    return { next, channel: session.channel };
  });
  await broadcastUpdate(result.channel);
  return result.next;
}

export async function endLive(session: LiveSession) {
  await db.update(liveSessions).set({ endedAt: new Date(), updatedAt: new Date() }).where(eq(liveSessions.id, session.id));
  await broadcastUpdate(session.channel);
}

type PublicMember = { id: string; name: string; avatar: string; photoId: string | null };

export type PublicLiveState =
  | {
      kind: "auslosung";
      sessionId: string;
      channel: string;
      ended: boolean;
      groupName: string;
      theme: string;
      members: PublicMember[];
      drawn: string[];
      state: DrawShowState;
      current: string | null;
    }
  | {
      kind: "aufloesung";
      sessionId: string;
      channel: string;
      ended: boolean;
      groupName: string;
      theme: string;
      members: PublicMember[];
      state: ResolveShowState;
      current: string | null;
      currentGuesses: string[];
      revealedGivers: string[] | null;
      leaderboard: { id: string; points: number }[] | null;
      undercover: string[] | null;
    };

/** Was Bildschirm und Handys sehen dürfen. Bei der Auslosung niemals wer wen hat. */
export async function publicLiveState(session: LiveSession, round: Round, group: Group): Promise<PublicLiveState> {
  const ids = await roundParticipantIds(round.id);
  const people = ids.length
    ? await db
        .select({ id: members.id, name: members.name, avatar: members.avatar, photoId: members.photoId })
        .from(members)
        .where(inArray(members.id, ids))
    : [];
  const base = {
    sessionId: session.id,
    channel: session.channel,
    ended: Boolean(session.endedAt),
    groupName: group.name,
    theme: group.theme,
    members: people,
  };

  if (session.kind === "auslosung") {
    const state = session.state as DrawShowState;
    const drawnRows = await db
      .selectDistinct({ id: assignments.giverId })
      .from(assignments)
      .where(and(eq(assignments.roundId, round.id), sql`${assignments.revealedAt} is not null`));
    const current = state.phase === "ziehen" ? (state.order[state.index] ?? null) : null;
    return { kind: "auslosung", ...base, drawn: drawnRows.map((r) => r.id), state, current };
  }

  const state = session.state as ResolveShowState;
  const current = state.phase === "raten" || state.phase === "enthuellt" ? (state.order[state.index] ?? null) : null;
  let currentGuesses: string[] = [];
  let revealedGivers: string[] | null = null;
  if (current) {
    const g = await db
      .select({ id: guesses.guessedId })
      .from(guesses)
      .where(and(eq(guesses.roundId, round.id), eq(guesses.guesserId, current)));
    currentGuesses = g.map((x) => x.id);
    if (state.phase === "enthuellt") {
      const givers = await db
        .select({ id: assignments.giverId })
        .from(assignments)
        .where(and(eq(assignments.roundId, round.id), eq(assignments.receiverId, current)));
      revealedGivers = givers.map((x) => x.id);
    }
  }
  let leaderboard: { id: string; points: number }[] | null = null;
  let undercover: string[] | null = null;
  if (state.phase === "rangliste") {
    const score = await guessScores(round.id);
    leaderboard = score.leaderboard;
    undercover = score.undercover;
  }
  return { kind: "aufloesung", ...base, state, current, currentGuesses, revealedGivers, leaderboard, undercover };
}

/** Punkte im Rate-Spiel: richtige Tipps je Person, und wer nie enttarnt wurde. */
export async function guessScores(roundId: string) {
  const [pairs, g] = await Promise.all([
    db
      .select({ giver: assignments.giverId, receiver: assignments.receiverId })
      .from(assignments)
      .where(eq(assignments.roundId, roundId)),
    db.select({ guesser: guesses.guesserId, guessed: guesses.guessedId }).from(guesses).where(eq(guesses.roundId, roundId)),
  ]);
  const truth = new Set(pairs.map((p) => `${p.giver}>${p.receiver}`));
  const points = new Map<string, number>();
  const caught = new Set<string>();
  for (const x of g) {
    if (truth.has(`${x.guessed}>${x.guesser}`)) {
      points.set(x.guesser, (points.get(x.guesser) ?? 0) + 1);
      caught.add(`${x.guessed}>${x.guesser}`);
    }
  }
  const people = new Set(pairs.flatMap((p) => [p.giver, p.receiver]));
  const leaderboard = [...people].map((id) => ({ id, points: points.get(id) ?? 0 })).sort((a, b) => b.points - a.points);
  const givers = new Set(pairs.map((p) => p.giver));
  const undercover = [...givers].filter((gv) =>
    pairs.filter((p) => p.giver === gv).every((p) => !caught.has(`${p.giver}>${p.receiver}`)),
  );
  return { leaderboard, undercover };
}
