import { and, asc, count, desc, eq, inArray, ne } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import clsx from "clsx";
import { appOrigin, requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { assignments, bringItems, exclusions, groupEvents, guesses, rounds, wishes } from "@/lib/db/schema";
import { activeLive, screenToken } from "@/lib/live";
import { organizerAccess, orgaTeam } from "@/lib/orga";
import { checkDraw, currentRound, groupMembers, memberToken, modulesOf, roundParticipantIds, rulesOf } from "@/lib/wichtel";
import { ThemeSetter } from "@/components/ThemeSetter";
import { Avatar } from "@/components/ui/Avatar";
import { DrawTab, HistoryTab, MembersTab, OverviewTab, ResolveTab, RulesTab, SettingsTab, type AdminCtx } from "./tabs";

export const metadata: Metadata = { title: "Organisieren" };

const TABS = [
  { id: "uebersicht", label: "Übersicht", emoji: "🏠" },
  { id: "teilnehmer", label: "Teilnehmer", emoji: "👥" },
  { id: "regeln", label: "Regeln", emoji: "📜" },
  { id: "einstellungen", label: "Einstellungen", emoji: "⚙️" },
  { id: "auslosung", label: "Auslosung", emoji: "🎲" },
  { id: "bescherung", label: "Bescherung", emoji: "🎉" },
  { id: "verlauf", label: "Verlauf", emoji: "📚" },
] as const;

export type TabId = (typeof TABS)[number]["id"];

export default async function GroupAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; neu?: string }>;
}) {
  const { id } = await params;
  const { tab: tabParam, neu } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const account = await requireAccount(`/gruppen/${id}`);
  const access = await organizerAccess(id, account.id);
  if (!access) notFound();
  const { group, role } = access;
  const round = (await currentRound(id))!;
  const tab: TabId = TABS.some((t) => t.id === tabParam) ? (tabParam as TabId) : "uebersicht";

  const allMembers = await groupMembers(id);
  const memberIds = allMembers.map((m) => m.id);
  const [participantIds, excl, asg, wishCounts, events, history, live, guessRows, team, bring] = await Promise.all([
    roundParticipantIds(round.id),
    db.select().from(exclusions).where(eq(exclusions.groupId, id)),
    // Bewusst ohne receiverId: Der Organisator sieht keine Paarungen.
    db
      .select({ giverId: assignments.giverId, revealedAt: assignments.revealedAt, giftStatus: assignments.giftStatus })
      .from(assignments)
      .where(eq(assignments.roundId, round.id)),
    memberIds.length
      ? db
          .select({ memberId: wishes.memberId, n: count() })
          .from(wishes)
          .where(inArray(wishes.memberId, memberIds))
          .groupBy(wishes.memberId)
      : Promise.resolve([]),
    db.select().from(groupEvents).where(eq(groupEvents.groupId, id)).orderBy(desc(groupEvents.createdAt)).limit(40),
    db
      .select()
      .from(rounds)
      .where(and(eq(rounds.groupId, id), ne(rounds.id, round.id)))
      .orderBy(desc(rounds.year)),
    activeLive(round.id),
    db.selectDistinct({ id: guesses.guesserId }).from(guesses).where(eq(guesses.roundId, round.id)),
    orgaTeam(group),
    db.select().from(bringItems).where(eq(bringItems.roundId, round.id)).orderBy(asc(bringItems.createdAt)),
  ]);
  const origin = await appOrigin();
  const check = round.status === "planung" ? await checkDraw(round) : null;

  const ctx: AdminCtx = {
    group,
    round,
    rules: rulesOf(round),
    modules: modulesOf(round),
    members: allMembers,
    participantIds: new Set(participantIds),
    exclusions: excl,
    assignments: asg,
    wishCounts: new Map(wishCounts.map((w) => [w.memberId, Number(w.n)])),
    events,
    history,
    liveUrl: live ? `${origin}/show/${screenToken(live)}` : null,
    liveKind: live?.kind ?? null,
    origin,
    joinUrl: `${origin}/beitreten/${group.joinCode}`,
    memberLinks: new Map(allMembers.map((m) => [m.id, `${origin}/m/${memberToken(m)}`])),
    check,
    guessedCount: guessRows.length,
    myMember: allMembers.find((m) => m.accountId === account.id) ?? null,
    role,
    team,
    accountId: account.id,
    bring,
  };

  return (
    <div className="mt-2 space-y-5">
      <ThemeSetter theme={group.theme} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-accent">Organisieren · Runde {round.year}</p>
          <h1 className="font-display text-4xl font-bold">{group.name}</h1>
        </div>
        {ctx.myMember && (
          <Link href={ctx.memberLinks.get(ctx.myMember.id)!.replace(origin, "")} className="btn btn-accent btn-sm">
            <Avatar emoji={ctx.myMember.avatar} photoId={ctx.myMember.photoId} /> Meine Wichtel-Seite
          </Link>
        )}
      </div>

      {neu && (
        <div className="card border-2 border-accent">
          <p className="font-display text-xl font-bold">🎉 Eure Gruppe ist startklar!</p>
          <p className="text-ink-soft">
            Nächster Schritt: Lade alle ein – entweder über den Gruppenlink (jeder trägt sich selbst ein) oder du legst die Leute
            unter „Teilnehmer“ an und schickst ihnen ihren persönlichen Link.
          </p>
        </div>
      )}

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/gruppen/${id}?tab=${t.id}`}
            className={clsx("btn btn-sm shrink-0", tab === t.id ? "btn-accent" : "btn-ghost-dark")}
            scroll={false}
          >
            <span>{t.emoji}</span> {t.label}
            {t.id === "teilnehmer" && <span className="opacity-70">({participantIds.length})</span>}
          </Link>
        ))}
      </nav>

      {tab === "uebersicht" && <OverviewTab ctx={ctx} />}
      {tab === "teilnehmer" && <MembersTab ctx={ctx} />}
      {tab === "regeln" && <RulesTab ctx={ctx} />}
      {tab === "einstellungen" && <SettingsTab ctx={ctx} />}
      {tab === "auslosung" && <DrawTab ctx={ctx} />}
      {tab === "bescherung" && <ResolveTab ctx={ctx} />}
      {tab === "verlauf" && <HistoryTab ctx={ctx} />}
    </div>
  );
}
