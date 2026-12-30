/* Locked In: every piece of markup, built from a context object `c`. Strings from the shared store always go through esc(). */
(function () {
  "use strict";
  var LI = window.LI, V = (LI.views = {});

  var esc = (LI.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; });
  });
  var pct = function (r) { return r === null ? "–" : String(Math.round(r * 100)); };
  var money = function (n) { return "$" + Math.round(n).toLocaleString("en-US"); };
  var plural = function (n, one, many) { return n + " " + (n === 1 ? one : many); };
  var col = function (i) { return i + Math.floor(i / 7) + 1; };

  var svg = function (body, extra) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + ">" + body + "</svg>";
  };
  var I = (LI.icons = {
    left: svg('<polyline points="15 18 9 12 15 6"/>'),
    right: svg('<polyline points="9 18 15 12 9 6"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    x: svg('<path d="M18 6L6 18M6 6l12 12"/>'),
    vol: svg('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"/>'),
    mute: svg('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>')
  });

  function initials(name) {
    var w = name.trim().split(/\s+/).filter(Boolean);
    var a = w[0] ? Array.from(w[0])[0] : "?", b = w[1] ? Array.from(w[1])[0] : "";
    return (a + b).toUpperCase();
  }
  function av(p, s, cls) {
    var mood = s && s.mood ? '<span class="av-mood" aria-hidden="true">' + (s.mood === "fire" ? "🔥" : "🌧️") + "</span>" : "";
    return '<span class="av ' + (cls || "") + (s && s.mood ? " av-" + s.mood : "") + '" style="--h:' + LI.HUES[p.hue] + '">' + esc(initials(p.name)) + mood + "</span>";
  }
  function resName(c, rid) { var r = c.catMap[rid]; return r ? r.emo + " " + esc(r.name) : "Removed resolution"; }

  /* ---------- header, banner, hero ---------- */
  V.hdr = function (c) {
    var m = LI.fx.muted;
    var h = '<button class="icon-btn" data-act="mute" data-fid="mute" aria-pressed="' + (m ? "true" : "false") + '" aria-label="' + (m ? "Turn sound on" : "Turn sound off") + '" title="' + (m ? "Sound is off" : "Sound is on") + '">' + (m ? I.mute : I.vol) + "</button>";
    h += c.S.demo ? '<button class="btn ghost" data-act="demo-exit" data-fid="demo">Exit demo</button>'
      : '<button class="btn ghost" data-act="demo" data-fid="demo">Try the demo</button>';
    if (!c.S.demo && c.me) h += '<button class="me-btn" data-act="edit" data-fid="me" aria-label="Edit profile for ' + esc(c.me.name) + '">' + av(c.me, c.stats[c.me.id], "av-s") + "<span>" + esc(c.me.name) + "</span></button>";
    if (c.canJoin) h += '<button class="btn gold" data-act="join" data-fid="join">Join the board</button>';
    return h;
  };

  V.banner = function (c) {
    var S = c.S;
    var keyForm = '<form class="key-form" id="key-form" novalidate><label class="sr" for="key-in">Board code</label><input class="in" id="key-in" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="Board code or the full link"><button type="submit" class="btn gold sm">Open the board</button></form>';
    if (S.demo) return '<p><strong>Demo.</strong> These players are made up and nothing you tap here is saved. Tap a W and an L to see what happens.</p><button class="btn ghost sm" data-act="demo-exit">Exit demo</button>';
    if (S.conn === "boot" || S.conn === "connecting") return "<p>Connecting to the board…</p>";
    if (S.conn === "slow") return "<p>Still connecting. The board will fill in as soon as the connection comes back.</p>";
    if (S.conn === "nokey") return "<p><strong>This board needs its invite link.</strong> Open the full link you were sent, or paste the board code from the end of it.</p>" + keyForm;
    if (S.conn === "badkey") return "<p><strong>That code does not open this board.</strong> Open the full link you were sent, or paste the code again.</p>" + keyForm;
    if (S.conn === "none") return '<p><strong>The board is not connected to its database yet.</strong> You can look around in the demo for now.</p><button class="btn gold sm" data-act="demo">Try the demo</button>';
    if (S.conn === "error") return "<p><strong>The board lost its connection.</strong> Reload the page to reconnect.</p>";
    if (S.conn === "ok" && !S.confirmed) return S.slow ? "<p><strong>Still trying to reach the board.</strong> Check your connection. It fills in by itself once it is back.</p>" : "<p>Connecting to the board…</p>";
    return "";
  };

  V.count = function (c) {
    var n = Object.keys(c.players).length, who = n ? " <span>/</span> " + plural(n, "player", "players") : "";
    var big = function (label, num, of) {
      return '<div class="count-big"><span class="count-label">' + label + '</span><span class="count-num">' + num + '</span><span class="count-of">' + of + "</span></div>";
    };
    if (c.phase === "pre") {
      var d = -c.todayRaw;
      return '<p class="eyebrow">Starts Sunday, January 3' + who + "</p>" + big("Starts in", d, d === 1 ? "day" : "days");
    }
    if (c.phase === "live") return '<p class="eyebrow">' + LI.fmtDay(c.today, true) + who + "</p>" + big("Day", c.today + 1, "/ 29");
    return '<p class="eyebrow">January 3 to 31, 2027' + who + "</p>" + big("Final", 29, "/ 29");
  };

  V.tally = function (c) {
    var stars = 0, fails = 0, saved = 0;
    Object.keys(c.stats).forEach(function (k) { stars += c.stats[k].stars; fails += c.stats[k].fails; saved += c.stats[k].saved; });
    var rate = stars + fails ? stars / (stars + fails) : null;
    return '<div class="t"><dt>Wins</dt><dd class="gold">' + stars.toLocaleString("en-US") + "</dd></div>" +
      '<div class="t"><dt>Losses</dt><dd class="red">' + fails.toLocaleString("en-US") + "</dd></div>" +
      '<div class="t"><dt>Win rate</dt><dd>' + pct(rate) + (rate === null ? "" : "<small>%</small>") + "</dd></div>" +
      '<div class="t"><dt>Saved, est.</dt><dd>' + money(saved) + "</dd></div>";
  };

  V.track = function (c) {
    var h = "", ids = Object.keys(c.stats);
    for (var i = 0; i < LI.DAYS; i++) {
      var s = 0, f = 0;
      if (i <= c.max) ids.forEach(function (k) { var d = c.stats[k].days[i]; if (d) { s += d.s; f += d.f; } });
      var cls = "tk" + (i > c.max ? " fu" : s + f ? " on" : "") + (i === c.today ? " td" : "");
      var tip = LI.fmtDay(i) + (i > c.max ? "" : ": " + plural(s, "W", "Ws") + ", " + plural(f, "L", "Ls"));
      h += '<div class="' + cls + '" style="grid-column:' + col(i) + '" title="' + tip + '">' + (s + f ? '<i style="height:' + Math.round(100 * s / (s + f)) + '%"></i>' : "") + "</div>";
    }
    [0, 7, 14, 21, 28].forEach(function (i) { h += '<span class="tk-l" style="grid-column:' + col(i) + '">' + LI.dayDate(i).getDate() + "</span>"; });
    return h;
  };

  V.locks = function (c) {
    return c.cat.map(function (r) {
      var n = 0;
      Object.keys(c.players).forEach(function (k) { if (c.players[k].res[r.id] && c.players[k].res[r.id].on) n++; });
      return '<li><span class="lk-e" aria-hidden="true">' + r.emo + "</span>" + esc(r.name) + (n ? '<em>' + n + " in</em>" : "") + "</li>";
    }).join("");
  };

  /* ---------- your day ---------- */
  V.day = function (c) {
    var S = c.S, h = '<div class="sec-head"><h2>Your day</h2>';
    if (c.actors.length > 1) {
      h += '<label class="actor" for="actor-sel">Logging for <select id="actor-sel" data-fid="actor">';
      c.actors.forEach(function (id) { h += '<option value="' + esc(id) + '"' + (c.me && c.me.id === id ? " selected" : "") + ">" + esc(c.players[id].name) + "</option>"; });
      h += "</select></label>";
    }
    h += "</div>";

    if (!c.me) {
      if (!S.demo && S.conn !== "ok") {
        return h + '<p class="lead">Each day you log a W or an L for every resolution you picked. The demo shows what three weeks of that looks like.</p><div class="cta-row"><button class="btn gold" data-act="demo">Try the demo</button></div>';
      }
      if (c.canJoin) {
        return h + '<p class="lead">Pick your resolutions, then check in once a day: a W for each one you kept, an L for each one you did not.</p><div class="cta-row"><button class="btn gold" data-act="join" data-fid="join2">Join the board</button></div>';
      }
      return h + '<p class="lead">' + (S.idReady && S.confirmed ? "You are watching from the stands. Players check in here once a day." : "Loading your spot on the board…") + "</p>";
    }

    var s = c.stats[c.me.id];
    if (!s.rids.length) {
      return h + '<p class="lead">You have not picked any resolutions yet.</p><div class="cta-row"><button class="btn gold" data-act="edit">Pick resolutions</button></div>';
    }
    if (c.phase === "pre") {
      h += '<p class="lead">Logging opens Sunday, January 3. You are locked in for:</p><ul class="pre-list">';
      s.rids.forEach(function (rid) { h += "<li>" + resName(c, rid) + "</li>"; });
      return h + '</ul><div class="cta-row"><button class="btn ghost" data-act="edit">Change my resolutions</button></div>';
    }

    var i = c.sel, date = LI.dayKey(i), m = c.me.marks[date] || {}, done = 0, bad = 0;
    h += '<div class="day-nav"><button class="icon-btn" data-act="day-prev" data-fid="dprev" aria-label="Previous day"' + (i <= 0 ? " disabled" : "") + ">" + I.left + "</button>";
    h += '<div class="day-label"><strong>' + LI.fmtDay(i, true) + "</strong>" + (i === c.today ? '<span class="tag gold">Today</span>' : '<span class="tag">Backfilling</span>') + "</div>";
    h += '<button class="icon-btn" data-act="day-next" data-fid="dnext" aria-label="Next day"' + (i >= c.max ? " disabled" : "") + ">" + I.right + "</button></div>";

    var just = c.S.just && c.S.just.until > Date.now() ? c.S.just : null;
    var jc = function (rid, v) { return just && just.v === v && (just.all || just.rid === rid) ? " just" : ""; };
    h += '<ul class="rows">';
    s.rids.forEach(function (rid) {
      var mk = m[rid], v = mk ? mk.v : 0, r = c.catMap[rid], run = s.per[rid].cur;
      if (v) done++;
      if (v === -1) bad++;
      h += '<li class="row' + (v === 1 ? " is-star" : v === -1 ? " is-fail" : "") + '"><span class="r-emo" aria-hidden="true">' + r.emo + '</span><div class="r-main"><div class="r-name">' + esc(r.name) + "</div>";
      var sub = "";
      if (v === -1) {
        if (mk.n) sub += '<span class="r-note">“' + esc(mk.n) + "”</span>";
        if (c.canLog) sub += '<button class="link" data-act="note" data-rid="' + esc(rid) + '" data-fid="note-' + esc(rid) + '">' + (mk.n ? "Edit excuse" : "Add an excuse") + "</button>";
        if (mk.r) sub += '<span class="r-roast">' + esc(mk.r) + "</span>";
      } else if (run >= 2) sub += '<span class="r-run">' + run + " Ws in a row</span>";
      if (sub) h += '<div class="r-sub">' + sub + "</div>";
      h += '</div><div class="r-btns">';
      h += '<button class="mark star' + (v === 1 ? jc(rid, 1) : "") + '" data-act="mark" data-rid="' + esc(rid) + '" data-v="1" data-fid="s-' + esc(rid) + '" aria-pressed="' + (v === 1) + '" aria-label="W, kept it: ' + esc(r.name) + '"' + (c.canLog ? "" : " disabled") + '><span class="mk" aria-hidden="true">W</span></button>';
      h += '<button class="mark down' + (v === -1 ? jc(rid, -1) : "") + '" data-act="mark" data-rid="' + esc(rid) + '" data-v="-1" data-fid="f-' + esc(rid) + '" aria-pressed="' + (v === -1) + '" aria-label="L, slipped: ' + esc(r.name) + '"' + (c.canLog ? "" : " disabled") + '><span class="mk" aria-hidden="true">L</span></button>';
      h += "</div></li>";
    });
    h += "</ul>";

    var n = s.rids.length, hype = c.me.days[date] && c.me.days[date].h;
    h += '<div class="day-foot">';
    if (done === n && !bad) h += '<p class="verdict win"><strong>Perfect day.</strong> ' + (hype ? esc(hype) : "Every resolution kept.") + "</p>";
    else if (done === n) h += '<p class="verdict lose"><strong>' + plural(bad, "L", "Ls") + " taken.</strong> Fresh start tomorrow.</p>";
    else {
      h += '<p class="verdict">' + done + " of " + n + " logged</p>";
      if (c.canLog && !bad) h += '<button class="btn gold" data-act="all-clean" data-fid="allclean">' + (done ? "W the rest" : "All Ws today") + "</button>";
    }
    if (i !== c.today && c.phase === "live") h += '<button class="link" data-act="day-today">Back to today</button>';
    return h + "</div>";
  };

  /* ---------- reactions and excuse votes ---------- */
  function rxHTML(c, pid, date, only) {
    var rx = LI.reactionsFor(c.players, pid, date), mine = c.me && c.me.rx[date] ? c.me.rx[date][LI.safeKey(pid)] : "";
    var can = c.canLog && c.me && c.me.id !== pid, h = "";
    LI.REACTIONS.forEach(function (r) {
      if (only && r.id !== only) return;
      var n = rx[r.id].length;
      if (can) h += '<button class="rx' + (mine === r.id ? " on" : "") + '" data-act="react" data-pid="' + esc(pid) + '" data-date="' + date + '" data-type="' + r.id + '" data-fid="rx-' + esc(pid) + date + r.id + (only ? "w" : "") + '" aria-pressed="' + (mine === r.id) + '" aria-label="' + r.label + ", " + n + '">' + r.emo + (n ? "<b>" + n + "</b>" : "") + "</button>";
      else if (n) h += '<span class="rx still" title="' + r.label + '">' + r.emo + "<b>" + n + "</b></span>";
    });
    return h;
  }
  function voteHTML(c, pid, date, rid) {
    var v = LI.votesFor(c.players, pid, date, rid), a = v.valid.length, b = v.weak.length;
    var mine = 0, key = LI.safeKey(pid);
    if (c.me && c.me.xv[date] && c.me.xv[date][key]) mine = c.me.xv[date][key][rid] || 0;
    var can = c.canLog && c.me && c.me.id !== pid, h = '<span class="votes">';
    var base = ' data-act="vote" data-pid="' + esc(pid) + '" data-date="' + date + '" data-rid="' + esc(rid) + '"';
    if (can) {
      h += '<button class="vote ok' + (mine === 1 ? " on" : "") + '"' + base + ' data-v="1" data-fid="v1-' + esc(pid) + date + esc(rid) + '" aria-pressed="' + (mine === 1) + '">Valid<b>' + a + "</b></button>";
      h += '<button class="vote no' + (mine === -1 ? " on" : "") + '"' + base + ' data-v="-1" data-fid="v0-' + esc(pid) + date + esc(rid) + '" aria-pressed="' + (mine === -1) + '">Weak<b>' + b + "</b></button>";
    } else if (a + b) h += '<span class="vote still">Valid<b>' + a + '</b></span><span class="vote still">Weak<b>' + b + "</b></span>";
    if (a + b >= 2) h += '<span class="ruling ' + (a > b ? "ok" : b > a ? "no" : "") + '">' + (a > b ? "Ruled valid" : b > a ? "Ruled weak" : "Split jury") + "</span>";
    return h + "</span>";
  }

  /* ---------- wall of shame ---------- */
  V.wall = function (c) {
    var h = '<div class="sec-head"><h2>Wall of shame</h2>';
    if (c.phase === "pre") return h + '</div><p class="empty">Opens January 3. Every L gets pinned here with its excuse, and everyone else gets to judge it.</p>';
    var idx = c.max, list = LI.wall(c.players, c.cat, idx), label = c.phase === "live" ? "Today" : LI.fmtShort(idx);
    if (!list.length && idx > 0) { list = LI.wall(c.players, c.cat, idx - 1); if (list.length) label = c.phase === "live" ? "Yesterday" : LI.fmtShort(idx - 1); }
    h += '<span class="sec-note">' + label + "</span></div>";
    if (!list.length) return h + '<p class="empty">No Ls on the wall. Either everyone is locked in or nobody has logged yet.</p>';
    h += '<ul class="shames">';
    list.slice(0, 6).forEach(function (e) {
      var p = c.players[e.pid];
      h += '<li class="shame"><div class="sh-head">' + av(p, c.stats[e.pid], "av-s") + "<div><strong>" + esc(p.name) + '</strong> took an L on <span class="sh-res">' + resName(c, e.rid) + "</span></div></div>";
      h += e.n ? "<blockquote>“" + esc(e.n) + "”</blockquote>" : '<p class="sh-none">No excuse offered.</p>';
      if (e.r) h += '<p class="roast">' + esc(e.r) + "</p>";
      h += '<div class="sh-foot">' + (e.n ? voteHTML(c, e.pid, e.date, e.rid) : "") + rxHTML(c, e.pid, e.date, "tomato") + "</div></li>";
    });
    return h + "</ul>" + (list.length > 6 ? '<p class="sec-more">And ' + (list.length - 6) + " more in the feed.</p>" : "");
  };

  /* ---------- standings ---------- */
  V.stand = function (c) {
    var sort = c.S.ui.sort, ids = Object.keys(c.players);
    var h = '<div class="sec-head"><h2>Standings</h2><div class="seg" role="group" aria-label="Rank by">';
    [["rate", "Win rate"], ["stars", "Ws"], ["streak", "Streak"]].forEach(function (o) {
      h += '<button data-act="sort" data-sort="' + o[0] + '" data-fid="sort-' + o[0] + '" aria-pressed="' + (sort === o[0]) + '">' + o[1] + "</button>";
    });
    h += "</div></div>";
    if (!ids.length) return h + '<p class="empty">Nobody has joined yet. The first name on the board goes here.</p>';
    var val = function (k) { var s = c.stats[k]; return sort === "stars" ? s.stars : sort === "streak" ? s.best : s.rate === null ? -1 : s.rate; };
    ids.sort(function (a, b) { return val(b) - val(a) || c.stats[b].stars - c.stats[a].stars || (c.players[a].name < c.players[b].name ? -1 : 1); });
    h += '<ol class="st">';
    ids.forEach(function (k, n) {
      var p = c.players[k], s = c.stats[k];
      var big = sort === "stars" ? s.stars + '<small>wins</small>' : sort === "streak" ? s.best + "<small>days</small>" : pct(s.rate) + (s.rate === null ? "" : "<small>%</small>");
      h += '<li class="st-row' + (c.me && c.me.id === k ? " me" : "") + '"><span class="st-rank">' + (n + 1) + "</span>" + av(p, s) +
        '<div class="st-id"><div class="st-name">' + esc(p.name) + '</div><div class="ttl ttl-' + s.title.tone + '">' + s.title.name + "</div></div>" +
        '<div class="st-num">' + big + '</div><div class="st-meta">' + "<b>" + s.stars + "–" + s.fails + "</b> <span>/</span> best run " + s.best + "</div></li>";
    });
    h += "</ol>";
    var lead = "";
    c.cat.forEach(function (r) {
      var best = null;
      Object.keys(c.players).forEach(function (k) {
        var x = c.stats[k].per[r.id];
        if (!x || !(x.stars + x.fails)) return;
        var rate = x.stars / (x.stars + x.fails);
        if (!best || rate > best.rate || (rate === best.rate && x.stars > best.stars)) best = { k: k, rate: rate, stars: x.stars };
      });
      if (best) lead += "<li><span>" + r.emo + " " + esc(r.name) + "</span><strong>" + esc(c.players[best.k].name) + "</strong><em>" + pct(best.rate) + "%</em></li>";
    });
    if (lead) h += '<h3 class="sub-h">Cleanest by resolution</h3><ul class="leaders">' + lead + "</ul>";
    return h;
  };

  /* ---------- the board ---------- */
  function strip(c, s, rid, mine) {
    var h = '<div class="strip">';
    for (var i = 0; i < LI.DAYS; i++) {
      var v = i <= c.max ? s.per[rid].v[i] : 0;
      var cls = "c " + (i > c.max ? "fu" : v === 1 ? "s" : v === -1 ? "f" : "b") + (i === c.today ? " td" : "");
      var tip = LI.fmtDay(i) + ": " + (i > c.max ? "not yet" : v === 1 ? "W" : v === -1 ? "L" : "not logged");
      if (mine && i <= c.max) h += '<button class="' + cls + '" tabindex="-1" style="grid-column:' + col(i) + '" data-act="goto-day" data-i="' + i + '" title="' + tip + '" aria-label="' + tip + '"></button>';
      else h += '<span class="' + cls + '" style="grid-column:' + col(i) + '" title="' + tip + '"></span>';
    }
    return h + "</div>";
  }

  V.board = function (c) {
    var ids = LI.ranking(c.players, c.stats);
    var h = '<div class="sec-head"><h2>The board</h2><div class="sec-tools"><button class="link" data-act="badges" data-fid="badges">All badges</button>' +
      (c.canAdd ? '<button class="btn ghost sm" data-act="add-player" data-fid="addp">' + I.plus + "Add a player</button>" : "") + "</div></div>";
    if (!ids.length) return h + '<p class="empty">No players yet. Join the board and your card shows up here with a strip of 29 days per resolution.</p>';
    if (c.me) ids = [c.me.id].concat(ids.filter(function (k) { return k !== c.me.id; }));
    h += '<div class="cards">';
    ids.forEach(function (k) {
      var p = c.players[k], s = c.stats[k], mine = !!(c.me && c.me.id === k);
      h += '<article class="pc' + (mine ? " mine" : "") + '"><header class="pc-head">' + av(p, s, "av-l") +
        '<div class="pc-id"><h3>' + esc(p.name) + (mine ? '<span class="you">you</span>' : "") + '</h3><span class="ttl ttl-' + s.title.tone + '">' + s.title.name + "</span></div>" +
        '<div class="pc-rate">' + pct(s.rate) + (s.rate === null ? "" : "<small>%</small>") + "</div></header>";
      h += '<ul class="pc-stats"><li><b class="gold">' + s.stars + "</b>Wins</li><li><b class=\"red\">" + s.fails + "</b>Losses</li><li><b>" + s.cur + "</b>day streak</li><li><b>" + money(s.saved) + "</b>saved</li></ul>";
      if (s.badges.length) {
        h += '<ul class="pc-badges">';
        s.badges.forEach(function (id) { var b = LI.BADGES.filter(function (x) { return x.id === id; })[0]; h += '<li title="' + b.desc + '"><span aria-hidden="true">' + b.emo + "</span>" + b.name + "</li>"; });
        h += "</ul>";
      }
      if (!s.rids.length) h += '<p class="empty sm">No resolutions picked yet.</p>';
      else {
        h += '<div class="pc-res">';
        s.rids.forEach(function (rid) {
          var x = s.per[rid];
          h += '<div class="pr"><div class="pr-name"><span>' + resName(c, rid) + "</span><em>" + x.stars + "–" + x.fails + "</em></div>" + strip(c, s, rid, mine && c.canLog) + "</div>";
        });
        h += "</div>";
      }
      var foot = "";
      if (c.wrapOpen) foot += '<button class="btn ghost sm" data-act="wrapped" data-pid="' + esc(k) + '" data-fid="wr-' + esc(k) + '">January Wrapped</button>';
      else if (mine) foot += '<span class="locked">January Wrapped unlocks on the 31st</span>';
      if (c.canRemove && !mine) foot += '<button class="link danger" data-act="remove-player" data-pid="' + esc(k) + '" data-fid="rm-' + esc(k) + '">' + (c.S.armed === "rm:" + k ? "Tap again to remove" : "Remove") + "</button>";
      if (foot) h += '<footer class="pc-foot">' + foot + "</footer>";
      h += "</article>";
    });
    return h + "</div>";
  };

  /* ---------- sunday awards ---------- */
  V.awards = function (c) {
    var ready = Math.max(0, Math.min(4, Math.floor(c.todayRaw / 7)));
    var h = '<div class="sec-head"><h2>Sunday awards</h2>';
    if (!ready) return h + '</div><p class="empty">First ceremony: ' + LI.fmtDay(7, true) + ". MVP, Most Improved, Best Excuse and Biggest Fumble for the week before.</p>";
    var w = c.S.ui.week; if (w === null || w === undefined || w >= ready || w < 0) w = ready - 1;
    h += '<div class="seg" role="group" aria-label="Week">';
    for (var i = 0; i < ready; i++) h += '<button data-act="week" data-w="' + i + '" data-fid="wk-' + i + '" aria-pressed="' + (i === w) + '">Wk ' + (i + 1) + "</button>";
    h += "</div></div>";
    var a = LI.awards(c.players, c.cat, w, c.max);
    var tile = function (k, win, line) {
      return '<div class="aw"><div class="aw-k">' + k + "</div>" + (win ? '<div class="aw-w">' + av(c.players[win], c.stats[win], "av-s") + "<strong>" + esc(c.players[win].name) + "</strong></div>" : "") + '<div class="aw-d">' + line + "</div></div>";
    };
    h += '<p class="sec-range">' + LI.fmtShort(7 * w) + " to " + LI.fmtShort(7 * w + 6) + '</p><div class="aws">';
    h += tile("MVP", a.mvp && a.mvp.pid, a.mvp ? pct(a.mvp.rate) + "% win rate, " + plural(a.mvp.stars, "W", "Ws") : "Nobody logged enough to win.");
    h += tile("Most improved", a.improved && a.improved.pid, a.improved ? "Up from " + pct(a.improved.from) + "% to " + pct(a.improved.to) + "%" : w === 0 ? "Awarded from week 2." : "Nobody improved on last week.");
    h += tile("Best excuse", a.excuse && a.excuse.pid, a.excuse ? "“" + esc(a.excuse.n) + "” <em>" + a.excuse.valid + " valid, " + a.excuse.weak + " weak</em>" : "No rated excuses this week.");
    h += tile("Biggest fumble", a.fumble && a.fumble.pid, a.fumble ? plural(a.fumble.fails, "L", "Ls") + " in one week" : "A clean week. No fumbles.");
    h += "</div>";
    if (ready < 4) h += '<p class="sec-more">Next ceremony: ' + LI.fmtDay(7 * (ready + 1), true) + ".</p>";
    return h;
  };

  /* ---------- feed ---------- */
  function ago(t, now) {
    var m = Math.max(0, Math.round((now - t) / 6e4));
    if (m < 1) return "just now";
    if (m < 60) return m + "m ago";
    if (m < 1440) return Math.round(m / 60) + "h ago";
    return Math.round(m / 1440) + "d ago";
  }
  V.feed = function (c) {
    var list = LI.feed(c.players, c.cat, c.max, 20), h = '<div class="sec-head"><h2>Feed</h2></div>';
    if (c.phase === "pre") return h + '<p class="empty">Check-ins show up here from January 3. Fire, salute, clown or tomato each other\'s days.</p>';
    if (!list.length) return h + '<p class="empty">No check-ins yet.</p>';
    h += '<ul class="feed">';
    list.forEach(function (e) {
      var p = c.players[e.pid];
      h += '<li class="fd"><div class="fd-head">' + av(p, c.stats[e.pid], "av-s") + '<div class="fd-who"><strong>' + esc(p.name) + "</strong><span>" + LI.fmtDay(e.idx) + (e.t ? " <i>/</i> " + ago(e.t, c.now) : "") + "</span></div>" +
        (e.perfect ? '<span class="tag gold">Perfect day</span>' : "") + "</div>";
      h += '<div class="fd-marks">';
      e.items.forEach(function (it) {
        var r = c.catMap[it.rid];
        h += '<span class="fm ' + (it.v === 1 ? "s" : "f") + '" title="' + esc(r.name) + '"><span aria-hidden="true">' + r.emo + "</span><b aria-hidden=\"true\">" + (it.v === 1 ? "W" : "L") + '</b><span class="sr">' + esc(r.name) + ": " + (it.v === 1 ? "W" : "L") + "</span></span>";
      });
      h += "</div>";
      var hype = e.perfect && p.days[e.date] && p.days[e.date].h;
      if (hype) h += '<p class="hype">' + esc(hype) + "</p>";
      e.items.forEach(function (it) {
        if (it.v !== -1 || !(it.n || it.r)) return;
        h += '<div class="fd-slip">' + (it.n ? "<blockquote>" + c.catMap[it.rid].emo + " “" + esc(it.n) + "”</blockquote>" : "") + (it.r ? '<p class="roast">' + esc(it.r) + "</p>" : "") + (it.n ? voteHTML(c, e.pid, e.date, it.rid) : "") + "</div>";
      });
      var rx = rxHTML(c, e.pid, e.date);
      if (rx) h += '<div class="fd-rx">' + rx + "</div>";
      h += "</li>";
    });
    return h + "</ul>";
  };

  /* ---------- dialogs ---------- */
  V.resList = function (c, draft) {
    var h = "";
    c.cat.forEach(function (r) {
      var d = draft.res[r.id] || { on: false, w: r.w }, id = esc(r.id);
      var canDel = r.custom && (c.S.isOwner || (r.by && c.mine.indexOf(r.by) >= 0) || c.S.demo);
      h += '<div class="pick' + (d.on ? " on" : "") + '"><input type="checkbox" id="f-res-' + id + '" data-res="' + id + '"' + (d.on ? " checked" : "") + '><label for="f-res-' + id + '"><span aria-hidden="true">' + r.emo + "</span>" + esc(r.name) + "</label>" +
        '<span class="pick-w"><label for="f-w-' + id + '">$ a week</label><input type="number" id="f-w-' + id + '" data-w="' + id + '" min="0" max="9999" step="1" inputmode="numeric" value="' + (d.w || 0) + '"></span>' +
        (canDel ? '<button type="button" class="link danger" data-act="custom-del" data-rid="' + id + '">' + (c.S.armed === "cd:" + r.id ? "Tap again" : "Delete") + "</button>" : "") + "</div>";
    });
    return h;
  };

  V.joinDlg = function (c, draft) {
    var title = draft.mode === "edit" ? "Your profile" : draft.mode === "add" ? "Add a player" : "Join the board";
    var h = '<form id="join-form" class="dlg-body" novalidate><div class="dlg-top"><h2>' + title + '</h2><button type="button" class="icon-btn" data-act="dlg-close" aria-label="Close">' + I.x + "</button></div>";
    if (draft.mode === "add") h += '<p class="hint">For someone who is not logging for themselves. You log their days for them from the Your day card.</p>';
    if (draft.mode === "join" && !c.S.uid) {
      var here = Object.keys(c.players).filter(function (k) { return !c.players[k].managed; });
      if (here.length) {
        h += '<fieldset class="fs"><legend>Already on the board?</legend><div class="claim">';
        here.forEach(function (k) { h += '<button type="button" class="btn ghost sm" data-act="claim" data-pid="' + esc(k) + '">' + esc(c.players[k].name) + "</button>"; });
        h += '</div><p class="hint">Tap your name to pick up on this device where you left off.</p></fieldset>';
      }
    }
    h += '<label class="fl" for="f-name">Name</label><input class="in" id="f-name" maxlength="24" autocomplete="off" value="' + esc(draft.name) + '" placeholder="What the board calls you">';
    h += '<fieldset class="fs"><legend>Color</legend><div class="hues">';
    LI.HUES.forEach(function (col2, i) {
      h += '<input type="radio" name="f-hue" id="f-hue-' + i + '" value="' + i + '"' + (draft.hue === i ? " checked" : "") + '><label for="f-hue-' + i + '" style="--h:' + col2 + '"><span class="sr">Color ' + (i + 1) + "</span></label>";
    });
    h += '</div></fieldset><fieldset class="fs"><legend>Resolutions</legend><div id="f-res-list">' + V.resList(c, draft) + "</div>";
    h += '<p class="hint">The weekly amount is what the habit usually costs you. It only feeds the money-saved estimate, so a rough guess is fine.</p></fieldset>';
    h += '<fieldset class="fs"><legend>Add your own</legend><div class="custom"><select class="in" id="f-cemo" aria-label="Icon">';
    LI.EMOJI.forEach(function (e) { h += "<option" + (draft.cemo === e ? " selected" : "") + ">" + e + "</option>"; });
    h += '</select><input class="in" id="f-cname" maxlength="32" autocomplete="off" aria-label="Resolution name" placeholder="In bed by midnight" value="' + esc(draft.cname) + '"><button type="button" class="btn ghost" data-act="custom-add">Add</button></div></fieldset>';
    h += '<p class="err" id="f-err" role="alert"></p><div class="dlg-actions">';
    if (draft.mode === "edit") h += '<button type="button" class="link danger" data-act="leave">' + (c.S.armed === "leave" ? "Tap again to leave for good" : "Leave the board") + "</button>";
    h += '<span class="grow"></span><button type="button" class="btn ghost" data-act="dlg-close">Cancel</button><button type="submit" class="btn gold">' + (draft.mode === "edit" ? "Save" : draft.mode === "add" ? "Add player" : "Join") + "</button></div></form>";
    return h;
  };

  V.noteDlg = function (c, draft) {
    var r = c.catMap[draft.rid];
    return '<form id="note-form" class="dlg-body" novalidate><div class="dlg-top"><h2>Got an excuse?</h2><button type="button" class="icon-btn" data-act="dlg-close" aria-label="Close">' + I.x + "</button></div>" +
      '<p class="hint">' + (r ? r.emo + " " + esc(r.name) : "") + ", " + LI.fmtDay(LI.keyIdx(draft.date)) + ". It goes on the wall of shame and everyone else rules it valid or weak.</p>" +
      '<label class="fl" for="n-text">Your excuse</label><textarea class="in" id="n-text" maxlength="140" rows="3" placeholder="It was raining and the app was right there.">' + esc(draft.text) + "</textarea>" +
      '<div class="dlg-actions"><span class="grow"></span><button type="button" class="btn ghost" data-act="note-skip">No excuse</button><button type="submit" class="btn gold">Post it</button></div></form>';
  };

  V.badgesDlg = function (c) {
    var h = '<div class="dlg-body"><div class="dlg-top"><h2>Badges</h2><button type="button" class="icon-btn" data-act="dlg-close" aria-label="Close">' + I.x + '</button></div><p class="hint">A perfect day means a W on every resolution you picked.</p><ul class="blist">';
    LI.BADGES.forEach(function (b) {
      var who = Object.keys(c.players).filter(function (k) { return c.stats[k].badges.indexOf(b.id) >= 0; }).map(function (k) { return esc(c.players[k].name); });
      h += '<li><span class="b-e" aria-hidden="true">' + b.emo + "</span><div><strong>" + b.name + "</strong><p>" + b.desc + "</p>" + (who.length ? '<p class="b-who">' + who.join(", ") + "</p>" : "") + "</div></li>";
    });
    return h + "</ul></div>";
  };

  V.wrapDlg = function (c, pid) {
    var w = LI.wrapped(pid, c.players, c.cat, c.stats), s = w.stats, sl = [];
    sl.push('<p class="wk">January Wrapped</p><h2 class="wh">' + esc(w.name) + '</h2><p class="ws">29 days, ' + plural(s.rids.length, "resolution", "resolutions") + ". Here is how it went.</p>");
    sl.push('<p class="wk">Wins</p><div class="wn gold">' + s.stars + '</div><p class="ws">' + (s.logged ? "against " + plural(s.fails, "L", "Ls") + ". That is a " + pct(s.rate) + "% win rate." : "Nothing logged yet.") + "</p>");
    sl.push('<p class="wk">Longest streak</p><div class="wn">' + s.best + '</div><p class="ws">' + (s.best ? plural(s.best, "perfect day", "perfect days") + " in a row, " + LI.fmtShort(s.bestEnd - s.best + 1) + " to " + LI.fmtShort(s.bestEnd) + "." : "No perfect days yet.") + "</p>");
    if (w.strongest) {
      var a = '<p class="wk">Strongest</p><h3 class="wr">' + resName(c, w.strongest.rid) + '</h3><p class="ws">' + w.strongest.stars + " of " + w.strongest.n + " days clean.</p>";
      if (w.shakiest) a += '<p class="wk wk2">Shakiest</p><h3 class="wr">' + resName(c, w.shakiest.rid) + '</h3><p class="ws">' + w.shakiest.stars + " of " + w.shakiest.n + " days clean.</p>";
      sl.push(a);
    }
    if (w.toughWd >= 0) sl.push('<p class="wk">Kryptonite</p><h2 class="wh">' + LI.WDL[w.toughWd] + 's</h2><p class="ws">' + plural(w.toughWdCount, "L", "Ls") + " landed on a " + LI.WDL[w.toughWd] + ". Roughest single day: " + LI.fmtDay(w.worstDay) + ", with " + s.days[w.worstDay].f + ".</p>");
    else sl.push('<p class="wk">Losses</p><div class="wn">0</div><p class="ws">Not one L on the record.</p>');
    sl.push('<p class="wk">Money saved</p><div class="wn gold">' + money(s.saved) + '</div><p class="ws">Estimated from the weekly amounts entered for each resolution.</p>');
    var badges = s.badges.map(function (id) { var b = LI.BADGES.filter(function (x) { return x.id === id; })[0]; return "<li>" + b.emo + " " + b.name + "</li>"; }).join("");
    sl.push('<p class="wk">Final title</p><h2 class="wh ttl-' + s.title.tone + '">' + s.title.name + '</h2><p class="ws">Ranked ' + w.rank + " of " + w.of + " on win rate.</p>" + (badges ? '<ul class="wb">' + badges + "</ul>" : ""));
    var h = '<div class="wr-top"><span>' + esc(w.name) + '</span><button type="button" class="icon-btn" data-act="wrap-close" aria-label="Close">' + I.x + '</button></div><div class="wr-track" id="wr-track" aria-label="Recap slides">';
    sl.forEach(function (x, i) { h += '<section class="wr-slide" id="wr-' + i + '" aria-label="Slide ' + (i + 1) + " of " + sl.length + '"><div class="wr-in">' + x + "</div></section>"; });
    h += '</div><div class="wr-nav"><button type="button" class="icon-btn" data-act="wrap-prev" aria-label="Previous slide">' + I.left + '</button><div class="wr-dots">';
    sl.forEach(function (x, i) { h += '<button type="button" data-act="wrap-go" data-i="' + i + '" aria-label="Slide ' + (i + 1) + '"' + (i === 0 ? ' class="on"' : "") + "></button>"; });
    return h + '</div><button type="button" class="icon-btn" data-act="wrap-next" aria-label="Next slide">' + I.right + "</button></div>";
  };
})();
