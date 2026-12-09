"use client";
import { ActionForm, SubmitButton } from "@/components/ui/forms";
import { resumeAction } from "@/app/code/actions";

/** Eingabe für Geräte-Code oder eingefügten Wichtel-Link – auch in der installierten App ohne Adressleiste. */
export function ResumeForm({ autoFocus }: { autoFocus?: boolean }) {
  return (
    <ActionForm action={resumeAction}>
      <div className="flex flex-wrap gap-2">
        <input
          name="code"
          required
          maxLength={500}
          autoFocus={autoFocus}
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Geräte-Code oder Wichtel-Link"
          placeholder="z. B. K7M-4QX"
          className="input min-w-[10rem] flex-1 font-mono text-lg tracking-wider placeholder:tracking-normal"
        />
        <SubmitButton className="btn-primary">Weiter →</SubmitButton>
      </div>
    </ActionForm>
  );
}
