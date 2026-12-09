"use client";
import { useState, useTransition } from "react";
import { regenerateCodesAction } from "./actions";
import { RecoveryCodes } from "./RecoveryCodes";

export function NewCodesButton() {
  const [codes, setCodes] = useState<string[] | null>(null);
  const [pending, start] = useTransition();
  if (codes) return <RecoveryCodes codes={codes} />;
  return (
    <button
      type="button"
      className="btn btn-ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          if (!confirm("Neue Codes erstellen? Die bisherigen Codes funktionieren dann nicht mehr.")) return;
          const res = await regenerateCodesAction();
          if (res?.codes) setCodes(res.codes);
        })
      }
    >
      {pending ? "Einen Moment …" : "Neue Codes erstellen"}
    </button>
  );
}
