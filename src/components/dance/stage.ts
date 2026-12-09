/**
 * Wichtel-Tanz: Bühne, Elfen und Choreografie – alles selbst gezeichnet (Canvas).
 * Koordinaten: Bühne 1280×720. Elfen werden in eigenen Einheiten gezeichnet (Füße bei y=0, nach oben negativ).
 */
import { R as FACE_R, CX as FACE_CX, CY as FACE_CY } from "@/components/photo/frames";
import { INTRO_BEATS, OUTRO_BEATS, SONG_BEATS } from "./music";

export const W = 1280;
export const H = 720;
const GROUND = 664;

type Ctx = CanvasRenderingContext2D;
type P = { x: number; y: number };

export type Dancer = {
  id: string;
  name: string;
  emoji: string;
  /** Geladenes Gesichtsbild (oder null → Emoji) */
  img: HTMLImageElement | null;
  /** „face“ = nur Gesicht, „composite“ = gerahmtes Profilbild (Kreis wird ausgeschnitten) */
  kind: "face" | "composite" | null;
};

export type Pose = {
  hipY: number;
  lean: number;
  footL: P;
  footR: P;
  handL: P;
  handR: P;
  head: number;
  sx: number;
  jump: number;
  hat: number;
};

// ------------------------------------------------------------------ Choreografie
const STAND: Pose = {
  hipY: -100,
  lean: 0,
  footL: { x: -22, y: 0 },
  footR: { x: 22, y: 0 },
  handL: { x: -40, y: -14 },
  handR: { x: 40, y: -14 },
  head: 0,
  sx: 1,
  jump: 0,
  hat: 0,
};

const frac = (v: number) => v - Math.floor(v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpP = (a: P, b: P, t: number): P => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
function mix(a: Pose, b: Pose, t: number): Pose {
  return {
    hipY: lerp(a.hipY, b.hipY, t),
    lean: lerp(a.lean, b.lean, t),
    footL: lerpP(a.footL, b.footL, t),
    footR: lerpP(a.footR, b.footR, t),
    handL: lerpP(a.handL, b.handL, t),
    handR: lerpP(a.handR, b.handR, t),
    head: lerp(a.head, b.head, t),
    sx: lerp(a.sx, b.sx, t),
    jump: lerp(a.jump, b.jump, t),
    hat: lerp(a.hat, b.hat, t),
  };
}

/** Abfederung auf jedem Schlag (0 = oben, 1 = tief) */
const dip = (b: number) => 1 - Math.abs(Math.sin(Math.PI * b));

type Move = (b: number, i: number, n: number) => Pose;

const MOVES: Move[] = [
  // 0 · Wippen mit Armschwingen
  (b) => {
    const s = Math.sin(Math.PI * b);
    return {
      ...STAND,
      hipY: -100 + 12 * dip(b),
      handL: { x: -46, y: -40 - 45 * s },
      handR: { x: 46, y: -40 + 45 * s },
      head: 0.16 * s,
      hat: 0.4 * s,
    };
  },
  // 1 · Hände hoch und hin und her
  (b, i) => {
    const s = Math.sin((Math.PI * b) / 2 + i * 0.7);
    return {
      ...STAND,
      hipY: -100 + 8 * dip(b),
      lean: 0.2 * s,
      handL: { x: -62 + 14 * s, y: -168 },
      handR: { x: 62 + 14 * s, y: -168 },
      footL: { x: -26, y: 0 },
      footR: { x: 26, y: 0 },
      head: -0.2 * s,
      hat: -0.6 * s,
    };
  },
  // 2 · Beinwurf (abwechselnd)
  (b) => {
    const side = Math.floor(b) % 2 ? 1 : -1;
    const k = Math.sin(Math.PI * frac(b));
    const kick: P = { x: side * (30 + 50 * k), y: -95 * k };
    return {
      ...STAND,
      hipY: -100 + 6 * dip(b),
      lean: -side * 0.08 * k,
      footL: side < 0 ? kick : { x: -12, y: 0 },
      footR: side > 0 ? kick : { x: 12, y: 0 },
      handL: { x: -104, y: -70 },
      handR: { x: 104, y: -70 },
      head: side * 0.12 * k,
      hat: side * 0.5 * k,
    };
  },
  // 3 · Disco-Finger
  (b, i) => {
    const up = Math.floor(b + i) % 2 === 0;
    const s = Math.sin(Math.PI * b);
    return {
      ...STAND,
      hipY: -100 + 10 * dip(b),
      lean: (up ? -0.14 : 0.14) + 0.03 * s,
      handR: up ? { x: 96, y: -176 } : { x: -26, y: -8 },
      handL: { x: -42, y: -34 },
      footR: { x: up ? 30 : 18, y: up ? 0 : -14 },
      head: up ? -0.22 : 0.18,
      hat: up ? -0.7 : 0.6,
    };
  },
  // 4 · Drehung (versetzt)
  (b, i) => {
    const p = frac((b - i * 0.5) / 4);
    return {
      ...STAND,
      hipY: -100 + 8 * dip(b),
      sx: Math.cos(p * Math.PI * 2),
      handL: { x: -96, y: -96 },
      handR: { x: 96, y: -96 },
      footL: { x: -16, y: 0 },
      footR: { x: 16, y: -10 * Math.abs(Math.sin(Math.PI * b)) },
      hat: Math.sin(p * Math.PI * 2) * 0.9,
    };
  },
  // 5 · Sprünge im Kanon
  (b, i) => {
    // Alle zwei Schläge ein Sprung, jede Elfe einen halben Schlag später
    const phase = frac((b - i * 0.5) / 2);
    const air = phase < 0.5 ? Math.sin(Math.PI * phase * 2) : 0;
    return {
      ...STAND,
      hipY: -100 + 14 * (1 - air) * dip(b),
      jump: 70 * air,
      handL: { x: lerp(-40, -84, air), y: lerp(-30, -176, air) },
      handR: { x: lerp(40, 84, air), y: lerp(-30, -176, air) },
      footL: { x: lerp(-22, -40, air), y: -22 * air },
      footR: { x: lerp(22, 40, air), y: -22 * air },
      hat: -0.8 * air,
    };
  },
  // 6 · Roboter
  (b, i) => {
    const poses: Partial<Pose>[] = [
      { handL: { x: -70, y: -82 }, handR: { x: 34, y: -150 }, head: 0.25, lean: 0.05 },
      { handL: { x: -34, y: -150 }, handR: { x: 70, y: -82 }, head: -0.25, lean: -0.05 },
      { handL: { x: -92, y: -60 }, handR: { x: 92, y: -100 }, head: 0, lean: 0 },
      { handL: { x: -40, y: -96 }, handR: { x: 40, y: -96 }, head: 0.1, lean: 0 },
    ];
    const step = Math.floor(b * 2 + i) % poses.length;
    return { ...STAND, hipY: -100 + 4 * dip(b * 2), ...poses[step], hat: (step % 2 ? -1 : 1) * 0.35 };
  },
  // 7 · Finale: Arme kreisen, zum Schluss „Ta-da!“
  (b) => {
    const t = b % 8;
    if (t >= 6) return TADA;
    const a = Math.PI * b;
    return {
      ...STAND,
      hipY: -100 + 12 * dip(b),
      handL: { x: -60 + 34 * Math.cos(a), y: -100 + 54 * Math.sin(a) },
      handR: { x: 60 - 34 * Math.cos(a), y: -100 + 54 * Math.sin(a) },
      head: 0.15 * Math.sin(a),
      hat: 0.5 * Math.sin(a),
    };
  },
];

const TADA: Pose = {
  ...STAND,
  hipY: -104,
  handL: { x: -104, y: -172 },
  handR: { x: 104, y: -172 },
  footL: { x: -34, y: 0 },
  footR: { x: 34, y: 0 },
  head: 0.08,
  hat: 0.3,
};

function intro(b: number, i: number): Pose {
  // Winken zur Begrüßung
  const wave = Math.sin(Math.PI * b * 2 + i);
  return {
    ...STAND,
    hipY: -100 + 4 * dip(b),
    handR: { x: 74 + 20 * wave, y: -150 },
    head: 0.1 * wave,
    hat: 0.3 * wave,
  };
}

/** Pose für Schlag b (0 = Beginn des Refrains; negativ = Vorspiel) */
export function poseAt(b: number, i: number, n: number): Pose {
  if (b < 0) return mix(intro(b, i), MOVES[0](0, i, n), Math.max(0, b + 0.5) * 2);
  if (b >= SONG_BEATS) return TADA;
  const sec = Math.floor(b / 8);
  const local = b - sec * 8;
  const p = MOVES[sec % MOVES.length](b, i, n);
  if (local < 0.5 && sec > 0) return mix(MOVES[(sec - 1) % MOVES.length](b, i, n), p, local * 2);
  return p;
}

// ------------------------------------------------------------------ Zeichnen
/** Zwei-Knochen-IK: Gelenk zwischen a und Ziel, nach außen geknickt */
function joint(a: P, target: P, l1: number, l2: number, outward: number): { mid: P; end: P } {
  let dx = target.x - a.x;
  let dy = target.y - a.y;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  const end = { x: a.x + dx, y: a.y + dy };
  const cos = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * Math.max(d, 0.01))));
  const base = Math.atan2(dy, dx);
  const ang = base + outward * Math.acos(cos);
  return { mid: { x: a.x + Math.cos(ang) * l1, y: a.y + Math.sin(ang) * l1 }, end };
}

const PALETTES = [
  { tunic: "#2d8a4e", tunicDark: "#1f6438", hat: "#d62839", hatDark: "#a4161a", trim: "#f4b942" },
  { tunic: "#d62839", tunicDark: "#a4161a", hat: "#2d8a4e", hatDark: "#1f6438", trim: "#ffffff" },
  { tunic: "#1f7a8c", tunicDark: "#145566", hat: "#f4b942", hatDark: "#c98a12", trim: "#ffffff" },
];
const SKIN = "#f3c9a5";

function limb(ctx: Ctx, a: P, m: P, e: P, width: number, color: string, stripes?: string) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(m.x, m.y);
  ctx.lineTo(e.x, e.y);
  ctx.stroke();
  if (stripes) {
    ctx.setLineDash([7, 9]);
    ctx.lineCap = "butt";
    ctx.strokeStyle = stripes;
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawFace(ctx: Ctx, d: Dancer, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = SKIN;
  ctx.fill();
  ctx.clip();
  const img = d.img;
  if (img && img.complete && img.naturalWidth) {
    if (d.kind === "composite") {
      // Kreis aus dem gerahmten Profilbild ausschneiden (Rahmen bleibt außen vor)
      const s = (img.naturalWidth / 512) * (FACE_R - 10);
      const cx = (img.naturalWidth / 512) * FACE_CX;
      const cy = (img.naturalWidth / 512) * FACE_CY;
      ctx.drawImage(img, cx - s, cy - s, 2 * s, 2 * s, -r, -r, 2 * r, 2 * r);
    } else {
      ctx.drawImage(img, -r, -r, 2 * r, 2 * r);
    }
  } else {
    ctx.font = `${r * 1.7}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(d.emoji, 0, r * 0.08);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.stroke();
}

export function drawElf(ctx: Ctx, d: Dancer, x: number, scale: number, pose: Pose, pal: number, beat: number) {
  const c = PALETTES[pal % PALETTES.length];
  ctx.save();
  ctx.translate(x, GROUND - pose.jump * scale);
  // Schatten
  ctx.save();
  ctx.scale(1, 0.25);
  ctx.beginPath();
  ctx.ellipse(0, (pose.jump * scale) / 0.25 + 6, 70 * scale * Math.max(0.4, 1 - pose.jump / 160), 34 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fill();
  ctx.restore();
  // Bei der Drehung wird der Körper schmal, verschwindet aber nie ganz
  const bodySx = (pose.sx < 0 ? -1 : 1) * Math.max(0.16, Math.abs(pose.sx));
  ctx.scale(scale * bodySx, scale);

  const hip: P = { x: 0, y: pose.hipY };
  const rot = (p: P): P => ({
    x: hip.x + p.x * Math.cos(pose.lean) - p.y * Math.sin(pose.lean),
    y: hip.y + p.x * Math.sin(pose.lean) + p.y * Math.cos(pose.lean),
  });

  // Beine (gestreift) & Schuhe
  for (const side of [-1, 1]) {
    const a = rot({ x: side * 13, y: 0 });
    const foot = side < 0 ? pose.footL : pose.footR;
    const { mid, end } = joint(a, foot, 52, 52, side < 0 ? 1 : -1);
    limb(ctx, a, mid, end, 17, c.tunicDark, "#ffffff");
    ctx.save();
    ctx.translate(end.x, end.y);
    ctx.fillStyle = "#5b3a1e";
    ctx.beginPath();
    ctx.ellipse(side * 10, -4, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Spitze mit Locke und Glöckchen
    ctx.strokeStyle = "#5b3a1e";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(side * 26, -6);
    ctx.quadraticCurveTo(side * 42, -8, side * 38, -22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(side * 36, -25, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#f4b942";
    ctx.fill();
    ctx.restore();
  }

  // Oberkörper
  ctx.save();
  ctx.translate(hip.x, hip.y);
  ctx.rotate(pose.lean);
  // Kittel mit Zackensaum
  ctx.beginPath();
  ctx.moveTo(-30, -88);
  ctx.lineTo(30, -88);
  ctx.lineTo(54, 14);
  for (let k = 0; k <= 8; k++) ctx.lineTo(54 - k * 13.5, k % 2 ? 26 : 14);
  ctx.closePath();
  ctx.fillStyle = c.tunic;
  ctx.fill();
  // Gürtel
  ctx.fillStyle = "#2b2d42";
  ctx.fillRect(-42, -34, 84, 13);
  ctx.strokeStyle = "#f4b942";
  ctx.lineWidth = 4;
  ctx.strokeRect(-10, -36, 20, 17);
  // Knöpfe
  ctx.fillStyle = c.trim;
  for (const by of [-70, -54]) {
    ctx.beginPath();
    ctx.arc(0, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Arme mit Fäustlingen
  for (const side of [-1, 1]) {
    const sh = { x: side * 30, y: -80 };
    const hand = side < 0 ? pose.handL : pose.handR;
    const { mid, end } = joint(sh, hand, 44, 44, side < 0 ? -1 : 1);
    limb(ctx, sh, mid, end, 15, c.tunic);
    ctx.beginPath();
    ctx.arc(end.x, end.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(end.x, end.y, 11, 0, Math.PI * 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(0,0,0,0.15)";
    ctx.stroke();
  }
  // Kragen
  ctx.fillStyle = c.trim;
  ctx.beginPath();
  ctx.moveTo(-36, -92);
  for (let k = 0; k <= 6; k++) ctx.lineTo(-36 + k * 12, k % 2 ? -72 : -92);
  ctx.closePath();
  ctx.fill();

  // Kopf
  ctx.translate(0, -96);
  ctx.rotate(pose.head);
  const hr = 46;
  const hy = -hr + 4;
  // Spitze Ohren
  ctx.fillStyle = SKIN;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (hr - 8), hy - 10);
    ctx.lineTo(side * (hr + 26), hy - 28);
    ctx.lineTo(side * (hr - 4), hy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.18)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, hy);
  // Das Gesicht bleibt immer gut erkennbar und wird nie gespiegelt
  ctx.scale(Math.max(0.62, Math.abs(pose.sx)) / bodySx, 1);
  drawFace(ctx, d, hr);
  ctx.restore();

  // Mütze mit wippender Spitze und Glöckchen
  const tipX = 34 + pose.hat * 46 + Math.sin(beat * Math.PI) * 6;
  const tipY = hy - hr - 92;
  ctx.beginPath();
  ctx.moveTo(-hr - 4, hy - hr * 0.55);
  ctx.quadraticCurveTo(-20, hy - hr - 64, tipX, tipY);
  ctx.quadraticCurveTo(22, hy - hr - 30, hr + 4, hy - hr * 0.55);
  ctx.closePath();
  const grad = ctx.createLinearGradient(-hr, tipY, hr, hy);
  grad.addColorStop(0, c.hat);
  grad.addColorStop(1, c.hatDark);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(tipX, tipY, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#f4b942";
  ctx.fill();
  // Fellrand
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(0, hy - hr * 0.55, hr + 8, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Namensschild
  ctx.save();
  ctx.font = `700 ${Math.round(22 * Math.min(1.25, scale))}px Fredoka, Nunito, system-ui, sans-serif`;
  ctx.textAlign = "center";
  const label = d.name.length > 14 ? d.name.slice(0, 13) + "…" : d.name;
  const tw = ctx.measureText(label).width + 24;
  ctx.fillStyle = "rgba(11,26,54,0.75)";
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, GROUND + 14, tw, 32, 16);
  ctx.fill();
  ctx.fillStyle = "#fdf6e3";
  ctx.fillText(label, x, GROUND + 38);
  ctx.restore();
}

// ------------------------------------------------------------------ Bühne
let bgCache: HTMLCanvasElement | null = null;
function background(): HTMLCanvasElement {
  if (bgCache) return bgCache;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#081430");
  sky.addColorStop(0.7, "#1a2f5e");
  sky.addColorStop(1, "#2a1f3d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Mond
  const moon = ctx.createRadialGradient(1080, 130, 10, 1080, 130, 120);
  moon.addColorStop(0, "rgba(255,248,220,0.95)");
  moon.addColorStop(0.45, "rgba(255,248,220,0.9)");
  moon.addColorStop(0.5, "rgba(255,248,220,0.2)");
  moon.addColorStop(1, "rgba(255,248,220,0)");
  ctx.fillStyle = moon;
  ctx.fillRect(900, 0, 380, 300);
  // Schneehügel
  ctx.fillStyle = "#cfe3f5";
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.quadraticCurveTo(320, 440, 640, 510);
  ctx.quadraticCurveTo(960, 450, 1280, 500);
  ctx.lineTo(1280, H);
  ctx.lineTo(0, H);
  ctx.fill();
  // Tannen links & rechts
  const tree = (x: number, y: number, s: number) => {
    ctx.fillStyle = "#5b3a1e";
    ctx.fillRect(x - 10 * s, y - 20 * s, 20 * s, 30 * s);
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k % 2 ? "#1f6438" : "#2d8a4e";
      ctx.beginPath();
      ctx.moveTo(x, y - (160 - k * 40) * s - 30 * s);
      ctx.lineTo(x - (60 + k * 22) * s, y - (60 - k * 30) * s - 20 * s);
      ctx.lineTo(x + (60 + k * 22) * s, y - (60 - k * 30) * s - 20 * s);
      ctx.fill();
    }
  };
  tree(80, 560, 1.3);
  tree(1200, 560, 1.2);
  tree(190, 520, 0.8);
  // Bühnenboden
  const floor = ctx.createLinearGradient(0, 580, 0, H);
  floor.addColorStop(0, "#7a4a24");
  floor.addColorStop(1, "#4a2a12");
  ctx.fillStyle = floor;
  ctx.fillRect(0, 590, W, H - 590);
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  for (let k = -12; k <= 12; k++) {
    ctx.beginPath();
    ctx.moveTo(W / 2 + k * 60, 590);
    ctx.lineTo(W / 2 + k * 140, H);
    ctx.stroke();
  }
  ctx.fillStyle = "#f4b942";
  ctx.fillRect(0, 586, W, 6);
  bgCache = c;
  return c;
}

const FLAKES = Array.from({ length: 90 }, (_, k) => ({
  x: (k * 137.5) % W,
  speed: 30 + ((k * 53) % 50),
  r: 1.5 + ((k * 7) % 4),
  drift: (k % 7) / 7,
}));

export function drawStage(ctx: Ctx, beat: number, seconds: number, title: string) {
  ctx.drawImage(background(), 0, 0);
  // Scheinwerfer
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [base, hue, phase] of [
    [260, "255,214,10", 0],
    [1020, "76,201,240", 1.7],
  ] as const) {
    const a = Math.sin(seconds * 0.8 + phase) * 0.35;
    const tx = W / 2 + Math.sin(a) * 700;
    const g = ctx.createLinearGradient(base, 0, tx, GROUND);
    g.addColorStop(0, `rgba(${hue},0.35)`);
    g.addColorStop(1, `rgba(${hue},0.03)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(base - 12, 0);
    ctx.lineTo(base + 12, 0);
    ctx.lineTo(tx + 170, GROUND);
    ctx.lineTo(tx - 170, GROUND);
    ctx.fill();
  }
  ctx.restore();
  // Lichterkette oben, blinkt im Takt
  const colors = ["#ff4d6d", "#ffd60a", "#4cc9f0", "#80ed99", "#f72585"];
  ctx.strokeStyle = "#1b3b2a";
  ctx.lineWidth = 3;
  for (let seg = 0; seg < 4; seg++) {
    const x0 = seg * 320;
    ctx.beginPath();
    ctx.moveTo(x0, 18);
    ctx.quadraticCurveTo(x0 + 160, 80, x0 + 320, 18);
    ctx.stroke();
    for (let k = 1; k < 8; k++) {
      const t = k / 8;
      const bx = x0 + 320 * t;
      const by = (1 - t) * (1 - t) * 18 + 2 * (1 - t) * t * 80 + t * t * 18 + 10;
      const on = (Math.floor(beat * 2) + k + seg) % 3 !== 0;
      ctx.save();
      ctx.fillStyle = colors[(k + seg) % colors.length];
      ctx.globalAlpha = on ? 1 : 0.35;
      if (on) {
        ctx.shadowColor = ctx.fillStyle as string;
        ctx.shadowBlur = 16;
      }
      ctx.beginPath();
      ctx.ellipse(bx, by, 6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Schnee
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (const f of FLAKES) {
    const y = (f.speed * seconds + f.x * 0.7) % (H + 20);
    const x = f.x + Math.sin(seconds * 0.9 + f.drift * 6) * 18;
    ctx.beginPath();
    ctx.arc(x, y - 10, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Titel im Vorspiel, Gruß am Ende
  const b = beat;
  if (b < 0.5) {
    banner(ctx, "🎄 Wichtel-Tanz", title, Math.min(1, (b + INTRO_BEATS) / 1.5) * Math.min(1, (0.5 - b) * 2));
  } else if (b > SONG_BEATS - 0.5) {
    banner(ctx, "Frohe Weihnachten! 🎁", title, Math.min(1, (b - SONG_BEATS + 0.5) / 1.2));
  }
}

function banner(ctx: Ctx, big: string, small: string, alpha: number) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(11,26,54,0.7)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 380, 92, 760, 128, 28);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f4b942";
  ctx.font = '700 58px Fredoka, Nunito, system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(big, W / 2, 160);
  ctx.fillStyle = "#fdf6e3";
  ctx.font = "600 28px Nunito, system-ui, sans-serif";
  ctx.fillText(small.length > 40 ? small.slice(0, 39) + "…" : small, W / 2, 202);
  ctx.restore();
}

/** Ganze Szene für Schlag `beat` zeichnen */
export function drawScene(ctx: Ctx, dancers: Dancer[], beat: number, seconds: number, title: string) {
  drawStage(ctx, beat, seconds, title);
  const n = Math.max(1, dancers.length);
  // Mützenspitze bleibt unter dem Titel-Banner
  const scale = n <= 1 ? 1.18 : n === 2 ? 1.15 : n === 3 ? 1.1 : n === 4 ? 1.03 : 0.96;
  const spacing = Math.min(250, (W - 180) / n);
  const x0 = W / 2 - (spacing * (n - 1)) / 2;
  dancers.forEach((d, i) => drawElf(ctx, d, x0 + i * spacing, scale, poseAt(beat, i, n), i, beat));
}

export const SHOW_END_BEAT = SONG_BEATS + OUTRO_BEATS;
