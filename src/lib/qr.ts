import "server-only";
import QRCode from "qrcode";

/**
 * QR-Code als Daten-URL (SVG) – gestochen scharf auf dem Fernseher und beim Drucken.
 * Wird serverseitig erzeugt, damit kein Link an fremde Dienste geht.
 */
export async function qrDataUrl(text: string): Promise<string> {
  const svg = await QRCode.toString(text, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0b1a36", light: "#ffffff" },
  });
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
