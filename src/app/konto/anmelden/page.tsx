import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Field, SubmitButton } from "@/components/ui/forms";
import { loginAction, recoveryLoginAction } from "../actions";
import { PasskeyLoginButton } from "../PasskeyButtons";

export const metadata: Metadata = { title: "Anmelden" };

export default async function Page({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  const { weiter } = await searchParams;
  const next = weiter?.startsWith("/") && !weiter.startsWith("//") ? weiter : "/konto";
  return (
    <div className="mx-auto mt-6 max-w-md space-y-5">
      <div className="card space-y-4">
        <h1 className="font-display text-3xl font-bold">Anmelden</h1>
        <PasskeyLoginButton next={next} />
        <div className="flex items-center gap-3 text-sm text-ink-soft">
          <span className="h-px flex-1 bg-ink/10" /> oder mit Passwort <span className="h-px flex-1 bg-ink/10" />
        </div>
        <ActionForm action={loginAction} className="space-y-4">
          <input type="hidden" name="weiter" value={next} />
          <Field label="Benutzername">
            <input name="username" required className="input" autoComplete="username webauthn" autoCapitalize="none" />
          </Field>
          <Field label="Passwort">
            <input name="password" type="password" required className="input" autoComplete="current-password" />
          </Field>
          <SubmitButton className="btn-primary w-full">Anmelden</SubmitButton>
        </ActionForm>
        <p className="text-center text-sm text-ink-soft">
          Noch kein Konto?{" "}
          <Link className="font-bold text-secondary-dark underline" href={`/konto/registrieren?weiter=${encodeURIComponent(next)}`}>
            Jetzt anlegen
          </Link>
        </p>
      </div>

      <details className="card">
        <summary className="cursor-pointer font-bold">Passwort vergessen?</summary>
        <p className="mt-2 text-sm text-ink-soft">
          Nutze einen deiner Wiederherstellungscodes, die du beim Anlegen des Kontos bekommen hast. Danach kannst du ein neues Passwort setzen.
        </p>
        <ActionForm action={recoveryLoginAction} className="mt-3 space-y-3">
          <Field label="Benutzername">
            <input name="username" required className="input" autoCapitalize="none" />
          </Field>
          <Field label="Wiederherstellungscode">
            <input name="code" required className="input font-mono" placeholder="abcd-efgh" autoCapitalize="none" />
          </Field>
          <SubmitButton className="btn-secondary w-full">Mit Code anmelden</SubmitButton>
        </ActionForm>
      </details>
    </div>
  );
}
