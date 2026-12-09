import type { BringCategory, RevealStyle, RoundModules, RoundRules } from "./db/schema";

export const APP_NAME = "Wichtelwerk";

export const DEFAULT_RULES: RoundRules = {
  households: true,
  noRepeatYears: 1,
  noMutual: false,
  bigCircle: false,
  giftsPerPerson: 1,
};

export const DEFAULT_MODULES: RoundModules = {
  wishlist: true,
  questions: true,
  hints: true,
  giftStatus: true,
  countdown: true,
  reminders: true,
  guessing: true,
  thanksWall: true,
  wrapped: true,
  bring: true,
};

export const MODULE_INFO: Record<keyof RoundModules, { label: string; emoji: string; text: string }> = {
  wishlist: { label: "Wunschliste", emoji: "🎁", text: "Wünsche, No-Gos, Größen und Hobbys für den Schenker." },
  questions: { label: "Anonyme Fragen", emoji: "💬", text: "Der Schenker fragt anonym nach – der Beschenkte antwortet." },
  hints: { label: "Anonyme Hinweise", emoji: "🔍", text: "Der Wichtel streut Rätsel-Tipps über sich selbst." },
  giftStatus: { label: "Geschenk-Status", emoji: "✅", text: "„Besorgt“ abhaken – der Organisator sieht nur den Fortschritt." },
  countdown: { label: "Countdown", emoji: "⏳", text: "Adventskalender-Countdown bis zur Bescherung." },
  reminders: { label: "Erinnerungen", emoji: "🔔", text: "Push-Nachrichten und fertige WhatsApp-Texte." },
  guessing: { label: "Rate-Spiel", emoji: "🕵️", text: "Jeder tippt, wer sein Wichtel war – mit großer Auflösung." },
  thanksWall: { label: "Danke-Wand", emoji: "📸", text: "Fotos und Danke-Nachrichten nach der Bescherung." },
  wrapped: { label: "Wichtel-Wrapped", emoji: "📊", text: "Jahresrückblick mit Statistiken über alle Runden." },
  bring: { label: "Wer bringt was mit?", emoji: "🥗", text: "Gemeinsame Liste fürs Fest: Essen, Getränke, Spiele." },
};

export const BRING_CATEGORIES: { id: BringCategory; label: string; emoji: string }[] = [
  { id: "essen", label: "Essen", emoji: "🍲" },
  { id: "trinken", label: "Getränke", emoji: "🥤" },
  { id: "spiele", label: "Spiele & Musik", emoji: "🎲" },
  { id: "deko", label: "Deko", emoji: "✨" },
  { id: "sonstiges", label: "Sonstiges", emoji: "📦" },
];

export function bringCategory(v: unknown): BringCategory {
  return BRING_CATEGORIES.find((c) => c.id === v)?.id ?? "sonstiges";
}

export const REVEAL_STYLES: { id: RevealStyle; label: string; emoji: string; text: string }[] = [
  { id: "geschenk", label: "Geschenk auspacken", emoji: "🎁", text: "Schleife ziehen, Deckel fliegt, Name erscheint." },
  { id: "rubbellos", label: "Rubbellos", emoji: "🪙", text: "Mit dem Finger freirubbeln." },
  { id: "schneekugel", label: "Schneekugel", emoji: "🔮", text: "Handy schütteln (oder tippen), bis der Schnee sich legt." },
  { id: "slot", label: "Glücks-Automat", emoji: "🎰", text: "Die Walzen drehen sich – wer bleibt stehen?" },
];

export const VARIANTS: { id: string; label: string; text: string }[] = [
  { id: "klassisch", label: "Klassisch", text: "Ein schönes Geschenk im Budget." },
  { id: "schrott", label: "Schrottwichteln", text: "Je absurder, desto besser – Hauptsache, es kommt aus dem Keller." },
  { id: "selbstgemacht", label: "Selbstgemacht", text: "Nur Selbstgebasteltes, -gebackenes oder -gestricktes." },
  { id: "thema", label: "Themenwichteln", text: "Alle Geschenke passen zu einem Thema." },
];

export const THEMES: { id: string; label: string; emoji: string }[] = [
  { id: "weihnachten", label: "Weihnachten", emoji: "🎄" },
  { id: "winter", label: "Winterwunderland", emoji: "❄️" },
  { id: "nordlicht", label: "Nordlicht", emoji: "🌌" },
  { id: "geburtstag", label: "Party", emoji: "🎉" },
];

export const AVATARS = [
  "🎅",
  "🤶",
  "🧝",
  "🦌",
  "⛄",
  "🐧",
  "🐻‍❄️",
  "🦊",
  "🐱",
  "🐶",
  "🐰",
  "🦉",
  "🍪",
  "🧁",
  "🎄",
  "⭐",
  "🌟",
  "❄️",
  "🔔",
  "🕯️",
  "🧦",
  "🎁",
  "🍫",
  "☕",
  "🦄",
  "🐼",
  "🐨",
  "🐸",
  "🐙",
  "🦖",
  "🚀",
  "🎸",
];

export const REACTIONS = ["❤️", "😂", "🤩", "🙏", "🎉"];

export function budgetText(min: number | null, max: number | null): string {
  if (min && max && min !== max) return `${min}–${max} €`;
  if (max) return `bis ${max} €`;
  if (min) return `ab ${min} €`;
  return "";
}

/** Erster Avatar, den in der Gruppe noch niemand hat – damit nicht alle gleich aussehen. */
export function freeAvatar(used: (string | null | undefined)[]): string {
  const taken = new Set(used);
  const free = AVATARS.filter((a) => !taken.has(a));
  return free.length ? free[0] : AVATARS[used.length % AVATARS.length];
}
