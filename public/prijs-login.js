// 📧 Inloggen op de prijspagina zelf (26 dec 2026). Wie zonder account op "Probeer een week gratis" of
// "Kies Familie" tikte, kreeg een link naar /mijn en liep daar vast. Nu: e-mailadres direct onder de
// knop, code uit de mail invullen (of op de link tikken), en de gekozen actie gaat vanzelf verder.
// Zelfde inlogmail, foutteksten en toestemming als in de app: src/auth/EmailLogin.jsx en AgeGate.jsx.
// Gebruik: PrijsLogin({ sleutel, meet, vak, gaVerder }) → { sessie, open, dicht, terugkeer }
window.PrijsLogin = function (o) {
  var BASIS = "https://uxqnzrymyjbcpuzqktdm.supabase.co/auth/v1";
  var OPSLAG = "sb-uxqnzrymyjbcpuzqktdm-auth-token", TOESTEMMING = "lk_age_consent_v1", WACHT_S = 30;
  var meet = o.meet, vak = o.vak, timer = null;

  function lees() { try { return JSON.parse(localStorage.getItem(OPSLAG) || "null"); } catch (e) { return null; } }
  function echt(s) { return !!(s && s.access_token && s.user && s.user.id && s.user.email && !s.user.is_anonymous); }
  function bewaar(d) {
    if (!d.expires_at) d.expires_at = Math.floor(Date.now() / 1000) + Number(d.expires_in || 3600);
    localStorage.setItem(OPSLAG, JSON.stringify(d));
    try { localStorage.removeItem("lk_subscription_v1"); } catch (e) {}
  }
  async function vraag(pad, body, token) {
    var h = { apikey: o.sleutel, "Content-Type": "application/json" };
    if (token) h.Authorization = "Bearer " + token;
    var r = await fetch(BASIS + pad, { method: body ? "POST" : "GET", headers: h, body: body ? JSON.stringify(body) : undefined });
    var d = await r.json().catch(function () { return {}; });
    return { ok: r.ok, status: r.status, d: d, code: String(d.error_code || d.code || ""), tekst: String(d.msg || d.message || d.error_description || "").toLowerCase() };
  }
  // Bruikbare sessie van een echt account, of null. Een verlopen sessie wordt eerst ververst.
  async function sessie() {
    var s = lees();
    if (!echt(s)) return null;
    if (s.expires_at && s.expires_at * 1000 < Date.now() + 60000) {
      if (!s.refresh_token) return null;
      var r = await vraag("/token?grant_type=refresh_token", { refresh_token: s.refresh_token });
      if (!r.ok || !echt(r.d)) return null;
      bewaar(r.d); s = r.d;
    }
    return { token: s.access_token, uid: s.user.id, mail: s.user.email };
  }
  function toestemming() {
    try { var t = JSON.parse(localStorage.getItem(TOESTEMMING) || "null"); return !!(t && t.confirmedAt && (t.ageGroup === "16+" || t.parentPresent === true)); } catch (e) { return false; }
  }
  function foutTekst(r) {
    if (r.status === 429 || /rate_limit/.test(r.code) || /rate limit|security purposes/.test(r.tekst)) return "Even te vaak geprobeerd, probeer het over een minuut.";
    if (/validation_failed|email_address_invalid/.test(r.code) || /invalid format|validate email/.test(r.tekst)) return "Dat lijkt geen geldig e-mailadres.";
    if (/signup_disabled|otp_disabled|email_provider_disabled/.test(r.code)) return "Inloggen met e-mail staat op dit moment uit. Stuur een mailtje naar hallo@leerkwartier.app, dan helpen we je.";
    return "Het versturen lukte niet. Probeer het nog een keer.";
  }
  function el(soort, eig, kinderen) {
    var e = document.createElement(soort);
    Object.keys(eig || {}).forEach(function (k) { if (k === "tekst") e.textContent = eig[k]; else e.setAttribute(k, eig[k]); });
    (kinderen || []).forEach(function (k) { e.appendChild(k); });
    return e;
  }
  function dicht() { clearInterval(timer); vak.hidden = true; vak.textContent = ""; }
  function terugAdres(actie) {
    var q = new URLSearchParams(); q.set("na", actie);
    var van = new URLSearchParams(location.search).get("van"); if (van) q.set("van", van.slice(0, 40));
    return location.origin + "/abonnement.html?" + q.toString();
  }
  function stuur(adres, actie) {
    return vraag("/otp?redirect_to=" + encodeURIComponent(terugAdres(actie)), { email: adres, create_user: true, data: {} });
  }

  // Stap 1: e-mailadres
  function open(actie, melding) {
    dicht(); vak.hidden = false;
    var proef = actie === "proef";
    var fout = el("div", { class: "pl-fout", role: "alert" });
    if (melding) fout.textContent = melding;
    var veld = el("input", { id: "pl-mail", type: "email", autocomplete: "email", inputmode: "email", placeholder: "je e-mailadres" });
    var knop = el("button", { type: "submit", tekst: "Stuur mij een code" });
    var vink = toestemming() ? null : el("input", { type: "checkbox", id: "pl-ouder" });
    var delen = [
      el("label", { for: "pl-mail", class: "pl-kop", tekst: proef ? "Op welk e-mailadres zetten we je proefweek?" : "Op welk e-mailadres zetten we het Familie-pakket?" }),
      el("p", { class: "pl-uitleg", tekst: "Je krijgt een mail met een code. Vul die hier in, dan " + (proef ? "start je proefweek." : "ga je door naar betalen.") + " Een wachtwoord is niet nodig." }),
      veld,
    ];
    if (vink) delen.push(el("label", { class: "pl-vink" }, [vink, el("span", { tekst: "Ik ben de ouder of verzorger en 16 jaar of ouder. Ben je jonger? Vraag dan je ouder of verzorger om dit te doen." })]));
    delen.push(knop, fout);
    var form = el("form", { novalidate: "" }, delen);
    vak.appendChild(form);
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (knop.disabled) return;
      var adres = veld.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(adres)) { fout.textContent = "Dat lijkt geen geldig e-mailadres."; veld.focus(); return; }
      if (vink && !vink.checked) { fout.textContent = "Zet eerst het vinkje aan."; vink.focus(); return; }
      if (vink) {
        try { localStorage.setItem(TOESTEMMING, JSON.stringify({ ageGroup: "16+", parentPresent: false, confirmedAt: new Date().toISOString() })); } catch (x) {}
        meet("age_gate_consent", { age_group: "16+", parent_email_given: false });
      }
      knop.disabled = true; knop.textContent = "Even bezig…"; fout.textContent = "";
      try {
        var r = await stuur(adres, actie);
        if (r.ok) { meet("email_login_verstuurd", { actie: actie }); codeStap(actie, adres); return; }
        fout.textContent = foutTekst(r);
        meet("email_login_fout", { code: r.code, status: r.status });
      } catch (x) { fout.textContent = "Geen verbinding. Probeer het zo nog een keer."; }
      knop.disabled = false; knop.textContent = "Stuur mij een code";
    });
    try { vak.scrollIntoView({ behavior: "smooth", block: "center" }); veld.focus({ preventScroll: true }); } catch (e) {}
  }

  // Stap 2: code uit de mail
  function codeStap(actie, adres) {
    dicht(); vak.hidden = false;
    var fout = el("div", { class: "pl-fout", role: "alert" });
    var veld = el("input", { id: "pl-code", type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "10", placeholder: "code uit de mail" });
    var tekstKnop = actie === "proef" ? "Start mijn proefweek" : "Verder naar betalen";
    var knop = el("button", { type: "submit", tekst: tekstKnop });
    var opnieuw = el("button", { type: "button", class: "pl-link" }), anders = el("button", { type: "button", class: "pl-link", tekst: "Ander e-mailadres" });
    var form = el("form", { novalidate: "" }, [
      el("label", { for: "pl-code", class: "pl-kop", tekst: "Mail is onderweg naar " + adres }),
      el("p", { class: "pl-uitleg", tekst: "Kijk in je mail, ook bij ongewenste mail. Typ hieronder de code. Op de link in de mail tikken kan ook." }),
      veld, knop, fout, el("div", { class: "pl-onder" }, [opnieuw, anders]),
    ]);
    vak.appendChild(form);
    function wacht() {
      var s = WACHT_S; clearInterval(timer);
      function toon() {
        opnieuw.disabled = s > 0;
        opnieuw.textContent = s > 0 ? "Opnieuw sturen kan over " + s + " s" : "Geen mail? Stuur opnieuw";
        if (s <= 0) clearInterval(timer);
        s--;
      }
      timer = setInterval(toon, 1000); toon();
    }
    wacht();
    anders.addEventListener("click", function () { open(actie); });
    opnieuw.addEventListener("click", async function () {
      opnieuw.disabled = true; fout.textContent = "";
      try {
        var r = await stuur(adres, actie);
        if (r.ok) meet("email_login_verstuurd", { actie: actie, opnieuw: true }); else fout.textContent = foutTekst(r);
      } catch (x) { fout.textContent = "Geen verbinding. Probeer het zo nog een keer."; }
      if (form.isConnected) wacht();
    });
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (knop.disabled) return;
      var code = veld.value.replace(/\D/g, "");
      if (!/^\d{6,8}$/.test(code)) { fout.textContent = "Typ de cijfers uit de mail (6 tot 8)."; veld.focus(); return; }
      knop.disabled = true; knop.textContent = "Even bezig…"; fout.textContent = "";
      try {
        var r = await vraag("/verify", { type: "email", email: adres, token: code });
        if (r.ok && echt(r.d)) { bewaar(r.d); meet("email_login_code_ok", { actie: actie }); dicht(); o.gaVerder(actie); return; }
        fout.textContent = r.status === 429 ? foutTekst(r)
          : /expired|invalid|not found/.test(r.code + " " + r.tekst) ? "Die code klopt niet of is verlopen. Vraag hieronder een nieuwe mail aan."
          : "Inloggen met de code lukte niet. Probeer het nog een keer.";
        meet("email_login_code_fout", { code: r.code, status: r.status });
      } catch (x) { fout.textContent = "Inloggen met de code lukte niet. Probeer het nog een keer."; }
      knop.disabled = false; knop.textContent = tekstKnop;
    });
    try { veld.focus({ preventScroll: true }); } catch (e) {}
  }

  // Terug via de link in de mail: de sessie staat dan achter het hekje in het adres.
  // Geeft { actie, mail } (ingelogd), { actie, fout } (link verlopen) of { actie } (alleen ?na=…).
  async function terugkeer() {
    var q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""));
    var na = q.get("na"), actie = na === "proef" || na === "jaar" ? na : null;
    var token = h.get("access_token"), mis = h.get("error_code") || h.get("error") || q.get("error_code");
    if (!token && !mis) return { actie: actie };
    ["error", "error_code", "error_description"].forEach(function (k) { q.delete(k); });
    try { history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q.toString() : "") + "#familie"); } catch (e) {}
    if (token) {
      try {
        var r = await vraag("/user", null, token);
        if (r.ok && r.d.email && !r.d.is_anonymous) {
          bewaar({ access_token: token, refresh_token: h.get("refresh_token"), token_type: "bearer", expires_in: Number(h.get("expires_in") || 3600), expires_at: Number(h.get("expires_at")) || 0, user: r.d });
          meet("email_login_link_ok", { actie: actie });
          return { actie: actie, mail: r.d.email };
        }
      } catch (e) {}
    }
    meet("email_login_link_fout", { code: String(mis || "gebruiker").slice(0, 40) });
    return { actie: actie || "proef", fout: "Die inloglink is verlopen of al gebruikt. Vraag hieronder een nieuwe code aan." };
  }

  return { sessie: sessie, open: open, dicht: dicht, terugkeer: terugkeer };
};
