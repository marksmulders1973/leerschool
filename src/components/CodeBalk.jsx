// 🎟️ Code-balk bovenaan de homepage (Mark 27 aug: "de code moet blijven —
// afspraak Den Haag — maar moet direct op home zichtbaar zijn; en wees
// duidelijk ná activatie: dikke letters"). Drie standen:
//   1. geen code → klein goudkleurig balkje "Code gekregen? Vul hem hier in"
//      dat openklapt naar een invulveld;
//   2. code actief (net ingevuld óf via de QR-link) → DIKKE bevestiging die
//      bij elk bezoek blijft staan: "✅ OOIEVAARSPAS-CODE ACTIEF!" — zodat een
//      pashouder nooit hoeft te twijfelen of het gelukt is;
//   3. foutje → vriendelijke uitleg in B1-taal (spelling / onbekende code).
// De QR-route (?partner=CODE) blijft de hoofdweg en verandert niet; dit is de
// zichtbare handmatige ingang die partners hun leden beloven. Het bestaande
// "🎟️ Ik heb een code"-veld in het pakket-scherm blijft ook gewoon werken.
import { useMemo, useState } from "react";
import supabase from "../supabase.js";
import { normaliseerKoppelcode } from "../shared/koppelcode.js";
import { actievePartnerCode, partnerFamilieTot, partnerFamilieTotLabel, zetPartnerCodeHandmatig, codeUitUrl, PARTNER_PRO_TOT, ooievaarJaar } from "../features/referral/partnerCode.js";
import { PARTNER_NAMEN } from "./PartnerWelkom.jsx";
import { track } from "../utils.js";
import { FamilieKnop, FamilieLijst } from "./FamilieUitleg.jsx";
import { telAntwoordVoorVriend } from "../features/referral/referral.js";
import { straksIcs } from "../features/referral/straksMetJeKind.js";
import { EER_OPWARM } from "./eerOpwarmVragen.js";

// .ics-afspraak (vandaag 19:00, of morgen als het al na 18:30 is) met de link + code erin.
function zetInAgenda(code) {
  try {
    const url = URL.createObjectURL(new Blob([straksIcs(code)], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "leerkwartier-kwartier.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch { /* geen download mogelijk: niets breken */ }
}

// 🙋 Twee wegen op het ere-scherm (Mark 28 sep 2026, "ja, bouw het zo"). Meting 7 dagen: 42 apparaten
// zagen dit scherm, 1 deed daarna een vraag. Het scherm praatte tegen de ouder ("u"), maar de enige
// knop was voor het kind. Nu: (1) kind erbij → meteen één opwarmvraag op het scherm; (2) ouder
// zonder kind → de link (mét code) naar zichzelf sturen, zodat het gezinspakket later alsnog start.
// 🔥 5 nov 2026 (gebruiksanalyse punt 3, "de eerste 5 vragen"): meting 28 dagen — 105 apparaten
// stopten na precies één vraag, 85 daarvan hier: één opwarmvraag, dan "Verder oefenen" → startpagina.
// Nu vijf korte vragen achter elkaar (eerOpwarmVragen.js), daarna meteen door naar het start-kwartier
// (onOefenen) in plaats van naar de startpagina. Fout gekozen? Hint en nog een keer; na twee keer fout
// het goede antwoord en gewoon door. Meting: partner_eer_vraag {nummer} + partner_eer_set_klaar.
function EerOpwarmset({ code, en, donker, onKlaar }) {
  const set = en ? EER_OPWARM.en : EER_OPWARM.nl;
  const [nr, setNr] = useState(0);
  const [gekozen, setGekozen] = useState(null);
  const [fouten, setFouten] = useState(0);
  const [goedTotaal, setGoedTotaal] = useState(0);
  const [klaar, setKlaar] = useState(false);
  const v = set[nr];
  const goed = gekozen === v.goed;
  const door = goed || fouten >= 2;
  const kies = (i) => {
    if (door) return;
    const eerste = gekozen === null && fouten === 0;
    setGekozen(i);
    const isGoed = i === v.goed;
    if (!isGoed) setFouten((f) => f + 1);
    if (!eerste) return;
    if (isGoed) setGoedTotaal((g) => g + 1);
    try { track("question_answered", { bron: "erescherm", pad: "opwarm-erescherm", is_correct: isGoed, code, nummer: nr + 1 }); } catch { /* */ }
    try { track("partner_eer_vraag", { code, goed: isGoed, nummer: nr + 1 }); } catch { /* */ }
    try { telAntwoordVoorVriend(); } catch { /* */ } // telt mee voor het activeren van de gezinsplek (na 3 antwoorden)
  };
  const volgende = () => {
    if (nr + 1 < set.length) { setNr(nr + 1); setGekozen(null); setFouten(0); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* */ } return; }
    setKlaar(true);
    try { track("partner_eer_set_klaar", { code, goed: goedTotaal, totaal: set.length }); } catch { /* */ }
  };
  const kaart = { background: donker ? "rgba(255,255,255,0.08)" : "#fff", border: "2px solid " + (donker ? "rgba(255,255,255,0.18)" : "#d5e6c2"), borderRadius: 14, padding: "14px 16px", marginTop: 12 };
  const groteKnop = { marginTop: 12, width: "100%", border: "none", borderRadius: 14, padding: "14px", font: "800 17px system-ui", color: "#fff", background: "linear-gradient(135deg,#7ab52d,#5c9420)", cursor: "pointer" };
  const stipjes = (
    <div style={{ display: "flex", gap: 5, marginBottom: 10 }} aria-hidden="true">
      {set.map((_, i) => <div key={i} style={{ height: 6, flex: 1, borderRadius: 3, background: i < nr || klaar ? "#7ab52d" : i === nr ? (donker ? "#fff" : "#14283c") : (donker ? "rgba(255,255,255,0.25)" : "#d5e6c2") }} />)}
    </div>
  );
  if (klaar) {
    return (
      <div style={kaart}>
        {stipjes}
        <div style={{ font: "800 20px/1.3 system-ui", color: donker ? "#fff" : "#14283c" }}>{en ? "🎉 Five out of five done!" : "🎉 Vijf van de vijf gedaan!"}</div>
        <div style={{ font: "600 14.5px/1.5 system-ui", color: donker ? "#dce5ee" : "#3a4658", marginTop: 6 }}>
          {en ? `${goedTotaal} right the first time. Now questions for your own class, free, no account needed.` : `${goedTotaal} meteen goed. Nu vragen voor jouw eigen groep, gratis en zonder account.`}
        </div>
        <button type="button" onClick={onKlaar} style={groteKnop}>{en ? "▶ Keep practising" : "▶ Verder oefenen"}</button>
      </div>
    );
  }
  return (
    <div style={kaart}>
      {stipjes}
      <div style={{ font: "700 12.5px system-ui", color: donker ? "#b9c6d4" : "#5a6775", marginBottom: 4 }}>{en ? `Question ${nr + 1} of ${set.length}` : `Vraag ${nr + 1} van ${set.length}`}</div>
      <div style={{ font: "800 17px/1.35 system-ui", color: donker ? "#fff" : "#14283c", marginBottom: 10 }}>{v.q}</div>
      <div style={{ display: "grid", gap: 8 }}>
        {v.opties.map((o, i) => {
          const toonGoed = door && i === v.goed;
          const kleur = toonGoed ? "#d7f5df" : gekozen === i ? "#fde0dd" : (donker ? "rgba(255,255,255,0.1)" : "#f6faf2");
          return (
            <button key={o} type="button" onClick={() => kies(i)} style={{ textAlign: "left", border: "2px solid " + (toonGoed ? "#7ab52d" : donker ? "rgba(255,255,255,0.25)" : "#cfe0bb"), borderRadius: 12, padding: "11px 14px", font: "700 16px system-ui", color: (toonGoed || gekozen === i) ? "#14283c" : (donker ? "#fff" : "#14283c"), background: kleur, cursor: door ? "default" : "pointer" }}>
              {o}
            </button>
          );
        })}
      </div>
      {gekozen !== null && (
        <div style={{ marginTop: 10, font: "600 14.5px/1.5 system-ui", color: goed ? "#1b7f3b" : "#b3261e" }}>
          {goed
            ? (en ? "Well done! ✅ " : "Goed zo! ✅ ") + v.uitleg
            : fouten >= 2
              ? (en ? "The right answer is: " : "Het goede antwoord is: ") + v.opties[v.goed] + ". " + v.uitleg
              : (en ? "Not quite. " : "Nog niet. ") + v.hint}
        </div>
      )}
      {door && (
        <button type="button" onClick={volgende} style={groteKnop}>
          {nr + 1 < set.length ? (en ? "Next →" : "Volgende →") : (en ? "Finish ✓" : "Klaar ✓")}
        </button>
      )}
    </div>
  );
}

function EerBewaar({ code, en, donker }) {
  const [klaar, setKlaar] = useState(null);
  const link = `https://leerkwartier.app/?partner=${encodeURIComponent(code)}&utm_source=zelf-bewaard`;
  const tekst = en
    ? `Leerkwartier: free practice for my child (code ${code}). Open this later together: ${link}`
    : `Leerkwartier: gratis oefenen voor mijn kind (code ${code}). Straks samen openen: ${link}`;
  const knop = { flex: "1 1 140px", textAlign: "center", borderRadius: 12, padding: "11px 12px", font: "800 14.5px system-ui", textDecoration: "none", cursor: "pointer", border: "2px solid " + (donker ? "rgba(255,255,255,0.35)" : "#bcd99a"), color: donker ? "#fff" : "#14283c", background: donker ? "rgba(255,255,255,0.08)" : "#fff" };
  const meet = (kanaal) => { setKlaar(kanaal); try { track("partner_eer_bewaar", { code, kanaal }); } catch { /* */ } };
  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ font: "800 16px system-ui", color: donker ? "#fff" : "#14283c" }}>{en ? "Later, together with your child?" : "Straks samen met je kind?"}</div>
      <div style={{ font: "600 13.5px/1.5 system-ui", color: donker ? "#b9c6d4" : "#5a6775", margin: "4px 0 10px" }}>
        {en ? "Send yourself the link. The code is in it, so the Family package starts as soon as your child practises."
            : "Stuur jezelf de link. De code zit erin, dus het Familie-pakket start zodra je kind gaat oefenen."}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <a href={"https://wa.me/?text=" + encodeURIComponent(tekst)} target="_blank" rel="noopener" onClick={() => meet("whatsapp")} style={knop}>📲 WhatsApp</a>
        <a href={"mailto:?subject=" + encodeURIComponent(en ? "Leerkwartier — for later" : "Leerkwartier — voor straks") + "&body=" + encodeURIComponent(tekst)} onClick={() => meet("mail")} style={knop}>✉️ {en ? "E-mail" : "Mail"}</a>
        {/* 13 okt 2026: WhatsApp/mail aan jezelf herinnert je nergens aan; een agenda-afspraak wel (op het moment dat het kind thuis is) */}
        <button type="button" onClick={() => { zetInAgenda(code); meet("agenda"); }} style={knop}>{en ? "Remind me at 7 pm" : "Herinner me om 19:00"}</button>
      </div>
      {klaar && <div style={{ marginTop: 8, font: "600 13px system-ui", color: donker ? "#b8e07a" : "#3f7015" }}>
        {klaar === "agenda"
          ? (en ? "Open the downloaded file and choose \"Add\"." : "Open het gedownloade bestand en kies \"Toevoegen\". Lukt dat niet? Gebruik dan WhatsApp.")
          : (en ? "Saved — see you later!" : "Bewaard — tot straks!")}
      </div>}
    </div>
  );
}

function naamVoor(code) {
  if (!code) return null;
  if (code.startsWith("OOIEVAAR")) return "de Gemeente Den Haag (Ooievaarspas)";
  return PARTNER_NAMEN[code] || null;
}

// 🏅 Logo's in het ere-scherm — ALLEEN partners waarvan het logo al met hun
// akkoord op co-branded materiaal staat (flyers/bedankpagina). Nieuwe partner?
// Eerst toestemming vragen ("mogen we uw logo in ons welkom-scherm tonen?"),
// dan regel erbij. Ooievaarspas: 5 okt 2026 schriftelijk akkoord van bureau
// Ooievaarspas ("Je mag bijgaand logo plaatsen") — hún bestand, niet onze
// uitgeknipte ooievaar (op-ooievaar.svg bleef alleen voor de flyer bestaan).
export const OP_LOGO = "/drukwerk/logo-ooievaarspas-esther.png";
export const PARTNER_LOGOS = {
  VBROTTERDAM2027: "/drukwerk/logo-voedselbank-rotterdam.svg",
  ALKMAAR2027: "/drukwerk/logo-voedselbank-alkmaar.png",
  BUURTGEZINNEN2027: "/drukwerk/logo-buurtgezinnen.png",
  SCHOOLSCOOL2027: "/drukwerk/logo-schoolscool-twente.png",
  SABA2027: "/drukwerk/logo-qwl-saba.png", // Mark-akkoord 27 aug; akkoord-vraag aan Tiffany meenemen in de volgende mail
  KINDERHULP2027: "/drukwerk/logo-kinderhulp.png", // Mark-go 1 sep; logo staat al op de co-branded flyer die Marion ontving
};

const KEY_EER = "lk_partner_eer_gezien";

// 🎉 Ere-scherm (Mark 27 aug: "de deler wordt geëerd" + "fullscreen, op basis
// van de Ooievaarspas-landingspagina van 26 aug"): één keer, direct na
// activatie (getypt of via de QR-link). Layout = de landingspagina-kop:
// Leerkwartier-logo links, partner-beeldmerk in een witte cirkel rechts in de
// hoek, badge + groet + belofte + grote groene knop. De gemeente (OOIEVAAR*)
// krijgt de navy-look van het origineel; andere partners dezelfde opbouw in
// de warme lichte stijl met hún logo.
function EerScherm({ code, onVerder, onOefenen }) {
  const naam = naamVoor(code);
  const isOP = code.startsWith("OOIEVAAR");
  const isEN = code.startsWith("SABA"); // Saba-gezinnen zijn Engelstalig → Engels ere-scherm
  const logo = isOP ? OP_LOGO : (PARTNER_LOGOS[code] || null);
  const blijvend = false; // 5 nov 2026: ook de Ooievaarspas-code heeft een einddatum (jaarcode), zie partnerCode.js
  const donker = isOP;
  const tekstKleur = donker ? "#dce5ee" : "#3a4658";
  const [famOpen, setFamOpen] = useState(false);
  const famKnop = (label) => <FamilieKnop open={famOpen} onToggle={() => setFamOpen((o) => !o)} plek="erescherm">{label}</FamilieKnop>;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 150, /* 29 sep 2026 (kliktocht): boven de onderbalk (z 100), die anders over de WhatsApp/mail-knoppen viel */ background: donker ? "#14283c" : "linear-gradient(160deg,#f6faf2,#e7f6ec)", overflowY: "auto" }}>
      <div style={{ maxWidth: 620, margin: "0 auto", padding: "30px 22px 44px" }}>
        {/* kop: Leerkwartier links · partner-beeldmerk rechts in de hoek */}
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <img src="/logo.jpg" alt="Leerkwartier" style={{ width: 66, height: 66, borderRadius: 15, background: "#fff", objectFit: "contain" }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ font: "800 18px/1.25 system-ui", color: donker ? "#fff" : "#14283c" }}>Leerkwartier</div>
            <div style={{ font: "600 12px/1.35 system-ui", color: donker ? "#b9c6d4" : "#5a6775", marginTop: 2 }}>
              {isEN ? "Fifteen minutes a day — truly understand what you learn." : "Een kwartier per dag leren, een leven lang slimmer."}
            </div>
          </div>
          {logo && (isOP ? (
            // Het gemeente-bestand is zelf al een geel afgerond vierkant (app-icoon):
            // vullend tonen, geen witte cirkel eromheen (die botste met de gele hoeken).
            <img src={logo} alt="Ooievaarspas" width={74} height={74} style={{ width: 74, height: 74, borderRadius: 18, objectFit: "cover", boxShadow: "0 3px 12px rgba(0,0,0,0.25)", flexShrink: 0 }} />
          ) : (
            // wit kader dat meegroeit: brede logo's (zoals VB Rotterdam) blijven
            // leesbaar, vierkante (zoals QWL Saba) blijven mooi compact
            <div style={{ height: 74, minWidth: 74, maxWidth: 160, borderRadius: 18, background: "#fff", display: "grid", placeItems: "center", padding: "8px 12px", boxShadow: "0 3px 12px rgba(0,0,0,0.18)", flexShrink: 0 }}>
              <img src={logo} alt={naam || "partner"} style={{ maxHeight: 54, maxWidth: 132, objectFit: "contain" }} />
            </div>
          ))}
        </div>
        {isOP && (
          <div style={{ display: "inline-block", background: "#7ab52d", color: "#0e2010", font: "800 13px system-ui", padding: "7px 14px", borderRadius: 999, marginTop: 22 }}>
            ✓ Vriend van de Ooievaarspas
          </div>
        )}
        <h1 style={{ font: "900 27px/1.25 system-ui", color: donker ? "#fff" : "#14283c", margin: isOP ? "12px 0 10px" : "24px 0 10px" }}>
          {isOP ? "Welkom, Ooievaarspashouders!" : isEN ? "Welcome to Leerkwartier!" : "Welkom bij Leerkwartier!"}
        </h1>
        <p style={{ font: "600 15px/1.6 system-ui", color: tekstKleur, margin: 0 }}>
          {isEN
            ? <>How wonderful that you found us through <strong style={{ color: "#0a7d43" }}>the Queen Wilhelmina Library</strong>.</>
            : <>Wat fijn dat je ons hebt gevonden via <strong style={{ color: donker ? "#fff" : "#0a7d43" }}>{naam || "een van onze partners"}</strong>.</>}
        </p>
        {/* Bewijsregel (5 nov 2026): op de partnerlanding haakt de helft af zonder iets te doen.
            Eén regel vertrouwen, niet bij de Ooievaarspas zelf (die ís de gemeente). */}
        {!isOP && (
          <p style={{ font: "500 13px/1.5 system-ui", color: donker ? "rgba(255,255,255,0.62)" : "#5a6775", margin: "6px 0 0" }}>
            {isEN ? "Also shared by the City of The Hague · hundreds of children practise here every month"
              : "Ook gedeeld door de gemeente Den Haag · elke maand oefenen hier honderden kinderen"}
          </p>
        )}
        {/* 4 nov 2026 (gebruiksanalyse): de vraag staat nu BOVEN de belofte-kaart. Meting 14 dagen
            Apeldoorn: 128 zagen dit scherm, 60 beantwoordden de vraag — die stond op een telefoon onder
            de vouw, achter logo + kop + belofte. Eerst doen, dan lezen (regel 29 sep "vraag eerst").
            Meetpunt: partner_eer_vraag / partner_welkom_toon per code (Apeldoorn vóór: 47%). */}
        <div style={{ font: "800 16px system-ui", color: donker ? "#fff" : "#14283c", marginTop: 16 }}>{isEN ? "Try one question right away:" : "Probeer meteen één vraag:"}</div>
        <EerOpwarmset code={code} en={isEN} donker={donker} onKlaar={onOefenen || onVerder} />
        <div style={{ background: donker ? "rgba(122,181,45,0.16)" : "#f2f8ec", border: "2px solid " + (donker ? "rgba(122,181,45,0.55)" : "#bcd99a"), borderRadius: 14, padding: "16px 18px", margin: "18px 0 0" }}>
          <div style={{ font: "600 14.5px/1.55 system-ui", color: donker ? "#eaf3dc" : "#3a4658", margin: 0 }}>
            {isOP
              ? <>Onze afspraak met de gemeente Den Haag: heeft jouw gezin een Ooievaarspas? Dan is het {famKnop("Familie-pakket")} van Leerkwartier <strong style={{ color: donker ? "#b8e07a" : "#3f7015" }}>gratis tot en met 31 december {ooievaarJaar(code)}</strong>. Elk jaar krijgt de Ooievaarspas een nieuwe code voor het jaar erna.
                  {/* Idee 45 (3 nov 2026): ooievaarspas.nl zegt "maak een gratis account aan" — één zin die daarbij aansluit, zodat de ouder niet twijfelt. */}
                  <span style={{ display: "block", marginTop: 8, fontWeight: 500, opacity: 0.92 }}>Oefenen kan meteen, zonder account. Wil je het Familie-pakket ook op een ander apparaat of een gratis account maken? De code gaat vanzelf mee.</span></>
              : isEN
                ? <>Thanks to them, the {famKnop("Family package")} is <strong style={{ color: "#3f7015" }}>free for your family {partnerFamilieTotLabel(partnerFamilieTot(), true)}</strong>.</>
                : blijvend
                  ? <>Dankzij hen is het {famKnop("Familie-pakket")} voor jouw gezin <strong style={{ color: "#3f7015" }}>blijvend gratis</strong>.</>
                  : <>Dankzij hen is het {famKnop("Familie-pakket")} voor jouw gezin <strong style={{ color: "#3f7015" }}>gratis, {partnerFamilieTotLabel(partnerFamilieTot())}</strong>.</>}
          </div>
          <FamilieLijst open={famOpen} en={isEN} donker={donker} voorNavigeren={() => { try { sessionStorage.setItem(KEY_EER, "1"); } catch { /* */ } }} />
        </div>
        {/* Weg 2: ouder zonder kind → link met code bewaren. */}
        <EerBewaar code={code} en={isEN} donker={donker} />
        <button type="button" onClick={onVerder} style={{ marginTop: 20, width: "100%", border: "none", background: "transparent", font: "700 14px system-ui", color: donker ? "#b9c6d4" : "#5a6775", textDecoration: "underline", cursor: "pointer" }}>
          {isEN ? "Or go straight to the app →" : "Of ga meteen naar de app →"}
        </button>
        {/* "Ook zonder code gratis" bewust weggelaten (Mark 27 aug): waar, maar
            op dít moment haalt het de waarde van de code onderuit. */}
        <div style={{ font: "600 12px/1.5 system-ui", color: donker ? "#b9c6d4" : "#5a6775", textAlign: "center", marginTop: 10 }}>
          {isEN
            ? "Works on phones, tablets and computers. No account needed, no ads."
            : "Werkt op telefoon, tablet en computer. Geen account nodig, geen reclame."}
        </div>
      </div>
    </div>
  );
}

// `rustig` (30 sep 2026, home-herschikking): zolang er geen code is, één gedempte
// tekstregel i.p.v. de gele balk — opent op een tik naar hetzelfde invulveld.
// Stand 2 (code actief) blijft ongewijzigd: die bevestiging moet dik blijven.
// `veld` (26 okt 2026, startpagina-vereenvoudiging): het invulveld staat meteen open,
// met één korte kop en één zin over wat de code oplevert — een ouder met een flyer
// moet 'm binnen vijf seconden zien (ouder-agent 26 okt). Stand 2 blijft gelijk.
export default function CodeBalk({ rustig = false, veld = false, onOefenen = null }) {
  // 👀 Preview-modus (Mark 27 aug: "ik wil alle ere-pagina's persoonlijk zien
  // en goedkeuren"): /?erescherm=CODE toont het ere-scherm van die code ALTIJD,
  // puur als kijk-versie — er wordt niets op het apparaat gezet en niets gemeten.
  const { previewCode, urlPartner } = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      // 🔄 Test-hulp (Mark 27 aug): /?codereset=1 haalt de vastgezette code van
      // dít apparaat — zelf resetten tijdens het testen, op elk toestel.
      if (params.get("codereset") === "1") {
        localStorage.removeItem("lk_partner_code");
        localStorage.removeItem("lk_partner_status");
        sessionStorage.removeItem(KEY_EER);
      }
      const c = (params.get("erescherm") || "").trim().toUpperCase();
      // QR-binnenkomst (?partner=CODE): de URL zelf lezen — de opslag wordt pas
      // ná de eerste render gevuld (App-effect), en juist bij de állereerste
      // scan moet het ere-scherm verschijnen (QR-test 27 aug: deed hij niet).
      // Ook een nieuwsbrief-utm (utm_source=clang → KINDERHULP2027) telt als
      // binnenkomst-met-code (Mark 10 sep, idee 1) — zelfde ere-scherm.
      const p = codeUitUrl(params).code || "";
      return {
        previewCode: /^[A-Z0-9-]{3,20}$/.test(c) ? c : null,
        urlPartner: /^[A-Z0-9-]{3,20}$/.test(p) && p !== "DEELACTIE2027" ? p : null,
      };
    } catch { return { previewCode: null, urlPartner: null }; }
  }, []);
  const [previewOpen, setPreviewOpen] = useState(true);

  // ✅ Den Haag GOEDGEKEURD door Mark (27 aug, na de test-fase): OOIEVAAR-codes
  // zetten weer blijvend vast, zoals elke partner. De vlag blijft staan als
  // herbruikbaar keur-mechanisme: nieuwe grote partner in keurfase? Tijdelijk
  // op diens prefix zetten (zie memory feedback_partner_ereschermen_testwerkwijze).
  const TEST_OOIEVAAR = false;
  const [testEer, setTestEer] = useState(null);
  const [actief, setActief] = useState(() => {
    const c = urlPartner || actievePartnerCode();
    if (TEST_OOIEVAAR && c && c.startsWith("OOIEVAAR")) {
      try { localStorage.removeItem("lk_partner_code"); } catch { /* */ }
      return null;
    }
    return c;
  });
  const [open, setOpen] = useState(false);
  const [invoer, setInvoer] = useState("");
  const [fout, setFout] = useState(null);
  const [netGezet, setNetGezet] = useState(false);
  // ⏳ TEST-FASE (Mark 27 aug: "blijvend laten voorlopig, anders moet ik alles
  // steeds resetten"): het ere-scherm komt bij élke nieuwe sessie terug zolang
  // er een code actief is (sessionStorage i.p.v. localStorage — app sluiten en
  // openen = scherm weer). Ná de test-fase terug naar één keer per apparaat:
  // sessionStorage hieronder weer vervangen door localStorage met KEY_EER.
  const [eer, setEer] = useState(() => {
    try { return !!(urlPartner || actievePartnerCode()) && !sessionStorage.getItem(KEY_EER); } catch { return false; }
  });
  const sluitEer = () => {
    try { sessionStorage.setItem(KEY_EER, "1"); } catch { /* */ }
    setEer(false);
  };

  const [koppelTip, setKoppelTip] = useState(null);
  const activeer = async () => {
    setFout(null);
    setKoppelTip(null);
    // 🔐 Slimme herkenning (Mark 27 aug): een KOPPELCODE (thuis/school) is 4-8
    // tekens zónder "2027"; organisatie-codes eindigen altijd op 2027. Een
    // koppelcode hoort bij een kind-profiel → doorsturen naar de leerling-
    // pagina, mét de code onthouden zodat je 'm niet opnieuw hoeft te typen.
    const kaal = (invoer || "").trim().toUpperCase();
    // TEST-FASE: OOIEVAAR-code → alleen het ere-scherm tonen, niets vastzetten.
    if (TEST_OOIEVAAR && kaal.startsWith("OOIEVAAR")) {
      setTestEer(kaal);
      setInvoer("");
      return;
    }
    // 📬 Is dit een weekpakket-code uit de wekelijkse mail? Die is 6 tekens en
    // valt daarmee in hetzelfde patroon als een koppelcode — vóór 12 sep 2026
    // kreeg een ouder die zijn weekpakket-code intypte daarom de melding
    // "Deze koppelcode klopt niet of is verlopen. Vraag om een nieuwe code."
    // De code rotteert wekelijks (HMAC), dus alleen de server kan hem kennen.
    const probeerWeekpakket = async (code) => {
      try {
        const r = await fetch(`/api/weekpakket?check=1&code=${encodeURIComponent(code)}`);
        if (!r.ok) return false;
        const j = await r.json();
        if (!j?.ok) return false;
        try { track("code_balk_weekpakket"); } catch { /* */ }
        window.location.href = `/api/weekpakket?code=${encodeURIComponent(code)}`;
        return true;
      } catch { return false; }
    };

    // 🌍 WELKOMNIEUWKOMER (Mark 24 sep 2026; NIEUWKOMER blijft werken): geen partnercode, geen Familie — de code is de
    // deur naar het losse Nieuwkomer-pakket (/nieuwkomers). Iedereen die hem intikt komt daar.
    if (["WELKOMNIEUWKOMER", "WELKOMNIEUWKOMERS", "NIEUWKOMER", "NIEUWKOMERS"].includes(kaal.replace(/\s+/g, ""))) {
      // Mark 25 sep 2026: meten wélke code (NIEUWKOMER/…S/WELKOM…) en dat het kind via een code kwam.
      const nkCode = kaal.replace(/\s+/g, "");
      try { track("code_balk_nieuwkomer", { code: nkCode }); } catch { /* */ }
      try { localStorage.setItem("lk_nieuwkomer", "1"); } catch { /* */ } // binnengekomen als nieuwkomer
      window.location.href = "/nieuwkomers?via=" + encodeURIComponent(nkCode);
      return;
    }
    // Audit 7 okt 2026: "ABC 123" / "ABC-123" (overgetypt uit WhatsApp) is ook een koppelcode.
    const koppelKaal = normaliseerKoppelcode(kaal);
    if (/^[A-Z0-9]{4,8}$/.test(koppelKaal) && !koppelKaal.includes("2027")) {
      // 🔐 Koppelcode (thuis/school). Tot 27 okt 2026 claimde de balk hier direct met de naam uit
      // ls_user — dat is het ACTIEVE profiel, dus typte een ouder de code op de eigen telefoon, dan
      // werd de code verbruikt op de naam van de ouder (code-review koppelketen, A3). Nu: eerst
      // kijken of het een weekpakket-code is, anders altijd naar /koppelen, waar het kind zijn
      // eigen naam kiest (de code staat daar vooringevuld).
      if (await probeerWeekpakket(koppelKaal)) return;
      try { sessionStorage.setItem("lk_koppelcode_voorstel", koppelKaal); } catch { /* */ }
      try { track("code_balk_koppelcode", {}); } catch { /* */ }
      window.location.href = "/koppelen?code=" + encodeURIComponent(koppelKaal);
      return;
    }
    const r = await zetPartnerCodeHandmatig(invoer);
    if (r.ok) {
      setActief(r.code);
      setNetGezet(true);
      setEer(true); // 🎉 de deler eren — daarna blijft de groene balk staan
      try { track("code_balk_actief", { code: r.code }); } catch { /* */ }
    } else if (r.reden === "al-actief") {
      setActief(r.code); // er stond al een (andere) code — toon die als actief
    } else if (r.reden === "onbekend") {
      setFout("Deze code kennen we niet. Kijk de spelling even na, of vraag het na bij wie je de code kreeg.");
    } else {
      setFout("Die code klopt niet helemaal — kijk de spelling even na.");
    }
  };

  if (previewCode && previewOpen) return <EerScherm code={previewCode} onVerder={() => setPreviewOpen(false)} />;

  if (testEer) return <EerScherm code={testEer} onVerder={() => setTestEer(null)} />;

  if (eer && actief) return <EerScherm code={actief} onVerder={sluitEer} onOefenen={onOefenen ? () => { sluitEer(); try { track("partner_eer_naar_start", { code: actief }); } catch { /* */ } onOefenen(); } : null} />;

  // Stand 2 — code actief: pas NU weten we van wie de code is (Mark 27 aug:
  // "de banner is voor iedereen hetzelfde; pas na invullen het welkom") →
  // welkom met partnernaam + dikke, blijvende bevestiging.
  if (actief) {
    const naam = naamVoor(actief);
    const blijvend = partnerFamilieTot() === null;
    return (
      <div className="lk-content-wide" style={{ maxWidth: 560, margin: "10px auto 4px", background: "#e7f6ec", border: "2px solid #0a7d43", borderRadius: 14, padding: "12px 16px", textAlign: "center" }}>
        <div style={{ font: "700 13.5px/1.35 system-ui", color: "#2e5a41" }}>
          💛 {naam ? `Welkom via ${naam}!` : "Welkom!"}
        </div>
        <div style={{ font: "900 17px/1.3 system-ui", color: "#0a7d43", letterSpacing: 0.4, marginTop: 2 }}>
          ✅ JOUW CODE IS ACTIEF
        </div>
        <div style={{ font: "600 12.5px/1.45 system-ui", color: "#2e5a41", marginTop: 3 }}>
          {blijvend
            ? "Alle gezins-extra's zijn blijvend gratis voor jouw gezin."
            : `Alle gezins-extra's zijn gratis voor jouw gezin, ${partnerFamilieTotLabel(partnerFamilieTot())}.`}
          {netGezet ? " Veel oefenplezier! 🎉" : ""}
        </div>
        {/* 🔄 Reset-knopje BLIJFT (Mark 27 aug: "kan denk ik geen kwaad"):
            handig voor testen én voor gezinnen op een gedeeld/geleend toestel.
            Per ongeluk gedrukt = geen ramp — code opnieuw invullen herstelt
            alles, er gaat niets verloren. */}
        <button
          onClick={() => {
            try {
              localStorage.removeItem("lk_partner_code");
              localStorage.removeItem("lk_partner_status");
              localStorage.removeItem(KEY_EER);
              sessionStorage.removeItem(KEY_EER);
            } catch { /* */ }
            setActief(null);
            setEer(false);
            setNetGezet(false);
          }}
          style={{ marginTop: 8, border: "none", background: "transparent", font: "600 11px system-ui", color: "#7a8a7f", textDecoration: "underline", cursor: "pointer" }}
        >
          🔄 code van dit apparaat halen
        </button>
      </div>
    );
  }

  // Stand 1/3 — nog geen code: uitnodiging + invulveld.
  const rustigDicht = rustig && !open;
  const veldOpen = veld || open;
  return (
    <div className="lk-content-wide" style={rustigDicht
      ? { maxWidth: 560, margin: "2px auto 2px", padding: 0 }
      : { maxWidth: 560, margin: "10px auto 4px", background: "#fffaf0", border: "1.5px solid #e6c65a", borderRadius: 14, padding: veldOpen ? "12px 16px" : "9px 14px" }}>
      {veld && !open ? (
        <div>
          <div style={{ font: "800 14px/1.4 system-ui", color: "#7a5b00", marginBottom: 2 }}>
            🎟️ Code van je flyer of pas?
          </div>
          <div style={{ font: "600 12px/1.45 system-ui", color: "#8a7a3d", marginBottom: 8 }}>
            Dan krijgt je gezin de Familie-extra&apos;s gratis, tot en met 31 december {PARTNER_PRO_TOT.slice(0, 4)}. Geen code? Oefenen is toch gratis.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="lk-codebalk-input"
              value={invoer}
              onChange={(e) => setInvoer(e.target.value.toUpperCase())}
              onFocus={() => { try { track("code_balk_open", {}); } catch { /* */ } }}
              onKeyDown={(e) => { if (e.key === "Enter") activeer(); }}
              placeholder="JOUWCODE2027"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              style={{ flex: 1, minWidth: 0, border: "1.5px solid #d7c98a", borderRadius: 10, padding: "10px 12px", font: "800 14px system-ui", letterSpacing: 1, background: "#fff", color: "#1a2233", caretColor: "#0a7d43" }}
            />
            <button onClick={activeer} style={{ border: "none", borderRadius: 10, padding: "10px 16px", font: "800 13.5px system-ui", color: "#fff", background: "linear-gradient(135deg,#0a7d43,#0b6b39)", cursor: "pointer", whiteSpace: "nowrap" }}>
              Activeren
            </button>
          </div>
          {fout && <div style={{ font: "600 12px/1.4 system-ui", color: "#b42318", marginTop: 7 }}>{fout}</div>}
          {koppelTip && (koppelTip.klaar ? (
            <div style={{ marginTop: 8, background: "rgba(0,200,83,0.10)", border: "1.5px solid rgba(0,150,60,0.5)", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ font: "700 13px/1.45 system-ui", color: "#0a7d43" }}>
                ✓ Gekoppeld{koppelTip.naam ? ` als ${koppelTip.naam}` : ""}! {koppelTip.rol === "leraar"
                  ? "Je juf of meester kan nu lessen voor je klaarzetten."
                  : "Je ouder of verzorger kan nu je voortgang zien."}
              </div>
            </div>
          ) : (
            <div style={{ marginTop: 8, background: "rgba(124,58,237,0.08)", border: "1.5px solid rgba(124,58,237,0.4)", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ font: "700 12.5px/1.45 system-ui", color: "#5b21b6" }}>
                🔐 Dit is een <strong>koppelcode</strong> van thuis of school — die hoort bij jóuw naam.{" "}
                <a href="/koppelen" style={{ color: "#5b21b6", fontWeight: 800 }}>Kies hier je naam →</a> De code staat daar al ingevuld.
              </div>
            </div>
          ))}
        </div>
      ) : !open ? (
        <button
          onClick={() => { setOpen(true); try { track("code_balk_open", {}); } catch { /* */ } }}
          style={rustigDicht
            ? { width: "100%", border: "none", background: "transparent", cursor: "pointer", font: "600 12.5px system-ui", color: "rgba(255,255,255,0.6)", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "6px 4px" }
            : { width: "100%", border: "none", background: "transparent", cursor: "pointer", font: "700 13.5px system-ui", color: "#7a5b00", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
        >
          🎟️ Code gekregen?&nbsp;<span style={{ textDecoration: "underline", textUnderlineOffset: 3 }}>Vul hem hier in</span>
        </button>
      ) : (
        <div>
          <div style={{ font: "800 13.5px/1.4 system-ui", color: "#7a5b00", marginBottom: 4 }}>
            🎟️ Vul je code in — van je gemeente, de voedselbank of de bibliotheek, óf de koppelcode van thuis of van je juf of meester:
          </div>
          {/* Geruststelling (28 aug 2026): mensen openden de balk zonder code
              en dachten dat ze er één nodig hadden om te mogen oefenen. */}
          <div style={{ font: "600 12px/1.45 system-ui", color: "#8a7a3d", marginBottom: 8 }}>
            Geen code? Geen probleem — oefenen is gratis, ook zonder code. Een code van een organisatie geeft je gezin daarbovenop alle Familie-extra&apos;s cadeau; met een koppelcode van thuis of school kunnen zij meekijken hoe het gaat.
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="lk-codebalk-input"
              value={invoer}
              onChange={(e) => setInvoer(e.target.value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === "Enter") activeer(); }}
              placeholder="JOUWCODE2027"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              style={{ flex: 1, minWidth: 0, border: "1.5px solid #d7c98a", borderRadius: 10, padding: "10px 12px", font: "800 14px system-ui", letterSpacing: 1, background: "#fff", color: "#1a2233", caretColor: "#0a7d43" }}
            />
            <button onClick={activeer} style={{ border: "none", borderRadius: 10, padding: "10px 16px", font: "800 13.5px system-ui", color: "#fff", background: "linear-gradient(135deg,#0a7d43,#0b6b39)", cursor: "pointer", whiteSpace: "nowrap" }}>
              Activeren
            </button>
          </div>
          {fout && <div style={{ font: "600 12px/1.4 system-ui", color: "#b42318", marginTop: 7 }}>{fout}</div>}
          {koppelTip && (koppelTip.klaar ? (
            <div style={{ marginTop: 8, background: "rgba(0,200,83,0.10)", border: "1.5px solid rgba(0,150,60,0.5)", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ font: "700 13px/1.45 system-ui", color: "#0a7d43" }}>
                ✓ Gekoppeld{koppelTip.naam ? ` als ${koppelTip.naam}` : ""}! {koppelTip.rol === "leraar"
                  ? "Je juf of meester kan nu lessen voor je klaarzetten."
                  : "Je ouder of verzorger kan nu je voortgang zien."}
              </div>
            </div>
          ) : (
            <div style={{ marginTop: 8, background: "rgba(124,58,237,0.08)", border: "1.5px solid rgba(124,58,237,0.4)", borderRadius: 10, padding: "10px 12px" }}>
              <div style={{ font: "700 12.5px/1.45 system-ui", color: "#5b21b6" }}>
                🔐 Dit is een <strong>koppelcode</strong> van thuis of school — die hoort bij jóuw naam.{" "}
                <a href="/koppelen" style={{ color: "#5b21b6", fontWeight: 800 }}>Kies hier je naam →</a> De code staat daar al ingevuld.
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
