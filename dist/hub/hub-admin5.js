/* Owner panel: Chat reports. Players report one chat message; each report shows the message with the chat
   around it, who reported it and why, and one-click actions (mute 15 min / 1 hour / 1 day, delete for
   Discord, dismiss). Server: chatreports.js (actions chatrep.list, chatrep.act). */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.adminKit) return;
  var K = Hub.adminKit, P = K.PANES, h = Hub.h, card = K.card, btn = K.btn, post = K.post, empty = K.empty, loading = K.loading;
  function addTab(t, after) { if (K.TABS.some(function (x) { return x[0] === t[0]; })) return; var i = K.TABS.findIndex(function (x) { return x[0] === after; }); if (i < 0) K.TABS.push(t); else K.TABS.splice(i + 1, 0, t); }
  addTab(['spectate', 'Watch live', 'eye', 0, 'Monitor', 'spectate watch live matches invisible games traitor bedwars check reports'], 'overview');
  addTab(['tourneys', 'Tournaments', 'trophy', 1, 'Fun and events', 'tournament bracket weekend competition sign up prizes bedwars traitor'], 'events');
  addTab(['chatreports', 'Chat reports', 'flag', 0, 'Review', 'reports chat messages flagged bullying mean spam mute report queue'], 'subs');
  function css() {
    if (document.getElementById('crCss')) return;
    var s = document.createElement('style'); s.id = 'crCss';
    s.textContent = [
      '.cr{border:1px solid var(--stroke);background:var(--surface2);border-radius:16px;padding:14px 16px;margin-bottom:12px}',
      '.cr-h{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-bottom:10px}.cr-h b{font-size:16px}.cr-h small{color:var(--text3)}',
      '.cr-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700;background:var(--surface3);color:var(--text)}',
      '.cr-pill.bad{background:color-mix(in srgb,var(--bad) 22%,transparent);color:#fecaca}.cr-pill.warn{background:color-mix(in srgb,var(--warn) 20%,transparent);color:#fde68a}.cr-pill.ok{background:color-mix(in srgb,var(--ok) 18%,transparent);color:#bbf7d0}',
      '.cr-log{border-radius:12px;background:rgba(3,6,13,.45);padding:8px 10px;font-size:13.5px;line-height:1.45;max-height:300px;overflow-y:auto}',
      '.cr-l{padding:3px 6px;border-radius:7px;display:flex;gap:8px}.cr-l time{color:var(--text3);font-variant-numeric:tabular-nums;flex:none;font-size:12px;padding-top:1px}.cr-l b{color:var(--text2);flex:none}.cr-l span{word-break:break-word;min-width:0}',
      '.cr-l.hit{background:color-mix(in srgb,var(--bad) 22%,transparent);box-shadow:inset 3px 0 0 var(--bad)}.cr-l.hit b{color:#fff}.cr-l.same b{color:#fca5a5}',
      '.cr-who{margin:10px 0 0;font-size:13px;color:var(--text2)}', '.cr-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',
      '.cr-done{display:flex;gap:10px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--stroke);font-size:13px}.cr-done b{flex:none}.cr-done span{color:var(--text2);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cr-done small{color:var(--text3);margin-left:auto;flex:none}',
    ].join('');
    document.head.appendChild(s);
  }
  function hm(t) { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function ago(t) { return K.agoTxt ? K.agoTxt(t) : hm(t); }
  function left(ms) { var m = Math.ceil(ms / 60000); return m >= 120 ? Math.round(m / 60) + ' h' : m + ' min'; }

  P.chatreports = function (host) {
    css();
    var openBox = h('div'), doneBox = h('div'), note = h('p', { class: 'hint', style: 'margin:0 0 12px' });
    host.appendChild(card('Chat reports', 'Players report one chat message at a time. You see it with what was said around it. When 3 different players report the same person within 15 minutes, that person is muted in every chat for 15 minutes on their own until you decide.', [note, openBox]));
    host.appendChild(card('Recently handled', '', doneBox));
    function load() {
      post({ action: 'chatrep.list' }).then(function (r) {
        Hub.clear(openBox); Hub.clear(doneBox);
        if (!r || !r.ok) { openBox.appendChild(empty((r && r.error) || 'Reports could not load.')); return; }
        note.textContent = r.open.length ? r.open.length + (r.open.length === 1 ? ' report waits' : ' reports wait') + ' for a decision. The most reported are first.' : '';
        if (!r.open.length) openBox.appendChild(empty('No open chat reports. Nice and quiet.'));
        r.open.forEach(function (x) { openBox.appendChild(item(x)); });
        if (!r.done.length) doneBox.appendChild(empty('Nothing handled yet.'));
        r.done.forEach(function (x) { doneBox.appendChild(h('div', { class: 'cr-done' }, [h('b', { text: x.target.name }), h('span', { text: '“' + x.text + '”' }), h('small', { text: (x.did || x.status) + (x.doneBy ? ' by ' + x.doneBy : '') + ' · ' + ago(x.doneAt || x.created) })])); });
      });
    }
    function item(x) {
      var reasons = {}; x.reporters.forEach(function (p) { reasons[p.reason] = (reasons[p.reason] || 0) + 1; });
      var pills = [h('span', { class: 'cr-pill', text: x.where })];
      Object.keys(reasons).forEach(function (k) { pills.push(h('span', { class: 'cr-pill warn', text: ({ mean: 'Mean or bullying', words: 'Bad words', spam: 'Spam', personal: 'Personal info', other: 'Something else' })[k] + (reasons[k] > 1 ? ' ×' + reasons[k] : '') })); });
      if (x.reporters.length > 1) pills.push(h('span', { class: 'cr-pill bad', text: x.reporters.length + ' reports' }));
      if (x.auto) pills.push(h('span', { class: 'cr-pill bad', text: 'Auto-muted 15 min' }));
      var muted = x.mutedUntil && x.mutedUntil > Date.now();
      if (muted) pills.push(h('span', { class: 'cr-pill ok', text: 'Muted for ' + left(x.mutedUntil - Date.now()) + ' more' }));
      if (x.priors) pills.push(h('span', { class: 'cr-pill', text: x.priors + ' earlier action' + (x.priors === 1 ? '' : 's') }));
      if (x.ownerOnly) pills.push(h('span', { class: 'cr-pill', text: 'Private message · owners only' }));
      var log = h('div', { class: 'cr-log', role: 'log', 'aria-label': 'Chat around the reported message' });
      var hitEl = null;
      (x.context && x.context.length ? x.context : [{ nick: x.target.name, text: x.text, at: x.at, cid: x.target.key }]).forEach(function (l) {
        var hit = l.at === x.at && l.text === x.text && l.nick === x.target.name, same = !hit && l.cid && l.cid === x.target.key;
        var row = h('div', { class: 'cr-l' + (hit ? ' hit' : same ? ' same' : '') }, [h('time', { text: hm(l.at) }), h('b', { text: l.nick }), h('span', { text: l.text })]);
        if (hit) hitEl = row; log.appendChild(row);
      });
      var acts = h('div', { class: 'cr-acts' });
      function act(label, a, o) { acts.appendChild(btn(label, function (b) { K.busy(b, post({ action: 'chatrep.act', id: x.id, act: a })).then(function (r) { if (r && r.ok) { Hub.toast(r.did + ': ' + x.target.name); load(); } else Hub.toast((r && r.message) || 'That didn’t work.', { bad: true }); }); }, o || {})); }
      act('Mute 15 min', 'mute15', { primary: true }); act('Mute 1 hour', 'mute60'); act('Mute 1 day', 'mute1d', { danger: true });
      if (x.scope === 'discord') act('Delete message', 'delete', { danger: true });
      if (muted) act('Unmute', 'unmute');
      act('Dismiss', 'dismiss');
      var el = h('div', { class: 'cr' }, [
        h('div', { class: 'cr-h' }, [h('b', { text: x.target.name }), h('small', { text: 'said this ' + ago(x.at) }), h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' }, pills)]),
        log,
        h('p', { class: 'cr-who', text: 'Reported by ' + x.reporters.map(function (p) { return p.name; }).join(', ') }),
        acts
      ]);
      setTimeout(function () { if (hitEl) log.scrollTop = hitEl.offsetTop - log.clientHeight / 2; }, 30);
      return el;
    }
    load();
  };

  // ---------- Watch live: spectate any running match without being seen ----------
  var GN = { bw: 'Bedwars', traitor: 'Starship Traitor', royale: 'Royale', race: 'Racing', spleef: 'Spleef', hide: 'Hide and Seek', duel: 'Duels', murder: 'Murder Mystery', build: 'Build Battle', tag: 'Tag', ctf: 'Capture the Flag' };
  function mmss(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  P.spectate = function (host) {
    css();
    var box = h('div'), q = h('input', { class: 'input', type: 'search', placeholder: 'Find a player in a match', 'aria-label': 'Find a player in a match' }), last = [];
    host.appendChild(card('Watch live', 'Every match that is running now. Watch opens the match in a new tab. You are invisible: you aren’t in the player list, you can’t be hit, and nobody is told you’re there. Updates every few seconds.', [h('div', { style: 'max-width:320px;margin-bottom:12px' }, q), box]));
    function paint() {
      Hub.clear(box); var f = q.value.trim().toLowerCase();
      var list = last.filter(function (r) { return !f || r.humans.some(function (n) { return n.toLowerCase().indexOf(f) >= 0; }); });
      if (!list.length) { box.appendChild(empty(f ? 'No running match has a player called that.' : 'No matches are running right now.')); return; }
      list.sort(function (a, b) { return b.humans.length - a.humans.length; }).forEach(function (r) {
        var who = r.humans.length ? r.humans.join(', ') : 'Only bots';
        box.appendChild(h('div', { class: 'cr', style: 'display:flex;gap:14px;align-items:center;flex-wrap:wrap' }, [
          h('div', { style: 'flex:1;min-width:220px' }, [
            h('div', { class: 'cr-h', style: 'margin-bottom:4px' }, [h('b', { text: (GN[r.game] || r.game) + ' · match #' + r.id }), h('span', { class: 'cr-pill', text: mmss(r.elapsed) + ' in' }), r.kind === 'private' ? h('span', { class: 'cr-pill warn', text: 'Private room' }) : null, r.watchers ? h('span', { class: 'cr-pill', text: r.watchers + ' watching' }) : null]),
            h('div', { class: 'hint', text: who + (r.bots ? ' · ' + r.bots + ' bot' + (r.bots === 1 ? '' : 's') : '') })
          ]),
          h('a', { class: 'btn sm primary', href: '/arcade/bedwars/index.html#watch=' + r.id, target: '_blank', rel: 'noopener' }, [Hub.icon('eye'), 'Watch'])
        ]));
      });
    }
    q.addEventListener('input', paint);
    function load() { post({ action: 'rooms.watchlist' }).then(function (r) { if (!host.isConnected) return; if (r && r.ok) { last = r.rooms; paint(); } }); }
    load(); var t = setInterval(function () { if (!host.isConnected) { clearInterval(t); return; } if (!document.hidden) load(); }, 4000);
  };

  // ---------- Tournaments ----------
  P.tourneys = function (host) {
    css();
    var field = K.field, inp = K.inp;
    function sel(opts, val) { var x = h('select', { class: 'input' }); opts.forEach(function (o) { x.appendChild(h('option', { value: o[0], text: o[1] })); }); x.value = String(val); return x; }
    function localInput(ts) { var d = new Date(ts - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); }
    var name = inp('Weekend Bedwars Cup'), game = sel([['bw', 'Bedwars 1v1 (knockout bracket)'], ['traitor', 'Starship Traitor (3 rounds, points)']], 'bw'), size = sel([['4', '4 players'], ['8', '8 players'], ['16', '16 players'], ['32', '32 players']], '16');
    var at = inp('', { type: 'datetime-local' }); at.value = localInput(Date.now() + 60 * 60000);
    var p1 = inp('', { type: 'number', value: 250000 }), p2 = inp('', { type: 'number', value: 100000 }), p3 = inp('', { type: 'number', value: 50000 });
    game.addEventListener('change', function () { if (game.value === 'traitor') { size.innerHTML = ''; [['4', '4 players'], ['6', '6 players'], ['8', '8 players']].forEach(function (o) { size.appendChild(h('option', { value: o[0], text: o[1] })); }); size.value = '8'; } else { size.innerHTML = ''; [['4', '4 players'], ['8', '8 players'], ['16', '16 players'], ['32', '32 players']].forEach(function (o) { size.appendChild(h('option', { value: o[0], text: o[1] })); }); size.value = '16'; } });
    var list = h('div');
    host.appendChild(card('Create a tournament', 'Players sign up on the Tournaments page (it also shows on Home). At the start time it runs by itself: matches open, missing players lose after 4 minutes, and prizes are paid at the end. To run one every weekend, use the Scheduler and pick “Tournament”.', [
      h('div', { class: 'adm-row wrap' }, [h('div', { style: 'flex:2;min-width:220px' }, field('Name', name)), h('div', { style: 'flex:2;min-width:220px' }, field('Game', game)), h('div', { style: 'flex:1;min-width:140px' }, field('Size', size)), h('div', { style: 'flex:1.4;min-width:200px' }, field('Starts', at))]),
      h('div', { class: 'adm-row wrap' }, [h('div', { style: 'flex:1;min-width:140px' }, field('1st place prize', p1)), h('div', { style: 'flex:1;min-width:140px' }, field('2nd place prize', p2)), h('div', { style: 'flex:1;min-width:140px' }, field('3rd place prize', p3))]),
      h('div', { class: 'adm-row' }, btn('Create tournament', function (b) { var ts = new Date(at.value).getTime(); K.busy(b, post({ action: 'tourney.create', name: name.value, game: game.value, size: +size.value, startAt: ts, prizes: [+p1.value, +p2.value, +p3.value] })).then(function (r) { if (r && r.ok) { Hub.toast('Tournament created. Sign-ups are open.'); load(); } else Hub.toast((r && r.message) || 'Could not create it.', { bad: true }); }); }, { primary: true }))
    ]));
    host.appendChild(card('Tournaments', '', list));
    var ST = { signup: 'Sign-ups open', live: 'Live', done: 'Finished', cancelled: 'Cancelled' };
    function load() {
      post({ action: 'tourney.list' }).then(function (r) {
        Hub.clear(list); if (!r || !r.ok) { list.appendChild(empty('Could not load tournaments.')); return; }
        if (!r.tourneys.length) { list.appendChild(empty('No tournaments yet.')); return; }
        r.tourneys.forEach(function (t) {
          var acts = h('div', { class: 'cr-acts', style: 'margin-top:0' }, [h('a', { class: 'btn sm', href: '#/tournaments', text: 'Open page' })]);
          if (t.status === 'signup') acts.appendChild(btn('Start now', function (b) { K.busy(b, post({ action: 'tourney.start', id: t.id })).then(load); }));
          if (t.status === 'signup' || t.status === 'live') acts.appendChild(btn('Cancel', function (b) { K.confirmBox('Cancel ' + t.name + '?', 'Matches close and nobody is paid. Players are told.', 'Cancel tournament').then(function (ok) { if (ok) K.busy(b, post({ action: 'tourney.cancel', id: t.id })).then(load); }); }, { danger: true }));
          list.appendChild(h('div', { class: 'cr', style: 'display:flex;gap:14px;align-items:center;flex-wrap:wrap' }, [h('div', { style: 'flex:1;min-width:220px' }, [h('div', { class: 'cr-h', style: 'margin-bottom:4px' }, [h('b', { text: t.name }), h('span', { class: 'cr-pill' + (t.status === 'live' ? ' bad' : t.status === 'signup' ? ' warn' : '') , text: ST[t.status] || t.status })]), h('div', { class: 'hint', text: (t.game === 'traitor' ? 'Starship Traitor' : 'Bedwars 1v1') + ' · ' + t.players + ' / ' + t.size + ' players · starts ' + new Date(t.startAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ' · prizes ' + t.prizes.join(' / ') })]), acts]));
        });
      });
    }
    load();
  };
})();
