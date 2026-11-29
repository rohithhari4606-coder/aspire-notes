/* ASPIRE Student Portal — front end. You don't need to edit this file. */
(function () {
  "use strict";

  const COURSES = [
    { slug: "plus-one", label: "Plus One", tone: "red" },
    { slug: "plus-two", label: "Plus Two", tone: "gold" },
    { slug: "cs-lab", label: "CS Lab", tone: "blue" },
  ];
  // "store" is the folder name saved in the Google Sheet
  const FOLDERS = [
    { slug: "study-notes", store: "study-notes", label: "Study Notes", art: "study-notes" },
    { slug: "ppt-notes", store: "ppt-notes", label: "PPT Notes", art: "ppt-notes" },
    { slug: "previous-year-questions", store: "previous-year-questions", label: "Previous Year Questions", art: "previous-year-questions" },
  ];
  // CS Lab has two folders: Plus One and Plus Two
  const LAB_FOLDERS = [
    { slug: "plus-one", store: "study-notes", label: "Plus One", art: "lab-one" },
    { slug: "plus-two", store: "ppt-notes", label: "Plus Two", art: "lab-two" },
  ];
  const foldersFor = (c) => (c === "cs-lab" ? LAB_FOLDERS : FOLDERS);
  const app = document.getElementById("app");
  const API = window.API_URL || "";
  const S = { token: null, user: null, content: null, courses: [], users: null };

  /* ---------------- helpers ---------------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const course = (slug) => COURSES.find((c) => c.slug === slug);
  const folder = (slug, c) => foldersFor(c).find((f) => f.slug === slug);
  const folderByStore = (c, store) => foldersFor(c).find((f) => f.store === store);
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
      return m ? `https://drive.google.com/file/d/${m[2]}/preview` : null; // Drive previewer opens Slides, Docs and uploaded .pptx/.docx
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
      "lab-one": '<path d="m45 41-7 6 7 6M65 41l7 6-7 6M58 38l-6 18"/><text x="55" y="34" fill="#fff" stroke="none" font-size="9" font-weight="700" text-anchor="middle" font-family="Inter,Arial">+1</text>',
      "lab-two": '<path d="m45 41-7 6 7 6M65 41l7 6-7 6M58 38l-6 18"/><text x="55" y="34" fill="#fff" stroke="none" font-size="9" font-weight="700" text-anchor="middle" font-family="Inter,Arial">+2</text>',
    }[kind];
    const blue = kind.startsWith("lab");
    const [c1, c2, tab] = blue ? ["#3d8bff", "#0f4fb8", "#0b2f6b"] : ["#f03a45", "#a50f19", "#7e0d15"];
    return `<svg class="f" viewBox="0 0 110 86" fill="none"><defs><linearGradient id="fg-${kind}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <path d="M6 14a6 6 0 0 1 6-6h26l8 8h52a6 6 0 0 1 6 6v6H6Z" fill="${tab}"/><rect x="6" y="20" width="98" height="60" rx="8" fill="url(#fg-${kind})"/>
      <rect x="6" y="20" width="98" height="60" rx="8" stroke="#fff" stroke-opacity=".12"/>
      <g stroke="#fff" stroke-opacity=".92" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none">${glyph}</g></svg>`;
  }

  const brandRow = () => `<div class="brand"><img class="aspire" src="assets/aspire-logo.png" alt="ASPIRE Education"><span class="divider"></span><img class="codex" src="assets/codex-logo.png" alt="CODEX"></div>`;
  const brandStack = (size, extra = "") => `<div class="brand-stack ${size} ${extra}"><img class="aspire" src="assets/aspire-logo.png" alt="ASPIRE Education"><span class="divider"></span><img class="codex" src="assets/codex-logo.png" alt="CODEX"></div>`;

  const IG = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="igg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".35" stop-color="#fa7e1e"/><stop offset=".6" stop-color="#d62976"/><stop offset=".8" stop-color="#962fbf"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs><rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igg)"/><rect x="6.5" y="6.5" width="11" height="11" rx="5.5" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="17.3" cy="6.8" r="1.1" fill="#fff"/></svg>';
  // banner logo is built in, so there's no separate image file to upload
  const BANNER = "data:image/png;base64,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";
  const SITE_FOOTER = `<footer class="site-foot"><div class="in">
    <div class="sf-left"><div class="logo" style="-webkit-mask-image:url(${BANNER});mask-image:url(${BANNER})"><img src="${BANNER}" alt="ASPIRE — Biology Science and Computer Science"></div><div class="sf-legacy">One Legacy. Since 2002</div></div>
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
        await api("register", { name: fd.get("name"), username: fd.get("username"), email: fd.get("email"), password: fd.get("password"), course: "plus-one" });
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
        <header class="topbar"><div class="topbar-inner"><span></span><a class="top-codex" href="#/" aria-label="Home"><img src="assets/codex-logo.png" alt="CODEX"></a>
          <a class="who" href="#/account"><span class="av">${I.user}</span><span class="n"><b>${esc(S.user?.name)}</b><small>@${esc(S.user?.username)}</small></span></a></div></header>
        <main class="content">${inner}</main>
        ${footer ? SITE_FOOTER : ""}
      </div>
      <nav class="bottombar">${nav.map((n) => link(n, true)).join("")}<a href="#" data-logout>${I.out}Logout</a></nav></div>`;
    const foot = $(".site-foot");
    window.Particles?.setQuiet(foot ? $(".site-foot .in") : null);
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
        <div class="foot"><span>${locked ? "Not assigned" : ""}</span><span class="go">${locked ? I.lock : I.arrow}</span></div>`;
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
    const list = foldersFor(c.slug);
    shell(c.slug, title(c.label, "#/", c.tone) + `<div class="grid3 ${list.length === 2 ? "two" : ""}">${list.map((f, i) => {
      const n = chaptersOf(c.slug, f.store).length;
      return `<a class="folder glass rise ${c.slug === "cs-lab" ? "lab" : ""}" style="--i:${i + 1}" href="#/c/${c.slug}/${f.slug}">${folderArt(f.art)}<h2>${f.label}</h2>
        <div class="foot"><span>${n} ${n === 1 ? "chapter" : "chapters"}</span><span class="go">${I.arrow}</span></div></a>`;
    }).join("")}</div>`);
  }

  async function folderView(c, f) {
    if (!S.content) { loadingShell(c.slug); await ensureContent(); }
    if (!S.courses.includes(c.slug)) return lockedView(c);
    const list = chaptersOf(c.slug, f.store);
    const body = list.length
      ? `<ul class="chapters">${list.map((ch, i) => {
          const inner = `<span class="num">${i + 1}</span>
          <span class="txt"><div class="name">${esc(ch.chapter)}</div>${ch.note ? `<div class="note">${esc(ch.note)}</div>` : ""}</span>`;
          return `<li class="rise" style="--i:${Math.min(i, 12) + 1}">${ch.locked && S.user.role !== "ADMIN"
            ? `<div class="chapter glass soon">${inner}<span class="tag">${I.lock} Locked</span></div>`
            : `<a class="chapter glass" href="#/c/${c.slug}/${f.slug}/${i + 1}">${inner}<span class="chev">${I.next}</span></a>`}</li>`;
        }).join("")}</ul>`
      : `<div class="empty glass rise" style="--i:1"><div style="opacity:.3;display:flex;justify-content:center;margin-bottom:12px">${I.file}</div>No chapters have been added here yet.</div>`;
    shell(c.slug, title(f.label, `#/c/${c.slug}`, c.tone, c.label) + body);
  }

  async function viewerView(c, f, n) {
    if (!S.content) { loadingShell(c.slug); await ensureContent(); }
    const list = chaptersOf(c.slug, f.store);
    const ch = list[n - 1];
    const src = ch && !(ch.locked && S.user.role !== "ADMIN") && embedUrl(ch.link);
    if (!src) return folderView(c, f);
    window.Particles?.pause();
    const to = (k) => (list[k - 1] && !(list[k - 1].locked && S.user.role !== "ADMIN") ? `#/c/${c.slug}/${f.slug}/${k}` : null);
    const prev = to(n - 1), next = to(n + 1);
    app.innerHTML = `<div class="viewer noselect fade">
      <div class="viewer-bar">
        <a class="back" href="#/c/${c.slug}/${f.slug}" aria-label="Back">${I.back}</a>
        <div class="t"><b>${esc(ch.chapter)}</b><small>${c.label} · ${f.label}</small></div>
        <div class="nav">
          <a href="${prev || "#"}" class="${prev ? "" : "off"}" aria-label="Previous chapter">${I.prev}<span>Previous</span></a>
          <a href="${next || "#"}" class="${next ? "" : "off"}" aria-label="Next chapter"><span>Next</span>${I.next}</a>
        </div><img class="viewer-codex" src="assets/codex-logo.png" alt="CODEX">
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
      <div class="row-actions rise" style="--i:2;justify-content:flex-start;margin:0 0 14px"><button class="btn" id="addUser">${I.userPlus} Add user</button></div>
      <div class="filters rise" style="--i:2"><input class="input" id="q" placeholder="Search name, username or email">
        <select class="select" id="st"><option value="">All statuses</option><option>APPROVED</option><option>DISABLED</option><option>REJECTED</option></select></div>
      <div class="table-wrap glass rise" style="--i:3"><table><thead><tr><th>Student</th><th>Email</th><th>Status</th><th>Registered</th><th style="text-align:right">Actions</th></tr></thead>
      <tbody id="tb"></tbody></table></div>`, false);
    const draw = () => {
      const q = $("#q").value.trim().toLowerCase(), st = $("#st").value;
      const rows = others.filter((u) => (!st || u.status === st) && (!q || [u.name, u.username, u.email].join(" ").toLowerCase().includes(q)));
      $("#tb").innerHTML = rows.length ? rows.map((u) => `<tr data-id="${u.id}">
        <td><b>${esc(u.name)}</b>${u.role === "ADMIN" ? ' <span class="pill REJECTED" style="font-size:9px">admin</span>' : ""}<small>@${esc(u.username)}</small></td><td>${esc(u.email)}</td>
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
    $("#addUser").onclick = () => {
      const m = modal(`<h3>Add user</h3><form id="au" novalidate>
        <div class="field">${I.id}<input class="input" name="name" placeholder="Full name" maxlength="80" required></div>
        <div class="field">${I.user}<input class="input" name="username" placeholder="Username" maxlength="32" required></div>
        <div class="field">${I.mail}<input class="input" name="email" type="email" placeholder="Email" maxlength="120" required></div>
        ${pwField("password", "Password (8+ characters, letters and numbers)", "new-password")}
        <span class="label" style="margin-top:6px">Account type</span>
        <div class="courses-pick" style="grid-template-columns:1fr 1fr"><label><input type="radio" name="role" value="STUDENT" checked><span>Student</span></label><label><input type="radio" name="role" value="ADMIN"><span>Admin</span></label></div>
        <label style="display:flex;gap:8px;align-items:center;font-size:13px;color:var(--muted);margin:0 0 12px"><input type="checkbox" name="mustChange" checked> Ask them to change this password at first login</label>
        <p class="msg" id="aum"></p>
        <div class="row-actions"><button type="button" class="btn ghost" data-no>Cancel</button><button class="btn" type="submit">Create account</button></div></form>`);
      wireEyes(m);
      $("[data-no]", m).onclick = () => m.remove();
      $("#au", m).onsubmit = async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target), sb = $("button[type=submit]", ev.target);
        busy(sb, true);
        try {
          await api("adminAddUser", { name: fd.get("name"), username: fd.get("username"), email: fd.get("email"), password: fd.get("password"), role: fd.get("role"), mustChange: !!fd.get("mustChange") });
          m.remove(); await refreshUsers(); toast("Account created"); adminView("students");
        } catch (err) { busy(sb, false); showMsg($("#aum", m), err.message); }
      };
    };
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
    let curC = course(sel[0]) ? sel[0] : "plus-one";
    let curF = folderByStore(curC, sel[1]) ? sel[1] : foldersFor(curC)[0].store;
    const opts = (list, v) => list.map((x) => `<option value="${x.slug}" ${x.slug === v ? "selected" : ""}>${x.label}</option>`).join("");
    const fopts = (c, v) => foldersFor(c).map((x) => `<option value="${x.store}" ${x.store === v ? "selected" : ""}>${x.label}</option>`).join("");
    // when the course changes, refresh the folder list next to it
    const linkSelects = (cSel, fSel) => cSel.addEventListener("change", () => { fSel.innerHTML = fopts(cSel.value, fSel.value); });
    shell("admin", top + `
      <form class="panel glass rise" style="--i:2" id="add">
        <h2>${I.plus} Add a chapter</h2>
        <div class="form-grid">
          <label><span class="label">Course</span><select class="select" name="course">${opts(COURSES, curC)}</select></label>
          <label><span class="label">Folder</span><select class="select" name="folder">${fopts(curC, curF)}</select></label>
          <label class="full"><span class="label">Chapter name</span><input class="input" name="chapter" maxlength="150" placeholder="e.g. Chapter 3 - Data Representation" required></label>
          <label class="full"><span class="label">Google Drive link</span><input class="input" name="link" placeholder="Paste the Drive share link" required></label>
          <label class="full"><span class="label">Note (optional)</span><input class="input" name="note" maxlength="200" placeholder="e.g. Updated March 2026"></label>
        </div>
        <p class="msg" id="m" style="margin-top:14px"></p>
        <div class="row-actions"><button class="btn" type="submit">${I.plus} Add chapter</button></div>
      </form>
      <div class="panel glass rise" style="--i:3">
        <h2>${I.books} Chapters in <span id="lbl"></span></h2>
        <div class="filters"><select class="select" id="fc">${opts(COURSES, curC)}</select><select class="select" id="ff">${fopts(curC, curF)}</select></div>
        <div id="list"></div>
      </div>`, false);

    const draw = () => {
      $("#lbl").textContent = `${course(curC).label} · ${folderByStore(curC, curF).label}`;
      const list = chaptersOf(curC, curF);
      $("#list").innerHTML = list.length ? list.map((ch, i) => `<div class="ch-item glass" data-id="${ch.id}">
        <span class="num" style="width:32px;height:32px;display:grid;place-items:center;border-radius:9px;font-size:13px;font-weight:700;color:var(--red-2);background:rgba(225,29,42,.1);border:1px solid rgba(225,29,42,.3)">${i + 1}</span>
        <div class="txt"><b>${esc(ch.chapter)}</b>${ch.status === "LOCKED" ? ' <span class="pill PENDING" style="font-size:9px">locked</span>' : ch.status === "HIDDEN" ? ' <span class="pill DISABLED" style="font-size:9px">hidden</span>' : ""}<small>${esc(ch.link)}</small></div>
        <div class="vis" role="group" aria-label="Who can see this">${[["", "Visible", I.eye], ["LOCKED", "Locked", I.lock], ["HIDDEN", "Hidden", I.eyeOff]].map(([v, l, ic]) =>
          `<button class="${(ch.status || "") === v ? "on" : ""}" data-op="status" data-v="${v}" title="${l}">${ic}<span>${l}</span></button>`).join("")}</div>
        <div class="acts"><button class="btn ghost icon" data-op="up" title="Move up" ${i === 0 ? "disabled" : ""}>${I.up}</button>
        <button class="btn ghost icon" data-op="down" title="Move down" ${i === list.length - 1 ? "disabled" : ""}>${I.down}</button>
        <a class="btn ghost icon" href="#/c/${curC}/${folderByStore(curC, curF).slug}/${i + 1}" title="Open">${I.eye}</a>
        <button class="btn ghost icon" data-op="edit" title="Edit">${I.edit}</button>
        <button class="btn ghost icon" data-op="delete" title="Delete">${I.trash}</button></div></div>`).join("")
        : `<div class="empty" style="padding:30px">No chapters here yet.</div>`;
    };
    const setSel = (c, f) => {
      curC = c; curF = folderByStore(c, f) ? f : foldersFor(c)[0].store;
      store("aspire_admin_sel", `${curC}|${curF}`, true);
      $("#fc").value = curC; $("#ff").innerHTML = fopts(curC, curF); draw();
    };
    draw();
    linkSelects($("#add select[name=course]"), $("#add select[name=folder]"));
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
            <label><span class="label">Folder</span><select class="select" name="folder">${fopts(curC, curF)}</select></label>
            <label class="full"><span class="label">Chapter name</span><input class="input" name="chapter" value="${esc(ch.chapter)}" maxlength="150"></label>
            <label class="full"><span class="label">Google Drive link</span><input class="input" name="link" value="${esc(ch.link)}"></label>
            <label class="full"><span class="label">Note</span><input class="input" name="note" value="${esc(ch.note)}" maxlength="200"></label>
            <div class="row-actions full"><button type="button" class="btn ghost" data-no>Cancel</button><button class="btn" type="submit">Save</button></div></form>`);
          $("[data-no]", m).onclick = () => m.remove();
          linkSelects($("#ed select[name=course]", m), $("#ed select[name=folder]", m));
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
        if (op === "status") {
          if ((ch.status || "") === b.dataset.v) return;
          busy(b, true);
          await api("adminChapter", { op: "status", id, status: b.dataset.v });
          await ensureContent(true); draw();
          toast({ "": "Visible to students", LOCKED: "Locked for students", HIDDEN: "Hidden from students" }[b.dataset.v]);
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
      <div class="row-actions rise" style="--i:4;justify-content:flex-start;margin:0 0 12px">
        <button class="btn ghost small" id="delSel" disabled>${I.trash} Delete selected</button>
        <button class="btn ghost small" id="delOld">${I.trash} Delete older than 30 days</button>
        <button class="btn small" id="delAll">${I.trash} Delete all records</button>
      </div>
      <div class="table-wrap glass rise" style="--i:4"><table><thead><tr><th style="width:36px"><input type="checkbox" id="selAll" aria-label="Select all"></th><th>Username</th><th>Name</th><th>Login date</th><th>Login time</th><th>Logout time</th><th>Device</th><th>Result</th><th>Duration</th></tr></thead>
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
        <td><input type="checkbox" class="pick" value="${esc(l.id || "")}" aria-label="Select"></td>
        <td><b>@${esc(l.username)}</b>${l.role === "ADMIN" ? ' <span class="pill REJECTED" style="font-size:9px">admin</span>' : ""}</td><td>${esc(l.name) || "—"}</td>
        <td>${fmt(l.time, { day: "2-digit", month: "short", year: "numeric" })}</td><td>${fmt(l.time, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</td>
        <td>${l.logoutAt ? fmt(l.logoutAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + (l.logoutReason && l.logoutReason !== "Logged out" ? `<small>${esc(l.logoutReason)}</small>` : "") : l.success ? '<span class="pill ACTIVE">active</span>' : "—"}</td>
        <td>${esc(l.device)}<small>${esc(l.browser)}</small></td>
        <td><span class="pill ${l.success ? "SUCCESS" : "FAILED"}">${l.success ? "success" : "failed"}</span>${!l.success && l.reason ? `<small>${esc(l.reason)}</small>` : ""}</td>
        <td>${l.success ? dur(l.durationSec) : "—"}</td></tr>`).join("") : `<tr><td colspan="9" style="text-align:center;padding:40px;color:var(--muted)">No activity found.</td></tr>`;
      $("#selAll").checked = false;
      syncDel();
    };
    const picked = () => $$(".pick:checked").map((x) => x.value).filter(Boolean);
    const syncDel = () => { const n = picked().length; $("#delSel").disabled = !n; $("#delSel").lastChild.textContent = n ? ` Delete selected (${n})` : " Delete selected"; };
    const clear = async (btn, payload, question) => {
      if (!(await confirmBox(question, "Delete"))) return;
      busy(btn, true);
      try {
        const r = await api("adminClearLog", payload);
        toast(`Deleted ${r.deleted} record${r.deleted === 1 ? "" : "s"}`);
        adminView("activity");
      } catch (err) { toast(err.message, true); busy(btn, false); }
    };
    draw();
    ["q", "from", "to", "res"].forEach((id) => $("#" + id).addEventListener("input", draw));
    $("#tb").addEventListener("change", syncDel);
    $("#selAll").addEventListener("change", (e) => { $$(".pick").forEach((x) => (x.checked = e.target.checked)); syncDel(); });
    $("#delSel").onclick = (e) => clear(e.currentTarget, { op: "ids", ids: picked() }, `Delete the ${picked().length} selected login record(s)?`);
    $("#delOld").onclick = (e) => clear(e.currentTarget, { op: "older", days: 30 }, "Delete all login records older than 30 days?");
    $("#delAll").onclick = (e) => clear(e.currentTarget, { op: "all" }, "Delete ALL login records? This cannot be undone. (Student accounts are not affected.)");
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
        const c = course(parts[1]), f = c && folder(parts[2], c.slug);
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
