# ⚖️ Vastgelegde afspraken — Ooievaarspas Den Haag × Leerkwartier

> **DIT DOCUMENT IS DE BRON VAN WAARHEID VOOR DE OOIEVAARSPAS-AFSPRAKEN.**
> Niets hierin wijzigen zonder een **nieuwe schriftelijke afspraak met bureau
> Ooievaarspas**. Wijzigingen zijn zichtbaar in de git-historie van dit bestand.
> Laatst vastgelegd: **3 augustus 2026.**

## De harde toezegging (getekend)

Leerkwartier heeft op **26 juli 2026** het *"Aanvraagformulier vriend van de
Ooievaarspas"* digitaal ondertekend via ValidSign (status "Gereed").

- **Wat:** het **Familie-abonnement** van Leerkwartier is **blijvend gratis** voor
  houders van een geldige Ooievaarspas — **zonder einddatum** en **zonder
  plekken-/aantallimiet**.
- **Buiten de afspraak:** de **Pro-laag** voor leerkrachten (teacher_pro) en het
  losse **Kwartier-tegoed** (extra AI-bijles) vallen er nadrukkelijk buiten.
- **Bewijs (onwrikbaar):** getekende PDF's in
  `Desktop\Ooievaarspas-aanvraag-getekend\` (juridisch bindend, niet te wijzigen).

## De aanvullende afspraken — beantwoord aan Esther Versluis, 3 aug 2026

Verstuurd per e-mail (Gmail SENT, message-id **19fc824faa1f9635**, thread
**19fc7e1f67bc3765**, cc ooievaarspas.szw@denhaag.nl). Dit zijn de toegezegde
antwoorden op de 8 vragen van accountmanager Esther Versluis:

1. **Kwartier-tegoed (losse AI-bijles):** NIET gratis onder de regeling — alleen
   het Familie-abonnement is gratis. De gratis versie bevat wel een vaste gratis
   basisportie AI-bijles.
2. **Betaling niet-pashouders:** pas vanaf de betaald-lancering (~begin 2027);
   tot dan is alles voor iedereen gratis.
3. **Inhoud Familie-abonnement:** ouder-inzicht (voortgang per vak), weekrapport
   per mail, hele toets oefenen met de klok (examen-simulatie), Kwartierplan.
   Per gezín, niet per kind.
4. **Ouder-inzicht:** valt onder Familie → voor pashouders gratis.
5. **Basisversie:** blijft gratis voor iedereen (alle leerpaden, uitleg op 3
   niveaus, gratis oefentoets, echte examenvragen met uitleg, printbare
   oefenbladen). Met alléén de gratis versie kan een kind zich volledig
   voorbereiden op de Doorstroomtoets.
6. **Maximum aantal gratis Familie voor pashouders:** GEEN maximum, geen limiet.
7. **Aanmelden + verificatie:** via een partner-code die de pashouder op de site
   invoert (zonder account/betaalgegevens); de gemeente verspreidt de code via
   een eigen kanaal, zodat alleen pashouders 'm hebben.
8. **Andere gemeenten:** het gratis aanbod geldt voor **iedere geldige
   Ooievaarspas**, óók houders uit **Leidschendam-Voorburg en Rijswijk**.

## Voorwaarde van bureau Ooievaarspas (Esther, 3 aug 2026)

De vriendschap gaat **pas in op het moment dat het Familie-abonnement niet langer
voor iedereen gratis is** (= bij de betaald-lancering, ~begin 2027). Pas vanaf
dat moment vermeldt de Ooievaarspas de samenwerking op haar kanalen. Communicatie
over de samenwerking gebeurt in overleg met bureau Ooievaarspas.

## Hoe dit in de app is verankerd (niet zomaar wijzigen)

- `src/features/referral/partnerCode.js` → `partnerFamilieTot()` geeft voor
  codes met prefix **`OOIEVAAR`** de waarde `null` = blijvend gratis Familie.
- `src/subscription/useSubscription.js` → `partnerGrant()` honoreert dit zodra de
  paywall aangaat.
- DB: `partner_codes.max_uses` voor `OOIEVAAR2027` staat op **1.000.000** (belofte
  kent geen limiet).
- **Regel:** deze logica NIET inkorten, van einddatum voorzien of limiteren zonder
  een nieuwe schriftelijke afspraak met bureau Ooievaarspas. Zie ook memory
  `project-studiebol-ooievaarspas`.


## 🔎 Geverifieerd 20 sep 2026 — wat er feitelijk is toegezegd

Uitgelezen uit de **getekende** stukken in `Desktop\Leerkwartier-dossiers\Ooievaarspas\getekend\`
(Mark vroeg zich af of er €39,95 p/mnd was genoemd — dat is niet zo):

| Veld in het aanvraagformulier (26-07-2026) | Ingevulde waarde |
|---|---|
| Activiteit | **Familie-abonnement leer-app** |
| Prijs | **€ 39/jaar** |
| Ooievaarspas-prijs / uw aanbod | **Gratis** |

✅ De genoemde normale prijs (€39/jaar) is exact `familie_yearly` uit `src/subscription/config.js`.
Er is **geen maandprijs** toegezegd en **geen prijsgarantie**.

**Twee clausules uit de overeenkomst (26-08-2026) die ertoe doen:**
1. *"De Vriend van de Ooievaarspas informeert de Ooievaarspas tijdig over relevante wijzigingen
   in exploitatie, tenaamstelling, **aanbod** en contactgegevens."* → een prijswijziging mag,
   maar moet **gemeld** worden aan Esther. Informatieplicht, geen toestemmingsplicht.
2. *"De kwaliteit en/of de hoeveelheid van de aangeboden producten moeten minimaal gelijk
   zijn..."* → wat een pashouder krijgt moet **minimaal gelijk** zijn aan het reguliere aanbod.

### 🔴 Gevolg voor de Charley-bundel (bouwen week van 22 sep)

Een Ooievaarspas-kind krijgt `parent_pro` — **Familie-niveau, niet gratis-niveau**
(`useSubscription.js`: `OOIEVAAR`-codes → `familie_tot = null` = blijvend). Twee dingen volgen:

- In `VERDIENMODEL-EN-KOSTEN.md` §3 zijn de Ooievaarspas-gezinnen als *gratis* gebruikers
  gerekend. Dat is te laag: zij vallen in de Familie-bundel.
- Een bundel die betalende Familie méér geeft dan een pashouder botst met clausule 2.

➡️ **Regel vóór het bouwen: de dagbundel is gelijk voor iedereen met Familie-niveau**
(betalend én pashouder); het verschil zit alleen tussen *gratis* en *Familie*. Die ene
bundelhoogte bepaalt daarmee direct de Ooievaarspas-exposure — kies hem bewust.

## 🏅 Logo-toestemming — 5 oktober 2026

- **Gevraagd (Mark, 5 okt 14:14, thread 19fc7e1f67bc3765):** mag het Ooievaarspas-logo op het
  welkomstscherm dat pashouders zien na code OOIEVAAR2027 / de QR-code? (PDF van het scherm mee.)
- **Antwoord (Esther Versluis, 5 okt 14:43, bericht 1a10c16e13bc18a5):** *"Je mag bijgaand logo
  plaatsen."* Bijlage = het officiële gele OP-icoon (image001.png, 128×128).
- **Verwerkt:** bestand opgeslagen als `public/drukwerk/logo-ooievaarspas-esther.png`; het ere-scherm
  (`src/components/CodeBalk.jsx`, `OP_LOGO`) toont sinds **v917** dit bestand in plaats van onze eigen
  uitgeknipte ooievaar. **Alleen dít bestand gebruiken** voor de Ooievaarspas; geen eigen bewerking.
- **Plaatsing op hun kanalen:** Esther levert de tekst aan bij de website-/socials-collega's met het
  verzoek te plaatsen **vanaf 1 november 2026** (mail 5 okt 08:40).

## 🔁 Besluit Mark 5 nov 2026 — jaarcode in plaats van "blijvend"

De gemeente plaatste de post op do 5 nov ~10:00 op Facebook mét de kale link `?partner=OOIEVAAR2027`.
Daarmee is de code openbaar (ook voor niet-pashouders) en stond in de app "blijvend gratis" voor
iedereen die hem zag. Mark: *"we kunnen het ook nu delen en als het uit de hand loopt elk jaar een
nieuwe code aanmaken voor de gemeente Den Haag"* → **jaarcode-model**:
- `partner_codes.familie_tot` voor OOIEVAAR2027 = **2027-12-31** (was null); de RPC `mijn_partner_recht`
  leidt `blijvend` af uit `familie_tot is null`, dus geen migratie nodig.
- App v1053 "108": `partnerFamilieTot()` geeft voor OOIEVAAR* niet meer `null` (fallback 2027-12-31);
  erescherm zegt "gratis tot en met 31 december 2027. Elk jaar krijgt de Ooievaarspas een nieuwe code voor het jaar erna."
- **December 2026 (Mark/Claude):** Esther vragen de link/code te vervangen door OOIEVAAR2028 (zelfde
  afspraak, nieuw jaar). Pashouders die in 2027 claimden, claimen in 2028 opnieuw met de nieuwe code.
- Afspraak met de gemeente blijft heel: pashouders krijgen Familie gratis zolang de vriendschap loopt;
  de code wisselt alleen per jaar. Eventuele uitleg aan Esther = informatieplicht, geen toestemming nodig.
- ✅ **26 dec 2026 (v1107):** `leerkwartier.app/ooievaarspas` stuurt door naar OOIEVAAR2028 (geldig t/m
  31-12-2028, live gecontroleerd). OOIEVAAR2027 blijft werken t/m 31-12-2027. Poster en bericht-beeld met de
  nieuwe code staan in `Desktop\dagrapport\januari-oproep\per-organisatie`. Mail aan Esther = concept, nog niet verstuurd.
