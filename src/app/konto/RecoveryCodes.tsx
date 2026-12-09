"use client";
import { CopyButton } from "@/components/ui/Share";

export function RecoveryCodes({ codes }: { codes: string[] }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-accent-dark bg-paper-2 p-4">
      <p className="font-bold">🔑 Deine Wiederherstellungscodes</p>
      <p className="mb-3 text-sm text-ink-soft">
        Wichtelwerk verschickt keine E-Mails. Falls du dein Passwort vergisst, kommst du nur mit einem dieser Codes
        wieder rein. Jeder Code funktioniert einmal. Mach am besten einen Screenshot oder speichere sie im Passwort-Manager.
      </p>
      <ul className="mb-3 grid grid-cols-2 gap-2 font-mono text-lg">
        {codes.map((c) => (
          <li key={c} className="rounded-lg bg-white px-3 py-1 text-center">
            {c}
          </li>
        ))}
      </ul>
      <CopyButton text={codes.join("\n")} label="Alle Codes kopieren" />
    </div>
  );
}
