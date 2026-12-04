/* LISA noise lab: small animations of the noise terms modelled in lisamodels
   (armlength mismatch, flexing-filtering, decimation, interpolation). No dependencies. */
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
  /* on narrow phones a label can be wider than the canvas: the font then shrinks to fit (down to 9 px) */
  function txt(g, s, x, y, c, align) {
    align = align || "left"; g.font = FONT; g.fillStyle = c || col.txt; g.textAlign = align;
    var cw = g.canvas.clientWidth, room = align === "left" ? cw - x - 2 : align === "right" ? x - 2 : 2 * Math.min(x, cw - x) - 4;
    var tw = g.measureText(s).width;
    if (cw && tw > room) g.font = FONT.replace("12px", Math.max(9, Math.floor(12 * room / tw * 10) / 10) + "px");
    g.fillText(s, x, y);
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

  /* same two orders, but timed: both dots leave together, the box takes tb seconds, the arm L(t) seconds
     at the moment the dot enters it. Since L changes while the blue dot is in the box, the two runs do not
     last the same time: stop bars at the end of each run and Δt between them. Returns the time since both
     runs ended (negative before). */
  /* tb: time spent in the box, a number, or a function of the time the photon reaches the box
     (with .max, and .grid when the cycle must start on a sampling tick) */
  function timedChains(g, w, T, L, a, tb, op, labY, labB, settle) {
    var fb = typeof tb === "function" ? tb : function () { return tb; }, tbM = typeof tb === "function" ? tb.max : tb;
    var Ln = 3, base = (w - 66) / (1 + Math.max(a, 0.15)), bw = 30, hold = 3.2, Lmax = Ln * (1 + a);
    var C = tbM + Lmax + hold;
    if (tb.grid) C = Math.ceil(C / tb.grid) * tb.grid;
    var ph = settle ? tbM + Lmax + hold / 2 : ((T % C) + C) % C, t0 = T - ph;
    var l = base * L(T) / Ln, Ly = L(t0), tY = fb(t0 + Ly), tB = fb(t0), Lb = L(t0 + tB);
    var runs = [
      { y: 34, c: col.las, a0: 10, boxFirst: false, La: Ly, tb: tY, end: Ly + tY, lab: labY },
      { y: 80, c: col.cool, a0: 10 + bw + 12, boxFirst: true, La: Lb, tb: tB, end: tB + Lb, lab: labB }
    ];
    runs.forEach(function (r) {
      var a1 = r.a0 + l, bx = r.boxFirst ? 10 : a1 + 12, tt = Math.min(ph, r.end), x, inBox = false;
      txt(g, r.lab, 10, r.y - 16, r.c);
      g.globalAlpha = 0.5; seg(g, r.a0, r.y, a1, r.y, col.las, 1.5); g.globalAlpha = 1;
      dot(g, r.a0, r.y, 5, "#cdd6ee"); dot(g, a1, r.y, 5, "#cdd6ee");
      if (r.boxFirst) {
        if (tt < r.tb) { inBox = true; x = bx + bw * tt / r.tb; } else x = r.a0 + l * (tt - r.tb) / r.La;
      } else {
        if (tt < r.La) x = r.a0 + l * tt / r.La; else { inBox = ph < r.end; x = bx + (r.tb ? bw * (tt - r.La) / r.tb : bw); }
      }
      if (inBox) { g.globalAlpha = 0.25; g.fillStyle = r.c; g.fillRect(bx, r.y - 11, bw, 22); g.globalAlpha = 1; }
      g.strokeStyle = col.res; g.lineWidth = 1.5; g.strokeRect(bx, r.y - 11, bw, 22);
      txt(g, op, bx + bw / 2, r.y + 4, col.res, "center");
      seg(g, r.boxFirst ? bx + bw : a1, r.y, r.boxFirst ? r.a0 : bx, r.y, col.res, 1.5);
      if (ph < r.end) for (var k = 1; k <= 3; k++) dot(g, x - k * 7, r.y, 4 - k * 0.6, r.c, 0.5 - k * 0.13);
      dot(g, x, r.y, 4.5, r.c);
    });
    /* chronometers: how long each run took */
    var kx = (w - 50) / (tbM + Lmax), cy = [124, 142];
    txt(g, tr("travel time", "temps de parcours"), 4, 110, col.txt);
    /* sampling ticks under the chronometers (the cycle starts on one) */
    if (tb.grid) for (var q = 0; q * tb.grid <= tbM + Lmax; q++) seg(g, 4 + q * tb.grid * kx, cy[1] + 9, 4 + q * tb.grid * kx, cy[1] + 13, col.txt, 1);
    runs.forEach(function (r, j) {
      seg(g, 4, cy[j], 4 + Math.min(ph, r.end) * kx, cy[j], r.c, 5);
      if (ph >= r.end) seg(g, 4 + r.end * kx, cy[j] - 7, 4 + r.end * kx, cy[j] + 7, r.c, 2);
    });
    var after = ph - Math.max(runs[0].end, runs[1].end);
    if (after >= 0) {
      var xa = 4 + runs[0].end * kx, xb = 4 + runs[1].end * kx;
      seg(g, xa, cy[0], xa, cy[1] + 6, col.err, 1, [2, 2]);
      g.lineCap = "round"; seg(g, xa, cy[1], xb, cy[1], col.err, 4); g.lineCap = "butt";
      txt(g, "Δt", Math.max(xa, xb) + 7, cy[1] + 4, col.err);
    }
    return after;
  }
  /* horizontal shift marker between a yellow point (pk) and the matching blue one (pb), at height yk */
  function shiftMark(g, pk, pb, yk, lab) {
    seg(g, pk, yk, pk, yk + 16, col.err, 1, [2, 2]); seg(g, pb, yk, pb, yk + 16, col.err, 1, [2, 2]);
    g.lineCap = "round"; seg(g, pk, yk - 4, pb, yk - 4, col.err, 3); g.lineCap = "butt";
    txt(g, lab, Math.max(pk, pb) + 5, yk, col.err);
  }
  /* smooth signal for the shifted-curves graphs, so a time shift reads at a glance */
  function Sm(t) { return Math.sin(1.9 * t) + 0.5 * Math.sin(3.1 * t + 1) + 0.3 * Math.sin(4.7 * t + 2); }

  /* ---------- 1. armlength mismatch ---------- */
  var s1 = $("#nz-mis");
  /* two beams leave the same spacecraft: yellow does a round trip in arm 1 then arm 2, blue arm 2 then arm 1.
     Same sequence of arms, but each arm is crossed at two different times, so the total paths differ by δ. */
  function drawMismatch(g, w, T, settle) {
    var a = s1.value / 100, Om = 0.5, leg = 2.8, hold = 3.2, C = 2 * leg + hold;
    var ox = 18, oy = 58, base = (w - ox - 26) / 1.21, sl = 38 / (base * 1.21);
    var arms = [
      { L: function (t) { return base * (1 + a * Math.sin(Om * t)); }, s: -1 },
      { L: function (t) { return base * (1 + a * Math.sin(Om * t + 2.2)); }, s: 1 }
    ];
    function end(k, l) { return [ox + l, oy + arms[k].s * sl * l]; }
    var ph = settle ? 2 * leg + hold / 2 : ((T % C) + C) % C, t0 = T - ph;
    function lg(k, i) { return 2 * arms[k].L(t0 + (i + 0.5) * leg); } /* round trip i, length at reflection */
    function delta(c) {
      return 2 * (arms[0].L(c + 0.5 * leg) + arms[1].L(c + 1.5 * leg) - arms[1].L(c + 0.5 * leg) - arms[0].L(c + 1.5 * leg));
    }
    /* arms and spacecraft */
    for (var k = 0; k < 2; k++) {
      var e = end(k, arms[k].L(T));
      g.globalAlpha = 0.5; seg(g, ox, oy, e[0], e[1], col.las, 1.5); g.globalAlpha = 1;
      dot(g, e[0], e[1], 5.5, "#cdd6ee");
      var m = end(k, base * 0.45);
      txt(g, tr("arm ", "bras ") + (k + 1), m[0], m[1] + (k ? 22 : -12), col.txt, "center");
    }
    dot(g, ox, oy, 6, "#cdd6ee");
    var beams = [{ c: col.las, o: [0, 1] }, { c: col.cool, o: [1, 0] }];
    var bx = 4, kx = (w - 40) / (4 * base * 1.21), by = [146, 188];
    beams.forEach(function (b, j) {
      var done = 0;
      for (var i = 0; i < 2; i++) {
        var ka = b.o[i], li = lg(ka, i), tRef = (i + 0.5) * leg;
        /* where the beam bounced: a tick at the far end, at the length it had then */
        if (ph > tRef) {
          var r = end(ka, li / 2);
          seg(g, r[0] - 2, r[1] - 9, r[0] + 2, r[1] + 9, b.c, 2.5);
        }
        var u = Math.max(0, Math.min(1, (ph - i * leg) / leg));
        if (ph >= i * leg && ph < (i + 1) * leg) {
          var q = u < 0.5 ? 2 * u : 2 - 2 * u, p = end(ka, arms[ka].L(T) * q);
          dot(g, p[0], p[1], 4.5, b.c);
        }
        /* distance covered so far */
        var x0 = bx + done * kx, x1 = x0 + u * li * kx;
        if (u > 0) {
          g.globalAlpha = i ? 0.55 : 1; seg(g, x0, by[j], x1, by[j], b.c, 6); g.globalAlpha = 1;
          if (u === 1 && li * kx > 30) txt(g, "2L" + (ka ? "₂" : "₁"), (x0 + x1) / 2, by[j] + 18, b.c, "center");
        }
        done += li;
      }
      b.tot = done;
      seg(g, bx, by[j] - 7, bx, by[j] + 7, col.txt, 1);
    });
    txt(g, tr("yellow: arm 1 then arm 2", "jaune : bras 1 puis bras 2"), bx, by[0] - 12, col.las);
    txt(g, tr("blue: arm 2 then arm 1", "bleu : bras 2 puis bras 1"), bx, by[1] - 12, col.cool);
    if (ph >= 2 * leg) {
      /* gap between the two totals, drawn on the blue row under the end of the yellow one */
      var xa = bx + beams[0].tot * kx, xb = bx + beams[1].tot * kx;
      seg(g, xa, by[0] - 6, xa, by[1] + 6, col.err, 1, [2, 2]);
      seg(g, xb, by[1] - 6, xb, by[1] + 6, col.err, 1.5);
      g.lineCap = "round"; seg(g, xa, by[1], xb, by[1], col.err, 4); g.lineCap = "butt";
      txt(g, "δ", Math.max(xa, xb) + 6, by[1] + 4, col.err);
    }
    var xe = w - 8;
    /* the two beams carry the same laser noise, delayed by their own path; the difference is what leaks */
    function d(k, t, i) { return 2 * arms[k].L(t - (i + 0.5) * leg) / base; }
    function S(t) { return Math.sin(1.9 * t) + 0.5 * Math.sin(3.1 * t + 1) + 0.3 * Math.sin(4.7 * t + 2); } /* smooth, so the shift reads */
    function sigY(t) { return S(t - d(1, t, 0) - d(0, t, 1)); }
    function sigB(t) { return S(t - d(0, t, 0) - d(1, t, 1)); }
    var sx = 0.018;
    function tx(p) { return T - (xe - p) * sx; }
    txt(g, tr("signal carried by each beam", "signal porté par chaque faisceau"), 4, 230, col.txt);
    trace(g, 0, xe, 260, 11, function (p) { return sigY(tx(p)); }, col.las, 1.5, 24);
    trace(g, 0, xe, 260, 11, function (p) { return sigB(tx(p)); }, col.cool, 1.2, 24);
    /* δ on the curves: blue is yellow shifted in time by the path difference. Mark it on a yellow peak. */
    /* shown 1 s after δ appears on the bars; the search window scrolls with the curves so the same peak is followed */
    var pk = 0, best = -9, tgt = xe * 0.8 - (ph - 2 * leg - 1) / sx;
    for (var pp = Math.round(Math.max(20, tgt - 45)); pp < Math.min(xe, tgt + 45); pp += 2) {
      var v = sigY(tx(pp)); if (v > best) { best = v; pk = pp; }
    }
    var tk = tx(pk), dt = d(1, tk, 0) + d(0, tk, 1) - d(0, tk, 0) - d(1, tk, 1);
    var pb = pk - dt / sx, yk = 260 - Math.min(24, 11 * best);
    if (ph >= 2 * leg + 1 && best > -9 && Math.abs(pb - pk) > 1.5) {
      seg(g, pk, yk, pk, yk + 16, col.err, 1, [2, 2]); seg(g, pb, yk, pb, yk + 16, col.err, 1, [2, 2]);
      g.lineCap = "round"; seg(g, pk, yk - 4, pb, yk - 4, col.err, 3); g.lineCap = "butt";
      txt(g, "δ", Math.max(pk, pb) + 5, yk, col.err);
    }
    txt(g, tr("error: yellow − blue", "erreur : jaune − bleu"), 4, 298, col.res);
    txt(g, tr("= Time Delay Interferometry residual", "= résidu de la Time Delay Interferometry"), 4, 314, col.res);
    axis(g, 0, xe, 356);
    trace(g, 0, xe, 356, 9, function (p) { return sigY(tx(p)) - sigB(tx(p)); }, col.res, 2, 36);
  }

  /* ---------- 2. flexing-filtering: F then D vs D then F ---------- */
  var s2 = $("#nz-flex");
  function drawFlexing(g, w, T, settle) {
    var a = s2.value / 100, Om = 0.9, W = 8, hh = 0.15, lag = (W - 1) / 2 * hh;
    function L(t) { return 3 * (1 + a * Math.sin(Om * t)); }
    /* the box time is the filter's mean lag, so Δt here is the shift seen on the curves below */
    var after = timedChains(g, w, T, L, 0.3, lag, "F",
      tr("F·D: delay, then filter", "F·D : délai, puis filtre"), tr("D·F: filter, then delay", "D·F : filtre, puis délai"), settle);
    txt(g, tr("D: delay, light travel time L(t)/c", "D : délai, temps de trajet L(t)/c"), 4, 166);
    txt(g, tr("F: on-board low-pass filter", "F : filtre passe-bas embarqué"), 4, 181);
    var s = 0.012, xe = w - 8;
    function t(p) { return T - (xe - p) * s; }
    function FD(t0) { var m = 0; for (var k = 0; k < W; k++) { var u = t0 - k * hh; m += Sm(u - L(u)); } return m / W; }
    function DF(t0) { var m = 0, d = L(t0); for (var k = 0; k < W; k++) m += Sm(t0 - d - k * hh); return m / W; }
    txt(g, "F·D x", 4, 206, col.las); txt(g, "D·F x", 60, 206, col.cool);
    trace(g, 0, xe, 234, 11, function (p) { return FD(t(p)); }, col.las, 1.5, 24);
    trace(g, 0, xe, 234, 11, function (p) { return DF(t(p)); }, col.cool, 1.2, 24);
    /* Δt on the curves, 1 s after it shows on the chronometers, following one yellow peak */
    if (after >= 1) {
      var pk = -1, best = -9, tgt = xe * 0.8 - (after - 1) / s;
      for (var pp = Math.round(Math.max(20, tgt - 45)); pp < Math.min(xe, tgt + 45); pp += 2) {
        var v = FD(t(pp)); if (v > best) { best = v; pk = pp; }
      }
      if (pk >= 0) {
        var tk = t(pk), mL = 0;
        for (var k = 0; k < W; k++) mL += L(tk - k * hh) / W;
        var pb = pk + (L(tk) - mL) / s; /* blue is delayed by L(t), yellow by L averaged over the filter: blue comes later */
        if (Math.abs(pb - pk) > 1.5) {
          shiftMark(g, pk, pb, 234 - Math.min(24, 11 * best), "Δt");
          /* the matching yellow and blue points at both ends of Δt */
          dot(g, pk, 234 - 11 * FD(t(pk)), 3.5, col.las); dot(g, pb, 234 - 11 * DF(t(pb)), 3.5, col.cool);
        }
      }
    }
    txt(g, tr("residual = yellow − blue", "résidu = jaune − bleu"), 4, 278, col.res);
    txt(g, tr("the order changes the result", "l'ordre change le résultat"), 4, 293, col.txt);
    axis(g, 0, xe, 330);
    trace(g, 0, xe, 330, 30, function (p) { return FD(t(p)) - DF(t(p)); }, col.res, 2, 32);
  }

  /* ---------- 3. decimation and delay do not commute (Staab et al. 2024, App. B 2) ----------
     Time in units of the coarse period Ts; the fine grid has M samples per Ts. The anti-aliasing filter
     lets a little through in each band above the new Nyquist frequency: one fast wave per band n = 1..M-1,
     at n/2 + δn cycles per Ts, so a larger M means more fast waves that fold. Both orders read the same
     delayed signal Dx, but not at the same instants:
       yellow, S·D x: delay, then keep the samples on the grid, at the integers;
       blue,   D·S x: keep the samples on the grid, then delay them by d: they sit at integers + ε.
     Read only once per Ts, each fast wave looks like a slow one (aliasing), with a phase that differs between
     the two orders by 2π·k·ε, k = ⌈n/2⌉: the weights sin²(π·k·ε) of Eqs. (B4)-(B5), without the maths.
     The error vanishes only when d is a whole number of periods. d swings slowly, as an arm that flexes. */
  var s3 = $("#nz-dec"), s4l = $("#nz-leak");
  var bandOff = [0.35, 0.2, 0.4, 0.15, 0.3, 0.25, 0.45], bandPh = [0.6, 2.1, 4, 1.2, 5.1, 3.3, 0.2];
  function drawDecim(g, w, T, settle) {
    var M = +s3.value, lk = s4l.value / 100, TW = 2 * Math.PI, waves = [], sa = 0;
    for (var n = 1; n < M; n++) {
      var f = n / 2 + bandOff[n - 1], a = 0.45 * lk / Math.sqrt(n);
      waves.push({ f: f, fa: f - Math.round(f), a: a, ph: bandPh[n - 1] }); sa += a;
    }
    var dT = settle ? 3.35 : 3.5 + 0.62 * Math.sin(0.1 * T), j = Math.floor(dT), eps = dT - j;
    /* the fine samples keep the same spacing on screen; a coarse step is M of them, so a larger M keeps fewer points */
    var pT = M * (w - 16) / 32, xe = w - 8, tn = settle ? 20 : T * 2.4 / M;
    function tx(t) { return xe - (tn - t) * pT; }      /* time -> x, the newest instant on the right */
    function slow(t) { t *= M / 4; return Math.sin(TW * 0.07 * t) + 0.5 * Math.sin(TW * 0.11 * t + 1); } /* same physical pace whatever M */
    function sum(fn) { var s = 0; for (var i = 0; i < waves.length; i++) s += waves[i].a * Math.sin(fn(waves[i])); return s; }
    function Dx(t) { return slow(t - dT) + sum(function (q) { return TW * q.f * (t - dT) + q.ph; }); }         /* signal, delayed */
    function Yc(t) { return slow(t - dT) + sum(function (q) { return TW * q.fa * t - TW * q.f * dT + q.ph; }); } /* yellow, read back */
    function Bc(t) { return slow(t - dT) + sum(function (q) { return TW * q.fa * (t - dT) + q.ph; }); }         /* blue, read back */
    var t0 = tn - (xe - 8) / pT, k0 = Math.ceil(t0), k1 = Math.floor(tn);
    function curveT(f, y0, amp, c, lw, clip) { trace(g, 8, xe, y0, amp, function (p) { return f(tn - (xe - p) / pT); }, c, lw, clip); }

    /* 1. the delayed signal, with all its samples (faint) and the two sets of instants that are kept */
    var ya = 58, aa = Math.min(17, 33 / (1.5 + sa));
    txt(g, tr("the signal, delayed by the travel time", "le signal, retardé du temps de trajet"), 4, 14);
    for (var k = k0 - 1; k <= k1 + 1; k++) {
      var xk = tx(k);
      if (xk >= 8 && xk <= xe) seg(g, xk, ya - 36, xk, ya + 36, col.line, 1);
    }
    curveT(Dx, ya, aa, col.txt, 1.2, 36);
    for (var m = Math.ceil(t0 * M); m <= Math.floor(tn * M); m++) dot(g, tx(m / M), ya - aa * Dx(m / M), 2.6, col.txt, 0.75);
    var yb = 168, ab = aa;
    for (k = k0 - 1; k <= k1; k++) {
      var py = tx(k), pb = tx(k + eps);
      if (pb >= 8 && pb <= xe) {
        seg(g, pb, ya - aa * Dx(k + eps), pb, ya + 34, col.cool, 1, [2, 4]); seg(g, pb, yb - 34, pb, yb - ab * Bc(k + eps), col.cool, 1, [2, 4]);
        dot(g, pb, ya - aa * Dx(k + eps), 4, col.cool);
      }
      if (py >= 8 && py <= xe) {
        seg(g, py, ya - aa * Dx(k), py, ya + 34, col.las, 1, [2, 4]); seg(g, py, yb - 34, py, yb - ab * Yc(k), col.las, 1, [2, 4]);
        dot(g, py, ya - aa * Dx(k), 4, col.las);
      }
    }

    /* 2. what each order keeps, joined by the smooth curve the coarse samples describe */
    txt(g, tr("yellow: delay, then keep 1 point in " + M, "jaune : retarder, puis garder 1 point sur " + M), 4, 110, col.las);
    txt(g, tr("blue: keep 1 point in " + M + ", then delay", "bleu : garder 1 point sur " + M + ", puis retarder"), 4, 125, col.cool);
    curveT(Yc, yb, ab, col.las, 1.6, 36);
    curveT(Bc, yb, ab, col.cool, 1.3, 36);
    for (k = k0 - 1; k <= k1; k++) {
      if (tx(k) >= 8) dot(g, tx(k), yb - ab * Yc(k), 3.5, col.las);
      if (tx(k + eps) >= 8 && tx(k + eps) <= xe) dot(g, tx(k + eps), yb - ab * Bc(k + eps), 3.5, col.cool);
    }
    /* the gap, on the antinodes of the error (where yellow and blue are furthest apart), never on a node.
       The antinodes belong to the signal: they scroll with the curves and only drift slowly with the
       delay, so a bar enters at the right of the signal and lives while it scrolls left. It vanishes as
       soon as the delay reaches a whole number of steps (the two orders then agree everywhere), and bars
       come back only from the right once the delay moves on */
    var xin = xe - 40, tL = tn - (xe - 20) / pT, tR = tn - (xe - xin) / pT, hs = 0.05;
    function nearInt(t) { var d = 3.5 + 0.62 * Math.sin(0.1 * t), e = d - Math.floor(d); return Math.min(e, 1 - e) < 0.02; }
    function ae(t) { return Math.abs(Yc(t) - Bc(t)); }
    /* largest gap the current delay allows: small local bumps of a mix of waves are not antinodes */
    var env = 0;
    for (var iw = 0; iw < waves.length; iw++) env += 2 * waves[iw].a * Math.abs(Math.sin(Math.PI * Math.round(waves[iw].f) * dT));
    /* scan on a grid fixed in signal time (so the found maxima do not jitter), refined by a parabola */
    for (var ts0 = Math.floor(tL / hs) * hs; ts0 <= tR; ts0 += hs) {
      var a0 = ae(ts0 - hs), a1 = ae(ts0), a2 = ae(ts0 + hs);
      if (!(a1 > a0 && a1 >= a2) || a1 < 0.3 * env) continue;
      var den = a0 - 2 * a1 + a2, tm = ts0 + (den < 0 ? 0.5 * hs * (a0 - a2) / den : 0), pk = tx(tm);
      if (pk < 20 || pk > xin) continue;
      if (!settle) {
        /* time at which this antinode reached the entry point on the right, then the delay since then */
        var tb = (tm + (xe - xin) / pT) * M / 2.4, hit = false;
        for (var ts = tb; ts < T; ts += 0.1) if (nearInt(ts)) { hit = true; break; }
        if (hit || nearInt(T)) continue;
      }
      var y1 = yb - ab * Yc(tm), y2 = yb - ab * Bc(tm);
      if (Math.abs(y1 - y2) < 2) continue;
      /* fade in over the first 20 px after the entry point */
      g.globalAlpha = Math.min(1, (xin - pk) / 20);
      g.lineCap = "round"; seg(g, pk, y1, pk, y2, col.err, 3); g.lineCap = "butt";
      txt(g, tr("gap", "écart"), pk + 7, (y1 + y2) / 2 + 4, col.err);
      g.globalAlpha = 1;
    }

    /* 3. the error, and why it comes and goes: the delay against the grid step */
    var ye = 252;
    txt(g, tr("error = yellow − blue", "erreur = jaune − bleu"), 4, 222, col.res);
    axis(g, 8, xe, ye);
    curveT(function (t) { return Yc(t) - Bc(t); }, ye, Math.min(20, 24 / Math.max(2 * sa, 1e-6)), col.res, 2, 26);
    var on = eps < 0.03 || eps > 0.97;
    var dl = tr("delay = " + j + " steps + " + eps.toFixed(2) + " step", "délai = " + j + " pas + " + eps.toFixed(2).replace(".", ",") + " pas");
    txt(g, dl, 4, 296);
    /* the gauge starts after the text, so they never overlap on narrow phones; dropped if no room is left */
    var gx = Math.max(w - 8 - Math.min(140, w * 0.35), 4 + g.measureText(dl).width + 10), gw = w - 8 - gx;
    if (gw >= 30) {
      g.strokeStyle = col.line; g.lineWidth = 1; g.strokeRect(gx, 286, gw, 12);
      g.fillStyle = on ? col.cool : col.err; g.globalAlpha = 0.8; g.fillRect(gx, 286, gw * eps, 12); g.globalAlpha = 1;
    }
    txt(g, on ? tr("whole number of steps: no error", "nombre entier de pas : pas d'erreur")
              : tr("leftover fraction: the two orders differ", "fraction restante : les deux ordres diffèrent"),
        4, 318, on ? col.cool : col.err);
  }

  /* ---------- 4. interpolation at t - L/c ---------- */
  var s4 = $("#nz-lag");
  /* a signal whose character changes over time: a slow wander, a fast part whose pitch sweeps and whose
     amplitude swells and fades, a steady fast tone near Nyquist and slower bursts. Instantaneous frequencies stay below pi
     (Nyquist, one sample per unit), so the error shown is interpolation error, not aliasing. */
  function fI(u) {
    var swell = 0.5 + 0.45 * Math.sin(0.23 * u), burst = Math.pow(Math.max(0, Math.sin(0.17 * u + 1)), 3);
    /* sharp peaks every 4.5 samples, alternately up (concave) and down (convex): strong curvature
       over about one sample, which is exactly where interpolating between samples goes wrong */
    var p = u / 4.5, m = Math.round(p), d = (p - m) * 4.5, peak = (m % 2 ? 1.4 : -1.4) * Math.exp(-d * d / 0.32);
    return 0.5 * Math.sin(0.7 * u + 1.2 * Math.sin(0.11 * u))
      + 0.55 * swell * Math.sin(2.2 * u + 3 * Math.sin(0.15 * u))
      + 0.5 * Math.sin(2.75 * u + 0.6)
      + 0.4 * burst * Math.sin(1.6 * u + 1.3)
      + peak;
  }
  function lagAt(u, n) {
    var i0 = Math.floor(u) - n / 2 + 1, v = 0;
    for (var k = 0; k < n; k++) {
      var j = i0 + k, l = 1;
      for (var m = 0; m < n; m++) { var mm = i0 + m; if (mm !== j) l *= (u - mm) / (j - mm); }
      v += l * fI(j);
    }
    return v;
  }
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

    /* bottom: the interpolation error on the same scrolling time axis as above; zero on the samples (blue),
       largest between them. The red bar at t − L/c is the same error as the red bar on the curve above. */
    var ye = 262, ka = 34;
    txt(g, tr("error = interpolated − true signal", "erreur = signal interpolé − vrai signal"), 4, 206, col.err);
    txt(g, tr("zero at samples (blue), max in between", "nulle aux échantillons (bleu), max entre"), 4, 221, col.txt);
    axis(g, 4, w - 4, ye);
    trace(g, 4, w - 4, ye, ka, function (p) { var u = tnow + (p - xT) / sp; return lagAt(u, n) - fI(u); }, col.err, 1.5, 32);
    for (k = kmin; k <= kmax; k++) { var xk = x(k); if (xk >= 4 && xk <= w - 4) dot(g, xk, ye, 3, col.cool, k <= tnow ? 1 : 0.35); }
    var ev = lagAt(tau, n) - fI(tau), yv = ye - Math.max(-32, Math.min(32, ka * ev));
    seg(g, xe, y(fI(tau)) + 6, xe, 198, col.err, 1, [2, 3]);
    g.lineCap = "round"; seg(g, xe, ye, xe, yv, col.err, 3); g.lineCap = "butt";
    dot(g, xe, yv, 3.5, col.res);
  }

  /* ---------- canvases, controls, loop ---------- */
  var panels = [
    { c: $('[data-noise="mismatch"]'), draw: drawMismatch, h: 400 },
    { c: $('[data-noise="flexing"]'), draw: drawFlexing, h: 366 },
    { c: $('[data-noise="decimation"]'), draw: drawDecim, h: 330 },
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
      p.h = p.h || H; p.c.style.height = p.h + "px";
      p.w = w; p.c.width = Math.round(w * d); p.c.height = Math.round(p.h * d);
      p.g = p.c.getContext("2d"); p.g.setTransform(d, 0, 0, d, 0, 0);
    });
  }
  var T0 = 6;
  function frame(T, settle) {
    if (!active) return;
    var p = panels[active - 1];
    p.g.clearRect(0, 0, p.w, p.h); p.draw(p.g, p.w, T, settle);
  }
  function still() { frame(T0, true); }

  [["#nz-mis", " %"], ["#nz-flex", " %"], ["#nz-dec", ""], ["#nz-leak", " %"], ["#nz-lag", ""]].forEach(function (c) {
    var inp = $(c[0]), out = inp.parentNode.querySelector("output");
    inp.addEventListener("input", function () {
      out.textContent = c[0] === "#nz-lag" ? (2 * inp.value) + " pts" : c[0] === "#nz-dec" ? "M = " + inp.value : inp.value + c[1];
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
