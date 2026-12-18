/* THE SWITCH: the New Casino Reveal, a five minute live event in the old casino.
   The owner arms a time in the admin panel (/api/casino-reveal). Every player in the old casino sees a
   countdown, then at that exact moment, on the server's clock, the same show plays on every screen.
   Late arrivals join wherever the show has got to.

   Built like the big game live events: an omen (the core under the floor), a job for the crowd
   (everyone charging it together, counted live by the server), a giant (the owner's Architect), a
   detonation that freezes and runs backwards into a vortex which eats the casino, the players and even
   the buttons, a ride through the void, a black hole, and the new casino.

     0:00  SIGNAL        the lights fail, alarms, the title
     0:25  THE CORE      the floor cracks open and the Casino Core rises out of it
     1:10  CHARGE IT     everyone taps to charge it; sparks fly from every player to the core
     1:50  THE ARCHITECT the owner's giant comes down the beam and projects the new casino's blueprints
     2:20  OVERLOAD      too much power: the core cracks, 3, 2, 1
     2:40  DETONATION    the blast throws everyone into the air, freezes, and runs backwards
     2:55  THE PULL      a vortex eats the casino piece by piece, then the buttons, then the players
     3:35  THE VOID      a ride through hyperspace, everyone flying together
     4:15  SINGULARITY   black, one point of light, silence
     4:40  THE SWITCH    it opens; white; on to the new casino (casino2 ?reveal=1, about 20 more seconds)

   /casino/?revealPreview=1 plays it for the owner only, without touching anyone else.
   Everything (pictures and music) is drawn and synthesised here; no files are downloaded. */
(function () {
  var SC = window.SC = window.SC || {};
  var R = SC.reveal = { on: false };
  var TAU = Math.PI * 2, skew = 0, armedAt = 0, started = false, pill = null, LEN = 300, OWNER = { by: '', look: null };
  function el(tag, css, html) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (html != null) e.innerHTML = html; return e; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(p) { p = cl(p, 0, 1); return p * p * (3 - 2 * p); }
  function easeIn(p) { p = cl(p, 0, 1); return p * p * p; }
  function easeOut(p) { p = cl(p, 0, 1); return 1 - Math.pow(1 - p, 3); }
  function backOut(p) { p = cl(p, 0, 1); var s = 1.7; return 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function seeded(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function win(a, b) { return t >= a && t < b; }
  function phase(a, b) { return cl((t - a) / (b - a), 0, 1); }
  function now() { return Date.now() + skew; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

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
        if (off >= LEN - 3) { location.replace('/casino2/?reveal=1'); return; }
        if (off >= -0.25) { R.start(Math.max(0, off)); return; }
      }
      countdown();
    }).catch(function () {});
  }
  function glass(css) { return 'color:#fff;font-family:Fredoka,system-ui,sans-serif;background:linear-gradient(135deg,rgba(255,255,255,.22),rgba(255,255,255,.06));background-color:rgba(30,16,60,.45);backdrop-filter:blur(18px) saturate(160%);-webkit-backdrop-filter:blur(18px) saturate(160%);border:1px solid rgba(255,255,255,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.6),0 12px 30px rgba(10,4,30,.4);' + (css || ''); }
  // a glass pill counting down during the last hour
  function countdown() {
    var left = armedAt ? armedAt - now() : 0;
    if (!armedAt || left > 3600000 || left <= 0) { if (pill) { pill.remove(); pill = null; } return; }
    if (!pill) {
      pill = el('div', glass('position:fixed;top:calc(64px + env(safe-area-inset-top,0px));left:50%;transform:translateX(-50%);z-index:9000;display:flex;align-items:center;gap:12px;padding:10px 18px 10px 12px;border-radius:22px;font-weight:600;font-size:15px;pointer-events:none'));
      pill.innerHTML = '<span style="display:grid;place-items:center;width:38px;height:38px;border-radius:12px;font-size:22px;background:radial-gradient(circle at 35% 30%,#fff,#4fd8ff 60%);box-shadow:0 0 18px #4fd8ff">⚡</span><span><b style="display:block;font-size:16px">THE SWITCH · live event</b><span class="rv-left" style="color:rgba(255,255,255,.85)"></span></span>';
      document.body.appendChild(pill);
    }
    var s = Math.ceil(left / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    pill.querySelector('.rv-left').textContent = 'Starts in ' + (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s % 60).slice(-2) + (s < 120 ? '. Stay in the casino.' : '');
  }
  setInterval(function () { if (!started) { countdown(); if (armedAt && now() >= armedAt - 250) R.start(Math.max(0, (now() - armedAt) / 1000)); } else if (armedAt && !R.preview) { var real = (now() - armedAt) / 1000; if (Math.abs(real - t) > 1.5) t = real; } }, 250);
  setInterval(poll, 5000); setTimeout(poll, 800);
  if (/[?&]revealPreview=1/.test(location.search)) fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) { if (s && s.canPreview) { if (s.len) LEN = s.len / 1000; setTimeout(function () { R.preview = true; R.start(0); }, 2500); } }).catch(function () {});

  // ================================================================ state
  var t = 0, api = null, cam0 = null, ui = {}, parts = [], sparks = [], bolts = [], snap = null, pieces = null, stars = null, relics = [], rings = [];
  var tap = { crowd: 0, on: 1, mine: 0, last: 0 }, flags = {}, shake = 0, W = 0, H = 0, u = 1, CX = 0, CY = 0, k = 1;
  var A = { SIGNAL: 0, CORE: 25, CHARGE: 70, ARCH: 110, OVER: 140, BOOM: 160, FREEZE: 163, PULL: 175, VOID: 215, SING: 255, SWITCH: 280, GO: 296 };

  R.start = function (offset) {
    if (started) return; started = true; R.on = true; t = offset || 0;
    if (pill) { pill.remove(); pill = null; }
    if (SC.reveal && SC.show && SC.show.stop) try { SC.show.stop(); } catch (e) {}
    buildUi(); music.start();
    if (!OWNER.look) fetch('/api/casino-reveal', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) { if (s) { if (s.by) OWNER.by = s.by; if (s.look) OWNER.look = s.look; } }).catch(function () {});
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onTap, true);
  };
  R.owner = OWNER;                       // who the Architect is (filled in from /api/casino-reveal)
  R.seek = function (s) { t = s; };      // used when filming a preview
  // the server's live tap count for the core (every player's taps)
  R.taps = function (m) {
    tap.crowd = m.n || 0; tap.on = Math.max(1, m.on || 1);
    if (!api || !win(A.CHARGE, A.ARCH)) return;
    (m.who || []).forEach(function (id) { var me = api.me(); if (id === me.id) return; var p = SC.dbg && SC.dbg.players && SC.dbg.players()[id]; if (p) { var s = toScreen(p.x, p.y - 20); fly(s[0], s[1], p.look && p.look.body); } });
  };
  function canTap() { return win(A.CHARGE + 1, A.ARCH - 2); }
  function doTap() {
    if (!canTap() || !api) return; var n = performance.now(); if (n - tap.last < 90) return; tap.last = n; tap.mine++;
    if (!R.preview && SC.netSend) SC.netSend({ t: 'rvtap' });
    var me = api.me(), s = toScreen(me.x, me.y - 20); fly(s[0], s[1], me.look && me.look.body, true); music.blip();
  }
  function onKey(e) { if (!R.on) return; if (canTap() && (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter')) { var tg = e.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return; e.preventDefault(); e.stopPropagation(); doTap(); } }
  function onTap(e) { if (!R.on || !canTap()) return; if (e.target && e.target.closest && e.target.closest('input,textarea,button,a,select,.sw-keep')) return; doTap(); }

  // ================================================================ the page around the canvas
  function buildUi() {
    var css = document.createElement('style'); css.textContent = [
      '.sw-bar{position:fixed;left:0;right:0;height:0;background:#000;z-index:9402;transition:height 1.2s cubic-bezier(.2,.8,.2,1);pointer-events:none}',
      '.sw-title{position:fixed;left:50%;top:46%;transform:translate(-50%,-50%) scale(.96);z-index:9403;text-align:center;color:#fff;pointer-events:none;opacity:0;transition:opacity .9s,transform 1.2s cubic-bezier(.2,1,.3,1);font-family:Fredoka,system-ui,sans-serif;width:min(92vw,1000px)}',
      '.sw-title.on{opacity:1;transform:translate(-50%,-50%) scale(1)}',
      '.sw-title .k{font:600 clamp(13px,1.6vw,18px) Fredoka,system-ui;letter-spacing:3px;color:#7ff3ff;text-shadow:0 0 18px rgba(79,216,255,.9)}',
      '.sw-title .h{font:700 clamp(60px,12vw,170px)/.9 Fredoka,system-ui;letter-spacing:2px;background:linear-gradient(180deg,#fff 20%,#bdf4ff 55%,#4fd8ff);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 30px rgba(79,216,255,.75)) drop-shadow(0 6px 0 rgba(10,20,60,.9))}',
      '.sw-title .s{font:500 clamp(15px,1.9vw,22px) Fredoka,system-ui;margin-top:12px;opacity:.9;text-shadow:0 2px 10px #000}',
      '.sw-cap{position:fixed;left:50%;bottom:calc(11vh + 18px + env(safe-area-inset-bottom,0px));transform:translate(-50%,10px);z-index:9403;max-width:min(88vw,720px);text-align:center;color:#fff;font:600 clamp(16px,2vw,21px)/1.35 Fredoka,system-ui;text-shadow:0 2px 10px #000,0 0 2px #000;opacity:0;transition:opacity .5s,transform .5s;pointer-events:none}',
      '.sw-cap.on{opacity:1;transform:translate(-50%,0)}',
      '.sw-cap b{display:block;font-size:.72em;letter-spacing:2px;color:#ffd166;margin-bottom:2px}',
      '.sw-alert{position:fixed;left:50%;top:calc(16px + env(safe-area-inset-top,0px));transform:translate(-50%,-160%);z-index:9404;display:flex;align-items:center;gap:12px;padding:10px 18px 10px 12px;border-radius:20px;transition:transform .6s cubic-bezier(.2,1.4,.4,1);pointer-events:none}',
      '.sw-alert.on{transform:translate(-50%,0)}',
      '.sw-alert .i{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;font-size:22px;background:radial-gradient(circle at 35% 30%,#fff,#ff4d6d 62%);box-shadow:0 0 20px #ff4d6d;animation:swblink 1s steps(2) infinite}',
      '.sw-alert b{display:block;font-size:17px}.sw-alert small{font-size:13px;opacity:.85}',
      '.sw-meter{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translate(-50%,180%);z-index:9404;width:min(92vw,560px);padding:14px 18px 16px;border-radius:24px;transition:transform .7s cubic-bezier(.2,1.3,.4,1);text-align:center}',
      '.sw-meter.on{transform:translate(-50%,0)}',
      '.sw-meter b{font-size:19px;letter-spacing:.5px}.sw-meter small{display:block;font-size:13px;opacity:.85;margin:2px 0 10px}',
      '.sw-meter .bar{height:16px;border-radius:10px;background:rgba(0,0,0,.35);overflow:hidden;box-shadow:inset 0 1px 3px rgba(0,0,0,.5)}',
      '.sw-meter .bar i{display:block;height:100%;width:0;border-radius:10px;background:linear-gradient(90deg,#4fd8ff,#b5ffff 60%,#fff);box-shadow:0 0 16px #4fd8ff;transition:width .2s}',
      '.sw-meter .row{display:flex;justify-content:space-between;font-size:13px;margin-top:8px;opacity:.9}',
      '.sw-meter button{margin-top:10px;font:700 17px Fredoka,system-ui;color:#062033;border:0;border-radius:16px;padding:12px 26px;background:radial-gradient(circle at 40% 30%,#fff,#7ff3ff 70%);box-shadow:0 0 22px rgba(79,216,255,.8),0 4px 0 #1b6f8c;cursor:pointer;touch-action:manipulation}',
      '.sw-meter button:active{transform:translateY(3px);box-shadow:0 0 22px rgba(79,216,255,.8),0 1px 0 #1b6f8c}',
      '.sw-count{position:fixed;left:50%;top:44%;transform:translate(-50%,-50%);z-index:9403;font:700 clamp(130px,24vw,300px) Fredoka,system-ui;color:#fff;text-shadow:0 0 60px rgba(255,77,109,.9),0 8px 0 rgba(40,0,10,.8);pointer-events:none}',
      '.sw-stab{position:fixed;right:calc(18px + env(safe-area-inset-right,0px));top:calc(84px + env(safe-area-inset-top,0px));z-index:9404;padding:12px 16px;border-radius:18px;font-weight:700;pointer-events:none;opacity:0;transition:opacity .5s;min-width:190px}',
      '.sw-stab.on{opacity:1}.sw-stab small{display:block;font-size:12px;opacity:.8;letter-spacing:1px}.sw-stab b{font-size:30px}',
      '.sw-mute{position:fixed;right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:9405;width:48px;height:48px;border-radius:16px;font-size:22px;cursor:pointer}',
      '@keyframes swblink{50%{filter:brightness(.6)}}'
    ].join('\n');
    document.head.appendChild(css);
    ui.top = el('div'); ui.top.className = 'sw-bar'; ui.top.style.top = '0';
    ui.bot = el('div'); ui.bot.className = 'sw-bar'; ui.bot.style.bottom = '0';
    ui.title = el('div'); ui.title.className = 'sw-title';
    ui.cap = el('div'); ui.cap.className = 'sw-cap';
    ui.alert = el('div', glass('')); ui.alert.className = 'sw-alert';
    ui.alert.innerHTML = '<span class="i">⚠</span><span><b>CASINO CORE UNSTABLE</b><small>Stay where you are.</small></span>';
    ui.meter = el('div', glass('')); ui.meter.className = 'sw-meter sw-keep';
    ui.meter.innerHTML = '<b>⚡ CHARGE THE CORE</b><small>Everyone in the casino is charging it together. Tap, click or press Space.</small><div class="bar"><i></i></div><div class="row"><span class="sw-n">0 charges</span><span class="sw-p">0%</span></div><button type="button">⚡ Charge</button>';
    ui.meter.querySelector('button').addEventListener('click', function (e) { e.preventDefault(); doTap(); });
    ui.count = el('div'); ui.count.className = 'sw-count'; ui.count.hidden = true;
    ui.stab = el('div', glass('')); ui.stab.className = 'sw-stab';
    ui.stab.innerHTML = '<small>CORE STABILITY</small><b class="v">100%</b>';
    ui.mute = el('button', glass('')); ui.mute.className = 'sw-mute sw-keep'; ui.mute.type = 'button'; ui.mute.setAttribute('aria-label', 'Mute the event music');
    ui.mute.textContent = music.muted() ? '🔇' : '🔊'; ui.mute.onclick = function () { music.toggle(); ui.mute.textContent = music.muted() ? '🔇' : '🔊'; };
    [ui.top, ui.bot, ui.title, ui.cap, ui.alert, ui.meter, ui.count, ui.stab, ui.mute].forEach(function (e) { document.body.appendChild(e); });
    ui.mine = [ui.top, ui.bot, ui.title, ui.cap, ui.alert, ui.meter, ui.count, ui.stab, ui.mute];
  }
  function bars(on) { ui.top.style.height = ui.bot.style.height = on ? '10vh' : '0'; }
  function title(k, h, s) { ui.title.innerHTML = (k ? '<div class="k">' + esc(k) + '</div>' : '') + '<div class="h">' + esc(h) + '</div>' + (s ? '<div class="s">' + esc(s) + '</div>' : ''); ui.title.classList.add('on'); }
  function untitle() { ui.title.classList.remove('on'); }
  var capTimer = 0;
  function caption(text, who) { clearTimeout(capTimer); ui.cap.classList.remove('on'); capTimer = setTimeout(function () { if (!text) return; ui.cap.innerHTML = (who ? '<b>' + esc(who) + '</b>' : '') + esc(text); ui.cap.classList.add('on'); }, 380); }
  // the casino's own buttons and panels: they stay usable until the vortex swallows them
  function hudEls() { var keep = document.getElementById('world'); return Array.prototype.filter.call(document.body.children, function (e) { if (ui.mine.indexOf(e) >= 0 || e.tagName === 'SCRIPT' || e.tagName === 'STYLE' || (keep && (e === keep || e.contains(keep))) || (e.tagName === 'CANVAS' && api && e === api.canvas())) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }); }
  function swallowHud(instant) {
    var tx = CX / (api ? api.dpr() : 1), ty = CY / (api ? api.dpr() : 1);
    hudEls().concat(Array.prototype.slice.call(document.querySelectorAll('.sw-meter,.sw-alert,.sw-stab'))).forEach(function (e, i) {
      var r = e.getBoundingClientRect(), dx = tx - (r.left + r.width / 2), dy = ty - (r.top + r.height / 2);
      e.style.pointerEvents = 'none';
      if (instant) { e.style.opacity = '0'; return; }
      var d = (i % 9) * .35 + Math.hypot(dx, dy) / 900;
      e.style.transition = 'transform 2.6s cubic-bezier(.55,0,.9,.4) ' + d + 's, opacity .6s ease-in ' + (d + 2.1) + 's, filter 2.6s ' + d + 's';
      e.style.transformOrigin = '50% 50%';
      requestAnimationFrame(function () { e.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (540 + i * 47) + 'deg) scale(.04)'; e.style.opacity = '0'; e.style.filter = 'hue-rotate(160deg) brightness(1.8)'; });
      setTimeout(function () { music.whoosh(); }, d * 1000);
    });
  }

  // ================================================================ sprites, drawn once
  var SPR = {};
  function sprite(key, size, fn) { if (SPR[key]) return SPR[key]; var cv = document.createElement('canvas'); cv.width = cv.height = size; fn(cv.getContext('2d'), size); return (SPR[key] = cv); }
  function glow(r, g, b) { return sprite('g' + r + g + b, 128, function (c, s) { var gr = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.12, 'rgba(' + r + ',' + g + ',' + b + ',1)'); gr.addColorStop(.42, 'rgba(' + r + ',' + g + ',' + b + ',.32)'); gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)'); c.fillStyle = gr; c.fillRect(0, 0, s, s); }); }
  function soft(r, g, b) { return sprite('s' + r + g + b, 128, function (c, s) { var gr = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)'); gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)'); c.fillStyle = gr; c.fillRect(0, 0, s, s); }); }
  function blit(c, img, x, y, rad, a) { if (a != null) c.globalAlpha = a; c.drawImage(img, x - rad, y - rad, rad * 2, rad * 2); }
  var CY_ = [79, 216, 255], VI = [170, 110, 255], PK = [255, 79, 216], GD = [255, 209, 102], RD = [255, 77, 109], WH = [255, 255, 255];
  function G(col) { return glow(col[0], col[1], col[2]); }
  function Sf(col) { return soft(col[0], col[1], col[2]); }

  // ================================================================ positions
  function toScreen(wx, wy) { var cm = cam0 || api.cam(); return [(wx - cm.x) * k, (wy - cm.y) * k]; }
  function everyone() {
    var me = api.me(), out = [me], ps = SC.dbg && SC.dbg.players ? SC.dbg.players() : {};
    Object.keys(ps).forEach(function (id) { var p = ps[id]; if (p && !p.leaving && p !== me) out.push(p); });
    return out;
  }

  // ================================================================ particles
  function add(p) { if (parts.length < 1400) parts.push(p); }
  function burst(x, y, n, col, spd, life, size, grav) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, s = rnd(.3, 1) * spd * u; add({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: (grav || 0) * u, life: rnd(.6, 1) * life, l0: life, s: rnd(.6, 1.2) * size * u, col: col }); } }
  function debris(x, y, n, up) { for (var i = 0; i < n; i++) { var a = rnd(-Math.PI, 0), s = rnd(120, 420) * u; add({ x: x + rnd(-30, 30) * u, y: y, vx: Math.cos(a) * s * .7, vy: Math.sin(a) * s * (up || 1), g: 900 * u, life: rnd(1, 1.8), l0: 1.8, s: rnd(4, 11) * u, rock: true, rot: rnd(0, 6), vr: rnd(-9, 9), col: pick(['#4a3a6e', '#6b5a92', '#2c2148', '#8a79b5']) }); } }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function fly(x, y, body, mine) { sparks.push({ x0: x, y0: y, cx: (x + CX) / 2 + rnd(-160, 160) * u, cy: Math.min(y, CY) - rnd(80, 220) * u, p: 0, sp: rnd(1.4, 2), col: mine ? WH : CY_, mine: mine }); }
  function stepParts(c, dt) {
    c.save();
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i]; p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      var a = cl(p.life / (p.l0 || 1) * 1.4, 0, 1);
      if (p.rock) { p.rot += p.vr * dt; c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.beginPath(); c.moveTo(-p.s, -p.s * .5); c.lineTo(p.s * .6, -p.s); c.lineTo(p.s, p.s * .6); c.lineTo(-p.s * .5, p.s); c.closePath(); c.fill(); c.strokeStyle = '#120c24'; c.lineWidth = 1.5 * u; c.stroke(); c.restore(); }
      else { c.globalCompositeOperation = 'lighter'; blit(c, G(p.col), p.x, p.y, p.s, a); }
    }
    // charge sparks: curve from a player to the core
    c.globalCompositeOperation = 'lighter';
    for (var j = sparks.length - 1; j >= 0; j--) {
      var s = sparks[j]; s.p += dt * s.sp; if (s.p >= 1) { sparks.splice(j, 1); burst(CX, CY, 3, s.col, 140, .5, 10); flags.pulse = 1; continue; }
      for (var q = 0; q < 6; q++) { var pp = Math.max(0, s.p - q * .03), x = (1 - pp) * (1 - pp) * s.x0 + 2 * (1 - pp) * pp * s.cx + pp * pp * CX, y = (1 - pp) * (1 - pp) * s.y0 + 2 * (1 - pp) * pp * s.cy + pp * pp * CY; blit(c, G(s.col), x, y, (s.mine ? 16 : 11) * u * (1 - q / 7), 1 - q / 6); }
    }
    c.restore(); c.globalAlpha = 1;
  }
  function bolt(x0, y0, x1, y1, col, life, w) { var pts = [[x0, y0]], n = 10; for (var i = 1; i < n; i++) { var q = i / n; pts.push([x0 + (x1 - x0) * q + rnd(-1, 1) * 26 * u, y0 + (y1 - y0) * q + rnd(-1, 1) * 26 * u]); } pts.push([x1, y1]); bolts.push({ pts: pts, life: life || .16, col: col || VI, w: w || 1 }); }
  function drawBolts(c, dt) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.lineCap = 'round';
    for (var i = bolts.length - 1; i >= 0; i--) { var b = bolts[i]; b.life -= dt; if (b.life <= 0) { bolts.splice(i, 1); continue; } [[12, .3], [5, .55], [2, 1]].forEach(function (s, si) { c.strokeStyle = si === 2 ? 'rgba(255,255,255,1)' : 'rgba(' + b.col.join(',') + ',' + s[1] + ')'; c.lineWidth = s[0] * u * b.w; c.beginPath(); b.pts.forEach(function (p, j) { c[j ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.stroke(); }); }
    c.restore();
  }

  // ================================================================ the crowd (every player, as themselves)
  function drawPerson(c, p, x, y, s, o) {
    o = o || {}; var A2 = SC.art; if (!A2) return;
    if (o.shadow !== false) { c.fillStyle = 'rgba(8,4,24,' + (o.shadowA == null ? .3 : o.shadowA) + ')'; c.beginPath(); c.ellipse(o.sx == null ? x : o.sx, o.sy == null ? y + 2 * s : o.sy, 15 * s * (o.shadowK || 1), 5 * s * (o.shadowK || 1), 0, 0, TAU); c.fill(); }
    c.save(); if (o.rot) { c.translate(x, y - 20 * s); c.rotate(o.rot); c.translate(-x, -(y - 20 * s)); }
    A2.drawGim(c, x, y, p.look || {}, { t: t + (p.blinkSeed || 0), dir: o.dir || 0, scale: s, dance: !!o.dance, moving: !!o.moving, walk: t * 10, alpha: o.alpha, noSeason: o.noSeason });
    c.restore();
    if (o.name !== false && p.nick) { c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.font = '600 ' + Math.round(11 * s) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 3.5 * s; c.strokeStyle = 'rgba(15,8,35,.9)'; c.strokeText(p.nick, x, y - 52 * s); c.fillStyle = '#fff'; c.fillText(p.nick, x, y - 52 * s); c.restore(); }
  }
  // the owner's giant: their own avatar, huge, glowing
  function architect(c, x, y, s, o) {
    o = o || {}; var A2 = SC.art; if (!A2) return; var look = OWNER.look || { skin: 'gim', body: '#4fd8ff', hat: 'crown' };
    c.save(); c.globalCompositeOperation = 'lighter'; blit(c, Sf(CY_), x, y - 30 * s, 70 * s, .55 * (o.alpha == null ? 1 : o.alpha)); c.restore();
    A2.drawGim(c, x, y, look, { t: t, dir: 0, scale: s, dance: !!o.dance, moving: !!o.moving, walk: t * 6, alpha: o.alpha, noSeason: true });
    // glowing eyes
    c.save(); c.globalCompositeOperation = 'lighter'; var ey = y - 27 * s; blit(c, G(CY_), x - 6 * s, ey, 7 * s, .8 * (o.alpha == null ? 1 : o.alpha)); blit(c, G(CY_), x + 6 * s, ey, 7 * s, .8 * (o.alpha == null ? 1 : o.alpha)); c.restore();
    var nm = 'THE ARCHITECT · ' + (OWNER.by || 'the owner');
    c.save(); c.globalAlpha = o.alpha == null ? 1 : o.alpha; c.font = '700 ' + Math.round(15 * u) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 6 * u; c.strokeStyle = 'rgba(6,16,40,.92)'; c.strokeText(nm, x, y - 60 * s); c.fillStyle = '#9ff6ff'; c.fillText(nm, x, y - 60 * s); c.restore();
  }

  // ================================================================ the Casino Core
  function core(c, x, y, R0, o) {
    o = o || {}; var spin = t * (o.spin || .6), crack = o.crack || 0, heat = o.heat || 0, pulse = 1 + .04 * Math.sin(t * 6) + (flags.pulse ? .05 : 0);
    var col = heat > .5 ? [255, Math.round(200 - heat * 120), Math.round(220 - heat * 160)] : CY_;
    // back halves of the rings
    rings3(c, x, y, R0, spin, col, true, o.wobble || 0);
    c.save(); c.globalCompositeOperation = 'lighter'; blit(c, Sf(col), x, y, R0 * (2.6 + heat), .55 + .25 * heat); c.restore();
    // housing: dark plated shell with gaps of light
    c.save(); c.translate(x, y);
    c.beginPath(); c.arc(0, 0, R0 * 1.06, 0, TAU); c.fillStyle = '#141032'; c.fill(); c.lineWidth = 4 * u; c.strokeStyle = '#05030f'; c.stroke();
    var sg = c.createRadialGradient(-R0 * .3, -R0 * .35, R0 * .1, 0, 0, R0); sg.addColorStop(0, '#ffffff'); sg.addColorStop(.25, 'rgb(' + col.join(',') + ')'); sg.addColorStop(.7, heat > .5 ? '#7a1030' : '#3a2a9e'); sg.addColorStop(1, '#0d0830');
    c.beginPath(); c.arc(0, 0, R0 * .82 * pulse, 0, TAU); c.fillStyle = sg; c.fill();
    // energy swirls on the sphere
    c.save(); c.beginPath(); c.arc(0, 0, R0 * .82 * pulse, 0, TAU); c.clip(); c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 6; i++) { c.strokeStyle = 'rgba(255,255,255,' + (.18 + .1 * Math.sin(t * 3 + i)) + ')'; c.lineWidth = (2 + i % 2) * u; c.beginPath(); c.ellipse(0, 0, R0 * (.3 + i * .09), R0 * .18 * (1 + Math.sin(spin * 2 + i)), spin * (i % 2 ? -1.3 : 1) + i, 0, TAU); c.stroke(); }
    c.restore();
    // plates
    for (var p = 0; p < 8; p++) { var a0 = p / 8 * TAU + spin * .35, a1 = a0 + TAU / 8 - .16; c.beginPath(); c.arc(0, 0, R0 * 1.02, a0, a1); c.arc(0, 0, R0 * .86, a1, a0, true); c.closePath(); var pg = c.createLinearGradient(0, -R0, 0, R0); pg.addColorStop(0, '#5a4f99'); pg.addColorStop(1, '#221a4d'); c.fillStyle = pg; c.fill(); c.strokeStyle = '#05030f'; c.lineWidth = 2.5 * u; c.stroke(); c.fillStyle = 'rgba(' + col.join(',') + ',' + (.55 + .45 * Math.sin(t * 4 + p)) + ')'; c.beginPath(); c.arc(Math.cos((a0 + a1) / 2) * R0 * .94, Math.sin((a0 + a1) / 2) * R0 * .94, 3.2 * u, 0, TAU); c.fill(); }
    // cracks
    if (crack > 0) { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (var q = 0; q < Math.floor(crack * 14); q++) { var a = seeded(q) * TAU, len = R0 * (.4 + seeded(q + 9) * .6) * cl(crack * 1.4 - q * .05, 0, 1); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2.6 * u; c.beginPath(); var cx = Math.cos(a) * R0 * .15, cy = Math.sin(a) * R0 * .15; c.moveTo(cx, cy); for (var z = 1; z <= 4; z++) { var aa = a + (seeded(q * 7 + z) - .5) * .7; cx += Math.cos(aa) * len / 4; cy += Math.sin(aa) * len / 4; c.lineTo(cx, cy); } c.stroke(); } }
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter'; blit(c, G(WH), x - R0 * .3, y - R0 * .35, R0 * .45, .7); blit(c, G(col), x, y, R0 * (.9 + heat * .6), .5 + heat * .5); c.restore();
    rings3(c, x, y, R0, spin, col, false, o.wobble || 0);
    flags.pulse = 0;
  }
  function rings3(c, x, y, R0, spin, col, back, wob) {
    c.save(); c.translate(x, y); c.lineCap = 'round';
    for (var i = 0; i < 3; i++) {
      var tilt = [.28, .45, .62][i], rot = [.3, -.6, 1.2][i] + Math.sin(t * .7 + i) * .1 + (wob ? Math.sin(t * 9 + i) * wob : 0), rr = R0 * [1.45, 1.7, 1.95][i], sp = spin * [1.4, -1, .7][i];
      c.save(); c.rotate(rot); c.scale(1, tilt);
      var a0 = back ? Math.PI : 0, a1 = back ? TAU : Math.PI;
      c.strokeStyle = '#0a0720'; c.lineWidth = 9 * u / tilt * .5; c.beginPath(); c.arc(0, 0, rr, a0, a1); c.stroke();
      c.strokeStyle = 'rgba(' + col.join(',') + ',.9)'; c.lineWidth = 4 * u / tilt * .5; c.beginPath(); c.arc(0, 0, rr, a0, a1); c.stroke();
      c.globalCompositeOperation = 'lighter';
      for (var n = 0; n < 4; n++) { var a = sp + n / 4 * TAU; var inHalf = back ? Math.sin(a) < 0 : Math.sin(a) >= 0; if (!inHalf) continue; c.drawImage(G(WH), Math.cos(a) * rr - 9 * u, Math.sin(a) * rr - 9 * u, 18 * u, 18 * u); }
      c.globalCompositeOperation = 'source-over'; c.restore();
    }
    c.restore();
  }
  // the cracked floor around the core: hex fractures lit from below
  function fractures(c, x, y, grow, glowA) {
    if (!flags.cracks) { flags.cracks = []; for (var i = 0; i < 9; i++) { var a = i / 9 * TAU + (seeded(i) - .5) * .4, pts = [[0, 0]], px = 0, py = 0, ang = a, L = 110 + seeded(i + 3) * 170; while (Math.hypot(px, py) < L) { ang += (seeded(px * .01 + i) - .5) * .9; px += Math.cos(ang) * 22; py += Math.sin(ang) * 13; pts.push([px, py]); } flags.cracks.push(pts); } }
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    flags.cracks.forEach(function (pts) { var n = Math.max(2, Math.floor(pts.length * grow)); c.beginPath(); for (var j = 0; j < n; j++) c[j ? 'lineTo' : 'moveTo'](x + pts[j][0] * u, y + pts[j][1] * u); c.strokeStyle = 'rgba(10,6,32,.85)'; c.lineWidth = 5 * u; c.stroke(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(79,216,255,' + (.28 * glowA) + ')'; c.lineWidth = 9 * u; c.stroke(); c.strokeStyle = 'rgba(220,250,255,' + .85 * glowA + ')'; c.lineWidth = 1.6 * u; c.stroke(); c.globalCompositeOperation = 'source-over'; });
    c.restore();
  }
  // the hole the core comes out of
  function pit(c, x, y, r, a) {
    c.save(); c.globalAlpha = a;
    c.fillStyle = '#2b2150'; c.beginPath(); c.ellipse(x, y, r * 1.14, r * .42, 0, 0, TAU); c.fill(); c.strokeStyle = '#0a0620'; c.lineWidth = 4 * u; c.stroke();
    var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(180,245,255,1)'); g.addColorStop(.35, 'rgba(79,216,255,.9)'); g.addColorStop(1, 'rgba(10,6,30,1)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * .36, 0, 0, TAU); c.fill();
    c.restore();
  }

  // ================================================================ blueprint of the new casino
  var ROOMS = [[-1.9, -1.1, 1.2, .8, 'SLOT HALL'], [-.55, -1.25, 1.1, .6, 'THE STAGE'], [.7, -1.1, 1.2, .8, 'POKER ROOM'], [-2.05, -.15, 1, .9, 'ARCADE'], [1.1, -.15, 1, .9, 'VIP LOUNGE'], [-1.7, .9, 1.2, .7, 'THE BAR'], [-.4, .95, .8, .65, 'VAULT'], [.55, .9, 1.2, .7, 'ROULETTE']];
  function blueprint(c, x, y, p, a) {
    if (a <= 0) return; var S0 = 210 * u;
    c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'lighter';
    // grid
    c.strokeStyle = 'rgba(79,216,255,.16)'; c.lineWidth = 1 * u; var gs = 32 * u, ext = S0 * 2.6 * ease(p * 3);
    for (var gx = -ext; gx <= ext; gx += gs) { c.beginPath(); c.moveTo(x + gx, y - ext * .62); c.lineTo(x + gx, y + ext * .62); c.stroke(); }
    for (var gy = -ext * .62; gy <= ext * .62; gy += gs) { c.beginPath(); c.moveTo(x - ext, y + gy); c.lineTo(x + ext, y + gy); c.stroke(); }
    // rooms draw their walls, then rise
    ROOMS.forEach(function (r, i) {
      var rp = cl((p - .12 - i * .08) / .3, 0, 1); if (rp <= 0) return;
      var rx = x + r[0] * S0, ry = y + r[1] * S0 * .62, rw = r[2] * S0, rh = r[3] * S0 * .62, per = 2 * (rw + rh), rise = easeOut(cl(rp * 1.6 - .6, 0, 1)) * 26 * u;
      c.setLineDash([per * rp, per]); c.strokeStyle = 'rgba(160,240,255,.95)'; c.lineWidth = 2 * u; c.strokeRect(rx, ry, rw, rh);
      if (rise > 0) { c.setLineDash([]); c.strokeStyle = 'rgba(79,216,255,.55)'; c.strokeRect(rx, ry - rise, rw, rh); [[0, 0], [rw, 0], [0, rh], [rw, rh]].forEach(function (q) { c.beginPath(); c.moveTo(rx + q[0], ry + q[1]); c.lineTo(rx + q[0], ry + q[1] - rise); c.stroke(); }); c.fillStyle = 'rgba(79,216,255,.07)'; c.fillRect(rx, ry - rise, rw, rh); }
      c.setLineDash([]);
      if (rp > .6) { c.globalAlpha = a * cl((rp - .6) * 3, 0, 1); c.font = '600 ' + Math.round(12 * u) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.fillStyle = '#c9fbff'; c.fillText(r[4], rx + rw / 2, ry - rise + rh / 2 + 4 * u); c.globalAlpha = a; }
    });
    // scan line
    var sy = y - S0 * .9 + ((t * .5) % 1) * S0 * 1.8; var sg = c.createLinearGradient(0, sy - 30 * u, 0, sy + 4 * u); sg.addColorStop(0, 'rgba(79,216,255,0)'); sg.addColorStop(1, 'rgba(160,240,255,.5)'); c.fillStyle = sg; c.fillRect(x - ext, sy - 30 * u, ext * 2, 34 * u);
    c.restore();
  }

  // ================================================================ cutting the casino into pieces for the vortex
  function cut() {
    var cv = api.canvas(), dpr = api.dpr();
    snap = document.createElement('canvas'); snap.width = W; snap.height = H;
    var sc = snap.getContext('2d'); sc.fillStyle = '#0c0a22'; sc.fillRect(0, 0, W, H); api.drawStatic(sc); sc.setTransform(1, 0, 0, 1, 0, 0); sc.fillStyle = 'rgba(20,10,50,.35)'; sc.fillRect(0, 0, W, H);
    var size = Math.round(64 * dpr), cols = Math.ceil(W / size), rows = Math.ceil(H / size), maxD = Math.hypot(W, H) / 2;
    pieces = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var px = c * size + size / 2, py = r * size + size / 2, d = Math.hypot(px - CX, py - CY) / maxD;
      pieces.push({ x: c * size, y: r * size, w: Math.min(size, W - c * size), h: Math.min(size, H - r * size), start: A.PULL + 1 + d * 22 + seeded(r * 31 + c) * 4, a0: Math.atan2(py - CY, px - CX), r0: Math.hypot(px - CX, py - CY), spin: (seeded(c * 7 + r) < .5 ? -1 : 1) * (2 + seeded(c + r * 13) * 4), trail: [] });
    }
  }
  function vortex(c, x, y, R0, a) {
    if (R0 < 1) return;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a;
    blit(c, Sf(VI), x, y, R0 * 3.2, .8);
    for (var kk = 0; kk < 9; kk++) { c.strokeStyle = ['rgba(255,255,255,.75)', 'rgba(170,110,255,.85)', 'rgba(79,216,255,.7)'][kk % 3]; c.lineWidth = (2.5 + kk % 3) * u; c.beginPath(); for (var q = 0; q < 6; q += .07) { var rr = R0 * (.2 + q / 6 * 1.6), an = q * 1.5 + t * (2.6 + kk * .25) + kk * .7; c[q ? 'lineTo' : 'moveTo'](x + Math.cos(an) * rr, y + Math.sin(an) * rr * .82); } c.stroke(); }
    c.restore();
    c.save(); c.globalAlpha = a; c.fillStyle = '#020006'; c.beginPath(); c.arc(x, y, R0 * .36, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3 * u; c.stroke(); c.restore();
  }

  // ================================================================ void: stars, tunnel rings, flying relics
  function initVoid() {
    stars = []; for (var i = 0; i < 520; i++) stars.push({ x: rnd(-1, 1), y: rnd(-1, 1), z: rnd(.05, 1), c: pick([WH, CY_, VI, PK]) });
    relics = []; for (var j = 0; j < 26; j++) relics.push(newRelic(rnd(.1, 1)));
  }
  function newRelic(z) { var a = Math.random() * TAU; return { a: a, r: rnd(.35, 1.1), z: z, kind: pick(['card', 'chip', 'dice', 'scroll', 'reel', 'coin']), rot: rnd(0, 6), vr: rnd(-3, 3), col: pick(['#e63946', '#4fd8ff', '#ffd166', '#2bd576', '#c77dff']) }; }
  function drawRelic(c, r, x, y, s) {
    c.save(); c.translate(x, y); c.rotate(r.rot); c.scale(s, s); c.lineWidth = 3; c.strokeStyle = '#120c24'; c.lineJoin = 'round';
    if (r.kind === 'card') { c.fillStyle = '#fff'; rr(c, -18, -25, 36, 50, 5); c.fill(); c.stroke(); c.fillStyle = r.col === '#e63946' ? '#e63946' : '#1b1636'; c.font = '700 24px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(r.col === '#e63946' ? '♥' : '♠', 0, 2); }
    else if (r.kind === 'chip') { c.fillStyle = r.col; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#fff'; c.setLineDash([6, 6]); c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 17, 0, TAU); c.stroke(); c.setLineDash([]); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); }
    else if (r.kind === 'dice') { c.fillStyle = '#fff'; rr(c, -18, -18, 36, 36, 7); c.fill(); c.stroke(); c.fillStyle = '#1b1636'; [[-9, -9], [9, 9], [0, 0], [9, -9], [-9, 9]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 3.5, 0, TAU); c.fill(); }); }
    else if (r.kind === 'scroll') { c.fillStyle = '#fbe9bd'; rr(c, -24, -14, 48, 28, 4); c.fill(); c.stroke(); c.fillStyle = '#d9b062'; [-26, 26].forEach(function (q) { c.beginPath(); c.ellipse(q, 0, 6, 16, 0, 0, TAU); c.fill(); c.stroke(); }); c.fillStyle = '#e63946'; c.beginPath(); c.arc(8, 9, 5, 0, TAU); c.fill(); }
    else if (r.kind === 'reel') { c.fillStyle = '#2b2150'; rr(c, -30, -20, 60, 40, 8); c.fill(); c.stroke(); ['7', '🍒', '7'].forEach(function (g, i) { c.fillStyle = '#fff'; rr(c, -26 + i * 18, -15, 16, 30, 3); c.fill(); c.fillStyle = '#e63946'; c.font = '700 16px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(g, -18 + i * 18, 1); }); }
    else { var g = c.createRadialGradient(-6, -8, 2, 0, 0, 22); g.addColorStop(0, '#fff6c4'); g.addColorStop(.5, '#ffc93c'); g.addColorStop(1, '#b8822a'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.stroke(); }
    c.restore();
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ================================================================ bloom: a cheap glow on everything bright
  var bloomCv = null;
  function bloom(c, amt) {
    if (amt <= 0) return; var bw = Math.max(32, Math.round(W / 8)), bh = Math.max(18, Math.round(H / 8));
    if (!bloomCv) bloomCv = document.createElement('canvas'); if (bloomCv.width !== bw || bloomCv.height !== bh) { bloomCv.width = bw; bloomCv.height = bh; }
    var bc = bloomCv.getContext('2d'); bc.globalCompositeOperation = 'copy'; bc.drawImage(api.canvas(), 0, 0, bw, bh);
    // keep only the bright parts: multiplying the picture by itself twice darkens everything that is not near white
    bc.globalCompositeOperation = 'multiply'; bc.drawImage(bloomCv, 0, 0); bc.drawImage(bloomCv, 0, 0); bc.globalCompositeOperation = 'source-over';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; c.globalAlpha = amt; c.imageSmoothingEnabled = true; c.drawImage(bloomCv, 0, 0, W, H); c.globalAlpha = amt * .5; c.drawImage(bloomCv, -W * .02, -H * .02, W * 1.04, H * 1.04); c.restore();
  }

  // ================================================================ one frame
  R.frame = function (api0, dt) {
    api = api0; t += dt; if (t > LEN + 8) return;
    var cv = api.canvas(), c = api.ctx(); W = cv.width; H = cv.height; u = Math.min(W / 1280, H / 720) * 1.05; k = api.zoom() * api.dpr();
    if (!cam0) { var cm0 = api.cam(); cam0 = { x: cm0.x, y: cm0.y }; }
    var cm = api.cam(); cm.x = cam0.x; cm.y = cam0.y;
    CX = W / 2; CY = H * .3;
    cues();
    shake = Math.max(0, shake - dt * 8);
    var sh = shake * u, ox = rnd(-1, 1) * sh, oy = rnd(-1, 1) * sh;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (t < A.PULL + 1) worldScene(c, dt, ox, oy);
    else if (t < A.VOID) pullScene(c, dt);
    else if (t < A.SING) voidScene(c, dt);
    else endScene(c, dt);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (t > A.GO && !flags.left) { flags.left = 1; document.documentElement.style.background = '#fff'; location.href = '/casino2/?reveal=1' + (R.preview ? '&preview=1' : ''); }
  };

  // ---------------------------------------------------------------- the old casino, from the alarms to the blast
  function worldScene(c, dt, ox, oy) {
    var me = api.me();
    c.fillStyle = '#0c0a22'; c.fillRect(0, 0, W, H);
    c.save(); c.translate(ox, oy); api.drawStatic(c); c.restore(); c.setTransform(1, 0, 0, 1, 0, 0);
    // darkness: the power fails, then the core lights the room
    var dark = 0;
    if (t < A.CORE) dark = t < 3 ? (Math.sin(t * 23) > .2 ? .2 : .05) : t < 6 ? (Math.sin(t * 31) > -.2 ? .62 : .15) : .62;
    else if (t < A.CHARGE) dark = .62 - .12 * phase(A.CORE + 10, A.CHARGE);
    else if (t < A.OVER) dark = .5;
    else dark = .5 + .2 * Math.sin(t * 8) * phase(A.OVER, A.BOOM);
    if (t >= A.BOOM) dark = .55;
    c.fillStyle = 'rgba(6,3,22,' + dark + ')'; c.fillRect(0, 0, W, H);
    // red alarm sweep
    if (t > 2 && t < A.CORE) { var al = .5 + .5 * Math.sin(t * 5); c.save(); c.globalCompositeOperation = 'lighter'; blit(c, Sf(RD), W * (.5 + .45 * Math.cos(t * 2.2)), H * .1, W * .45, .22 * al); blit(c, Sf(RD), W * (.5 - .45 * Math.cos(t * 2.2)), H * .95, W * .45, .18 * al); c.restore(); }
    if (t > A.OVER && t < A.BOOM) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,40,70,' + (.08 + .1 * Math.max(0, Math.sin(t * 7))) * phase(A.OVER, A.BOOM) + ')'; c.fillRect(0, 0, W, H); c.restore(); }
    c.save(); c.translate(ox, oy);
    // the floor cracks and the core rises
    if (t >= A.CORE) {
      var crackG = phase(A.CORE + 2, A.CORE + 14), lit = (.5 + .5 * ease(phase(A.CORE + 4, A.CORE + 12))) * (1 - .6 * ease(phase(A.CORE + 22, A.CORE + 30)));
      if (t < A.BOOM) fractures(c, CX, CY + 60 * u, crackG, lit);
      var rise = ease(phase(A.CORE + 12, A.CORE + 24)), pitR = 86 * u * ease(phase(A.CORE + 9, A.CORE + 12.5));
      if (t < A.BOOM && pitR > 1) pit(c, CX, CY + 60 * u, pitR, 1);
      if (rise > 0 && t < A.BOOM) {
        var R0 = 58 * u, cy = CY + 60 * u + (1 - rise) * 150 * u - rise * 60 * u;
        var heat = phase(A.OVER, A.BOOM), crack = t > A.OVER ? phase(A.OVER, A.BOOM - 1) : 0, sc = 1 + (t > A.CHARGE ? .25 * ease(chargeP()) : 0) + heat * .25;
        if (rise < 1) { c.save(); c.beginPath(); c.rect(0, 0, W, CY + 60 * u); c.ellipse(CX, CY + 60 * u, pitR, pitR * .36, 0, 0, Math.PI); c.clip(); }
        core(c, CX, cy, R0 * sc, { spin: .6 + heat * 4 + (t > A.CHARGE && t < A.ARCH ? chargeP() * 2 : 0), heat: heat, crack: crack, wobble: heat * .3 });
        if (rise < 1) c.restore();
        flags.coreY = cy; flags.coreR = R0 * sc;
        if (rise > 0 && rise < 1 && Math.random() < .5) debris(CX + rnd(-60, 60) * u, CY + 60 * u, 1);
        // arcs to the floor
        if (Math.random() < (t > A.OVER ? .3 : .05)) { var a = Math.random() * TAU, d = rnd(120, 360) * u; bolt(CX, cy, CX + Math.cos(a) * d, cy + Math.sin(a) * d * .6 + 60 * u, t > A.OVER ? RD : CY_, .14, t > A.OVER ? 1.3 : .8); }
      }
      // the charged beam into the sky
      if (t > A.ARCH - 2 && t < A.BOOM) { var bp = ease(phase(A.ARCH - 2, A.ARCH - 1)) * (t > A.OVER + 8 ? (Math.sin(t * 40) > 0 ? 1 : .35) : 1); beam(c, CX, flags.coreY || CY, bp); }
    }
    // the Architect comes down the beam
    if (t > A.ARCH && t < A.OVER + 6) {
      var dp = easeOut(phase(A.ARCH, A.ARCH + 6)), up = easeIn(phase(A.OVER, A.OVER + 5)), gx = CX + 250 * u, gy = CY + 150 * u - (1 - dp) * H - up * H * 1.2;
      if (dp < 1 || up > 0) beam(c, gx, gy - 60 * u, .7, .55);
      architect(c, gx, gy, 3.1 * u, { dance: t > A.ARCH + 8 && t < A.ARCH + 12, alpha: 1 });
    }
    // blueprints of the new casino
    if (t > A.ARCH + 8 && t < A.OVER + 4) blueprint(c, CX, CY + 70 * u, phase(A.ARCH + 8, A.OVER - 2), 1 - phase(A.OVER, A.OVER + 4));
    c.restore();
    // the players: standing, then thrown into the air by the blast
    if (t > A.BOOM && t < A.PULL + 1) shock(c);
    crowd(c, ox, oy);
    drawBolts(c, dt); stepParts(c, dt);
    bloom(c, t < A.CORE ? .3 : .6);
    // flash at the blast
    if (t > A.BOOM && t < A.BOOM + 1.2) { c.fillStyle = 'rgba(255,255,255,' + (1 - (t - A.BOOM) / 1.2) + ')'; c.fillRect(0, 0, W, H); }
    // time stops: everything drains of colour
    if (t > A.FREEZE && t < A.PULL + 1) { var fz = ease(phase(A.FREEZE, A.FREEZE + .6)) * (1 - ease(phase(A.PULL - 1, A.PULL + 1))); c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,' + fz + ')'; c.fillRect(0, 0, W, H); c.restore(); c.fillStyle = 'rgba(20,10,60,' + .25 * fz + ')'; c.fillRect(0, 0, W, H); }
  }
  function chargeP() { var script = ease(phase(A.CHARGE + 1, A.ARCH - 3)), crowdP = cl(tap.crowd / (tap.on * 30), 0, 1), mine = R.preview ? cl(tap.mine / 25, 0, 1) : 0; return t >= A.ARCH - 3 ? 1 : Math.max(script * .9, crowdP, mine); }
  function beam(c, x, y, a, wk) {
    if (a <= 0) return; c.save(); c.globalCompositeOperation = 'lighter';
    var w = 46 * u * (wk || 1) * (1 + .08 * Math.sin(t * 30)); var g = c.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(79,216,255,0)'); g.addColorStop(.35, 'rgba(79,216,255,' + .45 * a + ')'); g.addColorStop(.5, 'rgba(255,255,255,' + .95 * a + ')'); g.addColorStop(.65, 'rgba(79,216,255,' + .45 * a + ')'); g.addColorStop(1, 'rgba(79,216,255,0)');
    c.fillStyle = g; c.fillRect(x - w, -20, w * 2, y + 20);
    for (var i = 0; i < 5; i++) { var yy = ((t * 900 * u + i * 160 * u) % (y + 200 * u)); blit(c, G(WH), x, y - yy, 30 * u, .5 * a); }
    c.restore();
  }
  // everyone, as themselves; at the blast they fly up toward the camera and spin
  function crowd(c, ox, oy) {
    var list = everyone(), me = api.me();
    list.sort(function (a, b) { return a.y - b.y; });
    list.forEach(function (p, i) {
      var s = toScreen(p.x, p.y), x = s[0] + ox, y = s[1] + oy, sc = k;
      if (x < -200 || x > W + 200 || y < -200 || y > H + 200) return;
      if (t < A.BOOM) {
        var dance = t > A.CHARGE + 2 && t < A.ARCH && Math.sin(t * 2 + i) > .2;
        drawPerson(c, p, x, y, sc, { dir: p.dir, moving: p === me ? me.mv : p.mv, dance: dance });
      } else {
        // launched: up and toward the camera, spinning; frozen mid-air when time stops
        var lt = Math.min(t, A.FREEZE + .3) - A.BOOM, dx = x - CX, dy = y - (flags.coreY || CY), d = Math.hypot(dx, dy) || 1;
        var push = 1 - Math.exp(-lt * 3), lx = x + dx / d * 140 * u * push, ly = y + dy / d * 60 * u * push - 170 * u * Math.sin(Math.min(1, lt / 2.2) * Math.PI * .5);
        var big = 1 + .9 * push, rot = (seeded(i) - .5) * 4 * lt;
        if (t > A.PULL - 2) { var pull = easeIn(phase(A.PULL - 2, A.PULL + 1)); lx += (CX - lx) * pull * .2; ly += ((flags.coreY || CY) - ly) * pull * .2; }
        drawPerson(c, p, lx, ly, sc * big, { rot: rot, sx: x, sy: y + 2 * sc, shadowA: .25 / big, shadowK: 1 / big });
      }
    });
  }
  function shock(c) {
    var lt = t - A.BOOM, fwd = Math.min(lt, A.FREEZE - A.BOOM), back = t > A.FREEZE + 3 ? easeIn(phase(A.FREEZE + 3, A.PULL)) : 0;
    var rad = (fwd / 3) * Math.hypot(W, H) * .8 * (1 - back), y0 = flags.coreY || CY;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 3; i++) { var r = Math.max(0, rad - i * 40 * u); c.strokeStyle = 'rgba(' + (i === 1 ? CY_ : WH).join(',') + ',' + (.8 - i * .2) + ')'; c.lineWidth = (40 - i * 12) * u; c.beginPath(); c.ellipse(CX, y0, r, r * .6, 0, 0, TAU); c.stroke(); }
    // the fireball at the centre, frozen, then sucked back to a point
    var fb = (90 + 80 * Math.min(1, fwd)) * u * (1 - back);
    blit(c, Sf(GD), CX, y0, fb * 2.4, .7); blit(c, G(WH), CX, y0, fb, 1);
    c.restore();
    if (back > 0) vortex(c, CX, y0, 120 * u * ease(back), ease(back));
  }

  // ---------------------------------------------------------------- the vortex eats everything
  function pullScene(c, dt) {
    if (!snap) cut();
    var y0 = flags.coreY || CY, me = api.me();
    var g = c.createRadialGradient(CX, y0, 0, CX, y0, Math.hypot(W, H) / 1.6); g.addColorStop(0, '#2a0c52'); g.addColorStop(.55, '#100524'); g.addColorStop(1, '#020006'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(170,110,255,.16)'; c.lineWidth = 1.5 * u; var gs = 64 * u, off = (t * 70 * u) % gs;
    for (var gx = -gs + off; gx < W + gs; gx += gs) { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, H); c.stroke(); } for (var gy = -gs + off; gy < H + gs; gy += gs) { c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke(); }
    c.restore();
    var R0 = 120 * u * (1 + .35 * ease(phase(A.PULL, A.PULL + 20))) * (t > A.VOID - 4 ? 1 - easeIn(phase(A.VOID - 4, A.VOID - .5)) : 1);
    for (var i = 0; i < pieces.length; i++) {
      var p = pieces[i], lt = t - p.start;
      if (lt < 0) { c.drawImage(snap, p.x, p.y, p.w, p.h, p.x, p.y, p.w, p.h); continue; }
      if (lt < .4) { var j = 5 * u * lt; c.drawImage(snap, p.x, p.y, p.w, p.h, p.x + rnd(-1, 1) * j, p.y + rnd(-1, 1) * j, p.w, p.h); c.strokeStyle = 'rgba(200,170,255,' + lt / .4 + ')'; c.lineWidth = 2.5 * u; c.strokeRect(p.x, p.y, p.w, p.h); continue; }
      var q = Math.min(1, (lt - .4) / 2.4); if (q >= 1) continue;
      if (!p.fx) { p.fx = 1; burst(p.x + p.w / 2, p.y + p.h / 2, 4, pick([VI, CY_, PK]), 200, .8, 9); }
      var e = q * q, rad = p.r0 * (1 - e), an = p.a0 + e * 6, px = CX + Math.cos(an) * rad, py = y0 + Math.sin(an) * rad * .9, sc = (1 - e * .93) * (1 + .15 * Math.sin(q * Math.PI));
      p.trail.push([px, py]); if (p.trail.length > 10) p.trail.shift();
      c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(170,110,255,' + .5 * (1 - q) + ')'; c.lineWidth = 12 * u * sc; c.lineCap = 'round'; c.beginPath(); p.trail.forEach(function (tp, ti) { c[ti ? 'lineTo' : 'moveTo'](tp[0], tp[1]); }); c.stroke(); c.restore();
      c.save(); c.translate(px, py); c.rotate(p.spin * e * 3); c.scale(sc, sc); c.drawImage(snap, p.x, p.y, p.w, p.h, -p.w / 2, -p.h / 2, p.w, p.h); c.fillStyle = 'rgba(170,110,255,' + .45 * e + ')'; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.strokeStyle = 'rgba(20,12,50,.9)'; c.lineWidth = 2.5 * u / Math.max(.2, sc); c.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore();
    }
    vortex(c, CX, y0, R0, 1);
    if (Math.random() < .3) { var a = Math.random() * TAU, len = R0 * rnd(2, 4); bolt(CX, y0, CX + Math.cos(a) * len, y0 + Math.sin(a) * len * .8, VI, .18); }
    // the players orbit the vortex, then get pulled in one by one
    var list = everyone();
    list.forEach(function (p, i) {
      var seed = seeded(i + 1), start = A.PULL + 20 + seed * 12 + (p === me ? 4 : 0), q = phase(start, start + 3.5);
      if (q >= 1) return;
      var s = toScreen(p.x, p.y), d0 = Math.max(150 * u, Math.hypot(s[0] - CX, s[1] - y0)), a0 = Math.atan2(s[1] - y0, s[0] - CX) + (t - A.PULL) * (.35 + seed * .2);
      var r = d0 * (1 - easeIn(q)) * (1 + .06 * Math.sin(t * 2 + i)), x = CX + Math.cos(a0 + easeIn(q) * 4) * r, y = y0 + Math.sin(a0 + easeIn(q) * 4) * r * .8;
      var sc = k * 1.7 * (1 - easeIn(q) * .9);
      c.save(); if (q > 0) { c.translate(x, y); c.rotate(Math.atan2(y0 - y, CX - x) + Math.PI / 2); c.scale(1 - q * .5, 1 + q * 1.8); c.translate(-x, -y); }
      drawPerson(c, p, x, y + 20 * sc, sc, { rot: (t - A.PULL) * (seed - .5) * 2, shadow: false, name: q < .3 });
      c.restore();
      if (q > .02 && q < .98 && Math.random() < .3) add({ x: x, y: y, vx: (CX - x) * 1.5, vy: (y0 - y) * 1.5, life: .5, l0: .5, s: 10 * u, col: pick([CY_, VI]) });
      if (q > .97 && !p['sw_in' + i]) { p['sw_in' + i] = 1; burst(CX, y0, 14, WH, 260, .6, 12); }
    });
    drawBolts(c, dt); stepParts(c, dt);
    bloom(c, .6);
    if (t > A.VOID - 1.2) { c.fillStyle = 'rgba(0,0,0,' + ease(phase(A.VOID - 1.2, A.VOID)) + ')'; c.fillRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- the void: a ride through hyperspace
  function voidScene(c, dt) {
    if (!stars) initVoid();
    var lt = t - A.VOID, beat = (t * 2) % 1, bar = Math.floor(t / 2), hue = [VI, CY_, PK, GD][Math.floor(lt / 8) % 4], speed = .35 + .55 * ease(phase(A.VOID, A.VOID + 4)) + .25 * Math.pow(1 - beat, 4);
    var bg = c.createRadialGradient(CX, H / 2, 0, CX, H / 2, Math.hypot(W, H) / 1.4); bg.addColorStop(0, 'rgb(' + hue.map(function (v) { return Math.round(v * .25); }).join(',') + ')'); bg.addColorStop(.5, '#08031a'); bg.addColorStop(1, '#000'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var vx = CX + Math.sin(t * .4) * 40 * u, vy = H / 2 + Math.cos(t * .33) * 30 * u, F = Math.max(W, H) * .5;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    // star streaks
    stars.forEach(function (s) {
      var z0 = s.z; s.z -= dt * speed; if (s.z <= .02) { s.z = 1; s.x = rnd(-1, 1); s.y = rnd(-1, 1); return; }
      var x0 = vx + s.x / z0 * F * .4, y0 = vy + s.y / z0 * F * .4, x1 = vx + s.x / s.z * F * .4, y1 = vy + s.y / s.z * F * .4, br = cl(1.2 - s.z, 0, 1);
      c.strokeStyle = 'rgba(' + s.c.join(',') + ',' + br + ')'; c.lineWidth = (1 + 2.5 * (1 - s.z)) * u; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + (x1 - x0) * 3, y1 + (y1 - y0) * 3); c.stroke();
    });
    // tunnel rings on the beat
    if (Math.floor(t * 2) !== flags.lastBeat) { flags.lastBeat = Math.floor(t * 2); rings.push({ z: 1, col: hue, sides: bar % 2 ? 6 : 0 }); }
    for (var i = rings.length - 1; i >= 0; i--) { var r = rings[i]; r.z -= dt * speed * 1.1; if (r.z <= .05) { rings.splice(i, 1); continue; } var rad = F * .35 / r.z, a = cl((1 - r.z) * 1.6, 0, 1) * cl(r.z * 6, 0, 1); c.strokeStyle = 'rgba(' + r.col.join(',') + ',' + a * .8 + ')'; c.lineWidth = 6 * u / r.z * .25; c.beginPath(); if (r.sides) { for (var q = 0; q <= 6; q++) { var an = q / 6 * TAU + t * .3; c[q ? 'lineTo' : 'moveTo'](vx + Math.cos(an) * rad, vy + Math.sin(an) * rad); } } else c.arc(vx, vy, rad, 0, TAU); c.stroke(); }
    c.restore();
    // relics of the old casino flying past
    relics.sort(function (a, b) { return b.z - a.z; });
    relics.forEach(function (r) { r.z -= dt * speed * .6; r.rot += r.vr * dt; if (r.z <= .06) { var n = newRelic(1); for (var key in n) r[key] = n[key]; return; } var x = vx + Math.cos(r.a) * r.r / r.z * F * .35, y = vy + Math.sin(r.a) * r.r / r.z * F * .35, s = u * .9 / r.z * .35; c.globalAlpha = cl((1 - r.z) * 2, 0, 1); drawRelic(c, r, x, y, s); c.globalAlpha = 1; });
    // everyone flying together in a ring, light trailing behind them
    var list = everyone(), n = list.length, me = api.me();
    list.forEach(function (p, i) {
      var isMe = p === me, ring = isMe ? 0 : 1 + Math.floor((i - 1) / 10), idx = isMe ? 0 : (i - 1) % 10, cnt = Math.min(10, n - 1 - (ring - 1) * 10);
      var an = isMe ? Math.PI / 2 : idx / Math.max(1, cnt) * TAU + ring * .4 + t * .25, rad = isMe ? 0 : (150 + ring * 90) * u;
      var x = vx + Math.cos(an) * rad, y = vy + Math.sin(an) * rad * .7 + 60 * u + Math.sin(t * 2 + i) * 8 * u, sc = (isMe ? 1.9 : 1.4 - ring * .2) * u;
      c.save(); c.globalCompositeOperation = 'lighter'; var tg = c.createLinearGradient(x, y - 20 * sc, vx, vy); tg.addColorStop(0, 'rgba(' + hue.join(',') + ',.5)'); tg.addColorStop(1, 'rgba(' + hue.join(',') + ',0)'); c.strokeStyle = tg; c.lineWidth = 16 * sc; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - 20 * sc); c.lineTo(vx + (x - vx) * .25, vy + (y - vy) * .25); c.stroke(); c.restore();
      drawPerson(c, p, x, y, sc, { shadow: false, rot: Math.sin(t * 1.3 + i) * .15, dance: Math.sin(t + i) > .4, name: true });
    });
    stepParts(c, dt);
    bloom(c, .7);
    if (beat < .08 && lt > 4) { c.fillStyle = 'rgba(255,255,255,' + (.06 * (1 - beat / .08)) + ')'; c.fillRect(0, 0, W, H); }
    if (lt < 1) { c.fillStyle = 'rgba(0,0,0,' + (1 - lt) + ')'; c.fillRect(0, 0, W, H); }
    if (t > A.SING - 1.5) { var wp = phase(A.SING - 1.5, A.SING); c.fillStyle = 'rgba(0,0,0,' + ease(wp) + ')'; c.fillRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- the black hole, then the switch
  function endScene(c, dt) {
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    var y0 = H / 2, lt = t - A.SING;
    if (t < A.SWITCH) {
      var beat = t > A.SING + 3 ? Math.pow(Math.max(0, Math.sin((t - A.SING) * Math.PI * 1.1)), 12) : 0, rad = (3 + 5 * beat + 6 * phase(A.SWITCH - 8, A.SWITCH)) * u;
      c.save(); c.globalCompositeOperation = 'lighter'; blit(c, G(WH), CX, y0, rad * 6, .9); blit(c, Sf(VI), CX, y0, rad * 30, .12 + .2 * beat); c.restore();
      // the numbers ring
      var nums = flags.nums || (flags.nums = ringNumbers());
      c.save(); c.font = '600 ' + Math.round(16 * u) + 'px Fredoka,system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
      nums.forEach(function (n, i) { var a = i / nums.length * TAU + lt * .05, R0 = 210 * u, appear = cl((lt - 6 - i * .4) / 1.5, 0, 1); if (appear <= 0) return; c.globalAlpha = appear * .55 * (t > A.SWITCH - 3 ? 1 - phase(A.SWITCH - 3, A.SWITCH - 1) : 1); c.fillStyle = '#b9a8ff'; c.fillText(n, CX + Math.cos(a) * R0, y0 + Math.sin(a) * R0); });
      c.restore();
    } else {
      // it opens: white light, rays turning, then pure white
      var op = phase(A.SWITCH, A.SWITCH + 5), R1 = Math.hypot(W, H) * easeIn(op) * 1.2 + 20 * u;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 24; i++) { var a = i / 24 * TAU + t * .15, w = .05 + .03 * Math.sin(i * 3 + t * 2); c.fillStyle = 'rgba(' + [CY_, VI, GD][i % 3].join(',') + ',' + .25 * cl(op * 3, 0, 1) + ')'; c.beginPath(); c.moveTo(CX, y0); c.arc(CX, y0, Math.hypot(W, H), a - w, a + w); c.closePath(); c.fill(); }
      var g = c.createRadialGradient(CX, y0, 0, CX, y0, R1); g.addColorStop(0, '#fff'); g.addColorStop(.65, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(200,240,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.restore();
      if (op >= 1) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); }
      stepParts(c, dt);
    }
  }
  function ringNumbers() { var d = new Date(now()), n = everyone().length; return [String(n), 'SCROLLS', String(d.getFullYear()), '7', '777', 'CASINO', String(d.getMonth() + 1), String(d.getDate()), '2.0', 'THE SWITCH', '41', '0', '∞', 'NEW', '1M', '13']; }

  // ================================================================ the script: what happens when
  var states = {};
  function state(key, v, fn) { if (states[key] === v) return; states[key] = v; fn(v); }
  function once(key, at, fn) { if (t >= at && !flags[key]) { flags[key] = 1; if (t < at + 6 || key.charAt(0) === '!') fn(); } }
  function cues() {
    var me = api.me();
    // what is on screen follows the clock, so a late arrival sees exactly what everyone else sees
    state('bars', t < 23 || win(A.VOID, A.SWITCH), function (on) { bars(on); });
    state('alert', win(2.5, 23), function (on) { ui.alert.classList.toggle('on', on); });
    state('title', win(9, 20) || t >= A.SWITCH + 4.5, function (on) { if (!on) return untitle(); if (t < A.SWITCH) title('A LIVE EVENT · HOSTED BY ' + String(OWNER.by || 'THE OWNER').toUpperCase(), 'THE SWITCH', 'Everyone in the casino is about to see the same thing.'); else { title('', 'THE SWITCH', 'Welcome to the new Scrolls Casino.'); ui.title.style.filter = 'invert(1) hue-rotate(180deg)'; } });
    state('meter', win(A.CHARGE, A.ARCH - 1) && !flags['!hud'], function (on) { ui.meter.classList.toggle('on', on); });
    state('stab', win(A.OVER + 1, A.BOOM), function (on) { ui.stab.classList.toggle('on', on); });
    var cdn = win(A.BOOM - 3, A.BOOM) ? 3 - Math.floor(t - (A.BOOM - 3)) : win(A.SWITCH - 3, A.SWITCH) ? 3 - Math.floor(t - (A.SWITCH - 3)) : 0;
    state('count', cdn, function (n) { ui.count.hidden = !n; if (n) { ui.count.textContent = String(n); ui.count.style.textShadow = t > A.SING ? '0 0 60px rgba(79,216,255,.9),0 8px 0 rgba(0,10,40,.8)' : ''; music.tick(); } });
    once('t1', 9, function () { music.impact(1); shake = 6; });
    once('c1', A.CORE + 1, function () { caption('Something is moving under the casino floor.'); shake = 8; music.impact(.6); });
    once('c2', A.CORE + 12.5, function () { shake = 14; music.impact(1); debris(CX, CY + 60 * u, 40); burst(CX, CY + 60 * u, 30, CY_, 300, 1.2, 14); });
    once('c3', A.CORE + 21, function () { caption('The Casino Core. It has powered this place since day one.'); });
    once('c4', A.CORE + 34, function () { caption('And right now, it is running out.'); });
    once('m1', A.CHARGE, function () { caption('It needs every one of you. Tap, click or press Space to charge it.'); });
    once('m2', A.CHARGE + 18, function () { caption('Keep going. The whole casino is charging it together.'); });
    once('m3', A.ARCH - 3, function () { caption('Core charged.'); shake = 10; music.impact(1); burst(CX, flags.coreY || CY, 60, CY_, 520, 1.4, 16); });
    once('a1', A.ARCH + 1, function () { caption('Someone is coming down the beam.'); });
    once('a2', A.ARCH + 6, function () { shake = 16; music.impact(1); burst(CX + 250 * u, CY + 150 * u, 50, WH, 420, 1.2, 16); debris(CX + 250 * u, CY + 150 * u, 30); });
    once('a3', A.ARCH + 8, function () { caption('Thanks for the power. Now let me show you what it is for.', 'THE ARCHITECT · ' + (OWNER.by || '').toUpperCase()); });
    once('a4', A.ARCH + 16, function () { caption('The new Scrolls Casino.', 'THE ARCHITECT · ' + (OWNER.by || '').toUpperCase()); });
    once('o1', A.OVER + 1, function () { caption('Wait. That is too much power.', 'THE ARCHITECT · ' + (OWNER.by || '').toUpperCase()); });
    once('o2', A.OVER + 8, function () { caption('Core stability failing. Brace yourselves.'); });
    once('boom', A.BOOM, function () { caption(''); shake = 26; burst(CX, flags.coreY || CY, 160, GD, 900, 1.8, 22); burst(CX, flags.coreY || CY, 80, WH, 600, 1.2, 18); debris(CX, flags.coreY || CY, 60, 1.6); });
    once('f1', A.FREEZE + .6, function () { caption('Wait.'); });
    once('f2', A.FREEZE + 4, function () { caption('It is going backwards.'); });
    once('p1', A.PULL + 2, function () { caption('It is pulling everything in.'); });
    once('!hud', A.PULL + 8, function () { swallowHud(t > A.PULL + 14); if (t < A.PULL + 14) caption('Even the buttons.'); });
    once('p3', A.PULL + 22, function () { caption('Hold on to something.'); });
    once('!v0', A.VOID, function () { caption(''); hudEls().forEach(function (e) { e.style.transition = 'none'; e.style.opacity = '0'; e.style.visibility = 'hidden'; e.style.pointerEvents = 'none'; }); });
    once('v1', A.VOID + 3, function () { caption('Where are we going?'); });
    once('v2', A.VOID + 22, function () { caption('Stay together.'); });
    once('v3', A.VOID + 34, function () { caption('Almost there.'); });
    once('!s0', A.SING, function () { caption(''); });
    once('s1', A.SING + 7, function () { caption('Everything you knew is gone.'); });
    once('s2', A.SING + 15, function () { caption('Something new is waiting.'); });
    once('!s3', A.SWITCH - 3, function () { caption(''); });
    // joining late: anything the vortex already took is gone
    if (t > A.PULL + 14 && !flags.hudGone) { flags.hudGone = 1; if (!flags['!hud']) { flags['!hud'] = 1; swallowHud(true); } }
    // the meter
    if (win(A.CHARGE, A.ARCH)) { var pc = chargeP(); ui.meter.querySelector('.bar i').style.width = Math.round(pc * 100) + '%'; ui.meter.querySelector('.sw-p').textContent = Math.round(pc * 100) + '%'; ui.meter.querySelector('.sw-n').textContent = (R.preview ? tap.mine : Math.max(tap.crowd, tap.mine)) + ' charges from ' + (R.preview ? 1 : tap.on) + ' players'; }
    if (win(A.OVER, A.BOOM)) ui.stab.querySelector('.v').textContent = Math.max(0, Math.round(100 - 100 * phase(A.OVER, A.BOOM - .5))) + '%';
    if (win(A.OVER, A.BOOM)) shake = Math.max(shake, 2 + 8 * phase(A.OVER, A.BOOM));
    if (win(A.CORE + 12, A.CORE + 24)) shake = Math.max(shake, 4);
    if (win(A.PULL, A.VOID)) shake = Math.max(shake, 3);
  }

  // ================================================================ the score: five minutes of music, synthesised and in sync for everyone
  // 120 bpm, D minor (Dm, Bb, F, C), one step is a 16th note (0.125 s). Each section of the show has its
  // own arrangement. Steps are scheduled from the show clock, so every player hears the same bar.
  var music = (function () {
    var ac = null, out = null, verb = null, timer = null, step = -1, muted = false, nb = null, SPB = .125;
    try { muted = localStorage.getItem('sh_casino_mute') === '1' || localStorage.getItem('sh_switch_mute') === '1'; } catch (e) {}
    function init() {
      if (ac) return ac; try {
        var AC = window.AudioContext || window.webkitAudioContext; ac = new AC();
        var comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ac.destination);
        out = ac.createGain(); out.gain.value = muted ? 0 : .55; out.connect(comp);
        verb = ac.createConvolver(); var len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate);
        for (var ch = 0; ch < 2; ch++) { var d = ir.getChannelData(ch); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
        verb.buffer = ir; var vg = ac.createGain(); vg.gain.value = .32; verb.connect(vg); vg.connect(out);
        nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); var nd = nb.getChannelData(0); for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
      } catch (e) { ac = null; } return ac;
    }
    function env(g, t0, a, peak, dec, hold) { g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t0 + a); if (hold) g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.exponentialRampToValueAtTime(.0001, t0 + a + (hold || 0) + dec); }
    function dest(wet) { if (!wet) return out; var g = ac.createGain(); g.gain.value = 1; g.connect(out); var s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(verb); return g; }
    function osc(type, f, t0, dur, v, o) {
      o = o || {}; var g = ac.createGain(), n = dest(o.wet), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cut || 3000; lp.Q.value = o.q || .7;
      if (o.sweep) { lp.frequency.setValueAtTime(o.sweep[0], t0); lp.frequency.exponentialRampToValueAtTime(o.sweep[1], t0 + dur); }
      lp.connect(g); g.connect(n); env(g, t0, o.a || .005, v, o.d || dur, o.hold);
      (o.det || [0]).forEach(function (dc) { var x = ac.createOscillator(); x.type = type; x.frequency.value = f; x.detune.value = dc; if (o.glide) x.frequency.exponentialRampToValueAtTime(o.glide, t0 + dur); if (o.vib) { var l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = o.vib; l.connect(lg); lg.connect(x.frequency); l.start(t0); l.stop(t0 + dur + .6); } x.connect(lp); x.start(t0); x.stop(t0 + (o.a || .005) + (o.hold || 0) + (o.d || dur) + .1); });
    }
    function noise(t0, dur, v, type, f, o) { o = o || {}; var s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; fl.type = type || 'highpass'; fl.frequency.value = f || 6000; fl.Q.value = o.q || .8; if (o.sweep) { fl.frequency.setValueAtTime(o.sweep[0], t0); fl.frequency.exponentialRampToValueAtTime(o.sweep[1], t0 + dur); } s.connect(fl); fl.connect(g); g.connect(dest(o.wet)); if (o.rise) { g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + dur); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur + .05); } else env(g, t0, o.a || .002, v, dur); s.start(t0); s.stop(t0 + dur + .2); }
    function kick(t0, v) { osc('sine', 160, t0, .35, v || .95, { glide: 40, d: .35 }); noise(t0, .02, .2, 'highpass', 3000); }
    function snare(t0, v) { noise(t0, .18, v || .45, 'bandpass', 1900, { wet: .25 }); osc('triangle', 190, t0, .1, (v || .45) * .5, { glide: 120 }); }
    function clap(t0, v) { [0, .012, .024].forEach(function (o) { noise(t0 + o, .1, (v || .4) * .7, 'bandpass', 1300, { q: 1.4, wet: .3 }); }); }
    function hat(t0, v, open) { noise(t0, open ? .22 : .045, v || .12, 'highpass', 8000); }
    function tom(t0, f, v) { osc('sine', f, t0, .4, v || .5, { glide: f * .55, wet: .3 }); }
    var CH = [[146.83, 174.61, 220], [116.54, 146.83, 174.61], [174.61, 220, 261.63], [130.81, 164.81, 196]], ROOT = [73.42, 58.27, 87.31, 65.41];
    var MEL = [[587, 0, 698, 0, 880, 0, 784, 698, 659, 0, 587, 0, 523, 0, 587, 0], [587, 0, 698, 0, 932, 0, 880, 784, 698, 0, 659, 0, 698, 0, 784, 0], [880, 0, 784, 0, 698, 0, 659, 0, 698, 0, 784, 880, 1047, 0, 880, 0], [784, 0, 698, 0, 659, 0, 587, 0, 523, 0, 587, 659, 587, 0, 0, 0]];
    function pad(t0, ch, dur, v, cut, wet) { ch.forEach(function (f) { osc('sawtooth', f, t0, dur, v, { det: [-12, 0, 11], a: .6, d: dur, cut: cut || 1400, wet: wet == null ? .5 : wet }); }); }
    function choir(t0, ch, dur, v) { ch.forEach(function (f) { osc('triangle', f * 2, t0, dur, v, { a: 1.2, d: dur, vib: 4, cut: 2200, wet: .7 }); osc('sine', f * 4, t0, dur, v * .3, { a: 1.5, d: dur, vib: 6, wet: .8 }); }); }
    // what plays on step s (show time s * 0.125), at audio time a
    function play(s, a) {
      var tt = s * SPB, i = s % 16, bar = Math.floor(s / 16), b4 = bar % 4, ch = CH[b4], rt = ROOT[b4];
      if (tt < 25) {
        if (tt > 2 && tt < 22 && i % 8 === 0) { osc('sine', 98, a, .12, .5, { glide: 55 }); osc('sine', 82, a + .18, .12, .35, { glide: 46 }); }
        if (i === 0 && bar % 2 === 0) pad(a, [73.42, 110, 146.83], 4.2, .05, 500, .6);
        if (tt > 2 && tt < 21 && i % 8 === 0) osc('square', i ? 660 : 880, a, .45, .05, { cut: 2400, wet: .4 });
      } else if (tt < 70) {
        var lvl = phase2(tt, 25, 70);
        if (i === 0) pad(a, ch, 2.1, .05 + .03 * lvl, 700 + 1500 * lvl);
        if (i % 2 === 0) osc('sine', rt, a, .22, .35, { d: .22 });
        if (tt > 45) { if (i === 0 || i === 8) kick(a, .8); if (i % 4 === 2) hat(a, .08); }
        if (tt > 37 && (i === 12 || i === 14)) tom(a, i === 12 ? 130 : 98, .35);
      } else if (tt < 110) {
        if (i % 4 === 0) kick(a); if (i === 4 || i === 12) clap(a); if (i % 2 === 1) hat(a, i % 4 === 3 ? .14 : .08, i === 15);
        if (i % 2 === 0) osc('sawtooth', rt * (i % 4 === 2 ? 2 : 1), a, .2, .2, { cut: 700, sweep: [400, 1400] });
        osc('square', ch[(i >> 1) % 3] * 2 * (i % 4 === 3 ? 2 : 1), a, .11, .05, { cut: 1600 + 2600 * phase2(tt, 70, 110), wet: .3 });
        if (i === 0) pad(a, ch, 2.1, .035, 2400, .4);
      } else if (tt < 140) {
        if (i === 0) { choir(a, ch, 2.2, .06); pad(a, ch, 2.2, .045, 1800); osc('sine', rt / 2, a, 2, .35, { a: .05, d: 2 }); }
        if (i === 0 || i === 10) kick(a, 1); if (i === 8) snare(a, .6);
        if (tt > 118 && i % 4 === 0) osc('sine', [1175, 1397, 1760, 1568][(i / 4) % 4], a, .8, .06, { wet: .8 });
      } else if (tt < 160) {
        var p = phase2(tt, 140, 160), div = tt > 152 ? 1 : tt > 146 ? 2 : 4;
        if (i % 4 === 0) kick(a); if (i % div === 0) snare(a, .25 + .35 * p);
        osc('sawtooth', rt, a, .12, .22, { det: [-25, 25], cut: 500 + 2500 * p, q: 6 });
        if (i % 2 === 0) hat(a, .1);
        if (i === 0) pad(a, ch, 2.1, .05, 1200 + 3000 * p);
      } else if (tt < 175) {
        if (tt > 167 && i === 0 && bar % 2 === 0) osc('sine', 36.7, a, 4, .4, { a: 2, d: 2 });
      } else if (tt < 215) {
        if (i === 0) { osc('sawtooth', rt / 2, a, 2.1, .2, { det: [-30, 30], cut: 260, a: .3, d: 2.1 }); pad(a, [ch[0] / 2, ch[1] / 2, ch[2] / 2], 2.2, .045, 700); }
        if (i === 0 || i === 11) kick(a, .9); if (i === 8) snare(a, .55);
        if (i % 8 === 4) hat(a, .07, true);
      } else if (tt < 255) {
        if (i % 4 === 0) kick(a, 1); if (i === 4 || i === 12) { clap(a, .5); snare(a, .3); } if (i % 2 === 1) hat(a, .12); if (i % 4 === 2) hat(a, .08, true);
        osc('sawtooth', rt * (i % 2 ? 2 : 1), a, .11, .22, { det: [-12, 12], cut: 900 });
        if (i === 0) { pad(a, ch, 2.05, .05, 3200, .35); choir(a, ch, 2.05, .035); }
        var mf = MEL[b4][i]; if (mf && tt > 223) osc('sawtooth', mf, a, .22, .07, { det: [-8, 8], cut: 3800, vib: 3, wet: .35 });
        if (i % 2 === 0) osc('square', ch[(i >> 1) % 3] * 4, a, .08, .025, { cut: 5000, wet: .4 });
      } else if (tt < 280) {
        if (tt > 258 && i % 8 === 0) { osc('sine', 82, a, .14, .45, { glide: 46 }); osc('sine', 70, a + .2, .14, .32, { glide: 40 }); }
        if (tt > 266 && i === 0) osc('sine', 1760, a, 1.8, .03, { a: .6, wet: .9, vib: 8 });
      } else if (tt < 296) {
        if (s === 2240) { var D = [146.83, 185, 220, 293.66, 369.99, 440]; pad(a, D, 9, .06, 5200, .6); choir(a, D, 9, .07); osc('sine', 36.7, a, 6, .6, { a: .02, d: 6 }); }
        if (tt > 281 && tt < 290 && i % 2 === 0) osc('sine', [1175, 1480, 1760, 2349][(i / 2) % 4], a, .6, .045, { wet: .9 });
      }
    }
    function phase2(x, a, b) { return cl((x - a) / (b - a), 0, 1); }
    // one-off sounds at fixed show times
    var CUES = [[2, function (a) { siren(a, 18); }], [25.5, function (a) { boom(a, .7); }], [37.5, function (a) { boom(a, 1); rumble(a, 12); }], [96, function (a) { riser(a, 11); }], [107, function (a) { boom(a, 1); }], [116, function (a) { boom(a, 1); }], [146, function (a) { riser(a, 14); }], [160, function (a) { boom(a, 1.4); noise(a, 3, .5, 'lowpass', 1200, { wet: .6 }); osc('sine', 2400, a + .4, 3, .04, { a: .3, d: 3, wet: .5 }); }], [163, function (a) { osc('sine', 220, a, 4, .1, { glide: 55, a: .2, d: 4, wet: .7 }); }], [166, function (a) { noise(a, 9, .45, 'bandpass', 300, { rise: 1, sweep: [200, 3000], wet: .5 }); }], [175, function (a) { boom(a, 1.1); rumble(a, 40); }], [205, function (a) { riser(a, 10); }], [215, function (a) { boom(a, 1.2); }], [251, function (a) { riser(a, 4); }], [255, function (a) { boom(a, 1); }], [277, function (a) { riser(a, 3); }]];
    function boom(a, v) { osc('sine', 90, a, 2.2, v, { glide: 26, d: 2.2 }); noise(a, 1.4, .45 * v, 'lowpass', 900, { wet: .7 }); }
    function riser(a, d) { noise(a, d, .4, 'bandpass', 400, { rise: 1, sweep: [300, 7000], q: 3, wet: .4 }); osc('sawtooth', 110, a, d, .06, { glide: 880, a: d * .9, d: .1, cut: 3000 }); }
    function rumble(a, d) { noise(a, d, .25, 'lowpass', 160, { a: 1.5, wet: .3 }); }
    function siren(a, d) { var x = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); x.type = 'sawtooth'; x.frequency.value = 620; l.frequency.value = .5; lg.gain.value = 180; l.connect(lg); lg.connect(x.frequency); var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; x.connect(f); f.connect(g); g.connect(dest(.4)); g.gain.setValueAtTime(.0001, a); g.gain.exponentialRampToValueAtTime(.05, a + 1); g.gain.setValueAtTime(.05, a + d - 2); g.gain.exponentialRampToValueAtTime(.0001, a + d); x.start(a); l.start(a); x.stop(a + d + .1); l.stop(a + d + .1); }
    var cued = {};
    function pump() {
      if (!ac || !R.on) return; var lead = .18, at = ac.currentTime;
      var target = Math.floor((t + lead) / SPB);
      if (step < 0) step = Math.max(0, Math.floor(t / SPB));
      while (step <= target) { var st = step * SPB, a = at + (st - t); if (a >= at - .01 && st < LEN) { try { play(step, Math.max(at, a)); } catch (e) {} } step++; }
      CUES.forEach(function (q, n) { if (!cued[n] && t + lead >= q[0]) { cued[n] = 1; if (t - q[0] < 1) try { q[1](Math.max(at, at + q[0] - t)); } catch (e) {} } });
    }
    return {
      start: function () { if (!init()) return; if (ac.resume) ac.resume(); timer = setInterval(pump, 30); var un = function () { if (ac && ac.resume) ac.resume(); }; window.addEventListener('pointerdown', un, true); window.addEventListener('keydown', un, true); },
      muted: function () { return muted; },
      toggle: function () { muted = !muted; try { localStorage.setItem('sh_switch_mute', muted ? '1' : '0'); } catch (e) {} if (out) out.gain.value = muted ? 0 : .55; },
      impact: function (v) { if (ac) boom(ac.currentTime, v || 1); },
      tick: function () { if (ac) { osc('square', 1760, ac.currentTime, .12, .1, { cut: 5000, wet: .5 }); kick(ac.currentTime, .7); } },
      blip: function () { if (ac) osc('sine', 880 + Math.random() * 660, ac.currentTime, .1, .07, { wet: .3 }); },
      whoosh: function () { if (ac) noise(ac.currentTime, .9, .2, 'bandpass', 600, { rise: 1, sweep: [300, 4000], q: 2, wet: .4 }); }
    };
  })();
})();
