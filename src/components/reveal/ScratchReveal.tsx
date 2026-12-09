"use client";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { celebrate } from "../fx/confetti";
import { sfx } from "../fx/sound";
import { RevealResult, type Receiver } from "./RevealResult";

export function ScratchReveal({ load, onDone }: { load: () => Promise<Receiver[] | null>; onDone?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [receivers, setReceivers] = useState<Receiver[] | null>(null);
  const [cleared, setCleared] = useState(false);
  const loading = useRef(false);
  const drawing = useRef(false);
  const lastTick = useRef(0);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const rect = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = rect.width * dpr;
    c.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, rect.width, rect.height);
    g.addColorStop(0, "#c9ccd6");
    g.addColorStop(0.5, "#eef0f5");
    g.addColorStop(1, "#aeb3c2");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, rect.width, rect.height);
    // Glitzer
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`;
      ctx.fillRect(Math.random() * rect.width, Math.random() * rect.height, 1.5, 1.5);
    }
    ctx.fillStyle = "#6b6f86";
    ctx.font = "700 22px var(--font-fredoka), sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("🪙 Hier rubbeln!", rect.width / 2, rect.height / 2 + 8);
  }, []);

  const scratch = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current;
    if (!c || cleared) return;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    const rect = c.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();
    const now = e.timeStamp;
    if (now - lastTick.current > 90) {
      sfx.tick();
      lastTick.current = now;
      // Anteil freigerubbelt prüfen
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      for (let i = 3; i < data.length; i += 64) if (data[i] === 0) clear++;
      if (clear / (data.length / 64) > 0.5) finish();
    }
  };

  const finish = () => {
    if (cleared) return;
    setCleared(true);
    sfx.tada();
    celebrate();
    onDone?.();
  };

  const start = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawing.current = true;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    if (!receivers && !loading.current) {
      loading.current = true;
      const r = await load();
      loading.current = false;
      if (r) setReceivers(r);
    }
    scratch(e);
  };

  return (
    <div className="mx-auto max-w-sm">
      <div className="relative overflow-hidden rounded-3xl border-4 border-dashed border-accent bg-white p-6 shadow-xl" style={{ minHeight: 260 }}>
        <div className="flex min-h-[200px] items-center justify-center">
          {receivers ? <RevealResult receivers={receivers} compact /> : <span className="text-ink-soft">…</span>}
        </div>
        <motion.canvas
          ref={canvas}
          animate={cleared ? { opacity: 0 } : { opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0 h-full w-full touch-none rounded-2xl"
          style={{ pointerEvents: cleared ? "none" : "auto", cursor: "grab" }}
          onPointerDown={start}
          onPointerMove={(e) => drawing.current && scratch(e)}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
        />
      </div>
      {!cleared && <p className="mt-3 text-center font-display text-xl font-bold">Mit dem Finger freirubbeln!</p>}
    </div>
  );
}
