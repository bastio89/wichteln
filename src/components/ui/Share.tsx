"use client";
import clsx from "clsx";
import { Check, Copy, MessageCircle, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

export function whatsappUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function CopyButton({ text, label = "Kopieren", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={clsx("btn btn-sm", className ?? "btn-ghost")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? <Check size={16} /> : <Copy size={16} />}
      {done ? "Kopiert!" : label}
    </button>
  );
}

/** Teilen per WhatsApp (oder dem Teilen-Menü des Handys). */
export function ShareButtons({ text, url, compact, dark }: { text: string; url: string; compact?: boolean; dark?: boolean }) {
  const full = `${text}\n${url}`;
  // Erst im Browser prüfen – sonst weicht das Server-HTML ab (Hydration-Fehler auf Handys)
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={whatsappUrl(full)}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-sm text-white"
        style={{ background: "#25D366", boxShadow: "0 4px 0 #128C7E" }}
      >
        <MessageCircle size={16} /> {compact ? "WhatsApp" : "Per WhatsApp teilen"}
      </a>
      {canShare && (
        <button
          type="button"
          className={clsx("btn btn-sm", dark ? "btn-ghost-dark" : "btn-ghost")}
          onClick={() => navigator.share({ text, url }).catch(() => {})}
        >
          <Share2 size={16} /> Teilen
        </button>
      )}
      <CopyButton text={url} label={compact ? "Link" : "Link kopieren"} className={dark ? "btn-ghost-dark" : "btn-ghost"} />
    </div>
  );
}
