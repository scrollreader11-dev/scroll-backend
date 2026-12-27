/* Starship Traitor: the extra task mini-games and ship furniture. traitor.js calls in through window.TRX:
   TRX.tasks[kind](ctx) opens a task inside ctx.panel(...) and calls ctx.finish() when it's done
   (finish() also waits out the shortest honest time, so the server accepts it). Anything that listens on
   window must be removed in ctx.t.stop, which runs when the panel closes.
   TRX.deco[kind](c, d, t, h) draws one piece of furniture in world space. */
(function () {
  var TRX = window.TRX = { tasks: {}, deco: {} };
  var TAU = Math.PI * 2;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function css() {
    if (document.getElementById('trxCss')) return;
    var s = document.createElement('style'); s.id = 'trxCss';
    s.textContent = [
      '#trPanel .tx-msg{min-height:20px;text-align:center;font-weight:800;font-size:14px;color:var(--tr-dim,#9fb0d0);margin-top:10px}',
      '#trPanel .tx-msg.bad{color:#ff8b98}', '#trPanel .tx-msg.good{color:#5cf2a4}',
      '#trPanel canvas.tx{display:block;width:100%;border-radius:14px;background:#050a14;box-shadow:inset 0 0 0 1px rgba(120,170,255,.14);touch-action:none;cursor:crosshair}',
      // swipe
      '#trPanel .sw-reader{position:relative;height:150px;border-radius:16px;background:linear-gradient(#202b44,#141c30);box-shadow:inset 0 0 0 1px rgba(255,255,255,.07);overflow:hidden;touch-action:none}',
      '#trPanel .sw-slot{position:absolute;left:14px;right:14px;top:62px;height:16px;border-radius:8px;background:#04070e;box-shadow:inset 0 2px 6px rgba(0,0,0,.8)}',
      '#trPanel .sw-led{position:absolute;right:20px;top:18px;width:16px;height:16px;border-radius:50%;background:#3a1b22;box-shadow:0 0 0 3px #0b0f1a}',
      '#trPanel .sw-led.ok{background:#2fe08a;box-shadow:0 0 0 3px #0b0f1a,0 0 16px #2fe08a}', '#trPanel .sw-led.no{background:#ff4057;box-shadow:0 0 0 3px #0b0f1a,0 0 16px #ff4057}',
      '#trPanel .sw-card{position:absolute;left:14px;top:24px;width:120px;height:76px;border-radius:10px;background:linear-gradient(135deg,#ffe08a,#f2a93b);box-shadow:0 6px 14px rgba(0,0,0,.45),inset 0 0 0 2px rgba(255,255,255,.35);cursor:grab;touch-action:none;user-select:none}',
      '#trPanel .sw-card:before{content:"";position:absolute;left:10px;top:12px;width:30px;height:36px;border-radius:6px;background:#7b4b17;opacity:.55}',
      '#trPanel .sw-card:after{content:"CREW ID";position:absolute;left:48px;top:14px;font:900 12px Fredoka,Inter,system-ui,sans-serif;color:#5b3610;letter-spacing:.08em}',
      '#trPanel .sw-card i{position:absolute;left:48px;right:12px;height:5px;border-radius:3px;background:rgba(91,54,16,.35)}',
      // simon / order / sort / sliders
      '#trPanel .sm-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}',
      '#trPanel .sm-grid button{height:82px;border-radius:14px;border:0;background:#141f35;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06);cursor:pointer;transition:background .08s,box-shadow .08s}',
      '#trPanel .sm-grid button.on{background:#ff6bd5;box-shadow:0 0 24px rgba(255,107,213,.8)}', '#trPanel .sm-grid button.me{background:#46b6ff;box-shadow:0 0 18px rgba(70,182,255,.7)}',
      '#trPanel .sm-grid.wait button{cursor:default}', '#trPanel .sm-grid.err button{background:#4a1520}',
      '#trPanel .od-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}',
      '#trPanel .od-grid button{height:66px;border-radius:12px;border:0;background:#1a2540;color:#fff;font:900 24px Fredoka,Inter,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #0b1220}',
      '#trPanel .od-grid button.ok{background:#1f8f55;box-shadow:0 0 14px rgba(47,196,122,.6);color:#d9ffe9}', '#trPanel .od-grid.err button{background:#5a1824}',
      '#trPanel .so-tray{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;min-height:68px;padding:10px;border-radius:14px;background:#0b1424;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}',
      '#trPanel .so-item{width:58px;height:52px;border-radius:12px;border:0;cursor:pointer;font-size:26px;line-height:52px;box-shadow:0 4px 0 rgba(0,0,0,.35);transition:transform .1s}',
      '#trPanel .so-item.sel{transform:translateY(-4px);box-shadow:0 0 0 3px #fff,0 0 16px #fff}',
      '#trPanel .so-bins{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}',
      '#trPanel .so-bin{min-height:104px;border-radius:14px;border:2px dashed rgba(255,255,255,.22);background:#0e182b;color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;padding:8px 4px;font:800 12px Fredoka,Inter,system-ui,sans-serif;letter-spacing:.05em}',
      '#trPanel .so-bin .in{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;font-size:18px}', '#trPanel .so-bin.hot{border-style:solid;background:#13213a}',
      '#trPanel .sl-wrap{display:flex;justify-content:space-around;gap:14px;padding:12px 6px;border-radius:14px;background:#0b1424}',
      '#trPanel .sl{position:relative;width:46px;height:210px;touch-action:none}',
      '#trPanel .sl .tr{position:absolute;left:19px;top:6px;bottom:6px;width:8px;border-radius:4px;background:#050a14;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1)}',
      '#trPanel .sl .fill{position:absolute;left:19px;bottom:6px;width:8px;border-radius:4px;background:linear-gradient(#b8f35a,#5fb32a)}',
      '#trPanel .sl .tg{position:absolute;left:4px;right:4px;height:4px;margin-top:-2px;border-radius:2px;background:#ffd166;box-shadow:0 0 10px #ffd166}',
      '#trPanel .sl .kn{position:absolute;left:3px;width:40px;height:24px;margin-top:-12px;border-radius:8px;background:linear-gradient(#dfe7f5,#8e9ab4);box-shadow:0 4px 0 #3a4560,0 6px 12px rgba(0,0,0,.5);cursor:grab}',
      '#trPanel .sl.ok .kn{background:linear-gradient(#9dffc8,#2fc47a);box-shadow:0 4px 0 #13663c,0 0 16px rgba(47,196,122,.7)}',
      '#trPanel .sl small{position:absolute;left:0;right:0;bottom:-18px;text-align:center;font:800 11px Fredoka,Inter,system-ui,sans-serif;color:var(--tr-dim,#9fb0d0)}',
      // pump
      '#trPanel .pm-row{display:flex;gap:16px;align-items:stretch}',
      '#trPanel .pm-can{position:relative;width:120px;height:220px;border-radius:18px 18px 14px 14px;background:#0a1222;box-shadow:inset 0 0 0 3px #2a3656;overflow:hidden;flex:none}',
      '#trPanel .pm-can .lv{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(#ffcf6b,#e2862a);box-shadow:0 -2px 12px rgba(255,180,80,.7)}',
      '#trPanel .pm-can .bd{position:absolute;left:0;right:0;background:rgba(47,196,122,.22);border-top:2px solid #2fe08a;border-bottom:2px solid #2fe08a}',
      '#trPanel .pm-can .tick{position:absolute;left:0;width:14px;height:2px;background:rgba(255,255,255,.18)}',
      '#trPanel .pm-side{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px}',
    ].join('');
    document.head.appendChild(s);
  }
  function msg(body, text, cls) { var m = body.querySelector('.tx-msg'); if (m) { m.textContent = text; m.className = 'tx-msg' + (cls ? ' ' + cls : ''); } }
  function hiDpi(cv, w, h) { var r = Math.min(2, window.devicePixelRatio || 1); cv.width = w * r; cv.height = h * r; var g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); return g; }
  function canvasPt(cv, e, w, h) { var b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * w, y: (e.clientY - b.top) / b.height * h }; }
  function loop(ctx, fn) { var on = true, last = performance.now(); (function f(n) { if (!on) return; var dt = Math.min(0.05, (n - last) / 1000); last = n; fn(dt, n / 1000); requestAnimationFrame(f); })(last); var old = ctx.t.stop; ctx.t.stop = function () { on = false; if (old) old(); }; }
  function onWin(ctx, type, fn, opt) { window.addEventListener(type, fn, opt); var old = ctx.t.stop; ctx.t.stop = function () { window.removeEventListener(type, fn, opt); if (old) old(); }; }

  // ---------------------------------------------------------------- swipe the ID card
  TRX.tasks.swipe = function (ctx) {
    css();
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · drag the card through the reader in one smooth swipe', '<div class="sw-reader"><div class="sw-slot"></div><div class="sw-led" id="swLed"></div><div class="sw-card" id="swCard"><i style="top:36px"></i><i style="top:48px;right:30px"></i></div></div><div class="tx-msg">Swipe left to right</div>');
    var card = ctx.el('swCard'), rd = body.querySelector('.sw-reader'), led = ctx.el('swLed'), drag = null, done = false;
    function maxX() { return rd.clientWidth - card.offsetWidth - 14; }
    function setX(x) { card.style.left = x + 'px'; }
    card.addEventListener('pointerdown', function (e) { if (done) return; e.preventDefault(); card.setPointerCapture(e.pointerId); drag = { x0: e.clientX, at: performance.now(), far: 14 }; card.style.cursor = 'grabbing'; led.className = 'sw-led'; });
    card.addEventListener('pointermove', function (e) {
      if (!drag || done) return; var x = Math.max(14, Math.min(maxX(), 14 + e.clientX - drag.x0)); drag.far = x; setX(x);
      if (x >= maxX() - 2) {
        var s = (performance.now() - drag.at) / 1000; drag = null;
        if (s < 0.3) { msg(body, 'Too fast. Try again.', 'bad'); led.className = 'sw-led no'; ctx.sfx.bad(); setTimeout(function () { setX(14); }, 260); }
        else if (s > 1.4) { msg(body, 'Too slow. Try again.', 'bad'); led.className = 'sw-led no'; ctx.sfx.bad(); setTimeout(function () { setX(14); }, 260); }
        else { done = true; led.className = 'sw-led ok'; msg(body, 'Accepted. Thank you.', 'good'); ctx.sfx.click(); ctx.finish(); }
      }
    });
    function up() { if (!drag || done) return; drag = null; card.style.cursor = 'grab'; msg(body, 'Swipe all the way across.', 'bad'); setX(14); }
    card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
  };

  // ---------------------------------------------------------------- repeat the light pattern
  TRX.tasks.simon = function (ctx) {
    css();
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · watch the lights, then press them in the same order', '<div class="sm-grid wait" id="smG">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return '<button data-k="' + k + '" aria-label="Light ' + (k + 1) + '"></button>'; }).join('') + '</div><div class="dots" id="smDots"><i></i><i></i><i></i></div><div class="tx-msg">Watch…</div>');
    var grid = ctx.el('smG'), bs = grid.children, seq = [], round = 0, input = [], showing = true, timers = [], dead = false;
    for (var i = 0; i < 5; i++) seq.push(Math.floor(Math.random() * 9));
    function later(f, ms) { timers.push(setTimeout(function () { if (!dead) f(); }, ms)); }
    var old = ctx.t.stop; ctx.t.stop = function () { dead = true; timers.forEach(clearTimeout); if (old) old(); };
    function show() {
      showing = true; input = []; grid.className = 'sm-grid wait'; msg(body, 'Watch…');
      var n = round + 3;
      for (var k = 0; k < n; k++) (function (k) { later(function () { bs[seq[k]].classList.add('on'); ctx.sfx.click(); }, 500 + k * 520); later(function () { bs[seq[k]].classList.remove('on'); }, 500 + k * 520 + 380); })(k);
      later(function () { showing = false; grid.className = 'sm-grid'; msg(body, 'Your turn: ' + n + ' lights'); }, 500 + n * 520);
    }
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || showing || dead) return;
      var k = +b.dataset.k, n = round + 3; b.classList.add('me'); later(function () { b.classList.remove('me'); }, 180);
      if (k !== seq[input.length]) { ctx.sfx.bad(); grid.className = 'sm-grid err wait'; showing = true; msg(body, 'Wrong light. Watch again.', 'bad'); later(show, 900); return; }
      input.push(k); ctx.sfx.click();
      if (input.length === n) {
        round++; var ds = ctx.el('smDots').children; for (var j = 0; j < 3; j++) ds[j].classList.toggle('on', j < round);
        showing = true; grid.className = 'sm-grid wait';
        if (round >= 3) { msg(body, 'Pattern matched.', 'good'); ctx.finish(); } else { msg(body, 'Nice. Next round…', 'good'); later(show, 700); }
      }
    });
    show();
  };

  // ---------------------------------------------------------------- steer the ship onto the course
  TRX.tasks.steer = function (ctx) {
    css();
    var W = 320, H = 320;
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · drag the ship into the ring and hold it there', '<canvas class="tx" id="stCv" style="aspect-ratio:1"></canvas><div class="prog"><i id="stProg"></i></div><div class="tx-msg">Drag the ship</div>');
    var cv = ctx.el('stCv'), g = hiDpi(cv, W, H), ship = { x: 0, y: 0, vx: 0, vy: 0 }, drag = false, lock = 0, done = false, ring = { x: W / 2 + rnd(-40, 40), y: H / 2 + rnd(-40, 40) };
    var a0 = rnd(0, TAU); ship.x = ring.x + Math.cos(a0) * 120; ship.y = ring.y + Math.sin(a0) * 120; ship.x = Math.max(24, Math.min(W - 24, ship.x)); ship.y = Math.max(24, Math.min(H - 24, ship.y));
    cv.addEventListener('pointerdown', function (e) { var p = canvasPt(cv, e, W, H); if (Math.hypot(p.x - ship.x, p.y - ship.y) < 40) { drag = true; cv.setPointerCapture(e.pointerId); } });
    cv.addEventListener('pointermove', function (e) { if (!drag || done) return; var p = canvasPt(cv, e, W, H); ship.x = Math.max(14, Math.min(W - 14, p.x)); ship.y = Math.max(14, Math.min(H - 14, p.y)); });
    cv.addEventListener('pointerup', function () { drag = false; }); cv.addEventListener('pointercancel', function () { drag = false; });
    var stars = []; for (var i = 0; i < 70; i++) stars.push([Math.random() * W, Math.random() * H, Math.random()]);
    loop(ctx, function (dt, ts) {
      // the ship drifts off course unless you keep hold of it
      if (!drag && !done) { ship.vx += Math.cos(ts * 0.9) * 40 * dt; ship.vy += Math.sin(ts * 1.3) * 40 * dt; ship.x += ship.vx * dt; ship.y += ship.vy * dt; ship.vx *= 0.96; ship.vy *= 0.96; ship.x = Math.max(14, Math.min(W - 14, ship.x)); ship.y = Math.max(14, Math.min(H - 14, ship.y)); }
      var inR = Math.hypot(ship.x - ring.x, ship.y - ring.y) < 22;
      if (!done) { lock = inR ? Math.min(1, lock + dt / 1.4) : Math.max(0, lock - dt * 1.5); var pr = ctx.el('stProg'); if (pr) pr.style.width = Math.round(lock * 100) + '%'; if (lock >= 1) { done = true; msg(body, 'Course locked in.', 'good'); ctx.sfx.click(); ctx.finish(); } else msg(body, inR ? 'Hold it steady…' : drag ? 'Into the ring' : 'Drag the ship'); }
      g.fillStyle = '#050a14'; g.fillRect(0, 0, W, H);
      stars.forEach(function (s) { s[0] -= (10 + s[2] * 30) * dt; if (s[0] < 0) s[0] += W; g.fillStyle = 'rgba(255,255,255,' + (0.25 + s[2] * 0.6) + ')'; g.fillRect(s[0], s[1], 1.5, 1.5); });
      g.strokeStyle = 'rgba(127,178,255,.16)'; g.lineWidth = 1; for (var k = 40; k < W; k += 40) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, H); g.moveTo(0, k); g.lineTo(W, k); g.stroke(); }
      // course line through the ring
      g.setLineDash([6, 8]); g.strokeStyle = 'rgba(255,209,102,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, ring.y + (ring.x) * 0.25); g.lineTo(W, ring.y - (W - ring.x) * 0.25); g.stroke(); g.setLineDash([]);
      g.strokeStyle = inR ? '#5cf2a4' : '#ffd166'; g.lineWidth = 3; g.beginPath(); g.arc(ring.x, ring.y, 24, 0, TAU); g.stroke();
      g.lineWidth = 6; g.strokeStyle = '#5cf2a4'; g.beginPath(); g.arc(ring.x, ring.y, 32, -Math.PI / 2, -Math.PI / 2 + lock * TAU); g.stroke();
      // the ship
      g.save(); g.translate(ship.x, ship.y); g.rotate(-0.25);
      g.fillStyle = 'rgba(255,150,60,' + (0.5 + Math.random() * 0.4) + ')'; g.beginPath(); g.moveTo(-14, -5); g.lineTo(-26 - Math.random() * 8, 0); g.lineTo(-14, 5); g.fill();
      g.fillStyle = '#e8ecf5'; g.strokeStyle = '#0b0f1a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(18, 0); g.lineTo(-12, -11); g.lineTo(-8, 0); g.lineTo(-12, 11); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#5ce1e6'; g.beginPath(); g.arc(4, 0, 4, 0, TAU); g.fill();
      g.restore();
    });
  };

  // ---------------------------------------------------------------- fill the tank to the line
  TRX.tasks.pump = function (ctx) {
    css();
    var lo = rnd(0.62, 0.78), hi = lo + 0.12, lv = 0, held = false, done = false;
    var ticks = ''; for (var k = 1; k < 10; k++) ticks += '<span class="tick" style="bottom:' + k * 10 + '%"></span>';
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · hold to pump, let go inside the green band', '<div class="pm-row"><div class="pm-can"><div class="bd" style="bottom:' + lo * 100 + '%;height:' + (hi - lo) * 100 + '%"></div>' + ticks + '<div class="lv" id="pmLv" style="height:0"></div></div><div class="pm-side"><button class="bigbtn" id="pmBtn">HOLD TO PUMP</button><div class="tx-msg">Fill it to the green band</div></div></div>');
    var btn = ctx.el('pmBtn');
    function down(e) { if (e) e.preventDefault(); if (done) return; held = true; btn.classList.add('on'); }
    function up() { if (!held || done) return; held = false; btn.classList.remove('on'); if (lv >= lo && lv <= hi) { done = true; msg(body, 'Full. Nice and steady.', 'good'); ctx.sfx.click(); ctx.finish(); } else if (lv > 0.02) msg(body, 'Not there yet, keep going.', ''); }
    btn.addEventListener('pointerdown', down); onWin(ctx, 'pointerup', up);
    onWin(ctx, 'keydown', function (e) { if (e.key === ' ' || e.key === 'e' || e.key === 'E') { e.preventDefault(); down(); } }); onWin(ctx, 'keyup', function (e) { if (e.key === ' ' || e.key === 'e' || e.key === 'E') up(); });
    loop(ctx, function (dt) {
      if (held && !done) { lv += dt * 0.32; if (lv > hi + 0.015) { lv = 0; held = false; btn.classList.remove('on'); ctx.sfx.bad(); msg(body, 'Overflow! The tank was drained. Try again.', 'bad'); } }
      var e = ctx.el('pmLv'); if (e) e.style.height = Math.min(100, lv * 100) + '%';
    });
  };

  // ---------------------------------------------------------------- shoot the asteroids
  TRX.tasks.rocks = function (ctx) {
    css();
    var W = 340, H = 300, NEED = 10, got = 0, rocks = [], bits = [], spawnAt = 0, done = false, shots = [];
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · click the asteroids before they hit the ship', '<canvas class="tx" id="rkCv" style="aspect-ratio:340/300"></canvas><div class="prog"><i id="rkProg"></i></div><div class="tx-msg">0 / ' + NEED + ' cleared</div>');
    var cv = ctx.el('rkCv'), g = hiDpi(cv, W, H);
    function spawn() { var y = rnd(30, H - 30); rocks.push({ x: W + 30, y: y, vx: -rnd(70, 120), vy: rnd(-20, 20), r: rnd(14, 22), a: rnd(0, TAU), va: rnd(-2, 2), pts: [0, 1, 2, 3, 4, 5, 6, 7].map(function () { return rnd(0.78, 1.12); }) }); }
    cv.addEventListener('pointerdown', function (e) {
      if (done) return; var p = canvasPt(cv, e, W, H); shots.push({ x: p.x, y: p.y, life: 0.25 });
      for (var i = rocks.length - 1; i >= 0; i--) { var r = rocks[i]; if (Math.hypot(p.x - r.x, p.y - r.y) < r.r + 10) { rocks.splice(i, 1); got++; ctx.sfx.click(); for (var k = 0; k < 12; k++) bits.push({ x: r.x, y: r.y, vx: rnd(-120, 120), vy: rnd(-120, 120), life: rnd(0.3, 0.7) });
        var pr = ctx.el('rkProg'); if (pr) pr.style.width = Math.round(got / NEED * 100) + '%'; msg(body, got + ' / ' + NEED + ' cleared');
        if (got >= NEED) { done = true; msg(body, 'All clear.', 'good'); ctx.finish(); } return; } }
    });
    var stars = []; for (var i = 0; i < 80; i++) stars.push([Math.random() * W, Math.random() * H, Math.random()]);
    loop(ctx, function (dt, ts) {
      if (!done && ts > spawnAt && rocks.length < 4) { spawn(); spawnAt = ts + rnd(0.35, 0.8); }
      g.fillStyle = '#04060d'; g.fillRect(0, 0, W, H);
      stars.forEach(function (s) { s[0] -= (8 + s[2] * 20) * dt; if (s[0] < 0) s[0] += W; g.fillStyle = 'rgba(255,255,255,' + (0.2 + s[2] * 0.6) + ')'; g.fillRect(s[0], s[1], 1.5, 1.5); });
      // the ship's nose on the left
      g.fillStyle = '#1d2740'; g.beginPath(); g.ellipse(-20, H / 2, 56, H * 0.55, 0, 0, TAU); g.fill(); g.strokeStyle = '#5ce1e6'; g.globalAlpha = 0.35; g.lineWidth = 2; g.beginPath(); g.ellipse(-20, H / 2, 64, H * 0.58, 0, -1.2, 1.2); g.stroke(); g.globalAlpha = 1;
      for (var i = rocks.length - 1; i >= 0; i--) {
        var r = rocks[i]; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.va * dt; if (r.y < 16 || r.y > H - 16) r.vy *= -1;
        if (r.x < 40) { rocks.splice(i, 1); for (var k = 0; k < 6; k++) bits.push({ x: 40, y: r.y, vx: rnd(10, 80), vy: rnd(-60, 60), life: 0.4, hit: 1 }); continue; }
        g.save(); g.translate(r.x, r.y); g.rotate(r.a); g.beginPath(); r.pts.forEach(function (q, k) { var an = k / 8 * TAU; g.lineTo(Math.cos(an) * r.r * q, Math.sin(an) * r.r * q); }); g.closePath();
        g.fillStyle = '#8a7a6a'; g.fill(); g.strokeStyle = '#0b0f1a'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#6c5f52'; g.beginPath(); g.arc(r.r * 0.25, -r.r * 0.2, r.r * 0.25, 0, TAU); g.fill(); g.restore();
      }
      bits = bits.filter(function (b) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = b.hit ? 'rgba(255,80,90,' + b.life * 2 + ')' : 'rgba(255,190,110,' + b.life * 1.6 + ')'; g.fillRect(b.x - 2, b.y - 2, 4, 4); return b.life > 0; });
      shots = shots.filter(function (s) { s.life -= dt; g.strokeStyle = 'rgba(92,225,230,' + s.life * 4 + ')'; g.lineWidth = 2; g.beginPath(); g.arc(s.x, s.y, 14 + (0.25 - s.life) * 40, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(40, H / 2); g.lineTo(s.x, s.y); g.stroke(); return s.life > 0; });
    });
  };

  // ---------------------------------------------------------------- match the sliders to the marks
  TRX.tasks.sliders = function (ctx) {
    css();
    var N = 3, lbl = ['A', 'B', 'C'], tg = [], v = [], ok = [], done = false;
    for (var i = 0; i < N; i++) { tg.push(rnd(0.15, 0.9)); var s0; do { s0 = rnd(0.05, 0.95); } while (Math.abs(s0 - tg[i]) < 0.25); v.push(s0); ok.push(false); }
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · drag each slider onto its gold mark', '<div class="sl-wrap">' + lbl.map(function (l, k) { return '<div class="sl" data-k="' + k + '"><div class="tr"></div><div class="fill"></div><div class="tg" style="top:' + (6 + (1 - tg[k]) * 198) + 'px"></div><div class="kn"></div><small>' + l + '</small></div>'; }).join('') + '</div><div class="tx-msg" style="margin-top:24px">Line up all three</div>');
    var els = body.querySelectorAll('.sl');
    function paint(k) { var el = els[k], y = 6 + (1 - v[k]) * 198; el.querySelector('.kn').style.top = y + 'px'; el.querySelector('.fill').style.height = (v[k] * 198) + 'px'; el.classList.toggle('ok', ok[k]); }
    for (i = 0; i < N; i++) paint(i);
    [].forEach.call(els, function (el) {
      var k = +el.dataset.k, drag = false;
      function set(e) { var b = el.getBoundingClientRect(); v[k] = Math.max(0, Math.min(1, 1 - (e.clientY - b.top - 6) / 198)); ok[k] = Math.abs(v[k] - tg[k]) < 0.035; paint(k); }
      el.addEventListener('pointerdown', function (e) { if (done) return; e.preventDefault(); drag = true; el.setPointerCapture(e.pointerId); set(e); });
      el.addEventListener('pointermove', function (e) { if (drag && !done) set(e); });
      el.addEventListener('pointerup', function () { if (!drag) return; drag = false; ctx.sfx.click(); var n = ok.filter(Boolean).length; if (n === N) { done = true; msg(body, 'Power balanced.', 'good'); ctx.finish(); } else msg(body, n + ' of ' + N + ' lined up'); });
    });
  };

  // ---------------------------------------------------------------- sort the cargo into the right bins
  TRX.tasks.sort = function (ctx) {
    css();
    var KINDS = [{ k: 'fuel', n: 'FUEL', ic: '⛽', c: '#ff6b6b' }, { k: 'food', n: 'FOOD', ic: '🍎', c: '#5ce1e6' }, { k: 'tools', n: 'TOOLS', ic: '🔧', c: '#ffd166' }];
    var items = shuffle([0, 0, 1, 1, 2, 2]), sel = null, left = items.length, done = false;
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · pick a crate, then pick the bin it belongs in', '<div class="so-tray" id="soT">' + items.map(function (k, i) { var K = KINDS[k]; return '<button class="so-item" data-i="' + i + '" data-k="' + k + '" style="background:' + K.c + '" aria-label="' + K.n + '">' + K.ic + '</button>'; }).join('') + '</div><div class="so-bins">' + KINDS.map(function (K, k) { return '<button class="so-bin" data-k="' + k + '" style="border-color:' + K.c + '"><span style="color:' + K.c + '">' + K.n + '</span><div class="in"></div></button>'; }).join('') + '</div><div class="tx-msg">6 crates to sort</div>');
    body.addEventListener('click', function (e) {
      if (done) return;
      var it = e.target.closest('.so-item'), bin = e.target.closest('.so-bin');
      if (it) { body.querySelectorAll('.so-item').forEach(function (x) { x.classList.remove('sel'); }); sel = it; it.classList.add('sel'); body.querySelectorAll('.so-bin').forEach(function (b) { b.classList.add('hot'); }); ctx.sfx.click(); return; }
      if (bin && sel) {
        body.querySelectorAll('.so-bin').forEach(function (b) { b.classList.remove('hot'); });
        if (+bin.dataset.k === +sel.dataset.k) { bin.querySelector('.in').insertAdjacentHTML('beforeend', '<span>' + KINDS[+sel.dataset.k].ic + '</span>'); sel.remove(); sel = null; left--; ctx.sfx.click(); msg(body, left ? left + ' crates to sort' : 'All sorted.', left ? '' : 'good'); if (!left) { done = true; ctx.finish(); } }
        else { ctx.sfx.bad(); sel.classList.remove('sel'); sel = null; msg(body, 'Wrong bin. Check the label.', 'bad'); }
      }
    });
  };

  // ---------------------------------------------------------------- press 1 to 10 in order
  TRX.tasks.order = function (ctx) {
    css();
    var nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), next = 1, done = false;
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · press the numbers from 1 to 10 in order', '<div class="od-grid" id="odG">' + nums.map(function (n) { return '<button data-n="' + n + '">' + n + '</button>'; }).join('') + '</div><div class="tx-msg">Start with 1</div>');
    var grid = ctx.el('odG');
    grid.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || done || b.classList.contains('ok')) return;
      if (+b.dataset.n === next) { b.classList.add('ok'); ctx.sfx.click(); next++; if (next > 10) { done = true; msg(body, 'Unlocked.', 'good'); ctx.finish(); } else msg(body, 'Next: ' + next); }
      else { ctx.sfx.bad(); grid.classList.add('err'); msg(body, 'Wrong order. Start again from 1.', 'bad'); next = 1; setTimeout(function () { grid.classList.remove('err'); grid.querySelectorAll('button').forEach(function (x) { x.classList.remove('ok'); }); }, 450); }
    });
    onWin(ctx, 'keydown', function (e) { var n = e.key === '0' ? 10 : +e.key; if (n >= 1 && n <= 10) { var b = grid.querySelector('[data-n="' + n + '"]'); if (b) b.click(); } });
  };

  // ---------------------------------------------------------------- turn the valve wheel
  TRX.tasks.valve = function (ctx) {
    css();
    var W = 300, H = 300, NEED = TAU * 2, turned = 0, drag = null, done = false, ang = 0;
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · grab the wheel and turn it clockwise twice', '<canvas class="tx" id="vlCv" style="aspect-ratio:1;max-width:300px;margin:0 auto;cursor:grab"></canvas><div class="prog"><i id="vlProg"></i></div><div class="tx-msg">Turn clockwise ↻</div>');
    var cv = ctx.el('vlCv'), g = hiDpi(cv, W, H);
    function at(e) { var p = canvasPt(cv, e, W, H); return Math.atan2(p.y - H / 2, p.x - W / 2); }
    cv.addEventListener('pointerdown', function (e) { if (done) return; drag = at(e); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (drag == null || done) return; var a = at(e), d = a - drag; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; drag = a;
      if (d > 0) { turned += d; ang += d; } else { ang += d * 0.3; }
      var pr = ctx.el('vlProg'); if (pr) pr.style.width = Math.min(100, turned / NEED * 100) + '%';
      if (turned >= NEED) { done = true; drag = null; msg(body, 'Valve open.', 'good'); ctx.sfx.click(); ctx.finish(); } else if (d < -0.05) msg(body, 'Other way: clockwise ↻', 'bad'); else msg(body, Math.round(turned / NEED * 100) + '% open');
    });
    cv.addEventListener('pointerup', function () { drag = null; });
    loop(ctx, function (dt, ts) {
      g.fillStyle = '#050a14'; g.fillRect(0, 0, W, H);
      g.save(); g.translate(W / 2, H / 2);
      // pipe behind
      g.fillStyle = '#2a3656'; g.fillRect(-W / 2, -18, W, 36); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(-W / 2, -18, W, 6);
      if (turned > 0) { g.fillStyle = 'rgba(200,230,255,' + Math.min(0.5, turned / NEED) + ')'; for (var k = 0; k < 6; k++) { var u = (ts * 1.4 + k / 6) % 1; g.beginPath(); g.arc(W / 2 - 16 - u * 20, -30 - u * 50, 6 + u * 10, 0, TAU); g.fill(); } }
      g.rotate(ang);
      g.strokeStyle = '#0b0f1a'; g.lineWidth = 22; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.stroke();
      g.strokeStyle = '#d94a4a'; g.lineWidth = 15; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 104, -2.4, -1.2); g.stroke();
      for (var s = 0; s < 4; s++) { g.save(); g.rotate(s * Math.PI / 4 * 2); g.fillStyle = '#0b0f1a'; g.fillRect(-9, -100, 18, 200); g.fillStyle = '#b83a3a'; g.fillRect(-5, -98, 10, 196); g.restore(); }
      g.fillStyle = '#0b0f1a'; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill(); g.fillStyle = '#8e9ab4'; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill();
      g.restore();
    });
  };

  // ---------------------------------------------------------------- scrub the grime off the filter
  TRX.tasks.scrub = function (ctx) {
    css();
    var W = 340, H = 220, done = false;
    var body = ctx.panel(ctx.q.name, ctx.sub + ' · scrub the grime off with your mouse or finger', '<canvas class="tx" id="scCv" style="aspect-ratio:340/220;cursor:cell"></canvas><div class="prog"><i id="scProg"></i></div><div class="tx-msg">Scrub it clean</div>');
    var cv = ctx.el('scCv'), g = hiDpi(cv, W, H), dirt = document.createElement('canvas'); dirt.width = W; dirt.height = H;
    var dg = dirt.getContext('2d');
    // grime: brown blotches over the whole filter
    dg.fillStyle = '#6b5432'; dg.fillRect(0, 0, W, H);
    for (var i = 0; i < 260; i++) { dg.fillStyle = ['rgba(60,44,22,.6)', 'rgba(120,96,52,.55)', 'rgba(40,30,16,.5)', 'rgba(90,110,40,.35)'][i % 4]; dg.beginPath(); dg.arc(Math.random() * W, Math.random() * H, rnd(4, 22), 0, TAU); dg.fill(); }
    var down = false, lastP = null, clean = 0;
    function scrubAt(p) { dg.save(); dg.globalCompositeOperation = 'destination-out'; dg.lineCap = 'round'; dg.lineWidth = 44; dg.beginPath(); dg.moveTo((lastP || p).x, (lastP || p).y); dg.lineTo(p.x, p.y); dg.stroke(); dg.restore(); lastP = p; }
    cv.addEventListener('pointerdown', function (e) { if (done) return; down = true; lastP = null; cv.setPointerCapture(e.pointerId); scrubAt(canvasPt(cv, e, W, H)); });
    cv.addEventListener('pointermove', function (e) { if (down && !done) scrubAt(canvasPt(cv, e, W, H)); });
    cv.addEventListener('pointerup', function () { down = false; lastP = null; });
    var checkAt = 0;
    loop(ctx, function (dt, ts) {
      // the clean filter underneath: a honeycomb grille with air moving through it
      g.fillStyle = '#0c1a24'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#4fa3b8'; g.lineWidth = 2;
      for (var y = 0; y < H + 20; y += 20) for (var x = (y / 20) % 2 ? 12 : 0; x < W + 24; x += 24) { g.beginPath(); for (var k = 0; k < 6; k++) { var an = k / 6 * TAU + Math.PI / 6; g.lineTo(x + Math.cos(an) * 12, y + Math.sin(an) * 12); } g.closePath(); g.stroke(); }
      g.fillStyle = 'rgba(160,230,255,' + (0.06 + 0.04 * Math.sin(ts * 3)) + ')'; g.fillRect(0, 0, W, H);
      g.drawImage(dirt, 0, 0, W, H);
      if (ts > checkAt && !done) {
        checkAt = ts + 0.2; var px = dg.getImageData(0, 0, W, H).data, n = 0, dirty = 0;
        for (var j = 3; j < px.length; j += 4 * 37) { n++; if (px[j] > 40) dirty++; }
        clean = 1 - dirty / n; var pr = ctx.el('scProg'); if (pr) pr.style.width = Math.min(100, clean / 0.94 * 100) + '%';
        if (clean >= 0.94) { done = true; dg.clearRect(0, 0, W, H); msg(body, 'Sparkling.', 'good'); ctx.sfx.click(); ctx.finish(); } else msg(body, Math.round(clean * 100) + '% clean');
      }
    });
  };
})();
