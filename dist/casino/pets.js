/* ScrollHub casino: pets that follow your character around.
   A.PETS lists the built-in pets. A.drawPet(c, x, y, kind, o) draws one standing on (x, y).
   Custom pets made in the Sprite Studio use the 'c:<key>' value and are drawn from their pixels.
   A.petFollow(p, dt) moves a player's pet a little behind them; call it every frame. */
(function () {
  'use strict';
  var A = window.SC && window.SC.art;
  if (!A) return;
  var TAU = Math.PI * 2, OL = A.OL || '#1b1636';
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); }
  function fill(c, col) { c.fillStyle = col; c.fill(); c.strokeStyle = OL; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke(); }
  function dot(c, x, y, r, col) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); }

  // body: main colour, belly: lighter patch, ear: kind of ear, fly: floats instead of hopping
  var PETS = {
    pup:      { body: '#b9824f', belly: '#f1d2a8', ear: 'flop', tail: 'wag' },
    kitty:    { body: '#ff9a3c', belly: '#ffe0bd', ear: 'cat', tail: 'curl', whisk: 1 },
    bunny:    { body: '#f4f1ff', belly: '#ffd6e6', ear: 'bunny', tail: 'puff' },
    ducky:    { body: '#ffd84a', belly: '#fff2a8', ear: 'none', beak: '#ff8a1f', wing: 1 },
    fox:      { body: '#ff6a2b', belly: '#fff1e3', ear: 'fox', tail: 'fluff', whisk: 1 },
    frog:     { body: '#5fd068', belly: '#c9f5b0', ear: 'frog' },
    penguin:  { body: '#2a3a5c', belly: '#f6f7ff', ear: 'none', beak: '#ffb02e', wing: 1 },
    panda:    { body: '#f7f7f7', belly: '#ffffff', ear: 'round', earCol: '#22232b', patches: '#22232b' },
    owl:      { body: '#8a5a3a', belly: '#e7c79a', ear: 'tuft', beak: '#ffb02e', fly: 1, big: 1, wing: 1 },
    axolotl:  { body: '#ff9ccf', belly: '#ffd6ea', ear: 'gills', tail: 'fin' },
    robot:    { body: '#9fb3c8', belly: '#d7e3ef', ear: 'antenna', robo: 1 },
    ghost:    { body: '#eef0ff', belly: '#ffffff', ear: 'none', ghost: 1, fly: 1 },
    slime:    { body: '#7cf0d0', belly: '#c4fff0', ear: 'none', slime: 1 },
    dragon:   { body: '#7a4dff', belly: '#ffd166', ear: 'horn', tail: 'spike', bigwing: '#b79bff', fly: 1 },
    unicorn:  { body: '#ffffff', belly: '#ffe8fb', ear: 'horse', horn: 1, mane: 1, tail: 'rainbow' },
    phoenix:  { body: '#ff5a1f', belly: '#ffd23f', ear: 'crest', beak: '#ffd23f', bigwing: '#ffa21f', fly: 1, flame: 1 },
    scarab:   { body: '#e0b43a', belly: '#fff0a8', ear: 'none', scarab: 1, fly: 1, shine: 1 },
    frostling:{ body: '#9fe8ff', belly: '#eafcff', ear: 'horn', tail: 'spike', bigwing: '#d6f6ff', fly: 1 },
    gearbot:  { body: '#e0b43a', belly: '#fff0a8', ear: 'antenna', robo: 1 },
    voidling: { body: '#3b1c78', belly: '#7b4dff', ear: 'cat', ghost: 1, fly: 1, cosmic: 1 },
    blackhole:{ body: '#140c2e', belly: '#3b1c78', ear: 'none', ghost: 1, fly: 1, cosmic: 1 },
  };
  A.PETS = PETS;

  function drawEars(c, s, x, y, r, t) {
    var col = s.earCol || s.body, e = s.ear;
    if (e === 'cat' || e === 'fox') {
      [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(x + k * r * 0.25, y - r * 0.75); c.lineTo(x + k * r * 0.85, y - r * 1.35); c.lineTo(x + k * r * 0.85, y - r * 0.45); c.closePath(); fill(c, col);
        if (e === 'fox') { c.beginPath(); c.moveTo(x + k * r * 0.72, y - r * 1.12); c.lineTo(x + k * r * 0.8, y - r * 1.3); c.lineTo(x + k * r * 0.62, y - r * 0.9); c.fillStyle = '#2b1a14'; c.fill(); } });
    } else if (e === 'bunny') {
      [-1, 1].forEach(function (k) { c.save(); c.translate(x + k * r * 0.35, y - r * 0.7); c.rotate(k * (0.18 + Math.sin(t * 3 + k) * 0.06)); ell(c, 0, -r * 0.75, r * 0.24, r * 0.75); fill(c, col); ell(c, 0, -r * 0.7, r * 0.11, r * 0.5); c.fillStyle = s.belly; c.fill(); c.restore(); });
    } else if (e === 'flop') {
      [-1, 1].forEach(function (k) { c.save(); c.translate(x + k * r * 0.78, y - r * 0.35); c.rotate(k * (0.35 + Math.sin(t * 5) * 0.08)); ell(c, 0, r * 0.25, r * 0.26, r * 0.5); fill(c, '#7a5230'); c.restore(); });
    } else if (e === 'round') {
      [-1, 1].forEach(function (k) { ell(c, x + k * r * 0.72, y - r * 0.78, r * 0.3, r * 0.3); fill(c, col); });
    } else if (e === 'frog') {
      [-1, 1].forEach(function (k) { ell(c, x + k * r * 0.45, y - r * 0.85, r * 0.32, r * 0.3); fill(c, s.body); });
    } else if (e === 'tuft') {
      [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(x + k * r * 0.35, y - r * 0.85); c.lineTo(x + k * r * 0.75, y - r * 1.3); c.lineTo(x + k * r * 0.8, y - r * 0.6); c.closePath(); fill(c, s.body); });
    } else if (e === 'gills') {
      [-1, 1].forEach(function (k) { for (var i = 0; i < 3; i++) { c.save(); c.translate(x + k * r * 0.85, y - r * 0.35 + i * r * 0.28); c.rotate(k * (-0.6 + i * 0.5) + Math.sin(t * 4 + i) * 0.1); ell(c, k * r * 0.22, 0, r * 0.26, r * 0.1); fill(c, '#ff5fa8'); c.restore(); } });
    } else if (e === 'antenna') {
      c.beginPath(); c.moveTo(x, y - r * 0.95); c.lineTo(x, y - r * 1.4); c.strokeStyle = OL; c.lineWidth = 2.2; c.stroke();
      dot(c, x, y - r * 1.45, r * 0.16, (Math.sin(t * 6) > 0) ? '#ff4d6d' : '#ffd166');
    } else if (e === 'horn') {
      [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(x + k * r * 0.3, y - r * 0.8); c.lineTo(x + k * r * 0.55, y - r * 1.35); c.lineTo(x + k * r * 0.65, y - r * 0.7); c.closePath(); fill(c, '#ffe9a8'); });
    } else if (e === 'horse') {
      [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(x + k * r * 0.35, y - r * 0.8); c.lineTo(x + k * r * 0.6, y - r * 1.2); c.lineTo(x + k * r * 0.75, y - r * 0.65); c.closePath(); fill(c, s.body); });
    } else if (e === 'crest') {
      for (var i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * r * 0.2 - r * 0.1, y - r * 0.85); c.quadraticCurveTo(x + i * r * 0.45, y - r * 1.5 - Math.sin(t * 8 + i) * 2, x + i * r * 0.2 + r * 0.12, y - r * 0.85); c.closePath(); fill(c, i ? '#ffd23f' : '#ff8a1f'); }
    }
  }
  function drawTail(c, s, x, y, r, t, back) {
    var k = back ? 1 : -1, tx = x + k * r * 0.95, ty = y + r * 0.25, w = Math.sin(t * 9) * 0.35;
    if (s.tail === 'wag' || s.tail === 'curl') { c.save(); c.translate(tx, ty); c.rotate(k * (0.9 + w)); ell(c, 0, -r * 0.28, r * 0.12, r * 0.34); fill(c, s.body); c.restore(); }
    else if (s.tail === 'puff') { ell(c, tx, ty + r * 0.1, r * 0.22, r * 0.22); fill(c, '#ffffff'); }
    else if (s.tail === 'fluff') { c.save(); c.translate(tx, ty); c.rotate(k * (1.1 + w * 0.5)); ell(c, 0, -r * 0.45, r * 0.26, r * 0.55); fill(c, s.body); ell(c, 0, -r * 0.85, r * 0.16, r * 0.2); c.fillStyle = '#fff'; c.fill(); c.restore(); }
    else if (s.tail === 'fin') { c.save(); c.translate(tx, ty); c.rotate(k * (1.2 + w * 0.4)); ell(c, 0, -r * 0.4, r * 0.18, r * 0.5); fill(c, s.belly); c.restore(); }
    else if (s.tail === 'spike') { c.beginPath(); c.moveTo(x + k * r * 0.7, y + r * 0.1); c.quadraticCurveTo(tx + k * r * 0.5, ty + w * r * 0.3, tx + k * r * 0.8, ty - r * 0.4); c.lineTo(tx + k * r * 0.5, ty + r * 0.3); c.closePath(); fill(c, s.body); }
    else if (s.tail === 'rainbow') { var cols = ['#ff5a7a', '#ffd166', '#5ee08a', '#5cb8ff', '#b07cff']; cols.forEach(function (col, i) { c.save(); c.translate(tx, ty - r * 0.1); c.rotate(k * (0.8 + i * 0.12 + w * 0.3)); ell(c, 0, -r * 0.35, r * 0.07, r * 0.4); c.fillStyle = col; c.fill(); c.restore(); }); }
  }
  // Built-in pet. dir: 1 faces right, -1 faces left. hop: 0..1 how far through a hop.
  function drawBuiltin(c, x, y, s, o) {
    var t = o.t || 0, r = (s.big ? 15.5 : 14), moving = o.moving, flip = o.dir < 0;
    var lift = s.fly ? 14 + Math.sin(t * 3) * 3 : (moving ? Math.abs(Math.sin(t * 10)) * 5 : Math.abs(Math.sin(t * 2)) * 0.8);
    if (!o.noShadow) { c.fillStyle = 'rgba(10,6,30,.25)'; ell(c, x, y, r * (s.fly ? 0.7 : 0.95), r * 0.32); c.fill(); }
    c.save(); c.translate(x, y - lift); if (flip) c.scale(-1, 1);
    var squash = !s.fly && moving ? 1 + Math.sin(t * 10) * 0.06 : 1;
    c.scale(1 / squash, squash);
    var cy = -r;
    if (s.bigwing) { var fl = Math.sin(t * (s.flame ? 9 : 6)) * 0.5; [-1, 1].forEach(function (k) { c.save(); c.translate(k * r * 0.5, cy - r * 0.2); c.rotate(k * (-0.5 + fl)); ell(c, k * r * 0.7, -r * 0.3, r * 0.75, r * 0.38); fill(c, s.bigwing); c.restore(); }); }
    if (s.flame) { for (var f = 0; f < 3; f++) { var ph = (t * 2 + f / 3) % 1; c.globalAlpha = 1 - ph; dot(c, -r * 0.8 - ph * 10, cy + r * 0.4 - ph * 6 + Math.sin(t * 12 + f) * 2, r * 0.35 * (1 - ph * 0.6), f % 2 ? '#ffd23f' : '#ff7a1a'); } c.globalAlpha = 1; }
    if (s.cosmic) { c.save(); c.rotate(t * 1.5); for (var q = 0; q < 6; q++) { c.rotate(TAU / 6); dot(c, r * 1.35, 0, 1.6, q % 2 ? '#b07cff' : '#5cf2ff'); } c.restore(); }
    if (s.tail) drawTail(c, s, 0, cy, r, t, true);
    if (s.ear !== 'bunny' && s.ear !== 'flop') drawEars(c, s, 0, cy, r, t);
    // body
    if (s.ghost) { c.beginPath(); c.moveTo(-r, cy); c.arc(0, cy, r, Math.PI, 0); c.lineTo(r, cy + r * 0.9); for (var i = 0; i < 4; i++) { var xx = r - (i + 0.5) * r / 2; c.quadraticCurveTo(xx + r * 0.25, cy + r * (0.9 + (i % 2 ? -0.25 : 0.25) * Math.sin(t * 6 + i)), xx - r * 0.25, cy + r * 0.9); } c.closePath(); fill(c, s.body); }
    else if (s.slime) { var w2 = 1 + Math.sin(t * 5) * 0.08; c.beginPath(); c.moveTo(-r * 1.1 * w2, cy + r); c.quadraticCurveTo(-r * 1.1, cy - r * 1.05 / w2, 0, cy - r * 1.05 / w2); c.quadraticCurveTo(r * 1.1, cy - r * 1.05 / w2, r * 1.1 * w2, cy + r); c.closePath(); c.globalAlpha = 0.92; fill(c, s.body); c.globalAlpha = 1; dot(c, -r * 0.4, cy - r * 0.45, r * 0.18, 'rgba(255,255,255,.75)'); }
    else if (s.robo) { if (A.rr) { A.rr(c, -r, cy - r * 0.9, r * 2, r * 1.9, r * 0.35); fill(c, s.body); A.rr(c, -r * 0.7, cy - r * 0.55, r * 1.4, r * 0.75, r * 0.2); c.fillStyle = '#1b2433'; c.fill(); } }
    else if (s.scarab) { ell(c, 0, cy + r * 0.1, r * 1.05, r * 0.95); fill(c, s.body); c.beginPath(); c.moveTo(0, cy - r * 0.6); c.lineTo(0, cy + r); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); [-1, 1].forEach(function (k) { c.save(); c.translate(k * r * 0.4, cy - r * 0.2); c.rotate(k * (0.6 + Math.sin(t * 20) * 0.3)); ell(c, k * r * 0.5, -r * 0.2, r * 0.55, r * 0.22); c.fillStyle = 'rgba(200,240,255,.55)'; c.fill(); c.restore(); }); ell(c, 0, cy - r * 0.85, r * 0.5, r * 0.38); fill(c, '#a77d1c'); }
    else { ell(c, 0, cy, r, r * 0.98); fill(c, s.body); ell(c, 0, cy + r * 0.3, r * 0.62, r * 0.55); c.fillStyle = s.belly; c.fill(); }
    if (s.ear === 'bunny' || s.ear === 'flop') drawEars(c, s, 0, cy, r, t);
    if (s.patches) { [-1, 1].forEach(function (k) { ell(c, k * r * 0.38, cy - r * 0.12, r * 0.24, r * 0.3); c.fillStyle = s.patches; c.fill(); }); }
    if (s.mane) { ['#ff7ab6', '#b07cff', '#5cb8ff'].forEach(function (col, i) { ell(c, -r * 0.35 - i * r * 0.18, cy - r * 0.7 + i * r * 0.28, r * 0.28, r * 0.22); c.fillStyle = col; c.fill(); }); }
    if (s.horn) { c.beginPath(); c.moveTo(r * 0.05, cy - r * 0.8); c.lineTo(r * 0.3, cy - r * 1.55); c.lineTo(r * 0.45, cy - r * 0.75); c.closePath(); fill(c, '#ffd166'); }
    if (s.wing && !s.bigwing) { c.save(); c.translate(-r * 0.75, cy + r * 0.15); c.rotate(Math.sin(t * (moving ? 14 : 3)) * 0.3); ell(c, 0, 0, r * 0.28, r * 0.45); fill(c, s.body); c.restore(); }
    // face (looks the way it walks)
    var ey = s.robo ? cy - r * 0.18 : cy - r * 0.12, ex = r * 0.18, blink = ((t + (o.seed || 0)) % 3.6) < 0.1;
    if (s.robo) { [-1, 1].forEach(function (k) { dot(c, ex + k * r * 0.28, ey, r * 0.13, '#5cf2ff'); }); }
    else if (s.cosmic) { [-1, 1].forEach(function (k) { dot(c, ex + k * r * 0.3, ey, r * 0.15, '#fff'); }); }
    else [-1, 1].forEach(function (k) {
      var px = ex + k * r * 0.32;
      if (blink) { c.beginPath(); c.moveTo(px - r * 0.12, ey); c.lineTo(px + r * 0.12, ey); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); }
      else { dot(c, px, ey, r * (s.big ? 0.2 : 0.15), OL); dot(c, px + r * 0.05, ey - r * 0.06, r * 0.055, '#fff'); }
    });
    if (s.beak) { c.beginPath(); c.moveTo(ex - r * 0.12, cy + r * 0.02); c.quadraticCurveTo(ex + r * 0.75, cy + r * 0.08, ex - r * 0.12, cy + r * 0.38); c.closePath(); c.fillStyle = s.beak; c.fill(); c.strokeStyle = OL; c.lineWidth = 1.3; c.stroke(); }
    else if (!s.robo && !s.ghost && !s.slime && !s.scarab && !s.cosmic) { dot(c, ex + r * 0.02, cy + r * 0.12, r * 0.08, OL); }
    if (!s.beak && !s.robo && !s.cosmic) { c.beginPath(); c.arc(ex, cy + r * 0.2, r * 0.13, 0.15 * Math.PI, 0.85 * Math.PI); c.strokeStyle = OL; c.lineWidth = 1.6; c.stroke(); }
    if (s.whisk) { c.strokeStyle = 'rgba(27,22,54,.6)'; c.lineWidth = 1; [-1, 1].forEach(function (k) { c.beginPath(); c.moveTo(ex + k * r * 0.25, cy + r * 0.12); c.lineTo(ex + k * r * 0.75, cy + r * 0.05); c.stroke(); }); }
    if (!s.robo && !s.ghost && !s.cosmic && !s.scarab) { [-1, 1].forEach(function (k) { dot(c, ex + k * r * 0.55, cy + r * 0.15, r * 0.1, 'rgba(255,110,140,.45)'); }); }
    if (s.shine) { var sp = (t * 0.7) % 1; c.save(); c.globalAlpha = Math.sin(sp * Math.PI); c.fillStyle = '#fff'; c.translate(-r * 0.5 + sp * r, cy - r * 0.5); c.rotate(0.8); c.fillRect(-1.5, -r * 0.6, 3, r * 1.2); c.restore(); }
    c.restore();
  }
  // Custom pets: the Sprite Studio picture, about the size of a built-in pet.
  function drawCustom(c, x, y, k, o) {
    var s = A.CUSTOM && A.CUSTOM[k]; if (!s) { if (A.loadCustom) A.loadCustom(); return; }
    var fi = A.custFi ? A.custFi(s, o.t) : 0, f = A.custFrame && (A.custFrame(k, false, fi) || A.custFrame(k, false)); if (!f) return;
    var size = 30, t = o.t || 0, lift = s.fx === 'float' ? 12 + Math.sin(t * 3) * 3 : (o.moving ? Math.abs(Math.sin(t * 10)) * 5 : 0);
    var bot = (f.bot + 1) / f.h * size * f.h / f.w;
    if (!o.noShadow) { c.fillStyle = 'rgba(10,6,30,.25)'; ell(c, x, y, 10, 3.5); c.fill(); }
    c.save(); c.imageSmoothingEnabled = !!f.smooth; c.translate(x, y - lift - bot); if (o.dir < 0) c.scale(-1, 1);
    if (s.fx === 'rainbow') { try { c.filter = 'hue-rotate(' + Math.round((t * 120) % 360) + 'deg)'; } catch (e) {} }
    if (s.fx === 'glow') { c.shadowColor = f.main || '#fff'; c.shadowBlur = 10; }
    c.drawImage(f.cv, -size / 2, 0, size, size * f.h / f.w);
    c.restore();
  }
  A.drawPet = function (c, x, y, kind, o) {
    o = o || {}; if (!kind) return;
    if (A.isCustom && A.isCustom(kind)) return drawCustom(c, x, y, kind, o);
    var s = PETS[kind]; if (s) drawBuiltin(c, x, y, s, o);
  };
  // Follows a player: stays a little behind and to the side, hops while catching up.
  A.petFollow = function (p, now) {
    var L = p.look || {}; if (!L.pet) { p._pet = null; return null; }
    var q = p._pet;
    var side = p.dir === 2 ? -1 : p.dir === 1 ? 1 : (q ? q.side : -1);   // dir 1 = facing left, 2 = right
    var tx = p.x + side * 34, ty = p.y + (p.dir === 0 ? -8 : p.dir === 3 ? 14 : 6);
    if (!q || Math.hypot(q.x - p.x, q.y - p.y) > 400) q = p._pet = { x: tx, y: ty, last: now, face: 1, side: side, seed: Math.random() * 5 };
    var dt = Math.min(0.1, Math.max(0, (now - q.last) / 1000)); q.last = now; q.side = side;
    var dx = tx - q.x, dy = ty - q.y, d = Math.hypot(dx, dy), k = 1 - Math.exp(-dt * 6);
    q.moving = d > 6; if (q.moving) { q.x += dx * k; q.y += dy * k; if (Math.abs(dx) > 2) q.face = dx > 0 ? 1 : -1; } else q.face = p.x > q.x ? 1 : -1;
    return q;
  };
})();
