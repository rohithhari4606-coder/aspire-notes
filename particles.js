/* Animated particle background. Runs at the screen's own refresh rate (60/90/120/144 Hz) via requestAnimationFrame. */
(function () {
  "use strict";
  const canvas = document.getElementById("particles");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const COLORS = ["225,29,42", "242,65,76", "31,123,255", "106,168,255", "255,255,255"];
  let w = 0, h = 0, dpr = 1, parts = [], raf = 0, last = 0, running = true;
  const mouse = { x: -9999, y: -9999 };

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.min(w < 700 ? 38 : 85, Math.round((w * h) / 15000));
    while (parts.length < target) parts.push(make(true));
    parts.length = target;
  }

  function make(anywhere) {
    const c = COLORS[(Math.random() * COLORS.length) | 0];
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 10,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -(0.06 + Math.random() * 0.22),
      r: 0.6 + Math.random() * 1.8,
      a: 0.25 + Math.random() * 0.55,
      tw: Math.random() * Math.PI * 2,
      c: c,
    };
  }

  function frame(t) {
    if (!running) return;
    const dt = Math.min(48, t - (last || t)) / 16.667; // frame-rate independent speed
    last = t;
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
      if (d2 < 14400) { const f = (1 - d2 / 14400) * 0.6; p.x += (dx / Math.sqrt(d2 || 1)) * f * dt; p.y += (dy / Math.sqrt(d2 || 1)) * f * dt; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.tw += 0.03 * dt;
      if (p.y < -10 || p.x < -10 || p.x > w + 10) parts[i] = make(false);
      const alpha = p.a * (0.65 + 0.35 * Math.sin(p.tw));
      ctx.beginPath();
      ctx.fillStyle = "rgba(" + p.c + "," + alpha.toFixed(3) + ")";
      ctx.arc(p.x, p.y, p.r, 0, 6.2832);
      ctx.fill();
    }
    // connecting lines
    ctx.lineWidth = 0.6;
    for (let i = 0; i < parts.length; i++) {
      for (let j = i + 1; j < parts.length; j++) {
        const a = parts[i], b = parts[j];
        const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < 11000) {
          ctx.strokeStyle = "rgba(225,29,42," + (0.12 * (1 - d2 / 11000)).toFixed(3) + ")";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    raf = requestAnimationFrame(frame);
  }

  function start() { if (running && !raf && !reduce.matches) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  window.addEventListener("resize", size, { passive: true });
  window.addEventListener("pointermove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  window.addEventListener("pointerleave", () => { mouse.x = mouse.y = -9999; });
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  reduce.addEventListener?.("change", () => (reduce.matches ? stop() : start()));

  // the app pauses particles while a document is open, to save battery
  window.Particles = {
    pause() { running = false; stop(); canvas.style.opacity = "0"; },
    resume() { running = true; canvas.style.opacity = ""; start(); },
  };

  size();
  if (reduce.matches) { // draw one still frame
    running = false;
    parts.forEach((p) => { ctx.fillStyle = "rgba(" + p.c + "," + p.a + ")"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); });
  } else start();
})();
