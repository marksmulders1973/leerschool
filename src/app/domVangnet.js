// 🛟 Vangnet voor een pagina die van buitenaf is aangepast (15 dec 2026).
//
// Aanleiding: op 11 dec viel het startscherm om bij een ouder met de melding
// "Failed to execute 'removeChild' on 'Node': The node to be removed is not a child of this node".
// Die fout ontstaat als iets buiten de app de pagina verbouwt, meestal de vertaalfunctie van de
// browser (Chrome/Samsung "pagina vertalen") of een extensie: die vervangt tekst door eigen
// elementen, en als de app daarna zijn oude tekst wil weghalen, staat die er niet meer.
// Gevolg was het hele scherm op "Iets ging mis".
//
// Dit is de bekende oplossing uit de React-gemeenschap (facebook/react#11538): weghalen of
// invoegen ten opzichte van een element dat niet meer op zijn plek staat slaan we over in
// plaats van te laten ontploffen. In het ergste geval blijft er een vertaald woord staan; het
// scherm blijft werken. Eén keer per sessie gaat er een meetpunt `dom_hersteld` weg, zodat te
// zien is hoe vaak dit voorkomt (het telt niet als omgevallen scherm).
import { track } from "../utils.js";

let gemeld = false;
function meld(soort) {
  if (gemeld) return;
  gemeld = true;
  try {
    const r = track("dom_hersteld", { soort });
    if (r && typeof r.catch === "function") r.catch(() => {});
  } catch { /* meten mag nooit zelf iets stukmaken */ }
}

/** Zet het vangnet op een Node-klasse (standaard die van de browser). Geeft true als het is gezet. */
export function zetDomVangnet(NodeKlasse = typeof Node === "function" ? Node : null) {
  const proto = NodeKlasse?.prototype;
  if (!proto || proto.__lkVangnet) return false;
  const echtWeg = proto.removeChild;
  const echtVoor = proto.insertBefore;
  proto.removeChild = function removeChild(kind) {
    if (kind && kind.parentNode !== this) {
      meld("removeChild");
      return kind;
    }
    return echtWeg.apply(this, arguments);
  };
  proto.insertBefore = function insertBefore(nieuw, voor) {
    if (voor && voor.parentNode !== this) {
      meld("insertBefore");
      return nieuw;
    }
    return echtVoor.apply(this, arguments);
  };
  Object.defineProperty(proto, "__lkVangnet", { value: true, enumerable: false });
  return true;
}
