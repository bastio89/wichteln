import Link from "next/link";
import { getAccount } from "@/lib/auth";
import { InstallGuide } from "@/components/install/InstallGuide";
import { MyLinks } from "./MyLinks";
import { ResumeForm } from "@/components/resume/ResumeForm";

const FEATURES = [
  { e: "🎰", t: "Lose mit Wow-Effekt", d: "Rubbellos, Geschenk auspacken, Schneekugel schütteln oder Glücks-Automat." },
  { e: "📺", t: "Live-Show", d: "Gemeinsam losen: Show auf dem Fernseher, jeder zieht auf seinem Handy." },
  { e: "📜", t: "Faire Regeln", d: "Haushalte, Ausschlüsse, „nicht wie letztes Jahr“, großer Kreis – alles einstellbar." },
  { e: "🎁", t: "Wunschlisten", d: "Mit Links, Größen, No-Gos und „Überrasch mich!“." },
  { e: "💬", t: "Anonyme Fragen", d: "Frag deinen Beschenkten aus, ohne dich zu verraten." },
  { e: "🕵️", t: "Rate-Spiel", d: "Wer war mein Wichtel? Große Auflösung mit Rangliste." },
  { e: "📸", t: "Danke-Wand", d: "Fotos und Dankeschöns nach der Bescherung." },
  { e: "📊", t: "Wichtel-Wrapped", d: "Euer Jahresrückblick – wer hatte wen über die Jahre?" },
];

export default async function Home() {
  const account = await getAccount();
  return (
    <div className="space-y-12 pt-6">
      <section className="relative text-center">
        <div className="mx-auto mb-4 flex justify-center gap-3 text-5xl">
          <span className="animate-float" style={{ animationDelay: "0s" }}>
            🎁
          </span>
          <span className="animate-float" style={{ animationDelay: ".4s" }}>
            🎄
          </span>
          <span className="animate-float" style={{ animationDelay: ".8s" }}>
            🦌
          </span>
        </div>
        <h1 className="font-display text-5xl font-bold leading-tight sm:text-7xl">
          Wichteln, aber
          <br />
          <span className="text-accent">richtig magisch.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-on-dark/85">
          Lose ziehen als kleines Erlebnis, Wunschlisten, anonyme Fragen und eine große Auflösung unterm Weihnachtsbaum. Für
          Familie, Freunde und alle, die es lieben, sich zu beschenken.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href={account ? "/gruppen/neu" : "/konto/registrieren?weiter=/gruppen/neu"} className="btn btn-primary btn-lg">
            🎄 Wichtelgruppe gründen
          </Link>
          {account ? (
            <Link href="/konto" className="btn btn-ghost-dark btn-lg">
              Meine Gruppen
            </Link>
          ) : (
            <Link href="/konto/anmelden" className="btn btn-ghost-dark btn-lg">
              Anmelden
            </Link>
          )}
        </div>
        <p className="mt-3 text-sm text-on-dark/60">Teilnehmer brauchen kein Konto – nur ihren persönlichen Link.</p>
      </section>

      <MyLinks />

      <section id="weiter" className="card mx-auto max-w-2xl scroll-mt-4 space-y-3">
        <h2 className="font-display text-2xl font-bold">🔑 Schon eingeladen?</h2>
        <p className="text-sm text-ink-soft">
          Du wichtelst schon mit und willst auf diesem Gerät weitermachen? Gib deinen <b>Geräte-Code</b> ein oder füge deinen
          persönlichen Link ein.
        </p>
        <ResumeForm />
        <p className="text-xs text-ink-soft">
          Den Geräte-Code findest du auf deiner Wichtel-Seite ganz unten unter „📱 Auf anderen Geräten &amp; als App“.
        </p>
      </section>

      <section>
        <h2 className="mb-5 text-center font-display text-3xl font-bold">Alles, was Wichteln schöner macht</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.t} className="card-glass">
              <div className="text-4xl">{f.e}</div>
              <h3 className="mt-2 font-display text-xl font-bold">{f.t}</h3>
              <p className="text-sm text-on-dark/80">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 text-center font-display text-3xl font-bold">So einfach geht&apos;s</h2>
        <ol className="grid gap-4 sm:grid-cols-4">
          {[
            ["1", "Gruppe gründen", "Name, Budget, Datum – fertig."],
            ["2", "Einladen", "Link in die WhatsApp-Gruppe, jeder trägt sich selbst ein."],
            ["3", "Auslosen", "Per Link oder als Live-Show – fair und geheim."],
            ["4", "Bescherung", "Raten, auflösen, Danke sagen. 🎉"],
          ].map(([n, t, d]) => (
            <li key={n} className="text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary font-display text-2xl font-bold text-white">
                {n}
              </div>
              <h3 className="mt-2 font-display text-lg font-bold">{t}</h3>
              <p className="text-sm text-ink-soft">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card space-y-4">
        <div className="text-center">
          <h2 className="font-display text-3xl font-bold">📲 Als App aufs Handy</h2>
          <p className="mx-auto mt-1 max-w-2xl text-ink-soft">
            Wichtelwerk ist eine Web-App: Einmal auf den Home-Bildschirm gelegt, startet es mit einem Tipp wie eine richtige App –
            ohne App Store und ohne Download. Am besten machst du das auf deiner persönlichen Wichtel-Seite, dann öffnet die App
            direkt dein Los. Auf dem iPhone kommen Erinnerungen nur so an. Hast du die App von hier aus gespeichert? Dann gib oben
            bei „Schon eingeladen?“ einfach deinen Geräte-Code ein.
          </p>
        </div>
        <InstallGuide />
      </section>
    </div>
  );
}
