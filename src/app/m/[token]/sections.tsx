import Link from "next/link";
import type { BringItem, Group, Member, MemberProfile, Round, RoundModules, RoundRules, Wish } from "@/lib/db/schema";
import { BRING_CATEGORIES, REACTIONS, budgetText } from "@/lib/constants";
import { formatDateTime, formatShort, nowMs } from "@/lib/time";
import { ActionForm, Field, SubmitButton } from "@/components/ui/forms";
import { AvatarPicker } from "@/components/ui/AvatarPicker";
import { Avatar } from "@/components/ui/Avatar";
import { ConfirmSubmit } from "@/components/ui/ConfirmSubmit";
import { Countdown } from "@/components/ui/Countdown";
import {
  addBringAction,
  addWardAction,
  claimBringAction,
  deleteBringAction,
  unclaimBringAction,
  answerAction,
  askAction,
  deleteThanksAction,
  deleteWishAction,
  giftStatusAction,
  guessAction,
  hintAction,
  reactAction,
  saveProfileAction,
  saveWishAction,
  thanksAction,
} from "./actions";
import { MarkPostRead, PhotoInput, PreviewImage, ReplayReveal, RevealStage } from "./client";

type Person = { id: string; name: string; avatar: string; photoId?: string | null };
type Msg = { id: string; kind: string; body: string; parentId: string | null; createdAt: Date; readAt: Date | null };

export type MemberCtx = {
  token: string;
  member: Member;
  group: Group;
  round: Round;
  modules: RoundModules;
  rules: RoundRules;
  people: Map<string, Person>;
  participants: Person[];
  giving: {
    id: string;
    revealedAt: Date | null;
    giftStatus: string;
    receiver: Person & { profile: MemberProfile };
    wishes: Wish[];
    messages: Msg[];
  }[];
  revealed: boolean;
  canReveal: boolean;
  receiving: { id: string; messages: Msg[] }[];
  myWishes: Wish[];
  myGuesses: string[];
  resolved: {
    pairs: { giverId: string; receiverId: string }[];
    leaderboard: { id: string; points: number }[];
    undercover: string[];
  } | null;
  thanks: {
    id: string;
    memberId: string;
    body: string | null;
    photoId: string | null;
    createdAt: Date;
    width: number | null;
    height: number | null;
    reactions: { memberId: string; emoji: string }[];
  }[];
  showThanks: boolean;
  wards: { id: string; name: string; avatar: string; photoId: string | null; url: string }[];
  isParticipant: boolean;
  bring: BringItem[];
};

const PRIO = { 1: "⭐⭐⭐ Herzenswunsch", 2: "⭐⭐ Würde mich freuen", 3: "⭐ Kleine Idee" } as Record<number, string>;

/** Link zum Wunsch – mit Vorschau (Bild, Titel, Preis), wenn der Shop sie hergibt. */
function WishLink({ w }: { w: Wish }) {
  if (!w.url) return null;
  if (!w.previewTitle && !w.previewImage) {
    return (
      <a
        href={w.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-sm font-bold text-secondary-dark underline"
      >
        Link ansehen ↗
      </a>
    );
  }
  return (
    <a
      href={w.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="mt-2 flex items-center gap-3 rounded-xl border border-ink/10 bg-paper p-2 transition hover:bg-paper-2"
    >
      {w.previewImage && <PreviewImage src={w.previewImage} />}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-semibold">{w.previewTitle ?? w.title}</span>
        <span className="block text-xs text-ink-soft">
          {w.previewSite}
          {w.previewPrice && (
            <>
              {w.previewSite && " · "}
              <b className="text-ink">{w.previewPrice}</b>
            </>
          )}
        </span>
      </span>
      <span aria-hidden className="font-bold text-secondary-dark">
        ↗
      </span>
    </a>
  );
}

function Card({
  id,
  title,
  children,
  className,
}: {
  id?: string;
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`card scroll-mt-4 space-y-4 ${className ?? ""}`}>
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

// ================================================================== Mein Los
export function GivingSection({ ctx, liveDrawActive }: { ctx: MemberCtx; liveDrawActive: boolean }) {
  const { round, token, modules } = ctx;
  const pool = ctx.participants
    .filter((p) => p.id !== ctx.member.id)
    .map((p) => ({ name: p.name, avatar: p.avatar, photoId: p.photoId }));

  if (round.status === "planung") {
    return (
      <Card id="wichtel" title="🎲 Dein Los">
        <div className="text-center">
          <div className="text-6xl animate-float">🎁</div>
          <p className="mt-2 font-display text-xl font-bold">Noch wird nicht gelost – Vorfreude!</p>
          <p className="text-ink-soft">
            {round.revealMode === "live"
              ? "Die Lose werden gemeinsam in einer Live-Show gezogen. Du bekommst Bescheid."
              : "Sobald der Organisator auslost, kannst du hier dein Los öffnen."}
          </p>
          {modules.wishlist && ctx.myWishes.length === 0 && (
            <a href="#wuensche" className="btn btn-primary mt-4">
              Bis dahin: Wunschliste ausfüllen ✍️
            </a>
          )}
        </div>
      </Card>
    );
  }

  if (!ctx.revealed) {
    if (round.revealAt && round.revealAt.getTime() > nowMs()) {
      return (
        <Card id="wichtel" title="🎲 Dein Los">
          <p className="text-center text-ink-soft">
            Dein Los ist schon gezogen – es öffnet sich am {formatDateTime(round.revealAt)}.
          </p>
          <Countdown target={round.revealAt.toISOString()} label="bis dein Los sich öffnet" />
        </Card>
      );
    }
    if (liveDrawActive) {
      return (
        <Card id="wichtel" title="🎲 Dein Los">
          <div className="text-center">
            <p className="font-display text-xl font-bold">Die Lose werden gerade live gezogen!</p>
            <Link href={`/m/${token}/live`} className="btn btn-primary btn-lg mt-3">
              🎬 Zur Live-Show
            </Link>
          </div>
        </Card>
      );
    }
    if (!ctx.canReveal) {
      return (
        <Card id="wichtel" title="🎲 Dein Los">
          <p className="text-center text-ink-soft">Dein Los wird in der Live-Show gezogen. Halte dich bereit! 🍿</p>
        </Card>
      );
    }
    return (
      <Card id="wichtel" title="🎲 Dein Los wartet auf dich!">
        <RevealStage token={token} style={round.revealStyle} pool={pool} />
      </Card>
    );
  }

  const firstOpened = ctx.giving.map((g) => g.revealedAt!).sort((a, b) => a.getTime() - b.getTime())[0];
  const budget = budgetText(round.budgetMin, round.budgetMax);
  return (
    <div id="wichtel" className="scroll-mt-4 space-y-4">
      {ctx.giving.map((g, idx) => (
        <section key={g.id} className="card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar emoji={g.receiver.avatar} photoId={g.receiver.photoId} className="text-6xl" size={1.6} />
              <div>
                <p className="text-sm font-bold uppercase tracking-wider text-ink-soft">
                  Du beschenkst{ctx.giving.length > 1 ? ` (${idx + 1}/${ctx.giving.length})` : ""}
                </p>
                <h2 className="font-display text-4xl font-bold text-primary">{g.receiver.name}</h2>
                {budget && <p className="text-sm text-ink-soft">Budget: {budget}</p>}
              </div>
            </div>
            {idx === 0 && (
              <ReplayReveal
                style={round.revealStyle}
                receivers={ctx.giving.map((x) => ({
                  name: x.receiver.name,
                  avatar: x.receiver.avatar,
                  photoId: x.receiver.photoId,
                }))}
                pool={pool}
              />
            )}
          </div>

          {modules.giftStatus && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-paper-2 p-3">
              <span className="font-bold">Geschenk:</span>
              {(["offen", "besorgt", "verpackt"] as const).map((s) => (
                <form key={s} action={giftStatusAction.bind(null, token, g.id, s)}>
                  <button className={`btn btn-sm ${g.giftStatus === s ? "btn-secondary" : "btn-ghost"}`}>
                    {s === "offen" ? "🤔 noch offen" : s === "besorgt" ? "🛍️ besorgt" : "🎀 verpackt"}
                  </button>
                </form>
              ))}
            </div>
          )}

          {modules.wishlist && <ReceiverWishes wishes={g.wishes} profile={g.receiver.profile} name={g.receiver.name} />}

          {(modules.questions || modules.hints) && !ctx.resolved && (
            <div className="grid gap-4 sm:grid-cols-2">
              {modules.questions && (
                <div className="space-y-3 rounded-2xl bg-white/70 p-4">
                  <h3 className="font-display text-xl font-bold">💬 Anonym nachfragen</h3>
                  <p className="text-sm text-ink-soft">
                    {g.receiver.name} sieht nur „Dein Wichtel fragt“ – nicht, dass du es bist.
                  </p>
                  <Thread messages={g.messages} viewer="giver" />
                  <ActionForm action={askAction.bind(null, token, g.id)} resetOnSuccess className="space-y-2">
                    <textarea
                      name="body"
                      required
                      maxLength={500}
                      rows={2}
                      className="input"
                      placeholder="z. B. Lieber Tee oder Kaffee?"
                    />
                    <SubmitButton className="btn-secondary btn-sm">Frage senden</SubmitButton>
                  </ActionForm>
                </div>
              )}
              {modules.hints && (
                <div className="space-y-3 rounded-2xl bg-white/70 p-4">
                  <h3 className="font-display text-xl font-bold">🔍 Rätsel-Hinweis geben</h3>
                  <p className="text-sm text-ink-soft">
                    Streu kleine Tipps über dich – {g.receiver.name} soll beim Rate-Spiel ja eine Chance haben 😉
                  </p>
                  <ul className="space-y-1">
                    {g.messages
                      .filter((m) => m.kind === "hinweis")
                      .map((m) => (
                        <li key={m.id} className="rounded-xl bg-paper-2 px-3 py-2 text-sm">
                          🔍 {m.body}
                        </li>
                      ))}
                  </ul>
                  <ActionForm action={hintAction.bind(null, token, g.id)} resetOnSuccess className="space-y-2">
                    <input
                      name="body"
                      required
                      maxLength={300}
                      className="input"
                      placeholder="z. B. Ich trinke meinen Kaffee schwarz."
                    />
                    <SubmitButton className="btn-secondary btn-sm">Hinweis senden</SubmitButton>
                  </ActionForm>
                </div>
              )}
            </div>
          )}
        </section>
      ))}
      <p className="text-center text-xs text-on-dark/70">
        🔒 Dein Los wurde zum ersten Mal am {formatShort(firstOpened)} Uhr geöffnet. Warst das nicht du? Sag dem Organisator
        Bescheid.
      </p>
    </div>
  );
}

function ReceiverWishes({ wishes, profile, name }: { wishes: Wish[]; profile: MemberProfile; name: string }) {
  const facts: [string, string | undefined][] = [
    ["🎨 Hobbys", profile.hobbies],
    ["😍 Liebt", profile.loves],
    ["🌈 Lieblingsfarben", profile.colors],
    ["📏 Größen", profile.sizes],
    ["🙅 Bitte nicht", profile.nogos],
    ["⚠️ Allergien", profile.allergies],
  ];
  const filled = facts.filter(([, v]) => v);
  return (
    <div className="space-y-3">
      <h3 className="font-display text-xl font-bold">🎁 {name}s Wunschliste</h3>
      {profile.surpriseMe && (
        <p className="rounded-xl bg-accent/30 px-3 py-2 font-semibold">
          🎉 „Überrasch mich!“ – {name} freut sich auch über Überraschungen.
        </p>
      )}
      {wishes.length === 0 && filled.length === 0 && (
        <p className="text-ink-soft">Noch keine Wünsche eingetragen. Frag doch anonym nach!</p>
      )}
      <ul className="space-y-2">
        {wishes.map((w) => (
          <li key={w.id} className="rounded-2xl bg-white p-3 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <span className="font-bold">{w.title}</span>
              <span className="text-xs text-ink-soft">{PRIO[w.priority]}</span>
            </div>
            {w.note && <p className="text-sm text-ink-soft">{w.note}</p>}
            {w.price !== null && <p className="mt-1 text-sm">💶 ca. {w.price} €</p>}
            <WishLink w={w} />
          </li>
        ))}
      </ul>
      {filled.length > 0 && (
        <dl className="grid gap-2 sm:grid-cols-2">
          {filled.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white px-3 py-2">
              <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function Thread({ messages, viewer }: { messages: Msg[]; viewer: "giver" | "receiver" }) {
  const questions = messages.filter((m) => m.kind === "frage");
  if (!questions.length) return null;
  return (
    <ul className="space-y-2">
      {questions.map((q) => {
        const answer = messages.find((m) => m.kind === "antwort" && m.parentId === q.id);
        return (
          <li key={q.id} className="space-y-1">
            <div className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-secondary px-3 py-2 text-sm text-white">
              {viewer === "giver" ? "Du: " : ""}
              {q.body}
            </div>
            {answer ? (
              <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-sm bg-paper-2 px-3 py-2 text-sm">{answer.body}</div>
            ) : (
              <div className="text-xs text-ink-soft">Noch keine Antwort …</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ================================================================== Post an mich
export function PostSection({ ctx }: { ctx: MemberCtx }) {
  const { token, modules } = ctx;
  const all = ctx.receiving.flatMap((r, i) =>
    r.messages.map((m) => ({ ...m, from: ctx.receiving.length > 1 ? `Wichtel ${i + 1}` : "Dein Wichtel" })),
  );
  const questions = all.filter((m) => m.kind === "frage");
  const hints = all.filter((m) => m.kind === "hinweis");
  const answers = all.filter((m) => m.kind === "antwort");
  const unread = hints.some((h) => !h.readAt);
  return (
    <Card id="post" title={<>📬 Post von deinem Wichtel {unread && <span className="chip !bg-primary !text-white">neu</span>}</>}>
      {unread && <MarkPostRead token={token} />}
      {questions.length === 0 && hints.length === 0 && (
        <p className="text-ink-soft">
          Noch still im Briefkasten. Dein Wichtel kann dir anonym Fragen stellen und Hinweise schicken.
        </p>
      )}
      {modules.questions && questions.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold">Fragen an dich</h3>
          {questions.map((q) => {
            const a = answers.find((x) => x.parentId === q.id);
            return (
              <div key={q.id} className="space-y-2 rounded-2xl bg-white p-3">
                <p className="text-sm">
                  <span className="font-bold">🕵️ {q.from} fragt:</span> {q.body}
                </p>
                {a && <p className="rounded-xl bg-paper-2 px-3 py-2 text-sm">Deine Antwort: {a.body}</p>}
                <ActionForm action={answerAction.bind(null, token, q.id)} className="flex gap-2">
                  <input
                    name="body"
                    required
                    maxLength={500}
                    className="input"
                    placeholder={a ? "Antwort ändern …" : "Deine Antwort …"}
                  />
                  <SubmitButton className="btn-secondary btn-sm">Senden</SubmitButton>
                </ActionForm>
              </div>
            );
          })}
        </div>
      )}
      {modules.hints && hints.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-bold">Rätsel-Hinweise</h3>
          <ul className="space-y-2">
            {hints.map((h) => (
              <li key={h.id} className="rounded-2xl bg-white p-3 text-sm">
                <span className="font-bold">🔍 {h.from}:</span> {h.body}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

// ================================================================== Rate-Spiel
export function GuessSection({ ctx }: { ctx: MemberCtx }) {
  const n = ctx.rules.giftsPerPerson === 2 ? 2 : 1;
  const options = ctx.participants.filter((p) => p.id !== ctx.member.id);
  const current = ctx.myGuesses.map((id) => ctx.people.get(id)).filter(Boolean) as Person[];
  return (
    <Card id="raten" title="🕵️ Wer ist dein Wichtel?">
      <p className="text-ink-soft">
        Tipp ab, wen du verdächtigst! Bei der Auflösung wird verraten, ob du richtig lagst.{" "}
        {n === 2 && "Du hast zwei Wichtel – also zwei Tipps."}
      </p>
      {current.length > 0 && (
        <p className="rounded-xl bg-paper-2 px-3 py-2">
          Dein Tipp: <b>{current.map((p) => `${p.avatar} ${p.name}`).join(" & ")}</b>
        </p>
      )}
      <ActionForm action={guessAction.bind(null, ctx.token)} className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: n }, (_, i) => (
            <select key={i} name="guess" className="input" defaultValue={ctx.myGuesses[i] ?? ""} required={i === 0}>
              <option value="">– verdächtige Person wählen –</option>
              {options.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.avatar} {p.name}
                </option>
              ))}
            </select>
          ))}
        </div>
        <SubmitButton className="btn-primary">{current.length ? "Tipp ändern" : "Tipp abgeben"}</SubmitButton>
      </ActionForm>
    </Card>
  );
}

// ================================================================== Auflösung
export function ResolvedSection({ ctx }: { ctx: MemberCtx }) {
  const r = ctx.resolved!;
  const p = (id: string): Omit<Person, "id"> => ctx.people.get(id) ?? { name: "?", avatar: "❓" };
  const myGivers = r.pairs.filter((x) => x.receiverId === ctx.member.id).map((x) => x.giverId);
  const correct = ctx.myGuesses.filter((g) => myGivers.includes(g)).length;
  return (
    <Card id="aufloesung" title="🎉 Die Auflösung">
      {myGivers.length > 0 && (
        <div className="rounded-2xl bg-paper-2 p-4 text-center">
          <p className="text-sm font-bold uppercase tracking-wider text-ink-soft">Dein Wichtel war</p>
          <p className="font-display text-4xl font-bold text-primary">
            {myGivers.map((g) => `${p(g).avatar} ${p(g).name}`).join(" & ")}
          </p>
          {ctx.modules.guessing && ctx.myGuesses.length > 0 && (
            <p className="mt-1 font-semibold">
              {correct > 0 ? "🕵️ Du hast richtig getippt – Meisterdetektiv!" : "😅 Dein Tipp lag daneben."}
            </p>
          )}
        </div>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {r.pairs.map((x) => (
          <li key={`${x.giverId}>${x.receiverId}`} className="rounded-xl bg-white px-3 py-2">
            <Avatar emoji={p(x.giverId).avatar} photoId={p(x.giverId).photoId} /> {p(x.giverId).name}{" "}
            <span className="text-ink-soft">→</span> <Avatar emoji={p(x.receiverId).avatar} photoId={p(x.receiverId).photoId} />{" "}
            {p(x.receiverId).name}
          </li>
        ))}
      </ul>
      {ctx.modules.guessing && r.leaderboard.some((l) => l.points > 0) && (
        <div>
          <h3 className="mb-2 font-bold">🏆 Beste Detektive</h3>
          <ol className="space-y-1">
            {r.leaderboard
              .filter((l) => l.points > 0)
              .map((l) => (
                <li key={l.id} className="flex justify-between rounded-xl bg-white px-3 py-1.5">
                  <span>
                    <Avatar emoji={p(l.id).avatar} photoId={p(l.id).photoId} /> {p(l.id).name}
                  </span>
                  <b>{l.points}</b>
                </li>
              ))}
          </ol>
        </div>
      )}
      {r.undercover.length > 0 && ctx.modules.guessing && (
        <p className="text-sm">🥷 Meister der Tarnung: {r.undercover.map((u) => p(u).name).join(", ")}</p>
      )}
      {ctx.modules.wrapped && (
        <Link href={`/m/${ctx.token}/wrapped`} className="btn btn-accent btn-lg w-full">
          📊 Euer Wichtel-Wrapped ansehen
        </Link>
      )}
    </Card>
  );
}

// ================================================================== Meine Wunschliste
export function WishlistSection({ ctx }: { ctx: MemberCtx }) {
  const { token, member } = ctx;
  const profile = member.profile ?? {};
  return (
    <Card id="wuensche" title="✍️ Meine Wunschliste">
      <p className="text-sm text-ink-soft">Nur dein Wichtel sieht sie (und erst, wenn er sein Los geöffnet hat).</p>
      <ul className="space-y-2">
        {ctx.myWishes.map((w) => (
          <li key={w.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-3 shadow-sm">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{w.title}</div>
              <div className="text-xs text-ink-soft">
                {PRIO[w.priority]}
                {w.price !== null && ` · ca. ${w.price} €`}
              </div>
              {w.note && <div className="text-sm text-ink-soft">{w.note}</div>}
              <WishLink w={w} />
            </div>
            <form action={deleteWishAction.bind(null, token, w.id)}>
              <button className="btn btn-ghost btn-sm" aria-label={`${w.title} löschen`}>
                🗑️
              </button>
            </form>
          </li>
        ))}
      </ul>
      <ActionForm action={saveWishAction.bind(null, token)} resetOnSuccess className="space-y-3 rounded-2xl bg-white/70 p-4">
        <h3 className="font-bold">➕ Neuer Wunsch</h3>
        <Field label="Was wünschst du dir?">
          <input name="title" required maxLength={140} className="input" placeholder="z. B. Ein gutes Buch über Vulkane" />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Link (optional)" hint="Bild, Titel und Preis holen wir automatisch" className="sm:col-span-2">
            <input name="url" maxLength={600} className="input" placeholder="https://…" inputMode="url" />
          </Field>
          <Field label="Preis ca. (€)">
            <input name="price" inputMode="decimal" className="input" placeholder="25" />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Wie sehr?">
            <select name="priority" defaultValue="2" className="input">
              <option value="1">⭐⭐⭐ Herzenswunsch</option>
              <option value="2">⭐⭐ Würde mich freuen</option>
              <option value="3">⭐ Kleine Idee</option>
            </select>
          </Field>
          <Field label="Notiz (optional)" className="sm:col-span-2">
            <input name="note" maxLength={300} className="input" placeholder="z. B. in Größe M, gern gebraucht" />
          </Field>
        </div>
        <SubmitButton className="btn-primary">Wunsch speichern</SubmitButton>
      </ActionForm>

      <details className="rounded-2xl bg-white/70 p-4">
        <summary className="cursor-pointer font-bold">🧑‍🎄 Über mich (hilft deinem Wichtel)</summary>
        <ActionForm action={saveProfileAction.bind(null, token)} className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Hobbys">
              <input
                name="hobbies"
                defaultValue={profile.hobbies ?? ""}
                maxLength={300}
                className="input"
                placeholder="Wandern, Backen, Brettspiele"
              />
            </Field>
            <Field label="Ich liebe …">
              <input
                name="loves"
                defaultValue={profile.loves ?? ""}
                maxLength={300}
                className="input"
                placeholder="Schokolade, Krimis, Pflanzen"
              />
            </Field>
            <Field label="Lieblingsfarben">
              <input name="colors" defaultValue={profile.colors ?? ""} maxLength={200} className="input" />
            </Field>
            <Field label="Größen">
              <input
                name="sizes"
                defaultValue={profile.sizes ?? ""}
                maxLength={200}
                className="input"
                placeholder="T-Shirt M, Schuhe 42"
              />
            </Field>
            <Field label="Bitte nicht">
              <input
                name="nogos"
                defaultValue={profile.nogos ?? ""}
                maxLength={300}
                className="input"
                placeholder="Duftkerzen, Socken"
              />
            </Field>
            <Field label="Allergien / Unverträglichkeiten">
              <input
                name="allergies"
                defaultValue={profile.allergies ?? ""}
                maxLength={200}
                className="input"
                placeholder="Nüsse"
              />
            </Field>
          </div>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" name="surpriseMe" defaultChecked={profile.surpriseMe} className="toggle" /> Überrasch mich
            gern!
          </label>
          <div>
            <span className="label">Mein Avatar</span>
            <AvatarPicker name="avatar" defaultValue={member.avatar} />
          </div>
          <SubmitButton className="btn-secondary">Speichern</SubmitButton>
        </ActionForm>
      </details>
    </Card>
  );
}

// ================================================================== Danke-Wand
export function ThanksSection({ ctx }: { ctx: MemberCtx }) {
  const { token } = ctx;
  return (
    <Card id="danke" title="📸 Danke-Wand">
      <ActionForm action={thanksAction.bind(null, token)} resetOnSuccess className="space-y-3 rounded-2xl bg-white/70 p-4">
        <textarea
          name="body"
          maxLength={600}
          rows={2}
          className="input"
          placeholder="Danke, lieber Wichtel! Die Socken sind perfekt 🧦"
        />
        <PhotoInput />
        <SubmitButton className="btn-primary">Posten</SubmitButton>
      </ActionForm>
      {ctx.thanks.length === 0 && <p className="text-ink-soft">Noch leer – sei die/der Erste!</p>}
      <div className="columns-1 gap-4 sm:columns-2">
        {ctx.thanks.map((t) => {
          const author = ctx.people.get(t.memberId);
          return (
            <article key={t.id} className="mb-4 break-inside-avoid rounded-2xl bg-white p-3 shadow">
              {t.photoId && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/foto/${t.photoId}?m=${encodeURIComponent(token)}`}
                  alt={`Foto von ${author?.name ?? "jemandem"}`}
                  width={t.width ?? undefined}
                  height={t.height ?? undefined}
                  loading="lazy"
                  className="mb-2 h-auto w-full rounded-xl"
                />
              )}
              {t.body && <p className="whitespace-pre-wrap">{t.body}</p>}
              <div className="mt-2 flex items-center justify-between text-sm text-ink-soft">
                <span>
                  {author && <Avatar emoji={author.avatar} photoId={author.photoId} />} {author?.name} ·{" "}
                  {formatShort(t.createdAt)}
                </span>
                {t.memberId === ctx.member.id && (
                  <form action={deleteThanksAction.bind(null, token, t.id)}>
                    <ConfirmSubmit message="Post löschen?">🗑️</ConfirmSubmit>
                  </form>
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {REACTIONS.map((e) => {
                  const n = t.reactions.filter((r) => r.emoji === e).length;
                  const mine = t.reactions.some((r) => r.emoji === e && r.memberId === ctx.member.id);
                  return (
                    <form key={e} action={reactAction.bind(null, token, t.id, e)}>
                      <button className={`rounded-full px-2 py-0.5 text-sm ${mine ? "bg-accent" : "bg-paper-2"}`}>
                        {e} {n > 0 && n}
                      </button>
                    </form>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>
    </Card>
  );
}

// ================================================================== Betreute
export function WardsSection({ ctx }: { ctx: MemberCtx }) {
  const planning = ctx.round.status === "planung";
  if (!ctx.wards.length && !planning) return null;
  return (
    <Card title="🧸 Betreute Wichtel">
      <p className="text-sm text-ink-soft">
        Für Kinder oder alle ohne Handy: Du verwaltest ihre Wunschliste und öffnest gemeinsam ihr Los.
      </p>
      {ctx.wards.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {ctx.wards.map((w) => (
            <Link key={w.id} href={w.url} className="btn btn-ghost">
              <Avatar emoji={w.avatar} photoId={w.photoId} /> {w.name} öffnen →
            </Link>
          ))}
        </div>
      )}
      {planning && (
        <ActionForm action={addWardAction.bind(null, ctx.token)} resetOnSuccess className="space-y-3">
          <Field label="Name">
            <input name="name" required maxLength={40} className="input" placeholder="z. B. Mia" />
          </Field>
          <AvatarPicker name="avatar" defaultValue="🧸" />
          <SubmitButton className="btn-secondary btn-sm">Anmelden</SubmitButton>
        </ActionForm>
      )}
    </Card>
  );
}

// ================================================================== Wer bringt was mit?
export function BringSection({ ctx }: { ctx: MemberCtx }) {
  const { token, member, round } = ctx;
  const items = ctx.bring;
  const wanted = items.filter((i) => !i.memberId);
  return (
    <Card id="mitbringen" title="🥗 Wer bringt was mit?">
      <p className="text-sm text-ink-soft">
        {round.eventAt
          ? `Fürs Fest am ${formatDateTime(round.eventAt)}${round.eventPlace ? ` (${round.eventPlace})` : ""}`
          : "Fürs gemeinsame Fest"}{" "}
        – damit nicht alle Kartoffelsalat mitbringen.
      </p>
      {wanted.length > 0 && (
        <p className="rounded-xl bg-accent/30 px-3 py-2 text-sm font-semibold">
          🙋 Noch gesucht: {wanted.map((i) => i.title).join(", ")}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-ink-soft">Noch nichts eingetragen – mach den Anfang!</p>
      ) : (
        <div className="space-y-3">
          {BRING_CATEGORIES.map((c) => {
            const list = items.filter((i) => i.category === c.id);
            if (!list.length) return null;
            return (
              <div key={c.id}>
                <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
                  {c.emoji} {c.label}
                </h3>
                <ul className="space-y-1.5">
                  {list.map((i) => {
                    const who = i.memberId ? ctx.people.get(i.memberId) : null;
                    const iBring = i.memberId === member.id;
                    const iCreated = i.createdBy === member.id;
                    return (
                      <li key={i.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm">
                        <span className="min-w-[9rem] flex-1 font-semibold break-words">{i.title}</span>
                        {who ? (
                          <span className="chip">
                            <Avatar emoji={who.avatar} photoId={who.photoId} /> {iBring ? "du" : who.name}
                          </span>
                        ) : (
                          <span className="chip">🙋 gesucht</span>
                        )}
                        {!i.memberId && (
                          <form action={claimBringAction.bind(null, token, i.id)}>
                            <button className="btn btn-secondary btn-sm">Bring ich mit!</button>
                          </form>
                        )}
                        {iBring && !iCreated && (
                          <form action={unclaimBringAction.bind(null, token, i.id)}>
                            <button className="btn btn-ghost btn-sm">Doch nicht</button>
                          </form>
                        )}
                        {iCreated && (!i.memberId || iBring) && (
                          <form action={deleteBringAction.bind(null, token, i.id)}>
                            <button className="btn btn-ghost btn-sm" aria-label={`${i.title} löschen`}>
                              🗑️
                            </button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      )}
      <ActionForm action={addBringAction.bind(null, token)} resetOnSuccess className="space-y-3 rounded-2xl bg-white/70 p-4">
        <h3 className="font-bold">➕ Eintragen</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Was?" className="sm:col-span-2">
            <input
              name="title"
              required
              maxLength={80}
              className="input"
              placeholder="z. B. Kartoffelsalat, Glühwein, Gesellschaftsspiel"
            />
          </Field>
          <Field label="Kategorie">
            <select name="category" className="input" defaultValue="essen">
              {BRING_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
          <label className="flex items-center gap-2">
            <input type="radio" name="who" value="ich" defaultChecked /> Bring ich mit
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="who" value="gesucht" /> Wird noch gesucht
          </label>
        </div>
        <SubmitButton className="btn-primary">Eintragen</SubmitButton>
      </ActionForm>
    </Card>
  );
}
