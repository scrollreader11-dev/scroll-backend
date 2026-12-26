/* Scrolls Casino v2: owner events. Only the owner can start these (the server checks; the
   offline preview shows the panel to everyone). Each event takes over the floor for a while:
     uprising   GIM UPRISING: the floor cracks, holes burst open in rings and gims climb out,
                dance, throw Scrolls into the crowd and dive back underground
     giant      THE BIG GIM: a crater opens on the main floor and a giant gim rises in a column of light
     scrollrain SCROLL STORM: giant scrolls rain from the ceiling; walk over them to grab them
     disco      DISCO FEVER: a mirror ball lowers on its chain, coloured beams sweep, everyone dances
     blackout   BLACKOUT: the lights die, spotlights hunt the room, then a flash and confetti
     golden     GOLDEN HOUR: the whole casino turns gold and every win pays double
   Hooks called by the world: update, drawGround, entities (y-sorted), lights, drawAfterLight. */
(function () {
  var C2 = window.C2, M = C2.map, T = M.T, TAU = Math.PI * 2, OL = '#1b1636';
  var E = C2.events = { list: [], log: [] };
  var A = function () { return window.SC && SC.art; };
  var BODIES = ['#3fa9ff', '#ff5c6c', '#2bd576', '#ffd166', '#b185ff', '#ff6b3d', '#4fffe0', '#e64980', '#94d82d', '#f783ac', '#5c7cfa', '#fab005'];
  var HATS = ['cap', 'beanie', 'cowboy', 'party', 'top', 'crown', 'wizard', 'viking', 'pirate', 'chef', ''];
  var ACCS = ['shades', 'scarf', 'bowtie', 'phones', 'chain', 'monocle', ''];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); }
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function back(p) { p = Math.max(0, Math.min(1, p)); var s = 1.9; return 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); }
  function W() { return C2.world; }
  function walk(x, y) { var tx = Math.floor(x / T), ty = Math.floor(y / T); return M.walkable(tx, ty) && !M.hitsBox(x, y, 16); }

  E.KINDS = {
    uprising: { name: 'Gim Uprising', icon: '🕳️', color: '#c77dff', dur: 26, desc: 'The floor cracks open and gims burst out of the ground, dance and throw Scrolls.' },
    giant: { name: 'The Big Gim', icon: '🗿', color: '#4cc9f0', dur: 18, desc: 'A crater opens on the floor and a giant gim rises in a column of light.' },
    scrollrain: { name: 'Scroll Storm', icon: '📜', color: '#ffd166', dur: 22, desc: 'Giant scrolls rain from the ceiling. Players grab them by walking over them.' },
    disco: { name: 'Disco Fever', icon: '🪩', color: '#ff4fd8', dur: 24, desc: 'A mirror ball comes down, beams sweep the room and everyone dances.' },
    blackout: { name: 'Blackout', icon: '🔦', color: '#94a3b8', dur: 16, desc: 'The lights die and spotlights hunt the room. Ends in a flash of confetti.' },
    golden: { name: 'Golden Hour', icon: '👑', color: '#ffb703', dur: 30, desc: 'The casino turns gold and every win pays double while it lasts.' }
  };

  // Start an event at a spot (defaults to where the owner stands). On the shared floor the server
  // runs it for everyone (E.begin below); offline (the preview) it runs on this screen only.
  E.start = function (kind, at) {
    var w = W(), k = E.KINDS[kind]; if (!k) return;
    var x = at ? at.x : w.me.x, y = at ? at.y : w.me.y;
    if (C2.net && C2.net.online && C2.net.send) { C2.net.send({ t: 'evstart', kind: kind, x: Math.round(x), y: Math.round(y) }); return; }
    return E.begin({ kind: kind, x: x, y: y, by: (w.me && w.me.nick) || 'The owner', look: (w.me && w.me.look) || {}, seed: (Math.random() * 2147483647) | 0 }, 0);
  };
  // the same seed gives every screen the same holes, meteors, presents and paths
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  E.seeded = function (seed, fn) { var orig = Math.random; Math.random = mulberry(seed); try { return fn(); } finally { Math.random = orig; } };
  // sev: the server's event { id, kind, at, dur, x, y, by, look, seed, data }; late = seconds already gone
  E.begin = function (sev, late) {
    var w = W(), kind = sev.kind, k = E.KINDS[kind]; if (!k || !w) return;
    var ev = { id: sev.id || 0, kind: kind, t: 0, dur: sev.dur || k.dur, x: sev.x, y: sev.y, by: sev.by || 'The owner', parts: [], fx: [], rings: [], data: sev.data || {}, seed: sev.seed | 0, look: JSON.parse(JSON.stringify(sev.look || (w.me && w.me.look) || {})) };
    E.seeded(ev.seed || 1, function () { (SETUP[kind] || (E.SETUP2 && E.SETUP2[kind]) || function () {})(ev); });
    E.list = E.list.filter(function (e) { return e.kind !== kind; });
    E.list.push(ev);
    if (C2.ui && C2.ui.eventBanner) C2.ui.eventBanner(ev, k);
    if (C2.ui && C2.ui.chat) C2.ui.chat('EVENT', k.name + ' started by ' + ev.by + '!', k.color, true);
    // joined late: fast-forward quietly so the show is where everyone else's is
    if (late > 0.2) { ev.quiet = true; var steps = Math.min(600, Math.ceil(late / 0.1)); for (var i = 0; i < steps; i++) stepEv(ev, late / steps, w); ev.quiet = false; ev.fx = []; w.shake = 0; }
    return ev;
  };
  E.byId = function (id) { for (var i = 0; i < E.list.length; i++) if (E.list[i].id === id) return E.list[i]; return null; };
  // a pickup: the server pays it (capped per player); offline it only counts for the local prize
  E.grab = function (ev, tier) { if (ev.quiet) return; if (ev.id && C2.net && C2.net.online) C2.net.send({ t: 'evgrab', id: ev.id, k: tier || 'a' }); };
  E.online = function (ev) { return !!(ev.id && C2.net && C2.net.online); };
  E.stopAll = function () { E.list.forEach(function (e) { e.t = Math.max(e.t, e.dur - 1.2); }); };
  E.active = function (kind) { for (var i = 0; i < E.list.length; i++) if (E.list[i].kind === kind) return E.list[i]; return null; };
  E.winMult = function () { return E.active('golden') ? 2 : 1; };

  // ================================================================ setups
  var SETUP = {
    uprising: function (ev) {
      // cracks spreading from the centre
      ev.cracks = []; for (var i = 0; i < 14; i++) { var a = i / 14 * TAU + rnd(-.2, .2), pts = [[0, 0]], len = rnd(160, 420), x = 0, y = 0, ang = a; while (Math.hypot(x, y) < len) { ang += rnd(-.5, .5); x += Math.cos(ang) * rnd(14, 26); y += Math.sin(ang) * rnd(8, 16); pts.push([x, y]); } ev.cracks.push({ pts: pts, br: Math.floor(rnd(2, pts.length - 1)) }); }
      // holes in three rings, each with a gim
      var rings = [[6, 120], [10, 220], [14, 330]], n = 0;
      rings.forEach(function (r, ri) {
        for (var j = 0; j < r[0]; j++) {
          var a2 = j / r[0] * TAU + ri * .4, hx = ev.x + Math.cos(a2) * r[1], hy = ev.y + Math.sin(a2) * r[1] * .62;
          if (!walk(hx, hy)) continue;
          var g = { hx: hx, hy: hy, open: 2.1 + ri * .9 + j * .08, look: { skin: Math.random() < .2 ? 'cat' : 'gim', body: pick(BODIES), hat: pick(HATS), acc: pick(ACCS) }, x: hx, y: hy, dir: 0, walk: 0, phase: 'hole', id: n++, seed: Math.random() * 10 };
          ev.parts.push(g);
        }
      });
    },
    giant: function (ev) { var c = { x: 35.5 * T, y: 36 * T }; if (Math.hypot(ev.x - c.x, ev.y - c.y) > 900) c = { x: ev.x, y: ev.y - 120 }; ev.cx = c.x; ev.cy = c.y; },
    scrollrain: function (ev) { ev.spawnAcc = 0; ev.got = 0; },
    disco: function (ev) { ev.bx = ev.x; ev.by2 = ev.y - 40; },
    blackout: function (ev) { ev.spots = [0, 1, 2, 3].map(function (i) { return { a: i * 1.7, r: 0 }; }); },
    golden: function (ev) { ev.sparks = []; }
  };

  // ================================================================ update
  E.update = function (dt) {
    var w = W(); if (!w || !w.me) return;
    for (var i = E.list.length - 1; i >= 0; i--) {
      var ev = E.list[i];
      stepEv(ev, dt, w);
      if (ev.t >= ev.dur) { E.list.splice(i, 1); if (C2.ui && C2.ui.eventBanner) C2.ui.eventBanner(null); if (!E.online(ev)) givePrize(ev); }
    }
    R_amb();
  };
  function stepEv(ev, dt, w) {
    ev.t += dt;
    (UPDATE[ev.kind] || (E.UPDATE2 && E.UPDATE2[ev.kind]) || function () {})(ev, dt, w);
      // shared particles
      for (var j = ev.fx.length - 1; j >= 0; j--) { var f = ev.fx[j]; f.life -= dt; if (f.life <= 0) { ev.fx.splice(j, 1); continue; } f.vz -= 900 * dt; f.z += f.vz * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.z < 0) { f.z = 0; f.vz *= -.35; f.vx *= .6; f.vy *= .6; } f.rot += f.vr * dt; }
      CLONE_UPDATE(ev, dt, W());
  }
  function dirt(ev, x, y, n, col) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(60, 240); ev.fx.push({ k: 'dirt', x: x, y: y, z: rnd(0, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(250, 600), life: rnd(.8, 1.6), rot: rnd(0, 6), vr: rnd(-10, 10), s: rnd(3, 7), col: col || pick(['#7a4a22', '#8a5a2b', '#5a3418', '#a0703c']) }); } }
  function confetti(ev, x, y, n) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(80, 340); ev.fx.push({ k: 'conf', x: x, y: y, z: rnd(20, 60), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(300, 700), life: rnd(1.4, 2.6), rot: rnd(0, 6), vr: rnd(-14, 14), s: rnd(4, 7), col: pick(['#ffd166', '#ff4fd8', '#4cc9f0', '#2bd576', '#ff6b3d', '#c77dff']) }); } }
  function scrollsPop(ev, x, y, n) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(60, 220); ev.fx.push({ k: 'scroll', x: x, y: y, z: 40, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(350, 650), life: rnd(1.6, 2.4), rot: rnd(0, 6), vr: rnd(-8, 8), s: 1 }); } }
  var UPDATE = {
    uprising: function (ev, dt, w) {
      if (ev.t < 1.6) w.shake = Math.max(w.shake || 0, 5 + ev.t * 4);
      ev.parts.forEach(function (g) {
        var lt = ev.t - g.open;
        if (g.phase === 'hole' && lt >= 0) { g.phase = 'rise'; dirt(ev, g.hx, g.hy, 18); w.shake = Math.max(w.shake || 0, 7); }
        if (g.phase === 'rise' && lt >= .9) { g.phase = 'jump'; g.j0 = ev.t; g.tx = g.hx + rnd(-60, 60); g.ty = g.hy + rnd(30, 70); if (!walk(g.tx, g.ty)) { g.tx = g.hx; g.ty = g.hy + 26; } dirt(ev, g.hx, g.hy, 10); }
        if (g.phase === 'jump') { var p = (ev.t - g.j0) / .55; g.x = g.hx + (g.tx - g.hx) * ease(p); g.y = g.hy + (g.ty - g.hy) * ease(p); g.z = Math.sin(Math.min(1, p) * Math.PI) * 70; if (p >= 1) { g.phase = 'party'; g.z = 0; dirt(ev, g.x, g.y, 6); } }
        if (g.phase === 'party') {
          var pt = ev.t;
          if (pt > 9 && pt < 19) { // run around in a loop around the centre
            var a = Math.atan2((g.y - ev.y) / .62, g.x - ev.x) + dt * (0.9 + (g.id % 3) * .15), r = Math.hypot(g.x - ev.x, (g.y - ev.y) / .62);
            var nx = ev.x + Math.cos(a) * r, ny = ev.y + Math.sin(a) * r * .62; if (walk(nx, ny)) { g.dir = Math.abs(nx - g.x) > Math.abs(ny - g.y) ? (nx < g.x ? 1 : 2) : (ny < g.y ? 3 : 0); g.x = nx; g.y = ny; g.moving = true; g.walk += dt * 12; } else g.moving = false;
          } else g.moving = false;
          if (pt > 19 && !g.threw) { g.threw = true; scrollsPop(ev, g.x, g.y, 4); }
          if (pt > 21 + (g.id % 6) * .2) { g.phase = 'dive'; g.d0 = ev.t; g.sx = g.x; g.sy = g.y; }
        }
        if (g.phase === 'dive') { var q = (ev.t - g.d0) / .6; g.x = g.sx + (g.hx - g.sx) * ease(q); g.y = g.sy + (g.hy - g.sy) * ease(q); g.z = Math.sin(Math.min(1, q) * Math.PI) * 60; if (q >= 1) { g.phase = 'sink'; g.s0 = ev.t; g.z = 0; dirt(ev, g.hx, g.hy, 10); } }
        if (g.phase === 'sink' && ev.t - g.s0 > .6) g.phase = 'gone';
      });
      // Scrolls thrown at the end land near players: the local player grabs what lands close
      ev.fx.forEach(function (f) { if (f.k === 'scroll' && f.z === 0 && !f.taken && Math.hypot(f.x - w.me.x, f.y - w.me.y) < 60) { f.taken = true; ev.caught = (ev.caught || 0) + 1; E.grab(ev, 'a'); f.life = Math.min(f.life, .15); if (C2.ui) { w.float(w.me.x, w.me.y, '+' + C2.ui.fmt(25000), '#ffd166'); } } });
    },
    giant: function (ev, dt, w) { if (ev.t < 2.4) w.shake = Math.max(w.shake || 0, 4 + ev.t * 3); if (ev.t > 2.4 && !ev.burst) { ev.burst = true; dirt(ev, ev.cx, ev.cy, 60, null); w.shake = 18; } if (ev.t > ev.dur - 3 && !ev.sinkFx) { ev.sinkFx = true; dirt(ev, ev.cx, ev.cy, 40); w.shake = 10; } },
    scrollrain: function (ev, dt, w) {
      if (ev.t < ev.dur - 3) { ev.spawnAcc += dt * 9; while (ev.spawnAcc > 1) { ev.spawnAcc--; var x = w.me.x + rnd(-700, 700), y = w.me.y + rnd(-420, 420); if (walk(x, y)) ev.parts.push({ x: x, y: y, z: rnd(500, 800), vz: 0, rot: rnd(0, 6), vr: rnd(-3, 3), land: 0, life: 6 }); } }
      ev.parts.forEach(function (s) { if (s.z > 0) { s.vz -= 1400 * dt; s.z += s.vz * dt; s.rot += s.vr * dt; if (s.z <= 0) { s.z = 0; s.vz = 0; s.land = ev.t; s.vr = 0; } } else { s.life -= dt; if (!s.taken && Math.hypot(s.x - w.me.x, s.y - w.me.y) < 46) { s.taken = true; s.life = .25; ev.got++; E.grab(ev, 'a'); if (!ev.quiet) w.float(w.me.x, w.me.y, '+' + C2.ui.fmt(50000), '#ffd166'); } } });
      ev.parts = ev.parts.filter(function (s) { return s.life > 0; });
    },
    disco: function (ev, dt, w) { w.discoT = ev.t; },
    blackout: function (ev, dt, w) { if (ev.t > ev.dur - 1.3 && !ev.flash) { ev.flash = ev.t; confetti(ev, w.me.x, w.me.y, 120); w.shake = 8; } },
    golden: function (ev, dt, w) { if (Math.random() < dt * 30) ev.sparks.push({ x: w.me.x + rnd(-800, 800), y: w.me.y + rnd(-500, 400), life: rnd(.6, 1.4), s: rnd(2, 5) }); ev.sparks.forEach(function (s) { s.life -= dt; s.y -= dt * 30; }); ev.sparks = ev.sparks.filter(function (s) { return s.life > 0; }); }
  };
  // how bright the room is overall while events run
  function R_amb() {
    var m = 1, bo = E.active('blackout'), di = E.active('disco');
    if (bo) { var p = bo.t < 1 ? bo.t : bo.t > bo.dur - 1.3 ? (bo.dur - bo.t) / 1.3 : 1; m = Math.min(m, 1 - .9 * ease(p)); if (bo.flash && bo.t - bo.flash < .25) m = 2; }
    if (di) { var q = di.t < 2 ? di.t / 2 : di.t > di.dur - 2 ? (di.dur - di.t) / 2 : 1; m = Math.min(m, 1 - .55 * ease(q)); }
    C2.render.ambientMul = m;
  }

  // ================================================================ drawing on the floor (under everything)
  E.drawGround = function (c, t) {
    E.list.forEach(function (ev) {
      if (ev.kind === 'uprising') {
        var p = Math.min(1, ev.t / 1.5), fade = ev.t > ev.dur - 2 ? (ev.dur - ev.t) / 2 : 1;
        c.save(); c.globalAlpha = fade; c.lineCap = 'round'; c.lineJoin = 'round';
        ev.cracks.forEach(function (cr) { var n = Math.max(2, Math.floor(cr.pts.length * p)); c.beginPath(); for (var i = 0; i < n; i++) { var q = cr.pts[i]; if (i) c.lineTo(ev.x + q[0], ev.y + q[1]); else c.moveTo(ev.x + q[0], ev.y + q[1]); } c.strokeStyle = 'rgba(255,190,120,.35)'; c.lineWidth = 7; c.stroke(); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke(); });
        // glow from the cracks while the ground is still rumbling
        if (ev.t < 4) { c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(ev.x, ev.y, 0, ev.x, ev.y, 260); g.addColorStop(0, 'rgba(255,140,60,' + .35 * (1 - ev.t / 4) + ')'); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; ell(c, ev.x, ev.y, 260, 170); c.fill(); c.globalCompositeOperation = 'source-over'; }
        c.restore();
        ev.parts.forEach(function (g) { hole(c, g, ev); });
      }
      if (ev.kind === 'giant') { var o = Math.min(1, ev.t / 2.4), cl = ev.t > ev.dur - 1.5 ? Math.max(0, (ev.dur - ev.t) / 1.5) : 1, r = 120 * ease(o) * cl; if (r > 1) crater(c, ev.cx, ev.cy, r, t); }
      if (ev.kind === 'scrollrain') ev.parts.forEach(function (s) { if (s.z > 0) { var k = 1 - Math.min(1, s.z / 800); c.fillStyle = 'rgba(8,4,22,' + (.15 + .3 * k) + ')'; ell(c, s.x, s.y + 4, 12 + 16 * k, 5 + 6 * k); c.fill(); } });
      if (ev.kind === 'disco') { var q2 = Math.min(1, ev.t / 2) * (ev.t > ev.dur - 2 ? (ev.dur - ev.t) / 2 : 1); c.save(); c.globalAlpha = .42 * q2; for (var i = -7; i <= 7; i++) for (var j = -5; j <= 5; j++) { var cx = Math.floor(ev.x / T) * T + i * T, cy = Math.floor(ev.y / T) * T + j * T; if (!M.walkable(Math.floor(cx / T), Math.floor(cy / T))) continue; c.fillStyle = ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d'][(i * 3 + j * 7 + Math.floor(t * 4) + 50) % 5]; c.fillRect(cx + 3, cy + 3, T - 6, T - 6); } c.restore(); }
    });
  };
  function hole(c, g, ev) {
    if (g.phase === 'hole' && ev.t < g.open - .25) return;
    var lt = ev.t - g.open, o = g.phase === 'hole' ? ease((ev.t - (g.open - .25)) / .25) : g.phase === 'gone' ? Math.max(0, 1 - (ev.t - g.s0 - .6) / .5) : 1;
    if (o <= 0) return;
    var rx = 28 * o, ry = 12 * o;
    c.fillStyle = '#6b4220'; ell(c, g.hx, g.hy + 3, rx + 9, ry + 6); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
    for (var i = 0; i < 7; i++) { var a = i / 7 * TAU + g.seed; c.fillStyle = ['#8a5a2b', '#7a4a22', '#a0703c'][i % 3]; ell(c, g.hx + Math.cos(a) * (rx + 7), g.hy + 3 + Math.sin(a) * (ry + 4), 6 * o, 4 * o); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); }
    var gr = c.createRadialGradient(g.hx, g.hy, 0, g.hx, g.hy, rx); gr.addColorStop(0, '#05030a'); gr.addColorStop(1, '#2a1a10'); c.fillStyle = gr; ell(c, g.hx, g.hy, rx, ry); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
    if (lt > -0.25 && lt < 1) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,170,90,' + .5 * (1 - Math.max(0, lt)) + ')'; ell(c, g.hx, g.hy, rx * .8, ry * .7); c.fill(); c.globalCompositeOperation = 'source-over'; }
  }
  function crater(c, x, y, r, t) {
    c.fillStyle = '#5a3418'; ell(c, x, y + 6, r + 26, r * .45 + 14); c.fill(); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke();
    for (var i = 0; i < 16; i++) { var a = i / 16 * TAU; c.fillStyle = ['#8a5a2b', '#7a4a22', '#a0703c', '#6b4220'][i % 4]; ell(c, x + Math.cos(a) * (r + 18), y + 6 + Math.sin(a) * (r * .45 + 10), r * .12 + 4, r * .07 + 3); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); }
    var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#05030a'); g.addColorStop(.7, '#1a0f08'); g.addColorStop(1, '#3a2212'); c.fillStyle = g; ell(c, x, y, r, r * .45); c.fill(); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke();
  }

  // ================================================================ things that stand up (sorted with props and people)
  E.entities = function () {
    var out = [];
    E.list.forEach(function (ev) {
      if (ev.kind === 'uprising') ev.parts.forEach(function (g) { if (g.phase !== 'hole' && g.phase !== 'gone') out.push({ y: g.phase === 'rise' || g.phase === 'sink' ? g.hy : g.y, draw: function (c, t) { drawRiser(c, g, ev, t); } }); });
      if (ev.kind === 'giant') out.push({ y: ev.cy + 1, draw: function (c, t) { drawGiant(c, ev, t); } });
      if (ev.kind === 'scrollrain') ev.parts.forEach(function (s) { out.push({ y: s.y, draw: function (c, t) { drawScroll(c, s.x, s.y - s.z - 14, 1.5, s.rot + (s.z ? 0 : Math.sin(t * 3 + s.x) * .1), s.taken ? Math.max(0, s.life * 4) : 1, s.z === 0 && !s.taken); } }); });
      if (ev.kind === 'disco') out.push({ y: ev.y + 500, draw: function (c, t) { drawDiscoBall(c, ev, t); } });
      var cp = clonePose(ev); if (cp) out.push({ y: cp.y + (cp.ysort || 0), draw: function (c, t) { drawClone(c, ev, cp, t); } });
      ev.fx.forEach(function (f) { out.push({ y: f.y, draw: function (c) { drawFx(c, f); } }); });
    });
    return out;
  };
  function drawRiser(c, g, ev, t) {
    var a = A(); if (!a) return;
    var lt = ev.t - g.open, sink = 0, clip = false;
    if (g.phase === 'rise') { sink = (1 - back(lt / .9)) * 60; clip = true; }
    if (g.phase === 'sink') { sink = ease((ev.t - g.s0) / .6) * 64; clip = true; }
    var x = g.phase === 'rise' || g.phase === 'sink' ? g.hx : g.x, y = (g.phase === 'rise' || g.phase === 'sink' ? g.hy : g.y);
    c.save();
    if (clip) { c.beginPath(); c.rect(x - 80, y - 220, 160, 220); c.ellipse(x, y, 28, 12, 0, 0, Math.PI); c.clip(); }
    var party = g.phase === 'party' && !g.moving;
    a.drawGim(c, x, y + sink - (g.z || 0), g.look, { t: t + g.seed, dir: g.dir || 0, moving: g.moving || g.phase === 'jump', walk: g.walk || t * 12, dance: party, shadow: !clip && !g.z });
    c.restore();
    if (g.z) { c.fillStyle = 'rgba(8,4,22,.35)'; ell(c, x, y, 16 - g.z * .08, 5); c.fill(); }
    if (g.phase === 'party' && ev.t > 3 && ev.t < 9 && (g.id % 4) === 0) bubble(c, x, y - 62, ['WE ARE FREE!', 'gimme scrolls', 'PARTY!!', 'it was dark down there', 'hi boss!'][g.id % 5]);
  }
  function drawGiant(c, ev, t) {
    var a = A(); if (!a) return;
    var up = ev.t < 2.4 ? 0 : ev.t < 5 ? back((ev.t - 2.4) / 2.6) : ev.t > ev.dur - 3 ? 1 - ease((ev.t - (ev.dur - 3)) / 2.4) : 1;
    var s = 5.2, depth = (1 - up) * 300;
    // column of light
    if (ev.t > 2) { var lg = Math.min(1, (ev.t - 2) / .6) * (ev.t > ev.dur - 1.5 ? (ev.dur - ev.t) / 1.5 : 1); c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createLinearGradient(ev.cx - 140, 0, ev.cx + 140, 0); g.addColorStop(0, 'rgba(76,201,240,0)'); g.addColorStop(.5, 'rgba(160,230,255,' + .45 * lg + ')'); g.addColorStop(1, 'rgba(76,201,240,0)'); c.fillStyle = g; c.fillRect(ev.cx - 140, ev.cy - 900, 280, 900); c.restore(); }
    c.save(); c.beginPath(); c.rect(ev.cx - 400, ev.cy - 1000, 800, 1000); c.ellipse(ev.cx, ev.cy, 120, 54, 0, 0, Math.PI); c.clip();
    var wave = up >= 1 && ev.t > 5 && ev.t < ev.dur - 3;
    a.drawGim(c, ev.cx, ev.cy + depth, ev.look, { t: t, dir: 0, scale: s, dance: wave && Math.sin(ev.t * 1.2) > .3, shadow: false });
    c.restore();
    if (wave) bubble(c, ev.cx, ev.cy - 280, ev.t < 9 ? 'I HAVE BEEN SUMMONED.' : ev.t < 13 ? 'THE OWNER SENDS GIFTS!' : 'FAREWELL, TINY GIMS.', 1.6);
    if (wave && Math.floor(ev.t * 2) !== Math.floor((ev.t - 1 / 30) * 2) && ev.t > 9 && ev.t < 13) scrollsPop(ev, ev.cx + rnd(-60, 60), ev.cy - 40, 3);
  }
  function drawScroll(c, x, y, s, rot, alpha, glowOn) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.globalAlpha = alpha;
    if (glowOn) { c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(0, 0, 0, 0, 0, 26); g.addColorStop(0, 'rgba(255,214,120,.55)'); g.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = g; ell(c, 0, 0, 26, 26); c.fill(); c.restore(); }
    c.lineJoin = 'round'; c.strokeStyle = OL; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-10, -8); c.lineTo(12, -8); c.quadraticCurveTo(16, -8, 16, -4); c.lineTo(16, 6); c.quadraticCurveTo(16, 10, 12, 10); c.lineTo(-10, 10); c.closePath(); c.fillStyle = '#f6e3b4'; c.fill(); c.stroke();
    ell(c, -11, 1, 4, 9.5); c.fillStyle = '#e8c983'; c.fill(); c.stroke(); ell(c, 15, 1, 3.6, 9.2); c.fillStyle = '#e8c983'; c.fill(); c.stroke();
    c.strokeStyle = '#c49a4a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-4, -3); c.lineTo(9, -3); c.moveTo(-4, 2); c.lineTo(7, 2); c.stroke();
    ell(c, 4, 7, 2.6, 2.6); c.fillStyle = '#e63946'; c.fill(); c.strokeStyle = OL; c.lineWidth = 1.4; c.stroke();
    c.restore();
  }
  E.drawScroll = drawScroll;
  function drawDiscoBall(c, ev, t) {
    var drop = ease(Math.min(1, ev.t / 2.5)) * (ev.t > ev.dur - 2 ? 1 - ease((ev.t - (ev.dur - 2)) / 2) : 1), x = ev.bx, top = ev.y - 420, by = top + 60 + drop * 170;
    var plate = function () { c.fillStyle = '#ffc93c'; ell(c, x, top, 14, 6); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); };
    plate();
    for (var y = top + 3, i = 0; y < by - 34; y += 6, i++) { c.strokeStyle = OL; c.lineWidth = i % 2 ? 3.6 : 4; c.beginPath(); if (i % 2) c.ellipse(x, y + 3, 2.6, 3.6, 0, 0, TAU); else { c.moveTo(x, y); c.lineTo(x, y + 6); } c.stroke(); c.strokeStyle = '#e0a83a'; c.lineWidth = 1.6; c.stroke(); }
    var R = 34; c.save(); c.translate(x, by); ell(c, 0, 0, R, R); c.fillStyle = '#9aa3b5'; c.fill();
    c.save(); ell(c, 0, 0, R, R); c.clip();
    for (var r = -R; r < R; r += 7) for (var col = -R; col < R; col += 7) { var sh = (Math.sin((col + t * 60) * .18 + r * .3) + 1) / 2; c.fillStyle = 'rgb(' + Math.round(150 + sh * 105) + ',' + Math.round(160 + sh * 95) + ',' + Math.round(185 + sh * 70) + ')'; c.fillRect(col + ((t * 40) % 7) + .5, r + .5, 6, 6); }
    c.restore(); ell(c, 0, 0, R, R); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; ell(c, -12, -12, 7, 5); c.fill(); c.restore();
    ev.ballY = by;
  }
  function drawFx(c, f) {
    var y = f.y - f.z;
    if (f.k === 'dirt') { c.save(); c.translate(f.x, y); c.rotate(f.rot); c.fillStyle = f.col; c.beginPath(); c.moveTo(-f.s, -f.s * .6); c.lineTo(f.s * .8, -f.s); c.lineTo(f.s, f.s * .7); c.lineTo(-f.s * .7, f.s); c.closePath(); c.fill(); c.strokeStyle = OL; c.lineWidth = 1.6; c.stroke(); c.restore(); }
    else if (f.k === 'conf') { c.save(); c.translate(f.x, y); c.rotate(f.rot); c.fillStyle = f.col; c.fillRect(-f.s, -f.s * .4, f.s * 2, f.s * .8); c.restore(); }
    else if (f.k === 'scroll') drawScroll(c, f.x, y - 10, 1.1, f.rot, Math.min(1, f.life * 2), f.z === 0);
  }
  function bubble(c, x, y, text, sc) {
    sc = sc || 1; c.save(); c.translate(x, y); c.scale(sc, sc);
    c.font = '700 14px Fredoka, system-ui, sans-serif'; var w = c.measureText(text).width + 22, h = 28;
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect ? c.roundRect(-w / 2, -h, w, h, 13) : c.rect(-w / 2, -h, w, h); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, 8); c.lineTo(6, 0); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-7, -3, 14, 3);
    c.fillStyle = OL; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, -h / 2); c.restore();
  }

  // ================================================================ light
  E.lights = function () {
    var out = [], w = W();
    E.list.forEach(function (ev) {
      if (ev.kind === 'uprising') ev.parts.forEach(function (g) { if (g.phase === 'rise') out.push([g.hx / T, g.hy / T, 2.6, '#ff9a4a']); });
      if (ev.kind === 'giant' && ev.t > 2) out.push([ev.cx / T, ev.cy / T - 2, 9, '#7fd8ff']);
      if (ev.kind === 'disco' && ev.ballY) for (var i = 0; i < 6; i++) { var a = ev.t * 1.3 + i / 6 * TAU; out.push([ev.x / T + Math.cos(a) * 5, ev.y / T + Math.sin(a) * 3.4, 3.6, ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d', '#2bd576'][i]]); }
      if (ev.kind === 'blackout') { out.push([w.me.x / T, w.me.y / T, 3.2, '#fff4d6']); ev.spots.forEach(function (s, i) { var a = ev.t * (.6 + i * .17) + s.a; out.push([ev.x / T + Math.cos(a) * (4 + i * 1.5), ev.y / T + Math.sin(a * 1.3) * (3 + i), 3, '#e8f4ff']); }); }
      if (ev.kind === 'golden') out.push([w.me.x / T, w.me.y / T, 10, '#ffd166']);
    });
    return out;
  };
  // ================================================================ after lighting: beams, gold tint, flash
  E.drawAfterLight = function (c, t, cam, VW, VH) {
    E.list.forEach(function (ev) {
      if (ev.kind === 'disco' && ev.ballY) {
        var q = Math.min(1, ev.t / 2.5) * (ev.t > ev.dur - 2 ? (ev.dur - ev.t) / 2 : 1); c.save(); c.globalCompositeOperation = 'lighter';
        for (var i = 0; i < 8; i++) { var a = ev.t * .9 + i / 8 * TAU, ex = ev.bx + Math.cos(a) * 520, ey = ev.y + Math.sin(a) * 300, col = ['255,79,216', '79,255,224', '255,225,79', '123,92,255'][i % 4];
          var g = c.createLinearGradient(ev.bx, ev.ballY, ex, ey); g.addColorStop(0, 'rgba(' + col + ',' + .55 * q + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.beginPath(); c.moveTo(ev.bx, ev.ballY); var nx = -(ey - ev.ballY), ny = ex - ev.bx, l = Math.hypot(nx, ny) || 1; c.lineTo(ex + nx / l * 70, ey + ny / l * 70); c.lineTo(ex - nx / l * 70, ey - ny / l * 70); c.closePath(); c.fill(); }
        for (var k = 0; k < 40; k++) { var b = k * 2.39 + ev.t * .7, rx = ev.bx + Math.cos(b) * (120 + (k * 37) % 500), ry = ev.y + Math.sin(b) * (80 + (k * 23) % 300); c.fillStyle = 'rgba(255,255,255,' + .5 * q + ')'; ell(c, rx, ry, 3, 2); c.fill(); }
        c.restore();
      }
      if (ev.kind === 'golden') { var gq = Math.min(1, ev.t / 1.5) * (ev.t > ev.dur - 1.5 ? (ev.dur - ev.t) / 1.5 : 1); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = .38 * gq; c.fillStyle = '#ffb703'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); c.save(); c.globalCompositeOperation = 'lighter'; ev.sparks.forEach(function (s) { c.fillStyle = 'rgba(255,214,120,' + Math.min(1, s.life) + ')'; c.beginPath(); c.moveTo(s.x, s.y - s.s * 2); c.lineTo(s.x + s.s * .5, s.y); c.lineTo(s.x, s.y + s.s * 2); c.lineTo(s.x - s.s * .5, s.y); c.closePath(); c.fill(); c.beginPath(); c.moveTo(s.x - s.s * 2, s.y); c.lineTo(s.x, s.y + s.s * .5); c.lineTo(s.x + s.s * 2, s.y); c.lineTo(s.x, s.y - s.s * .5); c.closePath(); c.fill(); }); c.restore(); }
      if (ev.kind === 'blackout' && ev.flash && ev.t - ev.flash < .6) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,255,255,' + (1 - (ev.t - ev.flash) / .6) + ')'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
    });
  };

  // ================================================================ the owner's giant double
  // Every event brings a giant copy of the owner's own avatar (their exact look) that runs the show.
  E.KINDS.uprising.prize = 250000; E.KINDS.giant.prize = 500000; E.KINDS.scrollrain.prize = 50000; E.KINDS.disco.prize = 150000; E.KINDS.blackout.prize = 100000; E.KINDS.golden.prize = 300000;
  // a clear patch of floor near the owner for the double to stand on
  function spot(ev, dist) {
    if (ev.cspot) return ev.cspot;
    var tries = [[dist * 1.5, -40], [-dist * 1.5, -40], [dist * 1.3, 60], [-dist * 1.3, 60], [0, -dist], [0, dist], [-dist, -dist], [dist, -dist], [-dist, dist], [dist, dist], [0, -dist * 1.6], [0, dist * 1.6]];
    for (var i = 0; i < tries.length; i++) { var x = ev.x + tries[i][0], y = ev.y + tries[i][1], ok = true; for (var a = 0; a < 8 && ok; a++) { var px = x + Math.cos(a / 8 * TAU) * 70, py = y + Math.sin(a / 8 * TAU) * 40; if (!walk(px, py)) ok = false; } if (ok && walk(x, y - 100)) return (ev.cspot = { x: x, y: y }); }
    return (ev.cspot = { x: ev.x, y: ev.y - dist });
  }
  function clonePose(ev) {
    var t = ev.t, w = W(), d = ev.dur;
    if (ev.kind === 'uprising') {
      var sp = spot(ev, 180), x = sp.x, y = sp.y, p = { x: x, y: y, s: 3.4, hole: true };
      if (t < 1.4) { p.sink = (1 - back(t / 1.4)) * 230; p.clip = true; }
      else if (t < 1.85) { var q = (t - 1.4) / .45; p.z = Math.sin(q * Math.PI) * 140; }
      else if (t > d - 3.2) { var r = Math.min(1, (t - (d - 3.2)) / 1.4); p.sink = ease(r) * 240; p.clip = true; if (r >= 1) return null; }
      p.dance = t > 2.4 && t < 9; p.stomp = t > 9 && t < 19; return p;
    }
    if (ev.kind === 'scrollrain') {
      var a = Math.min(1, t / 1.6), b = t > d - 2 ? (t - (d - 2)) / 2 : 0;
      return { x: w.me.x + Math.sin(t * .7) * 160, y: w.me.y - 40, z: 190 + Math.sin(t * 2) * 14 + (1 - ease(a)) * 900 + ease(b) * 900, s: 2.8, fly: true, ysort: 400, bag: true };
    }
    if (ev.kind === 'disco') { var dz = Math.min(1, t / 1.2), out = t > d - 1.5 ? (t - (d - 1.5)) / 1.5 : 0; var ds = spot(ev, 280); return { x: ds.x, y: ds.y, s: 3.2 * (ease(dz) * (1 - ease(out))) + .01, dance: t > 1.2, booth: true }; }
    if (ev.kind === 'blackout') { var bz = Math.min(1, t / 1.5), bo = t > d - 1.3 ? (t - (d - 1.3)) / 1.3 : 0; var bs = spot(ev, 230); return { x: bs.x, y: bs.y, s: 3.6, alpha: ease(bz) * (1 - ease(bo)), eyes: true }; }
    if (ev.kind === 'golden') { var gz = Math.min(1, t / 1.2), go = t > d - 1.5 ? (t - (d - 1.5)) / 1.5 : 0; var gs2 = spot(ev, 240); return { x: gs2.x, y: gs2.y, s: 3.1, alpha: ease(gz) * (1 - ease(go)), throne: true, dance: Math.sin(t * .8) > .6 }; }
    return null;
  }
  function CLONE_UPDATE(ev, dt, w) {
    var p = clonePose(ev); if (!p) return; var t = ev.t;
    if (ev.kind === 'uprising') {
      if (t >= 1.85 && !ev.slam) { ev.slam = true; w.shake = 24; ev.rings.push({ x: p.x, y: p.y, t0: t, R: 700, col: '255,170,90' }); dirtBurst(ev, p.x, p.y, 40); }
      if (p.stomp && Math.floor(t / 2) !== Math.floor((t - dt) / 2)) { w.shake = Math.max(w.shake || 0, 10); ev.rings.push({ x: p.x, y: p.y, t0: t, R: 420, col: '199,125,255' }); }
      if (t > 19 && t < 21 && Math.floor(t * 6) !== Math.floor((t - dt) * 6)) scrollsPop(ev, p.x + rnd(-40, 40), p.y - 60, 3);
    }
    if (ev.kind === 'scrollrain' && t > 1.6 && t < ev.dur - 3 && Math.floor(t * 5) !== Math.floor((t - dt) * 5)) { var hx = p.x + 60, hy = p.y; ev.parts.push({ x: hx + rnd(-260, 260), y: hy + rnd(-160, 220), z: p.z + 120, vz: 200, rot: rnd(0, 6), vr: rnd(-3, 3), land: 0, life: 6 }); }
    if (ev.kind === 'golden' && t > 1.2 && t < ev.dur - 2 && Math.floor(t * 3) !== Math.floor((t - dt) * 3)) scrollsPop(ev, p.x + rnd(-50, 50), p.y - 90, 2);
    if (ev.kind === 'disco' && Math.floor(t * 1.0) !== Math.floor((t - dt) * 1.0) && t > 1.5) ev.rings.push({ x: p.x, y: p.y, t0: t, R: 300, col: ['255,79,216', '79,255,224', '255,225,79'][Math.floor(t) % 3] });
  }
  function dirtBurst(ev, x, y, n) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(120, 420); ev.fx.push({ k: 'dirt', x: x, y: y, z: rnd(0, 20), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(350, 800), life: rnd(1, 1.8), rot: rnd(0, 6), vr: rnd(-10, 10), s: rnd(5, 11), col: pick(['#7a4a22', '#8a5a2b', '#5a3418', '#a0703c']) }); } }
  function drawClone(c, ev, p, t) {
    var a = A(); if (!a || p.s < .05) return;
    var look = ev.look, s = p.s, z = p.z || 0, sink = p.sink || 0, al = p.alpha == null ? 1 : p.alpha;
    c.save(); c.globalAlpha = al;
    // the stuff around the double
    if (p.throne) drawThrone(c, p.x, p.y, s);
    if (p.hole) { var hr = 58; c.fillStyle = '#5a3418'; ell(c, p.x, p.y + 6, hr + 22, 30); c.fill(); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke(); var hg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, hr); hg.addColorStop(0, '#05030a'); hg.addColorStop(1, '#3a2212'); c.fillStyle = hg; ell(c, p.x, p.y, hr, 22); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); }
    // aura in the owner's colour
    c.save(); c.globalCompositeOperation = 'lighter'; var col = look.body || '#ffd166', gy = p.y - 30 * s - z, g = c.createRadialGradient(p.x, gy, 0, p.x, gy, 70 * s); g.addColorStop(0, col + '88'); g.addColorStop(1, col + '00'); c.fillStyle = g; ell(c, p.x, gy, 70 * s, 70 * s); c.fill(); c.restore();
    if (!p.clip && z < 30) { c.fillStyle = 'rgba(8,4,22,.35)'; ell(c, p.x, p.y, 17 * s, 5 * s); c.fill(); }
    if (z >= 30) { c.fillStyle = 'rgba(8,4,22,' + Math.max(.08, .35 - z / 2000) + ')'; ell(c, p.x, p.y, 17 * s * .8, 5 * s * .8); c.fill(); }
    c.save();
    if (p.clip) { c.beginPath(); c.rect(p.x - 400, p.y - 900, 800, 900); c.ellipse(p.x, p.y, 58, 22, 0, 0, Math.PI); c.clip(); }
    a.drawGim(c, p.x, p.y + sink - z, look, { t: t, dir: 0, scale: s, dance: !!p.dance, moving: !!p.fly, walk: t * 8, shadow: false });
    c.restore();
    if (p.bag) drawBag(c, p.x + 26 * s, p.y - z - 18 * s, s);
    if (p.booth) drawBooth(c, p.x, p.y + 20, s, t);
    if (p.eyes) { c.save(); c.globalCompositeOperation = 'lighter'; [-1, 1].forEach(function (k) { var ex = p.x + k * 6 * s, ey = p.y - 26 * s; var eg = c.createRadialGradient(ex, ey, 0, ex, ey, 9 * s); eg.addColorStop(0, 'rgba(255,255,255,1)'); eg.addColorStop(.3, 'rgba(120,220,255,.8)'); eg.addColorStop(1, 'rgba(120,220,255,0)'); c.fillStyle = eg; ell(c, ex, ey, 9 * s, 9 * s); c.fill(); }); c.restore(); }
    // nameplate
    if (!p.clip || sink < 120) { var ny = p.y + sink - z - 64 * s; c.font = '700 ' + Math.round(9 + s * 3) + 'px Fredoka, system-ui'; var label = '👑 ' + ev.by, tw = c.measureText(label).width + 26; c.fillStyle = 'rgba(20,12,38,.55)'; c.beginPath(); c.roundRect ? c.roundRect(p.x - tw / 2, ny - 16, tw, 32, 16) : c.rect(p.x - tw / 2, ny - 16, tw, 32); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#ffd166'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, p.x, ny + 1); }
    c.restore();
  }
  function drawThrone(c, x, y, s) {
    var w = 26 * s, h = 70 * s; c.fillStyle = 'rgba(8,4,22,.35)'; ell(c, x, y + 4, w * 1.2, 8 * s); c.fill();
    c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h * .8); c.quadraticCurveTo(x - w, y - h * 1.15, x, y - h * 1.2); c.quadraticCurveTo(x + w, y - h * 1.15, x + w, y - h * .8); c.lineTo(x + w, y); c.closePath();
    var g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#b8822a'); g.addColorStop(.4, '#ffe08a'); g.addColorStop(1, '#a8741c'); c.fillStyle = g; c.fill(); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke();
    c.fillStyle = '#a61e3e'; c.beginPath(); c.roundRect ? c.roundRect(x - w * .7, y - h * .95, w * 1.4, h * .75, 10) : c.rect(x - w * .7, y - h * .95, w * 1.4, h * .75); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    [[-w, -h * .82], [w, -h * .82], [0, -h * 1.2]].forEach(function (q) { ell(c, x + q[0], y + q[1], 5 * s * .5 + 3, 5 * s * .5 + 3); c.fillStyle = '#4cc9f0'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); });
  }
  function drawBag(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s * .9, s * .9); c.beginPath(); c.moveTo(-10, -6); c.quadraticCurveTo(-16, 14, 0, 16); c.quadraticCurveTo(16, 14, 10, -6); c.closePath(); c.fillStyle = '#c49a4a'; c.fill(); c.strokeStyle = OL; c.lineWidth = 1.6; c.stroke(); c.fillStyle = '#8a5a2b'; c.fillRect(-8, -9, 16, 4); c.font = '700 9px Fredoka'; c.textAlign = 'center'; c.fillStyle = '#5a3418'; c.fillText('📜', 0, 7); c.restore(); }
  function drawBooth(c, x, y, s, t) {
    var w = 30 * s, h = 18 * s; c.fillStyle = 'rgba(8,4,22,.35)'; ell(c, x, y + 4, w * 1.1, 7 * s); c.fill();
    c.fillStyle = '#2b2250'; c.fillRect(x - w, y - h, w * 2, h); c.strokeStyle = OL; c.lineWidth = 3; c.strokeRect(x - w, y - h, w * 2, h);
    for (var i = 0; i < 6; i++) { c.fillStyle = ['#ff4fd8', '#4fffe0', '#ffe14f'][(i + Math.floor(t * 6)) % 3]; c.fillRect(x - w + 6 + i * (w * 2 - 12) / 6, y - h * .55, (w * 2 - 12) / 6 - 4, h * .3); }
    c.fillStyle = '#3d3470'; c.fillRect(x - w - 4, y - h - 8, w * 2 + 8, 10); c.strokeRect(x - w - 4, y - h - 8, w * 2 + 8, 10);
    [-1, 1].forEach(function (k) { c.save(); c.translate(x + k * w * .55, y - h - 10); c.scale(1, .4); c.rotate(t * 4 * k); c.fillStyle = '#111'; ell(c, 0, 0, w * .32, w * .32); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); c.fillStyle = '#ff4fd8'; ell(c, 0, 0, 4, 4); c.fill(); c.restore(); });
  }
  function givePrize(ev) {
    var K = E.KINDS[ev.kind], amt = K.prize || 0;
    if (ev.kind === 'scrollrain') amt += (ev.got || 0) * 50000;
    if (ev.kind === 'uprising') amt += (ev.caught || 0) * 25000;
    if (C2.ui && C2.ui.prize) C2.ui.prize(K, amt);
  }
  // ground rings (stomps, slams, bass drops)
  var _dg = E.drawGround;
  E.drawGround = function (c, t) {
    _dg(c, t);
    E.list.forEach(function (ev) { ev.rings = ev.rings.filter(function (r) { return ev.t - r.t0 < 1.2; }); ev.rings.forEach(function (r) { var q = (ev.t - r.t0) / 1.2, R = r.R * ease(q); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(' + r.col + ',' + (1 - q) * .8 + ')'; c.lineWidth = 18 * (1 - q) + 2; ell(c, r.x, r.y, R, R * .58); c.stroke(); c.restore(); }); });
  };
  // blackout: the double's eyes are the spotlights
  var _al = E.drawAfterLight;
  E.drawAfterLight = function (c, t, cam, VW, VH) {
    _al(c, t, cam, VW, VH);
    E.list.forEach(function (ev) {
      if (ev.kind !== 'blackout') return; var p = clonePose(ev); if (!p || !p.alpha) return;
      c.save(); c.globalCompositeOperation = 'lighter';
      ev.spots.forEach(function (sp, i) { if (i > 1) return; var a = ev.t * (.6 + i * .17) + sp.a, tx = ev.x + Math.cos(a) * (4 + i * 1.5) * T, ty = ev.y + Math.sin(a * 1.3) * (3 + i) * T, ex = p.x + (i ? 6 : -6) * p.s, ey = p.y - 26 * p.s;
        var g = c.createLinearGradient(ex, ey, tx, ty); g.addColorStop(0, 'rgba(200,240,255,' + .5 * p.alpha + ')'); g.addColorStop(1, 'rgba(200,240,255,' + .05 * p.alpha + ')'); c.fillStyle = g; var nx = -(ty - ey), ny = tx - ex, l = Math.hypot(nx, ny) || 1; c.beginPath(); c.moveTo(ex, ey); c.lineTo(tx + nx / l * 110, ty + ny / l * 110); c.lineTo(tx - nx / l * 110, ty - ny / l * 110); c.closePath(); c.fill(); });
      c.restore();
    });
  };
})();
