/* Scrolls Casino v2: on-screen interface. HUD, toasts, prompts, mini-map, big map, NPC chats,
   and the panel host that games, loans, the wardrobe and owner events open into. */
(function () {
  var C2 = window.C2, M = C2.map, T = M.T;
  var U = C2.ui = {}, W = function () { return C2.world; };
  var root, hud, toastBox, prompt, mini, mc, bigmap, stack = [];
  function el(tag, cls, html, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
  U.el = el;
  U.fmt = function (n) { n = Math.floor(n || 0); var a = Math.abs(n); if (a >= 1e12) return (n / 1e12).toFixed(2).replace(/\.?0+$/, '') + 'T'; if (a >= 1e9) return (n / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B'; if (a >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M'; if (a >= 1e4) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'; return n.toLocaleString(); };
  U.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; }); };

  U.init = function () {
    root = el('div', 'c2ui', null, document.body);
    hud = el('div', 'hud', '<div class="wallet lg"><svg class="scrollico" viewBox="0 0 40 32" aria-hidden="true"><path d="M8 6h24a4 4 0 0 1 0 8h-2v10a4 4 0 0 1-4 4H8a4 4 0 0 1 0-8h2V10" fill="#f6e3b4" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 6a4 4 0 0 0 0 8h2" fill="#e8c983" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/><path d="M26 28a4 4 0 0 0 0-8H8" fill="none" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/><path d="M14 12h12M14 16h10" stroke="#c49a4a" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="10" r="2.4" fill="#e63946" stroke="#1b1636" stroke-width="1.6"/></svg><b id="c2bal">0</b><small>Scrolls</small></div><div class="zone lg" id="c2zone"></div><div class="loanpill" id="c2loan" hidden></div>', root);
    var bar = el('div', 'bar', null, root);
    [['phone', 'Phone', 'P'], ['map', 'Map', 'M'], ['wardrobe', 'Wardrobe', ''], ['loans', 'Loans', ''], ['events', 'Events', ''], ['music', 'Music', ''], ['classic', 'Classic', '']].forEach(function (b) {
      var x = el('button', 'barbtn lg', '<i class="ic ic-' + b[0] + '"></i><span>' + b[1] + '</span>', bar); x.dataset.k = b[0]; if (b[0] === 'music' && window.SHMusic && SHMusic.isOff()) x.classList.add('off');
      if (b[0] === 'events') { x.id = 'c2evbtn'; x.hidden = !(W().me && W().me.owner); }
      x.onclick = function () { if (b[0] === 'music') { if (window.SHMusic) { var off = SHMusic.toggle(); x.classList.toggle('off', off); U.toast(off ? 'Music off' : 'Music on'); } return; } if (b[0] === 'classic') { location.href = '/casino/?classic=1'; return; } if (b[0] === 'events' && !(W().me && W().me.owner)) return; if (C2.phone) C2.phone.toggle(b[0] === 'phone' ? '' : b[0]); };
    });
    toastBox = el('div', 'toasts', null, root);
    prompt = el('button', 'prompt', '', root); prompt.hidden = true; prompt.onclick = function () { W().interact(); };
    mini = el('canvas', 'mini', null, el('div', 'miniwrap lg', null, root)); mini.width = 192; mini.height = 160; mc = mini.getContext('2d'); mini.onclick = function () { U.toggleMap(); };
    el('div', 'zonecard', '', root).id = 'c2zonecard';
    el('div', 'eventbanner lg', '', root).id = 'c2event'; buildInteract(); trackGlass();
    buildMiniBase();
    buildChat();
  };
  // ---------------------------------------------------------------- chat bar
  var chatLog, chatIn;
  function buildChat() {
    var box = el('div', 'chat', '<div class="chatlog" aria-live="polite"></div><form class="chatrow"><label class="sr" for="c2chat">Chat</label><input class="lg" id="c2chat" maxlength="140" autocomplete="off" placeholder="Press Enter to chat"><button class="chatsend" type="submit" aria-label="Send">' + '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 11.5 20 4l-6.5 17-2.6-7.1z" fill="currentColor"/></svg></button></form>', root);
    chatLog = box.querySelector('.chatlog'); chatIn = box.querySelector('input');
    chatIn.addEventListener('focus', function () { W().keys = {}; W().typing = true; box.classList.add('open'); });
    chatIn.addEventListener('blur', function () { W().typing = false; box.classList.remove('open'); });
    chatIn.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') chatIn.blur(); });
    box.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault(); var text = chatIn.value.trim(); if (!text) { chatIn.blur(); return; }
      chatIn.value = ''; U.sendChat(text); chatIn.blur();
    });
    addEventListener('keydown', function (e) { if (W().typing || stack.length || (bigmap && !bigmap.hidden)) return; if (e.key === 'Enter' || e.key === '/' || e.key === 't' || e.key === 'T') { if (W().near && e.key === 'Enter') return; e.preventDefault(); chatIn.focus(); } });
    U.chat('Scrolls Casino', 'Welcome! Press Enter to chat. Walk up to anything glowing and press E to play.', '#ffd166', true);
  }
  U.sendChat = function (text) {
    var w = W();
    if (C2.net && C2.net.online) { C2.net.sendChat(text); return; }
    w.me.say = text; w.me.sayT = w.t + 5; U.chat(w.me.nick || 'You', text, '#9ee7ff');
  };
  U.chat = function (nick, text, col, sys, mid, self, badge) {
    if (!chatLog) return;
    var row = el('div', 'msg' + (sys ? ' sys' : ''), '<b style="color:' + (col || '#fff') + '">' + U.esc(nick) + '</b> ' + U.esc(text), chatLog);
    if (badge && window.SHBadge) { var bc = SHBadge.chip(badge, 15); if (bc) row.insertBefore(bc, row.firstChild); }
    if (mid && window.SHReport) SHReport.attach(row, { scope: 'casino', mid: mid, nick: nick, text: text, self: self });
    while (chatLog.children.length > 40) chatLog.firstChild.remove();
    chatLog.scrollTop = chatLog.scrollHeight; row.dataset.t = Date.now();
  };
  // Event prize: a glass card that counts the prize up, then the wallet catches it
  U.prize = function (K, amt, sub) {
    if (!amt) return;
    var cardEl = el('div', 'prizecard lg', '<div class="pz-ic">' + K.icon + '</div><div class="pz-tx"><small>Event prize · ' + U.esc(K.name) + '</small><b>+0</b><span>' + U.esc(sub || 'Scrolls for everyone who was here') + '</span></div>', root);
    cardEl.style.setProperty('--acc', K.color);
    var b = cardEl.querySelector('b'), t0 = performance.now();
    (function run() { var k = Math.min(1, (performance.now() - t0) / 1400), e = 1 - Math.pow(1 - k, 3); b.textContent = '+' + U.fmt(Math.round(amt * e)); if (k < 1) requestAnimationFrame(run); })();
    var bal = document.getElementById('c2bal'); U.setBalance((+(bal && bal.dataset.v) || 0) + amt);
    var w = W(); if (w && w.me) { w.burst(w.me.x, w.me.y, 'coin', 40); w.float(w.me.x, w.me.y, '+' + U.fmt(amt), '#ffd166'); }
    U.chat('PRIZE', K.name + ' paid everyone ' + U.fmt(amt) + ' Scrolls.', K.color, true);
    setTimeout(function () { cardEl.classList.add('out'); setTimeout(function () { cardEl.remove(); }, 600); }, 4200);
  };
  U.setBalance = function (n) { var b = document.getElementById('c2bal'); if (!b) return; var cur = +b.dataset.v || 0; b.dataset.v = n; if (cur && n !== cur) { b.classList.remove('up', 'down'); void b.offsetWidth; b.classList.add(n > cur ? 'up' : 'down'); } b.textContent = U.fmt(n); };
  U.setLoan = function (loan) { var p = document.getElementById('c2loan'); if (!loan || !loan.owed) { p.hidden = true; return; } p.hidden = false; var late = loan.due < Date.now(); p.className = 'loanpill' + (late ? ' late' : ''); p.textContent = (late ? 'OVERDUE · ' : 'Owe Sal ') + U.fmt(loan.owed); };
  U.toast = function (msg, kind) { var t = el('div', 'toast lg ' + (kind || ''), U.esc(msg), toastBox); setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 3200); while (toastBox.children.length > 4) toastBox.firstChild.remove(); };
  U.enterZone = function (z, old) {
    var info = M.ZONES[z]; if (!info) return;
    document.getElementById('c2zone').textContent = info.name;
    if (!old || !M.ZONES[old] || M.ZONES[old].name === info.name) return;
    var card = document.getElementById('c2zonecard'); card.innerHTML = '<b>' + U.esc(info.name) + '</b><span>' + U.esc(ZONE_SUB[z] || '') + '</span>'; U.zoneT0 = W().t;
    if (window.C2.sfx) C2.sfx.zone(z);
  };
  var ZONE_SUB = { S: 'The Strip', L: 'Cashier, ATM and the info desk', M: 'Tables, the centre bar and the Money Wheel', H: 'Slots, keno, bingo and scratch cards', P: 'Hold\'em tables and video poker', T: 'Derby, Rocket and the penalty stage', V: 'Members only', X: 'The biggest bets in the house', G: 'Cabinets, claws and coin pushers', C: 'Mirrors, booths and the outfit racks', Q: 'Staff only', F: 'Staff only', O: 'Sal lends. Sal collects.', A: 'Watch your back', R: '' };

  U.tick = function (dt) {
    var w = W(), n = w.near;
    if (U.zoneT0 != null) { var zc = document.getElementById('c2zonecard'), zp = (w.t - U.zoneT0) / 2.6; if (zp >= 1) { zc.style.opacity = 0; U.zoneT0 = null; } else { var o = zp < .15 ? zp / .15 : zp > .7 ? 1 - (zp - .7) / .3 : 1; zc.style.opacity = o; zc.style.transform = 'translate(-50%,' + (zp < .15 ? (1 - zp / .15) * 10 : 0) + 'px)'; } }
    updateInteract(w, n);
    updateBanner(w);
    drawMini();
    if (C2.phone) C2.phone.tick();
    if (bigmap && !bigmap.hidden) drawBig();
  };
  // ---------------------------------------------------------------- interaction card: a glass card that floats over whatever you can use
  var ia, iaKey = '', touch = matchMedia('(pointer: coarse)').matches;
  var LIFT = { slot: 132, slotgold: 132, vpoker: 132, cabinet: 150, kiosk: 160, pachinko: 140, table: 66, pokertable: 70, bar: 112, vipbar: 120, wheelbig: 206, kenoboard: 176, kenoseat: 50, screen: 200, rocketpad: 140, stage: 64, vault: 128, cashier: 182, atm: 96, infodesk: 120, board: 130, mirror: 136, booth: 110, rack: 82, desk: 86, shark: 170, seat: 46 };
  var ACT_ICON = { jukebox: '🎵', vending: '🍫', popcorn: '🍿', wardrobe: '👕', shop: '🛍️', loans: '🦈', cashier: '💰', atm: '🏧', info: 'ℹ️', bar: '🍹', vipbar: '🥂', board: '🏆', crash: '🚀', poker: '🃏', manager: '💼' };
  var ACT_SUB = { jukebox: 'Pick the song for the whole arcade', vending: 'Grab a snack for 500 Scrolls', popcorn: 'Free popcorn for the show', wardrobe: 'Try on outfits in the mirror', shop: 'Buy new clothes and hats', loans: 'Borrow Scrolls. Pay Sal back on time.', cashier: 'Buy a VIP pass, cash in, cash out', atm: 'Check your balance and daily bonus', info: 'Find any game in the casino', bar: 'Drinks, snacks and a seat', vipbar: 'Members only cocktails', board: 'The biggest winners today', crash: 'Cash out before the rocket blows', poker: "Sit down for Texas Hold'em", manager: 'Staff only' };
  function buildInteract() {
    ia = el('button', 'ia lg', '<span class="ia-ic"></span><span class="ia-tx"><b></b><small></small></span><span class="ia-key">' + (touch ? 'Tap' : 'E') + '</span>', root); ia.hidden = true;
    ia.onclick = function () { ia.classList.remove('press'); void ia.offsetWidth; ia.classList.add('press'); W().interact(); };
  }
  function updateInteract(w, n) {
    if (!n || w.paused || w.typing) { ia.hidden = true; iaKey = ''; return; }
    var cam = w.cam, wx, wy, key, title, sub, icon, col;
    if (n.npc) { wx = n.npc.x; wy = n.npc.y - 78; key = 'n' + n.npc.id; title = 'Talk to ' + n.npc.nick; sub = n.npc.role === 'sal' ? 'Loans. Pay him back on time.' : n.npc.role === 'manager' ? 'Floor manager' : n.npc.role === 'bartender' ? 'Order a drink' : ''; icon = n.npc.role === 'sal' ? '🦈' : n.npc.role === 'bartender' ? '🍹' : '💬'; col = '#9ee7ff'; }
    else { var p = n.prop, g = p.g && C2.GAMES[p.g]; wx = p.x; wy = p.y - (LIFT[p.k] || 96); key = p.x + ',' + p.y; title = g ? g.name : (p.label || ACT[p.act] || 'Use'); sub = g ? g.desc : (ACT_SUB[p.act] || ''); icon = g ? g.icon : (ACT_ICON[p.act] || '✨'); col = g ? g.color : '#ffd166'; if (g && g.vip && !w.me.vip && !w.me.staff) sub = 'VIP only. Buy a pass at the cashier.'; }
    if (key !== iaKey) { iaKey = key; ia.querySelector('.ia-ic').textContent = icon; ia.querySelector('b').textContent = title; ia.querySelector('small').textContent = sub; ia.style.setProperty('--acc', col); ia.classList.remove('pop'); void ia.offsetWidth; ia.classList.add('pop'); }
    var sx = (wx - cam.x) * cam.z, sy = (wy - cam.y) * cam.z, half = Math.min(170, ia.offsetWidth / 2 || 120);
    sx = Math.max(half + 10, Math.min(innerWidth - half - 10, sx)); sy = Math.max(110, Math.min(innerHeight - 70, sy));
    ia.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy) + 'px) translate(-50%,-100%)'; ia.hidden = false;
  }
  // liquid glass: a soft highlight follows the pointer across any glass surface
  function trackGlass() { addEventListener('pointermove', function (e) { var g = e.target && e.target.closest && e.target.closest('.lg'); if (!g) return; var r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px'); }, { passive: true }); }
  // ---------------------------------------------------------------- event banner
  var bannerEv = null, bannerK = null;
  U.eventBanner = function (ev, k) {
    var b = document.getElementById('c2event'); bannerEv = ev; bannerK = k;
    if (!ev) { var next = C2.events && C2.events.list[C2.events.list.length - 1]; if (next) { bannerEv = next; bannerK = C2.events.KINDS[next.kind]; } else { b.classList.remove('on'); return; } }
    b.innerHTML = '<span class="eb-ic">' + bannerK.icon + '</span><span class="eb-tx"><b>' + U.esc(bannerK.name) + '</b><small>Started by ' + U.esc(bannerEv.by) + '</small></span><span class="eb-bar"><i></i></span>';
    b.style.setProperty('--acc', bannerK.color); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
  };
  function updateBanner() { if (!bannerEv) return; var i = document.querySelector('#c2event .eb-bar i'); if (i) i.style.transform = 'scaleX(' + Math.max(0, 1 - bannerEv.t / bannerEv.dur) + ')'; }
  // ---------------------------------------------------------------- owner events panel
  U.acts = U.acts || {};
  U.acts.events = function () {
    if (!W().me.owner) return U.toast('Only the owner can start events.');
    var pn = U.panel('Owner events', 'evpanel', { sub: 'Everyone on the floor sees what you start' }), grid = el('div', 'evgrid', null, pn.body);
    Object.keys(C2.events.KINDS).forEach(function (k) {
      var K = C2.events.KINDS[k], card = el('div', 'evcard lg', '<div class="evc-ic">' + K.icon + '</div><h3>' + U.esc(K.name) + '</h3><p>' + U.esc(K.desc) + '</p><div class="evc-ft"><span>' + K.dur + ' seconds</span></div>', grid);
      card.style.setProperty('--acc', K.color);
      var go = el('button', 'btn', 'Start', card.querySelector('.evc-ft')); go.onclick = function () { pn.close(); setTimeout(function () { C2.events.start(k); }, 200); };
    });
    var ft = el('div', 'evfoot', null, pn.body), stop = el('button', 'btn ghost', 'Stop all events', ft); stop.onclick = function () { if (C2.net && C2.net.online && C2.net.send) C2.net.send({ t: 'evstop' }); else C2.events.stopAll(); pn.close(); };
  };
  var SONGS = ['Neon Nights', 'Jackpot Jazz', 'Lucky Seven Swing', 'Gim Funk', 'High Roller Disco'];
  U.acts.jukebox = function () { U.toast('Now playing: ' + SONGS[Math.floor(Math.random() * SONGS.length)], 'good'); };
  U.acts.vending = function () { U.toast('Clunk. You got a ' + ['Gim Bar', 'Lucky Chips', 'Scroll Soda', 'Jackpot Gummies'][Math.floor(Math.random() * 4)] + '.', 'good'); };
  U.acts.popcorn = function () { U.toast('Fresh popcorn. Enjoy the show!', 'good'); };
  var ACT = { jukebox: 'Play the jukebox', vending: 'Buy a snack', popcorn: 'Grab popcorn', wardrobe: 'Change your look', shop: 'Browse outfits', loans: 'Talk to Sal', cashier: 'Cashier', atm: 'Use the ATM', info: 'Ask for directions', bar: 'Order a drink', board: 'See today\'s top winners', crash: 'Play Rocket' };

  // ---------------------------------------------------------------- mini-map and big map
  var base = null;
  var ZCOL = { S: '#4b4e5a', R: '#1d1e23', A: '#2b2c32', P: '#6d4527', T: '#3a2a5a', V: '#5b3a85', X: '#8a6a20', H: '#1b3380', M: '#8a1d33', G: '#3a1450', L: '#cfc4ab', C: '#c99a63', Q: '#5b5e66', F: '#7a5232', O: '#3d4a3a' };
  U.mapBase = function () { return base; }; U.ZCOL = ZCOL;
  // the map art, drawn once at 12 pixels a tile: dark floors tinted by room, glowing neon edges where rooms
  // meet, a lit dot for every machine. Labels and people are drawn live on top (mini-map and phone map).
  var MK = 12;
  var ZNEON = { S: '#8a8d93', A: '#6a6c70', P: '#a77a4a', T: '#7a3b46', V: '#8a7a9e', X: '#b49a5a', H: '#4a5f8a', M: '#8e2f36', G: '#5a4a7a', L: '#c9b48a', C: '#9a7a5a', Q: '#6a6f78', F: '#7a6048', O: '#3f6f52' };
  U.ZICON = { S: '🌃', A: '🗑️', P: '🃏', T: '🎭', V: '💎', X: '👑', H: '🎰', M: '🎲', G: '🕹️', L: '🏛️', C: '👗', Q: '🛡️', F: '💼', O: '🦈' };
  U.ZNEON = ZNEON; U.MK = MK;
  function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255; return 'rgb(' + Math.round(r * k) + ',' + Math.round(g * k) + ',' + Math.round(b * k) + ')'; }
  function buildMiniBase() {
    base = document.createElement('canvas'); base.width = M.COLS * MK; base.height = M.ROWS * MK; var b = base.getContext('2d');
    b.fillStyle = '#05030a'; b.fillRect(0, 0, base.width, base.height);
    for (var y = 0; y < M.ROWS; y++) for (var x = 0; x < M.COLS; x++) {
      var ch = M.G[y][x]; if (ch === '#') continue;
      var col = ch === 'R' ? '#22232a' : ZNEON[ch] || '#555';
      b.fillStyle = ch === 'R' ? col : shade(col, .42); b.fillRect(x * MK, y * MK, MK, MK);
      if ((x + y) % 2 === 0 && ch !== 'R') { b.fillStyle = 'rgba(255,255,255,.025)'; b.fillRect(x * MK, y * MK, MK, MK); }
    }
    if (M.G[0]) for (var ry = 0; ry < M.ROWS; ry++) for (var rx = 0; rx < M.COLS; rx += 3) if (M.G[ry][rx] === 'R' && ry % 2 === 0) { b.fillStyle = 'rgba(255,209,102,.35)'; b.fillRect(rx * MK + 2, ry * MK + MK / 2 - 1, MK, 2); }
    // neon edges: wherever a room meets a wall or a different room
    b.lineCap = 'round';
    for (var y2 = 0; y2 < M.ROWS; y2++) for (var x2 = 0; x2 < M.COLS; x2++) {
      var c2 = M.G[y2][x2]; if (c2 === '#' || c2 === 'R') continue; var nc = ZNEON[c2] || '#888';
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = x2 + d[0], ny = y2 + d[1], o = (ny < 0 || nx < 0 || ny >= M.ROWS || nx >= M.COLS) ? '#' : M.G[ny][nx]; if (o === c2) return;
        var x0 = x2 * MK + (d[0] > 0 ? MK : 0), y0 = y2 * MK + (d[1] > 0 ? MK : 0), x1 = d[0] ? x0 : x0 + MK, y1 = d[1] ? y0 : y0 + MK;
        b.strokeStyle = o === '#' ? '#c9a45c' : 'rgba(201,164,92,.45)'; b.globalAlpha = 1; b.lineWidth = o === '#' ? 1.6 : 1; b.beginPath(); b.moveTo(x0, y0); b.lineTo(x1, y1); b.stroke(); b.globalAlpha = 1;
      });
    }
    // machines and things to use
    M.PROPS.forEach(function (p) {
      if (!p.g && !p.act) return; var g = p.g && C2.GAMES[p.g], x = p.x / T * MK, y = p.y / T * MK;
      b.fillStyle = 'rgba(243,234,216,.75)'; b.beginPath(); b.arc(x, y, 2.2, 0, 7); b.fill();
    });
    // room centres for labels and "walk there"
    var acc = {}; for (var y3 = 0; y3 < M.ROWS; y3++) for (var x3 = 0; x3 < M.COLS; x3++) { var c3 = M.G[y3][x3]; if (c3 === '#' || c3 === 'R') continue; var a = acc[c3] || (acc[c3] = [0, 0, 0]); a[0] += x3; a[1] += y3; a[2]++; }
    U.ROOMS = Object.keys(acc).filter(function (k) { return M.ZONES[k]; }).map(function (k) { var a = acc[k]; return { k: k, name: M.ZONES[k].name, x: (a[0] / a[2] + .5) * T, y: (a[1] / a[2] + .5) * T, tiles: a[2], staff: !!M.ZONES[k].staff, vip: !!M.ZONES[k].vip }; });
  }
  // walk to a spot: the nearest walkable tile to it, then the casino's own path finder
  U.walkTo = function (x, y, label) {
    var w = W(); if (!C2.path) return false;
    for (var r = 0; r < 6; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      var path = C2.path(w.me.x, w.me.y, x + dx * T, y + dy * T);
      if (path && path.length) { w.me.route = path; w.me.routeTo = null; w.walkLabel = label || ''; if (label) U.toast('Walking to ' + label + '…', 'good'); return true; }
    }
    U.toast('Cannot find a way there.', 'bad'); return false;
  };
  function drawMini() {
    var w = W(), me = w.me; if (!me) return;
    var cw = 192, chh = 160, z = .3, cx = me.x / T * MK, cy = me.y / T * MK;
    mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, cw, chh); mc.save(); mc.beginPath(); mc.roundRect ? mc.roundRect(0, 0, cw, chh, 16) : mc.rect(0, 0, cw, chh); mc.clip();
    mc.fillStyle = '#05030a'; mc.fillRect(0, 0, cw, chh);
    mc.translate(cw / 2, chh / 2); mc.scale(z, z); mc.translate(-cx, -cy); mc.drawImage(base, 0, 0);
    w.npcs.forEach(function (n) { if (n.role === 'goon' && n.path && n.path.length) { mc.fillStyle = '#ff3b4a'; mc.beginPath(); mc.arc(n.x / T * MK, n.y / T * MK, 12, 0, 7); mc.fill(); } });
    for (var id in w.others) { var o = w.others[id]; mc.fillStyle = '#9ee7ff'; mc.beginPath(); mc.arc(o.x / T * MK, o.y / T * MK, 9, 0, 7); mc.fill(); }
    if (me.route && me.route.length) { mc.strokeStyle = 'rgba(243,234,216,.9)'; mc.lineWidth = 5; mc.setLineDash([10, 10]); mc.beginPath(); mc.moveTo(cx, cy); me.route.forEach(function (q) { mc.lineTo(q[0] / T * MK, q[1] / T * MK); }); mc.stroke(); mc.setLineDash([]); }
    mc.fillStyle = '#f6efe0'; mc.beginPath(); mc.arc(cx, cy, 13, 0, 7); mc.fill(); mc.strokeStyle = '#1d140c'; mc.lineWidth = 5; mc.stroke();
    mc.restore();
    var z0 = M.ZONES[w.zone]; mc.font = '500 12px Inter, system-ui'; mc.textAlign = 'right'; mc.lineWidth = 4; mc.strokeStyle = 'rgba(0,0,0,.8)'; var zl = z0 ? z0.name : ''; mc.strokeText(zl, cw - 8, 18); mc.fillStyle = '#fff'; mc.fillText(zl, cw - 8, 18);
  }
  U.toggleMap = function () {
    if (C2.phone) return C2.phone.toggle('map');
    if (!bigmap) {
      bigmap = el('div', 'panelwrap mapwrap', '<div class="panel lg mappanel"><header><h2>Casino map</h2><button class="x" aria-label="Close">×</button></header><canvas width="960" height="800"></canvas><div class="legend"></div></div>', root);
      bigmap.querySelector('.x').onclick = function () { U.toggleMap(); };
      bigmap.onclick = function (e) { if (e.target === bigmap) U.toggleMap(); };
      var lg = bigmap.querySelector('.legend'); var seen = {};
      Object.keys(M.ZONES).forEach(function (k) { var z = M.ZONES[k]; if (seen[z.name] || k === 'R') return; seen[z.name] = 1; el('span', null, '<i style="background:' + (ZCOL[k] || '#333') + '"></i>' + U.esc(z.name), lg); });
      bigmap.hidden = true;
    }
    bigmap.hidden = !bigmap.hidden; W().paused = !bigmap.hidden || stack.length > 0;
  };
  function drawBig() {
    var cvb = bigmap.querySelector('canvas'), b = cvb.getContext('2d'), w = W();
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, 960, 800); b.imageSmoothingEnabled = false; b.drawImage(base, 0, 0, 960, 800);
    var sx = 960 / M.W, sy = 800 / M.H, seen = {};
    b.font = '700 15px Fredoka, system-ui'; b.textAlign = 'center'; b.textBaseline = 'middle';
    // label each room at its centre
    var acc = {}; for (var y = 0; y < M.ROWS; y++) for (var x = 0; x < M.COLS; x++) { var ch = M.G[y][x]; if (ch === '#' || ch === 'R') continue; var a = acc[ch] || (acc[ch] = [0, 0, 0]); a[0] += x; a[1] += y; a[2]++; }
    Object.keys(acc).forEach(function (k) { var a = acc[k], z = M.ZONES[k]; if (!z || seen[z.name]) return; seen[z.name] = 1; var lx = (a[0] / a[2] + .5) * T * sx, ly = (a[1] / a[2] + .5) * T * sy; b.lineWidth = 4; b.strokeStyle = 'rgba(0,0,0,.75)'; b.strokeText(z.name, lx, ly); b.fillStyle = '#fff'; b.fillText(z.name, lx, ly); });
    b.fillStyle = '#fff'; b.beginPath(); b.arc(w.me.x * sx, w.me.y * sy, 7 + Math.sin(w.t * 6) * 1.5, 0, 7); b.fill(); b.strokeStyle = '#3fa9ff'; b.lineWidth = 3; b.stroke();
  }

  // ---------------------------------------------------------------- panels
  U.panel = function (title, cls, opts) {
    opts = opts || {};
    var wrap = el('div', 'panelwrap', null, root), p = el('div', 'panel lg ' + (cls || ''), '<header><h2>' + U.esc(title) + '</h2>' + (opts.sub ? '<span class="sub">' + U.esc(opts.sub) + '</span>' : '') + '<button class="x" aria-label="Close">×</button></header><div class="body"></div>', wrap);
    var api = { wrap: wrap, el: p, body: p.querySelector('.body'), onclose: null, close: function () { var i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); wrap.classList.add('out'); setTimeout(function () { wrap.remove(); }, 180); if (api.onclose) api.onclose(); W().paused = stack.length > 0 || (bigmap && !bigmap.hidden); } };
    p.querySelector('.x').onclick = api.close; wrap.onclick = function (e) { if (e.target === wrap && !opts.modal) api.close(); };
    stack.push(api); W().paused = true; W().keys = {};
    return api;
  };
  U.closeTop = function () { if (C2.phone && C2.phone.isOpen && !stack.length) return C2.phone.close(); if (bigmap && !bigmap.hidden) return U.toggleMap(); var p = stack[stack.length - 1]; if (p) p.close(); };
  U.openGame = function (id, prop) { if (C2.play && C2.play.open) return C2.play.open(id, prop); U.toast('This game opens soon. Tap Classic (top right) to play in the classic casino.'); };
  U.openAct = function (act, prop) {
    var h = U.acts[act]; if (h) return h(prop);
    if (act === 'crash') return U.openGame('rocket', prop);
    U.toast(ACT[act] || 'Nothing to do here yet.');
  };
  U.acts = U.acts || {};
  U.talk = function (n) {
    if (n.role === 'sal') return U.openAct('loans');
    var lines = C2.LINES[n.role] || ['Hey.'];
    n.say = lines[Math.floor(Math.random() * lines.length)]; n.sayT = (W().t || 0) + 4;
    if (n.role === 'bartender') U.openAct('bar');
  };
  U.collected = function (e) { if (U.acts.collected) U.acts.collected(e); };
  // a little money popup over the player
  U.win = function (amount, mult) { var w = W(); if (amount > 0) { w.burst(w.me.x, w.me.y, 'coin', Math.min(60, 12 + Math.round(Math.log10(amount + 1) * 6))); w.float(w.me.x, w.me.y, '+' + U.fmt(amount), '#ffd166'); w.me.recentWin = amount; setTimeout(function () { w.me.recentWin = 0; }, 5000); if (mult >= 10) w.shake = 10; } };
})();
