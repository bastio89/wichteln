"use client";
import { motion } from "motion/react";

export type Receiver = { name: string; avatar: string };

export function RevealResult({ receivers, compact }: { receivers: Receiver[]; compact?: boolean }) {
  return (
    <motion.div
      initial={{ scale: 0.4, opacity: 0, y: 30 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 220, damping: 14 }}
      className="text-center"
    >
      <p className={compact ? "text-sm font-bold uppercase tracking-wider text-ink-soft" : "text-lg font-bold uppercase tracking-wider text-ink-soft"}>
        Du beschenkst
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-6">
        {receivers.map((r, i) => (
          <motion.div
            key={r.name + i}
            initial={{ rotate: -8, scale: 0.6 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ delay: 0.15 + i * 0.25, type: "spring", stiffness: 260, damping: 12 }}
          >
            <div className={compact ? "text-5xl" : "text-7xl"}>{r.avatar}</div>
            <div className={compact ? "font-display text-3xl font-bold text-primary" : "font-display text-5xl font-bold text-primary"}>
              {r.name}
            </div>
          </motion.div>
        ))}
      </div>
      <p className="mt-3 text-sm text-ink-soft">🤫 Psst – nicht verraten!</p>
    </motion.div>
  );
}
