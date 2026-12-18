/* ADMIN ABUSE: the owner's five-minute live show in the casino.
   The server starts it (Vault > Casino > ADMIN ABUSE), tells every player, and pays the prize pot
   to everyone in the casino as acts end. Every screen runs the same timeline from the server clock,
   so 40 people see the same thing at the same moment; anyone who walks in late joins mid-show.

     0:00  INTRO          cinema bars, the title slams in, a 3-2-1
     0:10  THE ARRIVAL    the sky tears open and a giant copy of the owner descends through a portal
     0:45  GIM UPRISING   the floor cracks, gims burst out of the ground and dance around you   (pays 10%)
     1:35  SCROLL STORM   the giant rains huge scrolls on everyone; walk over them to grab them
     2:15  DISCO INFERNO  the lights die, a mirror ball comes down, lasers sweep the floor       (pays 20%)
     3:00  METEOR RAIN    the sky burns red and meteors slam into the casino floor
     3:40  GOLDEN HOUR    everything turns gold, coin fountains, gold rain                        (pays 30%)
     4:20  THE FINALE     the giant rises into the sky, the biggest fireworks show, confetti      (pays 40%)

   Draws with pre-rendered glow sprites and additive light, the real avatars (SC.art), and a
   soundtrack sequenced in the browser (kick, snare, hats, bass, arps, pads) that changes per act. */
(function () {
  var SC = window.SC = window.SC || {};
  var S = SC.show = { on: false };
  var TAU = Math.PI * 2, OL = '#1b1636';
  var show = null, t = 0, prevT = -1, api = null, anchor = null, actIdx = -1, parts = [], ui = {}, gims = [], holes = [], scrolls = [], meteors = [], rockets = [], craters = [], got = 0, paidTotal = 0;
  var ACTS = [
    { id: 'intro', at: 0, name: 'ADMIN ABUSE' },
    { id: 'arrive', at: 10, name: 'The Arrival', sub: 'Something is coming through the sky.' },
    { id: 'uprise', at: 45, name: 'Gim Uprising', sub: 'The floor is cracking open.' },
    { id: 'storm', at: 95, name: 'Scroll Storm', sub: 'Walk over the scrolls to grab them.' },
    { id: 'disco', at: 135, name: 'Disco Inferno', sub: 'Lights out. Dance.' },
    { id: 'meteor', at: 180, name: 'Meteor Rain', sub: 'Watch the sky.' },
    { id: 'gold', at: 220, name: 'Golden Hour', sub: 'Everything turns to gold.' },
    { id: 'finale', at: 260, name: 'The Finale', sub: '' },
    { id: 'end', at: 300 }
  ];
  function act() { for (var i = ACTS.length - 1; i >= 0; i--) if (t >= ACTS[i].at) return i; return 0; }
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function backOut(p) { p = Math.max(0, Math.min(1, p)); var s = 1.7; return 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { n = Math.floor(n || 0); if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B'; if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'; return String(n); }

  // ================================================================ sprites (drawn once)
  var SPR = {};
  function sprite(key, size, fn) { if (SPR[key]) return SPR[key]; var cv = document.createElement('canvas'); cv.width = cv.height = size; fn(cv.getContext('2d'), size); return (SPR[key] = cv); }
  function glow(col) { return sprite('g' + col, 128, function (c, s) { var g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, col); g.addColorStop(.45, col.replace(/[\d.]+\)$/, '.35)')); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(0, 0, s, s); }); }
  function soft(col) { return sprite('s' + col, 128, function (c, s) { var g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = g; c.fillRect(0, 0, s, s); }); }
  function scrollSprite() {
    return sprite('scroll', 96, function (c) {
      c.translate(48, 48); c.lineJoin = 'round'; c.lineCap = 'round';
      var g = c.createLinearGradient(0, -22, 0, 26); g.addColorStop(0, '#fff3d0'); g.addColorStop(1, '#e7c983');
      c.beginPath(); c.moveTo(-26, -20); c.lineTo(30, -20); c.quadraticCurveTo(38, -20, 38, -10); c.lineTo(38, 14); c.quadraticCurveTo(38, 24, 30, 24); c.lineTo(-26, 24); c.closePath(); c.fillStyle = g; c.fill(); c.strokeStyle = OL; c.lineWidth = 5; c.stroke();
      [[-30, 2, '#e2bd70'], [36, 2, '#d9b062']].forEach(function (r) { c.beginPath(); c.ellipse(r[0], r[1], 9, 24, 0, 0, TAU); c.fillStyle = r[2]; c.fill(); c.stroke(); c.beginPath(); c.ellipse(r[0], r[1] - 14, 4, 5, 0, 0, TAU); c.fillStyle = '#f6e3b4'; c.fill(); });
      c.strokeStyle = '#b98b3e'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-14, -7); c.lineTo(22, -7); c.moveTo(-14, 4); c.lineTo(16, 4); c.stroke();
      c.beginPath(); c.arc(10, 17, 7, 0, TAU); c.fillStyle = '#e63946'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(8, 15, 2, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-20, -16, 40, 3);
    });
  }
  function coinSprite() { return sprite('coin', 64, function (c) { c.translate(32, 32); var g = c.createRadialGradient(-6, -8, 2, 0, 0, 26); g.addColorStop(0, '#fff6c4'); g.addColorStop(.5, '#ffc93c'); g.addColorStop(1, '#b8822a'); c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fillStyle = g; c.fill(); c.strokeStyle = OL; c.lineWidth = 4; c.stroke(); c.beginPath(); c.arc(0, 0, 15, 0, TAU); c.strokeStyle = 'rgba(122,74,18,.6)'; c.lineWidth = 3; c.stroke(); c.font = '900 20px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#9a6412'; c.fillText('S', 0, 1); }); }
  function rockSprite() {
    return sprite('rock', 96, function (c) {
      c.translate(48, 48); c.beginPath(); for (var i = 0; i < 9; i++) { var a = i / 9 * TAU, r = 26 + (i % 3) * 5; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath();
      var g = c.createRadialGradient(-8, -8, 4, 0, 0, 34); g.addColorStop(0, '#ffe08a'); g.addColorStop(.35, '#ff7a1a'); g.addColorStop(.75, '#8a2a0a'); g.addColorStop(1, '#3a1208'); c.fillStyle = g; c.fill(); c.strokeStyle = OL; c.lineWidth = 5; c.stroke();
      c.fillStyle = 'rgba(40,10,0,.5)'; [[-8, 6, 6], [10, -6, 5], [6, 12, 4]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], q[2], 0, TAU); c.fill(); });
    });
  }
  function craterSprite() {
    return sprite('crater', 160, function (c) {
      c.translate(80, 80); c.scale(1, .55);
      var g = c.createRadialGradient(0, 0, 10, 0, 0, 74); g.addColorStop(0, '#0a0406'); g.addColorStop(.55, '#2a120a'); g.addColorStop(.8, 'rgba(80,40,20,.85)'); g.addColorStop(1, 'rgba(80,40,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 74, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,120,40,.85)'; c.lineWidth = 3; for (var i = 0; i < 8; i++) { var a = i / 8 * TAU + .3; c.beginPath(); c.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); c.lineTo(Math.cos(a + .2) * 52, Math.sin(a + .2) * 52); c.lineTo(Math.cos(a - .1) * 66, Math.sin(a - .1) * 66); c.stroke(); }
      var h = c.createRadialGradient(0, 0, 0, 0, 0, 30); h.addColorStop(0, 'rgba(255,170,60,.9)'); h.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = h; c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
    });
  }

  // ================================================================ start / stop / sync
  S.sync = function (s) { if (!s) return; if (show && show.id === s.id) return; show = s; begin(); };
  S.stop = function () { if (!show) return; end(true); };
  function now() { return (SC.now ? SC.now() : Date.now()); }
  function begin() {
    ACTS.forEach(function (a) { ['u', 'slam', 'rings', 'cracks', 'acc', 'conf', 'thx'].forEach(function (k) { delete a[k]; }); });
    S.on = true; t = (now() - show.at) / 1000; prevT = t - .001; actIdx = -1; parts = []; gims = []; holes = []; scrolls = []; meteors = []; rockets = []; craters = []; got = 0; paidTotal = 0;
    css(); buildUi(); music.start();
  }
  function end(cut) {
    S.on = false; show = null; music.stop();
    Object.keys(ui).forEach(function (k) { var e = ui[k]; if (e && e.remove) e.remove(); }); ui = {};
    if (cut && SC.toast) SC.toast('The show was stopped.');
  }
  // the server paid this player: a big glass prize card and a fresh balance
  S.pay = function (amt, actName) {
    paidTotal += amt;
    var card = div('shw-prize shw-glass', '<div class="shw-pi">💰</div><div><small>' + esc(actName) + ' prize</small><b>+' + fmt(amt) + '</b><span>Scrolls, paid to everyone in the casino</span></div>');
    document.body.appendChild(card); setTimeout(function () { card.classList.add('out'); }, 4200); setTimeout(function () { card.remove(); }, 5000);
    if (SC.sfx) SC.sfx('bigwin');
    fetch('/api/casino/me', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { if (d && d.profile && SC.setProfile) SC.setProfile(d.profile); }).catch(function () {});
    if (api) burst(api.me().x, api.me().y - 30, 'coin', 40);
  };

  // ================================================================ UI (glass, cinema bars, titles)
  function div(cls, html) { var e = document.createElement('div'); e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function css() {
    if (document.getElementById('shw-css')) return;
    var st = document.createElement('style'); st.id = 'shw-css';
    st.textContent = [
      '.shw-glass{background-color:rgba(24,12,48,.42);background-image:linear-gradient(135deg,rgba(255,255,255,.24),rgba(255,255,255,.05) 45%,rgba(255,255,255,.1));backdrop-filter:blur(18px) saturate(160%);-webkit-backdrop-filter:blur(18px) saturate(160%);border:1px solid rgba(255,255,255,.38);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),inset 0 -1px 1px rgba(255,255,255,.15),0 18px 44px rgba(8,2,24,.45);color:#fff;font-family:Fredoka,system-ui,sans-serif}',
      '.shw-bar{position:fixed;left:0;right:0;height:0;background:#000;z-index:9400;transition:height 1s cubic-bezier(.2,.8,.2,1);pointer-events:none}',
      '.shw-title{position:fixed;left:50%;top:44%;transform:translate(-50%,-50%);z-index:9402;text-align:center;pointer-events:none;color:#fff;font-family:Fredoka,system-ui,sans-serif;opacity:0;transition:opacity .5s,transform .6s cubic-bezier(.2,1.5,.4,1)}',
      '.shw-title.on{opacity:1}',
      '.shw-title .k{font:700 clamp(14px,1.8vw,20px) Fredoka,system-ui;letter-spacing:2px;color:#ffd166;text-shadow:0 0 16px rgba(255,209,102,.8)}',
      '.shw-title .h{font:800 clamp(54px,11vw,150px)/.92 Fredoka,system-ui;letter-spacing:1px;background:linear-gradient(180deg,#fff,#ffd6f6 45%,#ff4fd8);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 6px 0 #1b1636) drop-shadow(0 0 40px rgba(255,79,216,.7))}',
      '.shw-title .s{font:600 clamp(16px,2vw,24px) Fredoka,system-ui;margin-top:10px;text-shadow:0 2px 10px #000}',
      '.shw-act{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translate(-50%,-140%);z-index:9401;display:flex;align-items:center;gap:12px;padding:10px 18px 12px 12px;border-radius:22px;transition:transform .6s cubic-bezier(.2,1.4,.4,1);pointer-events:none}',
      '.shw-act.on{transform:translate(-50%,0)}',
      '.shw-act .n{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;font:800 18px Fredoka;background:radial-gradient(circle at 35% 30%,#fff,#ff4fd8 65%);color:#1b1636;box-shadow:0 0 20px #ff4fd8}',
      '.shw-act b{display:block;font-size:19px}.shw-act small{font-size:13px;opacity:.85}',
      '.shw-act .bar{position:absolute;left:14px;right:14px;bottom:5px;height:3px;border-radius:3px;background:rgba(255,255,255,.2);overflow:hidden}.shw-act .bar i{display:block;height:100%;background:#ffd166;transform-origin:left}',
      '.shw-count{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9403;font:900 clamp(120px,22vw,260px) Fredoka,system-ui;color:#fff;text-shadow:0 8px 0 #1b1636,0 0 60px rgba(255,209,102,.9);pointer-events:none}',
      '.shw-prize{position:fixed;left:50%;bottom:calc(110px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9404;display:flex;align-items:center;gap:16px;padding:16px 26px 16px 16px;border-radius:28px;animation:shwpop .6s cubic-bezier(.2,1.6,.4,1);pointer-events:none}',
      '.shw-prize.out{opacity:0;transform:translate(-50%,16px);transition:.6s}',
      '.shw-prize .shw-pi{display:grid;place-items:center;width:64px;height:64px;border-radius:20px;font-size:36px;background:radial-gradient(circle at 35% 30%,#fff,#ffd166 62%);box-shadow:0 0 30px #ffd166}',
      '.shw-prize small{display:block;font-size:13px;opacity:.85}.shw-prize b{display:block;font-size:40px;line-height:1;color:#ffd166;text-shadow:0 0 18px rgba(255,209,102,.6),0 2px 0 #1b1636}.shw-prize span{font-size:13px;opacity:.8}',
      '.shw-got{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));top:calc(84px + env(safe-area-inset-top,0px));z-index:9401;padding:10px 16px;border-radius:18px;font-weight:700;font-size:18px;pointer-events:none;opacity:0;transition:opacity .4s}',
      '.shw-got.on{opacity:1}',
      '.shw-mute{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:9405;width:48px;height:48px;border-radius:16px;font-size:22px;cursor:pointer}',
      '@keyframes shwpop{from{opacity:0;transform:translate(-50%,40px) scale(.7)}}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function buildUi() {
    ui.top = div('shw-bar'); ui.top.style.top = '0'; ui.bot = div('shw-bar'); ui.bot.style.bottom = '0';
    ui.title = div('shw-title'); ui.act = div('shw-act shw-glass'); ui.count = div('shw-count'); ui.count.hidden = true;
    ui.got = div('shw-got shw-glass');
    ui.mute = document.createElement('button'); ui.mute.className = 'shw-mute shw-glass'; ui.mute.setAttribute('aria-label', 'Mute the show music');
    ui.mute.textContent = music.muted() ? '🔇' : '🔊'; ui.mute.onclick = function () { music.toggle(); ui.mute.textContent = music.muted() ? '🔇' : '🔊'; };
    [ui.top, ui.bot, ui.title, ui.act, ui.count, ui.got, ui.mute].forEach(function (e) { document.body.appendChild(e); });
  }
  function bars(on) { if (!ui.top) return; ui.top.style.height = ui.bot.style.height = on ? '10vh' : '0'; }
  function title(k, h, s) { if (!ui.title) return; ui.title.innerHTML = (k ? '<div class="k">' + esc(k) + '</div>' : '') + '<div class="h">' + esc(h) + '</div>' + (s ? '<div class="s">' + esc(s) + '</div>' : ''); ui.title.classList.add('on'); ui.title.style.transform = 'translate(-50%,-50%) scale(1)'; }
  function untitle() { if (ui.title) { ui.title.classList.remove('on'); ui.title.style.transform = 'translate(-50%,-58%) scale(.96)'; } }
  function actCard(i) {
    var A = ACTS[i]; if (!ui.act || !A.sub && A.id !== 'finale') { if (ui.act) ui.act.classList.remove('on'); return; }
    ui.act.innerHTML = '<div class="n">' + i + '</div><div><b>' + esc(A.name) + '</b><small>' + esc(A.sub || 'The big one.') + '</small></div><div class="bar"><i></i></div>'; ui.act.classList.add('on');
  }

  // ================================================================ particles
  function add(p) { if (parts.length < 900) parts.push(p); }
  function burst(x, y, kind, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, s = rnd(120, 420);
      if (kind === 'coin') add({ k: 'coin', x: x, y: y, z: rnd(20, 60), vx: Math.cos(a) * s * .7, vy: Math.sin(a) * s * .35, vz: rnd(320, 720), life: rnd(1.4, 2.2), rot: rnd(0, 6), vr: rnd(-10, 10), s: rnd(.25, .4) });
      else if (kind === 'dirt') add({ k: 'dirt', x: x, y: y, z: rnd(0, 20), vx: Math.cos(a) * s * .8, vy: Math.sin(a) * s * .4, vz: rnd(260, 680), life: rnd(.9, 1.6), rot: rnd(0, 6), vr: rnd(-12, 12), s: rnd(4, 10), col: pick(['#7a4a22', '#8a5a2b', '#5a3418', '#a0703c']) });
      else if (kind === 'conf') add({ k: 'conf', x: x, y: y, z: rnd(30, 120), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(300, 900), life: rnd(2, 3.4), rot: rnd(0, 6), vr: rnd(-16, 16), s: rnd(4, 8), col: pick(['#ffd166', '#ff4fd8', '#4cc9f0', '#2bd576', '#ff6b3d', '#c77dff', '#ffffff']) });
      else if (kind === 'ember') add({ k: 'ember', x: x, y: y, z: rnd(0, 40), vx: Math.cos(a) * s * .6, vy: Math.sin(a) * s * .3, vz: rnd(150, 520), life: rnd(.6, 1.4), s: rnd(10, 22), col: pick(['rgba(255,140,40,1)', 'rgba(255,200,80,1)', 'rgba(255,80,30,1)']) });
      else if (kind === 'spark') add({ k: 'spark', x: x, y: y, z: rnd(0, 60), vx: Math.cos(a) * s, vy: Math.sin(a) * s * .5, vz: rnd(0, 300), life: rnd(.4, .9), s: rnd(8, 16), col: pick(['rgba(255,240,200,1)', 'rgba(255,79,216,1)', 'rgba(120,220,255,1)']) });
      else if (kind === 'dust') add({ k: 'dust', x: x + Math.cos(a) * rnd(0, 40), y: y + Math.sin(a) * rnd(0, 20), z: 0, vx: Math.cos(a) * s * .5, vy: Math.sin(a) * s * .25, vz: 0, life: rnd(.8, 1.4), s: rnd(28, 60) });
    }
  }
  function stepParts(dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'dust') { p.vx *= .92; p.vy *= .92; continue; }
      p.vz -= (p.k === 'ember' || p.k === 'spark' ? 500 : 1100) * dt; p.z += p.vz * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -.32; p.vx *= .6; p.vy *= .6; }
      if (p.rot != null) p.rot += p.vr * dt;
    }
  }
  function drawParts(c) {
    var coin = coinSprite();
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i], y = p.y - p.z, a = Math.min(1, p.life * 2);
      if (p.k === 'coin') { c.save(); c.globalAlpha = a; c.translate(p.x, y); c.scale(Math.abs(Math.cos(p.rot)) * .9 + .1, 1); c.drawImage(coin, -32 * p.s, -32 * p.s, 64 * p.s, 64 * p.s); c.restore(); }
      else if (p.k === 'dirt') { c.save(); c.globalAlpha = a; c.translate(p.x, y); c.rotate(p.rot); c.fillStyle = p.col; c.beginPath(); c.moveTo(-p.s, -p.s * .6); c.lineTo(p.s * .8, -p.s); c.lineTo(p.s, p.s * .7); c.lineTo(-p.s * .7, p.s); c.closePath(); c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke(); c.restore(); }
      else if (p.k === 'conf') { c.save(); c.globalAlpha = a; c.translate(p.x, y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 1.7)); c.fillStyle = p.col; c.fillRect(-p.s, -p.s * .45, p.s * 2, p.s * .9); c.restore(); }
      else if (p.k === 'dust') { c.save(); c.globalAlpha = .35 * Math.min(1, p.life); c.drawImage(soft('rgba(220,200,170,1)'), p.x - p.s, y - p.s * .5, p.s * 2, p.s); c.restore(); }
    }
    c.save(); c.globalCompositeOperation = 'lighter';
    for (var j = 0; j < parts.length; j++) { var q = parts[j]; if (q.k !== 'ember' && q.k !== 'spark') continue; c.globalAlpha = Math.min(1, q.life * 1.6); c.drawImage(glow(q.col), q.x - q.s, q.y - q.z - q.s, q.s * 2, q.s * 2); }
    c.restore();
  }

  // ================================================================ the giant double (the owner's own avatar)
  var LOOKS = { body: ['#3fa9ff', '#ff5c6c', '#2bd576', '#ffd166', '#b185ff', '#ff6b3d', '#4fffe0', '#e64980', '#94d82d', '#f783ac'], hat: ['cap', 'beanie', 'cowboy', 'party', 'top', 'crown', 'wizard', 'viking', 'pirate', 'chef', ''], acc: ['shades', 'scarf', 'bowtie', 'phones', 'chain', 'monocle', ''] };
  function giant(c, x, y, s, o) {
    var A = SC.art; if (!A || !show) return; o = o || {};
    var col = (show.look && show.look.body) || '#ff4fd8', gy = y - 30 * s - (o.z || 0);
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (o.alpha == null ? 1 : o.alpha) * .75; c.drawImage(soft(hexA(col, .55)), x - 80 * s, gy - 80 * s, 160 * s, 160 * s); c.restore();
    if (!o.z) { c.fillStyle = 'rgba(8,4,22,.35)'; c.beginPath(); c.ellipse(x, y + 2, 18 * s, 5.5 * s, 0, 0, TAU); c.fill(); }
    else { c.fillStyle = 'rgba(8,4,22,' + Math.max(.08, .3 - o.z / 3000) + ')'; c.beginPath(); c.ellipse(x, y + 2, 16 * s, 5 * s, 0, 0, TAU); c.fill(); }
    c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha;
    A.drawGim(c, x, y - (o.z || 0), show.look || { skin: 'gim', body: '#ff4fd8', hat: 'crown' }, { t: t, dir: 0, scale: s, dance: !!o.dance, moving: !!o.moving, walk: t * 8, noSeason: true, shadow: false });
    c.restore();
    // a crown of light and the name
    var ny = y - (o.z || 0) - 66 * s;
    c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.font = '800 ' + Math.round(10 + s * 3.2) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    var lab = '👑 ' + (show.by || 'The owner'); c.lineWidth = 7; c.strokeStyle = OL; c.strokeText(lab, x, ny); c.fillStyle = '#ffd166'; c.fillText(lab, x, ny); c.restore();
  }
  function hexA(h, a) { var n = parseInt(String(h).replace('#', '').slice(0, 6), 16); if (isNaN(n)) return 'rgba(255,79,216,' + a + ')'; return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

  // ================================================================ update (every frame, from the world)
  S.update = function (A0, dt) {
    if (!show) return; api = A0;
    t = (now() - show.at) / 1000;
    if (t >= 300) { end(false); return; }
    var i = act(); if (i !== actIdx) { enter(i); actIdx = i; }
    var me = api.me(), A = ACTS[i], lt = t - A.at, len = ACTS[i + 1].at - A.at;
    if (ui.act) { var bi = ui.act.querySelector('.bar i'); if (bi) bi.style.transform = 'scaleX(' + Math.max(0, 1 - lt / len) + ')'; }
    // ---- INTRO
    if (A.id === 'intro') {
      if (lt > 6.6 && lt < 9.6) { var n = 3 - Math.floor((lt - 6.6)); if (ui.count) { ui.count.hidden = false; if (ui.count.textContent !== String(n)) { ui.count.textContent = String(n); music.hit(.5); } } }
      else if (ui.count) ui.count.hidden = true;
      if (lt > 6.2 && !A.u) { A.u = 1; untitle(); }
    }
    // ---- ARRIVAL: portal, descent, landing slam
    if (A.id === 'arrive') { if (lt > 8.2 && !A.slam) { A.slam = 1; api.shake(14, 1.2); burst(anchor.x, anchor.y, 'dust', 40); burst(anchor.x, anchor.y, 'dirt', 50); burst(anchor.x, anchor.y - 60, 'spark', 40); music.hit(1); } }
    // ---- UPRISING
    if (A.id === 'uprise') {
      gims.forEach(function (g) {
        var gt = lt - g.open;
        if (gt >= 0 && !g.burst) { g.burst = 1; burst(g.hx, g.hy, 'dirt', 14); burst(g.hx, g.hy, 'dust', 6); api.shake(4, .3); }
        if (gt > .8 && !g.out) { g.out = 1; burst(g.hx, g.hy, 'dirt', 6); }
        if (g.out) { var a = g.a0 + (lt - g.open) * g.spin, r = g.r * (1 + .08 * Math.sin(lt * 2 + g.seed)); g.x = anchor.x + Math.cos(a) * r; g.y = anchor.y + 60 + Math.sin(a) * r * .55; g.dir = Math.sin(a) > 0 ? 2 : 1; }
        if (lt > 46 && !g.dive) { g.dive = 1; }
      });
      if (Math.floor(lt / 3) !== Math.floor((lt - dt) / 3) && lt > 3 && lt < 44) { api.shake(6, .4); A.rings = (A.rings || []).concat([{ t0: lt, x: anchor.x + 250, y: anchor.y + 10 }]); music.hit(.7); }
    }
    // ---- SCROLL STORM
    if (A.id === 'storm') {
      if (lt < 36) { A.acc = (A.acc || 0) + dt * 7; while (A.acc > 1) { A.acc--; var sx = me.x + rnd(-620, 620), sy = me.y + rnd(-380, 420); scrolls.push({ x: sx, y: sy, z: rnd(650, 1000), vz: 0, rot: rnd(0, 6), vr: rnd(-4, 4), life: 8, landed: 0 }); } }
      scrolls.forEach(function (s) { if (s.z > 0) { s.vz -= 1500 * dt; s.z += s.vz * dt; s.rot += s.vr * dt; if (s.z <= 0) { s.z = 0; s.landed = t; s.vr = 0; burst(s.x, s.y, 'spark', 6); } } else { s.life -= dt; if (!s.taken && Math.hypot(s.x - me.x, s.y - me.y) < 56) { s.taken = t; s.life = .35; got++; if (ui.got) { ui.got.classList.add('on'); ui.got.textContent = '📜 ' + got + ' grabbed'; } burst(s.x, s.y - 20, 'coin', 6); if (SC.sfx) SC.sfx('coins'); } } });
      scrolls = scrolls.filter(function (s) { return s.life > 0; });
    } else if (ui.got && A.id !== 'storm' && got && ui.got.classList.contains('on') && A.id === 'disco') ui.got.classList.remove('on');
    // ---- METEORS
    if (A.id === 'meteor') {
      if (lt < 37) { A.acc = (A.acc || 0) + dt * (1.2 + lt * .06); while (A.acc > 1) { A.acc--; var tx = me.x + rnd(-560, 560), ty = me.y + rnd(-320, 360); meteors.push({ tx: tx, ty: ty, sx: tx + rnd(-700, -300), sz: 1100, p: 0, sp: rnd(.9, 1.3), s: rnd(.8, 1.4) }); } }
      meteors.forEach(function (m) { m.p += dt * m.sp; if (m.p >= 1 && !m.hit) { m.hit = 1; craters.push({ x: m.tx, y: m.ty, t0: t, s: m.s }); burst(m.tx, m.ty, 'ember', 26); burst(m.tx, m.ty, 'dirt', 18); burst(m.tx, m.ty, 'dust', 10); var d = Math.hypot(m.tx - me.x, m.ty - me.y); api.shake(Math.max(3, 16 - d / 50), .5); music.hit(.8); } });
      meteors = meteors.filter(function (m) { return !m.hit; });
    }
    // ---- GOLD
    if (A.id === 'gold') { if (Math.random() < dt * 8) burst(anchor.x + rnd(-40, 40), anchor.y - 200, 'coin', 3); }
    // ---- FINALE fireworks
    if (A.id === 'finale') {
      var rate = lt < 8 ? 1.2 : lt < 30 ? 3.5 : lt < 36 ? 9 : 0;
      if (Math.random() < dt * rate) rockets.push({ x: me.x + rnd(-600, 600), y: me.y + rnd(0, 380), z: 0, vz: rnd(560, 720), t: 0, bits: [], col: pick(['255,209,102', '255,79,216', '76,201,240', '43,213,118', '255,107,61', '199,125,255', '255,255,255']), kind: pick(['peony', 'ring', 'willow']) });
      if (lt > 31 && !A.conf) { A.conf = 1; burst(me.x, me.y - 40, 'conf', 260); api.shake(10, .8); music.hit(1); }
      if (lt > 33.5 && !A.thx) { A.thx = 1; title('THANK YOU FOR COMING', 'ADMIN ABUSE', 'You won ' + fmt(paidTotal) + ' Scrolls in this show.'); }
    }
    rockets.forEach(function (r) {
      r.t += dt;
      if (!r.b) { r.z += r.vz * dt; r.vz -= 380 * dt; if (r.vz < 140) { r.b = 1; r.t = 0; music.pop(); var n2 = r.kind === 'ring' ? 48 : 80; for (var k = 0; k < n2; k++) { var a = k / n2 * TAU, sp = r.kind === 'ring' ? 300 : rnd(120, 380); r.bits.push({ x: r.x, y: r.y - r.z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: r.kind === 'willow' ? rnd(1.8, 2.6) : rnd(1.1, 1.7), tr: [] }); } } }
      else r.bits.forEach(function (b) { b.life -= dt; b.vy += (r.kind === 'willow' ? 170 : 110) * dt; b.vx *= .975; b.vy *= .975; b.x += b.vx * dt; b.y += b.vy * dt; b.tr.push([b.x, b.y]); if (b.tr.length > 6) b.tr.shift(); });
    });
    rockets = rockets.filter(function (r) { return !r.b || r.t < 2.8; });
    stepParts(dt);
    music.tick();
  };
  function enter(i) {
    var A = ACTS[i], me = api.me(); anchor = { x: me.x, y: me.y };
    actCard(i);
    if (A.id === 'intro') { bars(true); title('LIVE · HOSTED BY ' + String(show.by || 'THE OWNER').toUpperCase(), 'ADMIN ABUSE', 'Five minutes. Everyone wins.'); }
    if (A.id !== 'intro' && A.id !== 'finale') untitle();
    if (ui.count) ui.count.hidden = true;
    if (A.id === 'arrive') { bars(false); }
    if (A.id === 'uprise') {
      gims = []; var rings = [[8, 150], [12, 250], [16, 350]], n = 0;
      rings.forEach(function (r, ri) { for (var j = 0; j < r[0]; j++) { var a = j / r[0] * TAU + ri * .5; gims.push({ hx: anchor.x + Math.cos(a) * r[1], hy: anchor.y + 60 + Math.sin(a) * r[1] * .55, open: 1.5 + ri * 1.2 + j * .07, a0: a, r: r[1], spin: (ri % 2 ? -1 : 1) * (.35 + ri * .08), seed: Math.random() * 10, look: { skin: Math.random() < .2 ? 'cat' : 'gim', body: pick(LOOKS.body), hat: pick(LOOKS.hat), acc: pick(LOOKS.acc) }, id: n++ }); } });
      api.shake(10, 1.4); music.hit(1);
    }
    if (A.id === 'storm') { got = 0; }
    if (A.id === 'finale') { bars(true); }
    if (A.id === 'end') { bars(false); }
    music.section(A.id);
  }

  // ================================================================ drawing hooks
  // Under the players: cracks, holes, craters, scroll shadows, the disco floor, rings.
  S.ground = function (c) {
    if (!show || !anchor) return; var A = ACTS[actIdx] || ACTS[0], lt = t - A.at, me = api.me();
    var dim = A.id === 'disco' ? .62 * Math.min(1, lt / 3) * (lt > 43 ? Math.max(0, (45 - lt) / 2) : 1) : A.id === 'finale' ? Math.min(.55, lt / 3) * (lt > 36 ? Math.max(0, (40 - lt) / 4) : 1) : 0;
    if (dim > 0) { c.fillStyle = 'rgba(8,3,24,' + dim + ')'; c.fillRect(me.x - 3000, me.y - 2000, 6000, 4000); }
    if (A.id === 'uprise') {
      var p = Math.min(1, lt / 1.6), fade = lt > 47 ? Math.max(0, 1 - (lt - 47) / 3) : 1;
      c.save(); c.globalAlpha = fade; c.lineCap = 'round'; c.lineJoin = 'round';
      if (!A.cracks) { A.cracks = []; for (var i = 0; i < 16; i++) { var a = i / 16 * TAU + rnd(-.2, .2), pts = [[0, 0]], x = 0, y = 0, ang = a, len = rnd(200, 460); while (Math.hypot(x, y) < len) { ang += rnd(-.5, .5); x += Math.cos(ang) * rnd(16, 28); y += Math.sin(ang) * rnd(8, 16); pts.push([x, y]); } A.cracks.push(pts); } }
      A.cracks.forEach(function (pts) { var n = Math.max(2, Math.floor(pts.length * p)); c.beginPath(); for (var j = 0; j < n; j++) c[j ? 'lineTo' : 'moveTo'](anchor.x + pts[j][0], anchor.y + 60 + pts[j][1]); c.strokeStyle = 'rgba(255,150,60,.45)'; c.lineWidth = 9; c.stroke(); c.strokeStyle = OL; c.lineWidth = 4; c.stroke(); });
      if (lt < 5) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 * (1 - lt / 5); c.drawImage(soft('rgba(255,140,50,1)'), anchor.x - 320, anchor.y + 60 - 180, 640, 360); }
      c.restore();
      gims.forEach(function (g) { var gt = lt - g.open; if (gt < -.3) return; var o = gt < 0 ? ease((gt + .3) / .3) : lt > 48 ? Math.max(0, 1 - (lt - 48) / 1.5) : 1; if (o <= 0) return; c.save(); c.globalAlpha = 1; var rx = 30 * o, ry = 13 * o; c.fillStyle = '#6b4220'; c.beginPath(); c.ellipse(g.hx, g.hy + 3, rx + 10, ry + 7, 0, 0, TAU); c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); var hg = c.createRadialGradient(g.hx, g.hy, 0, g.hx, g.hy, rx); hg.addColorStop(0, '#05030a'); hg.addColorStop(1, '#2a1a10'); c.fillStyle = hg; c.beginPath(); c.ellipse(g.hx, g.hy, rx, ry, 0, 0, TAU); c.fill(); c.stroke(); if (gt > -.3 && gt < 1) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = .6 * (1 - Math.max(0, gt)); c.drawImage(soft('rgba(255,170,80,1)'), g.hx - 40, g.hy - 20, 80, 40); } c.restore(); });
      (A.rings || []).forEach(function (r) { var q = (lt - r.t0) / 1.2; if (q < 0 || q > 1) return; c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(199,125,255,' + (1 - q) * .8 + ')'; c.lineWidth = 20 * (1 - q) + 2; c.beginPath(); c.ellipse(r.x, r.y, 520 * ease(q), 300 * ease(q), 0, 0, TAU); c.stroke(); c.restore(); });
    }
    if (A.id === 'arrive' && lt > 8.2 && lt < 10.5) { var q2 = (lt - 8.2) / 2.3; c.save(); c.globalCompositeOperation = 'lighter'; for (var k = 0; k < 3; k++) { var qq = Math.max(0, q2 - k * .1); c.strokeStyle = 'rgba(255,240,200,' + (1 - qq) * (.8 - k * .2) + ')'; c.lineWidth = 26 - k * 7; c.beginPath(); c.ellipse(anchor.x + 250, anchor.y + 10, 1100 * ease(qq), 640 * ease(qq), 0, 0, TAU); c.stroke(); } c.restore(); }
    if (A.id === 'storm') scrolls.forEach(function (s) { if (s.z > 0) { var k2 = 1 - Math.min(1, s.z / 1000); c.fillStyle = 'rgba(8,4,22,' + (.12 + .3 * k2) + ')'; c.beginPath(); c.ellipse(s.x, s.y + 6, 14 + 22 * k2, 6 + 8 * k2, 0, 0, TAU); c.fill(); } });
    if (A.id === 'disco') {
      var dq = Math.min(1, lt / 2) * (lt > 43 ? Math.max(0, (45 - lt) / 2) : 1), T0 = 64, beat = Math.floor(t * 2);
      c.save(); c.globalCompositeOperation = 'lighter';
      for (var gx = -9; gx <= 9; gx++) for (var gy = -6; gy <= 6; gy++) { var cx = Math.floor(me.x / T0) * T0 + gx * T0, cy = Math.floor(me.y / T0) * T0 + gy * T0, h = (gx * 7 + gy * 13 + beat * 5 + 1000) % 6; c.globalAlpha = .22 * dq; c.fillStyle = ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff', '#ff6b3d', '#2bd576'][h]; c.fillRect(cx + 4, cy + 4, T0 - 8, T0 - 8); }
      c.restore();
    }
    if (A.id === 'meteor' || (A.id === 'gold' && lt < 4)) { var cr = craterSprite(); craters.forEach(function (k3) { var age = t - k3.t0, f = A.id === 'gold' ? Math.max(0, 1 - lt / 4) : 1; c.save(); c.globalAlpha = f; c.drawImage(cr, k3.x - 80 * k3.s, k3.y - 80 * k3.s, 160 * k3.s, 160 * k3.s); if (age < 1) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - age) * f; c.strokeStyle = 'rgba(255,180,90,1)'; c.lineWidth = 14 * (1 - age); c.beginPath(); c.ellipse(k3.x, k3.y, 260 * ease(age) * k3.s, 140 * ease(age) * k3.s, 0, 0, TAU); c.stroke(); } c.restore(); }); }
  };
  // Standing things, sorted with the players by their feet.
  S.ents = function (list) {
    if (!show || !anchor) return; var A = ACTS[actIdx] || ACTS[0], lt = t - A.at, me = api.me();
    function push(y, fn) { list.push({ __show: 1, y: y, draw: fn }); }
    var gx = anchor.x + 250, gy = anchor.y + 10;
    if (A.id === 'arrive' && lt > 3.2) { var d = ease((lt - 3.2) / 5), z = (1 - d) * 1200; push(gy, function (c) { giant(c, gx, gy, 4.2, { z: z, dance: lt > 11, alpha: Math.min(1, (lt - 3.2) / 1.5) }); }); }
    if (A.id === 'uprise') { push(gy, function (c) { giant(c, gx, gy, 4.2, { dance: Math.floor(lt / 3) % 2 === 0 }); }); gims.forEach(function (g) { var gt = lt - g.open; if (gt < 0) return; var rising = !g.out, sink = rising ? (1 - backOut(gt / .8)) * 64 : 0; push(g.out ? g.y : g.hy, function (c) { var A2 = SC.art; if (!A2) return; c.save(); if (rising) { c.beginPath(); c.rect(g.hx - 70, g.hy - 200, 140, 200); c.ellipse(g.hx, g.hy, 30, 13, 0, 0, Math.PI); c.clip(); } A2.drawGim(c, g.out ? g.x : g.hx, (g.out ? g.y : g.hy) + sink, g.look, { t: t + g.seed, dir: g.dir || 0, moving: g.out, walk: t * 12, dance: g.out && Math.sin(t * 1.5 + g.seed) > .3, noSeason: true }); c.restore(); }); }); }
    if (A.id === 'storm') { var bob = Math.sin(t * 1.4) * 18, out = lt > 37 ? ease((lt - 37) / 3) : 0; push(me.y + 500, function (c) { giant(c, me.x + 260, me.y - 40, 3.4, { z: 250 + bob + out * 900, moving: true }); }); scrolls.forEach(function (s) { push(s.y, function (c) { var sp = scrollSprite(), sc = .9 + (s.z ? .2 : 0), a = s.taken ? Math.max(0, 1 - (t - s.taken) / .35) : 1, y = s.y - s.z - 18 - (s.taken ? (t - s.taken) * 90 : 0); if (s.z === 0 && !s.taken) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55 + .25 * Math.sin(t * 5 + s.x); c.drawImage(glow('rgba(255,210,110,1)'), s.x - 44, y - 30, 88, 60); c.restore(); } c.save(); c.globalAlpha = a; c.translate(s.x, y); c.rotate(s.rot); c.drawImage(sp, -48 * sc * .62, -48 * sc * .62, 96 * sc * .62, 96 * sc * .62); c.restore(); }); }); }
    if (A.id === 'disco') { var dj = Math.min(1, lt / 1.5) * (lt > 43 ? Math.max(0, (45 - lt) / 2) : 1); push(gy, function (c) { booth(c, gx, gy + 24, dj); giant(c, gx, gy, 3.8 * dj + .01, { dance: true, alpha: dj }); }); push(me.y + 600, function (c) { ball(c, me, lt); }); }
    if (A.id === 'meteor') { push(gy, function (c) { giant(c, gx, gy, 4.2, { dance: false }); }); }
    if (A.id === 'gold') { push(gy, function (c) { throne(c, gx, gy, 4.2); giant(c, gx, gy - 10, 3.9, { dance: Math.sin(lt) > .6 }); }); }
    if (A.id === 'finale') { var up = lt > 26 ? ease((lt - 26) / 6) : 0; push(me.y + 600, function (c) { giant(c, me.x + 200, me.y - 60, 4.4 * (1 - up * .6), { z: 180 + up * 1300, dance: lt < 26, alpha: 1 - up * .8 }); }); }
  };
  // Over the world: the portal, light shafts, meteors, the mirror ball's lasers, fireworks.
  S.world = function (c) {
    if (!show || !anchor) return; var A = ACTS[actIdx] || ACTS[0], lt = t - A.at, me = api.me();
    drawParts(c);
    if (A.id === 'arrive') {
      var px = anchor.x + 250, py = anchor.y + 10 - 460, o = Math.min(1, lt / 2.4) * (lt > 30 ? Math.max(0, 1 - (lt - 30) / 4) : 1);
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = o;
      c.drawImage(soft('rgba(160,80,255,1)'), px - 380, py - 220, 760, 440);
      for (var k = 0; k < 5; k++) { c.save(); c.translate(px, py); c.scale(1, .42); c.rotate(t * (k % 2 ? -1.1 : .8) + k); c.strokeStyle = ['rgba(255,255,255,.85)', 'rgba(199,125,255,.9)', 'rgba(79,255,224,.7)', 'rgba(255,79,216,.8)', 'rgba(255,209,102,.7)'][k]; c.lineWidth = 6 - k * .6; c.beginPath(); c.arc(0, 0, 140 + k * 38, 0, TAU * .78); c.stroke(); c.restore(); }
      c.drawImage(glow('rgba(255,255,255,1)'), px - 90, py - 40, 180, 80);
      if (lt > 2 && lt < 10) { var lg = c.createLinearGradient(0, py, 0, anchor.y); lg.addColorStop(0, 'rgba(220,180,255,.65)'); lg.addColorStop(1, 'rgba(220,180,255,0)'); c.fillStyle = lg; c.fillRect(px - 110, py, 220, anchor.y - py); }
      if (Math.random() < .3) { var a = Math.random() * TAU, len = rnd(200, 420); bolt(c, px, py, px + Math.cos(a) * len, py + Math.sin(a) * len * .5); }
      c.restore();
    }
    if (A.id === 'meteor') {
      c.save(); c.globalCompositeOperation = 'lighter'; var rock = rockSprite();
      meteors.forEach(function (m) { var e = m.p * m.p, x = m.sx + (m.tx - m.sx) * e, z = m.sz * (1 - e), y = m.ty - z; for (var j = 1; j < 9; j++) { var e2 = Math.max(0, (m.p - j * .025)), e3 = e2 * e2; var tx = m.sx + (m.tx - m.sx) * e3, ty = m.ty - m.sz * (1 - e3); c.globalAlpha = .55 * (1 - j / 9); c.drawImage(glow('rgba(255,120,30,1)'), tx - 40 * m.s, ty - 40 * m.s, 80 * m.s, 80 * m.s); } c.globalAlpha = 1; c.drawImage(glow('rgba(255,200,90,1)'), x - 60 * m.s, y - 60 * m.s, 120 * m.s, 120 * m.s); c.globalCompositeOperation = 'source-over'; c.drawImage(rock, x - 22 * m.s, y - 22 * m.s, 44 * m.s, 44 * m.s); c.globalCompositeOperation = 'lighter'; if (Math.random() < .5) add({ k: 'ember', x: x, y: m.ty, z: z, vx: rnd(-60, 60), vy: rnd(-20, 20), vz: rnd(-50, 120), life: .6, s: rnd(8, 16), col: 'rgba(255,150,40,1)' }); });
      c.restore();
    }
    if (A.id === 'disco') {
      var q = Math.min(1, lt / 3) * (lt > 43 ? Math.max(0, (45 - lt) / 2) : 1), bx = me.x, by = me.y - 330 + (1 - Math.min(1, lt / 3)) * -400;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (var b = 0; b < 10; b++) { var an = t * (b % 2 ? -.8 : .7) + b / 10 * TAU, ex = bx + Math.cos(an) * 700, ey = me.y + Math.sin(an) * 380, col = ['255,79,216', '79,255,224', '255,225,79', '123,92,255', '43,213,118'][b % 5]; var g = c.createLinearGradient(bx, by, ex, ey); g.addColorStop(0, 'rgba(' + col + ',' + .6 * q + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); c.fillStyle = g; var nx = -(ey - by), ny = ex - bx, l = Math.hypot(nx, ny) || 1; c.beginPath(); c.moveTo(bx, by); c.lineTo(ex + nx / l * 46, ey + ny / l * 46); c.lineTo(ex - nx / l * 46, ey - ny / l * 46); c.closePath(); c.fill(); c.globalAlpha = q; c.drawImage(glow('rgba(' + col + ',1)'), ex - 50, ey - 25, 100, 50); c.globalAlpha = 1; }
      for (var d2 = 0; d2 < 60; d2++) { var aa = d2 * 2.39 + t * .6, rr = 100 + (d2 * 37) % 600; c.globalAlpha = .7 * q * (.5 + .5 * Math.sin(t * 6 + d2)); c.drawImage(glow('rgba(255,255,255,1)'), bx + Math.cos(aa) * rr - 6, me.y + Math.sin(aa) * rr * .55 - 6, 12, 12); }
      c.restore();
    }
    // fireworks
    c.save(); c.globalCompositeOperation = 'lighter';
    rockets.forEach(function (r) {
      if (!r.b) { c.globalAlpha = 1; c.drawImage(glow('rgba(255,230,180,1)'), r.x - 10, r.y - r.z - 10, 20, 20); c.strokeStyle = 'rgba(255,220,160,.7)'; c.lineWidth = 3; c.beginPath(); c.moveTo(r.x, r.y - r.z); c.lineTo(r.x + rnd(-2, 2), r.y - r.z + 50); c.stroke(); return; }
      if (r.t < .25) { c.globalAlpha = 1 - r.t / .25; c.drawImage(glow('rgba(' + r.col + ',1)'), r.bits[0].x - 200, r.bits[0].y - 200, 400, 400); }
      r.bits.forEach(function (b) { if (b.life <= 0) return; var a = Math.min(1, b.life); c.globalAlpha = a; c.strokeStyle = 'rgba(' + r.col + ',' + a * .6 + ')'; c.lineWidth = 3; c.beginPath(); b.tr.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.stroke(); c.drawImage(glow('rgba(' + r.col + ',1)'), b.x - 9, b.y - 9, 18, 18); });
    });
    c.restore();
  };
  // Over the whole screen: colour grade, flashes.
  S.screen = function (c, VW, VH) {
    if (!show || !anchor) return; var A = ACTS[actIdx] || ACTS[0], lt = t - A.at;
    c.save();
    if (A.id === 'intro') { c.fillStyle = 'rgba(8,2,20,' + Math.min(.55, lt / 2) + ')'; c.fillRect(0, 0, VW, VH); }
    if (A.id === 'arrive') { var dk = lt < 2 ? .55 - lt * .1 : lt < 30 ? .35 : Math.max(0, .35 - (lt - 30) / 10); c.fillStyle = 'rgba(20,6,40,' + dk + ')'; c.fillRect(0, 0, VW, VH); if (lt > 8.2 && lt < 8.8) { c.fillStyle = 'rgba(255,255,255,' + (1 - (lt - 8.2) / .6) * .8 + ')'; c.fillRect(0, 0, VW, VH); } }
    if (A.id === 'meteor') { var mq = Math.min(1, lt / 3) * (lt > 37 ? Math.max(0, (40 - lt) / 3) : 1); c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(255,' + Math.round(170 + 30 * Math.sin(t * 3)) + ',140,' + .6 * mq + ')'; c.fillRect(0, 0, VW, VH); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(80,10,0,' + .18 * mq + ')'; c.fillRect(0, 0, VW, VH); }
    if (A.id === 'gold') { var gq = Math.min(1, lt / 2) * (lt > 37 ? Math.max(0, (40 - lt) / 3) : 1); c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(255,183,3,' + .65 * gq + ')'; c.fillRect(0, 0, VW, VH); c.globalCompositeOperation = 'lighter'; for (var i = 0; i < 40; i++) { var sx = (i * 197 + t * 40 * (1 + i % 3)) % VW, sy = (i * 131 + t * 80 * (1 + i % 2)) % VH; c.globalAlpha = gq * (.4 + .6 * Math.abs(Math.sin(t * 3 + i))); c.drawImage(glow('rgba(255,214,120,1)'), sx - 6, sy - 6, 12, 12); } }
    if (A.id === 'finale') { if (lt > 31 && lt < 31.6) { c.fillStyle = 'rgba(255,255,255,' + (1 - (lt - 31) / .6) + ')'; c.fillRect(0, 0, VW, VH); } }
    c.restore();
  };
  function bolt(c, x0, y0, x1, y1) { var pts = [[x0, y0]]; for (var i = 1; i < 8; i++) { var k = i / 8; pts.push([x0 + (x1 - x0) * k + rnd(-26, 26), y0 + (y1 - y0) * k + rnd(-26, 26)]); } pts.push([x1, y1]); [[12, 'rgba(199,125,255,.35)'], [4, 'rgba(255,255,255,.95)']].forEach(function (s) { c.strokeStyle = s[1]; c.lineWidth = s[0]; c.beginPath(); pts.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.stroke(); }); }
  function booth(c, x, y, k) {
    if (k < .05) return; c.save(); c.translate(x, y); c.scale(k, k);
    c.fillStyle = 'rgba(8,4,22,.35)'; c.beginPath(); c.ellipse(0, 6, 190, 30, 0, 0, TAU); c.fill();
    c.fillStyle = '#2b2250'; c.beginPath(); c.roundRect ? c.roundRect(-170, -70, 340, 76, 16) : c.rect(-170, -70, 340, 76); c.fill(); c.strokeStyle = OL; c.lineWidth = 5; c.stroke();
    for (var i = 0; i < 10; i++) { var h = 10 + Math.abs(Math.sin(t * 8 + i)) * 34; c.fillStyle = ['#ff4fd8', '#4fffe0', '#ffe14f'][i % 3]; c.fillRect(-150 + i * 30, -12 - h, 20, h); }
    c.fillStyle = '#3d3470'; c.fillRect(-180, -86, 360, 20); c.strokeRect(-180, -86, 360, 20);
    [-1, 1].forEach(function (s) { c.save(); c.translate(s * 100, -90); c.scale(1, .38); c.rotate(t * 5 * s); c.fillStyle = '#111'; c.beginPath(); c.arc(0, 0, 44, 0, TAU); c.fill(); c.strokeStyle = OL; c.lineWidth = 4; c.stroke(); c.fillStyle = '#ff4fd8'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.restore(); });
    c.restore();
  }
  function ball(c, me, lt) {
    var drop = Math.min(1, lt / 3) * (lt > 43 ? Math.max(0, (45 - lt) / 2) : 1); if (drop <= 0) return;
    var x = me.x, top = me.y - 760, by = me.y - 330 + (1 - Math.min(1, lt / 3)) * -400, R = 46;
    c.save(); c.globalAlpha = drop;
    for (var y = top, i = 0; y < by - R; y += 7, i++) { c.strokeStyle = OL; c.lineWidth = 4.5; c.beginPath(); if (i % 2) c.ellipse(x, y + 3.5, 3, 4, 0, 0, TAU); else { c.moveTo(x, y); c.lineTo(x, y + 7); } c.stroke(); c.strokeStyle = '#e0a83a'; c.lineWidth = 2; c.stroke(); }
    c.save(); c.translate(x, by); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = '#9aa3b5'; c.fill(); c.clip();
    for (var r = -R; r < R; r += 9) for (var col = -R; col < R; col += 9) { var sh = (Math.sin((col + t * 70) * .16 + r * .3) + 1) / 2; c.fillStyle = 'rgb(' + Math.round(150 + sh * 105) + ',' + Math.round(160 + sh * 95) + ',' + Math.round(190 + sh * 65) + ')'; c.fillRect(col + ((t * 50) % 9) + .5, r + .5, 8, 8); }
    c.restore(); c.beginPath(); c.arc(x, by, R, 0, TAU); c.strokeStyle = OL; c.lineWidth = 4; c.stroke();
    c.globalCompositeOperation = 'lighter'; c.drawImage(glow('rgba(255,255,255,1)'), x - 30, by - 36, 26, 26);
    c.restore();
  }
  function throne(c, x, y, s) {
    var w = 26 * s, h = 70 * s; c.fillStyle = 'rgba(8,4,22,.35)'; c.beginPath(); c.ellipse(x, y + 4, w * 1.3, 8 * s, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h * .8); c.quadraticCurveTo(x - w, y - h * 1.15, x, y - h * 1.22); c.quadraticCurveTo(x + w, y - h * 1.15, x + w, y - h * .8); c.lineTo(x + w, y); c.closePath();
    var g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, '#b8822a'); g.addColorStop(.4, '#ffe08a'); g.addColorStop(1, '#a8741c'); c.fillStyle = g; c.fill(); c.strokeStyle = OL; c.lineWidth = 5; c.stroke();
    c.fillStyle = '#a61e3e'; c.beginPath(); c.roundRect ? c.roundRect(x - w * .7, y - h * .96, w * 1.4, h * .76, 14) : c.rect(x - w * .7, y - h * .96, w * 1.4, h * .76); c.fill(); c.stroke();
    [[-w, -h * .82], [w, -h * .82], [0, -h * 1.22]].forEach(function (q) { c.beginPath(); c.arc(x + q[0], y + q[1], 10, 0, TAU); c.fillStyle = '#4cc9f0'; c.fill(); c.strokeStyle = OL; c.lineWidth = 3; c.stroke(); });
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .5 + .3 * Math.sin(t * 3); c.drawImage(soft('rgba(255,210,90,1)'), x - w * 3, y - h * 1.6, w * 6, h * 1.8); c.restore();
  }

  // ================================================================ soundtrack: a step sequencer, one section per act
  var music = (function () {
    var ac = null, out = null, timer = null, nextStep = 0, step = 0, sec = 'intro', muted = false, BPM = 124;
    try { muted = localStorage.getItem('sh_casino_mute') === '1' || localStorage.getItem('sh_show_mute') === '1'; } catch (e) {}
    function ctx() { if (ac) return ac; try { var A = window.AudioContext || window.webkitAudioContext; ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .42; var comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination); } catch (e) { ac = null; } return ac; }
    var noiseBuf = null; function noise() { if (noiseBuf) return noiseBuf; var len = ac.sampleRate, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return (noiseBuf = b); }
    function env(g, t0, a, peak, dec) { g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(.0001, t0 + a + dec); }
    function kick(t0, v) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + .16); env(g, t0, .004, v || .9, .32); o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + .4); }
    function snare(t0, v) { var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise(); f.type = 'bandpass'; f.frequency.value = 1900; env(g, t0, .002, v || .45, .16); s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .25); }
    function hat(t0, v) { var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise(); f.type = 'highpass'; f.frequency.value = 7500; env(g, t0, .001, v || .16, .05); s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .08); }
    function tone(t0, f, dur, type, v, cut) { var o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); o.type = type; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = cut || 2400; env(g, t0, .01, v, dur); o.connect(lp); lp.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + .05); }
    // A minor – F – C – G, one bar each
    var ROOTS = [55, 43.65, 65.41, 49], CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [261.6, 329.6, 392], [196, 246.9, 293.7]];
    var STYLE = {
      intro: { k: [0, 8], s: [], h: [], bass: 0, arp: 0, pad: 1, cut: 700 },
      arrive: { k: [0, 4, 8, 12], s: [], h: [2, 6, 10, 14], bass: 1, arp: 0, pad: 1, cut: 1400 },
      uprise: { k: [0, 4, 8, 12], s: [4, 12], h: [2, 6, 10, 14], bass: 1, arp: 1, pad: 1, cut: 2600 },
      storm: { k: [0, 4, 8, 12], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], bass: 1, arp: 1, pad: 1, cut: 3200 },
      disco: { k: [0, 4, 8, 12], s: [4, 12], h: [2, 6, 10, 14, 3, 7, 11, 15], bass: 2, arp: 1, pad: 0, cut: 4200 },
      meteor: { k: [0, 3, 6, 8, 11, 14], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], bass: 2, arp: 2, pad: 1, cut: 3000 },
      gold: { k: [0, 4, 8, 12], s: [4, 12], h: [2, 6, 10, 14], bass: 1, arp: 1, pad: 1, cut: 5000 },
      finale: { k: [0, 4, 8, 12], s: [4, 12, 14], h: [0, 2, 4, 6, 8, 10, 12, 14], bass: 2, arp: 2, pad: 1, cut: 6000 },
      end: { k: [], s: [], h: [], bass: 0, arp: 0, pad: 0, cut: 400 }
    };
    function schedule(t0, st) {
      var S2 = STYLE[sec] || STYLE.intro, i = st % 16, bar = Math.floor(st / 16) % 4;
      if (S2.k.indexOf(i) >= 0) kick(t0);
      if (S2.s.indexOf(i) >= 0) snare(t0);
      if (S2.h.indexOf(i) >= 0) hat(t0, i % 4 === 2 ? .2 : .12);
      if (S2.bass && (S2.bass === 2 ? i % 2 === 0 : i % 4 === 0)) tone(t0, ROOTS[bar] * (S2.bass === 2 && i % 4 === 2 ? 2 : 1), .2, 'sawtooth', .22, 600);
      if (S2.arp && i % (S2.arp === 2 ? 1 : 2) === 0) tone(t0, CHORDS[bar][(i / (S2.arp === 2 ? 1 : 2)) % 3] * 2, .14, 'square', .055, S2.cut);
      if (S2.pad && i === 0) CHORDS[bar].forEach(function (f) { tone(t0, f, 2, 'triangle', .07, S2.cut); });
    }
    return {
      start: function () { if (!ctx()) return; if (ac.resume) ac.resume(); var spb = 60 / BPM / 4; step = Math.max(0, Math.floor(t / spb)); nextStep = ac.currentTime + .05; if (timer) clearInterval(timer); timer = setInterval(function () { if (!ac) return; while (nextStep < ac.currentTime + .12) { schedule(nextStep, step); nextStep += spb; step++; } }, 25); },
      stop: function () { if (timer) clearInterval(timer); timer = null; if (out && ac) { try { out.gain.setTargetAtTime(.0001, ac.currentTime, .3); } catch (e) {} } setTimeout(function () { try { ac && ac.close(); } catch (e) {} ac = null; noiseBuf = null; }, 1500); },
      section: function (s) { sec = s; },
      tick: function () {},
      hit: function (v) { if (!ac || muted) return; var t0 = ac.currentTime; kick(t0, v || .8); var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise(); f.type = 'lowpass'; f.frequency.value = 900; env(g, t0, .005, (v || .8) * .5, .6); s.connect(f); f.connect(g); g.connect(out); s.start(t0); s.stop(t0 + .7); },
      pop: function () { if (!ac || muted) return; snare(ac.currentTime, .25); },
      muted: function () { return muted; },
      toggle: function () { muted = !muted; try { localStorage.setItem('sh_show_mute', muted ? '1' : '0'); } catch (e) {} if (out) out.gain.value = muted ? 0 : .42; if (!muted && !ac) this.start(); }
    };
  })();
})();
