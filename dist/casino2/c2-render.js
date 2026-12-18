/* Scrolls Casino v2: drawing the building.
   - Floors and walls are drawn once into 8x8-tile chunks and reused (fast on iPads).
   - Props are drawn every frame, sorted by their feet with the people, so you walk behind things.
   - Lighting: the scene is multiplied by a low-resolution light map (dark rooms, warm pools of
     light under chandeliers, coloured glow from slots and neon), then lights are added on top
     softly for a bit of bloom. */
(function () {
  var C2 = window.C2, M = C2.map, T = M.T, TAU = Math.PI * 2;
  var R = C2.render = {};
  // ---------------------------------------------------------------- helpers
  function rnd(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(x, y) { return ((x * 73856093) ^ (y * 19349663)) >>> 0; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, TAU); }
  function shadow(c, x, y, rx, ry, a) { c.fillStyle = 'rgba(0,0,0,' + (a || 0.32) + ')'; ell(c, x, y, rx, ry); c.fill(); }
  function grad(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  R.rr = rr; R.ell = ell; R.shadow = shadow;

  // ---------------------------------------------------------------- floor textures (one tile each, with variants)
  var FLOOR = {
    pave: function (c, r) { c.fillStyle = '#6b6f7d'; c.fillRect(0, 0, T, T); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.strokeRect(1, 1, T - 2, T - 2); dots(c, r, 'rgba(255,255,255,.05)', 14); },
    road: function (c, r, tx, ty) { c.fillStyle = '#34363e'; c.fillRect(0, 0, T, T); dots(c, r, 'rgba(255,255,255,.04)', 20); if (ty === 77 && tx % 3 !== 0) { c.fillStyle = '#f2d14b'; c.fillRect(0, T - 6, T, 5); } },
    asphalt: function (c, r) { c.fillStyle = '#4a4d58'; c.fillRect(0, 0, T, T); dots(c, r, 'rgba(255,255,255,.07)', 26); if (r() < 0.12) { c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.beginPath(); var x = r() * T; c.moveTo(x, 0); c.lineTo(x + (r() - .5) * 20, T * .6); c.lineTo(x + (r() - .5) * 30, T); c.stroke(); } },
    wood: function (c, r, tx, ty) { plank(c, r, '#6d4527', '#5b391f', tx, ty); },
    lightwood: function (c, r, tx, ty) { plank(c, r, '#c99a63', '#b88752', tx, ty); },
    office: function (c, r, tx, ty) { plank(c, r, '#7a5232', '#6a4529', tx, ty); },
    darkcarpet: function (c, r, tx, ty) { carpet(c, r, '#3d2b63', '#4a3576', '#9a7ae0', tx, ty, 'dots'); },
    redcarpet: function (c, r, tx, ty) { carpet(c, r, '#6e1424', '#7c1a2c', '#e0b04a', tx, ty, 'diamond'); },
    bluecarpet: function (c, r, tx, ty) { carpet(c, r, '#14286a', '#1b3380', '#46d3ff', tx, ty, 'swirl'); },
    goldcarpet: function (c, r, tx, ty) { carpet(c, r, '#3a2a10', '#4a3614', '#ffd166', tx, ty, 'diamond'); },
    vipmarble: function (c, r, tx, ty) { marble(c, r, '#2b1a3f', '#3b2556', 'rgba(220,180,255,.18)', tx, ty, '#c9a2ff'); },
    marble: function (c, r, tx, ty) { marble(c, r, '#e9e3d6', '#d9d1c0', 'rgba(120,100,70,.22)', tx, ty, '#b8975a'); },
    neon: function (c, r, tx, ty) { c.fillStyle = (tx + ty) % 2 ? '#2a2148' : '#251d40'; c.fillRect(0, 0, T, T); c.strokeStyle = (tx + ty) % 2 ? 'rgba(255,79,216,.35)' : 'rgba(79,255,224,.3)'; c.lineWidth = 2; c.strokeRect(2, 2, T - 4, T - 4); },
    concrete: function (c, r) { c.fillStyle = '#5b5e66'; c.fillRect(0, 0, T, T); dots(c, r, 'rgba(0,0,0,.12)', 30); },
    grime: function (c, r, tx, ty) { c.fillStyle = (tx + ty) % 2 ? '#56684f' : '#4b5c45'; c.fillRect(0, 0, T, T); dots(c, r, 'rgba(0,0,0,.25)', 18); if (r() < .3) { c.fillStyle = 'rgba(60,40,10,.25)'; ell(c, r() * T, r() * T, 6 + r() * 10, 4 + r() * 6); c.fill(); } }
  };
  function dots(c, r, col, n) { c.fillStyle = col; for (var i = 0; i < n; i++) c.fillRect(r() * T, r() * T, 1 + r() * 2, 1 + r() * 2); }
  function plank(c, r, a, b, tx, ty) {
    for (var i = 0; i < 4; i++) { c.fillStyle = (i + ty) % 2 ? a : b; c.fillRect(0, i * 12, T, 12); c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, i * 12 + 11, T, 1); var off = ((tx * 7 + ty * 3 + i * 5) % 4) * 12; c.fillRect(off, i * 12, 1, 12); }
    c.fillStyle = 'rgba(255,255,255,.05)'; for (var k = 0; k < 6; k++) c.fillRect(r() * T, r() * T, 6 + r() * 10, 1);
  }
  function carpet(c, r, base, alt, trim, tx, ty, pat) {
    c.fillStyle = base; c.fillRect(0, 0, T, T);
    c.save(); c.globalAlpha = .3;
    if (pat === 'diamond') { c.fillStyle = alt; c.beginPath(); c.moveTo(T / 2, 4); c.lineTo(T - 4, T / 2); c.lineTo(T / 2, T - 4); c.lineTo(4, T / 2); c.closePath(); c.fill(); c.strokeStyle = trim; c.globalAlpha = .35; c.lineWidth = 1.5; c.stroke(); c.globalAlpha = .5; c.fillStyle = trim; c.fillRect(T / 2 - 2, T / 2 - 2, 4, 4); }
    else if (pat === 'swirl') { c.strokeStyle = trim; c.globalAlpha = .22; c.lineWidth = 2; c.beginPath(); c.arc((tx % 2) * T, (ty % 2) * T, T * .55, 0, TAU); c.stroke(); c.beginPath(); c.arc(T - (tx % 2) * T, T - (ty % 2) * T, T * .3, 0, TAU); c.stroke(); }
    else { c.fillStyle = trim; c.globalAlpha = .25; for (var i = 0; i < 3; i++) { ell(c, 8 + i * 16, 8 + ((i + tx) % 3) * 16, 2, 2); c.fill(); } }
    c.restore(); dots(c, r, 'rgba(0,0,0,.08)', 40);
  }
  function marble(c, r, a, b, vein, tx, ty, inlay) {
    c.fillStyle = (tx + ty) % 2 ? a : b; c.fillRect(0, 0, T, T);
    c.strokeStyle = vein; c.lineWidth = 1; for (var i = 0; i < 2; i++) { c.beginPath(); var x = r() * T, y = r() * T; c.moveTo(x, y); for (var k = 0; k < 4; k++) { x += (r() - .3) * 18; y += (r() - .5) * 18; c.lineTo(x, y); } c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,.12)'; c.strokeRect(.5, .5, T - 1, T - 1);
    if ((tx + ty) % 4 === 0) { c.fillStyle = inlay; c.globalAlpha = .35; c.beginPath(); c.moveTo(0, 0); c.lineTo(6, 0); c.lineTo(0, 6); c.fill(); c.globalAlpha = 1; }
  }
  var texCache = {};
  function floorTex(type, tx, ty) {
    var v = hash(tx, ty) % 4, key = type + (type === 'road' ? ':' + tx % 3 + ':' + ty : type === 'neon' || type === 'marble' || type === 'vipmarble' || type === 'grime' || type === 'redcarpet' || type === 'bluecarpet' || type === 'darkcarpet' || type === 'goldcarpet' || type === 'wood' || type === 'lightwood' || type === 'office' ? ':' + (tx % 4) + ':' + (ty % 4) : '') + ':' + v;
    var cv = texCache[key]; if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = cv.height = T; var c = cv.getContext('2d');
    (FLOOR[type] || FLOOR.concrete)(c, rnd(hash(tx * 3 + v, ty * 7 + v) + type.length), tx, ty);
    return (texCache[key] = cv);
  }
  // ---------------------------------------------------------------- walls
  var WALLTOP = { S: '#1c1d24', A: '#2a2b30' };
  function wallColors(below) {
    var z = M.ZONES[below] || {};
    if (below === 'L') return ['#f1e9d8', '#c9b78f', '#8a6a35'];
    if (below === 'M') return ['#5a1020', '#3e0a16', '#e0b04a'];
    if (below === 'H') return ['#182a66', '#101d4a', '#46d3ff'];
    if (below === 'V' || below === 'X') return ['#2a173d', '#1c0f2a', '#c9a2ff'];
    if (below === 'G') return ['#16122a', '#0e0b1c', '#ff4fd8'];
    if (below === 'P' || below === 'F') return ['#4a2e18', '#3a2312', '#c99a63'];
    if (below === 'T') return ['#1e1530', '#140e22', '#8f6bff'];
    if (below === 'C') return ['#e8d9c0', '#c8b496', '#a37a45'];
    if (below === 'Q') return ['#4a4d55', '#393b42', '#9aa0aa'];
    if (below === 'O') return ['#3a3f33', '#2b3026', '#7d8a5a'];
    if (z.out || below === 'S' || below === 'A') return ['#8a6f58', '#6d5644', '#e4c07a'];  // the building's outside wall: warm stone
    return ['#555', '#333', '#999'];
  }
  var WALL_H = 42;
  function drawWallTile(c, x, y, tx, ty) {
    var below = ty + 1 < M.ROWS ? M.G[ty + 1][tx] : '#';
    c.fillStyle = '#121019'; c.fillRect(x, y, T, T);
    // top cap
    c.fillStyle = '#1d1a27'; c.fillRect(x, y, T, T - (below !== '#' ? WALL_H : 0));
    c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, y, T, 2);
    if (below !== '#') {
      var col = wallColors(below), fy = y + T - WALL_H;
      c.fillStyle = grad(c, 0, fy, 0, y + T, [[0, col[0]], [1, col[1]]]); c.fillRect(x, fy, T, WALL_H);
      c.fillStyle = col[2]; c.globalAlpha = .7; c.fillRect(x, fy + 3, T, 2); c.fillRect(x, y + T - 4, T, 3); c.globalAlpha = 1;
      if (below === 'H' || below === 'M' || below === 'V') { c.fillStyle = col[2]; c.globalAlpha = .18; for (var i = 0; i < 3; i++) c.fillRect(x + 6 + i * 16, fy + 8, 8, 12); c.globalAlpha = 1; }
      if (M.ZONES[below] && M.ZONES[below].out) { c.fillStyle = 'rgba(0,0,0,.16)'; for (var j = 0; j < 3; j++) c.fillRect(x + (j % 2) * 24, fy + 8 + j * 7, 24, 1); }
    }
  }
  // ---------------------------------------------------------------- chunks
  var CH = 8, chunks = {};
  function chunk(cx, cy) {
    var k = cx + ',' + cy; if (chunks[k]) return chunks[k];
    var cv = document.createElement('canvas'); cv.width = cv.height = CH * T; var c = cv.getContext('2d');
    for (var ty = cy * CH; ty < (cy + 1) * CH && ty < M.ROWS; ty++) for (var tx = cx * CH; tx < (cx + 1) * CH && tx < M.COLS; tx++) {
      var ch = M.G[ty][tx], x = (tx - cx * CH) * T, y = (ty - cy * CH) * T;
      if (ch === '#') { drawWallTile(c, x, y, tx, ty); continue; }
      var z = M.ZONES[ch] || {}; c.drawImage(floorTex(z.floor || 'concrete', tx, ty), x, y);
      // soft shadow along walls above and to the sides
      if (ty > 0 && M.G[ty - 1][tx] === '#') { c.fillStyle = grad(c, 0, y, 0, y + 16, [[0, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(x, y, T, 16); }
      if (tx > 0 && M.G[ty][tx - 1] === '#') { c.fillStyle = grad(c, x, 0, x + 10, 0, [[0, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(x, y, 10, T); }
      if (tx < M.COLS - 1 && M.G[ty][tx + 1] === '#') { c.fillStyle = grad(c, x + T, 0, x + T - 10, 0, [[0, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(x + T - 10, y, 10, T); }
      // carpet borders where two kinds of floor meet
      if (ty > 0 && M.G[ty - 1][tx] !== ch && M.G[ty - 1][tx] !== '#') { c.fillStyle = 'rgba(224,176,74,.55)'; c.fillRect(x, y, T, 3); }
    }
    return (chunks[k] = cv);
  }
  R.drawGround = function (c, vx0, vy0, vx1, vy1) {
    var cs = CH * T;
    for (var cy = Math.max(0, Math.floor(vy0 / cs)); cy <= Math.min(Math.ceil(M.ROWS / CH) - 1, Math.floor(vy1 / cs)); cy++)
      for (var cx = Math.max(0, Math.floor(vx0 / cs)); cx <= Math.min(Math.ceil(M.COLS / CH) - 1, Math.floor(vx1 / cs)); cx++) c.drawImage(chunk(cx, cy), cx * cs, cy * cs);
  };
  // One square of floor (n tiles across, inside one chunk) drawn at dx,dy: used by the reveal to drop the floor in piece by piece.
  R.drawGroundPiece = function (c, tx, ty, n, dx, dy) { var ch = chunk(Math.floor(tx / CH), Math.floor(ty / CH)), sx = (tx % CH) * T, sy = (ty % CH) * T, w = Math.min(n * T, ch.width - sx), h = Math.min(n * T, ch.height - sy); if (w > 0 && h > 0) c.drawImage(ch, sx, sy, w, h, dx, dy, w, h); };
  // Door decorations (velvet ropes, staff signs, glass doors) drawn over the ground
  R.drawDoors = function (c, t, open) {
    M.DOORS.forEach(function (d) {
      var x0 = d.x0 * T, y0 = d.y0 * T, x1 = (d.x1 + 1) * T, y1 = (d.y1 + 1) * T;
      if (d.kind === 'front') { c.fillStyle = 'rgba(160,220,255,.12)'; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.fillStyle = '#e4c07a'; c.fillRect(x0, y0, 4, y1 - y0); c.fillRect(x1 - 4, y0, 4, y1 - y0); c.fillRect((x0 + x1) / 2 - 2, y0, 4, y1 - y0); }
      if (d.kind === 'staff') { c.fillStyle = 'rgba(255,80,80,.12)'; c.fillRect(x0, y0, x1 - x0, y1 - y0); c.strokeStyle = 'rgba(255,90,90,.6)'; c.setLineDash([6, 5]); c.lineWidth = 2; c.strokeRect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4); c.setLineDash([]); }
      if (d.kind === 'velvet') {
        var horiz = (x1 - x0) > (y1 - y0), n = horiz ? (x1 - x0) / T : (y1 - y0) / T;
        c.strokeStyle = '#b3122e'; c.lineWidth = 5; c.beginPath();
        if (horiz) { c.moveTo(x0 + 6, y0 + T / 2); c.quadraticCurveTo((x0 + x1) / 2, y0 + T / 2 + 14 + Math.sin(t * 2) * 2, x1 - 6, y0 + T / 2); }
        else { c.moveTo(x0 + T / 2, y0 + 6); c.quadraticCurveTo(x0 + T / 2 + 10, (y0 + y1) / 2, x0 + T / 2, y1 - 6); }
        if (!open) c.stroke();
        [[x0 + 6, y0 + T / 2], [x1 - 6, horiz ? y0 + T / 2 : y1 - 6]].forEach(function (p) { shadow(c, p[0], p[1] + 6, 7, 3); c.fillStyle = '#e4c07a'; c.fillRect(p[0] - 3, p[1] - 22, 6, 26); ell(c, p[0], p[1] - 24, 6, 6); c.fill(); });
        void n;
      }
    });
  };
  // ---------------------------------------------------------------- lights
  var LS = 4, lcv = null, lc = null, lightSprites = {};
  function lightSprite(col) {
    if (lightSprites[col]) return lightSprites[col];
    var s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s; var c = cv.getContext('2d');
    var g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, col); g.addColorStop(.18, col + 'cc'); g.addColorStop(.5, col + '44'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.fillRect(0, 0, s, s); return (lightSprites[col] = cv);
  }
  // ambient per zone (how dark the room is without lamps)
  function ambient(ch) { var z = M.ZONES[ch]; return z ? z.light : 0.2; }
  // Lighting: a low-res light map (dark night ambient per room + additive coloured lights) multiplies
  // the scene; the lights alone are added back softly as bloom; a vignette darkens the edges.
  var bcv = null, bc = null, vig = null;
  R.lightPass = function (c, cam, W, H, t, extra, night) {
    var lw = Math.ceil(W / LS), lh = Math.ceil(H / LS), PW = c.canvas.width, PH = c.canvas.height;
    if (!lcv || lcv.width !== lw || lcv.height !== lh) { lcv = document.createElement('canvas'); lcv.width = lw; lcv.height = lh; lc = lcv.getContext('2d'); bcv = document.createElement('canvas'); bcv.width = lw; bcv.height = lh; bc = bcv.getContext('2d'); vig = null; }
    lc.globalCompositeOperation = 'source-over'; lc.fillStyle = '#000'; lc.fillRect(0, 0, lw, lh);
    var step = T / 2;
    for (var sy = Math.floor(cam.y / step) * step; sy < cam.y + H / cam.z + step; sy += step) for (var sx = Math.floor(cam.x / step) * step; sx < cam.x + W / cam.z + step; sx += step) {
      var zc = M.zoneAt(sx + 1, sy + 1), a = zc === '#' ? 0.5 : ambient(zc) * (M.ZONES[zc] && M.ZONES[zc].out ? night : 1);
      if (R.ambientMul != null) a *= R.ambientMul;
      var v = (40 + a * 215) * (R.ambientMul != null && R.ambientMul < 1 ? Math.max(.22, R.ambientMul) : 1); lc.fillStyle = 'rgb(' + Math.round(v * .9) + ',' + Math.round(v * .86) + ',' + Math.min(255, Math.round(v * 1.18)) + ')';
      lc.fillRect((sx - cam.x) * cam.z / LS - 1, (sy - cam.y) * cam.z / LS - 1, step * cam.z / LS + 2, step * cam.z / LS + 2);
    }
    lc.filter = 'blur(4px)'; lc.drawImage(lcv, 0, 0); lc.filter = 'none';
    bc.globalCompositeOperation = 'source-over'; bc.clearRect(0, 0, lw, lh); bc.globalCompositeOperation = 'lighter';
    var all = M.LIGHTS.concat(extra || []);
    for (var i = 0; i < all.length; i++) {
      var L = all[i], lx = (L[0] * T - cam.x) * cam.z / LS, ly = (L[1] * T - cam.y) * cam.z / LS, r = L[2] * T * cam.z / LS;
      if (lx < -r || ly < -r || lx > lw + r || ly > lh + r) continue;
      var fl = L[4] ? (0.85 + 0.15 * Math.sin(t * L[4] + i)) : (0.97 + 0.03 * Math.sin(t * 2.3 + i * 1.7));
      bc.globalAlpha = 0.95 * fl; bc.drawImage(lightSprite(L[3]), lx - r, ly - r, r * 2, r * 2);
    }
    bc.globalAlpha = 1;
    lc.globalCompositeOperation = 'lighter'; lc.drawImage(bcv, 0, 0); lc.globalCompositeOperation = 'source-over';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true;
    c.globalCompositeOperation = 'multiply'; c.drawImage(lcv, 0, 0, PW, PH);
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16; c.filter = 'blur(6px)'; c.drawImage(bcv, 0, 0, PW, PH); c.filter = 'none'; c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    if (!vig) { vig = document.createElement('canvas'); vig.width = 256; vig.height = 256; var vg = vig.getContext('2d'), g = vg.createRadialGradient(128, 128, 60, 128, 128, 182); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,2,10,.14)'); vg.fillStyle = g; vg.fillRect(0, 0, 256, 256); }
    c.drawImage(vig, 0, 0, PW, PH);
    c.restore();
  };
  function lightSpriteFor(col) { return lightSprite(col); }
  R.drawProp = function (c, p, t, st) { var f = PROPS[p.k]; if (f) f(c, p.x, p.y, t, p, st || {}); };
  R.propFoot = function (p) { var f = R.FOOT_ADD && R.FOOT_ADD[p.k] != null ? R.FOOT_ADD[p.k] : FOOT[p.k]; return p.y + (f == null ? 0 : f); };

  // ---------------------------------------------------------------- props
  var FOOT = { chandelier: 400, lamp: 6, sign: 220, carpet_red: -400, dancefloor: -400, puddle: -400, neonsign: 220, screen: -60, rope: 4 };
  var NEON = ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d'];
  function label(c, text, x, y, col, size) { c.font = '700 ' + (size || 12) + 'px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(text, x + 1, y + 1); c.fillStyle = col || '#fff'; c.fillText(text, x, y); }
  R.label = label;
  var GAMECOL = { blackjack: '#1f7a46', baccarat: '#14532d', roulette: '#155e3a', craps: '#1e5aa8', sicbo: '#7a1f6e', dragontiger: '#8a1d1d', war: '#365314', threecard: '#0f5f5a', reddog: '#5a3a14', andarbahar: '#4c1d95', highcard: '#3b0764' };
  var PROPS = {
    fountain: function (c, x, y, t) { shadow(c, x, y + 30, 70, 20); c.fillStyle = '#c9c2b4'; ell(c, x, y + 10, 66, 34); c.fill(); c.fillStyle = '#2f7fb8'; ell(c, x, y + 8, 56, 27); c.fill(); for (var i = 0; i < 3; i++) { c.strokeStyle = 'rgba(255,255,255,' + (0.35 - i * .1) + ')'; c.lineWidth = 2; ell(c, x, y + 8, 20 + ((t * 20 + i * 14) % 40), 10 + ((t * 10 + i * 7) % 20)); c.stroke(); } c.fillStyle = '#ddd6c8'; c.fillRect(x - 6, y - 40, 12, 48); ell(c, x, y - 40, 18, 7); c.fill(); for (var k = 0; k < 6; k++) { var a = k / 6 * TAU + t; c.fillStyle = 'rgba(180,230,255,.7)'; ell(c, x + Math.cos(a) * 16, y - 34 + Math.abs(Math.sin(t * 3 + k)) * 30, 2, 3); c.fill(); } },
    palm: function (c, x, y, t) { shadow(c, x + 14, y + 6, 34, 10); c.fillStyle = '#8a5a2b'; c.beginPath(); c.moveTo(x - 5, y + 4); c.quadraticCurveTo(x + 4, y - 40, x - 2, y - 80); c.lineTo(x + 5, y - 80); c.quadraticCurveTo(x + 10, y - 40, x + 5, y + 4); c.fill(); for (var i = 0; i < 7; i++) { var a = i / 7 * TAU + Math.sin(t + x) * .05; c.fillStyle = i % 2 ? '#2f9e44' : '#37b24d'; c.beginPath(); c.moveTo(x + 1, y - 82); c.quadraticCurveTo(x + Math.cos(a) * 30, y - 100 + Math.sin(a) * 18, x + Math.cos(a) * 48, y - 74 + Math.sin(a) * 26); c.quadraticCurveTo(x + Math.cos(a) * 26, y - 84 + Math.sin(a) * 12, x + 1, y - 80); c.fill(); } },
    lamp: function (c, x, y, t) { shadow(c, x, y + 4, 12, 4); c.fillStyle = '#2b2b33'; c.fillRect(x - 3, y - 90, 6, 94); c.fillStyle = '#ffe7a3'; ell(c, x, y - 94, 11, 9); c.fill(); c.fillStyle = 'rgba(255,231,163,.25)'; ell(c, x, y - 94, 22, 18); c.fill(); },
    valet: function (c, x, y) { shadow(c, x, y + 14, 26, 7); c.fillStyle = '#7a1f1f'; rr(c, x - 24, y - 28, 48, 40, 6); c.fill(); c.fillStyle = '#e4c07a'; c.fillRect(x - 24, y - 28, 48, 6); label(c, 'VALET', x, y - 6, '#ffe7a3', 11); },
    sign: function (c, x, y, t) { var w = 340, h = 62, yy = y - 34; c.fillStyle = '#140a24'; rr(c, x - w / 2, yy - h / 2, w, h, 14); c.fill(); c.lineWidth = 4; c.strokeStyle = '#ffd166'; c.stroke(); for (var i = 0; i < 26; i++) { var on = (Math.floor(t * 8) + i) % 4 !== 0; c.fillStyle = on ? '#fff3c4' : '#6b5a2a'; var px = x - w / 2 + 10 + i * ((w - 20) / 25); ell(c, px, yy - h / 2 + 6, 3, 3); c.fill(); ell(c, px, yy + h / 2 - 6, 3, 3); c.fill(); } c.font = '800 34px Fredoka, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff4fd8'; c.shadowBlur = 18; c.fillStyle = '#ffd6f6'; c.fillText('SCROLLS CASINO', x, yy + 2); c.shadowBlur = 0; },
    carpet_red: function (c, x, y) { c.fillStyle = '#8a1022'; c.fillRect(x - 3 * T / 2 - T, y - 2 * T, 4 * T, 4 * T); c.fillStyle = '#e4c07a'; c.fillRect(x - 3 * T / 2 - T, y - 2 * T, 4, 4 * T); c.fillRect(x + 3 * T / 2 + 4, y - 2 * T, 4, 4 * T); },
    cashier: function (c, x, y, t) { shadow(c, x, y + 30, 90, 14); c.fillStyle = '#3a2716'; rr(c, x - 96, y - 40, 192, 70, 8); c.fill(); c.fillStyle = '#c99a63'; c.fillRect(x - 96, y - 40, 192, 10); c.strokeStyle = '#e4c07a'; c.lineWidth = 2; for (var i = 0; i < 9; i++) { c.beginPath(); c.moveTo(x - 90 + i * 22, y - 40); c.lineTo(x - 90 + i * 22, y - 76); c.stroke(); } c.fillStyle = '#e4c07a'; c.fillRect(x - 96, y - 80, 192, 6); label(c, 'CASHIER', x, y - 92, '#ffd166', 15); },
    atm: function (c, x, y, t) { shadow(c, x, y + 8, 22, 6); c.fillStyle = '#2b3242'; rr(c, x - 20, y - 54, 40, 60, 6); c.fill(); c.fillStyle = '#58d0ff'; rr(c, x - 13, y - 46, 26, 18, 3); c.fill(); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(x - 11, y - 44 + ((t * 20) % 14), 22, 2); c.fillStyle = '#9aa0aa'; for (var i = 0; i < 9; i++) c.fillRect(x - 11 + (i % 3) * 8, y - 22 + Math.floor(i / 3) * 6, 6, 4); label(c, 'ATM', x, y - 62, '#58d0ff', 11); },
    infodesk: function (c, x, y) { shadow(c, x, y + 20, 70, 12); c.fillStyle = '#e9e3d6'; c.beginPath(); c.ellipse(x, y, 70, 30, 0, Math.PI, TAU); c.lineTo(x + 70, y + 14); c.ellipse(x, y + 14, 70, 30, 0, 0, Math.PI, false); c.closePath(); c.fill(); c.strokeStyle = '#b8975a'; c.lineWidth = 3; c.stroke(); label(c, 'INFO', x, y + 8, '#8a6a35', 13); },
    chandelier: function (c, x, y, t) { c.save(); c.globalAlpha = .9; for (var i = 0; i < 12; i++) { var a = i / 12 * TAU + t * .2; c.fillStyle = i % 2 ? '#fff4d1' : '#ffd88a'; ell(c, x + Math.cos(a) * 34, y - 150 + Math.sin(a) * 12, 4, 6); c.fill(); } c.strokeStyle = 'rgba(255,230,170,.7)'; c.lineWidth = 3; ell(c, x, y - 150, 34, 12); c.stroke(); c.fillStyle = 'rgba(255,235,190,.18)'; ell(c, x, y - 150, 60, 30); c.fill(); c.restore(); },
    couch: function (c, x, y) { shadow(c, x, y + 16, 60, 10); c.fillStyle = '#5b1630'; rr(c, x - 56, y - 30, 112, 44, 12); c.fill(); c.fillStyle = '#7a1f42'; rr(c, x - 50, y - 12, 100, 24, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x - 46, y - 26, 92, 4); },
    statue: function (c, x, y, t) { shadow(c, x, y + 10, 22, 7); c.fillStyle = '#b8975a'; rr(c, x - 18, y - 10, 36, 20, 3); c.fill(); c.fillStyle = '#e4c07a'; ell(c, x, y - 40, 12, 26); c.fill(); ell(c, x, y - 72, 10, 10); c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; ell(c, x - 4, y - 48, 3, 14); c.fill(); },
    plant: function (c, x, y, t) { shadow(c, x, y + 8, 18, 6); c.fillStyle = '#8a6a35'; rr(c, x - 14, y - 16, 28, 24, 4); c.fill(); for (var i = 0; i < 8; i++) { var a = i / 8 * TAU; c.fillStyle = i % 2 ? '#2f9e44' : '#40c057'; ell(c, x + Math.cos(a) * 12, y - 34 + Math.sin(a) * 9 + Math.sin(t + i) * 1.2, 9, 6); c.fill(); } },
    board: function (c, x, y, t) { c.fillStyle = '#140a24'; rr(c, x - 110, y - 112, 220, 70, 8); c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.stroke(); label(c, 'TOP WINNERS TODAY', x, y - 96, '#ffd166', 13); c.fillStyle = 'rgba(255,209,102,.5)'; for (var i = 0; i < 3; i++) c.fillRect(x - 90, y - 82 + i * 11, 180 * (1 - i * .22), 5); },
    mirror: function (c, x, y, t) { c.fillStyle = '#a37a45'; rr(c, x - 30, y - 104, 60, 92, 8); c.fill(); c.fillStyle = grad(c, x - 26, y - 100, x + 26, y - 16, [[0, '#cfe9ff'], [.5, '#8fb7d8'], [1, '#dff2ff']]); rr(c, x - 25, y - 99, 50, 82, 5); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.save(); c.beginPath(); rr(c, x - 25, y - 99, 50, 82, 5); c.clip(); c.translate(((t * 30) % 140) - 70, 0); c.fillRect(x - 20, y - 110, 8, 110); c.restore(); },
    booth: function (c, x, y, t, p, st) { shadow(c, x, y + 20, 40, 8); c.fillStyle = '#c8b496'; c.fillRect(x - 40, y - 70, 80, 90); c.fillStyle = '#8a1d3a'; var open = st.open ? 0.3 : 1; for (var i = 0; i < 8; i++) { c.fillRect(x - 38 + i * 9.5 * open, y - 66, 8, 82); } c.fillStyle = '#e4c07a'; c.fillRect(x - 42, y - 72, 84, 4); },
    rack: function (c, x, y, t) { shadow(c, x, y + 12, 30, 7); c.fillStyle = '#555'; c.fillRect(x - 30, y - 52, 60, 4); c.fillRect(x - 28, y - 52, 3, 60); c.fillRect(x + 25, y - 52, 3, 60); for (var i = 0; i < 6; i++) { c.fillStyle = NEON[i % 5]; rr(c, x - 26 + i * 9, y - 48, 8, 36, 3); c.fill(); } },
    bench: function (c, x, y) { shadow(c, x, y + 8, 40, 6); c.fillStyle = '#a37a45'; rr(c, x - 40, y - 12, 80, 18, 4); c.fill(); },
    bar: function (c, x, y, t) { shadow(c, x, y + 50, 150, 26); c.fillStyle = '#3a1f0f'; rr(c, x - 150, y - 60, 300, 130, 60); c.fill(); c.fillStyle = '#5a3218'; rr(c, x - 136, y - 50, 272, 106, 50); c.fill(); c.fillStyle = '#1a0e07'; rr(c, x - 100, y - 26, 200, 56, 28); c.fill(); for (var i = 0; i < 14; i++) { c.fillStyle = NEON[i % 5]; c.globalAlpha = .8; rr(c, x - 90 + i * 13, y - 18 - (i % 3) * 3, 6, 16 + (i % 3) * 3, 2); c.fill(); } c.globalAlpha = 1; c.strokeStyle = '#e0b04a'; c.lineWidth = 3; rr(c, x - 150, y - 60, 300, 130, 60); c.stroke(); for (var s = 0; s < 12; s++) { var a = s / 12 * TAU; var sx = x + Math.cos(a) * 170, sy = y + 5 + Math.sin(a) * 82; shadow(c, sx, sy + 8, 10, 4); c.fillStyle = '#8a1022'; ell(c, sx, sy, 11, 8); c.fill(); } label(c, 'THE CENTRE BAR', x, y - 76, '#ffd166', 14); },
    table: function (c, x, y, t, p, st) { var felt = GAMECOL[p.g] || '#1f7a46'; shadow(c, x, y + 34, 96, 18); c.fillStyle = '#3a1f0f'; c.beginPath(); c.ellipse(x, y, 98, 52, 0, 0, TAU); c.fill(); c.fillStyle = felt; c.beginPath(); c.ellipse(x, y - 2, 86, 42, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,230,160,.55)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 2, 70, 30, 0, 0, TAU); c.stroke(); c.fillStyle = '#e0b04a'; c.fillRect(x - 98, y - 4, 196, 3); for (var i = 0; i < 5; i++) { var a = Math.PI * (.15 + i * .175); c.fillStyle = '#8a1022'; ell(c, x + Math.cos(a) * 104, y + Math.sin(a) * 60 + 6, 11, 8); c.fill(); } var nm = (C2.GAMES && C2.GAMES[p.g] && C2.GAMES[p.g].name) || p.g; label(c, nm.toUpperCase(), x, y - 4, 'rgba(255,240,200,.85)', 13); if (st.hot) { c.strokeStyle = 'rgba(255,209,102,' + (0.4 + 0.4 * Math.sin(t * 5)) + ')'; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y, 104, 58, 0, 0, TAU); c.stroke(); } },
    pillar: function (c, x, y) { shadow(c, x + 8, y + 10, 24, 8); c.fillStyle = grad(c, x - 18, 0, x + 18, 0, [[0, '#d9c9a5'], [.5, '#fff4dc'], [1, '#b8975a']]); c.fillRect(x - 18, y - 120, 36, 126); c.fillStyle = '#e0b04a'; c.fillRect(x - 22, y - 124, 44, 8); c.fillRect(x - 22, y, 44, 8); },
    wheelbig: function (c, x, y, t, p, st) { shadow(c, x, y + 20, 50, 12); c.fillStyle = '#3a1f0f'; c.fillRect(x - 6, y - 40, 12, 60); var R0 = 62, cy = y - 110, rot = st.rot != null ? st.rot : t * .3; for (var i = 0; i < 20; i++) { c.fillStyle = ['#ff5c6c', '#ffd166', '#2bd576', '#3a86ff', '#b185ff'][i % 5]; c.beginPath(); c.moveTo(x, cy); c.arc(x, cy, R0, rot + i / 20 * TAU, rot + (i + 1) / 20 * TAU); c.closePath(); c.fill(); } c.strokeStyle = '#e0b04a'; c.lineWidth = 5; c.beginPath(); c.arc(x, cy, R0, 0, TAU); c.stroke(); c.fillStyle = '#e0b04a'; ell(c, x, cy, 10, 10); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, cy - R0 - 12); c.lineTo(x - 8, cy - R0 + 4); c.lineTo(x + 8, cy - R0 + 4); c.fill(); },
    desk: function (c, x, y) { shadow(c, x, y + 18, 60, 10); c.fillStyle = '#5a3a1e'; rr(c, x - 60, y - 30, 120, 46, 6); c.fill(); c.fillStyle = '#2b3242'; c.fillRect(x - 30, y - 44, 30, 20); c.fillStyle = '#58d0ff'; c.fillRect(x - 27, y - 41, 24, 14); c.fillStyle = '#fff'; c.fillRect(x + 14, y - 26, 20, 14); },
    monitors: function (c, x, y, t) { shadow(c, x, y + 8, 40, 7); c.fillStyle = '#1b1e26'; c.fillRect(x - 40, y - 50, 80, 50); for (var i = 0; i < 4; i++) { c.fillStyle = 'hsl(' + ((i * 60 + t * 20) % 360) + ',40%,35%)'; c.fillRect(x - 37 + (i % 2) * 38, y - 47 + Math.floor(i / 2) * 23, 36, 21); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x - 37 + (i % 2) * 38, y - 47 + Math.floor(i / 2) * 23 + ((t * 30 + i * 7) % 21), 36, 1); } },
    safe: function (c, x, y) { shadow(c, x, y + 8, 22, 6); c.fillStyle = '#4a4d55'; rr(c, x - 22, y - 44, 44, 50, 4); c.fill(); c.strokeStyle = '#9aa0aa'; c.lineWidth = 3; c.beginPath(); c.arc(x, y - 20, 9, 0, TAU); c.stroke(); },
    slot: function (c, x, y, t, p, st) { var col = { neon7s: '#ff4fd8', pharaoh: '#ffd166', fruitfrenzy: '#2bd576', sharkbite: '#3a86ff' }[p.g] || '#ff4fd8'; shadow(c, x, y + 10, 22, 6); c.fillStyle = '#20183a'; rr(c, x - 21, y - 74, 42, 82, 8); c.fill(); c.fillStyle = col; rr(c, x - 21, y - 74, 42, 14, 6); c.fill(); c.fillStyle = '#0b0b14'; rr(c, x - 15, y - 54, 30, 24, 3); c.fill(); for (var i = 0; i < 3; i++) { var sy = ((st.spin ? t * 400 : 0) + i * 31 + x) % 24; c.fillStyle = ['#ffd166', '#ff5c6c', '#2bd576'][i]; c.fillRect(x - 13 + i * 10, y - 52 + sy * .6, 7, 7); } c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(x - 15, y - 54, 30, 3); c.fillStyle = '#c9c2b4'; c.fillRect(x + 21, y - 50, 4, 20); c.fillStyle = '#ff5c6c'; ell(c, x + 23, y - 52, 5, 5); c.fill(); c.fillStyle = (Math.floor(t * 3 + x) % 2) ? col : '#fff'; c.globalAlpha = .9; c.fillRect(x - 16, y - 24, 32, 4); c.globalAlpha = 1; },
    slotgold: function (c, x, y, t, p, st) { PROPS.slot(c, x, y, t, { g: 'pharaoh' }, st); c.strokeStyle = 'rgba(255,209,102,' + (.5 + .4 * Math.sin(t * 4 + x)) + ')'; c.lineWidth = 3; rr(c, x - 22, y - 75, 44, 84, 8); c.stroke(); },
    kenoboard: function (c, x, y, t, p, st) { c.fillStyle = '#0b0b20'; rr(c, x - 150, y - 150, 300, 110, 8); c.fill(); c.strokeStyle = '#46d3ff'; c.lineWidth = 3; c.stroke(); label(c, 'KENO', x, y - 136, '#46d3ff', 15); var hit = st.balls || []; for (var i = 0; i < 40; i++) { var bx = x - 132 + (i % 10) * 29, by = y - 116 + Math.floor(i / 10) * 18; var on = hit.indexOf(i + 1) >= 0 || (!hit.length && ((i * 7 + Math.floor(t * 2)) % 11 === 0)); c.fillStyle = on ? '#ffd166' : 'rgba(255,255,255,.12)'; ell(c, bx, by, 8, 7); c.fill(); c.fillStyle = on ? '#241a00' : 'rgba(255,255,255,.5)'; c.font = '600 8px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, bx, by); } },
    kenoseat: function (c, x, y) { shadow(c, x, y + 8, 26, 6); c.fillStyle = '#14286a'; rr(c, x - 28, y - 20, 56, 26, 6); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - 10, y - 30, 20, 10); },
    kiosk: function (c, x, y, t, p) { shadow(c, x, y + 8, 26, 7); c.fillStyle = '#2b1a3f'; rr(c, x - 26, y - 70, 52, 76, 8); c.fill(); c.fillStyle = p.g === 'bingo' ? '#ff6b3d' : '#ffd166'; rr(c, x - 20, y - 62, 40, 30, 4); c.fill(); label(c, p.g === 'bingo' ? 'BINGO' : 'SCRATCH', x, y - 47, '#241a00', 9); },
    pachinko: function (c, x, y, t) { shadow(c, x, y + 8, 26, 7); c.fillStyle = '#d6336c'; rr(c, x - 26, y - 92, 52, 98, 8); c.fill(); c.fillStyle = '#fff4f8'; rr(c, x - 20, y - 86, 40, 62, 4); c.fill(); c.fillStyle = '#999'; for (var i = 0; i < 18; i++) { ell(c, x - 15 + (i % 6) * 6 + (Math.floor(i / 6) % 2) * 3, y - 78 + Math.floor(i / 6) * 14, 1.4, 1.4); c.fill(); } c.fillStyle = '#c0c0c8'; ell(c, x - 12 + ((t * 30) % 24), y - 80 + ((t * 50) % 50), 3, 3); c.fill(); },
    pokertable: function (c, x, y, t) { shadow(c, x, y + 40, 120, 20); c.fillStyle = '#3a1f0f'; rr(c, x - 120, y - 50, 240, 100, 50); c.fill(); c.fillStyle = '#0f5f3a'; rr(c, x - 108, y - 40, 216, 80, 40); c.fill(); for (var i = 0; i < 5; i++) { c.fillStyle = '#fff'; rr(c, x - 44 + i * 18, y - 12, 14, 20, 2); c.fill(); } for (var s = 0; s < 8; s++) { var a = s / 8 * TAU; shadow(c, x + Math.cos(a) * 140, y + Math.sin(a) * 68 + 8, 12, 4); c.fillStyle = '#5a1020'; ell(c, x + Math.cos(a) * 140, y + Math.sin(a) * 68, 13, 10); c.fill(); } },
    vpoker: function (c, x, y, t) { PROPS.slot(c, x, y, t, { g: 'neon7s' }, {}); label(c, 'POKER', x, y - 80, '#ff4fd8', 10); },
    lamp_shade: function (c, x, y) { c.fillStyle = 'rgba(40,24,10,.9)'; c.beginPath(); c.moveTo(x - 40, y - 150); c.lineTo(x + 40, y - 150); c.lineTo(x + 28, y - 176); c.lineTo(x - 28, y - 176); c.fill(); },
    screen: function (c, x, y, t, p, st) { var w = 560, h = 190, yy = y - 70; c.fillStyle = '#05050c'; rr(c, x - w / 2 - 8, yy - h / 2 - 8, w + 16, h + 16, 10); c.fill(); c.fillStyle = '#1d6b2a'; c.fillRect(x - w / 2, yy - h / 2, w, h); c.fillStyle = '#2b8a3e'; for (var i = 0; i < 6; i++) c.fillRect(x - w / 2, yy - h / 2 + 10 + i * 30, w, 2); var pos = st.race || null; for (var k = 0; k < 6; k++) { var hx = x - w / 2 + 20 + (pos ? pos[k] : (Math.sin(t * .5 + k) * .5 + .5) * .9) * (w - 60); var hy = yy - h / 2 + 22 + k * 30; c.fillStyle = ['#ff5c6c', '#ffd166', '#3a86ff', '#2bd576', '#b185ff', '#ff6b3d'][k]; ell(c, hx, hy, 14, 8); c.fill(); c.fillStyle = '#3a1f0f'; ell(c, hx + 12, hy - 4, 6, 5); c.fill(); } c.fillStyle = '#fff'; c.fillRect(x + w / 2 - 30, yy - h / 2, 4, h); label(c, 'DERBY', x, yy - h / 2 - 22, '#8fd3ff', 18); },
    rocketpad: function (c, x, y, t, p, st) { shadow(c, x, y + 20, 70, 16); c.fillStyle = '#2b2b33'; ell(c, x, y + 6, 66, 24); c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = 3; c.setLineDash([10, 8]); ell(c, x, y + 6, 56, 18); c.stroke(); c.setLineDash([]); var lift = st.lift || 0; c.fillStyle = '#e9ecef'; c.beginPath(); c.moveTo(x, y - 110 - lift); c.quadraticCurveTo(x + 22, y - 70 - lift, x + 16, y - 20 - lift); c.lineTo(x - 16, y - 20 - lift); c.quadraticCurveTo(x - 22, y - 70 - lift, x, y - 110 - lift); c.fill(); c.fillStyle = '#ff5c6c'; ell(c, x, y - 70 - lift, 8, 8); c.fill(); c.fillStyle = 'rgba(255,170,60,' + (.6 + .3 * Math.sin(t * 20)) + ')'; c.beginPath(); c.moveTo(x - 12, y - 20 - lift); c.lineTo(x, y + 10 - lift + Math.sin(t * 30) * 6); c.lineTo(x + 12, y - 20 - lift); c.fill(); label(c, 'ROCKET', x, y + 44, '#ffd166', 12); },
    stage: function (c, x, y, t) { shadow(c, x, y + 30, 110, 14); c.fillStyle = '#3b2556'; rr(c, x - 110, y - 40, 220, 70, 8); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - 60, y - 36, 120, 4); c.fillRect(x - 60, y - 36, 4, 40); c.fillRect(x + 56, y - 36, 4, 40); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x - 56 + i * 22, y - 32); c.lineTo(x - 56 + i * 22, y + 2); c.stroke(); } label(c, 'PENALTY SHOOTOUT', x, y + 22, '#c9a2ff', 11); },
    seat: function (c, x, y) { shadow(c, x, y + 6, 14, 4); c.fillStyle = '#5a1020'; rr(c, x - 14, y - 16, 28, 22, 6); c.fill(); c.fillStyle = '#7a1a2c'; rr(c, x - 14, y - 22, 28, 10, 4); c.fill(); },
    vipbar: function (c, x, y, t) { shadow(c, x, y + 26, 150, 14); c.fillStyle = '#1c0f2a'; rr(c, x - 150, y - 40, 300, 70, 10); c.fill(); c.strokeStyle = '#c9a2ff'; c.lineWidth = 3; c.stroke(); for (var i = 0; i < 16; i++) { c.fillStyle = ['#ffd166', '#c9a2ff', '#4fffe0'][i % 3]; c.globalAlpha = .85; rr(c, x - 130 + i * 16, y - 66 - (i % 2) * 4, 7, 22 + (i % 2) * 4, 2); c.fill(); } c.globalAlpha = 1; label(c, 'VIP BAR', x, y - 2, '#c9a2ff', 13); },
    vault: function (c, x, y, t) { shadow(c, x, y + 14, 50, 10); c.fillStyle = '#4a4d55'; rr(c, x - 50, y - 96, 100, 106, 10); c.fill(); c.fillStyle = '#6b707a'; c.beginPath(); c.arc(x, y - 44, 36, 0, TAU); c.fill(); c.strokeStyle = '#ffd166'; c.lineWidth = 4; c.stroke(); for (var i = 0; i < 6; i++) { var a = i / 6 * TAU + t * .5; c.strokeStyle = '#c9c2b4'; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - 44); c.lineTo(x + Math.cos(a) * 26, y - 44 + Math.sin(a) * 26); c.stroke(); } label(c, 'CRACK THE VAULT', x, y + 22, '#ffd166', 11); },
    rope: function (c, x, y) { },
    cabinet: function (c, x, y, t, p) { var g = (C2.GAMES && C2.GAMES[p.g]) || {}, col = g.color || NEON[Math.round(x / 48) % 5]; shadow(c, x, y + 10, 26, 7); c.fillStyle = '#16122a'; rr(c, x - 26, y - 88, 52, 96, 8); c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.shadowColor = col; c.shadowBlur = 12; rr(c, x - 26, y - 88, 52, 96, 8); c.stroke(); c.shadowBlur = 0; c.fillStyle = '#05050c'; rr(c, x - 20, y - 78, 40, 34, 4); c.fill(); c.fillStyle = col; c.globalAlpha = .55 + .35 * Math.sin(t * 3 + x); c.font = '700 20px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.icon || '★', x, y - 61); c.globalAlpha = 1; c.fillStyle = '#2b2b40'; rr(c, x - 20, y - 36, 40, 14, 3); c.fill(); c.fillStyle = '#ff5c6c'; ell(c, x - 8, y - 29, 4, 4); c.fill(); c.fillStyle = '#ffd166'; ell(c, x + 8, y - 29, 4, 4); c.fill(); label(c, (g.short || g.name || p.g).toUpperCase(), x, y - 98, col, 10); },
    neonsign: function (c, x, y, t) { c.font = '800 46px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff4fd8'; c.shadowBlur = 22; c.fillStyle = (Math.floor(t * 2) % 7) ? '#ffc9f2' : '#6b2a5a'; c.fillText('ARCADE', x, y - 40); c.shadowBlur = 0; },
    dancefloor: function (c, x, y, t) { for (var i = 0; i < 6; i++) for (var j = 0; j < 4; j++) { c.fillStyle = NEON[(i + j + Math.floor(t * 3)) % 5]; c.globalAlpha = .28; c.fillRect(x - 3 * T + i * T, y - 2 * T + j * T, T - 2, T - 2); } c.globalAlpha = 1; },
    shark: function (c, x, y, t) { shadow(c, x, y + 26, 70, 12); c.fillStyle = '#2b1d10'; rr(c, x - 70, y - 30, 140, 56, 6); c.fill(); c.fillStyle = '#3d2b18'; c.fillRect(x - 70, y - 30, 140, 8); c.fillStyle = '#e9e3d6'; c.fillRect(x - 40, y - 26, 26, 18); c.fillStyle = '#2bd576'; ell(c, x + 30, y - 18, 10, 5); c.fill(); c.fillStyle = '#9bff7a'; c.globalAlpha = .7 + .3 * Math.sin(t * 6); c.font = '800 20px Fredoka,system-ui'; c.textAlign = 'center'; c.fillText("SAL'S LOANS", x, y - 120); c.globalAlpha = 1; },
    dumpster: function (c, x, y) { shadow(c, x, y + 14, 40, 8); c.fillStyle = '#2f6b3a'; rr(c, x - 40, y - 34, 80, 48, 4); c.fill(); c.fillStyle = '#245530'; c.fillRect(x - 42, y - 38, 84, 8); },
    puddle: function (c, x, y, t) { c.fillStyle = 'rgba(80,120,160,.35)'; ell(c, x, y, 40, 14); c.fill(); c.strokeStyle = 'rgba(200,230,255,' + (.25 + .15 * Math.sin(t * 2 + x)) + ')'; c.lineWidth = 1.5; ell(c, x + Math.sin(t) * 4, y, 18, 6); c.stroke(); },
    crates: function (c, x, y) { shadow(c, x, y + 10, 30, 7); c.fillStyle = '#8a5a2b'; c.fillRect(x - 30, y - 40, 34, 34); c.fillRect(x - 4, y - 26, 30, 30); c.strokeStyle = '#5a3a1e'; c.lineWidth = 2; c.strokeRect(x - 30, y - 40, 34, 34); c.strokeRect(x - 4, y - 26, 30, 30); },
    fireescape: function (c, x, y) { c.strokeStyle = '#3b3f46'; c.lineWidth = 3; for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x - 30, y - 10 - i * 12); c.lineTo(x + 30, y - 10 - i * 12); c.stroke(); } },
    car: function (c, x, y, t) { shadow(c, x, y + 20, 76, 14); c.fillStyle = '#7a1f1f'; rr(c, x - 76, y - 36, 152, 56, 18); c.fill(); c.fillStyle = '#2b3242'; rr(c, x - 40, y - 30, 80, 30, 8); c.fill(); c.fillStyle = 'rgba(160,220,255,.35)'; rr(c, x - 36, y - 27, 72, 20, 6); c.fill(); c.fillStyle = '#111'; [[-50, 18], [50, 18]].forEach(function (w) { ell(c, x + w[0], y + w[1], 14, 7); c.fill(); }); c.fillStyle = '#ffe7a3'; ell(c, x + 72, y - 6, 4, 6); c.fill(); },
    barrel: function (c, x, y, t) { shadow(c, x, y + 8, 18, 5); c.fillStyle = '#4a3a2a'; rr(c, x - 16, y - 40, 32, 46, 6); c.fill(); c.fillStyle = 'rgba(255,140,40,' + (.6 + .3 * Math.sin(t * 12)) + ')'; ell(c, x, y - 44 - Math.abs(Math.sin(t * 8)) * 6, 10, 14); c.fill(); },
    locker: function (c, x, y) { c.fillStyle = '#6b707a'; c.fillRect(x - 18, y - 70, 36, 76); c.strokeStyle = '#4a4d55'; c.lineWidth = 2; c.strokeRect(x - 18, y - 70, 36, 76); c.fillStyle = '#333'; for (var i = 0; i < 3; i++) c.fillRect(x - 10, y - 62 + i * 4, 20, 2); }
  };
  R.PROPS = PROPS;
})();
