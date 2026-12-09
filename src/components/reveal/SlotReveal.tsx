"use client";
import { Avatar } from "@/components/ui/Avatar";
import { motion, useAnimationControls } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { celebrate } from "../fx/confetti";
import { sfx } from "../fx/sound";
import { RevealResult, type Receiver } from "./RevealResult";

const ITEM = 88;

function Reel({ pool, target, delay, onStop }: { pool: Receiver[]; target: Receiver | null; delay: number; onStop: () => void }) {
  const controls = useAnimationControls();
  const strip = useMemo(() => {
    if (!target) return pool.length ? pool : [{ name: "?", avatar: "🎁" }];
    const filler: Receiver[] = [];
    for (let i = 0; i < 26; i++) filler.push(pool[i % pool.length] ?? target);
    return [...filler, target];
  }, [pool, target]);

  const stopRef = useRef(onStop);
  useEffect(() => {
    stopRef.current = onStop;
  });
  useEffect(() => {
    if (!target) return;
    void controls
      .start({ y: -(strip.length - 1) * ITEM, transition: { duration: 2.6 + delay, ease: [0.12, 0.6, 0.2, 1] } })
      .then(() => stopRef.current());
  }, [target, controls, strip.length, delay]);

  return (
    <div className="relative h-[88px] w-full overflow-hidden rounded-2xl bg-white shadow-inner">
      <motion.div animate={controls}>
        {strip.map((r, i) => (
          <div key={i} className="flex h-[88px] items-center justify-center gap-2 font-display text-2xl font-bold text-ink">
            <Avatar emoji={r.avatar} photoId={r.photoId} className="text-4xl" />
            {r.name}
          </div>
        ))}
      </motion.div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/15" />
    </div>
  );
}

export function SlotReveal({
  load,
  pool,
  onDone,
}: {
  load: () => Promise<Receiver[] | null>;
  pool: Receiver[];
  onDone?: () => void;
}) {
  const [targets, setTargets] = useState<Receiver[] | null>(null);
  const [stopped, setStopped] = useState(0);
  const [pulled, setPulled] = useState(false);
  const done = targets && stopped >= targets.length;

  const pull = async () => {
    if (pulled) return;
    setPulled(true);
    sfx.whoosh();
    const r = await load();
    if (!r) {
      setPulled(false);
      return;
    }
    setTargets(r);
    const ticker = setInterval(() => sfx.tick(), 90);
    setTimeout(() => clearInterval(ticker), 2600);
  };

  const onStop = () => setStopped((s) => s + 1);

  useEffect(() => {
    if (!done) return;
    sfx.tada();
    celebrate();
    onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const reels = targets ?? [null];
  return (
    <div className="mx-auto max-w-sm">
      <div className="rounded-[2rem] bg-gradient-to-b from-primary to-primary-dark p-4 shadow-2xl">
        <div className="mb-3 flex justify-center gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-full ${pulled && !done ? "animate-twinkle" : ""} bg-accent`}
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
        <div className="space-y-2 rounded-2xl bg-ink/30 p-2">
          {reels.map((t, i) => (
            <Reel key={i} pool={pool} target={t} delay={i * 0.6} onStop={onStop} />
          ))}
        </div>
        <button type="button" onClick={pull} disabled={pulled} className="btn btn-accent btn-lg mt-4 w-full">
          {pulled ? (done ? "🎉 Gewonnen!" : "Dreht sich …") : "🎰 Hebel ziehen!"}
        </button>
      </div>
      {done && targets && (
        <div className="card mt-4">
          <RevealResult receivers={targets} compact />
        </div>
      )}
    </div>
  );
}
