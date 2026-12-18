/* New Casino Reveal, part two: the new casino is built around the players, as a live event.
   Opened as /casino2/?reveal=1 straight after the old casino was pulled into the rift.
      0.0  white fades into deep space: stars, nebula, everyone floating, cinema bars still on
      1.4  THE ARCHITECT: a giant copy of the owner's avatar descends out of the stars
      3.4  the Architect conducts: beams of light stab down where each piece will land, and the
           floor streaks in from every direction, slamming into place with a ring of light;
           furniture drops onto it and bounces; the lights come on in waves
     14.0  the Architect claps: a flash, and it rises into the sky as a star
     15.4  the camera dives into the light at your feet
     17.2  white; snap back out
     18.0  BOOM: fireworks across the sky, confetti, the title, the bars slide away, and a prize
   It plays a soundtrack made in the browser: pad, impacts, riser and the boom. */
(function () {
  var C2 = window.C2, M = C2.map, T = M.T, TAU = Math.PI * 2;
  var RV = C2.reveal = { active: false, t: 0 };
  if (!/[?&]reveal=1/.test(location.search)) return;
  // The Grand Opening prize is paid by the server, once per account (POST /api/casino/reveal-claim).
  var PREVIEW = /[?&]preview=1/.test(location.search);   // read now: the page drops its query string once the reveal starts
  function claimPrize() {
    if (PREVIEW) { if (C2.ui && C2.ui.toast) C2.ui.toast('Preview: the Grand Opening prize is paid to players during the real event.'); return; }
    fetch('/api/casino/reveal-claim', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: '{}' }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok && d.won) { if (C2.ui && C2.ui.prize) C2.ui.prize({ name: 'The Grand Opening', icon: '🎉', color: '#ffd166' }, d.won); if (C2.ui && C2.ui.setBalance) C2.ui.setBalance(d.coins); }
      else if (d && d.already) { if (C2.ui && C2.ui.toast) C2.ui.toast('You already got your Grand Opening prize.'); }
      else if (d && d.message && C2.ui && C2.ui.toast) C2.ui.toast(d.message);
    }).catch(function () {});
  }
  var P = 4, pieces = [], byTile = {}, sparks = [], conf = [], rings = [], rockets = [], stars = [], ui = {}, booms = false, look = null, ownerNick = 'The owner', ac = null, master = null;
  var BUILD0 = 3.4, BUILD_END = 13.6, CLAP = 14, DIVE = 15.4, WHITE = 17.2, OUT = 18, END = 32;
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function W() { return C2.world; }
  document.documentElement.style.background = '#fff';
  for (var i = 0; i < 260; i++) stars.push({ x: Math.random(), y: Math.random(), s: Math.random() * 2 + .4, tw: Math.random() * 6 });

  RV.begin = function () {
    var w = W(); RV.active = true; RV.t = 0; look = w.me.look;
    fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) { if (s && s.look) look = s.look; if (s && s.by) ownerNick = s.by; }).catch(function () {});
    var ui0 = document.querySelector('.c2ui'); if (ui0) ui0.classList.add('rv-hide');
    var bar = 'position:fixed;left:0;right:0;height:9vh;background:#000;z-index:50;transition:height 1.2s cubic-bezier(.2,.8,.2,1)';
    ui.top = document.createElement('div'); ui.top.style.cssText = bar + ';top:0'; ui.bot = document.createElement('div'); ui.bot.style.cssText = bar + ';bottom:0'; document.body.appendChild(ui.top); document.body.appendChild(ui.bot);
    ui.cap = document.createElement('div'); ui.cap.style.cssText = 'position:fixed;left:50%;bottom:calc(9vh + 18px);transform:translateX(-50%);z-index:51;color:#fff;font:600 17px Fredoka,system-ui;text-shadow:0 2px 8px #000;pointer-events:none;opacity:0;transition:opacity .6s'; document.body.appendChild(ui.cap);
    var mx = w.me.x / T, my = w.me.y / T, list = [];
    for (var py = 0; py < Math.ceil(M.ROWS / P); py++) for (var px = 0; px < Math.ceil(M.COLS / P); px++) {
      var cx = px * P + P / 2, cy = py * P + P / 2, d = Math.hypot(cx - mx, (cy - my) * 1.2), a = Math.atan2(cy - my, cx - mx);
      list.push({ px: px, py: py, d: d, a: a });
    }
    var maxD = list.reduce(function (m, q) { return Math.max(m, q.d); }, 1);
    list.forEach(function (q) {
      q.land = BUILD0 + .4 + (q.d < 22 ? q.d / 22 * 6.6 : 6.6 + (q.d - 22) / Math.max(1, maxD - 22) * 2.4) + ((q.a + Math.PI) / TAU) * .35 + Math.random() * .25;
      q.fall = .9; var da = Math.random() * TAU; q.from = { dx: Math.cos(da) * rnd(900, 1600), dy: Math.sin(da) * rnd(700, 1200) - 500, rot: rnd(-2, 2) };
      pieces.push(q); byTile[q.px + ',' + q.py] = q;
    });
    M.PROPS.forEach(function (p) { var q = byTile[Math.floor(p.x / T / P) + ',' + Math.floor(p.y / T / P)]; p._land = (q ? q.land : BUILD_END) + .3 + Math.random() * .3; });
    music();
  };
  function caption(text) { if (!ui.cap) return; ui.cap.style.opacity = '0'; setTimeout(function () { ui.cap.textContent = text; ui.cap.style.opacity = text ? '1' : '0'; }, 300); }

  // ---------------------------------------------------------------- soundtrack (made here, no files)
  // the landing part of THE SWITCH soundtrack (music, narrator, effects), mixed to match this timeline;
  // if the browser will not play it, the old synthesised score below plays instead
  function music() {
    var mute = false; try { mute = localStorage.getItem('sh_switch_mute') === '1'; } catch (e) {}
    try { var a = new Audio('/casino/switch/switch-B.mp3'); a.muted = mute; a.play().then(function () { RV.track = a; }).catch(function () { synth(); }); } catch (e) { synth(); }
  }
  function synth() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); if (ac.resume) ac.resume();
      var n0 = ac.currentTime; master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
      var pad = ac.createGain(); pad.gain.setValueAtTime(.0001, n0); pad.gain.exponentialRampToValueAtTime(.22, n0 + 3); pad.gain.setValueAtTime(.22, n0 + DIVE); pad.gain.exponentialRampToValueAtTime(.0001, n0 + WHITE); var plp = ac.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.setValueAtTime(400, n0); plp.frequency.exponentialRampToValueAtTime(3200, n0 + DIVE); pad.connect(plp); plp.connect(master);
      [110, 130.8, 164.8, 220, 261.6].forEach(function (f, i) { var o = ac.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 2) * 6; o.connect(pad); o.start(n0); o.stop(n0 + WHITE + .2); });
      var len = ac.sampleRate * 4, nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var ns = ac.createBufferSource(); ns.buffer = nb; var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5; bp.frequency.setValueAtTime(300, n0 + CLAP); bp.frequency.exponentialRampToValueAtTime(7000, n0 + WHITE); var ng = ac.createGain(); ng.gain.setValueAtTime(.0001, n0 + CLAP); ng.gain.exponentialRampToValueAtTime(.45, n0 + WHITE - .1); ng.gain.exponentialRampToValueAtTime(.0001, n0 + WHITE + .1); ns.connect(bp); bp.connect(ng); ng.connect(master); ns.start(n0 + CLAP);
      var bo = ac.createOscillator(), bg = ac.createGain(); bo.frequency.setValueAtTime(110, n0 + OUT); bo.frequency.exponentialRampToValueAtTime(32, n0 + OUT + 1.5); bg.gain.setValueAtTime(.0001, n0 + OUT - .01); bg.gain.exponentialRampToValueAtTime(1, n0 + OUT + .02); bg.gain.exponentialRampToValueAtTime(.0001, n0 + OUT + 2); bo.connect(bg); bg.connect(master); bo.start(n0 + OUT - .02); bo.stop(n0 + OUT + 2.2);
      var ch = ac.createGain(); ch.gain.setValueAtTime(.0001, n0 + OUT); ch.gain.exponentialRampToValueAtTime(.25, n0 + OUT + .05); ch.gain.exponentialRampToValueAtTime(.0001, n0 + OUT + 5); ch.connect(master);
      [261.6, 329.6, 392, 523.3, 659.3].forEach(function (f) { var o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(ch); o.start(n0 + OUT); o.stop(n0 + OUT + 5); });
    } catch (e) { ac = null; }
  }
  function thump(v) { if (!ac || !master) return; try { var n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, n); o.frequency.exponentialRampToValueAtTime(45, n + .2); g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(v || .25, n + .01); g.gain.exponentialRampToValueAtTime(.0001, n + .3); o.connect(g); g.connect(master); o.start(n); o.stop(n + .35); } catch (e) {} }
  function pop() { if (!ac || !master) return; try { var n = ac.currentTime, len = ac.sampleRate * .5, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = .35; s.connect(g); g.connect(master); s.start(n); } catch (e) {} }

  // ---------------------------------------------------------------- update
  var lastThump = 0;
  RV.update = function (dt) {
    if (!RV.active) return;
    var w = W(); RV.t += dt; var t = RV.t;
    if (t > 1.4 && !RV.c1) { RV.c1 = true; caption('The Architect has arrived.'); }
    if (t > BUILD0 && !RV.c2) { RV.c2 = true; caption('The new casino is being built around you.'); }
    if (t > CLAP && !RV.c3) { RV.c3 = true; caption(''); rings.push({ x: w.me.x, y: w.me.y - 300, t0: t, R: 1600, col: '255,255,255' }); w.shake = 14; thump(.6); }
    pieces.forEach(function (q) {
      if (!q.hit && t >= q.land) {
        q.hit = true; var cx = (q.px * P + P / 2) * T, cy = (q.py * P + P / 2) * T;
        if (Math.hypot(cx - w.me.x, cy - w.me.y) < 1000) { rings.push({ x: cx, y: cy, t0: t, R: 260, col: '199,125,255' }); for (var i = 0; i < 6; i++) sparks.push({ x: cx + rnd(-90, 90), y: cy + rnd(-90, 90), vx: rnd(-200, 200), vy: rnd(-200, 200), life: rnd(.5, 1), col: Math.random() < .5 ? '#ffd166' : '#c77dff' }); w.shake = Math.max(w.shake || 0, 3.5); if (t - lastThump > .09) { lastThump = t; thump(.18); } }
      }
    });
    C2.render.ambientMul = .3 + .7 * ease((t - BUILD0) / (BUILD_END - BUILD0));
    if (t < DIVE) w.camZoom = t > BUILD_END - .2 ? .62 + .38 * ease((t - (BUILD_END - .2)) / 1.4) : .62;
    else if (t < WHITE) w.camZoom = 1 + 3.4 * ease((t - DIVE) / (WHITE - DIVE));
    else if (t < OUT) w.camZoom = 4.4 - 3.4 * ease((t - WHITE) / (OUT - WHITE) * 1.3);
    else w.camZoom = 1;
    if (t >= OUT && !booms) boom();
    if (ui.card && t > OUT + 6.2 && !ui.cardOut) { ui.cardOut = true; ui.card.classList.add('out'); setTimeout(function () { ui.card.remove(); }, 900); }
    if (booms && t > OUT + 6.8 && !ui.prized) { ui.prized = true; claimPrize(); }
    if (booms && t < OUT + 7 && Math.random() < dt * 4.5) launch();
    for (var i = sparks.length - 1; i >= 0; i--) { var s = sparks[i]; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .94; s.vy *= .94; if (s.life <= 0) sparks.splice(i, 1); }
    for (var j = conf.length - 1; j >= 0; j--) { var f = conf[j]; f.life -= dt; f.vz -= 900 * dt; f.z += f.vz * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.z < 0) { f.z = 0; f.vz *= -.3; f.vx *= .6; f.vy *= .6; } f.r += f.vr * dt; if (f.life <= 0) conf.splice(j, 1); }
    for (var k = rockets.length - 1; k >= 0; k--) { var r = rockets[k]; r.t += dt; if (!r.burst) { r.z += r.vz * dt; r.vz -= 300 * dt; if (r.vz < 120) { r.burst = true; r.t = 0; pop(); for (var m = 0; m < 70; m++) { var a = m / 70 * TAU, sp = rnd(160, 360); r.bits.push({ x: r.x, y: r.y - r.z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rnd(1, 1.8) }); } } } else { r.bits.forEach(function (b) { b.life -= dt; b.vy += 120 * dt; b.vx *= .97; b.vy *= .97; b.x += b.vx * dt; b.y += b.vy * dt; }); if (r.t > 2) rockets.splice(k, 1); } }
    rings = rings.filter(function (r) { return t - r.t0 < 1.3; });
    if (t >= END) { RV.active = false; C2.render.ambientMul = 1; w.camZoom = 1; document.documentElement.style.background = ''; }
  };
  function launch() { var w = W(); rockets.push({ x: w.me.x + rnd(-700, 700), y: w.me.y + rnd(-250, 300), z: 0, vz: rnd(650, 900), t: 0, bits: [], col: ['#ffd166', '#ff4fd8', '#4cc9f0', '#2bd576', '#ff6b3d', '#c77dff'][Math.floor(Math.random() * 6)] }); }
  function boom() {
    booms = true; var w = W(); w.shake = 26; rings.push({ x: w.me.x, y: w.me.y, t0: RV.t, R: 1500, col: '255,240,200' });
    for (var i = 0; i < 260; i++) { var a = Math.random() * TAU, s = rnd(120, 560); conf.push({ x: w.me.x, y: w.me.y, z: 30, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .55, vz: rnd(300, 1000), life: rnd(2, 4), r: Math.random() * 6, vr: rnd(-16, 16), s: rnd(4, 8), col: ['#ffd166', '#ff4fd8', '#4cc9f0', '#2bd576', '#ff6b3d', '#c77dff', '#ffffff'][i % 7] }); }
    for (var k = 0; k < 5; k++) launch();
    if (ui.top) { ui.top.style.height = '0'; ui.bot.style.height = '0'; }
    var ui0 = document.querySelector('.c2ui'); if (ui0) ui0.classList.remove('rv-hide');
    if (C2.ui && C2.ui.el) {
      var card = C2.ui.el('div', 'revealcard lg', '<div class="rc-kicker">LIVE EVENT COMPLETE</div><h1>The New Scrolls Casino</h1><p>Built around you by ' + C2.ui.esc(ownerNick) + '. Bigger rooms, new games, new staff. It is all open now.</p>', document.querySelector('.c2ui'));
      ui.card = card;
      C2.ui.chat('Scrolls Casino', 'The new casino is open. Welcome in!', '#ffd166', true);
    }
  }

  // ---------------------------------------------------------------- drawing
  RV.drawGround = function (c, vx0, vy0, vx1, vy1) {
    var t = RV.t, w = W();
    c.save(); c.fillStyle = '#04020b'; c.fillRect(vx0 - 400, vy0 - 400, vx1 - vx0 + 800, vy1 - vy0 + 800);
    var g = c.createRadialGradient(w.me.x - 200, w.me.y - 300, 0, w.me.x - 200, w.me.y - 300, 1500); g.addColorStop(0, 'rgba(120,40,220,.45)'); g.addColorStop(.5, 'rgba(40,20,110,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(vx0 - 400, vy0 - 400, vx1 - vx0 + 800, vy1 - vy0 + 800);
    var g2 = c.createRadialGradient(w.me.x + 600, w.me.y + 200, 0, w.me.x + 600, w.me.y + 200, 1100); g2.addColorStop(0, 'rgba(40,160,220,.28)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(vx0 - 400, vy0 - 400, vx1 - vx0 + 800, vy1 - vy0 + 800);
    var sw = vx1 - vx0 + 400, shh = vy1 - vy0 + 400;
    stars.forEach(function (s) { var x = vx0 - 200 + ((s.x * sw + t * 8 * s.s) % sw), y = vy0 - 200 + s.y * shh; c.fillStyle = 'rgba(255,255,255,' + (.4 + .5 * Math.abs(Math.sin(t * 1.5 + s.tw))) + ')'; c.fillRect(x, y, s.s * 1.6, s.s * 1.6); });
    c.restore();
    var S = P * T;
    pieces.forEach(function (q) {
      var x = q.px * S, y = q.py * S; if (x > vx1 + 200 || x + S < vx0 - 200 || y > vy1 + 300 || y + S < vy0 - 300) return;
      var p = (t - (q.land - q.fall)) / q.fall;
      if (p > -1.2 && p < 1) { var bq = Math.min(1, (p + 1.2) / 1.2); c.save(); c.globalCompositeOperation = 'lighter'; var bg = c.createLinearGradient(0, y - 900, 0, y + S); bg.addColorStop(0, 'rgba(199,125,255,0)'); bg.addColorStop(1, 'rgba(220,180,255,' + .35 * bq + ')'); c.fillStyle = bg; c.fillRect(x + S * .15, y - 900, S * .7, 900 + S); c.strokeStyle = 'rgba(220,180,255,' + .5 * bq + ')'; c.lineWidth = 3; c.strokeRect(x + 4, y + 4, S - 8, S - 8); c.restore(); }
      if (p < 0) return;
      if (p < 1) {
        var e = 1 - Math.pow(1 - p, 3), fx = x + q.from.dx * (1 - e), fy = y + q.from.dy * (1 - e), sc = 1 + .5 * (1 - e);
        c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(199,125,255,' + .45 * (1 - p) + ')'; c.lineWidth = S * .5 * sc; c.lineCap = 'round'; c.beginPath(); c.moveTo(fx + S / 2 + q.from.dx * .25 * (1 - e), fy + S / 2 + q.from.dy * .25 * (1 - e)); c.lineTo(fx + S / 2, fy + S / 2); c.stroke(); c.restore();
        c.save(); c.translate(fx + S / 2, fy + S / 2); c.rotate(q.from.rot * (1 - e)); c.scale(sc, sc);
        C2.render.drawGroundPiece(c, q.px * P, q.py * P, P, -S / 2, -S / 2);
        c.fillStyle = 'rgba(199,125,255,' + .4 * (1 - p) + ')'; c.fillRect(-S / 2, -S / 2, S, S);
        c.strokeStyle = '#1b1636'; c.lineWidth = 3; c.strokeRect(-S / 2, -S / 2, S, S);
        c.restore();
      } else {
        C2.render.drawGroundPiece(c, q.px * P, q.py * P, P, x, y);
        var fl = t - q.land; if (fl < .4) { c.fillStyle = 'rgba(255,240,255,' + (.6 * (1 - fl / .4)) + ')'; c.fillRect(x, y, S, S); }
      }
    });
    rings.forEach(function (r) { var q = (t - r.t0) / 1.3, R = r.R * ease(q); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(' + r.col + ',' + (1 - q) * .8 + ')'; c.lineWidth = 22 * (1 - q) + 2; c.beginPath(); c.ellipse(r.x, r.y, R, R * .6, 0, 0, TAU); c.stroke(); c.restore(); });
  };
  RV.doorsOn = function () { return RV.t > BUILD_END; };
  RV.propOff = function (p) {
    var t = RV.t, L = p._land || 0; if (t < L - .45) return null;
    var q = (t - (L - .45)) / .45; if (q < 1) return { dy: -(1 - q * q) * 600 };
    var b = t - L; return { dy: b < .4 ? -Math.abs(Math.sin(b / .4 * Math.PI)) * 20 * (1 - b / .4) : 0 };
  };
  RV.drawAfter = function (c, cam, VW, VH, dpr) {
    var t = RV.t, w = W(), A = window.SC && SC.art;
    c.save(); c.setTransform(dpr * cam.z, 0, 0, dpr * cam.z, -cam.x * dpr * cam.z, -cam.y * dpr * cam.z);
    // the Architect: the owner's own avatar, huge, in the sky above the player
    if (A && t > 1.2 && t < DIVE) {
      var inA = ease((t - 1.2) / 2), up = t > CLAP ? ease((t - CLAP) / (DIVE - CLAP)) : 0, s = 6.4 * (1 - up * .85), ax = w.me.x + 430, ay = w.me.y + 60 - (1 - inA) * 700 - up * 1100;
      c.save(); c.globalCompositeOperation = 'lighter'; var ag = c.createRadialGradient(ax, ay - 30 * s, 0, ax, ay - 30 * s, 90 * s); ag.addColorStop(0, 'rgba(255,240,200,' + .55 * inA + ')'); ag.addColorStop(1, 'rgba(199,125,255,0)'); c.fillStyle = ag; c.beginPath(); c.arc(ax, ay - 30 * s, 90 * s, 0, TAU); c.fill(); c.restore();
      c.save(); c.globalAlpha = inA * (1 - up * .9);
      A.drawGim(c, ax, ay, look || w.me.look, { t: t, dir: 0, scale: s, dance: t > BUILD0 && t < CLAP, shadow: false });
      c.restore();
      if (t < CLAP) { c.font = '700 26px Fredoka, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 6; c.strokeStyle = '#1b1636'; c.globalAlpha = inA; c.strokeText('👑 ' + ownerNick, ax, ay - 66 * s); c.fillStyle = '#ffd166'; c.fillText('👑 ' + ownerNick, ax, ay - 66 * s); c.globalAlpha = 1; }
      if (up > .9) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,' + (1 - (up - .9) * 10) + ')'; c.beginPath(); c.arc(ax, ay - 30 * s, 26, 0, TAU); c.fill(); c.restore(); }
    }
    c.save(); c.globalCompositeOperation = 'lighter'; sparks.forEach(function (s2) { c.fillStyle = s2.col; c.globalAlpha = Math.min(1, s2.life * 2); c.fillRect(s2.x, s2.y, 5, 5); }); c.restore();
    conf.forEach(function (f) { c.save(); c.translate(f.x, f.y - f.z); c.rotate(f.r); c.fillStyle = f.col; c.globalAlpha = Math.min(1, f.life); c.fillRect(-f.s, -f.s * .4, f.s * 2, f.s * .8); c.restore(); });
    c.save(); c.globalCompositeOperation = 'lighter';
    rockets.forEach(function (r) {
      if (!r.burst) { c.strokeStyle = 'rgba(255,230,180,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(r.x, r.y - r.z); c.lineTo(r.x, r.y - r.z + 40); c.stroke(); }
      else r.bits.forEach(function (b) { if (b.life <= 0) return; c.fillStyle = r.col; c.globalAlpha = Math.min(1, b.life); c.beginPath(); c.arc(b.x, b.y, 3.2, 0, TAU); c.fill(); c.globalAlpha = Math.min(1, b.life) * .35; c.beginPath(); c.arc(b.x, b.y, 9, 0, TAU); c.fill(); });
    });
    c.restore();
    c.restore();
    var a = 0;
    if (t < 1.2) a = 1 - ease(t / 1.2);
    if (t > DIVE - .3) a = Math.max(a, ease((t - (DIVE - .3)) / (WHITE - DIVE)));
    if (t > WHITE + .1) a = Math.min(a, 1 - ease((t - (WHITE + .1)) / (OUT - WHITE + .3)));
    if (t > OUT + .4) a = 0;
    if (a > 0) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); var sx = (w.me.x - cam.x) * cam.z * dpr, sy = (w.me.y - cam.y) * cam.z * dpr, R = Math.hypot(c.canvas.width, c.canvas.height);
      if (t > DIVE - .3 && t < OUT) { var g = c.createRadialGradient(sx, sy, 0, sx, sy, R * (.12 + a)); g.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, a * 2.2) + ')'); g.addColorStop(1, 'rgba(255,252,240,' + a + ')'); c.fillStyle = g; } else c.fillStyle = 'rgba(255,255,255,' + a + ')';
      c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.restore();
    }
  };
})();
