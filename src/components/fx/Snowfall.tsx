"use client";
import { useEffect, useRef } from "react";
import { useFx } from "./FxProvider";

type Flake = { x: number; y: number; r: number; s: number; d: number; o: number };

export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { snow } = useFx();

  useEffect(() => {
    if (!snow) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let flakes: Flake[] = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(140, Math.floor((window.innerWidth * window.innerHeight) / 12000));
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 2.6 + 0.8,
        s: Math.random() * 0.6 + 0.3,
        d: Math.random() * Math.PI * 2,
        o: Math.random() * 0.5 + 0.4,
      }));
    };
    resize();
    window.addEventListener("resize", resize);
    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const f of flakes) {
        f.y += f.s;
        f.d += 0.01;
        f.x += Math.sin(f.d) * 0.4;
        if (f.y > window.innerHeight + 5) {
          f.y = -5;
          f.x = Math.random() * window.innerWidth;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${f.o})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [snow]);

  if (!snow) return null;
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full print:hidden" />;
}
