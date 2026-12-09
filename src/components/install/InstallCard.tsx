"use client";

import { Download, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AndroidSteps, IosSteps } from "./steps";

type Platform = "ios" | "android" | "other" | "installed";
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = "wichtelwerk:install-hint";
const noop = () => () => {};

// Android/Chrome feuert das Ereignis oft schon beim Laden – deshalb früh mitschneiden.
let earlyPrompt: InstallPrompt | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    earlyPrompt = e as InstallPrompt;
  });
}

function detectPlatform(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone) return "installed";
  const ua = nav.userAgent;
  // iPadOS meldet sich als Mac – an den Touchpunkten erkennbar
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

function subscribeDismiss(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(DISMISS_KEY, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(DISMISS_KEY, cb);
  };
}

/**
 * Hinweis „Als App auf den Home-Bildschirm“ – nur auf Handys, die Wichtelwerk noch nicht installiert haben.
 * Auf Android mit Installations-Knopf, sonst mit Schritt-für-Schritt-Anleitung.
 */
export function InstallCard({ pushHint }: { pushHint: boolean }) {
  const platform = useSyncExternalStore<Platform | null>(noop, detectPlatform, () => null);
  const dismissed = useSyncExternalStore(
    subscribeDismiss,
    () => localStorage.getItem(DISMISS_KEY) === "aus",
    () => true,
  );
  const [prompt, setPrompt] = useState<InstallPrompt | null>(earlyPrompt);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      earlyPrompt = e as InstallPrompt;
      setPrompt(earlyPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (dismissed || (platform !== "ios" && platform !== "android")) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "aus");
    window.dispatchEvent(new Event(DISMISS_KEY));
  };
  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    earlyPrompt = null;
    setPrompt(null);
    if (outcome === "accepted") dismiss();
  };

  return (
    <section className="card relative space-y-3 border-2 border-dashed border-secondary/50">
      <button
        type="button"
        onClick={dismiss}
        className="absolute right-3 top-3 rounded-full p-1.5 text-ink-soft hover:bg-black/5"
        aria-label="Hinweis ausblenden"
      >
        <X size={18} />
      </button>
      <h2 className="pr-8 font-display text-2xl font-bold">📲 Wichtelwerk als App speichern</h2>
      <p className="text-sm text-ink-soft">
        Leg dir deine Wichtel-Seite auf den {platform === "ios" ? "Home-Bildschirm" : "Startbildschirm"} – dann öffnest du sie mit
        einem Tipp wie eine richtige App. Ohne App Store, ohne Download, ohne Anmeldung.
        {platform === "ios" && pushHint && " Auf dem iPhone kommen Erinnerungen außerdem nur so bei dir an."}
      </p>
      {platform === "android" && prompt ? (
        <button type="button" className="btn btn-primary" onClick={install}>
          <Download size={18} /> App installieren
        </button>
      ) : platform === "ios" ? (
        <>
          <IosSteps />
          <p className="text-xs text-ink-soft">
            Klappt es nicht? Öffne die Seite zuerst in Safari, z. B. über „In Safari öffnen“.
          </p>
        </>
      ) : (
        <AndroidSteps />
      )}
      <button type="button" onClick={dismiss} className="text-sm font-semibold text-secondary underline-offset-2 hover:underline">
        Später, danke
      </button>
    </section>
  );
}
