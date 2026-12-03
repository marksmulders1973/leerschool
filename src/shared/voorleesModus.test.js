// Voorlezen vanzelf aan voor groep 3 en lager (3 dec 2026).
import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../utils.js", () => ({ huidigeKindGroep: () => globalThis.__groep ?? null }));
vi.mock("./spraakTekst.js", () => ({ spreekMetMeelezen: () => () => {} }));
vi.mock("./klanken.js", () => ({ spreekMetKlanken: () => () => {}, klankStandAan: () => false }));

import { voorleesAltijd, zetVoorleesAltijd, kindIsJong, groepVanKind } from "./voorleesModus.js";

function maakOpslag() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

beforeEach(() => {
  globalThis.localStorage = maakOpslag();
  globalThis.window = { dispatchEvent: () => {}, speechSynthesis: null };
  globalThis.CustomEvent = class { constructor(n, o) { this.type = n; this.detail = o?.detail; } };
  globalThis.__groep = null;
});

describe("groep van het kind", () => {
  it("leest de groep uit het gekozen profiel", () => {
    globalThis.__groep = "groep3";
    expect(groepVanKind()).toBe(3);
    expect(kindIsJong()).toBe(true);
  });
  it("klas 3 van de middelbare school is geen groep 3", () => {
    globalThis.__groep = "klas3";
    expect(groepVanKind()).toBe(null);
    expect(kindIsJong()).toBe(false);
  });
  it("valt terug op de opgeslagen gebruiker", () => {
    localStorage.setItem("ls_user", JSON.stringify({ level: "groep 2" }));
    expect(groepVanKind()).toBe(2);
    localStorage.setItem("ls_user", JSON.stringify({ level: "3", schoolType: "havo" }));
    expect(groepVanKind()).toBe(null);
  });
  it("groep 4 is niet jong voor vanzelf voorlezen, wel voor de schakelaar", () => {
    globalThis.__groep = "groep4";
    expect(kindIsJong()).toBe(false);
    expect(kindIsJong(4)).toBe(true);
  });
  it("geen groep bekend = niet jong", () => {
    expect(kindIsJong()).toBe(false);
  });
});

describe("voorlees-stand", () => {
  it("staat vanzelf aan voor groep 3, uit voor groep 6", () => {
    globalThis.__groep = "groep3";
    expect(voorleesAltijd()).toBe(true);
    globalThis.__groep = "groep6";
    expect(voorleesAltijd()).toBe(false);
  });
  it("uitzetten bij een jong kind blijft uit, en weer aanzetten werkt", () => {
    globalThis.__groep = "groep3";
    zetVoorleesAltijd(false);
    expect(voorleesAltijd()).toBe(false);
    zetVoorleesAltijd(true);
    expect(voorleesAltijd()).toBe(true);
  });
  it("aanzetten bij een jong kind zet het niet aan voor een oudere zus op hetzelfde toestel", () => {
    globalThis.__groep = "groep3";
    zetVoorleesAltijd(false);
    zetVoorleesAltijd(true);
    globalThis.__groep = "groep7";
    expect(voorleesAltijd()).toBe(false);
  });
  it("de vaste stand van een ouder kind (nieuwkomers) werkt zoals eerst", () => {
    globalThis.__groep = "groep7";
    zetVoorleesAltijd(true);
    expect(voorleesAltijd()).toBe(true);
    zetVoorleesAltijd(false);
    expect(voorleesAltijd()).toBe(false);
  });
  it("uitzetten bij een jong kind haalt ook een oude vaste stand weg", () => {
    localStorage.setItem("lk_voorlees_altijd", "1");
    globalThis.__groep = "groep3";
    zetVoorleesAltijd(false);
    expect(voorleesAltijd()).toBe(false);
  });
});
