import { and, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { freeAvatar } from "@/lib/constants";
import { groups, members } from "@/lib/db/schema";
import { currentRound, roundParticipantIds } from "@/lib/wichtel";
import { ActionForm, Field, SubmitButton } from "@/components/ui/forms";
import { AvatarPicker } from "@/components/ui/AvatarPicker";
import { ThemeSetter } from "@/components/ThemeSetter";
import { joinAction } from "./actions";
import { AlreadyJoined } from "./AlreadyJoined";

export const metadata: Metadata = { title: "Mitwichteln", referrer: "no-referrer" };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [group] = await db.select().from(groups).where(eq(groups.joinCode, code)).limit(1);
  if (!group) {
    return (
      <div className="mx-auto mt-10 max-w-md card text-center">
        <div className="text-6xl">🤷</div>
        <h1 className="font-display text-3xl font-bold">Gruppe nicht gefunden</h1>
        <p className="text-ink-soft">Der Einladungslink ist nicht (mehr) gültig. Frag am besten nochmal nach.</p>
      </div>
    );
  }
  const round = await currentRound(group.id);
  const open = group.joinOpen && round?.status === "planung";
  const ids = round ? await roundParticipantIds(round.id) : [];
  const people = await db
    .select({ id: members.id, name: members.name, avatar: members.avatar, household: members.household })
    .from(members)
    .where(and(eq(members.groupId, group.id), isNull(members.removedAt)));
  const inRound = people.filter((p) => ids.includes(p.id));
  const households = [...new Set(people.map((p) => p.household).filter(Boolean))] as string[];

  return (
    <div className="mx-auto mt-4 max-w-lg space-y-5">
      <ThemeSetter theme={group.theme} />
      <div className="text-center">
        <div className="text-6xl animate-wobble">🎁</div>
        <p className="mt-2 text-sm font-bold uppercase tracking-wider text-accent">Du bist eingeladen</p>
        <h1 className="font-display text-4xl font-bold">{group.name}</h1>
        {inRound.length > 0 && (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {inRound.map((p) => (
              <span key={p.id} className="chip">
                {p.avatar} {p.name}
              </span>
            ))}
          </div>
        )}
      </div>
      <AlreadyJoined group={group.name} />
      {open ? (
        <ActionForm action={joinAction.bind(null, code)} className="card space-y-4">
          <Field label="Wie heißt du?" hint="So sehen dich die anderen in der Gruppe.">
            <input name="name" required maxLength={40} className="input" autoComplete="given-name" placeholder="Dein Name" />
          </Field>
          <Field label="Haushalt (optional)" hint="Wer im selben Haushalt lebt, zieht sich nicht – falls die Regel aktiv ist.">
            <input name="household" maxLength={40} className="input" list="hh" placeholder="z. B. Müller" />
            <datalist id="hh">
              {households.map((h) => (
                <option key={h} value={h} />
              ))}
            </datalist>
          </Field>
          <div>
            <span className="label">Such dir einen Avatar aus</span>
            <AvatarPicker name="avatar" defaultValue={freeAvatar(people.map((p) => p.avatar))} />
          </div>
          <SubmitButton className="btn-primary btn-lg w-full">Ich bin dabei! 🎉</SubmitButton>
          <p className="text-center text-xs text-ink-soft">
            Kein Konto, keine E-Mail nötig. Du bekommst sofort deinen persönlichen Link.
          </p>
        </ActionForm>
      ) : (
        <div className="card text-center">
          <p className="font-bold">Die Anmeldung ist gerade geschlossen.</p>
          <p className="text-ink-soft">Entweder wurde schon ausgelost, oder der Organisator hat das Eintragen pausiert.</p>
        </div>
      )}
      <p className="text-center text-sm text-on-dark/80">
        Schon dabei – auf einem anderen Gerät eingetragen oder vom Organisator angelegt?{" "}
        <Link href="/code" className="font-bold underline">
          Hier mit Code oder Link weitermachen
        </Link>
      </p>
    </div>
  );
}
