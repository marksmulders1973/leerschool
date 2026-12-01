// 13 nov 2026 — twee partnermails voor een bericht in januari (Mark: "stuur maar" op beide teksten).
//   node scripts/outreach/stuur-partners-januari-20261113.mjs esther            → nu versturen
//   node scripts/outreach/stuur-partners-januari-20261113.mjs marion <ISO-tijd>  → ingepland
// Blinde kopie naar hallo@ = bewijs van aankomst in de eigen inbox.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const env = readFileSync(join(homedir(), ".claude", "resend-lokaal.env"), "utf8");
const KEY = env.match(/RESEND_API_KEY=(\S+)/)?.[1];
if (!KEY) throw new Error("geen RESEND_API_KEY");
const FROM = "Mark Smulders — Leerkwartier <hallo@leerkwartier.app>";

const MAILS = {
  marion: {
    to: ["m.reuvers@kinderhulp.nl"],
    subject: "Doorstroomtoets in januari: een ander bericht voor de intermediairs?",
    text: `Beste Marion,

In september plaatsten jullie Leerkwartier in de nieuwsbrief voor intermediairs. Dat heeft meer gedaan dan ik had durven hopen: ruim honderd gezinnen hebben de code gebruikt, en er komen nog elke week gezinnen bij. Dank daarvoor.

Je schreef toen dat jullie niet twee keer over hetzelfde plaatsen. Dat begrijp ik. Daarom een ander onderwerp, voor de januari-editie.

Van 25 januari tot en met 12 februari maken alle kinderen in groep 8 de Doorstroomtoets. Veel ouders weten niet waar hun kind staat en wat ze thuis nog kunnen doen. Daarvoor is er de Kwartiercheck: een ouder beantwoordt in een paar minuten een aantal vragen en ziet daarna per vak waar het kind staat en wat het kan oefenen. Gratis, zonder account.

https://leerkwartier.app/kwartiercheck.html

Zou een kort bericht hierover in de januari-nieuwsbrief passen? Ik lever de tekst en een beeld aan, in de lengte die jullie willen.

Twee kleinere vragen, alleen als het uitkomt:
1. Mag hetzelfde bericht ook kort op kinderhulp.nl zelf staan? De nieuwsbrief is voor zoekmachines niet te vinden, de site wel.
2. Ken je iemand bij Sam& aan wie je mij zou willen voorstellen?

Met vriendelijke groet,
Mark Smulders
Leerkwartier
hallo@leerkwartier.app`,
  },
  esther: {
    to: ["esther.versluis@denhaag.nl"],
    cc: ["ooievaarspas.szw@denhaag.nl"],
    subject: "Dank voor het bericht, en een vraag voor januari",
    text: `Beste Esther,

Het bericht op Facebook van 5 november heeft gewerkt. In de eerste dagen zijn enkele tientallen Haagse gezinnen begonnen, en een deel van de kinderen oefent nu geregeld. Wil je de collega's die het plaatsten namens mij bedanken?

Een vraag voor januari. Van 25 januari tot en met 12 februari is de Doorstroomtoets voor groep 8. Dat is het moment waarop ouders zoeken naar iets om thuis te oefenen. Zou er begin januari nog een kort bericht op Facebook en Instagram kunnen komen, gericht op gezinnen met een kind in groep 7 of 8? Ik lever tekst en beeld aan, zoals de vorige keer.

Begin december stuur ik je de nieuwe code voor het jaar daarna, zodat die in het bericht kan staan.

Met vriendelijke groet,
Mark Smulders
Leerkwartier
hallo@leerkwartier.app`,
  },
};

const wie = process.argv[2];
const wanneer = process.argv[3];
const m = MAILS[wie];
if (!m) throw new Error("gebruik: esther | marion [ISO-tijd]");

const body = { from: FROM, reply_to: "hallo@leerkwartier.app", bcc: ["hallo@leerkwartier.app"], ...m };
if (wanneer) body.scheduled_at = wanneer;

const r = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
console.log(wie, wanneer || "nu", r.status, await r.text());
