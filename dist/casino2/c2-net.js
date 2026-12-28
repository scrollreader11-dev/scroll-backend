/* Scrolls Casino 2.0: playing together. Connects to /world2-ws, shows everyone else on the floor
   (smoothly, between the server's 10 updates a second), carries chat and emotes, and keeps going
   single-player if you are not logged in or the connection drops (it reconnects on its own). */
(function () {
  var C2 = window.C2 = window.C2 || {};
  var N = C2.net = { online: false, npcs: [], myId: 0, count: 1 };
  var ws = null, tries = 0, lastSend = 0, sentStill = true, lastX = 0, lastY = 0, stopped = false, badge = null, emoteBar = null, EMO = ['👋', '😂', '😎', '🔥', '❤️', '🎉', '😮', '👏', '💀', '🤑'];
  function W() { return C2.world; }
  function U() { return C2.ui; }
  function send(o) { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(o)); } catch (e) {} } }
  N.send = send;

  N.connect = function () {
    if (stopped || (ws && ws.readyState < 2)) return;
    try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/world2-ws'); } catch (e) { return retry(); }
    ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } try { on(m); } catch (e) { console.error(e); } };
    ws.onclose = function () { var was = N.online; N.online = false; ws = null; clearOthers(); setBadge(); if (was && U()) U().toast('Lost the connection. Reconnecting…'); retry(); };
  };
  function retry() { if (stopped) return; tries++; setTimeout(N.connect, Math.min(15000, 1000 * Math.pow(1.7, tries))); }
  function clearOthers() { var w = W(); if (w) w.others = {}; }

  function person(p) {
    return { id: p.id, nick: p.nick, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: p.dir || 0, mv: !!p.mv, moving: !!p.mv, walk: 0, look: p.look || {}, vip: !!p.vip, staff: !!p.staff, own: !!p.own, busy: p.busy || '', cos: p.cos || {} };
  }
  function on(m) {
    var w = W(); if (!w) return;
    if (m.t === 'welcome') {
      N.online = true; tries = 0; N.myId = m.you.id; if (m.emotes) EMO = m.emotes;
      w.others = {}; (m.players || []).forEach(function (p) { w.others[p.id] = person(p); });
      if (m.events && C2.events) m.events.forEach(function (ev) { if (!C2.events.byId(ev.id)) C2.events.begin(ev, Math.max(0, (m.now - ev.at) / 1000)); });
      // the server is the referee for where you stand (a reconnect puts you back where you were)
      if (Math.hypot(m.you.x - w.me.x, m.you.y - w.me.y) > 400 && !(C2.reveal && C2.reveal.active)) { w.me.x = m.you.x; w.me.y = m.you.y; }
      lastX = 0; sentStill = false; N.sendMove(w.me, true);
      N.count = 1 + Object.keys(w.others).length; setBadge(); emotes();
      if (U()) U().chat('Scrolls Casino', N.count > 1 ? 'You are on the floor with ' + (N.count - 1) + ' other player' + (N.count === 2 ? '' : 's') + '. Say hi!' : 'You are the first one here. Others will appear as they walk in.', '#ffd166', true);
      return;
    }
    if (m.t === 'ev' && C2.events) { var late = Math.max(0, ((m.now || Date.now()) - m.ev.at) / 1000); if (m.ev.at > (m.now || 0)) setTimeout(function () { C2.events.begin(m.ev, 0); }, m.ev.at - m.now); else C2.events.begin(m.ev, late); return; }
    if (m.t === 'evstop' && C2.events) { C2.events.stopAll(); return; }
    if (m.t === 'evpay') { if (U() && m.bal != null) U().setBalance(m.bal); return; }
    if (m.t === 'evboss' && C2.events && C2.events.bossHp) { C2.events.bossHp(m); return; }
    if (m.t === 'evprize' && C2.events) { var K = C2.events.KINDS[m.kind] || { name: m.name, icon: '🎉', color: '#ffd166' }; if (C2.events.prizeMsg) C2.events.prizeMsg(m, K); else if (U()) U().prize(K, m.amt); if (U() && m.bal != null) setTimeout(function () { U().setBalance(m.bal); }, 1500); return; }
    if (m.t === 'evend') return;
    if (m.t === 'snap') { m.ps.forEach(function (e) { var o = w.others[e[0]]; if (!o) return; o.tx = e[1]; o.ty = e[2]; o.dir = e[3]; o.mv = o.moving = !!e[4]; }); return; }
    if (m.t === 'join') { w.others[m.p.id] = person(m.p); N.count++; setBadge(); if (C2.phone && C2.phone.notify && (m.p.own || m.p.staff)) C2.phone.notify('👑', m.p.own ? 'The owner is here' : 'Staff on the floor', m.p.nick + ' just walked in', '#ffd166'); return; }
    if (m.t === 'leave') { if (w.others[m.id]) { delete w.others[m.id]; N.count = Math.max(1, N.count - 1); setBadge(); } return; }
    if (m.t === 'pos') { w.me.x = m.x; w.me.y = m.y; w.me.route = null; return; }
    if (m.t === 'say') {
      var who = m.id === N.myId ? w.me : w.others[m.id]; if (who) { who.say = m.text; who.sayT = w.t + 5; }
      if (U()) U().chat(m.id === N.myId ? (w.me.nick || 'You') : m.nick, m.text, m.id === N.myId ? '#9ee7ff' : '#ffffff', false, m.mid, m.id === N.myId, m.b);
      return;
    }
    if (m.t === 'sayerr') { if (U()) U().toast(m.msg); return; }
    if (m.t === 'emote') { var e2 = m.id === N.myId ? w.me : w.others[m.id]; if (e2 && window.SHEmote) { e2.emo = String(m.e).slice(0, 2) === 'c:' ? m.e : 'u:' + m.e; e2.emoAt = performance.now(); if (w.burst) w.burst(e2.x, e2.y, 'confetti', 6); return; } if (e2) { e2.say = m.e; e2.sayT = w.t + 2.5; if (w.burst) w.burst(e2.x, e2.y, 'confetti', 6); } return; }
    if (m.t === 'busy') { var b = w.others[m.id]; if (b) b.busy = m.g; return; }
    if (m.t === 'look') { var l = w.others[m.id]; if (l) { l.look = m.look; l.cos = m.cos; l.vip = !!m.vip; } return; }
    if (m.t === 'pop') { var pp = m.id === N.myId ? w.me : w.others[m.id]; if (pp && w.float) w.float(pp.x, pp.y, (m.v >= 0 ? '+' : '') + Number(m.v).toLocaleString('en-US'), m.v >= 0 ? '#2bd576' : '#ff6b6b'); return; }
    if (m.t === 'feed') { if (C2.phone && C2.phone.notify) C2.phone.notify('🏆', 'Big win on the floor', m.nick + ' won ' + Number(m.amount).toLocaleString('en-US') + ' Scrolls', '#ffd166'); if (U()) U().chat('BIG WIN', m.nick + ' won ' + Number(m.amount).toLocaleString('en-US') + ' Scrolls' + (m.game ? ' on ' + ((C2.GAMES[m.game] && C2.GAMES[m.game].name) || m.game) : '') + '!', '#ffd166', true); return; }
    if (m.t === 'error') {
      if (m.code === 'login') { stopped = true; if (U()) U().chat('Scrolls Casino', 'Log in to ScrollHub to see and chat with everyone else on the floor.', '#ffd166', true); return; }
      if (m.code === 'kicked' || m.code === 'replaced' || m.code === 'idle') stopped = true;
      if (U()) U().toast(m.msg || 'Disconnected.');
    }
  }

  // every frame: everyone else glides toward where the server last put them
  N.update = function (dt) {
    var w = W(); if (!w) return; var k = Math.min(1, dt * 12);
    for (var id in w.others) { var o = w.others[id], dx = o.tx - o.x, dy = o.ty - o.y; if (Math.abs(dx) > 600 || Math.abs(dy) > 600) { o.x = o.tx; o.y = o.ty; } else { o.x += dx * k; o.y += dy * k; } if (o.mv) { o.walk += dt * 11; o.side = dx; } }
  };
  N.sendMove = function (me, force) {
    if (!N.online) return; var now = performance.now();
    var moved = Math.abs(me.x - lastX) + Math.abs(me.y - lastY) > 0.5;
    if (!force) { if (moved && now - lastSend < 95) return; if (!moved) { if (sentStill) return; } }
    lastSend = now; lastX = me.x; lastY = me.y; sentStill = !moved;
    send({ t: 'mv', x: Math.round(me.x), y: Math.round(me.y), d: me.dir | 0, m: moved && me.moving ? 1 : 0 });
  };
  N.sendChat = function (text) { send({ t: 'say', text: String(text).slice(0, 200) }); };
  N.emote = function (i) { send({ t: 'emote', i: i }); };
  N.busy = function (g) { send({ t: 'busy', g: g || '' }); };
  N.lookChanged = function () { send({ t: 'look' }); };
  setInterval(function () { send({ t: 'ping' }); }, 20000);

  // how many are here, and the emote picker
  function setBadge() {
    if (!badge) { badge = document.createElement('div'); badge.className = 'c2online lg'; (document.querySelector('.c2ui') || document.body).appendChild(badge); }
    badge.innerHTML = '<i class="' + (N.online ? 'on' : '') + '"></i>' + (N.online ? N.count + ' on the floor' : 'Offline');
  }
  function emotes() {
    if (emoteBar) return; emoteBar = document.createElement('div'); emoteBar.className = 'c2emotes';
    emoteBar.innerHTML = '<button class="c2emo-open lg" aria-label="Emotes">😀</button><div class="c2emo-list lg" hidden>' + EMO.map(function (e, i) { return '<button data-i="' + i + '" aria-label="Emote ' + e + '">' + e + '</button>'; }).join('') + '</div>';
    (document.querySelector('.c2ui') || document.body).appendChild(emoteBar);
    var list = emoteBar.querySelector('.c2emo-list');
    // the shared ScrollHub emote wheel (custom emotes too) when it's on the page; the old list otherwise
    if (window.SHEmote) { SHEmote.attach({ send: function (ref) { send({ t: 'emote', r: ref }); }, canOpen: function () { var w = W(); return !!(w && !w.typing && N.online); }, button: false }); emoteBar.querySelector('.c2emo-open').addEventListener('click', function () { if (N.online) SHEmote.openWheel(); }); return; }
    emoteBar.querySelector('.c2emo-open').addEventListener('click', function () { list.hidden = !list.hidden; });
    list.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; N.emote(+b.dataset.i); list.hidden = true; });
    addEventListener('keydown', function (e) { var w = W(); if (!w || w.typing || !N.online) return; if (/^[1-9]$/.test(e.key) && e.altKey) { N.emote(+e.key - 1); } });
  }
  N.start = function () { setBadge(); N.connect(); };
})();
