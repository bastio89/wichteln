/**
 * „Jingle Bells“ (James Lord Pierpont, 1857 – gemeinfrei) als eigenes Arrangement,
 * komplett per WebAudio synthetisiert: keine Aufnahme, keine Audiodatei, keine Lizenz nötig.
 */
import { preferPlayback } from "@/components/fx/sound";

export const BPM = 132;
export const BEAT = 60 / BPM;
/** Vorspiel (nur Schlittenglöckchen & Schlagzeug) in Schlägen */
export const INTRO_BEATS = 4;
/** Länge des Refrains in Schlägen (16 Takte) */
export const SONG_BEATS = 64;
/** Nachspiel in Schlägen */
export const OUTRO_BEATS = 4;
export const TOTAL_BEATS = INTRO_BEATS + SONG_BEATS + OUTRO_BEATS;

const N: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
};

// Melodie: [Ton, Dauer in Schlägen]
const A_PART: [string, number][] = [
  ["E5", 1],
  ["E5", 1],
  ["E5", 2],
  ["E5", 1],
  ["E5", 1],
  ["E5", 2],
  ["E5", 1],
  ["G5", 1],
  ["C5", 1.5],
  ["D5", 0.5],
  ["E5", 4],
];
const MELODY: [string, number][] = [
  ...A_PART,
  ["F5", 1],
  ["F5", 1],
  ["F5", 1.5],
  ["F5", 0.5],
  ["F5", 1],
  ["E5", 1],
  ["E5", 1],
  ["E5", 0.5],
  ["E5", 0.5],
  ["E5", 1],
  ["D5", 1],
  ["D5", 1],
  ["E5", 1],
  ["D5", 2],
  ["G5", 2],
  ...A_PART,
  ["F5", 1],
  ["F5", 1],
  ["F5", 1],
  ["F5", 1],
  ["F5", 1],
  ["E5", 1],
  ["E5", 1],
  ["E5", 0.5],
  ["E5", 0.5],
  ["G5", 1],
  ["G5", 1],
  ["F5", 1],
  ["D5", 1],
  ["C5", 4],
];

// Akkorde je Takt: Grundton für den Bass + Dreiklang
const CHORDS: [string, string, string[]][] = [
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["F3", "C4", ["F4", "A4", "C5"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["D3", "A3", ["D4", "F4", "A4"]],
  ["G3", "D4", ["G4", "B4", "D5"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["F3", "C4", ["F4", "A4", "C5"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
  ["G3", "D4", ["G4", "B4", "D5"]],
  ["C3", "G3", ["C4", "E4", "G4"]],
];

export type Music = {
  ctx: AudioContext;
  /** AudioContext-Zeit, zu der Schlag 0 des Vorspiels erklingt */
  startAt: number;
  /** Tonspur fürs Video */
  stream: MediaStream | null;
  setMuted(m: boolean): void;
  stop(): void;
};

function noiseBuffer(ctx: AudioContext) {
  const len = Math.floor(ctx.sampleRate * 0.5);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function startMusic(opts: { muted: boolean; record: boolean }): Music | null {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  // iPhone: Musik auch bei eingeschaltetem Stummschalter – man hat ja bewusst auf „Abspielen“ getippt
  if (!opts.muted) preferPlayback(true);
  const ctx = new AC();
  void ctx.resume();
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master.connect(comp);
  const speaker = ctx.createGain();
  speaker.gain.value = opts.muted ? 0 : 1;
  comp.connect(speaker).connect(ctx.destination);
  let stream: MediaStream | null = null;
  if (opts.record && typeof ctx.createMediaStreamDestination === "function") {
    const dest = ctx.createMediaStreamDestination();
    comp.connect(dest);
    stream = dest.stream;
  }

  const noise = noiseBuffer(ctx);
  const t0 = ctx.currentTime + 0.25;
  const at = (beat: number) => t0 + beat * BEAT;

  const osc = (type: OscillatorType, freq: number, start: number, dur: number, gain: number, dest: AudioNode = master) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(dest);
    o.start(start);
    o.stop(start + dur + 0.05);
  };
  const hit = (start: number, dur: number, gain: number, type: BiquadFilterType, freq: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f).connect(g).connect(master);
    s.start(start);
    s.stop(start + dur + 0.02);
  };
  const kick = (start: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, start);
    o.frequency.exponentialRampToValueAtTime(45, start + 0.12);
    g.gain.setValueAtTime(0.55, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    o.connect(g).connect(master);
    o.start(start);
    o.stop(start + 0.2);
  };
  const sleigh = (start: number, gain = 0.07) => hit(start, 0.09, gain, "highpass", 7000);

  // Vorspiel: Schlittenglöckchen und ein kleiner Wirbel
  for (let b = 0; b < INTRO_BEATS; b += 0.5) sleigh(at(b), 0.09);
  kick(at(0));
  kick(at(2));
  for (let b = 3; b < 4; b += 0.25) hit(at(b), 0.08, 0.12, "bandpass", 1800);

  // Refrain
  const S = INTRO_BEATS;
  let pos = 0;
  for (const [note, dur] of MELODY) {
    const start = at(S + pos);
    const len = Math.max(0.12, dur * BEAT * 0.92);
    osc("square", N[note], start, len, 0.07);
    osc("triangle", N[note], start, len, 0.12);
    osc("sine", N[note] * 2, start, Math.min(len, 0.35), 0.03); // Glöckchen-Glanz
    pos += dur;
  }
  CHORDS.forEach(([root, fifth, triad], bar) => {
    const b = S + bar * 4;
    osc("sine", N[root] / 2, at(b), BEAT * 0.9, 0.32);
    osc("sine", N[fifth] / 2, at(b + 2), BEAT * 0.9, 0.28);
    for (const off of [1, 3]) for (const n of triad) osc("triangle", N[n], at(b + off), BEAT * 0.35, 0.035);
    kick(at(b));
    kick(at(b + 2));
    hit(at(b + 1), 0.12, 0.16, "bandpass", 2200);
    hit(at(b + 3), 0.12, 0.16, "bandpass", 2200);
    for (let e = 0; e < 4; e += 0.5) sleigh(at(b + e));
  });

  // Nachspiel: Schlussakkord mit Glöckchen
  const end = S + SONG_BEATS;
  for (const n of ["C4", "E4", "G4", "C5"]) osc("triangle", N[n], at(end), BEAT * 3, 0.07);
  osc("sine", N.C3 / 2, at(end), BEAT * 3, 0.3);
  kick(at(end));
  for (let b = 0; b < 2; b += 0.25) sleigh(at(end + b), 0.06);

  return {
    ctx,
    startAt: t0,
    stream,
    setMuted(m) {
      if (!m) preferPlayback(true);
      speaker.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
    },
    stop() {
      void ctx.close().catch(() => {});
    },
  };
}
