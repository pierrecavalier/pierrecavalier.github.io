/* Intro: two black holes spiral in, merge, ring down, and the remnant's
   horizon opens onto the page. Plays once per browser tab session.
   Skippable with a click, a key or the wheel.
   Easter egg: type "gw" anywhere on the page to replay it. */
(function () {
  "use strict";
  var root = document.documentElement;
  var active = false;

  function play(replay) {
  if (active) return;
  active = true;

  var cs = getComputedStyle(root);
  function v(name) { return cs.getPropertyValue(name).trim(); }
  var BG = v("--bg") || "#070a12";
  var ACCENT = v("--accent") || "#ffb454";
  var COOL = v("--cool") || "#7cc4ff";
  var LIGHT = root.getAttribute("data-theme") === "light";

  function rgba(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }

  var wrap = document.createElement("div");
  wrap.className = "intro-overlay";
  wrap.setAttribute("aria-hidden", "true");
  var canvas = document.createElement("canvas");
  var skip = document.createElement("button");
  skip.type = "button";
  skip.className = "intro-skip";
  skip.textContent = root.lang === "fr" ? "passer" : "skip";
  wrap.appendChild(canvas);
  wrap.appendChild(skip);
  document.body.appendChild(wrap);
  root.classList.remove("intro"); // the overlay now covers the page
  document.body.style.overflow = "hidden";

  var ctx = canvas.getContext("2d");
  var W, H, DPR, S, stars = [];
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    // size from the overlay itself (it spans the full mobile screen, which innerHeight can miss)
    W = wrap.clientWidth || window.innerWidth; H = wrap.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    S = Math.max(Math.min(W, H), 1); // never 0: a hidden tab can report a zero size, which made the orbit maths NaN
    stars = [];
    for (var i = 0; i < Math.round(W * H / 2600); i++) {
      stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.1 + 0.2, a: Math.random() * 0.7 + 0.2 });
    }
  }
  resize();
  window.addEventListener("resize", resize);

  // Timeline (seconds)
  var T_IN = 1.7;          // inspiral until merger
  var T_RING = 0.55;       // ringdown + GW burst before opening
  var T_OPEN = 1.1;        // horizon expands to fill the screen
  var T_END = T_IN + T_RING + T_OPEN;

  var phase = Math.random() * Math.PI * 2;
  var last = null, t = 0, done = false;

  function drawStars(fade) {
    ctx.fillStyle = LIGHT ? "#1c2540" : "#ffffff";
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      ctx.globalAlpha = s.a * fade * (LIGHT ? 0.35 : 1);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // A black hole: soft accretion glow, bright photon ring, pitch-black shadow.
  function hole(x, y, r, heat) {
    var g = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 3.4);
    g.addColorStop(0, rgba(ACCENT, 0.55 * heat));
    g.addColorStop(0.35, rgba(ACCENT, 0.16 * heat));
    g.addColorStop(1, rgba(ACCENT, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();

    // photon ring: a wide translucent stroke for the glow (much cheaper than shadowBlur), then the sharp ring
    var lw = Math.max(1.2, r * 0.09);
    ctx.beginPath(); ctx.arc(x, y, r * 1.22, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(ACCENT, 0.28);
    ctx.lineWidth = lw * 4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 228, 190, 0.95)";
    ctx.lineWidth = lw;
    ctx.stroke();

    ctx.fillStyle = "#000";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  function easeInOutSine(x) { return 0.5 - 0.5 * Math.cos(Math.PI * x); }
  function clamp(x) { return Math.max(0, Math.min(1, x)); }

  function frame(now) {
    if (done) return;
    if (last === null) last = now;
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now; t += dt;

    var cx = W / 2, cy = H / 2;
    var rb = S * 0.034;            // each black hole's shadow radius
    var a0 = S * 0.2;              // initial separation
    var rRem = rb * 1.45;          // remnant radius

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    drawStars(1 - clamp((t - T_IN - T_RING) / T_OPEN));

    if (t < T_IN) {
      // separation shrinks like (1 - t/tc)^(1/4); orbital frequency ~ a^(-3/2)
      var u = t / T_IN;
      var a = Math.max(a0 * Math.pow(1 - u, 0.25), rb * 1.9);
      var omega = 2 * Math.PI * 0.55 * Math.pow(a0 / a, 1.5);
      phase += omega * dt;
      var dx = Math.cos(phase) * a / 2, dy = Math.sin(phase) * a / 2 * 0.55; // tilted orbit
      var heat = 0.6 + 0.4 * u;
      // faint orbit trail
      ctx.strokeStyle = rgba(COOL, 0.12 + 0.1 * u);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, cy, a / 2, a / 2 * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      // draw the farther one first
      if (dy < 0) { hole(cx + dx, cy + dy, rb, heat); hole(cx - dx, cy - dy, rb, heat); }
      else { hole(cx - dx, cy - dy, rb, heat); hole(cx + dx, cy + dy, rb, heat); }
    } else {
      var tm = t - T_IN;
      // gravitational-wave burst: expanding rings
      for (var i = 0; i < 4; i++) {
        var tr = tm - i * 0.09;
        if (tr <= 0) continue;
        var R = rRem * 1.3 + tr * S * 1.1;
        ctx.strokeStyle = rgba(i % 2 ? COOL : ACCENT, Math.max(0, 0.55 - tr * 0.45));
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
      }
      // merger flash
      var flash = Math.exp(-tm / 0.12);
      if (flash > 0.01) {
        var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.45);
        fg.addColorStop(0, "rgba(255,240,215," + 0.85 * flash + ")");
        fg.addColorStop(1, "rgba(255,240,215,0)");
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);
      }
      // remnant: ringdown wobble, then the horizon opens
      // the horizon zooms open geometrically (constant zoom rate), eased in and out, so it grows smoothly
      var open = easeInOutSine(clamp((tm - T_RING) / T_OPEN));
      var wobble = 1 + 0.12 * Math.exp(-tm / 0.18) * Math.sin(tm * 38);
      var diag = Math.sqrt(W * W + H * H) / 2 + 40;
      var r0 = rRem * wobble;
      var r = r0 * Math.pow(diag / r0, open);
      hole(cx, cy, r, 1 - open * 0.6);
      // cut the shadow out: the page shows through the horizon
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "#000";
      ctx.globalAlpha = clamp(open * 6);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (t >= T_END) { finish(); return; }
    requestAnimationFrame(frame);
  }

  function finish() {
    if (done) return;
    done = true;
    wrap.classList.add("gone");
    document.body.style.overflow = "";
    try { sessionStorage.setItem("introSeen", "1"); } catch (e) {}
    setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); active = false; }, 450);
    window.removeEventListener("resize", resize);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("wheel", onWheel);
    // the "gw" secret is counted once the replay is over, so its notice is not hidden behind the intro
    if (replay && window.foundEgg) window.foundEgg("gw");
  }
  function onKey() { finish(); }
  function onWheel() { finish(); }

  wrap.addEventListener("click", finish);
  // on a replay, wait a moment so the key that triggered it doesn't skip it
  setTimeout(function () {
    if (done) return;
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
  }, replay ? 400 : 0);
  requestAnimationFrame(frame);
  }

  if (root.classList.contains("intro")) play(false);

  // Easter egg: type "gw" to watch the merger again
  var buf = "";
  window.addEventListener("keydown", function (e) {
    if (active || e.ctrlKey || e.metaKey || e.altKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (e.target && e.target.isContentEditable)) return;
    buf = (buf + (e.key || "").toLowerCase()).slice(-2);
    if (buf === "gw") {
      buf = ""; window.scrollTo(0, 0); play(true);
      // the chirp lands at the merger, which comes 1.7 s into the intro
      if (window.gwChirp) setTimeout(window.gwChirp, 100);
    }
  });
})();
