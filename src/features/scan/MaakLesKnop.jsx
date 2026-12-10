// 🧭 Leer wat je wilt, vindbaar via de zoekbalken (Mark 10 dec 2026: "die balk waarin je kunt opgeven
// waarover je wilt leren, die vond ik niet"). Onder de zoekresultaten staat één knop die het getypte
// onderwerp meeneemt naar het scherm waar de les gezocht of gemaakt wordt (ScanHuiswerk.jsx).
// Het onderwerp reist mee in sessionStorage: zo staat het niet in het adres en niet in een meetpunt.
import { lesZichtbaar } from "./scanVlag.js";
import { track } from "../../utils.js";

export const LES_ONDERWERP = "lk_les_onderwerp";

/** Het onderwerp dat de zoekbalk meegaf (of via ?onderwerp= in het adres), anders "". */
export function leesMeegegevenOnderwerp() {
  try {
    const uitAdres = new URLSearchParams(window.location.search).get("onderwerp");
    const tekst = uitAdres || sessionStorage.getItem(LES_ONDERWERP) || "";
    return String(tekst).trim().slice(0, 80);
  } catch { return ""; }
}
export function wisMeegegevenOnderwerp() {
  try { sessionStorage.removeItem(LES_ONDERWERP); } catch { /* */ }
}

/**
 * zoek = wat er in de zoekbalk staat · plek = welke zoekbalk (voor de meting) · leeg = de zoekbalk vond niets
 */
export default function MaakLesKnop({ zoek, plek, leeg = false }) {
  const onderwerp = String(zoek || "").trim().slice(0, 80);
  if (onderwerp.length < 3 || !lesZichtbaar()) return null;
  const ga = () => {
    try { track("les_zoekbalk_klik", { plek, leeg: leeg ? 1 : 0 }); } catch { /* */ }
    try { sessionStorage.setItem(LES_ONDERWERP, onderwerp); } catch { /* */ }
    try { window.location.assign("/scan-huiswerk"); } catch { /* */ }
  };
  return (
    <button type="button" onClick={ga} data-testid="maak-les-knop"
      style={{
        width: "100%", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 12,
        minHeight: 56, background: "rgba(34,197,94,0.12)", border: "2px solid #22c55e", borderRadius: 12,
        padding: "10px 14px", marginTop: 12, marginBottom: 12, color: "inherit", fontFamily: "inherit",
      }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15, overflowWrap: "anywhere" }}>Maak een les over “{onderwerp}”</span>
        <span style={{ display: "block", fontSize: 12.5, opacity: 0.85, lineHeight: 1.4 }}>
          {leeg ? "Niets gevonden? We zoeken een les of maken er één voor je." : "Staat het er niet bij? We zoeken een les of maken er één voor je."}
        </span>
      </span>
      <span aria-hidden="true" style={{ fontWeight: 800 }}>→</span>
    </button>
  );
}
