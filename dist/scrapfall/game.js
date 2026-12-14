/* Scrapfall client: networking, prediction, input, camera, drawing, sound. */
(function () {
  'use strict';
  var SF = window.SF, I = SF.ITEMS, R = window.SFR, U = window.SFU, T = SF.TILE;
  var $ = function (id) { return document.getElementById(id); };
  // Owner events (Double Gather, Airdrop Rain, Zombie Horde, King of the Hill): a tag in the top bar with time left.
  function paintEv() {
    var el = $('evTag'); if (!el) return; var e = G.gev;
    if (!e || e.until < Date.now()) { el.classList.add('hidden'); return; }
    var s = Math.max(0, Math.round((e.until - Date.now()) / 1000));
    el.textContent = '🎉 ' + e.name + ' · ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); el.title = e.desc; el.classList.remove('hidden');
  }
  setInterval(paintEv, 1000);
  var cv = $('cv'), c = cv.getContext('2d');
  var G = window.SFG = { me: null, open: null, touch: !!window.SH_TOUCH };
  var ws = null, myId = 0, map = null, mons = [], t0 = 0, dayLen = SF.DAY_LEN, connected = false, started = false;
  var chunks = new Map(), blocks = new Map(), deps = new Map(), nodes = new Map();
  var ents = new Map(), npcs = new Map(), projs = [], info = new Map();
  var self = { x: 0, y: 0, aim: 0, vx: 0, vy: 0 }, pending = [], seq = 0, smooth = { x: 0, y: 0 };
  var keys = {}, mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false, inUI: false }, aimD = 200;
  var vehicles = [], evMarks = {}, dropAnim = {}; G.dropAnim = dropAnim;
  var look = { x: 0, y: 0 };
  var shake = 0, hurtT = 0, raidMark = null, lastSnapAt = 0, serverOff = 0, rlUntil = 0, rlTotal = 0;
  var cam = { x0: 0, y0: 0, x1: 0, y1: 0, z: 1, dpr: 1 };
  // Battery saver: on by default on iPads and phones. Draws at 30 frames a
  // second and at a lower sharpness, which roughly halves the power the game uses.
  var saver = !!window.SH_SAVER;
  function dprFor() { var d = window.devicePixelRatio || 1; return saver ? Math.min(1.25, d) : Math.min(2, d); }
  var DPR = dprFor();

  // ---------- sound ----------
  var AC = null, buffers = {}, master = null;
  var SND = { chop: ['impactWood_heavy_000', 'impactWood_medium_001'], mine: ['impactMining_000', 'impactMining_002'], metal: ['impactMetal_heavy_000', 'impactMetal_medium_001'], plank: ['impactPlank_medium_000'], punch: ['impactPunch_heavy_000', 'impactPunch_medium_001'], soft: ['impactSoft_heavy_000'],
    step: ['footstep_grass_000', 'footstep_grass_002'], stepC: ['footstep_concrete_001'], stepW: ['footstep_wood_000'], glass: ['impactGlass_medium_000'], plate: ['impactPlate_heavy_002'], tin: ['impactTin_medium_000'], bell: ['impactBell_heavy_000'] };
  function audioInit() {
    if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination); } catch (e) { return; }
    Object.keys(SND).forEach(function (k) { SND[k].forEach(function (f) { fetch('/scrapfall/snd/' + f + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Promise(function (res, rej) { AC.decodeAudioData(b, res, rej); }); }).then(function (buf) { (buffers[k] = buffers[k] || []).push(buf); }).catch(function () {}); }); });
  }
  function vol(x, y) { if (x == null) return 1; var d = Math.hypot(x - self.x, y - self.y); return Math.max(0, 1 - d / 1600); }
  function play(k, x, y, v, rate) {
    if (!AC || !buffers[k]) return; var g = vol(x, y) * (v || 1); if (g < 0.02) return;
    var s = AC.createBufferSource(); s.buffer = buffers[k][Math.floor(Math.random() * buffers[k].length)]; s.playbackRate.value = (rate || 1) * (0.92 + Math.random() * 0.16);
    var gn = AC.createGain(); gn.gain.value = g; s.connect(gn); gn.connect(master); s.start();
  }
  function noise(dur) { var n = AC.sampleRate * dur, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
  var noiseBuf = null;
  function synth(kind, x, y) {
    if (!AC) return; var g0 = vol(x, y); if (g0 < 0.02) return;
    if (!noiseBuf) noiseBuf = noise(2);
    var t = AC.currentTime, src = AC.createBufferSource(); src.buffer = noiseBuf;
    var f = AC.createBiquadFilter(), g = AC.createGain(); src.connect(f); f.connect(g); g.connect(master);
    var P = { pistol: [1800, 0.5, 0.12], rifle: [1400, 0.55, 0.14], shotgun: [900, 0.75, 0.25], bolt: [1100, 0.8, 0.3], bow: [3000, 0.15, 0.08], boom: [300, 1.2, 1.6], small: [600, 0.9, 0.7], dry: [4000, 0.15, 0.03], launcher: [500, 0.7, 0.5] }[kind] || [1200, 0.5, 0.1];
    f.type = 'lowpass'; f.frequency.setValueAtTime(P[0], t); f.frequency.exponentialRampToValueAtTime(Math.max(60, P[0] * 0.15), t + P[2]);
    g.gain.setValueAtTime(P[1] * g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + P[2]);
    src.start(t, Math.random()); src.stop(t + P[2] + 0.05);
    if (kind === 'boom' || kind === 'small' || kind === 'shotgun' || kind === 'bolt') { var o = AC.createOscillator(), og = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(kind === 'boom' ? 70 : 110, t); o.frequency.exponentialRampToValueAtTime(30, t + P[2]); og.gain.setValueAtTime(0.7 * g0, t); og.gain.exponentialRampToValueAtTime(0.001, t + P[2]); o.connect(og); og.connect(master); o.start(t); o.stop(t + P[2]); }
  }
  G.sfx = function (k) { if (k === 'ui') play('tin', null, null, 0.25, 1.6); };

  // ---------- world data ----------
  function chunkOf(k) { var ch = chunks.get(k); if (!ch) { ch = { b: new Set(), d: new Set(), n: new Set() }; chunks.set(k, ch); } return ch; }
  function cellChunk(tx, ty) { return SF.chunkOf(tx * T + 1, ty * T + 1); }
  var blockVer = 0;
  function putBlock(b, live) {
    var k = SF.cellKey(b.x, b.y), old = blocks.get(k);
    if (live) blockChanged(old, b);
    blocks.set(k, b); chunkOf(cellChunk(b.x, b.y)).b.add(k); blockVer++;
  }
  // ---------- building feel: pop-in, upgrade flash, optimistic placement ----------
  var popA = new Map(), pendB = [], TIERCOL = ['#a8703a', '#b47a40', '#9fb3b6', '#d26a2a', '#56616c'];
  var PARTS = [['f', 0], ['s', 1], ['c', 0], ['u', 1]];
  function blockChanged(old, b) {
    var k = SF.cellKey(b.x, b.y), cx = (b.x + 0.5) * T, cy = (b.y + 0.5) * T;
    PARTS.forEach(function (pp) {
      var nw = b[pp[0]], ol = old && old[pp[0]]; if (!nw) return;
      var ti = nw[pp[1]];
      if (!ol) {
        popA.set(k + pp[0], { t0: performance.now(), up: 0 });
        R.burst('chunk', cx, cy, 7, { sp: 130, life: 0.55, size: 4, col: '#c49a62' });
        for (var a = 0; a < 8; a++) R.parts.push({ kind: 'puff', x: cx + Math.cos(a * 0.785) * 30, y: cy + Math.sin(a * 0.785) * 30, vx: Math.cos(a * 0.785) * 40, vy: Math.sin(a * 0.785) * 40 - 6, life: 0, max: 0.6, size: 24 + Math.random() * 8, f: Math.floor(Math.random() * 6), rot: Math.random() * 6 });
        pendB = pendB.filter(function (q) { return !(q.tx === b.x && q.ty === b.y); });
      } else if (ol[pp[1]] !== ti && ti > ol[pp[1]]) {
        popA.set(k + pp[0], { t0: performance.now(), up: 1, tier: ti });
        R.burst('chunk', cx, cy, 14, { sp: 190, life: 0.7, size: 5, col: TIERCOL[ti] || '#ccc' });
        R.burst('spark', cx, cy, 12, { sp: 220, life: 0.45, size: 2.5, col: ti >= 3 ? '#ffd890' : '#fff3d6' });
        shake = Math.max(shake, 2.5);
      }
    });
  }
  function easeBack(p) { var s2 = 2.2; p -= 1; return 1 + p * p * ((s2 + 1) * p + s2); }
  function popDraw(b, part, fn) {
    var key = SF.cellKey(b.x, b.y) + part, a = popA.get(key);
    if (!a) return fn();
    var p = (performance.now() - a.t0) / (a.up ? 450 : 380); if (p >= 1) { popA.delete(key); return fn(); }
    var cx = (b.x + 0.5) * T, cy = (b.y + 0.5) * T, sc = a.up ? 1 + 0.12 * Math.sin(Math.PI * p) : 0.5 + 0.5 * easeBack(p);
    c.save(); c.translate(cx, cy); c.scale(sc, sc); c.translate(-cx, -cy); fn();
    if (a.up) { c.globalAlpha = (1 - p) * 0.6; c.fillStyle = '#fff'; c.fillRect(b.x * T, b.y * T, T, T); }
    c.restore();
  }
  function putDep(d) { var old = deps.get(d.id); if (old) chunkOf(SF.chunkOf(old.x, old.y)).d.delete(d.id); deps.set(d.id, d); chunkOf(SF.chunkOf(d.x, d.y)).d.add(d.id); }
  function putNode(n) { var old = nodes.get(n.id); if (old) { if (old.s > n.s) { n.hitT = 0.25; } } nodes.set(n.id, n); chunkOf(SF.chunkOf(n.x, n.y)).n.add(n.id); }
  function dropChunk(k) { var ch = chunks.get(k); if (!ch) return; ch.b.forEach(function (key) { blocks.delete(key); }); ch.d.forEach(function (id) { deps.delete(id); }); ch.n.forEach(function (id) { nodes.delete(id); }); chunks.delete(k); }
  var blockAt = function (tx, ty) { return blocks.get(SF.cellKey(tx, ty)); };
  function solid(tx, ty) { var b = blockAt(tx, ty); if (!b || !b.s || b.s[0] === 'stairs') return false; if (b.s[0] === 'doorway') return !!(b.d && !b.d[2]); return true; }
  function upWalk(b) { return !!(b && (b.c || (b.s && b.s[0] === 'stairs'))); }
  function solid1(tx, ty) { var b = blockAt(tx, ty); if (!upWalk(b)) return true; if (!b.u) return false; if (b.u[0] === 'doorway') return !!(b.ud && !b.ud[2]); return true; }
  var NODE_R = { tree: 13, stone: 24, metal: 24, sulfur: 24, barrel: 17, crate: 21, military: 22, airdrop: 26, helicrate: 24 };
  function circles(x, y, r, z) {
    z = z || 0; var out = [], C = SF.CHUNK * T, cx = Math.floor(x / C), cy = Math.floor(y / C);
    for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
      var ch = chunks.get((cx + ox) * 64 + (cy + oy)); if (!ch) continue;
      if (!z) ch.n.forEach(function (id) { var n = nodes.get(id); if (!n) return; var nr = NODE_R[n.k]; if (nr && Math.abs(n.x - x) < r + nr && Math.abs(n.y - y) < r + nr) out.push({ x: n.x, y: n.y, r: nr }); });
      ch.d.forEach(function (id) { var d = deps.get(id); if (!d || (d.z || 0) !== z) return; var D = SF.DEPLOY[d.t]; if (D && D.solid && Math.abs(d.x - x) < r + D.r && Math.abs(d.y - y) < r + D.r) out.push({ x: d.x, y: d.y, r: D.r }); });
    }
    return out;
  }
  var ship = null;
  var PHYS = { solid: solid, circles: function (x, y, r) { return circles(x, y, r, 0); }, ground: function (tx, ty) { if (ship && SF.onDeck(ship, tx * T + T / 2, ty * T + T / 2)) return SF.G.SAND; return map ? SF.ground(map, tx, ty) : 3; } };
  var PHYS1 = { solid: solid1, circles: function (x, y, r) { return circles(x, y, r, 1); }, ground: function () { return 3; } };
  function physNow() { return self.z ? PHYS1 : PHYS; }
  function moveOpt() { var me = G.me || {}; return me.veh ? { veh: me.veh } : { mul: SF.speedMul(me.wear) }; }
  function needsFuel() { var me = G.me || {}; return me.veh && SF.VEH[me.veh] && SF.VEH[me.veh].fuel; }
  function hasFuel() { var me = G.me || {}; return [me.belt, me.main].some(function (inv) { return (inv || []).some(function (s) { return s && s.id === 'lgf'; }); }); }
  var vehA = 0; G.vehicles = function () { return vehicles; }; G.toScreen = function (x, y) { return { x: (x - cam.x0) * cam.z, y: (y - cam.y0) * cam.z }; }; G.npcList = function () { var o = []; npcs.forEach(function (n) { o.push({ x: n.x, y: n.y, k: n.kind, hp: n.hp }); }); return o; }; G.depsAll = function () { var o = []; deps.forEach(function (d) { o.push(d); }); return o; };

  // ---------- networking ----------
  function connect() {
    $('startMsg').textContent = 'Connecting…';
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/sf-ws');
    ws.onopen = function () { connected = true; };
    ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
    ws.onclose = function (e) {
      connected = false;
      if (e.code === 4000 || e.code === 4100) return;
      if (started) { U.toast('Connection lost. Reconnecting…'); setTimeout(connect, 2000); }
      else { $('start').classList.remove('hidden'); $('startMsg').textContent = 'Could not connect. Try again in a moment.'; }
    };
  }
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  G.send = send; G.self = self; G.blockAt = function (x, y) { return blockAt(x, y); }; G.getMap = function () { return map; }; G.nodesNear = function (x, y, r) { var o = []; nodes.forEach(function (n) { if (Math.abs(n.x - x) < r && Math.abs(n.y - y) < r) o.push(n); }); return o; };
  function onMsg(m) {
    switch (m.t) {
      case 'hello':
        myId = m.you; G.myId = myId; t0 = m.t0; dayLen = m.day; mons = m.mons;
        if (!map || map.seed !== m.seed) { map = SF.genMap(m.seed); map.seed = m.seed; R.dropTerrain(); U.mapBase(map, mons); }
        self.x = m.x; self.y = m.y; self.z = 0; smooth.x = smooth.y = 0; pending = []; G.nextWipe = m.nextWipe;
        chunks.clear(); blocks.clear(); deps.clear(); nodes.clear(); ents.clear(); npcs.clear();
        started = true; $('start').classList.add('hidden');
        G.owner = m.owner; try { document.getElementById('ownBtn').classList.toggle('hidden', !m.owner); } catch (e) {}
        try { if (!localStorage.getItem('sf_help')) { localStorage.setItem('sf_help', '1'); setTimeout(function () { U.toast(G.touch ? 'Left stick moves, right stick aims, USE swings or shoots, BAG opens crafting.' : 'WASD to move, click to swing, Tab for inventory and crafting, E to open things.'); }, 800); setTimeout(function () { U.toast('Hit trees and rocks with your rock, then craft a Building Plan and a Tool Cupboard.'); }, 4800); } } catch (e) {}
        break;
      case 'err':
        $('start').classList.remove('hidden');
        $('startMsg').innerHTML = m.code === 'login' ? 'You need a ScrollHub account or a Game Hub nickname first. <a href="/arcade" style="color:#ffb35c">Open Game Hub</a>, pick a name, then come back.' : (m.msg || 'Something went wrong.');
        started = false; break;
      case 'wipe': U.toast('The island was wiped. Reload for a fresh start.'); setTimeout(function () { location.reload(); }, 2500); break;
      case 'me':
        var prev = G.me || {}; G.me = Object.assign({}, prev, m); G.me._at = Date.now();
        if (m.belt) { G.me.belt = m.belt; G.me.main = m.main; G.me.wear = m.wear; G.me.craft = m.craft; }
        if (prev.hp != null && m.hp < prev.hp - 0.5) { hurtT = Math.min(1, hurtT + (prev.hp - m.hp) / 30); }
        if (prev.belt && m.belt) gatherDiff(prev, G.me);
        U.renderBelt(); U.renderStats(); U.renderDeath(); if (m.belt) U.renderInv();
        break;
      case 'ch': dropChunk(m.k); var ch = chunkOf(m.k); m.b.forEach(putBlock); m.d.forEach(putDep); m.n.forEach(putNode); void ch; break;
      case 'chx': dropChunk(m.k); break;
      case 'u': m.u.forEach(function (u) {
        if (u[0] === 'b') putBlock(u[1], true); else if (u[0] === 'bx') { var k = SF.cellKey(u[1], u[2]); blocks.delete(k); chunkOf(cellChunk(u[1], u[2])).b.delete(k); blockVer++; }
        else if (u[0] === 'd') putDep(u[1]); else if (u[0] === 'dx') { var d = deps.get(u[1]); if (d) { chunkOf(SF.chunkOf(d.x, d.y)).d.delete(d.id); deps.delete(d.id); } }
        else if (u[0] === 'n') putNode(u[1]); else if (u[0] === 'nx') { var n = nodes.get(u[1]); if (n) { chunkOf(SF.chunkOf(n.x, n.y)).n.delete(n.id); nodes.delete(n.id); } }
      }); break;
      case 's': onSnap(m); break;
      case 'pi': info.set(m.id, { nick: m.nick, look: m.look }); var e0 = ents.get(m.id); if (e0) { e0.nick = m.nick; e0.look = m.look; } break;
      case 'open': G.open = m.id == null ? null : m; if (m.id != null && !U.invOpen) U.toggleInv(true); else U.renderCont(); if (m.id == null && U.invOpen) U.renderCont(); break;
      case 'toast': U.toast(m.text); break;
      case 'gev': G.gev = m.ev; paintEv(); if (m.ev) U.toast('🎉 ' + m.ev.name + ': ' + m.ev.desc); break;
      case 'chat': U.chatLine(m); break;
      case 'tp': self.x = m.x; self.y = m.y; if (m.z != null) self.z = m.z; pending = []; smooth.x = smooth.y = 0; break;
      case 'evt': if (m.kind === 'drop') { evMarks.drop = [m.x, m.y]; U.toast('✈ Supply drop incoming! It\'s marked on your map.'); } else if (m.kind === 'heli') { evMarks.wreck = [m.x, m.y, Date.now() + 10 * 60000]; } break;
      case 'time': t0 = m.t0; break;
      case 'setcode': U.codePad('Set a code', 'Pick 4 digits. Anyone who knows it can open this.', function (v) { send(m.dep != null ? { t: 'code', dep: m.dep, code: v, set: 1 } : { t: 'code', x: m.x, y: m.y, code: v, set: 1 }); }); break;
      case 'askcode': U.codePad('Locked', 'Enter the 4-digit code.', function (v) { send(m.dep != null ? { t: 'code', dep: m.dep, code: v } : { t: 'code', x: m.x, y: m.y, code: v }); }); break;
      case 'tcask': U.confirm('Tool Cupboard', 'Authorize yourself here? Then you can build nearby and open its storage.', 'Authorize', function () { send({ t: 'tc', id: m.id, op: 'auth' }); }); break;
      case 'tinvite': U.confirm('Team invite', m.from + ' wants you on their team.', 'Join', function () { send({ t: 'team', op: 'accept' }); }); break;
      case 'raid': raidMark = { x: m.x, y: m.y, until: Date.now() + 60000 }; U.toast('⚠ YOUR BASE IS BEING RAIDED', 'raid'); synth('small'); break;
      case 'hm': G.hits = (G.hits || 0) + 1; hitAt = performance.now(); hitKill = !!m.k; floatText(m.x, m.y - 30, String(m.d), m.k ? '#ff4b3a' : m.d >= 60 ? '#ffd27f' : '#ffffff', null, m.k || m.d >= 60); play(m.k ? 'bell' : 'tin', null, null, m.k ? 0.45 : 0.28, m.k ? 1.5 : 2.5); if (m.k === 2) U.toast('You killed ' + (m.n || 'them') + '.'); break;
      case 'board': U.boardPanel(m.b); break;
      case 'pong': break;
    }
  }
  function gatherDiff(a, b) {
    var cnt = function (me) { var o = {}; [me.belt, me.main].forEach(function (inv) { (inv || []).forEach(function (s) { if (s) o[s.id] = (o[s.id] || 0) + s.q; }); }); return o; };
    var x = cnt(a), y = cnt(b);
    var gi = 0; Object.keys(y).forEach(function (k) { var d = y[k] - (x[k] || 0); if (d > 0 && I[k] && (I[k].k === 'res' || I[k].k === 'food')) { U.gather('+' + d + ' ' + I[k].n); if (gi < 3) { var ap = targetPoint(), gx = G.touch ? self.x + Math.cos(self.aim) * 60 : ap.x, gy = G.touch ? self.y + Math.sin(self.aim) * 60 : ap.y; if (Math.hypot(gx - self.x, gy - self.y) > 120) { gx = self.x + Math.cos(self.aim) * 60; gy = self.y + Math.sin(self.aim) * 60; } floaters.push({ x: gx, y: gy - 10 - gi * 22, text: '+' + d, col: '#ffe8b0', icon: k, t0: performance.now() + gi * 60 }); gi++; } } });
  }
  function onSnap(m) {
    var now = performance.now(); lastSnapAt = now;
    // reconcile own position
    if (G.me && !G.me.dead) {
      var px = self.x, py = self.y;
      if (m.lv != null && m.lv !== (self.z || 0)) { self.z = m.lv; pending = []; }
      self.x = m.x; self.y = m.y;
      pending = pending.filter(function (p) { return p.s > m.a; });
      for (var i = 0; i < pending.length; i++) { var q = SF.move(physNow(), self.x, self.y, pending[i].mx, pending[i].my, pending[i].run, pending[i].dt, moveOpt()); self.x = q.x; self.y = q.y; }
      var ex = px - self.x, ey = py - self.y;
      if (Math.abs(ex) < 80 && Math.abs(ey) < 80) { smooth.x += ex; smooth.y += ey; } else { smooth.x = smooth.y = 0; }
    } else { self.x = m.x; self.y = m.y; }
    var seen = {};
    m.p.forEach(function (a) {
      seen[a[0]] = 1; var e = ents.get(a[0]);
      if (!e) { var inf = info.get(a[0]) || {}; e = { id: a[0], x: a[1], y: a[2], buf: [], nick: inf.nick, look: inf.look, walk: 0, swing: 0 }; ents.set(a[0], e); }
      e.buf.push([now, a[1], a[2], a[3]]); if (e.buf.length > 12) e.buf.shift();
      e.sleep = !!(a[4] & 1); e.moving = !!(a[4] & 2); e.reloading = !!(a[4] & 4); e.mate = !!(a[4] & 8); e.held = a[5] || null; e.z = (a[4] & 16) ? 1 : 0; e.veh = !!(a[4] & 32); e.seen = now;
    });
    ents.forEach(function (e, id) { if (!seen[id]) ents.delete(id); });
    var seenN = {};
    m.z.forEach(function (a) { seenN[a[0]] = 1; var n = npcs.get(a[0]); if (!n) { n = { id: a[0], x: a[1], y: a[2], buf: [] }; npcs.set(a[0], n); } n.buf.push([now, a[1], a[2], a[3]]); if (n.buf.length > 12) n.buf.shift(); n.kind = a[4]; n.moving = !!a[5]; n.hp = a[6]; });
    npcs.forEach(function (n, id) { if (!seenN[id]) npcs.delete(id); });
    projs = m.j || []; vehicles = m.v || []; ship = null; vehicles.forEach(function (v) { if (v[0] === 'cargo') ship = { x: v[1], y: v[2], a: v[3], crates: v[4] }; }); G.ship = ship; if (m.ev) { evMarks.drop = m.ev.drop; evMarks.heli = m.ev.heli; evMarks.cargo = m.ev.cargo; } else if (now - (evMarks.at || 0) > 3000) { evMarks.heli = null; } if (m.ev) evMarks.at = now;
    if (m.rl != null) { if (!rlUntil) { rlTotal = m.rl; } rlUntil = Date.now() + m.rl; } else rlUntil = 0;
    (m.e || []).forEach(onFx);
  }
  function lerpBuf(e, now) {
    var t = now - 110, b = e.buf; if (!b.length) return;
    if (b.length === 1 || t <= b[0][0]) { e.x = b[0][1]; e.y = b[0][2]; e.aim = b[0][3]; return; }
    for (var i = b.length - 1; i > 0; i--) {
      if (b[i - 1][0] <= t) {
        var a0 = b[i - 1], a1 = b[i], k = Math.min(1, (t - a0[0]) / Math.max(1, a1[0] - a0[0]));
        var nx = a0[1] + (a1[1] - a0[1]) * k, ny = a0[2] + (a1[2] - a0[2]) * k;
        if (e.x != null) e.walk = (e.walk || 0) + Math.hypot(nx - e.x, ny - e.y) * 0.09;
        e.x = nx; e.y = ny; var da = Math.atan2(Math.sin(a1[3] - a0[3]), Math.cos(a1[3] - a0[3])); e.aim = a0[3] + da * k; return;
      }
    }
    var L = b[b.length - 1]; e.x = L[1]; e.y = L[2]; e.aim = L[3];
  }

  // ---------- effects from the server ----------
  var GUNSND = { revolver: 'pistol', smg: 'pistol', shotgun: 'shotgun', rifle: 'rifle', bolt: 'bolt', bow: 'bow', launcher: 'launcher' };
  var lightsFx = [];
  function onFx(e) {
    var x = e[0], y = e[1], k = e[2];
    switch (k) {
      case 'shoot': {
        var item = e[3], pid = e[4], hits = e[5] || [];
        var who = pid === myId ? selfEnt : typeof pid === 'string' ? null : (pid < 0 ? npcs.get(pid) : ents.get(pid));
        if (typeof pid === 'string' && pid[0] === 'd') { var td = deps.get(+pid.slice(1)); if (td && hits[0]) td.aim = Math.atan2(hits[0][1] - td.y, hits[0][0] - td.x); }
        if (who) who.flash = 0.06; if (pid === myId) { shake = Math.max(shake, item === 'bolt' || item === 'shotgun' ? 5 : 2.5); kick = item === 'shotgun' ? 8 : 4; }
        hits.forEach(function (h) { R.tracer(x, y, h[0], h[1]); R.burst('spark', h[0], h[1], 3, { sp: 90, life: 0.25, size: 2.5, col: '#ffd890' }); });
        synth(GUNSND[item] || 'pistol', x, y); lightsFx.push({ x: x, y: y, r: 220, a: 0.9, life: 0.06, warm: true });
        break;
      }
      case 'swing': { var sw = e[3] === myId ? selfEnt : (e[3] < 0 ? npcs.get(e[3]) : ents.get(e[3])); if (sw) sw.swing = 1; play('soft', x, y, 0.15, 1.8); break; }
      case 'hitn': if (e[3] === 'tree') { play('chop', x, y, 0.8); R.burst('chunk', x, y, 5, { sp: 110, life: 0.5, size: 5, col: '#a8703a' }); R.burst('leaf', x, y - 10, 4, { sp: 80, life: 0.9, size: 5, col: '#3fae4e' }); } else if (e[3] === 'barrel') { play('metal', x, y, 0.6); R.burst('spark', x, y, 4, { sp: 120, life: 0.3, size: 2, col: '#ffd890' }); } else { play('mine', x, y, 0.8); R.burst('chunk', x, y, 6, { sp: 120, life: 0.5, size: 5, col: e[3] === 'sulfur' ? '#e0cc4a' : e[3] === 'metal' ? '#b07a4a' : '#9aa3a8' }); } { var nn = nearestNode(x, y); if (nn) nn.hitT = 0.25; } break;
      case 'breakn': play(e[3] === 'tree' ? 'chop' : e[3] === 'barrel' ? 'metal' : 'mine', x, y, 1, 0.7); R.burst(e[3] === 'tree' ? 'leaf' : 'chunk', x, y, 18, { sp: 200, life: 1, size: 7, col: e[3] === 'tree' ? '#2f8f3f' : '#8f979c' }); puff(x, y, 3); break;
      case 'hit': R.burst('blood', x, y, e[3] === 'boom' ? 12 : 5, { sp: 90, life: 0.5, size: 3 }); play(e[3] === 'animal' ? 'soft' : 'punch', x, y, 0.5); break;
      case 'learn': play('bell', x, y, 0.5, 1.4); R.burst('spark', x, y - 20, 14, { sp: 120, life: 0.8, size: 3, col: '#7fd3ff' }); break;
      case 'hitb': play(e[3] === 'wood' || e[3] === 'twig' || e[3] === 'door' ? 'plank' : e[3] === 'stone' ? 'mine' : 'plate', x, y, 0.7); R.burst('chunk', x, y, 4, { sp: 120, life: 0.5, size: 5, col: e[3] === 'stone' ? '#9fb3b6' : e[3] === 'metal' ? '#e07428' : '#a8703a' }); break;
      case 'clank': play('metal', x, y, 0.5, 1.3); R.burst('spark', x, y, 3, { sp: 90, life: 0.25, size: 2, col: '#ffe0a0' }); break;
      case 'break': play(e[3] === 'stone' ? 'mine' : e[3] === 'metal' || e[3] === 'armored' ? 'plate' : 'plank', x, y, 1, 0.6); R.burst('chunk', x, y, 22, { sp: 240, life: 1.1, size: 8, col: e[3] === 'stone' ? '#9fb3b6' : e[3] === 'metal' ? '#c86a2a' : '#a8703a' }); puff(x, y, 4); shake = Math.max(shake, 3 * vol(x, y)); break;
      case 'boom': { var big = e[3] === 'c4' || e[3] === 'rocket'; R.explosion(x, y, big); synth(big ? 'boom' : 'small', x, y); shake = Math.max(shake, (big ? 18 : 9) * vol(x, y)); lightsFx.push({ x: x, y: y, r: big ? 600 : 380, a: 1, life: 0.35, warm: true }); break; }
      case 'throw': play('soft', x, y, 0.4, 1.4); break;
      case 'dud': U.toast('Dud! It might still go off…'); break;
      case 'dopen': play('plank', x, y, 0.5, 1.3); break;
      case 'dclose': play('plank', x, y, 0.6, 0.9); break;
      case 'denied': play('bell', x, y, 0.4, 2); break;
      case 'build': if (pendB.some(function (q) { return Math.abs((q.tx + 0.5) * T - x) < 3 && Math.abs((q.ty + 0.5) * T - y) < 3; })) break; play('plank', x, y, 0.6); puff(x, y, 2); break;
      case 'upgrade': play(e[3] === 'stone' ? 'mine' : e[3] === 'metal' || e[3] === 'armored' ? 'plate' : 'plank', x, y, 0.8); puff(x, y, 3); R.burst('spark', x, y, 8, { sp: 140, life: 0.4, size: 2.5, col: '#ffe8b0' }); break;
      case 'pick': play('soft', x, y, 0.5, 1.5); R.burst('leaf', x, y, 6, { sp: 80, life: 0.7, size: 4, col: '#7bd36a' }); break;
      case 'eat': case 'heal': play('soft', x, y, 0.4, 1.2); R.burst('spark', x, y - 20, 6, { sp: 50, life: 0.7, size: 3, col: '#8dff7a' }); break;
      case 'die': puff(x, y, 3); break;
      case 'dry': synth('dry', x, y); break;
      case 'zap': R.burst('spark', x, y, 10, { sp: 160, life: 0.3, size: 2, col: '#9fdcff' }); break;
      case 'arrowhit': play('chop', x, y, 0.4, 1.5); break;
      case 'airdrop': dropAnim[x + ',' + y] = performance.now(); play('bell', x, y, 0.6, 0.7); break;
      case 'stairs': play('stepW', x, y, 0.5); break;
      case 'fall': play('soft', x, y, 0.7, 0.7); R.burst('chunk', x, y, 6, { sp: 80, life: 0.5, size: 4, col: '#8a7a6a' }); break;
      case 'hitd': play('plank', x, y, 0.5); break;
    }
  }
  function puff(x, y, n) { for (var i = 0; i < n; i++) R.parts.push({ kind: 'puff', x: x + (Math.random() - 0.5) * 30, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 30, vy: -10 - Math.random() * 20, life: 0, max: 0.9 + Math.random() * 0.5, size: 50, f: Math.floor(Math.random() * 6), rot: Math.random() * 6 }); }
  function nearestNode(x, y) { var best = null, bd = 60 * 60; nodes.forEach(function (n) { var d = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y); if (d < bd) { bd = d; best = n; } }); return best; }

  // ---------- input ----------
  var selfEnt = { id: 0, swing: 0, walk: 0 }, kick = 0;
  // A computer with a touch screen can look like a tablet: the moment you use the
  // keyboard or a real mouse, switch to keyboard-and-mouse controls.
  function toPcMode() { if (!G.touch) return; G.touch = false; try { $('touch').classList.add('hidden'); } catch (e) {} U.toast('Keyboard and mouse controls on'); }
  addEventListener('keydown', function (e) { if (G.touch && /^(Key[WASDE]|Arrow|Space|Digit)/.test(e.code)) toPcMode(); }, true);
  addEventListener('pointerdown', function (e) { if (G.touch && e.pointerType === 'mouse') toPcMode(); }, true);
  addEventListener('keydown', function (e) {
    audioInit();
    if (!started) return;
    if (U.typing) { if (e.key === 'Escape' && U.ownOpen) { U.closeOwner(); return; } if (e.key === 'Escape' && (U.teamOpen || U.boardOpen)) U.closeModal(); return; }
    var k = e.key.toLowerCase();
    if (k === 't') { U.teamPanel(); return; }
    if (k === 'o' && G.owner) { U.ownerPanel(); return; }
    if (k === 'l') { send({ t: 'board' }); return; }
    if (e.key === 'Tab') { e.preventDefault(); U.toggleInv(); return; }
    if (e.key === 'Enter') { e.preventDefault(); U.openChat(); return; }
    if (e.key === 'Escape') { if (U.mapOpen) U.toggleMap(false); else if (U.invOpen) U.toggleInv(false); return; }
    if (k === 'm') { U.toggleMap(); return; }
    if (k >= '1' && k <= '6') { G.select(+k - 1); return; }
    if (k === 'r') { if (!U.cycleTool()) send({ t: 'reload' }); return; }
    if (k === 'e') { doUse(); return; }
    if (k === 'i' && !U.invOpen) { U.toggleInv(true); return; }
    keys[k] = true; if (e.key === 'Shift') keys.shift = true;
  });
  addEventListener('keyup', function (e) { var k = e.key.toLowerCase(); keys[k] = false; if (e.key === 'Shift') keys.shift = false; });
  addEventListener('blur', function () { keys = {}; mouse.down = false; wheelClose(false); });
  G.select = function (i) { if (!G.me) return; tapPt = null; G.me.sel = i; send({ t: 'sel', i: i }); U.renderBelt(); play('tin', null, null, 0.2, 1.8); };
  cv.addEventListener('pointerdown', function (e) {
    audioInit();
    if (e.pointerType === 'touch') {
      if (!G.me || G.me.dead || U.invOpen || U.mapOpen) return;
      var wp = screenToWorld(e.clientX, e.clientY); tapPt = { x: wp.x, y: wp.y, at: performance.now() };
      if (!clickAction()) { var h0 = heldItem(), i0 = h0 && I[h0.id]; if (i0 && (i0.k === 'tool' || i0.k === 'melee' || i0.k === 'gun' || i0.k === 'bow')) { tapFireUntil = performance.now() + (i0.k === 'gun' && !i0.auto ? 120 : 450); } }
      return;
    }
    mouse.x = e.clientX; mouse.y = e.clientY;
    if (e.button === 2) { if (wheelOpen(e.clientX, e.clientY)) return; }
    if (e.button === 0 && !wheel) { mouse.down = true; clickAction(); }
  });
  addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; if (wheel) wheelMove(); } });
  cv.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' && tapPt && e.buttons) { var wp = screenToWorld(e.clientX, e.clientY); tapPt = { x: wp.x, y: wp.y, at: performance.now() }; dragBuild(); } });
  addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') return; if (e.button === 0) mouse.down = false; if (e.button === 2 && wheel) wheelClose(true); });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  cv.addEventListener('wheel', function (e) { if (!G.me) return; e.preventDefault(); var i = ((G.me.sel + (e.deltaY > 0 ? 1 : -1)) + SF.BELT) % SF.BELT; G.select(i); }, { passive: false });
  function heldItem() { var me = G.me; return me && me.belt ? me.belt[me.sel] : null; }
  var tapPt = null, tapFireUntil = 0;
  function targetPoint() {
    if (G.touch) { if (tapPt && performance.now() - tapPt.at < 8000) return tapPt; return { x: self.x + Math.cos(self.aim) * 96, y: self.y + Math.sin(self.aim) * 96 }; }
    return screenToWorld(mouse.x, mouse.y);
  }
  var glab = null;
  function ghostLabel(x, y, text, ok) { glab = [x, y, text, ok]; }
  function ghostLabelDraw(x, y, text, ok) {
    c.save(); c.font = '600 13px Inter, system-ui, sans-serif'; var w = c.measureText(text).width + 18;
    c.fillStyle = ok ? 'rgba(10,20,28,.82)' : 'rgba(60,12,8,.85)'; var bx = x - w / 2; c.beginPath(); c.moveTo(bx + 6, y); c.arcTo(bx + w, y, bx + w, y + 24, 6); c.arcTo(bx + w, y + 24, bx, y + 24, 6); c.arcTo(bx, y + 24, bx, y, 6); c.arcTo(bx, y, bx + w, y, 6); c.fill();
    c.fillStyle = ok ? '#dff4ff' : '#ffb4a8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 12.5); c.restore();
  }
  // Clicking with a building plan / hammer / deployable does that instead of swinging.
  var dragCell = '', dragAt = 0;
  function dragBuild() {
    var h = heldItem(); if (!h || (h.id !== 'plan' && h.id !== 'hammer')) return;
    var p = targetPoint(), key = Math.floor(p.x / T) + ',' + Math.floor(p.y / T);
    if (key === dragCell || performance.now() - dragAt < 60) return;
    var tx2 = Math.floor(p.x / T), ty2 = Math.floor(p.y / T);
    if (h.id === 'plan' && !buildCheck(U.piece, tx2, ty2).ok) return;
    if (h.id === 'hammer') { var hc = hammerCheck(U.htier, tx2, ty2); if (!hc || hc.why) return; }
    clickAction();
  }
  function clickAction() {
    var h = heldItem(); if (!h || !G.me || G.me.dead) return false;
    var it = I[h.id], p = targetPoint();
    var ctx = Math.floor(p.x / T), cty = Math.floor(p.y / T); dragCell = ctx + ',' + cty; dragAt = performance.now();
    if (h.id === 'plan') {
      var chk = buildCheck(U.piece, ctx, cty);
      if (chk.ok) { pendB.push({ tx: ctx, ty: cty, piece: U.piece, z: self.z || 0, t0: performance.now() }); play('plank', null, null, 0.55, 0.95 + Math.random() * 0.2); puff(ctx * T + T / 2, cty * T + T / 2, 2); }
      else { play('tin', null, null, 0.25, 0.7); if (chk.why === '' || /^Too far|water|monument|^Need /.test(chk.why)) return true; }
      send({ t: 'build', piece: U.piece, x: ctx, y: cty }); return true;
    }
    if (h.id === 'hammer') { var b = blockAt(ctx, cty); if (b) { var hc0 = hammerCheck(U.htier, ctx, cty); if (hc0 && /^Too far|^Already|^Need /.test(hc0.why || '')) { play('tin', null, null, 0.25, 0.7); return true; } selfEnt.swing = 1; send({ t: 'hammer', op: U.htier, x: b.x, y: b.y }); return true; } return false; }
    if (it.k === 'deploy' || it.k === 'door' || it.k === 'lock') { send({ t: 'place', x: Math.round(p.x), y: Math.round(p.y) }); return true; }
    return false;
  }
  function wantsFire() {
    var h = heldItem(); if (!h) return false; var it = I[h.id];
    if (h.id === 'plan' || it.k === 'deploy' || it.k === 'door' || it.k === 'lock') return false;
    if (h.id === 'hammer') { var p = targetPoint(); if (blockAt(Math.floor(p.x / T), Math.floor(p.y / T))) return false; }
    if (G.touch) return (touchFire || stickFire() || performance.now() < tapFireUntil) && !U.invOpen && !U.mapOpen;
    return mouse.down && !U.invOpen && !U.mapOpen;
  }
  // iPad: pushing the aim stick most of the way also fires / swings (twin-stick style)
  function stickFire() { return stickR.id != null && Math.hypot(stickR.x, stickR.y) > 0.6; }
  // Aim assist for touch: snap toward the best target near where you're aiming.
  function assistAim(aim, cone) {
    var h = heldItem(), it = h ? I[h.id] : null; if (!it) return aim;
    var melee = it.k === 'tool' || it.k === 'melee', gun = it.k === 'gun' || it.k === 'bow' || it.k === 'throw';
    if (!melee && !gun) return aim;
    var range = melee ? (it.reach || 56) + 50 : 650, best = null, bs = 1e9, z = self.z || 0;
    var consider = function (x, y, pri) {
      var d = Math.hypot(x - self.x, y - self.y); if (d > range || d < 1) return;
      var a = Math.atan2(y - self.y, x - self.x), da = Math.abs(Math.atan2(Math.sin(a - aim), Math.cos(a - aim))); if (da > cone) return;
      var sc = da * 300 + d * 0.3 + pri; if (sc < bs) { bs = sc; best = a; }
    };
    ents.forEach(function (e) { if (e.id !== myId && !e.mate && !e.sleep && e.x != null && (e.z || 0) === z) consider(e.x, e.y - 20, 0); });
    if (!z) npcs.forEach(function (n) { if (n.x != null) consider(n.x, n.y, n.kind === 2 ? 40 : 0); });
    if (melee && !z) nodes.forEach(function (n) { if (n.k === 'tree' || n.k === 'stone' || n.k === 'metal' || n.k === 'sulfur' || n.k === 'barrel') consider(n.x, n.y, 60); });
    return best == null ? aim : best;
  }
  // E: open / pick up / door
  var SFCARGO = [[-200, -40], [-200, 40], [40, -45], [40, 45], [200, 0]];
  function useTarget() {
    if (G.me && G.me.veh) return { dismount: true };
    var best = null, bd = 1e9, ax = self.x + Math.cos(self.aim) * 40, ay = self.y + Math.sin(self.aim) * 40;
    var score = function (x, y, reach) { var d = Math.hypot(x - self.x, y - self.y); if (d > reach) return -1; return Math.hypot(x - ax, y - ay); };
    var z = self.z || 0, PICK = { hemp: 1, berry: 1, mushroom: 1, crate: 1, military: 1, elite: 1, airdrop: 1, helicrate: 1 };
    if (!z && ship) SFCARGO.forEach(function (o, i) { if (ship.crates.charAt(i) !== '1') return; var cs = Math.cos(ship.a), sn = Math.sin(ship.a), wx = ship.x + o[0] * cs - o[1] * sn, wy = ship.y + o[0] * sn + o[1] * cs, s2 = score(wx, wy, 130); if (s2 >= 0 && s2 < bd) { bd = s2; best = { cargo: i }; } });
    if (!z) vehicles.forEach(function (v) { if (!SF.VEH[v[0]] || v[6]) return; var s = score(v[1], v[2], 130); if (s >= 0 && s - 20 < bd) { bd = s - 20; best = { veh: v }; } });
    if (!z) nodes.forEach(function (n) { if (!PICK[n.k]) return; var s = score(n.x, n.y, 95); if (s >= 0 && s < bd) { bd = s; best = { node: n }; } });
    deps.forEach(function (d) { if ((d.z || 0) !== z) return; var D = SF.DEPLOY[d.t]; if (!D || (!D.slots && d.t !== 'bag' && d.t !== 'shop' && d.t !== 'battery' && d.t !== 'solar')) return; var s = score(d.x, d.y, 100); if (s >= 0 && s < bd) { bd = s; best = { dep: d }; } });
    var tx = Math.floor(self.x / T), ty = Math.floor(self.y / T);
    for (var oy = -2; oy <= 2; oy++) for (var ox = -2; ox <= 2; ox++) { var b = blockAt(tx + ox, ty + oy), dd = b && (z ? b.ud : b.d); if (!dd) continue; var s = score((b.x + 0.5) * T, (b.y + 0.5) * T, 110); if (s >= 0 && s - 10 < bd) { bd = s - 10; best = { door: b, dd: dd }; } }
    var here = blockAt(tx, ty); if (here && here.s && here.s[0] === 'stairs') best = { stairs: true };
    return best;
  }
  function useLabel(t) {
    if (!t) return '';
    if (t.dismount) return 'Get out';
    if (t.veh) return t.veh[0] === 'horse' ? 'Ride horse' : 'Get in ' + SF.VEH[t.veh[0]].n;
    if (t.cargo != null) return 'Open cargo crate';
    if (t.stairs) return self.z ? 'Go downstairs' : 'Go upstairs';
    if (t.node) return { hemp: 'Pick hemp', berry: 'Pick berries', mushroom: 'Pick mushrooms', crate: 'Open crate', military: 'Open military crate', elite: 'Open elite crate', airdrop: 'Open supply drop', helicrate: 'Open helicopter crate' }[t.node.k];
    if (t.dep) return t.dep.t === 'bag' ? 'Sleeping bag' : t.dep.t === 'tc' ? 'Open Tool Cupboard' : t.dep.t === 'shop' ? 'Shop' : t.dep.t === 'vend' ? 'Vending machine' : t.dep.t === 'battery' ? 'Check battery' : t.dep.t === 'solar' ? 'Check solar panel' : 'Open ' + (SF.DEPLOY[t.dep.t] || {}).n;
    if (t.door) return t.dd[3] ? (t.dd[2] ? 'Close door' : 'Open door (locked)') : (t.dd[2] ? 'Close door' : 'Open door');
    return '';
  }
  function doUse() {
    var t = useTarget(); if (!t) return;
    if (t.dismount) send({ t: 'use', dismount: 1 }); else if (t.cargo != null) send({ t: 'use', cargo: t.cargo }); else if (t.veh) send({ t: 'use', veh: t.veh[5] }); else if (t.stairs) send({ t: 'use', stairs: 1 }); else if (t.node) send({ t: 'use', node: t.node.id }); else if (t.dep) send({ t: 'use', dep: t.dep.id }); else if (t.door) send({ t: 'use', door: 1, x: t.door.x, y: t.door.y });
  }

  // ---------- touch ----------
  var touchFire = false, stickL = { x: 0, y: 0, id: null }, stickR = { x: 0, y: 0, id: null }, touchRun = false;
  function setupTouch() {
    $('touch').classList.remove('hidden'); $('keysHelp').innerHTML = '<span>Left stick: move · Right stick: aim · USE: swing, shoot or build · E: open and pick up</span>';
    var stick = function (el, st) {
      var knob = el.querySelector('i');
      var upd = function (t) { var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = t.clientX - cx, dy = t.clientY - cy, m = Math.hypot(dx, dy), max = r.width / 2; if (m > max) { dx *= max / m; dy *= max / m; } st.x = dx / max; st.y = dy / max; knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
      el.addEventListener('touchstart', function (e) { e.preventDefault(); audioInit(); var t = e.changedTouches[0]; st.id = t.identifier; upd(t); }, { passive: false });
      el.addEventListener('touchmove', function (e) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === st.id) upd(e.changedTouches[i]); }, { passive: false });
      var end = function (e) { for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === st.id) { st.id = null; st.x = st.y = 0; knob.style.transform = ''; } };
      el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    };
    stick($('stickL'), stickL); stick($('stickR'), stickR);
    var btn = function (id, down, up) { var el = $(id); el.addEventListener('touchstart', function (e) { e.preventDefault(); audioInit(); down(); }, { passive: false }); if (up) { el.addEventListener('touchend', function (e) { e.preventDefault(); up(); }); el.addEventListener('touchcancel', up); } };
    btn('tFire', function () { if (!clickAction()) touchFire = true; }, function () { touchFire = false; });
    btn('tUse', doUse); btn('tReload', function () { if (!U.cycleTool()) send({ t: 'reload' }); }); btn('tInv', function () { U.toggleInv(); });
    btn('tRun', function () { touchRun = !touchRun; $('tRun').style.background = touchRun ? 'rgba(224,117,43,.8)' : ''; }); btn('tMap', function () { U.toggleMap(); });
  }

  // ---------- camera ----------
  function resize() {
    DPR = dprFor();
    cv.width = Math.round(innerWidth * DPR); cv.height = Math.round(innerHeight * DPR);
  }
  addEventListener('resize', resize); resize();
  function paintSaver() { var b = $('saverBtn'); if (b) { b.style.background = saver ? 'rgba(46,150,90,.85)' : ''; b.textContent = saver ? '🔋 Saver on' : '🔋 Saver'; } }
  (function () { var b = $('saverBtn'); if (!b) return; paintSaver();
    b.addEventListener('click', function () { saver = !saver; try { localStorage.setItem('sh_saver', saver ? '1' : '0'); } catch (e) {} if (window.SH_SAVER !== saver) { location.reload(); return; } resize(); paintSaver(); U.toast(saver ? 'Battery saver on: 30 fps, lower sharpness' : 'Battery saver off: full speed and sharpness'); }); })();
  function screenToWorld(sx, sy) { return { x: cam.x0 + sx / cam.z, y: cam.y0 + sy / cam.z }; }

  // ---------- main loop ----------
  var last = performance.now(), inAcc = 0, mmAt = 0, stepAt = 0;
  var nextDraw = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (saver && !window.SH_SAVER_RAF) { if (now < nextDraw) return; nextDraw = Math.max(nextDraw + 33.3, now - 10); }
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!started || !map) return;
    var t = now / 1000, me = G.me;
    // aim
    var sx = (self.x + smooth.x - cam.x0) * cam.z, sy = (self.y + smooth.y - cam.y0) * cam.z;
    if (G.touch) {
      if (stickR.id != null) tapPt = null;
      if (stickR.id != null && Math.hypot(stickR.x, stickR.y) > 0.25) { self.aim = assistAim(Math.atan2(stickR.y, stickR.x), 0.35); aimD = 120 + Math.hypot(stickR.x, stickR.y) * 260; }
      else if ((touchFire || performance.now() < tapFireUntil) && !tapPt) self.aim = assistAim(self.aim, 1.3);
      else if (performance.now() < tapFireUntil && tapPt) self.aim = Math.atan2(tapPt.y - self.y, tapPt.x - self.x);
      else if (stickL.id != null && Math.hypot(stickL.x, stickL.y) > 0.3) self.aim = Math.atan2(stickL.y, stickL.x);
    }
    else { self.aim = Math.atan2(mouse.y - sy + 26 * cam.z, mouse.x - sx); aimD = Math.hypot(mouse.x - sx, mouse.y - sy) / cam.z; }
    if (!G.touch && mouse.down && !U.invOpen && !U.mapOpen && !wheel) dragBuild();
    // input at 30 Hz with prediction
    inAcc += dt;
    while (inAcc >= 1 / 30) {
      inAcc -= 1 / 30;
      var mx = 0, my = 0, run = false;
      if (!U.typing && !U.invOpen && me && !me.dead) {
        if (G.touch) { mx = stickL.x; my = stickL.y; var sm = Math.hypot(mx, my); if (sm < 0.18) mx = my = 0; run = touchRun || sm > 0.88; }
        else { mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0); my = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0); run = !!keys.shift; }
      }
      if (me && needsFuel() && (mx || my) && !hasFuel()) mx = my = 0;
      if (me && me.veh && (mx || my)) vehA = Math.atan2(my, mx);
      var fire = wantsFire() && !(me && me.veh);
      var inp = { s: ++seq, mx: mx, my: my, run: run && !fire, dt: 1 / 30 };
      if (me && !me.dead) { var q = SF.move(physNow(), self.x, self.y, mx, my, inp.run, inp.dt, moveOpt()); self.x = q.x; self.y = q.y; pending.push(inp); if (pending.length > 90) pending.shift(); }
      selfEnt.moving = !!(mx || my);
      if (mx || my) { selfEnt.walk += (inp.run ? 0.55 : 0.4); if (now - stepAt > (inp.run ? 280 : 400)) { stepAt = now; if (inp.run && !(me && me.veh)) R.parts.push({ kind: 'puff', x: self.x - mx * 14, y: self.y + 12, vx: -mx * 20, vy: -8, life: 0, max: 0.5, size: 20, f: Math.floor(Math.random() * 6), rot: Math.random() * 6 }); var g = SF.ground(map, Math.floor(self.x / T), Math.floor(self.y / T)); var b0 = blockAt(Math.floor(self.x / T), Math.floor(self.y / T)); play(b0 && b0.f ? 'stepW' : g >= 5 ? 'stepC' : 'step', null, null, 0.18); } }
      send({ t: 'in', s: inp.s, mx: mx, my: my, run: inp.run, dt: inp.dt, a: Math.round(self.aim * 1000) / 1000, ad: Math.round(aimD), f: fire });
    }
    smooth.x *= Math.pow(0.0005, dt); smooth.y *= Math.pow(0.0005, dt);
    // camera
    var W = innerWidth, H = innerHeight, long = Math.max(W, H);
    cam.z = long / (G.touch ? 1250 : 1450); cam.dpr = DPR;
    var hz = heldItem(); if (me && me.veh === 'mini') cam.z *= 0.8; else if (hz && I[hz.id] && I[hz.id].scope) cam.z *= 0.74;
    var shx = (Math.random() - 0.5) * shake, shy = (Math.random() - 0.5) * shake; shake *= Math.pow(0.002, dt);
    var lt = { x: 0, y: 0 };
    var hb0 = heldItem(), ib0 = hb0 && I[hb0.id], building = hb0 && (hb0.id === 'plan' || hb0.id === 'hammer' || ib0.k === 'deploy' || ib0.k === 'door' || ib0.k === 'lock');
    if (!G.touch && !U.invOpen && !U.mapOpen && !wheel && !building) { lt.x = (mouse.x - W / 2) / cam.z * 0.2; lt.y = (mouse.y - H / 2) / cam.z * 0.2; var ll = Math.hypot(lt.x, lt.y), lm = me && me.veh ? 260 : 150; if (ll > lm) { lt.x *= lm / ll; lt.y *= lm / ll; } }
    else if (G.touch && stickR.id != null) { lt.x = stickR.x * 90; lt.y = stickR.y * 90; }
    if (me && me.veh === 'mini' && (keys.w || keys.a || keys.s || keys.d || stickL.id != null)) { lt.x += Math.cos(vehA) * 180; lt.y += Math.sin(vehA) * 180; }
    look.x += (lt.x - look.x) * Math.min(1, dt * 5); look.y += (lt.y - look.y) * Math.min(1, dt * 5);
    var px = self.x + smooth.x + look.x, py = self.y + smooth.y + look.y;
    cam.x0 = px - W / 2 / cam.z + shx; cam.y0 = py - H / 2 / cam.z + shy; cam.x1 = cam.x0 + W / cam.z; cam.y1 = cam.y0 + H / cam.z;
    // others
    var pnow = performance.now();
    ents.forEach(function (e) { lerpBuf(e, pnow); if (e.swing > 0) e.swing = Math.max(0, e.swing - dt * 3.5); if (e.flash > 0) e.flash -= dt; });
    npcs.forEach(function (n) { lerpBuf(n, pnow); if (n.flash > 0) n.flash -= dt; });
    if (selfEnt.swing > 0) selfEnt.swing = Math.max(0, selfEnt.swing - dt * 3.5);
    if (selfEnt.flash > 0) selfEnt.flash -= dt;
    kick *= Math.pow(0.001, dt);
    draw(dt, t);
    // HUD bits
    hud(now);
  }
  requestAnimationFrame(frame);

  var roofCache = { ver: -1, comps: [], cellComp: new Map() };
  function buildings() {
    if (roofCache.ver === blockVer) return roofCache;
    var seen = new Set(), comps = [], cellComp = new Map();
    blocks.forEach(function (b, k) {
      if (!b.f || seen.has(k) || b.mon) return;
      var q = [b], cells = [], walls = 0, uwalls = 0; seen.add(k);
      while (q.length) { var cur = q.pop(); cells.push(cur); if (cur.s && cur.s[0] !== 'stairs') walls++; if (cur.u) uwalls++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var nk = SF.cellKey(cur.x + d[0], cur.y + d[1]); if (seen.has(nk)) return; var nb = blocks.get(nk); if (nb && nb.f) { seen.add(nk); q.push(nb); } }); }
      var comp = { cells: cells, walls: walls, uwalls: uwalls, idx: comps.length }; comps.push(comp); cells.forEach(function (cb) { cellComp.set(SF.cellKey(cb.x, cb.y), comp); });
    });
    roofCache = { ver: blockVer, comps: comps, cellComp: cellComp };
    return roofCache;
  }
  function visible(x, y, pad) { return x > cam.x0 - pad && x < cam.x1 + pad && y > cam.y0 - pad && y < cam.y1 + pad; }
  function draw(dt, t) {
    var W = cv.width, H = cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true;
    c.setTransform(cam.z * DPR, 0, 0, cam.z * DPR, -cam.x0 * cam.z * DPR, -cam.y0 * cam.z * DPR);
    R.drawTerrain(c, map, cam, t);
    if (ship && visible(ship.x, ship.y, 420)) R.drawCargo(c, ship, t);
    R.drawParts(c, dt, 'ground');
    // collect visible static things
    var vb = [], vd = [], vn = [];
    var C = SF.CHUNK * T, cx0 = Math.floor(cam.x0 / C) - 1, cy0 = Math.floor(cam.y0 / C) - 1, cx1 = Math.floor(cam.x1 / C) + 1, cy1 = Math.floor(cam.y1 / C) + 1;
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var ch = chunks.get(cx * 64 + cy); if (!ch) continue;
      ch.b.forEach(function (k) { var b = blocks.get(k); if (b && visible(b.x * T + 32, b.y * T + 32, 80)) vb.push(b); });
      ch.d.forEach(function (id) { var d = deps.get(id); if (d && visible(d.x, d.y, 80)) vd.push(d); });
      ch.n.forEach(function (id) { var n = nodes.get(id); if (n && visible(n.x, n.y, 120)) vn.push(n); });
    }
    var myZ = self.z || 0;
    var hasF = function (x, y) { var b = blockAt(x, y); return !!(b && b.f); };
    var hasC = function (x, y) { var b = blockAt(x, y); return !!(b && b.c); };
    var wallN = function (x, y) { var b = blockAt(x, y); return !!(b && b.s && b.s[0] !== 'doorway' && b.s[0] !== 'stairs' && b.s[1] > 0); };
    var wallNU = function (x, y) { var b = blockAt(x, y); return !!(b && b.u && b.u[0] !== 'doorway' && b.u[1] > 0); };
    var bl = buildings(), myComp = bl.cellComp.get(SF.cellKey(Math.floor(self.x / T), Math.floor(self.y / T)));
    var compAt = function (x, y) { return bl.cellComp.get(SF.cellKey(Math.floor(x / T), Math.floor(y / T))); };
    // a ceiling is drawn (as the upper floor / roof) unless you're downstairs in that same building
    var ceilShown = function (b) { return !!b.c && !(myZ === 0 && bl.cellComp.get(SF.cellKey(b.x, b.y)) === myComp); };
    // hidden from view: downstairs under a shown ceiling or inside someone else's roofed building; upstairs inside someone else's walled upper floor
    var hidden = function (x, y, z) {
      var cb = blockAt(Math.floor(x / T), Math.floor(y / T)), cc = compAt(x, y);
      if (!z) { if (cb && ceilShown(cb)) return true; return !!(cc && cc !== myComp && cc.walls >= 3 && !(cb && cb.s)); }
      return !!(cc && !(myZ === 1 && cc === myComp) && cc.uwalls >= 3 && !(cb && cb.u));
    };
    // ----- ground floor -----
    vb.forEach(function (b) { if (b.f) popDraw(b, 'f', function () { R.drawFoundation(c, b, hasF); }); });
    vn.forEach(function (n) { if (n.k !== 'tree') { c.save(); if (n.hitT > 0) { n.hitT -= dt; c.translate(Math.sin(t * 60) * 2, 0); } R.drawNodeLow(c, n, t); c.restore(); } else R.drawNodeLow(c, n, t); });
    vd.forEach(function (d) { if (!d.z) R.drawDep(c, d, t); });
    vb.forEach(function (b) { if (b.s) popDraw(b, 's', function () { R.drawStructure(c, b, wallN, t); }); });
    drawPending(t, 0);
    vb.forEach(function (b) { if (b.d && b.s) R.drawDoor(c, b, t); });
    // single-storey roofs over the inside of other people's buildings (yours opens up when you walk in)
    var roofCells = [];
    bl.comps.forEach(function (comp) { if (comp === myComp || comp.walls < 3) return; comp.cells.forEach(function (cb) { if (!cb.s && !cb.c && visible(cb.x * T + 32, cb.y * T + 32, 70)) roofCells.push(cb); }); });
    if (roofCells.length) R.drawRoof(c, roofCells, t);
    var people = [], upPeople = [];
    ents.forEach(function (e) {
      if (e.id === myId || e.veh || e.x == null || !visible(e.x, e.y, 80) || hidden(e.x, e.y, e.z)) return;
      var inf = info.get(e.id); if (inf) { e.nick = inf.nick; e.look = inf.look; }
      var g0 = SF.ground(map, Math.floor(e.x / T), Math.floor(e.y / T)); e.wet = e.z ? 0 : g0 === 0 ? 2 : g0 === 1 ? 1 : 0;
      (e.z ? upPeople : people).push({ y: e.y, f: function () { R.drawAvatar(c, e, t); } });
    });
    npcs.forEach(function (n) { if (n.x != null && visible(n.x, n.y, 80) && !hidden(n.x, n.y, 0)) people.push({ y: n.y, f: function () { R.drawNpc(c, n, t); } }); });
    var me = G.me;
    if (me && !me.dead && !me.veh) {
      var inf2 = info.get(myId) || {};
      var mine = { id: myId, x: self.x + smooth.x - Math.cos(self.aim) * kick, y: self.y + smooth.y - Math.sin(self.aim) * kick, aim: self.aim, held: (heldItem() || {}).id, moving: selfEnt.moving, walk: selfEnt.walk, swing: selfEnt.swing, look: inf2.look, flash: selfEnt.flash };
      var g1 = SF.ground(map, Math.floor(mine.x / T), Math.floor(mine.y / T)); mine.wet = myZ ? 0 : g1 === 0 ? 2 : g1 === 1 ? 1 : 0;
      (myZ ? upPeople : people).push({ y: mine.y, f: function () { R.drawAvatar(c, mine, t); } });
    }
    var vehNow = function (v) { if (me && me.veh && v[6] === myId) { v = v.slice(); v[1] = self.x + smooth.x; v[2] = self.y + smooth.y; v[3] = vehA; v.mine = 1; } return v; };
    vehicles.forEach(function (v) { if ((v[0] === 'horse' || v[0] === 'bradley') && visible(v[1], v[2], 120)) { var hv = vehNow(v); people.push({ y: hv[2], f: function () { R.drawVehicle(c, hv, t, hv[0] === 'horse' && hv[6] ? (hv.mine ? info.get(myId) : info.get(hv[6])) || {} : null); } }); } if (v[0] === 'boat' && visible(v[1], v[2], 120)) { var vv = vehNow(v); people.push({ y: vv[2] - 30, f: function () { R.drawVehicle(c, vv, t, vv[6] ? (vv.mine ? info.get(myId) : info.get(vv[6])) : null); } }); } });
    people.sort(function (a, b) { return a.y - b.y; }).forEach(function (p) { p.f(); });
    projs.forEach(function (p) { if (!p[5] && visible(p[1], p[2], 40)) R.drawProj(c, p, t); });
    // ----- upper floor: ceilings, upstairs walls and things, people upstairs -----
    var shownC = vb.filter(function (b) { return ceilShown(b); });
    shownC.forEach(function (b) { popDraw(b, 'c', function () { R.drawFoundation(c, { x: b.x, y: b.y, f: b.c }, hasC, true); }); });
    vd.forEach(function (d) { if (d.z && !hidden(d.x, d.y, 1)) { var cb = blockAt(Math.floor(d.x / T), Math.floor(d.y / T)); if (cb && ceilShown(cb)) R.drawDep(c, d, t); } });
    shownC.forEach(function (b) { if (b.u) { var px = { x: b.x, y: b.y, s: b.u }; popDraw(b, 'u', function () { R.drawStructure(c, px, wallNU, t); }); if (b.ud) R.drawDoor(c, { x: b.x, y: b.y, d: b.ud, _horiz: px._horiz }, t); } });
    var upRoof = [];
    bl.comps.forEach(function (comp) { if ((myZ === 1 && comp === myComp) || comp.uwalls < 3) return; comp.cells.forEach(function (cb) { if (cb.c && !cb.u && ceilShown(cb) && visible(cb.x * T + 32, cb.y * T + 32, 70)) upRoof.push(cb); }); });
    if (upRoof.length) R.drawRoof(c, upRoof, t);
    upPeople.sort(function (a, b) { return a.y - b.y; }).forEach(function (p) { p.f(); });
    projs.forEach(function (p) { if (p[5] && visible(p[1], p[2], 40)) R.drawProj(c, p, t); });
    var roofed = function (x, y) { return hidden(x, y, 0); };
    // canopies above people (fade the one you're under)
    vn.forEach(function (n) { if (n.k === 'tree') R.drawNodeHigh(c, n, t, Math.hypot(n.x - self.x, n.y - 6 - self.y) < 70); });
    vehicles.forEach(function (v) { if (v[0] !== 'boat' && v[0] !== 'horse' && v[0] !== 'bradley' && v[0] !== 'cargo' && visible(v[1], v[2], 400)) { var vv = vehNow(v); R.drawVehicle(c, vv, t, vv[6] ? (vv.mine ? info.get(myId) : info.get(vv[6])) : null); } });
    R.drawParts(c, dt, 'air');
    drawGhost(t);
    ents.forEach(function (e) { if (e.id !== myId && e.x != null && visible(e.x, e.y, 60) && !roofed(e.x, e.y)) R.drawName(c, e, false, e.mate); });
    // lighting
    var f = (((Date.now() - t0) % dayLen) + dayLen) % dayLen / dayLen;
    var dark = 0, tint = null;
    if (f > SF.NIGHT_FROM) dark = Math.min(1, (f - SF.NIGHT_FROM) / 0.03); else if (f < 0.04) dark = 1 - f / 0.04;
    if (f > SF.NIGHT_FROM - 0.06 && f < SF.NIGHT_FROM + 0.02) tint = 'rgba(255,110,40,' + (0.12 * Math.sin(Math.min(1, (f - SF.NIGHT_FROM + 0.06) / 0.08) * Math.PI)) + ')';
    dark *= 0.88;
    if (dark > 0.01 || tint) {
      var lights = [];
      if (me && !me.dead) lights.push({ x: self.x, y: self.y - 10, r: 170, a: 0.55 });
      var addHeld = function (e) { if (e.held === 'torch') lights.push({ x: e.x, y: e.y - 20, r: 300, a: 1, warm: true }); };
      ents.forEach(addHeld); if (me && !me.dead && (heldItem() || {}).id === 'torch') lights.push({ x: self.x, y: self.y - 20, r: 300, a: 1, warm: true });
      vd.forEach(function (d) { if (d.on && d.t === 'lamp') lights.push({ x: d.x, y: d.y, r: 300, a: 1 }); });
      vd.forEach(function (d) { if (d.on && (d.t === 'campfire' || d.t === 'furnace')) lights.push({ x: d.x, y: d.y, r: d.t === 'campfire' ? 340 : 180, a: 1, warm: true }); });
      for (var i = lightsFx.length - 1; i >= 0; i--) { var L = lightsFx[i]; L.life -= dt; if (L.life <= 0) { lightsFx.splice(i, 1); continue; } lights.push(L); }
      R.parts.forEach(function (p) { if (p.kind === 'ex') lights.push({ x: p.x, y: p.y, r: p.size * 1.6 * (1 - p.life / p.max), a: 1, warm: true }); });
      R.lighting(c, W, H, cam, dark, lights, tint);
    } else lightsFx.length = 0;
    // floating numbers over the world
    c.setTransform(cam.z * DPR, 0, 0, cam.z * DPR, -cam.x0 * cam.z * DPR, -cam.y0 * cam.z * DPR); drawFloaters(); if (glab) { ghostLabelDraw(glab[0], glab[1], glab[2], glab[3]); glab = null; }
    drawCrosshair(t);
    // hurt vignette
    $('hurt').style.opacity = Math.min(0.9, hurtT * 1.6 + (me && me.hp < 25 && !me.dead ? 0.35 + Math.sin(t * 4) * 0.1 : 0)); hurtT = Math.max(0, hurtT - dt * 0.9);
  }
  var PCOST = { foundation: 50, wall: 50, doorway: 35, window: 35, low: 25, ceiling: 50, stairs: 50 };
  var PNAME = { foundation: 'Foundation', wall: 'Wall', doorway: 'Doorway', window: 'Window', low: 'Low Wall', ceiling: 'Ceiling', stairs: 'Stairs' };
  function haveN(id) { var me = G.me || {}, n = 0; [me.belt, me.main].forEach(function (inv) { (inv || []).forEach(function (s2) { if (s2 && s2.id === id) n += s2.q; }); }); return n; }
  function nearMon(tx, ty, pad) { return (mons || []).some(function (m) { return tx >= m.x - pad && tx < m.x + m.w + pad && ty >= m.y - pad && ty < m.y + m.h + pad; }); }
  // Can this piece go here? Mirrors the server's checks so the preview tells you why before you click.
  function buildCheck(piece, tx, ty) {
    var me = G.me || {}, zz = self.z || 0, b = blockAt(tx, ty), g = SF.ground(map, tx, ty), cxp = tx * T + T / 2, cyp = ty * T + T / 2;
    if (pendB.some(function (q) { return q.tx === tx && q.ty === ty && q.piece === piece; })) return { ok: false, why: '' };
    if (Math.hypot(cxp - self.x, cyp - self.y) > 4.5 * T) return { ok: false, why: 'Too far away' };
    if (g <= 1) return { ok: false, why: 'Can\'t build on water' };
    if (nearMon(tx, ty, 2)) return { ok: false, why: 'Too close to a monument' };
    if (piece === 'foundation') { if (zz) return { ok: false, why: 'Foundations go on the ground' }; if (b) return { ok: false, why: '' }; if (circles(cxp, cyp, 34).some(function (q) { return Math.abs(q.x - cxp) < T / 2 + q.r && Math.abs(q.y - cyp) < T / 2 + q.r; })) return { ok: false, why: 'Something is in the way' }; }
    else if (piece === 'ceiling') { if (!b || !b.f) return { ok: false, why: 'Needs a foundation under it' }; if (b.c) return { ok: false, why: '' }; if (b.s && b.s[0] === 'stairs') return { ok: false, why: 'Leave the stairs open' }; }
    else if (piece === 'stairs') { if (zz) return { ok: false, why: 'Build stairs downstairs' }; if (!b || !b.f) return { ok: false, why: 'Needs a foundation' }; if (b.s || b.c) return { ok: false, why: b.c ? 'Needs open space above' : '' }; }
    else if (zz) { if (!b || !b.c) return { ok: false, why: 'Needs a ceiling' }; if (b.u) return { ok: false, why: '' }; }
    else { if (!b || !b.f) return { ok: false, why: 'Needs a foundation' }; if (b.s) return { ok: false, why: '' }; }
    if (haveN('wood') < PCOST[piece]) return { ok: false, why: 'Need ' + PCOST[piece] + ' wood', cost: true };
    return { ok: true };
  }
  function hammerCheck(op, tx, ty) {
    var b = blockAt(tx, ty), zz = self.z || 0; if (!b) return null;
    var key = zz ? (b.u ? 'u' : b.c ? 'c' : null) : (b.s ? 's' : b.f ? 'f' : null); if (!key) return null;
    var part = b[key], ti = part[key === 's' || key === 'u' ? 1 : 0], hp = part[key === 's' || key === 'u' ? 2 : 1], tier = SF.TIERS[ti];
    var out = { b: b, key: key, tier: tier, ti: ti, hp: hp, max: SF.TIER[tier].hp, name: SF.TIER[tier].n + ' ' + (key === 's' || key === 'u' ? ({ low: 'Low Wall' }[part[0]] || PNAME[part[0]] || part[0]) : key === 'c' ? 'Ceiling' : 'Foundation') };
    if (Math.hypot((tx + 0.5) * T - self.x, (ty + 0.5) * T - self.y) > 3.5 * T) { out.why = 'Too far away'; return out; }
    if (G.me && G.me.priv === 2) { out.why = 'Needs building privilege'; return out; }
    var oi = SF.TIERS.indexOf(op);
    if (oi > 0) { if (ti >= oi) out.why = 'Already ' + SF.TIER[tier].n; else { var ck = Object.keys(SF.TIER[op].cost)[0], need = SF.TIER[op].cost[ck]; out.cost = need + ' ' + I[ck].n; if (haveN(ck) < need) out.why = 'Need ' + out.cost; } }
    return out;
  }
  function drawPending(t, z) {
    var nowp = performance.now();
    pendB = pendB.filter(function (q) { return nowp - q.t0 < 900; });
    pendB.forEach(function (q) {
      if ((q.z || 0) !== z) return;
      var p = Math.min(1, (nowp - q.t0) / 380), sc = 0.5 + 0.5 * easeBack(p), cx = (q.tx + 0.5) * T, cy = (q.ty + 0.5) * T;
      c.save(); c.translate(cx, cy); c.scale(sc, sc); c.translate(-cx, -cy); c.globalAlpha = 0.9;
      drawPiece(q.piece, q.tx, q.ty, 0, t); c.restore();
    });
  }
  function drawPiece(piece, tx, ty, ti, t) {
    var none = function () { return false; };
    if (piece === 'foundation' || piece === 'ceiling') R.drawFoundation(c, { x: tx, y: ty, f: [ti, 10] }, function (x, y) { var b = blockAt(x, y); return !!(b && (piece === 'ceiling' ? b.c : b.f)); }, piece === 'ceiling');
    else R.drawStructure(c, { x: tx, y: ty, s: [piece, ti, 10] }, none, t);
  }
  var gpos = null, lastCell = '', ghostWhyAt = 0;
  // ---------- piece icons (for the toolbar and the build wheel) ----------
  var picons = {};
  function pieceIcon(piece, ti) {
    var key = piece + ':' + (ti || 0); if (picons[key]) return picons[key];
    var cv2 = document.createElement('canvas'); cv2.width = cv2.height = 96; var c2 = cv2.getContext('2d');
    c2.translate(10, 10); c2.scale(1.18, 1.18);
    var none = function () { return false; };
    try {
      if (piece === 'foundation' || piece === 'ceiling') R.drawFoundation(c2, { x: 0, y: 0, f: [ti || 1, 10] }, none, piece === 'ceiling');
      else R.drawStructure(c2, { x: 0, y: 0, s: [piece, ti || 1, 10] }, none, 0);
    } catch (e) {}
    return (picons[key] = cv2.toDataURL());
  }
  G.pieceIcon = pieceIcon;
  var wheel = null;
  function wheelItems() {
    var h = heldItem(); if (!h) return null;
    if (h.id === 'plan') return ['foundation', 'wall', 'doorway', 'window', 'low', 'ceiling', 'stairs'].map(function (id) { return { id: id, label: PNAME[id], sub: PCOST[id] + ' wood', icon: pieceIcon(id, 1) }; });
    if (h.id === 'hammer') return [['wood', 1], ['stone', 2], ['metal', 3], ['armored', 4]].map(function (x) { var ck = Object.keys(SF.TIER[x[0]].cost)[0]; return { id: x[0], label: SF.TIER[x[0]].n, sub: SF.TIER[x[0]].cost[ck] + ' ' + I[ck].n, icon: pieceIcon('wall', x[1]) }; }).concat([{ id: 'repair', label: 'Repair', sub: '', icon: R.icon('hammer') }, { id: 'demolish', label: 'Demolish', sub: '', icon: '' }]);
    return null;
  }
  function wheelOpen(x, y) {
    var items = wheelItems(); if (!items) return false;
    var el = $('wheel'); el.innerHTML = ''; el.style.left = x + 'px'; el.style.top = y + 'px'; el.classList.remove('hidden');
    var h = heldItem(), cur = h.id === 'plan' ? U.piece : U.htier, n = items.length, R0 = 118;
    items.forEach(function (it2, i) {
      var a = -Math.PI / 2 + i / n * Math.PI * 2, d = document.createElement('div'); d.className = 'wslice' + (it2.id === cur ? ' cur' : '');
      d.style.left = Math.cos(a) * R0 + 'px'; d.style.top = Math.sin(a) * R0 + 'px';
      d.innerHTML = (it2.icon ? '<img src="' + it2.icon + '" alt="">' : '<b class="x">✕</b>') + '<span>' + it2.label + '</span>' + (it2.sub ? '<small>' + it2.sub + '</small>' : '');
      el.appendChild(d);
    });
    var hub = document.createElement('div'); hub.className = 'whub'; hub.textContent = h.id === 'plan' ? 'Build' : 'Hammer'; el.appendChild(hub);
    wheel = { x: x, y: y, items: items, sel: -1, mode: h.id }; play('tin', null, null, 0.2, 1.6); return true;
  }
  function wheelMove() {
    if (!wheel) return; var dx = mouse.x - wheel.x, dy = mouse.y - wheel.y, n = wheel.items.length, sel = -1;
    if (Math.hypot(dx, dy) > 34) { var a = Math.atan2(dy, dx) + Math.PI / 2; sel = Math.round(((a / (Math.PI * 2)) * n + n) % n) % n; }
    if (sel !== wheel.sel) { wheel.sel = sel; [].forEach.call($('wheel').querySelectorAll('.wslice'), function (d, i) { d.classList.toggle('on', i === sel); }); if (sel >= 0) play('tin', null, null, 0.12, 2.2); }
    var hub = $('wheel').querySelector('.whub'); if (hub) hub.textContent = sel >= 0 ? wheel.items[sel].label : (wheel.mode === 'plan' ? 'Build' : 'Hammer');
  }
  function wheelClose(apply) {
    if (!wheel) return; if (apply && wheel.sel >= 0) { var id = wheel.items[wheel.sel].id; if (wheel.mode === 'plan') U.piece = id; else U.htier = id; U.renderToolbar(); play('plank', null, null, 0.25, 1.6); }
    wheel = null; $('wheel').classList.add('hidden');
  }
  // ---------- floating numbers, hitmarkers, crosshair ----------
  var floaters = [], hitAt = 0, hitKill = false;
  function floatText(x, y, text, col, icon, big) { floaters.push({ x: x + (Math.random() - 0.5) * 16, y: y, text: text, col: col, icon: icon, t0: performance.now(), big: big }); if (floaters.length > 40) floaters.shift(); }
  var ficons = {};
  function drawFloaters() {
    var nowp = performance.now();
    for (var i = floaters.length - 1; i >= 0; i--) {
      var f = floaters[i], k = (nowp - f.t0) / 1100; if (k >= 1) { floaters.splice(i, 1); continue; }
      var y = f.y - 46 * (1 - Math.pow(1 - k, 3)), sc = k < 0.12 ? 0.6 + k / 0.12 * 0.5 : 1.1 - Math.min(0.1, (k - 0.12));
      c.save(); c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; c.translate(f.x, y); c.scale(sc, sc);
      c.font = (f.big ? '800 22px' : '700 16px') + ' Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      var w = c.measureText(f.text).width;
      if (f.icon) { var im = ficons[f.icon]; if (!im) { im = ficons[f.icon] = new Image(); im.src = R.icon(f.icon); } if (im.complete) c.drawImage(im, -w / 2 - 24, -11, 22, 22); }
      c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(f.text, f.icon ? 6 : 0, 0); c.fillStyle = f.col || '#fff'; c.fillText(f.text, f.icon ? 6 : 0, 0);
      c.restore();
    }
  }
  function drawCrosshair(t) {
    if (G.touch) return;
    var uiOpen = U.invOpen || U.mapOpen || !G.me || G.me.dead;
    cv.style.cursor = uiOpen ? 'default' : 'none'; if (uiOpen) return;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    var x = mouse.x, y = mouse.y, h = heldItem(), it = h ? I[h.id] : null, nowp = performance.now();
    c.lineCap = 'round';
    var line = function (x1, y1, x2, y2, col, w) { c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = w + 2.5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
    if (it && (it.k === 'gun' || it.k === 'bow')) {
      var gap = 5 + (it.spread || 0.02) * 420 * (selfEnt.moving ? 1.6 : 1) + kick * 1.5, len = 8;
      line(x - gap - len, y, x - gap, y, '#fff', 2); line(x + gap, y, x + gap + len, y, '#fff', 2); line(x, y - gap - len, x, y - gap, '#fff', 2); line(x, y + gap, x, y + gap + len, '#fff', 2);
      if (rlUntil && rlUntil > Date.now()) { var pr = 1 - (rlUntil - Date.now()) / Math.max(1, rlTotal); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 22, 0, 7); c.stroke(); c.strokeStyle = '#ffd27f'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2); c.stroke(); }
    } else if (it && (h.id === 'plan' || h.id === 'hammer' || it.k === 'deploy' || it.k === 'door' || it.k === 'lock')) {
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke(); c.strokeStyle = '#dff4ff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 5, 0, 7); c.stroke();
    } else {
      c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 2.6, 0, 7); c.fill();
      var sw = selfEnt.swing; if (sw > 0) { c.strokeStyle = 'rgba(255,255,255,' + sw * 0.7 + ')'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 10 + (1 - sw) * 8, 0, 7); c.stroke(); }
    }
    var hk = (nowp - hitAt) / 220;
    if (hk < 1) { var o = 7 + hk * 5, col = hitKill ? '#ff4b3a' : '#fff'; c.globalAlpha = 1 - hk * hk; line(x - o - 7, y - o - 7, x - o, y - o, col, 2.5); line(x + o, y - o, x + o + 7, y - o - 7, col, 2.5); line(x - o - 7, y + o + 7, x - o, y + o, col, 2.5); line(x + o, y + o, x + o + 7, y + o + 7, col, 2.5); c.globalAlpha = 1; }
  }
  // building / placing preview
  function drawGhost(t) {
    var h = heldItem(), me = G.me; if (!h || !me || me.dead || U.invOpen) return;
    var it = I[h.id], p = targetPoint(), tx = Math.floor(p.x / T), ty = Math.floor(p.y / T), cxp = tx * T + T / 2, cyp = ty * T + T / 2;
    var inReach = Math.hypot(cxp - self.x, cyp - self.y) <= 4.5 * T;
    c.save();
    if (h.id === 'plan') {
      var chk = buildCheck(U.piece, tx, ty), ok = chk.ok, gx = tx * T, gy = ty * T;
      if (!gpos || Math.hypot(gpos.x - gx, gpos.y - gy) > 6 * T) gpos = { x: gx, y: gy };
      gpos.x += (gx - gpos.x) * 0.45; gpos.y += (gy - gpos.y) * 0.45;
      var pulse = 0.5 + 0.5 * Math.sin(t * 6);
      c.translate(gpos.x - gx, gpos.y - gy);
      c.globalAlpha = ok ? 0.62 : 0.38; drawPiece(U.piece, tx, ty, 0, t); c.globalAlpha = 1;
      c.fillStyle = ok ? 'rgba(90,200,255,' + (0.12 + pulse * 0.1) + ')' : 'rgba(255,80,60,.22)'; c.fillRect(gx, gy, T, T);
      c.strokeStyle = ok ? '#6fd2ff' : '#ff5a4f'; c.lineWidth = 2.5; c.setLineDash([10, 6]); c.lineDashOffset = -t * 40; c.strokeRect(gx + 1.5, gy + 1.5, T - 3, T - 3); c.setLineDash([]);
      // corner brackets
      c.lineWidth = 4; var L = 12; [[0, 0, 1, 1], [T, 0, -1, 1], [0, T, 1, -1], [T, T, -1, -1]].forEach(function (k) { c.beginPath(); c.moveTo(gx + k[0], gy + k[1] + k[3] * L); c.lineTo(gx + k[0], gy + k[1]); c.lineTo(gx + k[0] + k[2] * L, gy + k[1]); c.stroke(); });
      var lab = ok ? PNAME[U.piece] + ' · ' + PCOST[U.piece] + ' wood' : chk.why;
      if (lab) ghostLabel(gx + T / 2, gy + T + 8, lab, ok);
    } else if (h.id === 'hammer') {
      var hc = hammerCheck(U.htier, tx, ty);
      if (hc) {
        var hx = tx * T, hy = ty * T, okh = !hc.why;
        c.strokeStyle = okh ? '#ffd27f' : '#ff8a6a'; c.lineWidth = 3; c.setLineDash([8, 6]); c.lineDashOffset = -t * 30; c.strokeRect(hx + 2, hy + 2, T - 4, T - 4); c.setLineDash([]);
        if (SF.TIERS.indexOf(U.htier) > hc.ti && okh) { c.globalAlpha = 0.35 + 0.15 * Math.sin(t * 6); c.fillStyle = TIERCOL[SF.TIERS.indexOf(U.htier)]; c.fillRect(hx + 4, hy + 4, T - 8, T - 8); c.globalAlpha = 1; }
        // health bar
        c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(hx + 6, hy - 9, T - 12, 6); c.fillStyle = hc.hp / hc.max > 0.5 ? '#7bd36a' : hc.hp / hc.max > 0.25 ? '#ffd27f' : '#ff5a4f'; c.fillRect(hx + 6, hy - 9, (T - 12) * Math.max(0, Math.min(1, hc.hp / hc.max)), 6);
        var op = U.htier, verb = op === 'repair' ? 'Repair' : op === 'demolish' ? 'Demolish' : 'Upgrade to ' + SF.TIER[op].n + (hc.cost ? ' · ' + hc.cost : '');
        ghostLabel(hx + T / 2, hy + T + 8, hc.why || (hc.name + ' ' + Math.ceil(hc.hp) + '/' + hc.max + ' — ' + verb), !hc.why);
      }
    } else if (it.k === 'deploy') {
      var D = SF.DEPLOY[it.dep], okd = Math.hypot(p.x - self.x, p.y - self.y) <= 3.5 * T && !solid(tx, ty) && SF.ground(map, tx, ty) > 1 && !circles(p.x, p.y, D.r).some(function (q) { return Math.hypot(q.x - p.x, q.y - p.y) < q.r + D.r; });
      if (it.dep === 'tc') { okd = okd && !!(blockAt(tx, ty) || {}).f; c.strokeStyle = 'rgba(255,210,127,.5)'; c.setLineDash([10, 8]); c.lineWidth = 2; var rr = SF.PRIV * T; c.strokeRect(p.x - rr, p.y - rr, rr * 2, rr * 2); c.setLineDash([]); }
      c.globalAlpha = 0.6; R.drawDep(c, { t: it.dep, x: p.x, y: p.y, id: 1 }, t);
      c.globalAlpha = 1; c.strokeStyle = okd ? '#6fd2ff' : '#ff5a4f'; c.lineWidth = 2.5; c.beginPath(); c.arc(p.x, p.y, D.r + 6, 0, 7); c.stroke();
    } else if (it.k === 'door' || it.k === 'lock') {
      var db = blockAt(tx, ty), okk = db && db.s && db.s[0] === 'doorway' && (it.k === 'door' ? !db.d : db.d && !db.d[3]);
      c.strokeStyle = okk ? '#6fd2ff' : '#ff5a4f'; c.lineWidth = 3; c.strokeRect(tx * T + 3, ty * T + 3, T - 6, T - 6);
    } else if (it.k === 'throw') {
      var d = Math.min(it.boom === 'c4' ? 260 : 360, aimD), lx = self.x + Math.cos(self.aim) * d, ly = self.y + Math.sin(self.aim) * d;
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.setLineDash([6, 8]); c.lineWidth = 2; c.beginPath(); c.moveTo(self.x, self.y - 20); c.quadraticCurveTo((self.x + lx) / 2, (self.y + ly) / 2 - 60, lx, ly); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(lx, ly, 10, 0, 7); c.stroke();
    }
    c.restore();
  }
  function hud(now) {
    var me = G.me; if (!me) return;
    // prompt
    var tgt = me.dead ? null : useTarget(), lab = useLabel(tgt), pr = $('prompt');
    if (lab && !U.invOpen) { pr.innerHTML = (G.touch ? '' : '<kbd>E</kbd>') + lab; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
    if (G.touch) { var tu = $('tUse'); if (tu) { tu.textContent = lab ? lab.replace(/^Open /, '').replace(/ \(locked\)/, '').slice(0, 14) : 'E'; tu.classList.toggle('ready', !!lab); } }
    // reload bar
    var rl = $('reload');
    if (rlUntil && rlUntil > Date.now()) { rl.classList.remove('hidden'); rl.querySelector('i').style.width = (100 - (rlUntil - Date.now()) / Math.max(1, rlTotal) * 100) + '%'; } else rl.classList.add('hidden');
    // clock
    var f = (((Date.now() - t0) % dayLen) + dayLen) % dayLen / dayLen, hrs = (f * 24 + 6) % 24;
    $('clock').textContent = (f > SF.NIGHT_FROM || f < 0.04 ? '🌙 ' : '☀ ') + String(Math.floor(hrs)).padStart(2, '0') + ':' + String(Math.floor((hrs % 1) * 60 / 10) * 10).padStart(2, '0');
    if (now - mmAt > 250) {
      mmAt = now;
      var bl = []; blocks.forEach(function (b) { if (b.f || b.s) bl.push(b); });
      var mates = []; if (me.tm) me.tm.forEach(function (q) { if (q.id !== myId && !q.dead) mates.push({ x: q.x, y: q.y, nick: q.nick, on: q.on }); }); else ents.forEach(function (e) { if (e.mate) mates.push(e); });
      var extras = { blocks: bl, mates: mates, bags: [], raid: raidMark && raidMark.until > Date.now() ? raidMark : null, drop: evMarks.drop, heli: evMarks.heli, cargo: evMarks.cargo, wreck: evMarks.wreck && evMarks.wreck[2] > Date.now() ? evMarks.wreck : null };
      var wt = $('wipeTag'); if (wt && G.nextWipe) { var ms = G.nextWipe - Date.now(); if (ms > 0) { var dd = Math.floor(ms / 86400000), hh = Math.floor(ms / 3600000) % 24, mm = Math.floor(ms / 60000) % 60, ss2 = Math.floor(ms / 1000) % 60; wt.textContent = 'Wipe in ' + (dd ? dd + 'd ' + hh + 'h' : hh ? hh + 'h ' + mm + 'm' : mm + 'm ' + String(ss2).padStart(2, '0') + 's'); wt.classList.toggle('soon', ms < 3600000); } }
      deps.forEach(function (d) { if (d.t === 'bag' && d.o === undefined) return; });
      U.drawMap($('mm'), { x: self.x, y: self.y, aim: self.aim }, { x: self.x, y: self.y }, 46, extras);
      if (U.mapOpen) U.drawMap($('bm'), { x: self.x, y: self.y, aim: self.aim }, null, 0, extras);
      U.tickCraftTimers(); if (me.dead) U.renderDeath();
    }
  }

  // ---------- start ----------
  R.load(function () {
    try { if (window.SC && SC.art && SC.art.loadCustom) SC.art.loadCustom(true); } catch (e) {}
    U.init(G);
    if (G.touch) setupTouch();
    $('playBtn').onclick = function () { audioInit(); if (!connected) connect(); };
    $('playBtn').textContent = 'TRY AGAIN';
    connect(); // straight onto the island, no title screen
    addEventListener('pointerdown', audioInit, { once: true });
  });
  $('playBtn').textContent = 'Loading…';
})();
