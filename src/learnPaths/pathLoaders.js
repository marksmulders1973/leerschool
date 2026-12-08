// Lazy-loaders voor leerpad-files via Vite's import.meta.glob.
//
// Probleem (audit 2026-05-12): index.js doet eager static imports voor 165+
// paden → één chunk van 5,4 MB ontstaat, of meerdere chunks die toch allemaal
// op page-load worden binnengetrokken. Dit is mobiel-pijn.
//
// Doel: per-pad lazy load zodat alleen het opgevraagde pad over de lijn gaat.
//
// Gebruik:
//   import { getLearnPath, hasLearnPath } from './pathLoaders.js';
//   const path = await getLearnPath('parabolen');  // returnt het default export
//
// QW7 lazy-load STAP 2 voltooid (2026-05-15): id→file mapping uit
// pathManifest.generated.json (build-time gegenereerd via buildPathManifest.mjs).
// Geen eager-resolve meer van alle modules — alleen het opgevraagde pad wordt
// geladen, andere chunks blijven onaangeraakt.

import pathManifest from "./pathManifest.generated.json";

// Vite resolves dit naar object { './parabolen.js': () => import('./parabolen.js'), ... }
// Lazy: modules worden pas geladen wanneer de loader-functie wordt aangeroepen.
//
// Exclusions: niet-pad-files die anders in de bundle terecht komen.
const modules = import.meta.glob(
  ['./*.js{,x}', '!./index.js', '!./index.test.js', '!./examenLookup.js', '!./pathLoaders.js', '!./subjectMapping.js', '!./subjectMapping.test.js', '!./questionPathMap.generated.js'],
  { import: 'default' }
);

// Static id→loader-mapping via manifest. Geen runtime-resolve van alle modules.
const _idToLoader = {};
for (const entry of pathManifest) {
  if (entry.id && entry.file && modules[entry.file]) {
    _idToLoader[entry.id] = modules[entry.file];
  }
}

// Cache van al geresolved paden zodat herhaalde getLearnPath(id)-calls niet
// elke keer opnieuw downloaden.
const _resolved = new Map();

// 🧭 Gemaakte lessen (8 dec 2026, "Leer wat je wilt"): een les die op verzoek is gemaakt staat niet in
// de app zelf maar in de tabel gemaakte_lessen. Het id is "gemaakt-<nummer van de rij>". Zolang de
// maker hem nog niet heeft nagekeken (status 'nieuw') staat dat eerlijk boven de les.
export const GEMAAKT_VOORVOEGSEL = "gemaakt-";
export const isGemaakteLes = (id) => typeof id === "string" && id.startsWith(GEMAAKT_VOORVOEGSEL);
async function laadGemaakteLes(id) {
  const { default: supabase } = await import("../supabase.js");
  const { data, error } = await supabase.from("gemaakte_lessen").select("les, status").eq("id", id.slice(GEMAAKT_VOORVOEGSEL.length)).maybeSingle();
  if (error || !data?.les?.steps?.length) throw new Error("gemaakte les niet gevonden");
  const les = { ...data.les, id };
  if (data.status === "nieuw") {
    les.intro = [les.intro, "Deze les is nieuw gemaakt met de computer en daarna nagekeken door een tweede computer. Zie je toch iets dat niet klopt? Tik dan onder de vraag op \"Klopt er iets niet?\"."].filter(Boolean).join(" ");
  }
  return les;
}

export async function getLearnPath(id) {
  if (_resolved.has(id)) return _resolved.get(id);
  if (isGemaakteLes(id)) {
    const les = await laadGemaakteLes(id);
    _resolved.set(id, les);
    return les;
  }
  const loader = _idToLoader[id];
  if (!loader) return null;
  const data = await loader();
  ruimNietszeggendeHintsOp(data);
  _resolved.set(id, data);
  return data;
}

// Mark 5 okt 2026: "Niet helemaal. Niet." — ruim 1.200 foutmeldingen in de leerpaden zijn alleen
// "Niet." / "Nee." / "Fout.". Die zeggen het kind niets. Leeg maken → elk scherm valt dan terug op
// zijn eigen hulp (het juiste antwoord of "kijk nog eens naar de uitleg").
const NIETSZEGGEND = /^\s*(niet|nee|fout|niet helemaal|helaas)\s*[.!]?\s*$/i;
function ruimNietszeggendeHintsOp(pad) {
  try {
    for (const stap of pad?.steps || []) {
      for (const c of stap.checks || []) {
        if (Array.isArray(c.wrongHints)) c.wrongHints = c.wrongHints.map((h) => (typeof h === "string" && NIETSZEGGEND.test(h) ? null : h));
      }
    }
  } catch { /* data-vorm onbekend: laat staan */ }
}

export function hasLearnPath(id) {
  return Object.prototype.hasOwnProperty.call(_idToLoader, id);
}

// Voor consumers die alle ID's willen (lijsten/zoeken) zonder full data te
// laden. Sync — uit manifest, geen async nodig.
export function listLearnPathIds() {
  return Object.keys(_idToLoader);
}
