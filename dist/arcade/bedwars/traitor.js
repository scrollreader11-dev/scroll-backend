/* ============================================================
   ScrollHub Games — STARSHIP TRAITOR (client).
   The ship (metal floors, hull walls, consoles, vents, the meeting table), limited vision with walls
   blocking sight, task mini-games, the action buttons, meetings with chat and voting, and the airlock.
   game.js calls TR.attach(api) once, then the TR.* hooks while S.game === 'traitor'.
   ============================================================ */
(function () {
  var TR = window.TR = {};
  var X = null, c = null, S = null, B = window.BW, MG = window.MG, D = window.BWD, T = B.T, W = B.W, H = B.H;
  B.onDims(function (w, h) { W = w; H = h; });
  var st = null;
  var RED = '#ff3b4f', BLUE = '#3fa9ff', GOLD = '#ffd166', OL = '#0b0f1a';
  function P() { return X.getP(); }
  function now() { return X.now(); }
  function snow() { return X.snow(); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (q) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[q]; }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function col(t) { return (B.TEAMS[t] || B.TEAMS[0]).color; }
  function ent(id) { return S.ents.get(id); }
  function nick(id) { var e = ent(id); return e ? e.nick : '?'; }
  function nameH(id) { var e = ent(id); return e ? '<b style="color:' + col(e.team) + '">' + esc(e.nick) + '</b>' : '?'; }
  function me() { return ent(S.myId); }
  function amDead() { if (st && st.watch) return true; var p = P(); return !!(S.dead || S.elim || (p && p.dead)); }   // watchers see everything, like ghosts
  function myPos() { var p = P(); return p ? { x: p.x, y: p.y } : { x: 0, y: 0 }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function station(id) { return st && st.map.trSt[id]; }
  function rooms(m) { m = m || (st && st.map); return (m && m.trRooms) || MG.TR_ROOMS; }   // The Ship or Orbital Station
  function roomName(k) { var r = rooms().filter(function (q) { return q.k === k; })[0]; return r ? r.n : ''; }
  function isTraitor() { return st && st.me && st.me.role === 't'; }
  function sub() { return (st && st.me && st.me.role === 'c' && st.me.sub) || ''; }
  function taskOpen(id) { var q = station(id); if (!q || q.prev == null || isTraitor()) return true; return !!(st.me && st.me.done.indexOf(q.prev) >= 0); }
  function mineOpen(id) { return !!(st && st.me && st.me.tasks.indexOf(id) >= 0 && st.me.done.indexOf(id) < 0 && taskOpen(id)); }
  function canVent() { return isTraitor() || sub() === 'engineer'; }
  var SUBS = {
    engineer: { n: 'ENGINEER', c: '#ffb347', glow: 'rgba(255,179,71,.55)', bg: 'rgba(130,70,10,.6)', ic: 'vent', tip: 'You are crew, and you can use the vents (E) to get around fast. Do your tasks and find the traitor.' },
    sheriff: { n: 'SHERIFF', c: '#ffd166', glow: 'rgba(255,209,102,.55)', bg: 'rgba(120,90,10,.6)', ic: 'shoot', tip: 'You can shoot (Q). Hit a traitor and they’re out. Hit a crewmate and you die instead.' },
    scientist: { n: 'SCIENTIST', c: '#5ef0c8', glow: 'rgba(94,240,200,.55)', bg: 'rgba(10,100,80,.6)', ic: 'vit', tip: 'Check vitals (F) from anywhere to see who is alive, dead or ejected.' }
  };
  var SHOOT_R = 2.4 * T;
  function phase() { return st && st.pub ? st.pub.phase : 'play'; }
  var NEAR = 1.5 * T, KILL_R = 1.9 * T, REPORT_R = 2.6 * T, TABLE_R = 3.6 * T, VENT_R = 1.4 * T;

  // ------------------------------------------------------------ sound (tiny synth; follows the sound mute)
  var ac = null;
  function audio() { if (window.SC && SC.sfxMuted && SC.sfxMuted()) return null; try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return null; } return ac; }
  function tone(f0, f1, dur, vol, type, delay) { var a = audio(); if (!a) return; var t0 = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain(); o.type = type || 'square'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02); }
  var SFX = {
    task: function () { tone(660, 880, 0.12, 0.08, 'triangle'); tone(880, 1320, 0.16, 0.08, 'triangle', 0.1); },
    click: function () { tone(900, 700, 0.05, 0.05, 'square'); },
    bad: function () { tone(220, 140, 0.18, 0.08, 'sawtooth'); },
    kill: function () { tone(180, 60, 0.35, 0.16, 'sawtooth'); tone(90, 40, 0.5, 0.12, 'square', 0.05); },
    alarm: function () { for (var i = 0; i < 4; i++) { tone(520, 760, 0.22, 0.09, 'square', i * 0.45); tone(760, 520, 0.22, 0.09, 'square', i * 0.45 + 0.22); } },
    meeting: function () { tone(330, 330, 0.25, 0.12, 'square'); tone(440, 440, 0.25, 0.12, 'square', 0.28); tone(660, 660, 0.4, 0.12, 'square', 0.56); },
    vent: function () { tone(160, 90, 0.18, 0.1, 'triangle'); },
    eject: function () { tone(400, 60, 1.6, 0.1, 'sawtooth'); },
    vote: function () { tone(520, 620, 0.08, 0.07, 'triangle'); },
  };

  // ------------------------------------------------------------ attach / init
  TR.attach = function (api) { X = api; c = api.ctx; S = api.S; wrapDraw(); buildUi(); };
  TR.reset = function () { st = null; var u = $('trUi'); if (u) u.classList.add('hidden'); closeTask(); hideMeeting(); };
  TR.init = function (m, map) {
    st = { watch: !!m.watch, pets: {}, parts: [], lastPos: {}, map: map, me: (m.watch ? null : m.me || null), pub: m.tr || null, vis: null, visAt: 0, bodies: new Map(), ventOpen: {}, say: [], seenMeet: 0, eject: null, task: null, saboMenu: false, deadAt: 0, lastBodyNear: 0 };
    if (st.pub) setBodies(st.pub.bodies);
    chunkCache = {}; chunkOrder = [];
    $('trUi').classList.remove('hidden');
    hideMeeting(); closeTask();
    renderHud(true);
    // game.js sets the start time and the clock offset just after this, so check on the next tick
    setTimeout(function () { if (st && st.me && snow() < S.goAt - 600) reveal(); }, 30);
  };

  // ------------------------------------------------------------ network
  function setBodies(list) { st.bodies = new Map(); (list || []).forEach(function (b) { st.bodies.set(b[0], { id: b[0], v: b[1], x: b[2], y: b[3], team: b[4] }); }); }
  TR.msg = function (m) {
    if (!st) return false;
    if (m.t === 'trme') { var was = st.me; st.me = m; if (was && was.done && m.done && m.done.length > was.done.length) { SFX.task(); var nd = m.done[m.done.length - 1], nq = station(nd); if (nq && nq.next != null && m.tasks.indexOf(nq.next) >= 0) { var nx = station(nq.next); X.toast('Next step: ' + nx.name + ' in ' + roomName(nx.room), 3200); } } renderHud(true); return true; }
    if (m.t === 'trs') {
      var prev = st.pub; st.pub = m; setBodies(m.bodies);
      if (m.meet && (!prev || !prev.meet || prev.meet.voteAt !== m.meet.voteAt)) openMeeting();
      if (m.meet) renderMeeting();
      if (m.phase === 'eject' && m.meet && m.meet.res && (!st.eject || st.eject.at !== m.meet.ejectAt)) startEject(m.meet);
      if (m.phase === 'play' && prev && prev.phase !== 'play') { hideMeeting(); st.eject = null; }
      renderHud(true); return true;
    }
    if (m.t === 'trvit') { st.vit = { list: m.list, at: snow() }; showVitals(); return true; }
    if (m.t === 'trkill') {
      if (m.shot === 2) { SFX.kill(); flash(); X.shake(10); showSplash('WRONG TARGET', 'That was a crewmate. A sheriff who shoots the crew pays for it.', '#ff4057', 3600); return true; }
      if (m.shot === 1 && m.k === S.myId) { SFX.kill(); flash(); X.shake(8); showSplash('TRAITOR DOWN', esc(nick(m.v)) + ' was a traitor. Good shot.', '#ffd166', 3200); return true; }
      if (m.shot === 1 && m.v === S.myId) { SFX.kill(); flash(); X.shake(10); showSplash('SHOT BY THE SHERIFF', 'You were caught. Haunt the ship as a ghost.', '#ffd166', 3600); return true; }
      if (m.v === S.myId) killScene(m.k, m.v); else if (m.k === S.myId) { SFX.kill(); flash(); X.shake(8); } return true;
    }
    if (m.t === 'trsay') { st.say.push({ id: m.id, nick: m.nick, text: m.text, ghost: !!m.ghost, mid: m.mid, b: m.b }); if (st.say.length > 80) st.say.shift(); renderChat(); if (!m.ghost && phase() === 'play' && amDead()) X.toast(m.nick + ': ' + m.text, 2500); if (m.ghost && !st.meetOpen) X.toast('👻 ' + m.nick + ': ' + m.text, 3000); return true; }
    return false;
  };
  TR.event = function (ev) {
    if (!st) return false;
    var k = ev[0], e;
    if (k === 'die' && (ev[2] === 'traitor' || ev[2] === 'eject')) {
      e = ent(ev[1]); if (!e) return true;
      e.dead = true; e.elim = true;
      if (ev[2] === 'traitor' && e.id !== S.myId && canSeePt({ x: ev[5], y: ev[6] })) { SFX.kill(); flash(); }
      if (ev[2] === 'traitor') { D.burst('smoke', ev[5], ev[6] - 16, 10); if (D.spawn) D.spawn({ k: 'soul', x: ev[5], y: ev[6] - 20, life: 1.6 }); }
      if (e.id === S.myId) {
        S.dead = true; S.elim = true; var p = P(); if (p) p.dead = true;
        st.deadAt = now(); closeTask();
        if (ev[2] === 'traitor') setTimeout(function () { if (st) showSplash('YOU’RE A GHOST', 'Watch the others, and talk with the other ghosts in chat. You can’t vote any more.', '#c8d2ea', 3200); }, 2300);
      }
      return true;
    }
    if (k === 'tmeet') { SFX.meeting(); return true; }
    if (k === 'tvote') { SFX.vote(); return true; }
    if (k === 'tvent') { var v = st.map.trVents[ev[3]]; if (v) { st.ventOpen[v.id] = now(); if (canSeePt(v)) SFX.vent(); } return true; }
    if (k === 'tsabo') { SFX.alarm(); X.toast(ev[1] === 'reactor' ? 'REACTOR MELTDOWN! Two people must hold the reactor panels.' : 'The lights are out! Fix them in Electrical.', 3200); return true; }
    if (k === 'tfix') { X.toast(ev[1] === 'reactor' ? 'Reactor stabilised.' : 'Lights are back on.', 2000); return true; }
    if (k === 'ttask') return true;
    return false;
  };
  TR.extra = function (e, x) { e.trVent = !!(x & 1); };

  // ------------------------------------------------------------ vision
  function visionR() {
    var lights = st.pub && st.pub.sabo && st.pub.sabo.k === 'lights';
    if (isTraitor()) return 8.2 * T;
    return lights ? 2.3 * T : 6.6 * T;
  }
  function solid(tx, ty) { var m = st.map; if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true; return m.w[ty * W + tx] > 0; }
  function rayLen(x, y, a, R) {
    // walk the tile grid until a wall (DDA)
    var dx = Math.cos(a), dy = Math.sin(a), tx = Math.floor(x / T), ty = Math.floor(y / T);
    var stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1;
    var tMaxX = dx ? ((dx > 0 ? (tx + 1) * T - x : x - tx * T) / Math.abs(dx)) : 1e9, tMaxY = dy ? ((dy > 0 ? (ty + 1) * T - y : y - ty * T) / Math.abs(dy)) : 1e9;
    var tdx = dx ? T / Math.abs(dx) : 1e9, tdy = dy ? T / Math.abs(dy) : 1e9, d = 0;
    for (var i = 0; i < 64; i++) {
      if (tMaxX < tMaxY) { d = tMaxX; tMaxX += tdx; tx += stepX; } else { d = tMaxY; tMaxY += tdy; ty += stepY; }
      if (d >= R) return R;
      if (solid(tx, ty)) return d + 6;   // let the wall face itself show
    }
    return R;
  }
  function computeVis() {
    var p = myPos(), R = visionR(), n = 220, pts = [];
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2, l = rayLen(p.x, p.y - 4, a, R); pts.push(p.x + Math.cos(a) * l, p.y - 4 + Math.sin(a) * l); }
    st.vis = { x: p.x, y: p.y - 4, R: R, pts: pts };
  }
  function losClear(a, b) {
    var d = dist(a, b), n = Math.ceil(d / (T / 3));
    for (var i = 1; i < n; i++) { var x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; if (solid(Math.floor(x / T), Math.floor(y / T))) return false; }
    return true;
  }
  function canSeePt(q) {
    if (!st || amDead()) return true;
    var p = myPos(); if (dist(p, q) > visionR() + 10) return false;
    return losClear({ x: p.x, y: p.y - 4 }, { x: q.x, y: q.y - 10 });
  }
  function canSee(e) { if (e.id === S.myId) return true; return canSeePt(e); }
  TR.skipEnt = function (e) {
    if (!st || S.screen !== 'game') return false;
    if (e.dead || e.elim) return true;                     // bodies are drawn by us; ghosts stay invisible to the living
    if (e.trVent && e.id !== S.myId) return true;
    if (e.id === S.myId && st.me && st.me.vent >= 0) return true;
    return !canSee(e);
  };

  // ------------------------------------------------------------ drawing: the ship
  // Floors are baked per chunk with a look per room; walls are 2.5D (a dark top with a lit face where they
  // look into a room); furniture, consoles, vents and bodies are sorted drawables so people walk behind them.
  var chunkCache = {}, chunkOrder = [];
  function wrapDraw() {
    var oChunk = D.chunk, oSky = D.sky, oClouds = D.clouds;
    D.chunk = function (m, cx, cy) { if (m && m.game === 'traitor') return shipChunk(m, cx, cy); return oChunk.apply(D, arguments); };
    D.sky = function (ctx, w, h) { if (st && S.game === 'traitor' && S.map && S.map.game === 'traitor') return space(ctx, w, h); return oSky.apply(D, arguments); };
    D.clouds = function () { if (st && S.game === 'traitor' && S.map && S.map.game === 'traitor') return; return oClouds.apply(D, arguments); };
  }
  var stars = null, nebula = null;
  function space(ctx, w, h) {
    if (!nebula || nebula.width !== w || nebula.height !== h) {
      nebula = mkCanvas(w, h); var n = nebula.getContext('2d');
      n.fillStyle = '#04060d'; n.fillRect(0, 0, w, h);
      [['rgba(70,40,140,.22)', 0.2, 0.3, 0.6], ['rgba(20,90,150,.18)', 0.8, 0.7, 0.55], ['rgba(150,40,90,.10)', 0.6, 0.15, 0.4]].forEach(function (q) { var g = n.createRadialGradient(w * q[1], h * q[2], 0, w * q[1], h * q[2], Math.max(w, h) * q[3]); g.addColorStop(0, q[0]); g.addColorStop(1, 'rgba(0,0,0,0)'); n.fillStyle = g; n.fillRect(0, 0, w, h); });
    }
    ctx.drawImage(nebula, 0, 0);
    if (!stars) { stars = []; for (var i = 0; i < 320; i++) stars.push([Math.random(), Math.random(), Math.random() * 1.7 + 0.3, Math.random()]); }
    var cx = X.cam.x * 0.05, cy = X.cam.y * 0.05, t = now() / 1000;
    for (var k = 0; k < stars.length; k++) {
      var s = stars[k], x = ((s[0] * w * 1.6 - cx * s[2]) % w + w) % w, y = ((s[1] * h * 1.6 - cy * s[2]) % h + h) % h;
      ctx.globalAlpha = 0.3 + 0.45 * (0.5 + 0.5 * Math.sin(t * (0.5 + s[3]) + k)); ctx.fillStyle = s[3] > 0.88 ? '#a9c8ff' : s[3] < 0.06 ? '#ffd6a8' : '#ffffff'; ctx.fillRect(x, y, s[2], s[2]);
    }
    ctx.globalAlpha = 1;
  }
  function mkCanvas(w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; r = clamp(Math.round(r * k), 0, 255); g = clamp(Math.round(g * k), 0, 255); b = clamp(Math.round(b * k), 0, 255); return 'rgb(' + r + ',' + g + ',' + b + ')'; }
  function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  // floor styles per room: base, light, pattern
  var FLOOR = {
    mess: ['#7f8daa', '#909ebb', 'check'], med: ['#9cbcc2', '#afcfd4', 'tile'], comms: ['#77709f', '#867fb0', 'circuit'],
    engine: ['#9a7b5c', '#ab8b6a', 'grate'], bridge: ['#5577a8', '#6487b8', 'plate'], reactor: ['#86505f', '#975e6e', 'hex'],
    elec: ['#9c9354', '#aca363', 'grate'], storage: ['#868c96', '#959ba5', 'diamond'], oxygen: ['#5a9677', '#68a686', 'tile'],
    shields: ['#666cab', '#757bbb', 'hex'], hall: ['#666c7b', '#727888', 'hall'],
    // Orbital Station
    hub: ['#4d6a99', '#5b79a9', 'plate'], obs: ['#3b4a7d', '#45578f', 'diamond'], lab: ['#9cc2c0', '#afd4d2', 'tile'], dock: ['#7d838e', '#8c929d', 'grate'],
    hydro: ['#4f8f66', '#5ea074', 'hex'], core: ['#8a4c5a', '#9b5a69', 'hex'], cargo: ['#94785a', '#a38668', 'diamond'], quarters: ['#7a6f9c', '#8a7fad', 'check'], ring: ['#5e6f8c', '#6b7c99', 'hall'],
  };
  function floorTile(g, px, py, tx, ty, key) {
    var f = FLOOR[key] || FLOOR.hall, a = f[0], b = f[1], pat = f[2];
    g.fillStyle = a; g.fillRect(px, py, T, T);
    if (pat === 'check') { g.fillStyle = (tx + ty) % 2 ? a : b; g.fillRect(px + 1, py + 1, T - 2, T - 2); }
    else if (pat === 'tile') { g.fillStyle = b; g.fillRect(px + 2, py + 2, T / 2 - 3, T / 2 - 3); g.fillRect(px + T / 2 + 1, py + 2, T / 2 - 3, T / 2 - 3); g.fillRect(px + 2, py + T / 2 + 1, T / 2 - 3, T / 2 - 3); g.fillRect(px + T / 2 + 1, py + T / 2 + 1, T / 2 - 3, T / 2 - 3); }
    else if (pat === 'grate') { g.fillStyle = b; g.fillRect(px + 2, py + 2, T - 4, T - 4); g.fillStyle = 'rgba(0,0,0,.28)'; for (var k = 6; k < T - 4; k += 6) g.fillRect(px + 4, py + k, T - 8, 2); }
    else if (pat === 'plate') { g.fillStyle = b; g.fillRect(px + 1, py + 1, T - 2, T - 2); g.fillStyle = 'rgba(120,180,255,.10)'; g.fillRect(px + 1, py + 1, T - 2, 2); }
    else if (pat === 'hex') { g.fillStyle = b; var cx = px + T / 2, cy = py + T / 2; g.beginPath(); for (var q = 0; q < 6; q++) { var an = q / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(cx + Math.cos(an) * 17, cy + Math.sin(an) * 17); } g.closePath(); g.fill(); }
    else if (pat === 'diamond') { g.fillStyle = b; g.fillRect(px + 1, py + 1, T - 2, T - 2); g.fillStyle = 'rgba(255,255,255,.07)'; for (var yy = 4; yy < T; yy += 9) for (var xx = (yy % 18 ? 4 : 8); xx < T; xx += 9) { g.save(); g.translate(px + xx, py + yy); g.rotate(0.6); g.fillRect(-3, -1, 6, 2); g.restore(); } }
    else if (pat === 'circuit') { g.fillStyle = b; g.fillRect(px + 1, py + 1, T - 2, T - 2); if ((tx * 5 + ty * 3) % 4 === 0) { g.strokeStyle = 'rgba(180,150,255,.22)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 4, py + T / 2); g.lineTo(px + T / 2, py + T / 2); g.lineTo(px + T / 2, py + T - 4); g.stroke(); g.fillStyle = 'rgba(180,150,255,.35)'; g.fillRect(px + T / 2 - 2, py + T - 6, 4, 4); } }
    else { g.fillStyle = b; g.fillRect(px + 1, py + 1, T - 2, T - 2); }
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(px, py + T - 1, T, 1); g.fillRect(px + T - 1, py, 1, T);
  }
  function roomKeyAt(m, i) { var rk = m.trRoom[i], R = rooms(m); return rk < R.length ? R[rk].k : m.trMap === 'station' ? 'ring' : 'hall'; }
  var WALL_FACE = 24;
  function shipChunk(m, cx, cy) {
    var key = cx + ',' + cy; if (chunkCache[key] !== undefined) return chunkCache[key];
    chunkOrder.push(key); if (chunkOrder.length > 60) delete chunkCache[chunkOrder.shift()];
    var CH = D.CH, x0 = cx * CH, y0 = cy * CH, any = false, tx, ty, i;
    for (ty = y0; ty < y0 + CH && !any; ty++) for (tx = x0; tx < x0 + CH; tx++) if (m.g[ty * W + tx]) { any = true; break; }
    if (!any) { chunkCache[key] = null; return null; }
    var cv = mkCanvas(CH * T, CH * T + 130), g = cv.getContext('2d');
    var isFloor = function (x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return false; var j = y * W + x; return m.g[j] && !m.w[j]; };
    var isWall = function (x, y) { if (x < 0 || y < 0 || x >= W || y >= H) return false; return m.w[y * W + x] > 0; };
    // pass 1: floors
    for (ty = y0; ty < y0 + CH; ty++) for (tx = x0; tx < x0 + CH; tx++) {
      i = ty * W + tx; if (!m.g[i] || m.w[i]) continue;
      var px = (tx - x0) * T, py = (ty - y0) * T, rk = roomKeyAt(m, i);
      floorTile(g, px, py, tx, ty, rk);
      if (rk === 'hall' || rk === 'ring') {
        // a hazard stripe down the middle of each corridor + small floor lights at the edges
        var hz = (isWall(tx - 1, ty) && isWall(tx + 1, ty)) || false;
        if (isWall(tx, ty - 1) && !isWall(tx, ty + 1) || isWall(tx, ty + 1) && !isWall(tx, ty - 1)) { g.fillStyle = 'rgba(126,200,255,.22)'; if (tx % 3 === 0) g.fillRect(px + T / 2 - 3, isWall(tx, ty - 1) ? py + 4 : py + T - 7, 6, 3); }
        void hz;
      }
    }
    // pass 2: soft shadow cast by walls onto the floor south of them, and room lights
    for (ty = y0; ty < y0 + CH; ty++) for (tx = x0; tx < x0 + CH; tx++) {
      if (!isWall(tx, ty) || !isFloor(tx, ty + 1)) continue;
      var sx = (tx - x0) * T, sy = (ty + 1 - y0) * T + WALL_FACE - T + T;
      var gr = g.createLinearGradient(0, sy - T + WALL_FACE * 0 , 0, sy + 18); gr.addColorStop(0, 'rgba(0,0,0,.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(sx, (ty + 1 - y0) * T, T, 20);
    }
    rooms(m).forEach(function (q) {
      var mx = (q.r[0] + q.r[2] + 1) / 2 * T - x0 * T, my = (q.r[1] + q.r[3] + 1) / 2 * T - y0 * T, rad = Math.max(q.r[2] - q.r[0], q.r[3] - q.r[1]) * T * 0.62;
      if (mx + rad < 0 || my + rad < 0 || mx - rad > CH * T || my - rad > CH * T) return;
      var lg = g.createRadialGradient(mx, my, 0, mx, my, rad); lg.addColorStop(0, 'rgba(255,245,220,.10)'); lg.addColorStop(1, 'rgba(255,245,220,0)');
      g.save(); g.beginPath(); g.rect((q.r[0] - x0) * T, (q.r[1] - y0) * T, (q.r[2] - q.r[0] + 1) * T, (q.r[3] - q.r[1] + 1) * T); g.clip(); g.fillStyle = lg; g.fillRect(mx - rad, my - rad, rad * 2, rad * 2); g.restore();
    });
    // pass 3: walls (2.5D)
    for (ty = y0; ty < y0 + CH; ty++) for (tx = x0; tx < x0 + CH; tx++) {
      i = ty * W + tx; if (!m.w[i]) continue;
      var wx = (tx - x0) * T, wy = (ty - y0) * T, face = isFloor(tx, ty + 1);
      g.fillStyle = '#262d42'; g.fillRect(wx, wy, T, T);
      g.fillStyle = '#323a54'; g.fillRect(wx + 2, wy + 2, T - 4, face ? T - WALL_FACE - 2 : T - 4);
      // a thick cartoon outline where the wall meets any floor
      g.fillStyle = '#0b0f1a';
      if (isFloor(tx, ty - 1)) g.fillRect(wx, wy, T, 4);
      if (isFloor(tx - 1, ty)) g.fillRect(wx, wy, 4, T);
      if (isFloor(tx + 1, ty)) g.fillRect(wx + T - 4, wy, 4, T);
      if (face) {
        var fy = wy + T - WALL_FACE, rkb = roomKeyAt(m, (ty + 1) * W + tx), fc = FLOOR[rkb] || FLOOR.hall;
        var fg = g.createLinearGradient(0, fy, 0, fy + WALL_FACE); fg.addColorStop(0, shade(fc[1], 0.82)); fg.addColorStop(1, shade(fc[0], 0.58));
        g.fillStyle = fg; g.fillRect(wx, fy, T, WALL_FACE);
        g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(wx, fy, T, 2);
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx + T - 1, fy, 1, WALL_FACE);
        // panel seams, a few lit strips, and the occasional vent grille
        if ((tx * 7 + ty * 13) % 5 === 0) { g.fillStyle = 'rgba(126,200,255,.55)'; g.fillRect(wx + 8, fy + 8, T - 16, 2); }
        else if ((tx * 3 + ty) % 7 === 0) { g.fillStyle = 'rgba(0,0,0,.3)'; for (var gy = fy + 6; gy < fy + WALL_FACE - 4; gy += 4) g.fillRect(wx + 10, gy, T - 20, 2); }
        g.fillStyle = '#0b0f1a'; g.fillRect(wx, fy - 2, T, 3); g.fillRect(wx, fy + WALL_FACE - 3, T, 3);
      }
    }
    // the meeting table (round, with the big red button)
    var tb = m.trTable;
    if (tb) {
      var bx = tb.x - x0 * T, by = tb.y - y0 * T;
      if (bx > -200 && bx < CH * T + 200 && by > -200 && by < CH * T + 200) {
        g.save(); g.translate(bx, by);
        g.fillStyle = 'rgba(0,0,0,.4)'; ell(g, 0, 16, 96, 64); g.fill();
        g.fillStyle = '#1b2236'; ell(g, 0, 10, 88, 58); g.fill();
        g.fillStyle = '#2c3753'; ell(g, 0, 0, 88, 58); g.fill(); g.strokeStyle = '#0a0e18'; g.lineWidth = 3; g.stroke();
        var tg = g.createLinearGradient(0, -50, 0, 50); tg.addColorStop(0, '#6c7fb0'); tg.addColorStop(1, '#3d4b73');
        g.fillStyle = tg; ell(g, 0, -4, 80, 50); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 2; ell(g, 0, -4, 66, 38); g.stroke();
        g.fillStyle = '#141a2a'; ell(g, 0, -4, 26, 18); g.fill();
        g.fillStyle = '#8a0f1b'; ell(g, 0, -4, 19, 13); g.fill();
        g.fillStyle = '#e3263a'; ell(g, 0, -8, 19, 13); g.fill(); g.strokeStyle = '#0a0e18'; g.lineWidth = 2; g.stroke();
        g.fillStyle = 'rgba(255,255,255,.55)'; ell(g, -5, -12, 7, 3.5); g.fill();
        g.restore();
      }
    }
    // room names, stencilled on the floor
    rooms(m).forEach(function (q) {
      var mx = (q.r[0] + q.r[2] + 1) / 2 * T - x0 * T, my = (q.r[1] + 1.25) * T - y0 * T;
      if (mx < -300 || mx > CH * T + 300 || my < -60 || my > CH * T + 60) return;
      g.font = '700 21px Fredoka, Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (g.letterSpacing !== undefined) g.letterSpacing = '3px';
      g.fillStyle = 'rgba(0,0,0,.28)'; g.fillText(q.n.toUpperCase(), mx + 1, my + 2); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillText(q.n.toUpperCase(), mx, my);
      if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
    });
    chunkCache[key] = cv; return cv;
  }
  // ---- furniture
  function box(x, y, w, h, top, front, dep) {   // a crate-like block: top face + front face of height dep
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 3, y + h + dep - 2, w, 8);
    c.fillStyle = front; c.fillRect(x, y + h, w, dep); c.fillStyle = top; c.fillRect(x, y, w, h);
    c.strokeStyle = OL; c.lineWidth = 2.5; c.strokeRect(x, y, w, h + dep); c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
  }
  function drawDeco(d, t) {
    var x = d.x, y = d.y, w = d.w * T, h = d.h * T, k = d.k;
    if (k === 'table') { c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, x + w / 2, y + h / 2 + 14, w / 2 - 2, h / 2 - 10); c.fill(); c.fillStyle = '#3a4566'; ell(c, x + w / 2, y + h / 2 + 6, w / 2 - 6, h / 2 - 14); c.fill(); c.fillStyle = '#7383ad'; ell(c, x + w / 2, y + h / 2, w / 2 - 6, h / 2 - 14); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); c.fillStyle = 'rgba(255,255,255,.16)'; ell(c, x + w / 2 - 8, y + h / 2 - 6, 12, 5); c.fill(); }
    else if (k === 'bed') { box(x + 4, y + 2, w - 8, h - 20, '#dfe7ef', '#9fb0c2', 14); c.fillStyle = '#9fd7e8'; c.fillRect(x + 6, y + 4, w - 12, 18); c.fillStyle = '#ffffff'; rr(c, x + 8, y + 6, w - 16, 12, 4); c.fill(); }
    else if (k === 'scanpad') { var pu = (Math.sin(t * 3) + 1) / 2; c.fillStyle = 'rgba(80,220,255,' + (0.18 + pu * 0.15) + ')'; ell(c, x + w / 2, y + h / 2, w / 2 - 8, h / 2 - 14); c.fill(); c.strokeStyle = 'rgba(80,220,255,.8)'; c.lineWidth = 3; c.stroke(); c.lineWidth = 1.5; ell(c, x + w / 2, y + h / 2, w / 2 - 20, h / 2 - 22); c.stroke(); }
    else if (k === 'rack') { box(x + 4, y - 18, w - 8, 14, '#2a3047', '#1c2133', h); for (var q = 0; q < 6; q++) { c.fillStyle = (Math.sin(t * 4 + q * 1.3 + d.ty) > 0.2) ? '#5bff9b' : '#1f3a2c'; c.fillRect(x + 10, y + 2 + q * 11, 4, 3); c.fillStyle = (Math.sin(t * 3 + q * 2.1) > 0.5) ? '#ffd166' : '#3a3420'; c.fillRect(x + 18, y + 2 + q * 11, 4, 3); } }
    else if (k === 'dish') { c.fillStyle = 'rgba(0,0,0,.3)'; ell(c, x + w / 2, y + h / 2 + 12, 30, 10); c.fill(); c.fillStyle = '#5f6b8c'; ell(c, x + w / 2, y + h / 2, 30, 20); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); c.fillStyle = '#8fa0c8'; ell(c, x + w / 2, y + h / 2 - 3, 22, 13); c.fill(); var a = t * 0.8; c.strokeStyle = 'rgba(160,140,255,.7)'; c.lineWidth = 2; c.beginPath(); c.arc(x + w / 2, y + h / 2 - 3, 8 + (t * 20 % 20), a, a + 1.4); c.stroke(); }
    else if (k === 'engine') {
      var cx = x + w / 2, cy = y + h / 2;
      c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, cx + 4, cy + 26, 62, 26); c.fill();
      box(x + 6, y - 6, w - 12, h - 30, '#7a6656', '#4d3f35', 36);
      var gl = (Math.sin(t * 6) + 1) / 2, eg = c.createRadialGradient(cx, cy - 4, 4, cx, cy - 4, 46); eg.addColorStop(0, 'rgba(255,190,90,' + (0.9 - gl * 0.2) + ')'); eg.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = eg; ell(c, cx, cy - 4, 46, 30); c.fill(); c.fillStyle = '#ffd27a'; ell(c, cx, cy - 4, 14, 9); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
    }
    else if (k === 'navdesk') { box(x + 2, y + 4, w - 4, h - 30, '#2b3a5c', '#1b2540', 24); c.fillStyle = '#0b1424'; c.fillRect(x + 10, y + 10, w - 20, h - 44); c.strokeStyle = 'rgba(126,200,255,.7)'; c.lineWidth = 1.5; c.beginPath(); for (var p2 = 0; p2 < 5; p2++) { c.moveTo(x + 14 + p2 * 10, y + 14); c.lineTo(x + 18 + p2 * 10, y + h - 40); } c.stroke(); c.fillStyle = '#ff6b7a'; c.fillRect(x + w / 2 - 2 + Math.sin(t) * 12, y + 22, 4, 4); }
    else if (k === 'window') { c.fillStyle = '#04060d'; c.fillRect(x + 6, y, w - 8, h); var sg = c.createLinearGradient(x, 0, x + w, 0); sg.addColorStop(0, 'rgba(90,140,255,.25)'); sg.addColorStop(1, 'rgba(90,140,255,0)'); c.fillStyle = sg; c.fillRect(x + 6, y, w - 8, h); c.fillStyle = '#fff'; for (var s2 = 0; s2 < 18; s2++) { var yy = y + ((s2 * 47 + t * 60 * (1 + s2 % 3)) % h); c.fillRect(x + 10 + (s2 * 13) % (w - 18), yy, 2, 2); } c.strokeStyle = '#2a3550'; c.lineWidth = 4; c.strokeRect(x + 6, y, w - 8, h); }
    else if (k === 'core') {
      var cx2 = x + w / 2, cy2 = y + h / 2, sab = st.pub && st.pub.sabo && st.pub.sabo.k === 'reactor', pu2 = (Math.sin(t * (sab ? 12 : 3)) + 1) / 2;
      c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, cx2, cy2 + 30, 60, 22); c.fill();
      c.fillStyle = '#2a1820'; ell(c, cx2, cy2 + 18, 52, 30); c.fill(); c.fillStyle = '#4a2a35'; ell(c, cx2, cy2 + 10, 52, 30); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
      var cg = c.createRadialGradient(cx2, cy2 - 6, 2, cx2, cy2 - 6, 54); var hue = sab ? '255,60,70' : '120,220,255';
      cg.addColorStop(0, 'rgba(' + hue + ',' + (0.95) + ')'); cg.addColorStop(0.45, 'rgba(' + hue + ',' + (0.35 + pu2 * 0.25) + ')'); cg.addColorStop(1, 'rgba(' + hue + ',0)');
      c.fillStyle = cg; ell(c, cx2, cy2 - 6, 54, 54); c.fill();
      c.fillStyle = sab ? '#ffb3b9' : '#d9f6ff'; ell(c, cx2, cy2 - 6, 14 + pu2 * 3, 14 + pu2 * 3); c.fill();
      c.strokeStyle = 'rgba(' + hue + ',.6)'; c.lineWidth = 2; for (var ri = 0; ri < 3; ri++) { c.beginPath(); c.ellipse(cx2, cy2 - 6, 30, 10, t * (0.8 + ri * 0.4) + ri, 0, Math.PI * 2); c.stroke(); }
    }
    else if (k === 'generator') { box(x + 4, y - 4, w - 8, h - 26, '#6b6544', '#4a4530', 26); c.fillStyle = '#1b1a12'; c.fillRect(x + 12, y + 6, w - 24, h - 46); var on = !(st.pub && st.pub.sabo && st.pub.sabo.k === 'lights'); for (var b2 = 0; b2 < 4; b2++) { c.fillStyle = on && Math.sin(t * 5 + b2) > -0.3 ? '#ffd166' : '#3a3420'; c.fillRect(x + 16 + b2 * 12, y + 12, 7, 7); } c.fillStyle = '#111'; c.fillRect(x + 8, y + h - 18, w - 16, 6); c.fillStyle = '#ffd166'; for (var z = 0; z < 6; z++) c.fillRect(x + 8 + z * 12, y + h - 18, 6, 6); }
    else if (k === 'hazard') { for (var hz2 = 0; hz2 < w; hz2 += 12) { c.fillStyle = (hz2 / 12) % 2 ? '#1b1a12' : '#e0b43a'; c.beginPath(); c.moveTo(x + hz2, y + 30); c.lineTo(x + hz2 + 12, y + 30); c.lineTo(x + hz2 + 6, y + 40); c.lineTo(x + hz2 - 6, y + 40); c.closePath(); c.fill(); } }
    else if (k === 'crate') { var sm = d.w === 1; box(x + 3, y - (sm ? 2 : 6), w - 6, h - (sm ? 14 : 22), '#a0794a', '#6e5232', sm ? 14 : 22); c.strokeStyle = 'rgba(40,25,10,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 3, y - (sm ? 2 : 6)); c.lineTo(x + w - 3, y + h - (sm ? 16 : 28)); c.moveTo(x + w - 3, y - (sm ? 2 : 6)); c.lineTo(x + 3, y + h - (sm ? 16 : 28)); c.stroke(); }
    else if (k === 'tank') { c.fillStyle = 'rgba(0,0,0,.35)'; ell(c, x + w / 2, y + h - 2, 16, 6); c.fill(); var tg2 = c.createLinearGradient(x + 6, 0, x + w - 6, 0); tg2.addColorStop(0, '#3e8f6c'); tg2.addColorStop(0.5, '#7fe0b0'); tg2.addColorStop(1, '#2c6b50'); c.fillStyle = tg2; rr(c, x + 8, y - 10, w - 16, h + 4, 10); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); c.fillStyle = '#d8fff0'; c.font = '900 10px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('O2', x + w / 2, y + h / 2); }
    else if (k === 'plants') { for (var pl = 0; pl < 5; pl++) { var px2 = x + 14 + pl * ((w - 28) / 4), py2 = y + 24 + (pl % 2) * 26; c.fillStyle = '#5a3a2a'; c.fillRect(px2 - 8, py2, 16, 12); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(px2 - 8, py2, 16, 12); for (var lf = 0; lf < 5; lf++) { var la = -Math.PI / 2 + (lf - 2) * 0.5 + Math.sin(t * 1.5 + pl + lf) * 0.08; c.fillStyle = lf % 2 ? '#4fd18b' : '#2fa36a'; c.beginPath(); c.ellipse(px2 + Math.cos(la) * 9, py2 + Math.sin(la) * 9, 9, 4, la, 0, Math.PI * 2); c.fill(); } } }
    else if (k === 'emitter') { var cx3 = x + w / 2, cy3 = y + h / 2, pu3 = (Math.sin(t * 2) + 1) / 2; c.strokeStyle = 'rgba(140,150,255,' + (0.35 + pu3 * 0.35) + ')'; for (var ring = 0; ring < 3; ring++) { c.lineWidth = 3 - ring; c.beginPath(); for (var q2 = 0; q2 <= 6; q2++) { var an2 = q2 / 6 * Math.PI * 2 + t * 0.3 * (ring % 2 ? -1 : 1); c.lineTo(cx3 + Math.cos(an2) * (22 + ring * 16), cy3 + Math.sin(an2) * (22 + ring * 16) * 0.7); } c.stroke(); } c.fillStyle = 'rgba(170,180,255,.85)'; ell(c, cx3, cy3, 10, 7); c.fill(); }
    else if (window.TRX && TRX.deco[k]) TRX.deco[k](c, d, t, { box: box, ell: ell, rr: rr, OL: OL, st: st, T: T, now: now });
  }
  var KIND_COL = { hold: '#7fd4ff', wires: '#ffd166', dial: '#9bff8a', code: '#c9a6ff', taps: '#ff9f6b', swipe: '#5ce1e6', simon: '#ff6bd5', steer: '#7fb2ff', pump: '#ffb347', rocks: '#ff7a59', sliders: '#b8f35a', sort: '#f7c873', order: '#8fe3ff', valve: '#6be3a8', scrub: '#c4d4ff' };
  function drawStation(q, t) {
    var mine = mineOpen(q.id);
    var x = q.x, y = q.y, kc = KIND_COL[q.kind] || '#7fd4ff';
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, 0, 14, 22, 7); c.fill();
    // pedestal
    c.fillStyle = '#2a3249'; c.fillRect(-14, -2, 28, 14); c.strokeStyle = OL; c.lineWidth = 2.5; c.strokeRect(-14, -2, 28, 14);
    // angled screen
    c.fillStyle = '#4b5778'; c.beginPath(); c.moveTo(-20, -4); c.lineTo(20, -4); c.lineTo(16, -30); c.lineTo(-16, -30); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#07101d'; c.beginPath(); c.moveTo(-15, -8); c.lineTo(15, -8); c.lineTo(12, -26); c.lineTo(-12, -26); c.closePath(); c.fill();
    c.globalAlpha = 0.85; c.fillStyle = kc;
    var w1 = 18 * (0.35 + 0.65 * ((Math.sin(t * 2 + q.id * 1.7) + 1) / 2)); c.fillRect(-10, -23, w1, 2.5); c.fillRect(-10, -18, 12, 2.5); c.fillRect(-10, -13, 7, 2.5);
    c.globalAlpha = 0.2; c.fillRect(-12, -26, 24, 18); c.globalAlpha = 1;
    if (mine && !amDead()) {
      var pu = (Math.sin(t * 5) + 1) / 2;
      c.shadowColor = GOLD; c.shadowBlur = 12 + pu * 12;
      c.strokeStyle = 'rgba(255,209,102,' + (0.7 + pu * 0.3) + ')'; c.lineWidth = 3; c.beginPath(); c.moveTo(-23, -1); c.lineTo(23, -1); c.lineTo(18, -33); c.lineTo(-18, -33); c.closePath(); c.stroke();
      c.shadowBlur = 0;
      var by = -46 - Math.abs(Math.sin(t * 3)) * 6;
      c.beginPath(); c.moveTo(-8, by - 10); c.lineTo(8, by - 10); c.lineTo(0, by); c.closePath(); c.fillStyle = GOLD; c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
    }
    c.restore();
  }
  function drawVent(v, t) {
    var open = now() - (st.ventOpen[v.id] || -1e9), k = open < 700 ? Math.sin(Math.min(1, open / 700) * Math.PI) : 0;
    c.save(); c.translate(v.x, v.y + 8);
    c.fillStyle = '#0a0e17'; rr(c, -19, -12, 38, 24, 4); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = '#02040a'; c.fillRect(-16, -9, 32, 18);
    c.save(); c.translate(0, -9); c.scale(1, 1 - k * 0.85); c.fillStyle = '#5d6a8a'; c.fillRect(-16, 0, 32, 18); c.fillStyle = '#2b3449'; for (var q = 3; q < 18; q += 4.5) c.fillRect(-14, q, 28, 2.4); c.restore();
    if (k > 0.05) { c.fillStyle = 'rgba(120,130,150,' + (k * 0.5) + ')'; for (var s = 0; s < 4; s++) { ell(c, Math.sin(s * 2 + open / 90) * 10, -14 - s * 6 * k, 6 * k, 4 * k); c.fill(); } }
    c.restore();
  }
  function drawBody(b, t) {
    var e = ent(b.v), look = e ? e.look : null;
    c.save(); c.translate(b.x, b.y);
    c.fillStyle = 'rgba(150,10,25,.5)'; ell(c, 6, 6, 28, 10); c.fill();
    c.fillStyle = 'rgba(200,20,40,.35)'; ell(c, -8, 10, 10, 4); c.fill();
    c.save(); c.translate(-6, 6); c.rotate(-Math.PI / 2); c.scale(0.92, 0.92); c.globalAlpha = 0.95;
    try { if (look && SC.art && SC.art.drawGim) SC.art.drawGim(c, 0, 0, look, { t: 0, dir: 0, moving: false, scale: 1, shadow: false }); else { c.fillStyle = col(b.team); c.fillRect(-12, -30, 24, 30); } } catch (er) {}
    c.restore();
    // a little rising soul glint
    var a = (t * 0.6 + b.id) % 1; c.globalAlpha = 1 - a; c.fillStyle = '#ffffff'; ell(c, 10, -20 - a * 26, 2.5, 2.5); c.fill(); c.globalAlpha = 1;
    c.restore();
    D.tag(c, (e ? e.nick : '') + '', b.x, b.y - 34, { size: 10, color: '#fff', bg: 'rgba(150,15,30,.95)' });
  }
  function drawFix(p, label, t, on) {
    c.save(); c.translate(p.x, p.y);
    c.fillStyle = 'rgba(0,0,0,.4)'; ell(c, 0, 12, 18, 6); c.fill();
    c.fillStyle = '#3a2a33'; rr(c, -15, -26, 30, 36, 4); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    var a = on ? 0.55 + 0.45 * Math.sin(t * 9) : 0.18;
    c.fillStyle = 'rgba(255,59,79,' + a + ')'; rr(c, -10, -21, 20, 20, 3); c.fill();
    if (on) { c.shadowColor = '#ff3b4f'; c.shadowBlur = 20; c.strokeStyle = 'rgba(255,90,100,.9)'; c.lineWidth = 3; rr(c, -18, -29, 36, 42, 6); c.stroke(); c.shadowBlur = 0; }
    c.restore();
    if (on) D.tag(c, label, p.x, p.y - 42, { size: 10, color: '#fff', bg: '#c1121f' });
  }
  TR.drawables = function (list, t) {
    if (!st) return;
    for (var i = list.length - 1; i >= 0; i--) if (list[i].k === 'w') list.splice(i, 1);   // walls are baked into the floor chunks
    var m = st.map, z = X.cam.z, vw = innerWidth / z, vh = innerHeight / z, L = X.cam.x - vw / 2 - 160, Tp = X.cam.y - vh / 2 - 160, R = L + vw + 320, Bt = Tp + vh + 320;
    var inView = function (x, y) { return x > L && x < R && y > Tp && y < Bt; };
    (m.trDeco || []).forEach(function (d) { if (inView(d.x + d.w * T / 2, d.y + d.h * T / 2)) list.push({ k: 'trd', y: d.solid ? d.y + d.h * T - 4 : d.y - 200, d: d }); });
    m.trSt.forEach(function (q) { if (inView(q.x, q.y)) list.push({ k: 'trs', y: q.y + 6, q: q }); });
    m.trVents.forEach(function (v) { if (inView(v.x, v.y)) list.push({ k: 'trv', y: v.y - 30, v: v }); });
    st.bodies.forEach(function (b) { if (canSeePt(b)) list.push({ k: 'trb', y: b.y - 2, b: b }); });
    // pets follow their owners (the casino's pet art); only for players you can see
    var A2 = window.SC && SC.art, pn = performance.now();
    if (A2 && A2.petFollow && A2.drawPet) S.ents.forEach(function (e) {
      if (!e.look || !e.look.pet || TR.skipEnt(e)) return;
      var px = st.pets[e.id] || (st.pets[e.id] = { look: e.look, dir: 2 });
      px.look = e.look; px.x = e.x; px.y = e.y; if (Math.abs(Math.cos(e.ang || 0)) > 0.3) px.dir = Math.cos(e.ang) > 0 ? 2 : 1;
      var pet = A2.petFollow(px, pn); if (pet) list.push({ k: 'trp', y: pet.y, pet: pet, look: e.look });
    });
    var sb = st.pub && st.pub.sabo;
    list.push({ k: 'trf', y: m.trFix.lights.y + 6, p: m.trFix.lights, label: 'FIX LIGHTS', on: sb && sb.k === 'lights' });
    m.trFix.reactor.forEach(function (p, k) { list.push({ k: 'trf', y: p.y + 6, p: p, label: (sb && sb.held && sb.held[k] ? 'HELD' : 'HOLD HERE'), on: sb && sb.k === 'reactor' }); });
  };
  TR.drawItem = function (d, t) {
    if (d.k === 'trd') { drawDeco(d.d, t); return true; }
    if (d.k === 'trp') { try { SC.art.drawPet(c, d.pet.x, d.pet.y, d.look.pet, { t: t + d.pet.seed, dir: d.pet.face, moving: d.pet.moving, seed: d.pet.seed }); } catch (er) {} return true; }
    if (d.k === 'trs') { drawStation(d.q, t); return true; }
    if (d.k === 'trv') { drawVent(d.v, t); return true; }
    if (d.k === 'trb') { drawBody(d.b, t); return true; }
    if (d.k === 'trf') { drawFix(d.p, d.label, t, d.on); return true; }
    return false;
  };
  // world-space layer above everything: the darkness outside your vision
  TR.top = function (t) {
    if (!st || S.screen !== 'game') return;
    var A3 = window.SC && SC.art;
    if (A3 && A3.spawnTrail && A3.drawParticles) {
      var tn = now() / 1000, dtp = Math.min(0.05, tn - (st.partAt || tn)); st.partAt = tn;
      S.ents.forEach(function (e) {
        if (!e.look || !e.look.trail || TR.skipEnt(e)) return;
        var lp = st.lastPos[e.id], moved = lp ? Math.hypot(e.x - lp[0], e.y - lp[1]) : 0; st.lastPos[e.id] = [e.x, e.y];
        if (moved > 0.6 && (e._trT = (e._trT || 0) + dtp) > 0.045) { e._trT = 0; A3.spawnTrail(st.parts, e.look.trail, e.x, e.y, tn); }
      });
      if (st.parts.length > 400) st.parts.splice(0, st.parts.length - 400);
      try { A3.drawParticles(c, st.parts, dtp); } catch (er) {}
    }
    var p = myPos();
    // interaction ring on the thing you'd use
    var tg = useTarget();
    if (tg && !amDead()) { var pu = (Math.sin(t * 6) + 1) / 2; c.strokeStyle = 'rgba(255,255,255,' + (0.5 + pu * 0.5) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(tg.x, tg.y - 6, 26, 0, Math.PI * 2); c.stroke(); }
    if (amDead()) return;
    if (now() - st.visAt > 50) { st.visAt = now(); computeVis(); }
    var v = st.vis; if (!v) return;
    var z = X.cam.z, vw = innerWidth / z + 400, vh = innerHeight / z + 400, L = X.cam.x - vw / 2, Tp = X.cam.y - vh / 2;
    c.save();
    c.beginPath(); c.rect(L, Tp, vw, vh);
    c.moveTo(v.pts[0], v.pts[1]); for (var i = 2; i < v.pts.length; i += 2) c.lineTo(v.pts[i], v.pts[i + 1]); c.closePath();
    var lights = st.pub && st.pub.sabo && st.pub.sabo.k === 'lights' && !isTraitor();
    c.fillStyle = lights ? 'rgba(2,3,8,.92)' : 'rgba(12,16,28,.6)'; c.fill('evenodd');
    // soft edge
    c.beginPath(); c.moveTo(v.pts[0], v.pts[1]); for (i = 2; i < v.pts.length; i += 2) c.lineTo(v.pts[i], v.pts[i + 1]); c.closePath(); c.clip();
    var gr = c.createRadialGradient(v.x, v.y, v.R * 0.55, v.x, v.y, v.R);
    gr.addColorStop(0, 'rgba(12,16,28,0)'); gr.addColorStop(1, lights ? 'rgba(2,3,8,.92)' : 'rgba(12,16,28,.6)');
    c.fillStyle = gr; c.fillRect(v.x - v.R, v.y - v.R, v.R * 2, v.R * 2);
    c.restore();
    void p;
  };
  // screen-space: arrows to a sabotage you can fix
  TR.screen = function (t, z) {
    if (!st || amDead() || phase() !== 'play') return;
    var sb = st.pub && st.pub.sabo; if (!sb) return;
    var m = st.map, pts = sb.k === 'lights' ? [m.trFix.lights] : m.trFix.reactor;
    pts.forEach(function (q) { if (X.edgeArrow) X.edgeArrow(q.x, q.y, '#ff3b4f', sb.k === 'lights' ? 'LIGHTS' : 'REACTOR', z); });
  };

  // ------------------------------------------------------------ what can I do right now?
  function nearestBody() { var p = myPos(), best = null, bd = REPORT_R; st.bodies.forEach(function (b) { var d = dist(b, p); if (d < bd && canSeePt(b)) { bd = d; best = b; } }); return best; }
  function killTarget() {
    if (!isTraitor() || (st.me && st.me.vent >= 0)) return null;
    var p = myPos(), best = null, bd = KILL_R, mates = st.me.mates || [];
    S.ents.forEach(function (e) { if (e.id === S.myId || e.dead || e.elim || e.trVent || mates.indexOf(e.id) >= 0) return; var d = dist(e, p); if (d < bd && canSee(e)) { bd = d; best = e; } });
    return best;
  }
  function useTarget() {
    if (!st || amDead() || phase() !== 'play') return null;
    var p = myPos(), m = st.map, sb = st.pub && st.pub.sabo;
    if (st.me && st.me.vent >= 0) return null;
    if (sb && sb.k === 'lights' && dist(p, m.trFix.lights) < NEAR) return { kind: 'fix', x: m.trFix.lights.x, y: m.trFix.lights.y, label: 'Fix lights' };
    if (sb && sb.k === 'reactor') for (var k = 0; k < 2; k++) if (dist(p, m.trFix.reactor[k]) < NEAR) return { kind: 'reactor', p: k, x: m.trFix.reactor[k].x, y: m.trFix.reactor[k].y, label: 'Hold the reactor' };
    if (canVent()) { for (var i = 0; i < m.trVents.length; i++) if (dist(p, m.trVents[i]) < VENT_R) return { kind: 'vent', v: m.trVents[i], x: m.trVents[i].x, y: m.trVents[i].y, label: 'Vent' }; }
    var best = null, bd = NEAR;
    if (st.me) st.me.tasks.forEach(function (id) { var q = m.trSt[id]; if (st.me.done.indexOf(id) >= 0 || !taskOpen(id)) return; var d = dist(q, p); if (d < bd) { bd = d; best = q; } });
    if (best) return { kind: 'task', q: best, x: best.x, y: best.y, label: best.name };
    if (dist(p, m.trTable) < TABLE_R) return { kind: 'button', x: m.trTable.x, y: m.trTable.y, label: 'Emergency meeting' };
    return null;
  }
  function doUse() {
    if (!st || amDead() || phase() !== 'play' || snow() < S.goAt) return;
    if (st.me && st.me.vent >= 0) { X.send({ t: 'trvent', op: 'out' }); SFX.vent(); return; }
    var u = useTarget(); if (!u) return;
    if (u.kind === 'task') openTask(u.q);
    else if (u.kind === 'button') {
      var left = (st.pub ? st.pub.btnAt : 0) - snow();
      if (!st.me || st.me.btn <= 0) X.toast('You already used your emergency meeting.', 1800);
      else if (left > 0) X.toast('The button is ready in ' + Math.ceil(left / 1000) + 's', 1500);
      else if (st.pub && st.pub.sabo && st.pub.sabo.k === 'reactor') X.toast('Not during a reactor meltdown!', 1600);
      else X.send({ t: 'trbutton' });
    }
    else if (u.kind === 'vent') { X.send({ t: 'trvent', op: 'in' }); SFX.vent(); }
    else if (u.kind === 'fix') openFix();
    else if (u.kind === 'reactor') { st.reactorHold = u.p; X.send({ t: 'trfix', p: u.p, on: 1 }); X.toast('Holding… someone else must hold the other panel!', 1800); }
  }
  function doReport() { var b = nearestBody(); if (b && !amDead() && phase() === 'play') X.send({ t: 'trreport', b: b.id }); }
  function doKill() {
    if (!isTraitor() || amDead() || phase() !== 'play') return;
    var left = st.me.killAt - snow(); if (left > 0) { X.toast('Kill ready in ' + Math.ceil(left / 1000) + 's', 1100); return; }
    var e = killTarget(); if (e) X.send({ t: 'trkill', id: e.id });
  }
  function shootTarget() {
    if (sub() !== 'sheriff' || (st.me && st.me.vent >= 0)) return null;
    var p = myPos(), best = null, bd = SHOOT_R;
    S.ents.forEach(function (e) { if (e.id === S.myId || e.dead || e.elim || e.trVent) return; var d = dist(e, p); if (d < bd && canSee(e)) { bd = d; best = e; } });
    return best;
  }
  function doShoot() {
    if (sub() !== 'sheriff' || amDead() || phase() !== 'play') return;
    var left = (st.me.shootAt || 0) - snow(); if (left > 0) { X.toast('Your gun is ready in ' + Math.ceil(left / 1000) + 's', 1100); return; }
    var e = shootTarget(); if (!e) { X.toast('Get closer to someone to shoot.', 1200); return; }
    X.send({ t: 'trshoot', id: e.id });
  }
  function doVitals() {
    if (sub() !== 'scientist' || amDead() || phase() !== 'play') return;
    if (st.vitOpen) { closeVitals(); return; }
    var left = (st.me.vitAt || 0) - snow();
    if (left > 0 && st.vit) { showVitals(); return; }
    if (left > 0) { X.toast('Vitals recharge in ' + Math.ceil(left / 1000) + 's', 1100); return; }
    X.send({ t: 'trvitals' });
  }
  function closeVitals() { if (!st) return; st.vitOpen = false; var v = $('trVit'); if (v) v.classList.add('hidden'); }
  function showVitals() {
    if (!st || !st.vit) return;
    var el = $('trVit');
    if (!el) {
      el = document.createElement('div'); el.id = 'trVit'; el.className = 'hidden'; document.getElementById('trUi').appendChild(el);
      el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('[data-x]')) closeVitals(); else if (e.target.closest('[data-r]')) doVitals2(); });
      var cs = document.createElement('style');
      cs.textContent = '#trVit{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(2,6,14,.62);backdrop-filter:blur(3px)}#trVit.hidden{display:none}' +
        '#trVit .vw{width:min(560px,92vw);max-height:84vh;overflow:auto;padding:18px 18px 14px;border-radius:20px;background:linear-gradient(180deg,#0d2a2a,#071618);border:3px solid #2ea98a;box-shadow:0 0 0 4px #04100f,0 18px 50px rgba(0,0,0,.6);font-family:Inter,system-ui,sans-serif;color:#dffcf3}' +
        '#trVit h3{margin:0 0 2px;font:800 22px Fredoka,Inter,sans-serif;letter-spacing:.06em;color:#5ef0c8;display:flex;justify-content:space-between;align-items:center}#trVit h3 button{border:0;background:#123d38;color:#bff;border-radius:10px;width:34px;height:34px;font-size:18px;cursor:pointer}' +
        '#trVit .sub{font-size:12px;opacity:.7;margin-bottom:12px}#trVit .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}' +
        '#trVit .p{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:#0a201f;border:2px solid #15403a;font-weight:700;font-size:13px}#trVit .p .pf{flex:none}#trVit .p .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
        '#trVit .p small{display:block;font-size:10px;letter-spacing:.08em;font-weight:800}#trVit .p.ok small{color:#5ef0c8}#trVit .p.dead{background:#2a0c10;border-color:#5a1820}#trVit .p.dead small{color:#ff5c6c}#trVit .p.dead .pf{filter:grayscale(1) brightness(.6)}#trVit .p.out{opacity:.55}#trVit .p.out small{color:#9aa7c0}' +
        '#trVit .ecg{height:34px;margin:0 0 10px;background:linear-gradient(90deg,transparent,rgba(94,240,200,.08),transparent)}#trVit .ecg path{stroke:#5ef0c8;stroke-width:2;fill:none;stroke-dasharray:600;animation:trEcg 1.6s linear infinite}@keyframes trEcg{from{stroke-dashoffset:600}to{stroke-dashoffset:0}}' +
        '#trVit .ft{display:flex;justify-content:space-between;align-items:center;margin-top:12px;font-size:12px;opacity:.85}#trVit .ft button{border:0;border-radius:10px;padding:8px 14px;font-weight:800;background:#2ea98a;color:#032;cursor:pointer}#trVit .ft button[disabled]{opacity:.45;cursor:default}';
      document.head.appendChild(cs);
    }
    var by = {}; st.vit.list.forEach(function (q) { by[q[0]] = q[1]; });
    var rows = []; S.ents.forEach(function (e) { rows.push(e); });
    rows.sort(function (a, b) { return (by[a.id] || 0) - (by[b.id] || 0) || String(a.nick).localeCompare(String(b.nick)); });
    var cards = rows.map(function (e) { var k = by[e.id] || 0, c = k === 1 ? 'dead' : k === 2 ? 'out' : 'ok'; return '<div class="p ' + c + '">' + face(e, 34) + '<span class="nm">' + esc(e.nick) + '<small>' + (k === 1 ? 'DEAD' : k === 2 ? 'EJECTED' : 'OK') + '</small></span></div>'; }).join('');
    var ago = Math.max(0, Math.round((snow() - st.vit.at) / 1000));
    var left = Math.max(0, Math.ceil(((st.me.vitAt || 0) - snow()) / 1000));
    el.innerHTML = '<div class="vw"><h3>VITALS<button data-x="1" aria-label="Close">✕</button></h3><div class="sub">Reading from ' + (ago < 2 ? 'just now' : ago + 's ago') + '. Nobody else can see this screen.</div>' +
      '<svg class="ecg" viewBox="0 0 600 34" preserveAspectRatio="none"><path d="M0 17h120l10-12 12 26 10-14h140l10-12 12 26 10-14h276"/></svg><div class="g">' + cards + '</div>' +
      '<div class="ft"><span>' + rows.filter(function (e) { return !by[e.id]; }).length + ' of ' + rows.length + ' alive</span><button data-r="1"' + (left ? ' disabled' : '') + '>' + (left ? 'Recharging ' + left + 's' : 'Refresh') + '</button></div></div>';
    el.classList.remove('hidden'); st.vitOpen = true;
  }
  function doVitals2() { if (st && st.me && (st.me.vitAt || 0) <= snow()) X.send({ t: 'trvitals' }); }
  function doSabo(k) {
    if (!isTraitor() || amDead() || phase() !== 'play') return;
    var left = (st.pub ? st.pub.saboCdAt : 0) - snow();
    if (st.pub && st.pub.sabo) { X.toast('Already sabotaged.', 1200); return; }
    if (left > 0) { X.toast('Sabotage ready in ' + Math.ceil(left / 1000) + 's', 1200); return; }
    X.send({ t: 'trsabo', k: k }); toggleSaboMenu(false);
  }

  // ------------------------------------------------------------ input hooks
  TR.locked = function () { return !!(st && (st.task || st.fixOpen || phase() !== 'play' || (st.me && st.me.vent >= 0) || (st.meetOpen))); };
  TR.key = function (k) {
    if (!st) return false;
    if (k === 'escape') { if (st.vitOpen) { closeVitals(); return true; } if (st.task || st.fixOpen) { closeTask(); return true; } if (st.saboMenu) { toggleSaboMenu(false); return true; } if (st.mapOpen) { toggleMap(false); return true; } return false; }
    if (st.meetOpen) return k !== 'enter';
    if (st.task || st.fixOpen) return true;
    if (k === 'e' || k === ' ') { doUse(); return true; }
    if (k === 'r') { doReport(); return true; }
    if (k === 'q') { if (sub() === 'sheriff') doShoot(); else doKill(); return true; }
    if (k === 'f') { if (isTraitor()) toggleSaboMenu(); else if (sub() === 'scientist') doVitals(); return true; }
    if (k === 'm' || k === 'tab') { toggleMap(); return true; }
    if (st.me && st.me.vent >= 0 && (k === 'a' || k === 'd' || k === 'arrowleft' || k === 'arrowright')) { ventHop(k === 'a' || k === 'arrowleft' ? -1 : 1); return true; }
    return false;
  };
  TR.keyUp = function (k) { if (st && (k === 'e' || k === ' ') && st.reactorHold != null) { X.send({ t: 'trfix', p: st.reactorHold, on: 0 }); st.reactorHold = null; } };
  function ventHop(dir) {
    var vs = st.map.trVents, cur = vs[st.me.vent]; if (!cur) return;
    var group = vs.filter(function (q) { return q.g === cur.g; }), i = group.indexOf(cur);
    var to = group[(i + dir + group.length) % group.length]; X.send({ t: 'trvent', op: 'go', to: to.id }); SFX.vent();
  }
  TR.touch = function (btn) { if (btn === 'atk') { if (isTraitor() && killTarget()) doKill(); else if (sub() === 'sheriff' && shootTarget()) doShoot(); else doUse(); } else if (btn === 'use') doUse(); return true; };
  // moving away from the reactor panel lets go of it
  TR.update = function () {
    if (!st || S.game !== 'traitor') return;
    if (st.reactorHold != null) { var p = myPos(), q = st.map.trFix.reactor[st.reactorHold]; if (!q || dist(p, q) > NEAR || !st.pub || !st.pub.sabo) { if (st.pub && st.pub.sabo) X.send({ t: 'trfix', p: st.reactorHold, on: 0 }); st.reactorHold = null; } }
    if (st.task && st.task.q && dist(myPos(), st.task.q) > NEAR + 6) closeTask();
    if (now() - (st.hudAt || 0) > 250) renderHud(false);
  };

  // ------------------------------------------------------------ DOM: HUD, buttons, task list
  // One look everywhere: dark glass cards, cyan for crew, red for traitors, gold for your tasks.
  var portraits = {};
  function portrait(look, px) {
    px = px || 56;
    var key = JSON.stringify(look || {}) + px; if (portraits[key]) return portraits[key];
    var cv = mkCanvas(px * 2, px * 2), g = cv.getContext('2d');
    try { g.translate(px, px * 1.78); g.scale(px / 30, px / 30); SC.art.drawGim(g, 0, 0, look || {}, { t: 0, dir: 0, moving: false, scale: 1, shadow: false }); } catch (e) {}
    return (portraits[key] = cv.toDataURL());
  }
  function face(e, px, extra) { return '<span class="pf' + (extra ? ' ' + extra : '') + '" style="--c:' + col(e.team) + ';width:' + px + 'px;height:' + px + 'px"><img alt="" src="' + portrait(e.look, px) + '"></span>'; }
  function buildUi() {
    if ($('trUi')) return;
    var css = document.createElement('style');
    css.textContent = [
      ':root{--tr-bg:rgba(8,12,22,.84);--tr-line:rgba(150,180,255,.16);--tr-crew:#46b6ff;--tr-bad:#ff4057;--tr-gold:#ffd166;--tr-ok:#4ee28f;--tr-dim:#93a3c4}',
      '#trUi{position:fixed;inset:0;pointer-events:none;z-index:40;font-family:Fredoka,"Baloo 2",Fredoka,Inter,system-ui,sans-serif;color:#eef2ff}',
      '#trUi.hidden{display:none}',
      '.trc{background:var(--tr-bg);border:1px solid var(--tr-line);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.05);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',
      '#trUi .tasks{position:absolute;left:14px;top:12px;width:min(320px,48vw);padding:12px 14px 12px;pointer-events:auto}',
      '#trUi .th{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:7px}',
      '#trUi .th b{font-size:11px;font-weight:800;letter-spacing:.14em;color:var(--tr-dim)}', '#trUi .th span{font-size:15px;font-weight:800;font-variant-numeric:tabular-nums}',
      '#trUi .tb{position:relative;height:12px;border-radius:999px;background:#0d1626;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}',
      '#trUi .tb i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#2fc47a,#5cf2a4);border-radius:999px;transition:width .6s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 14px rgba(78,226,143,.55)}',
      '#trUi .tb u{position:absolute;top:0;bottom:0;width:1px;background:rgba(0,0,0,.35)}',
      '#trUi .tl{margin-top:11px;display:flex;flex-direction:column;gap:5px;font-size:13px}',
      '#trUi .tl .r{display:flex;align-items:center;gap:8px;line-height:1.25}', '#trUi .tl .ck{flex:none;width:16px;height:16px;border-radius:50%;border:2px solid #3b4a6b;display:grid;place-items:center}',
      '#trUi .tl .r.d{color:#6f7f9f}', '#trUi .tl .r.d .ck{background:var(--tr-ok);border-color:var(--tr-ok)}', '#trUi .tl .r.d .ck:after{content:"";width:6px;height:3px;border:2px solid #0b1a12;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px)}',
      '#trUi .tl .rm{font-size:10px;font-weight:800;letter-spacing:.06em;color:#9fb3d9;background:#162238;border-radius:5px;padding:2px 6px;flex:none}',
      '#trUi .tl .nt{flex:1;min-width:0}', '#trUi .tl .r.d .nt{text-decoration:line-through}',
      '#trUi .note{margin-top:9px;padding-top:9px;border-top:1px solid var(--tr-line);font-size:12px;color:var(--tr-dim)}', '#trUi .note.bad{color:#ff8b98}',
      '#trUi .tasks .fold{position:absolute;right:10px;top:9px;width:26px;height:22px;border-radius:7px;border:0;background:transparent;color:var(--tr-dim);cursor:pointer;font-weight:900}',
      '#trUi .tasks.min .tl,#trUi .tasks.min .note{display:none}', '#trUi .tasks .r.lk{opacity:.45}', '#trUi .tasks .r em{font-style:normal;font-size:10px;font-weight:800;color:#8fd2ff;margin-left:4px}',
      '#trUi .role{position:absolute;right:14px;top:12px;display:flex;align-items:center;gap:8px;padding:7px 12px 7px 8px;font-size:12px;font-weight:800;letter-spacing:.12em}',
      '#trUi .role .ic{width:24px;height:24px;border-radius:7px;display:grid;place-items:center}', '#trUi .role svg{width:15px;height:15px}',
      '#trUi .alert{position:absolute;left:50%;top:12px;transform:translateX(-50%);min-width:min(420px,70vw);padding:9px 16px 10px;border-color:rgba(255,64,87,.6);background:rgba(60,8,16,.9);text-align:center;animation:trp 1s ease-in-out infinite alternate}',
      '#trUi .alert b{display:block;font-size:14px;font-weight:900;letter-spacing:.08em;color:#ffd6da}', '#trUi .alert small{display:block;font-size:12px;color:#ffb3bb;margin-top:2px}',
      '#trUi .alert .ab2{height:5px;border-radius:9px;background:rgba(255,255,255,.12);margin-top:7px;overflow:hidden}', '#trUi .alert .ab2 i{display:block;height:100%;background:#ff4057}',
      '@keyframes trp{from{box-shadow:0 0 0 rgba(255,64,87,0)}to{box-shadow:0 0 28px rgba(255,64,87,.75)}}',
      '#trUi .acts{position:absolute;right:18px;bottom:18px;display:flex;gap:12px;align-items:flex-end;pointer-events:auto}',
      '#trUi .trbtn{--rc:#46b6ff;position:relative;width:86px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}',
      '#trUi .trbtn .o{position:relative;width:78px;height:78px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 50% 35%,#24324f,#111a2c);box-shadow:0 6px 18px rgba(0,0,0,.5),inset 0 0 0 2px rgba(255,255,255,.08);transition:transform .12s}',
      '#trUi .trbtn:not(.off):hover .o{transform:translateY(-2px)}', '#trUi .trbtn:not(.off):active .o{transform:scale(.94)}',
      '#trUi .trbtn .o:before{content:"";position:absolute;inset:-4px;border-radius:50%;background:conic-gradient(var(--rc) calc(var(--p,1)*360deg),rgba(255,255,255,.08) 0);-webkit-mask:radial-gradient(circle,transparent 39px,#000 40px);mask:radial-gradient(circle,transparent 39px,#000 40px)}',
      '#trUi .trbtn svg{width:32px;height:32px;color:#eaf2ff;position:relative}',
      '#trUi .trbtn .lb{font-size:12px;font-weight:800;letter-spacing:.04em;text-shadow:0 1px 2px #000}',
      '#trUi .trbtn .k{position:absolute;right:2px;top:-2px;min-width:20px;height:20px;padding:0 5px;border-radius:6px;background:#0b1220;border:1px solid var(--tr-line);font-size:11px;font-weight:800;display:grid;place-items:center;color:var(--tr-dim)}',
      '#trUi .trbtn .cd{position:absolute;inset:0;display:grid;place-items:center;font-size:26px;font-weight:900;background:rgba(5,8,16,.55);border-radius:50%}',
      '#trUi .trbtn.off{cursor:default}', '#trUi .trbtn.off .o{filter:grayscale(.7) brightness(.6)}', '#trUi .trbtn.off .lb{opacity:.5}',
      '#trUi .trbtn.kill{--rc:#ff4057}', '#trUi .trbtn.kill .o{background:radial-gradient(circle at 50% 35%,#7a1626,#3a0912)}',
      '#trUi .trbtn.rep{--rc:#ffb02e}', '#trUi .trbtn.rep .o{background:radial-gradient(circle at 50% 35%,#6e4a12,#33210a)}',
      '#trUi .trbtn.sab{--rc:#c06bff}', '#trUi .trbtn.sab .o{background:radial-gradient(circle at 50% 35%,#4c2366,#21102e)}',
      '#trUi .trbtn.use.hot .o{box-shadow:0 0 0 3px rgba(255,209,102,.55),0 0 26px rgba(255,209,102,.45)}',
      '#trUi .trbtn.sm{width:62px}', '#trUi .trbtn.sm .o{width:56px;height:56px}', '#trUi .trbtn.sm .o:before{-webkit-mask:radial-gradient(circle,transparent 28px,#000 29px);mask:radial-gradient(circle,transparent 28px,#000 29px)}', '#trUi .trbtn.sm svg{width:24px;height:24px}',
      '#trUi .sabm{position:absolute;right:18px;bottom:132px;padding:8px;display:flex;flex-direction:column;gap:6px;pointer-events:auto;width:250px}',
      '#trUi .sabm button{display:flex;gap:10px;align-items:center;background:#1a1426;color:#fff;border:1px solid rgba(192,107,255,.3);border-radius:10px;padding:10px 12px;font:inherit;cursor:pointer;text-align:left}',
      '#trUi .sabm button:hover{background:#2a1a3c}', '#trUi .sabm b{display:block;font-size:13px}', '#trUi .sabm small{display:block;font-size:11px;color:#b9a6d6}', '#trUi .sabm svg{width:22px;height:22px;flex:none;color:#d6a6ff}',
      '#trUi .vent{position:absolute;left:50%;bottom:130px;transform:translateX(-50%);padding:10px 14px;display:flex;align-items:center;gap:10px;font-size:13px;pointer-events:auto}',
      '#trUi .vent button{background:#1d2840;color:#fff;border:1px solid var(--tr-line);border-radius:9px;padding:8px 13px;font:800 13px Fredoka,Inter,system-ui,sans-serif;cursor:pointer}', '#trUi .vent button.out{background:#7a1626}',
      '#trFlash{position:fixed;inset:0;z-index:45;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(255,40,60,0) 40%,rgba(255,30,50,.55));transition:opacity .5s}',
      '.pf{display:inline-grid;place-items:center;border-radius:12px;background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--c) 45%,#1b2438),#0e1524);box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--c) 70%,transparent);overflow:hidden;flex:none}',
      '.pf img{width:100%;height:100%;object-fit:contain}', '.pf.dead img{filter:grayscale(1) brightness(.5)}',
      body_hide(),
      'body.g-traitor #hudBtns .hbtn{background:rgba(8,12,22,.84)!important;border:1px solid rgba(150,180,255,.16)!important;color:#cfe0ff!important;border-radius:12px!important;box-shadow:0 6px 18px rgba(0,0,0,.4)!important;backdrop-filter:blur(8px)}',
      'body.g-traitor #hudBtns{top:64px!important}body.g-traitor #gQc{display:none!important}',
      'body.g-traitor #bwin{background:rgba(8,12,22,.84)!important;border:1px solid rgba(150,180,255,.16)!important;border-radius:12px!important}body.g-traitor #bwsend{background:linear-gradient(#3a8eea,#2263b8)!important;border:0!important;border-radius:12px!important;box-shadow:none!important}',
      '#trUi .role small{font-weight:700;letter-spacing:.04em;color:var(--tr-dim);margin-left:2px}',
      '@media (max-width:700px){#trUi .trbtn{width:64px}#trUi .trbtn .o{width:58px;height:58px}#trUi .trbtn .o:before{-webkit-mask:radial-gradient(circle,transparent 29px,#000 30px);mask:radial-gradient(circle,transparent 29px,#000 30px)}#trUi .trbtn svg{width:24px;height:24px}#trUi .trbtn .k{display:none}#trUi .acts{gap:6px;right:10px;bottom:12px}#trUi .tasks{width:min(214px,54vw);padding:9px 10px;left:8px;top:8px}#trUi .tl{font-size:11px}#trUi .tl .rm{display:none}#trUi .note{font-size:11px}#trUi .role{right:8px;top:8px;padding:6px 9px 6px 6px;font-size:11px}#trUi .role small{display:block;margin:0;font-size:10px}#trUi .alert{min-width:0;width:calc(100vw - 24px);top:auto;bottom:118px}#trUi .vent{white-space:nowrap;bottom:118px;padding:8px 10px;gap:6px}#trUi .vent button{padding:8px 10px}#trUi .sabm{bottom:110px;right:10px}}',
      '@media (pointer:coarse){body.g-traitor #bwchat{display:none!important}}',
      // task panel
      '#trPanel{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(2,4,10,.55);backdrop-filter:blur(2px)}', '#trPanel.hidden{display:none}',
      '#trPanel .box{width:min(470px,94vw);padding:18px 20px 20px;color:#eef2ff;font-family:Fredoka,Inter,system-ui,sans-serif;position:relative;background:linear-gradient(#15203a,#0c1323);border:1px solid rgba(150,180,255,.22);border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6)}',
      '#trPanel .box:before{content:"";position:absolute;left:18px;right:18px;top:0;height:3px;border-radius:0 0 4px 4px;background:var(--kc,#46b6ff);box-shadow:0 0 16px var(--kc,#46b6ff)}',
      '#trPanel h3{margin:0 0 3px;font-size:19px;font-weight:900}', '#trPanel .sub{color:var(--tr-dim);font-size:13px;margin-bottom:14px}', '#trPanel .sub b{color:#eef2ff}',
      '#trPanel .x{position:absolute;right:12px;top:12px;width:34px;height:34px;border-radius:10px;border:1px solid var(--tr-line);background:#1a2540;color:#fff;font-size:18px;cursor:pointer}',
      '#trPanel .screen{background:#050a14;border-radius:14px;padding:14px;box-shadow:inset 0 0 0 1px rgba(120,170,255,.12),inset 0 0 40px rgba(60,120,255,.08)}',
      '#trPanel .bigbtn{width:100%;height:84px;border-radius:16px;border:0;background:linear-gradient(#3a8eea,#2263b8);color:#fff;font:900 20px Fredoka,Inter,system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;user-select:none;touch-action:none;box-shadow:0 6px 0 #133b70,0 10px 24px rgba(0,0,0,.4)}',
      '#trPanel .bigbtn.on{transform:translateY(4px);box-shadow:0 2px 0 #133b70;background:linear-gradient(#36c27c,#1f8f55)}',
      '#trPanel .prog{height:12px;border-radius:999px;background:#0d1626;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);overflow:hidden;margin:14px 0 2px}', '#trPanel .prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2fc47a,#5cf2a4);box-shadow:0 0 12px rgba(78,226,143,.6)}',
      '#trPanel .wires{display:flex;justify-content:space-between;position:relative;height:230px}', '#trPanel .wires .col{display:flex;flex-direction:column;justify-content:space-around;z-index:1}',
      '#trPanel .wires .n{width:50px;height:26px;border-radius:6px;cursor:pointer;box-shadow:inset 0 -6px 0 rgba(0,0,0,.25),0 0 0 3px #1a2338}', '#trPanel .wires .n.sel{box-shadow:inset 0 -6px 0 rgba(0,0,0,.25),0 0 0 3px #fff,0 0 18px #fff}', '#trPanel .wires svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
      '#trPanel .dial{position:relative;height:64px;border-radius:12px;background:repeating-linear-gradient(90deg,#0d1626 0 19px,#121e33 19px 20px);overflow:hidden}', '#trPanel .dial .zone{position:absolute;top:0;bottom:0;background:rgba(78,226,143,.22);border-left:2px solid var(--tr-ok);border-right:2px solid var(--tr-ok)}', '#trPanel .dial .ndl{position:absolute;top:6px;bottom:6px;width:4px;border-radius:4px;background:var(--tr-gold);box-shadow:0 0 12px var(--tr-gold)}',
      '#trPanel .dots{display:flex;gap:8px;justify-content:center;margin:14px 0}', '#trPanel .dots i{width:14px;height:14px;border-radius:50%;background:#1a2540}', '#trPanel .dots i.on{background:var(--tr-ok);box-shadow:0 0 10px var(--tr-ok)}',
      '#trPanel .code{font:900 36px ui-monospace,Menlo,Consolas,monospace;letter-spacing:.24em;text-align:center;color:#c9a6ff;text-shadow:0 0 14px rgba(201,166,255,.6);padding:6px 0}', '#trPanel .code.in{color:var(--tr-ok);text-shadow:0 0 14px rgba(78,226,143,.5);border-top:1px dashed rgba(255,255,255,.1)}',
      '#trPanel .keys{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}', '#trPanel .keys button{height:54px;border-radius:12px;border:0;background:#1a2540;color:#fff;font:800 20px Fredoka,Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #0b1220}', '#trPanel .keys button:active{transform:translateY(3px);box-shadow:0 1px 0 #0b1220}',
      '#trPanel .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}', '#trPanel .grid button{height:86px;border-radius:14px;border:0;background:#141f35;cursor:pointer;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);color:#fff;font:800 14px Fredoka,Inter,system-ui,sans-serif;transition:background .12s}', '#trPanel .grid button.lit{background:#ff9f6b;box-shadow:0 0 22px rgba(255,159,107,.8)}',
      '#trPanel .grid.sw button.lit{background:#2fc47a;box-shadow:0 0 18px rgba(78,226,143,.6)}',
      '#trPanel .ok{color:var(--tr-ok);font-weight:900;text-align:center;margin-top:12px;letter-spacing:.04em}',
      // meeting
      '#trMeet{position:fixed;inset:0;z-index:70;display:grid;place-items:center;background:radial-gradient(ellipse at center,rgba(10,16,32,.7),rgba(2,4,10,.92));font-family:Fredoka,Inter,system-ui,sans-serif;color:#eef2ff;padding:10px}',
      '#trMeet.hidden{display:none}',
      '#trMeet .tab{width:min(920px,100%);max-height:96vh;display:flex;flex-direction:column;background:linear-gradient(#131d34,#0b1222);border:1px solid rgba(150,180,255,.2);border-radius:22px;box-shadow:0 30px 90px rgba(0,0,0,.7);overflow:hidden;animation:trin .35s cubic-bezier(.2,.9,.2,1.15)}',
      '@keyframes trin{from{transform:scale(.9);opacity:0}to{transform:none;opacity:1}}',
      '#trMeet .hd{padding:14px 18px;display:flex;align-items:center;gap:12px;border-bottom:1px solid var(--tr-line)}',
      '#trMeet .hd .hi{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;flex:none}', '#trMeet .hd .hi svg{width:24px;height:24px}',
      '#trMeet .hd .tt{flex:1;min-width:0}', '#trMeet .hd b{display:block;font-size:20px;font-weight:900;letter-spacing:.04em}', '#trMeet .hd small{display:block;font-size:12px;color:var(--tr-dim);margin-top:1px}',
      '#trMeet .clock{min-width:120px;text-align:right}', '#trMeet .clock b{font-size:22px;font-variant-numeric:tabular-nums}', '#trMeet .clock small{font-size:11px;color:var(--tr-dim);letter-spacing:.08em}',
      '#trMeet .tbar{height:4px;background:rgba(255,255,255,.06)}', '#trMeet .tbar i{display:block;height:100%;background:var(--tr-gold);transition:width .5s linear}',
      '#trMeet .bd{display:flex;gap:14px;padding:14px;min-height:0;flex:1}', '@media (max-width:720px){#trMeet .bd{flex-direction:column}#trMeet .ch{min-height:180px}#trMeet .ps{grid-template-columns:1fr 1fr;max-height:40vh}#trMeet .p{font-size:12px;gap:6px;padding:5px 6px 5px 5px}#trMeet .p .pf{width:32px!important;height:32px!important}#trMeet .hd b{font-size:16px}}',
      '#trMeet .ps{flex:3;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;align-content:start;overflow:auto;padding:2px}',
      '#trMeet .p{display:flex;align-items:center;gap:10px;padding:7px 10px 7px 7px;border-radius:14px;background:#17213a;border:1px solid rgba(255,255,255,.05);cursor:pointer;position:relative;text-align:left;color:#eef2ff;font:700 14px Fredoka,Inter,system-ui,sans-serif;transition:background .12s,transform .12s}',
      '#trMeet .p:hover:not(.dead){background:#1e2b4a}', '#trMeet .p.dead{cursor:default;opacity:.45}', '#trMeet .p.dead .nm{text-decoration:line-through}',
      '#trMeet .p.sel{background:#2a2a14;box-shadow:0 0 0 2px var(--tr-gold),0 0 18px rgba(255,209,102,.35)}', '#trMeet .p.mine{box-shadow:0 0 0 2px var(--tr-crew)}',
      '#trMeet .p .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}', '#trMeet .p .nm small{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--tr-dim)}',
      '#trMeet .p .st{position:absolute;right:8px;top:-7px;font-size:9px;font-weight:900;letter-spacing:.08em;padding:3px 7px;border-radius:6px;background:#2f8f5a;color:#e6fff0;transform:rotate(4deg);box-shadow:0 2px 6px rgba(0,0,0,.4)}',
      '#trMeet .p .vs{display:flex;gap:2px;flex-wrap:wrap;max-width:70px;justify-content:flex-end}', '#trMeet .p .vs .pf{border-radius:6px}',
      '#trMeet .p.skip{cursor:default;justify-content:space-between;background:#121a2e}',
      '#trMeet .ch{flex:2;display:flex;flex-direction:column;min-height:240px;background:#0a1120;border-radius:16px;border:1px solid var(--tr-line);overflow:hidden}',
      '#trMeet .log{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;font-size:13px;line-height:1.4}',
      '#trMeet .msg{display:flex;gap:8px;align-items:flex-start}', '#trMeet .msg .pf{border-radius:9px}', '#trMeet .msg .bb{background:#16203a;border-radius:4px 12px 12px 12px;padding:6px 10px;max-width:100%}', '#trMeet .msg .bb b{display:block;font-size:11px;margin-bottom:1px}', '#trMeet .msg.me{flex-direction:row-reverse}', '#trMeet .msg.me .bb{background:#1c3a63;border-radius:12px 4px 12px 12px}', '#trMeet .msg.g{opacity:.6;font-style:italic}',
      '#trMeet .sys{align-self:center;font-size:12px;font-weight:700;color:var(--tr-gold);background:rgba(255,209,102,.08);border-radius:999px;padding:4px 12px}',
      '#trMeet .in{display:flex;gap:6px;padding:8px;border-top:1px solid var(--tr-line)}', '#trMeet .in input{flex:1;min-width:0;background:#141f36;border:1px solid var(--tr-line);border-radius:10px;color:#fff;padding:9px 11px;font:600 14px Fredoka,Inter,system-ui,sans-serif;outline:none}', '#trMeet .in input:focus{border-color:var(--tr-crew)}',
      '#trMeet button.pri,#trMeet .in button{background:linear-gradient(#3a8eea,#2263b8);border:0;border-radius:10px;color:#fff;padding:9px 16px;font:800 13px Fredoka,Inter,system-ui,sans-serif;cursor:pointer}',
      '#trMeet .ft{display:flex;gap:10px;justify-content:space-between;align-items:center;padding:12px 16px;border-top:1px solid var(--tr-line)}', '#trMeet .ft .hint{color:var(--tr-dim);font-size:13px}',
      '#trMeet button.sk{background:#25314d;border:0;border-radius:10px;color:#fff;padding:9px 16px;font:800 13px Fredoka,Inter,system-ui,sans-serif;cursor:pointer}', '#trMeet button:disabled{opacity:.35;cursor:default}',
      // eject + splash + reveal + map
      '#trEject{position:fixed;inset:0;z-index:75;background:#03050b;display:flex;align-items:center;justify-content:center;flex-direction:column;font-family:Fredoka,Inter,system-ui,sans-serif;color:#fff;text-align:center}',
      '#trEject.hidden{display:none}', '#trEject canvas{position:absolute;inset:0;width:100%;height:100%}', '#trEject .t{position:relative;font-size:clamp(22px,4vw,42px);font-weight:900;text-shadow:0 2px 12px #000}', '#trEject .s{position:relative;margin-top:12px;font-size:18px;font-weight:700;color:var(--tr-dim);min-height:24px}',
      '#trSplash,#trReveal{position:fixed;inset:0;z-index:72;display:flex;align-items:center;justify-content:center;flex-direction:column;font-family:Fredoka,Inter,system-ui,sans-serif;color:#fff;text-align:center;pointer-events:none;padding:20px;transition:opacity .6s}',
      '#trSplash{background:radial-gradient(ellipse at center,rgba(60,6,14,.75),rgba(3,4,10,.94))}', '#trSplash.hidden,#trReveal.hidden{display:none}',
      '#trSplash .t,#trReveal .t{font-size:clamp(36px,8vw,92px);font-weight:900;letter-spacing:.04em;line-height:1}', '#trSplash .s,#trReveal .s{margin-top:14px;font-size:17px;font-weight:600;color:#cfd8ee;max-width:600px}',
      '#trReveal{background:radial-gradient(ellipse at 50% 60%,var(--rv,rgba(20,60,120,.55)),rgba(2,3,8,.97) 70%);z-index:74}', '#trReveal .k{font-size:14px;font-weight:800;letter-spacing:.3em;color:var(--tr-dim);margin-bottom:10px}',
      '#trReveal .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:28px;max-width:900px}', '#trReveal .row .pf{animation:trup .6s cubic-bezier(.2,.9,.2,1.2) backwards}', '@keyframes trup{from{transform:translateY(30px);opacity:0}}',
      '#trReveal .t{animation:trzoom .7s cubic-bezier(.2,.9,.2,1.1)}', '@keyframes trzoom{from{transform:scale(1.6);opacity:0;filter:blur(8px)}}',
      '#trMap{position:fixed;inset:0;z-index:58;display:grid;place-items:center;background:rgba(2,4,10,.7);backdrop-filter:blur(3px)}', '#trMap.hidden{display:none}', '#trMap .mw{position:relative;padding:14px;border-radius:20px}', '#trMap canvas{display:block;max-width:92vw;max-height:80vh;border-radius:12px}', '#trMap .mh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-weight:900;letter-spacing:.1em;font-size:13px;color:var(--tr-dim)}', '#trMap .mh span{font-weight:600;letter-spacing:0;font-size:12px}',
    ].join('\n');
    document.head.appendChild(css);
    var ui = document.createElement('div'); ui.id = 'trUi'; ui.className = 'hidden';
    ui.innerHTML = '<div class="tasks trc" id="trTasks"><button class="fold" id="trFold" aria-label="Show or hide the task list">–</button><div class="th"><b>SHIP TASKS</b><span id="trPct">0%</span></div><div class="tb"><i id="trFill" style="width:0"></i><u style="left:25%"></u><u style="left:50%"></u><u style="left:75%"></u></div><div class="tl" id="trList"></div><div class="note" id="trNote"></div></div>' +
      '<div class="role trc" id="trRole"></div><div class="alert trc hidden" id="trAlert"></div><div class="vent trc hidden" id="trVent"></div>' +
      '<div class="sabm trc hidden" id="trSab"><button data-k="lights">' + ICON.bulb + '<span><b>Lights out</b><small>The crew can barely see for a minute</small></span></button><button data-k="reactor">' + ICON.atom + '<span><b>Reactor meltdown</b><small>Two crew must fix it within 40s, or you win</small></span></button></div>' +
      '<div class="acts" id="trActs"></div>';
    document.body.appendChild(ui);
    ['trPanel', 'trMeet', 'trEject', 'trSplash', 'trMap', 'trReveal'].forEach(function (id) { var d = document.createElement('div'); d.id = id; d.className = 'hidden'; document.body.appendChild(d); });
    var fl = document.createElement('div'); fl.id = 'trFlash'; document.body.appendChild(fl);
    if (innerWidth < 700) { $('trTasks').classList.add('min'); $('trFold').textContent = '+'; }
    $('trFold').onclick = function () { var t = $('trTasks'); t.classList.toggle('min'); this.textContent = t.classList.contains('min') ? '+' : '–'; };
    $('trSab').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) doSabo(b.dataset.k); });
    $('trActs').addEventListener('click', function (e) {
      var b = e.target.closest('.trbtn'); if (!b || b.classList.contains('off')) return;
      var a = b.dataset.a; if (a === 'use') doUse(); else if (a === 'rep') doReport(); else if (a === 'kill') doKill(); else if (a === 'shoot') doShoot(); else if (a === 'vit') doVitals(); else if (a === 'sab') toggleSaboMenu(); else if (a === 'map') toggleMap();
    });
    $('trActs').addEventListener('pointerup', function () { TR.keyUp('e'); });
    $('trVent').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'out') { X.send({ t: 'trvent', op: 'out' }); SFX.vent(); } else ventHop(+b.dataset.d); });
    $('trMap').addEventListener('click', function () { toggleMap(false); });
  }
  function body_hide() { return 'body.g-traitor #hpRow,body.g-traitor #hotbar,body.g-traitor #mini,body.g-traitor #timerP,body.g-traitor #heldName,body.g-traitor #resP,body.g-traitor #teamsP,body.g-traitor #tAtk,body.g-traitor #tPlace,body.g-traitor #tUse,body.g-traitor #armorChip,body.g-traitor #prompt,body.g-traitor #hubMapCv,body.g-traitor #intro,body.g-traitor #mgTop,body.g-traitor #feed,body.g-traitor #crosshair{display:none!important}'; }
  var ICON = {
    shoot: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>',
    vit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h4l2-5 4 10 2-5h8"/></svg>',
    use: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5a2 2 0 0 1 4 0v6"/><path d="M13 10V8a2 2 0 0 1 4 0v4"/><path d="M17 11a2 2 0 0 1 4 0v3a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-2.5-4a2 2 0 0 1 3.4-2L9 14"/></svg>',
    rep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6"/><path d="M18 6a8 8 0 0 1 0 12"/></svg>',
    kill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/></svg>',
    sab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3z"/><path d="M9 3v15"/><path d="M15 6v15"/></svg>',
    vent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M6 10h12M6 14h12"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    ghost: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 10h.01M15 10h.01M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
    atom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/></svg>',
    body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 15s1.5-2 4-2 4 2 4 2M9 9l2 2M11 9l-2 2M13 9l2 2M15 9l-2 2"/></svg>',
  };
  function ab(a, label, cls, off, cd, key, frac, icon) {
    return '<div class="trbtn ' + a + ' ' + (cls || '') + (off ? ' off' : '') + '" data-a="' + a + '"><div class="o" style="--p:' + (frac == null ? 1 : frac) + '">' + ICON[icon || a] + (cd ? '<div class="cd">' + cd + '</div>' : '') + '</div><span class="lb">' + label + '</span>' + (key && !X.touch ? '<span class="k">' + key + '</span>' : '') + '</div>';
  }
  var lastActs = '', lastList = '';
  function renderHud(force) {
    if (!st) return; st.hudAt = now();
    var pub = st.pub || { done: 0, total: 1 }, mine = st.me;
    var pct = pub.total ? Math.round(pub.done / pub.total * 100) : 0;
    $('trFill').style.width = pct + '%'; $('trPct').textContent = pct + '%';
    var dead = amDead(), trait = isTraitor();
    var role = $('trRole'), sbr = !dead && !trait ? SUBS[sub()] : null, rk = dead ? 'g' : trait ? 't' : sbr ? sub() : 'c';
    var alv = 0, tot = 0; S.ents.forEach(function (e) { tot++; if (!e.dead && !e.elim) alv++; });
    var rkey = rk + alv + '/' + tot;
    if (role.dataset.k !== rkey && sbr) { role.dataset.k = rkey; role.innerHTML = '<span class="ic" style="background:' + sbr.bg.replace('.6)', '.25)') + ';color:' + sbr.c + '">' + ICON[sbr.ic] + '</span>' + sbr.n + '<small>' + alv + '/' + tot + ' aboard</small>'; role.style.color = sbr.c; }
    if (role.dataset.k !== rkey) { role.dataset.k = rkey; role.innerHTML = '<span class="ic" style="background:' + (dead ? '#26324a' : trait ? 'rgba(255,64,87,.2);color:#ff8b98' : 'rgba(70,182,255,.2);color:#8fd2ff') + '">' + ICON[dead ? 'ghost' : trait ? 'kill' : 'shield'] + '</span>' + (st.watch ? 'WATCHING' : dead ? 'GHOST' : trait ? 'TRAITOR' : 'CREW') + '<small>' + alv + '/' + tot + ' aboard</small>'; role.style.color = dead ? '#c8d2ea' : trait ? '#ff8b98' : '#8fd2ff'; }
    var html = '';
    if (mine && mine.tasks) mine.tasks.forEach(function (id) { var q = station(id); if (!q) return; var d = mine.done.indexOf(id) >= 0, lk = !d && !taskOpen(id); html += '<div class="r' + (d ? ' d' : '') + (lk ? ' lk' : '') + '"><span class="ck"></span><span class="nt">' + esc(q.name) + (q.steps ? ' <em>' + q.step + '/' + q.steps + '</em>' : '') + '</span><span class="rm">' + esc(lk ? 'LOCKED' : roomName(q.room).toUpperCase()) + '</span></div>'; });
    var note = '', bad = false;
    if (st.watch) note = 'You are watching invisibly. Players can’t see you, and your chat stays with you.';
    else if (trait && !dead) { note = (mine && mine.mates && mine.mates.length ? 'Your partner: ' + mine.mates.map(nameH).join(', ') + '. ' : '') + 'These tasks are fake: stand at them to blend in.'; bad = true; }
    else if (dead) note = 'You are a ghost. Your chat only reaches other ghosts.';
    else if (SUBS[sub()]) note = SUBS[sub()].tip;
    else note = 'Finish all tasks, or vote out every traitor.';
    var key = html + note;
    if (key !== lastList) { lastList = key; $('trList').innerHTML = html; var nt = $('trNote'); nt.innerHTML = note; nt.className = 'note' + (bad ? ' bad' : ''); }
    var sb = pub.sabo, al = $('trAlert');
    if (sb && phase() === 'play') {
      var left = Math.max(0, (sb.endAt - snow()) / 1000), tot = sb.k === 'reactor' ? 40 : 60;
      al.classList.remove('hidden');
      al.innerHTML = sb.k === 'reactor' ? '<b>REACTOR MELTDOWN · ' + Math.ceil(left) + 's</b><small>Hold both panels in the Reactor at the same time (' + (sb.held ? sb.held.filter(Boolean).length : 0) + '/2 held)</small><div class="ab2"><i style="width:' + (left / tot * 100) + '%"></i></div>' : '<b>LIGHTS SABOTAGED</b><small>Flip the switches at the panel in Electrical</small>';
    } else al.classList.add('hidden');
    var vb = $('trVent'), inVent = mine && mine.vent >= 0;
    vb.classList.toggle('hidden', !inVent || dead);
    if (inVent && vb.dataset.v !== String(mine.vent)) { vb.dataset.v = String(mine.vent); var vr = MG.trRoomAt(st.map, st.map.trVents[mine.vent].x, st.map.trVents[mine.vent].y); vb.innerHTML = '<button data-d="-1">&#8592;</button><span><b>' + esc(vr ? vr.n : 'Vent') + '</b></span><button data-d="1">&#8594;</button><button class="out" data-a="out">Climb out</button>'; }
    var acts = '';
    if (!dead && phase() === 'play') {
      var u = useTarget(), lab = inVent ? 'Exit' : u ? ({ vent: 'Vent', button: 'Meeting', task: 'Use', reactor: 'Hold', fix: 'Fix' }[u.kind]) : 'Use';
      var ic = inVent || (u && u.kind === 'vent') ? 'vent' : u && u.kind === 'button' ? 'bell' : u && (u.kind === 'fix' || u.kind === 'reactor') ? 'wrench' : 'use';
      acts += ab('use', lab, u ? 'hot' : '', !u && !inVent, '', 'E', 1, ic);
      acts += ab('rep', 'Report', '', !nearestBody(), '', 'R');
      if (trait) {
        var cdTot = ((pub.cfg && pub.cfg.killCd) || MG.GAMES.traitor.killCd || 24) * 1000, kl = mine ? Math.max(0, mine.killAt - snow()) : 0;
        acts += ab('kill', 'Kill', '', kl > 0 || !killTarget(), kl > 0 ? Math.ceil(kl / 1000) : '', 'Q', kl > 0 ? 1 - Math.min(1, kl / cdTot) : 1);
        var sl = pub.saboCdAt ? Math.max(0, pub.saboCdAt - snow()) : 0;
        acts += ab('sab', 'Sabotage', '', !!sb || sl > 0, !sb && sl > 0 ? Math.ceil(sl / 1000) : '', 'F', sl > 0 ? 1 - Math.min(1, sl / 32000) : 1);
      }
      var sb2 = sub(), cdT = ((pub.cfg && pub.cfg.killCd) || 24) * 1000;
      if (sb2 === 'sheriff') { var shl = Math.max(0, (mine.shootAt || 0) - snow()); acts += ab('shoot', 'Shoot', '', shl > 0 || !shootTarget(), shl > 0 ? Math.ceil(shl / 1000) : '', 'Q', shl > 0 ? 1 - Math.min(1, shl / cdT) : 1); }
      if (sb2 === 'scientist') { var vl = Math.max(0, (mine.vitAt || 0) - snow()); acts += ab('vit', 'Vitals', '', false, vl > 0 && !st.vit ? Math.ceil(vl / 1000) : '', 'F', vl > 0 ? 1 - Math.min(1, vl / 8000) : 1); }
      acts += ab('map', 'Map', 'sm', false, '', 'M');
    } else if (dead) acts += ab('map', 'Map', 'sm', false, '', 'M');
    if (acts !== lastActs || force) { lastActs = acts; $('trActs').innerHTML = acts; }
    if (!trait || dead) toggleSaboMenu(false);
  }
  function toggleSaboMenu(on) { if (!st) return; st.saboMenu = on == null ? !st.saboMenu : on; $('trSab').classList.toggle('hidden', !st.saboMenu); }
  TR.hudPills = function () { return ''; };
  function flash() { var f = $('trFlash'); if (!f) return; f.style.transition = 'none'; f.style.opacity = '1'; setTimeout(function () { f.style.transition = 'opacity .9s'; f.style.opacity = '0'; }, 60); }
  // the role reveal while the round counts down
  function reveal() {
    var el = $('trReveal'), tr = isTraitor(), list = [];
    S.ents.forEach(function (e) { if (!tr || e.id === S.myId || (st.me.mates || []).indexOf(e.id) >= 0) list.push(e); });
    list.sort(function (a, b) { return (a.id === S.myId ? -1 : 0) - (b.id === S.myId ? -1 : 0); });
    var n = 0; S.ents.forEach(function () { n++; });
    var nT = st.pub && st.pub.cfg && st.pub.cfg.nT ? st.pub.cfg.nT : n >= 12 ? 3 : n >= 7 ? 2 : 1;
    var sr = !tr ? SUBS[sub()] : null;
    if (sr) {
      el.style.setProperty('--rv', sr.bg);
      el.innerHTML = '<div class="k">YOU ARE THE</div><div class="t" style="color:' + sr.c + ';text-shadow:0 0 40px ' + sr.glow + '">' + sr.n + '</div><div class="s">' + esc(sr.tip) + ' There ' + (nT > 1 ? 'are <b style="color:#ff8b98">' + nT + ' traitors</b>' : 'is <b style="color:#ff8b98">1 traitor</b>') + ' among you.</div>' +
        '<div class="row">' + list.map(function (e, k) { return '<span style="display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;font-weight:700;animation-delay:' + (k * 0.06) + 's">' + face(e, 74) + esc(e.nick) + '</span>'; }).join('') + '</div>';
      el.classList.remove('hidden'); el.style.opacity = '1';
      var left0 = Math.max(1800, S.goAt - snow() - 400);
      clearTimeout(st.rvT); st.rvT = setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.classList.add('hidden'); }, 600); }, Math.min(left0, 5600));
      return;
    }
    el.style.setProperty('--rv', tr ? 'rgba(150,15,35,.6)' : 'rgba(20,70,140,.6)');
    el.innerHTML = '<div class="k">' + (tr ? 'SHHH…' : 'YOU ARE') + '</div><div class="t" style="color:' + (tr ? '#ff4057' : '#46b6ff') + ';text-shadow:0 0 40px ' + (tr ? 'rgba(255,64,87,.6)' : 'rgba(70,182,255,.6)') + '">' + (tr ? 'TRAITOR' : 'CREW') + '</div>' +
      '<div class="s">' + (tr ? 'Kill the crew without being seen. Hide in vents, sabotage the ship, lie in meetings.' : 'There ' + (nT > 1 ? 'are <b style="color:#ff8b98">' + nT + ' traitors</b>' : 'is <b style="color:#ff8b98">1 traitor</b>') + ' among you. Do your tasks and watch everyone.') + '</div>' +
      '<div class="row">' + list.map(function (e, k) { return '<span style="display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;font-weight:700;animation-delay:' + (k * 0.06) + 's">' + face(e, 74).replace('class="pf"', 'class="pf" style="animation-delay:' + (0.3 + k * 0.06) + 's;--c:' + col(e.team) + ';width:74px;height:74px"') + '<span style="color:' + col(e.team) + '">' + esc(e.nick) + '</span></span>'; }).join('') + '</div>';
    el.classList.remove('hidden'); el.style.opacity = '1';
    var left = Math.max(1800, S.goAt - snow() - 400);
    clearTimeout(st.rvT); st.rvT = setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.classList.add('hidden'); }, 600); }, Math.min(left, 5200));
  }
  // ------------------------------------------------------------ the map
  function toggleMap(on) {
    if (!st) return; st.mapOpen = on == null ? !st.mapOpen : on;
    var el = $('trMap'); el.classList.toggle('hidden', !st.mapOpen); if (!st.mapOpen) return;
    var m = st.map, S2 = 11, minx = 1e9, maxx = 0, miny = 1e9, maxy = 0, i;
    for (i = 0; i < W * H; i++) { if (!m.g[i]) continue; var x = i % W, y = (i / W) | 0; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
    var cv = mkCanvas((maxx - minx + 3) * S2, (maxy - miny + 3) * S2), g = cv.getContext('2d');
    g.fillStyle = '#060a14'; g.fillRect(0, 0, cv.width, cv.height);
    g.translate((1 - minx) * S2, (1 - miny) * S2);
    for (i = 0; i < W * H; i++) { if (!m.g[i]) continue; var tx = i % W, ty = (i / W) | 0, rk = m.trRoom[i]; if (m.w[i]) { g.fillStyle = '#1e2a44'; } else g.fillStyle = rk < rooms(m).length ? shade((FLOOR[rooms(m)[rk].k] || FLOOR.hall)[1], 0.85) : '#2c3242'; g.fillRect(tx * S2, ty * S2, S2, S2); }
    (m.trDeco || []).forEach(function (d) { if (!d.solid) return; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(d.tx * S2 + 1, d.ty * S2 + 1, d.w * S2 - 2, d.h * S2 - 2); });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    rooms(m).forEach(function (q) { g.font = '800 13px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillText(q.n, (q.r[0] + q.r[2] + 1) / 2 * S2 + 1, (q.r[1] + q.r[3] + 1) / 2 * S2 + 1); g.fillStyle = '#e8eeff'; g.fillText(q.n, (q.r[0] + q.r[2] + 1) / 2 * S2, (q.r[1] + q.r[3] + 1) / 2 * S2); });
    var sb = st.pub && st.pub.sabo;
    if (sb) { (sb.k === 'lights' ? [m.trFix.lights] : m.trFix.reactor).forEach(function (q) { g.fillStyle = '#ff4057'; g.beginPath(); g.arc((q.tx + 0.5) * S2, (q.ty + 0.5) * S2, 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }); }
    if (canVent()) m.trVents.forEach(function (v) { g.fillStyle = '#8b96b8'; g.fillRect((v.tx + 0.05) * S2, (v.ty + 0.25) * S2, S2 * 0.9, S2 * 0.5); });
    if (st.me) st.me.tasks.forEach(function (id) { if (st.me.done.indexOf(id) >= 0 || !taskOpen(id)) return; var q = m.trSt[id]; g.fillStyle = GOLD; g.beginPath(); g.arc((q.tx + 0.5) * S2, (q.ty + 0.5) * S2, 6, 0, 7); g.fill(); g.strokeStyle = OL; g.lineWidth = 2.5; g.stroke(); });
    g.fillStyle = '#e3263a'; g.beginPath(); g.arc(m.trTable.x / T * S2, m.trTable.y / T * S2, 5, 0, 7); g.fill();
    var p = myPos(); g.fillStyle = col(S.team); g.beginPath(); g.arc(p.x / T * S2, p.y / T * S2, 8, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
    el.innerHTML = '<div class="mw trc"><div class="mh">SHIP MAP<span><b style="color:#ffd166">●</b> your tasks' + (sb ? ' · <b style="color:#ff4057">●</b> sabotage' : '') + (canVent() ? ' · ▬ vents' : '') + ' · tap to close</span></div></div>';
    el.querySelector('.mw').appendChild(cv);
  }

  // ------------------------------------------------------------ tasks (mini-games)
  function closeTask() {
    if (!st) { var p0 = $('trPanel'); if (p0) p0.classList.add('hidden'); return; }
    if (st.task && st.task.stop) st.task.stop();
    st.task = null; st.fixOpen = false; var p = $('trPanel'); if (p) { p.classList.add('hidden'); p.innerHTML = ''; }
  }
  function panel(title, sub, body) {
    var p = $('trPanel'); p.classList.remove('hidden');
    p.innerHTML = '<div class="box" style="--kc:' + (st.task && st.task.q ? (KIND_COL[st.task.q.kind] || '#46b6ff') : '#ff4057') + '"><button class="x" aria-label="Close">×</button><h3>' + esc(title) + '</h3><div class="sub">' + sub + '</div><div class="body">' + body + '</div></div>';
    p.querySelector('.x').onclick = closeTask;
    var bgDown = false; p.onpointerdown = function (e) { bgDown = e.target === p; };   // a drag that ends outside the box must not close the task
    p.onclick = function (e) { if (e.target === p && bgDown) closeTask(); bgDown = false; };
    return p.querySelector('.body');
  }
  function openTask(q) {
    closeTask();
    var t = st.task = { q: q, at: now(), fake: isTraitor() };
    X.send({ t: 'trtask', op: 'start', s: q.id });
    var sub = esc(roomName(q.room)) + (q.steps ? ' · step ' + q.step + ' of ' + q.steps : '') + (t.fake ? ' · <span style="color:#ff8b98">you are only pretending</span>' : '');
    var need = (MG.TR_KINDS[q.kind] || { sec: 3 }).sec * 1000;
    function finish() {
      var wait = Math.max(0, need - (now() - t.at) + 150);
      var b = $('trPanel').querySelector('.body'); if (b) b.insertAdjacentHTML('beforeend', '<div class="ok">' + (t.fake ? 'Looks convincing.' : 'Task complete!') + '</div>');
      setTimeout(function () { if (st && st.task === t) { if (!t.fake) X.send({ t: 'trtask', op: 'done', s: q.id }); else SFX.task(); closeTask(); } }, Math.max(450, wait));
    }
    var body, XK = window.TRX && TRX.tasks[q.kind];
    if (XK) { XK({ q: q, t: t, sub: sub, panel: panel, finish: finish, sfx: SFX, now: now, esc: esc, el: $ }); }
    else if (q.kind === 'hold') {
      body = panel(q.name, sub + ' · hold the button until the bar is full', '<button class="bigbtn" id="trHold">HOLD</button><div class="prog"><i id="trProg"></i></div>');
      var held = false, p = 0, last = now(), done = false;
      var btn = $('trHold');
      var down = function (e) { e.preventDefault(); held = true; btn.classList.add('on'); }, up = function () { held = false; btn.classList.remove('on'); };
      btn.addEventListener('pointerdown', down); window.addEventListener('pointerup', up);
      var kd = function (e) { if (e.key === ' ' || e.key === 'e' || e.key === 'E') { held = true; btn.classList.add('on'); } }, ku = function (e) { if (e.key === ' ' || e.key === 'e' || e.key === 'E') up(); };
      window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
      var iv = setInterval(function () { var n = now(), dt = n - last; last = n; if (held && !done) { p += dt / need; if (p >= 1) { p = 1; done = true; finish(); } } else if (!done) p = Math.max(0, p - dt / need * 0.5); var pr = $('trProg'); if (pr) pr.style.width = Math.round(p * 100) + '%'; }, 50);
      t.stop = function () { clearInterval(iv); window.removeEventListener('pointerup', up); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
    } else if (q.kind === 'wires') {
      var cols = ['#ff4b5c', '#3fa9ff', '#ffd166', '#c77dff'], right = cols.slice().sort(function () { return Math.random() - 0.5; });
      body = panel(q.name, sub + ' · join each wire to the same colour', '<div class="wires"><div class="col" id="trL">' + cols.map(function (cc, k) { return '<div class="n" data-k="' + k + '" style="background:' + cc + '"></div>'; }).join('') + '</div><svg id="trWsvg"></svg><div class="col" id="trR">' + right.map(function (cc) { return '<div class="n" data-c="' + cc + '" style="background:' + cc + '"></div>'; }).join('') + '</div></div>');
      var sel = null, made = {}, wrap = body.querySelector('.wires');
      var draw = function () {
        var r0 = wrap.getBoundingClientRect(), svg = $('trWsvg'), s = '';
        Object.keys(made).forEach(function (k) { var a = wrap.querySelector('#trL [data-k="' + k + '"]').getBoundingClientRect(), b = made[k].getBoundingClientRect(); s += '<line x1="' + (a.right - r0.left) + '" y1="' + (a.top + a.height / 2 - r0.top) + '" x2="' + (b.left - r0.left) + '" y2="' + (b.top + b.height / 2 - r0.top) + '" stroke="' + cols[k] + '" stroke-width="8" stroke-linecap="round"/>'; });
        svg.innerHTML = s;
      };
      wrap.addEventListener('click', function (e) {
        var n = e.target.closest('.n'); if (!n) return;
        if (n.dataset.k != null) { wrap.querySelectorAll('.n').forEach(function (x) { x.classList.remove('sel'); }); if (made[n.dataset.k]) return; sel = n; n.classList.add('sel'); SFX.click(); return; }
        if (!sel) return;
        if (cols[sel.dataset.k] === n.dataset.c) { made[sel.dataset.k] = n; sel.classList.remove('sel'); sel = null; SFX.click(); draw(); if (Object.keys(made).length === 4) finish(); }
        else { SFX.bad(); sel.classList.remove('sel'); sel = null; }
      });
    } else if (q.kind === 'dial') {
      body = panel(q.name, sub + ' · press LOCK while the needle is in the green, 3 times', '<div class="dial"><div class="zone" id="trZone"></div><div class="ndl" id="trNdl"></div></div><div class="dots" id="trDots"><i></i><i></i><i></i></div><button class="bigbtn" id="trLock" style="height:64px">LOCK</button>');
      var hits = 0, zs = 0, ph = Math.random() * 6, spd = 2.2;
      var setZone = function () { zs = 0.1 + Math.random() * 0.62; var z = $('trZone'); z.style.left = (zs * 100) + '%'; z.style.width = '22%'; };
      setZone();
      var iv2 = setInterval(function () { ph += 0.05 * spd; var x = (Math.sin(ph) + 1) / 2, n2 = $('trNdl'); if (n2) n2.style.left = 'calc(' + (x * 100) + '% - 2px)'; t.x = x; }, 30);
      var lock = function () { if (t.x >= zs && t.x <= zs + 0.22) { hits++; SFX.click(); spd += 0.6; var ds = $('trDots').children; for (var k = 0; k < 3; k++) ds[k].classList.toggle('on', k < hits); if (hits >= 3) { clearInterval(iv2); finish(); } else setZone(); } else { SFX.bad(); } };
      $('trLock').onclick = lock;
      var kd2 = function (e) { if (e.key === ' ' || e.key === 'e' || e.key === 'E') { e.preventDefault(); lock(); } };
      window.addEventListener('keydown', kd2);
      t.stop = function () { clearInterval(iv2); window.removeEventListener('keydown', kd2); };
    } else if (q.kind === 'code') {
      var code = String(10000 + Math.floor(Math.random() * 89999)), typed = '';
      body = panel(q.name, sub + ' · type the number on the screen', '<div class="code">' + code + '</div><div class="code in" id="trTyped">&nbsp;</div><div class="keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, 'OK'].map(function (k) { return '<button data-k="' + k + '">' + k + '</button>'; }).join('') + '</div>');
      var press = function (k) {
        if (k === 'C') typed = ''; else if (k === 'OK') { if (typed === code) { finish(); return; } SFX.bad(); typed = ''; } else if (typed.length < 5) { typed += k; SFX.click(); }
        $('trTyped').innerHTML = typed || '&nbsp;';
        if (typed.length === 5 && typed === code) finish();
      };
      body.querySelector('.keys').onclick = function (e) { var b = e.target.closest('button'); if (b) press(b.dataset.k); };
      var kd3 = function (e) { if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') { typed = typed.slice(0, -1); $('trTyped').innerHTML = typed || '&nbsp;'; } else if (e.key === 'Enter') press('OK'); };
      window.addEventListener('keydown', kd3); t.stop = function () { window.removeEventListener('keydown', kd3); };
    } else {
      body = panel(q.name, sub + ' · tap the glowing squares', '<div class="grid" id="trGrid">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return '<button data-k="' + k + '"></button>'; }).join('') + '</div><div class="prog"><i id="trProg"></i></div>');
      var got = 0, NEED = 7, lit = -1;
      var next = function () { var bs = $('trGrid').children; if (lit >= 0) bs[lit].classList.remove('lit'); var k; do { k = Math.floor(Math.random() * 9); } while (k === lit); lit = k; bs[lit].classList.add('lit'); };
      next();
      $('trGrid').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (+b.dataset.k === lit) { got++; SFX.click(); $('trProg').style.width = Math.round(got / NEED * 100) + '%'; if (got >= NEED) { b.classList.remove('lit'); lit = -1; finish(); } else next(); } else SFX.bad(); };
    }
    void body;
  }
  function openFix() {
    closeTask(); st.fixOpen = true;
    X.send({ t: 'trfix', op: 'start' });
    var body = panel('Fix the lights', 'Electrical · flip every switch up', '<div class="grid sw" id="trSw">' + [0, 1, 2, 3, 4, 5].map(function (k) { return '<button data-k="' + k + '" style="height:64px"></button>'; }).join('') + '</div>');
    var on = [0, 1, 2, 3, 4, 5].map(function () { return Math.random() < 0.4; }); if (on.every(Boolean)) on[0] = false;
    var at = now();
    var paint = function () { var bs = $('trSw').children; for (var k = 0; k < 6; k++) { bs[k].classList.toggle('lit', on[k]); bs[k].textContent = on[k] ? 'ON' : 'OFF'; } };
    paint();
    $('trSw').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; on[+b.dataset.k] = !on[+b.dataset.k]; SFX.click(); paint();
      if (on.every(Boolean)) { body.insertAdjacentHTML('beforeend', '<div class="ok">Power restored!</div>'); setTimeout(function () { X.send({ t: 'trfix', op: 'done' }); closeTask(); }, Math.max(300, 1600 - (now() - at))); }
    };
  }

  // ------------------------------------------------------------ private lobby: the host's settings (and a summary for everyone)
  var CFG_DEF = { traitors: 0, killCd: 24, tasks: 5, discuss: 25, vote: 30, confirm: true, map: 'ship', engineer: false, sheriff: false, scientist: false };
  function cfgSummary(c2) {
    var roles = ['engineer', 'sheriff', 'scientist'].filter(function (k) { return c2[k]; }).map(function (k) { return k.charAt(0).toUpperCase() + k.slice(1); });
    return (c2.map === 'station' ? 'Orbital Station' : 'The Ship') + ' · ' + (c2.traitors ? c2.traitors + ' traitor' + (c2.traitors > 1 ? 's' : '') : 'traitors: auto') + ' · kill every ' + c2.killCd + 's · ' + c2.tasks + ' tasks · talk ' + c2.discuss + 's, vote ' + c2.vote + 's · ejections ' + (c2.confirm ? 'show the role' : 'keep it secret') + (roles.length ? ' · roles: ' + roles.join(', ') : '');
  }
  TR.lobby = function (r, host) {
    var wrap = document.getElementById('wHost'), hint = document.getElementById('wHint');
    var box = document.getElementById('trCfgBox');
    if (r.game !== 'traitor') { if (box) box.remove(); return; }
    var c2 = Object.assign({}, CFG_DEF, r.trCfg || {});
    if (hint && !host && r.kind === 'private') hint.innerHTML += '<br><b>Rules:</b> ' + esc(cfgSummary(c2));
    if (!host) { if (box) box.remove(); return; }
    if (!document.getElementById('trCfgCss')) {
      var cs = document.createElement('style'); cs.id = 'trCfgCss';
      cs.textContent = '.wpanel:has(#trCfgBox){width:min(340px,calc(100vw - 24px))}#trCfgBox .lab{text-transform:none;letter-spacing:0;line-height:1.15}#trCfgBox{display:grid;grid-template-columns:1fr auto;gap:5px 10px;align-items:center;margin:4px 0 10px;padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.25);font-size:13px;font-weight:700}' +
        '#trCfgBox .lab small{display:block;font-weight:600;opacity:.65;font-size:11px}#trCfgBox .st{display:flex;align-items:center;gap:6px}#trCfgBox .st button{width:28px;height:28px;border-radius:8px;border:2px solid rgba(255,255,255,.15);background:#2a2458;color:#fff;font-weight:900;cursor:pointer}' +
        '#trCfgBox .st b{min-width:44px;text-align:center;font-variant-numeric:tabular-nums}#trCfgBox .opts{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}#trCfgBox .opts button{padding:5px 9px;border-radius:8px;border:2px solid rgba(255,255,255,.12);background:#2a2458;color:#fff;font-weight:800;font-size:12px;cursor:pointer}' +
        '#trCfgBox .opts button.on{background:#ff4057;border-color:#ff8b98}#trCfgBox h4{grid-column:1/-1;margin:6px 0 0;font-size:11px;letter-spacing:.12em;opacity:.7}';
      document.head.appendChild(cs);
    }
    if (!box) { box = document.createElement('div'); box.id = 'trCfgBox'; var st0 = document.getElementById('hStart'); wrap.insertBefore(box, st0); box.addEventListener('click', onCfg); }
    var stp = function (k, label, sub, unit) { return '<span class="lab">' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="st"><button data-k="' + k + '" data-d="-1">−</button><b>' + c2[k] + (unit || '') + '</b><button data-k="' + k + '" data-d="1">+</button></span>'; };
    var opt = function (k, label, list) { return '<span class="lab">' + label + '</span><span class="opts">' + list.map(function (o) { return '<button data-k="' + k + '" data-v="' + o[0] + '" class="' + (String(c2[k]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</span>'; };
    var html = '<h4>STARSHIP TRAITOR RULES</h4>' + opt('map', 'Map', [['ship', 'The Ship'], ['station', 'Orbital Station']]) + opt('traitors', 'Traitors', [[0, 'Auto'], [1, '1'], [2, '2'], [3, '3']]) +
      stp('killCd', 'Kill cooldown', '', 's') + stp('tasks', 'Tasks each') + stp('discuss', 'Talk time', '', 's') + stp('vote', 'Voting time', '', 's') +
      opt('confirm', 'Ejections', [['true', 'Show role'], ['false', 'Secret']]) +
      '<h4>EXTRA ROLES (CREW)</h4>' + opt('engineer', 'Engineer <small>can use vents</small>', [['false', 'Off'], ['true', 'On']]) + opt('sheriff', 'Sheriff <small>shoots; dies if wrong</small>', [['false', 'Off'], ['true', 'On']]) + opt('scientist', 'Scientist <small>checks vitals</small>', [['false', 'Off'], ['true', 'On']]);
    if (box.dataset.h !== html) { box.dataset.h = html; box.innerHTML = html; }
    box._cfg = c2;
  };
  var STEP = { killCd: [5, 10, 60], tasks: [1, 2, 10], discuss: [5, 0, 120], vote: [5, 15, 120] };
  function onCfg(e) {
    var b = e.target.closest('button'); if (!b) return;
    var box = document.getElementById('trCfgBox'), c2 = box._cfg || CFG_DEF, k = b.dataset.k, o = {};
    if (b.dataset.d) { var s2 = STEP[k]; o[k] = Math.max(s2[1], Math.min(s2[2], c2[k] + s2[0] * +b.dataset.d)); }
    else { var v = b.dataset.v; o[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? +v : v; }
    X.send({ t: 'cfg', tr: o }); try { SC.sfx('click'); } catch (er) {}
  }
  // ------------------------------------------------------------ big moments: kill, meeting call, the result
  function sceneCss() {
    if ($('trSceneCss')) return;
    var cs = document.createElement('style'); cs.id = 'trSceneCss';
    cs.textContent = [
      '.trsc{position:fixed;inset:0;z-index:78;display:flex;align-items:center;justify-content:center;flex-direction:column;font-family:Fredoka,Inter,system-ui,sans-serif;color:#fff;text-align:center;overflow:hidden;pointer-events:none}',
      '.trsc.hidden{display:none}',
      '.trsc .rays{position:absolute;left:50%;top:50%;width:260vmax;height:260vmax;margin:-130vmax 0 0 -130vmax;background:repeating-conic-gradient(var(--r1) 0 9deg,var(--r2) 9deg 18deg);animation:trspin 14s linear infinite}',
      '#trCallSc,#trWinSc{background:#0b0f1a}',
      '@keyframes trspin{to{transform:rotate(360deg)}}',
      '.trsc .big{position:relative;font-size:clamp(40px,9vw,110px);font-weight:700;line-height:.95;letter-spacing:.02em;-webkit-text-stroke:4px #0b0f1a;paint-order:stroke fill;text-shadow:0 8px 0 #0b0f1a;animation:trslam .5s cubic-bezier(.2,1.4,.3,1) both}',
      '@keyframes trslam{from{transform:scale(2.4) rotate(-6deg);opacity:0}}',
      '.trsc .sub{position:relative;margin-top:16px;font-size:clamp(16px,2.4vw,24px);font-weight:600;-webkit-text-stroke:1px rgba(0,0,0,.5)}',
      '.trsc .who{position:relative;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:22px;max-width:92vw}',
      '.trsc .who span{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:14px;font-weight:700;animation:trup .5s cubic-bezier(.2,1.3,.3,1) both}',
      // kill scene
      '#trKillSc{background:#5c0611}', '#trKillSc .stage{position:relative;width:min(720px,92vw);height:min(300px,46vw);display:flex;align-items:center;justify-content:space-between}',
      '#trKillSc .k{animation:trlunge .7s cubic-bezier(.3,1.5,.4,1) .15s both}', '#trKillSc .v{animation:trhit .5s ease-out .55s both}',
      '@keyframes trlunge{from{transform:translateX(-60vw) scale(1.1)}}', '@keyframes trhit{0%{transform:none}30%{transform:translateX(30px) rotate(12deg)}100%{transform:translateX(90px) rotate(80deg) translateY(40px);opacity:.5;filter:grayscale(1)}}',
      '#trKillSc .slash{position:absolute;left:30%;right:30%;top:50%;height:16px;margin-top:-8px;background:linear-gradient(90deg,transparent,#fff,transparent);transform:rotate(-18deg) scaleX(0);animation:trslash .35s ease-out .5s both;box-shadow:0 0 30px #fff}',
      '@keyframes trslash{to{transform:rotate(-18deg) scaleX(1.4);opacity:0}}',
      '#trKillSc .pf{width:min(220px,30vw)!important;height:min(220px,30vw)!important;border-radius:28px}',
      '#trKillSc .band{position:absolute;left:0;right:0;top:50%;height:min(340px,52vw);margin-top:calc(min(340px,52vw) / -2);background:linear-gradient(#1a0508,#300810);border-top:6px solid #0b0f1a;border-bottom:6px solid #0b0f1a}',
    ].join('\n');
    document.head.appendChild(cs);
    ['trKillSc', 'trCallSc', 'trWinSc'].forEach(function (id) { var d = document.createElement('div'); d.id = id; d.className = 'trsc hidden'; document.body.appendChild(d); });
  }
  function hideScene(id, ms) { clearTimeout(st && st['sc' + id]); var f = function () { var el = $(id); if (el) { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(function () { el.classList.add('hidden'); el.style.opacity = ''; el.style.transition = ''; }, 420); } }; if (st) st['sc' + id] = setTimeout(f, ms); else setTimeout(f, ms); }
  function killScene(kid, vid) {
    sceneCss();
    var k = ent(kid), v = ent(vid), el = $('trKillSc'); if (!k || !v) return;
    el.innerHTML = '<div class="band"></div><div class="stage"><span class="k">' + face(k, 200) + '</span><div class="slash"></div><span class="v">' + face(v, 200) + '</span></div>';
    el.classList.remove('hidden'); SFX.kill();
    hideScene('trKillSc', 2300);
  }
  function callScene(mt) {
    sceneCss();
    var rep = mt.kind === 'report', by = ent(mt.by), vic = mt.body ? ent(mt.body) : null, el = $('trCallSc');
    el.style.setProperty('--r1', rep ? '#7a0d1c' : '#1b3a73'); el.style.setProperty('--r2', rep ? '#5a0814' : '#142c58');
    el.innerHTML = '<div class="rays"></div><div class="big" style="color:' + (rep ? '#ff5a6c' : '#ffd166') + '">' + (rep ? 'DEAD BODY<br>REPORTED' : 'EMERGENCY<br>MEETING!') + '</div>' +
      '<div class="who">' + (by ? '<span>' + face(by, 96) + esc(by.nick) + '</span>' : '') + (vic ? '<span style="animation-delay:.15s">' + face(vic, 96, 'dead') + '<s>' + esc(vic.nick) + '</s></span>' : '') + '</div>';
    el.classList.remove('hidden');
    hideScene('trCallSc', 2400);
  }
  TR._scene = function (k, a, b) { if (k === 'kill') killScene(a, b); else if (k === 'call') callScene(a); };   // used by the screenshot tests
  TR.winScene = function (m) {
    sceneCss();
    var myWin = !!m.win, traitorsWon = m.winner === 1, el = $('trWinSc');
    var win = [], ids = m.traitors || [];
    (m.stats || []).forEach(function (s) { if (traitorsWon ? ids.indexOf(s.id) >= 0 : ids.indexOf(s.id) < 0) win.push(s); });
    el.style.setProperty('--r1', myWin ? '#103a6e' : '#5a0814'); el.style.setProperty('--r2', myWin ? '#0b2a52' : '#3d050e');
    var why = { tasks: 'Every task is done.', voted: 'Every traitor was voted out.', kills: 'The traitors took over the ship.', reactor: 'The reactor melted down.', time: 'The crew held out.' }[m.reason] || '';
    el.innerHTML = '<div class="rays"></div><div class="big" style="color:' + (myWin ? '#5fc8ff' : '#ff4d61') + '">' + (myWin ? 'VICTORY' : 'DEFEAT') + '</div>' +
      '<div class="sub">' + (traitorsWon ? 'Traitors win. ' : 'Crew wins. ') + why + '</div>' +
      '<div class="who">' + win.map(function (s, i) { return '<span style="animation-delay:' + (0.3 + i * 0.07) + 's">' + face({ team: s.team, look: s.look }, 84) + '<b style="color:' + col(s.team) + '">' + esc(s.nick) + '</b><small style="color:' + (ids.indexOf(s.id) >= 0 ? '#ff8b98' : '#8fd2ff') + '">' + (ids.indexOf(s.id) >= 0 ? 'Traitor' : 'Crew') + '</small></span>'; }).join('') + '</div>';
    el.classList.remove('hidden'); el.style.pointerEvents = 'auto'; el.onclick = function () { hideScene('trWinSc', 0); };
    hideScene('trWinSc', 5200);
  };
  // ------------------------------------------------------------ meetings
  function openMeeting() {
    closeTask(); toggleSaboMenu(false); toggleMap(false);
    st.meetOpen = true; st.myVote = null; st.pick = 0; st.psHtml = ''; st.say = st.say.filter(function (s) { return s.ghost; });
    var mt = st.pub.meet, el = $('trMeet'); el.classList.remove('hidden');
    callScene(mt);
    var rep = mt.kind === 'report', by = ent(mt.by), vic = mt.body ? ent(mt.body) : null;
    el.innerHTML = '<div class="tab"><div class="hd"><span class="hi" style="background:' + (rep ? 'rgba(255,64,87,.18);color:#ff6b7a' : 'rgba(255,209,102,.16);color:#ffd166') + '">' + ICON[rep ? 'body' : 'bell'] + '</span>' +
      '<div class="tt"><b style="color:' + (rep ? '#ff6b7a' : '#ffd166') + '">' + (rep ? 'DEAD BODY REPORTED' : 'EMERGENCY MEETING') + '</b><small>' + (by ? esc(by.nick) : 'Someone') + (vic ? ' found ' + esc(vic.nick) + '’s body' : ' pressed the button') + '</small></div>' +
      '<div class="clock"><small id="trMtL">DISCUSS</small><br><b id="trMt">0:00</b></div></div><div class="tbar"><i id="trMtBar"></i></div>' +
      '<div class="bd"><div class="ps" id="trPs"></div><div class="ch"><div class="log" id="trLog"></div><form class="in" id="trSay"><input id="trSayIn" maxlength="140" autocomplete="off" placeholder="' + (amDead() ? 'Ghost chat: only ghosts see this' : 'Who was where? Say it here…') + '"><button>Send</button></form></div></div>' +
      '<div class="ft"><span class="hint" id="trHint"></span><span style="display:flex;gap:8px"><button class="sk" id="trSkip">Skip vote</button><button class="pri" id="trVoteBtn" disabled>Vote</button></span></div></div>';
    $('trSay').onsubmit = function (e) { e.preventDefault(); var v = $('trSayIn').value.trim(); if (!v) return; X.send({ t: 'say', text: v }); $('trSayIn').value = ''; };
    $('trSayIn').addEventListener('keydown', function (e) { e.stopPropagation(); });
    $('trPs').onclick = function (e) { var b = e.target.closest('.p'); if (!b || b.classList.contains('dead') || b.classList.contains('skip')) return; if (!canVote()) return; st.pick = +b.dataset.id; SFX.click(); renderMeeting(); };
    $('trSkip').onclick = function () { if (canVote()) { X.send({ t: 'trvote', id: 0 }); st.myVote = 0; renderMeeting(); } };
    $('trVoteBtn').onclick = function () { if (canVote() && st.pick) { X.send({ t: 'trvote', id: st.pick }); st.myVote = st.pick; renderMeeting(); } };
    renderMeeting(); renderChat();
    clearInterval(st.meetIv); st.meetIv = setInterval(function () { if (st && st.meetOpen) renderMeeting(); }, 250);
  }
  function canVote() { var mt = st.pub && st.pub.meet; return mt && st.pub.phase === 'meeting' && snow() >= mt.voteAt && !amDead() && st.myVote == null && mt.voted.indexOf(S.myId) < 0; }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function renderMeeting() {
    if (!st || !st.meetOpen || !st.pub || !st.pub.meet) return;
    var mt = st.pub.meet, res = mt.res, sn = snow(), g = st.pub.cfg || MG.GAMES.traitor;
    var tm = $('trMt'); if (!tm) return;
    var voting = sn >= mt.voteAt;
    if (st.pub.phase === 'meeting') { tm.textContent = fmt(((voting ? mt.endAt : mt.voteAt) - sn) / 1000); $('trMtL').textContent = voting ? 'VOTING ENDS IN' : 'VOTING OPENS IN'; $('trMtBar').style.width = (voting ? (mt.endAt - sn) / (g.vote * 1000) : (mt.voteAt - sn) / (g.discuss * 1000)) * 100 + '%'; $('trMtBar').style.background = voting ? '#ff4057' : '#ffd166'; }
    else { tm.textContent = '—'; $('trMtL').textContent = 'VOTES ARE IN'; $('trMtBar').style.width = '0'; }
    var votesFor = {}; if (res) res.votes.forEach(function (v) { (votesFor[v[1]] = votesFor[v[1]] || []).push(v[0]); });
    var list = []; S.ents.forEach(function (e) { list.push(e); });
    list.sort(function (a, b) { return (a.dead || a.elim ? 1 : 0) - (b.dead || b.elim ? 1 : 0) || (a.id === S.myId ? -1 : b.id === S.myId ? 1 : a.id - b.id); });
    var mates = isTraitor() && st.me.mates ? st.me.mates : [];
    var psHtml = list.map(function (e) {
      var dead = e.dead || e.elim, voted = mt.voted.indexOf(e.id) >= 0, bad = mates.indexOf(e.id) >= 0 || (e.id === S.myId && isTraitor());
      var sub = e.id === mt.by ? (mt.kind === 'report' ? 'REPORTED' : 'CALLED IT') : dead ? 'DEAD' : e.id === S.myId ? 'YOU' : '';
      if (bad) sub = (sub ? sub + ' · ' : '') + '<span style="color:#ff8b98">TRAITOR</span>';
      var vs = res && votesFor[e.id] ? '<span class="vs">' + votesFor[e.id].map(function (id) { var v = ent(id); return v ? face(v, 20) : ''; }).join('') + '</span>' : '';
      var cls = (dead ? ' dead' : '') + ((st.pick === e.id && st.myVote == null) || st.myVote === e.id ? ' sel' : '') + (res && res.out === e.id ? ' sel' : '');
      return '<button class="p' + cls + '" data-id="' + e.id + '">' + face(e, 40, dead ? 'dead' : '') + '<span class="nm" style="color:' + (dead ? '#9aa6c2' : '#eef2ff') + '">' + esc(e.nick) + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + vs + (voted && !res ? '<span class="st">VOTED</span>' : '') + '</button>';
    }).join('') + (res ? '<div class="p skip"><span class="nm">Skipped<small>' + ((votesFor[0] || []).length) + ' VOTE' + ((votesFor[0] || []).length === 1 ? '' : 'S') + '</small></span><span class="vs">' + (votesFor[0] || []).map(function (id) { var v = ent(id); return v ? face(v, 20) : ''; }).join('') + '</span></div>' : '');
    if (psHtml !== st.psHtml) { st.psHtml = psHtml; $('trPs').innerHTML = psHtml; }   // only redraw when something changed, so clicks aren't lost
    var hint = $('trHint');
    hint.textContent = amDead() ? 'Ghosts can’t vote. Watch and chat with the other ghosts.' : res ? (res.out ? '' : 'Nobody had the most votes.') : !voting ? 'Talk it over first: who was where, who was acting strange?' : st.myVote != null || mt.voted.indexOf(S.myId) >= 0 ? 'Vote cast. Waiting for everyone else…' : 'Pick a player, then press Vote. Or skip if you’re not sure.';
    $('trSkip').disabled = !canVote(); $('trVoteBtn').disabled = !canVote() || !st.pick;
  }
  function renderChat() {
    var lg = $('trLog'); if (!lg || !st) return;
    lg.innerHTML = (st.say.length ? '' : '<div class="sys">Discuss. Typing is how you talk in meetings.</div>') + st.say.map(function (s) {
      if (s.sys) return '<div class="sys">' + esc(s.text) + '</div>';
      var e = ent(s.id);
      return '<div class="msg' + (s.id === S.myId ? ' me' : '') + (s.ghost ? ' g' : '') + '"' + (s.mid && s.id !== S.myId ? ' data-mid="' + esc(s.mid) + '" data-nick="' + esc(s.nick) + '"' : '') + '>' + (e ? face(e, 30) : '') + '<div class="bb"><b style="color:' + (e ? col(e.team) : '#fff') + '">' + (s.b && window.SHBadge && SHBadge.chip(s.b, 15) ? SHBadge.chip(s.b, 15).outerHTML : '') + esc(s.nick) + (s.ghost ? ' · ghost' : '') + '</b>' + esc(s.text) + '</div></div>';
    }).join('');
    if (window.SHReport) lg.querySelectorAll('.msg[data-mid]').forEach(function (r) { var bb = r.querySelector('.bb'); SHReport.attach(bb || r, { scope: 'games', mid: r.getAttribute('data-mid'), nick: r.getAttribute('data-nick'), text: (bb && bb.lastChild ? bb.lastChild.textContent : '') }); });
    lg.scrollTop = lg.scrollHeight;
  }
  function hideMeeting() { if (st) { st.meetOpen = false; clearInterval(st.meetIv); } var m = $('trMeet'); if (m) m.classList.add('hidden'); var e = $('trEject'); if (e) e.classList.add('hidden'); }
  function startEject(mt) {
    st.eject = { at: mt.ejectAt };
    var res = mt.res, el = $('trEject');
    setTimeout(function () {
      if (!st || !st.eject || st.eject.at !== mt.ejectAt) return;
      $('trMeet').classList.add('hidden'); st.meetOpen = false; clearInterval(st.meetIv);
      el.classList.remove('hidden');
      var out = res.out ? ent(res.out) : null;
      var line = out ? esc(out.nick) + (res.was == null ? ' was ejected.' : res.was ? ' was a Traitor.' : ' was not a Traitor.') : res.tie ? 'No one was ejected. (Tie)' : 'No one was ejected. (Skipped)';
      el.innerHTML = '<canvas id="trEjCv"></canvas><div class="t" id="trEjT"></div><div class="s" id="trEjS"></div>';
      var cv = $('trEjCv'), g = cv.getContext('2d'), w = cv.width = innerWidth, h = cv.height = innerHeight, t0 = now();
      var st2 = []; for (var i = 0; i < 180; i++) st2.push([Math.random() * w, Math.random() * h, Math.random() * 2 + 0.5]);
      if (out) SFX.eject();
      var typed = 0, full = line.replace(/&[a-z]+;/g, '\'');
      var loop = function () {
        if (!st || !st.eject || el.classList.contains('hidden')) return;
        var k = (now() - t0) / 1000;
        g.fillStyle = '#03050b'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#fff'; st2.forEach(function (s) { s[0] -= s[2] * 3; if (s[0] < 0) s[0] += w; g.fillRect(s[0], s[1], s[2], s[2]); });
        if (out) { g.save(); g.translate(w * 1.1 - k * w * 0.28, h * 0.45); g.rotate(k * 2.2); g.scale(2.2, 2.2); try { SC.art.drawGim(g, 0, 12, out.look, { t: k, dir: 0, moving: false, scale: 1, shadow: false }); } catch (er) {} g.restore(); }
        var n = Math.min(full.length, Math.floor(k * 22)); if (n !== typed) { typed = n; $('trEjT').textContent = full.slice(0, n); }
        if (n >= full.length && res.left != null) $('trEjS').textContent = res.left + (res.left === 1 ? ' Traitor remains.' : ' Traitors remain.');
        requestAnimationFrame(loop);
      };
      loop();
    }, 2600);   // first let everyone see the vote dots
  }
  function showSplash(big, small, color, ms) {
    var el = $('trSplash'); el.innerHTML = '<div class="t" style="color:' + color + '">' + big + '</div><div class="s">' + esc(small) + '</div>'; el.classList.remove('hidden');
    clearTimeout(st.splT); st.splT = setTimeout(function () { el.classList.add('hidden'); }, ms || 3000);
  }
  TR.intro = function () {
    if (!st || !st.me) return ['You are', 'CREW', BLUE, 'Do your tasks and find the traitor'];
    if (isTraitor()) return ['Shhh. You are a', 'TRAITOR', RED, (st.me.mates && st.me.mates.length ? 'With ' + st.me.mates.map(nick).join(', ') + '. ' : '') + 'Kill the crew (Q) without being seen. Vents (E), sabotage (F).'];
    if (SUBS[sub()]) return ['You are the', SUBS[sub()].n, SUBS[sub()].c, SUBS[sub()].tip];
    var n = 0; S.ents.forEach(function () { n++; });
    var nT2 = st.pub && st.pub.cfg && st.pub.cfg.nT ? st.pub.cfg.nT : n >= 12 ? 3 : n >= 7 ? 2 : 1;
    return ['You are', 'CREW', BLUE, 'Do your tasks (E at the yellow consoles). ' + nT2 + (nT2 > 1 ? ' traitors are' : ' traitor is') + ' among you.'];
  };
  TR.end = function (m) {
    try { TR.winScene(m); } catch (er) {}
    var u = $('trUi'); if (u) u.classList.add('hidden');
    hideMeeting(); closeTask(); toggleMap(false); toggleSaboMenu(false); var sp = $('trSplash'); if (sp) sp.classList.add('hidden');
    var tr = (m.traitors || []).map(function (id) { var s = (m.stats || []).filter(function (x) { return x.id === id; })[0]; return s ? '<b style="color:#ff5c6c">' + esc(s.nick) + '</b>' : ''; }).filter(Boolean).join(' & ');
    var why = { tasks: 'The crew finished every task!', voted: 'The crew voted out every traitor!', kills: 'The traitors took over the ship!', reactor: 'The reactor melted down!', time: 'The crew held out until the end!' }[m.reason] || '';
    return (m.winner === 1 ? 'Traitors win! ' : 'Crew wins! ') + why + (tr ? ' The traitor' + ((m.traitors || []).length > 1 ? 's were ' : ' was ') + tr + '.' : '');
  };
  TR.endTable = function (st2) {
    st2.sort(function (a, b) { return (b.role === 't' ? 100 : 0) + b.kills * 3 + b.tasks - ((a.role === 't' ? 100 : 0) + a.kills * 3 + a.tasks); });
    return { head: '<th>Role</th><th>Tasks</th><th>Kills</th>', row: function (s) { return '<td style="color:' + (s.role === 't' ? '#ff5c6c' : '#7fc8ff') + '">' + (s.role === 't' ? 'Traitor' : SUBS[s.role] ? SUBS[s.role].n.charAt(0) + SUBS[s.role].n.slice(1).toLowerCase() : 'Crew') + '</td><td>' + (s.tasks || 0) + '</td><td>' + (s.kills || 0) + '</td>'; } };
  };
})();
