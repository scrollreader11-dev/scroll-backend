/* Scroll Climb - a 2D "Only Up"-style vertical platformer starring your gim. ScrollHub Original.
   Runs embedded (?mp=1) inside the Bedwars-engine lobby via climbmp.js: the engine supplies the room,
   matchmaking, bots, rewards and end screen; this file owns the actual climbing — gravity, jumps,
   platform collision and the camera. Tower geometry comes from the shared dist/arcade/bedwars/climbcore.js,
   so the server and every client build the exact same tower from one small seed. */
(function () {
  'use strict';
  var CC = window.ClimbCore;
  var SC = window.SC = window.SC || {}, A = SC.art;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), g = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1, TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function show(id) { ['title', 'results'].forEach(function (k) { $(k).classList.toggle('on', k === id); }); }

  function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
  window.addEventListener('resize', resize); resize();

  var MPS = /[?&]mp=1/.test(location.search) && window.parent !== window;
  var NAMES = ['Pip', 'Mochi', 'Zed', 'Nova', 'Biscuit', 'Turbo', 'Echo', 'Jinx', 'Kiwi', 'Bolt'];
  var S = { mode: 'boot', tower: null, climbers: [], me: null, you: 0, goAt: 0, endAt: 0, t0: Date.now(), results: null, watch: false };
  var cam = { x: 0, y: 0 };
  var keys = {}, touch = { l: false, r: false, jump: false };
  var offset = 0; // serverNow - localNow
  function now() { return Date.now(); }
  function snow() { return now() + offset; }

  // ---------------------------------------------------------------- multiplayer bridge
  var mpLeaveAt = 0;
  function mpSend(msg) { try { window.parent.postMessage({ sr: 'send', msg: msg }, location.origin); } catch (e) {} }
  function mpLeave() { var n = now(); if (n - mpLeaveAt < 1200) { try { window.parent.postMessage({ sr: 'leave' }, location.origin); } catch (e) {} } mpLeaveAt = n; }
  if (MPS) {
    window.addEventListener('message', function (e) {
      if (e.source !== window.parent || e.origin !== location.origin) return;
      var d = e.data || {};
      if (d.sr === 'init') startMatch(d.init);
      else if (d.sr === 'snap') onSnap(d);
      else if (d.sr === 'msg') onMsg(d.m);
    });
    window.parent.postMessage({ sr: 'ready' }, location.origin);
  }
  $('bBack').onclick = $('bResBack').onclick = function () { mpLeave(); };

  // ---------------------------------------------------------------- sprite lookup for other climbers
  function spriteFor(look) {
    var c = document.createElement('canvas'); c.width = 160; c.height = 176; var x = c.getContext('2d'); x.scale(2, 2);
    try { A.drawGim(x, 40, 70, look, { still: true, dir: 3, shadow: false, scale: 1, noSeason: true, t: 0 }); } catch (e) {}
    return c;
  }

  // ---------------------------------------------------------------- climber factory
  function mkClimber(c, startPlat) {
    return {
      id: c.id, bot: !!c.bot, nick: c.nick || 'Climber', look: c.look || { skin: 'gim', body: '#3fa9ff' },
      x: startPlat.x + (Math.random() - 0.5) * 120, y: 0, vx: 0, vy: 0, onGround: true, jumps: 0,
      cpRow: 0, cpX: startPlat.x, cpY: 0, place: 0, fin: false, dir: 2, walk: 0,
      dispX: startPlat.x, dispY: 0, buf: [], falls: 0, fallFx: 0, cpFx: 0, lastAt: 0, sentCp: 0,
    };
  }

  function startMatch(init) {
    S.you = init.you; S.goAt = init.goAt; S.endAt = init.endAt; offset = init.serverNow - init.localNow;
    S.tower = CC.build(init.seed);
    var start0 = S.tower.rows[0].plats[0];
    S.climbers = (init.climbers || []).map(function (c) { return mkClimber(c, start0); });
    S.me = S.climbers.filter(function (c) { return c.id === S.you; })[0] || null;
    S.watch = !S.me;
    if (S.me) { S.me.look.trail = S.me.look.trail || ''; }
    S.climbers.forEach(function (c) { c.sprite = spriteFor(c.look); });
    S.mode = 'count'; S.results = null;
    cam.x = start0.x; cam.y = 0;
    show(null); $('hud').classList.add('on'); $('loading').classList.add('done');
    if (TOUCH) $('touch').classList.add('on');
    $('pauseBtn').classList.add('on');
    requestAnimationFrame(frame);
  }

  function onMsg(m) {
    if (m.t === 'clf') { if (m.place === 1) toast('You reached the top first!', 'cp', 2600); else toast('You reached the top — #' + m.place, 'cp', 2600); if (S.me) S.me.fin = true; }
    else if (m.t === 'clfix' && S.me) {
      S.me.x = m.x; S.me.y = m.y; S.me.vx = 0; S.me.vy = 0; S.me.onGround = true; S.me.jumps = 0;
      S.me.cpX = m.x; S.me.cpY = m.y;
      if (m.fell) { S.me.falls++; toast('You fell — back to your checkpoint', 'fall', 1600); }
    }
  }

  var remoteBuf = {}; // id -> [[ts,x,y,flags,cpRow,place], ...]
  function onSnap(d) {
    (d.cl || []).forEach(function (row) {
      var id = row[0], c = S.climbers.filter(function (x) { return x.id === id; })[0]; if (!c) return;
      if (c === S.me) { c.cpRow = Math.max(c.cpRow, row[4]); c.place = row[5]; return; } // trust our own prediction
      var buf = remoteBuf[id] || (remoteBuf[id] = []); buf.push([now(), row[1], row[2], row[3], row[4], row[5]]); if (buf.length > 20) buf.shift();
      c.onGround = !!(row[3] & 1); c.place = row[5];
      if (row[4] > c.cpRow) { c.cpRow = row[4]; c.cpFx = 1; }
    });
    (d.cle || []).forEach(function (ev) {
      if (ev[0] === 'fall') { var c2 = S.climbers.filter(function (x) { return x.id === ev[1]; })[0]; if (c2 && c2 !== S.me) c2.fallFx = 1; }
    });
  }

  // ---------------------------------------------------------------- toast
  var toastT = 0;
  function toast(msg, cls, ms) {
    var el = $('toast'); el.textContent = msg; el.className = cls || ''; el.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, ms || 1800);
  }

  // ---------------------------------------------------------------- input
  window.addEventListener('keydown', function (e) {
    if (e.repeat) return;
    var k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.l = true;
    else if (k === 'arrowright' || k === 'd') keys.r = true;
    else if (k === ' ' || k === 'arrowup' || k === 'w') { keys.jump = true; doJump(); }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.l = false;
    else if (k === 'arrowright' || k === 'd') keys.r = false;
    else if (k === ' ' || k === 'arrowup' || k === 'w') keys.jump = false;
  });
  function hold(id, onDown, onUp) {
    var el = $(id); if (!el) return;
    var on = function (e) { e.preventDefault(); el.classList.add('on'); onDown(); };
    var off = function (e) { if (e) e.preventDefault(); el.classList.remove('on'); onUp(); };
    el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off); el.addEventListener('touchcancel', off);
    el.addEventListener('mousedown', on); window.addEventListener('mouseup', off);
  }
  hold('tLeft', function () { touch.l = true; }, function () { touch.l = false; });
  hold('tRight', function () { touch.r = true; }, function () { touch.r = false; });
  hold('tJump', function () { touch.jump = true; doJump(); }, function () { touch.jump = false; });
  $('pauseBtn').onclick = function () { mpLeave(); };
  function doJump() {
    var me = S.me; if (!me || me.fin || S.mode !== 'play') return;
    if (me.jumps < 2) { me.vy = -(me.jumps === 0 ? CC.JUMP_V : CC.DJUMP_V); me.jumps++; me.onGround = false; }
  }

  // ---------------------------------------------------------------- physics (local player prediction)
  function platsNear(row) {
    var T = S.tower, lo = clamp(row - 1, 0, T.ROWS - 1), hi = clamp(row + 2, 0, T.ROWS - 1), out = [];
    for (var i = lo; i <= hi; i++) { var r = T.rows[i]; for (var k = 0; k < r.plats.length; k++) out.push(r.plats[k]); }
    return out;
  }
  function stepMe(dt, tSec) {
    var me = S.me; if (!me) return;
    var T = S.tower;
    if (me.fin || S.mode !== 'play') { me.vx *= 0.9; return; }
    var move = (keys.r || touch.r ? 1 : 0) - (keys.l || touch.l ? 1 : 0);
    var targetVx = move * CC.MOVE_SPEED;
    var ctl = me.onGround ? 1 : CC.AIR_CTL;
    me.vx = lerp(me.vx, targetVx, clamp(dt * 10 * ctl, 0, 1));
    if (move) me.dir = move < 0 ? 1 : 2;
    me.vy = Math.min(CC.MAX_FALL, me.vy + CC.GRAV * dt);
    var nx = me.x + me.vx * dt, ny = me.y + me.vy * dt;
    var hw = CC.PLAYER_W / 2, hh = CC.PLAYER_H / 2;
    nx = clamp(nx, -CC.HALF - 40, CC.HALF + 40);
    // one-way platform collision: only land when falling onto a platform's top surface
    var landed = null;
    if (me.vy >= 0) {
      var row0 = CC.rowIndexAt(T, me.y);
      platsNear(row0).forEach(function (p0) {
        var p = CC.platAt(p0, tSec);
        var topY = p.y - p.h / 2;
        var wasAbove = me.y + hh <= topY + 2, willBeBelow = ny + hh >= topY;
        if (wasAbove && willBeBelow && CC.onPlat(p, nx, hw - 4)) { if (!landed || topY < landed.topY) landed = { topY: topY, p: p0 }; }
      });
    }
    if (landed) { ny = landed.topY - hh; me.vy = 0; me.onGround = true; me.jumps = 0; var pl = landed.p;
      if (pl.t === 'cp') {
        var row = CC.rowIndexAt(T, pl.y);
        if (row > me.cpRow) { me.cpRow = row; me.cpX = nx; me.cpY = pl.y - hh; me.cpFx = 1; }
      } else if (pl.t === 'crumble' && !pl._gone) {
        if (!pl._t) { pl._t = tSec; setTimeout(function () { pl._gone = true; }, 460); }
      }
    } else me.onGround = false;
    me.x = nx; me.y = ny; me.height = Math.max(me.height || 0, CC.heightOf(me.y));
    // fallen too far below our own checkpoint: snap back locally (server will confirm with clfix)
    if (me.y > me.cpY + CC.FALL_MARGIN) {
      me.falls++; me.x = me.cpX; me.y = me.cpY; me.vx = 0; me.vy = 0; me.onGround = true; me.jumps = 0;
      toast('You fell — back to your checkpoint', 'fall', 1600);
    }
    if (me.y <= T.topY && !me.fin) { me.fin = true; toast('You reached the top! Waiting on the others…', 'cp', 3000); }
    // tell the server
    if (now() - me.lastAt > 45) {
      me.lastAt = now();
      var cpFlag = me.cpRow > me.sentCp ? 1 : 0; if (cpFlag) me.sentCp = me.cpRow;
      mpSend({ t: 'cl', x: Math.round(me.x), y: Math.round(me.y), vx: Math.round(me.vx), vy: Math.round(me.vy), g: me.onGround ? 1 : 0, cp: cpFlag });
    }
  }

  // bots and remote humans: pure visual interpolation toward last reported point, plus a light
  // local "gravity settle" so they don't look like they're floating between platform snapshots
  function stepOther(c, dt, tSec) {
    var buf = remoteBuf[c.id];
    var tx = c.x, ty = c.y;
    if (buf && buf.length) {
      var last = buf[buf.length - 1]; tx = last[1]; ty = last[2];
      if (buf.length > 1) { var dx = tx - buf[buf.length - 2][1]; c.dir = dx < -0.5 ? 1 : dx > 0.5 ? 2 : c.dir; }
    }
    c.x = lerp(c.x, tx, clamp(dt * 12, 0, 1)); c.y = lerp(c.y, ty, clamp(dt * 12, 0, 1));
    c.walk += Math.abs(c.x - c.dispX) * 0.09;
    c.dispX = c.x; c.dispY = c.y;
  }

  // ---------------------------------------------------------------- render
  var stars = null;
  function buildStars() { stars = []; for (var i = 0; i < 140; i++) stars.push({ x: Math.random(), y: Math.random(), s: Math.random() < 0.8 ? 1 : 2, a: 0.4 + Math.random() * 0.6 }); }
  buildStars();
  function drawSky() {
    var grd = g.createLinearGradient(0, 0, 0, H * DPR);
    grd.addColorStop(0, '#0a1128'); grd.addColorStop(0.55, '#15234a'); grd.addColorStop(1, '#2a5a8c');
    g.fillStyle = grd; g.fillRect(0, 0, W * DPR, H * DPR);
    g.save(); g.globalAlpha = 0.8;
    stars.forEach(function (s) { g.fillStyle = 'rgba(255,255,255,' + s.a + ')'; g.fillRect(s.x * W * DPR, s.y * H * DPR * 0.7, s.s * DPR, s.s * DPR); });
    g.restore();
  }
  function roundRect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawPlat(p, tSec, glow) {
    var sx = (p.x - cam.x) * DPR + W * DPR / 2, sy = (p.y - cam.y) * DPR + H * DPR / 2;
    var w = p.w * DPR, h = (p.h || 20) * DPR;
    if (sx + w / 2 < 0 || sx - w / 2 > W * DPR || sy + h < 0 || sy - h > H * DPR) return;
    var col = p.t === 'cp' ? '#ffd166' : p.t === 'move' ? '#60a5fa' : p.t === 'crumble' ? (p._gone ? null : '#f97316') : '#3fae55';
    if (p._gone) return;
    if (!col) return;
    g.save();
    if (glow) { g.shadowColor = col; g.shadowBlur = 18 * DPR; }
    roundRect(sx - w / 2, sy - h / 2, w, h + 10 * DPR, 6 * DPR); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
    roundRect(sx - w / 2, sy - h / 2, w, h, 6 * DPR); g.fillStyle = col; g.fill();
    g.globalAlpha = 0.5; roundRect(sx - w / 2, sy - h / 2, w, h * 0.4, 6 * DPR); g.fillStyle = '#fff'; g.fill(); g.globalAlpha = 1;
    g.restore();
    if (p.t === 'cp') {
      g.save(); g.fillStyle = '#eaf6ff'; g.font = '700 ' + (12 * DPR) + 'px system-ui'; g.textAlign = 'center';
      g.fillText('CHECKPOINT', sx, sy - h / 2 - 8 * DPR); g.restore();
    }
  }
  function drawClimber(c, tSec) {
    var sx = (c.x - cam.x) * DPR + W * DPR / 2, sy = (c.y - cam.y) * DPR + H * DPR / 2;
    if (sx < -80 * DPR || sx > W * DPR + 80 || sy < -140 * DPR || sy > H * DPR + 140) return;
    g.save(); g.translate(sx, sy); g.scale(DPR, DPR);
    var moving = Math.abs(c.vx || 0) > 8 || !c.onGround;
    try { A.drawGim(g, 0, CC.PLAYER_H / 2 + 4, c.look, { dir: c.dir, moving: moving, walk: c.walk || 0, t: tSec, scale: 1 }); } catch (e) {}
    if (c.id === S.you) { g.fillStyle = '#fff'; g.font = '700 13px system-ui'; g.textAlign = 'center'; g.fillText('You', 0, -CC.PLAYER_H - 20); }
    else { g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 12px system-ui'; g.textAlign = 'center'; g.fillText(c.nick, 0, -CC.PLAYER_H - 16); }
    g.restore();
  }
  function render(tSec) {
    drawSky();
    var T = S.tower; if (!T) return;
    var row = CC.rowIndexAt(T, cam.y), lo = clamp(row - 9, 0, T.ROWS - 1), hi = clamp(row + 9, 0, T.ROWS - 1);
    for (var i = lo; i <= hi; i++) { var r = T.rows[i]; for (var k = 0; k < r.plats.length; k++) drawPlat(r.plats[k], tSec, r.cp); }
    S.climbers.slice().sort(function (a, b) { return a.y - b.y; }).forEach(function (c) { drawClimber(c, tSec); });
  }

  // ---------------------------------------------------------------- HUD
  function fmtTime(ms) { ms = Math.max(0, ms); var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  var hudAt = 0;
  function hudTick() {
    var n2 = now(); if (n2 - hudAt < 160) return; hudAt = n2;
    var T = S.tower; if (!T) return;
    $('hTimer').textContent = S.mode === 'count' ? 'Get ready…' : fmtTime(S.endAt - snow());
    var me = S.me, frac = me ? clamp(CC.heightOf(me.y) / -T.topY, 0, 1) : 0;
    $('hProgBar').style.width = Math.round(frac * 100) + '%';
    var ranked = S.climbers.slice().sort(function (a, b) { return CC.heightOf(b.y) - CC.heightOf(a.y); });
    $('hLb').innerHTML = ranked.slice(0, 6).map(function (c, i) { return '<div class="row' + (c.id === S.you ? ' me' : '') + '"><b>' + (i + 1) + '</b><span>' + (c.nick || 'Climber') + '</span></div>'; }).join('');
    var left = Math.ceil((S.goAt - snow()) / 1000);
    $('count').textContent = S.mode === 'count' && left > 0 && left <= 5 ? left : S.mode === 'count' && left <= 0 ? 'GO!' : '';
  }

  // ---------------------------------------------------------------- loop
  var last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts; var dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    var tSec = (now() - S.t0) / 1000;
    if (S.mode === 'count' && snow() >= S.goAt) S.mode = 'play';
    if (S.me) stepMe(dt, tSec);
    S.climbers.forEach(function (c) { if (c !== S.me) stepOther(c, dt, tSec); });
    if (S.me) { cam.x = lerp(cam.x, clamp(S.me.x, -CC.HALF, CC.HALF), clamp(dt * 4, 0, 1)); cam.y = lerp(cam.y, S.me.y - 60, clamp(dt * 6, 0, 1)); }
    render(tSec); hudTick();
  }
})();
