/* Scrolls Casino v2: ten more owner events. They plug into C2.events (c2-events.js): the server starts
   them for everyone, the shared seed makes every screen build the same layout, and the server pays
   every grab and prize.
     meteor     METEOR SHOWER: burning meteors crash into the floor and leave crystals to grab
     treasure   TREASURE HUNT: X marks appear; stand on one to dig up a chest
     balloons   BALLOON DROP: balloons float down from the ceiling; walk into them to pop them
     tornado    SCROLL TORNADO: a funnel of Scrolls tours the floor; stand inside it to collect
     dragon     DRAGON PARADE: a dancing dragon snakes through the casino dropping red envelopes
     winter     WINTER WONDERLAND: snow, a giant tree grows out of the floor, presents around it
     boss       BOSS RAID: a giant boss lands; everyone hits it together (the server keeps its health)
     wheel      WHEEL OF FORTUNE: a giant wheel spins; everyone wins the multiplier it lands on
     spotlight  LUCKY SPOTLIGHT: the lights die, three spotlights hunt the room and pick winners
     fireworks  FIREWORKS FINALE: a fireworks show; falling stars can be caught */
(function () {
  var C2 = window.C2, E = C2 && C2.events; if (!E) return;
  var M = C2.map, T = M.T, TAU = Math.PI * 2, OL = '#1b1636';
  var A = function () { return window.SC && SC.art; };
  function W() { return C2.world; }
  function U() { return C2.ui; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); }
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function back(p) { p = Math.max(0, Math.min(1, p)); var s = 1.9; return 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function walk(x, y) { var tx = Math.floor(x / T), ty = Math.floor(y / T); return M.walkable(tx, ty) && !M.hitsBox(x, y, 16); }
  // a walkable spot near (cx, cy) in the same room, so a show stays where it was started
  function sameRoom(x, y, cx, cy) { if (!M.zoneAt) return true; var z0 = M.zoneAt(cx, cy), z = M.zoneAt(x, y); return !z0 || z === z0 || (z && z0 && z.id != null && z.id === z0.id); }
  function spotNear(cx, cy, rx, ry, tries) { var n = tries || 30; for (var i = 0; i < n * 2; i++) { var a = Math.random() * TAU, r = Math.sqrt(Math.random()), x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; if (walk(x, y) && (i >= n || sameRoom(x, y, cx, cy))) return { x: x, y: y }; } return null; }
  function fade(ev, inS, outS) { return Math.min(1, ev.t / (inS || 1)) * (ev.t > ev.dur - (outS || 1.5) ? Math.max(0, (ev.dur - ev.t) / (outS || 1.5)) : 1); }
  function near(w, x, y, R) { return Math.hypot(w.me.x - x, w.me.y - y) < R; }
  function shakeAt(w, x, y, amt) { var d = Math.hypot(w.me.x - x, w.me.y - y); if (d < 1100) w.shake = Math.max(w.shake || 0, amt * (1 - d / 1100)); }
  function fmt(n) { return U() ? U().fmt(n) : String(n); }
  function bubble(c, x, y, text, sc) {
    sc = sc || 1; c.save(); c.translate(x, y); c.scale(sc, sc);
    c.font = '700 14px Fredoka, system-ui, sans-serif'; var w = c.measureText(text).width + 22, h = 28;
    c.fillStyle = '#fff'; c.beginPath(); if (c.roundRect) c.roundRect(-w / 2, -h, w, h, 13); else c.rect(-w / 2, -h, w, h); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, 8); c.lineTo(6, 0); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-7, -3, 14, 3);
    c.fillStyle = OL; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, -h / 2); c.restore();
  }
  function bigText(c, x, y, text, col, sc, alpha) {
    c.save(); c.globalAlpha = alpha == null ? 1 : alpha; c.translate(x, y); c.scale(sc, sc);
    c.font = '800 46px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 10; c.strokeStyle = OL; c.strokeText(text, 0, 0); c.fillStyle = col; c.fillText(text, 0, 0);
    c.globalAlpha *= .35; c.fillStyle = '#fff'; c.fillText(text, 0, -3); c.restore();
  }
  // tiny particle system for these events (core particles only know dirt, confetti and scrolls)
  function puff(ev, o) { (ev.p2 = ev.p2 || []).push(o); if (ev.p2.length > 700) ev.p2.splice(0, ev.p2.length - 700); }
  function sparks(ev, x, y, z, n, cols, spd, life, grav) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, e = Math.random() * Math.PI - Math.PI / 2, s = rnd(.4, 1) * (spd || 300); puff(ev, { k: 'spark', x: x, y: y, z: z, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(a) * Math.cos(e) * s * .55, vz: Math.sin(e) * s + (grav ? s * .3 : 0), g: grav == null ? 260 : grav, life: rnd(.6, 1) * (life || 1.2), max: life || 1.2, col: pick(cols), s: rnd(1.6, 3.4) }); } }
  function confettiP(ev, x, y, n) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(80, 360); puff(ev, { k: 'conf', x: x, y: y, z: rnd(20, 70), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(300, 720), g: 900, life: rnd(1.4, 2.6), max: 2.6, col: pick(['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d', '#2bd576', '#fff']), s: rnd(3, 6), rot: rnd(0, 6), vr: rnd(-9, 9) }); } }
  function coinsP(ev, x, y, n, z) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(60, 260); puff(ev, { k: 'coin', x: x, y: y, z: z || 30, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(380, 720), g: 1100, life: rnd(1.2, 2), max: 2, rot: rnd(0, 6), vr: rnd(-8, 8), bounce: true }); } }
  function stepP(ev, dt) {
    var L = ev.p2; if (!L) return;
    for (var i = L.length - 1; i >= 0; i--) {
      var p = L[i]; p.life -= dt; if (p.life <= 0) { L.splice(i, 1); continue; }
      if (p.k === 'snow') { p.x += (p.vx + Math.sin(ev.t * 1.3 + p.ph) * 18) * dt; p.z -= p.vz * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx = 0; } continue; }
      p.vz -= (p.g || 0) * dt; p.z += p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.rot != null) p.rot += (p.vr || 0) * dt;
      if (p.z < 0) { if (p.bounce) { p.z = 0; p.vz *= -.35; p.vx *= .55; p.vy *= .55; } else if (p.k !== 'smoke') { p.z = 0; p.vx *= .5; p.vy *= .5; p.vz = 0; } }
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; p.vz *= 1 - p.drag * dt; }
    }
  }
  function drawP(c, ev, layer) {
    var L = ev.p2; if (!L) return;
    for (var i = 0; i < L.length; i++) {
      var p = L[i], y = p.y - p.z, a = Math.min(1, p.life / Math.max(.01, p.max) * 2.2);
      if (layer === 'glow' && (p.k === 'spark' || p.k === 'ember')) { c.globalAlpha = a; c.fillStyle = p.col; ell(c, p.x, y, p.s, p.s); c.fill(); if (p.trail) { c.strokeStyle = p.col; c.lineWidth = p.s * .8; c.beginPath(); c.moveTo(p.x, y); c.lineTo(p.x - p.vx * .05, y + (p.vz - p.vy) * .05); c.stroke(); } }
      if (layer === 'solid') {
        if (p.k === 'conf') { c.globalAlpha = a; c.save(); c.translate(p.x, y); c.rotate(p.rot); c.fillStyle = p.col; c.fillRect(-p.s, -p.s * .4, p.s * 2, p.s * .8); c.restore(); }
        else if (p.k === 'coin') { c.globalAlpha = a; c.save(); c.translate(p.x, y - 6); c.scale(Math.max(.15, Math.abs(Math.cos(p.rot))), 1); ell(c, 0, 0, 7, 7); c.fillStyle = '#ffd166'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); c.fillStyle = '#fff3c4'; ell(c, -2, -2, 2.4, 2.4); c.fill(); c.restore(); }
        else if (p.k === 'smoke') { c.globalAlpha = a * .45; c.fillStyle = p.col || '#4a4458'; ell(c, p.x, y, p.s * (1.6 - a * .6), p.s * (1.6 - a * .6)); c.fill(); }
        else if (p.k === 'rubber') { c.globalAlpha = a; c.save(); c.translate(p.x, y); c.rotate(p.rot); c.fillStyle = p.col; c.beginPath(); c.moveTo(-5, -3); c.quadraticCurveTo(0, -7, 6, -2); c.quadraticCurveTo(2, 4, -5, 3); c.fill(); c.strokeStyle = OL; c.lineWidth = 1.5; c.stroke(); c.restore(); }
        else if (p.k === 'snow') { c.globalAlpha = .85; c.fillStyle = '#fff'; ell(c, p.x, y, p.s, p.s); c.fill(); }
      }
    }
    c.globalAlpha = 1;
  }
  // a pickup: drawn by kind, grabbed by walking over it, paid by the server
  function pk(ev, x, y, tier, t0, extra) { var o = { x: x, y: y, tier: tier || 'a', t0: t0 || 0, taken: false, tk: 0, ph: Math.random() * 6 }; for (var k in extra || {}) o[k] = extra[k]; (ev.pks = ev.pks || []).push(o); return o; }
  var PK_VAL = { meteor: [40000, 150000], treasure: [60000, 250000], balloons: [15000, 100000], tornado: [20000, 20000], dragon: [50000, 200000], winter: [75000, 300000], fireworks: [30000, 30000] };
  function take(ev, w, o) {
    if (o.taken) return; o.taken = true; o.tk = ev.t; E.grab(ev, o.tier);
    if (ev.quiet) return;
    var v = PK_VAL[ev.kind] ? PK_VAL[ev.kind][o.tier === 'b' ? 1 : 0] : 0; ev.mine = (ev.mine || 0) + v;
    w.float(w.me.x, w.me.y - 10, '+' + fmt(v), o.tier === 'b' ? '#ffe066' : '#ffd166'); coinsP(ev, o.x, o.y, o.tier === 'b' ? 26 : 10);
    if (o.tier === 'b') { sparks(ev, o.x, o.y, 30, 40, ['#ffe066', '#fff', '#ffb703'], 380, 1.2); if (U()) U().toast('JACKPOT pickup! +' + fmt(v) + ' Scrolls', 'good'); }
  }
  function pickups(ev, w, R) { (ev.pks || []).forEach(function (o) { if (!o.taken && ev.t >= o.t0 + (o.ready || 0) && (o.until == null || ev.t < o.until) && near(w, o.x, o.y, R || 46)) take(ev, w, o); }); }

  // ---------------------------------------------------------------- event list (shown in the owner's panel and phone)
  var K2 = {
    meteor: { name: 'Meteor Shower', icon: '☄️', color: '#ff7b39', dur: 30, prize: 200000, desc: 'Burning meteors crash into the floor and leave glowing crystals. Grab them before they fade.' },
    treasure: { name: 'Treasure Hunt', icon: '🗺️', color: '#e9c46a', dur: 36, prize: 100000, desc: 'X marks appear across the floor. Stand on one to dig up a treasure chest. One X is golden.' },
    balloons: { name: 'Balloon Drop', icon: '🎈', color: '#ff5d8f', dur: 26, prize: 100000, desc: 'Hundreds of balloons drift down from the ceiling. Walk into them to pop them. Gold ones pay big.' },
    tornado: { name: 'Scroll Tornado', icon: '🌪️', color: '#8ecae6', dur: 28, prize: 120000, desc: 'A tornado full of Scrolls tours the floor. Stand inside the funnel to collect.' },
    dragon: { name: 'Dragon Parade', icon: '🐉', color: '#e63946', dur: 34, prize: 200000, desc: 'A dancing dragon snakes through the casino with drums and fireworks, dropping red envelopes.' },
    winter: { name: 'Winter Wonderland', icon: '🎄', color: '#a8dadc', dur: 36, prize: 250000, desc: 'Snow falls, the floor freezes over and a giant tree grows out of it, surrounded by presents.' },
    boss: { name: 'Boss Raid', icon: '👹', color: '#9d4edd', dur: 50, prize: 300000, desc: 'A giant boss crashes onto the floor. Everyone hits it together (E or the HIT button). Beat it for a big prize.' },
    wheel: { name: 'Wheel of Fortune', icon: '🎡', color: '#ffbe0b', dur: 24, prize: 0, desc: 'A giant wheel rises out of the floor and spins. Everyone wins the multiplier it lands on (up to x25).' },
    spotlight: { name: 'Lucky Spotlight', icon: '🔦', color: '#f1faee', dur: 22, prize: 25000, desc: 'The lights die and three spotlights hunt the room. Whoever they land on wins a million Scrolls.' },
    fireworks: { name: 'Fireworks Finale', icon: '🎆', color: '#4cc9f0', dur: 32, prize: 150000, desc: 'A full fireworks show over the floor. Falling stars land as gold you can catch.' }
  };
  Object.keys(K2).forEach(function (k) { E.KINDS[k] = K2[k]; });

  var SETUP = E.SETUP2 = {}, UPDATE = E.UPDATE2 = {};

  // ================================================================ METEOR SHOWER
  SETUP.meteor = function (ev) {
    ev.mets = [];
    for (var i = 0; i < 26; i++) {
      var s = spotNear(ev.x, ev.y, 900, 560); if (!s) continue;
      var big = i === 7 || i === 19;
      ev.mets.push({ x: s.x, y: s.y, ti: 2 + i * .85 + rnd(-.3, .3), big: big, dx: rnd(380, 560), r: big ? 46 : rnd(18, 28), hit: false });
      pk(ev, s.x, s.y, big ? 'b' : 'a', 0, { crystal: true, met: ev.mets.length - 1, ready: 9999 });
    }
    ev.final = { x: ev.x, y: ev.y, ti: 26, r: 90, dx: 620, hit: false, fin: true };
  };
  UPDATE.meteor = function (ev, dt, w) {
    ev.mets.concat([ev.final]).forEach(function (m, i) {
      if (!m.hit && ev.t >= m.ti) {
        m.hit = true;
        if (!ev.quiet) {
          shakeAt(w, m.x, m.y, m.fin ? 28 : m.big ? 16 : 9);
          sparks(ev, m.x, m.y, 10, m.fin ? 120 : 40, ['#ffb703', '#ff7b39', '#fff1a8', '#e63946'], m.fin ? 720 : 420, 1.1);
          for (var k = 0; k < (m.fin ? 30 : 10); k++) puff(ev, { k: 'smoke', x: m.x + rnd(-20, 20), y: m.y, z: 10, vx: rnd(-80, 80), vy: rnd(-40, 40), vz: rnd(30, 90), g: -20, drag: 1.2, life: rnd(1.6, 3), max: 3, s: rnd(14, 30) * (m.fin ? 2 : 1), col: '#3b2f3f' });
          (ev.rings = ev.rings || []).push({ x: m.x, y: m.y, t0: ev.t, R: m.fin ? 900 : m.big ? 420 : 260, col: '255,140,60' });
          if (m.fin) ev.flash = ev.t;
        }
        if (!m.fin) { var o = ev.pks[i]; if (o) { o.ready = 0; o.t0 = ev.t + .35; o.until = ev.t + 9; } }
      }
      if (!m.hit && ev.t > m.ti - 1.2 && !ev.quiet && Math.random() < dt * 40) { var p = (ev.t - (m.ti - 1.2)) / 1.2, hx = m.x + m.dx * (1 - p), hz = 900 * (1 - p); puff(ev, { k: 'ember', x: hx + rnd(-8, 8), y: m.y + rnd(-6, 6), z: hz + rnd(-8, 8), vx: rnd(20, 90), vy: 0, vz: rnd(10, 60), g: 120, life: rnd(.3, .7), max: .7, col: pick(['#ffb703', '#ff7b39', '#fff1a8']), s: rnd(2, 4) }); }
    });
    pickups(ev, w, 50);
  };

  // ================================================================ TREASURE HUNT
  SETUP.treasure = function (ev) {
    ev.xs = [];
    for (var i = 0; i < 15; i++) { var s = spotNear(ev.x, ev.y, 950, 600); if (!s) continue; var gold = i === 11; ev.xs.push({ x: s.x, y: s.y, t0: 1.5 + i * 1.5, gold: gold, dig: 0, open: -1 }); pk(ev, s.x, s.y, gold ? 'b' : 'a', 1.5 + i * 1.5, { chest: true, ready: 9999, xi: ev.xs.length - 1 }); }
    ev.clone = spotNear(ev.x, ev.y - 160, 120, 60) || { x: ev.x, y: ev.y - 160 };
  };
  UPDATE.treasure = function (ev, dt, w) {
    ev.xs.forEach(function (X, i) {
      var o = ev.pks[i]; if (!o || ev.t < X.t0 || o.taken) return;
      if (X.open < 0 && near(w, X.x, X.y, 44) && !w.me.moving) { X.dig += dt; ev.digging = X; if (!ev.quiet && Math.random() < dt * 14) puff(ev, { k: 'smoke', x: X.x + rnd(-14, 14), y: X.y, z: 6, vx: rnd(-90, 90), vy: rnd(-30, 30), vz: rnd(120, 260), g: 700, life: .7, max: .7, s: rnd(4, 7), col: '#8a5a2b' }); }
      else if (X.open < 0) X.dig = Math.max(0, X.dig - dt * .5);
      if (X.open < 0 && X.dig >= 1.4) { X.open = ev.t; o.ready = 0; o.t0 = ev.t + .9; if (!ev.quiet) { shakeAt(w, X.x, X.y, 6); sparks(ev, X.x, X.y - 20, 30, 30, X.gold ? ['#ffe066', '#fff'] : ['#ffd166', '#fff3c4'], 260, 1); } }
    });
    pickups(ev, w, 60);
  };

  // ================================================================ BALLOON DROP
  var BCOL = ['#ff4d6d', '#4cc9f0', '#80ed99', '#ffd166', '#c77dff', '#ff9f1c', '#ff5d8f', '#4361ee'];
  SETUP.balloons = function (ev) {
    for (var i = 0; i < 80; i++) { var s = spotNear(ev.x, ev.y, 1000, 620); if (!s) continue; var gold = i % 10 === 4; pk(ev, s.x, s.y, gold ? 'b' : 'a', 1 + i * .21 + rnd(0, .3), { balloon: true, col: gold ? '#ffd23f' : pick(BCOL), drift: rnd(-40, 40), until: 1 + i * .21 + 9 }); }
  };
  function balloonZ(ev, o) { var lt = ev.t - o.t0; return lt < 3.2 ? 760 * (1 - ease(lt / 3.2)) + 40 : 40 + Math.sin(ev.t * 2 + o.ph) * 8; }
  UPDATE.balloons = function (ev, dt, w) {
    (ev.pks || []).forEach(function (o) {
      if (o.taken || ev.t < o.t0) return;
      if (ev.t < o.until && balloonZ(ev, o) < 140 && near(w, o.x, o.y, 44)) { take(ev, w, o); if (!ev.quiet) { for (var k = 0; k < 8; k++) puff(ev, { k: 'rubber', x: o.x, y: o.y, z: 70, vx: rnd(-160, 160), vy: rnd(-80, 80), vz: rnd(100, 320), g: 900, life: 1.1, max: 1.1, rot: rnd(0, 6), vr: rnd(-12, 12), col: o.col }); confettiP(ev, o.x, o.y, o.tier === 'b' ? 40 : 14); (ev.pops = ev.pops || []).push({ x: o.x, y: o.y - 70, t0: ev.t, gold: o.tier === 'b' }); } }
      else if (ev.t >= o.until && !o.gone) { o.gone = true; }
    });
  };

  // ================================================================ SCROLL TORNADO
  SETUP.tornado = function (ev) { ev.ph = rnd(0, 6); ev.ax = rnd(420, 560); ev.ay = rnd(240, 320); ev.sp = rnd(.22, .28); ev.debris = []; for (var i = 0; i < 46; i++) ev.debris.push({ a: rnd(0, TAU), h: rnd(0, 1), r: rnd(.6, 1.1), sp: rnd(2.2, 3.6), scroll: i % 3 === 0 }); };
  function tornadoAt(ev, t) {
    var g = ease(Math.min(1, t / 3)), a = t * ev.sp * TAU * .5 + ev.ph;
    var x = ev.x + Math.sin(a) * ev.ax * g, y = ev.y + Math.sin(a * 2 + .7) * ev.ay * g;
    if (!walk(x, y)) { var s = spotNear(x, y, 120, 80, 8); if (s) { x = s.x; y = s.y; } }
    return { x: x, y: y };
  }
  UPDATE.tornado = function (ev, dt, w) {
    var p = tornadoAt(ev, ev.t); ev.tx = p.x; ev.ty = p.y;
    var grow = fade(ev, 2.5, 2.5);
    if (!ev.quiet && grow > .5) { shakeAt(w, p.x, p.y, 3); if (Math.random() < dt * 30) puff(ev, { k: 'smoke', x: p.x + rnd(-60, 60), y: p.y + rnd(-20, 20), z: 4, vx: rnd(-120, 120), vy: rnd(-40, 40), vz: rnd(10, 60), g: 0, drag: 1.5, life: 1.4, max: 1.4, s: rnd(10, 20), col: '#8d99ae' }); }
    ev.inT = grow > .6 && near(w, p.x, p.y, 115);
    if (ev.inT && ev.t > 3 && ev.t < ev.dur - 2) { ev.acc = (ev.acc || 0) + dt; if (ev.acc > .45) { ev.acc = 0; var o = pk(ev, w.me.x, w.me.y, 'a', ev.t); take(ev, w, o); } }
  };

  // ================================================================ DRAGON PARADE
  SETUP.dragon = function (ev) {
    var pts = [], n = 7;
    for (var i = 0; i < n; i++) { var a = i / n * TAU + rnd(-.25, .25), s = null; for (var k = 0; k < 16 && !s; k++) { var r = rnd(.4, 1), x = ev.x + Math.cos(a) * 720 * r, y = ev.y + Math.sin(a) * 430 * r; if (walk(x, y) && sameRoom(x, y, ev.x, ev.y)) s = { x: x, y: y }; } pts.push(s || { x: ev.x + Math.cos(a) * 300, y: ev.y + Math.sin(a) * 180 }); }
    ev.path = pts; ev.len = pathLen(ev);
    ev.drops = [];
    for (var j = 0; j < 26; j++) { var td = 3 + j * 1.05, pos = dragonPos(ev, td, 6 + (j % 5) * 3); var s2 = spotNear(pos.x, pos.y, 120, 70, 10) || pos; var gold = j === 22; ev.drops.push(td); pk(ev, s2.x, s2.y, gold ? 'b' : 'a', td + .9, { env: true, sx: pos.x, sy: pos.y, td: td, until: td + 10 }); }
  };
  function cat(p0, p1, p2, p3, t) { var t2 = t * t, t3 = t2 * t; return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
  function pathPt(ev, u) { var P = ev.path, n = P.length; u = ((u % n) + n) % n; var i = Math.floor(u), f = u - i, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n]; return { x: cat(a.x, b.x, c.x, d.x, f), y: cat(a.y, b.y, c.y, d.y, f) }; }
  function pathLen(ev) { var L = 0, p = pathPt(ev, 0); for (var u = .05; u <= ev.path.length; u += .05) { var q = pathPt(ev, u); L += Math.hypot(q.x - p.x, q.y - p.y); p = q; } return L; }
  function dragonPos(ev, t, seg) { var spd = 230, d = t * spd - (seg || 0) * 34, u = d / ev.len * ev.path.length; return pathPt(ev, u); }
  UPDATE.dragon = function (ev, dt, w) {
    if (!ev.quiet && Math.floor(ev.t * 1.6) !== Math.floor((ev.t - dt) * 1.6) && ev.t > 2 && ev.t < ev.dur - 3) { var h = dragonPos(ev, ev.t, 0); sparks(ev, h.x + rnd(-200, 200), h.y + rnd(-120, 120), rnd(240, 360), 34, ['#ff4d6d', '#ffd166', '#fff', '#ff9f1c'], 260, 1.3, 60); }
    if (!ev.quiet && Math.floor(ev.t * 2) !== Math.floor((ev.t - dt) * 2)) shakeAt(w, dragonPos(ev, ev.t, 6).x, dragonPos(ev, ev.t, 6).y, 2.2);
    pickups(ev, w, 48);
  };

  // ================================================================ WINTER WONDERLAND
  SETUP.winter = function (ev) {
    var tree = spotNear(ev.x, ev.y - 80, 160, 90) || { x: ev.x, y: ev.y }; ev.tree = tree;
    ev.patches = []; for (var i = 0; i < 70; i++) { var a = rnd(0, TAU), r = Math.sqrt(Math.random()) * 900; ev.patches.push({ x: ev.x + Math.cos(a) * r, y: ev.y + Math.sin(a) * r * .62, r: rnd(40, 110), d: rnd(0, 6) + r / 300 }); }
    ev.snowmen = []; for (var k = 0; k < 5; k++) { var s = spotNear(ev.x, ev.y, 800, 480); if (s) ev.snowmen.push({ x: s.x, y: s.y, t0: 6 + k * 1.4, hat: k % 2 }); }
    var cols = ['#e63946', '#2a9d8f', '#4361ee', '#ffb703', '#c77dff', '#f72585'];
    for (var j = 0; j < 14; j++) { var p = j < 6 ? spotNear(tree.x, tree.y + 70, 220, 90) : spotNear(ev.x, ev.y, 900, 560); if (p) pk(ev, p.x, p.y, 'a', 5 + j * 1.1, { gift: true, col: cols[j % cols.length], rib: pick(['#ffd166', '#fff', '#80ed99']), until: ev.dur - 1 }); }
    pk(ev, tree.x + 70, tree.y + 50, 'b', 20, { gift: true, col: '#ffd23f', rib: '#e63946', big: true, until: ev.dur - 1 });
  };
  UPDATE.winter = function (ev, dt, w) {
    if (!ev.quiet) { var n = Math.round(dt * 70 * fade(ev, 3, 3)); for (var i = 0; i < n; i++) puff(ev, { k: 'snow', x: w.me.x + rnd(-900, 900), y: w.me.y + rnd(-560, 520), z: rnd(500, 700), vx: rnd(-25, 10), vz: rnd(70, 120), ph: rnd(0, 6), life: 7, max: 7, s: rnd(1.6, 3.6) }); }
    if (!ev.quiet && ev.t > 2 && ev.t < 3.6) shakeAt(w, ev.tree.x, ev.tree.y, 7);
    pickups(ev, w, 50);
  };

  // ================================================================ BOSS RAID
  SETUP.boss = function (ev) { var s = spotNear(ev.x, ev.y - 60, 120, 50) || { x: ev.x, y: ev.y - 60 }; ev.bossX = s.x; ev.bossY = s.y; ev.hp = ev.data.hp || 150; ev.max = ev.data.max || 150; ev.slams = []; ev.myHits = 0; };
  E.bossHp = function (m) { var ev = E.byId(m.id); if (!ev) return; ev.hp = m.hp; ev.max = m.max; if (m.down && !ev.down) { ev.down = ev.t; ev.downBy = m.by; } };
  UPDATE.boss = function (ev, dt, w) {
    var land = 2.2;
    if (!ev.landed && ev.t >= land) { ev.landed = true; if (!ev.quiet) { shakeAt(w, ev.bossX, ev.bossY, 30); (ev.rings = ev.rings || []).push({ x: ev.bossX, y: ev.bossY, t0: ev.t, R: 900, col: '157,78,221' }); sparks(ev, ev.bossX, ev.bossY, 10, 80, ['#c77dff', '#fff', '#7b2cbf'], 520, 1.2); } }
    if (ev.landed && !ev.down && ev.t < ev.dur - 3) {
      if (Math.floor((ev.t - land) / 5) !== Math.floor((ev.t - dt - land) / 5) && ev.t > land + 3) { ev.slams.push({ t0: ev.t }); }
      ev.slams.forEach(function (s) { if (!s.hit && ev.t - s.t0 > 1.1) { s.hit = true; if (!ev.quiet) { shakeAt(w, ev.bossX, ev.bossY, 16); (ev.rings = ev.rings || []).push({ x: ev.bossX, y: ev.bossY + 10, t0: ev.t, R: 560, col: '255,70,90' }); } } });
      ev.slams = ev.slams.filter(function (s) { return ev.t - s.t0 < 2; });
    }
    if (!E.online(ev) && !ev.down && ev.hp <= 0) ev.down = ev.t;
    if (ev.down && !ev.boom && ev.t - ev.down > .1) { ev.boom = true; if (!ev.quiet) { shakeAt(w, ev.bossX, ev.bossY, 26); coinsP(ev, ev.bossX, ev.bossY, 60, 120); confettiP(ev, ev.bossX, ev.bossY, 90); sparks(ev, ev.bossX, ev.bossY, 140, 90, ['#ffd166', '#fff', '#c77dff'], 600, 1.4); } }
    ev.canHit = ev.landed && !ev.down && ev.t < ev.dur - 3 && near(w, ev.bossX, ev.bossY, 290);
    bossButton(ev);
  };
  function bossHit(ev) {
    var w = W(); if (!ev || !ev.canHit) return;
    var now = performance.now(); if (now - (ev.lastHit || 0) < 160) return; ev.lastHit = now;
    if (E.online(ev)) C2.net.send({ t: 'evhit', id: ev.id }); else ev.hp = Math.max(0, ev.hp - 1);
    ev.myHits++; ev.hitT = ev.t;
    sparks(ev, ev.bossX + rnd(-50, 50), ev.bossY, rnd(80, 180), 10, ['#fff', '#ffd166', '#ff4d6d'], 300, .5, 0);
    w.float(ev.bossX + rnd(-60, 60), ev.bossY - 200, '-1', '#ff8fa3');
    if (C2.sfx && C2.sfx.play) try { C2.sfx.play('hit'); } catch (e) {}
  }
  var hitBtn = null;
  function bossButton(ev) {
    if (!hitBtn) {
      hitBtn = document.createElement('button'); hitBtn.id = 'c2hit'; hitBtn.type = 'button'; hitBtn.textContent = 'HIT!';
      hitBtn.setAttribute('style', 'position:fixed;right:22px;bottom:150px;z-index:60;width:96px;height:96px;border-radius:50%;border:4px solid #1b1636;background:radial-gradient(circle at 35% 30%,#ff8fa3,#d90429 70%);color:#fff;font:800 26px Fredoka,system-ui,sans-serif;letter-spacing:.04em;box-shadow:0 8px 0 #1b1636,0 0 30px rgba(255,60,90,.6);cursor:pointer;touch-action:manipulation;display:none;text-shadow:0 2px 0 #1b1636');
      hitBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); var b = E.active('boss'); bossHit(b); hitBtn.style.transform = 'translateY(5px) scale(.96)'; setTimeout(function () { hitBtn.style.transform = ''; }, 90); });
      document.body.appendChild(hitBtn);
      window.addEventListener('keydown', function (e) { if ((e.key === 'e' || e.key === 'E' || e.key === ' ') && E.active('boss') && E.active('boss').canHit && !/input|textarea/i.test((document.activeElement || {}).tagName || '')) { e.preventDefault(); e.stopPropagation(); bossHit(E.active('boss')); } }, true);
    }
    hitBtn.style.display = ev && ev.canHit ? 'block' : 'none';
  }

  // ================================================================ WHEEL OF FORTUNE
  var WHEEL_DEF = [1, 2, 3, 2, 5, 1, 3, 10, 2, 5, 1, 25];
  var WCOL = { 1: '#4361ee', 2: '#2a9d8f', 3: '#f77f00', 5: '#d62828', 10: '#9d4edd', 25: '#ffbe0b' };
  SETUP.wheel = function (ev) {
    ev.segs = (ev.data && ev.data.wheel) || WHEEL_DEF; ev.base = (ev.data && ev.data.base) || 50000;
    ev.seg = ev.data && ev.data.seg != null ? ev.data.seg : Math.floor(Math.random() * ev.segs.length);
    var s = spotNear(ev.x, ev.y - 40, 100, 40) || { x: ev.x, y: ev.y - 40 }; ev.wx = s.x; ev.wy = s.y;
    var n = ev.segs.length, target = -(ev.seg + .5) / n * TAU - Math.PI / 2 + rnd(-.3, .3) / n * TAU;   // segment centre under the pointer (top)
    ev.spinEnd = target + TAU * 7; ev.spin0 = 4; ev.spin1 = 14;
  };
  function wheelAngle(ev) { if (ev.t < ev.spin0) return ev.spinEnd - TAU * 7 + Math.sin(ev.t * 2) * .05; var p = Math.min(1, (ev.t - ev.spin0) / (ev.spin1 - ev.spin0)); var e = 1 - Math.pow(1 - p, 3.2); return ev.spinEnd - TAU * 7 * (1 - e); }
  UPDATE.wheel = function (ev, dt, w) {
    var a = wheelAngle(ev), n = ev.segs.length, tick = Math.floor((a + Math.PI / 2) / TAU * n);
    if (tick !== ev.lastTick) { ev.lastTick = tick; ev.flap = ev.t; if (!ev.quiet && ev.t > ev.spin0 && ev.t < ev.spin1 && C2.sfx && C2.sfx.play) try { C2.sfx.play('tick'); } catch (e) {} }
    if (ev.t >= ev.spin1 && !ev.landed) { ev.landed = ev.t; if (!ev.quiet) { shakeAt(w, ev.wx, ev.wy, 12); confettiP(ev, ev.wx, ev.wy, 120); coinsP(ev, ev.wx, ev.wy, 40, 160); sparks(ev, ev.wx, ev.wy, 165, 70, ['#ffbe0b', '#fff', '#ff006e'], 520, 1.4); } }
    if (ev.t < 3 && ev.t > .5 && !ev.quiet) shakeAt(w, ev.wx, ev.wy, 4);
  };

  // ================================================================ LUCKY SPOTLIGHT
  SETUP.spotlight = function (ev) {
    ev.spots = []; var win = (ev.data && ev.data.winners) || [];
    for (var i = 0; i < 3; i++) ev.spots.push({ a: rnd(0, TAU), r: rnd(220, 520), sp: rnd(.7, 1.1) * (i % 2 ? 1 : -1), lock: 10 + i * 3, who: win[i] != null ? win[i] : (i === 0 ? 'me' : null), x: ev.x, y: ev.y });
  };
  function whoPos(id) { var w = W(); if (id === 'me' || (C2.net && id === C2.net.myId)) return w.me; return w.others && w.others[id]; }
  UPDATE.spotlight = function (ev, dt, w) {
    ev.spots.forEach(function (s, i) {
      var tgt = null;
      if (ev.t >= s.lock && s.who != null) tgt = whoPos(s.who);
      var wx = ev.x + Math.cos(ev.t * s.sp + s.a) * s.r, wy = ev.y + Math.sin(ev.t * s.sp * 1.3 + s.a) * s.r * .6;
      if (ev.t > s.lock - 2 && s.who != null) { var tp = whoPos(s.who); if (tp) { var k = ease((ev.t - (s.lock - 2)) / 2); wx = wx + (tp.x - wx) * k; wy = wy + (tp.y - wy) * k; } }
      if (tgt) { wx = tgt.x; wy = tgt.y; }
      s.x += (wx - s.x) * Math.min(1, dt * 6); s.y += (wy - s.y) * Math.min(1, dt * 6);
      if (ev.t >= s.lock && !s.locked) { s.locked = true; if (!ev.quiet && s.who != null) { confettiP(ev, s.x, s.y, 80); sparks(ev, s.x, s.y, 60, 50, ['#fff', '#ffe066', '#ff4fd8'], 420, 1.2); shakeAt(w, s.x, s.y, 8); var mine = s.who === 'me' || (C2.net && s.who === C2.net.myId); var who = whoPos(s.who); if (U()) { if (mine) U().toast('THE SPOTLIGHT PICKED YOU! 1,000,000 Scrolls at the end.', 'good'); else if (who) U().chat('SPOTLIGHT', (who.nick || 'Someone') + ' is in the spotlight!', '#f1faee', true); } } }
    });
  };

  // ================================================================ FIREWORKS FINALE
  var FWC = [['#ff4d6d', '#ffb3c1'], ['#4cc9f0', '#caf0f8'], ['#ffd166', '#fff3c4'], ['#80ed99', '#d8f3dc'], ['#c77dff', '#e0aaff'], ['#ff9f1c', '#ffd8a8']];
  SETUP.fireworks = function (ev) {
    ev.pads = []; for (var i = 0; i < 6; i++) { var s = spotNear(ev.x, ev.y, 800, 480); if (s) ev.pads.push(s); }
    if (!ev.pads.length) ev.pads.push({ x: ev.x, y: ev.y });
    ev.shots = [];
    for (var j = 0; j < 46; j++) { var tl = j < 34 ? 2 + j * .68 : 25.2 + (j - 34) * .34, pad = ev.pads[j % ev.pads.length]; ev.shots.push({ pad: pad, tl: tl, fl: rnd(1, 1.4), h: rnd(380, 560), dx: rnd(-120, 120), type: pick(['peony', 'peony', 'ring', 'willow', 'crossette']), col: pick(FWC), star: j % 4 === 1 }); }
    ev.shots.forEach(function (sh, i) { if (sh.star) { var s = spotNear(sh.pad.x + sh.dx, sh.pad.y, 140, 90, 8) || sh.pad; pk(ev, s.x, s.y, 'a', sh.tl + sh.fl + 1.4, { star: true, sh: i, until: sh.tl + sh.fl + 10 }); } });
  };
  UPDATE.fireworks = function (ev, dt, w) {
    ev.shots.forEach(function (sh) {
      var tb = sh.tl + sh.fl, x = sh.pad.x + sh.dx;
      if (!sh.up && ev.t >= sh.tl) { sh.up = true; }
      if (sh.up && !sh.boom && ev.t < tb && !ev.quiet && Math.random() < dt * 50) { var p = (ev.t - sh.tl) / sh.fl; puff(ev, { k: 'ember', x: sh.pad.x + sh.dx * p + rnd(-3, 3), y: sh.pad.y, z: sh.h * (1 - Math.pow(1 - p, 2)) - 10, vx: rnd(-20, 20), vy: 0, vz: rnd(-40, 0), g: 80, life: .5, max: .5, col: '#ffe8b0', s: rnd(1.5, 2.6) }); }
      if (!sh.boom && ev.t >= tb) {
        sh.boom = true; if (ev.quiet) return;
        var c0 = sh.col[0], c1 = sh.col[1], z = sh.h, n = sh.type === 'ring' ? 46 : 70;
        for (var i = 0; i < n; i++) {
          var a = i / n * TAU, e = sh.type === 'ring' ? 0 : Math.acos(rnd(-1, 1)) - Math.PI / 2, sp = sh.type === 'willow' ? rnd(140, 190) : rnd(230, 300);
          puff(ev, { k: 'spark', x: x, y: sh.pad.y, z: z, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(a) * Math.cos(e) * sp * .5, vz: Math.sin(e) * sp, g: sh.type === 'willow' ? 90 : 150, drag: sh.type === 'willow' ? .6 : 1.1, life: sh.type === 'willow' ? rnd(2, 2.8) : rnd(1.2, 1.7), max: 2.6, col: i % 3 ? c0 : c1, s: rnd(2, 3.2), trail: true });
        }
        if (sh.type === 'crossette') for (var k = 0; k < 4; k++) puff(ev, { k: 'spark', x: x, y: sh.pad.y, z: z, vx: Math.cos(k / 4 * TAU) * 200, vy: Math.sin(k / 4 * TAU) * 100, vz: 40, g: 120, life: 1.4, max: 1.4, col: '#fff', s: 3.4, trail: true });
        ev.bursts = (ev.bursts || []); ev.bursts.push({ x: x, y: sh.pad.y, z: z, t0: ev.t, col: c0 });
        shakeAt(w, x, sh.pad.y, 3);
      }
    });
    if (ev.bursts) ev.bursts = ev.bursts.filter(function (b) { return ev.t - b.t0 < .6; });
    pickups(ev, w, 50);
  };

  // ================================================================ every new event: particles and pop labels
  var _upd = E.update;
  E.update = function (dt) {
    _upd(dt);
    E.list.forEach(function (ev) { if (SETUP[ev.kind]) stepP(ev, dt); });
    // the room gets darker for some shows
    var m = C2.render.ambientMul == null ? 1 : C2.render.ambientMul;
    E.list.forEach(function (ev) {
      var f = fade(ev, 1.5, 1.8);
      if (ev.kind === 'spotlight') m = Math.min(m, 1 - .82 * f);
      if (ev.kind === 'fireworks') m = Math.min(m, 1 - .62 * f);
      if (ev.kind === 'meteor') m = Math.min(m, 1 - .42 * f);
      if (ev.kind === 'winter') m = Math.min(m, 1 - .18 * f);
      if (ev.kind === 'boss' && !ev.down) m = Math.min(m, 1 - .38 * f);
    });
    C2.render.ambientMul = m;
    if (hitBtn && !E.active('boss')) hitBtn.style.display = 'none';
    var w = W(), want = 1;
    E.list.forEach(function (ev) { var big = { boss: [ev.bossX, ev.bossY, .7], wheel: [ev.wx, ev.wy, .78], winter: ev.tree ? [ev.tree.x, ev.tree.y, .8] : null, dragon: [ev.x, ev.y, .82], fireworks: [ev.x, ev.y, .8], meteor: [ev.x, ev.y, .85] }[ev.kind]; if (big && big[0] != null && near(w, big[0], big[1], 1100)) want = Math.min(want, 1 - (1 - big[2]) * fade(ev, 1.5, 2)); });
    if (want < 1 || E._zoomed) { if (!(C2.reveal && C2.reveal.active)) { w.camZoom = (w.camZoom || 1) + (want - (w.camZoom || 1)) * Math.min(1, dt * 2); E._zoomed = want < 1 || Math.abs(w.camZoom - 1) > .002; if (!E._zoomed) w.camZoom = 1; } }
  };

  // ---------------------------------------------------------------- ground layer
  var _ground = E.drawGround;
  E.drawGround = function (c, t) {
    _ground(c, t);
    E.list.forEach(function (ev) {
      if (!SETUP[ev.kind]) return;
      var f = fade(ev, 1, 1.5);
      c.save();
      if (ev.kind === 'meteor') {
        ev.mets.concat([ev.final]).forEach(function (m) {
          if (!m.hit && ev.t > m.ti - 1.4) { var p = (ev.t - (m.ti - 1.4)) / 1.4, k = ease(p); c.fillStyle = 'rgba(255,60,40,' + (.12 + .25 * k) + ')'; ell(c, m.x, m.y, m.r * (1.8 - .6 * k) + 10, (m.r * (1.8 - .6 * k) + 10) * .45); c.fill(); c.strokeStyle = 'rgba(255,120,80,' + (.5 * k) + ')'; c.lineWidth = 2; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]); }
          if (m.hit) { var age = ev.t - m.ti, cr = m.r * (m.fin ? 1.6 : 1.3); c.globalAlpha = f; c.fillStyle = '#2b1d14'; ell(c, m.x, m.y + 2, cr + 16, (cr + 16) * .44); c.fill(); c.fillStyle = '#140b08'; ell(c, m.x, m.y, cr, cr * .42); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); if (age < 4) { c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(m.x, m.y, 0, m.x, m.y, cr * 1.4); g.addColorStop(0, 'rgba(255,140,50,' + .7 * (1 - age / 4) + ')'); g.addColorStop(1, 'rgba(255,80,30,0)'); c.fillStyle = g; ell(c, m.x, m.y, cr * 1.4, cr * .62); c.fill(); c.globalCompositeOperation = 'source-over'; } c.globalAlpha = 1; }
        });
      }
      if (ev.kind === 'treasure') {
        ev.xs.forEach(function (X, i) {
          if (ev.t < X.t0) return; var o = ev.pks[i], a = Math.min(1, (ev.t - X.t0) / .5) * (o && o.taken ? Math.max(0, 1 - (ev.t - o.tk) / .6) : 1) * f; if (a <= 0) return;
          c.globalAlpha = a; var col = X.gold ? '#ffd23f' : '#d62828', s = 18 * back(Math.min(1, (ev.t - X.t0) / .5));
          c.fillStyle = 'rgba(20,10,4,.28)'; ell(c, X.x, X.y, 34, 14); c.fill();
          c.lineCap = 'round'; c.strokeStyle = OL; c.lineWidth = 11; c.beginPath(); c.moveTo(X.x - s, X.y - s * .45); c.lineTo(X.x + s, X.y + s * .45); c.moveTo(X.x + s, X.y - s * .45); c.lineTo(X.x - s, X.y + s * .45); c.stroke();
          c.strokeStyle = col; c.lineWidth = 6; c.stroke();
          if (X.gold) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,210,63,' + (.25 + .15 * Math.sin(t * 5)) + ')'; ell(c, X.x, X.y, 44, 20); c.fill(); c.globalCompositeOperation = 'source-over'; }
          if (X.dig > 0 && X.open < 0) { c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 6; ell(c, X.x, X.y, 40, 18); c.stroke(); c.strokeStyle = '#ffd166'; c.beginPath(); c.ellipse(X.x, X.y, 40, 18, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, X.dig / 1.4)); c.stroke(); }
          if (X.open >= 0) { c.fillStyle = '#4a2c14'; ell(c, X.x, X.y + 4, 30, 12); c.fill(); }
        });
        c.globalAlpha = 1;
      }
      if (ev.kind === 'tornado' && ev.tx != null) { var g2 = fade(ev, 2.5, 2.5); c.globalAlpha = .5 * g2; for (var r = 0; r < 4; r++) { c.strokeStyle = 'rgba(141,153,174,' + (.5 - r * .1) + ')'; c.lineWidth = 3; c.beginPath(); c.ellipse(ev.tx, ev.ty, 60 + r * 34, (60 + r * 34) * .4, 0, t * (3 - r * .5), t * (3 - r * .5) + 4.2); c.stroke(); } c.globalAlpha = 1; }
      if (ev.kind === 'winter') {
        var sp = Math.min(1, ev.t / 6) * fade(ev, .1, 3);
        c.globalAlpha = .82 * sp; ev.patches.forEach(function (p) { var g = ease((ev.t - p.d * .5) / 2); if (g <= 0) return; c.fillStyle = '#eef6ff'; ell(c, p.x, p.y, p.r * g, p.r * g * .48); c.fill(); });
        c.globalAlpha = .5 * sp; c.fillStyle = '#cfe8ff'; ev.patches.forEach(function (p) { var g = ease((ev.t - p.d * .5) / 2); if (g > 0) { ell(c, p.x - p.r * .2 * g, p.y - p.r * .08 * g, p.r * .45 * g, p.r * .2 * g); c.fill(); } });
        c.globalAlpha = 1;
        if (ev.t > 1.5 && ev.t < 4) { var cr2 = ease((ev.t - 1.5) / .6) * 90; c.fillStyle = '#5a3418'; ell(c, ev.tree.x, ev.tree.y + 4, cr2, cr2 * .4); c.fill(); }
      }
      if (ev.kind === 'boss') {
        if (!ev.landed) { var p3 = Math.min(1, ev.t / 2.2); c.fillStyle = 'rgba(10,0,20,' + (.15 + .4 * p3) + ')'; ell(c, ev.bossX, ev.bossY, 40 + 140 * p3, (40 + 140 * p3) * .4); c.fill(); }
        else { c.fillStyle = '#2a1a2e'; ell(c, ev.bossX, ev.bossY + 6, 170, 62); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); for (var k = 0; k < 10; k++) { var a2 = k / 10 * TAU; c.strokeStyle = '#140b18'; c.lineWidth = 3; c.beginPath(); c.moveTo(ev.bossX + Math.cos(a2) * 120, ev.bossY + Math.sin(a2) * 44); c.lineTo(ev.bossX + Math.cos(a2 + .1) * 230, ev.bossY + Math.sin(a2 + .1) * 92); c.stroke(); } }
        ev.slams.forEach(function (s) { var q = Math.min(1, (ev.t - s.t0) / 1.1); c.fillStyle = 'rgba(255,40,70,' + (.12 + .22 * q) + ')'; ell(c, ev.bossX, ev.bossY, 560 * q, 560 * q * .42); c.fill(); c.strokeStyle = 'rgba(255,80,100,.9)'; c.lineWidth = 3; ell(c, ev.bossX, ev.bossY, 560, 560 * .42); c.setLineDash([12, 8]); c.stroke(); c.setLineDash([]); });
      }
      if (ev.kind === 'wheel') { var up = ease(Math.min(1, ev.t / 2.6)); c.fillStyle = '#3a2212'; ell(c, ev.wx, ev.wy + 10, 150 * up + 10, (150 * up + 10) * .38); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); }
      if (ev.kind === 'dragon') { (ev.pks || []).forEach(function (o) { if (ev.t > o.td && ev.t < o.t0 && !o.taken) { var q = (ev.t - o.td) / (o.t0 - o.td); c.fillStyle = 'rgba(10,0,10,' + (.3 * q) + ')'; ell(c, o.x, o.y, 8 + 10 * q, 4 + 4 * q); c.fill(); } }); }
      if (ev.kind === 'spotlight') ev.spots.forEach(function (s) { c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, 110); g.addColorStop(0, 'rgba(255,250,225,.55)'); g.addColorStop(1, 'rgba(255,250,225,0)'); c.fillStyle = g; ell(c, s.x, s.y, 110, 50); c.fill(); c.restore(); });
      c.restore();
    });
  };

  // ---------------------------------------------------------------- standing things (sorted with props and people)
  var _ents = E.entities;
  E.entities = function () {
    var out = _ents();
    E.list.forEach(function (ev) {
      if (!SETUP[ev.kind]) return;
      (ev.pks || []).forEach(function (o) {
        var st0 = o.env ? o.td : o.star ? ev.shots[o.sh].tl + ev.shots[o.sh].fl : o.t0;
        if (ev.t < st0) return;
        if (o.taken && ev.t - o.tk > .5) return;
        if (o.until != null && ev.t > o.until + .6 && !o.taken) return;
        if (o.ready === 9999 && !o.chest) return;
        if (o.chest && ev.xs[o.xi].open < 0) return;
        out.push({ y: o.y, draw: function (c, t) { drawPk(c, ev, o, t); } });
      });
      if (ev.kind === 'meteor') out.push({ y: 1e9, draw: function (c, t) { drawMeteors(c, ev, t); } });
      if (ev.kind === 'tornado' && ev.tx != null) out.push({ y: ev.ty + 4, draw: function (c, t) { drawTornado(c, ev, t); } });
      if (ev.kind === 'dragon') dragonEnts(ev, out);
      if (ev.kind === 'winter') { out.push({ y: ev.tree.y, draw: function (c, t) { drawTree(c, ev, t); } }); ev.snowmen.forEach(function (s) { if (ev.t > s.t0) out.push({ y: s.y, draw: function (c, t) { drawSnowman(c, ev, s, t); } }); }); }
      if (ev.kind === 'boss') out.push({ y: ev.bossY + 2, draw: function (c, t) { drawBoss(c, ev, t); } });
      if (ev.kind === 'wheel') out.push({ y: ev.wy + 12, draw: function (c, t) { drawWheel(c, ev, t); } });
      if (ev.kind === 'treasure') out.push({ y: ev.clone.y, draw: function (c, t) { drawPirate(c, ev, t); } });
      if (ev.kind === 'fireworks') ev.pads.forEach(function (p) { out.push({ y: p.y, draw: function (c) { drawPad(c, p); } }); });
      out.push({ y: 2e9, draw: function (c) { drawP(c, ev, 'solid'); } });
    });
    return out;
  };

  function drawPk(c, ev, o, t) {
    var al = o.taken ? Math.max(0, 1 - (ev.t - o.tk) / .5) : o.until != null && ev.t > o.until - 1.5 ? Math.max(0, (o.until + .6 - ev.t) / 2.1) * (.6 + .4 * Math.sin(t * 20)) : 1;
    var lift = o.taken ? (ev.t - o.tk) * 120 : 0, x = o.x, y = o.y - lift;
    c.save(); c.globalAlpha = Math.max(0, Math.min(1, al));
    if (o.crystal) {
      var big = o.tier === 'b', s = big ? 1.6 : 1, pop = back(Math.min(1, (ev.t - o.t0) / .4)), bob = Math.sin(t * 3 + o.ph) * 3;
      c.fillStyle = 'rgba(8,4,22,.35)'; ell(c, x, o.y + 2, 14 * s, 5 * s); c.fill();
      c.save(); c.translate(x, y - 8 * s + bob); c.scale(s * pop, s * pop);
      var col = big ? ['#ffe066', '#ffb703', '#fff6c8'] : ['#7df9ff', '#4cc9f0', '#e0fbff'];
      [[-8, 4, .7], [7, 5, .75], [0, 0, 1]].forEach(function (q) { c.save(); c.translate(q[0], q[1]); c.scale(q[2], q[2]); c.beginPath(); c.moveTo(0, -26); c.lineTo(8, -8); c.lineTo(5, 6); c.lineTo(-5, 6); c.lineTo(-8, -8); c.closePath(); c.fillStyle = col[1]; c.fill(); c.strokeStyle = OL; c.lineWidth = 2.2; c.stroke(); c.beginPath(); c.moveTo(0, -26); c.lineTo(2, -6); c.lineTo(-5, 6); c.lineTo(-8, -8); c.closePath(); c.fillStyle = col[0]; c.fill(); c.fillStyle = col[2]; c.beginPath(); c.moveTo(-1, -20); c.lineTo(-5, -9); c.lineTo(-2, -9); c.fill(); c.restore(); });
      c.restore();
    } else if (o.chest) {
      var X = ev.xs[o.xi], gold = o.tier === 'b', rise = ease(Math.min(1, (ev.t - X.open) / .6)), lid = ease(Math.min(1, Math.max(0, (ev.t - X.open - .5) / .4)));
      c.save(); c.beginPath(); c.rect(x - 40, y - 80, 80, 80); c.clip();
      c.translate(x, y + (1 - rise) * 40);
      c.fillStyle = gold ? '#b8860b' : '#7a4a22'; c.strokeStyle = OL; c.lineWidth = 2.5; c.fillRect(-22, -24, 44, 24); c.strokeRect(-22, -24, 44, 24);
      c.fillStyle = gold ? '#ffd23f' : '#c9a227'; c.fillRect(-22, -14, 44, 4); c.fillRect(-3, -24, 6, 24); c.strokeRect(-3, -24, 6, 24);
      c.save(); c.translate(0, -24); c.rotate(-lid * 1.1); c.beginPath(); c.moveTo(-22, 0); c.lineTo(22, 0); c.quadraticCurveTo(22, -16, 0, -16); c.quadraticCurveTo(-22, -16, -22, 0); c.closePath(); c.fillStyle = gold ? '#daa520' : '#8a5a2b'; c.fill(); c.stroke(); c.restore();
      if (lid > .2) { c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(0, -30, 0, 0, -30, 50); g.addColorStop(0, 'rgba(255,220,120,' + .8 * lid + ')'); g.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = g; c.fillRect(-50, -80, 100, 80); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#ffd166'; for (var i = 0; i < 6; i++) { ell(c, -12 + i * 5, -25 - (i % 2) * 3, 4, 3); c.fill(); } }
      c.restore();
    } else if (o.balloon) {
      var z = balloonZ(ev, o), sway = Math.sin(t * 1.6 + o.ph) * 6, bx = x + sway + (ev.t - o.t0 < 3.2 ? o.drift * (1 - (ev.t - o.t0) / 3.2) : 0), by = o.y - z;
      if (!o.taken) {
        c.fillStyle = 'rgba(8,4,22,' + (.12 + .25 * (1 - Math.min(1, z / 700))) + ')'; ell(c, x, o.y, 12, 5); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(bx, by + 22); c.quadraticCurveTo(bx + 6, by + 40, bx - 2, by + 58); c.stroke();
        var gold2 = o.tier === 'b', s2 = gold2 ? 1.3 : 1;
        c.save(); c.translate(bx, by); c.scale(s2, s2);
        c.beginPath(); c.ellipse(0, 0, 17, 21, 0, 0, TAU); c.fillStyle = o.col; c.fill(); c.strokeStyle = OL; c.lineWidth = 2.4; c.stroke();
        c.beginPath(); c.moveTo(-4, 20); c.lineTo(4, 20); c.lineTo(0, 25); c.closePath(); c.fillStyle = o.col; c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,.55)'; ell(c, -6, -8, 4.5, 7); c.fill();
        if (gold2) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,230,120,' + (.3 + .2 * Math.sin(t * 6)) + ')'; ell(c, 0, 0, 28, 32); c.fill(); }
        c.restore();
      }
    } else if (o.env) {
      var fall = Math.min(1, (ev.t - o.td) / (o.t0 - o.td || 1)), ex = o.sx + (o.x - o.sx) * fall, ey = (o.sy + (o.y - o.sy) * fall) - (ev.t < o.t0 ? Math.sin(fall * Math.PI) * 120 + 60 * (1 - fall) : 0) - lift;
      if (ev.t < o.td) { c.restore(); return; }
      c.fillStyle = 'rgba(8,4,22,.3)'; ell(c, o.x, o.y + 2, 11, 4); c.fill();
      c.save(); c.translate(ex, ey - 12 + (ev.t >= o.t0 ? Math.sin(t * 3 + o.ph) * 2 : 0)); c.rotate(ev.t < o.t0 ? fall * 6 : Math.sin(t * 2 + o.ph) * .08); var gd = o.tier === 'b', sc = gd ? 1.4 : 1; c.scale(sc, sc);
      c.fillStyle = gd ? '#ffd23f' : '#d90429'; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.rect(-9, -12, 18, 24); c.fill(); c.stroke();
      c.fillStyle = gd ? '#e63946' : '#ffd166'; c.beginPath(); c.moveTo(-9, -12); c.lineTo(0, -4); c.lineTo(9, -12); c.closePath(); c.fill(); c.stroke(); ell(c, 0, 3, 4, 4); c.fill(); c.stroke();
      c.restore();
    } else if (o.gift) {
      var popIn = back(Math.min(1, (ev.t - o.t0) / .45)), s3 = (o.big ? 1.9 : 1) * popIn, gz = 0;
      c.fillStyle = 'rgba(8,4,22,.32)'; ell(c, x, o.y + 2, 18 * s3, 6 * s3); c.fill();
      c.save(); c.translate(x, y - gz); c.scale(s3, s3);
      c.fillStyle = o.col; c.strokeStyle = OL; c.lineWidth = 2.2; c.fillRect(-14, -26, 28, 26); c.strokeRect(-14, -26, 28, 26);
      c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(4, -26, 10, 26);
      c.fillStyle = o.col; c.fillRect(-16, -32, 32, 8); c.strokeRect(-16, -32, 32, 8);
      c.fillStyle = o.rib; c.fillRect(-3, -32, 6, 32); c.strokeRect(-3, -32, 6, 32);
      c.beginPath(); c.ellipse(-7, -36, 7, 4, -.5, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.ellipse(7, -36, 7, 4, .5, 0, TAU); c.fill(); c.stroke();
      if (o.big) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,220,100,' + (.25 + .15 * Math.sin(t * 5)) + ')'; ell(c, 0, -16, 34, 30); c.fill(); }
      c.restore();
    } else if (o.star) {
      var sh = ev.shots[o.sh], fallP = Math.min(1, (ev.t - (sh.tl + sh.fl)) / 1.4), sx = sh.pad.x + sh.dx, sz = sh.h * (1 - ease(fallP));
      var px = sx + (o.x - sx) * ease(fallP), py = (sh.pad.y + (o.y - sh.pad.y) * ease(fallP)) - sz - lift;
      c.save(); c.translate(px, py - 12 + (fallP >= 1 ? Math.sin(t * 3 + o.ph) * 3 : 0)); c.rotate(t * 1.5 + o.ph);
      c.globalCompositeOperation = 'lighter'; var g3 = c.createRadialGradient(0, 0, 0, 0, 0, 26); g3.addColorStop(0, 'rgba(255,230,140,.8)'); g3.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = g3; ell(c, 0, 0, 26, 26); c.fill(); c.globalCompositeOperation = 'source-over';
      c.beginPath(); for (var i2 = 0; i2 < 10; i2++) { var rr = i2 % 2 ? 5 : 12, a3 = i2 / 10 * TAU - Math.PI / 2; c.lineTo(Math.cos(a3) * rr, Math.sin(a3) * rr); } c.closePath(); c.fillStyle = '#ffd166'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
      c.restore();
      if (fallP >= 1) { c.fillStyle = 'rgba(8,4,22,.3)'; ell(c, o.x, o.y + 2, 10, 4); c.fill(); }
    }
    c.restore();
  }

  function drawMeteors(c, ev, t) {
    ev.mets.concat([ev.final]).forEach(function (m) {
      if (m.hit || ev.t < m.ti - 1.2) return;
      var p = (ev.t - (m.ti - 1.2)) / 1.2, hx = m.x + m.dx * (1 - p), hy = m.y - 900 * (1 - p), r = m.r * (m.fin ? 1.4 : 1);
      c.save(); c.globalCompositeOperation = 'lighter';
      var tx = hx + m.dx * .35, ty = hy - 900 * .35;
      var g = c.createLinearGradient(hx, hy, tx, ty); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(.25, 'rgba(255,150,60,.7)'); g.addColorStop(1, 'rgba(255,60,30,0)');
      var nx = -(ty - hy), ny = tx - hx, nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      c.fillStyle = g; c.beginPath(); c.moveTo(hx + nx * r, hy + ny * r); c.lineTo(tx, ty); c.lineTo(hx - nx * r, hy - ny * r); c.closePath(); c.fill();
      var gl = c.createRadialGradient(hx, hy, 0, hx, hy, r * 2.6); gl.addColorStop(0, 'rgba(255,220,140,.9)'); gl.addColorStop(1, 'rgba(255,100,40,0)'); c.fillStyle = gl; ell(c, hx, hy, r * 2.6, r * 2.6); c.fill();
      c.restore();
      c.save(); c.translate(hx, hy); c.rotate(t * 4);
      c.beginPath(); for (var i = 0; i < 9; i++) { var a = i / 9 * TAU, rr = r * (.8 + ((i * 37) % 5) / 14); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath();
      c.fillStyle = m.big || m.fin ? '#ffb703' : '#6d4c41'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
      c.fillStyle = 'rgba(255,200,120,.6)'; ell(c, -r * .3, -r * .3, r * .3, r * .22); c.fill();
      c.restore();
    });
  }
  function drawTornado(c, ev, t) {
    var g = fade(ev, 2.5, 2.5); if (g <= 0) return;
    var x = ev.tx, y = ev.ty, H = 520 * g, layers = 22;
    c.save();
    for (var i = layers; i >= 0; i--) {
      var h = i / layers, wob = Math.sin(t * 2.2 + h * 5) * 30 * h, rx = (26 + 150 * Math.pow(h, 1.4)) * g, cy = y - h * H, cx = x + wob;
      c.globalAlpha = (.18 + .22 * (1 - h)) * g; c.fillStyle = i % 2 ? '#a7b4c8' : '#8d99ae'; ell(c, cx, cy, rx, rx * .32); c.fill();
      c.globalAlpha = .35 * g; c.strokeStyle = '#e5ecf6'; c.lineWidth = 2; c.beginPath(); c.ellipse(cx, cy, rx, rx * .32, 0, t * 6 + h * 9, t * 6 + h * 9 + 2.2); c.stroke();
    }
    c.globalAlpha = 1;
    ev.debris.forEach(function (d) { var h = (d.h + t * .12) % 1, a = d.a + t * d.sp, rx = (26 + 150 * Math.pow(h, 1.4)) * g * d.r, cx = x + Math.sin(t * 2.2 + h * 5) * 30 * h + Math.cos(a) * rx, cy = y - h * H + Math.sin(a) * rx * .32; if (d.scroll && E.drawScroll) E.drawScroll(c, cx, cy, .9, a, g, false); else { c.fillStyle = Math.sin(a) > 0 ? '#ffd166' : '#5c677d'; c.save(); c.translate(cx, cy); c.rotate(a * 2); c.fillRect(-4, -2, 8, 4); c.restore(); } });
    if (ev.inT) bubble(c, W().me.x, W().me.y - 80, 'WHOOOSH!', 1);
    c.restore();
  }
  function dragonEnts(ev, out) {
    var g = fade(ev, 1.5, 2.5); if (g <= 0) return;
    var N = 24;
    for (var i = N; i >= 0; i--) (function (i) {
      var p = dragonPos(ev, ev.t, i), q = dragonPos(ev, ev.t, i + .3), ang = Math.atan2(p.y - q.y, p.x - q.x), bob = Math.sin(ev.t * 6 - i * .55) * 18;
      out.push({ y: p.y, draw: function (c, t) {
        c.save(); c.globalAlpha = g;
        if (i % 4 === 2 && A()) { A().drawGim(c, p.x, p.y + 4, { body: ['#e63946', '#ffd166', '#2a9d8f'][i % 3], hat: 'party' }, { t: t + i, dir: Math.abs(Math.cos(ang)) > .7 ? (Math.cos(ang) < 0 ? 1 : 2) : (Math.sin(ang) < 0 ? 3 : 0), moving: true, walk: t * 12 + i, scale: .95 }); c.strokeStyle = '#6d4c41'; c.lineWidth = 4; c.beginPath(); c.moveTo(p.x + 8, p.y - 30); c.lineTo(p.x + 8, p.y - 70 - bob); c.stroke(); }
        var z = 82 + bob, by = p.y - z;
        c.fillStyle = 'rgba(8,4,22,.18)'; ell(c, p.x, p.y + 2, 26, 8); c.fill();
        if (i === 0) drawDragonHead(c, p.x, by, ang, t);
        else {
          var r = 26 - i * .55;
          c.fillStyle = i % 2 ? '#d90429' : '#e63946'; ell(c, p.x, by, r, r * .85); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.6; c.stroke();
          c.fillStyle = '#ffd166'; ell(c, p.x, by + r * .35, r * .65, r * .32); c.fill();
          c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(p.x - 6, by - r * .8); c.lineTo(p.x, by - r * 1.35); c.lineTo(p.x + 6, by - r * .8); c.closePath(); c.fill(); c.stroke();
          if (i === N) { c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(p.x, by); c.lineTo(p.x - Math.cos(ang) * 40 - 12, by - Math.sin(ang) * 40 - 14); c.lineTo(p.x - Math.cos(ang) * 40 + 12, by - Math.sin(ang) * 40 + 10); c.closePath(); c.fill(); c.stroke(); }
        }
        c.restore();
      } });
    })(i);
  }
  function drawDragonHead(c, x, y, ang, t) {
    var f = Math.cos(ang) < 0 ? -1 : 1;
    c.save(); c.translate(x, y); c.scale(f * 1.25, 1.25);
    c.fillStyle = '#e63946'; c.strokeStyle = OL; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-26, -18); c.quadraticCurveTo(10, -34, 34, -14); c.quadraticCurveTo(48, -8, 46, 4); c.lineTo(20, 8); c.quadraticCurveTo(-10, 20, -26, 14); c.closePath(); c.fill(); c.stroke();
    var jaw = Math.max(0, Math.sin(t * 5)) * 8; c.fillStyle = '#b5172b'; c.beginPath(); c.moveTo(-8, 10); c.lineTo(44, 6 + jaw); c.quadraticCurveTo(30, 22 + jaw, -10, 20); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(18 + i * 7, 7); c.lineTo(21 + i * 7, 12); c.lineTo(24 + i * 7, 7); c.fill(); }
    c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(-14, -22); c.lineTo(-34, -48); c.lineTo(-4, -26); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(0, -27); c.lineTo(-10, -56); c.lineTo(10, -28); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#fff'; ell(c, 14, -14, 8, 7); c.fill(); c.stroke(); c.fillStyle = OL; ell(c, 16, -14, 3.5, 4.5); c.fill();
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(40, 0); c.quadraticCurveTo(60, -10 + Math.sin(t * 4) * 8, 74, 4); c.moveTo(40, 4); c.quadraticCurveTo(58, 18 + Math.sin(t * 4 + 1) * 8, 70, 26); c.stroke();
    c.fillStyle = '#ffd166'; for (var k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-26 + k * 4, 12 + k); c.lineTo(-40 - k * 2, 18 + k * 5); c.lineTo(-22 + k * 4, 16 + k); c.fill(); }
    c.restore();
  }
  function drawTree(c, ev, t) {
    var x = ev.tree.x, y = ev.tree.y, up = ev.t < 1.5 ? 0 : back(Math.min(1, (ev.t - 1.5) / 2.2)), out = ev.t > ev.dur - 2.5 ? ease((ev.t - (ev.dur - 2.5)) / 2.2) : 0, s = up * (1 - out); if (s <= .02) return;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(8,4,22,.35)'; ell(c, 0, 4, 130, 34); c.fill();
    c.fillStyle = '#6d4c41'; c.fillRect(-16, -40, 32, 40); c.strokeStyle = OL; c.lineWidth = 3; c.strokeRect(-16, -40, 32, 40);
    var tiers = [[0, 150, 120], [-90, 125, 115], [-180, 98, 105], [-262, 70, 95]];
    tiers.forEach(function (q, i) {
      var by = -30 + q[0], w = q[1], h = q[2];
      c.beginPath(); c.moveTo(-w, by); for (var k = 0; k <= 6; k++) c.quadraticCurveTo(-w + (k + .5) * w / 3, by + 14, -w + (k + 1) * w / 3, by); c.lineTo(0, by - h); c.closePath();
      c.fillStyle = i % 2 ? '#2d6a4f' : '#1b4332'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.moveTo(-w * .35, by - h * .62); c.quadraticCurveTo(0, by - h * .78, w * .35, by - h * .62); c.quadraticCurveTo(0, by - h * .7, -w * .35, by - h * .62); c.fill();
    });
    c.strokeStyle = '#ffd166'; c.lineWidth = 2.5; for (var g = 0; g < 4; g++) { var gy = -60 - g * 80, gw = 120 - g * 24; c.beginPath(); c.moveTo(-gw, gy); c.quadraticCurveTo(0, gy + 34, gw, gy - 10); c.stroke(); }
    var cols = ['#e63946', '#4cc9f0', '#ffd166', '#c77dff', '#80ed99'];
    for (var k2 = 0; k2 < 26; k2++) { var a = (k2 * 2.39) % 1, lvl = k2 / 26, oy = -50 - lvl * 300, ow = (1 - lvl * .82) * 125, ox = (a * 2 - 1) * ow * .85, on = Math.sin(t * 5 + k2) > -.2; c.fillStyle = cols[k2 % 5]; ell(c, ox, oy, 6, 6); c.fill(); c.strokeStyle = OL; c.lineWidth = 1.6; c.stroke(); if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = cols[k2 % 5] + '66'; ell(c, ox, oy, 14, 14); c.fill(); c.restore(); } }
    c.save(); c.translate(0, -372); c.rotate(Math.sin(t * 1.5) * .08); c.beginPath(); for (var i2 = 0; i2 < 10; i2++) { var rr = i2 % 2 ? 11 : 26, a2 = i2 / 10 * TAU - Math.PI / 2; c.lineTo(Math.cos(a2) * rr, Math.sin(a2) * rr); } c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
    c.globalCompositeOperation = 'lighter'; var gl = c.createRadialGradient(0, 0, 0, 0, 0, 80); gl.addColorStop(0, 'rgba(255,230,120,.8)'); gl.addColorStop(1, 'rgba(255,200,80,0)'); c.fillStyle = gl; ell(c, 0, 0, 80, 80); c.fill(); c.restore();
    c.restore();
  }
  function drawSnowman(c, ev, s, t) {
    var up = back(Math.min(1, (ev.t - s.t0) / .6)) * (ev.t > ev.dur - 2 ? Math.max(0, (ev.dur - ev.t) / 2) : 1); if (up <= .02) return;
    c.save(); c.translate(s.x, s.y); c.scale(up, up);
    c.fillStyle = 'rgba(8,4,22,.3)'; ell(c, 0, 2, 26, 8); c.fill();
    c.strokeStyle = OL; c.lineWidth = 2.6; c.fillStyle = '#f8fbff';
    ell(c, 0, -20, 24, 22); c.fill(); c.stroke(); ell(c, 0, -54, 18, 17); c.fill(); c.stroke(); ell(c, 0, -80, 13, 12); c.fill(); c.stroke();
    c.fillStyle = OL; ell(c, -4, -83, 2, 2); c.fill(); ell(c, 4, -83, 2, 2); c.fill(); ell(c, 0, -56, 2.2, 2.2); c.fill(); ell(c, 0, -46, 2.2, 2.2); c.fill();
    c.fillStyle = '#f77f00'; c.beginPath(); c.moveTo(0, -79); c.lineTo(12, -77); c.lineTo(0, -75); c.fill();
    c.fillStyle = '#e63946'; c.fillRect(-14, -70, 28, 5);
    if (s.hat) { c.fillStyle = '#1b1636'; c.fillRect(-12, -94, 24, 4); c.fillRect(-8, -108, 16, 14); }
    c.strokeStyle = '#6d4c41'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-16, -56); c.lineTo(-32, -66 + Math.sin(t * 3 + s.x) * 5); c.moveTo(16, -56); c.lineTo(32, -66); c.stroke();
    c.restore();
  }
  function drawBoss(c, ev, t) {
    var a = A(); if (!a) return;
    var land = 2.2, z = ev.t < land ? 1400 * Math.pow(1 - ev.t / land, 2) : 0;
    var out = ev.down ? Math.min(1, (ev.t - ev.down) / 3) : ev.t > ev.dur - 3 ? Math.min(1, (ev.t - (ev.dur - 3)) / 2.4) : 0;
    var s = 3.5, hurt = ev.hitT && ev.t - ev.hitT < .12;
    c.save();
    var slam = ev.slams.length ? Math.min(1, (ev.t - ev.slams[0].t0) / 1.1) : 0, jump = slam < 1 && ev.slams.length ? Math.sin(slam * Math.PI) * 120 : 0;
    var look = { body: '#5a189a', skin: 'gim', hat: 'crown', acc: 'shades' };
    if (ev.down) { c.globalAlpha = 1 - out; c.translate(ev.bossX, ev.bossY); c.rotate(out * 1.4); c.translate(-ev.bossX, -ev.bossY); }
    else if (out > 0) { z += out * 1600; }
    c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(ev.bossX, ev.bossY - 105 - z - jump, 0, ev.bossX, ev.bossY - 105 - z - jump, 260); g.addColorStop(0, 'rgba(157,78,221,.45)'); g.addColorStop(1, 'rgba(157,78,221,0)'); c.fillStyle = g; ell(c, ev.bossX, ev.bossY - 105 - z - jump, 260, 260); c.fill(); c.globalCompositeOperation = 'source-over';
    a.drawGim(c, ev.bossX + (hurt ? rnd(-5, 5) : 0), ev.bossY - z - jump, look, { t: t, dir: 0, scale: s, dance: false, shadow: z < 40, moving: slam > 0 && slam < 1 });
    if (hurt) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,80,100,.35)'; ell(c, ev.bossX, ev.bossY - 85 - z - jump, 95, 115); c.fill(); c.globalCompositeOperation = 'source-over'; }
    c.fillStyle = '#ff1744'; c.globalCompositeOperation = 'lighter'; ell(c, ev.bossX - 20, ev.bossY - 133 - z - jump, 7, 4); c.fill(); ell(c, ev.bossX + 20, ev.bossY - 133 - z - jump, 7, 4); c.fill(); c.globalCompositeOperation = 'source-over';
    c.restore();
    if (false) {
      var bw = 280, bx0 = ev.bossX - bw / 2, byy = ev.bossY - 262 - jump, p = Math.max(0, ev.hp / ev.max);
      c.fillStyle = 'rgba(10,4,22,.75)'; c.beginPath(); if (c.roundRect) c.roundRect(bx0 - 6, byy - 28, bw + 12, 46, 12); else c.rect(bx0 - 6, byy - 28, bw + 12, 46); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
      c.font = '800 13px Fredoka, system-ui, sans-serif'; c.fillStyle = '#e0aaff'; c.textAlign = 'left'; c.fillText('KING BUST', bx0, byy - 10); c.textAlign = 'right'; c.fillStyle = '#fff'; c.fillText(Math.ceil(ev.hp) + ' / ' + ev.max, bx0 + bw, byy - 10);
      c.fillStyle = '#2b0f3a'; c.fillRect(bx0, byy - 4, bw, 14); var gr = c.createLinearGradient(bx0, 0, bx0 + bw, 0); gr.addColorStop(0, '#ff1744'); gr.addColorStop(1, '#c77dff'); c.fillStyle = gr; c.fillRect(bx0, byy - 4, bw * p, 14); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(bx0, byy - 4, bw, 14);
      if (ev.t < land + 4) bubble(c, ev.bossX, ev.bossY - 300, 'BOW BEFORE KING BUST!', 1.4);
      else if (ev.slams.length && slam < .5) bubble(c, ev.bossX, ev.bossY - 300, pick(['GROUND POUND!', 'TREMBLE!', 'MINE! ALL MINE!']), 1.2);
    }
    if (ev.down && ev.t - ev.down < 4) bigText(c, ev.bossX, ev.bossY - 260, 'BOSS DEFEATED!', '#ffd166', back(Math.min(1, (ev.t - ev.down) / .5)), Math.min(1, (4 - (ev.t - ev.down)) / .8));
    if (!ev.down && ev.t > ev.dur - 3 && ev.t < ev.dur - .5) bubble(c, ev.bossX, ev.bossY - 300 - z, 'HAHAHA! TOO SLOW!', 1.3);
  }
  function drawWheel(c, ev, t) {
    var up = back(Math.min(1, ev.t / 2.6)), out = ev.t > ev.dur - 2 ? ease((ev.t - (ev.dur - 2)) / 1.8) : 0, s = up * (1 - out); if (s <= .02) return;
    var x = ev.wx, y = ev.wy, R = 128, cy = y - 165, n = ev.segs.length, ang = wheelAngle(ev);
    c.save(); c.translate(x, y); c.scale(s, s); c.translate(-x, -y);
    c.fillStyle = '#6d4c41'; c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 70, y); c.lineTo(x - 18, cy); c.lineTo(x + 18, cy); c.lineTo(x + 70, y); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#3a2212'; c.fillRect(x - 90, y - 12, 180, 14); c.strokeRect(x - 90, y - 12, 180, 14);
    c.save(); c.translate(x, cy);
    c.fillStyle = '#1b1636'; ell(c, 0, 0, R + 18, R + 18); c.fill();
    for (var i = 0; i < 24; i++) { var a = i / 24 * TAU, on = (Math.floor(t * 8) + i) % 3 === 0 || (ev.landed && Math.floor(t * 6) % 2 === 0); c.fillStyle = on ? '#fff6c8' : '#8a6d1a'; ell(c, Math.cos(a) * (R + 9), Math.sin(a) * (R + 9), 4.5, 4.5); c.fill(); if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,230,140,.5)'; ell(c, Math.cos(a) * (R + 9), Math.sin(a) * (R + 9), 10, 10); c.fill(); c.restore(); } }
    c.rotate(ang);
    for (var k = 0; k < n; k++) {
      var a0 = k / n * TAU, a1 = (k + 1) / n * TAU, v = ev.segs[k], win = ev.landed && k === ev.seg && Math.floor(t * 5) % 2 === 0;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, a0, a1); c.closePath(); c.fillStyle = win ? '#fff' : WCOL[v] || '#4361ee'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
      c.save(); c.rotate((a0 + a1) / 2); c.translate(R * .68, 0); c.rotate(Math.PI / 2); c.font = '800 ' + (v >= 10 ? 24 : 22) + 'px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = OL; c.strokeText('x' + v, 0, 0); c.fillStyle = v === 25 ? '#fff6c8' : '#fff'; c.fillText('x' + v, 0, 0); c.restore();
    }
    c.fillStyle = '#ffd166'; ell(c, 0, 0, 22, 22); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
    c.restore();
    var flap = ev.flap && ev.t - ev.flap < .08 ? -.35 : 0;
    c.save(); c.translate(x, cy - R - 16); c.rotate(flap); c.beginPath(); c.moveTo(-16, -14); c.lineTo(16, -14); c.lineTo(0, 22); c.closePath(); c.fillStyle = '#e63946'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); c.restore();
    c.restore();
    if (ev.landed) { var v2 = ev.segs[ev.seg], p = Math.min(1, (ev.t - ev.landed) / .5); bigText(c, x, cy + 6, 'x' + v2 + '!', v2 >= 10 ? '#ffd23f' : '#fff', back(p) * (v2 >= 10 ? 1.4 : 1.1), Math.min(1, (ev.dur - ev.t) / 1)); }
    else if (ev.t < ev.spin0) bubble(c, x, cy - R - 40, 'Everyone wins what it lands on!', 1.1);
  }
  function drawPirate(c, ev, t) {
    var a = A(); if (!a) return; var s = fade(ev, 1, 1.5); if (s <= 0) return;
    var p = ev.clone, look = JSON.parse(JSON.stringify(ev.look || {})); look.hat = 'pirate';
    c.save(); c.globalAlpha = s;
    a.drawGim(c, p.x, p.y, look, { t: t, dir: 0, scale: 2.8, dance: Math.sin(t * 1.4) > .2, shadow: true });
    c.save(); c.translate(p.x + 70, p.y - 120); c.rotate(Math.sin(t * 2) * .1); c.fillStyle = '#f1e0b0'; c.strokeStyle = OL; c.lineWidth = 2.5; c.fillRect(-30, -22, 60, 44); c.strokeRect(-30, -22, 60, 44); c.strokeStyle = '#d62828'; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, 10); c.quadraticCurveTo(-4, -16, 10, 0); c.stroke(); c.beginPath(); c.moveTo(10, -6); c.lineTo(18, 6); c.moveTo(18, -6); c.lineTo(10, 6); c.stroke(); c.restore();
    var said = ev.t < 4 ? 'ARRR! Treasure be buried here!' : ev.digging && near(W(), ev.digging.x, ev.digging.y, 44) && ev.digging.open < 0 ? 'Dig, matey, DIG!' : ev.t > 20 && ev.t < 24 ? 'The golden X holds the big one!' : null;
    if (said) bubble(c, p.x, p.y - 190, said, 1.1);
    c.restore();
  }
  function drawPad(c, p) { c.fillStyle = '#3a2212'; c.fillRect(p.x - 18, p.y - 8, 36, 10); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(p.x - 18, p.y - 8, 36, 10); for (var i = 0; i < 3; i++) { c.fillStyle = ['#e63946', '#4cc9f0', '#ffd166'][i]; c.fillRect(p.x - 14 + i * 10, p.y - 26, 7, 18); c.strokeRect(p.x - 14 + i * 10, p.y - 26, 7, 18); } }

  // ---------------------------------------------------------------- light
  var _lights = E.lights;
  E.lights = function () {
    var out = _lights(), w = W();
    E.list.forEach(function (ev) {
      if (!SETUP[ev.kind]) return;
      if (ev.kind === 'meteor') { ev.mets.concat([ev.final]).forEach(function (m) { if (!m.hit && ev.t > m.ti - 1.2) { var p = (ev.t - (m.ti - 1.2)) / 1.2; out.push([(m.x + m.dx * (1 - p)) / T, (m.y - 400 * (1 - p)) / T, m.fin ? 10 : 4, '#ffb070']); } else if (m.hit && ev.t - m.ti < 3) out.push([m.x / T, m.y / T, (m.fin ? 12 : 5) * (1 - (ev.t - m.ti) / 3), '#ff8a3d']); }); (ev.pks || []).forEach(function (o) { if (!o.taken && o.ready === 0 && ev.t > o.t0 && ev.t < o.until) out.push([o.x / T, o.y / T, o.tier === 'b' ? 3.4 : 2, o.tier === 'b' ? '#ffe066' : '#7df9ff']); }); }
      if (ev.kind === 'treasure') ev.xs.forEach(function (X) { if (X.open >= 0 && ev.t - X.open < 6) out.push([X.x / T, X.y / T, X.gold ? 4 : 2.6, '#ffd166']); });
      if (ev.kind === 'winter' && ev.t > 3) { out.push([ev.tree.x / T, (ev.tree.y - 300) / T, 6, '#fff1a8']); out.push([ev.tree.x / T, ev.tree.y / T, 5, '#ff8fa3']); }
      if (ev.kind === 'boss' && ev.landed && !ev.down) out.push([ev.bossX / T, ev.bossY / T - 3, 8, '#b06cff']);
      if (ev.kind === 'wheel' && ev.t > 1) out.push([ev.wx / T, (ev.wy - 165) / T, 7, ev.landed ? '#ffe066' : '#ffcf70']);
      if (ev.kind === 'spotlight') ev.spots.forEach(function (s) { out.push([s.x / T, s.y / T, s.locked && s.who != null ? 4.2 : 3.4, '#fffbe6']); });
      if (ev.kind === 'fireworks') { (ev.bursts || []).forEach(function (b) { out.push([b.x / T, (b.y - b.z * .5) / T, 9 * (1 - (ev.t - b.t0) / .6), b.col]); }); (ev.pks || []).forEach(function (o) { if (!o.taken && ev.t > o.t0 && ev.t < o.until) out.push([o.x / T, o.y / T, 1.8, '#ffd166']); }); }
      if (ev.kind === 'dragon') { var h = dragonPos(ev, ev.t, 0); out.push([h.x / T, h.y / T - 2, 5, '#ff6b6b']); }
      if (ev.kind === 'balloons') (ev.pks || []).forEach(function (o) { if (o.tier === 'b' && !o.taken && ev.t > o.t0 && ev.t < o.until) out.push([o.x / T, o.y / T, 2, '#ffe066']); });
    });
    return out;
  };

  // ---------------------------------------------------------------- after lighting: glowing particles, beams, flashes, labels
  var _after = E.drawAfterLight;
  E.drawAfterLight = function (c, t, cam, VW, VH) {
    _after(c, t, cam, VW, VH);
    var w = W();
    E.list.forEach(function (ev) {
      if (!SETUP[ev.kind]) return;
      c.save(); c.globalCompositeOperation = 'lighter'; drawP(c, ev, 'glow'); c.restore();
      if (ev.kind === 'spotlight') {
        ev.spots.forEach(function (s, i) {
          c.save(); c.globalCompositeOperation = 'lighter';
          var top = { x: s.x + (i - 1) * 260, y: s.y - 700 }, g = c.createLinearGradient(top.x, top.y, s.x, s.y); g.addColorStop(0, 'rgba(255,250,220,0)'); g.addColorStop(1, 'rgba(255,250,220,.4)');
          c.fillStyle = g; c.beginPath(); c.moveTo(top.x - 12, top.y); c.lineTo(top.x + 12, top.y); c.lineTo(s.x + 90, s.y); c.lineTo(s.x - 90, s.y); c.closePath(); c.fill(); c.restore();
          if (s.locked && s.who != null) { var who = whoPos(s.who); if (who) bigText(c, who.x, who.y - 110, 'WINNER!', '#ffe066', .55 + .05 * Math.sin(t * 6), Math.min(1, (ev.dur - ev.t))); }
        });
        if (ev.t > 2 && ev.t < 9.5) { var dr = Math.floor(ev.t * 8) % 2; bigText(c, w.me.x, w.me.y - 170, 'Who will it be' + (dr ? '…' : '..'), '#fff', .7, Math.min(1, (ev.t - 2) / .6)); }
      }
      if (ev.kind === 'boss' && ev.landed && !ev.down && ev.t < ev.dur - 3) {
        var dpr = c.canvas.width / VW, bw = Math.min(460, VW - 40), bx0 = (VW - bw) / 2, by0 = VW < 700 ? 128 : 112, p = Math.max(0, ev.hp / ev.max), shake = ev.hitT && ev.t - ev.hitT < .1 ? rnd(-2, 2) : 0;
        c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.translate(shake, 0);
        c.fillStyle = 'rgba(14,6,28,.82)'; c.beginPath(); if (c.roundRect) c.roundRect(bx0 - 10, by0 - 26, bw + 20, 50, 14); else c.rect(bx0 - 10, by0 - 26, bw + 20, 50); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
        c.font = '800 14px Fredoka, system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.fillStyle = '#e0aaff'; c.fillText('👑 KING BUST', bx0, by0 - 8); c.textAlign = 'right'; c.fillStyle = '#fff'; c.fillText(Math.ceil(ev.hp) + ' / ' + ev.max + (ev.myHits ? '   ·   your hits: ' + ev.myHits : ''), bx0 + bw, by0 - 8);
        c.fillStyle = '#2b0f3a'; c.fillRect(bx0, by0, bw, 14); var gr = c.createLinearGradient(bx0, 0, bx0 + bw, 0); gr.addColorStop(0, '#ff1744'); gr.addColorStop(1, '#c77dff'); c.fillStyle = gr; c.fillRect(bx0, by0, bw * p, 14);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(bx0, by0, bw * p, 4); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(bx0, by0, bw, 14);
        if (!ev.canHit && !(ev.myHits > 0 && ev.t - (ev.hitT || 0) < 2)) { c.textAlign = 'center'; c.fillStyle = '#ffd166'; c.font = '700 13px Fredoka, system-ui, sans-serif'; c.fillText('Walk up to the boss and press E (or HIT) to attack', VW / 2, by0 + 36); }
        c.restore();
      }
      if (ev.kind === 'meteor' && ev.flash && ev.t - ev.flash < .7) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,230,190,' + (1 - (ev.t - ev.flash) / .7) * .9 + ')'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
      if (ev.kind === 'meteor' && ev.t > ev.final.ti - 4 && ev.t < ev.final.ti - .3) bigText(c, ev.final.x, ev.final.y - 220, 'INCOMING!', '#ff7b39', .75 + .08 * Math.sin(t * 14), 1);
      if (ev.kind === 'fireworks' && ev.t > 25 && ev.t < 30) bigText(c, ev.x, ev.y - 520, 'GRAND FINALE', '#4cc9f0', .9 + .05 * Math.sin(t * 8), Math.min(1, (30 - ev.t) / .8, (ev.t - 25) / .6));
      if (ev.kind === 'balloons' && ev.pops) { ev.pops = ev.pops.filter(function (p) { return ev.t - p.t0 < .6; }); ev.pops.forEach(function (p) { bigText(c, p.x, p.y - (ev.t - p.t0) * 60, p.gold ? 'GOLD!' : 'POP!', p.gold ? '#ffd23f' : '#fff', .5 + (ev.t - p.t0), 1 - (ev.t - p.t0) / .6); }); }
      if (ev.kind === 'winter' && ev.t > 4 && ev.t < 8) bigText(c, ev.tree.x, ev.tree.y - 470, 'Happy holidays!', '#fff', .8, Math.min(1, (ev.t - 4) / .5, (8 - ev.t) / .6));
      if (ev.kind === 'dragon' && ev.t < 3) bigText(c, w.me.x, w.me.y - 170, 'Here comes the dragon!', '#ffd166', .75, Math.min(1, ev.t / .4, (3 - ev.t) / .5));
      if (ev.kind === 'tornado' && ev.t < 3) bigText(c, w.me.x, w.me.y - 170, 'Get in the tornado!', '#caf0f8', .75, Math.min(1, ev.t / .4, (3 - ev.t) / .5));
    });
  };

  // ---------------------------------------------------------------- the prize card at the end (the server sends what each player won)
  E.prizeMsg = function (m, K) {
    var u = U(); if (!u) return;
    if (m.kind === 'boss' && m.won === false) { u.toast('King Bust got away. Everyone gets ' + fmt(m.amt) + ' for trying.'); if (m.amt) u.prize(K, m.amt, 'The boss escaped. Consolation prize'); return; }
    if (!m.amt && !m.grabbed) return;
    var sub = m.kind === 'wheel' ? 'The wheel paid everyone who was here' : m.kind === 'spotlight' ? (m.amt >= 1000000 ? 'The spotlight picked you!' : 'Thanks for being here') : m.kind === 'boss' ? 'Your share for beating the boss' : null;
    if (m.amt) u.prize(K, m.amt, sub);
    if (m.grabbed) setTimeout(function () { u.toast('You also grabbed ' + fmt(m.grabbed) + ' Scrolls during ' + K.name + '.', 'good'); }, 1800);
  };
})();
