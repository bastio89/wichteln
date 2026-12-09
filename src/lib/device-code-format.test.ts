import { describe, expect, it } from "vitest";
import { formatCode, linkPath, normalizeCode } from "./device-code-format";

describe("Geräte-Codes", () => {
  it("normalisiert Eingaben", () => {
    expect(normalizeCode("k7m-4qx")).toBe("K7M4QX");
    expect(normalizeCode(" K7M 4QX ")).toBe("K7M4QX");
    expect(normalizeCode("K7M–4QX")).toBe("K7M4QX");
  });
  it("lehnt Ungültiges ab", () => {
    expect(normalizeCode("K7M4Q")).toBeNull();
    expect(normalizeCode("K7M4QXX")).toBeNull();
    expect(normalizeCode("K0M4QX")).toBeNull(); // 0 gibt es nicht
    expect(normalizeCode("KIM4QX")).toBeNull(); // I gibt es nicht
    expect(normalizeCode("")).toBeNull();
  });
  it("formatiert lesbar", () => {
    expect(formatCode("K7M4QX")).toBe("K7M-4QX");
  });
});

describe("Eingefügte Links", () => {
  const t = "AbCdEfGhIjKlMnOpQrStUv_-12";
  it("erkennt persönliche Links", () => {
    expect(linkPath(`https://wichteln-topaz.vercel.app/m/${t}`)).toBe(`/m/${t}`);
    expect(linkPath(`https://example.org/m/${t}/?x=1#a`)).toBe(`/m/${t}`);
    expect(linkPath(`Hier ist dein Link: wichteln-topaz.vercel.app/m/${t} – viel Spaß`)).toBe(`/m/${t}`);
    expect(linkPath(`/m/${t}`)).toBe(`/m/${t}`);
  });
  it("erkennt Einladungen", () => {
    expect(linkPath("https://wichteln-topaz.vercel.app/beitreten/abc123XY")).toBe("/beitreten/abc123XY");
  });
  it("lässt nichts anderes durch", () => {
    expect(linkPath("https://evil.example/")).toBeNull();
    expect(linkPath("//evil.example/m/" + t)).toBe(`/m/${t}`);
    expect(linkPath("/m/kurz")).toBeNull();
    expect(linkPath(`/m/${t}/tanz`)).toBeNull();
    expect(linkPath("/gruppen/123")).toBeNull();
    expect(linkPath("javascript:alert(1)//m/" + t)).toBe(`/m/${t}`);
    expect(linkPath("K7M-4QX")).toBeNull();
  });
});
