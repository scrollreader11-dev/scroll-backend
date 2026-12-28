/* Clips in the hub: the "Best of the week" row on Home, the Clips page (#/clips), the clip player
   with likes, and a notification when one of your clips places in a week.
   Server: clips.js (/api/clips/top, /api/clips/<id>/like, /api/clips/<id>/play). */
(function () {
  var Hub = window.Hub; if (!Hub) return;
  var h = Hub.h, icon = Hub.icon;
  var data = null, loading = null;
  function load(force) {
    if (loading && !force) return loading;
    loading = Hub.api('/api/clips/top').then(function (r) { if (r && r.ok) { data = r; Hub.emit && Hub.emit('notifs'); } return data; }, function () { return data; });
    return loading;
  }
  function num(n) { return Hub.num ? Hub.num(n) : String(n); }
  function plays(n) { return num(n) + (n === 1 ? ' play' : ' plays'); }
  function ago(ts) { var a = Hub.ago(ts); return a === 'now' ? 'just now' : a + ' ago'; }
  function left(ms) { var d = Math.floor(ms / 86400000), hh = Math.floor(ms % 86400000 / 3600000); return d > 0 ? d + 'd ' + hh + 'h' : hh > 0 ? hh + 'h ' + Math.floor(ms % 3600000 / 60000) + 'm' : Math.max(1, Math.floor(ms / 60000)) + 'm'; }
  function css() {
    if (document.getElementById('hubClipsCss')) return;
    var s = document.createElement('style'); s.id = 'hubClipsCss';
    s.textContent = [
      '.clp-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(240px,300px);gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 12px;scrollbar-width:thin}',
      '.clp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}',
      '.clp{position:relative;display:flex;flex-direction:column;gap:8px;scroll-snap-align:start;border:0;padding:0;background:none;color:var(--text);text-align:left;cursor:pointer;font:inherit;min-width:0}',
      '.clp .clp-th{position:relative;aspect-ratio:16/9;border-radius:14px;overflow:hidden;background:linear-gradient(135deg,#13234a,#0a1224);box-shadow:0 0 0 1px var(--stroke)}',
      '.clp .clp-th img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s var(--ease)}',
      '.clp:hover .clp-th img,.clp:focus-visible .clp-th img{transform:scale(1.04)}', '.clp:focus-visible{outline:none}.clp:focus-visible .clp-th{box-shadow:0 0 0 3px var(--blue-hi)}',
      '.clp .clp-pl{position:absolute;inset:0;display:grid;place-items:center;opacity:.0;transition:opacity .2s;background:rgba(3,6,13,.25)}.clp:hover .clp-pl,.clp:focus-visible .clp-pl{opacity:1}',
      '.clp .clp-pl span{width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.92);color:#0a1224}',
      '.clp .clp-rk{position:absolute;left:8px;top:8px;min-width:30px;height:30px;padding:0 8px;border-radius:10px;display:grid;place-items:center;font-weight:800;font-size:15px;background:rgba(3,6,13,.72);color:#fff;backdrop-filter:blur(6px)}',
      '.clp .clp-rk.r1{background:#f5b301;color:#2a1a00}.clp .clp-rk.r2{background:#cfd8e6;color:#1b2333}.clp .clp-rk.r3{background:#d38b4f;color:#2a1405}',
      '.clp .clp-du{position:absolute;right:8px;bottom:8px;padding:2px 7px;border-radius:7px;background:rgba(3,6,13,.75);font-size:12px;font-weight:700}',
      '.clp b{font-size:15px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.clp small{color:var(--text3);font-size:13px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}', '.clp small .lk{color:#ff7a9a;font-weight:700}',
      '.clp-empty{display:flex;gap:14px;align-items:center;padding:18px;border-radius:16px;background:var(--surface);box-shadow:0 0 0 1px var(--stroke);color:var(--text2)}',
      '.clp-empty svg{flex:none;width:28px;height:28px;color:var(--blue-hi)}',
      '.clp-hero{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:20px;align-items:stretch;margin-bottom:28px}',
      '@media (max-width:860px){.clp-hero{grid-template-columns:1fr}}',
      '.clp-card{border-radius:20px;background:var(--glass);box-shadow:var(--glass-edge);padding:20px;min-width:0}',
      '.clp-card h1{margin:0 0 6px;font-size:28px;line-height:1.15}.clp-card p{margin:0;color:var(--text2)}',
      '.clp-stat{display:flex;gap:22px;flex-wrap:wrap;margin-top:16px}.clp-stat div{display:flex;flex-direction:column}.clp-stat b{font-size:22px}.clp-stat span{color:var(--text3);font-size:13px}',
      '.clp-win{display:flex;flex-direction:column;gap:10px}.clp-win .lbl{color:#f5b301;font-weight:800;font-size:13px;display:flex;gap:6px;align-items:center}',
      '.clp-past{display:flex;flex-direction:column;gap:8px}.clp-past a,.clp-past button{display:flex;gap:12px;align-items:center;padding:8px;border-radius:12px;background:var(--surface);box-shadow:0 0 0 1px var(--stroke);color:var(--text);text-decoration:none;border:0;font:inherit;text-align:left;cursor:pointer;width:100%}',
      '.clp-past img{width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;flex:none;background:#0a1224}.clp-past span{display:flex;flex-direction:column;min-width:0}.clp-past small{color:var(--text3)}',
      '.clpm{display:flex;flex-direction:column;gap:14px}.clpm video{width:100%;max-height:62vh;border-radius:14px;background:#000;display:block}',
      '.clpm .mt{display:flex;justify-content:space-between;gap:14px;align-items:center;flex-wrap:wrap}.clpm h3{margin:0;font-size:20px}.clpm p{margin:2px 0 0;color:var(--text3);font-size:14px}',
      '.clpm .act{display:flex;gap:8px;flex-wrap:wrap}', '.clp-like[aria-pressed=true]{background:#e11d48!important;color:#fff!important;box-shadow:none!important}',
    ].join('');
    document.head.appendChild(s);
  }
  function thumb(c) { return c.thumb ? h('img', { src: c.thumb, alt: '', loading: 'lazy' }) : h('div', { style: 'width:100%;height:100%;display:grid;place-items:center;color:var(--text3)' }, icon('video')); }
  function card(c, rank) {
    var b = h('button', { class: 'clp', type: 'button', 'aria-label': 'Play ' + c.title + ' by ' + c.by }, [
      h('div', { class: 'clp-th' }, [thumb(c), rank ? h('span', { class: 'clp-rk' + (rank <= 3 ? ' r' + rank : ''), text: '#' + rank }) : null, h('span', { class: 'clp-du', text: c.secs + 's' }), h('div', { class: 'clp-pl' }, h('span', {}, icon('play')))]),
      h('b', { text: c.title }),
      h('small', {}, [h('span', { text: c.by + ' · ' + c.gameName }), h('span', { class: 'lk', 'data-likes': c.id, text: '♥ ' + num(c.likes) }), h('span', { 'data-plays': c.id, text: plays(c.views) })])
    ]);
    b.addEventListener('click', function () { openClip(c); });
    return b;
  }
  function paintCounts(c) {
    document.querySelectorAll('[data-likes="' + c.id + '"]').forEach(function (e) { e.textContent = '♥ ' + num(c.likes); });
    document.querySelectorAll('[data-plays="' + c.id + '"]').forEach(function (e) { e.textContent = plays(c.views); });
  }
  function openClip(c) {
    css();
    var vid = h('video', { src: c.video, controls: '', autoplay: '', playsinline: '', loop: '', muted: '' });
    if (c.thumb) vid.setAttribute('poster', c.thumb);
    vid.muted = true;
    var counted = false;
    vid.addEventListener('playing', function () { if (counted) return; counted = true; Hub.api('/api/clips/' + c.id + '/play', { method: 'POST', body: {} }).then(function (r) { if (r && r.ok) { c.views = r.views; paintCounts(c); } }); });
    var like = h('button', { class: 'btn clp-like', type: 'button', 'aria-pressed': c.liked ? 'true' : 'false' }, [icon('heart'), h('span', { text: num(c.likes) })]);
    if (c.mine) { like.disabled = true; like.title = 'This is your clip'; }
    like.addEventListener('click', function () {
      if (Hub.me.kind !== 'user') { Hub.toast('Sign in to like clips.'); return; }
      like.disabled = true;
      Hub.api('/api/clips/' + c.id + '/like', { method: 'POST', body: {} }).then(function (r) {
        like.disabled = false;
        if (r && r.ok) { c.liked = r.liked; c.likes = r.likes; like.setAttribute('aria-pressed', r.liked ? 'true' : 'false'); like.lastChild.textContent = num(r.likes); paintCounts(c); }
        else Hub.toast((r && r.message) || 'Could not like that clip.');
      });
    });
    var copy = h('button', { class: 'btn', type: 'button' }, [icon('link'), 'Copy link']);
    copy.addEventListener('click', function () { var u = location.origin + c.url; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { Hub.toast('Link copied'); }, function () { Hub.toast(u); }); });
    var box = h('div', { class: 'clpm' }, [vid, h('div', { class: 'mt' }, [h('div', { style: 'min-width:0' }, [h('h3', { text: c.title }), h('p', { text: c.by + ' · ' + c.gameName + ' · ' + ago(c.created) })]), h('div', { class: 'act' }, [like, copy, h('a', { class: 'btn', href: c.url, target: '_blank', rel: 'noopener' }, [icon('external-link'), 'Open'])])])]);
    Hub.modal(box, { label: c.title });
  }
  function emptyNote(text) { return h('div', { class: 'clp-empty' }, [icon('video'), h('span', { text: text })]); }

  // ---------- the Home row ----------
  function homeBlock() {
    css();
    var body = h('div', {}, emptyNote('Loading this week’s clips…'));
    var sec = h('section', { class: 'sec' }, [h('div', { class: 'sec-h' }, [h('h2', { text: 'Best of the week' }), h('a', { class: 'chev', href: '#/clips', 'aria-label': 'Show all clips' }, icon('chevron-right'))]), h('p', { class: 'sec-sub', text: 'The most liked clips since Monday. The winner gets 250,000 Scrolls.' }), body]);
    load(true).then(function (d) {
      Hub.clear(body);
      if (!d) { body.appendChild(emptyNote('Clips could not load right now.')); return; }
      var list = d.top.length ? d.top : [];
      if (!list.length) { body.appendChild(emptyNote('No clips yet this week. In any game, press F8 or the clip button to save your last 15 seconds and share it.')); return; }
      body.appendChild(h('div', { class: 'clp-row' }, list.map(function (c, k) { return card(c, k + 1); })));
    });
    return sec;
  }
  Hub.homeExtra = Hub.homeExtra || [];
  Hub.homeExtra.push({ id: 'clips', label: 'Best of the week', after: 'quests', build: homeBlock });

  // ---------- the Clips page ----------
  Hub.views.clips = function () {
    css();
    var v = h('div', { class: 'page' }), top = h('div'), fresh = h('div'), hero = h('div', { class: 'clp-hero' });
    v.appendChild(hero);
    v.appendChild(h('section', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: 'This week’s top clips' })), h('p', { class: 'sec-sub', text: 'Ranked by likes and plays. A like counts as much as 5 plays.' }), top]));
    v.appendChild(h('section', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: 'Newest clips' })), h('div', { style: 'height:10px' }), fresh]));
    hero.appendChild(emptyNote('Loading…'));
    load(true).then(function (d) {
      Hub.clear(hero);
      if (!d) { hero.appendChild(emptyNote('Clips could not load right now. Try again in a moment.')); return; }
      var all = d.top.reduce(function (n, c) { return n + c.likes; }, 0), pl = d.top.reduce(function (n, c) { return n + c.views; }, 0);
      hero.appendChild(h('div', { class: 'clp-card' }, [
        h('h1', { text: 'Clip of the Week' }),
        h('p', { text: 'Save your best 15 seconds in any game with F8 or the clip button, share it, and get likes. When the week ends on Monday, the top 3 clips win Scrolls.' }),
        h('div', { class: 'clp-stat' }, [
          h('div', {}, [h('b', { text: left(d.weekEnd - Date.now()) }), h('span', { text: 'left this week' })]),
          h('div', {}, [h('b', { text: num(d.top.length) }), h('span', { text: 'clips in the running' })]),
          h('div', {}, [h('b', { text: num(all) }), h('span', { text: 'likes so far' })]),
          h('div', {}, [h('b', { text: num(pl) }), h('span', { text: 'plays so far' })])
        ]),
        h('p', { style: 'margin-top:16px;font-size:14px', text: 'Prizes: 1st ' + num(d.prizes[0]) + ' · 2nd ' + num(d.prizes[1]) + ' · 3rd ' + num(d.prizes[2]) + ' Scrolls.' })
      ]));
      var last = d.winners[0], side = h('div', { class: 'clp-card clp-win' });
      if (last && last.places.length) {
        var w = last.places[0];
        side.appendChild(h('span', { class: 'lbl' }, [icon('trophy'), 'Last week’s winner']));
        var wc = { id: w.id, title: w.title, by: w.by, gameName: '', likes: w.likes, views: w.views, secs: 15, thumb: w.thumb ? '/clips/' + w.id + '.jpg' : '', video: '/clips/' + w.id + '.mp4', url: '/clip/' + w.id, created: last.end };
        var wcard = card(wc); wcard.querySelector('small').textContent = 'by ' + w.by + ' · won ' + num(w.prize) + ' Scrolls'; side.appendChild(wcard);
        if (d.winners.length > 1) {
          var past = h('div', { class: 'clp-past' });
          d.winners.slice(1, 5).forEach(function (wk) { var p = wk.places[0]; if (!p) return; var a = h('a', { href: '/clip/' + p.id, target: '_blank', rel: 'noopener' }, [p.thumb ? h('img', { src: '/clips/' + p.id + '.jpg', alt: '' }) : h('img', { alt: '' }), h('span', {}, [h('b', { text: p.title }), h('small', { text: p.by + ' · week of ' + new Date(wk.start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) })])]); past.appendChild(a); });
          side.appendChild(h('span', { class: 'lbl', style: 'margin-top:6px;color:var(--text2)' }, 'Earlier winners')); side.appendChild(past);
        }
      } else {
        side.appendChild(h('span', { class: 'lbl' }, [icon('trophy'), 'No winner yet']));
        side.appendChild(h('p', { text: 'The first Clip of the Week is picked when this week ends. Yours could be the first.' }));
      }
      hero.appendChild(side);
      Hub.clear(top); Hub.clear(fresh);
      top.appendChild(d.top.length ? h('div', { class: 'clp-grid' }, d.top.map(function (c, k) { return card(c, k + 1); })) : emptyNote('No clips yet this week. Press F8 in any game to save one.'));
      fresh.appendChild(d.recent.length ? h('div', { class: 'clp-grid' }, d.recent.map(function (c) { return card(c); })) : emptyNote('Nobody has shared a clip yet.'));
    });
    return v;
  };

  // ---------- notification when your clip places ----------
  var baseNotifs = Hub.notifs;
  if (baseNotifs) Hub.notifs = function () {
    var out = baseNotifs.apply(this, arguments);
    try {
      if (data && Hub.me && Hub.me.kind === 'user' && data.winners[0]) {
        var wk = data.winners[0], PL = ['won Clip of the Week', 'placed 2nd this week', 'placed 3rd this week'];
        wk.places.forEach(function (p, k) {
          if (p.by !== Hub.me.username) return;
          var id = 'clipwin:' + wk.start + ':' + p.id, ns = Hub.notifState ? Hub.notifState(id) : { seen: false, dismissed: false }; if (ns.dismissed) return;
          out.unshift({ id: id, type: 'clipwin', icon: 'trophy', hrefLabel: 'See clips', title: 'Your clip ' + PL[k] + '!', body: '“' + p.title + '” earned ' + num(p.prize) + ' Scrolls.', ts: wk.end, unread: !ns.seen, href: '#/clips' });
        });
      }
    } catch (e) {}
    return out;
  };
  setTimeout(function () { load(); }, 4000);
})();
