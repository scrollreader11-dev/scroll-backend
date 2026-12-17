/* Scrolls Casino v2: detailed furniture models.
   Rule for this file: nothing floats. Anything up high hangs from a chain, rod, cable or cord that
   runs up to a ceiling canopy, or is bolted to a wall with brackets, or stands on legs, posts or a
   truss with base plates on the floor.
   Static parts are drawn once into a cached sprite (2x for sharpness) and reused; only the moving
   parts (bulbs, reels, crystals, screens) are drawn every frame. */
(function () {
  var C2 = window.C2, R = C2.render, P = R.PROPS, TAU = Math.PI * 2, rr = R.rr, ell = R.ell, shadow = R.shadow, label = R.label;
  // ---------------------------------------------------------------- materials
  function lg(c, x0, y0, x1, y1, st) { var g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rg(c, x, y, r, st) { var g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  var GOLD = [[0, '#fff3c0'], [.3, '#f2c14e'], [.65, '#b8822a'], [1, '#6e4a12']];
  var CHROME = [[0, '#f7f9fc'], [.35, '#c3c9d3'], [.6, '#7c8593'], [1, '#dde2ea']];
  var STEEL = [[0, '#7a808a'], [.5, '#4a4f58'], [1, '#2e3238']];
  var WOOD = [[0, '#8a5a2b'], [.5, '#6d4527'], [1, '#4a2c15']];
  function gold(c, x0, y0, x1, y1) { return lg(c, x0, y0, x1, y1, GOLD); }
  function chrome(c, x0, y0, x1, y1) { return lg(c, x0, y0, x1, y1, CHROME); }
  function steel(c, x0, y0, x1, y1) { return lg(c, x0, y0, x1, y1, STEEL); }
  // ---------------------------------------------------------------- supports
  // A chain hanging straight down from a ceiling canopy at y0 to y1.
  function chain(c, x, y0, y1, col, w) {
    c.save(); c.lineCap = 'round'; c.strokeStyle = col || '#c9a24a'; c.lineWidth = w || 1.6;
    for (var y = y0, i = 0; y < y1; y += 5, i++) { c.beginPath(); if (i % 2) c.ellipse(x, y + 2.5, 2.4, 3.2, 0, 0, TAU); else { c.moveTo(x - 0.8, y); c.lineTo(x - 0.8, y + 5); c.moveTo(x + 0.8, y); c.lineTo(x + 0.8, y + 5); } c.stroke(); }
    c.restore();
  }
  function rod(c, x0, y0, x1, y1, w) { c.strokeStyle = lg(c, x0 - w, 0, x0 + w, 0, STEEL); c.lineWidth = w || 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  function cable(c, x0, y0, x1, y1, sag) { c.strokeStyle = 'rgba(30,30,36,.9)'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + (sag || 0), x1, y1); c.stroke(); }
  // Ceiling canopy: the plate a fixture hangs from. The ceiling itself is out of view, so it fades up into the dark.
  function canopy(c, x, y, r) {
    r = r || 12;
    c.fillStyle = lg(c, 0, y - 40, 0, y, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.35)']]); c.fillRect(x - r - 6, y - 40, (r + 6) * 2, 40);
    c.fillStyle = gold(c, x - r, y - 4, x + r, y + 4); ell(c, x, y, r, r * .38); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, x - r * .3, y - 1, r * .4, r * .12); c.fill();
    c.fillStyle = '#6e4a12'; ell(c, x, y + 3, 3, 2); c.fill();
  }
  function bolt(c, x, y, r) { c.fillStyle = chrome(c, x - 2, y - 2, x + 2, y + 2); ell(c, x, y, r || 2, r || 2); c.fill(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = .7; c.stroke(); }
  function plate(c, x, y, w, h) { c.fillStyle = steel(c, x, y, x, y + h); rr(c, x - w / 2, y - h / 2, w, h, 2); c.fill(); bolt(c, x - w / 2 + 3, y, 1.4); bolt(c, x + w / 2 - 3, y, 1.4); }
  // Upright post standing on the floor at yf with a base plate and a shadow.
  function post(c, x, yt, yf, w, mat) {
    shadow(c, x + 3, yf + 2, w * 1.6, w * .55, .3);
    c.fillStyle = (mat || steel)(c, x - w / 2, 0, x + w / 2, 0); c.fillRect(x - w / 2, yt, w, yf - yt);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x - w / 2 + 1, yt, 1.5, yf - yt);
    c.fillStyle = (mat || steel)(c, x - w, yf - 3, x + w, yf + 3); ell(c, x, yf, w * 1.25, w * .45); c.fill();
  }
  // Lattice truss (stage rigging) between yt and yf.
  function truss(c, x, yt, yf, w) {
    shadow(c, x + 4, yf + 3, w + 6, 5, .35);
    c.strokeStyle = '#9aa2ae'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(x - w / 2, yt); c.lineTo(x - w / 2, yf); c.moveTo(x + w / 2, yt); c.lineTo(x + w / 2, yf); c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = '#7c8593'; c.beginPath();
    for (var y = yt, i = 0; y < yf - 1; y += w, i++) { var y2 = Math.min(yf, y + w); c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y2); c.moveTo(x - w / 2, y2); c.lineTo(x + w / 2, y2); }
    c.stroke();
    c.fillStyle = steel(c, x - w, yf, x + w, yf); rr(c, x - w / 2 - 5, yf - 3, w + 10, 6, 2); c.fill(); bolt(c, x - w / 2 - 2, yf, 1.3); bolt(c, x + w / 2 + 2, yf, 1.3);
  }
  // Wall bracket: a steel arm with a diagonal brace, bolted to the wall at (x, yw) and holding at (x, yh).
  function bracket(c, x, yw, yh) {
    c.fillStyle = steel(c, x - 3, 0, x + 3, 0); c.fillRect(x - 3, Math.min(yw, yh), 6, Math.abs(yh - yw));
    c.strokeStyle = '#4a4f58'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, yw); c.lineTo(x + 10, (yw + yh) / 2); c.lineTo(x, yh); c.stroke();
    plate(c, x, yw, 16, 8);
  }
  R.support = { chain: chain, canopy: canopy, bracket: bracket, post: post, truss: truss, rod: rod, cable: cable, bolt: bolt };
  // ---------------------------------------------------------------- sprite cache
  var SPR = {};
  function spr(key, w, h, ax, ay, fn) {
    var s = SPR[key]; if (s) return s;
    var k = 2, cv = document.createElement('canvas'); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k);
    var g = cv.getContext('2d'); g.scale(k, k); g.translate(ax, ay); fn(g);
    return (SPR[key] = { cv: cv, w: w, h: h, ax: ax, ay: ay });
  }
  function blit(c, s, x, y) { c.drawImage(s.cv, x - s.ax, y - s.ay, s.w, s.h); }
  function bulb(c, x, y, r, col, a) { c.fillStyle = rg(c, x, y, r * 3.2, [[0, col], [.25, col.length === 7 ? col + '99' : col], [1, 'rgba(0,0,0,0)']]); c.globalAlpha = a == null ? 1 : a; ell(c, x, y, r * 3.2, r * 3.2); c.fill(); c.globalAlpha = 1; c.fillStyle = '#fffbe8'; ell(c, x, y, r, r); c.fill(); }

  // ================================================================ hanging fixtures
  // Crystal chandelier: canopy → chain → stem → two rings of candle arms → crystal drops.
  P.chandelier = function (c, x, y, t) {
    var H = 132, cy = y - H, sw = Math.sin(t * .8 + x) * 1.2;
    canopy(c, x, cy - 96, 14); chain(c, x, cy - 92, cy - 34, '#d8b45a', 1.8);
    c.save(); c.translate(sw * .3, 0);
    // back half of the big ring + back arms
    function ring(rx, ry, yy, front) { c.strokeStyle = gold(c, x - rx, yy, x + rx, yy); c.lineWidth = 3.2; c.beginPath(); c.ellipse(x, yy, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); c.stroke(); }
    function arms(n, rx, ry, yy, front, size) {
      for (var i = 0; i < n; i++) {
        var a = i / n * TAU + .2, px = x + Math.cos(a) * rx, py = yy + Math.sin(a) * ry; if ((Math.sin(a) > 0) !== front) continue;
        c.strokeStyle = '#c99a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, yy + 10); c.bezierCurveTo(x + Math.cos(a) * rx * .3, yy + 22, px, py + 16, px, py); c.stroke();
        c.fillStyle = gold(c, px - 5, py, px + 5, py); rr(c, px - 4.5, py - 3, 9, 5, 2); c.fill();               // candle cup
        c.fillStyle = '#fff6e0'; c.fillRect(px - 2, py - 12, 4, 9);                                                   // candle sleeve
        bulb(c, px, py - 15, size, '#ffe2a0', .75 + .25 * Math.sin(t * 9 + i * 1.7));                               // flame bulb
        for (var d = 0; d < 2; d++) { var dx = px + (d ? 3 : -3), dy = py + 8 + d * 4 + Math.sin(t * 2 + i + d) * .8; c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .6; c.beginPath(); c.moveTo(px, py + 2); c.lineTo(dx, dy - 3); c.stroke(); crystal(dx, dy, 2.4); }
      }
    }
    function crystal(cx, cy2, s) { c.fillStyle = lg(c, cx - s, cy2 - s, cx + s, cy2 + s * 2, [[0, '#ffffff'], [.5, '#bfe4ff'], [1, '#8fb7ff']]); c.beginPath(); c.moveTo(cx, cy2 - s); c.lineTo(cx + s, cy2 + s * .6); c.lineTo(cx, cy2 + s * 2.2); c.lineTo(cx - s, cy2 + s * .6); c.closePath(); c.fill(); if (Math.sin(t * 5 + cx * 3) > .93) { c.fillStyle = '#fff'; ell(c, cx, cy2, s * 1.6, .6); c.fill(); ell(c, cx, cy2, .6, s * 1.6); c.fill(); } }
    ring(48, 15, cy, false); arms(10, 48, 15, cy, false, 3);
    ring(28, 9, cy - 20, false); arms(6, 28, 9, cy - 20, false, 2.4);
    // stem with knobs
    c.fillStyle = gold(c, x - 5, 0, x + 5, 0); c.fillRect(x - 3, cy - 36, 6, 56);
    [cy - 34, cy - 22, cy - 6, cy + 12].forEach(function (k, i) { c.fillStyle = gold(c, x - 7, k - 4, x + 7, k + 4); ell(c, x, k, i === 2 ? 9 : 6, i === 2 ? 6 : 4); c.fill(); });
    ring(28, 9, cy - 20, true); arms(6, 28, 9, cy - 20, true, 2.4);
    ring(48, 15, cy, true); arms(10, 48, 15, cy, true, 3);
    // swag of crystals hanging between the arms, and a big drop at the bottom
    for (var i = 0; i < 14; i++) { var a = i / 14 * Math.PI; crystal(x + Math.cos(a) * 44, cy + Math.sin(a) * 14 + 10 + Math.sin(t * 1.5 + i) * .6, 2); }
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = .7; c.beginPath(); c.moveTo(x, cy + 16); c.lineTo(x, cy + 26); c.stroke(); crystal(x, cy + 30, 4.5);
    c.restore();
    // warm halo
    c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, x, cy - 6, 90, [[0, 'rgba(255,214,150,.35)'], [1, 'rgba(255,214,150,0)']]); ell(c, x, cy - 6, 90, 70); c.fill(); c.globalCompositeOperation = 'source-over';
  };
  // Billiard-style lamp over the poker tables: two chains → brass bar → three green glass shades.
  P.lamp_shade = function (c, x, y, t) {
    var by = y - 118;
    canopy(c, x - 70, by - 84, 9); canopy(c, x + 70, by - 84, 9);
    chain(c, x - 70, by - 80, by - 4); chain(c, x + 70, by - 80, by - 4);
    c.strokeStyle = 'rgba(20,20,20,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 70, by - 80); c.bezierCurveTo(x + 78, by - 50, x + 74, by - 30, x + 72, by - 6); c.stroke();  // power cord beside the chain
    c.fillStyle = gold(c, 0, by - 4, 0, by + 4); rr(c, x - 104, by - 4, 208, 8, 4); c.fill();
    [-70, 0, 70].forEach(function (dx) { c.fillStyle = gold(c, x + dx - 4, by, x + dx + 4, by); c.fillRect(x + dx - 3, by + 2, 6, 10); });
    [-70, 0, 70].forEach(function (dx, i) {
      var sx = x + dx, sy = by + 12;
      c.fillStyle = lg(c, sx - 30, 0, sx + 30, 0, [[0, '#0d4d2a'], [.45, '#2bbd6a'], [.55, '#36d47b'], [1, '#0a3d21']]);
      c.beginPath(); c.moveTo(sx - 14, sy); c.lineTo(sx + 14, sy); c.lineTo(sx + 32, sy + 22); c.lineTo(sx - 32, sy + 22); c.closePath(); c.fill();
      c.fillStyle = gold(c, sx - 32, sy + 20, sx + 32, sy + 24); c.fillRect(sx - 33, sy + 20, 66, 4);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(sx - 8, sy + 2, 4, 16);
      c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, sx, sy + 26, 40, [[0, 'rgba(255,240,190,.55)'], [1, 'rgba(255,240,190,0)']]); ell(c, sx, sy + 28, 40, 14); c.fill(); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#fff6d0'; ell(c, sx, sy + 23, 10, 3); c.fill();
    });
  };
  // Pendant globe light (used over the bars). Canopy, rod, glass globe.
  function pendant(c, x, top, len, col) {
    canopy(c, x, top, 8); c.strokeStyle = '#222'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, top + 2); c.lineTo(x, top + len); c.stroke();
    var gy = top + len + 10; c.fillStyle = gold(c, x - 5, gy - 12, x + 5, gy - 8); rr(c, x - 5, gy - 13, 10, 5, 2); c.fill();
    c.fillStyle = rg(c, x - 3, gy - 3, 13, [[0, '#fffdf2'], [.5, col], [1, col + '88']]); ell(c, x, gy, 10, 10); c.fill();
    c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, x, gy, 40, [[0, col + '66'], [1, col + '00']]); ell(c, x, gy, 40, 40); c.fill(); c.globalCompositeOperation = 'source-over';
  }

  // ================================================================ wall- and post-mounted
  // The casino marquee on the front of the building: two steel standoffs bolted to the facade, cable stays to the wall top.
  P.sign = function (c, x, y, t) {
    // Entrance canopy: the roof runs out from the facade over the red carpet and rests on two gold
    // columns on the sidewalk; the marquee is mounted on the canopy's front edge. Height 84 px.
    var H = 84, back = y, front = y + 132, hw = 176, me = C2.world && C2.world.me;
    var under = me && Math.abs(me.x - x) < hw && me.y > back && me.y < front + 10;
    [-1, 1].forEach(function (s) { var px = x + s * (hw - 14); post(c, px, front - H, front, 12, gold); c.fillStyle = gold(c, px - 10, 0, px + 10, 0); c.fillRect(px - 10, front - H - 2, 20, 6); c.fillRect(px - 9, front - 8, 18, 6); });
    c.save(); if (under) c.globalAlpha = .38;
    // roof (seen from above): back edge meets the wall, front edge over the columns
    c.fillStyle = lg(c, 0, back - H, 0, front - H, [[0, '#3a0f1c'], [1, '#5a1626']]); c.fillRect(x - hw, back - H, hw * 2, front - back);
    c.fillStyle = 'rgba(255,255,255,.05)'; for (var i = 0; i < 9; i++) c.fillRect(x - hw + 8 + i * 40, back - H, 3, front - back);
    c.fillStyle = gold(c, x - hw, 0, x + hw, 0); c.fillRect(x - hw, back - H, hw * 2, 4); c.fillRect(x - hw - 2, back - H, 4, front - back); c.fillRect(x + hw - 2, back - H, 4, front - back);
    // fascia with the marquee on the front edge
    var top = front - H - 8, h = 58, w = 330, yy = top + h / 2;
    c.fillStyle = gold(c, x - hw, top, x + hw, top + h); rr(c, x - hw - 6, top - 6, hw * 2 + 12, h + 12, 10); c.fill();
    c.fillStyle = '#140a24'; rr(c, x - w / 2, top, w, h, 8); c.fill();
    for (var k = 0; k < 30; k++) { var on = (Math.floor(t * 8) + k) % 4 !== 0, px2 = x - hw + 4 + k * ((hw * 2 - 8) / 29); c.fillStyle = on ? '#fff3c4' : '#6b5a2a'; ell(c, px2, top - 3, 2.6, 2.6); c.fill(); ell(c, px2, top + h + 3, 2.6, 2.6); c.fill(); }
    c.font = '800 34px Fredoka, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#ff4fd8'; c.shadowBlur = 18; c.fillStyle = '#ffd6f6'; c.fillText('SCROLLS CASINO', x, yy + 2); c.shadowBlur = 0;
    // downlights under the canopy onto the carpet
    for (var d = 0; d < 4; d++) { var dx = x - 120 + d * 80; c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, dx, front - 30, 46, [[0, 'rgba(255,230,180,.28)'], [1, 'rgba(255,230,180,0)']]); ell(c, dx, front - 30, 46, 22); c.fill(); c.globalCompositeOperation = 'source-over'; }
    c.restore();
  };
  // Big ARCADE neon: letters on standoff rods in front of a raceway, a transformer box and its conduit.
  P.neonsign = function (c, x, y, t) {
    var yy = y - 44;
    c.fillStyle = steel(c, 0, yy - 6, 0, yy + 6); rr(c, x - 120, yy - 5, 240, 10, 3); c.fill();
    for (var i = 0; i < 7; i++) { var px = x - 105 + i * 35; c.fillStyle = '#5a6068'; c.fillRect(px - 1, yy - 2, 2, 8); bolt(c, px, yy, 1.6); }
    c.fillStyle = steel(c, x + 130, yy - 14, x + 150, yy + 14); rr(c, x + 128, yy - 14, 24, 28, 3); c.fill(); c.fillStyle = '#ffd166'; c.fillRect(x + 134, yy - 8, 12, 3); bolt(c, x + 131, yy - 11, 1.2); bolt(c, x + 149, yy + 11, 1.2);
    c.strokeStyle = '#3b3f46'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 120, yy); c.lineTo(x + 128, yy); c.moveTo(x + 140, yy + 14); c.lineTo(x + 140, y + 4); c.stroke();
    var flick = (Math.floor(t * 2) % 9) ? 1 : .35;
    c.font = '800 50px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 7; c.strokeStyle = 'rgba(255,79,216,' + .35 * flick + ')'; c.strokeText('ARCADE', x, yy);
    c.shadowColor = '#ff4fd8'; c.shadowBlur = 24 * flick; c.lineWidth = 2.5; c.strokeStyle = flick > .5 ? '#ffd0f5' : '#7a3a6a'; c.strokeText('ARCADE', x, yy); c.shadowBlur = 0;
  };
  // Leaderboard on two posts.
  P.board = function (c, x, y, t) {
    post(c, x - 92, y - 50, y, 7, chrome); post(c, x + 92, y - 50, y, 7, chrome);
    c.fillStyle = gold(c, x - 116, y - 118, x + 116, y - 40); rr(c, x - 116, y - 120, 232, 80, 10); c.fill();
    c.fillStyle = '#140a24'; rr(c, x - 110, y - 114, 220, 68, 7); c.fill();
    label(c, 'TOP WINNERS TODAY', x, y - 100, '#ffd166', 13);
    var rows = (C2.world && C2.world.topToday) || []; for (var i = 0; i < 3; i++) { var r = rows[i]; c.fillStyle = ['#ffd166', '#d8dee8', '#d08a4a'][i]; c.font = '600 11px Fredoka,system-ui'; c.textAlign = 'left'; c.fillText((i + 1) + '. ' + (r ? r.nick : '—'), x - 98, y - 83 + i * 13); c.textAlign = 'right'; c.fillText(r ? C2.ui.fmt(r.won) : '', x + 98, y - 83 + i * 13); }
    bolt(c, x - 92, y - 80, 2.4); bolt(c, x + 92, y - 80, 2.4);
  };
  // Keno board on two lattice truss legs.
  var kenoP = P.kenoboard;
  P.kenoboard = function (c, x, y, t, p, st) { truss(c, x - 132, y - 46, y + 6, 12); truss(c, x + 132, y - 46, y + 6, 12); c.fillStyle = steel(c, 0, y - 156, 0, y - 150); rr(c, x - 156, y - 156, 312, 120, 10); c.fill(); kenoP(c, x, y, t, p, st); [-150, 150].forEach(function (dx) { bolt(c, x + dx, y - 150, 2.2); bolt(c, x + dx, y - 44, 2.2); }); };
  // Derby jumbotron: truss towers either side, header truss across the top, cable stays.
  var screenP = P.screen;
  P.screen = function (c, x, y, t, p, st) {
    var top = y - 175, w = 600;
    truss(c, x - w / 2 - 14, top - 10, y + 34, 16); truss(c, x + w / 2 + 14, top - 10, y + 34, 16);
    
    c.strokeStyle = '#9aa2ae'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - w / 2 - 22, top - 22); c.lineTo(x + w / 2 + 22, top - 22); c.moveTo(x - w / 2 - 22, top - 8); c.lineTo(x + w / 2 + 22, top - 8); c.stroke();
    c.lineWidth = 1; c.beginPath(); for (var i = 0; i < 40; i++) { var px = x - w / 2 - 22 + i * ((w + 44) / 40); c.moveTo(px, top - 22); c.lineTo(px + (w + 44) / 80, top - 8); } c.stroke();
    [-1, 1].forEach(function (s) { cable(c, x + s * (w / 2 + 14), top - 22, x + s * (w / 2 + 60), top - 90, 0); });
    screenP(c, x, y, t, p, st);
    [-1, 1].forEach(function (s) { for (var k = 0; k < 3; k++) { c.fillStyle = '#3b3f46'; c.fillRect(x + s * (w / 2 + 2) - 4, top + 20 + k * 60, 8, 6); bolt(c, x + s * (w / 2 + 2), top + 23 + k * 60, 1.6); } });
    for (var k2 = 0; k2 < 4; k2++) { var sx = x - 210 + k2 * 140; c.fillStyle = '#26282e'; rr(c, sx - 10, top - 20, 20, 14, 3); c.fill(); c.fillStyle = 'rgba(255,240,200,' + (.6 + .4 * Math.sin(t * 3 + k2)) + ')'; ell(c, sx, top - 7, 6, 3); c.fill(); }
  };
  // Full-length mirrors hung on the wall: nail, picture wire, two wall clips at the bottom.
  P.mirror = function (c, x, y, t) {
    c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, x - 28, y - 100, 60, 94, 8); c.fill();
    c.strokeStyle = '#8a8f96'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 22, y - 100); c.lineTo(x, y - 122); c.lineTo(x + 22, y - 100); c.stroke(); bolt(c, x, y - 123, 2.4);
    c.fillStyle = gold(c, x - 32, y - 106, x + 32, y - 10); rr(c, x - 32, y - 106, 64, 96, 9); c.fill();
    c.fillStyle = lg(c, x - 26, y - 100, x + 26, y - 16, [[0, '#d8efff'], [.5, '#8fb7d8'], [1, '#e8f6ff']]); rr(c, x - 26, y - 100, 52, 84, 5); c.fill();
    c.save(); rr(c, x - 26, y - 100, 52, 84, 5); c.clip(); c.fillStyle = 'rgba(255,255,255,.45)'; c.translate(((t * 30) % 150) - 75, 0); c.beginPath(); c.moveTo(x - 20, y - 110); c.lineTo(x - 8, y - 110); c.lineTo(x - 30, y); c.lineTo(x - 42, y); c.fill(); c.restore();
    [-20, 20].forEach(function (dx) { c.fillStyle = steel(c, x + dx - 4, y - 12, x + dx + 4, y - 6); rr(c, x + dx - 5, y - 13, 10, 7, 2); c.fill(); bolt(c, x + dx, y - 9, 1.4); });
  };
  // Clothing rail: two end posts on caster feet, hangers hooked over the bar, clothes hanging from them.
  P.rack = function (c, x, y, t) {
    var bar = y - 62; shadow(c, x, y + 4, 44, 8);
    [-40, 40].forEach(function (dx) { post(c, x + dx, bar, y, 5, chrome); c.fillStyle = '#222'; ell(c, x + dx - 6, y + 3, 3, 3); c.fill(); ell(c, x + dx + 6, y + 3, 3, 3); c.fill(); c.fillStyle = chrome(c, x + dx - 9, y, x + dx + 9, y); c.fillRect(x + dx - 9, y - 1, 18, 3); });
    c.fillStyle = chrome(c, 0, bar - 3, 0, bar + 3); rr(c, x - 44, bar - 3, 88, 6, 3); c.fill();
    var cols = ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d', '#2bd576', '#e64980'];
    for (var i = 0; i < 7; i++) {
      var hx = x - 32 + i * 10.5, sway = Math.sin(t * 1.3 + i) * .8;
      c.strokeStyle = '#c3c9d3'; c.lineWidth = 1.2; c.beginPath(); c.arc(hx, bar - 3, 3, Math.PI, TAU * .95); c.moveTo(hx + 3, bar - 2); c.lineTo(hx, bar + 4); c.moveTo(hx - 8, bar + 9); c.lineTo(hx, bar + 4); c.lineTo(hx + 8, bar + 9); c.stroke();
      c.fillStyle = cols[i]; c.beginPath(); c.moveTo(hx - 8, bar + 9); c.lineTo(hx + 8, bar + 9); c.lineTo(hx + 7 + sway, bar + 46); c.lineTo(hx - 7 + sway, bar + 46); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(hx + 3 + sway * .5, bar + 10, 3, 35);
    }
  };
  // Changing booth: frame on four posts, curtain on rings sliding along the top rail.
  P.booth = function (c, x, y, t, p, st) {
    shadow(c, x, y + 20, 46, 9);
    c.fillStyle = '#c8b496'; c.fillRect(x - 40, y - 74, 80, 92);
    c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x - 40, y - 74, 80, 10);
    [-42, 42].forEach(function (dx) { post(c, x + dx, y - 86, y + 18, 5, gold); });
    c.fillStyle = gold(c, 0, y - 89, 0, y - 83); rr(c, x - 46, y - 89, 92, 6, 3); c.fill();
    var open = st && st.open ? .32 : 1, n = 9;
    for (var i = 0; i < n; i++) { var cx = x - 38 + i * 9.4 * open; c.strokeStyle = '#e8c870'; c.lineWidth = 1.3; ell(c, cx + 4, y - 86, 3, 3); c.stroke(); c.fillStyle = i % 2 ? '#8a1d3a' : '#a3264a'; c.beginPath(); c.moveTo(cx, y - 83); c.lineTo(cx + 9.5, y - 83); c.quadraticCurveTo(cx + 11 + Math.sin(t + i) * .8, y - 30, cx + 9, y + 16); c.lineTo(cx - 1, y + 16); c.closePath(); c.fill(); }
    c.fillStyle = '#e4c07a'; c.fillRect(x - 46, y + 16, 92, 3);
  };
  // Fire escape bolted to the alley wall: landing brackets and a ladder.
  P.fireescape = function (c, x, y) {
    for (var k = 0; k < 2; k++) { var ly = y - 30 - k * 46; c.strokeStyle = '#3b3f46'; c.lineWidth = 2; c.strokeRect(x - 34, ly - 10, 68, 14); for (var i = 0; i < 9; i++) { c.beginPath(); c.moveTo(x - 34 + i * 8.5, ly - 10); c.lineTo(x - 34 + i * 8.5, ly + 4); c.stroke(); } [-28, 28].forEach(function (dx) { c.beginPath(); c.moveTo(x + dx, ly + 4); c.lineTo(x + dx + (dx < 0 ? -8 : 8), ly + 18); c.stroke(); plate(c, x + dx + (dx < 0 ? -8 : 8), ly + 18, 10, 6); }); }
    c.strokeStyle = '#4a4f58'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 22, y - 30); c.lineTo(x + 22, y + 6); c.moveTo(x + 32, y - 30); c.lineTo(x + 32, y + 6); for (var r = 0; r < 6; r++) { c.moveTo(x + 22, y - 26 + r * 6); c.lineTo(x + 32, y - 26 + r * 6); } c.stroke();
  };
  // Street lamp: base, fluted post, curled arm, lantern hanging on a hook and a short chain.
  P.lamp = function (c, x, y, t) {
    shadow(c, x, y + 4, 14, 5);
    c.fillStyle = steel(c, x - 10, 0, x + 10, 0); rr(c, x - 9, y - 12, 18, 14, 3); c.fill();
    c.fillStyle = lg(c, x - 4, 0, x + 4, 0, [[0, '#3b3f46'], [.5, '#6b707a'], [1, '#2b2e33']]); c.fillRect(x - 3.5, y - 104, 7, 94);
    c.strokeStyle = '#3b3f46'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 102); c.quadraticCurveTo(x + 4, y - 118, x + 24, y - 114); c.stroke();
    c.beginPath(); c.arc(x + 6, y - 96, 6, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
    chain(c, x + 24, y - 114, y - 102, '#3b3f46', 1.2);
    var lx = x + 24, ly = y - 92;
    c.fillStyle = '#26282e'; c.beginPath(); c.moveTo(lx - 9, ly - 10); c.lineTo(lx + 9, ly - 10); c.lineTo(lx, ly - 16); c.fill();
    c.fillStyle = 'rgba(255,231,163,.85)'; c.fillRect(lx - 7, ly - 10, 14, 16); c.strokeStyle = '#26282e'; c.lineWidth = 1.4; c.strokeRect(lx - 7, ly - 10, 14, 16); c.beginPath(); c.moveTo(lx, ly - 10); c.lineTo(lx, ly + 6); c.stroke();
    c.fillStyle = '#26282e'; c.fillRect(lx - 8, ly + 6, 16, 3);
    c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, lx, ly, 36, [[0, 'rgba(255,220,140,.6)'], [1, 'rgba(255,220,140,0)']]); ell(c, lx, ly, 36, 36); c.fill(); c.globalCompositeOperation = 'source-over';
  };
  // Money Wheel on an A-frame: two splayed legs, cross brace, axle hub, pointer on a bracket arm.
  P.wheelbig = function (c, x, y, t, p, st) {
    var R0 = 64, cy = y - 118, rot = st && st.rot != null ? st.rot : t * .3;
    shadow(c, x, y + 10, 70, 14);
    c.strokeStyle = steel(c, x - 50, 0, x + 50, 0); c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 46, y + 4); c.lineTo(x, cy); c.lineTo(x + 46, y + 4); c.stroke();
    c.lineWidth = 5; c.beginPath(); c.moveTo(x - 30, y - 34); c.lineTo(x + 30, y - 34); c.stroke();
    plate(c, x - 46, y + 6, 22, 8); plate(c, x + 46, y + 6, 22, 8);
    c.fillStyle = gold(c, x - R0 - 8, cy, x + R0 + 8, cy); ell(c, x, cy, R0 + 9, R0 + 9); c.fill();
    var cols = ['#ff5c6c', '#ffd166', '#2bd576', '#3a86ff', '#b185ff', '#ff6b3d'], lbl = ['1', '2', '5', '1', '10', '2', '1', '20', '1', '2', '5', '1', '40', '2', '1', '5', '1', '10', '2', '1'];
    for (var i = 0; i < 20; i++) { var a0 = rot + i / 20 * TAU, a1 = rot + (i + 1) / 20 * TAU; c.fillStyle = cols[i % 6]; c.beginPath(); c.moveTo(x, cy); c.arc(x, cy, R0, a0, a1); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; c.stroke(); var am = (a0 + a1) / 2; c.save(); c.translate(x + Math.cos(am) * R0 * .76, cy + Math.sin(am) * R0 * .76); c.rotate(am + Math.PI / 2); c.fillStyle = '#fff'; c.font = '700 9px Fredoka,system-ui'; c.textAlign = 'center'; c.fillText(lbl[i] + '×', 0, 3); c.restore(); }
    for (var k = 0; k < 20; k++) { var ka = rot + k / 20 * TAU; c.fillStyle = (Math.floor(t * 6) + k) % 2 ? '#fff6cf' : '#b8822a'; ell(c, x + Math.cos(ka) * (R0 + 5), cy + Math.sin(ka) * (R0 + 5), 2.2, 2.2); c.fill(); }
    c.fillStyle = gold(c, x - 12, cy - 12, x + 12, cy + 12); ell(c, x, cy, 13, 13); c.fill(); bolt(c, x, cy, 4);
    c.fillStyle = steel(c, x - 3, 0, x + 3, 0); c.fillRect(x - 3, cy - R0 - 26, 6, 16); plate(c, x, cy - R0 - 26, 14, 6);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, cy - R0 + 2); c.lineTo(x - 8, cy - R0 - 12); c.lineTo(x + 8, cy - R0 - 12); c.closePath(); c.fill(); c.strokeStyle = '#b8822a'; c.lineWidth = 1.5; c.stroke();
  };
  // Rocket launch pad with a gantry tower; the clamp arms swing away when it lifts off.
  var rocketP = P.rocketpad;
  P.rocketpad = function (c, x, y, t, p, st) {
    var lift = st && st.lift || 0, gx = x + 46;
    truss(c, gx, y - 150, y + 8, 14);
    [y - 100, y - 60].forEach(function (ay, i) { var open = lift > 0 ? Math.min(1, lift / 40) : 0; c.save(); c.translate(gx - 7, ay); c.rotate(-open * 1.1); c.fillStyle = steel(c, 0, -3, 0, 3); c.fillRect(-30, -3, 30, 6); c.fillStyle = '#ffd166'; c.fillRect(-34, -5, 6, 10); c.restore(); bolt(c, gx - 7, ay, 2); });
    c.fillStyle = '#ff5c6c'; ell(c, gx, y - 154, 4, 4); c.fill();
    rocketP(c, x, y, t, p, st);
  };

  // ================================================================ bars and counters
  var barP = P.bar;
  P.bar = function (c, x, y, t) {
    barP(c, x, y, t);
    // hanging glass rack over the island: four rods up to the ceiling, glasses hanging upside down
    var ry = y - 128;
    [[-80, -8], [80, -8], [-80, 8], [80, 8]].forEach(function (o) { rod(c, x + o[0], ry - 80 + o[1], x + o[0], ry + o[1], 2.4); canopy(c, x + o[0], ry - 82 + o[1], 7); });
    c.fillStyle = WOODG(c, ry); rr(c, x - 90, ry - 10, 180, 20, 5); c.fill(); c.strokeStyle = '#2a1608'; c.lineWidth = 1; c.stroke();
    for (var i = 0; i < 16; i++) { var gx = x - 80 + i * 10.7, gy = ry + 10; c.strokeStyle = 'rgba(220,240,255,.75)'; c.lineWidth = 1; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy + 5); c.stroke(); c.fillStyle = 'rgba(200,230,255,.35)'; c.beginPath(); c.moveTo(gx - 4, gy + 5); c.lineTo(gx + 4, gy + 5); c.lineTo(gx + 2, gy + 14); c.lineTo(gx - 2, gy + 14); c.closePath(); c.fill(); c.stroke(); }
    [-130, 130].forEach(function (dx, i) { pendant(c, x + dx, y - 200, 70, '#ffc76a', t, i); });
  };
  function WOODG(c, yy) { return lg(c, 0, yy - 10, 0, yy + 10, WOOD); }
  var vipP = P.vipbar;
  P.vipbar = function (c, x, y, t) {
    // back bar shelves bolted to the wall on brackets, bottles on them
    for (var s = 0; s < 2; s++) { var sy = y - 92 - s * 26; c.fillStyle = lg(c, 0, sy, 0, sy + 5, [[0, '#e8e2ff'], [1, '#8f7ab8']]); rr(c, x - 140, sy, 280, 5, 2); c.fill(); [-120, -40, 40, 120].forEach(function (dx) { c.fillStyle = '#3b3f46'; c.beginPath(); c.moveTo(x + dx - 2, sy + 5); c.lineTo(x + dx + 2, sy + 5); c.lineTo(x + dx + 2, sy + 15); c.closePath(); c.fill(); bolt(c, x + dx, sy + 13, 1.3); }); for (var b = 0; b < 18; b++) { var bx = x - 130 + b * 15, bh = 14 + (b * 7) % 9; c.fillStyle = ['#ffd166', '#c9a2ff', '#4fffe0', '#ff6b6b', '#2bd576'][(b + s) % 5]; c.globalAlpha = .9; rr(c, bx - 3.5, sy - bh, 7, bh, 2); c.fill(); c.fillRect(bx - 1.5, sy - bh - 5, 3, 5); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(bx - 2, sy - bh + 2, 1.2, bh - 4); } }
    vipP(c, x, y, t);
    for (var i = 0; i < 4; i++) pendant(c, x - 105 + i * 70, y - 200, 104 + (i % 2) * 10, '#c9a2ff');
    for (var k = 0; k < 7; k++) { var sx = x - 120 + k * 40; shadow(c, sx, y + 50, 12, 4); c.fillStyle = chrome(c, sx - 2, 0, sx + 2, 0); c.fillRect(sx - 1.5, y + 32, 3, 18); c.fillStyle = '#5b2a8a'; ell(c, sx, y + 30, 12, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.2)'; ell(c, sx - 3, y + 28, 5, 2); c.fill(); }
  };
  // Cashier cage with a plaque hung from two chains.
  P.cashier = function (c, x, y, t) {
    blit(c, spr('cashier', 220, 140, 110, 110, function (g) {
      shadow(g, 0, 28, 100, 14);
      g.fillStyle = lg(g, 0, -42, 0, 28, [[0, '#5a3a1e'], [1, '#2e1a0b']]); rr(g, -100, -42, 200, 70, 8); g.fill();
      g.fillStyle = lg(g, 0, -46, 0, -36, [[0, '#f4ece0'], [1, '#c9b896']]); rr(g, -104, -46, 208, 12, 4); g.fill();
      for (var i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,209,102,.18)'; rr(g, -86 + i * 46, -28, 34, 40, 4); g.fill(); g.strokeStyle = gold(g, 0, -28, 0, 12); g.lineWidth = 1.5; g.stroke(); }
      for (var j = 0; j < 19; j++) { var bx = -96 + j * 10.6; g.fillStyle = gold(g, bx - 1.5, 0, bx + 1.5, 0); g.fillRect(bx - 1.3, -96, 2.6, 52); }
      g.fillStyle = gold(g, -104, -100, 104, -94); rr(g, -104, -100, 208, 6, 3); g.fill(); rr(g, -104, -70, 208, 3, 1.5); g.fill();
      for (var k = 0; k < 4; k++) { var wx = -66 + k * 44; g.fillStyle = 'rgba(0,0,0,.55)'; rr(g, wx - 12, -62, 24, 18, 9); g.fill(); }
      g.fillStyle = '#2bd576'; g.fillRect(-70, -40, 10, 4); g.fillStyle = '#ffd166'; ell(g, 52, -40, 5, 2); g.fill(); ell(g, 56, -42, 5, 2); g.fill();
    }), x, y);
    var py = y - 140; canopy(c, x - 50, py - 62, 8); canopy(c, x + 50, py - 62, 8); chain(c, x - 50, py - 58, py - 12); chain(c, x + 50, py - 58, py - 12);
    c.fillStyle = gold(c, x - 70, py - 14, x + 70, py + 14); rr(c, x - 70, py - 14, 140, 28, 7); c.fill(); c.fillStyle = '#1b0f05'; rr(c, x - 64, py - 9, 128, 18, 4); c.fill();
    bolt(c, x - 50, py - 11, 1.8); bolt(c, x + 50, py - 11, 1.8); label(c, 'CASHIER', x, py + 1, '#ffd166', 14);
  };
  // Info desk with its "i" sign on a pole.
  var infoP = P.infodesk;
  P.infodesk = function (c, x, y, t) { infoP(c, x, y, t); post(c, x + 56, y - 76, y - 2, 4, chrome); c.fillStyle = '#3a86ff'; ell(c, x + 56, y - 86, 13, 13); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); label(c, 'i', x + 56, y - 86, '#fff', 15); };
  // Sal's desk: a bare bulb hanging from its cord, a neon sign bolted to the wall on standoffs.
  var sharkP = P.shark;
  P.shark = function (c, x, y, t) {
    var sy = y - 118; c.fillStyle = steel(c, 0, sy - 6, 0, sy + 6); rr(c, x - 96, sy - 18, 192, 34, 6); c.fill(); [-80, -27, 27, 80].forEach(function (dx) { bolt(c, x + dx, sy - 13, 1.6); bolt(c, x + dx, sy + 11, 1.6); });
    c.strokeStyle = '#26282e'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 96, sy); c.lineTo(x + 110, sy); c.lineTo(x + 110, y - 10); c.stroke();
    sharkP(c, x, y, t);
    var by = y - 66 + Math.sin(t * 1.4) * 1.2, bx = x + Math.sin(t * .9) * 3;
    c.fillStyle = '#26282e'; ell(c, x, y - 170, 5, 2); c.fill(); c.strokeStyle = '#1b1b1f'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y - 168); c.quadraticCurveTo(x + 1, (y - 168 + by) / 2, bx, by - 8); c.stroke();
    c.fillStyle = '#3b3f46'; rr(c, bx - 3.5, by - 9, 7, 6, 1.5); c.fill();
    var fl = (Math.floor(t * 7) % 23) ? 1 : .3; bulb(c, bx, by, 3.2, '#ffe9a8', fl);
  };
  // Kiosks get a header sign hanging on two chains from the ceiling.
  var kioskP = P.kiosk;
  P.kiosk = function (c, x, y, t, p, st) { kioskP(c, x, y, t, p, st); var hy = y - 112; canopy(c, x - 22, hy - 44, 6); canopy(c, x + 22, hy - 44, 6); chain(c, x - 22, hy - 41, hy - 8); chain(c, x + 22, hy - 41, hy - 8); c.fillStyle = gold(c, x - 34, hy - 10, x + 34, hy + 10); rr(c, x - 34, hy - 10, 68, 20, 6); c.fill(); c.fillStyle = '#1b0f05'; rr(c, x - 30, hy - 7, 60, 14, 4); c.fill(); label(c, p.g === 'bingo' ? 'BINGO' : 'SCRATCH', x, hy, p.g === 'bingo' ? '#ff9a6b' : '#ffd166', 10); };

  // ================================================================ tables (cached felt and rails)
  var LAYOUT = {
    baccarat: function (g) { [['PLAYER', '#3a86ff', 22], ['BANKER', '#ff5c6c', 0], ['TIE 8:1', '#2bd576', -20]].forEach(function (b) { g.strokeStyle = b[1]; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, -2, 64 - (22 - b[2]) * .3, 28 - (22 - b[2]) * .15, 0, .15 * Math.PI, .85 * Math.PI); g.stroke(); }); },
    craps: function (g) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.4; g.strokeRect(-60, -18, 120, 30); g.beginPath(); g.moveTo(-20, -18); g.lineTo(-20, 12); g.moveTo(20, -18); g.lineTo(20, 12); g.stroke(); },
    roulette: function (g) { for (var i = 0; i < 12; i++) for (var j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#c81d25' : '#1b1b1f'; g.fillRect(-40 + i * 7, -14 + j * 8, 6.4, 7.4); } g.fillStyle = gold(g, -66, -10, -50, 10); g.beginPath(); g.arc(-56, -4, 12, 0, TAU); g.fill(); g.fillStyle = '#3a1f0f'; g.beginPath(); g.arc(-56, -4, 8, 0, TAU); g.fill(); },
    sicbo: function (g) { for (var i = 0; i < 6; i++) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1; g.strokeRect(-54 + i * 18, -14, 16, 16); g.fillStyle = 'rgba(255,255,255,.75)'; for (var d = 0; d <= i; d++) g.fillRect(-50 + i * 18 + (d % 3) * 4, -10 + Math.floor(d / 3) * 5, 2, 2); } }
  };
  var tableP = P.table;
  P.table = function (c, x, y, t, p, st) {
    var g = p.g || 'blackjack', name = ((C2.GAMES && C2.GAMES[g]) || {}).name || g;
    blit(c, spr('table:' + g, 240, 150, 120, 80, function (k) {
      tableP(k, 0, 0, 0, p, {});
      k.fillStyle = 'rgba(0,0,0,.25)'; k.beginPath(); k.ellipse(0, -2, 86, 42, 0, 0, TAU); k.fill();
      k.fillStyle = (({ baccarat: '#14532d', craps: '#1e5aa8', sicbo: '#7a1f6e', dragontiger: '#8a1d1d', war: '#365314', threecard: '#0f5f5a', reddog: '#5a3a14', andarbahar: '#4c1d95', highcard: '#3b0764', roulette: '#155e3a' })[g]) || '#1f7a46'; k.beginPath(); k.ellipse(0, -2, 84, 40, 0, 0, TAU); k.fill();
      k.fillStyle = 'rgba(255,255,255,.06)'; k.beginPath(); k.ellipse(-10, -14, 60, 16, 0, 0, TAU); k.fill();
      // padded leather arm rest with stitching
      k.strokeStyle = '#1b0e06'; k.lineWidth = 9; k.beginPath(); k.ellipse(0, 0, 94, 50, 0, .02 * Math.PI, .98 * Math.PI); k.stroke();
      k.strokeStyle = 'rgba(255,220,160,.35)'; k.setLineDash([2, 3]); k.lineWidth = .8; k.beginPath(); k.ellipse(0, 0, 94, 50, 0, .04 * Math.PI, .96 * Math.PI); k.stroke(); k.setLineDash([]);
      (LAYOUT[g] || function (q) { q.strokeStyle = 'rgba(255,240,200,.55)'; q.lineWidth = 1.4; q.beginPath(); q.ellipse(0, -2, 66, 28, 0, .12 * Math.PI, .88 * Math.PI); q.stroke(); for (var i = 0; i < 5; i++) { var a = Math.PI * (.2 + i * .15); q.beginPath(); q.ellipse(Math.cos(a) * 58, Math.sin(a) * 22, 8, 5, 0, 0, TAU); q.stroke(); } })(k);
      label(k, name.toUpperCase(), 0, 6, 'rgba(255,240,200,.85)', 11);
      // dealer's chip tray at the top edge and the card shoe
      k.fillStyle = '#1b0e06'; rr(k, -38, -40, 76, 14, 3); k.fill();
      var cc = ['#ff5c6c', '#3a86ff', '#2bd576', '#1b1b1f', '#b185ff', '#ffd166', '#f8f9fa'];
      for (var i2 = 0; i2 < 7; i2++) { k.fillStyle = cc[i2]; k.fillRect(-35 + i2 * 10.3, -38, 8.6, 10); k.fillStyle = 'rgba(255,255,255,.35)'; for (var s = 0; s < 4; s++) k.fillRect(-35 + i2 * 10.3, -37 + s * 2.4, 8.6, .6); }
      k.fillStyle = '#26170b'; rr(k, 46, -36, 20, 14, 3); k.fill(); k.fillStyle = '#fff'; k.fillRect(48, -34, 12, 9); k.fillStyle = '#c81d25'; k.fillRect(49, -33, 10, 7);
    }), x, y);
    if (st && st.hot) { c.strokeStyle = 'rgba(255,209,102,' + (0.4 + 0.4 * Math.sin(t * 5)) + ')'; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y, 104, 58, 0, 0, TAU); c.stroke(); }
  };
  P.pokertable = function (c, x, y, t) {
    blit(c, spr('poker', 320, 190, 160, 95, function (k) {
      for (var s = 0; s < 8; s++) { var a = s / 8 * TAU + Math.PI / 8, sx = Math.cos(a) * 140, sy = Math.sin(a) * 70; shadow(k, sx, sy + 10, 15, 5); k.fillStyle = '#3a0c18'; ell(k, sx, sy, 15, 12); k.fill(); k.fillStyle = '#6b1a2e'; ell(k, sx, sy - 3, 12, 8); k.fill(); }
      shadow(k, 0, 44, 126, 22);
      k.fillStyle = '#1b0e06'; rr(k, -124, -54, 248, 108, 54); k.fill();
      k.fillStyle = lg(k, 0, -48, 0, 48, [[0, '#4a2c15'], [1, '#2a1608']]); rr(k, -120, -50, 240, 100, 50); k.fill();
      k.fillStyle = '#0f5f3a'; rr(k, -106, -38, 212, 76, 38); k.fill();
      k.strokeStyle = 'rgba(255,230,160,.4)'; k.lineWidth = 1.4; rr(k, -92, -26, 184, 52, 26); k.stroke();
      k.strokeStyle = 'rgba(255,220,160,.3)'; k.setLineDash([2, 3]); k.lineWidth = .8; rr(k, -114, -46, 228, 92, 46); k.stroke(); k.setLineDash([]);
      for (var i = 0; i < 5; i++) { k.fillStyle = '#fff'; rr(k, -42 + i * 17, -10, 14, 20, 2); k.fill(); k.fillStyle = i % 2 ? '#c81d25' : '#1b1b1f'; label(k, ['A', 'K', '10', '7', 'Q'][i], -35 + i * 17, 0, i % 2 ? '#c81d25' : '#1b1b1f', 9); }
      for (var j = 0; j < 6; j++) { var a2 = j / 6 * TAU + .4, cx = Math.cos(a2) * 80, cy = Math.sin(a2) * 26; for (var h = 0; h < 4; h++) { k.fillStyle = ['#ff5c6c', '#3a86ff', '#1b1b1f', '#2bd576'][(j + h) % 4]; ell(k, cx, cy - h * 2.2, 5, 2.4); k.fill(); } }
      k.fillStyle = '#fff'; ell(k, 60, 18, 6, 4); k.fill(); label(k, 'D', 60, 18, '#1b1b1f', 7);
    }), x, y);
  };
  // ================================================================ slots and cabinets
  var SYM = ['7', '🍒', '💎', 'BAR', '🔔', '⭐'];
  function slotDraw(c, x, y, t, p, st, goldy) {
    var col = goldy ? '#ffd166' : ({ neon7s: '#ff4fd8', pharaoh: '#ffd166', fruitfrenzy: '#2bd576', sharkbite: '#3a86ff' })[p.g] || '#ff4fd8';
    blit(c, spr('slot:' + col + (goldy ? 'g' : ''), 70, 130, 35, 112, function (k) {
      shadow(k, 0, 12, 26, 7);
      k.fillStyle = '#2a1a3e'; ell(k, 0, 20, 12, 6); k.fill(); k.fillStyle = chrome(k, -2, 0, 2, 0); k.fillRect(-1.5, 8, 3, 12);                   // stool
      k.fillStyle = lg(k, -24, 0, 24, 0, [[0, '#141024'], [.5, '#2a2048'], [1, '#141024']]); rr(k, -23, -80, 46, 90, 7); k.fill();
      k.fillStyle = goldy ? gold(k, -23, 0, 23, 0) : chrome(k, -23, 0, 23, 0); k.fillRect(-23, -80, 3, 90); k.fillRect(20, -80, 3, 90);
      k.fillStyle = '#0b0b14'; rr(k, -17, -58, 34, 26, 4); k.fill();
      k.fillStyle = '#1b1b2a'; rr(k, -19, -28, 38, 8, 2); k.fill();
      ['#ff5c6c', '#ffd166', '#2bd576', '#3a86ff'].forEach(function (b, i) { k.fillStyle = b; rr(k, -16 + i * 8.5, -27, 6.5, 5, 1.5); k.fill(); });
      k.fillStyle = '#0b0b14'; rr(k, -12, -6, 24, 8, 2); k.fill();                                                                                       // coin tray
      k.fillStyle = chrome(k, 22, -58, 28, -30); k.fillRect(23, -56, 4, 24); k.fillStyle = '#ff5c6c'; ell(k, 25, -58, 5, 5); k.fill();               // lever
    }), x, y);
    // topper light box on its two chrome stalks
    var ty = y - 98; c.fillStyle = chrome(c, x - 30, 0, x + 30, 0); c.fillRect(x - 15, ty + 8, 3, 12); c.fillRect(x + 12, ty + 8, 3, 12);
    c.fillStyle = col; rr(c, x - 24, ty - 10, 48, 18, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; rr(c, x - 20, ty - 7, 40, 4, 2); c.fill();
    for (var i = 0; i < 8; i++) { c.fillStyle = (Math.floor(t * 6 + x) + i) % 3 ? '#fff6cf' : 'rgba(255,255,255,.15)'; ell(c, x - 21 + i * 6, ty + 8, 1.6, 1.6); c.fill(); }
    var spinning = st && st.spin;
    for (var r = 0; r < 3; r++) { var off = spinning ? t * 30 + r * 7 : Math.floor(t * .2 + x * .013 + r * 2.3); var sym = SYM[Math.floor(off) % SYM.length]; c.fillStyle = '#f5f1e6'; c.fillRect(x - 15 + r * 10.3, y - 56, 9.4, 22); c.font = (sym.length > 2 ? '600 5px' : '9px') + ' Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#c81d25'; c.fillText(sym, x - 10.3 + r * 10.3, y - 45 + (spinning ? (t * 200 % 10) - 5 : 0)); }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x - 15, y - 56, 31, 4);
    c.strokeStyle = 'rgba(255,60,60,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 16, y - 45); c.lineTo(x + 16, y - 45); c.stroke();
  }
  P.slot = function (c, x, y, t, p, st) { slotDraw(c, x, y, t, p, st, false); };
  P.slotgold = function (c, x, y, t, p, st) { slotDraw(c, x, y, t, p, st, true); c.strokeStyle = 'rgba(255,209,102,' + (.5 + .4 * Math.sin(t * 4 + x)) + ')'; c.lineWidth = 2.5; rr(c, x - 25, y - 110, 50, 120, 8); c.stroke(); };
  P.vpoker = function (c, x, y, t, p, st) { slotDraw(c, x, y, t, { g: 'neon7s' }, st, false); c.fillStyle = '#0b0b14'; c.fillRect(x - 16, y - 57, 32, 24); for (var i = 0; i < 5; i++) { c.fillStyle = '#fff'; c.fillRect(x - 15 + i * 6.2, y - 52, 5.4, 12); } label(c, 'POKER', x, y - 98, '#fff', 9); };
  // Arcade cabinets: marquee, screen, control deck with stick and buttons, side art. Claw and pusher have their own builds.
  var cabP = P.cabinet;
  P.cabinet = function (c, x, y, t, p) {
    if (p.g === 'claw') return claw(c, x, y, t);
    if (p.g === 'coinpusher') return pusher(c, x, y, t);
    var g = (C2.GAMES && C2.GAMES[p.g]) || {}, col = g.color || '#ff4fd8';
    shadow(c, x, y + 10, 30, 8);
    c.fillStyle = '#100c1e'; rr(c, x - 27, y - 100, 54, 110, 6); c.fill();
    c.fillStyle = col; c.globalAlpha = .9; c.beginPath(); c.moveTo(x - 27, y - 30); c.lineTo(x - 27, y - 80); c.lineTo(x - 22, y - 86); c.lineTo(x - 22, y - 30); c.fill(); c.beginPath(); c.moveTo(x + 27, y - 30); c.lineTo(x + 27, y - 80); c.lineTo(x + 22, y - 86); c.lineTo(x + 22, y - 30); c.fill(); c.globalAlpha = 1;
    c.fillStyle = col; rr(c, x - 25, y - 106, 50, 16, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x - 22, y - 103, 44, 3);
    label(c, (g.short || g.name || p.g).toUpperCase(), x, y - 97, '#1b0f2a', 9);
    c.fillStyle = '#05050c'; rr(c, x - 19, y - 86, 38, 34, 3); c.fill();
    c.fillStyle = col; c.globalAlpha = .55 + .35 * Math.sin(t * 3 + x); c.font = '18px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g.icon || '★', x, y - 69); c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x - 19, y - 86 + ((t * 30) % 34), 38, 1.5);
    c.fillStyle = '#2b2b40'; c.beginPath(); c.moveTo(x - 25, y - 46); c.lineTo(x + 25, y - 46); c.lineTo(x + 28, y - 30); c.lineTo(x - 28, y - 30); c.closePath(); c.fill();
    c.fillStyle = '#111'; c.fillRect(x - 15, y - 44, 2.5, 8); c.fillStyle = '#ff5c6c'; ell(c, x - 14, y - 45, 4, 4); c.fill();
    ['#ffd166', '#3a86ff', '#2bd576'].forEach(function (b, i) { c.fillStyle = b; ell(c, x + 2 + i * 8, y - 38, 3, 2.4); c.fill(); });
    c.fillStyle = '#0b0b14'; rr(c, x - 6, y - 18, 12, 8, 2); c.fill(); c.fillStyle = '#ffd166'; c.fillRect(x - 3, y - 15, 6, 1.5);
    c.strokeStyle = col; c.lineWidth = 1.5; c.shadowColor = col; c.shadowBlur = 10; rr(c, x - 27, y - 100, 54, 110, 6); c.stroke(); c.shadowBlur = 0;
  };
  // Claw machine: glass box, gantry rails at the top, the claw hangs from its cable off the trolley.
  function claw(c, x, y, t) {
    shadow(c, x, y + 10, 36, 9);
    c.fillStyle = '#d6336c'; rr(c, x - 34, y - 40, 68, 50, 6); c.fill();
    c.fillStyle = 'rgba(180,230,255,.14)'; c.fillRect(x - 32, y - 120, 64, 80);
    var toys = ['#ffd166', '#4fffe0', '#b185ff', '#ff6b3d', '#2bd576', '#f783ac']; for (var i = 0; i < 10; i++) { c.fillStyle = toys[i % 6]; ell(c, x - 24 + (i % 5) * 12, y - 46 - Math.floor(i / 5) * 8, 6, 5); c.fill(); }
    c.fillStyle = chrome(c, x - 30, 0, x + 30, 0); c.fillRect(x - 34, y - 124, 68, 4); c.fillRect(x - 34, y - 124, 3, 84); c.fillRect(x + 31, y - 124, 3, 84);
    c.fillStyle = '#d6336c'; rr(c, x - 36, y - 138, 72, 16, 5); c.fill(); label(c, 'CLAW', x, y - 130, '#fff', 10);
    c.fillStyle = '#3b3f46'; c.fillRect(x - 30, y - 118, 60, 3);
    var tx = x + Math.sin(t * .7) * 20, drop = Math.max(0, Math.sin(t * .5)) * 46;
    c.fillStyle = '#26282e'; rr(c, tx - 7, y - 120, 14, 6, 2); c.fill();
    c.strokeStyle = '#c3c9d3'; c.lineWidth = 1; c.beginPath(); c.moveTo(tx, y - 114); c.lineTo(tx, y - 104 + drop); c.stroke();
    c.fillStyle = chrome(c, tx - 5, 0, tx + 5, 0); rr(c, tx - 5, y - 105 + drop, 10, 6, 2); c.fill();
    c.strokeStyle = '#9aa2ae'; c.lineWidth = 1.8; c.beginPath(); [-1, 0, 1].forEach(function (s) { c.moveTo(tx + s * 2, y - 99 + drop); c.quadraticCurveTo(tx + s * 9, y - 94 + drop, tx + s * 5, y - 88 + drop); }); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 26, y - 114); c.lineTo(x - 14, y - 46); c.stroke();
    c.fillStyle = '#111'; c.fillRect(x - 10, y - 34, 2.5, 8); c.fillStyle = '#ff5c6c'; ell(c, x - 9, y - 35, 4, 4); c.fill(); c.fillStyle = '#ffd166'; ell(c, x + 10, y - 30, 4, 3); c.fill();
  }
  function pusher(c, x, y, t) {
    shadow(c, x, y + 10, 36, 9);
    c.fillStyle = '#8a5a12'; rr(c, x - 34, y - 110, 68, 120, 8); c.fill(); c.fillStyle = gold(c, x - 34, 0, x + 34, 0); c.fillRect(x - 34, y - 110, 68, 5);
    c.fillStyle = 'rgba(180,230,255,.15)'; c.fillRect(x - 28, y - 96, 56, 70);
    var sh = Math.sin(t * 2) * 6; c.fillStyle = chrome(c, x - 30, 0, x + 30, 0); c.fillRect(x - 28, y - 92 + sh, 56, 8);
    for (var i = 0; i < 18; i++) { c.fillStyle = '#ffd166'; ell(c, x - 24 + (i % 6) * 9.6, y - 70 + Math.floor(i / 6) * 11 + (i % 2) * 2, 4.5, 2.5); c.fill(); c.strokeStyle = '#b8822a'; c.lineWidth = .7; c.stroke(); }
    label(c, 'PUSHER', x, y - 103, '#2a1a00', 9); c.fillStyle = '#0b0b14'; rr(c, x - 10, y - 18, 20, 8, 2); c.fill();
  }
  // Vault door with hinges, locking bolts and a wheel that spins.
  P.vault = function (c, x, y, t) {
    shadow(c, x, y + 14, 56, 11);
    c.fillStyle = steel(c, x - 56, 0, x + 56, 0); rr(c, x - 56, y - 104, 112, 116, 10); c.fill();
    [[-54, -84], [-54, -20]].forEach(function (h) { c.fillStyle = '#26282e'; rr(c, x + h[0] - 4, y + h[1] - 10, 10, 20, 2); c.fill(); bolt(c, x + h[0] + 1, y + h[1], 2); });
    c.fillStyle = chrome(c, x - 40, y - 84, x + 40, y - 4); c.beginPath(); c.arc(x, y - 46, 40, 0, TAU); c.fill();
    c.strokeStyle = '#6b707a'; c.lineWidth = 2; for (var r = 32; r > 10; r -= 7) { c.beginPath(); c.arc(x, y - 46, r, 0, TAU); c.stroke(); }
    for (var b = 0; b < 8; b++) { var a = b / 8 * TAU; bolt(c, x + Math.cos(a) * 36, y - 46 + Math.sin(a) * 36, 3); }
    c.save(); c.translate(x, y - 46); c.rotate(t * .5); c.strokeStyle = gold(c, -26, -26, 26, 26); c.lineWidth = 4; c.lineCap = 'round'; for (var s = 0; s < 3; s++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke(); } c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.stroke(); c.restore();
    c.fillStyle = gold(c, x - 8, y - 54, x + 8, y - 38); ell(c, x, y - 46, 8, 8); c.fill();
    label(c, 'CRACK THE VAULT', x, y + 22, '#ffd166', 11);
  };
  // Security monitor bank: monitors on a steel wall rail with brackets, desk beneath.
  P.monitors = function (c, x, y, t) {
    shadow(c, x, y + 8, 44, 8); c.fillStyle = '#3a3d44'; rr(c, x - 44, y - 22, 88, 26, 4); c.fill();
    c.fillStyle = '#2a2c31'; c.fillRect(x - 10, y - 16, 20, 4);
    c.fillStyle = steel(c, 0, y - 82, 0, y - 76); c.fillRect(x - 46, y - 82, 92, 5); bracket(c, x - 38, y - 90, y - 78); bracket(c, x + 38, y - 90, y - 78);
    for (var i = 0; i < 4; i++) { var mx = x - 40 + (i % 2) * 41, my = y - 76 + Math.floor(i / 2) * 26; c.fillStyle = '#121418'; rr(c, mx, my, 39, 25, 2); c.fill(); c.fillStyle = 'hsl(' + ((i * 60 + 200) % 360) + ',30%,' + (26 + 6 * Math.sin(t + i)) + '%)'; c.fillRect(mx + 2, my + 2, 35, 21); c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(mx + 2, my + 2 + ((t * 25 + i * 7) % 21), 35, 1); c.fillStyle = '#ff3b4a'; ell(c, mx + 33, my + 5, 1.4, 1.4); c.fill(); }
  };
  // Pillars get a base, capital and brass bands.
  P.pillar = function (c, x, y) {
    blit(c, spr('pillar', 70, 150, 35, 136, function (k) {
      shadow(k, 8, 10, 26, 8); k.fillStyle = lg(k, -20, 0, 20, 0, [[0, '#cbb88f'], [.45, '#fff4dc'], [.7, '#e8d8b0'], [1, '#a88a50']]); k.fillRect(-17, -122, 34, 128);
      for (var i = 0; i < 5; i++) { k.fillStyle = 'rgba(0,0,0,.07)'; k.fillRect(-14 + i * 7, -118, 2, 118); }
      k.fillStyle = gold(k, -24, 0, 24, 0); k.fillRect(-24, -130, 48, 10); k.fillRect(-21, -134, 42, 5); k.fillRect(-24, 0, 48, 9); k.fillRect(-20, -4, 40, 5); k.fillRect(-18, -64, 36, 4);
    }), x, y);
  };
  // Statue on a plinth.
  var statP = P.statue;
  P.statue = function (c, x, y, t) { shadow(c, x, y + 10, 26, 8); c.fillStyle = lg(c, x - 22, 0, x + 22, 0, [[0, '#2a1d35'], [.5, '#4b3560'], [1, '#2a1d35']]); c.fillRect(x - 20, y - 26, 40, 34); c.fillStyle = gold(c, x - 24, 0, x + 24, 0); c.fillRect(x - 24, y - 30, 48, 6); c.fillRect(x - 24, y + 4, 48, 5); c.save(); c.translate(0, -20); statP(c, x, y, t); c.restore(); };

  // ================================================================ volume: everything gets a top, a front and a contact shadow
  function shade(hex, f) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; function k(v) { return Math.max(0, Math.min(255, Math.round(f < 1 ? v * f : v + (255 - v) * (f - 1)))); } return 'rgb(' + k(r) + ',' + k(g) + ',' + k(b) + ')'; }
  R.shade = shade;
  // Box sitting on the floor: footprint w×d ending at y (the front edge), height h. Lit from the top left.
  function block(c, x, y, w, d, h, col, o) {
    o = o || {}; var r = o.r == null ? 4 : o.r, x0 = x - w / 2;
    if (!o.noShadow) { c.fillStyle = 'rgba(0,0,0,.42)'; rr(c, x0 - 3, y - d + 4, w + 8, d + 4, r + 3); c.fill(); }
    c.fillStyle = lg(c, 0, y - h, 0, y, [[0, shade(col, .62)], [1, shade(col, .36)]]); rr(c, x0, y - h - r, w, h + r, r); c.fill();
    c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x0 + 2, y - h + 2, 2, h - 4);
    c.fillStyle = lg(c, x0, y - d - h, x0 + w, y - h, [[0, shade(col, 1.18)], [.6, col], [1, shade(col, .82)]]); rr(c, x0, y - d - h, w, d, r); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + r, y - h - .5); c.lineTo(x0 + w - r, y - h - .5); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x0 + 2, y - 2, w - 4, 2);
  }
  R.block = block;
  // Extrude any flat shape downward by h pixels (a table top's apron, a bar counter's front).
  function extrude(c, shape, h, col, dark) {
    for (var dy = h; dy >= 0; dy -= 1) { c.save(); c.translate(0, dy); shape(c); c.fillStyle = shade(col, dark + (1 - dark) * (1 - dy / h) * .5); c.fill(); c.restore(); }
  }
  R.extrude = extrude;
  function legs(c, pts, h) { pts.forEach(function (q) { c.fillStyle = gold(c, q[0] - 2, 0, q[0] + 2, 0); c.fillRect(q[0] - 1.5, q[1] - h, 3, h); c.fillStyle = 'rgba(0,0,0,.45)'; ell(c, q[0], q[1], 3.5, 1.5); c.fill(); }); }

  // Tables: the felt top stands on a walnut apron with a brass kick band.
  var tableTop = P.table;
  P.table = function (c, x, y, t, p, st) {
    blit(c, spr('tbase', 240, 140, 120, 60, function (k) {
      k.fillStyle = 'rgba(0,0,0,.5)'; k.beginPath(); k.ellipse(8, 30, 106, 50, 0, 0, TAU); k.fill();
      extrude(k, function (q) { q.beginPath(); q.ellipse(0, 0, 98, 52, 0, 0, TAU); }, 18, '#4a2812', .45);
      k.lineWidth = 2.5; k.strokeStyle = gold(k, -98, 0, 98, 0); k.beginPath(); k.ellipse(0, 15, 97, 52, 0, .08 * Math.PI, .92 * Math.PI); k.stroke();
    }), x, y);
    tableTop(c, x, y, t, p, st);
  };
  var pokerTop = P.pokertable;
  P.pokertable = function (c, x, y, t) {
    blit(c, spr('pbase', 300, 170, 150, 70, function (k) {
      k.fillStyle = 'rgba(0,0,0,.5)'; rr(k, -124, -40, 262, 112, 50); k.fill();
      extrude(k, function (q) { rr(q, -124, -54, 248, 108, 54); }, 16, '#4a2812', .45);
      k.strokeStyle = gold(k, -120, 0, 120, 0); k.lineWidth = 2.5; k.beginPath(); k.moveTo(-80, 66); k.lineTo(80, 66); k.stroke();
    }), x, y);
    pokerTop(c, x, y, t);
  };
  var barTop = P.bar;
  P.bar = function (c, x, y, t) {
    blit(c, spr('barbase', 340, 200, 170, 80, function (k) {
      k.fillStyle = 'rgba(0,0,0,.5)'; rr(k, -154, -50, 318, 150, 60); k.fill();
      extrude(k, function (q) { rr(q, -150, -60, 300, 130, 60); }, 26, '#3a1f0f', .4);
      for (var i = 0; i < 11; i++) { k.fillStyle = 'rgba(255,200,120,.12)'; k.fillRect(-100 + i * 20, 76, 10, 16); }
      k.strokeStyle = gold(k, -150, 0, 150, 0); k.lineWidth = 3; k.beginPath(); k.moveTo(-100, 94); k.lineTo(100, 94); k.stroke();
    }), x, y);
    barTop(c, x, y, t);
  };
  // Tufted velvet sofa: plinth, seat cushions, back, rolled arms, brass feet.
  P.couch = function (c, x, y) {
    blit(c, spr('couch', 140, 90, 70, 70, function (k) {
      k.fillStyle = 'rgba(0,0,0,.45)'; rr(k, -60, -8, 124, 20, 10); k.fill();
      legs(k, [[-50, 12], [50, 12]], 5);
      block(k, 0, 8, 112, 30, 16, '#6b1432', { r: 8, noShadow: true });              // seat base
      block(k, 0, -18, 112, 14, 34, '#7a1a3c', { r: 7, noShadow: true });             // back
      for (var i = 0; i < 5; i++) for (var j = 0; j < 2; j++) { k.fillStyle = 'rgba(0,0,0,.35)'; ell(k, -44 + i * 22, -48 + j * 12, 1.6, 1.6); k.fill(); }
      block(k, -52, 10, 14, 34, 24, '#5e1029', { r: 7, noShadow: true }); block(k, 52, 10, 14, 34, 24, '#5e1029', { r: 7, noShadow: true });
      k.fillStyle = 'rgba(255,255,255,.08)'; rr(k, -42, -20, 40, 10, 5); k.fill(); rr(k, 2, -20, 40, 10, 5); k.fill();
      k.strokeStyle = 'rgba(0,0,0,.3)'; k.lineWidth = 1; k.beginPath(); k.moveTo(0, -22); k.lineTo(0, -8); k.stroke();
    }), x, y);
  };
  P.seat = function (c, x, y) {
    blit(c, spr('seat', 44, 54, 22, 40, function (k) {
      block(k, 0, 6, 26, 14, 10, '#7a1a2c', { r: 4 }); block(k, 0, -8, 26, 8, 22, '#8a2034', { r: 4, noShadow: true });
      k.fillStyle = gold(k, -14, 0, 14, 0); k.fillRect(-14, -2, 2, 8); k.fillRect(12, -2, 2, 8);
    }), x, y);
  };
  P.bench = function (c, x, y) { blit(c, spr('bench', 100, 40, 50, 26, function (k) { legs(k, [[-34, 8], [34, 8]], 6); block(k, 0, 2, 84, 16, 8, '#a37a45', { r: 3 }); for (var i = 0; i < 4; i++) { k.fillStyle = 'rgba(0,0,0,.18)'; k.fillRect(-40, -18 + i * 4, 80, 1); } }), x, y); };
  P.kenoseat = function (c, x, y) { blit(c, spr('kseat', 70, 50, 35, 36, function (k) { block(k, 0, 6, 56, 18, 14, '#1b3380', { r: 5 }); k.fillStyle = '#f5f1e6'; rr(k, -12, -24, 24, 10, 2); k.fill(); k.fillStyle = '#c81d25'; for (var i = 0; i < 6; i++) k.fillRect(-9 + i * 3.4, -21, 2, 2); }), x, y); };
  P.desk = function (c, x, y) {
    blit(c, spr('desk', 140, 90, 70, 60, function (k) {
      block(k, 0, 16, 120, 40, 24, '#5a3a1e', { r: 4 });
      k.fillStyle = '#1b5a35'; rr(k, -40, -42, 56, 26, 2); k.fill();
      k.fillStyle = '#2b3242'; k.fillRect(10, -66, 34, 22); k.fillStyle = '#58d0ff'; k.fillRect(12, -64, 30, 16); k.fillStyle = '#2b3242'; k.fillRect(25, -44, 4, 6);
      k.fillStyle = '#f5f1e6'; k.save(); k.rotate(-.1); k.fillRect(-30, -40, 18, 13); k.restore(); k.fillStyle = gold(k, -54, -40, -46, -32); ell(k, -50, -34, 4, 4); k.fill();
      k.fillStyle = 'rgba(255,200,120,.3)'; k.fillRect(-24, 2, 48, 2);
    }), x, y);
  };
  P.safe = function (c, x, y) { blit(c, spr('safe', 60, 70, 30, 56, function (k) { block(k, 0, 8, 44, 20, 40, '#4a4d55', { r: 3 }); k.strokeStyle = '#b8c0cc'; k.lineWidth = 2.5; k.beginPath(); k.arc(0, -14, 8, 0, TAU); k.stroke(); bolt(k, 0, -14, 2.5); k.fillStyle = '#26282e'; k.fillRect(10, -20, 4, 12); }), x, y); };
  P.locker = function (c, x, y) { blit(c, spr('locker', 50, 100, 25, 86, function (k) { block(k, 0, 6, 36, 12, 72, '#6b707a', { r: 2 }); for (var i = 0; i < 3; i++) { k.fillStyle = '#3b3f46'; k.fillRect(-10, -56 + i * 4, 20, 1.5); } k.fillStyle = '#26282e'; k.fillRect(11, -36, 3, 8); k.strokeStyle = 'rgba(0,0,0,.4)'; k.beginPath(); k.moveTo(0, -66); k.lineTo(0, 6); k.stroke(); }), x, y); };
  P.crates = function (c, x, y) { blit(c, spr('crates', 90, 90, 45, 70, function (k) { [[-14, 0, 34], [16, 6, 30], [-2, -30, 28]].forEach(function (b) { block(k, b[0], b[1] + 8, b[2], b[2] * .5, b[2] * .8, '#8a5a2b', { r: 1, noShadow: b[1] < 0 }); }); }), x, y); };
  P.dumpster = function (c, x, y) { blit(c, spr('dump', 110, 90, 55, 66, function (k) { block(k, 0, 12, 84, 32, 38, '#2f6b3a', { r: 3 }); k.fillStyle = '#1f4f2a'; k.save(); k.translate(0, -60); k.rotate(-.06); rr(k, -44, -6, 88, 10, 2); k.fill(); k.restore(); k.fillStyle = '#ffd166'; k.fillRect(-30, -20, 18, 3); }), x, y); };
  P.valet = function (c, x, y) { blit(c, spr('valet', 70, 80, 35, 62, function (k) { block(k, 0, 10, 46, 22, 30, '#7a1f1f', { r: 5 }); k.fillStyle = gold(k, -23, 0, 23, 0); k.fillRect(-23, -24, 46, 3); label(k, 'VALET', 0, -10, '#ffe7a3', 10); }), x, y); };
  P.kiosk = (function (prev) { return function (c, x, y, t, p, st) { blit(c, spr('kioskbase', 70, 40, 35, 20, function (k) { block(k, 0, 12, 54, 20, 10, '#2b1a3f', { r: 4 }); }), x, y); prev(c, x, y, t, p, st); }; })(P.kiosk);
  R.FOOT_ADD = { sign: 132, bar: 70, pokertable: 54, table: 30, lamp_shade: 420, screen: 34, wheelbig: 6, rocketpad: 8, kenoboard: 6, board: 2 };
})();
