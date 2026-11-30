import { describe, it, expect } from "vitest";
import { accountMagToestelZetten, magAccountOverschrijven, lokaleProfielen } from "./profielKeuze.js";

const opslag = (obj) => ({ getItem: (k) => (k in obj ? obj[k] : null) });

describe("lokaleProfielen", () => {
  it("telt de namen op het toestel, zonder de naamloze speler", () => {
    expect(lokaleProfielen(opslag({ lk_namen: JSON.stringify(["Noor", "speler", "Sem", ""]) }))).toEqual(["Noor", "Sem"]);
  });
  it("geeft een lege lijst bij kapotte of ontbrekende opslag", () => {
    expect(lokaleProfielen(opslag({ lk_namen: "{kapot" }))).toEqual([]);
    expect(lokaleProfielen(opslag({}))).toEqual([]);
  });
});

describe("accountMagToestelZetten", () => {
  it("volgt het account op een toestel zonder gekozen naam", () => {
    expect(accountMagToestelZetten({ userId: "a", lokaleNaam: "", laatsteAccount: "a", aantalProfielen: 0 })).toBe(true);
  });
  it("volgt het account als iemand anders inlogt dan de vorige keer", () => {
    expect(accountMagToestelZetten({ userId: "b", lokaleNaam: "Noor", laatsteAccount: "a", aantalProfielen: 3 })).toBe(true);
  });
  it("houdt het gekozen profiel bij hetzelfde account (inlogsleutel ververst, tabblad terug in beeld)", () => {
    expect(accountMagToestelZetten({ userId: "a", lokaleNaam: "Noor", laatsteAccount: "a", aantalProfielen: 3 })).toBe(false);
    expect(accountMagToestelZetten({ userId: "a", lokaleNaam: "Noor", laatsteAccount: "a", aantalProfielen: 1 })).toBe(false);
  });
  it("toestel van vóór deze regel: houdt het profiel bij meerdere profielen, volgt anders nog één keer het account", () => {
    expect(accountMagToestelZetten({ userId: "a", lokaleNaam: "Noor", laatsteAccount: null, aantalProfielen: 3 })).toBe(false);
    expect(accountMagToestelZetten({ userId: "a", lokaleNaam: "Noor", laatsteAccount: null, aantalProfielen: 1 })).toBe(true);
  });
  it("doet niets zonder account", () => {
    expect(accountMagToestelZetten({ userId: null, lokaleNaam: "", laatsteAccount: null })).toBe(false);
  });
});

describe("magAccountOverschrijven", () => {
  it("schrijft altijd als er nog geen rij is", () => {
    expect(magAccountOverschrijven({ bestaand: null, naam: "Noor", rol: "leerling", aantalProfielen: 3 })).toBe(true);
  });
  it("het geval van 25 nov: account van een ouder, kind past de groep aan → niet overschrijven", () => {
    expect(magAccountOverschrijven({ bestaand: { display_name: null, role: "ouder" }, naam: "Jongste", rol: "leerling", aantalProfielen: 3 })).toBe(false);
  });
  it("een ouder die zelf de rol omzet mag dat", () => {
    expect(magAccountOverschrijven({ bestaand: { display_name: "Anna", role: "ouder" }, naam: "Anna", rol: "leerling", aantalProfielen: 1, rolBewust: true })).toBe(true);
  });
  it("een ouder die het eigen profiel opslaat mag dat", () => {
    expect(magAccountOverschrijven({ bestaand: { display_name: null, role: "ouder" }, naam: "Anna", rol: "ouder", aantalProfielen: 4 })).toBe(true);
  });
  it("meerdere profielen: het account blijft bij de naam die het had", () => {
    const bestaand = { display_name: "Noor", role: "leerling" };
    expect(magAccountOverschrijven({ bestaand, naam: "Sem", rol: "leerling", aantalProfielen: 2 })).toBe(false);
    expect(magAccountOverschrijven({ bestaand, naam: "noor ", rol: "leerling", aantalProfielen: 2 })).toBe(true);
  });
  it("meerdere profielen: hernoemen van het profiel van het account mag", () => {
    expect(magAccountOverschrijven({ bestaand: { display_name: "Noor", role: "leerling" }, naam: "Nora", rol: "leerling", aantalProfielen: 3, vorigeNaam: "Noor" })).toBe(true);
    expect(magAccountOverschrijven({ bestaand: { display_name: "Noor", role: "leerling" }, naam: "Simon", rol: "leerling", aantalProfielen: 3, vorigeNaam: "Sem" })).toBe(false);
  });
  it("één profiel op het toestel: gedrag als voorheen", () => {
    expect(magAccountOverschrijven({ bestaand: { display_name: "Noor", role: "leerling" }, naam: "Nora", rol: "leerling", aantalProfielen: 1 })).toBe(true);
  });
});
