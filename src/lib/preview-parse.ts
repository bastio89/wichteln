/**
 * Liest aus einer Produktseite die Vorschau-Infos: Titel, Bild, Preis, Shop.
 * Reine Textverarbeitung ohne Netzwerk – damit gut testbar.
 */
export type LinkPreview = {
  title: string | null;
  image: string | null;
  /** Formatiert, z. B. „29,99 €“ */
  price: string | null;
  /** Ganzzahliger Euro-Betrag, falls die Seite in Euro auszeichnet */
  euro: number | null;
  site: string | null;
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  euro: "€",
  ndash: "–",
  mdash: "—",
  auml: "ä",
  ouml: "ö",
  uuml: "ü",
  Auml: "Ä",
  Ouml: "Ö",
  Uuml: "Ü",
  szlig: "ß",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e] ?? m;
  });
}

const clean = (s: string | null | undefined, max: number) => {
  if (!s) return null;
  const v = decodeEntities(s).replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : null;
};

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return out;
}

function absoluteHttpUrl(raw: string | null | undefined, base: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(decodeEntities(raw.trim()), base);
    if (u.protocol === "http:") u.protocol = "https:"; // sonst blockiert der Browser das Bild auf https-Seiten
    if (u.protocol !== "https:") return null;
    const s = u.toString();
    return s.length <= 1000 ? s : null;
  } catch {
    return null;
  }
}

function parseAmount(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : null;
  if (typeof raw !== "string") return null;
  let s = raw.replace(/[^\d.,]/g, "");
  if (!s) return null;
  // „1.299,99“ → 1299.99 · „1,299.99“ → 1299.99 · „29,99“ → 29.99
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? n : null;
}

export function formatPrice(amount: number, currency: string | null): string {
  const cur = currency && /^[A-Z]{3}$/.test(currency.toUpperCase()) ? currency.toUpperCase() : null;
  if (cur) {
    try {
      return new Intl.NumberFormat("de-DE", { style: "currency", currency: cur }).format(amount);
    } catch {
      /* unbekannte Währung */
    }
  }
  return new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(amount);
}

type Found = { title?: string; image?: string; amount?: number; currency?: string };

/** Sucht im JSON-LD nach einem Produkt mit Angebot. */
function fromJsonLd(html: string): Found {
  const out: Found = {};
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  const visit = (node: unknown, depth: number) => {
    if (!node || typeof node !== "object" || depth > 6) return;
    if (Array.isArray(node)) {
      for (const n of node) visit(n, depth + 1);
      return;
    }
    const o = node as Record<string, unknown>;
    const type = o["@type"];
    const types = Array.isArray(type) ? type : [type];
    if (types.some((t) => typeof t === "string" && /product/i.test(t))) {
      if (!out.title && typeof o.name === "string") out.title = o.name;
      if (!out.image) {
        const img = Array.isArray(o.image) ? o.image[0] : o.image;
        if (typeof img === "string") out.image = img;
        else if (img && typeof img === "object" && typeof (img as { url?: unknown }).url === "string")
          out.image = (img as { url: string }).url;
      }
      const offers = Array.isArray(o.offers) ? o.offers : o.offers ? [o.offers] : [];
      for (const off of offers) {
        if (out.amount !== undefined || !off || typeof off !== "object") continue;
        const of = off as Record<string, unknown>;
        const spec = of.priceSpecification as Record<string, unknown> | undefined;
        const amount = parseAmount(of.price ?? of.lowPrice ?? spec?.price);
        if (amount !== null) {
          out.amount = amount;
          const cur = of.priceCurrency ?? spec?.priceCurrency;
          if (typeof cur === "string") out.currency = cur;
        }
      }
    }
    for (const k of ["@graph", "mainEntity", "itemListElement"]) if (o[k]) visit(o[k], depth + 1);
  };
  while ((m = re.exec(html))) {
    try {
      visit(JSON.parse(m[1].trim()), 0);
    } catch {
      /* kaputtes JSON-LD ignorieren */
    }
  }
  return out;
}

export function parsePreview(html: string, pageUrl: string): LinkPreview | null {
  const meta = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const a = attrs(tag);
    const key = (a.property ?? a.name ?? a.itemprop ?? "").toLowerCase();
    const val = a.content;
    if (key && val !== undefined && !meta.has(key)) meta.set(key, val);
  }
  const ld = fromJsonLd(html);
  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const imageSrc = html.match(/<link\b[^>]*rel\s*=\s*["']?image_src["']?[^>]*>/i)?.[0];
  // Amazon & Co. haben kein og:image, aber ein Hauptbild mit bekannter ID
  const mainImg = html.match(
    /<img\b[^>]*\bid\s*=\s*["'](?:landingImage|imgBlkFront|ebooksImgBlkFront|main-image)["'][^>]*>/i,
  )?.[0];
  let mainImgUrl: string | undefined;
  if (mainImg) {
    const a = attrs(mainImg);
    const dynamic = a["data-a-dynamic-image"]
      ? /"(https?:[^"]+)"/.exec(decodeEntities(a["data-a-dynamic-image"]))?.[1]
      : undefined;
    mainImgUrl = a["data-old-hires"] || dynamic || (a.src && !a.src.startsWith("data:") ? a.src : undefined);
  }

  const title =
    clean(meta.get("og:title") ?? meta.get("twitter:title") ?? ld.title ?? titleTag, 400)
      ?.replace(/\s*[:|]\s*Amazon\.[a-z.]+(?::.*)?$/i, "")
      .slice(0, 200) || null;
  const image = absoluteHttpUrl(
    meta.get("og:image:secure_url") ??
      meta.get("og:image") ??
      meta.get("og:image:url") ??
      meta.get("twitter:image") ??
      meta.get("twitter:image:src") ??
      ld.image ??
      (imageSrc ? attrs(imageSrc).href : undefined) ??
      mainImgUrl,
    pageUrl,
  );

  const metaAmount = parseAmount(meta.get("product:price:amount") ?? meta.get("og:price:amount") ?? meta.get("price"));
  const amount = metaAmount ?? ld.amount ?? null;
  const currency =
    (metaAmount !== null
      ? (meta.get("product:price:currency") ?? meta.get("og:price:currency") ?? meta.get("pricecurrency"))
      : ld.currency) ?? null;
  const cur = currency?.trim().toUpperCase() || null;
  // Ohne Währungsangabe zeigen wir nur die Zahl und übernehmen sie nicht als Euro-Betrag.
  const price = amount !== null && amount > 0 ? formatPrice(amount, cur) : null;
  const euro = amount !== null && amount > 0 && cur === "EUR" ? Math.round(amount) : null;

  let host: string | null = null;
  try {
    host = new URL(pageUrl).hostname.replace(/^www\./, "");
  } catch {
    /* egal */
  }
  const site = clean(meta.get("og:site_name") ?? host, 80);

  if (!title && !image) return null;
  return { title, image, price, euro, site };
}
