/**
 * Geräte-Codes: 6 Zeichen ohne leicht verwechselbare Zeichen (kein 0/O, 1/I).
 * Reine Hilfsfunktionen – auch im Browser nutzbar.
 */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

/** „k7m 4qx“ → „K7M4QX“; null, wenn es kein gültiger Code sein kann. */
export function normalizeCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s\-–_.]/g, "");
  if (c.length !== CODE_LENGTH) return null;
  for (const ch of c) if (!CODE_ALPHABET.includes(ch)) return null;
  return c;
}

/** „K7M4QX“ → „K7M-4QX“ */
export function formatCode(code: string): string {
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

/**
 * Eingefügter Wichtel-Link → interner Pfad (nur eigene Seiten, keine fremden Ziele).
 * Akzeptiert ganze Links (egal welche Domain) oder nur den Pfad.
 */
export function linkPath(input: string): string | null {
  const raw = input.trim();
  let path = raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      path = new URL(raw).pathname;
    } catch {
      return null;
    }
  } else {
    const at = raw.search(/\/(m|beitreten)\//);
    if (at < 0) return null;
    path = raw.slice(at).split(/[?#\s]/)[0];
  }
  path = path.replace(/\/+$/, "");
  if (/^\/m\/[A-Za-z0-9_-]{20,64}$/.test(path)) return path;
  if (/^\/beitreten\/[A-Za-z0-9_-]{4,64}$/.test(path)) return path;
  return null;
}
