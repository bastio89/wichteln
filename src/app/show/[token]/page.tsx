import type { Metadata } from "next";
import { liveByScreenToken } from "@/lib/live";
import { rateLimit } from "@/lib/ratelimit";
import { clientIp } from "@/lib/auth";
import { ShowScreen } from "./ShowScreen";

export const metadata: Metadata = { title: "Live-Show", referrer: "no-referrer" };

export default async function ShowPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await liveByScreenToken(token);
  if (!found) {
    await rateLimit(`show-miss:${await clientIp()}`, 30, 3600);
    return (
      <div className="mx-auto mt-10 max-w-md card text-center">
        <div className="text-6xl">📺</div>
        <h1 className="mt-2 font-display text-3xl font-bold">Diese Show gibt es nicht</h1>
        <p className="mt-2 text-ink-soft">Starte die Live-Show neu aus dem Organisator-Bereich deiner Gruppe.</p>
      </div>
    );
  }
  return <ShowScreen token={token} />;
}
