/* Scrolls Casino 2.0: the phone. Slides up from the corner: a neon lock-screen wallpaper, live widgets
   (your Scrolls, your loan, who is here), a dock, notifications that drop in from the top, and real apps:
   Map (tap anywhere to walk there), Games (find any machine and walk to it), Players, Wardrobe, Sal's Loans,
   and Events for the owner. Wardrobe and Loans move real Scrolls on the server. */
(function () {
  var C2 = window.C2, U = C2.ui, W = function () { return C2.world; };
  var P = C2.phone = { loan: null, isOpen: false };
  var ph, scr, head, app = 'home', store = null, prof = null, slot = 'skin', notifBox;
  function el(t, c, h, p) { return U.el(t, c, h, p); }
  function api(path, body) { return fetch('/api/casino/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); }).catch(function () { return { error: 'network' }; }); }
  var APPS = {
    map: { name: 'Map', col: '#3a8a5c', svg: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>' },
    games: { name: 'Games', col: '#8e2b2b', svg: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3"/><circle cx="15" cy="15" r="1.3"/><circle cx="15" cy="9" r="1.3"/><circle cx="9" cy="15" r="1.3"/>' },
    players: { name: 'Players', col: '#3b6fb6', svg: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/>' },
    wardrobe: { name: 'Wardrobe', col: '#6b4fa0', svg: '<path d="M12 6a2 2 0 1 1 2 2c-1 0-2 .7-2 1.6V10l8.4 6.2c.8.6.4 1.8-.6 1.8H4.2c-1 0-1.4-1.2-.6-1.8L12 10"/>' },
    loans: { name: "Sal's Loans", col: '#2e6f4a', svg: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>' },
    events: { name: 'Events', col: '#a8782a', owner: true, svg: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>' },
    classic: { name: 'Classic', col: '#4d5158', svg: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>' }
  };
  var DOCK = ['map', 'games', 'wardrobe', 'loans'];
  var SLOTS = [['skin', 'Skin'], ['body', 'Colour'], ['hat', 'Hat'], ['acc', 'Extra'], ['trail', 'Trail'], ['pet', 'Pet']];

  function build() {
    ph = el('div', 'phone', '<div class="ph-frame"><div class="ph-side a"></div><div class="ph-side b"></div><div class="ph-glass"><div class="ph-notch"><i></i></div><div class="ph-status"><b class="ph-time"></b><span class="ph-sig"><i></i><i></i><i></i><i></i></span><span>5G</span><i class="ph-bat"></i></div>' +
      '<div class="ph-head"><button class="ph-back" aria-label="Home">‹</button><h3></h3><button class="ph-x" aria-label="Close phone">×</button></div><div class="ph-scr"></div><button class="ph-homebar" aria-label="Home"><i></i></button></div></div>', document.querySelector('.c2ui'));
    scr = ph.querySelector('.ph-scr'); head = ph.querySelector('.ph-head h3');
    ph.querySelector('.ph-back').onclick = function () { show('home'); };
    ph.querySelector('.ph-homebar').onclick = function () { if (app === 'home') P.close(); else show('home'); };
    ph.querySelector('.ph-x').onclick = P.close;
    scr.addEventListener('keydown', function (e) { e.stopPropagation(); });
    tickClock();
  }
  P.open = function (which) {
    if (!ph) build();
    if (!P.isOpen) { P.isOpen = true; ph.classList.remove('out'); ph.classList.add('on'); W().keys = {}; }
    show(which || 'home');
  };
  P.close = function () { if (!ph || !P.isOpen) return; P.isOpen = false; ph.classList.remove('on'); ph.classList.add('out'); app = ''; };
  P.toggle = function (which) { if (P.isOpen && (!which || which === app)) P.close(); else P.open(which); };

  function show(a) {
    if (a === 'classic') { location.href = '/casino/?classic=1'; return; }
    if (a === 'events' && !W().me.owner) a = 'home';
    app = a; scr.innerHTML = ''; scr.scrollTop = 0; ph.dataset.app = a;
    ph.querySelector('.ph-head').hidden = a === 'home';
    head.textContent = a === 'home' ? '' : APPS[a].name; ph.style.setProperty('--acc', a === 'home' ? '#ff4fd8' : APPS[a].col);
    scr.classList.remove('appin'); void scr.offsetWidth; scr.classList.add('appin');
    ({ home: home, map: mapApp, games: gamesApp, players: playersApp, wardrobe: wardrobe, loans: loans, events: events })[a]();
  }

  // ---------------------------------------------------------------- notifications: drop in from the top of the screen
  P.notify = function (icon, title, text, col) {
    if (!notifBox) notifBox = el('div', 'ph-notifs', null, document.querySelector('.c2ui'));
    var n = el('div', 'ph-notif', '<span class="ni" style="--c:' + (col || '#ff4fd8') + '">' + icon + '</span><div><b>' + U.esc(title) + '</b><small>' + U.esc(text) + '</small></div><time>now</time>', notifBox);
    n.onclick = function () { n.remove(); };
    while (notifBox.children.length > 3) notifBox.firstChild.remove();
    setTimeout(function () { n.classList.add('out'); setTimeout(function () { n.remove(); }, 400); }, 4500);
  };

  // ---------------------------------------------------------------- home: big clock, widgets, apps, dock
  function home() {
    var d = new Date(), w = W(), bal = +(document.getElementById('c2bal') || {}).dataset.v || 0, here = 1 + Object.keys(w.others || {}).length;
    var h = el('div', 'ph-homescr', '<div class="ph-clock">' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '') + '</div><div class="ph-date">' + d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) + '</div>' +
      '<div class="ph-widgets"><button class="ph-wg wbal"><small>Scrolls</small><b>' + U.fmt(bal) + '</b><span>' + U.esc((C2.map.ZONES[w.zone] || {}).name || 'The casino') + '</span></button>' +
      '<button class="ph-wg wppl"><small>On the floor</small><b>' + here + '</b><span>' + (here > 1 ? 'Tap to find them' : 'Just you so far') + '</span></button></div><div class="ph-apps"></div><div class="ph-dock"></div>', scr);
    h.querySelector('.wbal').onclick = function () { show('games'); }; h.querySelector('.wppl').onclick = function () { show('players'); };
    if (P.loan) { var lw = el('button', 'ph-wg wide wloan' + (P.loan.late ? ' late' : ''), '<small>🦈 You owe Sal</small><b>' + U.fmt(P.loan.owed) + '</b><span>' + (P.loan.late ? 'LATE · collectors are out' : 'due in <i class="ph-cd">' + left(P.loan.due) + '</i>') + '</span>', null); h.querySelector('.ph-widgets').appendChild(lw); lw.onclick = function () { show('loans'); }; }
    function icon(k, parent) { var A = APPS[k]; if (A.owner && !W().me.owner) return; var b = el('button', 'ph-app', '<span style="--c:' + A.col + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + A.svg + '</svg>' + (k === 'loans' && P.loan ? '<em>1</em>' : '') + '</span><small>' + A.name.replace("Sal's ", '') + '</small>', parent); b.onclick = function () { show(k); }; }
    Object.keys(APPS).forEach(function (k) { if (DOCK.indexOf(k) < 0) icon(k, h.querySelector('.ph-apps')); });
    DOCK.forEach(function (k) { icon(k, h.querySelector('.ph-dock')); });
  }
  function left(due) { var s = Math.max(0, Math.round((due - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  // ---------------------------------------------------------------- map: the neon map; tap anywhere (or a room) to walk there
  var mapCv, mapView = null;
  function mapApp() {
    var wrap = el('div', 'ph-map', '<div class="ph-mapbox"><canvas></canvas><div class="ph-zoom"><button data-z="1.3">+</button><button data-z=".77">−</button><button data-z="0">◎</button></div></div><div class="ph-here"></div><h4>Rooms</h4><div class="ph-rooms"></div>', scr);
    mapCv = wrap.querySelector('canvas'); var box = wrap.querySelector('.ph-mapbox'), r = box.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    mapCv.width = Math.round(r.width * dpr); mapCv.height = Math.round(r.height * dpr);
    if (!mapView) mapView = { z: 1, follow: false, x: C2.map.COLS * U.MK / 2, y: C2.map.ROWS * U.MK / 2 };
    wrap.querySelector('.ph-zoom').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var z = +b.dataset.z; if (!z) { mapView.z = 1; mapView.follow = false; mapView.x = C2.map.COLS * U.MK / 2; mapView.y = C2.map.ROWS * U.MK / 2; } else { mapView.z = Math.max(1, Math.min(4, mapView.z * z)); if (z > 1 && mapView.z > 1.2) mapView.follow = true; } };
    // drag to look around, tap to walk
    var drag = null;
    mapCv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, moved: false }; mapCv.setPointerCapture(e.pointerId); });
    mapCv.addEventListener('pointermove', function (e) { if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true; if (drag.moved) { var s = scale(); mapView.follow = false; mapView.x -= dx * dpr / s; mapView.y -= dy * dpr / s; drag.x = e.clientX; drag.y = e.clientY; } });
    mapCv.addEventListener('pointerup', function (e) { if (drag && !drag.moved) { var q = toWorld(e); var z = C2.map.zoneAt(q[0], q[1]), zi = C2.map.ZONES[z]; U.walkTo(q[0], q[1], zi ? zi.name : 'there'); } drag = null; });
    var list = wrap.querySelector('.ph-rooms');
    (U.ROOMS || []).filter(function (rm) { return !rm.staff && rm.k !== 'A'; }).sort(function (a, b) { return a.name < b.name ? -1 : 1; }).forEach(function (rm) {
      var b = el('button', 'ph-room', '<span style="--c:' + (U.ZNEON[rm.k] || '#fff') + '">' + (U.ZICON[rm.k] || '📍') + '</span><b>' + U.esc(rm.name) + '</b>' + (rm.vip ? '<em>VIP</em>' : '') + '<i>Go ›</i>', list);
      b.onclick = function () { U.walkTo(rm.x, rm.y, rm.name); };
    });
    drawMap();
  }
  function scale() { var M = C2.map; return Math.min(mapCv.width / (M.COLS * U.MK), mapCv.height / (M.ROWS * U.MK)) * .98 * mapView.z; }
  function center() { var w = W(); if (mapView.follow) { mapView.x = w.me.x / C2.map.T * U.MK; mapView.y = w.me.y / C2.map.T * U.MK; } return [mapView.x, mapView.y]; }
  function toWorld(e) { var r = mapCv.getBoundingClientRect(), dpr = mapCv.width / r.width, s = scale(), c = center(); var bx = (e.clientX - r.left) * dpr, by = (e.clientY - r.top) * dpr; return [((bx - mapCv.width / 2) / s + c[0]) / U.MK * C2.map.T, ((by - mapCv.height / 2) / s + c[1]) / U.MK * C2.map.T]; }
  function drawMap() {
    if (app !== 'map' || !mapCv) return; var M = C2.map, w = W(), b = mapCv.getContext('2d'), base = U.mapBase(); if (!base) return;
    var s = scale(), c = center(), K = U.MK / M.T, cw = mapCv.width, chh = mapCv.height, t = w.t, px = (mapCv.width / mapCv.getBoundingClientRect().width || 2) / s;
    b.setTransform(1, 0, 0, 1, 0, 0); b.fillStyle = '#05030a'; b.fillRect(0, 0, cw, chh);
    b.setTransform(s, 0, 0, s, cw / 2 - c[0] * s, chh / 2 - c[1] * s); b.imageSmoothingEnabled = true; b.drawImage(base, 0, 0);
    // route
    if (w.me.route && w.me.route.length) { b.strokeStyle = '#ff4fd8'; b.lineWidth = 2.5 * px; b.setLineDash([8 * px, 6 * px]); b.lineDashOffset = -t * 30 * px; b.beginPath(); b.moveTo(w.me.x * K, w.me.y * K); w.me.route.forEach(function (q) { b.lineTo(q[0] * K, q[1] * K); }); b.stroke(); b.setLineDash([]); var e = w.me.route[w.me.route.length - 1]; b.fillStyle = '#ff4fd8'; b.beginPath(); b.arc(e[0] * K, e[1] * K, 5 * px, 0, 7); b.fill(); }
    // everyone else, with names when zoomed in
    var fs = 11 * px;
    for (var id in w.others) { var o = w.others[id]; b.fillStyle = '#9ee7ff'; b.beginPath(); b.arc(o.x * K, o.y * K, 3.5 * px, 0, 7); b.fill(); if (mapView.z > 1.6) { b.font = '600 ' + fs + 'px Fredoka,system-ui'; b.textAlign = 'center'; b.fillStyle = '#bff6ff'; b.fillText(o.nick || '', o.x * K, o.y * K - 8 * px); } }
    w.npcs.forEach(function (n) { if (n.role === 'goon' && n.path && n.path.length) { b.fillStyle = '#ff3b4a'; b.beginPath(); b.arc(n.x * K, n.y * K, 4 * px, 0, 7); b.fill(); } });
    // room names with their icons
    b.font = '700 ' + (mapView.z > 1.6 ? 13 : 10.5) * px + 'px Fredoka,system-ui'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.lineJoin = 'round';
    (U.ROOMS || []).forEach(function (rm) { if (rm.tiles < (mapView.z > 1.6 ? 12 : 40)) return; var lx = rm.x * K, ly = rm.y * K, txt = (U.ZICON[rm.k] || '') + ' ' + rm.name; b.lineWidth = 3.5 * px; b.strokeStyle = 'rgba(5,3,10,.85)'; b.strokeText(txt, lx, ly); b.fillStyle = U.ZNEON[rm.k] || '#fff'; b.fillText(txt, lx, ly); });
    // you
    var pr = 5 * px; b.fillStyle = 'rgba(255,79,216,.25)'; b.beginPath(); b.arc(w.me.x * K, w.me.y * K, pr * (2 + Math.sin(t * 5) * .4), 0, 7); b.fill();
    b.fillStyle = '#fff'; b.beginPath(); b.arc(w.me.x * K, w.me.y * K, pr, 0, 7); b.fill(); b.strokeStyle = '#ff4fd8'; b.lineWidth = pr * .45; b.stroke();
    var z = M.ZONES[w.zone], here = scr.querySelector('.ph-here'); if (here) { var hv = (U.ZICON[w.zone] || '📍') + ' You are in <b>' + U.esc(z ? z.name : 'the casino') + '</b>' + (w.me.route && w.me.route.length && w.walkLabel ? ' · walking to <b>' + U.esc(w.walkLabel) + '</b>' : ' · tap the map to walk'); if (here._v !== hv) { here._v = hv; here.innerHTML = hv; } }
  }

  // ---------------------------------------------------------------- games: every machine, by room; tap one to walk to it
  var gq = '';
  function gamesApp() {
    var box = el('div', 'ph-games', '<input class="ph-search" placeholder="Find a game…" aria-label="Find a game"><div class="ph-glist"></div>', scr), inp = box.querySelector('input');
    inp.value = gq; inp.oninput = function () { gq = inp.value; list(); }; list();
    function list() {
      var out = box.querySelector('.ph-glist'), q = gq.trim().toLowerCase(), byRoom = {}, me = W().me; out.innerHTML = '';
      C2.map.PROPS.forEach(function (p) { if (!p.g || !C2.GAMES[p.g]) return; var g = C2.GAMES[p.g]; if (q && (g.name + ' ' + g.where).toLowerCase().indexOf(q) < 0) return; var key = p.g; var d = Math.hypot(p.x - me.x, p.y - me.y); if (!byRoom[key] || d < byRoom[key].d) byRoom[key] = { p: p, g: g, d: d, n: (byRoom[key] ? byRoom[key].n : 0) + 1 }; else byRoom[key].n++; });
      var groups = {}; Object.keys(byRoom).forEach(function (k) { var it = byRoom[k]; (groups[it.g.where] = groups[it.g.where] || []).push(it); });
      Object.keys(groups).sort().forEach(function (room) {
        el('h4', null, U.esc(room), out);
        groups[room].sort(function (a, b) { return a.d - b.d; }).forEach(function (it) {
          var b = el('button', 'ph-gitem', '<span style="--c:' + it.g.color + '">' + it.g.icon + '</span><div><b>' + U.esc(it.g.name) + (it.g.vip ? ' <em>VIP</em>' : '') + '</b><small>' + Math.round(it.d / C2.map.T) + ' steps away' + (it.n > 1 ? ' · ' + it.n + ' machines' : '') + '</small></div><i>Go ›</i>', out);
          b.onclick = function () { U.walkTo(it.p.x, it.p.y + C2.map.T, it.g.name); W().me.routeTo = it.p; P.close(); };
        });
      });
      if (!out.children.length) el('p', 'ph-dim', 'No game called that.', out);
    }
  }

  // ---------------------------------------------------------------- players: who is on the floor, and walk over to them
  function playersApp() {
    var box = el('div', 'ph-players', null, scr), w = W(), list = Object.keys(w.others).map(function (id) { return w.others[id]; });
    el('div', 'ph-pme', '<b>' + U.esc(w.me.nick || 'You') + '</b><small>That is you · ' + U.esc((C2.map.ZONES[w.zone] || {}).name || '') + '</small>', box);
    if (!list.length) { el('p', 'ph-dim', C2.net && C2.net.online ? 'Nobody else is on the floor right now.' : 'You are offline. Log in to see everyone else.', box); return; }
    list.sort(function (a, b) { return Math.hypot(a.x - w.me.x, a.y - w.me.y) - Math.hypot(b.x - w.me.x, b.y - w.me.y); }).forEach(function (o) {
      var z = C2.map.ZONES[C2.map.zoneAt(o.x, o.y)], g = o.busy && C2.GAMES[o.busy];
      var b = el('button', 'ph-pl', '<canvas width="64" height="64"></canvas><div><b>' + U.esc(o.nick) + (o.own ? ' <em>OWNER</em>' : o.staff ? ' <em>STAFF</em>' : o.vip ? ' <em>VIP</em>' : '') + '</b><small>' + (g ? 'Playing ' + U.esc(g.name) : U.esc(z ? z.name : '')) + ' · ' + Math.round(Math.hypot(o.x - w.me.x, o.y - w.me.y) / C2.map.T) + ' steps</small></div><i>Go ›</i>', box);
      var A = window.SC && SC.art; if (A) A.drawGim(b.querySelector('canvas').getContext('2d'), 32, 58, o.look || {}, { t: 0, dir: 0, scale: .95, noSeason: true });
      b.onclick = function () { U.walkTo(o.x, o.y, o.nick); P.close(); };
    });
  }

  function wardrobe() {
    var box = el('div', 'ph-ward', '<div class="ph-preview"><canvas width="220" height="200"></canvas></div><div class="ph-tabs"></div><div class="ph-items"><p class="ph-dim">Loading your closet…</p></div>', scr);
    SLOTS.forEach(function (s) { var b = el('button', 'ph-tab' + (s[0] === slot ? ' on' : ''), s[1], box.querySelector('.ph-tabs')); b.onclick = function () { slot = s[0]; [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); items(); }; });
    api('me').then(function (d) { if (app !== 'wardrobe') return; if (d.error || !d.profile) { box.querySelector('.ph-items').innerHTML = '<p class="ph-dim">Log in to ScrollHub to change your outfit.</p>'; return; } store = d.store || []; prof = d.profile; items(); preview(); });
  }
  function owns(it) { return (it.price === 0 && !it.staff && !it.quest && !it.gold && !it.caseOnly) || (prof.inventory || []).indexOf(it.id) >= 0; }
  function lookWith(it) { var l = Object.assign({}, prof.lookValues || W().me.look || {}); if (it) l[it.type] = it.value; return l; }
  function gim(cv, look, sc) { var A = window.SC && SC.art, c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); if (!A) return; A.drawGim(c, cv.width / 2, cv.height * .86, look, { t: (W().t || 0), dir: 0, scale: sc, noSeason: true }); }
  function preview() { var cv = scr.querySelector('.ph-preview canvas'); if (cv && prof) gim(cv, lookWith(null), 3.2); }
  function items() {
    var list = scr.querySelector('.ph-items'); if (!list || !store) return; list.innerHTML = '';
    var cur = (prof.look || {})[slot];
    if (slot !== 'skin' && slot !== 'body') { var none = el('button', 'ph-item' + (!cur ? ' on' : ''), '<span class="ph-none">∅</span><small>None</small>', list); none.onclick = function () { equip('none-' + slot); }; }
    store.filter(function (it) { return it.type === slot; }).sort(function (a, b) { return (owns(b) - owns(a)) || a.price - b.price; }).forEach(function (it) {
      var have = owns(it), b = el('button', 'ph-item' + (it.id === cur ? ' on' : '') + (have ? '' : ' locked') + ' r-' + (it.rarity || 'common'), '<canvas width="96" height="96"></canvas><small>' + U.esc(it.label) + '</small>' + (have ? '' : '<em>' + U.fmt(it.price) + '</em>'), list);
      gim(b.querySelector('canvas'), lookWith(it), 1.35);
      b.onclick = function () { if (have) return equip(it.id); buy(it); };
    });
  }
  function equip(id) {
    api('equip', { itemId: id }).then(function (d) {
      if (d.error) return U.toast(d.message || 'You do not own that yet.', 'bad');
      prof = d.profile; W().me.look = prof.lookValues; if (C2.net) C2.net.lookChanged(); items(); preview(); U.toast('Looking good.', 'good');
    });
  }
  function buy(it) {
    if (it.caseOnly || it.gold) return U.toast('That one only comes from cases.', 'bad');
    if (!confirmBuy(it)) return;
    api('buy', { itemId: it.id }).then(function (d) { if (d.error) return U.toast(d.message || (d.error === 'broke' ? 'Not enough Scrolls.' : 'Could not buy that.'), 'bad'); prof = d.profile || prof; if (prof && prof.coins != null) U.setBalance(prof.coins); equip(it.id); });
  }
  // buying needs a second tap: the first tap turns the price into "Buy?"
  var armed = null;
  function confirmBuy(it) { if (armed === it.id) { armed = null; return true; } armed = it.id; var b = [].find.call(scr.querySelectorAll('.ph-item'), function (x) { return x.querySelector('small') && x.querySelector('small').textContent === it.label; }); if (b) { b.classList.add('ask'); b.querySelector('em').textContent = 'Buy ' + U.fmt(it.price) + '?'; } return false; }

  // ---------------------------------------------------------------- Sal's loans
  function loans() {
    var box = el('div', 'ph-loans', '<div class="ph-sal"><span>🦈</span><div><b>Sal</b><small>"I lend. I collect. Don\'t make me send the boys."</small></div></div><div class="ph-loanbody"><p class="ph-dim">Checking your tab…</p></div>', scr);
    api('loan', { action: 'state' }).then(render);
  }
  function render(d) {
    if (d && !d.error) setLoan(d.loan); if (d && d.profile && d.profile.coins != null) U.setBalance(d.profile.coins);
    var body = scr.querySelector('.ph-loanbody'); if (app !== 'loans' || !body) return;
    if (!d || d.error === 'network') { body.innerHTML = '<p class="ph-dim">Sal is not answering. Try again.</p>'; return; }
    if (d.error && !d.offers) { body.innerHTML = '<p class="ph-dim">Log in to ScrollHub to borrow from Sal.</p>'; return; }
    body.innerHTML = '';
    if (d.loan) {
      var L = d.loan, card = el('div', 'ph-owe' + (L.late ? ' late' : ''), '<small>' + (L.late ? 'LATE · the collectors are looking for you' : 'You owe Sal') + '</small><b>' + U.fmt(L.owed) + '</b><span class="ph-due">' + (L.late ? 'Late fees add 10% every 10 minutes' : 'Due in <i>' + left(L.due) + '</i>') + '</span>', body);
      var row = el('div', 'ph-row', null, card);
      el('button', 'btn green', 'Pay it all', row).onclick = function () { api('loan', { action: 'repay' }).then(function (r) { if (r.error) U.toast(r.message || 'Not enough Scrolls.', 'bad'); else U.toast('Paid Sal ' + U.fmt(r.paid) + '.', 'good'); render(r); }); };
      el('button', 'btn ghost', 'Pay half', row).onclick = function () { api('loan', { action: 'repay', amount: Math.ceil(L.owed / 2) }).then(function (r) { if (r.error) U.toast(r.message || 'Not enough Scrolls.', 'bad'); else U.toast('Paid Sal ' + U.fmt(r.paid) + '.', 'good'); render(r); }); };
    } else el('p', 'ph-dim', 'No loan right now. ' + (d.left > 0 ? 'Sal will lend ' + d.left + ' more time' + (d.left === 1 ? '' : 's') + ' today.' : 'Sal is done lending for today.'), body);
    (d.offers || []).forEach(function (o) {
      var c = el('div', 'ph-offer', '<div><b>Borrow ' + U.fmt(o.amount) + '</b><small>Pay back ' + U.fmt(Math.ceil(o.amount * (1 + o.rate))) + ' within ' + o.mins + ' minutes</small></div>', body);
      var b = el('button', 'btn', 'Take it', c); b.disabled = !!d.loan || !(d.left > 0);
      b.onclick = function () { b.disabled = true; api('loan', { action: 'take', offer: o.id }).then(function (r) { if (r.error) U.toast(r.message || 'Sal said no.', 'bad'); else { U.toast('Sal handed you ' + U.fmt(r.took) + ' Scrolls. Tick tock.', 'good'); U.win(r.took, 1); } render(r); }); };
    });
    el('p', 'ph-fine', 'Late loans get 10% more every 10 minutes. When a collector catches you, they take whatever you are carrying until it is paid.', body);
  }
  function setLoan(l) { P.loan = l || null; U.setLoan(l); W().me.overdue = !!(l && Date.now() > l.due); }
  // a collector caught you: the server decides what is taken
  U.acts.collected = function () { api('loan', { action: 'collect' }).then(function (d) { if (d.error) return; setLoan(d.loan); if (d.profile) U.setBalance(d.profile.coins); if (d.took > 0) { U.toast('Sal\'s collector took ' + U.fmt(d.took) + ' Scrolls.', 'bad'); W().shake = 14; } }); };
  U.acts.loans = function () { P.open('loans'); };
  U.acts.wardrobe = function () { P.open('wardrobe'); };
  U.acts.shop = function () { P.open('wardrobe'); };

  // ---------------------------------------------------------------- owner events
  function events() {
    var grid = el('div', 'ph-events', null, scr);
    Object.keys(C2.events.KINDS).forEach(function (k) {
      var K = C2.events.KINDS[k], c = el('button', 'ph-ev', '<span>' + K.icon + '</span><div><b>' + U.esc(K.name) + '</b><small>' + U.esc(K.desc) + ' · ' + K.dur + 's</small></div>', grid);
      c.style.setProperty('--c', K.color); c.onclick = function () { P.close(); setTimeout(function () { C2.events.start(k); }, 250); };
    });
    el('button', 'btn ghost', 'Stop all events', scr).onclick = function () { C2.events.stopAll(); P.close(); };
  }
  U.acts.events = function () { if (!W().me.owner) return U.toast('Only the owner can start events.'); P.open('events'); };

  // ---------------------------------------------------------------- every frame / every second
  P.tick = function () { if (P.isOpen && app === 'map') drawMap(); if (P.isOpen && app === 'wardrobe' && prof) preview(); };
  function tickClock() { if (!ph) return; var t = ph.querySelector('.ph-time'); if (t) t.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  var warned = 0;
  setInterval(function () {
    tickClock();
    if (P.loan) {
      var late = Date.now() > P.loan.due, ms = P.loan.due - Date.now();
      if (late !== !!P.loan.late) { P.loan.late = late; setLoan(P.loan); if (late) P.notify('🦈', 'Sal', 'Your loan is late. The collectors are coming.', '#ff3b4a'); }
      if (!late && ms < 120000 && warned !== P.loan.due) { warned = P.loan.due; P.notify('🦈', 'Sal', 'Two minutes left to pay me back.', '#2bd576'); }
      [].forEach.call(document.querySelectorAll('.ph-due i, .ph-cd'), function (i) { i.textContent = left(P.loan.due); });
    }
  }, 1000);
  P.start = function () { api('loan', { action: 'state' }).then(function (d) { if (d && !d.error) setLoan(d.loan); }); };
})();
