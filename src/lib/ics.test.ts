import { describe, expect, it } from "vitest";
import { buildIcs, foldLine, googleCalendarUrl, icsDate, icsText } from "./ics";

const ev = {
  uid: "abc@wichtelwerk",
  title: "🎁 Wichteln: Familie Müller",
  start: new Date("2026-12-24T17:00:00Z"),
  location: "Bei Oma; Hauptstraße 1, Köln",
  description: "Budget: 20–30 €\nVariante: Klassisch",
};

describe("ics", () => {
  it("formatiert Zeiten in UTC", () => {
    expect(icsDate(new Date("2026-12-24T17:05:09.123Z"))).toBe("20261224T170509Z");
  });

  it("maskiert Sonderzeichen", () => {
    expect(icsText("a;b,c\\d\ne")).toBe("a\\;b\\,c\\\\d\\ne");
  });

  it("faltet lange Zeilen, ohne Umlaute oder Emojis zu zerteilen", () => {
    const line = "DESCRIPTION:" + "Wünsche 🎁 ".repeat(20);
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.map((p, i) => (i === 0 ? p : p.slice(1))).join("")).toBe(line);
  });

  it("baut einen vollständigen Termin mit Erinnerung", () => {
    const ics = buildIcs(ev, new Date("2026-12-09T10:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20261224T170000Z");
    expect(ics).toContain("DTEND:20261224T200000Z");
    expect(ics).toContain("LOCATION:Bei Oma\\; Hauptstraße 1\\, Köln");
    expect(ics).toContain("TRIGGER:-PT1440M");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("erzeugt einen Google-Kalender-Link", () => {
    const url = new URL(googleCalendarUrl(ev));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20261224T170000Z/20261224T200000Z");
    expect(url.searchParams.get("text")).toBe(ev.title);
  });
});
