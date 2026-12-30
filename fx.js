/* Locked In: celebration and commiseration. Canvas particles, stamps and synthesized sound. */
(function () {
  "use strict";
  var LI = window.LI, FX = (LI.fx = {});
  var cv = null, ctx = null, parts = [], raf = 0, W = 0, H = 0, last = 0, spawners = [];

  FX.reduced = function () {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  };

  function ensure() {
    if (cv) return true;
    cv = document.getElementById("fx");
    if (!cv || !cv.getContext) return false;
    ctx = cv.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
    return true;
  }
  function resize() {
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  function starPath(c, r) {
    c.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
      c[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q);
    }
    c.closePath();
  }

  function loop(t) {
    var dt = Math.min(0.04, (t - last) / 1000); last = t;
    ctx.clearRect(0, 0, W, H);
    spawners = spawners.filter(function (s) { s.left -= dt; s.fn(dt); return s.left > 0; });
    var keep = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.life -= dt;
      if (p.life <= 0 || p.y > H + 40) continue;
      p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.kind === "drop" ? 1 : p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      var a = Math.min(1, p.life / p.fade);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      if (p.kind === "drop") {
        ctx.strokeStyle = p.col; ctx.lineWidth = 1.6; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-2, -p.size); ctx.stroke();
      } else if (p.kind === "emo") {
        ctx.rotate(p.rot); ctx.font = p.size + "px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(p.ch, 0, 0);
      } else if (p.kind === "ltr") {
        ctx.rotate(p.rot); ctx.font = "900 " + p.size + 'px "Big Shoulders Display", "Big Shoulders", Impact, sans-serif';
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = p.col;
        ctx.fillText(p.ch, 0, 0);
      } else if (p.kind === "star") {
        ctx.rotate(p.rot); ctx.fillStyle = p.col; starPath(ctx, p.size); ctx.fill();
      } else {
        ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.rot * 2.2));
        ctx.fillStyle = p.col; ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      }
      ctx.restore();
      keep.push(p);
    }
    parts = keep;
    if (parts.length || spawners.length) raf = requestAnimationFrame(loop);
    else { raf = 0; ctx.clearRect(0, 0, W, H); }
  }

  var GOLD = ["#ffc531", "#ffe08a", "#ff9a1f", "#fff3c4"];
  var PARTY = ["#ffc531", "#ff7a59", "#5aa9ff", "#2fd6c3", "#ff6fae", "#f5efe1", "#b792ff"];
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  function center(el) {
    if (el && el.getBoundingClientRect) {
      var r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: W / 2, y: H / 2 };
  }

  /* A burst of gold stars from a button. */
  FX.starBurst = function (el, n) {
    if (FX.reduced() || !ensure()) return;
    var c = center(el);
    for (var i = 0; i < (n || 16); i++) {
      var a = Math.random() * Math.PI * 2, sp = 140 + Math.random() * 300;
      parts.push({ kind: "star", x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, g: 520, drag: 0.985,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, size: 5 + Math.random() * 8, col: pick(GOLD), life: 0.9 + Math.random() * 0.5, fade: 0.4 });
    }
    kick();
  };

  /* Gold Ws fly up, red Ls tumble down. */
  FX.letterBurst = function (el, ch, n, win) {
    if (FX.reduced() || !ensure()) return;
    var c = center(el);
    for (var i = 0; i < (n || 6); i++) {
      var a = (win ? -Math.PI / 2 : Math.PI / 2) + (Math.random() - 0.5) * (win ? 1.9 : 2.6), sp = win ? 220 + Math.random() * 300 : 60 + Math.random() * 160;
      parts.push({ kind: "ltr", ch: ch, x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: win ? 640 : 900, drag: 0.985,
        rot: (Math.random() - 0.5) * 0.5, vr: (Math.random() - 0.5) * 1.4, size: 20 + Math.random() * 20, col: win ? pick(GOLD) : pick(["#ff5a52", "#c22a26", "#ff8f89"]), life: 1 + Math.random() * 0.5, fade: 0.35 });
    }
    kick();
  };

  FX.emojiBurst = function (el, ch, n) {
    if (FX.reduced() || !ensure()) return;
    var c = center(el);
    for (var i = 0; i < (n || 7); i++) {
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = 160 + Math.random() * 220;
      parts.push({ kind: "emo", ch: ch, x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 620, drag: 0.985,
        rot: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 4, size: 16 + Math.random() * 12, life: 0.9 + Math.random() * 0.4, fade: 0.3 });
    }
    kick();
  };

  /* Confetti from both lower corners plus a shower from the top. */
  FX.confetti = function (seconds) {
    if (FX.reduced() || !ensure()) return;
    var shoot = function (x, dir) {
      for (var i = 0; i < 70; i++) {
        var a = -Math.PI / 2 + dir * (0.25 + Math.random() * 0.75), sp = 520 + Math.random() * 620;
        parts.push({ kind: Math.random() < 0.25 ? "star" : "conf", x: x, y: H + 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 780, drag: 0.988,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12, size: 7 + Math.random() * 7, col: pick(PARTY), life: 2.4 + Math.random(), fade: 0.5 });
      }
    };
    shoot(0, 1); shoot(W, -1);
    spawners.push({ left: seconds || 1.8, fn: function (dt) {
      var n = Math.round(90 * dt * (W / 900 + 0.5));
      for (var i = 0; i < n; i++) {
        parts.push({ kind: Math.random() < 0.2 ? "star" : "conf", x: Math.random() * W, y: -20, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 220, g: 260, drag: 0.995,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, size: 6 + Math.random() * 7, col: pick(PARTY), life: 3, fade: 0.6 });
      }
    } });
    kick();
  };

  FX.rain = function (seconds) {
    if (FX.reduced() || !ensure()) return;
    spawners.push({ left: seconds || 1.6, fn: function (dt) {
      var n = Math.round(160 * dt * (W / 900 + 0.4));
      for (var i = 0; i < n; i++) {
        parts.push({ kind: "drop", x: Math.random() * (W + 80), y: -20, vx: -50, vy: 620 + Math.random() * 380, g: 300, drag: 1,
          rot: 0, vr: 0, size: 10 + Math.random() * 12, col: Math.random() < 0.5 ? "rgba(147,160,191,.75)" : "rgba(108,140,200,.7)", life: 2.2, fade: 0.3 });
      }
    } });
    kick();
  };

  /* A big stamp in the middle of the screen. kind: "win" or "fail". */
  var stampTimer = 0;
  FX.stamp = function (kind, big, small, ms) {
    var layer = document.getElementById("stamp");
    if (!layer) return;
    clearTimeout(stampTimer);
    layer.textContent = "";
    var box = document.createElement("div");
    box.className = "stamp stamp-" + kind;
    var b = document.createElement("div"); b.className = "stamp-big"; b.textContent = big;
    var s = document.createElement("div"); s.className = "stamp-small"; s.textContent = small || "";
    box.appendChild(b); if (small) box.appendChild(s);
    layer.appendChild(box);
    layer.className = "stamp-layer on " + kind;
    var done = function () { layer.className = "stamp-layer"; layer.textContent = ""; layer.onclick = null; };
    layer.onclick = done;
    stampTimer = setTimeout(done, ms || 2000);
  };

  FX.shake = function () {
    if (FX.reduced()) return;
    var el = document.getElementById("app");
    if (!el) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
    setTimeout(function () { el.classList.remove("shake"); }, 700);
  };

  /* ---------- sound, synthesized so there are no audio files to load ---------- */
  var ac = null;
  FX.muted = false;
  function audio() {
    if (FX.muted) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = ac || new AC();
      if (ac.state === "suspended") ac.resume();
      return ac;
    } catch (e) { return null; }
  }
  function note(a, o) {
    var t0 = a.currentTime + (o.at || 0), osc = a.createOscillator(), g = a.createGain(), out = g;
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + o.dur);
    if (o.vib) {
      var l = a.createOscillator(), lg = a.createGain();
      l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg); lg.connect(osc.frequency);
      l.start(t0); l.stop(t0 + o.dur + 0.05);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.attack || 0.012));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    if (o.lp) {
      var f = a.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 2;
      f.frequency.setValueAtTime(o.lp * 0.5, t0);
      f.frequency.linearRampToValueAtTime(o.lp, t0 + o.dur * 0.3);
      f.frequency.linearRampToValueAtTime(o.lp * 0.45, t0 + o.dur);
      g.connect(f); out = f;
    }
    out.connect(a.destination);
    osc.start(t0); osc.stop(t0 + o.dur + 0.05);
  }
  FX.sfx = {
    star: function () {
      var a = audio(); if (!a) return;
      note(a, { f: 987.77, dur: 0.22, vol: 0.16 });
      note(a, { f: 1318.5, dur: 0.4, vol: 0.18, at: 0.085 });
      note(a, { f: 2637, dur: 0.3, vol: 0.05, at: 0.085, type: "triangle" });
    },
    perfect: function () {
      var a = audio(); if (!a) return;
      [523.25, 659.25, 783.99].forEach(function (f, i) { note(a, { f: f, dur: 0.16, vol: 0.14, at: i * 0.11, type: "sawtooth", lp: 2600 }); });
      [1046.5, 783.99, 659.25, 523.25].forEach(function (f, i) { note(a, { f: f, dur: 0.95, vol: i ? 0.07 : 0.15, at: 0.34, type: "sawtooth", lp: 2800 }); });
      [1567.98, 2093].forEach(function (f, i) { note(a, { f: f, dur: 0.5, vol: 0.06, at: 0.55 + i * 0.12 }); });
    },
    fail: function () {
      var a = audio(); if (!a) return;
      [233.08, 220, 207.65].forEach(function (f, i) { note(a, { f: f, to: f * 0.97, dur: 0.34, vol: 0.16, at: i * 0.36, type: "sawtooth", lp: 1100, attack: 0.03 }); });
      note(a, { f: 196, to: 150, dur: 1.1, vol: 0.17, at: 1.08, type: "sawtooth", lp: 1000, attack: 0.03, vib: 5 });
    },
    pop: function () {
      var a = audio(); if (!a) return;
      note(a, { f: 520, to: 900, dur: 0.1, vol: 0.14 });
    },
    splat: function () {
      var a = audio(); if (!a) return;
      note(a, { f: 190, to: 60, dur: 0.2, vol: 0.2, type: "square", lp: 500 });
    },
    badge: function () {
      var a = audio(); if (!a) return;
      [1046.5, 1318.5, 1567.98, 2093].forEach(function (f, i) { note(a, { f: f, dur: 0.28, vol: 0.11, at: i * 0.07 }); });
    }
  };
})();
