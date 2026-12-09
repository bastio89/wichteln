import { and, desc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { assignments, guesses, members, messages, rounds, thanksPosts, thanksReactions, wishes } from "@/lib/db/schema";
import { guessScores } from "@/lib/live";
import { memberByToken, modulesOf, roundParticipantIds } from "@/lib/wichtel";
import { ThemeSetter } from "@/components/ThemeSetter";
import { WrappedStory, type WrappedData } from "./WrappedStory";

export const metadata: Metadata = { title: "Wichtel-Wrapped", referrer: "no-referrer" };

function Notice({ token, text }: { token: string; text: string }) {
  return (
    <div className="mx-auto mt-10 max-w-md card text-center">
      <div className="text-6xl">📊</div>
      <p className="mt-2 text-ink-soft">{text}</p>
      <Link href={`/m/${token}`} className="btn btn-primary mt-4">
        Zurück
      </Link>
    </div>
  );
}

export default async function WrappedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await memberByToken(token);
  if (!found) return <Notice token={token} text="Dieser Link funktioniert nicht." />;
  const { member, group } = found;

  const [round] = await db
    .select()
    .from(rounds)
    .where(and(eq(rounds.groupId, group.id), eq(rounds.imported, false), inArray(rounds.status, ["aufgeloest", "archiviert"])))
    .orderBy(desc(rounds.year), desc(rounds.createdAt))
    .limit(1);
  if (!round) return <Notice token={token} text="Das Wichtel-Wrapped gibt es nach der großen Auflösung." />;
  if (!modulesOf(round).wrapped) return <Notice token={token} text="Das Wichtel-Wrapped ist für diese Runde ausgeschaltet." />;

  const ids = await roundParticipantIds(round.id);
  const [people, pairs, msgs, wishRows, guessRows, posts, score] = await Promise.all([
    db.select({ id: members.id, name: members.name, avatar: members.avatar }).from(members).where(eq(members.groupId, group.id)),
    db.select().from(assignments).where(eq(assignments.roundId, round.id)),
    db
      .select({ kind: messages.kind, assignmentId: messages.assignmentId })
      .from(messages)
      .innerJoin(assignments, eq(assignments.id, messages.assignmentId))
      .where(eq(assignments.roundId, round.id)),
    ids.length ? db.select({ memberId: wishes.memberId }).from(wishes).where(inArray(wishes.memberId, ids)) : [],
    db.select().from(guesses).where(eq(guesses.roundId, round.id)),
    db.select({ id: thanksPosts.id, memberId: thanksPosts.memberId }).from(thanksPosts).where(eq(thanksPosts.roundId, round.id)),
    guessScores(round.id),
  ]);
  const reactions = posts.length
    ? await db.select().from(thanksReactions).where(inArray(thanksReactions.postId, posts.map((p) => p.id)))
    : [];

  const person = (id: string) => {
    const p = people.find((x) => x.id === id);
    return { name: p?.name ?? "?", avatar: p?.avatar ?? "🎁" };
  };
  const mine = pairs.filter((p) => p.giverId === member.id);
  const toMe = pairs.filter((p) => p.receiverId === member.id);
  const myAssignmentIds = new Set(mine.map((p) => p.id));
  const toMeIds = new Set(toMe.map((p) => p.id));
  const myGuesses = guessRows.filter((g) => g.guesserId === member.id).map((g) => g.guessedId);
  const myGiverIds = toMe.map((p) => p.giverId);
  const guessedRight = myGuesses.some((g) => myGiverIds.includes(g));
  const caughtBy = mine
    .map((p) => p.receiverId)
    .filter((r) => guessRows.some((g) => g.guesserId === r && g.guessedId === member.id));
  const myPoints = score.leaderboard.find((r) => r.id === member.id)?.points ?? 0;
  const rank = score.leaderboard.some((r) => r.id === member.id) ? score.leaderboard.filter((r) => r.points > myPoints).length + 1 : 0;
  const best = score.leaderboard[0];

  // Wer hat in der Gruppe die meisten Fragen gestellt?
  const askCount = new Map<string, number>();
  for (const m of msgs) {
    if (m.kind !== "frage") continue;
    const a = pairs.find((p) => p.id === m.assignmentId);
    if (a) askCount.set(a.giverId, (askCount.get(a.giverId) ?? 0) + 1);
  }
  const curious = [...askCount.entries()].sort((a, b) => b[1] - a[1])[0];

  // Beliebtester Dankes-Beitrag
  const reactionCount = new Map<string, number>();
  for (const r of reactions) reactionCount.set(r.postId, (reactionCount.get(r.postId) ?? 0) + 1);
  const topPost = [...reactionCount.entries()].sort((a, b) => b[1] - a[1])[0];
  const topPostAuthor = topPost ? posts.find((p) => p.id === topPost[0])?.memberId : undefined;

  // Geschichte über alle Jahre (inkl. importierter Runden)
  const pastRounds = await db
    .select({ id: rounds.id, year: rounds.year })
    .from(rounds)
    .where(and(eq(rounds.groupId, group.id), inArray(rounds.status, ["aufgeloest", "archiviert"])))
    .orderBy(desc(rounds.year));
  const pastPairs = pastRounds.length
    ? await db
        .select({ roundId: assignments.roundId, giverId: assignments.giverId, receiverId: assignments.receiverId })
        .from(assignments)
        .where(inArray(assignments.roundId, pastRounds.map((r) => r.id)))
    : [];
  const history = pastRounds
    .map((r) => ({
      year: r.year,
      gave: pastPairs.filter((p) => p.roundId === r.id && p.giverId === member.id).map((p) => person(p.receiverId)),
      got: pastPairs.filter((p) => p.roundId === r.id && p.receiverId === member.id).map((p) => person(p.giverId)),
    }))
    .filter((h) => h.gave.length || h.got.length);

  const data: WrappedData = {
    groupName: group.name,
    year: round.year,
    me: person(member.id),
    participated: ids.includes(member.id),
    gave: mine.map((p) => ({ ...person(p.receiverId), status: p.giftStatus })),
    got: toMe.map((p) => person(p.giverId)),
    myWishes: wishRows.filter((w) => w.memberId === member.id).length,
    asked: msgs.filter((m) => m.kind === "frage" && myAssignmentIds.has(m.assignmentId)).length,
    hints: msgs.filter((m) => m.kind === "hinweis" && myAssignmentIds.has(m.assignmentId)).length,
    receivedQuestions: msgs.filter((m) => m.kind === "frage" && toMeIds.has(m.assignmentId)).length,
    guessing: {
      enabled: modulesOf(round).guessing,
      myGuesses: myGuesses.map(person),
      guessedRight,
      caughtBy: caughtBy.map(person),
      rank,
      points: myPoints,
      best:
        best && best.points > 0
          ? { people: score.leaderboard.filter((r) => r.points === best.points).map((r) => person(r.id)), points: best.points }
          : null,
      undercover: score.undercover.map(person),
    },
    group: {
      people: ids.length,
      wishes: wishRows.length,
      questions: msgs.filter((m) => m.kind === "frage").length,
      hints: msgs.filter((m) => m.kind === "hinweis").length,
      thanks: posts.length,
      reactions: reactions.length,
      curious: curious ? { ...person(curious[0]), count: curious[1] } : null,
      topThanks: topPostAuthor && topPost ? { ...person(topPostAuthor), count: topPost[1] } : null,
    },
    history,
  };

  return (
    <>
      <ThemeSetter theme={group.theme} />
      <WrappedStory data={data} backHref={`/m/${token}`} />
    </>
  );
}
