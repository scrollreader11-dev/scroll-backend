/* Badges in the hub: a Badges section on every profile (yours shows progress on the ones you haven't earned,
   and lets you pick which badge shows next to your name in chat), plus a notification for each new badge.
   Badge list and icons: /badges-defs.js. Server: badges.js (/api/badges, /api/badges/feature). */
(function () {
  var Hub = window.Hub; if (!Hub || !window.SHBadge) return;
  var h = Hub.h, icon = Hub.icon, mineData = null;
  function css() {
    if (document.getElementById('hubBadgeCss')) return;
    var s = document.createElement('style'); s.id = 'hubBadgeCss';
    s.textContent = [
      '.bdg-sec{margin-top:22px;border-radius:20px;background:var(--glass);box-shadow:var(--glass-edge);padding:18px 20px}',
      '.bdg-sec .top{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:4px}.bdg-sec h2{margin:0;font-size:20px}.bdg-sec .top span{color:var(--text3);font-size:14px}',
      '.bdg-sec .hint{color:var(--text2);margin:0 0 14px;font-size:14px}',
      '.bdg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}',
      '.bdg{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:14px;background:var(--surface2);box-shadow:0 0 0 1px var(--stroke);min-width:0;text-align:left;font:inherit;color:var(--text)}',
      'button.bdg{cursor:pointer;border:0}button.bdg:hover{box-shadow:0 0 0 1px var(--stroke2)}button.bdg:focus-visible{outline:2px solid var(--blue-hi);outline-offset:2px}',
      '.bdg.on{box-shadow:0 0 0 2px var(--blue-hi);background:var(--surface3)}',
      '.bdg .tx{min-width:0;display:flex;flex-direction:column;gap:2px}.bdg b{font-size:14px;line-height:1.2}.bdg small{color:var(--text3);font-size:12px;line-height:1.3}',
      '.bdg.lock .shb-chip{background:#2a3450!important;box-shadow:none!important}.bdg.lock .shb-chip svg{stroke:#6b7ba3}.bdg.lock b{color:var(--text2)}',
      '.bdg .bar{height:5px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:3px}.bdg .bar i{display:block;height:100%;background:var(--blue-hi)}',
      '.bdg .tag{font-size:11px;font-weight:700;color:var(--blue-hi)}',
    ].join('');
    document.head.appendChild(s);
  }
  function when(ts) { return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
  function num(n) { return Hub.num ? Hub.num(n) : String(n); }

  function section(who, mine) {
    css();
    var sec = h('section', { class: 'bdg-sec', 'aria-label': 'Badges' }), body = h('div', {}, h('p', { class: 'hint', text: 'Loading badges…' }));
    var count = h('span'); sec.appendChild(h('div', { class: 'top' }, [h('h2', { text: 'Badges' }), count])); sec.appendChild(body);
    Hub.api('/api/badges' + (mine ? '' : '?u=' + encodeURIComponent(who))).then(function (r) {
      Hub.clear(body);
      if (!r || !r.ok) { body.appendChild(h('p', { class: 'hint', text: (r && r.message) || 'Badges could not load.' })); return; }
      if (mine) { mineData = r; Hub.emit && Hub.emit('notifs'); }
      count.textContent = num(r.earned) + ' of ' + num(r.total) + ' earned';
      if (r.guest) { body.appendChild(h('p', { class: 'hint', text: 'Sign in to earn badges in Starship Traitor, Bedwars, King Bust fights and with your clips.' })); return; }
      var got = r.badges.filter(function (b) { return b.got; }).sort(function (a, b) { return b.got - a.got; }), locked = r.badges.filter(function (b) { return !b.got; });
      if (mine) body.appendChild(h('p', { class: 'hint', text: got.length ? 'Pick the badge that shows next to your name in chat. Tap it again to hide it.' : 'Play to earn your first badge. The one you earn shows next to your name in chat.' }));
      else if (!got.length) { body.appendChild(h('p', { class: 'hint', text: who + ' hasn’t earned a badge yet.' })); return; }
      var grid = h('div', { class: 'bdg-grid' });
      got.forEach(function (b) {
        var d = SHBadge.get(b.id); if (!d) return;
        var on = r.featured === b.id;
        var tx = h('span', { class: 'tx' }, [h('b', { text: d.name }), h('small', { text: d.desc }), h('small', { text: SHBadge.tierName(d.tier) + ' · earned ' + when(b.got) }), on ? h('span', { class: 'tag', text: mine ? 'Shown in chat' : 'Featured' }) : null]);
        var el = mine ? h('button', { class: 'bdg' + (on ? ' on' : ''), type: 'button', 'aria-pressed': on ? 'true' : 'false' }, [SHBadge.chip(b.id, 40), tx]) : h('div', { class: 'bdg' + (on ? ' on' : '') }, [SHBadge.chip(b.id, 40), tx]);
        if (mine) el.addEventListener('click', function () {
          Hub.api('/api/badges/feature', { body: { id: on ? '' : b.id } }).then(function (x) { if (x && x.ok) { Hub.toast(x.featured ? d.name + ' now shows next to your name' : 'Your badge is hidden in chat'); var nw = section(who, mine); sec.replaceWith(nw); } else Hub.toast((x && x.message) || 'That didn’t work.'); });
        });
        grid.appendChild(el);
      });
      if (mine) locked.forEach(function (b) {
        var d = SHBadge.get(b.id); if (!d) return;
        grid.appendChild(h('div', { class: 'bdg lock' }, [SHBadge.chip(b.id, 40), h('span', { class: 'tx', style: 'flex:1' }, [h('b', { text: d.name }), h('small', { text: d.desc }), h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(b.target), 'aria-valuenow': String(b.cur), 'aria-label': d.name + ' progress' }, h('i', { style: 'width:' + Math.round(b.cur / b.target * 100) + '%' })), h('small', { text: num(b.cur) + ' / ' + num(b.target) })])]));
      });
      body.appendChild(grid);
    });
    return sec;
  }
  var base = Hub.views.profile;
  if (base) Hub.views.profile = function (a) {
    var v = base(a), who = a[0] ? a[0] : Hub.me.name, mine = !a[0] || String(a[0]).toLowerCase() === String(Hub.me.name).toLowerCase();
    try { if (v && v.appendChild && (Hub.me.kind === 'user' || !mine)) v.appendChild(section(who, mine)); } catch (e) {}
    return v;
  };

  // A notification for each badge earned in the last two weeks, until you've seen it.
  var baseNotifs = Hub.notifs;
  if (baseNotifs) Hub.notifs = function () {
    var out = baseNotifs.apply(this, arguments);
    try {
      if (mineData && Hub.me.kind === 'user') mineData.badges.forEach(function (b) {
        if (!b.got || Date.now() - b.got > 14 * 86400000) return; var d = SHBadge.get(b.id); if (!d) return;
        var id = 'badge:' + b.id, ns = Hub.notifState ? Hub.notifState(id) : { seen: false, dismissed: false }; if (ns.dismissed) return;
        out.push({ id: id, type: 'badge', icon: 'badge-check', title: 'New badge: ' + d.name, body: d.desc + '. You can show it next to your name in chat.', ts: b.got, unread: !ns.seen, href: '#/profile', hrefLabel: 'See badges' });
      });
      out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    } catch (e) {}
    return out;
  };
  setTimeout(function () { if (Hub.me && Hub.me.kind === 'user') Hub.api('/api/badges').then(function (r) { if (r && r.ok) { mineData = r; Hub.emit && Hub.emit('notifs'); } }); }, 5000);
})();
