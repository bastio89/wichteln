import { and, desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { groups, members, passkeys } from "@/lib/db/schema";
import { memberToken } from "@/lib/wichtel";
import { organizedGroups } from "@/lib/orga";
import { formatDate } from "@/lib/time";
import { ActionForm, Field, SubmitButton } from "@/components/ui/forms";
import { changePasswordAction, deletePasskeyAction, logoutAction, updateProfileAction } from "./actions";
import { AddPasskeyButton } from "./PasskeyButtons";
import { NewCodesButton } from "./NewCodesButton";

export const metadata: Metadata = { title: "Mein Konto" };

export default async function KontoPage({ searchParams }: { searchParams: Promise<{ wiederhergestellt?: string }> }) {
  const account = await requireAccount("/konto");
  const { wiederhergestellt } = await searchParams;

  const [owned, memberships, keys] = await Promise.all([
    organizedGroups(account.id),
    db
      .select({ member: members, group: groups })
      .from(members)
      .innerJoin(groups, eq(groups.id, members.groupId))
      .where(and(eq(members.accountId, account.id), isNull(members.removedAt)))
      .orderBy(desc(members.createdAt)),
    db.select().from(passkeys).where(eq(passkeys.accountId, account.id)).orderBy(desc(passkeys.createdAt)),
  ]);

  return (
    <div className="mt-4 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-on-dark/70">Hallo,</p>
          <h1 className="font-display text-4xl font-bold">{account.displayName} 👋</h1>
        </div>
        <form action={logoutAction}>
          <button className="btn btn-ghost-dark btn-sm">Abmelden</button>
        </form>
      </div>

      {wiederhergestellt && (
        <div className="card border-2 border-accent">
          <p className="font-bold">Du hast dich mit einem Wiederherstellungscode angemeldet.</p>
          <p className="text-sm text-ink-soft">Setz am besten gleich unten ein neues Passwort und erstelle neue Codes.</p>
        </div>
      )}

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">🎄 Meine Wichtelgruppen</h2>
          <Link href="/gruppen/neu" className="btn btn-primary btn-sm">
            + Neue Gruppe
          </Link>
        </div>
        {owned.length === 0 && (
          <p className="text-ink-soft">Du organisierst noch keine Gruppe. Leg los – es dauert nur eine Minute!</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {owned.map((g) => (
            <Link
              key={g.id}
              href={`/gruppen/${g.id}`}
              className="rounded-2xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="font-display text-xl font-bold">{g.name}</div>
              <div className="text-sm text-ink-soft">
                {g.role === "owner" ? "Gegründet von dir" : "👑 Du organisierst mit"} · seit {formatDate(g.createdAt)}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {memberships.length > 0 && (
        <section className="card space-y-3">
          <h2 className="font-display text-2xl font-bold">🎁 Hier wichtelst du mit</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {memberships.map(({ member, group }) => (
              <Link
                key={member.id}
                href={`/m/${memberToken(member)}`}
                className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="text-3xl">{member.avatar}</span>
                <span>
                  <span className="block font-display text-xl font-bold">{group.name}</span>
                  <span className="text-sm text-ink-soft">als {member.name}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="card space-y-4">
        <h2 className="font-display text-2xl font-bold">🔐 Anmeldung & Sicherheit</h2>
        <div>
          <h3 className="mb-1 font-bold">Passkeys</h3>
          <p className="mb-3 text-sm text-ink-soft">
            Anmelden per Fingerabdruck, Gesicht oder Geräte-PIN – sicherer und bequemer als ein Passwort.
          </p>
          {keys.length > 0 && (
            <ul className="mb-3 space-y-2">
              {keys.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2">
                  <span>
                    🔑 {k.deviceName ?? "Passkey"} <span className="text-sm text-ink-soft">· seit {formatDate(k.createdAt)}</span>
                  </span>
                  <form action={deletePasskeyAction}>
                    <input type="hidden" name="id" value={k.id} />
                    <button className="btn btn-ghost btn-sm">Entfernen</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <AddPasskeyButton />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <ActionForm action={updateProfileAction} className="space-y-3">
            <Field label="Anzeigename">
              <input name="displayName" defaultValue={account.displayName} className="input" maxLength={40} />
            </Field>
            <SubmitButton className="btn-ghost">Speichern</SubmitButton>
          </ActionForm>
          <ActionForm action={changePasswordAction} className="space-y-3" resetOnSuccess>
            <Field label="Neues Passwort">
              <input name="password" type="password" minLength={8} required className="input" autoComplete="new-password" />
            </Field>
            <SubmitButton className="btn-ghost">Passwort ändern</SubmitButton>
          </ActionForm>
        </div>
        <div>
          <h3 className="mb-1 font-bold">Wiederherstellungscodes</h3>
          <p className="mb-3 text-sm text-ink-soft">Neue Codes erstellen – die alten werden dabei ungültig.</p>
          <NewCodesButton />
        </div>
        <p className="text-sm text-ink-soft">
          Benutzername: <b>{account.username}</b>
        </p>
      </section>
    </div>
  );
}
