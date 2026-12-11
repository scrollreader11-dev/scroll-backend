/* ============================================================
   The Pyramid: star-key card reader + the Khepri-Ra boss fight.
   Opened from the games hub (game.js) once every star is found.
   Runs on its own full-screen canvas; the hub just waits underneath.
   Progress (boss health, time spent, attempts) is saved in this browser,
   so dying never resets the boss. Winning claims a one-time reward on the server.
   ============================================================ */
(function () {
  var SC = window.SC || {}, A = SC.art;
  var TAU = Math.PI * 2, OL = '#1b1636';
  var LSK = 'sh_pyr';
  var BOSS_MAX = 7000;
  // Other bosses plug in through BWBOSS.register(def) (bosses.js). DEF is the one being fought; null = Khepri-Ra.
  var DEF = null, DEFS = {};
  function now() { return performance.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function ease(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
  function easeOut(u) { return 1 - Math.pow(1 - u, 3); }
  var cache = null; // the hub asks every frame, so read storage once
  function load() { if (cache && cache._k === LSK) return cache; try { var v = JSON.parse(localStorage.getItem(LSK) || 'null'); if (v && typeof v === 'object') { v._k = LSK; return (cache = v); } } catch (e) {} return (cache = { _k: LSK, hp: BOSS_MAX, beaten: false, claimed: false, secs: 0, deaths: 0 }); }
  function save(v) { v._k = LSK; cache = v; try { localStorage.setItem(LSK, JSON.stringify(v)); } catch (e) {} }
  function NAME() { return DEF ? DEF.name : 'Khepri-Ra'; }
  function sfx(n, a) { try { SC.sfx && SC.sfx(n, a); } catch (e) {} }
  var tone = SC.sfxTone || function () {}, noise = SC.sfxNoise || function () {}, sweep = SC.sfxSweep || function () {};
  if (SC.sfxAdd) {
    SC.sfxAdd('pk_ok', function () { tone(880, 0.09, 'square', 0.12); tone(1320, 0.18, 'square', 0.12, 0.09); });
    SC.sfxAdd('pk_no', function () { tone(140, 0.28, 'sawtooth', 0.16); tone(110, 0.3, 'square', 0.1, 0.02); });
    SC.sfxAdd('pk_swipe', function () { sweep(0.25, 0.25, 600, 2400, 0, 2); });
    SC.sfxAdd('pb_slam', function () { noise(0.6, 0.5, 0, 50); tone(70, 0.5, 'sine', 0.4, 0, 30); });
    SC.sfxAdd('pb_beam', function () { tone(220, 1.2, 'sawtooth', 0.08, 0, 330); noise(1.2, 0.12, 0, 1800); });
    SC.sfxAdd('pb_charge', function () { tone(110, 0.9, 'sine', 0.18, 0, 440); });
    SC.sfxAdd('pb_roar', function () { tone(90, 1.4, 'sawtooth', 0.22, 0, 45); noise(1.3, 0.35, 0, 90); });
    SC.sfxAdd('pb_shot', function () { tone(640, 0.06, 'triangle', 0.05, 0, 380); });
    SC.sfxAdd('pb_arrow', function () { sweep(0.1, 0.25, 3200, 900, 0, 1.6); });
    SC.sfxAdd('pb_fire', function () { noise(0.18, 0.2, 0, 700); tone(300, 0.15, 'triangle', 0.1, 0, 120); });
    SC.sfxAdd('pb_nova', function () { noise(0.5, 0.4, 0, 300); tone(160, 0.5, 'sine', 0.3, 0, 900); });
    SC.sfxAdd('pb_dash', function () { sweep(0.18, 0.35, 1200, 300, 0, 1.4); });
    SC.sfxAdd('pb_heal', function () { [0, 4, 7, 12].forEach(function (n, i) { tone(523 * Math.pow(2, n / 12), 0.16, 'sine', 0.12, i * 0.06); }); });
  }

  // ---------------------------------------------------------------- styles
  var css = document.createElement('style');
  css.textContent = [
    '#pkc{position:fixed;inset:0;z-index:200;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 40%,rgba(40,24,6,.82),rgba(4,3,10,.94));font-family:Fredoka,system-ui,sans-serif;color:#fff;padding:14px;animation:pkIn .35s ease-out}',
    '@keyframes pkIn{from{opacity:0}to{opacity:1}}',
    '#pkc .pk-panel{position:relative;width:min(560px,100%);border-radius:26px;padding:20px 22px 22px;background:linear-gradient(180deg,#3b2a14,#20160b);border:4px solid #1b1208;box-shadow:0 0 0 3px #c99a3a inset,0 30px 80px rgba(0,0,0,.6)}',
    '#pkc .pk-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}',
    '#pkc .pk-top h2{margin:0;flex:1;font-size:22px;letter-spacing:.06em;color:#ffd166;text-shadow:0 2px 0 #1b1208}',
    '#pkc .pk-x{width:40px;height:40px;border-radius:12px;border:3px solid #1b1208;background:#5a4220;color:#ffe6a8;font:700 20px Fredoka,sans-serif;cursor:pointer}',
    '#pkc .pk-reader{position:relative;height:150px;border-radius:18px;background:linear-gradient(180deg,#6c5a43,#3e3122);border:4px solid #1b1208;overflow:visible}',
    '#pkc .pk-screen{position:absolute;left:18px;right:84px;top:14px;height:46px;border-radius:10px;background:#0c1a10;border:3px solid #1b1208;display:flex;align-items:center;padding:0 14px;font:700 17px "Courier New",monospace;letter-spacing:.08em;color:#64ff8f;text-shadow:0 0 8px rgba(100,255,143,.7);white-space:nowrap;overflow:hidden}',
    '#pkc .pk-screen.bad{color:#ff6b6b;text-shadow:0 0 8px rgba(255,107,107,.8)}',
    '#pkc .pk-leds{position:absolute;right:18px;top:18px;display:flex;gap:8px}',
    '#pkc .pk-leds i{width:20px;height:20px;border-radius:50%;border:3px solid #1b1208;background:#3a1210}',
    '#pkc .pk-leds i.g{background:#163a1a}#pkc .pk-leds i.r.on{background:#ff4b4b;box-shadow:0 0 14px #ff4b4b}#pkc .pk-leds i.g.on{background:#4bff7a;box-shadow:0 0 14px #4bff7a}',
    '#pkc .pk-slot{position:absolute;left:10px;right:10px;top:84px;height:16px;border-radius:8px;background:#120c06;border:3px solid #1b1208;box-shadow:inset 0 4px 6px rgba(0,0,0,.8)}',
    '#pkc .pk-lip{position:absolute;left:0;right:0;top:92px;height:58px;border-radius:0 0 14px 14px;background:linear-gradient(180deg,#5c4b36,#3e3122);border-top:3px solid #1b1208;z-index:3;pointer-events:none}',
    '#pkc .pk-lip:after{content:"";position:absolute;left:16px;right:16px;top:20px;height:6px;border-radius:3px;background:repeating-linear-gradient(90deg,#2a2015 0 18px,transparent 18px 30px)}',
    '#pkc .pk-wallet{position:relative;height:318px;margin-top:-58px;z-index:2}',
    '#pkc .pk-card{position:absolute;left:50%;top:104px;width:300px;height:188px;margin-left:-150px;border-radius:16px;touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;transform:rotate(-4deg);transition:left .3s cubic-bezier(.2,.8,.2,1),top .3s cubic-bezier(.2,.8,.2,1),transform .3s,margin .3s;z-index:2}',
    '#pkc .pk-card.in{top:0;transform:none;cursor:grabbing}',
    '#pkc .pk-card.drag{transition:none}',
    '#pkc .pk-face{position:absolute;inset:0;border-radius:16px;overflow:hidden;border:3px solid #1b1208;background:linear-gradient(135deg,#ffe08a 0%,#e6a93a 38%,#2f5fd0 38.5%,#1c3c99 100%);box-shadow:0 14px 30px rgba(0,0,0,.5)}',
    '#pkc .pk-holo{position:absolute;inset:0;background:linear-gradient(115deg,transparent 20%,rgba(255,255,255,.55) 32%,rgba(160,240,255,.35) 38%,transparent 50%);background-size:260% 100%;animation:pkHolo 3.2s linear infinite;mix-blend-mode:screen}',
    '@keyframes pkHolo{from{background-position:120% 0}to{background-position:-140% 0}}',
    '#pkc .pk-h{position:absolute;left:12px;top:9px;font:700 11px Fredoka,sans-serif;letter-spacing:.14em;color:#3a2606}',
    '#pkc .pk-av{position:absolute;left:12px;top:32px;width:84px;height:100px;border-radius:10px;background:#f6e7c1;border:3px solid #1b1208}',
    '#pkc .pk-chip{position:absolute;left:110px;top:36px;width:40px;height:30px;border-radius:6px;background:linear-gradient(135deg,#fff3b0,#c99a1a);border:2px solid #6b4a08}',
    '#pkc .pk-chip:after{content:"";position:absolute;inset:5px;border:2px solid rgba(107,74,8,.55);border-radius:3px}',
    '#pkc .pk-name{position:absolute;left:110px;top:78px;right:12px;font:700 21px Fredoka,sans-serif;color:#fff;text-shadow:0 2px 0 #10225a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#pkc .pk-kind{position:absolute;left:110px;top:106px;font:700 12px Fredoka,sans-serif;letter-spacing:.12em;color:#ffd166}',
    '#pkc .pk-meta{position:absolute;left:12px;right:12px;bottom:10px;display:flex;justify-content:space-between;font:700 11px "Courier New",monospace;color:#cfe0ff;letter-spacing:.05em}',
    '#pkc .pk-emb{position:absolute;right:12px;top:30px;width:56px;height:56px}',
    '#pkc .pk-help{margin:6px 0 0;text-align:center;color:#ffe6a8;font-size:16px}',
    '@media (max-width:520px){#pkc .pk-card{width:260px;height:163px;margin-left:-130px}#pkc .pk-av{width:70px;height:84px}#pkc .pk-chip{left:94px}#pkc .pk-name,#pkc .pk-kind{left:94px}#pkc .pk-name{font-size:18px;top:70px}#pkc .pk-kind{top:94px}#pkc .pk-emb{width:44px;height:44px}#pkc .pk-wallet{height:280px}}',
    // fight overlay
    '#pboss{position:fixed;inset:0;z-index:210;background:#07040a;font-family:Fredoka,system-ui,sans-serif;color:#fff;touch-action:none;user-select:none;-webkit-user-select:none}',
    '#pboss canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair}',
    '#pboss .pb-scr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;background:radial-gradient(ellipse at 50% 30%,rgba(60,36,6,.75),rgba(4,2,8,.92));overflow-y:auto;animation:pkIn .35s ease-out;z-index:5}',
    '#pboss .pb-scr h1{margin:0;font-size:clamp(28px,5vw,46px);color:#ffd166;text-shadow:0 4px 0 #3a2606,0 0 30px rgba(255,190,80,.5);text-align:center;letter-spacing:.04em}',
    '#pboss .pb-scr p.sub{margin:0;color:#ffe6c4;text-align:center;max-width:60ch;font-size:17px}',
    '#pboss .pb-los{display:grid;grid-template-columns:repeat(3,minmax(0,250px));gap:14px;width:min(800px,100%)}',
    '@media (max-width:760px){#pboss .pb-los{grid-template-columns:1fr;max-width:420px}}',
    '#pboss .pb-lo{position:relative;border-radius:20px;padding:12px 14px 14px;background:linear-gradient(180deg,#2c2140,#181026);border:3px solid #0d0816;box-shadow:0 0 0 2px var(--c) inset;cursor:pointer;text-align:left;color:#fff;font:inherit;transition:transform .15s}',
    '#pboss .pb-lo:hover,#pboss .pb-lo:focus-visible{transform:translateY(-3px);box-shadow:0 0 0 3px var(--c) inset,0 0 30px color-mix(in srgb,var(--c) 40%,transparent);outline:none}',
    '#pboss .pb-lo canvas{position:static;width:100%;height:120px;display:block;border-radius:12px;background:radial-gradient(ellipse at 50% 70%,color-mix(in srgb,var(--c) 35%,#120b1e),#0e0918)}',
    '@media (max-width:760px){#pboss .pb-lo{display:grid;grid-template-columns:110px 1fr;gap:0 12px;align-items:center}#pboss .pb-lo canvas{grid-row:1/5;height:110px}}',
    '#pboss .pb-lo h3{margin:10px 0 0;font-size:22px;color:var(--c)}#pboss .pb-lo .r{font-size:13px;color:#cbbfe6}',
    '#pboss .pb-lo p{margin:6px 0 8px;font-size:14px;color:#e8e0ff;line-height:1.35}',
    '#pboss .pb-st{display:grid;grid-template-columns:70px 1fr;gap:3px 8px;font-size:12px;color:#cbbfe6;align-items:center}',
    '#pboss .pb-st b{height:7px;border-radius:4px;background:linear-gradient(90deg,var(--c) calc(var(--v)*20%),rgba(255,255,255,.12) 0)}',
    '#pboss .pb-btn{min-width:200px;padding:13px 22px;border-radius:16px;border:3px solid #1b1208;background:linear-gradient(180deg,#ffd166,#e0a020);color:#2a1a04;font:700 19px Fredoka,sans-serif;cursor:pointer;box-shadow:0 5px 0 #6b4a08}',
    '#pboss .pb-btn.ghost{background:#2b2140;color:#fff;box-shadow:0 5px 0 #0d0816}',
    '#pboss .pb-row{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}',
    '#pboss .pb-prog{width:min(460px,100%);height:18px;border-radius:9px;border:3px solid #1b1208;background:#2a1a10;overflow:hidden}',
    '#pboss .pb-prog i{display:block;height:100%;background:linear-gradient(90deg,#ff6b3d,#ffd166)}',
    '#pboss .pb-rw{display:flex;gap:14px;flex-wrap:wrap;justify-content:center}',
    '#pboss .pb-rwi{width:180px;border-radius:18px;padding:12px;background:linear-gradient(180deg,#3a2a12,#1c1408);border:3px solid #ffd166;text-align:center;box-shadow:0 0 30px rgba(255,209,102,.35);animation:pbPop .6s cubic-bezier(.2,1.4,.4,1) both}',
    '#pboss .pb-rwi:nth-child(2){animation-delay:.15s}#pboss .pb-rwi:nth-child(3){animation-delay:.3s}',
    '@keyframes pbPop{from{transform:scale(.4);opacity:0}to{transform:none;opacity:1}}',
    '#pboss .pb-rwi canvas{position:static;width:120px;height:120px;margin:0 auto}#pboss .pb-rwi b{display:block;font-size:17px;color:#ffd166}#pboss .pb-rwi span{font-size:13px;color:#ffe6c4}',
    '#pboss .pb-pause{position:absolute;top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));z-index:4;width:48px;height:48px;border-radius:14px;border:3px solid #0d0816;background:rgba(43,33,64,.85);color:#fff;font:700 18px Fredoka,sans-serif;cursor:pointer}',
    '#pboss .pb-tc{position:absolute;inset:0;z-index:3;pointer-events:none}',
    '#pboss .pb-joy{position:absolute;left:calc(26px + env(safe-area-inset-left,0px));bottom:calc(26px + env(safe-area-inset-bottom,0px));width:140px;height:140px;border-radius:50%;background:rgba(255,255,255,.08);border:3px solid rgba(255,255,255,.25);pointer-events:auto}',
    '#pboss .pb-joy i{position:absolute;left:50%;top:50%;width:62px;height:62px;margin:-31px;border-radius:50%;background:rgba(255,255,255,.85);border:3px solid #1b1636}',
    '#pboss .pb-tb{position:absolute;border-radius:50%;border:3px solid #0d0816;color:#fff;font:700 13px Fredoka,sans-serif;pointer-events:auto;display:grid;place-items:center;text-align:center;line-height:1.05}',
    '#pboss .pb-tb.atk{right:calc(26px + env(safe-area-inset-right,0px));bottom:calc(30px + env(safe-area-inset-bottom,0px));width:96px;height:96px;background:#e2443a;font-size:16px}',
    '#pboss .pb-tb.ab{right:calc(132px + env(safe-area-inset-right,0px));bottom:calc(24px + env(safe-area-inset-bottom,0px));width:72px;height:72px;background:conic-gradient(#7d5cff calc(var(--p,1)*360deg),#3a2f5a 0)}',
    '#pboss .pb-tb.dg{right:calc(40px + env(safe-area-inset-right,0px));bottom:calc(138px + env(safe-area-inset-bottom,0px));width:68px;height:68px;background:conic-gradient(#2bb5d6 calc(var(--p,1)*360deg),#23435a 0)}',
  ].join('\n');
  document.head.appendChild(css);

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); }
  function gimCanvas(look, w, h, scale, t) {
    var cv = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1); cv.width = w * d; cv.height = h * d;
    var x = cv.getContext('2d'); x.scale(d, d);
    try { if (A) A.drawGim(x, w / 2, h * 0.84, look || {}, { t: t || 0, dir: 0, scale: scale || 1 }); } catch (e) {}
    return cv;
  }

  // ================================================================ KEY CARD READER
  // Drag the card through the slot in one smooth swipe: too fast or too slow and it won't read.
  function keycard(o) {
    var old = document.getElementById('pkc'); if (old) old.remove();
    var id = 'SH-' + (Math.abs(hash(o.nick || 'x')) % 9000 + 1000) + '-' + (Math.abs(hash((o.nick || 'x') + 'k')) % 9000 + 1000);
    var root = el('div'); root.id = 'pkc'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Pyramid key card reader');
    root.innerHTML =
      '<div class="pk-panel"><div class="pk-top"><h2>THE PYRAMID DOOR</h2><button class="pk-x" type="button" aria-label="Close">✕</button></div>' +
      '<div class="pk-reader"><div class="pk-screen" aria-live="polite">PLEASE SWIPE STAR KEY</div><div class="pk-leds"><i class="r"></i><i class="g"></i></div><div class="pk-slot"></div><div class="pk-lip"></div></div>' +
      '<div class="pk-wallet"><div class="pk-card" tabindex="0" aria-label="Your star key card. Drag it through the reader."><div class="pk-face">' +
      '<div class="pk-h">SCROLLHUB · PYRAMID ACCESS</div><div class="pk-av"></div><div class="pk-chip"></div>' +
      '<svg class="pk-emb" viewBox="0 0 56 56" aria-hidden="true"><path d="M28 6 52 48H4Z" fill="#ffd166" stroke="#1b1208" stroke-width="3" stroke-linejoin="round"/><path d="M28 6 52 48H34Z" fill="rgba(120,70,20,.35)"/><path d="m28 22 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z" fill="#5cf2ff" stroke="#1b1208" stroke-width="1.6" stroke-linejoin="round"/></svg>' +
      '<div class="pk-name"></div><div class="pk-kind">★ STAR KEY · ' + (o.stars || 0) + ' / ' + (o.total || 0) + '</div>' +
      '<div class="pk-meta"><span>' + id + '</span><span>ISSUED ' + new Date().toLocaleDateString(undefined, { month: 'short', year: 'numeric' }).toUpperCase() + '</span></div>' +
      '<div class="pk-holo"></div></div></div></div>' +
      '<p class="pk-help">Tap your card to put it in the reader, then swipe it through in one smooth move.</p></div>';
    document.body.appendChild(root);
    root.querySelector('.pk-name').textContent = o.nick || 'Player';
    var av = gimCanvas(o.look, 84, 100, 1.05, 0); av.style.cssText = 'width:100%;height:100%;border-radius:7px'; root.querySelector('.pk-av').appendChild(av);
    var card = root.querySelector('.pk-card'), screen = root.querySelector('.pk-screen'), leds = root.querySelectorAll('.pk-leds i'), reader = root.querySelector('.pk-reader'), wallet = root.querySelector('.pk-wallet');
    var inSlot = false, drag = null, done = false, msgT = 0;
    function close() { if (!root.isConnected) return; root.remove(); document.removeEventListener('keydown', onKey, true); if (!done && o.onCancel) o.onCancel(); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    document.addEventListener('keydown', onKey, true);
    root.querySelector('.pk-x').onclick = close;
    function say(txt, bad) { screen.textContent = txt; screen.classList.toggle('bad', !!bad); clearTimeout(msgT); if (bad) { leds[0].classList.add('on'); msgT = setTimeout(function () { leds[0].classList.remove('on'); if (!done) say('PLEASE SWIPE STAR KEY'); }, 1500); } }
    function track() { var rw = reader.clientWidth, cw = card.offsetWidth; return { x0: -cw * 0.3, x1: rw - cw * 0.7 }; }
    function place(x) { card.style.marginLeft = '0px'; card.style.left = x + 'px'; }
    function insert() {
      if (inSlot) return; inSlot = true; var tk = track();
      card.classList.add('in'); place(tk.x0); sfx('click');
    }
    card.addEventListener('pointerdown', function (e) {
      if (done) return; e.preventDefault();
      if (!inSlot) { insert(); return; }
      card.setPointerCapture && card.setPointerCapture(e.pointerId);
      var tk = track(); drag = { sx: e.clientX, x: parseFloat(card.style.left) || tk.x0, t0: 0, tk: tk, maxX: tk.x0 };
      card.classList.add('drag');
    });
    card.addEventListener('pointermove', function (e) {
      if (!drag) return; var nx = clamp(drag.x + e.clientX - drag.sx, drag.tk.x0, drag.tk.x1 + 30);
      if (!drag.t0 && nx > drag.tk.x0 + 6) { drag.t0 = now(); sfx('pk_swipe'); }
      drag.maxX = Math.max(drag.maxX, nx); place(nx);
    });
    function up() {
      if (!drag) return; var d = drag; drag = null; card.classList.remove('drag');
      var dist = d.tk.x1 - d.tk.x0, went = (d.maxX - d.tk.x0) / dist, el2 = d.t0 ? now() - d.t0 : 0;
      if (!d.t0) return;
      if (went < 0.9) { say('BAD READ. TRY AGAIN.', true); sfx('pk_no'); place(d.tk.x0); return; }
      if (el2 < 280) { say('TOO FAST. TRY AGAIN.', true); sfx('pk_no'); place(d.tk.x0); return; }
      if (el2 > 1500) { say('TOO SLOW. TRY AGAIN.', true); sfx('pk_no'); place(d.tk.x0); return; }
      done = true; say('ACCEPTED. WELCOME, ' + String(o.nick || 'PLAYER').toUpperCase()); leds[1].classList.add('on'); sfx('pk_ok');
      place(d.tk.x1 + 30);
      setTimeout(function () { root.style.transition = 'opacity .5s'; root.style.opacity = '0'; }, 900);
      setTimeout(function () { root.remove(); document.removeEventListener('keydown', onKey, true); if (o.onOk) o.onOk(); }, 1400);
    }
    card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
    card.addEventListener('keydown', function (e) { // keyboard: Enter inserts, then Enter again does a "perfect" swipe
      if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault();
      if (!inSlot) { insert(); return; }
      if (done) return; var tk = track(); card.style.transition = 'left .6s linear'; place(tk.x1 + 30); sfx('pk_swipe');
      setTimeout(function () { card.style.transition = ''; drag = { sx: 0, x: 0, t0: now() - 600, tk: tk, maxX: tk.x1 }; up(); }, 620);
    });
    setTimeout(function () { try { card.focus({ preventScroll: true }); } catch (e) {} }, 60);
    return { close: close };
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  // ================================================================ THE FIGHT
  var LOADOUTS = {
    blade: { key: 'blade', name: 'Sunblade', role: 'Knight', c: '#ffd166', hp: 150, spd: 300, abCd: 6,
      desc: 'A huge golden sword. Three-hit combos up close.', ab: 'Solar Cleave: a spinning dash that cuts straight through.', st: { Damage: 5, Range: 1, Speed: 3, Health: 5 } },
    bow: { key: 'bow', name: 'Starshot', role: 'Ranger', c: '#5cf2ff', hp: 100, spd: 335, abCd: 5,
      desc: 'Fast arrows from far away. Keep moving and keep shooting.', ab: 'Star Volley: seven arrows that pierce everything.', st: { Damage: 3, Range: 5, Speed: 5, Health: 2 } },
    mage: { key: 'mage', name: 'Ember Staff', role: 'Mage', c: '#ff8a3d', hp: 120, spd: 290, abCd: 8,
      desc: 'Fireballs that burst on hit. Slowly heals you over time.', ab: 'Nova: a fire blast that wipes out every bullet near you.', st: { Damage: 4, Range: 4, Speed: 3, Health: 3 } },
  };
  var ARENA_R = 820, BOSS_HIT = 128, floors = {};
  var root = null, cv = null, c = null, W = 0, H = 0, dpr = 1, raf = 0, G = null, opts = null, prog = null, keys = {}, mouse = { x: 0, y: 0, down: false, r: false }, touch = false, joy = { x: 0, y: 0, id: null }, tAtk = false, lastNow = 0;
  function stateOf(id) { try { var v = JSON.parse(localStorage.getItem(id ? 'sh_boss_' + id : 'sh_pyr') || 'null'); if (v && typeof v === 'object') return v; } catch (e) {} var d = id && DEFS[id]; return { hp: d ? d.hp : 7000, beaten: false, secs: 0, deaths: 0 }; }
  var api = window.BWBOSS = { active: false, keycard: keycard, start: start, register: function (d) { DEFS[d.id] = d; }, defs: function () { return DEFS; }, stateOf: stateOf, state: function () { return DEF ? stateOf('') : load(); }, save: function (v) { save(v); }, reset: function () { save({ hp: BOSS_MAX, beaten: false, claimed: false, secs: 0, deaths: 0 }); } };

  function useDef(id) {
    DEF = id && DEFS[id] ? DEFS[id] : null;
    LSK = DEF ? 'sh_boss_' + DEF.id : 'sh_pyr'; BOSS_MAX = DEF ? DEF.hp : 7000; BOSS_HIT = DEF && DEF.hit ? DEF.hit : 128; cache = null;
  }
  function start(o) {
    useDef(o && o.boss); opts = o || {}; prog = load(); if (prog.beaten) { prog.hp = BOSS_MAX; }
    touch = !!window.SH_TOUCH || matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
    api.active = true;
    root = el('div'); root.id = 'pboss'; root.setAttribute('role', 'application'); root.setAttribute('aria-label', NAME() + ' boss fight');
    cv = document.createElement('canvas'); root.appendChild(cv); c = cv.getContext('2d');
    var pb = el('button', 'pb-pause', 'II'); pb.type = 'button'; pb.setAttribute('aria-label', 'Pause'); pb.onclick = function () { pause(true); }; root.appendChild(pb);
    document.body.appendChild(root);
    resize(); addEventListener('resize', resize);
    bindInput();
    buildFloor();
    G = newGame();
    lastNow = now(); raf = requestAnimationFrame(loop);
    intro();
  }
  function stop(result) {
    api.active = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); unbindInput();
    if (G && !G.won && G.started) { prog.secs = Math.round(prog.secs); save(prog); }
    if (root) root.remove(); root = null; G = null; tc = null;
    useDef(null);
    if (opts && opts.onExit) opts.onExit(result || {});
  }
  function resize() { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }

  function newGame() {
    return { t: 0, started: false, paused: true, won: false, lo: null, slow: 1, slowT: 0, shake: 0, flash: 0, flashC: '255,255,255',
      cam: { x: 0, y: 120, z: 1 }, p: null, boss: newBoss(), shots: [], bul: [], haz: [], mobs: [], parts: [], txt: [], ankh: null, ankhT: 18, beams: [], introT: 0, banner: null };
  }
  function newBoss() {
    var hp = prog.hp > 0 ? prog.hp : BOSS_MAX;
    if (DEF) return Object.assign({ x: 0, y: -300, hp: hp, chip: hp, max: BOSS_MAX, phase: phaseOf(hp), flash: 0, state: 'idle', st: 0, gap: 1.6, last: '', count: 0, eye: 0, charge: 0, dying: 0, roar: 0, hands: [] }, DEF.newBoss ? DEF.newBoss() : {});
    return { x: 0, y: -300, bx: 0, hp: hp, chip: hp, max: BOSS_MAX, phase: phaseOf(hp), flash: 0, state: 'idle', st: 0, gap: 1.6, last: '', count: 0, eye: 0, charge: 0, dying: 0, roar: 0,
      hands: [{ s: -1, x: -250, y: -240, z: 60, tx: -250, ty: -240, tz: 60, open: 0, rot: 0 }, { s: 1, x: 250, y: -240, z: 60, tx: 250, ty: -240, tz: 60, open: 0, rot: 0 }] };
  }
  function phaseOf(hp) { return hp > BOSS_MAX * 0.66 ? 1 : hp > BOSS_MAX * 0.33 ? 2 : 3; }
  function LOS() { return DEF && DEF.weapons ? DEF.weapons : LOADOUTS; }
  function newPlayer(lo) { var L = LOS()[lo]; return { lo: L, x: 0, y: 330, vx: 0, vy: 0, hp: L.hp, max: L.hp, ax: 0, ay: -1, dir: 3, walk: 0, mv: false, ifr: 1.2, dodge: 0, dodgeCd: 0, dx: 0, dy: 0, ab: 0, atk: 0, combo: 0, comboT: 0, swing: 0, cleave: 0, hurt: 0, dead: false, ghosts: [] }; }

  // ---------------------------------------------------------------- screens
  function scr(html) { var s = el('div', 'pb-scr', html); root.appendChild(s); return s; }
  function intro() {
    var s = scr('<h1>' + esc(NAME().toUpperCase()) + '</h1><p class="sub">' + (DEF ? DEF.story : 'The Sun Devourer has slept under the sand for a thousand years. Your stars woke it up.') + '</p>' + (prog.hp < BOSS_MAX ? '<div class="pb-prog" aria-label="Boss health left"><i style="width:' + Math.round(prog.hp / BOSS_MAX * 100) + '%"></i></div><p class="sub">Its health is right where you left it: ' + Math.ceil(prog.hp).toLocaleString() + ' / ' + BOSS_MAX.toLocaleString() + '</p>' : '') + '<div class="pb-row"><button class="pb-btn" type="button">Choose your loadout</button><button class="pb-btn ghost" type="button">' + (DEF ? 'Leave the fight' : 'Leave the pyramid') + '</button></div>');
    var b = s.querySelectorAll('button'); b[0].onclick = function () { s.remove(); pickLoadout(); }; b[1].onclick = function () { stop({ left: true }); };
    setTimeout(function () { try { b[0].focus(); } catch (e) {} }, 50);
  }
  function pickLoadout(after) {
    G.paused = true;
    var s = scr('<h1>' + (after ? 'GO AGAIN' : 'CHOOSE YOUR LOADOUT') + '</h1><p class="sub">' + (after ? 'The boss keeps the damage you did. Swap loadouts if you want.' : 'Pick how you fight. You can switch every time you go back in.') + '</p><div class="pb-los"></div>' + (after ? '<div class="pb-row"><button class="pb-btn ghost" type="button" data-leave>Leave and come back later</button></div>' : ''));
    var box = s.querySelector('.pb-los');
    Object.keys(LOS()).forEach(function (k, i) {
      var L = LOS()[k], b = el('button', 'pb-lo'); b.type = 'button'; b.style.setProperty('--c', L.c);
      var art = document.createElement('canvas'); art.width = 500; art.height = 240; drawLoadoutArt(art.getContext('2d'), L);
      b.appendChild(art);
      b.appendChild(el('h3', null, esc(L.name) + ' <span class="r">' + esc(L.role) + '</span>'));
      b.appendChild(el('p', null, esc(L.desc) + '<br><b style="color:' + L.c + '">' + esc(L.ab.split(':')[0]) + '</b>:' + esc(L.ab.split(':').slice(1).join(':'))));
      var st = el('div', 'pb-st'); Object.keys(L.st).forEach(function (n) { st.appendChild(el('span', null, n)); var bar = el('b'); bar.style.setProperty('--v', L.st[n]); st.appendChild(bar); }); b.appendChild(st);
      b.onclick = function () { s.remove(); begin(k); };
      box.appendChild(b); if (i === 0) setTimeout(function () { try { b.focus(); } catch (e) {} }, 50);
    });
    var lv = s.querySelector('[data-leave]'); if (lv) lv.onclick = function () { stop({ left: true }); };
  }
  function drawLoadoutArt(x, L) {
    x.clearRect(0, 0, 500, 240);
    var g = x.createRadialGradient(250, 200, 10, 250, 200, 220); g.addColorStop(0, L.c + '66'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 500, 240);
    x.save(); x.translate(250, 205); x.scale(1.9, 1.9);
    try { if (A) A.drawGim(x, 0, 0, opts.look || {}, { t: 1, dir: 0, scale: 1 }); } catch (e) {}
    drawWeapon(x, L.key, 0, -30, 0.2, 1, 0, 0);
    x.restore();
  }
  function begin(lo) {
    G.lo = lo; G.p = newPlayer(lo); G.paused = false; G.started = true; G.bul.length = 0; G.haz.length = 0; G.mobs.length = 0; G.beams.length = 0; G.shots.length = 0;
    var b = G.boss; b.state = 'idle'; b.st = 0; b.gap = 1.4; b.charge = 0; b.eye = 0;
    b.hands.forEach(function (hd) { hd.z = 60; hd.open = 0; });
    G.banner = { text: G.introT ? 'ROUND ' + (prog.deaths + 1) : (DEF ? DEF.awakens : 'KHEPRI-RA AWAKENS'), sub: 'Phase ' + ['I', 'II', 'III'][b.phase - 1], t: 0 };
    if (!G.introT) { G.introT = 1; sfx('pb_roar'); G.shake = 18; }
    if (touch) buildTouch();
    try { cv.focus(); } catch (e) {}
  }
  function pause(on) {
    if (!G || G.won || !G.started || (G.p && G.p.dead)) return;
    if (!on) return;
    G.paused = true; keys = {}; mouse.down = false; tAtk = false;
    var s = scr('<h1>PAUSED</h1><p class="sub">Leaving saves the boss’s health, so you can finish it later.</p><div class="pb-row"><button class="pb-btn" type="button">Keep fighting</button><button class="pb-btn ghost" type="button">' + (DEF ? 'Leave the fight' : 'Leave the pyramid') + '</button></div>');
    var b = s.querySelectorAll('button'); b[0].onclick = function () { s.remove(); G.paused = false; lastNow = now(); }; b[1].onclick = function () { save(prog); stop({ left: true }); };
    setTimeout(function () { try { b[0].focus(); } catch (e) {} }, 50);
  }
  function deathScreen() {
    prog.deaths = (prog.deaths || 0) + 1; save(prog);
    var b = G.boss, pct = Math.round(b.hp / b.max * 100);
    var s = scr('<h1>YOU FELL</h1><p class="sub">' + esc(NAME()) + ' has <b>' + Math.ceil(b.hp).toLocaleString() + '</b> health left. Nothing resets, so every hit you landed still counts.</p><div class="pb-prog"><i style="width:' + pct + '%"></i></div><div class="pb-row"><button class="pb-btn" type="button">Get back up</button></div>');
    s.querySelector('button').onclick = function () { s.remove(); pickLoadout(true); };
    setTimeout(function () { try { s.querySelector('button').focus(); } catch (e) {} }, 50);
  }
  function victoryScreen(res) {
    var first = !!(res && res.first);
    if (DEF) {
      var s0 = scr('<h1>' + esc(NAME().toUpperCase()) + ' IS DEFEATED</h1><p class="sub">' + (res && res.error ? 'You won! We couldn’t reach the server to hand out the prize, so beat it again later to claim it.' : first ? 'First win! These are yours now:' : 'You beat it again. Here’s your reward for this win:') + '</p><div class="pb-rw"></div><div class="pb-row"><button class="pb-btn" type="button">Back to the hub</button></div>');
      var rw0 = s0.querySelector('.pb-rw');
      if (res && !res.error) {
        if (first && DEF.petName) { var pi = el('div', 'pb-rwi'), pc = document.createElement('canvas'); pc.width = 120; pc.height = 120; var pcx = pc.getContext('2d'); if (A && A.drawPet) { pcx.translate(60, 104); pcx.scale(2.6, 2.6); A.drawPet(pcx, 0, 0, DEF.pet, { t: 1, dir: 1 }); } pi.appendChild(pc); pi.appendChild(el('b', null, esc(DEF.petName))); pi.appendChild(el('span', null, 'A pet only winners get. Put it on in the casino Wardrobe.')); rw0.appendChild(pi); }
        if (first && DEF.title) rw0.appendChild(el('div', 'pb-rwi', '<div style="height:120px;display:grid;place-items:center;text-align:center;font:700 19px Fredoka,sans-serif;color:' + DEF.color + ';text-shadow:0 0 14px ' + DEF.color + ';letter-spacing:.06em">' + esc(DEF.title) + '</div><b>Title</b><span>Shows next to your name.</span>'));
        if (res.coins != null) rw0.appendChild(el('div', 'pb-rwi', '<div style="height:120px;display:grid;place-items:center;font:700 34px Fredoka,sans-serif;color:#ffd166">+' + Number(res.won || 0).toLocaleString() + '</div><b>Scrolls</b><span>' + (res.won ? 'Added to your balance.' : 'Daily reward limit reached. Come back tomorrow.') + '</span>'));
      }
      s0.querySelector('button').onclick = function () { stop({ won: true, reward: res }); };
      return;
    }
    var s = scr('<h1>KHEPRI-RA IS DEFEATED</h1><p class="sub">' + (first ? 'The pyramid is yours. These are only for the people who beat it:' : (res && res.error ? 'You won! We couldn’t reach the server to hand out the prize, so try the pyramid again later to claim it.' : 'You beat it again. The prizes were already yours, but this one still counts.')) + '</p><div class="pb-rw"></div><div class="pb-row"><button class="pb-btn" type="button">Back to the hub</button></div>');
    var rw = s.querySelector('.pb-rw');
    if (first || (res && !res.error)) {
      var look = Object.assign({}, opts.look || {}, { hat: 'pharaoh' });
      var i1 = el('div', 'pb-rwi'); var cva = gimCanvas(look, 120, 120, 1.25, 1); i1.appendChild(cva); i1.appendChild(el('b', null, 'Pharaoh Crown')); i1.appendChild(el('span', null, 'Animated hat. You’re wearing it now.')); rw.appendChild(i1);
      var i2 = el('div', 'pb-rwi', '<div style="height:120px;display:grid;place-items:center;font:700 19px Fredoka,sans-serif;color:#ffd166;text-shadow:0 0 14px rgba(255,209,102,.8);letter-spacing:.06em">PYRAMID<br>CONQUEROR</div><b>Gold title</b><span>Shows next to your name.</span>'); rw.appendChild(i2);
      var i3 = el('div', 'pb-rwi', '<div style="height:120px;display:grid;place-items:center;font:700 34px Fredoka,sans-serif;color:#ffd166">+25,000</div><b>Scrolls</b><span>' + (first ? 'Added to your balance.' : 'Already paid out.') + '</span>'); rw.appendChild(i3);
    }
    s.querySelector('button').onclick = function () { stop({ won: true, reward: res }); };
  }

  // ---------------------------------------------------------------- input
  var hKD, hKU, hMM, hMD, hMU, hCM, hBlur;
  function bindInput() {
    hKD = function (e) {
      if (!api.active) return; if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      var k = e.key.toLowerCase(); e.stopImmediatePropagation();
      if (k === 'escape') { e.preventDefault(); pause(true); return; }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'shift', 'q', 'e', 'enter'].indexOf(k) >= 0 && !(document.activeElement && document.activeElement.tagName === 'BUTTON' && (k === 'enter' || k === ' '))) e.preventDefault();
      keys[k] = true;
      if (!G || G.paused || !G.p || G.p.dead) return;
      if ((k === ' ' || k === 'shift') && !e.repeat) dodge();
      if ((k === 'q' || k === 'e') && !e.repeat) ability();
    };
    hKU = function (e) { if (!api.active) return; e.stopImmediatePropagation(); keys[e.key.toLowerCase()] = false; };
    hMM = function (e) { mouse.x = e.clientX; mouse.y = e.clientY; };
    hMD = function (e) { if (e.target !== cv) return; mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) mouse.down = true; if (e.button === 2 && G && !G.paused) ability(); };
    hMU = function (e) { if (e.button === 0) mouse.down = false; };
    hCM = function (e) { if (api.active) e.preventDefault(); };
    hBlur = function () { keys = {}; mouse.down = false; tAtk = false; if (G && G.started && !G.paused && !G.won && G.p && !G.p.dead) pause(true); };
    addEventListener('keydown', hKD, true); addEventListener('keyup', hKU, true); addEventListener('mousemove', hMM); cv.addEventListener('mousedown', hMD); addEventListener('mouseup', hMU); addEventListener('contextmenu', hCM, true); addEventListener('blur', hBlur);
  }
  function unbindInput() {
    removeEventListener('keydown', hKD, true); removeEventListener('keyup', hKU, true); removeEventListener('mousemove', hMM); removeEventListener('mouseup', hMU); removeEventListener('contextmenu', hCM, true); removeEventListener('blur', hBlur);
    keys = {}; mouse.down = false;
  }
  var tc = null;
  function buildTouch() {
    if (tc) return; tc = el('div', 'pb-tc'); root.appendChild(tc);
    var jw = el('div', 'pb-joy', '<i></i>'), jk = jw.firstChild; tc.appendChild(jw);
    function jm(t) { var r = jw.getBoundingClientRect(), dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy), mx = 52; if (d > mx) { dx = dx / d * mx; dy = dy / d * mx; } joy.x = dx / mx; joy.y = dy / mx; jk.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
    jw.addEventListener('touchstart', function (e) { e.preventDefault(); var t = e.changedTouches[0]; joy.id = t.identifier; jm(t); }, { passive: false });
    jw.addEventListener('touchmove', function (e) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === joy.id) jm(e.changedTouches[i]); }, { passive: false });
    var je = function (e) { for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === joy.id) { joy.id = null; joy.x = joy.y = 0; jk.style.transform = ''; } };
    jw.addEventListener('touchend', je); jw.addEventListener('touchcancel', je);
    function btn(cls, label, down, upf) { var b = el('div', 'pb-tb ' + cls, label); b.setAttribute('role', 'button'); b.setAttribute('aria-label', label.replace(/<[^>]+>/g, ' ')); tc.appendChild(b); b.addEventListener('touchstart', function (e) { e.preventDefault(); down(); }, { passive: false }); b.addEventListener('touchend', function (e) { e.preventDefault(); if (upf) upf(); }, { passive: false }); return b; }
    btn('atk', 'ATTACK', function () { tAtk = true; if (G && G.p && !G.p.dead && !G.paused) attack(); }, function () { tAtk = false; });
    tc.ab = btn('ab', 'SKILL', ability); tc.dg = btn('dg', 'DODGE', dodge);
  }

  // ---------------------------------------------------------------- player actions
  function aimVec() {
    var p = G.p;
    if (touch) { // aim at the closest thing worth hitting
      var best = null, bd = 1e9, b = G.boss; if (!b.dying) { best = { x: b.x, y: b.y - 40 }; bd = Math.hypot(b.x - p.x, b.y - 40 - p.y) * 1.1; }
      G.mobs.forEach(function (m) { var d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd && d < 420) { bd = d; best = m; } });
      if (best) { var dx = best.x - p.x, dy = best.y - p.y, d = Math.hypot(dx, dy) || 1; return { x: dx / d, y: dy / d }; }
      return { x: p.ax, y: p.ay };
    }
    var wx = (mouse.x - W / 2) / G.cam.z + G.cam.x, wy = (mouse.y - H / 2) / G.cam.z + G.cam.y, ddx = wx - p.x, ddy = wy - (p.y - 30), dd = Math.hypot(ddx, ddy) || 1;
    return { x: ddx / dd, y: ddy / dd };
  }
  function dodge() {
    var p = G && G.p; if (!p || p.dead || G.paused || p.dodgeCd > 0 || p.cleave > 0) return;
    var mx = p.vx, my = p.vy, m = Math.hypot(mx, my); if (m < 10) { mx = p.ax; my = p.ay; m = 1; }
    p.dx = mx / m; p.dy = my / m; p.dodge = 0.22; p.dodgeCd = 0.85; p.ifr = Math.max(p.ifr, 0.34); sfx('pb_dash');
  }
  function ability() {
    var p = G && G.p; if (!p || p.dead || G.paused || p.ab > 0) return;
    var a = aimVec(), L = p.lo; p.ab = L.abCd; p.ax = a.x; p.ay = a.y;
    if (L.ability) { L.ability(p, a, WK); return; }
    if (L.key === 'blade') { p.cleave = 0.32; p.dx = a.x; p.dy = a.y; p.ifr = Math.max(p.ifr, 0.42); p.hitSet = {}; sfx('pb_dash'); G.shake = Math.max(G.shake, 6); }
    else if (L.key === 'bow') { for (var i = -3; i <= 3; i++) { var an = Math.atan2(a.y, a.x) + i * 0.09; G.shots.push({ k: 'arrow', x: p.x, y: p.y - 30, vx: Math.cos(an) * 1300, vy: Math.sin(an) * 1300, d: 30, life: 0.9, pierce: true, hit: {}, big: true }); } sfx('pb_arrow'); sfx('pb_arrow'); }
    else if (L.key === 'mage') {
      sfx('pb_nova'); G.shake = Math.max(G.shake, 10); ring(p.x, p.y - 20, '#ff8a3d', 300, 0.55, 14); burst(p.x, p.y - 20, 40, 'fire', 420);
      var cleared = 0; G.bul = G.bul.filter(function (q) { if (Math.hypot(q.x - p.x, q.y - p.y) < 320) { cleared++; burst(q.x, q.y, 2, 'fire', 120); return false; } return true; });
      G.mobs.forEach(function (m) { if (Math.hypot(m.x - p.x, m.y - p.y) < 300) hurtMob(m, 160); });
      if (bossDist(p.x, p.y) < 300) hurtBoss(120, p.x, p.y - 60);
      if (cleared) floatText(p.x, p.y - 90, cleared + ' cleared', '#ffd166', 18);
    }
  }
  function attack() {
    var p = G.p, L = p.lo; if (p.atk > 0 || p.cleave > 0) return; var a = aimVec(); p.ax = a.x; p.ay = a.y;
    if (L.attack) { L.attack(p, a, WK); return; }
    if (L.key === 'blade') {
      if (p.comboT <= 0) p.combo = 0; var st = p.combo % 3; p.combo++; p.comboT = 0.75; p.atk = st === 2 ? 0.5 : 0.32; p.swing = 0.2; p.swingSt = st; p.swingA = Math.atan2(a.y, a.x);
      p.vx += a.x * 260; p.vy += a.y * 260; sfx('swing');
      var dmg = [34, 38, 64][st], reach = st === 2 ? 175 : 150, arc = st === 2 ? 1.7 : 1.25, hitAny = false;
      var cx0 = p.x, cy0 = p.y - 28;
      if (inArc(cx0, cy0, p.swingA, arc, reach, G.boss.x, G.boss.y - 40, BOSS_HIT)) { hurtBoss(dmg, G.boss.x + (cx0 - G.boss.x) * 0.5, G.boss.y - 40 + (cy0 - G.boss.y) * 0.4); hitAny = true; }
      G.mobs.forEach(function (m) { if (inArc(cx0, cy0, p.swingA, arc, reach, m.x, m.y - 14, m.r)) { hurtMob(m, dmg * 1.3, a); hitAny = true; } });
      if (hitAny) { sfx(st === 2 ? 'crit' : 'hit'); G.shake = Math.max(G.shake, st === 2 ? 8 : 4); hitstop(st === 2 ? 0.07 : 0.035); }
    } else if (L.key === 'bow') {
      p.atk = 0.24; G.shots.push({ k: 'arrow', x: p.x, y: p.y - 30, vx: a.x * 1150, vy: a.y * 1150, d: 17, life: 0.85, hit: {} }); sfx('pb_arrow');
    } else {
      p.atk = 0.42; G.shots.push({ k: 'fire', x: p.x + a.x * 30, y: p.y - 34 + a.y * 30, vx: a.x * 760, vy: a.y * 760, d: 30, life: 1.1, hit: {} }); sfx('pb_fire');
    }
  }
  function inArc(x, y, ang, arc, reach, tx, ty, tr) {
    var dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy); if (d - tr > reach) return false; if (d < tr) return true;
    var da = Math.atan2(dy, dx) - ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; return Math.abs(da) < arc / 2 + Math.asin(Math.min(1, tr / d));
  }
  function hitstop(s) { G.stop = Math.max(G.stop || 0, s); }

  // ---------------------------------------------------------------- damage
  function bossDist(x, y) { return Math.hypot(x - G.boss.x, y - (G.boss.y - 40)) - BOSS_HIT; }
  function hurtBoss(d, x, y, quiet) {
    var b = G.boss; if (b.dying || b.state === 'roar') { if (!quiet) floatText(x, y, 'IMMUNE', '#bfb4d6', 16); return; }
    var mul = DEF && DEF.dmgMul ? DEF.dmgMul(b, WK) : 1; if (mul !== 1 && !quiet) { if (mul < 1) { if (Math.random() < 0.3) floatText(x, y - 26, 'ARMOR', '#9fe8ff', 15); } else floatText(x, y - 26, 'WEAK SPOT', '#ffd166', 16); }
    d = Math.round(d * mul * rand(0.92, 1.08)); if (d <= 0) return; b.hp = Math.max(0, b.hp - d); b.flash = 1; b.chipHold = 0.6;
    floatText(x + rand(-14, 14), y, String(d), d >= 60 ? '#ffd166' : '#fff', d >= 60 ? 30 : 22, true);
    burst(x, y, 6, DEF ? DEF.parts : 'gold', 260);
    prog.hp = b.hp; if (now() - (G.savedAt || 0) > 1200) { G.savedAt = now(); save(prog); }
    var ph = phaseOf(b.hp);
    if (b.hp <= 0) { kill(); return; }
    if (ph !== b.phase) { b.phase = ph; b.state = 'roar'; b.st = 0; G.bul.length = 0; G.haz.length = 0; G.beams.length = 0; sfx('pb_roar'); G.shake = 26; G.flash = 0.6; G.flashC = DEF ? DEF.flash : ph === 3 ? '255,60,40' : '255,200,90'; G.banner = { text: DEF ? DEF.phaseText[ph] : ph === 2 ? 'THE SANDS RISE' : 'THE SUN BURNS RED', sub: 'Phase ' + (ph === 2 ? 'II' : 'III'), t: 0 }; }
  }
  function hurtMob(m, d, a) { m.hp -= d; m.flash = 1; floatText(m.x, m.y - 40, String(Math.round(d)), '#fff', 17); if (a) { m.vx += a.x * 300; m.vy += a.y * 300; } if (m.hp <= 0) { m.dead = true; burst(m.x, m.y - 12, 14, DEF ? DEF.parts : m.k === 'scarab' ? 'green' : 'sand', 260); sfx('pop'); } }
  function hurtPlayer(d, x, y, kb) {
    var p = G.p; if (!p || p.dead || p.ifr > 0 || G.won) return false;
    if (p.shield > 0) { p.ifr = 0.25; burst(p.x, p.y - 30, 10, 'star', 200); sfx('hit'); return false; }
    p.hp -= d; p.ifr = 0.75; p.hurt = 1; sfx('hurt'); G.shake = Math.max(G.shake, 10); G.flash = 0.35; G.flashC = '255,40,40';
    floatText(p.x, p.y - 70, '-' + d, '#ff6b6b', 22, true);
    if (kb && x != null) { var dx = p.x - x, dy = p.y - y, dd = Math.hypot(dx, dy) || 1; p.vx += dx / dd * kb; p.vy += dy / dd * kb; }
    if (p.hp <= 0) { p.hp = 0; p.dead = true; G.slow = 0.25; G.slowT = 1.2; burst(p.x, p.y - 30, 30, 'red', 300); sfx('lose'); setTimeout(function () { if (G && api.active) { G.slow = 1; deathScreen(); } }, 1400); }
    return true;
  }
  function kill() {
    var b = G.boss; b.dying = 0.001; b.state = 'dead'; G.bul.length = 0; G.haz.length = 0; G.beams.length = 0; G.mobs.forEach(function (m) { m.dead = true; burst(m.x, m.y, 10, 'gold', 200); });
    G.slow = 0.3; G.slowT = 2.2; sfx('pb_roar'); G.shake = 30; prog.hp = 0; save(prog);
  }
  function finishWin() {
    G.won = true; prog.beaten = true; prog.hp = BOSS_MAX; var secs = Math.round(prog.secs); prog.secs = 0; prog.deaths = 0; save(prog);
    sfx('bigwin');
    fetch(DEF ? '/api/arcade/boss' : '/api/arcade/pyramid', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ secs: secs, boss: DEF ? DEF.id : 'pyramid' }) })
      .then(function (r) { return r.json(); }).then(function (r) { victoryScreen(r || {}); }, function () { victoryScreen({ error: true }); });
  }

  // ---------------------------------------------------------------- particles & text
  var PCOL = { ice: ['#bff8ff', '#7fdcff', '#ffffff'], steel: ['#c9d3df', '#ffd166', '#8a96a8'], void: ['#b07cff', '#5cf2ff', '#ff6ec7'], gold: ['#ffd166', '#fff3b0', '#ffb703'], fire: ['#ff8a3d', '#ffd166', '#ff4b2b'], sand: ['#e6c274', '#c9a05a', '#f4dfa6'], red: ['#ff4b5c', '#ff8a95'], green: ['#7bff8a', '#2bd576'], cyan: ['#5cf2ff', '#bff8ff'], star: ['#ffffff', '#bff8ff', '#ffd166'] };
  function burst(x, y, n, kind, sp) { var cols = PCOL[kind] || PCOL.gold; for (var i = 0; i < n && G.parts.length < 700; i++) { var a = rand(0, TAU), s = rand(0.2, 1) * (sp || 200); G.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rand(0.35, 0.8), t: 0, r: rand(2, 5), col: cols[(Math.random() * cols.length) | 0], g: kind === 'sand' ? 200 : 60, add: kind !== 'sand' }); } }
  function ring(x, y, col, r, life, w) { G.parts.push({ ring: true, x: x, y: y, r: r, life: life || 0.5, t: 0, col: col, w: w || 8 }); }
  function floatText(x, y, s, col, size, pop) { if (G.txt.length > 60) G.txt.shift(); G.txt.push({ x: x, y: y, s: s, col: col, size: size || 18, t: 0, life: 0.9, pop: pop }); }

  // ---------------------------------------------------------------- boss brain
  var POOL = { 1: ['slam', 'rings', 'beam', 'scarabs', 'slam'], 2: ['slam2', 'rings', 'beam', 'scarabs', 'pillars', 'mummies', 'slam2'], 3: ['slam3', 'rings3', 'beam2', 'pillars', 'meteors', 'sunburst', 'scarabs', 'slam3', 'meteors'] };
  function nextAttack(b) {
    var pool = POOL[b.phase].filter(function (k) { return k !== b.last && !(k === 'mummies' && G.mobs.filter(function (m) { return m.k === 'mummy'; }).length >= 2); });
    var k = pool[(Math.random() * pool.length) | 0]; b.last = k; b.count++; return k;
  }
  // Kit handed to plug-in bosses so they can use the same effects and damage rules.
  var K = { get G() { return G; }, get p() { return G && G.p; }, hurtPlayer: function (d, x, y, kb) { return hurtPlayer(d, x, y, kb); }, hurtMob: function (m, d, a) { hurtMob(m, d, a); }, burst: function (x, y, n, k, sp) { burst(x, y, n, k, sp); }, ring: function (x, y, col, r, life, w) { ring(x, y, col, r, life, w); },
    floatText: function (x, y, s, col, size, pop) { floatText(x, y, s, col, size, pop); }, glow: function (col, n) { return glowSprite(col, n); }, sfx: sfx, rand: rand, clamp: clamp, lerp: lerp, ease: ease, easeOut: easeOut, ARENA_R: ARENA_R, OL: OL, TAU: TAU, A: A, rrect: function (x, a, b2, w, h, r) { rrect(x, a, b2, w, h, r); }, get W() { return W; }, get H() { return H; } };
  api.kit = K;
  // Kit for boss-specific weapons (bossweapons.js).
  var WK = Object.create(K);
  WK.hurtBoss = function (d, x, y, q) { hurtBoss(d, x, y, q); }; WK.bossDist = function (x, y) { return bossDist(x, y); }; WK.inArc = inArc; WK.hitstop = function (s) { hitstop(s); };
  WK.aim = function () { return aimVec(); }; WK.burnBoss = function (dps, secs) { var b = G.boss; b.burn = { t: Math.max((b.burn && b.burn.t) || 0, secs), dps: Math.max((b.burn && b.burn.t > 0 && b.burn.dps) || 0, dps), acc: (b.burn && b.burn.acc) || 0 }; };
  Object.defineProperty(WK, 'BOSS_HIT', { get: function () { return BOSS_HIT; } });
  api.wkit = WK;
  function defTick(dt) {
    var b = G.boss, p = G.p, t = G.t;
    b.flash = Math.max(0, b.flash - dt * 6);
    if (b.chipHold > 0) b.chipHold -= dt; else b.chip = Math.max(b.hp, b.chip - b.max * 0.25 * dt);
    if (b.dying) {
      b.dying += dt; b.x += Math.sin(t * 60) * 1.5;
      if (Math.random() < 0.5) burst(b.x + rand(-140, 140), b.y + rand(-220, 120), 3, DEF.parts, 300);
      if (b.dying > 2.3 && !b.boom) { b.boom = true; G.flash = 1; G.flashC = DEF.flash; G.shake = 40; burst(b.x, b.y - 60, 160, DEF.parts, 900); burst(b.x, b.y - 60, 80, 'star', 700); ring(b.x, b.y - 60, DEF.color, 900, 1.2, 30); sfx('boom'); }
      if (b.dying > 4.2 && !G.won) finishWin();
      return;
    }
    if (DEF.move) DEF.move(b, dt, K);
    b.st += dt; b.eye = Math.max(0, b.eye - dt * 1.5); b.charge = Math.max(0, b.charge - dt);
    if (b.state === 'roar') { b.eye = 1; if (b.st > 1.8) { b.state = 'idle'; b.st = 0; b.gap = 0.8; ring(b.x, b.y, DEF.color, 600, 0.7, 20); if (p && !p.dead && Math.hypot(p.x - b.x, p.y - b.y) < 520) hurtPlayer(12, b.x, b.y, 700); } return; }
    if (!p || p.dead || G.paused) return;
    if (b.state === 'idle') {
      if (b.st > b.gap) { var pool = DEF.pool[b.phase].filter(function (k) { return k !== b.last && (!DEF.can || DEF.can(k, b, K)); }); if (!pool.length) pool = DEF.pool[b.phase]; var k = pool[(Math.random() * pool.length) | 0]; b.last = k; b.count++; b.state = k; b.st = 0; b.data = {}; }
      return;
    }
    var fn = DEF.attacks[b.state], done = !fn || fn(b, b.data, dt, K);
    if (done) { b.state = 'idle'; b.st = 0; b.gap = [0, 1.15, 0.85, 0.6][b.phase] + rand(0, 0.35); }
  }
  function bossTick(dt) {
    if (DEF) return defTick(dt);
    var b = G.boss, p = G.p, t = G.t;
    b.flash = Math.max(0, b.flash - dt * 6);
    if (b.chipHold > 0) b.chipHold -= dt; else b.chip = Math.max(b.hp, b.chip - b.max * 0.25 * dt);
    if (b.dying) {
      b.dying += dt; b.x += Math.sin(t * 60) * 1.5;
      if (Math.random() < 0.5) burst(b.x + rand(-140, 140), b.y + rand(-220, 120), 3, Math.random() < 0.5 ? 'gold' : 'star', 300);
      if (b.dying > 2.3 && !b.boom) { b.boom = true; G.flash = 1; G.flashC = '255,240,200'; G.shake = 40; burst(b.x, b.y - 60, 160, 'gold', 900); burst(b.x, b.y - 60, 80, 'star', 700); ring(b.x, b.y - 60, '#fff3b0', 900, 1.2, 30); sfx('boom'); }
      if (b.dying > 4.2 && !G.won) finishWin();
      return;
    }
    // drift and hover
    var fx = Math.sin(t * 0.35) * 170; b.x = lerp(b.x, fx, dt * 0.9); b.y = -300 + Math.sin(t * 1.3) * 10;
    b.hands.forEach(function (hd) { if (hd.free !== false) { hd.tx = b.x + hd.s * (250 + Math.sin(t * 1.1 + hd.s) * 16); hd.ty = b.y + 60 + Math.cos(t * 1.4 + hd.s) * 14; hd.tz = 70; hd.open = lerp(hd.open, 0, dt * 4); } });
    b.st += dt; b.eye = Math.max(0, b.eye - dt * 1.5); b.charge = Math.max(0, b.charge - dt);
    if (b.state === 'roar') { b.eye = 1; b.hands.forEach(function (hd) { hd.tz = 160; hd.open = 1; }); if (b.st > 1.8) { b.state = 'idle'; b.st = 0; b.gap = 0.8; b.hands.forEach(function (hd) { hd.free = true; hd.slamming = false; }); ring(b.x, b.y, '#ffd166', 600, 0.7, 20); if (p && !p.dead && Math.hypot(p.x - b.x, p.y - b.y) < 520) hurtPlayer(12, b.x, b.y, 700); } return; }
    if (!p || p.dead || G.paused) return;
    if (b.state === 'idle') { if (b.st > b.gap) { b.state = nextAttack(b); b.st = 0; b.step = 0; b.data = {}; } return; }
    var gap = [0, 1.15, 0.85, 0.6][b.phase], done = false, d = b.data;
    switch (b.state) {
      case 'slam': case 'slam2': case 'slam3': {
        var n = b.state === 'slam' ? 1 : b.state === 'slam2' ? 2 : 3, tel = b.phase === 3 ? 0.62 : 0.8;
        if (d.i == null) { d.i = 0; d.next = 0; }
        if (d.i < n && b.st >= d.next) {
          var hd = b.hands[d.i % 2], lead = 0.35, tx = clamp(p.x + p.vx * lead, -ARENA_R + 60, ARENA_R - 60), ty = clamp(p.y + p.vy * lead, -ARENA_R + 60, ARENA_R - 60);
          hd.free = false; hd.tx = tx; hd.ty = ty; hd.tz = 240; hd.open = 1;
          G.haz.push({ k: 'slam', x: tx, y: ty, r: 125, t: 0, tel: tel, hand: hd, n: d.i });
          d.i++; d.next = b.st + (b.phase === 3 ? 0.42 : 0.55);
        }
        if (d.i >= n && b.st > d.next + tel + 0.6) done = true; break;
      }
      case 'beam': case 'beam2': {
        if (!d.a0) { d.a0 = Math.atan2(p.y - (b.y - 120), p.x - b.x); d.dir = Math.random() < 0.5 ? -1 : 1; sfx('pb_charge'); }
        b.eye = 1;
        if (b.st < 0.95) { if (!d.tel) { d.tel = true; G.beams.push({ tel: true, a: d.a0 - d.dir * 0.55, x: b.x, y: b.y - 120, t: 0, life: 0.95 }); if (b.state === 'beam2') G.beams.push({ tel: true, a: d.a0 + d.dir * 0.55, x: b.x, y: b.y - 120, t: 0, life: 0.95 }); } }
        else if (!d.fire) { d.fire = true; sfx('pb_beam'); G.shake = Math.max(G.shake, 8); G.beams.push({ a: d.a0 - d.dir * 0.55, va: d.dir * 1.1 / 1.4, x: b.x, y: b.y - 120, t: 0, life: 1.4, w: 52 }); if (b.state === 'beam2') G.beams.push({ a: d.a0 + d.dir * 0.55, va: -d.dir * 1.1 / 1.4, x: b.x, y: b.y - 120, t: 0, life: 1.4, w: 52 }); }
        if (b.st > 2.6) done = true; break;
      }
      case 'rings': case 'rings3': {
        var waves = b.state === 'rings3' ? 5 : b.phase === 2 ? 4 : 3, N = [0, 18, 22, 26][b.phase], spd = [0, 250, 290, 330][b.phase];
        if (d.w == null) { d.w = 0; d.next = 0.35; b.charge = 0.5; }
        if (d.w < waves && b.st >= d.next) {
          var gapAt = Math.atan2(p.y - b.y, p.x - b.x) + rand(-0.8, 0.8), off = b.state === 'rings3' ? d.w * 0.21 : rand(0, 1);
          for (var i = 0; i < N; i++) { var an = off + i / N * TAU, da = Math.atan2(Math.sin(an - gapAt), Math.cos(an - gapAt)); if (Math.abs(da) < 0.34) continue; G.bul.push({ x: b.x, y: b.y - 60, vx: Math.cos(an) * spd, vy: Math.sin(an) * spd, r: 13, d: 14, life: 4.5, k: 'sun' }); }
          sfx('pb_shot'); d.w++; d.next = b.st + 0.62;
        }
        if (d.w >= waves && b.st > d.next + 0.5) done = true; break;
      }
      case 'scarabs': {
        if (!d.done) { d.done = true; var cnt = [0, 5, 7, 9][b.phase]; for (var s = 0; s < cnt; s++) { var a2 = rand(0, TAU); G.mobs.push({ k: 'scarab', x: b.x + Math.cos(a2) * 80, y: b.y + 140 + Math.sin(a2) * 30, vx: Math.cos(a2) * 200, vy: 120, hp: 26, max: 26, r: 18, spd: rand(165, 215), wob: rand(0, TAU), flash: 0 }); } burst(b.x, b.y + 150, 30, 'sand', 300); sfx('pop'); }
        if (b.st > 1.3) done = true; break;
      }
      case 'pillars': {
        if (!d.done) { d.done = true; var np = b.phase === 3 ? 10 : 7; G.haz.push({ k: 'pillar', x: p.x, y: p.y, r: 78, t: 0, tel: 1.0 }); for (var q = 1; q < np; q++) { var ra = rand(80, 520), aa = rand(0, TAU); G.haz.push({ k: 'pillar', x: clamp(p.x + Math.cos(aa) * ra, -ARENA_R + 70, ARENA_R - 70), y: clamp(p.y + Math.sin(aa) * ra, -ARENA_R + 70, ARENA_R - 70), r: 78, t: -q * 0.08, tel: 1.0 }); } }
        if (b.st > 2.2) done = true; break;
      }
      case 'mummies': {
        if (!d.done) { d.done = true; [-1, 1].forEach(function (sg) { var mx = sg * 640, my = 220; G.mobs.push({ k: 'mummy', x: mx, y: my, vx: 0, vy: 0, hp: 120, max: 120, r: 26, spd: 125, cd: 1, wind: 0, flash: 0, rise: 0.9 }); burst(mx, my, 24, 'sand', 260); }); sfx('pb_charge'); }
        if (b.st > 1.4) done = true; break;
      }
      case 'meteors': {
        if (d.n == null) { d.n = 0; d.next = 0; }
        if (d.n < 12 && b.st >= d.next) { var ma = rand(0, TAU), mr = d.n % 3 === 0 ? 0 : rand(60, 420); G.haz.push({ k: 'meteor', x: clamp(p.x + p.vx * 0.5 + Math.cos(ma) * mr, -ARENA_R + 60, ARENA_R - 60), y: clamp(p.y + p.vy * 0.5 + Math.sin(ma) * mr, -ARENA_R + 60, ARENA_R - 60), r: 86, t: 0, tel: 0.85 }); d.n++; d.next = b.st + 0.2; }
        if (d.n >= 12 && b.st > d.next + 1.2) done = true; break;
      }
      case 'sunburst': {
        b.eye = 1; b.charge = 1;
        if (b.st < 1.4) { if (Math.random() < 0.7) { var ca = rand(0, TAU); G.parts.push({ x: b.x + Math.cos(ca) * 300, y: b.y - 60 + Math.sin(ca) * 300, vx: -Math.cos(ca) * 400, vy: -Math.sin(ca) * 400, life: 0.7, t: 0, r: 4, col: '#ff6b3d', g: 0, add: true }); } if (!d.snd) { d.snd = true; sfx('pb_charge'); } }
        else if (b.st < 4.4) { d.acc = (d.acc || 0) + dt; while (d.acc > 0.09) { d.acc -= 0.09; d.k = (d.k || 0) + 1; for (var arm = 0; arm < 4; arm++) { var sa = d.k * 0.23 + arm * TAU / 4; G.bul.push({ x: b.x, y: b.y - 60, vx: Math.cos(sa) * 260, vy: Math.sin(sa) * 260, r: 12, d: 12, life: 4, k: 'red' }); } } if (!d.snd2) { d.snd2 = true; sfx('pb_beam'); } }
        else done = true; break;
      }
    }
    if (done) { b.state = 'idle'; b.st = 0; b.gap = gap + rand(0, 0.35); b.hands.forEach(function (hd) { hd.free = true; }); }
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    var p = G.p, b = G.boss; G.t += dt;
    if (G.slowT > 0) { G.slowT -= dt / Math.max(0.2, G.slow); if (G.slowT <= 0) G.slow = 1; }
    G.shake = Math.max(0, G.shake - dt * 40); G.flash = Math.max(0, G.flash - dt * 1.6);
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 3) G.banner = null; }
    if (p && !p.dead && !G.won && !b.dying) prog.secs += dt;
    // player
    if (p && !p.dead) {
      var ix = 0, iy = 0;
      if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1; if (keys.w || keys.arrowup) iy -= 1; if (keys.s || keys.arrowdown) iy += 1;
      if (joy.id != null) { ix = joy.x; iy = joy.y; }
      var il = Math.hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; il = 1; }
      p.ifr = Math.max(0, p.ifr - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt); p.ab = Math.max(0, p.ab - dt); p.atk = Math.max(0, p.atk - dt); p.comboT -= dt; p.swing = Math.max(0, p.swing - dt); p.hurt = Math.max(0, p.hurt - dt * 4);
      if ((p.lo.key === 'mage' || p.lo.regen) && p.hp < p.max) p.hp = Math.min(p.max, p.hp + 1.6 * dt);
      p.chill = Math.max(0, (p.chill || 0) - dt);
      var spd = p.lo.spd * (p.atk > 0 && p.lo.key === 'bow' ? 0.8 : 1) * (p.chill > 0 ? 0.6 : 1) * (G.slowMove || 1);
      if (p.cleave > 0) {
        p.cleave -= dt; p.vx = p.dx * 1150; p.vy = p.dy * 1150; p.ghosts.push({ x: p.x, y: p.y, t: 0 });
        if (!p.hitSet.boss && bossDist(p.x, p.y - 30) < 90) { p.hitSet.boss = 1; hurtBoss(150, p.x, p.y - 70); sfx('crit'); hitstop(0.08); G.shake = 14; }
        G.mobs.forEach(function (m, i) { if (!p.hitSet['m' + i] && Math.hypot(m.x - p.x, m.y - p.y) < 110) { p.hitSet['m' + i] = 1; hurtMob(m, 140, { x: p.dx, y: p.dy }); } });
        if (Math.random() < 0.9) burst(p.x, p.y - 30, 2, 'gold', 120);
      } else if (p.dodge > 0) { p.dodge -= dt; p.vx = p.dx * 1180; p.vy = p.dy * 1180; p.ghosts.push({ x: p.x, y: p.y, t: 0 }); }
      else { var tvx = ix * spd, tvy = iy * spd, k = 1 - Math.exp(-dt * 14); p.vx = lerp(p.vx, tvx, k); p.vy = lerp(p.vy, tvy, k); }
      p.x += p.vx * dt; p.y += p.vy * dt;
      var pr = Math.hypot(p.x, p.y); if (pr > ARENA_R - 30) { p.x *= (ARENA_R - 30) / pr; p.y *= (ARENA_R - 30) / pr; }
      // can't walk through the boss
      var bdx = p.x - b.x, bdy = p.y - (b.y + 40), bd = Math.hypot(bdx, bdy); if (bd < BOSS_HIT + 40 && bd > 0 && !b.dying) { p.x = b.x + bdx / bd * (BOSS_HIT + 40); p.y = b.y + 40 + bdy / bd * (BOSS_HIT + 40); }
      p.mv = il > 0.1 || p.dodge > 0; if (p.mv) p.walk += dt * 11;
      var aim = aimVec(); if (!touch || il < 0.1) { p.ax = aim.x; p.ay = aim.y; } else { p.ax = ix; p.ay = iy; if (tAtk) { p.ax = aim.x; p.ay = aim.y; } }
      p.dir = Math.abs(p.ax) > Math.abs(p.ay) ? (p.ax < 0 ? 1 : 2) : (p.ay < 0 ? 3 : 0);
      var held = (mouse.down || tAtk) && !G.paused;
      if (p.lo.tick) p.lo.tick(p, dt, held, WK);
      if (p.lo.release && p.wasHeld && !held) p.lo.release(p, aimVec(), WK);
      p.wasHeld = held;
      if (held) attack();
      // ankh: a heal that shows up now and then
      G.ankhT -= dt; if (!G.ankh && G.ankhT <= 0) { var aa = rand(0, TAU), ar = rand(200, 560); G.ankh = { x: Math.cos(aa) * ar, y: 200 + Math.sin(aa) * ar * 0.6, t: 0 }; G.ankhT = 22; }
      if (G.ankh) { G.ankh.t += dt; if (Math.hypot(G.ankh.x - p.x, G.ankh.y - p.y) < 50) { p.hp = Math.min(p.max, p.hp + Math.round(p.max * 0.35)); floatText(p.x, p.y - 80, '+' + Math.round(p.max * 0.35), '#7bff8a', 24, true); burst(p.x, p.y - 30, 24, 'green', 260); sfx('pb_heal'); G.ankh = null; } else if (G.ankh.t > 12) G.ankh = null; }
    }
    p && p.ghosts && (p.ghosts = p.ghosts.filter(function (g) { g.t += dt; return g.t < 0.25; }));
    bossTick(dt);
    // hands glide
    b.hands.forEach(function (hd) { var k2 = 1 - Math.exp(-dt * (hd.slamming ? 26 : 7)); hd.x = lerp(hd.x, hd.tx, k2); hd.y = lerp(hd.y, hd.ty, k2); hd.z = lerp(hd.z, hd.tz, 1 - Math.exp(-dt * (hd.slamming ? 30 : 6))); });
    // hazards
    G.haz = G.haz.filter(function (hz) {
      hz.t += dt; var u = hz.t / hz.tel;
      if (hz.k === 'slam' && hz.hand) { hz.hand.tx = hz.x; hz.hand.ty = hz.y; if (u > 0.82) { hz.hand.slamming = true; hz.hand.tz = 0; } }
      if (u >= 1 && !hz.hit) {
        hz.hit = true;
        if (p && !p.dead && !hz.noHit && Math.hypot(p.x - hz.x, p.y - hz.y) < hz.r + 10) hurtPlayer(hz.d || (hz.k === 'slam' ? 24 : hz.k === 'meteor' ? 22 : 20), hz.x, hz.y, hz.kb != null ? hz.kb : 520);
        if (DEF && DEF.onHaz) DEF.onHaz(hz, K);
        G.mobs.forEach(function (m) { if (m.k === 'scarab' && Math.hypot(m.x - hz.x, m.y - hz.y) < hz.r) hurtMob(m, 999); });
        if (hz.k === 'slam') { sfx('pb_slam'); G.shake = Math.max(G.shake, 16); burst(hz.x, hz.y, 30, 'sand', 380); ring(hz.x, hz.y, '#f4dfa6', hz.r * 1.6, 0.45, 12); hz.hand.open = 0; if (G.boss.phase === 3) for (var i = 0; i < 10; i++) { var an = i / 10 * TAU; G.bul.push({ x: hz.x, y: hz.y, vx: Math.cos(an) * 230, vy: Math.sin(an) * 230, r: 11, d: 12, life: 2.2, k: 'sand' }); } setTimeout(function () { if (hz.hand) { hz.hand.slamming = false; hz.hand.tz = 140; } }, 260); }
        else if (hz.k === 'pillar') { sfx('pb_slam'); G.shake = Math.max(G.shake, 7); burst(hz.x, hz.y, 26, 'sand', 340); hz.col = 0.6; }
        else if (hz.k === 'meteor') { sfx('boom'); G.shake = Math.max(G.shake, 10); burst(hz.x, hz.y, 30, 'star', 420); ring(hz.x, hz.y, '#bff8ff', hz.r * 1.5, 0.4, 10); }
      }
      if (DEF && DEF.hazTick && hz.t >= hz.tel) DEF.hazTick(hz, dt, K);
      return hz.t < hz.tel + (hz.stay != null ? hz.stay : hz.k === 'pillar' ? 0.7 : 0.25);
    });
    // beams
    G.beams = G.beams.filter(function (bm) {
      bm.t += dt; if (!bm.fixed) { bm.x = b.x + (bm.ox || 0); bm.y = b.y - (bm.oy != null ? bm.oy : 120); } if (bm.va) bm.a += bm.va * dt;
      if (!bm.tel && p && !p.dead) { var dx = p.x - bm.x, dy = p.y - 30 - bm.y, along = dx * Math.cos(bm.a) + dy * Math.sin(bm.a), perp = Math.abs(-dx * Math.sin(bm.a) + dy * Math.cos(bm.a)); if (along > 0 && along < (bm.len || 1e9) && perp < bm.w / 2 + 14) { if (hurtPlayer(bm.d || 16, bm.x, bm.y, 380)) burst(p.x, p.y - 30, 10, 'fire', 200); } }
      return bm.t < bm.life;
    });
    // bullets
    G.bul = G.bul.filter(function (q) {
      if (q.acc) { q.vx *= 1 + q.acc * dt; q.vy *= 1 + q.acc * dt; } if (q.turn) { var qa = Math.atan2(q.vy, q.vx) + q.turn * dt, qs = Math.hypot(q.vx, q.vy); q.vx = Math.cos(qa) * qs; q.vy = Math.sin(qa) * qs; }
      if (q.home && p && !p.dead) { var ha = Math.atan2(p.y - 26 - q.y, p.x - q.x), hs = Math.hypot(q.vx, q.vy), ca = Math.atan2(q.vy, q.vx), dA = Math.atan2(Math.sin(ha - ca), Math.cos(ha - ca)); ca += clamp(dA, -q.home * dt, q.home * dt); q.vx = Math.cos(ca) * hs; q.vy = Math.sin(ca) * hs; }
      if (q.wait > 0) { q.wait -= dt; } else { q.x += q.vx * dt; q.y += q.vy * dt; } q.life -= dt;
      if (p && !p.dead && Math.hypot(q.x - p.x, q.y - (p.y - 26)) < q.r + 14) { if (hurtPlayer(q.d, q.x, q.y, 260)) { burst(q.x, q.y, 8, q.pk || (q.k === 'red' ? 'red' : 'fire'), 180); if (q.slow && p) p.chill = Math.max(p.chill || 0, q.slow); return false; } }
      return q.life > 0 && Math.hypot(q.x, q.y) < ARENA_R + 200;
    });
    // player shots
    if (b.burn && b.burn.t > 0 && !b.dying) { b.burn.t -= dt; b.burn.acc = (b.burn.acc || 0) + b.burn.dps * dt; if (b.burn.acc >= 12) { var bd0 = Math.floor(b.burn.acc); b.burn.acc -= bd0; hurtBoss(bd0, b.x + rand(-60, 60), b.y - rand(40, 160), true); } if (Math.random() < 0.5) burst(b.x + rand(-90, 90), b.y - rand(20, 200), 1, 'fire', 90); }
    G.shots = G.shots.filter(function (s) {
      if (s.upd && s.upd(s, dt, WK) === false) return false;
      if (s.home && !b.dying) { var ha = Math.atan2(b.y - 40 - s.y, b.x - s.x), hs = Math.hypot(s.vx, s.vy), ca = Math.atan2(s.vy, s.vx), dA = Math.atan2(Math.sin(ha - ca), Math.cos(ha - ca)); ca += clamp(dA, -s.home * dt, s.home * dt); s.vx = Math.cos(ca) * hs; s.vy = Math.sin(ca) * hs; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (s.k === 'fire' && Math.random() < 0.6) G.parts.push({ x: s.x, y: s.y, vx: rand(-30, 30), vy: rand(-30, 30), life: 0.3, t: 0, r: rand(3, 6), col: Math.random() < 0.5 ? '#ff8a3d' : '#ffd166', g: -40, add: true });
      var dead = false;
      if (!s.hit.boss && !b.dying && Math.hypot(s.x - b.x, s.y - (b.y - 40)) < BOSS_HIT + 8) { s.hit.boss = 1; hurtBoss(s.d, s.x, s.y); sfx('hit'); if (s.onHit) s.onHit(s, null, WK); if (s.k === 'fire') { burst(s.x, s.y, 16, 'fire', 280); ring(s.x, s.y, '#ff8a3d', 80, 0.3, 6); } if (!s.pierce) dead = true; }
      if (!dead) G.mobs.forEach(function (m, i) { if (dead || s.hit['m' + i] || m.dead) return; if (Math.hypot(s.x - m.x, s.y - (m.y - 14)) < m.r + 8) { s.hit['m' + i] = 1; hurtMob(m, s.d * (s.k === 'fire' ? 1.4 : 1.2), { x: s.vx / 1000, y: s.vy / 1000 }); if (s.k === 'fire') { burst(s.x, s.y, 12, 'fire', 240); G.mobs.forEach(function (m2) { if (m2 !== m && Math.hypot(m2.x - s.x, m2.y - s.y) < 80) hurtMob(m2, 16); }); } if (!s.pierce) dead = true; } });
      return !dead && s.life > 0;
    });
    // mobs
    G.mobs = G.mobs.filter(function (m) {
      if (m.dead) return false; m.flash = Math.max(0, m.flash - dt * 6);
      if (m.rise > 0) { m.rise -= dt; return true; }
      if (m.stun > 0) { m.stun -= dt; m.vx *= 0.85; m.vy *= 0.85; if (Math.random() < 0.3) burst(m.x + rand(-20, 20), m.y - rand(10, 50), 1, 'steel', 80); }
      else if (DEF && DEF.mobTick) { if (p && !p.dead) DEF.mobTick(m, dt, K); }
      else if (p && !p.dead) {
        var dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 1;
        if (m.k === 'scarab') { m.wob += dt * 9; var sa = Math.atan2(dy, dx) + Math.sin(m.wob) * 0.6; m.vx = lerp(m.vx, Math.cos(sa) * m.spd, dt * 3); m.vy = lerp(m.vy, Math.sin(sa) * m.spd, dt * 3); if (d < m.r + 18) { hurtPlayer(10, m.x, m.y, 300); m.dead = true; burst(m.x, m.y, 16, 'green', 260); sfx('pop'); return false; } }
        else { m.cd -= dt; if (m.wind > 0) { m.wind -= dt; m.vx *= 0.8; m.vy *= 0.8; if (m.wind <= 0) { if (d < 95) hurtPlayer(14, m.x, m.y, 420); burst(m.x + dx / d * 50, m.y + dy / d * 50, 10, 'sand', 200); sfx('swing'); m.cd = 1.1; } } else if (d < 80 && m.cd <= 0) { m.wind = 0.5; } else { m.vx = lerp(m.vx, dx / d * m.spd, dt * 4); m.vy = lerp(m.vy, dy / d * m.spd, dt * 4); } m.walk = (m.walk || 0) + dt * 6; }
      }
      m.x += m.vx * dt; m.y += m.vy * dt; var r = Math.hypot(m.x, m.y); if (r > ARENA_R - 30) { m.x *= (ARENA_R - 30) / r; m.y *= (ARENA_R - 30) / r; }
      return true;
    });
    // particles
    G.parts = G.parts.filter(function (q) { q.t += dt; if (!q.ring) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g || 0) * dt; q.vx *= 0.97; q.vy *= 0.97; } return q.t < q.life; });
    G.txt = G.txt.filter(function (q) { q.t += dt; q.y -= 50 * dt; return q.t < q.life; });
    // camera: keep both you and the boss on screen, leaning toward you
    if (p) {
      // frame from the top of the boss's sun disk to just under you, with room for the HUD
      var top = b.y - 360, bot = Math.max(p.y + 90, b.y + 330), left = Math.min(p.x, b.x - 300) - 90, right = Math.max(p.x, b.x + 300) + 90;
      var hudTop = 90, hudBot = touch ? 190 : 110, tz = clamp(Math.min(W / (right - left), (H - hudTop - hudBot) / (bot - top)), 0.42, 1.1);
      var tx = (left + right) / 2, ty = (top + bot) / 2 - (hudTop - hudBot) / 2 / tz;
      if (Math.abs(p.x - b.x) > 900 || Math.abs(p.y - b.y) > 1300) { tx = lerp(tx, p.x, 0.5); ty = lerp(ty, p.y, 0.5); }
      var kc = 1 - Math.exp(-dt * 5); G.cam.x = lerp(G.cam.x, tx, kc); G.cam.y = lerp(G.cam.y, ty, kc); G.cam.z = lerp(G.cam.z, tz, 1 - Math.exp(-dt * 2.5));
    }
  }

  // ---------------------------------------------------------------- drawing
  var floorCv = null, spr = {};
  function glowSprite(col, n) { var k = col + n; if (spr[k]) return spr[k]; var s = document.createElement('canvas'); s.width = s.height = n; var x = s.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, col); g.addColorStop(0.25, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); spr[k] = s; return s; }
  function buildFloor() {
    if (floorCv) return; var S = 1800, f = document.createElement('canvas'); f.width = f.height = S; var x = f.getContext('2d'), cx = S / 2, cy = S / 2, R = ARENA_R;
    x.fillStyle = '#120c08'; x.fillRect(0, 0, S, S);
    x.save(); x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.clip();
    // sandstone slabs
    var tile = 90; for (var yy = 0; yy < S; yy += tile) for (var xx = (yy / tile) % 2 ? -tile / 2 : 0; xx < S; xx += tile) {
      var v = Math.random() * 18 - 9; x.fillStyle = 'rgb(' + (196 + v) + ',' + (158 + v) + ',' + (96 + v * 0.7) + ')'; x.fillRect(xx + 2, yy + 2, tile - 4, tile - 4);
      x.fillStyle = 'rgba(255,240,200,.18)'; x.fillRect(xx + 2, yy + 2, tile - 4, 5); x.fillStyle = 'rgba(80,50,20,.22)'; x.fillRect(xx + 2, yy + tile - 7, tile - 4, 5);
      if (Math.random() < 0.18) { x.strokeStyle = 'rgba(90,60,25,.45)'; x.lineWidth = 2; x.beginPath(); var sx = xx + rand(10, 80), sy = yy + rand(10, 80); x.moveTo(sx, sy); for (var k2 = 0; k2 < 3; k2++) { sx += rand(-20, 20); sy += rand(-20, 20); x.lineTo(sx, sy); } x.stroke(); }
    }
    // sun mosaic under the boss
    var my = cy - 300; x.save(); x.translate(cx, my); for (var r = 260; r > 40; r -= 44) { x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fillStyle = r % 88 < 44 ? 'rgba(180,110,30,.35)' : 'rgba(255,200,90,.28)'; x.fill(); }
    for (var i = 0; i < 24; i++) { x.rotate(TAU / 24); x.beginPath(); x.moveTo(-14, 270); x.lineTo(0, 340); x.lineTo(14, 270); x.closePath(); x.fillStyle = 'rgba(170,100,30,.4)'; x.fill(); } x.restore();
    // ring of hieroglyphs
    x.save(); x.translate(cx, cy); var GL = ['eye', 'ankh', 'bird', 'wave', 'sun', 'feather', 'scarab'];
    for (var j = 0; j < 56; j++) { x.save(); x.rotate(j / 56 * TAU); x.translate(0, -(R - 70)); x.strokeStyle = 'rgba(90,55,20,.75)'; x.fillStyle = 'rgba(90,55,20,.75)'; x.lineWidth = 4; x.lineCap = 'round'; glyph(x, GL[j % GL.length]); x.restore(); }
    x.beginPath(); x.arc(0, 0, R - 110, 0, TAU); x.strokeStyle = 'rgba(100,60,20,.5)'; x.lineWidth = 6; x.stroke(); x.beginPath(); x.arc(0, 0, R - 30, 0, TAU); x.stroke();
    x.restore(); x.restore();
    // wall
    x.beginPath(); x.arc(cx, cy, R + 40, 0, TAU); x.lineWidth = 60; x.strokeStyle = '#5a4022'; x.stroke(); x.lineWidth = 8; x.strokeStyle = '#2a1a0c'; x.beginPath(); x.arc(cx, cy, R + 12, 0, TAU); x.stroke();
    floorCv = f;
  }
  function glyph(x, k) {
    x.beginPath();
    if (k === 'eye') { x.ellipse(0, 0, 18, 9, 0, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, 5, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-4, 9); x.quadraticCurveTo(-6, 20, 4, 22); x.stroke(); }
    else if (k === 'ankh') { x.ellipse(0, -12, 8, 10, 0, 0, TAU); x.moveTo(0, -2); x.lineTo(0, 24); x.moveTo(-14, 4); x.lineTo(14, 4); x.stroke(); }
    else if (k === 'bird') { x.moveTo(-14, 14); x.quadraticCurveTo(-10, -6, 6, -8); x.lineTo(14, -14); x.moveTo(6, -8); x.quadraticCurveTo(14, 6, 2, 14); x.lineTo(-14, 14); x.stroke(); }
    else if (k === 'wave') { for (var i = 0; i < 3; i++) { x.moveTo(-16, -8 + i * 8); for (var s = 0; s < 4; s++) x.quadraticCurveTo(-12 + s * 8, -12 + i * 8, -8 + s * 8, -8 + i * 8); } x.stroke(); }
    else if (k === 'sun') { x.arc(0, 0, 10, 0, TAU); x.stroke(); x.beginPath(); x.arc(0, 0, 3, 0, TAU); x.fill(); }
    else if (k === 'feather') { x.moveTo(0, 20); x.lineTo(0, -20); x.quadraticCurveTo(12, -6, 0, 14); x.stroke(); }
    else { x.ellipse(0, 4, 11, 14, 0, 0, TAU); x.moveTo(-11, -4); x.lineTo(-18, -12); x.moveTo(11, -4); x.lineTo(18, -12); x.stroke(); }
  }
  function loop() {
    raf = requestAnimationFrame(loop); if (!G) return;
    var tn = now(), dt = Math.min(0.05, (tn - lastNow) / 1000); lastNow = tn;
    if (G.stop > 0) { G.stop -= dt; dt = 0; }
    if (!G.paused || (G.p && G.p.dead) || G.boss.dying) update(dt * (G.slow || 1));
    if (tc && G.p) { tc.ab.style.setProperty('--p', 1 - G.p.ab / G.p.lo.abCd); tc.dg.style.setProperty('--p', 1 - G.p.dodgeCd / 0.85); }
    draw();
  }
  function draw() {
    var x = c, t = G.t, b = G.boss, p = G.p;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.fillStyle = '#07040a'; x.fillRect(0, 0, W, H);
    var sh = G.shake, sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh;
    x.save(); x.translate(W / 2 + sx, H / 2 + sy); x.scale(G.cam.z, G.cam.z); x.translate(-G.cam.x, -G.cam.y);
    if (DEF) { if (!floors[DEF.id]) { var fc = document.createElement('canvas'); fc.width = fc.height = 1800; DEF.floor(fc.getContext('2d'), 1800, ARENA_R, K); floors[DEF.id] = fc; } x.drawImage(floors[DEF.id], -900, -900); }
    else x.drawImage(floorCv, -900, -900);
    // phase tint on the floor
    if (DEF) { if (DEF.tint && DEF.tint[b.phase]) { x.fillStyle = DEF.tint[b.phase]; x.beginPath(); x.arc(0, 0, ARENA_R + 10, 0, TAU); x.fill(); } }
    else if (b.phase >= 2) { x.fillStyle = b.phase === 3 ? 'rgba(120,10,0,.22)' : 'rgba(120,80,20,.12)'; x.beginPath(); x.arc(0, 0, ARENA_R + 10, 0, TAU); x.fill(); }
    // torches
    if (DEF) { if (DEF.decor) DEF.decor(x, t, K); } else for (var i = 0; i < 10; i++) { var a = i / 10 * TAU + 0.31; torch(x, Math.cos(a) * (ARENA_R + 6), Math.sin(a) * (ARENA_R + 6), t + i); }
    // hazards (on the floor)
    G.haz.forEach(function (hz) { if (DEF && DEF.drawHaz && DEF.drawHaz(x, hz, t, K)) return; hazard(x, hz, t); });
    if (G.ankh) ankh(x, G.ankh, t);
    // y-sorted bodies
    var list = [];
    if (p) list.push({ y: p.y, f: function () { drawPlayer(x, p, t); } });
    G.mobs.forEach(function (m) { list.push({ y: m.y, f: function () { if (DEF && DEF.drawMob) DEF.drawMob(x, m, t, K); else drawMob(x, m, t); } }); });
    list.push({ y: b.y + 150, f: function () { if (DEF) DEF.draw(x, b, t, K); else drawBoss(x, b, t); } });
    b.hands.forEach(function (hd) { list.push({ y: hd.y + 10, f: function () { drawHand(x, hd, t, b); } }); });
    list.sort(function (q, r) { return q.y - r.y; }); list.forEach(function (q) { q.f(); });
    // shots, bullets, beams
    x.globalCompositeOperation = 'lighter';
    G.shots.forEach(function (s) { if (s.draw) return; if (s.k === 'arrow') { var an = Math.atan2(s.vy, s.vx); x.save(); x.translate(s.x, s.y); x.rotate(an); x.drawImage(glowSprite('rgba(92,242,255,.9)', 64), -40, -16, 64, 32); x.restore(); } else x.drawImage(glowSprite('rgba(255,140,60,1)', 80), s.x - 28, s.y - 28, 56, 56); });
    G.bul.forEach(function (q) { var col = q.col ? q.col : q.k === 'red' ? 'rgba(255,60,50,1)' : q.k === 'sand' ? 'rgba(255,210,140,1)' : 'rgba(255,190,70,1)'; x.drawImage(glowSprite(col, 64), q.x - q.r * 2.2, q.y - q.r * 2.2, q.r * 4.4, q.r * 4.4); });
    x.globalCompositeOperation = 'source-over';
    G.bul.forEach(function (q) { if (q.draw && DEF && DEF.drawBul) { DEF.drawBul(x, q, t, K); return; } x.beginPath(); x.arc(q.x, q.y, q.r * 0.62, 0, TAU); x.fillStyle = q.core || (q.k === 'red' ? '#ffe0d8' : '#fff8e0'); x.fill(); });
    G.shots.forEach(function (s) { if (s.k !== 'arrow') return; var an = Math.atan2(s.vy, s.vx); x.save(); x.translate(s.x, s.y); x.rotate(an); x.fillStyle = '#e8fbff'; x.fillRect(-26, -2, 30, 4); x.beginPath(); x.moveTo(10, 0); x.lineTo(0, -6); x.lineTo(0, 6); x.closePath(); x.fill(); x.restore(); });
    G.shots.forEach(function (s) { if (s.draw) s.draw(x, s, t, WK); });
    if (G.p && G.p.lo.drawFx) G.p.lo.drawFx(x, G.p, t, WK);
    G.beams.forEach(function (bm) { beam(x, bm, t); });
    // particles
    G.parts.forEach(function (q) {
      var u = q.t / q.life, al = 1 - u;
      if (q.ring) { x.globalAlpha = al; x.strokeStyle = q.col; x.lineWidth = q.w * al + 1; x.beginPath(); x.arc(q.x, q.y, q.r * easeOut(u) + 4, 0, TAU); x.stroke(); x.globalAlpha = 1; return; }
      if (q.add) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = al; x.drawImage(glowSprite(q.col, 32), q.x - q.r * 2, q.y - q.r * 2, q.r * 4, q.r * 4); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; }
      else { x.globalAlpha = al; x.fillStyle = q.col; x.fillRect(q.x - q.r / 2, q.y - q.r / 2, q.r, q.r); x.globalAlpha = 1; }
    });
    // floating numbers
    G.txt.forEach(function (q) { var u = q.t / q.life, sc = q.pop && u < 0.15 ? 0.6 + u / 0.15 * 0.6 : 1; x.save(); x.translate(q.x, q.y); x.scale(sc / G.cam.z * 0.9 + 0.1, sc / G.cam.z * 0.9 + 0.1); x.globalAlpha = Math.min(1, (1 - u) * 2.5); x.font = '700 ' + q.size + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = OL; x.lineJoin = 'round'; x.strokeText(q.s, 0, 0); x.fillStyle = q.col; x.fillText(q.s, 0, 0); x.restore(); });
    x.restore();
    // lighting: dark edges, warm center, phase color
    var vg = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, DEF ? DEF.vignette[b.phase] : b.phase === 3 ? 'rgba(40,0,0,.75)' : 'rgba(10,4,0,.7)'); x.fillStyle = vg; x.fillRect(0, 0, W, H);
    if (DEF) { if (DEF.overlay) DEF.overlay(x, t, b, K); } else if (b.phase >= 2) sandstorm(x, t, b.phase);
    if (G.flash > 0) { x.fillStyle = 'rgba(' + G.flashC + ',' + (G.flash * 0.6) + ')'; x.fillRect(0, 0, W, H); }
    hud(x, t);
  }
  var dust = []; for (var di = 0; di < 70; di++) dust.push({ x: Math.random(), y: Math.random(), s: rand(0.5, 1.6), v: rand(0.6, 1.4) });
  function sandstorm(x, t, ph) { x.fillStyle = ph === 3 ? 'rgba(255,120,80,.35)' : 'rgba(240,210,150,.35)'; dust.forEach(function (d) { var px = ((d.x + t * 0.08 * d.v) % 1) * W, py = ((d.y + Math.sin(t * 0.5 + d.x * 9) * 0.02) % 1) * H; x.fillRect(px, py, 14 * d.s, 2 * d.s); }); }
  function torch(x, tx, ty, t) {
    x.fillStyle = '#3a2614'; x.fillRect(tx - 12, ty - 70, 24, 70); x.fillStyle = '#c99a3a'; x.fillRect(tx - 18, ty - 78, 36, 12);
    var f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06;
    x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(255,150,50,.55)', 128), tx - 110 * f, ty - 190 * f, 220 * f, 220 * f); x.drawImage(glowSprite('rgba(255,210,120,1)', 64), tx - 18 * f, ty - 110 * f, 36 * f, 44 * f); x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#ffe9a8'; x.beginPath(); x.moveTo(tx - 8, ty - 80); x.quadraticCurveTo(tx + Math.sin(t * 9) * 4, ty - 112 * f, tx + 8, ty - 80); x.closePath(); x.fill();
  }
  function ankh(x, a, t) {
    var bob = Math.sin(t * 3) * 6, al = a.t > 9 ? (Math.sin(t * 20) > 0 ? 1 : 0.4) : 1; x.globalAlpha = al;
    x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(120,255,140,.6)', 96), a.x - 48, a.y - 78 + bob, 96, 96); x.globalCompositeOperation = 'source-over';
    x.strokeStyle = OL; x.lineWidth = 11; x.lineCap = 'round'; x.beginPath(); x.ellipse(a.x, a.y - 50 + bob, 11, 14, 0, 0, TAU); x.moveTo(a.x, a.y - 36 + bob); x.lineTo(a.x, a.y - 4 + bob); x.moveTo(a.x - 16, a.y - 30 + bob); x.lineTo(a.x + 16, a.y - 30 + bob); x.stroke();
    x.strokeStyle = '#ffd166'; x.lineWidth = 6; x.stroke(); x.globalAlpha = 1;
  }
  function hazard(x, hz, t) {
    var u = clamp(hz.t / hz.tel, 0, 1);
    if (hz.t < 0) return;
    if (u < 1) {
      var col = hz.k === 'meteor' ? '92,242,255' : '255,70,50';
      x.fillStyle = 'rgba(' + col + ',' + (0.12 + 0.1 * Math.sin(t * 20)) + ')'; x.beginPath(); x.ellipse(hz.x, hz.y, hz.r, hz.r * 0.62, 0, 0, TAU); x.fill();
      x.fillStyle = 'rgba(' + col + ',.35)'; x.beginPath(); x.ellipse(hz.x, hz.y, hz.r * u, hz.r * 0.62 * u, 0, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(' + col + ',.9)'; x.lineWidth = 4; x.beginPath(); x.ellipse(hz.x, hz.y, hz.r, hz.r * 0.62, 0, 0, TAU); x.stroke();
      if (hz.k === 'meteor') { var my = hz.y - (1 - u) * 900; x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(150,240,255,1)', 96), hz.x - 40 + (1 - u) * 300 - 20, my - 40, 80, 80); x.globalCompositeOperation = 'source-over'; x.strokeStyle = 'rgba(190,248,255,.6)'; x.lineWidth = 8; x.beginPath(); x.moveTo(hz.x + (1 - u) * 300, my); x.lineTo(hz.x + (1 - u) * 300 + 90, my - 220); x.stroke(); }
    } else if (hz.k === 'pillar') {
      var v = (hz.t - hz.tel) / 0.7, hh = 260 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) * (1 - Math.max(0, v - 0.6) / 0.4);
      x.fillStyle = '#c9a05a'; x.beginPath(); x.moveTo(hz.x - 46, hz.y); x.lineTo(hz.x - 30, hz.y - hh); x.quadraticCurveTo(hz.x, hz.y - hh - 30, hz.x + 30, hz.y - hh); x.lineTo(hz.x + 46, hz.y); x.closePath(); x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke();
      x.fillStyle = 'rgba(255,240,200,.35)'; x.fillRect(hz.x - 18, hz.y - hh + 10, 8, hh - 14);
    } else { x.fillStyle = 'rgba(40,20,0,' + (0.35 * (1 - (hz.t - hz.tel) / 0.25)) + ')'; x.beginPath(); x.ellipse(hz.x, hz.y, hz.r, hz.r * 0.62, 0, 0, TAU); x.fill(); }
  }
  function beam(x, bm, t) {
    var L = 2000, ca = Math.cos(bm.a), sa = Math.sin(bm.a);
    x.save(); x.translate(bm.x, bm.y); x.rotate(bm.a);
    if (bm.tel) { x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 30); x.strokeStyle = bm.rgb ? 'rgba(' + bm.rgb + ',.9)' : 'rgba(255,60,50,.9)'; x.lineWidth = 3; x.setLineDash([18, 12]); x.beginPath(); x.moveTo(0, 0); x.lineTo(bm.len || L, 0); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
    else {
      var u = bm.t / bm.life, w = bm.w * (u < 0.1 ? u / 0.1 : u > 0.9 ? (1 - u) / 0.1 : 1) * (1 + Math.sin(t * 40) * 0.08);
      x.globalCompositeOperation = 'lighter';
      var rgb = bm.rgb || '255,120,60', g = x.createLinearGradient(0, -w, 0, w); g.addColorStop(0, 'rgba(' + rgb + ',0)'); g.addColorStop(0.3, 'rgba(' + rgb + ',.8)'); g.addColorStop(0.5, 'rgba(255,250,240,1)'); g.addColorStop(0.7, 'rgba(' + rgb + ',.8)'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      x.fillStyle = g; x.fillRect(0, -w, bm.len || L, w * 2); x.drawImage(glowSprite('rgba(' + rgb + ',1)', 128), -90, -90, 180, 180);
      x.globalCompositeOperation = 'source-over';
    }
    x.restore();
    if (!bm.tel && Math.random() < 0.6) { var d = rand(200, Math.min(1400, bm.len || 1400)); G.parts.push({ x: bm.x + ca * d, y: bm.y + sa * d, vx: rand(-80, 80), vy: rand(-120, -20), life: 0.4, t: 0, r: rand(3, 6), col: bm.rgb ? 'rgb(' + bm.rgb + ')' : '#ffb36b', g: 0, add: true }); }
  }
  function drawPlayer(x, p, t) {
    var look = opts.look || {};
    p.ghosts.forEach(function (g) { x.globalAlpha = 0.35 * (1 - g.t / 0.25); try { A.drawGim(x, g.x, g.y, look, { t: t, dir: p.dir, scale: 1.45, moving: true, walk: p.walk }); } catch (e) {} x.globalAlpha = 1; });
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(p.x, p.y + 4, 30, 10, 0, 0, TAU); x.fill();
    var blink = p.ifr > 0 && p.hurt > 0 && Math.sin(t * 50) > 0;
    var behind = p.dir === 3, lift = p.lift || 0; x.save(); x.translate(0, -lift);
    if (behind) drawWeapon(x, p.lo.key, p.x, p.y - 34, Math.atan2(p.ay, p.ax), 1.35, p.swing, p.swingSt, p);
    x.globalAlpha = blink ? 0.45 : (p.dead ? 0.6 : 1);
    try { A.drawGim(x, p.x, p.y, look, { t: t, dir: p.dir, scale: 1.45, moving: p.mv, walk: p.walk, side: p.ax }); } catch (e) {}
    x.globalAlpha = 1;
    if (!behind) drawWeapon(x, p.lo.key, p.x, p.y - 34, Math.atan2(p.ay, p.ax), 1.35, p.swing, p.swingSt, p);
    x.restore();
    if (p.cleave > 0) { x.globalCompositeOperation = 'lighter'; x.save(); x.translate(p.x, p.y - 30); x.rotate(t * 30); x.strokeStyle = 'rgba(255,210,100,.9)'; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 95, 0, 4.5); x.stroke(); x.restore(); x.globalCompositeOperation = 'source-over'; }
    // little health bar over you
    var w = 70; x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(p.x - w / 2 - 2, p.y - 118, w + 4, 10); x.fillStyle = p.hp / p.max > 0.35 ? '#5be37d' : '#ff5c5c'; x.fillRect(p.x - w / 2, p.y - 116, w * p.hp / p.max, 6);
  }
  function drawWeapon(x, k, px, py, ang, sc, swing, st, p) {
    var WL = p && p.lo && p.lo.draw ? p.lo : (LOS()[k] && LOS()[k].draw ? LOS()[k] : null);
    if (WL) { x.save(); x.translate(px, py); x.scale(sc, sc); x.lineJoin = 'round'; x.lineCap = 'round'; WL.draw(x, ang, p || { swing: 0, atk: 0, charge: 0 }, G ? G.t : 1, WK); x.restore(); return; }
    x.save(); x.translate(px, py); x.scale(sc, sc); x.lineJoin = 'round'; x.lineCap = 'round';
    if (k === 'blade') {
      var base = ang, sw = swing > 0 ? (1 - swing / 0.2) : 1, dir = st === 1 ? -1 : 1, a = swing > 0 ? base + dir * lerp(-1.3, 1.3, easeOut(sw)) : base + 0.9;
      if (swing > 0) { x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,220,120,' + (0.8 * (swing / 0.2)) + ')'; x.lineWidth = st === 2 ? 26 : 18; x.beginPath(); x.arc(0, 0, st === 2 ? 110 : 92, base - dir * 1.3, a, dir < 0); x.stroke(); x.globalCompositeOperation = 'source-over'; }
      x.rotate(a); x.fillStyle = '#7a4a14'; x.strokeStyle = OL; x.lineWidth = 3; x.fillRect(4, -4, 20, 8); x.strokeRect(4, -4, 20, 8);
      x.beginPath(); x.moveTo(22, -14); x.lineTo(30, -14); x.lineTo(30, 14); x.lineTo(22, 14); x.closePath(); x.fillStyle = '#ffd166'; x.fill(); x.stroke();
      x.beginPath(); x.moveTo(30, -8); x.lineTo(92, -6); x.lineTo(104, 0); x.lineTo(92, 6); x.lineTo(30, 8); x.closePath(); var g = x.createLinearGradient(30, -8, 30, 8); g.addColorStop(0, '#fff7d6'); g.addColorStop(1, '#e8b440'); x.fillStyle = g; x.fill(); x.stroke();
    } else if (k === 'bow') {
      x.rotate(ang); var pull = p && p.atk > 0 ? (p.atk / 0.24) * 10 : 0;
      x.strokeStyle = OL; x.lineWidth = 7; x.beginPath(); x.arc(14, 0, 38, -1.2, 1.2); x.stroke(); x.strokeStyle = '#2bb5d6'; x.lineWidth = 4; x.stroke();
      x.strokeStyle = '#e8fbff'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(14 + Math.cos(-1.2) * 38, Math.sin(-1.2) * 38); x.lineTo(4 - pull, 0); x.lineTo(14 + Math.cos(1.2) * 38, Math.sin(1.2) * 38); x.stroke();
      x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(92,242,255,.8)', 32), 40, -12, 24, 24); x.globalCompositeOperation = 'source-over';
    } else {
      x.rotate(ang * 0.25 - 0.3); x.strokeStyle = OL; x.lineWidth = 8; x.beginPath(); x.moveTo(26, 34); x.lineTo(34, -46); x.stroke(); x.strokeStyle = '#8a5a34'; x.lineWidth = 4.5; x.stroke();
      x.globalCompositeOperation = 'lighter'; var fl = 1 + Math.sin((G ? G.t : 0) * 12) * 0.12; x.drawImage(glowSprite('rgba(255,140,60,1)', 64), 34 - 22 * fl, -58 - 22 * fl, 44 * fl, 44 * fl); x.globalCompositeOperation = 'source-over';
      x.beginPath(); x.arc(34, -54, 8, 0, TAU); x.fillStyle = '#ffd166'; x.fill(); x.strokeStyle = OL; x.lineWidth = 2.5; x.stroke();
    }
    x.restore();
  }
  function drawMob(x, m, t) {
    x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(m.x, m.y + 2, m.r * 1.1, m.r * 0.4, 0, 0, TAU); x.fill();
    var rise = m.rise > 0 ? 1 - m.rise / 0.9 : 1;
    x.save(); x.translate(m.x, m.y); if (rise < 1) { x.beginPath(); x.rect(-60, -120, 120, 120); x.clip(); x.translate(0, (1 - rise) * 80); }
    if (m.k === 'scarab') {
      var an = Math.atan2(m.vy, m.vx); x.rotate(an + Math.PI / 2); var leg = Math.sin(t * 30) * 4;
      x.strokeStyle = OL; x.lineWidth = 3; for (var s = -1; s <= 1; s += 2) for (var l = 0; l < 3; l++) { x.beginPath(); x.moveTo(s * 8, -6 + l * 7); x.lineTo(s * 20, -10 + l * 9 + (l % 2 ? leg : -leg)); x.stroke(); }
      x.beginPath(); x.ellipse(0, 0, 14, 18, 0, 0, TAU); x.fillStyle = m.flash > 0 ? '#fff' : '#1f8a5a'; x.fill(); x.stroke();
      x.beginPath(); x.moveTo(0, -16); x.lineTo(0, 17); x.stroke(); x.fillStyle = 'rgba(160,255,190,.55)'; x.beginPath(); x.ellipse(-5, -5, 4, 7, 0, 0, TAU); x.fill();
      x.beginPath(); x.ellipse(0, -20, 8, 6, 0, 0, TAU); x.fillStyle = '#123d2a'; x.fill(); x.stroke();
    } else {
      var wk = Math.sin(m.walk || 0) * 4, lean = m.wind > 0 ? -0.25 : 0; x.rotate(lean);
      x.fillStyle = m.flash > 0 ? '#fff' : '#e9dfc4'; x.strokeStyle = OL; x.lineWidth = 3.5;
      x.beginPath(); x.roundRect ? x.roundRect(-20, -78, 40, 70, 14) : x.rect(-20, -78, 40, 70); x.fill(); x.stroke();
      x.fillRect(-16, -10, 12, 12 + wk); x.strokeRect(-16, -10, 12, 12 + wk); x.fillRect(4, -10, 12, 12 - wk); x.strokeRect(4, -10, 12, 12 - wk);
      x.strokeStyle = 'rgba(150,130,90,.7)'; x.lineWidth = 2; for (var b2 = 0; b2 < 6; b2++) { x.beginPath(); x.moveTo(-19, -70 + b2 * 11); x.lineTo(19, -64 + b2 * 11); x.stroke(); }
      var arm = m.wind > 0 ? -1.3 : Math.sin(t * 3) * 0.2; x.save(); x.translate(18, -60); x.rotate(-1.4 + arm); x.fillStyle = m.flash > 0 ? '#fff' : '#e9dfc4'; x.strokeStyle = OL; x.lineWidth = 3; x.fillRect(0, -6, 34, 12); x.strokeRect(0, -6, 34, 12); x.restore();
      x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(92,255,150,1)', 24), -14, -72, 12, 12); x.drawImage(glowSprite('rgba(92,255,150,1)', 24), 2, -72, 12, 12); x.globalCompositeOperation = 'source-over';
    }
    x.restore();
    if (m.k === 'mummy' && m.hp < m.max) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(m.x - 26, m.y - 100, 52, 8); x.fillStyle = '#ff7a5c'; x.fillRect(m.x - 25, m.y - 99, 50 * m.hp / m.max, 6); }
  }
  function drawHand(x, hd, t, b) {
    if (b.dying > 2.3) return;
    var y = hd.y - hd.z, s = hd.s, op = hd.open;
    x.fillStyle = 'rgba(0,0,0,' + (0.15 + 0.25 * (1 - Math.min(1, hd.z / 260))) + ')'; var shr = 60 * (1 - Math.min(0.6, hd.z / 500)); x.beginPath(); x.ellipse(hd.x, hd.y, shr * 1.4, shr * 0.5, 0, 0, TAU); x.fill();
    x.save(); x.translate(hd.x, y); x.scale(s, 1); x.lineJoin = 'round'; x.strokeStyle = OL; x.lineWidth = 4;
    // bracer
    x.beginPath(); x.moveTo(-30, -78); x.lineTo(30, -78); x.lineTo(36, -36); x.lineTo(-36, -36); x.closePath(); x.fillStyle = '#e0a52a'; x.fill(); x.stroke();
    x.fillStyle = '#2350c0'; for (var i = 0; i < 4; i++) x.fillRect(-26 + i * 15, -70, 8, 26);
    x.beginPath(); x.arc(0, -57, 7, 0, TAU); x.fillStyle = '#5cf2ff'; x.fill(); x.stroke();
    // palm + fingers
    var g = x.createLinearGradient(0, -40, 0, 40); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#c9851a'); x.fillStyle = g;
    x.beginPath(); x.moveTo(-40, -38); x.lineTo(40, -38); x.quadraticCurveTo(48, 0, 38, 18); x.lineTo(-38, 18); x.quadraticCurveTo(-48, 0, -40, -38); x.closePath(); x.fill(); x.stroke();
    for (var f = 0; f < 4; f++) { var fx = -30 + f * 20, fl = 34 + (f === 1 || f === 2 ? 8 : 0), bend = op * 0.5 + (1 - op) * 0.05; x.save(); x.translate(fx, 14); x.rotate((f - 1.5) * 0.12 * (op + 0.3)); x.beginPath(); x.roundRect ? x.roundRect(-8, 0, 16, fl * (1 - bend * 0.4), 7) : x.rect(-8, 0, 16, fl); x.fill(); x.stroke(); x.restore(); }
    x.save(); x.translate(-42, -12); x.rotate(-0.6 - op * 0.5); x.beginPath(); x.roundRect ? x.roundRect(-8, 0, 16, 34, 7) : x.rect(-8, 0, 16, 34); x.fill(); x.stroke(); x.restore();
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-30, -32, 50, 5);
    x.restore();
    if (b.flash > 0) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = b.flash * 0.5; x.drawImage(glowSprite('rgba(255,255,255,1)', 64), hd.x - 60, y - 70, 120, 120); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
  }
  function drawBoss(x, b, t) {
    var cx = b.x, cy = b.y, ph = b.phase, dy2 = b.dying ? Math.min(1, b.dying / 2.3) : 0;
    if (b.dying > 2.3) return;
    var red = ph === 3;
    // shadow on the floor
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(cx, cy + 300, 190, 46, 0, 0, TAU); x.fill();
    // sand vortex under the robe
    for (var i = 0; i < 26; i++) { var a = t * 2.4 + i * 0.6, rr = 40 + (i % 7) * 18, yy = cy + 160 + (i % 9) * 15; x.fillStyle = 'rgba(' + (red ? '200,90,50' : '214,170,100') + ',' + (0.35 + 0.3 * Math.sin(a)) + ')'; x.beginPath(); x.ellipse(cx + Math.cos(a) * rr, yy, 26, 8, 0, 0, TAU); x.fill(); }
    // sun disk + rays
    var sunC = red ? ['255,90,60', '255,40,30'] : ['255,210,110', '255,150,40'];
    x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(' + sunC[0] + ',.55)', 256), cx - 330, cy - 120 - 330, 660, 660); x.globalCompositeOperation = 'source-over';
    x.save(); x.translate(cx, cy - 120); x.rotate(t * (0.15 + ph * 0.08));
    for (var r2 = 0; r2 < 20; r2++) { x.rotate(TAU / 20); x.beginPath(); x.moveTo(-16, -190); x.lineTo(0, -262 - (r2 % 2) * 26); x.lineTo(16, -190); x.closePath(); x.fillStyle = 'rgba(' + sunC[1] + ',.85)'; x.fill(); x.strokeStyle = OL; x.lineWidth = 3; x.stroke(); }
    x.beginPath(); x.arc(0, 0, 196, 0, TAU); var sg = x.createRadialGradient(0, 0, 40, 0, 0, 196); sg.addColorStop(0, 'rgba(' + sunC[0] + ',1)'); sg.addColorStop(1, 'rgba(' + sunC[1] + ',1)'); x.fillStyle = sg; x.fill(); x.lineWidth = 5; x.strokeStyle = OL; x.stroke();
    x.restore();
    x.save(); x.translate(cx, cy + Math.sin(t * 1.6) * 4); x.lineJoin = 'round'; x.strokeStyle = OL; x.lineWidth = 5;
    if (b.dying) x.translate(Math.sin(t * 70) * 4 * dy2, 0);
    // robe
    x.beginPath(); x.moveTo(-120, -10); x.quadraticCurveTo(-140, 90, -70, 190); x.lineTo(70, 190); x.quadraticCurveTo(140, 90, 120, -10); x.closePath(); var rg = x.createLinearGradient(0, -10, 0, 190); rg.addColorStop(0, '#20265c'); rg.addColorStop(1, red ? '#3a0c12' : '#0f1230'); x.fillStyle = rg; x.fill(); x.stroke();
    x.fillStyle = '#e0a52a'; [-40, 0, 40].forEach(function (s) { x.beginPath(); x.moveTo(s - 9, 20); x.lineTo(s + 9, 20); x.lineTo(s * 0.7 + 6, 188); x.lineTo(s * 0.7 - 6, 188); x.closePath(); x.fill(); x.lineWidth = 2.5; x.stroke(); });
    // collar (usekh)
    var cols = ['#e0a52a', '#2bb5d6', '#2350c0', '#ffd166', '#c0392b'];
    for (var k = 5; k >= 0; k--) { x.beginPath(); x.ellipse(0, -14, 72 + k * 14, 40 + k * 10, 0, 0, Math.PI); x.closePath(); x.fillStyle = cols[k % cols.length]; x.fill(); x.lineWidth = 3; x.stroke(); }
    // shoulders with glowing joints (the hands float free)
    [-1, 1].forEach(function (s) { x.beginPath(); x.ellipse(s * 132, -8, 34, 28, 0, 0, TAU); x.fillStyle = '#e0a52a'; x.fill(); x.lineWidth = 4; x.stroke(); x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(92,242,255,.9)', 64), s * 132 - 26, -34, 52, 52); x.globalCompositeOperation = 'source-over'; });
    // head: nemes headdress
    x.translate(0, -120);
    x.beginPath(); x.moveTo(-58, -78); x.quadraticCurveTo(0, -118, 58, -78); x.lineTo(98, 70); x.lineTo(56, 70); x.lineTo(50, 0); x.lineTo(-50, 0); x.lineTo(-56, 70); x.lineTo(-98, 70); x.closePath();
    var hg = x.createLinearGradient(0, -110, 0, 70); hg.addColorStop(0, '#ffe08a'); hg.addColorStop(1, '#c9851a'); x.fillStyle = hg; x.fill();
    x.save(); x.clip(); x.strokeStyle = '#2350c0'; x.lineWidth = 9; for (var s3 = -10; s3 <= 10; s3++) { x.beginPath(); x.moveTo(s3 * 12, -120); x.lineTo(s3 * 17, 80); x.stroke(); } x.restore();
    x.lineWidth = 5; x.strokeStyle = OL; x.stroke();
    // face (gold mask)
    x.beginPath(); x.moveTo(-46, -58); x.quadraticCurveTo(-50, 30, -26, 56); x.quadraticCurveTo(0, 70, 26, 56); x.quadraticCurveTo(50, 30, 46, -58); x.closePath(); var fg = x.createLinearGradient(-46, 0, 46, 0); fg.addColorStop(0, '#d99a1a'); fg.addColorStop(0.45, '#ffe9a0'); fg.addColorStop(1, '#c9851a'); x.fillStyle = b.flash > 0.5 ? '#fff' : fg; x.fill(); x.stroke();
    x.fillStyle = '#ffd84a'; x.fillRect(-48, -64, 96, 12); x.strokeRect(-48, -64, 96, 12);
    // eyes
    var eg = b.eye, ec = red ? '255,60,40' : '92,242,255';
    [-1, 1].forEach(function (s) {
      x.beginPath(); x.moveTo(s * 34, -24); x.quadraticCurveTo(s * 18, -36, s * 6, -22); x.quadraticCurveTo(s * 18, -14, s * 34, -24); x.lineTo(s * 44, -26); x.closePath(); x.fillStyle = '#120a20'; x.fill(); x.lineWidth = 2.5; x.stroke();
      x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(' + ec + ',1)', 64), s * 20 - 14 - eg * 16, -38 - eg * 16, 28 + eg * 32, 28 + eg * 32); x.globalCompositeOperation = 'source-over';
      x.beginPath(); x.moveTo(s * 40, -44); x.quadraticCurveTo(s * 22, -54, s * 6, -40); x.lineWidth = 5; x.strokeStyle = '#120a20'; x.stroke(); x.strokeStyle = OL;
    });
    // nose, mouth, beard
    x.lineWidth = 3; x.beginPath(); x.moveTo(0, -14); x.lineTo(-7, 14); x.lineTo(7, 14); x.stroke();
    x.beginPath(); x.moveTo(-16, 32); x.quadraticCurveTo(0, b.state === 'roar' || b.charge > 0 ? 48 : 36, 16, 32); x.stroke();
    x.beginPath(); x.moveTo(-12, 58); x.lineTo(12, 58); x.lineTo(9, 108); x.quadraticCurveTo(0, 116, -9, 108); x.closePath(); x.fillStyle = '#2350c0'; x.fill(); x.lineWidth = 4; x.stroke();
    x.strokeStyle = '#e0a52a'; x.lineWidth = 3; for (var bb = 0; bb < 5; bb++) { x.beginPath(); x.moveTo(-11, 66 + bb * 9); x.lineTo(11, 66 + bb * 9); x.stroke(); }
    // cobra crest with a gem
    x.strokeStyle = OL; x.lineWidth = 4; x.beginPath(); x.moveTo(-12, -64); x.quadraticCurveTo(-18, -94, 0, -104); x.quadraticCurveTo(18, -94, 12, -64); x.closePath(); x.fillStyle = '#ffd84a'; x.fill(); x.stroke();
    x.globalCompositeOperation = 'lighter'; x.drawImage(glowSprite('rgba(255,60,80,1)', 48), -16, -100, 32, 32); x.globalCompositeOperation = 'source-over';
    x.beginPath(); x.arc(0, -84, 6, 0, TAU); x.fillStyle = '#ff3b5c'; x.fill(); x.lineWidth = 2.5; x.stroke();
    // cracks of light while dying
    if (b.dying) { x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,240,200,' + dy2 + ')'; x.lineWidth = 4 + dy2 * 6; for (var cr = 0; cr < 7; cr++) { var ca = cr / 7 * TAU + 0.4; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(ca) * 70 * dy2, Math.sin(ca) * 90 * dy2); x.lineTo(Math.cos(ca + 0.2) * 140 * dy2, Math.sin(ca + 0.2) * 170 * dy2); x.stroke(); } x.globalCompositeOperation = 'source-over'; }
    x.restore();
    // hit flash glow
    if (b.flash > 0) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = b.flash * 0.55; x.drawImage(glowSprite('rgba(255,250,230,1)', 128), cx - 170, cy - 300, 340, 400); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    if (b.charge > 0) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, b.charge); x.drawImage(glowSprite('rgba(' + (red ? '255,80,40' : '255,200,90') + ',1)', 128), cx - 120, cy - 180, 240, 240); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
  }
  function hud(x, t) {
    var b = G.boss, p = G.p, s = clamp(Math.min(W, H) / 760, 0.72, 1.25);
    // boss bar
    var bw = Math.min(820 * s, W * 0.86), bh = 22 * s, bx = (W - bw) / 2, by = 46 * s, sk = b.flash > 0.6 ? (Math.random() - 0.5) * 6 : 0;
    x.save(); x.translate(sk, sk * 0.5);
    x.font = '700 ' + Math.round(20 * s) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = OL; x.lineJoin = 'round';
    var title = DEF ? DEF.hudTitle : 'KHEPRI-RA, THE SUN DEVOURER'; x.strokeText(title, W / 2, by - 10 * s); x.fillStyle = DEF ? DEF.color : b.phase === 3 ? '#ff8a6b' : '#ffd166'; x.fillText(title, W / 2, by - 10 * s);
    x.fillStyle = '#1b1208'; rrect(x, bx - 6, by - 5, bw + 12, bh + 10, 10 * s); x.fill();
    x.fillStyle = '#3a2410'; rrect(x, bx, by, bw, bh, 7 * s); x.fill();
    var chipW = bw * clamp(b.chip / b.max, 0, 1), hpW = bw * clamp(b.hp / b.max, 0, 1);
    x.fillStyle = '#fff3d6'; rrect(x, bx, by, chipW, bh, 7 * s); x.fill();
    var hg = x.createLinearGradient(bx, 0, bx + bw, 0); if (b.phase === 3) { hg.addColorStop(0, '#ff2b2b'); hg.addColorStop(1, '#ff8a3d'); } else if (b.phase === 2) { hg.addColorStop(0, '#ff7a1a'); hg.addColorStop(1, '#ffd166'); } else { hg.addColorStop(0, '#e0a52a'); hg.addColorStop(1, '#fff07a'); }
    x.fillStyle = hg; rrect(x, bx, by, hpW, bh, 7 * s); x.fill();
    x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(bx + 4, by + 3, Math.max(0, hpW - 8), bh * 0.25);
    [0.66, 0.33].forEach(function (f) { var nx = bx + bw * f; x.save(); x.translate(nx, by + bh / 2); x.rotate(Math.PI / 4); x.fillStyle = b.hp / b.max > f ? '#1b1208' : '#ffd166'; x.fillRect(-6 * s, -6 * s, 12 * s, 12 * s); x.strokeStyle = '#1b1208'; x.lineWidth = 2; x.strokeRect(-6 * s, -6 * s, 12 * s, 12 * s); x.restore(); });
    x.strokeStyle = '#c99a3a'; x.lineWidth = 2; rrect(x, bx - 6, by - 5, bw + 12, bh + 10, 10 * s); x.stroke();
    x.font = '700 ' + Math.round(13 * s) + 'px Fredoka, sans-serif'; x.textAlign = 'right'; x.lineWidth = 4; x.strokeStyle = OL; var hpS = Math.ceil(b.hp).toLocaleString() + ' / ' + b.max.toLocaleString(); x.strokeText(hpS, bx + bw - 8, by + bh - 6 * s); x.fillStyle = '#fff'; x.fillText(hpS, bx + bw - 8, by + bh - 6 * s);
    x.textAlign = 'left'; var phS = 'PHASE ' + ['I', 'II', 'III'][b.phase - 1]; x.strokeText(phS, bx + 8, by + bh - 6 * s); x.fillText(phS, bx + 8, by + bh - 6 * s);
    x.restore();
    // your bars
    if (p) {
      var px = 20 + (touch ? 0 : 0), py = touch ? H - 220 * s : H - 92 * s, pw = 260 * s;
      if (touch) { px = W / 2 - pw / 2; py = 20 + by + bh + 16; }
      x.font = '700 ' + Math.round(15 * s) + 'px Fredoka, sans-serif'; x.textAlign = 'left'; x.lineWidth = 4; x.strokeStyle = OL; var nm = p.lo.name + ' · ' + Math.ceil(p.hp) + ' HP'; x.strokeText(nm, px, py - 8); x.fillStyle = p.lo.c; x.fillText(nm, px, py - 8);
      x.fillStyle = '#1b1208'; rrect(x, px - 3, py - 3, pw + 6, 18 * s + 6, 8); x.fill(); x.fillStyle = '#3b1414'; rrect(x, px, py, pw, 18 * s, 6); x.fill();
      x.fillStyle = p.hp / p.max > 0.35 ? '#4fdc74' : '#ff5c5c'; rrect(x, px, py, pw * clamp(p.hp / p.max, 0, 1), 18 * s, 6); x.fill();
      if (!touch) {
        var ix = px + pw + 30 * s, iy = py + 9 * s; cdIcon(x, ix, iy, 24 * s, 1 - p.ab / p.lo.abCd, p.lo.c, 'Q', p.lo.ab.split(':')[0]); cdIcon(x, ix + 66 * s, iy, 20 * s, 1 - p.dodgeCd / 0.85, '#2bb5d6', 'SPACE', 'Dodge');
      }
    }
    // banner
    if (G.banner) { var u = G.banner.t, al = u < 0.3 ? u / 0.3 : u > 2.4 ? (3 - u) / 0.6 : 1, sc2 = 1 + (1 - Math.min(1, u / 0.3)) * 0.4; x.save(); x.globalAlpha = clamp(al, 0, 1); x.translate(W / 2, H * 0.36); x.scale(sc2, sc2); x.textAlign = 'center'; x.font = '700 ' + Math.round(44 * s) + 'px Fredoka, sans-serif'; x.lineWidth = 8; x.strokeStyle = OL; x.strokeText(G.banner.text, 0, 0); x.fillStyle = b.phase === 3 ? '#ff8a6b' : '#ffd166'; x.fillText(G.banner.text, 0, 0); x.font = '700 ' + Math.round(20 * s) + 'px Fredoka, sans-serif'; x.lineWidth = 5; x.strokeText(G.banner.sub, 0, 34 * s); x.fillStyle = '#fff'; x.fillText(G.banner.sub, 0, 34 * s); x.restore(); }
    if (!touch && G.p && !G.paused && G.t < 12 && prog.deaths < 2) { x.font = '700 ' + Math.round(14 * s) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillStyle = 'rgba(255,240,210,.85)'; x.fillText('WASD move · Click attack · Q or right click skill · Space dodge · Esc pause', W / 2, H - 18); }
  }
  function cdIcon(x, cx, cy, r, f, col, key, label) {
    f = clamp(f, 0, 1); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fillStyle = '#1b1208'; x.fill();
    x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, r - 3, -Math.PI / 2, -Math.PI / 2 + f * TAU); x.closePath(); x.fillStyle = f >= 1 ? col : 'rgba(255,255,255,.25)'; x.fill();
    x.font = '700 ' + Math.round(r * 0.5) + 'px Fredoka, sans-serif'; x.textAlign = 'center'; x.fillStyle = f >= 1 ? '#1b1208' : '#fff'; x.fillText(key, cx, cy + r * 0.18);
    x.font = '700 ' + Math.round(r * 0.48) + 'px Fredoka, sans-serif'; x.lineWidth = 3; x.strokeStyle = OL; x.strokeText(label, cx, cy + r + r * 0.7); x.fillStyle = '#fff'; x.fillText(label, cx, cy + r + r * 0.7);
  }
  function rrect(x, a, b, w, h, r) { r = Math.min(r, h / 2, Math.max(0, w) / 2); x.beginPath(); if (w <= 0) return; x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
})();
