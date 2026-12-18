/* ScrollHub Hub: admin panels for sitewide news, mod applications and browser error reports. The server checks the role on every call. */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.adminKit) return;
  var K = Hub.adminKit, P = K.PANES, h = Hub.h, icon = Hub.icon, card = K.card, btn = K.btn, inp = K.inp, field = K.field, post = K.post, toastErr = K.toastErr, confirmBox = K.confirmBox, empty = K.empty, loading = K.loading;
  function alive(host) { return document.body.contains(host); }
  function when(ms) { return new Date(ms).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  K.TABS.push(['news', 'News and updates', 'megaphone', 1, 'Messaging', 'news post update changelog whats new announce patch notes']);
  K.TABS.push(['apps', 'Mod applications', 'user-plus', 1, 'People', 'apply applicants mod moderator recruit applications accept deny']);
  K.TABS.push(['appeals', 'Appeals and AutoMod', 'shield', 1, 'People', 'appeal appeals automod flagged slur banned muted bad word punishment']);
  K.TABS.push(['anticheat', 'Anti-cheat', 'shield', 0, 'People', 'anticheat anti cheat hack hacker speed hack teleport invisible lag switch kick game ban evader alt alts new account evasion']);
  K.TABS.push(['words', 'Word filter and spam', 'message-square', 0, 'People', 'bad words swear slur filter blocked allow list chat words automod spam spamming flood slow mode mute']);
  K.TABS.push(['reveal', 'New Casino Reveal', 'sparkles', 1, 'Economy', 'new casino reveal launch switch timed event countdown v2 release unveil']);
  K.TABS.push(['errors', 'Browser errors', 'triangle-alert', 0, 'Monitor', 'errors bugs crashes javascript exceptions broken report']);
  if (K.ACT) { K.ACT.news = ['news']; K.ACT.apps = ['apps']; K.ACT.errors = ['errors']; K.ACT.appeals = ['flags']; K.ACT.anticheat = ['ac', 'evade']; K.ACT.words = ['words', 'spam']; K.ACT.reveal = ['reveal']; }

  // ---------- News ----------
  P.news = function (host) {
    var box = h('div');
    var title = inp('Short title', { }), text = h('textarea', { class: 'input', maxlength: '600', rows: '3', placeholder: 'What changed, in a sentence or two.', 'aria-label': 'Details' }), tag = h('select', { class: 'input', 'aria-label': 'Kind' }, [['new', 'New'], ['fix', 'Fixed'], ['event', 'Event'], ['info', 'Info']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    var pin = Hub.toggle('Pin to the top', '', false, function () {}), editId = '', linkLabel = inp('Button text, like Become a mod'), linkUrl = inp('Link: #/apply or https://...');
    var save = btn('Post', function (b) {
      if (title.value.trim().length < 3) { Hub.toast('Give it a title', { bad: true }); return; }
      K.busy(b, post({ action: 'news.save', id: editId, title: title.value, body: text.value, tag: tag.value, pin: pin.getAttribute('aria-checked') === 'true', linkLabel: linkLabel.value, linkUrl: linkUrl.value })).then(function (r) {
        if (r && r.ok) { Hub.toast(editId ? 'Saved' : 'Posted'); editId = ''; title.value = ''; text.value = ''; linkLabel.value = ''; linkUrl.value = ''; save.lastChild.textContent = 'Post'; Hub.loadNews && Hub.loadNews(true); load(); } else toastErr(r);
      });
    }, { primary: true, icon: 'send' });
    host.appendChild(card('Write a news post', 'Shows on the What\'s New page for everyone, and on the board in the casino lobby. The bell dot appears for players who have not read it.', [field('Title', title), field('Details', text), h('div', { class: 'adm-row wrap' }, [h('div', { style: 'flex:1;min-width:160px' }, field('Button text (optional)', linkLabel)), h('div', { style: 'flex:1;min-width:160px' }, field('Button link (optional)', linkUrl))]), h('div', { class: 'adm-row wrap', style: 'margin-top:10px' }, [h('div', { style: 'flex:1;min-width:140px' }, field('Kind', tag)), pin]), h('div', { class: 'adm-row', style: 'margin-top:12px' }, [save])]));
    host.appendChild(card('Posts', 'Newest first. Edit or remove any post.', box));
    function load() {
      Hub.clear(box); box.appendChild(loading());
      Hub.api('/api/news').then(function (r) {
        if (!alive(host)) return; Hub.clear(box); var l = (r && r.news) || [];
        if (!l.length) { box.appendChild(empty('No posts yet.')); return; }
        l.forEach(function (n) {
          box.appendChild(h('div', { class: 'adm-sub', style: 'padding:10px 0;border-top:1px solid var(--line,rgba(255,255,255,.08))' }, [
            h('div', { class: 'adm-row wrap', style: 'gap:8px' }, [h('b', { text: n.title }), h('span', { class: 'hint', text: (n.pin ? 'Pinned · ' : '') + n.tag + ' · ' + when(n.ts) }), h('span', { style: 'flex:1' }),
              btn('Edit', function () { editId = n.id; title.value = n.title; text.value = n.body; tag.value = n.tag; linkLabel.value = n.link ? n.link.label : ''; linkUrl.value = n.link ? n.link.url : ''; pin.setAttribute('aria-checked', n.pin ? 'true' : 'false'); save.lastChild.textContent = 'Save changes'; title.focus(); window.scrollTo && document.getElementById('scroll') && (document.getElementById('scroll').scrollTop = 0); }, { ghost: true, icon: 'pencil' }),
              btn('Remove', function () { confirmBox('Remove this post?', n.title, 'Remove').then(function (ok) { if (ok) post({ action: 'news.delete', id: n.id }).then(function (x) { x && x.ok ? (Hub.toast('Removed'), Hub.loadNews && Hub.loadNews(true), load()) : toastErr(x); }); }); }, { ghost: true, icon: 'trash-2' })]),
            n.body ? h('p', { class: 'hint', style: 'margin:4px 0 0', text: n.body }) : null]));
        });
      });
    }
    load();
  };

  // ---------- Anti-cheat ----------
  function selBox(opts, val) { var s = h('select', { class: 'input' }); opts.forEach(function (o) { s.appendChild(h('option', { value: o[0], text: o[1] })); }); s.value = val; return s; }
  function ago(ms) { var s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : Math.round(s / 3600) + 'h ago'; }
  var KIND = { speed: 'Speed hack', teleport: 'Teleport', lag: 'Lag switch', flood: 'Flooding', invalid: 'Broken data', manual: 'Staff action', settings: 'Settings', unban: 'Unban' };
  P.anticheat = function (host) {
    var body = h('div'); host.appendChild(body); var tab = 'live', timer = 0, isTop = Hub.me && (Hub.me.role === 'owner' || Hub.me.role === 'coowner');
    function stat(n, label, tone) { return h('div', { class: 'adm-card', style: 'padding:14px 16px;flex:1 1 140px;min-width:0' }, [h('div', { style: 'font-size:26px;font-weight:800;color:' + (tone || 'inherit'), text: String(n) }), h('div', { class: 'hint', text: label })]); }
    function paint(r, ev) {
      if (!alive(host)) { clearInterval(timer); return; }
      Hub.clear(body);
      if (!r || !r.ok) { body.appendChild(empty('Could not load anti-cheat.')); return; }
      var S = r.settings;
      body.appendChild(h('div', { class: 'adm-row wrap', style: 'gap:10px;margin-bottom:12px' }, [
        stat(S.enabled ? (S.logOnly ? 'Test mode' : 'On') : 'Off', 'Anti-cheat', S.enabled ? (S.logOnly ? '#f5b84b' : '#53d18a') : '#ff6b81'),
        stat(r.stats.watching, 'Players watched now'), stat(r.stats.flagged, 'Flagged today', '#f5b84b'), stat(r.stats.kicked, 'Kicked today', '#ff9f43'), stat(r.stats.banned, 'Banned today', '#ff6b81')]));
      var tabs = h('div', { class: 'adm-row wrap', style: 'gap:6px;margin:0 0 12px' });
      [['live', 'Live players'], ['bans', 'Game bans (' + r.bans.length + ')'], ['evade', 'Ban evasion'], ['log', 'Detections log'], ['settings', 'Settings']].forEach(function (t) { tabs.appendChild(btn(t[1], function () { tab = t[0]; load(); }, { primary: tab === t[0], ghost: tab !== t[0] })); });
      body.appendChild(tabs);
      if (tab === 'live') {
        body.appendChild(card('Live players', 'Everyone in Game Hub, its matches, the casino world and Rust 2D in the last 10 minutes, most suspicious first. Score goes up for repeated speeding, teleports, lag switching and flooding, and wears off by itself. One odd moment never adds up to a punishment.', []));
        if (!r.players.length) body.appendChild(empty('Nobody is playing right now.'));
        r.players.forEach(function (p) {
          var fl = Object.keys(p.flags || {}).map(function (k) { return (KIND[k] || k) + ' ×' + p.flags[k]; }).join(' · ');
          var tone = p.peak >= 60 ? '#ff6b81' : p.peak >= 25 ? '#f5b84b' : '#53d18a';
          var det = h('details', { class: 'adm-card', style: 'padding:12px 16px' }, [h('summary', { style: 'cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [
            h('span', { style: 'width:10px;height:10px;border-radius:50%;background:' + tone + ';flex:none' }), h('b', { text: p.nick || 'Guest' }), p.staff ? h('span', { class: 'adm-badge', text: 'staff' }) : null,
            h('span', { class: 'hint', text: p.game + ' · score ' + p.score + ' (peak ' + p.peak + ')' + (p.kicks ? ' · kicked ' + p.kicks + '×' : '') + ' · ' + ago(p.seen) })])]);
          if (fl) det.appendChild(h('p', { class: 'hint', style: 'margin:8px 0 0', text: fl }));
          if (p.ev && p.ev.length) det.appendChild(h('div', { style: 'margin-top:8px;font-size:12.5px;line-height:1.6' }, p.ev.map(function (e) { return h('div', { text: ago(e.at) + ' · ' + (KIND[e.kind] || e.kind) + ': ' + e.detail }); })));
          var mins = inp('Minutes', { type: 'number' }); mins.value = '60'; mins.style.width = '90px';
          var row = h('div', { class: 'adm-row wrap', style: 'margin-top:10px;gap:6px' }, [
            btn('Kick', function (b) { K.busy(b, post({ action: 'ac.kick', key: p.key })).then(function (x) { if (x && x.ok) { Hub.toast('Kicked'); load(); } else toastErr(x); }); }, { icon: 'log-out' })]);
          if (isTop) {
            row.appendChild(mins);
            row.appendChild(btn('Game ban', function (b) { K.busy(b, post({ action: 'ac.gameban', key: p.key, mins: +mins.value || 60 })).then(function (x) { if (x && x.ok) { Hub.toast('Banned from the games'); load(); } else toastErr(x); }); }, { danger: true }));
            row.appendChild(btn('Ban account', function (b) { K.busy(b, post({ action: 'ac.ban', key: p.key, mins: +mins.value || 60 })).then(function (x) { if (x && x.ok) { Hub.toast('Account banned'); load(); } else toastErr(x); }); }, { danger: true }));
            row.appendChild(btn('Clear score', function () { post({ action: 'ac.clear', key: p.key }).then(load); }, { ghost: true }));
            row.appendChild(btn('Never flag this player', function () { post({ action: 'ac.exempt', key: p.key, nick: p.nick }).then(function () { Hub.toast(p.nick + ' added to the exempt list'); load(); }); }, { ghost: true }));
          }
          det.appendChild(row); if (p.peak >= 25) det.open = true; body.appendChild(det);
        });
      } else if (tab === 'bans') {
        body.appendChild(card('Game bans', 'Blocked from Game Hub, the casino world and Rust 2D. The rest of ScrollHub still works for them. Short "kicked" entries end after 2 minutes on their own.', isTop && r.bans.length ? [btn('Lift all game bans', function () { post({ action: 'ac.unbanall' }).then(load); }, { ghost: true })] : []));
        if (!r.bans.length) body.appendChild(empty('Nobody is game-banned.'));
        r.bans.forEach(function (b) { body.appendChild(h('div', { class: 'adm-card', style: 'padding:12px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [h('b', { text: b.nick || 'Guest' }), h('span', { class: 'hint', style: 'flex:1;min-width:0', text: b.why + ' · by ' + b.by + ' · ' + (b.until ? 'ends ' + when(b.until) : 'permanent') }), isTop ? btn('Lift', function () { post({ action: 'ac.unban', key: b.key, nick: b.nick }).then(function () { Hub.toast('Lifted'); load(); }); }, { ghost: true }) : null])); });
      } else if (tab === 'log') {
        body.appendChild(card('Detections log', 'Every flag, kick and ban anti-cheat made, newest first, with what it saw.', isTop ? [btn('Clear log', function () { post({ action: 'ac.clearlog' }).then(load); }, { ghost: true })] : []));
        if (!r.log.length) body.appendChild(empty('Nothing detected yet.'));
        var lst = h('div', { class: 'adm-card', style: 'padding:6px 14px' }); r.log.forEach(function (x) { lst.appendChild(h('div', { style: 'padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13px;overflow-wrap:anywhere' }, [h('b', { text: (x.nick || 'Guest') + ' ' }), h('span', { class: 'adm-badge ' + (/ban/.test(x.act) ? 'bad' : x.act === 'kicked' ? 'warn' : ''), text: x.act || 'seen' }), h('span', { class: 'hint', text: ' ' + when(x.at) + ' · ' + (x.game || '') + ' · ' + (KIND[x.kind] || x.kind) + ': ' + x.detail })])); }); if (r.log.length) body.appendChild(lst);
      } else if (tab === 'evade') {
        if (!ev || !ev.ok) { body.appendChild(empty(isTop ? 'Could not load.' : 'Only the owner and co-owners can see this.')); return; }
        var mode = selBox([['off', 'Off'], ['watch', 'Watch only: list look-alikes, never block'], ['smart', 'Smart (recommended): block only strong matches'], ['strict', 'Strict: block weaker matches too (more mistakes)']], ev.mode);
        mode.onchange = function () { post({ action: 'evade.mode', mode: mode.value }).then(function () { Hub.toast('Saved'); }); };
        body.appendChild(card('Ban evasion', 'Stops permanently banned players from just making a new account. To use it, ban with Permanent and "Ban their device" (Players tab). After that, a new account that matches the banned player on several things at once (same kind of device AND same network AND a similar name, or the same browser ID) is blocked, and weaker look-alikes are listed here for you. School iPads look alike and share one network, so look-alikes alone never block anyone.', [field('Mode', mode), h('p', { class: 'hint', text: ev.devBans + ' banned devices · ' + ev.sigBans + ' banned device fingerprints on file' })]));
        if (!ev.suspects.length) body.appendChild(empty('No possible ban evaders yet.'));
        ev.suspects.forEach(function (x) {
          body.appendChild(h('div', { class: 'adm-card', style: 'padding:12px 16px' }, [
            h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [h('b', { text: x.user }), h('span', { class: 'adm-badge ' + (x.held ? 'bad' : 'warn'), text: x.held ? 'stopped at sign-up' : 'match ' + x.score + '/6' }), h('span', { class: 'hint', text: 'looks like ' + x.match + ' · ' + when(x.at) })]),
            h('p', { class: 'hint', style: 'margin:6px 0 8px', text: 'Why: ' + (x.why || []).join(', ') }),
            h('div', { class: 'adm-row wrap', style: 'gap:6px' }, [
              x.held ? null : btn('Ban as alt (permanent + device)', function (b) { K.busy(b, post({ action: 'player.ban', username: x.user, minutes: 0, device: true, alts: true, reason: 'Ban evasion (alt of ' + x.match + ')' })).then(function (y) { if (y && (y.ok || y.banned)) { post({ action: 'evade.dismiss', user: x.user }); Hub.toast('Banned'); load(); } else toastErr(y); }); }, { danger: true }),
              btn('Not them, dismiss', function () { post({ action: 'evade.dismiss', user: x.user }).then(load); }, { ghost: true })])]));
        });
      } else if (tab === 'settings') {
        if (!isTop) { body.appendChild(empty('Only the owner and co-owners can change anti-cheat settings.')); return; }
        var en = selBox([['1', 'On'], ['0', 'Off']], S.enabled ? '1' : '0'), lo = selBox([['0', 'Act on cheaters'], ['1', 'Test mode: only record, never kick or ban']], S.logOnly ? '1' : '0');
        var sv = selBox([['relaxed', 'Relaxed (fewest mistakes)'], ['normal', 'Normal (recommended)'], ['strict', 'Strict (catches more, more mistakes)']], S.sensitivity);
        var ac = selBox([['flag', 'Only flag them for staff'], ['kick', 'Kick them (recommended)'], ['gameban', 'Ban them from the games'], ['ban', 'Ban their account']], S.action);
        var bm = inp('Minutes', { type: 'number' }); bm.value = S.banMins; var rb = selBox([['1', 'Yes: 3 kicks in a day becomes a game ban'], ['0', 'No']], S.repeatBan ? '1' : '0');
        var ex = h('textarea', { class: 'input', rows: 3, placeholder: 'One username per line' }); ex.value = (S.exempt || []).join('\n');
        var checks = h('div', { class: 'adm-row wrap', style: 'gap:12px' });
        var CK = [['speed', 'Speed hacks'], ['teleport', 'Teleporting'], ['lag', 'Lag switching'], ['flood', 'Flooding the server'], ['invalid', 'Broken game data']];
        var boxes = {}; CK.forEach(function (c) { var cb = h('input', { type: 'checkbox' }); cb.checked = !!S.checks[c[0]]; boxes[c[0]] = cb; checks.appendChild(h('label', { style: 'display:flex;gap:6px;align-items:center' }, [cb, h('span', { text: c[1] })])); });
        body.appendChild(card('Settings', 'Movement is always checked against real time, so speed hacks and lag switches are pulled back even when nobody is punished. Punishments only happen after a player keeps cheating for several seconds, many times over. Staff are never punished.', [
          field('Anti-cheat', en), field('Mode', lo), field('Sensitivity', sv), field('When someone crosses the line', ac), field('Ban length (minutes)', bm), field('Repeat offenders', rb),
          h('div', { style: 'margin:6px 0 10px' }, [h('div', { class: 'hint', style: 'margin-bottom:6px', text: 'Checks' }), checks]), field('Never punish these players', ex),
          btn('Save settings', function (b) { var ck = {}; Object.keys(boxes).forEach(function (k) { ck[k] = boxes[k].checked; }); K.busy(b, post({ action: 'ac.settings', settings: { enabled: en.value === '1', logOnly: lo.value === '1', sensitivity: sv.value, action: ac.value, banMins: +bm.value || 60, repeatBan: rb.value === '1', checks: ck, exempt: ex.value.split(/\n|,/) } })).then(function (x) { if (x && x.ok) Hub.toast('Saved'); else toastErr(x); }); }, { primary: true })]));
      }
    }
    function load() { post({ action: 'ac.state' }).then(function (r) { if (tab === 'evade' && isTop) post({ action: 'evade.state' }).then(function (e) { paint(r, e); }); else paint(r); }); }
    body.appendChild(loading()); load();
    timer = setInterval(function () { if (!alive(host)) { clearInterval(timer); return; } if (tab === 'live' && !host.querySelector('details[open] input:focus')) load(); }, 8000);
  };

  // ---------- Word filter ----------
  P.words = function (host) {
    var body = h('div'); host.appendChild(body); var isTop = Hub.me && (Hub.me.role === 'owner' || Hub.me.role === 'coowner');
    var test = inp('Type a message to test, e.g. "can i get a scroll"'), out = h('div', { class: 'hint', style: 'margin-top:8px;min-height:1.2em' });
    test.addEventListener('input', function () { clearTimeout(test._t); test._t = setTimeout(function () { if (!test.value.trim()) { out.textContent = ''; return; } post({ action: 'words.test', text: test.value }).then(function (r) { out.innerHTML = ''; out.appendChild(h('span', { class: 'adm-badge ' + (r.level === 2 ? 'bad' : r.level === 1 ? 'warn' : 'ok'), text: r.level === 2 ? 'Punished' : r.level === 1 ? 'Blocked' : 'Allowed' })); if (r.word) out.appendChild(h('span', { text: ' because of "' + r.word + '" (' + r.rule + ')' })); }); }, 250); });
    body.appendChild(card('Test a message', 'See exactly what the filter does with any message. "Punished" means a slur or the f-word: blocked, and AutoMod bans for 15 minutes in the casino or mutes for 25 minutes in Discord. "Blocked" means the message is stopped but nobody is punished.', [test, out]));
    // Anti-spam
    var spam = h('div'); body.appendChild(spam);
    function loadSpam() { post({ action: 'spam.state' }).then(function (r) {
      if (!alive(host)) return; Hub.clear(spam); if (!r || !r.ok) return;
      var S = r.settings;
      var en = h('select', { class: 'input' }, [h('option', { value: '1', text: 'On' }), h('option', { value: '0', text: 'Off' })]); en.value = S.enabled ? '1' : '0';
      var lv = h('select', { class: 'input' }, [['relaxed', 'Relaxed'], ['normal', 'Normal (recommended)'], ['strict', 'Strict']].map(function (o) { return h('option', { value: o[0], text: o[1] }); })); lv.value = S.level;
      var sl = h('select', { class: 'input' }, [[0, 'Off'], [3, '3 seconds'], [5, '5 seconds'], [10, '10 seconds'], [30, '30 seconds'], [60, '1 minute']].map(function (o) { return h('option', { value: String(o[0]), text: o[1] }); })); sl.value = String(S.slowAll || 0);
      var kids = [field('Anti-spam', en), field('How strict', lv), field('Slow mode for every chat (casino, Game Hub, Rust 2D, Watch, Discord)', sl)];
      if (isTop) kids.push(btn('Save', function (b) { K.busy(b, post({ action: 'spam.settings', settings: { enabled: en.value === '1', level: lv.value, slowAll: +sl.value } })).then(function (x) { if (x && x.ok) Hub.toast('Saved'); else toastErr(x); }); }, { primary: true }));
      else { en.disabled = lv.disabled = sl.disabled = true; }
      spam.appendChild(card('Anti-spam', 'Works in every chat at once and follows the person, not the tab, so reconnecting or switching chats doesn\'t reset it. It stops too many messages too fast, the same message again and again (even slightly changed), all capitals, keyboard mashing, emoji walls and several people pasting the same message. Each repeat earns a strike and a chat mute that grows: 1 min, 5 min, 15 min, then 1 hour. Staff are never limited.', kids));
      var list = h('div', { class: 'adm-card', style: 'padding:10px 16px' }, [h('div', { style: 'display:flex;align-items:center;gap:8px;margin-bottom:6px' }, [h('b', { text: 'Muted for spam right now (' + r.muted.length + ')' }), r.muted.length ? btn('Unmute everyone', function () { post({ action: 'spam.unmuteall' }).then(loadSpam); }, { ghost: true }) : null])]);
      if (!r.muted.length) list.appendChild(h('p', { class: 'hint', style: 'margin:0', text: 'Nobody is muted for spam.' }));
      r.muted.forEach(function (m) { list.appendChild(h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid rgba(255,255,255,.06)' }, [h('b', { text: m.nick || 'Guest' }), h('span', { class: 'hint', style: 'flex:1;min-width:0', text: m.why + ' · strike ' + m.strikes + ' · until ' + new Date(m.until).toLocaleTimeString() }), btn('Unmute', function () { post({ action: 'spam.unmute', key: m.key }).then(loadSpam); }, { ghost: true })])); });
      spam.appendChild(list);
    }); }
    loadSpam();
    var lists = h('div'); body.appendChild(lists);
    function ta(v) { var t = h('textarea', { class: 'input', rows: 5, placeholder: 'One word per line' }); t.value = (v || []).join('\n'); if (!isTop) t.disabled = true; return t; }
    post({ action: 'words.get' }).then(function (r) {
      if (!alive(host)) return; if (!r || !r.ok) { lists.appendChild(empty('Could not load the word lists.')); return; }
      var sv = ta(r.lists.severe), ru = ta(r.lists.rude), al = ta(r.lists.allow);
      lists.appendChild(card('Your word lists', 'These add to the built-in lists (every spelling of the f-word and n-word, slurs, and common swears). Words are matched with tricks undone: spaces, dots, symbols, numbers for letters and stretched letters. Words are never joined with the next word, so normal sentences don\'t get flagged.', [
        field('Punished words (slurs: blocked and AutoMod punishes)', sv), field('Blocked words (message stopped, no punishment)', ru), field('Always allowed (fixes false flags, like a name or a game)', al),
        isTop ? btn('Save word lists', function (b) { var sp = function (t) { return t.value.split(/\n|,/).map(function (x) { return x.trim(); }).filter(Boolean); }; K.busy(b, post({ action: 'words.set', lists: { severe: sp(sv), rude: sp(ru), allow: sp(al) } })).then(function (x) { if (x && x.ok) Hub.toast('Saved. The filter uses them right away.'); else toastErr(x); }); }, { primary: true }) : h('p', { class: 'hint', text: 'Only the owner and co-owners can change the lists.' })]));
    });
  };

  // ---------- Appeals and AutoMod ----------
  // Every automatic punishment (slur in casino chat: 15 min ban; in Discord: 25 min mute) and every appealed ban.
  P.appeals = function (host) {
    var body = h('div'), filt = 'open'; host.appendChild(body);
    var SC = { casino: 'Casino chat', discord: 'Discord', ban: 'Staff ban' }, ST = { active: 'Active', appealed: 'Appeal waiting', lifted: 'Lifted', denied: 'Denied' };
    function paint(r) {
      Hub.clear(body);
      if (!r || !r.ok) { body.appendChild(empty('Could not load appeals.')); return; }
      var waiting = r.items.filter(function (f) { return f.status === 'appealed'; }).length;
      var chips = h('div', { class: 'adm-row wrap', style: 'gap:6px;margin:0 0 10px' });
      [['open', 'Waiting (' + waiting + ')'], ['all', 'Everything']].forEach(function (c) { chips.appendChild(btn(c[1], function () { filt = c[0]; paint(r); }, { ghost: filt !== c[0], primary: filt === c[0] })); });
      body.appendChild(card('Appeals and AutoMod', 'AutoMod bans a player for 15 minutes for a slur in the casino chat and mutes them for 25 minutes in Discord. Staff are never auto-punished. Players appeal from the ban screen or the muted banner; you see what they said next to their appeal.', [chips]));
      var list = r.items.filter(function (f) { return filt === 'all' || f.status === 'appealed'; });
      if (!list.length) { body.appendChild(empty(filt === 'open' ? 'No appeals are waiting.' : 'Nothing flagged yet.')); return; }
      list.forEach(function (f) {
        var note = inp('Note for the player (optional)'); note.maxLength = 300; note.value = f.note || '';
        var badge = h('span', { class: 'adm-badge ' + (f.status === 'appealed' ? 'warn' : f.status === 'lifted' ? 'ok' : f.status === 'denied' ? 'bad' : ''), text: ST[f.status] || f.status });
        var det = h('details', { class: 'adm-card', style: 'padding:12px 16px' }, [h('summary', { style: 'cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [h('b', { text: f.user || 'Guest' }), badge, h('span', { class: 'hint', text: (SC[f.scope] || f.scope) + ' · ' + (f.kind === 'mute' ? 'muted' : 'banned') + (f.mins ? ' ' + f.mins + ' min' : '') + ' · ' + when(f.at) })])]);
        det.appendChild(h('div', { style: 'margin:10px 0 0' }, [h('div', { class: 'hint', text: f.scope === 'ban' ? 'Ban reason' : 'What they said (flagged)' }), h('div', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;padding:8px 10px;border-radius:8px;background:rgba(255,80,100,.08);border:1px solid rgba(255,80,100,.25)', text: f.text })]));
        if (f.appeal) det.appendChild(h('div', { style: 'margin:10px 0 0' }, [h('div', { class: 'hint', text: 'Their appeal · ' + when(f.appeal.at) }), h('div', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;padding:8px 10px;border-radius:8px;background:rgba(90,160,255,.08);border:1px solid rgba(90,160,255,.25)', text: f.appeal.text })]));
        if (f.decidedBy) det.appendChild(h('p', { class: 'hint', style: 'margin:8px 0 0', text: (f.status === 'lifted' ? 'Lifted' : 'Denied') + ' by ' + f.decidedBy + (f.note ? ': ' + f.note : '') }));
        function decide(st) { return function (b) { K.busy(b, post({ action: 'flags.decide', id: f.id, status: st, note: note.value })).then(function (x) { if (x && x.ok) { Hub.toast(st === 'accepted' ? 'Lifted' : 'Denied'); load(); } else toastErr(x); }); }; }
        if (f.status === 'active' || f.status === 'appealed') det.appendChild(h('div', { style: 'margin-top:12px' }, [field('Note', note), h('div', { class: 'adm-row wrap' }, [btn('Accept and lift', decide('accepted'), { primary: true, icon: 'circle-check' }), btn('Deny', decide('denied'), { ghost: true })])]));
        else det.appendChild(h('div', { class: 'adm-row wrap', style: 'margin-top:10px' }, [btn('Delete', function () { post({ action: 'flags.delete', id: f.id }).then(load); }, { ghost: true })]));
        if (f.status === 'appealed') det.open = true; body.appendChild(det);
      });
    }
    function load() { post({ action: 'flags.list' }).then(function (r) { if (alive(host)) paint(r); }); }
    body.appendChild(loading()); load();
  };

  // ---------- Mod applications ----------
  P.apps = function (host) {
    var body = h('div'); host.appendChild(body);
    var STAT = { pending: 'Waiting', accepted: 'Accepted', denied: 'Denied', waitlist: 'Waitlist' };
    function paint(r) {
      Hub.clear(body);
      if (!r || !r.ok) { body.appendChild(empty('Could not load applications.')); return; }
      body.appendChild(card('Applications', 'Players apply from the profile menu or at #/apply. Share that link in Discord. A ping goes to your Discord webhook when one arrives.', [
        Hub.toggle('Taking applications', r.open ? 'On: signed-in players can apply.' : 'Off: the form says applications are closed.', r.open, function (v) { post({ action: 'apps.open', open: v }).then(function (x) { x && x.ok ? Hub.toast(v ? 'Applications open' : 'Applications closed') : toastErr(x); }); })]));
      var pend = r.items.filter(function (a) { return a.status === 'pending'; });
      body.appendChild(h('p', { class: 'hint', style: 'margin:14px 2px 6px', text: pend.length ? pend.length + ' waiting for an answer' : 'Nothing is waiting.' }));
      if (!r.items.length) { body.appendChild(empty('No applications yet.')); return; }
      var qs = {}; r.questions.forEach(function (q) { qs[q.id] = q.label; });
      r.items.forEach(function (a) {
        var note = inp('Note for the applicant (optional)'); note.maxLength = 300; note.value = a.note || '';
        var det = h('details', { class: 'adm-card', style: 'padding:12px 16px' }, [h('summary', { style: 'cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [h('b', { text: a.user }), h('span', { class: 'adm-badge ' + (a.status === 'accepted' ? 'mod' : 'none'), text: STAT[a.status] }), h('span', { class: 'hint', text: when(a.ts) + (a.by ? ' · answered by ' + a.by : '') })])]);
        r.questions.forEach(function (q) { if (a.answers[q.id]) det.appendChild(h('div', { style: 'margin:10px 0 0' }, [h('div', { class: 'hint', text: q.label }), h('div', { style: 'white-space:pre-wrap;overflow-wrap:anywhere', text: a.answers[q.id] })])); });
        function decide(s) { return function (b) { K.busy(b, post({ action: 'apps.decide', id: a.id, status: s, note: note.value })).then(function (x) { if (x && x.ok) { Hub.toast(STAT[s]); post({ action: 'apps.list' }).then(function (y) { if (alive(host)) paint(y); }); } else toastErr(x); }); }; }
        det.appendChild(h('div', { style: 'margin-top:12px' }, [field('Note', note), h('div', { class: 'adm-row wrap' }, [btn('Accept', decide('accepted'), { primary: true, icon: 'circle-check' }), btn('Waitlist', decide('waitlist'), { ghost: true }), btn('Deny', decide('denied'), { ghost: true }),
          h('a', { class: 'btn sm ghost', href: '#/admin/staff' }, [icon('shield'), 'Roles and staff']),
          btn('Delete', function () { confirmBox('Delete this application?', a.user + '\'s application will be removed for good.', 'Delete').then(function (ok) { if (ok) post({ action: 'apps.delete', id: a.id }).then(function () { post({ action: 'apps.list' }).then(function (y) { if (alive(host)) paint(y); }); }); }); }, { ghost: true, icon: 'trash-2' })])]));
        if (a.status === 'pending') det.open = true; body.appendChild(det);
      });
    }
    body.appendChild(loading());
    post({ action: 'apps.list' }).then(function (r) { if (alive(host)) paint(r); });
  };

  // ---------- Browser errors ----------
  P.errors = function (host) {
    var body = h('div'); host.appendChild(body);
    function paint(r) {
      Hub.clear(body);
      if (!r || !r.ok) { body.appendChild(empty('Could not load error reports.')); return; }
      var tools = [btn('Refresh', load, { ghost: true, icon: 'refresh-cw' })];
      if (Hub.me.role === 'owner' || Hub.me.role === 'coowner') tools.push(btn('Clear all', function () { confirmBox('Clear all error reports?', 'They are only kept in memory anyway.', 'Clear').then(function (ok) { if (ok) post({ action: 'errors.clear' }).then(load); }); }, { ghost: true, icon: 'trash-2' }));
      body.appendChild(card('Browser errors', 'Pages that broke in a player\'s browser, grouped so the same bug shows once. Kept in memory, so a server restart clears them.', h('div', { class: 'adm-row wrap' }, tools)));
      if (!r.items.length) { body.appendChild(empty('No errors reported. That is good news.')); return; }
      r.items.forEach(function (e) {
        body.appendChild(h('details', { class: 'adm-card', style: 'padding:12px 16px' }, [h('summary', { style: 'cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [h('span', { class: 'adm-badge mod', text: e.count + (e.count === 1 ? ' time' : ' times') }), h('b', { style: 'overflow-wrap:anywhere', text: e.msg }), h('span', { class: 'hint', text: e.people + (e.people === 1 ? ' person · ' : ' people · ') + 'last ' + when(e.last) })]),
          h('div', { class: 'hint', style: 'margin-top:10px', text: (e.page || 'unknown page') + ' · ' + (e.src || 'no file') + (e.line ? ':' + e.line : '') }), e.stack ? h('pre', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;margin:8px 0 0;opacity:.85', text: e.stack }) : null]));
      });
    }
    function load() { post({ action: 'errors.list' }).then(function (r) { if (alive(host)) paint(r); }); }
    body.appendChild(loading()); load();
  };

  // ---------- New Casino Reveal ----------
  // One switch. Arm it for a time and, at that moment, everyone in the old casino watches it tear
  // apart while the new one falls into place around them. Then /casino serves the new casino.
  P.reveal = function (host) {
    var body = h('div'); host.appendChild(body); var st = null, timer = null;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function localInput(ms) { var d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
    function left(ms) { if (ms <= 0) return 'now'; var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60; return (d ? d + 'd ' : '') + (d || hh ? hh + 'h ' : '') + m + 'm ' + pad(sec) + 's'; }
    function paint() {
      Hub.clear(body); if (timer) { clearInterval(timer); timer = null; }
      if (!st || !st.ok) { body.appendChild(empty('Could not load the reveal switch.')); return; }
      var owner = Hub.me.role === 'owner', skew = st.now - Date.now();
      var status = h('div', { class: 'hint', style: 'font-size:15px' });
      function tick() { var now = Date.now() + skew; status.textContent = st.live ? 'The new casino is live. /casino now opens it for everyone.' : st.armed ? (now < st.at ? 'Armed. The reveal starts in ' + left(st.at - now) + ' (' + when(st.at) + ').' : 'The reveal is happening right now.') : 'Off. The old casino is what players see.'; }
      tick(); timer = setInterval(function () { if (!alive(host)) { clearInterval(timer); return; } tick(); }, 1000);
      var at = h('input', { class: 'input', type: 'datetime-local', 'aria-label': 'Reveal time', value: localInput(st.armed && st.at ? st.at : Date.now() + 10 * 60000) });
      var sw = Hub.toggle('New casino reveal', 'On: the reveal plays at the time below for everyone in the casino. Off: nothing happens.', !!st.armed, function (on) {
        if (!owner) { toastErr({ message: 'Only the owner can flip this switch.' }); paint(); return; }
        if (on) {
          var ms = at.value ? new Date(at.value).getTime() : 0, soon = !ms || ms < Date.now() + 5000;
          confirmBox(soon ? 'Start the reveal right now?' : 'Arm the reveal for ' + when(ms) + '?', 'Everyone in the casino will see the old casino torn apart and the new one built around them. After it ends, /casino opens the new casino for everyone.', soon ? 'Start now' : 'Arm it').then(function (ok) {
            if (!ok) { paint(); return; }
            post({ action: 'reveal.arm', at: soon ? 0 : ms }).then(function (r) { if (r && r.ok) { st = r; Hub.toast && Hub.toast(soon ? 'The reveal starts in 3 seconds.' : 'Armed for ' + when(r.at) + '.'); } else toastErr(r); paint(); });
          });
        } else post({ action: 'reveal.disarm' }).then(function (r) { if (r && r.ok) st = r; else toastErr(r); paint(); });
      });
      if (st.live) sw.disabled = true;
      body.appendChild(h('div', { class: 'hint', style: 'padding:12px 14px;border-radius:14px;background:rgba(255,180,40,.12);border:1px solid rgba(255,180,40,.4);margin-bottom:12px', text: 'Heads up: the new casino\'s own game panels are still being built. Until they are, players in the new casino use the Classic button to play the old games. You can bring the old casino back any time with Reset.' }));
      body.appendChild(card('New Casino Reveal', 'Pick a time, then flip the switch. Everyone in the old casino watches THE SWITCH together: a five minute live event that ends with the new casino open.', h('div', { style: 'display:flex;flex-direction:column;gap:14px' }, [
        status,
        h('label', { class: 'field' }, [h('span', { text: 'When it happens (your time). Leave it in the past to start right away.' }), at]),
        sw,
        h('div', { class: 'adm-row wrap' }, [
          owner ? btn('Preview the reveal', function () { window.open('/casino/?revealPreview=1', '_blank'); }, { ghost: true, icon: 'play' }) : null,
          btn('Open the new casino', function () { window.open('/casino2/', '_blank'); }, { ghost: true, icon: 'external-link' }),
          owner ? btn('Reset to the old casino', function () { confirmBox('Bring the old casino back?', 'The switch turns off and /casino opens the old casino again.', 'Reset').then(function (ok) { if (ok) post({ action: 'reveal.reset' }).then(function (r) { if (r && r.ok) st = r; paint(); }); }); }, { danger: true, icon: 'rotate-ccw' }) : null
        ])
      ])));
      if (owner) body.appendChild(countdownCard());
      body.appendChild(card('What players see', null, h('ol', { style: 'margin:0;padding-left:20px;line-height:1.7' }, [
        h('li', { text: 'Up to an hour before: a glass countdown pill in the old casino. Tell people to be in the casino on time; anyone who joins late drops in wherever the show has got to.' }),
        h('li', { text: '0:00 Signal: the power fails, alarms, the title THE SWITCH.' }),
        h('li', { text: '0:25 The Core: the floor cracks open and the Casino Core rises out of it.' }),
        h('li', { text: '1:10 Charge it: everyone taps, clicks or presses Space to charge the core together. The server counts every player\'s taps live.' }),
        h('li', { text: '1:50 The Architect: a giant copy of you comes down a beam of light and projects the new casino\'s blueprints.' }),
        h('li', { text: '2:20 Overload: the core cracks, stability drops to 0%, 3, 2, 1.' }),
        h('li', { text: '2:40 Detonation: the blast throws everyone into the air, time freezes, and the explosion runs backwards into a vortex.' }),
        h('li', { text: '2:55 The Pull: the vortex eats the casino piece by piece, then the buttons on screen, then the players.' }),
        h('li', { text: '3:35 The Void: everyone flies together through hyperspace past pieces of the old casino.' }),
        h('li', { text: '4:15 Singularity: black, one point of light, silence.' }),
        h('li', { text: '4:40 The Switch: it opens into white light, then the new casino builds itself around everyone, and each player gets 1,000,000 Scrolls (once per account).' }),
        h('li', { text: 'The whole thing has its own soundtrack, and nobody is removed for standing still while it plays.' })
      ])));
    }

    // the big "time till the event" countdown shown across the whole site
    function countdownCard() {
      var box = h('div', { style: 'display:flex;flex-direction:column;gap:12px' }, [loading()]);
      post({ action: 'countdown.state' }).then(function (r) {
        Hub.clear(box); if (!r || !r.raw) { box.appendChild(empty('Could not load the countdown.')); return; }
        var raw = r.raw;
        var title = h('input', { class: 'input', maxlength: '60', value: raw.title || 'The New Casino', 'aria-label': 'Countdown title' });
        var sub = h('input', { class: 'input', maxlength: '140', value: raw.sub || '', placeholder: 'One line under the title', 'aria-label': 'Countdown subtitle' });
        var useR = h('input', { type: 'checkbox' }); useR.checked = raw.useReveal !== false;
        var at = h('input', { class: 'input', type: 'datetime-local', 'aria-label': 'Countdown time', value: localInput(raw.at || Date.now() + 86400000) });
        function sync() { at.disabled = useR.checked; } useR.addEventListener('change', sync); sync();
        var on = !!raw.on;
        var sw = Hub.toggle('Show the big countdown', 'On: Home gets a big countdown card and every page shows a small timer pill.', on, function (v) { on = v; });
        var save = btn('Save countdown', function () {
          post({ action: 'countdown.set', on: on, title: title.value, sub: sub.value, useReveal: useR.checked, at: at.value ? new Date(at.value).getTime() : 0 }).then(function (x) { if (x && x.ok) { Hub.toast && Hub.toast(x.on ? 'The countdown is live on the site.' : 'Countdown saved (hidden).'); } else toastErr(x); });
        }, { icon: 'timer' });
        [h('label', { class: 'field' }, [h('span', { text: 'Title' }), title]), h('label', { class: 'field' }, [h('span', { text: 'Line under it' }), sub]),
          h('label', { class: 'field', style: 'flex-direction:row;align-items:center;gap:8px' }, [useR, h('span', { text: 'Count down to the reveal time (when the switch is armed)' })]),
          h('label', { class: 'field' }, [h('span', { text: 'Or count down to this time (your time)' }), at]), sw, h('div', { class: 'adm-row wrap' }, [save, btn('See it on Home', function () { window.open('/#/home', '_blank'); }, { ghost: true, icon: 'external-link' })])].forEach(function (n) { box.appendChild(n); });
      });
      return card('Time till the event', 'A big countdown for the whole site. Use it to build hype before the reveal.', box);
    }
    function load() { post({ action: 'reveal.state' }).then(function (r) { if (alive(host)) { st = r; paint(); } }); }
    body.appendChild(loading()); load();
  };
})();
