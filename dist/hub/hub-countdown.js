/* The big site countdown ("time till the event"). The owner turns it on in the admin panel
   (New Casino Reveal tab). When it is on:
     - Home opens with a big glass countdown card: days, hours, minutes and seconds ticking down
     - every other page shows a small glass pill with the time left (it hides for this visit with ×)
   At zero it changes to "It's happening now" with a button into the casino. */
(function () {
  var Hub = window.Hub; if (!Hub) return;
  var h = Hub.h, cd = null, skew = 0, pill = null, pillHidden = false, timer = null;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function now() { return Date.now() + skew; }
  function parts(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s % 86400 / 3600), Math.floor(s % 3600 / 60), s % 60]; }
  function load() {
    fetch('/api/countdown', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || !r.ok) return; skew = r.now - Date.now(); var was = cd && cd.on; cd = r.on && !r.live ? r : null;
      if (!!cd !== !!was && Hub.parse && Hub.parse().name === 'home' && Hub.render) Hub.render(true);
      paintPill();
    }).catch(function () {});
  }
  // ---------------------------------------------------------------- styles
  var css = document.createElement('style');
  css.textContent = [
    '.sh-cd{position:relative;overflow:hidden;margin:0 0 22px;padding:26px 28px;border-radius:28px;color:#fff;background:radial-gradient(120% 140% at 10% 0%,#7b2cbf 0%,#3a1466 45%,#12062a 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 18px 40px rgba(40,10,80,.35);isolation:isolate}',
    '.sh-cd::before{content:"";position:absolute;inset:-40%;background:conic-gradient(from 0deg,rgba(255,79,216,.0),rgba(255,79,216,.35),rgba(79,255,224,.25),rgba(255,209,102,.3),rgba(255,79,216,0));animation:shcdspin 14s linear infinite;z-index:-1;filter:blur(40px)}',
    '@keyframes shcdspin{to{transform:rotate(360deg)}}',
    '.sh-cd-k{font:600 14px/1.2 inherit;letter-spacing:.4px;color:#ffd166}',
    '.sh-cd h2{margin:6px 0 4px;font-size:clamp(28px,4.4vw,46px);line-height:1.05}',
    '.sh-cd p{margin:0 0 18px;color:rgba(255,255,255,.85);font-size:16px;max-width:60ch}',
    '.sh-cd-n{display:flex;flex-wrap:wrap;gap:12px}',
    '.sh-cd-u{min-width:92px;padding:12px 14px 10px;border-radius:20px;text-align:center;background:linear-gradient(135deg,rgba(255,255,255,.22),rgba(255,255,255,.06));border:1px solid rgba(255,255,255,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.55);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}',
    '.sh-cd-u b{display:block;font-size:clamp(34px,5.4vw,56px);line-height:1;font-variant-numeric:tabular-nums;text-shadow:0 0 22px rgba(255,209,102,.55)}',
    '.sh-cd-u span{font-size:13px;color:rgba(255,255,255,.8)}',
    '.sh-cd-go{margin-top:16px}',
    '.sh-cd-pill{position:fixed;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;align-items:center;gap:10px;padding:7px 8px 7px 14px;border-radius:999px;color:#fff;font-weight:600;font-size:14px;background:linear-gradient(135deg,rgba(255,255,255,.22),rgba(255,255,255,.06));background-color:rgba(58,20,102,.62);border:1px solid rgba(255,255,255,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),0 10px 26px rgba(20,6,40,.35);backdrop-filter:blur(16px) saturate(160%);-webkit-backdrop-filter:blur(16px) saturate(160%);cursor:pointer}',
    '.sh-cd-pill b{font-variant-numeric:tabular-nums;color:#ffd166}',
    '.sh-cd-pill button{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;border:0;background:rgba(255,255,255,.16);color:#fff;font-size:16px;line-height:1;cursor:pointer}',
    '@media (max-width:760px){.sh-cd-pill{bottom:calc(84px + env(safe-area-inset-bottom,0px));right:12px}}',
    '@media (prefers-reduced-motion:reduce){.sh-cd::before{animation:none}}'
  ].join('\n');
  document.head.appendChild(css);
  // ---------------------------------------------------------------- the big card on Home
  function card() {
    var units = [['Days', 0], ['Hours', 1], ['Minutes', 2], ['Seconds', 3]], nums = [];
    var row = h('div', { class: 'sh-cd-n', role: 'timer', 'aria-live': 'off' }, units.map(function (u) { var b = h('b', { text: '00' }); nums.push(b); return h('div', { class: 'sh-cd-u' }, [b, h('span', { text: u[0] })]); }));
    var title = h('h2', { text: cd.title }), go = h('a', { class: 'btn primary sh-cd-go', href: '#/game/scrollhub-casino', text: 'Go to the casino' }); go.hidden = true;
    var el = h('section', { class: 'sh-cd', 'aria-label': 'Countdown to ' + cd.title }, [h('div', { class: 'sh-cd-k', text: 'TIME TILL THE EVENT' }), title, cd.sub ? h('p', { text: cd.sub }) : h('p', { text: 'Be in the casino when the clock hits zero.' }), row, go]);
    function tick() { if (!el.isConnected) return; var left = cd.at - now(), p = parts(left); nums.forEach(function (n, i) { n.textContent = i ? pad(p[i]) : String(p[i]); }); if (left <= 0) { title.textContent = "It's happening now"; go.hidden = false; } setTimeout(tick, 1000 - (now() % 1000)); }
    tick(); return el;
  }
  // ---------------------------------------------------------------- the small pill everywhere else
  function paintPill() {
    var onHome = Hub.parse && Hub.parse().name === 'home', playing = !!Hub.playing;
    if (!cd || pillHidden || onHome || playing) { if (pill) { pill.remove(); pill = null; } return; }
    if (!pill) {
      var x = h('button', { type: 'button', 'aria-label': 'Hide the countdown', text: '×' });
      pill = h('div', { class: 'sh-cd-pill', role: 'link', tabindex: '0', title: cd.title }, [h('span', { class: 'sh-cd-t' }), h('b', { class: 'sh-cd-l' }), x]);
      pill.addEventListener('click', function (e) { if (e.target === x) { pillHidden = true; paintPill(); return; } location.hash = '#/home'; });
      document.body.appendChild(pill);
    }
    var left = cd.at - now(), p = parts(left);
    pill.querySelector('.sh-cd-t').textContent = cd.title + (left > 0 ? ' in' : '');
    pill.querySelector('.sh-cd-l').textContent = left > 0 ? (p[0] ? p[0] + 'd ' : '') + pad(p[1]) + ':' + pad(p[2]) + ':' + pad(p[3]) : 'is happening now';
  }
  // Home gets the big card on top
  function wrapHome() {
    var base = Hub.views && Hub.views.home; if (!base || base._cd) return;
    Hub.views.home = function (a) { var node = base(a); try { if (cd && node && node.insertBefore) node.insertBefore(card(), node.firstChild); } catch (e) {} return node; };
    Hub.views.home._cd = true;
  }
  wrapHome(); setTimeout(wrapHome, 0);
  window.addEventListener('hashchange', function () { setTimeout(paintPill, 0); });
  timer = setInterval(paintPill, 1000);
  load(); setInterval(load, 60000);
})();
