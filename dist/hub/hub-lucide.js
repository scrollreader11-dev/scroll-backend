/* Home: a blue and white animated swirl behind a big "scrollhub" wordmark, one search bar that finds games and
   pages as you type, and a row of pinned tiles. The usual Home rows carry on underneath. */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.views || !Hub.views.home) return;
  var h = Hub.h, icon = Hub.icon;

  // Pages you can jump to by typing their name
  var PAGES = [
    ['Casino', 'dices', '#/game/scrollhub-casino', 'casino crash blackjack hi-lo roulette vip'],
    ['Game Hub', 'gamepad-2', '#/game/scrollhub-arcade', 'game hub arcade bedwars royale'],
    ['Boss Gate', 'skull', '/arcade?boss=1', 'boss bosses glacia gearlord nulla fight'],
    ['Discord', 'message-square', '#/discord', 'discord chat servers messages dm'],
    ['Friends', 'users', '#/friends', 'friends'],
    ['My Library', 'library-big', '#/library', 'library favorites saved'],
    ['Games', 'gamepad-2', '#/games', 'games all games every game browse'],
    ['Store', 'shopping-bag', '#/store', 'store shop featured'],
    ['Watch', 'tv', '#/watch', 'watch movies shows tv'],
    ['Originals', 'crown', '#/originals', 'originals scrollhub games']
  ];
  var PINS = [['Casino', 'dices', '#/game/scrollhub-casino', '#ffc14d'], ['Game Hub', 'gamepad-2', '#/game/scrollhub-arcade', '#7dd3fc'], ['Boss Gate', 'skull', '/arcade?boss=1', '#c39bff'],
    ['Discord', 'message-square', '#/discord', '#8b93ff'], ['Rust 2D', 'pickaxe', '#/game/scrollhub-rust2d', '#ff9248'], ['Games', 'layout-grid', '#/games', '#93c5fd']];

  function allowed(href) {
    if (href.indexOf('casino') >= 0 && Hub.canCasino && !Hub.canCasino()) return false;
    if ((href.indexOf('#/store') === 0 || href === '#/games') && Hub.canStore && !Hub.canStore()) return false;
    if ((href === '#/discord' || href === '#/friends') && !(Hub.me && Hub.me.kind === 'user')) return false;
    return true;
  }
  function go(href) { if (/^https?:/.test(href)) { window.open(href, '_blank', 'noopener'); return; } if (href.charAt(0) === '#') location.hash = href.slice(1); else location.href = href; }

  function hero() {
    var wrap = h('section', { class: 'lx-hero', 'aria-label': 'Search ScrollHub' });
    var mark = h('div', { class: 'lx-mark' }, [h('h1', { text: (Hub.siteName ? Hub.siteName() : 'ScrollHub').toLowerCase() }), h('span', { class: 'lx-bar', 'aria-hidden': 'true' })]);
    wrap.appendChild(mark);

    // search: games and pages as you type; Enter opens the top pick, or the full results
    var box = h('div', { class: 'lx-search', role: 'combobox', 'aria-expanded': 'false', 'aria-haspopup': 'listbox' });
    var input = h('input', { type: 'search', placeholder: 'Search games, pages or the web', 'aria-label': 'Search games, pages or the web', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' });
    var list = h('div', { class: 'lx-sugg', role: 'listbox', hidden: '' }), sel = -1, items = [];
    box.appendChild(icon('search')); box.appendChild(input); box.appendChild(h('kbd', { class: 'lx-kbd', text: '/' })); box.appendChild(list);
    function close() { list.hidden = true; box.setAttribute('aria-expanded', 'false'); sel = -1; }
    function paint() {
      var q = input.value.trim().toLowerCase(); Hub.clear(list); items = []; sel = -1;
      if (!q) { close(); return; }
      // pages: the name starts with what you typed, or (3+ letters) one of its keywords does
      var starts = function (txt) { return txt.split(/[\s-]+/).some(function (w) { return w.indexOf(q) === 0; }); };
      var pages = PAGES.filter(function (p) { return allowed(p[2]) && (starts(p[0].toLowerCase()) || (q.length >= 3 && starts(p[3]))); });
      var games = (Hub.search ? Hub.search(q, 7) : []).map(function (g) { return { t: g.title, img: g.art, href: '#/game/' + encodeURIComponent(g.id), k: g.kind === 'original' ? 'Original' : 'Game' }; });
      pages.slice(0, 3).forEach(function (p) { items.push({ t: p[0], i: p[1], href: p[2], k: 'Page' }); });
      items = items.concat(games);
      items = items.slice(0, 7);
      // a normal web search, opened in a new tab (it goes straight to DuckDuckGo, not through ScrollHub)
      items.push({ t: 'Search the web for "' + input.value.trim() + '"', i: 'globe', href: 'https://duckduckgo.com/?q=' + encodeURIComponent(input.value.trim()), k: 'Web' });
      items.forEach(function (it, n) {
        var a = h('a', { class: 'lx-opt', role: 'option', href: it.href, id: 'lx-o' + n }, [
          it.img ? h('img', { src: it.img, alt: '', loading: 'lazy' }) : h('span', { class: 'lx-oi' }, icon(it.i || 'gamepad-2')),
          h('span', { class: 'lx-ot', text: it.t }), it.k ? h('span', { class: 'lx-ok', text: it.k }) : null]);
        a.addEventListener('mousedown', function (e) { e.preventDefault(); go(it.href); });
        list.appendChild(a);
      });
      list.hidden = false; box.setAttribute('aria-expanded', 'true');
    }
    function mark2() { Array.prototype.forEach.call(list.children, function (c, n) { c.classList.toggle('on', n === sel); }); if (sel >= 0) input.setAttribute('aria-activedescendant', 'lx-o' + sel); else input.removeAttribute('aria-activedescendant'); }
    input.addEventListener('input', paint);
    input.addEventListener('focus', function () { if (input.value.trim()) paint(); });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); sel = (sel + 1) % items.length; mark2(); }
      else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; mark2(); }
      else if (e.key === 'Escape') { input.value = ''; close(); }
      else if (e.key === 'Enter') { e.preventDefault(); var q = input.value.trim(); if (!q) return; var it = items[sel >= 0 ? sel : 0]; go(it ? it.href : '#/search/' + encodeURIComponent(q)); }
    });
    wrap.appendChild(box);

    // pinned tiles
    var pins = h('nav', { class: 'lx-pins', 'aria-label': 'Pinned' });
    PINS.forEach(function (p) {
      if (!allowed(p[2])) return;
      var a = h('a', { class: 'lx-pin', href: p[2] }, [h('span', { class: 'lx-pi', style: '--c:' + p[3] }, icon(p[1])), h('span', { class: 'lx-pt', text: p[0] })]);
      pins.appendChild(a);
    });
    wrap.appendChild(pins);
    wrap.appendChild(settingsBar());
    setTimeout(function () { if (Hub.parse().name === 'home' && !('ontouchstart' in window)) try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);
    return wrap;
  }

  // ---------------------------------------------------------------- quick settings on Home
  // The settings people change most, one tap each. Everything else is behind "All settings".
  function seg(label, opts, cur, onPick) {
    var g = h('div', { class: 'lx-seg', role: 'radiogroup', 'aria-label': label }, [h('span', { class: 'lx-sl', text: label })]);
    opts.forEach(function (o) {
      var b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(o[0] === cur), class: o[0] === cur ? 'on' : '', text: o[1] });
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(g.querySelectorAll('button'), function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
        onPick(o[0]);
      });
      g.appendChild(b);
    });
    return g;
  }
  function settingsBar() {
    var P = Hub.prefs || {}, bar = h('div', { class: 'lx-set', role: 'group', 'aria-label': 'Quick settings' });
    bar.appendChild(seg('Background', [['swirl', 'Swirl'], ['still', 'Still'], ['off', 'Off']], P.homeBg || 'swirl', function (v) { Hub.setPref('homeBg', v); applyBg(); }));
    bar.appendChild(seg('Animations', [['auto', 'On'], ['reduce', 'Off']], P.motion === 'reduce' ? 'reduce' : 'auto', function (v) { Hub.setPref('motion', v); applyBg(); }));
    var snd = (Hub.sounds || [['off', 'Off']]).filter(function (x) { return x[0] === 'off' || x[0] === 'soft' || x[0] === 'arcade'; });
    bar.appendChild(seg('Sounds', snd, P.sound || 'off', function (v) { Hub.setPref('sound', v); if (v !== 'off' && Hub.sfxPreview) Hub.sfxPreview(v); }));
    bar.appendChild(seg('Size', [['sm', 'S'], ['md', 'M'], ['lg', 'L']], P.size || 'md', function (v) { Hub.setPref('size', v); }));
    bar.appendChild(seg('Battery saver', [['1', 'On'], ['0', 'Off']], window.SH_SAVER ? '1' : '0', function (v) { try { localStorage.setItem('sh_saver', v); } catch (e) {} if ((v === '1') !== !!window.SH_SAVER) location.reload(); }));
    bar.appendChild(seg('Smooth mode', [['auto', 'Auto'], ['lite', 'On']], P.perf === 'lite' ? 'lite' : 'auto', function (v) { Hub.setPref('perf', v); }));
    bar.appendChild(h('button', { class: 'lx-all', type: 'button', onclick: function () { Hub.settingsModal && Hub.settingsModal('app'); } }, [icon('settings'), 'All settings']));
    return bar;
  }
  // ---------------------------------------------------------------- first-time setup
  // A quick popup right after signing in, once per browser. It has to be answered:
  // there's no close button, and Save stays off until battery saver is picked.
  Hub.quickSetup = function (done) {
    var seen = false; try { seen = localStorage.getItem('sh_setup') === '1'; } catch (e) {}
    if (seen || document.getElementById('qsetup')) { done && done(); return; }
    var P = Hub.prefs || {}, pick = { saver: null };
    var save = h('button', { class: 'qs-save', type: 'button', disabled: 'disabled', text: 'Pick battery saver to continue' });
    var touch = !!window.SH_TOUCH;
    var snd = (Hub.sounds || [['off', 'Off']]).filter(function (x) { return x[0] === 'off' || x[0] === 'soft' || x[0] === 'arcade'; });
    var row = function (ic, title, note, segEl) { return h('div', { class: 'qs-row' }, [h('div', { class: 'qs-ic' }, icon(ic)), h('div', { class: 'qs-l' }, [h('b', { text: title }), h('span', { text: note })]), segEl]); };
    var box = h('div', { class: 'qs-box', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'qsT' }, [
      h('div', { class: 'qs-head' }, [h('img', { class: 'qs-logo', src: '/hub/logo-mark.png', alt: '' }), h('div', {}, [h('h2', { id: 'qsT', text: 'Welcome to ScrollHub' }), h('p', { class: 'qs-sub', text: 'Ten-second setup. Change any of it later in Settings.' })])]),
      row('zap', 'Battery saver', touch ? 'Recommended on this device. Animations run at 30 fps and a bit softer, so your battery lasts much longer.' : 'Runs animations at 30 fps and a bit softer. Useful on laptops running on battery.',
        seg('Battery saver', [['1', 'On'], ['0', 'Off']], '', function (v) { pick.saver = v; save.disabled = false; save.textContent = 'Save and start'; box.classList.add('ready'); })),
      row('volume-2', 'Sounds', 'Clicks and effects around the site.', seg('Sounds', snd, P.sound || 'off', function (v) { Hub.setPref('sound', v); if (v !== 'off' && Hub.sfxPreview) Hub.sfxPreview(v); })),
      row('sparkles', 'Animations', 'Moving backgrounds and effects.', seg('Animations', [['auto', 'On'], ['reduce', 'Off']], P.motion === 'reduce' ? 'reduce' : 'auto', function (v) { Hub.setPref('motion', v); })),
      row('palette', 'Home background', 'What plays behind the Home page.', seg('Home background', [['swirl', 'Swirl'], ['still', 'Still'], ['off', 'Off']], P.homeBg || 'swirl', function (v) { Hub.setPref('homeBg', v); })),
      save
    ]);
    var wrap = h('div', { id: 'qsetup', class: 'qs-wrap' }, [box]);
    document.body.appendChild(wrap);
    var trap = function (e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener('keydown', trap, true);
    save.addEventListener('click', function () {
      if (!pick.saver) return;
      try { localStorage.setItem('sh_setup', '1'); localStorage.setItem('sh_saver', pick.saver); } catch (e) {}
      document.removeEventListener('keydown', trap, true); wrap.remove();
      if ((pick.saver === '1') !== !!window.SH_SAVER) { location.reload(); return; }
      if (typeof applyBg === 'function') try { applyBg(); } catch (e) {}
      done && done();
    });
    setTimeout(function () { var b = box.querySelector('button'); if (b) b.focus(); }, 60);
  };
  function motionOff() { return (Hub.prefs && Hub.prefs.motion === 'reduce') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function applyBg() {
    var mode = (Hub.prefs && Hub.prefs.homeBg) || 'swirl';
    document.documentElement.classList.toggle('lx-plain', mode === 'off');
    still = mode === 'still' || motionOff();
    if (mode !== 'off') { if (raf) { cancelAnimationFrame(raf); raf = 0; } last = 0; swirlOn(true); }
  }

  var base = Hub.views.home;
  Hub.views.home = function (a) {
    var node = base(a);
    try { if (node && node.insertBefore) node.insertBefore(hero(), node.firstChild); } catch (e) { if (window.console) console.error(e); }
    return node;
  };
  // ---------------------------------------------------------------- the swirl
  // Drawn small (about 1/8 of the screen) and scaled up smoothly, so it costs very little: each pixel's distance and
  // angle are worked out once, sine comes from a table, ~24 frames a second, paused when Home isn't showing or the
  // tab is hidden, and held still for people who turn off animations.
  var cv = null, cx = null, img = null, W = 0, H = 0, raf = 0, last = 0, t0 = performance.now();
  var still = false;
  var TW = null, RR = null, FADE = null, COLX = null, ROWY = null;
  var SN = 4096, SIN = new Float32Array(SN), K = SN / (Math.PI * 2);
  for (var q = 0; q < SN; q++) SIN[q] = Math.sin(q / K);
  function sn(x) { return SIN[(x * K | 0) & (SN - 1)]; }   // fast sine (good enough for a background)
  // The swirl's eye sits right behind the "scrollhub" wordmark (the page area beside the sidebar, not the whole window).
  var eyeX = -1, eyeY = -1;
  function eye() {
    var m = document.querySelector('.lx-mark h1'), sc = document.getElementById('scroll');
    if (!m) return [innerWidth / 2, innerHeight * .42];
    var r = m.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2 + (sc ? sc.scrollTop : 0)];
  }
  function swirlSize() {
    var s = 8, w = Math.max(60, Math.ceil(innerWidth / s)), hh = Math.max(45, Math.ceil(innerHeight / s)), e = eye();
    var ex = Math.round(e[0] / s), ey = Math.round(e[1] / s);
    if (w === W && hh === H && ex === eyeX && ey === eyeY) return;
    if (w !== W || hh !== H) { W = w; H = hh; cv.width = W; cv.height = H; img = cx.createImageData(W, H); }
    eyeX = ex; eyeY = ey;
    var n = W * H, cxp = ex, cyp = ey, sc = 1 / Math.max(W, H), p = 0;
    TW = new Float32Array(n); RR = new Float32Array(n); FADE = new Float32Array(n); COLX = new Float32Array(W); ROWY = new Float32Array(H);
    for (var x = 0; x < W; x++) COLX[x] = (x - cxp) * sc * 7;
    for (var y = 0; y < H; y++) ROWY[y] = (y - cyp) * sc * 6;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++, p++) {
      var dx = (x - cxp) * sc, dy = (y - cyp) * sc, r = Math.sqrt(dx * dx + dy * dy) + 1e-4;
      TW[p] = Math.atan2(dy, dx) + 2.6 / (r * 9 + .9);   // the twist: tighter near the middle
      RR[p] = r; FADE[p] = Math.min(1, 1.25 - r * .9);    // dim toward the edges
    }
    for (p = 3; p < n * 4; p += 4) img.data[p] = 255;
  }
  // palette: deep navy -> royal blue -> sky -> white
  var PAL = new Uint8ClampedArray(256 * 3);
  (function () {
    var stops = [[0, 3, 8, 28], [.35, 13, 52, 160], [.6, 37, 99, 235], [.8, 125, 180, 255], [.93, 225, 238, 255], [1, 255, 255, 255]];
    for (var i = 0; i < 256; i++) {
      var x = i / 255, k = 0; while (k < stops.length - 2 && x > stops[k + 1][0]) k++;
      var a = stops[k], b = stops[k + 1], f = (x - a[0]) / (b[0] - a[0]);
      PAL[i * 3] = a[1] + (b[1] - a[1]) * f; PAL[i * 3 + 1] = a[2] + (b[2] - a[2]) * f; PAL[i * 3 + 2] = a[3] + (b[3] - a[3]) * f;
    }
  })();
  var CX = null, CY = null;
  function drawSwirl(now) {
    var t = (now - t0) / 1000, d = img.data, p = 0, o = 0, spin = t * .22, a1 = t * .6 + spin * 3, a2 = t * .35 - spin * 5;
    if (!CX || CX.length !== W) CX = new Float32Array(W); if (!CY || CY.length !== H) CY = new Float32Array(H);
    for (var x = 0; x < W; x++) CX[x] = sn(COLX[x] + t * .4) * .2;          // a slow drift laid over the spiral
    for (var y = 0; y < H; y++) CY[y] = sn(ROWY[y] - t * .3 + 1.5708);
    for (y = 0; y < H; y++) {
      var cy = CY[y];
      for (x = 0; x < W; x++, p++, o += 4) {
        var tw = TW[p], r = RR[p];
        var v = sn(tw * 3 + r * 10 - a1) * .55 + sn(tw * 5 - r * 17 + a2) * .25 + CX[x] * cy;
        v = v * .5 + .5; v = v * v * (3 - 2 * v) * FADE[p];
        var i = (v <= 0 ? 0 : v >= 1 ? 255 : v * 255 | 0) * 3;
        d[o] = PAL[i]; d[o + 1] = PAL[i + 1]; d[o + 2] = PAL[i + 2];
      }
    }
    cx.putImageData(img, 0, 0);
  }
  function loop(now) {
    raf = 0; if (!document.documentElement.classList.contains('lx') || document.hidden) return;
    if (now - last > (window.SH_SAVER ? 110 : 40)) { last = now; swirlSize(); drawSwirl(now); }
    if (!still) raf = requestAnimationFrame(loop);
  }
  function swirlOn(on) {
    if (on) { var m = (Hub.prefs && Hub.prefs.homeBg) || 'swirl'; still = m === 'still' || motionOff(); document.documentElement.classList.toggle('lx-plain', m === 'off'); if (m === 'off') return; }
    if (on && !cv) {
      cv = document.createElement('canvas'); cv.id = 'swirl'; cv.setAttribute('aria-hidden', 'true'); cx = cv.getContext('2d');
      document.body.insertBefore(cv, document.body.firstChild); addEventListener('resize', function () { if (cv) { swirlSize(); if (still) drawSwirl(performance.now()); } });
    }
    if (on && !raf) raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && document.documentElement.classList.contains('lx')) swirlOn(true); });

  // Home gets the swirl; other pages keep their usual background.
  var render = Hub.render;
  Hub.render = function (k) { var r = render.apply(this, arguments), home = Hub.parse().name === 'home'; document.documentElement.classList.toggle('lx', home); swirlOn(home); if (home && cv) { eyeX = -1; requestAnimationFrame(function () { if (cv) swirlSize(); }); } return r; };
  // "/" jumps to the search bar from anywhere on Home
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || Hub.parse().name !== 'home') return;
    var t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var i = document.querySelector('.lx-search input'); if (i) { e.preventDefault(); i.focus(); }
  });
})();
