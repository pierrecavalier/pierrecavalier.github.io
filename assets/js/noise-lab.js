/* LISA noise lab: small animations of the noise terms modelled in lisamodels
   (armlength mismatch, flexing-filtering, decimation [S, D], interpolation). No dependencies. */
(function () {
  "use strict";
  var root = document.documentElement;
  var lab = document.getElementById("noise-lab");
  if (!lab) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FONT = '12px "JetBrains Mono", ui-monospace, Consolas, monospace';
  var H = 300;
  var col = {};

  /* the LISA illustration area is always dark, whatever the site theme */
  function readColors() {
    col.las = "#ffb454"; col.cool = "#7cc4ff"; col.txt = "#8a94ad";
    col.line = "rgba(160, 180, 230, 0.24)"; col.res = "#b9a3ff"; col.err = "#ff7f6e";
  }
  function tr(en, fr) { return root.lang === "fr" ? fr : en; }
  function $(sel) { return lab.querySelector(sel); }

  /* ---------- drawing helpers ---------- */
  function txt(g, s, x, y, c, align) {
    g.font = FONT; g.fillStyle = c || col.txt; g.textAlign = align || "left"; g.fillText(s, x, y);
  }
  function dot(g, x, y, r, c, alpha) {
    g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.globalAlpha = 1;
  }
  function seg(g, x0, y0, x1, y1, c, lw, dash) {
    g.setLineDash(dash || []); g.strokeStyle = c; g.lineWidth = lw || 1;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]);
  }
  /* curve y0 - amp * f(px) between x0 and x1, clipped to +-clip around y0 */
  function trace(g, x0, x1, y0, amp, f, c, lw, clip) {
    clip = clip || 40;
    g.save(); g.beginPath(); g.rect(x0, y0 - clip, x1 - x0, 2 * clip); g.clip();
    g.beginPath();
    for (var p = x0; p <= x1; p += 2) { var v = y0 - amp * f(p); if (p > x0) g.lineTo(p, v); else g.moveTo(p, v); }
    g.strokeStyle = c; g.lineWidth = lw || 1.5; g.stroke(); g.restore();
  }
  function axis(g, x0, x1, y) { seg(g, x0, y, x1, y, col.line, 1); }

  /* laser noise stand-in: a few incommensurate tones */
  function X(t) { return Math.sin(2.1 * t) + 0.6 * Math.sin(5.3 * t + 1) + 0.4 * Math.sin(9.7 * t + 2) + 0.25 * Math.sin(17.3 * t + 0.5); }

  /* one arm whose length changes with time: local spacecraft at x0, distant one at x0 + len(T).
     mismatch: also show the arm at an earlier time (L(t)) next to the current one (L(t+ΔT)). */
  function arm(g, w, T, x0, a, Om, dT, mismatch) {
    var y = 50, base = (w - x0 - 34) / (1 + Math.max(a, 0.15));
    function len(t) { return base * (1 + a * Math.sin(Om * t)); }
    var l2 = len(T);
    g.globalAlpha = 0.5; seg(g, x0, y, x0 + l2, y, col.las, 1.5); g.globalAlpha = 1;
    if (mismatch) {
      var l1 = len(T - dT);
      seg(g, x0 + l1, y - 14, x0 + l1, y + 14, col.txt, 1, [3, 3]);
      g.lineCap = "round"; seg(g, x0 + l1, y, x0 + l2, y, col.err, 6); g.lineCap = "butt";
      seg(g, x0 + l1, y - 9, x0 + l1, y + 9, col.err, 2); seg(g, x0 + l2, y - 9, x0 + l2, y + 9, col.err, 2);
      dot(g, x0 + l1, y, 6, col.las, 0.3);
      txt(g, "L(t)", Math.max(24, Math.min(w - 24, x0 + l1)), y - 20, col.txt, "center");
      txt(g, "L(t+ΔT)", Math.max(34, Math.min(w - 34, x0 + l2)), y + 30, col.txt, "center");
      txt(g, "ΔL", w - 4, y - 20, col.err, "right");
    } else {
      for (var k = 1; k <= 3; k++) dot(g, x0 + len(T - k * 0.35), y, 6, col.las, 0.22 - k * 0.05);
      txt(g, "L(t)", Math.max(24, Math.min(w - 24, x0 + l2)), y + 30, col.txt, "center");
    }
    dot(g, x0, y, 6, col.las); dot(g, x0 + l2, y, 6, col.las);
    for (var i = 0; i < 4; i++) {
      var p = (T * 0.35 + i / 4) % 1, q = p < 0.5 ? 2 * p : 2 - 2 * p;
      dot(g, x0 + l2 * q, y, 2.6, col.las);
    }
  }
  /* on-board operator box (F or S) feeding the arm */
  function opBox(g, name) {
    g.strokeStyle = col.res; g.lineWidth = 1.5; g.strokeRect(10, 38, 30, 24);
    txt(g, name, 25, 55, col.res, "center"); seg(g, 40, 50, 50, 50, col.res, 1.5);
  }

  /* ---------- 1. armlength mismatch ---------- */
  var s1 = $("#nz-mis");
  function drawMismatch(g, w, T) {
    var a = s1.value / 100, Om = 0.8, dT = 1.4;
    function L(t) { return 3 * (1 + a * Math.sin(Om * t)); }
    arm(g, w, T, 16, a, Om, dT, true);
    txt(g, tr("the same arm, seen at two times", "le même bras, vu à deux instants"), 4, 108);
    var s = 0.03;
    function t(p) { return T - (w - p) * s; }
    txt(g, "x(t − L(t))", 4, 140, col.las); txt(g, "x(t − L(t+ΔT))", 120, 140, col.cool);
    trace(g, 0, w, 172, 11, function (p) { return X(t(p) - L(t(p) - dT)); }, col.las);
    trace(g, 0, w, 172, 11, function (p) { return X(t(p) - L(t(p))); }, col.cool, 1.2);
    txt(g, tr("TDI residual", "résidu TDI"), 4, 222, col.res); axis(g, 0, w, 260);
    trace(g, 0, w, 260, 13, function (p) { return X(t(p) - L(t(p) - dT)) - X(t(p) - L(t(p))); }, col.res, 2, 34);
  }

  /* ---------- 2. flexing-filtering: [F, D] ---------- */
  var s2 = $("#nz-flex");
  function drawFlexing(g, w, T) {
    var a = s2.value / 100, Om = 0.9;
    function L(t) { return 3 * (1 + a * Math.sin(Om * t)); }
    opBox(g, "F"); arm(g, w, T, 54, a, Om, 0, false);
    txt(g, tr("D: delay, light travel time L(t)/c", "D : délai, temps de trajet L(t)/c"), 4, 108);
    txt(g, tr("F: on-board low-pass filter", "F : filtre passe-bas embarqué"), 4, 124);
    var W = 8, hh = 0.09, s = 0.03;
    function t(p) { return T - (w - p) * s; }
    function FD(t0) { var m = 0; for (var k = 0; k < W; k++) { var u = t0 - k * hh; m += X(u - L(u)); } return m / W; }
    function DF(t0) { var m = 0, d = L(t0); for (var k = 0; k < W; k++) m += X(t0 - d - k * hh); return m / W; }
    txt(g, "F·D x", 4, 150, col.las); txt(g, "D·F x", 60, 150, col.cool);
    trace(g, 0, w, 180, 11, function (p) { return FD(t(p)); }, col.las);
    trace(g, 0, w, 180, 11, function (p) { return DF(t(p)); }, col.cool, 1.2);
    txt(g, tr("[F, D] x: non-zero when L varies", "[F, D] x : non nul quand L varie"), 4, 226, col.res); axis(g, 0, w, 262);
    trace(g, 0, w, 262, 45, function (p) { return FD(t(p)) - DF(t(p)); }, col.res, 2, 32);
  }

  /* ---------- 3. decimation: [S, D] ---------- */
  var s3 = $("#nz-dec");
  function drawDecim(g, w, T) {
    /* one decimated sample every M x 0.09 s, drawn every M x 4.5 px: well apart */
    var M = +s3.value, a = 0.12, Om = 0.9, hS = 0.09 * M, s = 0.02;
    function L(t) { return 3 * (1 + a * Math.sin(Om * t)); }
    /* signal reaching S, already filtered on board (the filter is never perfect near the new Nyquist) */
    function Xs(t) { return X(t); }
    /* decimated samples, then a 4-point Lagrange interpolation on the coarse grid */
    function DS(tt) {
      var p = tt / hS, j0 = Math.floor(p) - 1, v = 0;
      for (var j = j0; j < j0 + 4; j++) {
        var l = 1;
        for (var m = j0; m < j0 + 4; m++) if (m !== j) l *= (p - m) / (j - m);
        v += l * Xs(j * hS);
      }
      return v;
    }
    opBox(g, "S"); arm(g, w, T, 54, a, Om, 0, false);
    txt(g, tr("D: delay, light travel time L(t)/c", "D : délai, temps de trajet L(t)/c"), 4, 108);
    txt(g, tr("S: decimation, keeps 1 sample in M", "S : décimation, garde 1 échantillon sur M"), 4, 124);
    txt(g, "S·D x", 4, 150, col.las); txt(g, "D·S x", 60, 150, col.cool);
    var y0 = 180, yr = 262;
    g.globalAlpha = 0.3;
    trace(g, 0, w, y0, 11, function (p) { var tt = T - (w - p) * s; return Xs(tt - L(tt)); }, col.txt, 1);
    g.globalAlpha = 1;
    txt(g, "[S, D] x", 4, 226, col.res); axis(g, 0, w, yr);
    for (var n = Math.ceil((T - w * s) / hS); n * hS <= T; n++) {
      var tn = n * hS, x = w - (T - tn) / s, sd = Xs(tn - L(tn)), ds = DS(tn - L(tn));
      seg(g, x, y0 - 11 * sd, x, y0 - 11 * ds, col.err, 1);
      dot(g, x, y0 - 11 * sd, 3.6, col.las); dot(g, x, y0 - 11 * ds, 3, col.cool);
      var r = Math.max(-32, Math.min(32, (sd - ds) * 18));
      seg(g, x, yr, x, yr - r, col.res, 3);
    }
    txt(g, tr("decimated grid: 1 sample in ", "grille décimée : 1 échantillon sur ") + M, 4, 296);
  }

  /* ---------- 4. interpolation at t - L/c ---------- */
  var s4 = $("#nz-lag");
  /* rich enough (tones up to ~0.85 x Nyquist) for the interpolation order to make a visible difference */
  function fI(u) { return Math.sin(0.9 * u) + 0.55 * Math.sin(1.7 * u + 1) + 0.4 * Math.sin(2.3 * u + 2) + 0.3 * Math.sin(2.7 * u + 0.5); }
  function lagAt(u, n) {
    var i0 = Math.floor(u) - n / 2 + 1, v = 0;
    for (var k = 0; k < n; k++) {
      var j = i0 + k, l = 1;
      for (var m = 0; m < n; m++) { var mm = i0 + m; if (mm !== j) l *= (u - mm) / (j - mm); }
      v += l * fI(j);
    }
    return v;
  }
  /* mean |error transfer|^2 of Lagrange interpolation over the fractional delay, log10, 40 frequencies */
  function psd(n) {
    var out = [];
    for (var k = 0; k < 40; k++) {
      var om = 0.03 * Math.pow(Math.PI / 0.03, k / 39), acc = 0;
      for (var q = 0; q < 12; q++) {
        var mu = (q + 0.5) / 12, re = 0, im = 0;
        for (var a = 0; a < n; a++) {
          var j = a - n / 2 + 1, l = 1;
          for (var b = 0; b < n; b++) { var jb = b - n / 2 + 1; if (jb !== j) l *= (mu - jb) / (j - jb); }
          re += l * Math.cos(om * j); im += l * Math.sin(om * j);
        }
        re -= Math.cos(om * mu); im -= Math.sin(om * mu); acc += re * re + im * im;
      }
      out.push(Math.log10(acc / 12 + 1e-16));
    }
    return out;
  }
  var PS = { 2: psd(2), 4: psd(4), 6: psd(6), 8: psd(8) }, cur = PS[4].slice();
  function drawInterp(g, w, T, settle) {
    var n = 2 * s4.value;
    /* time flows: t and t - L/c stay at fixed places on screen (L/c constant, not to scale)
       and the samples scroll under them, so t - L/c sweeps between samples and keeps moving forward */
    var sp = (w - 28) / 14, D = 4.4, tnow = 9 + T * 0.45, tau = tnow - D, xT = 14 + 11 * sp;
    function x(u) { return xT + (u - tnow) * sp; }
    var kmin = Math.ceil(tnow - 11.4), kmax = Math.floor(tnow + 3.4);

    /* top: what t - L/c is */
    var xa = 24, xb = w - 24;
    seg(g, xa, 16, xb, 16, col.las, 1.2, [5, 6]);
    dot(g, xa, 16, 6, col.las); dot(g, xb, 16, 6, col.las);
    dot(g, xa + (xb - xa) * ((T * 0.3) % 1), 16, 3, col.las);
    txt(g, tr("emitted at t − L/c", "émis en t − L/c"), 4, 38);
    txt(g, tr("received at t", "reçu en t"), w - 4, 38, col.txt, "right");
    var ya = 66, xt = x(tnow), xe = x(tau);
    axis(g, 8, w - 8, ya);
    /* samples already measured (before t) are solid, future ones faint */
    for (var k = kmin; k <= kmax; k++) dot(g, x(k), ya, 2.6, k <= tnow ? col.cool : col.txt, k <= tnow ? 1 : 0.35);
    seg(g, xt, ya - 9, xt, ya + 9, col.cool, 2.5); seg(g, xe, ya - 9, xe, ya + 9, col.res, 2.5);
    seg(g, xe, ya - 13, xt, ya - 13, col.txt, 1, [2, 3]);
    txt(g, "L/c", (xe + xt) / 2, ya - 18, col.txt, "center");
    txt(g, "t", xt, ya + 22, col.cool, "center"); txt(g, "t − L/c", xe, ya + 22, col.res, "center");
    seg(g, xe, ya + 28, xe, 104, col.res, 1, [2, 3]);

    /* middle: Lagrange interpolation around t - L/c, on the same time axis */
    function y(v) { return 152 - v * 15; }
    var i0 = Math.floor(tau) - n / 2 + 1, pts = [];
    for (k = 0; k < n; k++) pts.push(i0 + k);
    g.globalAlpha = 0.4; g.beginPath();
    for (var i = 0; i <= 260; i++) { var u = tnow - 11.6 + i / 260 * 15.2; if (i) g.lineTo(x(u), y(fI(u))); else g.moveTo(x(u), y(fI(u))); }
    g.strokeStyle = col.txt; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    function lp(u) {
      var v = 0;
      for (var a = 0; a < n; a++) { var j = pts[a], l = 1; for (var b = 0; b < n; b++) if (pts[b] !== j) l *= (u - pts[b]) / (j - pts[b]); v += l * fI(j); }
      return v;
    }
    g.beginPath();
    for (i = 0; i <= 80; i++) { var uu = pts[0] + (pts[n - 1] - pts[0]) * i / 80; if (i) g.lineTo(x(uu), y(lp(uu))); else g.moveTo(x(uu), y(lp(uu))); }
    g.strokeStyle = col.res; g.lineWidth = 2; g.stroke();
    for (k = kmin; k <= kmax; k++) { var on = pts.indexOf(k) >= 0; dot(g, x(k), y(fI(k)), on ? 4 : 2.5, on ? col.las : col.txt); }
    seg(g, x(tau), y(fI(tau)), x(tau), y(lp(tau)), col.err, 2);
    dot(g, x(tau), y(lp(tau)), 3.5, col.res);

    /* bottom: error in time, and its PSD */
    var wl = w * 0.52;
    txt(g, tr("error(t)", "erreur(t)"), 4, 214, col.err); axis(g, 4, wl, 256);
    trace(g, 4, wl, 256, 60, function (p) { var u = T * 0.8 + p * 0.04; return lagAt(u, n) - fI(u); }, col.err, 1.5, 32);
    var x0 = wl + 16, x1 = w - 4, yb = 290, yt = 222, tg = PS[n];
    for (k = 0; k < 40; k++) cur[k] = settle ? tg[k] : cur[k] + (tg[k] - cur[k]) * 0.08;
    function Y(v) { return yb - (Math.max(-14, v) + 14) / 15 * (yb - yt); }
    function Xk(k2) { return x0 + k2 / 39 * (x1 - x0); }
    g.strokeStyle = col.line; g.lineWidth = 1; g.strokeRect(x0, yt, x1 - x0, yb - yt);
    [2, 4, 6, 8].forEach(function (o) {
      g.globalAlpha = 0.3; g.beginPath();
      PS[o].forEach(function (v, k2) { if (k2) g.lineTo(Xk(k2), Y(v)); else g.moveTo(Xk(k2), Y(v)); });
      g.strokeStyle = col.txt; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    });
    g.beginPath();
    cur.forEach(function (v, k2) { if (k2) g.lineTo(Xk(k2), Y(v)); else g.moveTo(Xk(k2), Y(v)); });
    g.strokeStyle = col.res; g.lineWidth = 2; g.stroke();
    txt(g, w < 480 ? tr("error PSD", "PSD erreur") : tr("error PSD (log)", "PSD de l'erreur (log)"), x0, 214, col.res);
    txt(g, "f →", x1 - 2, yb - 4, col.txt, "right");
  }

  /* ---------- canvases, controls, loop ---------- */
  var panels = [
    { c: $('[data-noise="mismatch"]'), draw: drawMismatch },
    { c: $('[data-noise="flexing"]'), draw: drawFlexing },
    { c: $('[data-noise="decimation"]'), draw: drawDecim },
    { c: $('[data-noise="interp"]'), draw: drawInterp }
  ];
  /* five views in the LISA illustration area: 0 = constellation (SVG), 1-4 = the noise terms; one shown at a time */
  var active = 0;
  var views = lab.querySelectorAll(".lisa-view"), tabs = lab.querySelectorAll(".lisa-tabs button");
  function select(i) {
    active = i;
    views.forEach(function (v) { v.hidden = +v.getAttribute("data-view") !== i; });
    tabs.forEach(function (b) { b.setAttribute("aria-selected", +b.getAttribute("data-view") === i); });
    size(); /* on phones hidden views take no space, so canvases are sized once shown */
    if (reduce) still();
  }
  tabs.forEach(function (b, k) {
    b.addEventListener("click", function () { select(+b.getAttribute("data-view")); });
    /* arrow keys move between tabs */
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      var nb = tabs[(k + d + tabs.length) % tabs.length];
      nb.focus(); select(+nb.getAttribute("data-view"));
    });
  });

  /* hidden views keep their layout (visibility only), so every canvas can be sized at once */
  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    panels.forEach(function (p) {
      var w = p.c.getBoundingClientRect().width;
      p.w = w; p.c.width = Math.round(w * d); p.c.height = Math.round(H * d);
      p.g = p.c.getContext("2d"); p.g.setTransform(d, 0, 0, d, 0, 0);
    });
  }
  var T0 = 6;
  function frame(T, settle) {
    if (!active) return;
    var p = panels[active - 1];
    p.g.clearRect(0, 0, p.w, H); p.draw(p.g, p.w, T, settle);
  }
  function still() { frame(T0, true); }

  [["#nz-mis", " %"], ["#nz-flex", " %"], ["#nz-dec", ""], ["#nz-lag", ""]].forEach(function (c) {
    var inp = $(c[0]), out = inp.parentNode.querySelector("output");
    inp.addEventListener("input", function () {
      out.textContent = c[0] === "#nz-lag" ? (2 * inp.value) + " pts" : inp.value + c[1];
      if (reduce) still();
    });
  });

  readColors(); size(); select(0);
  window.addEventListener("resize", function () { size(); if (reduce) still(); });
  /* language switch: new labels */
  new MutationObserver(function () { if (reduce) still(); })
    .observe(root, { attributes: true, attributeFilter: ["lang"] });

  if (reduce) return;
  var visible = false, start = performance.now();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }, { rootMargin: "100px 0px" }).observe(lab);
  } else visible = true;
  function loop(ms) {
    if (visible) frame(T0 + (ms - start) / 1000, false);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
