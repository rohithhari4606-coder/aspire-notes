/* ASPIRE Student Portal — front end. You don't need to edit this file. */
(function () {
  "use strict";

  const COURSES = [
    { slug: "plus-one", label: "Plus One", tone: "red" },
    { slug: "plus-two", label: "Plus Two", tone: "gold" },
    { slug: "cs-lab", label: "CS Lab", tone: "blue" },
  ];
  const FOLDERS = [
    { slug: "study-notes", label: "Study Notes" },
    { slug: "ppt-notes", label: "PPT Notes" },
    { slug: "previous-year-questions", label: "Previous Year Questions" },
  ];
  const app = document.getElementById("app");
  const API = window.API_URL || "";
  const S = { token: null, user: null, content: null, courses: [], users: null };

  /* ---------------- helpers ---------------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const course = (slug) => COURSES.find((c) => c.slug === slug);
  const folder = (slug) => FOLDERS.find((f) => f.slug === slug);
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  const fmt = (iso, opt) => (iso ? new Date(iso).toLocaleString("en-IN", opt || { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
  const dur = (s) => (s == null ? "—" : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

  function store(k, v, remember) {
    try {
      if (v === null) { sessionStorage.removeItem(k); localStorage.removeItem(k); }
      else (remember ? localStorage : sessionStorage).setItem(k, v);
    } catch {}
  }
  function load(k) { try { return sessionStorage.getItem(k) || localStorage.getItem(k); } catch { return null; } }

  let toastTimer;
  function toast(text, isErr) {
    const t = $("#toast");
    t.textContent = text;
    t.className = "show" + (isErr ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.className = ""), 3200);
  }

  async function api(action, data = {}) {
    if (!API || API.includes("PASTE_YOUR")) throw new Error("The portal is not connected yet. Add the Web app URL in config.js.");
    let res;
    try {
      res = await fetch(API, { method: "POST", body: JSON.stringify({ action, token: S.token, ...data }), redirect: "follow" });
    } catch {
      throw new Error("Could not reach the server. Check your internet connection.");
    }
    const j = await res.json().catch(() => ({ error: "Unexpected server response" }));
    if (j.error === "SESSION_EXPIRED") {
      signOutLocal();
      go("#/login");
      throw new Error("Your session has ended. Please sign in again.");
    }
    if (j.error) throw new Error(j.error);
    return j;
  }

  function signOutLocal() {
    S.token = S.user = S.content = S.users = null;
    store("aspire_token", null);
    store("aspire_user", null);
  }

  /** Converts a Drive / Docs / Slides share link into a read-only embedded preview. */
  function embedUrl(link) {
    if (!link) return null;
    let u;
    try { u = new URL(String(link).trim()); } catch { return null; }
    const id = (re) => (u.pathname.match(re) || [])[1];
    if (u.hostname === "drive.google.com") {
      if (/\/drive\/(u\/\d+\/)?folders\//.test(u.pathname)) {
        const f = id(/\/folders\/([\w-]+)/);
        return f ? `https://drive.google.com/embeddedfolderview?id=${f}#list` : null;
      }
      const f = id(/\/file\/d\/([\w-]+)/) || u.searchParams.get("id");
      return f ? `https://drive.google.com/file/d/${f}/preview` : null;
    }
    if (u.hostname === "docs.google.com") {
      const m = u.pathname.match(/\/(document|presentation|spreadsheets)\/d\/([\w-]+)/);
      return m ? `https://docs.google.com/${m[1]}/d/${m[2]}/preview` : null;
    }
    return null;
  }

  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span>'; btn.disabled = true; }
    else { btn.innerHTML = label || btn.dataset.label || btn.innerHTML; btn.disabled = false; }
  }

  function showMsg(el, text, ok) {
    el.textContent = text;
    el.className = "msg show " + (ok ? "ok" : "err");
  }

  /* ---------------- icons & art ---------------- */
  const ic = (d, s = 18, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    home: ic('<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'),
    book: ic('<path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5z"/><path d="M12 6v14"/>'),
    cap: ic('<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5M22 9v6"/>'),
    code: ic('<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>'),
    shieldUser: ic('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><circle cx="12" cy="10" r="2.5"/><path d="M8 16c1-1.6 2.4-2.4 4-2.4s3 .8 4 2.4"/>'),
    out: ic('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
    user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    userPlus: ic('<circle cx="10" cy="8" r="4"/><path d="M2 21c1.5-4 4.5-6 8-6 1.7 0 3.2.5 4.5 1.3M19 14v6M16 17h6"/>', 17),
    lock: ic('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    mail: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    id: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.3 1.7-2 3-2s2.4.7 3 2M14 10h4M14 13h3"/>'),
    eye: ic('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: ic('<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
    arrow: ic('<path d="M5 12h14M13 6l6 6-6 6"/>', 16, 2),
    back: ic('<path d="M19 12H5M11 18l-6-6 6-6"/>', 17, 2),
    prev: ic('<path d="m15 18-6-6 6-6"/>', 15, 2),
    next: ic('<path d="m9 18 6-6-6-6"/>', 15, 2),
    up: ic('<path d="m18 15-6-6-6 6"/>', 15, 2),
    down: ic('<path d="m6 9 6 6 6-6"/>', 15, 2),
    edit: ic('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>', 15),
    trash: ic('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', 15),
    plus: ic('<path d="M12 5v14M5 12h14"/>', 16, 2),
    key: ic('<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>', 15),
    power: ic('<path d="M12 3v9M6.4 6.4a8 8 0 1 0 11.2 0"/>', 15),
    books: ic('<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15.5L19 20z"/>', 15),
    check: ic('<path d="m5 12 5 5 9-10"/>', 16, 2),
    x: ic('<path d="M6 6l12 12M18 6 6 18"/>', 16, 2),
    shield: ic('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>', 14, 2),
    file: ic('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>', 34, 1.5),
    hourglass: ic('<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9"/>', 28),
  };
  const COURSE_ICON = { "plus-one": I.book, "plus-two": I.cap, "cs-lab": I.code };

  const ART = {
    "plus-one": '<svg class="art" viewBox="0 0 120 90" fill="none"><path d="M60 18C46 8 26 6 10 10v62c16-4 36-2 50 8V18Z" fill="#e11d2a" fill-opacity=".12" stroke="#ff4d57" stroke-width="3" stroke-linejoin="round"/><path d="M60 18c14-10 34-12 50-8v62c-16-4-36-2-50 8V18Z" fill="#e11d2a" fill-opacity=".12" stroke="#ff4d57" stroke-width="3" stroke-linejoin="round"/><path d="M22 26c10-1 20 0 28 4M22 38c10-1 20 0 28 4M22 50c10-1 20 0 28 4M70 30c8-4 18-5 28-4M70 42c8-4 18-5 28-4M70 54c8-4 18-5 28-4" stroke="#ff4d57" stroke-opacity=".7" stroke-width="2.5" stroke-linecap="round"/><path d="M4 16v62c20-6 40-4 56 6 16-10 36-12 56-6V16" stroke="#ff4d57" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/></svg>',
    "plus-two": '<svg class="art" viewBox="0 0 120 90" fill="none"><path d="M8 34 60 12l52 22-52 22Z" fill="#f5b453" fill-opacity=".14" stroke="#f5b453" stroke-width="3" stroke-linejoin="round"/><path d="M28 44v18c0 9 14 16 32 16s32-7 32-16V44L60 57Z" fill="#f5b453" fill-opacity=".1" stroke="#f5b453" stroke-width="3" stroke-linejoin="round"/><path d="M104 37v26" stroke="#f5b453" stroke-width="3" stroke-linecap="round"/><path d="M100 63h8l-1.5 12h-5Z" fill="#f5b453"/></svg>',
    "cs-lab": '<svg class="art" viewBox="0 0 120 90" fill="none"><rect x="14" y="8" width="92" height="60" rx="6" fill="#1f7bff" fill-opacity=".1" stroke="#6aa8ff" stroke-width="3"/><path d="M46 30 36 38l10 8M74 30l10 8-10 8M64 26l-8 24" stroke="#6aa8ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 74h112l-6 8H10Z" fill="#1f7bff" fill-opacity=".15" stroke="#6aa8ff" stroke-width="3" stroke-linejoin="round"/></svg>',
  };

  function folderArt(kind) {
    const glyph = {
      "study-notes": '<path d="M55 38c-6-4-14-5-21-3v26c7-2 15-1 21 3 6-4 14-5 21-3V35c-7-2-15-1-21 3Z"/><path d="M55 38v26M62 44h8M62 50h8"/>',
      "ppt-notes": '<path d="M33 34h44M36 34v22h38V34M55 56v6M49 68l6-6 6 6"/><path d="m43 50 6-7 5 4 8-9"/>',
      "previous-year-questions": '<path d="M42 31h18l9 9v28H42Z"/><path d="M60 31v9h9"/><path d="M51 47a4.5 4.5 0 1 1 6 4.2c-1 .5-1.5 1.3-1.5 2.3V55M55.5 60v.5"/>',
    }[kind];
    return `<svg class="f" viewBox="0 0 110 86" fill="none"><defs><linearGradient id="fg-${kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f03a45"/><stop offset="1" stop-color="#a50f19"/></linearGradient></defs>
      <path d="M6 14a6 6 0 0 1 6-6h26l8 8h52a6 6 0 0 1 6 6v6H6Z" fill="#7e0d15"/><rect x="6" y="20" width="98" height="60" rx="8" fill="url(#fg-${kind})"/>
      <rect x="6" y="20" width="98" height="60" rx="8" stroke="#fff" stroke-opacity=".12"/>
      <g stroke="#fff" stroke-opacity=".92" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">${glyph}</g></svg>`;
  }

  const brandRow = () => `<div class="brand"><img class="aspire" src="assets/aspire-logo.png" alt="ASPIRE Education"><span class="divider"></span><img class="codex" src="assets/codex-logo.png" alt="CODEX"></div>`;
  const brandStack = (size, extra = "") => `<div class="brand-stack ${size} ${extra}"><img class="aspire" src="assets/aspire-logo.png" alt="ASPIRE Education"><span class="divider"></span><img class="codex" src="assets/codex-logo.png" alt="CODEX"></div>`;

  const IG = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".35" stop-color="#fa7e1e"/><stop offset=".6" stop-color="#d62976"/><stop offset=".8" stop-color="#962fbf"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igg)"/><rect x="6.5" y="6.5" width="11" height="11" rx="5.5" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="17.3" cy="6.8" r="1.1" fill="#fff"/></svg>';
  const SITE_FOOTER = `<footer class="site-foot"><div class="in">
    <div class="sf-left"><div class="logo"><img src="assets/aspire-banner.png" alt="ASPIRE — Biology Science and Computer Science"></div><div class="sf-legacy">One Legacy. Since 2002</div></div>
    <div class="sf-right">
      <div class="sf-addr">BTS Road Attingal</div>
      <div class="sf-phones"><a href="tel:+919961992735">9961992735</a><a href="tel:+919495915035">9495915035</a></div>
      <a class="sf-small" href="https://www.instagram.com/aspire_education_attingal/" target="_blank" rel="noopener">${IG}<span>aspire_education_attingal</span></a>
      <a class="sf-small" href="https://www.aspirants.org" target="_blank" rel="noopener">www.aspirants.org</a>
    </div></div></footer>`;

  /* ---------------- auth views ---------------- */
  function pwField(name, placeholder, auto) {
    return `<div class="field">${I.lock}<input class="input" name="${name}" type="password" placeholder="${placeholder}" autocomplete="${auto}" required style="padding-right:48px">
      <button type="button" class="eye" aria-label="Show password">${I.eye}</button></div>`;
  }
  function wireEyes(root) {
    $$(".eye", root).forEach((b) => b.addEventListener("click", () => {
      const inp = b.previousElementSibling;
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      b.innerHTML = show ? I.eyeOff : I.eye;
      b.setAttribute("aria-label", show ? "Hide password" : "Show password");
    }));
  }

  function loginView() {
    window.Particles?.resume();
    app.innerHTML = `<div class="auth">
      ${brandStack("xl")}
      <form class="card-form glass rise" style="--i:3" id="f" novalidate>
        <h1>Sign in</h1>
        <div class="field">${I.user}<input class="input" name="username" placeholder="Username" autocomplete="username" required autofocus></div>
        ${pwField("password", "Password", "current-password")}
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;color:var(--muted);margin:2px 0 14px"><input type="checkbox" name="remember"> Keep me signed in on this device</label>
        <p class="msg" id="m"></p>
        <button class="btn block" type="submit">Login <span class="arrow">${I.arrow}</span></button>
        <a class="linkbtn" href="#/register">${I.userPlus} New student? Register</a>
      </form></div>`;
    wireEyes(app);
    $("#f").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), btn = $("button[type=submit]", e.target);
      busy(btn, true);
      try {
        const r = await api("login", { username: fd.get("username"), password: fd.get("password"), ua: navigator.userAgent });
        S.token = r.token; S.user = r.user;
        const remember = !!fd.get("remember");
        store("aspire_token", r.token, remember);
        store("aspire_user", JSON.stringify(r.user), remember);
        go(r.user.mustChange ? "#/account" : r.user.role === "ADMIN" ? "#/admin" : "#/");
      } catch (err) { busy(btn, false); showMsg($("#m"), err.message); }
    });
  }

  function registerView() {
    window.Particles?.resume();
    app.innerHTML = `<div class="auth">
      ${brandStack("md")}
      <form class="card-form glass rise" style="--i:2" id="f" novalidate>
        <h1>Student registration</h1>
        <div class="field">${I.id}<input class="input" name="name" placeholder="Full name" autocomplete="name" maxlength="80" required></div>
        <div class="field">${I.user}<input class="input" name="username" placeholder="Username" autocomplete="username" maxlength="32" required></div>
        <div class="field">${I.mail}<input class="input" name="email" type="email" placeholder="Email" autocomplete="email" maxlength="120" required></div>
        ${pwField("password", "Password", "new-password")}
        ${pwField("confirm", "Confirm password", "new-password")}
        <p class="hint">At least 8 characters, with letters and numbers. Once approved, you get Plus One, Plus Two and CS Lab.</p>
        <p class="msg" id="m"></p>
        <button class="btn block" type="submit">Send request <span class="arrow">${I.arrow}</span></button>
        <a class="linkbtn" href="#/login">${I.back} Back to login</a>
      </form></div>`;
    wireEyes(app);
    $("#f").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), btn = $("button[type=submit]", e.target), m = $("#m");
      if (fd.get("password") !== fd.get("confirm")) return showMsg(m, "Passwords do not match");
      busy(btn, true);
      try {
        await api("register", { name: fd.get("name"), username: fd.get("username"), email: fd.get("email"), password: fd.get("password") });
        go("#/pending");
      } catch (err) { busy(btn, false); showMsg(m, err.message); }
    });
  }

  function pendingView() {
    app.innerHTML = `<div class="auth">${brandStack("md")}
      <div class="card-form glass rise" style="--i:2;text-align:center">
        <div style="width:60px;height:60px;margin:0 auto 18px;border-radius:18px;display:grid;place-items:center;color:var(--gold-2);background:rgba(229,154,43,.1);border:1px solid rgba(229,154,43,.3);animation:float 3s ease-in-out infinite">${I.hourglass}</div>
        <h1 style="margin-bottom:8px">Request sent</h1>
        <p style="color:var(--muted);font-size:14px;line-height:1.6;margin:0 0 22px">Your registration is waiting for approval from ASPIRE Education. You'll get an email when you can sign in.</p>
        <a class="btn ghost block" href="#/login">${I.back} Back to login</a>
      </div></div>`;
  }

  /* ---------------- app shell ---------------- */
  function shell(active, inner, footer = true) {
    window.Particles?.resume();
    const nav = [{ href: "#/", icon: I.home, label: "Home", key: "home" }]
      .concat(COURSES.map((c) => ({ href: `#/c/${c.slug}`, icon: COURSE_ICON[c.slug], label: c.label, key: c.slug })));
    if (S.user?.role === "ADMIN") nav.push({ href: "#/admin", icon: I.shieldUser, label: "Admin", key: "admin" });
    const pending = S.users ? S.users.filter((u) => u.status === "PENDING").length : 0;
    const link = (n, withLabel) => `<a href="${n.href}" class="${active === n.key ? "active" : ""}" data-tip="${n.label}" aria-label="${n.label}">${n.icon}${withLabel ? n.label : ""}${n.key === "admin" && pending ? `<span class="badge">${pending}</span>` : ""}</a>`;
    app.innerHTML = `<div class="shell">
      <aside class="rail"><a href="#/" aria-label="Home"><img class="mark" src="assets/aspire-mark.png" alt="ASPIRE"></a>
        <nav>${nav.map((n) => link(n)).join("")}</nav>
        <button data-logout aria-label="Log out" title="Log out">${I.out}</button></aside>
      <div class="main">
        <header class="topbar"><div class="topbar-inner"><a href="#/">${brandRow()}</a>
          <a class="who" href="#/account"><span class="av">${I.user}</span><span class="n"><b>${esc(S.user?.name)}</b><small>@${esc(S.user?.username)}</small></span></a></div></header>
        <main class="content">${inner}</main>
        ${footer ? SITE_FOOTER : ""}
      </div>
      <nav class="bottombar">${nav.map((n) => link(n, true)).join("")}<a href="#" data-logout>${I.out}Logout</a></nav></div>`;
    const foot = $(".site-foot");
    if (foot) {
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { foot.classList.add("in-view"); io.disconnect(); } }), { threshold: 0.2 });
        io.observe(foot);
      } else foot.classList.add("in-view");
    }
    $$("[data-logout]").forEach((b) => b.addEventListener("click", async (e) => {
      e.preventDefault();
      try { await api("logout"); } catch {}
      signOutLocal();
      go("#/login");
    }));
  }

  function title(text, back, tone, sub) {
    return `<div class="title rise">${back ? `<a class="back" href="${back}" aria-label="Back">${I.back}</a>` : ""}
      <div><h1>${esc(text)}</h1><div class="bar ${tone === "red" ? "" : tone || ""}"></div>${sub ? `<div class="sub">${esc(sub)}</div>` : ""}</div></div>`;
  }

  async function ensureContent(force) {
    if (S.content && !force) return;
    const r = await api("content");
    S.content = r.content;
    S.courses = r.courses;
  }
  const chaptersOf = (c, f) => (S.content && S.content[c] && S.content[c][f]) || [];

  function loadingShell(active) {
    shell(active, `<div class="skeleton"></div><div class="skeleton" style="opacity:.7"></div><div class="skeleton" style="opacity:.4"></div>`, false);
  }

  /* ---------------- student views ---------------- */
  async function homeView() {
    if (!S.content) { loadingShell("home"); await ensureContent(); }
    const first = esc((S.user.name || "").split(" ")[0]);
    shell("home", `<p class="welcome rise">Welcome, <b>${first}</b></p><div class="grid3">${COURSES.map((c, i) => {
      const locked = !S.courses.includes(c.slug);
      const inner = `${c.slug === "cs-lab" ? '<img class="codex-badge" src="assets/codex-logo.png" alt="CODEX">' : ""}
        ${ART[c.slug]}<h2>${c.label}</h2>
        <div class="foot"><span>${locked ? "Not assigned" : "3 folders"}</span><span class="go">${locked ? I.lock : I.arrow}</span></div>`;
      return locked
        ? `<div class="course ${c.tone} locked rise" style="--i:${i + 1}" title="Ask ASPIRE Education to assign this course">${inner}</div>`
        : `<a class="course ${c.tone} rise" style="--i:${i + 1}" href="#/c/${c.slug}">${inner}</a>`;
    }).join("")}</div>`);
  }

  function lockedView(c) {
    shell(c.slug, `<div class="card-form glass rise" style="margin:40px auto;text-align:center">
      <div style="opacity:.6;display:flex;justify-content:center;margin-bottom:12px">${I.lock}</div>
      <h1>${c.label} is not assigned to you</h1><p style="color:var(--muted);font-size:14px">Contact ASPIRE Education if you should have access.</p>
      <a class="btn ghost" href="#/">Back to home</a></div>`);
  }

  async function courseView(c) {
    if (!S.content) { loadingShell(c.slug); await ensureContent(); }
    if (!S.courses.includes(c.slug)) return lockedView(c);
    shell(c.slug, title(c.label, "#/", c.tone) + `<div class="grid3">${FOLDERS.map((f, i) => {
      const n = chaptersOf(c.slug, f.slug).length;
      return `<a class="folder glass rise" style="--i:${i + 1}" href="#/c/${c.slug}/${f.slug}">${folderArt(f.slug)}<h2>${f.label}</h2>
        <div class="foot"><span>${n} ${n === 1 ? "chapter" : "chapters"}</span><span class="go">${I.arrow}</span></div></a>`;
    }).join("")}</div>`);
  }

  async function folderView(c, f) {
    if (!S.content) { loadingShell(c.slug); await ensureContent(); }
    if (!S.courses.includes(c.slug)) return lockedView(c);
    const list = chaptersOf(c.slug, f.slug);
    const body = list.length
      ? `<ul class="chapters">${list.map((ch, i) => `<li class="rise" style="--i:${Math.min(i, 12) + 1}">
          <a class="chapter glass" href="#/c/${c.slug}/${f.slug}/${i + 1}"><span class="num">${i + 1}</span>
          <span class="txt"><div class="name">${esc(ch.chapter)}</div>${ch.note ? `<div class="note">${esc(ch.note)}</div>` : ""}</span>
          <span class="chev">${I.next}</span></a></li>`).join("")}</ul>`
      : `<div class="empty glass rise" style="--i:1"><div style="opacity:.3;display:flex;justify-content:center;margin-bottom:12px">${I.file}</div>No chapters have been added here yet.</div>`;
    shell(c.slug, title(f.label, `#/c/${c.slug}`, c.tone, c.label) + body);
  }

  async function viewerView(c, f, n) {
    if (!S.content) { loadingShell(c.slug); await ensureContent(); }
    const list = chaptersOf(c.slug, f.slug);
    const ch = list[n - 1];
    const src = ch && embedUrl(ch.link);
    if (!src) return folderView(c, f);
    window.Particles?.pause();
    const to = (k) => (list[k - 1] ? `#/c/${c.slug}/${f.slug}/${k}` : null);
    const prev = to(n - 1), next = to(n + 1);
    app.innerHTML = `<div class="viewer noselect fade">
      <div class="viewer-bar">
        <a class="back" href="#/c/${c.slug}/${f.slug}" aria-label="Back">${I.back}</a>
        <div class="t"><b>${esc(ch.chapter)}</b><small>${c.label} · ${f.label}</small></div>
        <div class="nav">
          <a href="${prev || "#"}" class="${prev ? "" : "off"}" aria-label="Previous chapter">${I.prev}<span>Previous</span></a>
          <a href="${next || "#"}" class="${next ? "" : "off"}" aria-label="Next chapter"><span>Next</span>${I.next}</a>
        </div>${brandRow()}
      </div>
      <div class="notice">${I.shield} View only. Downloading and printing are turned off for ASPIRE study materials.</div>
      <div class="frame-wrap">
        <div class="loading"><div><span class="spinner"></span>Opening ${esc(ch.chapter)}…</div></div>
        <iframe src="${esc(src)}" title="${esc(ch.chapter)}" referrerpolicy="no-referrer"></iframe>
        <div class="shield" aria-hidden="true"></div>
      </div></div>`;
    const fr = $("iframe");
    fr.addEventListener("load", () => { fr.classList.add("loaded"); $(".loading")?.remove(); });
  }

  function accountView() {
    const forced = S.user.mustChange;
    shell("account", title("Account", forced ? null : "#/") + `
      <div class="panel glass rise" style="--i:1;max-width:560px">
        <h2>${I.user} ${esc(S.user.name)}</h2>
        <p style="margin:0;color:var(--muted);font-size:14px;line-height:1.8">@${esc(S.user.username)}<br>${esc(S.user.email)}</p>
        <div class="chips" style="margin-top:12px">${(S.user.courses || []).map((c) => `<span class="chip ${c}">${course(c)?.label}</span>`).join("")}</div>
      </div>
      <form class="panel glass rise" style="--i:2;max-width:560px" id="pw">
        <h2>${I.key} Change password</h2>
        ${forced ? '<p class="msg show" style="color:var(--gold-2);background:rgba(229,154,43,.1);border:1px solid rgba(229,154,43,.3)">Your password was reset. Set a new password to continue.</p>' : ""}
        ${pwField("current", forced ? "Temporary password" : "Current password", "current-password")}
        ${pwField("next", "New password", "new-password")}
        ${pwField("confirm", "Confirm new password", "new-password")}
        <p class="msg" id="m"></p>
        <button class="btn" type="submit">Update password</button>
      </form>`, false);
    wireEyes(app);
    $("#pw").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), btn = $("button[type=submit]", e.target), m = $("#m");
      if (fd.get("next") !== fd.get("confirm")) return showMsg(m, "New passwords do not match");
      busy(btn, true);
      try {
        await api("changePassword", { current: fd.get("current"), next: fd.get("next") });
        S.user.mustChange = false;
        store("aspire_user", JSON.stringify(S.user), !!localStorage.getItem("aspire_token"));
        e.target.reset(); busy(btn, false);
        showMsg(m, "Password updated.", true);
        toast("Password updated");
      } catch (err) { busy(btn, false); showMsg(m, err.message); }
    });
  }

  /* ---------------- admin ---------------- */
  function modal(html) {
    const el = document.createElement("div");
    el.className = "modal";
    el.innerHTML = `<div class="box">${html}</div>`;
    el.addEventListener("mousedown", (e) => { if (e.target === el) el.remove(); });
    document.body.appendChild(el);
    return el;
  }
  function confirmBox(text, okLabel = "Confirm", danger = true) {
    return new Promise((res) => {
      const m = modal(`<h3>Please confirm</h3><p>${text}</p><div class="row-actions"><button class="btn ghost" data-no>Cancel</button><button class="btn ${danger ? "" : "green"}" data-yes>${okLabel}</button></div>`);
      $("[data-no]", m).onclick = () => { m.remove(); res(false); };
      $("[data-yes]", m).onclick = () => { m.remove(); res(true); };
    });
  }
  const pickCourses = (name, selected) => `<div class="courses-pick">${COURSES.map((c) =>
    `<label><input type="checkbox" name="${name}" value="${c.slug}" ${selected.includes(c.slug) ? "checked" : ""}><span>${c.label}</span></label>`).join("")}</div>`;

  async function adminView(tab) {
    if (S.user.role !== "ADMIN") return go("#/");
    tab = ["requests", "students", "chapters", "activity"].includes(tab) ? tab : "requests";
    if (!S.users) { loadingShell("admin"); S.users = (await api("adminUsers")).users; }
    const pending = S.users.filter((u) => u.status === "PENDING");
    const tabs = `<nav class="tabs glass rise" style="--i:1">${[
      ["requests", `Requests${pending.length ? `<span class="count">${pending.length}</span>` : ""}`],
      ["students", "Students"], ["chapters", "Chapters"], ["activity", "Login activity"],
    ].map(([k, l]) => `<a href="#/admin/${k}" class="${tab === k ? "active" : ""}">${l}</a>`).join("")}</nav>`;
    const head = title("Admin", null, "red");
    if (tab === "requests") return adminRequests(head + tabs, pending);
    if (tab === "students") return adminStudents(head + tabs);
    if (tab === "chapters") return adminChapters(head + tabs);
    return adminActivity(head + tabs);
  }

  async function refreshUsers() { S.users = (await api("adminUsers")).users; }

  function adminRequests(top, pending) {
    shell("admin", top + (pending.length ? pending.map((u, i) => `
      <div class="req glass rise" style="--i:${i + 2}" data-id="${u.id}">
        <div class="who2"><b>${esc(u.name)}</b><small>@${esc(u.username)} · ${esc(u.email)}<br>Requested ${fmt(u.createdAt)} · gets all courses when approved</small></div>
        <div style="display:flex;gap:8px"><button class="btn green small" data-approve>${I.check} Approve</button><button class="btn small" data-reject>${I.x} Reject</button></div>
      </div>`).join("") : `<div class="empty glass rise" style="--i:2">No pending registration requests.</div>`), false);
    $$(".req").forEach((row) => {
      const id = row.dataset.id;
      $("[data-approve]", row).onclick = async (e) => {
        busy(e.currentTarget, true);
        try { await api("adminUser", { id, op: "approve" }); await refreshUsers(); toast("Approved"); adminView("requests"); }
        catch (err) { toast(err.message, true); busy(e.currentTarget, false); }
      };
      $("[data-reject]", row).onclick = async (e) => {
        if (!(await confirmBox("Reject this registration request?", "Reject"))) return;
        busy(e.target.closest("button"), true);
        try { await api("adminUser", { id, op: "reject" }); await refreshUsers(); toast("Rejected"); adminView("requests"); }
        catch (err) { toast(err.message, true); }
      };
    });
  }

  function adminStudents(top) {
    const others = S.users.filter((u) => u.status !== "PENDING");
    shell("admin", top + `
      <div class="filters rise" style="--i:2"><input class="input" id="q" placeholder="Search name, username or email">
        <select class="select" id="st"><option value="">All statuses</option><option>APPROVED</option><option>DISABLED</option><option>REJECTED</option></select></div>
      <div class="table-wrap glass rise" style="--i:3"><table><thead><tr><th>Student</th><th>Email</th><th>Status</th><th>Registered</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody id="tb"></tbody></table></div>`, false);
    const draw = () => {
      const q = $("#q").value.trim().toLowerCase(), st = $("#st").value;
      const rows = others.filter((u) => (!st || u.status === st) && (!q || [u.name, u.username, u.email].join(" ").toLowerCase().includes(q)));
      $("#tb").innerHTML = rows.length ? rows.map((u) => `<tr data-id="${u.id}">
        <td><b>${esc(u.name)}</b><small>@${esc(u.username)}</small></td><td>${esc(u.email)}</td>
        <td><span class="pill ${u.status}">${u.status.toLowerCase()}</span></td><td>${fmt(u.createdAt, { day: "2-digit", month: "short", year: "numeric" })}</td>
        <td style="text-align:right"><div style="display:inline-flex;gap:6px">
          <button class="btn ghost icon" data-op="reset" title="Reset password">${I.key}</button>
          ${u.status === "APPROVED" ? `<button class="btn ghost icon" data-op="disable" title="Disable">${I.power}</button>`
            : `<button class="btn ghost icon" data-op="enable" title="${u.status === "REJECTED" ? "Approve" : "Reactivate"}" style="color:#86efac">${I.power}</button>`}
          ${u.status !== "APPROVED" ? `<button class="btn ghost icon" data-op="delete" title="Delete">${I.trash}</button>` : ""}
        </div></td></tr>`).join("") : `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--muted)">No students found.</td></tr>`;
    };
    draw();
    $("#q").oninput = draw;
    $("#st").onchange = draw;
    $("#tb").addEventListener("click", async (e) => {
      const b = e.target.closest("button[data-op]");
      if (!b) return;
      const u = S.users.find((x) => x.id === b.closest("tr").dataset.id);
      const op = b.dataset.op;
      try {
        if (op === "enable" && u.status === "REJECTED") {
          if (!(await confirmBox(`Approve @${esc(u.username)}? They will get all courses.`, "Approve", false))) return;
          busy(b, true);
          await api("adminUser", { id: u.id, op: "approve" });
          await refreshUsers(); toast("Approved"); return adminView("students");
        }
        const text = { reset: `Reset the password for @${esc(u.username)}? You'll get a temporary password to give them.`, disable: `Disable @${esc(u.username)}? They will be signed out immediately.`,
          enable: `Reactivate @${esc(u.username)}?`, delete: `Permanently delete @${esc(u.username)}? This cannot be undone.` }[op];
        if (!(await confirmBox(text, "Confirm", op !== "enable"))) return;
        busy(b, true);
        const r = await api("adminUser", { id: u.id, op });
        if (r.tempPassword) {
          const m = modal(`<h3>Temporary password</h3><p>Give this to @${esc(u.username)} privately. They'll be asked to change it after signing in.</p>
            <div class="temp">${esc(r.tempPassword)}</div><div class="row-actions"><button class="btn" data-no>Done</button></div>`);
          $("[data-no]", m).onclick = () => m.remove();
        }
        await refreshUsers(); toast("Done"); adminView("students");
      } catch (err) { toast(err.message, true); busy(b, false); }
    });
  }

  async function adminChapters(top) {
    if (!S.content) await ensureContent();
    const sel = (load("aspire_admin_sel") || "plus-one|study-notes").split("|");
    let curC = course(sel[0]) ? sel[0] : "plus-one", curF = folder(sel[1]) ? sel[1] : "study-notes";
    const opts = (list, v) => list.map((x) => `<option value="${x.slug}" ${x.slug === v ? "selected" : ""}>${x.label}</option>`).join("");
    shell("admin", top + `
      <form class="panel glass rise" style="--i:2" id="add">
        <h2>${I.plus} Add a chapter</h2>
        <div class="form-grid">
          <label><span class="label">Course</span><select class="select" name="course">${opts(COURSES, curC)}</select></label>
          <label><span class="label">Folder</span><select class="select" name="folder">${opts(FOLDERS, curF)}</select></label>
          <label class="full"><span class="label">Chapter name</span><input class="input" name="chapter" maxlength="150" placeholder="e.g. Chapter 3 - Data Representation" required></label>
          <label class="full"><span class="label">Google Drive link</span><input class="input" name="link" placeholder="Paste the Drive share link" required></label>
          <label class="full"><span class="label">Note (optional)</span><input class="input" name="note" maxlength="200" placeholder="e.g. Updated March 2026"></label>
        </div>
        <p class="msg" id="m" style="margin-top:14px"></p>
        <div class="row-actions"><button class="btn" type="submit">${I.plus} Add chapter</button></div>
      </form>
      <div class="panel glass rise" style="--i:3">
        <h2>${I.books} Chapters in <span id="lbl"></span></h2>
        <div class="filters"><select class="select" id="fc">${opts(COURSES, curC)}</select><select class="select" id="ff">${opts(FOLDERS, curF)}</select></div>
        <div id="list"></div>
      </div>`, false);

    const draw = () => {
      $("#lbl").textContent = `${course(curC).label} · ${folder(curF).label}`;
      const list = chaptersOf(curC, curF);
      $("#list").innerHTML = list.length ? list.map((ch, i) => `<div class="ch-item glass" data-id="${ch.id}">
        <span class="num" style="width:32px;height:32px;display:grid;place-items:center;border-radius:9px;font-size:13px;font-weight:700;color:var(--red-2);background:rgba(225,29,42,.1);border:1px solid rgba(225,29,42,.3)">${i + 1}</span>
        <div class="txt"><b>${esc(ch.chapter)}</b><small>${esc(ch.link)}</small></div>
        <div class="acts"><button class="btn ghost icon" data-op="up" title="Move up" ${i === 0 ? "disabled" : ""}>${I.up}</button>
        <button class="btn ghost icon" data-op="down" title="Move down" ${i === list.length - 1 ? "disabled" : ""}>${I.down}</button>
        <a class="btn ghost icon" href="#/c/${curC}/${curF}/${i + 1}" title="Open">${I.eye}</a>
        <button class="btn ghost icon" data-op="edit" title="Edit">${I.edit}</button>
        <button class="btn ghost icon" data-op="delete" title="Delete">${I.trash}</button></div></div>`).join("")
        : `<div class="empty" style="padding:30px">No chapters here yet.</div>`;
    };
    const setSel = (c, f) => { curC = c; curF = f; store("aspire_admin_sel", `${c}|${f}`, true); $("#fc").value = c; $("#ff").value = f; draw(); };
    draw();
    $("#fc").onchange = () => setSel($("#fc").value, curF);
    $("#ff").onchange = () => setSel(curC, $("#ff").value);

    $("#add").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target), btn = $("button[type=submit]", e.target), m = $("#m");
      if (!embedUrl(fd.get("link"))) return showMsg(m, "That doesn't look like a Google Drive, Docs or Slides link.");
      busy(btn, true);
      try {
        await api("adminChapter", { op: "add", course: fd.get("course"), folder: fd.get("folder"), chapter: fd.get("chapter"), link: fd.get("link"), note: fd.get("note") });
        await ensureContent(true);
        e.target.chapter.value = ""; e.target.link.value = ""; e.target.note.value = "";
        busy(btn, false); m.className = "msg";
        toast("Chapter added");
        setSel(fd.get("course"), fd.get("folder"));
      } catch (err) { busy(btn, false); showMsg(m, err.message); }
    });

    $("#list").addEventListener("click", async (e) => {
      const b = e.target.closest("button[data-op]");
      if (!b) return;
      const id = b.closest(".ch-item").dataset.id;
      const ch = chaptersOf(curC, curF).find((x) => x.id === id);
      const op = b.dataset.op;
      try {
        if (op === "edit") {
          const m = modal(`<h3>Edit chapter</h3><form id="ed" class="form-grid">
            <label><span class="label">Course</span><select class="select" name="course">${opts(COURSES, curC)}</select></label>
            <label><span class="label">Folder</span><select class="select" name="folder">${opts(FOLDERS, curF)}</select></label>
            <label class="full"><span class="label">Chapter name</span><input class="input" name="chapter" value="${esc(ch.chapter)}" maxlength="150"></label>
            <label class="full"><span class="label">Google Drive link</span><input class="input" name="link" value="${esc(ch.link)}"></label>
            <label class="full"><span class="label">Note</span><input class="input" name="note" value="${esc(ch.note)}" maxlength="200"></label>
            <div class="row-actions full"><button type="button" class="btn ghost" data-no>Cancel</button><button class="btn" type="submit">Save</button></div></form>`);
          $("[data-no]", m).onclick = () => m.remove();
          $("#ed", m).onsubmit = async (ev) => {
            ev.preventDefault();
            const fd = new FormData(ev.target), sb = $("button[type=submit]", ev.target);
            if (!embedUrl(fd.get("link"))) return toast("That isn't a Google Drive link", true);
            busy(sb, true);
            try {
              await api("adminChapter", { op: "edit", id, course: fd.get("course"), folder: fd.get("folder"), chapter: fd.get("chapter"), link: fd.get("link"), note: fd.get("note") });
              await ensureContent(true); m.remove(); toast("Saved"); setSel(fd.get("course"), fd.get("folder"));
            } catch (err) { toast(err.message, true); busy(sb, false); }
          };
          return;
        }
        if (op === "delete" && !(await confirmBox(`Remove "${esc(ch.chapter)}" from the portal? (The file stays in your Google Drive.)`, "Remove"))) return;
        busy(b, true);
        await api("adminChapter", op === "delete" ? { op, id } : { op: "move", id, dir: op });
        await ensureContent(true);
        draw();
        if (op === "delete") toast("Removed");
      } catch (err) { toast(err.message, true); busy(b, false); }
    });
  }

  async function adminActivity(top) {
    shell("admin", top + `<div class="skeleton"></div><div class="skeleton"></div>`, false);
    let log;
    try { log = (await api("adminLog")).log; } catch (err) { toast(err.message, true); log = []; }
    const today = new Date().toDateString();
    const ok = log.filter((l) => l.success), bad = log.filter((l) => !l.success);
    shell("admin", top + `
      <div class="stat-row">${[
        [log.filter((l) => new Date(l.time).toDateString() === today && l.success).length, "Sign-ins today"],
        [new Set(ok.map((l) => l.username)).size, "Unique users"],
        [ok.filter((l) => !l.logoutAt).length, "Active sessions"],
        [bad.filter((l) => Date.now() - new Date(l.time) < 864e5).length, "Failed (24h)"],
      ].map(([v, l], i) => `<div class="stat glass rise" style="--i:${i + 2}"><b>${v}</b><small>${l}</small></div>`).join("")}</div>
      <div class="filters rise" style="--i:3"><input class="input" id="q" placeholder="Search username or name">
        <input class="input" type="date" id="from" style="color-scheme:dark"><input class="input" type="date" id="to" style="color-scheme:dark">
        <select class="select" id="res"><option value="">All results</option><option value="ok">Success</option><option value="bad">Failed</option></select></div>
      <div class="table-wrap glass rise" style="--i:4"><table><thead><tr><th>Username</th><th>Name</th><th>Login date</th><th>Login time</th><th>Logout time</th><th>Device</th><th>Result</th><th>Duration</th></tr></thead>
      <tbody id="tb"></tbody></table></div>
      <p class="hint" style="margin-top:10px">IP addresses aren't available on the free Google backend.</p>`, false);
    const draw = () => {
      const q = $("#q").value.trim().toLowerCase(), from = $("#from").value, to = $("#to").value, res = $("#res").value;
      const rows = log.filter((l) => {
        const d = new Date(l.time);
        if (q && !`${l.username} ${l.name}`.toLowerCase().includes(q)) return false;
        if (from && d < new Date(from + "T00:00")) return false;
        if (to && d > new Date(to + "T23:59:59")) return false;
        if (res === "ok" && !l.success) return false;
        if (res === "bad" && l.success) return false;
        return true;
      }).slice(0, 300);
      $("#tb").innerHTML = rows.length ? rows.map((l) => `<tr>
        <td><b>@${esc(l.username)}</b>${l.role === "ADMIN" ? ' <span class="pill REJECTED" style="font-size:9px">admin</span>' : ""}</td><td>${esc(l.name) || "—"}</td>
        <td>${fmt(l.time, { day: "2-digit", month: "short", year: "numeric" })}</td><td>${fmt(l.time, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
        <td>${l.logoutAt ? fmt(l.logoutAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + (l.logoutReason && l.logoutReason !== "Logged out" ? `<small>${esc(l.logoutReason)}</small>` : "") : l.success ? '<span class="pill ACTIVE">active</span>' : "—"}</td>
        <td>${esc(l.device)}<small>${esc(l.browser)}</small></td>
        <td><span class="pill ${l.success ? "SUCCESS" : "FAILED"}">${l.success ? "success" : "failed"}</span>${!l.success && l.reason ? `<small>${esc(l.reason)}</small>` : ""}</td>
        <td>${l.success ? dur(l.durationSec) : "—"}</td></tr>`).join("") : `<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--muted)">No activity found.</td></tr>`;
    };
    draw();
    ["q", "from", "to", "res"].forEach((id) => $("#" + id).addEventListener("input", draw));
  }

  /* ---------------- router ---------------- */
  async function route() {
    window.scrollTo(0, 0);
    $$(".modal").forEach((m) => m.remove());
    const parts = (location.hash.replace(/^#/, "") || "/").split("/").filter(Boolean);
    const page = parts[0] || "";
    if (!S.token) {
      if (page === "register") return registerView();
      if (page === "pending") return pendingView();
      return loginView();
    }
    if (page === "login" || page === "register" || page === "pending") return go(S.user.role === "ADMIN" ? "#/admin" : "#/");
    if (S.user.mustChange && page !== "account") return go("#/account");
    try {
      if (page === "account") return accountView();
      if (page === "admin") return await adminView(parts[1]);
      if (page === "c") {
        const c = course(parts[1]), f = folder(parts[2]);
        if (c && f && parts[3]) return await viewerView(c, f, parseInt(parts[3], 10) || 1);
        if (c && f) return await folderView(c, f);
        if (c) return await courseView(c);
      }
      return await homeView();
    } catch (err) {
      if (S.token) shell("home", `<div class="card-form glass rise" style="margin:40px auto;text-align:center"><h1>Something went wrong</h1>
        <p style="color:var(--muted);font-size:14px">${esc(err.message)}</p><button class="btn" id="retry">Try again</button></div>`, false);
      $("#retry")?.addEventListener("click", () => { S.content = null; S.users = null; route(); });
    }
  }
  window.addEventListener("hashchange", route);

  /* light deterrents — no website can stop screenshots */
  document.addEventListener("contextmenu", (e) => { if (!e.target.closest("input, textarea")) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => e.preventDefault());
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && ["s", "p", "u"].includes(e.key.toLowerCase())) e.preventDefault();
  });

  /* restore a saved session */
  S.token = load("aspire_token");
  try { S.user = JSON.parse(load("aspire_user") || "null"); } catch { S.user = null; }
  if (!S.user) S.token = null;
  route();
  if (S.token) api("me").then((r) => { S.user = r.user; }).catch(() => {});
})();
