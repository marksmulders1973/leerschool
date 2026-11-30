import { useEffect, useState } from "react";
import supabase from "../supabase.js";
import { ensureSession } from "../auth.js";
import { signInWithGoogleIdToken } from "./googleSignIn.js";
import { initDailyGoalSync, stopDailyGoalSync } from "../shared/dailyGoal.js";
import { kindWisselActief, TERUG_NAAR_OUDER_KEY } from "../shared/koppeling.js";
import { zetKindGroep, track } from "../utils.js";
import { LAATSTE_ACCOUNT_KEY, accountMagToestelZetten, lokaleProfielen } from "./profielKeuze.js";

// Eén melding per geladen pagina is genoeg (zie het meetpunt profiel_behouden hieronder).
let profielBehoudenGemeld = false;

// Auth-state + bootstrap. Élke bezoeker krijgt een sessie (anonymous sign-in
// als nog geen Google-login), zodat RLS strikt op user_id kan en geen RLS-fails
// optreden. Bij Google-login wordt het profiel-record uit Supabase geladen,
// of (als het profiel nog leeg is) localStorage als fallback.
//
// Returns alle state + setters (App.jsx gebruikt sommige setters direct vanuit
// onboarding/role-flow) plus handleGoogleLogin en logout.
export function useAuth() {
  const [authUser, setAuthUser] = useState(null);
  const [role, setRole] = useState(null);
  const [userName, setUserName] = useState("");
  const [userLevel, setUserLevel] = useState("");
  const [userSchoolType, setUserSchoolType] = useState("");
  const [streak, setStreak] = useState(0);
  const [subscription, setSubscription] = useState({ tier: "free" });
  const [schoolLogoUrl, setSchoolLogoUrl] = useState("");

  // Groep/klas meesturen met elke meting (16 okt 2026, norm per groep) — zie utils.js.
  useEffect(() => { zetKindGroep(userLevel, userSchoolType); }, [userLevel, userSchoolType]);

  useEffect(() => {
    let cancelled = false;
    ensureSession()
      .then((session) => {
        if (cancelled) return;
        if (session?.user) setAuthUser(session.user);
      })
      .catch(() => {});
    supabase.auth
      ?.getSession?.()
      .then(({ data: { session } = {} } = {}) => {
        if (session?.user) setAuthUser(session.user);
      })
      .catch(() => {});
    const sub = supabase.auth?.onAuthStateChange?.((_event, session) => {
      const u = session?.user ?? null;
      setAuthUser(u);
      if (!u) {
        // SIGNED_OUT / verlopen token / account-wissel in ander tabblad: zonder
        // deze reset bleef naam/level/streak/subscription van de vórige
        // gebruiker staan — zichtbaar op gedeelde huishoud-apparaten (kind B
        // zag data van kind A). Ook de cloud-sync stoppen zodat de heartbeat
        // niet naar het oude profiel blijft schrijven. (bug-jacht 2026-07-31)
        setUserName("");
        setUserLevel("");
        setUserSchoolType("");
        setRole(null);
        setStreak(0);
        setSubscription({ tier: "free" });
        setSchoolLogoUrl("");
        stopDailyGoalSync();
        return;
      }
      if (u) {
        // 27 okt 2026 (Mark "doe B"): koppelde dit toestel eerder zónder account (anonieme sessie als
        // ouder), zet die koppelingen dan bij de eerste echte login over naar het account.
        if (!u.is_anonymous) {
          try {
            const raw = localStorage.getItem("lk_koppel_anon");
            const oud = raw ? JSON.parse(raw) : null;
            if (oud?.uid && oud.uid !== u.id && Array.isArray(oud.linkIds) && oud.linkIds.length) {
              supabase.rpc("gezin_koppelingen_overnemen", { p_oud_uid: oud.uid, p_link_ids: oud.linkIds.slice(0, 12) })
                .then(({ data, error }) => {
                  if (error) return;
                  try { localStorage.removeItem("lk_koppel_anon"); } catch { /* */ }
                  try { window.dispatchEvent(new CustomEvent("lk-koppeling")); } catch { /* */ }
                  try { track("koppeling_overgenomen", { n: data || 0 }); } catch { /* */ }
                })
                .catch(() => {});
            }
          } catch { /* */ }
        }
        supabase
          .from("subscriptions")
          .select("*")
          .eq("user_id", u.id)
          .maybeSingle()
          .then(({ data }) => {
            if (!data) return;
            // 6 nov 2026 (poort/proefweek): een verlopen rij (proefweek voorbij, jaar om) telt als gratis.
            const verlopen = data.valid_until && new Date(data.valid_until) <= new Date();
            setSubscription(verlopen ? { ...data, tier: "free", verlopen: true } : data);
          })
          .catch(() => {});
        supabase
          .from("profiles")
          .select("*")
          .eq("id", u.id)
          .maybeSingle()
          .then(({ data }) => {
            // A8.3: kwartier-streak + dagdoel cross-device mergen (het
            // profiel is hier tóch al opgehaald — geen extra roundtrip).
            initDailyGoalSync(u.id, data);
            // 🧒 Toestel staat bewust op een kind ("laat <kind> hier oefenen",
            // 2 sep 2026): het server-profiel is van de ouder. Naam/rol/groep
            // van het kind komen dan uit ls_user, niet uit het profiel —
            // anders sprong het toestel bij elke herlaad terug naar de ouder.
            // Streak/logo/dagdoel horen bij het account en gaan gewoon door.
            const kindWissel = kindWisselActief();
            // 👨‍👩‍👧 Meerdere profielen op één account (30 nov 2026): het account onthoudt één naam.
            // Deze melding komt ook bij het verversen van de inlogsleutel (ongeveer elk uur) en als
            // het tabblad weer in beeld komt; het toestel sprong dan midden in een oefening naar de
            // naam uit het account. Nu: bij hetzelfde account is het gekozen profiel leidend.
            // Regels en tests: src/auth/profielKeuze.js.
            let lokaal = {};
            try { lokaal = JSON.parse(localStorage.getItem("ls_user") || "{}") || {}; } catch { /* */ }
            let laatsteAccount = null;
            try { laatsteAccount = localStorage.getItem(LAATSTE_ACCOUNT_KEY); } catch { /* */ }
            const volgAccount = accountMagToestelZetten({
              userId: u.id,
              lokaleNaam: lokaal.name,
              laatsteAccount,
              aantalProfielen: lokaleProfielen().length,
            });
            try { localStorage.setItem(LAATSTE_ACCOUNT_KEY, u.id); } catch { /* */ }
            if (kindWissel || !volgAccount) {
              if (lokaal.name) {
                setUserName(lokaal.name);
                setRole(lokaal.role || "leerling");
                setUserLevel(lokaal.level || "");
                setUserSchoolType(lokaal.schoolType || "");
              }
              if (data?.streak_days) setStreak(data.streak_days);
              if (data?.school_logo_url) setSchoolLogoUrl(data.school_logo_url);
              // Meetpunt: hoe vaak zou het toestel anders naar een andere naam zijn gesprongen?
              if (!kindWissel && !profielBehoudenGemeld && data?.display_name && lokaal.name
                && data.display_name.trim().toLowerCase() !== String(lokaal.name).trim().toLowerCase()) {
                profielBehoudenGemeld = true;
                try { track("profiel_behouden", { profielen: lokaleProfielen().length }); } catch { /* */ }
              }
              return;
            }
            if (data?.display_name) setUserName(data.display_name);
            // Huishoud-apparaat zelf markeren (29 jul): het dagrapport telt via
            // de view events_echt — zonder deze markering vervuilen eigen
            // gezins-sessies de Noord-ster-metric. Markeert alléén de eigen uid.
            // F16 (Fable-review 2 sep 2026): niet meer op voornaam (een échte
            // "Brian" of "Olivia" verdween uit de Noord-ster), maar op de vaste
            // lijst household_accounts via RPC is_household_account().
            try {
              const naam = (data?.display_name || "").trim().toLowerCase();
              supabase.rpc("is_household_account").then(({ data: isHuis }) => {
                if (isHuis !== true) return;
                const uid = localStorage.getItem("lk_uid");
                if (uid) supabase.rpc("mark_household_uid", { p_uid: uid, p_label: naam || "huishouden" }).then(() => {}).catch(() => {});
              }).catch(() => {});
            } catch { /* markering is een extraatje */ }
            if (data?.level) setUserLevel(data.level);
            if (data?.school_type) setUserSchoolType(data.school_type);
            if (data?.streak_days) setStreak(data.streak_days);
            if (data?.school_logo_url) setSchoolLogoUrl(data.school_logo_url);
            if (data?.role) {
              setRole(data.role);
            } else {
              const googleName = u.user_metadata?.full_name || u.user_metadata?.name || "";
              if (googleName) setUserName(googleName);
              try {
                const saved = JSON.parse(localStorage.getItem("ls_user") || "{}");
                if (saved.role && saved.name) {
                  // Óók de naam terugzetten (28 aug 2026): bij een koude start
                  // vuurt de auth-listener eerst met sessie=null en wist de
                  // naam die de homepage-autoskip net zette; dit pad zette
                  // daarna wél rol/niveau terug maar níét de naam — /mijn
                  // toonde dan "Vul eerst je naam in" ondanks een bekende naam.
                  setUserName(saved.name);
                  setRole(saved.role);
                  if (saved.level) setUserLevel(saved.level);
                  if (saved.schoolType) setUserSchoolType(saved.schoolType);
                  supabase
                    .from("profiles")
                    .upsert({
                      id: u.id,
                      display_name: saved.name,
                      level: saved.level || "",
                      role: saved.role,
                    })
                    .then(() => {})
                    .catch(() => {});
                }
              } catch {}
            }
          })
          .catch(() => {});
      }
    });
    return () => {
      cancelled = true;
      sub?.data?.subscription?.unsubscribe?.();
    };
  }, []);

  const handleGoogleLogin = async () => {
    // Probeer eerst de GIS-popup-flow (geen 'Doorgaan naar supabase.co'-URL).
    // Faalt 'ie (third-party cookies geblokt, prompt te vaak gedismissed,
    // FedCM uitgeschakeld, etc.) → val terug op de oude OAuth-redirect-flow,
    // dan werkt inloggen in elk geval — wel weer met de Supabase-URL.
    try {
      await signInWithGoogleIdToken();
      return;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn("[google-signin] popup-flow gefaald, val terug op redirect:", e?.message || e);
    }
    // Onthoud vóór de redirect waar de gebruiker was (28 aug 2026): Supabase
    // stuurt na de Google-login altijd terug naar de Site URL ("/"), waardoor
    // een ouder die op /ouder inlogde op de kale homepage strandde en opnieuw
    // moest zoeken. App.jsx leest deze sleutel bij de koude start en zet de
    // gebruiker direct terug op de pagina waar hij inlogde.
    try {
      localStorage.setItem("lk_login_terug", JSON.stringify({ p: window.location.pathname, t: Date.now() }));
    } catch { /* niet fataal */ }
    supabase.auth?.signInWithOAuth?.({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
  };

  const logout = () => {
    supabase.auth?.signOut?.();
    setAuthUser(null);
    setUserName("");
    setUserLevel("");
    setUserSchoolType("");
    setRole(null);
    // Volledige reset (streak/subscription/schoolLogo misten eerder → bleven
    // van de vorige gebruiker hangen) + cloud-sync stoppen. (bug-jacht 2026-07-31)
    setStreak(0);
    setSubscription({ tier: "free" });
    setSchoolLogoUrl("");
    stopDailyGoalSync();
    // Kind-wissel van "laat <kind> hier oefenen" hoort bij dit account — weg.
    try { localStorage.removeItem(TERUG_NAAR_OUDER_KEY); } catch { /* */ }
  };

  return {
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
  };
}
