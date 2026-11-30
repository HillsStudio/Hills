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

  /* ---------- Hero: a ray-marched landscape at dusk ---------- */
  (function () {
    var c = $("scene"); if (!c) return;
    var gl = c.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) return; // CSS fallback stays visible

    var vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    var fs = [
      "precision highp float;",
      "uniform vec2 R;uniform float T;uniform vec2 M;",
      "float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
      "float n2(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);",
      " return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}",
      "float ridge(vec2 p){float v=0.,a=.55;mat2 m=mat2(1.6,1.2,-1.2,1.6);",
      " for(int i=0;i<6;i++){float n=1.-abs(n2(p)*2.-1.);v+=a*n*n;p=m*p;a*=.42;}return v;}",
      // terrain height: ridged hills, a gentle valley the camera flies down
      "float H(vec2 p){float r=ridge(p*.055);float v=smoothstep(1.,12.,abs(p.x-sin(p.y*.04)*4.));return r*(1.+5.5*v)-.6;}",
      "vec3 sky(vec3 rd,vec3 sd,float stars){",
      " float y=max(rd.y,0.);",
      " vec3 hz=vec3(.62,.24,.16),md=vec3(.07,.03,.09),tp=vec3(.003,.004,.016);",
      " vec3 c=mix(hz,md,smoothstep(0.,.1,y));c=mix(c,tp,smoothstep(.06,.42,y));",
      " float s=max(dot(rd,sd),0.);",
      " c+=vec3(1.,.4,.22)*pow(s,30.)*.55+vec3(1.,.6,.36)*pow(s,300.)*1.4;",
      " c+=vec3(1.,.82,.6)*smoothstep(.99955,.9998,s)*5.;",
      " vec2 g=rd.xz/(rd.y+.12)*160.;c+=stars*step(.997,h21(floor(g)))*smoothstep(.18,.6,y)*.35;",
      " return c;}",
      "void main(){",
      " vec2 uv=(gl_FragCoord.xy-.5*R)/R.y;",
      " float t=T*.9;",
      " vec3 ro=vec3(sin(t*.045)*2.+M.x*.8,0.,t);",
      " ro.y=max(max(H(ro.xz),H(ro.xz+vec2(0.,4.))),H(ro.xz+vec2(0.,8.)))+1.7+M.y*.2;",
      " vec3 ta=ro+vec3(sin(t*.045+.6)*.4,-.07,1.);",
      " vec3 fw=normalize(ta-ro),rt=normalize(cross(vec3(0,1,0),fw)),up=cross(fw,rt);",
      " vec3 rd=normalize(fw*1.35+uv.x*rt+uv.y*up);",
      " vec3 sd=normalize(vec3(.42,.035,1.));",
      " float d=.4,hit=0.,lh=0.,ly=0.;",
      " for(int i=0;i<110;i++){vec3 p=ro+rd*d;float h=H(p.xz);",
      "  if(p.y<h){d=lh+(d-lh)*ly/(ly-(p.y-h)+1e-4);hit=1.;break;}",
      "  lh=d;ly=p.y-h;d+=max(.05,(p.y-h)*.5)+d*.014;if(d>120.)break;}",
      " vec3 col=sky(rd,sd,1.);",
      " if(hit>.5){",
      "  vec3 p=ro+rd*d;float e=.03+d*.004;",
      "  vec3 n=normalize(vec3(H(p.xz-vec2(e,0))-H(p.xz+vec2(e,0)),2.*e,H(p.xz-vec2(0,e))-H(p.xz+vec2(0,e))));",
      "  float dif=clamp(dot(n,sd),0.,1.);",
      "  float rim=pow(clamp(1.-dot(n,-rd),0.,1.),4.);",
      "  float fs=pow(max(dot(rd,sd),0.),3.);",
      "  vec3 c=vec3(.004,.004,.012)+vec3(.006,.006,.02)*n.y;",
      "  c+=vec3(1.,.45,.3)*dif*.025+vec3(1.,.5,.32)*rim*(.008+.28*fs);",
      "  float k=fract(p.y*2.);float ln=smoothstep(.02+d*.0015,0.,min(k,1.-k));",
      "  float sc=fract(T*.05);float band=exp(-pow((d-mix(3.,45.,sc))*.3,2.));",
      "  c+=vec3(.55,.5,1.)*ln*(.012+.22*band)*exp(-d*.05);",
      "  float fo=1.-exp(-d*.02);",
      "  vec3 fc=mix(vec3(.026,.022,.06),vec3(.75,.28,.17),pow(max(dot(rd,sd),0.),14.));",
      "  col=mix(c,fc,fo*fo*(3.-2.*fo));",
      " }",
" col=1.-exp(-col*1.1);",
      " col=pow(col,vec3(.4545));",
      " vec2 q=gl_FragCoord.xy/R;col*=.55+.45*pow(16.*q.x*q.y*(1.-q.x)*(1.-q.y),.18);",
      " col+=(h21(gl_FragCoord.xy+fract(T)*100.)-.5)*.022;",
      " gl_FragColor=vec4(col,1.);}"
    ].join("\n");

    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; }
    var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs); if (!v || !f) return;
    var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, "R"), uT = gl.getUniformLocation(pr, "T"), uM = gl.getUniformLocation(pr, "M");

    // Render below native resolution and let CSS scale up; adapt to the device's speed.
    var q = win.innerWidth < 700 ? .55 : .62, slow = 0, fast = 0;
    function resize() {
      var r = c.getBoundingClientRect(), s = Math.min(win.devicePixelRatio || 1, 1.5) * q;
      c.width = Math.max(2, Math.round(r.width * s)); c.height = Math.max(2, Math.round(r.height * s));
      gl.viewport(0, 0, c.width, c.height); gl.uniform2f(uR, c.width, c.height);
    }
    resize(); win.addEventListener("resize", resize);

    var mx = 0, my = 0, tx = 0, ty = 0;
    win.addEventListener("pointermove", function (e) { tx = e.clientX / win.innerWidth - .5; ty = .5 - e.clientY / win.innerHeight; }, { passive: true });

    var start = performance.now(), last = 0, raf = 0, vis = true, shown = false, frames = 0;
    function draw(now) {
      var t = reduce ? 14 : (now - start) / 1000 + 14;
      mx = lerp(mx, tx, .03); my = lerp(my, ty, .03);
      gl.uniform1f(uT, t); gl.uniform2f(uM, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown && ++frames > 1) { shown = true; c.classList.add("is-on"); }
      if (last) { // adaptive quality
        var dt = now - last;
        if (dt > 34) { if (++slow > 20 && q > .42) { q -= .08; resize(); slow = 0; } } else slow = 0;
        if (dt < 17) { if (++fast > 240 && q < .9) { q += .06; resize(); fast = 0; } } else fast = 0;
      }
      last = now;
      if (!reduce && vis && !doc.hidden) raf = requestAnimationFrame(draw);
    }
    function sync() { cancelAnimationFrame(raf); last = 0; if (vis && !doc.hidden) raf = requestAnimationFrame(draw); }
    if ("IntersectionObserver" in win) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; sync(); }).observe(c);
    doc.addEventListener("visibilitychange", sync);
    raf = requestAnimationFrame(draw);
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
