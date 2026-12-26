// 🔎 Snelkoppelingen in de zoekbalk (Mark 9 sep 2026: "in de zoekbalk tik ik
// dictee en vind niets … dat geldt vast voor meer losse onderwerpen, maak
// alles vindbaar"). De zoekbalk doorzocht alleen leerpaden; losse pagina's
// (dictee, park, game, toetsen, printbladen, ouder/leerkracht…) waren
// onvindbaar. Deze lijst maakt ze vindbaar op gewone kinder- en ouderwoorden.
// Alleen openbare pagina's — geheime previews (familie, diploma…) staan er
// bewust niet in.

export const SNELKOPPELINGEN = [
  // 10 dec 2026: Scan je huiswerk en "typ wat je wilt leren" stonden nog niet in de zoekbalk.
  { id: "scan-huiswerk", emoji: "📷", label: "Scan je huiswerk of typ wat je wilt leren", uitleg: "Foto van een blad van school, of typ zelf een onderwerp: je krijgt de les erbij.", pad: "/scan-huiswerk",
    woorden: ["scan", "scannen", "scan je huiswerk", "foto", "foto maken", "huiswerk", "blad van school", "werkblad scannen", "eigen les", "les maken", "maak een les", "leer wat je wilt", "wat wil je leren", "onderwerp", "spreekbeurt", "werkstuk"] },
  { id: "dictee", emoji: "✍️", label: "Dictee met Charley", uitleg: "Charley zegt een zin, jij schrijft het woord. Spelling oefenen met je oren.", pad: "/dictee",
    woorden: ["dictee", "dictees", "dictée", "diktee", "dikte", "charley", "luisteren en schrijven", "woorden schrijven", "spellingdictee", "woordjes"] },
  { id: "werkwoorden", emoji: "🔤", label: "Werkwoordspellingtest", uitleg: "Zoals op school: zin met een gat, jij typt de goede werkwoordsvorm (t.t., v.t., voltooid deelwoord).", pad: "/werkwoorden",
    woorden: ["werkwoorden", "werkwoordspelling", "werkwoordspellingtest", "werkwoordentest", "d of t", "dt", "kofschip", "voltooid deelwoord", "verleden tijd", "tegenwoordige tijd", "vervoegen", "stam"] },
  { id: "dictees-print", emoji: "🖨️", label: "Dictees om te printen", uitleg: "Voorleesblad voor thuis + invulblad voor het kind, per spellingregel. Hoort bij het Familie-pakket.", pad: "/dictees",
    woorden: ["dictee printen", "dictees", "voorleesblad", "dictee thuis", "printdictee"] },
  // 3 okt 2026: "groep 3/groep 4/beginners" eruit (mengde gewone groep-3-zoekers met nieuwkomers); NT2-woorden erbij.
  { id: "nieuwkomers", emoji: "🌍", label: "Startpunt voor nieuwkomers", uitleg: "Voor kinderen die nog Nederlands leren: eerste woorden, klaszinnen, rekenen en lezen, met voorlezen en steun in zes talen.", pad: "/nieuwkomers",
    woorden: ["welkomnieuwkomer", "nieuwkomer", "nieuwkomers", "nieuw in nederland", "new", "learn dutch", "dutch", "english", "startpunt", "nt2", "nederlands leren", "taalklas", "schakelklas", "anderstalig", "anderstalige", "isk", "okan", "vluchteling", "oekraïens", "oekraiens", "arabisch", "turks", "roemeens", "bulgaars", "eerste woorden"] },
  { id: "spelletje", emoji: "🎮", label: "Spelletje", uitleg: "Kies: het Park, Wie is de bedrieger? of Wie steelt de koekjes?", pad: "/spelletje",
    woorden: ["spelletje", "spelletjes", "game"] },
  { id: "bedrieger", emoji: "🕵️", label: "Wie is de bedrieger?", uitleg: "Woordspel voor 3 tot 12 spelers op één telefoon: iedereen krijgt hetzelfde woord, behalve de bedrieger.", pad: "/spelletje/bedrieger",
    woorden: ["bedrieger", "wie is de bedrieger", "imposter", "impostor", "wie is de imposter", "woordspel", "gezelschapsspel", "among us", "verrader"] },
  { id: "koekjes", emoji: "🍪", label: "Wie steelt de koekjes?", uitleg: "Logische puzzel: zet iedereen op de juiste plek en ontmasker de dief. Drie niveaus.", pad: "/koekjes.html",
    woorden: ["koekjes", "koekje", "koekjesdief", "wie steelt de koekjes", "dief", "detective", "logische puzzel", "puzzel", "puzzels", "sudoku", "breinbreker", "denkspel"] },
  { id: "park", emoji: "🐾", label: "Mijn Park", uitleg: "Je eigen 3D-park: bouwen, dieren, leren bij elke plek.", pad: "/dierentuin",
    woorden: ["park", "mijn park", "dierentuin", "zoo", "bouwen", "dieren", "spel", "spelen", "munten", "zeppelin", "vulkaan", "auto", "kabelbaan"] },
  { id: "samen", emoji: "🏫", label: "Samen bouwen met een parkcode", uitleg: "Eén code, iedereen in hetzelfde park. Ook met de hele klas.", pad: "/dierentuin",
    woorden: ["samen", "samen bouwen", "parkcode", "vrienden", "klas park", "samen spelen", "multiplayer", "code park"] },
  { id: "klas", emoji: "🏫", label: "Voor de klas", uitleg: "Zet leerkwartier.app/klas op het bord: meteen 5 vragen op groepsniveau, zonder inloggen. Leerkracht maakt daarna een klascode.", pad: "/klas",
    woorden: ["klas", "voor de klas", "digibord", "bord", "schoolbord", "juf", "meester", "klassikaal", "les", "klascode"] },
  { id: "weektaak", emoji: "📅", label: "Weektaak voor je groep", uitleg: "Elke maandag drie nieuwe taken (rekenen, taal, lezen) op één vast adres. Juf of meester deelt het één keer met de klas.", pad: "/weektaak",
    woorden: ["weektaak", "weektaken", "huiswerk", "taken", "weekplanning", "weekplan", "thuis oefenen", "opdracht", "klas thuis", "juf"] },
  { id: "digibord-klassikaal", emoji: "🙋", label: "Klassikaal op het digibord (handen tellen)", uitleg: "Kies een kant-en-klaar setje (of je eigen toets), zet het op het digibord en tel per antwoord de A-B-C-D-kaartjes: je ziet meteen hoeveel procent van de klas het goed had.", pad: "/klassikaal",
    woorden: ["handen", "handen opsteken", "abcd", "a b c d", "kaartjes", "stemkaarten", "klassikaal", "digibord toets", "procent goed", "hele klas"] },
  { id: "klassenregels", emoji: "🖼️", label: "Klassenregels met plaatjes (printen)", uitleg: "kaartjes voor de taalklas: stil zijn, zelf werken, samen werken", pad: "/klassenregels.html",
    woorden: ["klassenregels", "regels", "pictogrammen", "picto", "plaatjes", "poster", "taalklas", "afspraken"] },
  // 14 okt 2026: nieuwe doelgroep — Nederlandse kinderen in het buitenland (NTC/expat).
  { id: "buitenland", emoji: "🌍", label: "Nederlands bijhouden in het buitenland", uitleg: "Voor gezinnen buiten Nederland en België: rekenen en taal op Nederlands niveau, naast de NTC-les.", pad: "/buitenland.html",
    woorden: ["buitenland", "expat", "expats", "ntc", "nob", "emigratie", "emigreren", "wonen in het buitenland", "terugkeer", "nederlandse school buitenland", "internationale school"] },
  { id: "nieuwkomers-handleiding", emoji: "🌍", label: "Handleiding nieuwkomers (taalklas)", uitleg: "klassikaal en zelf oefenen, opbouw en planning voor drie weken", pad: "/nieuwkomers-handleiding.html",
    woorden: ["handleiding", "taalklas", "nt2", "nieuwkomers", "lesplan", "isk", "nieuwkomersklas", "anderstalig"] },
  { id: "voor-leerkrachten", emoji: "🏫", label: "Voor leerkrachten (gratis voor scholen)", uitleg: "wat je gratis krijgt, hoe je begint en veelgestelde vragen", pad: "/voor-leerkrachten.html",
    woorden: ["leerkracht", "leerkrachten", "juf", "meester", "school", "scholen", "gratis voor scholen", "docent", "klas", "verwerkersovereenkomst"] },
  { id: "contact", emoji: "✉️", label: "Contact", uitleg: "mail de maker: hallo@leerkwartier.app", pad: "/contact.html",
    woorden: ["contact", "mail", "e-mail", "vraag", "hulp", "kvk", "klacht", "geld terug", "bereiken"] },
  { id: "schooladvies", emoji: "🎓", label: "Voorlopig schooladvies", uitleg: "kijkmoment groep 7, tl/havo/vwo, data en wat je kunt doen", pad: "/voorlopig-schooladvies.html",
    woorden: ["schooladvies", "advies", "voorlopig advies", "kijkmoment", "tl", "havo", "vwo", "mavo", "niveau groep 7", "brugklas advies"] },
  { id: "doorstroomtoets", emoji: "🎯", label: "Doorstroomtoets oefentoets", uitleg: "Oefentoets in de stijl van de Doorstroomtoets, met uitleg bij elke fout.", pad: "/doorstroomtoets-oefentoets",
    woorden: ["doorstroomtoets", "cito", "citotoets", "eindtoets", "oefentoets", "toets", "groep 8", "iep", "route 8", "schooladvies"] },
  { id: "examens", emoji: "🎓", label: "Echte examens", uitleg: "Authentieke VMBO-examens: oefenen met uitleg of inzien als PDF.", pad: "/examens",
    woorden: ["examen", "examens", "eindexamen", "vmbo", "havo", "vwo", "examenbundel", "pdf", "oude examens"] },
  { id: "vandaag", emoji: "📅", label: "Vraag van de dag", uitleg: "Elke dag één vraag, in een minuut klaar.", pad: "/vandaag",
    woorden: ["vandaag", "vraag van de dag", "dagvraag", "dagelijkse vraag"] },
  { id: "kwartiercheck", emoji: "🧭", label: "Kwartiercheck · waar sta ik nu?", uitleg: "In een kwartier zien waar je staat, per onderdeel — voor groep 3 t/m 8.", pad: "/kwartiercheck",
    woorden: ["kwartiercheck", "niveau", "waar sta ik", "niveautest", "check", "hoe goed ben ik"] },
  { id: "start", emoji: "🚀", label: "Start-kwartier", uitleg: "Nieuw hier? Begin met een kort kwartier op je eigen niveau.", pad: "/start",
    woorden: ["start", "beginnen", "nieuw", "eerste keer", "hoe begin ik", "starten"] },
  { id: "oefenpakket", emoji: "📦", label: "Oefenpakket (printbaar)", uitleg: "Werkbladen voor thuis, per groep.", pad: "/oefenpakket",
    woorden: ["oefenpakket", "werkblad", "werkbladen", "pakket", "huiswerk", "oefenbladen"] },
  { id: "printen", emoji: "🖨️", label: "Alles om te printen", uitleg: "Tafelbladen, redactiesommen, dictees, leesladder: alles op papier.", pad: "/printen",
    woorden: ["printen", "print", "papier", "printbaar", "uitprinten", "pdf printen"] },
  { id: "leesladder", emoji: "📖", label: "Leesladder", uitleg: "Begrijpend lezen dat klein begint en opbouwt tot toets-lengte.", pad: "/leesladder",
    woorden: ["leesladder", "lezen oefenen", "leesteksten", "begrijpend lezen printen", "leesniveau"] },
  { id: "begrijpend-lezen", emoji: "📚", label: "Begrijpend lezen", uitleg: "Teksten met vragen, op je eigen groep.", pad: "/begrijpend-lezen",
    woorden: ["begrijpend lezen", "tekst begrijpen", "leesvragen", "lezen"] },
  { id: "tafels", emoji: "✖️", label: "Tafels oefenen", uitleg: "Alle tafels, met trucs en tempo.", pad: "/tafels",
    woorden: ["tafels", "tafel", "keersommen", "vermenigvuldigen", "tafel van", "keer"] },
  // 26 dec 2026: melding "ik mis uitleg over verhoudingstabellen en breuken": die lessen waren er al.
  { id: "les-verhoudingen", emoji: "⚖️", label: "Verhoudingen en verhoudingstabellen (les)", uitleg: "Uitleg stap voor stap, met een plaatje en oefenvragen.", pad: "/leren/pad?id=verhoudingen-po",
    woorden: ["verhoudingstabel", "verhoudingstabellen", "verhouding", "verhoudingen", "uitleg verhoudingstabel"] },
  { id: "les-breuken", emoji: "🍕", label: "Breuken (les)", uitleg: "Uitleg stap voor stap, met een plaatje en oefenvragen.", pad: "/leren/pad?id=breuken-po",
    woorden: ["breuk", "breuken", "uitleg breuken", "teller", "noemer", "gelijknamig", "breuken oefenen"] },
  { id: "verhoudingstabellen", emoji: "📐", label: "Verhoudingstabellen (print, groep 8)", uitleg: "Werkblad met uitleg, voorbeeld, 8 sommen en antwoorden.", pad: "/verhoudingstabellen-oefenblad.html",
    woorden: ["verhoudingstabel", "verhoudingstabellen", "verhoudingen printen", "verhoudingen werkblad", "verhoudingstabel oefenen"] },
  { id: "tafelbladen", emoji: "🖨️", label: "Tafelbladen (print)", uitleg: "Werkbladen met tafels om te printen.", pad: "/tafelbladen",
    woorden: ["tafelbladen", "tafels printen", "tafelblad"] },
  { id: "redactiesommen", emoji: "🧮", label: "Verhaaltjessommen", uitleg: "Redactiesommen: het verhaal lezen en de som eruit halen.", pad: "/redactiesommen",
    woorden: ["redactiesommen", "verhaaltjessommen", "verhaalsommen", "redactiesom", "sommen met tekst"] },
  { id: "spelling", emoji: "✏️", label: "Spelling", uitleg: "Spellingregels oefenen per groep.", pad: "/spelling",
    woorden: ["spelling", "spellen", "spellingregels", "d of t", "werkwoorden", "werkwoordspelling"] },
  { id: "woordenschat", emoji: "🔤", label: "Woordenschat", uitleg: "Moeilijke woorden leren met betekenis en zin.", pad: "/woordenschat",
    woorden: ["woordenschat", "moeilijke woorden", "betekenis", "woorden leren", "synoniemen"] },
  { id: "brugklas", emoji: "🎒", label: "Brugklas-bundel", uitleg: "Oefenbundel voor klas 1 havo/vwo om te printen. Hoort bij het Familie-pakket.", pad: "/brugklas",
    woorden: ["brugklas", "klas 1", "middelbare school", "eerste klas", "voortgezet onderwijs"] },
  { id: "weekschema", emoji: "🗓️", label: "Weekschema voor op de koelkast", uitleg: "Een kwartier per dag, in een printbaar schema.", pad: "/weekschema",
    woorden: ["weekschema", "koelkast", "planning", "schema", "rooster", "weekplanning"] },
  { id: "mijn", emoji: "🏠", label: "Mijn pagina", uitleg: "Je eigen plek: poppetje, voortgang, dictee, park.", pad: "/mijn",
    woorden: ["mijn pagina", "profiel", "avatar", "poppetje", "mijn plek", "account", "naam"] },
  { id: "rapport", emoji: "📒", label: "Mijn rapport", uitleg: "Je cijfers per vak en de opmerking van de meester.", pad: "/rapport",
    woorden: ["rapport", "cijfer", "cijfers", "mijn rapport", "schoolrapport", "meester"] },
  { id: "meer", emoji: "•••", label: "Meer", uitleg: "Tafels, Charley, diploma's, je lijstje, dictee, printen, koppelen.", pad: "/meer",
    woorden: ["meer", "alles", "overzicht", "menu"] },
  { id: "voortgang", emoji: "📈", label: "Mijn voortgang", uitleg: "Wat je al kunt en waar je nog aan werkt.", pad: "/voortgang",
    woorden: ["voortgang", "resultaten", "score", "scores", "hoe ver ben ik", "wat kan ik al"] },
  { id: "kampioenen", emoji: "🏆", label: "Kampioenen", uitleg: "Wie oefende het meest deze week.", pad: "/kampioenen",
    woorden: ["kampioenen", "kampioen", "ranglijst", "scorebord", "wie is de beste", "top"] },
  { id: "herkansing", emoji: "🔁", label: "Herkansing", uitleg: "Je fouten van eerder nog een keer.", pad: "/herkansing",
    woorden: ["herkansing", "fouten", "opnieuw", "nog een keer", "foute vragen"] },
  { id: "leerlijn", emoji: "🧵", label: "Leerlijn", uitleg: "Alles op volgorde, van groep 3 tot examen.", pad: "/leerlijn",
    woorden: ["leerlijn", "volgorde", "curriculum", "overzicht", "wat moet ik leren"] },
  { id: "ouder", emoji: "👪", label: "Voor thuis (ouder of verzorger)", uitleg: "Meekijken, klaarzetten, weekrapport.", pad: "/ouder",
    woorden: ["ouder", "ouders", "verzorger", "thuis", "meekijken", "weekrapport", "klaarzetten", "papa", "mama", "opa", "oma"] },
  // 14 okt 2026: koppelen stap voor stap (ouder én kind), ?code= vult de code in.
  { id: "koppelen", emoji: "🔗", label: "Koppelen met thuis (stap voor stap)", uitleg: "Code van je ouder invullen, of als ouder zien hoe het werkt.", pad: "/koppelen",
    woorden: ["koppelen", "koppelcode", "koppeling", "code van thuis", "code thuis", "ouder koppelen", "kind koppelen", "meekijken", "koppel"] },
  { id: "leerkracht", emoji: "🧑‍🏫", label: "Voor de leerkracht", uitleg: "Werkblad, toets maken, klaarzetten, parkcode voor de klas.", pad: "/leerkracht",
    woorden: ["leerkracht", "juf", "meester", "school", "klas", "docent", "toets maken", "klassen", "leraar"] },
  { id: "tips", emoji: "💡", label: "Wensenbord", uitleg: "Een wens, tip of fout melden. De maker antwoordt.", pad: "/tips",
    woorden: ["tip", "tips", "wens", "wensen", "wensenbord", "idee", "fout melden", "feedback", "klacht", "melden"] },
  { id: "maatje", emoji: "🐶", label: "Maatje in je broekzak", uitleg: "Praten met je maatje, dat groeit als jij leert.", pad: "/maatje",
    woorden: ["maatje", "buddy", "praten", "hond", "kat", "huisdier"] },
  { id: "vonk", emoji: "💡", label: "Hulp bij deze vraag (Vonk)", uitleg: "Snap je een vraag niet? Vonk legt 'm uit in drie stappen.", pad: "/vonk",
    woorden: ["vonk", "hulp", "ai", "uitleg", "snap ik niet", "help", "uitleggen"] },
  { id: "rondleiding", emoji: "🧭", label: "Rondleiding", uitleg: "In twee minuten zien wat er allemaal is.", pad: "/rondleiding",
    woorden: ["rondleiding", "wat is er", "uitleg app", "hoe werkt het", "help me"] },
  { id: "parken", emoji: "🌍", label: "Parken van anderen", uitleg: "Kijk bij andere kinderen in het park.", pad: "/parken",
    woorden: ["parken", "galerij", "andere parken", "kijken bij anderen"] },
];

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9àâäéèêëïîôöùûüç ]/g, " ").replace(/\s+/g, " ").trim();

/** snelkoppelingen die bij de zoektekst passen (max 3), beste eerst */
export function zoekSnelkoppelingen(query) {
  const q = norm(query);
  if (q.length < 2) return [];
  const qWoorden = q.split(" ").filter((w) => w.length >= 2);
  const uit = [];
  for (const s of SNELKOPPELINGEN) {
    let score = 0;
    for (const w of s.woorden) {
      const nw = norm(w);
      if (nw === q) score = Math.max(score, 100);
      else if (nw.startsWith(q) || q.startsWith(nw)) score = Math.max(score, 80);
      else if (q.includes(nw)) score = Math.max(score, 60);
      else if (qWoorden.some((qw) => qw.length >= 4 && (nw.includes(qw) || qw.includes(nw)))) score = Math.max(score, 30);
    }
    if (norm(s.label).includes(q)) score = Math.max(score, 50);
    if (score > 0) uit.push({ ...s, score });
  }
  return uit.sort((a, b) => b.score - a.score).slice(0, 3);
}
