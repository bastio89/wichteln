import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccount } from "@/lib/auth";
import { findAdminInvite, organizerAccess } from "@/lib/orga";
import { ThemeSetter } from "@/components/ThemeSetter";
import { acceptAdminInviteAction } from "./actions";

export const metadata: Metadata = { title: "Mitorganisieren", referrer: "no-referrer", robots: { index: false } };

export default async function OrgaInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await findAdminInvite(token);
  const account = await getAccount();

  if (!found) {
    return (
      <div className="card mx-auto mt-10 max-w-md text-center">
        <div className="text-6xl">⌛</div>
        <h1 className="font-display text-3xl font-bold">Einladung nicht (mehr) gültig</h1>
        <p className="mt-2 text-ink-soft">
          Der Link ist abgelaufen oder wurde schon benutzt. Bitte frag nach einem neuen Einladungslink.
        </p>
        <Link href="/konto" className="btn btn-ghost mt-4">
          Zu meinem Konto
        </Link>
      </div>
    );
  }

  const { group } = found;
  if (account && (await organizerAccess(group.id, account.id))) redirect(`/gruppen/${group.id}`);
  const here = `/orga/${token}`;

  return (
    <div className="card mx-auto mt-8 max-w-md space-y-4 text-center">
      <ThemeSetter theme={group.theme} />
      <div className="text-6xl">👑</div>
      <h1 className="font-display text-3xl font-bold">Mitorganisieren?</h1>
      <p>
        Du wurdest eingeladen, <b>„{group.name}“</b> im Wichtelwerk mitzuorganisieren. Du kannst dann Leute hinzufügen, Regeln
        einstellen und auslosen – wer wen beschenkt, bleibt aber auch für dich geheim.
      </p>
      {account ? (
        <form action={acceptAdminInviteAction.bind(null, token)} className="space-y-2">
          <button className="btn btn-primary btn-lg w-full">Ja, ich helfe mit! 🎄</button>
          <p className="text-sm text-ink-soft">
            Angemeldet als <b>{account.displayName}</b> (@{account.username})
          </p>
        </form>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-ink-soft">
            Dafür brauchst du ein Wichtelwerk-Konto – ohne E-Mail, in einer Minute angelegt.
          </p>
          <Link href={`/konto/registrieren?weiter=${encodeURIComponent(here)}`} className="btn btn-primary w-full">
            Konto anlegen
          </Link>
          <Link href={`/konto/anmelden?weiter=${encodeURIComponent(here)}`} className="btn btn-ghost w-full">
            Ich habe schon ein Konto
          </Link>
        </div>
      )}
    </div>
  );
}
