/* ============================================================
   Big, detailed models for the Boss Gate bosses (bosses.js).
   Everything is drawn in code each frame: layered shading, rim light,
   moving parts, glows and particles. Replaces each boss's draw().
   ============================================================ */
(function () {
  if (!window.BWBOSS || !BWBOSS.defs) return;
  var D = BWBOSS.defs(), TAU = Math.PI * 2, OL = '#1b1636';
  function ell(x, a, b, rx, ry, rot) { x.beginPath(); x.ellipse(a, b, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); }
  function lg(x, x0, y0, x1, y1, stops) { var g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rg(x, cx, cy, r0, r1, stops, ox, oy) { var g = x.createRadialGradient(cx + (ox || 0), cy + (oy || 0), r0, cx, cy, r1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function add(x, K, col, cx, cy, w, h) { x.globalCompositeOperation = 'lighter'; x.drawImage(K.glow(col, 128), cx - w / 2, cy - (h || w) / 2, w, h || w); x.globalCompositeOperation = 'source-over'; }
  function u01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(v) { v = u01(v); return v * v * (3 - 2 * v); }
  function stroke(x, w, c) { x.strokeStyle = c || OL; x.lineWidth = w; x.lineJoin = 'round'; x.lineCap = 'round'; x.stroke(); }
  function bolt(x, x0, y0, x1, y1, n, jit, col, w) { x.beginPath(); x.moveTo(x0, y0); for (var i = 1; i < n; i++) { var u = i / n; x.lineTo(x0 + (x1 - x0) * u + (Math.random() - 0.5) * jit, y0 + (y1 - y0) * u + (Math.random() - 0.5) * jit); } x.lineTo(x1, y1); x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.stroke(); }
  function shard(x, cx, cy, h, w, rot, fill, light) {   // a faceted crystal
    x.save(); x.translate(cx, cy); x.rotate(rot || 0);
    x.beginPath(); x.moveTo(0, -h); x.lineTo(w, -h * 0.35); x.lineTo(w * 0.7, 0); x.lineTo(-w * 0.7, 0); x.lineTo(-w, -h * 0.35); x.closePath(); x.fillStyle = fill; x.fill(); stroke(x, 2.5);
    x.beginPath(); x.moveTo(0, -h); x.lineTo(w * 0.15, -h * 0.35); x.lineTo(0, 0); x.lineTo(-w, -h * 0.35); x.closePath(); x.fillStyle = light; x.fill();
    x.restore();
  }

  // ================================================================ GLACIA
  if (D.glacia) D.glacia.draw = function (x, b, t, K) {
    var st = b.state, s0 = b.st || 0;
    // poses: rear back before the frost breath then lunge, spread the wings for storms, rear up to roar, flinch when hit
    var rear = st === 'breath' ? (s0 < 0.9 ? smooth(s0 / 0.9) : Math.max(0, 1 - (s0 - 0.9) * 4)) : 0;
    var lunge = st === 'breath' && s0 >= 0.9 ? smooth((s0 - 0.9) * 5) * (s0 < 2.4 ? 1 : Math.max(0, 1 - (s0 - 2.4) * 5)) : 0;
    var roar = st === 'roar' ? Math.sin(u01(s0 / 1.8) * Math.PI) : 0, spread = Math.max(roar, st === 'blizzard' || st === 'icicles' ? smooth(s0 * 3) : 0);
    var nod = st === 'shards' ? Math.max(0, Math.sin(s0 * 12.5)) * 0.6 : 0, coil = st === 'snowlings' ? Math.sin(u01(s0 / 1.2) * Math.PI) : 0;
    var bx = b.x + (b.flash > 0.4 ? (Math.random() - 0.5) * 10 * b.flash : 0), by = b.y - coil * 30, fl = b.flash > 0.85, ph = b.phase, die = b.dying ? Math.min(1, b.dying / 4) : 0, ch = Math.max(b.charge, b.mouth * 0.7, rear);
    x.save(); x.globalAlpha = 1 - die * 0.6; x.translate(0, 30);
    var ice1 = fl ? '#ffffff' : '#bfefff', ice2 = fl ? '#eaf9ff' : '#6fc3ef', ice3 = fl ? '#d8f2ff' : '#2f78b8', deep = fl ? '#cfeaff' : '#16406e';
    // cold aura + rotating halo of shards behind everything
    add(x, K, 'rgba(110,200,255,.45)', bx, by - 150, 820, 700);
    add(x, K, 'rgba(200,245,255,.3)', bx, by - 250, 420, 420);
    for (var i = 0; i < 14; i++) { var a = i / 14 * TAU + t * 0.25, hx = bx + Math.cos(a) * 330, hy = by - 200 + Math.sin(a) * 150; add(x, K, 'rgba(160,230,255,.5)', hx, hy, 70); shard(x, hx, hy + 22, 46 + (i % 3) * 10, 13, a + Math.PI / 2, 'rgba(220,248,255,.9)', 'rgba(255,255,255,.75)'); }
    x.fillStyle = 'rgba(0,10,30,.35)'; ell(x, bx, by + 140, 290, 52); x.fill();
    // ---- wings: layered ice membrane on crystal bones
    var flap = Math.sin(b.wing * (1 + spread * 1.5)) * (0.22 + spread * 0.18) - spread * 0.45 + roar * 0.1;
    [-1, 1].forEach(function (s) {
      x.save(); x.translate(bx + s * 70, by - 175); x.rotate(s * (-0.28 + flap));
      var tips = [[s * 340, -230], [s * 390, -110], [s * 350, 0], [s * 280, 80], [s * 170, 110]];
      x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(s * 150, -260, tips[0][0], tips[0][1]);
      for (var k = 1; k < tips.length; k++) { var pv = tips[k - 1], q = tips[k]; x.quadraticCurveTo((pv[0] + q[0]) / 2 - s * 40, (pv[1] + q[1]) / 2 + 10, q[0], q[1]); }
      x.quadraticCurveTo(s * 80, 70, 0, 40); x.closePath();
      x.fillStyle = lg(x, 0, -230, s * 360, 110, [[0, 'rgba(235,252,255,.92)'], [0.5, 'rgba(150,220,255,.78)'], [1, 'rgba(60,140,220,.7)']]); x.fill(); stroke(x, 5);
      // frost veins on the membrane
      x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.5; for (var v = 0; v < 9; v++) { x.beginPath(); var vx = s * (60 + v * 30), vy = -60 + (v % 3) * 40; x.moveTo(vx, vy); x.lineTo(vx + s * 30, vy - 30); x.lineTo(vx + s * 55, vy - 10); x.stroke(); }
      // bones
      tips.forEach(function (q, k) { x.beginPath(); x.moveTo(0, 10); x.quadraticCurveTo(q[0] * 0.45, q[1] * 0.55 - 30, q[0], q[1]); stroke(x, 11, deep); stroke(x, 5, ice1); shard(x, q[0], q[1] + 6, 30 + k * 2, 8, s * (0.6 + k * 0.25), ice1, '#ffffff'); });
      x.restore();
    });
    // ---- coiled tail + body (drawn as a chain of shaded scales)
    var pts = [];
    for (var u = 0; u <= 1; u += 0.025) { var ang = -0.4 + u * TAU * 1.15 + t * 0.15, rr = 160 - u * 60; pts.push([bx + Math.cos(ang) * rr, by + 70 + Math.sin(ang) * rr * 0.32, 18 + u * 46]); }
    pts.forEach(function (q, i) {
      var r = q[2]; x.fillStyle = rg(x, q[0], q[1], 2, r * 1.3, [[0, ice1], [0.55, ice2], [1, ice3]], -r * 0.3, -r * 0.4); ell(x, q[0], q[1], r, r * 0.78); x.fill(); stroke(x, 3.5);
      if (i % 3 === 0) shard(x, q[0], q[1] - r * 0.55, r * 0.9, r * 0.32, (i % 2 ? 0.25 : -0.25), ice1, '#fff');
      if (ph === 3 && i % 4 === 1) { x.strokeStyle = 'rgba(120,240,255,' + (0.6 + 0.4 * Math.sin(t * 6 + i)) + ')'; x.lineWidth = 2; x.beginPath(); x.moveTo(q[0] - r * 0.5, q[1]); x.lineTo(q[0], q[1] - r * 0.3); x.lineTo(q[0] + r * 0.4, q[1] + r * 0.1); x.stroke(); }
    });
    // ---- neck: S-curve of plates rising to the head
    var hx = bx + 20 + Math.sin(t * 0.9) * 12 - rear * 50 + lunge * 70 + nod * 20, hy = by - 250 + Math.sin(t * 1.3) * 8 - rear * 70 - roar * 60 + lunge * 40 + nod * 25, n0 = pts[pts.length - 1], neck = [];
    for (var j = 0; j <= 12; j++) { var w = j / 12, c1x = n0[0] + 60, c1y = by - 40, c2x = hx - 90, c2y = by - 150, mx = (1 - w) * (1 - w) * (1 - w) * n0[0] + 3 * (1 - w) * (1 - w) * w * c1x + 3 * (1 - w) * w * w * c2x + w * w * w * hx, my = (1 - w) * (1 - w) * (1 - w) * n0[1] + 3 * (1 - w) * (1 - w) * w * c1y + 3 * (1 - w) * w * w * c2y + w * w * w * (hy + 40); neck.push([mx, my, 58 - w * 22]); }
    neck.forEach(function (q, i) { var r = q[2]; x.fillStyle = rg(x, q[0], q[1], 2, r * 1.3, [[0, ice1], [0.6, ice2], [1, ice3]], -r * 0.35, -r * 0.3); ell(x, q[0], q[1], r, r * 0.86); x.fill(); stroke(x, 3.5); ell(x, q[0] + r * 0.2, q[1] + r * 0.25, r * 0.55, r * 0.3); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill(); if (i % 2 === 0 && i < 11) shard(x, q[0] - r * 0.6, q[1] - r * 0.4, r * 0.8, r * 0.25, -0.7, ice1, '#fff'); });
    if (ch > 0.05) add(x, K, 'rgba(170,240,255,' + Math.min(1, ch) + ')', neck[8][0], neck[8][1], 160);
    // ---- head
    x.save(); x.translate(hx, hy); x.rotate(-roar * 0.45 - rear * 0.25 + lunge * 0.2); var jaw = Math.min(1, b.mouth * 0.5 + b.charge * 0.25 + roar * 0.9 + lunge * 0.4);
    // horn crown
    [[-60, -40, -2.2, 120], [-30, -58, -1.8, 140], [10, -62, -1.4, 120], [-80, -10, -2.6, 90]].forEach(function (h, k) { x.save(); x.translate(h[0], h[1]); x.rotate(h[2] + Math.PI / 2 + Math.sin(t * 2 + k) * 0.03); x.beginPath(); x.moveTo(-12, 0); x.quadraticCurveTo(-18, -h[3] * 0.6, 4, -h[3]); x.quadraticCurveTo(10, -h[3] * 0.5, 12, 0); x.closePath(); x.fillStyle = lg(x, -12, 0, 12, -h[3], [[0, ice2], [1, '#ffffff']]); x.fill(); stroke(x, 3.5); x.restore(); });
    // lower jaw
    x.save(); x.translate(-30, 12); x.rotate(jaw * 0.6);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(150, 6); x.lineTo(160, 18); x.quadraticCurveTo(80, 44, 0, 30); x.closePath(); x.fillStyle = lg(x, 0, 0, 0, 44, [[0, ice2], [1, ice3]]); x.fill(); stroke(x, 4);
    for (var tt = 0; tt < 7; tt++) { x.beginPath(); x.moveTo(30 + tt * 17, 4); x.lineTo(37 + tt * 17, -10); x.lineTo(44 + tt * 17, 4); x.closePath(); x.fillStyle = '#ffffff'; x.fill(); stroke(x, 1.5); }
    x.restore();
    // glowing mouth
    if (jaw > 0.05) { x.fillStyle = 'rgba(30,120,200,.9)'; ell(x, 60, 18, 80, 20 * jaw + 4, 0.08); x.fill(); add(x, K, 'rgba(170,245,255,' + Math.min(1, jaw * 1.5) + ')', 110, 20, 180, 120); }
    // skull
    x.beginPath(); x.moveTo(-90, -10); x.quadraticCurveTo(-80, -70, -10, -72); x.quadraticCurveTo(70, -70, 120, -30); x.lineTo(175, -8); x.quadraticCurveTo(185, 6, 170, 14); x.lineTo(-40, 18); x.quadraticCurveTo(-90, 20, -90, -10); x.closePath();
    x.fillStyle = rg(x, 20, -40, 10, 160, [[0, ice1], [0.6, ice2], [1, ice3]], -30, -20); x.fill(); stroke(x, 5);
    // brow ridge + face plates
    x.beginPath(); x.moveTo(-10, -60); x.quadraticCurveTo(50, -66, 100, -36); x.lineTo(90, -28); x.quadraticCurveTo(40, -48, -10, -46); x.closePath(); x.fillStyle = deep; x.fill(); stroke(x, 2.5);
    x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.moveTo(-60, -40); x.quadraticCurveTo(-20, -64, 40, -62); x.lineTo(30, -56); x.quadraticCurveTo(-20, -56, -56, -34); x.closePath(); x.fill();
    for (var sc = 0; sc < 4; sc++) { ell(x, 10 + sc * 32, -10, 12, 7, 0.1); x.fillStyle = 'rgba(47,120,184,.35)'; x.fill(); }
    // nostril vapour
    ell(x, 160, -6, 6, 4); x.fillStyle = deep; x.fill();
    for (var vp = 0; vp < 3; vp++) { var vu = (t * 0.8 + vp / 3) % 1; x.fillStyle = 'rgba(230,250,255,' + (0.45 * (1 - vu)) + ')'; ell(x, 170 + vu * 50, -10 - vu * 30, 6 + vu * 18, 5 + vu * 12); x.fill(); }
    // eye: slit pupil with a light trail
    var eg = 0.65 + b.eye * 0.35;
    add(x, K, 'rgba(90,230,255,' + eg + ')', 58, -38, 120, 80);
    x.beginPath(); x.moveTo(30, -38); x.quadraticCurveTo(58, -56, 86, -36); x.quadraticCurveTo(58, -26, 30, -38); x.closePath(); x.fillStyle = '#eaffff'; x.fill(); stroke(x, 3);
    x.fillStyle = '#00c8ff'; ell(x, 60, -39, 7, 9); x.fill(); x.fillStyle = OL; ell(x, 60, -39, 2.5, 8); x.fill();
    x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(120,235,255,' + (0.35 * eg) + ')'; x.lineWidth = 6; x.beginPath(); x.moveTo(30, -38); x.quadraticCurveTo(-20, -40 + Math.sin(t * 3) * 6, -70, -30 + Math.sin(t * 2) * 10); x.stroke(); x.globalCompositeOperation = 'source-over';
    x.restore();
    // drifting snow off the body + glints
    if (Math.random() < 0.5) K.G.parts.push({ x: bx + K.rand(-220, 220), y: by + K.rand(-260, 80), vx: K.rand(-30, 30), vy: K.rand(10, 50), life: 1.2, t: 0, r: K.rand(2, 4), col: '#ffffff', g: 0, add: true });
    for (var gl = 0; gl < 3; gl++) { var gu = (t * 0.6 + gl / 3) % 1, gx = bx + Math.sin(gl * 9.1 + Math.floor(t * 0.6 + gl / 3) * 3.7) * 200, gy = by - 120 + Math.cos(gl * 5.3 + Math.floor(t * 0.6 + gl / 3) * 2.1) * 140, gs = Math.sin(gu * Math.PI) * 14; x.fillStyle = '#fff'; x.beginPath(); x.moveTo(gx, gy - gs); x.lineTo(gx + gs * 0.25, gy); x.lineTo(gx, gy + gs); x.lineTo(gx - gs * 0.25, gy); x.closePath(); x.fill(); x.beginPath(); x.moveTo(gx - gs, gy); x.lineTo(gx, gy + gs * 0.25); x.lineTo(gx + gs, gy); x.lineTo(gx, gy - gs * 0.25); x.closePath(); x.fill(); }
    x.restore();
  };

  // ================================================================ GEARLORD
  function gear(x, cx, cy, r, teeth, rot, fill, hole) {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath();
    for (var i = 0; i < teeth; i++) { var a1 = i / teeth * TAU, a2 = (i + 0.5) / teeth * TAU, tw = 0.35 / teeth * TAU; x.lineTo(Math.cos(a1 - tw) * r, Math.sin(a1 - tw) * r); x.lineTo(Math.cos(a1) * r * 1.16, Math.sin(a1) * r * 1.16); x.lineTo(Math.cos(a1 + tw * 0.6) * r * 1.16, Math.sin(a1 + tw * 0.6) * r * 1.16); x.lineTo(Math.cos(a2 - tw) * r, Math.sin(a2 - tw) * r); }
    x.closePath(); x.fillStyle = fill; x.fill(); stroke(x, 3);
    for (var s = 0; s < 4; s++) { x.save(); x.rotate(s * TAU / 4 + 0.4); x.beginPath(); x.arc(r * 0.55, 0, r * 0.18, 0, TAU); x.fillStyle = 'rgba(20,20,30,.55)'; x.fill(); x.restore(); }
    x.beginPath(); x.arc(0, 0, r * (hole || 0.25), 0, TAU); x.fillStyle = '#20232b'; x.fill(); stroke(x, 2.5);
    x.restore();
  }
  function plate(x, K, a, b2, w, h, r, top, bot) { K.rrect(x, a, b2, w, h, r); x.fillStyle = lg(x, 0, b2, 0, b2 + h, [[0, top], [1, bot]]); x.fill(); stroke(x, 4); x.save(); K.rrect(x, a, b2, w, h, r); x.clip(); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(a, b2, w, Math.min(10, h * 0.2)); x.restore(); }
  function rivets(x, a, b2, w, n) { for (var i = 0; i < n; i++) { var rx = a + (i + 0.5) * w / n; x.beginPath(); x.arc(rx, b2, 4, 0, TAU); x.fillStyle = '#c6ccd6'; x.fill(); stroke(x, 1.5); } }
  if (D.gearlord) D.gearlord.draw = function (x, b, t, K) {
    var st = b.state, s0 = b.st || 0, pl = K.p;
    // poses: arms swing up to fire missiles, a hop on each stomp, slumping and venting steam when overheated, head tracks you
    var armUp = st === 'missiles' ? smooth(s0 * 4) : st === 'drones' ? smooth(s0 * 3) * 0.6 : 0, heat = st === 'overheat' ? smooth(s0 * 2) * (s0 < 3.5 ? 1 : Math.max(0, 1 - (s0 - 3.5) * 4)) : 0;
    var hop = Math.sin(Math.min(1, (b.jump || 0)) * Math.PI) * 46, aimLean = pl ? Math.max(-0.3, Math.min(0.3, (pl.x - b.x) / 700)) : 0, roar = st === 'roar' ? Math.sin(u01(s0 / 1.8) * Math.PI) : 0;
    var bx = b.x + (b.flash > 0.4 ? (Math.random() - 0.5) * 8 * b.flash : 0), by = b.y + heat * 18, fl = b.flash > 0.85, ph = heat > 0.2 ? 3 : b.phase, die = b.dying ? Math.min(1, b.dying / 4) : 0, gold = '#ffc14d';
    var hi = fl ? '#ffffff' : '#c3ccd8', mid = fl ? '#f0f4ff' : '#7e8a9c', lo = fl ? '#dde4f0' : '#454d5c', dk = fl ? '#ccd' : '#2a2f3a';
    var core = ph === 3 ? '255,60,40' : ph === 2 ? '255,150,40' : '90,220,255', step = Math.sin(t * 2.2);
    x.save(); x.globalAlpha = 1 - die * 0.6; x.translate(0, 45 - hop - roar * 20);
    add(x, K, 'rgba(' + core + ',.28)', bx, by - 120, 760, 620);
    x.fillStyle = 'rgba(0,0,0,.35)'; ell(x, bx, by + 150, 300, 50); x.fill();
    // back exhaust stacks with smoke and flame
    [-1, 1].forEach(function (s) { var ex = bx + s * 115, ey = by - 250; plate(x, K, ex - 20, ey - 120, 40, 130, 8, mid, lo); K.rrect(x, ex - 26, ey - 130, 52, 18, 6); x.fillStyle = dk; x.fill(); stroke(x, 3);
      var fh = 30 + Math.sin(t * 20 + s) * 8 + (ph - 1) * 18; add(x, K, 'rgba(255,140,40,.9)', ex, ey - 140 - fh / 2, 60, fh + 40); x.fillStyle = '#ffe3a1'; x.beginPath(); x.moveTo(ex - 10, ey - 128); x.quadraticCurveTo(ex + Math.sin(t * 18) * 5, ey - 128 - fh, ex + 10, ey - 128); x.closePath(); x.fill();
      for (var k = 0; k < 5; k++) { var su = (t * 0.7 + k / 5 + (s > 0 ? 0.1 : 0)) % 1; x.fillStyle = 'rgba(' + (ph === 3 ? '70,60,60' : '150,150,160') + ',' + (0.4 * (1 - su)) + ')'; ell(x, ex + Math.sin(t + k) * 14 + s * su * 30, ey - 160 - su * 200, 18 + su * 40, 14 + su * 30); x.fill(); } });
    // ---- legs with hydraulic pistons
    [-1, 1].forEach(function (s) {
      var lx = bx + s * 115, lift = Math.max(0, s * step) * 10;
      plate(x, K, lx - 52, by - 10 - lift, 104, 70, 18, mid, lo);
      x.fillStyle = lg(x, lx - 10, 0, lx + 10, 0, [[0, '#9aa3b0'], [0.5, '#f1f4f8'], [1, '#7c8594']]); x.fillRect(lx - 12 + s * 24, by + 50 - lift, 22, 60); stroke(x, 2);
      plate(x, K, lx - 40, by + 50 - lift, 60, 80, 14, lo, dk);
      plate(x, K, lx - 70, by + 118 - lift, 140, 40, 14, mid, lo); rivets(x, lx - 60, by + 140 - lift, 120, 5);
      x.fillStyle = gold; for (var st = 0; st < 4; st++) { x.save(); K.rrect(x, lx - 70, by + 118 - lift, 140, 12, 6); x.clip(); x.fillRect(lx - 70 + st * 36, by + 118 - lift, 18, 12); x.restore(); }
    });
    // ---- pelvis
    plate(x, K, bx - 120, by - 40, 240, 60, 20, lo, dk); gear(x, bx, by - 10, 22, 10, -b.gear * 2, gold);
    // ---- arms: shoulder pauldrons, pistons, gatling cannons
    [-1, 1].forEach(function (s) {
      var ax = bx + s * 210, ay = by - 170 + b.recoil * 8 * (s > 0 ? 1 : 0.6);
      x.save(); x.translate(ax, ay); x.rotate(s * (-armUp * 2.3 + heat * 0.35 - roar * 0.9) + (st === 'laser' ? aimLean * 0.5 : 0)); x.translate(-ax, -ay);
      plate(x, K, ax - 30, ay + 20, 60, 120, 20, mid, lo);
      x.fillStyle = lg(x, ax - 8, 0, ax + 8, 0, [[0, '#8f98a6'], [0.5, '#ffffff'], [1, '#6f7886']]); x.fillRect(ax + s * 20 - 7, ay + 30, 14, 90 + Math.sin(t * 3) * 6); stroke(x, 2);
      // cannon housing
      plate(x, K, ax - 44, ay + 120, 88, 70, 18, lo, dk);
      x.save(); x.translate(ax, ay + 200); var spin = t * (4 + b.recoil * 30);
      for (var br = 0; br < 6; br++) { var ba = spin + br / 6 * TAU, ox = Math.cos(ba) * 18, depth = Math.sin(ba); if (depth < 0) continue; K.rrect(x, ox - 7, -20, 14, 54, 5); x.fillStyle = depth > 0.6 ? '#9aa3b0' : '#5c6573'; x.fill(); stroke(x, 2); }
      ell(x, 0, 34, 30, 10); x.fillStyle = '#14161c'; x.fill(); stroke(x, 2.5);
      if (b.recoil > 0.1) add(x, K, 'rgba(255,170,60,' + b.recoil + ')', 0, 44, 120, 90);
      x.restore();
      // pauldron
      x.beginPath(); x.moveTo(ax - 70, ay + 40); x.quadraticCurveTo(ax - 80, ay - 50, ax, ay - 56); x.quadraticCurveTo(ax + 80, ay - 50, ax + 70, ay + 40); x.closePath(); x.fillStyle = lg(x, 0, ay - 56, 0, ay + 40, [[0, hi], [0.6, mid], [1, lo]]); x.fill(); stroke(x, 5);
      x.save(); x.clip(); x.fillStyle = gold; for (var hz = -4; hz < 6; hz++) { x.beginPath(); x.moveTo(ax - 80 + hz * 30, ay + 40); x.lineTo(ax - 66 + hz * 30, ay + 40); x.lineTo(ax - 36 + hz * 30, ay + 10); x.lineTo(ax - 50 + hz * 30, ay + 10); x.closePath(); x.fill(); } x.restore();
      rivets(x, ax - 50, ay - 30, 100, 4);
      x.restore();
    });
    // ---- torso: armored chest with a furnace window
    var tx = bx - 165, ty = by - 270;
    x.beginPath(); x.moveTo(tx + 20, ty); x.lineTo(tx + 310, ty); x.lineTo(tx + 330, ty + 40); x.lineTo(tx + 300, ty + 250); x.lineTo(tx + 30, ty + 250); x.lineTo(tx, ty + 40); x.closePath();
    x.fillStyle = lg(x, 0, ty, 0, ty + 250, [[0, hi], [0.45, mid], [1, lo]]); x.fill(); stroke(x, 6);
    x.save(); x.clip();
    x.strokeStyle = 'rgba(20,24,32,.45)'; x.lineWidth = 2; [[60, 0, 40, 250], [270, 0, 290, 250], [0, 70, 330, 70], [0, 200, 330, 200]].forEach(function (l) { x.beginPath(); x.moveTo(tx + l[0], ty + l[1]); x.lineTo(tx + l[2], ty + l[3]); x.stroke(); });
    x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.moveTo(tx + 20, ty); x.lineTo(tx + 140, ty); x.lineTo(tx + 60, ty + 250); x.lineTo(tx, ty + 250); x.closePath(); x.fill();
    if (ph >= 2) { x.strokeStyle = 'rgba(' + core + ',.9)'; x.lineWidth = 3; [[40, 30, 90, 90, 70, 140], [290, 40, 240, 110, 270, 170]].forEach(function (c) { x.beginPath(); x.moveTo(tx + c[0], ty + c[1]); x.lineTo(tx + c[2], ty + c[3]); x.lineTo(tx + c[4], ty + c[5]); x.stroke(); }); }
    x.restore();
    rivets(x, tx + 30, ty + 14, 270, 9); rivets(x, tx + 40, ty + 236, 250, 8);
    // gold collar
    K.rrect(x, tx + 30, ty - 16, 270, 32, 14); x.fillStyle = lg(x, 0, ty - 16, 0, ty + 16, [[0, '#ffe39a'], [1, '#c98a1a']]); x.fill(); stroke(x, 4);
    // furnace: meshing gears around a glowing core with energy arcs
    var cx = bx, cy = by - 150;
    ell(x, cx, cy, 104, 96); x.fillStyle = '#111318'; x.fill(); stroke(x, 5);
    x.save(); ell(x, cx, cy, 100, 92); x.clip();
    x.fillStyle = rg(x, cx, cy, 10, 110, [[0, 'rgba(' + core + ',.9)'], [1, 'rgba(0,0,0,.9)']]); x.fillRect(cx - 110, cy - 110, 220, 220);
    gear(x, cx - 58, cy - 40, 36, 12, b.gear * 1.3, '#d4a93a'); gear(x, cx + 60, cy - 34, 30, 10, -b.gear * 1.56 + 0.2, '#b98d2a'); gear(x, cx - 50, cy + 52, 30, 10, -b.gear * 1.56, '#b98d2a'); gear(x, cx + 56, cy + 50, 36, 12, b.gear * 1.3 + 0.1, '#d4a93a');
    x.restore();
    var pulse = 0.75 + 0.25 * Math.sin(t * 7);
    add(x, K, 'rgba(' + core + ',' + pulse + ')', cx, cy, 300, 300);
    x.beginPath(); x.arc(cx, cy, 44, 0, TAU); x.fillStyle = rg(x, cx, cy, 2, 44, [[0, '#ffffff'], [0.4, 'rgb(' + core + ')'], [1, 'rgba(' + core + ',.6)']]); x.fill(); stroke(x, 4);
    x.globalCompositeOperation = 'lighter'; for (var ar = 0; ar < 3 + ph; ar++) { var aa = Math.random() * TAU; bolt(x, cx + Math.cos(aa) * 40, cy + Math.sin(aa) * 40, cx + Math.cos(aa) * 95, cy + Math.sin(aa) * 88, 5, 18, 'rgba(' + core + ',.85)', 2.5); } x.globalCompositeOperation = 'source-over';
    // grill bars over the furnace
    x.strokeStyle = '#2a2f3a'; x.lineWidth = 7; for (var gb = -2; gb <= 2; gb++) { x.beginPath(); x.moveTo(cx + gb * 36, cy - 88); x.lineTo(cx + gb * 36, cy + 88); x.stroke(); } x.strokeStyle = '#8f98a6'; x.lineWidth = 3; for (gb = -2; gb <= 2; gb++) { x.beginPath(); x.moveTo(cx + gb * 36 - 1, cy - 86); x.lineTo(cx + gb * 36 - 1, cy + 86); x.stroke(); }
    // hanging cables
    [-1, 1].forEach(function (s) { x.beginPath(); x.moveTo(tx + (s < 0 ? 20 : 310), ty + 60); x.quadraticCurveTo(bx + s * 200, by - 60 + Math.sin(t * 2 + s) * 10, bx + s * 150, by - 40); stroke(x, 9); x.strokeStyle = s < 0 ? '#ff4b5c' : '#3fa9ff'; x.lineWidth = 5; x.stroke(); });
    // ---- head: armored helm with scanning visor
    var hx = bx + Math.sin(t * 0.8) * 6 + aimLean * 30, hy = by - 330 + heat * 14;
    x.save(); x.translate(hx, hy); x.rotate(aimLean * 0.5 - heat * 0.15); x.translate(-hx, -hy);
    plate(x, K, hx - 34, hy + 50, 68, 30, 8, lo, dk);
    x.beginPath(); x.moveTo(hx - 90, hy + 60); x.lineTo(hx - 100, hy - 10); x.quadraticCurveTo(hx - 90, hy - 70, hx, hy - 76); x.quadraticCurveTo(hx + 90, hy - 70, hx + 100, hy - 10); x.lineTo(hx + 90, hy + 60); x.closePath();
    x.fillStyle = lg(x, 0, hy - 76, 0, hy + 60, [[0, hi], [0.6, mid], [1, lo]]); x.fill(); stroke(x, 5);
    x.beginPath(); x.moveTo(hx - 12, hy - 76); x.lineTo(hx + 12, hy - 76); x.lineTo(hx + 8, hy + 10); x.lineTo(hx - 8, hy + 10); x.closePath(); x.fillStyle = gold; x.fill(); stroke(x, 2.5);
    K.rrect(x, hx - 76, hy - 18, 152, 40, 16); x.fillStyle = '#0b0c10'; x.fill(); stroke(x, 3);
    var sweep = Math.sin(t * (1.5 + ph * 0.6)) * 58, eg = 0.6 + b.eye * 0.4;
    add(x, K, 'rgba(255,60,60,' + eg + ')', hx + sweep, hy + 2, 120, 70);
    x.fillStyle = 'rgba(255,80,80,' + eg + ')'; K.rrect(x, hx + sweep - 22, hy - 6, 44, 16, 8); x.fill();
    x.fillStyle = 'rgba(255,200,200,' + eg + ')'; x.fillRect(hx + sweep - 10, hy - 2, 20, 6);
    for (var vs = 0; vs < 5; vs++) { x.fillStyle = 'rgba(255,60,60,.25)'; x.fillRect(hx - 70 + vs * 30, hy + 10, 18, 3); }
    // antenna + warning light
    x.beginPath(); x.moveTo(hx + 50, hy - 60); x.lineTo(hx + 70, hy - 120); stroke(x, 5); x.beginPath(); x.arc(hx + 70, hy - 124, 10, 0, TAU); var blink = Math.sin(t * 6) > 0; x.fillStyle = blink ? '#ff4b5c' : '#7a1d26'; x.fill(); stroke(x, 3); if (blink) add(x, K, 'rgba(255,75,92,.9)', hx + 70, hy - 124, 70);
    x.restore();
    if (heat > 0.05) { for (var vs2 = 0; vs2 < 4; vs2++) { var vu = (t * 1.6 + vs2 / 4) % 1; x.fillStyle = 'rgba(235,235,245,' + (0.5 * (1 - vu) * heat) + ')'; ell(x, bx + (vs2 % 2 ? 130 : -130) + Math.sin(t * 3 + vs2) * 20, by - 220 - vu * 160, 30 + vu * 50, 20 + vu * 34); x.fill(); } add(x, K, 'rgba(255,90,40,' + (0.6 * heat) + ')', bx, by - 150, 360, 300); }
    // phase 3: rotating alarm beams + sparks
    if (ph === 3) { x.save(); x.globalCompositeOperation = 'lighter'; x.translate(hx - 60, hy - 60); x.rotate(t * 5); x.fillStyle = 'rgba(255,40,40,.18)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(500, -60); x.lineTo(500, 60); x.closePath(); x.fill(); x.restore(); x.beginPath(); x.arc(hx - 60, hy - 60, 12, 0, TAU); x.fillStyle = '#ff2b2b'; x.fill(); stroke(x, 3);
      if (Math.random() < 0.6) K.G.parts.push({ x: bx + K.rand(-160, 160), y: by - K.rand(40, 260), vx: K.rand(-200, 200), vy: K.rand(-260, -60), life: 0.5, t: 0, r: K.rand(2, 4), col: '#ffd166', g: 600, add: true }); }
    x.restore();
  };

  // ================================================================ NULLA
  var starsCv = null;
  function starfield() { if (starsCv) return starsCv; var s = document.createElement('canvas'); s.width = s.height = 512; var c = s.getContext('2d'), g = c.createRadialGradient(256, 200, 20, 256, 256, 360); g.addColorStop(0, '#4b1fa0'); g.addColorStop(0.5, '#1d0a46'); g.addColorStop(1, '#05020f'); c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    for (var n = 0; n < 6; n++) { var ng = c.createRadialGradient(80 + n * 70, 120 + (n % 3) * 120, 0, 80 + n * 70, 120 + (n % 3) * 120, 120); ng.addColorStop(0, ['rgba(255,110,199,.35)', 'rgba(92,242,255,.3)', 'rgba(176,124,255,.35)'][n % 3]); ng.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = ng; c.fillRect(0, 0, 512, 512); }
    for (var i = 0; i < 260; i++) { c.fillStyle = 'rgba(255,255,255,' + Math.random() + ')'; c.beginPath(); c.arc(Math.random() * 512, Math.random() * 512, Math.random() * 1.6, 0, TAU); c.fill(); }
    starsCv = s; return s; }
  function queen2(x, cx, cy, sc, t, fl, charge, ph, K, simple, pose) {
    pose = pose || {};
    x.save(); x.translate(cx, cy); x.scale(sc, sc);
    var by = -250 + Math.sin(t * 1.6) * 10 - (pose.rise || 0) * 60, sway = Math.sin(t * 1.1) * 0.04 + (pose.lean || 0) * 0.12;
    if (pose.spin) x.scale(Math.cos(pose.spin * 8) * 0.8 + 0.2 * Math.sign(Math.cos(pose.spin * 8) || 1), 1);
    // eclipse behind her in the last phase
    if (ph === 3 && !simple) { add(x, K, 'rgba(255,240,200,.9)', 0, by - 120, 420); add(x, K, 'rgba(255,110,199,.6)', 0, by - 120, 560); x.beginPath(); x.arc(0, by - 120, 120, 0, TAU); x.fillStyle = '#000'; x.fill(); }
    add(x, K, 'rgba(150,90,255,.55)', 0, by, 640, 760);
    // halo of floating blades with runes
    if (!simple) { x.save(); x.translate(0, by - 110); x.rotate(t * 0.35); x.strokeStyle = 'rgba(195,155,255,.8)'; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 150, 0, TAU); x.stroke(); x.setLineDash([6, 10]); x.beginPath(); x.arc(0, 0, 168, 0, TAU); x.stroke(); x.setLineDash([]);
      for (var hb = 0; hb < 10; hb++) { x.save(); x.rotate(hb / 10 * TAU); x.translate(0, -170); x.beginPath(); x.moveTo(0, -30); x.lineTo(9, 0); x.lineTo(0, 14); x.lineTo(-9, 0); x.closePath(); x.fillStyle = '#e8dcff'; x.fill(); stroke(x, 2.5); x.restore(); }
      x.font = '700 18px serif'; x.fillStyle = 'rgba(232,220,255,.85)'; x.textAlign = 'center'; for (var rn = 0; rn < 12; rn++) { x.save(); x.rotate(rn / 12 * TAU); x.fillText('ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ'.charAt(rn), 0, -140); x.restore(); } x.restore(); }
    x.rotate(sway);
    // shadow tendrils trailing under the gown
    for (var td = 0; td < 7; td++) { var tx0 = -120 + td * 40, wv = Math.sin(t * 2.2 + td); x.beginPath(); x.moveTo(tx0 - 14, by + 200); x.quadraticCurveTo(tx0 + wv * 40, by + 280, tx0 + wv * 60, by + 340 + (td % 2) * 20); x.quadraticCurveTo(tx0 + wv * 20 + 10, by + 270, tx0 + 14, by + 200); x.closePath(); x.fillStyle = 'rgba(30,10,60,.85)'; x.fill(); }
    // gown: a starfield inside the cloak
    var gw = function () { x.beginPath(); x.moveTo(-58, by - 50); x.quadraticCurveTo(-190, by + 80, -175, by + 230); for (var i = 0; i < 7; i++) { var xx = -175 + (i + 0.5) * 50; x.quadraticCurveTo(xx, by + 270 + Math.sin(t * 3 + i) * 16, xx + 25, by + 230 + (i % 2) * 14); } x.quadraticCurveTo(190, by + 80, 58, by - 50); x.closePath(); };
    gw(); x.save(); x.clip(); x.drawImage(starfield(), -260 + Math.sin(t * 0.2) * 30, by - 100, 520, 520); if (fl) { x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(-260, by - 100, 520, 520); }
    x.fillStyle = lg(x, -180, 0, 180, 0, [[0, 'rgba(0,0,0,.55)'], [0.3, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.55)']]); x.fillRect(-260, by - 100, 520, 520);
    for (var tw = 0; tw < 8; tw++) { var su = (t * 0.5 + tw / 8) % 1; x.fillStyle = 'rgba(255,255,255,' + Math.sin(su * Math.PI) + ')'; x.beginPath(); x.arc(-140 + ((tw * 73) % 280), by + ((tw * 47) % 240), 2.5, 0, TAU); x.fill(); }
    x.restore(); gw(); stroke(x, 5); x.strokeStyle = 'rgba(195,155,255,.8)'; x.lineWidth = 2.5; x.stroke();
    // gold filigree belt and front trim
    x.beginPath(); x.moveTo(-70, by + 30); x.quadraticCurveTo(0, by + 52, 70, by + 30); stroke(x, 10); x.strokeStyle = '#ffd166'; x.lineWidth = 5; x.stroke();
    x.beginPath(); x.moveTo(0, by + 44); x.lineTo(-10, by + 230); x.moveTo(0, by + 44); x.lineTo(10, by + 230); x.strokeStyle = 'rgba(255,209,102,.7)'; x.lineWidth = 2; x.stroke();
    ell(x, 0, by + 42, 14, 18); x.fillStyle = '#5cf2ff'; x.fill(); stroke(x, 3); add(x, K, 'rgba(92,242,255,.8)', 0, by + 42, 60);
    // bodice
    x.beginPath(); x.moveTo(-58, by - 50); x.quadraticCurveTo(-74, by - 10, -66, by + 34); x.quadraticCurveTo(0, by + 52, 66, by + 34); x.quadraticCurveTo(74, by - 10, 58, by - 50); x.closePath(); x.fillStyle = fl ? '#fff' : lg(x, 0, by - 50, 0, by + 40, [[0, '#4a2394'], [1, '#1d0a46']]); x.fill(); stroke(x, 4);
    // pauldrons with spikes
    [-1, 1].forEach(function (s) { for (var sp = 0; sp < 3; sp++) { x.beginPath(); x.moveTo(s * (52 + sp * 14), by - 56 + sp * 6); x.lineTo(s * (70 + sp * 22), by - 104 + sp * 18); x.lineTo(s * (66 + sp * 14), by - 50 + sp * 8); x.closePath(); x.fillStyle = '#e8dcff'; x.fill(); stroke(x, 2.5); } ell(x, s * 64, by - 50, 34, 22, s * 0.3); x.fillStyle = lg(x, 0, by - 72, 0, by - 28, [[0, '#ffe39a'], [1, '#b07a12']]); x.fill(); stroke(x, 3.5); });
    // arms: long sleeves, clawed hands, void orbs
    [-1, 1].forEach(function (s) {
      var up = pose.up || 0, thr = pose.throwSide === s ? pose.throw || 0 : 0;
      var hx = s * (170 + Math.sin(t * 1.7 + s) * 14 - up * 50 + thr * 60), hy = by + 60 + Math.cos(t * 1.4 + s) * 16 - up * 230 - thr * 40;
      x.beginPath(); x.moveTo(s * 56, by - 40); x.quadraticCurveTo(s * 140, by - 30, hx, hy - 20); x.lineTo(hx - s * 10, hy + 24); x.quadraticCurveTo(s * 120, by + 30, s * 50, by + 10); x.closePath(); x.fillStyle = fl ? '#fff' : '#2a1260'; x.fill(); stroke(x, 4);
      x.beginPath(); x.moveTo(hx - s * 4, hy - 26); x.quadraticCurveTo(hx + s * 40, hy - 50, hx + s * 30, hy + 40); x.lineTo(hx - s * 16, hy + 30); x.closePath(); x.fillStyle = 'rgba(176,124,255,.5)'; x.fill(); stroke(x, 2.5);
      for (var cl = 0; cl < 4; cl++) { x.beginPath(); x.moveTo(hx + s * 6, hy + cl * 7 - 6); x.quadraticCurveTo(hx + s * 30, hy + cl * 9 - 10, hx + s * 40, hy + cl * 12 + 4); stroke(x, 5); x.strokeStyle = '#e8dcff'; x.lineWidth = 2.5; x.stroke(); }
      if (!simple) { var ox = hx + s * 40, oy = hy - 40; add(x, K, 'rgba(150,90,255,1)', ox, oy, 120); x.beginPath(); x.arc(ox, oy, 24, 0, TAU); x.fillStyle = '#05020f'; x.fill(); stroke(x, 3); x.save(); x.translate(ox, oy); x.rotate(t * 4 * s); x.strokeStyle = '#c39bff'; x.lineWidth = 3; for (var sw = 0; sw < 3; sw++) { x.rotate(TAU / 3); x.beginPath(); x.arc(8, 0, 12, 0, 2.5); x.stroke(); } x.restore(); }
    });
    // high collar
    x.beginPath(); x.moveTo(-64, by - 60); x.quadraticCurveTo(-90, by - 170, -40, by - 190); x.lineTo(-30, by - 110); x.lineTo(30, by - 110); x.lineTo(40, by - 190); x.quadraticCurveTo(90, by - 170, 64, by - 60); x.closePath(); x.fillStyle = fl ? '#fff' : lg(x, 0, by - 190, 0, by - 60, [[0, '#6a3bd0'], [1, '#24104a']]); x.fill(); stroke(x, 4); x.strokeStyle = '#ffd166'; x.lineWidth = 2; x.stroke();
    // hood + mask
    ell(x, 0, by - 104, 62, 72); x.fillStyle = '#12062a'; x.fill(); stroke(x, 4);
    x.beginPath(); x.moveTo(-40, by - 130); x.quadraticCurveTo(-46, by - 70, 0, by - 46); x.quadraticCurveTo(46, by - 70, 40, by - 130); x.quadraticCurveTo(0, by - 160, -40, by - 130); x.closePath();
    x.fillStyle = lg(x, -40, by - 150, 40, by - 50, [[0, '#ffffff'], [1, '#c9b8ef']]); x.fill(); stroke(x, 3.5);
    // mask crack that glows
    x.beginPath(); x.moveTo(18, by - 150); x.lineTo(10, by - 124); x.lineTo(22, by - 108); x.lineTo(12, by - 86); x.strokeStyle = 'rgba(176,124,255,' + (0.7 + 0.3 * Math.sin(t * 5)) + ')'; x.lineWidth = 2.5; x.stroke();
    var eg = Math.min(1, 0.7 + 0.3 * Math.sin(t * 4) + (charge || 0) * 0.4);
    [-1, 1].forEach(function (s) { add(x, K, 'rgba(150,90,255,' + eg + ')', s * 17, by - 112, 60, 50); x.beginPath(); x.ellipse(s * 17, by - 112, 10, 15, s * 0.35, 0, TAU); x.fillStyle = '#12062a'; x.fill(); x.fillStyle = 'rgba(232,220,255,' + eg + ')'; ell(x, s * 17, by - 114, 3, 5); x.fill();
      x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(176,124,255,' + (eg * 0.7) + ')'; x.lineWidth = 3; x.beginPath(); x.moveTo(s * 17, by - 100); x.quadraticCurveTo(s * 22, by - 80, s * 14, by - 60 - Math.sin(t * 3 + s) * 4); x.stroke(); x.globalCompositeOperation = 'source-over'; });
    x.strokeStyle = '#7b4dff'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(-12, by - 66); x.quadraticCurveTo(0, by - 60, 12, by - 66); x.stroke();
    // crown with tall spires and gems
    var cr = by - 176; x.beginPath(); x.moveTo(-58, cr + 6);
    [[-46, -36], [-30, -18], [-16, -62], [0, -28], [16, -62], [30, -18], [46, -36]].forEach(function (q, k) { x.lineTo(q[0] - 7, cr - 4); x.lineTo(q[0], cr + q[1]); x.lineTo(q[0] + 7, cr - 4); });
    x.lineTo(58, cr + 6); x.closePath(); x.fillStyle = lg(x, 0, cr - 62, 0, cr + 6, [[0, '#fff3c4'], [0.5, '#ffd166'], [1, '#b07a12']]); x.fill(); stroke(x, 4);
    [[-16, -46, '#ff6ec7'], [16, -46, '#5cf2ff'], [0, -12, '#b07cff']].forEach(function (g) { x.beginPath(); x.arc(g[0], cr + g[1], 6, 0, TAU); x.fillStyle = g[2]; x.fill(); stroke(x, 2); add(x, K, g[2] === '#ff6ec7' ? 'rgba(255,110,199,.8)' : g[2] === '#5cf2ff' ? 'rgba(92,242,255,.8)' : 'rgba(176,124,255,.8)', g[0], cr + g[1], 34); });
    if (charge > 0) add(x, K, 'rgba(195,155,255,.95)', 0, by - 110, 260);
    x.restore();
  }
  if (D.nulla) {
    D.nulla.draw = function (x, b, t, K) {
      var die = b.dying ? Math.min(1, b.dying / 4) : 0; x.save(); x.globalAlpha = Math.max(0, b.fade) * (1 - die * 0.6);
      // rune circle on the floor under her
      x.save(); x.translate(b.x, b.y + 120); x.scale(1, 0.4); x.rotate(t * 0.4); x.strokeStyle = 'rgba(195,155,255,.7)'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 240, 0, TAU); x.stroke(); x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 200, 0, TAU); x.stroke();
      x.beginPath(); for (var i = 0; i < 6; i++) { var a = i / 6 * TAU * 2; x.lineTo(Math.cos(a) * 200, Math.sin(a) * 200); } x.closePath(); x.stroke(); x.restore();
      x.fillStyle = 'rgba(0,0,0,.35)'; ell(x, b.x, b.y + 120, 170, 34); x.fill();
      var st = b.state, s0 = b.st || 0, pl = K.p;
      var pose = {
        up: st === 'starfall' || st === 'eclipse' ? smooth(s0 * 3) : st === 'clones' ? Math.sin(u01(s0 / 1.2) * Math.PI) : st === 'roar' ? Math.sin(u01(s0 / 1.8) * Math.PI) : 0,
        rise: st === 'roar' ? Math.sin(u01(s0 / 1.8) * Math.PI) : st === 'eclipse' ? smooth(s0 * 2) * 0.6 : 0,
        throw: st === 'cards' ? Math.max(0, Math.sin(s0 * 5.7)) : st === 'rift' ? smooth(s0 * 3) : 0, throwSide: st === 'cards' ? (Math.floor(s0 / 0.55) % 2 ? 1 : -1) : pl && pl.x > b.x ? 1 : -1,
        spin: b.tp ? b.tp.t : 0, lean: pl ? Math.max(-1, Math.min(1, (pl.x - b.x) / 500)) : 0
      };
      queen2(x, b.x + (b.flash > 0.4 ? (Math.random() - 0.5) * 8 * b.flash : 0), b.y + 110, 1, t, b.flash > 0.85, b.charge, b.phase, K, false, pose);
      // orbiting crystals and void cards
      for (var o = 0; o < 6; o++) { var oa = b.orb * 1.3 + o / 6 * TAU, ox = b.x + Math.cos(oa) * 240, oy = b.y - 130 + Math.sin(oa) * 80, front = Math.sin(oa) > 0; if (!front) x.globalAlpha *= 0.6;
        add(x, K, o % 2 ? 'rgba(92,242,255,.7)' : 'rgba(255,110,199,.7)', ox, oy, 70);
        if (o % 2) shard(x, ox, oy + 18, 40, 11, 0, '#bff8ff', '#ffffff'); else { x.save(); x.translate(ox, oy); x.rotate(oa); K.rrect(x, -12, -17, 24, 34, 4); x.fillStyle = '#f4ecff'; x.fill(); stroke(x, 2.5); x.fillStyle = '#7b4dff'; x.beginPath(); x.moveTo(0, -8); x.lineTo(6, 0); x.lineTo(0, 8); x.lineTo(-6, 0); x.closePath(); x.fill(); x.restore(); }
        if (!front) x.globalAlpha /= 0.6; }
      if (Math.random() < 0.5) K.G.parts.push({ x: b.x + K.rand(-160, 160), y: b.y + K.rand(-300, 100), vx: K.rand(-20, 20), vy: K.rand(-60, -20), life: 1, t: 0, r: K.rand(2, 4), col: Math.random() < 0.5 ? '#c39bff' : '#5cf2ff', g: 0, add: true });
      x.restore();
    };
    D.nulla.drawMob = function (x, m, t, K) {
      x.globalAlpha = 0.7; queen2(x, m.x, m.y, 0.42, t + m.a, m.flash > 0, 0, 1, K, true); x.globalAlpha = 1;
      var w = 50; x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(m.x - w / 2, m.y - 150, w, 5); x.fillStyle = '#c39bff'; x.fillRect(m.x - w / 2, m.y - 150, w * Math.max(0, m.hp / m.max), 5);
    };
  }
})();
