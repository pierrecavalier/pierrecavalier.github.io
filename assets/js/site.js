/* Pierre Cavalier, site scripts (no dependencies) */
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.remove("no-js");

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  /* ---------- Language ---------- */
  var langBtn = document.getElementById("lang-toggle");
  function setLang(l) {
    root.lang = l;
    langBtn.textContent = l === "fr" ? "EN" : "FR";
    langBtn.setAttribute("aria-label", l === "fr" ? "Switch to English" : "Passer en français");
    document.title = l === "fr" ? "Pierre Cavalier · ML & astrophysique" : "Pierre Cavalier · ML & astrophysics";
    store("lang", l);
  }
  var savedLang = store("lang");
  setLang(savedLang || ((navigator.language || "en").toLowerCase().indexOf("fr") === 0 ? "fr" : "en"));
  // The two languages don't have the same text length, so switching changes the page height.
  // Keep the block the visitor is reading (a timeline entry, a project card, a section title…)
  // at the same place on screen instead of letting the page jump.
  var ANCHORS = ".section-head, .t-item, .filters, article, .tool-col, .stats, .also, .contact .wrap, footer";
  function visibleAnchor() {
    var navH = 64, best = null;
    // first choice: the first block that starts on screen, below the navigation bar
    document.querySelectorAll(ANCHORS).forEach(function (el) {
      var t = el.getBoundingClientRect().top;
      if (t >= navH - 2 && t < window.innerHeight * 0.6 && (!best || t < best.top)) best = { el: el, top: t };
    });
    if (best) return best;
    // otherwise (one tall block fills the screen): the block under the navigation bar
    var hit = document.elementFromPoint(Math.round(window.innerWidth / 2), navH + 20);
    var el = hit && hit.closest ? (hit.closest(ANCHORS) || hit.closest("section, header, footer")) : null;
    return el ? { el: el, top: el.getBoundingClientRect().top } : null;
  }
  langBtn.addEventListener("click", function () {
    var a = window.scrollY > 10 ? visibleAnchor() : null;
    setLang(root.lang === "fr" ? "en" : "fr");
    if (a) {
      var shift = a.el.getBoundingClientRect().top - a.top;
      if (Math.abs(shift) > 0.5) window.scrollTo({ top: window.scrollY + shift, behavior: "instant" });
    }
  });

  /* ---------- Theme ---------- */
  var themeBtn = document.getElementById("theme-toggle");
  function setTheme(t) {
    root.setAttribute("data-theme", t);
    store("theme", t);
    readColors();
  }
  themeBtn.addEventListener("click", function () {
    setTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light");
  });

  /* ---------- Nav: scrolled state, active link, mobile menu ---------- */
  var nav = document.querySelector(".nav");
  var menuBtn = document.querySelector(".menu-btn");
  function onScroll() { nav.classList.toggle("scrolled", window.scrollY > 20); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  document.querySelectorAll(".nav-links a").forEach(function (a) {
    a.addEventListener("click", function () { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); });
  });

  var links = {};
  document.querySelectorAll(".nav-links a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].classList.remove("active"); links[k].removeAttribute("aria-current"); });
          links[e.target.id].classList.add("active"); links[e.target.id].setAttribute("aria-current", "true");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("section[id]").forEach(function (s) { spy.observe(s); });

    var rev = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rev.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach(function (el) { rev.observe(el); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Project filters: one skill and/or solo vs team ---------- */
  var skillChips = document.querySelectorAll(".chip[data-skill]");
  var teamChips = document.querySelectorAll(".chip[data-team]");
  var projects = document.querySelectorAll("article[data-skills]");
  var filter = { skill: null, team: null };
  function hasSkill(p, s) { return p.getAttribute("data-skills").split(" ").indexOf(s) >= 0; }
  function applyFilter() {
    var active = filter.skill || filter.team;
    projects.forEach(function (p) {
      var ok = (!filter.skill || hasSkill(p, filter.skill)) && (!filter.team || p.getAttribute("data-team") === filter.team);
      p.classList.toggle("is-dim", !!active && !ok);
      p.classList.toggle("is-hit", !!active && ok);
    });
  }
  function setupChips(list, key, matches) {
    list.forEach(function (chip) {
      var value = chip.getAttribute("data-" + key);
      var n = 0;
      projects.forEach(function (p) { if (matches(p, value)) n++; });
      var c = document.createElement("span");
      c.className = "n"; c.textContent = n;
      chip.appendChild(c);
      chip.addEventListener("click", function () {
        var on = chip.getAttribute("aria-pressed") !== "true";
        list.forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
        chip.setAttribute("aria-pressed", on ? "true" : "false");
        filter[key] = on ? value : null;
        applyFilter();
      });
    });
  }
  setupChips(skillChips, "skill", hasSkill);
  setupChips(teamChips, "team", function (p, v) { return p.getAttribute("data-team") === v; });  /* ---------- Sky: stars, transient alerts, gravitational-wave chirp ---------- */
  var canvas = document.getElementById("sky");
  var ctx = canvas.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W = 0, H = 0, DPR = 1, stars = [], alerts = [], colors = {};
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var running = true, t0 = performance.now(), nextAlert = 0;

  function readColors() {
    var cs = getComputedStyle(root);
    colors.text = cs.getPropertyValue("--text").trim();
    colors.accent = cs.getPropertyValue("--accent").trim();
    colors.cool = cs.getPropertyValue("--cool").trim();
    colors.light = root.getAttribute("data-theme") === "light";
    if (reduce) draw(performance.now());
  }

  var waveY = 0, waveAmp = 64;
  function resize() {
    var r = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = r.width; H = r.height;
    // keep the chirp below the hero content (text, buttons, portrait), whatever the screen size
    var grid = document.querySelector(".hero-grid");
    var contentBottom = grid ? grid.getBoundingClientRect().bottom - r.top : H * 0.7;
    waveAmp = Math.min(H * 0.08, W < 840 ? 38 : 64);
    // the peak of the merger must fit between the content and the bottom of the hero: if there is
    // not enough room, the wave gets smaller instead of being cut flat by the edge of the canvas
    waveAmp = Math.max(Math.min(waveAmp, (H - contentBottom - 30) / 2.2), 12);
    waveY = Math.max(H * 0.8, contentBottom + waveAmp + 26);
    waveY = Math.min(waveY, H - waveAmp * 1.12 - 2);
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var n = Math.round(W * H / 3200);
    stars = [];
    for (var i = 0; i < n; i++) {
      stars.push({
        x: Math.random() * W, y: Math.random() * H * 0.9,
        r: Math.random() < 0.08 ? 1.2 + Math.random() * 0.9 : 0.3 + Math.random() * 0.8,
        z: 0.2 + Math.random() * 0.8, // depth for parallax
        tw: Math.random() * Math.PI * 2, sp: 0.5 + Math.random() * 1.5
      });
    }
    if (reduce) draw(performance.now());
  }

  // Inspiral (f ~ tau^-3/8, A ~ tau^-1/4), merger, ringdown, one cycle per P seconds.
  // RING_HEAT: the colour of the ringdown fades slower than its amplitude, so the
  // relaxation stays orange for a while after the merger.
  // The inspiral stops at TM = TC - TAUMIN (the merger) and the ringdown takes over from there with
  // the same phase, frequency and amplitude, so the wave never freezes into a flat segment.
  // RAMP: the inspiral fades in at the start of each cycle instead of jumping out of the flat line.
  var P = 8, TC = 0.7 * P, F0 = 1.8, RING = 0.12, RING_HEAT = 0.5, A0 = 0.26, RAMP = 0.9;
  var TAUMIN = 0.004 * TC, TM = TC - TAUMIN;
  var TMIN = TAUMIN / TC;
  var FMAX = F0 * Math.pow(TMIN, -3 / 8);
  var AMAX = Math.min(Math.pow(TMIN, -0.25) * A0, 1);
  var PH0 = -2 * Math.PI * F0 * TC * (8 / 5) * Math.pow(TMIN, 5 / 8);
  function heatOf(a) { return Math.min(1, Math.max(0, (a - 0.32) / 0.45)); }
  function chirp(t) {
    var u = ((t % P) + P) % P;
    if (u < TM) {
      var tau = (TC - u) / TC;
      var amp = Math.min(Math.pow(tau, -0.25) * A0, 1);
      var r = Math.min(u / RAMP, 1), w = r * r * (3 - 2 * r);
      var phase = -2 * Math.PI * F0 * TC * (8 / 5) * Math.pow(tau, 5 / 8);
      return { h: w * amp * Math.cos(phase), a: amp, k: heatOf(amp) };
    }
    var d = u - TM;
    var amp2 = AMAX * Math.exp(-d / RING);
    return { h: amp2 * Math.cos(PH0 + 2 * Math.PI * FMAX * d), a: amp2, k: heatOf(AMAX * Math.exp(-d / RING_HEAT)) };
  }
  function noise(t) { // smooth deterministic detector noise
    return 0.04 * (Math.sin(t * 37.1) * 0.5 + Math.sin(t * 61.7 + 1.3) * 0.3 + Math.sin(t * 113.3 + 2.1) * 0.2);
  }

  function rgba(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + a + ")";
  }

  function draw(now) {
    var t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;

    // stars
    var starCol = colors.light ? "#1c2540" : "#ffffff";
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = reduce ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.sp + s.tw);
      var x = s.x + mouse.x * s.z * 14, y = s.y + mouse.y * s.z * 10;
      ctx.globalAlpha = (colors.light ? 0.35 : 0.85) * tw * (0.4 + s.z * 0.6);
      ctx.fillStyle = starCol;
      ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // transient alerts: a star brightens, a ring expands (alert-broker nod)
    if (!reduce && t > nextAlert && stars.length) {
      var st = stars[(Math.random() * stars.length) | 0];
      if (st.y < H * 0.68) alerts.push({ s: st, b: t });
      nextAlert = t + 1.2 + Math.random() * 2.2;
    }
    for (var j = alerts.length - 1; j >= 0; j--) {
      var al = alerts[j], age = t - al.b;
      if (age > 2.4) { alerts.splice(j, 1); continue; }
      var ax = al.s.x + mouse.x * al.s.z * 14, ay = al.s.y + mouse.y * al.s.z * 10;
      var k = age / 2.4;
      ctx.strokeStyle = rgba(colors.accent, (1 - k) * 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(ax, ay, 4 + k * 26, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = rgba(colors.accent, (1 - k));
      ctx.beginPath(); ctx.arc(ax, ay, 1.8 + (1 - k) * 1.5, 0, Math.PI * 2); ctx.fill();
    }

    // chirp strip
    var baseY = waveY, ampPx = waveAmp;
    var span = 3.2, speed = W / span; // seconds visible across the screen
    var tNow = reduce ? TC + 0.05 : t;
    // faint baseline
    ctx.strokeStyle = rgba(colors.cool, 0.12);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, baseY); ctx.lineTo(W, baseY); ctx.stroke();

    // sample the strain across the screen, with the local amplitude of the chirp at each point
    var step = 2, xs = [], ys = [], heat = [];
    for (var x2 = 0; x2 <= W; x2 += step) {
      var tt = tNow - (W - x2) / speed;
      var c = chirp(tt);
      xs.push(x2);
      ys.push(baseY - (c.h + noise(tt)) * ampPx);
      // orange where the signal itself is strong (around the merger), blue elsewhere:
      // the colour travels with the wave instead of staying at a fixed place on screen
      heat.push(c.k);
    }
    var cool = hexRgb(colors.cool), warm = hexRgb(colors.accent);
    // short segments, each with its own colour and opacity (faded in on the left edge)
    var CH = 6;
    for (var pass = colors.light ? 1 : 0; pass < 2; pass++) {
      ctx.lineWidth = pass ? 1.6 : 6; // pass 0: wide translucent glow under the line
      for (var s0 = 0; s0 < xs.length - 1; s0 += CH) {
        var s1 = Math.min(s0 + CH, xs.length - 1), mid = (s0 + s1) >> 1, k = heat[mid];
        var xr = xs[mid] / W, fade = xr < 0.25 ? 0.55 * xr / 0.25 : 0.55 + 0.4 * (xr - 0.25) / 0.75;
        var col = "rgba(" + Math.round(cool[0] + (warm[0] - cool[0]) * k) + "," + Math.round(cool[1] + (warm[1] - cool[1]) * k) + "," +
          Math.round(cool[2] + (warm[2] - cool[2]) * k) + ",";
        ctx.strokeStyle = col + (pass ? fade : 0.16 * fade / 0.95) + ")";
        ctx.beginPath();
        ctx.moveTo(xs[s0], ys[s0]);
        for (var q = s0 + 1; q <= s1; q++) ctx.lineTo(xs[q], ys[q]);
        ctx.stroke();
      }
    }
  }
  function hexRgb(hex) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }

  function loop(now) {
    if (running) draw(now);
    requestAnimationFrame(loop);
  }

  window.addEventListener("pointermove", function (e) {
    mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  window.addEventListener("resize", resize);
  window.addEventListener("load", resize); // web fonts can change the hero height
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize);

  var savedTheme = store("theme");
  if (savedTheme) root.setAttribute("data-theme", savedTheme);
  readColors();
  resize();

  if (!reduce) {
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { running = e[0].isIntersecting; }).observe(canvas);
    }
    requestAnimationFrame(loop);
  }

  // Performance: only animate the illustrations that are on screen (CSS and SVG animations alike)
  if ("IntersectionObserver" in window) {
    var artObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        e.target.classList.toggle("off", !e.isIntersecting);
        var svg = e.target.querySelector("svg");
        if (svg && svg.pauseAnimations) {
          if (e.isIntersecting && !reduce) svg.unpauseAnimations(); else svg.pauseAnimations();
        }
      });
    }, { rootMargin: "120px 0px" });
    document.querySelectorAll(".feat-media, .card-media").forEach(function (m) { artObserver.observe(m); });
  }

  // RL maze: each cell lights up in BFS order (its delay), stays 5.5 s, then empties in the same order.
  // Driven from here on the clock of the path animation so both stay in sync, and only while on screen.
  var rlArt = document.querySelector(".rl-art");
  if (rlArt && !reduce) {
    var rlPath = rlArt.querySelector(".rl-path");
    var rlCells = Array.prototype.map.call(rlArt.querySelectorAll(".rl-cell"), function (el) {
      var d = parseFloat(el.style.animationDelay) * 1000 || 0;
      el.style.animationDelay = "";
      return { el: el, d: d, on: false };
    });
    var rlTick = function () {
      if (!rlArt.classList.contains("off")) {
        var a = rlPath && rlPath.getAnimations && rlPath.getAnimations()[0];
        var t = a && a.currentTime != null ? a.currentTime % 10000 : performance.now() % 10000;
        for (var i = 0; i < rlCells.length; i++) {
          var c = rlCells[i], on = t >= c.d && t < c.d + 5500;
          if (on !== c.on) { c.on = on; c.el.classList.toggle("on", on); }
        }
      }
      requestAnimationFrame(rlTick);
    };
    requestAnimationFrame(rlTick);
  }

  // Blob: simulation time counter, on the clock of the mesh animation (8 s loop).
  // It runs while the network adapts and holds, then restarts when the mesh comes back.
  var blArt = document.querySelector(".blob-art");
  var blT = blArt && blArt.querySelector(".bl-t");
  if (blT && !reduce) {
    var blMesh = blArt.querySelector(".bl-mesh"), blLast = "";
    var blTick = function () {
      if (!blArt.classList.contains("off")) {
        var a = blMesh.getAnimations && blMesh.getAnimations()[0];
        var p = ((a && a.currentTime != null ? a.currentTime : performance.now()) % 8000) / 8000;
        var s = "t = " + (p < 0.86 ? Math.round(p / 0.86 * 500) : 0);
        if (s !== blLast) { blLast = s; blT.textContent = s; }
      }
      setTimeout(blTick, 60);
    };
    blTick();
  }

  // SVG (SMIL) animations ignore the CSS reduced-motion rules: pause them explicitly
  if (reduce) {
    document.querySelectorAll(".feat-media svg, .card-media svg").forEach(function (s) {
      if (s.pauseAnimations) { s.pauseAnimations(); s.setCurrentTime && s.setCurrentTime(2); }
    });
  }

  document.getElementById("year").textContent = new Date().getFullYear();

  // Last update: GitHub Pages sends the deploy date as Last-Modified. Without that header the browser
  // reports "now", so the mention is only shown when the date is clearly in the past.
  var mod = new Date(document.lastModified);
  if (!isNaN(mod) && Date.now() - mod.getTime() > 60000) {
    var fmt = function (l) { return mod.toLocaleDateString(l, { day: "numeric", month: "long", year: "numeric" }); };
    document.getElementById("updated-en").textContent = fmt("en-GB");
    document.getElementById("updated-fr").textContent = fmt("fr-FR");
    document.getElementById("updated").hidden = false;
  }

  /* ---------- Easter eggs ---------- */
  // Nine secrets, progress kept per visitor:
  //   gw       type "gw" (intro.js): the merger intro replays, with a chirp
  //   books    the CentraleSupélec logo: a bookshelf spells a message in morse (Interstellar)
  //   merger   five quick clicks on the portrait: the two orbiting dots merge
  //   answer   type "42" (The Hitchhiker's Guide to the Galaxy)
  //   hal      the theme button pressed 9 times in a row refuses (2001: A Space Odyssey)
  //   paledot  click Earth in the LISA illustration (Pale Blue Dot)
  //   boosters click a LISA spacecraft a few times (a nod to Kerbal Space Program)
  //   loop     stay 22 minutes on the page (Outer Wilds)
  //   climber  click the climber on the KAGRA mountain: he falls to the bottom of the page
  var EGGS = ["gw", "books", "merger", "answer", "hal", "paledot", "boosters", "loop", "climber"];
  var found = [];
  var readEggs = function () {
    try { return JSON.parse(store("eggs") || "[]").filter(function (e) { return EGGS.indexOf(e) >= 0; }); } catch (e) { return []; }
  };
  found = readEggs();
  var eggsEl = document.getElementById("eggs"), eggsN = document.getElementById("eggs-n");
  document.getElementById("eggs-total").textContent = EGGS.length;
  // names shown in the secrets window once a secret is found, with the reference it nods to
  // (the reference only appears there, never in the message shown when the secret is found)
  var EGG_NAMES = {
    gw: ["The replayed merger", "La fusion rejouée", "GW150914, the first gravitational wave detected", "GW150914, la première onde gravitationnelle détectée"],
    books: ["The bookshelf", "La bibliothèque", "Interstellar", "Interstellar"],
    merger: ["The portrait merger", "La fusion du portrait", "a binary black hole merger", "la fusion de deux trous noirs"],
    answer: ["The answer", "La réponse", "The Hitchhiker's Guide to the Galaxy", "Le Guide du voyageur galactique"],
    hal: ["The button that says no", "Le bouton qui dit non", "HAL 9000, 2001: A Space Odyssey", "HAL 9000, 2001 : l'Odyssée de l'espace"],
    paledot: ["The pale blue dot", "Le point bleu pâle", "Pale Blue Dot, Voyager 1 and Carl Sagan", "Pale Blue Dot, Voyager 1 et Carl Sagan"],
    boosters: ["More boosters!", "Plus de boosters !", "Kerbal Space Program", "Kerbal Space Program"],
    loop: ["The loop", "La boucle", "Outer Wilds", "Outer Wilds"],
    climber: ["The climber", "Le grimpeur", "Mount Ikenoyama, above KAGRA", "le mont Ikenoyama, au-dessus de KAGRA"]
  };
  // a window over the page, opened from the footer counter
  var eggsModal = document.createElement("div");
  eggsModal.className = "eggs-modal"; eggsModal.hidden = true;
  var eggsList = document.createElement("div");
  eggsList.className = "eggs-list"; eggsList.id = "eggs-list";
  eggsList.setAttribute("role", "dialog"); eggsList.setAttribute("aria-modal", "true");
  eggsModal.appendChild(eggsList);
  document.body.appendChild(eggsModal);
  function renderEggsList() {
    var f = root.lang === "fr" ? 1 : 0;
    eggsList.innerHTML = "";
    var close = document.createElement("button");
    close.type = "button"; close.className = "eggs-close"; close.textContent = "×";
    close.setAttribute("aria-label", f ? "Fermer" : "Close");
    close.addEventListener("click", function () { toggleEggsList(false); eggsEl.focus(); });
    eggsList.appendChild(close);
    var h = document.createElement("h2");
    h.textContent = (f ? "Secrets trouvés " : "Secrets found ") + found.length + "/" + EGGS.length;
    var ul = document.createElement("ul");
    EGGS.forEach(function (name) {
      var li = document.createElement("li"), mark = document.createElement("span"), label = document.createElement("span");
      var ok = found.indexOf(name) >= 0;
      li.className = ok ? "found" : "locked";
      mark.className = "mark"; mark.textContent = ok ? "✓" : "?";
      if (ok) {
        var b = document.createElement("b"), ref = document.createElement("small");
        b.textContent = EGG_NAMES[name][f];
        ref.textContent = EGG_NAMES[name][2 + f];
        label.appendChild(b); label.appendChild(ref);
      }
      else label.textContent = f ? "pas encore trouvé" : "not found yet";
      li.appendChild(mark); li.appendChild(label); ul.appendChild(li);
    });
    eggsList.appendChild(h); eggsList.appendChild(ul);
    if (found.length === EGGS.length) {
      var thanks = document.createElement("p");
      thanks.className = "eggs-thanks";
      thanks.textContent = f ? "Tous trouvés ! Merci pour votre intérêt !" : "All found! Thank you for your interest!";
      eggsList.appendChild(thanks);
    }
  }
  function toggleEggsList(open) {
    if (open) renderEggsList();
    eggsModal.hidden = !open;
    eggsEl.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) eggsList.querySelector(".eggs-close").focus();
  }
  eggsEl.addEventListener("click", function () { toggleEggsList(true); });
  // a click on the dimmed backdrop, outside the window, closes it
  eggsModal.addEventListener("click", function (e) { if (e.target === eggsModal) { toggleEggsList(false); eggsEl.focus(); } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !eggsModal.hidden) { toggleEggsList(false); eggsEl.focus(); } });
  function showEggs() {
    eggsN.textContent = found.length;
    eggsEl.classList.toggle("some", found.length > 0);
    eggsEl.classList.toggle("all", found.length === EGGS.length);
    if (!eggsModal.hidden) renderEggsList();
  }
  showEggs();
  var toast = document.createElement("div");
  toast.className = "egg-toast"; toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  var toastTimer;
  var fr = function () { return root.lang === "fr"; };
  // Shows an optional message, always followed by the progress counter.
  window.foundEgg = function (name, msg, ms) {
    found = readEggs();
    var isNew = found.indexOf(name) < 0;
    if (isNew) { found.push(name); store("eggs", JSON.stringify(found)); showEggs(); }
    var count = found.length + "/" + EGGS.length, line;
    if (found.length === EGGS.length && isNew) line = fr() ? "Tous les secrets trouvés (" + count + ") ! Merci pour votre intérêt !" : "All secrets found (" + count + ")! Thank you for your interest!";
    else if (isNew) line = (fr() ? "Secret trouvé ! · " : "Secret found! · ") + count;
    else line = (fr() ? "Déjà trouvé · secrets " : "Already found · secrets ") + count;
    toast.textContent = msg || line;
    if (msg) { var s = document.createElement("small"); s.textContent = line; toast.appendChild(s); }
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, ms || (msg ? 4200 : 2800));
  };

  // Typed sequences: "42"
  var typed = "";
  window.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    typed = (typed + (e.key || "")).slice(-2);
    if (typed === "42") {
      typed = "";
      window.foundEgg("answer", fr()
        ? "La réponse est 42. Si vous avez trouvé la question, écrivez-moi : contact@pierrecavalier.fr"
        : "The answer is 42. If you have found the question, write to me: contact@pierrecavalier.fr");
    }
  });

  // Gravitational-wave chirp, played when "gw" replays the intro: a sweep that speeds up and rises in
  // pitch like GW150914, shifted up into the audible range, then a short ringdown.
  window.gwChirp = function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      var ac = new AC(), now = ac.currentTime, T = 1.6;
      var osc = ac.createOscillator(), gain = ac.createGain();
      osc.type = "sine";
      osc.connect(gain); gain.connect(ac.destination);
      // f(t) grows like (tc - t)^(-3/8) during the inspiral
      var steps = 60;
      for (var i = 0; i <= steps; i++) {
        var u = i / steps, tau = Math.max(T * (1 - u), 0.012);
        osc.frequency.setValueAtTime(Math.min(140 * Math.pow(T / tau, 0.375), 900), now + u * T);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.05, now + T * 0.6);
      gain.gain.exponentialRampToValueAtTime(0.18, now + T);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + T + 0.35);
      osc.start(now); osc.stop(now + T + 0.4);
      osc.onended = function () { ac.close(); };
    } catch (e) {}
  };

  // Bookshelf (a nod to the library scene in Interstellar): books are pushed out in morse code,
  // a message from the future to the CentraleSupélec year. Cooper sent STAY; here the advice was GO.
  var bookBtn = document.getElementById("egg-books"), shelf = document.getElementById("shelf");
  if (bookBtn && shelf) {
    var shelfBusy = false;
    var buildShelf = function () {
      var colors = ["var(--accent)", "var(--cool)", "var(--text-3)", "var(--line-strong)", "var(--text-2)"];
      var row = document.createElement("div");
      row.className = "shelf-row";
      for (var i = 0; i < 22; i++) {
        var b = document.createElement("span");
        b.className = "book";
        b.style.setProperty("--w", (7 + (i * 7) % 6) + "px");
        b.style.setProperty("--h", (26 + (i * 13) % 16) + "px");
        b.style.setProperty("--c", colors[(i * 3) % colors.length]);
        row.appendChild(b);
      }
      var msg = document.createElement("div");
      msg.className = "shelf-msg";
      shelf.appendChild(row);
      shelf.appendChild(msg);
    };
    bookBtn.addEventListener("click", function () {
      if (shelfBusy) return;
      shelfBusy = true;
      if (!shelf.firstChild) buildShelf();
      shelf.hidden = false;
      var books = shelf.querySelectorAll(".book"), msg = shelf.querySelector(".shelf-msg");
      var code = "--. ---", unit = reduce ? 0 : 170, t = 300, k = 3, shown = "";
      msg.textContent = "";
      // each symbol pushes the next book: a dash stays out three times longer than a dot
      code.split("").forEach(function (s) {
        if (s === " ") { t += unit * 3; shown += "  "; return; }
        var book = books[k++ % books.length], d = s === "-" ? unit * 3 : unit, mark = s;
        setTimeout(function () { book.classList.add("push"); shown += mark === "-" ? "–" : "·"; msg.textContent = shown; }, t);
        setTimeout(function () { book.classList.remove("push"); }, t + d);
        t += d + unit;
      });
      // the counter shows as soon as the books start moving and stays until after the message
      window.foundEgg("books", null, t + 3400);
      setTimeout(function () {
        msg.innerHTML = "– – ·  – – –  →  <b>GO</b>  · " + (fr()
          ? "un message du futur, passé par la bibliothèque."
          : "a message from the future, sent through the bookshelf.");
        shelfBusy = false;
      }, t + 400);
    });
  }

  // Portrait: each click gives the two orbiting dots a push along their orbit, a bit bigger every
  // time (1/20 of a turn, then 2/20, 3/20...), a hint to keep clicking. After five quick clicks they
  // spiral in and merge, like the intro, starting from where they are.
  var portrait = document.getElementById("portrait");
  if (portrait && portrait.animate) {
    var clicks = [], orbits = portrait.querySelectorAll(".orbit");
    var spin = function (o) { return o.getAnimations ? o.getAnimations()[0] : null; };
    // pending push for each orbit, in ms of its own animation, eased out frame by frame
    var pending = [0, 0], pushing = false;
    var pushStep = function () {
      var left = 0;
      Array.prototype.forEach.call(orbits, function (o, i) {
        var a = spin(o);
        if (!a || pending[i] < 1) { pending[i] = 0; return; }
        var d = pending[i] * 0.14;
        a.currentTime = (a.currentTime || 0) + d;
        pending[i] -= d; left += pending[i];
      });
      if (left > 1) requestAnimationFrame(pushStep); else pushing = false;
    };
    var push = function (fraction) {
      Array.prototype.forEach.call(orbits, function (o, i) {
        var a = spin(o);
        if (a) pending[i] += fraction * a.effect.getTiming().duration;
      });
      if (!pushing) { pushing = true; requestAnimationFrame(pushStep); }
    };
    // current angle of an orbit, read from its computed rotation
    var angle = function (o) {
      var m = getComputedStyle(o).transform;
      if (!m || m === "none") return 0;
      var v = m.match(/-?[\d.e]+/g).map(Number);
      return Math.atan2(v[1], v[0]) * 180 / Math.PI;
    };
    portrait.addEventListener("click", function () {
      if (portrait.classList.contains("merging")) return;
      var now = Date.now();
      clicks = clicks.filter(function (c) { return now - c < 2500; });
      clicks.push(now);
      if (clicks.length < 5) { if (!reduce) push(clicks.length / 20); return; }
      clicks = [];
      window.foundEgg("merger");
      if (reduce) return;
      portrait.classList.add("merging");
      pending = [0, 0];
      var merges = Array.prototype.map.call(orbits, function (o) {
        var a0 = angle(o), dir = o.classList.contains("o2") ? -1 : 1;
        return o.animate([
          { transform: "rotate(" + a0 + "deg) scale(1)", opacity: getComputedStyle(o).opacity },
          { transform: "rotate(" + (a0 + dir * 1440) + "deg) scale(.06)", opacity: 0 }
        ], { duration: 1800, easing: "cubic-bezier(.55, 0, .9, .45)", fill: "forwards" });
      });
      setTimeout(function () {
        portrait.classList.remove("merging");
        merges.forEach(function (m) { m.cancel(); });
      }, 3000);
    });
  }

  // HAL 9000: the theme button, pressed 9 times within a few seconds, refuses.
  // Listening on the document in the capture phase runs before the button's own handler.
  var themeHits = [], halBusy = false;
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("#theme-toggle")) return;
    var now = Date.now();
    if (halBusy) { e.stopPropagation(); return; }
    themeHits = themeHits.filter(function (c) { return now - c < 6000; });
    themeHits.push(now);
    if (themeHits.length < 9) return;
    e.stopPropagation();
    themeHits = []; halBusy = true;
    var hal = document.createElement("div");
    hal.className = "hal"; hal.setAttribute("role", "status");
    hal.innerHTML = '<div><div class="hal-eye"></div><p></p></div>';
    hal.querySelector("p").textContent = fr()
      ? "Je suis désolé, Pierre. Je crains de ne pas pouvoir faire ça."
      : "I'm sorry, Pierre. I'm afraid I can't do that.";
    document.body.appendChild(hal);
    requestAnimationFrame(function () { hal.classList.add("show"); });
    setTimeout(function () { hal.classList.remove("show"); }, 3600);
    setTimeout(function () { hal.remove(); halBusy = false; window.foundEgg("hal"); }, 4100);
  }, true);

  // LISA illustration: Earth zooms out to a pale blue dot; the spacecraft want more boosters.
  var lisaArt = document.querySelector(".lisa-art");
  if (lisaArt) {
    var lisaSvg = lisaArt.querySelector("svg"), dotBusy = false;
    var note = document.createElement("div");
    note.className = "dot-note";
    lisaArt.appendChild(note);
    var pbd = document.createElement("div");
    pbd.className = "pbd";
    pbd.appendChild(document.createElement("i"));
    lisaArt.appendChild(pbd);
    var earth = lisaArt.querySelector(".egg-earth");
    if (earth) earth.addEventListener("click", function (e) {
      if (dotBusy) return;
      dotBusy = true;
      var r = lisaArt.getBoundingClientRect(), er = earth.getBoundingClientRect();
      var ex = (er.left + er.width / 2 - r.left) + "px", ey = (er.top + er.height / 2 - r.top) + "px";
      // zoom out around Earth itself; the pale blue dot then appears exactly where Earth was
      lisaSvg.style.transformOrigin = ex + " " + ey;
      pbd.style.setProperty("--x", ex);
      pbd.style.setProperty("--y", ey);
      note.textContent = fr()
        ? "Ce point bleu pâle, c'est nous. Tout ce que nous connaissons tient là."
        : "That pale blue dot is us. Everything we know fits in there.";
      lisaArt.classList.add("dot");
      setTimeout(function () { window.foundEgg("paledot"); }, reduce ? 0 : 2600);
      setTimeout(function () { lisaArt.classList.remove("dot"); }, 7500);
      setTimeout(function () { dotBusy = false; }, 10200);
      e.stopPropagation();
    });
    var satHits = 0, satTimer;
    Array.prototype.forEach.call(lisaArt.querySelectorAll(".egg-sat"), function (sat) {
      sat.addEventListener("click", function () {
        satHits++;
        clearTimeout(satTimer);
        satTimer = setTimeout(function () { satHits = 0; }, 3000);
        if (satHits < 4 || sat.classList.contains("launch")) return;
        satHits = 0;
        sat.classList.add("launch");
        window.foundEgg("boosters", fr()
          ? "Plus de boosters !"
          : "More boosters!");
        setTimeout(function () { sat.classList.remove("launch"); }, 5000);
      });
    });
  }

  // KAGRA climber: a click and he loses his grip, tumbles down the whole page (the view stays
  // where it is) and lands on a crash pad on top of the footer, where he stays until a reload.
  var climber = document.querySelector(".kagra-art .egg-climber");
  if (climber) climber.addEventListener("click", function (e) {
    e.stopPropagation();
    if (climber.classList.contains("gone")) return;
    var body = climber.querySelector(".climber-body"), bb = body.getBBox(), r = body.getBoundingClientRect();
    // a copy of the figure, placed over the original in page coordinates
    var fallen = document.createElement("div");
    fallen.className = "fallen-climber";
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", [bb.x, bb.y, bb.width, bb.height].join(" "));
    var copy = body.cloneNode(true);
    copy.removeAttribute("style");
    svg.appendChild(copy);
    fallen.appendChild(svg);
    var w = Math.max(r.width, 10), h = Math.max(r.height, 14);
    var GROW = 2.2; // he grows a little as he falls, so he can be seen at the bottom
    var x = r.left + window.scrollX, y0 = r.top + window.scrollY;
    fallen.style.cssText = "left:" + x + "px;top:" + y0 + "px;width:" + w + "px;height:" + h + "px";
    document.body.appendChild(fallen);
    climber.classList.add("gone");
    var footer = document.querySelector("footer");
    // the crash pad, on top of the footer, right below where he falls
    var PAD_H = 14, padW = Math.max(w * GROW * 1.8, 64);
    var pad = document.createElement("div");
    pad.className = "crashpad";
    var footTop = function () { return footer.getBoundingClientRect().top + window.scrollY; };
    pad.style.cssText = "left:" + (x + w / 2 - padW / 2) + "px;top:" + (footTop() - PAD_H) + "px;width:" + padW + "px";
    document.body.appendChild(pad);
    // lying on the pad: centre of the rotated figure half its length above the pad
    var restY = function () { return footTop() - PAD_H - w * GROW / 2 - h / 2 + 3; };
    // the page can change height after the fall (resized window, fonts, content opening):
    // keep the pad, and him once he lies on it, glued to the top of the footer
    var stick = function () {
      pad.style.top = (footTop() - PAD_H) + "px";
      if (fallen.classList.contains("down")) fallen.style.top = restY() + "px";
    };
    var watch = "ResizeObserver" in window ? new ResizeObserver(stick) : null;
    if (watch) watch.observe(document.body);
    window.addEventListener("resize", stick);
    var land = function () {
      fallen.style.top = restY() + "px";
      fallen.style.transform = "rotate(810deg) scale(" + GROW + ")";
      window.foundEgg("climber", fr() ? "Aïe, pas très sympa…" : "Ouch, not very nice…");
      // a click on him once he is down: he sighs, gets up and walks off to climb again
      fallen.classList.add("down");
      fallen.addEventListener("click", getUp, { once: true });
    };
    var getUp = function () {
      fallen.classList.remove("down");
      // he gets up: the lying figure is replaced by a standing walker, feet on the pad
      var cx = parseFloat(fallen.style.left) + w / 2, H = h * GROW, Wd = H * 0.8;
      var walker = document.createElement("div");
      walker.className = "fallen-climber walker";
      // legs and arms swing around the hip and the shoulder once he starts walking
      var swing = function (deg, cy, dur, phase) {
        return '<animateTransform attributeName="transform" type="rotate" begin="indefinite" dur="' + dur + 's" repeatCount="indefinite" values="' +
          (phase * deg) + ' 0 ' + cy + ';' + (-phase * deg) + ' 0 ' + cy + ';' + (phase * deg) + ' 0 ' + cy + '"/>';
      };
      // the walking figure, drawn at the scale of the climber (feet at y = 1): backpack, arms, legs, body, head
      var walkerParts =
        '<rect x="-3.9" y="-12.2" width="3" height="5.2" rx="1" fill="#ffb454" stroke="none"/>' +
        '<g><path d="M0 -11 L0 -5.5"/>' + swing(28, -11, 0.5, 1) + '</g>' +
        '<g><path d="M0 -11 L0 -5.5"/>' + swing(28, -11, 0.5, -1) + '</g>' +
        '<g><path d="M0 -5 L0 1"/>' + swing(26, -5, 0.5, -1) + '</g>' +
        '<g><path d="M0 -5 L0 1"/>' + swing(26, -5, 0.5, 1) + '</g>' +
        '<path d="M0 -12.6 L0.4 -5"/><circle cx="0.4" cy="-15.2" r="2.4" fill="#e8ecf6" stroke="none"/>';
      walker.innerHTML = '<svg viewBox="-8 -18.5 16 20"><g class="climber-body" fill="none" stroke-width="1.7" stroke-linecap="round">' +
        walkerParts + '</g></svg>';
      var standTop = footTop() - PAD_H - H;
      walker.style.cssText = "left:" + (cx - Wd / 2) + "px;top:" + standTop + "px;width:" + Wd + "px;height:" + H + "px";
      fallen.remove();
      document.body.appendChild(walker);
      var say = document.createElement("div");
      say.className = "climber-say";
      say.textContent = fr() ? "Oh flûte, on est reparti." : "Oh shoot, here we go again.";
      say.style.left = cx + "px";
      say.style.top = (standTop - 6) + "px";
      document.body.appendChild(say);
      var reset = function () {
        if (watch) watch.disconnect();
        window.removeEventListener("resize", stick);
        walker.remove(); say.remove();
        pad.style.transition = "opacity .6s"; pad.style.opacity = "0";
        setTimeout(function () { pad.remove(); }, 650);
        // back at the foot of the cliff, and up he goes again
        var move = climber.querySelector(".climber-move");
        move.style.animation = "none";
        void move.getBoundingClientRect();
        move.style.animation = "";
        climber.classList.remove("gone");
      };
      if (reduce) { setTimeout(reset, 2500); return; }
      // after the line, he walks off the pad and out of the screen on the right. Then he comes back
      // into the KAGRA illustration from its left edge and follows the ridge to the foot of the cliff,
      // where he starts climbing again.
      setTimeout(function () {
        say.style.transition = "opacity .4s"; say.style.opacity = "0";
        Array.prototype.forEach.call(walker.querySelectorAll("animateTransform"), function (a) { a.beginElement(); });
        var x0 = parseFloat(walker.style.left), top0 = standTop;
        var xPad = cx + padW / 2 + 4 - Wd / 2;                 // right edge of the pad
        var xOut = window.scrollX + document.documentElement.clientWidth + 10; // past the right edge
        var t1 = (xPad - x0) / 0.12, t2 = t1 + 120, t3 = t2 + (xOut - xPad - 6) / 0.12;
        var walk = walker.animate([
          { left: x0 + "px", top: top0 + "px", offset: 0 },
          { left: xPad + "px", top: top0 + "px", offset: t1 / t3 },
          { left: (xPad + 6) + "px", top: (top0 + PAD_H) + "px", offset: t2 / t3 },
          { left: xOut + "px", top: (top0 + PAD_H) + "px", offset: 1 }
        ], { duration: t3, easing: "linear", fill: "forwards" });
        // a little bounce at each step, in time with the legs (two steps per leg cycle)
        var bob = walker.querySelector("svg").animate([
          { transform: "translateY(0)" }, { transform: "translateY(-1.5px)" }, { transform: "translateY(0)" }
        ], { duration: 250, iterations: Infinity });
        walk.onfinish = function () { bob.cancel(); walker.remove(); ridgeWalk(); };
      }, 2200);
      // back in the drawing, at its own scale: he walks along the ridge line of the mountain,
      // from the left edge of the illustration to the foot of the cliff
      var ridgeWalk = function () {
        var NS = "http://www.w3.org/2000/svg";
        var g = document.createElementNS(NS, "g");
        g.setAttribute("class", "ridge-walker");
        g.innerHTML = '<g class="climber-body" fill="none" stroke="#e8ecf6" stroke-width="1.7" stroke-linecap="round">' + walkerParts +
          '<animateMotion dur="9s" fill="freeze" begin="indefinite" path="M-96 172 L0 124 L60 144 L101 131.5"/></g>';
        climber.parentNode.insertBefore(g, climber);
        var motion = g.querySelector("animateMotion");
        Array.prototype.forEach.call(g.querySelectorAll("animateTransform"), function (a) { a.beginElement(); });
        motion.beginElement();
        // the illustration's animations pause while it is off screen, so the walk is timed on the
        // drawing's own clock: he only swaps back to the climber once he has really reached the cliff
        var art = climber.ownerSVGElement, start = art.getCurrentTime();
        var check = setInterval(function () {
          if (art.getCurrentTime() - start < 9) return;
          clearInterval(check);
          g.remove(); reset();
        }, 150);
      };
    };
    if (reduce) { land(); return; }
    var yEnd = restY();
    var dist = Math.max(yEnd - y0, 0), dur = 900 + Math.sqrt(dist) * 28, t0 = null;
    var fall = function (now) {
      if (t0 === null) t0 = now;
      var p = Math.min((now - t0) / dur, 1), ease = Math.pow(p, 1.7);
      var y = y0 + dist * ease;
      fallen.style.top = y + "px";
      fallen.style.transform = "rotate(" + (p * 810) + "deg) scale(" + (1 + (GROW - 1) * Math.min(p * 3, 1)) + ")";
      if (p < 1) requestAnimationFrame(fall);
      else {
        // the pad squashes, he bounces a little, then stays lying on it
        pad.classList.add("squash");
        fallen.animate([
          { transform: "rotate(810deg) scale(" + GROW + ") translateY(0)" },
          { transform: "rotate(795deg) scale(" + GROW + ") translateY(-5px)" },
          { transform: "rotate(810deg) scale(" + GROW + ") translateY(0)" }
        ], { duration: 380, easing: "ease-out" });
        setTimeout(land, 380);
      }
    };
    requestAnimationFrame(fall);
  });

  // Outer Wilds: after 22 minutes with the page open and visible, the sun goes supernova
  // and the loop starts again.
  var LOOP_MS = 22 * 60 * 1000;
  var visibleMs = 0, lastTick = Date.now(), looped = false;
  setInterval(function () {
    var now = Date.now();
    if (document.visibilityState === "visible") visibleMs += now - lastTick;
    lastTick = now;
    if (looped || visibleMs < LOOP_MS) return;
    looped = true;
    var nova = document.createElement("div");
    nova.className = "supernova";
    nova.innerHTML = '<div class="sn-core"></div><div class="sn-wave"></div>';
    if (!reduce) document.body.appendChild(nova);
    setTimeout(function () {
      nova.remove();
      window.scrollTo(0, 0);
      window.foundEgg("loop", fr()
        ? "22 minutes : le soleil a explosé. La boucle recommence."
        : "22 minutes: the sun went supernova. The loop starts again.");
    }, reduce ? 0 : 5000);
  }, 1000);

  // A hint for people who open the console
  try {
    console.log("%cBonjour, curious reader.%c\nThis site hides " + EGGS.length + " secrets." +
      "\nHints: two letters for gravitational waves; the answer to everything; a bookshelf at an engineering school;" +
      " two dots that keep orbiting; a stubborn theme button; a small blue planet; spacecraft that want more boosters; a climber on a Japanese mountain;" +
      " a 22-minute loop.\nYou can reach me at contact@pierrecavalier.fr",
      "font: 600 14px monospace; color: #ffb454", "font: 12px monospace");
  } catch (e) {}

  /* ---------- Arriving on an anchor: jump there again once the layout is final (fonts, images) ---------- */
  if (location.hash.length > 1) {
    window.addEventListener("load", function () {
      var target = null;
      try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
      // a timeout, not requestAnimationFrame: a link opened in a background tab must land on its target too
      if (target) setTimeout(function () { target.scrollIntoView({ block: "start", behavior: "instant" }); }, 0);
    });
  }

  /* ---------- Video viewer: links with data-video open the clip in a window over the page ---------- */
  var videoLinks = document.querySelectorAll("a[data-video]");
  if (videoLinks.length) {
    var vModal = document.createElement("div");
    vModal.className = "eggs-modal video-modal"; vModal.hidden = true;
    var vBox = document.createElement("div");
    vBox.className = "video-box";
    vBox.setAttribute("role", "dialog"); vBox.setAttribute("aria-modal", "true");
    var vClose = document.createElement("button");
    vClose.type = "button"; vClose.className = "eggs-close"; vClose.textContent = "×";
    var vid = document.createElement("video");
    vid.muted = true; vid.loop = true; vid.playsInline = true; vid.setAttribute("playsinline", "");
    var vCap = document.createElement("p");
    vCap.className = "video-cap";
    vBox.appendChild(vClose); vBox.appendChild(vid); vBox.appendChild(vCap);
    vModal.appendChild(vBox);
    document.body.appendChild(vModal);
    var vOpener = null;
    function closeVideo() {
      if (vModal.hidden) return;
      vid.pause(); vModal.hidden = true;
      if (vOpener) vOpener.focus();
    }
    Array.prototype.forEach.call(videoLinks, function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var f = root.lang === "fr";
        vOpener = a;
        if (vid.getAttribute("src") !== a.dataset.video) {
          vid.poster = a.dataset.poster || "";
          vid.src = a.dataset.video;
        }
        vCap.textContent = f ? a.dataset.captionFr : a.dataset.captionEn;
        vBox.setAttribute("aria-label", vCap.textContent);
        vClose.setAttribute("aria-label", f ? "Fermer" : "Close");
        vModal.hidden = false;
        // keep the clip still for people who asked for less motion; they can start it with the controls
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) vid.controls = true;
        else { var p = vid.play(); if (p && p.catch) p.catch(function () { vid.controls = true; }); }
        vClose.focus();
      });
    });
    vClose.addEventListener("click", closeVideo);
    vModal.addEventListener("click", function (e) { if (e.target === vModal) closeVideo(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeVideo(); });
  }

  /* KAGRA: the drawing is cropped to fill its box (how much depends on the card's height), so the
     noise-spectrum inset is moved, on load and on resize, to the visible top-right corner,
     and the dashed "wires vibrate" link follows it */
  var kSvg = document.querySelector(".kagra-art svg");
  if (kSvg) {
    var kInset = kSvg.querySelector(".psd-inset"), kLink = kSvg.querySelector(".violin-link path"), kMoon = kSvg.querySelector(".moon"), kWaves = kSvg.querySelectorAll(".ripples circle");
    var pinInset = function () {
      /* taller than wide: show the whole drawing, bottom-aligned, with extra sky on top; otherwise fill and crop */
      var r = kSvg.getBoundingClientRect();
      kSvg.setAttribute("preserveAspectRatio", r.height > r.width * 1.02 ? "xMidYMax meet" : "xMidYMid slice");
      var m = kSvg.getScreenCTM();
      if (!m || !r.width || !kInset) return;
      var p = kSvg.createSVGPoint(); p.x = r.right - 12; p.y = r.top + 12;
      var q = p.matrixTransform(m.inverse());
      var dx = q.x - 448, dy = q.y + 8;  /* the inset is drawn at x 248..448, y -8..96 */
      kInset.setAttribute("transform", "translate(" + dx.toFixed(1) + " " + dy.toFixed(1) + ")");
      /* the gravitational waves come from the visible top-left corner */
      p.x = r.left; p.y = r.top; q = p.matrixTransform(m.inverse());
      for (var w = 0; w < kWaves.length; w++) { kWaves[w].setAttribute("cx", q.x.toFixed(1)); kWaves[w].setAttribute("cy", q.y.toFixed(1)); }
      /* the Moon: top-left corner, under the illustration title */
      if (kMoon) { p.x = r.left + 36; p.y = r.top + 66; q = p.matrixTransform(m.inverse()); kMoon.setAttribute("transform", "translate(" + q.x.toFixed(1) + " " + q.y.toFixed(1) + ")"); }
      if (kLink) kLink.setAttribute("d", "M392 300 C 430 230, " + (420 + dx / 2).toFixed(1) + " " + (130 + dy / 2).toFixed(1) + ", " + (380 + dx).toFixed(1) + " " + (96 + dy).toFixed(1));
    };
    pinInset();
    if ("ResizeObserver" in window) new ResizeObserver(pinInset).observe(kSvg);
    else window.addEventListener("resize", pinInset);
  }

  /* Fink: the drawing is top-aligned; when the card is taller than it, move the similarity graph
     down into the free space (the alerts fly to the same new places through --gy) */
  var fSvg = document.querySelector(".fink-art svg");
  if (fSvg) {
    var fGraph = fSvg.querySelector(".graph"), fStream = fSvg.querySelector(".stream");
    var dropGraph = function () {
      var m = fSvg.getScreenCTM(), r = fSvg.getBoundingClientRect();
      if (!m || !r.height || !fGraph) return;
      var p = fSvg.createSVGPoint(); p.x = r.left; p.y = r.bottom;
      var extra = p.matrixTransform(m.inverse()).y - 410;  /* the drawing ends at y = 410 */
      var gy = Math.max(0, Math.min(70, extra * 0.6));
      fGraph.setAttribute("transform", "translate(0 " + gy.toFixed(1) + ")");
      if (fStream) fStream.style.setProperty("--gy", gy.toFixed(1) + "px");
    };
    dropGraph();
    if ("ResizeObserver" in window) new ResizeObserver(dropGraph).observe(fSvg);
    else window.addEventListener("resize", dropGraph);
  }
})();
