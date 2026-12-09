"use client";

import Link from "next/link";

export default function Fehler({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String((error as { digest?: unknown }).digest ?? "") : "";
  return (
    <section className="card mx-auto mt-10 max-w-lg text-center">
      <div className="text-5xl" aria-hidden>
        🎅💥
      </div>
      <h1 className="mt-3 font-display text-2xl">Da ist der Schlitten ins Schleudern gekommen</h1>
      <p className="mt-2 text-sm opacity-80">
        Auf dem Server ist etwas schiefgelaufen. Versuch es gleich noch einmal – wenn es weiter hakt, sag dem Organisator
        Bescheid.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>
          Nochmal versuchen
        </button>
        <Link href="/" className="btn btn-ghost">
          Zur Startseite
        </Link>
      </div>
      {digest && <p className="mt-4 font-mono text-xs opacity-50">Fehlercode {digest}</p>}
    </section>
  );
}
