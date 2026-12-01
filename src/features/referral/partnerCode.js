// 🤲 Partner-codes (Mark 10 jul 2026): voedselbanken, Stichtingen Leergeld en
// bibliotheken delen een flyer met QR-code → leerkwartier.app/?partner=CODE.
// De code geeft het gezin de garantie "gratis Familie-niveau tot en met de
// Doorstroomtoets 2027" (vlag lokaal; ingelost bij de lancering jan 2027 —
// prijsplan-besluit Mark 2026-07-25: partner-code = Familie gratis) en maakt
// per partner meetbaar of de flyer werkt:
//   - event `partner_bezoek` = iemand landde via de QR/link (met de code)
//   - event `partner_actief` = diegene is écht gaan oefenen (na 3 antwoorden)
// Limiet (Mark 10 jul): elke code heeft max_uses plekken (standaard 50) in de
// partner_codes-tabel; de RPC claim_partner_plek claimt er atomisch één op het
// moment van activatie — niet bij de scan, anders branden nieuwsgierige scans
// de plekken op. Vol = ZACHTE landing: app blijft gewoon werken (2026 is
// gratis), alleen de 2027-garantie is op; event partner_vol waarschuwt Mark.
// LET OP: ?code= is bezet door quiz-deelcodes (App.jsx), daarom ?partner=.

import supabase from "../../supabase.js";
import { track } from "../../utils.js";
import { getBron } from "../tracking/bron.js";

// 📬 Nieuwsbrief-codes (Mark 10 sep 2026, "ja idee 1"): een partner die ons
// aanbod in een nieuwsbrief zet linkt naar de kale homepage met een utm-tag,
// niet naar ?partner=CODE. Op dag 1 van de Kinderhulp-nieuwsbrief tikten 7
// mensen de code handmatig over en haakten er 5 af. Daarom: utm_source →
// partner-code, zodat de nieuwsbrief-lezer hetzelfde ere-scherm en dezelfde
// gratis-belofte krijgt als een QR-scanner, zonder overtypen. Mark: "niemand
// gebruikt die code zomaar, kan geen kwaad" — de code is toch ongelimiteerd.
// De bron blijft `deel:<utm>` (bron.js), zodat nieuwsbrief en flyer apart
// telbaar blijven; het event partner_bezoek krijgt via:'nieuwsbrief'.
// Regels: utm_source (verplicht) + optioneel een woord dat in utm_campaign
// moet staan. Elke partner houdt zijn EIGEN code (Mark 10 sep: "kan er
// variatie in?") — nieuwe nieuwsbrief-partner = nieuwe regel met zijn code.
// Partners die ons tekstblokje gebruiken linken sowieso al naar
// ?partner=EIGENCODE; deze tabel vangt alleen partners die met de tag van
// hun eigen mailprogramma naar de kale homepage linken.
const NIEUWSBRIEF_REGELS = [
  { source: "clang", campaign: "intermediairs", code: "KINDERHULP2027" }, // Nationaal Fonds Kinderhulp, sep + nov 2026
  { source: "clang", campaign: "kinderhulp", code: "KINDERHULP2027" },
  { source: "kinderhulp", code: "KINDERHULP2027" },
];

function nieuwsbriefCode(source, campaign) {
  const src = String(source || "").trim().toLowerCase();
  const camp = String(campaign || "").trim().toLowerCase();
  if (!src) return null;
  for (const r of NIEUWSBRIEF_REGELS) {
    if (r.source !== src) continue;
    if (r.campaign && !camp.includes(r.campaign)) continue;
    return r.code;
  }
  return null;
}

// Welke partner-code zit er in deze URL? Eerst ?partner=CODE (QR-flyer),
// anders een bekende nieuwsbrief-utm. Gedeeld door vangPartnerCode, CodeBalk
// en PartnerWelkom, zodat de allereerste render hetzelfde ziet als de opslag.
export function codeUitUrl(params) {
  try {
    const p = (params.get("partner") || "").trim().toUpperCase();
    if (p && p.length <= 20 && /^[A-Z0-9-]+$/.test(p)) return { code: p, via: "partner" };
    const code = nieuwsbriefCode(params.get("utm_source"), params.get("utm_campaign"));
    if (code) return { code, via: "nieuwsbrief" };
  } catch { /* */ }
  return { code: null, via: null };
}

// Kwam dit apparaat eerder (first touch) via een nieuwsbrief binnen, zonder
// dat de code toen werd gezet? Dan alsnog — dekt de bezoekers van dag 1.
function nieuwsbriefCodeUitBron() {
  const b = getBron();
  const bron = b && typeof b.bron === "string" ? b.bron : "";
  if (!bron.startsWith("deel:")) return null;
  let camp = "";
  try { camp = new URLSearchParams((b.landing || "").split("?")[1] || "").get("utm_campaign") || ""; } catch { /* */ }
  return nieuwsbriefCode(bron.slice(5), camp);
}

const KEY_CODE = "lk_partner_code";
const KEY_TELLER = "lk_partner_antwoorden";
const KEY_ACTIEF = "lk_partner_actief";
const KEY_STATUS = "lk_partner_status"; // 'pro2027' (plek geclaimd) of 'vol' — alleen nog UI-hint
const KEY_RECHT = "lk_partner_recht"; // server-bevestigd recht {ts, data} (F2, 2 sep 2026)
// 📮 Vers geclaimd, nog geen adres gevraagd (12 sep 2026). De claim gebeurt
// stil na 3 antwoorden en vraagt nergens om een e-mailadres — daarom staan
// alle 27 Kinderhulp-gezinnen van deze week als anoniem apparaat in de
// database en is er geen enkele manier om ze iets terug te sturen. Dat
// verklaart de terugkeer van 11% beter dan onze eigen vergeetachtigheid.
// Deze vlag zet één keer een vriendelijk kaartje aan: je plek is vast, wil je
// een berichtje als er nieuw materiaal is? PartnerPlekVast.jsx leest hem.
const KEY_ADRESVRAAG = "lk_partner_adresvraag"; // "" | "open" | "klaar"
const RECHT_TTL_MS = 10 * 60 * 1000;

// F2 (Fable-review 2 sep 2026): het Familie-recht komt van de server
// (RPC mijn_partner_recht, gebonden aan auth.uid() én oude apparaat-claims via
// lk_uid), niet meer uit localStorage — dat was met twee sleutels te vervalsen.
// Cache 10 min; bij netwerkfout de laatste server-bevestigde waarde (max 7 dagen).
export async function haalPartnerRecht({ vers = false } = {}) {
  const leeg = { recht: false };
  let cache = null;
  try { cache = JSON.parse(ls.get(KEY_RECHT) || "null"); } catch { cache = null; }
  if (!vers && cache && Date.now() - cache.ts < RECHT_TTL_MS) return cache.data;
  try {
    const { data, error } = await supabase.rpc("mijn_partner_recht", { p_visitor: uid() });
    if (error) throw error;
    const recht = data && typeof data === "object" ? data : leeg;
    ls.set(KEY_RECHT, JSON.stringify({ ts: Date.now(), data: recht }));
    if (recht.recht && !ls.get(KEY_STATUS)) ls.set(KEY_STATUS, "pro2027");
    return recht;
  } catch {
    if (cache && Date.now() - cache.ts < 7 * 24 * 3600 * 1000) return cache.data;
    return leeg;
  }
}

// Synchrone lezer van de laatste server-bevestigde stand (voor UI/initial state).
export function partnerRechtCache() {
  try { const c = JSON.parse(ls.get(KEY_RECHT) || "null"); return c?.data || null; } catch { return null; }
}
export const PARTNER_ACTIVATIE_DREMPEL = 3;
// Waar de code recht op geeft — getoond in UI en gehonoreerd door de paywall
// (useSubscription). Mark-besluit 27 aug 2026: HEEL 2027, t/m 31 december
// (was 1 aug) — de verspreide flyers beloven "gratis heel 2027", dus de
// einddatum is gelijkgetrokken met die belofte (eerlijke-claim-regel).
// (Sleutelwaarde 'pro2027' blijft technisch ongewijzigd voor bestaande apparaten.)
// Mark-besluit 23 sep 2026: codes van vóór 1-1-2027 lopen t/m 31-12-2028 ("heel
// 2027 én 2028, omdat jullie er vroeg bij zijn"); de DB (partner_codes.familie_tot)
// is bijgewerkt en heeft voorrang. Nieuwe codes vanaf 2027: 12 maanden vanaf
// claim (te bouwen in de paywall-sprint jan 2027). Deze fallback dekt de
// bestaande codes als de server-waarde nog niet bekend is.
export const PARTNER_PRO_TOT = "2028-12-31";

// Leesbare tekst bij een einddatum, voor welkomscherm/codebalk/gids.
// null → "blijvend"; 2028-12-31 → "heel 2027 én 2028 (tot en met 31 december 2028)".
export function partnerFamilieTotLabel(tot, en = false) {
  if (!tot) return en ? "permanently" : "blijvend";
  const jaar = String(tot).slice(0, 4);
  const einde = en ? `through December 31, ${jaar}` : `tot en met 31 december ${jaar}`;
  if (jaar === "2028") return en ? `all of 2027 and 2028 (${einde})` : `heel 2027 én 2028 (${einde})`;
  if (jaar === "2027") return en ? `all of 2027 (${einde})` : `heel 2027 (${einde})`;
  return en ? `until ${einde.replace("through ", "")}` : `tot ${einde.replace("tot en met ", "en met ")}`;
}

// ⚖️ BLIJVENDE codes — CONTRACTUEEL vastgelegd, niet zomaar wijzigen.
// Hard toegezegd in het getekende "Aanvraagformulier vriend OP" aan de gemeente
// Den Haag (26 jul 2026) + bevestigd per mail aan Esther Versluis (3 aug 2026):
// Ooievaarspashouders krijgen het Familie-abonnement BLIJVEND gratis, zonder
// einddatum en zonder plekken-limiet (max_uses in de DB staat op 1.000.000).
// Pro (leerkracht-tier) én los kwartier-tegoed vallen hier nadrukkelijk buiten.
// NIET inkorten/limiteren/van einddatum voorzien zonder een nieuwe schriftelijke
// afspraak met bureau Ooievaarspas. Volledige afspraak: docs/AFSPRAKEN-OOIEVAARSPAS.md.
// Mark-besluit 5 nov 2026 ("elk jaar een nieuwe code voor de gemeente Den Haag"):
// de Ooievaarspas-code is NIET meer blijvend. OOIEVAAR2027 geldt t/m 31-12-2027
// (partner_codes.familie_tot); in december vraagt Mark de gemeente een nieuwe
// jaarcode (OOIEVAAR2028) te plaatsen. Reden: de code stond openbaar op Facebook,
// een eeuwige belofte aan iedereen die hem ziet is niet te dragen (5-jaar-regel).
const OOIEVAAR_PREFIX = "OOIEVAAR";
// 1 dec 2026: de jaarcode draagt zijn eigen jaar. OOIEVAAR2027 → 2027, OOIEVAAR2028 → 2028.
// Zonder jaartal aan het eind van de code: 2027 (de eerste code).
export function ooievaarJaar(code) {
  const m = /(20\d{2})$/.exec(code || "");
  return m ? m[1] : "2027";
}

// Tot wanneer geeft de actieve partner-code gratis Familie?
// null = blijvend (geen einddatum, sinds 5 nov 2026 door geen enkele code meer gebruikt); anders een ISO-datum.
export function partnerFamilieTot() {
  // Server-waarde (partner_codes.familie_tot) heeft voorrang als die bekend is.
  const srv = partnerRechtCache();
  if (srv && srv.recht) return srv.blijvend ? null : (srv.familie_tot || PARTNER_PRO_TOT);
  const code = ls.get(KEY_CODE) || "";
  if (code.startsWith(OOIEVAAR_PREFIX)) return ooievaarJaar(code) + "-12-31";
  return PARTNER_PRO_TOT;
}

const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } },
};

// Zelfde apparaat-id als track() en referral.js (key lk_uid).
function uid() {
  try {
    let u = localStorage.getItem("lk_uid");
    if (!u) { u = "u_" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("lk_uid", u); }
    return u;
  } catch { return null; }
}

// Bij app-start: staat er ?partner=CODE in de URL? Bewaar 'm (eerste code
// wint) en log het bezoek zodat we per partner kunnen tellen. Fire-and-forget.
export function vangPartnerCode() {
  try {
    const params = new URLSearchParams(window.location.search);
    let { code, via } = codeUitUrl(params);
    if (!code && !ls.get(KEY_CODE)) {
      const terug = nieuwsbriefCodeUitBron();
      if (terug) { code = terug; via = "nieuwsbrief-terug"; }
    }
    if (!code) return;
    const nieuw = !ls.get(KEY_CODE);
    if (nieuw) ls.set(KEY_CODE, code);
    // Elk bezoek via de link telt als scan — ook herhaalbezoek (props.uid
    // maakt unieke mensen telbaar in het dagrapport).
    track("partner_bezoek", { code: ls.get(KEY_CODE) || code, nieuw, via, straks: params.get("utm_source") === "straks" });
    // F3 (Fable-review 2 sep 2026): een verzonnen code (?partner=TEST123)
    // bleef anders voor altijd staan mét gratis-belofte. Achteraf checken;
    // onbekend → weer weghalen (alleen als er nog geen plek geclaimd is).
    // Níét alleen bij `nieuw`: de stille SW-herlaad bij een verse installatie
    // brak de eerste RPC af (live gezien 2 sep), dus bij elk ?partner=-bezoek
    // zonder geclaimde plek opnieuw checken — één goedkope RPC.
    if (!ls.get(KEY_STATUS)) {
      partnerCodeBekend(code).then((bekend) => {
        if (bekend === false && ls.get(KEY_CODE) === code && !ls.get(KEY_STATUS)) {
          ls.set(KEY_CODE, "");
          track("partner_code_onbekend", { code });
        }
      });
    }
  } catch { /* nooit de app-start breken */ }
}

// Bestaat deze code in partner_codes? true/false, of null als de check niet
// kon (offline) — dan voordeel van de twijfel.
export async function partnerCodeBekend(code) {
  try {
    const { data, error } = await supabase.rpc("partner_code_bestaat", { p_code: code });
    if (error) return null;
    return data === true;
  } catch { return null; }
}

// Bij elk beantwoord oefen-vraagje aanroepen (loopt mee via referral.js).
// Na PARTNER_ACTIVATIE_DREMPEL antwoorden telt dit gezin als "actief geworden
// via deze partner" (eenmalig per apparaat) en claimen we een van de max 50
// plekken van de code. Vol/onbekend = zachte landing, alleen status noteren.
export function telAntwoordVoorPartner() {
  try {
    const code = ls.get(KEY_CODE);
    if (!code || ls.get(KEY_ACTIEF)) return;
    const n = (parseInt(ls.get(KEY_TELLER) || "0", 10) || 0) + 1;
    ls.set(KEY_TELLER, String(n));
    if (n < PARTNER_ACTIVATIE_DREMPEL) return;
    const visitor = uid();
    if (!visitor) return;
    ls.set(KEY_ACTIEF, "1"); // vóór de call — dubbel vuren voorkomen
    // F2 (Fable-review 2 sep 2026): de server bindt de plek aan auth.uid()
    // (ook de anonieme sessie); p_visitor gaat alleen nog mee om oude
    // apparaat-claims te herkennen. Het recht zelf komt via haalPartnerRecht().
    supabase.rpc("claim_partner_plek", { p_code: code, p_visitor: visitor })
      .then(({ data }) => {
        track("partner_actief", { code, status: data || "?" });
        if (data === "geen_sessie") { ls.set(KEY_ACTIEF, ""); return; } // sessie nog niet klaar → volgende antwoord opnieuw
        if (data === "geclaimd" || data === "al_geclaimd") {
          ls.set(KEY_STATUS, "pro2027");
          ls.set(KEY_RECHT, ""); // server-cache verversen
          // Alleen bij een verse claim, en alleen als er nog nooit iets is
          // gevraagd of ingevuld — nooit twee keer zeuren om hetzelfde.
          if (data === "geclaimd" && !ls.get(KEY_ADRESVRAAG)) ls.set(KEY_ADRESVRAAG, "open");
        } else if (data === "vol") {
          ls.set(KEY_STATUS, "vol");
          track("partner_vol", { code }); // sein voor Mark: limiet bereikt
        }
      })
      .catch(() => { ls.set(KEY_ACTIEF, ""); /* volgende antwoord probeert opnieuw */ });
  } catch { /* nooit de leerflow breken */ }
}

// Voor UI + straks de paywall: welke partner-code is hier actief?
export function actievePartnerCode() {
  return ls.get(KEY_CODE) || null;
}

// Idee AO (22 sep 2026): AI-calls meesturen met de actieve partnercode, zodat
// de server per partner kan boekhouden ("Ooievaarspas kostte deze maand €X").
// Geen code → geen header. Spread'en in de fetch-headers.
export function partnerHeader() {
  const code = actievePartnerCode();
  return code ? { "x-lk-partner": code } : {};
}

// Handmatige invoer "Ik heb een code" (WhatsApp-feedback Mark 11 aug 15:23) —
// zelfde effect als via de QR-link ?partner=CODE, maar dan getypt in het
// Familie/Pro-blok. Best-effort-validatie tegen de partner_codes-tabel; kan
// die check niet (offline/RLS), dan zelfde zachte landing als de QR-flow.
export async function zetPartnerCodeHandmatig(invoer) {
  const code = (invoer || "").trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) return { ok: false, reden: "vorm" };
  const bestaand = ls.get(KEY_CODE);
  if (bestaand && bestaand !== code) return { ok: false, reden: "al-actief", code: bestaand };
  let bekend = null;
  try {
    // Via RPC (27 aug): een directe select op partner_codes gaf door RLS-zonder-
    // policy altijd "leeg" terug — elke code leek onbekend. De RPC geeft alleen
    // ja/nee en houdt de interne partner-aantekeningen in die tabel afgeschermd.
    const { data, error } = await supabase.rpc("partner_code_bestaat", { p_code: code });
    if (!error) bekend = data === true;
  } catch { /* onbekend laten — voordeel van de twijfel */ }
  if (bekend === false) return { ok: false, reden: "onbekend" };
  if (!bestaand) ls.set(KEY_CODE, code);
  track("partner_code_handmatig", { code, bekend });
  return { ok: true, code, familieTot: partnerFamilieTot() };
}

// 'pro2027' = plek geclaimd (paywall moet dit in jan 2027 honoreren),
// 'vol' = code was op — gezin valt dan terug op het gewone gratis aanbod.
export function partnerProStatus() {
  return ls.get(KEY_STATUS) || null;
}

// 📮 Adresvraag na een verse partner-claim — zie KEY_ADRESVRAAG hierboven.
export function adresvraagOpen() {
  return ls.get(KEY_ADRESVRAAG) === "open";
}
// Ook bij "niet nu" op "klaar" — één keer vragen is genoeg, twee keer is zeuren.
export function adresvraagAfronden() {
  ls.set(KEY_ADRESVRAAG, "klaar");
}
