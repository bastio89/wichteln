import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { InstallCard } from "@/components/install/InstallCard";
import { InstallGuide } from "@/components/install/InstallGuide";
import { appOrigin, clientIp, getAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  assignments,
  bringItems,
  groupEvents,
  guesses,
  members,
  messages,
  photos,
  thanksPosts,
  thanksReactions,
  wishes,
} from "@/lib/db/schema";
import { activeLive, guessScores, hadLive } from "@/lib/live";
import { rateLimit } from "@/lib/ratelimit";
import { budgetText, VARIANTS } from "@/lib/constants";
import { bescherungEvent, googleCalendarUrl } from "@/lib/ics";
import { formatDateTime, formatShort, nowMs } from "@/lib/time";
import {
  currentRound,
  memberByToken,
  memberToken,
  modulesOf,
  pairingsVisible,
  revealOpen,
  roundParticipantIds,
  rulesOf,
} from "@/lib/wichtel";
import { Countdown } from "@/components/ui/Countdown";
import { CopyButton } from "@/components/ui/Share";
import { ThemeSetter } from "@/components/ThemeSetter";
import { createDeviceCodeAction, linkAccountAction, removeAvatarPhotoAction, saveAvatarPhotoAction } from "./actions";
import { CleanWelcomeParam, DevicePanel } from "./devices";
import { qrDataUrl } from "@/lib/qr";
import { Avatar, avatarSrc } from "@/components/ui/Avatar";
import { PhotoBooth } from "@/components/photo/PhotoBooth";
import { PushToggle, RememberLink } from "./client";
import {
  GivingSection,
  GuessSection,
  PostSection,
  ResolvedSection,
  ThanksSection,
  WardsSection,
  WishlistSection,
  BringSection,
  type MemberCtx,
} from "./sections";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  return { title: "Mein Wichteln", manifest: `/m/${token}/manifest.webmanifest`, referrer: "no-referrer" };
}

function InvalidLink() {
  return (
    <div className="mx-auto mt-10 max-w-md card text-center">
      <div className="text-6xl">🧐</div>
      <h1 className="mt-2 font-display text-3xl font-bold">Dieser Link funktioniert nicht</h1>
      <p className="mt-2 text-ink-soft">
        Vielleicht wurde ein neuer Link für dich ausgestellt, oder beim Kopieren ist etwas verloren gegangen. Frag einfach den
        Organisator eurer Gruppe nach deinem persönlichen Link.
      </p>
      <Link href="/" className="btn btn-primary mt-4">
        Zur Startseite
      </Link>
    </div>
  );
}

export default async function MemberPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ willkommen?: string }>;
}) {
  const { token } = await params;
  const welcome = (await searchParams).willkommen === "1";
  const found = await memberByToken(token);
  if (!found) {
    await rateLimit(`badlink:${await clientIp()}`, 30, 600);
    return <InvalidLink />;
  }
  const { member, group } = found;
  const round = await currentRound(group.id);
  if (!round) return <InvalidLink />;

  // „Zuletzt da“ aktualisieren (höchstens alle 10 Minuten)
  if (!member.lastSeenAt || nowMs() - member.lastSeenAt.getTime() > 10 * 60_000) {
    await db
      .update(members)
      .set({ lastSeenAt: new Date(), claimedAt: member.claimedAt ?? new Date() })
      .where(eq(members.id, member.id));
  }

  const modules = modulesOf(round);
  const rules = rulesOf(round);
  const participantIds = await roundParticipantIds(round.id);
  const groupPeople = await db
    .select({
      id: members.id,
      name: members.name,
      avatar: members.avatar,
      photoId: members.photoId,
      guardianMemberId: members.guardianMemberId,
      tokenEnc: members.tokenEnc,
    })
    .from(members)
    .where(and(eq(members.groupId, group.id), isNull(members.removedAt)))
    .orderBy(asc(members.createdAt));
  const people = new Map(groupPeople.map((p) => [p.id, { id: p.id, name: p.name, avatar: p.avatar, photoId: p.photoId }]));
  const participants = participantIds.map((id) => people.get(id)).filter(Boolean) as {
    id: string;
    name: string;
    avatar: string;
    photoId: string | null;
  }[];

  // Mein Los (ich als Schenker)
  const givingRows = await db
    .select({ a: assignments, receiver: members })
    .from(assignments)
    .innerJoin(members, eq(members.id, assignments.receiverId))
    .where(and(eq(assignments.roundId, round.id), eq(assignments.giverId, member.id)))
    .orderBy(asc(assignments.createdAt));
  const revealed = givingRows.length > 0 && givingRows.every((g) => g.a.revealedAt);
  const receiverIds = revealed ? givingRows.map((g) => g.receiver.id) : [];
  const givingIds = givingRows.map((g) => g.a.id);

  // Post an mich (ich als Beschenkter) – ohne zu verraten, von wem
  const receivingRows = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(and(eq(assignments.roundId, round.id), eq(assignments.receiverId, member.id)))
    .orderBy(asc(assignments.createdAt));
  const receivingIds = receivingRows.map((r) => r.id);

  const [receiverWishes, threadMsgs, myWishes, myGuessRows, events, live, wards] = await Promise.all([
    receiverIds.length
      ? db.select().from(wishes).where(inArray(wishes.memberId, receiverIds)).orderBy(asc(wishes.priority), asc(wishes.createdAt))
      : [],
    givingIds.length || receivingIds.length
      ? db
          .select()
          .from(messages)
          .where(inArray(messages.assignmentId, [...givingIds, ...receivingIds]))
          .orderBy(asc(messages.createdAt))
      : [],
    db.select().from(wishes).where(eq(wishes.memberId, member.id)).orderBy(asc(wishes.priority), asc(wishes.createdAt)),
    db
      .select({ id: guesses.guessedId })
      .from(guesses)
      .where(and(eq(guesses.roundId, round.id), eq(guesses.guesserId, member.id))),
    db.select().from(groupEvents).where(eq(groupEvents.groupId, group.id)).orderBy(desc(groupEvents.createdAt)).limit(6),
    activeLive(round.id),
    Promise.resolve(groupPeople.filter((p) => p.guardianMemberId === member.id)),
  ]);

  const resolved = pairingsVisible(round);
  let resolvedData: MemberCtx["resolved"] = null;
  if (resolved) {
    const pairs = await db
      .select({ giverId: assignments.giverId, receiverId: assignments.receiverId })
      .from(assignments)
      .where(eq(assignments.roundId, round.id));
    resolvedData = { pairs, ...(await guessScores(round.id)) };
  }

  const eventPassed = round.eventAt ? round.eventAt.getTime() < nowMs() : false;
  const showThanks = modules.thanksWall && (resolved || eventPassed);
  let thanks: MemberCtx["thanks"] = [];
  if (showThanks) {
    const posts = await db
      .select({ post: thanksPosts, w: photos.width, h: photos.height })
      .from(thanksPosts)
      .leftJoin(photos, eq(photos.id, thanksPosts.photoId))
      .where(eq(thanksPosts.roundId, round.id))
      .orderBy(desc(thanksPosts.createdAt));
    const reactions = posts.length
      ? await db
          .select()
          .from(thanksReactions)
          .where(
            inArray(
              thanksReactions.postId,
              posts.map((p) => p.post.id),
            ),
          )
      : [];
    thanks = posts.map(({ post, w, h }) => ({
      ...post,
      width: w,
      height: h,
      reactions: reactions.filter((r) => r.postId === post.id),
    }));
  }

  const liveDrawActive = live?.kind === "auslosung";
  const liveDrawHappened = round.revealMode === "live" ? await hadLive(round.id, "auslosung") : false;
  const canReveal =
    revealOpen(round) && !liveDrawActive && givingRows.length > 0 && (round.revealMode === "link" || liveDrawHappened);

  const account = await getAccount();
  const origin = await appOrigin();
  const myUrl = `${origin}/m/${token}`;
  const myQr = await qrDataUrl(myUrl);

  // Mitbring-Liste: bis einen Tag nach dem Fest
  const showBring =
    modules.bring && round.status !== "archiviert" && (!round.eventAt || round.eventAt.getTime() > nowMs() - 86_400_000);
  const bring = showBring
    ? await db.select().from(bringItems).where(eq(bringItems.roundId, round.id)).orderBy(asc(bringItems.createdAt))
    : [];

  const ctx: MemberCtx = {
    token,
    member,
    group,
    round,
    modules,
    rules,
    people,
    participants,
    giving: givingRows.map((g) => ({
      id: g.a.id,
      revealedAt: g.a.revealedAt,
      giftStatus: g.a.giftStatus,
      receiver: {
        id: g.receiver.id,
        name: g.receiver.name,
        avatar: g.receiver.avatar,
        photoId: g.receiver.photoId,
        profile: g.receiver.profile,
      },
      wishes: receiverWishes.filter((w) => w.memberId === g.receiver.id),
      messages: threadMsgs.filter((m) => m.assignmentId === g.a.id),
    })),
    revealed,
    canReveal,
    receiving: receivingIds.map((id) => ({ id, messages: threadMsgs.filter((m) => m.assignmentId === id) })),
    myWishes,
    myGuesses: myGuessRows.map((g) => g.id),
    resolved: resolvedData,
    thanks,
    showThanks,
    wards: wards.map((w) => ({ id: w.id, name: w.name, avatar: w.avatar, photoId: w.photoId, url: `/m/${memberToken(w)}` })),
    isParticipant: participantIds.includes(member.id),
    bring,
  };

  const variant = VARIANTS.find((v) => v.id === round.variant);
  const budget = budgetText(round.budgetMin, round.budgetMax);

  return (
    <div className="mt-2 space-y-6">
      <ThemeSetter theme={group.theme} />
      <RememberLink token={token} group={group.name} name={member.name} avatar={member.avatar} />

      <section className="text-center">
        <p className="text-sm font-bold uppercase tracking-wider text-accent">
          {group.name} · {round.title || `Wichteln ${round.year}`}
        </p>
        {member.photoId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarSrc(member.photoId)} alt="" className="mx-auto mt-2 -mb-2 h-36 w-36 animate-wobble object-contain" />
        )}
        <h1 className="mt-1 font-display text-4xl font-bold sm:text-5xl">
          Hallo {member.name}! {!member.photoId && <span className="inline-block animate-wobble">{member.avatar}</span>}
        </h1>
        <div className="mt-2">
          <PhotoBooth
            save={saveAvatarPhotoAction.bind(null, token)}
            remove={removeAvatarPhotoAction.bind(null, token)}
            hasPhoto={!!member.photoId}
          />
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {budget && <span className="chip">💶 {budget}</span>}
          {variant && (
            <span className="chip">
              🎁 {variant.label}
              {round.variantNote ? `: ${round.variantNote}` : ""}
            </span>
          )}
          {round.eventAt && <span className="chip">🗓️ {formatDateTime(round.eventAt)}</span>}
          {round.eventPlace && <span className="chip">📍 {round.eventPlace}</span>}
        </div>
        {round.eventAt && round.eventAt.getTime() > nowMs() && (
          <div className="mt-3 flex flex-wrap justify-center gap-2 text-sm">
            <a href={`/m/${token}/kalender.ics`} className="btn btn-ghost-dark btn-sm">
              📅 In den Kalender
            </a>
            <a
              href={googleCalendarUrl(
                bescherungEvent(group, {
                  ...round,
                  eventAt: round.eventAt,
                  budget,
                  variant: variant?.label ?? null,
                }),
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost-dark btn-sm"
            >
              Google Kalender
            </a>
          </div>
        )}
        {modules.countdown && round.eventAt && round.eventAt.getTime() > nowMs() && (
          <div className="mt-5">
            <Countdown target={round.eventAt.toISOString()} label="bis zur Bescherung" />
          </div>
        )}
      </section>

      {welcome && <CleanWelcomeParam />}
      {welcome && (
        <section className="card space-y-2 border-2 border-secondary">
          <p className="font-display text-2xl font-bold">🎉 Willkommen, {member.name}!</p>
          <p>
            Das ist deine persönliche Wichtel-Seite – ohne Passwort, nur über deinen Link. Damit du sie jederzeit wiederfindest,
            leg sie am besten gleich <b>als App auf deinen Home-Bildschirm</b> oder nimm sie auf ein anderes Gerät mit.
          </p>
          <a href="#geraete" className="btn btn-secondary btn-sm">
            📱 So geht&apos;s
          </a>
        </section>
      )}

      {live && (
        <Link
          href={`/m/${token}/live`}
          className="card animate-pulse-ring flex items-center justify-between gap-3 border-2 border-primary"
        >
          <span>
            <span className="block font-display text-2xl font-bold">🎬 Live-Show läuft!</span>
            <span className="text-ink-soft">
              {live.kind === "auslosung" ? "Die Lose werden gezogen – mach mit!" : "Die große Auflösung – sei dabei!"}
            </span>
          </span>
          <span className="btn btn-primary">Mitmachen →</span>
        </Link>
      )}

      {!ctx.isParticipant && round.status !== "planung" && (
        <div className="card text-center">
          <p className="font-bold">Du bist in dieser Runde nicht mit dabei.</p>
          <p className="text-ink-soft">Nächstes Jahr wieder? Sag dem Organisator Bescheid.</p>
        </div>
      )}

      {ctx.isParticipant && <GivingSection ctx={ctx} liveDrawActive={liveDrawActive} />}
      <InstallCard pushHint={modules.reminders} />
      {ctx.isParticipant && round.status !== "planung" && (modules.questions || modules.hints) && <PostSection ctx={ctx} />}
      {ctx.isParticipant && modules.guessing && round.status === "gezogen" && <GuessSection ctx={ctx} />}
      {resolved && <ResolvedSection ctx={ctx} />}
      {modules.wishlist && <WishlistSection ctx={ctx} />}
      {showBring && <BringSection ctx={ctx} />}
      {showThanks && <ThanksSection ctx={ctx} />}

      <section className="card space-y-3">
        <h2 className="font-display text-2xl font-bold">👥 Wer ist dabei</h2>
        <div className="flex flex-wrap gap-2">
          {participants.map((p) => (
            <span key={p.id} className="chip !bg-white !text-base">
              <Avatar emoji={p.avatar} photoId={p.photoId} size={1.8} /> {p.name}
            </span>
          ))}
        </div>
      </section>

      <Link href={`/m/${token}/tanz`} className="card flex items-center justify-between gap-3 transition hover:-translate-y-0.5">
        <span>
          <span className="block font-display text-2xl font-bold">💃 Wichtel-Tanz</span>
          <span className="text-ink-soft">Eure Gruppe tanzt als Wichtel – mit euren Gesichtern. Auch als Video zum Teilen.</span>
        </span>
        <span className="btn btn-secondary shrink-0">Ansehen →</span>
      </Link>

      <WardsSection ctx={ctx} />

      {events.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-display text-2xl font-bold">📰 Neuigkeiten</h2>
          <ul className="space-y-1 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex justify-between gap-3 rounded-xl bg-white px-3 py-2">
                <span>{e.text}</span>
                <span className="shrink-0 text-ink-soft">{formatShort(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="geraete" className="card scroll-mt-4 space-y-4">
        <h2 className="font-display text-2xl font-bold">📱 Auf anderen Geräten &amp; als App</h2>
        <p className="text-sm text-ink-soft">
          Deine Wichtel-Seite hängt an deinem persönlichen Link – ein Passwort brauchst du nicht. Behalte ihn für dich: Wer ihn
          hat, kann deine Seite öffnen. So nimmst du sie auf ein anderes Gerät mit:
        </p>
        <DevicePanel qr={myQr} host={new URL(origin).host} createCode={createDeviceCodeAction.bind(null, token)} />
        <CopyButton text={myUrl} label="Meinen Link kopieren" />
        <details className="group rounded-2xl bg-paper-2 p-3" open={welcome}>
          <summary className="cursor-pointer font-semibold">📲 Auf diesem Handy als App speichern</summary>
          <div className="mt-3 space-y-2">
            <p className="text-sm text-ink-soft">
              Mach das direkt hier auf deiner Wichtel-Seite – dann öffnet die App beim Start gleich deine Seite.
            </p>
            <InstallGuide />
          </div>
        </details>
        {modules.reminders && <PushToggle token={token} vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />}
        {account ? (
          member.accountId === account.id ? (
            <p className="text-sm text-emerald-700">✓ Mit deinem Konto „{account.username}“ verknüpft.</p>
          ) : (
            <form action={linkAccountAction.bind(null, token)}>
              <button className="btn btn-ghost btn-sm">Mit meinem Konto ({account.username}) verknüpfen</button>
            </form>
          )
        ) : (
          <p className="text-sm text-ink-soft">
            Tipp: Mit einem{" "}
            <Link className="font-bold underline" href={`/konto/registrieren?weiter=${encodeURIComponent(`/m/${token}`)}`}>
              Konto
            </Link>{" "}
            hast du alle deine Wichtelgruppen an einem Ort.
          </p>
        )}
      </section>
    </div>
  );
}
