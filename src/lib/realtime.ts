import "server-only";
import { supabasePublicKey } from "./supabase-public";

/**
 * Stößt alle Bildschirme und Handys einer Live-Show an, ihren Stand neu zu laden.
 * Über den Kanal läuft nie, wer wen gezogen hat – nur ein „es hat sich etwas geändert“.
 */
export async function broadcastUpdate(channel: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = supabasePublicKey();
  if (!url || !key) return;
  try {
    const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
    // Alte anon-Keys sind JWTs und gehören zusätzlich in den Authorization-Header
    if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers,
      body: JSON.stringify({ messages: [{ topic: channel, event: "update", payload: { t: Date.now() } }] }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Echtzeit ist ein Bonus – die Clients fragen zusätzlich regelmäßig nach.
  }
}
