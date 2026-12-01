// 30 nov 2026 — gezamenlijke januari-oproep aan alle organisaties die meewerkten (Mark: iedereen tegelijk
// vragen of dinsdag 5 januari lukt, of anders een moment in de week erna; poster met eigen code als bijlage).
//   node scripts/outreach/stuur-januari-oproep-20261130.mjs            → proefdraai: toont wat er zou gaan, verstuurt niets
//   node scripts/outreach/stuur-januari-oproep-20261130.mjs --echt     → versturen (pas na Marks "stuur maar" op deze tekst)
//   ... --echt --alleen=HEUSDEN2027,ALMELO2027                         → alleen deze codes
// Blinde kopie naar hallo@ = bewijs van aankomst. Verzendlog: docs/outreach/JANUARI-OPROEP-ZEND-20261130.md
import { readFileSync, existsSync, appendFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ECHT = process.argv.includes("--echt");
const alleen = (process.argv.find((a) => a.startsWith("--alleen=")) || "").slice(9).split(",").filter(Boolean);
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const BEELD = join(homedir(), "Desktop", "dagrapport", "januari-oproep", "per-organisatie");
const FROM = "Mark Smulders — Leerkwartier <hallo@leerkwartier.app>";
const ONDERWERP = "Samen één oproep voor de Doorstroomtoets: lukt dinsdag 5 januari?";

// soort A = deelde aantoonbaar dit schooljaar · B = zei ja of kreeg een code, nog weinig of niets gemeten
const LIJST = [
  { code: "KINDERHULP2027", soort: "A", aanhef: "Beste Marion", to: ["m.reuvers@kinderhulp.nl"] },
  { code: "APELDOORN2027", soort: "A", aanhef: "Beste Edith", to: ["info@leergeldapeldoornvoorst.nl"] },
  { code: "ENSCHEDE2027", soort: "A", aanhef: "Beste Hinke", to: ["hvanderwerf@leergeldenschede.nl"] },
  { code: "ENSCHEDE2027", soort: "A", aanhef: "Beste mensen van Voedselbank Enschede-Haaksbergen", to: ["info@voedselbankenschedehaaksbergen.nl"] },
  { code: "HAARLEMMERMEER2027", soort: "A", aanhef: "Beste Inez", to: ["manager@meerleergeld.nl"] },
  { code: "BUURTGEZINNEN2027", soort: "A", aanhef: "Beste Wendy", to: ["wendy@buurtgezinnen.nl"], cc: ["froukje@buurtgezinnen.nl"] },
  { code: "DEMEERN2027", soort: "A", aanhef: "Beste mensen van Speelgoedbank De Meern", to: ["info@speelgoedbankdemeern.nl"] },
  { code: "ALKMAAR2027", soort: "A", aanhef: "Beste Teresa", to: ["secretaris@voedselbankalkmaar.nl"] },
  { code: "DONGEN2027", soort: "A", aanhef: "Beste Monique", to: ["info@voedselbankdongen.nl"] },
  { code: "VBROTTERDAM2027", soort: "A", aanhef: "Beste Amber", to: ["MarCom@voedselbank.nl"] },
  { code: "ZAANSTREEK2027", soort: "B", aanhef: "Beste Clementien", to: ["secretaris@voedselbankzaanstreek.nl"] },
  { code: "ALMELO2027", soort: "B", aanhef: "Beste Rita", to: ["info@voedselbankalmelo.nl"] },
  { code: "HEUSDEN2027", soort: "B", aanhef: "Beste Jelle", to: ["info@leergeldheusden.nl"] },
  { code: "HOOGELAND2027", soort: "B", aanhef: "Beste Detty", to: ["coordinator@leergeldhoogeland.nl"] },
  { code: "QUIETMAASTRICHT2027", soort: "B", aanhef: "Beste Leon", to: ["leon.arnts@quiet.nl"] },
  { code: "THEEK52027", soort: "B", aanhef: "Beste Margo", to: ["educatie@theek5.nl"] },
  { code: "LEUDAL2027", soort: "B", aanhef: "Beste mensen van Leergeld Leudal", to: ["leergeldleudal@gmail.com"] },
  { code: "ICHTHUS2027", soort: "B", aanhef: "Beste mensen van VPCBO Ichthus", to: ["maputters@ichthushuizen.nl"] },
  { code: "SMALLINGERLAND2027", soort: "B", aanhef: "Beste Ruud", to: ["rschaake@voedselbanksmallingerland.nl"] },
  { code: "PURMEREND2027", soort: "B", aanhef: "Beste Hans", to: ["administratie@voedselbankpurmerend.nl"] },
  { code: "SPEELGOEDBEURS2027", soort: "B", aanhef: "Beste mensen van de Speelgoedbeurs Den Haag", to: ["speelgoedbeursdenhaag@gmail.com"] },
  { code: "BREDA2027", soort: "B", aanhef: "Beste mensen van Voedselbank Breda", to: ["aanmelding@voedselbankbreda.nl"] },
  { code: "ALGEMEEN", soort: "B", aanhef: "Beste Theo", to: ["theo.grootjen@voedselbanklelystad.nl"] },
];

const OPENING = {
  A: "Dit schooljaar hebt u Leerkwartier onder de aandacht gebracht bij gezinnen. Dank u wel. Ik wil u laten zien wat dat samen heeft opgeleverd.",
  B: "U gaf eerder aan dat u Leerkwartier met gezinnen wilde delen. Dank u wel. Ik wil u laten zien wat er dit schooljaar samen is bereikt.",
};

function tekst({ aanhef, soort, code }) {
  const metCode = code !== "ALGEMEEN";
  return `${aanhef},

${OPENING[soort]}

Sinds de zomervakantie hebben ongeveer 880 kinderen geoefend. Samen maakten zij bijna 36.000 vragen. 266 gezinnen kregen via een van de tien organisaties die het deelden ook de extra's voor thuis gratis.

Van 25 januari tot en met 12 februari maken alle kinderen in groep 8 de Doorstroomtoets. Daarom wil ik graag één laatste oproep doen voor dit schooljaar, met alle organisaties op hetzelfde moment. Ik vraag het u allemaal tegelijk:

Lukt het u om op dinsdag 5 januari een bericht te plaatsen? En als dat niet lukt: is er een moment in de week daarna, van 11 tot en met 15 januari?

Met de antwoorden kies ik de dag waarop de meeste organisaties kunnen. Die dag laat ik u vóór de kerstvakantie weten.

In de bijlage zit een poster en een beeld voor Facebook of Instagram${metCode ? ", met uw eigen code erop" : ""}. U kunt ze gebruiken in een nieuwsbrief, op sociale media of op het prikbord. Een korte tekst om erbij te zetten staat onderaan deze mail.

Eén regel terug is genoeg: "5 januari is goed", een andere dag, of "wij doen niet mee". Alle drie zijn prima.

Met vriendelijke groet,

Mark Smulders
Leerkwartier — Een kwartier per dag leren, een leven lang slimmer.
leerkwartier.app · hallo@leerkwartier.app · KvK 42176244

Tekst om erbij te zetten:
Over drie weken is de Doorstroomtoets. Met Leerkwartier oefent uw kind gratis een kwartier per dag: rekenen, taal en lezen. Geen account nodig, geen reclame. Scan de code of ga naar leerkwartier.app.`;
}

let KEY = null;
if (ECHT) {
  const env = readFileSync(join(homedir(), ".claude", "resend-lokaal.env"), "utf8");
  KEY = env.match(/RESEND_API_KEY=(\S+)/)?.[1];
  if (!KEY) throw new Error("geen RESEND_API_KEY");
}
const log = join(root, "docs", "outreach", "JANUARI-OPROEP-ZEND-20261130.md");
const doel = LIJST.filter((r) => !alleen.length || alleen.includes(r.code));
console.log(ECHT ? `VERSTUREN: ${doel.length} mails` : `PROEFDRAAI: ${doel.length} mails, er wordt niets verstuurd`);

for (const r of doel) {
  const poster = join(BEELD, `Leerkwartier-poster-januari-${r.code}.png`);
  const beeld = join(BEELD, `Leerkwartier-bericht-januari-${r.code}.png`);
  if (!existsSync(poster) || !existsSync(beeld)) { console.log("⛔ bijlage ontbreekt:", r.code); continue; }
  if (!ECHT) { console.log(`· ${r.soort} ${r.code.padEnd(20)} → ${r.to.join(", ")}${r.cc ? " (cc " + r.cc.join(", ") + ")" : ""} · ${r.aanhef}`); continue; }
  const body = {
    from: FROM, reply_to: "hallo@leerkwartier.app", bcc: ["hallo@leerkwartier.app"], to: r.to, ...(r.cc ? { cc: r.cc } : {}),
    subject: ONDERWERP, text: tekst(r),
    attachments: [
      { filename: "Leerkwartier-poster-januari.png", content: readFileSync(poster).toString("base64") },
      { filename: "Leerkwartier-bericht-januari.png", content: readFileSync(beeld).toString("base64") },
    ],
  };
  const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const uit = await res.text();
  const regel = `${res.status === 200 ? "OK " : "FOUT"} ${new Date().toISOString()} ${r.code} ${r.to.join(",")} ${res.status} ${uit.slice(0, 80)}`;
  console.log(regel);
  try { appendFileSync(log, "- " + regel + "\n"); } catch { /* log is een extraatje */ }
  await new Promise((ok) => setTimeout(ok, 1200));
}
if (!ECHT) console.log("\n--- voorbeeldtekst (soort A) ---\n" + tekst(LIJST[2]));
