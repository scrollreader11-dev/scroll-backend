/* Starship Traitor: ship furniture and wall details, drawn in world space (see TR_DECO in mg.js).
   d = { k, x, y, w, h (tiles), label }; x/y is the top-left corner of the piece's tiles.
   Wall pieces (kinds starting with 'w') sit on the front face of a north wall: the face is the bottom 24px of the wall tile. */
(function () {
  var TRX = window.TRX = window.TRX || { tasks: {}, deco: {} }; TRX.deco = TRX.deco || {};
  var Dk = TRX.deco, TAU = Math.PI * 2, T = 40, OL = '#0b0f1a';
  function sh(c, x, y, rx, ry) { c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fs(c, f, s, lw) { if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = lw || 2.5; c.lineJoin = 'round'; c.stroke(); } }
  function hash(a, b) { var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }
  function lightsOut(h) { return !!(h.st && h.st.pub && h.st.pub.sabo && h.st.pub.sabo.k === 'lights'); }
  // wall face rectangle for a wall piece: a little taller than the face so screens read as mounted on the wall
  function face(d) { return { x: d.x, y: d.y + T - 36, w: d.w * T, h: 34 }; }
  function label(c, txt, x, y, col, size) { c.font = '800 ' + (size || 9) + 'px Fredoka, Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(txt, x, y); }

  // ---------------------------------------------------------------- mess hall
  Dk.bench = function (c, d) { var x = d.x, y = d.y, w = d.w * T; sh(c, x + w / 2, y + 30, w / 2 - 2, 7); rr(c, x + 4, y + 8, w - 8, 14, 5); fs(c, '#55658f', OL); rr(c, x + 4, y + 20, w - 8, 8, 3); fs(c, '#3a4566', OL); c.fillStyle = '#2a3249'; c.fillRect(x + 10, y + 28, 5, 8); c.fillRect(x + w - 15, y + 28, 5, 8); };
  Dk.vend = function (c, d, t, h) {
    var x = d.x, y = d.y, alt = (d.tx % 2) === 0, body = alt ? '#c0392b' : '#2d6fb8', dark = alt ? '#7d2218' : '#1c4677';
    sh(c, x + 20, y + 36, 18, 6);
    rr(c, x + 4, y - 30, 32, 64, 5); fs(c, body, OL); c.fillStyle = dark; c.fillRect(x + 4, y + 22, 32, 12);
    rr(c, x + 8, y - 26, 18, 40, 3); fs(c, '#0b1424', null);
    var on = !lightsOut(h);
    for (var r = 0; r < 4; r++) for (var k = 0; k < 2; k++) { c.fillStyle = ['#ffd166', '#5ce1e6', '#ff6b6b', '#b8f35a'][(r + k + d.tx) % 4]; c.fillRect(x + 10 + k * 8, y - 23 + r * 9, 6, 6); }
    if (on) { c.fillStyle = 'rgba(160,220,255,.18)'; c.fillRect(x + 8, y - 26, 18, 40); }
    c.fillStyle = '#0b0f1a'; c.fillRect(x + 28, y - 20, 5, 12); c.fillStyle = on && Math.sin(t * 2 + d.tx) > 0 ? '#5cf2a4' : '#1d3a2a'; c.fillRect(x + 29, y - 4, 3, 3);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x + 6, y - 28, 2, 58);
  };
  Dk.counter = function (c, d, t) {
    var x = d.x, y = d.y, w = d.w * T;
    sh(c, x + w / 2, y + 36, w / 2, 7);
    h0(c, x + 2, y - 2, w - 4, 16, '#c9d3e6', '#7f8aa3', 22);
    // a coffee machine and trays of food
    rr(c, x + 10, y - 22, 20, 24, 3); fs(c, '#2a3249', OL); c.fillStyle = '#ff6b6b'; c.fillRect(x + 14, y - 18, 4, 3);
    var st = (t * 0.6) % 1; c.fillStyle = 'rgba(235,240,255,' + (0.5 * (1 - st)) + ')'; c.beginPath(); c.arc(x + 20 + Math.sin(st * 6) * 2, y - 26 - st * 16, 3 + st * 4, 0, TAU); c.fill();
    [['#f7c873', '#e07b39'], ['#b8f35a', '#ff6b6b'], ['#ffd166', '#8fe3ff']].forEach(function (q, k) { var tx = x + 40 + k * 26; if (tx > x + w - 20) return; rr(c, tx, y - 4, 22, 12, 3); fs(c, '#e8ecf5', OL, 2); c.fillStyle = q[0]; c.beginPath(); c.arc(tx + 7, y + 2, 3.5, 0, TAU); c.fill(); c.fillStyle = q[1]; c.beginPath(); c.arc(tx + 15, y + 2, 3.5, 0, TAU); c.fill(); });
  };
  // a crate-like block shared by several pieces: top face + front face of height dep
  function h0(c, x, y, w, hh, top, front, dep) { c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 3, y + hh + dep - 2, w, 7); c.fillStyle = front; c.fillRect(x, y + hh, w, dep); c.fillStyle = top; c.fillRect(x, y, w, hh); c.strokeStyle = OL; c.lineWidth = 2.5; c.strokeRect(x, y, w, hh + dep); c.beginPath(); c.moveTo(x, y + hh); c.lineTo(x + w, y + hh); c.stroke(); }
  Dk.pot = function (c, d, t) {
    var x = d.x + 20, y = d.y + 30, sw = Math.sin(t * 1.2 + d.tx) * 1.5; sh(c, x, y + 6, 14, 5);
    c.beginPath(); c.moveTo(x - 12, y - 10); c.lineTo(x + 12, y - 10); c.lineTo(x + 9, y + 6); c.lineTo(x - 9, y + 6); c.closePath(); fs(c, '#c9773f', OL);
    c.fillStyle = '#9a5a2e'; c.fillRect(x - 12, y - 10, 24, 4);
    for (var k = 0; k < 7; k++) { var a = -Math.PI / 2 + (k - 3) * 0.42, L = 20 + (k % 3) * 6; c.save(); c.translate(x, y - 10); c.rotate(a + Math.PI / 2 + sw * 0.03); c.beginPath(); c.ellipse(0, -L / 2, 5, L / 2, 0, 0, TAU); fs(c, k % 2 ? '#3fb868' : '#2f8f4e', OL, 2); c.restore(); }
  };

  // ---------------------------------------------------------------- med bay
  Dk.cabinet = function (c, d, t) {
    var x = d.x, y = d.y, w = d.w * T; sh(c, x + w / 2, y + 36, w / 2 - 2, 6);
    rr(c, x + 3, y - 24, w - 6, 58, 4); fs(c, '#e8ecf5', OL);
    for (var s = 0; s < 3; s++) { c.fillStyle = '#b7c3d8'; c.fillRect(x + 7, y - 20 + s * 17, w - 14, 2); for (var b = 0; b < 6; b++) { c.fillStyle = ['#ff6b6b', '#5ce1e6', '#ffd166', '#b8f35a', '#c9a6ff'][(b + s * 2) % 5]; rr(c, x + 9 + b * 11, y - 31 + s * 17 + 12, 7, 10, 2); c.fill(); } }
    c.fillStyle = 'rgba(160,220,255,.22)'; c.fillRect(x + 6, y - 22, w - 12, 50);
    c.fillStyle = '#e3263a'; c.fillRect(x + w / 2 - 2, y - 20, 4, 1); // a tiny red cross on top
  };
  Dk.ivstand = function (c, d, t) {
    var x = d.x + 20, y = d.y + 32; sh(c, x, y + 4, 10, 4);
    c.strokeStyle = OL; c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 50); c.stroke(); c.strokeStyle = '#b7c3d8'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 50); c.moveTo(x - 9, y + 2); c.lineTo(x + 9, y + 2); c.moveTo(x - 8, y - 48); c.lineTo(x + 8, y - 48); c.stroke();
    rr(c, x + 2, y - 46, 12, 18, 4); fs(c, 'rgba(180,230,255,.75)', OL, 2); c.fillStyle = 'rgba(255,90,110,.55)'; c.fillRect(x + 4, y - 36, 8, 7);
    var dr = (t * 1.5) % 1; c.fillStyle = 'rgba(255,90,110,.7)'; c.fillRect(x + 7, y - 27 + dr * 8, 2, 3);
  };
  Dk.desk = function (c, d, t, h) {
    var x = d.x, y = d.y, w = d.w * T; h0(c, x + 2, y - 2, w - 4, 18, '#8fa0c8', '#5f6b8c', 20);
    rr(c, x + 10, y - 22, 26, 18, 3); fs(c, '#1b2236', OL, 2); c.fillStyle = lightsOut(h) ? '#0b1424' : '#0f2a35'; c.fillRect(x + 13, y - 19, 20, 12);
    c.strokeStyle = '#5cf2a4'; c.lineWidth = 1.5; c.beginPath(); for (var k = 0; k < 20; k++) { var v = (k + Math.floor(t * 10)) % 10 === 0 ? -5 : 0; c.lineTo(x + 13 + k, y - 13 + v); } c.stroke();
    c.fillStyle = '#e8ecf5'; c.fillRect(x + 46, y + 2, 16, 10); c.fillStyle = '#b7c3d8'; c.fillRect(x + 48, y + 5, 12, 1); c.fillRect(x + 48, y + 8, 9, 1);
  };
  Dk.rug = function (c, d) { var x = d.x, y = d.y, w = d.w * T, hh = d.h * T; rr(c, x + 6, y + 6, w - 12, hh - 12, 12); fs(c, 'rgba(92,225,230,.16)', 'rgba(92,225,230,.35)', 2); rr(c, x + 14, y + 14, w - 28, hh - 28, 8); fs(c, null, 'rgba(92,225,230,.25)', 1.5); };

  // ---------------------------------------------------------------- comms / bridge
  Dk.console = function (c, d, t, h) {
    var x = d.x, y = d.y, w = d.w * T, off = lightsOut(h);
    sh(c, x + w / 2, y + 36, w / 2, 7);
    c.beginPath(); c.moveTo(x + 2, y + 14); c.lineTo(x + w - 2, y + 14); c.lineTo(x + w - 8, y - 10); c.lineTo(x + 8, y - 10); c.closePath(); fs(c, '#4b5778', OL);
    c.fillStyle = '#2a3249'; c.fillRect(x + 2, y + 14, w - 4, 18); c.strokeStyle = OL; c.lineWidth = 2.5; c.strokeRect(x + 2, y + 14, w - 4, 18);
    c.fillStyle = '#07101d'; c.beginPath(); c.moveTo(x + 10, y + 9); c.lineTo(x + w - 10, y + 9); c.lineTo(x + w - 14, y - 6); c.lineTo(x + 14, y - 6); c.closePath(); c.fill();
    if (!off) { for (var k = 0; k < 8; k++) { var on = Math.sin(t * 3 + k * 1.7 + d.tx) > 0; c.fillStyle = on ? ['#5cf2a4', '#ffd166', '#5ce1e6', '#ff6b6b'][k % 4] : '#1b2236'; c.fillRect(x + 16 + k * ((w - 36) / 7), y + 20, 5, 4); }
      c.globalAlpha = 0.8; c.fillStyle = '#5ce1e6'; for (var r = 0; r < 3; r++) c.fillRect(x + 18, y - 2 + r * 4, (w - 40) * (0.4 + 0.6 * ((Math.sin(t * 2 + r * 2 + d.tx) + 1) / 2)), 2); c.globalAlpha = 1; }
  };
  Dk.cables = function (c, d, t) {
    var x = d.x, y = d.y, w = d.w * T, hh = d.h * T;
    [['#ffd166', 0], ['#ff6b6b', 1], ['#5ce1e6', 2]].forEach(function (q) {
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 7; path(); c.stroke(); c.strokeStyle = q[0]; c.lineWidth = 3.5; path(); c.stroke();
      function path() { c.beginPath(); var k = q[1]; c.moveTo(x + 6, y + 10 + k * 12); c.bezierCurveTo(x + w * 0.35, y + hh * (0.2 + k * 0.25), x + w * 0.55, y + hh * (0.9 - k * 0.2), x + w - 6, y + hh - 10 - k * 10); }
    });
  };
  Dk.helm = function (c, d) {
    var x = d.x + 20, y = d.y + 26; sh(c, x, y + 10, 18, 6);
    rr(c, x - 15, y - 22, 30, 32, 9); fs(c, '#7a2a3a', OL); rr(c, x - 11, y - 18, 22, 18, 6); fs(c, '#a83a50', null);
    rr(c, x - 19, y - 6, 8, 18, 3); fs(c, '#55222f', OL, 2); rr(c, x + 11, y - 6, 8, 18, 3); fs(c, '#55222f', OL, 2);
    c.fillStyle = '#2a3249'; c.fillRect(x - 3, y + 10, 6, 8);
  };
  Dk.holomap = function (c, d, t) {
    var x = d.x + d.w * T / 2, y = d.y + d.h * T / 2 + 6, pu = (Math.sin(t * 2) + 1) / 2;
    c.fillStyle = '#1b2236'; c.beginPath(); c.ellipse(x, y + 14, 30, 10, 0, 0, TAU); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = 'rgba(92,225,230,.6)'; c.beginPath(); c.ellipse(x, y + 12, 22, 6, 0, 0, TAU); c.fill();
    c.save(); c.globalCompositeOperation = 'lighter';
    var gr = c.createLinearGradient(0, y + 12, 0, y - 50); gr.addColorStop(0, 'rgba(92,225,230,.35)'); gr.addColorStop(1, 'rgba(92,225,230,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x - 22, y + 12); c.lineTo(x + 22, y + 12); c.lineTo(x + 30, y - 50); c.lineTo(x - 30, y - 50); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(140,240,255,' + (0.55 + pu * 0.3) + ')'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y - 22, 20, 0, TAU); c.stroke();
    c.beginPath(); c.ellipse(x, y - 22, 20, 7, t * 0.5, 0, TAU); c.stroke(); c.beginPath(); c.ellipse(x, y - 22, 7, 20, t * 0.5, 0, TAU); c.stroke();
    for (var k = 0; k < 5; k++) { var a = t * 0.8 + k * 1.26; c.fillStyle = k === 0 ? 'rgba(255,209,102,.95)' : 'rgba(200,250,255,.9)'; c.beginPath(); c.arc(x + Math.cos(a) * 16, y - 22 + Math.sin(a) * 6, k === 0 ? 3 : 2, 0, TAU); c.fill(); }
    c.restore();
  };

  // ---------------------------------------------------------------- engine / reactor / electrical
  Dk.barrel = function (c, d) {
    var x = d.x + 20, y = d.y + 24, red = (d.tx + d.ty) % 2; sh(c, x, y + 14, 15, 5);
    var g = c.createLinearGradient(x - 14, 0, x + 14, 0); g.addColorStop(0, red ? '#8a2a2a' : '#2a5a8a'); g.addColorStop(0.5, red ? '#d94a4a' : '#4a8ad9'); g.addColorStop(1, red ? '#6a1a1a' : '#1a3a6a');
    rr(c, x - 14, y - 18, 28, 32, 6); fs(c, g, OL); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x - 14, y - 8, 28, 3); c.fillRect(x - 14, y + 4, 28, 3);
    c.fillStyle = red ? '#ffb3b3' : '#b3d4ff'; c.beginPath(); c.ellipse(x, y - 18, 14, 5, 0, 0, TAU); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
    if (red) { c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y + 4); c.lineTo(x - 6, y + 4); c.closePath(); c.fill(); }
  };
  Dk.fuelpump = function (c, d, t) {
    var x = d.x, y = d.y; sh(c, x + 20, y + 76, 16, 6);
    rr(c, x + 6, y - 14, 28, 86, 6); fs(c, '#d9a23a', OL); c.fillStyle = '#9a6a1a'; c.fillRect(x + 6, y + 58, 28, 14);
    rr(c, x + 10, y - 8, 20, 22, 3); fs(c, '#0b1424', null); label(c, Math.floor(60 + 39 * ((Math.sin(t * 0.3) + 1) / 2)) + '%', x + 20, y + 3, '#ffd166', 9);
    c.strokeStyle = OL; c.lineWidth = 6; c.beginPath(); c.moveTo(x + 34, y + 20); c.quadraticCurveTo(x + 48, y + 34, x + 38, y + 50); c.stroke(); c.strokeStyle = '#3a3a3a'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#ff4057'; c.fillRect(x + 12, y + 22, 16, 4);
  };
  Dk.toolbox = function (c, d) { var x = d.x + 6, y = d.y + 18; sh(c, x + 14, y + 16, 16, 5); rr(c, x, y, 28, 16, 3); fs(c, '#d94a4a', OL); c.fillStyle = '#9a2a2a'; c.fillRect(x, y + 5, 28, 2); c.strokeStyle = OL; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y); c.lineTo(x + 8, y - 5); c.lineTo(x + 20, y - 5); c.lineTo(x + 20, y); c.stroke(); c.fillStyle = '#b7c3d8'; c.fillRect(x + 31, y + 10, 10, 3); };
  Dk.pipes = function (c, d, t) {
    // pipes along the floor at the foot of the wall
    var x = d.x, y = d.y + 6, w = d.w * T;
    [['#8a6a4f', 0], ['#5f6b8c', 9]].forEach(function (q) { c.fillStyle = OL; c.fillRect(x, y + q[1] - 1, w, 9); c.fillStyle = q[0]; c.fillRect(x, y + q[1], w, 7); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y + q[1], w, 2); });
    for (var k = 20; k < w; k += 80) { c.fillStyle = '#2a3249'; c.fillRect(x + k, y - 2, 8, 20); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(x + k, y - 2, 8, 20); }
  };
  Dk.hazbox = function (c, d, t) {
    var x = d.x + 4, y = d.y + 4, w = d.w * T - 8, hh = d.h * T - 8;
    c.save(); c.beginPath(); c.rect(x, y, w, hh); c.rect(x + 10, y + 10, w - 20, hh - 20); c.clip('evenodd');
    for (var k = -hh; k < w + hh; k += 16) { c.fillStyle = '#e0b43a'; c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + k + 8, y); c.lineTo(x + k + 8 - hh, y + hh); c.lineTo(x + k - hh, y + hh); c.closePath(); c.fill(); }
    c.restore(); c.globalAlpha = 0.6; c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(x, y, w, hh); c.strokeRect(x + 10, y + 10, w - 20, hh - 20); c.globalAlpha = 1;
  };
  Dk.coolant = function (c, d, t, h) {
    var x = d.x + 20, y = d.y + 66, sab = h.st && h.st.pub && h.st.pub.sabo && h.st.pub.sabo.k === 'reactor'; sh(c, x, y + 8, 18, 6);
    var g = c.createLinearGradient(x - 15, 0, x + 15, 0); g.addColorStop(0, '#2a4a7a'); g.addColorStop(0.5, '#8ab8ff'); g.addColorStop(1, '#1a3a6a');
    rr(c, x - 15, y - 88, 30, 94, 13); fs(c, g, OL);
    var lv = 0.35 + 0.25 * Math.sin(t * (sab ? 6 : 1.2)); rr(c, x - 7, y - 78, 14, 70, 6); fs(c, '#0b1424', null); c.fillStyle = sab ? '#ff4057' : '#5ce1e6'; c.fillRect(x - 5, y - 10 - 60 * lv, 10, 60 * lv);
    for (var k = 0; k < 3; k++) { var u = (t * 0.7 + k / 3) % 1; c.fillStyle = 'rgba(255,255,255,' + (0.6 * (1 - u)) + ')'; c.beginPath(); c.arc(x + Math.sin(u * 8 + k) * 2, y - 12 - u * 60 * lv, 1.6, 0, TAU); c.fill(); }
    c.fillStyle = '#2a3249'; c.fillRect(x - 17, y - 6, 34, 8); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(x - 17, y - 6, 34, 8);
  };
  Dk.battery = function (c, d, t, h) {
    var x = d.x + 20, y = d.y + 66, off = lightsOut(h); sh(c, x, y + 8, 16, 5);
    rr(c, x - 14, y - 80, 28, 86, 6); fs(c, '#3a4566', OL); rr(c, x - 6, y - 88, 12, 10, 2); fs(c, '#b7c3d8', OL, 2);
    for (var k = 0; k < 5; k++) { var lit = !off && (k < 2 + Math.floor((Math.sin(t * 0.8 + d.tx) + 1) * 1.6)); rr(c, x - 9, y - 6 - (k + 1) * 14, 18, 10, 2); fs(c, lit ? '#b8f35a' : '#1b2a14', null); }
  };
  Dk.switchbox = function (c, d, t, h) {
    var x = d.x + 4, y = d.y - 16, off = lightsOut(h); sh(c, x + 16, y + 52, 16, 5);
    rr(c, x, y, 32, 50, 4); fs(c, '#6b6544', OL); rr(c, x + 4, y + 4, 24, 30, 2); fs(c, '#1b1a12', null);
    for (var k = 0; k < 3; k++) { c.fillStyle = '#3a3420'; c.fillRect(x + 7 + k * 7, y + 9, 4, 20); var up = off ? (k === 1) : true; c.fillStyle = up ? '#b8f35a' : '#ff4057'; c.fillRect(x + 6 + k * 7, up ? y + 9 : y + 22, 6, 7); }
    c.fillStyle = '#e0b43a'; c.fillRect(x + 4, y + 38, 24, 6); c.fillStyle = OL; for (var s = 0; s < 4; s++) c.fillRect(x + 6 + s * 6, y + 38, 3, 6);
  };

  // ---------------------------------------------------------------- storage / oxygen
  Dk.container = function (c, d) {
    var x = d.x, y = d.y, w = d.w * T, hh = d.h * T; sh(c, x + w / 2, y + hh + 6, w / 2 + 2, 8);
    h0(c, x + 2, y - 20, w - 4, 30, '#3f7fb8', '#2a5a8a', hh - 14);
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; for (var k = x + 10; k < x + w - 4; k += 8) { c.beginPath(); c.moveTo(k, y + 12); c.lineTo(k, y + hh - 6); c.stroke(); }
    c.fillStyle = '#e8ecf5'; c.fillRect(x + w / 2 - 16, y + 30, 32, 14); label(c, 'SH-07', x + w / 2, y + 37, '#2a5a8a', 9);
  };
  Dk.shelf = function (c, d) {
    var x = d.x, y = d.y, hh = d.h * T; sh(c, x + 20, y + hh + 4, 18, 5);
    c.fillStyle = '#5a4a3a'; c.fillRect(x + 4, y - 34, 4, hh + 34); c.fillRect(x + 32, y - 34, 4, hh + 34); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(x + 4, y - 34, 4, hh + 34); c.strokeRect(x + 32, y - 34, 4, hh + 34);
    for (var s = 0; s < 4; s++) { var sy = y - 30 + s * 28; c.fillStyle = '#8a6a4f'; c.fillRect(x + 2, sy + 18, 36, 5); c.strokeRect(x + 2, sy + 18, 36, 5); rr(c, x + 8, sy + 2, 12, 16, 2); fs(c, ['#a0794a', '#5f6b8c', '#c0392b', '#3fb868'][s], OL, 2); rr(c, x + 21, sy + 6, 12, 12, 2); fs(c, ['#5f6b8c', '#a0794a', '#ffd166', '#a0794a'][s], OL, 2); }
  };
  Dk.conveyor = function (c, d, t) {
    var x = d.x, y = d.y + 8, w = d.w * T; c.fillStyle = '#1b2236'; rr(c, x + 2, y, w - 4, 24, 6); c.fill(); c.strokeStyle = OL; c.lineWidth = 2.5; c.stroke();
    c.save(); rr(c, x + 6, y + 4, w - 12, 16, 4); c.clip(); c.fillStyle = '#2f3a55'; c.fillRect(x, y, w, 24);
    var off = (t * 30) % 12; c.fillStyle = 'rgba(255,255,255,.12)'; for (var k = x - 12 + off; k < x + w; k += 12) c.fillRect(k, y + 4, 4, 16);
    var bx = x + ((t * 30) % (w + 60)) - 40; h0(c, bx, y - 6, 26, 14, '#a0794a', '#6e5232', 10); c.restore();
    c.fillStyle = '#e0b43a'; c.fillRect(x + 2, y + 24, w - 4, 3);
  };
  Dk.fanfloor = function (c, d, t) {
    var x = d.x + d.w * T / 2, y = d.y + d.h * T / 2; c.fillStyle = '#0b1424'; c.beginPath(); c.arc(x, y, 34, 0, TAU); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#3a4566'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 30, 0, TAU); c.stroke();
    c.save(); c.translate(x, y); c.rotate(t * 5); for (var k = 0; k < 5; k++) { c.rotate(TAU / 5); c.beginPath(); c.ellipse(13, 0, 13, 5, 0.4, 0, TAU); c.fillStyle = '#7f8daa'; c.fill(); } c.restore();
    c.fillStyle = '#b7c3d8'; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(11,15,26,.8)'; c.lineWidth = 2; for (var b = -24; b <= 24; b += 8) { c.beginPath(); c.moveTo(x - 30, y + b); c.lineTo(x + 30, y + b); c.stroke(); }
  };
  Dk.planter = function (c, d, t) {
    var x = d.x, y = d.y, w = d.w * T; h0(c, x + 2, y + 6, w - 4, 10, '#5a3a2a', '#3a2418', 16);
    for (var k = 0; k < 6; k++) { var px = x + 12 + k * ((w - 24) / 5), sw = Math.sin(t * 1.5 + k) * 2; c.strokeStyle = '#2f8f4e'; c.lineWidth = 3; c.beginPath(); c.moveTo(px, y + 10); c.quadraticCurveTo(px + sw, y - 4, px + sw * 2, y - 14); c.stroke(); c.fillStyle = k % 2 ? '#ff6b6b' : '#ffd166'; c.beginPath(); c.arc(px + sw * 2, y - 15, 3.5, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(200,120,255,.18)'; c.fillRect(x + 4, y - 22, w - 8, 3);
  };
  Dk.arrows = function (c, d, t) {
    // floor chevrons that light up in sequence along the corridor
    var x = d.x, y = d.y + 20, w = d.w * T;
    for (var k = 0; k < 4; k++) { var px = x + 10 + k * ((w - 20) / 3), a = 0.15 + 0.35 * Math.max(0, Math.sin(t * 4 - k)); c.strokeStyle = 'rgba(126,200,255,' + a + ')'; c.lineWidth = 3; c.beginPath(); c.moveTo(px - 4, y - 7); c.lineTo(px + 4, y); c.lineTo(px - 4, y + 7); c.stroke(); }
  };

  // ---------------------------------------------------------------- wall pieces (front face of north walls)
  var STARS = []; for (var i = 0; i < 40; i++) STARS.push([Math.random(), Math.random(), Math.random()]);
  Dk.wwin = function (c, d, t) {
    var f = face(d), x = f.x + 3, y = f.y + 2, w = f.w - 6, hh = f.h - 6;
    rr(c, x - 2, y - 2, w + 4, hh + 4, 6); fs(c, '#141a2a', null);
    c.save(); rr(c, x, y, w, hh, 5); c.clip(); c.fillStyle = '#04060d'; c.fillRect(x, y, w, hh);
    var g = c.createLinearGradient(x, y, x + w, y + hh); g.addColorStop(0, 'rgba(90,60,180,.35)'); g.addColorStop(1, 'rgba(20,120,170,.25)'); c.fillStyle = g; c.fillRect(x, y, w, hh);
    var drift = t * 6;
    for (var k = 0; k < Math.max(6, d.w * 8); k++) { var s = STARS[(k + d.tx * 3) % STARS.length], sx = x + ((s[0] * 997 + k * 37 - drift * (0.3 + s[2])) % w + w) % w, sy = y + s[1] * hh; c.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.6 * s[2]) + ')'; c.fillRect(sx, sy, 1.6, 1.6); }
    if (d.w >= 4) { var px = x + w * 0.7, py = y + hh * 0.55; var pg = c.createRadialGradient(px - 6, py - 6, 2, px, py, 22); pg.addColorStop(0, '#ffb37a'); pg.addColorStop(1, '#8a3a5a'); c.fillStyle = pg; c.beginPath(); c.arc(px, py, 20, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,220,180,.45)'; c.lineWidth = 2; c.beginPath(); c.ellipse(px, py, 30, 6, -0.2, 0, TAU); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.10)'; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 22, y); c.lineTo(x + 8, y + hh); c.lineTo(x - 8, y + hh); c.closePath(); c.fill();
    c.restore();
    for (var b = 1; b < d.w; b++) { c.fillStyle = '#141a2a'; c.fillRect(f.x + b * T - 2, y - 2, 4, hh + 4); }
    c.strokeStyle = '#5d6a8a'; c.lineWidth = 2; rr(c, x - 2, y - 2, w + 4, hh + 4, 6); c.stroke();
  };
  Dk.wscreen = function (c, d, t, h) {
    var f = face(d), x = f.x + 5, y = f.y + 3, w = f.w - 10, hh = f.h - 8, off = lightsOut(h);
    rr(c, x - 3, y - 3, w + 6, hh + 6, 5); fs(c, '#1b2236', OL, 2); c.fillStyle = off ? '#050810' : '#071a26'; c.fillRect(x, y, w, hh);
    if (!off) {
      var lb = d.label || 'STATUS'; label(c, lb, x + w / 2, y + 6, '#5ce1e6', 8);
      c.strokeStyle = '#5cf2a4'; c.lineWidth = 1.5; c.beginPath(); for (var k = 0; k <= 24; k++) c.lineTo(x + 4 + k * (w - 8) / 24, y + hh - 6 - (hh - 16) * (0.5 + 0.45 * Math.sin(k * 0.7 + t * 2 + d.tx))); c.stroke();
      c.fillStyle = 'rgba(92,225,230,.08)'; c.fillRect(x, y + ((t * 20) % hh), w, 2);
    }
  };
  Dk.wradar = function (c, d, t, h) {
    var f = face(d), cx = f.x + f.w / 2, cy = f.y + f.h / 2, r = f.h / 2 - 3, off = lightsOut(h);
    rr(c, f.x + 6, f.y + 1, f.w - 12, f.h - 2, 6); fs(c, '#1b2236', OL, 2);
    c.fillStyle = off ? '#050810' : '#062012'; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
    if (off) return;
    c.strokeStyle = 'rgba(92,242,164,.35)'; c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, r * 0.5, 0, TAU); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.lineTo(cx, cy + r); c.stroke();
    var a = t * 2; c.save(); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, a - 0.8, a); c.closePath(); c.fillStyle = 'rgba(92,242,164,.35)'; c.fill(); c.restore();
    for (var k = 0; k < 4; k++) { var ba = k * 1.9 + 0.5, bd = r * (0.3 + 0.15 * k), fade = ((a - ba) % TAU + TAU) % TAU; c.fillStyle = 'rgba(160,255,200,' + Math.max(0, 1 - fade / 3) + ')'; c.fillRect(cx + Math.cos(ba) * bd - 1.5, cy + Math.sin(ba) * bd - 1.5, 3, 3); }
    c.fillStyle = '#b8f35a'; c.fillRect(f.x + f.w - 18, f.y + 6, 4, 4); c.fillStyle = Math.sin(t * 5) > 0 ? '#ff6b6b' : '#3a1b22'; c.fillRect(f.x + 14, f.y + 6, 4, 4);
  };
  Dk.wecg = function (c, d, t, h) {
    var f = face(d), x = f.x + 5, y = f.y + 3, w = f.w - 10, hh = f.h - 8, off = lightsOut(h);
    rr(c, x - 3, y - 3, w + 6, hh + 6, 5); fs(c, '#e8ecf5', OL, 2); c.fillStyle = off ? '#050810' : '#06140e'; c.fillRect(x, y, w, hh);
    if (off) return;
    c.strokeStyle = '#5cf2a4'; c.lineWidth = 2; c.beginPath();
    for (var k = 0; k <= w; k += 2) { var u = ((k + t * 60) % 60) / 60, v = u > 0.4 && u < 0.46 ? -10 : u > 0.46 && u < 0.5 ? 6 : u > 0.5 && u < 0.54 ? -3 : 0; c.lineTo(x + k, y + hh / 2 + v); }
    c.stroke(); label(c, (72 + Math.round(Math.sin(t * 0.7) * 4)) + ' BPM', x + w - 22, y + 6, '#ff8b98', 7);
  };
  Dk.wcross = function (c, d) { var f = face(d), x = f.x + T / 2, y = f.y + f.h / 2; rr(c, x - 14, y - 14, 28, 28, 6); fs(c, '#e8ecf5', OL, 2); c.fillStyle = '#e3263a'; c.fillRect(x - 3.5, y - 10, 7, 20); c.fillRect(x - 10, y - 3.5, 20, 7); };
  Dk.wchute = function (c, d, t) { var f = face(d), x = f.x + 6, y = f.y + 4, w = T - 12; rr(c, x, y, w, f.h - 8, 4); fs(c, '#4b5778', OL, 2); c.fillStyle = '#0b0f1a'; c.fillRect(x + 4, y + 6, w - 8, f.h - 20); c.fillStyle = '#e0b43a'; c.fillRect(x, y + f.h - 12, w, 4); label(c, '♻', x + w / 2, y + 12, '#b8f35a', 10); };
  Dk.wposter = function (c, d, t) {
    // a ScrollHub crew poster: a smiling scroll and a slogan stripe
    var f = face(d), x = f.x + 7, y = f.y + 1, w = T - 14, hh = f.h - 2, v = (d.tx + d.ty) % 3, bg = ['#ff6b6b', '#46b6ff', '#b8f35a'][v];
    c.save(); c.translate(x + w / 2, y + hh / 2); c.rotate((v - 1) * 0.05); rr(c, -w / 2, -hh / 2, w, hh, 2); fs(c, bg, OL, 2);
    c.fillStyle = '#fff4d6'; rr(c, -8, -10, 16, 13, 3); c.fill(); c.fillStyle = OL; c.fillRect(-4, -6, 2, 2); c.fillRect(2, -6, 2, 2); c.fillRect(-3, -1, 6, 1.5);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-w / 2 + 3, hh / 2 - 9, w - 6, 5); c.restore();
  };
  Dk.wpipe = function (c, d, t) {
    var f = face(d), x = f.x, y = f.y + 6, w = f.w;
    [['#8a6a4f', 0], ['#4f8a83', 12]].forEach(function (q) { c.fillStyle = OL; c.fillRect(x, y + q[1] - 1, w, 9); c.fillStyle = q[0]; c.fillRect(x, y + q[1], w, 7); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(x, y + q[1], w, 2); });
    for (var k = 30; k < w; k += 70) { c.fillStyle = '#b7c3d8'; c.fillRect(x + k, y - 3, 6, 24); c.strokeStyle = OL; c.lineWidth = 1.5; c.strokeRect(x + k, y - 3, 6, 24); }
    var u = (t * 0.5) % 1; c.fillStyle = 'rgba(235,240,255,' + (0.4 * (1 - u)) + ')'; c.beginPath(); c.arc(x + w * 0.62, y + 4 - u * 18, 3 + u * 6, 0, TAU); c.fill();
  };
  Dk.wwarn = function (c, d, t) {
    var f = face(d), x = f.x + T / 2, y = f.y + f.h / 2, on = Math.sin(t * 6 + d.tx) > 0;
    c.fillStyle = '#2a3249'; c.fillRect(x - 9, y + 2, 18, 10); c.strokeStyle = OL; c.lineWidth = 2; c.strokeRect(x - 9, y + 2, 18, 10);
    c.beginPath(); c.arc(x, y + 2, 9, Math.PI, 0); c.closePath(); fs(c, on ? '#ff7a59' : '#7a2a1a', OL, 2);
    if (on) { c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createRadialGradient(x, y, 2, x, y, 34); g.addColorStop(0, 'rgba(255,120,80,.55)'); g.addColorStop(1, 'rgba(255,120,80,0)'); c.fillStyle = g; c.fillRect(x - 34, y - 34, 68, 68); c.restore(); }
  };
  Dk.wrad = function (c, d) {
    var f = face(d), x = f.x + T / 2, y = f.y + f.h / 2 + 1;
    c.beginPath(); c.moveTo(x, y - 15); c.lineTo(x + 16, y + 13); c.lineTo(x - 16, y + 13); c.closePath(); fs(c, '#e0b43a', OL, 2);
    c.fillStyle = OL; c.beginPath(); c.arc(x, y + 4, 2.5, 0, TAU); c.fill();
    for (var k = 0; k < 3; k++) { var a = -Math.PI / 2 + k * TAU / 3; c.beginPath(); c.moveTo(x, y + 4); c.arc(x, y + 4, 8, a - 0.45, a + 0.45); c.closePath(); c.fill(); }
  };
  Dk.wbreaker = function (c, d, t, h) {
    var f = face(d), x = f.x + 4, y = f.y + 2, w = f.w - 8, hh = f.h - 4, off = lightsOut(h);
    rr(c, x, y, w, hh, 4); fs(c, '#6b6544', OL, 2);
    var n = Math.floor(w / 14); for (var k = 0; k < n; k++) { var bx = x + 6 + k * ((w - 12) / n), up = !(off && k % 3 === 1); c.fillStyle = '#1b1a12'; c.fillRect(bx, y + 6, 8, hh - 12); c.fillStyle = up ? '#e8ecf5' : '#ff4057'; c.fillRect(bx + 1, up ? y + 7 : y + hh - 15, 6, 8); c.fillStyle = (off && k % 3 === 1) ? '#ff4057' : (Math.sin(t * 3 + k) > -0.6 ? '#b8f35a' : '#2a3a14'); c.fillRect(bx + 2, y + 3, 4, 2); }
  };
  Dk.wsign = function (c, d) {
    var f = face(d), w = Math.min(f.w - 8, Math.max(60, (d.label || '').length * 9 + 20)), x = f.x + (f.w - w) / 2, y = f.y + 6, hh = 20;
    rr(c, x, y, w, hh, 5); fs(c, '#0e182b', '#5ce1e6', 2); label(c, d.label || '', x + w / 2, y + hh / 2 + 1, '#cfefff', 11);
  };
  Dk.wfan = function (c, d, t) {
    var f = face(d); for (var k = 0; k < d.w; k++) { var x = f.x + k * T + T / 2, y = f.y + f.h / 2; c.fillStyle = '#1b2236'; c.beginPath(); c.arc(x, y, 15, 0, TAU); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); c.save(); c.translate(x, y); c.rotate(t * 6 + k); for (var b = 0; b < 4; b++) { c.rotate(TAU / 4); c.fillStyle = '#7f8daa'; c.beginPath(); c.ellipse(6, 0, 6, 2.6, 0.5, 0, TAU); c.fill(); } c.restore(); c.strokeStyle = 'rgba(183,195,216,.6)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 12, 0, TAU); c.stroke(); }
  };
})();
