// "Leer wat je wilt": de twee poorten tussen het AI-werk en het kinderscherm.
// controleerIndeling() laat alleen bestaande eigen lessen en nette sleutels door;
// bouwLes() laat alleen delen en vragen door die de nakijker heeft goedgekeurd.
import { describe, it, expect } from "vitest";
import { controleerIndeling, bouwLes, maakSleutel } from "../../../api/maak-les.js";
import CATALOGUS from "../../../api/_lib/scanCatalogus.generated.js";

const uitleg = "Heel lang geleden waren er nog geen winkels en geen boerderijen. Mensen zochten elke dag zelf hun eten. Ze jaagden op dieren en plukten bessen en noten.";
const vraag = (n, goed = 1) => ({ q: `Vraag nummer ${n} over de uitleg?`, opties: ["optie a", "optie b", "optie c", "optie d"], goed, waarom: "Dat staat in de uitleg." });
const deel = (t) => ({ titel: t, uitleg, vragen: [vraag(1, 0), vraag(2, 1), vraag(3, 2)] });
const goedOordeel = (n) => ({ veilig: true, delen: Array.from({ length: n }, (_, i) => ({ i, klopt: true, niveau_ok: true, vragen: [{ v: 0, juist: "A", eenduidig: true, taal_ok: true }, { v: 1, juist: "B", eenduidig: true, taal_ok: true }, { v: 2, juist: "C", eenduidig: true, taal_ok: true }] })) });
const meta = { titel: "Jagers en verzamelaars", vak: "geschiedenis", band: "groep5-6" };
const ruw = () => ({ intro: "Je leert hoe mensen vroeger aan eten kwamen.", delen: [deel("Zoeken naar eten"), deel("Rondtrekken"), deel("Gereedschap")] });

describe("maak-les: maakSleutel", () => {
  it("maakt een nette sleutel", () => {
    expect(maakSleutel("Jagers & Verzamelaars!")).toBe("jagers-verzamelaars");
    expect(maakSleutel("  Egypte: farao's  ")).toBe("egypte-farao-s");
    expect(maakSleutel("")).toBe("");
  });
});

describe("maak-les: controleerIndeling", () => {
  it("onzin of een onbekende soort → niet", () => {
    for (const r of [null, "x", {}, { soort: "anders", titel: "Vulkanen" }, { soort: "les", titel: "" }]) expect(controleerIndeling(r).soort).toBe("niet");
  });
  it("een les die niet bestaat valt weg, de sleutel wordt opgeschoond", () => {
    const u = controleerIndeling({ soort: "les", titel: "Vulkanen", sleutel: "De Vulkanen!!", vak: "onzin", eigen_les: "bestaat-niet", onderdeel: 3 });
    expect(u).toEqual({ soort: "les", titel: "Vulkanen", sleutel: "de-vulkanen", vak: "wereldorientatie", eigenLes: null, onderdeel: null });
  });
  it("een bestaande eigen les blijft, het onderdeel valt binnen de les", () => {
    const l = CATALOGUS[0];
    const u = controleerIndeling({ soort: "les", titel: "Iets", sleutel: "iets", vak: "taal", eigen_les: l.id, onderdeel: 99 });
    expect(u.eigenLes).toBe(l.id);
    expect(u.onderdeel).toBe(1);
  });
  it("een sleutel van een al gemaakte les wordt letterlijk overgenomen", () => {
    expect(controleerIndeling({ soort: "les", titel: "Steentijd", sleutel: "jagers-en-verzamelaars" }, ["jagers-en-verzamelaars"]).sleutel).toBe("jagers-en-verzamelaars");
  });
  it("een grof woord als onderwerp → niet", () => {
    expect(controleerIndeling({ soort: "les", titel: "porno", sleutel: "porno" }).soort).toBe("niet");
  });
});

describe("maak-les: bouwLes", () => {
  it("alles goedgekeurd → les met het goede antwoord op de goede plek", () => {
    const les = bouwLes(ruw(), goedOordeel(3), meta);
    expect(les.steps).toHaveLength(3);
    expect(les.chapters.map((c) => c.letter)).toEqual(["A", "B", "C"]);
    expect(les.title).toBe("Jagers en verzamelaars");
    const c = les.steps[0].checks;
    expect(c).toHaveLength(3);
    expect(c[0].options[c[0].answer]).toBe("optie a");
    expect(c[1].options[c[1].answer]).toBe("optie b");
    expect(c[2].options[c[2].answer]).toBe("optie c");
  });
  it("niet veilig, geen oordeel of onzin → geen les", () => {
    expect(bouwLes(ruw(), { ...goedOordeel(3), veilig: false }, meta)).toBeNull();
    expect(bouwLes(ruw(), null, meta)).toBeNull();
    expect(bouwLes(null, goedOordeel(3), meta)).toBeNull();
    expect(bouwLes(ruw(), { veilig: true }, meta)).toBeNull();
  });
  it("een deel waarvan de uitleg niet klopt valt weg", () => {
    const o = goedOordeel(3);
    o.delen[1].klopt = false;
    const les = bouwLes(ruw(), o, meta);
    expect(les.steps.map((s) => s.title)).toEqual(["Zoeken naar eten", "Gereedschap"]);
    expect(les.chapters.map((c) => [c.from, c.to])).toEqual([[0, 0], [1, 1]]);
  });
  it("een vraag waar de nakijker een ander antwoord vindt valt weg", () => {
    const o = goedOordeel(3);
    o.delen[0].vragen[0].juist = "D";
    expect(bouwLes(ruw(), o, meta).steps[0].checks).toHaveLength(2);
  });
  it("te weinig over → geen les", () => {
    const o = goedOordeel(3);
    o.delen[0].klopt = false;
    o.delen[1].niveau_ok = false;
    expect(bouwLes(ruw(), o, meta)).toBeNull();
  });
  it("dubbele opties of een grof woord → die vraag valt weg", () => {
    const r = ruw();
    r.delen[0].vragen[0].opties = ["a", "a", "b", "c"];
    r.delen[0].vragen[1].q = "Wat is porno voor iets?";
    expect(bouwLes(r, goedOordeel(3), meta).steps.map((s) => s.title)).toEqual(["Rondtrekken", "Gereedschap"]);
  });
});
