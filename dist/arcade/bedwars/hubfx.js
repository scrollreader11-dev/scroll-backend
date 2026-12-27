/* ScrollHub Games hub: the builds, floating holograms and ambient life that make the hub feel like a real server lobby.
   Everything here is drawing only. game.js decides what to show (counts, leaderboard, stars) and calls in. -> BWD.hub */
(function () {
  var B = window.BW, D = window.BWD, A = window.SC.art, T = B.T, OL = '#1b1636', TAU = Math.PI * 2;
  var rr = A.rr, ell = A.ell, circ = A.circ, hash = B.hash;
  var K = D.hub = {};
  function fs(c, f, st, lw) { if (f) { c.fillStyle = f; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw || 3; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); } }
  function shadow(c, x, y, w, h) { c.fillStyle = 'rgba(10,6,30,.3)'; ell(c, x, y, w, h); c.fill(); }
  function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  function smoke(c, x, y, t, seed) {
    for (var k = 0; k < 4; k++) { var u = (t * 0.28 + k / 4 + seed) % 1; circ(c, x + Math.sin(u * 5 + seed * 9) * 6 + u * 10, y - u * 46, 4 + u * 9); c.fillStyle = 'rgba(235,235,250,' + (0.5 * (1 - u)) + ')'; c.fill(); }
  }

  // ---------------------------------------------------------------- Starship Traitor's docked ship (the hatch is the portal)
  // o.x/o.y is the foot of the ramp; the hull stands on the 9x4 solid tiles north of it, nose to the east.
  K.shipdock = function (c, o, t, count) {
    var px = o.x, by = o.y + 8, RED = '#ff4057';
    // landing-pad markings under the ship
    c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#e0b43a'; c.lineWidth = 5; c.setLineDash([16, 12]); c.lineDashOffset = -t * 20; ell(c, px, by - 60, 205, 62); c.stroke(); c.setLineDash([]); c.restore();
    shadow(c, px, by - 22, 196, 30);
    // landing legs
    [[-128, 1], [128, -1]].forEach(function (q) { var lx = px + q[0], top = by - 70; c.strokeStyle = OL; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(lx + q[1] * 22, top); c.lineTo(lx, by - 16); c.stroke(); c.strokeStyle = '#8e9ab4'; c.lineWidth = 6; c.beginPath(); c.moveTo(lx + q[1] * 22, top); c.lineTo(lx, by - 16); c.stroke(); ell(c, lx, by - 14, 18, 6); fs(c, '#5f6b8c', OL, 3); });
    // engines at the back (west): two nozzles with an idle blue flame
    for (var e = 0; e < 2; e++) {
      var ey = by - 128 + e * 52, fl = 0.7 + 0.3 * Math.sin(t * 22 + e * 2) + Math.random() * 0.15;
      c.save(); c.globalCompositeOperation = 'lighter'; var fg = c.createRadialGradient(px - 214, ey, 2, px - 214, ey, 46 * fl); fg.addColorStop(0, 'rgba(180,240,255,.95)'); fg.addColorStop(0.4, 'rgba(70,160,255,.55)'); fg.addColorStop(1, 'rgba(40,80,255,0)'); c.fillStyle = fg; c.beginPath(); c.ellipse(px - 222, ey, 46 * fl, 16, 0, 0, TAU); c.fill(); c.restore();
      rr(c, px - 214, ey - 17, 40, 34, 8); fs(c, '#4b5778', OL, 4); ell(c, px - 214, ey, 7, 15); fs(c, '#0b1020', OL, 3);
    }
    // tail fin on top
    poly(c, [px - 150, by - 160, px - 120, by - 238, px - 92, by - 238, px - 70, by - 160]); fs(c, RED, OL, 4);
    poly(c, [px - 118, by - 230, px - 96, by - 230, px - 84, by - 176, px - 124, by - 176]); fs(c, '#ff8b98', null);
    // hull: a long rounded body with a bulbous nose
    c.beginPath(); c.moveTo(px - 176, by - 168); c.lineTo(px + 96, by - 168); c.bezierCurveTo(px + 190, by - 168, px + 214, by - 120, px + 214, by - 100); c.bezierCurveTo(px + 214, by - 62, px + 176, by - 34, px + 100, by - 34); c.lineTo(px - 176, by - 34); c.quadraticCurveTo(px - 196, by - 34, px - 196, by - 60); c.lineTo(px - 196, by - 142); c.quadraticCurveTo(px - 196, by - 168, px - 176, by - 168); c.closePath();
    var hg = c.createLinearGradient(0, by - 168, 0, by - 34); hg.addColorStop(0, '#f6f8fc'); hg.addColorStop(0.55, '#d7deeb'); hg.addColorStop(1, '#9aa5bd'); fs(c, hg, OL, 5);
    // hull panel seams and the red stripe
    c.strokeStyle = 'rgba(40,50,80,.25)'; c.lineWidth = 2; [-110, -40, 40].forEach(function (dx) { c.beginPath(); c.moveTo(px + dx, by - 166); c.lineTo(px + dx, by - 36); c.stroke(); });
    c.fillStyle = RED; c.fillRect(px - 194, by - 78, 300, 12); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px - 194, by - 68, 300, 2);
    // the name plate
    rr(c, px - 150, by - 156, 196, 30, 8); fs(c, '#141a2a', OL, 3);
    c.font = '800 17px Fredoka, Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd6da'; c.shadowColor = RED; c.shadowBlur = 10; c.fillText('STARSHIP TRAITOR', px - 52, by - 140); c.shadowBlur = 0;
    // portholes with warm light
    for (var w = 0; w < 4; w++) { var wx = px - 168 + w * 36; ell(c, wx, by - 104, 11, 11); fs(c, '#2a3249', OL, 3); ell(c, wx, by - 104, 7, 7); fs(c, (Math.sin(t * 0.7 + w * 1.7) > -0.6) ? '#ffd27a' : '#6b5a3a', null); }
    // cockpit glass on the nose
    c.beginPath(); c.moveTo(px + 104, by - 160); c.bezierCurveTo(px + 176, by - 158, px + 204, by - 124, px + 204, by - 104); c.lineTo(px + 120, by - 104); c.quadraticCurveTo(px + 100, by - 104, px + 100, by - 124); c.closePath();
    var cg = c.createLinearGradient(px + 100, by - 160, px + 200, by - 104); cg.addColorStop(0, '#2b6fd6'); cg.addColorStop(1, '#0d2350'); fs(c, cg, OL, 4);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(px + 116, by - 152); c.lineTo(px + 140, by - 152); c.lineTo(px + 124, by - 112); c.lineTo(px + 108, by - 112); c.closePath(); c.fill();
    // antenna + spinning dish on top
    c.strokeStyle = OL; c.lineWidth = 4; c.beginPath(); c.moveTo(px + 40, by - 168); c.lineTo(px + 40, by - 206); c.stroke(); circ(c, px + 40, by - 210, 5); c.fillStyle = Math.sin(t * 5) > 0 ? RED : '#5a1420'; c.fill();
    c.save(); c.translate(px - 10, by - 176); c.scale(Math.cos(t * 1.6), 1); ell(c, 0, 0, 22, 9); fs(c, '#b7c3d8', OL, 3); c.restore(); c.fillStyle = OL; c.fillRect(px - 13, by - 176, 6, 10);
    // running lights at both ends
    circ(c, px - 192, by - 150, 5); c.fillStyle = Math.sin(t * 3) > 0 ? '#ff4057' : '#5a1420'; c.fill(); circ(c, px + 196, by - 80, 5); c.fillStyle = Math.sin(t * 3 + 3) > 0 ? '#5cf2a4' : '#1d3a2a'; c.fill();
    // the open hatch: a glowing doorway in the hull, and the ramp down to the ground
    var hx = px, hy = by - 34;
    c.save(); c.beginPath(); c.moveTo(hx - 30, hy); c.lineTo(hx - 30, hy - 66); c.arc(hx, hy - 66, 30, Math.PI, 0); c.lineTo(hx + 30, hy); c.closePath(); c.clip();
    var vg = c.createRadialGradient(hx, hy - 50, 3, hx, hy - 50, 76); vg.addColorStop(0, '#ffffff'); vg.addColorStop(0.25, RED); vg.addColorStop(0.7, '#5a1a6e'); vg.addColorStop(1, '#120c33'); c.fillStyle = vg; c.fillRect(hx - 34, hy - 100, 68, 100);
    c.translate(hx, hy - 52); for (var k = 0; k < 4; k++) { c.rotate(t * 1.3 + k * 1.57); c.strokeStyle = 'rgba(255,255,255,' + (0.14 + k * 0.05) + ')'; c.lineWidth = 3; c.beginPath(); for (var a2 = 0; a2 < 5; a2 += 0.3) c.lineTo(Math.cos(a2) * a2 * 5, Math.sin(a2) * a2 * 7); c.stroke(); }
    c.restore();
    c.beginPath(); c.moveTo(hx - 30, hy); c.lineTo(hx - 30, hy - 66); c.arc(hx, hy - 66, 30, Math.PI, 0); c.lineTo(hx + 30, hy); c.strokeStyle = OL; c.lineWidth = 8; c.stroke(); c.strokeStyle = '#8e9ab4'; c.lineWidth = 4; c.stroke();
    for (var b = 0; b < 9; b++) { var ang = Math.PI + b * Math.PI / 8; circ(c, hx + Math.cos(ang) * 30, hy - 66 + Math.sin(ang) * 30, 2.8); c.fillStyle = (Math.floor(t * 6) + b) % 3 ? '#ffd6da' : RED; c.fill(); }
    poly(c, [hx - 30, hy, hx + 30, hy, hx + 40, by + 12, hx - 40, by + 12]); fs(c, '#6c768e', OL, 4);
    c.fillStyle = 'rgba(0,0,0,.25)'; for (var r2 = 0; r2 < 4; r2++) { var ry = hy + 8 + r2 * 9, sp = 30 + (r2 + 1) * 2.5; c.fillRect(hx - sp, ry, sp * 2, 2); }
    c.fillStyle = '#e0b43a'; c.fillRect(hx - 40, by + 8, 80, 4);
    if (count) D.tag(c, count + ' playing', hx, by - 254, { size: 11, color: '#fff', bg: '#14874a' });
    if (Math.random() < 0.3) D.spawn({ k: 'spark', x: hx + (Math.random() - 0.5) * 50, y: hy - 10 - Math.random() * 80, vx: 0, vy: -26, col: RED, size: 2, life: 0.7, drag: 1 });
  };

  // ---------------------------------------------------------------- trees
  K.pine = function (c, o, t) {
    var x = o.x, y = o.y, sc = 0.9 + (o.v || 0) * 0.14, sw = Math.sin(t * 1.1 + x * 0.01) * 1.6;
    shadow(c, x, y + 12, 24 * sc, 8);
    rr(c, x - 5, y - 14, 10, 28, 3); fs(c, '#7a4e2d', OL, 3);
    var cols = ['#2f8f4e', '#35a35a', '#3fb868'];
    for (var i = 0; i < 3; i++) { var by = y - 10 - i * 24 * sc, w = (36 - i * 8) * sc; poly(c, [x + sw * (i * 0.4), by - 34 * sc, x - w, by, x + w, by]); fs(c, cols[i], OL, 3); }
    circ(c, x + sw * 1.2, y - 78 * sc, 3.4); c.fillStyle = '#ffe9a0'; c.fill();
  };
  K.palm = function (c, o, t) {
    var x = o.x, y = o.y, sw = Math.sin(t * 1.4 + x) * 3;
    shadow(c, x, y + 12, 22, 7);
    c.strokeStyle = OL; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + 8); c.quadraticCurveTo(x + 12, y - 30, x + 6 + sw * 0.4, y - 62); c.stroke();
    c.strokeStyle = '#c9965e'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y + 8); c.quadraticCurveTo(x + 12, y - 30, x + 6 + sw * 0.4, y - 62); c.stroke();
    var tx = x + 6 + sw * 0.4, ty = y - 62;
    for (var k = 0; k < 6; k++) { var a = -Math.PI + k * (Math.PI / 5) + sw * 0.02; c.strokeStyle = OL; c.lineWidth = 8; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + Math.cos(a) * 18, ty + Math.sin(a) * 18 - 14, tx + Math.cos(a) * 36, ty + Math.sin(a) * 30 + 8); c.stroke(); c.strokeStyle = '#3fb868'; c.lineWidth = 4.5; c.stroke(); }
    circ(c, tx - 3, ty + 4, 4); fs(c, '#8a5a34', OL, 2); circ(c, tx + 4, ty + 5, 4); fs(c, '#8a5a34', OL, 2);
  };

  // ---------------------------------------------------------------- buildings
  var ROOFS = ['#d6453d', '#3a86ff', '#7b2cbf', '#2f9e6a', '#e08a1e', '#d6479a', '#14a3a3'];
  K.house = function (c, o, t) {
    var x = o.x, y = o.y, rc = ROOFS[(o.roof || 0) % ROOFS.length], w = 98;
    shadow(c, x, y + 4, 62, 12);
    rr(c, x - w / 2, y - 46, w, 50, 4); fs(c, '#efe3cf', OL, 3);
    c.fillStyle = 'rgba(120,90,60,.35)'; for (var k = 0; k < 5; k++) c.fillRect(x - w / 2 + 3, y - 40 + k * 10, w - 6, 2);
    rr(c, x - 12, y - 28, 24, 32, 5); fs(c, '#7a4e2d', OL, 3); circ(c, x + 6, y - 12, 2); c.fillStyle = '#ffd166'; c.fill();
    [-34, 34].forEach(function (dx, i) { rr(c, x + dx - 10, y - 36, 20, 20, 3); fs(c, 'rgba(255,214,120,' + (0.8 + Math.sin(t * 2 + i + x) * 0.1) + ')', OL, 2.5); c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.moveTo(x + dx, y - 36); c.lineTo(x + dx, y - 16); c.moveTo(x + dx - 10, y - 26); c.lineTo(x + dx + 10, y - 26); c.stroke(); });
    rr(c, x - 44, y - 14, 20, 8, 2); fs(c, '#7a4e2d', OL, 2); [0, 1, 2].forEach(function (i) { circ(c, x - 40 + i * 7, y - 16, 3); c.fillStyle = ['#ff7eb6', '#fff27a', '#ff5c6c'][i]; c.fill(); });
    rr(c, x + w / 2 - 28, y - 90, 14, 28, 3); fs(c, '#9a6a52', OL, 2.5); smoke(c, x + w / 2 - 21, y - 92, t, (o.tx * 3 + o.ty) % 7 / 7);
    poly(c, [x - w / 2 - 8, y - 44, x, y - 92, x + w / 2 + 8, y - 44]); fs(c, rc, OL, 3.5);
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; for (var r = 1; r < 4; r++) { c.beginPath(); c.moveTo(x - w / 2 - 8 + r * 12, y - 44 - r * 12); c.lineTo(x + w / 2 + 8 - r * 12, y - 44 - r * 12); c.stroke(); }
    circ(c, x, y - 62, 6); fs(c, '#ffe9a0', OL, 2.5);
  };
  K.castle = function (c, o, t) {
    var x = o.x, y = o.y;
    shadow(c, x, y + 4, 230, 22);
    function tower(tx, h, rc) {
      rr(c, tx - 26, y - h, 52, h + 4, 3); fs(c, '#b9b3d6', OL, 3.5);
      c.fillStyle = 'rgba(40,36,80,.18)'; for (var r = 0; r < h / 14; r++) c.fillRect(tx - 26 + (r % 2 ? 8 : 0), y - h + 6 + r * 14, 36, 2);
      rr(c, tx - 5, y - h + 28, 10, 22, 5); fs(c, 'rgba(255,214,120,.9)', OL, 2.5);
      poly(c, [tx - 34, y - h, tx, y - h - 52, tx + 34, y - h]); fs(c, rc, OL, 3.5);
      c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.moveTo(tx, y - h - 52); c.lineTo(tx, y - h - 76); c.stroke();
      var wv = Math.sin(t * 3 + tx) * 4; poly(c, [tx, y - h - 76, tx + 26 + wv, y - h - 69, tx, y - h - 62]); fs(c, '#ffd166', OL, 2.5);
    }
    // side walls with battlements
    rr(c, x - 200, y - 86, 400, 90, 3); fs(c, '#cfc9e6', OL, 3.5);
    for (var b = 0; b < 17; b++) { rr(c, x - 196 + b * 24, y - 100, 14, 16, 2); fs(c, '#cfc9e6', OL, 2.5); }
    c.fillStyle = 'rgba(40,36,80,.16)'; for (var r2 = 0; r2 < 6; r2++) c.fillRect(x - 196, y - 78 + r2 * 14, 392, 2);
    tower(x - 200, 150, '#7b2cbf'); tower(x + 200, 150, '#7b2cbf');
    // the central keep
    rr(c, x - 78, y - 150, 156, 154, 3); fs(c, '#dcd7f0', OL, 4);
    c.fillStyle = 'rgba(40,36,80,.16)'; for (var r3 = 0; r3 < 10; r3++) c.fillRect(x - 74 + (r3 % 2 ? 10 : 0), y - 144 + r3 * 14, 130, 2);
    for (var b2 = 0; b2 < 7; b2++) { rr(c, x - 74 + b2 * 23, y - 164, 15, 18, 2); fs(c, '#dcd7f0', OL, 2.5); }
    tower(x - 78, 190, '#d6453d'); tower(x + 78, 190, '#d6453d');
    // gate and portcullis glow
    c.beginPath(); c.moveTo(x - 30, y + 4); c.lineTo(x - 30, y - 44); c.quadraticCurveTo(x, y - 82, x + 30, y - 44); c.lineTo(x + 30, y + 4); c.closePath(); fs(c, '#2a1b52', OL, 4);
    c.strokeStyle = 'rgba(255,209,102,.55)'; c.lineWidth = 2.5; for (var g = -20; g <= 20; g += 10) { c.beginPath(); c.moveTo(x + g, y - 52); c.lineTo(x + g, y + 2); c.stroke(); }
    [-46, 46].forEach(function (dx) { rr(c, x + dx - 8, y - 112, 16, 28, 8); fs(c, 'rgba(255,214,120,' + (0.75 + Math.sin(t * 2.5 + dx) * 0.15) + ')', OL, 2.5); });
    [-38, 38].forEach(function (dx) { rr(c, x + dx - 6, y - 40, 12, 20, 3); fs(c, '#d6453d', OL, 2.5); });   // hanging banners by the gate
    // a big banner over the keep
    var wv2 = Math.sin(t * 2) * 3; c.beginPath(); c.moveTo(x - 36, y - 134); c.lineTo(x + 36, y - 134); c.lineTo(x + 36 + wv2 * 0.3, y - 108); c.lineTo(x, y - 98 + wv2); c.lineTo(x - 36 - wv2 * 0.3, y - 108); c.closePath(); fs(c, '#3a1b7a', OL, 3);
    c.font = '800 15px Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffd166'; c.fillText('SH', x, y - 120);
    glow(c, x, y - 40, 120, '255,200,110', 0.12);
  };
  K.windmill = function (c, o, t) {
    var x = o.x, y = o.y;
    shadow(c, x, y + 4, 44, 11);
    poly(c, [x - 34, y + 4, x - 22, y - 96, x + 22, y - 96, x + 34, y + 4]); fs(c, '#efe3cf', OL, 3.5);
    c.fillStyle = 'rgba(120,90,60,.3)'; for (var r = 0; r < 6; r++) c.fillRect(x - 30 + r * 2, y - 12 - r * 14, 60 - r * 4, 2);
    rr(c, x - 9, y - 30, 18, 34, 4); fs(c, '#7a4e2d', OL, 3);
    rr(c, x - 7, y - 70, 14, 16, 3); fs(c, 'rgba(255,214,120,.9)', OL, 2.5);
    poly(c, [x - 30, y - 94, x, y - 128, x + 30, y - 94]); fs(c, '#b8483f', OL, 3.5);
    var hx = x, hy = y - 100, a0 = t * 0.9;
    for (var k = 0; k < 4; k++) { var a = a0 + k * Math.PI / 2; c.save(); c.translate(hx, hy); c.rotate(a); c.strokeStyle = OL; c.lineWidth = 11; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -70); c.stroke(); c.strokeStyle = '#8a5a34'; c.lineWidth = 5; c.stroke(); rr(c, -5, -70, 24, 44, 2); fs(c, '#f3ecda', OL, 2.5); c.strokeStyle = 'rgba(140,110,80,.6)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-5, -56); c.lineTo(19, -56); c.moveTo(-5, -42); c.lineTo(19, -42); c.stroke(); c.restore(); }
    circ(c, hx, hy, 7); fs(c, '#5a331b', OL, 3);
  };
  K.lighthouse = function (c, o, t) {
    var x = o.x, y = o.y + 6;
    shadow(c, x, y + 4, 36, 10);
    poly(c, [x - 28, y, x - 17, y - 150, x + 17, y - 150, x + 28, y]); fs(c, '#f7f3f0', OL, 3.5);
    c.save(); poly(c, [x - 28, y, x - 17, y - 150, x + 17, y - 150, x + 28, y]); c.clip(); c.fillStyle = '#d6453d';
    c.fillRect(x - 40, y - 56, 80, 24); c.fillRect(x - 40, y - 112, 80, 24); c.restore();
    poly(c, [x - 28, y, x - 17, y - 150, x + 17, y - 150, x + 28, y]); c.strokeStyle = OL; c.lineWidth = 3.5; c.lineJoin = 'round'; c.stroke();
    rr(c, x - 7, y - 24, 14, 24, 4); fs(c, '#7a4e2d', OL, 2.5);
    rr(c, x - 24, y - 158, 48, 10, 3); fs(c, '#5a5f7a', OL, 3);
    rr(c, x - 15, y - 184, 30, 28, 4); fs(c, 'rgba(255,236,160,.95)', OL, 3);
    poly(c, [x - 20, y - 184, x, y - 208, x + 20, y - 184]); fs(c, '#d6453d', OL, 3);
    // a beam that sweeps round and round
    var ang = t * 0.9; c.save(); c.globalCompositeOperation = 'lighter';
    var dirx = Math.cos(ang), len = 210, gx = x + dirx * len, g = c.createLinearGradient(x, y - 170, gx, y - 170); g.addColorStop(0, 'rgba(255,240,170,.5)'); g.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = g;
    c.beginPath(); c.moveTo(x, y - 170); c.lineTo(gx, y - 170 - 22 * Math.abs(Math.sin(ang)) - 6); c.lineTo(gx, y - 170 + 22 * Math.abs(Math.sin(ang)) + 6); c.closePath(); c.fill(); c.restore();
    glow(c, x, y - 170, 70, '255,230,150', 0.4);
  };
  K.stall = function (c, o, t) {
    var x = o.x, y = o.y, cols = [['#e63946', '#fff'], ['#3a86ff', '#fff'], ['#2bd576', '#fff'], ['#ffb703', '#fff']][(o.col || 0) % 4];
    shadow(c, x, y + 4, 56, 10);
    [-46, 46].forEach(function (dx) { rr(c, x + dx - 3, y - 64, 6, 66, 2); fs(c, '#7a4e2d', OL, 2.5); });
    rr(c, x - 48, y - 24, 96, 28, 3); fs(c, '#c08a52', OL, 3);
    for (var i = 0; i < 6; i++) { circ(c, x - 38 + i * 15, y - 28 + (i % 2) * 2, 7); fs(c, ['#ff5c6c', '#ffd166', '#7bd34f', '#ff9f43', '#c77dff', '#5cf2a8'][(i + (o.col || 0)) % 6], OL, 2); }
    for (var k = 0; k < 6; k++) { var x0 = x - 54 + k * 18; poly(c, [x0, y - 64, x0 + 18, y - 64, x0 + 22, y - 44, x0 + 4, y - 44]); fs(c, k % 2 ? cols[1] : cols[0], OL, 2.5); }
    for (var s = 0; s < 6; s++) { circ(c, x - 45 + s * 18, y - 43, 5); fs(c, s % 2 ? cols[1] : cols[0], OL, 2); }
  };
  K.well = function (c, o, t) {
    var x = o.x, y = o.y;
    shadow(c, x, y + 4, 28, 8);
    ell(c, x, y - 6, 26, 12); fs(c, '#a7a2b8', OL, 3); ell(c, x, y - 10, 19, 8); fs(c, '#244e8a', OL, 2.5);
    c.fillStyle = 'rgba(150,210,255,.5)'; ell(c, x + Math.sin(t * 2) * 3, y - 10, 8, 3); c.fill();
    rr(c, x - 22, y - 56, 6, 48, 2); fs(c, '#7a4e2d', OL, 2.5); rr(c, x + 16, y - 56, 6, 48, 2); fs(c, '#7a4e2d', OL, 2.5);
    poly(c, [x - 32, y - 54, x, y - 76, x + 32, y - 54]); fs(c, '#b8483f', OL, 3);
    c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 60); c.lineTo(x, y - 30); c.stroke(); rr(c, x - 5, y - 32, 10, 9, 2); fs(c, '#8a5a34', OL, 2);
  };
  K.bench = function (c, o, t) {
    var x = o.x, y = o.y;
    shadow(c, x, y + 6, 22, 6);
    rr(c, x - 22, y - 12, 44, 9, 3); fs(c, '#c08a52', OL, 2.5); rr(c, x - 22, y - 26, 44, 9, 3); fs(c, '#b07b4f', OL, 2.5);
    [-18, 18].forEach(function (dx) { rr(c, x + dx - 2, y - 4, 4, 12, 1); fs(c, '#5a331b', OL, 2); });
  };
  K.campfire = function (c, o, t) {
    var x = o.x, y = o.y;
    glow(c, x, y - 10, 120, '255,150,60', 0.22 + Math.sin(t * 9) * 0.04);
    shadow(c, x, y + 8, 22, 7);
    c.strokeStyle = OL; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 17, y + 4); c.lineTo(x + 15, y - 6); c.moveTo(x + 17, y + 4); c.lineTo(x - 15, y - 6); c.stroke();
    c.strokeStyle = '#8a5a34'; c.lineWidth = 5; c.stroke();
    ell(c, x, y + 4, 22, 8); c.strokeStyle = '#8f8aa8'; c.lineWidth = 3; c.stroke();
    var fl = 1 + Math.sin(t * 11) * 0.1 + Math.sin(t * 17) * 0.06;
    [['#ff6a1a', 15, 30], ['#ffb02e', 10, 22], ['#fff3b0', 5, 13]].forEach(function (f) { c.beginPath(); c.moveTo(x - f[1], y - 2); c.quadraticCurveTo(x - f[1] * 0.6, y - f[2] * fl, x + Math.sin(t * 8) * 2, y - f[2] * 1.5 * fl); c.quadraticCurveTo(x + f[1] * 0.6, y - f[2] * fl, x + f[1], y - 2); c.closePath(); fs(c, f[0], null); });
    for (var k = 0; k < 5; k++) { var u = (t * 0.9 + k * 0.2) % 1; c.fillStyle = 'rgba(255,200,90,' + (1 - u) + ')'; c.fillRect(x + Math.sin(k * 7 + t) * 12 * u - 1, y - 20 - u * 52, 2.4, 2.4); }
  };
  K.boat = function (c, o, t) {
    var x = o.x, y = o.y + Math.sin(t * 1.6) * 2.5, tilt = Math.sin(t * 1.3) * 0.05;
    c.save(); c.translate(x, y); c.rotate(tilt);
    shadow(c, 0, 8, 30, 6);
    c.beginPath(); c.moveTo(-34, -6); c.lineTo(34, -6); c.quadraticCurveTo(26, 12, 0, 14); c.quadraticCurveTo(-26, 12, -34, -6); c.closePath(); fs(c, '#b07b4f', OL, 3);
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-26, 2); c.lineTo(26, 2); c.stroke();
    c.strokeStyle = OL; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-14, -6); c.lineTo(-26, 12); c.stroke(); c.strokeStyle = '#c9a36b'; c.lineWidth = 3.5; c.stroke();
    c.restore();
  };
  K.lily = function (c, o, t) {
    var x = o.x + Math.sin(t * 0.6 + o.tx) * 2, y = o.y;
    c.fillStyle = 'rgba(40,150,70,1)'; ell(c, x, y, 13, 6); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
    if ((o.tx + o.ty) % 2) { circ(c, x + 1, y - 4, 4); fs(c, '#ff9ec7', OL, 1.8); }
  };
  K.fishspot = function (c, o, t, info) {
    var x = o.x, y = o.y;
    rr(c, x - 3, y - 36, 6, 40, 2); fs(c, '#5a331b', OL, 2.5); rr(c, x - 9, y - 50, 18, 16, 5); fs(c, '#3b3f5c', OL, 2.5);
    rr(c, x - 5, y - 46, 10, 8, 3); c.fillStyle = 'rgba(255,214,120,' + (0.7 + Math.sin(t * 7 + x) * 0.1) + ')'; c.fill(); glow(c, x, y - 42, 50, '255,200,110', 0.25);
    // rod + line + bobber
    var f = info && info.fish;
    c.strokeStyle = OL; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 10, y - 2); c.lineTo(x - 8, y - 46); c.stroke(); c.strokeStyle = '#c9a36b'; c.lineWidth = 2.5; c.stroke();
    if (f) {
      var bx = x - 52, by = y + 6 + (f.bite ? 5 + Math.sin(t * 30) * 2 : Math.sin(t * 2.5) * 2);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 8, y - 46); c.quadraticCurveTo(x - 30, y - 20, bx, by - 6); c.stroke();
      circ(c, bx, by, 5); fs(c, '#ff5c6c', OL, 2); c.fillStyle = '#fff'; c.fillRect(bx - 4, by - 1, 8, 3);
      c.strokeStyle = 'rgba(255,255,255,' + (f.bite ? 0.9 : 0.4) + ')'; c.lineWidth = 2; ell(c, bx, by + 3, 10 + (t * 14 % 10), 4 + (t * 6 % 4)); c.stroke();
      if (f.bite) { D.tag(c, '!', bx, by - 26 + Math.sin(t * 20) * 2, { size: 26, color: '#ffd166' }); }
    }
  };
  K.star = function (c, o, t, info) {
    if (info && info.got) return;
    var x = o.x, y = o.y - 24 + Math.sin(t * 2 + o.id) * 4, a = t * 1.4 + o.id;
    glow(c, x, y, 44, '255,214,90', 0.35 + Math.sin(t * 3 + o.id) * 0.1);
    c.save(); c.translate(x, y); c.scale(Math.cos(a) * 0.5 + 0.7, 1);
    c.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? 6 : 14, ang = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); } c.closePath(); fs(c, '#ffd166', OL, 2.5);
    c.restore();
    shadow(c, x, o.y + 8, 10, 3);
  };

  // ---------------------------------------------------------------- holograms: floating text with no board behind it
  // lines: [{ t: 'TEXT', c: '#fff', s: 14 }, ...]. The first line is the title.
  K.holo = function (c, o, t, lines) {
    if (!lines || !lines.length) return;
    var x = o.x, bob = Math.sin(t * 1.7 + o.tx * 0.7) * 3, y = o.y + bob, total = 0, i;
    for (i = 0; i < lines.length; i++) total += (lines[i].s || 13) + 5;
    var yy = y - total + (lines[0].s || 13) * 0.5;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (i = 0; i < lines.length; i++) {
      var L = lines[i], s = L.s || 13; c.font = '800 ' + s + 'px Fredoka, "Baloo 2", system-ui, sans-serif';
      c.globalAlpha = 1; c.strokeStyle = 'rgba(12,8,36,.92)'; c.lineWidth = Math.max(3, s * 0.3); c.strokeText(L.t, x, yy);
      if (i === 0) { c.shadowColor = L.c || '#ffd166'; c.shadowBlur = 10; }
      c.fillStyle = L.c || '#fff'; c.fillText(L.t, x, yy); c.shadowBlur = 0;
      yy += s + 5;
    }
    c.restore();
    // a few twinkles around the title so it reads as magic
    var w0 = 30 + (lines[0].t.length * (lines[0].s || 13)) * 0.34;
    for (i = 0; i < 3; i++) { var u = (t * 0.7 + i / 3 + o.tx * 0.13) % 1; c.fillStyle = 'rgba(255,240,170,' + Math.sin(u * Math.PI) * 0.9 + ')'; var sx = x + (hash(o.tx * 9 + i) - 0.5) * w0 * 2, sy = y - total + (lines[0].s || 13) * 0.5 + (hash(o.ty * 5 + i) - 0.5) * 14 - u * 8; c.fillRect(sx - 3, sy - 0.7, 6, 1.4); c.fillRect(sx - 0.7, sy - 3, 1.4, 6); }
  };


  // ---------------------------------------------------------------- the outer regions
  K.cactus = function (c, o, t) {
    var x = o.x, y = o.y, v = o.v || 0; shadow(c, x, y + 10, 16, 5);
    c.strokeStyle = OL; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x, y - 40 - v * 6); c.stroke();
    c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x - 15, y - 10); c.lineTo(x - 15, y - 28); c.moveTo(x, y - 20); c.lineTo(x + 15, y - 20); c.lineTo(x + 15, y - 36); c.stroke();
    c.strokeStyle = '#3fa75c'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x, y - 40 - v * 6); c.stroke();
    c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x - 15, y - 10); c.lineTo(x - 15, y - 28); c.moveTo(x, y - 20); c.lineTo(x + 15, y - 20); c.lineTo(x + 15, y - 36); c.stroke();
    c.fillStyle = '#ff7eb6'; if (v === 1) { circ(c, x, y - 46, 4); c.fill(); }
  };
  K.cherry = function (c, o, t) {
    var x = o.x, y = o.y, sw = Math.sin(t * 1.2 + x * 0.01) * 1.5; shadow(c, x, y + 12, 26, 8);
    rr(c, x - 6, y - 26, 12, 40, 3); fs(c, '#6b4a3a', OL, 3);
    [[0, -66, 38], [-26, -46, 28], [26, -48, 28], [-10, -86, 24], [14, -82, 22]].forEach(function (b, i) { circ(c, x + b[0] + sw * (i % 2 ? 1 : -1), y + b[1], b[2]); fs(c, i % 2 ? '#ffb7d5' : '#ff9fc6', OL, 3); });
    for (var k = 0; k < 3; k++) { var u = (t * 0.35 + k / 3 + o.tx * 0.1) % 1; c.fillStyle = 'rgba(255,200,225,' + (1 - u) + ')'; circ(c, x + Math.sin(u * 6 + k) * 22, y - 40 + u * 54, 2.4); c.fill(); }
  };
  K.mushroom = function (c, o, t) {
    var x = o.x, y = o.y, cols = ['#d6453d', '#7b2cbf', '#e08a1e'], col = cols[(o.v || 0) % 3], sc = 1 + (o.v || 0) * 0.25; shadow(c, x, y + 10, 18 * sc, 6);
    rr(c, x - 6 * sc, y - 22 * sc, 12 * sc, 30 * sc, 5); fs(c, '#f3ecda', OL, 3);
    c.beginPath(); c.ellipse(x, y - 24 * sc, 24 * sc, 16 * sc, 0, Math.PI, 0); c.closePath(); fs(c, col, OL, 3);
    c.fillStyle = 'rgba(255,255,255,.85)'; [[-10, -30, 3.4], [6, -34, 4], [14, -26, 3]].forEach(function (d) { circ(c, x + d[0] * sc, y + d[1] * sc, d[2] * sc); c.fill(); });
    if ((o.v || 0) === 1) glow(c, x, y - 20, 36, '150,90,255', 0.22);
  };
  K.umbrella = function (c, o, t) {
    var x = o.x, y = o.y, cols = ['#ff5c6c', '#3a86ff', '#ffd166', '#2bd576'], col = cols[(o.col || 0) % 4]; shadow(c, x + 6, y + 8, 30, 8);
    c.strokeStyle = OL; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x, y - 50); c.stroke(); c.strokeStyle = '#f3ecda'; c.lineWidth = 3; c.stroke();
    for (var k = 0; k < 4; k++) { var x0 = x - 40 + k * 20; poly(c, [x0, y - 34, x0 + 20, y - 34, k < 2 ? x - 8 + k * 8 : x + (k - 2) * 8, y - 66]); fs(c, k % 2 ? '#fff' : col, OL, 2.5); }
    rr(c, x + 14, y - 2, 34, 10, 4); fs(c, '#ffd166', OL, 2.5);
  };
  K.igloo = function (c, o, t) {
    var x = o.x, y = o.y; shadow(c, x, y + 6, 70, 12);
    c.beginPath(); c.ellipse(x, y, 62, 56, 0, Math.PI, 0); c.closePath(); fs(c, '#eaf6ff', OL, 3.5);
    c.strokeStyle = 'rgba(100,150,200,.5)'; c.lineWidth = 2; for (var r = 1; r < 4; r++) { c.beginPath(); c.ellipse(x, y, 62 - r * 4, 56 - r * 14, 0, Math.PI, 0); c.stroke(); } for (var k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * 22, y); c.lineTo(x + k * 15, y - 50 + Math.abs(k) * 8); c.stroke(); }
    c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x - 16, y - 18); c.quadraticCurveTo(x, y - 36, x + 16, y - 18); c.lineTo(x + 16, y); c.closePath(); fs(c, '#2a4766', OL, 3);
    glow(c, x, y - 12, 40, '255,200,110', 0.15);
  };
  K.peak = function (c, o, t) {
    var x = o.x, y = o.y, v = o.v || 0, h = 150 + v * 40; shadow(c, x, y + 6, 120, 16);
    poly(c, [x - 118, y + 4, x - 20, y - h, x + 24, y - h + 24, x + 120, y + 4]); fs(c, '#8fa0c4', OL, 4);
    poly(c, [x - 20, y - h, x + 24, y - h + 24, x + 30, y - h + 60, x + 6, y - h + 44, x - 10, y - h + 70, x - 34, y - h + 46]); fs(c, '#f4f9ff', OL, 3);
    poly(c, [x + 24, y - h + 24, x + 120, y + 4, x + 40, y + 4, x + 12, y - h * 0.4]); c.fillStyle = 'rgba(30,40,90,.22)'; c.fill();
    poly(c, [x - 86, y - 8, x - 60, y - 70, x - 44, y - 40, x - 34, y - 62, x - 6, y - 8]); fs(c, '#a9b8d8', OL, 3);
    poly(c, [x - 60, y - 70, x - 44, y - 40, x - 34, y - 62, x - 52, y - 84]); c.fillStyle = '#f4f9ff'; c.fill();
  };
  K.pyramid = function (c, o, t) {
    var x = o.x, y = o.y; shadow(c, x, y + 6, 150, 18);
    poly(c, [x - 140, y + 4, x, y - 190, x + 140, y + 4]); fs(c, '#e6c274', OL, 4);
    poly(c, [x, y - 190, x + 140, y + 4, x + 40, y + 4]); c.fillStyle = 'rgba(120,70,20,.28)'; c.fill();
    c.strokeStyle = 'rgba(150,100,40,.5)'; c.lineWidth = 2.5; for (var r = 1; r < 7; r++) { var ry = y + 4 - r * 28; c.beginPath(); c.moveTo(x - 140 + r * 20, ry); c.lineTo(x + 140 - r * 20, ry); c.stroke(); }
    poly(c, [x - 20, y + 4, x - 20, y - 30, x, y - 48, x + 20, y - 30, x + 20, y + 4]); fs(c, '#2a1b12', OL, 3.5);
    var g = 0.6 + Math.sin(t * 2) * 0.2; glow(c, x, y - 20, 60, '255,190,80', g * 0.3);
    if (o.q === 'open') { // the star key will work here: a pulsing star on the door and a beam into the sky
      var pu = 0.6 + Math.sin(t * 3) * 0.4; glow(c, x, y - 30, 90, '92,242,255', 0.45 * pu);
      c.fillStyle = 'rgba(150,240,255,' + (0.12 + 0.08 * pu) + ')'; c.fillRect(x - 10, y - 900, 20, 860);
      c.beginPath(); for (var si = 0; si < 10; si++) { var sr = si % 2 ? 6 : 14, sa = -Math.PI / 2 + si * Math.PI / 5; c[si ? 'lineTo' : 'moveTo'](x + Math.cos(sa) * sr, y - 22 + Math.sin(sa) * sr); } c.closePath(); fs(c, '#bff8ff', OL, 2.5);
    } else if (o.q === 'done') { poly(c, [x - 20, y + 4, x - 20, y - 30, x, y - 48, x + 20, y - 30, x + 20, y + 4]); fs(c, '#ffd166', OL, 3.5); glow(c, x, y - 24, 50, '255,220,120', 0.35); }
    poly(c, [x - 7, y - 190, x, y - 208, x + 7, y - 190]); fs(c, '#ffd166', OL, 2.5); glow(c, x, y - 200, 40, '255,220,120', 0.4);
  };
  K.tent = function (c, o, t) {
    var x = o.x, y = o.y, cols = ['#e63946', '#3a86ff', '#ffb703']; shadow(c, x, y + 6, 54, 10);
    poly(c, [x - 52, y + 2, x, y - 70, x + 52, y + 2]); fs(c, cols[(o.col || 0) % 3], OL, 3.5);
    for (var k = -1; k <= 1; k++) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 70); c.lineTo(x + k * 26, y + 2); c.stroke(); }
    poly(c, [x - 12, y + 2, x, y - 26, x + 12, y + 2]); fs(c, '#2a1b12', OL, 2.5);
    poly(c, [x, y - 70, x + 18 + Math.sin(t * 3 + x) * 3, y - 76, x, y - 82]); fs(c, '#ffd166', OL, 2);
  };
  K.pagoda = function (c, o, t) {
    var x = o.x, y = o.y; shadow(c, x, y + 6, 100, 14);
    rr(c, x - 70, y - 14, 140, 18, 3); fs(c, '#a7a2b8', OL, 3.5);
    var tiers = [[64, 0], [50, 1], [36, 2]];
    tiers.forEach(function (tr, i) {
      var by = y - 14 - i * 62, w = tr[0];
      rr(c, x - w + 8, by - 40, w * 2 - 16, 40, 2); fs(c, '#f7efe0', OL, 3);
      [-1, 1].forEach(function (sg) { rr(c, x + sg * (w - 18) - 5, by - 34, 10, 28, 2); fs(c, '#c0392b', OL, 2); });
      rr(c, x - 10, by - 32, 20, 26, 3); fs(c, 'rgba(255,214,120,.85)', OL, 2.5);
      c.beginPath(); c.moveTo(x - w - 18, by - 38); c.quadraticCurveTo(x - w + 8, by - 36, x - 4, by - 62); c.lineTo(x + 4, by - 62); c.quadraticCurveTo(x + w - 8, by - 36, x + w + 18, by - 38); c.quadraticCurveTo(x, by - 28, x - w - 18, by - 38); c.closePath(); fs(c, '#b8483f', OL, 3.5);
    });
    var ty0 = y - 14 - 2 * 62 - 66; c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.moveTo(x, ty0); c.lineTo(x, ty0 - 30); c.stroke(); circ(c, x, ty0 - 32, 5); fs(c, '#ffd166', OL, 2);
    [-62, 62].forEach(function (dx) { var s = Math.sin(t * 2 + dx) * 2; c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.moveTo(x + dx, y - 74); c.lineTo(x + dx + s, y - 58); c.stroke(); circ(c, x + dx + s, y - 54, 6); fs(c, '#ff4b5c', OL, 2); });
  };
  K.mine = function (c, o, t) {
    var x = o.x, y = o.y; shadow(c, x, y + 6, 80, 12);
    poly(c, [x - 80, y + 4, x - 66, y - 70, x + 66, y - 70, x + 80, y + 4]); fs(c, '#8f8aa8', OL, 4);
    c.beginPath(); c.moveTo(x - 36, y + 4); c.lineTo(x - 36, y - 34); c.quadraticCurveTo(x, y - 66, x + 36, y - 34); c.lineTo(x + 36, y + 4); c.closePath(); fs(c, '#1a1226', OL, 4);
    rr(c, x - 44, y - 40, 8, 44, 2); fs(c, '#8a5a34', OL, 2.5); rr(c, x + 36, y - 40, 8, 44, 2); fs(c, '#8a5a34', OL, 2.5); rr(c, x - 50, y - 48, 100, 9, 2); fs(c, '#8a5a34', OL, 2.5);
    c.strokeStyle = 'rgba(200,200,220,.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 14, y + 4); c.lineTo(x - 8, y - 20); c.moveTo(x + 14, y + 4); c.lineTo(x + 8, y - 20); c.stroke();
    [[-58, -30, '#5cf2ff'], [52, -50, '#ff7eb6'], [-30, -60, '#ffd166']].forEach(function (g, i) { var tw = 0.5 + Math.sin(t * 3 + i * 2) * 0.5; poly(c, [x + g[0] - 5, y + g[1] + 6, x + g[0], y + g[1] - 8, x + g[0] + 5, y + g[1] + 6]); fs(c, g[2], OL, 2); glow(c, x + g[0], y + g[1], 22, '255,255,255', 0.15 * tw); });
    glow(c, x, y - 20, 50, '255,160,60', 0.12);
  };
  K.pillar = function (c, o, t) {
    var x = o.x, y = o.y, br = !!o.broken; shadow(c, x, y + 8, 22, 6);
    rr(c, x - 18, y - 6, 36, 14, 3); fs(c, '#b9b3d6', OL, 3);
    var h = br ? 42 : 96; rr(c, x - 12, y - 6 - h, 24, h, 2); fs(c, '#d6d0ee', OL, 3);
    c.fillStyle = 'rgba(60,50,110,.18)'; c.fillRect(x + 2, y - 6 - h, 10, h);
    if (br) { poly(c, [x - 12, y - 48, x - 4, y - 56, x + 2, y - 46, x + 12, y - 52, x + 12, y - 48]); c.fillStyle = '#d6d0ee'; c.fill(); rr(c, x + 16, y + 2, 14, 8, 2); fs(c, '#c4bee0', OL, 2); }
    else { rr(c, x - 18, y - 110, 36, 14, 3); fs(c, '#b9b3d6', OL, 3); c.strokeStyle = 'rgba(60,50,110,.3)'; c.lineWidth = 2; for (var k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x + k * 6, y - 14); c.lineTo(x + k * 6, y - 94); c.stroke(); } }
    if (!br && (o.tx + o.ty) % 3 === 0) { c.strokeStyle = '#4fae3e'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 10, y - 100); c.quadraticCurveTo(x - 18, y - 70, x - 8, y - 40); c.stroke(); }
  };
  K.ruingate = function (c, o, t) {
    var x = o.x, y = o.y; shadow(c, x, y + 6, 90, 12);
    [-1, 1].forEach(function (sg) { rr(c, x + sg * 64 - 16, y - 120, 32, 124, 3); fs(c, '#d6d0ee', OL, 3.5); rr(c, x + sg * 64 - 22, y - 128, 44, 14, 3); fs(c, '#b9b3d6', OL, 3); });
    c.beginPath(); c.moveTo(x - 64, y - 112); c.quadraticCurveTo(x, y - 190, x + 64, y - 112); c.lineTo(x + 40, y - 106); c.quadraticCurveTo(x, y - 160, x - 40, y - 106); c.closePath(); fs(c, '#c4bee0', OL, 3.5);
    var g = 0.5 + Math.sin(t * 2) * 0.5; c.fillStyle = 'rgba(160,110,255,' + (0.35 + g * 0.2) + ')'; c.fillRect(x - 46, y - 100, 92, 100); glow(c, x, y - 50, 70, '170,120,255', 0.3);
    c.fillStyle = 'rgba(210,190,255,.8)'; for (var k = 0; k < 5; k++) { var u = (t * 0.4 + k / 5) % 1; c.fillRect(x - 40 + k * 20 + Math.sin(u * 6 + k) * 5, y - u * 96, 2.5, 2.5); }
  };
  K.post = function (c, o, t) {
    var x = o.x, y = o.y; shadow(c, x, y + 8, 14, 4);
    rr(c, x - 4, y - 56, 8, 62, 2); fs(c, '#7a4e2d', OL, 2.5);
    poly(c, [x - 26, y - 52, x + 22, y - 52, x + 32, y - 44, x + 22, y - 36, x - 26, y - 36]); fs(c, '#c08a52', OL, 2.5);
    poly(c, [x + 26, y - 36, x - 22, y - 36, x - 32, y - 28, x - 22, y - 20, x + 26, y - 20]); fs(c, '#b07b4f', OL, 2.5);
  };
  K.has = function (kind) { return !!K[kind] && kind !== 'has'; };

  // ---------------------------------------------------------------- water, drawn each frame on top of the cached ground
  D.hubWater = function (c, map, L, Tp, vw, vh, t) {
    var W = B.W, x0 = Math.max(0, Math.floor(L / T) - 1), x1 = Math.min(W - 1, Math.ceil((L + vw) / T) + 1), y0 = Math.max(0, Math.floor(Tp / T) - 1), y1 = Math.min(B.H - 1, Math.ceil((Tp + vh) / T) + 1), any = false;
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var i = y * W + x; if (map.g[i] !== B.G.WATER) continue; any = true;
      var px = x * T, py = y * T, h = hash(i);
      c.save(); c.beginPath(); c.rect(px, py, T, T); c.clip();
      for (var k = 0; k < 2; k++) { var ph = (t * 0.5 + h * 3 + k * 0.5) % 1; c.strokeStyle = 'rgba(255,255,255,' + (0.4 * Math.sin(ph * Math.PI)) + ')'; c.lineWidth = 2; c.beginPath(); c.moveTo(px + 4 + k * 14, py + 10 + k * 16 + Math.sin(t + h * 6) * 2); c.quadraticCurveTo(px + 14 + k * 14, py + 4 + k * 16, px + 24 + k * 14, py + 10 + k * 16 + Math.sin(t + h * 6) * 2); c.stroke(); }
      c.restore();
    }
    if (any) { // a fish leaps now and then
      var cyc = 6.5, u = ((t + 2) % cyc) / 0.9, fx = (22 + B.HUB_OFF.x) * T + 8, fy = (57 + B.HUB_OFF.y) * T;
      if (u < 1) { var jy = fy - Math.sin(u * Math.PI) * 40, jx = fx + u * 40 - 20; c.save(); c.translate(jx, jy); c.rotate((u - 0.5) * 2.2); ell(c, 0, 0, 10, 4.5); fs(c, '#ffb347', OL, 2); poly(c, [-9, 0, -16, -5, -16, 5]); fs(c, '#ff8c42', OL, 1.5); c.restore(); }
      else if (u < 1.5) { c.strokeStyle = 'rgba(255,255,255,' + (1.5 - u) + ')'; c.lineWidth = 2; ell(c, fx + 20, fy, (u - 1) * 40, (u - 1) * 14); c.stroke(); }
    }
  };

  // ---------------------------------------------------------------- life: butterflies, fireflies, birds, a hot-air balloon, a crystal over the fountain
  var BUT = [], FIRE = [], i0;
  for (i0 = 0; i0 < 44; i0++) BUT.push({ hx: (12 + hash(i0 * 3) * 120) * T, hy: (12 + hash(i0 * 7) * 120) * T, ph: hash(i0 * 11) * 6.3, col: ['#ff7eb6', '#ffd166', '#9ad7ff', '#c7ffa0', '#ffffff'][i0 % 5] });
  for (i0 = 0; i0 < 100; i0++) FIRE.push({ x: (10 + hash(i0 * 5 + 1) * 124) * T, y: (10 + hash(i0 * 13 + 2) * 124) * T, ph: hash(i0 * 17) * 6.3 });
  D.hubSky = function (c, t, L, Tp, vw, vh, info) {
    var i, b;
    for (i = 0; i < BUT.length; i++) {
      b = BUT[i]; var x = b.hx + Math.sin(t * 0.5 + b.ph) * 120 + Math.sin(t * 1.3 + b.ph * 2) * 24, y = b.hy + Math.cos(t * 0.4 + b.ph) * 90 + Math.sin(t * 2.1 + b.ph) * 10 - 28;
      if (x < L - 40 || x > L + vw + 40 || y < Tp - 40 || y > Tp + vh + 40) continue;
      var fl = Math.abs(Math.sin(t * 11 + b.ph)); c.fillStyle = b.col; c.strokeStyle = 'rgba(20,12,50,.8)'; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(x - 3, y, 4 * (0.4 + fl * 0.6), 5, -0.4, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.ellipse(x + 3, y, 4 * (0.4 + fl * 0.6), 5, 0.4, 0, TAU); c.fill(); c.stroke();
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (i = 0; i < FIRE.length; i++) {
      b = FIRE[i]; var fx = b.x + Math.sin(t * 0.35 + b.ph) * 50, fy = b.y + Math.cos(t * 0.3 + b.ph * 1.3) * 36, a = 0.5 + Math.sin(t * 2.4 + b.ph * 3) * 0.5;
      if (fx < L - 20 || fx > L + vw + 20 || fy < Tp - 20 || fy > Tp + vh + 20) continue;
      var g = c.createRadialGradient(fx, fy, 0, fx, fy, 11); g.addColorStop(0, 'rgba(255,248,170,' + (0.95 * a) + ')'); g.addColorStop(1, 'rgba(255,248,170,0)'); c.fillStyle = g; c.fillRect(fx - 11, fy - 11, 22, 22);
    }
    c.restore();
    // the balloon drifts a lazy loop over the whole island
    var bt = t * 0.045, bx = 72 * T + Math.cos(bt) * 40 * T, by = 70 * T + Math.sin(bt * 1.3) * 30 * T - 40;
    if (bx > L - 120 && bx < L + vw + 120 && by > Tp - 200 && by < Tp + vh + 200) {
      c.fillStyle = 'rgba(10,6,30,.2)'; ell(c, bx, by + 190, 30, 9); c.fill();
      var sw2 = Math.sin(t * 1.1) * 3;
      c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.moveTo(bx - 20, by + 30); c.lineTo(bx - 9 + sw2, by + 62); c.moveTo(bx + 20, by + 30); c.lineTo(bx + 9 + sw2, by + 62); c.stroke();
      rr(c, bx - 12 + sw2, by + 60, 24, 17, 3); fs(c, '#b07b4f', OL, 2.5);
      c.beginPath(); c.ellipse(bx, by, 34, 40, 0, 0, TAU); fs(c, '#ff5c6c', OL, 3.5);
      ['#ffd166', '#3a86ff'].forEach(function (col, k) { c.save(); c.beginPath(); c.ellipse(bx, by, 34, 40, 0, 0, TAU); c.clip(); c.fillStyle = col; c.fillRect(bx - 12 + k * 14 - 7, by - 44, 11, 88); c.restore(); });
      c.beginPath(); c.ellipse(bx, by, 34, 40, 0, 0, TAU); c.strokeStyle = OL; c.lineWidth = 3.5; c.stroke();
      c.fillStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.ellipse(bx - 12, by - 12, 8, 14, -0.5, 0, TAU); c.fill();
    }
    // a little flock crossing every so often
    var cyc = 48, u = ((t + 10) % cyc) / 14;
    if (u < 1) {
      for (i = 0; i < 5; i++) {
        var bx2 = L - 100 + u * (vw + 300) + i * 26, by2 = Tp + vh * 0.25 + Math.sin(u * 6 + i) * 18 + i * 12, w = Math.sin(t * 12 + i) * 6;
        c.strokeStyle = 'rgba(30,20,70,.75)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(bx2 - 9, by2 - w); c.quadraticCurveTo(bx2 - 4, by2 - w - 4, bx2, by2); c.quadraticCurveTo(bx2 + 4, by2 - w - 4, bx2 + 9, by2 - w); c.stroke();
      }
    }
  };
})();
