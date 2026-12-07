/* ============================================================
   Each Boss Gate boss has its own three weapons, built to beat it:
   fire against Glacia, lightning against Gearlord, light against Nulla.
   A weapon can define attack (while the button is held), ability (Q / right click),
   tick (every frame: charging, channels, shields), release, draw (in the hand) and drawFx.
   ============================================================ */
(function () {
  if (!window.BWBOSS || !BWBOSS.defs) return;
  var D = BWBOSS.defs(), TAU = Math.PI * 2, OL = '#1b1636';
  function G(K) { return K.G; }
  function stroke(x, w, c) { x.strokeStyle = c || OL; x.lineWidth = w; x.stroke(); }
  function addGlow(x, K, col, cx, cy, w) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow(col, 64), cx - w / 2, cy - w / 2, w, w); x.globalCompositeOperation = 'source-over'; }
  // A melee hit in an arc in front of the player. Returns whether anything was hit.
  function melee(p, a, K, o) {
    var g = G(K), b = g.boss, cx = p.x, cy = p.y - 28, ang = Math.atan2(a.y, a.x), hit = false;
    if (!b.dying && K.inArc(cx, cy, ang, o.arc, o.reach, b.x, b.y - 40, K.BOSS_HIT)) { K.hurtBoss(o.dmg, b.x + (cx - b.x) * 0.5, b.y - 40 + (cy - b.y) * 0.4); hit = true; if (o.onBoss) o.onBoss(); }
    g.mobs.forEach(function (m) { if (!m.dead && K.inArc(cx, cy, ang, o.arc, o.reach, m.x, m.y - 14, m.r)) { K.hurtMob(m, o.dmg * (o.mobMul || 1.3), a); hit = true; } });
    if (o.clear) g.bul = g.bul.filter(function (q) { return !K.inArc(cx, cy, ang, o.arc, o.reach, q.x, q.y, q.r); });
    if (hit) { K.sfx(o.big ? 'crit' : 'hit'); g.shake = Math.max(g.shake, o.big ? 9 : 4); K.hitstop(o.big ? 0.07 : 0.035); }
    return hit;
  }
  function nearestTargets(K, x, y, range, skip) {
    var g = G(K), b = g.boss, list = [];
    if (!b.dying && !skip.boss) { var bd = Math.hypot(b.x - x, b.y - 60 - y) - K.BOSS_HIT; if (bd < range) list.push({ boss: true, x: b.x, y: b.y - 60, d: bd }); }
    g.mobs.forEach(function (m, i) { if (m.dead || skip['m' + i]) return; var d = Math.hypot(m.x - x, m.y - 20 - y); if (d < range) list.push({ m: m, i: i, x: m.x, y: m.y - 20, d: d }); });
    return list.sort(function (a, c) { return a.d - c.d; });
  }
  function zap(x, x0, y0, x1, y1, col, w) { x.beginPath(); x.moveTo(x0, y0); var n = 7; for (var i = 1; i < n; i++) { var u = i / n; x.lineTo(x0 + (x1 - x0) * u + (Math.random() - 0.5) * 26, y0 + (y1 - y0) * u + (Math.random() - 0.5) * 26); } x.lineTo(x1, y1); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.stroke(); }

  // ================================================================ against GLACIA: fire
  if (D.glacia) D.glacia.weapons = {
    maul: { key: 'maul', name: 'Magma Maul', role: 'Brawler', c: '#ff6a2b', hp: 170, spd: 280, abCd: 7,
      desc: 'A huge burning hammer. Slow swings that set Glacia on fire and smash ice crystals.', ab: 'Eruption: leap to where you aim and slam down, melting every shard nearby.', st: { Damage: 5, Range: 2, Speed: 2, Health: 5 },
      attack: function (p, a, K) {
        p.atk = 0.58; p.swing = 0.26; p.swingA = Math.atan2(a.y, a.x); p.vx += a.x * 200; p.vy += a.y * 200; K.sfx('swing');
        var hit = melee(p, a, K, { dmg: 62, reach: 175, arc: 1.9, mobMul: 2.2, big: true, onBoss: function () { K.burnBoss(20, 2.5); } });
        if (hit) K.burst(p.x + a.x * 120, p.y - 30 + a.y * 120, 18, 'fire', 320);
      },
      ability: function (p, a, K) {
        var dist = 300, tx = p.x + a.x * dist, ty = p.y + a.y * dist, r = Math.hypot(tx, ty); if (r > K.ARENA_R - 60) { tx *= (K.ARENA_R - 60) / r; ty *= (K.ARENA_R - 60) / r; }
        p.leap = { t: 0, x0: p.x, y0: p.y, x1: tx, y1: ty }; p.ifr = Math.max(p.ifr, 0.55); p.ab = this.abCd; K.sfx('pb_dash');
      },
      tick: function (p, dt, held, K) {
        if (!p.leap) return; var L = p.leap; L.t += dt; var u = Math.min(1, L.t / 0.42);
        p.x = K.lerp(L.x0, L.x1, u); p.y = K.lerp(L.y0, L.y1, u); p.vx = p.vy = 0; p.lift = Math.sin(u * Math.PI) * 90;
        if (u >= 1) { p.leap = null; p.lift = 0; var g = G(K), b = g.boss;
          K.sfx('pb_slam'); g.shake = 22; K.burst(p.x, p.y, 60, 'fire', 520); K.ring(p.x, p.y, '#ff6a2b', 260, 0.5, 18);
          g.bul = g.bul.filter(function (q) { return Math.hypot(q.x - p.x, q.y - p.y) > 240; });
          g.haz = g.haz.filter(function (h) { return h.k !== 'frost' || Math.hypot(h.x - p.x, h.y - p.y) > 260; });
          g.mobs.forEach(function (m) { if (Math.hypot(m.x - p.x, m.y - p.y) < 240) K.hurtMob(m, 220); });
          if (K.bossDist(p.x, p.y) < 240) { K.hurtBoss(190, p.x, p.y - 90); K.burnBoss(30, 4); }
        }
      },
      draw: function (x, ang, p, t) {
        var sw = p.swing > 0 ? 1 - p.swing / 0.26 : 1, a = p.swing > 0 ? ang + K_lerp(-1.6, 1.4, 1 - Math.pow(1 - sw, 3)) : ang + 1.1;
        if (p.swing > 0) { x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,120,40,' + (p.swing / 0.26) + ')'; x.lineWidth = 30; x.beginPath(); x.arc(0, 0, 120, ang - 1, ang + 1); x.stroke(); x.globalCompositeOperation = 'source-over'; }
        x.rotate(a);
        x.fillStyle = '#5a3418'; x.fillRect(0, -5, 86, 10); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(0, -5, 86, 10);
        x.beginPath(); x.roundRect ? x.roundRect(70, -30, 46, 60, 8) : x.rect(70, -30, 46, 60); x.fillStyle = '#3a2a2a'; x.fill(); stroke(x, 3.5);
        var gl = 0.6 + 0.4 * Math.sin(t * 8); x.fillStyle = 'rgba(255,' + (110 + gl * 80 | 0) + ',40,1)'; x.fillRect(78, -22, 30, 6); x.fillRect(78, -3, 30, 6); x.fillRect(78, 16, 30, 6);
        x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,140,40,' + (0.35 * gl) + ')'; x.beginPath(); x.arc(93, 0, 44, 0, TAU); x.fill(); x.globalCompositeOperation = 'source-over';
      },
      drawFx: function (x, p, t, K) { if (p.leap) { var L = p.leap, u = Math.min(1, L.t / 0.42); x.strokeStyle = 'rgba(255,106,43,.8)'; x.lineWidth = 4; x.setLineDash([10, 8]); x.beginPath(); x.ellipse(L.x1, L.y1, 240 * (0.4 + u * 0.6), 150 * (0.4 + u * 0.6), 0, 0, TAU); x.stroke(); x.setLineDash([]); } }
    },
    flare: { key: 'flare', name: 'Flare Crossbow', role: 'Hunter', c: '#ffb703', hp: 105, spd: 330, abCd: 6,
      desc: 'Burning bolts that keep Glacia on fire. Every hit makes the burn last longer.', ab: 'Flare Rain: three quick fans of burning bolts.', st: { Damage: 3, Range: 5, Speed: 5, Health: 2 },
      attack: function (p, a, K) {
        p.atk = 0.32; K.sfx('pb_arrow');
        G(K).shots.push(bolt(p, Math.atan2(a.y, a.x), 1250, 20, K));
      },
      ability: function (p, a, K) {
        p.ab = this.abCd; var base = Math.atan2(a.y, a.x), n = 0;
        (function vol() { if (!G(K) || n >= 3) return; for (var i = -2; i <= 2; i++) G(K).shots.push(bolt(p, base + i * 0.12, 1350, 24, K)); K.sfx('pb_arrow'); n++; setTimeout(vol, 150); })();
      },
      draw: function (x, ang, p, t) {
        x.rotate(ang); var kick = p.atk > 0.2 ? -6 : 0;
        x.fillStyle = '#6b4220'; x.fillRect(kick - 6, -5, 52, 10); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(kick - 6, -5, 52, 10);
        x.beginPath(); x.moveTo(kick + 34, -32); x.quadraticCurveTo(kick + 54, 0, kick + 34, 32); stroke(x, 7, OL); x.beginPath(); x.moveTo(kick + 34, -32); x.quadraticCurveTo(kick + 54, 0, kick + 34, 32); stroke(x, 4, '#ffb703');
        x.beginPath(); x.moveTo(kick + 34, -31); x.lineTo(kick + 8, 0); x.lineTo(kick + 34, 31); stroke(x, 1.5, '#fff3c4');
        if (p.atk < 0.1) { x.fillStyle = '#ff6a2b'; x.beginPath(); x.moveTo(kick + 60, 0); x.lineTo(kick + 48, -5); x.lineTo(kick + 48, 5); x.fill(); }
      }
    },
    lantern: { key: 'lantern', name: 'Sun Lantern', role: 'Mage', c: '#ffd166', hp: 120, spd: 295, abCd: 9, regen: true,
      desc: 'Hold to pour out a beam of sunlight. It melts ice shards it touches. Slowly heals you.', ab: 'Warmth: heal, stop the cold slowing you, and blast everything close.', st: { Damage: 4, Range: 4, Speed: 3, Health: 3 },
      attack: function () {},
      tick: function (p, dt, held, K) {
        p.beam = held ? Math.min(1, (p.beam || 0) + dt * 5) : Math.max(0, (p.beam || 0) - dt * 6);
        if (p.warm > 0) { p.warm -= dt; p.chill = 0; }
        if (!held) return;
        var g = G(K), b = g.boss, ang = Math.atan2(p.ay, p.ax), ox = p.x + p.ax * 30, oy = p.y - 34 + p.ay * 30, L = 620, ca = Math.cos(ang), sa = Math.sin(ang);
        function onBeam(tx, ty, r) { var dx = tx - ox, dy = ty - oy, al = dx * ca + dy * sa, pe = Math.abs(-dx * sa + dy * ca); return al > 0 && al < L + r && pe < 26 + r; }
        p.bAcc = (p.bAcc || 0) + dt;
        if (p.bAcc > 0.15) { p.bAcc = 0; if (!b.dying && onBeam(b.x, b.y - 40, K.BOSS_HIT * 0.8)) K.hurtBoss(11, b.x + K.rand(-30, 30), b.y - 60 - K.rand(0, 80)); g.mobs.forEach(function (m) { if (onBeam(m.x, m.y - 14, m.r)) K.hurtMob(m, 18); }); }
        g.bul = g.bul.filter(function (q) { if (onBeam(q.x, q.y, q.r)) { if (Math.random() < 0.5) K.burst(q.x, q.y, 3, 'fire', 120); return false; } return true; });
        p.vx *= 0.92; p.vy *= 0.92;
      },
      ability: function (p, a, K) {
        p.ab = this.abCd; var g = G(K); p.hp = Math.min(p.max, p.hp + Math.round(p.max * 0.3)); p.warm = 6; p.chill = 0;
        K.floatText(p.x, p.y - 90, '+' + Math.round(p.max * 0.3), '#7bff8a', 24, true); K.sfx('pb_nova'); K.ring(p.x, p.y - 20, '#ffd166', 300, 0.6, 16); K.burst(p.x, p.y - 30, 40, 'fire', 420);
        g.bul = g.bul.filter(function (q) { return Math.hypot(q.x - p.x, q.y - p.y) > 280; });
        g.mobs.forEach(function (m) { if (Math.hypot(m.x - p.x, m.y - p.y) < 280) K.hurtMob(m, 150); });
        if (K.bossDist(p.x, p.y) < 280) K.hurtBoss(110, p.x, p.y - 60);
      },
      draw: function (x, ang, p, t, K) {
        x.rotate(ang); x.strokeStyle = OL; x.lineWidth = 3; x.beginPath(); x.moveTo(0, 0); x.lineTo(26, 0); x.stroke();
        x.beginPath(); x.moveTo(26, -14); x.lineTo(54, -14); x.lineTo(58, 0); x.lineTo(54, 14); x.lineTo(26, 14); x.lineTo(22, 0); x.closePath(); x.fillStyle = '#c9902a'; x.fill(); x.stroke();
        var gl = 0.7 + 0.3 * Math.sin(t * 6) + (p.beam || 0) * 0.4; x.fillStyle = 'rgba(255,240,170,' + Math.min(1, gl) + ')'; x.fillRect(28, -9, 24, 18);
        if (K) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(255,210,100,.9)', 64), 10, -30, 60, 60); x.globalCompositeOperation = 'source-over'; }
      },
      drawFx: function (x, p, t, K) {
        if (!(p.beam > 0.02) || p.dead) return; var ang = Math.atan2(p.ay, p.ax), ox = p.x + p.ax * 50, oy = p.y - 34 + p.ay * 50, w = 22 * p.beam;
        x.save(); x.translate(ox, oy); x.rotate(ang); x.globalCompositeOperation = 'lighter';
        var g = x.createLinearGradient(0, -w * 2, 0, w * 2); g.addColorStop(0, 'rgba(255,170,40,0)'); g.addColorStop(0.35, 'rgba(255,190,70,.75)'); g.addColorStop(0.5, 'rgba(255,255,230,1)'); g.addColorStop(0.65, 'rgba(255,190,70,.75)'); g.addColorStop(1, 'rgba(255,170,40,0)');
        x.fillStyle = g; x.fillRect(0, -w * 2, 600, w * 4); for (var i = 0; i < 6; i++) { var u = ((t * 2 + i / 6) % 1); x.fillStyle = 'rgba(255,255,220,' + (1 - u) + ')'; x.beginPath(); x.arc(u * 600, Math.sin(t * 9 + i) * w, 4, 0, TAU); x.fill(); }
        x.restore();
      }
    }
  };
  function bolt(p, ang, sp, d, K) {
    return { k: 'flare', x: p.x, y: p.y - 30, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, d: d, life: 0.9, hit: {},
      onHit: function () { K.burnBoss(16, 3.5); K.burst(this.x, this.y, 8, 'fire', 200); },
      draw: function (x, s) { var an = Math.atan2(s.vy, s.vx); x.save(); x.translate(s.x, s.y); x.rotate(an); x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(255,150,40,.95)', 64), -40, -16, 64, 32); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#ffe3a1'; x.fillRect(-22, -2, 26, 4); x.fillStyle = '#ff6a2b'; x.beginPath(); x.moveTo(10, 0); x.lineTo(0, -6); x.lineTo(0, 6); x.closePath(); x.fill(); x.restore(); },
      upd: function (s) { if (Math.random() < 0.5) G(K).parts.push({ x: s.x, y: s.y, vx: K.rand(-30, 30), vy: K.rand(-30, 30), life: 0.25, t: 0, r: K.rand(2, 4), col: '#ffb703', g: -40, add: true }); } };
  }
  function K_lerp(a, b, u) { return a + (b - a) * u; }

  // ================================================================ against GEARLORD: lightning
  if (D.gearlord) D.gearlord.weapons = {
    spear: { key: 'spear', name: 'Arc Spear', role: 'Lancer', c: '#5cf2ff', hp: 150, spd: 305, abCd: 6,
      desc: 'Long-reach thrusts. Every fourth thrust throws a bolt of lightning.', ab: 'Thunder Lunge: dash through everything in a line, shocking drones.', st: { Damage: 4, Range: 3, Speed: 4, Health: 4 },
      attack: function (p, a, K) {
        p.atk = 0.3; p.swing = 0.18; p.combo = (p.combo || 0) + 1; K.sfx('swing'); p.vx += a.x * 160; p.vy += a.y * 160;
        melee(p, a, K, { dmg: 34, reach: 235, arc: 0.55, mobMul: 1.5 });
        if (p.combo % 4 === 0) { var an = Math.atan2(a.y, a.x); G(K).shots.push({ k: 'zap', x: p.x, y: p.y - 30, vx: Math.cos(an) * 1500, vy: Math.sin(an) * 1500, d: 55, life: 0.7, pierce: true, hit: {}, draw: drawZap(K) }); K.sfx('pb_beam'); }
      },
      ability: function (p, a, K) { p.ab = this.abCd; p.lunge = 0.3; p.ldx = a.x; p.ldy = a.y; p.ifr = Math.max(p.ifr, 0.4); p.hitSet = {}; K.sfx('pb_dash'); },
      tick: function (p, dt, held, K) {
        if (!(p.lunge > 0)) return; p.lunge -= dt; p.vx = p.ldx * 1250; p.vy = p.ldy * 1250; p.ghosts.push({ x: p.x, y: p.y, t: 0 });
        var g = G(K); if (!p.hitSet.boss && K.bossDist(p.x, p.y - 30) < 90) { p.hitSet.boss = 1; K.hurtBoss(160, p.x, p.y - 70); K.sfx('crit'); K.hitstop(0.08); g.shake = 14; }
        g.mobs.forEach(function (m, i) { if (!p.hitSet['m' + i] && Math.hypot(m.x - p.x, m.y - p.y) < 120) { p.hitSet['m' + i] = 1; K.hurtMob(m, 160, { x: p.ldx, y: p.ldy }); m.stun = 3; } });
        if (Math.random() < 0.9) K.burst(p.x, p.y - 30, 2, 'steel', 140);
      },
      draw: function (x, ang, p) {
        var thrust = p.swing > 0 ? Math.sin((1 - p.swing / 0.18) * Math.PI) * 40 : 0; x.rotate(ang); x.translate(thrust - 20, 0);
        x.fillStyle = '#3a3f4a'; x.fillRect(0, -4, 120, 8); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(0, -4, 120, 8);
        x.beginPath(); x.moveTo(118, -12); x.lineTo(160, 0); x.lineTo(118, 12); x.closePath(); x.fillStyle = '#bff8ff'; x.fill(); x.stroke();
        x.fillStyle = '#5cf2ff'; x.fillRect(40, -6, 8, 12); x.fillRect(70, -6, 8, 12);
        if (Math.random() < 0.5) { x.strokeStyle = 'rgba(92,242,255,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(120, 0); x.lineTo(140 + Math.random() * 20, (Math.random() - 0.5) * 30); x.stroke(); }
      }
    },
    rail: { key: 'rail', name: 'Rail Cannon', role: 'Sniper', c: '#b6ff5c', hp: 100, spd: 320, abCd: 7,
      desc: 'Hold to charge, let go to fire. A full charge pierces everything for huge damage.', ab: 'Overclock: charge three times faster for 4 seconds.', st: { Damage: 5, Range: 5, Speed: 2, Health: 2 },
      attack: function () {},
      tick: function (p, dt, held, K) { if (p.oc > 0) p.oc -= dt; if (held && !(p.cool > 0)) { var was = p.charge || 0; p.charge = Math.min(1, was + dt * (p.oc > 0 ? 3 : 1) / 1.1); if (was < 1 && p.charge >= 1) K.sfx('pb_charge'); p.vx *= 0.94; p.vy *= 0.94; } if (p.cool > 0) p.cool -= dt; },
      release: function (p, a, K) {
        var c = p.charge || 0; p.charge = 0; if (p.cool > 0) return; p.cool = 0.25; p.atk = 0.25;
        var an = Math.atan2(a.y, a.x), full = c >= 1, d = Math.round(16 + 150 * c * c);
        G(K).shots.push({ k: 'rail', x: p.x + a.x * 40, y: p.y - 30 + a.y * 40, vx: Math.cos(an) * 2600, vy: Math.sin(an) * 2600, d: d, life: 0.6, pierce: c > 0.5, hit: {}, w: 4 + c * 14, full: full,
          draw: function (x, s, t) { var an2 = Math.atan2(s.vy, s.vx); x.save(); x.translate(s.x, s.y); x.rotate(an2); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(182,255,92,.55)'; x.fillRect(-160, -s.w, 170, s.w * 2); x.fillStyle = '#f4ffe0'; x.fillRect(-120, -s.w / 3, 130, s.w / 1.5); x.globalCompositeOperation = 'source-over'; x.restore(); },
          onHit: function () { if (this.full) { K.ring(this.x, this.y, '#b6ff5c', 140, 0.35, 10); K.burst(this.x, this.y, 20, 'star', 300); } } });
        K.sfx(full ? 'pb_beam' : 'pb_shot'); if (full) { G(K).shake = Math.max(G(K).shake, 10); p.vx -= a.x * 500; p.vy -= a.y * 500; }
      },
      ability: function (p, a, K) { p.ab = this.abCd; p.oc = 4; K.sfx('pb_charge'); K.ring(p.x, p.y - 30, '#b6ff5c', 120, 0.4, 8); K.floatText(p.x, p.y - 90, 'OVERCLOCK', '#b6ff5c', 20, true); },
      draw: function (x, ang, p, t, K) {
        x.rotate(ang); var kick = p.atk > 0.15 ? -10 : 0, c = p.charge || 0;
        x.fillStyle = '#2a2f3a'; x.fillRect(kick - 8, -9, 70, 18); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(kick - 8, -9, 70, 18);
        x.fillStyle = '#5c6573'; x.fillRect(kick + 56, -5, 34, 10); x.strokeRect(kick + 56, -5, 34, 10);
        for (var i = 0; i < 4; i++) { x.fillStyle = c > (i + 1) / 4 - 0.01 ? '#b6ff5c' : '#14161c'; x.fillRect(kick + 4 + i * 13, -5, 9, 10); }
        if (c > 0.05 && K) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(182,255,92,' + c + ')', 64), kick + 64, -30 * c - 10, 60 * c + 20, 60 * c + 20); x.globalCompositeOperation = 'source-over'; }
      }
    },
    tesla: { key: 'tesla', name: 'Tesla Glove', role: 'Engineer', c: '#7c8cff', hp: 125, spd: 300, abCd: 9, regen: true,
      desc: 'Lightning jumps from your hand to the nearest target, then to two more. It fries missiles it touches.', ab: 'EMP: wipe out every bullet near you and stun the drones.', st: { Damage: 3, Range: 3, Speed: 4, Health: 3 },
      attack: function (p, a, K) {
        p.atk = 0.2; var g = G(K), sx = p.x + a.x * 30, sy = p.y - 34 + a.y * 30, skip = {}, from = { x: sx, y: sy }, arcs = [];
        // missiles in front get fried first
        var fried = 0; g.bul = g.bul.filter(function (q) { if (fried < 2 && Math.hypot(q.x - sx, q.y - sy) < 260 && (q.x - sx) * a.x + (q.y - sy) * a.y > 0) { fried++; arcs.push([from.x, from.y, q.x, q.y]); K.burst(q.x, q.y, 6, 'steel', 160); return false; } return true; });
        for (var hop = 0; hop < 3; hop++) {
          var tg = nearestTargets(K, from.x, from.y, hop ? 340 : 520, skip)[0]; if (!tg) break;
          arcs.push([from.x, from.y, tg.x, tg.y]);
          if (tg.boss) { skip.boss = 1; K.hurtBoss(19, tg.x + K.rand(-30, 30), tg.y + K.rand(-30, 30)); } else { skip['m' + tg.i] = 1; K.hurtMob(tg.m, 30); }
          from = tg;
        }
        if (!arcs.length) arcs.push([sx, sy, sx + a.x * 140, sy + a.y * 140]);   // nothing in reach: a short spark shows how far it goes
        p.arcs = arcs; p.arcT = 0.12; if (arcs.length > 1 || skip.boss) K.sfx('hit');
      },
      ability: function (p, a, K) {
        p.ab = this.abCd; var g = G(K); K.sfx('pb_nova'); g.shake = Math.max(g.shake, 12); K.ring(p.x, p.y - 20, '#7c8cff', 380, 0.6, 16); K.burst(p.x, p.y - 20, 40, 'steel', 420);
        var n = 0; g.bul = g.bul.filter(function (q) { if (Math.hypot(q.x - p.x, q.y - p.y) < 380) { n++; return false; } return true; });
        g.mobs.forEach(function (m) { if (Math.hypot(m.x - p.x, m.y - p.y) < 460) { m.stun = 3; K.hurtMob(m, 60); } });
        if (K.bossDist(p.x, p.y) < 380) K.hurtBoss(120, p.x, p.y - 60);
        if (n) K.floatText(p.x, p.y - 90, n + ' fried', '#7c8cff', 18);
      },
      tick: function (p, dt) { if (p.arcT > 0) p.arcT -= dt; },
      draw: function (x, ang, p, t) {
        x.rotate(ang); x.beginPath(); x.roundRect ? x.roundRect(4, -14, 34, 28, 8) : x.rect(4, -14, 34, 28); x.fillStyle = '#4a4f8c'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke();
        for (var i = 0; i < 3; i++) { x.fillStyle = '#c9d3df'; x.fillRect(36, -12 + i * 9, 14, 6); x.strokeRect(36, -12 + i * 9, 14, 6); }
        x.beginPath(); x.arc(20, 0, 6, 0, TAU); x.fillStyle = (Math.sin(t * 10) > 0) ? '#bff8ff' : '#7c8cff'; x.fill();
      },
      drawFx: function (x, p) { if (!(p.arcT > 0) || !p.arcs) return; x.globalCompositeOperation = 'lighter'; p.arcs.forEach(function (a) { zap(x, a[0], a[1], a[2], a[3], 'rgba(124,140,255,.9)', 6); zap(x, a[0], a[1], a[2], a[3], 'rgba(230,240,255,1)', 2); }); x.globalCompositeOperation = 'source-over'; }
    }
  };
  function drawZap(K) { return function (x, s) { x.globalCompositeOperation = 'lighter'; var an = Math.atan2(s.vy, s.vx); zap(x, s.x - Math.cos(an) * 90, s.y - Math.sin(an) * 90, s.x, s.y, 'rgba(92,242,255,.9)', 6); zap(x, s.x - Math.cos(an) * 90, s.y - Math.sin(an) * 90, s.x, s.y, '#ffffff', 2); x.globalCompositeOperation = 'source-over'; }; }

  // ================================================================ against NULLA: light
  var RAINBOW = ['#ff5a7a', '#ffd166', '#5ee08a', '#5cb8ff', '#b07cff'];
  if (D.nulla) D.nulla.weapons = {
    scythe: { key: 'scythe', name: 'Dawn Scythe', role: 'Reaper', c: '#ffe08a', hp: 160, spd: 300, abCd: 6,
      desc: 'Wide sweeping slashes. Every hit heals you a little.', ab: 'Sunwheel: spin for a second, cutting everything around you and every card that comes close.', st: { Damage: 4, Range: 3, Speed: 3, Health: 5 },
      attack: function (p, a, K) {
        p.atk = 0.4; p.swing = 0.24; p.side = -(p.side || 1); K.sfx('swing');
        var hit = melee(p, a, K, { dmg: 40, reach: 190, arc: 2.5, mobMul: 1.4, clear: true });
        if (hit && p.hp < p.max) { p.hp = Math.min(p.max, p.hp + 4); K.floatText(p.x, p.y - 80, '+4', '#7bff8a', 15); }
      },
      ability: function (p, a, K) { p.ab = this.abCd; p.spin = 1.1; p.spinAcc = 0; p.ifr = Math.max(p.ifr, 0.3); K.sfx('pb_dash'); },
      tick: function (p, dt, held, K) {
        if (!(p.spin > 0)) return; p.spin -= dt; p.spinAcc += dt; var g = G(K);
        g.bul = g.bul.filter(function (q) { return Math.hypot(q.x - p.x, q.y - p.y + 30) > 210; });
        if (p.spinAcc > 0.15) { p.spinAcc = 0; g.mobs.forEach(function (m) { if (Math.hypot(m.x - p.x, m.y - p.y) < 210) K.hurtMob(m, 45); }); if (K.bossDist(p.x, p.y - 30) < 210) { K.hurtBoss(34, p.x, p.y - 60); if (p.hp < p.max) p.hp = Math.min(p.max, p.hp + 3); } K.sfx('swing'); }
      },
      draw: function (x, ang, p, t) {
        var a = p.spin > 0 ? t * 22 : p.swing > 0 ? ang + (p.side || 1) * K_lerp(-1.9, 1.9, 1 - p.swing / 0.24) : ang + 0.8;
        if (p.swing > 0 || p.spin > 0) { x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,224,138,' + (p.spin > 0 ? 0.6 : p.swing / 0.24) + ')'; x.lineWidth = 22; x.beginPath(); if (p.spin > 0) x.arc(0, 0, 130, 0, TAU); else x.arc(0, 0, 130, ang - 1.3, ang + 1.3); x.stroke(); x.globalCompositeOperation = 'source-over'; }
        x.rotate(a); x.fillStyle = '#4a3418'; x.fillRect(-10, -4, 110, 8); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(-10, -4, 110, 8);
        x.beginPath(); x.moveTo(96, -4); x.quadraticCurveTo(140, -40, 110, -86); x.quadraticCurveTo(122, -40, 88, -6); x.closePath(); x.fillStyle = '#fff3c4'; x.fill(); x.stroke();
        x.fillStyle = '#ffd166'; x.beginPath(); x.arc(96, 0, 7, 0, TAU); x.fill(); x.stroke();
      }
    },
    prism: { key: 'prism', name: 'Prism Bow', role: 'Ranger', c: '#ff8ad8', hp: 100, spd: 335, abCd: 6,
      desc: 'Arrows that split into three rainbow shards when they hit, great against clones.', ab: 'Spectrum: five colored arrows that chase the queen.', st: { Damage: 3, Range: 5, Speed: 5, Health: 2 },
      attack: function (p, a, K) { p.atk = 0.27; K.sfx('pb_arrow'); G(K).shots.push(prismArrow(p.x, p.y - 30, Math.atan2(a.y, a.x), 1200, 18, K, true)); },
      ability: function (p, a, K) { p.ab = this.abCd; var base = Math.atan2(a.y, a.x); for (var i = 0; i < 5; i++) { var s = prismArrow(p.x, p.y - 30, base + (i - 2) * 0.35, 900, 32, K, false); s.home = 5; s.life = 1.6; s.col = RAINBOW[i]; G(K).shots.push(s); } K.sfx('pb_arrow'); K.sfx('pb_arrow'); },
      draw: function (x, ang, p, t) {
        x.rotate(ang); var pull = p.atk > 0.12 ? 12 : 0;
        x.beginPath(); x.moveTo(6, -40); x.quadraticCurveTo(34, 0, 6, 40); stroke(x, 7, OL); var g = x.createLinearGradient(0, -40, 0, 40); RAINBOW.forEach(function (c, i) { g.addColorStop(i / 4, c); }); x.beginPath(); x.moveTo(6, -40); x.quadraticCurveTo(34, 0, 6, 40); stroke(x, 4, g);
        x.beginPath(); x.moveTo(6, -39); x.lineTo(-pull, 0); x.lineTo(6, 39); stroke(x, 1.5, '#fff');
        x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(20, -8); x.lineTo(30, 0); x.lineTo(20, 8); x.lineTo(12, 0); x.closePath(); x.fill(); stroke(x, 2);
      }
    },
    wand: { key: 'wand', name: 'Star Wand', role: 'Mage', c: '#c39bff', hp: 120, spd: 295, abCd: 10, regen: true,
      desc: 'Stars that chase whatever you aim near. Slowly heals you.', ab: 'Starshield: for three seconds, cards and bullets that touch you turn into stars and fly back.', st: { Damage: 3, Range: 4, Speed: 4, Health: 3 },
      attack: function (p, a, K) {
        p.atk = 0.3; var an = Math.atan2(a.y, a.x); K.sfx('pb_fire');
        G(K).shots.push(star(p.x + a.x * 30, p.y - 34 + a.y * 30, an + K.rand(-0.15, 0.15), 720, 21, K));
      },
      ability: function (p, a, K) { p.ab = this.abCd; p.shield = 3; K.sfx('pb_nova'); K.ring(p.x, p.y - 30, '#c39bff', 110, 0.5, 10); },
      tick: function (p, dt, held, K) {
        if (!(p.shield > 0)) return; p.shield -= dt; var g = G(K), b = g.boss;
        g.bul = g.bul.filter(function (q) { if (Math.hypot(q.x - p.x, q.y - (p.y - 30)) < 95) { var s = star(q.x, q.y, Math.atan2(b.y - 40 - q.y, b.x - q.x), 900, 16, K); s.home = 6; g.shots.push(s); return false; } return true; });
      },
      draw: function (x, ang, p, t) {
        x.rotate(ang); x.fillStyle = '#3b1c78'; x.fillRect(0, -3, 60, 6); x.strokeStyle = OL; x.lineWidth = 3; x.strokeRect(0, -3, 60, 6);
        x.save(); x.translate(68, 0); x.rotate(t * 3); starPath(x, 15, 7); x.fillStyle = '#ffe9ff'; x.fill(); stroke(x, 2.5); x.restore();
      },
      drawFx: function (x, p, t, K) { if (!(p.shield > 0)) return; x.save(); x.globalAlpha = Math.min(1, p.shield) * 0.85; x.strokeStyle = '#c39bff'; x.lineWidth = 5; x.beginPath(); x.arc(p.x, p.y - 30, 90 + Math.sin(t * 10) * 4, 0, TAU); x.stroke(); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(195,155,255,.15)'; x.fill(); x.restore(); }
    }
  };
  function starPath(x, r, ri) { x.beginPath(); for (var i = 0; i < 10; i++) { var a = i / 10 * TAU - Math.PI / 2, rr = i % 2 ? ri : r; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); }
  function star(x0, y0, ang, sp, d, K) {
    return { k: 'star', x: x0, y: y0, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, d: d, life: 1.6, hit: {}, home: 3.5,
      draw: function (x, s, t) { x.save(); x.translate(s.x, s.y); x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow('rgba(195,155,255,.9)', 64), -26, -26, 52, 52); x.globalCompositeOperation = 'source-over'; x.rotate(t * 8); starPath(x, 11, 5); x.fillStyle = '#fff'; x.fill(); x.restore(); } };
  }
  function prismArrow(x0, y0, ang, sp, d, K, splits) {
    return { k: 'prism', x: x0, y: y0, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, d: d, life: 0.9, hit: {}, col: '#ffffff',
      onHit: function () { if (!splits) return; var a0 = Math.atan2(this.vy, this.vx) + Math.PI; for (var i = -1; i <= 1; i++) { var s = prismArrow(this.x, this.y, a0 + i * 0.7, 700, 9, K, false); s.life = 0.5; s.col = RAINBOW[(i + 2) % 5]; s.hit = { boss: 1 }; G(K).shots.push(s); } K.burst(this.x, this.y, 10, 'star', 200); },
      draw: function (x, s) { var an = Math.atan2(s.vy, s.vx); x.save(); x.translate(s.x, s.y); x.rotate(an); x.globalCompositeOperation = 'lighter'; x.fillStyle = s.col; x.globalAlpha = 0.6; x.fillRect(-36, -4, 40, 8); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#fff'; x.fillRect(-22, -2, 26, 4); x.fillStyle = s.col; x.beginPath(); x.moveTo(10, 0); x.lineTo(0, -6); x.lineTo(0, 6); x.closePath(); x.fill(); x.restore(); } };
  }
})();
