"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Saved = { token: string; group: string; name: string; avatar: string };

export function AlreadyJoined({ group }: { group: string }) {
  const [mine, setMine] = useState<Saved | null>(null);
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("ww_links") ?? "[]") as Saved[];
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMine(list.find((l) => l.group === group) ?? null);
    } catch {}
  }, [group]);
  if (!mine) return null;
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 border-2 border-secondary">
      <span>
        Du bist hier schon dabei als <b>{mine.avatar} {mine.name}</b>.
      </span>
      <Link href={`/m/${mine.token}`} className="btn btn-secondary btn-sm">
        Zu meiner Seite →
      </Link>
    </div>
  );
}
