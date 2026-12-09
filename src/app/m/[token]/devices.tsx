"use client";
import { KeyRound, QrCode } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { formatCode } from "@/lib/device-code-format";
import type { DeviceCodeResult } from "./actions";

function useCountdown(until: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  if (!until) return null;
  return Math.max(0, Math.round((new Date(until).getTime() - now) / 1000));
}

/** Eigene Seite auf ein weiteres Gerät mitnehmen: QR-Code scannen oder Geräte-Code eintippen. */
export function DevicePanel({ qr, host, createCode }: { qr: string; host: string; createCode: () => Promise<DeviceCodeResult> }) {
  const [showQr, setShowQr] = useState(false);
  const [result, setResult] = useState<DeviceCodeResult | null>(null);
  const [pending, start] = useTransition();
  const code = result && "code" in result ? result : null;
  const left = useCountdown(code?.expiresAt ?? null);
  const expired = left === 0;

  const newCode = () =>
    start(async () => {
      setResult(await createCode());
    });

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2 rounded-2xl bg-white p-4">
        <h3 className="font-display text-lg font-bold">📷 Mit dem Handy scannen</h3>
        <p className="text-sm text-ink-soft">
          Du bist am Computer oder Tablet? Zeig den QR-Code an und scanne ihn mit der Handy-Kamera – schon ist deine Seite dort
          offen und du kannst sie als App speichern.
        </p>
        {showQr ? (
          <div className="flex flex-col items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qr}
              alt="QR-Code mit deinem persönlichen Link"
              className="h-48 w-48 rounded-xl border border-black/10 p-2"
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowQr(false)}>
              QR-Code ausblenden
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowQr(true)}>
            <QrCode size={16} /> QR-Code zeigen
          </button>
        )}
      </div>

      <div className="space-y-2 rounded-2xl bg-white p-4">
        <h3 className="font-display text-lg font-bold">🔢 Geräte-Code</h3>
        <p className="text-sm text-ink-soft">
          Für die Wichtelwerk-App oder ein Gerät ohne Kamera: dort <b>{host}/code</b> öffnen (in der App: „Schon eingeladen?“) und
          den Code eintippen.
        </p>
        {code && !expired ? (
          <div className="space-y-1 text-center">
            <p className="font-mono text-4xl font-bold tracking-[0.2em] text-ink" aria-live="polite">
              {formatCode(code.code)}
            </p>
            <p className="text-xs text-ink-soft">
              Noch {Math.floor((left ?? 0) / 60)}:{String((left ?? 0) % 60).padStart(2, "0")} Min. gültig · nur einmal verwendbar
            </p>
          </div>
        ) : (
          <>
            {expired && <p className="text-sm font-semibold text-red-700">Der Code ist abgelaufen.</p>}
            {result && "error" in result && <p className="text-sm font-semibold text-red-700">{result.error}</p>}
            <button type="button" className="btn btn-secondary btn-sm" onClick={newCode} disabled={pending}>
              <KeyRound size={16} /> {pending ? "Einen Moment …" : expired ? "Neuen Code anzeigen" : "Geräte-Code anzeigen"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Entfernt „?willkommen=1“ aus der Adresse – sonst landet es beim Speichern als App im Startlink. */
export function CleanWelcomeParam() {
  useEffect(() => {
    const u = new URL(window.location.href);
    if (!u.searchParams.has("willkommen")) return;
    u.searchParams.delete("willkommen");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  }, []);
  return null;
}
