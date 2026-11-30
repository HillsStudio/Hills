/* Hills Studio — homepage. The site reads fully without JS; this adds the rendered landscape and motion. */
(function () {
  "use strict";
  var doc = document, win = window;
  var reduce = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DPR = Math.min(win.devicePixelRatio || 1, 2);
  function $(id) { return doc.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Run draw(t) every frame while el is on screen and the tab is visible.
  function onScreenLoop(el, draw) {
    if (reduce || !("IntersectionObserver" in win)) { draw(8); return; }
    var vis = false, raf = 0, t0 = performance.now();
    function frame(now) { draw((now - t0) / 1000); raf = requestAnimationFrame(frame); }
    function sync() { cancelAnimationFrame(raf); if (vis && !doc.hidden) raf = requestAnimationFrame(frame); }
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; sync(); }, { rootMargin: "60px" }).observe(el);
    doc.addEventListener("visibilitychange", sync);
  }
  function fit2d(c) {
    var r = c.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    c.width = Math.round(w * DPR); c.height = Math.round(h * DPR);
    c.getContext("2d").setTransform(DPR, 0, 0, DPR, 0, 0);
    return { w: w, h: h };
  }

  /* ---------- Nav ---------- */
  var nav = $("nav"), toggle = $("navToggle");
  function onScroll() { nav.classList.toggle("is-scrolled", win.scrollY > 20); }
  win.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  toggle.addEventListener("click", function () {
    var open = !nav.classList.contains("is-open");
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open); toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    toggle.innerHTML = '<svg><use href="#i-' + (open ? "close" : "menu") + '"/></svg>';
  });
  $("navLinks").addEventListener("click", function (e) {
    if (e.target.closest("a") && nav.classList.contains("is-open")) toggle.click();
  });

  /* ---------- Painted hills: layered landscape, drawn crisp at device resolution ---------- */
  function seeded(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function noise1(x, r) { // smooth value noise on a table
    var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    return lerp(r[i & 255], r[(i + 1) & 255], u);
  }
  function hex(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mixHex(a, b, t) { a = hex(a); b = hex(b); return "rgb(" + Math.round(lerp(a[0], b[0], t)) + "," + Math.round(lerp(a[1], b[1], t)) + "," + Math.round(lerp(a[2], b[2], t)) + ")"; }

  function Landscape(c, o) {
    var ctx = c.getContext("2d"), W, H, dpr, sky, layers = [], stars = [], motes = [], P = 70, mob;
    var rnd = seeded(o.seed || 7), table = []; for (var k = 0; k < 256; k++) table.push(rnd());
    function ridgeY(x, i, base, amp, wl) {
      var v = 0, a = 1, f = 1, s = 0, off = i * 37.7 + (o.seed || 0);
      for (var oc = 0; oc < 5; oc++) { v += a * noise1(x / wl * f + off * f, table); s += a; a *= .48; f *= 2.1; }
      v /= s;
      return base - amp * Math.pow(v, 1.35) * 1.9;
    }
    function build() {
      var r = c.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      dpr = Math.min(win.devicePixelRatio || 1, 2); mob = W < 700;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      // sky
      sky = doc.createElement("canvas"); sky.width = c.width; sky.height = c.height;
      var s = sky.getContext("2d"); s.scale(dpr, dpr);
      var g = s.createLinearGradient(0, 0, 0, H);
      o.sky.forEach(function (st) { g.addColorStop(st[0], st[1]); });
      s.fillStyle = g; s.fillRect(0, 0, W, H);
      // layers, far to near
      layers = [];
      var N = o.colors.length, horizon = (mob ? o.horizonMob : o.horizon);
      for (var i = 0; i < N; i++) {
        var lc = doc.createElement("canvas"); lc.width = Math.round((W + P * 2) * dpr); lc.height = c.height;
        var l = lc.getContext("2d"); l.scale(dpr, dpr);
        var base = H * (horizon + i * (mob ? o.step * 1.25 : o.step)), amp = H * (o.amp0 + i * o.ampStep) * (mob ? 1.15 : 1), wl = Math.max(W, 700) * (o.wl - i * .025);
        var pts = [], top = H;
        for (var x = 0; x <= W + P * 2; x += 3) { var y = ridgeY(x, i, base, amp, wl); pts.push([x, y]); if (y < top) top = y; }
        l.beginPath(); l.moveTo(0, H);
        pts.forEach(function (pt) { l.lineTo(pt[0], pt[1]); });
        l.lineTo(W + P * 2, H); l.closePath();
        var fg = l.createLinearGradient(0, top, 0, H);
        fg.addColorStop(0, o.colors[i][0]); fg.addColorStop(.55, o.colors[i][1]); fg.addColorStop(1, o.colors[i][1]);
        l.fillStyle = fg; l.fill();
        // valley mist inside the layer
        l.save(); l.globalCompositeOperation = "source-atop";
        var mist = l.createLinearGradient(0, base - amp * .3, 0, base + H * .14);
        var ma = o.mist * (1 - i / N);
        mist.addColorStop(0, "rgba(" + o.mistRGB + ",0)"); mist.addColorStop(1, "rgba(" + o.mistRGB + "," + ma + ")");
        l.fillStyle = mist; l.fillRect(0, base - amp, W + P * 2, H);
        l.restore();
        // pines along the nearest ridges
        if (i >= N - 2) {
          l.fillStyle = o.colors[i][0];
          for (var tx = rnd() * 30; tx < W + P * 2; tx += 8 + rnd() * 34) {
            var ty = ridgeY(tx, i, base, amp, wl) + 2, th = (i === N - 1 ? 14 : 8) + rnd() * (i === N - 1 ? 22 : 12), tw = th * .32;
            if (rnd() < .35) continue;
            l.beginPath(); l.moveTo(tx, ty - th); l.lineTo(tx - tw, ty + 1); l.lineTo(tx + tw, ty + 1); l.closePath(); l.fill();
          }
        }
        // rim light where the sun catches the ridge
        var sx = W * (mob ? o.sunXMob : o.sunX) + P;
        var rim = l.createLinearGradient(sx - W * .6, 0, sx + W * .6, 0);
        var ra = o.rim * Math.pow(1 - i / N, 1.4);
        rim.addColorStop(0, "rgba(255,200,170,0)"); rim.addColorStop(.5, "rgba(255,214,180," + ra + ")"); rim.addColorStop(1, "rgba(255,200,170,0)");
        l.strokeStyle = rim; l.lineWidth = 1.3; l.beginPath();
        pts.forEach(function (pt, k) { if (k) l.lineTo(pt[0], pt[1]); else l.moveTo(pt[0], pt[1]); });
        l.stroke();
        layers.push({ c: lc, i: i, depth: (i + 1) / N });
      }
      stars = []; for (k = 0; k < (mob ? 60 : 120); k++) stars.push([rnd() * W, rnd() * H * horizon * .8, rnd() * 1.1 + .3, rnd() * 6.28]);
      motes = []; for (k = 0; k < (mob ? 14 : 26); k++) motes.push([rnd(), rnd(), rnd() * 1.4 + .5, rnd() * 6.28, rnd() * .5 + .3]);
    }
    var mx = 0, tmx = 0;
    if (o.pointer) win.addEventListener("pointermove", function (e) { tmx = e.clientX / win.innerWidth - .5; }, { passive: true });
    function draw(t) {
      if (!layers.length) return;
      mx = lerp(mx, tmx, .04);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(sky, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var horizon = mob ? o.horizonMob : o.horizon;
      // stars
      stars.forEach(function (st) {
        var a = .25 + .55 * (.5 + .5 * Math.sin(t * 1.3 + st[3]));
        ctx.fillStyle = "rgba(255,240,235," + a * (1 - st[1] / (H * horizon)) + ")";
        ctx.fillRect(st[0], st[1], st[2], st[2]);
      });
      // sun with breathing glow
      var sunX = W * (mob ? o.sunXMob : o.sunX) - mx * 14, sunY = H * (mob ? o.sunYMob : o.sunY), R = Math.min(W, H) * (mob ? .1 : .075);
      var br = 1 + Math.sin(t * .6) * .05;
      ctx.globalCompositeOperation = "lighter";
      var gl = ctx.createRadialGradient(sunX, sunY, R * .5, sunX, sunY, R * 7 * br);
      gl.addColorStop(0, "rgba(255,190,150,.55)"); gl.addColorStop(.25, "rgba(255,130,130,.22)"); gl.addColorStop(1, "rgba(160,80,160,0)");
      ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
      var sd = ctx.createLinearGradient(0, sunY - R, 0, sunY + R);
      sd.addColorStop(0, "#fff4dc"); sd.addColorStop(.6, "#ffcf9e"); sd.addColorStop(1, "#ff9c86");
      ctx.fillStyle = sd; ctx.beginPath(); ctx.arc(sunX, sunY, R, 0, 7); ctx.fill();
      // layers with parallax
      var sc = o.scroll ? Math.min(win.scrollY, H) : 0;
      layers.forEach(function (L) {
        var dx = -P - mx * 46 * L.depth + Math.sin(t * .05 + L.i) * 6 * L.depth;
        var dy = sc * (1 - L.depth) * .32;
        ctx.drawImage(L.c, 0, 0, L.c.width, L.c.height, dx, dy, L.c.width / dpr, L.c.height / dpr);
        if (L.i === 1 || L.i === 3) { // drifting mist between layers
          var base = H * (horizon + L.i * (mob ? o.step * 1.25 : o.step)) + dy;
          for (var m = 0; m < 3; m++) {
            var fx = ((t * (6 + m * 3) + m * W * .4) % (W * 1.6)) - W * .3, rw = W * (.35 + m * .1), rh = H * .05;
            var fgd = ctx.createRadialGradient(fx, base, 0, fx, base, rw);
            fgd.addColorStop(0, "rgba(" + o.mistRGB + "," + (.13 - L.i * .02) + ")"); fgd.addColorStop(1, "rgba(" + o.mistRGB + ",0)");
            ctx.save(); ctx.translate(fx, base); ctx.scale(1, rh / rw); ctx.translate(-fx, -base);
            ctx.fillStyle = fgd; ctx.fillRect(fx - rw, base - rw, rw * 2, rw * 2); ctx.restore();
          }
        }
        if (L.i === 3) { // fireflies of light rising from the valley
          ctx.globalCompositeOperation = "lighter";
          motes.forEach(function (m) {
            var y = H * (1 - ((m[1] + t * .012 * m[4]) % 1) * .3), x = m[0] * W + Math.sin(t * .4 + m[3]) * 14;
            var a = (.3 + .7 * (.5 + .5 * Math.sin(t * 2 + m[3]))) * .45;
            var gg = ctx.createRadialGradient(x, y, 0, x, y, m[2] * 5);
            gg.addColorStop(0, "rgba(255,214,170," + a + ")"); gg.addColorStop(1, "rgba(255,150,150,0)");
            ctx.fillStyle = gg; ctx.fillRect(x - m[2] * 5, y - m[2] * 5, m[2] * 10, m[2] * 10);
          });
          ctx.globalCompositeOperation = "source-over";
        }
      });
    }
    var rt; build();
    win.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { var w0 = W; build(); if (w0 !== W || true) draw(lastT); }, 150); });
    var lastT = 0;
    onScreenLoop(c, function (t) { lastT = t; draw(t); });
  }

  var SKY_DUSK = [[0, "#0b0a24"], [.22, "#1d1648"], [.38, "#432266"], [.48, "#8c3878"], [.55, "#d4607e"], [.6, "#ff9a7e"], [.64, "#ffc59c"], [1, "#ffc59c"]];
  var HILLS = [["#e48a99", "#c86f8d"], ["#b85983", "#934579"], ["#8a3e78", "#66306c"], ["#5d2b69", "#40205a"], ["#37194f", "#241341"], ["#1c0f35", "#100a26"]];
  if ($("scene")) Landscape($("scene"), { seed: 11, sky: SKY_DUSK, colors: HILLS, horizon: .5, horizonMob: .36, step: .07, amp0: .06, ampStep: .028, wl: .42,
    sunX: .8, sunY: .43, sunXMob: .72, sunYMob: .3, mist: .45, mistRGB: "255,170,170", rim: .55, pointer: true, scroll: true });
  if ($("scene2")) Landscape($("scene2"), { seed: 29,
    sky: [[0, "rgba(11,10,31,0)"], [.25, "#1d1648"], [.45, "#4a2470"], [.6, "#a5447c"], [.7, "#f0807c"], [.76, "#ffc79c"], [1, "#ffc79c"]],
    colors: HILLS, horizon: .8, horizonMob: .8, step: .04, amp0: .045, ampStep: .018, wl: .4,
    sunX: .5, sunY: .81, sunXMob: .5, sunYMob: .81, mist: .45, mistRGB: "255,170,170", rim: .6, pointer: true, scroll: false });

  /* ---------- Hero text eases away as you scroll ---------- */
  (function () {
    var hc = doc.querySelector(".hero__content"); if (!hc || reduce) return;
    var tk = false;
    win.addEventListener("scroll", function () {
      if (tk) return; tk = true;
      requestAnimationFrame(function () {
        var p = clamp(win.scrollY / win.innerHeight, 0, 1);
        hc.style.transform = "translateY(" + (-p * 70) + "px)"; hc.style.opacity = String(1 - p * 1.1);
        tk = false;
      });
    }, { passive: true });
  })();

  /* ---------- Living atmosphere: colours follow the section in view ---------- */
  (function () {
    if (!("IntersectionObserver" in win)) return;
    var moods = { dusk: ["#6d3df0", "#ff5f97", "#ff9e6b"], night: ["#4b3bd6", "#9b4dff", "#ff6f9f"], amber: ["#ff7a4d", "#ff4f8b", "#7b4dff"],
      teal: ["#16b8a5", "#2f6bff", "#6a4dff"], violet: ["#7b4dff", "#c34dff", "#2f6bff"], mix: ["#2fc7b4", "#ff5f97", "#7b4dff"],
      rose: ["#ff4f8b", "#7b4dff", "#ffa06b"], blue: ["#2f5bff", "#9b4dff", "#2fc7b4"] };
    var root = doc.documentElement;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var m = moods[e.target.getAttribute("data-atmos")]; if (!m) return;
        root.style.setProperty("--c1", m[0]); root.style.setProperty("--c2", m[1]); root.style.setProperty("--c3", m[2]);
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    doc.querySelectorAll("[data-atmos]").forEach(function (el) { io.observe(el); });
  })();

  /* ---------- Statement: words light up as you read ---------- */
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
      var prog = clamp((vh * .85 - r.top) / (r.height + vh * .35), 0, 1);
      var n = Math.round(prog * spans.length);
      spans.forEach(function (s, i) { s.classList.toggle("is-lit", i < n); });
    }
    win.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  })();

  /* ---------- Trade Mirror AI: live chart and its reflection ---------- */
  (function () {
    var c = $("tmChart"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit2d(c);
    win.addEventListener("resize", function () { size = fit2d(c); });
    var data = [], v = 24318.4, open = v, pushed = 0, priceEl = $("tmPrice"), deltaEl = $("tmDelta");
    for (var i = 0; i < 42; i++) { v += rand(-15, 17); data.push(v); }
    var notes = ["You tend to exit winning trades early on Fridays.", "Your best setups came after waiting 15 minutes. Patience pays you.",
      "Losses grow after three trades in a row. Consider a pause.", "Position size crept up this week. Want a gentle reminder?"], ni = 0, note = $("tmInsight");
    if (!reduce) setInterval(function () {
      note.classList.add("is-out");
      setTimeout(function () { note.textContent = notes[++ni % notes.length]; note.classList.remove("is-out"); }, 500);
    }, 5000);
    onScreenLoop(c, function (t) {
      var w = size.w, h = size.h;
      if (t - pushed > .7) {
        pushed = t; v += rand(-14, 16); data.push(v); if (data.length > 42) data.shift();
        priceEl.textContent = v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        var d = (v - open) / open * 100; deltaEl.textContent = (d >= 0 ? "+" : "") + d.toFixed(2) + "%"; deltaEl.classList.toggle("is-down", d < 0);
      }
      ctx.clearRect(0, 0, w, h);
      var mn = Math.min.apply(null, data), mx = Math.max.apply(null, data), mid = h * .62;
      function X(k) { return k / (data.length - 1) * (w - 8); }
      function Y(val) { return mid - 10 - (val - mn) / (mx - mn || 1) * (mid - 18); }
      function path(mirror) { ctx.beginPath(); data.forEach(function (d, k) { var y = Y(d); if (mirror) y = 2 * mid - y; if (k) ctx.lineTo(X(k), y); else ctx.moveTo(X(k), y); }); }
      var line = ctx.createLinearGradient(0, 0, w, 0); line.addColorStop(0, "#9a8cff"); line.addColorStop(.55, "#ff8a8a"); line.addColorStop(1, "#ffcf96");
      path(false); ctx.lineTo(X(data.length - 1), mid); ctx.lineTo(0, mid); ctx.closePath();
      var area = ctx.createLinearGradient(0, 0, 0, mid); area.addColorStop(0, "rgba(255,138,138,.25)"); area.addColorStop(1, "rgba(154,140,255,0)");
      ctx.fillStyle = area; ctx.fill();
      path(false); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
      ctx.save(); ctx.globalAlpha = .2; path(true); ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      var fade = ctx.createLinearGradient(0, mid, 0, h); fade.addColorStop(0, "rgba(8,8,13,0)"); fade.addColorStop(1, "rgba(8,8,13,1)");
      ctx.fillStyle = fade; ctx.fillRect(0, mid, w, h - mid);
      ctx.strokeStyle = "rgba(255,255,255,.1)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();
      var lx = X(data.length - 1), ly = Y(data[data.length - 1]), ph = (t * .8) % 1;
      ctx.fillStyle = "#ffcf96"; ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,207,150," + (1 - ph) + ")"; ctx.beginPath(); ctx.arc(lx, ly, 4 + ph * 9, 0, 7); ctx.stroke();
    });
  })();

  /* ---------- Ambient AI: a listening orb ---------- */
  (function () {
    var c = $("orb"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit2d(c);
    win.addEventListener("resize", function () { size = fit2d(c); });
    var lines = ["“Summarise today's emails and draft the replies.”", "“Open the sales dashboard on my second screen.”", "“Remind me to call the school at four.”"], li = 0, said = $("voiceSaid");
    if (!reduce) setInterval(function () {
      said.classList.add("is-out");
      setTimeout(function () { said.textContent = lines[++li % lines.length]; said.classList.remove("is-out"); }, 600);
    }, 4600);
    onScreenLoop(c, function (t) {
      var w = size.w, h = size.h, cx = w / 2, cy = h / 2, R = Math.min(w, h) * .3;
      ctx.clearRect(0, 0, w, h);
      var g = ctx.createRadialGradient(cx, cy, R * .2, cx, cy, R * 1.7);
      g.addColorStop(0, "rgba(154,140,255,.35)"); g.addColorStop(1, "rgba(154,140,255,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      var talk = .5 + .5 * Math.sin(t * 1.3);
      ctx.globalCompositeOperation = "lighter";
      for (var k = 0; k < 4; k++) {
        ctx.beginPath();
        for (var a = 0; a <= 64; a++) {
          var an = a / 64 * Math.PI * 2;
          var wob = Math.sin(an * 3 + t * (1.1 + k * .3) + k) * .06 + Math.sin(an * 5 - t * 1.7 + k * 2) * .04 * talk;
          var r = R * (1 + wob + k * .015);
          var x = cx + Math.cos(an) * r, y = cy + Math.sin(an) * r;
          if (a) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
        var cols = ["255,207,150", "255,138,138", "154,140,255", "120,200,255"];
        ctx.strokeStyle = "rgba(" + cols[k] + ",.55)"; ctx.lineWidth = 1.4; ctx.stroke();
      }
      var core = ctx.createRadialGradient(cx - R * .25, cy - R * .3, 0, cx, cy, R);
      core.addColorStop(0, "rgba(255,240,230,.5)"); core.addColorStop(.5, "rgba(255,138,160,.12)"); core.addColorStop(1, "rgba(154,140,255,0)");
      ctx.fillStyle = core; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    });
  })();

  /* ---------- OneCampus: assistant types its answer when seen ---------- */
  (function () {
    var a = $("ocAnswer"); if (!a || reduce || !("IntersectionObserver" in win)) return;
    var full = a.textContent; a.textContent = "";
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; io.disconnect();
      var n = 0; (function step() { a.textContent = full.slice(0, ++n); if (n < full.length) setTimeout(step, 26); })();
    }, { threshold: .6 });
    io.observe(a);
  })();

  /* ---------- Reveal on scroll ---------- */
  if (!reduce && "IntersectionObserver" in win) {
    var vh = win.innerHeight;
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); e.target.classList.remove("is-pending"); ro.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -10% 0px", threshold: .06 });
    doc.querySelectorAll(".reveal").forEach(function (el) { if (el.getBoundingClientRect().top > vh) { el.classList.add("is-pending"); ro.observe(el); } });
  }
})();
