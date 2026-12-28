/* Tournaments in the hub: the #/tournaments page (sign up, the live bracket or standings, your match, watch live
   matches, results) and a Home card while one is open or running. Server: tournaments.js (/api/tourneys). */
(function () {
  var Hub = window.Hub; if (!Hub) return;
  var h = Hub.h, icon = Hub.icon;
  function num(n) { return Hub.num ? Hub.num(n) : String(n); }
  function when(ts) { return new Date(ts).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function left(ms) { if (ms <= 0) return 'now'; var d = Math.floor(ms / 86400000), hh = Math.floor(ms % 86400000 / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000); return d ? d + 'd ' + hh + 'h' : hh ? hh + 'h ' + m + 'm' : m ? m + 'm ' + s + 's' : s + 's'; }
  function css() {
    if (document.getElementById('hubTourCss')) return;
    var s = document.createElement('style'); s.id = 'hubTourCss';
    s.textContent = [
      '.tr-card{border-radius:20px;background:var(--glass);box-shadow:var(--glass-edge);padding:20px;margin-bottom:18px;min-width:0}',
      '.tr-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start;flex-wrap:wrap}.tr-head h2{margin:0 0 4px;font-size:24px;line-height:1.2}.tr-head p{margin:0;color:var(--text2)}',
      '.tr-pills{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.tr-pill{padding:4px 10px;border-radius:999px;background:var(--surface3);font-size:13px;font-weight:600}',
      '.tr-pill.live{background:#dc2626;color:#fff}.tr-pill.open{background:#1d4ed8;color:#fff}.tr-pill.done{background:#14532d;color:#bbf7d0}',
      '.tr-cta{display:flex;flex-direction:column;align-items:flex-end;gap:8px}.tr-cta .big{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums}.tr-cta small{color:var(--text3)}',
      '.tr-mine{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-top:16px;padding:14px 16px;border-radius:16px;background:color-mix(in srgb,#f5b301 16%,transparent);box-shadow:0 0 0 1px color-mix(in srgb,#f5b301 50%,transparent)}',
      '.tr-mine b{font-size:16px}', '.tr-mine .btn{flex:none}',
      '.tr-bracket{display:flex;gap:22px;overflow-x:auto;padding:16px 2px 6px;margin-top:6px}',
      '.tr-col{display:flex;flex-direction:column;justify-content:space-around;gap:12px;min-width:200px;flex:none}.tr-col h4{margin:0 0 4px;color:var(--text3);font-size:13px;font-weight:600}',
      '.tr-m{border-radius:12px;background:var(--surface2);box-shadow:0 0 0 1px var(--stroke);overflow:hidden;font-size:14px}.tr-m.mine{box-shadow:0 0 0 2px #f5b301}',
      '.tr-m .p{display:flex;justify-content:space-between;gap:8px;padding:7px 10px;border-bottom:1px solid var(--stroke)}.tr-m .p:last-of-type{border-bottom:0}',
      '.tr-m .p.w{font-weight:800;color:#fff;background:color-mix(in srgb,var(--ok) 16%,transparent)}.tr-m .p.l{color:var(--text3);text-decoration:line-through}.tr-m .p.tbd{color:var(--text3);font-style:italic}',
      '.tr-m .ft{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;background:rgba(0,0,0,.18);font-size:12px;color:var(--text3)}.tr-m .ft a{color:#fca5a5;font-weight:700;text-decoration:none}.tr-m .ft .lv{color:#f87171;font-weight:800}',
      '.tr-tbl{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}.tr-tbl th{text-align:left;color:var(--text3);font-weight:600;padding:6px 8px;border-bottom:1px solid var(--stroke)}.tr-tbl td{padding:8px;border-bottom:1px solid var(--stroke);font-variant-numeric:tabular-nums}.tr-tbl tr.me td{background:color-mix(in srgb,#f5b301 12%,transparent)}',
      '.tr-res{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}.tr-res div{padding:10px 14px;border-radius:14px;background:var(--surface2);min-width:150px}.tr-res b{display:block;font-size:16px}.tr-res span{color:var(--text3);font-size:13px}',
      '.tr-res .p1{background:color-mix(in srgb,#f5b301 22%,transparent)}',
      '.tr-players{margin-top:12px;color:var(--text2);font-size:14px}.tr-players b{color:var(--text)}',
      '.tr-empty{display:flex;gap:14px;align-items:center;padding:18px;border-radius:16px;background:var(--surface);box-shadow:0 0 0 1px var(--stroke);color:var(--text2)}',
    ].join('');
    document.head.appendChild(s);
  }
  function load() { return Hub.api('/api/tourneys').then(function (r) { return r && r.ok ? r.tourneys : null; }, function () { return null; }); }
  function act(t, what, after) {
    if (Hub.me.kind !== 'user') { Hub.toast('Sign in to enter tournaments.'); return; }
    Hub.api('/api/tourneys/' + t.id + '/' + what, { body: {} }).then(function (r) { if (r && r.ok) { Hub.toast(what === 'signup' ? (r.already ? 'You’re already in' : 'You’re in! We’ll tell you when your match is ready.') : 'You left the tournament'); after(); } else Hub.toast((r && r.message) || 'That didn’t work.'); });
  }
  function roundName(t, ri) { var n = t.rounds.length; if (t.format === 'points') return 'Round ' + (ri + 1); if (ri === n - 1) return 'Final'; if (ri === n - 2) return 'Semifinals'; if (ri === n - 3) return 'Quarterfinals'; return 'Round ' + (ri + 1); }
  function playLink(code) { return '/arcade/bedwars/index.html?room=' + encodeURIComponent(code); }

  function card(t, refresh) {
    var status = t.status === 'signup' ? h('span', { class: 'tr-pill open', text: 'Sign-ups open' }) : t.status === 'live' ? h('span', { class: 'tr-pill live', text: 'Live now' }) : t.status === 'done' ? h('span', { class: 'tr-pill done', text: 'Finished' }) : h('span', { class: 'tr-pill', text: 'Cancelled' });
    var pills = h('div', { class: 'tr-pills' }, [status, h('span', { class: 'tr-pill', text: t.gameName }), h('span', { class: 'tr-pill', text: t.players.length + ' / ' + t.size + ' players' }), h('span', { class: 'tr-pill', text: 'Prizes ' + t.prizes.filter(Boolean).map(num).join(' · ') })]);
    var cta = h('div', { class: 'tr-cta' });
    if (t.status === 'signup') {
      var cd = h('div', { class: 'big', text: left(t.startAt - Date.now()) });
      cta.appendChild(h('small', { text: 'Starts ' + when(t.startAt) })); cta.appendChild(cd);
      var tick = setInterval(function () { if (!cd.isConnected) { clearInterval(tick); return; } cd.textContent = left(t.startAt - Date.now()); if (t.startAt - Date.now() < -3000) { clearInterval(tick); refresh(); } }, 1000);
      cta.appendChild(t.signedUp ? h('button', { class: 'btn', type: 'button', onclick: function () { act(t, 'leave', refresh); } }, 'Leave') : h('button', { class: 'btn primary', type: 'button', disabled: t.players.length >= t.size ? '' : null, onclick: function () { act(t, 'signup', refresh); } }, [icon('trophy'), t.players.length >= t.size ? 'Full' : 'Sign up']));
    }
    var desc = t.format === 'points' ? 'Three rounds of Starship Traitor with everyone in the same game. Win 3 points, survive 1, and 1 for every 3 tasks.' : 'Knockout bracket of 1v1 Bedwars. Win to move on. Miss your match for 4 minutes and you’re out.';
    var c = h('section', { class: 'tr-card' }, [h('div', { class: 'tr-head' }, [h('div', { style: 'min-width:0;flex:1' }, [h('h2', { text: t.name }), h('p', { text: desc }), pills]), cta])]);
    if (t.note) c.appendChild(h('p', { class: 'hint', style: 'margin-top:12px', text: t.note }));
    // your match
    var mine = null; t.rounds.forEach(function (rd, ri) { rd.forEach(function (m) { if (m.code) mine = { m: m, ri: ri }; }); });
    if (mine && t.status === 'live') {
      var mleft = h('span', { text: '' }), iv = setInterval(function () { if (!mleft.isConnected) { clearInterval(iv); return; } mleft.textContent = 'Join within ' + left(mine.m.deadline - Date.now()); }, 1000);
      c.appendChild(h('div', { class: 'tr-mine' }, [h('div', {}, [h('b', { text: 'Your match is ready: ' + roundName(t, mine.ri) + (t.format === 'bracket' ? ', ' + mine.m.a + ' vs ' + mine.m.b : '') }), h('div', { class: 'hint' }, mleft)]), h('a', { class: 'btn primary', href: playLink(mine.m.code) }, [icon('play'), 'Play my match'])]));
    }
    if (t.results && t.results.length) c.appendChild(h('div', { class: 'tr-res' }, t.results.map(function (r) { return h('div', { class: 'p' + r.place }, [h('span', { text: ['1st', '2nd', '3rd'][r.place - 1] + ' place' }), h('b', { text: r.name }), r.prize ? h('span', { text: num(r.prize) + ' Scrolls' }) : null]); })));
    if (t.format === 'bracket' && t.rounds.length) {
      var br = h('div', { class: 'tr-bracket', role: 'region', 'aria-label': 'Bracket' });
      t.rounds.forEach(function (rd, ri) {
        var col = h('div', { class: 'tr-col' }, h('h4', { text: roundName(t, ri) }));
        rd.forEach(function (m) {
          function row(n) { var done = m.state === 'done'; var cls = n === '' ? 'tbd' : n === null ? 'tbd' : done && m.w ? (m.w === n ? 'w' : 'l') : ''; return h('div', { class: 'p ' + cls }, [h('span', { text: n === '' ? 'Waiting…' : n === null ? 'Bye' : n }), done && m.w === n && n ? icon('check') : null]); }
          var ft = m.state === 'live' ? h('div', { class: 'ft' }, [h('span', { class: 'lv', text: '● Live' }), m.room ? h('a', { href: '/arcade/bedwars/index.html#twatch=' + m.room, target: '_blank', rel: 'noopener' }, 'Watch') : null]) : m.state === 'ready' ? h('div', { class: 'ft' }, h('span', { text: 'Waiting for players' })) : m.forfeit ? h('div', { class: 'ft' }, h('span', { text: 'No-show' })) : m.note ? h('div', { class: 'ft' }, h('span', { text: m.note })) : null;
          col.appendChild(h('div', { class: 'tr-m' + (m.mine ? ' mine' : '') }, [row(m.a), row(m.b), ft]));
        });
        br.appendChild(col);
      });
      c.appendChild(br);
    }
    if (t.format === 'points' && t.standings) {
      var rounds = h('div', { class: 'tr-pills' }, t.rounds.map(function (rd, ri) { var m = rd[0]; var txt = roundName(t, ri) + ': ' + (m.state === 'done' ? (m.skipped ? 'skipped' : 'done') : m.state === 'live' ? 'live' : m.state === 'ready' ? 'waiting for players' : 'up next'); var p = h('span', { class: 'tr-pill' + (m.state === 'live' ? ' live' : ''), text: txt }); return m.state === 'live' && m.room ? h('a', { href: '/arcade/bedwars/index.html#twatch=' + m.room, target: '_blank', rel: 'noopener', style: 'text-decoration:none;color:inherit' }, [p]) : p; }));
      c.appendChild(rounds);
      var tb = h('table', { class: 'tr-tbl' }, [h('thead', {}, h('tr', {}, ['Player', 'Points', 'Wins', 'Survived', 'Tasks'].map(function (x) { return h('th', { scope: 'col', text: x }); }))), h('tbody', {}, t.standings.map(function (p, i) { return h('tr', { class: p.me ? 'me' : '' }, [h('td', { text: (i + 1) + '. ' + p.name }), h('td', { text: String(p.pts) }), h('td', { text: String(p.wins) }), h('td', { text: String(p.surv) }), h('td', { text: String(p.tasks) })]); }))]);
      c.appendChild(h('div', { style: 'overflow-x:auto' }, tb));
    }
    if (t.status === 'signup') c.appendChild(h('p', { class: 'tr-players' }, t.players.length ? [h('b', { text: 'Signed up: ' }), document.createTextNode(t.players.map(function (p) { return p.name; }).join(', '))] : [document.createTextNode('Nobody has signed up yet. Be the first!')]));
    return c;
  }

  Hub.views.tournaments = function () {
    css();
    var v = h('div', { class: 'page' }), box = h('div');
    v.appendChild(h('div', { class: 'sec-h', style: 'margin-bottom:12px' }, h('h1', { style: 'margin:0;font-size:30px', text: 'Tournaments' })));
    v.appendChild(box);
    function paint() {
      load().then(function (list) {
        if (!box.isConnected && box.parentNode) return;
        Hub.clear(box);
        if (!list) { box.appendChild(h('div', { class: 'tr-empty' }, [icon('circle-alert'), 'Tournaments could not load right now.'])); return; }
        if (!list.length) { box.appendChild(h('div', { class: 'tr-empty' }, [icon('trophy'), 'No tournaments yet. When staff open one, it shows up here and on Home.'])); return; }
        list.forEach(function (t) { box.appendChild(card(t, paint)); });
      });
    }
    paint();
    var iv = setInterval(function () { if (!v.isConnected) { clearInterval(iv); return; } if (!document.hidden) paint(); }, 10000);
    return v;
  };

  // Home: a card while a tournament is open or live
  Hub.homeExtra = Hub.homeExtra || [];
  Hub.homeExtra.unshift({ id: 'tourney', label: 'Tournaments', build: function () {
    css(); var sec = h('section', { class: 'sec' }); sec.hidden = true;
    load().then(function (list) {
      var t = (list || []).filter(function (x) { return x.status === 'live' || x.status === 'signup'; })[0]; if (!t) return;
      sec.hidden = false;
      sec.appendChild(h('div', { class: 'sec-h' }, [h('h2', { text: t.status === 'live' ? 'Tournament live now' : 'Tournament coming up' }), h('a', { class: 'chev', href: '#/tournaments', 'aria-label': 'Open tournaments' }, icon('chevron-right'))]));
      var c = card(t, function () { Hub.render(true); }); c.style.marginTop = '10px'; sec.appendChild(c);
    });
    return sec;
  } });
})();
