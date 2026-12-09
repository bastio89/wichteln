import "server-only";
import { parsePreview, type LinkPreview } from "./preview-parse";
import { safeFetch } from "./safe-fetch";

/** Vorschau für einen Wunsch-Link. Schlägt still fehl – manche Shops (z. B. Amazon) blocken Abrufe. */
/** Große Shops packen Preis-Daten (JSON-LD) oft weit nach hinten – daher bis 2,5 MB lesen. */
export async function linkPreview(url: string): Promise<LinkPreview | null> {
  try {
    const res = await safeFetch(url, { timeoutMs: 4000, maxBytes: 2_500_000 });
    return parsePreview(res.body, res.url);
  } catch {
    return null;
  }
}
