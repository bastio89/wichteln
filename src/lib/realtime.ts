import "server-only";

/**
 * Stößt alle Bildschirme und Handys einer Live-Show an, ihren Stand neu zu laden.
 * Über den Kanal läuft nie, wer wen gezogen hat – nur ein „es hat sich etwas geändert“.
 */
export async function broadcastUpdate(channel: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messages: [{ topic: channel, event: "update", payload: { t: Date.now() } }] }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Echtzeit ist ein Bonus – die Clients fragen zusätzlich regelmäßig nach.
  }
}
