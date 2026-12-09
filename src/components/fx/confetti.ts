"use client";
import confetti from "canvas-confetti";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLORS = ["#e63946", "#f4b942", "#2a9d8f", "#ffffff", "#ff8fab"];

export function burst() {
  if (reduced()) return;
  void confetti({ particleCount: 140, spread: 90, startVelocity: 45, origin: { y: 0.6 }, colors: COLORS, scalar: 1.1 });
}

export function celebrate() {
  if (reduced()) return;
  const end = Date.now() + 1600;
  const frame = () => {
    void confetti({ particleCount: 5, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors: COLORS });
    void confetti({ particleCount: 5, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors: COLORS });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
  setTimeout(() => {
    void confetti({ particleCount: 90, spread: 120, origin: { y: 0.35 }, shapes: ["star"], colors: ["#f4b942", "#fff3b0"], scalar: 1.3 });
  }, 400);
}

export function snowBurst() {
  if (reduced()) return;
  void confetti({ particleCount: 80, spread: 160, startVelocity: 25, gravity: 0.4, origin: { y: 0.4 }, colors: ["#ffffff", "#dbeafe"], shapes: ["circle"], scalar: 0.8 });
}
