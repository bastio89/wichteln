import type { Metadata } from "next";
import Link from "next/link";
import { memberByToken } from "@/lib/wichtel";
import { groupDancers } from "@/lib/dance";
import { ThemeSetter } from "@/components/ThemeSetter";
import { ElfDance } from "@/components/dance/ElfDance";

export const metadata: Metadata = { title: "Wichtel-Tanz", referrer: "no-referrer" };

export default async function DancePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await memberByToken(token);
  if (!found) {
    return (
      <div className="mx-auto mt-10 max-w-md card text-center">
        <div className="text-6xl">🧐</div>
        <p className="mt-2 text-ink-soft">Dieser Link funktioniert nicht.</p>
        <Link href="/" className="btn btn-primary mt-4">
          Zur Startseite
        </Link>
      </div>
    );
  }
  const { member, group } = found;
  const dancers = await groupDancers(group.id);

  return (
    <div className="mt-2 space-y-5">
      <ThemeSetter theme={group.theme} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wider text-accent">{group.name}</p>
          <h1 className="font-display text-4xl font-bold sm:text-5xl">💃 Wichtel-Tanz</h1>
        </div>
        <Link href={`/m/${token}`} className="btn btn-ghost-dark btn-sm">
          ← Zurück
        </Link>
      </div>
      {!member.photoId && (
        <p className="card text-sm">
          📸 Mit eigenem Wichtel-Bild tanzt du mit deinem Gesicht.{" "}
          <Link href={`/m/${token}`} className="font-bold underline">
            Jetzt Bild machen
          </Link>
        </p>
      )}
      <ElfDance title={group.name} dancers={dancers} me={member.id} />
    </div>
  );
}
