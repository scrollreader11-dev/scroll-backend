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
    hud = el('div', 'hud', '<div class="wallet"><svg class="scrollico" viewBox="0 0 40 32" aria-hidden="true"><path d="M8 6h24a4 4 0 0 1 0 8h-2v10a4 4 0 0 1-4 4H8a4 4 0 0 1 0-8h2V10" fill="#f6e3b4" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 6a4 4 0 0 0 0 8h2" fill="#e8c983" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/><path d="M26 28a4 4 0 0 0 0-8H8" fill="none" stroke="#1b1636" stroke-width="2.6" stroke-linejoin="round"/><path d="M14 12h12M14 16h10" stroke="#c49a4a" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="10" r="2.4" fill="#e63946" stroke="#1b1636" stroke-width="1.6"/></svg><b id="c2bal">0</b><small>Scrolls</small></div><div class="zone" id="c2zone"></div><div class="loanpill" id="c2loan" hidden></div>', root);
    var bar = el('div', 'bar', null, root);
    [['map', 'Map', 'M'], ['wardrobe', 'Wardrobe', ''], ['loans', 'Loans', ''], ['events', 'Events', '']].forEach(function (b) {
      var x = el('button', 'barbtn', '<i class="ic ic-' + b[0] + '"></i><span>' + b[1] + '</span>', bar); x.dataset.k = b[0];
      if (b[0] === 'events') { x.id = 'c2evbtn'; x.hidden = true; }
      x.onclick = function () { if (b[0] === 'map') U.toggleMap(); else if (b[0] === 'wardrobe') U.openAct('wardrobe'); else if (b[0] === 'loans') U.openAct('loans'); else U.openAct('events'); };
    });
    toastBox = el('div', 'toasts', null, root);
    prompt = el('button', 'prompt', '', root); prompt.hidden = true; prompt.onclick = function () { W().interact(); };
    mini = el('canvas', 'mini', null, root); mini.width = 192; mini.height = 160; mc = mini.getContext('2d'); mini.onclick = function () { U.toggleMap(); };
    el('div', 'zonecard', '', root).id = 'c2zonecard';
    el('div', 'eventbanner', '', root).id = 'c2event';
    buildMiniBase();
    buildChat();
  };
  // ---------------------------------------------------------------- chat bar
  var chatLog, chatIn;
  function buildChat() {
    var box = el('div', 'chat', '<div class="chatlog" aria-live="polite"></div><form class="chatrow"><label class="sr" for="c2chat">Chat</label><input id="c2chat" maxlength="140" autocomplete="off" placeholder="Press Enter to chat"><button class="chatsend" type="submit" aria-label="Send">' + '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 11.5 20 4l-6.5 17-2.6-7.1z" fill="currentColor"/></svg></button></form>', root);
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
  U.chat = function (nick, text, col, sys) {
    if (!chatLog) return;
    var row = el('div', 'msg' + (sys ? ' sys' : ''), '<b style="color:' + (col || '#fff') + '">' + U.esc(nick) + '</b> ' + U.esc(text), chatLog);
    while (chatLog.children.length > 40) chatLog.firstChild.remove();
    chatLog.scrollTop = chatLog.scrollHeight; row.dataset.t = Date.now();
  };
  U.setBalance = function (n) { var b = document.getElementById('c2bal'); if (!b) return; var cur = +b.dataset.v || 0; b.dataset.v = n; if (cur && n !== cur) { b.classList.remove('up', 'down'); void b.offsetWidth; b.classList.add(n > cur ? 'up' : 'down'); } b.textContent = U.fmt(n); };
  U.setLoan = function (loan) { var p = document.getElementById('c2loan'); if (!loan || !loan.owed) { p.hidden = true; return; } p.hidden = false; var late = loan.due < Date.now(); p.className = 'loanpill' + (late ? ' late' : ''); p.textContent = (late ? 'OVERDUE · ' : 'Owe Sal ') + U.fmt(loan.owed); };
  U.toast = function (msg, kind) { var t = el('div', 'toast ' + (kind || ''), U.esc(msg), toastBox); setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 3200); while (toastBox.children.length > 4) toastBox.firstChild.remove(); };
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
    if (n && !w.paused) {
      var txt = n.npc ? 'Talk to ' + n.npc.nick : n.prop.g ? 'Play ' + ((C2.GAMES[n.prop.g] || {}).name || n.prop.g) : ACT[n.prop.act] || 'Use';
      if (prompt.dataset.t !== txt) { prompt.dataset.t = txt; prompt.innerHTML = '<kbd>E</kbd>' + U.esc(txt); }
      prompt.hidden = false;
    } else prompt.hidden = true;
    drawMini();
    if (bigmap && !bigmap.hidden) drawBig();
  };
  var ACT = { wardrobe: 'Change your look', shop: 'Browse outfits', loans: 'Talk to Sal', cashier: 'Cashier', atm: 'Use the ATM', info: 'Ask for directions', bar: 'Order a drink', board: 'See today\'s top winners', crash: 'Play Rocket' };

  // ---------------------------------------------------------------- mini-map and big map
  var base = null;
  var ZCOL = { S: '#4b4e5a', R: '#1d1e23', A: '#2b2c32', P: '#6d4527', T: '#3a2a5a', V: '#5b3a85', X: '#8a6a20', H: '#1b3380', M: '#8a1d33', G: '#3a1450', L: '#cfc4ab', C: '#c99a63', Q: '#5b5e66', F: '#7a5232', O: '#3d4a3a' };
  function buildMiniBase() {
    base = document.createElement('canvas'); base.width = M.COLS * 4; base.height = M.ROWS * 4; var b = base.getContext('2d');
    for (var y = 0; y < M.ROWS; y++) for (var x = 0; x < M.COLS; x++) { var ch = M.G[y][x]; b.fillStyle = ch === '#' ? '#0d0b14' : ZCOL[ch] || '#333'; b.fillRect(x * 4, y * 4, 4, 4); }
    M.PROPS.forEach(function (p) { if (!p.g && !p.act) return; b.fillStyle = 'rgba(255,230,160,.8)'; b.fillRect(p.x / T * 4 - 1, p.y / T * 4 - 1, 3, 3); });
  }
  function drawMini() {
    var w = W(), me = w.me; if (!me) return;
    var s = 2.2, cx = me.x / T * 4, cy = me.y / T * 4;
    mc.setTransform(1, 0, 0, 1, 0, 0); mc.clearRect(0, 0, 192, 160); mc.save(); mc.beginPath(); mc.roundRect ? mc.roundRect(0, 0, 192, 160, 16) : mc.rect(0, 0, 192, 160); mc.clip();
    mc.fillStyle = '#07060c'; mc.fillRect(0, 0, 192, 160);
    mc.translate(96, 80); mc.scale(s / 4 * 1.6, s / 4 * 1.6); mc.translate(-cx, -cy); mc.drawImage(base, 0, 0);
    w.npcs.forEach(function (n) { if (n.role === 'goon' && n.path && n.path.length) { mc.fillStyle = '#ff3b4a'; mc.beginPath(); mc.arc(n.x / T * 4, n.y / T * 4, 5, 0, 7); mc.fill(); } else if (n.role === 'guard' || n.role === 'manager') { mc.fillStyle = n.role === 'guard' ? '#ffd166' : '#c9a2ff'; mc.fillRect(n.x / T * 4 - 2, n.y / T * 4 - 2, 4, 4); } });
    for (var id in w.others) { var o = w.others[id]; mc.fillStyle = '#9ee7ff'; mc.fillRect(o.x / T * 4 - 2, o.y / T * 4 - 2, 4, 4); }
    mc.fillStyle = '#fff'; mc.beginPath(); mc.arc(cx, cy, 5, 0, 7); mc.fill(); mc.strokeStyle = '#3fa9ff'; mc.lineWidth = 2.5; mc.stroke();
    mc.restore();
  }
  U.toggleMap = function () {
    if (!bigmap) {
      bigmap = el('div', 'panelwrap mapwrap', '<div class="panel mappanel"><header><h2>Casino map</h2><button class="x" aria-label="Close">×</button></header><canvas width="960" height="800"></canvas><div class="legend"></div></div>', root);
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
    var wrap = el('div', 'panelwrap', null, root), p = el('div', 'panel ' + (cls || ''), '<header><h2>' + U.esc(title) + '</h2>' + (opts.sub ? '<span class="sub">' + U.esc(opts.sub) + '</span>' : '') + '<button class="x" aria-label="Close">×</button></header><div class="body"></div>', wrap);
    var api = { wrap: wrap, el: p, body: p.querySelector('.body'), onclose: null, close: function () { var i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1); wrap.classList.add('out'); setTimeout(function () { wrap.remove(); }, 180); if (api.onclose) api.onclose(); W().paused = stack.length > 0 || (bigmap && !bigmap.hidden); } };
    p.querySelector('.x').onclick = api.close; wrap.onclick = function (e) { if (e.target === wrap && !opts.modal) api.close(); };
    stack.push(api); W().paused = true; W().keys = {};
    return api;
  };
  U.closeTop = function () { if (bigmap && !bigmap.hidden) return U.toggleMap(); var p = stack[stack.length - 1]; if (p) p.close(); };
  U.openGame = function (id, prop) { if (C2.play && C2.play.open) return C2.play.open(id, prop); U.toast('This game is not ready yet.'); };
  U.openAct = function (act, prop) {
    var h = U.acts[act]; if (h) return h(prop);
    if (act === 'crash') return U.openGame('rocket', prop);
    U.toast(ACT[act] || 'Nothing to do here yet.');
  };
  U.acts = {};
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
