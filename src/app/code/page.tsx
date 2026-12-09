import type { Metadata } from "next";
import Link from "next/link";
import { ResumeForm } from "@/components/resume/ResumeForm";

export const metadata: Metadata = { title: "Auf diesem Gerät weitermachen", referrer: "no-referrer" };

export default function CodePage() {
  return (
    <div className="mx-auto mt-4 max-w-lg space-y-5">
      <div className="text-center">
        <div className="text-6xl">🔑</div>
        <h1 className="mt-2 font-display text-4xl font-bold">Auf diesem Gerät weitermachen</h1>
        <p className="mt-2 text-on-dark/80">Du wichtelst schon mit – zum Beispiel auf einem anderen Handy oder am Computer?</p>
      </div>
      <section className="card space-y-3">
        <h2 className="font-display text-xl font-bold">Geräte-Code oder Link eingeben</h2>
        <ResumeForm autoFocus />
      </section>
      <section className="card space-y-3 text-sm">
        <h2 className="font-display text-xl font-bold">Wo bekomme ich den Code?</h2>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Öffne auf dem Gerät, auf dem du schon wichtelst, deine Wichtel-Seite.</li>
          <li>
            Ganz unten bei <b>„📱 Auf anderen Geräten &amp; als App“</b> auf <b>„Geräte-Code anzeigen“</b> tippen.
          </li>
          <li>Den Code hier eingeben. Er gilt 15 Minuten und nur einmal.</li>
        </ol>
        <p className="text-ink-soft">
          Kein Zugriff mehr auf das andere Gerät? Frag den Organisator – er kann dir deinen persönlichen Link jederzeit nochmal
          schicken.
        </p>
        <p className="text-ink-soft">
          Du hast ein Wichtelwerk-Konto?{" "}
          <Link href="/konto/anmelden" className="font-bold underline">
            Hier anmelden
          </Link>{" "}
          – dort findest du alle Gruppen, die mit deinem Konto verknüpft sind.
        </p>
      </section>
    </div>
  );
}
