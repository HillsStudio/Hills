/* Hills Studio — cinematic layer. Everything is drawn live on <canvas>; the page works fully without it. */
(function () {
  "use strict";
  var doc = document, win = window;
  var reduce = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var DPR = Math.min(win.devicePixelRatio || 1, 2);

  function $(id) { return doc.getElementById(id); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Size a canvas to its CSS box. Returns {w, h} in CSS pixels.
  function fit(c) {
    var r = c.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (c.width !== Math.round(w * DPR) || c.height !== Math.round(h * DPR)) { c.width = Math.round(w * DPR); c.height = Math.round(h * DPR); }
    c.getContext("2d").setTransform(DPR, 0, 0, DPR, 0, 0);
    return { w: w, h: h };
  }

  // Run draw(t) every frame, but only while the element is on screen and the tab is visible.
  function loop(el, draw) {
    if (reduce || !("IntersectionObserver" in win)) { draw(6); return; }
    var visible = false, raf = 0, t0 = performance.now();
    function frame(now) { draw((now - t0) / 1000); raf = requestAnimationFrame(frame); }
    function sync() { cancelAnimationFrame(raf); if (visible && !doc.hidden) raf = requestAnimationFrame(frame); }
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { rootMargin: "80px" }).observe(el);
    doc.addEventListener("visibilitychange", sync);
  }

  /* ---------- Hero: light travelling along the hills ---------- */
  (function () {
    var c = $("heroNet"), svg = doc.querySelector(".hero__ridges"); if (!c || !svg) return;
    var ctx = c.getContext("2d"), size, ridges = [];
    var tints = [[139, 123, 255], [255, 111, 145], [255, 194, 122]];

    function crest(path) { // vertices of the ridge outline, without the bottom corners
      var nums = path.getAttribute("d").match(/-?\d+(\.\d+)?/g).map(Number), pts = [];
      for (var i = 0; i + 1 < nums.length; i += 2) if (nums[i + 1] < 500) pts.push([nums[i], nums[i + 1]]);
      return pts;
    }
    function measure() {
      size = fit(c);
      var m = svg.getScreenCTM(), cr = c.getBoundingClientRect(); if (!m) return;
      ridges = Array.prototype.map.call(svg.querySelectorAll(".ridge"), function (p, k) {
        var pts = crest(p).map(function (v) {
          var q = svg.createSVGPoint(); q.x = v[0]; q.y = v[1]; q = q.matrixTransform(m);
          return [q.x - cr.left, q.y - cr.top];
        });
        var segs = [], total = 0;
        for (var i = 1; i < pts.length; i++) { var d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(d); total += d; }
        return { pts: pts, segs: segs, total: total, tint: tints[k % 3], packets: [rand(0, 1), rand(0, 1)], speed: [rand(.025, .04), rand(.015, .03)] };
      });
    }
    function at(r, f) { // point at fraction f along a ridge crest
      var d = ((f % 1) + 1) % 1 * r.total;
      for (var i = 0; i < r.segs.length; i++) {
        if (d <= r.segs[i]) { var t = d / r.segs[i], a = r.pts[i], b = r.pts[i + 1]; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }
        d -= r.segs[i];
      }
      return r.pts[r.pts.length - 1];
    }
    measure();
    win.addEventListener("resize", measure);
    setTimeout(measure, 1600); // after the ridges finish rising

    loop(c, function (t) {
      if (!size) return;
      var w = size.w, h = size.h, intro = clamp((t - .9) / 1.6, 0, 1);
      ctx.clearRect(0, 0, w, h);
      if (!intro) return;
      ctx.globalAlpha = intro;
      // faint mesh between neighbouring ridges
      ctx.lineWidth = .6;
      for (var k = 0; k + 1 < ridges.length; k++) {
        ctx.strokeStyle = "rgba(200,190,255,.07)"; ctx.beginPath();
        ridges[k].pts.forEach(function (a) {
          var best = null, bd = 1e9;
          ridges[k + 1].pts.forEach(function (b) { var d = Math.abs(b[0] - a[0]); if (d < bd) { bd = d; best = b; } });
          if (best && best[1] > a[1]) { ctx.moveTo(a[0], a[1]); ctx.lineTo(best[0], best[1]); }
        });
        ctx.stroke();
      }
      ridges.forEach(function (r, k) {
        var c3 = r.tint.join(",");
        // crest line
        ctx.strokeStyle = "rgba(" + c3 + ",.18)"; ctx.lineWidth = 1; ctx.beginPath();
        r.pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
        ctx.stroke();
        // peaks: small breathing nodes
        r.pts.forEach(function (p, i) {
          var b = .35 + .35 * Math.sin(t * 1.2 + i * 1.7 + k);
          ctx.fillStyle = "rgba(" + c3 + "," + b + ")";
          ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, 7); ctx.fill();
        });
        // packets of light with soft trails
        r.packets.forEach(function (f0, j) {
          var f = f0 + t * r.speed[j];
          for (var s = 14; s >= 0; s--) {
            var q = at(r, f - s * .004), a = (1 - s / 14);
            ctx.fillStyle = "rgba(" + c3 + "," + (a * .55) + ")";
            ctx.beginPath(); ctx.arc(q[0], q[1], 1.1 + a * 1.3, 0, 7); ctx.fill();
          }
          var head = at(r, f), g = ctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], 14);
          g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(.25, "rgba(" + c3 + ",.6)"); g.addColorStop(1, "rgba(" + c3 + ",0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(head[0], head[1], 14, 0, 7); ctx.fill();
        });
      });
      ctx.globalAlpha = 1;
    });
  })();

  /* ---------- The film: three chapters ---------- */
  (function () {
    var c = $("filmCanvas"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit(c);
    win.addEventListener("resize", function () { size = fit(c); });
    var LEN = 7, chapterEl = $("filmChapter"), lineEl = $("filmLine"), playBtn = $("filmPlay");
    var segs = Array.prototype.slice.call(doc.querySelectorAll("#filmSegs button"));
    var caps = [["Think", "We think in models."], ["Trade Mirror AI", "Your trades, reflected back with insight."], ["Hills Studio", "Software, crafted in the hills."]];
    var playing = !reduce, clock = reduce ? LEN * 2.85 : 0, last = null, current = -1;

    // Chapter 1: a calm neural network
    var layers = [3, 6, 8, 6, 3], nodes = [], edges = [], pulses = [];
    layers.forEach(function (n, l) { for (var i = 0; i < n; i++) nodes.push({ l: l, i: i, n: n, glow: 0 }); });
    nodes.forEach(function (a, ai) { nodes.forEach(function (b, bi) { if (b.l === a.l + 1) edges.push([ai, bi]); }); });
    // Chapter 2: market candles
    var candles = [], pv = 100;
    for (var k = 0; k < 44; k++) { var o = pv, cl = o + rand(-2.8, 3.2) + (k > 22 ? .6 : -.2); candles.push([o, Math.max(o, cl) + rand(0, 1.6), Math.min(o, cl) - rand(0, 1.6), cl]); pv = cl; }
    // Chapter 3: particles that form the Hills mark (sun + mountain from logo.svg)
    var parts = [];
    for (k = 0; k < 1800; k++) {
      var tx, ty, sun = Math.random() < .27;
      if (sun) { var an = Math.random() * 6.283, rd = Math.sqrt(Math.random()) * 7; tx = 42 + Math.cos(an) * rd; ty = 22 + Math.sin(an) * rd; }
      else for (;;) {
        var u = rand(8, 56), v = rand(24, 50);
        var top = u < 24 ? 50 - (u - 8) * 26 / 16 : u < 32 ? 24 + (u - 24) * 1.5 : u < 40 ? 36 - (u - 32) : 28 + (u - 40) * 22 / 16;
        if (v >= top) { tx = u; ty = v; break; }
      }
      parts.push({ sx: Math.random(), sy: Math.random(), tx: tx / 64, ty: ty / 64, s: rand(.8, 2), d: Math.random(), sun: sun });
    }

    function backdrop(w, h, inner) {
      var g = ctx.createRadialGradient(w * .5, h * .45, 0, w * .5, h * .45, Math.max(w, h) * .75);
      g.addColorStop(0, inner); g.addColorStop(1, "#05060b"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }

    function chNet(w, h, p) {
      backdrop(w, h, "#1a1430");
      var z = 1 + p * .08; ctx.save(); ctx.translate(w / 2, h * .42); ctx.scale(z, z); ctx.translate(-w / 2, -h * .42);
      var px = w * .16, top = h * .12, bot = h * .68;
      function pos(nd) { return [px + nd.l / (layers.length - 1) * (w - px * 2), top + (nd.i + .5) / nd.n * (bot - top)]; }
      ctx.lineWidth = .6; ctx.strokeStyle = "rgba(190,180,255,.09)"; ctx.beginPath();
      edges.forEach(function (e) { var a = pos(nodes[e[0]]), b = pos(nodes[e[1]]); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); });
      ctx.stroke();
      if (Math.random() < .22) pulses.push({ e: edges[(Math.random() * edges.length) | 0], k: 0 });
      pulses = pulses.filter(function (q) {
        q.k += .018; var a = pos(nodes[q.e[0]]), b = pos(nodes[q.e[1]]), k0 = Math.max(0, q.k - .25);
        var g = ctx.createLinearGradient(lerp(a[0], b[0], k0), lerp(a[1], b[1], k0), lerp(a[0], b[0], q.k), lerp(a[1], b[1], q.k));
        g.addColorStop(0, "rgba(255,194,122,0)"); g.addColorStop(1, "rgba(255,194,122,.8)");
        ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath();
        ctx.moveTo(lerp(a[0], b[0], k0), lerp(a[1], b[1], k0)); ctx.lineTo(lerp(a[0], b[0], q.k), lerp(a[1], b[1], q.k)); ctx.stroke();
        if (q.k >= 1) { nodes[q.e[1]].glow = 1; return false; } return true;
      });
      nodes.forEach(function (nd) {
        var q = pos(nd); nd.glow *= .96;
        var r = 3.2 + nd.glow * 3, g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 18 + nd.glow * 16);
        g.addColorStop(0, "rgba(255,150,160," + (.18 + nd.glow * .4) + ")"); g.addColorStop(1, "rgba(255,150,160,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], 34, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,246,236," + (.45 + nd.glow * .55) + ")"; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fill();
      });
      ctx.restore();
    }

    function chChart(w, h, p, t) {
      backdrop(w, h, "#171126");
      var x0 = w * .08, x1 = w * .92, top = h * .1, base = h * .48, n = candles.length, cw = (x1 - x0) / n;
      var mn = 1e9, mx = -1e9; candles.forEach(function (k) { mn = Math.min(mn, k[2]); mx = Math.max(mx, k[1]); });
      function Y(v) { return base - (v - mn) / (mx - mn) * (base - top); }
      var shown = Math.ceil(ease(clamp(p * 1.35, 0, 1)) * n);
      function candlesAt(mirror, alpha) {
        ctx.globalAlpha = alpha;
        for (var i = 0; i < shown; i++) {
          var k = candles[i], x = x0 + i * cw + cw / 2, ys = [Y(k[0]), Y(k[3]), Y(k[1]), Y(k[2])];
          if (mirror) ys = ys.map(function (y) { return 2 * base - y; });
          ctx.strokeStyle = ctx.fillStyle = k[3] >= k[0] ? "#4ade9a" : "#ff6f91"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x, ys[2]); ctx.lineTo(x, ys[3]); ctx.stroke();
          ctx.fillRect(x - cw * .28, Math.min(ys[0], ys[1]), cw * .56, Math.max(1.5, Math.abs(ys[1] - ys[0])));
        }
        ctx.globalAlpha = 1;
      }
      candlesAt(false, .9);
      candlesAt(true, .16);
      var fade = ctx.createLinearGradient(0, base, 0, base + (base - top)); fade.addColorStop(0, "rgba(5,6,11,0)"); fade.addColorStop(1, "rgba(5,6,11,1)");
      ctx.fillStyle = fade; ctx.fillRect(0, base, w, h - base);
      ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.moveTo(x0, base); ctx.lineTo(x1, base); ctx.stroke();
      // the AI read: a smooth average line
      var lg = ctx.createLinearGradient(x0, 0, x1, 0); lg.addColorStop(0, "#8b7bff"); lg.addColorStop(.5, "#ff6f91"); lg.addColorStop(1, "#ffc27a");
      ctx.strokeStyle = lg; ctx.lineWidth = 2; ctx.beginPath();
      for (var i = 4; i < shown; i++) { var s = 0; for (var m = 0; m < 5; m++) s += candles[i - m][3]; var xx = x0 + i * cw + cw / 2; if (i === 4) ctx.moveTo(xx, Y(s / 5)); else ctx.lineTo(xx, Y(s / 5)); }
      ctx.stroke();
      // insight markers
      var fs = Math.max(11, Math.min(15, w / 70));
      ctx.font = "600 " + fs + "px Inter, system-ui, sans-serif"; ctx.textBaseline = "bottom";
      [[11, "Pattern"], [24, "Early exit"], [36, "Best setup"]].forEach(function (mk, j) {
        if (shown <= mk[0]) return;
        var x = x0 + mk[0] * cw + cw / 2, y = Y(candles[mk[0]][1]) - 12, a = clamp((shown - mk[0]) / 4, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = "#ffc27a"; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(255,194,122,.45)"; ctx.beginPath(); ctx.arc(x, y, 7 + Math.sin(t * 3 + j) * 1.5, 0, 7); ctx.stroke();
        ctx.fillStyle = "rgba(255,240,225,.9)"; ctx.fillText(mk[1], x - ctx.measureText(mk[1]).width / 2, y - 12);
        ctx.globalAlpha = 1;
      });
    }

    function chMark(w, h, p, t) {
      backdrop(w, h, "#1c1230");
      var S = Math.min(w * .9, h * 1.05), ox = (w - S) / 2, oy = h * .36 - S * .5, e = ease(clamp(p * 1.5, 0, 1));
      parts.forEach(function (q) {
        var drift = (1 - e) * 24, tw = .5 + .5 * Math.sin(t * 2.4 + q.d * 20);
        var x = lerp(q.sx * w, ox + q.tx * S, e) + Math.sin(t + q.d * 9) * drift;
        var y = lerp(q.sy * h, oy + q.ty * S, e) + Math.cos(t + q.d * 9) * drift;
        ctx.fillStyle = q.sun ? "rgba(255," + ((190 + tw * 40) | 0) + ",150," + (.6 + tw * .4) + ")"
          : "rgba(" + (lerp(255, 160, q.tx * 1.4) | 0) + "," + (lerp(120, 130, q.tx) | 0) + ",255," + (.45 + tw * .45) + ")";
        ctx.fillRect(x, y, q.s, q.s);
      });
      if (e > .9) {
        var g = ctx.createRadialGradient(ox + S * .66, oy + S * .34, 0, ox + S * .66, oy + S * .34, S * .35);
        g.addColorStop(0, "rgba(255,170,150," + (.22 * (e - .9) * 10) + ")"); g.addColorStop(1, "rgba(255,170,150,0)");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
    }

    var chapters = [chNet, chChart, chMark];
    function setChapter(i) {
      if (i === current) return; current = i;
      chapterEl.textContent = caps[i][0]; lineEl.textContent = caps[i][1];
      lineEl.classList.remove("is-swap"); void lineEl.offsetWidth; lineEl.classList.add("is-swap");
    }
    function render(time) {
      var w = size.w, h = size.h, total = LEN * chapters.length, tt = ((time % total) + total) % total;
      var i = Math.floor(tt / LEN), p = (tt - i * LEN) / LEN;
      setChapter(i);
      chapters[i](w, h, p, time);
      var f = p < .07 ? 1 - p / .07 : p > .93 ? (p - .93) / .07 : 0;
      if (f > 0) { ctx.fillStyle = "rgba(5,6,11," + f + ")"; ctx.fillRect(0, 0, w, h); }
      segs.forEach(function (s, j) { s.firstChild.style.setProperty("--p", j < i ? 1 : j === i ? p : 0); });
    }
    function setBtn() {
      playBtn.innerHTML = '<svg><use href="#i-' + (playing ? "pause" : "play") + '"/></svg>';
      playBtn.setAttribute("aria-label", playing ? "Pause film" : "Play film");
    }
    segs.forEach(function (s, j) { s.addEventListener("click", function () { clock = j * LEN + .01; render(clock); }); });
    playBtn.addEventListener("click", function () { playing = !playing; last = null; setBtn(); });
    setBtn();

    var visible = false, raf = 0;
    function frame(now) {
      now /= 1000;
      if (playing) clock += last === null ? 0 : Math.min(now - last, .1);
      last = now; render(clock); raf = requestAnimationFrame(frame);
    }
    function sync() { cancelAnimationFrame(raf); last = null; if (visible && !doc.hidden) raf = requestAnimationFrame(frame); }
    if ("IntersectionObserver" in win) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { rootMargin: "80px" }).observe(c);
      doc.addEventListener("visibilitychange", sync);
    } else { render(clock); }
  })();

  /* ---------- Trade Mirror AI: live chart with its reflection ---------- */
  (function () {
    var c = $("tmCanvas"); if (!c) return;
    var ctx = c.getContext("2d"), size = fit(c);
    win.addEventListener("resize", function () { size = fit(c); });
    var data = [], v = 24318.4, open = v, priceEl = $("tmPrice"), deltaEl = $("tmDelta"), lastPush = 0;
    for (var i = 0; i < 40; i++) { v += rand(-16, 18); data.push(v); }
    var notes = [
      "You tend to exit winning trades early on Fridays.",
      "Your best setups came after waiting 15 minutes. Patience pays you.",
      "Losses grow after three trades in a row. Consider a pause.",
      "Position size crept up this week. Want a gentle reminder?"
    ], n = 0, noteEl = $("tmInsight");
    if (!reduce) setInterval(function () {
      noteEl.textContent = notes[++n % notes.length];
      noteEl.classList.remove("is-swap"); void noteEl.offsetWidth; noteEl.classList.add("is-swap");
    }, 4800);

    loop(c, function (t) {
      var w = size.w, h = size.h;
      if (t - lastPush > .6) {
        lastPush = t; v += rand(-15, 17); data.push(v); if (data.length > 40) data.shift();
        priceEl.textContent = v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        var d = (v - open) / open * 100; deltaEl.textContent = (d >= 0 ? "+" : "") + d.toFixed(2) + "%"; deltaEl.classList.toggle("is-down", d < 0);
      }
      ctx.clearRect(0, 0, w, h);
      var mn = Math.min.apply(null, data), mx = Math.max.apply(null, data), mid = h * .6;
      function X(k) { return k / (data.length - 1) * (w - 6); }
      function Y(val) { return mid - 8 - (val - mn) / (mx - mn || 1) * (mid - 16); }
      function path(mirror) { ctx.beginPath(); data.forEach(function (d, k) { var y = Y(d); if (mirror) y = 2 * mid - y; if (k) ctx.lineTo(X(k), y); else ctx.moveTo(X(k), y); }); }
      path(false); ctx.lineTo(X(data.length - 1), mid); ctx.lineTo(0, mid); ctx.closePath();
      var area = ctx.createLinearGradient(0, 0, 0, mid); area.addColorStop(0, "rgba(255,111,145,.28)"); area.addColorStop(1, "rgba(139,123,255,0)");
      ctx.fillStyle = area; ctx.fill();
      var line = ctx.createLinearGradient(0, 0, w, 0); line.addColorStop(0, "#8b7bff"); line.addColorStop(.6, "#ff6f91"); line.addColorStop(1, "#ffc27a");
      path(false); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); ctx.globalAlpha = .22; path(true); ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      var fade = ctx.createLinearGradient(0, mid, 0, h); fade.addColorStop(0, "rgba(7,8,12,0)"); fade.addColorStop(1, "rgba(7,8,12,1)");
      ctx.fillStyle = fade; ctx.fillRect(0, mid, w, h - mid);
      ctx.strokeStyle = "rgba(255,255,255,.12)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();
      var lx = X(data.length - 1), ly = Y(data[data.length - 1]), ph = (t * .8) % 1;
      ctx.fillStyle = "#ffc27a"; ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,194,122," + (1 - ph) + ")"; ctx.beginPath(); ctx.arc(lx, ly, 4 + ph * 9, 0, 7); ctx.stroke();
    });
  })();
})();
