export const TZ = "Europe/Berlin";

/** Wandelt "2026-12-24T18:00" (deutsche Ortszeit) in ein Date um. */
export function berlinLocalToDate(local: string | null | undefined): Date | null {
  if (!local) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(local.trim());
  if (!m) return null;
  const [, y, mo, d, h = "00", mi = "00"] = m;
  const asUtc = Date.UTC(+y, +mo - 1, +d, +h, +mi);
  // Offset der Zeitzone zu diesem Zeitpunkt bestimmen
  const offset = tzOffsetMinutes(new Date(asUtc));
  return new Date(asUtc - offset * 60_000);
}

function tzOffsetMinutes(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => +(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((asUtc - date.getTime()) / 60_000);
}

/** Date → "2026-12-24T18:00" in deutscher Ortszeit (für <input type="datetime-local">). */
export function dateToBerlinLocal(date: Date | null | undefined): string {
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

export function formatDateTime(date: Date | null | undefined): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date) + " Uhr";
}

export function formatDate(date: Date | null | undefined): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("de-DE", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function formatShort(date: Date | null | undefined): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function currentYear(): number {
  return +new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric" }).format(new Date());
}

export function daysUntil(date: Date | null | undefined): number | null {
  if (!date) return null;
  return Math.ceil((date.getTime() - Date.now()) / 86_400_000);
}

/** Aktuelle Zeit in Millisekunden (für Server-Komponenten, die pro Anfrage einmal rendern). */
export function nowMs(): number {
  return Date.now();
}

/** Kalendertage (deutsche Zeit) von heute bis zum Datum: morgen = 1, heute = 0, gestern = -1. */
export function berlinDayDiff(date: Date, now: Date = new Date()): number {
  const day = (d: Date) => {
    const [y, m, dd] = dateToBerlinLocal(d).slice(0, 10).split("-").map(Number);
    return Date.UTC(y, m - 1, dd);
  };
  return Math.round((day(date) - day(now)) / 86_400_000);
}
