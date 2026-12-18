/* New Casino Reveal, part one: the old casino tears itself apart.
   The owner arms a time in the admin panel (/api/casino-reveal). Every player in the old casino
   sees a countdown, then at that exact moment (synced to the server clock):
     0.0  rumble: the building shakes, red alarm lights flicker, dust falls from the ceiling
     2.6  the floor and furniture rip out piece by piece from the centre and fly away, while the
          players stay standing on the glowing void underneath
     9.8  white light floods in from the middle
    12.0  the page moves to the new casino, which builds itself around them (casino2, ?reveal=1)
   /casino/?revealPreview=1 plays it for the owner without touching anyone else. */
(function () {
  var SC = window.SC = window.SC || {};
  var R = SC.reveal = { on: false };
  var TAU = Math.PI * 2, skew = 0, armedAt = 0, started = false, pill = null;
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function now() { return Date.now() + skew; }

  // ---------------------------------------------------------------- watching the switch
  function poll() {
    fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      if (!s || !s.ok) return;
      skew = s.now - Date.now();
      if (s.live) { location.replace('/casino2/'); return; }
      armedAt = s.armed ? s.at : 0;
      if (armedAt && !started) {
        var off = (now() - armedAt) / 1000;
        if (off >= 12) { location.replace('/casino2/'); return; }
        if (off >= -0.25) { R.start(Math.max(0, off)); return; }
      }
      countdown();
    }).catch(function () {});
  }
  // a glass pill counting down during the last hour
  function countdown() {
    var left = armedAt ? armedAt - now() : 0;
    if (!armedAt || left > 3600000 || left <= 0) { if (pill) { pill.remove(); pill = null; } return; }
    if (!pill) {
      pill = el('div', 'position:fixed;top:calc(64px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:9000;display:flex;align-items:center;gap:12px;padding:10px 18px 10px 12px;border-radius:22px;color:#fff;font:600 15px Fredoka,system-ui,sans-serif;background:linear-gradient(135deg,rgba(255,255,255,.22),rgba(255,255,255,.06));background-color:rgba(30,16,60,.45);backdrop-filter:blur(18px) saturate(160%);-webkit-backdrop-filter:blur(18px) saturate(160%);border:1px solid rgba(255,255,255,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 12px 30px rgba(10,4,30,.4);pointer-events:none');
      pill.innerHTML = '<span style="display:grid;place-items:center;width:38px;height:38px;border-radius:12px;font-size:22px;background:radial-gradient(circle at 35% 30%,#fff,#ffd166 60%);box-shadow:0 0 18px #ffd166">✨</span><span><b style="display:block;font-size:16px">Something big is coming</b><span class="rv-left" style="color:rgba(255,255,255,.85)"></span></span>';
      document.body.appendChild(pill);
    }
    var s = Math.ceil(left / 1000); pill.querySelector('.rv-left').textContent = 'The casino changes in ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2);
  }
  setInterval(function () { if (!started) { countdown(); if (armedAt && now() >= armedAt - 250) R.start(Math.max(0, (now() - armedAt) / 1000)); } }, 250);
  setInterval(poll, 5000); setTimeout(poll, 800);
  if (/[?&]revealPreview=1/.test(location.search)) setTimeout(function () { R.preview = true; R.start(0); }, 2500);

  // ---------------------------------------------------------------- the show
  var t = 0, snap = null, pieces = null, cam0 = null, dust = [], sparks = [], banner = null, audio = null;
  R.start = function (offset) {
    if (started) return; started = true; R.on = true; t = offset || 0;
    if (pill) { pill.remove(); pill = null; }
    banner = el('div', 'position:fixed;top:calc(18px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:9001;padding:12px 22px;border-radius:22px;color:#fff;font:700 20px Fredoka,system-ui,sans-serif;text-align:center;letter-spacing:.3px;background:linear-gradient(135deg,rgba(255,255,255,.2),rgba(255,255,255,.05));background-color:rgba(120,10,30,.45);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 0 40px rgba(255,40,60,.5);pointer-events:none', '⚠ Something is happening to the casino…');
    document.body.appendChild(banner);
    try { var AC = window.AudioContext || window.webkitAudioContext; if (AC) { audio = new AC(); rumble(); } } catch (e) {}
  };
  // a low rumble that swells, using a noise buffer through a low-pass filter
  function rumble() {
    var ac = audio, len = ac.sampleRate * 12, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0), last = 0;
    for (var i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * .02) * .995; d[i] = last * 6; }
    var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; f.type = 'lowpass'; f.frequency.value = 140;
    g.gain.setValueAtTime(0.001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.9, ac.currentTime + 3); g.gain.setValueAtTime(0.9, ac.currentTime + 9); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 12);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
  }

  function cut(api) {
    var cv = api.canvas(), W = cv.width, H = cv.height, dpr = api.dpr();
    snap = document.createElement('canvas'); snap.width = W; snap.height = H;
    var sc = snap.getContext('2d'); sc.fillStyle = '#0c0a22'; sc.fillRect(0, 0, W, H); api.drawStatic(sc);
    var size = Math.round(84 * dpr), cols = Math.ceil(W / size), rows = Math.ceil(H / size), cx = W / 2, cy = H / 2, maxD = Math.hypot(cx, cy);
    pieces = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var x = c * size, y = r * size, d = Math.hypot(x + size / 2 - cx, y + size / 2 - cy) / maxD;
      pieces.push({ x: x, y: y, w: Math.min(size, W - x), h: Math.min(size, H - y), start: 2.8 + d * 5.4 + Math.random() * .8, rot: (Math.random() - .5) * 2.4, vx: (x + size / 2 - cx) / maxD * (200 + Math.random() * 300) * dpr, spin: (Math.random() - .5) * 6, dusted: false });
    }
    var cm = api.cam(); cam0 = { x: cm.x, y: cm.y };
  }
  R.frame = function (api, dt) {
    t += dt;
    var cv = api.canvas(), c = api.ctx(), W = cv.width, H = cv.height, dpr = api.dpr();
    if (cam0) { var cm = api.cam(); cm.x = cam0.x; cm.y = cam0.y; }    // the camera holds still while the floor goes
    // phase 1: rumble on the normal casino
    if (t < 2.6) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0c0a22'; c.fillRect(0, 0, W, H);
      var sh = (2 + t * 5) * dpr; c.save(); c.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
      api.drawStatic(c); c.restore();
      api.drawPeople();
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (Math.sin(t * 14) > .2) { c.fillStyle = 'rgba(255,30,50,' + (.08 + t * .05) + ')'; c.fillRect(0, 0, W, H); }
      for (var i = 0; i < 4; i++) dust.push({ x: Math.random() * W, y: -10, vy: (80 + Math.random() * 200) * dpr, s: (1 + Math.random() * 2.5) * dpr, life: 3 });
      drawDust(c, dt);
      return;
    }
    if (!snap) { cut(api); if (banner) banner.textContent = 'THE CASINO IS BEING REBUILT'; var keep = api.canvas(); Array.prototype.forEach.call(document.body.children, function (e) { if (e !== keep && e !== banner && e.tagName !== 'SCRIPT' && !e.contains(keep)) { e.style.transition = 'opacity 1s'; e.style.opacity = '0'; e.style.pointerEvents = 'none'; } }); }
    // phase 2: the void, the pieces ripping away, the players on top
    c.setTransform(1, 0, 0, 1, 0, 0);
    var g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0, '#3a1466'); g.addColorStop(.5, '#170a30'); g.addColorStop(1, '#05030c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // energy grid in the void
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(199,125,255,.22)'; c.lineWidth = 1.5 * dpr; var gs = 64 * dpr, off = (t * 40 * dpr) % gs;
    for (var gx = -gs + off; gx < W + gs; gx += gs) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
    for (var gy = -gs + off; gy < H + gs; gy += gs) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    c.restore();
    var all = 0;
    for (var k = 0; k < pieces.length; k++) {
      var p = pieces[k], lt = t - p.start;
      if (lt < 0) { c.drawImage(snap, p.x, p.y, p.w, p.h, p.x, p.y, p.w, p.h); continue; }
      if (lt < .45) { // cracking: a glowing seam, the piece jitters and lifts a little
        var j = 3 * dpr * lt; c.save(); c.translate(p.x + p.w / 2 + (Math.random() - .5) * j, p.y + p.h / 2 + (Math.random() - .5) * j); c.drawImage(snap, p.x, p.y, p.w, p.h, -p.w / 2, -p.h / 2, p.w, p.h); c.strokeStyle = 'rgba(255,190,120,' + (lt / .45) + ')'; c.lineWidth = 3 * dpr; c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); continue;
      }
      var q = lt - .45, lift = Math.min(1, q / .5), fly = Math.max(0, q - .5);
      if (!p.dusted) { p.dusted = true; for (var d = 0; d < 6; d++) sparks.push({ x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: (Math.random() - .5) * 300 * dpr, vy: (-Math.random() * 300 - 60) * dpr, life: .8 + Math.random() * .6, col: Math.random() < .5 ? '#ffb36b' : '#c77dff' }); }
      var scale = 1 + .22 * ease(lift) + fly * .35, ty = -fly * fly * 1400 * dpr - ease(lift) * 18 * dpr, tx = p.vx * fly * .6;
      if (p.y + p.h / 2 + ty + p.h * scale < -50 || fly > 2.2) { all++; continue; }
      c.save();
      c.fillStyle = 'rgba(0,0,0,' + (.45 * (1 - Math.min(1, fly))) + ')'; c.fillRect(p.x + 8 * dpr * lift, p.y + 14 * dpr * lift, p.w, p.h);    // shadow on the void
      c.translate(p.x + p.w / 2 + tx, p.y + p.h / 2 + ty); c.rotate(p.rot * ease(lift) + p.spin * fly); c.scale(scale, scale);
      c.drawImage(snap, p.x, p.y, p.w, p.h, -p.w / 2, -p.h / 2, p.w, p.h);
      c.strokeStyle = 'rgba(27,22,54,.9)'; c.lineWidth = 3 * dpr / scale; c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.fillStyle = 'rgba(90,52,24,.95)'; c.fillRect(-p.w / 2, p.h / 2, p.w, 10 * dpr * lift);      // the piece's thickness, seen as it lifts
      c.restore();
    }
    drawSparks(c, dt, dpr);
    api.drawPeople();
    c.setTransform(1, 0, 0, 1, 0, 0);
    var shake = t < 10 ? 1 : 0; if (shake) { /* the void hums */ }
    // phase 3: white light floods in
    if (t > 9.2) {
      var w = ease((t - 9.2) / 2.6), rad = Math.hypot(W, H) * (.1 + w);
      var wg = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, rad); wg.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, w * 1.6) + ')'); wg.addColorStop(.6, 'rgba(255,250,235,' + w + ')'); wg.addColorStop(1, 'rgba(255,250,235,' + w * .6 + ')');
      c.fillStyle = wg; c.fillRect(0, 0, W, H);
      if (banner) banner.style.opacity = String(1 - w);
    }
    if (t > 12 && !R.left) {
      R.left = true; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
      document.documentElement.style.background = '#fff';
      location.href = '/casino2/?reveal=1' + (R.preview ? '&preview=1' : '');
    }
  };
  function drawDust(c, dt) { c.fillStyle = 'rgba(200,180,150,.7)'; for (var i = dust.length - 1; i >= 0; i--) { var d = dust[i]; d.y += d.vy * dt; d.life -= dt; if (d.life <= 0) { dust.splice(i, 1); continue; } c.fillRect(d.x, d.y, d.s, d.s); } }
  function drawSparks(c, dt, dpr) { c.save(); c.globalCompositeOperation = 'lighter'; for (var i = sparks.length - 1; i >= 0; i--) { var s = sparks[i]; s.vy += 600 * dpr * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue; } c.fillStyle = s.col; c.globalAlpha = Math.min(1, s.life * 2); c.fillRect(s.x, s.y, 3 * dpr, 3 * dpr); } c.restore(); }
})();
