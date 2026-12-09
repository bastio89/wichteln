import { describe, expect, it } from "vitest";
import { decodeEntities, parsePreview } from "./preview-parse";

describe("parsePreview", () => {
  it("liest Open-Graph-Tags inklusive Preis", () => {
    const html = `<html><head>
      <title>Fallback</title>
      <meta property="og:title" content="Vulkan-Buch &amp; mehr">
      <meta property="og:image" content="/img/buch.jpg">
      <meta property="og:site_name" content="Buchladen">
      <meta property="product:price:amount" content="24.99">
      <meta property="product:price:currency" content="EUR">
    </head></html>`;
    const p = parsePreview(html, "https://www.buch.example/artikel/1");
    expect(p).toEqual({
      title: "Vulkan-Buch & mehr",
      image: "https://www.buch.example/img/buch.jpg",
      price: "24,99 €",
      euro: 25,
      site: "Buchladen",
    });
  });

  it("nimmt JSON-LD-Produkte, wenn Meta-Preise fehlen", () => {
    const html = `<head><meta name="twitter:title" content="Lego Set"></head><body>
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"Lego","image":["https://cdn.example/lego.png"],
      "offers":{"@type":"Offer","price":"1.299,00","priceCurrency":"EUR"}}]}</script></body>`;
    const p = parsePreview(html, "https://shop.example/lego");
    expect(p?.title).toBe("Lego Set");
    expect(p?.image).toBe("https://cdn.example/lego.png");
    expect(p?.price).toBe("1.299,00 €");
    expect(p?.euro).toBe(1299);
    expect(p?.site).toBe("shop.example");
  });

  it("übernimmt fremde Währungen nicht als Euro", () => {
    const html = `<meta property="og:title" content="Gadget"><meta property="og:price:amount" content="10"><meta property="og:price:currency" content="USD">`;
    const p = parsePreview(html, "https://us.example/x");
    expect(p?.price).toBe("10,00 $");
    expect(p?.euro).toBeNull();
  });

  it("verwirft unsichere Bild-Adressen und wertet http zu https auf", () => {
    expect(
      parsePreview(
        `<meta property="og:title" content="A"><meta property="og:image" content="javascript:alert(1)">`,
        "https://a.example",
      )?.image,
    ).toBeNull();
    expect(parsePreview(`<meta property="og:image" content="http://cdn.example/a.jpg">`, "https://a.example")?.image).toBe(
      "https://cdn.example/a.jpg",
    );
  });

  it("gibt null zurück, wenn nichts Brauchbares da ist", () => {
    expect(parsePreview("<html><body>Hallo</body></html>", "https://a.example")).toBeNull();
  });

  it("verträgt kaputtes JSON-LD", () => {
    const html = `<title>Seite</title><script type="application/ld+json">{kaputt</script>`;
    expect(parsePreview(html, "https://a.example")?.title).toBe("Seite");
  });

  it("dekodiert HTML-Entities", () => {
    expect(decodeEntities("Gr&ouml;&szlig;e &#8364; &#x27;x&#x27;")).toBe("Größe € 'x'");
  });
});

describe("parsePreview – Shops ohne Open Graph", () => {
  it("findet das Amazon-Hauptbild und kürzt den Shop-Anhang im Titel", () => {
    const html = `<title>Harry Potter 1 : Rowling, J.K.: Amazon.de: Bücher</title>
      <img alt="x" src="data:image/gif;base64,AAA" data-old-hires="https://m.media-amazon.com/images/I/A1._SL1500_.jpg" id="landingImage" data-a-dynamic-image="{&quot;https://m.media-amazon.com/images/I/A1._SY342_.jpg&quot;:[342,243]}">`;
    const p = parsePreview(html, "https://www.amazon.de/dp/3551551677");
    expect(p?.title).toBe("Harry Potter 1 : Rowling, J.K.");
    expect(p?.image).toBe("https://m.media-amazon.com/images/I/A1._SL1500_.jpg");
  });
});
