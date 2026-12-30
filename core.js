/* Locked In: config, date helpers, data clean-up and scoring. No DOM in this file. */
(function () {
  "use strict";
  var LI = (window.LI = {});

  /* ---------- the month ---------- */
  LI.DAYS = 29; // Sunday January 3 through Sunday January 31, 2027
  LI.dayDate = function (i) { return new Date(2027, 0, 3 + i); };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  LI.dayKey = function (i) {
    var d = LI.dayDate(i);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  };
  var DATE = /^(\d{4})-(\d\d)-(\d\d)$/;
  LI.keyIdx = function (key) {
    var m = DATE.exec(key);
    if (!m) return -1;
    return Math.round((new Date(+m[1], +m[2] - 1, +m[3]) - LI.dayDate(0)) / 864e5);
  };
  LI.todayIdx = function (now) {
    var d = new Date(now);
    return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - LI.dayDate(0)) / 864e5);
  };
  var WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var WDL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var MOL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  LI.WDL = WDL;
  LI.fmtDay = function (i, long) {
    var d = LI.dayDate(i);
    return long ? WDL[d.getDay()] + ", " + MOL[d.getMonth()] + " " + d.getDate()
      : WD[d.getDay()] + ", " + MO[d.getMonth()] + " " + d.getDate();
  };
  LI.fmtShort = function (i) { var d = LI.dayDate(i); return MO[d.getMonth()] + " " + d.getDate(); };

  /* ---------- what people can lock in for ---------- */
  LI.BUILTIN = [
    { id: "energy", name: "Reduce energy drinks", emo: "⚡", w: 20 },
    { id: "alcohol", name: "No alcohol", emo: "🍺", w: 40 },
    { id: "delivery", name: "No DoorDash / Uber Eats", emo: "🛵", w: 60 },
    { id: "social", name: "Limit social media", emo: "📱", w: 0 }
  ];
  LI.EMOJI = ["🎯", "🏃", "🏋️", "📚", "💧", "🛌", "🥗", "🚭", "💸", "🧘", "🎮", "🍬", "☕", "🧹", "🚶", "⏰"];
  LI.HUES = ["#ff7a59", "#ff6fae", "#b792ff", "#5aa9ff", "#2fd6c3", "#a6e04b", "#ffa63d", "#e9e2d0"];
  LI.REACTIONS = [
    { id: "fire", emo: "🔥", label: "Fire" },
    { id: "salute", emo: "🫡", label: "Respect" },
    { id: "clown", emo: "🤡", label: "Clown" },
    { id: "tomato", emo: "🍅", label: "Tomato" }
  ];
  LI.BADGES = [
    { id: "first", emo: "⭐", name: "First W", desc: "Take your first W." },
    { id: "hat", emo: "🎩", name: "Hat trick", desc: "Three perfect days in a row." },
    { id: "week", emo: "📅", name: "Full week", desc: "Seven perfect days in a row." },
    { id: "fortnight", emo: "🛡️", name: "Fortnight", desc: "Fourteen perfect days in a row." },
    { id: "three", emo: "🏔️", name: "Three weeks", desc: "Twenty-one perfect days in a row." },
    { id: "flawless", emo: "👑", name: "Flawless January", desc: "All 29 days perfect." },
    { id: "bounce", emo: "🏀", name: "Bounce back", desc: "A perfect day right after an L." },
    { id: "clean", emo: "🧼", name: "Came clean", desc: "Log an L and own it with an excuse." },
    { id: "weekend", emo: "🛋️", name: "Weekend warrior", desc: "A perfect Saturday and Sunday back to back." },
    { id: "fifty", emo: "🌟", name: "50 Ws", desc: "Stack up 50 Ws." },
    { id: "century", emo: "💯", name: "100 Ws", desc: "Stack up 100 Ws." }
  ];
  LI.ROASTS = [
    "The streak sends its regards.",
    "Bold strategy. Let's see how tomorrow goes.",
    "Tomorrow-you has to carry this now.",
    "Plot twist nobody asked for.",
    "The board saw that.",
    "That W was right there for the taking.",
    "Day lost, dignity pending.",
    "The wall of shame has a new tenant.",
    "Back on the horse tomorrow. The horse is judging you.",
    "That one goes on the permanent record.",
    "A moment of silence for the streak.",
    "Resolution: 1. You: 0. Rematch tomorrow."
  ];
  LI.HYPES = [
    "Clean sweep. Somebody check for a halo.",
    "Not one slip. Menace to bad habits.",
    "Perfect day. The board bows.",
    "That's how it's done. Frame it.",
    "Flawless. Old habits are filing a complaint.",
    "Nothing but Ws. Absolutely locked in.",
    "Zero slips. The wall of shame is lonely.",
    "Textbook. Do it again tomorrow."
  ];
  LI.pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };

  /* ---------- cleaning data that comes from the shared store ---------- */
  var BAD = { "__proto__": 1, "constructor": 1, "prototype": 1 };
  var keys = function (o) { return Object.keys(o).filter(function (k) { return !BAD[k]; }); };
  var obj = function (v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  var str = function (v, n) {
    return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n) : "";
  };
  var num = function (v, lo, hi, d) {
    return typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
  };
  LI.str = str;
  LI.safeKey = function (s) {
    return String(s).replace(/[^A-Za-z0-9-]/g, function (ch) { return "_" + ch.charCodeAt(0).toString(16) + "_"; });
  };
  LI.rid = function (prefix) {
    var s = prefix;
    for (var i = 0; i < 12; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789".charAt(Math.floor(Math.random() * 36));
    return s;
  };
  LI.merge = function (target, patch) {
    keys(patch).forEach(function (k) {
      var v = patch[k];
      if (v && typeof v === "object" && !Array.isArray(v)) {
        target[k] = LI.merge(target[k] && typeof target[k] === "object" ? target[k] : {}, v);
      } else target[k] = v;
    });
    return target;
  };

  LI.normPlayer = function (id, d) {
    d = obj(d);
    var p = {
      id: id, name: str(d.name, 24) || "Someone", hue: Math.round(num(d.hue, 0, 7, 0)),
      managed: d.managed === true, by: str(d.by, 200), joined: num(d.joined, 0, 9e15, 0),
      res: {}, marks: {}, days: {}, rx: {}, xv: {}
    };
    var o = obj(d.res);
    keys(o).forEach(function (k) { var r = obj(o[k]); p.res[k] = { on: r.on === true, w: Math.round(num(r.w, 0, 9999, 0)) }; });
    o = obj(d.marks);
    keys(o).forEach(function (date) {
      if (!DATE.test(date)) return;
      var day = obj(o[date]); p.marks[date] = {};
      keys(day).forEach(function (rid) {
        var m = obj(day[rid]);
        p.marks[date][rid] = { v: m.v === 1 ? 1 : m.v === -1 ? -1 : 0, t: num(m.t, 0, 9e15, 0), n: str(m.n, 140), r: str(m.r, 220), ra: m.ra === true };
      });
    });
    o = obj(d.days);
    keys(o).forEach(function (date) {
      if (!DATE.test(date)) return;
      var x = obj(o[date]); p.days[date] = { h: str(x.h, 220), ha: x.ha === true };
    });
    var okRx = {}; LI.REACTIONS.forEach(function (r) { okRx[r.id] = 1; });
    o = obj(d.rx);
    keys(o).forEach(function (date) {
      if (!DATE.test(date)) return;
      var x = obj(o[date]); p.rx[date] = {};
      keys(x).forEach(function (who) { if (okRx[x[who]]) p.rx[date][who] = x[who]; });
    });
    o = obj(d.xv);
    keys(o).forEach(function (date) {
      if (!DATE.test(date)) return;
      var x = obj(o[date]); p.xv[date] = {};
      keys(x).forEach(function (who) {
        var y = obj(x[who]); p.xv[date][who] = {};
        keys(y).forEach(function (rid) { if (y[rid] === 1 || y[rid] === -1) p.xv[date][who][rid] = y[rid]; });
      });
    });
    return p;
  };

  LI.normCustom = function (id, d) {
    d = obj(d);
    return { id: id, name: str(d.name, 32) || "Untitled", emo: LI.EMOJI.indexOf(d.emo) >= 0 ? d.emo : "🎯", by: str(d.by, 200), t: num(d.t, 0, 9e15, 0) };
  };

  LI.catalog = function (customs) {
    var list = LI.BUILTIN.map(function (r) { return { id: r.id, name: r.name, emo: r.emo, w: r.w, custom: false, by: "" }; });
    keys(customs).map(function (k) { return customs[k]; })
      .sort(function (a, b) { return a.t - b.t || (a.id < b.id ? -1 : 1); })
      .forEach(function (c) { list.push({ id: c.id, name: c.name, emo: c.emo, w: 0, custom: true, by: c.by }); });
    return list;
  };

  /* ---------- scoring ---------- */
  function titleFor(rate, logged) {
    if (!logged) return { name: "Rookie", tone: "mid" };
    if (rate === 1) return { name: logged >= 7 ? "Monk" : "Hot Start", tone: "top" };
    if (rate >= 0.9) return { name: "Locked In", tone: "top" };
    if (rate >= 0.8) return { name: "Solid", tone: "mid" };
    if (rate >= 0.65) return { name: "Wobbling", tone: "mid" };
    if (rate >= 0.5) return { name: "On Thin Ice", tone: "low" };
    return { name: "Down Bad", tone: "low" };
  }

  LI.activeRes = function (p, cat) {
    return cat.filter(function (r) { return p.res[r.id] && p.res[r.id].on; }).map(function (r) { return r.id; });
  };

  /* Everything the page shows about one person, counted through day index maxIdx. */
  LI.stats = function (p, cat, maxIdx) {
    var rids = LI.activeRes(p, cat), per = {}, days = [], stars = 0, fails = 0, noted = false, i, j;
    rids.forEach(function (r) { per[r] = { stars: 0, fails: 0, cur: 0, v: [] }; });
    for (i = 0; i <= maxIdx && i < LI.DAYS; i++) {
      var m = p.marks[LI.dayKey(i)] || {}, s = 0, f = 0;
      for (j = 0; j < rids.length; j++) {
        var mk = m[rids[j]], v = mk ? mk.v : 0;
        per[rids[j]].v.push(v);
        if (v === 1) { s++; per[rids[j]].stars++; }
        else if (v === -1) { f++; per[rids[j]].fails++; if (mk.n) noted = true; }
      }
      stars += s; fails += f;
      days.push({ s: s, f: f, st: !rids.length || s + f === 0 ? "blank" : f ? "fail" : s === rids.length ? "perfect" : "partial" });
    }
    rids.forEach(function (r) {
      var a = per[r].v, k = a.length - 1, c = 0;
      if (k >= 0 && a[k] === 0) k--;
      while (k >= 0 && a[k] === 1) { c++; k--; }
      per[r].cur = c;
    });
    var best = 0, bestEnd = -1, run = 0, perfect = 0, bounce = false, weekend = false;
    for (i = 0; i < days.length; i++) {
      if (days[i].st === "perfect") {
        run++; perfect++;
        if (run > best) { best = run; bestEnd = i; }
        if (i > 0 && days[i - 1].st === "fail") bounce = true;
        if (i > 0 && i % 7 === 0 && days[i - 1].st === "perfect") weekend = true;
      } else run = 0;
    }
    var k2 = days.length - 1, cur = 0;
    if (k2 >= 0 && (days[k2].st === "blank" || days[k2].st === "partial")) k2--;
    while (k2 >= 0 && days[k2].st === "perfect") { cur++; k2--; }
    var last = -1;
    for (i = days.length - 1; i >= 0; i--) if (days[i].s + days[i].f) { last = i; break; }
    var saved = 0;
    rids.forEach(function (r) { saved += per[r].stars * (p.res[r].w || 0) / 7; });
    var logged = stars + fails, rate = logged ? stars / logged : null;
    var badges = [];
    if (stars >= 1) badges.push("first");
    if (best >= 3) badges.push("hat");
    if (best >= 7) badges.push("week");
    if (best >= 14) badges.push("fortnight");
    if (best >= 21) badges.push("three");
    if (perfect >= LI.DAYS) badges.push("flawless");
    if (bounce) badges.push("bounce");
    if (noted) badges.push("clean");
    if (weekend) badges.push("weekend");
    if (stars >= 50) badges.push("fifty");
    if (stars >= 100) badges.push("century");
    return {
      rids: rids, per: per, days: days, stars: stars, fails: fails, logged: logged, rate: rate,
      perfect: perfect, best: best, bestEnd: bestEnd, cur: cur, last: last, saved: Math.round(saved),
      title: titleFor(rate, logged), badges: badges,
      mood: cur >= 3 ? "fire" : last >= 0 && days[last].st === "fail" ? "rain" : ""
    };
  };

  LI.reactionsFor = function (players, pid, date) {
    var out = {}, key = LI.safeKey(pid);
    LI.REACTIONS.forEach(function (r) { out[r.id] = []; });
    keys(players).forEach(function (q) {
      if (q === pid) return;
      var v = players[q].rx[date] && players[q].rx[date][key];
      if (v && out[v]) out[v].push(q);
    });
    return out;
  };

  LI.votesFor = function (players, pid, date, rid) {
    var key = LI.safeKey(pid), valid = [], weak = [];
    keys(players).forEach(function (q) {
      if (q === pid) return;
      var d = players[q].xv[date], v = d && d[key] && d[key][rid];
      if (v === 1) valid.push(q); else if (v === -1) weak.push(q);
    });
    return { valid: valid, weak: weak };
  };

  /* One feed entry per person per day, newest log first. */
  LI.feed = function (players, cat, maxIdx, limit) {
    var out = [];
    keys(players).forEach(function (pid) {
      var p = players[pid], rids = LI.activeRes(p, cat);
      keys(p.marks).forEach(function (date) {
        var idx = LI.keyIdx(date);
        if (idx < 0 || idx > maxIdx) return;
        var items = [], t = 0, allStar = true;
        rids.forEach(function (rid) {
          var mk = p.marks[date][rid];
          if (mk && mk.v) { items.push({ rid: rid, v: mk.v, n: mk.n, r: mk.r, ra: mk.ra }); if (mk.t > t) t = mk.t; if (mk.v !== 1) allStar = false; }
        });
        if (items.length) out.push({ pid: pid, date: date, idx: idx, items: items, t: t, perfect: allStar && items.length === rids.length });
      });
    });
    out.sort(function (a, b) { return b.t - a.t || b.idx - a.idx; });
    return out.slice(0, limit);
  };

  /* Slips logged for one day. */
  LI.wall = function (players, cat, idx) {
    var out = [], date = LI.dayKey(idx);
    keys(players).forEach(function (pid) {
      var p = players[pid], m = p.marks[date] || {};
      LI.activeRes(p, cat).forEach(function (rid) {
        if (m[rid] && m[rid].v === -1) out.push({ pid: pid, date: date, rid: rid, n: m[rid].n, r: m[rid].r, ra: m[rid].ra, t: m[rid].t });
      });
    });
    out.sort(function (a, b) { return b.t - a.t; });
    return out;
  };

  function weekOf(p, cat, w, maxIdx) {
    var rids = LI.activeRes(p, cat), stars = 0, fails = 0, ex = [];
    for (var i = 7 * w; i <= 7 * w + 6 && i <= maxIdx && i < LI.DAYS; i++) {
      var date = LI.dayKey(i), m = p.marks[date] || {};
      rids.forEach(function (rid) {
        var mk = m[rid];
        if (!mk) return;
        if (mk.v === 1) stars++;
        else if (mk.v === -1) { fails++; if (mk.n) ex.push({ pid: p.id, date: date, rid: rid, n: mk.n }); }
      });
    }
    var logged = stars + fails;
    return { stars: stars, fails: fails, logged: logged, rate: logged ? stars / logged : null, ex: ex };
  }

  /* The four Sunday awards for week w (0 = Jan 3 to 9). */
  LI.awards = function (players, cat, w, maxIdx) {
    var rows = keys(players).map(function (pid) {
      return { pid: pid, name: players[pid].name, cur: weekOf(players[pid], cat, w, maxIdx), prev: w > 0 ? weekOf(players[pid], cat, w - 1, maxIdx) : null };
    });
    var byName = function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; };
    var out = { mvp: null, improved: null, fumble: null, excuse: null };
    var a = rows.filter(function (r) { return r.cur.logged >= 3; })
      .sort(function (x, y) { return y.cur.rate - x.cur.rate || y.cur.stars - x.cur.stars || byName(x, y); });
    if (a.length) out.mvp = { pid: a[0].pid, rate: a[0].cur.rate, stars: a[0].cur.stars };
    a = rows.filter(function (r) { return r.prev && r.cur.logged >= 3 && r.prev.logged >= 3 && r.cur.rate > r.prev.rate; })
      .sort(function (x, y) { return (y.cur.rate - y.prev.rate) - (x.cur.rate - x.prev.rate) || byName(x, y); });
    if (a.length) out.improved = { pid: a[0].pid, from: a[0].prev.rate, to: a[0].cur.rate };
    a = rows.filter(function (r) { return r.cur.fails > 0; })
      .sort(function (x, y) { return y.cur.fails - x.cur.fails || x.cur.rate - y.cur.rate || byName(x, y); });
    if (a.length) out.fumble = { pid: a[0].pid, fails: a[0].cur.fails };
    var best = null;
    rows.forEach(function (r) {
      r.cur.ex.forEach(function (e) {
        var v = LI.votesFor(players, e.pid, e.date, e.rid), n = v.valid.length + v.weak.length;
        if (!n) return;
        var score = v.valid.length - v.weak.length;
        if (!best || score > best.score || (score === best.score && v.valid.length > best.valid)) {
          best = { pid: e.pid, date: e.date, rid: e.rid, n: e.n, score: score, valid: v.valid.length, weak: v.weak.length };
        }
      });
    });
    out.excuse = best;
    return out;
  };

  LI.ranking = function (players, stats) {
    return keys(players).sort(function (a, b) {
      var x = stats[a], y = stats[b];
      return (y.rate === null ? -1 : y.rate) - (x.rate === null ? -1 : x.rate) || y.stars - x.stars ||
        (players[a].name < players[b].name ? -1 : 1);
    });
  };

  /* The numbers behind one person's end-of-month recap. */
  LI.wrapped = function (pid, players, cat, stats) {
    var p = players[pid], s = stats[pid], res = [], byWd = [0, 0, 0, 0, 0, 0, 0], worst = -1, i;
    s.rids.forEach(function (rid) {
      var x = s.per[rid], n = x.stars + x.fails;
      if (n) res.push({ rid: rid, stars: x.stars, n: n, rate: x.stars / n });
    });
    res.sort(function (a, b) { return b.rate - a.rate || b.stars - a.stars; });
    for (i = 0; i < s.days.length; i++) {
      if (s.days[i].f) {
        byWd[LI.dayDate(i).getDay()] += s.days[i].f;
        if (worst < 0 || s.days[i].f >= s.days[worst].f) worst = i;
      }
    }
    var wd = -1;
    for (i = 0; i < 7; i++) if (byWd[i] && (wd < 0 || byWd[i] > byWd[wd])) wd = i;
    var order = LI.ranking(players, stats);
    return {
      name: p.name, stats: s, strongest: res[0] || null, shakiest: res.length > 1 ? res[res.length - 1] : null,
      toughWd: wd, toughWdCount: wd >= 0 ? byWd[wd] : 0, worstDay: worst,
      rank: order.indexOf(pid) + 1, of: order.length
    };
  };

  /* ---------- made-up data for the demo ---------- */
  LI.demo = function () {
    var seed = 20270103;
    var rnd = function () { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    var EX = {
      energy: ["Double shift. I needed the wings.", "It came free with the gas fill-up.", "Monday. Enough said."],
      alcohol: ["Work happy hour. I had no choice.", "Birthday dinner. Would have been rude.", "The game went to overtime."],
      delivery: ["It was raining and the app was right there.", "My roommate ordered. I only paid.", "The fridge was empty and so was I."],
      social: ["One reel turned into ninety minutes.", "I was only checking one notification.", "Research for a group chat argument."],
      xdemobedtime: ["One more episode turned into four.", "The group chat would not quit."]
    }, exAt = 0;
    var today = 21; // Sunday, January 24
    var base = new Date(2027, 0, 24, 20, 30).getTime();
    var cast = [
      { id: "demo-you", name: "Alex", hue: 0, p: 0.86, res: ["energy", "alcohol", "delivery", "social"] },
      { id: "demo-maya", name: "Maya", hue: 1, p: 0.94, res: ["alcohol", "delivery", "social"] },
      { id: "demo-dev", name: "Dev", hue: 3, p: 0.78, res: ["energy", "delivery"] },
      { id: "demo-chris", name: "Chris", hue: 4, p: 0.6, res: ["energy", "alcohol", "delivery", "social", "xdemobedtime"] },
      { id: "demo-jordan", name: "Jordan", hue: 5, p: 1, res: ["alcohol", "social"] }
    ];
    var W = { energy: 20, alcohol: 40, delivery: 60, social: 0, xdemobedtime: 0 };
    var players = {};
    cast.forEach(function (c) {
      var d = { name: c.name, hue: c.hue, joined: base - 30 * 864e5, res: {}, marks: {}, days: {}, rx: {}, xv: {} };
      c.res.forEach(function (r) { d.res[r] = { on: true, w: W[r] }; });
      for (var i = 0; i <= today; i++) {
        var key = LI.dayKey(i), all = true;
        if (i === today && (c.id === "demo-you" || c.id === "demo-dev")) continue;
        d.marks[key] = {};
        c.res.forEach(function (r) {
          var weekendDip = (i % 7 === 6 || i % 7 === 5) ? 0.12 : 0;
          var ok = rnd() < c.p - weekendDip, t = base - (today - i) * 864e5 - Math.floor(rnd() * 3 * 36e5);
          var m = { v: ok ? 1 : -1, t: t, n: "", r: "", ra: false };
          if (!ok) { all = false; if (rnd() < 0.7) m.n = EX[r][exAt++ % EX[r].length]; m.r = LI.ROASTS[Math.floor(rnd() * LI.ROASTS.length)]; }
          d.marks[key][r] = m;
        });
        if (all) d.days[key] = { h: LI.HYPES[Math.floor(rnd() * LI.HYPES.length)], ha: false };
      }
      players[c.id] = d;
    });
    // friends react to each other and judge the excuses
    cast.forEach(function (c) {
      cast.forEach(function (o) {
        if (o.id === c.id) return;
        for (var i = today - 8; i <= today; i++) {
          var key = LI.dayKey(i), m = players[o.id].marks[key];
          if (!m) continue;
          var slipped = Object.keys(m).some(function (r) { return m[r].v === -1; });
          if (rnd() < 0.5) {
            players[c.id].rx[key] = players[c.id].rx[key] || {};
            players[c.id].rx[key][LI.safeKey(o.id)] = slipped ? (rnd() < 0.5 ? "clown" : "tomato") : (rnd() < 0.6 ? "fire" : "salute");
          }
          Object.keys(m).forEach(function (r) {
            if (m[r].v === -1 && m[r].n && rnd() < 0.75) {
              players[c.id].xv[key] = players[c.id].xv[key] || {};
              players[c.id].xv[key][LI.safeKey(o.id)] = players[c.id].xv[key][LI.safeKey(o.id)] || {};
              players[c.id].xv[key][LI.safeKey(o.id)][r] = rnd() < 0.4 ? 1 : -1;
            }
          });
        }
      });
    });
    var out = { now: base, players: {}, customs: { xdemobedtime: LI.normCustom("xdemobedtime", { name: "In bed by midnight", emo: "🛌", by: "demo-chris", t: 1 }) } };
    Object.keys(players).forEach(function (id) { out.players[id] = LI.normPlayer(id, players[id]); });
    return out;
  };
})();
