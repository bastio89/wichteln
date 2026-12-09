"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { celebrate, snowBurst } from "@/components/fx/confetti";
import { sfx } from "@/components/fx/sound";
import { whatsappUrl } from "@/components/ui/Share";

type P = { name: string; avatar: string };

export type WrappedData = {
  groupName: string;
  year: number;
  me: P;
  participated: boolean;
  gave: (P & { status: string })[];
  got: P[];
  myWishes: number;
  asked: number;
  hints: number;
  receivedQuestions: number;
  guessing: {
    enabled: boolean;
    myGuesses: P[];
    guessedRight: boolean;
    caughtBy: P[];
    rank: number;
    points: number;
    best: { people: P[]; points: number } | null;
    undercover: P[];
  };
  group: {
    people: number;
    wishes: number;
    questions: number;
    hints: number;
    thanks: number;
    reactions: number;
    curious: (P & { count: number }) | null;
    topThanks: (P & { count: number }) | null;
  };
  history: { year: number; gave: P[]; got: P[] }[];
};

type Slide = { key: string; bg: string; body: React.ReactNode; fx?: () => void };

const DURATION = 7000;

function Big({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 14, delay: 0.25 }}
      className="font-display text-6xl font-bold sm:text-7xl"
    >
      {children}
    </motion.div>
  );
}

function Line({ children, delay = 0.5 }: { children: React.ReactNode; delay?: number }) {
  return (
    <motion.p initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay }} className="text-xl font-semibold">
      {children}
    </motion.p>
  );
}

function names(list: P[]) {
  return list.map((p) => `${p.avatar} ${p.name}`).join(" & ");
}

function Stat({ value, label, delay }: { value: number; label: string; delay: number }) {
  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay }}
      className="rounded-3xl bg-white/15 px-4 py-3"
    >
      <div className="font-display text-4xl font-bold">{value}</div>
      <div className="text-sm font-semibold opacity-90">{label}</div>
    </motion.div>
  );
}

export function WrappedStory({ data, backHref }: { data: WrappedData; backHref: string }) {
  const slides = useMemo<Slide[]>(() => {
    const s: Slide[] = [];
    s.push({
      key: "intro",
      bg: "linear-gradient(160deg,#c1121f,#780000)",
      fx: () => sfx.jingle(),
      body: (
        <>
          <Line delay={0.1}>{data.groupName}</Line>
          <Big>Wichtel-Wrapped {data.year}</Big>
          <Line delay={0.9}>
            Hallo {data.me.avatar} {data.me.name}! Lass uns zurückschauen …
          </Line>
        </>
      ),
    });
    if (data.participated && data.gave.length) {
      s.push({
        key: "gave",
        bg: "linear-gradient(160deg,#2a9d8f,#1b4332)",
        fx: () => sfx.tada(),
        body: (
          <>
            <Line delay={0.1}>Dieses Jahr hast du beschenkt:</Line>
            <Big>{names(data.gave)}</Big>
            <Line delay={1}>
              {data.asked > 0 || data.hints > 0
                ? `Dafür hast du ${data.asked} ${data.asked === 1 ? "Frage" : "Fragen"} gestellt und ${data.hints} ${data.hints === 1 ? "Hinweis" : "Hinweise"} gestreut.`
                : "Ganz ohne Nachfragen – du wusstest einfach, was passt. 😎"}
            </Line>
          </>
        ),
      });
    }
    if (data.participated && data.got.length) {
      s.push({
        key: "got",
        bg: "linear-gradient(160deg,#f4b942,#bc6c25)",
        fx: () => celebrate(),
        body: (
          <>
            <Line delay={0.1}>Und dein Wichtel war …</Line>
            <Big>{names(data.got)}</Big>
            <Line delay={1}>
              {data.receivedQuestions > 0
                ? `${data.receivedQuestions} ${data.receivedQuestions === 1 ? "Frage hat" : "Fragen haben"} dich anonym erreicht.`
                : data.myWishes > 0
                  ? `Deine ${data.myWishes} ${data.myWishes === 1 ? "Wunsch hat" : "Wünsche haben"} geholfen.`
                  : "Ganz ohne Wunschliste – mutig! 🎲"}
            </Line>
          </>
        ),
      });
    }
    if (data.guessing.enabled && data.participated) {
      const g = data.guessing;
      s.push({
        key: "guess",
        bg: "linear-gradient(160deg,#3a0ca3,#14213d)",
        fx: () => (g.guessedRight ? celebrate() : snowBurst()),
        body: (
          <>
            <Line delay={0.1}>Das Rate-Spiel 🕵️</Line>
            <Big>{g.myGuesses.length === 0 ? "Kein Tipp" : g.guessedRight ? "Treffer!" : "Daneben!"}</Big>
            <Line delay={0.9}>
              {g.myGuesses.length === 0
                ? "Du hast dich aufs Überraschen-Lassen verlassen."
                : `Du hast auf ${names(g.myGuesses)} getippt.`}
            </Line>
            <Line delay={1.4}>
              {g.caughtBy.length > 0
                ? `Und du? Von ${names(g.caughtBy)} enttarnt! 🔍`
                : "Und du bist unerkannt geblieben. 🥷"}
            </Line>
            {g.rank > 0 && (
              <Line delay={1.9}>
                Platz {g.rank} von {data.group.people} mit {g.points} {g.points === 1 ? "Treffer" : "Treffern"}
              </Line>
            )}
          </>
        ),
      });
    }
    s.push({
      key: "group",
      bg: "linear-gradient(160deg,#0077b6,#03045e)",
      body: (
        <>
          <Line delay={0.1}>{data.groupName} in Zahlen</Line>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Stat value={data.group.people} label="Wichtel" delay={0.3} />
            <Stat value={data.group.wishes} label="Wünsche" delay={0.5} />
            <Stat value={data.group.questions} label="geheime Fragen" delay={0.7} />
            <Stat value={data.group.hints} label="Hinweise" delay={0.9} />
            <Stat value={data.group.thanks} label="Danke-Posts" delay={1.1} />
            <Stat value={data.group.reactions} label="Reaktionen" delay={1.3} />
          </div>
        </>
      ),
    });
    const awards: React.ReactNode[] = [];
    if (data.guessing.enabled && data.guessing.best)
      awards.push(
        <Line key="best" delay={0.4}>
          🥇 {data.guessing.best.people.length > 1 ? "Meisterdetektive" : "Meisterdetektiv"}: {names(data.guessing.best.people)} (
          {data.guessing.best.points} Treffer)
        </Line>,
      );
    if (data.guessing.enabled && data.guessing.undercover.length)
      awards.push(
        <Line key="uc" delay={0.8}>
          🥷 Meister der Tarnung: {names(data.guessing.undercover)}
        </Line>,
      );
    if (data.group.curious)
      awards.push(
        <Line key="cur" delay={1.2}>
          ❓ Neugierigster Wichtel: {data.group.curious.avatar} {data.group.curious.name} ({data.group.curious.count} Fragen)
        </Line>,
      );
    if (data.group.topThanks)
      awards.push(
        <Line key="top" delay={1.6}>
          💖 Herzlichster Dank: {data.group.topThanks.avatar} {data.group.topThanks.name} ({data.group.topThanks.count} Reaktionen)
        </Line>,
      );
    if (awards.length)
      s.push({
        key: "awards",
        bg: "linear-gradient(160deg,#9d0208,#370617)",
        fx: () => celebrate(),
        body: (
          <>
            <Big>🏆 Die Awards</Big>
            <div className="mt-6 space-y-3">{awards}</div>
          </>
        ),
      });
    if (data.history.length > 1)
      s.push({
        key: "history",
        bg: "linear-gradient(160deg,#2d6a4f,#081c15)",
        body: (
          <>
            <Line delay={0.1}>Deine Wichtel-Geschichte</Line>
            <div className="mt-4 space-y-2 text-left">
              {data.history.slice(0, 6).map((h, i) => (
                <motion.div
                  key={h.year}
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.3 + i * 0.2 }}
                  className="rounded-2xl bg-white/15 px-4 py-2"
                >
                  <span className="font-display text-xl font-bold">{h.year}</span>
                  <span className="ml-3">
                    {h.gave.length ? `🎁 → ${names(h.gave)}` : ""}
                    {h.got.length ? `  ·  von ${names(h.got)}` : ""}
                  </span>
                </motion.div>
              ))}
            </div>
          </>
        ),
      });
    s.push({
      key: "outro",
      bg: "linear-gradient(160deg,#c1121f,#3d0000)",
      fx: () => {
        sfx.jingle();
        celebrate();
      },
      body: (
        <>
          <Big>Frohe Weihnachten! 🎄</Big>
          <Line delay={0.8}>Bis zum nächsten Wichteln, {data.me.name}.</Line>
        </>
      ),
    });
    return s;
  }, [data]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const last = index === slides.length - 1;

  useEffect(() => {
    slides[index]?.fx?.();
  }, [index, slides]);

  useEffect(() => {
    if (paused || last) return;
    const t = setTimeout(() => setIndex((i) => Math.min(i + 1, slides.length - 1)), DURATION);
    return () => clearTimeout(t);
  }, [index, paused, last, slides.length]);

  const shareText = `Unser Wichtel-Wrapped ${data.year} (${data.groupName}): ${data.group.people} Wichtel, ${data.group.wishes} Wünsche, ${data.group.questions} geheime Fragen${
    data.guessing.best ? ` – Meisterdetektiv: ${data.guessing.best.people.map((p) => p.name).join(" & ")}` : ""
  } 🎁🎄`;

  const slide = slides[index];
  return (
    <div className="safe-area fixed inset-0 z-40 flex select-none flex-col text-white" style={{ background: slide.bg }}>
      <div className="flex gap-1 px-3 pt-3">
        {slides.map((sl, i) => (
          <div key={sl.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
            {i < index && <div className="h-full w-full bg-white" />}
            {i === index && (
              <motion.div
                key={`${sl.key}-${paused}`}
                className="h-full bg-white"
                initial={{ width: last ? "100%" : "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: paused || last ? 0 : DURATION / 1000, ease: "linear" }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between px-3 pt-2">
        <Link href={backHref} className="rounded-full bg-black/20 px-3 py-1 text-sm font-bold">
          ✕ Schließen
        </Link>
        <button type="button" className="rounded-full bg-black/20 px-3 py-1 text-sm font-bold" onClick={() => setPaused((p) => !p)}>
          {paused ? "▶ Weiter" : "⏸ Pause"}
        </button>
      </div>
      <div className="relative flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.key}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto px-6 text-center"
          >
            {slide.body}
            {last && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="relative z-10 mt-6 flex flex-wrap justify-center gap-3">
                <a
                  href={whatsappUrl(shareText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn text-white"
                  style={{ background: "#25D366", boxShadow: "0 4px 0 #128C7E" }}
                >
                  In WhatsApp teilen
                </a>
                <button type="button" className="btn btn-ghost-dark" onClick={() => setIndex(0)}>
                  🔁 Nochmal
                </button>
                <Link href={backHref} className="btn btn-accent">
                  Fertig
                </Link>
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
        {/* Tippen links/rechts zum Blättern */}
        {!last && (
          <>
            <button
              type="button"
              aria-label="Zurück"
              className="absolute inset-y-0 left-0 w-1/3"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
            />
            <button
              type="button"
              aria-label="Weiter"
              className="absolute inset-y-0 right-0 w-2/3"
              onClick={() => setIndex((i) => Math.min(slides.length - 1, i + 1))}
            />
          </>
        )}
        {last && index > 0 && (
          <button
            type="button"
            aria-label="Zurück"
            className="absolute top-0 bottom-1/3 left-0 w-1/4"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          />
        )}
      </div>
    </div>
  );
}
