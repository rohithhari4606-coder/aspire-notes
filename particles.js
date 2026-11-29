/* Animated tech background: floating computers, phones, monitors, chips, code symbols and binary digits,
   linked like a network. Runs at the screen's own refresh rate (60/90/120/144 Hz) via requestAnimationFrame. */
(function () {
  "use strict";
  const canvas = document.getElementById("particles");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const COLORS = { red: "242,65,76", blue: "106,168,255", white: "220,226,236" };
  let w = 0, h = 0, dpr = 1, items = [], raf = 0, last = 0, running = true;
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
    mouse(c) { roundRect(c, 23, 14, 18, 32, 9); c.stroke(); c.beginPath(); c.moveTo(32, 14); c.lineTo(32, 24); c.stroke(); },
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
    const target = Math.min(w < 700 ? 34 : 72, Math.round((w * h) / 17000));
    while (items.length < target) items.push(make(true));
    items.length = target;
  }

  function draw(t, dt) {
    ctx.clearRect(0, 0, w, h);
    // network links first, so icons sit on top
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
  };

  size();
  if (reduce.matches) draw(0, 0);
  else start();
})();
