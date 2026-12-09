"use client";
import clsx from "clsx";
import { Camera, ImagePlus, RotateCcw, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FACE_SIZE, FRAMES, R, SIZE, renderAvatar, renderFace, type FrameId, type View } from "./frames";

type Result = { ok: true } | { error: string };
type Source = { img: CanvasImageSource; w: number; h: number };

const START_VIEW: View = { x: 0, y: 0, zoom: 1 };

/** Bild so begrenzen, dass der Kreis immer gefüllt bleibt. */
function clampView(v: View, src: Source | null): View {
  if (!src) return v;
  const scale = Math.max((2 * R) / src.w, (2 * R) / src.h) * v.zoom;
  const maxX = Math.max(0, (src.w * scale) / 2 - R);
  const maxY = Math.max(0, (src.h * scale) / 2 - R);
  return { ...v, x: Math.min(maxX, Math.max(-maxX, v.x)), y: Math.min(maxY, Math.max(-maxY, v.y)) };
}

async function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const webp: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/webp", 0.86));
  if (webp && webp.type === "image/webp") return webp;
  // Ältere Safaris können kein WebP erzeugen – dann PNG (mit Transparenz für Mütze & Geweih)
  return new Promise((r) => canvas.toBlob(r, "image/png"));
}

async function loadFile(file: File): Promise<Source | null> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return null;
  const max = 1400;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { img: c, w: c.width, h: c.height };
}

function FrameThumb({
  frame,
  src,
  view,
  active,
  onPick,
}: {
  frame: (typeof FRAMES)[number];
  src: Source | null;
  view: View;
  active: boolean;
  onPick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(96 / SIZE, 0, 0, 96 / SIZE, 0, 0);
    renderAvatar(ctx, src?.img ?? null, src?.w ?? 0, src?.h ?? 0, view, frame.id);
  }, [src, view, frame.id]);
  return (
    <button
      type="button"
      onClick={onPick}
      className={clsx(
        "flex shrink-0 flex-col items-center gap-1 rounded-2xl p-1.5 text-xs font-bold transition",
        active ? "bg-accent text-ink" : "bg-white text-ink-soft hover:bg-paper-2",
      )}
      aria-pressed={active}
    >
      <canvas ref={ref} width={96} height={96} className="h-16 w-16" />
      {frame.label}
    </button>
  );
}

export function PhotoBooth({
  save,
  remove,
  hasPhoto,
  label,
}: {
  save: (fd: FormData) => Promise<Result>;
  remove: () => Promise<Result>;
  hasPhoto: boolean;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"start" | "camera" | "edit">("start");
  const [src, setSrc] = useState<Source | null>(null);
  const [view, setView] = useState<View>(START_VIEW);
  const [frame, setFrame] = useState<FrameId>("kranz");
  const [countdown, setCountdown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const close = useCallback(() => {
    stopCamera();
    setOpen(false);
    setMode("start");
    setSrc(null);
    setError(null);
    setCountdown(0);
  }, [stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // Vorschau zeichnen: im Kameramodus laufend, sonst bei jeder Änderung
  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !open) return;
    if (mode === "camera") {
      let raf = 0;
      const tick = () => {
        const v = videoRef.current;
        if (v && v.videoWidth) renderAvatar(ctx, v, v.videoWidth, v.videoHeight, { x: 0, y: 0, zoom: 1, mirror: true }, frame);
        else renderAvatar(ctx, null, 0, 0, START_VIEW, frame);
        raf = requestAnimationFrame(tick);
      };
      tick();
      return () => cancelAnimationFrame(raf);
    }
    renderAvatar(ctx, src?.img ?? null, src?.w ?? 0, src?.h ?? 0, view, frame);
  }, [open, mode, src, view, frame]);

  async function startCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Dein Browser kann hier keine Kamera öffnen – wähl einfach ein Foto aus (dort kannst du auch ein Selfie machen).");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setMode("camera");
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (e) {
      const name = (e as DOMException)?.name;
      setError(
        name === "NotAllowedError"
          ? "Die Kamera wurde nicht erlaubt. Du kannst den Zugriff in den Browser-Einstellungen freigeben – oder einfach ein Foto auswählen."
          : "Die Kamera ließ sich nicht öffnen. Wähl stattdessen ein Foto aus.",
      );
    }
  }

  function shoot() {
    let n = 3;
    setCountdown(n);
    const t = setInterval(() => {
      n -= 1;
      if (n > 0) return setCountdown(n);
      clearInterval(t);
      setCountdown(0);
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      // Gespiegelt festhalten – so, wie man sich in der Vorschau gesehen hat
      const c = document.createElement("canvas");
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const ctx = c.getContext("2d")!;
      ctx.translate(c.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(v, 0, 0);
      stopCamera();
      setSrc({ img: c, w: c.width, h: c.height });
      setView(START_VIEW);
      setMode("edit");
    }, 800);
  }

  async function pickFile(f: File | undefined) {
    if (!f) return;
    setError(null);
    stopCamera();
    const s = await loadFile(f);
    if (!s) return setError("Das Bild konnte nicht gelesen werden.");
    setSrc(s);
    setView(START_VIEW);
    setMode("edit");
  }

  async function onSave() {
    if (!src) return;
    setBusy(true);
    setError(null);
    try {
      const c = document.createElement("canvas");
      c.width = SIZE;
      c.height = SIZE;
      renderAvatar(c.getContext("2d")!, src.img, src.w, src.h, view, frame);
      const blob = await toBlob(c);
      if (!blob) throw new Error("Bild konnte nicht erstellt werden.");
      // Zusätzlich das Gesicht ohne Rahmen – dafür tanzt man später als Wichtel-Elfe
      const f = document.createElement("canvas");
      f.width = FACE_SIZE;
      f.height = FACE_SIZE;
      renderFace(f.getContext("2d")!, src.img, src.w, src.h, view);
      const face = await toBlob(f);
      const fd = new FormData();
      fd.append("photo", new File([blob], "wichtel-bild", { type: blob.type }));
      if (face) fd.append("face", new File([face], "gesicht", { type: face.type }));
      const res = await save(fd);
      if ("error" in res) return setError(res.error);
      close();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Speichern hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  async function onRemove() {
    if (!confirm("Profilbild entfernen? Dann wird wieder dein Emoji gezeigt.")) return;
    setBusy(true);
    await remove().catch(() => null);
    setBusy(false);
    close();
    router.refresh();
  }

  const pointer = {
    onPointerDown: (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (mode !== "edit") return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    },
    onPointerMove: (e: React.PointerEvent<HTMLCanvasElement>) => {
      const d = drag.current;
      if (!d) return;
      const ratio = SIZE / e.currentTarget.getBoundingClientRect().width;
      setView((v) => clampView({ ...v, x: d.vx + (e.clientX - d.x) * ratio, y: d.vy + (e.clientY - d.y) * ratio }, src));
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
  };

  return (
    <>
      <button type="button" className="btn btn-ghost-dark btn-sm" onClick={() => setOpen(true)}>
        <Camera size={16} /> {label ?? (hasPhoto ? "Bild ändern" : "Wichtel-Selfie machen")}
      </button>
      {open && (
        <div
          className="safe-area-p-3 fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label="Profilbild"
          onClick={(e) => e.target === e.currentTarget && !busy && close()}
        >
          <div className="card max-h-full w-full max-w-md space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">📸 Dein Wichtel-Bild</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={close} aria-label="Schließen" disabled={busy}>
                <X size={18} />
              </button>
            </div>

            <div className="relative mx-auto w-full max-w-[18rem]">
              <canvas
                ref={canvasRef}
                width={SIZE}
                height={SIZE}
                className={clsx(
                  "aspect-square w-full touch-none select-none",
                  mode === "edit" && "cursor-grab active:cursor-grabbing",
                )}
                {...pointer}
              />
              <video ref={videoRef} playsInline muted className="hidden" />
              {countdown > 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span
                    key={countdown}
                    className="font-display text-8xl font-bold text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
                  >
                    {countdown}
                  </span>
                </div>
              )}
            </div>

            {mode === "edit" && (
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Zoom · zum Verschieben ziehen</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={view.zoom}
                  onChange={(e) => setView((v) => clampView({ ...v, zoom: Number(e.target.value) }, src))}
                  className="w-full accent-[var(--primary)]"
                />
              </label>
            )}

            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-ink-soft">Rahmen</p>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {FRAMES.map((f) => (
                  <FrameThumb
                    key={f.id}
                    frame={f}
                    src={mode === "edit" ? src : null}
                    view={view}
                    active={frame === f.id}
                    onPick={() => setFrame(f.id)}
                  />
                ))}
              </div>
            </div>

            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}

            <div className="flex flex-wrap gap-2">
              {mode === "camera" ? (
                <>
                  <button type="button" className="btn btn-primary flex-1" onClick={shoot} disabled={countdown > 0}>
                    <Camera size={18} /> {countdown > 0 ? "Lächeln! 😄" : "Auslösen"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      stopCamera();
                      setMode(src ? "edit" : "start");
                    }}
                  >
                    Abbrechen
                  </button>
                </>
              ) : (
                <>
                  {mode === "edit" && (
                    <button type="button" className="btn btn-primary w-full" onClick={onSave} disabled={busy}>
                      {busy ? "Speichern …" : "✨ Als mein Bild speichern"}
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary flex-1" onClick={startCamera} disabled={busy}>
                    {mode === "edit" ? <RotateCcw size={18} /> : <Camera size={18} />}{" "}
                    {mode === "edit" ? "Neues Selfie" : "Selfie aufnehmen"}
                  </button>
                  <label className={clsx("btn btn-ghost flex-1 cursor-pointer", busy && "pointer-events-none opacity-60")}>
                    <ImagePlus size={18} /> Foto auswählen
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        pickFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </>
              )}
            </div>

            {hasPhoto && mode === "start" && (
              <button type="button" className="btn btn-ghost btn-sm text-red-700" onClick={onRemove} disabled={busy}>
                <Trash2 size={16} /> Bild entfernen (wieder Emoji)
              </button>
            )}
            <p className="text-xs text-ink-soft">
              Dein Bild sehen nur die Leute in eurer Gruppe – auf ihren Wichtel-Seiten und bei der Live-Show. Du kannst es
              jederzeit ändern oder entfernen.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
