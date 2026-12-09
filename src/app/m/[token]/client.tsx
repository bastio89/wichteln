"use client";
import { Bell, BellOff, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { GiftReveal } from "@/components/reveal/GiftReveal";
import { ScratchReveal } from "@/components/reveal/ScratchReveal";
import { SlotReveal } from "@/components/reveal/SlotReveal";
import { SnowGlobeReveal } from "@/components/reveal/SnowGlobeReveal";
import type { Receiver } from "@/components/reveal/RevealResult";
import type { RevealStyle } from "@/lib/db/schema";
import { markPostReadAction, revealAction, savePushAction, testPushAction } from "./actions";

export function RevealByStyle({
  style,
  load,
  pool,
  onDone,
}: {
  style: RevealStyle;
  load: () => Promise<Receiver[] | null>;
  pool: Receiver[];
  onDone?: () => void;
}) {
  if (style === "rubbellos") return <ScratchReveal load={load} onDone={onDone} />;
  if (style === "schneekugel") return <SnowGlobeReveal load={load} onDone={onDone} />;
  if (style === "slot") return <SlotReveal load={load} pool={pool} onDone={onDone} />;
  return <GiftReveal load={load} onDone={onDone} />;
}

export function RevealStage({ token, style, pool }: { token: string; style: RevealStyle; pool: Receiver[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const load = async () => {
    setError(null);
    const r = await revealAction(token);
    if ("error" in r) {
      setError(r.error);
      return null;
    }
    return r.receivers;
  };
  return (
    <div>
      <RevealByStyle style={style} load={load} pool={pool} onDone={() => setDone(true)} />
      {error && <p className="mt-3 text-center font-semibold text-red-700">{error}</p>}
      {done && (
        <div className="mt-6 text-center">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => router.refresh()}>
            Zur Wunschliste deines Wichtels →
          </button>
        </div>
      )}
    </div>
  );
}

export function ReplayReveal({ style, receivers, pool }: { style: RevealStyle; receivers: Receiver[]; pool: Receiver[] }) {
  const [open, setOpen] = useState(false);
  const [key, setKey] = useState(0);
  if (!open)
    return (
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
        🔁 Nochmal enthüllen
      </button>
    );
  return (
    <div className="safe-area-p-4 fixed inset-0 z-50 grid place-items-center bg-black/70" onClick={() => setOpen(false)}>
      <div className="card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <RevealByStyle key={key} style={style} load={async () => receivers} pool={pool} />
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setKey((k) => k + 1)}>
            Nochmal
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
}

/** Merkt sich den Link im Browser, damit man ihn auf der Startseite wiederfindet. */
export function RememberLink({ token, group, name, avatar }: { token: string; group: string; name: string; avatar: string }) {
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("ww_links") ?? "[]") as {
        token: string;
      }[];
      const next = [{ token, group, name, avatar, at: Date.now() }, ...list.filter((l) => l.token !== token)].slice(0, 20);
      localStorage.setItem("ww_links", JSON.stringify(next));
    } catch {}
  }, [token, group, name, avatar]);
  return null;
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushToggle({ token, vapidKey }: { token: string; vapidKey: string | null }) {
  const [state, setState] = useState<"unknown" | "unsupported" | "ios-install" | "off" | "on" | "denied">("unknown");
  const [pending, start] = useTransition();

  useEffect(() => {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    let next: typeof state;
    if (!vapidKey || !("serviceWorker" in navigator)) next = "unsupported";
    else if (!("PushManager" in window)) next = ios && !standalone ? "ios-install" : "unsupported";
    else if (Notification.permission === "denied") next = "denied";
    else next = "off";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(next);
    if (next === "off")
      navigator.serviceWorker.ready
        .then((reg) => reg.pushManager.getSubscription())
        .then((sub) => sub && setState("on"))
        .catch(() => {});
  }, [vapidKey]);

  const enable = () =>
    start(async () => {
      try {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          setState("denied");
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidKey!),
          }));
        await savePushAction(token, sub.toJSON() as never);
        setState("on");
        await testPushAction(token);
      } catch {
        setState("unsupported");
      }
    });

  if (state === "unknown" || state === "unsupported") return null;
  if (state === "ios-install")
    return (
      <p className="flex items-start gap-2 text-sm text-ink-soft">
        <Smartphone size={18} className="mt-0.5 shrink-0" /> Für Benachrichtigungen auf dem iPhone: Teilen-Knopf → „Zum
        Home-Bildschirm“, dann die App von dort öffnen.
      </p>
    );
  if (state === "denied")
    return (
      <p className="text-sm text-ink-soft">
        <BellOff size={16} className="inline" /> Benachrichtigungen sind im Browser blockiert.
      </p>
    );
  if (state === "on")
    return (
      <p className="text-sm font-semibold text-emerald-700">
        <Bell size={16} className="inline" /> Benachrichtigungen sind an.
      </p>
    );
  return (
    <button type="button" className="btn btn-secondary btn-sm" onClick={enable} disabled={pending}>
      <Bell size={16} /> {pending ? "Einen Moment …" : "Benachrichtigungen aktivieren"}
    </button>
  );
}

export function MarkPostRead({ token }: { token: string }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const t = setTimeout(() => void markPostReadAction(token), 2500);
    return () => clearTimeout(t);
  }, [token]);
  return null;
}

/** Verkleinert ein Foto im Browser (entfernt dabei auch Standortdaten) bevor es hochgeladen wird. */
export function PhotoInput() {
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const wRef = useRef<HTMLInputElement>(null);
  const hRef = useRef<HTMLInputElement>(null);
  return (
    <div>
      <label className="btn btn-secondary btn-sm cursor-pointer">
        📷 {preview ? "Anderes Foto wählen" : "Foto hinzufügen"}
        <input
          ref={fileRef}
          type="file"
          name="photo"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return setPreview(null);
            const img = await createImageBitmap(f).catch(() => null);
            if (!img) return;
            const max = 1600;
            const scale = Math.min(1, max / Math.max(img.width, img.height));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
            const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.82));
            if (!blob) return;
            const file = new File([blob], "foto.jpg", { type: "image/jpeg" });
            const dt = new DataTransfer();
            dt.items.add(file);
            if (fileRef.current) fileRef.current.files = dt.files;
            if (wRef.current) wRef.current.value = String(canvas.width);
            if (hRef.current) hRef.current.value = String(canvas.height);
            setPreview(URL.createObjectURL(blob));
          }}
        />
      </label>
      <input ref={wRef} type="hidden" name="w" />
      <input ref={hRef} type="hidden" name="h" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview && <img src={preview} alt="Vorschau" className="mt-2 max-h-48 rounded-xl" />}
    </div>
  );
}

/** Produktbild aus der Link-Vorschau – verschwindet still, wenn der Shop das Einbinden blockt. */
export function PreviewImage({ src }: { src: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setOk(false)}
      className="h-16 w-16 shrink-0 rounded-lg bg-white object-contain"
    />
  );
}
