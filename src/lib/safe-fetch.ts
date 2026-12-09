import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";
import type { Readable } from "node:stream";

/**
 * Holt eine fremde Webseite – abgesichert gegen SSRF:
 * nur http(s) auf Standard-Ports, keine privaten/internen Adressen (auch nicht über DNS
 * oder Weiterleitungen), festgenagelte IP beim Verbinden, Zeit- und Größenlimit.
 */

// Getrennte Listen: Node prüft IPv4 sonst auch gegen IPv4-gemappte IPv6-Regeln.
const blocked4 = new net.BlockList();
const blocked6 = new net.BlockList();
for (const [addr, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked4.addSubnet(addr, prefix, "ipv4");
for (const [addr, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["::ffff:0:0", 96], // IPv4-gemappt
  ["64:ff9b::", 96], // NAT64
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16], // 6to4
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const)
  blocked6.addSubnet(addr, prefix, "ipv6");

export function isPublicIp(ip: string): boolean {
  const v = net.isIP(ip);
  if (v === 4) return !blocked4.check(ip, "ipv4");
  if (v === 6) return !blocked6.check(ip, "ipv6");
  return false;
}

export class FetchBlocked extends Error {}

export function checkUrl(raw: string): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new FetchBlocked("Ungültige Adresse");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new FetchBlocked("Nur http(s)");
  if (u.username || u.password) throw new FetchBlocked("Keine Zugangsdaten in Links");
  if (u.port && u.port !== "80" && u.port !== "443") throw new FetchBlocked("Nur Standard-Ports");
  const host = u.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (net.isIP(host)) {
    if (!isPublicIp(host)) throw new FetchBlocked("Interne Adresse");
  } else if (!host.includes(".") || /(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/.test(host)) {
    throw new FetchBlocked("Interne Adresse");
  }
  return u;
}

type LookupCb = (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void;

/** DNS-Auflösung, die nur öffentliche Adressen zulässt – wird direkt beim Verbinden benutzt (kein Rebinding). */
function safeLookup(hostname: string, options: dns.LookupOptions, cb: LookupCb) {
  dns.lookup(hostname, { all: true, family: options.family }, (err, addresses) => {
    if (err) return cb(err, "");
    const list = addresses as dns.LookupAddress[];
    if (!list.length || list.some((a) => !isPublicIp(a.address))) {
      return cb(Object.assign(new FetchBlocked("Interne Adresse"), { code: "EBLOCKED" }), "");
    }
    if (options.all) cb(null, list);
    else cb(null, list[0].address, list[0].family);
  });
}

export type SafeResponse = { url: string; status: number; contentType: string; body: string };

type Opts = { timeoutMs?: number; maxBytes?: number; maxRedirects?: number; accept?: RegExp };

function decoderFor(contentType: string, head: Buffer): TextDecoder {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head.subarray(0, 4096).toString("latin1"))?.[1];
  for (const label of [fromHeader, fromMeta, "utf-8"]) {
    if (!label) continue;
    try {
      return new TextDecoder(label);
    } catch {
      /* unbekannter Zeichensatz */
    }
  }
  return new TextDecoder("utf-8");
}

function requestOnce(u: URL, opts: Required<Opts>, signal: AbortSignal): Promise<SafeResponse | { redirect: string }> {
  return new Promise((resolve, reject) => {
    signal.addEventListener("abort", () => reject(new FetchBlocked("Zeitüberschreitung")), { once: true });
    const lib = u.protocol === "https:" ? https : http;
    const req = lib.request(
      u,
      {
        method: "GET",
        lookup: safeLookup as unknown as typeof dns.lookup,
        signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; Wichtelwerk-Linkvorschau/1.0)",
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "de-DE,de;q=0.9,en;q=0.6",
          "accept-encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          resolve({ redirect: new URL(res.headers.location, u).toString() });
          return;
        }
        const contentType = String(res.headers["content-type"] ?? "");
        if (status < 200 || status >= 300 || !opts.accept.test(contentType)) {
          res.resume();
          reject(new FetchBlocked(`Antwort ${status} ${contentType}`));
          return;
        }
        const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
        let stream: Readable = res;
        if (enc === "gzip" || enc === "x-gzip") stream = res.pipe(zlib.createGunzip());
        else if (enc === "deflate") stream = res.pipe(zlib.createInflate());
        else if (enc === "br") stream = res.pipe(zlib.createBrotliDecompress());
        const chunks: Buffer[] = [];
        let size = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          const buf = Buffer.concat(chunks).subarray(0, opts.maxBytes);
          resolve({ url: u.toString(), status, contentType, body: decoderFor(contentType, buf).decode(buf) });
        };
        stream.on("data", (c: Buffer) => {
          chunks.push(c);
          size += c.length;
          if (size >= opts.maxBytes) {
            // Genug gelesen – die Vorschau-Infos stehen fast immer weit vorne.
            finish();
            req.destroy();
          }
        });
        stream.on("end", finish);
        stream.on("error", (e) => (done ? undefined : reject(e)));
      },
    );
    req.on("error", reject);
    req.end();
  });
}

export async function safeFetch(raw: string, options: Opts = {}): Promise<SafeResponse> {
  const opts: Required<Opts> = {
    timeoutMs: options.timeoutMs ?? 4000,
    maxBytes: options.maxBytes ?? 1_000_000,
    maxRedirects: options.maxRedirects ?? 3,
    accept: options.accept ?? /^(text\/html|application\/xhtml\+xml)/i,
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs);
  try {
    let url = raw;
    for (let i = 0; i <= opts.maxRedirects; i++) {
      const res = await requestOnce(checkUrl(url), opts, ctrl.signal);
      if ("redirect" in res) {
        url = res.redirect;
        continue;
      }
      return res;
    }
    throw new FetchBlocked("Zu viele Weiterleitungen");
  } finally {
    clearTimeout(timer);
  }
}
