/* ScrollHub seasonal skin: site colours and a light falling-things layer that follow the season.
   The server picks the season from the date (owners can pin one in Owner panel > Site controls > Season).
   Effects stay off for players who turned on Reduce motion, and anyone can switch them off with one tap. */
(function () {
  'use strict';
  if (window.__shSeason) return; window.__shSeason = true;
  var SKINS = {
    xmas:        { name: 'Holidays',       fx: 'snow',     n: 46, a: '#ef4444', b: '#22c55e', hi: '#f87171', lo: '#b91c1c', note: 'Snow is falling on ScrollHub' },
    newyear:     { name: 'New Year',       fx: 'confetti', n: 40, a: '#eab308', b: '#a855f7', hi: '#facc15', lo: '#a16207', note: 'Happy New Year from ScrollHub' },
    winter:      { name: 'Winter',         fx: 'snow',     n: 40, a: '#38bdf8', b: '#a5f3fc', hi: '#7dd3fc', lo: '#0369a1', note: 'Winter skin' },
    valentines:  { name: 'Valentines',     fx: 'hearts',   n: 24, a: '#ec4899', b: '#f43f5e', hi: '#f472b6', lo: '#be185d', note: 'Valentines skin' },
    stpatricks:  { name: 'St. Patrick’s',  fx: 'clover',   n: 22, a: '#22c55e', b: '#eab308', hi: '#4ade80', lo: '#15803d', note: 'Lucky skin' },
    easter:      { name: 'Spring',         fx: 'petals',   n: 30, a: '#c084fc', b: '#f9a8d4', hi: '#d8b4fe', lo: '#7e22ce', note: 'Spring skin' },
    spring:      { name: 'Spring',         fx: 'petals',   n: 26, a: '#f472b6', b: '#86efac', hi: '#f9a8d4', lo: '#be185d', note: 'Spring skin' },
    july4:       { name: 'Fourth of July', fx: 'stars',    n: 26, a: '#ef4444', b: '#3b82f6', hi: '#f87171', lo: '#b91c1c', note: 'Happy Fourth' },
    summer:      { name: 'Summer',         fx: 'bubbles',  n: 22, a: '#f59e0b', b: '#06b6d4', hi: '#fbbf24', lo: '#b45309', note: 'Summer skin' },
    fall:        { name: 'Fall',           fx: 'leaves',   n: 24, a: '#f97316', b: '#eab308', hi: '#fb923c', lo: '#c2410c', note: 'Fall skin' },
    thanksgiving:{ name: 'Thanksgiving',   fx: 'leaves',   n: 28, a: '#d97706', b: '#b45309', hi: '#f59e0b', lo: '#92400e', note: 'Thanksgiving skin' },
    halloween:   { name: 'Halloween',      fx: 'bats',     n: 9,  a: '#f97316', b: '#a855f7', hi: '#fb923c', lo: '#c2410c', note: 'Spooky skin' }
  };
  var KEY = 'sh_season_fx', skin = '', S = null, cv = null, ctx = null, parts = [], raf = 0, last = 0, W = 0, H = 0, dpr = 1, booms = [];
  function fxOff() {
    try { if (localStorage.getItem(KEY) === 'off') return true; } catch (e) {}
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    var P = window.Hub && Hub.prefs; return !!(P && (P.motion === 'reduce' || P.reduce));
  }
  function style() {
    if (document.getElementById('shSkinCss')) return;
    var css = Object.keys(SKINS).map(function (k) { var s = SKINS[k]; return 'html[data-skin="' + k + '"]{--blue:' + s.a + ';--blue-hi:' + s.hi + ';--blue-lo:' + s.lo + ';--cyan:' + s.b + ';--skin-a:' + s.a + ';--skin-b:' + s.b + '}'; }).join('');
    css += '#shSkinFx{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000}' +
      '#shSkinPill{position:fixed;right:max(14px,env(safe-area-inset-right,0px));bottom:max(14px,env(safe-area-inset-bottom,0px));z-index:2147483001;display:flex;align-items:center;gap:8px;padding:8px 12px 8px 10px;border-radius:999px;background:rgba(8,12,24,.86);border:1px solid rgba(255,255,255,.14);color:#f2f6ff;font:600 13px system-ui,-apple-system,Segoe UI,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4);transition:opacity .4s,transform .4s;cursor:pointer}' +
      '#shSkinPill.gone{opacity:0;transform:translateY(12px);pointer-events:none}#shSkinPill i{width:10px;height:10px;border-radius:50%;background:linear-gradient(135deg,var(--skin-a),var(--skin-b))}#shSkinPill u{text-decoration:none;color:#9fb3ff;font-weight:700}';
    var st = document.createElement('style'); st.id = 'shSkinCss'; st.textContent = css; document.head.appendChild(st);
  }
  function pill() {
    var seen = ''; try { seen = localStorage.getItem('sh_season_seen') || ''; } catch (e) {}
    if (seen === skin || !document.body) return;
    var old = document.getElementById('shSkinPill'); if (old) old.remove();
    try { localStorage.setItem('sh_season_seen', skin); } catch (e) {}
    var p = document.createElement('button'); p.id = 'shSkinPill'; p.type = 'button';
    var off = fxOff();
    p.innerHTML = '<i></i><span></span><u></u>'; p.querySelector('span').textContent = S.note + '.'; p.querySelector('u').textContent = off ? 'Turn effects on' : 'Turn effects off';
    p.addEventListener('click', function () { var o = !fxOff(); try { localStorage.setItem(KEY, o ? 'off' : 'on'); } catch (e) {} p.querySelector('u').textContent = o ? 'Turn effects on' : 'Turn effects off'; if (o) stop(); else run(); });
    document.body.appendChild(p);
    setTimeout(function () { p.classList.add('gone'); setTimeout(function () { p.remove(); }, 600); }, 9000);
  }
  window.SHSeason = { toggle: function () { var o = !fxOff(); try { localStorage.setItem(KEY, o ? 'off' : 'on'); } catch (e) {} if (o) stop(); else run(); return !o; }, get skin() { return skin; }, set: apply };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function spawn(top) {
    var f = S.fx, p = { x: rnd(0, W), y: top ? rnd(-H, 0) : rnd(-60, H), z: rnd(.5, 1.25), r: rnd(0, 6.28), vr: rnd(-1.2, 1.2), ph: rnd(0, 6.28) };
    if (f === 'snow') { p.s = rnd(1.4, 3.6) * p.z; p.vy = rnd(18, 42) * p.z; p.vx = rnd(-8, 8); }
    else if (f === 'confetti') { p.s = rnd(3, 6); p.vy = rnd(30, 70); p.vx = rnd(-15, 15); p.col = ['#facc15', '#a855f7', '#f472b6', '#38bdf8', '#fff'][Math.floor(Math.random() * 5)]; }
    else if (f === 'hearts') { p.s = rnd(6, 12) * p.z; p.vy = rnd(-30, -14); p.vx = rnd(-6, 6); if (top) p.y = rnd(H, 2 * H); p.col = Math.random() < .5 ? '#f472b6' : '#fb7185'; }
    else if (f === 'clover') { p.s = rnd(5, 9) * p.z; p.vy = rnd(18, 34); p.vx = rnd(-8, 8); }
    else if (f === 'petals') { p.s = rnd(4, 7) * p.z; p.vy = rnd(20, 40); p.vx = rnd(10, 30); p.col = Math.random() < .6 ? '#f9a8d4' : '#fbcfe8'; }
    else if (f === 'leaves') { p.s = rnd(6, 11) * p.z; p.vy = rnd(26, 48); p.vx = rnd(-12, 18); p.col = ['#f97316', '#eab308', '#dc2626', '#b45309'][Math.floor(Math.random() * 4)]; }
    else if (f === 'stars') { p.s = rnd(3, 6) * p.z; p.vy = rnd(14, 30); p.vx = rnd(-6, 6); p.col = ['#ef4444', '#fff', '#3b82f6'][Math.floor(Math.random() * 3)]; }
    else if (f === 'bubbles') { p.s = rnd(4, 11) * p.z; p.vy = rnd(-26, -12); p.vx = rnd(-6, 6); if (top) p.y = rnd(H, 2 * H); }
    else if (f === 'bats') { p.s = rnd(10, 18) * p.z; p.y = rnd(20, H * .5); p.x = Math.random() < .5 ? -40 : W + 40; p.vx = (p.x < 0 ? 1 : -1) * rnd(60, 120); p.vy = rnd(-8, 8); p.wait = rnd(0, 14); }
    return p;
  }
  function heart(c, s) { c.beginPath(); c.moveTo(0, s * .35); c.bezierCurveTo(-s, -s * .3, -s * .45, -s, 0, -s * .45); c.bezierCurveTo(s * .45, -s, s, -s * .3, 0, s * .35); c.fill(); }
  function star(c, s) { c.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? s * .45 : s, a = i / 10 * 6.283 - 1.571; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); }
  function draw(c, p, t) {
    var f = S.fx; c.save(); c.translate(p.x, p.y);
    if (f === 'snow') { c.globalAlpha = .55 + .35 * p.z / 1.25; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, p.s, 0, 6.283); c.fill(); }
    else if (f === 'confetti') { c.rotate(p.r); c.globalAlpha = .85; c.fillStyle = p.col; c.fillRect(-p.s, -p.s * .35, p.s * 2, p.s * .7); }
    else if (f === 'hearts') { c.rotate(Math.sin(t * 1.5 + p.ph) * .25); c.globalAlpha = .7; c.fillStyle = p.col; heart(c, p.s); }
    else if (f === 'clover') { c.rotate(p.r); c.globalAlpha = .75; c.fillStyle = '#22c55e'; for (var i = 0; i < 3; i++) { c.beginPath(); c.arc(Math.cos(i * 2.094) * p.s * .55, Math.sin(i * 2.094) * p.s * .55, p.s * .48, 0, 6.283); c.fill(); } c.strokeStyle = '#15803d'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(p.s * .2, p.s * 1.2); c.stroke(); }
    else if (f === 'petals') { c.rotate(p.r); c.globalAlpha = .75; c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, p.s, p.s * .55, 0, 0, 6.283); c.fill(); }
    else if (f === 'leaves') { c.rotate(p.r); c.scale(1, Math.abs(Math.cos(t * 1.7 + p.ph)) * .7 + .3); c.globalAlpha = .82; c.fillStyle = p.col; c.beginPath(); c.moveTo(-p.s, 0); c.quadraticCurveTo(0, -p.s * .7, p.s, 0); c.quadraticCurveTo(0, p.s * .7, -p.s, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, 0); c.stroke(); }
    else if (f === 'stars') { c.rotate(p.r); c.globalAlpha = .8; c.fillStyle = p.col; star(c, p.s); }
    else if (f === 'bubbles') { c.globalAlpha = .45; c.strokeStyle = '#a5f3fc'; c.lineWidth = 1.4; c.beginPath(); c.arc(0, 0, p.s, 0, 6.283); c.stroke(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(-p.s * .35, -p.s * .35, p.s * .22, 0, 6.283); c.fill(); }
    else if (f === 'bats') { if (p.wait > 0) { c.restore(); return; } var fl = Math.sin(t * 14 + p.ph); c.globalAlpha = .8; c.fillStyle = '#0b0614'; c.scale(p.vx < 0 ? -1 : 1, 1); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-p.s * .6, -p.s * (.3 + fl * .4), -p.s * 1.2, -p.s * fl * .3); c.quadraticCurveTo(-p.s * .7, p.s * .05, -p.s * .5, p.s * .25); c.quadraticCurveTo(-p.s * .2, p.s * .05, 0, p.s * .3); c.quadraticCurveTo(p.s * .2, p.s * .05, p.s * .5, p.s * .25); c.quadraticCurveTo(p.s * .7, p.s * .05, p.s * 1.2, -p.s * fl * .3); c.quadraticCurveTo(p.s * .6, -p.s * (.3 + fl * .4), 0, 0); c.fill(); c.fillStyle = '#f97316'; c.fillRect(-p.s * .16, -p.s * .05, p.s * .1, p.s * .1); c.fillRect(p.s * .06, -p.s * .05, p.s * .1, p.s * .1); }
    c.restore();
  }
  function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; if (cv) { cv.width = W * dpr; cv.height = H * dpr; } }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (document.hidden) return;
    var dt = Math.min(.05, (now - last) / 1000 || 0); if (dt < 1 / 32) return; last = now;
    var t = now / 1000; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (S.fx === 'bats') { if (p.wait > 0) { p.wait -= dt; continue; } p.x += p.vx * dt; p.y += Math.sin(t * 2 + p.ph) * 20 * dt + p.vy * dt; if (p.x < -60 || p.x > W + 60) { parts[i] = spawn(false); parts[i].wait = rnd(4, 16); } }
      else { p.y += p.vy * dt; p.x += (p.vx + Math.sin(t * .9 + p.ph) * 12) * dt; p.r += p.vr * dt; if (p.y > H + 30 || p.y < -2 * H || p.x < -40 || p.x > W + 40) parts[i] = spawn(true); }
      draw(ctx, p, t);
    }
    // the Fourth of July and New Year get the odd little firework
    if ((S.fx === 'stars' || S.fx === 'confetti') && Math.random() < dt * .25) booms.push({ x: rnd(W * .1, W * .9), y: rnd(H * .08, H * .35), t: 0, col: ['#facc15', '#ef4444', '#60a5fa', '#a855f7', '#fff'][Math.floor(Math.random() * 5)] });
    for (var j = booms.length - 1; j >= 0; j--) { var b = booms[j]; b.t += dt; if (b.t > 1.2) { booms.splice(j, 1); continue; } var R = 18 + b.t * 70, al = 1 - b.t / 1.2; ctx.globalAlpha = al * .7; ctx.fillStyle = b.col; for (var k = 0; k < 14; k++) { var a = k / 14 * 6.283; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * R, b.y + Math.sin(a) * R + b.t * b.t * 30, 2, 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1; }
  }
  function run() {
    if (!S || fxOff() || raf) return;
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'shSkinFx'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); ctx = cv.getContext('2d'); addEventListener('resize', resize); }
    cv.style.display = ''; resize();
    var n = Math.round(S.n * Math.min(1.3, Math.max(.55, W * H / (1280 * 720))));
    parts = []; for (var i = 0; i < n; i++) parts.push(spawn(false));
    last = performance.now(); raf = requestAnimationFrame(frame);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (cv) { ctx.clearRect(0, 0, cv.width, cv.height); cv.style.display = 'none'; } }
  function apply(k) {
    if (k === skin) return; skin = k || ''; S = SKINS[skin] || null;
    stop(); style();
    if (S) document.documentElement.setAttribute('data-skin', skin); else document.documentElement.removeAttribute('data-skin');
    if (!S) return; run(); pill();
  }
  function start() {
    style();
    if (window.Hub && Hub.on && Hub.school) { apply(Hub.school.skin || ''); Hub.on('season', function () { apply(Hub.school.skin || ''); }); Hub.on('skin', function () { apply(Hub.school.skin || ''); }); return; }
    fetch('/api/school', { credentials: 'include' }).then(function (r) { return r.json(); }).then(function (s) { apply(s.skin || ''); }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 400); }); else setTimeout(start, 400);
})();
