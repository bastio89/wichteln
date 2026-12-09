"use client";

import { UserPlus } from "lucide-react";
import { useActionState } from "react";
import { CopyButton, ShareButtons } from "@/components/ui/Share";
import { createAdminInviteAction, type InviteState } from "./actions";

/** Einladungslink für Mit-Organisatoren erzeugen und gleich teilen. */
export function InviteAdmin({ groupId, groupName }: { groupId: string; groupName: string }) {
  const [state, action, pending] = useActionState<InviteState>(() => createAdminInviteAction(groupId), null);
  return (
    <div className="space-y-3 rounded-2xl bg-paper-2 p-4">
      <p className="text-sm">
        Schick den Link an die Person, die mitorganisieren soll. Sie braucht ein Wichtelwerk-Konto (kann sie beim Öffnen anlegen).
        Der Link gilt 7 Tage und nur einmal.
      </p>
      {state?.link ? (
        <div className="space-y-2">
          <p className="break-all rounded-xl bg-white px-3 py-2 font-mono text-xs">{state.link}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={state.link} label="Link kopieren" />
            <ShareButtons compact text={`Hilfst du mir, „${groupName}“ im Wichtelwerk zu organisieren? 🎅`} url={state.link} />
          </div>
        </div>
      ) : (
        <form action={action}>
          <button type="submit" className="btn btn-secondary btn-sm" disabled={pending}>
            <UserPlus size={16} /> {pending ? "Einen Moment …" : "Mit-Organisator einladen"}
          </button>
        </form>
      )}
      {state?.error && <p className="text-sm font-semibold text-red-700">{state.error}</p>}
    </div>
  );
}
