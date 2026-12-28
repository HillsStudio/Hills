/* Hills Studio — futuristic interactive landscape & product visualizers.
   Site remains fully readable without JS; canvases pause automatically off-screen and under reduced motion. */
(function () {
  "use strict";
  var doc = document, win = window;
  var reduce = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DPR = Math.min(win.devicePixelRatio || 1, 2);
  function $(id) { return doc.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function onScreenLoop(el, draw) {
    if (reduce || !("IntersectionObserver" in win)) { draw(8); return; }
    var vis = false, raf = 0, t0 = performance.now();
    function frame(now) { draw((now - t0) / 1000); raf = requestAnimationFrame(frame); }
    function sync() { cancelAnimationFrame(raf); if (vis && !doc.hidden) raf = requestAnimationFrame(frame); }
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; sync(); }, { rootMargin: "80px" }).observe(el);
    doc.addEventListener("visibilitychange", sync);
  }
  function fit2d(c) {
    var r = c.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    c.width = Math.round(w * DPR); c.height = Math.round(h * DPR);
    c.getContext("2d").setTransform(DPR, 0, 0, DPR, 0, 0);
    return { w: w, h: h };
  }

  /* ---------- Nav + Scroll Progress ---------- */
  var nav = $("nav"), toggle = $("navToggle"), scrollBar = $("scrollBar");
  function onScroll() {
    if (nav) nav.classList.toggle("is-scrolled", win.scrollY > 24);
    if (scrollBar) {
      var max = Math.max(1, doc.documentElement.scrollHeight - win.innerHeight);
      scrollBar.style.transform = "scaleX(" + clamp(win.scrollY / max, 0, 1).toFixed(4) + ")";
    }
  }
  win.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open);
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      toggle.innerHTML = '<svg><use href="#i-' + (open ? "close" : "menu") + '"/></svg>';
    });
  }
  if ($("navLinks")) {
    $("navLinks").addEventListener("click", function (e) {
      if (e.target.closest("a") && nav && nav.classList.contains("is-open") && toggle) toggle.click();
    });
  }

  /* ---------- Pointer-tracked spotlight border on HUD cards ---------- */
  if (!reduce && win.matchMedia("(pointer: fine)").matches) {
    doc.querySelectorAll(".hud-frame").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", Math.round(e.clientX - r.left) + "px");
        card.style.setProperty("--my", Math.round(e.clientY - r.top) + "px");
      }, { passive: true });
    });
  }

  /* ---------- Futuristic Obsidian Hills Landscape ---------- */
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function noise1(x, r) {
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return lerp(r[i & 255], r[(i + 1) & 255], u);
  }

  function CyberLandscape(c, o) {
    var ctx = c.getContext("2d"), W = 0, H = 0, dpr = 1, sky, layers = [], stars = [], motes = [], P = 70, mob = false;
    var rnd = seeded(o.seed || 7), table = [];
    for (var k = 0; k < 256; k++) table.push(rnd());

    function ridgeY(x, i, base, amp, wl) {
      var v = 0, a = 1, f = 1, s = 0, off = i * 39.3 + (o.seed || 0);
      for (var oc = 0; oc < 5; oc++) { v += a * noise1(x / wl * f + off * f, table); s += a; a *= .48; f *= 2.08; }
      v /= s;
      return base - amp * Math.pow(v, 1.38) * 1.95;
    }

    function build() {
      var r = c.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      dpr = Math.min(win.devicePixelRatio || 1, 2); mob = W < 700;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);

      sky = doc.createElement("canvas"); sky.width = c.width; sky.height = c.height;
      var s = sky.getContext("2d"); s.scale(dpr, dpr);
      var g = s.createLinearGradient(0, 0, 0, H);
      o.sky.forEach(function (st) { g.addColorStop(st[0], st[1]); });
      s.fillStyle = g; s.fillRect(0, 0, W, H);

      layers = [];
      var N = o.colors.length, horizon = mob ? o.horizonMob : o.horizon;
      for (var i = 0; i < N; i++) {
        var lc = doc.createElement("canvas"); lc.width = Math.round((W + P * 2) * dpr); lc.height = c.height;
        var l = lc.getContext("2d"); l.scale(dpr, dpr);
        var base = H * (horizon + i * (mob ? o.step * 1.2 : o.step)), amp = H * (o.amp0 + i * o.ampStep) * (mob ? 1.12 : 1), wl = Math.max(W, 700) * (o.wl - i * .025);
        var pts = [], top = H;
        for (var x = 0; x <= W + P * 2; x += 3) {
          var y = ridgeY(x, i, base, amp, wl); pts.push([x, y]); if (y < top) top = y;
        }
        l.beginPath(); l.moveTo(0, H);
        pts.forEach(function (pt) { l.lineTo(pt[0], pt[1]); });
        l.lineTo(W + P * 2, H); l.closePath();
        var fg = l.createLinearGradient(0, top, 0, H);
        fg.addColorStop(0, o.colors[i][0]); fg.addColorStop(.52, o.colors[i][1]); fg.addColorStop(1, "#03050c");
        l.fillStyle = fg; l.fill();

        // luminous elevation contour line inside layer
        l.save(); l.globalCompositeOperation = "source-atop";
        for (var cr = 1; cr <= 2; cr++) {
          l.beginPath();
          pts.forEach(function (pt, idx) {
            var cy = pt[1] + cr * (22 + i * 5);
            if (idx) l.lineTo(pt[0], cy); else l.moveTo(pt[0], cy);
          });
          l.strokeStyle = "rgba(56, 242, 255, " + (0.055 * (1 - i / N) / cr) + ")";
          l.lineWidth = 1;
          l.stroke();
        }
        // valley glow mist
        var mist = l.createLinearGradient(0, base - amp * .2, 0, base + H * .16);
        var ma = o.mist * (1 - i / N);
        mist.addColorStop(0, "rgba(" + o.mistRGB + ",0)");
        mist.addColorStop(1, "rgba(" + o.mistRGB + "," + ma + ")");
        l.fillStyle = mist; l.fillRect(0, base - amp, W + P * 2, H);
        l.restore();

        // crisp neon rim along each ridge
        var sx = W * (mob ? o.sunXMob : o.sunX) + P;
        var rim = l.createLinearGradient(sx - W * .65, 0, sx + W * .65, 0);
        var ra = o.rim * Math.pow(1 - i / N, 1.15);
        rim.addColorStop(0, "rgba(143,107,255,0)");
        rim.addColorStop(.32, "rgba(143,107,255," + (ra * .75) + ")");
        rim.addColorStop(.52, "rgba(56,242,255," + ra + ")");
        rim.addColorStop(.72, "rgba(255,126,88," + (ra * .6) + ")");
        rim.addColorStop(1, "rgba(56,242,255,0)");
        l.strokeStyle = rim; l.lineWidth = i === 0 ? 1.8 : 1.25;
        l.beginPath();
        pts.forEach(function (pt, idx) { if (idx) l.lineTo(pt[0], pt[1]); else l.moveTo(pt[0], pt[1]); });
        l.stroke();

        layers.push({ c: lc, i: i, depth: (i + 1) / N });
      }

      stars = [];
      for (k = 0; k < (mob ? 70 : 150); k++) stars.push([rnd() * W, rnd() * H * horizon * .9, rnd() * 1.3 + .25, rnd() * 6.28, rnd() > .8]);
      motes = [];
      for (k = 0; k < (mob ? 18 : 34); k++) motes.push([rnd(), rnd(), rnd() * 1.5 + .5, rnd() * 6.28, rnd() * .5 + .3, rnd() > .45]);
    }

    var mx = 0, tmx = 0;
    if (o.pointer) win.addEventListener("pointermove", function (e) { tmx = e.clientX / win.innerWidth - .5; }, { passive: true });

    function draw(t) {
      if (!layers.length) return;
      mx = lerp(mx, tmx, .05);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(sky, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      var horizon = mob ? o.horizonMob : o.horizon;

      // crisp starfield
      stars.forEach(function (st) {
        var tw = .25 + .65 * (.5 + .5 * Math.sin(t * 1.4 + st[3]));
        var fade = clamp(1 - st[1] / (H * horizon * 1.05), 0, 1);
        ctx.fillStyle = st[4] ? "rgba(110,245,255," + (tw * fade) + ")" : "rgba(228,238,255," + (tw * fade) + ")";
        ctx.fillRect(st[0], st[1], st[2], st[2]);
      });

      // futuristic celestial beacon + orbital arc rings
      var sunX = W * (mob ? o.sunXMob : o.sunX) - mx * 18, sunY = H * (mob ? o.sunYMob : o.sunY);
      var R = Math.min(W, H) * (mob ? .12 : .105);
      ctx.globalCompositeOperation = "lighter";
      var glow = ctx.createRadialGradient(sunX, sunY, R * .2, sunX, sunY, R * 5.2);
      glow.addColorStop(0, "rgba(56,242,255,.32)");
      glow.addColorStop(.32, "rgba(143,107,255,.18)");
      glow.addColorStop(.62, "rgba(255,110,74,.08)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";

      // orbital halo rings
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.strokeStyle = "rgba(56,242,255,.26)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.45, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(t * .06);
      ctx.setLineDash([6, 12]);
      ctx.strokeStyle = "rgba(165,140,255,.32)";
      ctx.beginPath(); ctx.arc(0, 0, R * 1.95, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // glowing horizon disc
      var sd = ctx.createLinearGradient(0, sunY - R, 0, sunY + R);
      sd.addColorStop(0, "#e6feff"); sd.addColorStop(.45, "#4deeff"); sd.addColorStop(1, "rgba(130,90,255,.25)");
      ctx.fillStyle = sd; ctx.beginPath(); ctx.arc(sunX, sunY, R * .88, 0, Math.PI * 2); ctx.fill();

      // thin horizontal laser horizon line
      var hz = H * horizon;
      var hl = ctx.createLinearGradient(0, hz, W, hz);
      hl.addColorStop(0, "rgba(56,242,255,0)");
      hl.addColorStop(.5, "rgba(56,242,255,.28)");
      hl.addColorStop(1, "rgba(255,110,74,0)");
      ctx.fillStyle = hl; ctx.fillRect(0, hz, W, 1);

      // parallax hill layers + drifting perspective floor grid on the nearest plane
      var sc = o.scroll ? Math.min(win.scrollY, H) : 0;
      layers.forEach(function (L) {
        var dx = -P - mx * 52 * L.depth + Math.sin(t * .06 + L.i) * 5 * L.depth;
        var dy = sc * (1 - L.depth) * .28;
        ctx.drawImage(L.c, 0, 0, L.c.width, L.c.height, dx, dy, L.c.width / dpr, L.c.height / dpr);

        if (L.i === 3) {
          ctx.globalCompositeOperation = "lighter";
          motes.forEach(function (m) {
            var y = H * (1 - ((m[1] + t * .018 * m[4]) % 1) * .42), x = m[0] * W + Math.sin(t * .5 + m[3]) * 16;
            var a = (.25 + .75 * (.5 + .5 * Math.sin(t * 2.2 + m[3]))) * .55;
            var gg = ctx.createRadialGradient(x, y, 0, x, y, m[2] * 5);
            gg.addColorStop(0, m[5] ? "rgba(56,242,255," + a + ")" : "rgba(255,160,110," + a + ")");
            gg.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = gg; ctx.fillRect(x - m[2] * 5, y - m[2] * 5, m[2] * 10, m[2] * 10);
          });
          ctx.globalCompositeOperation = "source-over";
        }
      });

      // futuristic perspective grid sweeping across the foreground bottom
      var gy0 = H * (mob ? .82 : .78);
      var gp = (t * .38) % 1;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, gy0, W, H - gy0); ctx.clip();
      ctx.strokeStyle = "rgba(56,242,255,.16)"; ctx.lineWidth = 1;
      var vpX = W * .5 - mx * 40;
      for (var v = -12; v <= 12; v++) {
        ctx.beginPath();
        ctx.moveTo(vpX + v * (W * .045), gy0);
        ctx.lineTo(vpX + v * (W * .24), H + 10);
        ctx.stroke();
      }
      for (var hIdx = 0; hIdx < 9; hIdx++) {
        var frac = (hIdx + gp) / 9;
        var y = gy0 + Math.pow(frac, 2.2) * (H - gy0);
        ctx.strokeStyle = "rgba(56,242,255," + (0.04 + frac * 0.24) + ")";
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      ctx.restore();
    }

    var rt, lastT = 0;
    build();
    // Guard against mobile URL-bar height-only resize clearing the canvas mid-scroll
    win.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        var r = c.getBoundingClientRect(), nw = Math.round(r.width), nh = Math.round(r.height);
        if (Math.abs(nw - W) > 4 || Math.abs(nh - H) > 150) { build(); draw(lastT); }
      }, 180);
    });
    onScreenLoop(c, function (t) { lastT = t; draw(t); });
  }

  var SKY_CYBER = [[0, "#02040a"], [.26, "#060c1f"], [.44, "#0e1940"], [.56, "#181d52"], [.64, "#0c2240"], [1, "#04060e"]];
  var OBSIDIAN_HILLS = [
    ["#1a2f5c", "#0c1632"],
    ["#132248", "#0a1129"],
    ["#10193a", "#070c20"],
    ["#0c122c", "#050816"],
    ["#080c1f", "#03050e"],
    ["#050713", "#020309"]
  ];
  if ($("scene")) {
    CyberLandscape($("scene"), {
      seed: 17, sky: SKY_CYBER, colors: OBSIDIAN_HILLS,
      horizon: .52, horizonMob: .4, step: .064, amp0: .058, ampStep: .026, wl: .4,
      sunX: .74, sunY: .44, sunXMob: .66, sunYMob: .32,
      mist: .26, mistRGB: "56,195,255", rim: .88, pointer: true, scroll: true
    });
  }
  if ($("scene2")) {
    CyberLandscape($("scene2"), {
      seed: 31,
      sky: [[0, "rgba(4,6,14,0)"], [.3, "#091330"], [.58, "#171c50"], [.78, "#0d2948"], [1, "#04060e"]],
      colors: OBSIDIAN_HILLS,
      horizon: .86, horizonMob: .86, step: .03, amp0: .036, ampStep: .014, wl: .38,
      sunX: .5, sunY: .87, sunXMob: .5, sunYMob: .87,
      mist: .26, mistRGB: "90,190,255", rim: .82, pointer: true, scroll: false
    });
  }

  /* ---------- Hero text scroll fade ---------- */
  (function () {
    var hc = doc.querySelector(".hero__content"); if (!hc || reduce) return;
    var tk = false;
    win.addEventListener("scroll", function () {
      if (tk) return; tk = true;
      requestAnimationFrame(function () {
        var p = clamp(win.scrollY / win.innerHeight, 0, 1);
        hc.style.transform = "translate3d(0," + (-p * 56).toFixed(1) + "px,0)";
        hc.style.opacity = clamp(1 - p * 1.15, 0, 1).toFixed(3);
        tk = false;
      });
    }, { passive: true });
  })();

  /* ---------- Statement: words light up as you scroll ---------- */
  (function () {
    var p = $("statementText"); if (!p || reduce) return;
    var words = p.textContent.trim().split(/\s+/);
    p.textContent = "";
    var spans = words.map(function (w, i) {
      var s = doc.createElement("span"); s.className = "w"; s.textContent = w; p.appendChild(s);
      if (i < words.length - 1) p.appendChild(doc.createTextNode(" "));
      return s;
    });
    var ticking = false;
    function update() {
      ticking = false;
      var r = p.getBoundingClientRect(), vh = win.innerHeight;
      var prog = clamp((vh * .96 - r.top) / (r.height * .85 + vh * .15), 0, 1);
      var n = Math.round(prog * spans.length);
      spans.forEach(function (s, i) { s.classList.toggle("is-lit", i < n); });
    }
    win.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  })();

  /* ---------- Trade Mirror AI: sharp live mirrored chart ---------- */
  (function () {
    var c = $("tmChart"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit2d(c);
    win.addEventListener("resize", function () {
      var r = c.getBoundingClientRect();
      if (Math.abs(Math.round(r.width) - size.w) > 4) size = fit2d(c);
    });
    var data = [], v = 24318.4, open = v, pushed = 0, priceEl = $("tmPrice"), deltaEl = $("tmDelta");
    for (var i = 0; i < 42; i++) { v += rand(-15, 17); data.push(v); }
    var notes = [
      "You tend to exit winning trades early on Fridays.",
      "Your best setups came after waiting 15 minutes. Patience pays you.",
      "Losses grow after three trades in a row. Consider a pause.",
      "Position size crept up this week. Want a gentle reminder?"
    ], ni = 0, note = $("tmInsight");
    if (!reduce && note) setInterval(function () {
      note.classList.add("is-out");
      setTimeout(function () { note.textContent = notes[++ni % notes.length]; note.classList.remove("is-out"); }, 450);
    }, 5000);
    onScreenLoop(c, function (t) {
      var w = size.w, h = size.h;
      if (t - pushed > .7) {
        pushed = t; v += rand(-14, 16); data.push(v); if (data.length > 42) data.shift();
        if (priceEl) priceEl.textContent = v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        var d = (v - open) / open * 100;
        if (deltaEl) { deltaEl.textContent = (d >= 0 ? "+" : "") + d.toFixed(2) + "%"; deltaEl.classList.toggle("is-down", d < 0); }
      }
      ctx.clearRect(0, 0, w, h);
      var mn = Math.min.apply(null, data), mx = Math.max.apply(null, data), mid = h * .62;

      // subtle terminal grid
      ctx.strokeStyle = "rgba(120,175,255,.08)"; ctx.lineWidth = 1;
      for (var gx = 0; gx <= 4; gx++) { var px = gx / 4 * w; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke(); }
      for (var gy = 0; gy <= 3; gy++) { var py = gy / 3 * mid; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke(); }

      function X(k) { return k / (data.length - 1) * (w - 8); }
      function Y(val) { return mid - 10 - (val - mn) / (mx - mn || 1) * (mid - 18); }
      function path(mirror) { ctx.beginPath(); data.forEach(function (val, k) { var y = Y(val); if (mirror) y = 2 * mid - y; if (k) ctx.lineTo(X(k), y); else ctx.moveTo(X(k), y); }); }

      var line = ctx.createLinearGradient(0, 0, w, 0);
      line.addColorStop(0, "#38f2ff"); line.addColorStop(.55, "#9575ff"); line.addColorStop(1, "#ffb85c");
      path(false); ctx.lineTo(X(data.length - 1), mid); ctx.lineTo(0, mid); ctx.closePath();
      var area = ctx.createLinearGradient(0, 0, 0, mid);
      area.addColorStop(0, "rgba(56,242,255,.26)"); area.addColorStop(1, "rgba(149,117,255,0)");
      ctx.fillStyle = area; ctx.fill();
      path(false); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
      ctx.save(); ctx.globalAlpha = .24; path(true); ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();

      var fade = ctx.createLinearGradient(0, mid, 0, h);
      fade.addColorStop(0, "rgba(5,7,17,0)"); fade.addColorStop(1, "rgba(5,7,17,1)");
      ctx.fillStyle = fade; ctx.fillRect(0, mid, w, h - mid);
      ctx.strokeStyle = "rgba(56,242,255,.25)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();

      var lx = X(data.length - 1), ly = Y(data[data.length - 1]), ph = (t * .85) % 1;
      ctx.fillStyle = "#38f2ff"; ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(56,242,255," + (1 - ph) + ")"; ctx.beginPath(); ctx.arc(lx, ly, 4 + ph * 11, 0, 7); ctx.stroke();
    });
  })();

  /* ---------- Kyren: holographic neural core ---------- */
  (function () {
    var c = $("orb"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit2d(c);
    win.addEventListener("resize", function () {
      var r = c.getBoundingClientRect();
      if (Math.abs(Math.round(r.width) - size.w) > 4) size = fit2d(c);
    });
    var lines = [
      "“Summarise today's emails and draft the replies.”",
      "“Open the sales dashboard on my second screen.”",
      "“Remind me to call the school at four.”"
    ], li = 0, said = $("voiceSaid");
    if (!reduce && said) setInterval(function () {
      said.classList.add("is-out");
      setTimeout(function () { said.textContent = lines[++li % lines.length]; said.classList.remove("is-out"); }, 500);
    }, 4600);

    onScreenLoop(c, function (t) {
      var w = size.w, h = size.h, cx = w / 2, cy = h / 2, R = Math.min(w, h) * .28;
      ctx.clearRect(0, 0, w, h);

      var bg = ctx.createRadialGradient(cx, cy, R * .1, cx, cy, R * 1.9);
      bg.addColorStop(0, "rgba(143,107,255,.32)");
      bg.addColorStop(.55, "rgba(56,242,255,.1)");
      bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

      // outer rotating gimbal rings with degree ticks
      ctx.save(); ctx.translate(cx, cy);
      ctx.save(); ctx.rotate(t * .18);
      ctx.strokeStyle = "rgba(56,242,255,.32)"; ctx.lineWidth = 1;
      ctx.setLineDash([12, 10, 2, 10]);
      ctx.beginPath(); ctx.arc(0, 0, R * 1.52, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      for (var tk = 0; tk < 36; tk++) {
        var ang = tk / 36 * Math.PI * 2, len = tk % 3 === 0 ? 7 : 3;
        ctx.strokeStyle = tk % 3 === 0 ? "rgba(56,242,255,.55)" : "rgba(143,107,255,.3)";
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (R * 1.36), Math.sin(ang) * (R * 1.36));
        ctx.lineTo(Math.cos(ang) * (R * 1.36 + len), Math.sin(ang) * (R * 1.36 + len));
        ctx.stroke();
      }
      ctx.restore();

      ctx.save(); ctx.rotate(-t * .26);
      ctx.strokeStyle = "rgba(159,125,255,.45)"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.24, 0, Math.PI * .7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 1.24, Math.PI, Math.PI * 1.7); ctx.stroke();
      ctx.restore();
      ctx.restore();

      // harmonic neural shells
      var talk = .5 + .5 * Math.sin(t * 1.6);
      var cols = ["56,242,255", "159,125,255", "92,184,255", "255,110,160"];
      ctx.globalCompositeOperation = "lighter";
      for (var k = 0; k < 4; k++) {
        ctx.beginPath();
        for (var a = 0; a <= 72; a++) {
          var an = a / 72 * Math.PI * 2;
          var wob = Math.sin(an * 3 + t * (1.2 + k * .32) + k) * .065 + Math.sin(an * 6 - t * 2 + k * 1.8) * .045 * talk;
          var r = R * (1 + wob + k * .025);
          var x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r;
          if (a) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = "rgba(" + cols[k] + ",.62)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // pulsing core
      var core = ctx.createRadialGradient(cx - R * .18, cy - R * .2, 0, cx, cy, R * .88);
      core.addColorStop(0, "rgba(235,254,255,.72)");
      core.addColorStop(.36, "rgba(56,242,255,.28)");
      core.addColorStop(.72, "rgba(143,107,255,.14)");
      core.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R * .88, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    });
  })();

  /* ---------- Hushmoor: atmospheric foggy autumn village scene ---------- */
  (function () {
    var c = $("hmScene"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit2d(c);
    var rnd = seeded(91), embers = [];
    for (var i = 0; i < 36; i++) embers.push([rnd(), rnd(), rnd() * 1.8 + .5, rnd() * 6.28, rnd() * .4 + .2]);
    win.addEventListener("resize", function () {
      var r = c.getBoundingClientRect();
      if (Math.abs(Math.round(r.width) - size.w) > 4) size = fit2d(c);
    });

    function drawPine(x, baseY, h) {
      ctx.beginPath();
      ctx.moveTo(x, baseY - h);
      ctx.lineTo(x - h * .28, baseY);
      ctx.lineTo(x + h * .28, baseY);
      ctx.closePath();
      ctx.fill();
    }

    onScreenLoop(c, function (t) {
      var w = size.w, h = size.h;
      ctx.clearRect(0, 0, w, h);

      // dusk-amber foggy sky
      var sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0b0b18");
      sky.addColorStop(.32, "#24172b");
      sky.addColorStop(.62, "#592b32");
      sky.addColorStop(.82, "#2a1622");
      sky.addColorStop(1, "#09070d");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

      // pale autumn moon through haze
      var mx = w * .72, my = h * .26, mr = Math.min(w, h) * .085;
      var mh = ctx.createRadialGradient(mx, my, mr * .3, mx, my, mr * 4.5);
      mh.addColorStop(0, "rgba(255,212,175,.52)");
      mh.addColorStop(.38, "rgba(255,118,82,.16)");
      mh.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = mh; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ffe8d0"; ctx.beginPath(); ctx.arc(mx, my, mr * .65, 0, Math.PI * 2); ctx.fill();

      // far ridge
      ctx.fillStyle = "#221423";
      ctx.beginPath(); ctx.moveTo(0, h);
      for (var x = 0; x <= w; x += 8) {
        var y = h * .56 + Math.sin(x * .009 + 1.2) * h * .07 + Math.sin(x * .023) * h * .025;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

      // manor silhouette on hill crest with warm glowing windows
      var hx = w * .34, hy = h * .54;
      ctx.fillStyle = "#140c16";
      ctx.fillRect(hx - 48, hy - 34, 96, 56);
      ctx.fillRect(hx - 22, hy - 56, 44, 28);
      // pitched roofs & chimney
      ctx.beginPath(); ctx.moveTo(hx - 56, hy - 34); ctx.lineTo(hx - 26, hy - 56); ctx.lineTo(hx + 26, hy - 56); ctx.lineTo(hx + 56, hy - 34); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx - 28, hy - 56); ctx.lineTo(hx, hy - 78); ctx.lineTo(hx + 28, hy - 56); ctx.closePath(); ctx.fill();
      ctx.fillRect(hx + 28, hy - 70, 9, 24);
      // flickering warm manor windows
      var flick = .72 + .28 * Math.sin(t * 2.1);
      ctx.fillStyle = "rgba(255,180,96," + flick + ")";
      ctx.shadowColor = "rgba(255,140,70,.85)"; ctx.shadowBlur = 12;
      [[-34, -22], [-18, -22], [14, -22], [30, -22], [-6, -46], [8, -46]].forEach(function (winPos) {
        ctx.fillRect(hx + winPos[0], hy + winPos[1], 7, 10);
      });
      ctx.shadowBlur = 0;

      // drifting valley fog ribbon behind trees
      for (var f = 0; f < 3; f++) {
        var fx = ((t * (10 + f * 5) + f * w * .45) % (w * 1.6)) - w * .3;
        var fg = ctx.createRadialGradient(fx, h * (.66 + f * .04), 0, fx, h * (.66 + f * .04), w * .42);
        fg.addColorStop(0, "rgba(255,190,165,.12)");
        fg.addColorStop(1, "rgba(255,190,165,0)");
        ctx.save(); ctx.translate(fx, h * (.66 + f * .04)); ctx.scale(1, .26); ctx.translate(-fx, -h * (.66 + f * .04));
        ctx.fillStyle = fg; ctx.fillRect(fx - w * .42, h * .2, w * .84, h * .9);
        ctx.restore();
      }

      // near hollow hill + pine silhouettes
      ctx.fillStyle = "#0e0810";
      ctx.beginPath(); ctx.moveTo(0, h);
      for (x = 0; x <= w; x += 6) {
        var ny = h * .69 + Math.sin(x * .011 - .8) * h * .055;
        ctx.lineTo(x, ny);
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      for (var p = 0; p < 18; p++) {
        var tx = (p / 17) * w;
        if (tx > w * .22 && tx < w * .47) continue;
        var ty = h * .71 + Math.sin(tx * .011 - .8) * h * .055;
        var th = 28 + (p * 19 % 34);
        drawPine(tx, ty + 6, th);
      }

      // floating autumn embers / fireflies
      ctx.globalCompositeOperation = "lighter";
      embers.forEach(function (em) {
        var ex = em[0] * w + Math.sin(t * .6 + em[3]) * 18;
        var ey = h * (1 - ((em[1] + t * .045 * em[4]) % 1));
        var ea = (.25 + .75 * (.5 + .5 * Math.sin(t * 2.4 + em[3]))) * .7;
        var eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, em[2] * 4.5);
        eg.addColorStop(0, "rgba(255,165,98," + ea + ")");
        eg.addColorStop(1, "rgba(255,90,60,0)");
        ctx.fillStyle = eg; ctx.fillRect(ex - em[2] * 4.5, ey - em[2] * 4.5, em[2] * 9, em[2] * 9);
      });
      ctx.globalCompositeOperation = "source-over";
    });
  })();

  /* ---------- OneCampus: assistant types its answer when seen ---------- */
  (function () {
    var a = $("ocAnswer"); if (!a || reduce || !("IntersectionObserver" in win)) return;
    var full = a.textContent; a.textContent = "";
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io.disconnect();
      var n = 0; (function step() { a.textContent = full.slice(0, ++n); if (n < full.length) setTimeout(step, 24); })();
    }, { threshold: .6 });
    io.observe(a);
  })();

  /* ---------- Pricing strips: a link to a strip, or to a product that names one, opens it ---------- */
  (function () {
    function openFor(hash) {
      var t = hash && hash.length > 1 && $(hash.slice(1)); if (!t) return;
      var d = t.matches("details.pricing") ? t : $(t.getAttribute("data-opens"));
      if (d) d.open = true;
    }
    doc.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) openFor(a.getAttribute("href"));
    });
    win.addEventListener("hashchange", function () { openFor(location.hash); });
    openFor(location.hash);
  })();

  /* ---------- Reveal on scroll ---------- */
  if (!reduce && "IntersectionObserver" in win) {
    var vh = win.innerHeight;
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); e.target.classList.remove("is-pending"); ro.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: .05 });
    doc.querySelectorAll(".reveal").forEach(function (el) { if (el.getBoundingClientRect().top > vh) { el.classList.add("is-pending"); ro.observe(el); } });
  }
})();
