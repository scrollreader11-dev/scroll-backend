/* THE SWITCH: the New Casino Reveal, a five minute live event in the old casino.
   The owner arms a time in the admin panel (/api/casino-reveal). At that moment every player's camera
   glides to the fountain in the middle of the main hall and locks there, and the same show plays on
   every screen from the server's clock. Late arrivals drop in wherever it has got to.

     0:00  SIGNAL         the power fails, alarms; every camera locks onto the fountain
     0:20  THE CORE       the Casino Core erupts out of the fountain
     0:55  THE ORB HUNT   orbs burst out across the hall; players run into them to charge the core
                          (the server decides who caught each orb)
     1:35  THE ARCHITECT  a giant copy of the owner drops from the sky, lands, waves, summons a cursor
     1:55  ADMIN MODE     the camera pulls back over the whole hall; a giant mouse box-selects the casino,
                          right-clicks it, chooses Delete, confirms; the casino starts deleting
     2:30  ERROR          the casino crashes into an error screen of death, then restarts
     2:50  DETONATION     the core blows, time freezes, the blast runs backwards into a vortex
     2:57  THE PULL       the vortex eats the casino, the buttons on screen, then the players
     3:27  THE VOID       everyone flies together through hyperspace
     3:57  SINGULARITY    black, one point of light
     4:10  THE EDITOR     the cursor draws the new casino, fills the rooms, stamps the games, types its name
     4:43  PUBLISH        and publishes it; white; on to the new casino (casino2 ?reveal=1, ~28 s more)

   Sound: one mixed soundtrack (music, narrator, sound effects) in /casino/switch/switch-A.mp3, played from
   the show clock so everyone hears the same moment. Effects textures: /casino/switch/fx.webp (Kenney, CC0).
   /casino/?revealPreview=1 plays it for the owner only. Credits: /casino/switch/CREDITS.txt */
(function () {
  var SC = window.SC = window.SC || {};
  var R = SC.reveal = { on: false };
  var TAU = Math.PI * 2, skew = 0, armedAt = 0, started = false, LEN = 300, OWNER = { by: '', look: null };
  var BASE = '/casino/switch/', EC = { x: 1440, y: 1060 };   // the fountain in the middle of the main hall
  var A = { SIGNAL: 0, CORE: 20, ORBS: 55, CHARGED: 93, ARCH: 95, LAND: 99, ADMIN: 115, CURSOR: 121, MENU: 128, CONFIRM: 134, DELETE: 139.5, GLITCH: 146, BSOD: 150, RESTART: 161.8, BOOM: 170, FREEZE: 172.5, PULL: 177, VOID: 207, SING: 237, EDITOR: 250, PUBLISH: 283.3, LIGHT: 288, GO: 296 };
  var LINES = [[1.6, "Attention, everyone in the Scrolls Casino!", 2.83], [5.6, "Stay where you are. Something is moving under the floor.", 3.83], [23.5, "That is the Casino Core. It has powered this place since day one.", 4.9], [43.5, "And right now? It is running out of power.", 2.56], [49.6, "It needs every single one of you.", 2.02], [56.2, "Catch the orbs! Run right into them! Charge the core!", 3.31], [73.5, "Keep going! Every orb counts!", 1.98], [86.5, "Almost there. Almost there!", 2.04], [95.2, "Wait. Something is coming down that beam.", 2.91], [101.8, "It is the Architect.", 1.91], [107.8, "The one who built this casino. And it wants to show us something.", 3.77], [119.2, "Admin mode.", 1.08], [131.2, "Hold on. Is it deleting the casino?!", 2.77], [140.8, "It is actually doing it!", 1.22], [146.6, "Uh oh.", 0.76], [151.6, "That was NOT supposed to happen.", 2.64], [162.9, "The delete failed halfway.", 2.12], [165.5, "It is trying to undo it!", 1.08], [167.0, "It is overloading! Brace yourselves!", 2.18], [173.4, "Wait. It is going backwards!", 2.29], [179.8, "It is pulling everything in!", 1.4], [186.3, "Even the buttons!", 0.94], [193.8, "Hold on to something!", 1.19], [209.2, "Follow the Architect!", 1.17], [221.8, "Stay together!", 0.89], [232.6, "Here it comes!", 0.8], [240.6, "Everything you knew is gone.", 2.65], [245.6, "But the Architect saved one thing. The spark.", 3.25], [251.8, "And from that spark, we build something new.", 2.9], [281.2, "Ready?", 0.62], [286.2, "Welcome to the NEW Scrolls Casino!", 2.76]];

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(p) { p = cl(p, 0, 1); return p * p * (3 - 2 * p); }
  function easeIn(p) { p = cl(p, 0, 1); return p * p * p; }
  function easeOut(p) { p = cl(p, 0, 1); return 1 - Math.pow(1 - p, 3); }
  function easeIO(p) { p = cl(p, 0, 1); return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function spring(p) { p = cl(p, 0, 1); return 1 - Math.exp(-6 * p) * Math.cos(p * 18); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function seeded(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function win(a, b) { return t >= a && t < b; }
  function phase(a, b) { return cl((t - a) / (b - a), 0, 1); }
  function lerp(a, b, p) { return a + (b - a) * p; }
  function now() { return Date.now() + skew; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  // ================================================================ watching the switch
  function poll() {
    fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      if (!s || !s.ok) return;
      skew = s.now - Date.now(); if (s.len) LEN = s.len / 1000;
      if (s.by) OWNER.by = s.by; if (s.look) OWNER.look = s.look;
      if (s.live) { if (!/[?&]classic=1/.test(location.search)) location.replace('/casino2/'); return; }
      armedAt = s.armed ? s.at : 0;
      if (armedAt && !started) {
        var off = (now() - armedAt) / 1000;
        if (off >= A.GO - 1) { location.replace('/casino2/?reveal=1'); return; }
        if (off >= -0.25) { R.start(Math.max(0, off)); return; }
      }
      lobby();
    }).catch(function () {});
  }
  setInterval(function () { if (!started) { lobby(); if (armedAt && now() >= armedAt - 250) R.start(Math.max(0, (now() - armedAt) / 1000)); } else if (armedAt && !R.preview) { var real = (now() - armedAt) / 1000; if (Math.abs(real - t) > 1) t = real; } }, 250);
  setInterval(poll, 5000); setTimeout(poll, 800);
  if (/[?&]revealPreview=1/.test(location.search)) fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) { if (s && s.canPreview) { if (s.len) LEN = s.len / 1000; setTimeout(function () { R.preview = true; R.start(0); }, 2500); } }).catch(function () {});

  // ================================================================ sound: one mixed soundtrack, kept on the show clock
  var snd = { el: null, ok: false, muted: false, wantPlay: false, fx: {} };
  try { snd.muted = localStorage.getItem('sh_switch_mute') === '1'; } catch (e) {}
  function soundtrack() { if (!snd.el) { snd.el = new Audio(BASE + 'switch-A.mp3'); snd.el.preload = 'auto'; snd.el.muted = snd.muted; } return snd.el; }
  function fx(name, vol) { if (snd.muted) return; try { var a = snd.fx[name] || (snd.fx[name] = new Audio(BASE + name + '.mp3')); var c = a.cloneNode(); c.volume = vol == null ? .8 : vol; c.play().catch(function () {}); } catch (e) {} }
  function unlock() { var a = soundtrack(); if (!started) { a.play().then(function () { if (!started) a.pause(); snd.ok = true; }).catch(function () {}); } }
  function audioSync() {
    if (!started || !snd.wantPlay) return; var a = soundtrack();
    if (t >= A.GO - .2) { a.volume = Math.max(0, 1 - (t - A.GO + .2) * 2); return; }
    if (a.paused) { if (t < 0 || t > A.GO) return; try { a.currentTime = Math.max(0, t); } catch (e) {} a.play().then(function () { snd.ok = true; hideTapPill(); }).catch(function () { showTapPill(); }); return; }
    if (Math.abs(a.currentTime - t) > .6 && performance.now() - (snd.seekAt || 0) > 4000) { snd.seekAt = performance.now(); try { a.currentTime = t; } catch (e) {} }
  }
  setInterval(audioSync, 400);
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { window.addEventListener(ev, function () { if (started && snd.wantPlay && soundtrack().paused) audioSync(); else if (!started && armedAt) unlock(); }, true); });

  // ================================================================ before it starts: countdown pill and the headphones card
  var pill = null, hp = null;
  function lobby() {
    var left = armedAt ? armedAt - now() : 0;
    if (!armedAt || left > 3600000 || left <= 0) { if (pill) { pill.remove(); pill = null; } if (hp) { hp.remove(); hp = null; } return; }
    css();
    if (left < 900000) soundtrack();                        // start loading the soundtrack 15 minutes before
    if (!pill) { pill = el('div', 'sw-pill sw-glass', '<span class="sw-pi">⚡</span><span><b>THE SWITCH · live event</b><span class="sw-left"></span></span>'); document.body.appendChild(pill); }
    var s = Math.ceil(left / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), txt = (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s % 60).slice(-2);
    pill.querySelector('.sw-left').textContent = 'Starts in ' + txt + (s < 300 ? '. Stay in the casino.' : '');
    if (left < 180000 && !hp && !R.hpClosed) {
      hp = el('div', 'sw-hp sw-glass', '<button class="sw-x" aria-label="Close">×</button><div class="sw-hpi">🎧</div><h3>Headphones on. Sound up.</h3><p>THE SWITCH has a full soundtrack and a narrator. Turn your volume up so you hear everything.</p><div class="sw-hpt">Starts in <b class="sw-hpl"></b></div><button class="sw-test" type="button">🔊 Test my sound</button><small class="sw-ok" hidden>You should have heard a voice say "Sound check". If not, check the volume and the mute switch.</small>');
      hp.querySelector('.sw-x').onclick = function () { R.hpClosed = true; hp.remove(); hp = null; };
      hp.querySelector('.sw-test').onclick = function () { var a = new Audio(BASE + 'soundcheck.mp3'); a.play().catch(function () {}); unlock(); hp.querySelector('.sw-ok').hidden = false; this.textContent = '🔊 Play it again'; };
      document.body.appendChild(hp);
    }
    if (hp) hp.querySelector('.sw-hpl').textContent = txt;
  }
  function showTapPill() { if (ui.tap || snd.muted) return; ui.tap = el('button', 'sw-tap sw-glass sw-keep', '🔊 Tap for sound'); ui.tap.type = 'button'; ui.tap.onclick = function () { audioSync(); }; document.body.appendChild(ui.tap); }
  function hideTapPill() { if (ui.tap) { ui.tap.remove(); ui.tap = null; } }
  R.lobbyTest = function (ms) { armedAt = now() + ms; lobby(); };   // shows the countdown card (used when filming)

  // ================================================================ state
  var t = 0, api = null, ui = {}, flags = {}, parts = [], decals = [], bolts = [], snap = null, pieces = null, stars = null, relics = [], rings = [];
  var W = 0, H = 0, u = 1, k = 1, CX = 0, CY = 0, Z0 = 0, cam = { x: 0, y: 0 }, view = { x: 0, y: 0, z: 1 }, start0 = null;
  var trauma = 0, shX = 0, shY = 0;
  R.owner = OWNER; R.seek = function (s) { t = s; }; R.orbList = function () { return orbs; };

  // Quality: the event renders at no more than 1.25x pixel density, and drops to a lighter mode on its own
  // if a device can't keep up (no glow pass, a quarter-size light map, fewer particles and sprites).
  var Q = { low: /[?&]lowfx=1/.test(location.search), acc: 0, n: 0, checked: 0 };
  function quality(dt) { if (Q.low) return; Q.acc += dt; Q.n++; if (Q.n >= 90) { var avg = Q.acc / Q.n; Q.acc = 0; Q.n = 0; if (avg > 1 / 42 && t > 3) { Q.low = true; try { api.setDprCap(1); } catch (e) {} lightCv = null; } } }
  R.start = function (offset) {
    if (started) return; started = true; R.on = true; t = offset || 0;
    if (pill) { pill.remove(); pill = null; } if (hp) { hp.remove(); hp = null; }
    if (SC.show && SC.show.stop) try { SC.show.stop(); } catch (e) {}
    css(); buildUi(); loadFx(); loadOrbs();
    snd.wantPlay = true; audioSync();
    if (!OWNER.look) fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) { if (s) { if (s.by) OWNER.by = s.by; if (s.look) OWNER.look = s.look; } }).catch(function () {});
  };

  // ================================================================ effects textures (Kenney particle pack, CC0), tinted on demand
  var FX = { img: null, ok: false, S: 192, map: { flare_01: [0, 0], light_01: [192, 0], light_02: [384, 0], light_03: [576, 0], magic_01: [768, 0], magic_02: [960, 0], magic_03: [0, 192], magic_04: [192, 192], magic_05: [384, 192], smoke_04: [576, 192], smoke_07: [768, 192], smoke_08: [960, 192], smoke_10: [0, 384], spark_01: [192, 384], spark_04: [384, 384], spark_05: [576, 384], spark_06: [768, 384], spark_07: [960, 384], star_04: [0, 576], star_06: [192, 576], star_07: [384, 576], twirl_01: [576, 576], twirl_02: [768, 576], twirl_03: [960, 576], circle_02: [0, 768], circle_05: [192, 768], scorch_01: [384, 768], scorch_02: [576, 768], trace_02: [768, 768], slash_02: [960, 768], fire_01: [0, 960], flame_03: [192, 960], muzzle_02: [384, 960], dirt_02: [576, 960], window_03: [768, 960], symbol_02: [960, 960] }, tint: {} };
  function loadFx() { if (FX.img) return; FX.img = new Image(); FX.img.onload = function () { FX.ok = true; }; FX.img.src = BASE + 'fx.webp'; }
  function tex(name, col) {
    var key = name + col; if (FX.tint[key]) return FX.tint[key]; if (!FX.ok) return null;
    var m = FX.map[name]; if (!m) return null; var cv = document.createElement('canvas'); cv.width = cv.height = FX.S; var c = cv.getContext('2d');
    c.drawImage(FX.img, m[0], m[1], FX.S, FX.S, 0, 0, FX.S, FX.S); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, FX.S, FX.S);
    return (FX.tint[key] = cv);
  }
  function sprite(c, name, col, x, y, r, a, rot, blend, sx, sy) {
    var im = tex(name, col); if (!im || a <= 0 || r <= 0) return;
    c.save(); c.globalCompositeOperation = blend || 'lighter'; c.globalAlpha = cl(a, 0, 1); c.translate(x, y); if (rot) c.rotate(rot); if (sx || sy) c.scale(sx || 1, sy || 1);
    c.drawImage(im, -r, -r, r * 2, r * 2); c.restore();
  }
  var CYAN = '#4fd8ff', ICE = '#bff6ff', VIO = '#a46bff', PINK = '#ff4fd8', GOLD = '#ffd166', RED = '#ff4d6d', WHITE = '#ffffff', EMBER = '#ff8a3d', TAN = '#d9c3a0';
  function emit(o) { if (parts.length < (Q.low ? 220 : 600)) parts.push(o); }
  function burst(x, y, n, opt) {
    opt = opt || {};
    for (var i = 0; i < n; i++) { var a = opt.dir != null ? opt.dir + rnd(-1, 1) * (opt.spread || .6) : Math.random() * TAU, s = rnd(.25, 1) * (opt.speed || 300) * u;
      emit({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * (opt.flat || 1), g: (opt.g || 0) * u, drag: opt.drag == null ? 1.2 : opt.drag, life: rnd(.6, 1) * (opt.life || 1), l0: opt.life || 1, r: rnd(.6, 1.3) * (opt.size || 20) * u, grow: opt.grow || 0, tex: opt.tex || 'spark_05', col: opt.col || WHITE, rot: Math.random() * TAU, vr: rnd(-3, 3) * (opt.spin == null ? 1 : opt.spin), blend: opt.blend, stretch: opt.stretch }); }
  }
  function smoke(x, y, n, col, size, speed, life) { burst(x, y, n, { tex: pick(['smoke_04', 'smoke_07', 'smoke_08', 'smoke_10']), col: col || TAN, size: size || 60, speed: speed || 120, life: life || 2.2, drag: 2.2, grow: 1.2, blend: 'source-over', spin: .3, flat: .55 }); }
  function stepParts(c, dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.vx *= 1 - Math.min(1, p.drag * dt); p.vy *= 1 - Math.min(1, p.drag * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.r *= 1 + p.grow * dt;
      var q = p.life / p.l0, a = Math.min(1, q * 1.8) * (p.blend === 'source-over' ? .55 : 1);
      if (p.stretch) { var sp = Math.hypot(p.vx, p.vy) / Math.max(.01, u); sprite(c, p.tex, p.col, p.x, p.y, p.r, a, Math.atan2(p.vy, p.vx), p.blend, 1 + sp / 180, .35); }
      else sprite(c, p.tex, p.col, p.x, p.y, p.r, a, p.rot, p.blend);
    }
  }
  function bolt(x0, y0, x1, y1, col, life, w) { var pts = [[x0, y0]], n = 12; for (var i = 1; i < n; i++) { var q = i / n; pts.push([x0 + (x1 - x0) * q + rnd(-1, 1) * 20 * u, y0 + (y1 - y0) * q + rnd(-1, 1) * 20 * u]); } pts.push([x1, y1]); bolts.push({ pts: pts, life: life || .14, col: col || VIO, w: w || 1 }); }
  function drawBolts(c, dt) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.lineCap = 'round';
    for (var i = bolts.length - 1; i >= 0; i--) { var b = bolts[i]; b.life -= dt; if (b.life <= 0) { bolts.splice(i, 1); continue; } var a = cl(b.life / .14, 0, 1); c.globalAlpha = a * .35; c.strokeStyle = b.col; c.lineWidth = 7 * u * b.w; path(c, b.pts); c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = 2 * u * b.w; path(c, b.pts); }
    c.restore();
    bolts.forEach(function (b) { var e = b.pts[b.pts.length - 1]; sprite(c, 'flare_01', b.col, e[0], e[1], 26 * u * b.w, .7); });
  }
  function path(c, pts) { c.beginPath(); pts.forEach(function (p, j) { c[j ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.stroke(); }

  // ================================================================ the camera: locked on the fountain, moved like a film camera
  // [time, x offset from the fountain, y offset, zoom times the player's usual zoom]; null = where the player was
  var SHOTS = [
    [0, null, null, 1], [6, 0, 0, .82], [20, 0, -10, .85], [30, 0, -30, .9], [42, 0, -30, 1.02], [54, 0, -20, 1], [57.5, 0, 30, .62], [92, 0, 30, .62],
    [94.5, 60, -50, .8], [98.6, 120, -10, .9], [104, 120, -10, .98], [113, 110, -10, .95], [117.6, 0, 40, .4], [149, 0, 40, .42],
    [151, 0, -20, .92], [176, 0, -20, .92]
  ];
  function shotAt(tt) {
    var me = api.me(); if (!start0) start0 = { x: me.x, y: me.y - 30 };
    var a = SHOTS[0], b = SHOTS[SHOTS.length - 1];
    for (var i = 0; i < SHOTS.length - 1; i++) if (tt >= SHOTS[i][0] && tt < SHOTS[i + 1][0]) { a = SHOTS[i]; b = SHOTS[i + 1]; break; }
    if (tt >= b[0]) a = b;
    function pos(s) { return s[1] == null ? { x: start0.x, y: start0.y } : { x: EC.x + s[1], y: EC.y + s[2] }; }
    var p = a === b ? 1 : easeIO((tt - a[0]) / (b[0] - a[0])), pa = pos(a), pb = pos(b);
    return { x: lerp(pa.x, pb.x, p), y: lerp(pa.y, pb.y, p), z: lerp(a[3], b[3], p) };
  }
  function shake(amt) { trauma = Math.min(1, trauma + amt); }
  function noise1(x, s) { return Math.sin(x * 1.7 + s) * .5 + Math.sin(x * 3.1 + s * 2.3) * .3 + Math.sin(x * 7.3 + s * .7) * .2; }
  // screen shake moves the whole camera smoothly (trauma squared, layered sine noise): nothing inside the picture jitters on its own
  function placeCamera(dt) {
    var v = shotAt(t); view = v; trauma = Math.max(0, trauma - dt * .9);
    var amp = trauma * trauma * 24 * api.dpr(); shX = noise1(t * 9, 1) * amp; shY = noise1(t * 9, 7) * amp;
    var z = Z0 * v.z; api.setZoom(z); k = z * api.dpr();
    var sz = api.size(), cm = api.cam(); cm.x = v.x - sz[0] / 2 / z + shX / k; cm.y = v.y - sz[1] / 2 / z + shY / k; cam = cm;
  }
  function toScreen(wx, wy) { return [(wx - cam.x) * k, (wy - cam.y) * k]; }
  function everyone() { var me = api.me(), out = [me], ps = SC.dbg && SC.dbg.players ? SC.dbg.players() : {}; Object.keys(ps).forEach(function (id) { var p = ps[id]; if (p && !p.leaving && p !== me) out.push(p); }); return out; }

  // ================================================================ the orb hunt (same schedule as the server: casinoworld.js)
  var ORB = { T0: 55.5, T1: 92, N: 150, LIFE: 14, R: 46 }, orbs = null, orbSpots = null, orbN = 0, orbOn = 1, myOrbs = 0, flying = [];
  function loadOrbs() { fetch('/casino/switch-orbs.json', { cache: 'force-cache' }).then(function (r) { return r.json(); }).then(function (d) { orbSpots = d.spots || []; planOrbs(); }).catch(function () {}); }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
  function planOrbs() {
    if (!orbSpots || !orbSpots.length) return; var at = R.preview || !armedAt ? 1797000000000 : armedAt, r = mulberry(at % 2147483647); orbs = [];
    for (var i = 0; i < ORB.N; i++) { var sp = orbSpots[Math.floor(r() * orbSpots.length)]; orbs.push({ i: i, t: ORB.T0 + i * (ORB.T1 - ORB.T0) / ORB.N, x: sp[0] + (r() - .5) * 20, y: sp[1] + (r() - .5) * 20, taken: null, sent: false }); }
    (R.pendingTaken || []).forEach(function (i) { if (orbs[i]) orbs[i].taken = -1; });
  }
  function orbNeed() { return Math.max(12, Math.min(120, orbOn * 3)); }
  R.orbTaken = function (m) { orbN = m.n || orbN; orbOn = m.on || orbOn; var o = orbs && orbs[m.i]; if (!o) return; var mine = api && m.by === api.me().id; takeOrb(o, mine ? 'me' : m.by); };
  R.welcome = function (rv) { if (!rv) return; orbN = rv.n || 0; orbOn = rv.on || 1; if (orbs) rv.taken.forEach(function (i) { if (orbs[i]) orbs[i].taken = -1; }); else R.pendingTaken = rv.taken; };
  function takeOrb(o, by) {
    if (o.taken && o.taken !== 'pending') return; o.taken = by; o.tt = t;
    flying.push({ x: o.x, y: o.y, t0: t, mine: by === 'me' });
    if (by === 'me') { myOrbs++; fx('catch', .9); popText('+1 ⚡', o.x, o.y - 40); } else fx('blip', .25);
  }
  function orbsUpdate() {
    if (!orbs || !win(A.ORBS, A.CHARGED + 2)) return; var me = api.me();
    for (var i = 0; i < orbs.length; i++) {
      var o = orbs[i]; if (o.taken || t < o.t + .8 || t > o.t + ORB.LIFE) continue;
      if (Math.hypot(me.x - o.x, me.y - o.y) < ORB.R) {
        if (R.preview) { orbN++; takeOrb(o, 'me'); }
        else if (!o.sent && SC.netSend) { o.sent = true; o.taken = 'pending'; SC.netSend({ t: 'rvorb', i: o.i }); (function (oo) { setTimeout(function () { if (oo.taken === 'pending') { oo.taken = null; oo.sent = false; } }, 1500); })(o); }
      } else if (R.preview && t > o.t + 3.5 + seeded(i) * 6) {
        // preview only: the casino's characters catch the orbs that nobody else takes
        var ps = everyone(), best = null, bd = 1e9; ps.forEach(function (p) { if (p === me) return; var d = Math.hypot(p.x - o.x, p.y - o.y); if (d < bd) { bd = d; best = p; } });
        if (best && bd < 900) { orbN++; takeOrb(o, best.id); }
      }
    }
  }
  function drawOrbs(c) {
    if (!orbs) return; var core = toScreen(EC.x, EC.y - 60);
    for (var i = 0; i < orbs.length; i++) {
      var o = orbs[i], age = t - o.t; if (age < 0 || age > ORB.LIFE + .4 || (o.taken && o.taken !== 'pending')) continue;
      var dst = toScreen(o.x, o.y), land = cl(age / .8, 0, 1), sx = lerp(core[0], dst[0], land), gy = lerp(core[1], dst[1], land), arc = Math.sin(land * Math.PI) * 160 * u;
      var fade = age > ORB.LIFE - 1.2 ? cl((ORB.LIFE - age) / 1.2, 0, 1) : 1, pend = o.taken === 'pending' ? .5 : 1, bob = Math.sin(t * 3 + i) * 6 * u, x = sx, y = gy - arc - 26 * u + bob, rr = 22 * u * pend;
      if (land < 1) sprite(c, 'trace_02', CYAN, x, y, 40 * u, .7, 0, 'lighter', .4, 1.4);
      if (land >= 1 && age < 1.1) sprite(c, 'circle_05', ICE, x, gy, 60 * u * easeOut((age - .8) / .3), .8 * (1 - (age - .8) / .3), 0, 'lighter', 1, .45);
      c.fillStyle = 'rgba(8,20,40,.35)'; c.beginPath(); c.ellipse(sx, gy, 18 * u * fade, 6 * u * fade, 0, 0, TAU); c.fill();
      if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
      if (!Q.low) { sprite(c, 'light_01', CYAN, x, y, rr * 3, .5 * fade); sprite(c, 'star_06', CYAN, x, y, rr * 2.2, .6 * fade, -t * 1.4); } sprite(c, 'magic_02', ICE, x, y, rr * 1.6, .95 * fade, t * 2 + i); sprite(c, 'flare_01', WHITE, x, y, rr * 1.2, fade);
      if (!Q.low && Math.random() < .06) emit({ x: x + rnd(-10, 10) * u, y: y, vx: 0, vy: -30 * u, g: 0, drag: 0, life: .8, l0: .8, r: 8 * u, grow: 0, tex: 'spark_05', col: CYAN, rot: 0, vr: 0 });
    }
    for (var j = flying.length - 1; j >= 0; j--) {
      var f = flying[j], q = (t - f.t0) / .9; if (q >= 1) { flying.splice(j, 1); sprite(c, 'flare_01', WHITE, core[0], core[1], 90 * u, .8); flags.pulse = 1; continue; }
      var s0 = toScreen(f.x, f.y), e = easeIn(q), x2 = lerp(s0[0], core[0], e), y2 = lerp(s0[1] - 40 * u, core[1], e) - Math.sin(q * Math.PI) * 120 * u;
      sprite(c, 'flare_01', f.mine ? WHITE : CYAN, x2, y2, (f.mine ? 34 : 24) * u, 1); sprite(c, 'light_01', CYAN, x2, y2, 70 * u, .5);
      emit({ x: x2, y: y2, vx: 0, vy: 0, g: 0, drag: 0, life: .4, l0: .4, r: (f.mine ? 16 : 11) * u, grow: -1, tex: 'spark_05', col: f.mine ? WHITE : CYAN, rot: 0, vr: 0 });
    }
  }
  // a pointer to yourself when you are off screen, and to the nearest orb
  function offscreenArrows(c) {
    var me = api.me(), s = toScreen(me.x, me.y - 20), d = api.dpr(), m = 60 * d;
    if (s[0] < m || s[0] > W - m || s[1] < m || s[1] > H - m) { var x = cl(s[0], m, W - m), y = cl(s[1], m, H - m); arrow(c, x, y, Math.atan2(s[1] - y, s[0] - x), 'YOU', GOLD); }
    if (win(A.ORBS + 1, A.CHARGED) && orbs) { var best = null, bd = 1e9; orbs.forEach(function (o) { if (o.taken || t < o.t + .8 || t > o.t + ORB.LIFE - 1) return; var dd = Math.hypot(o.x - me.x, o.y - me.y); if (dd < bd) { bd = dd; best = o; } }); if (best && bd > 140) { var a = Math.atan2(best.y - me.y, best.x - me.x), px = s[0] + Math.cos(a) * 70 * u, py = s[1] + Math.sin(a) * 70 * u; c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = CYAN; c.strokeStyle = 'rgba(6,20,40,.9)'; c.lineWidth = 3 * d; c.beginPath(); c.moveTo(16 * d, 0); c.lineTo(-9 * d, -11 * d); c.lineTo(-3 * d, 0); c.lineTo(-9 * d, 11 * d); c.closePath(); c.stroke(); c.fill(); c.restore(); } }
  }
  function arrow(c, x, y, a, label, col) { var d = api.dpr(); c.save(); c.translate(x, y); c.save(); c.rotate(a); c.fillStyle = col; c.strokeStyle = 'rgba(10,6,30,.9)'; c.lineWidth = 3 * d; c.beginPath(); c.moveTo(26 * d, 0); c.lineTo(-10 * d, -16 * d); c.lineTo(-2 * d, 0); c.lineTo(-10 * d, 16 * d); c.closePath(); c.stroke(); c.fill(); c.restore(); c.font = '700 ' + 16 * d + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineWidth = 4 * d; c.strokeText(label, 0, 36 * d); c.fillStyle = '#fff'; c.fillText(label, 0, 36 * d); c.restore(); }
  var pops = [];
  function popText(txt, wx, wy) { pops.push({ txt: txt, x: wx, y: wy, t0: t }); }
  function drawPops(c) { for (var i = pops.length - 1; i >= 0; i--) { var p = pops[i], q = (t - p.t0) / 1.1; if (q >= 1) { pops.splice(i, 1); continue; } var s = toScreen(p.x, p.y); c.save(); c.globalAlpha = 1 - easeIn(q); c.font = '700 ' + Math.round(30 * u * (1 + .3 * spring(q * 2))) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 6 * u; c.strokeStyle = 'rgba(6,20,40,.9)'; c.strokeText(p.txt, s[0], s[1] - q * 60 * u); c.fillStyle = '#bff6ff'; c.fillText(p.txt, s[0], s[1] - q * 60 * u); c.restore(); } }

  // ================================================================ the page around the canvas: bigger, glassier, louder
  var cssDone = false;
  function css() {
    if (cssDone) return; cssDone = true; var st = document.createElement('style'); st.textContent = [
      '.sw-glass{color:#fff;font-family:Fredoka,system-ui,sans-serif;background:linear-gradient(135deg,rgba(255,255,255,.26),rgba(255,255,255,.06) 45%,rgba(255,255,255,.12));background-color:rgba(22,12,52,.84);border:1px solid rgba(255,255,255,.4);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -1px 1px rgba(255,255,255,.18),0 24px 60px rgba(6,2,24,.5)}',
      '.sw-pill{position:fixed;top:calc(64px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:9000;display:flex;align-items:center;gap:14px;padding:12px 22px 12px 12px;border-radius:24px;font-size:16px;pointer-events:none}',
      '.sw-pi{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;font-size:24px;background:radial-gradient(circle at 35% 30%,#fff,#4fd8ff 62%);box-shadow:0 0 22px #4fd8ff}',
      '.sw-pill b{display:block;font-size:18px}.sw-left{opacity:.88}',
      '.sw-hp{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9001;width:min(92vw,460px);padding:22px 24px 20px;border-radius:30px;text-align:center;animation:swup .7s cubic-bezier(.2,1.4,.4,1)}',
      '.sw-hp h3{margin:6px 0 6px;font:700 26px Fredoka,system-ui}.sw-hp p{margin:0 0 12px;font-size:16px;opacity:.9;line-height:1.4}.sw-hpi{font-size:64px;line-height:1;filter:drop-shadow(0 0 24px rgba(79,216,255,.8));animation:swbob 2s ease-in-out infinite}',
      '.sw-hpt{font-size:15px;opacity:.85;margin-bottom:12px}.sw-hpt b{font-size:20px;color:#7ff3ff}',
      '.sw-test,.sw-tap{font:700 18px Fredoka,system-ui;color:#062033;border:0;border-radius:18px;padding:14px 28px;background:radial-gradient(circle at 40% 30%,#fff,#7ff3ff 70%);box-shadow:0 0 26px rgba(79,216,255,.8),0 5px 0 #1b6f8c;cursor:pointer;touch-action:manipulation}',
      '.sw-test:active{transform:translateY(3px)}.sw-ok{display:block;margin-top:10px;opacity:.8;font-size:13px}',
      '.sw-x{position:absolute;top:10px;right:14px;width:34px;height:34px;border-radius:12px;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:22px;cursor:pointer}',
      '.sw-tap{position:fixed;left:50%;top:calc(16px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:9500;color:#fff;background:rgba(22,12,52,.6)}',
      '.sw-bar{position:fixed;left:0;right:0;height:0;background:#000;z-index:9402;transition:height 1.2s cubic-bezier(.2,.8,.2,1);pointer-events:none}',
      '.sw-title{position:fixed;left:50%;top:45%;transform:translate(-50%,-50%) scale(.94);z-index:9403;text-align:center;color:#fff;pointer-events:none;opacity:0;transition:opacity .9s,transform 1.4s cubic-bezier(.2,1,.3,1);font-family:Fredoka,system-ui,sans-serif;width:min(96vw,1300px)}',
      '.sw-title.on{opacity:1;transform:translate(-50%,-50%) scale(1)}',
      '.sw-title .k{font:600 clamp(15px,1.9vw,22px) Fredoka,system-ui;letter-spacing:4px;color:#7ff3ff;text-shadow:0 0 18px rgba(79,216,255,.9)}',
      '.sw-title .h{font:700 clamp(84px,16vw,240px)/.88 Fredoka,system-ui;letter-spacing:3px;background:linear-gradient(180deg,#fff 15%,#cdf7ff 50%,#4fd8ff 85%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 40px rgba(79,216,255,.85)) drop-shadow(0 8px 0 rgba(10,20,60,.9))}',
      '.sw-title .s{font:500 clamp(17px,2.2vw,26px) Fredoka,system-ui;margin-top:14px;opacity:.92;text-shadow:0 2px 12px #000}',
      '.sw-cap{position:fixed;left:50%;bottom:calc(12vh + 14px + env(safe-area-inset-bottom,0px));transform:translate(-50%,14px);z-index:9420;max-width:min(92vw,980px);text-align:center;color:#fff;padding:12px 24px 14px;border-radius:22px;background:rgba(10,6,30,.72);font:600 clamp(22px,3vw,36px)/1.25 Fredoka,system-ui;text-shadow:0 3px 14px #000,0 0 3px #000;opacity:0;transition:opacity .35s,transform .45s cubic-bezier(.2,1.3,.4,1);pointer-events:none}',
      '.sw-cap.on{opacity:1;transform:translate(-50%,0)}',
      '.sw-cap b{display:inline-block;font-size:.5em;letter-spacing:3px;color:#062033;background:#ffd166;border-radius:10px;padding:3px 10px 2px;margin-bottom:8px;box-shadow:0 0 18px rgba(255,209,102,.7)}',
      '.sw-alert{position:fixed;left:50%;top:calc(18px + env(safe-area-inset-top,0px));transform:translate(-50%,-170%);z-index:9404;display:flex;align-items:center;gap:16px;padding:14px 24px 14px 14px;border-radius:24px;transition:transform .6s cubic-bezier(.2,1.4,.4,1);pointer-events:none}',
      '.sw-alert.on{transform:translate(-50%,0)}',
      '.sw-alert .i{display:grid;place-items:center;width:54px;height:54px;border-radius:16px;font-size:30px;background:radial-gradient(circle at 35% 30%,#fff,#ff4d6d 62%);box-shadow:0 0 26px #ff4d6d;animation:swblink .8s steps(2) infinite}',
      '.sw-alert b{display:block;font-size:22px}.sw-alert small{font-size:15px;opacity:.88}',
      '.sw-meter{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top,0px));transform:translate(-50%,-260%);z-index:9404;width:min(94vw,680px);padding:16px 22px 18px;border-radius:28px;transition:transform .7s cubic-bezier(.2,1.3,.4,1)}',
      '.sw-meter.on{transform:translate(-50%,0)}',
      '.sw-meter .top{display:flex;align-items:center;gap:14px;margin-bottom:12px}.sw-meter .ic{display:grid;place-items:center;width:52px;height:52px;border-radius:16px;font-size:28px;background:radial-gradient(circle at 35% 30%,#fff,#4fd8ff 62%);box-shadow:0 0 24px #4fd8ff;flex:none}',
      '.sw-meter b{font-size:24px;letter-spacing:.5px}.sw-meter small{display:block;font-size:15px;opacity:.88}',
      '.sw-meter .bar{position:relative;height:22px;border-radius:12px;background:rgba(0,0,0,.4);overflow:hidden;box-shadow:inset 0 2px 4px rgba(0,0,0,.6)}',
      '.sw-meter .bar i{position:absolute;left:0;top:0;bottom:0;width:0;border-radius:12px;background:linear-gradient(90deg,#2ba8ff,#4fd8ff 40%,#b5ffff 75%,#fff);box-shadow:0 0 22px #4fd8ff;transition:width .25s}',
      '.sw-meter .bar i::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(255,255,255,.35) 0 10px,transparent 10px 22px)}',
      '.sw-meter .row{display:flex;justify-content:space-between;gap:10px;font-size:16px;margin-top:10px;font-weight:600}',
      '.sw-count{position:fixed;left:50%;top:44%;transform:translate(-50%,-50%);z-index:9430;font:700 clamp(160px,30vw,380px) Fredoka,system-ui;color:#fff;text-shadow:0 0 80px rgba(255,77,109,.95),0 10px 0 rgba(40,0,10,.8);pointer-events:none}',
      '.sw-stab{position:fixed;right:calc(20px + env(safe-area-inset-right,0px));top:calc(90px + env(safe-area-inset-top,0px));z-index:9404;padding:14px 20px;border-radius:20px;font-weight:700;pointer-events:none;opacity:0;transition:opacity .5s;min-width:220px}',
      '.sw-stab.on{opacity:1}.sw-stab small{display:block;font-size:13px;opacity:.85;letter-spacing:2px}.sw-stab b{font-size:40px;color:#ff8fa3}',
      '.sw-mute{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:9600;width:54px;height:54px;border-radius:18px;font-size:24px;cursor:pointer}',
      '.sw-cur{position:fixed;left:0;top:0;z-index:9460;width:120px;height:120px;pointer-events:none;transform-origin:0 0;filter:drop-shadow(0 10px 14px rgba(0,0,0,.55));display:none}',
      '.sw-ripple{position:fixed;z-index:9455;width:24px;height:24px;margin:-12px 0 0 -12px;border-radius:50%;border:4px solid #7ff3ff;pointer-events:none;animation:swrip .55s ease-out forwards}',
      '.sw-os{position:fixed;inset:0;z-index:9410;pointer-events:none;opacity:0;transition:opacity .6s}',
      '.sw-os.on{opacity:1}',
      '.sw-os .bar1{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:14px;padding:0 18px;color:#fff;font:600 18px Fredoka,system-ui;background:linear-gradient(180deg,rgba(40,26,90,.94),rgba(22,12,52,.94));border-bottom:1px solid rgba(255,255,255,.25);transform:translateY(-100%);transition:transform .7s cubic-bezier(.2,1.2,.4,1)}',
      '.sw-os.on .bar1{transform:none}.sw-os .dots{display:flex;gap:8px}.sw-os .dots i{width:16px;height:16px;border-radius:50%;background:#ff5f57}.sw-os .dots i+i{background:#febc2e}.sw-os .dots i+i+i{background:#28c840}',
      '.sw-os .tools{position:absolute;left:0;top:54px;bottom:44px;width:72px;display:flex;flex-direction:column;gap:10px;align-items:center;padding-top:14px;background:rgba(22,12,52,.85);border-right:1px solid rgba(255,255,255,.18);transform:translateX(-100%);transition:transform .7s .15s cubic-bezier(.2,1.2,.4,1)}',
      '.sw-os.on .tools{transform:none}.sw-os .tools span{display:grid;place-items:center;width:48px;height:48px;border-radius:14px;font-size:24px;background:rgba(255,255,255,.08)}.sw-os .tools span.on{background:#4fd8ff;box-shadow:0 0 18px #4fd8ff}',
      '.sw-os .stat{position:absolute;left:0;right:0;bottom:0;height:44px;display:flex;align-items:center;gap:22px;padding:0 20px;color:rgba(255,255,255,.88);font:500 15px Fredoka,system-ui;background:rgba(22,12,52,.9);border-top:1px solid rgba(255,255,255,.18);transform:translateY(100%);transition:transform .7s .25s cubic-bezier(.2,1.2,.4,1)}',
      '.sw-os.on .stat{transform:none}.sw-os .tag{margin-left:auto;background:#ff4d6d;color:#fff;border-radius:8px;padding:2px 10px;font-weight:700}',
      '.sw-sel{position:fixed;z-index:9440;border:3px dashed #7ff3ff;background:rgba(79,216,255,.12);pointer-events:none;display:none}',
      '.sw-selc{position:fixed;z-index:9441;pointer-events:none;font:700 18px Fredoka,system-ui;color:#062033;background:#7ff3ff;border-radius:10px;padding:4px 12px;display:none;box-shadow:0 0 18px rgba(79,216,255,.8)}',
      '.sw-menu{position:fixed;z-index:9450;min-width:330px;padding:10px;border-radius:20px;display:none;transform-origin:0 0;animation:swpop .22s cubic-bezier(.2,1.4,.4,1)}',
      '.sw-menu div{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:12px;font:500 21px Fredoka,system-ui}.sw-menu div span{width:26px;text-align:center}.sw-menu div kbd{margin-left:auto;opacity:.55;font:500 15px Fredoka,system-ui}',
      '.sw-menu div.hi{background:rgba(255,255,255,.18)}.sw-menu div.del{color:#ff9aac}.sw-menu div.del.hi{background:#ff4d6d;color:#fff}.sw-menu hr{border:0;border-top:1px solid rgba(255,255,255,.2);margin:6px 8px}',
      '.sw-dlg{position:fixed;left:50%;top:50%;z-index:9452;width:min(92vw,560px);padding:28px 30px 24px;border-radius:30px;transform:translate(-50%,-50%);display:none;animation:swpop2 .35s cubic-bezier(.2,1.4,.4,1)}',
      '.sw-dlg h3{margin:0 0 8px;font:700 30px Fredoka,system-ui;display:flex;gap:14px;align-items:center}.sw-dlg p{margin:0 0 20px;font-size:19px;opacity:.9;line-height:1.4}',
      '.sw-dlg .btns{display:flex;gap:14px;justify-content:flex-end}.sw-dlg button{font:700 20px Fredoka,system-ui;border:0;border-radius:16px;padding:14px 26px;color:#fff;background:rgba(255,255,255,.16)}.sw-dlg button.d{background:#ff4d6d;box-shadow:0 0 22px rgba(255,77,109,.6)}.sw-dlg button.hi{outline:4px solid #fff;outline-offset:2px}',
      '.sw-dlg .prog{height:18px;border-radius:10px;background:rgba(0,0,0,.4);overflow:hidden;margin:10px 0 12px}.sw-dlg .prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ff4d6d,#ff9aac);box-shadow:0 0 16px #ff4d6d}',
      '.sw-dlg .file{font:500 16px ui-monospace,Menlo,monospace;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sw-glitch{animation:swgl .12s steps(2) infinite}',
      '.sw-tip{position:fixed;z-index:9459;display:none;padding:10px 16px;border-radius:16px;font:500 20px Fredoka,system-ui;pointer-events:none;white-space:nowrap}.sw-tip b{margin-left:6px}.sw-tip small{display:block;font-size:14px;opacity:.8;margin-top:2px}',
      '.sw-undo{position:fixed;left:50%;top:59%;z-index:9452;width:min(92vw,560px);padding:24px 28px 22px;border-radius:28px;transform:translate(-50%,-50%);display:none;animation:swpop2 .3s cubic-bezier(.2,1.4,.4,1)}',
      '.sw-undo h3{margin:0 0 8px;font:700 26px Fredoka,system-ui}.sw-undo p{margin:0 0 14px;font-size:18px;opacity:.9}.sw-undo .err{display:none;margin:0 0 14px;padding:10px 14px;border-radius:12px;background:rgba(255,77,109,.25);color:#ffb3c1;font:600 17px Fredoka,system-ui}',
      '.sw-undo .btns{display:flex;gap:12px;justify-content:flex-end}.sw-undo button{font:700 19px Fredoka,system-ui;border:0;border-radius:14px;padding:12px 22px;color:#fff;background:rgba(255,255,255,.16)}.sw-undo button.d{background:#ff4d6d;box-shadow:0 0 20px rgba(255,77,109,.6)}',
      '.sw-undo.shake{animation:swshake .35s}@keyframes swshake{20%{transform:translate(-50%,-50%) translateX(-14px)}40%{transform:translate(-50%,-50%) translateX(12px)}60%{transform:translate(-50%,-50%) translateX(-8px)}80%{transform:translate(-50%,-50%) translateX(5px)}}',
      '.sw-bsod{position:fixed;inset:0;z-index:9470;background:#0d5bd7;color:#fff;font-family:"Segoe UI",system-ui,sans-serif;display:none;padding:clamp(24px,9vh,110px) clamp(24px,10vw,180px);box-sizing:border-box;transform-origin:50% 50%}',
      '.sw-bsod .face{font:300 clamp(110px,16vw,220px)/1 "Segoe UI",system-ui;margin-bottom:28px}.sw-bsod .msg{font:300 clamp(22px,2.8vw,38px)/1.35 "Segoe UI",system-ui;max-width:1100px}',
      '.sw-bsod .pct{font:300 clamp(22px,2.8vw,38px) "Segoe UI",system-ui;margin:30px 0 36px}',
      '.sw-bsod .low{display:flex;gap:28px;align-items:flex-start;font:400 clamp(14px,1.4vw,19px)/1.5 "Segoe UI",system-ui}.sw-bsod canvas{width:clamp(90px,10vw,140px);height:clamp(90px,10vw,140px);background:#fff;flex:none;image-rendering:pixelated}',
      '.sw-bsod.off{animation:swcrt .9s cubic-bezier(.6,0,.4,1) forwards}',
      '.sw-ed{position:fixed;inset:0;z-index:9410;pointer-events:none;display:none;font-family:Fredoka,system-ui,sans-serif;color:#1b1636}',
      '.sw-ed .top{position:absolute;left:0;right:0;top:0;height:60px;display:flex;align-items:center;gap:18px;padding:0 18px;background:#fbfaff;border-bottom:2px solid #e4e0f7;font:600 18px Fredoka,system-ui}',
      '.sw-ed .top .menu{display:flex;gap:18px;opacity:.7;font-weight:500}.sw-ed .top .nm{margin-left:8px}.sw-ed .pub{margin-left:auto;position:relative;overflow:hidden;font:700 20px Fredoka,system-ui;color:#fff;border-radius:16px;padding:12px 26px;background:linear-gradient(135deg,#7b5cff,#ff4fd8);box-shadow:0 6px 20px rgba(123,92,255,.45)}',
      '.sw-ed .pub i{position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,255,255,.35)}.sw-ed .pub .lbl{position:relative}.sw-ed .pub.hi{outline:4px solid #1b1636;outline-offset:2px}.sw-ed .pub.done{background:linear-gradient(135deg,#2bd576,#1fb3a5)}',
      '.sw-ed .rail{position:absolute;left:0;top:60px;bottom:0;width:84px;background:#f4f2ff;border-right:2px solid #e4e0f7;display:flex;flex-direction:column;align-items:center;gap:12px;padding-top:16px}',
      '.sw-ed .rail span{display:grid;place-items:center;width:56px;height:56px;border-radius:16px;font-size:28px;background:#fff;box-shadow:0 2px 0 #e4e0f7}.sw-ed .rail span.on{background:#7b5cff;box-shadow:0 0 0 3px #c9bdff}',
      '.sw-ed .side{position:absolute;right:0;top:60px;bottom:0;width:250px;background:#f4f2ff;border-left:2px solid #e4e0f7;padding:18px;box-sizing:border-box}',
      '.sw-ed .side h4{margin:0 0 12px;font:700 17px Fredoka,system-ui;opacity:.6;letter-spacing:1px}.sw-ed .side .ly{display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border-radius:12px;background:#fff;font-size:17px}.sw-ed .side .ly.on{background:#ede8ff;box-shadow:inset 0 0 0 2px #7b5cff}',
      '.sw-ed .side .as{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-top:6px}.sw-ed .side .as span{display:grid;place-items:center;height:62px;border-radius:14px;background:#fff;font-size:30px;box-shadow:0 2px 0 #e4e0f7}',
      '@media (max-width:900px){.sw-ed .side{display:none}.sw-menu{min-width:250px}.sw-menu div{font-size:17px;padding:9px 12px}}',
      '@keyframes swblink{50%{filter:brightness(.55)}}@keyframes swup{from{opacity:0;transform:translate(-50%,40px) scale(.9)}}@keyframes swbob{50%{transform:translateY(-6px)}}',
      '@keyframes swrip{to{width:110px;height:110px;margin:-55px 0 0 -55px;opacity:0;border-width:2px}}@keyframes swpop{from{transform:scale(.6);opacity:0}}@keyframes swpop2{from{transform:translate(-50%,-50%) scale(.7);opacity:0}}',
      '@keyframes swgl{0%{transform:translate(-50%,-50%) translate(6px,-3px);filter:hue-rotate(90deg)}100%{transform:translate(-50%,-50%) translate(-5px,4px);filter:hue-rotate(-60deg) saturate(2)}}',
      '@keyframes swcrt{0%{transform:scale(1,1);filter:brightness(1)}55%{transform:scale(1,.006);filter:brightness(3)}100%{transform:scale(0,.006);filter:brightness(5)}}',
      '.sw-pw{position:fixed;left:50%;top:36%;transform:translate(-50%,-50%);z-index:9450;display:none;align-items:center;gap:18px;padding:18px 26px;border-radius:24px;font:700 22px Fredoka,system-ui;animation:swpop2 .35s cubic-bezier(.2,1.4,.4,1)}',
      '.sw-pw .k{width:96px;height:50px;border-radius:30px;background:#2bd576;box-shadow:0 0 22px rgba(43,213,118,.6);position:relative;transition:background .15s,box-shadow .15s}.sw-pw .k i{position:absolute;top:6px;left:52px;width:38px;height:38px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.4);transition:left .18s cubic-bezier(.3,1.6,.5,1)}.sw-pw.off .k{background:#ff4d6d;box-shadow:0 0 22px rgba(255,77,109,.6)}.sw-pw.off .k i{left:6px}.sw-pw .st{min-width:44px}',
      '@keyframes swpopc{from{opacity:0;transform:scale(.8)}}',
      '.sw-ctx{position:fixed;z-index:9455;display:none;min-width:260px;padding:8px;border-radius:18px;transform-origin:0 0;animation:swpopc .22s cubic-bezier(.2,1.4,.4,1)}.sw-ctx div{padding:10px 14px;border-radius:12px;font:600 19px Fredoka,system-ui}.sw-ctx div.hi{background:#7b5cff}.sw-ctx hr{border:0;border-top:1px solid rgba(255,255,255,.2);margin:4px 6px}',
      '.sw-kbd{position:fixed;z-index:9455;display:none;gap:10px;align-items:center;font:700 26px Fredoka,system-ui;color:#fff;text-shadow:0 2px 8px #000;animation:swpopc .3s cubic-bezier(.2,1.4,.4,1)}.sw-kbd b{display:inline-block;min-width:64px;padding:12px 16px;border-radius:14px;background:linear-gradient(#fff,#d8d2f5);color:#1b1636;text-align:center;text-shadow:none;box-shadow:0 7px 0 #8d83c4,0 12px 24px rgba(0,0,0,.4);transition:transform .08s,box-shadow .08s}.sw-kbd.down b{transform:translateY(6px);box-shadow:0 1px 0 #8d83c4,0 4px 10px rgba(0,0,0,.4)}',
      '.sw-bt{position:fixed;left:14px;top:50%;transform:translateY(-50%);z-index:9450;display:none;padding:12px;border-radius:24px}.sw-bt .h{font:700 13px Fredoka,system-ui;letter-spacing:.1em;opacity:.7;text-align:center;margin-bottom:8px}.sw-bt .tl{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;font:600 18px Fredoka,system-ui;opacity:.5;transition:all .2s}.sw-bt .tl.on{opacity:1;background:rgba(127,243,255,.18);box-shadow:inset 0 0 0 2px #7ff3ff;transform:scale(1.06)}@media(max-width:700px){.sw-bt .tl span,.sw-bt .h{display:none}}',
      '.sw-dlg button.go{background:#2bd576;box-shadow:0 0 22px rgba(43,213,118,.6)}.sw-dlg .prog.go i{background:linear-gradient(90deg,#2bd576,#9dffc8);box-shadow:0 0 16px #2bd576}',
    ].join('\n'); document.head.appendChild(st);
  }
  var CURSORS = {
    arrow: '<svg viewBox="0 0 40 40"><path d="M4 2 L4 33 L12 25 L17.5 37 L23 34.5 L17.6 23 L29 23 Z" fill="#fff" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/></svg>',
    hand: '<svg viewBox="0 0 40 40"><path d="M14 20 V6 a3 3 0 0 1 6 0 V17 V15 a3 3 0 0 1 6 0 V18 a3 3 0 0 1 6 0 V27 c0 6 -4 10 -10 10 h-2 c-4 0 -7 -2 -9 -5 l-6 -9 a3 3 0 0 1 5 -3 Z" fill="#fff" stroke="#1b1636" stroke-width="2.4" stroke-linejoin="round"/></svg>',
    pen: '<svg viewBox="0 0 40 40"><path d="M6 34 L9 25 L28 6 L34 12 L15 31 Z" fill="#ffd166" stroke="#1b1636" stroke-width="2.4" stroke-linejoin="round"/><path d="M6 34 L9 25 L15 31 Z" fill="#1b1636"/><path d="M25 9 L31 15" stroke="#1b1636" stroke-width="2.4"/></svg>',
    fill: '<svg viewBox="0 0 40 40"><path d="M8 18 L19 7 L32 20 L21 31 Z" fill="#7ff3ff" stroke="#1b1636" stroke-width="2.4" stroke-linejoin="round"/><path d="M32 22 c3 5 3 8 0 9 c-3 -1 -3 -4 0 -9 Z" fill="#4fd8ff" stroke="#1b1636" stroke-width="2"/></svg>',
    beam: '<svg viewBox="0 0 40 40"><path d="M14 5 h12 M20 5 v30 M14 35 h12" stroke="#1b1636" stroke-width="5" stroke-linecap="round"/><path d="M14 5 h12 M20 5 v30 M14 35 h12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>',
    busy: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="13" fill="none" stroke="#1b1636" stroke-width="7"/><circle cx="20" cy="20" r="13" fill="none" stroke="#7ff3ff" stroke-width="4" stroke-dasharray="40 50"/></svg>'
  };
  function buildUi() {
    ui.top = el('div', 'sw-bar'); ui.top.style.top = '0'; ui.bot = el('div', 'sw-bar'); ui.bot.style.bottom = '0';
    ui.title = el('div', 'sw-title'); ui.cap = el('div', 'sw-cap');
    ui.alert = el('div', 'sw-alert sw-glass', '<span class="i">⚠</span><span><b>CASINO CORE FAILING</b><small>Stay where you are. Turn your sound up.</small></span>');
    ui.meter = el('div', 'sw-meter sw-glass sw-keep', '<div class="top"><span class="ic">⚡</span><div><b>CHARGE THE CORE</b><small>Walk into the orbs to catch them. Everyone\'s orbs count.</small></div></div><div class="bar"><i></i></div><div class="row"><span class="sw-n">0 orbs</span><span class="sw-me">You caught 0</span><span class="sw-p">0%</span></div>');
    ui.count = el('div', 'sw-count'); ui.count.hidden = true;
    ui.stab = el('div', 'sw-stab sw-glass', '<small>CORE STABILITY</small><b class="v">100%</b>');
    ui.mute = el('button', 'sw-mute sw-glass sw-keep'); ui.mute.type = 'button'; ui.mute.setAttribute('aria-label', 'Mute the event');
    ui.mute.textContent = snd.muted ? '🔇' : '🔊'; ui.mute.onclick = function () { snd.muted = !snd.muted; try { localStorage.setItem('sh_switch_mute', snd.muted ? '1' : '0'); } catch (e) {} soundtrack().muted = snd.muted; ui.mute.textContent = snd.muted ? '🔇' : '🔊'; if (!snd.muted) audioSync(); };
    ui.cur = el('div', 'sw-cur'); ui.curKind = '';
    ui.os = el('div', 'sw-os', '<div class="bar1"><span class="dots"><i></i><i></i><i></i></span><span>ScrollOS · Admin Mode · <b>Scrolls Casino.map</b></span></div><div class="tools"><span class="on">🖱️</span><span>✋</span><span>🔍</span><span>✏️</span><span>🗑️</span><span>⚙️</span></div><div class="stat"><span class="sw-os-p">players inside</span><span class="sw-os-o">objects</span><span>Zoom 40%</span><span class="tag">ADMIN</span></div>');
    ui.sel = el('div', 'sw-sel'); ui.selc = el('div', 'sw-selc');
    ui.menu = el('div', 'sw-menu sw-glass', '<div><span>📂</span>Open<kbd>Enter</kbd></div><div><span>✏️</span>Rename…<kbd>F2</kbd></div><div><span>📄</span>Duplicate<kbd>Ctrl D</kbd></div><div><span>🔧</span>Properties<kbd>Alt ↵</kbd></div><hr><div class="del"><span>🗑️</span>Delete Scrolls Casino<kbd>Del</kbd></div>');
    ui.dlg = el('div', 'sw-dlg sw-glass');
    ui.bsod = el('div', 'sw-bsod', '<div class="face">:(</div><div class="msg">Your casino ran into a problem and needs to restart. We\'re just collecting some error info, and then we\'ll restart for you.</div><div class="pct"><span class="sw-bp">0</span>% complete</div><div class="low"><canvas width="29" height="29"></canvas><div>For more information about this issue and possible fixes, ask the Architect.<br><br>If you call a support person, give them this info:<br>Stop code: CASINO_CORE_OVERLOAD<br>What failed: scrolls.sys</div></div>');
    ui.ed = el('div', 'sw-ed', '<div class="top"><span style="font-size:26px">🎨</span><b>Casino Editor</b><span class="menu"><span>File</span><span>Edit</span><span>View</span><span>Insert</span><span>Help</span></span><span class="nm">— untitled.casino</span><span class="pub"><i></i><span class="lbl">🚀 Publish</span></span></div><div class="rail"><span>🖱️</span><span class="t-pen">✏️</span><span>⬛</span><span class="t-fill">🪣</span><span class="t-stamp">⭐</span><span class="t-text">🔤</span></div><div class="side"><h4>LAYERS</h4><div class="ly l-w">🧱 Walls</div><div class="ly l-f">🎨 Floors</div><div class="ly l-g">🎰 Games</div><div class="ly l-t">🔤 Title</div><h4 style="margin-top:18px">ASSETS</h4><div class="as"><span>🎰</span><span>🎡</span><span>🃏</span><span>🏛️</span><span>🔥</span><span>🌿</span></div></div>');
    ui.mine = [ui.top, ui.bot, ui.title, ui.cap, ui.alert, ui.meter, ui.count, ui.stab, ui.os, ui.sel, ui.selc, ui.menu, ui.dlg, ui.bsod, ui.ed, ui.cur, ui.mute];
    ui.mine.forEach(function (e) { document.body.appendChild(e); });
    qr(ui.bsod.querySelector('canvas'));
  }
  function qr(cv) { var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 29, 29); c.fillStyle = '#0d5bd7'; for (var y = 0; y < 29; y++) for (var x = 0; x < 29; x++) if (seeded(x * 31 + y * 7) > .52) c.fillRect(x, y, 1, 1); [[0, 0], [22, 0], [0, 22]].forEach(function (p) { c.fillStyle = '#0d5bd7'; c.fillRect(p[0], p[1], 7, 7); c.fillStyle = '#fff'; c.fillRect(p[0] + 1, p[1] + 1, 5, 5); c.fillStyle = '#0d5bd7'; c.fillRect(p[0] + 2, p[1] + 2, 3, 3); }); }
  function bars(on) { ui.top.style.height = ui.bot.style.height = on ? '10vh' : '0'; }
  function title(kk, h, s) { ui.title.innerHTML = (kk ? '<div class="k">' + esc(kk) + '</div>' : '') + '<div class="h">' + esc(h) + '</div>' + (s ? '<div class="s">' + esc(s) + '</div>' : ''); ui.title.classList.add('on'); }
  var capKey = -1, capT = 0;
  function captions() {
    var cur = -1; for (var i = 0; i < LINES.length; i++) { var a = LINES[i][0], len = LINES[i][2] + .4; if (t >= a - .1 && t < a + len) cur = i; }
    if (cur === capKey) return; capKey = cur; ui.cap.classList.remove('on'); clearTimeout(capT);
    if (cur < 0) return; capT = setTimeout(function () { ui.cap.innerHTML = '<b>NARRATOR</b><br>' + esc(LINES[cur][1]); ui.cap.classList.add('on'); }, 120);
  }
  // the casino's own buttons and panels: usable until the vortex swallows them
  function hudEls() { var keep = document.getElementById('world'); return Array.prototype.filter.call(document.body.children, function (e) { if (ui.mine.indexOf(e) >= 0 || e === ui.tap || e.tagName === 'SCRIPT' || e.tagName === 'STYLE' || (keep && (e === keep || e.contains(keep))) || (api && e === api.canvas()) || (e.className && String(e.className).indexOf('sw-') === 0)) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }); }
  function hudFade(a) { hudEls().forEach(function (e) { e.style.transition = 'opacity .8s'; e.style.opacity = String(a); e.style.pointerEvents = a < .5 ? 'none' : ''; }); }
  function swallowHud(instant) {
    var tx = CX / api.dpr(), ty = CY / api.dpr();
    hudEls().forEach(function (e, i) {
      var r = e.getBoundingClientRect(), dx = tx - (r.left + r.width / 2), dy = ty - (r.top + r.height / 2);
      e.style.pointerEvents = 'none';
      if (instant) { e.style.opacity = '0'; e.style.visibility = 'hidden'; return; }
      var d = (i % 9) * .32 + Math.hypot(dx, dy) / 1000;
      e.style.opacity = '1'; e.style.transition = 'transform 2.4s cubic-bezier(.55,0,.9,.4) ' + d + 's, opacity .5s ease-in ' + (d + 2) + 's, filter 2.4s ' + d + 's'; e.style.transformOrigin = '50% 50%';
      requestAnimationFrame(function () { e.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (540 + i * 47) + 'deg) scale(.03)'; e.style.opacity = '0'; e.style.filter = 'hue-rotate(160deg) brightness(1.8)'; });
    });
  }

  // ================================================================ the giant cursor (screen space, CSS pixels)
  // keyframes: [time, x (fraction of width), y (fraction of height), cursor]; some are moved onto real buttons as they appear
  var CUR = [
    [121, 1.08, .74, 'arrow'], [121.9, .7, .6, 'arrow'], [122.6, .58, .42, 'arrow'], [123.3, .4, .5, 'arrow'], [124.1, .2, .2, 'arrow'], [124.6, .2, .2, 'arrow'], [126.4, .82, .84, 'arrow'], [127.4, .5, .47, 'arrow'], [128.2, .5, .47, 'arrow'],
    [129.2, .53, .53, 'arrow'], [129.9, .53, .58, 'arrow'], [130.6, .53, .64, 'arrow'], [131.4, .53, .7, 'arrow'], [132.4, .53, .78, 'hand'], [134.2, .53, .78, 'hand'],
    [135, .45, .58, 'arrow'], [136.5, .45, .6, 'hand'], [137.6, .45, .6, 'hand'], [138.3, .6, .6, 'hand'], [139.6, .6, .6, 'hand'], [140.2, .6, .55, 'busy'], [149.5, .62, .52, 'busy']
  ];
  function curAt() {
    var a = CUR[0], b = CUR[CUR.length - 1]; for (var i = 0; i < CUR.length - 1; i++) if (t >= CUR[i][0] && t < CUR[i + 1][0]) { a = CUR[i]; b = CUR[i + 1]; break; }
    if (t >= b[0]) a = b; var p = a === b ? 1 : easeIO((t - a[0]) / (b[0] - a[0]));
    return { x: lerp(a[1], b[1], p), y: lerp(a[2], b[2], p), kind: p < .5 ? a[3] : b[3] };
  }
  function setCursor(x, y, kind, press, sc, spin) {
    var e = ui.cur; e.style.display = 'block'; if (ui.curKind !== kind) { ui.curKind = kind; e.innerHTML = CURSORS[kind]; }
    var s = (window.innerWidth < 700 ? .7 : 1) * (press ? .86 : 1) * (sc == null ? 1 : sc), rot = kind === 'busy' ? (t * 360) % 360 : (spin || 0);
    var tf = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + s.toFixed(3) + ')' + (rot ? ' rotate(' + Math.round(rot) + 'deg)' : ''); if (e._tf !== tf) { e._tf = tf; e.style.transform = tf; }
  }
  function click(x, y) { var r = el('div', 'sw-ripple'); r.style.left = x + 'px'; r.style.top = y + 'px'; document.body.appendChild(r); setTimeout(function () { r.remove(); }, 600); }

  // ================================================================ the mouse: a cocky show-off that runs the whole event
  // hot spots: where each cursor's tip sits inside its 120px box, so a click lands where it points
  var HOT = { arrow: [12, 6], hand: [51, 12], pen: [18, 102], fill: [96, 93], beam: [60, 60], busy: [60, 60] };
  function aim(x, y, kind, press, sc, spin) { var s = (window.innerWidth < 700 ? .7 : 1) * (press ? .86 : 1) * (sc == null ? 1 : sc), h = HOT[kind] || HOT.arrow; setCursor(x - h[0] * s, y - h[1] * s, kind, press, sc, spin); }
  function tipEl() { if (!ui.tip) { ui.tip = el('div', 'sw-tip sw-glass'); document.body.appendChild(ui.tip); ui.mine.push(ui.tip); } return ui.tip; }
  function say(html, x, y) { var e = tipEl(); if (!html) { if (e.style.display !== 'none') e.style.display = 'none'; return; } if (e._h !== html) { e._h = html; e.innerHTML = html; } e.style.display = 'block'; e.style.left = Math.round(Math.min(x + 60, window.innerWidth - 260)) + 'px'; e.style.top = Math.round(Math.min(y + 56, window.innerHeight - 70)) + 'px'; }
  function swag(x, y) { return [x + Math.sin(t * 2.3) * 4, y - Math.abs(Math.sin(t * 8)) * 5]; }
  function seg(keys) {
    var a = keys[0], b = keys[keys.length - 1]; for (var i = 0; i < keys.length - 1; i++) if (t >= keys[i][0] && t < keys[i + 1][0]) { a = keys[i]; b = keys[i + 1]; break; }
    if (t >= b[0]) a = b; if (t < keys[0][0]) b = a; var p = a === b ? 1 : easeIO((t - a[0]) / (b[0] - a[0]));
    return { x: lerp(a[1], b[1], p), y: lerp(a[2], b[2], p), kind: p < .5 ? a[3] : b[3] };
  }
  // the power switch, the right-click menu and the Ctrl+V key
  function ptrUi() {
    var dp = api.dpr();
    if (!ui.pw) {
      ui.pw = el('div', 'sw-pw sw-glass', '<span>⚡ CASINO POWER</span><div class="k"><i></i></div><b class="st">ON</b>'); ui.ctx = el('div', 'sw-ctx sw-glass', '<div>✂️ Cut</div><div>📋 Copy core energy</div><div>📥 Paste</div><hr><div>🧬 Duplicate</div>'); ui.kbd = el('div', 'sw-kbd', '<b>Ctrl</b>+<b>V</b>');
      [ui.pw, ui.ctx, ui.kbd].forEach(function (e) { document.body.appendChild(e); ui.mine.push(e); });
    }
    state('pw', t < 2.8 ? (t >= .9 ? 'off' : 'on') : win(276.1, 278) ? (t >= 277 ? 'on' : 'off') : '', function (v) { ui.pw.style.display = v ? 'flex' : 'none'; ui.pw.classList.toggle('off', v === 'off'); ui.pw.querySelector('.st').textContent = v === 'off' ? 'OFF' : 'ON'; });
    state('ctx', win(50.8, 52.2) ? 1 : 0, function (v) { ui.ctx.style.display = v ? 'block' : 'none'; if (v) { ui.ctx.style.left = Math.round(CX / dp + 30 * u / dp + 8) + 'px'; ui.ctx.style.top = Math.round((flags.coreY || CY) / dp + 8) + 'px'; } });
    if (win(50.8, 52.2)) { var its = ui.ctx.querySelectorAll('div'); Array.prototype.forEach.call(its, function (d, i) { d.classList.toggle('hi', i === 1 && t > 51.35); }); }
    state('kbd', win(54.2, 56.3) ? 1 : 0, function (v) { ui.kbd.style.display = v ? 'flex' : 'none'; if (v) { ui.kbd.style.left = Math.round(W / dp * .63 - 80) + 'px'; ui.kbd.style.top = Math.round(H / dp * .6 + 96) + 'px'; } });
    if (win(54.2, 56.3)) ui.kbd.classList.toggle('down', win(55.3, 55.5));
  }
  // before admin mode: power off, drag the core up, copy and paste the orbs, drag the Architect down
  function ptrPre(dp) {
    var Wc = W / dp, Hc = H / dp;
    if (t < 2.8) {
      var kb = ui.pw.querySelector('.k').getBoundingClientRect(), kx = kb.left + kb.width * .5, ky = kb.top + kb.height * .55;
      var m = seg([[0, Wc * 1.05, Hc * .9, 'arrow'], [.78, kx, ky, 'hand'], [1.9, kx, ky, 'hand'], [2.7, -Wc * .12, Hc * .15, 'arrow']]), x = m.x, y = m.y, spin = 0;
      if (t < .78) spin = -360 * (1 - easeOut(t / .78)); else if (t < 1.9) { var sw = swag(x, y); x = sw[0]; y = sw[1]; spin = t > 1.1 ? Math.sin(t * 13) * 10 : 0; } else spin = -540 * easeIn(phase(1.9, 2.7));
      aim(x, y, m.kind, win(.9, 1.02), 1, spin); say(win(1.15, 2.2) ? '😎 <b>lights out.</b>' : '', x, y);
      once('pwc', .9, function () { click(kx, ky); });
      return true;
    }
    if (win(28.8, 43.3)) {
      var top = ((flags.coreY || CY) - 52 * u) / dp, cxs = CX / dp + 6, hold = win(30, 41.9);
      var m2 = seg([[28.8, Wc * 1.06, Hc * .2, 'arrow'], [30, cxs, top, 'hand'], [41.9, cxs, top, 'hand'], [43.2, Wc * .9, -Hc * .2, 'arrow']]), x2 = m2.x, y2 = m2.y, sp2 = 0;
      if (hold) { x2 = cxs + Math.sin(t * 50) * 2; y2 = top + Math.cos(t * 43) * 2; }
      if (t < 30) sp2 = 360 * (1 - easeOut(phase(28.8, 30))); if (t > 41.9) sp2 = 420 * easeIn(phase(41.9, 43.2));
      aim(x2, y2, m2.kind, hold, 1, sp2); say(win(30.4, 33.4) ? '↑ dragging <b>Casino Core</b>' : win(37.5, 40.5) ? '😏 <b>too easy.</b>' : '', x2, y2);
      once('cg', 30, function () { click(x2, y2); });
      return true;
    }
    if (win(49.6, 56.9)) {
      var cy3 = (flags.coreY || CY) / dp, cx3 = CX / dp + 30 * u / dp, fx3 = Wc * .63, fy3 = Hc * .6, mi = ui.ctx.querySelectorAll('div')[1], ir = ui.ctx.style.display === 'block' ? mi.getBoundingClientRect() : null;
      var ix = ir ? ir.left + 60 : cx3 + 70, iy = ir ? ir.top + ir.height * .5 : cy3 + 62;
      var m3 = seg([[49.6, -Wc * .1, Hc * .8, 'arrow'], [50.6, cx3, cy3, 'arrow'], [50.95, cx3, cy3, 'arrow'], [51.5, ix, iy, 'arrow'], [52.25, ix, iy, 'hand'], [53.6, fx3, fy3, 'arrow'], [55.9, fx3, fy3, 'arrow'], [56.85, Wc * 1.1, Hc * .25, 'arrow']]), x3 = m3.x, y3 = m3.y, sp3 = 0;
      if (t < 50.6) sp3 = 360 * (1 - easeOut(phase(49.6, 50.6))); if (win(53.6, 55.9)) { var s3 = swag(x3, y3); x3 = s3[0]; y3 = s3[1]; } if (t > 55.9) sp3 = -480 * easeIn(phase(55.9, 56.85));
      aim(x3, y3, m3.kind, win(50.8, 50.92) || win(52.2, 52.32) || win(55.3, 55.45), 1, sp3);
      say(win(52.3, 53.6) ? '✔ <b>copied:</b> core energy' : win(55.55, 56.7) ? '😎 <b>pasted. go get \'em.</b>' : '', x3, y3);
      once('cp1', 50.8, function () { click(x3, y3); }); once('cp2', 52.2, function () { click(x3, y3); }); once('cp3', 55.3, function () { click(x3, y3); });
      return true;
    }
    if (win(95, 100.4)) {
      var ap = toScreen(EC.x + 230, EC.y + 40), o = archPose(), s = 3.2 * u, gy = ap[1] + (t < A.LAND ? o.dy * u : 0), hx = ap[0] / dp + 4, hy = Math.max(70, (gy - 46 * s) / dp), x4, y4, k4 = 'hand', pr4 = false, sp4 = 0;
      if (t < 95.6) { var q4 = easeOut(phase(95, 95.6)); x4 = lerp(-Wc * .1, hx, q4); y4 = lerp(-Hc * .1, hy, q4); k4 = 'arrow'; sp4 = 360 * (1 - q4); }
      else if (t < 98.95) { x4 = hx; y4 = hy; pr4 = true; }
      else { var q5 = easeIn(phase(98.95, 100.3)); x4 = hx + q5 * Wc * .5; y4 = hy - q5 * Hc * .7; k4 = 'arrow'; sp4 = 600 * q5; }
      aim(x4, y4, k4, pr4, 1, sp4); say(win(96, 98.6) ? '👇 <b>get down here.</b>' : win(99.1, 100.4) ? '😎 <b>nailed it.</b>' : '', x4, y4);
      return true;
    }
    return false;
  }
  // the black hole: it clings to the edge of the screen, then gets sucked in
  function ptrPull(dp) {
    var Wc = W / dp, Hc = H / dp;
    if (t < A.PULL + 2.6) { var q = phase(A.PULL, A.PULL + 2.6), x = Wc - 74 - 70 * easeIn(q) + Math.sin(t * 55) * 5, y = Hc * .44 + Math.cos(t * 41) * 5; aim(x, y, 'hand', true, 1, -70 + Math.sin(t * 30) * 8); say(win(A.PULL + .3, A.PULL + 2.4) ? '😰 <b>nope nope nope</b>' : '', x - 330, y); return; }
    var q5 = phase(A.PULL + 2.6, A.PULL + 6.6), e5 = easeIn(q5), an5 = q5 * 9, r5 = (1 - e5) * Math.max(W, H) / dp * .45;
    aim(CX / dp + Math.cos(an5) * r5, CY / dp + Math.sin(an5) * r5 * .8, 'arrow', false, 1 - e5 * .95, an5 * 120); say('', 0, 0);
  }
  // the void: it rides along beside the Architect, leaving a trail
  function ptrVoid(dp) {
    var uu = Math.min(W / 1280, H / 720) * 1.05, lx = W / 2 + Math.sin(t * .4) * 40 * uu, ly = H / 2 + Math.cos(t * .33) * 30 * uu - 120 * uu;
    var x = (lx + Math.cos(t * .9) * 210 * uu) / dp, y = (ly - 30 * uu + Math.sin(t * 1.7) * 70 * uu) / dp, sc = 1, sp = Math.sin(t * 3) * 12;
    var qi = easeOut(phase(A.VOID + .5, A.VOID + 2.5)); x = lerp(-80, x, qi); y = lerp(H / dp + 80, y, qi);
    var fr = (t - A.VOID) % 5.5; if (fr < .8 && t > A.VOID + 3) sp = 360 * easeIO(fr / .8);
    var qo = easeIn(phase(A.SING - 1.6, A.SING - .1)); x = lerp(x, W / 2 / dp, qo); y = lerp(y, H / 2 / dp, qo); sc = 1 - .8 * qo; sp += qo * 720;
    aim(x, y, 'arrow', false, sc, sp);
    var tr = flags.ptrail || (flags.ptrail = []); tr.push([x * dp, y * dp]); if (tr.length > 28) tr.shift();
    say(win(A.VOID + 7, A.VOID + 9.5) ? '😎 <b>keep up.</b>' : win(A.VOID + 19, A.VOID + 21.5) ? '🛸 <b>wheee</b>' : '', x, y);
  }
  // the spark: it circles, grabs it and slams it into the floor, where the new casino starts
  function sparkAt() {
    var cx = W / 2, y0 = H / 2, uu = Math.min(W / 1280, H / 720) * 1.05, drag = easeIO(phase(248.4, 249.6)), sx = lerp(cx, W / 2, drag), sy = lerp(y0, H * .72, drag) - Math.sin(drag * Math.PI) * 90 * uu, px, py;
    function orbit(tt) { var r = (300 - 130 * cl((tt - 237) / 9, 0, 1)) * uu, a = tt * .7; return [cx + Math.cos(a) * r, y0 + Math.sin(a) * r * .6]; }
    if (t < 246) { var o = orbit(t); px = o[0]; py = o[1]; } else if (t < 247.8) { var o2 = orbit(246), q = easeIO(phase(246, 247.8)); px = lerp(o2[0], sx, q); py = lerp(o2[1], sy, q); } else { px = sx; py = sy; }
    return { sx: sx, sy: sy, px: px, py: py, drag: drag };
  }
  function ptrSing(dp) {
    var s = sparkAt(), hold = t >= 247.8, sp = t < 246 ? Math.sin(t * 2) * 15 : 0, sc = .2 + .8 * easeOut(phase(237, 237.8));
    aim(s.px / dp, s.py / dp, hold ? 'hand' : 'arrow', hold && t < 249.65, sc, sp);
    say(win(240, 243) ? '👀 <b>ooh. shiny.</b>' : win(248.5, 249.5) ? '💪 <b>mine.</b>' : '', s.px / dp, s.py / dp);
    once('sgc', 247.8, function () { click(s.px / dp, s.py / dp); });
  }

  // ================================================================ the Casino Core
  function core(c, x, y, R0, o) {
    o = o || {}; var spin = t * (o.spin || .6), heat = o.heat || 0, crack = o.crack || 0, pulse = 1 + .04 * Math.sin(t * 6) + (flags.pulse ? .08 : 0);
    var col = heat > .5 ? RED : CYAN, rgb = heat > .5 ? [255, 90, 110] : [79, 216, 255];
    rings3(c, x, y, R0, spin, rgb, true, o.wobble || 0);
    sprite(c, 'light_01', col, x, y, R0 * (3.4 + heat * 1.4), .5 + .3 * heat); sprite(c, 'twirl_02', col, x, y, R0 * 2.2, .35, -spin * 1.3);
    c.save(); c.translate(x, y);
    c.beginPath(); c.arc(0, 0, R0 * 1.06, 0, TAU); c.fillStyle = '#141032'; c.fill(); c.lineWidth = 4 * u; c.strokeStyle = '#05030f'; c.stroke();
    var sg = c.createRadialGradient(-R0 * .3, -R0 * .35, R0 * .1, 0, 0, R0); sg.addColorStop(0, '#ffffff'); sg.addColorStop(.25, 'rgb(' + rgb.join(',') + ')'); sg.addColorStop(.7, heat > .5 ? '#7a1030' : '#3a2a9e'); sg.addColorStop(1, '#0d0830');
    c.beginPath(); c.arc(0, 0, R0 * .82 * pulse, 0, TAU); c.fillStyle = sg; c.fill();
    for (var p = 0; p < 8; p++) { var a0 = p / 8 * TAU + spin * .35, a1 = a0 + TAU / 8 - .16; c.beginPath(); c.arc(0, 0, R0 * 1.02, a0, a1); c.arc(0, 0, R0 * .86, a1, a0, true); c.closePath(); var pg = c.createLinearGradient(0, -R0, 0, R0); pg.addColorStop(0, '#5a4f99'); pg.addColorStop(1, '#221a4d'); c.fillStyle = pg; c.fill(); c.strokeStyle = '#05030f'; c.lineWidth = 2.5 * u; c.stroke(); c.fillStyle = 'rgba(' + rgb.join(',') + ',' + (.55 + .45 * Math.sin(t * 4 + p)) + ')'; c.beginPath(); c.arc(Math.cos((a0 + a1) / 2) * R0 * .94, Math.sin((a0 + a1) / 2) * R0 * .94, 3.4 * u, 0, TAU); c.fill(); }
    if (crack > 0) { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (var q = 0; q < Math.floor(crack * 14); q++) { var ang = seeded(q) * TAU, len = R0 * (.4 + seeded(q + 9) * .6) * cl(crack * 1.4 - q * .05, 0, 1); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2.6 * u; c.beginPath(); var px = Math.cos(ang) * R0 * .15, py = Math.sin(ang) * R0 * .15; c.moveTo(px, py); for (var z = 1; z <= 4; z++) { var aa = ang + (seeded(q * 7 + z) - .5) * .7; px += Math.cos(aa) * len / 4; py += Math.sin(aa) * len / 4; c.lineTo(px, py); } c.stroke(); } }
    c.restore();
    sprite(c, 'magic_04', WHITE, x, y, R0 * .9, .55, spin * 2); sprite(c, 'flare_01', WHITE, x - R0 * .28, y - R0 * .32, R0 * .55, .8); sprite(c, 'light_02', col, x, y, R0 * (1.1 + heat * .8), .45 + heat * .4, spin * .5);
    rings3(c, x, y, R0, spin, rgb, false, o.wobble || 0);
    flags.pulse = 0;
  }
  function rings3(c, x, y, R0, spin, rgb, back, wob) {
    c.save(); c.translate(x, y); c.lineCap = 'round'; var lights = [];
    for (var i = 0; i < 3; i++) {
      var tilt = [.28, .45, .62][i], rot = [.3, -.6, 1.2][i] + Math.sin(t * .7 + i) * .1 + (wob ? Math.sin(t * 9 + i) * wob : 0), rr = R0 * [1.45, 1.7, 1.95][i], sp = spin * [1.4, -1, .7][i];
      c.save(); c.rotate(rot); c.scale(1, tilt); var a0 = back ? Math.PI : 0, a1 = back ? TAU : Math.PI;
      c.strokeStyle = '#0a0720'; c.lineWidth = 9 * u / tilt * .5; c.beginPath(); c.arc(0, 0, rr, a0, a1); c.stroke();
      c.strokeStyle = 'rgba(' + rgb.join(',') + ',.95)'; c.lineWidth = 4 * u / tilt * .5; c.beginPath(); c.arc(0, 0, rr, a0, a1); c.stroke();
      c.restore();
      for (var n = 0; n < 4; n++) { var a = sp + n / 4 * TAU, inHalf = back ? Math.sin(a) < 0 : Math.sin(a) >= 0; if (!inHalf) continue; var lx = Math.cos(a) * rr, ly = Math.sin(a) * rr * tilt, cr = Math.cos(rot), sr = Math.sin(rot); lights.push([x + lx * cr - ly * sr, y + lx * sr + ly * cr]); }
    }
    c.restore();
    lights.forEach(function (l) { sprite(c, 'flare_01', WHITE, l[0], l[1], 12 * u, 1); });
  }
  function beam(c, x, y, a, wk) { if (a <= 0) return; var w = 50 * u * (wk || 1) * (1 + .08 * Math.sin(t * 30)); c.save(); c.globalCompositeOperation = 'lighter'; var g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(79,216,255,0)'); g.addColorStop(.35, 'rgba(79,216,255,' + .45 * a + ')'); g.addColorStop(.5, 'rgba(255,255,255,' + .95 * a + ')'); g.addColorStop(.65, 'rgba(79,216,255,' + .45 * a + ')'); g.addColorStop(1, 'rgba(79,216,255,0)'); c.fillStyle = g; c.fillRect(x - w, -20, w * 2, y + 20); c.restore(); for (var i = 0; i < 6; i++) { var yy = (t * 900 * u + i * 150 * u) % (y + 200 * u); sprite(c, 'flare_01', ICE, x, y - yy, 34 * u, .6 * a); } sprite(c, 'light_03', CYAN, x, y, 160 * u * (wk || 1), .5 * a); }

  // ================================================================ the Architect: the owner's avatar, huge, with hands
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function glove(c, x, y, s, rot, pose, flip) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s * (flip ? -1 : 1), s); c.lineJoin = 'round'; c.lineWidth = 2.6; c.strokeStyle = '#1b1636';
    var g = c.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dcd8ee'); c.fillStyle = g;
    if (pose === 'point') { rrect(c, -9, -7, 16, 15, 6); c.fill(); c.stroke(); rrect(c, 4, -5, 17, 6.5, 3.2); c.fill(); c.stroke(); rrect(c, -13, -3, 8, 7, 3); c.fill(); c.stroke(); }
    else if (pose === 'fist') { rrect(c, -9, -8, 18, 16, 7); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-3, -8); c.lineTo(-3, -1); c.moveTo(3, -8); c.lineTo(3, -1); c.stroke(); }
    else { for (var f = 0; f < 4; f++) { c.save(); c.rotate(-.5 + f * .33); rrect(c, -3, -20, 6.5, 14, 3.2); c.fill(); c.stroke(); c.restore(); } c.beginPath(); c.ellipse(0, 0, 10, 9, 0, 0, TAU); c.fill(); c.stroke(); c.save(); c.rotate(1.4); rrect(c, -3, -16, 6.5, 11, 3.2); c.fill(); c.stroke(); c.restore(); }
    c.fillStyle = '#7b5cff'; rrect(c, -8, 7, 16, 7, 3); c.fill(); c.stroke();
    c.restore();
  }
  // pose for this moment: offset, squash and stretch, facing, what the hands do
  function archPose() {
    var o = { dx: 0, dy: 0, sx: 1, sy: 1, dir: 0, hands: 'idle', alpha: 1, dance: false, fall: 0, spin: 0 };
    if (t > A.RESTART) { o.hands = 'hold'; o.dir = 1; o.dx = Math.sin(t * 40) * 4; o.sy = 1 + .03 * Math.sin(t * 30); if (t > A.BOOM) { var f = t - A.BOOM; o.dx = 700 * f + 900 * f * f; o.dy = -1100 * f; o.spin = f * 9; o.alpha = Math.max(0, 1 - f / .7); } return o; }
    if (t < A.LAND) { var q = phase(A.ARCH, A.LAND); o.fall = 1 - easeIn(q); o.dy = -o.fall * 1400; o.sx = .82; o.sy = 1.35; o.hands = 'up'; return o; }
    var lt = t - A.LAND;
    if (lt < 1.2) { var sq = 1 - spring(lt / 1.2); o.sx = 1 + .4 * sq; o.sy = 1 - .38 * sq; o.hands = 'down'; }
    else if (lt < 4.5) { o.sy = 1 + .02 * Math.sin(t * 3); o.dir = lt < 2.6 ? 1 : lt < 3.6 ? 2 : 0; }
    else if (lt < 7.5) { o.hands = 'wave'; o.sy = 1 + .02 * Math.sin(t * 3); }
    else if (lt < 12) { o.hands = 'cross'; o.dy = -Math.sin(t * 1.6) * 6; o.dance = lt > 9 && lt < 11; }
    else if (lt < 16) { o.hands = 'summon'; o.dy = -10 - Math.sin(t * 2) * 6; }
    else { o.hands = 'point'; o.dy = -Math.sin(t * 1.4) * 5; }
    return o;
  }
  function architect(c, x, y, s) {
    var A2 = SC.art; if (!A2) return; var o = archPose(), look = OWNER.look || { skin: 'gim', body: '#4fd8ff', hat: 'crown' }, m = s / 3.2;
    if (o.alpha <= 0) return; var gx = x + o.dx * m, gy = y + o.dy * m;
    c.save(); if (o.alpha < 1) c.globalAlpha = o.alpha; if (o.spin) { c.translate(gx, gy - 30 * s); c.rotate(o.spin); c.translate(-gx, -(gy - 30 * s)); }
    if (o.fall > .02) { sprite(c, 'trace_02', ICE, gx, gy - 220 * m, 260 * m, .75 * o.fall, 0, 'lighter', .5, 2.6); sprite(c, 'light_01', CYAN, gx, gy - 60 * m, 200 * m, .6); }
    c.fillStyle = 'rgba(8,4,24,' + .35 * (1 - o.fall * .8) + ')'; c.beginPath(); c.ellipse(x, y + 4 * s, 19 * s * (1 - o.fall * .5), 6 * s * (1 - o.fall * .5), 0, 0, TAU); c.fill();
    sprite(c, 'light_01', CYAN, gx, gy - 30 * s, 80 * s, .45);
    c.save(); c.translate(gx, gy); c.scale(o.sx, o.sy); c.translate(-gx, -gy);
    A2.drawGim(c, gx, gy, look, { t: t, dir: o.dir, scale: s, dance: o.dance, moving: false, noSeason: true });
    c.restore();
    var ey = gy - 27 * s * o.sy; sprite(c, 'flare_01', CYAN, gx - 6 * s, ey, 9 * s, .85); sprite(c, 'flare_01', CYAN, gx + 6 * s, ey, 9 * s, .85);
    var hy = gy - 20 * s * o.sy, gs = s * .95;
    if (o.hands === 'up') { glove(c, gx - 22 * s, hy - 26 * s, gs, -.3, 'open'); glove(c, gx + 22 * s, hy - 26 * s, gs, .3, 'open', true); }
    else if (o.hands === 'down') { glove(c, gx - 30 * s, gy - 4 * s, gs, -.2, 'fist'); glove(c, gx + 30 * s, gy - 4 * s, gs, .2, 'fist', true); }
    else if (o.hands === 'wave') { var w = Math.sin(t * 10) * .5; glove(c, gx - 28 * s, hy + 6 * s, gs, -.1, 'fist'); glove(c, gx + 30 * s, hy - 26 * s, gs, .2 + w, 'open', true); }
    else if (o.hands === 'cross') { glove(c, gx - 12 * s, hy + 8 * s, gs, .9, 'fist'); glove(c, gx + 12 * s, hy + 8 * s, gs, -.9, 'fist', true); }
    else if (o.hands === 'summon') { var sp = (t - A.LAND - 12); glove(c, gx - 30 * s, hy - 22 * s - Math.sin(t * 4) * 4 * s, gs, -.4, 'open'); glove(c, gx + 30 * s, hy - 22 * s + Math.sin(t * 4) * 4 * s, gs, .4, 'open', true); sprite(c, 'twirl_03', VIO, gx, hy - 46 * s, 34 * s * ease(sp / 2), .8, t * 3); sprite(c, 'magic_05', PINK, gx, hy - 46 * s, 24 * s * ease(sp / 2), .8, -t * 2); }
    else if (o.hands === 'point') { glove(c, gx - 28 * s, hy + 6 * s, gs, -.1, 'fist'); glove(c, gx + 32 * s, hy - 10 * s, gs, -.5, 'point'); }
    else if (o.hands === 'hold') { var h1 = [gx - 44 * s, hy - 4 * s], h2 = [gx - 40 * s, hy + 16 * s]; glove(c, h1[0], h1[1], gs, -.15, 'open', true); glove(c, h2[0], h2[1], gs, .1, 'open', true); if (t < A.BOOM) { var cy2 = flags.coreY || CY; if (Math.random() < .7) bolt(h1[0] - 10 * s, h1[1], CX + rnd(-20, 20) * u, cy2 + rnd(-20, 20) * u, CYAN, .12, 1.1); if (Math.random() < .7) bolt(h2[0] - 10 * s, h2[1], CX + rnd(-20, 20) * u, cy2 + rnd(-20, 20) * u, ICE, .12, .9); sprite(c, 'light_01', CYAN, h1[0], h1[1], 60 * s, .6); } }
    else { glove(c, gx - 29 * s, hy + 8 * s + Math.sin(t * 3) * s, gs, -.2, 'open'); glove(c, gx + 29 * s, hy + 8 * s - Math.sin(t * 3) * s, gs, .2, 'open', true); }
    c.restore();
    var nm = 'THE ARCHITECT · ' + (OWNER.by || 'the owner'); c.save(); c.font = '700 ' + Math.round(18 * m * 1.2) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 6 * m; c.strokeStyle = 'rgba(6,16,40,.92)'; var ny = gy - 64 * s * o.sy; c.strokeText(nm, gx, ny); c.fillStyle = '#9ff6ff'; c.fillText(nm, gx, ny); c.restore();
  }

  // ================================================================ one frame
  var oopsSeen = {};
  function oops(where, e) { var key = where + ':' + (e && e.message); if (oopsSeen[key]) return; oopsSeen[key] = 1; try { console.error('[switch] ' + where + ' at ' + t.toFixed(1) + 's', e); } catch (e2) {} }
  R.frame = function (api0, dt) {
    api = api0; t += dt; if (t > LEN + 8) return;
    if (!Z0) { try { api.setDprCap(Q.low ? 1 : 1.25); } catch (e) {} Z0 = api.zoom(); }
    quality(dt);
    var cv = api.canvas(), c = api.ctx(); W = cv.width; H = cv.height;
    placeCamera(dt);
    u = k;   // one world pixel, in screen pixels
    var cs = toScreen(EC.x, EC.y); CX = cs[0]; CY = cs[1];
    try { cues(); captions(); } catch (e) { oops('cues', e); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    // one bad frame must never break the rest of the show: the canvas state is restored and the error is reported once
    c.save();
    try {
      if (t < A.PULL) worldScene(c, dt);
      else if (t < A.VOID) pullScene(c, dt);
      else if (t < A.SING) voidScene(c, dt);
      else if (t < A.EDITOR) singScene(c, dt);
      else editorScene(c, dt);
    } catch (e) { oops('scene', e); }
    c.restore(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    try { domUpdate(); } catch (e) { oops('page', e); }
    if (t > A.GO && !flags.left) { flags.left = 1; document.documentElement.style.background = '#fff'; location.href = '/casino2/?reveal=1' + (R.preview ? '&preview=1' : ''); }
  };

  // ---------------------------------------------------------------- the old casino, from the alarms to the blast
  var lightCv = null;
  function worldScene(c, dt) {
    if (win(A.BSOD + .4, A.RESTART)) return;
    c.fillStyle = '#0c0a22'; c.fillRect(0, 0, W, H);
    if (win(A.ADMIN + 3, A.BSOD)) staticCached(c); else api.drawStatic(c, true);
    c.setTransform(1, 0, 0, 1, 0, 0);
    var R0 = 46 * u, rise = ease(phase(A.CORE + 10, A.CORE + 22)), coreY = CY - 60 * u * rise + (1 - rise) * 40 * u, heat = phase(A.GLITCH, A.BOOM - .5) * (t > A.RESTART ? 1 : .6), charged = t > A.CHARGED;
    decals.forEach(function (d) { var s = toScreen(d.x, d.y); sprite(c, d.tex, d.col, s[0], s[1], d.r * u, d.a, d.rot, 'source-over', 1, .55); });
    if (t > A.CORE + 8 && t < A.BOOM) { var pr = 70 * u * ease(phase(A.CORE + 8, A.CORE + 11)); c.save(); c.fillStyle = 'rgba(8,4,20,.9)'; c.beginPath(); c.ellipse(CX, CY + 6 * u, pr * 1.05, pr * .4, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(79,216,255,.55)'; c.beginPath(); c.ellipse(CX, CY + 6 * u, pr * .8, pr * .3, 0, 0, TAU); c.fill(); c.restore(); sprite(c, 'light_01', CYAN, CX, CY, pr * 2.4, .6); }
    if (win(A.DELETE, A.BSOD)) dissolve(c, phase(A.DELETE, A.GLITCH) * .57);
    else if (t >= A.BSOD && t < A.PULL) dissolve(c, .57);
    orbsUpdate();
    if (t < A.BOOM) { drawOrbs(c); api.drawPeople(); c.setTransform(1, 0, 0, 1, 0, 0); }
    if (t > A.CORE + 10 && t < A.BOOM) {
      if (rise < 1) { c.save(); c.beginPath(); c.rect(0, 0, W, CY + 6 * u); c.ellipse(CX, CY + 6 * u, 74 * u, 28 * u, 0, 0, Math.PI); c.clip(); }
      core(c, CX, coreY, R0 * (1 + (charged ? .2 : .12 * orbFrac()) + heat * .2), { spin: .6 + heat * 4 + orbFrac() * 1.5, heat: heat, crack: t > A.GLITCH ? phase(A.GLITCH, A.BOOM - 1) : 0, wobble: heat * .3 });
      if (rise < 1) c.restore();
      if (rise > 0 && rise < 1 && Math.random() < .6) burst(CX + rnd(-50, 50) * u, CY, 1, { tex: 'dirt_02', col: '#4a3a6e', size: 10, speed: 360, g: 900, life: 1.2, drag: .2, blend: 'source-over', dir: -Math.PI / 2, spread: .8 });
      if (Math.random() < (heat > .3 ? .35 : .05)) { var a = Math.random() * TAU, d = rnd(90, 260) * u; bolt(CX, coreY, CX + Math.cos(a) * d, coreY + Math.sin(a) * d * .55 + 40 * u, heat > .3 ? RED : CYAN, .14, heat > .3 ? 1.3 : .8); }
      if (charged && t < A.LAND + 2) beam(c, CX, coreY, ease(phase(A.CHARGED, A.CHARGED + .6)) * (t > A.LAND ? 1 - phase(A.LAND, A.LAND + 2) : 1));
      flags.coreY = coreY;
    }
    if ((t > A.ARCH && t < A.BSOD) || win(A.RESTART + .9, A.BOOM + .8)) { var ap = toScreen(EC.x + 230, EC.y + 40); architect(c, ap[0], ap[1], 3.2 * u); }
    if (t >= A.BOOM) crowdLaunched(c);
    if (win(A.CURSOR, A.BSOD)) selection(c);
    drawBolts(c, dt); stepParts(c, dt); drawPops(c);
    if (t > A.BOOM) shock(c);
    lighting(c, coreY, heat);
    bloom(c, t < A.CORE ? .25 : .5);
    if (t < A.BOOM) offscreenArrows(c);
    if (win(A.GLITCH, A.BSOD)) glitch(c, phase(A.GLITCH, A.BSOD));
    if (win(A.RESTART + .9, A.BOOM) && Math.random() < .25) glitch(c, .25);
    if (t > A.BOOM && t < A.BOOM + 1.2) { c.fillStyle = 'rgba(255,255,255,' + (1 - (t - A.BOOM) / 1.2) + ')'; c.fillRect(0, 0, W, H); }
    if (t > A.FREEZE && t < A.PULL + 1) { var fz = ease(phase(A.FREEZE, A.FREEZE + .5)) * (1 - ease(phase(A.PULL - 1.5, A.PULL))); c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,' + fz + ')'; c.fillRect(0, 0, W, H); c.restore(); c.fillStyle = 'rgba(20,10,60,' + .22 * fz + ')'; c.fillRect(0, 0, W, H); }
  }
  function orbFrac() { return t >= A.CHARGED ? 1 : t < A.ORBS ? 0 : Math.max(cl(orbN / orbNeed(), 0, 1) * .85, .9 * ease(phase(A.ORBS, A.CHARGED))); }
  var SCACHE = null;
  function staticCached(c) {
    if (!SCACHE || SCACHE.w !== W || SCACHE.h !== H) { var m = 1.15, cv2 = document.createElement('canvas'); cv2.width = Math.round(W * m); cv2.height = Math.round(H * m); var cx2 = cv2.getContext('2d'), cm = api.cam(), ox = cm.x, oy = cm.y, pad = (m - 1) / 2; cm.x -= W * pad / k; cm.y -= H * pad / k; api.drawStatic(cx2, true); cm.x = ox; cm.y = oy; SCACHE = { cv: cv2, w: W, h: H, x: ox - W * pad / k, y: oy - H * pad / k, k: k }; }
    var s = k / SCACHE.k; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(SCACHE.cv, (SCACHE.x - cam.x) * k, (SCACHE.y - cam.y) * k, SCACHE.cv.width * s, SCACHE.cv.height * s);
  }
  var HOLE = null;
  function holeTex() { if (HOLE) return HOLE; HOLE = document.createElement('canvas'); HOLE.width = HOLE.height = 128; var g = HOLE.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return HOLE; }
  // lighting: the room goes dark; the core, the orbs, the Architect and you light it up
  function lighting(c, coreY, heat) {
    var dark = t < .9 ? 0 : t < 3 ? (Math.sin(t * 23) > .2 ? .3 : .08) : t < 6 ? (Math.sin(t * 31) > -.2 ? .7 : .2) : t < A.CORE + 10 ? .74 : t < A.ADMIN ? .6 : t < A.BSOD ? .28 : t < A.BOOM ? .7 : .5 * (1 - phase(A.BOOM, A.BOOM + 1));
    if (dark <= 0) return;
    var D = Q.low ? 4 : 2, lw = Math.ceil(W / D), lh = Math.ceil(H / D);
    if (!lightCv) lightCv = document.createElement('canvas'); if (lightCv.width !== lw || lightCv.height !== lh) { lightCv.width = lw; lightCv.height = lh; }
    var l = lightCv.getContext('2d'); l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.clearRect(0, 0, lw, lh); l.fillStyle = 'rgba(4,2,16,' + dark + ')'; l.fillRect(0, 0, lw, lh);
    l.globalCompositeOperation = 'destination-out'; var HT = holeTex();
    function hole(x, y, r, a) { if (r <= 0) return; l.globalAlpha = a; l.drawImage(HT, (x - r) / D, (y - r) / D, r * 2 / D, r * 2 / D); }
    if (t > A.CORE + 8 && t < A.BOOM) hole(CX, coreY, (380 + 260 * orbFrac() + 300 * heat) * u, .95);
    if (t > 2 && t < A.CORE) hole(W * (.5 + .4 * Math.cos(t * 2.2)), H * .15, W * .35, .35 * (.5 + .5 * Math.sin(t * 4)));
    if (orbs && win(A.ORBS, A.CHARGED + 1)) orbs.forEach(function (o) { var age = t - o.t; if (age < .8 || o.taken || age > ORB.LIFE) return; var s = toScreen(o.x, o.y); if (s[0] > -150 && s[0] < W + 150 && s[1] > -150 && s[1] < H + 150) hole(s[0], s[1] - 26 * u, 130 * u, .8); });
    var me = api.me(), ms = toScreen(me.x, me.y - 20); hole(ms[0], ms[1], 170 * u, .55);
    if ((t > A.ARCH && t < A.BSOD) || win(A.RESTART + .9, A.BOOM)) { var ap = toScreen(EC.x + 230, EC.y + 40); hole(ap[0], ap[1] - 90 * u, 360 * u, .9); }
    l.globalAlpha = 1; c.drawImage(lightCv, 0, 0, W, H);
    if (t > A.CORE + 8 && t < A.BOOM) sprite(c, 'light_01', heat > .4 ? RED : CYAN, CX, coreY, 520 * u, .18 + .15 * heat);
    if (t < A.CORE) sprite(c, 'light_01', RED, W * (.5 + .45 * Math.cos(t * 2.2)), H * .08, W * .5, .25 * (.5 + .5 * Math.sin(t * 5)));
    if (win(A.RESTART, A.BOOM)) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,40,70,' + (.06 + .1 * Math.max(0, Math.sin(t * 8))) + ')'; c.fillRect(0, 0, W, H); c.restore(); }
  }
  // the casino deleting itself: floor tiles vanish into the grid, from the edges in
  function dissolve(c, p) {
    var T = 48 * u, x0 = Math.floor(cam.x / 48), y0 = Math.floor(cam.y / 48), cols = Math.ceil(W / T) + 2, rows = Math.ceil(H / T) + 2;
    c.save(); c.beginPath();
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) { var wx = x0 + x, wy = y0 + y, sx = (wx * 48 - cam.x) * k, sy = (wy * 48 - cam.y) * k, d = Math.hypot((sx + T / 2) / W - .5, (sy + T / 2) / H - .5) * 1.4, th = 1 - d * .8 + seeded(wx * 13 + wy * 7) * .35; if (p * 1.6 < 1 - th + .4) continue; c.rect(sx, sy, T + .5, T + .5); }
    c.fillStyle = '#05030f'; c.fill(); if (!Q.low) { c.strokeStyle = 'rgba(79,216,255,.35)'; c.lineWidth = 1; c.stroke(); }
    c.restore();
  }
  // hover and selection boxes around the casino's real objects
  function selection(c) {
    var objs = api.objs(), box = flags.selBox, d = api.dpr(), cp = curAt(), cx = cp.x * W, cy = cp.y * H; c.save(); c.lineWidth = 2.5 * d;
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i]; if (o.y > 2112 || o.layer === 'decal' || o.type === 'rug' || o.type === 'npc') continue; var s = toScreen(o.x, o.y); if (s[0] < -40 || s[0] > W + 40 || s[1] < -40 || s[1] > H + 40) continue;
      var w = Math.min(160, o.w || 70) * u, h = Math.min(170, o.h || 80) * u, x0 = s[0] - w / 2, y0 = s[1] - h;
      var selected = box && s[0] > box[0] && s[0] < box[2] && s[1] > box[1] && s[1] < box[3] && t > box[4] + seeded(i) * 1.2, hover = !box && Math.abs(cx - s[0]) < w * .7 && Math.abs(cy - s[1] + h / 2) < h * .7;
      if (!selected && !hover) continue;
      c.strokeStyle = hover ? '#ffffff' : '#7ff3ff'; c.fillStyle = 'rgba(79,216,255,' + (hover ? .2 : .1) + ')'; c.fillRect(x0, y0, w, h); c.strokeRect(x0, y0, w, h);
      var q = 8 * d; c.fillStyle = '#7ff3ff'; [[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h]].forEach(function (p) { c.fillRect(p[0] - q / 2, p[1] - q / 2, q, q); });
    }
    c.restore();
  }
  function glitch(c, p) {
    var d = api.dpr(), n = (Q.low ? 1 : 3) + Math.floor(p * (Q.low ? 3 : 10)); for (var i = 0; i < n; i++) { var y = Math.random() * H, h = rnd(8, 60) * d * (.5 + p), dx = rnd(-1, 1) * 80 * d * p; try { c.drawImage(api.canvas(), 0, y, W, h, dx, y, W, h); } catch (e) {} }
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .25 * p; c.fillStyle = Math.random() < .5 ? '#ff004c' : '#00e5ff'; c.fillRect(0, Math.random() * H, W, rnd(2, 10) * d); c.restore();
    if (Math.random() < p * .3) { c.fillStyle = 'rgba(255,255,255,' + .15 * p + ')'; c.fillRect(0, 0, W, H); }
  }
  function crowdLaunched(c) {
    var list = everyone(); list.sort(function (a, b) { return a.y - b.y; });
    list.forEach(function (p, i) {
      var s = toScreen(p.x, p.y), x = s[0], y = s[1]; if (x < -300 || x > W + 300 || y < -300 || y > H + 300) return;
      var lt = Math.min(t, A.FREEZE + .2) - A.BOOM, dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy) || 1, push = 1 - Math.exp(-lt * 3);
      var lx = x + dx / d * 160 * u * push, ly = y + dy / d * 70 * u * push - 190 * u * Math.sin(Math.min(1, lt / 2.2) * Math.PI * .5), big = 1 + .9 * push, rot = (seeded(i) - .5) * 4 * lt;
      if (t > A.PULL - 2.5) { var pull = easeIn(phase(A.PULL - 2.5, A.PULL)); lx += (CX - lx) * pull * .25; ly += (CY - ly) * pull * .25; }
      drawPerson(c, p, lx, ly, k * big, { rot: rot, sx: x, sy: y + 2 * k, shadowA: .25 / big, shadowK: 1 / big });
    });
  }
  function drawPerson(c, p, x, y, s, o) {
    o = o || {}; var A2 = SC.art; if (!A2) return;
    if (o.shadow !== false) { c.fillStyle = 'rgba(8,4,24,' + (o.shadowA == null ? .3 : o.shadowA) + ')'; c.beginPath(); c.ellipse(o.sx == null ? x : o.sx, o.sy == null ? y + 2 * s : o.sy, 15 * s * (o.shadowK || 1), 5 * s * (o.shadowK || 1), 0, 0, TAU); c.fill(); }
    c.save(); if (o.rot) { c.translate(x, y - 20 * s); c.rotate(o.rot); c.translate(-x, -(y - 20 * s)); }
    A2.drawGim(c, x, y, p.look || {}, { t: t + (p.blinkSeed || 0), dir: o.dir || 0, scale: s, dance: !!o.dance, moving: !!o.moving, walk: t * 10, alpha: o.alpha });
    c.restore();
    if (o.name !== false && p.nick) { c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.font = '600 ' + Math.round(11 * s) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.5 * s; c.strokeStyle = 'rgba(15,8,35,.9)'; c.strokeText(p.nick, x, y - 52 * s); c.fillStyle = '#fff'; c.fillText(p.nick, x, y - 52 * s); c.restore(); }
  }
  function shock(c) {
    var lt = t - A.BOOM, fwd = Math.min(lt, A.FREEZE - A.BOOM), back = t > A.FREEZE + 2.5 ? easeIn(phase(A.FREEZE + 2.5, A.PULL)) : 0;
    var rad = (fwd / 2.5) * Math.hypot(W, H) * .8 * (1 - back);
    sprite(c, 'circle_05', ICE, CX, CY, rad, .9 * (1 - back * .5), 0, 'lighter', 1, .62); sprite(c, 'twirl_01', CYAN, CX, CY, rad * .8, .5, lt, 'lighter', 1, .62);
    var fb = (110 + 90 * Math.min(1, fwd)) * u * (1 - back);
    sprite(c, 'fire_01', EMBER, CX, CY, fb * 2.2, .8, lt * .3); sprite(c, 'light_01', GOLD, CX, CY, fb * 3, .7); sprite(c, 'flare_01', WHITE, CX, CY, fb, 1);
    if (back > 0) vortex(c, CX, CY, 130 * u * ease(back), ease(back));
  }
  var bloomCv = null;
  function bloom(c, amt) {
    if (amt <= 0 || Q.low) return; var bw = Math.max(32, Math.round(W / 8)), bh = Math.max(18, Math.round(H / 8));
    if (!bloomCv) bloomCv = document.createElement('canvas'); if (bloomCv.width !== bw || bloomCv.height !== bh) { bloomCv.width = bw; bloomCv.height = bh; }
    var bc = bloomCv.getContext('2d'); bc.globalCompositeOperation = 'copy'; bc.drawImage(api.canvas(), 0, 0, bw, bh); bc.globalCompositeOperation = 'multiply'; bc.drawImage(bloomCv, 0, 0); bc.drawImage(bloomCv, 0, 0); bc.globalCompositeOperation = 'source-over';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalAlpha = amt; c.imageSmoothingEnabled = true; c.drawImage(bloomCv, 0, 0, W, H); c.globalAlpha = amt * .5; c.drawImage(bloomCv, -W * .02, -H * .02, W * 1.04, H * 1.04); c.restore();
  }

  // ---------------------------------------------------------------- the vortex eats everything
  function cut() {
    snap = document.createElement('canvas'); snap.width = W; snap.height = H; var sc = snap.getContext('2d'); sc.fillStyle = '#0c0a22'; sc.fillRect(0, 0, W, H); api.drawStatic(sc, true); sc.setTransform(1, 0, 0, 1, 0, 0); dissolve(sc, .57); sc.fillStyle = 'rgba(20,10,50,.3)'; sc.fillRect(0, 0, W, H);
    var size = Math.round(64 * api.dpr()), cols = Math.ceil(W / size), rows = Math.ceil(H / size), maxD = Math.hypot(W, H) / 2; pieces = [];
    for (var r = 0; r < rows; r++) for (var c2 = 0; c2 < cols; c2++) { var px = c2 * size + size / 2, py = r * size + size / 2, d = Math.hypot(px - CX, py - CY) / maxD; pieces.push({ x: c2 * size, y: r * size, w: Math.min(size, W - c2 * size), h: Math.min(size, H - r * size), start: A.PULL + 1 + d * 20 + seeded(r * 31 + c2) * 4, a0: Math.atan2(py - CY, px - CX), r0: Math.hypot(px - CX, py - CY), spin: (seeded(c2 * 7 + r) < .5 ? -1 : 1) * (2 + seeded(c2 + r * 13) * 4), trail: [] }); }
  }
  function vortex(c, x, y, R0, a) {
    if (R0 < 1) return; sprite(c, 'light_01', VIO, x, y, R0 * 4, .8 * a); sprite(c, 'twirl_01', VIO, x, y, R0 * 2.6, .9 * a, -t * 2.4); sprite(c, 'twirl_02', CYAN, x, y, R0 * 2, .8 * a, -t * 3.1); sprite(c, 'twirl_03', PINK, x, y, R0 * 1.5, .7 * a, -t * 4);
    c.save(); c.globalAlpha = a; c.fillStyle = '#020006'; c.beginPath(); c.arc(x, y, R0 * .38, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3 * u; c.stroke(); c.restore(); sprite(c, 'circle_02', WHITE, x, y, R0 * .5, .8 * a);
  }
  function pullScene(c, dt) {
    if (!snap) cut();
    var g = c.createRadialGradient(CX, CY, 0, CX, CY, Math.hypot(W, H) / 1.6); g.addColorStop(0, '#2a0c52'); g.addColorStop(.55, '#100524'); g.addColorStop(1, '#020006'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var R0 = 130 * u * (1 + .35 * ease(phase(A.PULL, A.PULL + 20))) * (t > A.VOID - 4 ? 1 - easeIn(phase(A.VOID - 4, A.VOID - .5)) : 1);
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i], lt = t - p.start;
      if (lt < 0) { c.drawImage(snap, p.x, p.y, p.w, p.h, p.x, p.y, p.w, p.h); continue; }
      if (lt < .4) { var j = 5 * u * lt; c.drawImage(snap, p.x, p.y, p.w, p.h, p.x + rnd(-1, 1) * j, p.y + rnd(-1, 1) * j, p.w, p.h); c.strokeStyle = 'rgba(200,170,255,' + lt / .4 + ')'; c.lineWidth = 2.5 * u; c.strokeRect(p.x, p.y, p.w, p.h); continue; }
      var q = Math.min(1, (lt - .4) / 2.4); if (q >= 1) continue;
      if (!p.fx) { p.fx = 1; burst(p.x + p.w / 2, p.y + p.h / 2, 3, { tex: 'spark_05', col: pick([VIO, CYAN, PINK]), size: 14, speed: 200, life: .8 }); }
      var e = q * q, rad = p.r0 * (1 - e), an = p.a0 + e * 6, px = CX + Math.cos(an) * rad, py = CY + Math.sin(an) * rad * .9, sc = (1 - e * .93) * (1 + .15 * Math.sin(q * Math.PI));
      p.trail.push([px, py]); if (p.trail.length > 10) p.trail.shift();
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(170,110,255,' + .5 * (1 - q) + ')'; c.lineWidth = 12 * u * sc; c.lineCap = 'round'; c.beginPath(); p.trail.forEach(function (tp, ti) { c[ti ? 'lineTo' : 'moveTo'](tp[0], tp[1]); }); c.stroke(); c.restore();
      c.save(); c.translate(px, py); c.rotate(p.spin * e * 3); c.scale(sc, sc); c.drawImage(snap, p.x, p.y, p.w, p.h, -p.w / 2, -p.h / 2, p.w, p.h); c.fillStyle = 'rgba(170,110,255,' + .45 * e + ')'; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
    }
    vortex(c, CX, CY, R0, 1);
    if (Math.random() < .3) { var a = Math.random() * TAU, len = R0 * rnd(2, 4); bolt(CX, CY, CX + Math.cos(a) * len, CY + Math.sin(a) * len * .8, VIO, .18); }
    var list = everyone(), me = api.me();
    list.forEach(function (p, i) {
      var seed = seeded(i + 1), st = A.PULL + 16 + seed * 10 + (p === me ? 3 : 0), q = phase(st, st + 3.5); if (q >= 1) return;
      var s = toScreen(p.x, p.y), d0 = Math.max(160 * u, Math.hypot(s[0] - CX, s[1] - CY)), a0 = Math.atan2(s[1] - CY, s[0] - CX) + (t - A.PULL) * (.35 + seed * .2);
      var r = d0 * (1 - easeIn(q)), x = CX + Math.cos(a0 + easeIn(q) * 4) * r, y = CY + Math.sin(a0 + easeIn(q) * 4) * r * .8, sc = k * 1.7 * (1 - easeIn(q) * .9);
      c.save(); if (q > 0) { c.translate(x, y); c.rotate(Math.atan2(CY - y, CX - x) + Math.PI / 2); c.scale(1 - q * .5, 1 + q * 1.8); c.translate(-x, -y); }
      drawPerson(c, p, x, y + 20 * sc, sc, { rot: (t - A.PULL) * (seed - .5) * 2, shadow: false, name: q < .3 }); c.restore();
      if (q > .02 && q < .98 && Math.random() < .3) emit({ x: x, y: y, vx: (CX - x) * 1.5, vy: (CY - y) * 1.5, g: 0, drag: 0, life: .5, l0: .5, r: 12 * u, grow: 0, tex: 'spark_05', col: pick([CYAN, VIO]), rot: 0, vr: 0 });
    });
    drawBolts(c, dt); stepParts(c, dt); bloom(c, .6);
    if (t > A.VOID - 1.2) { c.fillStyle = 'rgba(0,0,0,' + ease(phase(A.VOID - 1.2, A.VOID)) + ')'; c.fillRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- the void
  function initVoid() { stars = []; for (var i = 0; i < 520; i++) stars.push({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(.05, 1), c: pick(['255,255,255', '79,216,255', '164,107,255', '255,79,216']) }); relics = []; for (var j = 0; j < 26; j++) relics.push(newRelic(rnd(.1, 1))); }
  function newRelic(z) { return { a: Math.random() * TAU, r: rnd(.35, 1.1), z: z, kind: pick(['card', 'chip', 'dice', 'scroll', 'reel', 'coin']), rot: rnd(0, 6), vr: rnd(-3, 3), col: pick(['#e63946', '#4fd8ff', '#ffd166', '#2bd576', '#c77dff']) }; }
  function drawRelic(c, r, x, y, s) {
    c.save(); c.translate(x, y); c.rotate(r.rot); c.scale(s, s); c.lineWidth = 3; c.strokeStyle = '#120c24'; c.lineJoin = 'round';
    if (r.kind === 'card') { c.fillStyle = '#fff'; rrect(c, -18, -25, 36, 50, 5); c.fill(); c.stroke(); c.fillStyle = r.col === '#e63946' ? '#e63946' : '#1b1636'; c.font = '700 24px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(r.col === '#e63946' ? '♥' : '♠', 0, 2); }
    else if (r.kind === 'chip') { c.fillStyle = r.col; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#fff'; c.setLineDash([6, 6]); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); }
    else if (r.kind === 'dice') { c.fillStyle = '#fff'; rrect(c, -18, -18, 36, 36, 7); c.fill(); c.stroke(); c.fillStyle = '#1b1636'; [[-9, -9], [9, 9], [0, 0], [9, -9], [-9, 9]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 3.5, 0, TAU); c.fill(); }); }
    else if (r.kind === 'scroll') { c.fillStyle = '#fbe9bd'; rrect(c, -24, -14, 48, 28, 4); c.fill(); c.stroke(); c.fillStyle = '#d9b062'; [-26, 26].forEach(function (q) { c.beginPath(); c.ellipse(q, 0, 6, 16, 0, 0, TAU); c.fill(); c.stroke(); }); }
    else if (r.kind === 'reel') { c.fillStyle = '#2b2150'; rrect(c, -30, -20, 60, 40, 8); c.fill(); c.stroke(); for (var i = 0; i < 3; i++) { c.fillStyle = '#fff'; rrect(c, -26 + i * 18, -15, 16, 30, 3); c.fill(); c.fillStyle = '#e63946'; c.font = '700 16px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('7', -18 + i * 18, 1); } }
    else { var g = c.createRadialGradient(-6, -8, 2, 0, 0, 22); g.addColorStop(0, '#fff6c4'); g.addColorStop(.5, '#ffc93c'); g.addColorStop(1, '#b8822a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.stroke(); }
    c.restore();
  }
  function voidScene(c, dt) {
    if (!stars) initVoid(); u = Math.min(W / 1280, H / 720) * 1.05; CX = W / 2;
    var lt = t - A.VOID, beat = (t * 2) % 1, bar = Math.floor(t / 2), hue = [[164, 107, 255], [79, 216, 255], [255, 79, 216], [255, 209, 102]][Math.floor(lt / 8) % 4], speed = .35 + .55 * ease(phase(A.VOID, A.VOID + 4)) + .25 * Math.pow(1 - beat, 4);
    var bg = c.createRadialGradient(CX, H / 2, 0, CX, H / 2, Math.hypot(W, H) / 1.4); bg.addColorStop(0, 'rgb(' + hue.map(function (v) { return Math.round(v * .25); }).join(',') + ')'); bg.addColorStop(.5, '#08031a'); bg.addColorStop(1, '#000'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var vx = CX + Math.sin(t * .4) * 40 * u, vy = H / 2 + Math.cos(t * .33) * 30 * u, F = Math.max(W, H) * .5, hc = 'rgb(' + hue.join(',') + ')';
    sprite(c, 'light_01', hc, vx, vy, F * .5, .5); sprite(c, 'twirl_02', hc, vx, vy, F * .35, .4, t * .5);
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    stars.forEach(function (s) { var z0 = s.z; s.z -= dt * speed; if (s.z <= .02) { s.z = 1; s.x = rnd(-1, 1); s.y = rnd(-1, 1); return; } var x0 = vx + s.x / z0 * F * .4, y0 = vy + s.y / z0 * F * .4, x1 = vx + s.x / s.z * F * .4, y1 = vy + s.y / s.z * F * .4, br = cl(1.2 - s.z, 0, 1); c.strokeStyle = 'rgba(' + s.c + ',' + br + ')'; c.lineWidth = (1 + 2.5 * (1 - s.z)) * u; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + (x1 - x0) * 3, y1 + (y1 - y0) * 3); c.stroke(); });
    if (Math.floor(t * 2) !== flags.lastBeat) { flags.lastBeat = Math.floor(t * 2); rings.push({ z: 1, col: hue, sides: bar % 2 ? 6 : 0 }); }
    for (var i = rings.length - 1; i >= 0; i--) { var r = rings[i]; r.z -= dt * speed * 1.1; if (r.z <= .05) { rings.splice(i, 1); continue; } var rad = F * .35 / r.z, a = cl((1 - r.z) * 1.6, 0, 1) * cl(r.z * 6, 0, 1); c.strokeStyle = 'rgba(' + r.col.join(',') + ',' + a * .8 + ')'; c.lineWidth = 6 * u / r.z * .25; c.beginPath(); if (r.sides) { for (var q = 0; q <= 6; q++) { var an = q / 6 * TAU + t * .3; c[q ? 'lineTo' : 'moveTo'](vx + Math.cos(an) * rad, vy + Math.sin(an) * rad); } } else c.arc(vx, vy, rad, 0, TAU); c.stroke(); }
    c.restore();
    relics.sort(function (a, b) { return b.z - a.z; });
    relics.forEach(function (r) { r.z -= dt * speed * .6; r.rot += r.vr * dt; if (r.z <= .06) { var n = newRelic(1); for (var key in n) r[key] = n[key]; return; } var x = vx + Math.cos(r.a) * r.r / r.z * F * .35, y = vy + Math.sin(r.a) * r.r / r.z * F * .35, s = u * .9 / r.z * .35; c.globalAlpha = cl((1 - r.z) * 2, 0, 1); drawRelic(c, r, x, y, s); c.globalAlpha = 1; });
    leader(c, vx, vy - 120 * u, 2.4 * u, hc);
    var list = everyone(), n = list.length, me = api.me();
    list.forEach(function (p, i) {
      var isMe = p === me, ring = isMe ? 0 : 1 + Math.floor((i - 1) / 10), idx = isMe ? 0 : (i - 1) % 10, cnt = Math.min(10, n - 1 - (ring - 1) * 10);
      var an = isMe ? Math.PI / 2 : idx / Math.max(1, cnt) * TAU + ring * .4 + t * .25, rad = isMe ? 0 : (150 + ring * 90) * u;
      var x = vx + Math.cos(an) * rad, y = vy + Math.sin(an) * rad * .7 + 60 * u + Math.sin(t * 2 + i) * 8 * u, sc = (isMe ? 1.9 : 1.4 - ring * .2) * u;
      sprite(c, 'trace_02', hc, x, y - 10 * sc, 60 * sc, .55, Math.atan2(vy - y, vx - x) + Math.PI / 2, 'lighter', .5, 1.8);
      drawPerson(c, p, x, y, sc, { shadow: false, rot: Math.sin(t * 1.3 + i) * .15, dance: Math.sin(t + i) > .4 });
    });
    stepParts(c, dt); bloom(c, .7);
    if (flags.ptrail && t > A.VOID + .5) { c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; var tr = flags.ptrail; for (var ti = 1; ti < tr.length; ti++) { var f = ti / tr.length; c.strokeStyle = 'rgba(127,243,255,' + (.6 * f) + ')'; c.lineWidth = 14 * u * f; c.beginPath(); c.moveTo(tr[ti - 1][0], tr[ti - 1][1]); c.lineTo(tr[ti][0], tr[ti][1]); c.stroke(); } c.restore(); }
    if (beat < .08 && lt > 4) { c.fillStyle = 'rgba(255,255,255,' + (.06 * (1 - beat / .08)) + ')'; c.fillRect(0, 0, W, H); }
    if (lt < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - lt) + ')'; c.fillRect(0, 0, W, H); }
    if (t > A.SING - 1.5) { c.fillStyle = 'rgba(0,0,0,' + ease(phase(A.SING - 1.5, A.SING)) + ')'; c.fillRect(0, 0, W, H); }
  }
  // the Architect leading everyone through the void, hands forward, light streaming behind
  function leader(c, x, y, s, hc) {
    var A2 = SC.art; if (!A2) return; var look = OWNER.look || { skin: 'gim', body: '#4fd8ff', hat: 'crown' }, b = Math.sin(t * 2) * 6 * s / 3, lt = t - A.VOID, e = easeOut(phase(A.VOID + .5, A.VOID + 3)), yy = lerp(y - 300 * u, y, e) + b;
    sprite(c, 'trace_02', hc, x, yy + 40 * s, 120 * s, .7, 0, 'lighter', .6, 2.2); sprite(c, 'light_01', CYAN, x, yy - 30 * s, 90 * s, .6);
    A2.drawGim(c, x, yy, look, { t: t, dir: 3, scale: s, moving: true, walk: t * 4, noSeason: true });
    glove(c, x - 24 * s, yy - 40 * s, s, -.6, 'point', false); glove(c, x + 24 * s, yy - 40 * s, s, .6, 'point', true);
    c.save(); c.font = '700 ' + Math.round(16 * u) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 5 * u; c.strokeStyle = 'rgba(6,16,40,.9)'; c.strokeText('THE ARCHITECT', x, yy - 66 * s); c.fillStyle = '#9ff6ff'; c.fillText('THE ARCHITECT', x, yy - 66 * s); c.restore();
  }
  function singScene(c, dt) {
    u = Math.min(W / 1280, H / 720) * 1.05; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); var lt = t - A.SING, y0 = H / 2, cx = W / 2, S = sparkAt(), grab = phase(247.8, 248.3);
    var beat = lt > 1 && lt < 10 ? Math.pow(Math.max(0, Math.sin(lt * Math.PI)), 12) : 0, rad = (3 + 6 * beat + 8 * phase(244, 248)) * u;
    var nums = flags.nums || (flags.nums = [String(everyone().length), 'SCROLLS', '2.0', '7', '777', 'CASINO', 'DELETE', 'EDIT', 'NEW', '1M', 'THE SWITCH', '∞']);
    c.save(); c.font = '600 ' + Math.round(17 * u) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    nums.forEach(function (n, i) { var a = i / nums.length * TAU + lt * .05, appear = cl((lt - 2 - i * .4) / 1.5, 0, 1); if (appear <= 0) return; c.globalAlpha = appear * .55 * (1 - phase(245, 247)); c.fillStyle = '#b9a8ff'; c.fillText(n, cx + Math.cos(a) * 230 * u, y0 + Math.sin(a) * 230 * u); });
    c.restore();
    if (t < 249.62) {
      if (S.drag > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(200,180,255,.8)'; c.lineCap = 'round'; c.lineWidth = 10 * u * S.drag; c.beginPath(); c.moveTo(lerp(cx, S.sx, .6), lerp(y0, S.sy, .6)); c.lineTo(S.sx, S.sy); c.stroke(); c.restore(); }
      sprite(c, 'flare_01', WHITE, S.sx, S.sy, rad * 6 * (1 + grab), .95); sprite(c, 'light_01', VIO, S.sx, S.sy, rad * 40, .15 + .2 * beat + .3 * grab); sprite(c, 'star_07', WHITE, S.sx, S.sy, rad * 10, .5 * (.4 + beat), t * .2);
    } else { var q = phase(249.6, 250); sprite(c, 'light_01', WHITE, S.sx, S.sy, Math.hypot(W, H) * (.3 + 1.4 * q), 1); c.fillStyle = 'rgba(255,255,255,' + easeIn(q) + ')'; c.fillRect(0, 0, W, H); }
    if (grab > 0 && grab < 1) sprite(c, 'flare_01', WHITE, S.sx, S.sy, 300 * u * grab, 1 - grab);
  }

  // ---------------------------------------------------------------- the rebuild: back in the world, built by the mouse
  // floor plan in plan units (0 to 1): the floor rises tile by tile, the mouse drags the walls up out of it,
  // paints the rooms, drops the real games in, flips the power on, raises the sign, and publishes
  var PLAN = {
    outer: [[.06, .1], [.94, .1], [.94, .92], [.06, .92], [.06, .1]],
    rooms: [[.06, .1, .3, .32, '#ff4fd8', 'SLOT HALL'], [.36, .1, .28, .56, '#ffd166', 'THE FOUNTAIN'], [.64, .1, .3, .32, '#4fd8ff', 'POKER ROOM'], [.06, .42, .3, .5, '#7b5cff', 'ARCADE'], [.64, .42, .3, .5, '#2bd576', 'VIP LOUNGE'], [.24, .66, .52, .26, '#ff8a3d', 'THE STAGE']],
    stamps: [['slot', .14, .33], ['slot', .27, .33], ['fountain', .5, .42], ['roulette', .79, .33], ['blackjack', .19, .78], ['wheel', .84, .8], ['plinko', .5, .88], ['pillar', .41, .6], ['pillar', .59, .6], ['brazier', .1, .58], ['plant', .9, .58]]
  };
  var BT = { WALL0: 253.6, WALLI: 255.9, WSTEP: .78, FLOOD: 261.6, DROP: 267.4, DSTEP: .82, POWER: 277, LIT: 277.3, LSTEP: .42, SIGN: 279.6, DLG: 281.2 };
  var Bw = null, Btr = 0;
  function bWalls() {
    if (Bw) return Bw; var w = [], o = PLAN.outer;
    for (var i = 0; i < 4; i++) w.push({ a: o[i], b: o[i + 1], t0: BT.WALL0, dur: 1.7, h: .085, outer: true });
    [[[.06, .42], [.36, .42]], [[.36, .1], [.36, .66]], [[.64, .1], [.64, .66]], [[.64, .42], [.94, .42]], [[.24, .92], [.24, .66]], [[.24, .66], [.76, .66]], [[.76, .66], [.76, .92]]].forEach(function (s, i) { w.push({ a: s[0], b: s[1], t0: BT.WALLI + i * BT.WSTEP, dur: .62, h: .065 }); });
    return (Bw = w);
  }
  var BCAM = [[250, .5, .52, .9], [253.2, .5, .52, .9], [254.2, .5, .53, 1.04], [261.3, .5, .53, 1.04], [261.9, .5, .5, 1], [267.2, .5, .5, 1], [268, .5, .5, 1.08], [276.2, .5, .5, 1.08], [277, .5, .4, .9], [281, .5, .4, .9], [285.4, .5, .42, .92], [288.2, .5, .42, .8]];
  function bView() { var a = BCAM[0], b = BCAM[BCAM.length - 1]; for (var i = 0; i < BCAM.length - 1; i++) if (t >= BCAM[i][0] && t < BCAM[i + 1][0]) { a = BCAM[i]; b = BCAM[i + 1]; break; } if (t >= b[0]) a = b; var p = a === b ? 1 : easeIO((t - a[0]) / (b[0] - a[0])); return { fx: lerp(a[1], b[1], p) + .012 * Math.sin(t * .35), fy: lerp(a[2], b[2], p), z: lerp(a[3], b[3], p) }; }
  function bProj(V) { var Fw = Math.min(W * .84, H * 1.32) * V.z, ox = W / 2, oy = H * .55, f = function (px, py, h) { return [ox + (px - V.fx) * Fw, oy + (py - V.fy) * Fw * .62 - (h || 0) * Fw]; }; f.Fw = Fw; return f; }
  function wallMid(pr, w, h) { return pr((w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2, h); }
  function roomC(pr, i) { var r = PLAN.rooms[i]; return pr(r[0] + r[2] / 2, r[1] + r[3] / 2); }
  function signTop(pr) { return pr(.5, .1, .085)[1] - pr.Fw * .12 * easeOut(phase(BT.SIGN, BT.SIGN + .9)); }
  function domPt(sel, key) { var e = sel && sel(); if (e) { var r = e.getBoundingClientRect(), dp = api.dpr(); if (r.width) flags[key] = [(r.left + r.width * .5) * dp, (r.top + r.height * .55) * dp]; } return flags[key] || [W / 2, H * .4]; }
  function knob() { return domPt(function () { return ui.pw && ui.pw.style.display !== 'none' && ui.pw.querySelector('.k'); }, 'kn'); }
  function pubBtn() { return domPt(function () { return ui.dlg.style.display === 'block' && ui.dlg.querySelector('button.go'); }, 'pb'); }
  // where the mouse is during the rebuild, in canvas pixels, and what it is doing
  function bPtr(pr, dp) {
    var r = { x: W / 2, y: H * .72, kind: 'arrow', press: false, spin: 0, carry: null, tip: '' }, W0 = bWalls(), slam = [W / 2, H * .72];
    function mv(a, b, q) { r.x = lerp(a[0], b[0], q); r.y = lerp(a[1], b[1], q); }
    function swg() { r.x += Math.sin(t * 2.3) * 5 * dp; r.y -= Math.abs(Math.sin(t * 8)) * 6 * dp; }
    if (t < 250.9) { swg(); r.tip = t > 250.2 ? '💥 <b>boom.</b>' : ''; return r; }
    if (t < BT.WALL0) { var wo = pr(.5, .92, 0); if (t < 252.6) { mv(slam, pr(.66, .8), easeIO(phase(250.9, 251.9))); swg(); } else { mv(pr(.66, .8), wo, easeIO(phase(252.6, 253.5))); r.kind = t > 253.3 ? 'hand' : 'arrow'; } return r; }
    if (t < BT.WALLI) {
      if (t < 255.3) { var tp = pr(.5, .92, .085 * easeOut(phase(BT.WALL0, BT.WALL0 + 1.7)) + .004); r.x = tp[0] + Math.sin(t * 50) * 1.5 * dp; r.y = tp[1]; r.kind = 'hand'; r.press = true; r.tip = '↑ <b>walls up.</b>'; }
      else { mv(pr(.5, .92, .089), wallMid(pr, W0[4], 0), easeIO(phase(255.3, 255.9))); r.spin = 360 * easeIO(phase(255.3, 255.85)); }
      return r;
    }
    if (t < BT.FLOOD) {
      var wi = Math.min(6, Math.floor((t - BT.WALLI) / BT.WSTEP)), w = W0[4 + wi], t0 = BT.WALLI + wi * BT.WSTEP;
      if (t < t0 + .45) { var tp2 = wallMid(pr, w, w.h * spring(phase(t0, t0 + w.dur)) + .004); r.x = tp2[0]; r.y = tp2[1]; r.kind = 'hand'; r.press = true; }
      else { mv(wallMid(pr, w, w.h + .004), wi < 6 ? wallMid(pr, W0[5 + wi], 0) : roomC(pr, 0), easeIO(phase(t0 + .45, t0 + .78))); r.kind = wi < 6 ? 'arrow' : 'fill'; if (wi === 3) r.spin = 360 * easeIO(phase(t0 + .45, t0 + .78)); }
      if (win(257.6, 259.4)) r.tip = '😎 <b>easy.</b>';
      return r;
    }
    if (t < BT.DROP) {
      var ri = cl(Math.floor(t - BT.FLOOD), 0, 5), tf = BT.FLOOD + ri, cc = roomC(pr, ri); r.kind = 'fill';
      if (t - tf < .55) { r.x = cc[0]; r.y = cc[1]; r.press = t - tf < .12; if (t - tf > .12) swg(); }
      else { var st0 = PLAN.stamps[0]; mv(cc, ri < 5 ? roomC(pr, ri + 1) : [pr(st0[1], st0[2])[0], -60 * dp], easeIO(phase(tf + .55, tf + (ri < 5 ? 1 : .8)))); if (ri === 5) r.kind = 'hand'; }
      if (ri === 2 && t - tf > .15) r.tip = '🎨 <b>pretty.</b>';
      return r;
    }
    if (t < 276.42) {
      var si = cl(Math.floor((t - BT.DROP) / BT.DSTEP), 0, 10), s0 = BT.DROP + si * BT.DSTEP, st = PLAN.stamps[si], dst = pr(st[1], st[2]), src = [dst[0], -60 * dp], rel = [dst[0], dst[1] - 180 * dp], lt = t - s0;
      if (lt < .55) { mv(src, rel, easeOut(lt / .55)); r.kind = 'hand'; r.press = true; r.carry = st[0]; }
      else { var ns = PLAN.stamps[si + 1]; mv(rel, ns ? [pr(ns[1], ns[2])[0], -60 * dp] : knob(), (ns ? easeIn : easeIO)(phase(s0 + .55, s0 + .82))); r.kind = ns ? 'arrow' : 'hand'; r.spin = si % 3 === 1 ? 360 * phase(s0 + .55, s0 + .82) : 0; }
      if (win(270.7, 272.4)) r.tip = '🎰 <b>more games.</b>';
      return r;
    }
    if (t < 277.8) { var kp = knob(); r.x = kp[0]; r.y = kp[1]; r.kind = 'hand'; r.press = win(BT.POWER, BT.POWER + .12); if (t > BT.POWER + .15) swg(); if (t > BT.POWER + .2) r.tip = '💡 <b>lights.</b>'; return r; }
    var sg = [W / 2 + pr.Fw * .2, signTop(pr)];
    if (t < BT.SIGN) { mv(knob(), [sg[0], pr(.5, .1, .085)[1]], easeIO(phase(277.8, 279.2))); if (t > 278.3) r.tip = '✨ <b>you\'re welcome.</b>'; return r; }
    if (t < BT.DLG + .4) { r.x = sg[0]; r.y = sg[1]; r.kind = 'hand'; r.press = t < BT.SIGN + .9; if (!r.press) swg(); return r; }
    var pb = pubBtn();
    if (t < 285.6) {
      if (t < 282.7) mv(sg, pb, easeIO(phase(BT.DLG + .4, 282.7)));
      else if (t < A.PUBLISH) { var wa = phase(282.7, 283.25) * TAU; r.x = pb[0] + Math.sin(wa) * 34 * dp; r.y = pb[1] - (1 - Math.cos(wa)) * 22 * dp; }
      else { r.x = pb[0]; r.y = pb[1]; if (t > A.PUBLISH + .15) swg(); }
      r.kind = t > 282.3 ? 'hand' : 'arrow'; r.press = win(A.PUBLISH, A.PUBLISH + .12); if (win(283.6, 285.4)) r.tip = '😏 <b>watch this.</b>';
      return r;
    }
    mv(pb, [W / 2, H * .3], easeIO(phase(285.6, 286.6))); r.spin = 720 * easeIO(phase(285.6, 286.6)); if (t > 286.6) { swg(); r.spin = Math.sin(t * 9) * 14; } if (t > 286.4) r.tip = '🏆 <b>GG.</b>';
    return r;
  }
  function bBox(c, pr, x0, y0, x1, y1, h, dp, seed) {
    var fa = pr(x0, y1, 0), fb = pr(x1, y1, h), ta = pr(x0, y0, h), tb = pr(x1, y1, h), g = c.createLinearGradient(0, fb[1], 0, fa[1]);
    g.addColorStop(0, '#6a52d6'); g.addColorStop(1, '#22185a'); c.fillStyle = g; c.fillRect(fa[0], fb[1], fb[0] - fa[0], fa[1] - fb[1]);
    c.fillStyle = 'rgba(255,209,102,.55)'; c.fillRect(fa[0], fa[1] - 4 * dp, fb[0] - fa[0], 4 * dp);
    c.fillStyle = '#8f7af0'; c.fillRect(ta[0], ta[1], tb[0] - ta[0], tb[1] - ta[1]);
    c.strokeStyle = '#140c30'; c.lineWidth = 2 * dp; c.strokeRect(fa[0], fb[1], fb[0] - fa[0], fa[1] - fb[1]); c.strokeRect(ta[0], ta[1], tb[0] - ta[0], tb[1] - ta[1]);
    var lit = .45 + .55 * phase(BT.LIT, BT.SIGN); c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(127,243,255,' + (lit * (.75 + .25 * Math.sin(t * 5 + seed))) + ')'; c.lineWidth = 3 * dp; c.beginPath(); c.moveTo(ta[0], tb[1]); c.lineTo(tb[0], tb[1]); c.stroke(); c.restore();
  }
  function bSign(c, pr, dp) {
    var q = easeOut(phase(BT.SIGN, BT.SIGN + .9)); if (q <= 0) return; var base = pr(.5, .1, .085)[1], pw = pr.Fw * .6, ph = pr.Fw * .12, x = W / 2 - pw / 2, y = base - ph * q - 4 * dp;
    c.save(); c.beginPath(); c.rect(0, 0, W, base); c.clip();
    c.fillStyle = '#140b33'; rrect(c, x, y, pw, ph, 18 * dp); c.fill(); c.lineWidth = 4 * dp; c.strokeStyle = '#ffd166'; c.stroke();
    for (var b = 0; b < 26; b++) { var bx = x + 14 * dp + (pw - 28 * dp) * b / 25, on = (Math.floor(t * 8) + b) % 2; c.fillStyle = on ? '#fff3b0' : '#7a5a20'; c.beginPath(); c.arc(bx, y + 9 * dp, 3.2 * dp, 0, TAU); c.arc(bx, y + ph - 9 * dp, 3.2 * dp, 0, TAU); c.fill(); }
    var txt = 'SCROLLS CASINO 2.0', fs = Math.round(ph * .46); c.font = '700 ' + fs + 'px Fredoka,system-ui'; c.textAlign = 'left'; c.textBaseline = 'middle';
    var tw = c.measureText(txt).width, tx = W / 2 - tw / 2, ty = y + ph * .53, n = Math.floor(txt.length * phase(BT.SIGN + .9, BT.SIGN + 1.8)), lw = c.measureText(txt.slice(0, n)).width;
    c.fillStyle = '#3a2a6a'; c.fillText(txt, tx, ty);
    if (n > 0) { c.save(); c.beginPath(); c.rect(tx - 4, y, lw + 4, ph); c.clip(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; [[16, .18], [8, .35]].forEach(function (s) { c.lineWidth = s[0] * dp; c.strokeStyle = 'rgba(255,79,216,' + s[1] + ')'; c.strokeText(txt, tx, ty); }); c.globalCompositeOperation = 'source-over'; c.fillStyle = Math.random() < .03 ? '#ffb3f0' : '#ffffff'; c.fillText(txt, tx, ty); c.restore(); }
    c.restore();
    if (q > 0 && q < 1) sprite(c, 'light_01', GOLD, W / 2, base, pw * .8, .3 * (1 - q));
  }
  function editorScene(c, dt) {
    u = Math.min(W / 1280, H / 720) * 1.05; var dp = api.dpr(), V = bView(), pr = bProj(V), Fw = pr.Fw, os = Fw / 1050;
    Btr = Math.max(0, Btr - dt * 1.6); var sh = Btr * Btr * 26 * dp;
    var bg = c.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, Math.hypot(W, H) * .7); bg.addColorStop(0, '#2a1858'); bg.addColorStop(.6, '#0d0726'); bg.addColorStop(1, '#030010'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.save(); if (sh > 0) c.translate((Math.sin(t * 71) + Math.sin(t * 43)) * .5 * sh, (Math.cos(t * 67) + Math.sin(t * 39)) * .5 * sh);
    // 1. the floor rises out of nothing, tile by tile, from where the spark hit
    var NX = 22, NY = 18;
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) {
      var x0 = .06 + .88 * i / NX, y0 = .1 + .82 * j / NY, x1 = x0 + .88 / NX, y1 = y0 + .82 / NY, d = Math.hypot((x0 + x1) / 2 - .5, ((y0 + y1) / 2 - .62) * .8), ta = 250.05 + d * 4.2, q = phase(ta, ta + .45); if (q <= 0) continue;
      var lift = (1 - easeOut(q)) * .05, a = pr(x0, y0, -lift), b = pr(x1, y1, -lift);
      c.fillStyle = (i + j) % 2 ? '#22184a' : '#2b2060'; c.fillRect(a[0], a[1], b[0] - a[0] + .6, b[1] - a[1] + .6);
      if (q < 1) { c.fillStyle = 'rgba(127,243,255,' + (1 - q) * .7 + ')'; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    }
    once('bslam', A.EDITOR, function () { Btr = 1; var p0 = pr(.5, .72); burst(p0[0], p0[1], 1, { tex: 'circle_02', col: CYAN, size: 60, speed: 0, life: .9, grow: 9 }); burst(p0[0], p0[1], 70, { tex: 'spark_04', col: pick([CYAN, WHITE]), size: 22, speed: 900, life: 1.1, stretch: 1 }); smoke(p0[0], p0[1], 16, '#8f7fb5', 70, 420, 2); });
    // 2. the rooms are painted where the bucket lands
    PLAN.rooms.forEach(function (r, i) {
      var tf = BT.FLOOD + i, q = easeOut(phase(tf, tf + .8)); if (q <= 0) return;
      var p0 = pr(r[0], r[1]), p1 = pr(r[0] + r[2], r[1] + r[3]), cen = roomC(pr, i), big = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), rw = p1[0] - p0[0], rh = p1[1] - p0[1], stp = Fw * .035;
      c.save(); c.beginPath(); c.rect(p0[0], p0[1], rw, rh); c.clip(); c.beginPath(); c.arc(cen[0], cen[1], big * .62 * q, 0, TAU); c.clip();
      var gr = c.createLinearGradient(p0[0], p0[1], p1[0], p1[1]); gr.addColorStop(0, r[4]); gr.addColorStop(1, '#1d1240'); c.globalAlpha = .9; c.fillStyle = gr; c.fillRect(p0[0], p0[1], rw, rh);
      c.globalAlpha = .16; c.strokeStyle = '#ffffff'; c.lineWidth = 2 * dp; c.beginPath(); for (var k2 = -Math.ceil(rh / stp); k2 < Math.ceil(rw / stp); k2++) { c.moveTo(p0[0] + k2 * stp, p0[1]); c.lineTo(p0[0] + k2 * stp + rh, p1[1]); c.moveTo(p0[0] + k2 * stp, p1[1]); c.lineTo(p0[0] + k2 * stp + rh, p0[1]); } c.stroke(); c.restore();
      if (q < 1) { c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,255,255,' + (1 - q) + ')'; c.lineWidth = 6 * dp; c.beginPath(); c.arc(cen[0], cen[1], big * .55 * q, 0, TAU); c.stroke(); c.restore(); }
      once('fl' + i, tf, function () { burst(cen[0], cen[1], 26, { tex: 'star_06', col: r[4], size: 18, speed: 420, life: .9 }); });
    });
    // 3. everything that stands on the floor, drawn back to front: walls, games, players
    var dr = [];
    bWalls().forEach(function (w, wi) {
      var q = phase(w.t0, w.t0 + w.dur); if (q <= 0) return; var h = w.h * (w.outer ? easeOut(q) : spring(q)), th = .008, horiz = Math.abs(w.a[1] - w.b[1]) < 1e-6;
      var x0 = Math.min(w.a[0], w.b[0]), x1 = Math.max(w.a[0], w.b[0]), y0 = Math.min(w.a[1], w.b[1]), y1 = Math.max(w.a[1], w.b[1]); if (horiz) { y0 -= th; y1 += th; } else { x0 -= th; x1 += th; }
      dr.push({ y: pr(0, y1)[1], f: function () { bBox(c, pr, x0, y0, x1, y1, h, dp, wi); } });
      once('wr' + wi, w.t0, function () { for (var s = 0; s < (w.outer ? 3 : 2); s++) { var f = (s + .5) / (w.outer ? 3 : 2), p = pr(lerp(w.a[0], w.b[0], f), lerp(w.a[1], w.b[1], f)); smoke(p[0], p[1], 4, '#8f7fb5', 44, 200, 1.5); burst(p[0], p[1], 8, { tex: 'dirt_02', col: '#5a4a7e', size: 9, speed: 380, g: 1100, life: 1, drag: .3, blend: 'source-over', dir: -Math.PI / 2, spread: 1.2 }); } Btr = Math.min(1, Btr + (w.outer ? .12 : .2)); });
      once('wt' + wi, w.t0 + w.dur * .8, function () { var p = wallMid(pr, w, w.h); burst(p[0], p[1], 14, { tex: 'spark_05', col: CYAN, size: 14, speed: 380, life: .7 }); Btr = Math.min(1, Btr + (w.outer ? .1 : .25)); });
    });
    PLAN.stamps.forEach(function (st, i) {
      var tr = BT.DROP + i * BT.DSTEP + .55; if (t < tr) return; var tpl = findObj(st[0]); if (!tpl) return; var q = phase(tr, tr + .17), p = pr(st[1], st[2]), hgt = (1 - easeIn(q)) * 160 * dp, sq = t > tr + .17 ? 1 - spring(phase(tr + .17, tr + .75)) : 0;
      dr.push({ y: p[1], f: function () { c.fillStyle = 'rgba(8,4,24,' + (.3 * q) + ')'; c.beginPath(); c.ellipse(p[0], p[1] + 3 * dp, 46 * os * (1.4 - q * .4), 13 * os * (1.4 - q * .4), 0, 0, TAU); c.fill(); c.save(); c.translate(p[0], p[1] - hgt); c.scale(os * (1 + .25 * sq), os * (1 - .2 * sq)); c.translate(-tpl.x, -tpl.y); api.drawObjAt(c, tpl); c.restore(); } });
      once('bd' + i, tr + .17, function () { Btr = Math.min(1, Btr + .42); smoke(p[0], p[1], 7, '#9a8cc8', 46, 240, 1.4); burst(p[0], p[1] - 20 * dp, 14, { tex: 'star_06', col: GOLD, size: 16, speed: 420, life: .8 }); burst(p[0], p[1], 1, { tex: 'circle_02', col: CYAN, size: 30, speed: 0, life: .5, grow: 5 }); });
    });
    var list = everyone(), me = api.me(), np = Math.min(list.length, 60), dance = t > BT.SIGN;
    for (var pi = 0; pi < np; pi++) (function (p, pi) {
      var isMe = p === me, ring = Math.floor(pi / 12), an = (pi % 12) / 12 * TAU + ring * .5, rr = .11 + ring * .04, px = isMe ? .5 : .5 + Math.cos(an) * rr * 1.2, py = isMe ? .6 : .42 + Math.sin(an) * rr * .9;
      var tl = 251 + seeded(pi + 3) * 1.8, q = phase(tl, tl + .4); if (q <= 0) return; var g = pr(px, py), fall = (1 - easeIn(q)) * H * .6;
      dr.push({ y: g[1], f: function () { drawPerson(c, p, g[0], g[1] - fall, os * 1.15, { shadow: q > .5, dance: dance && !isMe, rot: dance ? Math.sin(t * 6 + pi) * .12 : 0, name: isMe }); } });
      once('pl' + pi, tl + .4, function () { smoke(g[0], g[1], 2, '#9a8cc8', 26, 120, .9); });
    })(list[pi], pi);
    dr.sort(function (a, b) { return a.y - b.y; }).forEach(function (d) { d.f(); });
    // what the mouse is carrying
    var P2 = bPtr(pr, dp); if (P2.carry) { var ct = findObj(P2.carry); if (ct) { c.save(); c.translate(P2.x, P2.y + 20 * dp); c.scale(os * .9, os * .9); c.rotate(Math.sin(t * 9) * .06); c.translate(-ct.x, -ct.y); api.drawObjAt(c, ct); c.restore(); } }
    // room names, in neon, once each room is painted
    PLAN.rooms.forEach(function (r, i) { var q = phase(BT.FLOOD + i + .3, BT.FLOOD + i + .7); if (q <= 0) return; var lp = pr(r[0] + r[2] / 2, r[1] + .05, .03), s = .6 + .4 * spring(q); c.save(); c.translate(lp[0], lp[1]); c.scale(s, s); c.font = '700 ' + Math.round(Fw * .021) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 6 * dp; c.strokeStyle = 'rgba(10,4,30,.85)'; c.strokeText(r[5], 0, 0); c.fillStyle = '#fff'; c.fillText(r[5], 0, 0); c.restore(); });
    // 4. power off, then the lights slam on room by room
    var dk = t < 276.3 ? .22 : t < BT.POWER ? lerp(.22, .82, ease(phase(276.3, 276.9))) : .82 * (1 - phase(BT.SIGN + .3, BT.SIGN + 1));
    if (dk > 0) { c.fillStyle = 'rgba(4,2,16,' + dk + ')'; c.beginPath(); c.rect(-60, -60, W + 120, H + 120); if (t >= BT.POWER) PLAN.rooms.forEach(function (r, i) { if (t < BT.LIT + i * BT.LSTEP) return; var a = pr(r[0], r[1], .12), b = pr(r[0] + r[2], r[1] + r[3]); c.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }); c.fill('evenodd'); }
    PLAN.rooms.forEach(function (r, i) {
      var tl = BT.LIT + i * BT.LSTEP; if (t < tl) return; var cen = roomC(pr, i), fl = 1 - phase(tl, tl + .6);
      sprite(c, 'light_01', r[4], cen[0], cen[1] - Fw * .03, Fw * (.3 + .15 * fl), .2 + .05 * Math.sin(t * 3 + i) + .5 * fl);
      once('ls' + i, tl, function () { Btr = Math.min(1, Btr + .3); burst(cen[0], cen[1] - Fw * .05, 30, { tex: 'spark_05', col: pick([GOLD, WHITE, r[4]]), size: 16, speed: 520, life: 1 }); });
    });
    // 5. the sign rises behind the back wall
    bSign(c, pr, dp); once('sgn', BT.SIGN + .9, function () { Btr = 1; var sp = [W / 2, pr(.5, .1, .085)[1] - Fw * .06]; burst(sp[0], sp[1], 80, { tex: 'spark_04', col: pick([PINK, GOLD, CYAN]), size: 22, speed: 900, life: 1.3, stretch: 1 }); });
    stepParts(c, dt);
    // 6. published: fireworks and confetti
    if (t > 285.6) for (var fw = 0; fw < 8; fw++) once('fw' + fw, 285.6 + fw * .33, function () { var n = Math.round((t - 285.6) / .33), fx = W * (.15 + .7 * seeded(n * 7 + 1)), fy = H * (.08 + .3 * seeded(n * 3 + 2)), col = [PINK, GOLD, CYAN, VIO, '#2bd576'][n % 5]; burst(fx, fy, 46, { tex: 'spark_04', col: col, size: 15, speed: 560, g: 260, life: 1.5, drag: .9, stretch: 1 }); burst(fx, fy, 1, { tex: 'flare_01', col: WHITE, size: 70, speed: 0, life: .45, grow: 2 }); });
    once('conf', 285.6, function () { Btr = .8; for (var j2 = 0; j2 < 160; j2++) emit({ x: rnd(0, W), y: -20 * dp, vx: rnd(-1, 1) * 200 * dp, vy: rnd(100, 500) * dp, g: 300 * dp, drag: .4, life: rnd(1.6, 2.6), l0: 2.6, r: rnd(6, 11) * dp, grow: 0, tex: 'spark_05', col: pick([PINK, GOLD, CYAN, '#2bd576', VIO]), rot: 0, vr: 3 }); });
    if (!Q.low && t > BT.LIT) bloom(c, .4);
    c.restore();
    if (t < 250.8) { c.fillStyle = 'rgba(255,255,255,' + (1 - phase(250, 250.8)) + ')'; c.fillRect(0, 0, W, H); }
    if (t > A.LIGHT + .4) { var lp2 = phase(A.LIGHT + .4, A.GO - 2), ctr = pr(.5, .5); for (var r2 = 0; r2 < 18; r2++) sprite(c, 'light_03', [CYAN, GOLD, VIO][r2 % 3], ctr[0], ctr[1], Math.hypot(W, H) * .6 * lp2, .25 * lp2, r2 / 18 * TAU + t * .2); c.fillStyle = 'rgba(255,255,255,' + easeIn(lp2) + ')'; c.fillRect(0, 0, W, H); }
  }
  var objCache = {};
  function findObj(type) { if (objCache[type] !== undefined) return objCache[type]; var objs = api.objs(); for (var i = 0; i < objs.length; i++) if (objs[i].type === type && objs[i].y < 2112) return (objCache[type] = objs[i]); return (objCache[type] = null); }
  // the rebuild's page parts: the build toolbar, the mouse, the publish dialog
  var BCLK = [BT.WALL0, BT.WALLI, BT.WALLI + .78, BT.WALLI + 1.56, BT.WALLI + 2.34, BT.WALLI + 3.12, BT.WALLI + 3.9, BT.WALLI + 4.68, BT.FLOOD, BT.FLOOD + 1, BT.FLOOD + 2, BT.FLOOD + 3, BT.FLOOD + 4, BT.FLOOD + 5, BT.POWER, BT.SIGN, A.PUBLISH];
  function buildDom(dp) {
    if (!ui.bt) { ui.bt = el('div', 'sw-bt sw-glass', '<div class="h">BUILD MODE</div>' + [['walls', '🧱', 'Walls'], ['paint', '🪣', 'Paint'], ['games', '🎰', 'Games'], ['lights', '💡', 'Lights'], ['publish', '🚀', 'Publish']].map(function (x) { return '<div class="tl tl-' + x[0] + '">' + x[1] + '<span>' + x[2] + '</span></div>'; }).join('')); document.body.appendChild(ui.bt); ui.mine.push(ui.bt); }
    state('bt', win(250.6, A.LIGHT) ? 1 : 0, function (v) { ui.bt.style.display = v ? 'block' : 'none'; });
    var tool = t < BT.FLOOD - .2 ? 'walls' : t < BT.DROP - .2 ? 'paint' : t < 276.4 ? 'games' : t < BT.DLG ? 'lights' : 'publish'; state('btool', tool, function (v) { ['walls', 'paint', 'games', 'lights', 'publish'].forEach(function (n) { ui.bt.querySelector('.tl-' + n).classList.toggle('on', n === v); }); });
    state('pdlg', win(BT.DLG, 286.6) ? (t < A.PUBLISH ? 'ask' : t < 285.6 ? 'pub' : 'done') : '', function (v) {
      ui.dlg.style.display = v ? 'block' : 'none'; ui.dlg.classList.remove('sw-glitch'); var n = everyone().length;
      if (v === 'ask') ui.dlg.innerHTML = '<h3><span>🚀</span>Publish Scrolls Casino 2.0?</h3><p>It goes live for <b>' + n + ' players</b> right now.</p><div class="btns"><button class="c">Not yet</button><button class="d go">Publish</button></div>';
      if (v === 'pub') ui.dlg.innerHTML = '<h3><span>🚀</span>Publishing…</h3><div class="prog go"><i></i></div><div class="file">Sending the new casino to every player</div>';
      if (v === 'done') ui.dlg.innerHTML = '<h3><span>✅</span>Live for ' + n + ' players</h3>';
    });
    if (win(BT.DLG, A.PUBLISH)) { var gb = ui.dlg.querySelector('button.go'); if (gb) gb.classList.toggle('hi', t > 282.4); }
    if (win(A.PUBLISH, 285.6)) { var pi2 = ui.dlg.querySelector('.prog i'); if (pi2) pi2.style.width = Math.round(phase(A.PUBLISH + .1, 285.5) * 100) + '%'; }
    if (t > A.LIGHT + 1.2) { ui.cur.style.display = 'none'; say('', 0, 0); return; }
    var P = bPtr(bProj(bView()), dp); aim(P.x / dp, P.y / dp, P.kind, P.press, 1, P.spin); say(P.tip, P.x / dp, P.y / dp);
    BCLK.forEach(function (tk, i) { once('bc' + i, tk, function () { click(P.x / dp, P.y / dp); }); });
  }

  // ================================================================ the page around the canvas, every frame (it follows the clock, so late arrivals see the same)
  var states = {};
  var lastTxt = {};
  function setTxt(e, key, v) { if (e && lastTxt[key] !== v) { lastTxt[key] = v; e.textContent = v; } }
  function setW(e, key, v) { if (e && lastTxt[key] !== v) { lastTxt[key] = v; e.style.width = v; } }
  function state(key, v, fn) { if (states[key] === v) return; states[key] = v; fn(v); }
  function domUpdate() {
    var dp = api.dpr();
    state('bars', (t < 20) || win(A.VOID, A.EDITOR), function (on) { bars(on); });
    state('alert', win(2.5, 19), function (on) { ui.alert.classList.toggle('on', on); });
    state('title', win(9, 18.5) ? 1 : 0, function (v) { if (!v) return ui.title.classList.remove('on'); title('A LIVE EVENT · HOSTED BY ' + String(OWNER.by || 'THE OWNER').toUpperCase(), 'THE SWITCH', 'Everyone in the casino is about to see the same thing.'); });
    state('meter', win(A.ORBS, A.CHARGED + 1.5), function (on) { ui.meter.classList.toggle('on', on); });
    if (win(A.ORBS, A.CHARGED + 1.5)) { var pc = Math.round(orbFrac() * 100); setW(ui.meter.querySelector('.bar i'), 'mw', pc + '%'); setTxt(ui.meter.querySelector('.sw-p'), 'mp', (t >= A.CHARGED ? 'CHARGED · ' : '') + pc + '%'); setTxt(ui.meter.querySelector('.sw-n'), 'mn', orbN + ' orbs caught'); setTxt(ui.meter.querySelector('.sw-me'), 'mm', 'You caught ' + myOrbs); }
    state('stab', win(A.RESTART + .9, A.BOOM), function (on) { ui.stab.classList.toggle('on', on); });
    if (win(A.RESTART, A.BOOM)) setTxt(ui.stab.querySelector('.v'), 'stab', Math.max(0, Math.round(12 - 12 * phase(A.RESTART + .9, A.BOOM - .3))) + '%');
    var cdn = win(A.BOOM - 3, A.BOOM) ? 3 - Math.floor(t - (A.BOOM - 3)) : 0;
    state('count', cdn, function (n) { ui.count.hidden = !n; if (n) ui.count.textContent = String(n); });
    state('hud', t < 20 ? 'dim' : t < A.ADMIN ? 'on' : t < A.PULL + 9 ? 'dim' : 'gone', function (v) { if (v === 'dim') hudFade(.12); else if (v === 'on') hudFade(1); else if (!flags.swallowed) { flags.swallowed = 1; swallowHud(t > A.PULL + 13); } });
    // admin mode: the desktop window, the giant mouse, the menu, the dialogs
    state('os', win(A.ADMIN + 1, A.BSOD), function (on) { ui.os.classList.toggle('on', on); if (on) { ui.os.querySelector('.sw-os-p').textContent = everyone().length + ' players inside'; ui.os.querySelector('.sw-os-o').textContent = fmt(api.objs().length) + ' objects'; } });
    ptrUi();
    if (ptrPre(dp)) { }
    else if (win(A.CURSOR, A.BSOD)) {
      var cp = curAt(), cx = cp.x * W / dp, cy = cp.y * H / dp, press = win(128, 128.15) || win(134, 134.15) || win(139.5, 139.65);
      setCursor(cx, cy, cp.kind, press);
      if (win(124.6, 127)) { var x0 = .2 * W / dp, y0 = .2 * H / dp, x1 = Math.max(x0 + 1, cx), y1 = Math.max(y0 + 1, cy); ui.sel.style.display = 'block'; ui.sel.style.left = x0 + 'px'; ui.sel.style.top = y0 + 'px'; ui.sel.style.width = (x1 - x0) + 'px'; ui.sel.style.height = (y1 - y0) + 'px'; if (t > 126.3) flags.selBox = [x0 * dp, y0 * dp, x1 * dp, y1 * dp, 126.2]; }
      else ui.sel.style.display = 'none';
      state('selc', win(126.4, 128) ? 1 : 0, function (v) { ui.selc.style.display = v ? 'block' : 'none'; if (v) { ui.selc.style.left = (.5 * W / dp - 120) + 'px'; ui.selc.style.top = Math.min(.86 * H / dp + 6, H / dp - 90) + 'px'; ui.selc.textContent = '✔ ' + fmt(api.objs().length) + ' objects selected'; } });
      [128, 134, 139.5].forEach(function (tk) { if (t >= tk && !flags['clk' + tk] && t < tk + 1) { flags['clk' + tk] = 1; click(cx, cy); } });
      state('menu', win(A.MENU, A.CONFIRM) ? 1 : 0, function (v) { ui.menu.style.display = v ? 'block' : 'none'; if (v) { ui.menu.style.left = (.5 * W / dp + 8) + 'px'; ui.menu.style.top = Math.min(.47 * H / dp + 8, H / dp - 330) + 'px'; } });
      if (win(A.MENU, A.CONFIRM)) { var items = ui.menu.querySelectorAll('div'), hiI = t < 129.6 ? 0 : t < 130.3 ? 1 : t < 131 ? 2 : t < 131.8 ? 3 : 4; Array.prototype.forEach.call(items, function (d, i) { d.classList.toggle('hi', i === hiI); }); var ri = items[Math.min(hiI, 4)].getBoundingClientRect(); [9, 10, 11, 12].forEach(function (n, i2) { var it = items[i2].getBoundingClientRect(); CUR[n][1] = (it.left + 70) / (W / dp); CUR[n][2] = (it.top + it.height * .45) / (H / dp); }); var rd0 = items[4].getBoundingClientRect(); CUR[13][1] = CUR[14][1] = (rd0.left + 90) / (W / dp); CUR[13][2] = CUR[14][2] = (rd0.top + rd0.height * .45) / (H / dp); }
      state('dlg', win(A.CONFIRM, A.DELETE) ? 'ask' : win(A.DELETE, A.BSOD) ? 'del' : '', function (v) {
        ui.dlg.style.display = v ? 'block' : 'none'; ui.dlg.classList.remove('sw-glitch');
        if (v === 'ask') ui.dlg.innerHTML = '<h3><span>⚠️</span>Delete “Scrolls Casino”?</h3><p><b>' + everyone().length + ' players</b> are still inside. This can\'t be undone.</p><div class="btns"><button class="c">Cancel</button><button class="d">Delete</button></div>';
        if (v === 'del') ui.dlg.innerHTML = '<h3><span>🗑️</span>Deleting Scrolls Casino…</h3><div class="prog"><i></i></div><div class="file">Preparing…</div>';
      });
      if (win(A.CONFIRM, A.DELETE)) { var bc = ui.dlg.querySelector('.c'), bd = ui.dlg.querySelector('.d'); if (bc && bd) { bc.classList.toggle('hi', win(136.2, 137.9)); bd.classList.toggle('hi', t > 138.1); var rc = bc.getBoundingClientRect(), rd = bd.getBoundingClientRect(); CUR[15][1] = CUR[16][1] = CUR[17][1] = (rc.left + rc.width * .55) / (W / dp); CUR[15][2] = CUR[16][2] = CUR[17][2] = (rc.top + rc.height * .5) / (H / dp); CUR[18][1] = CUR[19][1] = (rd.left + rd.width * .55) / (W / dp); CUR[18][2] = CUR[19][2] = (rd.top + rd.height * .5) / (H / dp); } }
      if (win(A.DELETE, A.BSOD)) { var dpc = Math.min(57, Math.floor(phase(A.DELETE + .2, A.GLITCH) * 57)), FILES = ['slots.dat', 'roulette_wheel.png', 'blackjack_table.obj', 'chairs (34)', 'fountain.fx', 'chandelier_03.png', 'carpet_red.tile', 'scroll_reader.dll', 'jackpot.wav', 'vip_lounge.map', 'plinko.js', 'leaderboard.db'], pb = ui.dlg.querySelector('.prog i'), fl = ui.dlg.querySelector('.file'); if (pb) pb.style.width = dpc + '%'; if (fl) fl.textContent = t > A.GLITCH ? 'Scrolls Casino is not responding…' : 'Removing ' + FILES[Math.floor(t * 4) % FILES.length] + '  (' + fmt(dpc / 100 * api.objs().length) + ' of ' + fmt(api.objs().length) + ')'; if (t > A.GLITCH && !ui.dlg.classList.contains('sw-glitch')) { ui.dlg.classList.add('sw-glitch'); ui.dlg.querySelector('h3').innerHTML = '<span>⛔</span>Deleting… 57% (not responding)'; } }
      tooltip(cx, cy);
    } else if (win(162.8, 171.2)) { undoScene(dp); }
    else if (win(A.PULL, A.PULL + 6.6)) ptrPull(dp);
    else if (win(A.VOID + .5, A.SING)) ptrVoid(dp);
    else if (win(A.SING, A.EDITOR)) ptrSing(dp);
    else if (t < A.EDITOR) { ui.cur.style.display = 'none'; flags.ptrail = null; ui.sel.style.display = 'none'; if (ui.tip) ui.tip.style.display = 'none'; if (ui.undo) ui.undo.style.display = 'none'; }
    if (t >= A.BSOD) { state('menu', 0, function () { ui.menu.style.display = 'none'; }); state('dlg', '', function () { ui.dlg.style.display = 'none'; }); state('selc', 0, function () { ui.selc.style.display = 'none'; }); }
    // the error screen of death
    state('bsod', win(A.BSOD, A.RESTART + .9) ? (t > A.RESTART ? 'off' : 'on') : '', function (v) { ui.bsod.style.display = v ? 'block' : 'none'; ui.bsod.classList.toggle('off', v === 'off'); });
    if (win(A.BSOD, A.RESTART)) { var steps = [[152, 0], [153.4, 7], [154.4, 19], [155.3, 23], [156.4, 41], [157.2, 44], [158.2, 68], [159.1, 81], [159.9, 96], [160.4, 100]], v2 = 0; steps.forEach(function (s) { if (t >= s[0]) v2 = s[1]; }); setTxt(ui.bsod.querySelector('.sw-bp'), 'bp', String(v2)); if (t > 160.5) setTxt(ui.bsod.querySelector('.msg'), 'bm', 'Restarting…'); }
    // the rebuild
    if (t >= A.EDITOR) buildDom(dp);
  }

  // ================================================================ the pointer: tooltips, and the desperate undo after the crash
  var TIPS = { slot: ['🎰', 'Slot Machine', 'spins today'], roulette: ['🎡', 'Roulette', 'bets today'], blackjack: ['🃏', 'Blackjack Table', 'hands dealt'], ptable: ['♠️', 'Poker Table', 'pots today'], fountain: ['⛲', 'Fountain', 'wishes made'], pillar: ['🏛️', 'Marble Pillar', 'years standing'], plant: ['🌿', 'Lucky Plant', 'leaves'], gtable: ['🎲', 'Game Table', 'rounds today'], gstand: ['🕹️', 'Game Stand', 'plays today'], couch: ['🛋️', 'Velvet Couch', 'naps taken'], atm: ['🏧', 'ATM', 'Scrolls paid out'], brazier: ['🔥', 'Brazier', 'degrees'], wheel: ['🎡', 'Prize Wheel', 'spins today'], plinko: ['🔵', 'Plinko', 'drops today'], speaker: ['🔊', 'Speaker', 'decibels'], piano: ['🎹', 'Piano', 'songs played'] };
  function tooltip(cx, cy) {
    tipEl();
    if (!win(121.9, 124.2)) { ui.tip.style.display = 'none'; return; }
    var dp = api.dpr(), wx = cam.x + cx * dp / k, wy = cam.y + cy * dp / k, best = null, bd = 260, label = '';
    everyone().forEach(function (p) { var d = Math.hypot(p.x - wx, p.y - 30 - wy); if (d < bd) { bd = d; best = p; label = '👤 <b>' + esc(p.nick || 'Player') + '</b><small>Player · ' + fmt(1000 + seeded(p.x) * 90000) + ' Scrolls</small>'; } });
    if (!best) api.objs().forEach(function (o) { var T = TIPS[o.type]; if (!T || o.y > 2112) return; var d = Math.hypot(o.x - wx, o.y - 40 - wy); if (d < bd) { bd = d; best = o; label = T[0] + ' <b>' + T[1] + '</b><small>' + fmt(200 + seeded(o.x + o.y) * 20000) + ' ' + T[2] + '</small>'; } });
    if (!best) { ui.tip.style.display = 'none'; return; }
    if (ui.tip._h !== label) { ui.tip._h = label; ui.tip.innerHTML = label; } ui.tip.style.display = 'block'; ui.tip.style.left = (cx + 70) + 'px'; ui.tip.style.top = (cy + 64) + 'px';
  }
  // keyframes after the crash: [time, target, cursor]; targets are button names or [x, y] fractions of the screen
  var UND = [[162.8, [.5, .5], 'busy'], [163.5, [.5, .5], 'arrow'], [164.0, 'undo', 'hand'], [164.3, 'undo', 'hand'], [165.35, 'undo', 'hand'], [165.8, 'restore', 'hand'], [166.15, 'restore', 'hand'], [166.55, 'end', 'hand'], [166.95, 'end', 'hand'], [167.6, [.47, .34], 'arrow'], [170, [.47, .34], 'arrow']];
  var UCLICKS = [164.3, 164.75, 165.05, 165.35, 166.1, 166.85];
  function undoScene(dp) {
    if (!ui.undo) { ui.undo = el('div', 'sw-undo sw-glass'); document.body.appendChild(ui.undo); ui.mine.push(ui.undo); }
    var mode = t < 163.2 ? '' : t < 166.35 ? 'undo' : t < 167 ? 'end' : '';
    state('undo', mode, function (m) {
      ui.undo.style.display = m ? 'block' : 'none'; ui.undo.classList.remove('shake');
      if (m === 'undo') ui.undo.innerHTML = '<h3>🗂️ Scrolls Casino.map</h3><p>The delete stopped at <b>57%</b>. Half the casino is gone.</p><div class="err"></div><div class="btns"><button class="b-undo">↶ Undo delete</button><button class="b-restore">⟲ Restore backup</button></div>';
      if (m === 'end') ui.undo.innerHTML = '<h3>⚠️ Casino Core is not responding</h3><p>It has nothing left to power. If you end it, it may overload.</p><div class="btns"><button>Wait</button><button class="b-end d">End task</button></div>';
    });
    UCLICKS.forEach(function (tk, i) { if (t >= tk && !flags['uc' + i] && t < tk + .5) { flags['uc' + i] = 1; var r0 = ui.cur.getBoundingClientRect(); click(r0.left + 6, r0.top + 4); if (mode === 'undo') { var er = ui.undo.querySelector('.err'); er.textContent = tk > 166 ? '✖ No backup found. The backup was inside the casino.' : '✖ Undo failed: scrolls.sys is missing'; er.style.display = 'block'; ui.undo.classList.remove('shake'); void ui.undo.offsetWidth; ui.undo.classList.add('shake'); } } });
    // where the pointer is
    function pos(tg) { if (typeof tg !== 'string') return [tg[0] * W / dp, tg[1] * H / dp]; var b = ui.undo.querySelector('.b-' + tg); if (!b || ui.undo.style.display === 'none') return [.5 * W / dp, .5 * H / dp]; var r = b.getBoundingClientRect(); return [r.left + r.width * .55, r.top + r.height * .55]; }
    var a = UND[0], b2 = UND[UND.length - 1]; for (var i = 0; i < UND.length - 1; i++) if (t >= UND[i][0] && t < UND[i + 1][0]) { a = UND[i]; b2 = UND[i + 1]; break; } if (t >= b2[0]) a = b2;
    var p = a === b2 ? 1 : easeIO((t - a[0]) / (b2[0] - a[0])), pa = pos(a[1]), pb = pos(b2[1]), x = lerp(pa[0], pb[0], p), y = lerp(pa[1], pb[1], p), kind = p < .5 ? a[2] : b2[2];
    var press = UCLICKS.some(function (tk) { return t >= tk && t < tk + .12; });
    if (t > 167.6 && t < A.BOOM) { var sh = 6 + 14 * phase(167.6, A.BOOM); x += Math.sin(t * 60) * sh; y += Math.cos(t * 47) * sh; }
    if (t >= A.BOOM) { var f = t - A.BOOM; x += 1400 * f; y -= 900 * f; setCursor(x, y, 'arrow', false, 1 + f, f * 900); return; }
    setCursor(x, y, kind, press);
  }

  // ================================================================ moments that happen once (a late arrival skips the stale ones)
  function once(key, at, fn) { if (t >= at && !flags[key]) { flags[key] = 1; if (t < at + 4) fn(); } }
  function cues() {
    if (t > 2 && t < 18) trauma = Math.max(trauma, .12);
    once('t1', 9, function () { shake(.5); });
    once('c1', A.CORE, function () { shake(.35); });
    if (win(A.CORE + 8, A.CORE + 22)) trauma = Math.max(trauma, .38);
    once('pit', A.CORE + 10, function () { shake(.6); smoke(CX, CY, 18, TAN, 70, 260, 2.6); burst(CX, CY, 30, { tex: 'spark_05', col: CYAN, size: 16, speed: 520, life: 1.2 }); decals.push({ x: EC.x, y: EC.y + 8, tex: 'scorch_01', col: '#120a24', r: 150, a: .8, rot: 0 }); });
    once('lock', A.CORE + 22, function () { shake(.7); burst(CX, CY - 60 * u, 40, { tex: 'star_06', col: ICE, size: 26, speed: 500, life: 1 }); smoke(CX, CY, 14, '#9b8fc0', 60, 220, 2); });
    once('ob', A.ORBS, function () { shake(.4); burst(CX, CY - 60 * u, 50, { tex: 'flare_01', col: CYAN, size: 20, speed: 700, life: 1.1 }); });
    once('ch', A.CHARGED, function () { shake(.8); burst(CX, (flags.coreY || CY), 80, { tex: 'spark_04', col: CYAN, size: 30, speed: 800, life: 1.4, stretch: 1 }); burst(CX, (flags.coreY || CY), 20, { tex: 'twirl_02', col: WHITE, size: 80, speed: 100, life: 1.2 }); });
    if (win(A.ARCH, A.LAND)) trauma = Math.max(trauma, .15 + .3 * phase(A.ARCH, A.LAND));
    once('land', A.LAND, function () { var ap = toScreen(EC.x + 230, EC.y + 40); shake(1); smoke(ap[0], ap[1], 22, '#8f7fb5', 70, 380, 2.4); burst(ap[0], ap[1], 60, { tex: 'dirt_02', col: '#5a4a7e', size: 12, speed: 600, g: 1200, life: 1.4, drag: .3, blend: 'source-over', dir: -Math.PI / 2, spread: 1.4 }); burst(ap[0], ap[1], 1, { tex: 'circle_02', col: CYAN, size: 40, speed: 0, life: .6, grow: 4 }); decals.push({ x: EC.x + 230, y: EC.y + 44, tex: 'scorch_02', col: '#140c28', r: 190, a: .85, rot: 0 }); });
    once('summon', A.LAND + 12, function () { var ap = toScreen(EC.x + 230, EC.y + 40); burst(ap[0], ap[1] - 160 * u, 40, { tex: 'star_06', col: PINK, size: 20, speed: 300, life: 1.4 }); });
    if (win(A.GLITCH, A.BSOD)) trauma = Math.max(trauma, .25 + .4 * phase(A.GLITCH, A.BSOD));
    if (win(A.RESTART + .9, A.BOOM)) trauma = Math.max(trauma, .3 + .4 * phase(A.RESTART, A.BOOM));
    once('boom', A.BOOM, function () { shake(1); trauma = 1; burst(CX, CY, 140, { tex: 'spark_04', col: GOLD, size: 34, speed: 1300, life: 1.6, stretch: 1 }); smoke(CX, CY, 40, '#3a2a5e', 120, 700, 3); burst(CX, CY, 30, { tex: 'fire_01', col: EMBER, size: 120, speed: 500, life: 1.4, grow: 1 }); });
    if (t > A.FREEZE && t < A.PULL) trauma = Math.min(trauma, .05);
    if (win(A.PULL, A.VOID)) trauma = Math.max(trauma, .2);
  }
})();
