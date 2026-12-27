/* Scrolls Casino v2: the world. Camera, movement, collisions, doors, drawing order, interactions.
   Works offline (the staff and bots are simulated right here) and online (the server sends
   everyone's positions and the staff; see c2-net.js). */
(function () {
  var C2 = window.C2, M = C2.map, R = C2.render, T = M.T, A = window.SC && SC.art;
  var W = C2.world = { me: null, others: {}, npcs: [], fx: [], t: 0, zoom: 1, cam: { x: 0, y: 0, z: 1 }, night: 1, keys: {}, joy: null, ui: null, propState: {}, paused: false };
  var cv, c, dpr = 1, VW = 0, VH = 0, last = 0, localNpcs = null;
  var SPEED = 230, RAD = 14;

  // ---------------------------------------------------------------- doors you may not walk through
  var doorTiles = {};
  M.DOORS.forEach(function (d) { if (d.kind !== 'velvet' && d.kind !== 'staff') return; for (var y = d.y0; y <= d.y1; y++) for (var x = d.x0; x <= d.x1; x++) doorTiles[y * M.COLS + x] = d; });
  function doorAllowed(d, who) { if (!d) return true; if (d.kind === 'staff') return !!who.staff; if (d.kind === 'velvet') return !!(who.vip || who.staff); return true; }
  function solidAt(px, py, who) {
    var tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= M.COLS || ty >= M.ROWS) return true;
    var ch = M.G[ty][tx]; if (ch === '#' || ch === 'R') return true;
    var d = doorTiles[ty * M.COLS + tx]; if (d && !doorAllowed(d, who)) return d;
    return false;
  }
  function blocked(x, y, who) {
    var pts = [[x - RAD, y - 4], [x + RAD, y - 4], [x - RAD, y + 8], [x + RAD, y + 8], [x, y - 6], [x, y + 10]];
    for (var i = 0; i < pts.length; i++) { var s = solidAt(pts[i][0], pts[i][1], who); if (s) return s; }
    if (M.hitsBox(x, y, RAD)) return true;
    return false;
  }
  W.blocked = blocked;

  // ---------------------------------------------------------------- start
  W.start = function (canvas, me) {
    cv = canvas; c = cv.getContext('2d');
    var sp = M.SPOTS.spawn[0];
    W.me = Object.assign({ id: 'me', nick: 'You', x: sp[0] * T + T / 2, y: sp[1] * T + T / 2, dir: 3, walk: 0, moving: false, look: { skin: 'gim', body: '#3fa9ff', hat: 'cap', acc: 'shades' }, vip: false, staff: false, coins: 0 }, me || {});
    W.cam.x = W.me.x - innerWidth / 2; W.cam.y = W.me.y - innerHeight / 2;
    localNpcs = new C2.Npcs({ patrons: 26, seed: 11 });   // the staff and patrons are run in every browser; only real players come from the server
    resize(); addEventListener('resize', resize);
    bindInput();
    requestAnimationFrame(frame);
  };
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, VW * VH > 1.6e6 ? 1.25 : 1.75);
    VW = innerWidth; VH = innerHeight; cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
    W.zoom = VW < 700 ? 0.72 : VW < 1100 ? 0.86 : 1;
  }

  // ---------------------------------------------------------------- input (keyboard, touch joystick, tap to walk)
  function bindInput() {
    addEventListener('keydown', function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (W.typing) return;
      W.keys[e.key.toLowerCase()] = true;
      if (e.key === 'e' || e.key === 'E' || (e.key === 'Enter' && W.near)) { if (!W.paused) W.interact(); }
      if (e.key === 'Escape' && C2.ui) C2.ui.closeTop();
      if ((e.key === 'm' || e.key === 'M') && C2.ui && !W.paused) C2.ui.toggleMap();
      if ((e.key === 'p' || e.key === 'P') && C2.phone && !W.paused) C2.phone.toggle();
    });
    addEventListener('keyup', function (e) { W.keys[e.key.toLowerCase()] = false; });
    addEventListener('blur', function () { W.keys = {}; });
    var jid = null;
    cv.addEventListener('pointerdown', function (e) {
      if (W.paused) return;
      if (e.pointerType !== 'mouse' && e.clientX < VW * 0.5) { jid = e.pointerId; W.joy = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); return; }
      // click / tap on something nearby to use it, otherwise walk there
      var wx = W.cam.x + e.clientX / W.cam.z, wy = W.cam.y + e.clientY / W.cam.z, p = propAt(wx, wy);
      if (p && Math.hypot(p.x - W.me.x, p.y - W.me.y) < 140) { W.use(p); return; }
      var path = C2.path(W.me.x, W.me.y, wx, wy); if (path) { W.me.route = path; W.me.routeTo = p; }
    });
    cv.addEventListener('pointermove', function (e) { if (e.pointerId === jid && W.joy) { W.joy.x = e.clientX; W.joy.y = e.clientY; } });
    function up(e) { if (e.pointerId === jid) { jid = null; W.joy = null; } }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  }
  function propAt(wx, wy) { var best = null, bd = 70; M.PROPS.forEach(function (p) { if (!p.g && !p.act) return; var d = Math.hypot(p.x - wx, (p.y - 30) - wy); if (d < bd) { bd = d; best = p; } }); return best; }

  // ---------------------------------------------------------------- interacting
  W.near = null;
  function nearest() {
    var me = W.me, best = null, bd = 1e9;
    M.PROPS.forEach(function (p) { if (!p.g && !p.act) return; var r = p.k === 'table' || p.k === 'pokertable' ? 150 : p.k === 'bar' ? 220 : p.k === 'screen' ? 260 : 80; var d = Math.hypot(p.x - me.x, p.y - me.y); if (d < r && d < bd) { bd = d; best = p; } });
    var npc = null; bd = 70; W.npcs.forEach(function (n) { if (n.role !== 'sal' && n.role !== 'manager' && n.role !== 'bartender') return; var d = Math.hypot(n.x - me.x, n.y - me.y); if (d < (n.role === 'sal' ? 130 : bd)) { bd = d; npc = n; } });
    if (npc && (!best || bd < 60 || npc.role === 'sal')) return { npc: npc };
    return best ? { prop: best } : null;
  }
  W.interact = function () { var n = W.near; if (!n) return; if (n.npc) C2.ui && C2.ui.talk(n.npc); else W.use(n.prop); };
  W.use = function (p) {
    if (!C2.ui) return;
    if (p.g) { var g = C2.GAMES[p.g]; if (g && g.vip && !W.me.vip && !W.me.staff) return C2.ui.toast('VIP only. The VIP pass is sold at the cashier.'); return C2.ui.openGame(p.g, p); }
    C2.ui.openAct(p.act, p);
  };

  // ---------------------------------------------------------------- effects (coins, confetti, floating text)
  W.burst = function (x, y, kind, n) { for (var i = 0; i < (n || 24); i++) { var a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 220; W.fx.push({ k: kind || 'coin', x: x, y: y - 40, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 220, z: 0, life: 1.4 + Math.random() * .6, rot: Math.random() * 6, col: ['#ffd166', '#ff5c6c', '#2bd576', '#3a86ff', '#b185ff', '#ff4fd8'][i % 6] }); } };
  W.float = function (x, y, text, col) { W.fx.push({ k: 'text', x: x, y: y - 70, vx: 0, vy: -50, life: 2, text: text, col: col || '#ffd166' }); };

  // ---------------------------------------------------------------- the loop
  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (!W.manual) tick(dt);
  }
  W.advance = function (dt) { tick(dt); };   // used to film the world frame by frame
  function tick(dt) {
    W.t += dt;
    if (!W.paused) move(dt);
    if (C2.net && C2.net.update) C2.net.update(dt);
    if (C2.events) C2.events.update(dt);
    if (C2.reveal && C2.reveal.active) C2.reveal.update(dt);
    if (localNpcs) { var ev = localNpcs.step(dt, [{ id: 'me', x: W.me.x, y: W.me.y, vip: W.me.vip, staff: W.me.staff, debt: W.me.overdue, win: W.me.recentWin }]); W.npcs = localNpcs.list; ev.forEach(npcEvent); }
    else if (C2.net) W.npcs = C2.net.npcs;
    camera(dt);
    draw(dt);
    if (C2.ui) C2.ui.tick(dt);
  }
  function npcEvent(e) {
    if (e.type === 'collect' && e.player === 'me' && C2.ui) C2.ui.collected(e);
    if (e.type === 'block' && e.player === 'me' && C2.ui && W.t > (W.blockToastAt || 0)) { W.blockToastAt = W.t + 6; C2.ui.toast('The bodyguard won\'t let you in without a VIP pass.'); }
    if (e.type === 'cheer') { var n = localNpcs.list.find(function (x) { return x.id === e.npc; }); if (n) W.burst(n.x, n.y, 'confetti', 10); }
  }
  function move(dt) {
    var me = W.me, ix = 0, iy = 0, k = W.keys;
    if (k.a || k.arrowleft) ix -= 1; if (k.d || k.arrowright) ix += 1; if (k.w || k.arrowup) iy -= 1; if (k.s || k.arrowdown) iy += 1;
    if (W.joy) { var jx = W.joy.x - W.joy.x0, jy = W.joy.y - W.joy.y0, jl = Math.hypot(jx, jy); if (jl > 8) { ix = jx / Math.max(jl, 50); iy = jy / Math.max(jl, 50); } }
    if (ix || iy) me.route = null;
    if (!ix && !iy && me.route && me.route.length) {
      var p = me.route[0], dx = p[0] - me.x, dy = p[1] - me.y, d = Math.hypot(dx, dy);
      if (d < 10) { me.route.shift(); if (!me.route.length && me.routeTo) { var rt = me.routeTo; me.routeTo = null; if (Math.hypot(rt.x - me.x, rt.y - me.y) < 170) W.use(rt); } }
      else { ix = dx / d; iy = dy / d; }
    }
    var l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    var sp = SPEED * (k.shift ? 1.35 : 1) * (W.event && W.event.speed || 1);
    me.moving = l > 0.05;
    if (me.moving) {
      me.lastX = me.x; me.lastY = me.y;
      var nx = me.x + ix * sp * dt, ny = me.y + iy * sp * dt, b;
      if (!(b = blocked(nx, me.y, me))) me.x = nx; else hitDoor(b);
      if (!(b = blocked(me.x, ny, me))) me.y = ny; else hitDoor(b);
      me.walk += dt * 11; me.side = ix;
      me.dir = Math.abs(ix) > Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0);
      if (me.route && me.route.length) { var movedD = Math.hypot(me.x - (me.lastX || 0), me.y - (me.lastY || 0)); me.stuck = movedD < sp * dt * .3 ? (me.stuck || 0) + dt : 0; if (me.stuck > .35) { me.route.shift(); me.stuck = 0; } }
      me.lastX = me.x; me.lastY = me.y;
    }
    var z = M.zoneAt(me.x, me.y); if (z !== W.zone) { var old = W.zone; W.zone = z; if (C2.ui) C2.ui.enterZone(z, old); }
    W.near = nearest();
    if (C2.net && C2.net.online) C2.net.sendMove(me);
  }
  function hitDoor(b) { if (b && b.kind && C2.ui && W.t > (W.doorToastAt || 0)) { W.doorToastAt = W.t + 4; C2.ui.toast(b.kind === 'staff' ? 'Staff only.' : 'VIP pass needed. Buy one at the cashier in the lobby.'); } }
  function camera(dt) {
    var z = W.zoom * (W.camZoom || 1); W.cam.z += (z - W.cam.z) * Math.min(1, dt * 4);
    var tx = W.me.x - VW / 2 / W.cam.z, ty = W.me.y - 30 - VH / 2 / W.cam.z;
    W.cam.x += (tx - W.cam.x) * Math.min(1, dt * 6); W.cam.y += (ty - W.cam.y) * Math.min(1, dt * 6);
    W.cam.x = Math.max(-40, Math.min(M.W - VW / W.cam.z + 40, W.cam.x)); W.cam.y = Math.max(-80, Math.min(M.H - VH / W.cam.z + 40, W.cam.y));
    if (W.shake) { W.cam.x += (Math.random() - .5) * W.shake; W.cam.y += (Math.random() - .5) * W.shake; W.shake *= 0.9; if (W.shake < .3) W.shake = 0; }
  }

  // ---------------------------------------------------------------- drawing
  function draw(dt) {
    var cam = W.cam, t = W.t;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#07060c'; c.fillRect(0, 0, VW, VH);
    c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z);
    c.imageSmoothingEnabled = true;
    var vx0 = cam.x - 60, vy0 = cam.y - 60, vx1 = cam.x + VW / cam.z + 60, vy1 = cam.y + VH / cam.z + 260;
    var RV = C2.reveal && C2.reveal.active ? C2.reveal : null;
    if (RV) RV.drawGround(c, vx0, vy0, vx1, vy1); else R.drawGround(c, vx0, vy0, vx1, vy1);
    if (!RV || RV.doorsOn()) R.drawDoors(c, t, false);
    if (C2.events) C2.events.drawGround(c, t);
    if (W.near && W.near.prop) { var p0 = W.near.prop; c.strokeStyle = 'rgba(255,209,102,' + (0.5 + 0.4 * Math.sin(t * 6)) + ')'; c.lineWidth = 3; R.ell(c, p0.x, p0.y + 6, p0.k === 'table' ? 110 : p0.k === 'pokertable' ? 130 : 34, p0.k === 'table' ? 62 : p0.k === 'pokertable' ? 64 : 12); c.stroke(); }
    // things that stand up: props and people, drawn from back to front
    var list = [];
    for (var i = 0; i < M.PROPS.length; i++) { var p = M.PROPS[i]; if (p.x < vx0 - 300 || p.x > vx1 + 300 || p.y < vy0 - 100 || p.y > vy1 + 200) continue; list.push({ y: R.propFoot(p), p: p }); }
    W.npcs.forEach(function (n) { if (n.x > vx0 - 50 && n.x < vx1 + 50 && n.y > vy0 && n.y < vy1) list.push({ y: n.y, e: n, npc: true }); });
    for (var id in W.others) { var o = W.others[id]; if (o.x > vx0 - 50 && o.x < vx1 + 50 && o.y > vy0 && o.y < vy1) list.push({ y: o.y, e: o }); }
    list.push({ y: W.me.y, e: W.me, me: true });
    if (C2.events) C2.events.entities().forEach(function (en) { list.push({ y: en.y, fn: en.draw }); });
    list.sort(function (a, b) { return a.y - b.y; });
    for (var j = 0; j < list.length; j++) { var it = list[j]; if (it.fn) it.fn(c, t); else if (it.p) { var po = RV ? RV.propOff(it.p) : { dy: 0 }; if (!po) continue; if (po.dy) { c.save(); c.translate(0, po.dy); } R.drawProp(c, it.p, t, W.propState[it.p.id || (it.p.x + ',' + it.p.y)]); if (po.dy) c.restore(); } else drawPerson(it.e, t, it.npc); }
    drawFx(dt);
    R.lightPass(c, cam, VW, VH, t, lightsFromPeople().concat(C2.events ? C2.events.lights() : []), W.event && W.event.night != null ? W.event.night : W.night);
    // labels sit above the lighting so they stay readable
    c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z);
    if (RV) RV.drawAfter(c, cam, VW, VH, dpr);
    if (C2.events) { C2.events.drawAfterLight(c, t, cam, VW, VH); c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z); }
    for (var k2 = 0; k2 < list.length; k2++) { var e = list[k2].e; if (e) tag(e, list[k2].npc, list[k2].me); }
    drawText(); drawWeather(dt);
  }
  function lightsFromPeople() { var out = []; W.npcs.forEach(function (n) { if (n.role === 'goon' && n.path && n.path.length) out.push([n.x / T, n.y / T, 1.6, '#ff3040', 6]); }); if (W.event && W.event.kind === 'disco') for (var i = 0; i < 6; i++) out.push([W.me.x / T + Math.cos(W.t + i) * 6, W.me.y / T + Math.sin(W.t * 1.3 + i) * 5, 4, ['#ff4fd8', '#4fffe0', '#ffe14f'][i % 3]]); return out; }
  function drawPerson(e, t, npc) {
    if (!A) return;
    var look = e.look || {}, role = e.role;
    var o = { t: t + (e.x % 7), dir: e.dir || 0, moving: e.moving || e.mv, walk: e.walk || t * 10, side: e.side, scale: role === 'guard' || role === 'goon' ? 1.22 : role === 'sal' ? 1.1 : 1 };
    if (role === 'patron' && (e.playing || e.play) && Math.sin(t * 2 + e.x) > .92) o.dance = true;
    if (C2.events && C2.events.active('disco') && C2.events.active('disco').t > 2 && !e.moving && !e.mv) o.dance = true;
    A.drawGim(c, e.x, e.y, look, o);
    if (role === 'guard') { c.fillStyle = '#ffd166'; c.fillRect(e.x - 5, e.y - 34 * o.scale, 10, 3); }
    if (role === 'manager') { c.fillStyle = '#ffd166'; R.ell(c, e.x + 9, e.y - 28, 3, 3); c.fill(); }
  }
  function tag(e, npc, me) {
    var role = e.role, nm = e.nick || ''; if (!nm) return;
    var col = me ? '#9ee7ff' : role === 'guard' ? '#ffd166' : role === 'manager' ? '#c9a2ff' : role === 'goon' ? '#ff6b6b' : role === 'sal' ? '#9bff7a' : role === 'dealer' || role === 'bartender' ? '#ffe7a3' : npc ? 'rgba(255,255,255,.7)' : '#fff';
    var sc = role === 'guard' || role === 'goon' ? 1.22 : 1, y = e.y - 62 * sc;
    if (npc && role === 'patron') { if (Math.hypot(e.x - W.me.x, e.y - W.me.y) > 260 && !e.say) return; }
    var sub = role === 'guard' ? 'Security' : role === 'manager' ? 'Floor Manager' : role === 'dealer' ? '' : role === 'goon' ? 'Debt collector' : role === 'sal' ? 'Loans' : '';
    c.font = '600 12px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    var w = c.measureText(nm).width + 12; c.fillStyle = 'rgba(10,8,20,.6)'; R.rr(c, e.x - w / 2, y - 9, w, 18, 9); c.fill();
    c.fillStyle = col; c.fillText(nm, e.x, y);
    if (sub && Math.hypot(e.x - W.me.x, e.y - W.me.y) < 300) { c.font = '500 10px Fredoka, system-ui'; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(sub, e.x, y + 14); }
    if (e.say && (!e.sayT || e.sayT > (npc && localNpcs ? localNpcs.t : W.t))) bubble(e.x, y - 18, e.say);
    if (e.emo && window.SHEmote) { var eAge = performance.now() - e.emoAt; if (eAge < 2600) SHEmote.draw(c, e.emo, e.x, y - (e.say ? 48 : 14), eAge); else e.emo = null; }
  }
  function bubble(x, y, text) {
    c.font = '500 13px Fredoka, system-ui, sans-serif'; var w = Math.min(240, c.measureText(text).width + 20), h = 26;
    c.fillStyle = 'rgba(255,255,255,.95)'; R.rr(c, x - w / 2, y - h, w, h, 12); c.fill();
    c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x, y + 7); c.lineTo(x + 6, y); c.fill();
    c.fillStyle = '#1b1636'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text.length > 34 ? text.slice(0, 33) + '…' : text, x, y - h / 2);
  }
  function drawFx(dt) {
    for (var i = W.fx.length - 1; i >= 0; i--) {
      var f = W.fx[i]; f.life -= dt; if (f.life <= 0) { W.fx.splice(i, 1); continue; }
      if (f.k === 'text') { f.y += f.vy * dt; continue; }
      f.vy += 600 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.99; f.rot += dt * 8;
      c.save(); c.translate(f.x, f.y); c.rotate(f.rot); c.globalAlpha = Math.min(1, f.life * 2);
      if (f.k === 'coin') { c.fillStyle = '#ffd166'; R.ell(c, 0, 0, 7 * Math.abs(Math.cos(f.rot)) + 1, 7); c.fill(); c.strokeStyle = '#b8862a'; c.lineWidth = 1.5; c.stroke(); }
      else { c.fillStyle = f.col; c.fillRect(-4, -2, 8, 4); }
      c.restore();
    }
  }
  function drawText() { W.fx.forEach(function (f) { if (f.k !== 'text') return; c.globalAlpha = Math.min(1, f.life); c.font = '800 22px Fredoka, system-ui'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(f.text, f.x, f.y); c.fillStyle = f.col; c.fillText(f.text, f.x, f.y); c.globalAlpha = 1; }); }
  // owner events can make it rain coins or snow
  var drops = [];
  function drawWeather(dt) {
    var ev = W.event; if (!ev || (ev.kind !== 'coinrain' && ev.kind !== 'snow')) { drops.length = 0; return; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    while (drops.length < 90) drops.push({ x: Math.random() * VW, y: Math.random() * -VH, v: 120 + Math.random() * 160, r: Math.random() * 6 });
    drops.forEach(function (d) { d.y += d.v * dt; d.x += Math.sin(W.t + d.r) * 20 * dt; if (d.y > VH + 20) { d.y = -20; d.x = Math.random() * VW; } if (ev.kind === 'coinrain') { c.fillStyle = '#ffd166'; R.ell(c, d.x, d.y, 5 * Math.abs(Math.cos(W.t * 4 + d.r)) + 1, 5); c.fill(); } else { c.fillStyle = 'rgba(255,255,255,.85)'; R.ell(c, d.x, d.y, 2 + d.r * .3, 2 + d.r * .3); c.fill(); } });
  }
})();
