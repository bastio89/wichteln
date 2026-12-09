import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appOrigin, requireAccount } from "@/lib/auth";
import { budgetText } from "@/lib/constants";
import { organizerAccess } from "@/lib/orga";
import { qrDataUrl } from "@/lib/qr";
import { formatDateTime } from "@/lib/time";
import { currentRound, groupMembers, memberToken, roundParticipantIds } from "@/lib/wichtel";
import { ThemeSetter } from "@/components/ThemeSetter";
import { PrintButton } from "@/components/ui/PrintButton";
import { Avatar } from "@/components/ui/Avatar";

export const metadata: Metadata = { title: "Wichtel-Karten" };

export default async function CardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ m?: string }>;
}) {
  const { id } = await params;
  const { m: only } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const account = await requireAccount(`/gruppen/${id}/karten`);
  const access = await organizerAccess(id, account.id);
  if (!access) notFound();
  const { group } = access;
  const round = (await currentRound(id))!;
  const [members, participantIds, origin] = await Promise.all([groupMembers(id), roundParticipantIds(round.id), appOrigin()]);

  const inRound = members.filter((m) => participantIds.includes(m.id));
  const chosen = only ? members.filter((m) => m.id === only) : inRound.length ? inRound : members;
  const budget = budgetText(round.budgetMin, round.budgetMax);
  const cards = await Promise.all(
    chosen.map(async (m) => {
      const url = `${origin}/m/${memberToken(m)}`;
      const guardian = m.guardianMemberId ? members.find((x) => x.id === m.guardianMemberId) : null;
      return { member: m, url, qr: await qrDataUrl(url), guardian };
    }),
  );

  return (
    <div className="mt-2 space-y-5">
      <ThemeSetter theme={group.theme} />
      <section className="card space-y-3 print:hidden">
        <h1 className="font-display text-3xl font-bold">🖨️ Wichtel-Karten zum Ausdrucken</h1>
        <p className="text-ink-soft">
          Für alle ohne Handy – oder einfach als hübsche Überraschung: Jede Karte enthält den <b>persönlichen, geheimen Link</b>{" "}
          als QR-Code. Vier Karten passen auf eine A4-Seite. Ausschneiden, einmal falten, verteilen – und am besten gefaltet
          übergeben, damit niemand mitliest.
        </p>
        <div className="flex flex-wrap gap-2">
          <PrintButton label={cards.length === 1 ? "Karte drucken" : `${cards.length} Karten drucken`} />
          {only && (
            <Link href={`/gruppen/${id}/karten`} className="btn btn-ghost">
              Alle Karten
            </Link>
          )}
          <Link href={`/gruppen/${id}?tab=teilnehmer`} className="btn btn-ghost">
            Zurück
          </Link>
        </div>
        {cards.length === 0 && <p className="font-semibold">Noch niemand in der Gruppe.</p>}
      </section>

      <div className="print-sheet grid gap-4 sm:grid-cols-2">
        {cards.map(({ member: m, url, qr, guardian }) => (
          <article
            key={m.id}
            className="print-card overflow-hidden rounded-3xl border-2 border-dashed border-ink/30 bg-white text-ink shadow-sm"
          >
            <header className="bg-primary px-5 py-3 text-white">
              <p className="text-xs font-bold uppercase tracking-wider opacity-90">Wichteln {round.year}</p>
              <p className="font-display text-lg font-bold leading-tight">{group.name}</p>
            </header>
            <div className="space-y-3 px-5 py-4">
              <div className="flex items-center gap-3">
                <Avatar emoji={m.avatar} photoId={m.photoId} className="text-5xl leading-none" size={m.photoId ? 1.7 : 1} />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Persönlich für</p>
                  <p className="font-display text-2xl font-bold leading-tight">{m.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt={`QR-Code für ${m.name}`} className="h-36 w-36 shrink-0 print:h-28 print:w-28" />
                <ol className="list-decimal space-y-1 pl-4 text-sm print:text-xs">
                  <li>Handy-Kamera auf den Code halten</li>
                  <li>Link antippen – dort wartet dein Los</li>
                  <li>Nicht weitergeben – der Link gehört nur dir 🤫</li>
                </ol>
              </div>
              <div className="space-y-0.5 text-sm">
                {round.eventAt && (
                  <p>
                    🎄 <b>Bescherung:</b> {formatDateTime(round.eventAt)}
                    {round.eventPlace ? ` · ${round.eventPlace}` : ""}
                  </p>
                )}
                {budget && (
                  <p>
                    💶 <b>Budget:</b> {budget}
                  </p>
                )}
                {guardian && (
                  <p>
                    🧸 <b>Hilfe bekommst du von:</b> {guardian.name}
                  </p>
                )}
              </div>
              <p className="break-all font-mono text-[10px] leading-snug text-ink-soft">{url}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
