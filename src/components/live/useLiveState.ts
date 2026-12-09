"use client";
import { useCallback, useEffect, useState } from "react";
import { supabasePublicKey } from "@/lib/supabase-public";

type Who = { screen: string } | { m: string };

/**
 * Hält den Stand einer Live-Show aktuell: Supabase-Realtime als schneller Anstoß,
 * dazu regelmäßiges Nachfragen als Rückfallebene (falls Websockets blockiert sind).
 */
export function useLiveState<T extends { channel?: string }>(who: Who) {
  const isScreen = "screen" in who;
  const key = "screen" in who ? who.screen : who.m;
  const [state, setState] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtime, setRealtime] = useState(false);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // Laden – bei jedem Anstoß; ein neuerer Anstoß verwirft ältere Antworten
  useEffect(() => {
    let cancelled = false;
    const query = `${isScreen ? "screen" : "m"}=${encodeURIComponent(key)}`;
    fetch(`/api/live?${query}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) setError(data.error ?? "Verbindung verloren");
        else {
          setError(null);
          setState(data as T);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Keine Verbindung – ich versuche es weiter …");
      });
    return () => {
      cancelled = true;
    };
  }, [tick, isScreen, key]);

  const send = useCallback(
    async (action: string) => {
      const body = isScreen ? { screen: key, action } : { m: key, action };
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      refresh();
      return { ok: res.ok, data };
    },
    [isScreen, key, refresh],
  );

  // Polling und Sichtbarkeitswechsel
  useEffect(() => {
    const id = setInterval(refresh, realtime ? 8000 : 2500);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, realtime]);

  // Echtzeit-Kanal abonnieren
  const channel = state?.channel;
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = supabasePublicKey();
    if (!channel || !url || !anon) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelled) return;
      const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
      const ch = client
        .channel(channel)
        .on("broadcast", { event: "update" }, () => refresh())
        .subscribe((status) => setRealtime(status === "SUBSCRIBED"));
      cleanup = () => {
        void client.removeChannel(ch);
        setRealtime(false);
      };
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [channel, refresh]);

  return { state, error, refresh, send, realtime };
}
