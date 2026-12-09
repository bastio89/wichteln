import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appOrigin, requireAccount } from "@/lib/auth";
import { organizerAccess } from "@/lib/orga";
import { qrDataUrl } from "@/lib/qr";
import { ThemeSetter } from "@/components/ThemeSetter";

export const metadata: Metadata = { title: "Einladen per QR-Code" };

/** Großer Einladungs-QR-Code – gedacht für Fernseher, Beamer oder Laptop auf dem Tisch. */
export default async function InviteQrPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const account = await requireAccount(`/gruppen/${id}/qr`);
  const access = await organizerAccess(id, account.id);
  if (!access) notFound();
  const { group } = access;
  const url = `${await appOrigin()}/beitreten/${group.joinCode}`;
  const qr = group.joinOpen ? await qrDataUrl(url) : null;

  return (
    <div
      className="safe-area-p-6 fixed inset-0 z-50 flex flex-col items-center justify-center gap-[3vh] overflow-auto text-center text-on-dark"
      style={{
        background:
          "radial-gradient(1200px 600px at 80% -10%, var(--bg-glow), transparent 60%), linear-gradient(180deg, var(--bg-1), var(--bg-2))",
      }}
    >
      <ThemeSetter theme={group.theme} />
      <Link
        href={`/gruppen/${id}`}
        className="btn btn-ghost-dark btn-sm absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] opacity-60 hover:opacity-100"
        aria-label="Schließen"
      >
        ✕ Schließen
      </Link>
      <div>
        <p className="font-display text-[clamp(1.5rem,4vh,3rem)] font-bold text-accent">Wir wichteln! 🎄</p>
        <h1 className="font-display text-[clamp(2rem,7vh,5rem)] leading-tight font-bold">{group.name}</h1>
      </div>
      {qr ? (
        <>
          <div className="rounded-[2rem] bg-white p-[2vh] shadow-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR-Code zum Eintragen" className="block h-[min(55vh,80vw)] w-[min(55vh,80vw)]" />
          </div>
          <p className="font-display text-[clamp(1.25rem,3.5vh,2.5rem)] font-bold">📱 Handy-Kamera draufhalten und eintragen</p>
          <p className="max-w-full break-all font-mono text-[clamp(0.8rem,1.8vh,1.25rem)] opacity-70">{url}</p>
        </>
      ) : (
        <p className="card max-w-md text-lg">
          Selbst eintragen ist gerade ausgeschaltet. Du kannst es unter <b>Einstellungen</b> wieder einschalten.
        </p>
      )}
    </div>
  );
}
