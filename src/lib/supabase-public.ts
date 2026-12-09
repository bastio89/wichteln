/**
 * Öffentlicher Supabase-Schlüssel für Realtime. Die Vercel-Integration setzt je nach
 * Projekt den alten anon-Key (JWT) und/oder den neuen Publishable Key (sb_publishable_…).
 * Direkte process.env-Zugriffe, damit Next.js die Werte für den Browser einbettet.
 */
export function supabasePublicKey(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined;
}
