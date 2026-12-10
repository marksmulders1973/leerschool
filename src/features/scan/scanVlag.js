// 📷 Scan je huiswerk — proefvlag (Mark 11 nov 2026).
// Begon als proef op apparaten waar hij was aangezet; staat sinds de avond van 11 nov voor iedereen aan.
// De schakelaar blijft: VOOR_IEDEREEN op false zet de knop in één regel terug naar "alleen met de link".
//   aanzetten:  leerkwartier.app/scan-huiswerk?scan=1
//   uitzetten:  leerkwartier.app/?scan=0
// Voor iedereen aanzetten = hieronder VOOR_IEDEREEN op true zetten.
const SLEUTEL = "lk_scan_aan";
const VOOR_IEDEREEN = true; // 11 nov 2026 (Mark): knop voor iedereen, vier gratis proefscans, daarna het Familie-pakket

function leesUrl() {
  if (typeof window === "undefined") return;
  try {
    const v = new URLSearchParams(window.location.search).get("scan");
    if (v === "1") localStorage.setItem(SLEUTEL, "1");
    if (v === "0") localStorage.removeItem(SLEUTEL);
  } catch { /* privévenster zonder opslag: dan alleen via de link zelf */ }
}
leesUrl();

export function scanZichtbaar() {
  if (VOOR_IEDEREEN) return true;
  try {
    if (localStorage.getItem(SLEUTEL) === "1") return true;
    return new URLSearchParams(window.location.search).get("scan") === "1";
  } catch { return false; }
}

// 🧭 Leer wat je wilt (Mark 8 dec 2026): een onderwerp typen → bestaande les of een nieuw gemaakte les.
// Begon 8 dec als proef op apparaten waar hij was aangezet; staat sinds 10 dec 2026 voor iedereen aan
// (Mark: "doe 1 en 2": voor iedereen én vindbaar via de zoekbalken, zie MaakLesKnop.jsx).
// De schakelaar blijft: LES_VOOR_IEDEREEN op false zet hem in één regel terug naar "alleen met de link".
//   aanzetten:  leerkwartier.app/scan-huiswerk?les=1
//   uitzetten:  leerkwartier.app/?les=0
const LES_SLEUTEL = "lk_les_aan";
const LES_VOOR_IEDEREEN = true;
(function leesLesUrl() {
  if (typeof window === "undefined") return;
  try {
    const v = new URLSearchParams(window.location.search).get("les");
    if (v === "1") localStorage.setItem(LES_SLEUTEL, "1");
    if (v === "0") localStorage.removeItem(LES_SLEUTEL);
  } catch { /* privévenster zonder opslag */ }
})();
export function lesZichtbaar() {
  if (LES_VOOR_IEDEREEN) return true;
  try {
    if (localStorage.getItem(LES_SLEUTEL) === "1") return true;
    return new URLSearchParams(window.location.search).get("les") === "1";
  } catch { return false; }
}
