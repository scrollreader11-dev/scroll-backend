/* New Casino Reveal, part two: the new casino falls into place around the players.
   Opened as /casino2/?reveal=1 straight after the old casino tore itself apart:
     0.0  still white from the old page; fades to the glowing void with everyone standing in it
     0.9  the floor drops in, piece by piece, spiralling out from you, each landing with dust
          and a thump; furniture drops onto its piece a moment later and bounces; lights come on
     8.4  the camera dives into a white light at your feet
     9.8  full white; the camera snaps back out
    10.4  BOOM: a shockwave, confetti, the welcome card. The new casino is open. */
(function () {
  var C2 = window.C2, M = C2.map, T = M.T, TAU = Math.PI * 2;
  var RV = C2.reveal = { active: false, t: 0 };
  if (!/[?&]reveal=1/.test(location.search)) return;
  var P = 4, pieces = [], byTile = {}, dust = [], conf = [], ring = null, card = null, booms = false, landsDone = 0;
  var LAND_END = 7.8, ZOOM_IN = 8.4, WHITE = 9.8, OUT = 10.4, END = 16;
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function W() { return C2.world; }
  document.documentElement.style.background = '#fff';

  RV.begin = function () {
    var w = W(); RV.active = true; RV.t = 0; var ui = document.querySelector('.c2ui'); if (ui) ui.classList.add('rv-hide');
    var mx = w.me.x / T, my = w.me.y / T, list = [];
    for (var py = 0; py < Math.ceil(M.ROWS / P); py++) for (var px = 0; px < Math.ceil(M.COLS / P); px++) {
      var cx = px * P + P / 2, cy = py * P + P / 2, d = Math.hypot(cx - mx, (cy - my) * 1.2), a = Math.atan2(cy - my, cx - mx);
      list.push({ px: px, py: py, d: d, a: a });
    }
    var maxD = list.reduce(function (m, q) { return Math.max(m, q.d); }, 1);
    list.forEach(function (q) { q.land = (q.d < 22 ? 1.0 + q.d / 22 * 5.0 : 6.0 + (q.d - 22) / Math.max(1, maxD - 22) * 1.3) + ((q.a + Math.PI) / TAU) * .3 + Math.random() * .2; q.fall = .55; pieces.push(q); byTile[q.px + ',' + q.py] = q; });
    M.PROPS.forEach(function (p) { var q = byTile[Math.floor(p.x / T / P) + ',' + Math.floor(p.y / T / P)]; p._land = (q ? q.land : LAND_END) + .3 + Math.random() * .3; });
  };
  RV.update = function (dt) {
    if (!RV.active) return;
    var w = W(); RV.t += dt; var t = RV.t;
    pieces.forEach(function (q) { if (!q.hit && t >= q.land) { q.hit = true; landsDone++; var cx = (q.px * P + P / 2) * T, cy = (q.py * P + P / 2) * T; if (Math.hypot(cx - w.me.x, cy - w.me.y) < 900) { for (var i = 0; i < 8; i++) { var a = Math.random() * TAU; dust.push({ x: cx + Math.cos(a) * P * T * .5, y: cy + Math.sin(a) * P * T * .5, vx: Math.cos(a) * 90, vy: Math.sin(a) * 50, life: .9, s: 10 + Math.random() * 14 }); } w.shake = Math.max(w.shake || 0, 3); } } });
    // lights come up as the building fills in
    C2.render.ambientMul = .25 + .75 * ease((t - 1) / (LAND_END - .5));
    // dive into the light and back out
    if (t < ZOOM_IN) w.camZoom = 1 - .3 * ease(t / 1.2) + .3 * ease((t - (LAND_END - .4)) / .8);
    else if (t >= ZOOM_IN && t < WHITE) w.camZoom = 1 + 3.2 * ease((t - ZOOM_IN) / (WHITE - ZOOM_IN));
    else if (t >= WHITE && t < OUT) w.camZoom = 4.2 - 3.2 * ease((t - WHITE) / (OUT - WHITE) * 1.4);
    else if (t >= OUT) w.camZoom = 1;
    if (t >= OUT && !booms) boom();
    for (var i = dust.length - 1; i >= 0; i--) { var d = dust[i]; d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= .95; d.vy *= .95; if (d.life <= 0) dust.splice(i, 1); }
    for (var j = conf.length - 1; j >= 0; j--) { var f = conf[j]; f.life -= dt; f.vz -= 900 * dt; f.z += f.vz * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.z < 0) { f.z = 0; f.vz *= -.3; f.vx *= .6; f.vy *= .6; } f.r += f.vr * dt; if (f.life <= 0) conf.splice(j, 1); }
    if (t >= END) { RV.active = false; C2.render.ambientMul = 1; w.camZoom = 1; document.documentElement.style.background = ''; }
  };
  function boom() {
    booms = true; var w = W(); w.shake = 22; var ui = document.querySelector('.c2ui'); if (ui) ui.classList.remove('rv-hide'); ring = { x: w.me.x, y: w.me.y, t: RV.t };
    for (var i = 0; i < 220; i++) { var a = Math.random() * TAU, s = 120 + Math.random() * 520; conf.push({ x: w.me.x, y: w.me.y, z: 30, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .55, vz: 300 + Math.random() * 700, life: 2 + Math.random() * 2, r: Math.random() * 6, vr: (Math.random() - .5) * 16, s: 4 + Math.random() * 4, col: ['#ffd166', '#ff4fd8', '#4cc9f0', '#2bd576', '#ff6b3d', '#c77dff', '#ffffff'][i % 7] }); }
    if (C2.ui && C2.ui.el) {
      card = C2.ui.el('div', 'revealcard lg', '<div class="rc-kicker">ScrollHub presents</div><h1>The New Scrolls Casino</h1><p>Bigger rooms, new games, new staff, and it is all open now. Walk in.</p>', document.querySelector('.c2ui'));
      setTimeout(function () { if (card) card.classList.add('out'); }, 5200); setTimeout(function () { if (card) card.remove(); }, 6000);
      C2.ui.chat('Scrolls Casino', 'The new casino is open. Welcome in!', '#ffd166', true);
    }
  }
  // ---------------------------------------------------------------- drawing hooks
  RV.drawGround = function (c, vx0, vy0, vx1, vy1) {
    var t = RV.t, w = W();
    // the void under everything
    c.save(); var g = c.createRadialGradient(w.me.x, w.me.y, 0, w.me.x, w.me.y, 1400); g.addColorStop(0, '#3a1466'); g.addColorStop(.5, '#170a30'); g.addColorStop(1, '#05030c'); c.fillStyle = g; c.fillRect(vx0 - 200, vy0 - 200, vx1 - vx0 + 400, vy1 - vy0 + 400);
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(199,125,255,.2)'; c.lineWidth = 2; var gs = 96, off = (t * 40) % gs;
    for (var gx = Math.floor(vx0 / gs) * gs + off - gs; gx < vx1 + gs; gx += gs) { c.beginPath(); c.moveTo(gx, vy0 - 100); c.lineTo(gx, vy1 + 100); c.stroke(); }
    for (var gy = Math.floor(vy0 / gs) * gs + off - gs; gy < vy1 + gs; gy += gs) { c.beginPath(); c.moveTo(vx0 - 100, gy); c.lineTo(vx1 + 100, gy); c.stroke(); }
    c.restore();
    var S = P * T;
    pieces.forEach(function (q) {
      var x = q.px * S, y = q.py * S; if (x > vx1 + 100 || x + S < vx0 - 100 || y > vy1 + 300 || y + S < vy0 - 900) return;
      var p = (t - (q.land - q.fall)) / q.fall; if (p < -1) return;
      if (p < 1) {
        // shadow grows on the void as the piece comes down
        var sp = Math.max(0, p + 1) / 2; c.fillStyle = 'rgba(0,0,0,' + (.5 * sp) + ')'; c.fillRect(x + S * (1 - sp) / 2, y + S * (1 - sp) / 2, S * sp, S * sp);
        if (p < 0) return;
        var drop = (1 - p * p) * 720, sc = 1 + .3 * (1 - p);
        c.save(); c.translate(x + S / 2, y + S / 2 - drop); c.scale(sc, sc); c.globalAlpha = Math.min(1, p * 3);
        C2.render.drawGroundPiece(c, q.px * P, q.py * P, P, -S / 2, -S / 2);
        c.fillStyle = 'rgba(90,52,24,.9)'; c.fillRect(-S / 2, S / 2, S, 14);
        c.strokeStyle = '#1b1636'; c.lineWidth = 3; c.strokeRect(-S / 2, -S / 2, S, S + 14);
        c.restore();
      } else {
        C2.render.drawGroundPiece(c, q.px * P, q.py * P, P, x, y);
        var flash = t - q.land; if (flash < .35) { c.fillStyle = 'rgba(255,240,200,' + (.5 * (1 - flash / .35)) + ')'; c.fillRect(x, y, S, S); }
      }
    });
    dust.forEach(function (d) { c.fillStyle = 'rgba(220,205,180,' + (.45 * d.life) + ')'; c.beginPath(); c.ellipse(d.x, d.y, d.s * (1.6 - d.life), d.s * .6 * (1.6 - d.life), 0, 0, TAU); c.fill(); });
  };
  RV.doorsOn = function () { return RV.t > LAND_END; };
  // furniture: hidden until its piece is down, then drops onto it and bounces
  RV.propOff = function (p) {
    var t = RV.t, L = p._land || 0; if (t < L - .45) return null;
    var q = (t - (L - .45)) / .45; if (q < 1) return { dy: -(1 - q * q) * 520 };
    var b = t - L; return { dy: b < .4 ? -Math.abs(Math.sin(b / .4 * Math.PI)) * 18 * (1 - b / .4) : 0 };
  };
  RV.drawAfter = function (c, cam, VW, VH, dpr) {
    var t = RV.t, w = W();
    // confetti in world space
    c.save(); c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z);
    conf.forEach(function (f) { c.save(); c.translate(f.x, f.y - f.z); c.rotate(f.r); c.fillStyle = f.col; c.globalAlpha = Math.min(1, f.life); c.fillRect(-f.s, -f.s * .4, f.s * 2, f.s * .8); c.restore(); });
    if (ring) { var rt = t - ring.t; if (rt < 1.6) { c.globalCompositeOperation = 'lighter'; for (var k = 0; k < 3; k++) { var rr = (rt - k * .12) * 1300; if (rr <= 0) continue; c.strokeStyle = 'rgba(255,240,200,' + Math.max(0, (1 - rt / 1.6) * (.8 - k * .2)) + ')'; c.lineWidth = 26 - k * 7; c.beginPath(); c.ellipse(ring.x, ring.y, rr, rr * .6, 0, 0, TAU); c.stroke(); } } }
    c.restore();
    // white: at the very start (carried over from the old casino), and the dive into the light
    var a = 0;
    if (t < .9) a = 1 - ease(t / .9);
    if (t > ZOOM_IN - .2) a = Math.max(a, ease((t - (ZOOM_IN - .2)) / (WHITE - ZOOM_IN)));
    if (t > WHITE + .15) a = Math.min(a, 1 - ease((t - (WHITE + .15)) / (OUT - WHITE + .3)));
    if (t > OUT + .3) a = 0;
    if (t > ZOOM_IN - .2 && t < OUT) { // the light gathers at your feet first
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); var sx = (w.me.x - cam.x) * cam.z * dpr, sy = (w.me.y - cam.y) * cam.z * dpr, R = Math.hypot(c.canvas.width, c.canvas.height);
      var g = c.createRadialGradient(sx, sy, 0, sx, sy, R * (.15 + a)); g.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, a * 2.2) + ')'); g.addColorStop(1, 'rgba(255,252,240,' + a + ')'); c.fillStyle = g; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
    } else if (a > 0) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(255,255,255,' + a + ')'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore(); }
  };
})();
