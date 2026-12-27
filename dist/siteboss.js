/* Site-wide boss widget: shows King Bust's health on every page while he attacks ScrollHub.
   Polls /api/boss. Every win anywhere (Games, Starship Traitor, the casino) hits him; the server keeps score.
   Add data-compact to the script tag on game pages for a small pill that stays out of the way. */
(function () {
  'use strict';
  if (window.__shBoss) return; window.__shBoss = true;
  var me = document.currentScript, compact = !!(me && me.hasAttribute('data-compact'));
  var st = null, lastHp = null, lastMine = null, open = false, timer = 0, root = null, bar = null, panel = null, faceUrl = '';
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { n = +n || 0; return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n.toLocaleString(); }
  function left(ms) { ms = Math.max(0, ms); var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000); return h ? h + 'h ' + m + 'm' : m ? m + 'm ' + s + 's' : s + 's'; }
  var SRC = { bedwars: 'Bedwars', traitor: 'Starship Traitor', casino: 'the casino', royale: 'Royale', race: 'Racing', spleef: 'Spleef', hide: 'Hide and Seek', duel: 'Duels', murder: 'Murder Mystery', build: 'Build Battle' };
  function srcName(s) { return SRC[s] || (s ? s.charAt(0).toUpperCase() + s.slice(1) : 'a game'); }

  // King Bust's face, drawn once (purple gim, crown, glowing eyes, grin)
  function face(size) {
    var c = document.createElement('canvas'), d = 2; c.width = c.height = size * d; var g = c.getContext('2d'); g.scale(d, d); var s = size / 100, OL = '#1b1636';
    g.save(); g.scale(s, s); g.lineJoin = 'round';
    g.fillStyle = '#5a189a'; g.strokeStyle = OL; g.lineWidth = 6; g.beginPath(); g.ellipse(50, 60, 36, 32, 0, 0, 6.283); g.fill(); g.stroke();
    g.fillStyle = '#7b2cbf'; g.beginPath(); g.ellipse(40, 50, 14, 9, -.4, 0, 6.283); g.fill();
    g.fillStyle = '#ffd166'; g.beginPath(); g.moveTo(24, 34); g.lineTo(30, 12); g.lineTo(40, 26); g.lineTo(50, 6); g.lineTo(60, 26); g.lineTo(70, 12); g.lineTo(76, 34); g.closePath(); g.fill(); g.lineWidth = 5; g.stroke();
    g.fillStyle = '#ef4444'; [[30, 18], [50, 12], [70, 18]].forEach(function (q) { g.beginPath(); g.arc(q[0], q[1] + 8, 3.5, 0, 6.283); g.fill(); });
    g.fillStyle = '#1b1636'; g.beginPath(); g.ellipse(37, 58, 11, 8, 0, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(63, 58, 11, 8, 0, 0, 6.283); g.fill();
    g.fillStyle = '#ff1744'; g.shadowColor = '#ff1744'; g.shadowBlur = 8; g.beginPath(); g.ellipse(38, 58, 5, 3.5, 0, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(64, 58, 5, 3.5, 0, 0, 6.283); g.fill(); g.shadowBlur = 0;
    g.strokeStyle = OL; g.lineWidth = 4; g.beginPath(); g.moveTo(34, 76); g.quadraticCurveTo(50, 86, 66, 76); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(42, 79); g.lineTo(45, 84); g.lineTo(48, 80.5); g.fill(); g.beginPath(); g.moveTo(52, 80.5); g.lineTo(55, 84); g.lineTo(58, 79); g.fill();
    g.restore(); return c.toDataURL();
  }
  function css() {
    if ($('#sbCss')) return;
    var top = compact ? 'auto' : 'calc(var(--top, 0px) + max(10px, env(safe-area-inset-top, 0px)))';
    var s = document.createElement('style'); s.id = 'sbCss';
    s.textContent = [
      '#sbRoot{position:fixed;z-index:2147482990;font:14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f4efff}',
      '#sbRoot.full{left:50%;top:' + top + ';transform:translateX(-50%);width:min(560px,calc(100vw - 24px))}',
      '#sbRoot.mini{left:max(10px,env(safe-area-inset-left,0px));bottom:max(10px,env(safe-area-inset-bottom,0px));width:min(300px,calc(100vw - 20px))}',
      '#sbBar{display:flex;align-items:center;gap:10px;padding:8px 12px 8px 8px;border-radius:16px;background:linear-gradient(180deg,rgba(60,16,100,.94),rgba(24,8,44,.94));border:2px solid #9d4edd;box-shadow:0 10px 30px rgba(20,0,40,.5),0 0 0 3px rgba(27,22,54,.9);cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}',
      '#sbBar:focus-visible{outline:3px solid #ffd166;outline-offset:2px}',
      '#sbBar img{width:42px;height:42px;flex:none;filter:drop-shadow(0 2px 0 #1b1636)}#sbRoot.mini #sbBar img{width:34px;height:34px}',
      '#sbBar .m{flex:1;min-width:0}#sbBar .t{display:flex;justify-content:space-between;gap:8px;font-weight:800;font-size:13px;letter-spacing:.02em}#sbBar .t span:last-child{color:#e0aaff;font-weight:700;white-space:nowrap}',
      '#sbBar .hp{position:relative;height:14px;margin:4px 0 3px;border-radius:7px;background:#2b0f3a;border:2px solid #1b1636;overflow:hidden}',
      '#sbBar .hp i{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,#ff1744,#c77dff);transition:width .8s cubic-bezier(.2,.8,.2,1)}#sbBar .hp b{position:absolute;inset:0 auto 0 0;background:#fff;opacity:0;transition:opacity .6s}',
      '#sbBar .hp em{position:absolute;inset:0;text-align:center;font:800 10px/10px system-ui;color:#fff;text-shadow:0 1px 0 #1b1636;font-style:normal}',
      '#sbBar .s{font-size:12px;color:#d8c8ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#sbBar .s b{color:#ffd166}',
      '#sbRoot.hit #sbBar{animation:sbShake .45s}@keyframes sbShake{20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}',
      '.sbFloat{position:absolute;right:16px;top:-6px;font:900 18px system-ui;color:#ffd166;text-shadow:0 2px 0 #1b1636;animation:sbUp 1.3s ease-out forwards;pointer-events:none}@keyframes sbUp{to{transform:translateY(-34px);opacity:0}}',
      '#sbPanel{margin-top:8px;padding:14px;border-radius:16px;background:rgba(18,6,34,.97);border:2px solid #5a189a;box-shadow:0 14px 40px rgba(0,0,0,.55);max-height:min(62vh,520px);overflow:auto}',
      '#sbRoot.mini #sbPanel{position:absolute;bottom:100%;left:0;right:0;margin:0 0 8px}',
      '#sbPanel h4{margin:0 0 6px;font-size:12px;letter-spacing:.12em;color:#c77dff}#sbPanel ol{margin:0 0 12px;padding-left:22px}#sbPanel li{padding:2px 0;font-variant-numeric:tabular-nums}#sbPanel li b{float:right;color:#ffd166}',
      '#sbPanel .feed div{font-size:12.5px;color:#d8c8ff;padding:2px 0}#sbPanel .feed b{color:#fff}#sbPanel .rules{display:grid;grid-template-columns:1fr auto;gap:2px 12px;font-size:12.5px;color:#d8c8ff;margin-bottom:10px}#sbPanel .rules b{color:#ffd166;text-align:right}',
      '#sbPanel p{margin:0;font-size:12.5px;color:#bba6e8}',
      '#sbTake{position:fixed;inset:0;z-index:2147483100;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,rgba(90,24,154,.78),rgba(6,2,14,.94) 70%);animation:sbFade .4s both;cursor:pointer;padding:24px}',
      '@keyframes sbFade{from{opacity:0}}#sbTake .w{text-align:center;max-width:620px}#sbTake img{width:min(220px,44vw);height:auto;animation:sbSlam .7s cubic-bezier(.2,1.5,.4,1) both;filter:drop-shadow(0 0 40px rgba(199,125,255,.6))}',
      '@keyframes sbSlam{0%{transform:translateY(-90vh) scale(.6)}70%{transform:translateY(10px) scale(1.08)}100%{transform:none}}',
      '#sbTake h2{margin:14px 0 6px;font:900 clamp(30px,6.5vw,58px)/1.02 system-ui;color:#fff;-webkit-text-stroke:8px #1b1636;paint-order:stroke fill;letter-spacing:.01em;animation:sbFade .4s .5s both}',
      '#sbTake p{margin:0 auto 18px;max-width:460px;color:#e9ddff;font-size:16px;animation:sbFade .4s .7s both}#sbTake button{border:0;border-radius:14px;padding:12px 22px;font:800 16px system-ui;background:#ffd166;color:#1b1636;box-shadow:0 6px 0 #1b1636;cursor:pointer;animation:sbFade .4s .9s both}',
      '#sbTake .stat{display:inline-block;margin:0 6px 16px;padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.08);font-weight:700}#sbTake .stat b{color:#ffd166}'
    ].join('');
    document.head.appendChild(s);
  }
  function build() {
    if (root) return;
    css(); faceUrl = faceUrl || face(84);
    root = document.createElement('div'); root.id = 'sbRoot'; root.className = compact ? 'mini' : 'full';
    root.innerHTML = '<div id="sbBar" role="button" tabindex="0" aria-expanded="false" aria-label="King Bust is attacking ScrollHub. Show details"><img alt="" src="' + faceUrl + '"><div class="m"><div class="t"><span class="nm">KING BUST ATTACKS</span><span class="tl"></span></div><div class="hp"><i></i><b></b><em></em></div><div class="s"></div></div></div>';
    document.body.appendChild(root); bar = $('#sbBar', root);
    function tog() { open = !open; bar.setAttribute('aria-expanded', open ? 'true' : 'false'); paint(); }
    bar.addEventListener('click', tog); bar.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tog(); } });
  }
  function teardown() { if (root) { root.remove(); root = null; bar = null; panel = null; } }
  function paint() {
    if (!st || !st.on) { teardown(); return; }
    build();
    var p = Math.max(0, st.hp / st.max);
    $('.hp i', root).style.width = (p * 100) + '%';
    $('.hp em', root).textContent = fmt(st.hp) + ' / ' + fmt(st.max) + ' HP';
    $('.nm', root).textContent = (compact ? '' : 'KING BUST ATTACKS · ') + (st.name || 'King Bust').toUpperCase();
    $('.tl', root).textContent = left(st.endsAt - (Date.now() + (st._skew || 0))) + ' left';
    var r = st.recent && st.recent[0], you = st.you;
    $('.s', root).innerHTML = you ? 'Your damage: <b>' + fmt(you.dmg) + '</b> · #' + you.rank + ' of ' + st.fighters : r && Date.now() - r.ts < 600000 ? esc(r.name) + ' hit him for <b>' + r.dmg + '</b> in ' + esc(srcName(r.src)) : 'Win any game or casino play to hit him';
    if (open) {
      if (!panel) { panel = document.createElement('div'); panel.id = 'sbPanel'; root.appendChild(panel); }
      var D = st.dmgTable || {};
      panel.innerHTML = '<h4>HOW TO HIT HIM</h4><div class="rules"><span>Win a Bedwars round</span><b>' + D.bw + '</b><span>Win Starship Traitor</span><b>' + D.traitor + '</b><span>Win any other Games match</span><b>' + D.mini + '</b><span>Win in the casino</span><b>' + D.casinoMin + '–' + D.casinoMax + '</b><span>Finish any match</span><b>' + D.lose + '</b></div>' +
        '<p style="margin-bottom:12px">Public matches hit hardest; private and practice rounds hit less. Beat him before time runs out and everyone who hit him is paid by damage, with big bonuses for the top 3.</p>' +
        '<h4>TOP FIGHTERS</h4>' + (st.top.length ? '<ol>' + st.top.map(function (t) { return '<li>' + esc(t.name) + '<b>' + fmt(t.dmg) + '</b></li>'; }).join('') + '</ol>' : '<p style="margin-bottom:12px">Nobody has hit him yet. Be the first.</p>') +
        (st.recent.length ? '<h4>LATEST HITS</h4><div class="feed">' + st.recent.slice(0, 6).map(function (r) { return '<div><b>' + esc(r.name) + '</b> hit for ' + r.dmg + ' in ' + esc(srcName(r.src)) + '</div>'; }).join('') + '</div>' : '');
    } else if (panel) { panel.remove(); panel = null; }
  }
  function flashHit(d, mine) {
    if (!root) return; root.classList.remove('hit'); void root.offsetWidth; root.classList.add('hit');
    var w = $('.hp b', root); w.style.opacity = '.8'; setTimeout(function () { w.style.opacity = '0'; }, 150);
    var f = document.createElement('div'); f.className = 'sbFloat'; f.textContent = '-' + d; if (!mine) f.style.color = '#ff8fa3'; bar.appendChild(f); setTimeout(function () { f.remove(); }, 1400);
  }
  function seen(k, v) { try { if (v == null) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function takeover(kind) {
    css(); faceUrl = faceUrl || face(84);
    var big = face(220), el = document.createElement('div'); el.id = 'sbTake'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'King Bust');
    var y = st.you, r = st.result || {};
    var html = kind === 'start'
      ? '<h2>KING BUST ESCAPED<br>THE CASINO!</h2><p>He has ' + fmt(st.max) + ' HP and ' + left(st.endsAt - Date.now()) + ' to wreck ScrollHub. Every win you get anywhere hits him. Beat him together and everyone who fought gets paid.</p><button type="button">Let’s fight</button>'
      : kind === 'down'
        ? '<h2>KING BUST<br>IS DEFEATED!</h2><p>' + (r.fighters || 0) + ' players took him down.</p>' + (y ? '<div class="stat">Your damage <b>' + fmt(y.dmg) + '</b></div><div class="stat">You earned <b>' + fmt(y.paid) + ' Scrolls</b></div>' : '') + '<br><button type="button">Nice</button>'
        : '<h2>KING BUST<br>GOT AWAY</h2><p>Time ran out with ' + fmt(st.hp) + ' HP left. Everyone who fought got a small reward. He’ll be back.</p>' + (y ? '<div class="stat">You earned <b>' + fmt(y.paid) + ' Scrolls</b></div><br>' : '') + '<button type="button">Next time</button>';
    el.innerHTML = '<div class="w"><img alt="" src="' + big + '">' + html + '</div>';
    if (kind !== 'start') $('img', el).style.filter = kind === 'down' ? 'grayscale(.6) drop-shadow(0 0 30px rgba(255,209,102,.6))' : '';
    document.body.appendChild(el);
    function close() { el.remove(); }
    el.addEventListener('click', close); var kd = function (e) { if (e.key === 'Escape') { close(); removeEventListener('keydown', kd); } }; addEventListener('keydown', kd);
    setTimeout(function () { var b = $('button', el); if (b) b.focus(); }, 50);
  }
  function load() {
    fetch('/api/boss', { credentials: 'include', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (s) {
      var prev = st; st = s; if (s.now) st._skew = s.now - Date.now();
      if (s.on) {
        if (!compact && seen('sh_boss_intro') !== String(s.id) && Date.now() - s.startedAt < 12 * 3600000) { seen('sh_boss_intro', String(s.id)); takeover('start'); }
        if (lastHp != null && s.hp < lastHp) { var mine = s.you && lastMine != null && s.you.dmg > lastMine; flashHit(mine ? s.you.dmg - lastMine : lastHp - s.hp, mine); if (mine && window.Hub && Hub.toast) Hub.toast('You hit King Bust for ' + (s.you.dmg - lastMine) + '!', {}); }
        lastHp = s.hp; lastMine = s.you ? s.you.dmg : 0;
      } else if (s.result && s.id && !s.result.stopped && seen('sh_boss_end') !== String(s.id) && !compact && Date.now() - s.result.at < 24 * 3600000 && (s.you || (prev && prev.on))) { seen('sh_boss_end', String(s.id)); takeover(s.result.won ? 'down' : 'escaped'); }
      paint();
      schedule();
    }).catch(function () { schedule(true); });
  }
  function schedule(err) { clearTimeout(timer); var ms = err ? 60000 : st && st.on ? (document.hidden ? 60000 : 10000) : 90000; timer = setTimeout(load, ms); }
  setInterval(function () { if (st && st.on && root) $('.tl', root).textContent = left(st.endsAt - (Date.now() + (st._skew || 0))) + ' left'; }, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  window.SHBoss = { refresh: load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(load, 1200); }); else setTimeout(load, 1200);
})();
