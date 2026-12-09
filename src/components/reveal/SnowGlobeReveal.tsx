"use client";
import { Avatar } from "@/components/ui/Avatar";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { celebrate } from "../fx/confetti";
import { sfx } from "../fx/sound";
import { RevealResult, type Receiver } from "./RevealResult";

const NEEDED = 8;

export function SnowGlobeReveal({ load, onDone }: { load: () => Promise<Receiver[] | null>; onDone?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const energy = useRef(0.2);
  const [shakes, setShakes] = useState(0);
  const [receivers, setReceivers] = useState<Receiver[] | null>(null);
  const [settled, setSettled] = useState(false);
  const [motionAsked, setMotionAsked] = useState(false);
  const busy = useRef(false);

  // Schnee in der Kugel
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const size = 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = size * dpr;
    c.height = size * dpr;
    ctx.scale(dpr, dpr);
    const flakes = Array.from({ length: 160 }, () => ({
      x: Math.random() * size,
      y: Math.random() * size,
      vx: 0,
      vy: 0,
      r: Math.random() * 2.2 + 0.8,
    }));
    let raf = 0;
    const tick = () => {
      ctx.clearRect(0, 0, size, size);
      const e = energy.current;
      for (const f of flakes) {
        f.vx += (Math.random() - 0.5) * e * 1.4;
        f.vy += (Math.random() - 0.5) * e * 1.4 + 0.02;
        f.vx *= 0.96;
        f.vy *= 0.96;
        f.x += f.vx;
        f.y += f.vy + 0.15;
        const dx = f.x - size / 2;
        const dy = f.y - size / 2;
        const d = Math.hypot(dx, dy);
        if (d > size / 2 - 6) {
          f.x = size / 2 + (dx / d) * (size / 2 - 7);
          f.y = size / 2 + (dy / d) * (size / 2 - 7);
          f.vx *= -0.4;
          f.vy *= -0.4;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fill();
      }
      energy.current = Math.max(0, e * 0.985);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  const shake = async () => {
    if (settled || busy.current) return;
    energy.current = Math.min(4, energy.current + 1.4);
    sfx.tick();
    const n = shakes + 1;
    setShakes(n);
    if (n >= NEEDED) {
      busy.current = true;
      const r = await load();
      if (!r) {
        busy.current = false;
        setShakes(0);
        return;
      }
      setReceivers(r);
      setTimeout(() => {
        setSettled(true);
        sfx.tada();
        celebrate();
        onDone?.();
      }, 1400);
    }
  };

  // Echtes Schütteln über den Bewegungssensor
  useEffect(() => {
    if (!motionAsked) return;
    let last = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const force = Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0);
      if (force > 28 && Date.now() - last > 250) {
        last = Date.now();
        void shake();
      }
    };
    window.addEventListener("devicemotion", onMotion);
    return () => window.removeEventListener("devicemotion", onMotion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motionAsked, shakes, settled]);

  const enableMotion = async () => {
    const DME = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
    if (DME?.requestPermission) {
      try {
        if ((await DME.requestPermission()) === "granted") setMotionAsked(true);
      } catch {}
    } else setMotionAsked(true);
  };

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center select-none">
      <motion.button
        type="button"
        onClick={() => {
          if (!motionAsked) void enableMotion();
          void shake();
        }}
        animate={shakes && !settled ? { rotate: [0, -8, 8, -4, 0] } : {}}
        key={shakes}
        transition={{ duration: 0.35 }}
        className="relative h-[300px] w-[260px] focus:outline-none"
        aria-label="Schneekugel schütteln"
      >
        <div
          className="absolute top-0 left-[10px] h-[240px] w-[240px] overflow-hidden rounded-full"
          style={{
            background:
              "radial-gradient(circle at 35% 30%, rgba(255,255,255,.45), rgba(130,180,255,.35) 40%, rgba(20,40,90,.85) 100%)",
            boxShadow: "inset -10px -20px 40px rgba(0,0,0,.35), 0 10px 30px rgba(0,0,0,.4)",
          }}
        >
          <div className="absolute inset-0 grid place-items-center">
            {receivers ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.6, duration: 0.8 }}
                className="text-center text-white"
              >
                <div className="text-5xl">
                  <Avatar emoji={receivers[0].avatar} photoId={receivers[0].photoId} />
                </div>
                <div className="font-display text-2xl font-bold drop-shadow">{receivers.map((r) => r.name).join(" & ")}</div>
              </motion.div>
            ) : (
              <div className="text-6xl opacity-80">🎄</div>
            )}
          </div>
          <canvas ref={canvas} className="absolute inset-0 h-[240px] w-[240px]" />
          <div className="absolute top-6 left-10 h-16 w-10 rotate-[-30deg] rounded-full bg-white/30 blur-sm" />
        </div>
        <div className="absolute bottom-0 left-[30px] h-[70px] w-[200px] rounded-b-3xl rounded-t-lg bg-gradient-to-b from-[#8b5a2b] to-[#5c3a1a] shadow-xl" />
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 font-display text-sm font-bold text-accent">Wichtelwerk</div>
      </motion.button>
      {!settled ? (
        <p className="mt-4 text-center font-display text-xl font-bold">
          {receivers
            ? "Der Schnee legt sich …"
            : `Schüttel dein Handy oder tippe die Kugel an! (${Math.min(shakes, NEEDED)}/${NEEDED})`}
        </p>
      ) : (
        receivers && (
          <div className="mt-4">
            <RevealResult receivers={receivers} compact />
          </div>
        )
      )}
    </div>
  );
}
