import { AndroidSteps, IosSteps } from "./steps";

/** Feste Anleitung für beide Plattformen – z. B. auf der Startseite oder zum Nachschlagen. */
export function InstallGuide() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-2xl bg-white p-4">
        <h3 className="mb-3 font-display text-lg font-bold">📱 iPhone &amp; iPad</h3>
        <IosSteps />
      </div>
      <div className="rounded-2xl bg-white p-4">
        <h3 className="mb-3 font-display text-lg font-bold">🤖 Android</h3>
        <AndroidSteps />
      </div>
    </div>
  );
}
