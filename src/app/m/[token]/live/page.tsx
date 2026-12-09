import type { Metadata } from "next";
import Link from "next/link";
import { memberByToken } from "@/lib/wichtel";
import { ThemeSetter } from "@/components/ThemeSetter";
import { LivePhone } from "./LivePhone";

export const metadata: Metadata = { title: "Live-Show", referrer: "no-referrer" };

export default async function LivePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await memberByToken(token);
  if (!found) {
    return (
      <div className="mx-auto mt-10 max-w-md card text-center">
        <div className="text-6xl">🧐</div>
        <h1 className="mt-2 font-display text-3xl font-bold">Dieser Link funktioniert nicht</h1>
        <p className="mt-2 text-ink-soft">Frag den Organisator eurer Gruppe nach deinem persönlichen Link.</p>
        <Link href="/" className="btn btn-primary mt-4">
          Zur Startseite
        </Link>
      </div>
    );
  }
  return (
    <>
      <ThemeSetter theme={found.group.theme} />
      <LivePhone token={token} myName={found.member.name} />
    </>
  );
}
