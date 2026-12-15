import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { BioPlaatPagina } from "./components/learn/bio/KlikbarePlaat.jsx";
import { BIO_PLATEN } from "./data/bioPlaten.jsx";
import ErrorBoundary, { isChunkLoadError, recoverFromChunkError } from "./app/ErrorBoundary.jsx";
import { Analytics } from "@vercel/analytics/react";
import { BOUW_STEMPEL } from "./versie.js";
import { vangBron } from "./features/tracking/bron.js";
import "./shared/tokens.css";
import { zetDomVangnet } from "./app/domVangnet.js";

// Vertaalfunctie van de browser of een extensie verbouwt de pagina: scherm blijft overeind (15 dec 2026).
zetDomVangnet();

// PWA chunk-load-error vangen voordat React 'm ziet. Bij async dynamic
// imports (React.lazy in Suspense, route-chunks) komt de fout vaak via
// unhandledrejection — buiten ErrorBoundary om. Dan zelf cache wipen +
// reloaden zodat de browser nieuwe HTML + chunks ophaalt.
if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", (event) => {
    if (isChunkLoadError(event.reason)) {
      // eslint-disable-next-line no-console
      console.warn("[chunk-load] auto-recovery vanwege deploy mismatch");
      event.preventDefault();
      recoverFromChunkError(event.reason).catch(() => window.location.reload());
    }
  });
  window.addEventListener("error", (event) => {
    if (isChunkLoadError(event.error || { message: event.message })) {
      // eslint-disable-next-line no-console
      console.warn("[chunk-load] auto-recovery (sync error)");
      event.preventDefault();
      recoverFromChunkError(event.error || { message: event.message }).catch(() => window.location.reload());
    }
  });
  // Vite's eigen signaal voor een mislukte lazy-import (bv. de park-chunk na een
  // nieuwe deploy). Vuurt direct → meteen herstellen, vóór een witte pagina.
  window.addEventListener("vite:preloadError", (event) => {
    // eslint-disable-next-line no-console
    console.warn("[chunk-load] auto-recovery (vite:preloadError)");
    event.preventDefault();
    recoverFromChunkError(event.payload).catch(() => window.location.reload());
  });
}

// ?bioplaat=cel — directe showcase van een interactieve biologie-plaat (idee van
// gebruiker "bob"). Vóór de App-router afgevangen zodat we de hook-volgorde van
// App.jsx niet raken én geen rolkeuze/onboarding-chrome tonen.
// (De ?reclamebol-showcaseroute is 18 jun verwijderd — 9 opens → 0 conversie;
// bestaande social-links vallen nu door naar de normale home.)
const _params =
  typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
const bioPlaatId = _params.get("bioplaat");

// 🧭 Bron van dit apparaat vastleggen (first touch) vóórdat de app rendert —
// zie src/features/tracking/bron.js. Moet vóór React zodat de referrer en
// query-params nog ongemoeid zijn.
if (typeof window !== "undefined") vangBron();

// Build-stempel (Mark 2 jul): piepklein label rechtsboven zodat je ziet of je
// naar de laatste versie kijkt. Sinds 6 okt 2026 een datum ("6 okt", tweede
// uitrol die dag "6 okt b") i.p.v. een teller — zie src/versie.js. Het
// telnummer blijft intern bestaan (events `app_v`).
try {
  const stempel = document.createElement("div");
  stempel.textContent = BOUW_STEMPEL;
  stempel.style.cssText = "position:fixed;top:2px;right:4px;z-index:99999;font:700 10px system-ui;color:rgba(255,255,255,0.92);background:rgba(20,30,40,0.55);border-radius:999px;padding:2px 8px;pointer-events:none";
  document.body.appendChild(stempel);
} catch { /* nooit de app laten breken om een label */ }

if (bioPlaatId && BIO_PLATEN[bioPlaatId]) {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <ErrorBoundary>
        <BioPlaatPagina plaat={BIO_PLATEN[bioPlaatId]} />
      </ErrorBoundary>
    </React.StrictMode>
  );
} else {
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
        {/* Vercel Web Analytics — cookieloos, geaggregeerd, geen
            persoonsgegevens. Telt bezoekers + paginaweergaven. Moet in het
            Vercel-dashboard onder Analytics aangezet worden. */}
        <Analytics />
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
}
