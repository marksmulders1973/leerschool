// Eén account, meerdere profielen op één toestel (30 nov 2026).
//
// Aanleiding: een moeder logde in en maakte drie kindprofielen aan. Het account op de server onthoudt
// maar één naam en één groep. Twee dingen gingen mis:
//   1. De groep aanpassen schreef de naam van het kind dat toevallig actief was in het account.
//   2. Bij elke inlogmelding (ook het verversen van de inlogsleutel, ongeveer elk uur) zette de app
//      het toestel terug op die ene naam. Midden in een oefening sprong het profiel naar een zusje.
//
// De regels staan hier als losse functies zonder React of Supabase, zodat ze te testen zijn.

/** Het account dat het laatst op dit toestel is toegepast. */
export const LAATSTE_ACCOUNT_KEY = "lk_auth_laatste";

const VOLWASSEN_ROLLEN = ["ouder", "teacher", "leerkracht"];

const klein = (s) => String(s || "").trim().toLowerCase();

/** Namen van de profielen op dit toestel (zonder de naamloze "speler"). */
export function lokaleProfielen(opslag) {
  try {
    const bron = opslag || localStorage;
    const lijst = JSON.parse(bron.getItem("lk_namen") || "[]");
    if (!Array.isArray(lijst)) return [];
    return lijst.filter((x) => klein(x) && klein(x) !== "speler");
  } catch {
    return [];
  }
}

/**
 * Mag het account (naam, groep, rol van de server) het toestel zetten?
 *
 * Ja bij een toestel zonder gekozen naam, en bij een ander account dan de vorige keer (iemand logt
 * hier voor het eerst in). Nee bij hetzelfde account: dan is wat op het toestel gekozen is leidend,
 * ook als de inlogsleutel ververst of het tabblad weer in beeld komt.
 *
 * `laatsteAccount` ontbreekt op toestellen die al ingelogd waren vóór deze regel bestond. Daar houden
 * we het toestel aan als er meer dan één profiel op staat (dat is precies de groep die last had), en
 * volgen we anders nog één keer het account, zoals het altijd ging.
 */
export function accountMagToestelZetten({ userId, lokaleNaam, laatsteAccount, aantalProfielen = 0 }) {
  if (!userId) return false;
  if (!klein(lokaleNaam)) return true;
  if (laatsteAccount) return laatsteAccount !== userId;
  return aantalProfielen < 2;
}

/**
 * Mag dit profiel (naam, groep, rol) over het account op de server heen geschreven worden?
 *
 * - Een account van een ouder of leerkracht wordt niet stil een leerling; alleen als iemand zelf de
 *   rol omzet (`rolBewust`).
 * - Staan er meerdere profielen op het toestel, dan blijft het account bij de naam die het al had.
 *   Hernoemen van juist dat profiel mag wel (`vorigeNaam`).
 */
export function magAccountOverschrijven({ bestaand, naam, rol, aantalProfielen = 0, vorigeNaam, rolBewust = false }) {
  if (!bestaand) return true;
  if (!rolBewust && VOLWASSEN_ROLLEN.includes(bestaand.role) && !VOLWASSEN_ROLLEN.includes(rol)) return false;
  const oud = klein(bestaand.display_name);
  if (!oud || oud === klein(naam)) return true;
  if (vorigeNaam && oud === klein(vorigeNaam)) return true;
  return aantalProfielen < 2;
}
