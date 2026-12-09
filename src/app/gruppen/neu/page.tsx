import type { Metadata } from "next";
import { requireAccount } from "@/lib/auth";
import { currentYear } from "@/lib/time";
import { THEMES } from "@/lib/constants";
import { ActionForm, Field, SubmitButton } from "@/components/ui/forms";
import { AvatarPicker } from "@/components/ui/AvatarPicker";
import { createGroupAction } from "../actions";

export const metadata: Metadata = { title: "Neue Wichtelgruppe" };

export default async function NewGroupPage() {
  const account = await requireAccount("/gruppen/neu");
  const year = currentYear();
  return (
    <div className="mx-auto mt-6 max-w-xl">
      <div className="mb-5 text-center">
        <div className="mb-2 text-6xl animate-float">🎄</div>
        <h1 className="font-display text-4xl font-bold">Neue Wichtelgruppe</h1>
        <p className="text-on-dark/80">In einer Minute startklar. Alles Weitere stellst du danach ein.</p>
      </div>
      <ActionForm action={createGroupAction} className="card space-y-5">
        <Field label="Name der Gruppe" hint="z. B. „Familie Müller“ oder „Mädelsabend“">
          <input name="name" required maxLength={60} className="input" placeholder="Familienwichteln" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jahr der ersten Runde">
            <input name="year" type="number" defaultValue={year} min={2000} max={2100} className="input" />
          </Field>
          <Field label="Look">
            <select name="theme" className="input" defaultValue="weihnachten">
              {THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.emoji} {t.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="space-y-3 rounded-2xl bg-white/70 p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span>
              <span className="block font-bold">Ich wichtle selbst mit</span>
              <span className="text-sm text-ink-soft">Keine Sorge: Auch als Organisator siehst du nicht, wer wen zieht.</span>
            </span>
            <input type="checkbox" name="play" defaultChecked className="toggle" />
          </label>
          <Field label="Dein Name in der Gruppe">
            <input name="myName" defaultValue={account.displayName} maxLength={40} className="input" />
          </Field>
          <div>
            <span className="label">Dein Avatar</span>
            <AvatarPicker name="avatar" />
          </div>
        </div>
        <SubmitButton className="btn-primary btn-lg w-full">Gruppe gründen 🎁</SubmitButton>
      </ActionForm>
    </div>
  );
}
