"use client";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { Fingerprint, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

async function post(body: unknown) {
  const res = await fetch("/api/passkey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Fehler");
  return data;
}

function niceError(e: unknown): string {
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError") return "Abgebrochen – kein Problem, versuch es einfach nochmal.";
  if (name === "InvalidStateError") return "Dieser Passkey ist auf dem Gerät schon gespeichert.";
  return e instanceof Error ? e.message : "Das hat nicht geklappt.";
}

export function PasskeyLoginButton({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="btn btn-secondary w-full"
        onClick={async () => {
          setError(null);
          setBusy(true);
          try {
            const optionsJSON = await post({ step: "login-options" });
            const response = await startAuthentication({ optionsJSON });
            await post({ step: "login-verify", response });
            router.push(next);
            router.refresh();
          } catch (e) {
            setError(niceError(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Fingerprint size={20} /> {busy ? "Warte auf Passkey …" : "Mit Passkey anmelden"}
      </button>
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
    </div>
  );
}

export function AddPasskeyButton({ label = "Passkey hinzufügen" }: { label?: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button
        type="button"
        disabled={busy}
        className="btn btn-secondary"
        onClick={async () => {
          setMsg(null);
          setBusy(true);
          try {
            const optionsJSON = await post({ step: "register-options" });
            const response = await startRegistration({ optionsJSON });
            const ua = navigator.userAgent;
            const deviceName = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "Gerät";
            await post({ step: "register-verify", response, deviceName });
            setMsg({ ok: true, text: "Passkey gespeichert! Ab jetzt kannst du dich per Fingerabdruck oder Gesicht anmelden." });
            router.refresh();
          } catch (e) {
            setMsg({ ok: false, text: niceError(e) });
          } finally {
            setBusy(false);
          }
        }}
      >
        <KeyRound size={18} /> {busy ? "Einen Moment …" : label}
      </button>
      {msg && <p className={`mt-2 text-sm font-semibold ${msg.ok ? "text-emerald-700" : "text-red-700"}`}>{msg.text}</p>}
    </div>
  );
}
