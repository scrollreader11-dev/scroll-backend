/* ScrollHub Hub: Browse. The launcher for ScrollHub's proxy browser (/browse/). */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.views) return;
  var h = Hub.h, icon = Hub.icon;

  var css = document.createElement('style');
  css.textContent = [
    '.br-page{max-width:1100px}',
    '.br-hero{position:relative;overflow:hidden;border-radius:24px;padding:44px 28px 34px;text-align:center;background:radial-gradient(700px 360px at 50% 0%,rgba(59,130,246,.35),transparent 65%),linear-gradient(180deg,rgba(14,26,51,.92),rgba(5,10,22,.95));border:1px solid rgba(120,190,255,.25);box-shadow:inset 0 1px 0 rgba(255,255,255,.12),0 30px 70px rgba(0,0,0,.5)}',
    '.br-hero:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(120,170,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(120,170,255,.07) 1px,transparent 1px);background-size:40px 40px;mask-image:radial-gradient(ellipse at 50% 20%,#000 25%,transparent 75%);animation:brDrift 26s linear infinite;pointer-events:none}',
    '.br-hero>*{position:relative}',
    '.br-orb{width:120px;height:120px;margin:0 auto 18px;position:relative}',
    '.br-orb i{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(56,189,248,.5);border-top-color:transparent;border-bottom-color:transparent;animation:brSpin 3s linear infinite}',
    '.br-orb i:nth-child(2){inset:14px;border-color:rgba(125,211,252,.35);border-left-color:transparent;border-right-color:transparent;animation-duration:4.6s;animation-direction:reverse}',
    '.br-orb i:nth-child(3){inset:30px;border:1px dashed rgba(125,211,252,.4);animation-duration:9s}',
    '.br-orb span{position:absolute;inset:38px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle,rgba(56,189,248,.45),rgba(59,130,246,.1) 70%);color:#fff;box-shadow:0 0 30px rgba(56,189,248,.5)}',
    '.br-orb span svg{width:30px;height:30px}',
    '.br-h{font-size:clamp(28px,5vw,44px);font-weight:800;letter-spacing:-.02em;margin:0;background:linear-gradient(180deg,#fff,#9cc7ff);-webkit-background-clip:text;background-clip:text;color:transparent}',
    '.br-sub{color:var(--text2);margin:8px auto 0;max-width:520px;line-height:1.5}',
    '.br-go{margin:26px auto 0;max-width:620px;display:flex;align-items:center;gap:10px;height:58px;padding:0 8px 0 18px;border-radius:18px;background:rgba(3,7,16,.75);border:1px solid rgba(120,190,255,.32);transition:border-color .2s,box-shadow .2s}',
    '.br-go:focus-within{border-color:#38bdf8;box-shadow:0 0 0 4px rgba(56,189,248,.15),0 18px 50px rgba(56,189,248,.18)}',
    '.br-go svg{width:20px;height:20px;color:#38bdf8;flex:none}',
    '.br-go input{flex:1;min-width:0;border:0;outline:0;background:none;color:var(--text);font-size:17px;font-weight:600}',
    '.br-go button{height:42px;padding:0 20px;border-radius:12px;background:linear-gradient(180deg,#60a5fa,#2563eb);color:#fff;font-weight:800;letter-spacing:.05em;box-shadow:0 6px 18px rgba(37,99,235,.45)}',
    '.br-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:12px;margin-top:22px}',
    '.br-tile{display:flex;flex-direction:column;align-items:center;gap:9px;padding:16px 8px 14px;border-radius:16px;background:rgba(12,20,40,.7);border:1px solid var(--stroke);color:var(--text);font-weight:700;font-size:13px;transition:transform .2s var(--ease),border-color .2s}',
    '.br-tile:hover{transform:translateY(-3px);border-color:var(--stroke2)}',
    '.br-tile b{width:44px;height:44px;border-radius:13px;display:grid;place-items:center;font-size:19px;color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 8px 18px rgba(0,0,0,.35)}',
    '.br-feat{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:22px}',
    '.br-feat>div{padding:14px 16px;border-radius:16px;background:var(--surface);border:1px solid var(--stroke);display:flex;gap:12px;align-items:flex-start}',
    '.br-feat svg{width:22px;height:22px;color:#38bdf8;flex:none;margin-top:2px}',
    '.br-feat b{display:block;font-size:14px}.br-feat span{color:var(--text2);font-size:13px;line-height:1.4}',
    '.br-tile{position:relative;overflow:hidden}',
    '.br-tile b{transition:transform .25s var(--ease),box-shadow .25s}',
    '.br-tile:hover b{transform:scale(1.08) translateY(-1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 12px 24px rgba(0,0,0,.45)}',
    '.br-tile:after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.10),transparent);transform:skewX(-18deg);transition:left .55s var(--ease);pointer-events:none}',
    '.br-tile:hover:after{left:120%}',
    '.br-tile:active{transform:translateY(-1px) scale(.98)}',
    '.br-go button,.hb-bar button{transition:transform .2s var(--ease),box-shadow .2s,filter .2s}',
    '.br-go button:hover,.hb-bar button:hover{transform:translateY(-1px);filter:brightness(1.1);box-shadow:0 10px 24px rgba(37,99,235,.55)}',
    '.br-go button:active,.hb-bar button:active{transform:translateY(0) scale(.97)}',
    '.br-feat>div{transition:transform .25s var(--ease),border-color .25s,background .25s}',
    '.br-feat>div:hover{transform:translateY(-2px);border-color:var(--stroke2);background:var(--surface2)}',
    '.br-feat>div svg{transition:transform .3s var(--ease)}.br-feat>div:hover svg{transform:scale(1.15) rotate(-6deg)}',
    /* the browser hero on Home */
    '.hb{position:relative;overflow:hidden;margin:0 0 18px;padding:20px clamp(16px,3vw,28px) 16px;border-radius:20px;text-align:center;background:radial-gradient(800px 300px at 50% -40%,rgba(59,130,246,.45),transparent 70%),radial-gradient(500px 260px at 100% 120%,rgba(56,189,248,.16),transparent 70%),linear-gradient(180deg,rgba(13,24,48,.94),rgba(6,11,24,.96));border:1px solid rgba(120,190,255,.22);box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 24px 60px rgba(0,0,0,.45)}',
    '.hb:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(120,170,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(120,170,255,.07) 1px,transparent 1px);background-size:36px 36px;mask-image:radial-gradient(ellipse at 50% 0%,#000 10%,transparent 70%);pointer-events:none;animation:brDrift 30s linear infinite}',
    '.hb>*{position:relative}',
    '.hb-kick{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.3);color:#7dd3fc;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}',
    '.hb-kick i{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 8px #34d399;animation:hbPulse 2s ease-in-out infinite}',
    '.hb h2{margin:8px 0 0;font-size:clamp(22px,3vw,28px);font-weight:800;letter-spacing:-.025em;line-height:1.05;background:linear-gradient(180deg,#fff 30%,#9cc7ff);-webkit-background-clip:text;background-clip:text;color:transparent}',
    '.hb p{margin:8px 0 0;color:var(--text2);font-size:15px}',
    '.hb-ring{position:relative;max-width:640px;margin:14px auto 0;padding:2px;border-radius:20px;background:linear-gradient(90deg,rgba(59,130,246,.55),rgba(56,189,248,.25),rgba(59,130,246,.55));background-size:200% 100%;animation:hbFlow 6s linear infinite;transition:box-shadow .3s,transform .3s var(--ease)}',
    '.hb-ring:hover{transform:translateY(-2px);box-shadow:0 16px 40px rgba(37,99,235,.28)}',
    '.hb-ring:focus-within{background:linear-gradient(90deg,#3b82f6,#38bdf8,#818cf8,#3b82f6);background-size:200% 100%;animation-duration:2.5s;box-shadow:0 0 0 4px rgba(56,189,248,.12),0 18px 50px rgba(56,189,248,.28)}',
    '.hb-bar{display:flex;align-items:center;gap:10px;height:50px;padding:0 6px 0 16px;border-radius:18px;background:#050b18}',
    '.hb-bar>svg{width:22px;height:22px;color:#38bdf8;flex:none;transition:transform .6s var(--ease)}',
    '.hb-ring:hover .hb-bar>svg,.hb-ring:focus-within .hb-bar>svg{transform:rotate(-30deg) scale(1.12)}',
    '.hb-bar input{flex:1;min-width:0;border:0;outline:0;background:none;color:var(--text);font-size:15px;font-weight:600}',
    '.hb-bar input::placeholder{color:var(--text3);font-weight:500}',
    '.hb-bar button{height:38px;padding:0 18px;border-radius:12px;background:linear-gradient(180deg,#60a5fa,#2563eb);color:#fff;font-weight:800;font-size:14px;box-shadow:0 6px 18px rgba(37,99,235,.45);display:flex;align-items:center;gap:8px}',
    '.hb-bar button svg{width:16px;height:16px;transition:transform .25s var(--ease)}.hb-bar button:hover svg{transform:translateX(3px)}',
    '.hb-quick{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:12px}',
    '.hb-q{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 12px 0 4px;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid var(--stroke);color:var(--text2);font-size:13px;font-weight:700;transition:transform .2s var(--ease),background .2s,border-color .2s,color .2s}',
    '.hb-q b{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:11px;transition:transform .3s var(--ease)}',
    '.hb-q:hover{transform:translateY(-2px);background:rgba(255,255,255,.09);border-color:var(--stroke2);color:var(--text)}',
    '.hb-q:hover b{transform:scale(1.12) rotate(-8deg)}',
    '.hb-q:active{transform:translateY(0) scale(.97)}',
    '.hb-more{margin-top:12px;display:inline-flex;align-items:center;gap:6px;color:var(--text3);font-size:13px;font-weight:600}',
    '.hb-more:hover{color:#7dd3fc}.hb-more svg{width:14px;height:14px;transition:transform .2s var(--ease)}.hb-more:hover svg{transform:translateX(3px)}',
    '@keyframes hbFlow{to{background-position:200% 0}}@keyframes hbPulse{50%{opacity:.4}}',
    '@media(prefers-reduced-motion:reduce){.hb:before,.hb-ring,.hb-kick i{animation:none}}',
    '@media(prefers-reduced-motion:reduce){.br-tile:after{transition:none}}',
    '@keyframes brSpin{to{transform:rotate(360deg)}}@keyframes brDrift{to{background-position:40px 40px}}',
  ].join('\n');
  document.head.appendChild(css);

  var TILES = [['YouTube', 'youtube.com', '#ff0033', 'Y'], ['DuckDuckGo', 'duckduckgo.com', '#de5833', 'D'], ['Wikipedia', 'wikipedia.org', '#5b6574', 'W'], ['Reddit', 'reddit.com', '#ff4500', 'R'], ['GitHub', 'github.com', '#24292f', 'G'], ['Twitch', 'twitch.tv', '#9146ff', 'T'], ['Spotify', 'open.spotify.com', '#1db954', 'S'], ['Discord', 'discord.com/app', '#5865f2', 'D']];
  function open(q) { location.href = '/browse/' + (q ? '?u=' + encodeURIComponent(q) : ''); }

  // The first thing on Home: a big browser bar. Type a site or a search and it opens in Browse.
  function homeBar() {
    var input = h('input', { type: 'text', placeholder: 'Search or type a website, using ScrollHub’s proxy', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Search or type a website' });
    var f = h('form', { class: 'hb-bar', role: 'search' }, [icon('globe'), input, h('button', { type: 'submit' }, [h('span', { text: 'Go' }), icon('chevron-right')])]);
    f.addEventListener('submit', function (e) { e.preventDefault(); var q = input.value.trim(); if (q) open(q); else input.focus(); });
    var quick = h('div', { class: 'hb-quick' });
    TILES.slice(0, 6).forEach(function (t) { quick.appendChild(h('button', { type: 'button', class: 'hb-q', onclick: function () { open('https://' + t[1]); } }, [h('b', { text: t[3], style: 'background:' + t[2] }), t[0]])); });
    return h('section', { class: 'hb', 'aria-label': 'Browse the web' }, [
      h('span', { class: 'hb-kick' }, [h('i'), 'ScrollHub proxy online']),
      h('h2', { text: 'Where to?' }),
      h('div', { class: 'hb-ring' }, [f]),
      quick,
    ]);
  }
  var homeView = Hub.views.home;
  if (homeView) Hub.views.home = function (a) {
    var v = homeView(a);
    try { if (v && v.insertBefore) v.insertBefore(homeBar(), v.firstChild); } catch (e) {}
    return v;
  };

  Hub.views.browse = function () {
    var v = h('div', { class: 'br-page' });
    var input = h('input', { type: 'text', placeholder: 'Where to? Search or type a website', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Where to?' });
    var form = h('form', { class: 'br-go', role: 'search' }, [icon('search'), input, h('button', { type: 'submit', text: 'GO' })]);
    form.addEventListener('submit', function (e) { e.preventDefault(); open(input.value.trim()); });
    var tiles = h('div', { class: 'br-tiles' });
    TILES.forEach(function (t) { tiles.appendChild(h('button', { type: 'button', class: 'br-tile', onclick: function () { open('https://' + t[1]); } }, [h('b', { text: t[3], style: 'background:' + t[2] }), t[0]])); });
    v.appendChild(h('section', { class: 'br-hero' }, [
      h('div', { class: 'br-orb', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i'), h('span', {}, [icon('globe')])]),
      h('h1', { class: 'br-h', text: 'Browse' }),
      h('p', { class: 'br-sub', text: 'Open any website inside ScrollHub, through ScrollHub’s own proxy tunnel. Tabs, a full-screen mode and a home screen are built in.' }),
      form,
      h('div', { style: 'margin-top:14px' }, [h('button', { type: 'button', class: 'btn', onclick: function () { open(''); } }, [icon('external-link'), h('span', { text: 'Open the browser' })])]),
    ]));
    v.appendChild(tiles);
    v.appendChild(h('div', { class: 'br-feat' }, [
      h('div', {}, [icon('layout-grid'), h('div', {}, [h('b', { text: 'Tabs' }), h('span', { text: 'Up to 8 sites at once. Alt+T opens a tab, Alt+W closes one.' })])]),
      h('div', {}, [icon('zap'), h('div', {}, [h('b', { text: 'Live tunnel HUD' }), h('span', { text: 'See the tunnel status and your ping while you browse.' })])]),
      h('div', {}, [icon('fullscreen'), h('div', {}, [h('b', { text: 'Full screen' }), h('span', { text: 'One button hides everything but the website.' })])]),
    ]));
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
    return v;
  };
})();
