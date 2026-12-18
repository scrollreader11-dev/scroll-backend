/* New Casino Reveal, part one: the old casino tears itself apart.
   The owner arms a time in the admin panel (/api/casino-reveal). Every player in the old casino
   sees a countdown, then at that exact moment (synced to the server clock):
     a live event: cinema bars and a title card, a rift tears open in the floor, the whole casino
     is pulled into it piece by piece around the players, the rift collapses and detonates into
     white, and the page moves to the new casino, which builds itself around them (casino2, ?reveal=1)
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
      if (s.live) { if (!/[?&]classic=1/.test(location.search)) location.replace('/casino2/'); return; }
      armedAt = s.armed ? s.at : 0;
      if (armedAt && !started) {
        var off = (now() - armedAt) / 1000;
        if (off >= 20) { location.replace('/casino2/'); return; }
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
  // the preview plays only for the owner (the server says who that is)
  if (/[?&]revealPreview=1/.test(location.search)) fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) { if (s && s.canPreview) setTimeout(function () { R.preview = true; R.start(0); }, 2500); }).catch(function () {});

  // ---------------------------------------------------------------- the show (a live event, like the big game events)
  //   0.0  EVENT STARTING: cinema bars slide in, the title card, a low drone; the lights flicker
  //   3.0  THE RIFT opens in the middle of the floor: a spinning purple vortex, lightning, the room darkens
  //   7.0  the floor and furniture rip out and spiral INTO the rift, trailing light; players float on the void
  //  16.0  the rift swells, then collapses to a single point; silence
  //  19.2  the point detonates: white
  //  20.6  on to the new casino, still white
  var t = 0, snap = null, pieces = null, cam0 = null, dust = [], sparks = [], bolts = [], ui = {}, au = null;
  var RIFT = 3, RIP = 7, SWELL = 16, POP = 19.2, GO = 20.6;
  R.start = function (offset) {
    if (started) return; started = true; R.on = true; t = offset || 0;
    if (pill) { pill.remove(); pill = null; }
    // cinema bars and the title card
    var bar = 'position:fixed;left:0;right:0;height:0;background:#000;z-index:9002;transition:height 1.2s cubic-bezier(.2,.8,.2,1)';
    ui.top = el('div', bar + ';top:0'); ui.bot = el('div', bar + ';bottom:0'); document.body.appendChild(ui.top); document.body.appendChild(ui.bot);
    setTimeout(function () { ui.top.style.height = '9vh'; ui.bot.style.height = '9vh'; }, 30);
    ui.card = el('div', 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9003;text-align:center;color:#fff;pointer-events:none;font-family:Fredoka,system-ui,sans-serif;transition:opacity .8s,transform .8s', '<div style="font:600 18px Fredoka,system-ui;letter-spacing:.5px;color:#ffd166;text-shadow:0 0 18px rgba(255,209,102,.8)">LIVE EVENT</div><div style="font:700 clamp(40px,7vw,86px) Fredoka,system-ui;line-height:1;text-shadow:0 0 40px rgba(199,125,255,.9),0 4px 0 #1b1636">THE NEW CASINO</div><div style="font:500 18px Fredoka,system-ui;opacity:.85;margin-top:8px">Stay where you are.</div>');
    document.body.appendChild(ui.card);
    ui.cap = el('div', 'position:fixed;left:50%;bottom:calc(9vh + 18px);transform:translateX(-50%);z-index:9003;color:#fff;font:600 17px Fredoka,system-ui;text-shadow:0 2px 8px #000;pointer-events:none;opacity:0;transition:opacity .6s');
    document.body.appendChild(ui.cap);
    // hide the old casino's buttons and panels; only the world and the event stay
    var keep = document.getElementById('world');
    Array.prototype.forEach.call(document.body.children, function (e) { if (e === ui.top || e === ui.bot || e === ui.card || e === ui.cap || e.tagName === 'SCRIPT' || e.tagName === 'CANVAS' || (keep && e.contains(keep))) return; e.style.transition = 'opacity 1s'; e.style.opacity = '0'; e.style.pointerEvents = 'none'; });
    sound();
  };
  var api0 = null;
  function caption(text) { if (!ui.cap) return; ui.cap.style.opacity = '0'; setTimeout(function () { ui.cap.textContent = text; ui.cap.style.opacity = text ? '1' : '0'; }, 300); }
  // ---------------------------------------------------------------- sound: drone, riser, implosion, boom (all made here, no files)
  function sound() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; var ac = au = new AC(); if (ac.resume) ac.resume();
      var now = ac.currentTime, out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(120, now); lp.frequency.exponentialRampToValueAtTime(900, now + SWELL); lp.connect(out);
      var dg = ac.createGain(); dg.gain.setValueAtTime(.0001, now); dg.gain.exponentialRampToValueAtTime(.35, now + 2.5); dg.gain.setValueAtTime(.35, now + SWELL + 1.5); dg.gain.exponentialRampToValueAtTime(.0001, now + POP - .3); dg.connect(lp);
      [55, 55.7, 82.4].forEach(function (f) { var o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(dg); o.start(now); o.stop(now + POP); });
      // riser: noise through a band-pass sweeping up
      var len = ac.sampleRate * (POP + 1), nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var ns = ac.createBufferSource(); ns.buffer = nb; var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6; bp.frequency.setValueAtTime(200, now + RIFT); bp.frequency.exponentialRampToValueAtTime(5000, now + POP - .4);
      var ng = ac.createGain(); ng.gain.setValueAtTime(.0001, now); ng.gain.setValueAtTime(.0001, now + RIFT); ng.gain.exponentialRampToValueAtTime(.5, now + POP - .5); ng.gain.exponentialRampToValueAtTime(.0001, now + POP - .25);
      ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(now);
      // boom
      var bo = ac.createOscillator(), bg = ac.createGain(); bo.type = 'sine'; bo.frequency.setValueAtTime(90, now + POP); bo.frequency.exponentialRampToValueAtTime(28, now + POP + 1.6); bg.gain.setValueAtTime(.0001, now + POP - .01); bg.gain.exponentialRampToValueAtTime(1, now + POP + .02); bg.gain.exponentialRampToValueAtTime(.0001, now + POP + 2.2); bo.connect(bg); bg.connect(out); bo.start(now + POP - .02); bo.stop(now + POP + 2.4);
    } catch (e) {}
  }
  // ---------------------------------------------------------------- cutting the casino into pieces
  function cut(api) {
    var cv = api.canvas(), W = cv.width, H = cv.height, dpr = api.dpr();
    snap = document.createElement('canvas'); snap.width = W; snap.height = H;
    var sc = snap.getContext('2d'); sc.fillStyle = '#0c0a22'; sc.fillRect(0, 0, W, H); api.drawStatic(sc);
    var size = Math.round(72 * dpr), cols = Math.ceil(W / size), rows = Math.ceil(H / size), cx = W / 2, cy = H / 2, maxD = Math.hypot(cx, cy);
    pieces = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var x = c * size, y = r * size, px = x + size / 2, py = y + size / 2, d = Math.hypot(px - cx, py - cy) / maxD;
      pieces.push({ x: x, y: y, w: Math.min(size, W - x), h: Math.min(size, H - y), start: RIP + d * 7.2 + Math.random() * .7, a0: Math.atan2(py - cy, px - cx), r0: Math.hypot(px - cx, py - cy), spin: (Math.random() < .5 ? -1 : 1) * (2 + Math.random() * 4), trail: [] });
    }
    var cm = api.cam(); cam0 = { x: cm.x, y: cm.y };
  }
  function riftSize(W, H) { var m = Math.min(W, H); if (t < RIFT) return 0; if (t < RIP) return m * .08 * ease((t - RIFT) / 2.5); if (t < SWELL) return m * (.08 + .07 * ease((t - RIP) / (SWELL - RIP))); if (t < SWELL + 1.6) return m * (.15 + .25 * ease((t - SWELL) / 1.6)); if (t < POP) return m * .4 * (1 - ease((t - SWELL - 1.6) / (POP - SWELL - 1.6))) + 1; return 0; }
  function drawRift(c, W, H, dpr) {
    var R0 = riftSize(W, H); if (R0 < 1 || t >= POP) return; var cx = W / 2, cy = H / 2;
    c.save(); c.globalCompositeOperation = 'lighter';
    var g = c.createRadialGradient(cx, cy, 0, cx, cy, R0 * 2.4); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.18, 'rgba(199,125,255,.75)'); g.addColorStop(.5, 'rgba(120,40,220,.35)'); g.addColorStop(1, 'rgba(60,10,120,0)'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R0 * 2.4, 0, TAU); c.fill();
    for (var k = 0; k < 7; k++) { c.strokeStyle = ['rgba(255,255,255,.7)', 'rgba(199,125,255,.8)', 'rgba(79,255,224,.6)'][k % 3]; c.lineWidth = (3 + (k % 3)) * dpr; c.beginPath(); for (var a = 0; a < 5.2; a += .08) { var rr = R0 * (.15 + a / 5.2 * 1.3), an = a * 1.6 + t * (2.4 + k * .3) + k * .9; var px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr * .85; if (a === 0) c.moveTo(px, py); else c.lineTo(px, py); } c.stroke(); }
    c.fillStyle = '#05010c'; c.beginPath(); c.arc(cx, cy, R0 * .32, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3 * dpr; c.stroke();
    c.restore();
    // lightning
    if (Math.random() < .25) { var ang = Math.random() * TAU, len = R0 * (2 + Math.random() * 3); bolts.push({ pts: zig(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len, dpr), life: .18 }); }
  }
  function zig(x0, y0, x1, y1, dpr) { var pts = [[x0, y0]], n = 9; for (var i = 1; i < n; i++) { var k = i / n; pts.push([x0 + (x1 - x0) * k + (Math.random() - .5) * 40 * dpr, y0 + (y1 - y0) * k + (Math.random() - .5) * 40 * dpr]); } pts.push([x1, y1]); return pts; }
  function drawBolts(c, dt, dpr) { c.save(); c.globalCompositeOperation = 'lighter'; for (var i = bolts.length - 1; i >= 0; i--) { var b = bolts[i]; b.life -= dt; if (b.life <= 0) { bolts.splice(i, 1); continue; } [[9, 'rgba(199,125,255,.35)'], [3, 'rgba(255,255,255,.95)']].forEach(function (s) { c.strokeStyle = s[1]; c.lineWidth = s[0] * dpr; c.beginPath(); b.pts.forEach(function (p, j) { if (j) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); }); } c.restore(); }
  // ---------------------------------------------------------------- each frame, while the event runs
  R.frame = function (api, dt) {
    api0 = api; t += dt;
    if (t > 2.6 && ui.card && !ui.cardOut) { ui.cardOut = true; ui.card.style.opacity = '0'; ui.card.style.transform = 'translate(-50%,-60%) scale(.96)'; }
    var cv = api.canvas(), c = api.ctx(), W = cv.width, H = cv.height, dpr = api.dpr();
    if (cam0) { var cm = api.cam(); cm.x = cam0.x; cm.y = cam0.y; }
    if (t > RIFT && !R.c1) { R.c1 = true; caption('A rift has opened in the casino floor.'); }
    if (t > RIP && !R.c2) { R.c2 = true; caption('The old casino is being pulled in.'); }
    if (t > SWELL && !R.c3) { R.c3 = true; caption(''); }
    // before the rip: the real casino, shaking, lights failing
    if (t < RIP) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0c0a22'; c.fillRect(0, 0, W, H);
      var sh = (1.5 + t * 1.8) * dpr; c.save(); c.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh); api.drawStatic(c); c.restore();
      api.drawPeople(); c.setTransform(1, 0, 0, 1, 0, 0);
      var dark = t < RIFT ? (Math.sin(t * 17) > .6 ? .35 : .08) : .25 + .35 * ease((t - RIFT) / 3);
      c.fillStyle = 'rgba(8,2,20,' + dark + ')'; c.fillRect(0, 0, W, H);
      drawRift(c, W, H, dpr); drawBolts(c, dt, dpr);
      for (var i = 0; i < 3; i++) dust.push({ x: Math.random() * W, y: Math.random() * H, life: 2 });
      drawPull(c, dt, W, H, dpr);
      return;
    }
    if (!snap) cut(api);
    // the void, the pieces spiralling into the rift, the players still standing
    c.setTransform(1, 0, 0, 1, 0, 0);
    var g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0, '#2a0c52'); g.addColorStop(.6, '#100524'); g.addColorStop(1, '#030108'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(199,125,255,.18)'; c.lineWidth = 1.5 * dpr; var gs = 64 * dpr, off = (t * 60 * dpr) % gs;
    for (var gx = -gs + off; gx < W + gs; gx += gs) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); }
    for (var gy = -gs + off; gy < H + gs; gy += gs) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    c.restore();
    var cx = W / 2, cy = H / 2;
    for (var k = 0; k < pieces.length; k++) {
      var p = pieces[k], lt = t - p.start;
      if (lt < 0) { c.drawImage(snap, p.x, p.y, p.w, p.h, p.x, p.y, p.w, p.h); continue; }
      if (lt < .35) { var j = 4 * dpr * lt; c.drawImage(snap, p.x, p.y, p.w, p.h, p.x + (Math.random() - .5) * j, p.y + (Math.random() - .5) * j, p.w, p.h); c.strokeStyle = 'rgba(255,190,255,' + lt / .35 + ')'; c.lineWidth = 2.5 * dpr; c.strokeRect(p.x, p.y, p.w, p.h); continue; }
      var q = Math.min(1, (lt - .35) / 1.8); if (q >= 1) continue;
      if (!p.fx) { p.fx = true; for (var d2 = 0; d2 < 5; d2++) sparks.push({ x: p.x + Math.random() * p.w, y: p.y + Math.random() * p.h, vx: (Math.random() - .5) * 260 * dpr, vy: (Math.random() - .5) * 260 * dpr, life: .7 + Math.random() * .5, col: Math.random() < .5 ? '#ffb3ff' : '#9fe7ff' }); }
      var e = q * q, rr = p.r0 * (1 - e), an = p.a0 + e * 5.5, px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr, sc = (1 - e * .92) * (1 + .15 * Math.sin(q * Math.PI));
      p.trail.push([px, py]); if (p.trail.length > 9) p.trail.shift();
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(199,125,255,' + (.5 * (1 - q)) + ')'; c.lineWidth = 10 * dpr * sc; c.lineCap = 'round'; c.beginPath(); p.trail.forEach(function (tp, ti) { if (ti) c.lineTo(tp[0], tp[1]); else c.moveTo(tp[0], tp[1]); }); c.stroke(); c.restore();
      c.save(); c.translate(px, py); c.rotate(p.spin * e * 3); c.scale(sc, sc);
      c.drawImage(snap, p.x, p.y, p.w, p.h, -p.w / 2, -p.h / 2, p.w, p.h);
      c.fillStyle = 'rgba(199,125,255,' + (.45 * e) + ')'; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.strokeStyle = 'rgba(27,22,54,.9)'; c.lineWidth = 2.5 * dpr / Math.max(.2, sc); c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h);
      c.restore();
    }
    drawRift(c, W, H, dpr); drawBolts(c, dt, dpr); drawSparks(c, dt, dpr);
    // the players float a little now there is no floor
    api.drawPeople();
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (t > SWELL + 1.6 && t < POP) { c.fillStyle = 'rgba(0,0,0,' + ease((t - SWELL - 1.6) / (POP - SWELL - 1.6)) * .85 + ')'; c.fillRect(0, 0, W, H); var pr = riftSize(W, H); c.save(); c.globalCompositeOperation = 'lighter'; var pg = c.createRadialGradient(cx, cy, 0, cx, cy, pr * 3 + 20 * dpr); pg.addColorStop(0, 'rgba(255,255,255,1)'); pg.addColorStop(1, 'rgba(199,125,255,0)'); c.fillStyle = pg; c.beginPath(); c.arc(cx, cy, pr * 3 + 20 * dpr, 0, TAU); c.fill(); c.restore(); }
    if (t >= POP) {
      var w = ease((t - POP) / .5), rad = Math.hypot(W, H) * (.05 + w * 1.2);
      var wg = c.createRadialGradient(cx, cy, 0, cx, cy, rad); wg.addColorStop(0, '#fff'); wg.addColorStop(.7, 'rgba(255,255,255,' + w + ')'); wg.addColorStop(1, 'rgba(255,250,240,' + w * .7 + ')'); c.fillStyle = wg; c.fillRect(0, 0, W, H);
      if (t > POP + .5) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); }
    }
    if (t > GO && !R.left) { R.left = true; document.documentElement.style.background = '#fff'; location.href = '/casino2/?reveal=1' + (R.preview ? '&preview=1' : ''); }
  };
  // dust being pulled toward the rift
  function drawPull(c, dt, W, H, dpr) { var cx = W / 2, cy = H / 2, R0 = riftSize(W, H); c.save(); c.globalCompositeOperation = 'lighter'; for (var i = dust.length - 1; i >= 0; i--) { var d = dust[i], dx = cx - d.x, dy = cy - d.y, l = Math.hypot(dx, dy) || 1; var sp = R0 > 0 ? 120 + 40000 / l : 0; d.x += (dx / l * sp - dy / l * sp * .5) * dt * dpr * .5; d.y += (dy / l * sp + dx / l * sp * .5) * dt * dpr * .5; d.life -= dt; if (d.life <= 0 || l < R0 * .3) { dust.splice(i, 1); continue; } c.fillStyle = 'rgba(220,190,255,.7)'; c.fillRect(d.x, d.y, 2 * dpr, 2 * dpr); } c.restore(); }
  function drawSparks(c, dt, dpr) { c.save(); c.globalCompositeOperation = 'lighter'; for (var i = sparks.length - 1; i >= 0; i--) { var s = sparks[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue; } c.fillStyle = s.col; c.globalAlpha = Math.min(1, s.life * 2); c.fillRect(s.x, s.y, 3 * dpr, 3 * dpr); } c.restore(); }
})();
