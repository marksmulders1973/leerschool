import { describe, it, expect } from "vitest";
import pathManifest from "../../learnPaths/pathManifest.generated.json";
import { parseGroep, kiesStartPaden, verweefVragen, voegVragenSamen, START_VAKKEN } from "./startKwartier.js";

describe("parseGroep", () => {
  it("leest losse cijfers en groep-strings", () => {
    expect(parseGroep("5")).toBe(5);
    expect(parseGroep(8)).toBe(8);
    expect(parseGroep("groep3")).toBe(3);
    expect(parseGroep("groep 7")).toBe(7);
  });
  it("geeft null voor VO en onzin", () => {
    expect(parseGroep("klas2")).toBeNull();
    expect(parseGroep("havo3")).toBeNull();
    expect(parseGroep("")).toBeNull();
    expect(parseGroep(null)).toBeNull();
    expect(parseGroep("groep12")).toBeNull();
  });
});

describe("kiesStartPaden", () => {
  const ids = new Set(pathManifest.map((p) => p.id));
  it("kiest voor elke groep alleen bestaande paden", () => {
    for (let g = 1; g <= 8; g++) {
      const paden = kiesStartPaden(String(g));
      expect(paden.length).toBeGreaterThanOrEqual(2);
      for (const id of paden) expect(ids.has(id), `${id} (groep ${g}) ontbreekt in manifest`).toBe(true);
    }
  });
  it("vak-knoppen: per vak en groep alleen bestaande paden", () => {
    for (const vak of START_VAKKEN) {
      for (let g = 1; g <= 8; g++) {
        const paden = kiesStartPaden(String(g), vak);
        expect(paden.length, `${vak} groep ${g}`).toBeGreaterThanOrEqual(1);
        for (const id of paden) expect(ids.has(id), `${id} (${vak}, groep ${g}) ontbreekt in manifest`).toBe(true);
      }
    }
  });
  it("Doorstroomtoets = altijd de groep 8-paden; onbekend vak = gewone mix", () => {
    expect(kiesStartPaden("7", "doorstroomtoets")).toEqual(kiesStartPaden("8"));
    expect(kiesStartPaden("6", "bestaatniet")).toEqual(kiesStartPaden("6"));
  });
  it("valt terug op groep 6 bij onbekend niveau", () => {
    expect(kiesStartPaden(undefined)).toEqual(kiesStartPaden("6"));
  });
});

describe("verweefVragen", () => {
  it("wisselt om-en-om per pad tot het aantal", () => {
    const r = verweefVragen([["r1", "r2"], ["t1", "t2"], ["l1"]], 5);
    expect(r).toEqual(["r1", "t1", "l1", "r2", "t2"]);
  });
  it("stopt netjes als paden leeg zijn", () => {
    expect(verweefVragen([[], ["t1"]], 5)).toEqual(["t1"]);
    expect(verweefVragen([[], []], 5)).toEqual([]);
  });
});

describe("voegVragenSamen", () => {
  const v = (pathId, q) => ({ pathId, q });
  const a1 = v("a", "1"), a2 = v("a", "2"), b1 = v("b", "1"), b2 = v("b", "2"), c1 = v("c", "1");
  const alles = [a1, b1, c1, a2, b2];
  it("neemt de volledige lijst als er nog niets stond", () => {
    expect(voegVragenSamen(null, alles, 0)).toEqual(alles);
    expect(voegVragenSamen([a1, a2], alles, 0)).toEqual(alles);
  });
  it("wisselt de vraag die het kind nu ziet nooit om", () => {
    const r = voegVragenSamen([a1, a2], alles, 1);
    expect(r[1]).toBe(a2);
    expect(r).toEqual([a1, a2, b1, c1, b2]);
  });
  it("met opwarmvraag blijft de volgorde gelijk aan de volledige lijst", () => {
    const o = v(null, "op");
    expect(voegVragenSamen([o, a1, a2], [o, ...alles], 1)).toEqual([o, ...alles]);
  });
});
