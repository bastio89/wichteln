/** Kalender-Einträge (iCalendar, RFC 5545) und Google-Kalender-Links – ohne Abhängigkeiten. */

export type CalendarEvent = {
  uid: string;
  title: string;
  start: Date;
  durationMinutes?: number;
  location?: string | null;
  description?: string | null;
  /** Erinnerung so viele Minuten vorher (Standard: 1 Tag) */
  alarmMinutes?: number;
};

/** 20261224T170000Z */
export function icsDate(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Sonderzeichen nach RFC 5545 maskieren. */
export function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Zeilen über 75 Bytes falten (UTF-8-sicher, ohne Zeichen zu zerteilen). */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // Folgezeilen beginnen mit einem Leerzeichen
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function buildIcs(ev: CalendarEvent, now: Date = new Date()): string {
  const end = new Date(ev.start.getTime() + (ev.durationMinutes ?? 180) * 60_000);
  const alarm = ev.alarmMinutes ?? 24 * 60;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wichtelwerk//Wichteln//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${ev.uid}`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(ev.start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(ev.title)}`,
    ...(ev.location ? [`LOCATION:${icsText(ev.location)}`] : []),
    ...(ev.description ? [`DESCRIPTION:${icsText(ev.description)}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `TRIGGER:-PT${alarm}M`,
    `DESCRIPTION:${icsText(ev.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export function googleCalendarUrl(ev: CalendarEvent): string {
  const end = new Date(ev.start.getTime() + (ev.durationMinutes ?? 180) * 60_000);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${icsDate(ev.start)}/${icsDate(end)}`,
  });
  if (ev.location) p.set("location", ev.location);
  if (ev.description) p.set("details", ev.description);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Termin der Bescherung einer Runde – bewusst ohne persönlichen Link (Kalender werden oft geteilt). */
export function bescherungEvent(
  group: { name: string },
  round: {
    id: string;
    title: string | null;
    year: number;
    eventAt: Date;
    eventPlace: string | null;
    budget?: string | null;
    variant?: string | null;
  },
): CalendarEvent {
  const lines = [
    round.title || `Wichteln ${round.year}`,
    round.budget ? `Budget: ${round.budget}` : null,
    round.variant ? `Variante: ${round.variant}` : null,
    "Deine Wichtel-Seite findest du über deinen persönlichen Link.",
  ].filter(Boolean);
  return {
    uid: `${round.id}@wichtelwerk`,
    title: `🎁 Wichtel-Bescherung: ${group.name}`,
    start: round.eventAt,
    location: round.eventPlace,
    description: lines.join("\n"),
  };
}
