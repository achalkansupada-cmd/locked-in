/* Locked In: state, the shared board, and everything that happens on a tap. */
(function () {
  "use strict";
  var LI = window.LI, FX = LI.fx, V = LI.views;
  var $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* storage is optional */ } }
  };

  var S = {
    conn: "boot", demo: false, confirmed: false, idReady: true, uid: null, isOwner: false,
    canWrite: null, readOnly: false, actAs: null, armed: "", just: null,
    ui: { day: null, sort: "rate", week: null }
  };
  var D = { live: { players: {}, customs: {} }, demo: null };
  var DB = null, DLG = null, ACT = {};

  /* ---------- the invite link: #k=<board code>, plus &host=1 for whoever runs the board ---------- */
  var KEY = /^[A-Za-z0-9]{6,40}$/;
  function readLink() {
    var h = window.location.hash || "", m = /[#&]k=([A-Za-z0-9]{6,40})(?:&|$)/.exec(h);
    if (m) store.set("li.key", m[1]);
    if (/[#&]host=1(?:&|$)/.test(h)) store.set("li.host", "1");
    var key = (m && m[1]) || store.get("li.key") || "";
    S.isOwner = store.get("li.host") === "1";
    return KEY.test(key) ? key : "";
  }

  /* ---------- who am I on this board (remembered on this device) ---------- */
  function mine() {
    try { var a = JSON.parse(store.get("li.mine") || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function remember(pid) {
    var a = mine();
    if (a.indexOf(pid) < 0) { a.push(pid); store.set("li.mine", JSON.stringify(a.slice(-20))); }
  }
  function actorIds(players) {
    var out = [], local = mine();
    Object.keys(players).forEach(function (k) {
      if (local.indexOf(k) >= 0 || (players[k].managed && S.isOwner)) out.push(k);
    });
    return out;
  }
  function selfExists(players) {
    return mine().some(function (k) { return players[k] && !players[k].managed; });
  }
  function pickActor() {
    var ids = actorIds(D.live.players);
    if (S.actAs && ids.indexOf(S.actAs) >= 0) return;
    var saved = store.get("li.actor");
    S.actAs = saved && ids.indexOf(saved) >= 0 ? saved : ids[0] || null;
  }

  /* ---------- one object with everything a view needs ---------- */
  function ctx() {
    var d = S.demo ? D.demo : D.live, now = S.demo ? d.now : (window.__LI_NOW || Date.now());
    var cat = LI.catalog(d.customs), catMap = {};
    cat.forEach(function (r) { catMap[r.id] = r; });
    var raw = LI.todayIdx(now), max = Math.min(raw, LI.DAYS - 1), stats = {};
    Object.keys(d.players).forEach(function (k) { stats[k] = LI.stats(d.players[k], cat, max); });
    var live = !S.demo && S.conn === "ok";
    var canLog = S.demo || (live && !S.readOnly);
    var meId = S.demo ? "demo-you" : S.actAs, me = meId && d.players[meId] ? d.players[meId] : null;
    return {
      S: S, players: d.players, customs: d.customs, cat: cat, catMap: catMap, now: now, mine: mine(),
      todayRaw: raw, today: raw, max: max, phase: raw < 0 ? "pre" : raw >= LI.DAYS ? "post" : "live",
      stats: stats, canLog: canLog, me: me, actors: S.demo ? ["demo-you"] : actorIds(d.players),
      sel: max < 0 ? -1 : (S.ui.day === null || S.ui.day > max || S.ui.day < 0 ? max : S.ui.day),
      canJoin: live && S.confirmed && canLog && !selfExists(d.players),
      canAdd: live && S.confirmed && canLog && S.isOwner,
      canRemove: live && S.isOwner && canLog,
      wrapOpen: S.demo || raw >= LI.DAYS - 1
    };
  }

  /* ---------- painting ---------- */
  var lastHTML = {};
  function paint(id, html) {
    var el = $(id);
    if (!el || lastHTML[id] === html) return;
    var act = document.activeElement, fid = act && el.contains(act) ? act.getAttribute("data-fid") : null;
    el.innerHTML = html; lastHTML[id] = html;
    if (fid) {
      var again = el.querySelector('[data-fid="' + fid.replace(/["\\]/g, "\\$&") + '"]');
      if (again) { try { again.focus({ preventScroll: true }); } catch (e) { again.focus(); } }
    }
  }
  function render() {
    var c = ctx(), b = V.banner(c);
    paint("hdr", V.hdr(c));
    $("banner").hidden = !b; paint("banner", b);
    paint("count", V.count(c)); paint("tally", V.tally(c)); paint("track", V.track(c)); paint("locks", V.locks(c));
    paint("day", V.day(c)); paint("wall", V.wall(c)); paint("stand", V.stand(c));
    paint("board", V.board(c)); paint("awards", V.awards(c)); paint("feed", V.feed(c));
    document.body.classList.toggle("is-demo", S.demo);
  }
  function toast(msg) {
    var box = $("toasts"), t = document.createElement("div");
    t.className = "toast"; t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.classList.add("out"); }, 3600);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4000);
  }
  var armTimer = 0;
  function arm(key) {
    if (S.armed === key) { S.armed = ""; clearTimeout(armTimer); return true; }
    S.armed = key; clearTimeout(armTimer);
    armTimer = setTimeout(function () { S.armed = ""; render(); }, 4000);
    return false;
  }
  function armEl(el, label) {
    if (el.getAttribute("data-armed") === "1") return true;
    var old = el.textContent;
    el.setAttribute("data-armed", "1"); el.textContent = label;
    setTimeout(function () { if (el.isConnected) { el.removeAttribute("data-armed"); el.textContent = old; } }, 4000);
    return false;
  }
  function frozenRect(el) {
    var r = el.getBoundingClientRect();
    return { getBoundingClientRect: function () { return r; } };
  }

  /* ---------- the shared board ---------- */
  function write(path, kind, body) {
    if (S.demo) return Promise.resolve(true);
    if (!DB) return Promise.resolve(false);
    var p;
    try {
      var ref = DB.doc(path);
      p = kind === "set" ? ref.set(body) : kind === "update" ? ref.update(body) : ref.delete();
    } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function () { return true; }, function (e) { writeFailed(e); return false; });
  }
  function writeFailed(e) {
    var code = e && e.code;
    if (code === "permission-denied") toast("This device is not on the board's invite link, so that was not saved.");
    else if (code === "resource-exhausted") toast("The board hit today's free database limit, so that was not saved. It resets overnight.");
    else toast("That did not save. Check your connection and try again.");
    resync();
  }
  function takePlayers(snap) {
    var next = {};
    snap.docs.forEach(function (doc) { if (doc.exists) next[doc.id] = LI.normPlayer(doc.id, doc.data()); });
    D.live.players = next;
    pickActor();
  }
  function resync() {
    if (!DB) return;
    DB.collection("players").get().then(function (snap) { takePlayers(snap); render(); }, function () {});
  }
  function patchPlayer(pid, patch) {
    var d = S.demo ? D.demo : D.live, p = d.players[pid];
    if (!p) return Promise.resolve(false);
    d.players[pid] = LI.normPlayer(pid, LI.merge(p, JSON.parse(JSON.stringify(patch))));
    render();
    return write("players/" + pid, "update", patch);
  }

  function connect() {
    var cfg = window.LI_CONFIG || {}, key = readLink();
    if (!window.__LI_DB && !cfg.firebase) { S.conn = "none"; render(); return; }
    if (!key) { S.conn = "nokey"; render(); return; }
    var db = null;
    try { db = LI.backend(cfg.firebase, key); } catch (e) { db = null; }
    if (!db) { S.conn = "none"; render(); return; }
    DB = db; S.conn = "connecting"; S.confirmed = false; render();
    S.slow = false;
    var slow = setTimeout(function () {
      if (S.conn === "connecting") S.conn = "slow";
      if (!S.confirmed) { S.slow = true; render(); }
    }, 10000);
    var settle = function () { clearTimeout(slow); };
    var failed = function (e) {
      settle();
      S.conn = e && e.code === "permission-denied" ? "badkey" : "error";
      if (S.conn === "badkey") { DB = null; store.set("li.key", ""); }
      render();
    };
    db.collection("players").onSnapshot(function (snap) {
      if (DB !== db) return;
      takePlayers(snap);
      if (!snap.metadata || !snap.metadata.fromCache) { S.confirmed = true; S.slow = false; settle(); }
      S.conn = "ok";
      render();
    }, function (e) { if (DB === db) failed(e); });
    db.collection("resolutions").onSnapshot(function (snap) {
      if (DB !== db) return;
      var next = {};
      snap.docs.forEach(function (doc) { if (doc.exists) next[doc.id] = LI.normCustom(doc.id, doc.data()); });
      D.live.customs = next;
      render(); refreshResList();
    }, function () {});
  }

  /* ---------- the two big moments ---------- */
  function perfectDay(pid, idx) {
    var date = LI.dayKey(idx), d = S.demo ? D.demo : D.live, p = d.players[pid];
    if (!p) return;
    var patch = { days: {} }; patch.days[date] = { h: LI.pick(LI.HYPES), ha: false };
    patchPlayer(pid, patch);
    FX.sfx.perfect(); FX.confetti(2);
    FX.stamp("win", "Perfect day", p.name + " / " + LI.fmtDay(idx), 2600);
  }
  function slipped(pid, idx, rid, resName) {
    FX.sfx.fail(); FX.shake(); FX.rain(1.7);
    FX.stamp("fail", "Took the L", resName, 1900);
    setTimeout(function () {
      var d = S.demo ? D.demo : D.live, p = d.players[pid], date = LI.dayKey(idx), mk = p && p.marks[date] && p.marks[date][rid];
      if (DLG || !mk || mk.v !== -1) return;
      showDlg("note", { pid: pid, date: date, rid: rid, text: mk.n || "" });
    }, 1750);
  }
  function newBadges(before, after) {
    var got = after.badges.filter(function (b) { return before.badges.indexOf(b) < 0; });
    if (!got.length) return;
    setTimeout(function () {
      got.forEach(function (id) {
        var b = LI.BADGES.filter(function (x) { return x.id === id; })[0];
        toast("Badge earned: " + b.emo + " " + b.name);
      });
      FX.sfx.badge();
    }, 1400);
  }

  /* ---------- taps ---------- */
  ACT.mark = function (d, el) {
    var c = ctx();
    if (!c.me || !c.canLog || c.sel < 0 || !c.catMap[d.rid]) return;
    var rid = d.rid, v = d.v === "1" ? 1 : -1, date = LI.dayKey(c.sel), pid = c.me.id;
    var cur = c.me.marks[date] && c.me.marks[date][rid] ? c.me.marks[date][rid].v : 0, nv = cur === v ? 0 : v;
    var before = c.stats[pid], at = frozenRect(el);
    var patch = { marks: {} }; patch.marks[date] = {};
    patch.marks[date][rid] = { v: nv, t: S.demo ? c.now : Date.now(), n: "", r: nv === -1 ? LI.pick(LI.ROASTS) : "", ra: false };
    S.just = nv ? { rid: rid, v: nv, until: Date.now() + 700 } : null;
    patchPlayer(pid, patch);
    var after = ctx().stats[pid];
    if (nv === 1) {
      FX.starBurst(at, 12); FX.letterBurst(at, "W", 6, true);
      if (after.days[c.sel].st === "perfect" && before.days[c.sel].st !== "perfect") perfectDay(pid, c.sel);
      else FX.sfx.star();
      newBadges(before, after);
    } else if (nv === -1) { FX.letterBurst(at, "L", 6, false); slipped(pid, c.sel, rid, c.catMap[rid].name); }
  };

  ACT["all-clean"] = function () {
    var c = ctx();
    if (!c.me || !c.canLog || c.sel < 0) return;
    var date = LI.dayKey(c.sel), pid = c.me.id, before = c.stats[pid], m = c.me.marks[date] || {}, n = 0;
    var patch = { marks: {} }; patch.marks[date] = {};
    before.rids.forEach(function (rid) {
      if (!m[rid] || !m[rid].v) { patch.marks[date][rid] = { v: 1, t: S.demo ? c.now : Date.now(), n: "", r: "", ra: false }; n++; }
    });
    if (!n) return;
    var spots = Array.prototype.map.call(document.querySelectorAll("#day .mark.star"), frozenRect);
    S.just = { all: true, v: 1, until: Date.now() + 700 };
    patchPlayer(pid, patch);
    spots.forEach(function (s) { FX.starBurst(s, 6); FX.letterBurst(s, "W", 3, true); });
    var after = ctx().stats[pid];
    if (after.days[c.sel].st === "perfect") perfectDay(pid, c.sel); else FX.sfx.star();
    newBadges(before, after);
  };

  ACT.note = function (d) {
    var c = ctx();
    if (!c.me || !c.canLog || c.sel < 0) return;
    var date = LI.dayKey(c.sel), mk = c.me.marks[date] && c.me.marks[date][d.rid];
    if (mk && mk.v === -1) showDlg("note", { pid: c.me.id, date: date, rid: d.rid, text: mk.n || "" });
  };
  ACT["note-skip"] = function () { if (DLG && DLG.type === "note") closeDlg(); };

  ACT.react = function (d, el) {
    var c = ctx();
    if (!c.me || !c.canLog || !c.players[d.pid] || c.me.id === d.pid) return;
    var r = LI.REACTIONS.filter(function (x) { return x.id === d.type; })[0];
    if (!r) return;
    var key = LI.safeKey(d.pid), cur = c.me.rx[d.date] ? c.me.rx[d.date][key] : "", nv = cur === d.type ? "" : d.type, at = frozenRect(el);
    var patch = { rx: {} }; patch.rx[d.date] = {}; patch.rx[d.date][key] = nv;
    patchPlayer(c.me.id, patch);
    if (nv) { FX.emojiBurst(at, r.emo, 7); if (nv === "tomato") FX.sfx.splat(); else FX.sfx.pop(); }
  };
  ACT.vote = function (d) {
    var c = ctx();
    if (!c.me || !c.canLog || !c.players[d.pid] || c.me.id === d.pid) return;
    var key = LI.safeKey(d.pid), v = d.v === "1" ? 1 : -1, cur = 0;
    if (c.me.xv[d.date] && c.me.xv[d.date][key]) cur = c.me.xv[d.date][key][d.rid] || 0;
    var patch = { xv: {} }; patch.xv[d.date] = {}; patch.xv[d.date][key] = {}; patch.xv[d.date][key][d.rid] = cur === v ? 0 : v;
    patchPlayer(c.me.id, patch);
    FX.sfx.pop();
  };

  ACT.sort = function (d) { S.ui.sort = d.sort === "stars" || d.sort === "streak" ? d.sort : "rate"; render(); };
  ACT.week = function (d) { S.ui.week = Math.max(0, Math.min(3, parseInt(d.w, 10) || 0)); render(); };
  ACT["day-prev"] = function () { var c = ctx(); if (c.sel > 0) { S.ui.day = c.sel - 1; render(); } };
  ACT["day-next"] = function () { var c = ctx(); if (c.sel < c.max) { S.ui.day = c.sel + 1; render(); } };
  ACT["day-today"] = function () { S.ui.day = null; render(); };
  ACT["goto-day"] = function (d) {
    var c = ctx(), i = parseInt(d.i, 10);
    if (!(i >= 0 && i <= c.max)) return;
    S.ui.day = i; render();
    try { $("day").scrollIntoView({ behavior: FX.reduced() ? "auto" : "smooth", block: "center" }); } catch (e) { /* older browsers */ }
  };
  ACT.mute = function () {
    FX.muted = !FX.muted; store.set("li.muted", FX.muted ? "1" : "0");
    render();
    if (!FX.muted) FX.sfx.pop();
  };
  ACT.demo = function () {
    D.demo = LI.demo(); S.demo = true; S.ui.day = null; S.ui.week = null;
    render();
    try { window.scrollTo({ top: 0, behavior: FX.reduced() ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, 0); }
  };
  ACT["demo-exit"] = function () { S.demo = false; D.demo = null; S.ui.day = null; S.ui.week = null; render(); };
  ACT.badges = function () { showDlg("badges", {}); };
  ACT.join = function () { openJoin("join"); };
  ACT.edit = function () { openJoin("edit"); };
  ACT["add-player"] = function () { openJoin("add"); };
  ACT.claim = function (d) {
    if (S.demo || !D.live.players[d.pid]) return;
    remember(d.pid); S.actAs = d.pid; store.set("li.actor", d.pid);
    closeDlg(); render();
    toast("Welcome back, " + D.live.players[d.pid].name + ".");
  };
  ACT["dlg-close"] = function () { closeDlg(); };

  ACT["remove-player"] = function (d) {
    var c = ctx();
    if (!c.canRemove || !c.players[d.pid]) return;
    if (!arm("rm:" + d.pid)) { render(); return; }
    delete D.live.players[d.pid];
    pickActor(); render();
    write("players/" + d.pid, "delete").then(function (ok) { if (ok) toast("Removed from the board."); });
  };
  ACT.leave = function (d, el) {
    if (!DLG || DLG.type !== "join" || DLG.draft.mode !== "edit") return;
    if (!armEl(el, "Tap again to leave for good")) return;
    var pid = DLG.draft.pid, data = S.demo ? D.demo : D.live;
    closeDlg();
    delete data.players[pid];
    pickActor(); render();
    write("players/" + pid, "delete").then(function (ok) { if (ok) toast("You are off the board."); });
  };

  ACT["custom-add"] = function () {
    if (!DLG || DLG.type !== "join") return;
    var d = DLG.draft, name = LI.str(d.cname, 32), err = $("f-err"), c = ctx();
    if (!name) { err.textContent = "Name your resolution first."; $("f-cname").focus(); return; }
    if (c.cat.length >= 16) { err.textContent = "The board is at its limit of 16 resolutions."; return; }
    var id = LI.rid("x"), body = { name: name, emo: LI.EMOJI.indexOf(d.cemo) >= 0 ? d.cemo : LI.EMOJI[0], by: d.pid || S.actAs || "", t: Date.now() };
    (S.demo ? D.demo : D.live).customs[id] = LI.normCustom(id, body);
    d.res[id] = { on: true, w: 0 }; d.cname = ""; $("f-cname").value = ""; err.textContent = "";
    write("resolutions/" + id, "set", body);
    render(); refreshResList(true);
  };
  ACT["custom-del"] = function (d, el) {
    if (!DLG || DLG.type !== "join") return;
    if (!armEl(el, "Tap again")) return;
    var data = S.demo ? D.demo : D.live;
    if (!data.customs[d.rid]) return;
    delete data.customs[d.rid]; delete DLG.draft.res[d.rid];
    write("resolutions/" + d.rid, "delete");
    render(); refreshResList(true);
  };

  /* ---------- dialogs ---------- */
  function showDlg(type, draft) {
    var dlg = $("dlg"), c = ctx();
    DLG = { type: type, draft: draft };
    dlg.innerHTML = type === "join" ? V.joinDlg(c, draft) : type === "note" ? V.noteDlg(c, draft) : V.badgesDlg(c);
    if (!dlg.open) { try { dlg.showModal(); } catch (e) { dlg.setAttribute("open", ""); } }
    var first = dlg.querySelector(type === "join" ? "#f-name" : type === "note" ? "#n-text" : "[data-act='dlg-close']");
    if (first) first.focus();
  }
  function closeDlg() {
    var dlg = $("dlg");
    DLG = null;
    if (dlg.open) { try { dlg.close(); } catch (e) { dlg.removeAttribute("open"); } }
    dlg.innerHTML = "";
  }
  function refreshResList(force) {
    var box = $("f-res-list");
    if (!DLG || DLG.type !== "join" || !box) return;
    if (!force && box.contains(document.activeElement)) return;
    box.innerHTML = V.resList(ctx(), DLG.draft);
  }
  function openJoin(mode) {
    var c = ctx();
    var draft = { mode: mode, pid: "", name: "", hue: Math.floor(Math.random() * LI.HUES.length), res: {}, cemo: LI.EMOJI[0], cname: "" };
    if (mode === "edit") {
      if (!c.me) return;
      draft.pid = c.me.id; draft.name = c.me.name; draft.hue = c.me.hue;
    } else if (!(mode === "add" ? c.canAdd : c.canJoin)) return;
    c.cat.forEach(function (r) {
      var x = mode === "edit" ? c.me.res[r.id] : null;
      draft.res[r.id] = { on: !!(x && x.on), w: x ? x.w : r.w };
    });
    showDlg("join", draft);
  }
  function clampW(v) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(0, Math.min(9999, v)) : 0; }

  function submitJoin() {
    var d = DLG.draft, c = ctx(), name = LI.str(d.name, 24), err = $("f-err"), res = {}, any = false;
    c.cat.forEach(function (r) {
      var x = d.res[r.id] || { on: false, w: r.w };
      res[r.id] = { on: !!x.on, w: clampW(x.w) };
      if (x.on) any = true;
    });
    if (!name) { err.textContent = "Add a name so the board knows who this is."; $("f-name").focus(); return; }
    if (!any) { err.textContent = "Pick at least one resolution."; return; }
    if (d.mode === "edit") {
      patchPlayer(d.pid, { name: name, hue: d.hue, res: res }).then(function (ok) { if (ok) toast("Saved."); });
      closeDlg();
      return;
    }
    if (S.demo) { closeDlg(); return; }
    var managed = d.mode === "add", pid = LI.rid(managed ? "m" : "g");
    var body = { name: name, hue: d.hue, res: res, marks: {}, days: {}, rx: {}, xv: {}, joined: Date.now(), managed: managed, by: managed ? (S.actAs || "") : "" };
    D.live.players[pid] = LI.normPlayer(pid, body);
    remember(pid); S.actAs = pid; store.set("li.actor", pid);
    closeDlg(); render();
    write("players/" + pid, "set", body).then(function (ok) {
      if (!ok) return;
      toast(managed ? name + " is on the board." : c.phase === "pre" ? "You are in. Logging opens January 3." : "You are in. Log today's Ws and Ls.");
      if (!managed) { FX.sfx.badge(); FX.confetti(1); }
    });
  }
  function submitNote() {
    var x = DLG.draft, text = LI.str(x.text, 140);
    var patch = { marks: {} }; patch.marks[x.date] = {}; patch.marks[x.date][x.rid] = { n: text };
    closeDlg();
    var d = S.demo ? D.demo : D.live, mk = d.players[x.pid] && d.players[x.pid].marks[x.date] && d.players[x.pid].marks[x.date][x.rid];
    if (!mk || mk.v !== -1) return;
    patchPlayer(x.pid, patch);
  }

  /* ---------- January Wrapped ---------- */
  function wrapGo(i, instant) {
    var track = $("wr-track");
    if (!track) return;
    var n = track.children.length;
    i = Math.max(0, Math.min(n - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: instant || FX.reduced() ? "auto" : "smooth" });
  }
  function wrapAt() { var t = $("wr-track"); return t && t.clientWidth ? Math.round(t.scrollLeft / t.clientWidth) : 0; }
  ACT.wrapped = function (d) {
    var c = ctx(), dlg = $("dlg-wrap");
    if (!c.wrapOpen || !c.players[d.pid]) return;
    dlg.innerHTML = V.wrapDlg(c, d.pid);
    if (!dlg.open) { try { dlg.showModal(); } catch (e) { dlg.setAttribute("open", ""); } }
    var track = $("wr-track");
    track.addEventListener("scroll", function () {
      var at = wrapAt();
      Array.prototype.forEach.call(dlg.querySelectorAll(".wr-dots button"), function (b, i) { b.classList.toggle("on", i === at); });
    }, { passive: true });
    var next = dlg.querySelector('[data-act="wrap-next"]');
    if (next) next.focus();
    FX.sfx.badge();
  };
  ACT["wrap-close"] = function () { var dlg = $("dlg-wrap"); if (dlg.open) dlg.close(); dlg.innerHTML = ""; };
  ACT["wrap-prev"] = function () { wrapGo(wrapAt() - 1); };
  ACT["wrap-next"] = function () { wrapGo(wrapAt() + 1); };
  ACT["wrap-go"] = function (d) { wrapGo(parseInt(d.i, 10) || 0); };

  /* ---------- wiring ---------- */
  function bind() {
    document.addEventListener("click", function (e) {
      var el = e.target.closest ? e.target.closest("[data-act]") : null;
      if (el && !el.disabled) { var fn = ACT[el.getAttribute("data-act")]; if (fn) fn(el.dataset, el, e); return; }
      if (e.target === $("dlg")) ACT["dlg-close"]();
      else if (e.target === $("dlg-wrap")) ACT["wrap-close"]();
    });
    document.addEventListener("change", function (e) {
      if (e.target.id !== "actor-sel") return;
      S.actAs = e.target.value; store.set("li.actor", S.actAs); S.ui.day = null; render();
    });
    document.addEventListener("submit", function (e) {
      if (e.target.id !== "key-form") return;
      e.preventDefault();
      var raw = ($("key-in").value || "").trim(), m = /k=([A-Za-z0-9]{6,40})/.exec(raw), key = m ? m[1] : raw;
      if (!KEY.test(key)) { toast("That does not look like a board code. It is the letters and numbers after k= in the link."); return; }
      store.set("li.key", key);
      try { window.history.replaceState(null, "", "#k=" + key); } catch (err) { /* the code is saved either way */ }
      connect();
    });
    window.addEventListener("hashchange", function () {
      var had = store.get("li.key"), key = readLink();
      if (key && key !== had) window.location.reload();
    });
    var dlg = $("dlg");
    var sync = function (e) {
      if (!DLG) return;
      var t = e.target, d = DLG.draft;
      if (t.id === "f-name") d.name = t.value;
      else if (t.name === "f-hue") d.hue = Math.max(0, Math.min(7, parseInt(t.value, 10) || 0));
      else if (t.dataset && t.dataset.res) {
        d.res[t.dataset.res] = d.res[t.dataset.res] || { on: false, w: 0 };
        d.res[t.dataset.res].on = t.checked;
        var row = t.closest(".pick"); if (row) row.classList.toggle("on", t.checked);
      } else if (t.dataset && t.dataset.w) {
        d.res[t.dataset.w] = d.res[t.dataset.w] || { on: false, w: 0 };
        d.res[t.dataset.w].w = clampW(t.value);
      } else if (t.id === "f-cemo") d.cemo = t.value;
      else if (t.id === "f-cname") d.cname = t.value;
      else if (t.id === "n-text") d.text = t.value;
    };
    dlg.addEventListener("input", sync);
    dlg.addEventListener("change", sync);
    dlg.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!DLG) return;
      if (DLG.type === "join") submitJoin(); else if (DLG.type === "note") submitNote();
    });
    dlg.addEventListener("close", function () { if (!dlg.open) { DLG = null; dlg.innerHTML = ""; } });
    dlg.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && e.target.id === "f-cname") { e.preventDefault(); ACT["custom-add"](); }
    });
    var wrap = $("dlg-wrap");
    wrap.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); wrapGo(wrapAt() + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); wrapGo(wrapAt() - 1); }
    });
    wrap.addEventListener("close", function () { wrap.innerHTML = ""; });
  }

  FX.muted = store.get("li.muted") === "1";
  bind();
  render();
  connect();
})();
