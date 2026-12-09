"use client";
import clsx from "clsx";
import { Download, Maximize, Pause, Play, Shuffle, Share2, Video, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { BEAT, INTRO_BEATS, startMusic, type Music } from "./music";
import { H, SHOW_END_BEAT, W, drawScene, type Dancer } from "./stage";

export type DancerInfo = {
  id: string;
  name: string;
  emoji: string;
  photoId: string | null;
  hasFace: boolean;
};

const MAX = 5;

/** Vorauswahl: ich zuerst, dann alle mit Bild, dann der Rest. */
function pickDefault(all: DancerInfo[], me?: string): string[] {
  const others = all.filter((d) => d.id !== me);
  const ordered = [...all.filter((d) => d.id === me), ...others.filter((d) => d.photoId), ...others.filter((d) => !d.photoId)];
  return ordered.slice(0, MAX).map((d) => d.id);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function recorderType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  // H.264 zuerst – das spielen WhatsApp und iPhones am zuverlässigsten ab
  for (const t of [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4;codecs=avc1,opus",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ]) {
    if (MediaRecorder.isTypeSupported(t)) return t;
  }
  return null;
}

const noop = () => () => {};
const recordSupported = () => !!recorderType() && "captureStream" in HTMLCanvasElement.prototype;

export function ElfDance({ title, dancers, me }: { title: string; dancers: DancerInfo[]; me?: string }) {
  const [selected, setSelected] = useState<string[]>(() => pickDefault(dancers, me));
  const [state, setState] = useState<"idle" | "playing" | "recording" | "done">("idle");
  const [muted, setMuted] = useState(false);
  const [video, setVideo] = useState<{ url: string; file: File } | null>(null);
  // Erst im Browser prüfen (Server kennt MediaRecorder nicht) – ohne Hydration-Abweichung
  const canRecord = useSyncExternalStore(noop, recordSupported, () => false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const musicRef = useRef<Music | null>(null);
  const rafRef = useRef(0);
  const images = useRef(new Map<string, HTMLImageElement>());
  const recRef = useRef<MediaRecorder | null>(null);

  const cast = useCallback((): Dancer[] => {
    return selected
      .map((id) => dancers.find((d) => d.id === id))
      .filter((d): d is DancerInfo => !!d)
      .map((d) => {
        const img = d.photoId ? (images.current.get(d.id) ?? null) : null;
        return { id: d.id, name: d.name, emoji: d.emoji, img, kind: d.photoId ? (d.hasFace ? "face" : "composite") : null };
      });
  }, [selected, dancers]);

  const drawStill = useCallback(
    (beat = -1.2) => {
      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawScene(ctx, cast(), beat, 0, title);
    },
    [cast, title],
  );

  // Gesichter laden (gleiche Herkunft – das Video bleibt dadurch aufnehmbar)
  useEffect(() => {
    for (const id of selected) {
      const d = dancers.find((x) => x.id === id);
      if (!d?.photoId || images.current.has(id)) continue;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (!musicRef.current) drawStill();
      };
      img.src = d.hasFace ? `/api/avatar/${d.photoId}/gesicht` : `/api/avatar/${d.photoId}`;
      images.current.set(id, img);
    }
    if (!musicRef.current) drawStill();
  }, [selected, dancers, drawStill]);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    musicRef.current?.stop();
    musicRef.current = null;
    if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
  }, []);

  useEffect(() => () => stop(), [stop]);

  function run(record: boolean) {
    stop();
    setVideo(null);
    const music = startMusic({ muted, record });
    musicRef.current = music;
    const t0 = performance.now();
    const clock = () => (music ? music.ctx.currentTime - music.startAt : (performance.now() - t0) / 1000);

    if (record && canvasRef.current) {
      const type = recorderType()!;
      const stream = canvasRef.current.captureStream(30);
      music?.stream?.getAudioTracks().forEach((t) => stream.addTrack(t));
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3_000_000 });
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: type.split(";")[0] });
        const ext = type.includes("mp4") ? "mp4" : "webm";
        const file = new File([blob], `wichtel-tanz.${ext}`, { type: blob.type });
        setVideo({ url: URL.createObjectURL(blob), file });
        setState("done");
      };
      rec.start(1000);
      recRef.current = rec;
    }

    setState(record ? "recording" : "playing");
    const tick = () => {
      const ctx = canvasRef.current?.getContext("2d");
      const sec = clock();
      const beat = sec / BEAT - INTRO_BEATS;
      if (ctx) drawScene(ctx, cast(), beat, Math.max(0, sec), title);
      if (beat > SHOW_END_BEAT + 1) {
        stop();
        if (!record) setState("done");
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    tick();
  }

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= MAX ? s : [...s, id]));
  }

  async function share() {
    if (!video) return;
    try {
      await navigator.share({ files: [video.file], text: `Unser Wichtel-Tanz 🎄 ${title}` });
    } catch {
      /* abgebrochen */
    }
  }
  const canShareFile = typeof navigator !== "undefined" && !!video && !!navigator.canShare?.({ files: [video.file] });
  const busy = state === "playing" || state === "recording";

  return (
    <div className="space-y-4">
      <div ref={wrapRef} className="relative overflow-hidden rounded-3xl bg-black shadow-2xl">
        <canvas ref={canvasRef} width={W} height={H} className="block aspect-video w-full" />
        {!busy && (
          <button
            type="button"
            onClick={() => run(false)}
            className="absolute inset-0 flex items-center justify-center bg-black/25 transition hover:bg-black/10"
            aria-label="Abspielen"
          >
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-ink shadow-xl sm:h-24 sm:w-24">
              <Play size={44} className="ml-1" />
            </span>
          </button>
        )}
        {state === "recording" && (
          <span className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-sm font-bold text-white">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" /> Aufnahme läuft …
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {busy ? (
          <button
            type="button"
            className="btn btn-ghost-dark"
            onClick={() => {
              stop();
              setState("idle");
            }}
          >
            <Pause size={18} /> Stopp
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => run(false)}>
            <Play size={18} /> Abspielen
          </button>
        )}
        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={() => setSelected(shuffle(dancers.map((d) => d.id)).slice(0, MAX))}
          disabled={busy || dancers.length < 2}
        >
          <Shuffle size={18} /> Neu mischen
        </button>
        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={() => {
            setMuted((m) => !m);
            musicRef.current?.setMuted(!muted);
          }}
          aria-label={muted ? "Musik an" : "Musik aus"}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
        <button
          type="button"
          className="btn btn-ghost-dark"
          onClick={() => wrapRef.current?.requestFullscreen?.().catch(() => {})}
        >
          <Maximize size={18} /> Vollbild
        </button>
        {canRecord && (
          <button type="button" className="btn btn-secondary" onClick={() => run(true)} disabled={busy}>
            <Video size={18} /> Als Video aufnehmen
          </button>
        )}
      </div>

      {video && (
        <div className="card space-y-3">
          <p className="font-display text-xl font-bold">🎬 Euer Video ist fertig!</p>
          <video src={video.url} controls playsInline className="w-full rounded-2xl" />
          <div className="flex flex-wrap gap-2">
            {canShareFile && (
              <button type="button" className="btn btn-primary" onClick={share}>
                <Share2 size={18} /> Teilen (z. B. WhatsApp)
              </button>
            )}
            <a href={video.url} download={video.file.name} className="btn btn-ghost">
              <Download size={18} /> Herunterladen
            </a>
          </div>
        </div>
      )}

      <div className="card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-bold">Wer tanzt mit?</h2>
          <span className="text-sm text-ink-soft">
            {selected.length} von max. {MAX}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {dancers.map((d) => {
            const on = selected.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => toggle(d.id)}
                disabled={busy || (!on && selected.length >= MAX)}
                className={clsx(
                  "chip !text-base transition disabled:opacity-50",
                  on ? "!bg-accent !text-ink ring-2 ring-accent-dark" : "!bg-white",
                )}
                aria-pressed={on}
              >
                <Avatar emoji={d.emoji} photoId={d.photoId} size={1.8} /> {d.name}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-ink-soft">
          Tipp: Wer ein eigenes Wichtel-Bild hat, tanzt mit seinem Gesicht – alle anderen mit ihrem Emoji.
        </p>
      </div>
    </div>
  );
}
