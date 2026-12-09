"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Saved = { token: string; group: string; name: string; avatar: string };

export function MyLinks() {
  const [links, setLinks] = useState<Saved[]>([]);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLinks(JSON.parse(localStorage.getItem("ww_links") ?? "[]"));
    } catch {}
  }, []);
  if (!links.length) return null;
  return (
    <section className="card mx-auto max-w-2xl">
      <h2 className="mb-3 font-display text-2xl font-bold">🎁 Weiter wichteln</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {links.map((l) => (
          <Link key={l.token} href={`/m/${l.token}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm transition hover:-translate-y-0.5">
            <span className="text-3xl">{l.avatar}</span>
            <span>
              <span className="block font-display text-lg font-bold">{l.group}</span>
              <span className="text-sm text-ink-soft">als {l.name}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
