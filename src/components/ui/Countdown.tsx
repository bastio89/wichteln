"use client";
import { useEffect, useState } from "react";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

export function Countdown({ target, label, size = "md" }: { target: string; label?: string; size?: "md" | "lg" }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const t = new Date(target).getTime();
  const p = parts(now === null ? 0 : t - now);
  const done = now !== null && t - now <= 0;
  const boxes: [number, string][] = [
    [p.d, p.d === 1 ? "Tag" : "Tage"],
    [p.h, "Std"],
    [p.m, "Min"],
    [p.s, "Sek"],
  ];
  if (done) return null;
  return (
    <div className="text-center">
      {label && <div className="mb-2 text-sm font-bold uppercase tracking-wider opacity-80">{label}</div>}
      <div className="flex justify-center gap-2">
        {boxes.map(([v, l]) => (
          <div
            key={l}
            className={
              size === "lg"
                ? "min-w-20 rounded-2xl bg-paper px-3 py-3 text-ink shadow-lg"
                : "min-w-14 rounded-xl bg-paper px-2 py-2 text-ink shadow"
            }
          >
            <div className={size === "lg" ? "font-display text-5xl font-bold" : "font-display text-2xl font-bold"} suppressHydrationWarning>
              {now === null ? "–" : String(v).padStart(2, "0")}
            </div>
            <div className="text-[0.7rem] font-bold uppercase tracking-wide text-ink-soft">{l}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
