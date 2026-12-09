import { describe, expect, it } from "vitest";
import { sniffImage } from "./image-sniff";

const bytes = (...b: (number | string)[]) =>
  new Uint8Array(b.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])).concat(Array(16).fill(0)));

describe("sniffImage", () => {
  it("erkennt PNG, JPEG und WebP an den ersten Bytes", () => {
    expect(sniffImage(bytes(0x89, "PNG\r\n"))).toBe("image/png");
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffImage(bytes("RIFF", 0, 0, 0, 0, "WEBP"))).toBe("image/webp");
  });
  it("lehnt alles andere ab – auch als Bild getarntes HTML oder SVG", () => {
    expect(sniffImage(bytes("<svg xmlns='http://www.w3.org/2000/svg'>"))).toBeNull();
    expect(sniffImage(bytes("<html><script>"))).toBeNull();
    expect(sniffImage(new Uint8Array([0x89, 0x50]))).toBeNull();
  });
});
