#!/usr/bin/env node
/**
 * dagrapport-kort.mjs — het dagrapport zonder Claude (6 dec 2026).
 *
 * Haalt alle cijfers in één aanroep uit de database (functie dagrapport_cijfers),
 * maakt één A4 als PDF in Desktop\dagrapport en opent hem.
 *
 *   node scripts/dagrapport-kort.mjs            # maken en openen
 *   node scripts/dagrapport-kort.mjs --mail     # ook naar Marks Hotmail mailen
 *   node scripts/dagrapport-kort.mjs --stil     # niet openen (voor een geplande taak)
 *
 * Acties en agenda komen uit docs/DAGRAPPORT-NOTITIES.md (met de hand of door Claude bijgehouden).
 * Sleutel: ~/.claude/dagrapport.env (DAGRAPPORT_SLEUTEL), staat nooit in git.
 * Wat dit script NIET doet: mail lezen, duiden, ideeën bedenken. Dat blijft werk voor een sessie.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { spawnSync, spawn } from "node:child_process";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UIT = path.join(homedir(), "Desktop", "dagrapport");
const args = new Set(process.argv.slice(2));

function leesEnv(pad) {
  if (!existsSync(pad)) return {};
  return Object.fromEntries(
    readFileSync(pad, "utf8").split(/\r?\n/)
      .filter((r) => r && !r.startsWith("#") && r.includes("="))
      .map((r) => [r.slice(0, r.indexOf("=")).trim(), r.slice(r.indexOf("=") + 1).trim().replace(/^"|"$/g, "")])
  );
}
const env = leesEnv(path.join(ROOT, ".env"));
const sleutel = leesEnv(path.join(homedir(), ".claude", "dagrapport.env")).DAGRAPPORT_SLEUTEL;
if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) { console.error("Geen database-adres in .env"); process.exit(1); }
if (!sleutel) { console.error("Geen sleutel in ~/.claude/dagrapport.env"); process.exit(1); }

const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/dagrapport_cijfers`, {
  method: "POST",
  headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify({ p_sleutel: sleutel }),
});
if (!res.ok) { console.error("Database gaf een fout:", res.status, (await res.text()).slice(0, 200)); process.exit(1); }
const c = await res.json();

// ── rekenen ───────────────────────────────────────────────────────────────
const DAGEN = ["zo", "ma", "di", "wo", "do", "vr", "za"];
const MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const LANG = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const [datum, tijd] = c.nu.split(" ");
const vandaag = new Date(datum + "T12:00:00");
const iso = (d) => d.toISOString().slice(0, 10);
const reeksMap = Object.fromEntries((c.reeks || []).map((r) => [r.d, r]));
const dagen = [];
for (let i = 14; i >= 0; i--) {
  const d = new Date(vandaag); d.setDate(d.getDate() - i);
  const r = reeksMap[iso(d)] || { kinderen: 0, vragen: 0, kw: 0 };
  dagen.push({ ...r, d, nu: i === 0, week2: i <= 7 && i > 0 });
}
const som = (lijst, k) => lijst.reduce((a, x) => a + (x[k] || 0), 0);
const week = dagen.slice(7, 14), vorige = dagen.slice(0, 7), nu = dagen[14], gisteren = dagen[13];
const vragen7 = som(week, "vragen"), vragen7was = som(vorige, "vragen");
const kw7 = som(week, "kw"), kw7was = som(vorige, "kw");
const t = c.trechter || {};
const fmt = (n) => Number(n || 0).toLocaleString("nl-NL");
const pijl = (a, b) => (a > b ? '<span class="op">↑</span>' : a < b ? '<span class="neer">↓</span>' : '<span class="gelijk">=</span>');
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const vet = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
const max = Math.max(1, ...dagen.map((x) => x.vragen));
const actiefVandaag = (c.actief_dag || {})[datum] || 0;
const actiefGisteren = (c.actief_dag || {})[iso(gisteren.d)] || 0;
const betaald = (c.betaald || 0);

// ── notities (acties en agenda), met de hand bijgehouden ──────────────────
const notPad = path.join(ROOT, "docs", "DAGRAPPORT-NOTITIES.md");
const kopjes = {}; let bijgewerkt = "";
if (existsSync(notPad)) {
  let kop = null;
  for (const regel of readFileSync(notPad, "utf8").split(/\r?\n/)) {
    const m = regel.match(/^##\s+(.+)/);
    if (m) { kop = m[1].trim().toLowerCase(); kopjes[kop] = []; continue; }
    const b = regel.match(/^Bijgewerkt:\s*(.+)/i); if (b) bijgewerkt = b[1].trim();
    if (kop && regel.startsWith("- ")) kopjes[kop].push(regel.slice(2).trim());
  }
}
const lijst = (naam) => (kopjes[naam] || []);

// ── waarschuwingen die het script zelf kan zien ───────────────────────────
const let_op = [];
if (c.nacht > 20) let_op.push(`Vannacht ${c.nacht} actieve apparaten tussen 0 en 6 uur: waarschijnlijk een robot. Apparaat-cijfers met een korrel zout nemen.`);
if ((t.app_fout || 0) > 0) let_op.push(`Omgevallen schermen in 7 dagen bij ${t.app_fout} apparaten. Dit moet iemand uitzoeken.`);
if ((c.meldingen || []).length) let_op.push(`${c.meldingen.length} open melding(en) op het wensenbord, zie hieronder.`);
if (vandaag.getDay() === 5 || vandaag.getDay() === 6 || vandaag.getDay() === 1) {
  const wr = c.weekrapport || {};
  let_op.push(`Weekrapport: laatste verzending ${wr.dag || "onbekend"} (${wr.n || 0} mails). Hoort elke vrijdag 16:00 te zijn.`);
}

const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8">
<title>Leerkwartier — Dagrapport ${datum}</title>
<style>
@page{size:A4;margin:10mm 12mm}
:root{--inkt:#1c2840;--grijs:#5d6b82;--lijn:#dfe5ec;--vlak:#f5f7fa;--groen:#1e8e3e;--rood:#d93025}
*{box-sizing:border-box} body{font-family:"Segoe UI",Arial,sans-serif;color:var(--inkt);margin:0;font-size:11.5px;line-height:1.4;zoom:.86}
.kop{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid var(--inkt);padding-bottom:6px;margin-bottom:10px}
.kop h1{font-size:22px;margin:0} .kop div{text-align:right;color:var(--grijs);font-size:11px}
h2{font-size:10.5px;text-transform:uppercase;letter-spacing:1px;color:var(--grijs);margin:13px 0 5px}
.blok{border:1px solid var(--lijn);border-radius:9px;padding:8px 11px}
.klein{color:var(--grijs);font-size:10.5px}
.doel{display:grid;grid-template-columns:140px 1fr;gap:14px;align-items:center;border:1px solid var(--lijn);border-left:6px solid ${betaald > 0 ? "var(--groen)" : "var(--rood)"};border-radius:9px;padding:9px 12px}
.teller{font-size:30px;font-weight:800;line-height:1} .teller small{font-size:13px;color:var(--grijs)}
.trechter{display:flex;gap:4px} .trechter div{flex:1;border:1px solid var(--lijn);border-radius:7px;padding:5px;text-align:center}
.trechter b{display:block;font-size:17px} .trechter span{font-size:9.8px;color:var(--grijs)}
.kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px} .kpi>div{border:1px solid var(--lijn);border-radius:9px;padding:7px 10px}
.naam{font-size:10px;color:var(--grijs);text-transform:uppercase;letter-spacing:.6px} .getal{font-size:25px;font-weight:800;line-height:1.15} .was{font-size:10.5px;color:var(--grijs)}
.op{color:var(--groen)} .neer{color:var(--rood)} .gelijk{color:var(--grijs)}
.staven{display:flex;align-items:flex-end;gap:5px;height:90px;padding-top:12px}
.s{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}
.s i{display:block;width:100%;background:#9fb3d1;border-radius:3px 3px 0 0;min-height:1px}
.week2 i{background:var(--inkt)} .nu i{background:repeating-linear-gradient(45deg,#c9d3e3,#c9d3e3 3px,#fff 3px,#fff 6px);border:1px solid #9fb3d1}
.s em{font-style:normal;font-size:9px;color:var(--grijs)} .s .top{font-size:9px;font-weight:700}
.twee{display:grid;grid-template-columns:1fr 1fr;gap:10px}
ul{margin:0;padding-left:16px} li{margin:2px 0}
.waarschuwing{border-left:5px solid var(--rood);background:#fff8f7}
</style></head><body>
<div class="kop"><h1>Leerkwartier · Dagrapport kort</h1><div><b style="color:var(--inkt)">${LANG[vandaag.getDay()]} ${vandaag.getDate()} ${MAAND[vandaag.getMonth()]} ${vandaag.getFullYear()}</b><br>stand ${tijd} · automatisch gemaakt, zonder duiding</div></div>

<div class="doel">
  <div><div class="teller">${betaald} <small>/ 10</small></div><b>betalende klanten</b></div>
  <div><div class="trechter">
    <div><b>${fmt(c.act7)}</b><span>actieve apparaten,<br>7 dagen (was ${fmt(c.act7_was)})</span></div>
    <div><b>${fmt(t.familie_voor_u_toon)}</b><span>zagen het<br>Familie-blok</span></div>
    <div><b>${fmt(t.prijspagina_open)}</b><span>openden de<br>prijspagina</span></div>
    <div><b>${fmt(c.proefweken)}</b><span>proefweken<br>van buiten</span></div>
    <div><b>${betaald}</b><span>betaald</span></div>
  </div><div class="klein" style="margin-top:4px">Laatste opening van de prijspagina: ${c.prijs_laatste || "geen in 30 dagen"}. Losse openingen in de nacht zijn hier niet uitgefilterd. Actieregel getoond aan ${fmt(t.actie_regel_toon)} apparaten.</div></div>
</div>

<h2>Kerncijfers · 7 hele dagen tegen de 7 ervoor · Noord-ster en 28-daagse lijn: stand van nu</h2>
<div class="kpi">
  <div><div class="naam">Noord-ster</div><div class="getal">${fmt(c.ns7)} ${pijl(c.ns7, c.ns7_was)}</div><div class="was">de 7 dagen ervoor ${fmt(c.ns7_was)}</div></div>
  <div><div class="naam">28-daagse lijn</div><div class="getal">${fmt(c.ns28)}</div><div class="was">terugkomers in 28 dagen</div></div>
  <div><div class="naam">Oefenende kinderen</div><div class="getal">${fmt(c.kind7)} ${pijl(c.kind7, c.kind7_was)}</div><div class="was">was ${fmt(c.kind7_was)}</div></div>
  <div><div class="naam">Beantwoorde vragen</div><div class="getal">${fmt(vragen7)} ${pijl(vragen7, vragen7was)}</div><div class="was">was ${fmt(vragen7was)} · kwartieren ${kw7}, was ${kw7was}</div></div>
</div>

<h2>Vragen per dag · boven de staaf: oefenende kinderen</h2>
<div class="blok"><div class="staven">
${dagen.map((x) => `<div class="s ${x.nu ? "nu" : x.week2 ? "week2" : ""}"><span class="top">${x.kinderen}</span><i style="height:${Math.round((x.vragen / max) * 62)}px"></i><em>${DAGEN[x.d.getDay()]} ${x.d.getDate()}</em></div>`).join("\n")}
</div>
<div class="klein" style="margin-top:4px"><b>Gisteren (${DAGEN[gisteren.d.getDay()]}):</b> ${actiefGisteren} actieve apparaten, ${gisteren.kinderen} kinderen, ${fmt(gisteren.vragen)} vragen, ${gisteren.kw} kwartieren. <b>Vandaag tot ${tijd}:</b> ${actiefVandaag} apparaten, ${nu.kinderen} kinderen, ${fmt(nu.vragen)} vragen, ${nu.kw} kwartieren. Het venster van de Noord-ster schuift; een daling kan komen doordat een drukke dag eruit valt.</div></div>

${let_op.length ? `<h2>Let op</h2><div class="blok waarschuwing"><ul>${let_op.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}

<div class="twee">
<div>
  <h2>Stand</h2>
  <div class="blok">Accounts <b>${fmt(c.accounts)}</b> (${c.accounts_nieuw} nieuw sinds gisteren) · wachtlijst <b>${fmt(c.wachtlijst)}</b> · claims <b>${fmt(c.claims)}</b>${c.claims_7d ? " · in 7 dagen: " + Object.entries(c.claims_7d).map(([k, v]) => `${esc(k)} ${v}`).join(", ") : " · geen nieuwe in 7 dagen"}.<br>
  Profiel bleef staan bij ${fmt(t.profiel_behouden)} toestellen · scans afgerond door ${fmt(t.scan_klaar)} · omgevallen schermen ${fmt(t.app_fout)} · apparaten vannacht ${c.nacht}.</div>
  <h2>Open meldingen (${(c.meldingen || []).length})</h2>
  <div class="blok klein">${(c.meldingen || []).length ? c.meldingen.map((m) => `<div style="margin:2px 0"><b>${esc(m.t)}</b> ${esc(m.m).replace(/\*\*/g, "")}</div>`).join("") : "Geen."}</div>
</div>
<div>
  <h2>Jouw acties${bijgewerkt ? ` · bijgewerkt ${esc(bijgewerkt)}` : ""}</h2>
  <div class="blok">${lijst("acties").length ? `<ul>${lijst("acties").map((x) => `<li>${vet(x)}</li>`).join("")}</ul>` : "Geen notities."}</div>
  <h2>Agenda</h2>
  <div class="blok">${lijst("agenda").length ? `<ul>${lijst("agenda").map((x) => `<li>${vet(x)}</li>`).join("")}</ul>` : "Geen notities."}</div>
</div>
</div>

<div class="klein" style="margin-top:10px;border-top:1px solid var(--lijn);padding-top:5px"><b>Hoe geteld:</b> apparaten uit events_actief, kinderen en vragen uit events_mens, Noord-ster volgens docs/sql/noordster.sql. <b>Niet in dit rapport:</b> mail en antwoorden van partners, duiding, ideeën, bezoek per code, social. Acties en agenda komen uit een notitiebestand en zijn zo oud als de datum erbij. Voor de rest: vraag Claude om "mailcheck".</div>
</body></html>`;

// ── PDF ───────────────────────────────────────────────────────────────────
mkdirSync(UIT, { recursive: true });
const naam = `Leerkwartier-Dagrapport-kort-${datum}`;
const werk = path.join(tmpdir(), "lk-dagrapport-kort");
rmSync(werk, { recursive: true, force: true }); mkdirSync(werk, { recursive: true });
const htmlPad = path.join(werk, naam + ".html"), pdfTmp = path.join(werk, naam + ".pdf");
writeFileSync(htmlPad, html, "utf8");
const browser = ["C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find(existsSync);
if (!browser) { console.error("Geen Edge of Chrome gevonden voor de PDF"); process.exit(1); }
spawnSync(browser, ["--headless", "--disable-gpu", "--no-pdf-header-footer", `--user-data-dir=${path.join(werk, "profiel")}`, `--print-to-pdf=${pdfTmp}`, "file:///" + htmlPad.replace(/\\/g, "/")], { timeout: 60000 });
if (!existsSync(pdfTmp)) { console.error("PDF maken mislukt"); process.exit(1); }
let pdfPad = path.join(UIT, naam + ".pdf");
try { copyFileSync(pdfTmp, pdfPad); } catch { pdfPad = path.join(UIT, `${naam}-${tijd.replace(":", "")}.pdf`); copyFileSync(pdfTmp, pdfPad); } // oude staat nog open
copyFileSync(htmlPad, path.join(UIT, naam + ".html"));

// ── korte tekst (ook voor Claude: dit is alles wat hij hoeft te lezen) ────
const tekst = [
  `Dagrapport kort ${datum} ${tijd}`,
  `Betalend ${betaald}/10 · prijspagina 7d ${t.prijspagina_open || 0} (laatste ${c.prijs_laatste || "-"}) · proefweken ${c.proefweken}`,
  `Noord-ster ${c.ns7} (was ${c.ns7_was}) · 28d ${c.ns28} · actief 7d ${c.act7} (was ${c.act7_was})`,
  `7 hele dagen: kinderen ${c.kind7} (${c.kind7_was}) · vragen ${vragen7} (${vragen7was}) · kwartieren ${kw7} (${kw7was})`,
  `Gisteren: ${actiefGisteren} app / ${gisteren.kinderen} kinderen / ${gisteren.vragen} vragen / ${gisteren.kw} kw · vandaag: ${actiefVandaag} / ${nu.kinderen} / ${nu.vragen} / ${nu.kw}`,
  `Accounts ${c.accounts} (+${c.accounts_nieuw}) · wachtlijst ${c.wachtlijst} · claims ${c.claims} · meldingen ${(c.meldingen || []).length} · app_fout ${t.app_fout || 0} · nacht ${c.nacht}`,
  ...let_op.map((x) => "LET OP: " + x),
  `PDF: ${pdfPad}`,
].join("\n");
console.log(tekst);

if (args.has("--mail")) {
  const m = { ...leesEnv(path.join(homedir(), ".claude", "resend-lokaal.env")) };
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${m.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: m.EMAIL_FROM, to: ["mark-smulders@hotmail.com"], subject: `Leerkwartier dagrapport kort ${datum}`, text: tekst, attachments: [{ filename: naam + ".pdf", content: readFileSync(pdfPad).toString("base64") }] }),
  });
  console.log("mail:", r.status);
}
if (!args.has("--stil")) spawn("cmd", ["/c", "start", "", pdfPad], { detached: true, stdio: "ignore" }).unref();
