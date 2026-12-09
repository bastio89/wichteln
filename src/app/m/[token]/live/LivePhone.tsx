"use client";
import clsx from "clsx";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { celebrate, snowBurst } from "@/components/fx/confetti";
import { sfx } from "@/components/fx/sound";
import { byId, Leaderboard, PersonChip, useSuspense } from "@/components/live/bits";
import { useLiveState } from "@/components/live/useLiveState";
import type { Receiver } from "@/components/reveal/RevealResult";
import type { RevealStyle } from "@/lib/db/schema";
import type { PublicLiveState } from "@/lib/live";
import { RevealByStyle } from "../client";

type MemberExtras = { me: string; iDrew: boolean; revealStyle: RevealStyle };
type PhoneState = (PublicLiveState & MemberExtras) | { none: true; channel?: undefined };
type DrawState = Extract<PublicLiveState, { kind: "auslosung" }> & MemberExtras;
type ResolveState = Extract<PublicLiveState, { kind: "aufloesung" }> & MemberExtras;

function buzz(pattern: number | number[]) {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  // Browser erlauben Vibration erst nach einer ersten Berührung der Seite
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate(pattern);
}

export function LivePhone({ token, myName }: { token: string; myName: string }) {
  const { state, error, send } = useLiveState<PhoneState>({ m: token });
  const back = (
    <Link href={`/m/${token}`} className="btn btn-ghost-dark btn-sm">
      ← Meine Wichtel-Seite
    </Link>
  );

  return (
    <div className="mx-auto max-w-md space-y-4 pt-2">
      <div className="flex items-center justify-between">
        {back}
        <span className="chip">🎬 Live</span>
      </div>
      {!state && <div className="card text-center text-ink-soft">Verbinde mit der Show …</div>}
      {state && "none" in state && (
        <div className="card text-center">
          <div className="text-6xl">📺</div>
          <h1 className="mt-2 font-display text-2xl font-bold">Gerade läuft keine Live-Show</h1>
          <p className="mt-1 text-ink-soft">
            Sobald der Organisator die Show startet, geht es hier los. Lass die Seite einfach offen.
          </p>
        </div>
      )}
      {state && !("none" in state) && state.ended && (
        <div className="card text-center">
          <div className="text-6xl">🎄</div>
          <h1 className="mt-2 font-display text-2xl font-bold">Die Show ist vorbei!</h1>
          <Link href={`/m/${token}`} className="btn btn-primary mt-4">
            Zu meiner Wichtel-Seite
          </Link>
        </div>
      )}
      {state && !("none" in state) && !state.ended && state.kind === "auslosung" && (
        <DrawPhone s={state as DrawState} token={token} myName={myName} send={send} />
      )}
      {state && !("none" in state) && !state.ended && state.kind === "aufloesung" && <ResolvePhone s={state as ResolveState} />}
      {error && <p className="text-center text-sm font-semibold text-red-300">{error}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ Auslosung

function DrawPhone({
  s,
  token,
  myName,
  send,
}: {
  s: DrawState;
  token: string;
  myName: string;
  send: (a: string) => Promise<{ ok: boolean; data: Record<string, unknown> }>;
}) {
  const people = useMemo(() => byId(s.members), [s.members]);
  const iAmIn = s.members.some((m) => m.id === s.me);
  const isPresent = s.state.present.includes(s.me);

  // Beim Öffnen automatisch als anwesend melden
  const announced = useRef<string | null>(null);
  useEffect(() => {
    if (!iAmIn || isPresent || announced.current === s.sessionId) return;
    announced.current = s.sessionId;
    void send("present");
  }, [iAmIn, isPresent, s.sessionId, send]);

  // Mein Zug: festhalten, bis die Enthüllung abgeschlossen ist
  const myTurn = s.state.phase === "ziehen" && s.current === s.me && !s.iDrew;
  const [held, setHeld] = useState(false);
  const [done, setDone] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const revealing = myTurn || held;
  useEffect(() => {
    if (myTurn) {
      sfx.ding();
      buzz([200, 100, 200]);
    }
  }, [myTurn]);

  const load = async (): Promise<Receiver[] | null> => {
    setHeld(true);
    setDrawError(null);
    const r = await send("draw");
    if (!r.ok) {
      setHeld(false);
      setDrawError(String(r.data.error ?? "Das hat nicht geklappt."));
      return null;
    }
    return r.data.receivers as Receiver[];
  };

  const pool = s.members.filter((m) => m.id !== s.me).map((m) => ({ name: m.name, avatar: m.avatar, photoId: m.photoId }));

  if (!iAmIn) {
    return (
      <div className="card text-center">
        <p className="font-display text-xl font-bold">Du schaust zu 👀</p>
        <p className="mt-1 text-ink-soft">Du bist in dieser Runde nicht als Wichtel dabei.</p>
      </div>
    );
  }

  if (revealing) {
    return (
      <div className="card">
        {!done && <p className="mb-2 text-center font-display text-2xl font-bold text-primary">Du bist dran, {myName}! 🎉</p>}
        <RevealByStyle style={s.revealStyle} load={load} pool={pool} onDone={() => setDone(true)} />
        {drawError && <p className="mt-3 text-center font-semibold text-red-700">{drawError}</p>}
        {done && (
          <div className="mt-6 space-y-2 text-center">
            <p className="font-bold">Psst! Nicht verraten 🤫</p>
            <Link href={`/m/${token}#wichtel`} className="btn btn-primary btn-lg">
              Wunschliste ansehen →
            </Link>
            <div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHeld(false)}>
                Zurück zur Show
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const current = s.current ? people.get(s.current) : undefined;
  const myPos = s.state.phase === "ziehen" ? s.state.order.indexOf(s.me) - s.state.index : -1;

  return (
    <div className="space-y-4">
      <div className="card text-center">
        {s.state.phase === "lobby" && (
          <>
            <div className="text-6xl">{isPresent ? "✅" : "⏳"}</div>
            <h1 className="mt-2 font-display text-2xl font-bold">{isPresent ? "Du bist dabei!" : "Melde dich an …"}</h1>
            <p className="mt-1 text-ink-soft">Gleich startet die Ziehung. Wenn du dran bist, vibriert dein Handy.</p>
          </>
        )}
        {s.state.phase === "ziehen" && (
          <>
            {s.iDrew ? (
              <>
                <div className="text-6xl">🎁</div>
                <h1 className="mt-2 font-display text-2xl font-bold">Du hast gezogen!</h1>
                <Link href={`/m/${token}#wichtel`} className="btn btn-secondary btn-sm mt-3">
                  Mein Los nochmal ansehen
                </Link>
              </>
            ) : (
              <p className="font-bold text-ink-soft">
                {myPos > 0
                  ? `Noch ${myPos} ${myPos === 1 ? "Los" : "Lose"}, dann bist du dran.`
                  : "Du wurdest übersprungen – dein Los öffnest du später über deinen Link."}
              </p>
            )}
            {current && (
              <div className="mt-4 rounded-2xl bg-paper-2 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Jetzt dran</p>
                <PersonChip p={current} size="lg" highlight />
              </div>
            )}
          </>
        )}
        {s.state.phase === "fertig" && (
          <>
            <div className="text-6xl">🎉</div>
            <h1 className="mt-2 font-display text-2xl font-bold">Die Ziehung ist durch!</h1>
            <Link href={`/m/${token}#wichtel`} className="btn btn-primary mt-3">
              {s.iDrew ? "Zu meinem Wichtel" : "Mein Los öffnen"}
            </Link>
          </>
        )}
      </div>
      <div className="card">
        <p className="mb-3 text-center text-sm font-bold text-ink-soft">
          {s.state.phase === "lobby"
            ? `${s.state.present.length} von ${s.members.length} sind da`
            : `${s.drawn.length} von ${s.members.length} haben gezogen`}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {s.members.map((m) => (
            <PersonChip
              key={m.id}
              p={m}
              size="sm"
              dim={s.state.phase === "lobby" ? !s.state.present.includes(m.id) : !s.drawn.includes(m.id)}
              done={s.drawn.includes(m.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Auflösung

function ResolvePhone({ s }: { s: ResolveState }) {
  const people = useMemo(() => byId(s.members), [s.members]);
  const phase = s.state.phase;
  const receiver = s.current ? people.get(s.current) : undefined;
  const revealKey = phase === "enthuellt" ? `${s.state.index}` : null;
  const suspense = useSuspense(revealKey, phase === "enthuellt");
  const givers = s.revealedGivers ?? [];
  const showResult = phase === "enthuellt" && !suspense;
  const correct = givers.some((g) => s.currentGuesses.includes(g));
  const aboutMe = s.current === s.me;
  const iAmGiver = givers.includes(s.me);

  useEffect(() => {
    if (suspense) buzz([60, 60, 60, 60, 60, 60, 60]);
  }, [suspense]);
  useEffect(() => {
    if (!showResult) return;
    if (aboutMe || iAmGiver) {
      buzz(300);
      if (correct) celebrate();
      else snowBurst();
    }
  }, [showResult, aboutMe, iAmGiver, correct]);

  const mine = s.leaderboard?.find((r) => r.id === s.me);
  const myPoints = mine?.points ?? 0;
  // Gleichstand teilt sich den Platz
  const myRank = mine && s.leaderboard ? s.leaderboard.filter((r) => r.points > myPoints).length + 1 : 0;

  return (
    <div className="card text-center">
      {phase === "lobby" && (
        <>
          <div className="text-6xl">🍿</div>
          <h1 className="mt-2 font-display text-2xl font-bold">Gleich geht&apos;s los!</h1>
          <p className="mt-1 text-ink-soft">Schau auf den großen Bildschirm – hier läuft alles mit.</p>
        </>
      )}
      {(phase === "raten" || phase === "enthuellt") && receiver && (
        <>
          <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">
            {s.state.index + 1} von {s.state.order.length} · Wer war der Wichtel von
          </p>
          <PersonChip p={receiver} size="lg" />
          <div className="my-4 text-3xl">⬆️</div>
          {showResult ? (
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <div className="flex flex-wrap justify-center gap-4">
                {givers.map((g) => (
                  <PersonChip key={g} p={people.get(g)} size="lg" />
                ))}
              </div>
              {aboutMe && (
                <p className="mt-3 font-display text-xl font-bold text-primary">
                  {s.currentGuesses.length === 0
                    ? "Das war dein Wichtel! 🎁"
                    : correct
                      ? "Du hast richtig getippt! 🕵️"
                      : "Da lagst du daneben! 🙈"}
                </p>
              )}
              {iAmGiver && (
                <p className="mt-3 font-display text-xl font-bold text-primary">
                  {correct ? "Du wurdest enttarnt! 🔍" : "Du bist unerkannt geblieben! 🥷"}
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              animate={suspense ? { rotate: [-6, 6, -6] } : { rotate: 0 }}
              transition={suspense ? { repeat: Infinity, duration: 0.2 } : {}}
              className="text-7xl"
            >
              ❓
            </motion.div>
          )}
          {s.currentGuesses.length > 0 && (
            <p className={clsx("mt-4 text-sm text-ink-soft")}>
              {aboutMe ? "Dein Tipp" : `Tipp von ${receiver.name}`}: {s.currentGuesses.map((g) => people.get(g)?.name).join(", ")}
            </p>
          )}
        </>
      )}
      {phase === "rangliste" && (
        <div className="rounded-3xl bg-ink p-4 text-on-dark">
          {myRank > 0 && (
            <p className="mb-4 font-display text-xl font-bold">
              Du bist auf Platz {myRank} mit {myPoints} {myPoints === 1 ? "Treffer" : "Treffern"}
            </p>
          )}
          <Leaderboard leaderboard={s.leaderboard ?? []} undercover={s.undercover ?? []} people={people} me={s.me} />
        </div>
      )}
    </div>
  );
}
