import { useState, useEffect, useRef, useCallback, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styles from "./styles.js";
import { pathForPage, pageForPath } from "./app/routes.js";
import { SUBJECTS, LEVELS, SAMPLE_QUESTIONS, TOPIC_QUESTIONS, isLaunchPromoActive } from "./constants.js";
import { track, SoundEngine, fetchAIQuestions, generateCode, shuffle, formatDate, daysUntil } from "./utils.js";
import { noteerKlasQrBezoek } from "./shared/klasQr.js";
import { toetsCodeUitUrl } from "./shared/urlCode.js";
import { noteerBezoekdag } from "./features/account/trouweGast.js";
// 🚪 Poort op de Familie-pagina's (6 nov 2026) — doet niets zolang PAYWALL_ACTIVE uit staat.
import { FamiliePoort } from "./subscription/PaywallGate.jsx";

// Eager imports: alleen wat élke gebruiker direct ziet of nodig heeft.
import LoadingOverlay from "./components/LoadingOverlay.jsx";
import HomePage from "./components/HomePage.jsx";
import BottomNav from "./components/BottomNav.jsx";
import DeelTrotsKnop from "./components/DeelTrotsKnop.jsx";
import KwartierVangnet from "./components/KwartierVangnet.jsx";
import PartnerPlekVast from "./components/PartnerPlekVast.jsx";
import TakenlijstView from "./components/TakenlijstView.jsx";
import { isTakenlijst } from "./data/takenlijst.js";
import UpdateBanner from "./components/UpdateBanner.jsx";
import PageLoader from "./app/PageLoader.jsx";
import AgeGate, { hasConsent } from "./components/AgeGate.jsx";
import { vangVriendCode } from "./features/referral/referral.js";
import { vangPartnerCode } from "./features/referral/partnerCode.js";

// Lazy imports (P1.4): pas downloaden bij navigatie naar de bijbehorende
// pagina. Drukt de eerste-route-bundle flink omlaag, vooral op mobiel.
const HomeV2 = lazy(() => import("./components/HomeV2.jsx"));
const SpelletjeKeuze = lazy(() => import("./components/SpelletjeKeuze.jsx"));
const BedriegerSpel = lazy(() => import("./features/bedrieger/BedriegerSpel.jsx"));
const ScanHuiswerk = lazy(() => import("./features/scan/ScanHuiswerk.jsx")); // 📷 foto van een blad van school → de les erbij (11 nov 2026)
const NieuwkomersPage = lazy(() => import("./components/NieuwkomersPage.jsx"));
const HomeV3 = lazy(() => import("./components/HomeV3.jsx"));
const StudentHome = lazy(() => import("./components/StudentHome.jsx"));
const WishesBoard = lazy(() => import("./components/WishesBoard.jsx"));
const SelfStudy = lazy(() => import("./components/SelfStudy.jsx"));
const TextbookQuiz = lazy(() => import("./features/practice/TextbookQuiz.jsx"));
const TopicPicker = lazy(() => import("./features/practice/TopicPicker.jsx"));
const CitoPage = lazy(() => import("./components/CitoPage.jsx"));
const CitoLeerpadToets = lazy(() => import("./components/CitoLeerpadToets.jsx"));
const ExamensPage = lazy(() => import("./components/ExamensPage.jsx"));
const HerkansingPage = lazy(() => import("./components/HerkansingPage.jsx"));
const PlayQuiz = lazy(() => import("./features/practice/PlayQuiz.jsx"));
const StartKwartier = lazy(() => import("./features/onboarding/StartKwartier.jsx"));
const ResultsPage = lazy(() => import("./features/practice/ResultsPage.jsx"));
const TafelsPage = lazy(() => import("./components/TafelsPage.jsx"));
const RedactiesommenPage = lazy(() => import("./components/RedactiesommenPage.jsx"));
const BegrijpendLezenPage = lazy(() => import("./components/BegrijpendLezenPage.jsx"));
const WoordenschatPage = lazy(() => import("./components/WoordenschatPage.jsx"));
const SpellingPage = lazy(() => import("./components/SpellingPage.jsx"));
const TeacherHome = lazy(() => import("./features/teacher/TeacherHome.jsx"));
const ClassManager = lazy(() =>
  import("./features/teacher/TeacherComponents.jsx").then((m) => ({ default: m.ClassManager }))
);
const DigibordKlassikaal = lazy(() => import("./features/teacher/DigibordKlassikaal.jsx"));
// Lopend digibord-setje (zelfde sleutel als LOPEND_KEY in DigibordKlassikaal.jsx; hier los
// gelezen zodat de lazy chunk niet in de hoofdbundel komt).
const lopendDigibord = () => { try { const l = JSON.parse(sessionStorage.getItem("lk_digibord_lopend") || "null"); return l && l.quiz && Array.isArray(l.vragen) ? l : null; } catch { return null; } };
const KlasSetjes = lazy(() => import("./features/teacher/KlasSetjes.jsx"));
const CreateQuiz = lazy(() =>
  import("./features/teacher/TeacherComponents.jsx").then((m) => ({ default: m.CreateQuiz }))
);
const QuizPreview = lazy(() =>
  import("./features/teacher/TeacherComponents.jsx").then((m) => ({ default: m.QuizPreview }))
);
const Lobby = lazy(() =>
  import("./features/teacher/TeacherComponents.jsx").then((m) => ({ default: m.Lobby }))
);
const TeacherProgress = lazy(() =>
  import("./features/teacher/StudentProgress.jsx").then((m) => ({ default: m.TeacherProgress }))
);
const StudentProgressView = lazy(() =>
  import("./features/teacher/StudentProgress.jsx").then((m) => ({ default: m.StudentProgressView }))
);
const Leaderboard = lazy(() =>
  import("./features/teacher/StudentProgress.jsx").then((m) => ({ default: m.Leaderboard }))
);
const Kampioenen = lazy(() =>
  import("./features/teacher/StudentProgress.jsx").then((m) => ({ default: m.Kampioenen }))
);
const OuderDashboard = lazy(() => import("./components/OuderDashboard.jsx"));
const KoppelenPage = lazy(() => import("./features/ouder/KoppelenPage.jsx"));
const ProPage = lazy(() => import("./components/ProPage.jsx"));
const RondleidingPage = lazy(() => import("./components/RondleidingPage.jsx"));
const OefenpakketPage = lazy(() => import("./components/OefenpakketPage.jsx"));
const LeesladderPage = lazy(() => import("./components/LeesladderPage.jsx"));
const DicteePage = lazy(() => import("./features/dictee/DicteePage.jsx"));
const WerkwoordenPage = lazy(() => import("./features/dictee/WerkwoordenPage.jsx"));
const VandaagKwartier = lazy(() => import("./features/vandaag/VandaagKwartier.jsx"));
const PrintHubPage = lazy(() => import("./components/PrintHubPage.jsx"));
const TafelbladenPage = lazy(() => import("./components/TafelbladenPage.jsx"));
const RedactiebladenPage = lazy(() => import("./components/RedactiebladenPage.jsx"));
// Familie-abonnement — GEHEIME preview-laag (Mark 31 jul). Alles achter
// familiePreviewVisible(): hub + paraatheidsmeter + oefenboekje op maat.
const OefenboekjePagina = lazy(() => import("./features/oefenboekje/OefenboekjePagina.jsx"));
const PrintPadPagina = lazy(() => import("./features/oefenboekje/PrintPadPagina.jsx"));
const FamilieHub = lazy(() => import("./features/familie/FamilieHub.jsx"));
const Paraatheidsmeter = lazy(() => import("./features/familie/Paraatheidsmeter.jsx"));
const DiplomaPagina = lazy(() => import("./features/familie/DiplomaPagina.jsx"));
const OuderkaartPagina = lazy(() => import("./features/familie/OuderkaartPagina.jsx"));
// Ouderadvies — PROTOTYPE (7 okt 2026), alleen via /ouderadvies?proto=1 (vlag op het apparaat).
const OuderAdvies = lazy(() => import("./features/ouder/OuderAdvies.jsx"));
import { ouderadviesZichtbaar } from "./features/ouder/ouderadvies/vlag.js";
const WeekschemaPagina = lazy(() => import("./features/familie/WeekschemaPagina.jsx"));
const TrotsMomentPagina = lazy(() => import("./features/familie/TrotsMomentPagina.jsx"));
const VonkPagina = lazy(() => import("./features/familie/VonkPagina.jsx"));
const BrugklasPage = lazy(() => import("./components/BrugklasPage.jsx"));
const DicteesPage = lazy(() => import("./components/DicteesPage.jsx"));
const DagkaartGenerator = lazy(() => import("./components/DagkaartGenerator.jsx"));
const ObliteratorGame = lazy(() => import("./components/ObliteratorGame.jsx"));
const SupporterGame = lazy(() => import("./components/SupporterGame.jsx"));
const ZookwartierGame = lazy(() => import("./components/ZookwartierGame.jsx"));
const MaatjePocket = lazy(() => import("./components/MaatjePocket.jsx"));
const TakenlijstMaker = lazy(() => import("./components/TakenlijstMaker.jsx"));
const WeektaakPagina = lazy(() => import("./components/WeektaakPagina.jsx")); // groeiplan punt 2, 21 okt 2026
const WerkbladPagina = lazy(() => import("./features/werkblad/WerkbladPagina.jsx"));
const ParkBezoek = lazy(() => import("./components/ParkBezoek.jsx"));
const ParkGalerij = lazy(() => import("./components/ParkGalerij.jsx"));
const PvPLobby = lazy(() => import("./games/obliterator/PvPLobby.jsx"));
const AdminFeedback = lazy(() => import("./components/AdminFeedback.jsx"));
const AdminStats = lazy(() => import("./components/AdminStats.jsx"));
const ActieVoorwaarden = lazy(() => import("./components/ActieVoorwaarden.jsx"));
const MetDankAan = lazy(() => import("./components/MetDankAan.jsx"));
const AdminAIReferrers = lazy(() => import("./components/AdminAIReferrers.jsx"));
const LearnPath = lazy(() => import("./features/learn/LearnPath.jsx"));
const LearnPathsHub = lazy(() => import("./features/learn/LearnPathsHub.jsx"));
const Curriculum = lazy(() => import("./features/learn/Curriculum.jsx"));
const MeeBezig = lazy(() => import("./features/learn/MeeBezig.jsx"));
const KwartiercheckPage = lazy(() => import("./features/kwartiercheck/KwartiercheckPage.jsx"));
const MyMastery = lazy(() => import("./features/mastery/MyMastery.jsx"));
const MijnPagina = lazy(() => import("./features/account/MijnPagina.jsx"));
import { categoryToLearnSubjects, hasLearnPathsForCategory } from "./learnPaths/subjectMapping.js";
import { levelsCompatible } from "./learnPaths/utils.js";
import { padVoorToetsVraag } from "./learnPaths/padVoorToetsVraag.js";
import pathManifest from "./learnPaths/pathManifest.generated.json";
import { gameVisibleForUser, urlHasGameDeepLink, teacherFeaturesVisibleForUser, oefenboekjePreviewVisible, familiePreviewVisible } from "./shared/featureFlags.js";
import { TEXTBOOK_CATEGORIES_VO, TEXTBOOK_CATEGORIES_PO } from "./constants.js";
import { SUBJECTS as LEARN_PATH_SUBJECTS } from "./shared/subjects.js";
import {
  buildTextbookKey,
  fetchPoolQuestions,
  poolRowToQuestion,
} from "./features/practice/aiPool.js";
import { generateTafelQuestions } from "./features/practice/tafelQuestions.js";
import { buildHerhaalPool } from "./features/mastery/herhaalQuiz.js";
import { getTextbookQuestions } from "./data/textbookQuestions.js";
import { loadQuizzesByCreator, saveQuiz, findQuizByCode } from "./data/repos/quizzesRepo.js";
import { loadLeaderboardForPlayer, insertLeaderboardEntry, bouwToetsDetail } from "./data/repos/leaderboardRepo.js";

// Quiz-antwoorden ({questionIndex, selected, …}) → platte index-array voor
// bouwToetsDetail (zelfde vorm als de Doorstroomtoets gebruikt).
function quizDetail(result) {
  if (!Array.isArray(result?.answers) || !Array.isArray(result?.questions)) return null;
  const idxArr = new Array(result.questions.length).fill(null);
  // Elke vraag krijgt een leerpad-advies (v588, Mark 5 sep: "oefen dit deel"
  // moet bij fout én bij 'weet ik niet' altijd ergens heen kunnen).
  const extra = result.questions.map((q) => ({ pad: padVoorToetsVraag(q, result.subject, result.level)?.id || null }));
  result.answers.forEach((a) => {
    if (!a || a.questionIndex == null) return;
    idxArr[a.questionIndex] = a.selected;
    // "Ik weet het niet" (Mark 5 sep 2026): eerlijk apart van tijd-om.
    if (a.weetNiet) extra[a.questionIndex] = { wn: true, pad: a.pad || extra[a.questionIndex]?.pad || null };
  });
  return bouwToetsDetail(result.questions, idxArr, extra);
}
import { recordPerfectScore } from "./data/repos/hallOfFameRepo.js";
import { insertProgress } from "./data/repos/progressRepo.js";
import { getStreakInfo, updateStreak, upsertProfile, updateProfileRole, renamePlayerData, updateSchoolLogo } from "./data/repos/profilesRepo.js";
import { getInitialPvpJoinCode, getInitialPage, parseVraagId, getInitialLeerpadId } from "./app/initialPage.js";
import { flushPendingScores } from "./games/obliterator/scores.js";
import { vraagVanVandaagId } from "./socialVragen.js";
import DeepVraag from "./components/DeepVraag.jsx";
import { useAuth } from "./auth/useAuth.js";
import { useOnline } from "./shared/hooks/useOnline.js";
import { BRAND } from "./brand.js";
import { startTracking as startDailyTracking } from "./shared/dailyGoal.js";
import KwartierTreden, { KwartierTredenToast } from "./shared/ui/KwartierTreden.jsx";
// 🪜 Op deze pagina's telt de dagteller en staat het treden-balkje (15 sep 2026).
const OEFENPAGINAS = new Set(["play", "learn-path", "start-kwartier", "vandaag-kwartier", "dictee", "werkwoorden", "spelling", "tafels", "woordenschat", "redactiesommen", "results", "cito", "examens", "textbook", "self-study"]);
import { isStartKwartierGedaan } from "./features/onboarding/startKwartier.js";
import { bewaarKoppeling, linkIdVoor, TERUG_NAAR_OUDER_KEY, kindWisselActief } from "./shared/koppeling.js";
import { stopKwartier } from "./features/vandaag/kwartier.js";

// SUBJECT_LABELS_FOR_HUB: legacy alias — gebruik shared/subjects.js (LEARN_PATH_SUBJECTS).
// Deze constant blijft tijdelijk voor backwards-compat met code die alleen
// de title als string verwacht.
const SUBJECT_LABELS_FOR_HUB = Object.fromEntries(
  Object.entries(LEARN_PATH_SUBJECTS).map(([key, { title }]) => [key, title])
);

// Pagina's waar de bottom-nav zichtbaar is. Deep-flow / focus-modus pagina's
// (play, learn-path, curriculum, results, obliterator*, pro, admin-feedback,
// onboarding-naam-step) krijgen geen nav om afleiding te voorkomen.
const BOTTOMNAV_PAGES = new Set([
  "home",
  "learn-paths-hub",
  "learn-meebezig",
  "my-mastery", "mijn-pagina", "rapport", "meer",
  "kampioenen", "leaderboard", "student-progress", "teacher-progress",
  "student-home", "teacher-home",
  "self-study", "textbook", "cito", "tafels",
  "redactiesommen", "spelling", "woordenschat", "begrijpend-lezen",
  "create-quiz", "quiz-preview", "class-manager", "lobby",
  "ouder-dashboard",
  "spelletje", // keuzescherm Park/Bedrieger (10 nov 2026); het bedriegerspel zelf is schermvullend, zonder balk
  "scan-huiswerk", // 📷 Scan je huiswerk (11 nov 2026)
]);

// Pagina's waar de 15-min sessie-timer telt. Niet op home (wachtruimte)
// of OBLITERATOR (spel = pauze, geen leertijd). Wel in alle leer- en
// oefen-pagina's incl. quiz-play en learn-path-stappen.
const LEARN_PAGES = new Set([
  "learn-paths-hub", "learn-path", "curriculum",
  "learn-meebezig", "my-mastery",
  "student-home", "self-study", "textbook",
  "cito", "tafels", "redactiesommen",
  "spelling", "woordenschat", "begrijpend-lezen",
  "play", "quiz-preview",
  // 27 okt 2026 (kliktest groep 3): het Start-kwartier, het Kwartier van vandaag, dictee en
  // werkwoorden telden niet mee → Mijn pagina zei "nog niet geoefend" terwijl de balk
  // "Kwartier gehaald" zei. Zelfde pagina's als waar een kind echt oefent.
  "start-kwartier", "vandaag-kwartier", "dictee", "werkwoorden", "kwartiercheck",
]);

const KWARTIER_TARGET_MIN = 15;

// Dag-persistente leertijd. De 15-min-teller telde vroeger alleen seconden
// binnen één tab-load (useState(0)) en sprong bij elke reload/navigatie terug
// naar 0 — daardoor haalde vrijwel niemand 15 min "aaneengesloten" en vuurde
// `kwartier_reached` NOOIT (0 events). Nu bewaren we de leertijd per dag in
// localStorage zodat hij optelt over reloads heen: dát weerspiegelt de echte
// "een kwartier per dag"-belofte.
const _leertijdDayKey = () => {
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `lk_leertijd_${ymd}`;
};
const leesLeertijdVandaag = () => {
  try { return Math.max(0, parseInt(localStorage.getItem(_leertijdDayKey()) || "0", 10) || 0); }
  catch { return 0; }
};
const schrijfLeertijdVandaag = (sec) => {
  try { localStorage.setItem(_leertijdDayKey(), String(sec)); } catch { /* private mode e.d. */ }
};
// Ruim leertijd-sleutels ouder dan 7 dagen op (houdt localStorage schoon).
// Was: alles behalve vandaag — maar de ouder/juf-weergave op /mijn toont nu
// een weekgrafiek met oefenminuten per dag, dus de laatste 7 dagen blijven.
const pruneOudeLeertijd = () => {
  try {
    const grens = new Date(Date.now() - 7 * 86400000);
    const grensYmd = `${grens.getFullYear()}-${String(grens.getMonth() + 1).padStart(2, "0")}-${String(grens.getDate()).padStart(2, "0")}`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith("lk_leertijd_") && k.slice("lk_leertijd_".length) < grensYmd) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* negeer */ }
};

// Toets-limiet voor leerkrachten vervallen (2 okt 2026: scholen gratis t/m 2031).
const FREE_QUIZ_LIMIT = Infinity;

const fonts = `
@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Fredoka:wght@400;500;600;700&display=swap');
`;

export default function App() {
  const initialPvpJoinCode = getInitialPvpJoinCode();
  // Cold-load deep-links: getInitialPage() (initialPage.js) kent alleen enkele
  // speciale paden en valt anders terug op "home". Voor álle canonieke routes
  // (PAGE_TO_PATH — bv. /supporter, /spellen, /cito) willen we dat een directe
  // URL meteen de juiste pagina opent. Zonder dit flitst eerst 'home' (en kan de
  // rolkeuze-skip de deeplink kapen). Vandaar de terugval op pageForPath().
  const initialPage = (() => {
    // Login-terugkeer (28 aug 2026): de Google-OAuth-redirect landt altijd op
    // "/" (Supabase Site URL) — wie op /ouder inlogde, strandde daardoor op de
    // kale homepage en moest de ouder-knop opnieuw zoeken. useAuth zet vlak
    // vóór de redirect "lk_login_terug"; hier zetten we de gebruiker direct
    // terug. Kort houdbaar (10 min) zodat een oude sleutel nooit een latere
    // koude start kaapt.
    try {
      const raw = localStorage.getItem("lk_login_terug");
      if (raw) {
        localStorage.removeItem("lk_login_terug");
        const { p: terugPad, t } = JSON.parse(raw);
        if (t && Date.now() - t < 10 * 60 * 1000) {
          const terug = pageForPath(terugPad);
          if (terug && terug !== "home" && terug !== "student-home") return terug;
        }
      }
    } catch { /* negeer — gewone start */ }
    const p = getInitialPage();
    // 27 okt 2026 (Mark: "bij mij opent steeds de koppelpagina"): een hervatte tab/PWA of een herlaad
    // bleef op /koppelen staan. Koud openen op /koppelen zónder code = gewone start (home → eigen pagina).
    if (p === "koppelen" && typeof window !== "undefined" && !/[?&]code=/.test(window.location.search)) return "home";
    if (p === "home" && typeof window !== "undefined" && window.location.pathname !== "/") {
      const byPath = pageForPath(window.location.pathname);
      // Mark 7 aug 2026: iedereen start altijd op dezélfde home. Een koude
      // load op /leerling (adresbalk-suggestie, bookmark of SW-update-reload)
      // opende het leerling-dashboard i.p.v. de homepage — bezoekers dachten
      // dat dát de site was en zagen geen weg terug. Cold load → altijd
      // HomePage; bínnen de app blijft /leerling gewoon bereikbaar.
      if (byPath && byPath !== "home" && byPath !== "student-home") {
        // 27 okt 2026 (Mark: "bij mij opent steeds de koppelpagina"): een hervatte tab/PWA of een
        // herlaad bleef op /koppelen staan. Koud openen op /koppelen zónder code = gewone start.
        if (byPath === "koppelen" && !/[?&]code=/.test(window.location.search)) return "home";
        return byPath;
      }
    }
    return p;
  })();
  const [page, setPage] = useState(initialPage);
  // /klas (idee AM, 22 sep 2026): groep uit ?g=6|7|8 (juf zet die in de link),
  // anders 7; 'ronde' dwingt een verse set vragen af bij "Nog een rondje".
  // 🧭 Vak-knop op de startpagina (9 nov 2026): het gekozen vak voor het start-kwartier.
  const [startVak, setStartVak] = useState(null);
  useEffect(() => { if (page !== "start-kwartier" && startVak) setStartVak(null); }, [page, startVak]);
  const [klasGroep, setKlasGroep] = useState(() => {
    try { const g = parseInt(new URLSearchParams(window.location.search).get("g"), 10); return [6, 7, 8].includes(g) ? g : 7; } catch { return 7; }
  });
  const [klasRonde, setKlasRonde] = useState(0);
  // 🙋 Klassikaal op het digibord (25 sep 2026): welke toets + vragen staan klaar.
  const [digibordToets, setDigibordToets] = useState(null);
  // F12 (Fable-review 2 sep 2026): een onbekend pad (/dit-bestaat-niet) landde
  // stil op de homepage mét de foute URL in de adresbalk. Nu: URL naar "/" en
  // één keer een vriendelijke melding. Statische .html-pagina's en de
  // dynamische /v/ en /duel/ routes vallen hier bewust buiten.
  const [onbekendPad, setOnbekendPad] = useState(() => {
    try {
      const p = window.location.pathname;
      if (p !== "/" && pageForPath(p) === "home" && !/\.[a-z0-9]+$/i.test(p) && !/^\/(v|duel)\//i.test(p)) return p;
    } catch { /* */ }
    return null;
  });
  // Router-mirror (P1.2): bestaande `page`-state blijft werken, maar URL
  // volgt mee. Hierdoor werken deep links, browser-back en shareable URLs
  // direct, zónder dat we eerst alle pagina's als <Route> hoeven te splitsen.
  // Stap 2 (volgende migratie): per feature `<Route>`s toevoegen en `page`
  // stapsgewijs vervangen.
  const location = useLocation();
  const navigate = useNavigate();
  const isFirstRouterRender = useRef(true);
  const isFirstLocationSync = useRef(true);
  // page → URL
  useEffect(() => {
    if (isFirstRouterRender.current) {
      isFirstRouterRender.current = false;
      // Eerste render: URL is bron van waarheid (deep link wint).
      // /duel/:code blijft staan zodat de PvP-lobby de code kan lezen.
      if (location.pathname.match(/^\/duel\//i)) return;
      // /v/<id> — social-deep-link naar één vraag; pad blijft staan zodat
      // DeepVraag de id uit de URL kan lezen.
      if (location.pathname.match(/^\/v\//i)) return;
      const fromUrl = pageForPath(location.pathname);
      // Cold load op /leerling → altijd de echte homepage (Mark 7 aug 2026,
      // zie initialPage hierboven). URL meteen gelijktrekken naar "/".
      if (fromUrl === "student-home") {
        navigate("/", { replace: true });
        if (page !== "home") setPage("home");
        return;
      }
      // 27 okt 2026 (Mark: "bij mij opent steeds de koppelpagina"): koude start op /koppelen zonder
      // code = gewone start; de URL meteen naar "/" zodat een hervatte tab er niet in blijft hangen.
      if (fromUrl === "koppelen" && !/[?&]code=/.test(location.search || window.location.search)) {
        navigate("/", { replace: true });
        if (page !== "home") setPage("home");
        return;
      }
      // F12: onbekend pad → URL opschonen naar "/" (melding komt uit onbekendPad).
      if (fromUrl === "home" && page === "home" && location.pathname !== "/" && !/\.[a-z0-9]+$/i.test(location.pathname)) {
        navigate("/", { replace: true });
        return;
      }
      if (fromUrl !== page) {
        // Bij /?go=tafels (of ?play=obliterator) is `page` al door
        // getInitialPage() uit search-params gezet. fromUrl is dan "home"
        // omdat pathname "/" is. Niet de page resetten, maar de URL
        // bijschrijven naar het pad dat bij `page` hoort, zodat deeplinks
        // van SEO-landingpages de juiste pagina openen.
        if (fromUrl === "home" && page !== "home") {
          let expected = pathForPage(page);
          // ?pad=<id> social-deeplink: behoud de pad-id in de URL als
          // /leren/pad?id=<id>. Anders strippen we 'm naar een kaal /leren/pad
          // en verliest een reload (bv. de stille SW-update reload die na een
          // deploy bij iedereen vuurt) het id → leeg leerpad-scherm (blauw
          // scherm, Mark 2026-06-16). getInitialLeerpadId leest ?pad én ?id.
          if (page === "learn-path") {
            const padId = getInitialLeerpadId();
            if (padId) expected = `/leren/pad?id=${encodeURIComponent(padId)}`;
          }
          if (expected) navigate(expected, { replace: true });
        } else {
          setPage(fromUrl);
        }
      }
      return;
    }
    // pvp-lobby/play hebben dynamische URLs (/duel/:code) — niet redirecten,
    // anders verliest de guest de match-code uit de URL.
    if (page === "pvp-lobby" || page === "pvp-play") return;
    // "vraag" heeft een dynamische URL (/v/:id) buiten PAGE_TO_PATH — niet
    // redirecten, anders verliezen we de vraag-id.
    if (page === "vraag") return;
    const expected = pathForPage(page);
    // Staat de echte URL al goed (navigate(url) vlak vóór setPage, bv. een deel-link → /dierentuin?samen=…),
    // dan niet opnieuw navigeren: de router-locatie loopt soms één render achter en zou ?samen= wegschrijven.
    if (expected && expected === window.location.pathname) return;
    if (expected && expected !== location.pathname) {
      navigate(expected);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
  // browser back/forward: URL → page
  useEffect(() => {
    // Eigen eerste-render-vlag (Mark-bug 7 aug 2026): het page→URL-effect
    // hierboven zet isFirstRouterRender al op false vóórdat dit effect zijn
    // mount-run doet — de oude guard was dus dood. Gevolg: bij cold load op
    // /leerling las dit effect de nog-niet-bijgewerkte URL en zette de net
    // omgeleide homepage direct terug naar student-home ("flits en spring").
    // Bij mount is de URL al afgehandeld door het effect hierboven; de
    // mount-run hier hoort altijd overgeslagen te worden.
    if (isFirstLocationSync.current) { isFirstLocationSync.current = false; return; }
    // /duel/:code → PvP-lobby (anders mappen naar "home" en verliezen we de match)
    if (location.pathname.match(/^\/duel\//i)) {
      if (page !== "pvp-lobby" && page !== "pvp-play") setPage("pvp-lobby");
      return;
    }
    if (location.pathname.match(/^\/v\//i)) {
      if (page !== "vraag") setPage("vraag");
      return;
    }
    const newPage = pageForPath(location.pathname);
    if (newPage !== page) setPage(newPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Body-class voor lichtere achtergrond op homepage. Interne pagina's
  // (leerpaden, vragen) houden het donkere thema voor minder afleiding.
  useEffect(() => {
    const isHome = location.pathname === "/";
    document.body.classList.toggle("lk-home", isHome);
    return () => { document.body.classList.remove("lk-home"); };
  }, [location.pathname]);

  // Daily-goal tracking (Mark's 15-min belofte hard maken, 2026-05-16).
  // Globale heartbeat die actieve minuten registreert. Auto-reset bij datum-
  // wissel. Telt alleen mee als tab zichtbaar is.
  useEffect(() => {
    const stop = startDailyTracking();
    return stop;
  }, []);

  // Deep-link ?pad=<id> opent direct een leerpad (social-reclame-link).
  const [activeLearnPathId, setActiveLearnPathId] = useState(getInitialLeerpadId());
  // Takenlijst (Brian's idee 2026-06-28): de leerkracht-takenlijst die een
  // leerling via een code opende. Hergebruikt de quizzes-tabel (type-discriminator).
  const [activeTakenlijst, setActiveTakenlijst] = useState(null);
  const [activeLearnStepIdx, setActiveLearnStepIdx] = useState(null);
  // Na herladen van een nieuwkomerpad terug naar /nieuwkomers i.p.v. de gewone home (kliktest 26 sep 2026).
  const [learnPathReturnPage, setLearnPathReturnPage] = useState(() => (/-nieuwkomers$/.test(String(getInitialLeerpadId() || "")) ? "nieuwkomers" : "home"));

  // Vangnet: beland je op het leerpad-scherm zónder pad-id (bv. een kale
  // /leren/pad-URL of een verlopen deeplink), toon dan de leerpaden-overzicht
  // i.p.v. een leeg scherm (blauw scherm voorkomen — Mark 2026-06-16).
  // NB: staat ná de useState van activeLearnPathId — anders TDZ in de dep-array.
  useEffect(() => {
    if (page === "learn-path" && !activeLearnPathId) {
      setPage("learn-paths-hub");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, activeLearnPathId]);
  // F12 (2 sep 2026): het pad-id altijd in de URL houden (/leren/pad?id=…) —
  // ook bij navigatie bínnen de app. Anders verloor een herlaad (of de stille
  // SW-update) het id en viel het kind terug op het leerpaden-overzicht.
  useEffect(() => {
    if (page !== "learn-path" || !activeLearnPathId) return;
    const want = `/leren/pad?id=${encodeURIComponent(activeLearnPathId)}`;
    if (location.pathname + location.search !== want) navigate(want, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, activeLearnPathId]);
  // Begin-zoekterm voor de leerpaden-hub (Mark 2026-06-14: zoekbalk op home).
  const [learnInitialSearch, setLearnInitialSearch] = useState("");
  const [activeCurriculumId, setActiveCurriculumId] = useState(null);
  // Mark UX-keuze (2026-05-08): vak-tegels op StudentHome krijgen 3 acties
  // (Leren / Oefenen / Cito oefenen) voor Toets-relevante vakken; volgorde
  // afhankelijk van entryContext zodat de actie waarmee je binnen kwam
  // bovenaan komt. "Cirkel rond"-UX.
  const [entryContext, setEntryContext] = useState(null); // null | "leren" | "oefenen" | "cito"
  // Vak-filter voor de Toets-oefen-toets (wanneer leerling klikt op "Cito
  // oefenen" op een vak-tegel). Pijler-id zoals "rekenen"/"taal".
  const [citoToetsSubject, setCitoToetsSubject] = useState(null);
  const [citoToetsSubjectLabel, setCitoToetsSubjectLabel] = useState(null);
  // P0-2 (4-agent-audit 2026-05-18): vlag voor volledige Doorstroomtoets-
  // simulatie (50 vragen, 60 min, niveau-advies). Stap 3-CTA in CitoPage
  // zet deze true; subject-specifieke toetsen blijven false.
  const [citoToetsSimulatie, setCitoToetsSimulatie] = useState(false);
  const [examenInitialMode, setExamenInitialMode] = useState("leren");
  // Filter de leerpaden-hub op één vak (komt via TextbookQuiz "📚 Leren"-knop).
  const [learnFilterSubject, setLearnFilterSubject] = useState(null);
  // Kliktocht 13 aug: de hub-terugknop ging altijd naar home, ook als je er
  // vanaf /mijn (vak-balk) kwam — context-verlies. Nu onthouden we de afzender.
  const [learnHubReturnPage, setLearnHubReturnPage] = useState("home");
  // 💛 Klaarzet-modus (Mark 15 aug): een ouder bladert door de hub en zet
  // lessen klaar voor een gekoppeld kind. { linkId, childName } als actief.
  const [klaarzetVoor, setKlaarzetVoor] = useState(null);
  const startKlaarzetten = (linkId, childName, bron = "ouder") => {
    if (!linkId) return;
    setKlaarzetVoor({ linkId, childName, bron });
    setLearnHubReturnPage(page === "ouder-dashboard" ? "ouder-dashboard" : bron === "leraar" ? "teacher-home" : "mijn-pagina");
    setLearnFilterSubject(null);
    setLearnInitialSearch("");
    setEntryContext("leren");
    setPage("learn-paths-hub");
    try { track("ouder_klaarzet_modus", {}); } catch { /* */ }
  };
  // 🧒 "Laat <kind> hier oefenen" (Mark 2 sep 2026): een kind oefent soms op
  // de telefoon van de ouder. Vroeger moest het daar eerst een verse
  // koppelcode invoeren (codes zijn eenmalig) én zelf van naam wisselen —
  // dat wist niemand. Nu: de ouder is hier al ingelogd en eigenaar van de
  // koppeling, dus we bewaren het link_id direct onder de kindnaam op dit
  // toestel en wisselen naar het kind-profiel. Scores van dit toestel dragen
  // dan hetzelfde link_id als die van het eigen toestel van het kind → één
  // kind in het dashboard. "Terug naar <ouder>" staat daarna op de kind-home.
  const TERUG_KEY = TERUG_NAAR_OUDER_KEY;
  const [terugNaarOuder, setTerugNaarOuder] = useState(() => {
    try { return JSON.parse(localStorage.getItem(TERUG_KEY) || "null"); } catch { return null; }
  });
  const hierOefenen = (linkId, childName) => {
    const kind = (childName || "").trim();
    if (!linkId || !kind) return;
    bewaarKoppeling({ naam: kind, linkId, rol: "ouder", vanWie: (userName || "").trim() });
    const terug = { naam: (userName || "").trim(), at: Date.now() };
    if (terug.naam && terug.naam.toLowerCase() !== kind.toLowerCase()) {
      setTerugNaarOuder(terug);
      try { localStorage.setItem(TERUG_KEY, JSON.stringify(terug)); } catch { /* */ }
    }
    wisselProfiel(kind);
    setEntryContext("leren");
    setPage("student-home");
    try { window.scrollTo({ top: 0 }); } catch { /* */ }
    try { track("ouder_kind_hier_oefenen", {}); } catch { /* */ }
  };
  const terugNaarOuderProfiel = () => {
    const naam = terugNaarOuder?.naam;
    setTerugNaarOuder(null);
    try { localStorage.removeItem(TERUG_KEY); } catch { /* */ }
    if (!naam) return;
    wisselProfiel(naam);
    setPage("ouder-dashboard");
    try { track("ouder_kind_terug", {}); } catch { /* */ }
  };
  // Bug 31 jul (Mark): vak-tegel op StudentHome telt paden per PO/VO-toggle,
  // maar de Hub filterde op rol — rol "student" + PO-tegel gaf 0 paden. De
  // tegel geeft nu zijn niveau mee zodat de Hub hetzelfde filtert als de teller.
  const [learnNiveauOverride, setLearnNiveauOverride] = useState(null);
  // Voor 'Mee bezig'-pagina: welke categorie heeft de leerling gekozen.
  const [meeBezigCategory, setMeeBezigCategory] = useState(null);
  // PvP duel state — fase 'lobby' = match maken/joinen, 'play' = spel draait
  const [pvpState, setPvpState] = useState(
    initialPvpJoinCode ? { phase: "lobby", mode: "guest", code: initialPvpJoinCode } : null
  );
  const [loading, setLoading] = useState(false);
  const isOffline = useOnline();
  const [loadingMode, setLoadingMode] = useState("self");
  const {
    authUser,
    setAuthUser,
    role,
    setRole,
    userName,
    setUserName,
    userLevel,
    setUserLevel,
    userSchoolType,
    setUserSchoolType,
    streak,
    setStreak,
    subscription,
    setSubscription,
    schoolLogoUrl,
    setSchoolLogoUrl,
    handleGoogleLogin,
    logout,
  } = useAuth();
  // Leeftijd-/ouder-toestemming (AVG art. 8) verschijnt nu pas bij account-
  // aanmaken (Mark 2026-06-02). Houdt de uit-te-voeren login-actie vast tot
  // consent gegeven is; daarna pas inloggen.
  const [pendingLogin, setPendingLogin] = useState(null);
  const loginWithConsent = useCallback(() => {
    if (hasConsent()) { handleGoogleLogin(); return; }
    setPendingLogin(() => handleGoogleLogin);
  }, [handleGoogleLogin]);
  // Wie op het ouder-dashboard inlogt, ís een ouder/verzorger (28 aug 2026):
  // zonder dit bleef de rol leeg en duwde de naamstap op de homepage een
  // volwassene later als "leerling" (zonder groep) het systeem in. Alleen
  // vullen als er nog géén rol is — een kind dat per ongeluk op de
  // ouder-knop tikt, houdt gewoon z'n eigen rol.
  useEffect(() => {
    if (page !== "ouder-dashboard" || !authUser || authUser.is_anonymous || role) return;
    setRole("ouder");
    try {
      const saved = JSON.parse(localStorage.getItem("ls_user") || "{}");
      localStorage.setItem("ls_user", JSON.stringify({ ...saved, role: "ouder" }));
    } catch { /* negeer */ }
    updateProfileRole(authUser.id, "ouder");
    track("rol_gewijzigd", { via: "ouder-dashboard-login", rol: "ouder" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, authUser, role]);
  const [quizzes, setQuizzes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [currentQuiz, setCurrentQuiz] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [players, setPlayers] = useState([]);
  const [results, setResults] = useState([]);
  // Vangnet (Fable-review 2 sep 2026): /quiz zonder lopende quiz (terug-knop
  // ná het resultaat, koude load van /quiz) of /resultaat zonder resultaten
  // gaf een leeg scherm zonder navigatie. Stuur dan naar het startscherm.
  useEffect(() => {
    if (page === "play" && !gameState) setPage(role === "teacher" ? "teacher-home" : role ? "student-home" : "home");
    if (page === "results" && !results.length) setPage(role === "teacher" ? "teacher-home" : role ? "student-home" : "home");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, gameState, results]);
  const [studentProgress, setStudentProgress] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [hallOfFame, setHallOfFame] = useState({});
  const [pendingQuizData, setPendingQuizData] = useState(null);
  const [pendingCode, setPendingCode] = useState("");
  const [pendingFeature, setPendingFeature] = useState(null);
  // Audit 2 QA bug #2: Oefenen-knop op StudentHome-vakkenkeuze geeft nu vak-id
  // mee zodat TextbookQuiz de juiste category vooraf selecteert.
  const [pendingTextbookSubject, setPendingTextbookSubject] = useState(null);
  // Specifiek boek vooraf openen vanuit de hub-zoek (Mark 2026-06-14).
  const [pendingTextbookBook, setPendingTextbookBook] = useState(null);
  // Mark UX 2026-05-18: "Per onderwerp"-flow — selecteer een topic-pad
  // direct, zonder boek-mapping of leerpad-stappen ertussen.
  const [pendingTopicCategory, setPendingTopicCategory] = useState(null);
  const abortControllerRef = useRef(null);
  const pageRef = useRef("home");
  const onboardingActiveRef = useRef(false);

  // 15-min sessie-timer: telt actieve seconden zolang user op een leer-pagina
  // is en de tab zichtbaar is. kwartierMilestone wordt 1× per sessie getoond
  // bij het bereiken van 15 min — vrolijke toast met optie naar OBLITERATOR
  // of stoppen voor vandaag.
  // Init uit localStorage: leertijd telt door over reloads heen binnen de dag.
  const [sessionSec, setSessionSec] = useState(leesLeertijdVandaag);
  const [showKwartierToast, setShowKwartierToast] = useState(false);
  // KwartierVangnet (idee #16, 2026-08-08): timestamp van het laatste
  // "score kon niet op het scorebord wegens geen naam"-moment.
  const [vangnetTrigger, setVangnetTrigger] = useState(0);
  // Al 15 min gehaald vandaag? Dan niet opnieuw vuren/toasten bij een reload.
  const milestoneShownRef = useRef(leesLeertijdVandaag() >= KWARTIER_TARGET_MIN * 60);
  // 🤝 Vrienden-werven: kwam deze bezoeker via een ?vriend=CODE-deellink?
  // 🤲 Partner-codes: of via een ?partner=CODE QR-flyer (voedselbank/Leergeld)?
  // Eén keer vangen bij app-start; activatie volgt na 3 beantwoorde vragen.
  useEffect(() => { vangVriendCode(); vangPartnerCode(); }, []);

  useEffect(() => {
    pruneOudeLeertijd();
    let visible = !document.hidden;
    const onVis = () => { visible = !document.hidden; };
    document.addEventListener("visibilitychange", onVis);
    const id = setInterval(() => {
      if (visible && LEARN_PAGES.has(pageRef.current)) {
        setSessionSec((s) => {
          const next = s + 1;
          // Persist elke 5s (beperkt het aantal writes) zodat de tijd een
          // reload/navigatie overleeft.
          if (next % 5 === 0) schrijfLeertijdVandaag(next);
          return next;
        });
      }
    }, 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(id);
    };
  }, []);
  useEffect(() => {
    if (!milestoneShownRef.current && sessionSec >= KWARTIER_TARGET_MIN * 60) {
      milestoneShownRef.current = true;
      schrijfLeertijdVandaag(sessionSec);
      setShowKwartierToast(true);
      // `kwartier_reached`-analytics vuurt nu vanuit dailyGoal.js (de canonieke
      // dagdoel-mijlpaal), niet meer hier — anders dubbel geteld. Deze toast
      // blijft als celebratie-UX op basis van de leer-pagina-teller.
    }
  }, [sessionSec]);
  const sessionMin = Math.floor(sessionSec / 60);

  const handleLogout = () => {
    logout();
    setPage("home");
  };

  // A1 (10-agent circulariteit-review 2026-05-10): 🏠-knop moet ingelogde
  // leerling/leerkracht naar hun PERSOONLIJKE hub sturen, niet naar de
  // Mark wens 2026-05-17: ÉÉN home voor iedereen — de marketing-HomePage.
  // Was eerder role-based (leerling → student-home, leerkracht → teacher-home),
  // maar Mark heeft maar 1 echte home: "Leerkwartier — Één kwartier per dag".
  const goHome = () => {
    setPage("home");
  };

  // Groep/klas aanpassen (Mijn pagina, Mark 13 aug: "dat moet je op je persoonlijke pagina
  // kunnen aanpassen"; sinds 26 okt ook de groep-poort in het Start-kwartier). App bewaart het
  // niveau als los cijfer; klas-zijn hangt aan userSchoolType.
  const wijzigNiveau = ({ soort, nr, schoolType }, via = "mijn") => {
    const lvl = String(nr);
    const st = soort === "klas" ? (schoolType || userSchoolType || "brugklas") : "";
    setUserLevel(lvl);
    setUserSchoolType(st);
    try { localStorage.setItem("ls_user", JSON.stringify({ name: userName, level: lvl, role, schoolType: st })); } catch {}
    // 27 okt 2026 (code-review koppelketen A2): staat het toestel op het kind (ouder is ingelogd, kind
    // oefent), dan NIET het server-profiel van de ouder overschrijven met naam/groep van het kind —
    // zo werd Marks account "Olivia/student" en zag het kind "gekoppeld met Olivia".
    if (authUser && !kindWisselActief()) upsertProfile({ userId: authUser.id, displayName: userName, level: lvl, role, schoolType: st });
    track("groep_gewijzigd", { via, soort, nr });
  };

  // Bottom-nav navigatie. "_home" = altijd de marketing-HomePage (Mark wens).
  const handleBottomNavNavigate = (target) => {
    // Bottom-tab "Leren" opent altijd de volledige hub — geen vakfilter
    if (target === "learn-paths-hub") { setLearnFilterSubject(null); setLearnInitialSearch(""); setPage(target); return; }
    if (target === "_home") { setLearnFilterSubject(null); setPage("home"); return; }
    setLearnFilterSubject(null); setPage(target);
  };

  // S2 sprint-5 (audit-3): teacher-route-guard. Bij flag-aan + non-teacher
  // op een /leerkracht/*-pagina → redirect naar home. Geen blocker — een
  // gebruiker kan via HomePage 'Ik ben leerkracht'-tegel alsnog teacher
  // worden (homepage = heilig per Mark).
  const TEACHER_PAGES = new Set([
    "teacher-home", "create-quiz", "quiz-preview",
    "class-manager", "teacher-progress", "lobby",
  ]);
  useEffect(() => {
    if (!TEACHER_PAGES.has(page)) return;
    if (!teacherFeaturesVisibleForUser(authUser, role)) {
      track("teacher_route_blocked", { page });
      setPage("home");
    }
  }, [page, authUser, role]);

  // Load stored data + check URL voor directe quiz-code
  useEffect(() => {
    try { const q = localStorage.getItem("ls_quizzes"); if (q) setQuizzes(JSON.parse(q)); } catch {}
    try { const p = localStorage.getItem("ls_progress"); if (p) setStudentProgress(JSON.parse(p)); } catch {}
    // Lokale leaderboard niet meer laden — Supabase is de bron van waarheid
    localStorage.removeItem("ls_leaderboard");
    try { const h = localStorage.getItem("ls_hof"); if (h) setHallOfFame(JSON.parse(h)); } catch {}
    try { const c = localStorage.getItem("ls_classes"); if (c) setClasses(JSON.parse(c)); } catch {}
    try { const u = localStorage.getItem("ls_user"); if (u) { const d = JSON.parse(u); if (d.name) setUserName(d.name); if (d.level) setUserLevel(d.level); if (d.role) setRole(d.role); if (d.schoolType) setUserSchoolType(d.schoolType); } } catch {}
    try { const s = JSON.parse(localStorage.getItem("ls_streak") || '{"streak":0,"last":""}'); const today = new Date().toISOString().split("T")[0]; const yesterday = new Date(Date.now()-86400000).toISOString().split("T")[0]; if (s.last === today || s.last === yesterday) setStreak(s.streak); } catch {}
    // 🌟 Trouwe gast (idee H, 16 sep 2026): vandaag als bezoekdag noteren.
    try { noteerBezoekdag(); } catch { /* */ }
    // URL parameter ?code=XXXXX (alleen quiz-codes, niet Supabase OAuth codes)
    // Wat ?code= hier betekent staat op één plek: src/shared/urlCode.js (14 okt 2026, na de
    // botsing /koppelen?code= ↔ toets-deelcode). Nieuwe route met ?code=? Daar toevoegen + test.
    const urlCode = toetsCodeUitUrl(window.location);
    if (urlCode) setPendingCode(urlCode);
    // 📱 Kwam dit apparaat binnen via de QR-hoek op /klas? Tellen per klas (klasQr.js).
    try { noteerKlasQrBezoek(track); } catch { /* */ }
  }, []);

  // Naam kiezen buiten de startpagina om (lege Mijn pagina 11 sep, trouwe-gast-
  // kaartje 16 sep): lokaal opslaan én meteen het profiel op de server zetten,
  // zodat het account niet pas na een herlaad ontstaat (useAuth deed dat pas
  // bij de volgende koude start).
  const bewaarNaam = (n) => {
    const naam = (n || "").trim();
    if (!naam) return;
    setUserName(naam);
    const rolNu = role || "leerling";
    try {
      localStorage.setItem("ls_user", JSON.stringify({ name: naam, level: userLevel || "", role: rolNu, schoolType: userSchoolType || "" }));
    } catch { /* lokaal opslaan is best-effort */ }
    if (!role) setRole(rolNu);
    // 27 okt 2026 (code-review koppelketen A2): na /koppelen komt hier de náám van het kind binnen; op het
    // toestel van een ingelogde ouder mag die het ouder-profiel op de server niet overschrijven.
    if (authUser?.id && !kindWisselActief() && !(role === "ouder" && rolNu !== "ouder")) {
      try { upsertProfile({ userId: authUser.id, displayName: naam, level: userLevel || "", role: rolNu, schoolType: userSchoolType || "" }); } catch { /* server is een extraatje */ }
    }
  };

  // Kliktocht 3 sep 2026: onthoud ook de vórige pagina, zodat schermen met
  // meerdere ingangen (voortgang, thuis-overzicht, maatje) terugkeren naar
  // waar je vandaan kwam i.p.v. altijd naar home.
  const vorigePageRef = useRef("home");
  useEffect(() => { vorigePageRef.current = pageRef.current; pageRef.current = page; }, [page]);
  // Mijn pagina: "Wie oefent er?" alleen bij binnenkomen, niet bij terugkomen van een pagina die je
  // vanaf Mijn pagina opende. Via de startpagina weer binnenkomen = opnieuw kiezen.
  const mijnTerugRef = useRef(false);
  useEffect(() => {
    const MIJN = ["mijn-pagina", "rapport", "meer"];   // de tabs Rapport en Meer horen bij Mijn pagina (stap 2, 26 okt 2026)
    if (page === "home") mijnTerugRef.current = false;
    else if (MIJN.includes(vorigePageRef.current) && !MIJN.includes(page)) mijnTerugRef.current = true;
  }, [page]);
  const terugNaarVorige = (toegestaan, standaard = "home") => setPage(toegestaan.includes(vorigePageRef.current) ? vorigePageRef.current : standaard);
  // Familie-tegels op Mijn pagina (Mark 1 okt 2026: "fix de terug-knop"): kwam je via een tegel, dan brengt
  // "← terug" op een Familie-pagina (die naar de hub of home wil) je terug naar Mijn pagina.
  const FAMILIE_PAGINAS = ["familie", "paraatheid", "oefenboekje", "diploma", "ouderkaart", "weekschema", "trots", "vonk"];
  const familieBronRef = useRef(null);
  // Ouderadvies-prototype: zonder vlag op dit apparaat gewoon naar home.
  useEffect(() => { if (page === "ouderadvies" && !ouderadviesZichtbaar()) setPage("home"); }, [page]);
  useEffect(() => { if (!FAMILIE_PAGINAS.includes(page)) familieBronRef.current = null; }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  const familieSetPage = (p) => {
    if ((p === "familie" || p === "home") && familieBronRef.current) { const t = familieBronRef.current; familieBronRef.current = null; setPage(t); return; }
    setPage(p);
  };

  // Profielen op dit apparaat (Mark 12 aug: "wisselen van profiel op de
  // persoonlijke pagina"): elke gebruikte naam komt in lk_namen; per naam
  // bewaren we groep/rol in lk_profiel:<naam> zodat een wissel meteen de
  // juiste pagina toont (broertje groep 4 ↔ zus groep 8 op één tablet).
  useEffect(() => {
    const n = (userName || "").trim();
    if (!n || n.toLowerCase() === "speler") return;
    try {
      // Samenvoegen (1 okt 2026): leeftijd/voorkeur uit de profielkaart ("Wie oefent er?") niet overschrijven.
      let oud = {}; try { oud = JSON.parse(localStorage.getItem(`lk_profiel:${n}`) || "{}") || {}; } catch { /* */ }
      localStorage.setItem(`lk_profiel:${n}`, JSON.stringify({ ...oud, level: userLevel || "", role: role || "", schoolType: userSchoolType || "" }));
      const lijst = JSON.parse(localStorage.getItem("lk_namen") || "[]").filter((x) => x !== n);
      lijst.unshift(n);
      localStorage.setItem("lk_namen", JSON.stringify(lijst.slice(0, 8)));
    } catch {}
  }, [userName, userLevel, role, userSchoolType]);

  const wisselProfiel = (naam) => {
    const n = (naam || "").trim();
    if (!n) return;
    // Kliktocht 3 sep: keert de ouder terug via de 🔁-wissel op /mijn (i.p.v. de
    // pill op de kind-home), dan moet de kind-wissel-bewaking óók uit — anders
    // blijven de profiel-schrijfacties van de ouder stil geblokkeerd.
    if (terugNaarOuder?.naam && n.toLowerCase() === terugNaarOuder.naam.toLowerCase()) {
      setTerugNaarOuder(null);
      try { localStorage.removeItem(TERUG_NAAR_OUDER_KEY); } catch { /* */ }
    }
    let p = {};
    try { p = JSON.parse(localStorage.getItem(`lk_profiel:${n}`) || "{}"); } catch {}
    // 27 okt 2026 (kliktest koppelketen): het Kwartier van vandaag stond per toestel, niet per naam —
    // een ander profiel zag "Je bent bezig: Rekenen … 5 gedaan" van zijn broer of zus. Bij wisselen weg.
    if (n.toLowerCase() !== (userName || "").trim().toLowerCase()) { try { stopKwartier(); } catch { /* */ } }
    setUserName(n);
    setUserLevel(p.level || "");
    setRole(p.role || "leerling");
    setUserSchoolType(p.schoolType || "");
    try { localStorage.setItem("ls_user", JSON.stringify({ name: n, level: p.level || "", role: p.role || "leerling", schoolType: p.schoolType || "" })); } catch {}
  };

  // ✏️ Huidige profiel HERNOEMEN (Mark 28 aug: "onder profiel mijn naam kunnen
  // veranderen") — anders dan wisselen: alle voortgang gaat mee. Lokaal
  // verhuizen alle per-naam sleutels (thema, goud, profiel, ...); ingelogd
  // hernoemt best-effort ook de servervoortgang + de ouder-koppeling.
  const hernoemProfiel = (nieuw) => {
    const n = (nieuw || "").trim();
    const oud = (userName || "").trim();
    if (!n || !oud || n === oud) return;
    try {
      const suffix = ":" + oud;
      const teVerhuizen = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.endsWith(suffix)) teVerhuizen.push(k);
      }
      for (const k of teVerhuizen) {
        const doel = k.slice(0, k.length - oud.length) + n;
        if (localStorage.getItem(doel) === null) {
          const waarde = localStorage.getItem(k);
          if (waarde !== null) localStorage.setItem(doel, waarde);
        }
        localStorage.removeItem(k);
      }
      const namen = JSON.parse(localStorage.getItem("lk_namen") || "[]");
      if (Array.isArray(namen)) {
        localStorage.setItem("lk_namen", JSON.stringify([...new Set(namen.map((x) => (x === oud ? n : x)))]));
      }
      localStorage.setItem("ls_user", JSON.stringify({ name: n, level: userLevel || "", role: role || "leerling", schoolType: userSchoolType || "" }));
    } catch { /* lokaal hernoemen is best-effort */ }
    setUserName(n);
    if (authUser && !authUser.is_anonymous) {
      upsertProfile({ userId: authUser.id, displayName: n, level: userLevel, role, schoolType: userSchoolType, vorigeNaam: oud });
    }
    if (authUser) renamePlayerData(authUser.id, oud, n);
    try { track("mijn_profiel_hernoem", {}); } catch { /* */ }
  };

  // 🗑️ Profiel VERWIJDEREN van dit apparaat (Mark 28 aug: "een kind kan niet
  // meer mee willen doen — rood kruisje onder de naam"). Spiegel van hernoemen:
  // wist alle per-naam-sleutels (`...:<naam>`) + haalt de naam uit lk_namen.
  // Bewust lokaal: een ingelogd Google-account blijft bestaan (daarvoor is de
  // AVG-knop "Verwijder al mijn data" op de ouder-pagina). Verwijder je het
  // profiel dat NÚ actief is, dan wisselen we naar een ander profiel — of we
  // vallen terug op een schone start als er geen profiel meer over is.
  const verwijderProfiel = (naam) => {
    const doel = (naam || "").trim();
    if (!doel) return;
    try {
      const suffix = ":" + doel;
      const teWissen = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.endsWith(suffix)) teWissen.push(k);
      }
      teWissen.forEach((k) => localStorage.removeItem(k));
      const namen = JSON.parse(localStorage.getItem("lk_namen") || "[]").filter((x) => x !== doel);
      localStorage.setItem("lk_namen", JSON.stringify(namen));
      if (doel === (userName || "").trim()) {
        const ander = namen.find((x) => x && x.toLowerCase() !== "speler");
        if (ander) {
          wisselProfiel(ander);
        } else {
          setUserName("");
          setUserLevel("");
          setRole("leerling");
          setUserSchoolType("");
          try { localStorage.removeItem("ls_user"); } catch { /* */ }
        }
      }
    } catch { /* lokaal verwijderen is best-effort */ }
    try { track("mijn_profiel_verwijder", {}); } catch { /* */ }
  };

  // OBLITERATOR-naam → userName. De game dispatcht "obliterator-naam-update"
  // zodra een anonieme speler (geen login) een naam invult. Zonder deze listener
  // bleef de score als "Speler" opgeslagen i.p.v. de ingevulde naam
  // (Mark-bug 2026-06-05). Ook bij mount uit localStorage ophalen.
  useEffect(() => {
    try {
      const stored = (localStorage.getItem("obliterator-naam") || "").trim();
      if (stored) setUserName((prev) => (!prev || prev.toLowerCase() === "speler" ? stored : prev));
    } catch {}
    const onNaam = (e) => { const n = (e.detail || "").trim(); if (n) setUserName(n); };
    window.addEventListener("obliterator-naam-update", onNaam);
    return () => window.removeEventListener("obliterator-naam-update", onNaam);
  }, []);

  // OBLITERATOR-score-vangnet (Mark-bug 2026-06-05: "6 speelden, ik zie 1 score").
  // Een score die bij game-over faalt te uploaden (flaky verbinding) wordt lokaal
  // gequeued en synct normaal pas als het kind het SPEL heropent. Hier flushen we
  // de queue al bij elke app-start (welke pagina dan ook) + zodra de verbinding
  // terugkomt, zodat vastgelopen scores veel sneller alsnog meetellen.
  useEffect(() => {
    flushPendingScores().catch(() => {});
    const opOnline = () => { flushPendingScores().catch(() => {}); };
    window.addEventListener("online", opOnline);
    return () => window.removeEventListener("online", opOnline);
  }, []);

  useEffect(() => { try { localStorage.setItem("ls_quizzes", JSON.stringify(quizzes)); } catch {} }, [quizzes]);

  // Cross-device quiz-sync: zodra we weten wie de ingelogde leerkracht is,
  // halen we al z'n eerder opgeslagen quizzes uit Supabase. Mergen met de
  // lokale lijst zodat een quiz die op telefoon is gemaakt ook op laptop
  // verschijnt onder 'Mijn opgeslagen toetsen'. Dedupliceert op id.
  useEffect(() => {
    if (!authUser?.id) return;
    let cancelled = false;
    loadQuizzesByCreator(authUser.id).then((remoteQuizzes) => {
      if (cancelled || !remoteQuizzes.length) return;
      setQuizzes((prev) => {
        const byId = new Map();
        [...prev, ...remoteQuizzes].forEach((q) => { if (q?.id) byId.set(q.id, q); });
        return Array.from(byId.values()).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      });
    });
    return () => { cancelled = true; };
  }, [authUser?.id]);
  useEffect(() => { try { localStorage.setItem("ls_progress", JSON.stringify(studentProgress)); } catch {} }, [studentProgress]);
  useEffect(() => { try { localStorage.setItem("ls_leaderboard", JSON.stringify(leaderboard)); } catch {} }, [leaderboard]);
  useEffect(() => { try { localStorage.setItem("ls_classes", JSON.stringify(classes)); } catch {} }, [classes]);

  // Sync van Supabase leaderboard naar lokale studentProgress: zorgt dat
  // levels/voortgang weer verschijnen na herinstall of domein-migratie
  // (localStorage is per-origin; Supabase user_id overleeft). Pakt ook
  // legacy-rijen waar user_id NULL is en player_name de huidige naam is —
  // voor data van vóór de anonymous-session-rollout (oude studiebol.online).
  useEffect(() => {
    let cancelled = false;
    const naam = (userName || "").trim();
    if (!authUser?.id && naam.length < 2) return;
    loadLeaderboardForPlayer({ userId: authUser?.id, playerName: naam, limit: 500 })
      .then((data) => {
        if (cancelled) return;
        if (data.length === 0) return;
        // Gedeeld toestel (2 sep 2026): de uid-query haalt álle rijen van dit
        // account op — ook die van de ouder of een broertje dat onder dezelfde
        // login speelde. Alleen rijen houden die bij déze naam horen (naam
        // case-insensitief) of bij de koppeling van deze naam (link_id).
        const naamLower = naam.toLowerCase();
        const eigenLinkId = linkIdVoor(naam);
        const vanDezeNaam = naam.length < 2 ? data : data.filter((r) =>
          (r.player_name || "").trim().toLowerCase() === naamLower || (eigenLinkId && r.link_id === eigenLinkId)
        );
        if (vanDezeNaam.length === 0) return;
        // player wordt op huidige userName gezet zodat downstream filters
        // (`p.player === userName`, case-sensitive) altijd matchen — ook als
        // r.player_name afwijkt in casing.
        const remoteResults = vanDezeNaam.map((r) => ({
          id: r.id,
          player: (userName || r.player_name || "").trim() || r.player_name,
          quizId: r.quiz_id,
          subject: r.subject,
          level: r.level,
          topic: r.topic || null,
          title: r.title || null,
          citoId: r.cito_id || null,
          citoGroep: r.cito_groep || null,
          score: r.score,
          total: r.total,
          percentage: r.percentage,
          timeTaken: r.time_taken,
          answers: [],
          questions: [],
          completedAt: r.completed_at,
        }));
        setStudentProgress((prev) => {
          const key = (p) => `${p.completedAt}|${p.subject}|${p.level}|${p.score}|${p.total}`;
          const seen = new Set(prev.map(key));
          const additions = remoteResults.filter((r) => !seen.has(key(r)));
          if (additions.length === 0) return prev;
          return [...prev, ...additions];
        });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [authUser?.id, userName]);

  // Als er een code in de URL staat en die niet lokaal bestaat → haal op uit Supabase en start direct
  useEffect(() => {
    if (!pendingCode) return;
    const localQuiz = quizzes.find((q) => q.code.toUpperCase() === pendingCode.toUpperCase());
    if (localQuiz) return; // al lokaal aanwezig
    findQuizByCode(pendingCode).then((quiz) => {
      if (!quiz) {
        alert(`❌ Toets met code "${pendingCode}" niet gevonden.\n\nVraag de leerkracht om een nieuwe link te sturen.`);
        setPendingCode("");
        return;
      }
      // Takenlijst (Brian) via deeplink → toon het takenlijst-scherm.
      if (isTakenlijst(quiz)) { setActiveTakenlijst(quiz); setPendingCode(""); setPage("takenlijst"); return; }
      setCurrentQuiz(quiz);
      setPendingCode("");
      // Lees naam direct uit localStorage om stale closure te vermijden
      let hasUser = false;
      try { const u = localStorage.getItem("ls_user"); if (u) { const d = JSON.parse(u); hasUser = !!d.name; } } catch {}
      setPage("home"); // altijd eerst homepage tonen, niet automatisch starten
    });
  }, [pendingCode, quizzes]);

  const trialDaysLeft = (() => {
    if (!subscription?.trial_started_at) return null;
    const started = new Date(subscription.trial_started_at);
    const diff = 30 - Math.floor((Date.now() - started.getTime()) / 86400000);
    return diff > 0 ? diff : 0;
  })();
  // 2 okt 2026 (Mark): scholen gratis — gegarandeerd t/m 2031. Leerkrachten
  // krijgen alles voor de klas (onbeperkt toetsen, eigen schoollogo) zonder
  // licentie; de oude toets-limiet (FREE_QUIZ_LIMIT) geldt niet meer.
  const isTeacherPro = true;
  const quizLimitReached = false;

  const createQuiz = (quiz) => {
    const newQuiz = {
      ...quiz,
      id: Date.now().toString(),
      code: generateCode(),
      createdAt: new Date().toISOString(),
      players: [],
      ...(authUser?.id ? { createdBy: authUser.id } : {}),
    };
    setQuizzes((prev) => [...prev, newQuiz]);
    // Sla op in Supabase zodat leerlingen via de link kunnen joinen.
    // `created_by` koppelt de quiz aan de ingelogde leerkracht zodat 'ie
    // 'm op andere apparaten kan terugzien onder "Mijn opgeslagen toetsen".
    saveQuiz({ id: newQuiz.id, code: newQuiz.code, quiz: newQuiz, userId: authUser?.id }).then(({ error }) => {
      if (error) alert(`❌ Quiz opslaan mislukt: ${error.message}\n\nDeel de link nog niet — leerlingen kunnen de quiz dan niet vinden.`);
    });
    return newQuiz;
  };

  const startGame = async (quiz, mode) => {
    let questions = [];

    // Use pre-generated questions if available (teacher quiz → all students get same questions)
    if (quiz.preGeneratedQuestions && quiz.preGeneratedQuestions.length > 0) {
      questions = quiz.preGeneratedQuestions;
    } else {
      const hasTopic = quiz.topic && quiz.topic.trim().length > 0;
      const hasTextbook = !!quiz.textbook?.bookName;
      const hasPredefinedTopicQuestions = hasTopic && (TOPIC_QUESTIONS[quiz.topic.toLowerCase()] || []).length > 0;

      const hasSampleQuestions = (SAMPLE_QUESTIONS[quiz.subject]?.[quiz.level] || []).length > 0;
      const hasSubjectTopicQuestions = !hasTopic && (TOPIC_QUESTIONS[quiz.subject?.toLowerCase()] || []).length > 0;
      const playedKey = `played_${quiz.subject}_${quiz.level}`;
      // Audit 16-07: geblokkeerde storage (school-Chromebook-policy, webview)
      // gooide hier een exception waardoor de quiz stil nooit startte.
      let playCount = 0;
      try { playCount = parseInt(localStorage.getItem(playedKey) || "0", 10); } catch {}
      const questionsPerRound = quiz.questionCount || 10;
      const standardPoolSize = (SAMPLE_QUESTIONS[quiz.subject]?.[quiz.level] || []).length;
      const hasExhaustedPool = hasSampleQuestions && (playCount * questionsPerRound >= standardPoolSize);
      const useAIThisRound = (hasTopic && !hasPredefinedTopicQuestions) || hasTextbook || (!hasSampleQuestions && !hasSubjectTopicQuestions && !hasPredefinedTopicQuestions) || hasExhaustedPool;
      if (useAIThisRound && quiz.useAI !== false) {
        const poolCount = quiz.questionCount || 8;
        const topicKey = quiz.topic || null;
        const textbookKey = buildTextbookKey(quiz.textbook);

        // Stap 0: handgeschreven schoolboek-vragen (audit 2 — Mark wenste
        // hardcoded vragen per PO-boek/hoofdstuk). Cascade vóór de AI-pool:
        // als er ≥ poolCount/2 hardcoded vragen voor dit boek+hoofdstuk
        // zijn → gebruik die. Geen AI-call, geen pool-roundtrip.
        const handgeschreven = getTextbookQuestions({
          bookId: quiz.textbook?.bookId,
          chapterIdx: quiz.textbook?.chapterNum,
          count: poolCount,
        });
        if (handgeschreven.length >= Math.max(3, Math.ceil(poolCount / 2))) {
          questions = handgeschreven;
        } else {

        // Stap 1: probeer eerst de gedeelde vragenbank (eerder gegenereerde
        // AI-vragen). Scheelt een AI-call als er genoeg variatie in pool zit.
        const poolRows = await fetchPoolQuestions(quiz.subject, quiz.level, topicKey, textbookKey, poolCount);
        const MIN_POOL_FOR_REUSE = poolCount * 2; // pas hergebruiken bij voldoende variatie
        if (poolRows.length >= MIN_POOL_FOR_REUSE) {
          questions = shuffle(poolRows.map(poolRowToQuestion)).slice(0, poolCount);
        } else {
          // Stap 2: pool te klein — val terug op AI-generatie
          // 6 nov 2026 (poort aan): de oude "max 5 AI-quiz-sessies per dag, daarna naar de pro-pagina"
          // is weg — oefenen is gratis zonder daglimiet (belofte t/m 2031). We tellen alleen nog mee.
          const isProUser = isLaunchPromoActive() || (subscription?.tier && subscription.tier !== "free");
          if (!isProUser) {
            try {
              const today = new Date().toISOString().split("T")[0];
              const aiUsage = JSON.parse(localStorage.getItem("ls_ai_usage") || '{"date":"","count":0}');
              const todayCount = aiUsage.date === today ? aiUsage.count : 0;
              localStorage.setItem("ls_ai_usage", JSON.stringify({ date: today, count: todayCount + 1 }));
            } catch {}
          }
          abortControllerRef.current = new AbortController();
          setLoading(true);
          setLoadingMode(hasTextbook ? "textbook" : "self");
          try {
            questions = await fetchAIQuestions(quiz.subject, quiz.level, poolCount, quiz.textbook || null, quiz.topic || null, abortControllerRef.current.signal);
            // Stap 3 (gewijzigd audit 16-07): de pool wordt server-side gevuld
            // in api/generate-questions.js — client-schrijfrecht is ingetrokken
            // (data-poisoning: iedereen kon foute answer-indexen inschieten).
          } catch (err) {
            setLoading(false);
            if (abortControllerRef.current?.signal.aborted) return;
            const isOffline = !navigator.onLine || err.message?.includes("fetch") || err.message?.includes("network") || err.message?.includes("Failed to fetch");
            // Val eventueel terug op pool-vragen ook al is het onder het minimum — beter dan niks
            if (poolRows.length > 0) {
              questions = shuffle(poolRows.map(poolRowToQuestion)).slice(0, poolCount);
            }
            if (!questions?.length && hasTopic && !isOffline) {
              alert(`❌ Kon geen vragen maken over "${quiz.topic}".\n\nFoutmelding: ${err.message}\n\nProbeer het zo nog eens.`);
              return;
            }
            console.warn("AI fout, terugval op standaardvragen:", err.message);
          }
          setLoading(false);
          if (abortControllerRef.current?.signal.aborted) return;
        }
        } // einde else-branch handgeschreven-fallback
      }

      if (questions.length === 0) {
        const subjectQuestions = SAMPLE_QUESTIONS[quiz.subject]?.[quiz.level]
          || (quiz.topic ? TOPIC_QUESTIONS[quiz.topic.toLowerCase()] : null)
          || TOPIC_QUESTIONS[quiz.subject?.toLowerCase()]
          || [];
        questions = shuffle(subjectQuestions).slice(0, quiz.questionCount || 20);
      }
      if (questions.length === 0) {
        setLoading(false);
        alert("⚠️ Kon geen vragen laden. Controleer je internetverbinding en probeer opnieuw.");
        return;
      }
    }
    // Shuffle antwoordopties zodat het correcte antwoord willekeurig verdeeld is over A/B/C/D
    //
    // Audit 3 QA bug #2: vragen met positie-refererende opties ('all of the
    // above', 'alle bovenstaande', 'geen van bovenstaande', 'beide' etc.)
    // mogen NIET geshuffled worden — als 'alle bovenstaande' optie A wordt,
    // verwijst de tekst naar niets en is de vraag logisch onmogelijk.
    const REFERS_TO_POSITION = /\b(?:above|below|bovenstaand|onderstaand|vorige opties?|alle vorige|none of the above|all of the above|geen van bovenst|alle bovenst|beide bovenstaande)\b/i;
    questions = questions.map((q) => {
      if (!q.options || q.options.length < 2) return q;
      const correctText = q.options[q.answer];
      // Verwijder duplicaten (behoud correct antwoord altijd).
      // HOOFDLETTERGEVOELIG (fix kindertest 12 jul): bij spelling-/hoofdletter-/
      // leesteken-vragen verschillen de opties ALLEEN in schrijfwijze (bv. "mijn…"
      // vs "Mijn…"). Een lowercase-dedup sloeg die plat tot 1 optie en markeerde
      // het foute antwoord als juist. Alleen exact-identieke opties (na trim)
      // gelden nu als duplicaat.
      const seen = new Set();
      const deduped = q.options.filter((opt) => {
        const key = String(opt).trim();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      // QA bug #4 (audit 3): correct antwoord kan zijn weggededupliceerd.
      // Detecteer + log; we kunnen er weinig aan doen behalve oorspronkelijke
      // volgorde behouden zodat de vraag tenminste consistent blijft.
      const correctStillThere = deduped.some(
        (opt) => String(opt).trim() === String(correctText).trim()
      );
      if (!correctStillThere) {
        // eslint-disable-next-line no-console
        console.warn("[quiz] correct antwoord verdween door dedupe:", q.q);
        return q; // gebruik origineel, niet geshuffled
      }
      // QA bug #2: skip shuffle bij positie-refererende opties.
      const heeftPositieReferentie = deduped.some((opt) => REFERS_TO_POSITION.test(String(opt)));
      if (heeftPositieReferentie) {
        return { ...q, options: deduped, answer: deduped.findIndex(
          (opt) => String(opt).trim() === String(correctText).trim()
        ) };
      }
      const shuffled = [...deduped];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return { ...q, options: shuffled, answer: shuffled.findIndex(
        (opt) => String(opt).trim() === String(correctText).trim()
      ) };
    });
    // Audit 16-07: QuotaExceeded/geblokkeerde storage mag de quiz-start nooit
    // tegenhouden — de teller is optioneel comfort, geen vereiste.
    try {
      const prevCount = parseInt(localStorage.getItem(`played_${quiz.subject}_${quiz.level}`) || "0", 10);
      localStorage.setItem(`played_${quiz.subject}_${quiz.level}`, String(prevCount + 1));
    } catch {}
    // quiz_id op alle quiz-events (dagrapport-agent 7 aug): zonder dit is de
    // funnel start→afronden niet per poging te volgen — de "10% completion"
    // bleek 25× een herstartte 50-vragen-Toets-simulatie in één sessie.
    track("quiz_started", { quiz_id: quiz.id, subject: quiz.subject, level: quiz.level, mode, questions_count: questions.length, has_topic: !!(quiz.topic), has_textbook: !!(quiz.textbook?.bookName) });
    setGameState({ quiz, mode, questions, currentQ: 0, score: 0, answers: [], timePerQuestion: quiz.timePerQuestion != null ? quiz.timePerQuestion : 20, startedAt: Date.now() });
    setPage("play");
  };

  // Start een geparseerd oud examen als interactieve quiz. Vragen krijgen
  // een 'bronTekst' veld als ze refereren naar een tekst in de bijlage,
  // zodat PlayQuiz die boven de vraag kan tonen.
  const startExamenQuiz = async (examen) => {
    const { prepareExamenQuestions, getExamenQuiz } = await import("./data/examenQuizzes/index.js");
    const questions = prepareExamenQuestions(examen.id);
    const quizMeta = getExamenQuiz(examen.id);
    if (!questions || questions.length === 0) {
      alert("⚠️ Dit examen is nog niet als speelbare quiz beschikbaar.");
      return;
    }
    track("examen_quiz_started", { examen_id: examen.id, vak: examen.vak, jaar: examen.jaar, questions_count: questions.length });
    const quiz = {
      id: `examen-${examen.id}`,
      subject: examen.vak,
      level: examen.niveau,
      title: `${examen.titel} - tijdvak ${examen.tijdvak} ${examen.jaar}`,
      timePerQuestion: 0, // geen tijdsdruk: dit zijn lees-vragen
      examenSource: examen.id,
      mcCount: questions.length,
      totalCount: (quizMeta?.questions?.length || 0) + (quizMeta?.skipped?.length || 0),
    };
    setGameState({ quiz, mode: "examen", questions, currentQ: 0, score: 0, answers: [], timePerQuestion: 0, startedAt: Date.now() });
    setPage("play");
  };

  // Proef-toets-modus voor Doorstroomtoets G8 onderdelen: 30 random vragen
  // uit het oefen-pool, examen-modus (geen hints/uitlegPad). Spoor 1
  // Doorstroomtoets-content-doel zit op 99%, dit is de feature die de pool
  // verzilvert.
  const startProefToets = async (leerpadId, aantal = 30) => {
    const { buildProefToets } = await import("./features/practice/buildProefToets.js");
    try {
      const { quiz, questions } = await buildProefToets({ leerpadId, aantal });
      track("proeftoets_started", { leerpad_id: leerpadId, vragen: questions.length });
      setGameState({ quiz, mode: "examen", questions, currentQ: 0, score: 0, answers: [], timePerQuestion: 0, startedAt: Date.now() });
      setPage("play");
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("[proeftoets] kan niet starten:", e);
      alert("⚠️ Proef-toets kon niet starten. Probeer later opnieuw.");
    }
  };

  // Topic-quiz (Mark wens 2026-05-18): één onderwerp = één pad, oefen-modus
  // met hints + uitlegPad. Aangeroepen vanuit TopicPicker — primaire route
  // voor de "🔍 Per onderwerp"-knop in TextbookQuiz vakkengrid.
  const startTopicQuiz = async (pathId) => {
    const { buildTopicQuiz } = await import("./features/practice/buildTopicQuiz.js");
    try {
      const { quiz, questions } = await buildTopicQuiz({ pathId });
      track("topic_quiz_started", { path_id: pathId, vragen: questions.length });
      setGameState({ quiz, mode: "self", questions, currentQ: 0, score: 0, answers: [], timePerQuestion: 0, startedAt: Date.now() });
      setPage("play");
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("[topic-quiz] kan niet starten:", e);
      alert("⚠️ Onderwerp-quiz kon niet starten. Probeer later opnieuw.");
    }
  };

  // Examen-mix per vak (Mark wens 2026-05-18): alle examen-vragen over alle
  // jaren+tijdvakken samen, gerandomiseerd, in examen-modus. Geeft volume
  // (~40-50 vragen) voor authentieke eind-examen-voorbereiding.
  const startExamenMix = async (subject) => {
    const { buildExamenMix } = await import("./features/practice/buildExamenMix.js");
    try {
      const { quiz, questions } = await buildExamenMix({ subject });
      track("examen_mix_started", { subject, vragen: questions.length });
      setGameState({ quiz, mode: "examen", questions, currentQ: 0, score: 0, answers: [], timePerQuestion: 0, startedAt: Date.now() });
      setPage("play");
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("[examen-mix] kan niet starten:", e);
      alert("⚠️ Examen-mix kon niet starten. Probeer later opnieuw.");
    }
  };

  const finishGame = (finalState) => {
    SoundEngine.play("celebrate");
    const result = {
      id: Date.now().toString(), player: userName, quizId: finalState.quiz.id,
      subject: finalState.quiz.subject, level: finalState.quiz.level,
      topic: finalState.quiz.topic || null,
      title: finalState.quiz.title || null,
      citoId: finalState.quiz.citoId || null, citoGroep: finalState.quiz.citoGroep || null,
      score: finalState.score, total: finalState.questions.length,
      percentage: Math.round((finalState.score / finalState.questions.length) * 100),
      timeTaken: Math.round((Date.now() - finalState.startedAt) / 1000),
      answers: finalState.answers, questions: finalState.questions, completedAt: new Date().toISOString(),
    };
    setResults((prev) => [...prev, result]);
    setStudentProgress((prev) => [...prev, result]);
    setLeaderboard((prev) => {
      const updated = [...prev, { player: userName, score: result.score, total: result.total, percentage: result.percentage, subject: result.subject, level: result.level, topic: result.topic, title: result.title, date: result.completedAt, timeTaken: result.timeTaken }];
      return updated.sort((a, b) => b.percentage - a.percentage || (a.timeTaken || 9999) - (b.timeTaken || 9999) || b.total - a.total || b.score - a.score).slice(0, 50);
    });
    // Hall of Fame: top 5 per vak+niveau opslaan met vragen (lokaal + Supabase)
    if (result.percentage === 100) {
      // Lokaal opslaan
      try {
        const hofKey = `${result.subject}-${result.level}`;
        const hof = JSON.parse(localStorage.getItem("ls_hof") || "{}");
        const entries = hof[hofKey] || [];
        entries.push({ player: userName, percentage: 100, timeTaken: result.timeTaken, completedAt: result.completedAt, questions: result.questions });
        entries.sort((a, b) => (a.timeTaken || 9999) - (b.timeTaken || 9999));
        hof[hofKey] = entries.slice(0, 5);
        localStorage.setItem("ls_hof", JSON.stringify(hof));
        setHallOfFame({ ...hof });
      } catch {}
      // Supabase opslaan + top 5 bewaken
      recordPerfectScore({
        subject: result.subject,
        level: result.level,
        playerName: userName,
        timeTaken: result.timeTaken,
        completedAt: result.completedAt,
        questions: result.questions,
      });
    }
    track("quiz_completed", { quiz_id: result.quizId, subject: result.subject, level: result.level, score_pct: result.percentage, score: result.score, total: result.total, duration_sec: result.timeTaken });
    // Globaal scorebord — alleen inserten als er een echte naam is (geen lege/whitespace)
    const naamSchoon = (userName || "").trim();
    if (naamSchoon.length >= 2) {
      insertLeaderboardEntry({
        player_name: naamSchoon,
        user_id: authUser?.id || null,
        subject: result.subject,
        level: result.level,
        topic: result.topic || null,
        title: result.title || null,
        score: result.score,
        total: result.total,
        percentage: result.percentage,
        quiz_id: result.quizId || null,
        time_taken: result.timeTaken,
        cito_id: result.citoId || null,
        cito_groep: result.citoGroep || null,
        detail: quizDetail(result),
      });
    } else {
      track("leaderboard_skipped_no_name", { subject: result.subject, level: result.level });
      // Warmste vang-moment (idee #16): score kon niet op het scorebord →
      // KwartierVangnet-kaart mag op de results-pagina om een naam vragen.
      setVangnetTrigger(Date.now());
    }

    // Streak + voortgang opslaan
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
    if (authUser) {
      insertProgress({
        userId: authUser.id,
        subject: result.subject,
        level: result.level,
        score: result.score,
        total: result.total,
        percentage: result.percentage,
      });
      getStreakInfo(authUser.id).then((pd) => {
        const newStreak = pd?.last_played_date === today ? (pd.streak_days || 1) : pd?.last_played_date === yesterday ? (pd.streak_days || 0) + 1 : 1;
        setStreak(newStreak);
        updateStreak({ userId: authUser.id, streak: newStreak, date: today });
      });
    } else {
      try {
        const saved = JSON.parse(localStorage.getItem("ls_streak") || '{"streak":0,"last":""}');
        const newStreak = saved.last === today ? saved.streak : saved.last === yesterday ? saved.streak + 1 : 1;
        setStreak(newStreak);
        localStorage.setItem("ls_streak", JSON.stringify({ streak: newStreak, last: today }));
      } catch {}
    }
    setGameState(null);
    // NIET setCurrentQuiz(null) hier (Fable-review 2 sep 2026): ResultsPage
    // bouwt "Nog een keer", "5 vragen erbij", "Volgende tafel", "Terug" en
    // het Toets-vervolgblok op currentQuiz. Sinds 23 mrt werd hij hier gewist,
    // waardoor al die knoppen naar student-home vielen. Een nieuwe quiz zet
    // hem sowieso opnieuw.
    setPage("results");
  };

  return (
    <div
      className="app-shell"
      style={{ ...styles.app, paddingBottom: BOTTOMNAV_PAGES.has(page) ? 70 : 0 }}
    >
      <style>{fonts}</style>
      {onbekendPad && (
        <div role="status" style={{ position: "fixed", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 3000, maxWidth: "92vw", background: "#1a2540", border: "1px solid rgba(255,213,79,0.5)", borderRadius: 12, padding: "10px 14px", display: "flex", gap: 10, alignItems: "center", fontFamily: "var(--font-body)", fontSize: 13, color: "#fff", boxShadow: "0 6px 24px rgba(0,0,0,0.4)" }}>
          <span>🧭 Die pagina bestaat niet (<code style={{ opacity: 0.8 }}>{onbekendPad}</code>). Je bent nu op de startpagina.</span>
          <button onClick={() => setOnbekendPad(null)} style={{ background: "#ffd54f", color: "#1a1a2e", border: "none", borderRadius: 8, padding: "6px 10px", fontWeight: 800, cursor: "pointer" }}>Oké</button>
        </div>
      )}

      {/* WCAG 2.4.1: skip-link voor toetsenbord-/screenreader-gebruikers
          (audit-2 v2 a11y-agent). Verschijnt alleen tijdens Tab-focus. */}
      <a href="#main-content" className="skip-link">
        Spring naar hoofdinhoud
      </a>

      {/* Auto-update banner — toont wanneer nieuwe SW geïnstalleerd is */}
      <UpdateBanner />

      {/* AVG art. 8 age-gate: verschijnt nu pas bij account-aanmaken (login),
          niet meer als entree-muur. Vrij rondkijken/oefenen = geen data, dus
          geen toestemming nodig. Na consent → de bewaarde login-actie uitvoeren. */}
      <AgeGate
        open={!!pendingLogin}
        onConsent={() => { const fn = pendingLogin; setPendingLogin(null); fn?.(); }}
        onClose={() => setPendingLogin(null)}
      />

      {/* Offline banner */}
      {isOffline && (
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999, background: "#b71c1c", color: "#fff", textAlign: "center", padding: "8px 16px", fontSize: 13, fontFamily: "'Fredoka', sans-serif", fontWeight: 700 }}>
          📵 Geen internet — je kunt nog oefenen met standaardvragen
        </div>
      )}

      {/* Loading overlay */}
      {loading && (
        <LoadingOverlay mode={loadingMode} onCancel={() => {
          abortControllerRef.current?.abort();
          setLoading(false);
        }} />
      )}

      {/* Suspense voor lazy-loaded pages (P1.4 — bundle splitsen).
          PageLoader is een subtiele dunne balk bovenaan; eerder gebruikten
          we LoadingOverlay (fullscreen zwart) wat eruitzag als crash bij
          elke korte chunk-fetch.
          <main> + tabIndex=-1 voor skip-link landing (a11y-audit). */}
      <main id="main-content" tabIndex={-1} style={{ outline: "none" }}>
      {OEFENPAGINAS.has(page) && <div style={{ padding: "0 12px" }}><KwartierTreden /></div>}
      <Suspense fallback={<PageLoader />}>
      {/* Social-deep-link /v/<id> → directe vraag-landing (Mark's trechter). */}
      {page === "vraag" && (
        <DeepVraag
          id={parseVraagId(location.pathname)}
          setPage={setPage}
          onOpenLeerpad={(pid) => { setActiveLearnPathId(pid); setActiveLearnStepIdx(0); setPage("learn-path"); }}
        />
      )}
      {/* /vandaag — vaste funnel-URL die altijd de vraag-van-de-dag toont
          (deelbaar op social; rouleert per dag door de /v/-pool). */}
      {page === "vandaag" && (
        <DeepVraag
          actueelEerst
          id={vraagVanVandaagId()}
          setPage={setPage}
          onOpenLeerpad={(pid) => { setActiveLearnPathId(pid); setActiveLearnStepIdx(0); setPage("learn-path"); }}
        />
      )}
      {page === "learn-path" && activeLearnPathId && (
        // key dwingt remount bij pad-wissel (B0.1, 7-bots-review): zonder key
        // bleef stepIdx/mode van het vorige pad staan → crash op step.title
        // als het nieuwe pad minder stappen heeft.
        <LearnPath
          key={activeLearnPathId}
          pathId={activeLearnPathId}
          initialStepIdx={activeLearnStepIdx}
          userName={userName || "Speler"}
          authUser={authUser}
          onBack={() => {
            // Park-meetlat (samenhang-plan 2 sep 2026): terug in het park ná een les.
            if (learnPathReturnPage === "zoo") { try { track("park_les_terug", { pad: activeLearnPathId }); } catch { /* */ } }
            setPage(learnPathReturnPage || "home");
          }}
          onHome={goHome}
          onPickPath={(id, stepIdx) => {
            setActiveLearnPathId(id);
            // B2.5 (7-bots-review): examRefs uit AllDone geven de stap van de
            // oorspronkelijke examenvraag mee — leerling landt dan op "snap je
            // 'm nu wel?" i.p.v. op vraag 1 van het examen-pad.
            setActiveLearnStepIdx(typeof stepIdx === "number" ? stepIdx : 0);
          }}
        />
      )}
      {page === "learn-paths-hub" && (
        <LearnPathsHub
          userName={userName || "Speler"}
          authUser={authUser}
          userRole={role}
          userSchoolType={userSchoolType}
          userLevel={
            userLevel && /^\d+$/.test(String(userLevel))
              ? (userSchoolType ? `klas${userLevel}` : `groep${userLevel}`)
              : userLevel
          }
          filterSubject={learnFilterSubject}
          niveauOverride={learnNiveauOverride}
          initialSearch={learnInitialSearch}
          onOpenTextbook={(subject, bookId) => { setPendingTextbookSubject(subject); setPendingTextbookBook(bookId || null); setPage("textbook"); }}
          onPickPath={(id) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("learn-paths-hub");
            setPage("learn-path");
          }}
          onPickCurriculum={(id) => {
            setActiveCurriculumId(id);
            setPage("curriculum");
          }}
          klaarzetVoor={klaarzetVoor}
          onKlaarzetKlaar={() => { const terug = learnHubReturnPage; setKlaarzetVoor(null); setLearnFilterSubject(null); setLearnHubReturnPage("home"); setPage(terug); }}
          onBack={() => { setKlaarzetVoor(null); setLearnFilterSubject(null); setPage(learnHubReturnPage); setLearnHubReturnPage("home"); }}
          onHome={() => { setKlaarzetVoor(null); setLearnFilterSubject(null); goHome(); }}
        />
      )}
      {page === "my-mastery" && (() => {
        // P1.10 deel 2b: ouder-zicht via URL ?leerling=Sara — alleen lezen.
        const params = new URLSearchParams(location.search);
        const viewedPlayer = (params.get("leerling") || "").trim() || null;
        return (
          <MyMastery
            userName={userName}
            viewedPlayer={viewedPlayer}
            onPickPath={(id) => {
              setActiveLearnPathId(id);
              setActiveLearnStepIdx(null);
              setLearnPathReturnPage("my-mastery");
              setPage("learn-path");
            }}
            onBack={() => terugNaarVorige(["mijn-pagina", "student-home", "teacher-home"])}
            onHome={goHome}
          />
        );
      })()}
      {/* Lege staat /mijn (Mark 11 sep 2026): de pagina stuurde een bezoeker
          zónder naam weg naar de startpagina, zonder knop of link. Nu kan hij
          hier zelf starten — oefenen eerst, naam pas als hij die heeft. */}
      {/* 🧒 Stap 2 eenvoud (26 okt 2026): de tabs Rapport en Meer zijn hetzelfde onderdeel met een ander scherm —
          zelfde gegevens, zelfde kop, geen herladen bij het wisselen van tab. */}
      {(page === "mijn-pagina" || page === "rapport" || page === "meer") && (
        <MijnPagina
          key={userName || "geen-naam"}
          scherm={page === "mijn-pagina" ? "begin" : page}
          userName={userName}
          userSchoolType={userSchoolType}
          userLevel={
            userLevel && /^\d+$/.test(String(userLevel))
              ? (userSchoolType ? `klas${userLevel}` : `groep${userLevel}`)
              : userLevel
          }
          streak={streak}
          subscription={subscription}
          userRole={role}
          authUser={authUser}
          onOuderDashboard={() => setPage("ouder-dashboard")}
          onStartKwartier={() => setPage("start-kwartier")}
          onNaamInvullen={bewaarNaam}
          onKlaarzetten={startKlaarzetten}
          onHierOefenen={hierOefenen}
          onUpgrade={() => setPage("pro")}
          onLogin={loginWithConsent}
          onLeerkrachtHome={() => setPage("teacher-home")}
          onLeerkrachtActie={(p) => setPage(p === "create-quiz" && quizLimitReached ? "pro" : p)}
          onWisselProfiel={wisselProfiel}
          onHernoem={hernoemProfiel}
          onVerwijderProfiel={verwijderProfiel}
          onPraatMaatje={() => setPage("maatje")}
          onOpenHub={(p) => setPage(p)}
          onSetRole={(nieuweRol) => {
            // Rol wisselen op Mijn pagina (Mark 13 aug: "ook kunnen wisselen
            // naar leraar of ouder, niet alleen van naam"). Zelfde pad als
            // groep-wissel: state + ls_user + profiel + Supabase blijven gelijk,
            // zodat een profielwissel later de juiste rol terugzet.
            setRole(nieuweRol);
            try { localStorage.setItem("ls_user", JSON.stringify({ name: userName, level: userLevel, role: nieuweRol, schoolType: userSchoolType || "" })); } catch { /* */ }
            if (authUser) upsertProfile({ userId: authUser.id, displayName: userName, level: userLevel, role: nieuweRol, schoolType: userSchoolType || "", rolBewust: true });
            track("rol_gewijzigd", { via: "mijn", rol: nieuweRol });
          }}
          onSetLevel={(keuze) => wijzigNiveau(keuze, "mijn")}
          onResumePath={(id, stepIdx) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(typeof stepIdx === "number" ? stepIdx : null);
            setLearnPathReturnPage("mijn-pagina");
            setPage("learn-path");
          }}
          onPickPath={(id) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("mijn-pagina");
            setPage("learn-path");
          }}
          onGoLeren={() => { setLearnHubReturnPage("mijn-pagina"); setPage("learn-paths-hub"); }}
          onDictee={() => setPage("dictee")}
          onWerkwoorden={() => setPage("werkwoorden")}
          onVandaagKwartier={() => setPage("vandaag-kwartier")}
          onKwartiercheck={() => setPage("kwartiercheck")}
          terugkomst={mijnTerugRef.current}
          onNaar={(p) => { if (FAMILIE_PAGINAS.includes(p)) familieBronRef.current = "mijn-pagina"; setPage(p); }}
          onGoCito={() => setPage("cito")}
          onGoVoortgang={() => setPage("my-mastery")}
          onVak={(subject) => {
            // Vak-balk op /mijn aangetikt → leren-lijst gefilterd op dat vak
            // (Mark 21:00: "maak de blokken klikbaar").
            setLearnFilterSubject(subject);
            setLearnNiveauOverride(userSchoolType ? "vo" : "po");
            setLearnHubReturnPage("mijn-pagina");
            setPage("learn-paths-hub");
          }}
          onBack={() => setPage("student-home")}
          onHome={goHome}
        />
      )}
      {page === "learn-meebezig" && meeBezigCategory && (() => {
        const allCats = [...TEXTBOOK_CATEGORIES_VO, ...TEXTBOOK_CATEGORIES_PO];
        const cat = allCats.find((c) => c.id === meeBezigCategory) || { id: meeBezigCategory, label: meeBezigCategory, icon: "📚" };
        const fromQuiz = learnPathReturnPage === "play" && gameState;
        const relatedSubjects = categoryToLearnSubjects(meeBezigCategory);
        // Niveau-filter (audit-3 vervolg op M1): voor een groep-4 leerling
        // moeten we niet alle 23 wiskunde-paden voorstellen — die zijn meestal
        // klas1-vwo. Filter op niveau-bucket compatibel met quiz-niveau OF
        // gebruikersprofiel-niveau.
        const meeBezigLevel = (fromQuiz ? gameState?.quiz?.level : null) || userLevel;
        const relatedPaths = relatedSubjects.length > 0
          ? pathManifest.filter((p) =>
              relatedSubjects.includes(p.subject)
              && (!meeBezigLevel || levelsCompatible(meeBezigLevel, p.level))
            )
          : [];
        const relatedCount = relatedPaths.length;
        const relatedLabel = relatedSubjects.length > 0
          ? relatedSubjects.map((s) => SUBJECT_LABELS_FOR_HUB[s] || s).join(" + ")
          : null;
        const backTarget = fromQuiz ? "play" : "textbook";
        return (
          <MeeBezig
            subjectId={cat.id}
            subjectLabel={cat.label}
            subjectIcon={cat.icon}
            userName={userName}
            onBack={() => { setMeeBezigCategory(null); setPage(backTarget); }}
            onHome={() => { setMeeBezigCategory(null); setLearnPathReturnPage("home"); goHome(); }}
            onGoOefenen={() => { setMeeBezigCategory(null); setPage("textbook"); }}
            relatedHubCount={relatedCount}
            relatedHubLabel={relatedLabel}
            onViewRelated={relatedCount > 0 ? () => {
              setLearnFilterSubject(relatedSubjects.length === 1 ? relatedSubjects[0] : relatedSubjects);
              setMeeBezigCategory(null);
              setPage("learn-paths-hub");
            } : null}
          />
        );
      })()}
      {page === "curriculum" && activeCurriculumId && (
        <Curriculum
          curriculumId={activeCurriculumId}
          userName={userName || "Speler"}
          onPickStep={(pid, stepIdx) => {
            setActiveLearnPathId(pid);
            setActiveLearnStepIdx(stepIdx);
            setLearnPathReturnPage("curriculum");
            setPage("learn-path");
          }}
          onBack={() => setPage("learn-paths-hub")}
          onHome={goHome}
        />
      )}
      {page === "obliteratorDirect" && (
        <ObliteratorGame
          userName={userName || "Speler"}
          authUser={authUser}
          wrongQuestions={[]}
          vanDeelLink={true}
          onChallengeFriend={() => {
            setPvpState({ phase: "lobby", mode: "host" });
            setPage("pvp-lobby");
          }}
          onNaarStudiebol={() => {
            try { window.history.replaceState({}, document.title, window.location.pathname); } catch {}
            setPage("home");
          }}
          onClose={() => {
            try { window.history.replaceState({}, document.title, window.location.pathname); } catch {}
            setPage("home");
          }}
        />
      )}
      {/* parkKeuze-keuzescherm verwijderd (Mark 2026-07-25): OBLITERATOR past
          niet meer bij de app en is een easter egg geworden — 7× tikken op de
          parknaam in het park-menu, of de deeplink /obliterator (Brian). */}
      {page === "nieuwkomers" && (
        <Suspense fallback={<PageLoader />}>
          <NieuwkomersPage onHome={goHome}
            onLeerpad={(id) => { setActiveLearnPathId(id); setActiveLearnStepIdx(null); setLearnPathReturnPage("nieuwkomers"); setPage("learn-path"); }}
            onPagina={(p) => setPage(p)}
            onOverstap={(g) => {
              // Doorgroeiplan stap 6: nieuwkomer → gewone app. Groep vastzetten zoals op Mijn pagina.
              const lvl = String(g);
              setUserLevel(lvl);
              try { localStorage.setItem("ls_user", JSON.stringify({ name: userName, level: lvl, role, schoolType: userSchoolType || "" })); } catch { /* */ }
              if (authUser) upsertProfile({ userId: authUser.id, displayName: userName, level: lvl, role, schoolType: userSchoolType || "" });
              setPage("start-kwartier");
              try { window.scrollTo({ top: 0 }); } catch { /* */ }
            }} />
        </Suspense>
      )}
      {page === "spelletje" && (
        <Suspense fallback={<PageLoader />}>
          {/* Een kind met naam gaat terug naar zijn eigen pagina, niet naar de startpagina (kliktest 27 okt). */}
          <SpelletjeKeuze onPark={() => setPage("zoo")} onBedrieger={() => setPage("bedrieger")}
            onHome={(userName || "").trim() && role !== "ouder" && role !== "teacher" ? () => { try { sessionStorage.setItem("lk_wie_net", userName || ""); } catch { /* */ } setPage("mijn-pagina"); } : goHome} />
        </Suspense>
      )}
      {page === "scan-huiswerk" && (
        <Suspense fallback={<PageLoader />}>
          {/* 📷 Scan je huiswerk: na de foto opent de gekozen les op het juiste onderdeel; terug uit de les = terug bij de lijst met doelen. */}
          <ScanHuiswerk
            authUser={authUser}
            kind={!!(userName || "").trim() && role !== "ouder" && role !== "teacher" && role !== "leerkracht"}
            onOpenLes={(id, stepIdx) => { setActiveLearnPathId(id); setActiveLearnStepIdx(typeof stepIdx === "number" ? stepIdx : 0); setLearnPathReturnPage("scan-huiswerk"); setPage("learn-path"); }}
            onTerug={(userName || "").trim() && role !== "ouder" && role !== "teacher" ? () => { try { sessionStorage.setItem("lk_wie_net", userName || ""); } catch { /* */ } setPage("mijn-pagina"); } : goHome} />
        </Suspense>
      )}
      {page === "bedrieger" && (
        <Suspense fallback={<PageLoader />}>
          <BedriegerSpel onTerug={() => setPage("spelletje")}
            onHome={(userName || "").trim() && role !== "ouder" && role !== "teacher" ? () => { try { sessionStorage.setItem("lk_wie_net", userName || ""); } catch { /* */ } setPage("mijn-pagina"); } : goHome} />
        </Suspense>
      )}
      {page === "zoo" && (
        <Suspense fallback={<PageLoader />}>
          {new URLSearchParams(window.location.search).get("bezoek") ? (
            <ParkBezoek code={new URLSearchParams(window.location.search).get("bezoek")} onHome={() => { window.location.href = "/dierentuin"; }} />
          ) : (
            <ZookwartierGame onHome={goHome} userName={userName || ""} authUser={authUser} roomCode={new URLSearchParams(window.location.search).get("samen") || null} onPlayObliterator={() => setPage("obliteratorPlay")}
              onOpenLeerpad={(pid) => { setActiveLearnPathId(pid); setActiveLearnStepIdx(0); setLearnPathReturnPage("zoo"); setPage("learn-path"); }}
              onOpenLeerpaden={() => { setLearnHubReturnPage("zoo"); setPage("learn-paths-hub"); }} onOpenMaatje={() => setPage("maatje")} onOpenGalerij={() => setPage("galerij")}
              onWisselSpeler={() => { mijnTerugRef.current = false; setPage("mijn-pagina"); }} />
          )}
        </Suspense>
      )}
      {page === "galerij" && (
        <Suspense fallback={<PageLoader />}>
          <ParkGalerij authUser={authUser} onHome={() => setPage("zoo")} />
        </Suspense>
      )}
      {page === "maatje" && (
        <Suspense fallback={<PageLoader />}>
          {/* Kliktocht 13 aug: terug uit de maatje-chat hoort op je eigen
              pagina uit te komen (Charley woont daar), niet op home. */}
          <MaatjePocket
            userName={userName || ""}
            onHome={() => terugNaarVorige(["zoo", "student-home"], "mijn-pagina")}
            onOpenLeren={() => setPage("learn-paths-hub")}
            onOpenPark={() => setPage("zoo")}
          />
        </Suspense>
      )}
      {page === "supporterGame" && (
        <Suspense fallback={<PageLoader />}>
          <SupporterGame
            supporterName="Sahasra"
            userName={userName || ""}
            authUser={authUser}
            onHome={goHome}
          />
        </Suspense>
      )}
      {page === "pvp-lobby" && pvpState?.phase === "lobby" && (
        <Suspense fallback={<PageLoader />}>
          <PvPLobby
            playerName={userName || "Speler"}
            mode={pvpState.mode}
            code={pvpState.code}
            onMatchReady={(match, sub, role, startsAt) => {
              setPvpState({ phase: "play", mode: pvpState.mode, code: match.id, match, sub, role, startsAt });
              setPage("pvp-play");
            }}
            onClose={() => {
              setPvpState(null);
              try { window.history.replaceState({}, document.title, "/"); } catch {}
              setPage("home");
            }}
          />
        </Suspense>
      )}
      {page === "pvp-play" && pvpState?.phase === "play" && pvpState.match && (
        <ObliteratorGame
          userName={userName || "Speler"}
          authUser={authUser}
          wrongQuestions={[]}
          pvpMatch={pvpState.match}
          pvpSub={pvpState.sub}
          pvpRole={pvpState.role}
          pvpStartsAt={pvpState.startsAt}
          onClose={() => {
            try { pvpState.sub?.unsub(); } catch {}
            setPvpState(null);
            try { window.history.replaceState({}, document.title, "/"); } catch {}
            setPage("home");
          }}
        />
      )}
      {page === "obliteratorPlay" && (
        // S1: niet-ingelogd + flag aan → game verbergen voor Toets-ouder-ICP.
        // Deeplink-bezoekers (via ?play=obliterator) komen via 'obliteratorDirect'
        // route binnen, niet 'obliteratorPlay'. Guest die direct naar
        // /obliterator gaat → redirect home met login-suggestie.
        gameVisibleForUser(authUser, urlHasGameDeepLink()) ? (
          <ObliteratorGame
            userName={userName || "Speler"}
            authUser={authUser}
            wrongQuestions={[]}
            vanDeelLink={false}
            onChallengeFriend={() => {
              setPvpState({ phase: "lobby", mode: "host" });
              setPage("pvp-lobby");
            }}
            onClose={() => setPage("home")}
          />
        ) : (
          (() => { setPage("home"); return null; })()
        )
      )}
      {page === "home-v2" && <HomeV2 />}
      {page === "home-v3" && <HomeV3 />}
      {page === "home" && (
        <HomePage
          onSaveProfile={({ name, level, role, schoolType }) => {
            if (authUser) {
              upsertProfile({ userId: authUser.id, displayName: name, level, role, schoolType });
            }
          }}
          authUser={authUser}
          onGoogleLogin={loginWithConsent}
          onLogout={handleLogout}
          onOnboardingStart={() => { onboardingActiveRef.current = true; }}
          onOuderDashboard={() => setPage("ouder-dashboard")}
          onAdminFeedback={() => setPage("admin-feedback")}
          onAdminStats={() => setPage("admin-stats")}
          onActie={() => setPage("actie")}
          onOefenpakket={() => setPage("oefenpakket")} onPrinten={() => setPage("printen")}
          onKwartiercheck={() => setPage("kwartiercheck")}
          onKlas={() => setPage("klas")} /* idee AR: klasgolf-strook */
          onNieuwkomers={() => setPage("nieuwkomers")}
          onDagvraag={() => setPage("vandaag")}
          onPlayObliterator={() => setPage("zoo")}
          onPro={() => setPage("pro")}
          onFamilie={() => setPage("familie")}
          onLearnPath={(id) => { setActiveLearnPathId(id); setActiveLearnStepIdx(null); setLearnPathReturnPage("home"); setPage("learn-path"); }}
          onLearnPathsHub={() => { setLearnInitialSearch(""); setEntryContext("leren"); setPage("learn-paths-hub"); }}
          onSearchPaths={(q) => { setLearnFilterSubject(null); setLearnInitialSearch(q); setEntryContext("leren"); setPage("learn-paths-hub"); }}
          onMyMastery={() => setPage("my-mastery")}
          onMijnPagina={() => setPage("mijn-pagina")}
          onStartKwartier={() => setPage("start-kwartier")} /* 5 nov 2026: na de opwarmset op het ere-scherm meteen door */
          onStartVak={(v) => { setStartVak(v); setPage("start-kwartier"); try { window.scrollTo({ top: 0 }); } catch { /* */ } }}
          onPickPath={(id) => {
            // P1.6: vanaf homepage mastery-CTA direct naar leerpad-stap.
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("home");
            setPage("learn-path");
          }}
          onSelectRole={(r, feature, opts) => {
            onboardingActiveRef.current = false;
            setRole(r);
            track("role_selected", { role: r, feature: feature || null, nieuw: !!opts?.nieuw });
            if (currentQuiz) { startGame(currentQuiz, "self"); return; }
            if (feature === "schoolboeken") { setPendingTextbookSubject(null); setPendingTextbookBook(null); setPage("textbook"); return; }
            if (feature === "scorebord") { setPage("leaderboard"); return; }
            if (feature === "leerkrachten") { setPage("teacher-home"); return; }
            if (feature === "cito") { setEntryContext("cito"); setPage("cito"); return; }
            if (feature === "examens") { setPage("examens"); return; }
            if (feature === "tafels") { setPage("tafels"); return; }
            if (feature === "redactiesommen") { setPage("redactiesommen"); return; }
            if (feature === "begrijpend-lezen") { setPage("begrijpend-lezen"); return; }
            if (feature === "woordenschat") { setPage("woordenschat"); return; }
            if (feature === "spelling") { setPage("spelling"); return; }
            if (feature === "topografie" || feature === "ai-vragen" || feature === "eindexamen") {
              setPendingFeature(feature);
              setPage("self-study");
              return;
            }
            // Start-kwartier (Mark 7 sep): een NIEUWE leerling (net naam +
            // groep ingevuld) krijgt eerst 5 vragen op niveau + 4 kaartjes
            // met wat hier kan. Nulmeting sep 2026: 65 van 80 Google-
            // bezoekers zagen op /mijn nooit één vraag. Eén keer per apparaat.
            if (r === "leerling" && opts?.nieuw && !isStartKwartierGedaan()) { setPage("start-kwartier"); return; }
            // Mark 13 aug: de landing ná inloggen/onboarding is voortaan de
            // persoonlijke pagina — dat is je thuisbasis (vandaag-kaart,
            // lijstje, vakken van jouw groep). "Alle vakken" (StudentHome)
            // staat daar één tik vandaan.
            setPage(r === "teacher" ? "teacher-home" : "mijn-pagina");
          }}
          onBack={role ? () => setPage(role === "teacher" ? "teacher-home" : "student-home") : null}
          userName={userName}
          setUserName={setUserName}
          setUserLevel={setUserLevel}
          setUserSchoolType={setUserSchoolType}
          pendingCode={pendingCode}
        />
      )}
      {page === "teacher-home" && (
        <TeacherHome
          userName={userName}
          authUser={authUser}
          onHome={goHome}
          onLogin={loginWithConsent}
          quizzes={quizzes}
          classes={classes}
          onDigibord={(q, vragen) => { try { sessionStorage.removeItem("lk_digibord_lopend"); } catch { /* */ } setDigibordToets({ quiz: q, vragen, terug: "teacher-home" }); setPage("digibord"); try { window.scrollTo({ top: 0 }); } catch { /* */ } }}
          onKlaarzetten={(linkId, studentName) => startKlaarzetten(linkId, studentName, "leraar")}
          onOpenLes={(id) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("teacher-home");
            setPage("learn-path");
          }}
          quizLimitReached={quizLimitReached}
          quizCount={quizzes.length}
          quizLimit={FREE_QUIZ_LIMIT}
          isTeacherPro={isTeacherPro}
          trialDaysLeft={trialDaysLeft}
          onCreateQuiz={() => quizLimitReached ? setPage("pro") : setPage("create-quiz")}
          onCreateTakenlijst={() => setPage("takenlijst-maker")}
          onMaakWerkblad={() => setPage("werkblad")}
          onViewProgress={() => setPage("teacher-progress")}
          onManageClasses={() => setPage("class-manager")}
          onUpgrade={() => setPage("pro")}
          onBack={() => setPage("home")}
          onRondleiding={() => setPage("rondleiding")}
          schoolLogoUrl={schoolLogoUrl}
          onLogoUpdate={(url) => {
            setSchoolLogoUrl(url);
            if (authUser) updateSchoolLogo({ userId: authUser.id, logoUrl: url });
          }}
          onStartQuiz={(q) => { setCurrentQuiz(q); startGame(q, "host"); }}
          onDeleteQuiz={(id) => {
            const updated = quizzes.filter((q) => q.id !== id);
            setQuizzes(updated);
            try { localStorage.setItem("ls_quizzes", JSON.stringify(updated)); } catch {}
          }}
          onDuplicateQuiz={(q) => {
            const copy = { ...q, id: "quiz-" + Date.now(), code: generateCode(), title: (q.title ? q.title + " (kopie)" : undefined), deadline: null, createdAt: new Date().toISOString(), ...(authUser?.id ? { createdBy: authUser.id } : {}) };
            const updated = [...quizzes, copy];
            setQuizzes(updated);
            try { localStorage.setItem("ls_quizzes", JSON.stringify(updated)); } catch {}
            saveQuiz({ id: copy.id, code: copy.code, quiz: copy, userId: authUser?.id });
          }}
        />
      )}
      {page === "klassikaal" && (
        <Suspense fallback={null}>
          <KlasSetjes
            groep={klasGroep}
            onStart={(quiz, vragen) => { try { sessionStorage.removeItem("lk_digibord_lopend"); } catch { /* nieuw setje = verse telling */ } setDigibordToets({ quiz, vragen, terug: "klassikaal" }); setPage("digibord"); try { window.scrollTo({ top: 0 }); } catch { /* */ } }}
            onEigenToets={() => setPage("teacher-home")}
            onTerug={() => setPage("klas")}
          />
        </Suspense>
      )}
      {page === "digibord" && (digibordToets || lopendDigibord()) && (() => {
        // Na herladen is digibordToets leeg: hervat dan het lopende setje uit sessionStorage.
        const b = digibordToets || lopendDigibord();
        return (
          <Suspense fallback={null}>
            <DigibordKlassikaal quiz={b.quiz} vragen={b.vragen} terug={b.terug} onStop={() => setPage(b.terug || "teacher-home")} />
          </Suspense>
        );
      })()}
      {page === "digibord" && !digibordToets && !lopendDigibord() && (
        <Suspense fallback={null}>
          <KlasSetjes
            groep={klasGroep}
            onStart={(quiz, vragen) => { try { sessionStorage.removeItem("lk_digibord_lopend"); } catch { /* nieuw setje = verse telling */ } setDigibordToets({ quiz, vragen, terug: "klassikaal" }); setPage("digibord"); }}
            onEigenToets={() => setPage("teacher-home")}
            onTerug={() => setPage("klas")}
          />
        </Suspense>
      )}
      {page === "class-manager" && (
        <ClassManager
          classes={classes}
          onSave={(updated) => setClasses(updated)}
          onBack={() => setPage("teacher-home")}
          onHome={goHome}
        />
      )}
      {page === "create-quiz" && (
        <CreateQuiz
          classes={classes}
          onSave={async (q) => {
            // Tafels: genereer vragen lokaal, geen AI nodig
            if (q.tafelNummer) {
              const questions = generateTafelQuestions(q.tafelNummer, q.questionCount || 10);
              setPendingQuizData({ ...q, preGeneratedQuestions: questions });
              setPage("quiz-preview");
              return;
            }
            abortControllerRef.current = new AbortController();
            setLoading(true);
            setLoadingMode(q.textbook?.bookName ? "textbook" : "self");
            const totalCount = q.questionCount || 8;
            const examMixCount = Math.min(q.examMix || 0, totalCount);
            const aiCount = Math.max(0, totalCount - examMixCount);
            const topicForAI = Array.isArray(q.topics) && q.topics.length > 0
              ? q.topics.join(", ")
              : (q.topic || null);
            let questions = [];
            if (q.useAI !== false && aiCount > 0) {
              try {
                questions = await fetchAIQuestions(q.subject, q.level, aiCount, q.textbook || null, topicForAI, abortControllerRef.current.signal);
              } catch (err) {
                setLoading(false);
                if (abortControllerRef.current?.signal.aborted) return;
                alert(`❌ Kon geen vragen genereren.\n\nFoutmelding: ${err.message}\n\nProbeer het zo nog eens.`);
                return;
              }
            }
            if (examMixCount > 0) {
              try {
                const { getRandomExamQuestions } = await import("./learnPaths/examPathPicker.js");
                const examQs = await getRandomExamQuestions(q.subject, q.level, examMixCount);
                if (examQs.length > 0) {
                  questions = [...questions, ...examQs];
                } else if (aiCount === 0) {
                  alert("⚠️ Geen examenvragen gevonden voor dit vak/niveau. Toets wordt aangemaakt met alleen AI-vragen.");
                }
              } catch (e) {
                console.warn("Kon examenvragen niet laden:", e);
              }
            }
            setLoading(false);
            if (abortControllerRef.current?.signal.aborted) return;
            if (questions.length === 0) {
              const subjectQuestions = SAMPLE_QUESTIONS[q.subject]?.[q.level] || [];
              questions = shuffle(subjectQuestions).slice(0, totalCount);
            }
            if (questions.length === 0) {
              alert("Kon geen vragen laden. Controleer je internetverbinding en probeer het opnieuw.");
              return;
            }
            // Examen + AI door elkaar zetten zodat ze niet in blokken aan eind staan
            if (examMixCount > 0 && questions.length > 1) {
              questions = shuffle(questions);
            }
            setPendingQuizData({ ...q, preGeneratedQuestions: questions });
            setPage("quiz-preview");
          }}
          onBack={() => setPage("teacher-home")}
          onHome={goHome}
        />
      )}
      {page === "quiz-preview" && pendingQuizData && (
        <QuizPreview
          quizConfig={pendingQuizData}
          onConfirm={(finalQuestions) => {
            createQuiz({ ...pendingQuizData, preGeneratedQuestions: finalQuestions });
            setPendingQuizData(null);
            setPage("teacher-home");
          }}
          onBack={() => setPage("create-quiz")}
          onHome={goHome}
        />
      )}
      {page === "lobby" && (
        <Lobby
          quiz={currentQuiz}
          players={[userName, ...players]}
          isHost={role === "teacher"}
          onStart={() => startGame(currentQuiz, "multi")}
          onBack={() => setPage(role === "teacher" ? "teacher-home" : "student-home")}
          onHome={goHome}
        />
      )}
      {page === "student-home" && (
        <StudentHome
          userName={userName}
          userLevel={userLevel}
          userSchoolType={userSchoolType}
          onSetLevel={setUserLevel}
          onSetSchoolType={setUserSchoolType}
          onFamilie={() => setPage("familie")}
          onMijnPagina={() => setPage("mijn-pagina")}
          terugNaarOuderNaam={terugNaarOuder?.naam && terugNaarOuder.naam.toLowerCase() !== (userName || "").trim().toLowerCase() ? terugNaarOuder.naam : null}
          onTerugNaarOuder={terugNaarOuderProfiel}
          quizzes={quizzes}
          sessionMin={sessionMin}
          kwartierTarget={KWARTIER_TARGET_MIN}
          progress={studentProgress.filter((p) => p.player === userName)}
          onJoinQuiz={async (code) => {
            const upper = code.toUpperCase();
            const local = quizzes.find((q) => q.code.toUpperCase() === upper);
            if (local) {
              if (isTakenlijst(local)) { setActiveTakenlijst(local); setPendingCode(""); setPage("takenlijst"); return; }
              setCurrentQuiz(local); setPendingCode(""); startGame(local, "self"); return;
            }
            // Niet lokaal → zoek in Supabase
            const remote = await findQuizByCode(upper);
            if (!remote) return "not_found";
            // Takenlijst (Brian) i.p.v. quiz? → toon het takenlijst-scherm.
            if (isTakenlijst(remote)) { setActiveTakenlijst(remote); setPendingCode(""); setPage("takenlijst"); return; }
            setCurrentQuiz(remote);
            setPendingCode("");
            startGame(remote, "self");
          }}
          onSelfStudy={() => setPage("self-study")}
          onTextbook={(subjectId) => {
            // Audit 2 QA bug #2: vak-context van vakkenkeuze-grid doorgeven
            if (subjectId) setPendingTextbookSubject(subjectId);
            setPage("textbook");
          }}
          onPickPathsForSubject={(subjectId, niveau) => {
            // M2 audit 2: vakkenkeuze → LearnPathsHub gefilterd op vak.
            // niveau ("po"/"vo" of level-string) komt van de tegel mee zodat de
            // Hub-telling klopt met wat de tegel beloofde.
            setLearnFilterSubject(subjectId);
            const n = String(niveau || "").toLowerCase();
            setLearnNiveauOverride(
              /^(groep|po)/.test(n) ? "po"
                : /^(klas|vmbo|mavo|havo|vwo|bovenbouw|vo)/.test(n) ? "vo"
                : null
            );
            setLearnHubReturnPage("student-home"); // kliktocht 3 sep: terug uit de hub = terug naar de tegels
            setPage("learn-paths-hub");
          }}
          onResumeLearnPath={(pathId, stepIdx) => {
            setActiveLearnPathId(pathId);
            setActiveLearnStepIdx(typeof stepIdx === "number" ? stepIdx : 0);
            setLearnPathReturnPage("student-home");
            setPage("learn-path");
          }}
          onBack={() => setPage("home")}
          onHome={goHome}
          onViewProgress={() => setPage("student-progress")}
          onLeaderboard={() => setPage("leaderboard")}
          onViewResult={(r) => { setResults([r]); setCurrentQuiz(null); setPage("results"); }}
          onDeleteResult={(id) => setStudentProgress(prev => prev.filter(p => p.id !== id))}
          onHerhaalQuiz={async () => {
            // Mixed-due-quiz: spaced-repetition zichtbaar maken als feature
            // (P3a deel 2). Pool wordt server-side opgebouwd uit topic_mastery
            // (next_due_at <= now), gemixed over alle due-onderwerpen.
            const { pool, sources } = await buildHerhaalPool(userName, { maxQuestions: 10 });
            if (!pool.length) return;
            const quiz = {
              id: "herhaal-" + Date.now(),
              subject: "herhaal",
              level: userLevel ? (userSchoolType ? `klas${userLevel}` : `groep${userLevel}`) : "gemengd",
              questionCount: pool.length,
              timePerQuestion: 0,
              preGeneratedQuestions: pool,
              title: `Herhaling — ${sources.slice(0, 3).join(", ")}${sources.length > 3 ? "…" : ""}`,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          streak={streak}
          pendingCode={pendingCode}
          entryContext={entryContext}
          onCitoOefenenSubject={(subjectId, label) => {
            setCitoToetsSubject(subjectId);
            setCitoToetsSubjectLabel(label);
            setPage("cito-leerpad-toets");
          }}
          onExamens={(mode) => {
            // Twee modi (Mark feedback 2026-05-11): "leren" = examen-leerpaden,
            // "pdf" = inzien. ExamensPage toont beide secties; mode bepaalt scroll-target.
            setExamenInitialMode(mode === "pdf" ? "pdf" : "leren");
            setPage("examens");
          }}
          onOpenWishes={() => setPage("wishes")}
        />
      )}
      {page === "takenlijst" && activeTakenlijst && (
        <TakenlijstView
          takenlijst={activeTakenlijst}
          userName={userName || ""}
          onOpenLeerpad={(pathId) => {
            if (!pathId) return;
            setActiveLearnPathId(pathId);
            setActiveLearnStepIdx(0);
            setLearnPathReturnPage("takenlijst");
            setPage("learn-path");
          }}
          onPlayReward={() => setPage("zoo")}
          onHome={goHome}
        />
      )}
      {page === "weektaak" && (
        <Suspense fallback={<PageLoader />}>
          <WeektaakPagina
            userName={userName || ""}
            onOpenLeerpad={(pathId) => {
              if (!pathId) return;
              setActiveLearnPathId(pathId);
              setActiveLearnStepIdx(0);
              setLearnPathReturnPage("weektaak");
              setPage("learn-path");
            }}
            onPlayReward={() => setPage("zoo")}
            onHome={goHome}
          />
        </Suspense>
      )}
      {page === "takenlijst-maker" && (
        <Suspense fallback={<PageLoader />}>
          <TakenlijstMaker userId={authUser?.id} onClose={() => setPage("teacher-home")} onWerkblad={() => setPage("werkblad")} />
        </Suspense>
      )}
      {page === "werkblad" && (
        <Suspense fallback={<PageLoader />}>
          <WerkbladPagina onClose={() => setPage("teacher-home")} userId={authUser?.id} authUser={authUser} />
        </Suspense>
      )}
      {page === "self-study" && (
        <SelfStudy
          userLevel={userLevel}
          userRole={role}
          initialSubject={pendingFeature}
          onStart={(config) => {
            setPendingFeature(null);
            const topicLabel = config.topic ? ` — ${config.topic}` : "";
            const quiz = {
              id: "self-" + Date.now(),
              subject: config.subject,
              level: config.level,
              questionCount: config.questionCount,
              timePerQuestion: config.timePerQuestion,
              topic: config.topic || null,
              title: `${SUBJECTS.find((s) => s.id === config.subject)?.label}${topicLabel} - Test je kennis`,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onBack={() => { setPendingFeature(null); setPage("student-home"); }}
          onHome={() => { setPendingFeature(null); goHome(); }}
        />
      )}
      {page === "examens" && (
        <ExamensPage
          userRole={role}
          userLevel={userLevel}
          userSchoolType={userSchoolType}
          onBack={() => setPage("student-home")}
          onHome={goHome}
          onPlayExamen={startExamenQuiz}
          initialMode={examenInitialMode}
          onPickPath={(pathId) => {
            setActiveLearnPathId(pathId);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("examens");
            setPage("learn-path");
          }}
          onStartExamenMix={startExamenMix}
          onGoCito={() => setPage("cito")}
        />
      )}
      {/* /herkansing — landing voor herkansers (uitslag-week juni 2026):
          bundelt de examen-oefenpaden per vak. Social-reacties linken hierheen. */}
      {page === "herkansing" && (
        <HerkansingPage
          onBack={() => setPage("home")}
          onHome={goHome}
          onPickPath={(pathId) => {
            setActiveLearnPathId(pathId);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("herkansing");
            setPage("learn-path");
          }}
          onGoExamens={() => setPage("examens")}
        />
      )}
      {page === "cito-leerpad-toets" && (
        <CitoLeerpadToets
          subjectFilter={citoToetsSubject}
          subjectLabel={citoToetsSubjectLabel}
          simulatieMode={citoToetsSimulatie}
          playerName={userName}
          onBack={() => {
            setCitoToetsSubject(null);
            setCitoToetsSubjectLabel(null);
            setCitoToetsSimulatie(false);
            // Terug naar entry-page (cito-hub of student-home)
            setPage(citoToetsSubject ? "student-home" : "cito");
          }}
          onHome={() => {
            setCitoToetsSubject(null);
            setCitoToetsSubjectLabel(null);
            setCitoToetsSimulatie(false);
            setPage("home");
          }}
          onPickPath={(id, stepIdx) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(typeof stepIdx === "number" ? stepIdx : null);
            setLearnPathReturnPage(citoToetsSubject ? "student-home" : "cito");
            setPage("learn-path");
          }}
        />
      )}
      {page === "cito" && (
        <CitoPage
          onStartKwartier={() => { setPage("start-kwartier"); try { window.scrollTo({ top: 0 }); } catch { /* */ } }} /* idee AQ 23 sep */
          userRole={role}
          userLevel={userLevel}
          userSchoolType={userSchoolType}
          onGoExamens={() => setPage("examens")}
          citoProgress={studentProgress.filter(r => r.player === userName && r.citoId)}
          onStartLeerpadToets={(simulatie = false) => {
            setCitoToetsSimulatie(!!simulatie);
            setPage("cito-leerpad-toets");
          }}
          onPickPath={(id) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("cito");
            setPage("learn-path");
          }}
          onStart={(config) => {
            const topicKey = config.groep === "8" ? `cito groep8-${config.citoId}` : `cito ${config.citoId}`;
            const pool = TOPIC_QUESTIONS[topicKey] || [];
            const shuffled = [...pool].sort(() => Math.random() - 0.5);
            const label = { gemengd: "Alles gemengd", rekenen: "Rekenen & Wiskunde", taal: "Taal", "begrijpend-lezen": "Begrijpend Lezen", wereldorientatie: "Wereld Oriëntatie", studievaardigheden: "Studievaardigheden" }[config.citoId] || "Doorstroomtoets";
            const quiz = {
              id: "cito-" + Date.now(),
              subject: config.subject,
              level: config.level,
              citoId: config.citoId,
              citoGroep: config.groep,
              questionCount: config.questionCount,
              timePerQuestion: config.timePerQuestion,
              preGeneratedQuestions: shuffled.slice(0, config.questionCount),
              topic: config.topic,
              title: `Doorstroomtoets — ${label}`,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onStartProefToets={(leerpadId) => startProefToets(leerpadId, 30)}
          onPrintPakket={() => setPage("oefenpakket")}
          onBack={() => setPage("student-home")}
          onHome={goHome}
        />
      )}
      {page === "textbook" && (
        <TextbookQuiz
          prefilledCategory={pendingTextbookSubject}
          prefilledBook={pendingTextbookBook}
          onStart={(config) => {
            const quiz = {
              id: "book-" + Date.now(),
              subject: config.subject || "schoolboek",
              level: config.level,
              questionCount: config.questionCount,
              timePerQuestion: config.timePerQuestion,
              useAI: true,
              textbook: config.textbook,
              title: `${config.textbook.bookName} - ${config.textbook.chapter || "Quiz"}`,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          userRole={role}
          userLevel={userLevel}
          userSchoolType={userSchoolType}
          onPickLearnPath={(pathId) => {
            setActiveLearnPathId(pathId);
            setActiveLearnStepIdx(0);
            setLearnPathReturnPage("textbook");
            setPage("learn-path");
          }}
          onPickLearn={(catId) => {
            const subjects = categoryToLearnSubjects(catId);
            if (hasLearnPathsForCategory(catId) && subjects.length > 0) {
              setLearnFilterSubject(subjects.length === 1 ? subjects[0] : subjects);
              setPage("learn-paths-hub");
            } else {
              setMeeBezigCategory(catId);
              setPage("learn-meebezig");
            }
          }}
          onPickTopicPicker={(catId) => {
            setPendingTopicCategory(catId);
            setPage("topic-picker");
          }}
          onBack={() => setPage("student-home")}
          onHome={goHome}
        />
      )}
      {page === "topic-picker" && (
        <TopicPicker
          categoryId={pendingTopicCategory}
          onBack={() => setPage("textbook")}
          onHome={goHome}
          onPickTopic={(pathId) => startTopicQuiz(pathId)}
        />
      )}
      {page === "play" && gameState && (
        <PlayQuiz
          userName={userName}
          gameState={gameState}
          setGameState={setGameState}
          onFinish={finishGame}
          onQuit={() => { track("quiz_quit", { quiz_id: gameState?.quiz?.id, subject: gameState?.quiz?.subject, level: gameState?.quiz?.level, at_question: (gameState?.currentQ ?? 0) + 1, total_questions: gameState?.questions?.length, score_so_far: gameState?.score }); const wasTafels = gameState?.quiz?.id?.startsWith("self-tafels"); const wasRedactie = gameState?.quiz?.id?.startsWith("self-redactie"); const wasBl = gameState?.quiz?.id?.startsWith("self-bl-"); const wasWs = gameState?.quiz?.id?.startsWith("self-ws-"); const wasSp = gameState?.quiz?.id?.startsWith("self-sp-"); const wasCito = gameState?.quiz?.id?.startsWith("cito-"); setGameState(null); setCurrentQuiz(null); setPage(wasTafels ? "tafels" : wasRedactie ? "redactiesommen" : wasBl ? "begrijpend-lezen" : wasWs ? "woordenschat" : wasSp ? "spelling" : wasCito ? "cito" : role === "teacher" ? "teacher-home" : "student-home"); }}
          onHome={() => { track("quiz_quit", { quiz_id: gameState?.quiz?.id, subject: gameState?.quiz?.subject, level: gameState?.quiz?.level, at_question: (gameState?.currentQ ?? 0) + 1, total_questions: gameState?.questions?.length, score_so_far: gameState?.score, via: "home" }); setGameState(null); setCurrentQuiz(null); goHome(); }}
          onLearnPathRequest={(req) => {
            // Geen specifieke leerpad-match voor deze vraag → "Mee bezig"-pagina
            // ("komt eraan / wordt aan gewerkt"). De pagina toont eventueel een
            // knop naar de leerpaden-hub als er andere paden zijn voor dit vak.
            if (req && typeof req === "object" && req.noMatch) {
              setLearnPathReturnPage("play");
              setMeeBezigCategory(req.fallbackCategory || null);
              setPage("learn-meebezig");
              return;
            }
            const isObj = req && typeof req === "object";
            setActiveLearnPathId(isObj ? req.pathId : req);
            setActiveLearnStepIdx(isObj && typeof req.stepIdx === "number" ? req.stepIdx : null);
            setLearnPathReturnPage("play");
            setPage("learn-path");
          }}
        />
      )}
      {page === "tafels" && (
        <TafelsPage
          userName={userName}
          studentProgress={studentProgress}
          onStart={(tafelNum) => {
            const questions = generateTafelQuestions(tafelNum, 10);
            const topic = tafelNum === "mix" ? "tafels mix" : `tafel van ${tafelNum}`;
            const quiz = {
              id: "self-tafels-" + Date.now(),
              subject: "rekenen",
              level: userLevel || "groep5",
              topic,
              tafelNummer: tafelNum,
              questionCount: 5,
              timePerQuestion: 0,
              preGeneratedQuestions: questions,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onBack={() => setPage(role ? "student-home" : "home")}
          onHome={goHome}
        />
      )}
      {page === "redactiesommen" && (
        <RedactiesommenPage
          userName={userName}
          studentProgress={studentProgress}
          onStart={(catId) => {
            const topic = catId === "mix" ? "redactiesommen mix" : `redactiesommen ${catId}`;
            const pool = TOPIC_QUESTIONS[topic] || [];
            const preGeneratedQuestions = shuffle([...pool]).slice(0, 10);
            const quiz = {
              id: "self-redactie-" + Date.now(),
              subject: "rekenen",
              level: userLevel || "groep6",
              topic,
              questionCount: 5,
              timePerQuestion: 0,
              preGeneratedQuestions,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onBack={() => setPage(role ? "student-home" : "home")}
          onHome={goHome}
        />
      )}
      {page === "spelling" && (
        <SpellingPage
          userName={userName}
          studentProgress={studentProgress}
          onStart={(catId) => {
            const topic = catId === "mix" ? "spelling mix" : `spelling ${catId}`;
            const pool = TOPIC_QUESTIONS[topic] || [];
            const preGeneratedQuestions = shuffle([...pool]).slice(0, 10);
            const quiz = {
              id: "self-sp-" + Date.now(),
              subject: "spelling",
              level: userLevel || "groep5",
              topic,
              questionCount: 5,
              timePerQuestion: 0,
              preGeneratedQuestions,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onBack={() => setPage(role ? "student-home" : "home")}
          onHome={goHome}
        />
      )}
      {page === "woordenschat" && (
        <WoordenschatPage
          userName={userName}
          studentProgress={studentProgress}
          onStart={(catId) => {
            const topic = catId === "mix" ? "woordenschat mix" : `woordenschat ${catId}`;
            const pool = TOPIC_QUESTIONS[topic] || [];
            const preGeneratedQuestions = shuffle([...pool]).slice(0, 10);
            const quiz = {
              id: "self-ws-" + Date.now(),
              subject: "woordenschat",
              level: userLevel || "groep7",
              topic,
              questionCount: 5,
              timePerQuestion: 0,
              preGeneratedQuestions,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onBack={() => setPage(role ? "student-home" : "home")}
          onHome={goHome}
        />
      )}
      {page === "begrijpend-lezen" && (
        <BegrijpendLezenPage
          userName={userName}
          studentProgress={studentProgress}
          onStart={(catId) => {
            const topic = catId === "mix" ? "begrijpend-lezen mix" : `begrijpend-lezen ${catId}`;
            const pool = TOPIC_QUESTIONS[topic] || [];
            const preGeneratedQuestions = shuffle([...pool]).slice(0, 10);
            const quiz = {
              id: "self-bl-" + Date.now(),
              subject: "begrijpend-lezen",
              level: userLevel || "groep7",
              topic,
              questionCount: 5,
              timePerQuestion: 0,
              preGeneratedQuestions,
            };
            setCurrentQuiz(quiz);
            startGame(quiz, "self");
          }}
          onBack={() => setPage(role ? "student-home" : "home")}
          onHome={goHome}
        />
      )}
      {page === "results" && (
        <ResultsPage
          results={results}
          quiz={currentQuiz}
          userName={userName}
          authUser={authUser}
          onLogin={loginWithConsent}
          onBack={() => {
            if (currentQuiz?.id?.startsWith("self-tafels")) { setPage("tafels"); return; }
            if (currentQuiz?.id?.startsWith("self-redactie")) { setPage("redactiesommen"); return; }
            if (currentQuiz?.id?.startsWith("self-bl-")) { setPage("begrijpend-lezen"); return; }
            if (currentQuiz?.id?.startsWith("self-ws-")) { setPage("woordenschat"); return; }
            if (currentQuiz?.id?.startsWith("self-sp-")) { setPage("spelling"); return; }
            if (currentQuiz?.id?.startsWith("cito-")) { setPage("cito"); return; }
            if (currentQuiz?.id?.startsWith("self-")) setPage("self-study");
            else if (currentQuiz?.id?.startsWith("book-")) setPage("textbook");
            else setPage(role === "teacher" ? "teacher-home" : "student-home");
          }}
          onHome={goHome}
          onRetry={() => {
            track("quiz_retried", { subject: currentQuiz?.subject, level: currentQuiz?.level });
            if (currentQuiz) startGame(currentQuiz, "self");
            else setPage(role === "teacher" ? "teacher-home" : "student-home");
          }}
          onReplay={() => {
            const latest = results[results.length - 1];
            if (!latest?.questions?.length || !currentQuiz) return;
            startGame({ ...currentQuiz, id: currentQuiz.id + "-replay-" + Date.now(), preGeneratedQuestions: latest.questions }, "self");
          }}
          onLeaderboard={() => setPage("leaderboard")}
          onOpenLeerpad={(pid) => { setActiveLearnPathId(pid); setActiveLearnStepIdx(0); setLearnPathReturnPage("student-home"); setPage("learn-path"); }}
          onNextTafel={(() => {
            const topic = currentQuiz?.topic;
            if (!topic?.startsWith("tafel van ")) return undefined;
            const num = parseInt(topic.replace("tafel van ", ""));
            if (num >= 12) return undefined;
            return () => {
              const nextNum = num + 1;
              const questions = generateTafelQuestions(nextNum, 10);
              const quiz = { id: "self-tafels-" + Date.now(), subject: "rekenen", level: userLevel || "groep5", topic: `tafel van ${nextNum}`, tafelNummer: nextNum, questionCount: 5, timePerQuestion: 0, preGeneratedQuestions: questions };
              setCurrentQuiz(quiz);
              startGame(quiz, "self");
            };
          })()}
        />
      )}
      {page === "teacher-progress" && (
        <TeacherProgress
          quizzes={quizzes}
          progress={studentProgress}
          onBack={() => setPage("teacher-home")}
          onHome={goHome}
        />
      )}
      {page === "student-progress" && (
        <StudentProgressView
          progress={studentProgress.filter((p) => p.player === userName)}
          userName={userName}
          onBack={() => setPage("student-home")}
          onHome={goHome}
        />
      )}
      {page === "leaderboard" && (
        <Leaderboard
          data={leaderboard}
          hallOfFame={hallOfFame}
          currentUser={userName}
          onBack={() => setPage(role === "teacher" ? "teacher-home" : "student-home")}
          onHome={goHome}
          onKampioenen={() => setPage("kampioenen")}
          onChallenge={(entry, questions) => {
            const quiz = { id: "self-" + Date.now(), subject: entry.subject, level: entry.level, questionCount: questions.length, timePerQuestion: 0, topic: entry.topic || null, title: null, preGeneratedQuestions: questions };
            startGame(quiz, "self");
          }}
        />
      )}
      {page === "kampioenen" && (
        <Kampioenen
          currentUser={userName}
          hallOfFame={hallOfFame}
          onBack={() => setPage("leaderboard")}
          onHome={goHome}
          onChallenge={(entry, questions) => {
            const quiz = { id: "self-" + Date.now(), subject: entry.subject, level: entry.level, questionCount: questions.length, timePerQuestion: 0, topic: entry.topic || null, title: null, preGeneratedQuestions: questions };
            startGame(quiz, "self");
          }}
        />
      )}
      {page === "pro" && (
        <ProPage
          authUser={authUser}
          defaultPlan={role === "teacher" ? "teacher_pro" : "parent_pro"}
          onBack={() => setPage(role === "teacher" ? "teacher-home" : role === "student" ? "student-home" : "home")}
          onHome={goHome}
          subscription={subscription}
          onLogin={loginWithConsent}
          onTrialStarted={(sub) => {
            setSubscription(sub);
            setPage(role === "teacher" ? "teacher-home" : "home");
          }}
        />
      )}
      {page === "ouder-dashboard" && (
        <OuderDashboard
          authUser={authUser}
          subscription={subscription}
          onBack={() => terugNaarVorige(["mijn-pagina", "student-home"])}
          onHome={goHome}
          onUpgrade={() => setPage("pro")}
          onLogin={loginWithConsent}
          onRondleiding={() => setPage("rondleiding")}
          onKlaarzetten={startKlaarzetten}
          onHierOefenen={hierOefenen}
          onOpenLes={(id) => {
            setActiveLearnPathId(id);
            setActiveLearnStepIdx(null);
            setLearnPathReturnPage("ouder-dashboard");
            setPage("learn-path");
          }}
        />
      )}
      {/* 🔗 /koppelen (14 okt 2026): kind typt code + naam; ouder ziet de drie stappen. */}
      {page === "koppelen" && <KoppelenPage userName={userName || ""} onNaamInvullen={bewaarNaam} onKlaar={() => setPage("mijn-pagina")} onMijn={() => setPage("mijn-pagina")} />}
      {page === "rondleiding" && <RondleidingPage setPage={setPage} />}
      {page === "oefenpakket" && <OefenpakketPage setPage={setPage} />}
      {page === "leesladder" && <LeesladderPage setPage={setPage} />}
      {/* Dictee met Charley (9 sep 2026, wens van Djess via het wensenbord) */}
      {page === "dictee" && <DicteePage userName={userName || ""} userLevel={userLevel || ""} onTerug={() => { let nk = false; try { nk = sessionStorage.getItem("lk_dictee_nk") === "1"; sessionStorage.removeItem("lk_dictee_nk"); } catch { /* */ } setPage(nk ? "nieuwkomers" : "mijn-pagina"); }} onVolgendBlok={() => setPage("vandaag-kwartier")} />}
      {page === "werkwoorden" && <WerkwoordenPage userName={userName || ""} userLevel={userLevel || ""} onTerug={() => setPage("mijn-pagina")} onVolgendBlok={() => setPage("vandaag-kwartier")} />}
      {page === "vandaag-kwartier" && (
        <VandaagKwartier userName={userName || ""} userLevel={userLevel || ""} authUser={authUser}
          onDictee={() => setPage("dictee")} onWerkwoorden={() => setPage("werkwoorden")}
          onPickPath={(id) => { setActiveLearnPathId(id); setActiveLearnStepIdx(null); setLearnPathReturnPage("mijn-pagina"); setPage("learn-path"); }}
          onKlaar={() => setPage("mijn-pagina")} onMijn={() => setPage("mijn-pagina")} onNaamInvullen={bewaarNaam} />
      )}
      {/* 🖨️ 11 nov 2026 (Mark: "doe rij 1"): redactiebladen, dictees en de brugklas-bundel horen bij het Familie-pakket;
          een leerkracht houdt ze vrij (scholen t/m 2031). Oefenpakket, Leesladder en tafelbladen blijven vrij. */}
      {page === "printen" && <PrintHubPage setPage={setPage} />}
      {page === "tafelbladen" && <TafelbladenPage setPage={setPage} />}
      {page === "redactiebladen" && (role === "teacher" || role === "leerkracht"
        ? <RedactiebladenPage setPage={setPage} />
        : <FamiliePoort feature="printbladen" authUser={authUser} kind={role === "student"} onTerug={() => setPage("printen")}><RedactiebladenPage setPage={setPage} /></FamiliePoort>)}
      {/* Familie-preview (geheim): hub + paraatheidsmeter + oefenboekje. */}
      {/* Familie-extra's — bèta-live (Mark 1 aug: deel-voor-deel, niet meer geheim). */}
      {page === "familie" && <FamilieHub setPage={familieSetPage} />}
      {/* 6 nov 2026: FamiliePoort — kaart met proefweek-knop zodra de poort aan staat; kind-rol krijgt geen koopdruk. */}
      {page === "paraatheid" && <FamiliePoort feature="paraatheid" authUser={authUser} kind={role === "student"} onTerug={() => familieSetPage("familie")}><Paraatheidsmeter setPage={familieSetPage} /></FamiliePoort>}
      {page === "oefenboekje" && <FamiliePoort feature="oefenboekje" authUser={authUser} kind={role === "student"} onTerug={() => familieSetPage("familie")}><OefenboekjePagina setPage={familieSetPage} /></FamiliePoort>}
      {/* Idee 60 (6 nov 2026): werkblad van één leerpad, gratis, vanaf elk leerpad. */}
      {page === "print-pad" && <PrintPadPagina setPage={setPage} />}
      {page === "diploma" && <FamiliePoort feature="diploma" authUser={authUser} kind={role === "student"} onTerug={() => familieSetPage("familie")}><DiplomaPagina setPage={familieSetPage} /></FamiliePoort>}
      {page === "ouderkaart" && <FamiliePoort feature="ouderkaart" authUser={authUser} kind={role === "student"} onTerug={() => familieSetPage("familie")}><OuderkaartPagina setPage={familieSetPage} /></FamiliePoort>}
      {page === "ouderadvies" && ouderadviesZichtbaar() && (
        <OuderAdvies authUser={authUser} onTerug={() => setPage("home")}
            onOefenen={(naam, id) => { wisselProfiel(naam); setActiveLearnPathId(id); setActiveLearnStepIdx(null); setLearnPathReturnPage("ouderadvies"); setPage("learn-path"); }} />
      )}
      {page === "weekschema" && <FamiliePoort feature="weekschema" authUser={authUser} kind={role === "student"} onTerug={() => familieSetPage("familie")}><WeekschemaPagina setPage={familieSetPage} /></FamiliePoort>}
      {page === "trots" && <TrotsMomentPagina setPage={familieSetPage} />}
      {page === "vonk" && <VonkPagina setPage={familieSetPage} />}
      {page === "brugklas" && (role === "teacher" || role === "leerkracht"
        ? <BrugklasPage setPage={setPage} />
        : <FamiliePoort feature="printbladen" authUser={authUser} kind={role === "student"} onTerug={() => setPage("printen")}><BrugklasPage setPage={setPage} /></FamiliePoort>)}
      {page === "dictees" && (role === "teacher" || role === "leerkracht"
        ? <DicteesPage setPage={setPage} />
        : <FamiliePoort feature="printbladen" authUser={authUser} kind={role === "student"} onTerug={() => setPage("printen")}><DicteesPage setPage={setPage} /></FamiliePoort>)}
      {page === "dagkaart" && <DagkaartGenerator setPage={setPage} />}
      {page === "admin-feedback" && (
        <AdminFeedback
          onBack={() => setPage("home")}
          onHome={goHome}
        />
      )}
      {page === "admin-stats" && (
        <AdminStats
          onBack={() => setPage("home")}
          onHome={goHome}
        />
      )}
      {page === "actie" && (
        <ActieVoorwaarden
          onBack={() => setPage("home")}
          onHome={goHome}
          onDank={() => setPage("dank")}
        />
      )}
      {page === "dank" && (
        <MetDankAan
          authUser={authUser}
          onBack={() => setPage("home")}
          onHome={goHome}
        />
      )}
      {page === "start-kwartier" && (
        <StartKwartier
          key={"start-" + (userLevel || "") + "-" + (startVak || "")}
          vak={startVak}
          userName={userName}
          userLevel={userLevel || (/[?&](k|g)=/.test(window.location.search) ? "groep" + klasGroep : userLevel)}
          authUser={authUser}
          onKiesGroep={role === "ouder" || role === "teacher" ? null : (n) => wijzigNiveau({ soort: "groep", nr: n }, "start-kwartier")}
          // 27 okt 2026 (kliktest): het kind typte net zijn naam → Mijn pagina niet nog eens "Wie ben jij?" vragen.
          onStop={() => { try { sessionStorage.setItem("lk_wie_net", userName || ""); } catch { /* */ } setPage("mijn-pagina"); }}
          onGa={(p) => {
            if (p === "learn-paths-hub") { setLearnInitialSearch(""); setEntryContext("leren"); }
            if (p === "cito") setEntryContext("cito");
            if (p === "mijn-pagina") { try { sessionStorage.setItem("lk_wie_net", userName || ""); } catch { /* */ } }
            setPage(p);
            try { window.scrollTo({ top: 0 }); } catch { /* */ }
          }}
        />
      )}
      {page === "klas" && (
        <StartKwartier
          key={"klas-" + klasGroep + "-" + klasRonde}
          klas
          klasGroep={klasGroep}
          onKlasGroep={(g) => { setKlasGroep(g); setKlasRonde((r) => r + 1); }}
          userName={userName}
          userLevel={"groep" + klasGroep}
          authUser={authUser}
          onStop={goHome}
          onGa={(p) => {
            if (p === "klas-opnieuw") { setKlasRonde((r) => r + 1); try { window.scrollTo({ top: 0 }); } catch { /* */ } return; }
            if (p === "learn-paths-hub") { setLearnInitialSearch(""); setEntryContext("leren"); }
            if (p === "cito") setEntryContext("cito");
            setPage(p);
            try { window.scrollTo({ top: 0 }); } catch { /* */ }
          }}
        />
      )}
      {page === "kwartiercheck" && (
        <KwartiercheckPage
          emailVanIntro={null}
          onHome={goHome}
        />
      )}
      {page === "wishes" && (
        <WishesBoard
          authUser={authUser}
          userName={userName}
          onBack={() => setPage(role === "teacher" ? "teacher-home" : "student-home")}
          onHome={goHome}
        />
      )}
      {page === "admin-ai-referrers" && (
        <AdminAIReferrers
          onBack={() => setPage("home")}
          onHome={goHome}
        />
      )}
    {/* Voet wikkelt netjes (4 okt 2026: op de telefoon werd "© Leerkwartier · KvK" afgeknipt). */}
    <footer style={{ textAlign: "center", padding: "16px 16px 72px", fontSize: 12, color: "rgba(255,255,255,0.3)", lineHeight: 1.8 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", columnGap: 16 }}>
        <a href="/over.html" style={{ color: "rgba(255,255,255,0.4)", textDecoration: "none" }}>Over {BRAND.name}</a>
        <a href="/weekpakket.html" style={{ color: "rgba(255,255,255,0.4)", textDecoration: "none" }}>📬 Weekpakket</a>
        <a href="/privacy.html" style={{ color: "rgba(255,255,255,0.4)", textDecoration: "none" }}>Privacybeleid</a>
        <a href="/privacy.html#cookies" style={{ color: "rgba(255,255,255,0.4)", textDecoration: "none" }}>Cookies</a>
        <a href="/voorwaarden.html" style={{ color: "rgba(255,255,255,0.4)", textDecoration: "none" }}>Voorwaarden</a>
      </div>
      <div>© Leerkwartier · KvK 42176244 · btw-id NL005559830B23</div>
    </footer>
    </Suspense>
    </main>
    <KwartierTredenToast />
    {BOTTOMNAV_PAGES.has(page) && (
      <BottomNav currentPage={page} onNavigate={handleBottomNavNavigate} authUser={authUser} role={role} level={userLevel} schoolType={userSchoolType} />
    )}
    {/* 15-min "kwartier zit erop" toast — viert het bereiken van het
        dag-doel. Bouwt op de slogan "Een kwartier per dag, een leven lang
        slimmer". Knoppen: doorgaan, OBLITERATOR, klaar. */}
    {showKwartierToast && (
      <div
        role="dialog"
        aria-live="polite"
        style={{
          position: "fixed",
          left: 12, right: 12,
          bottom: BOTTOMNAV_PAGES.has(page) ? `calc(var(--bottom-nav-height) + env(safe-area-inset-bottom) + 12px)` : "12px",
          zIndex: 9999,
          maxWidth: 520,
          margin: "0 auto",
          background: "linear-gradient(135deg, #00c853, #00897b)",
          borderRadius: 18,
          padding: "14px 16px",
          color: "#0d1b2e",
          boxShadow: "0 12px 32px rgba(0,200,83,0.45)",
          fontFamily: "var(--font-body)",
          animation: "slideUp 0.35s ease-out",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ fontSize: 32, lineHeight: 1 }}>🎉</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 16, fontWeight: 800, lineHeight: 1.2 }}>
              Top — je kwartier zit erop!
            </div>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>
              {KWARTIER_TARGET_MIN} minuten geoefend — je verdiende 🪙 munten voor je park! Klaar voor vandaag, of even naar je park?
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => { track("kwartier_action", { keuze: "doorgaan" }); setShowKwartierToast(false); }}
            style={{
              flex: "1 1 auto", minWidth: 90,
              padding: "8px 12px",
              borderRadius: 10,
              border: "1px solid rgba(13,27,46,0.30)",
              background: "rgba(255,255,255,0.20)",
              color: "#0d1b2e",
              fontFamily: "var(--font-display)",
              fontSize: 13, fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Doorgaan
          </button>
          {gameVisibleForUser(authUser, urlHasGameDeepLink()) && (
            <button
              type="button"
              onClick={() => { track("kwartier_action", { keuze: "park" }); setShowKwartierToast(false); setPage("zoo"); }}
              style={{
                flex: "1 1 auto", minWidth: 130,
                padding: "8px 12px",
                borderRadius: 10,
                border: "none",
                background: "linear-gradient(135deg, #ff5030, #ffaa00)",
                color: "#1a0008",
                fontFamily: "var(--font-display)",
                fontSize: 13, fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 3px 10px rgba(255,80,40,0.35)",
              }}
            >
              🐾 Naar je park
            </button>
          )}
          <button
            type="button"
            onClick={() => { track("kwartier_action", { keuze: "klaar" }); setShowKwartierToast(false); setPage("home"); }}
            style={{
              flex: "1 1 auto", minWidth: 90,
              padding: "8px 12px",
              borderRadius: 10,
              border: "1px solid rgba(13,27,46,0.30)",
              background: "transparent",
              color: "#0d1b2e",
              fontFamily: "var(--font-display)",
              fontSize: 13, fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Klaar voor vandaag
          </button>
        </div>
        {/* Deel-loop (Titan 2026-06-28): op het moment van trots kan de ouder
            de mijlpaal met andere ouders delen → mond-tot-mond-groei. Secundair
            onder een scheidingslijn, sluit niet automatisch zodat de
            kopieer-bevestiging zichtbaar blijft. */}
        <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(13,27,46,0.18)" }}>
          <DeelTrotsKnop />
        </div>
      </div>
    )}
    {/* PartnerPlekVast (12 sep 2026): vraagt ná een verse partner-claim één
        keer vrijblijvend om het adres van de ouder/verzorger. Zonder dit
        blijft elk gezin dat via een voedselbank, Leergeld of een nieuwsbrief
        binnenkomt anoniem — en dus onbereikbaar voor alles wat daarna komt. */}
    <PartnerPlekVast page={page} userName={userName} />
    {/* KwartierVangnet (idee #16, 2026-08-08): vangt anonieme oefenaars op
        het warmste moment — kwartier gehaald of score-zonder-naam — met een
        naam-vraag + optioneel ouder/verzorger-mail. Niet tonen zolang de
        kwartier-toast hierboven open staat (die krijgt voorrang). */}
    {!showKwartierToast && (
      <KwartierVangnet
        page={page}
        trigger={vangnetTrigger}
        userName={userName}
        authUser={authUser}
        onNaamOpgeslagen={(naam) => {
          setUserName(naam);
          // De zojuist afgeronde quiz alsnog op het scorebord zetten — de
          // insert werd bij quiz-einde overgeslagen omdat de naam ontbrak.
          const laatste = results[results.length - 1];
          if (laatste && vangnetTrigger && Date.now() - vangnetTrigger < 10 * 60_000) {
            insertLeaderboardEntry({
              player_name: naam,
              user_id: authUser?.id || null,
              subject: laatste.subject,
              level: laatste.level,
              topic: laatste.topic || null,
              title: laatste.title || null,
              score: laatste.score,
              total: laatste.total,
              percentage: laatste.percentage,
              quiz_id: laatste.quizId || null,
              time_taken: laatste.timeTaken,
              cito_id: laatste.citoId || null,
              cito_groep: laatste.citoGroep || null,
              detail: quizDetail(laatste),
            });
          }
        }}
      />
    )}
    </div>
  );
}

