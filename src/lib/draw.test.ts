import { describe, expect, it } from "vitest";
import { buildForbidden, draw, pairKey } from "./draw";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

function check(pairs: [string, string][], people: string[], k: number, forbidden = new Set<string>()) {
  const giv = new Map<string, number>();
  const rec = new Map<string, number>();
  const set = new Set<string>();
  for (const [g, r] of pairs) {
    expect(g).not.toBe(r);
    expect(forbidden.has(pairKey(g, r))).toBe(false);
    expect(set.has(pairKey(g, r))).toBe(false);
    set.add(pairKey(g, r));
    giv.set(g, (giv.get(g) ?? 0) + 1);
    rec.set(r, (rec.get(r) ?? 0) + 1);
  }
  for (const p of people) {
    expect(giv.get(p)).toBe(k);
    expect(rec.get(p)).toBe(k);
  }
  return set;
}

describe("draw", () => {
  it("lost eine einfache Runde ohne Selbstziehen", () => {
    const people = ids(6);
    for (let i = 0; i < 200; i++) {
      const res = draw({ participants: people, forbidden: new Set(), noMutual: false, bigCircle: false, giftsPerPerson: 1 });
      expect(res.ok).toBe(true);
      if (res.ok) check(res.pairs, people, 1);
    }
  });

  it("beachtet Haushalte, Ausschlüsse und Vorjahre", () => {
    const participants = [
      { id: "anna", household: "Müller" },
      { id: "ben", household: "müller " },
      { id: "carla", household: "Schmidt" },
      { id: "dirk", household: "Schmidt" },
      { id: "eva", household: null },
      { id: "fritz", household: null },
    ];
    const forbidden = buildForbidden({
      participants,
      households: true,
      exclusions: [{ giverId: "eva", receiverId: "fritz" }],
      history: [{ giverId: "anna", receiverId: "carla" }],
    });
    expect(forbidden.has("anna>ben")).toBe(true);
    expect(forbidden.has("ben>anna")).toBe(true);
    for (let i = 0; i < 300; i++) {
      const res = draw({ participants: participants.map((p) => p.id), forbidden, noMutual: true, bigCircle: false, giftsPerPerson: 1 });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const set = check(res.pairs, participants.map((p) => p.id), 1, forbidden);
      for (const [g, r] of res.pairs) expect(set.has(pairKey(r, g))).toBe(false);
    }
  });

  it("bildet einen großen Kreis", () => {
    const people = ids(7);
    for (let i = 0; i < 100; i++) {
      const res = draw({ participants: people, forbidden: new Set(), noMutual: false, bigCircle: true, giftsPerPerson: 1 });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      check(res.pairs, people, 1);
      const next = new Map(res.pairs);
      let cur = people[0];
      const seen = new Set<string>();
      for (let s = 0; s < people.length; s++) {
        seen.add(cur);
        cur = next.get(cur)!;
      }
      expect(seen.size).toBe(people.length);
      expect(cur).toBe(people[0]);
    }
  });

  it("vergibt zwei Wichtel pro Person", () => {
    const people = ids(6);
    for (let i = 0; i < 100; i++) {
      const res = draw({ participants: people, forbidden: new Set(), noMutual: true, bigCircle: false, giftsPerPerson: 2 });
      expect(res.ok).toBe(true);
      if (res.ok) check(res.pairs, people, 2);
    }
  });

  it("findet auch bei engen Regeln eine Lösung über die Suche", () => {
    // Jeder darf nur seinen rechten Nachbarn ziehen → genau eine Lösung
    const people = ids(9);
    const forbidden = new Set<string>();
    people.forEach((g, i) =>
      people.forEach((r, j) => {
        if (j !== (i + 1) % people.length) forbidden.add(pairKey(g, r));
      }),
    );
    const res = draw({ participants: people, forbidden, noMutual: false, bigCircle: false, giftsPerPerson: 1 });
    expect(res.ok).toBe(true);
    if (res.ok) check(res.pairs, people, 1, forbidden);
  });

  it("meldet unlösbare Regeln verständlich", () => {
    expect(draw({ participants: ["a"], forbidden: new Set(), noMutual: false, bigCircle: false, giftsPerPerson: 1 })).toEqual({
      ok: false,
      problem: { code: "zu-wenige", min: 2 },
    });
    const forbidden = new Set(["a>b", "a>c"]);
    expect(draw({ participants: ["a", "b", "c"], forbidden, noMutual: false, bigCircle: false, giftsPerPerson: 1 })).toEqual({
      ok: false,
      problem: { code: "giver-ohne-optionen", memberId: "a" },
    });
    // b und c dürfen nur a ziehen → keine Lösung
    const f2 = new Set(["b>c", "c>b"]);
    const res = draw({ participants: ["a", "b", "c"], forbidden: f2, noMutual: false, bigCircle: false, giftsPerPerson: 1 });
    expect(res.ok).toBe(false);
  });

  it("ist annähernd gleichverteilt", () => {
    const people = ids(4);
    const counts = new Map<string, number>();
    const N = 9000;
    for (let i = 0; i < N; i++) {
      const res = draw({ participants: people, forbidden: new Set(), noMutual: false, bigCircle: false, giftsPerPerson: 1 });
      if (!res.ok) throw new Error("fail");
      const key = res.pairs.map(([g, r]) => `${g}${r}`).sort().join(",");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    // 4 Personen haben 9 Derangements
    expect(counts.size).toBe(9);
    for (const c of counts.values()) expect(Math.abs(c - N / 9)).toBeLessThan(N / 9 * 0.15);
  });
});
