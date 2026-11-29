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
          Object.keys(links).forEach(function (k) { links[k].classList.remove("active"); });
          links[e.target.id].classList.add("active");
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
    waveAmp = Math.min(H * 0.08, W < 820 ? 38 : 64);
    waveY = Math.max(H * 0.8, contentBottom + waveAmp + 26);
    waveY = Math.min(waveY, H - waveAmp * 0.6);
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
  var P = 8, TC = 0.7 * P, F0 = 1.5, RING = 0.12, A0 = 0.26;
  var TAUMIN = 0.006 * TC;
  function chirp(t) {
    var u = ((t % P) + P) % P;
    if (u < TC) {
      var tau = Math.max(TC - u, TAUMIN) / TC;
      var amp = Math.min(Math.pow(tau, -0.25) * A0, 1);
      var phase = -2 * Math.PI * F0 * TC * (8 / 5) * Math.pow(tau, 5 / 8);
      return { h: amp * Math.cos(phase), a: amp };
    }
    var d = u - TC;
    var fmax = F0 * Math.pow(TAUMIN / TC, -3 / 8);
    var amp2 = Math.min(Math.pow(TAUMIN / TC, -0.25) * A0, 1) * Math.exp(-d / RING);
    var ph0 = -2 * Math.PI * F0 * TC * (8 / 5) * Math.pow(TAUMIN / TC, 5 / 8);
    return { h: amp2 * Math.cos(ph0 + 2 * Math.PI * fmax * d), a: amp2 };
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

    var step = 2, maxA = 0;
    ctx.beginPath();
    for (var x2 = 0; x2 <= W; x2 += step) {
      var tt = tNow - (W - x2) / speed;
      var c = chirp(tt);
      if (c.a > maxA) maxA = c.a;
      var yy = baseY - (c.h + noise(tt)) * ampPx;
      if (x2 === 0) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy);
    }
    var hot = Math.min(1, Math.max(0, (maxA - 0.35) / 0.6));
    var grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, rgba(colors.cool, 0));
    grad.addColorStop(0.25, rgba(colors.cool, 0.55));
    grad.addColorStop(1, rgba(hot > 0.2 ? colors.accent : colors.cool, 0.95));
    // glow: a wide translucent stroke under the line (much cheaper than canvas shadowBlur)
    if (!colors.light) {
      ctx.strokeStyle = rgba(hot > 0.2 ? colors.accent : colors.cool, 0.16);
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.6;
    ctx.stroke();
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
  // Three secrets: typing "gw" (intro.js), the bookshelf behind the CentraleSupélec logo,
  // and clicking the portrait until the two orbiting dots merge. Progress is kept per visitor.
  var EGGS = ["gw", "books", "merger"];
  var found = [];
  try { found = JSON.parse(store("eggs") || "[]").filter(function (e) { return EGGS.indexOf(e) >= 0; }); } catch (e) { found = []; }
  var eggsEl = document.getElementById("eggs"), eggsN = document.getElementById("eggs-n");
  function showEggs() {
    eggsN.textContent = found.length;
    eggsEl.classList.toggle("some", found.length > 0);
    eggsEl.classList.toggle("all", found.length === EGGS.length);
  }
  showEggs();
  var toast = document.createElement("div");
  toast.className = "egg-toast"; toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  var toastTimer;
  window.foundEgg = function (name) {
    if (found.indexOf(name) >= 0) return;
    found.push(name);
    store("eggs", JSON.stringify(found));
    showEggs();
    var fr = root.lang === "fr", all = found.length === EGGS.length;
    toast.textContent = all
      ? (fr ? "Tous les secrets trouvés, bravo !" : "All secrets found, well done!")
      : (fr ? "Secret trouvé " : "Secret found ") + "(" + found.length + "/" + EGGS.length + ")";
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("show"); }, 2800);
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
      setTimeout(function () {
        var fr = root.lang === "fr";
        msg.innerHTML = "– – ·  – – –  →  <b>GO</b>  · " + (fr
          ? "un message du futur, passé par la bibliothèque. Cooper disait STAY."
          : "a message from the future, sent through the bookshelf. Cooper said STAY.");
        shelfBusy = false;
        window.foundEgg("books");
      }, t + 400);
    });
  }

  // Portrait: five quick clicks and the two orbiting dots spiral in and merge, like the intro.
  var portrait = document.getElementById("portrait");
  if (portrait) {
    var clicks = [];
    portrait.addEventListener("click", function () {
      var now = Date.now();
      clicks = clicks.filter(function (c) { return now - c < 2500; });
      clicks.push(now);
      if (clicks.length < 5 || portrait.classList.contains("merging")) return;
      clicks = [];
      window.foundEgg("merger");
      if (reduce) return;
      portrait.classList.add("merging");
      setTimeout(function () { portrait.classList.remove("merging"); }, 3000);
    });
  }

  // A hint for people who open the console
  try {
    console.log("%cBonjour, curious reader.%c\nThis site hides 3 secrets. Hints: two letters for gravitational waves; a bookshelf at an engineering school; two dots that keep orbiting.\nYou can reach me at contact@pierrecavalier.fr",
      "font: 600 14px monospace; color: #ffb454", "font: 12px monospace");
  } catch (e) {}
})();
