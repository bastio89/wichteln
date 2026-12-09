"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Field, SubmitButton, useKeepOnError } from "@/components/ui/forms";
import { registerAction, type AuthState } from "../actions";
import { AddPasskeyButton } from "../PasskeyButtons";
import { RecoveryCodes } from "../RecoveryCodes";

export function RegisterForm({ next }: { next: string }) {
  const [state, action] = useActionState<AuthState, FormData>(registerAction, null);
  const { ref: formRef, onSubmit: keepValues } = useKeepOnError(state);

  if (state?.codes) {
    return (
      <div className="space-y-5">
        <h1 className="font-display text-3xl font-bold">Willkommen im Wichtelwerk! 🎉</h1>
        <RecoveryCodes codes={state.codes} />
        <div className="rounded-2xl bg-white/70 p-4">
          <p className="font-bold">Noch bequemer: Passkey</p>
          <p className="mb-3 text-sm text-ink-soft">Melde dich künftig einfach per Fingerabdruck oder Face ID an – ganz ohne Passwort.</p>
          <AddPasskeyButton />
        </div>
        <Link href={next} className="btn btn-primary w-full">
          Weiter →
        </Link>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={keepValues} action={action} className="space-y-4">
      <h1 className="font-display text-3xl font-bold">Konto anlegen</h1>
      <p className="text-ink-soft">Ein Konto brauchst du, um Wichtelgruppen zu organisieren – oder um deine Gruppen und Wunschlisten an einem Ort zu haben.</p>
      <Field label="Dein Name" hint="So sehen dich die anderen.">
        <input name="displayName" required maxLength={40} className="input" autoComplete="name" placeholder="z. B. Sebastian" />
      </Field>
      <Field label="Benutzername" hint="Zum Anmelden. Kleinbuchstaben, Zahlen, Punkt oder Minus.">
        <input name="username" required minLength={3} maxLength={30} className="input" autoComplete="username" autoCapitalize="none" placeholder="z. B. basti" />
      </Field>
      <Field label="Passwort" hint="Mindestens 8 Zeichen. Danach kannst du auch einen Passkey hinzufügen.">
        <input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
      </Field>
      {state?.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{state.error}</p>}
      <SubmitButton className="btn-primary w-full">Konto anlegen</SubmitButton>
      <p className="text-center text-sm text-ink-soft">
        Schon dabei?{" "}
        <Link className="font-bold text-secondary-dark underline" href={`/konto/anmelden?weiter=${encodeURIComponent(next)}`}>
          Anmelden
        </Link>
      </p>
    </form>
  );
}
