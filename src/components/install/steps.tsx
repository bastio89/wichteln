import { Download, EllipsisVertical, Share, SquarePlus } from "lucide-react";
import type { ReactNode } from "react";

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary font-display text-sm font-bold text-white">
        {n}
      </span>
      <span className="pt-0.5 text-sm leading-relaxed">{children}</span>
    </li>
  );
}

/** Knopf-Beschriftung so, wie sie auf dem Handy aussieht: Symbol + Wort. */
function Key({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-paper-2 px-1.5 py-0.5 align-middle font-semibold">
      {icon}
      {children}
    </span>
  );
}

/** Anleitung „Zum Home-Bildschirm“ für iPhone und iPad (Safari, ab iOS 16.4 auch Chrome & Co.). */
export function IosSteps() {
  return (
    <ol className="space-y-2.5">
      <Step n={1}>
        Tippe auf <Key icon={<Share size={15} aria-hidden />}>Teilen</Key>. In Safari ist das Symbol unten in der Leiste – je nach
        Ansicht erst nach einem Tipp auf <Key>⋯</Key>. In Chrome sitzt es oben rechts.
      </Step>
      <Step n={2}>
        Wähle <Key icon={<SquarePlus size={15} aria-hidden />}>Zum Home-Bildschirm</Key>. Nicht zu sehen? In der Liste etwas nach
        unten scrollen.
      </Step>
      <Step n={3}>
        Tippe oben rechts auf <Key>Hinzufügen</Key>. Wird „Als Web-App öffnen“ angeboten, lass es eingeschaltet.
      </Step>
    </ol>
  );
}

/** Anleitung für Android (Chrome, Samsung Internet, Firefox). */
export function AndroidSteps() {
  return (
    <ol className="space-y-2.5">
      <Step n={1}>
        Tippe im Browser oben rechts auf <Key icon={<EllipsisVertical size={15} aria-hidden />}>Menü</Key>.
      </Step>
      <Step n={2}>
        Wähle <Key icon={<Download size={15} aria-hidden />}>App installieren</Key> oder „Zum Startbildschirm hinzufügen“.
      </Step>
      <Step n={3}>Bestätigen – fertig.</Step>
    </ol>
  );
}
