/**
 * Weihnachtliche Rahmen für Profilbilder – komplett selbst gezeichnet (Canvas), keine fremden Grafiken.
 * Alle Rahmen teilen dieselbe Geometrie: Fotokreis in einem 512×512-Bild, oben Platz für Mütze & Geweih.
 */
export const SIZE = 512;
export const CX = 256;
export const CY = 284;
export const R = 178;

export type FrameId = "kranz" | "lichter" | "zuckerstange" | "muetze" | "rentier" | "schnee" | "gold" | "schlicht";

export const FRAMES: { id: FrameId; label: string }[] = [
  { id: "kranz", label: "Tannenkranz" },
  { id: "muetze", label: "Weihnachtsmütze" },
  { id: "lichter", label: "Lichterkette" },
  { id: "rentier", label: "Rentier" },
  { id: "zuckerstange", label: "Zuckerstange" },
  { id: "schnee", label: "Schneeflocken" },
  { id: "gold", label: "Goldstern" },
  { id: "schlicht", label: "Schlicht" },
];

type Ctx = CanvasRenderingContext2D;

/** Kleiner, deterministischer Zufall – damit Rahmen bei jedem Zeichnen gleich aussehen. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const polar = (r: number, a: number): [number, number] => [CX + Math.cos(a) * r, CY + Math.sin(a) * r];

function ring(ctx: Ctx, inner: number, outer: number, fill: string | CanvasGradient) {
  ctx.beginPath();
  ctx.arc(CX, CY, outer, 0, Math.PI * 2);
  ctx.arc(CX, CY, inner, 0, Math.PI * 2, true);
  ctx.fillStyle = fill;
  ctx.fill();
}

function berry(ctx: Ctx, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r / 3, y - r / 3, r / 5, x, y, r);
  g.addColorStop(0, "#ff6b6b");
  g.addColorStop(1, "#a4161a");
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
}

function star(ctx: Ctx, x: number, y: number, r: number, fill: string, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = rot + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function snowflake(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, r / 7);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

// ------------------------------------------------------------------ Rahmen
function kranz(ctx: Ctx) {
  const rand = rng(7);
  ring(ctx, R - 4, R + 6, "#1d4d2b");
  const greens = ["#1f5f33", "#2d7a43", "#174a28", "#3a8f52"];
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const r = R + 2 + rand() * 40;
    const [x, y] = polar(r, a);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2 + (rand() - 0.5) * 1.6);
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 + rand() * 6, 3.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = greens[i % greens.length];
    ctx.fill();
    ctx.restore();
  }
  for (const a of [-2.6, -1.9, -1.1, -0.4, 0.5, 2.6, 3.4]) {
    for (let j = 0; j < 3; j++) {
      const [x, y] = polar(R + 20 + (j - 1) * 6, a + (j - 1) * 0.04);
      berry(ctx, x + (j === 1 ? 4 : 0), y, 7);
    }
  }
  // Schleife unten
  const bx = CX;
  const by = CY + R + 18;
  ctx.fillStyle = "#d62839";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(bx + s * 30, by - 38, bx + s * 70, by - 20, bx + s * 52, by + 8);
    ctx.bezierCurveTo(bx + s * 40, by + 20, bx + s * 14, by + 10, bx, by);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + s * 22, by + 46);
    ctx.lineTo(bx + s * 36, by + 40);
    ctx.lineTo(bx + s * 8, by + 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#a4161a";
  ctx.fill();
}

function lichter(ctx: Ctx) {
  ring(ctx, R - 3, R + 3, "rgba(255,255,255,0.85)");
  ctx.beginPath();
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const [x, y] = polar(R + 14 + Math.sin(a * 14) * 7, a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = "#1b3b2a";
  ctx.lineWidth = 4;
  ctx.stroke();
  const colors = ["#ff4d6d", "#ffd60a", "#4cc9f0", "#80ed99", "#f72585", "#ff9f1c"];
  const n = 21;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.11;
    const [x, y] = polar(R + 26, a);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.shadowColor = colors[i % colors.length];
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.ellipse(0, -2, 9, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#2b2d42";
    ctx.fillRect(-5, 9, 10, 8);
    ctx.beginPath();
    ctx.ellipse(-3, -6, 2.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fill();
    ctx.restore();
  }
}

function zuckerstange(ctx: Ctx) {
  const inner = R - 2;
  const outer = R + 30;
  ring(ctx, inner, outer, "#ffffff");
  const n = 36;
  const skew = 0.09;
  ctx.fillStyle = "#e63946";
  for (let i = 0; i < n; i += 2) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(...polar(inner, a0));
    ctx.lineTo(...polar(outer, a0 + skew));
    ctx.lineTo(...polar(outer, a1 + skew));
    ctx.lineTo(...polar(inner, a1));
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(CX, CY, outer, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.15)";
  ctx.stroke();
  // Glanz
  ctx.beginPath();
  ctx.arc(CX, CY, R + 20, Math.PI * 1.1, Math.PI * 1.45);
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.stroke();
  // Kleine Zuckerstange unten rechts
  ctx.save();
  ctx.translate(CX + R * 0.78, CY + R * 0.78);
  ctx.rotate(0.35);
  ctx.lineCap = "round";
  ctx.lineWidth = 16;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, 50);
  ctx.lineTo(0, -10);
  ctx.arc(-18, -10, 18, 0, Math.PI, true);
  ctx.stroke();
  ctx.setLineDash([8, 10]);
  ctx.strokeStyle = "#e63946";
  ctx.stroke();
  ctx.restore();
}

function muetze(ctx: Ctx) {
  const g = ctx.createLinearGradient(0, CY - R, 0, CY + R);
  g.addColorStop(0, "#f4d06f");
  g.addColorStop(1, "#c98a12");
  ring(ctx, R - 3, R + 9, g);
  // Mütze schräg auf dem Kopf
  ctx.save();
  ctx.translate(CX - 14, CY - R + 50);
  ctx.rotate(-0.22);
  ctx.scale(0.86, 0.86);
  const hat = ctx.createLinearGradient(-110, -150, 110, 20);
  hat.addColorStop(0, "#ff5a5f");
  hat.addColorStop(1, "#b5172a");
  ctx.beginPath();
  ctx.moveTo(-128, 6);
  ctx.bezierCurveTo(-110, -90, -30, -170, 60, -178);
  ctx.bezierCurveTo(120, -182, 168, -140, 176, -96);
  ctx.bezierCurveTo(150, -118, 110, -120, 92, -96);
  ctx.bezierCurveTo(100, -60, 118, -24, 128, 6);
  ctx.closePath();
  ctx.fillStyle = hat;
  ctx.fill();
  // Pommel
  ctx.beginPath();
  ctx.arc(176, -88, 24, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // Fellrand
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i <= 12; i++) {
    const x = -140 + i * 23;
    ctx.beginPath();
    ctx.arc(x, 8 + Math.sin(i * 1.7) * 3, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  ctx.fillRect(-150, 20, 300, 6);
  ctx.restore();
}

function rentier(ctx: Ctx) {
  ring(ctx, R - 3, R + 8, "#8d5524");
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(CX + s * 88, CY - R + 38);
    ctx.scale(s * 0.8, 0.8);
    ctx.strokeStyle = "#6f4518";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(10, -50, 40, -90, 70, -150);
    ctx.stroke();
    ctx.lineWidth = 12;
    for (const [x0, y0, x1, y1] of [
      [22, -62, 72, -80],
      [44, -105, 100, -110],
      [8, -30, -30, -70],
      [56, -128, 40, -175],
    ]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 10, x1, y1);
      ctx.stroke();
    }
    // Ohr
    ctx.beginPath();
    ctx.ellipse(-42, 34, 30, 14, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#a0672f";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-42, 34, 18, 7, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = "#f3c5a5";
    ctx.fill();
    ctx.restore();
  }
  // Schellen unten
  for (const dx of [-26, 26]) {
    const x = CX + dx;
    const y = CY + R + 10;
    const g = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 16);
    g.addColorStop(0, "#fff1a8");
    g.addColorStop(1, "#c98a12");
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = "#6b4a00";
    ctx.fillRect(x - 7, y + 2, 14, 3);
  }
}

function schnee(ctx: Ctx) {
  const g = ctx.createLinearGradient(CX - R, CY - R, CX + R, CY + R);
  g.addColorStop(0, "#e0f4ff");
  g.addColorStop(0.5, "#a9d6f5");
  g.addColorStop(1, "#e0f4ff");
  ring(ctx, R - 3, R + 24, g);
  const rand = rng(3);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
    const [x, y] = polar(R + 12 + rand() * 10, a);
    snowflake(ctx, x, y, 8 + rand() * 6, i % 3 ? "#ffffff" : "#5aa9e6");
  }
  for (const [a, r] of [
    [-2.4, 30],
    [-0.75, 26],
    [0.9, 22],
  ] as const) {
    const [x, y] = polar(R + 30, a);
    snowflake(ctx, x, y, r, "#ffffff");
  }
}

function gold(ctx: Ctx) {
  const g = ctx.createLinearGradient(CX - R, CY - R, CX + R, CY + R);
  g.addColorStop(0, "#fff1a8");
  g.addColorStop(0.35, "#d4a017");
  g.addColorStop(0.65, "#fff1a8");
  g.addColorStop(1, "#b8860b");
  ring(ctx, R - 3, R + 10, g);
  ring(ctx, R + 18, R + 23, g);
  const rand = rng(11);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const [x, y] = polar(R + 14, a);
    star(ctx, x, y, 6 + rand() * 3, "#fff8dc");
  }
  star(ctx, CX, CY - R - 26, 40, "#f4b942");
  star(ctx, CX, CY - R - 26, 22, "#fff1a8");
}

function schlicht(ctx: Ctx) {
  ring(ctx, R - 3, R + 7, "#ffffff");
}

const DRAW: Record<FrameId, (ctx: Ctx) => void> = { kranz, lichter, zuckerstange, muetze, rentier, schnee, gold, schlicht };

export type View = { x: number; y: number; zoom: number; mirror?: boolean };

/** Foto in den Kreis setzen (füllend, verschieb- und zoombar) und den Rahmen darüber zeichnen. */
export function renderAvatar(ctx: Ctx, src: CanvasImageSource | null, srcW: number, srcH: number, view: View, frame: FrameId) {
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#fdebd0";
  ctx.fillRect(0, 0, SIZE, SIZE);
  if (src && srcW && srcH) {
    const scale = Math.max((2 * R) / srcW, (2 * R) / srcH) * view.zoom;
    const w = srcW * scale;
    const h = srcH * scale;
    ctx.translate(CX + view.x, CY + view.y);
    if (view.mirror) ctx.scale(-1, 1);
    ctx.drawImage(src, -w / 2, -h / 2, w, h);
  }
  ctx.restore();
  ctx.save();
  DRAW[frame](ctx);
  ctx.restore();
}

/** Nur das Gesicht im Kreis, ohne Rahmen – quadratisch (2R × 2R), Ecken transparent. Für den Wichtel-Tanz. */
export const FACE_SIZE = 2 * R;
export function renderFace(ctx: Ctx, src: CanvasImageSource, srcW: number, srcH: number, view: View) {
  ctx.clearRect(0, 0, FACE_SIZE, FACE_SIZE);
  ctx.save();
  ctx.translate(R - CX, R - CY);
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#fdebd0";
  ctx.fillRect(0, 0, SIZE, SIZE);
  const scale = Math.max((2 * R) / srcW, (2 * R) / srcH) * view.zoom;
  ctx.translate(CX + view.x, CY + view.y);
  if (view.mirror) ctx.scale(-1, 1);
  ctx.drawImage(src, (-srcW * scale) / 2, (-srcH * scale) / 2, srcW * scale, srcH * scale);
  ctx.restore();
}
