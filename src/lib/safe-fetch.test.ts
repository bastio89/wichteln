import dns from "node:dns";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { checkUrl, isPublicIp, safeFetch } from "./safe-fetch";

describe("isPublicIp", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
  ])("%s ist intern", (ip) => expect(isPublicIp(ip)).toBe(false));
  it.each(["93.184.216.34", "1.1.1.1", "2606:4700:4700::1111"])("%s ist öffentlich", (ip) => expect(isPublicIp(ip)).toBe(true));
  it("lehnt Unsinn ab", () => expect(isPublicIp("example.com")).toBe(false));
});

describe("checkUrl", () => {
  it.each([
    "ftp://example.com/x",
    "file:///etc/passwd",
    "http://localhost/",
    "http://intranet/",
    "http://router.local/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "http://example.com:8080/",
    "https://user:pw@example.com/",
  ])("blockt %s", (u) => expect(() => checkUrl(u)).toThrow());
  it("lässt normale Shop-Links durch", () => expect(checkUrl("https://www.example.com/p?id=1").hostname).toBe("www.example.com"));
});

describe("safeFetch", () => {
  let server: http.Server;
  let port = 0;
  beforeAll(async () => {
    server = http.createServer((_req, res) => res.end("<title>geheim</title>"));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it("erreicht keine Server im eigenen Netz – auch nicht über einen Hostnamen", async () => {
    await expect(safeFetch(`http://127.0.0.1:${port}/`)).rejects.toThrow(/Interne Adresse|Standard-Ports/);
  });

  it("prüft die aufgelöste IP beim Verbinden (DNS-Rebinding)", async () => {
    // Ein harmlos aussehender Name, der auf 127.0.0.1 zeigt (wie localtest.me)
    const spy = vi
      .spyOn(dns, "lookup")
      .mockImplementation(((_h: string, _o: unknown, cb: (e: null, a: unknown) => void) =>
        cb(null, [{ address: "127.0.0.1", family: 4 }])) as unknown as typeof dns.lookup);
    try {
      await expect(safeFetch("http://shop.example/")).rejects.toThrow(/Interne Adresse/);
    } finally {
      spy.mockRestore();
    }
  });
});
