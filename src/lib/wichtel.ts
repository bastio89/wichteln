import "server-only";
import { and, asc, desc, eq, inArray, isNull, lt, gte, or } from "drizzle-orm";
import { decrypt, encrypt, hashToken, randomToken } from "./crypto";
import { db } from "./db";
import {
  assignments,
  exclusions,
  groupEvents,
  groups,
  members,
  roundMembers,
  rounds,
  type Group,
  type Member,
  type Round,
  type RoundModules,
  type RoundRules,
} from "./db/schema";
import { DEFAULT_MODULES, DEFAULT_RULES } from "./constants";
import { buildForbidden, draw, type DrawProblem } from "./draw";

export function rulesOf(round: Pick<Round, "rules">): RoundRules {
  return { ...DEFAULT_RULES, ...(round.rules ?? {}) };
}

export function modulesOf(round: Pick<Round, "modules">): RoundModules {
  return { ...DEFAULT_MODULES, ...(round.modules ?? {}) };
}

export function newMemberCredentials() {
  const token = randomToken(24);
  return { token, tokenHash: hashToken(token), tokenEnc: encrypt(token) };
}

export function memberToken(member: Pick<Member, "tokenEnc">): string {
  return decrypt(member.tokenEnc);
}

export async function memberByToken(token: string): Promise<{ member: Member; group: Group } | null> {
  if (!token || token.length < 20 || token.length > 64) return null;
  const rows = await db
    .select({ member: members, group: groups })
    .from(members)
    .innerJoin(groups, eq(groups.id, members.groupId))
    .where(and(eq(members.tokenHash, hashToken(token)), isNull(members.removedAt)))
    .limit(1);
  return rows[0] ?? null;
}

export async function currentRound(groupId: string): Promise<Round | null> {
  const rows = await db
    .select()
    .from(rounds)
    .where(and(eq(rounds.groupId, groupId), eq(rounds.imported, false)))
    .orderBy(desc(rounds.year), desc(rounds.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function groupMembers(groupId: string): Promise<Member[]> {
  return db
    .select()
    .from(members)
    .where(and(eq(members.groupId, groupId), isNull(members.removedAt)))
    .orderBy(asc(members.createdAt));
}

export async function roundParticipantIds(roundId: string): Promise<string[]> {
  const rows = await db.select({ id: roundMembers.memberId }).from(roundMembers).where(eq(roundMembers.roundId, roundId));
  return rows.map((r) => r.id);
}

export async function logEvent(groupId: string, roundId: string | null, kind: string, text: string) {
  await db.insert(groupEvents).values({ groupId, roundId, kind, text });
}

export function pairingsVisible(round: Pick<Round, "status">): boolean {
  return round.status === "aufgeloest" || round.status === "archiviert";
}

export function revealOpen(round: Pick<Round, "status" | "revealAt" | "revealMode">): boolean {
  if (round.status === "planung") return false;
  if (round.revealAt && round.revealAt.getTime() > Date.now()) return false;
  return true;
}

export function explainProblem(problem: DrawProblem, names: Map<string, string>): string {
  const n = (id: string) => names.get(id) ?? "jemand";
  switch (problem.code) {
    case "zu-wenige":
      return `Für diese Regeln braucht ihr mindestens ${problem.min} Teilnehmer.`;
    case "giver-ohne-optionen":
      return `Für ${n(problem.memberId)} bleibt mit diesen Regeln niemand zum Beschenken übrig. Lockert Ausschlüsse, Haushalte oder die „Nicht wie in den Vorjahren“-Regel.`;
    case "receiver-ohne-schenker":
      return `${n(problem.memberId)} kann mit diesen Regeln von niemandem gezogen werden. Lockert Ausschlüsse, Haushalte oder die „Nicht wie in den Vorjahren“-Regel.`;
    case "keine-loesung":
      return "Mit diesen Regeln geht die Auslosung leider nicht auf. Probiert es mit weniger Ausschlüssen, ohne „großer Kreis“ oder ohne „Keine Gegenseitigkeit“.";
  }
}

/** Bereitet die Auslosung vor: Teilnehmer, Verbote, Regeln. */
export async function prepareDraw(round: Round) {
  const rules = rulesOf(round);
  const ids = await roundParticipantIds(round.id);
  const people = ids.length
    ? await db.select().from(members).where(and(inArray(members.id, ids), isNull(members.removedAt)))
    : [];
  const excl = await db.select().from(exclusions).where(eq(exclusions.groupId, round.groupId));

  let history: { giverId: string; receiverId: string }[] = [];
  if (rules.noRepeatYears > 0) {
    const pastRounds = await db
      .select({ id: rounds.id })
      .from(rounds)
      .where(
        and(
          eq(rounds.groupId, round.groupId),
          lt(rounds.year, round.year),
          gte(rounds.year, round.year - rules.noRepeatYears),
          or(eq(rounds.imported, true), inArray(rounds.status, ["gezogen", "aufgeloest", "archiviert"])),
        ),
      );
    if (pastRounds.length) {
      history = await db
        .select({ giverId: assignments.giverId, receiverId: assignments.receiverId })
        .from(assignments)
        .where(inArray(assignments.roundId, pastRounds.map((r) => r.id)));
    }
  }

  const forbidden = buildForbidden({
    participants: people.map((p) => ({ id: p.id, household: p.household })),
    households: rules.households,
    exclusions: excl,
    history,
  });
  const names = new Map(people.map((p) => [p.id, p.name]));
  return { rules, people, forbidden, names };
}

export async function checkDraw(round: Round): Promise<{ ok: true; count: number } | { ok: false; message: string }> {
  const { rules, people, forbidden, names } = await prepareDraw(round);
  const res = draw({
    participants: people.map((p) => p.id),
    forbidden,
    noMutual: rules.noMutual,
    bigCircle: rules.bigCircle,
    giftsPerPerson: rules.giftsPerPerson === 2 ? 2 : 1,
  });
  if (!res.ok) return { ok: false, message: explainProblem(res.problem, names) };
  return { ok: true, count: people.length };
}

/** Lost aus und speichert die Zuordnung. Wirft bei Problemen einen Fehler mit verständlicher Meldung. */
export async function executeDraw(round: Round): Promise<void> {
  const { rules, people, forbidden, names } = await prepareDraw(round);
  const res = draw({
    participants: people.map((p) => p.id),
    forbidden,
    noMutual: rules.noMutual,
    bigCircle: rules.bigCircle,
    giftsPerPerson: rules.giftsPerPerson === 2 ? 2 : 1,
  });
  if (!res.ok) throw new Error(explainProblem(res.problem, names));
  await db.transaction(async (tx) => {
    await tx.delete(assignments).where(eq(assignments.roundId, round.id));
    await tx.insert(assignments).values(res.pairs.map(([giverId, receiverId]) => ({ roundId: round.id, giverId, receiverId })));
    await tx.update(rounds).set({ status: "gezogen", drawnAt: new Date() }).where(eq(rounds.id, round.id));
  });
}
