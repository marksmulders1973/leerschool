import { lesAfVoorPlan } from "../../shared/weekplan.js";
import { useState, useEffect, useMemo, useRef, useCallback, useContext } from "react";
import supabase from "../../supabase";
import { metLinkId } from "../../shared/koppeling.js";
import { getLearnPath as lazyGetLearnPath, isGemaakteLes } from "../../learnPaths/pathLoaders.js";
import pathManifest from "../../learnPaths/pathManifest.generated.json";
import MiniQuiz from "../practice/MiniQuiz.jsx";
import MdInline from "../../shared/ui/MdInline.jsx";
import KatexSpan, { splitMath } from "../../shared/ui/KatexSpan.jsx";
import { SUBJECTS } from "../../shared/subjects.js";
import { BRAND } from "../../brand.js";
import { interactive3DEnabled } from "../../shared/featureFlags.js";
import AITutor from "./AITutor.jsx";
import {
  recordWrong as adaptRecordWrong,
  recordRight as adaptRecordRight,
  getWrongChecks as adaptWrongChecks,
  pathWrongMap as adaptPathWrongMap,
  markPathSeen,
  getSeenPaths,
  markRetrievalDue,
  popDueRetrieval,
  peekDueRetrieval,
} from "../../shared/adaptiveStore.js";
import { recordRefAnswer, recordAnswerForPath } from "../mastery/mastery.js";
import { telAntwoordVoorVriend } from "../referral/referral.js";
import { getDayStreak } from "../../shared/dailyGoal.js";
import { sanitizeSvg } from "../../shared/sanitizeSvg.js";
import { shuffleOptions } from "../../shared/shuffleOptions.js";
import { kiesStapVragen, bewaardeStapVragen, vergeetStapVragen, vragenPerBezoek, markeerGezien, vraagSleutel } from "../../shared/geziendeVragen.js";
import VraagUitlegPad, { bumpVraagFouten } from "./VraagUitlegPad.jsx";
import WoordHulpSheet, { vindLesVoorWoord } from "./WoordHulp.jsx";
import { getExamRefsForPath } from "../../learnPaths/examenLookup.js";
import OuderkaartTrigger from "../familie/OuderkaartTrigger.jsx";
import OefenboekjeTrigger from "../oefenboekje/OefenboekjeTrigger.jsx";
import PrintPadLink from "../oefenboekje/PrintPadLink.jsx";
import LegUit from "../familie/LegUit.jsx";
import TrotsMoment, { trotsVoorResultaat } from "../familie/TrotsMoment.jsx";
import ExamenBronBanner from "../../shared/ui/ExamenBronBanner.jsx";
import VoorleesBlok from "../../shared/ui/VoorleesBlok.jsx";
import ExamenPadBanner from "../../shared/ui/ExamenPadBanner.jsx";
import VoorkennisKeten from "../../shared/ui/VoorkennisKeten.jsx";
import { haalKlaargezetVoorKind, markeerGedaan } from "../../shared/ouderKlaargezet.js";
import KwartierPauze, { saveResume, loadResume, clearResume } from "./KwartierPauze.jsx";
import BronTekstInteractief from "./BronTekstInteractief.jsx";
import { actieveBuddyPersona } from "../zoo/buddies.js";
import { TAFEREEL_BY_LEERPAD } from "../zoo/uitvindersData.js";
import { LEERMOMENT_BY_LEERPAD } from "../zoo/parkLeermomenten.js";
import { track, huidigeKindGroep } from "../../utils.js";

// 🎯 Groep-start-aanbod (Mark 1 nov 2026, "werkwoordspelling groep 8 moeilijker"): pad_feedback
// 14 dagen liet zien dat groep 8 de eerste delen van werkwoordspelling "te makkelijk" vond
// (deel 1 "Wat is een werkwoord?" en deel 2 de basisregel). Een aanbod, geen dwang: bovenaan het
// overzicht een extra knop die meteen bij de lastige d/t begint; "Begin bij deel 1" blijft staan.
// Meten: groep_start_toon → groep_start_kies (+ pad_feedback op die delen).
const GROEP_START = {
  "werkwoordsspelling-dt": { groep8: { stap: 2, tekst: "Groep 8? Sla de basis over" } },
};
import PadFeedback, { heeftPadFeedback } from "./PadFeedback.jsx";
import { voortgangPct, beantwoordInDeel } from "./voortgang.js";
import { meldAntwoord } from "../niveau/signalen.js";
import MeldFout from "../../shared/ui/MeldFout.jsx";
import { noteerAntwoord } from "../../shared/herhaalNieuwkomers.js";
import { SteunVraag, SteunOptie, SteunTekst, SteunCtx, UI_STEUN, UI_GETAL, maakSteunMap, steunGoed, useSteun, leesSteuntaal } from "../../shared/ui/SteunTik.jsx";
import LuisterKnop from "../../shared/ui/LuisterKnop.jsx";
import VoorleesSchakelaar from "../../shared/ui/VoorleesSchakelaar.jsx";
import { useVoorleesAltijd, useVanzelfZeggen, zeg, stopZeggen, ZEG, kindIsJong } from "../../shared/voorleesModus.js";
import { zetKlankStand } from "../../shared/klanken.js";

// Nieuwkomerpaden: korte titel ("Woorden" i.p.v. "Woorden — je eerste … (nieuwkomers)"), zodat hij
// vertaalbaar is en niet over twee regels loopt (kliktest 26 sep 2026).
// Voortgang op het apparaat zelf voor kinderen zonder naam (Mark "ga", 27 sep 2026). Sinds de
// lek-fix (v760) bewaart de server voor naamloze kinderen zonder werkende login niets meer; dan
// onthoudt dit apparaat de afgeronde delen, zodat het kind na herladen niet weer bij deel 1 begint.
// Alleen voor naamloos: kinderen met een naam of account gebruiken de server.
const LOKAAL_KEY = "lk_lp_klaar";
function leesLokaal(pathId) {
  try { const a = JSON.parse(localStorage.getItem(LOKAAL_KEY) || "{}")[pathId]; return Array.isArray(a) ? a : []; } catch { return []; }
}
function bewaarLokaal(pathId, stepIdx) {
  try {
    const alle = JSON.parse(localStorage.getItem(LOKAAL_KEY) || "{}");
    const set = new Set(alle[pathId] || []); set.add(stepIdx);
    alle[pathId] = [...set];
    localStorage.setItem(LOKAAL_KEY, JSON.stringify(alle));
  } catch { /* opslag is een extraatje */ }
}

const korteTitel = (path) => (path?.steunTeksten ? String(path.title).split(" — ")[0].replace(/\s*\((nieuwkomers)[^)]*\)\s*$/, "") : path?.title);
import Picto from "../../shared/ui/Picto.jsx";
import GratisLesmateriaal from "../../components/GratisLesmateriaal.jsx";
import PushAanbodKaart from "../../shared/PushAanbodKaart.jsx";

const C = {
  bg: "#0f1729",
  card: "rgba(30,45,70,0.6)",
  border: "#2a3f5f",
  text: "var(--color-text)",
  muted: "var(--color-text-muted)",
  good: "var(--color-brand-primary)",
  bad: "#ff5252",
  accent: "#5b86b8",
  warm: "#ffd54f",
};

// Bug 4c (UX-review): chapter/sectie-labels mogen geen interne vraag-codes
// als "(V11)" of "(V22, V38)" tonen. Defensieve strip — als een title eindigt
// met `(V<digits>[, V<digits>]*)` halen we dat eraf voor de UI. De codes blijven
// in de data staan (handig voor interne verwijzingen + comments).
// Alleen checks met een opties-lijst; `kind: "open"` (acceptedAnswers zonder
// options) kent LearnPath niet en zou crashen. Zie ook gatherPoChecks.
function mcChecks(step) {
  return (step?.checks || []).filter((c) => Array.isArray(c?.options) && c.options.length > 0);
}

function stripInternalCodes(s) {
  if (!s) return s;
  return String(s).replace(/\s*\(V\d+(?:\s*,\s*V\d+)*\)\s*$/i, "").trim();
}

/** Mark UX 2026-05-18: examen-pad-stap-titels beginnen vaak met "Vraag N — "
 *  of "Vraag N - " (origineel examenblad-nummer). In de UI willen we de
 *  stap-positie tonen ("1."), niet het bron-vraagnummer — dat staat al in
 *  de examenBron-banner. Strip de prefix uit display-titels. */
function stripExamenVraagPrefix(s) {
  if (!s) return s;
  return String(s).replace(/^\s*Vraag\s*\d+\s*[—\-·:]\s*/i, "").trim();
}

// 🔊 Tekst om uit te spreken (Mark 29 sep 2026): **vet** eruit; formules ($…$, \frac) niet — de
// stem leest dan de code op. Leeg = niets zeggen (geen luisterknop, niet vanzelf voorlezen).
function spreekTekst(t) {
  const s = String(t ?? "");
  return !s.trim() || s.includes("$") || s.includes("\\") ? "" : s.replace(/\*+/g, "");
}

// Knoptekst + luisterknopje erin (Mark 29 sep 2026, nieuwkomers die nog niet lezen): het kind hoort
// wat de knop doet. Het knopje zelf kiest niets (LuisterKnop stopt de klik). `licht` op een groene knop.
function MetLuister({ aan, tekst, licht = true, children }) {
  if (!aan || !spreekTekst(tekst)) return children;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 10, maxWidth: "100%" }}>
      <span style={{ minWidth: 0 }}>{children}</span>
      <LuisterKnop tekst={spreekTekst(tekst)} maat={34} licht={licht} />
    </span>
  );
}

function renderInline(text) {
  // Ondersteunt **bold**, *bold* (asterisks raken niet-spatie aan beide kanten
  // zodat "2 * 3" niet per ongeluk vet wordt) en [label](url)-markdown-links
  // die als <a>-tag renderen — anders ziet de gebruiker rauwe Markdown-syntax.
  // $...$-formules renderen via KaTeX (lazy geladen, zie KatexSpan).
  const segs = splitMath(text);
  if (segs.some((sg) => sg.type === "math")) {
    return segs.map((sg, si) =>
      sg.type === "math"
        ? <KatexSpan key={`m${si}`} tex={sg.tex} />
        : <span key={`t${si}`}>{renderInline(sg.text)}</span>
    );
  }
  const parts = text.split(/(\*\*[^*]+\*\*|\*\S[^*]*\S\*|\*\S\*|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) {
      return <strong key={i} style={{ color: "#ffffff" }}>{p.slice(2, -2)}</strong>;
    }
    if (p.startsWith("*") && p.endsWith("*") && p.length >= 3 && !p.startsWith("**")) {
      return <strong key={i} style={{ color: "#ffffff" }}>{p.slice(1, -1)}</strong>;
    }
    const linkMatch = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#00b0ff", textDecoration: "underline" }}
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <span key={i}>{p}</span>;
  });
}

function isTableBlock(block) {
  const lines = block.split("\n").filter((l) => l.trim());
  return lines.length >= 2 && lines.every((l) => l.trim().startsWith("|"));
}

function renderTable(block, key) {
  const rows = block
    .split("\n")
    .filter((l) => l.trim().startsWith("|"))
    .map((line) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  if (rows.length < 2) return null;
  // Detecteer separator (---) en verwijder
  const headers = rows[0];
  const isSeparator = (row) => row.every((c) => /^[-:]+$/.test(c));
  const dataRows = rows.slice(1).filter((r) => !isSeparator(r));
  return (
    <div key={key} style={{ overflowX: "auto", margin: "12px 0" }}>
      <table
        style={{
          borderCollapse: "collapse",
          width: "100%",
          fontFamily: "var(--font-body)",
          fontSize: 14,
          color: C.text,
        }}
      >
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th
                key={i}
                style={{
                  padding: "8px 12px",
                  borderBottom: `2px solid ${C.good}`,
                  background: "rgba(0,200,83,0.08)",
                  textAlign: "left",
                  fontWeight: 700,
                  color: "var(--color-text-strong)",
                }}
              >
                {renderInline(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dataRows.map((row, ri) => (
            <tr key={ri} style={{ background: ri % 2 === 0 ? "rgba(255,255,255,0.02)" : "transparent" }}>
              {row.map((c, ci) => (
                <td key={ci} style={{ padding: "7px 12px", borderBottom: `1px solid ${C.border}` }}>
                  {renderInline(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Herleestekst boven de vraag: gewone tekst via MdInline, tabellen als echte tabel.
// Tot 26 dec 2026 zag een kind hier de kale streepjes ("|---|---|") van bv. een dienstregeling.
function TekstMetTabellen({ text }) {
  const delen = [];
  for (const regel of String(text || "").split("\n")) {
    const tabel = regel.trim().startsWith("|");
    const laatste = delen[delen.length - 1];
    if (laatste && laatste.tabel === tabel) laatste.regels.push(regel);
    else delen.push({ tabel, regels: [regel] });
  }
  if (!delen.some((d) => d.tabel && d.regels.length > 1)) return <MdInline text={text} />;
  return delen.map((d, i) => {
    const blok = d.regels.join("\n");
    if (d.tabel && d.regels.length > 1) return renderTable(blok, i);
    return blok.trim() ? <div key={i}><MdInline text={blok.replace(/^\n+|\n+$/g, "")} /></div> : null;
  });
}

function Explanation({ text }) {
  const blocks = text.split("\n\n");
  return (
    <div style={{ lineHeight: 1.65, fontSize: 15, color: C.text }}>
      {blocks.map((block, bi) => {
        if (isTableBlock(block)) return renderTable(block, bi);
        // "## Kopje" op een eigen regel → tussenkop (gebruikerswens bord
        // 2026-06-11: hoofdonderdelen in lange uitleg een eigen header geven
        // zodat ze niet als deel van de lopende zin lezen).
        if (/^##\s+/.test(block.trim()) && !block.includes("\n")) {
          return (
            <h4
              key={bi}
              style={{
                margin: "18px 0 6px",
                fontSize: 15.5,
                fontWeight: 800,
                color: "var(--color-text-strong)",
              }}
            >
              {renderInline(block.trim().replace(/^##\s+/, ""))}
            </h4>
          );
        }
        const lines = block.split("\n");
        const isList = lines.length > 0 && lines.every((l) => l.trim().startsWith("•"));
        if (isList) {
          return (
            <ul key={bi} style={{ paddingLeft: 22, margin: "10px 0" }}>
              {lines.map((l, li) => (
                <li key={li} style={{ marginBottom: 6 }}>{renderInline(l.replace(/^•\s*/, ""))}</li>
              ))}
            </ul>
          );
        }
        return <p key={bi} style={{ margin: "10px 0" }}>{renderInline(block)}</p>;
      })}
    </div>
  );
}

function SvgFigure({ svg }) {
  if (!svg) return null;
  const sized = svg.replace(
    /<svg\b([^>]*)>/i,
    (m, attrs) => {
      const cleaned = attrs.replace(/\s(width|height)="[^"]*"/g, "");
      return `<svg${cleaned} style="width:100%;max-width:460px;height:auto;display:block;margin:0 auto;">`;
    }
  );
  return (
    <div
      style={{
        background: "#0a1424",
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        padding: 14,
        margin: "16px 0",
      }}
      dangerouslySetInnerHTML={{ __html: sanitizeSvg(sized) }}
    />
  );
}

// Tussen-scherm na correct antwoord met evidence. B5.4 (7-bots-review a11y):
// geen auto-advance meer — de trage lezer verloor de aanwijzing halverwege.
// De leerling klikt zelf door zodra hij de quote gelezen heeft.
function CorrectEvidenceCard({ evidence, isLast, onAdvance }) {
  return (
    <div style={cardStyle(C.good)}>
      <div style={{ fontSize: 18, fontWeight: 700, color: C.good, marginBottom: 8 }}>
        ✅ Goed!
      </div>
      <div style={{ fontSize: 14, color: C.text, marginBottom: 6, lineHeight: 1.5 }}>
        Je vond het juiste antwoord. Hier stond de aanwijzing:
      </div>
      <EvidenceQuote text={evidence} label="📍 Hier vond je het" />
      <div style={{ marginTop: 14 }}>
        <button onClick={onAdvance} autoFocus style={btnSecondary()}>
          {isLast ? "Klaar met deze stap ✓" : "Verder ▶"}
        </button>
      </div>
    </div>
  );
}

// Quote-card met de tekst-passage waar het antwoord op staat.
// Gebruikt door wrong-overlay en correctEvidence-mode bij begrijpend-lezen-
// vragen. Mark feedback 2026-05-08: didactisch waardevol om te tonen WAAR
// in de tekst het antwoord stond, niet alleen WAT het was.
function EvidenceQuote({ text, label = "📍 In de tekst staat" }) {
  if (!text) return null;
  return (
    <div style={{
      padding: "10px 12px 10px 14px",
      marginTop: 10,
      borderRadius: 10,
      background: "rgba(255,213,79,0.10)",
      border: "1px solid rgba(255,213,79,0.35)",
      borderLeft: "4px solid #ffd54f",
    }}>
      <div style={{
        fontFamily: "var(--font-display)",
        fontSize: 11,
        fontWeight: 700,
        color: "#ffd54f",
        textTransform: "uppercase",
        letterSpacing: 0.6,
        marginBottom: 6,
      }}>
        {label}
      </div>
      <div style={{ fontSize: 13.5, color: C.text, fontStyle: "italic", lineHeight: 1.5 }}>
        <span aria-hidden="true">"</span>
        <mark style={{
          background: "rgba(255,213,79,0.35)",
          color: C.text,
          padding: "1px 4px",
          borderRadius: 3,
        }}>{text}</mark>
        <span aria-hidden="true">"</span>
      </div>
    </div>
  );
}

// Knop die een YouTube-zoekopdracht opent voor de huidige stap.
// Gebruik bewust een search-URL ipv vaste video-URL: dan is de
// inhoud altijd actueel en is er geen onderhoud aan dode links.
function YoutubeZoekKnop({ pathTitle, stepTitle, subject }) {
  const vakLabel = subject === "taal" ? "Nederlands"
    : subject === "wiskunde" ? "wiskunde"
    : subject || "uitleg";
  const query = `${stepTitle} ${pathTitle} ${vakLabel} uitleg`;
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: "inline-flex", alignItems: "center", gap: 8,
        marginTop: 12, marginBottom: 6,
        padding: "9px 14px",
        background: "linear-gradient(135deg, #ff0000, #c4302b)",
        border: "none", borderRadius: 12,
        color: "var(--color-text-strong)",
        fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700,
        textDecoration: "none",
        boxShadow: "0 3px 12px rgba(255,0,0,0.25)",
        cursor: "pointer",
      }}
    >
      <span style={{ fontSize: 18 }}>🎥</span>
      Bekijk uitleg op YouTube
    </a>
  );
}

export default function LearnPath({ pathId, initialStepIdx, userName, authUser, onBack, onHome, onPickPath }) {
  // QW7 lazy-load STAP 2 voltooid (2026-05-15): volledig async — geen
  // ALL_LEARN_PATHS-import meer. Pad-data komt uit lazy chunk (~50 kB)
  // ipv 5,8 MB bundle. First paint toont 'Laden…'-state (paar honderd ms).
  const [path, setPath] = useState(null);
  // Audit 16-07: faalde de lazy chunk-import (offline, of 404 op een oude
  // chunk-hash na een deploy) dan bleef het scherm voor altijd op "Onderwerp
  // laden…" staan — zonder melding, retry of terug-knop.
  const [pathLoadError, setPathLoadError] = useState(false);
  const [pathLoadPoging, setPathLoadPoging] = useState(0);
  useEffect(() => {
    let cancelled = false;
    if (!pathId) return;
    setPath(null); // reset zodat bij pathId-switch oude pad verdwijnt
    setPathLoadError(false);
    lazyGetLearnPath(pathId).then((loaded) => {
      if (!cancelled) setPath(loaded);
    }).catch((err) => {
      console.warn(`[LearnPath] kon ${pathId} niet laden:`, err.message);
      if (!cancelled) setPathLoadError(true);
    });
    return () => { cancelled = true; };
  }, [pathId, pathLoadPoging]);
  const player = (userName || "Speler").trim() || "Speler";
  // Kind zonder naam (27 sep 2026, kliktocht): allemaal "Speler". Zonder eigen account-id mogen
  // die NIET via de naam voortgang delen — anders ziet elk naamloos kind elkaars afgeronde delen.
  const naamloos = player === "Speler";

  // Als initialStepIdx meegegeven is (vanuit toets-vraag), spring direct naar die stap.
  // Mark UX 2026-05-18: voor examen-paden (id begint met "examen-") skippen we
  // het hoofdstukken-overzicht en starten direct in vraag 1. Een examen is een
  // serie vragen — geen "kies een hoofdstuk"-keuze. "← Overzicht" blijft
  // beschikbaar in step-mode voor wie wil teruggaan.
  const isExamenPad = String(pathId || "").startsWith("examen-");
  const startMode = typeof initialStepIdx === "number" || isExamenPad ? "reading" : "overview";
  const startStep = typeof initialStepIdx === "number" ? initialStepIdx : 0;

  // mode: overview | reading | checking | wrong | correctEvidence | stepDone | allDone
  // correctEvidence = pauze na correct antwoord op begrijpend-lezen-vraag
  // om de aanwijzing in de tekst te tonen (Mark feedback 2026-05-08).
  const [mode, setMode] = useState(startMode);
  const [stepIdx, setStepIdx] = useState(startStep);
  const [checkIdx, setCheckIdx] = useState(0);
  // 👀 Elk nieuw bezoek aan een stap (ook dezelfde stap opnieuw) kiest opnieuw welke vragen
  // er komen (zie checkOrder hieronder). Ophogen in goToStep.
  const [stapBezoek, setStapBezoek] = useState(0);
  // 🎯 Vraag eerst (Mark 29 sep 2026, "ga"): het uitleg-scherm had gemiddeld 220 woorden tekst en de
  // knop "Naar de vragen" stond ~1.500 px diep. Nu opent een deel meteen met vraag 1; de uitleg is een
  // knop ("Eerst de uitleg lezen" boven de vraag, "Lees de uitleg van dit deel" na een fout). Goed →
  // meteen de volgende vraag. Niet bij nieuwkomerpaden (uitleg kort + tikbaar; expert-feedback 29 sep:
  // eerder méér steun nodig) en niet bij examens (brontekst hoort vóór de vraag). Zie `vraagEerst`.
  const [selected, setSelected] = useState(null);
  const [attempts, setAttempts] = useState(1);
  // 2026-05-18 (12-agent-audit, A3 finding #3): micro-celebrate per correct
  // antwoord ipv pas na hele stap. Streak verhoogt elke goed; reset bij fout
  // of stap-wissel. Toont '🔥 N op rij!'-badge bij ≥2.
  const [correctStreak, setCorrectStreak] = useState(0);
  const [completedSteps, setCompletedSteps] = useState(new Set());
  const [loaded, setLoaded] = useState(false);
  const [showMiniQuiz, setShowMiniQuiz] = useState(false);
  // AI-tutor drawer-state. Sluit niet automatisch bij stap-wissel; tutor leest
  // pathId+stepIdx zelf uit en herlaadt history.
  const [showTutor, setShowTutor] = useState(false);
  // WoordHulp (Mark 11 jul): tik op een moeilijk woord → hulp-kaartje met
  // uitleg + buddy-knop + eventuele les over dat woord.
  const [woordHulp, setWoordHulp] = useState(null);
  const [tutorStartVraag, setTutorStartVraag] = useState(null);
  const openWoordHulp = useCallback((w) => {
    try { track("woordhulp_open", { woord: w?.woord, pathId }); } catch { /* */ }
    setWoordHulp(w);
  }, [pathId]);
  // Woord-hulp-kaartje sluit automatisch bij stap-/checkwissel of modewissel
  // (kindertest 12 jul: bleef anders onderin het scherm plakken tijdens het
  // doorlopen van de checks en op het klaar-scherm).
  useEffect(() => { setWoordHulp(null); }, [stepIdx, checkIdx, mode]);
  // Buddy-tutor (Mark 2026-07-01): "Vraag hulp aan Vonk"-knop = het maatje dat
  // de leerling koos (of Vonk) dat meedenkt. Oproepbaar, niet altijd meelopend.
  const [tutorBuddy] = useState(() => actieveBuddyPersona());
  // Onthoud laatste fout-poging zodat de tutor weet wat er net mis ging.
  const [lastWrongAnswer, setLastWrongAnswer] = useState(null);
  // Pilot 2026-05-10: dynamisch uitleg-paneel per vraag (Mark blauwdruk economie).
  const [showUitlegPad, setShowUitlegPad] = useState(false);
  const [showTekstHerlees, setShowTekstHerlees] = useState(false);

  // B0.3 (7-bots-review 2026-06-13): alle flow-timeouts (advance na goed,
  // wrong-delay, interactieve voltooiing) via schedule() zodat ze gecanceld
  // worden bij stap-wissel / terug-naar-overzicht / unmount. Zonder dit
  // vuurde completeStep of setMode("wrong") nog ná navigatie en sleurde de
  // leerling terug naar een verlaten context.
  const pendingTimersRef = useRef([]);
  // 📝 Per vraag bijhouden hoeveel keer er fout geantwoord werd vóór het goede
  // antwoord (Mark 4 sep 2026: de ouder wil per vraag zien hoe het ging). Een
  // ref en geen state: het hoeft niets te hertekenen, het gaat alleen mee naar
  // de database bij completeStep(). Sleutel = de echte vraag-index, want de
  // volgorde kan door checkOrder geschud zijn.
  //
  // ⚠️ Moet hier staan, bóven alle conditionele returns. Stond eerst vlak boven
  // goToStep() — dus ná `if (!path) return ...` — waardoor het aantal hooks
  // veranderde zodra het lazy geladen pad binnenkwam: React error #310 en een
  // wit scherm bij élk leerpad.
  const checkFoutenRef = useRef({});
  // 🧭 Idee BD (Mark 25 sep 2026, "maak maar"): na 3 eerste pogingen op rij fout in één deel stelt de app
  // zelf voor om eerst de uitleg te doen, i.p.v. het kind te laten doorklikken (aanleiding: breuken 24%).
  // Eén keer per deel. Meten: bijsturen_aangeboden → _ja/_nee → bijsturen_deel_klaar.
  const foutReeksRef = useRef(0);
  const bijsturenRef = useRef({}); // stepIdx → "aangeboden" | "ja" | "nee"
  const [toonBijsturen, setToonBijsturen] = useState(false);
  const [uitlegSimpeler, setUitlegSimpeler] = useState(false);
  // Eerste-poging-score van deze sessie (B0.6) — voedt het AllDone-scherm.
  const sessionScoreRef = useRef({ tries: 0, correct: 0 });
  // 📈 Niveaulijn fase 1: wanneer kwam deze vraag in beeld, hoe vaak hulp gebruikt (signalen.js)
  const vraagStartRef = useRef(Date.now());
  const hintsRef = useRef(0);
  useEffect(() => { vraagStartRef.current = Date.now(); hintsRef.current = 0; }, [stepIdx, checkIdx]);
  const schedule = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    pendingTimersRef.current.push(id);
    return id;
  }, []);
  const clearPendingTimers = useCallback(() => {
    pendingTimersRef.current.forEach(clearTimeout);
    pendingTimersRef.current = [];
  }, []);
  useEffect(() => clearPendingTimers, [clearPendingTimers]);

  // ── Stop & hervat exact (SH1-SH3, Mark 1 aug 2026) ──────────────────
  // SH1 — altijd autosaven: bij élke overgang (stap, vraag, modus) wordt de
  // plek bewaard. Weggaan is dus altijd veilig, ook zonder de stop-knop.
  useEffect(() => {
    if (!path || mode === "overview" || mode === "allDone") return;
    saveResume(player, pathId, stepIdx, checkIdx);
  }, [path, player, pathId, stepIdx, checkIdx, mode]);
  // Pad afgerond → bewaarplek opruimen (anders wijst "verder waar je was"
  // naar een al voltooid pad).
  useEffect(() => {
    if (mode === "allDone") clearResume(player);
  }, [mode, player]);
  // 3 okt 2026 (Kwartierplan stap 3): pad af → klaargezette les van ouder of juf
  // vanzelf op "gedaan", zodat de ouder het vinkje ziet zonder dat het kind
  // zelf hoeft af te vinken. Stil falen: dit is comfort, geen vereiste.
  useEffect(() => {
    if (mode !== "allDone" || naamloos || !pathId) return;
    let stop = false;
    haalKlaargezetVoorKind(player).then((rijen) => {
      if (stop) return;
      rijen.filter((it) => it.path_id === pathId && !it.gedaan)
        .forEach((it) => { markeerGedaan(it.id, player, true, it.bron).catch(() => {}); });
    }).catch(() => {});
    // 📅 Weekplanner (9 nov 2026): staat deze les vandaag gepland, dan ook daar op gedaan.
    lesAfVoorPlan(player, pathId);
    return () => { stop = true; };
  }, [mode, player, pathId, naamloos]);
  // SH3 — exact hervatten: kom je binnen op dezelfde plek (zelfde pad + stap),
  // zet dan de bewaarde vraag-positie terug zodra het pad geladen is. Alleen
  // binnen bereik — content kan gewijzigd zijn. NB de checks-volgorde is
  // adaptief (fout-eerst) maar wordt uit dezelfde persistente fout-map
  // afgeleid, dus de index wijst vrijwel altijd naar dezelfde vraag.
  // Stap-index begrenzen (Fable-review 2 sep 2026): een bewaarde plek
  // (localStorage-resume, curriculum, takenlijst) kan na het snoeien van
  // stappen buiten het pad wijzen → `step` undefined → crash op step.title.
  useEffect(() => {
    const n = path?.steps?.length || 0;
    if (n && stepIdx >= n) setStepIdx(n - 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, stepIdx]);
  const resumeAppliedRef = useRef(false);
  // F10 (Fable-review 2 sep 2026): de bewaarde vraag-index werd hier wél gezet,
  // maar startCheck() ("Naar de vragen ▶") reset naar 0 → kind begon tóch bij
  // vraag 1. Nu onthouden we 'm in een ref die startCheck één keer opmaakt.
  const resumeCheckIdxRef = useRef(null);
  useEffect(() => {
    if (!path || resumeAppliedRef.current) return;
    resumeAppliedRef.current = true;
    try {
      const r = loadResume(player);
      if (r && r.pathId === pathId && r.stepIdx === stepIdx && typeof r.checkIdx === "number") {
        if (r.checkIdx > 0 && r.checkIdx < checkOrder.length) {
          setCheckIdx(r.checkIdx);
          resumeCheckIdxRef.current = r.checkIdx;
        }
      }
    } catch { /* */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, player, pathId, stepIdx]);
  // SH2 — "even stoppen"-knop: plek is al bewaard; dit is vooral de
  // geruststelling in kindtaal + een nette afsluiting naar home.
  const [stopBevestigd, setStopBevestigd] = useState(false);
  // Stop-mening (Mark 15 okt 2026): wie stopt na ≥2 vragen in dit deel krijgt in het
  // bewaard-scherm "Hoe ging het tot nu toe?". Niet bij nieuwkomerpaden (onvertaald) en
  // één keer per deel per apparaat. Dan gaat het scherm niet vanzelf weg: het kind tikt
  // een mening (→ na 1,2 s naar huis) of "Naar huis".
  const [stopVraag, setStopVraag] = useState(null);
  const stopEnBewaar = useCallback(() => {
    const gedaan = beantwoordInDeel(checkIdx, mode);
    try { saveResume(player, pathId, stepIdx, checkIdx); } catch { /* */ }
    try { track("leerpad_stop_bewaard", { pathId, stepIdx, checkIdx, beantwoord: gedaan }); } catch { /* */ }
    setStopBevestigd(true);
    if (gedaan >= 2 && !path?.steunTeksten && !heeftPadFeedback(pathId, stepIdx, "stop")) {
      setStopVraag({ beantwoord: gedaan });
      return;
    }
    schedule(() => { if (onHome) onHome(); }, 1200);
  }, [player, pathId, stepIdx, checkIdx, mode, path, schedule, onHome]);

  // Begripscheck-na-uitlegPad (Roediger-Karpicke retrieval, 2026-05-16):
  // bij entry van een latere stap, peek of er een check uit een vorige stap
  // klaar staat voor herhaling. Als ja, banner + modal-flow zichtbaar.
  // `null` = geen pending retrieval voor deze step-context.
  const [retrievalChallenge, setRetrievalChallenge] = useState(null);

  // VoorkennisKeten fase 3 (2026-05-14): markeer pad als 'ooit gezien' bij
  // mount. Verzamel volledige seen-set in state voor mastery-detectie.
  useEffect(() => {
    if (pathId) markPathSeen(pathId);
    // Meting trechter (29 sep 2026): openen → deel begonnen → (uitleg) → antwoord. Er was
    // vóór deze datum géén meetpunt op het openen van een leerpad, alleen op het antwoord.
    if (pathId) { try { track("leerpad_open", { pad: pathId, start: startMode }); } catch { /* */ } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathId]);
  const seenIds = useMemo(() => getSeenPaths(), [pathId, stepIdx]);

  // Begripscheck-na-uitlegPad: bij entry van een stap kijken of er een
  // retrieval-check klaarstaat uit een vorige stap. Non-destructive peek;
  // pas bij klik op de banner wordt de check echt gepopt.
  const [retrievalAvailable, setRetrievalAvailable] = useState(null);
  useEffect(() => {
    if (!pathId || stepIdx == null) return;
    const due = peekDueRetrieval(pathId, stepIdx);
    setRetrievalAvailable(due);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathId, stepIdx]);

  // Voortgang ophalen bij start
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Eigen rijen ophalen: met account op user_id; met een echte naam ook de oude
        // naam-rijen zonder account. Naamloos zonder account: niets ophalen (niet te
        // onderscheiden van andere naamloze kinderen) — dan alleen wat dit apparaat onthield (lk_lp_klaar).
        const uid = authUser?.id || null;
        if (naamloos && !uid) { const lok = leesLokaal(pathId); if (!cancelled && lok.length) setCompletedSteps(new Set(lok)); return; }
        let q = supabase.from("learn_progress").select("step_idx").eq("learn_path_id", pathId);
        if (naamloos) q = q.eq("user_id", uid);
        else q = q.eq("player_name", player).or(uid ? `user_id.eq.${uid},user_id.is.null` : "user_id.is.null");
        const { data, error } = await q;
        if (cancelled) return;
        // supabase-js v2 throwt niet — error-veld expliciet checken (B0.4)
        if (error) console.warn("[LearnPath] voortgang laden faalde:", error.message);
        const gedaan = [...(Array.isArray(data) ? data.map((r) => r.step_idx) : []), ...(naamloos ? leesLokaal(pathId) : [])];
        if (gedaan.length > 0) setCompletedSteps(new Set(gedaan));
      } catch (e) {
        // stil falen
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pathId, player, authUser?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hooks (incl. useMemo) MOETEN vóór elke conditional early-return staan,
  // anders breekt de rules-of-hooks zodra `path` van null naar geladen gaat.
  const step = path ? path.steps[stepIdx] : null;
  // Alleen meerkeuze-checks (Fable-review 2 sep 2026): 100 checks in 38 paden
  // zijn `kind: "open"` zonder `options` — LearnPath heeft geen open-invoer,
  // dus `currentCheck.options.map` crashte achteraan de stap (bv. breuken
  // stap 15, check 16). Zelfde filter als gatherPoChecks in citoMixVragen.
  const checks = mcChecks(step);

  // Adaptief: foute checks van vorige bezoek eerst herhalen.
  // checkOrder is een mapping van weergavevolgorde → originele checkIdx.
  // 👀 Per bezoek hoogstens 5 vragen, nieuwe eerst (Mark 8 okt 2026): stappen krijgen 10+ vragen,
  // maar een bezoek moet in het kwartier passen. Volgorde: vorige keer fout → nooit gezien op dit
  // apparaat → langst geleden gezien. De keuze blijft bewaard tot de stap af is, zodat checkIdx
  // (= plek in déze keuze) bij hervatten naar dezelfde vraag wijst. Examens: alle vragen.
  const checkOrder = useMemo(
    () => kiesStapVragen({ pathId, stepIdx, checks, fouteIdx: adaptWrongChecks(pathId, stepIdx), max: isExamenPad ? Infinity : undefined }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pathId, stepIdx, step, checks.length, stapBezoek]
  );
  const realCheckIdx = checkOrder[checkIdx] ?? checkIdx;
  const rawCheck = checks[realCheckIdx];

  // Voortgangs-badge per stap voor Overview (vol = geheel beheerst).
  // 🌍 Nieuwkomerpaden (`steunTeksten`): álle teksten tikbaar in de eigen taal (Mark 24 sep).
  const steunMap = useMemo(() => (path?.steunTeksten ? maakSteunMap(UI_STEUN, path.steunTeksten) : null), [path]);
  const vraagEerst = !steunMap && !isExamenPad;
  // 📖 Leestekst-stap (Mark 4 okt 2026, twee meldingen "ik snap niet waar de tekst ligt"): bij vraag-eerst
  // zat de leestekst achter "Terug naar de tekst" (dicht). Heeft de stap een leestekst, dan staat die nu
  // standaard open boven elke vraag — met alleen de tekst, zonder de uitleg eromheen.
  const stapLeesTekst = step?.leesTekst || (/(op basis van (de|het) (tekst|verhaal)|lees (eerst |nog eens |nogmaals )?(de|het) (tekst|verhaal)|beantwoord de \d+ vragen)/i.test(String(step?.explanation || "")) ? step.explanation : null);
  // Mark 5 okt 2026 (verkeer groep 4): "ook hier moet ik eerst de tekst openen, zet de tekst gewoon
  // altijd open". Sindsdien staat de uitleg van de stap standaard open boven de vraag; dichtklappen kan.
  useEffect(() => { setShowTekstHerlees(true); }, [stepIdx, stapLeesTekst]);
  const wrongPerStep = useMemo(() => adaptPathWrongMap(pathId), [pathId, stepIdx, mode, attempts]);

  // Veel leerpaden hebben de juiste optie op index 0 staan; door per check
  // de opties (en bijhorende wrongHints) te schudden voorkomen we dat de
  // speler altijd 'A' kan kiezen. Stabiel binnen één check (memo op
  // pathId+stepIdx+checkIdx), reshuffle bij volgende check of stap.
  const currentCheck = useMemo(() => {
    if (!rawCheck) return null;
    return shuffleOptions(rawCheck);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathId, stepIdx, checkIdx, rawCheck]);

  // 🔊 Luisteren i.p.v. lezen (Mark 29 sep 2026, mail nieuwkomers-directeur: "het merendeel van onze
  // leerlingen is ongeletterd"). `voorleesAan` = de "alles voorlezen"-stand: vraag en uitleg klinken
  // vanzelf, de reactie na een antwoord wordt uitgesproken. `luisterStand` = die stand óf een
  // nieuwkomerpad: luisterknopjes bij de antwoorden, de titels en de hoofdknop.
  const voorleesAan = useVoorleesAltijd();
  const isNieuwkomerPad = /-nieuwkomers$/.test(String(pathId || ""));
  const luisterStand = voorleesAan || isNieuwkomerPad;
  // 🔤 Klankzuiver pad (28 okt 2026, CSG De Waard: "de 'tee' i.p.v. de t"): losse letters klinken als
  // klank via een opname, niet als lettertitel. Alleen aan zolang dit pad open is.
  const klankzuiver = !!path?.klankzuiver;
  useEffect(() => { zetKlankStand(klankzuiver); return () => zetKlankStand(false); }, [klankzuiver]);
  // Eén sleutel per scherm: een vraag (ook na fout/goed/deel-klaar) of de uitleg van een deel.
  const vraagFase = mode === "checking" || mode === "wrong" || mode === "correctEvidence" || mode === "stepDone";
  const schermSleutel = mode === "reading" ? `u${stepIdx}` : vraagFase ? `v${stepIdx}-${checkIdx}` : mode;
  // Stand net aangezet met de schakelaar? Dan dít scherm niet vanzelf voorlezen — anders breekt het
  // de zin van de schakelaar ("Ik lees alles voor…") na 350 ms af. Vanaf het volgende scherm wel.
  const vorigAanRef = useRef(voorleesAan);
  const aanGezetOpRef = useRef(null);
  if (vorigAanRef.current !== voorleesAan) {
    vorigAanRef.current = voorleesAan;
    aanGezetOpRef.current = voorleesAan ? schermSleutel : null;
  }
  const vanzelf = voorleesAan && aanGezetOpRef.current !== schermSleutel;
  // Alleen bij een nieuwe vraag / nieuw uitlegscherm (de tekst of de fase wisselt), niet bij elke render.
  // Na een fout blijft de vraag-fase actief, zodat de uitgesproken hint niet wordt afgebroken.
  useVanzelfZeggen(spreekTekst(currentCheck?.q), vanzelf && vraagFase && !!currentCheck && !step?.interactiveComponent);
  const uitlegSpraak = spreekTekst(step?.explanation);
  useVanzelfZeggen(uitlegSpraak ? [spreekTekst(stripExamenVraagPrefix(step.title)), uitlegSpraak].filter(Boolean).join(". ") : "", vanzelf && mode === "reading");
  useVanzelfZeggen(ZEG.klaar, vanzelf && mode === "allDone");
  // Overzicht (5 okt 2026): ook het eerste scherm van een pad klinkt vanzelf als de stand aanstaat —
  // daarvoor was dit het enige stille scherm tussen /nieuwkomers (spreekt) en de vragen (spreken).
  useVanzelfZeggen(path?.intro ? [spreekTekst(stripExamenVraagPrefix(path.title || "")), spreekTekst(path.intro)].filter(Boolean).join(". ") : "", vanzelf && mode === "overview");
  // VoorleesBlok ("🔊 Lees voor") spreekt buiten zeg() om. Tikt het kind erop terwijl de vanzelf-stem
  // nog praat, dan die eerst netjes stoppen — anders start die na de onderbreking opnieuw en praten ze door elkaar.
  const stopVanzelfBijLeesVoor = (e) => {
    if (e.target?.closest?.('button[aria-label="Lees deze tekst voor"]')) stopZeggen();
  };

  // Uitleg openen vanuit een vraag: onthoud de vraag, zodat "Terug naar de vraag" hier verdergaat
  // (en niet bij vraag 1). Meten: leerpad_uitleg_open {na: vooraf | fout | hulp | bijsturen}.
  const naarUitleg = (na) => {
    resumeCheckIdxRef.current = checkIdx;
    try { track("leerpad_uitleg_open", { pad: pathId, stap: stepIdx, vraag: checkIdx, na }); } catch { /* */ }
    if (na !== "vooraf") hintsRef.current += 1;
    setMode("reading");
  };

  if (!path) {
    // Onderscheid loading (pad bestaat, nog niet geladen) van niet-gevonden.
    const existsInManifest = isGemaakteLes(pathId) || pathManifest.some((p) => p.id === pathId);
    if (existsInManifest) {
      if (pathLoadError) {
        return (
          <div style={{ padding: 24, color: C.text, textAlign: "center" }}>
            <p style={{ fontSize: 40, margin: "0 0 8px" }}>📡</p>
            <p>Dit onderwerp kan nu even niet laden. Check je internet en probeer het opnieuw.</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 12 }}>
              <button onClick={() => setPathLoadPoging((p) => p + 1)} style={btnPrimary()}>🔄 Opnieuw proberen</button>
              <button onClick={onHome} style={btnSecondary()}>Terug naar home</button>
            </div>
          </div>
        );
      }
      return (
        <div style={{ padding: 24, color: C.text, textAlign: "center" }}>
          <p style={{ opacity: 0.7 }}>Onderwerp laden…</p>
        </div>
      );
    }
    return (
      <div style={{ padding: 24, color: C.text }}>
        <p>Dit onderwerp bestaat niet (meer).</p>
        <button onClick={onHome} style={btnSecondary()}>Terug naar home</button>
      </div>
    );
  }

  const totalSteps = path.steps.length;

  // Volgende-stap-suggestie bij overview: eerste niet-voltooide
  const firstUnfinishedIdx = (() => {
    for (let i = 0; i < totalSteps; i++) {
      if (!completedSteps.has(i)) return i;
    }
    return null;
  })();

  const goToStep = (idx, vanafVraag = 0) => {
    clearPendingTimers();
    checkFoutenRef.current = {};
    foutReeksRef.current = 0;
    setToonBijsturen(false);
    setUitlegSimpeler(false);
    setStepIdx(idx);
    setStapBezoek((b) => b + 1);
    setCheckIdx(vanafVraag);
    setSelected(null);
    setAttempts(1);
    setShowUitlegPad(false);
    setShowTekstHerlees(true);
    // Hervatten bij een latere vraag (kliktocht 29 sep 2026): in vraag-eerst-modus staat checkIdx
    // meteen goed; bij uitleg-eerst pakt "Naar de vragen" 'm op via resumeCheckIdxRef.
    resumeCheckIdxRef.current = vanafVraag > 0 ? vanafVraag : null;
    const vragen = mcChecks(path.steps[idx]);
    setMode(vraagEerst && vragen.length > 0 ? "checking" : "reading");
    try { track("leerpad_deel_open", { pad: pathId, stap: idx, start: vraagEerst && vragen.length > 0 ? "vraag" : "uitleg" }); } catch { /* */ }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goOverview = () => {
    clearPendingTimers();
    setMode("overview");
  };

  const startCheck = () => {
    setMode("checking");
    // Exact hervatten (F10): eenmalig bij de bewaarde vraag verdergaan.
    const hervat = resumeCheckIdxRef.current;
    resumeCheckIdxRef.current = null;
    try { track("leerpad_naar_vragen", { pad: pathId, stap: stepIdx, terug_naar_vraag: typeof hervat === "number" ? hervat : null }); } catch { /* */ }
    setCheckIdx(typeof hervat === "number" ? hervat : 0);
    setSelected(null);
    setAttempts(1);
  };

  const handlePick = (i) => {
    if (mode !== "checking") return;
    setSelected(i);
    // 🤝 Vrienden-werven: elk echt beantwoord vraagje telt mee voor de
    // activatie van een via ?vriend=CODE binnengekomen bezoeker.
    telAntwoordVoorVriend();
    // B0.6 (7-bots-review): tel eerste pogingen van DEZE sessie voor de
    // AllDone-score. De oude berekening (totaal − persistente fout-set uit
    // adaptiveStore) telde fouten van vorige weken mee → "6 van de 10 meteen
    // goed" terwijl de leerling vandaag alles goed had.
    if (attempts === 1) {
      sessionScoreRef.current.tries += 1;
      if (i === currentCheck.answer) sessionScoreRef.current.correct += 1;
      // 👀 Gezien = beantwoord (eerste poging). Niet bij tonen: een vraag die in beeld kwam maar
      // waar het kind wegklikte, telt nog als nieuw. Sleutel op de originele vraagtekst.
      try { markeerGezien(vraagSleutel(pathId, rawCheck?.q)); } catch { /* */ }
      // 🔁 Nieuwkomerpaden: vraag in het herhaal-doosje (komt na 1, 2, 4, 8 dagen terug op /nieuwkomers).
      if (path?.steunTeksten) noteerAntwoord(pathId, stepIdx, currentCheck.q, i === currentCheck.answer, currentCheck.options?.[currentCheck.answer]);
      // 25 sep 2026: leerpad-antwoorden werden niet als event gemeten (alleen learn_progress), dus "sommen"
      // in het dagrapport miste al het oefenen in leerpaden — ook de nieuwkomers. Eerste poging per vraag.
      // 16 okt 2026: + stap en vraag (hash van de vraagtekst, zelfde als geziendeVragen) → moeilijkheidsgetal per vraag.
      try { track("question_answered", { bron: "leerpad", pad: pathId, stap: stepIdx, vraag: vraagSleutel(pathId, rawCheck?.q).split("|")[1], is_correct: i === currentCheck.answer, steuntaal: path?.steunTeksten ? leesSteuntaal() : undefined }); } catch { /* */ }
      try { meldAntwoord({ pathId, correct: i === currentCheck.answer, ms: Date.now() - vraagStartRef.current, hints: hintsRef.current, bron: "leerpad" }); } catch { /* */ }
      // 📒 Rapport (Mark 25 okt 2026: "laat de leerpad vragen ook meetellen"): eerste poging per
      // vraag telt mee in het cijfer van het vak (topic_mastery, incl. laatste-50-rijtje).
      // Herkansingen met hint tellen niet, anders zakt het cijfer onterecht. Alleen met een naam.
      if (player && player !== "Speler") {
        recordAnswerForPath({ playerName: player, pathId, isCorrect: i === currentCheck.answer, userId: authUser?.id || null }).catch(() => {});
      }
      if (i === currentCheck.answer) foutReeksRef.current = 0;
      else {
        foutReeksRef.current += 1;
        if (foutReeksRef.current >= 3 && !bijsturenRef.current[stepIdx]) {
          bijsturenRef.current[stepIdx] = "aangeboden";
          setToonBijsturen(true);
          try { track("bijsturen_aangeboden", { pad: pathId, stap: stepIdx }); } catch { /* */ }
        }
      }
    }
    // B6 niveau-indicatie: tel alleen de EERSTE poging op een referentieniveau-
    // getagde vraag (correct na 2× fout is geen beheersing — geen giswerk).
    // Voedt uitsluitend de ouder-mail, nooit kind-facing.
    if (attempts === 1 && currentCheck?.ref && step?.refOnderdeel && step.refOnderdeel !== "geen") {
      recordRefAnswer({
        playerName: player,
        onderdeel: step.refOnderdeel,
        ref: currentCheck.ref,
        isCorrect: i === currentCheck.answer,
      }).catch(() => {});
    }
    // 🔊 Voorlees-stand: reactie uitspreken (synchroon in de tik — Android weigert spraak na een timeout).
    // Fout → "Nog niet…" + de denkprikkel van dít antwoord. De zichtbare teksten blijven zoals ze zijn.
    if (voorleesAan) {
      zeg(i === currentCheck.answer ? ZEG.goed : [ZEG.fout, spreekTekst(currentCheck.wrongHints?.[i])].filter(Boolean).join(" "));
    }
    if (i === currentCheck.answer) {
      setLastWrongAnswer(null);
      setCorrectStreak((s) => s + 1);
      // A2 (10-agent didactiek 2026-05-10): elke correcte poging telt als
      // beheerst — ook ná wrongHint + uitlegpad + retry. Anders straft het
      // systeem leerlingen die wel ECHT bijleren via de uitleg.
      adaptRecordRight(pathId, stepIdx, realCheckIdx);
      // Begripscheck-na-uitlegPad (Roediger-Karpicke retrieval-practice, 2026-05-16):
      // correct antwoord terwijl het uitlegpad open staat = de leerling heeft net
      // uitleg gezien én kan het toepassen. Markeer voor retrieval-herhaling
      // in een latere stap. Voorwaarde: uitlegPad bestaat én was zichtbaar
      // (sluit retrieval uit van pure-recall-correcties zonder uitleg).
      if (showUitlegPad && currentCheck.uitlegPad) {
        markRetrievalDue(pathId, stepIdx, realCheckIdx);
      }
      // Bij begrijpend-lezen-vragen met `evidence`: pauzeer en toon aan de
      // leerling waar in de tekst het antwoord stond (didactiek-feedback Mark).
      if (currentCheck.evidence) {
        setMode("correctEvidence");
        return;
      }
      schedule(() => {
        if (checkIdx + 1 < checkOrder.length) {
          setCheckIdx(checkIdx + 1);
          setSelected(null);
          setAttempts(1);
          setShowTekstHerlees(true);
        } else {
          completeStep();
        }
        // Bij een check met reveal-video (Mark 2026-06-14): geef de video de tijd
        // om af te spelen vóór we doorschakelen, zodat de leerling de afloop ziet.
        // Voorlees-stand: iets langer, zodat "Goed zo!" niet door de volgende vraag wordt afgekapt.
      }, currentCheck.bronVideo ? 6200 : voorleesAan ? 1700 : 1100);
    } else {
      // Onthoud welke optie de leerling fout koos zodat de AI-tutor erop
      // kan reageren als de leerling om hulp vraagt.
      setLastWrongAnswer(currentCheck.options?.[i] || null);
      setCorrectStreak(0);
      adaptRecordWrong(pathId, stepIdx, realCheckIdx);
      checkFoutenRef.current[realCheckIdx] = (checkFoutenRef.current[realCheckIdx] || 0) + 1;
      // Tel fout per vraag voor adaptief uitlegpad-niveau (auto-switch naar simpeler bij ≥2).
      // Audit 2026-05-13 QW2: examenBron-conditie verwijderd zodat ALLE 2000+ uitlegPad-checks
      // adaptief werken, niet alleen de 61 examenvragen.
      if (currentCheck.uitlegPad) {
        bumpVraagFouten(`${pathId}__${stepIdx}__${realCheckIdx}`);
      }
      // Micro-interactie (2026-06-13): laat de fout gekozen knop eerst even
      // zichtbaar rood kleuren + zacht schudden vóór het hint-kaartje komt —
      // anders verdwijnt de vraag abrupt en mist de leerling wélke optie fout
      // was. 550ms ≈ duur van lk-wrong-shake + korte naloop.
      schedule(() => setMode("wrong"), 550);
    }
  };

  // Doorgaan-handler na correctEvidence-pauze.
  const advanceAfterEvidence = () => {
    if (checkIdx + 1 < checkOrder.length) {
      setCheckIdx(checkIdx + 1);
      setSelected(null);
      setAttempts(1);
      setShowTekstHerlees(true);
      setMode("checking");
    } else {
      completeStep();
    }
  };

  // Voor interactieve 3D-componenten (step.interactiveComponent). Component
  // toont eigen feedback en roept onAnswer(correct, optionId). We mappen
  // dat op dezelfde flow als handlePick: bij correct → completeStep, bij
  // fout → attempts ophogen (component houdt de visuele feedback aan).
  const handleInteractiveAnswer = (correct /*, optionId */) => {
    if (mode !== "checking") return;
    if (correct) {
      schedule(() => completeStep(), 1200);
    } else {
      setAttempts((a) => a + 1);
      checkFoutenRef.current[realCheckIdx] = (checkFoutenRef.current[realCheckIdx] || 0) + 1;
    }
  };

  const tryAgain = () => {
    setSelected(null);
    setAttempts(attempts + 1);
    setMode("checking");
  };

  const completeStep = async () => {
    if (bijsturenRef.current[stepIdx]) {
      try { track("bijsturen_deel_klaar", { pad: pathId, stap: stepIdx, keuze: bijsturenRef.current[stepIdx] }); } catch { /* */ }
    }
    setToonBijsturen(false);
    const newDone = new Set(completedSteps);
    newDone.add(stepIdx);
    setCompletedSteps(newDone);
    setMode("stepDone");
    // Meting (15 okt 2026): er was geen event voor "deel af", alleen de rij in learn_progress
    // (en die ontbreekt bij kinderen zonder naam). Nodig voor het antwoordpercentage van pad_feedback.
    try { track("leerpad_deel_af", { pad: pathId, stap: stepIdx, herhaling: completedSteps.has(stepIdx) }); } catch { /* */ }
    // 👀 Stap af → bewaarde vraagkeuze vergeten; het volgende bezoek kiest weer nieuwe vragen.
    try { vergeetStapVragen(pathId, stepIdx); } catch { /* */ }
    // B0.4 (7-bots-review): supabase-js v2 throwt niet — de oude try/catch
    // ving dus nooit iets en een RLS-/offline-fout verdween geruisloos
    // terwijl de UI "voltooid!" toonde. Nu: error-veld checken + 1 retry.
    // check_fouten = per vraag van deze stap het aantal foute pogingen, in
    // de volgorde waarin de vragen in het leerpad staan. `attempts` blijft
    // staan voor oude lezers, maar die telde alleen de láátste vraag mee.
    const foutenPerVraag = checks.map((_, i) => checkFoutenRef.current[i] || 0);
    const row = metLinkId({
      player_name: player,
      user_id: authUser?.id || null,
      learn_path_id: pathId,
      step_idx: stepIdx,
      attempts,
      check_fouten: foutenPerVraag,
    });
    // F1 (Fable-review, 2 sep 2026): sleutel was (player_name, pad, stap) →
    // een tweede kind met dezelfde voornaam kon nooit opslaan (upsert werd
    // een UPDATE van andermans rij → RLS 403). Nu: generated column
    // owner_key = user_id, of 'naam:<naam>' voor rijen zonder account.
    // owner_key zelf NIET meesturen (generated). Migratie 20260902_f1.
    const opts = { onConflict: "owner_key,learn_path_id,step_idx" };
    // Kindertest 12 jul: bij een verlopen sessie had de app nog een gecachte
    // authUser.id, maar het DB-verzoek was anoniem → RLS weigerde (403, want
    // user_id ≠ null bij auth.uid()=null). Los op door bij een RLS-/permissie-
    // fout terug te vallen op user_id=null (legacy naamloos) zodat de voortgang
    // tóch bewaard wordt in plaats van geruisloos te verdwijnen.
    const isRlsError = (e) => e && (e.code === "42501" || /row-level security|permission denied/i.test(e.message || ""));
    // Naamloos zonder account: niet opslaan als gedeelde "Speler"-rij (zie laden hierboven).
    if (naamloos) bewaarLokaal(pathId, stepIdx);
    if (naamloos && !row.user_id) return;
    try {
      const { error } = await supabase.from("learn_progress").upsert(row, opts);
      if (error) {
        const fallbackRow = isRlsError(error) && row.user_id != null && !naamloos ? { ...row, user_id: null } : row;
        await new Promise((r) => setTimeout(r, 1500));
        const { error: retryError } = await supabase.from("learn_progress").upsert(fallbackRow, opts);
        if (retryError) console.warn("[LearnPath] voortgang NIET opgeslagen:", retryError.message);
      }
    } catch (e) {
      // netwerk volledig weg — voortgang blijft deze sessie in state staan
    }
  };

  const goNext = () => {
    if (stepIdx + 1 >= totalSteps) {
      setMode("allDone");
    } else {
      goToStep(stepIdx + 1);
    }
  };

  // 14 okt 2026: per vraag i.p.v. per deel — na de eerste som beweegt de balk al (voortgang.js).
  const progressPct = voortgangPct({
    afgerondeDelen: completedSteps.size,
    totaalDelen: totalSteps,
    deelIsAf: completedSteps.has(stepIdx),
    beantwoord: beantwoordInDeel(checkIdx, mode),
    vragenInDeel: checkOrder.length || 0,
  });

  // ─── Render ────────────────────────────
  if (mode === "overview") {
    return (
      <SteunCtx.Provider value={steunMap}>
      <Overview
        path={path}
        completedSteps={completedSteps}
        firstUnfinishedIdx={firstUnfinishedIdx}
        progressPct={progressPct}
        onPickStep={goToStep}
        hervat={(() => {
          // Bewaarde plek (⏸ stop / weggeklikt): toon "Doorgaan: deel X, vraag Y" i.p.v. "Begin bij deel 1".
          try {
            const r = loadResume(player);
            if (r && r.pathId === pathId && typeof r.stepIdx === "number" && r.stepIdx < path.steps.length && !completedSteps.has(r.stepIdx)) {
              const n = (bewaardeStapVragen(pathId, r.stepIdx) || []).length || vragenPerBezoek(mcChecks(path.steps[r.stepIdx]).length, isExamenPad ? Infinity : undefined);
              const v = typeof r.checkIdx === "number" && r.checkIdx > 0 && r.checkIdx < n ? r.checkIdx : 0;
              if (r.stepIdx > 0 || v > 0) return { stepIdx: r.stepIdx, checkIdx: v };
            }
          } catch { /* */ }
          return null;
        })()}
        onBack={onBack}
        onHome={onHome}
        loaded={loaded}
        wrongPerStep={wrongPerStep}
        luisterStand={luisterStand}
      />
      </SteunCtx.Provider>
    );
  }

  if (mode === "allDone") {
    // A6 (10-agent circulariteit 2026-05-10): score + volgend-pad-suggestie.
    // B0.6: score = eerste pogingen van déze sessie (eerlijk + actueel);
    // geen vragen beantwoord (alles via "markeer voltooid") → geen score-blok.
    const sess = sessionScoreRef.current;
    // Volgende pad: zelfde subject + level, eerstvolgende met hogere id (alfa).
    // QW7 STAP 2: via pathManifest (metadata-only) zodat geen 5,8MB bundle nodig.
    const nextPath = (() => {
      const all = pathManifest
        .filter((p) => p && p.id !== path.id && p.subject === path.subject && p.level === path.level)
        .sort((a, b) => (a.id || "").localeCompare(b.id || ""));
      const idx = all.findIndex((p) => (p.id || "") > (path.id || ""));
      return idx >= 0 ? all[idx] : all[0] || null;
    })();
    // A9: voor Pincode/leer-paden — toon examen-vragen die hiernaar verwijzen.
    const examRefs = (path.id || "").startsWith("examen-") ? [] : getExamRefsForPath(path.id);
    if (steunMap) {
      // Nieuwkomer-eindscherm: kort, alles tikbaar, terug naar /nieuwkomers (geen ouder-/e-mailkaarten).
      return (
        <SteunCtx.Provider value={steunMap}>
          <div style={pageStyle()}>
            <Header onBack={goOverview} onHome={onHome} title={path.title} emoji={path.emoji} />
            <div style={{ padding: "10px 18px 28px", display: "grid", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <SteunTekst nl="Goed gedaan! Je bent klaar.">
                    <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800, color: C.good }}>🏁 Goed gedaan! Je bent klaar.</div>
                  </SteunTekst>
                </div>
                {luisterStand && <LuisterKnop tekst={`Goed gedaan! Je bent klaar.${sess.tries > 0 ? ` ${sess.correct} van de ${sess.tries} goed.` : ""}`} maat={40} />}
              </div>
              {sess.tries > 0 && (
                <SteunTekst nl={steunGoed(sess.correct, sess.tries)}>
                  <div style={{ fontSize: 16, color: C.text }}>{sess.correct} van de {sess.tries} goed</div>
                </SteunTekst>
              )}
              <SteunTekst nl="Terug naar het startpunt" knop>
                <button onClick={() => { window.location.href = "/nieuwkomers"; }} style={btnPrimary()}>
                  <MetLuister aan={luisterStand} tekst="Terug naar het startpunt">Terug naar het startpunt</MetLuister>
                </button>
              </SteunTekst>
              <SteunTekst nl="Nog een keer" knop>
                <button onClick={goOverview} style={btnSecondary()}>Nog een keer</button>
              </SteunTekst>
            </div>
          </div>
        </SteunCtx.Provider>
      );
    }
    return (
      <div style={pageStyle()}>
        <Header onBack={goOverview} onHome={onHome} title={path.title} emoji={path.emoji} />
        <div style={{ padding: "10px 18px 28px" }}>
          {/* 14 okt 2026: "Wat vond je van dit leerpad?" (event pad_feedback, plek=pad) */}
          <PadFeedback pathId={pathId} stepIdx={null} plek="pad" accent={C.warm} />
          <AllDone
            path={path}
            onHome={onHome}
            onBackToOverview={goOverview}
            score={sess.tries > 0 ? { correct: sess.correct, total: sess.tries } : null}
            nextPath={nextPath}
            onPickPath={onPickPath}
            examRefs={examRefs}
            authUser={authUser}
            luister={luisterStand}
          />
          {/* Familie (bèta): trots-moment bij een mijlpaal (foutloos in één keer). */}
          {(() => {
            const trots = trotsVoorResultaat({ naam: player, padTitel: path.title, correct: sess.correct, tries: sess.tries });
            return trots ? <TrotsMoment titel={trots.titel} tekst={trots.tekst} emoji={trots.emoji} /> : null;
          })()}
          {/* Familie (bèta): zo-help-je-thuis-kaart bij ≥2 fout. */}
          <OuderkaartTrigger
            conceptId={path.id}
            conceptTitel={path.title}
            fouten={sess.tries > 0 ? sess.tries - sess.correct : 0}
          />
          {/* Familie (bèta): printbaar oefenboekje op maat bij ≥3 fout (escalatie). */}
          <OefenboekjeTrigger
            conceptId={path.id}
            conceptTitel={path.title}
            fouten={sess.tries > 0 ? sess.tries - sess.correct : 0}
          />
          {/* Idee 60 (6 nov 2026): altijd een werkblad van dit leerpad kunnen printen. */}
          <PrintPadLink pathId={path.id} plek="klaar" />
          {/* Familie (bèta): "Leg het uit" — Feynman (typen + milde AI-check). Niet bij examens. */}
          {!(path.id || "").startsWith("examen-") && (
            <LegUit
              conceptTitel={path.title}
              kernpunten={(path.chapters || []).map((c) => c.title).filter(Boolean).join(", ") || path.title}
              authUser={authUser}
            />
          )}
          {/* Punt-1 bereik (4 aug): max één capture-kaart op het klaar-scherm.
              E-mail nog onbekend → e-mailkaart; e-mail al binnen → push-aanbod. */}
          {(() => {
            let mailBekend = false;
            try { mailBekend = localStorage.getItem("lk_lesmateriaal_aangemeld") === "1"; } catch {}
            return mailBekend
              ? <PushAanbodKaart playerName={player} plek="leerpad-klaar" />
              : <GratisLesmateriaal source={`leerpad-klaar-${path.subject || "leerpad"}`} compact />;
          })()}
        </div>
      </div>
    );
  }

  return (
    <SteunCtx.Provider value={steunMap}>
    <div style={pageStyle()}>
      <KwartierPauze
        player={player}
        pathId={pathId}
        stepIdx={stepIdx}
        onStopForToday={() => { if (onHome) onHome(); }}
      />
      <Header onBack={goOverview} onHome={onHome} title={korteTitel(path)} emoji={path.emoji} backLabel="Overzicht" />

      {/* SH2 — bevestiging na "even stoppen": geruststelling in kindtaal. */}
      {stopBevestigd && (
        <div style={{ position: "fixed", inset: 0, zIndex: 9500, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.55)" }}>
          <div style={{ background: "linear-gradient(135deg, #1a2744, #0f1729)", border: "1px solid rgba(0,200,83,0.4)", borderRadius: 16, padding: "22px 28px", textAlign: "center", color: "#e0e6f0" }}>
            <div style={{ fontSize: 36, lineHeight: 1 }}>👍</div>
            <SteunTekst nl="Je plek is bewaard!"><div style={{ fontFamily: "var(--font-display)", fontSize: 18, fontWeight: 800, color: "#00e676", marginTop: 8 }}>Je plek is bewaard!</div></SteunTekst>
            <SteunTekst nl="Tot straks — je gaat verder waar je nu bent."><div style={{ fontSize: 13.5, color: "#cdd6e2", marginTop: 4 }}>Tot straks — je gaat verder waar je nu bent.</div></SteunTekst>
            {stopVraag && (
              <div style={{ maxWidth: 360 }}>
                <PadFeedback
                  pathId={pathId}
                  stepIdx={stepIdx}
                  plek="stop"
                  accent={C.warm}
                  beantwoord={stopVraag.beantwoord}
                  path={path}
                  naam={naamloos ? null : player}
                  onOefenStap={(idx) => { setStopVraag(null); setStopBevestigd(false); goToStep(idx); }}
                  onKlaar={() => schedule(() => { if (onHome) onHome(); }, 1200)}
                />
                <button
                  type="button"
                  onClick={() => { try { track("pad_feedback_overgeslagen", { pad: pathId, stap: stepIdx, plek: "stop" }); } catch { /* */ } if (onHome) onHome(); }}
                  style={{ marginTop: 12, background: "transparent", border: "1px solid rgba(255,255,255,0.25)", color: "#cdd6e2", borderRadius: 10, padding: "8px 16px", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}
                >
                  Naar huis
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mini-info: stap nummer + voortgangsbalk + prev/next-navigatie */}
      <div style={{ padding: "12px 18px 6px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, color: C.muted }}>
          <span>
            <SteunTekst nl={UI_GETAL.deel(stepIdx + 1, totalSteps)} inline><span>Deel {stepIdx + 1} / {totalSteps}</span></SteunTekst>
            {/* Nieuwkomers: minder cijfers rond de vraag (kliktest 26 sep 2026). */}
            {!path.steunTeksten && (
            <span style={{ marginLeft: 8, color: C.warm, fontWeight: 700 }}>
              ≈ {Math.max(1, Math.round(0.7 + (checkOrder.length || 1) * 0.5))} min
            </span>
            )}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            {!path.steunTeksten && <>{progressPct}% voltooid</>}
            <SteunTekst nl="⏸ stop" knop><button
              type="button"
              onClick={stopEnBewaar}
              title="Even stoppen — je plek wordt bewaard"
              aria-label="Even stoppen, je plek wordt bewaard"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.2)", color: C.muted, borderRadius: 8, padding: "3px 9px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              ⏸ stop
            </button></SteunTekst>
          </span>
        </div>
        <div style={{ height: 8, background: "#1a2744", borderRadius: 999, overflow: "hidden" }}>
          <div
            style={{
              height: "100%",
              width: `${progressPct}%`,
              background: `linear-gradient(90deg, ${C.good}, ${C.warm})`,
              transition: "width 0.4s",
            }}
          />
        </div>
      </div>

      <div style={{ padding: "10px 18px 28px" }} onClickCapture={stopVanzelfBijLeesVoor}>
        {/* 🔊 Aan/uit voor "alles voorlezen" (Mark 29 sep 2026): op nieuwkomerpaden hier, zodat ook
            de juf het in de les kan aanzetten voor een kind dat nog niet leest. */}
        {/* 3 dec 2026: ook voor een kind in groep 3 of 4, zodat thuis iemand het aan of uit kan zetten. */}
        {(isNieuwkomerPad || kindIsJong(4)) && (
          <div style={{ marginTop: 4, marginBottom: 6 }}><VoorleesSchakelaar compact /></div>
        )}
        {/* Eyebrow — geeft context (vak · stap-info) zonder lawaai. Patroon
            geleerd van Khan/BBC Bitesize/Brilliant: kleine caps boven titel. */}
        <div style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginTop: 8,
          marginBottom: 4,
        }}>
          <div style={{
            fontFamily: "var(--font-display)",
            fontSize: 11,
            fontWeight: 700,
            color: C.good,
            letterSpacing: 1.6,
            textTransform: "uppercase",
          }}>
            {path.steunTeksten ? null : <>{(SUBJECTS[path.subject]?.title || path.subject || BRAND.name)} · deel {stepIdx + 1} / {totalSteps}</>}
          </div>
          {mode === "reading" && completedSteps.has(stepIdx) && (
            <span style={{
              fontFamily: "var(--font-body)",
              fontSize: 11,
              fontWeight: 600,
              color: C.good,
              padding: "4px 10px",
              borderRadius: 999,
              background: "rgba(0,200,83,0.12)",
              border: `1px solid rgba(0,200,83,0.30)`,
              whiteSpace: "nowrap",
            }}>
              ✓ Voltooid
            </span>
          )}
        </div>
        {/* Mark 25 sep 2026: bij de vragen stond "1. Op school" heel dik, alsof dát de vraag
            was, en de echte vraag dun. Bij de vragen is de stap-titel nu een klein label
            "Onderwerp: …" en is de vraag zelf groot; op het uitlegscherm blijft de kop. */}
        {mode !== "reading" && mode !== "stepDone" ? (
          <SteunTekst nl={step.title}><div style={{ fontSize: 14, fontWeight: 600, color: "var(--color-text-muted)", margin: "2px 0 6px" }}>
            {path.steunTeksten ? "" : "Onderwerp: "}{stripExamenVraagPrefix(step.title)}
          </div></SteunTekst>
        ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
        <SteunTekst nl={step.title}><h2 style={{ fontFamily: "var(--font-display)", fontSize: 22, color: "var(--color-text-strong)", margin: "4px 0 6px" }}>
          {/* Mark UX 2026-05-18: bij examen-paden begint step.title vaak met
              "Vraag N — " (origineel examenblad-nummer). Strippen, want de
              stap-positie is "1." in dit leerpad. Bron-vermelding staat al
              in examenBron-banner eronder. */}
          {stepIdx + 1}. {stripExamenVraagPrefix(step.title)}
        </h2></SteunTekst>
        </div>
        {luisterStand && spreekTekst(step.title) && <LuisterKnop tekst={`Deel ${stepIdx + 1}. ${spreekTekst(stripExamenVraagPrefix(step.title))}`} maat={40} />}
        </div>
        )}

        {/* Begripscheck-na-uitlegPad-banner (Roediger-Karpicke, 2026-05-16):
            verschijnt als er een check uit een vorige stap "due" is voor
            retrieval-herhaling. Klik → modal met die check. */}
        {mode === "reading" && retrievalAvailable && !retrievalChallenge && (() => {
          const fromStep = path.steps[retrievalAvailable.stepIdx];
          const fromCheck = fromStep?.checks?.[retrievalAvailable.checkIdx];
          if (!fromCheck) return null;
          return (
            <button
              type="button"
              onClick={() => {
                const popped = popDueRetrieval(pathId, stepIdx);
                if (!popped) return;
                setRetrievalChallenge({
                  fromStepIdx: popped.stepIdx,
                  fromCheckIdx: popped.checkIdx,
                  check: shuffleOptions(fromCheck),
                  selected: null,
                  feedback: null,
                });
                setRetrievalAvailable(null);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                width: "100%",
                padding: "12px 14px",
                margin: "12px 0",
                background: "linear-gradient(135deg, rgba(155,77,224,0.12), rgba(155,77,224,0.04))",
                border: "1px solid rgba(155,77,224,0.45)",
                borderRadius: 10,
                color: C.text,
                cursor: "pointer",
                textAlign: "left",
                fontFamily: "var(--font-body)",
              }}
            >
              <span style={{ fontSize: 20 }}>🧠</span>
              <span style={{ flex: 1, lineHeight: 1.35 }}>
                <span style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700, color: "#b380ff" }}>
                  Snelle terughaal — herhaal een eerdere vraag
                </span>
                <span style={{ display: "block", fontSize: 12, color: C.muted, marginTop: 2 }}>
                  Bij deel {retrievalAvailable.stepIdx + 1} kreeg je uitleg. Probeer het opnieuw — werkt het nu uit je hoofd?
                </span>
              </span>
              <span style={{ fontSize: 18, color: "#b380ff" }}>▶</span>
            </button>
          );
        })()}

        {/* Retrieval-modal: toont de eerdere check inline, registreert
            correct/fout in adaptiveStore (oude stap-context). */}
        {retrievalChallenge && (
          <div style={{ ...cardStyle("#b380ff"), margin: "12px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700, color: "#b380ff" }}>
                🧠 Snelle terughaal · deel {retrievalChallenge.fromStepIdx + 1}
              </div>
              <button
                onClick={() => setRetrievalChallenge(null)}
                style={{ background: "transparent", border: "1px solid var(--color-border)", color: C.muted, borderRadius: 6, padding: "4px 10px", fontSize: 12, cursor: "pointer" }}
              >
                later
              </button>
            </div>
            <div style={{ fontSize: 15, lineHeight: 1.5, color: "var(--color-text-strong)", marginBottom: 12 }}>
              <MdInline text={retrievalChallenge.check.q || retrievalChallenge.check.question} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {retrievalChallenge.check.options.map((opt, i) => {
                const isPicked = retrievalChallenge.selected === i;
                const isCorrect = retrievalChallenge.feedback && i === retrievalChallenge.check.answer;
                const isWrong = retrievalChallenge.feedback && isPicked && i !== retrievalChallenge.check.answer;
                return (
                  <button
                    key={i}
                    disabled={retrievalChallenge.feedback != null}
                    onClick={() => {
                      const correct = i === retrievalChallenge.check.answer;
                      // Versterk mastery op de oorspronkelijke stap-context.
                      if (correct) {
                        adaptRecordRight(pathId, retrievalChallenge.fromStepIdx, retrievalChallenge.fromCheckIdx);
                      } else {
                        adaptRecordWrong(pathId, retrievalChallenge.fromStepIdx, retrievalChallenge.fromCheckIdx);
                        // Niet meteen opnieuw markeren — voorkomt direct-herhaal-loop.
                        // Volgende keer dat user uitlegPad opent + correct doet, komt-ie weer in queue.
                      }
                      setRetrievalChallenge({ ...retrievalChallenge, selected: i, feedback: correct ? "good" : "bad" });
                    }}
                    style={{
                      textAlign: "left",
                      padding: "10px 14px",
                      borderRadius: 8,
                      background: isCorrect
                        ? "rgba(0,200,83,0.18)"
                        : isWrong
                        ? "rgba(255,82,82,0.18)"
                        : "rgba(255,255,255,0.04)",
                      border: `1px solid ${isCorrect ? "rgba(0,200,83,0.55)" : isWrong ? "rgba(255,82,82,0.55)" : "var(--color-border)"}`,
                      color: C.text,
                      cursor: retrievalChallenge.feedback != null ? "default" : "pointer",
                      fontFamily: "var(--font-body)",
                      fontSize: 14,
                      minHeight: 44,
                    }}
                  >
                    <MdInline text={opt} />
                  </button>
                );
              })}
            </div>
            {retrievalChallenge.feedback === "good" && (
              <div style={{ marginTop: 10, padding: "8px 12px", background: "rgba(0,200,83,0.12)", border: "1px solid rgba(0,200,83,0.40)", borderRadius: 8, fontSize: 13, color: C.good }}>
                ✅ Goed onthouden! Verder met deel {stepIdx + 1}.
                <button
                  onClick={() => setRetrievalChallenge(null)}
                  style={{ marginLeft: 12, padding: "4px 10px", background: C.good, color: "#06211a", border: "none", borderRadius: 6, fontWeight: 700, cursor: "pointer", fontSize: 12 }}
                >
                  ▶ Door
                </button>
              </div>
            )}
            {retrievalChallenge.feedback === "bad" && (
              <div style={{ marginTop: 10, padding: "8px 12px", background: "rgba(255,82,82,0.10)", border: "1px solid rgba(255,82,82,0.40)", borderRadius: 8, fontSize: 13, color: C.text }}>
                Niet erg — je kunt dit terugvinden bij deel {retrievalChallenge.fromStepIdx + 1}.
                <button
                  onClick={() => setRetrievalChallenge(null)}
                  style={{ marginLeft: 12, padding: "4px 10px", background: "transparent", color: C.text, border: `1px solid ${C.border}`, borderRadius: 6, cursor: "pointer", fontSize: 12 }}
                >
                  Door
                </button>
              </div>
            )}
          </div>
        )}

        {(mode === "reading" || mode === "stepDone") && (
          <>
                {step.illustrationComponent
                  ? <step.illustrationComponent />
                  : <SvgFigure svg={step.svg} />}
                {/* Voorlezen mét meelezen (Mark 15 jul): extra steun voor
                    zwakkere lezers — het gesproken woord licht op. */}
                <VoorleesBlok tekst={step.explanation} accent="#00C853">
                  <SteunTekst nl={step.explanation}><Explanation text={step.explanation} /></SteunTekst>
                </VoorleesBlok>
                {/* Hulp-knoppen (YouTube, buddy) ingeklapt (29 sep 2026): ze stonden tussen de uitleg en
                    "Naar de vragen" en duwden die knop van het scherm. Nieuwkomers: onveranderd, tikbaar. */}
                {steunMap ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
                    <SteunTekst nl="Vraag hulp" knop><button type="button" onClick={() => setShowTutor(true)} style={tutorButtonStyle()} aria-label={`Vraag hulp aan ${tutorBuddy.naam}`}>
                      <span style={{ fontSize: 16 }}>{tutorBuddy.emoji}</span>
                      Vraag hulp aan {tutorBuddy.naam}
                    </button></SteunTekst>
                  </div>
                ) : (
                  <details style={{ marginTop: 4 }}>
                    <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, color: C.muted, padding: "6px 0", listStyle: "none" }}>💡 Meer hulp bij dit deel</summary>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                      <YoutubeZoekKnop pathTitle={path.title} stepTitle={step.title} subject={path.subject} />
                      <button type="button" onClick={() => setShowTutor(true)} style={tutorButtonStyle()} aria-label={`Vraag hulp aan ${tutorBuddy.naam}`}>
                        <span style={{ fontSize: 16 }}>{tutorBuddy.emoji}</span>
                        Vraag hulp aan {tutorBuddy.naam}
                      </button>
                    </div>
                  </details>
                )}
          </>
        )}

        {mode === "reading" && (() => {
          const knopTekst = resumeCheckIdxRef.current !== null ? "Terug naar de vraag ▶" : checkOrder.length > 1 ? "Naar de vragen ▶" : checkOrder.length === 1 ? "Naar de vraag ▶" : "Volgend deel ▶";
          return (
            <SteunTekst nl={knopTekst} knop><button onClick={startCheck} style={btnPrimary()}>
              <MetLuister aan={luisterStand} tekst={knopTekst.replace(" ▶", "")}>{knopTekst}</MetLuister>
            </button></SteunTekst>
          );
        })()}
        {/* Vrije navigatie tussen delen (29 sep 2026: van boven naar onder verplaatst — stond vóór de uitleg) */}
        {mode === "reading" && (
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 18 }}>
            <SteunTekst nl="← Vorig deel" knop><button
              onClick={() => stepIdx > 0 && goToStep(stepIdx - 1)}
              disabled={stepIdx === 0}
              style={{
                flex: 1, padding: "8px 12px",
                background: stepIdx === 0 ? "rgba(255,255,255,0.04)" : "rgba(91,134,184,0.18)",
                border: `1px solid ${stepIdx === 0 ? "rgba(255,255,255,0.06)" : "rgba(91,134,184,0.4)"}`,
                borderRadius: 10,
                color: stepIdx === 0 ? "rgba(255,255,255,0.25)" : C.text,
                fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700,
                cursor: stepIdx === 0 ? "not-allowed" : "pointer",
                transition: "background 0.15s",
              }}
            >
              ← Vorig deel
            </button></SteunTekst>
            <SteunTekst nl="Volgend deel →" knop><button
              onClick={() => stepIdx + 1 < totalSteps && goToStep(stepIdx + 1)}
              disabled={stepIdx + 1 >= totalSteps}
              style={{
                flex: 1, padding: "8px 12px",
                background: stepIdx + 1 >= totalSteps ? "rgba(255,255,255,0.04)" : "rgba(91,134,184,0.18)",
                border: `1px solid ${stepIdx + 1 >= totalSteps ? "rgba(255,255,255,0.06)" : "rgba(91,134,184,0.4)"}`,
                borderRadius: 10,
                color: stepIdx + 1 >= totalSteps ? "rgba(255,255,255,0.25)" : C.text,
                fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700,
                cursor: stepIdx + 1 >= totalSteps ? "not-allowed" : "pointer",
                transition: "background 0.15s",
              }}
            >
              Volgend deel →
            </button></SteunTekst>
          </div>
        )}
        {mode === "reading" && !completedSteps.has(stepIdx) && !path.steunTeksten && (
          <div style={{ textAlign: "right", marginTop: 6 }}>
            <button type="button" onClick={() => { try { track("leerpad_markeer_voltooid", { pad: pathId, stap: stepIdx }); } catch { /* */ } completeStep(); }}
              style={{ background: "transparent", border: "none", color: C.muted, fontSize: 12, fontWeight: 600, cursor: "pointer", padding: "6px 0", textDecoration: "underline", fontFamily: "inherit" }}
              aria-label="Markeer deze stap als voltooid">✓ Markeer voltooid</button>
          </div>
        )}

        {mode === "checking" && step.interactiveComponent && interactive3DEnabled() && (
          <div style={cardStyle()}>
            <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>
              Interactieve vraag {attempts > 1 ? `· poging ${attempts}` : ""}
            </div>
            <step.interactiveComponent onAnswer={handleInteractiveAnswer} />
          </div>
        )}

        {/* S3 audit-3: bij flag VITE_HIDE_3D_IN_PATHS=true skipt 3D-render
            naar de standaard-check (currentCheck). Bestaande modellen blijven
            in code maar renderen niet — bespaart Three.js-bundle voor PO. */}
        {mode === "checking" && step.interactiveComponent && !interactive3DEnabled() && !currentCheck && (
          <div style={cardStyle()}>
            <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>
              Interactieve 3D-check
            </div>
            <div style={{ padding: "12px 14px", borderRadius: 10, background: "rgba(255,213,79,0.08)", border: "1px solid rgba(255,213,79,0.30)", color: "rgba(255,255,255,0.7)", fontSize: 13, lineHeight: 1.5 }}>
              ⏸ De interactieve 3D-versie van deze check staat tijdelijk uit.
              Lees de uitleg van de stap nog eens en klik dan hieronder op 'Stap voltooid'.
            </div>
            <button
              onClick={() => handleInteractiveAnswer(true)}
              style={{ marginTop: 12, padding: "10px 16px", borderRadius: 10, border: "none", background: C.good, color: "var(--color-text-strong)", fontFamily: "var(--font-display)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}
            >
              ✓ Stap voltooid
            </button>
          </div>
        )}

        {mode === "checking" && vraagEerst && currentCheck && (
          <div style={{ textAlign: "right", margin: "0 0 2px" }}>
            <button type="button" onClick={() => naarUitleg("vooraf")}
              style={{ background: "transparent", border: "none", color: C.muted, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: "6px 0", textDecoration: "underline", fontFamily: "inherit" }}>
              📖 Eerst de uitleg lezen
            </button>
          </div>
        )}
        {mode === "checking" && !step.interactiveComponent && currentCheck && (
          // key op vraag-index: bij vraagwissel remount de kaart en speelt
          // lk-q-in (korte cross-fade) — geen harde swap meer (2026-06-13).
          <div key={`q-${stepIdx}-${checkIdx}`} style={{ ...cardStyle(), animation: "lk-q-in 0.25s ease-out" }}>
            <div style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>
              Vraag {checkIdx + 1} van {checkOrder.length} {attempts > 1 ? `· poging ${attempts}` : ""}
            </div>
            <ExamenBronBanner examenBron={currentCheck.examenBron} />
            {/* VoorkennisKeten POC (Mark 2026-05-14): toont leerlijn naar examenvraag.
                Alleen tonen in oefen-modus (LearnPath = oefen, PlayQuiz examen-mode
                verbergt hints elders). */}
            {Array.isArray(currentCheck.voorkennisKeten) && currentCheck.voorkennisKeten.length > 0 && (
              <VoorkennisKeten keten={currentCheck.voorkennisKeten} onJumpToPath={onPickPath} everSeenIds={seenIds} />
            )}

            {/* Bron-afbeelding: voor examenvragen die leunen op foto/kaart/grafiek-bronnen
                (vooral aardrijkskunde, wiskunde, biologie). Lokaal opgeslagen in
                public/examens/bronnen/<examen-id>/. Auteursrecht-overweging:
                examenblad.nl-bronnen zijn officieel openbaar onderwijsmateriaal.
                Schema:
                  bronAfbeelding: { src, alt, caption?, maxHeight? }
                Werkt naast bronTekst — kan beide aanwezig zijn (bron met foto + tabel). */}
            {currentCheck.bronAfbeelding?.src && (
              <div style={{
                background: "rgba(255,107,53,0.06)",
                border: "1px solid rgba(255,107,53,0.30)",
                borderRadius: 10,
                marginBottom: 12,
                padding: "10px 12px",
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#ff8c5a", marginBottom: 6 }}>
                  {currentCheck.bronVideo
                    ? (selected !== null
                        ? "🎬 Zo gaat het — let op wie er eerst mag"
                        : "🚦 De situatie — wie heeft voorrang?")
                    : `🖼️ Bron — ${currentCheck.bronAfbeelding.caption || "afbeelding"}`}
                </div>
                {/* Verkeer-situatie (Mark 2026-06-14): toon de stille foto bij de vraag;
                    zodra de leerling geantwoord heeft (selected !== null) speelt de
                    video af die laat zien hoe het afloopt + wie voorrang heeft. */}
                {currentCheck.bronVideo && selected !== null ? (
                  <video
                    src={currentCheck.bronVideo}
                    autoPlay
                    muted
                    playsInline
                    loop
                    style={{
                      width: "100%",
                      maxHeight: currentCheck.bronAfbeelding.maxHeight || 400,
                      objectFit: "contain",
                      display: "block",
                      borderRadius: 6,
                      background: "rgba(255,255,255,0.04)",
                    }}
                  />
                ) : (
                  <img
                    src={currentCheck.bronAfbeelding.src}
                    alt={currentCheck.bronAfbeelding.alt || currentCheck.bronAfbeelding.caption || "Afbeelding bij de vraag"}
                    loading="lazy"
                    style={{
                      width: "100%",
                      maxHeight: currentCheck.bronAfbeelding.maxHeight || 400,
                      objectFit: "contain",
                      display: "block",
                      borderRadius: 6,
                      background: "rgba(255,255,255,0.04)",
                    }}
                  />
                )}
              </div>
            )}

            {currentCheck.bronTekst && (
              <div style={{
                background: "rgba(255,107,53,0.06)",
                border: "1px solid rgba(255,107,53,0.30)",
                borderRadius: 10,
                marginBottom: 12,
                padding: "10px 12px",
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#ff8c5a", marginBottom: 6 }}>
                  📑 Bron — {currentCheck.bronTekst.titel || "informatiebron"}
                </div>
                {currentCheck.bronTekst.tableData?.rows && (
                  <div style={{ overflowX: "auto", marginBottom: 8 }}>
                    <table style={{
                      borderCollapse: "collapse",
                      width: "100%",
                      fontSize: 12,
                      color: "var(--color-text)",
                    }}>
                      {currentCheck.bronTekst.tableData.headers && (
                        <thead>
                          <tr>
                            {currentCheck.bronTekst.tableData.headers.map((h, i) => (
                              <th key={i} style={{
                                border: "1px solid rgba(255,107,53,0.35)",
                                padding: "6px 10px",
                                background: "rgba(255,107,53,0.12)",
                                fontWeight: 700,
                                textAlign: i === 0 ? "left" : "right",
                              }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                      )}
                      <tbody>
                        {currentCheck.bronTekst.tableData.rows.map((row, ri) => (
                          <tr key={ri}>
                            {row.map((cell, ci) => (
                              <td key={ci} style={{
                                border: "1px solid rgba(255,107,53,0.25)",
                                padding: "5px 10px",
                                textAlign: ci === 0 ? "left" : "right",
                                fontWeight: ci === 0 ? 600 : 400,
                                background: ri % 2 ? "rgba(255,107,53,0.03)" : "transparent",
                              }}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {currentCheck.bronTekst.body && (
                  <VoorleesBlok tekst={currentCheck.bronTekst.body} accent="#ff8c5a">
                    <BronTekstInteractief
                      body={currentCheck.bronTekst.body}
                      woorden={currentCheck.uitlegPad?.woorden || []}
                      resetKey={`${stepIdx}-${checkIdx}`}
                    />
                  </VoorleesBlok>
                )}
              </div>
            )}
            {step.explanation && (
              <div style={{ marginBottom: 12 }}>
                <SteunTekst nl={showTekstHerlees ? "Verberg tekst" : "Terug naar de tekst"} knop><button
                  onClick={() => setShowTekstHerlees((v) => !v)}
                  style={{
                    padding: "8px 12px",
                    background: "rgba(91,134,184,0.10)",
                    border: "1px dashed rgba(91,134,184,0.40)",
                    borderRadius: 8,
                    color: "#5b86b8",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    width: "100%",
                    textAlign: "left",
                  }}
                  aria-expanded={showTekstHerlees}
                >
                  {showTekstHerlees ? "▼ Verberg tekst" : "📖 Terug naar de tekst"}
                </button></SteunTekst>
                {showTekstHerlees && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: "12px 14px",
                      background: "rgba(91,134,184,0.05)",
                      border: "1px solid rgba(91,134,184,0.25)",
                      borderRadius: 8,
                      fontSize: stapLeesTekst ? 17 : 13,
                      lineHeight: stapLeesTekst ? 1.6 : 1.55,
                      maxHeight: "45vh",
                      overflowY: "auto",
                      color: "var(--color-text)",
                    }}
                  >
                    {/* Voorleesknop bovenin de leestekst (Mark 4 okt 2026: "die tekst kan ik niet laten voorlezen").
                        Eigen knop in het kader, niet nog een "Lees voor" onderin naast die van de vraag. */}
                    {stapLeesTekst && (
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        <LuisterKnop tekst={String(stapLeesTekst).replace(/\*\*/g, "")} maat={38} label="Lees de tekst voor" />
                        <span style={{ fontSize: 13, fontWeight: 700, color: "#5b86b8" }}>Lees de tekst voor</span>
                      </div>
                    )}
                    <TekstMetTabellen text={stapLeesTekst || step.explanation} />
                  </div>
                )}
              </div>
            )}
            {/* Vraag-eigen figuur (bv. de klok die je moet aflezen) — WhatsApp-
                feedback 11 aug: "bij de vraag zie je de klok niet, zo niet te
                doen". Checks met een eigen svg-veld tonen die boven de vraag. */}
            {currentCheck.svg && (
              <div style={{ marginBottom: 12 }}>
                <SvgFigure svg={currentCheck.svg} />
              </div>
            )}
            {/* 🌍 Steun-tik (24 sep 2026): vraag tikbaar → eigen taal eronder (SteunTik.jsx). */}
            {/* 🔊 Voorleesknop ook bij de vraag (26 sep 2026, regel "voorlees-knop overal"): een
                nieuwkomer of zwakke lezer die de uitleg liet voorlezen, bleef bij de vraag zelf steken. */}
            {(() => {
              const vraagBlok = (
                <SteunVraag steun={currentCheck.steun} altijd={currentCheck.steunAltijd}>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800, lineHeight: 1.3, color: "var(--color-text-strong)", marginBottom: 14 }}>
                  <MdInline text={currentCheck.q} />
                </div>
                </SteunVraag>
              );
              const q = String(currentCheck.q || "");
              // Formules ($…$, \frac) laten we niet voorlezen: de stem leest dan de code op.
              if (!q || q.includes("$") || q.includes("\\")) return vraagBlok;
              return <VoorleesBlok tekst={q.replace(/\*+/g, "")} accent="#42a5f5">{vraagBlok}</VoorleesBlok>;
            })()}
            {selected === null && (currentCheck.uitlegPad || currentCheck.leerpadLink) && (
              <div style={{ marginBottom: 14 }}>
                {!showUitlegPad && (
                  <SteunTekst nl="Ik begrijp de vraag niet — help mij" knop><button
                    onClick={() => setShowUitlegPad(true)}
                    style={{
                      padding: "10px 14px",
                      background: "rgba(66,165,245,0.10)",
                      border: "1px dashed rgba(66,165,245,0.45)",
                      borderRadius: 8,
                      color: "#5db3ff",
                      fontWeight: 600,
                      fontSize: 13,
                      fontFamily: "var(--font-display)",
                      cursor: "pointer",
                      width: "100%",
                      textAlign: "left",
                    }}
                  >
                    ❓ Ik begrijp de vraag niet — help mij
                  </button></SteunTekst>
                )}
                {showUitlegPad && currentCheck.uitlegPad && (
                  <VraagUitlegPad
                    defaultNiveau={uitlegSimpeler && currentCheck?.uitlegPad?.niveaus?.simpeler ? "simpeler" : undefined}
                    key={`${pathId}__${stepIdx}__${realCheckIdx}`}
                    uitlegPad={currentCheck.uitlegPad}
                    vraagId={`${pathId}__${stepIdx}__${realCheckIdx}`}
                    onClose={() => setShowUitlegPad(false)}
                    verbergNiveaus={attempts === 1}
                    onWoordHulp={openWoordHulp}
                    onBuddy={() => setShowTutor(true)}
                    onNaarUitleg={() => naarUitleg("hulp")}
                    antwoordTekst={Array.isArray(currentCheck.options) ? currentCheck.options[currentCheck.answer] : null}
                  />
                )}
                {showUitlegPad && !currentCheck.uitlegPad && currentCheck.leerpadLink && (
                  <div style={{
                    marginTop: 8,
                    padding: "10px 14px",
                    background: "rgba(255,255,255,0.03)",
                    border: "1px solid rgba(66,165,245,0.20)",
                    borderRadius: 8,
                    fontSize: 13,
                    lineHeight: 1.5,
                    color: "var(--color-text)",
                  }}>
                    <div style={{ marginBottom: 10 }}>
                      Bij het onderwerp <strong>{currentCheck.leerpadLink.title}</strong> wordt dit uitgelegd.
                    </div>
                    {onPickPath && (
                      <button
                        onClick={() => onPickPath(currentCheck.leerpadLink.id)}
                        style={{
                          padding: "8px 14px",
                          background: "#42a5f5",
                          color: "#0f1729",
                          border: 0,
                          borderRadius: 8,
                          fontWeight: 700,
                          fontFamily: "var(--font-display)",
                          cursor: "pointer",
                          fontSize: 13,
                        }}
                      >
                        📚 Open uitleg: {currentCheck.leerpadLink.title}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {currentCheck.options.map((opt, i) => {
              const isSelected = selected === i;
              const isCorrect = selected !== null && i === currentCheck.answer;
              // 2026-05-18 (Mark wens): bij examen-vragen letters A/B/C/D
              // tonen — net als op het echte papieren examen. Marker:
              // currentCheck.examenBron aanwezig → echt examen-item.
              const isExamen = !!currentCheck.examenBron;
              const letter = String.fromCharCode(65 + i);
              const isWrongPick = isSelected && selected !== currentCheck.answer;
              // 🔊 Luisterknop vóór het antwoord (Mark 29 sep 2026): een kind dat niet leest hoort
              // eerst elk antwoord en kiest dan. Tik op de luidspreker = alleen horen, niet kiezen.
              const optSpraak = luisterStand ? spreekTekst(opt) : "";
              const inhoud = isExamen ? (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 12, width: "100%" }}>
                      <span style={{
                        flexShrink: 0,
                        width: 28, height: 28,
                        borderRadius: 8,
                        background: "rgba(255,213,79,0.18)",
                        color: "#ffd54f",
                        fontWeight: 800, fontSize: 14,
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                        fontFamily: "var(--font-display)",
                      }}>{letter}</span>
                      <span style={{ flex: 1 }}>
                        <MdInline text={opt} />
                      </span>
                    </span>
                  ) : (
                    // Antwoordoptie = platte tekst: de HELE knop kiest het antwoord.
                    // Woord-hulp zit alleen in de vraagtekst (kindertest 12 jul:
                    // klikbaar woord ín de knop kaapte de antwoordkeuze — "knop-
                    // in-knop"). MdInline houdt **vet**/formules heel.
                    // Nieuwkomers (26 sep 2026, les uit het concurrentie-onderzoek): het lidwoord
                    // krijgt een vaste kleur — de = blauw, het = oranje — zodat het kind de/het
                    // als deel van het woord onthoudt.
                    // Plaatje vóór het woord (26 sep 2026, learnPaths/nieuwkomersPicto.js) — alleen als de vraag er een heeft.
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
                    <Picto bron={currentCheck.picto?.[opt]} />
                    {isNieuwkomerPad && /^(de|het) \S/.test(String(opt)) ? (
                      <span>
                        <span style={{ color: String(opt).startsWith("het ") ? "#ffab40" : "#4fc3f7", fontWeight: 800 }}>
                          {String(opt).startsWith("het ") ? "het" : "de"}
                        </span>{" "}
                        <MdInline text={String(opt).replace(/^(de|het) /, "")} />
                      </span>
                    ) : (
                      <MdInline text={opt} />
                    )}
                    </span>
                  );
              return (
                <SteunOptie key={i} steun={currentCheck.steunOpties} opt={opt}>
                <button
                  className="lk-answer-btn"
                  onClick={() => handlePick(i)}
                  disabled={selected !== null}
                  style={{
                    ...optionStyle(isSelected, isCorrect, selected !== null),
                    ...(isWrongPick ? { animation: "lk-wrong-shake 0.4s ease" } : {}),
                  }}
                >
                  {optSpraak ? (
                    <span style={{ display: "flex", alignItems: "center", gap: 10, width: "100%" }}>
                      <LuisterKnop tekst={optSpraak} maat={40} label={`Luister naar dit antwoord: ${optSpraak}`} />
                      <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{inhoud}</span>
                    </span>
                  ) : inhoud}
                </button>
                </SteunOptie>
              );
            })}
            {selected !== null && selected === currentCheck.answer && (
              // B5.2: role=status zodat een screenreader het resultaat voorleest
              <div role="status" aria-live="polite" style={{
                marginTop: 14,
                padding: "10px 14px",
                borderRadius: 10,
                background: "rgba(0,200,83,0.14)",
                border: "1px solid rgba(0,200,83,0.45)",
                color: "#2ecc71",
                fontWeight: 700,
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                gap: 8,
                animation: "slideUp 0.2s ease, lk-celebrate-pulse 0.55s ease-out",
              }}>
                <span aria-hidden="true">✅</span>
                <SteunTekst nl="Dat is juist!" inline><span>Dat is juist!</span></SteunTekst>
                {correctStreak >= 2 && (
                  <span style={{
                    marginLeft: "auto",
                    padding: "2px 10px",
                    background: "rgba(255,213,79,0.18)",
                    border: "1px solid rgba(255,213,79,0.45)",
                    borderRadius: 999,
                    color: "#ffd54f",
                    fontWeight: 800, fontSize: 13,
                    animation: "lk-streak-pop 0.4s ease-out",
                  }}>
                    🔥 {correctStreak} op rij
                  </span>
                )}
              </div>
            )}
            {selected !== null && selected === currentCheck.answer && currentCheck.examenBron && currentCheck.explanation && (
              <details style={{ marginTop: 10 }}>
                <summary style={{
                  cursor: "pointer",
                  padding: "8px 12px",
                  background: "rgba(255,213,79,0.10)",
                  border: "1px solid rgba(255,213,79,0.35)",
                  borderRadius: 8,
                  color: "#ffd54f",
                  fontWeight: 700,
                  fontSize: 13,
                  fontFamily: "var(--font-display)",
                  listStyle: "none",
                }}>
                  📖 Leg uit (officiële uitleg uit het correctievoorschrift)
                </summary>
                <div style={{
                  marginTop: 8,
                  padding: "10px 14px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,213,79,0.20)",
                  borderRadius: 8,
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: "pre-wrap",
                  color: "var(--color-text)",
                }}>
                  {currentCheck.explanation}
                </div>
              </details>
            )}
            {/* 🚩 Klopt er iets niet? — key reset het paneel bij elke nieuwe vraag */}
            <MeldFout key={`${pathId}-${stepIdx}-${currentCheck.q}`} pathId={pathId} stepIdx={stepIdx} check={currentCheck}
              vertaling={!!path?.steunTeksten} taal={path?.steunTeksten ? leesSteuntaal() : null} />
          </div>
        )}

        {mode === "wrong" && currentCheck && (
          // B5.2: role=status zodat een screenreader "Nog niet helemaal" + hint voorleest
          <div role="status" aria-live="polite" style={{ ...cardStyle(C.bad), animation: "slideUp 0.25s ease-out" }}>
            {toonBijsturen && (
              <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 12, background: "rgba(66,165,245,0.12)", border: "1px solid rgba(66,165,245,0.45)" }}>
                <SteunTekst nl="Dit is lastig, hè? Zullen we eerst de uitleg samen doen?"><div style={{ fontSize: 16, fontWeight: 700, color: "var(--color-text-strong)", marginBottom: 10 }}>
                  Dit is lastig, hè? Zullen we eerst de uitleg samen doen?
                </div></SteunTekst>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <SteunTekst nl="Ja, eerst de uitleg" knop><button
                    onClick={() => {
                      bijsturenRef.current[stepIdx] = "ja";
                      try { track("bijsturen_ja", { pad: pathId, stap: stepIdx }); } catch { /* */ }
                      setToonBijsturen(false);
                      setUitlegSimpeler(true);
                      naarUitleg("bijsturen");
                    }}
                    style={{ ...btnPrimary() }}
                  >
                    📖 Ja, eerst de uitleg
                  </button></SteunTekst>
                  <SteunTekst nl="Nee, ik probeer verder" knop><button
                    onClick={() => {
                      bijsturenRef.current[stepIdx] = "nee";
                      try { track("bijsturen_nee", { pad: pathId, stap: stepIdx }); } catch { /* */ }
                      setToonBijsturen(false);
                    }}
                    style={{ ...btnSecondary() }}
                  >
                    Nee, ik probeer verder
                  </button></SteunTekst>
                </div>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <SteunTekst nl="Nog niet helemaal"><div style={{ fontSize: 18, fontWeight: 700, color: C.bad }}>
                  ❌ Nog niet helemaal
                </div></SteunTekst>
              </div>
              {/* 🔊 Luisterstand: de denkprikkel opnieuw horen (Mark 29 sep 2026). */}
              {luisterStand && (
                <LuisterKnop maat={40} tekst={["Nog niet helemaal.", spreekTekst(currentCheck.wrongHints?.[selected] || "Probeer het nog eens, kijk goed naar de uitleg hierboven.")].filter(Boolean).join(" ")} />
              )}
            </div>
            <SteunTekst nl={currentCheck.wrongHints?.[selected] || "Probeer het nog eens, kijk goed naar de uitleg hierboven."}><div style={{ fontSize: 14, color: C.text, marginBottom: 6, lineHeight: 1.5 }}>
              {currentCheck.wrongHints?.[selected] || "Probeer het nog eens, kijk goed naar de uitleg hierboven."}
            </div></SteunTekst>
            {/* Reveal-video óók bij een fout antwoord (Mark 2026-06-14): laat zien
                hoe het hoort — wie er voorrang heeft en wat je had moeten doen. */}
            {currentCheck.bronVideo && (
              <div style={{
                background: "rgba(255,107,53,0.06)",
                border: "1px solid rgba(255,107,53,0.30)",
                borderRadius: 10,
                margin: "10px 0",
                padding: "10px 12px",
              }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#ff8c5a", marginBottom: 6 }}>
                  🎬 Zo gaat het — let op wie er eerst mag
                </div>
                <video
                  src={currentCheck.bronVideo}
                  autoPlay
                  muted
                  playsInline
                  loop
                  style={{
                    width: "100%",
                    maxHeight: currentCheck.bronAfbeelding?.maxHeight || 340,
                    objectFit: "contain",
                    display: "block",
                    borderRadius: 6,
                    background: "rgba(255,255,255,0.04)",
                  }}
                />
              </div>
            )}
            {/* Begrijpend-lezen: laat de plek in de tekst zien waar het
                antwoord vandaan komt (Mark feedback 2026-05-08). */}
            <EvidenceQuote text={currentCheck.evidence} label="💡 Hint — kijk hier in de tekst" />
            {/* Examen-correctievoorschrift óók bij fout tonen — kern-loop:
                bij een fout op een examenvraag wíl je juist de officiële
                uitleg zien (stond eerder alleen in de 'goed'-tak). */}
            {/* B2.2 (7-bots-review): stond `open` — antwoord direct zichtbaar
                bij fout, waarna de retry als "beheerst" telde. Nu dicht:
                eerst de wrongHint verwerken, uitklappen is een bewuste keuze. */}
            {currentCheck.examenBron && currentCheck.explanation && (
              <details style={{ marginTop: 10 }}>
                <summary style={{
                  cursor: "pointer",
                  padding: "8px 12px",
                  background: "rgba(255,213,79,0.10)",
                  border: "1px solid rgba(255,213,79,0.35)",
                  borderRadius: 8,
                  color: "#ffd54f",
                  fontWeight: 700,
                  fontSize: 13,
                  fontFamily: "var(--font-display)",
                  listStyle: "none",
                }}>
                  📖 Leg uit (officiële uitleg uit het correctievoorschrift)
                </summary>
                <div style={{
                  marginTop: 8,
                  padding: "10px 14px",
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,213,79,0.20)",
                  borderRadius: 8,
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: "pre-wrap",
                  color: "var(--color-text)",
                }}>
                  {currentCheck.explanation}
                </div>
              </details>
            )}
            {currentCheck.uitlegPad && !showUitlegPad && (
              <SteunTekst nl="Hier is de uitleg" knop><button
                onClick={() => setShowUitlegPad(true)}
                style={{ ...btnPrimary(), marginTop: 14 }}
              >
                <MetLuister aan={luisterStand} tekst="Hier is de uitleg">📚 Hier is de uitleg</MetLuister>
              </button></SteunTekst>
            )}
            {currentCheck.uitlegPad && showUitlegPad && (
              <VraagUitlegPad
                    defaultNiveau={uitlegSimpeler && currentCheck?.uitlegPad?.niveaus?.simpeler ? "simpeler" : undefined}
                key={`${pathId}__${stepIdx}__${realCheckIdx}`}
                uitlegPad={currentCheck.uitlegPad}
                vraagId={`${pathId}__${stepIdx}__${realCheckIdx}`}
                onClose={() => setShowUitlegPad(false)}
                onWoordHulp={openWoordHulp}
                onBuddy={() => setShowTutor(true)}
                onNaarUitleg={() => naarUitleg("hulp")}
              />
            )}
            <SteunTekst nl="Lees uitleg opnieuw" knop><button onClick={() => naarUitleg("fout")} style={{ ...btnSecondary(), marginTop: 14 }}>
              {vraagEerst ? "📖 Uitleg van het hele deel" : "📖 Lees uitleg opnieuw"}
            </button></SteunTekst>
            <SteunTekst nl="Vraag hulp" knop><button
              onClick={() => setShowTutor(true)}
              style={{ ...btnSecondary(), marginTop: 8 }}
            >
              {tutorBuddy.emoji} Vraag hulp aan {tutorBuddy.naam}
            </button></SteunTekst>
            {/* Chrome-Claude V2 review 2026-05-15: twee primaire groene CTA's
                concurreerden ("Hier is de uitleg" + "Probeer opnieuw"). Bij
                uitlegPad-vragen is de uitleg het didactische primary —
                "Probeer opnieuw" wordt secondary zodat de leerling EERST leest.
                Bij vragen zonder uitlegPad blijft "Probeer opnieuw" wel
                primary (anders is er geen CTA). */}
            <SteunTekst nl="Probeer opnieuw" knop><button
              onClick={tryAgain}
              style={{
                ...(currentCheck.uitlegPad ? btnSecondary() : btnPrimary()),
                marginTop: 8,
              }}
            >
              <MetLuister aan={luisterStand} tekst="Probeer opnieuw" licht={!currentCheck.uitlegPad}>🔁 Probeer opnieuw</MetLuister>
            </button></SteunTekst>
            {/* A3 (10-agent circulariteit 2026-05-10): leerpadLink altijd zichtbaar
                in wrong-mode — niet verstopt achter "Ik begrijp niet"-knop. */}
            {currentCheck.leerpadLink && onPickPath && (
              <button
                onClick={() => onPickPath(currentCheck.leerpadLink.id)}
                style={{ ...btnSecondary(), marginTop: 8 }}
              >
                📚 Open uitleg: {currentCheck.leerpadLink.title}
              </button>
            )}
          </div>
        )}

        {mode === "correctEvidence" && currentCheck && (
          <CorrectEvidenceCard
            evidence={currentCheck.evidence}
            isLast={checkIdx + 1 >= checkOrder.length}
            onAdvance={advanceAfterEvidence}
          />
        )}

        {mode === "stepDone" && !showMiniQuiz && (
          <>
            {/* Sucess-banner — kort, links uitgelijnd zonder kader-stress */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "12px 14px",
              borderRadius: 12,
              background: "rgba(0,200,83,0.10)",
              border: `1px solid rgba(0,200,83,0.30)`,
              marginTop: 16,
              marginBottom: 14,
            }}>
              <span style={{ fontSize: 18 }}>✅</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <SteunTekst nl={path.steunTeksten ? UI_GETAL.deelKlaar(stepIdx + 1) : "Stap voltooid!"}><div style={{ fontSize: 15, fontWeight: 700, color: C.good }}>
                  {path.steunTeksten ? `Deel ${stepIdx + 1} klaar!` : `Stap ${stepIdx + 1} voltooid!`}
                </div></SteunTekst>
                <div style={{ fontSize: 13, color: C.text, marginTop: 2 }}>
                  <SteunTekst nl={stepIdx + 1 < totalSteps ? "Goed bezig. Wat wil je nu?" : "Helemaal klaar — laatste stap geweest!"}>{stepIdx + 1 < totalSteps
                    ? "Goed bezig. Wat wil je nu?"
                    : "Helemaal klaar — laatste stap geweest!"}</SteunTekst>
                </div>
              </div>
              {luisterStand && (
                <LuisterKnop maat={40} tekst={`${path.steunTeksten ? `Deel ${stepIdx + 1} klaar!` : `Stap ${stepIdx + 1} voltooid!`} ${stepIdx + 1 < totalSteps ? "Goed bezig." : "Helemaal klaar."}`} />
              )}
            </div>

            {/* 14 okt 2026: "Hoe was dit deel?" — twee tikken, gaat als event pad_feedback naar de db.
                Niet bij nieuwkomerpaden (onvertaald). */}
            {!path.steunTeksten && <PadFeedback pathId={pathId} stepIdx={stepIdx} plek="deel" accent={C.warm}
              path={path} naam={naamloos ? null : player} onOefenStap={(idx) => goToStep(idx)} />}

            {/* Stof begrepen?-eindblok (les van Leersnel) — 3 kaarten met
                eyebrow-tags ipv 3 stacked buttons. Visuele rolverdeling. */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 10,
            }}>
              {/* Nieuwkomers (kliktest 26 sep 2026): de mini-toets maakt vragen met AI — onvertaald,
                  niet op beginnersniveau en kost geld. Bij paden met steunteksten dus niet tonen. */}
              {!path.steunTeksten && (
              <NextStepCard
                eyebrow="Zelf testen"
                title="Mini-toets"
                hint="3 vragen over deze stap"
                accent={C.warm}
                onClick={() => setShowMiniQuiz(true)}
              />
              )}
              {stepIdx + 1 < totalSteps ? (
                <NextStepCard
                  eyebrow="Volgend deel"
                  title={`${stepIdx + 2}. ${stripExamenVraagPrefix(path.steps[stepIdx + 1]?.title || "Verder")}`}
                  hint="Doorgaan met dit onderwerp"
                  steunTitel={path.steps[stepIdx + 1]?.title}
                  accent={C.good}
                  primary
                  onClick={goNext}
                  luister={luisterStand ? `Volgend deel: ${stripExamenVraagPrefix(path.steps[stepIdx + 1]?.title || "")}` : null}
                />
              ) : (
                // Zonder deze kaart is het afrond-scherm (score + vervolg-
                // suggesties + examenvragen-links) onbereikbaar: de header-
                // "Volgend deel"-knop is op de laatste stap disabled en
                // goNext werd nergens anders aangeroepen (bug gevonden
                // 2026-06-13 bij animatie-werk).
                <NextStepCard
                  eyebrow="Afronden"
                  title="🏁 Klaar — bekijk je resultaat"
                  steunTitel="Klaar — bekijk je resultaat"
                  hint="Je score + wat je hierna kunt doen"
                  accent={C.good}
                  primary
                  onClick={goNext}
                  luister={luisterStand ? "Klaar. Bekijk je resultaat." : null}
                />
              )}
              <NextStepCard
                eyebrow="Overzicht"
                title={path.steunTeksten ? "Terug naar het overzicht" : "Terug naar het overzicht"}
                hint={path.steunTeksten ? "Kies een ander deel" : "Kies een ander deel"}
                accent={C.muted}
                onClick={goOverview}
              />
            </div>
          </>
        )}

        <AITutor
          open={showTutor}
          onClose={() => { setShowTutor(false); setTutorStartVraag(null); }}
          pathTitle={path.title}
          pathId={pathId}
          stepTitle={step.title}
          stepIdx={stepIdx}
          stepExplanation={step.explanation}
          currentCheck={currentCheck}
          lastWrongAnswer={lastWrongAnswer}
          startVraag={tutorStartVraag}
        />

        {/* WoordHulp-kaartje: uitleg van het getikte woord + buddy + les. */}
        {woordHulp && (
          <WoordHulpSheet
            item={woordHulp}
            les={vindLesVoorWoord(woordHulp.woord, pathId)}
            buddy={tutorBuddy}
            onClose={() => setWoordHulp(null)}
            onLes={onPickPath ? ((les) => { setWoordHulp(null); onPickPath(les.id); }) : null}
            onBuddy={(w) => {
              setWoordHulp(null);
              setTutorStartVraag(`Wat betekent "${w.woord}"?`);
              setShowTutor(true);
            }}
          />
        )}

        {mode === "stepDone" && showMiniQuiz && (
          <div style={cardStyle(C.good)}>
            <MiniQuiz
              subject={path.subject || "wiskunde"}
              level={path.level || "klas1-vwo"}
              topicLabel={`${path.title} — ${step.title}`}
              count={3}
              eigenVragen={step.checks || null}
              onClose={() => setShowMiniQuiz(false)}
              pathId={path.id}
              playerName={userName}
              onLessonReturn={() => {
                setShowMiniQuiz(false);
                if (typeof window !== "undefined") {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
    </SteunCtx.Provider>
  );
}

function Overview({ path, completedSteps, firstUnfinishedIdx, progressPct, onPickStep, onBack, onHome, loaded, wrongPerStep, hervat = null, luisterStand = false }) {
  const isExamenPadOv = String(path?.id || "").startsWith("examen-");
  // 🌍 Nieuwkomerpad (5 okt 2026, meting: kind met steuntaal Arabisch opende "In de klas" en was
  // binnen 11 s terug op /nieuwkomers zonder één vraag): het overzicht toonde alleen Nederlands,
  // geen voorlees-schakelaar en 17 tik-pilletjes. Nu: eigen taal meteen onder intro, startknop en
  // hoofdstuktitels (`altijd`) + dezelfde schakelaar als op het stapscherm en /nieuwkomers.
  const nieuwkomer = !!useContext(SteunCtx);
  const startKnopNl = hervat || completedSteps.size > 0 ? "Doorgaan" : "Begin bij deel 1";
  const startKnopSteun = useSteun(startKnopNl);
  const steunTaal = leesSteuntaal();
  const startKnopEigen = nieuwkomer && steunTaal !== "nl" ? (startKnopSteun?.[steunTaal] || startKnopSteun?.en || null) : null;
  // Sneltrack: detecteer een examenstijl-stap zodat leerlingen die morgen
  // toets hebben direct naar de kern kunnen springen (audit 2026-05-06,
  // 14-jr-havo-feedback "ik scroll, ik wil niet lezen, ik heb morgen toets").
  const examStepIdx = path.steps.findIndex(s => /examen/i.test(s.title));
  const hasExamShortcut = examStepIdx >= 0;
  const examChecks = hasExamShortcut ? (path.steps[examStepIdx]?.checks?.length || 0) : 0;
  // Groep-start-aanbod (zie GROEP_START): alleen bij een nieuw begin (nog niets af, geen bewaarde plek).
  const groepStart = (() => {
    const g = huidigeKindGroep();
    const a = g && GROEP_START[path?.id]?.[g];
    if (!a || hervat || completedSteps.size > 0 || !path.steps[a.stap]) return null;
    return a;
  })();
  useEffect(() => {
    if (groepStart) { try { track("groep_start_toon", { pad: path.id, stap: groepStart.stap }); } catch { /* */ } }
  }, [!!groepStart, path?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={pageStyle()}>
      <Header onBack={onBack} onHome={onHome} title={korteTitel(path)} emoji={path.emoji} />

      <div style={{ padding: "16px 18px 8px" }}>
        {(nieuwkomer || kindIsJong(4)) && (
          <div style={{ marginBottom: 12 }}><VoorleesSchakelaar compact /></div>
        )}
        {/* Mark feedback 2026-05-12: pad-intro bij examen-paden moet
            'gele-markeerstift-look' krijgen. Detecteer aan id-prefix.
            Mark 18 jul: overal met veel tekst een voorlees-knop → ook hier. */}
        {path.intro && (
          <VoorleesBlok tekst={path.intro}>
            {path.id && path.id.startsWith("examen-") ? (
              <ExamenPadBanner intro={path.intro} padTitle={path.title} />
            ) : (
              <SteunTekst nl={path.intro} altijd={nieuwkomer}><p style={{ color: C.text, fontSize: 14, lineHeight: 1.5, margin: nieuwkomer ? "4px 0 0" : "4px 0 14px" }}>
                {path.intro}
              </p></SteunTekst>
            )}
          </VoorleesBlok>
        )}
        {nieuwkomer && path.intro && <div style={{ height: 14 }} />}

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13, color: C.muted }}>
          <SteunTekst nl={UI_GETAL.delenKlaar(completedSteps.size, path.steps.length)} inline><span>{completedSteps.size} van {path.steps.length} delen voltooid</span></SteunTekst>
          <span>{progressPct}%</span>
        </div>
        <div style={{ height: 10, background: "#1a2744", borderRadius: 999, overflow: "hidden", marginBottom: 16 }}>
          <div
            style={{
              height: "100%",
              width: `${progressPct}%`,
              background: `linear-gradient(90deg, ${C.good}, ${C.warm})`,
              transition: "width 0.4s",
            }}
          />
        </div>

        {/* Sneltrack-knop voor leerlingen met morgen toets — bóven de
            'Doorgaan'-knop omdat de 14-jr-havo-doelgroep daar het eerst
            naar zoekt (audit 2 Q3). Toont concrete vraag-aantal-belofte. */}
        {hasExamShortcut && (
          <button
            onClick={() => onPickStep(examStepIdx)}
            style={{
              width: "100%",
              padding: "14px 16px",
              marginBottom: 12,
              borderRadius: 14,
              border: "2px solid rgba(255,140,66,0.55)",
              background: "linear-gradient(135deg, rgba(255,107,53,0.18), rgba(255,140,66,0.08))",
              color: "#ff8c42",
              fontFamily: "var(--font-display)",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 12,
              textAlign: "left",
            }}
          >
            <span style={{ fontSize: 22 }} aria-hidden="true">⏱️</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15 }}>Toets morgen? Spring direct naar examenstijl</div>
              <div style={{ fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 600, color: "rgba(255,140,66,0.85)", marginTop: 2 }}>
                {examChecks > 0 ? `${examChecks} ${examChecks === 1 ? "examenvraag" : "examenvragen"} · ~5 min` : "~5 min"}
              </div>
            </div>
            <span style={{ fontSize: 18, color: "rgba(255,140,66,0.7)" }}>›</span>
          </button>
        )}

        {loaded && groepStart && (
          <button
            onClick={() => {
              try { track("groep_start_kies", { pad: path.id, stap: groepStart.stap }); } catch { /* */ }
              onPickStep(groepStart.stap);
            }}
            style={{ ...btnPrimary(), marginTop: 0, marginBottom: 10, padding: "14px 18px", fontSize: 15, background: "linear-gradient(135deg,#7e57c2,#5e35b1)" }}
          >
            {`🎯 ${groepStart.tekst} — begin bij deel ${groepStart.stap + 1}: ${path.steps[groepStart.stap]?.title || ""}`}
          </button>
        )}
        {loaded && firstUnfinishedIdx !== null && (
          <SteunTekst nl={startKnopEigen ? null : startKnopNl} knop><button
            onClick={() => (hervat ? onPickStep(hervat.stepIdx, hervat.checkIdx) : onPickStep(firstUnfinishedIdx))}
            style={{
              ...btnPrimary(),
              marginTop: 0,
              marginBottom: 18,
              padding: "16px 18px",
              fontSize: 15,
            }}
          >
            <MetLuister aan={luisterStand} tekst={hervat
              ? `Doorgaan: deel ${hervat.stepIdx + 1}${hervat.checkIdx > 0 ? `, vraag ${hervat.checkIdx + 1}` : ""}`
              : completedSteps.size === 0 ? "Begin bij deel 1" : `Doorgaan: deel ${firstUnfinishedIdx + 1}`}>
            {hervat
              ? `▶ Doorgaan: deel ${hervat.stepIdx + 1}${hervat.checkIdx > 0 ? `, vraag ${hervat.checkIdx + 1}` : ""} — ${stripExamenVraagPrefix(path.steps[hervat.stepIdx]?.title || "")}`
              : completedSteps.size === 0
              ? `🚀 Begin bij deel 1`
              : `▶ Doorgaan: deel ${firstUnfinishedIdx + 1} — ${path.steps[firstUnfinishedIdx].title}`}
            </MetLuister>
            {/* Nieuwkomerpad: eigen taal ín de knop (niet als los vak eronder). */}
            {startKnopEigen && (
              <span dir={steunTaal === "ar" || steunTaal === "fa" ? "rtl" : "ltr"} lang={steunTaal} style={{ display: "block", marginTop: 6, fontSize: 14, fontWeight: 700, opacity: 0.92 }}>{startKnopEigen}</span>
            )}
          </button></SteunTekst>
        )}
        {/* Idee 60 (6 nov 2026): werkblad printen, ook vóór je begint (ouder, juf). */}
        {loaded && <PrintPadLink pathId={path.id} plek="overzicht" klein />}
        {loaded && firstUnfinishedIdx === null && (
          <div style={{ ...cardStyle(C.good), marginTop: 0, marginBottom: 18, textAlign: "center" }}>
            <div style={{ fontSize: 32, marginBottom: 6 }}>🎉</div>
            <div style={{ fontWeight: 700, color: C.good, marginBottom: 4 }}>Alles voltooid!</div>
            <div style={{ fontSize: 13, color: C.muted }}>
              Je kunt elk deel nog eens herhalen door hieronder erop te klikken.
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: "0 14px 32px" }}>
        {path.chapters.map((ch, chIdx) => {
          // Defensief: sommige paden hebben hoofdstuk-indexen die voorbij de
          // laatste stap wijzen (stappen ooit gesnoeid zonder chapters bij te
          // werken) — 12 paden gevonden in audit 2026-06-12. Clamp op de
          // echte array-lengte, anders crasht de overview op steps[i].title.
          const stepsInCh = [];
          const lastIdx = Math.min(ch.to, path.steps.length - 1);
          for (let i = ch.from; i <= lastIdx; i++) stepsInCh.push(i);
          if (stepsInCh.length === 0) return null; // hoofdstuk volledig buiten bereik
          const doneCount = stepsInCh.filter((i) => completedSteps.has(i)).length;
          const allDone = doneCount === stepsInCh.length;
          return (
            <div
              key={ch.letter}
              style={{
                marginBottom: 16,
                background: "rgba(20,30,50,0.5)",
                borderRadius: 14,
                border: `1px solid ${allDone ? C.good : C.border}`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  padding: "12px 16px",
                  borderBottom: `1px solid ${C.border}`,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  background: allDone ? "rgba(0,200,83,0.06)" : "rgba(255,255,255,0.02)",
                }}
              >
                {/* Mark 25 sep 2026: "A · 🙋 Vragen aan de juf · 0/1 delen" zei een kind niets.
                    Nu: "Hoofdstuk 1", de titel (zonder emoji), en wat je gaat doen: aantal vragen,
                    minuten (zelfde schatting als de deel-balk) en of het klaar is. */}
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: 0.3, color: allDone ? C.good : C.accent, textTransform: "uppercase", marginBottom: 2 }}>
                    <SteunTekst nl={UI_GETAL.hoofdstuk(chIdx + 1)} inline><span>Hoofdstuk {chIdx + 1}</span></SteunTekst>
                  </div>
                  <SteunTekst nl={ch.title} altijd={nieuwkomer}><div style={{ fontFamily: "var(--font-display)", fontSize: 17, lineHeight: 1.3, color: "var(--color-text-strong)" }}>
                    {stripInternalCodes(ch.title)}
                  </div></SteunTekst>
                  {(() => {
                    // 👀 Per bezoek hoogstens 5 vragen per deel (geziendeVragen.js) → tel wat het kind te zien krijgt.
                    const perDeel = (i) => vragenPerBezoek(mcChecks(path.steps[i]).length, isExamenPadOv ? Infinity : undefined);
                    const aantalVragen = stepsInCh.reduce((n, i) => n + perDeel(i), 0);
                    const minuten = stepsInCh.reduce((n, i) => n + Math.max(1, Math.round(0.7 + (perDeel(i) || 1) * 0.5)), 0);
                    const stand = allDone ? "✓ klaar" : doneCount > 0 ? "bezig" : "nog niet gedaan";
                    return (
                      <SteunTekst nl={UI_GETAL.vragenMinuten(aantalVragen, minuten, allDone ? "klaar" : doneCount > 0 ? "bezig" : "niet")} inline><div style={{ fontSize: 12.5, color: allDone ? C.good : C.muted, marginTop: 2 }}>
                        {aantalVragen > 0 ? `${aantalVragen} ${aantalVragen === 1 ? "vraag" : "vragen"} · ` : ""}± {minuten} {minuten === 1 ? "minuut" : "minuten"} · {stand}
                      </div></SteunTekst>
                    );
                  })()}
                </div>
                {/* 🔊 Luisterstand (29 sep 2026): hoofdstuktitel horen. */}
                {luisterStand && spreekTekst(ch.title) && (
                  <LuisterKnop tekst={`Hoofdstuk ${chIdx + 1}. ${spreekTekst(stripInternalCodes(ch.title))}`} maat={40} />
                )}
              </div>
              {(() => {
                const repSvg = stepsInCh.map((i) => path.steps[i]?.svg).find((s) => s);
                // Geen step-svg? Pak een representatief plaatje uit een check
                // (bronAfbeelding) zodat een foto-vraag óók een overzicht-thumbnail
                // krijgt waar eerst de tekening stond (Mark 2026-06-14).
                const repImg = repSvg ? null : stepsInCh
                  .map((i) => (path.steps[i]?.checks || []).find((c) => c?.bronAfbeelding?.src)?.bronAfbeelding?.src)
                  .find((s) => s);
                if (!repSvg && !repImg) return null;
                const sizedSvg = repSvg ? repSvg.replace(
                  /<svg\b([^>]*)>/i,
                  (m, attrs) => {
                    const cleaned = attrs.replace(/\s(width|height|style)="[^"]*"/g, "");
                    return `<svg${cleaned} style="height:100%;width:auto;display:block;">`;
                  }
                ) : null;
                return (
                  <div
                    style={{
                      margin: "10px 12px 4px",
                      padding: 6,
                      background: "#0a1424",
                      border: `1px solid ${C.border}`,
                      borderRadius: 10,
                      height: 96,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      opacity: allDone ? 0.55 : 1,
                    }}
                  >
                    {repImg ? (
                      <img
                        src={repImg}
                        alt=""
                        loading="lazy"
                        style={{ height: "100%", width: "auto", objectFit: "contain", borderRadius: 6 }}
                      />
                    ) : (
                      <div
                        style={{ height: "100%", display: "flex", alignItems: "center" }}
                        dangerouslySetInnerHTML={{ __html: sanitizeSvg(sizedSvg) }}
                      />
                    )}
                  </div>
                );
              })()}
              <div style={{ padding: "8px 8px" }}>
                {stepsInCh.map((idx) => {
                  const s = path.steps[idx];
                  const done = completedSteps.has(idx);
                  const isNext = idx === firstUnfinishedIdx;
                  const wrongCount = wrongPerStep?.[idx] || 0;
                  const enkelDeel = stepsInCh.length === 1;
                  return (
                    <button
                      key={idx}
                      onClick={() => onPickStep(idx)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        width: "100%",
                        textAlign: "left",
                        padding: "10px 12px",
                        background: isNext ? "rgba(0,200,83,0.10)" : "transparent",
                        border: "none",
                        borderRadius: 10,
                        color: C.text,
                        fontFamily: "var(--font-body)",
                        fontSize: 14,
                        cursor: "pointer",
                        marginBottom: 3,
                      }}
                      onMouseOver={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.04)")}
                      onMouseOut={(e) => (e.currentTarget.style.background = isNext ? "rgba(0,200,83,0.10)" : "transparent")}
                    >
                      <span style={{ fontSize: 16, width: 20, textAlign: "center" }}>
                        {done ? "✅" : isNext ? "🔵" : "⚪"}
                      </span>
                      {/* Eén deel in dit hoofdstuk? Dan herhaalt de deel-titel de hoofdstuktitel —
                          toon een duidelijke knop i.p.v. "1. <zelfde titel>" (Mark 25 sep 2026). */}
                      {!enkelDeel && (
                        <span style={{ color: C.muted, minWidth: 22, fontSize: 12, fontWeight: 700 }}>
                          {idx + 1}.
                        </span>
                      )}
                      <span style={{ flex: 1, color: done ? C.muted : "var(--color-text-strong)", fontWeight: isNext || enkelDeel ? 700 : 500 }}>
                        {enkelDeel ? <SteunTekst nl={done ? "Nog een keer" : "Begin"} inline altijd={nieuwkomer}><span>{done ? "Nog een keer" : "Begin"}</span></SteunTekst> : s.title}
                      </span>
                      {wrongCount > 0 && (
                        <span
                          title={`${wrongCount} ${wrongCount === 1 ? "vraag" : "vragen"} om te herhalen`}
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: "3px 8px",
                            borderRadius: 999,
                            background: "rgba(255,140,66,0.18)",
                            color: "#ffb074",
                            border: "1px solid rgba(255,140,66,0.4)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          🔁 {wrongCount}
                        </span>
                      )}
                      {s.emoji && !enkelDeel && (
                        <span style={{ fontSize: 16, marginLeft: 4, opacity: done ? 0.55 : 0.95 }}>
                          {s.emoji}
                        </span>
                      )}
                      <span style={{ color: C.muted, fontSize: 14 }}>›</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Confetti-burst bij pad-afronding (2026-06-13). Bewust zonder library
// (bundle-budget) en deterministisch ipv Math.random — zelfde burst elke
// keer is prima, het gaat om het vier-momentje. prefers-reduced-motion
// schakelt dit globaal uit via tokens.css.
const CONFETTI_COLORS = ["#ffd54f", "#42a5f5", "#2ecc71", "#ff8a65", "#ba68c8", "#4dd0e1"];
const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 53 + 7) % 100,
  size: 6 + (i % 3) * 3,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  delay: (i % 6) * 0.09,
  duration: 1.3 + (i % 5) * 0.18,
  round: i % 4 === 0,
}));

function ConfettiBurst() {
  return (
    <div aria-hidden="true" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 0, pointerEvents: "none" }}>
      {CONFETTI_PIECES.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: 0,
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.6,
            background: p.color,
            borderRadius: p.round ? "50%" : 2,
            opacity: 0,
            animation: `lk-confetti-fall ${p.duration}s ease-in ${p.delay}s forwards`,
          }}
        />
      ))}
    </div>
  );
}

function AllDone({ path, onHome, onBackToOverview, score, nextPath, onPickPath, examRefs, authUser = null, luister = false }) {
  // A6: toon score + suggestie volgend examen-/leerpad.
  const pct = score?.total > 0 ? Math.round((score.correct / score.total) * 100) : null;
  const isExamen = (path.id || "").startsWith("examen-");
  const streak = getDayStreak();
  return (
    <div style={{ textAlign: "center", padding: "30px 12px", position: "relative", overflow: "hidden" }}>
      <ConfettiBurst />
      <div style={{ fontSize: 64, marginBottom: 12, animation: "lk-streak-pop 0.5s ease-out" }}>🎉</div>
      <h2 style={{ fontFamily: "var(--font-display)", fontSize: 26, color: "var(--color-text-strong)", marginBottom: 8 }}>
        <MetLuister aan={luister} tekst={`Knap gedaan! Je hebt het hele onderwerp ${path.title} doorlopen.`} licht={false}>Knap gedaan!</MetLuister>
      </h2>
      <div style={{ color: C.text, fontSize: 16, marginBottom: 16, lineHeight: 1.5 }}>
        Je hebt het hele onderwerp <strong>{path.title}</strong> doorlopen.
      </div>
      {score && score.total > 0 && (
        <div style={{
          marginBottom: 20,
          padding: "12px 16px",
          background: pct >= 70 ? "rgba(0,200,83,0.10)" : "rgba(255,213,79,0.10)",
          border: `1px solid ${pct >= 70 ? "rgba(0,200,83,0.40)" : "rgba(255,213,79,0.40)"}`,
          borderRadius: 12,
          color: "var(--color-text-strong)",
          fontSize: 15,
          fontWeight: 700,
        }}>
          Je had <span style={{ fontSize: 20 }}>{score.correct}</span> van de {score.total} vragen meteen goed
          <span style={{ display: "block", fontSize: 12, fontWeight: 500, marginTop: 2, color: C.muted }}>
            {pct}% — {pct >= 90 ? "uitstekend" : pct >= 70 ? "goed bezig" : "blijf herhalen"}
          </span>
        </div>
      )}
      {streak.current > 0 && (
        <div style={{
          marginBottom: 18, padding: "10px 14px", borderRadius: 12,
          background: "rgba(255,138,0,0.10)", border: "1px solid rgba(255,138,0,0.40)",
          color: "#ffb74d", fontSize: 14, fontWeight: 700, fontFamily: "var(--font-display)",
        }}>
          🔥 {streak.current} {streak.current === 1 ? "dag" : "dagen"} op rij
          <span style={{ display: "block", fontFamily: "var(--font-body)", fontSize: 12, fontWeight: 500, color: "var(--color-text-soft, #cdd6e2)", marginTop: 2 }}>
            Kom morgen terug om je reeks te verlengen!
          </span>
        </div>
      )}
      {/* P1 cirkel-is-rond (Mark 10 jul): dit onderwerp staat als kabouter-
          tafereel in het park — de vraag→spel-richting. Alleen op AllDone
          (nooit midden in een leersessie) en met souvenir-belofte. */}
      {TAFEREEL_BY_LEERPAD[path.id] && (() => {
        const t = TAFEREEL_BY_LEERPAD[path.id];
        return (
          <button
            onClick={() => {
              try { track("leren_naar_park", { scene: t.id, pad: path.id }); } catch { /* */ }
              window.location.href = `/dierentuin?scene=${t.id}`;
            }}
            style={{
              width: "100%", marginBottom: 10, padding: "13px 16px", cursor: "pointer",
              background: "rgba(126,240,162,0.10)", border: "1.5px solid rgba(126,240,162,0.45)",
              borderRadius: 12, color: "var(--color-text-strong)", textAlign: "left",
            }}
          >
            <span style={{ display: "block", fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 15 }}>
              🏞️ {t.emoji} Dit staat in jouw park — ga kijken!
            </span>
            <span style={{ display: "block", fontSize: 12.5, marginTop: 3, color: "var(--color-text-soft, #cdd6e2)" }}>
              De kabouters hebben een souvenir voor je: {t.souvenirNaam} ✨
            </span>
          </button>
        );
      })()}
      {/* Cirkel-is-rond fase 2 (17 jul): zelfde terugkaart voor leerpaden die
          als PARK-leermoment bestaan (stoomtrein/boom/reuzenrad/draaimolen/
          station/fontein) — mét het zojuist verdiende souvenir. */}
      {!TAFEREEL_BY_LEERPAD[path.id] && LEERMOMENT_BY_LEERPAD[path.id] && (() => {
        const m = LEERMOMENT_BY_LEERPAD[path.id];
        return (
          <button
            onClick={() => {
              try { track("leren_naar_park", { scene: m.id, pad: path.id }); } catch { /* */ }
              window.location.href = `/dierentuin?scene=${m.id}`;
            }}
            style={{
              width: "100%", marginBottom: 10, padding: "13px 16px", cursor: "pointer",
              background: "rgba(126,240,162,0.10)", border: "1.5px solid rgba(126,240,162,0.45)",
              borderRadius: 12, color: "var(--color-text-strong)", textAlign: "left",
            }}
          >
            <span style={{ display: "block", fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 15 }}>
              🏞️ {m.emoji} Dit staat in jouw park — ga kijken!
            </span>
            <span style={{ display: "block", fontSize: 12.5, marginTop: 3, color: "var(--color-text-soft, #cdd6e2)" }}>
              Je hebt er een souvenir mee verdiend: {m.souvenirNaam} — haal &apos;m op in je park! ✨
            </span>
          </button>
        );
      })()}
      {nextPath && onPickPath && (
        <button
          onClick={() => onPickPath(nextPath.id)}
          style={{ ...btnPrimary(), marginBottom: 8, width: "100%" }}
        >
          <MetLuister aan={luister} tekst={`${isExamen ? "Volgend examen" : "Volgend onderwerp"}: ${nextPath.title}`}>
            {isExamen ? "🎓 Volgend examen ▶" : "📚 Volgend onderwerp ▶"} {nextPath.title}
          </MetLuister>
        </button>
      )}
      {/* A9: voor Pincode/leer-paden — toon examen-vragen die naar dit pad linken. */}
      {Array.isArray(examRefs) && examRefs.length > 0 && onPickPath && (
        <div style={{
          marginTop: 14,
          padding: "12px 14px",
          background: "rgba(255,213,79,0.08)",
          border: "1px solid rgba(255,213,79,0.40)",
          borderRadius: 12,
          textAlign: "left",
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#ffd54f", marginBottom: 8, fontFamily: "var(--font-display)" }}>
            🎓 {examRefs.length} echte examenvra{examRefs.length === 1 ? "ag" : "gen"} over deze stof
          </div>
          {Array.from(new Set(examRefs.map((r) => r.examPathId))).slice(0, 3).map((examPathId) => {
            const ref = examRefs.find((r) => r.examPathId === examPathId);
            const count = examRefs.filter((r) => r.examPathId === examPathId).length;
            return (
              <button
                key={examPathId}
                onClick={() => onPickPath(examPathId, ref.stepIdx)}
                style={{
                  width: "100%",
                  marginTop: 6,
                  padding: "8px 12px",
                  background: "rgba(255,213,79,0.12)",
                  border: "1px solid rgba(255,213,79,0.30)",
                  borderRadius: 8,
                  color: "var(--color-text-strong)",
                  fontSize: 13,
                  fontWeight: 600,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                ▶ {ref.examPathTitle} ({count} {count === 1 ? "vraag" : "vragen"})
              </button>
            );
          })}
        </div>
      )}
      <button onClick={onBackToOverview} style={{ ...btnSecondary(), width: "100%" }}>
        📋 Terug naar overzicht
      </button>
      <button onClick={onHome} style={{ ...btnSecondary(), marginTop: 8, width: "100%" }}>
        🏠 Naar mijn hub
      </button>
    </div>
  );
}

/** Kaart voor het "Stof begrepen?"-eindblok na een voltooide stap. Drie
 *  varianten worden naast elkaar getoond met eyebrow-tags zodat de
 *  rolverdeling (testen / doorgaan / overzicht) meteen zichtbaar is. */
// `luister` (29 sep 2026): tekst voor een luisterknopje rechtsboven in de kaart (luisterstand).
function NextStepCard({ eyebrow, title, hint, accent, primary = false, onClick, steunTitel, luister = null }) {
  // 🌍 Nieuwkomerpaden: taalknopje naast de kaart met eyebrow — titel — hint vertaald.
  const se = useSteun(eyebrow), st = useSteun(steunTitel ?? title), sh = useSteun(hint);
  const combi = st || sh ? Object.fromEntries(["en", "ar", "uk", "tr", "ro", "bg", "fa"].map((k) => [k, [se?.[k], st?.[k], sh?.[k]].filter(Boolean).join(" — ")])) : null;
  const kaart = (
    <button
      onClick={onClick}
      style={{
        background: primary ? "rgba(0,200,83,0.10)" : "rgba(255,255,255,0.03)",
        border: `1px solid ${primary ? "rgba(0,200,83,0.40)" : C.border}`,
        borderRadius: 12,
        padding: "12px 14px",
        textAlign: "left",
        cursor: "pointer",
        color: C.text,
        fontFamily: "var(--font-body)",
        display: "flex",
        flexDirection: "column",
        gap: 6,
        transition: "border-color 150ms ease, transform 150ms ease, background 150ms ease",
        minHeight: 96,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = accent;
        e.currentTarget.style.transform = "translateY(-1px)";
        if (!primary) e.currentTarget.style.background = "rgba(255,255,255,0.05)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = primary ? "rgba(0,200,83,0.40)" : C.border;
        e.currentTarget.style.transform = "translateY(0)";
        if (!primary) e.currentTarget.style.background = "rgba(255,255,255,0.03)";
      }}
    >
      <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <span style={{
          fontFamily: "var(--font-display)",
          fontSize: 10,
          fontWeight: 700,
          color: accent,
          letterSpacing: 1.4,
          textTransform: "uppercase",
        }}>
          {eyebrow}
        </span>
        {luister && <LuisterKnop tekst={spreekTekst(luister)} maat={34} />}
      </span>
      <span style={{
        fontFamily: "var(--font-display)",
        fontSize: 14,
        fontWeight: 700,
        color: "var(--color-text-strong)",
        lineHeight: 1.25,
        // Lange volgende-stap-titels niet over heel de pagina laten lopen
        overflow: "hidden",
        textOverflow: "ellipsis",
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
      }}>
        {title}
      </span>
      <span style={{
        fontSize: 11,
        color: C.muted,
      }}>
        {hint}
      </span>
    </button>
  );
  return combi ? <SteunTekst nl={combi} knop>{kaart}</SteunTekst> : kaart;
}

function Header({ onBack, onHome, title, emoji, backLabel }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "14px 18px",
        borderBottom: `1px solid ${C.border}`,
      }}
    >
      <button onClick={onBack || onHome} style={iconBtn()} title={backLabel || "Terug"}>
        ←{backLabel ? <span style={{ fontSize: 12, marginLeft: 4 }}>{backLabel}</span> : null}
      </button>
      {backLabel && <SteunTekst nl={backLabel} knop><span /></SteunTekst>}
      {/* Nieuwkomerpaden: het echte Leerkwartier-logo i.p.v. de emoji (Mark 24 sep). */}
      {useContext(SteunCtx)
        ? <img src="/logo.jpg" alt="Leerkwartier" width={40} height={40} style={{ width: 40, height: 40, borderRadius: 10, background: "#fff", objectFit: "contain", flexShrink: 0 }} />
        : <div style={{ fontSize: 22 }}>{emoji}</div>}
      <div style={{ flex: 1, fontFamily: "var(--font-display)", fontSize: 18, color: "var(--color-text-strong)" }}><SteunTekst nl={title} inline><span>{title}</span></SteunTekst></div>
      <button onClick={onHome} style={iconBtn()}>🏠</button>
    </div>
  );
}

// ─── stijlen ─────────────────────────────────────────
function pageStyle() {
  return {
    minHeight: "100dvh",
    background: "linear-gradient(160deg, #0f1729 0%, #162033 50%, #1a2744 100%)",
    color: C.text,
    fontFamily: "var(--font-body)",
  };
}

function cardStyle(borderColor) {
  return {
    background: C.card,
    border: `2px solid ${borderColor || C.border}`,
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
  };
}

function btnPrimary() {
  return {
    width: "100%",
    padding: "14px 18px",
    border: "none",
    borderRadius: 14,
    background: `linear-gradient(135deg, ${C.good}, #00a040)`,
    // B5.1 (7-bots-review): wit op dit groen haalde ~2,2:1 — ver onder
    // WCAG AA (4,5:1). Donkere tekst (zelfde patroon als de "▶ Door"-knop)
    // haalt ~8:1 op beide gradient-uiteinden.
    color: "#06211a",
    fontWeight: 700,
    fontSize: 16,
    fontFamily: "var(--font-display)",
    cursor: "pointer",
    marginTop: 16,
    boxShadow: "0 4px 16px rgba(0,200,83,0.3)",
  };
}

function btnSecondary() {
  return {
    width: "100%",
    padding: "12px 18px",
    border: `2px solid ${C.border}`,
    borderRadius: 14,
    background: "transparent",
    color: C.text,
    fontWeight: 700,
    fontSize: 15,
    fontFamily: "var(--font-display)",
    cursor: "pointer",
    minHeight: 44,  // A5: Apple HIG tap-target floor
  };
}

/** Knop "Vraag aan de tutor" — naast de YouTube-knop op de step-pagina.
 *  Visueel onderscheidend (groen-getinte chat-uitstraling) zonder de
 *  primary-CTA te zijn. */
function tutorButtonStyle() {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    marginBottom: 6,
    padding: "9px 14px",
    background: "linear-gradient(135deg, rgba(0,200,83,0.18), rgba(0,200,83,0.10))",
    border: "1px solid rgba(0,200,83,0.45)",
    borderRadius: 12,
    color: "#69F0AE",
    fontFamily: "var(--font-display)",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
    boxShadow: "0 2px 10px rgba(0,200,83,0.15)",
  };
}

function iconBtn() {
  return {
    border: "none",
    background: "transparent",
    color: C.text,
    fontSize: 18,
    cursor: "pointer",
    padding: "6px 8px",
    // B5.5 (7-bots-review a11y): tap-target minimaal 44px voor kinderhanden.
    minWidth: "var(--tap-target-min, 44px)",
    minHeight: "var(--tap-target-min, 44px)",
    fontFamily: "var(--font-body)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  };
}

function optionStyle(selected, isCorrectChoice, locked) {
  let bg = "#1e2d45";
  let border = C.border;
  if (selected) {
    if (isCorrectChoice) {
      bg = "rgba(0,200,83,0.18)";
      border = C.good;
    } else {
      bg = "rgba(255,82,82,0.18)";
      border = C.bad;
    }
  }
  return {
    display: "block",
    width: "100%",
    textAlign: "left",
    padding: "12px 14px",
    border: `2px solid ${border}`,
    borderRadius: 12,
    background: bg,
    color: C.text,
    fontFamily: "var(--font-body)",
    fontSize: 15,
    fontWeight: 600,
    marginBottom: 8,
    cursor: locked ? "default" : "pointer",
    opacity: locked && !selected ? 0.55 : 1,
    transition: "all 0.2s",
  };
}
