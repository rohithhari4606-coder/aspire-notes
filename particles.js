/* Animated tech background: floating computers, phones, monitors, chips, code symbols and binary digits,
   linked like a network. Runs at the screen's own refresh rate (60/90/120/144 Hz) via requestAnimationFrame. */
(function () {
  "use strict";
  const canvas = document.getElementById("particles");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const COLORS = { red: "242,65,76", blue: "106,168,255", white: "220,226,236" };
  let w = 0, h = 0, dpr = 1, items = [], circuits = [], shapes = [], raf = 0, last = 0, running = true, quietEl = null, quiet = null;
  // area (the banner) where icons and shapes are not drawn
  function inQuiet(x, y, pad) { return quiet && x > quiet.left - pad && x < quiet.right + pad && y > quiet.top - pad && y < quiet.bottom + pad; }
  const mouse = { x: -9999, y: -9999 };

  /* ---- icon drawings (64×64 box, stroked) ---- */
  const DRAW = {
    laptop(c) { c.strokeRect(14, 16, 36, 24); c.beginPath(); c.moveTo(8, 46); c.lineTo(56, 46); c.lineTo(52, 50); c.lineTo(12, 50); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(24, 26); c.lineTo(20, 29); c.lineTo(24, 32); c.moveTo(40, 26); c.lineTo(44, 29); c.lineTo(40, 32); c.stroke(); },
    monitor(c) { c.strokeRect(10, 12, 44, 30); c.beginPath(); c.moveTo(32, 42); c.lineTo(32, 50); c.moveTo(22, 52); c.lineTo(42, 52); c.stroke();
      c.beginPath(); c.moveTo(18, 22); c.lineTo(34, 22); c.moveTo(18, 28); c.lineTo(28, 28); c.moveTo(18, 34); c.lineTo(38, 34); c.stroke(); },
    phone(c) { roundRect(c, 22, 8, 20, 46, 4); c.stroke(); c.beginPath(); c.moveTo(29, 13); c.lineTo(35, 13); c.stroke(); c.beginPath(); c.arc(32, 48, 1.8, 0, 6.28); c.stroke(); },
    tablet(c) { roundRect(c, 14, 10, 36, 46, 4); c.stroke(); c.strokeRect(18, 15, 28, 34); },
    chip(c) { c.strokeRect(20, 20, 24, 24); c.strokeRect(26, 26, 12, 12);
      c.beginPath(); for (let i = 0; i < 4; i++) { const p = 24 + i * 5.3;
        c.moveTo(p, 20); c.lineTo(p, 13); c.moveTo(p, 44); c.lineTo(p, 51); c.moveTo(20, p); c.lineTo(13, p); c.moveTo(44, p); c.lineTo(51, p); } c.stroke(); },
    wifi(c) { c.beginPath(); c.arc(32, 46, 30, -2.35, -0.79); c.stroke(); c.beginPath(); c.arc(32, 46, 20, -2.35, -0.79); c.stroke();
      c.beginPath(); c.arc(32, 46, 10, -2.35, -0.79); c.stroke(); c.beginPath(); c.arc(32, 46, 2, 0, 6.28); c.fill(); },
    keyboard(c) { roundRect(c, 8, 20, 48, 24, 3); c.stroke(); c.beginPath();
      for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) c.rect(13 + k * 7, 25 + r * 7, 4, 3); c.moveTo(20, 39); c.lineTo(44, 39); c.stroke(); },
    database(c) { c.beginPath(); c.ellipse(32, 18, 14, 5, 0, 0, 6.28); c.stroke(); c.beginPath(); c.moveTo(18, 18); c.lineTo(18, 46);
      c.ellipse(32, 46, 14, 5, 0, Math.PI, 0, true); c.lineTo(46, 18); c.stroke(); c.beginPath(); c.ellipse(32, 32, 14, 5, 0, 0, Math.PI); c.stroke(); },
    cloud(c) { c.beginPath(); c.arc(24, 36, 9, Math.PI * 0.5, Math.PI * 1.5); c.arc(33, 27, 11, Math.PI, Math.PI * 1.9); c.arc(43, 35, 8, Math.PI * 1.4, Math.PI * 0.5);
      c.closePath(); c.stroke(); },
    code(c) { text(c, "</>", 22); },
    braces(c) { text(c, "{ }", 22); },
    one(c) { text(c, "1", 22); },
    zero(c) { text(c, "0", 22); },
    hash(c) { text(c, "#", 22); },
    semi(c) { text(c, ";", 24); },
  };
  const KINDS = Object.keys(DRAW);
  const WEIGHT = { one: 3, zero: 3, code: 2, laptop: 2, monitor: 2, phone: 2, chip: 2 };
  const POOL = KINDS.flatMap((k) => Array(WEIGHT[k] || 1).fill(k));

  function roundRect(c, x, y, rw, rh, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + rw, y, x + rw, y + rh, r); c.arcTo(x + rw, y + rh, x, y + rh, r);
    c.arcTo(x, y + rh, x, y, r); c.arcTo(x, y, x + rw, y, r); c.closePath(); }
  function text(c, t, size) { c.font = `600 ${size}px ui-monospace, Consolas, monospace`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(t, 32, 33); }

  /* pre-render every icon in every colour once, so each frame is just fast image copies */
  const sprites = {};
  function buildSprites() {
    const px = Math.round(64 * dpr);
    for (const [name, rgb] of Object.entries(COLORS)) {
      for (const k of KINDS) {
        const cv = document.createElement("canvas");
        cv.width = cv.height = px;
        const c = cv.getContext("2d");
        c.scale(dpr, dpr);
        c.strokeStyle = c.fillStyle = `rgb(${rgb})`;
        c.lineWidth = 2.2;
        c.lineCap = c.lineJoin = "round";
        DRAW[k](c);
        sprites[name + k] = cv;
      }
    }
  }

  function make(anywhere) {
    const r = Math.random();
    const color = r < 0.5 ? "red" : r < 0.8 ? "blue" : "white";
    const isDot = Math.random() < 0.3;
    return {
      dot: isDot,
      kind: POOL[(Math.random() * POOL.length) | 0],
      color,
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 40,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -(0.05 + Math.random() * 0.2),
      size: isDot ? 1 + Math.random() * 1.6 : 16 + Math.random() * 20,
      rot: (Math.random() - 0.5) * 0.6,
      vr: (Math.random() - 0.5) * 0.002,
      a: isDot ? 0.35 + Math.random() * 0.45 : 0.14 + Math.random() * 0.2,
      tw: Math.random() * Math.PI * 2,
    };
  }

  /* ---- circuit traces with travelling data pulses ---- */
  function makeCircuit() {
    const pts = [];
    const fromLeft = Math.random() < 0.5;
    let x = fromLeft ? -10 : w + 10, y = 40 + Math.random() * (h - 80);
    pts.push([x, y]);
    const steps = 3 + ((Math.random() * 3) | 0);
    let horiz = true;
    for (let i = 0; i < steps; i++) {
      if (horiz) x += (fromLeft ? 1 : -1) * (80 + Math.random() * 220);
      else y += (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 140);
      x = Math.max(-10, Math.min(w + 10, x)); y = Math.max(20, Math.min(h - 20, y));
      pts.push([x, y]);
      horiz = !horiz;
    }
    const segs = []; let len = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); len += l; }
    const color = Math.random() < 0.6 ? COLORS.red : COLORS.blue;
    const pulses = Array.from({ length: 1 + ((Math.random() * 2) | 0) }, () => ({ d: Math.random() * len, v: 0.6 + Math.random() * 1.2 }));
    return { pts, segs, len, color, pulses, a: 0.06 + Math.random() * 0.06 };
  }
  function pointAt(c, d) {
    for (let i = 0; i < c.segs.length; i++) {
      if (d <= c.segs[i]) { const t = d / c.segs[i], a = c.pts[i], b = c.pts[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
      d -= c.segs[i];
    }
    return c.pts[c.pts.length - 1];
  }

  /* ---- large outline shapes drifting and rotating ---- */
  const SHAPES = ["hex", "ring", "gear", "tri", "square", "plus", "window"];
  function makeShape(anywhere) {
    const r = 26 + Math.random() * 60;
    return {
      kind: SHAPES[(Math.random() * SHAPES.length) | 0],
      x: Math.random() * w, y: anywhere ? Math.random() * h : h + r * 2,
      vx: (Math.random() - 0.5) * 0.12, vy: -(0.04 + Math.random() * 0.1),
      r, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.004,
      color: Math.random() < 0.55 ? COLORS.red : Math.random() < 0.7 ? COLORS.blue : COLORS.white,
      a: 0.05 + Math.random() * 0.07,
    };
  }
  function poly(n, r, start) { ctx.beginPath(); for (let i = 0; i <= n; i++) { const t = start + (i / n) * 6.2832; i ? ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) : ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.stroke(); }
  function drawShape(sh) {
    ctx.save();
    ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot);
    ctx.strokeStyle = `rgba(${sh.color},${sh.a})`; ctx.lineWidth = 1.4;
    const r = sh.r;
    switch (sh.kind) {
      case "hex": poly(6, r, 0); poly(6, r * 0.6, 0.52); break;
      case "tri": poly(3, r, -1.57); break;
      case "square": ctx.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); ctx.strokeRect(-r * 0.4, -r * 0.4, r * 0.8, r * 0.8); break;
      case "ring": ctx.setLineDash([6, 8]); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]); ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 6.2832); ctx.stroke();
        ctx.beginPath(); ctx.arc(r, 0, 3, 0, 6.2832); ctx.fillStyle = `rgba(${sh.color},${sh.a * 3})`; ctx.fill(); break;
      case "gear": {
        ctx.beginPath();
        for (let i = 0; i < 24; i++) { const t = (i / 24) * 6.2832, rr = i % 2 ? r * 0.78 : r; const t2 = ((i + 1) / 24) * 6.2832;
          ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); ctx.lineTo(Math.cos(t2) * rr, Math.sin(t2) * rr); }
        ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, 6.2832); ctx.stroke(); break;
      }
      case "plus": ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.5, 0); ctx.moveTo(0, -r * 0.5); ctx.lineTo(0, r * 0.5); ctx.stroke(); break;
      case "window": ctx.strokeRect(-r, -r * 0.65, r * 2, r * 1.3); ctx.beginPath(); ctx.moveTo(-r, -r * 0.4); ctx.lineTo(r, -r * 0.4);
        for (let i = 0; i < 3; i++) { ctx.moveTo(-r * 0.7, -r * 0.1 + i * r * 0.25); ctx.lineTo(-r * 0.7 + r * (0.5 + ((i * 37) % 7) / 7), -r * 0.1 + i * r * 0.25); }
        ctx.stroke(); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(-r * 0.82 + i * r * 0.16, -r * 0.52, 2, 0, 6.2832); ctx.stroke(); } break;
    }
    ctx.restore();
  }

  function size() {
    const oldDpr = dpr;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!Object.keys(sprites).length || oldDpr !== dpr) buildSprites();
    const target = Math.min(w < 700 ? 38 : 84, Math.round((w * h) / 15000));
    while (items.length < target) items.push(make(true));
    items.length = target;
    circuits = Array.from({ length: w < 700 ? 4 : 8 }, makeCircuit);
    const sc = w < 700 ? 5 : 10;
    while (shapes.length < sc) shapes.push(makeShape(true));
    shapes.length = sc;
  }

  function draw(t, dt) {
    ctx.clearRect(0, 0, w, h);
    if (quietEl) { const r = quietEl.getBoundingClientRect(); quiet = r.bottom > 0 && r.top < h ? r : null; } else quiet = null;
    // circuit traces + pulses
    for (const c of circuits) {
      ctx.strokeStyle = `rgba(${c.color},${c.a})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(c.pts[0][0], c.pts[0][1]);
      for (let i = 1; i < c.pts.length; i++) ctx.lineTo(c.pts[i][0], c.pts[i][1]);
      ctx.stroke();
      ctx.fillStyle = `rgba(${c.color},${c.a * 2.2})`;
      for (let i = 1; i < c.pts.length - 1; i++) { ctx.beginPath(); ctx.arc(c.pts[i][0], c.pts[i][1], 2.6, 0, 6.2832); ctx.fill(); }
      for (const p of c.pulses) {
        if (dt) p.d = (p.d + p.v * dt) % c.len;
        for (let k = 0; k < 6; k++) {
          const q = pointAt(c, Math.max(0, p.d - k * 5));
          ctx.fillStyle = `rgba(${c.color},${(0.55 * (1 - k / 6)).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(q[0], q[1], 2.4 - k * 0.3, 0, 6.2832); ctx.fill();
        }
      }
    }
    // large drifting vector shapes
    for (let i = 0; i < shapes.length; i++) {
      const sh = shapes[i];
      if (dt) { sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.vr * dt; if (sh.y < -sh.r * 2 || sh.x < -sh.r * 2 || sh.x > w + sh.r * 2) shapes[i] = makeShape(false); }
      if (!inQuiet(sh.x, sh.y, sh.r)) drawShape(sh);
    }
    // network links, so icons sit on top
    ctx.lineWidth = 0.7;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < 16000) {
          const al = 0.1 * (1 - d2 / 16000);
          ctx.strokeStyle = `rgba(${a.color === "blue" || b.color === "blue" ? COLORS.blue : COLORS.red},${al.toFixed(3)})`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (dt) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < 19600) { const d = Math.sqrt(d2) || 1, f = (1 - d2 / 19600) * 0.8; p.x += (dx / d) * f * dt; p.y += (dy / d) * f * dt; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.tw += 0.025 * dt;
        if (p.y < -50 || p.x < -50 || p.x > w + 50) items[i] = make(false);
      }
      const alpha = p.a * (0.7 + 0.3 * Math.sin(p.tw));
      if (inQuiet(p.x, p.y, p.dot ? 0 : p.size)) continue;
      if (p.dot) {
        ctx.fillStyle = `rgba(${COLORS[p.color]},${alpha.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.2832); ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.drawImage(sprites[p.color + p.kind], -p.size / 2, -p.size / 2, p.size, p.size);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
      }
    }
  }

  function frame(t) {
    if (!running) return;
    const dt = Math.min(48, t - (last || t)) / 16.667; // same speed at any refresh rate
    last = t;
    draw(t, dt);
    raf = requestAnimationFrame(frame);
  }

  function start() { if (running && !raf && !reduce.matches) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  window.addEventListener("resize", () => { size(); if (reduce.matches) draw(0, 0); }, { passive: true });
  window.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  document.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  reduce.addEventListener?.("change", () => (reduce.matches ? (stop(), draw(0, 0)) : start()));

  // the app pauses the animation while a document is open, to save battery
  window.Particles = {
    pause() { running = false; stop(); canvas.style.opacity = "0"; },
    resume() { running = true; canvas.style.opacity = ""; start(); },
    setQuiet(el) { quietEl = el || null; },
  };

  size();
  if (reduce.matches) draw(0, 0);
  else start();
})();
