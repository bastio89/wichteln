"use client";
import clsx from "clsx";
import { motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/ui/Avatar";

export type Person = { id: string; name: string; avatar: string; photoId?: string | null };

export function byId(people: Person[]) {
  return new Map(people.map((p) => [p.id, p]));
}

export function PersonChip({
  p,
  size = "md",
  dim,
  done,
  highlight,
}: {
  p: Person | undefined;
  size?: "sm" | "md" | "lg" | "xl";
  dim?: boolean;
  done?: boolean;
  highlight?: boolean;
}) {
  if (!p) return null;
  const emoji = { sm: "text-2xl", md: "text-4xl", lg: "text-7xl", xl: "text-[8rem] leading-none" }[size];
  const name = { sm: "text-sm", md: "text-base", lg: "text-3xl", xl: "text-5xl sm:text-6xl" }[size];
  return (
    <motion.div
      layout
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: dim ? 0.35 : 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
      className={clsx("relative flex flex-col items-center gap-1 text-center", highlight && "animate-wobble")}
    >
      <Avatar emoji={p.avatar} photoId={p.photoId} className={emoji} size={p.photoId ? 1.6 : 1.45} />
      <span className={clsx("font-display font-bold leading-tight", name)}>{p.name}</span>
      {done && <span className="absolute -top-1 -right-1 rounded-full bg-secondary px-1.5 text-xs font-bold text-white">✓</span>}
    </motion.div>
  );
}

export function Leaderboard({
  leaderboard,
  undercover,
  people,
  me,
}: {
  leaderboard: { id: string; points: number }[];
  undercover: string[];
  people: Map<string, Person>;
  me?: string;
}) {
  const top = leaderboard.slice(0, 3);
  const medals = ["🥇", "🥈", "🥉"];
  const best = leaderboard[0]?.points ?? 0;
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-center font-display text-2xl font-bold">🕵️ Meisterdetektive</h3>
        {best === 0 ? (
          <p className="mt-2 text-center opacity-80">Niemand hat richtig getippt – ihr wart alle perfekt getarnt! 🥸</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {top.map((row, i) => (
              <motion.li
                key={row.id}
                initial={{ x: -40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.3 + i * 0.35 }}
                className={clsx(
                  "flex items-center justify-between rounded-2xl px-4 py-2",
                  row.id === me ? "bg-accent/30" : "bg-white/10",
                )}
              >
                <span className="flex items-center gap-3 text-xl">
                  <span className="text-3xl">{medals[leaderboard.filter((r) => r.points > row.points).length] ?? "🏅"}</span>
                  <Avatar emoji={people.get(row.id)?.avatar ?? ""} photoId={people.get(row.id)?.photoId} />
                  <span className="font-display font-bold">{people.get(row.id)?.name}</span>
                </span>
                <span className="font-display text-2xl font-bold">{row.points} Treffer</span>
              </motion.li>
            ))}
          </ol>
        )}
      </div>
      {undercover.length > 0 && (
        <div>
          <h3 className="text-center font-display text-2xl font-bold">🥷 Nie enttarnt</h3>
          <div className="mt-3 flex flex-wrap justify-center gap-4">
            {undercover.map((id) => (
              <PersonChip key={id} p={people.get(id)} size="sm" />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Kurze Spannungsphase, wenn ein Zustand gerade erst eingetreten ist (nicht beim Nachladen). */
export function useSuspense(key: string | null, active: boolean, ms = 2400) {
  const seen = useRef<string | null | undefined>(undefined);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (seen.current === undefined) {
      seen.current = active ? key : null;
      return;
    }
    if (active && key && seen.current !== key) {
      seen.current = key;
      setWaiting(true);
      const t = setTimeout(() => setWaiting(false), ms);
      return () => clearTimeout(t);
    }
    if (!active) seen.current = null;
  }, [key, active, ms]);
  return waiting;
}

export function FullscreenButton() {
  const subscribe = (cb: () => void) => {
    document.addEventListener("fullscreenchange", cb);
    return () => document.removeEventListener("fullscreenchange", cb);
  };
  const supported = useSyncExternalStore(
    subscribe,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  const full = useSyncExternalStore(
    subscribe,
    () => Boolean(document.fullscreenElement),
    () => false,
  );
  if (!supported) return null;
  return (
    <button
      type="button"
      className="btn btn-ghost-dark btn-sm"
      onClick={() => (full ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
    >
      {full ? "Vollbild aus" : "⛶ Vollbild"}
    </button>
  );
}
