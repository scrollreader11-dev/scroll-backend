/* Scrolls Casino 2.0: the phone. Map, Wardrobe, Loans and (for the owner) Events slide up from the
   corner like a phone instead of covering the floor. Wardrobe and Loans are real: outfits come from your
   casino inventory, and Sal's loans move real Scrolls on the server (/api/casino/loan). */
(function () {
  var C2 = window.C2, U = C2.ui, W = function () { return C2.world; };
  var P = C2.phone = { loan: null, isOpen: false };
  var ph, scr, head, app = 'home', store = null, prof = null, slot = 'skin';
  function el(t, c, h, p) { return U.el(t, c, h, p); }
  function api(path, body) { return fetch('/api/casino/' + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); }).catch(function () { return { error: 'network' }; }); }
  var APPS = {
    map: { name: 'Map', icon: '🗺️', col: '#4fd8ff' }, wardrobe: { name: 'Wardrobe', icon: '👕', col: '#ff4fd8' },
    loans: { name: 'Sal\'s Loans', icon: '🦈', col: '#2bd576' }, events: { name: 'Events', icon: '⭐', col: '#ffd166', owner: true },
    classic: { name: 'Classic', icon: '🎰', col: '#c9a2ff' }
  };

  function build() {
    ph = el('div', 'phone', '<div class="ph-frame"><div class="ph-notch"></div><div class="ph-status"><b class="ph-time"></b><span>5G</span><i class="ph-bat"></i></div>' +
      '<div class="ph-head"><button class="ph-back" aria-label="Home">‹</button><h3></h3><button class="ph-x" aria-label="Close phone">×</button></div><div class="ph-scr"></div><button class="ph-homebar" aria-label="Home"><i></i></button></div>', document.querySelector('.c2ui'));
    scr = ph.querySelector('.ph-scr'); head = ph.querySelector('.ph-head h3');
    ph.querySelector('.ph-back').onclick = function () { show('home'); };
    ph.querySelector('.ph-homebar').onclick = function () { show('home'); };
    ph.querySelector('.ph-x').onclick = P.close;
    scr.addEventListener('keydown', function (e) { e.stopPropagation(); });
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
    ph.querySelector('.ph-back').style.visibility = a === 'home' ? 'hidden' : 'visible';
    head.textContent = a === 'home' ? '' : APPS[a].name; ph.style.setProperty('--acc', a === 'home' ? '#ffd166' : APPS[a].col);
    ({ home: home, map: mapApp, wardrobe: wardrobe, loans: loans, events: events })[a]();
  }

  // ---------------------------------------------------------------- home screen
  function home() {
    var d = new Date(), h = el('div', 'ph-homescr', '<div class="ph-clock">' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</div><div class="ph-date">' + d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) + '</div><div class="ph-apps"></div>', scr);
    var grid = h.querySelector('.ph-apps');
    Object.keys(APPS).forEach(function (k) {
      var A = APPS[k]; if (A.owner && !W().me.owner) return;
      var b = el('button', 'ph-app', '<span style="--c:' + A.col + '">' + A.icon + (k === 'loans' && P.loan ? '<em>!</em>' : '') + '</span><small>' + A.name.replace("Sal's ", '') + '</small>', grid); b.onclick = function () { show(k); };
    });
    if (P.loan) el('button', 'ph-note' + (P.loan.late ? ' late' : ''), '🦈 You owe Sal <b>' + U.fmt(P.loan.owed) + '</b> · ' + (P.loan.late ? 'LATE' : 'due in ' + left(P.loan.due)), h).onclick = function () { show('loans'); };
  }
  function left(due) { var s = Math.max(0, Math.round((due - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  // ---------------------------------------------------------------- map
  var mapCv;
  function mapApp() {
    var M = C2.map, wrap = el('div', 'ph-map', '<canvas width="640" height="551"></canvas><div class="ph-here"></div><div class="ph-legend"></div>', scr);
    mapCv = wrap.querySelector('canvas');
    var lg = wrap.querySelector('.ph-legend'), seen = {};
    Object.keys(M.ZONES).forEach(function (k) { var z = M.ZONES[k]; if (seen[z.name] || k === 'R' || k === '#') return; seen[z.name] = 1; el('span', null, '<i style="background:' + (U.ZCOL[k] || '#333') + '"></i>' + U.esc(z.name), lg); });
    drawMap();
  }
  function drawMap() {
    if (app !== 'map' || !mapCv) return; var M = C2.map, w = W(), b = mapCv.getContext('2d'), base = U.mapBase(); if (!base) return;
    var sx = 640 / M.W, sy = 551 / M.H; b.imageSmoothingEnabled = false; b.clearRect(0, 0, 640, 551); b.drawImage(base, 0, 0, 640, 551);
    var acc = {}; for (var y = 0; y < M.ROWS; y++) for (var x = 0; x < M.COLS; x++) { var ch = M.G[y][x]; if (ch === '#' || ch === 'R') continue; var a = acc[ch] || (acc[ch] = [0, 0, 0]); a[0] += x; a[1] += y; a[2]++; }
    var seen = {}; b.font = '700 15px Fredoka, system-ui'; b.textAlign = 'center'; b.textBaseline = 'middle';
    Object.keys(acc).forEach(function (k) { var a = acc[k], z = M.ZONES[k]; if (!z || seen[z.name]) return; seen[z.name] = 1; var lx = (a[0] / a[2] + .5) * M.T * sx, ly = (a[1] / a[2] + .5) * M.T * sy; b.lineWidth = 4; b.strokeStyle = 'rgba(0,0,0,.8)'; b.strokeText(z.name, lx, ly); b.fillStyle = '#fff'; b.fillText(z.name, lx, ly); });
    for (var id in w.others) { var o = w.others[id]; b.fillStyle = '#9ee7ff'; b.beginPath(); b.arc(o.x * sx, o.y * sy, 5, 0, 7); b.fill(); }
    b.fillStyle = '#fff'; b.beginPath(); b.arc(w.me.x * sx, w.me.y * sy, 8 + Math.sin(w.t * 6) * 2, 0, 7); b.fill(); b.strokeStyle = '#ff4fd8'; b.lineWidth = 4; b.stroke();
    var z = M.ZONES[w.zone], here = scr.querySelector('.ph-here'); if (here) here.innerHTML = 'You are in <b>' + U.esc(z ? z.name : 'the casino') + '</b> · ' + (1 + Object.keys(w.others).length) + ' on the floor';
  }

  // ---------------------------------------------------------------- wardrobe: your real outfits
  var SLOTS = [['skin', 'Skin'], ['body', 'Colour'], ['hat', 'Hat'], ['acc', 'Extra'], ['trail', 'Trail'], ['pet', 'Pet']];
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
  setInterval(function () {
    if (ph) { var t = ph.querySelector('.ph-time'); if (t) t.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
    if (P.loan) { var late = Date.now() > P.loan.due; if (late !== !!P.loan.late) { P.loan.late = late; setLoan(P.loan); } var i = scr && scr.querySelector('.ph-due i'); if (i) i.textContent = left(P.loan.due); }
  }, 1000);
  P.start = function () { api('loan', { action: 'state' }).then(function (d) { if (d && !d.error) setLoan(d.loan); }); };
})();
