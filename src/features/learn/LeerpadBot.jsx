import { useMemo, useState, useEffect } from "react";
import { zoekSnelkoppelingen } from "./snelkoppelingen.js";
import { subjectsForQuery } from "./subjectSynonyms.js";
import AITutor from "./AITutor.jsx";
import { actieveBuddyPersona } from "../zoo/buddies.js";
import { track } from "../../utils.js";
import MaakLesKnop from "../scan/MaakLesKnop.jsx";

// Leerpad-zoeker / "bot" — Mark idee 2026-05-09.
// Olivia (10jr+) typt iets in zoals "rood staan" of "BTW berekenen", en de
// bot zoekt door de triggerKeywords van alle leerpaden naar de top-3
// matches. 1 klik = direct naar dat pad.
//
// MVP: keyword-match (geen AI, geen kosten). Werkt direct dankzij de
// uitgebreide triggerKeywords-lijsten op elk pad.
//
// Onbeantwoorde vragen worden gelogd in localStorage onder
// 'leerpad_bot_misses' zodat Mark kan zien welke onderwerpen ontbreken.
//
// Props:
//   paths       — object van { id: pathObject } (= ALL_LEARN_PATHS uit index.js)
//   onPickPath  — callback (path) => void, opent het gekozen pad
//   subject?    — optioneel: filter op 1 vak ("economie") of array van vakken
//   compact?    — kleinere variant voor inline-gebruik

const C = {
  bg: "rgba(40,55,75,0.85)",
  bgInput: "rgba(255,255,255,0.06)",
  border: "rgba(255,255,255,0.15)",
  borderActive: "#42a5f5",
  text: "#e0e6f0",
  muted: "#8899aa",
  warm: "#ffd54f",
  accent: "#42a5f5",
  good: "#69f0ae",
};

// Score een pad tegen een query op basis van triggerKeywords + title.
// Hoger = betere match.
function scorePath(query, path) {
  const q = query.toLowerCase().trim();
  if (!q) return 0;
  const queryWords = q.split(/\s+/).filter((w) => w.length >= 2);
  let score = 0;
  const keywords = path.triggerKeywords || [];
  for (const kw of keywords) {
    const k = String(kw).toLowerCase();
    if (q === k) score += 100;
    else if (q.includes(k)) score += 50;
    else if (k.includes(q) && q.length >= 3) score += 30;
    else {
      for (const w of queryWords) {
        if (k === w) score += 20;
        else if (k.includes(w) && w.length >= 3) score += 10;
        else if (w.includes(k) && k.length >= 4) score += 5;
      }
    }
  }
  const titleLower = String(path.title || "").toLowerCase();
  if (titleLower.includes(q)) score += 40;
  else {
    for (const w of queryWords) {
      if (titleLower.includes(w) && w.length >= 3) score += 15;
    }
  }
  return score;
}

// Bewaar onbeantwoorde vragen in localStorage zodat Mark content-gaps ziet.
function logMiss(query) {
  try {
    const key = "leerpad_bot_misses";
    const existing = JSON.parse(localStorage.getItem(key) || "[]");
    const trimmed = query.trim();
    if (!trimmed) return;
    existing.push({ query: trimmed, at: new Date().toISOString() });
    // houd lijst beperkt tot laatste 200
    const cropped = existing.slice(-200);
    localStorage.setItem(key, JSON.stringify(cropped));
  } catch {
    // localStorage kan vol of geblokkeerd zijn; negeer stil
  }
}

export default function LeerpadBot({ paths, onPickPath, subject = null, levelFilter = null, compact = false }) {
  const [query, setQuery] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  // Vonk-vangnet (Mark 9 aug 2026): een kind dat iets zoekt waar geen pad
  // voor bestaat, mag niet op een dood spoor eindigen — de AI-buddy mag het
  // wél kort uitleggen (geen lesstof-belofte, gewoon een helpende hand).
  const [aiOpen, setAiOpen] = useState(false);
  const [buddy] = useState(() => actieveBuddyPersona());
  const buddyNaam = buddy?.naam || "Vonk";

  // Lijst van paden om te doorzoeken. Filter optioneel op 1 of meer vakken,
  // én op niveau (2026-06-16): een basisschool-kind hoort geen HAVO/VWO-paden
  // bovenaan te zien, en andersom. levelFilter "po" → alleen groep-paden,
  // "vo" → alleen klas/havo/vwo/vmbo-paden. Zelfde detectie als de vakken-grid.
  const candidates = useMemo(() => {
    let all = Object.values(paths || {}).filter(Boolean);
    if (levelFilter === "po") all = all.filter((p) => /^(groep|po)/i.test(String(p.level || "")));
    else if (levelFilter === "vo") all = all.filter((p) => /^(klas|havo|vwo|vmbo)/i.test(String(p.level || "")));
    if (!subject) return all;
    const allowed = Array.isArray(subject) ? subject : [subject];
    return all.filter((p) => allowed.includes(p.subject));
  }, [paths, subject, levelFilter]);

  // Top-3 matches berekenen.
  const results = useMemo(() => {
    const q = query.trim();
    if (q.length < 2) return [];
    // Subject-boost (2026-06-16): typt iemand een vak-naam ("aardrijkskunde",
    // "topografie", "rekenen"), dan horen de paden van dát vak boven te komen —
    // ook al staat het woord niet in hun triggerKeywords/titel. Zonder deze laag
    // gaf "aardrijkskunde" keyword-ruis (logaritmen/optica) ipv de AK-paden.
    // Zelfde synoniemen-bron als de vakken-grid-zoekbalk (LearnPathsHub).
    const subjectSet = subjectsForQuery(q.toLowerCase());
    const scored = candidates
      .map((p) => {
        let score = scorePath(q, p);
        if (subjectSet && p.subject && subjectSet.has(p.subject)) score += 70;
        return { path: p, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    return scored;
  }, [query, candidates]);

  // 🔎 Losse pagina's (dictee, park, game, toetsen, printbladen…) — Mark 9 sep 2026
  const snel = useMemo(() => zoekSnelkoppelingen(query), [query]);
  const gaNaar = (s) => { try { window.location.assign(s.pad); } catch { /* */ } };

  // Bij geen-matches na een 'echte' zoekpoging (>=4 chars, ~1s sinds laatste type):
  // log de query als gemist. Triggert via debounce in useEffect.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 4) return;
    setHasSearched(true);
    const t = setTimeout(() => {
      if (results.length === 0 && snel.length === 0) logMiss(q);
    }, 1200);
    return () => clearTimeout(t);
  }, [query, results.length]);

  return (
    <div style={{
      background: C.bg,
      border: `1px solid ${C.border}`,
      borderRadius: 14,
      padding: compact ? "12px 14px" : "16px 18px",
      marginBottom: compact ? 12 : 16,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 22 }} aria-hidden="true">🔎</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14, color: C.text }}>
            Wat wil je leren of waar heb je moeite mee?
          </div>
          {!compact && (
            <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
              Tip: korte trefwoorden werken het best. Bv. "rood staan", "BTW", "pythagoras", "schaarste".
            </div>
          )}
        </div>
      </div>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="bv. rood staan, BTW berekenen, pythagoras..."
        aria-label="Zoek een leerpad"
        style={{
          width: "100%",
          padding: "10px 14px",
          fontSize: 14,
          fontFamily: "var(--font-body)",
          background: C.bgInput,
          border: `1.5px solid ${query ? C.borderActive : C.border}`,
          borderRadius: 10,
          color: C.text,
          outline: "none",
          boxSizing: "border-box",
          transition: "border 0.15s",
        }}
      />

      {snel.length > 0 && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>Ook in Leerkwartier</div>
          {snel.map((s) => (
            <button key={s.id} onClick={() => gaNaar(s)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: "rgba(255,213,79,0.10)", border: `1px solid ${C.warm}`, borderRadius: 10, color: C.text, cursor: "pointer", textAlign: "left", width: "100%" }}>
              <span style={{ fontSize: 22 }}>{s.emoji}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 700 }}>{s.label}</span>
                <span style={{ display: "block", fontSize: 12, color: C.muted }}>{s.uitleg}</span>
              </span>
              <span style={{ color: C.warm, fontWeight: 700 }}>→</span>
            </button>
          ))}
        </div>
      )}
      {results.length > 0 && (
        <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: 0.5 }}>
            {results.length === 1 ? "Beste match" : `Top ${results.length} suggesties`}
          </div>
          {results.map(({ path, score }, idx) => (
            <button
              key={path.id}
              onClick={() => onPickPath?.(path)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 12px",
                background: idx === 0 ? "rgba(105,240,174,0.10)" : "rgba(255,255,255,0.04)",
                border: `1px solid ${idx === 0 ? C.good : C.border}`,
                borderRadius: 10,
                color: C.text,
                cursor: "pointer",
                fontFamily: "var(--font-body)",
                fontSize: 13,
                textAlign: "left",
                transition: "all 0.15s",
              }}
              onMouseOver={(ev) => ev.currentTarget.style.background = "rgba(66,165,245,0.15)"}
              onMouseOut={(ev) => ev.currentTarget.style.background = idx === 0 ? "rgba(105,240,174,0.10)" : "rgba(255,255,255,0.04)"}
            >
              <span style={{ fontSize: 22 }} aria-hidden="true">{path.emoji || "📚"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>
                  {path.title}
                </div>
                <div style={{ fontSize: 11, color: C.muted, display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <span>{path.subject || "—"}</span>
                  {path.steps?.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{path.steps.length} stappen</span>
                    </>
                  )}
                  {idx === 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: C.good, fontWeight: 700 }}>beste match</span>
                    </>
                  )}
                </div>
              </div>
              <span style={{ fontSize: 16, color: C.muted }} aria-hidden="true">›</span>
            </button>
          ))}
        </div>
      )}

      {/* 🧭 Leer wat je wilt (10 dec 2026): staat het er niet bij, dan maken we er een les over. Alleen basisschool. */}
      {levelFilter !== "vo" && <MaakLesKnop zoek={query} plek="leren-zoeker" leeg={results.length === 0 && snel.length === 0} />}

      {hasSearched && query.trim().length >= 4 && results.length === 0 && snel.length === 0 && (
        <div style={{
          marginTop: 12,
          padding: "10px 12px",
          background: "rgba(255,213,79,0.08)",
          border: "1px dashed rgba(255,213,79,0.35)",
          borderRadius: 10,
          color: C.muted,
          fontSize: 12,
          lineHeight: 1.5,
        }}>
          Geen direct pad gevonden voor <strong style={{ color: C.warm }}>"{query.trim()}"</strong>.
          Probeer andere of kortere woorden — bv. een vak-term of begrip uit de les.
          <div style={{ marginTop: 8, color: C.text }}>
            Dit is geen lesstof van Leerkwartier — maar misschien kan <strong>{buddyNaam}</strong> je verder helpen.
          </div>
          <button
            onClick={() => { track("leerpadbot_buddy_open", { query: query.trim().slice(0, 60) }); setAiOpen(true); }}
            style={{
              marginTop: 8, display: "inline-flex", alignItems: "center", gap: 7,
              padding: "9px 16px", borderRadius: 10, border: "none", cursor: "pointer",
              background: "linear-gradient(135deg,#00c853,#69f0ae)", color: "#04210f",
              fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 800,
            }}
          >
            <span aria-hidden="true">{buddy?.emoji || "🐉"}</span> Vraag het aan {buddyNaam}
          </button>
        </div>
      )}

      {aiOpen && (
        <AITutor
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          pathTitle="Jouw zoekvraag"
          pathId="zoekvraag"
          stepTitle={query.trim()}
          stepIdx={query.trim().toLowerCase().slice(0, 40)}
          stepExplanation={`Het kind zocht in de leerpaden naar "${query.trim()}", maar daar bestaat geen les over. Beantwoord de vraag van het kind hierover kort, eerlijk en op basisschool-niveau. Zeg er niet bij dat er geen les bestaat, help gewoon.`}
        />
      )}
    </div>
  );
}
