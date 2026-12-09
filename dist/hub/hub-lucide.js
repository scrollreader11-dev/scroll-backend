/* Home, Lucide style: a black page with a purple aurora, a big "scrollhub" wordmark, one search bar that finds
   games and pages as you type, and a row of pinned tiles. The usual Home rows carry on underneath. */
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
    ['Store', 'shopping-bag', '#/store/all', 'store all games browse'],
    ['Watch', 'tv', '#/watch', 'watch movies shows tv'],
    ['Originals', 'crown', '#/originals', 'originals scrollhub games']
  ];
  var PINS = [['Casino', 'dices', '#/game/scrollhub-casino', '#ffc14d'], ['Game Hub', 'gamepad-2', '#/game/scrollhub-arcade', '#7dd3fc'], ['Boss Gate', 'skull', '/arcade?boss=1', '#c39bff'],
    ['Discord', 'message-square', '#/discord', '#8b93ff'], ['Racing', 'flag', '#/game/scrollhub-racing', '#86efac'], ['Store', 'shopping-bag', '#/store/all', '#f9a8d4']];

  function allowed(href) {
    if (href.indexOf('casino') >= 0 && Hub.canCasino && !Hub.canCasino()) return false;
    if (href.indexOf('#/store') === 0 && Hub.canStore && !Hub.canStore()) return false;
    if ((href === '#/discord' || href === '#/friends') && !(Hub.me && Hub.me.kind === 'user')) return false;
    return true;
  }
  function go(href) { if (href.charAt(0) === '#') location.hash = href.slice(1); else location.href = href; }

  function hero() {
    var wrap = h('section', { class: 'lx-hero', 'aria-label': 'Search ScrollHub' });
    wrap.appendChild(h('div', { class: 'lx-aurora', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i')]));
    var mark = h('div', { class: 'lx-mark' }, [h('h1', { text: (Hub.siteName ? Hub.siteName() : 'ScrollHub').toLowerCase() }), h('span', { class: 'lx-bar', 'aria-hidden': 'true' })]);
    wrap.appendChild(mark);

    // search: games and pages as you type; Enter opens the top pick, or the full results
    var box = h('div', { class: 'lx-search', role: 'combobox', 'aria-expanded': 'false', 'aria-haspopup': 'listbox' });
    var input = h('input', { type: 'search', placeholder: 'Search games or pages', 'aria-label': 'Search games or pages', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search' });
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
      items = items.slice(0, 8);
      if (!items.length) items.push({ t: 'No match for "' + input.value.trim() + '". See all results', i: 'search', href: '#/search/' + encodeURIComponent(input.value.trim()), k: '' });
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
    setTimeout(function () { if (Hub.parse().name === 'home' && !('ontouchstart' in window)) try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);
    return wrap;
  }

  var base = Hub.views.home;
  Hub.views.home = function (a) {
    var node = base(a);
    try { if (node && node.insertBefore) node.insertBefore(hero(), node.firstChild); } catch (e) { if (window.console) console.error(e); }
    return node;
  };
  // Home gets the black Lucide look; other pages keep their usual background.
  var render = Hub.render;
  Hub.render = function (k) { var r = render.apply(this, arguments); document.documentElement.classList.toggle('lx', Hub.parse().name === 'home'); return r; };
  // "/" jumps to the search bar from anywhere on Home
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || Hub.parse().name !== 'home') return;
    var t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var i = document.querySelector('.lx-search input'); if (i) { e.preventDefault(); i.focus(); }
  });
})();
