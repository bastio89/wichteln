"use client";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { celebrate } from "../fx/confetti";
import { sfx } from "../fx/sound";
import { RevealResult, type Receiver } from "./RevealResult";

const TAPS = 3;

export function GiftReveal({ load, onDone }: { load: () => Promise<Receiver[] | null>; onDone?: () => void }) {
  const [taps, setTaps] = useState(0);
  const [receivers, setReceivers] = useState<Receiver[] | null>(null);
  const [opening, setOpening] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);

  const tap = async () => {
    if (opening || receivers) return;
    const next = taps + 1;
    setTaps(next);
    setShakeKey((k) => k + 1);
    if (next < TAPS) {
      sfx.pop();
      return;
    }
    setOpening(true);
    sfx.rip();
    const result = await load();
    if (!result) {
      setOpening(false);
      setTaps(0);
      return;
    }
    setTimeout(() => sfx.whoosh(), 250);
    setTimeout(() => {
      setReceivers(result);
      sfx.tada();
      celebrate();
      onDone?.();
    }, 900);
  };

  return (
    <div className="relative mx-auto flex min-h-[360px] max-w-sm flex-col items-center justify-center select-none">
      <AnimatePresence>
        {!receivers && (
          <motion.button
            type="button"
            key="box"
            onClick={tap}
            exit={{ opacity: 0, scale: 0.8 }}
            className="relative h-64 w-64 cursor-pointer focus:outline-none"
            aria-label="Geschenk öffnen"
          >
            {/* Lichtstrahlen beim Öffnen */}
            {opening && (
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1.6, rotate: 90 }}
                transition={{ duration: 1.2 }}
                className="absolute inset-0 -z-10 rounded-full"
                style={{ background: "conic-gradient(from 0deg, transparent, rgba(244,185,66,.7), transparent 20%, rgba(244,185,66,.7) 30%, transparent 40%, rgba(244,185,66,.7) 55%, transparent 65%, rgba(244,185,66,.7) 80%, transparent)" }}
              />
            )}
            <motion.div
              key={shakeKey}
              animate={opening ? {} : { rotate: [0, -6 - taps * 3, 6 + taps * 3, -3, 0], scale: [1, 1.04, 1] }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0"
            >
              {/* Box */}
              <div className="absolute bottom-0 left-4 right-4 h-40 rounded-2xl bg-primary shadow-2xl" style={{ boxShadow: "inset 0 -14px 0 rgba(0,0,0,.15), 0 20px 40px -10px rgba(0,0,0,.5)" }} />
              <div className="absolute bottom-0 left-1/2 h-40 w-8 -translate-x-1/2 bg-accent" />
              {/* Deckel */}
              <motion.div
                animate={opening ? { y: -220, rotate: -35, x: -40, opacity: 0 } : { y: 0 }}
                transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                className="absolute top-14 left-0 right-0 h-14"
              >
                <div className="absolute inset-0 rounded-xl bg-[color-mix(in_oklab,var(--primary),white_15%)] shadow-lg" />
                <div className="absolute top-0 left-1/2 h-14 w-8 -translate-x-1/2 bg-accent" />
                {/* Schleife */}
                <motion.div
                  animate={opening ? { scale: 0, rotate: 180 } : { scale: 1 }}
                  transition={{ duration: 0.3 }}
                  className="absolute -top-10 left-1/2 -translate-x-1/2"
                >
                  <svg width="96" height="52" viewBox="0 0 96 52">
                    <path d="M48 40C34 10 6 4 8 22c2 14 26 18 40 18Z" fill="var(--accent)" stroke="var(--accent-dark)" strokeWidth="2" />
                    <path d="M48 40C62 10 90 4 88 22c-2 14-26 18-40 18Z" fill="var(--accent)" stroke="var(--accent-dark)" strokeWidth="2" />
                    <circle cx="48" cy="40" r="8" fill="var(--accent-dark)" />
                  </svg>
                </motion.div>
              </motion.div>
            </motion.div>
          </motion.button>
        )}
      </AnimatePresence>
      {!receivers && (
        <p className="mt-4 text-center font-display text-xl font-bold">
          {opening ? "Ohhh …" : taps === 0 ? "Tippe aufs Geschenk!" : `Noch ${TAPS - taps}× tippen …`}
        </p>
      )}
      {receivers && <RevealResult receivers={receivers} />}
    </div>
  );
}
