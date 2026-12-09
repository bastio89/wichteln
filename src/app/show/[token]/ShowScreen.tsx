"use client";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { celebrate, snowBurst } from "@/components/fx/confetti";
import { sfx } from "@/components/fx/sound";
import { useFx } from "@/components/fx/FxProvider";
import { byId, FullscreenButton, Leaderboard, PersonChip, useSuspense, type Person } from "@/components/live/bits";
import { useLiveState } from "@/components/live/useLiveState";
import { ThemeSetter } from "@/components/ThemeSetter";
import { Avatar } from "@/components/ui/Avatar";
import type { PublicLiveState } from "@/lib/live";

type ScreenState = PublicLiveState & { screen: true; groupId: string };
type DrawState = Extract<ScreenState, { kind: "auslosung" }>;
type ResolveState = Extract<ScreenState, { kind: "aufloesung" }>;

export function ShowScreen({ token }: { token: string }) {
  const { state, error, send, realtime } = useLiveState<ScreenState>({ screen: token });
  const [busy, setBusy] = useState(false);
  const { sound, toggleSound } = useFx();

  const act = async (action: string) => {
    setBusy(true);
    try {
      await send(action);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[radial-gradient(ellipse_at_top,#1d3b6e_0%,#0b1a36_55%,#050d1f_100%)] text-on-dark">
      {state && <ThemeSetter theme={state.theme} />}
      <div className="safe-area-p-4 sm:safe-area-px-8 mx-auto flex min-h-full max-w-6xl flex-col">
        <header className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-accent">
              {state?.kind === "aufloesung" ? "Die große Auflösung" : "Live-Ziehung"}
            </p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{state?.groupName ?? "Wichtelwerk"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={clsx("h-2.5 w-2.5 rounded-full", error ? "bg-red-500" : realtime ? "bg-green-400" : "bg-yellow-400")}
              title={error ?? (realtime ? "Echtzeit verbunden" : "Aktualisiert alle paar Sekunden")}
            />
            <button type="button" className="btn btn-ghost-dark btn-sm" onClick={toggleSound} aria-label="Ton an oder aus">
              {sound ? "🔊" : "🔇"}
            </button>
            <FullscreenButton />
          </div>
        </header>

        <main className="flex flex-1 flex-col justify-center py-6">
          {!state && <p className="text-center text-xl opacity-80">Show wird geladen …</p>}
          {state?.ended && <Ended groupId={state.groupId} kind={state.kind} />}
          {state && !state.ended && state.kind === "auslosung" && <DrawScreen s={state} busy={busy} act={act} />}
          {state && !state.ended && state.kind === "aufloesung" && <ResolveScreen s={state} busy={busy} act={act} />}
        </main>
        {error && <p className="pb-2 text-center text-sm text-red-300">{error}</p>}
      </div>
    </div>
  );
}

function Ended({ groupId, kind }: { groupId: string; kind: string }) {
  useEffect(() => {
    snowBurst();
  }, []);
  return (
    <div className="text-center">
      <div className="text-8xl">🎄</div>
      <h2 className="mt-4 font-display text-4xl font-bold">Die Show ist vorbei!</h2>
      <p className="mt-2 text-lg opacity-80">
        {kind === "auslosung"
          ? "Wer noch nicht gezogen hat, öffnet sein Los jetzt einfach über den persönlichen Link."
          : "Alle sehen jetzt auf ihrer Seite, wer wen beschenkt hat – inklusive Wichtel-Wrapped."}
      </p>
      <Link href={`/gruppen/${groupId}`} className="btn btn-accent btn-lg mt-6">
        Zurück zur Gruppe
      </Link>
    </div>
  );
}

// ------------------------------------------------------------------ Auslosung

function DrawScreen({ s, busy, act }: { s: DrawState; busy: boolean; act: (a: string) => Promise<void> }) {
  const people = useMemo(() => byId(s.members), [s.members]);
  const drawn = new Set(s.drawn);
  const present = new Set(s.state.present);
  const { sound } = useFx();

  // Neue Anwesende begrüßen
  const prevPresent = useRef<number | null>(null);
  useEffect(() => {
    if (prevPresent.current !== null && s.state.present.length > prevPresent.current) sfx.pop();
    prevPresent.current = s.state.present.length;
  }, [s.state.present.length]);

  // „X hat gezogen“-Moment
  const [justDrew, setJustDrew] = useState<Person | null>(null);
  const lastAt = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (lastAt.current !== undefined && s.state.lastAt && s.state.lastAt !== lastAt.current && s.state.lastDrawn) {
      setJustDrew(people.get(s.state.lastDrawn) ?? null);
      sfx.tada();
      celebrate();
      const t = setTimeout(() => setJustDrew(null), 3800);
      lastAt.current = s.state.lastAt;
      return () => clearTimeout(t);
    }
    lastAt.current = s.state.lastAt ?? 0;
  }, [s.state.lastAt, s.state.lastDrawn, people]);

  // Wer dran ist
  const prevCurrent = useRef<string | null>(null);
  const currentId = s.current;
  useEffect(() => {
    if (currentId && currentId !== prevCurrent.current) sfx.ding();
    prevCurrent.current = currentId;
  }, [currentId]);

  const fertig = s.state.phase === "fertig";
  useEffect(() => {
    if (fertig) {
      sfx.jingle();
      celebrate();
    }
  }, [fertig]);

  const current = s.current ? people.get(s.current) : undefined;
  const queue = s.state.phase === "ziehen" ? s.state.order.slice(s.state.index + 1) : [];
  const undrawn = s.members.filter((m) => !drawn.has(m.id));

  return (
    <div className="space-y-8">
      <AnimatePresence mode="wait">
        {s.state.phase === "lobby" && (
          <motion.section
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-center"
          >
            <h2 className="font-display text-4xl font-bold sm:text-6xl">Gleich wird gezogen! 🎲</h2>
            <p className="mx-auto mt-3 max-w-2xl text-lg opacity-85 sm:text-xl">
              Öffnet alle euren persönlichen Wichtel-Link auf dem Handy und tippt auf <b>„Zur Live-Show“</b>. Wer da ist, leuchtet
              hier auf.
            </p>
            <p className="mt-4 font-display text-2xl text-accent">
              {s.state.present.length} von {s.members.length} sind da
            </p>
          </motion.section>
        )}

        {s.state.phase === "ziehen" && (
          <motion.section
            key={`turn-${s.state.index}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center"
          >
            {justDrew ? (
              <div>
                <PersonChip p={justDrew} size="xl" />
                <p className="mt-4 font-display text-4xl font-bold text-accent sm:text-5xl">hat gezogen! 🎁</p>
                <p className="mt-2 text-lg opacity-80">Psst – nicht verraten, wen!</p>
              </div>
            ) : current ? (
              <div>
                <p className="text-lg font-bold uppercase tracking-[0.25em] text-accent">Jetzt ist dran</p>
                <div className="relative mx-auto mt-4 w-fit">
                  <div className="absolute inset-0 -z-10 animate-pulse-ring rounded-full bg-accent/20 blur-2xl" />
                  <PersonChip p={current} size="xl" highlight />
                </div>
                <p className="mt-4 text-xl opacity-90">
                  {present.has(current.id)
                    ? "Zieh dein Los auf deinem Handy! 📱"
                    : `${current.name} ist noch nicht in der Show. Warten oder überspringen?`}
                </p>
                <p className="mt-1 text-sm opacity-70">
                  Los {s.state.index + 1} von {s.state.order.length}
                </p>
              </div>
            ) : null}
          </motion.section>
        )}

        {fertig && (
          <motion.section
            key="fertig"
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center"
          >
            <div className="text-8xl">🎉</div>
            <h2 className="mt-2 font-display text-4xl font-bold sm:text-6xl">
              {undrawn.length === 0 ? "Alle Lose sind gezogen!" : "Die Ziehung ist durch!"}
            </h2>
            <p className="mt-3 text-lg opacity-85">
              {undrawn.length === 0
                ? "Ab jetzt heißt es: Wünsche lesen, Fragen stellen, Geschenke besorgen."
                : `${undrawn.map((p) => p.name).join(", ")} ${undrawn.length === 1 ? "öffnet sein" : "öffnen ihr"} Los später über den persönlichen Link.`}
            </p>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="card-glass rounded-3xl p-5">
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-4">
          {s.members.map((m) => (
            <div key={m.id} className={clsx("rounded-2xl px-3 py-2", m.id === s.current && "bg-accent/25 ring-2 ring-accent")}>
              <PersonChip
                p={m}
                size="md"
                dim={
                  s.state.phase === "lobby" ? !present.has(m.id) : !drawn.has(m.id) && m.id !== s.current && !queue.includes(m.id)
                }
                done={drawn.has(m.id)}
              />
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {s.state.phase === "lobby" && (
          <button type="button" className="btn btn-accent btn-lg" disabled={busy} onClick={() => act("start")}>
            🎬 Ziehung starten
          </button>
        )}
        {s.state.phase === "ziehen" && (
          <button type="button" className="btn btn-ghost-dark" disabled={busy} onClick={() => act("skip")}>
            ⏭ {current?.name ?? "Person"} überspringen
          </button>
        )}
        <button
          type="button"
          className={clsx("btn", fertig ? "btn-accent btn-lg" : "btn-ghost-dark")}
          disabled={busy}
          onClick={() => {
            if (fertig || confirm("Show wirklich beenden? Wer noch nicht gezogen hat, öffnet sein Los dann über den Link."))
              void act("end");
          }}
        >
          {fertig ? "Show beenden" : "Show abbrechen"}
        </button>
      </div>
      {!sound && (
        <p className="text-center text-sm opacity-60">
          Tipp: Ton oben rechts einschalten – mit Trommelwirbel macht&apos;s mehr Spaß.
        </p>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Auflösung

function ResolveScreen({ s, busy, act }: { s: ResolveState; busy: boolean; act: (a: string) => Promise<void> }) {
  const people = useMemo(() => byId(s.members), [s.members]);
  const phase = s.state.phase;
  const receiver = s.current ? people.get(s.current) : undefined;
  const revealKey = phase === "enthuellt" ? `${s.state.index}` : null;
  const suspense = useSuspense(revealKey, phase === "enthuellt");

  useEffect(() => {
    if (suspense) sfx.drumroll(2.3);
  }, [suspense]);

  const givers = s.revealedGivers ?? [];
  const correct = givers.some((g) => s.currentGuesses.includes(g));
  const showResult = phase === "enthuellt" && !suspense;
  useEffect(() => {
    if (!showResult) return;
    if (correct) {
      sfx.tada();
      celebrate();
    } else {
      sfx.tada();
      snowBurst();
    }
  }, [showResult, correct, revealKey]);

  const rangliste = phase === "rangliste";
  useEffect(() => {
    if (rangliste) {
      sfx.jingle();
      celebrate();
    }
  }, [rangliste]);

  return (
    <div className="space-y-8">
      <AnimatePresence mode="wait">
        {phase === "lobby" && (
          <motion.section
            key="lobby"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-center"
          >
            <h2 className="font-display text-4xl font-bold sm:text-6xl">Wer hat wen beschenkt? 🎁</h2>
            <p className="mx-auto mt-3 max-w-2xl text-lg opacity-85 sm:text-xl">
              Wir decken nacheinander auf, wer wessen Wichtel war – und sehen, wer am besten geraten hat. Auf euren Handys läuft
              alles mit.
            </p>
          </motion.section>
        )}

        {(phase === "raten" || phase === "enthuellt") && receiver && (
          <motion.section
            key={`r-${s.state.index}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center"
          >
            <p className="text-sm font-bold uppercase tracking-[0.25em] text-accent">
              {s.state.index + 1} von {s.state.order.length}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold sm:text-5xl">Wer war der Wichtel von …</h2>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-8 sm:gap-16">
              <div className="min-w-48">
                {phase === "enthuellt" && !suspense ? (
                  <div className="flex flex-wrap justify-center gap-6">
                    {givers.map((g) => (
                      <PersonChip key={g} p={people.get(g)} size="lg" />
                    ))}
                  </div>
                ) : (
                  <motion.div
                    animate={suspense ? { rotate: [-4, 4, -4], scale: [1, 1.08, 1] } : { rotate: 0 }}
                    transition={suspense ? { repeat: Infinity, duration: 0.25 } : {}}
                    className="text-[7rem] leading-none"
                  >
                    ❓
                  </motion.div>
                )}
              </div>
              <div className="font-display text-6xl text-accent">→</div>
              <PersonChip p={receiver} size="lg" />
            </div>
            <div className="mx-auto mt-8 max-w-2xl rounded-3xl bg-white/10 p-4">
              {s.currentGuesses.length === 0 ? (
                <p className="text-lg opacity-85">{receiver.name} hat keinen Tipp abgegeben.</p>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-3 text-lg">
                  <span className="opacity-85">{receiver.name} hat getippt:</span>
                  {s.currentGuesses.map((g) => (
                    <span
                      key={g}
                      className={clsx(
                        "rounded-full px-3 py-1 font-bold",
                        showResult
                          ? givers.includes(g)
                            ? "bg-secondary text-white"
                            : "bg-white/15 line-through opacity-70"
                          : "bg-white/15",
                      )}
                    >
                      <Avatar emoji={people.get(g)?.avatar ?? ""} photoId={people.get(g)?.photoId} /> {people.get(g)?.name}
                    </span>
                  ))}
                </div>
              )}
              {showResult && s.currentGuesses.length > 0 && (
                <motion.p
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="mt-3 font-display text-3xl font-bold text-accent"
                >
                  {correct ? "Richtig getippt! 🕵️" : "Daneben! 🙈"}
                </motion.p>
              )}
            </div>
          </motion.section>
        )}

        {rangliste && (
          <motion.section key="rangliste" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto w-full max-w-2xl">
            <h2 className="mb-6 text-center font-display text-4xl font-bold sm:text-5xl">Das Rate-Spiel 🏆</h2>
            <Leaderboard leaderboard={s.leaderboard ?? []} undercover={s.undercover ?? []} people={people} />
          </motion.section>
        )}
      </AnimatePresence>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {phase === "lobby" && (
          <button type="button" className="btn btn-accent btn-lg" disabled={busy} onClick={() => act("start")}>
            🎬 Auflösung starten
          </button>
        )}
        {phase === "raten" && (
          <button type="button" className="btn btn-accent btn-lg" disabled={busy} onClick={() => act("reveal")}>
            🥁 Enthüllen
          </button>
        )}
        {phase === "enthuellt" && (
          <button type="button" className="btn btn-accent btn-lg" disabled={busy || suspense} onClick={() => act("next")}>
            {s.state.index + 1 >= s.state.order.length ? "🏆 Zur Rangliste" : "Weiter →"}
          </button>
        )}
        <button
          type="button"
          className={clsx("btn", rangliste ? "btn-accent btn-lg" : "btn-ghost-dark")}
          disabled={busy}
          onClick={() => {
            if (rangliste || confirm("Show beenden? Danach sehen alle sofort die komplette Auflösung.")) void act("end");
          }}
        >
          Show beenden
        </button>
      </div>
    </div>
  );
}
