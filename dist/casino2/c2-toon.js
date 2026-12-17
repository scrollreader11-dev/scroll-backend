/* Scrolls Casino v2: the model set, in the casino's own cartoon style, upgraded.
   Same language as the characters: chunky shapes, a thick dark outline (#1b1636), bold colours.
   Upgraded with cel shading (a lit band and a shadow band inside every shape), real depth (a top
   and a front on everything that stands), rim highlights, glowing bulbs and screens, and supports
   for everything up high (chains to ceiling plates, brackets, posts, trusses).
   Loaded after c2-props.js and replaces its drawings. */
(function () {
  var C2 = window.C2, R = C2.render, P = R.PROPS, TAU = Math.PI * 2, OL = '#1b1636';
  // ---------------------------------------------------------------- toolkit
  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
  function sh(h, a) { var r = hex(h); function f(v) { return Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a); } return 'rgb(' + f(r[0]) + ',' + f(r[1]) + ',' + f(r[2]) + ')'; }
  function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); }
  function line(c, x0, y0, x1, y1, w, col) { c.lineCap = 'round'; c.strokeStyle = OL; c.lineWidth = w + 5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  function ol(c, lw) { c.strokeStyle = OL; c.lineWidth = lw || 3; c.lineJoin = 'round'; c.stroke(); }
  // Cel shading: fill the shape, then inside it a shadow band at the bottom right and a lit band at the top left, then the outline.
  function cel(c, path, col, o) {
    o = o || {}; path(); c.fillStyle = col; c.fill();
    c.save(); path(); c.clip();
    var b = o.box || [-500, -500, 1000, 1000];
    c.fillStyle = sh(col, -(o.dark == null ? .28 : o.dark)); c.beginPath(); c.moveTo(b[0], b[1] + b[3] * (o.split || .62)); c.lineTo(b[0] + b[2], b[1] + b[3] * ((o.split || .62) - .12)); c.lineTo(b[0] + b[2], b[1] + b[3] + 20); c.lineTo(b[0], b[1] + b[3] + 20); c.closePath(); c.fill();
    if (o.lit !== false) { c.fillStyle = sh(col, o.lit || .28); c.globalAlpha = .9; c.beginPath(); c.ellipse(b[0] + b[2] * .3, b[1] + b[3] * .2, b[2] * .32, b[3] * .14, -.2, 0, TAU); c.fill(); c.globalAlpha = 1; }
    c.restore(); path(); ol(c, o.lw);
  }
  // A cel-shaded box standing on the floor: front edge at y, footprint w×d, height h.
  function box(c, x, y, w, d, h, col, o) {
    o = o || {}; var x0 = x - w / 2, r = o.r == null ? 6 : o.r;
    if (!o.noShadow) shadow(c, x + 4, y + 2, w * .58, Math.max(6, d * .35));
    cel(c, function () { rr(c, x0, y - h - r, w, h + r, r); }, sh(col, -.25), { box: [x0, y - h, w, h], lit: false, dark: .25, split: .7 });
    cel(c, function () { rr(c, x0, y - h - d, w, d, r); }, col, { box: [x0, y - h - d, w, d], dark: .12, split: .8, lit: .32 });
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 + r + 2, y - h - d + 3); c.lineTo(x0 + w - r - 2, y - h - d + 3); c.stroke();
  }
  function shadow(c, x, y, rx, ry, a) { c.fillStyle = 'rgba(8,4,22,' + (a || .38) + ')'; ell(c, x, y, rx, ry); c.fill(); }
  function glow(c, x, y, r, col, a) { c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a == null ? .5 : a; c.fillStyle = g; ell(c, x, y, r, r); c.fill(); c.restore(); }
  function bulb(c, x, y, r, col, on) { if (on) glow(c, x, y, r * 4, col, .55); ell(c, x, y, r, r); c.fillStyle = on ? '#fffbe6' : sh(col, -.55); c.fill(); ol(c, 1.6); if (on) { c.fillStyle = col; ell(c, x, y, r * .55, r * .55); c.fill(); } }
  function txt(c, s, x, y, size, col, w) { c.font = '700 ' + size + 'px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = OL; c.lineWidth = w || 3.5; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
  var GOLD = '#ffc93c', BRASS = '#e0a83a', CHROME = '#c9d1dc', WOOD = '#8a5a2b', DWOOD = '#5a3418';
  // supports
  function plate(c, x, y, r) { ell(c, x, y, r, r * .42); c.fillStyle = GOLD; c.fill(); ol(c, 2.2); c.fillStyle = 'rgba(255,255,255,.5)'; ell(c, x - r * .3, y - 1, r * .35, r * .12); c.fill(); }
  function chain(c, x, y0, y1) { c.lineCap = 'round'; for (var y = y0, i = 0; y < y1; y += 6, i++) { if (i % 2) { ell(c, x, y + 3, 2.6, 3.6); c.strokeStyle = OL; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 1.6; c.stroke(); } else { c.strokeStyle = OL; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 6); c.stroke(); c.strokeStyle = BRASS; c.lineWidth = 1.8; c.stroke(); } } }
  function ceiling(c, x, y) { var g = c.createLinearGradient(0, y - 46, 0, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = g; c.fillRect(x - 16, y - 46, 32, 46); plate(c, x, y, 12); }
  function hang(c, x, yTop, yBottom) { ceiling(c, x, yTop); chain(c, x, yTop + 3, yBottom); }
  function post(c, x, yt, yf, w, col) { shadow(c, x + 3, yf + 2, w * 1.5, w * .5); rr(c, x - w / 2, yt, w, yf - yt, w / 2); c.fillStyle = col || '#6b7280'; c.fill(); ol(c, 2.5); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x - w / 2 + 2, yt + 3, 2, yf - yt - 6); ell(c, x, yf, w * 1.2, w * .45); c.fillStyle = sh(col || '#6b7280', -.2); c.fill(); ol(c, 2.2); }
  function truss(c, x, yt, yf, w) {
    shadow(c, x + 4, yf + 3, w, 5);
    c.lineCap = 'round'; [[x - w / 2, x - w / 2], [x + w / 2, x + w / 2]].forEach(function (s) { c.strokeStyle = OL; c.lineWidth = 6; c.beginPath(); c.moveTo(s[0], yt); c.lineTo(s[1], yf); c.stroke(); c.strokeStyle = '#aab3c0'; c.lineWidth = 2.5; c.stroke(); });
    c.strokeStyle = '#7c8593'; c.lineWidth = 1.6; c.beginPath(); for (var y = yt; y < yf - 1; y += w) { var y2 = Math.min(yf, y + w); c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y2); c.moveTo(x - w / 2, y2); c.lineTo(x + w / 2, y2); } c.stroke();
    rr(c, x - w / 2 - 6, yf - 4, w + 12, 8, 3); c.fillStyle = '#5b6270'; c.fill(); ol(c, 2);
  }
  function bracket(c, x, yw, yh) { line(c, x, yw, x, yh, 4, '#8b93a1'); line(c, x, yw + 2, x + 9, (yw + yh) / 2, 2.5, '#8b93a1'); rr(c, x - 8, yw - 4, 16, 8, 3); c.fillStyle = '#5b6270'; c.fill(); ol(c, 2); }
  // sprite cache: static parts drawn once at 2x
  var SPR = {};
  function spr(key, w, h, ax, ay, fn) { var s = SPR[key]; if (s) return s; var k = 2, cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); var g = cv.getContext('2d'); g.scale(k, k); g.translate(ax, ay); fn(g); return (SPR[key] = { cv: cv, w: w, h: h, ax: ax, ay: ay }); }
  function blit(c, s, x, y) { c.drawImage(s.cv, x - s.ax, y - s.ay, s.w, s.h); }
  R.toon = { cel: cel, box: box, rr: rr, ell: ell, ol: ol, sh: sh, txt: txt, glow: glow, bulb: bulb, shadow: shadow, hang: hang, post: post, OL: OL };

  // ================================================================ SLOTS
  var SLOTCOL = { neon7s: '#e63946', pharaoh: '#2a6fdb', fruitfrenzy: '#2bb673', sharkbite: '#1d8fbf', goldrush: '#ffb703' };
  var SYMS = [['7', '#e63946'], ['★', '#ffb703'], ['♦', '#3a86ff'], ['♣', '#2bb673'], ['BAR', '#1b1636'], ['♥', '#ff4fa3']];
  function slotBody(k, col, gold) {
    shadow(k, 4, 6, 34, 9);
    // stool
    rr(k, -3, 0, 6, 14, 2); k.fillStyle = CHROME; k.fill(); ol(k, 2); ell(k, 0, 16, 16, 7); k.fillStyle = '#7a1f3a'; k.fill(); ol(k, 2.5); k.fillStyle = 'rgba(255,255,255,.3)'; ell(k, -5, 14, 6, 2); k.fill();
    // cabinet: front body and top face
    cel(k, function () { rr(k, -30, -96, 60, 100, 12); }, col, { box: [-30, -96, 60, 100], dark: .3, split: .68 });
    rr(k, -26, -112, 52, 22, 10); k.fillStyle = sh(col, .15); k.fill(); ol(k, 3);             // light box
    // trim
    k.fillStyle = gold ? GOLD : CHROME; rr(k, -30, -60, 60, 6, 3); k.fill(); ol(k, 2);
    // reel window
    rr(k, -22, -86, 44, 34, 8); k.fillStyle = '#1b1636'; k.fill(); ol(k, 3);
    // button deck sloping toward the player
    k.beginPath(); k.moveTo(-28, -50); k.lineTo(28, -50); k.lineTo(32, -36); k.lineTo(-32, -36); k.closePath(); k.fillStyle = sh(col, -.35); k.fill(); ol(k, 2.5);
    [['#ff4d6d', -18], ['#ffd166', -6], ['#2bd576', 6], ['#4cc9f0', 18]].forEach(function (b) { rr(k, b[1] - 4.5, -46, 9, 6, 2.5); k.fillStyle = b[0]; k.fill(); ol(k, 1.8); });
    // coin tray
    rr(k, -16, -24, 32, 12, 5); k.fillStyle = '#1b1636'; k.fill(); ol(k, 2.5); k.fillStyle = GOLD; ell(k, -6, -17, 4, 2); k.fill(); ell(k, 4, -16, 4, 2); k.fill();
    // lever
    line(k, 34, -72, 40, -92, 3.5, CHROME); rr(k, 28, -76, 10, 16, 4); k.fillStyle = '#8b93a1'; k.fill(); ol(k, 2);
    ell(k, 40, -95, 6.5, 6.5); k.fillStyle = '#e63946'; k.fill(); ol(k, 2.5); k.fillStyle = 'rgba(255,255,255,.7)'; ell(k, 38, -97, 2, 1.5); k.fill();
    // side highlight
    k.fillStyle = 'rgba(255,255,255,.22)'; rr(k, -26, -90, 4, 60, 2); k.fill();
  }
  function slotLive(c, x, y, t, p, st, gold) {
    var col = gold ? '#ffb703' : (SLOTCOL[p.g] || '#e63946');
    blit(c, spr('tslot' + col + (gold ? 'g' : ''), 100, 140, 46, 118, function (k) { slotBody(k, col, gold); }), x, y);
    // light box: chasing bulbs and the game's name
    for (var i = 0; i < 5; i++) bulb(c, x - 18 + i * 9, y - 111, 2.6, '#ffd166', (Math.floor(t * 7 + x * .1) + i) % 2 === 0);
    txt(c, (((C2.GAMES || {})[p.g] || {}).short || 'SLOTS').toUpperCase(), x, y - 99, 8.5, '#fff6d8', 3);
    // reels
    var spin = st && st.spin;
    c.save(); rr(c, x - 19, y - 83, 38, 28, 6); c.clip();
    for (var r = 0; r < 3; r++) { var rx = x - 19 + r * 12.7 + 1; c.fillStyle = '#fffaf0'; c.fillRect(rx, y - 83, 11, 28);
      var off = spin ? t * 9 + r : Math.floor(t * .15 + x * .01 + r * 1.7) + .0, base = Math.floor(off), frac = spin ? off - base : 0;
      for (var s = -1; s <= 1; s++) { var sym = SYMS[((base + s + r * 2) % 6 + 6) % 6], sy = y - 69 + (s + frac) * 14; c.font = '700 ' + (sym[0].length > 1 ? 6 : 11) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = sym[1]; c.fillText(sym[0], rx + 5.5, sy); } }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 19, y - 83, 38, 6); c.fillRect(x - 19, y - 61, 38, 6);
    c.restore(); rr(c, x - 19, y - 83, 38, 28, 6); ol(c, 2);
    c.strokeStyle = '#ff4d6d'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 21, y - 69); c.lineTo(x + 21, y - 69); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(x - 17, y - 83); c.lineTo(x - 9, y - 83); c.lineTo(x - 16, y - 56); c.lineTo(x - 19, y - 56); c.fill();
    if (gold) { c.strokeStyle = 'rgba(255,209,102,' + (.45 + .4 * Math.sin(t * 4 + x)) + ')'; c.lineWidth = 3; rr(c, x - 33, y - 115, 66, 120, 13); c.stroke(); }
  }
  P.slot = function (c, x, y, t, p, st) { slotLive(c, x, y, t, p, st, false); };
  P.slotgold = function (c, x, y, t, p, st) { slotLive(c, x, y, t, p, st, true); };
  P.vpoker = function (c, x, y, t) {
    blit(c, spr('tvpoker', 100, 140, 46, 118, function (k) { slotBody(k, '#7b2cbf', false); }), x, y);
    rr(c, x - 19, y - 83, 38, 28, 4); c.fillStyle = '#0b2a6b'; c.fill(); for (var i = 0; i < 5; i++) { rr(c, x - 17 + i * 7.2, y - 79, 6.4, 11, 1.5); c.fillStyle = '#fff'; c.fill(); c.fillStyle = i % 2 ? '#e63946' : '#1b1636'; c.font = '700 6px Fredoka'; c.textAlign = 'center'; c.fillText('AKQJ1'[i], x - 13.8 + i * 7.2, y - 72); }
    txt(c, 'HELD', x, y - 62, 6, '#ffd166', 2); txt(c, 'POKER', x, y - 99, 8.5, '#fff6d8', 3);
    for (var j = 0; j < 5; j++) bulb(c, x - 18 + j * 9, y - 111, 2.6, '#c77dff', (Math.floor(t * 6) + j) % 2 === 0);
  };

  // ================================================================ ARCADE
  P.cabinet = function (c, x, y, t, p) {
    if (p.g === 'claw') return claw(c, x, y, t);
    if (p.g === 'coinpusher') return pusher(c, x, y, t);
    var g = (C2.GAMES && C2.GAMES[p.g]) || {}, col = g.color || '#ff4fd8';
    blit(c, spr('tcab' + p.g, 100, 150, 50, 128, function (k) {
      shadow(k, 4, 4, 36, 9);
      cel(k, function () { k.beginPath(); k.moveTo(-30, 4); k.lineTo(-30, -84); k.quadraticCurveTo(-30, -96, -18, -98); k.lineTo(30, -98); k.lineTo(30, 4); k.closePath(); }, '#2b2250', { box: [-30, -98, 60, 102], dark: .3 });
      k.fillStyle = col; k.beginPath(); k.moveTo(-30, -84); k.lineTo(-24, -84); k.lineTo(-24, -40); k.lineTo(-30, -36); k.closePath(); k.fill(); k.beginPath(); k.moveTo(30, -84); k.lineTo(24, -84); k.lineTo(24, -40); k.lineTo(30, -36); k.closePath(); k.fill();
      rr(k, -32, -116, 64, 22, 8); k.fillStyle = col; k.fill(); ol(k, 3); k.fillStyle = 'rgba(255,255,255,.4)'; rr(k, -27, -112, 54, 4, 2); k.fill();
      rr(k, -22, -88, 44, 38, 6); k.fillStyle = '#0b0a1a'; k.fill(); ol(k, 3);
      k.beginPath(); k.moveTo(-30, -46); k.lineTo(30, -46); k.lineTo(36, -30); k.lineTo(-36, -30); k.closePath(); k.fillStyle = '#3d3470'; k.fill(); ol(k, 2.5);
      line(k, -18, -38, -18, -48, 2.5, '#222'); ell(k, -18, -50, 5, 5); k.fillStyle = '#e63946'; k.fill(); ol(k, 2);
      ['#ffd166', '#4cc9f0', '#2bd576'].forEach(function (b, i) { ell(k, 2 + i * 9, -38, 3.6, 2.8); k.fillStyle = b; k.fill(); ol(k, 1.6); });
      rr(k, -8, -18, 16, 10, 3); k.fillStyle = '#0b0a1a'; k.fill(); ol(k, 2); k.fillStyle = GOLD; k.fillRect(-4, -14, 8, 2);
    }), x, y);
    txt(c, (g.short || g.name || p.g).toUpperCase(), x, y - 105, 9, '#fff', 3);
    // screen content glows
    glow(c, x, y - 69, 40, col, .35);
    c.save(); rr(c, x - 20, y - 86, 40, 34, 5); c.clip(); c.fillStyle = sh(col, -.7); c.fillRect(x - 20, y - 86, 40, 34);
    c.font = '20px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.globalAlpha = .7 + .3 * Math.sin(t * 3 + x); c.fillStyle = col; c.fillText(g.icon || '★', x, y - 69 + Math.sin(t * 2 + x) * 2); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.12)'; for (var s = 0; s < 34; s += 3) c.fillRect(x - 20, y - 86 + s, 40, 1);
    c.restore();
  };
  function claw(c, x, y, t) {
    blit(c, spr('tclaw', 110, 170, 55, 150, function (k) {
      shadow(k, 4, 4, 42, 10);
      cel(k, function () { rr(k, -38, -44, 76, 48, 8); }, '#ff4fa3', { box: [-38, -44, 76, 48] });
      rr(k, -36, -130, 72, 88, 4); k.fillStyle = 'rgba(160,220,255,.18)'; k.fill(); ol(k, 3);
      var toys = ['#ffd166', '#4cc9f0', '#c77dff', '#ff6b3d', '#2bd576', '#ff8fab'];
      for (var i = 0; i < 12; i++) { var tx = -28 + (i % 6) * 11, ty = -50 - Math.floor(i / 6) * 9; ell(k, tx, ty, 6.5, 6); k.fillStyle = toys[i % 6]; k.fill(); ol(k, 1.8); k.fillStyle = OL; ell(k, tx - 2, ty - 1, .9, .9); k.fill(); ell(k, tx + 2, ty - 1, .9, .9); k.fill(); }
      rr(k, -40, -150, 80, 22, 8); k.fillStyle = '#ff4fa3'; k.fill(); ol(k, 3);
      k.fillStyle = 'rgba(255,255,255,.35)'; k.beginPath(); k.moveTo(-30, -126); k.lineTo(-22, -126); k.lineTo(-12, -48); k.lineTo(-20, -48); k.fill();
      rr(k, -32, -124, 64, 4, 2); k.fillStyle = '#8b93a1'; k.fill(); ol(k, 1.5);
      line(k, -14, -34, -14, -42, 2.5, '#222'); ell(k, -14, -44, 5, 5); k.fillStyle = '#e63946'; k.fill(); ol(k, 2); ell(k, 12, -36, 5, 4); k.fillStyle = '#ffd166'; k.fill(); ol(k, 2);
    }), x, y);
    txt(c, 'CLAW', x, y - 139, 10, '#fff', 3);
    var tx = x + Math.sin(t * .7) * 22, drop = Math.max(0, Math.sin(t * .55)) * 52;
    rr(c, tx - 8, y - 124, 16, 7, 2); c.fillStyle = '#5b6270'; c.fill(); ol(c, 2);
    c.strokeStyle = '#dde3ea'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(tx, y - 117); c.lineTo(tx, y - 106 + drop); c.stroke();
    rr(c, tx - 6, y - 108 + drop, 12, 7, 2); c.fillStyle = CHROME; c.fill(); ol(c, 2);
    [-1, 0, 1].forEach(function (s) { c.beginPath(); c.moveTo(tx + s * 3, y - 101 + drop); c.quadraticCurveTo(tx + s * 11, y - 96 + drop, tx + s * 6, y - 89 + drop); c.strokeStyle = OL; c.lineWidth = 4.5; c.stroke(); c.strokeStyle = CHROME; c.lineWidth = 2; c.stroke(); });
  }
  function pusher(c, x, y, t) {
    blit(c, spr('tpush', 110, 160, 55, 140, function (k) {
      shadow(k, 4, 4, 42, 10);
      cel(k, function () { rr(k, -38, -118, 76, 122, 10); }, '#f4a300', { box: [-38, -118, 76, 122] });
      rr(k, -30, -104, 60, 66, 5); k.fillStyle = 'rgba(160,220,255,.2)'; k.fill(); ol(k, 3);
      rr(k, -40, -136, 80, 22, 8); k.fillStyle = '#ffd166'; k.fill(); ol(k, 3);
      rr(k, -10, -24, 20, 10, 3); k.fillStyle = OL; k.fill();
    }), x, y);
    txt(c, 'PUSHER', x, y - 125, 10, '#fff', 3);
    var s = Math.sin(t * 2) * 7; rr(c, x - 28, y - 100 + s, 56, 10, 2); c.fillStyle = CHROME; c.fill(); ol(c, 2);
    for (var i = 0; i < 16; i++) { ell(c, x - 24 + (i % 6) * 9.6, y - 76 + Math.floor(i / 6) * 11 + (i % 2) * 2, 5, 2.8); c.fillStyle = GOLD; c.fill(); ol(c, 1.4); }
    for (var b = 0; b < 6; b++) bulb(c, x - 30 + b * 12, y - 136, 2.4, '#ffd166', (Math.floor(t * 6) + b) % 2 === 0);
  }
  P.pachinko = function (c, x, y, t) {
    blit(c, spr('tpach', 90, 150, 45, 130, function (k) {
      shadow(k, 4, 4, 32, 8); cel(k, function () { rr(k, -30, -118, 60, 122, 12); }, '#ff4fa3', { box: [-30, -118, 60, 122] });
      rr(k, -23, -108, 46, 72, 8); k.fillStyle = '#fff6fb'; k.fill(); ol(k, 3);
      for (var i = 0; i < 24; i++) { k.fillStyle = '#8b93a1'; ell(k, -18 + (i % 6) * 7 + (Math.floor(i / 6) % 2) * 3.5, -98 + Math.floor(i / 6) * 13, 1.5, 1.5); k.fill(); }
      ['#ffd166', '#4cc9f0', '#2bd576'].forEach(function (b, i) { rr(k, -18 + i * 13, -44, 10, 6, 2); k.fillStyle = b; k.fill(); ol(k, 1.5); });
      rr(k, -16, -30, 32, 12, 5); k.fillStyle = OL; k.fill();
    }), x, y);
    var bx = x - 14 + ((t * 30) % 28), by = y - 100 + ((t * 55) % 56); ell(c, bx, by, 3.4, 3.4); c.fillStyle = CHROME; c.fill(); ol(c, 1.5);
  };
  P.kiosk = function (c, x, y, t, p) {
    var bingo = p.g === 'bingo', col = bingo ? '#ff6b3d' : '#ffb703';
    blit(c, spr('tkiosk' + p.g, 90, 120, 45, 100, function (k) {
      box(k, 0, 8, 56, 22, 14, '#3d2a63', { r: 6 });
      cel(k, function () { rr(k, -24, -78, 48, 72, 10); }, '#4a3480', { box: [-24, -78, 48, 72] });
      rr(k, -18, -70, 36, 34, 5); k.fillStyle = col; k.fill(); ol(k, 2.5);
      if (bingo) { for (var i = 0; i < 9; i++) { ell(k, -10 + (i % 3) * 10, -62 + Math.floor(i / 3) * 10, 3.6, 3.6); k.fillStyle = i % 4 ? '#fff' : '#e63946'; k.fill(); ol(k, 1.2); } }
      else { k.fillStyle = '#c0c6cf'; rr(k, -14, -66, 28, 26, 3); k.fill(); k.fillStyle = '#ffd166'; rr(k, -14, -66, 12, 26, 3); k.fill(); }
      rr(k, -14, -28, 28, 8, 3); k.fillStyle = OL; k.fill();
    }), x, y);
    var hy = y - 120; hang(c, x - 22, hy - 52, hy - 10); hang(c, x + 22, hy - 52, hy - 10);
    rr(c, x - 36, hy - 12, 72, 24, 8); c.fillStyle = col; c.fill(); ol(c, 3); txt(c, bingo ? 'BINGO' : 'SCRATCH', x, hy, 11, '#fff', 3);
  };

  // ================================================================ TABLES
  var FELT = { blackjack: '#1f8a4c', baccarat: '#17703c', roulette: '#1a7a45', craps: '#1e5aa8', sicbo: '#7a1f6e', dragontiger: '#a61e2e', war: '#3f6212', threecard: '#0f766e', reddog: '#9a5b12', andarbahar: '#5b21b6', highcard: '#4c1d95' };
  P.table = function (c, x, y, t, p, st) {
    var g = p.g || 'blackjack', felt = FELT[g] || '#1f8a4c', name = (((C2.GAMES || {})[g] || {}).name || g).toUpperCase();
    blit(c, spr('ttable' + g, 280, 200, 140, 100, function (k) {
      shadow(k, 8, 34, 116, 40);
      // chairs at the front: back, seat
      for (var i = 0; i < 5; i++) { var a = Math.PI * (.12 + i * .19), cx = Math.cos(a) * 112, cy = Math.sin(a) * 62 + 16; ell(k, cx, cy + 6, 14, 6); k.fillStyle = 'rgba(8,4,22,.4)'; k.fill(); cel(k, function () { rr(k, cx - 13, cy - 12, 26, 20, 8); }, '#b3123a', { box: [cx - 13, cy - 12, 26, 20] }); }
      // apron (height) then the rail and felt
      cel(k, function () { k.beginPath(); k.ellipse(0, 14, 100, 54, 0, 0, Math.PI); k.lineTo(-100, 0); k.ellipse(0, 0, 100, 54, 0, Math.PI, 0, true); k.closePath(); }, DWOOD, { box: [-100, 0, 200, 70], lit: false, dark: .25 });
      k.strokeStyle = GOLD; k.lineWidth = 2.5; k.beginPath(); k.ellipse(0, 10, 99, 54, 0, .06 * Math.PI, .94 * Math.PI); k.stroke();
      cel(k, function () { ell(k, 0, 0, 100, 54); }, WOOD, { box: [-100, -54, 200, 108], dark: .2, split: .7 });
      cel(k, function () { ell(k, 0, -3, 86, 42); }, felt, { box: [-86, -45, 172, 84], dark: .16, lit: .14, split: .75 });
      k.strokeStyle = 'rgba(255,240,200,.55)'; k.lineWidth = 2; k.beginPath(); k.ellipse(0, -3, 66, 28, 0, .12 * Math.PI, .88 * Math.PI); k.stroke();
      for (var j = 0; j < 5; j++) { var a2 = Math.PI * (.2 + j * .15); k.strokeStyle = 'rgba(255,240,200,.6)'; k.lineWidth = 1.6; ell(k, Math.cos(a2) * 60, Math.sin(a2) * 24, 8, 5); k.stroke(); }
      if (g === 'roulette') { ell(k, -58, -12, 16, 16); k.fillStyle = DWOOD; k.fill(); ol(k, 2.5); for (var s = 0; s < 18; s++) { k.fillStyle = s % 2 ? '#e63946' : '#1b1636'; k.beginPath(); k.moveTo(-58, -12); k.arc(-58, -12, 12, s / 18 * TAU, (s + 1) / 18 * TAU); k.fill(); } ell(k, -58, -12, 5, 5); k.fillStyle = GOLD; k.fill(); ol(k, 1.5); }
      // dealer chip tray and shoe
      rr(k, -40, -46, 80, 16, 4); k.fillStyle = '#2a1608'; k.fill(); ol(k, 2.5);
      ['#e63946', '#3a86ff', '#2bd576', '#1b1636', '#c77dff', '#ffd166', '#f8f9fa'].forEach(function (cc, i) { rr(k, -36 + i * 10.4, -44, 9, 12, 2); k.fillStyle = cc; k.fill(); k.strokeStyle = 'rgba(0,0,0,.5)'; k.lineWidth = 1; k.stroke(); });
      rr(k, 48, -40, 22, 15, 4); k.fillStyle = '#2a1608'; k.fill(); ol(k, 2.5); rr(k, 51, -38, 13, 10, 1.5); k.fillStyle = '#e63946'; k.fill(); ol(k, 1.5);
      // chip stacks on the felt
      [[-30, 8, '#e63946'], [20, 14, '#3a86ff'], [44, 2, '#2bd576']].forEach(function (s) { for (var h = 0; h < 4; h++) { ell(k, s[0], s[1] - h * 2.6, 6, 3); k.fillStyle = s[2]; k.fill(); k.strokeStyle = OL; k.lineWidth = 1.2; k.stroke(); } });
      txt(k, name, 0, -12, 10, '#fff4d6', 3);
    }), x, y);
    if (st && st.hot) { c.strokeStyle = 'rgba(255,209,102,' + (0.4 + 0.4 * Math.sin(t * 5)) + ')'; c.lineWidth = 4; ell(c, x, y, 106, 60); c.stroke(); }
  };
  P.pokertable = function (c, x, y, t) {
    blit(c, spr('tpoker', 340, 220, 170, 110, function (k) {
      shadow(k, 8, 30, 150, 46);
      for (var s = 0; s < 8; s++) { var a = s / 8 * TAU + Math.PI / 8, sx = Math.cos(a) * 144, sy = Math.sin(a) * 72; if (sy > 0) continue; cel(k, function () { rr(k, sx - 14, sy - 14, 28, 22, 8); }, '#b3123a', { box: [sx - 14, sy - 14, 28, 22] }); }
      cel(k, function () { rr(k, -128, -40, 256, 112, 56); }, DWOOD, { box: [-128, -40, 256, 112], lit: false });
      cel(k, function () { rr(k, -128, -56, 256, 112, 56); }, WOOD, { box: [-128, -56, 256, 112], dark: .2, split: .7 });
      cel(k, function () { rr(k, -110, -42, 220, 84, 42); }, '#17703c', { box: [-110, -42, 220, 84], dark: .15, lit: .12, split: .75 });
      k.strokeStyle = 'rgba(255,240,200,.5)'; k.lineWidth = 2; rr(k, -92, -28, 184, 56, 28); k.stroke();
      for (var i = 0; i < 5; i++) { rr(k, -44 + i * 18, -12, 15, 21, 3); k.fillStyle = '#fff'; k.fill(); ol(k, 2); txt(k, ['A', 'K', '10', '7', 'Q'][i], -36.5 + i * 18, -2, 8, i % 2 ? '#e63946' : '#1b1636', 0.1); }
      for (var j = 0; j < 6; j++) { var a2 = j / 6 * TAU + .4, cx = Math.cos(a2) * 82, cy = Math.sin(a2) * 28; for (var h = 0; h < 3; h++) { ell(k, cx, cy - h * 2.6, 6, 3); k.fillStyle = ['#e63946', '#3a86ff', '#1b1636'][(j + h) % 3]; k.fill(); k.strokeStyle = OL; k.lineWidth = 1.2; k.stroke(); } }
      ell(k, 64, 20, 7, 4.5); k.fillStyle = '#fff'; k.fill(); ol(k, 1.8); txt(k, 'D', 64, 20, 7, '#1b1636', 0.1);
      for (var s2 = 0; s2 < 8; s2++) { var b = s2 / 8 * TAU + Math.PI / 8, bx = Math.cos(b) * 144, by = Math.sin(b) * 72; if (by <= 0) continue; ell(k, bx, by + 10, 15, 6); k.fillStyle = 'rgba(8,4,22,.4)'; k.fill(); cel(k, function () { rr(k, bx - 14, by - 8, 28, 22, 8); }, '#b3123a', { box: [bx - 14, by - 8, 28, 22] }); }
    }), x, y);
  };
  P.bar = function (c, x, y, t) {
    blit(c, spr('tbar', 420, 260, 210, 130, function (k) {
      shadow(k, 8, 60, 180, 50);
      cel(k, function () { rr(k, -156, -40, 312, 136, 64); }, DWOOD, { box: [-156, -40, 312, 136], lit: false });
      for (var i = 0; i < 9; i++) { k.fillStyle = 'rgba(255,200,120,.16)'; rr(k, -96 + i * 22, 82, 12, 10, 3); k.fill(); }
      k.strokeStyle = GOLD; k.lineWidth = 3; k.beginPath(); k.moveTo(-110, 92); k.lineTo(110, 92); k.stroke();
      cel(k, function () { rr(k, -156, -64, 312, 136, 64); }, '#9a6432', { box: [-156, -64, 312, 136], dark: .18, split: .72 });
      rr(k, -110, -32, 220, 70, 34); k.fillStyle = '#2a1608'; k.fill(); ol(k, 3);
      // bottles
      var bc = ['#2bd576', '#ffd166', '#e63946', '#4cc9f0', '#c77dff', '#ff8fab'];
      for (var b = 0; b < 16; b++) { var bx = -88 + b * 11.6, bh = 16 + (b * 5) % 8; rr(k, bx - 4, -6 - bh, 8, bh, 3); k.fillStyle = bc[b % 6]; k.fill(); ol(k, 1.6); rr(k, bx - 1.6, -12 - bh, 3.2, 7, 1); k.fill(); k.stroke(); k.fillStyle = 'rgba(255,255,255,.5)'; k.fillRect(bx - 2.5, -3 - bh, 1.4, bh - 6); }
      // taps
      for (var tp = 0; tp < 4; tp++) { line(k, -30 + tp * 20, 20, -30 + tp * 20, 8, 3, CHROME); ell(k, -30 + tp * 20, 6, 4, 3); k.fillStyle = ['#ffd166', '#e63946', '#2bd576', '#4cc9f0'][tp]; k.fill(); ol(k, 1.5); }
      // stools all round
      for (var s = 0; s < 14; s++) { var a = s / 14 * TAU, sx = Math.cos(a) * 178, sy = Math.sin(a) * 92 + 6; if (sy < 0) { cel(k, function () { ell(k, sx, sy, 12, 8); }, '#b3123a', { box: [sx - 12, sy - 8, 24, 16] }); } }
      for (var s2 = 0; s2 < 14; s2++) { var a2 = s2 / 14 * TAU, sx2 = Math.cos(a2) * 178, sy2 = Math.sin(a2) * 92 + 6; if (sy2 >= 0) { line(k, sx2, sy2, sx2, sy2 + 16, 2.5, CHROME); ell(k, sx2, sy2 + 18, 7, 3); k.fillStyle = 'rgba(8,4,22,.4)'; k.fill(); cel(k, function () { ell(k, sx2, sy2, 12, 8); }, '#b3123a', { box: [sx2 - 12, sy2 - 8, 24, 16] }); } }
    }), x, y);
    txt(c, 'THE CENTRE BAR', x, y - 82, 13, '#ffd166', 3.5);
    // glass rack on four rods, two pendant lamps
    var ry = y - 140; [-80, 80].forEach(function (dx) { hang(c, x + dx, ry - 74, ry - 8); });
    rr(c, x - 94, ry - 10, 188, 18, 6); c.fillStyle = WOOD; c.fill(); ol(c, 3);
    for (var gl = 0; gl < 15; gl++) { var gx = x - 82 + gl * 11.7; c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.moveTo(gx, ry + 8); c.lineTo(gx, ry + 12); c.stroke(); c.beginPath(); c.moveTo(gx - 4.5, ry + 12); c.lineTo(gx + 4.5, ry + 12); c.lineTo(gx + 2, ry + 22); c.lineTo(gx - 2, ry + 22); c.closePath(); c.fillStyle = 'rgba(200,235,255,.75)'; c.fill(); c.stroke(); }
    [-150, 150].forEach(function (dx) { pendant(c, x + dx, y - 210, 92, '#ffc76a', t); });
  };
  function pendant(c, x, top, len, col, t) {
    ceiling(c, x, top); c.strokeStyle = OL; c.lineWidth = 2; c.beginPath(); c.moveTo(x, top + 3); c.lineTo(x, top + len); c.stroke();
    var gy = top + len + 12; glow(c, x, gy + 6, 60, col, .5);
    c.beginPath(); c.moveTo(x - 6, gy - 12); c.lineTo(x + 6, gy - 12); c.lineTo(x + 16, gy + 2); c.lineTo(x - 16, gy + 2); c.closePath(); c.fillStyle = BRASS; c.fill(); ol(c, 2.5);
    ell(c, x, gy + 4, 7, 4); c.fillStyle = '#fffbe6'; c.fill(); ol(c, 1.8);
  }
  P.vipbar = function (c, x, y, t) {
    // back shelves on wall brackets
    for (var s = 0; s < 2; s++) { var sy = y - 96 - s * 30; [-120, -40, 40, 120].forEach(function (dx) { bracket(c, x + dx, sy + 14, sy + 4); }); rr(c, x - 142, sy, 284, 7, 3); c.fillStyle = '#e8dcff'; c.fill(); ol(c, 2.5);
      for (var b = 0; b < 17; b++) { var bx = x - 128 + b * 16, bh = 16 + (b * 7 + s * 3) % 9; rr(c, bx - 4, sy - bh, 8, bh, 3); c.fillStyle = ['#ffd166', '#c77dff', '#4cc9f0', '#ff6b6b', '#2bd576'][(b + s) % 5]; c.fill(); ol(c, 1.6); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(bx - 2.5, sy - bh + 3, 1.4, bh - 6); } }
    blit(c, spr('tvipbar', 340, 140, 170, 70, function (k) {
      shadow(k, 6, 40, 160, 20);
      cel(k, function () { rr(k, -150, -20, 300, 56, 10); }, '#3a1d63', { box: [-150, -20, 300, 56], lit: false });
      for (var i = 0; i < 9; i++) { k.strokeStyle = 'rgba(201,162,255,.35)'; k.lineWidth = 2; k.beginPath(); k.moveTo(-130 + i * 32, -6); k.lineTo(-130 + i * 32, 30); k.stroke(); }
      cel(k, function () { rr(k, -154, -44, 308, 30, 10); }, '#efe6ff', { box: [-154, -44, 308, 30], dark: .12 });
      for (var j = 0; j < 7; j++) { var sx = -120 + j * 40; line(k, sx, 44, sx, 60, 2.5, CHROME); ell(k, sx, 62, 8, 3); k.fillStyle = 'rgba(8,4,22,.4)'; k.fill(); cel(k, function () { ell(k, sx, 42, 13, 8); }, '#7b2cbf', { box: [sx - 13, 34, 26, 16] }); }
    }), x, y);
    txt(c, 'VIP BAR', x, y - 16, 12, '#c9a2ff', 3);
    for (var p2 = 0; p2 < 4; p2++) pendant(c, x - 105 + p2 * 70, y - 210, 96 + (p2 % 2) * 12, '#d7b8ff', t);
  };

  // ================================================================ HANGING LIGHTS
  P.chandelier = function (c, x, y, t) {
    var cy = y - 136; hang(c, x, cy - 96, cy - 36);
    glow(c, x, cy - 6, 110, '#ffd9a0', .45);
    function ring(rx, ry, yy, front) { c.beginPath(); c.ellipse(x, yy, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); c.strokeStyle = OL; c.lineWidth = 7; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 3.5; c.stroke(); }
    function arms(n, rx, ry, yy, front) {
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU + .3, px = x + Math.cos(a) * rx, py = yy + Math.sin(a) * ry; if ((Math.sin(a) > 0) !== front) continue;
        c.beginPath(); c.moveTo(x, yy + 10); c.quadraticCurveTo(px, yy + 20, px, py); c.strokeStyle = OL; c.lineWidth = 5.5; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 2.4; c.stroke();
        rr(c, px - 5, py - 4, 10, 6, 2.5); c.fillStyle = GOLD; c.fill(); ol(c, 2);
        rr(c, px - 2.5, py - 13, 5, 10, 1.5); c.fillStyle = '#fff6e0'; c.fill(); ol(c, 1.6);
        var f = .8 + .2 * Math.sin(t * 9 + i * 1.7); glow(c, px, py - 17, 16, '#ffd27a', .7 * f); c.beginPath(); c.moveTo(px, py - 23 - f * 2); c.quadraticCurveTo(px + 4, py - 17, px, py - 14); c.quadraticCurveTo(px - 4, py - 17, px, py - 23 - f * 2); c.fillStyle = '#ffe9a8'; c.fill(); c.strokeStyle = OL; c.lineWidth = 1.4; c.stroke();
        crystal(px, py + 9 + Math.sin(t * 2 + i) * .8, 3);
      }
    }
    function crystal(cx, cy2, s) { c.beginPath(); c.moveTo(cx, cy2 - s); c.lineTo(cx + s, cy2 + s * .5); c.lineTo(cx, cy2 + s * 2.3); c.lineTo(cx - s, cy2 + s * .5); c.closePath(); c.fillStyle = '#dff3ff'; c.fill(); c.strokeStyle = OL; c.lineWidth = 1.3; c.stroke(); if (Math.sin(t * 5 + cx * 3) > .9) { c.fillStyle = '#fff'; c.fillRect(cx - s * 1.7, cy2 - .5, s * 3.4, 1); c.fillRect(cx - .5, cy2 - s * 1.7, 1, s * 3.4); } }
    ring(50, 16, cy, false); arms(10, 50, 16, cy, false);
    ring(30, 10, cy - 22, false); arms(6, 30, 10, cy - 22, false);
    rr(c, x - 4, cy - 38, 8, 60, 4); c.fillStyle = GOLD; c.fill(); ol(c, 2.5);
    [cy - 30, cy - 8, cy + 14].forEach(function (k, i) { ell(c, x, k, i === 1 ? 10 : 7, i === 1 ? 7 : 5); c.fillStyle = GOLD; c.fill(); ol(c, 2.2); c.fillStyle = 'rgba(255,255,255,.6)'; ell(c, x - 3, k - 2, 2.5, 1.2); c.fill(); });
    ring(30, 10, cy - 22, true); arms(6, 30, 10, cy - 22, true);
    ring(50, 16, cy, true); arms(10, 50, 16, cy, true);
    for (var i = 0; i < 12; i++) { var a = i / 12 * Math.PI; crystal(x + Math.cos(a) * 46, cy + Math.sin(a) * 15 + 12, 2.4); }
    crystal(x, cy + 24, 5);
  };
  P.lamp_shade = function (c, x, y, t) {
    var by = y - 122; hang(c, x - 72, by - 84, by - 4); hang(c, x + 72, by - 84, by - 4);
    [-72, 0, 72].forEach(function (dx) { glow(c, x + dx, by + 46, 70, '#ffe2a8', .45); });
    rr(c, x - 106, by - 5, 212, 10, 5); c.fillStyle = BRASS; c.fill(); ol(c, 3);
    [-72, 0, 72].forEach(function (dx) {
      var sx = x + dx, sy = by + 8; rr(c, sx - 3, sy - 4, 6, 8, 2); c.fillStyle = BRASS; c.fill(); ol(c, 2);
      cel(c, function () { c.beginPath(); c.moveTo(sx - 13, sy + 2); c.lineTo(sx + 13, sy + 2); c.lineTo(sx + 32, sy + 24); c.lineTo(sx - 32, sy + 24); c.closePath(); }, '#1f9a55', { box: [sx - 32, sy + 2, 64, 22], dark: .3, split: .55 });
      rr(c, sx - 34, sy + 22, 68, 5, 2.5); c.fillStyle = GOLD; c.fill(); ol(c, 2);
      ell(c, sx, sy + 26, 12, 3.5); c.fillStyle = '#fffbe6'; c.fill();
    });
  };
  P.lamp = function (c, x, y, t) {
    shadow(c, x + 3, y + 3, 16, 5);
    rr(c, x - 10, y - 14, 20, 16, 5); c.fillStyle = '#3d4250'; c.fill(); ol(c, 2.5);
    rr(c, x - 4, y - 112, 8, 100, 4); c.fillStyle = '#4b5060'; c.fill(); ol(c, 2.5); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x - 2, y - 108, 2, 92);
    c.beginPath(); c.moveTo(x, y - 110); c.quadraticCurveTo(x + 4, y - 128, x + 26, y - 124); c.strokeStyle = OL; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#4b5060'; c.lineWidth = 3; c.stroke();
    chain(c, x + 26, y - 124, y - 112);
    var lx = x + 26, ly = y - 100; glow(c, lx, ly, 70, '#ffd890', .55);
    c.beginPath(); c.moveTo(lx - 10, ly - 10); c.lineTo(lx + 10, ly - 10); c.lineTo(lx, ly - 18); c.closePath(); c.fillStyle = '#2b2e38'; c.fill(); ol(c, 2);
    rr(c, lx - 8, ly - 10, 16, 18, 3); c.fillStyle = '#ffe9a8'; c.fill(); ol(c, 2.5); c.strokeStyle = OL; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx, ly - 10); c.lineTo(lx, ly + 8); c.stroke();
    rr(c, lx - 10, ly + 7, 20, 4, 2); c.fillStyle = '#2b2e38'; c.fill(); ol(c, 1.6);
  };

  // ================================================================ LOBBY AND FURNITURE
  P.cashier = function (c, x, y, t) {
    blit(c, spr('tcashier', 240, 150, 120, 110, function (k) {
      shadow(k, 6, 26, 110, 14);
      cel(k, function () { rr(k, -104, -40, 208, 66, 8); }, '#7a4a22', { box: [-104, -40, 208, 66] });
      for (var i = 0; i < 4; i++) { rr(k, -88 + i * 46, -28, 38, 46, 6); k.fillStyle = sh('#7a4a22', -.25); k.fill(); ol(k, 2); k.fillStyle = 'rgba(255,209,102,.3)'; rr(k, -84 + i * 46, -24, 30, 6, 3); k.fill(); }
      cel(k, function () { rr(k, -110, -50, 220, 14, 6); }, '#f2e6cf', { box: [-110, -50, 220, 14], dark: .12 });
      for (var j = 0; j < 21; j++) { var bx = -98 + j * 9.8; rr(k, bx - 2, -100, 4, 52, 2); k.fillStyle = GOLD; k.fill(); k.strokeStyle = OL; k.lineWidth = 1.4; k.stroke(); }
      rr(k, -108, -106, 216, 9, 4); k.fillStyle = GOLD; k.fill(); ol(k, 2.5); rr(k, -108, -74, 216, 5, 2.5); k.fillStyle = GOLD; k.fill(); ol(k, 2);
      for (var w = 0; w < 4; w++) { rr(k, -78 + w * 52, -68, 26, 18, 9); k.fillStyle = '#1b1636'; k.fill(); ol(k, 2); }
      k.fillStyle = '#2bd576'; rr(k, -72, -46, 14, 5, 2); k.fill(); ol(k, 1.2); ell(k, 60, -44, 6, 2.5); k.fillStyle = GOLD; k.fill(); ol(k, 1.2);
    }), x, y);
    var py = y - 128; hang(c, x - 54, py - 40, py - 12); hang(c, x + 54, py - 40, py - 12);
    rr(c, x - 76, py - 16, 152, 32, 10); c.fillStyle = GOLD; c.fill(); ol(c, 3); rr(c, x - 68, py - 10, 136, 20, 6); c.fillStyle = '#1b1636'; c.fill(); txt(c, 'CASHIER', x, py + 1, 15, '#ffd166', 0.1);
  };
  P.atm = function (c, x, y, t) {
    blit(c, spr('tatm', 70, 100, 35, 84, function (k) { box(k, 0, 6, 46, 18, 62, '#3a86ff', { r: 8 }); rr(k, -15, -60, 30, 20, 4); k.fillStyle = '#0b2a6b'; k.fill(); ol(k, 2.5); for (var i = 0; i < 9; i++) { rr(k, -12 + (i % 3) * 8.5, -34 + Math.floor(i / 3) * 7, 6.5, 5, 1.5); k.fillStyle = '#e8eef7'; k.fill(); ol(k, 1); } rr(k, -12, -11, 24, 4, 2); k.fillStyle = OL; k.fill(); }), x, y);
    txt(c, 'ATM', x, y - 80, 11, '#fff', 3); c.fillStyle = '#4cc9f0'; c.fillRect(x - 13, y - 58 + ((t * 18) % 16), 26, 2);
  };
  P.infodesk = function (c, x, y) {
    blit(c, spr('tinfo', 200, 130, 100, 80, function (k) {
      shadow(k, 6, 28, 84, 16);
      cel(k, function () { k.beginPath(); k.ellipse(0, 14, 78, 34, 0, 0, Math.PI); k.lineTo(-78, -4); k.ellipse(0, -4, 78, 34, 0, Math.PI, 0, true); k.closePath(); }, '#7a4a22', { box: [-78, -4, 156, 52], lit: false });
      cel(k, function () { ell(k, 0, -4, 78, 34); }, '#f2e6cf', { box: [-78, -38, 156, 68], dark: .12 });
      ell(k, 0, -4, 56, 20); k.fillStyle = '#d8c7a6'; k.fill(); ol(k, 2);
      rr(k, -16, -26, 32, 18, 3); k.fillStyle = '#2b3242'; k.fill(); ol(k, 2); k.fillStyle = '#4cc9f0'; k.fillRect(-13, -23, 26, 12);
    }), x, y);
    post(c, x + 66, y - 90, y + 2, 6, '#c9d1dc'); ell(c, x + 66, y - 100, 15, 15); c.fillStyle = '#3a86ff'; c.fill(); ol(c, 3); txt(c, 'i', x + 66, y - 100, 17, '#fff', 0.1);
  };
  P.couch = function (c, x, y) {
    blit(c, spr('tcouch', 160, 110, 80, 80, function (k) {
      shadow(k, 6, 12, 70, 12);
      [-54, 54].forEach(function (lx) { rr(k, lx - 3, 6, 6, 10, 2); k.fillStyle = GOLD; k.fill(); ol(k, 1.6); });
      cel(k, function () { rr(k, -60, -62, 120, 44, 14); }, '#a1173f', { box: [-60, -62, 120, 44] });
      for (var i = 0; i < 5; i++) for (var j = 0; j < 2; j++) { k.fillStyle = OL; ell(k, -40 + i * 20, -50 + j * 12, 1.8, 1.8); k.fill(); }
      cel(k, function () { rr(k, -60, -26, 120, 34, 10); }, '#c2204f', { box: [-60, -26, 120, 34], dark: .3 });
      k.strokeStyle = OL; k.lineWidth = 2; k.beginPath(); k.moveTo(0, -24); k.lineTo(0, -6); k.stroke();
      cel(k, function () { rr(k, -70, -44, 20, 54, 10); }, '#8c1236', { box: [-70, -44, 20, 54] }); cel(k, function () { rr(k, 50, -44, 20, 54, 10); }, '#8c1236', { box: [50, -44, 20, 54] });
    }), x, y);
  };
  P.seat = function (c, x, y) { blit(c, spr('tseat', 50, 60, 25, 44, function (k) { shadow(k, 3, 6, 16, 5); cel(k, function () { rr(k, -14, -34, 28, 22, 8); }, '#a1173f', { box: [-14, -34, 28, 22] }); cel(k, function () { rr(k, -15, -14, 30, 18, 7); }, '#c2204f', { box: [-15, -14, 30, 18], dark: .3 }); }), x, y); };
  P.bench = function (c, x, y) { blit(c, spr('tbench', 110, 50, 55, 34, function (k) { box(k, 0, 6, 88, 18, 12, '#b07a45', { r: 5 }); }), x, y); };
  P.kenoseat = function (c, x, y) { blit(c, spr('tkseat', 80, 60, 40, 44, function (k) { box(k, 0, 6, 60, 20, 16, '#2a4bb0', { r: 7 }); rr(k, -14, -36, 28, 12, 3); k.fillStyle = '#fffaf0'; k.fill(); ol(k, 2); for (var i = 0; i < 6; i++) { k.fillStyle = '#e63946'; ell(k, -9 + i * 3.6, -30, 1.2, 1.2); k.fill(); } }), x, y); };
  P.pillar = function (c, x, y) {
    blit(c, spr('tpillar', 80, 170, 40, 150, function (k) {
      shadow(k, 8, 8, 30, 9);
      rr(k, -26, -6, 52, 14, 4); k.fillStyle = GOLD; k.fill(); ol(k, 3);
      cel(k, function () { rr(k, -18, -130, 36, 126, 4); }, '#f2e6cf', { box: [-18, -130, 36, 126], dark: .2, split: .9 });
      for (var i = 0; i < 4; i++) { k.strokeStyle = 'rgba(27,22,54,.25)'; k.lineWidth = 1.5; k.beginPath(); k.moveTo(-9 + i * 6, -124); k.lineTo(-9 + i * 6, -10); k.stroke(); }
      rr(k, -20, -70, 40, 6, 3); k.fillStyle = GOLD; k.fill(); ol(k, 2);
      rr(k, -27, -142, 54, 14, 5); k.fillStyle = GOLD; k.fill(); ol(k, 3); rr(k, -22, -148, 44, 8, 3); k.fillStyle = GOLD; k.fill(); ol(k, 2.5);
    }), x, y);
  };
  P.plant = function (c, x, y, t) {
    shadow(c, x + 3, y + 4, 20, 6);
    cel(c, function () { c.beginPath(); c.moveTo(x - 16, y - 22); c.lineTo(x + 16, y - 22); c.lineTo(x + 12, y + 4); c.lineTo(x - 12, y + 4); c.closePath(); }, '#c46a2c', { box: [x - 16, y - 22, 32, 26] });
    rr(c, x - 18, y - 26, 36, 8, 3); c.fillStyle = '#d97a34'; c.fill(); ol(c, 2.5);
    for (var i = 0; i < 9; i++) { var a = -Math.PI / 2 + (i - 4) * .34 + Math.sin(t * 1.2 + i) * .04, len = 30 + (i % 3) * 8; var lx = x + Math.cos(a) * len, ly = y - 26 + Math.sin(a) * len; c.beginPath(); c.moveTo(x, y - 24); c.quadraticCurveTo(x + Math.cos(a) * len * .5 - 8, y - 26 + Math.sin(a) * len * .6, lx, ly); c.quadraticCurveTo(x + Math.cos(a) * len * .5 + 8, y - 26 + Math.sin(a) * len * .4, x, y - 24); c.fillStyle = i % 2 ? '#2bb673' : '#3fd18a'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); }
  };
  P.palm = function (c, x, y, t) {
    shadow(c, x + 18, y + 6, 40, 10);
    c.beginPath(); c.moveTo(x - 6, y + 4); c.quadraticCurveTo(x + 6, y - 44, x - 2, y - 88); c.lineTo(x + 7, y - 88); c.quadraticCurveTo(x + 14, y - 44, x + 6, y + 4); c.closePath(); c.fillStyle = '#9a6432'; c.fill(); ol(c, 3);
    for (var r = 0; r < 7; r++) { c.strokeStyle = 'rgba(27,22,54,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 3 + r * .3, y - 10 - r * 11); c.lineTo(x + 8 - r * .3, y - 13 - r * 11); c.stroke(); }
    for (var i = 0; i < 7; i++) { var a = i / 7 * TAU + Math.sin(t * .8 + x) * .05; c.beginPath(); c.moveTo(x + 2, y - 90); c.quadraticCurveTo(x + Math.cos(a) * 34, y - 112 + Math.sin(a) * 18, x + Math.cos(a) * 54, y - 82 + Math.sin(a) * 28); c.quadraticCurveTo(x + Math.cos(a) * 30, y - 92 + Math.sin(a) * 12, x + 2, y - 86); c.fillStyle = i % 2 ? '#2bb673' : '#3fd18a'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke(); }
    ell(c, x + 2, y - 88, 7, 6); c.fillStyle = '#7a4a22'; c.fill(); ol(c, 2);
  };
  P.statue = function (c, x, y, t) {
    blit(c, spr('tstatue', 90, 150, 45, 128, function (k) {
      box(k, 0, 8, 48, 22, 30, '#4b2f7a', { r: 4 });
      rr(k, -26, -48, 52, 8, 3); k.fillStyle = GOLD; k.fill(); ol(k, 2.5);
      cel(k, function () { k.beginPath(); k.moveTo(-10, -48); k.quadraticCurveTo(-16, -80, -6, -96); k.lineTo(6, -96); k.quadraticCurveTo(16, -80, 10, -48); k.closePath(); }, GOLD, { box: [-16, -96, 32, 48] });
      cel(k, function () { ell(k, 0, -104, 10, 10); }, GOLD, { box: [-10, -114, 20, 20] });
      line(k, 6, -88, 20, -112, 4, GOLD); ell(k, 22, -116, 7, 7); k.fillStyle = '#ffe9a8'; k.fill(); ol(k, 2);
    }), x, y);
    glow(c, x + 22, y - 116, 20, '#ffe9a8', .5);
  };
  P.fountain = function (c, x, y, t) {
    blit(c, spr('tfount', 180, 140, 90, 90, function (k) {
      shadow(k, 6, 34, 82, 18);
      cel(k, function () { k.beginPath(); k.ellipse(0, 26, 72, 30, 0, 0, Math.PI); k.lineTo(-72, 8); k.ellipse(0, 8, 72, 30, 0, Math.PI, 0, true); k.closePath(); }, '#cfc6b4', { box: [-72, 8, 144, 50], lit: false });
      ell(k, 0, 8, 72, 30); k.fillStyle = '#e6dfd0'; k.fill(); ol(k, 3);
      ell(k, 0, 8, 60, 23); k.fillStyle = '#2f86c9'; k.fill(); ol(k, 2.5);
      rr(k, -8, -50, 16, 58, 6); k.fillStyle = '#e6dfd0'; k.fill(); ol(k, 2.5);
      ell(k, 0, -50, 22, 8); k.fillStyle = '#e6dfd0'; k.fill(); ol(k, 2.5); ell(k, 0, -51, 16, 5); k.fillStyle = '#4aa7e6'; k.fill();
    }), x, y);
    for (var i = 0; i < 3; i++) { c.strokeStyle = 'rgba(255,255,255,' + (.5 - i * .14) + ')'; c.lineWidth = 2; ell(c, x, y + 8, 14 + ((t * 18 + i * 14) % 44), 6 + ((t * 8 + i * 6) % 18)); c.stroke(); }
    for (var k2 = 0; k2 < 8; k2++) { var a = k2 / 8 * TAU, ph = (t * 1.4 + k2 * .13) % 1; var px = x + Math.cos(a) * 20 * ph, py = y - 52 - Math.sin(ph * Math.PI) * 26 + ph * 50 + Math.sin(a) * 8 * ph; ell(c, px, py, 2.4, 3); c.fillStyle = '#bfe6ff'; c.fill(); }
  };
  P.board = function (c, x, y) {
    post(c, x - 96, y - 52, y, 8, '#c9d1dc'); post(c, x + 96, y - 52, y, 8, '#c9d1dc');
    rr(c, x - 120, y - 126, 240, 84, 12); c.fillStyle = GOLD; c.fill(); ol(c, 3); rr(c, x - 112, y - 118, 224, 68, 8); c.fillStyle = '#1b1636'; c.fill();
    txt(c, 'TOP WINNERS TODAY', x, y - 104, 12, '#ffd166', 0.1);
    var rows = (C2.world && C2.world.topToday) || []; for (var i = 0; i < 3; i++) { var r = rows[i]; c.font = '600 11px Fredoka,system-ui'; c.textAlign = 'left'; c.fillStyle = ['#ffd166', '#dfe6ee', '#e0a070'][i]; c.fillText((i + 1) + '. ' + (r ? r.nick : 'Nobody yet'), x - 100, y - 86 + i * 13); }
  };
  P.valet = function (c, x, y) { blit(c, spr('tvalet', 80, 90, 40, 70, function (k) { box(k, 0, 10, 50, 22, 32, '#a61e2e', { r: 6 }); rr(k, -26, -26, 52, 4, 2); k.fillStyle = GOLD; k.fill(); ol(k, 1.5); txt(k, 'VALET', 0, -12, 10, '#ffe7a3', 3); }), x, y); };
  P.desk = function (c, x, y) {
    blit(c, spr('tdesk', 160, 110, 80, 80, function (k) {
      box(k, 0, 16, 124, 42, 26, '#7a4a22', { r: 6 });
      rr(k, -44, -46, 54, 28, 3); k.fillStyle = '#1f7a46'; k.fill(); ol(k, 2);
      rr(k, 14, -76, 38, 26, 4); k.fillStyle = '#2b3242'; k.fill(); ol(k, 2.5); k.fillStyle = '#4cc9f0'; k.fillRect(17, -73, 32, 18); rr(k, 30, -52, 6, 8, 1); k.fillStyle = '#2b3242'; k.fill(); ol(k, 1.5);
      ell(k, -54, -40, 5, 5); k.fillStyle = GOLD; k.fill(); ol(k, 1.8);
    }), x, y);
  };
  P.monitors = function (c, x, y, t) {
    blit(c, spr('tmondesk', 110, 50, 55, 34, function (k) { box(k, 0, 8, 92, 24, 18, '#4b5060', { r: 5 }); }), x, y);
    rr(c, x - 48, y - 90, 96, 6, 3); c.fillStyle = '#8b93a1'; c.fill(); ol(c, 2.5); bracket(c, x - 38, y - 98, y - 86); bracket(c, x + 38, y - 98, y - 86);
    for (var i = 0; i < 4; i++) { var mx = x - 44 + (i % 2) * 45, my = y - 84 + Math.floor(i / 2) * 28; rr(c, mx, my, 43, 26, 4); c.fillStyle = '#121418'; c.fill(); ol(c, 2.5); c.fillStyle = 'hsl(' + (200 + i * 30) + ',35%,' + (24 + 6 * Math.sin(t + i)) + '%)'; c.fillRect(mx + 3, my + 3, 37, 20); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(mx + 3, my + 3 + ((t * 25 + i * 7) % 20), 37, 1); c.fillStyle = '#ff4d6d'; ell(c, mx + 36, my + 6, 1.6, 1.6); c.fill(); }
  };
  P.safe = function (c, x, y) { blit(c, spr('tsafe', 70, 80, 35, 64, function (k) { box(k, 0, 8, 46, 20, 40, '#5b6270', { r: 5 }); ell(k, 0, -16, 9, 9); k.strokeStyle = '#dfe6ee'; k.lineWidth = 3; k.stroke(); ol(k, 1.4); rr(k, 12, -22, 5, 14, 2); k.fillStyle = '#2b2e38'; k.fill(); }), x, y); };
  P.locker = function (c, x, y) { blit(c, spr('tlocker', 60, 110, 30, 94, function (k) { box(k, 0, 6, 38, 12, 76, '#6b7f96', { r: 3 }); for (var i = 0; i < 3; i++) { k.fillStyle = OL; k.fillRect(-11, -60 + i * 4, 22, 1.6); } rr(k, 11, -40, 4, 10, 2); k.fillStyle = OL; k.fill(); }), x, y); };
  P.mirror = function (c, x, y, t) {
    c.strokeStyle = OL; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - 22, y - 104); c.lineTo(x, y - 128); c.lineTo(x + 22, y - 104); c.stroke(); ell(c, x, y - 129, 3, 3); c.fillStyle = CHROME; c.fill(); ol(c, 1.5);
    rr(c, x - 33, y - 110, 66, 100, 12); c.fillStyle = GOLD; c.fill(); ol(c, 3);
    rr(c, x - 26, y - 103, 52, 86, 7); c.fillStyle = '#bfe1f7'; c.fill(); ol(c, 2.5);
    c.save(); rr(c, x - 26, y - 103, 52, 86, 7); c.clip(); c.fillStyle = 'rgba(255,255,255,.6)'; c.translate(((t * 30) % 150) - 75, 0); c.beginPath(); c.moveTo(x - 18, y - 112); c.lineTo(x - 6, y - 112); c.lineTo(x - 28, y); c.lineTo(x - 40, y); c.fill(); c.restore();
    [-22, 22].forEach(function (dx) { rr(c, x + dx - 5, y - 15, 10, 7, 2); c.fillStyle = '#8b93a1'; c.fill(); ol(c, 1.8); });
  };
  P.booth = function (c, x, y, t, p, st) {
    shadow(c, x + 4, y + 22, 48, 9);
    rr(c, x - 42, y - 78, 84, 98, 4); c.fillStyle = '#e8d5b0'; c.fill(); ol(c, 3);
    post(c, x - 45, y - 92, y + 20, 7, GOLD); post(c, x + 45, y - 92, y + 20, 7, GOLD);
    rr(c, x - 50, y - 96, 100, 8, 4); c.fillStyle = GOLD; c.fill(); ol(c, 2.5);
    var open = st && st.open ? .3 : 1;
    for (var i = 0; i < 8; i++) { var cx = x - 40 + i * 10.4 * open; ell(c, cx + 5, y - 92, 3.4, 3.4); c.strokeStyle = OL; c.lineWidth = 3.4; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 1.6; c.stroke(); cel(c, function () { c.beginPath(); c.moveTo(cx, y - 88); c.lineTo(cx + 10.4, y - 88); c.quadraticCurveTo(cx + 12 + Math.sin(t + i) * .8, y - 30, cx + 10, y + 16); c.lineTo(cx, y + 16); c.closePath(); }, i % 2 ? '#b3123a' : '#c81d4a', { box: [cx, y - 88, 11, 104], lw: 2 }); }
  };
  P.rack = function (c, x, y, t) {
    var bar = y - 66; shadow(c, x + 3, y + 4, 46, 8);
    post(c, x - 42, bar, y, 6, CHROME); post(c, x + 42, bar, y, 6, CHROME);
    rr(c, x - 48, bar - 4, 96, 8, 4); c.fillStyle = CHROME; c.fill(); ol(c, 2.5);
    var cols = ['#ff4fa3', '#4cc9f0', '#ffd166', '#7b5cff', '#ff6b3d', '#2bb673', '#e63946'];
    for (var i = 0; i < 7; i++) { var hx = x - 33 + i * 11, sw = Math.sin(t * 1.3 + i) * .8;
      c.strokeStyle = OL; c.lineWidth = 1.6; c.beginPath(); c.arc(hx, bar - 4, 3.2, Math.PI, TAU * .96); c.stroke();
      cel(c, function () { c.beginPath(); c.moveTo(hx - 8, bar + 6); c.lineTo(hx + 8, bar + 6); c.lineTo(hx + 7 + sw, bar + 48); c.lineTo(hx - 7 + sw, bar + 48); c.closePath(); }, cols[i], { box: [hx - 8, bar + 6, 16, 42], lw: 2 }); }
  };
  P.vault = function (c, x, y, t) {
    blit(c, spr('tvault', 140, 150, 70, 124, function (k) {
      box(k, 0, 12, 118, 26, 106, '#6b7280', { r: 10 });
      [-56, 56].forEach(function (hx, i) { if (i) return; rr(k, hx - 6, -100, 12, 22, 3); k.fillStyle = '#2b2e38'; k.fill(); ol(k, 2); rr(k, hx - 6, -40, 12, 22, 3); k.fillStyle = '#2b2e38'; k.fill(); ol(k, 2); });
      ell(k, 0, -48, 44, 44); k.fillStyle = '#c9d1dc'; k.fill(); ol(k, 3.5);
      for (var r = 36; r > 12; r -= 8) { ell(k, 0, -48, r, r); k.strokeStyle = 'rgba(27,22,54,.35)'; k.lineWidth = 2; k.stroke(); }
      for (var b = 0; b < 8; b++) { var a = b / 8 * TAU; ell(k, Math.cos(a) * 39, -48 + Math.sin(a) * 39, 3.4, 3.4); k.fillStyle = '#f1f4f8'; k.fill(); ol(k, 1.6); }
    }), x, y);
    c.save(); c.translate(x, y - 48); c.rotate(t * .5); for (var s = 0; s < 3; s++) { c.rotate(TAU / 6); line(c, -27, 0, 27, 0, 4, GOLD); } ell(c, 0, 0, 24, 24); c.strokeStyle = OL; c.lineWidth = 7; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 3.5; c.stroke(); c.restore();
    ell(c, x, y - 48, 9, 9); c.fillStyle = GOLD; c.fill(); ol(c, 2.5);
    txt(c, 'CRACK THE VAULT', x, y + 26, 11, '#ffd166', 3);
  };
  P.wheelbig = function (c, x, y, t, p, st) {
    var R0 = 66, cy = y - 124, rot = st && st.rot != null ? st.rot : t * .3;
    shadow(c, x + 4, y + 4, 70, 12);
    line(c, x - 48, y, x, cy, 7, '#8a5a2b'); line(c, x + 48, y, x, cy, 7, '#8a5a2b'); line(c, x - 30, y - 38, x + 30, y - 38, 5, '#8a5a2b');
    rr(c, x - 62, y - 8, 124, 14, 6); c.fillStyle = '#5a3418'; c.fill(); ol(c, 3);
    if (window.SC && SC.art && SC.art.drawBigWheel) SC.art.drawBigWheel(c, x, cy, R0, SC.art.DEFAULT_WHEEL, rot, t, false);
    txt(c, 'MONEY WHEEL', x, y - 4, 9, '#ffd166', 0.1);
  };
  P.kenoboard = function (c, x, y, t, p, st) {
    truss(c, x - 134, y - 48, y + 6, 14); truss(c, x + 134, y - 48, y + 6, 14);
    rr(c, x - 158, y - 162, 316, 122, 12); c.fillStyle = '#2b3a8f'; c.fill(); ol(c, 3.5);
    rr(c, x - 150, y - 154, 300, 106, 8); c.fillStyle = '#0b0f2a'; c.fill(); ol(c, 2);
    txt(c, 'KENO', x, y - 140, 15, '#4cc9f0', 3);
    var hit = (st && st.balls) || []; for (var i = 0; i < 40; i++) { var bx = x - 130 + (i % 10) * 29, by = y - 118 + Math.floor(i / 10) * 18, on = hit.indexOf(i + 1) >= 0 || (!hit.length && ((i * 7 + Math.floor(t * 2)) % 11 === 0)); if (on) glow(c, bx, by, 12, '#ffd166', .5); ell(c, bx, by, 8, 7); c.fillStyle = on ? '#ffd166' : '#1f2a5c'; c.fill(); ol(c, 1.6); c.font = '700 8px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = on ? '#1b1636' : 'rgba(255,255,255,.65)'; c.fillText(i + 1, bx, by); }
  };
  P.screen = function (c, x, y, t, p, st) {
    var w = 580, h = 196, top = y - 176;
    truss(c, x - w / 2 - 16, top - 14, y + 34, 16); truss(c, x + w / 2 + 16, top - 14, y + 34, 16);
    line(c, x - w / 2 - 24, top - 20, x + w / 2 + 24, top - 20, 4, '#aab3c0'); line(c, x - w / 2 - 24, top - 8, x + w / 2 + 24, top - 8, 3, '#aab3c0');
    for (var k = 0; k < 4; k++) { var sx = x - 210 + k * 140; rr(c, sx - 10, top - 22, 20, 16, 4); c.fillStyle = '#2b2e38'; c.fill(); ol(c, 2); glow(c, sx, top, 30, '#fff1c8', .4); }
    rr(c, x - w / 2 - 8, top - 4, w + 16, h + 16, 12); c.fillStyle = '#1b1636'; c.fill(); ol(c, 3);
    c.save(); rr(c, x - w / 2, top + 4, w, h, 6); c.clip(); c.fillStyle = '#2b9a48'; c.fillRect(x - w / 2, top + 4, w, h);
    for (var i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#2f8f45' : '#33a24d'; c.fillRect(x - w / 2, top + 12 + i * 31, w, 31); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - w / 2, top + 12 + i * 31, w, 1.5); }
    c.fillStyle = '#fff'; c.fillRect(x + w / 2 - 34, top + 4, 6, h);
    var pos = st && st.race;
    for (var hs = 0; hs < 6; hs++) { var px = x - w / 2 + 26 + (pos ? pos[hs] : (Math.sin(t * .5 + hs * 1.3) * .5 + .5) * .88) * (w - 70), py = top + 28 + hs * 31, gal = Math.sin(t * 14 + hs) * 2;
      ell(c, px, py + gal, 15, 8); c.fillStyle = ['#e63946', '#ffd166', '#3a86ff', '#2bd576', '#c77dff', '#ff6b3d'][hs]; c.fill(); ol(c, 2); ell(c, px + 14, py - 5 + gal, 6, 5); c.fill(); c.stroke(); }
    c.restore();
    txt(c, 'DERBY', x, top - 34, 18, '#9fe0ff', 4);
  };
  P.rocketpad = function (c, x, y, t, p, st) {
    var lift = st && st.lift || 0, gx = x + 50;
    truss(c, gx, y - 156, y + 8, 14);
    [y - 104, y - 62].forEach(function (ay) { var o = lift > 0 ? Math.min(1, lift / 40) : 0; c.save(); c.translate(gx - 7, ay); c.rotate(-o * 1.1); line(c, -30, 0, 0, 0, 5, '#8b93a1'); rr(c, -36, -6, 8, 12, 3); c.fillStyle = '#ffd166'; c.fill(); ol(c, 2); c.restore(); });
    bulb(c, gx, y - 160, 3.5, '#ff4d6d', Math.sin(t * 4) > 0);
    shadow(c, x + 4, y + 18, 74, 18); ell(c, x, y + 6, 70, 26); c.fillStyle = '#3d4663'; c.fill(); ol(c, 3); ell(c, x, y + 4, 56, 19); c.strokeStyle = '#ffd166'; c.setLineDash([10, 8]); c.lineWidth = 3; c.stroke(); c.setLineDash([]);
    var ry = y - lift;
    cel(c, function () { c.beginPath(); c.moveTo(x, ry - 118); c.quadraticCurveTo(x + 26, ry - 76, x + 18, ry - 22); c.lineTo(x - 18, ry - 22); c.quadraticCurveTo(x - 26, ry - 76, x, ry - 118); c.closePath(); }, '#eef2f7', { box: [x - 26, ry - 118, 52, 96] });
    c.beginPath(); c.moveTo(x, ry - 118); c.quadraticCurveTo(x + 10, ry - 104, x + 14, ry - 92); c.lineTo(x - 14, ry - 92); c.quadraticCurveTo(x - 10, ry - 104, x, ry - 118); c.closePath(); c.fillStyle = '#e63946'; c.fill(); ol(c, 2.5);
    ell(c, x, ry - 70, 9, 9); c.fillStyle = '#4cc9f0'; c.fill(); ol(c, 2.5);
    [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(x + s * 16, ry - 46); c.lineTo(x + s * 30, ry - 16); c.lineTo(x + s * 16, ry - 22); c.closePath(); c.fillStyle = '#e63946'; c.fill(); ol(c, 2.5); });
    var fl = .7 + .3 * Math.sin(t * 30); glow(c, x, ry - 10, 40, '#ffb340', .6 * fl);
    c.beginPath(); c.moveTo(x - 12, ry - 22); c.quadraticCurveTo(x, ry + 10 + fl * 10, x + 12, ry - 22); c.closePath(); c.fillStyle = '#ffb340'; c.fill(); ol(c, 2);
    txt(c, 'ROCKET', x, y + 46, 12, '#ffd166', 3);
  };
  P.stage = function (c, x, y, t) {
    blit(c, spr('tstage', 260, 130, 130, 80, function (k) {
      box(k, 0, 34, 228, 64, 16, '#4b2f7a', { r: 8 });
      line(k, -62, -46, -62, -4, 4, '#fff'); line(k, 62, -46, 62, -4, 4, '#fff'); line(k, -62, -46, 62, -46, 4, '#fff');
      k.strokeStyle = 'rgba(255,255,255,.45)'; k.lineWidth = 1; for (var i = 1; i < 8; i++) { k.beginPath(); k.moveTo(-62 + i * 15.5, -44); k.lineTo(-62 + i * 15.5, -6); k.stroke(); } for (var j = 1; j < 4; j++) { k.beginPath(); k.moveTo(-60, -46 + j * 10); k.lineTo(60, -46 + j * 10); k.stroke(); }
      ell(k, 0, 6, 6, 6); k.fillStyle = '#fff'; k.fill(); ol(k, 2);
    }), x, y);
    txt(c, 'PENALTY SHOOTOUT', x, y + 30, 11, '#d7b8ff', 3);
  };
  P.shark = function (c, x, y, t) {
    var sy = y - 124; rr(c, x - 100, sy - 20, 200, 38, 8); c.fillStyle = '#2b2e38'; c.fill(); ol(c, 3);
    [-84, 84].forEach(function (dx) { ell(c, x + dx, sy, 3, 3); c.fillStyle = CHROME; c.fill(); ol(c, 1.5); });
    var on = (Math.floor(t * 7) % 23) !== 0; if (on) glow(c, x, sy, 120, '#9bff7a', .35);
    c.font = '800 24px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = OL; c.strokeText("SAL'S LOANS", x, sy); c.fillStyle = on ? '#b9ff9c' : '#3a5a30'; c.fillText("SAL'S LOANS", x, sy);
    blit(c, spr('tshark', 180, 110, 90, 70, function (k) {
      box(k, 0, 26, 148, 50, 30, '#5a3418', { r: 6 });
      rr(k, -44, -46, 30, 20, 2); k.fillStyle = '#f5efe0'; k.fill(); ol(k, 2); k.fillStyle = OL; for (var i = 0; i < 4; i++) k.fillRect(-40, -42 + i * 4, 22, 1.2);
      for (var s = 0; s < 4; s++) { ell(k, 26, -34 - s * 2.6, 9, 4); k.fillStyle = '#2bb673'; k.fill(); ol(k, 1.4); }
      ell(k, 52, -40, 6, 4); k.fillStyle = '#e8eef7'; k.fill(); ol(k, 1.6);
    }), x, y);
    var bx = x + Math.sin(t * .9) * 3, by = y - 70 + Math.sin(t * 1.4); c.strokeStyle = OL; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y - 178); c.quadraticCurveTo(x, (y - 178 + by) / 2, bx, by - 9); c.stroke(); ceiling(c, x, y - 180);
    rr(c, bx - 4, by - 10, 8, 6, 1.5); c.fillStyle = '#3d4250'; c.fill(); ol(c, 1.5); bulb(c, bx, by, 4, '#ffe9a8', on);
  };
  P.neonsign = function (c, x, y, t) {
    var yy = y - 34; rr(c, x - 124, yy - 6, 248, 12, 4); c.fillStyle = '#5b6270'; c.fill(); ol(c, 2.5);
    for (var i = 0; i < 7; i++) { ell(c, x - 108 + i * 36, yy, 2.4, 2.4); c.fillStyle = CHROME; c.fill(); ol(c, 1.2); }
    rr(c, x + 130, yy - 14, 24, 28, 4); c.fillStyle = '#5b6270'; c.fill(); ol(c, 2.5); line(c, x + 142, yy + 14, x + 142, y + 2, 2, '#3d4250');
    var on = (Math.floor(t * 2) % 9) !== 0; if (on) glow(c, x, yy, 160, '#ff4fd8', .45);
    c.font = '800 52px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 10; c.strokeStyle = OL; c.strokeText('ARCADE', x, yy); c.lineWidth = 4; c.strokeStyle = on ? '#ff4fd8' : '#5a2a50'; c.strokeText('ARCADE', x, yy); c.fillStyle = on ? '#ffd6f6' : '#3a1a34'; c.fillText('ARCADE', x, yy);
  };
  P.sign = function (c, x, y, t) {
    var H = 88, back = y, front = y + 132, hw = 178, me = C2.world && C2.world.me, under = me && Math.abs(me.x - x) < hw && me.y > back && me.y < front + 10;
    [-1, 1].forEach(function (s) { post(c, x + s * (hw - 14), front - H, front, 14, GOLD); });
    c.save(); if (under) c.globalAlpha = .35;
    rr(c, x - hw, back - H, hw * 2, front - back, 6); c.fillStyle = '#7a1030'; c.fill(); ol(c, 3.5);
    for (var i = 0; i < 9; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.12)'; c.fillRect(x - hw + 4 + i * 39, back - H + 3, 39, front - back - 6); }
    var top = front - H - 8, hh = 58;
    rr(c, x - hw - 8, top - 8, hw * 2 + 16, hh + 16, 12); c.fillStyle = GOLD; c.fill(); ol(c, 3.5); rr(c, x - hw + 4, top, hw * 2 - 8, hh, 8); c.fillStyle = '#1b1636'; c.fill();
    for (var b = 0; b < 30; b++) { var px = x - hw + 2 + b * ((hw * 2 - 4) / 29), on = (Math.floor(t * 8) + b) % 4 !== 0; bulb(c, px, top - 4, 2.6, '#ffd166', on); bulb(c, px, top + hh + 4, 2.6, '#ffd166', on); }
    glow(c, x, top + hh / 2, 180, '#ff4fd8', .3);
    c.font = '800 36px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = '#ff4fd8'; c.strokeText('SCROLLS CASINO', x, top + hh / 2 + 2); c.fillStyle = '#fff0fb'; c.fillText('SCROLLS CASINO', x, top + hh / 2 + 2);
    c.restore();
  };
  P.fireescape = function (c, x, y) {
    for (var k = 0; k < 2; k++) { var ly = y - 32 - k * 48; rr(c, x - 36, ly - 10, 72, 14, 2); c.fillStyle = 'rgba(75,80,96,.5)'; c.fill(); ol(c, 2.5); for (var i = 1; i < 9; i++) { c.strokeStyle = OL; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 36 + i * 8, ly - 10); c.lineTo(x - 36 + i * 8, ly + 4); c.stroke(); } [-30, 30].forEach(function (dx) { line(c, x + dx, ly + 4, x + dx + (dx < 0 ? -8 : 8), ly + 18, 2.5, '#5b6270'); }); }
    line(c, x + 24, y - 32, x + 24, y + 6, 2.5, '#5b6270'); line(c, x + 34, y - 32, x + 34, y + 6, 2.5, '#5b6270'); for (var r = 0; r < 6; r++) line(c, x + 24, y - 27 + r * 6, x + 34, y - 27 + r * 6, 1.5, '#5b6270');
  };
  P.dumpster = function (c, x, y) { blit(c, spr('tdump', 120, 100, 60, 74, function (k) { box(k, 0, 12, 88, 34, 40, '#2f8f4a', { r: 5 }); k.save(); k.translate(0, -64); k.rotate(-.07); rr(k, -46, -6, 92, 12, 3); k.fillStyle = '#226b37'; k.fill(); ol(k, 3); k.restore(); rr(k, -32, -22, 22, 5, 2); k.fillStyle = '#ffd166'; k.fill(); ol(k, 1.4); }), x, y); };
  P.crates = function (c, x, y) { blit(c, spr('tcrates', 100, 100, 50, 78, function (k) { [[-15, 8, 34], [17, 12, 30], [-2, -22, 28]].forEach(function (b) { box(k, b[0], b[1], b[2], b[2] * .5, b[2] * .8, '#b07a45', { r: 2, noShadow: b[1] < 0 }); k.strokeStyle = 'rgba(27,22,54,.45)'; k.lineWidth = 1.5; k.beginPath(); k.moveTo(b[0] - b[2] / 2 + 3, b[1] - b[2] * .8 + 3); k.lineTo(b[0] + b[2] / 2 - 3, b[1] - 3); k.stroke(); }); }), x, y); };
  P.barrel = function (c, x, y, t) { shadow(c, x + 3, y + 4, 20, 6); cel(c, function () { rr(c, x - 17, y - 44, 34, 48, 8); }, '#6b7280', { box: [x - 17, y - 44, 34, 48] }); [y - 34, y - 8].forEach(function (yy) { rr(c, x - 18, yy, 36, 4, 2); c.fillStyle = '#3d4250'; c.fill(); ol(c, 1.5); }); var f = Math.sin(t * 12); glow(c, x, y - 56, 46, '#ff8a3d', .6); c.beginPath(); c.moveTo(x - 12, y - 44); c.quadraticCurveTo(x - 8, y - 66 - f * 4, x, y - 74 - f * 6); c.quadraticCurveTo(x + 8, y - 62, x + 12, y - 44); c.closePath(); c.fillStyle = '#ffb340'; c.fill(); ol(c, 2); c.beginPath(); c.moveTo(x - 5, y - 44); c.quadraticCurveTo(x, y - 60 - f * 3, x + 5, y - 44); c.fillStyle = '#fff1a8'; c.fill(); };
  P.puddle = function (c, x, y, t) { ell(c, x, y, 42, 14); c.fillStyle = 'rgba(70,110,160,.4)'; c.fill(); c.strokeStyle = 'rgba(200,230,255,' + (.25 + .15 * Math.sin(t * 2 + x)) + ')'; c.lineWidth = 1.5; ell(c, x + Math.sin(t) * 4, y, 18, 6); c.stroke(); };
  P.car = function (c, x, y, t) {
    blit(c, spr('tcar', 200, 120, 100, 70, function (k) {
      shadow(k, 4, 26, 90, 16);
      [[-52, 22], [52, 22]].forEach(function (w) { ell(k, w[0], w[1], 15, 9); k.fillStyle = '#1b1636'; k.fill(); ell(k, w[0], w[1], 6, 4); k.fillStyle = '#8b93a1'; k.fill(); });
      cel(k, function () { rr(k, -82, -22, 164, 46, 18); }, '#c81d4a', { box: [-82, -22, 164, 46] });
      cel(k, function () { rr(k, -44, -46, 90, 30, 14); }, '#a61e3e', { box: [-44, -46, 90, 30] });
      rr(k, -38, -42, 78, 20, 10); k.fillStyle = '#9fd8ff'; k.fill(); ol(k, 2.5); k.fillStyle = 'rgba(255,255,255,.6)'; k.beginPath(); k.moveTo(-28, -42); k.lineTo(-18, -42); k.lineTo(-30, -22); k.lineTo(-40, -22); k.fill();
      ell(k, 76, -6, 5, 6); k.fillStyle = '#fff1a8'; k.fill(); ol(k, 1.6); ell(k, -78, -6, 4, 5); k.fillStyle = '#ff4d6d'; k.fill(); ol(k, 1.6);
    }), x, y);
  };
  P.dancefloor = function (c, x, y, t) { for (var i = 0; i < 6; i++) for (var j = 0; j < 4; j++) { var col = ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d'][(i + j + Math.floor(t * 3)) % 5]; c.fillStyle = col; c.globalAlpha = .35; rr(c, x - 3 * 48 + i * 48 + 2, y - 2 * 48 + j * 48 + 2, 44, 44, 6); c.fill(); c.globalAlpha = 1; c.strokeStyle = 'rgba(27,22,54,.6)'; c.lineWidth = 2; c.stroke(); } };
  P.carpet_red = function (c, x, y) { rr(c, x - 3 * 24 - 24, y - 2 * 48, 4 * 48, 4 * 48, 4); c.fillStyle = '#b3123a'; c.fill(); ol(c, 3); c.fillStyle = GOLD; c.fillRect(x - 3 * 24 - 18, y - 96, 4, 192); c.fillRect(x + 3 * 24 + 14, y - 96, 4, 192); };

  // ================================================================ more models
  P.aquarium = function (c, x, y, t) {
    blit(c, spr('taqua', 180, 140, 90, 120, function (k) {
      box(k, 0, 10, 150, 26, 22, '#3a1d63', { r: 6 });
      rr(k, -76, -112, 152, 82, 10); k.fillStyle = '#3a1d63'; k.fill(); ol(k, 3);
    }), x, y);
    c.save(); rr(c, x - 68, y - 106, 136, 70, 6); c.clip();
    var g = c.createLinearGradient(0, y - 106, 0, y - 36); g.addColorStop(0, '#5fd3ff'); g.addColorStop(1, '#1a5fb4'); c.fillStyle = g; c.fillRect(x - 68, y - 106, 136, 70);
    for (var i = 0; i < 5; i++) { var a = t * .6 + i * 1.3, sw = Math.sin(t * 2 + i); c.strokeStyle = '#2bb673'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 56 + i * 28, y - 36); c.quadraticCurveTo(x - 56 + i * 28 + sw * 6, y - 52, x - 56 + i * 28 - sw * 4, y - 64 - (i % 2) * 8); c.stroke(); }
    var fx = x + Math.sin(t * .5) * 46, fy = y - 72 + Math.sin(t * 1.3) * 8, dir = Math.cos(t * .5) > 0 ? 1 : -1;
    c.save(); c.translate(fx, fy); c.scale(dir, 1); c.beginPath(); c.moveTo(-26, 0); c.quadraticCurveTo(-4, -12, 20, -2); c.quadraticCurveTo(26, 0, 20, 4); c.quadraticCurveTo(-4, 10, -26, 0); c.closePath(); c.fillStyle = '#8b98a8'; c.fill(); ol(c, 2.5); c.beginPath(); c.moveTo(-4, -8); c.lineTo(2, -20); c.lineTo(8, -6); c.closePath(); c.fill(); ol(c, 2); c.beginPath(); c.moveTo(-24, 0); c.lineTo(-34, -9); c.lineTo(-32, 7); c.closePath(); c.fill(); ol(c, 2); c.fillStyle = '#fff'; ell(c, 13, -2, 2.4, 2.4); c.fill(); c.fillStyle = OL; ell(c, 13.6, -2, 1.2, 1.2); c.fill(); c.restore();
    for (var b = 0; b < 6; b++) { var by = y - 40 - ((t * 30 + b * 23) % 66); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.2; ell(c, x + 50 - b * 3 + Math.sin(t * 3 + b) * 2, by, 2 + b % 2, 2 + b % 2); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(x - 60, y - 106); c.lineTo(x - 44, y - 106); c.lineTo(x - 64, y - 36); c.lineTo(x - 68, y - 50); c.fill();
    c.restore(); rr(c, x - 68, y - 106, 136, 70, 6); ol(c, 3);
    txt(c, 'SHARK TANK', x, y - 20, 9, '#bfe9ff', 2.5);
  };
  P.jukebox = function (c, x, y, t) {
    blit(c, spr('tjuke', 80, 130, 40, 112, function (k) {
      shadow(k, 4, 4, 30, 8);
      cel(k, function () { k.beginPath(); k.moveTo(-26, 4); k.lineTo(-26, -70); k.arc(0, -70, 26, Math.PI, 0); k.lineTo(26, 4); k.closePath(); }, '#a61e3e', { box: [-26, -96, 52, 100] });
      k.beginPath(); k.moveTo(-18, -30); k.lineTo(-18, -68); k.arc(0, -68, 18, Math.PI, 0); k.lineTo(18, -30); k.closePath(); k.fillStyle = '#1b1636'; k.fill(); ol(k, 2.5);
      rr(k, -16, -26, 32, 10, 3); k.fillStyle = '#e8d5b0'; k.fill(); ol(k, 2);
      for (var i = 0; i < 4; i++) { rr(k, -14 + i * 7.5, -12, 6, 5, 1.5); k.fillStyle = ['#ffd166', '#4cc9f0', '#2bd576', '#ff4fa3'][i]; k.fill(); ol(k, 1.2); }
    }), x, y);
    for (var i = 0; i < 9; i++) { var a = Math.PI + i / 8 * Math.PI; bulb(c, x + Math.cos(a) * 22, y - 70 + Math.sin(a) * 22, 2.2, ['#ff4fa3', '#ffd166', '#4cc9f0'][(i + Math.floor(t * 5)) % 3], true); }
    c.save(); c.beginPath(); c.moveTo(x - 17, y - 31); c.lineTo(x - 17, y - 68); c.arc(x, y - 68, 17, Math.PI, 0); c.lineTo(x + 17, y - 31); c.closePath(); c.clip();
    for (var b = 0; b < 5; b++) { var h = 6 + Math.abs(Math.sin(t * 6 + b * 1.7)) * 22; rr(c, x - 14 + b * 6, y - 32 - h, 4.5, h, 1.5); c.fillStyle = ['#ff4fa3', '#ffd166', '#2bd576', '#4cc9f0', '#c77dff'][b]; c.fill(); }
    c.restore(); glow(c, x, y - 60, 50, '#ff4fa3', .3);
    for (var n = 0; n < 2; n++) { var ph = (t * .6 + n * .5) % 1; c.globalAlpha = 1 - ph; txt(c, n ? '♫' : '♪', x + 26 + Math.sin(ph * 6 + n) * 6, y - 96 - ph * 40, 16, '#ffd166', 3); c.globalAlpha = 1; }
  };
  P.vending = function (c, x, y, t) {
    blit(c, spr('tvend', 80, 130, 40, 112, function (k) {
      box(k, 0, 6, 56, 18, 96, '#2a6fdb', { r: 6 });
      rr(k, -22, -96, 32, 66, 4); k.fillStyle = 'rgba(190,230,255,.35)'; k.fill(); ol(k, 2.5);
      var sn = ['#ff6b3d', '#ffd166', '#2bd576', '#ff4fa3', '#c77dff', '#4cc9f0'];
      for (var r = 0; r < 4; r++) { k.fillStyle = '#8b93a1'; k.fillRect(-21, -80 + r * 15, 30, 2); for (var i = 0; i < 3; i++) { rr(k, -19 + i * 10, -91 + r * 15, 8, 10, 2); k.fillStyle = sn[(r * 3 + i) % 6]; k.fill(); ol(k, 1.2); } }
      rr(k, 14, -94, 10, 24, 3); k.fillStyle = '#1b1636'; k.fill(); ol(k, 1.6); for (var j = 0; j < 6; j++) { k.fillStyle = '#e8eef7'; k.fillRect(16 + (j % 2) * 4, -90 + Math.floor(j / 2) * 6, 2.4, 3); }
      rr(k, -20, -24, 30, 10, 3); k.fillStyle = OL; k.fill();
    }), x, y);
    glow(c, x - 6, y - 64, 40, '#9fd8ff', .28); txt(c, 'SNACKS', x, y - 106, 9, '#fff', 3);
  };
  P.popcorn = function (c, x, y, t) {
    blit(c, spr('tpop', 80, 130, 40, 112, function (k) {
      box(k, 0, 6, 50, 20, 34, '#e63946', { r: 5 });
      for (var i = 0; i < 4; i++) { k.fillStyle = '#fff'; k.fillRect(-24 + i * 13, -34, 6, 34); }
      rr(k, -24, -94, 48, 56, 6); k.fillStyle = 'rgba(255,240,200,.35)'; k.fill(); ol(k, 3);
      for (var p = 0; p < 26; p++) { k.fillStyle = p % 3 ? '#fff6d8' : '#ffd166'; ell(k, -18 + (p * 7) % 36, -46 - Math.floor(p / 6) * 6 - (p % 2) * 2, 3.4, 3); k.fill(); k.strokeStyle = 'rgba(27,22,54,.4)'; k.lineWidth = 1; k.stroke(); }
      rr(k, -28, -104, 56, 14, 6); k.fillStyle = '#e63946'; k.fill(); ol(k, 3);
    }), x, y);
    txt(c, 'POPCORN', x, y - 97, 9, '#fff', 3);
    for (var i = 0; i < 4; i++) { var ph = (t * 1.4 + i * .27) % 1, px = x - 10 + i * 7, py = y - 70 - Math.sin(ph * Math.PI) * 18; c.fillStyle = '#fff6d8'; ell(c, px, py, 3, 2.6); c.fill(); c.strokeStyle = OL; c.lineWidth = 1; c.stroke(); }
  };
  P.trophy = function (c, x, y, t) {
    blit(c, spr('ttrophy', 80, 130, 40, 112, function (k) {
      box(k, 0, 6, 54, 20, 18, '#5a3418', { r: 5 });
      rr(k, -24, -100, 48, 84, 6); k.fillStyle = 'rgba(200,230,255,.22)'; k.fill(); ol(k, 3);
      for (var sh = 0; sh < 2; sh++) { k.fillStyle = '#8a5a2b'; k.fillRect(-22, -60 + sh * 36, 44, 4); }
      [[-10, -62, 1.1], [10, -62, .9], [0, -26, 1.3]].forEach(function (q) { k.save(); k.translate(q[0], q[1]); k.scale(q[2], q[2]); k.beginPath(); k.moveTo(-8, -18); k.lineTo(8, -18); k.quadraticCurveTo(8, -6, 0, -4); k.quadraticCurveTo(-8, -6, -8, -18); k.closePath(); k.fillStyle = GOLD; k.fill(); ol(k, 2); rr(k, -2, -4, 4, 6, 1); k.fill(); k.stroke(); rr(k, -6, 1, 12, 4, 1); k.fill(); k.stroke(); k.restore(); });
    }), x, y);
    if (Math.sin(t * 3) > .7) { c.fillStyle = '#fff'; c.fillRect(x - 12, y - 82, 1.5, 8); c.fillRect(x - 15.5, y - 78.5, 8, 1.5); }
  };
  P.pinata = function (c, x, y, t) {
    var sw = Math.sin(t * 2.2) * .25;
    shadow(c, x + 3, y + 4, 30, 8);
    rr(c, x - 34, y - 8, 68, 14, 5); c.fillStyle = '#4b2f7a'; c.fill(); ol(c, 2.5);
    post(c, x - 30, y - 150, y, 6, '#c9d1dc'); post(c, x + 30, y - 150, y, 6, '#c9d1dc'); line(c, x - 34, y - 150, x + 34, y - 150, 4, '#c9d1dc');
    c.save(); c.translate(x, y - 150); c.rotate(sw); c.strokeStyle = OL; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 30); c.stroke();
    var cols = ['#ff4fa3', '#ffd166', '#4cc9f0', '#2bd576', '#ff6b3d'];
    c.translate(0, 56); rr(c, -24, -26, 48, 36, 12); c.fillStyle = cols[0]; c.fill(); for (var i = 0; i < 5; i++) { c.fillStyle = cols[i]; c.fillRect(-24, -24 + i * 7, 48, 4); } rr(c, -24, -26, 48, 36, 12); ol(c, 3);
    rr(c, 14, -42, 16, 22, 6); c.fillStyle = cols[2]; c.fill(); ol(c, 2.5); c.fillStyle = OL; ell(c, 24, -34, 1.8, 1.8); c.fill();
    [-16, -4, 8].forEach(function (lx) { rr(c, lx, 8, 7, 16, 3); c.fillStyle = cols[3]; c.fill(); ol(c, 2); });
    c.restore();
    txt(c, 'PIÑATA', x, y + 20, 10, '#ffd166', 3);
  };
})();
