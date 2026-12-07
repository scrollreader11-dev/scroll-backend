/* ============================================================
   More boss fights for the games hub. Each boss plugs into the fight engine in boss.js
   (same loadouts, controls, HUD and saving) through BWBOSS.register.
   Opened from the Boss Gate (the ⚔ button in the hub). Each one unlocks the next.
   ============================================================ */
(function () {
  if (!window.BWBOSS || !BWBOSS.register) return;
  var TAU = Math.PI * 2, OL = '#1b1636';
  function ell(x, a, b, rx, ry) { x.beginPath(); x.ellipse(a, b, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); }
  function inArena(v, K) { return K.clamp(v, -K.ARENA_R + 70, K.ARENA_R - 70); }
  function aimAt(b, p, oy) { return Math.atan2(p.y - 26 - (b.y - (oy || 60)), p.x - b.x); }
  function shoot(K, o) { K.G.bul.push(o); }
  function add(x, K, col, cx, cy, w) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow(col, 128), cx - w / 2, cy - w / 2, w, w); x.globalCompositeOperation = 'source-over'; }
  function seeded(n) { var s = n; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  // ================================================================ GLACIA, THE FROST WYRM
  BWBOSS.register({
    id: 'glacia', name: 'Glacia', hudTitle: 'GLACIA, THE FROST WYRM', awakens: 'GLACIA STIRS', color: '#9fe8ff', flash: '170,235,255', parts: 'ice',
    story: 'Under the frozen lake sleeps a wyrm made of winter itself. Its breath slows everything it touches, so keep moving.',
    phaseText: { 2: 'THE LAKE CRACKS', 3: 'ENDLESS WINTER' }, hp: 8000, hit: 120,
    pet: 'frostling', petName: 'Frostling', title: 'FROSTBREAKER',
    tint: { 2: 'rgba(60,140,255,.10)', 3: 'rgba(200,240,255,.16)' }, vignette: { 1: 'rgba(0,10,30,.7)', 2: 'rgba(0,20,60,.72)', 3: 'rgba(200,230,255,.45)' },
    floor: function (x, S, R, K) {
      var cx = S / 2, cy = S / 2, rnd = seeded(7);
      x.fillStyle = '#060b18'; x.fillRect(0, 0, S, S);
      x.save(); x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.clip();
      var g = x.createRadialGradient(cx, cy, 50, cx, cy, R); g.addColorStop(0, '#cdefff'); g.addColorStop(0.7, '#8fc8ec'); g.addColorStop(1, '#5d97c4'); x.fillStyle = g; x.fillRect(0, 0, S, S);
      for (var i = 0; i < 26; i++) { x.strokeStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.35) + ')'; x.lineWidth = 1 + rnd() * 2.5; x.beginPath(); var sx = rnd() * S, sy = rnd() * S; x.moveTo(sx, sy); for (var k = 0; k < 6; k++) { sx += (rnd() - 0.5) * 160; sy += (rnd() - 0.5) * 160; x.lineTo(sx, sy); } x.stroke(); }
      for (var j = 0; j < 60; j++) { x.fillStyle = 'rgba(255,255,255,' + (0.15 + rnd() * 0.25) + ')'; ell(x, rnd() * S, rnd() * S, 20 + rnd() * 60, 6 + rnd() * 14); x.fill(); }
      // snowflake mosaic under the wyrm
      x.save(); x.translate(cx, cy - 300); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 6; x.lineCap = 'round';
      for (var a = 0; a < 6; a++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, 250); for (var b = 1; b < 4; b++) { x.moveTo(0, b * 60); x.lineTo(-30, b * 60 + 30); x.moveTo(0, b * 60); x.lineTo(30, b * 60 + 30); } x.stroke(); }
      x.restore();
      x.beginPath(); x.arc(cx, cy, R - 30, 0, TAU); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 6; x.stroke();
      x.restore();
      x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.lineWidth = 60; x.strokeStyle = '#2b4a6b'; x.stroke(); x.lineWidth = 8; x.strokeStyle = '#e8f8ff'; x.beginPath(); x.arc(cx, cy, R + 12, 0, TAU); x.stroke();
    },
    decor: function (x, t, K) {   // ice crystals around the rim
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * TAU + 0.2, cx = Math.cos(a) * (K.ARENA_R + 10), cy = Math.sin(a) * (K.ARENA_R + 10), h = 70 + (i % 3) * 22;
        x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(140,220,255,.35)', 128), cx - 80, cy - h - 60, 160, 160); x.globalCompositeOperation = 'source-over';
        x.beginPath(); x.moveTo(cx - 22, cy); x.lineTo(cx - 10, cy - h); x.lineTo(cx, cy - h - 24); x.lineTo(cx + 10, cy - h); x.lineTo(cx + 22, cy); x.closePath(); x.fillStyle = '#bfefff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke();
        x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(cx - 6, cy - h + 6, 4, h - 14);
      }
    },
    overlay: function (x, t, b, K) {
      var n = b.phase === 3 ? 140 : b.phase === 2 ? 80 : 40, W = K.W, H = K.H, wind = b.phase === 3 ? 0.5 : 0.1;
      x.fillStyle = 'rgba(255,255,255,.75)';
      for (var i = 0; i < n; i++) { var px = ((i * 97.3 + t * (30 + i % 5 * 12) * (1 + wind * 4)) % W + W) % W, py = ((i * 53.1 + t * (60 + i % 7 * 15)) % H + H) % H; x.beginPath(); x.arc(px, py, 1.5 + i % 3, 0, TAU); x.fill(); }
      if (K.G.slowMove && K.G.slowMove < 1) { x.fillStyle = 'rgba(200,235,255,.12)'; x.fillRect(0, 0, W, H); }
    },
    newBoss: function () { return { neck: 0, mouth: 0, wing: 0, armorPh: {} }; },
    // Ice armor: while any crystal stands, Glacia takes a third of the damage.
    dmgMul: function (b, K) { return K.G.mobs.some(function (m) { return m.k === 'crystal' && !m.dead; }) ? 0.35 : 1; },
    move: function (b, dt, K) {
      var t = K.G.t; b.x = K.lerp(b.x, Math.sin(t * 0.4) * 200, dt * 0.8); b.y = -300 + Math.sin(t * 1.1) * 14;
      if (b.phase >= 2 && !b.armorPh[b.phase] && b.state !== 'roar' && K.G.started) {
        b.armorPh[b.phase] = true; var alive = K.G.mobs.filter(function (m) { return m.k === 'crystal' && !m.dead; }).length, n = Math.max(0, (b.phase === 3 ? 4 : 3) - alive), a0 = K.rand(0, TAU);
        for (var ci = 0; ci < n; ci++) { var ca = a0 + ci / n * TAU; K.G.mobs.push({ k: 'crystal', x: Math.cos(ca) * 520, y: 120 + Math.sin(ca) * 300, vx: 0, vy: 0, hp: 170, max: 170, r: 40, flash: 0, rise: 0.8, fixed: true }); }
        if (n) { K.G.banner = { text: 'ICE ARMOR', sub: 'Smash the ' + (n + alive) + ' crystals to break it', t: 0 }; K.sfx('pb_charge'); }
      }
      b.wing += dt * (b.phase === 3 ? 5 : 3); b.mouth = Math.max(0, b.mouth - dt * 2);
      if (K.G.blizz > 0) { K.G.blizz -= dt; K.G.slowMove = 0.82; var p = K.p; if (p && !p.dead) p.vx += Math.sin(t * 0.7) * 260 * dt; } else K.G.slowMove = 1;
    },
    pool: { 1: ['shards', 'icicles', 'breath'], 2: ['shards', 'icicles', 'breath', 'spiral', 'snowlings'], 3: ['shards', 'breath', 'spiral', 'snowlings', 'blizzard', 'icicles'] },
    can: function (k, b, K) { return k !== 'snowlings' || K.G.mobs.filter(function (m) { return m.k === 'snowling'; }).length < 4; },
    attacks: {
      shards: function (b, d, dt, K) {
        var p = K.p, waves = b.phase === 1 ? 3 : 4, n = [0, 5, 7, 9][b.phase];
        if (d.w == null) { d.w = 0; d.next = 0.3; b.mouth = 1; }
        if (d.w < waves && b.st >= d.next) { var a0 = aimAt(b, p, 120); for (var i = 0; i < n; i++) { var a = a0 + (i - (n - 1) / 2) * 0.16; shoot(K, { x: b.x, y: b.y - 120, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, r: 12, d: 11, life: 4, col: 'rgba(150,230,255,1)', core: '#ffffff', pk: 'ice', slow: 1.1 }); } K.sfx('pb_shot'); d.w++; d.next = b.st + 0.5; b.mouth = 1; }
        return d.w >= waves && b.st > d.next + 0.4;
      },
      icicles: function (b, d, dt, K) {
        var p = K.p, n = b.phase === 3 ? 14 : 10;
        if (d.n == null) { d.n = 0; d.next = 0; }
        if (d.n < n && b.st >= d.next) { var a = K.rand(0, TAU), r = d.n % 3 === 0 ? 0 : K.rand(60, 380); K.G.haz.push({ k: 'icicle', x: inArena(p.x + p.vx * 0.45 + Math.cos(a) * r, K), y: inArena(p.y + p.vy * 0.45 + Math.sin(a) * r, K), r: 80, t: 0, tel: 0.9, d: 18, kb: 300 }); d.n++; d.next = b.st + 0.18; }
        return d.n >= n && b.st > d.next + 1.2;
      },
      breath: function (b, d, dt, K) {
        var p = K.p;
        if (d.a0 == null) { d.a0 = aimAt(b, p, 130); d.dir = Math.random() < 0.5 ? -1 : 1; K.sfx('pb_charge'); K.G.beams.push({ tel: true, a: d.a0 - d.dir * 0.6, oy: 130, t: 0, life: 0.9, rgb: '140,225,255' }); }
        b.mouth = 1; b.eye = 1;
        if (b.st > 0.9 && !d.fire) { d.fire = true; K.sfx('pb_beam'); K.G.beams.push({ a: d.a0 - d.dir * 0.6, va: d.dir * (b.phase === 3 ? 1.0 : 0.8), oy: 130, t: 0, life: 1.5, w: 60, d: 14, rgb: '140,225,255', len: 1500 }); }
        if (d.fire && b.st < 2.4 && K.p && !K.p.dead) { var bm = K.G.beams[K.G.beams.length - 1]; if (bm && !bm.tel) { var dx = p.x - bm.x, dy = p.y - 30 - bm.y, perp = Math.abs(-dx * Math.sin(bm.a) + dy * Math.cos(bm.a)); if (perp < 70 && dx * Math.cos(bm.a) + dy * Math.sin(bm.a) > 0) p.chill = Math.max(p.chill || 0, 1.2); } }
        return b.st > 2.6;
      },
      spiral: function (b, d, dt, K) {
        if (b.st < 0.6) { b.charge = 1; return false; }
        d.acc = (d.acc || 0) + dt; while (d.acc > 0.11) { d.acc -= 0.11; d.k = (d.k || 0) + 1; for (var arm = 0; arm < 3; arm++) { var a = d.k * 0.27 + arm * TAU / 3; shoot(K, { x: b.x, y: b.y - 80, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 11, d: 10, life: 4.5, col: 'rgba(190,240,255,1)', core: '#fff', pk: 'ice' }); } }
        return b.st > 3.6;
      },
      snowlings: function (b, d, dt, K) {
        if (!d.done) { d.done = true; var n = b.phase === 3 ? 4 : 3; for (var i = 0; i < n; i++) { var a = i / n * TAU + K.rand(0, 1); K.G.mobs.push({ k: 'snowling', x: inArena(b.x + Math.cos(a) * 260, K), y: inArena(b.y + 260 + Math.sin(a) * 120, K), vx: 0, vy: 0, hp: 60, max: 60, r: 24, spd: K.rand(150, 190), flash: 0, rise: 0.6 }); } K.burst(b.x, b.y + 200, 30, 'ice', 300); K.sfx('pop'); }
        return b.st > 1.2;
      },
      blizzard: function (b, d, dt, K) {
        if (!d.done) { d.done = true; K.G.blizz = 6; K.G.banner = { text: 'BLIZZARD', sub: 'The wind pushes you', t: 0 }; K.sfx('pb_roar'); }
        d.acc = (d.acc || 0) + dt; if (d.acc > 0.35 && b.st < 5) { d.acc = 0; var p = K.p; K.G.haz.push({ k: 'icicle', x: inArena(p.x + K.rand(-300, 300), K), y: inArena(p.y + K.rand(-260, 260), K), r: 70, t: 0, tel: 0.85, d: 14, kb: 250 }); }
        return b.st > 5.5;
      }
    },
    onHaz: function (hz, K) {
      if (hz.k !== 'icicle') return;
      K.sfx('boom'); K.G.shake = Math.max(K.G.shake, 8); K.burst(hz.x, hz.y, 24, 'ice', 380); K.ring(hz.x, hz.y, '#e8fbff', hz.r * 1.4, 0.4, 10);
      if (K.G.boss.phase >= 2) K.G.haz.push({ k: 'frost', x: hz.x, y: hz.y, r: hz.r * 0.9, t: 0, tel: 0.01, noHit: true, stay: 4 });
    },
    hazTick: function (hz, dt, K) { var p = K.p; if (hz.k === 'frost' && p && !p.dead && Math.hypot(p.x - hz.x, p.y - hz.y) < hz.r) p.chill = Math.max(p.chill || 0, 0.3); },
    drawHaz: function (x, hz, t, K) {
      if (hz.k === 'frost') { var al = Math.min(1, (hz.tel + hz.stay - hz.t) / 0.6); x.globalAlpha = 0.55 * al; x.fillStyle = '#e8fbff'; ell(x, hz.x, hz.y, hz.r, hz.r * 0.62); x.fill(); x.strokeStyle = '#9fe8ff'; x.lineWidth = 3; x.stroke(); x.globalAlpha = 1; return true; }
      if (hz.k !== 'icicle') return false;
      var u = K.clamp(hz.t / hz.tel, 0, 1); if (hz.t < 0) return true;
      if (u < 1) {
        x.fillStyle = 'rgba(140,220,255,' + (0.14 + 0.1 * Math.sin(t * 20)) + ')'; ell(x, hz.x, hz.y, hz.r, hz.r * 0.62); x.fill();
        x.strokeStyle = 'rgba(200,245,255,.9)'; x.lineWidth = 4; x.stroke();
        var iy = hz.y - (1 - u) * 700; x.beginPath(); x.moveTo(hz.x - 16, iy - 70); x.lineTo(hz.x + 16, iy - 70); x.lineTo(hz.x, iy); x.closePath(); x.fillStyle = '#dff7ff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke();
      } else { x.fillStyle = 'rgba(220,245,255,' + (0.5 * (1 - (hz.t - hz.tel) / 0.25)) + ')'; ell(x, hz.x, hz.y, hz.r, hz.r * 0.62); x.fill(); }
      return true;
    },
    mobTick: function (m, dt, K) {
      if (m.k === 'crystal') { m.vx = 0; m.vy = 0; m.pulse = (m.pulse || 0) + dt; if (m.pulse > 2.6) { m.pulse = 0; var b = K.G.boss; K.ring(m.x, m.y - 40, '#bff8ff', 90, 0.4, 6); var a = Math.atan2(K.p.y - 26 - (m.y - 40), K.p.x - m.x); for (var i = -1; i <= 1; i++) shoot(K, { x: m.x, y: m.y - 40, vx: Math.cos(a + i * 0.25) * 260, vy: Math.sin(a + i * 0.25) * 260, r: 10, d: 9, life: 3, col: 'rgba(190,240,255,1)', core: '#fff', pk: 'ice', slow: 0.8 }); } return; }
      var p = K.p, dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
      m.vx = K.lerp(m.vx, dx / d * m.spd, dt * 3); m.vy = K.lerp(m.vy, dy / d * m.spd, dt * 3); m.walk = (m.walk || 0) + dt * 8;
      if (d < m.r + 26) { K.hurtPlayer(12, m.x, m.y, 300); m.dead = true; K.burst(m.x, m.y, 18, 'ice', 300); K.sfx('pop'); for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; shoot(K, { x: m.x, y: m.y - 14, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, r: 9, d: 8, life: 1.6, col: 'rgba(190,240,255,1)', core: '#fff', pk: 'ice' }); } }
    },
    drawMob: function (x, m, t, K) {
      if (m.k === 'crystal') {
        var rise = m.rise > 0 ? 1 - m.rise / 0.8 : 1, b = K.G.boss, hurt = m.flash > 0;
        x.save(); x.globalAlpha = 0.5 + 0.3 * Math.sin(t * 5); x.strokeStyle = '#bff8ff'; x.lineWidth = 3; x.setLineDash([8, 10]); x.lineDashOffset = -t * 60; x.beginPath(); x.moveTo(m.x, m.y - 60); x.lineTo(b.x, b.y - 120); x.stroke(); x.restore();
        x.fillStyle = 'rgba(0,0,0,.3)'; ell(x, m.x, m.y + 2, 40, 12); x.fill();
        x.save(); x.translate(m.x, m.y); x.scale(rise, rise);
        add(x, K, 'rgba(140,220,255,.6)', 0, -60, 170);
        [[0, 110, 26, 0], [-26, 70, 16, -0.35], [26, 76, 16, 0.35]].forEach(function (c) { x.save(); x.translate(c[0], 0); x.rotate(c[3]); x.beginPath(); x.moveTo(0, -c[1]); x.lineTo(c[2], -c[1] * 0.4); x.lineTo(c[2] * 0.7, 0); x.lineTo(-c[2] * 0.7, 0); x.lineTo(-c[2], -c[1] * 0.4); x.closePath(); x.fillStyle = hurt ? '#ffffff' : '#bff2ff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke(); x.beginPath(); x.moveTo(0, -c[1]); x.lineTo(c[2] * 0.15, -c[1] * 0.4); x.lineTo(0, 0); x.lineTo(-c[2], -c[1] * 0.4); x.closePath(); x.fillStyle = 'rgba(255,255,255,.7)'; x.fill(); x.restore(); });
        var crack = 1 - m.hp / m.max; if (crack > 0.2) { x.strokeStyle = 'rgba(27,22,54,.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(-6, -90); x.lineTo(4, -70); x.lineTo(-4, -50); if (crack > 0.55) { x.moveTo(4, -70); x.lineTo(16, -60); x.moveTo(-4, -50); x.lineTo(-14, -30); } x.stroke(); }
        x.restore();
        var w = 60; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(m.x - w / 2, m.y - 128, w, 6); x.fillStyle = '#9fe8ff'; x.fillRect(m.x - w / 2, m.y - 128, w * Math.max(0, m.hp / m.max), 6);
        return;
      }
      var bob = Math.abs(Math.sin(m.walk || 0)) * 6, rise = m.rise > 0 ? 1 - m.rise / 0.6 : 1;
      x.fillStyle = 'rgba(0,0,0,.25)'; ell(x, m.x, m.y + 2, 26, 9); x.fill();
      x.save(); x.translate(m.x, m.y - bob); x.scale(rise, rise);
      ell(x, 0, -18, 26, 22); x.fillStyle = m.flash > 0 ? '#fff' : '#f4fbff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke();
      ell(x, 0, -48, 18, 16); x.fill(); x.stroke();
      x.fillStyle = OL; x.beginPath(); x.arc(-6, -50, 3, 0, TAU); x.arc(6, -50, 3, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(0, -45); x.lineTo(12, -42); x.lineTo(0, -40); x.fillStyle = '#ff8a3d'; x.fill();
      x.restore();
      var w = 40; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(m.x - w / 2, m.y - 82, w, 5); x.fillStyle = '#9fe8ff'; x.fillRect(m.x - w / 2, m.y - 82, w * Math.max(0, m.hp / m.max), 5);
    },
    draw: function (x, b, t, K) {
      var bx = b.x, by = b.y, fl = b.flash > 0.85, body = fl ? '#ffffff' : '#7fcff5', dark = fl ? '#e8f8ff' : '#3d86c2', belly = fl ? '#fff' : '#e3f7ff';
      var die = b.dying ? Math.min(1, b.dying / 4) : 0; x.save(); x.globalAlpha = 1 - die * 0.6;
      x.fillStyle = 'rgba(0,0,0,.28)'; ell(x, bx, by + 130, 230, 40); x.fill();
      x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(120,210,255,.45)', 256), bx - 300, by - 380, 600, 600); x.globalCompositeOperation = 'source-over';
      // wings
      [-1, 1].forEach(function (s) {
        var fl2 = Math.sin(b.wing) * 0.25; x.save(); x.translate(bx + s * 70, by - 150); x.rotate(s * (-0.35 + fl2));
        x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * 160, -170, s * 300, -120); x.lineTo(s * 250, -60); x.lineTo(s * 270, -10); x.lineTo(s * 200, 10); x.lineTo(s * 210, 60); x.quadraticCurveTo(s * 100, 40, 0, 40); x.closePath();
        x.fillStyle = 'rgba(190,240,255,.85)'; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
        x.strokeStyle = 'rgba(61,134,194,.7)'; x.lineWidth = 3; [[160, -150], [250, -60], [200, 10]].forEach(function (q) { x.beginPath(); x.moveTo(0, 10); x.lineTo(s * q[0], q[1]); x.stroke(); });
        x.restore();
      });
      // coiled body
      for (var i = 0; i < 5; i++) { var a = i / 5 * TAU + t * 0.3; ell(x, bx + Math.cos(a) * 120, by + 60 + Math.sin(a) * 30, 70, 46); x.fillStyle = i % 2 ? body : dark; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke(); }
      // neck
      x.beginPath(); x.moveTo(bx - 60, by + 40); x.quadraticCurveTo(bx - 70 + Math.sin(t) * 10, by - 120, bx - 10, by - 190); x.lineTo(bx + 40, by - 170); x.quadraticCurveTo(bx + 40, by - 80, bx + 60, by + 40); x.closePath(); x.fillStyle = body; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
      for (var j = 0; j < 5; j++) { ell(x, bx - 4 + j * 2, by - 10 - j * 34, 26 - j * 2, 9); x.fillStyle = belly; x.fill(); }
      // head
      var hx = bx + 10, hy = by - 230, mo = b.mouth * 22;
      x.beginPath(); x.moveTo(hx - 70, hy - 10); x.quadraticCurveTo(hx - 60, hy - 70, hx, hy - 70); x.quadraticCurveTo(hx + 60, hy - 70, hx + 80, hy - 10); x.lineTo(hx + 100, hy + 10); x.lineTo(hx + 40, hy + 18); x.quadraticCurveTo(hx - 20, hy + 30, hx - 70, hy - 10); x.closePath(); x.fillStyle = body; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
      x.beginPath(); x.moveTo(hx - 50, hy + 14); x.lineTo(hx + 90, hy + 18); x.lineTo(hx + 40, hy + 30 + mo); x.quadraticCurveTo(hx - 20, hy + 40 + mo, hx - 50, hy + 14); x.closePath(); x.fillStyle = dark; x.fill(); x.stroke();
      if (mo > 2) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(170,240,255,1)', 96), hx + 40 - 40, hy + 10 + mo / 2 - 40, 80, 80); x.globalCompositeOperation = 'source-over'; }
      [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(hx - 20 + s * 26, hy - 60); x.lineTo(hx - 40 + s * 50, hy - 130); x.lineTo(hx - 10 + s * 30, hy - 66); x.closePath(); x.fillStyle = '#e8fbff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke(); });
      var eg = 0.6 + b.eye * 0.4; x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(120,230,255,' + eg + ')', 64), hx + 6, hy - 50, 44, 44); x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#ffffff'; ell(x, hx + 28, hy - 28, 12, 8); x.fill(); x.fillStyle = '#2b6cff'; ell(x, hx + 31, hy - 28, 5, 6); x.fill();
      if (b.charge > 0) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(190,245,255,.8)', 128), bx - 90, by - 170, 180, 180); x.globalCompositeOperation = 'source-over'; }
      x.restore();
    }
  });

  // ================================================================ GEARLORD, THE CLOCKWORK COLOSSUS
  BWBOSS.register({
    id: 'gearlord', name: 'Gearlord', hudTitle: 'GEARLORD, THE CLOCKWORK COLOSSUS', awakens: 'SYSTEMS ONLINE', color: '#ffc14d', flash: '255,200,90', parts: 'steel',
    story: 'An old factory machine that never stopped running. It builds drones, fires missiles that follow you, and its saw blades roll across the floor.',
    phaseText: { 2: 'OVERCLOCKED', 3: 'MELTDOWN' }, hp: 9000, hit: 130, requires: 'glacia',
    pet: 'gearbot', petName: 'Gearbot', title: 'GEARBREAKER',
    tint: { 2: 'rgba(255,140,20,.08)', 3: 'rgba(255,40,20,.14)' }, vignette: { 1: 'rgba(5,5,10,.7)', 2: 'rgba(25,10,0,.72)', 3: 'rgba(50,0,0,.78)' },
    floor: function (x, S, R, K) {
      var cx = S / 2, cy = S / 2, rnd = seeded(11);
      x.fillStyle = '#0a0b0f'; x.fillRect(0, 0, S, S);
      x.save(); x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.clip();
      var tile = 120; for (var yy = 0; yy < S; yy += tile) for (var xx = 0; xx < S; xx += tile) {
        var v = rnd() * 14 - 7; x.fillStyle = 'rgb(' + (74 + v) + ',' + (80 + v) + ',' + (92 + v) + ')'; x.fillRect(xx + 2, yy + 2, tile - 4, tile - 4);
        x.fillStyle = 'rgba(255,255,255,.08)'; x.fillRect(xx + 2, yy + 2, tile - 4, 4);
        x.fillStyle = '#2b2f38'; [[10, 10], [tile - 14, 10], [10, tile - 14], [tile - 14, tile - 14]].forEach(function (q) { x.beginPath(); x.arc(xx + q[0] + 2, yy + q[1] + 2, 4, 0, TAU); x.fill(); });
        if (rnd() < 0.12) { x.fillStyle = 'rgba(30,20,10,.35)'; ell(x, xx + rnd() * tile, yy + rnd() * tile, 20 + rnd() * 30, 10 + rnd() * 12); x.fill(); }
      }
      x.save(); x.translate(cx, cy); for (var i = 0; i < 64; i++) { x.save(); x.rotate(i / 64 * TAU); x.fillStyle = i % 2 ? '#ffc14d' : '#1b1636'; x.beginPath(); x.moveTo(-28, -(R - 18)); x.lineTo(28, -(R - 18)); x.lineTo(18, -(R - 58)); x.lineTo(-38, -(R - 58)); x.closePath(); x.fill(); x.restore(); } x.restore();
      // gear mosaic under the colossus
      x.save(); x.translate(cx, cy - 300); x.fillStyle = 'rgba(255,193,77,.18)'; x.beginPath(); for (var g = 0; g < 16; g++) { var a1 = g / 16 * TAU, a2 = (g + 0.5) / 16 * TAU; x.lineTo(Math.cos(a1) * 270, Math.sin(a1) * 270); x.lineTo(Math.cos(a1) * 300, Math.sin(a1) * 300); x.lineTo(Math.cos(a2) * 300, Math.sin(a2) * 300); x.lineTo(Math.cos(a2) * 270, Math.sin(a2) * 270); } x.closePath(); x.fill(); x.fillStyle = 'rgba(10,10,14,.5)'; x.beginPath(); x.arc(0, 0, 120, 0, TAU); x.fill(); x.restore();
      x.restore();
      x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.lineWidth = 60; x.strokeStyle = '#30343e'; x.stroke(); x.lineWidth = 8; x.strokeStyle = '#ffc14d'; x.beginPath(); x.arc(cx, cy, R + 12, 0, TAU); x.stroke();
    },
    decor: function (x, t, K) {   // smoke stacks
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * TAU + 0.4, cx = Math.cos(a) * (K.ARENA_R + 10), cy = Math.sin(a) * (K.ARENA_R + 10);
        x.fillStyle = '#3a3f4a'; x.fillRect(cx - 20, cy - 110, 40, 110); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(cx - 20, cy - 110, 40, 110); x.fillStyle = '#ffc14d'; x.fillRect(cx - 24, cy - 118, 48, 12);
        for (var k = 0; k < 4; k++) { var u = ((t * 0.5 + k / 4 + i * 0.13) % 1); x.fillStyle = 'rgba(180,180,190,' + (0.35 * (1 - u)) + ')'; ell(x, cx + Math.sin(t + k) * 10, cy - 130 - u * 120, 16 + u * 30, 12 + u * 20); x.fill(); }
      }
    },
    overlay: function (x, t, b, K) { if (b.phase === 3) { x.fillStyle = 'rgba(255,40,20,' + (0.06 + 0.06 * Math.max(0, Math.sin(t * 6))) + ')'; x.fillRect(0, 0, K.W, K.H); } },
    newBoss: function () { return { gear: 0, arm: 0, recoil: 0, jump: 0, heatAt: 0 }; },
    dmgMul: function (b) { return b.state === 'overheat' ? 2 : 1; },
    move: function (b, dt, K) {
      var p = K.p, t = K.G.t; b.gear += dt * (b.state === 'saws' ? 6 : b.state === 'overheat' ? 0.2 : 1 + b.phase * 0.6); b.recoil = Math.max(0, b.recoil - dt * 4); b.jump = Math.max(0, b.jump - dt * 3);
      if (b.state === 'idle' && b.count > 0 && b.count % 4 === 0 && b.heatAt !== b.count) { b.heatAt = b.count; b.state = 'overheat'; b.st = 0; b.data = {}; K.G.banner = { text: 'OVERHEATING', sub: 'The core is open: hit it for double damage', t: 0 }; K.sfx('pb_charge'); }
      if (b.phase >= 2 && K.G.started && !K.G.haz.some(function (h) { return h.k === 'belt'; })) { [-1, 1].forEach(function (sd) { K.G.haz.push({ k: 'belt', x: sd * 360, y: 220, r: 0, w: 170, h: 520, dir: sd > 0 ? -1 : 1, t: 0, tel: 0.01, noHit: true, stay: 1e9 }); }); }
      if (p) b.x = K.lerp(b.x, K.clamp(p.x * 0.5, -260, 260), dt * 0.6); b.y = -300 + Math.abs(Math.sin(t * 2.2)) * -8;
    },
    pool: { 1: ['missiles', 'saws', 'stomp', 'laser'], 2: ['missiles', 'saws', 'stomp', 'laser', 'drones'], 3: ['missiles', 'saws', 'laser', 'drones', 'grid', 'stomp'] },
    can: function (k, b, K) { return k !== 'drones' || K.G.mobs.length < 3; },
    attacks: {
      overheat: function (b, d, dt, K) {
        if (Math.random() < 0.6) K.burst(b.x + K.rand(-150, 150), b.y - K.rand(120, 220), 2, 'steel', 160);
        if (Math.random() < 0.25) K.G.parts.push({ x: b.x + K.rand(-120, 120), y: b.y - 200, vx: K.rand(-40, 40), vy: K.rand(-200, -120), life: 1, t: 0, r: K.rand(10, 20), col: 'rgba(220,220,230,.5)', g: -20 });
        if (b.st > 3.6 && !d.out) { d.out = true; K.ring(b.x, b.y - 80, '#ff6a2b', 420, 0.5, 18); K.sfx('pb_slam'); K.G.shake = 12; var p = K.p; if (p && !p.dead && Math.hypot(p.x - b.x, p.y - b.y) < 360) K.hurtPlayer(14, b.x, b.y, 600); }
        return b.st > 3.8;
      },
      missiles: function (b, d, dt, K) {
        var n = [0, 4, 6, 8][b.phase];
        if (d.n == null) { d.n = 0; d.next = 0.4; }
        if (d.n < n && b.st >= d.next) { var s = d.n % 2 ? 1 : -1, a = -Math.PI / 2 + s * K.rand(0.4, 1.1); shoot(K, { x: b.x + s * 150, y: b.y - 150, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, r: 13, d: 14, life: 5, home: 1.6 + b.phase * 0.3, col: 'rgba(255,120,60,1)', core: '#fff1c4', draw: true, kind: 'missile' }); b.recoil = 1; K.sfx('pb_shot'); d.n++; d.next = b.st + 0.28; }
        return d.n >= n && b.st > d.next + 1.2;
      },
      saws: function (b, d, dt, K) {
        if (!d.done) {
          d.done = true; var p = K.p, n = b.phase === 1 ? 3 : 4, horiz = Math.random() < 0.5, gapAt = K.rand(0, n - 1) | 0;
          for (var i = 0; i < n + 1; i++) { if (i === gapAt) continue; var off = -600 + i * (1200 / n); if (horiz) shoot(K, { x: -K.ARENA_R - 60, y: inArena(p.y + off * 0.6, K), vx: 300, vy: 0, r: 34, d: 16, life: 6, draw: true, kind: 'saw', col: 'rgba(255,200,90,.5)' }); else shoot(K, { x: inArena(p.x + off * 0.6, K), y: -K.ARENA_R - 60, vx: 0, vy: 300, r: 34, d: 16, life: 6, draw: true, kind: 'saw', col: 'rgba(255,200,90,.5)' }); }
          K.sfx('pb_dash');
        }
        return b.st > 2.4;
      },
      stomp: function (b, d, dt, K) {
        var n = b.phase === 1 ? 2 : 3;
        if (d.n == null) { d.n = 0; d.next = 0.5; }
        if (d.n < n && b.st >= d.next) { b.jump = 1; K.G.haz.push({ k: 'wave', x: b.x, y: b.y + 90, r: 0, t: 0, tel: 0.01, noHit: true, stay: 2.4, R: 60, spd: 420 + b.phase * 40 }); K.sfx('pb_slam'); K.G.shake = Math.max(K.G.shake, 14); K.burst(b.x, b.y + 90, 30, 'steel', 380); d.n++; d.next = b.st + 0.75; }
        return d.n >= n && b.st > d.next + 0.8;
      },
      laser: function (b, d, dt, K) {
        var p = K.p;
        if (d.a0 == null) { d.a0 = aimAt(b, p, 190); K.sfx('pb_charge'); [-1, 1].forEach(function (s) { K.G.beams.push({ tel: true, a: d.a0 + s * 0.7, oy: 190, ox: s * 30, t: 0, life: 0.9, rgb: '255,70,70' }); }); }
        b.eye = 1;
        if (b.st > 0.9 && !d.fire) { d.fire = true; K.sfx('pb_beam'); [-1, 1].forEach(function (s) { K.G.beams.push({ a: d.a0 + s * 0.7, va: -s * (0.95 / 1.5), oy: 190, ox: s * 30, t: 0, life: 1.5, w: 34, d: 15, rgb: '255,70,70' }); }); }
        return b.st > 2.6;
      },
      drones: function (b, d, dt, K) {
        if (!d.done) { d.done = true; [-1, 1].forEach(function (s) { K.G.mobs.push({ k: 'drone', x: b.x + s * 200, y: b.y + 120, vx: 0, vy: 0, hp: 90, max: 90, r: 26, flash: 0, rise: 0.4, ang: s > 0 ? 0 : Math.PI, cd: 1.2, spin: 0 }); }); K.sfx('pb_charge'); }
        return b.st > 1;
      },
      grid: function (b, d, dt, K) {
        if (d.n == null) { d.n = 0; d.next = 0.2; }
        if (d.n < 5 && b.st >= d.next) { var p = K.p, gap = K.rand(-300, 300); for (var xx = -800; xx <= 800; xx += 70) { if (Math.abs(xx - gap) < 110) continue; shoot(K, { x: p.x + xx, y: p.y - 700, vx: 0, vy: 330, r: 11, d: 12, life: 4, col: 'rgba(255,90,60,1)', core: '#ffe0c8' }); } K.sfx('pb_shot'); d.n++; d.next = b.st + 0.85; }
        return d.n >= 5 && b.st > d.next + 1;
      }
    },
    hazTick: function (hz, dt, K) {
      if (hz.k === 'belt') { var pb = K.p; if (pb && !pb.dead && pb.dodge <= 0 && Math.abs(pb.x - hz.x) < hz.w / 2 && Math.abs(pb.y - hz.y) < hz.h / 2) pb.y += hz.dir * 210 * dt; return; }
      if (hz.k !== 'wave') return; hz.R += hz.spd * dt; var p = K.p;
      if (p && !p.dead && !hz.hitP && p.dodge <= 0) { var dd = Math.hypot(p.x - hz.x, (p.y - hz.y) / 0.62); if (Math.abs(dd - hz.R) < 26) { hz.hitP = true; K.hurtPlayer(16, hz.x, hz.y, 420); } }
    },
    drawHaz: function (x, hz, t, K) {
      if (hz.k === 'belt') {
        x.save(); x.beginPath(); x.rect(hz.x - hz.w / 2, hz.y - hz.h / 2, hz.w, hz.h); x.fillStyle = '#23262e'; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke(); x.clip();
        var off = ((t * 210 * hz.dir) % 60 + 60) % 60; x.strokeStyle = 'rgba(255,193,77,.55)'; x.lineWidth = 8;
        for (var yy = hz.y - hz.h / 2 - 60 + off; yy < hz.y + hz.h / 2 + 60; yy += 60) { x.beginPath(); x.moveTo(hz.x - hz.w / 2 + 20, yy - hz.dir * 18); x.lineTo(hz.x, yy + hz.dir * 10); x.lineTo(hz.x + hz.w / 2 - 20, yy - hz.dir * 18); x.stroke(); }
        x.restore(); [-1, 1].forEach(function (sd) { x.fillStyle = '#ffc14d'; x.fillRect(hz.x + sd * hz.w / 2 - 4, hz.y - hz.h / 2, 8, hz.h); });
        return true;
      }
      if (hz.k !== 'wave') return false; var al = 1 - (hz.t - hz.tel) / hz.stay;
      x.globalAlpha = Math.max(0, al); x.strokeStyle = '#ffc14d'; x.lineWidth = 16; ell(x, hz.x, hz.y, hz.R, hz.R * 0.62); x.stroke(); x.strokeStyle = '#fff3c4'; x.lineWidth = 5; x.stroke(); x.globalAlpha = 1; return true;
    },
    drawBul: function (x, q, t, K) {
      if (q.kind === 'saw') { x.save(); x.translate(q.x, q.y); x.rotate(t * 14); x.beginPath(); for (var i = 0; i < 12; i++) { var a = i / 12 * TAU; x.lineTo(Math.cos(a) * q.r, Math.sin(a) * q.r); x.lineTo(Math.cos(a + 0.26) * q.r * 0.78, Math.sin(a + 0.26) * q.r * 0.78); } x.closePath(); x.fillStyle = '#d6dde8'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke(); x.beginPath(); x.arc(0, 0, 8, 0, TAU); x.fillStyle = '#ffc14d'; x.fill(); x.stroke(); x.restore(); return; }
      var a = Math.atan2(q.vy, q.vx); x.save(); x.translate(q.x, q.y); x.rotate(a); x.fillStyle = '#e6ebf2'; x.beginPath(); x.moveTo(16, 0); x.lineTo(4, -7); x.lineTo(-14, -7); x.lineTo(-14, 7); x.lineTo(4, 7); x.closePath(); x.fill(); x.strokeStyle = OL; x.lineWidth = 2.5; x.stroke(); x.fillStyle = '#ff4b5c'; x.fillRect(-14, -9, 6, 18); x.restore();
    },
    mobTick: function (m, dt, K) {
      var b = K.G.boss, p = K.p; m.ang += dt * 0.9; m.spin += dt * 20; var tx = b.x + Math.cos(m.ang) * 380, ty = b.y + 260 + Math.sin(m.ang) * 200;
      m.x = K.lerp(m.x, tx, dt * 1.5); m.y = K.lerp(m.y, ty, dt * 1.5); m.vx = 0; m.vy = 0; m.cd -= dt;
      if (m.cd <= 0) { m.cd = 1.4; var a = Math.atan2(p.y - 26 - m.y, p.x - m.x); for (var i = -1; i <= 1; i++) shoot(K, { x: m.x, y: m.y - 20, vx: Math.cos(a + i * 0.2) * 320, vy: Math.sin(a + i * 0.2) * 320, r: 9, d: 9, life: 3, col: 'rgba(255,200,90,1)', core: '#fff' }); K.sfx('pb_shot'); }
    },
    drawMob: function (x, m, t, K) {
      var y = m.y - 40 + Math.sin(t * 4 + m.ang) * 6;
      x.fillStyle = 'rgba(0,0,0,.25)'; ell(x, m.x, m.y + 2, 22, 7); x.fill();
      x.strokeStyle = OL; x.lineWidth = 3; [-1, 1].forEach(function (s) { x.save(); x.translate(m.x + s * 26, y - 16); x.scale(Math.cos(m.spin), 1); x.fillStyle = 'rgba(220,230,240,.8)'; ell(x, 0, 0, 18, 4); x.fill(); x.restore(); });
      ell(x, m.x, y, 24, 18); x.fillStyle = m.flash > 0 ? '#fff' : '#8a96a8'; x.fill(); x.stroke();
      x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(255,80,60,1)', 32), m.x - 10, y - 10, 20, 20); x.globalCompositeOperation = 'source-over';
      var w = 40; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(m.x - w / 2, y - 34, w, 5); x.fillStyle = '#ffc14d'; x.fillRect(m.x - w / 2, y - 34, w * Math.max(0, m.hp / m.max), 5);
    },
    draw: function (x, b, t, K) {
      var bx = b.x, by = b.y, fl = b.flash > 0.85, steel = fl ? '#ffffff' : '#9aa6b8', dk = fl ? '#eef' : '#5b6578', gold = '#ffc14d';
      var die = b.dying ? Math.min(1, b.dying / 4) : 0; x.save(); x.globalAlpha = 1 - die * 0.6;
      x.fillStyle = 'rgba(0,0,0,.3)'; ell(x, bx, by + 140, 240, 44); x.fill();
      // legs
      [-1, 1].forEach(function (s) { K.rrect(x, bx + s * 110 - 40, by + 20, 80, 120, 14); x.fillStyle = dk; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke(); K.rrect(x, bx + s * 110 - 54, by + 116, 108, 34, 10); x.fillStyle = steel; x.fill(); x.stroke(); });
      // arms with cannons
      [-1, 1].forEach(function (s) {
        var ax = bx + s * 190, ay = by - 120 + b.recoil * 6;
        x.beginPath(); x.arc(ax, ay, 46, 0, TAU); x.fillStyle = steel; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
        K.rrect(x, ax - 30, ay - 10, 60, 130, 16); x.fillStyle = dk; x.fill(); x.stroke();
        K.rrect(x, ax - 22, ay + 110, 44, 40, 8); x.fillStyle = '#2b2f38'; x.fill(); x.stroke();
        x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(255,120,60,' + (0.4 + b.recoil * 0.6) + ')', 64), ax - 24, ay + 120, 48, 48); x.globalCompositeOperation = 'source-over';
      });
      // torso
      K.rrect(x, bx - 150, by - 210, 300, 240, 40); x.fillStyle = steel; x.fill(); x.strokeStyle = OL; x.lineWidth = 5; x.stroke();
      K.rrect(x, bx - 150, by - 210, 300, 40, 20); x.fillStyle = gold; x.fill(); x.stroke();
      for (var i = 0; i < 6; i++) { x.fillStyle = OL; x.beginPath(); x.arc(bx - 120 + i * 48, by + 10, 5, 0, TAU); x.fill(); }
      // spinning chest gear + glowing core
      x.save(); x.translate(bx, by - 80); x.rotate(b.gear); x.beginPath(); for (var g = 0; g < 10; g++) { var a1 = g / 10 * TAU, a2 = (g + 0.5) / 10 * TAU; x.lineTo(Math.cos(a1) * 70, Math.sin(a1) * 70); x.lineTo(Math.cos(a1) * 84, Math.sin(a1) * 84); x.lineTo(Math.cos(a2) * 84, Math.sin(a2) * 84); x.lineTo(Math.cos(a2) * 70, Math.sin(a2) * 70); } x.closePath(); x.fillStyle = gold; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke(); x.restore();
      var core = b.phase === 3 ? '255,60,40' : b.phase === 2 ? '255,150,40' : '90,220,255';
      x.beginPath(); x.arc(bx, by - 80, 46, 0, TAU); x.fillStyle = 'rgb(' + core + ')'; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
      x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(' + core + ',' + (0.6 + 0.3 * Math.sin(t * 6)) + ')', 128), bx - 90, by - 170, 180, 180); x.globalCompositeOperation = 'source-over';
      // head
      K.rrect(x, bx - 70, by - 300, 140, 96, 24); x.fillStyle = dk; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
      K.rrect(x, bx - 56, by - 280, 112, 34, 12); x.fillStyle = '#14161c'; x.fill();
      var eg = 0.5 + b.eye * 0.5; [-1, 1].forEach(function (s) { x.fillStyle = 'rgba(255,70,70,' + eg + ')'; x.fillRect(bx + s * 30 - 14, by - 270, 28, 14); x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(255,70,70,' + eg + ')', 64), bx + s * 30 - 26, by - 288, 52, 52); x.globalCompositeOperation = 'source-over'; });
      x.beginPath(); x.moveTo(bx, by - 300); x.lineTo(bx, by - 340); x.strokeStyle = OL; x.lineWidth = 5; x.stroke(); x.beginPath(); x.arc(bx, by - 344, 9, 0, TAU); x.fillStyle = Math.sin(t * 5) > 0 ? '#ff4b5c' : gold; x.fill(); x.stroke();
      if (b.phase === 3 && Math.random() < 0.3) K.burst(bx + K.rand(-140, 140), by - K.rand(0, 200), 2, 'fire', 120);
      x.restore();
    }
  });

  // ================================================================ NULLA, THE HOLLOW QUEEN
  BWBOSS.register({
    id: 'nulla', name: 'Nulla', hudTitle: 'NULLA, THE HOLLOW QUEEN', awakens: 'THE VOID OPENS', color: '#c39bff', flash: '190,140,255', parts: 'void',
    story: 'The queen of the empty space between stars. She blinks around the arena, throws cards that curve, and opens rifts that pull you in.',
    phaseText: { 2: 'SHE SPLITS IN THREE', 3: 'TOTAL ECLIPSE' }, hp: 10000, hit: 110, requires: 'gearlord',
    pet: 'voidling', petName: 'Voidling', title: 'VOIDWALKER',
    tint: { 2: 'rgba(120,60,255,.10)', 3: 'rgba(0,0,0,.25)' }, vignette: { 1: 'rgba(8,0,20,.72)', 2: 'rgba(20,0,40,.75)', 3: 'rgba(0,0,0,.85)' },
    floor: function (x, S, R, K) {
      var cx = S / 2, cy = S / 2, rnd = seeded(23);
      x.fillStyle = '#04020a'; x.fillRect(0, 0, S, S);
      x.save(); x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.clip();
      var g = x.createRadialGradient(cx, cy, 40, cx, cy, R); g.addColorStop(0, '#2a1450'); g.addColorStop(1, '#0c0620'); x.fillStyle = g; x.fillRect(0, 0, S, S);
      for (var i = 0; i < 380; i++) { var r = rnd() * 2.2; x.fillStyle = 'rgba(' + (200 + rnd() * 55 | 0) + ',' + (190 + rnd() * 65 | 0) + ',255,' + (0.3 + rnd() * 0.7) + ')'; x.beginPath(); x.arc(rnd() * S, rnd() * S, r, 0, TAU); x.fill(); }
      x.save(); x.translate(cx, cy); x.strokeStyle = 'rgba(195,155,255,.45)'; x.lineWidth = 4;
      [R - 60, R - 180, 300].forEach(function (rr) { x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.stroke(); });
      for (var j = 0; j < 12; j++) { x.save(); x.rotate(j / 12 * TAU); x.translate(0, -(R - 120)); x.beginPath(); x.moveTo(0, -24); x.lineTo(14, 0); x.lineTo(0, 24); x.lineTo(-14, 0); x.closePath(); x.stroke(); x.restore(); }
      x.restore(); x.restore();
      x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.lineWidth = 60; x.strokeStyle = '#1a0d33'; x.stroke(); x.lineWidth = 8; x.strokeStyle = '#c39bff'; x.beginPath(); x.arc(cx, cy, R + 12, 0, TAU); x.stroke();
    },
    decor: function (x, t, K) {   // floating crystals
      for (var i = 0; i < 9; i++) { var a = i / 9 * TAU + t * 0.05, cx = Math.cos(a) * (K.ARENA_R + 20), cy = Math.sin(a) * (K.ARENA_R + 20) - 60 + Math.sin(t * 1.5 + i) * 12;
        x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(170,110,255,.5)', 96), cx - 50, cy - 50, 100, 100); x.globalCompositeOperation = 'source-over';
        x.beginPath(); x.moveTo(cx, cy - 34); x.lineTo(cx + 16, cy); x.lineTo(cx, cy + 34); x.lineTo(cx - 16, cy); x.closePath(); x.fillStyle = '#b388ff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke(); }
    },
    overlay: function (x, t, b, K) {
      if (b.phase !== 3 || !K.p) return;
      // Total eclipse: only a pool of light around you, and her eyes in the dark.
      var cam = K.G.cam, z = cam.z, sx = (K.p.x - cam.x) * z + K.W / 2, sy = (K.p.y - 30 - cam.y) * z + K.H / 2, R = (300 + Math.sin(t * 2) * 12) * z;
      var g = x.createRadialGradient(sx, sy, R * 0.35, sx, sy, R); g.addColorStop(0, 'rgba(4,0,12,0)'); g.addColorStop(1, 'rgba(4,0,12,.93)'); x.fillStyle = g; x.fillRect(0, 0, K.W, K.H);
      var bx = (b.x - cam.x) * z + K.W / 2, by = (b.y - 230 - cam.y) * z + K.H / 2;
      x.globalCompositeOperation = 'lighter'; [-1, 1].forEach(function (s2) { x.drawImage(K.glow('rgba(170,110,255,.95)', 64), bx + s2 * 17 * z - 22 * z, by - 22 * z, 44 * z, 44 * z); }); x.globalCompositeOperation = 'source-over';
      K.G.bul.forEach(function (q) { var qx = (q.x - cam.x) * z + K.W / 2, qy = (q.y - cam.y) * z + K.H / 2; x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow(q.col || 'rgba(170,110,255,1)', 32), qx - 10 * z, qy - 10 * z, 20 * z, 20 * z); x.globalCompositeOperation = 'source-over'; });
    },
    newBoss: function () { return { fade: 1, orb: 0 }; },
    move: function (b, dt, K) {
      var t = K.G.t; b.orb += dt; if (b.tp) { b.tp.t += dt; var u = b.tp.t / 0.7; b.fade = u < 0.5 ? 1 - u * 2 : (u - 0.5) * 2; if (u >= 0.5 && !b.tp.moved) { b.tp.moved = true; b.x = b.tp.x; b.y = b.tp.y; } if (u >= 1) { b.tp = null; b.fade = 1; } }
      else { b.x = K.lerp(b.x, b.hx != null ? b.hx : 0, dt * 0.8); b.y = K.lerp(b.y, (b.hy != null ? b.hy : -300) + Math.sin(t * 1.6) * 16, dt * 2); }
    },
    pool: { 1: ['cards', 'blink', 'rift', 'starfall'], 2: ['cards', 'blink', 'rift', 'starfall', 'clones'], 3: ['cards', 'blink', 'rift', 'starfall', 'clones', 'eclipse'] },
    can: function (k, b, K) { return (k !== 'clones' || K.G.mobs.length < 2) && (k !== 'rift' || !K.G.haz.some(function (h) { return h.k === 'rift'; })); },
    attacks: {
      cards: function (b, d, dt, K) {
        var waves = b.phase === 1 ? 3 : 4, n = [0, 6, 8, 10][b.phase];
        if (d.w == null) { d.w = 0; d.next = 0.3; }
        if (d.w < waves && b.st >= d.next) { var a0 = aimAt(b, K.p, 120), s = d.w % 2 ? 1 : -1; for (var i = 0; i < n; i++) { var a = a0 + (i - (n - 1) / 2) * 0.2; shoot(K, { x: b.x, y: b.y - 120, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, r: 12, d: 11, life: 4, turn: s * 0.6, draw: true, kind: 'card', col: 'rgba(195,155,255,.8)' }); } K.sfx('pb_arrow'); d.w++; d.next = b.st + 0.55; }
        return d.w >= waves && b.st > d.next + 0.4;
      },
      blink: function (b, d, dt, K) {
        if (!d.go) { d.go = true; var a = K.rand(0, TAU), r = K.rand(200, 420); b.hx = K.clamp(Math.cos(a) * r, -420, 420); b.hy = K.clamp(-300 + Math.sin(a) * r * 0.5, -500, 100); b.tp = { t: 0, x: b.hx, y: b.hy }; K.sfx('pb_dash'); K.burst(b.x, b.y - 100, 30, 'void', 300); }
        if (b.st > 0.75 && !d.fire) { d.fire = true; K.burst(b.x, b.y - 100, 30, 'void', 300); var n = [0, 16, 20, 24][b.phase]; for (var i = 0; i < n; i++) { var a2 = i / n * TAU; shoot(K, { x: b.x, y: b.y - 100, vx: Math.cos(a2) * 260, vy: Math.sin(a2) * 260, r: 11, d: 10, life: 4, col: 'rgba(170,110,255,1)', core: '#f0e6ff', pk: 'void' }); } K.sfx('pb_nova'); }
        return b.st > 1.5;
      },
      rift: function (b, d, dt, K) {
        if (!d.done) { d.done = true; var p = K.p; K.G.haz.push({ k: 'rift', x: inArena(p.x + K.rand(-200, 200), K), y: inArena(p.y + K.rand(-160, 160), K), r: 70, t: 0, tel: 0.8, noHit: true, stay: b.phase === 3 ? 5 : 4, pull: 260 + b.phase * 60 }); K.sfx('pb_charge'); }
        return b.st > 1.4;
      },
      starfall: function (b, d, dt, K) {
        if (!d.done) { d.done = true; var p = K.p, n = b.phase === 3 ? 20 : 16, R = 380, off = K.rand(0, TAU); for (var i = 0; i < n; i++) { var a = off + i / n * TAU, sx = p.x + Math.cos(a) * R, sy = p.y - 26 + Math.sin(a) * R; shoot(K, { x: sx, y: sy, vx: -Math.cos(a) * 280, vy: -Math.sin(a) * 280, r: 11, d: 11, life: 3.2, wait: 0.9, col: 'rgba(255,240,180,1)', core: '#fff', pk: 'star' }); } K.sfx('pb_charge'); }
        return b.st > 2.2;
      },
      clones: function (b, d, dt, K) {
        if (!d.done) { d.done = true; [-1, 1].forEach(function (s) { K.G.mobs.push({ k: 'clone', x: inArena(b.x + s * 320, K), y: inArena(b.y + 160, K), vx: 0, vy: 0, hp: 110, max: 110, r: 30, flash: 0, rise: 0.5, cd: 1 + s * 0.3, a: 0 }); }); K.burst(b.x, b.y, 40, 'void', 400); K.sfx('pb_roar'); }
        return b.st > 1.2;
      },
      eclipse: function (b, d, dt, K) {
        if (b.st < 0.7) { b.charge = 1; return false; }
        if (!d.beam) { d.beam = true; for (var q = 0; q < 2; q++) K.G.beams.push({ a: q * Math.PI, va: 0.55, oy: 100, t: 0, life: 4, w: 30, d: 13, rgb: '170,110,255', len: 1300 }); K.sfx('pb_beam'); }
        d.acc = (d.acc || 0) + dt; while (d.acc > 0.16) { d.acc -= 0.16; d.k = (d.k || 0) + 1; for (var arm = 0; arm < 4; arm++) { var a = d.k * 0.21 * (arm % 2 ? -1 : 1) + arm * TAU / 4; shoot(K, { x: b.x, y: b.y - 100, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, r: 10, d: 10, life: 4.5, col: arm % 2 ? 'rgba(92,242,255,1)' : 'rgba(255,110,199,1)', core: '#fff', pk: 'void' }); } }
        return b.st > 4.8;
      }
    },
    hazTick: function (hz, dt, K) {
      if (hz.k !== 'rift') return; var p = K.p; if (!p || p.dead) return;
      var dx = hz.x - p.x, dy = hz.y - p.y, d = Math.hypot(dx, dy) || 1, f = hz.pull * Math.min(1, 700 / (d + 200));
      if (p.dodge <= 0) { p.x += dx / d * f * dt; p.y += dy / d * f * dt; }
      if (d < 50 && !hz.cd) { hz.cd = 0.6; K.hurtPlayer(14, hz.x, hz.y, 200); } if (hz.cd) { hz.cd = Math.max(0, hz.cd - dt) || 0; }
      if (Math.random() < 0.5) { var a = K.rand(0, TAU); K.G.parts.push({ x: hz.x + Math.cos(a) * 160, y: hz.y + Math.sin(a) * 100, vx: -Math.cos(a) * 300, vy: -Math.sin(a) * 200, life: 0.5, t: 0, r: 3, col: '#c39bff', g: 0, add: true }); }
    },
    drawHaz: function (x, hz, t, K) {
      if (hz.k !== 'rift') return false;
      var u = K.clamp(hz.t / hz.tel, 0, 1), end = hz.tel + hz.stay, al = hz.t > end - 0.5 ? (end - hz.t) / 0.5 : 1, r = hz.r * u;
      x.globalAlpha = Math.max(0, al);
      x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(150,90,255,.7)', 128), hz.x - r * 2.2, hz.y - r * 1.6, r * 4.4, r * 3.2); x.globalCompositeOperation = 'source-over';
      for (var i = 0; i < 3; i++) { x.save(); x.translate(hz.x, hz.y); x.scale(1, 0.62); x.rotate(t * (2 + i) * (i % 2 ? -1 : 1)); x.strokeStyle = ['#c39bff', '#5cf2ff', '#ff6ec7'][i]; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, r * (1.4 - i * 0.3), 0, 4.2); x.stroke(); x.restore(); }
      x.fillStyle = '#000'; ell(x, hz.x, hz.y, r * 0.6, r * 0.38); x.fill();
      x.globalAlpha = 1; return true;
    },
    drawBul: function (x, q, t, K) {
      var a = Math.atan2(q.vy, q.vx); x.save(); x.translate(q.x, q.y); x.rotate(a + t * 8);
      K.rrect(x, -10, -14, 20, 28, 4); x.fillStyle = '#f4ecff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = '#7b4dff'; x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 0); x.lineTo(0, 7); x.lineTo(-5, 0); x.closePath(); x.fill(); x.restore();
    },
    mobTick: function (m, dt, K) {
      var p = K.p; m.a += dt; m.cd -= dt; var dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
      var want = d > 360 ? 1 : d < 240 ? -1 : 0; m.vx = K.lerp(m.vx, (dx / d * want + -dy / d * 0.6) * 160, dt * 2); m.vy = K.lerp(m.vy, (dy / d * want + dx / d * 0.6) * 160, dt * 2);
      if (m.cd <= 0) { m.cd = 1.6; var a0 = Math.atan2(p.y - 26 - (m.y - 60), dx); for (var i = -2; i <= 2; i++) shoot(K, { x: m.x, y: m.y - 60, vx: Math.cos(a0 + i * 0.18) * 230, vy: Math.sin(a0 + i * 0.18) * 230, r: 10, d: 9, life: 3.5, col: 'rgba(170,110,255,1)', core: '#f0e6ff', pk: 'void' }); K.sfx('pb_shot'); }
    },
    drawMob: function (x, m, t, K) {
      x.globalAlpha = 0.75; queen(x, m.x, m.y, 0.45, t, m.flash > 0, 0, K); x.globalAlpha = 1;
      var w = 50; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(m.x - w / 2, m.y - 150, w, 5); x.fillStyle = '#c39bff'; x.fillRect(m.x - w / 2, m.y - 150, w * Math.max(0, m.hp / m.max), 5);
    },
    draw: function (x, b, t, K) {
      var die = b.dying ? Math.min(1, b.dying / 4) : 0; x.save(); x.globalAlpha = Math.max(0, b.fade) * (1 - die * 0.6);
      x.fillStyle = 'rgba(0,0,0,.3)'; ell(x, b.x, b.y + 120, 150, 30); x.fill();
      queen(x, b.x, b.y + 110, 1, t, b.flash > 0.85, b.charge, K);
      for (var i = 0; i < 5; i++) { var a = b.orb * 1.4 + i / 5 * TAU, ox = b.x + Math.cos(a) * 210, oy = b.y - 120 + Math.sin(a) * 70; x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(92,242,255,.6)', 64), ox - 26, oy - 26, 52, 52); x.globalCompositeOperation = 'source-over'; x.beginPath(); x.moveTo(ox, oy - 16); x.lineTo(ox + 9, oy); x.lineTo(ox, oy + 16); x.lineTo(ox - 9, oy); x.closePath(); x.fillStyle = '#bff8ff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 2.5; x.stroke(); }
      x.restore();
    }
  });
  // The Hollow Queen (and her shadow clones): a floating cloaked figure with a crown and a glowing mask.
  function queen(x, cx, cy, sc, t, flash, charge, K) {
    x.save(); x.translate(cx, cy); x.scale(sc, sc);
    var by = -230 + Math.sin(t * 1.6) * 8;
    x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(150,90,255,.45)', 256), -260, by - 180, 520, 520); x.globalCompositeOperation = 'source-over';
    // cloak
    x.beginPath(); x.moveTo(-60, by - 60); x.quadraticCurveTo(-170, by + 80, -150, by + 230);
    for (var i = 0; i < 6; i++) { var xx = -150 + (i + 0.5) * 50; x.quadraticCurveTo(xx, by + 260 + Math.sin(t * 3 + i) * 14, xx + 25, by + 230); }
    x.quadraticCurveTo(170, by + 80, 60, by - 60); x.closePath();
    var g = x.createLinearGradient(0, by - 60, 0, by + 250); g.addColorStop(0, flash ? '#ffffff' : '#3b1c78'); g.addColorStop(1, flash ? '#e8dcff' : '#0d0620'); x.fillStyle = g; x.fill(); x.strokeStyle = OL; x.lineWidth = 5; x.stroke();
    x.strokeStyle = 'rgba(195,155,255,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, by - 40); x.lineTo(0, by + 220); x.stroke();
    // sleeves / hands
    [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(s * 50, by - 30); x.quadraticCurveTo(s * 150, by + 10 + Math.sin(t * 2 + s) * 10, s * 170, by + 70); x.lineTo(s * 120, by + 80); x.quadraticCurveTo(s * 100, by + 20, s * 40, by + 10); x.closePath(); x.fillStyle = flash ? '#fff' : '#2a1450'; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke(); x.beginPath(); x.arc(s * 150, by + 80, 14, 0, TAU); x.fillStyle = '#e8dcff'; x.fill(); x.stroke(); });
    // hood + mask
    x.beginPath(); x.ellipse(0, by - 90, 70, 80, 0, 0, TAU); x.fillStyle = flash ? '#fff' : '#24104a'; x.fill(); x.strokeStyle = OL; x.lineWidth = 5; x.stroke();
    x.beginPath(); x.ellipse(0, by - 84, 44, 54, 0, 0, TAU); x.fillStyle = '#f4ecff'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke();
    var eg = 0.7 + 0.3 * Math.sin(t * 4) + (charge || 0) * 0.3;
    [-1, 1].forEach(function (s) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(150,90,255,' + Math.min(1, eg) + ')', 64), s * 18 - 20, by - 112, 40, 40); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#1b0a3a'; x.beginPath(); x.ellipse(s * 18, by - 92, 9, 14, s * 0.3, 0, TAU); x.fill(); });
    x.strokeStyle = '#7b4dff'; x.lineWidth = 3; x.beginPath(); x.moveTo(-14, by - 58); x.quadraticCurveTo(0, by - 50, 14, by - 58); x.stroke();
    // crown
    x.beginPath(); x.moveTo(-52, by - 150); for (var k = 0; k < 5; k++) { x.lineTo(-52 + k * 26 + 13, by - 196 - (k === 2 ? 20 : 0)); x.lineTo(-52 + (k + 1) * 26, by - 150); } x.closePath(); x.fillStyle = '#ffd166'; x.fill(); x.strokeStyle = OL; x.lineWidth = 4; x.stroke();
    x.fillStyle = '#5cf2ff'; x.beginPath(); x.arc(0, by - 178, 7, 0, TAU); x.fill();
    if (charge > 0) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(195,155,255,.9)', 128), -110, by - 200, 220, 220); x.globalCompositeOperation = 'source-over'; }
    x.restore();
  }
})();
