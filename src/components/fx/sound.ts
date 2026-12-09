"use client";

/** Kleine Klang-Bibliothek, komplett per WebAudio erzeugt (keine Audiodateien nötig). */

let ctx: AudioContext | null = null;

function soundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem("ww_sound") !== "aus";
}

function audio(): AudioContext | null {
  if (typeof window === "undefined" || !soundEnabled()) return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

/**
 * iPhone: WebAudio schweigt normalerweise, solange der Stummschalter an ist. Wer den Ton bewusst
 * einschaltet, bekommt ihn trotzdem („playback“); sonst bleibt es beim Verhalten des Systems.
 */
export function preferPlayback(on: boolean) {
  const session = (navigator as AudioSessionNavigator).audioSession;
  if (!session) return;
  try {
    session.type = on ? "playback" : "auto";
  } catch {
    // ältere Browser kennen die Audio-Session nicht
  }
}

/**
 * Safari gibt Audio nur innerhalb einer Nutzergeste frei. Beim ersten Tippen auf der Seite
 * wird der Kontext deshalb gestartet – spätere Klänge (z. B. nach dem Laden eines Loses) sind dann hörbar.
 */
export function unlockAudio() {
  const c = audio();
  if (!c || c.state === "running") return;
  void c.resume();
  const buffer = c.createBuffer(1, 1, 22050);
  const src = c.createBufferSource();
  src.buffer = buffer;
  src.connect(c.destination);
  src.start(0);
}

function tone(freq: number, start: number, duration: number, type: OscillatorType = "sine", gain = 0.18) {
  const c = audio();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + start);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + duration);
  osc.connect(g).connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + duration + 0.05);
}

function bell(freq: number, start: number, gain = 0.12) {
  tone(freq, start, 1.2, "sine", gain);
  tone(freq * 2.01, start, 0.6, "sine", gain * 0.4);
  tone(freq * 3.03, start, 0.3, "triangle", gain * 0.2);
}

export const sfx = {
  /** „Jingle Bells“-Anfang als Glöckchen */
  jingle() {
    const E = 659.25,
      G = 783.99,
      C = 523.25,
      D = 587.33;
    const seq: [number, number][] = [
      [E, 0],
      [E, 0.18],
      [E, 0.36],
      [E, 0.72],
      [E, 0.9],
      [E, 1.08],
      [E, 1.44],
      [G, 1.62],
      [C, 1.8],
      [D, 2.0],
      [E, 2.2],
    ];
    seq.forEach(([f, t]) => bell(f, t));
  },
  ding() {
    bell(1046.5, 0, 0.14);
    bell(1318.5, 0.08, 0.1);
  },
  pop() {
    const c = audio();
    if (!c) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.frequency.setValueAtTime(600, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(120, c.currentTime + 0.12);
    g.gain.setValueAtTime(0.25, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.15);
    osc.connect(g).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + 0.2);
  },
  /** Papierrascheln / Reißen */
  rip() {
    const c = audio();
    if (!c) return;
    const len = 0.35;
    const buffer = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1800;
    const g = c.createGain();
    g.gain.value = 0.35;
    src.connect(filter).connect(g).connect(c.destination);
    src.start();
  },
  /** Trommelwirbel */
  drumroll(seconds = 2.2) {
    const c = audio();
    if (!c) return;
    const hits = Math.floor(seconds * 22);
    for (let i = 0; i < hits; i++) {
      const t = c.currentTime + i / 22;
      const buffer = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / data.length);
      const src = c.createBufferSource();
      src.buffer = buffer;
      const f = c.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 900;
      const g = c.createGain();
      g.gain.value = 0.15 + (i / hits) * 0.35;
      src.connect(f).connect(g).connect(c.destination);
      src.start(t);
    }
  },
  /** Fanfare zum großen Moment */
  tada() {
    const notes: [number, number, number][] = [
      [523.25, 0, 0.15],
      [659.25, 0.12, 0.15],
      [783.99, 0.24, 0.15],
      [1046.5, 0.36, 0.7],
    ];
    notes.forEach(([f, t, d]) => {
      tone(f, t, d, "triangle", 0.16);
      tone(f / 2, t, d, "sine", 0.08);
    });
    bell(2093, 0.4, 0.06);
  },
  whoosh() {
    const c = audio();
    if (!c) return;
    const len = 0.6;
    const buffer = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(400, c.currentTime);
    f.frequency.exponentialRampToValueAtTime(3000, c.currentTime + len);
    const g = c.createGain();
    g.gain.value = 0.3;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  },
  tick() {
    tone(1800, 0, 0.03, "square", 0.04);
  },
  sad() {
    tone(392, 0, 0.3, "triangle", 0.12);
    tone(349.23, 0.28, 0.3, "triangle", 0.12);
    tone(311.13, 0.56, 0.6, "triangle", 0.12);
  },
};
