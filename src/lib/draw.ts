/**
 * Faire Wichtel-Auslosung mit Regeln.
 *
 * Strategie: Zuerst Zurückweisungs-Stichprobe (zufällige Permutation ziehen, bei
 * Regelverstoß verwerfen) – dadurch ist jede erlaubte Verteilung gleich wahrscheinlich.
 * Wenn die Regeln sehr eng sind, folgt eine zufällige Suche mit Rücksetzen, die auch
 * erkennt, dass es gar keine Lösung gibt.
 */

export type DrawInput = {
  participants: string[];
  /** Verbotene Paare als `${giver}>${receiver}` (sich selbst ziehen ist immer verboten). */
  forbidden: Set<string>;
  noMutual: boolean;
  bigCircle: boolean;
  giftsPerPerson: 1 | 2;
  rng?: () => number;
};

export type DrawProblem =
  | { code: "zu-wenige"; min: number }
  | { code: "giver-ohne-optionen"; memberId: string }
  | { code: "receiver-ohne-schenker"; memberId: string }
  | { code: "keine-loesung" };

export type DrawResult = { ok: true; pairs: [string, string][] } | { ok: false; problem: DrawProblem };

export const pairKey = (giver: string, receiver: string) => `${giver}>${receiver}`;

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function draw(input: DrawInput): DrawResult {
  const rng = input.rng ?? Math.random;
  const people = [...new Set(input.participants)];
  const k = input.giftsPerPerson;
  const bigCircle = input.bigCircle && k === 1;
  const allowed = (g: string, r: string) => g !== r && !input.forbidden.has(pairKey(g, r));

  const min = k === 2 ? (input.noMutual ? 5 : 3) : input.noMutual ? 3 : 2;
  if (people.length < min) return { ok: false, problem: { code: "zu-wenige", min } };

  // Schnelle Diagnose: hat jeder genug Möglichkeiten?
  for (const g of people) {
    if (people.filter((r) => allowed(g, r)).length < k)
      return { ok: false, problem: { code: "giver-ohne-optionen", memberId: g } };
  }
  for (const r of people) {
    if (people.filter((g) => allowed(g, r)).length < k)
      return { ok: false, problem: { code: "receiver-ohne-schenker", memberId: r } };
  }

  const valid = (pairs: [string, string][]) => {
    const seen = new Set<string>();
    for (const [g, r] of pairs) {
      if (!allowed(g, r)) return false;
      const key = pairKey(g, r);
      if (seen.has(key)) return false;
      seen.add(key);
    }
    if (input.noMutual) for (const [g, r] of pairs) if (seen.has(pairKey(r, g))) return false;
    return true;
  };

  // 1) Zurückweisungs-Stichprobe (gleichverteilt)
  const attempts = 4000;
  for (let i = 0; i < attempts; i++) {
    let pairs: [string, string][];
    if (bigCircle) {
      const order = shuffle(people, rng);
      pairs = order.map((g, idx) => [g, order[(idx + 1) % order.length]]);
    } else {
      pairs = [];
      for (let round = 0; round < k; round++) {
        const perm = shuffle(people, rng);
        people.forEach((g, idx) => pairs.push([g, perm[idx]]));
      }
    }
    if (valid(pairs)) return { ok: true, pairs };
  }

  // 2) Zufällige Suche mit Rücksetzen
  const found = bigCircle ? searchCircle(people, allowed, input.noMutual, rng) : searchGeneral(people, k, allowed, input.noMutual, rng);
  if (found) return { ok: true, pairs: found };
  return { ok: false, problem: { code: "keine-loesung" } };
}

const STEP_LIMIT = 400_000;

function searchCircle(
  people: string[],
  allowed: (g: string, r: string) => boolean,
  noMutual: boolean,
  rng: () => number,
): [string, string][] | null {
  const n = people.length;
  const start = people[Math.floor(rng() * n)];
  const path = [start];
  const used = new Set([start]);
  let steps = 0;
  const ok = (g: string, r: string) => allowed(g, r) && !(noMutual && n === 2);
  const rec = (): boolean => {
    if (++steps > STEP_LIMIT) return false;
    const last = path[path.length - 1];
    if (path.length === n) return ok(last, start);
    for (const next of shuffle(people, rng)) {
      if (used.has(next) || !ok(last, next)) continue;
      path.push(next);
      used.add(next);
      if (rec()) return true;
      path.pop();
      used.delete(next);
    }
    return false;
  };
  if (!rec()) return null;
  return path.map((g, i) => [g, path[(i + 1) % n]]);
}

function searchGeneral(
  people: string[],
  k: number,
  allowed: (g: string, r: string) => boolean,
  noMutual: boolean,
  rng: () => number,
): [string, string][] | null {
  const given = new Map<string, string[]>(people.map((p) => [p, []]));
  const received = new Map<string, number>(people.map((p) => [p, 0]));
  const pairSet = new Set<string>();
  let steps = 0;

  const options = (g: string) =>
    people.filter(
      (r) =>
        allowed(g, r) &&
        (received.get(r) ?? 0) < k &&
        !pairSet.has(pairKey(g, r)) &&
        !(noMutual && pairSet.has(pairKey(r, g))),
    );

  const rec = (): boolean => {
    if (++steps > STEP_LIMIT) return false;
    // MRV: Schenker mit den wenigsten Möglichkeiten zuerst
    let best: string | null = null;
    let bestOpts: string[] = [];
    for (const g of people) {
      if ((given.get(g) ?? []).length >= k) continue;
      const opts = options(g);
      if (opts.length === 0) return false;
      if (best === null || opts.length < bestOpts.length) {
        best = g;
        bestOpts = opts;
      }
    }
    if (best === null) return true;
    for (const r of shuffle(bestOpts, rng)) {
      given.get(best)!.push(r);
      received.set(r, (received.get(r) ?? 0) + 1);
      pairSet.add(pairKey(best, r));
      if (rec()) return true;
      given.get(best)!.pop();
      received.set(r, (received.get(r) ?? 0) - 1);
      pairSet.delete(pairKey(best, r));
    }
    return false;
  };

  if (!rec()) return null;
  const pairs: [string, string][] = [];
  for (const [g, rs] of given) for (const r of rs) pairs.push([g, r]);
  return pairs;
}

/** Baut die Menge verbotener Paare aus Regeln, Haushalten, Ausschlüssen und Historie. */
export function buildForbidden(opts: {
  participants: { id: string; household: string | null }[];
  households: boolean;
  exclusions: { giverId: string; receiverId: string }[];
  history: { giverId: string; receiverId: string }[];
}): Set<string> {
  const set = new Set<string>();
  if (opts.households) {
    for (const a of opts.participants)
      for (const b of opts.participants) {
        const ha = a.household?.trim().toLowerCase();
        const hb = b.household?.trim().toLowerCase();
        if (a.id !== b.id && ha && ha === hb) set.add(pairKey(a.id, b.id));
      }
  }
  for (const e of opts.exclusions) set.add(pairKey(e.giverId, e.receiverId));
  for (const h of opts.history) set.add(pairKey(h.giverId, h.receiverId));
  return set;
}
