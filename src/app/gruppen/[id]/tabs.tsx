import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/lib/db";
import { assignments, type Group, type Member, type Round, type RoundModules, type RoundRules } from "@/lib/db/schema";
import { DEFAULT_MODULES, MODULE_INFO, REVEAL_STYLES, THEMES, VARIANTS, budgetText, freeAvatar } from "@/lib/constants";
import { dateToBerlinLocal, formatDateTime, formatShort } from "@/lib/time";
import { guessScores } from "@/lib/live";
import { ActionForm, Field, SubmitButton, ToggleRow } from "@/components/ui/forms";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { CopyButton, ShareButtons } from "@/components/ui/Share";
import { AvatarPicker } from "@/components/ui/AvatarPicker";
import {
  addExclusionAction,
  addMemberAction,
  breakSealAction,
  deleteGroupAction,
  deleteHistoryAction,
  drawAction,
  importHistoryAction,
  newRoundAction,
  redrawAction,
  removeExclusionAction,
  removeMemberAction,
  resolveAction,
  rotateLinkAction,
  saveRulesAction,
  saveSettingsAction,
  startLiveAction,
  toggleParticipationAction,
  updateGroupAction,
  updateMemberAction,
} from "./actions";

export type AdminCtx = {
  group: Group;
  round: Round;
  rules: RoundRules;
  modules: RoundModules;
  members: Member[];
  participantIds: Set<string>;
  exclusions: { giverId: string; receiverId: string }[];
  assignments: { giverId: string; revealedAt: Date | null; giftStatus: string }[];
  wishCounts: Map<string, number>;
  events: { id: string; text: string; createdAt: Date }[];
  history: Round[];
  liveUrl: string | null;
  liveKind: string | null;
  origin: string;
  joinUrl: string;
  memberLinks: Map<string, string>;
  check: { ok: true; count: number } | { ok: false; message: string } | null;
  guessedCount: number;
  myMember: Member | null;
};

const STEPS = [
  { id: "einladen", label: "Einladen" },
  { id: "planung", label: "Einstellen" },
  { id: "gezogen", label: "Ausgelost" },
  { id: "aufgeloest", label: "Aufgelöst" },
  { id: "archiviert", label: "Archiv" },
];

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function nameOf(ctx: AdminCtx, id: string) {
  const m = ctx.members.find((x) => x.id === id);
  return m ? `${m.avatar} ${m.name}` : "?";
}

// ================================================================== Übersicht
export function OverviewTab({ ctx }: { ctx: AdminCtx }) {
  const { round, group } = ctx;
  const participants = ctx.members.filter((m) => ctx.participantIds.has(m.id));
  const statusIndex = Math.max(1, STEPS.findIndex((s) => s.id === round.status));
  const opened = ctx.assignments.filter((a) => a.revealedAt).length;
  const bought = ctx.assignments.filter((a) => a.giftStatus !== "offen").length;
  const withWishes = participants.filter((m) => (ctx.wishCounts.get(m.id) ?? 0) > 0).length;
  const seen = participants.filter((m) => m.lastSeenAt || m.claimedAt).length;
  const total = ctx.assignments.length;

  const next =
    round.status === "planung"
      ? participants.length < 3
        ? { text: "Lade mindestens drei Leute ein.", tab: "teilnehmer" }
        : { text: "Prüfe Regeln und Einstellungen – dann wird ausgelost!", tab: "auslosung" }
      : round.status === "gezogen"
        ? { text: "Vorfreude! Wenn die Bescherung da ist, startet die große Auflösung.", tab: "bescherung" }
        : round.status === "aufgeloest"
          ? { text: "Fertig! Schaut euch die Danke-Wand an und startet nächstes Jahr eine neue Runde.", tab: "verlauf" }
          : { text: "Diese Runde ist archiviert.", tab: "verlauf" };

  return (
    <div className="space-y-5">
      <section className="card">
        <ol className="flex items-center gap-1 overflow-x-auto">
          {STEPS.map((s, i) => (
            <li key={s.id} className="flex items-center gap-1">
              <span
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap ${
                  i < statusIndex ? "bg-secondary text-white" : i === statusIndex ? "bg-accent text-ink" : "bg-ink/5 text-ink-soft"
                }`}
              >
                {i < statusIndex ? "✓" : i + 1} {s.label}
              </span>
              {i < STEPS.length - 1 && <span className="text-ink/20">—</span>}
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper-2 p-4">
          <p className="font-semibold">👉 {next.text}</p>
          <Link href={`?tab=${next.tab}`} className="btn btn-primary btn-sm">
            Los geht&apos;s
          </Link>
        </div>
      </section>

      {ctx.liveUrl && (
        <section className="card border-2 border-primary">
          <p className="font-display text-xl font-bold">🎬 Eine Live-Show läuft gerade</p>
          <p className="mb-3 text-sm text-ink-soft">Öffne den Link auf dem Fernseher oder Laptop.</p>
          <div className="flex flex-wrap gap-2">
            <a href={ctx.liveUrl} target="_blank" className="btn btn-primary btn-sm">
              Show öffnen
            </a>
            <CopyButton text={ctx.liveUrl} label="Show-Link kopieren" />
          </div>
        </section>
      )}

      {round.status === "planung" && (
        <Section title="💌 Einladen">
          <p className="text-ink-soft">
            Teile diesen Link in eurer WhatsApp-Gruppe. Jeder trägt sich selbst ein und bekommt sofort seinen eigenen, geheimen Link –
            den kennst nicht mal du.
          </p>
          {group.joinOpen ? (
            <>
              <div className="break-all rounded-xl bg-white px-3 py-2 font-mono text-sm">{ctx.joinUrl}</div>
              <ShareButtons text={`Wir wichteln! 🎄 Trag dich hier für „${group.name}“ ein:`} url={ctx.joinUrl} />
            </>
          ) : (
            <p className="rounded-xl bg-white px-3 py-2 text-sm">Selbst eintragen ist gerade ausgeschaltet (Einstellungen).</p>
          )}
        </Section>
      )}

      <section className="grid gap-3 sm:grid-cols-4">
        <Stat label="Teilnehmer" value={`${participants.length}`} emoji="👥" />
        <Stat label="Waren schon da" value={`${seen}/${participants.length}`} emoji="👀" />
        {ctx.modules.wishlist && <Stat label="Wunschlisten" value={`${withWishes}/${participants.length}`} emoji="🎁" />}
        {round.status !== "planung" && <Stat label="Lose geöffnet" value={`${opened}/${total}`} emoji="✉️" />}
        {round.status !== "planung" && ctx.modules.giftStatus && <Stat label="Geschenke besorgt" value={`${bought}/${total}`} emoji="✅" />}
        {round.status !== "planung" && ctx.modules.guessing && <Stat label="Haben getippt" value={`${ctx.guessedCount}/${participants.length}`} emoji="🕵️" />}
      </section>

      <Section title="🗓️ Eckdaten">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <Info k="Budget" v={budgetText(round.budgetMin, round.budgetMax) || "nicht festgelegt"} />
          <Info k="Bescherung" v={round.eventAt ? formatDateTime(round.eventAt) : "noch offen"} />
          <Info k="Ort" v={round.eventPlace || "noch offen"} />
          <Info k="Variante" v={VARIANTS.find((v) => v.id === round.variant)?.label ?? round.variant} />
          <Info k="Enthüllung" v={round.revealMode === "live" ? "Live-Show" : "Persönlicher Link"} />
          <Info k="Animation" v={REVEAL_STYLES.find((s) => s.id === round.revealStyle)?.label ?? ""} />
        </dl>
        <Link href="?tab=einstellungen" className="btn btn-ghost btn-sm">
          Ändern
        </Link>
      </Section>
    </div>
  );
}

function Stat({ label, value, emoji }: { label: string; value: string; emoji: string }) {
  return (
    <div className="card !p-4 text-center">
      <div className="text-2xl">{emoji}</div>
      <div className="font-display text-3xl font-bold">{value}</div>
      <div className="text-xs font-bold uppercase tracking-wide text-ink-soft">{label}</div>
    </div>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-white px-3 py-2">
      <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">{k}</dt>
      <dd className="font-semibold">{v}</dd>
    </div>
  );
}

// ================================================================== Teilnehmer
export function MembersTab({ ctx }: { ctx: AdminCtx }) {
  const { group, round } = ctx;
  const planning = round.status === "planung";
  const nextAvatar = freeAvatar(ctx.members.map((m) => m.avatar));
  return (
    <div className="space-y-5">
      <Section title="👥 Teilnehmer" aside={<span className="chip">{ctx.participantIds.size} in Runde {round.year}</span>}>
        {!planning && (
          <p className="rounded-xl bg-paper-2 px-3 py-2 text-sm">
            Die Runde ist ausgelost. Neue Leute kommen ab der nächsten Runde dazu – oder du setzt die Auslosung zurück, solange noch
            niemand sein Los geöffnet hat.
          </p>
        )}
        <ul className="space-y-3">
          {ctx.members.map((m) => {
            const link = ctx.memberLinks.get(m.id)!;
            const inRound = ctx.participantIds.has(m.id);
            const guardian = m.guardianMemberId ? ctx.members.find((x) => x.id === m.guardianMemberId) : null;
            return (
              <li key={m.id} className={`rounded-2xl bg-white p-3 shadow-sm ${inRound ? "" : "opacity-60"}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-3xl">{m.avatar}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-lg font-bold">
                      {m.name} {m.id === ctx.myMember?.id && <span className="chip ml-1">Du</span>}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {m.household && <span className="chip">🏠 {m.household}</span>}
                      {guardian && <span className="chip">🧸 betreut von {guardian.name}</span>}
                      <span className="chip">{m.lastSeenAt ? `👀 zuletzt ${formatShort(m.lastSeenAt)}` : "✉️ Link noch nicht geöffnet"}</span>
                      {ctx.modules.wishlist && <span className="chip">🎁 {ctx.wishCounts.get(m.id) ?? 0} Wünsche</span>}
                      {!inRound && <span className="chip">macht diese Runde nicht mit</span>}
                    </div>
                  </div>
                  {planning && (
                    <form action={toggleParticipationAction.bind(null, group.id, m.id)}>
                      <button className="btn btn-ghost btn-sm">{inRound ? "Aussetzen" : "Mitmachen"}</button>
                    </form>
                  )}
                </div>
                <div className="mt-3">
                  <ShareButtons
                    compact
                    text={`Hallo ${m.name}! 🎁 Hier ist dein persönlicher Link für unser Wichteln „${group.name}“. Bitte nicht weitergeben – er gehört nur dir:`}
                    url={link}
                  />
                </div>
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-bold text-secondary-dark">Bearbeiten</summary>
                  <ActionForm action={updateMemberAction.bind(null, group.id, m.id)} className="mt-3 space-y-3">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field label="Name">
                        <input name="name" defaultValue={m.name} className="input" maxLength={40} />
                      </Field>
                      <Field label="Haushalt" hint="Gleicher Haushalt = ziehen sich nicht">
                        <input name="household" defaultValue={m.household ?? ""} className="input" maxLength={40} />
                      </Field>
                      <Field label="Betreut von" hint="z. B. für Kinder ohne Handy">
                        <select name="guardian" defaultValue={m.guardianMemberId ?? ""} className="input">
                          <option value="">– niemand –</option>
                          {ctx.members
                            .filter((x) => x.id !== m.id)
                            .map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.name}
                              </option>
                            ))}
                        </select>
                      </Field>
                    </div>
                    <AvatarPicker name="avatar" defaultValue={m.avatar} />
                    <div className="flex flex-wrap gap-2">
                      <SubmitButton className="btn-secondary btn-sm">Speichern</SubmitButton>
                    </div>
                  </ActionForm>
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-ink/10 pt-3">
                    <form action={rotateLinkAction.bind(null, group.id, m.id)}>
                      <ConfirmSubmit message={`Neuen Link für ${m.name} ausstellen? Der alte Link funktioniert dann nicht mehr. Die Gruppe sieht im Verlauf, dass ein neuer Link ausgestellt wurde.`}>
                        🔗 Neuen Link ausstellen
                      </ConfirmSubmit>
                    </form>
                    {(planning || !ctx.assignments.some((a) => a.giverId === m.id)) && (
                      <form action={removeMemberAction.bind(null, group.id, m.id)}>
                        <ConfirmSubmit message={`${m.name} wirklich aus der Gruppe entfernen?`}>🗑️ Entfernen</ConfirmSubmit>
                      </form>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
        {ctx.members.length === 0 && <p className="text-ink-soft">Noch niemand da. Leg unten Leute an oder teile den Gruppenlink.</p>}
      </Section>

      <Section title="➕ Person hinzufügen">
        <p className="text-sm text-ink-soft">
          Für alle, die sich nicht selbst eintragen wollen oder können (z. B. Oma oder Kinder). Danach schickst du ihnen ihren
          persönlichen Link. Tipp: Damit niemand heimlich schaut, sieht jeder beim Öffnen seines Loses, wann es zum ersten Mal geöffnet wurde.
        </p>
        <ActionForm action={addMemberAction.bind(null, group.id)} className="space-y-3" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Name">
              <input name="name" required className="input" maxLength={40} placeholder="z. B. Oma Hilde" />
            </Field>
            <Field label="Haushalt (optional)">
              <input name="household" className="input" maxLength={40} placeholder="z. B. Müller" list="households" />
            </Field>
            <Field label="Betreut von (optional)">
              <select name="guardian" className="input" defaultValue="">
                <option value="">– niemand –</option>
                {ctx.members.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <datalist id="households">
            {[...new Set(ctx.members.map((m) => m.household).filter(Boolean))].map((h) => (
              <option key={h} value={h!} />
            ))}
          </datalist>
          <AvatarPicker key={nextAvatar} name="avatar" defaultValue={nextAvatar} />
          <SubmitButton className="btn-primary">Hinzufügen</SubmitButton>
        </ActionForm>
      </Section>
    </div>
  );
}

// ================================================================== Regeln
export function RulesTab({ ctx }: { ctx: AdminCtx }) {
  const { group, round, rules } = ctx;
  const locked = round.status !== "planung";
  return (
    <div className="space-y-5">
      <Section title="📜 Regeln für die Auslosung">
        {locked && <p className="rounded-xl bg-paper-2 px-3 py-2 text-sm">Die Runde ist ausgelost – die Regeln sind jetzt fest.</p>}
        <ActionForm action={saveRulesAction.bind(null, group.id)} className="space-y-3">
          <fieldset disabled={locked} className="space-y-3">
            <ToggleRow name="households" emoji="🏠" label="Haushalte & Paare" text="Wer im selben Haushalt lebt, zieht sich nicht gegenseitig." defaultChecked={rules.households} />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/70 p-3">
              <span className="flex gap-3">
                <span className="text-2xl">🔁</span>
                <span>
                  <span className="block font-bold">Nicht wie in den Vorjahren</span>
                  <span className="block text-sm text-ink-soft">Niemand zieht dieselbe Person wie in den letzten … Jahren.</span>
                </span>
              </span>
              <select name="noRepeatYears" defaultValue={String(rules.noRepeatYears)} className="input !w-auto">
                <option value="0">aus</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "Jahr" : "Jahre"}
                  </option>
                ))}
              </select>
            </div>
            <ToggleRow name="noMutual" emoji="🔀" label="Keine Gegenseitigkeit" text="Wenn A B beschenkt, beschenkt B nicht A." defaultChecked={rules.noMutual} />
            <ToggleRow name="bigCircle" emoji="⭕" label="Ein großer Kreis" text="Eine einzige Kette A→B→C→…→A – perfekt für eine Bescherung reihum." defaultChecked={rules.bigCircle} />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/70 p-3">
              <span className="flex gap-3">
                <span className="text-2xl">🎁</span>
                <span>
                  <span className="block font-bold">Geschenke pro Person</span>
                  <span className="block text-sm text-ink-soft">Bei 2 beschenkt jeder zwei Leute und bekommt zwei Geschenke.</span>
                </span>
              </span>
              <select name="giftsPerPerson" defaultValue={String(rules.giftsPerPerson)} className="input !w-auto">
                <option value="1">1</option>
                <option value="2">2</option>
              </select>
            </div>
            <SubmitButton className="btn-primary">Regeln speichern</SubmitButton>
          </fieldset>
        </ActionForm>
      </Section>

      <Section title="🚫 Ausschlüsse">
        <p className="text-sm text-ink-soft">Bestimmte Paare, die sich nicht ziehen sollen – z. B. weil sie sich eh schon beschenken.</p>
        {ctx.exclusions.length > 0 && (
          <ul className="space-y-2">
            {ctx.exclusions.map((e) => (
              <li key={`${e.giverId}>${e.receiverId}`} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2">
                <span>
                  {nameOf(ctx, e.giverId)} <span className="text-ink-soft">zieht nicht</span> {nameOf(ctx, e.receiverId)}
                </span>
                {!locked && (
                  <form action={removeExclusionAction.bind(null, group.id, e.giverId, e.receiverId)}>
                    <button className="btn btn-ghost btn-sm">Entfernen</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        {!locked && (
          <ActionForm action={addExclusionAction.bind(null, group.id)} className="space-y-3">
            <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <Field label="Person">
                <select name="giver" className="input" required>
                  {ctx.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.avatar} {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              <span className="pb-3 text-center font-bold text-ink-soft">zieht nicht</span>
              <Field label="Person">
                <select name="receiver" className="input" required defaultValue={ctx.members[1]?.id}>
                  {ctx.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.avatar} {m.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input type="checkbox" name="both" defaultChecked className="toggle" /> in beide Richtungen
            </label>
            <SubmitButton className="btn-secondary btn-sm">Ausschluss hinzufügen</SubmitButton>
          </ActionForm>
        )}
      </Section>

      <HistoryImport ctx={ctx} />
    </div>
  );
}

function HistoryImport({ ctx }: { ctx: AdminCtx }) {
  const { group, round } = ctx;
  const imported = ctx.history.filter((h) => h.imported);
  const years = Array.from({ length: 6 }, (_, i) => round.year - 1 - i);
  return (
    <Section title="📚 Vorjahre nachtragen">
      <p className="text-sm text-ink-soft">
        Habt ihr früher schon gewichtelt (z. B. mit einem anderen Tool)? Trag ein, wer wen hatte – dann greift „Nicht wie in den
        Vorjahren“ schon jetzt.
      </p>
      {imported.length > 0 && (
        <ul className="space-y-2">
          {imported.map((h) => (
            <li key={h.id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2">
              <span className="font-bold">Wichteln {h.year}</span>
              <form action={deleteHistoryAction.bind(null, group.id, h.id)}>
                <ConfirmSubmit message={`Nachgetragene Runde ${h.year} löschen?`}>Löschen</ConfirmSubmit>
              </form>
            </li>
          ))}
        </ul>
      )}
      <details>
        <summary className="btn btn-ghost btn-sm">Runde nachtragen</summary>
        <ActionForm action={importHistoryAction.bind(null, group.id)} className="mt-3 space-y-3">
          <Field label="Jahr">
            <select name="year" className="input !w-auto">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
          <div className="space-y-2">
            {ctx.members.map((m) => (
              <div key={m.id} className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
                <span className="font-semibold">
                  {m.avatar} {m.name}
                </span>
                <span className="text-sm text-ink-soft">hat beschenkt</span>
                <select name={`pair:${m.id}`} className="input" defaultValue="">
                  <option value="">– weiß nicht / war nicht dabei –</option>
                  {ctx.members
                    .filter((x) => x.id !== m.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              </div>
            ))}
          </div>
          <SubmitButton className="btn-secondary">Speichern</SubmitButton>
        </ActionForm>
      </details>
    </Section>
  );
}

// ================================================================== Einstellungen
export function SettingsTab({ ctx }: { ctx: AdminCtx }) {
  const { group, round, modules } = ctx;
  const planning = round.status === "planung";
  return (
    <div className="space-y-5">
      <ActionForm action={saveSettingsAction.bind(null, group.id)} className="space-y-5">
        <Section title={`🗓️ Runde ${round.year}`}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Budget von (€)">
              <input name="budgetMin" type="number" min={0} defaultValue={round.budgetMin ?? ""} className="input" placeholder="z. B. 20" />
            </Field>
            <Field label="Budget bis (€)">
              <input name="budgetMax" type="number" min={0} defaultValue={round.budgetMax ?? ""} className="input" placeholder="z. B. 30" />
            </Field>
            <Field label="Bescherung am">
              <input name="eventAt" type="datetime-local" defaultValue={dateToBerlinLocal(round.eventAt)} className="input" />
            </Field>
            <Field label="Ort">
              <input name="eventPlace" defaultValue={round.eventPlace ?? ""} className="input" maxLength={120} placeholder="z. B. bei Oma" />
            </Field>
            <Field label="Variante">
              <select name="variant" defaultValue={round.variant} className="input">
                {VARIANTS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} – {v.text}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Thema / Hinweis zur Variante (optional)">
              <input name="variantNote" defaultValue={round.variantNote ?? ""} className="input" maxLength={200} placeholder="z. B. „Alles in Rot“" />
            </Field>
            <Field label="Titel der Runde (optional)" className="sm:col-span-2">
              <input name="title" defaultValue={round.title ?? ""} className="input" maxLength={80} placeholder={`Wichteln ${round.year}`} />
            </Field>
          </div>
        </Section>

        <Section title="✨ Enthüllung">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`cursor-pointer rounded-2xl border-2 p-4 ${round.revealMode === "link" ? "border-secondary bg-white" : "border-transparent bg-white/60"}`}>
              <input type="radio" name="revealMode" value="link" defaultChecked={round.revealMode === "link"} disabled={!planning} className="mr-2" />
              <span className="font-bold">📱 Persönlicher Link</span>
              <span className="block text-sm text-ink-soft">Jeder öffnet sein Los, wann er will – mit Animation auf dem Handy.</span>
            </label>
            <label className={`cursor-pointer rounded-2xl border-2 p-4 ${round.revealMode === "live" ? "border-secondary bg-white" : "border-transparent bg-white/60"}`}>
              <input type="radio" name="revealMode" value="live" defaultChecked={round.revealMode === "live"} disabled={!planning} className="mr-2" />
              <span className="font-bold">📺 Live-Show</span>
              <span className="block text-sm text-ink-soft">Alle gemeinsam: Show auf dem Fernseher, jeder zieht reihum auf seinem Handy.</span>
            </label>
          </div>
          <div>
            <span className="label">Animation beim Öffnen</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {REVEAL_STYLES.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-2xl bg-white/70 p-3">
                  <input type="radio" name="revealStyle" value={s.id} defaultChecked={round.revealStyle === s.id} />
                  <span className="text-2xl">{s.emoji}</span>
                  <span>
                    <span className="block font-bold">{s.label}</span>
                    <span className="block text-sm text-ink-soft">{s.text}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <Field label="Lose öffnen sich frühestens am (optional)" hint="Z. B. „am 1. Advent um 18 Uhr“ – bis dahin sehen alle einen Countdown.">
            <input name="revealAt" type="datetime-local" defaultValue={dateToBerlinLocal(round.revealAt)} className="input" />
          </Field>
        </Section>

        <Section title="🧩 Module">
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(DEFAULT_MODULES) as (keyof RoundModules)[]).map((k) => (
              <ToggleRow key={k} name={`mod:${k}`} emoji={MODULE_INFO[k].emoji} label={MODULE_INFO[k].label} text={MODULE_INFO[k].text} defaultChecked={modules[k]} />
            ))}
          </div>
        </Section>
        <div className="sticky bottom-3 z-20 flex justify-end">
          <SubmitButton className="btn-primary btn-lg shadow-xl">Einstellungen speichern</SubmitButton>
        </div>
      </ActionForm>

      <Section title="🏷️ Gruppe">
        <ActionForm action={updateGroupAction.bind(null, group.id)} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input name="name" defaultValue={group.name} className="input" maxLength={60} />
            </Field>
            <Field label="Look">
              <select name="theme" defaultValue={group.theme} className="input">
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.emoji} {t.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <ToggleRow name="joinOpen" emoji="💌" label="Selbst eintragen erlaubt" text="Jeder mit dem Gruppenlink kann sich eintragen (solange nicht ausgelost ist)." defaultChecked={group.joinOpen} />
          <SubmitButton className="btn-secondary btn-sm">Speichern</SubmitButton>
        </ActionForm>
      </Section>
    </div>
  );
}

// ================================================================== Auslosung
export function DrawTab({ ctx }: { ctx: AdminCtx }) {
  const { group, round } = ctx;
  const participants = ctx.members.filter((m) => ctx.participantIds.has(m.id));

  if (round.status === "planung") {
    return (
      <Section title="🎲 Auslosung">
        <div className="flex flex-wrap gap-2">
          {participants.map((m) => (
            <span key={m.id} className="chip !bg-white !text-base">
              {m.avatar} {m.name}
            </span>
          ))}
        </div>
        {ctx.check?.ok ? (
          <p className="rounded-xl bg-emerald-50 px-3 py-2 font-semibold text-emerald-800">
            ✅ Alles bereit: Mit {participants.length} Teilnehmern und euren Regeln geht die Auslosung auf.
          </p>
        ) : (
          <p className="rounded-xl bg-red-50 px-3 py-2 font-semibold text-red-700">⚠️ {ctx.check && !ctx.check.ok ? ctx.check.message : ""}</p>
        )}
        {round.revealMode === "live" ? (
          <div className="space-y-3 rounded-2xl bg-paper-2 p-4">
            <p className="font-bold">📺 So läuft die Live-Show</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Du startest die Show – sie öffnet sich als Bildschirm-Ansicht. Am besten auf Fernseher oder Laptop.</li>
              <li>Alle öffnen ihren persönlichen Link auf dem Handy und tippen auf „Zur Live-Show“.</li>
              <li>Reihum zieht jeder sein Los auf dem Handy, der Bildschirm sorgt für Trommelwirbel und Konfetti – ohne Namen zu verraten.</li>
              <li>Wer nicht dabei ist, öffnet sein Los später über seinen Link.</li>
            </ol>
            <form action={startLiveAction.bind(null, group.id, "auslosung")}>
              <ConfirmSubmit className="btn-primary btn-lg" message="Live-Show starten? Die Lose werden dabei gezogen – danach lassen sich Teilnehmer und Regeln nicht mehr ändern.">
                🎬 Live-Show starten
              </ConfirmSubmit>
            </form>
          </div>
        ) : (
          <ActionForm action={drawAction.bind(null, group.id)}>
            <p className="mb-3 text-sm text-ink-soft">
              Danach können Teilnehmer und Regeln nicht mehr geändert werden. Jeder sieht sein Los über seinen persönlichen Link.
            </p>
            <SubmitButton className="btn-primary btn-lg" disabled={!ctx.check?.ok} pendingText="Die Lose werden gemischt …">
              🎲 Jetzt auslosen
            </SubmitButton>
          </ActionForm>
        )}
      </Section>
    );
  }

  const opened = new Set(ctx.assignments.filter((a) => a.revealedAt).map((a) => a.giverId));
  const anyOpened = opened.size > 0;
  return (
    <div className="space-y-5">
      <Section title="✉️ Wer hat sein Los schon geöffnet?">
        <ul className="grid gap-2 sm:grid-cols-2">
          {participants.map((m) => (
            <li key={m.id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2">
              <span>
                {m.avatar} {m.name}
              </span>
              <span className={`chip ${opened.has(m.id) ? "!bg-emerald-100" : ""}`}>{opened.has(m.id) ? "✓ geöffnet" : "noch zu"}</span>
            </li>
          ))}
        </ul>
        {round.status === "gezogen" && (
          <div className="flex flex-wrap gap-2">
            {round.revealMode === "live" &&
              (ctx.liveUrl && ctx.liveKind === "auslosung" ? (
                <a href={ctx.liveUrl} target="_blank" className="btn btn-primary">
                  📺 Zur laufenden Show
                </a>
              ) : (
                <form action={startLiveAction.bind(null, group.id, "auslosung")}>
                  <button className="btn btn-primary">📺 Show (erneut) öffnen</button>
                </form>
              ))}
            {!anyOpened && (
              <ActionForm action={redrawAction.bind(null, group.id)}>
                <ConfirmSubmit message="Auslosung zurücksetzen? Danach kannst du Teilnehmer und Regeln ändern und neu losen.">↩️ Zurücksetzen</ConfirmSubmit>
              </ActionForm>
            )}
          </div>
        )}
      </Section>

      {round.status === "gezogen" && (
        <Section title="🔒 Versiegelte Umschläge">
          <p className="text-sm text-ink-soft">
            Für den Notfall: Wenn jemand nicht mehr weiß, wen er beschenkt, und seinen Link verloren hat, kannst du seinen Umschlag
            öffnen. Das sieht die ganze Gruppe im Verlauf – so bleibt es fair. Besser: einfach einen neuen Link ausstellen (Teilnehmer).
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {participants.map((m) => (
              <li key={m.id} className="rounded-xl bg-white px-3 py-2">
                <ActionForm action={breakSealAction.bind(null, group.id, m.id)} className="flex items-center justify-between gap-2">
                  <span>
                    {m.avatar} {m.name}
                  </span>
                  <ConfirmSubmit message={`Wirklich den Umschlag von ${m.name} öffnen? Die ganze Gruppe sieht das im Verlauf.`}>🔓 Öffnen</ConfirmSubmit>
                </ActionForm>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

// ================================================================== Bescherung
export async function ResolveTab({ ctx }: { ctx: AdminCtx }) {
  const { group, round, modules } = ctx;
  if (round.status === "planung")
    return (
      <Section title="🎉 Bescherung">
        <p className="text-ink-soft">Erst auslosen – dann kommt hier die große Auflösung.</p>
      </Section>
    );

  if (round.status === "gezogen") {
    const bought = ctx.assignments.filter((a) => a.giftStatus !== "offen").length;
    return (
      <Section title="🎉 Bescherung & Auflösung">
        <p>
          {round.eventAt ? <>Bescherung: <b>{formatDateTime(round.eventAt)}</b></> : "Noch kein Datum für die Bescherung festgelegt."}
          {round.eventPlace && <> · {round.eventPlace}</>}
        </p>
        {modules.giftStatus && (
          <p className="text-sm">
            ✅ {bought} von {ctx.assignments.length} Geschenken sind besorgt.
          </p>
        )}
        {modules.guessing && (
          <p className="text-sm">
            🕵️ {ctx.guessedCount} von {ctx.participantIds.size} haben schon getippt, wer ihr Wichtel ist.
          </p>
        )}
        <div className="space-y-3 rounded-2xl bg-paper-2 p-4">
          <p className="font-bold">📺 Auflösungs-Show</p>
          <p className="text-sm">
            Auf dem Fernseher wird reihum aufgelöst: „Wer hat Anna beschenkt?“ – erst der Tipp, dann Trommelwirbel und die Wahrheit.
            Am Ende gibt es die Rangliste der besten Detektive.
          </p>
          {ctx.liveUrl && ctx.liveKind === "aufloesung" ? (
            <a href={ctx.liveUrl} target="_blank" className="btn btn-primary">
              Zur laufenden Show
            </a>
          ) : (
            <form action={startLiveAction.bind(null, group.id, "aufloesung")}>
              <button className="btn btn-primary btn-lg">🎬 Auflösungs-Show starten</button>
            </form>
          )}
        </div>
        <form action={resolveAction.bind(null, group.id)}>
          <ConfirmSubmit className="btn-ghost" message="Ohne Show auflösen? Danach sehen alle, wer wen beschenkt hat.">
            Ohne Show auflösen
          </ConfirmSubmit>
        </form>
      </Section>
    );
  }

  const pairs = await db
    .select({ giverId: assignments.giverId, receiverId: assignments.receiverId })
    .from(assignments)
    .where(and(eq(assignments.roundId, round.id)));
  const { leaderboard, undercover } = await guessScores(round.id);
  return (
    <div className="space-y-5">
      <Section title="🎉 Aufgelöst!">
        <ul className="grid gap-2 sm:grid-cols-2">
          {pairs.map((p) => (
            <li key={`${p.giverId}>${p.receiverId}`} className="rounded-xl bg-white px-3 py-2">
              {nameOf(ctx, p.giverId)} <span className="text-ink-soft">→</span> {nameOf(ctx, p.receiverId)}
            </li>
          ))}
        </ul>
      </Section>
      {modules.guessing && (
        <Section title="🕵️ Detektiv-Rangliste">
          <ol className="space-y-1">
            {leaderboard.map((l, i) => (
              <li key={l.id} className="flex justify-between rounded-xl bg-white px-3 py-2">
                <span>
                  {i === 0 && l.points > 0 ? "🏆 " : `${i + 1}. `}
                  {nameOf(ctx, l.id)}
                </span>
                <b>{l.points} richtig</b>
              </li>
            ))}
          </ol>
          {undercover.length > 0 && (
            <p className="text-sm">🥷 Meister der Tarnung (nie enttarnt): {undercover.map((u) => nameOf(ctx, u)).join(", ")}</p>
          )}
        </Section>
      )}
    </div>
  );
}

// ================================================================== Verlauf
export function HistoryTab({ ctx }: { ctx: AdminCtx }) {
  const { group, round } = ctx;
  const canStartNew = round.status === "aufgeloest" || round.status === "archiviert";
  return (
    <div className="space-y-5">
      {canStartNew && (
        <Section title="✨ Neue Runde starten">
          <p className="text-sm text-ink-soft">
            Alle Teilnehmer, Regeln, Ausschlüsse und Einstellungen werden übernommen. Wunschlisten bleiben erhalten.
          </p>
          <ActionForm action={newRoundAction.bind(null, group.id)} className="flex flex-wrap items-end gap-3">
            <Field label="Jahr">
              <input name="year" type="number" defaultValue={round.year + 1} className="input !w-32" />
            </Field>
            <SubmitButton className="btn-primary">Runde starten</SubmitButton>
          </ActionForm>
        </Section>
      )}

      <Section title="📰 Was bisher geschah">
        {ctx.events.length === 0 && <p className="text-ink-soft">Noch nichts passiert.</p>}
        <ul className="space-y-2">
          {ctx.events.map((e) => (
            <li key={e.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm">
              <span>{e.text}</span>
              <span className="text-ink-soft">{formatShort(e.createdAt)}</span>
            </li>
          ))}
        </ul>
      </Section>

      {ctx.history.length > 0 && (
        <Section title="📚 Frühere Runden">
          <ul className="space-y-2">
            {ctx.history.map((h) => (
              <li key={h.id} className="flex justify-between rounded-xl bg-white px-3 py-2">
                <span className="font-bold">{h.title || `Wichteln ${h.year}`}</span>
                <span className="chip">{h.imported ? "nachgetragen" : h.status}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="⚠️ Gruppe löschen">
        <p className="text-sm text-ink-soft">Löscht die Gruppe mit allen Runden, Wunschlisten und Fotos – endgültig.</p>
        <ActionForm action={deleteGroupAction.bind(null, group.id)} className="flex flex-wrap items-end gap-3">
          <Field label={`Zur Bestätigung „${group.name}“ eintippen`}>
            <input name="confirm" className="input" autoComplete="off" />
          </Field>
          <SubmitButton className="btn-primary">Endgültig löschen</SubmitButton>
        </ActionForm>
      </Section>
    </div>
  );
}
