import { memberByToken } from "@/lib/wichtel";

/** Persönliches App-Manifest: Vom Homescreen startet die App direkt auf der eigenen Wichtel-Seite. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await memberByToken(token);
  const start = found ? `/m/${token}` : "/";
  const manifest = {
    name: found ? `Wichtelwerk – ${found.group.name}` : "Wichtelwerk",
    short_name: "Wichteln",
    start_url: start,
    id: start,
    scope: "/",
    display: "standalone",
    background_color: "#0b1a36",
    theme_color: "#0b1a36",
    lang: "de",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, no-cache" },
  });
}
