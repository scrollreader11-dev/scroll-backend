/* ScrollHub punishment screens: banned, kicked, frozen, muted and maintenance.
   One look for all of them, with a live countdown and (for bans and mutes) an appeal form.
   window.SHPunish.show({ kind, title, reason, said, until, appeal: { id, token, appealed, status, note }, onDone })
   window.SHPunish.mute({ until, message })   (a banner, not a full screen)
   window.SHPunish.hide(kind) */
(function () {
  if (window.SHPunish) return;
  var d = document;
  var THEMES = {
    ban:   { c1: '#ff3b5c', c2: '#7a0b2a', glow: 'rgba(255,59,92,.45)', label: 'Banned', icon: '<path d="m14 13-8.4 8.4a2 2 0 0 1-2.8-2.8L11.2 10.2"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/>' },
    kick:  { c1: '#ffb020', c2: '#7a4a05', glow: 'rgba(255,176,32,.45)', label: 'Kicked', icon: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>' },
    frozen:{ c1: '#7cd4ff', c2: '#0b3a6e', glow: 'rgba(124,212,255,.45)', label: 'Frozen', icon: '<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>' },
    mute:  { c1: '#b07cff', c2: '#3a1478', glow: 'rgba(176,124,255,.45)', label: 'Muted', icon: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>' },
    maint: { c1: '#5aa2ff', c2: '#123a8a', glow: 'rgba(90,162,255,.45)', label: 'Maintenance', icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>' }
  };
  var css = '' +
    '.shp{position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;overflow-y:auto;padding:max(70px,calc(env(safe-area-inset-top) + 60px)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:#03060f;color:#eef3ff;font-family:Inter,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}' +
    '.shp::before{content:"";position:fixed;inset:-20%;background:radial-gradient(40% 35% at 30% 25%,var(--g),transparent 70%),radial-gradient(35% 30% at 75% 80%,var(--g),transparent 70%);filter:blur(30px);opacity:.75;animation:shpDrift 14s ease-in-out infinite alternate;pointer-events:none}' +
    '.shp::after{content:"";position:fixed;inset:0;background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:44px 44px;mask-image:radial-gradient(70% 60% at 50% 45%,#000,transparent);-webkit-mask-image:radial-gradient(70% 60% at 50% 45%,#000,transparent);pointer-events:none}' +
    '.shp-card{position:relative;z-index:1;width:min(520px,100%);margin:auto;flex:none;text-align:center;padding:34px 26px 26px;border-radius:24px;background:linear-gradient(180deg,rgba(20,26,48,.92),rgba(8,11,24,.96));box-shadow:0 30px 90px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.07) inset;animation:shpIn .55s cubic-bezier(.2,.9,.25,1.15) both}' +
    '.shp-card>.shp-shine{position:absolute;inset:0;border-radius:24px;overflow:hidden;pointer-events:none}.shp-shine::after{content:"";position:absolute;top:-60%;left:-40%;width:40%;height:220%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.06),transparent);transform:rotate(18deg);animation:shpSweep 6s ease-in-out 1s infinite}' +
    '.shp-card::before{content:"";position:absolute;inset:-1.5px;border-radius:25px;padding:1.5px;background:linear-gradient(140deg,var(--c1),transparent 40%,transparent 60%,var(--c1));-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none}' +
    '.shp-em{width:92px;height:92px;margin:-84px auto 22px;border-radius:28px;display:grid;place-items:center;background:linear-gradient(145deg,var(--c1),var(--c2));box-shadow:0 18px 50px var(--g),0 0 0 6px #03060f;animation:shpPop .6s .15s cubic-bezier(.2,.9,.25,1.4) both}' +
    '.shp-em{position:relative}.shp-em::before{content:"";position:absolute;inset:-10px;border-radius:36px;background:conic-gradient(from 0deg,transparent,var(--c1),transparent 40%,transparent 60%,var(--c1),transparent);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px));mask:radial-gradient(farthest-side,transparent calc(100% - 3px),#000 calc(100% - 2px));animation:shpSpin 5s linear infinite;opacity:.9}' +
    '.shp-em::after{content:"";position:absolute;inset:-4px;border-radius:32px;box-shadow:0 0 0 0 var(--g);animation:shpPulse 2.2s ease-out infinite}' +
    '.shp-em svg{width:46px;height:46px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 3px 8px rgba(0,0,0,.35))}' +
    '.shp-kind{display:inline-block;font-weight:800;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--c1);margin-bottom:6px}' +
    '.shp h1{margin:0 0 8px;font-size:clamp(26px,6vw,36px);line-height:1.08;letter-spacing:-.02em;font-weight:850;background:linear-gradient(180deg,#fff 30%,color-mix(in srgb,var(--c1) 55%,#fff));-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '.shp-msg{margin:0 auto 16px;max-width:42ch;color:#b8c3de;font-size:15px;line-height:1.5}' +
    '.shp-time{display:inline-flex;align-items:baseline;gap:8px;padding:10px 18px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.09);margin-bottom:16px;font-variant-numeric:tabular-nums}' +
    '.shp-time b{font-size:26px;font-weight:800;color:#fff}.shp-time span{font-size:12.5px;color:#9aa7c7}' +
    '.shp-said{text-align:left;margin:0 0 16px;padding:12px 14px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.07)}' +
    '.shp-said small{display:block;font-size:11.5px;color:#8f9bbb;margin-bottom:4px;font-weight:700}.shp-said q{quotes:none;color:#ffd5dd;font-size:14px;overflow-wrap:anywhere}' +
    '.shp-ap{text-align:left;margin-top:6px;padding-top:16px;border-top:1px solid rgba(255,255,255,.08)}' +
    '.shp-ap h2{margin:0 0 4px;font-size:16px}.shp-ap p{margin:0 0 10px;color:#9aa7c7;font-size:13px}' +
    '.shp-ap textarea{width:100%;box-sizing:border-box;min-height:92px;resize:vertical;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.35);color:#fff;font:inherit;font-size:14px;outline:none}' +
    '.shp-ap textarea:focus{border-color:var(--c1);box-shadow:0 0 0 3px var(--g)}' +
    '.shp-btn{margin-top:10px;width:100%;padding:13px;border:0;border-radius:12px;font:inherit;font-weight:800;font-size:15px;color:#fff;cursor:pointer;background:linear-gradient(90deg,var(--c1),var(--c2));box-shadow:0 10px 28px var(--g)}' +
    '.shp-btn:disabled{opacity:.55;cursor:default}.shp-btn.ghost{background:rgba(255,255,255,.07);box-shadow:none}' +
    '.shp-btn:focus-visible,.shp-x:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.shp-st{margin-top:10px;font-size:13px;color:#9aa7c7;min-height:1em}.shp-st.ok{color:#7ff0b2}.shp-st.bad{color:#ff9fb0}' +
    '.shp-sent{padding:12px 14px;border-radius:12px;background:rgba(127,240,178,.08);border:1px solid rgba(127,240,178,.25);color:#c9f7dd;font-size:13.5px}' +
    '.shp-sparks{position:fixed;inset:0;pointer-events:none;background-image:radial-gradient(2px 2px at 15% 80%,var(--c1),transparent),radial-gradient(1.5px 1.5px at 35% 90%,var(--c1),transparent),radial-gradient(2px 2px at 60% 85%,var(--c1),transparent),radial-gradient(1.5px 1.5px at 80% 95%,var(--c1),transparent),radial-gradient(2.5px 2.5px at 92% 75%,var(--c1),transparent);background-size:420px 420px;opacity:.55;animation:shpRise 16s linear infinite}' +
    '.shp-snow{position:fixed;inset:0;pointer-events:none;background-image:radial-gradient(2px 2px at 20% 30%,#fff,transparent),radial-gradient(2px 2px at 70% 20%,#dff,transparent),radial-gradient(1.5px 1.5px at 40% 70%,#fff,transparent),radial-gradient(2px 2px at 85% 60%,#cef,transparent),radial-gradient(1.5px 1.5px at 10% 85%,#fff,transparent);background-size:300px 300px;animation:shpSnow 12s linear infinite;opacity:.6}' +
    '.shp-bar{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483645;display:flex;gap:12px;align-items:center;max-width:min(560px,calc(100vw - 32px));padding:12px 14px 12px 12px;border-radius:16px;background:linear-gradient(90deg,rgba(40,18,80,.97),rgba(14,10,30,.97));color:#f1eaff;box-shadow:0 18px 50px rgba(0,0,0,.5),0 0 0 1px rgba(176,124,255,.35);font-family:Inter,"Segoe UI",system-ui,sans-serif;animation:shpUp .4s cubic-bezier(.2,.9,.25,1.2) both}' +
    '.shp-bar .em{width:40px;height:40px;flex:none;border-radius:12px;display:grid;place-items:center;background:linear-gradient(145deg,#b07cff,#3a1478)}.shp-bar .em svg{width:22px;height:22px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.shp-bar .tx{min-width:0;font-size:13.5px;line-height:1.35}.shp-bar .tx b{display:block;font-size:14.5px}' +
    '.shp-bar button{flex:none;border:0;border-radius:10px;padding:9px 12px;font:inherit;font-weight:700;font-size:13px;color:#fff;background:#7b4dff;cursor:pointer}.shp-bar .shp-x{background:rgba(255,255,255,.08);padding:9px 10px}' +
    '@keyframes shpPulse{0%{box-shadow:0 0 0 0 var(--g)}70%,100%{box-shadow:0 0 0 22px transparent}}@keyframes shpSweep{0%,60%{left:-40%}100%{left:130%}}@keyframes shpRise{to{background-position:0 -420px,30px -420px,-20px -420px,10px -420px,-30px -420px}}' +
    '@keyframes shpIn{from{opacity:0;transform:translateY(24px) scale(.95)}}@keyframes shpPop{from{opacity:0;transform:scale(.4) rotate(-12deg)}}@keyframes shpUp{from{opacity:0;transform:translate(-50%,20px)}}' +
    '@keyframes shpDrift{to{transform:translate(4%,-3%) scale(1.08)}}@keyframes shpSnow{to{background-position:0 300px,40px 300px,-30px 300px,20px 300px,-10px 300px}}@keyframes shpSpin{to{transform:rotate(360deg)}}' +
    '.shp-maint .shp-em svg{animation:shpSpin 6s linear infinite}' +
    '@media (prefers-reduced-motion:reduce){.shp::before,.shp-card,.shp-em,.shp-em::before,.shp-em::after,.shp-shine::after,.shp-sparks,.shp-snow,.shp-bar,.shp-maint .shp-em svg{animation:none!important}}' +
    'html.sh-saver .shp::before{animation:none}';
  function addCss() { if (d.getElementById('shp-css')) return; var s = d.createElement('style'); s.id = 'shp-css'; s.textContent = css; (d.head || d.documentElement).appendChild(s); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function svg(p) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>'; }
  function left(ms) {
    if (ms <= 0) return { n: '0:00', u: 'ending now' };
    var s = Math.ceil(ms / 1000), dd = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
    if (dd) return { n: dd + 'd ' + hh + 'h', u: 'left' };
    if (hh) return { n: hh + ':' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss, u: 'left' };
    return { n: mm + ':' + (ss < 10 ? '0' : '') + ss, u: 'left' };
  }
  var open = {};
  function api(url, body) {
    var tok = ''; try { tok = localStorage.getItem('sh_token') || ''; } catch (e) {}
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'x-sh-token': tok }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function () { return { error: 'network', message: 'Could not reach ScrollHub. Try again.' }; });
  }
  function appealBox(ap, theme) {
    var wrap = d.createElement('div'); wrap.className = 'shp-ap';
    if (!ap || !ap.id) return null;
    if (ap.appealed || ap.status === 'appealed') { wrap.innerHTML = '<div class="shp-sent">Your appeal was sent. The owner will read it and decide. You can close this page and check back later.</div>'; return wrap; }
    if (ap.status === 'denied') { wrap.innerHTML = '<div class="shp-sent" style="background:rgba(255,95,120,.08);border-color:rgba(255,95,120,.3);color:#ffd0d8">Your appeal was denied' + (ap.note ? ': ' + esc(ap.note) : '.') + '</div>'; return wrap; }
    wrap.innerHTML = '<h2>Think this was a mistake?</h2><p>Tell the owner what happened. They see what you were flagged for next to your appeal.</p>' +
      '<textarea maxlength="600" aria-label="Your appeal" placeholder="What happened, and why this should be lifted…"></textarea>' +
      '<button class="shp-btn" type="button">Send appeal</button><div class="shp-st" role="status"></div>';
    var ta = wrap.querySelector('textarea'), b = wrap.querySelector('button'), st = wrap.querySelector('.shp-st');
    b.addEventListener('click', function () {
      var t = ta.value.trim(); if (t.length < 10) { st.className = 'shp-st bad'; st.textContent = 'Write a little more (at least 10 characters).'; ta.focus(); return; }
      b.disabled = true; st.className = 'shp-st'; st.textContent = 'Sending…';
      api('/api/appeal', { id: ap.id, token: ap.token || '', text: t }).then(function (r) {
        if (r && r.ok) { wrap.innerHTML = '<div class="shp-sent">Appeal sent. The owner will read it and decide. You can close this page and check back later.</div>'; ap.appealed = true; }
        else { b.disabled = false; st.className = 'shp-st bad'; st.textContent = (r && r.message) || 'That did not send. Try again.'; }
      });
    });
    return wrap;
  }
  function show(o) {
    o = o || {}; addCss();
    var kind = THEMES[o.kind] ? o.kind : 'ban', th = THEMES[kind];
    hide(kind);
    var el = d.createElement('div'); el.className = 'shp shp-' + kind; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-modal', 'true');
    el.style.setProperty('--c1', th.c1); el.style.setProperty('--c2', th.c2); el.style.setProperty('--g', th.glow);
    var html = (kind === 'frozen' ? '<div class="shp-snow"></div>' : '<div class="shp-sparks"></div>') +
      '<div class="shp-card"><div class="shp-shine"></div><div class="shp-em">' + svg(th.icon) + '</div><div class="shp-kind">' + esc(th.label) + '</div>' +
      '<h1>' + esc(o.title || th.label) + '</h1>' +
      (o.reason ? '<p class="shp-msg">' + esc(o.reason) + '</p>' : '') +
      (o.until ? '<div class="shp-time" aria-live="off"><b></b><span></span></div>' : (kind === 'ban' && o.until === 0 ? '<div class="shp-time"><b>Permanent</b></div>' : '')) +
      (o.said ? '<div class="shp-said"><small>What you were flagged for</small><q>' + esc(o.said) + '</q></div>' : '') +
      '</div>';
    el.innerHTML = html;
    var card = el.querySelector('.shp-card');
    var ab = appealBox(o.appeal, th); if (ab) card.appendChild(ab);
    if (o.button) { var bb = d.createElement('button'); bb.className = 'shp-btn ghost'; bb.type = 'button'; bb.textContent = o.button.text; bb.addEventListener('click', o.button.onClick); card.appendChild(bb); }
    (d.body || d.documentElement).appendChild(el);
    var tm = el.querySelector('.shp-time b'), tu = el.querySelector('.shp-time span'), timer = 0;
    if (o.until && tm) {
      var tick = function () { var l = left(o.until - Date.now()); tm.textContent = l.n; tu.textContent = l.u; if (o.until - Date.now() <= 0) { clearInterval(timer); if (o.onDone) o.onDone(); } };
      tick(); timer = setInterval(tick, 1000);
    }
    open[kind] = { el: el, timer: timer };
    return el;
  }
  function hide(kind) { var k = open[kind]; if (!k) return; clearInterval(k.timer); if (k.el && k.el.parentNode) k.el.parentNode.removeChild(k.el); delete open[kind]; }
  var bar = null;
  function mute(o) {
    o = o || {}; addCss(); if (bar) { bar.remove(); bar = null; }
    var b = d.createElement('div'); b.className = 'shp-bar'; b.setAttribute('role', 'status');
    b.innerHTML = '<div class="em">' + svg(THEMES.mute.icon) + '</div><div class="tx"><b>You are muted</b><span></span></div><button type="button">Appeal</button><button class="shp-x" type="button" aria-label="Close">✕</button>';
    var sp = b.querySelector('.tx span'), t = 0;
    var tick = function () { var ms = (o.until || 0) - Date.now(); if (o.until && ms <= 0) { clearInterval(t); b.remove(); bar = null; return; } sp.textContent = (o.message ? o.message + ' ' : '') + (o.until ? left(ms).n + ' left.' : ''); };
    tick(); if (o.until) t = setInterval(tick, 1000);
    b.querySelector('.shp-x').addEventListener('click', function () { clearInterval(t); b.remove(); bar = null; });
    b.querySelectorAll('button')[0].addEventListener('click', function () {
      fetch('/api/appeal', { credentials: 'same-origin', headers: { 'x-sh-token': (function () { try { return localStorage.getItem('sh_token') || ''; } catch (e) { return ''; } })() } }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (r) {
        var f = r && r.items && r.items.filter(function (x) { return x.kind === 'mute' && (x.status === 'active' || x.status === 'appealed' || x.status === 'denied'); })[0];
        show({ kind: 'mute', title: 'Muted in the Discord', reason: 'You can read messages, but you can\'t send any until the timer runs out.', until: o.until, said: f && f.text, appeal: f ? { id: f.id, appealed: f.appealed, status: f.status, note: f.note } : null, button: { text: 'Back to ScrollHub', onClick: function () { hide('mute'); } } });
      });
    });
    (d.body || d.documentElement).appendChild(b); bar = b;
  }
  window.SHPunish = { show: show, hide: hide, mute: mute };
})();
