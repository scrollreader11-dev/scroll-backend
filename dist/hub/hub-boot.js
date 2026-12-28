/* ScrollHub Hub: boot, sign-in, profile, settings, notifications, friends, player and startup. */
(function () {
  'use strict';
  var Hub = window.Hub, h = Hub.h, icon = Hub.icon, $ = Hub.$, $$ = Hub.$$;

  // ---------- logo: the scroll S inside the glass orb ----------
  function glossLogo(mini) {
    var svg = '<svg viewBox="0 0 240 240" aria-hidden="true"><defs>' +
      '<radialGradient id="gb' + (mini ? 'm' : '') + '" cx="50%" cy="36%" r="64%"><stop offset="0" stop-color="#2a6be0" stop-opacity=".55"/><stop offset=".55" stop-color="#0c2f80" stop-opacity=".78"/><stop offset="1" stop-color="#030b24" stop-opacity=".96"/></radialGradient>' +
      '<radialGradient id="gr' + (mini ? 'm' : '') + '" cx="50%" cy="50%" r="50%"><stop offset=".80" stop-color="#6db0ff" stop-opacity="0"/><stop offset=".96" stop-color="#8ac6ff" stop-opacity=".85"/><stop offset="1" stop-color="#d4ebff" stop-opacity="1"/></radialGradient>' +
      '<linearGradient id="gs' + (mini ? 'm' : '') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="gu' + (mini ? 'm' : '') + '" cx="50%" cy="100%" r="62%"><stop offset="0" stop-color="#6cb8ff" stop-opacity=".9"/><stop offset="1" stop-color="#6cb8ff" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="gc' + (mini ? 'm' : '') + '"><circle cx="120" cy="120" r="112"/></clipPath></defs>' +
      '<circle cx="120" cy="120" r="112" fill="url(#gb' + (mini ? 'm' : '') + ')"/>' +
      '<g clip-path="url(#gc' + (mini ? 'm' : '') + ')"><ellipse cx="120" cy="236" rx="116" ry="70" fill="url(#gu' + (mini ? 'm' : '') + ')"/><ellipse cx="120" cy="50" rx="82" ry="42" fill="url(#gs' + (mini ? 'm' : '') + ')" opacity=".55"/></g>' +
      '<circle cx="120" cy="120" r="112" fill="url(#gr' + (mini ? 'm' : '') + ')"/><circle cx="120" cy="120" r="111" fill="none" stroke="rgba(200,230,255,.6)" stroke-width="1.4"/></svg>';
    return h('div', { class: 'gloss' + (mini ? ' mini' : '') }, [h('div', { class: 'floor' }), h('div', { class: 'orb', html: svg }), h('img', { class: 'mk', src: '/hub/logo.png?v=4', alt: '', draggable: 'false' }), h('div', { class: 'mark-sweep' })]);
  }

  // ---------- background video ----------
  Hub.syncVideo = function () {
    var v = $('#bgv'); if (!v) return;
    if (Hub.booting || Hub.playing) { try { v.pause(); } catch (e) {} return; } // something covers it; don't decode video underneath
    var de0 = document.documentElement, want = (de0.getAttribute('data-bg') || 'video') === 'video'; want = want && Hub.prefs.video === 'on' && !(Hub.lite && Hub.lite()) && !Hub.prefs.reduce && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && Hub.prefs.motion !== 'reduce';
    if (!want) { try { v.pause(); } catch (e) {} return; }
    var src = window.innerWidth < 900 ? '/hub/bg-m.mp4' : '/hub/bg.mp4';
    if (v.getAttribute('data-src') !== src) { v.setAttribute('data-src', src); v.src = src; v.load(); }
    v.muted = true; var p = v.play(); if (p && p.catch) p.catch(function () { var once = function () { v.play().catch(function () {}); document.removeEventListener('pointerdown', once); document.removeEventListener('touchstart', once); }; document.addEventListener('pointerdown', once, { once: true }); document.addEventListener('touchstart', once, { once: true }); });
  };
  document.addEventListener('visibilitychange', function () { var v = $('#bgv'); if (!v) return; if (document.hidden) { try { v.pause(); } catch (e) {} } else Hub.syncVideo(); });

  // The recovery code on screen, with a copy button. Used after sign-up, after a reset, and in Settings.
  Hub.recoveryBox = function (code) {
    var copy = h('button', { class: 'btn sm', type: 'button', text: 'Copy code' });
    copy.addEventListener('click', function () { var done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy code'; }, 1600); }; try { navigator.clipboard.writeText(code).then(done, function () {}); } catch (e) {} });
    return h('div', { class: 'rc-box' }, [h('code', { class: 'rc-code', text: code }), copy]);
  };

  // The sign-in and error screens use the boot's look: the scroll logo over the same deep-space galaxy.
  function brandMark() {
    var word = h('div', { class: 'lg-word', 'aria-hidden': 'true' });
    'SCROLLHUB'.split('').forEach(function (c, i) { word.appendChild(h('span', { class: 'ch' + (i > 5 ? ' h' : ''), style: '--i:' + i, text: c })); });
    return h('div', { class: 'lg-brand' }, [h('div', { class: 'lg-glow' }), h('img', { class: 'lg-logo', src: '/hub/logo.png?v=4', alt: 'ScrollHub', draggable: 'false' }), word]);
  }
  function spaceBg(host) {
    var cv = $('.lg-space', host); if (cv) return; cv = h('canvas', { class: 'lg-space', 'aria-hidden': 'true' }); host.insertBefore(cv, host.firstChild);
    var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; } // same sky every time
    function draw() {
      if (!cv.isConnected) { window.removeEventListener('resize', onR); return; }
      var w = window.innerWidth, ht = window.innerHeight, d = Math.min(2, window.devicePixelRatio || 1); seed = 7;
      cv.width = Math.round(w * d); cv.height = Math.round(ht * d); var x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0);
      x.fillStyle = '#03060d'; x.fillRect(0, 0, w, ht);
      var cx = w / 2, cy = ht * .44, big = Math.max(w, ht), R = big * .5, i;
      var gl = x.createRadialGradient(cx, cy, 0, cx, cy, big * .55); gl.addColorStop(0, 'rgba(59,130,246,.22)'); gl.addColorStop(.35, 'rgba(37,99,235,.08)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gl; x.fillRect(0, 0, w, ht);
      var n = Math.min(900, Math.round(w * ht / 2600));
      for (i = 0; i < n; i++) { x.globalAlpha = .15 + rnd() * .55; x.fillStyle = rnd() < .2 ? '#9fd0ff' : '#dbe8ff'; var r = rnd() < .08 ? 1.3 : .7; x.beginPath(); x.arc(rnd() * w, rnd() * ht, r, 0, 6.283); x.fill(); }
      // the galaxy from the boot, resting: three arms, tilted, dim enough that the form reads on top
      var PAL = ['#2f56c4', '#2f6ff0', '#3f8dff', '#5aaeff', '#86ccff', '#b4e1ff'];
      x.globalCompositeOperation = 'lighter';
      for (i = 0; i < 1400; i++) {
        var f = .03 + .97 * Math.pow(rnd(), 1.35), rr = R * f, sp = (rnd() + rnd() + rnd() - 1.5) * (.55 - .3 * f), th = (i % 3) * 2.094 + f * 4.6 + sp;
        var px = cx + rr * Math.cos(th), py = cy + rr * Math.sin(th) * .48;
        x.globalAlpha = Math.min(1, (.3 + .6 * (1 - f)) * (.6 + rnd() * .4)); x.fillStyle = PAL[Math.min(5, Math.floor((1 - f) * 6.5))];
        x.beginPath(); x.arc(px, py, .6 + 1.4 * rnd() * (1 - f * .6), 0, 6.283); x.fill();
      }
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
    var onR = Hub.debounce ? Hub.debounce(draw, 150) : draw; window.addEventListener('resize', onR); draw();
  }

  // ---------- sign in ----------
  function showLogin(opts) {
    opts = opts || {}; var host = $('#login'); Hub.clear(host); host.hidden = false; $('#app').classList.remove('on'); spaceBg(host);
    var mode = 'signin', card = h('div', { class: 'login-card' }), shownCode = '';
    function build() {
      Hub.clear(card); card.appendChild(brandMark());
      if (mode === 'code') {
        card.appendChild(h('h1', { text: 'Save your recovery code' }));
        card.appendChild(h('p', { class: 'sub', text: 'If you ever forget your password, this code lets you back in. It is shown only once, so write it down or screenshot it.' }));
        card.appendChild(Hub.recoveryBox(shownCode));
        card.appendChild(h('button', { class: 'btn primary block', type: 'button', style: 'height:48px;margin-top:14px', text: 'I saved it', onclick: function () { finish(); } }));
        return;
      }
      if (mode === 'recover') {
        var ru = h('input', { class: 'input', placeholder: 'Username', maxlength: '20', autocomplete: 'username', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Username', required: true }),
          rc = h('input', { class: 'input', placeholder: 'Recovery code (XXXX-XXXX-XXXX-XXXX)', maxlength: '30', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Recovery code', required: true }),
          rp = h('input', { class: 'input', type: 'password', placeholder: 'New password (6+ characters)', maxlength: '100', autocomplete: 'new-password', 'aria-label': 'New password', required: true }), rerr = h('div', { class: 'err', role: 'alert' });
        card.appendChild(h('h1', { text: 'Reset your password' }));
        card.appendChild(h('p', { class: 'sub', text: 'Enter your username, the recovery code you saved, and a new password. No code? Ask a ScrollHub owner to make you a one-hour reset code and use that here.' }));
        var rf = h('form', { novalidate: true }, [h('label', { class: 'field' }, [h('span', { text: 'Username' }), ru]), h('label', { class: 'field' }, [h('span', { text: 'Recovery code' }), rc]), h('label', { class: 'field' }, [h('span', { text: 'New password' }), rp]), rerr, h('button', { class: 'btn primary block', type: 'submit', style: 'height:48px', text: 'Set new password' })]);
        rf.addEventListener('submit', function (e) {
          e.preventDefault(); rerr.textContent = ''; if (!ru.value.trim() || !rc.value.trim() || !rp.value) { rerr.textContent = 'Fill in all three boxes.'; return; }
          var rb = $('button[type=submit]', rf); rb.disabled = true;
          Hub.api('/api/auth/recover', { body: { username: ru.value.trim(), code: rc.value.trim(), password: rp.value } }).then(function (r) {
            rb.disabled = false;
            if (r && r.ok) { if (r.token) Hub.ls.setRaw('sh_token', r.token); if (Hub.rememberAccount) Hub.rememberAccount(r.username || ru.value.trim()); if (r.recoveryCode) { shownCode = r.recoveryCode; mode = 'code'; build(); } else finish(); }
            else rerr.textContent = (r && r.message) || (r && r.error === 'network' ? 'Could not reach ScrollHub. Check your connection.' : 'Something went wrong. Try again.');
          });
        });
        card.appendChild(rf);
        card.appendChild(h('p', { class: 'swap' }, [h('button', { class: 'link', type: 'button', text: 'Back to sign in', onclick: function () { mode = 'signin'; build(); } })]));
        setTimeout(function () { try { ru.focus({ preventScroll: true }); } catch (e) {} }, 400); return;
      }
      // One form for everyone: a username that exists signs in, a new one makes an account.
      var user = h('input', { class: 'input', placeholder: 'Username', maxlength: '20', autocomplete: 'username', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Username', required: true }),
        pass = h('input', { class: 'input', type: 'password', placeholder: 'Password', maxlength: '100', autocomplete: 'current-password', 'aria-label': 'Password', required: true }),
        hint = h('div', { class: 'hint', 'aria-live': 'polite', style: 'min-height:20px;margin:-4px 0 6px;font-size:13px;color:var(--text2)' }), err2 = h('div', { class: 'err', role: 'alert' }),
        go = h('button', { class: 'btn primary block', type: 'submit', style: 'height:48px', text: 'Sign in' }), isNew = false, asked = '', seq = 0;
      card.appendChild(h('div', { role: 'note', style: 'text-align:left;margin:0 0 16px;padding:14px 16px;border-radius:12px;border:1px solid rgba(80,220,130,.55);background:rgba(60,200,110,.12);font-size:13.5px;line-height:1.5;color:var(--text)' }, [
        h('b', { text: '🎉 ALL ACCOUNTS ARE BACK!', style: 'display:block;margin-bottom:4px;font-size:17px;letter-spacing:.02em;color:#7ee8a0' }),
        h('span', { text: 'Your account from before the December 3 reset is back, with your items, friends, servers and creations. Sign in with your old username and password. If you made a new account with the same name, sign in to it and we’ll ask for your old password to merge them.' }),
        h('b', { text: 'Everyone’s Scrolls were set to 15,000,000 so it’s fair for all. New accounts start with 100,000.', style: 'display:block;margin-top:6px;color:#ffd166' })
      ]));
      card.appendChild(h('h1', { text: 'Sign in' }));
      card.appendChild(h('p', { class: 'sub', text: 'New here? Pick a username and password and we’ll make your account.' }));
      function setNew(v, name) {
        isNew = v; go.textContent = v ? 'Create account' : 'Sign in';
        pass.setAttribute('autocomplete', v ? 'new-password' : 'current-password');
        pass.placeholder = v ? 'New password (6+ characters)' : 'Password';
        hint.textContent = v ? '“' + name + '” is free, so this makes you a new account.' : (name ? 'Welcome back, ' + name + '.' : '');
        hint.style.color = v ? 'var(--accent, #3b82f6)' : 'var(--text2)';
      }
      function check() {
        var u = user.value.trim(), my = ++seq;
        if (u === asked) return; asked = u;
        if (!/^[a-zA-Z0-9_]{3,20}$/.test(u)) { setNew(false, ''); hint.textContent = u.length >= 3 ? 'Usernames use only letters, numbers and _' : ''; return; }
        Hub.api('/api/auth/exists?u=' + encodeURIComponent(u)).then(function (r) { if (my !== seq || !r || !r.ok) return; setNew(!r.exists, u); });
      }
      var checkSoon = Hub.debounce ? Hub.debounce(check, 300) : check;
      user.addEventListener('input', checkSoon); user.addEventListener('change', check); user.addEventListener('blur', check);
      var form = h('form', { novalidate: true }, [h('label', { class: 'field' }, [h('span', { text: 'Username' }), user]), h('label', { class: 'field' }, [h('span', { text: 'Password' }), pass]), hint, err2, go]);
      form.addEventListener('submit', function (e) {
        e.preventDefault(); err2.textContent = ''; var u = user.value.trim(), p = pass.value; if (!u || !p) { err2.textContent = 'Enter a username and password.'; return; }
        go.disabled = true;
        Hub.api('/api/auth/enter', { body: { username: u, password: p } }).then(function (r) {
          go.disabled = false;
          if (r && r.ok) { if (r.token) Hub.ls.setRaw('sh_token', r.token); if (Hub.rememberAccount) Hub.rememberAccount(r.username || u); if (r.created && r.recoveryCode) { shownCode = r.recoveryCode; mode = 'code'; build(); } else finish(); }
          else if (r && r.error === 'banned' && window.SHPunish && r.username) { var ap = r.appeal; SHPunish.show({ kind: 'ban', title: 'This account is banned', reason: r.reason ? 'Reason: ' + r.reason : 'A staff member banned this account.', until: r.until || 0, said: ap && (ap.scope === 'casino' || ap.scope === 'discord') ? ap.text : '', appeal: ap, onDone: function () { SHPunish.hide('ban'); }, button: { text: 'Back to sign in', onClick: function () { SHPunish.hide('ban'); } } }); err2.textContent = (r && r.message) || ''; }
          else err2.textContent = (r && r.message) || (r && r.error === 'network' ? 'Could not reach ScrollHub. Check your connection.' : 'Something went wrong. Try again.');
        });
      });
      card.appendChild(form);
      card.appendChild(h('p', { class: 'swap', style: 'margin-top:10px' }, [h('button', { class: 'link', type: 'button', text: 'Forgot your password?', onclick: function () { mode = 'recover'; build(); } })]));
      setTimeout(function () { try { user.focus({ preventScroll: true }); } catch (e) {} }, 400);
    }
    build(); host.appendChild(card);
    function finish() { host.hidden = true; Hub.loadMe().then(function () { startApp(true); }); }
  }
  Hub.showLogin = showLogin;

  // ---------- profile menu ----------
  Hub.profileMenu = function (anchor) {
    var m = Hub.me, items = [{ label: 'View profile', icon: 'user', fn: function () { location.hash = '#/profile'; } }, { label: 'My Rewards', icon: 'gift', fn: Hub.rewardsModal }, { label: 'Redeem a code', icon: 'ticket', fn: Hub.redeemModal }, { label: 'Friends', icon: 'users', fn: function () { location.hash = '#/friends'; } }, { label: 'Merge accounts', icon: 'users', fn: function () { Hub.mergeModal(); } }];
    if (window.ShStealth && !window.ShStealth.inFrame()) items.splice(1, 0, { label: 'Hide this tab', icon: 'shield', fn: function () { window.ShStealth.cloak(); } });
    if (m.role) items.splice(1, 0, { label: 'Admin tools', icon: 'shield', fn: function () { location.hash = '#/admin'; } });
    if (m.owner) items.push({ label: 'Owner tools', icon: 'hammer', fn: function () { Hub.settingsModal('owner'); } });
    if (Hub.menuExtras) Hub.menuExtras(items, m);
    items.push({ label: 'Settings', icon: 'settings', fn: function () { Hub.settingsModal('account'); } }, { label: 'Support', icon: 'life-buoy', fn: Hub.supportModal }, { label: 'Feedback', icon: 'message-square', fn: Hub.feedbackModal }, { sep: true });
    if (m.kind === 'user') items.push({ label: 'Sign out', icon: 'log-out', fn: signOut }); else items.push({ label: 'Sign in or switch account', icon: 'log-out', fn: signOut });
    Hub.menu(anchor, items, { align: window.innerWidth > 760 ? 'left' : 'left' });
  };
  function signOut() {
    Hub.api('/api/auth/logout', { body: {} }).then(function () {
      Hub.ls.del('sh_token'); ['sh_sid', 'sh_cid', 'sh_nick'].forEach(function (n) { document.cookie = n + '=;Path=/;Max-Age=0;SameSite=Lax'; });
      Hub.me = { kind: 'none', id: '', name: '', owner: false }; Hub.dcReset && Hub.dcReset(); Hub.wallet = null; Hub.friends = { friends: [], incoming: [], outgoing: [], guest: true, loaded: true }; Hub.closeFly(); showLogin();
    });
  }

  // ---------- rewards + redeem ----------
  Hub.rewardsModal = function () {
    var body = h('div', { class: 'mbody' }, [h('h3', { text: 'My Rewards' }), h('p', { class: 'hint', text: 'Come back every day to keep your streak going.' }), Hub.rewardCard()]);
    var m = Hub.modal(body, { small: true, label: 'My Rewards' });
    var inp = h('input', { class: 'input', placeholder: 'Enter a code', maxlength: '24', 'aria-label': 'Redeem code', autocapitalize: 'characters', autocomplete: 'off' }), go = h('button', { class: 'btn primary', type: 'button', text: 'Redeem' });
    go.addEventListener('click', function () { if (!inp.value.trim()) return; go.disabled = true; Hub.redeem(inp.value.trim()).then(function (r) { go.disabled = false; if (r && r.ok) inp.value = ''; }); });
    body.appendChild(h('h4', { text: 'Redeem a code' })); body.appendChild(h('div', { style: 'display:flex;gap:10px' }, [inp, go]));
    Hub.on('wallet', function () { if (!body.isConnected) return; var old = $('.reward', body); if (old) old.replaceWith(Hub.rewardCard()); });
  };
  // ---- Merge accounts: bring another account (a second account, or one from before the reset) into this one.
  // Accounts that signed in on this device are offered as quick picks; the browser can fill saved logins.
  function knownAccounts() { var a = Hub.ls.get('sh_known_accounts', []); return Array.isArray(a) ? a : []; }
  Hub.rememberAccount = function (name) {
    if (!name) return; var a = knownAccounts().filter(function (x) { return String(x).toLowerCase() !== String(name).toLowerCase(); });
    a.unshift(String(name)); Hub.ls.set('sh_known_accounts', a.slice(0, 8));
  };
  Hub.mergeModal = function (o) {
    o = o || {}; if (Hub.me.kind !== 'user') return;
    var user = h('input', { class: 'input', name: 'username', placeholder: 'Username of the other account', autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Other account username' });
    var pw = h('input', { class: 'input', type: 'password', name: 'password', placeholder: 'Its password', autocomplete: 'current-password', 'aria-label': 'Other account password', style: 'margin-top:8px' });
    var msg = h('p', { class: 'hint', style: 'min-height:20px;color:#ff8a8a;margin:8px 0 0' });
    var go = h('button', { class: 'btn primary block', type: 'submit', style: 'margin-top:12px', text: 'Merge into ' + Hub.me.name });
    var picks = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px' });
    function pick(name, label) {
      var b = h('button', { class: 'btn sm ghost', type: 'button', text: label || name });
      b.addEventListener('click', function () { user.value = name; pw.value = ''; msg.textContent = ''; pw.focus(); }); picks.appendChild(b);
    }
    if (o.old) pick(Hub.me.name, Hub.me.name + ' (before the reset)');
    knownAccounts().forEach(function (n) { if (String(n).toLowerCase() !== String(Hub.me.name).toLowerCase()) pick(n); });
    var intro;
    if (o.old) {
      var have = [Hub.num(o.old.coins || 0) + ' Scrolls']; if (o.old.items) have.push(Hub.num(o.old.items) + ' item' + (o.old.items === 1 ? '' : 's')); if (o.old.chips) have.push(Hub.num(o.old.chips) + ' Poker Chips');
      intro = h('p', { class: 'hint', text: 'Your ' + Hub.me.name + ' account from before the reset is still here. It has ' + have.join(', ') + '. Type the password it used to merge it back in.' });
      user.value = Hub.me.name;
    } else intro = h('p', { class: 'hint', text: 'Bring another account’s Scrolls, items and Poker Chips into ' + Hub.me.name + '. You need that account’s password.' });
    var form = h('form', { autocomplete: 'on' }, [user, pw, msg, go]);
    var parts = [h('h3', { text: o.old ? 'Merge your old account' : 'Merge accounts' }), intro];
    if (picks.children.length) { parts.push(h('div', { class: 'hint', style: 'margin-top:8px', text: 'Pick an account, or type a username:' })); parts.push(picks); }
    parts.push(form, h('p', { class: 'hint', style: 'margin-top:10px;font-size:12px', text: 'You keep the higher Scroll balance, and every item and Poker Chip from both. The merged account can’t be signed into afterwards.' }));
    var later = null;
    if (o.old) { later = h('button', { class: 'btn ghost block', type: 'button', style: 'margin-top:8px', text: 'Not now' }); parts.push(later); }
    var m = Hub.modal(h('div', { class: 'mbody' }, parts), { small: true, label: 'Merge accounts' });
    if (later) later.addEventListener('click', function () { try { sessionStorage.setItem('sh_old_later', Hub.me.name); } catch (e) {} m.close(); });
    setTimeout(function () { try { (user.value ? pw : user).focus(); } catch (e) {} }, 50);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!user.value.trim()) { msg.textContent = 'Type the username of the account to merge.'; return; }
      if (!pw.value) { msg.textContent = 'Type that account’s password.'; return; }
      go.disabled = true; msg.textContent = '';
      Hub.api('/api/auth/merge', { method: 'POST', body: { username: user.value.trim(), password: pw.value } }).then(function (r) {
        go.disabled = false;
        if (!r || !r.ok) { msg.textContent = (r && r.message) || 'That did not work. Try again.'; return; }
        if (r.token) Hub.ls.setRaw('sh_token', r.token);
        var gone = String(r.merged || '').toLowerCase(), mine = String(Hub.me.name).toLowerCase();
        if (gone !== mine) Hub.ls.set('sh_known_accounts', knownAccounts().filter(function (x) { return String(x).toLowerCase() !== gone; }));
        m.close(); Hub.toast('Merged ' + r.merged + ' into ' + Hub.me.name + '!'); setTimeout(function () { location.reload(); }, 1300);
      });
    });
  };
  // A pre-reset account with this name is waiting: open the merge window by itself (once per visit).
  var oldChecked = false;
  Hub.checkOldAccount = function (force) {
    if (Hub.me.kind !== 'user' || (oldChecked && !force)) return; oldChecked = true;
    Hub.rememberAccount(Hub.me.name);
    try { if (!force && sessionStorage.getItem('sh_old_later') === Hub.me.name) return; } catch (e) {}
    Hub.api('/api/auth/oldaccount').then(function (x) { if (x && x.found) Hub.mergeModal({ old: x }); });
  };
  // Wait until the intro animation and the sign-in screen are gone, so the pop-up isn't hidden behind them.
  function screenClear() {
    var b = document.getElementById('boot'), l = document.getElementById('login');
    var gone = function (el) { if (!el || el.hidden) return true; var cs = getComputedStyle(el); return cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0; };
    return gone(b) && gone(l);
  }
  setInterval(function () { if (!oldChecked && !Hub.booting && Hub.me && Hub.me.kind === 'user' && screenClear()) Hub.checkOldAccount(); }, 1500);
  Hub.redeemModal = function () {
    var inp = h('input', { class: 'input', placeholder: 'Enter your code', maxlength: '24', 'aria-label': 'Code', autocapitalize: 'characters', autocomplete: 'off' }), go = h('button', { class: 'btn primary block', type: 'button', style: 'margin-top:12px', text: 'Redeem' });
    var body = h('div', { class: 'mbody' }, [h('h3', { text: 'Redeem a code' }), h('p', { class: 'hint', text: 'Event codes give you Scrolls. Codes are shared on special occasions.' }), inp, go]); var m = Hub.modal(body, { small: true, label: 'Redeem a code' });
    function run() { if (!inp.value.trim()) return; go.disabled = true; Hub.redeem(inp.value.trim()).then(function (r) { go.disabled = false; if (r && r.ok) m.close(); }); }
    go.addEventListener('click', run); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
  };

  // ---------- notifications ----------
  Hub.notifFlyout = function (anchor) {
    var unreadOnly = false, body = h('div', { class: 'fly-b' }), wrap = h('div');
    function paintN() {
      Hub.clear(body); var list = Hub.notifs().filter(function (n) { return !unreadOnly || n.unread; });
      if (!list.length) { body.appendChild(h('div', { class: 'empty', style: 'padding:36px 10px;border:0;background:none' }, [icon('bell'), h('h3', { text: unreadOnly ? 'No unread notifications' : 'You are all caught up' })])); return; }
      list.slice(0, 20).forEach(function (n) {
        var ico = n.game && n.game.art && n.type !== 'daily' ? Hub.artEl(n.game, 'ni', true) : h('div', { class: 'ni' }, icon(n.icon || 'bell'));
        var acts = null;
        if (n.type === 'daily') acts = h('div', { class: 'acts' }, [h('button', { class: 'btn sm primary', type: 'button', text: 'Claim', onclick: function () { Hub.claimDaily().then(paintN); } }), h('button', { class: 'btn sm', type: 'button', text: 'Dismiss', onclick: function () { Hub.dismiss(n.id); paintN(); } })]);
        else if (n.type === 'update') acts = h('div', { class: 'acts' }, [h('button', { class: 'btn sm primary', type: 'button', text: 'Update', onclick: function () { Hub.install(n.game); Hub.dismiss(n.id); paintN(); } }), h('button', { class: 'btn sm', type: 'button', text: 'Dismiss', onclick: function () { Hub.dismiss(n.id); paintN(); } })]);
        else if (n.type === 'friend') acts = h('div', { class: 'acts' }, [h('button', { class: 'btn sm primary', type: 'button', text: 'Accept', onclick: function () { Hub.api('/api/friends/accept', { body: { id: n.friend.id } }).then(function () { Hub.loadFriends().then(paintN); }); } }), h('button', { class: 'btn sm', type: 'button', text: 'Decline', onclick: function () { Hub.api('/api/friends/decline', { body: { id: n.friend.id } }).then(function () { Hub.loadFriends().then(paintN); }); } })]);
        else if (n.type === 'subs') acts = h('div', { class: 'acts' }, [h('a', { class: 'btn sm primary', href: n.href, text: 'Review', onclick: function () { Hub.closeFly(); } })]);
        else if (n.href) acts = h('div', { class: 'acts' }, [h('a', { class: 'btn sm primary', href: n.href, text: n.hrefLabel || 'View', onclick: function () { Hub.closeFly(); } }), h('button', { class: 'btn sm', type: 'button', text: 'Dismiss', onclick: function () { Hub.dismiss(n.id); paintN(); } })]);
        else acts = n.game ? h('div', { class: 'acts' }, [h('a', { class: 'btn sm', href: '#/game/' + encodeURIComponent(n.game.id), text: 'View', onclick: function () { Hub.closeFly(); } }), h('button', { class: 'btn sm', type: 'button', text: 'Dismiss', onclick: function () { Hub.dismiss(n.id); paintN(); } })]) : null;
        body.appendChild(h('div', { class: 'nt' + (n.unread ? ' unread' : '') }, [ico, h('div', { class: 'nb' }, [h('div', { class: 'nt1', text: n.title }), h('div', { class: 'nt2', text: n.body }), acts]), h('span', { class: 'tm', text: Hub.ago(n.ts) })]));
      });
    }
    var sw = Hub.toggle('Show unread only', '', false, function (v) { unreadOnly = v; paintN(); }); sw.style.margin = '0 12px 10px'; sw.style.width = 'calc(100% - 24px)';
    var head = h('div', { class: 'fly-h' }, [h('span', { text: 'Notifications' }), h('span', { class: 'sp' }), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Notification settings', onclick: function () { Hub.closeFly(); Hub.settingsModal('notifications'); } }, icon('ellipsis')), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Close', onclick: Hub.closeFly }, icon('x'))]);
    wrap.appendChild(head); wrap.appendChild(sw); wrap.appendChild(body); paintN();
    var f = Hub.flyout(anchor, wrap, { label: 'Notifications', onClose: Hub.markSeen });
    if (window.innerWidth > 760) { var r = anchor.getBoundingClientRect(); f.el.style.left = Math.min(r.right + 14, window.innerWidth - f.el.offsetWidth - 10) + 'px'; f.el.style.top = Math.max(10, r.top) + 'px'; }
  };

  // ---------- friends (a page in the main menu; the floating bar is gone) ----------
  Hub.friendsPanel = function () { location.hash = '#/friends'; };
  function syncFriendsUi() {
    var n = $('.nav a[href="#/friends"]');
    if (n) { var d = $('.dot', n), req = Hub.friends.incoming.length; if (req && !d) n.appendChild(h('i', { class: 'dot plain nav-dot' })); else if (!req && d) d.remove(); }
    if (Hub.parse().name === 'friends' && Hub.ready && !document.querySelector('.fr-page input:focus')) Hub.render(true);
  }
  Hub.on('friends', syncFriendsUi);
  var lastFrLoad = 0;
  Hub.views.friends = function () {
    if (Hub.me.kind === 'user' && Date.now() - lastFrLoad > 15000) { lastFrLoad = Date.now(); Hub.loadFriends(); }
    var v = h('div', { class: 'fr-page' }), F = Hub.friends;
    v.appendChild(h('h1', { class: 'page', text: 'Friends' }));
    v.appendChild(h('p', { class: 'page-sub', text: 'See who is online, jump into a chat, or add someone new.' }));
    if (Hub.me.kind !== 'user') { v.appendChild(Hub.emptyState('users', 'Sign in to add friends', 'Friends need an account so they can find you.', h('button', { class: 'btn primary', type: 'button', text: 'Sign in', onclick: function () { signOut(); } }))); return v; }
    var inp = h('input', { class: 'input', placeholder: 'Add a friend by username', maxlength: '20', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Friend username' }), add = h('button', { class: 'btn primary', type: 'button', text: 'Send request' });
    function doAdd() { var u = inp.value.trim(); if (!u) return; add.disabled = true; Hub.api('/api/friends/add', { body: { username: u } }).then(function (r) { add.disabled = false; if (r && r.error) Hub.toast(r.message || 'Could not add that player', { bad: true }); else { Hub.toast('Request sent to ' + u, { icon: 'user-plus' }); inp.value = ''; Hub.loadFriends(); } }); }
    add.addEventListener('click', doAdd); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') doAdd(); });
    v.appendChild(h('div', { class: 'fr-card' }, [h('div', { class: 'fr-add2' }, [inp, add])]));
    function person(f, extra, sub) {
      return h('div', { class: 'fr-row' }, [h('a', { class: 'fr-who', href: '#/profile/' + encodeURIComponent(f.username) }, [h('span', { class: 'avatar' + (f.online ? ' live' : ''), text: Hub.initials(f.username) }), h('div', { class: 'sp' }, [h('div', { class: 'nn', text: f.username }), h('div', { class: 'aa' + (!sub && f.online ? ' on' : ''), text: sub || (f.online ? (Hub.clean(f.activity) || 'Online') : 'Offline') })])]), h('div', { class: 'fr-acts' }, extra)]);
    }
    if (F.incoming.length) {
      var rq = h('div', { class: 'fr-list' });
      F.incoming.forEach(function (f) { rq.appendChild(person(f, [h('button', { class: 'btn sm primary', type: 'button', text: 'Accept', onclick: function () { Hub.api('/api/friends/accept', { body: { id: f.id } }).then(function () { Hub.loadFriends(); }); } }), h('button', { class: 'btn sm', type: 'button', text: 'Decline', onclick: function () { Hub.api('/api/friends/decline', { body: { id: f.id } }).then(function () { Hub.loadFriends(); }); } })], 'Wants to be your friend')); });
      v.appendChild(h('div', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: 'Requests (' + F.incoming.length + ')' })), h('div', { style: 'height:12px' }), rq]));
    }
    var on = F.friends.filter(function (f) { return f.online; }), off = F.friends.filter(function (f) { return !f.online; });
    function msgBtn(f) { return h('button', { class: 'btn sm', type: 'button', onclick: function () { if (Hub.openDm) Hub.openDm(f.username); } }, [Hub.icon('message-square'), 'Message']); }
    function group(title, list, emptyText) {
      var box = h('div', { class: 'fr-list' });
      if (!list.length) box.appendChild(h('p', { class: 'fr-none', text: emptyText })); else list.forEach(function (f) { box.appendChild(person(f, [msgBtn(f), h('a', { class: 'btn sm ghost', href: '#/profile/' + encodeURIComponent(f.username), text: 'Profile' })])); });
      return h('div', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: title })), h('div', { style: 'height:12px' }), box]);
    }
    v.appendChild(group('Online (' + on.length + ')', on, F.friends.length ? 'Nobody is online right now.' : 'No friends yet. Add someone above.'));
    if (off.length) v.appendChild(group('Offline (' + off.length + ')', off, ''));
    if (F.outgoing && F.outgoing.length) v.appendChild(h('div', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: 'Sent requests' })), h('div', { style: 'height:12px' }), h('p', { class: 'fr-none', text: F.outgoing.map(function (f) { return f.username; }).join(', ') + '. Waiting for them to accept.' })]));
    return v;
  };

  // ---------- profile page ----------
  Hub.views.profile = function (a) {
    var who = a[0] ? a[0] : Hub.me.name, mine = !a[0] || String(a[0]).toLowerCase() === String(Hub.me.name).toLowerCase(), v = h('div'), host = h('div');
    v.appendChild(host); host.appendChild(h('div', { class: 'skel', style: 'height:200px' }));
    function draw(u) {
      Hub.clear(host); var banner = h('div', { class: 'pf-banner' }), bsrc = mine ? Hub.me.banner : (u && (u.banner || (u.cosmetics && u.cosmetics.banner && u.cosmetics.banner.url))) || '';
      if (bsrc) banner.appendChild(h('img', { src: bsrc, alt: '', onerror: function (e) { e.target.remove(); } }));
      if (mine && Hub.me.kind === 'user') banner.appendChild(h('button', { class: 'btn sm edit', type: 'button', onclick: function () { pickImage('banner'); } }, [icon('camera'), 'Change banner']));
      host.appendChild(banner);
      var av = mine ? Hub.avatarEl('lg') : Hub.avatarEl('lg', { name: who, avatar: u && u.avatar, color: u && u.cosmetics && u.cosmetics.color });
      var coins = mine ? (Hub.wallet && Hub.wallet.profile ? Hub.wallet.profile.coins : null) : (u && u.coins);
      var head = h('div', { class: 'pf-head' }, [av, h('div', { class: 'nm' }, [h('h1', { text: who }), h('div', { class: 'sub', text: mine ? (Hub.me.kind === 'user' ? 'ScrollHub account' : 'Guest') : (u && u.online ? 'Online now' : 'Offline') })])]);
      if (mine) head.appendChild(h('div', { class: 'pf-edit' }, [Hub.me.kind === 'user' ? h('button', { class: 'btn sm', type: 'button', onclick: function () { pickImage('avatar'); } }, [icon('camera'), 'Change picture']) : null, h('button', { class: 'btn sm', type: 'button', onclick: function () { Hub.settingsModal('account'); } }, [icon('settings'), 'Edit profile'])]));
      if (!mine && Hub.me.kind === 'user') head.appendChild(h('div', { class: 'pf-edit' }, h('button', { class: 'btn sm ghost', type: 'button', onclick: function () { Hub.reportModal && Hub.reportModal({ username: who }); } }, [icon('flag'), 'Report'])));
      host.appendChild(head);
      if (Hub.creatorChip) Hub.creatorChip(who, head.querySelector('.nm .sub'));
      var stats = h('div', { class: 'stats' }); function st(k, val) { stats.appendChild(h('div', { class: 'stat' }, [h('div', { class: 'k', text: k }), h('div', { class: 'v', text: val }) ])); }
      st('Scrolls', coins != null ? Hub.num(coins) : 'n/a');
      if (mine) { st('Games installed', String(Object.keys(Hub.lib.inst).length)); st('Games played', String(Object.keys(Hub.lib.plays).length)); st('Daily streak', Hub.wallet && Hub.wallet.profile ? String(Hub.wallet.profile.streak || 0) : '0'); }
      else if (u) { st('Rank', u.rank ? '#' + u.rank : 'Unranked'); st('Achievements', u.achCount + ' / ' + u.achTotal); st('Member since', u.createdAt ? Hub.dateShort(u.createdAt) : 'n/a'); }
      host.appendChild(stats);
      if (mine) {
        var rec = Hub.recents(14), r = Hub.row('Recently played', rec, {}); if (r) host.appendChild(r);
        host.appendChild(h('div', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: 'Achievements' })), h('div', { style: 'height:12px' }), h('div', { class: 'ach', id: 'achBox' }, h('div', { class: 'skel', style: 'height:84px' }))]));
        Hub.api('/api/achievements').then(function (r2) { var box = $('#achBox'); if (!box) return; Hub.clear(box); var list = (r2 && r2.achievements) || []; if (!list.length) { box.appendChild(h('p', { style: 'color:var(--text2)', text: 'Play games to unlock achievements.' })); return; } list.sort(function (x, y) { return (y.unlocked ? 1 : 0) - (x.unlocked ? 1 : 0); }).slice(0, 24).forEach(function (x) { var pct = x.progress ? Math.round(x.progress.current / x.progress.target * 100) : 100; box.appendChild(h('div', { class: 'a' + (x.unlocked ? '' : ' lock') }, [h('div', { class: 'ai' }, icon(x.unlocked ? 'trophy' : 'lock')), h('div', { style: 'min-width:0;flex:1' }, [h('div', { class: 'n', text: Hub.clean(x.name) }), h('div', { class: 'd', text: Hub.clean(x.desc) }), x.unlocked ? null : h('div', { class: 'mini-bar pb' }, h('i', { style: 'width:' + pct + '%' }))])])); }); });
      } else if (u && u.badges && u.badges.length) {
        host.appendChild(h('div', { class: 'sec' }, [h('div', { class: 'sec-h' }, h('h2', { text: 'Achievements' })), h('div', { style: 'height:12px' }), h('div', { class: 'ach' }, u.badges.slice(0, 18).map(function (b) { return h('div', { class: 'a' }, [h('div', { class: 'ai' }, icon('trophy')), h('div', {}, [h('div', { class: 'n', text: Hub.clean(b.name) }), h('div', { class: 'd', text: b.rarity || '' })])]); }))]));
      }
    }
    if (mine || !a[0]) draw(null); else Hub.api('/api/user/' + encodeURIComponent(who)).then(function (u) { if (u && u.username) draw(u); else { Hub.clear(host); host.appendChild(Hub.emptyState('user', 'Player not found', 'That profile does not exist or is private.', h('a', { class: 'btn primary', href: '#/home', text: 'Back to Home' }))); } });
    if (mine && Hub.me.kind !== 'none') Hub.loadWallet().then(function () { if (Hub.parse().name === 'profile') draw(null); });
    return v;
  };
  function pickImage(kind) {
    var inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none' }); document.body.appendChild(inp);
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      var W = kind === 'banner' ? 1200 : 320, H = kind === 'banner' ? 360 : 320, img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'), s = Math.max(W / img.width, H / img.height), w = img.width * s, hh = img.height * s; x.drawImage(img, (W - w) / 2, (H - hh) / 2, w, hh); URL.revokeObjectURL(url);
        c.toBlob(function (b) { if (!b) { Hub.toast('Could not read that image', { bad: true }); return; } Hub.api('/api/me/' + kind, { raw: b }).then(function (r) { var k = kind === 'banner' ? 'banner_url' : 'avatar_url'; if (r && r[k]) { Hub.me[kind === 'banner' ? 'banner' : 'avatar'] = r[k]; Hub.toast(kind === 'banner' ? 'Banner updated' : 'Profile picture updated'); if (kind !== 'banner') Hub.emit('avatar'); Hub.renderChrome(); if (Hub.parse().name === 'profile') Hub.render(true); } else Hub.toast((r && r.error) || 'Upload failed', { bad: true }); }); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { Hub.toast('Could not read that image', { bad: true }); }; img.src = url;
    });
    inp.click();
  }

  // ---------- settings ----------
  var SET_TABS = [['account', 'Account'], ['app', 'App'], ['privacy', 'Panic and cloak'], ['notifications', 'Notifications'], ['storage', 'Storage and updates'], ['access', 'Accessibility'], ['about', 'About']];
  Hub.settingsModal = function (tab) {
    var tabs = SET_TABS.slice(); if (Hub.me.owner) tabs.splice(6, 0, ['owner', 'Owner']);
    var nav = h('div', { class: 'mnav' }, [h('h2', { text: 'Settings' })]), body = h('div', { class: 'mbody' }), cur = tab || 'account';
    function pane() {
      $$('button', nav).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === cur); }); Hub.clear(body); var fn = PANES[cur]; if (fn) fn(body, pane); body.scrollTop = 0;
    }
    tabs.forEach(function (t) { nav.appendChild(h('button', { type: 'button', 'data-t': t[0], text: t[1], onclick: function () { cur = t[0]; pane(); } })); });
    var wrap = h('div', { style: 'display:contents' }, [nav, body]); Hub.modal(wrap, { label: 'Settings' }); pane();
  };
  function kv(l, d, ctrl) { return h('div', { class: 'kv' }, [h('div', { class: 'l' }, [h('b', { text: l }), d ? h('span', { text: d }) : null]), ctrl]); }
  var PANES = {
    account: function (b) {
      var m = Hub.me; b.appendChild(h('h3', { text: 'Account' }));
      b.appendChild(h('div', { class: 'acct' }, [Hub.avatarEl('lg'), h('div', {}, [h('div', { style: 'font-size:20px;font-weight:700', text: m.name || 'Guest' }), h('div', { style: 'color:var(--text2)', text: m.kind === 'user' ? 'ScrollHub account' : 'Guest on this device' }), m.kind === 'user' ? h('div', { style: 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap' }, [h('button', { class: 'btn sm', type: 'button', text: 'Change picture', onclick: function () { pickImage('avatar'); } }), h('button', { class: 'btn sm', type: 'button', text: 'Change banner', onclick: function () { pickImage('banner'); } })]) : null])]));
      if (m.kind === 'guest') {
        var nick = h('input', { class: 'input', value: m.name, maxlength: '16', 'aria-label': 'Nickname' }), save = h('button', { class: 'btn primary sm', type: 'button', text: 'Save nickname' });
        save.addEventListener('click', function () { Hub.api('/api/arcade/nick', { body: { nick: nick.value } }).then(function (r) { if (r && r.ok) { Hub.me.name = r.nick; Hub.toast('Nickname saved'); Hub.renderChrome(); } else Hub.toast((r && r.error) || 'Could not save', { bad: true }); }); });
        b.appendChild(h('h4', { text: 'Nickname' })); b.appendChild(h('div', { style: 'display:flex;gap:10px' }, [nick, save]));
        b.appendChild(h('h4', { text: 'Create an account' })); b.appendChild(h('p', { class: 'hint', text: 'An account keeps your Scrolls, friends and library on every device.' })); b.appendChild(h('button', { class: 'btn primary', type: 'button', text: 'Sign in or create account', onclick: function () { signOut(); } }));
      } else if (m.kind === 'user') {
        b.appendChild(h('h4', { text: 'Profile' }));
        b.appendChild(kv('Public profile', 'Let other players see your profile page.', Hub.toggle('', '', m.pub, function (v) { Hub.me.pub = v; Hub.api('/api/me', { body: { profile_public: v, profile_color: m.color } }); })));
        var colors = ['#3b82f6', '#06b6d4', '#6366f1', '#0ea5e9', '#2563eb', '#14b8a6'], cw = h('div', { style: 'display:flex;gap:8px' });
        colors.forEach(function (c) { var bb = h('button', { type: 'button', 'aria-label': 'Color ' + c, style: 'width:30px;height:30px;border-radius:50%;background:' + c + ';box-shadow:' + (m.color === c ? '0 0 0 3px #04070e,0 0 0 5px #fff' : 'inset 0 1px 0 rgba(255,255,255,.35)') }); bb.addEventListener('click', function () { Hub.me.color = c; Hub.api('/api/me', { body: { profile_public: m.pub, profile_color: c } }); Hub.renderChrome(); PANES.account(Hub.clear($('.mbody')), null); }); cw.appendChild(bb); });
        b.appendChild(kv('Avatar color', 'Used when you have no picture.', cw));
        b.appendChild(h('h4', { text: 'Password' }));
        var cur = h('input', { class: 'input', type: 'password', placeholder: 'Current password', autocomplete: 'current-password', 'aria-label': 'Current password' }), nw = h('input', { class: 'input', type: 'password', placeholder: 'New password (6+ characters)', autocomplete: 'new-password', style: 'margin-top:10px', 'aria-label': 'New password' }), pb = h('button', { class: 'btn sm', type: 'button', style: 'margin-top:12px', text: 'Change password' });
        pb.addEventListener('click', function () { Hub.api('/api/auth/change-password', { body: { current: cur.value, new: nw.value } }).then(function (r) { if (r && r.ok) { Hub.toast('Password changed'); cur.value = nw.value = ''; } else Hub.toast((r && r.message) || 'Could not change password', { bad: true }); }); });
        b.appendChild(cur); b.appendChild(nw); b.appendChild(pb);
        b.appendChild(h('h4', { text: 'Recovery code' }));
        var rcInfo = h('p', { class: 'hint', text: 'Checking…' }), rcBox = h('div'), rcPw = h('input', { class: 'input', type: 'password', placeholder: 'Your password', autocomplete: 'current-password', 'aria-label': 'Your password to make a recovery code' }), rcBtn = h('button', { class: 'btn', type: 'button', style: 'margin-top:10px', text: 'Make a recovery code' });
        Hub.api('/api/auth/recovery-status').then(function (r) { rcInfo.textContent = r && r.has ? 'You have a recovery code. Making a new one replaces the old one.' : 'You do not have a recovery code yet. Make one so you can get back in if you forget your password.'; });
        rcBtn.addEventListener('click', function () { Hub.api('/api/auth/recovery-code', { body: { current: rcPw.value } }).then(function (r) { if (r && r.ok) { rcPw.value = ''; Hub.clear(rcBox); rcBox.appendChild(h('p', { class: 'hint', text: 'Save this now. It is shown only once.' })); rcBox.appendChild(Hub.recoveryBox(r.code)); rcInfo.textContent = 'Your recovery code is ready.'; } else Hub.toast((r && r.message) || 'Could not make a code', { bad: true }); }); });
        b.appendChild(rcInfo); b.appendChild(rcPw); b.appendChild(rcBtn); b.appendChild(rcBox);
      }
      b.appendChild(h('h4', { text: 'Redeem a code' })); b.appendChild(h('button', { class: 'btn', type: 'button', text: 'Redeem', onclick: Hub.redeemModal }));
    },
    app: function (b) {
      b.appendChild(h('h3', { text: 'App' }));
      b.appendChild(h('h4', { text: 'Clips' }));
      var clipOn = (function () { try { return localStorage.getItem('sh_clips') !== 'off'; } catch (e) { return true; } })();
      b.appendChild(kv('Record clips in games', 'Keeps the last 15 seconds so F8 or the 🎬 button can save them. Turn off if games feel slow.', Hub.toggle('', '', clipOn, function (v) { try { localStorage.setItem('sh_clips', v ? 'on' : 'off'); } catch (e) {} })));
      var clipBox = h('div', { class: 'shclips' });
      b.appendChild(kv('My clips', 'Clips you shared. Anyone with a link can watch it.', h('button', { class: 'btn sm', type: 'button', text: 'Show', onclick: function (ev) { ev.target.disabled = true; Hub.api('/api/clips/mine').then(function (r) { ev.target.disabled = false; Hub.clear(clipBox); var L = (r && r.clips) || []; if (!L.length) { clipBox.appendChild(h('p', { class: 'hint', text: 'No clips yet. In a game, press F8 or the 🎬 button to clip the last 15 seconds.' })); return; }
        L.forEach(function (c) { var row = h('div', { class: 'kv' }, [h('div', { class: 'l', style: 'display:flex;gap:10px;align-items:center' }, [c.thumb ? h('img', { src: c.thumb, alt: '', style: 'width:88px;height:50px;object-fit:cover;border-radius:8px;flex:none' }) : null, h('div', {}, [h('b', { text: c.title }), h('span', { text: c.gameName + ' · ' + (Hub.ago(c.created) === 'now' ? 'just now' : Hub.ago(c.created) + ' ago') + ' · ' + c.views + (c.views === 1 ? ' view' : ' views') })])]), h('div', { class: 'adm-row', style: 'gap:6px' }, [h('a', { class: 'btn sm', href: c.url, target: '_blank', rel: 'noopener', text: 'Open' }), h('button', { class: 'btn sm', type: 'button', text: 'Copy link', onclick: function (e2) { var u = location.origin + c.url; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { Hub.toast('Link copied'); }, function () { Hub.toast(u); }); } }), h('button', { class: 'btn sm danger', type: 'button', text: 'Delete', onclick: function (e2) { if (e2.target.dataset.sure) { fetch('/api/clips/' + c.id + '/delete', { method: 'POST', credentials: 'include' }).then(function () { row.remove(); }); } else { e2.target.dataset.sure = 1; e2.target.textContent = 'Sure?'; } } })])]); clipBox.appendChild(row); }); }); } })));
      b.appendChild(clipBox);
      if (window.SHEmote) { b.appendChild(h('h4', { text: 'Emotes' })); b.appendChild(kv('Emote wheel', 'Pick the 8 emotes you use in every game (hold B), or draw your own.', h('div', { class: 'adm-row', style: 'gap:8px' }, [h('button', { class: 'btn sm', type: 'button', text: 'Set my wheel', onclick: function () { SHEmote.manager('wheel'); } }), h('button', { class: 'btn sm primary', type: 'button', text: 'Make an emote', onclick: function () { SHEmote.manager('make'); } })]))); }
      b.appendChild(h('h4', { text: 'Appearance' }));
      b.appendChild(h('p', { class: 'hint', text: Hub.themeNow().forced ? 'The site owner set the look for everyone right now.' : 'Pick a background and accent color. Only you see your choice.' }));
      b.appendChild(Hub.themePicker({ bg: Hub.prefs.bg || 'auto', accent: Hub.prefs.accent || 'auto', dim: Hub.prefs.dim || 0, url: Hub.ls.raw('sh_hub_bg') || Hub.prefs.bgUrl || '', auto: 'Site default', upload: true,
        onChange: function (part) { if ('bg' in part) Hub.setPref('bg', part.bg); if ('accent' in part) Hub.setPref('accent', part.accent); if ('dim' in part) Hub.setPref('dim', part.dim); if ('url' in part && /^https:/.test(part.url)) Hub.setPref('bgUrl', part.url); } }));
      b.appendChild(h('h4', { text: 'Motion and size' }));
      var autoNote = Hub.slowDevice() ? 'Auto picked Smooth for this device.' : 'Auto picked Fancy for this device.';
      b.appendChild(kv('Battery saver', 'Runs animations at 30 frames a second and at a lower sharpness across the whole site, games included. On by default on iPads and phones. The page reloads when you change it.', Hub.seg([['1', 'On'], ['0', 'Off']], window.SH_SAVER ? '1' : '0', function (v) { try { localStorage.setItem('sh_saver', v); } catch (e) {} if ((v === '1') !== !!window.SH_SAVER) location.reload(); })));
      b.appendChild(kv('Performance', 'Smooth turns off the glass blur and the video background so menus and games run better on slower computers. ' + autoNote, Hub.seg([['auto', 'Auto'], ['lite', 'Smooth'], ['full', 'Fancy']], Hub.prefs.perf || 'auto', function (v) { if (v === 'full') { try { localStorage.removeItem('sh_perf_slow'); } catch (e) {} } Hub.setPref('perf', v); })));
      b.appendChild(kv('Background', 'Looping video behind the hub.', Hub.seg([['on', 'Animated'], ['still', 'Still']], Hub.prefs.video, function (v) { Hub.setPref('video', v); })));
      b.appendChild(kv('Interface size', 'Make everything a little smaller or larger.', Hub.seg([['sm', 'Small'], ['md', 'Default'], ['lg', 'Large']], Hub.prefs.size, function (v) { Hub.setPref('size', v); })));
      b.appendChild(h('h4', { text: 'Ambient mood' }));
      b.appendChild(h('p', { class: 'hint', text: 'A soft color wash over the background, like the room light changing. Follow the clock shifts warm at sunrise and sunset and cool at night.' }));
      b.appendChild(kv('Mood', 'Works with every background.', Hub.seg([['off', 'Off'], ['auto', 'Clock'], ['dawn', 'Dawn'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], Hub.prefs.mood || 'off', function (v) { Hub.setPref('mood', v); })));
      b.appendChild(kv('Strength', 'How strong the tint is.', Hub.seg([['low', 'Subtle'], ['mid', 'Normal'], ['high', 'Strong']], Hub.prefs.moodAmt || 'mid', function (v) { Hub.setPref('moodAmt', v); })));
      b.appendChild(h('h4', { text: 'Sounds' }));
      b.appendChild(h('p', { class: 'hint', text: 'Soft clicks for buttons and whooshes for menus and windows. Pick a pack to hear it. Sounds stay inside ScrollHub and never play over a game.' }));
      b.appendChild(kv('Sound pack', 'Off by default.', Hub.seg(Hub.sounds || [['off', 'Off']], Hub.prefs.sound || 'off', function (v) { Hub.setPref('sound', v); if (v !== 'off' && Hub.sfxPreview) Hub.sfxPreview(v); })));
      var vr = h('input', { type: 'range', min: '0', max: '100', step: '5', class: 'trange vol', 'aria-label': 'Sound volume' }), vt = h('span', { class: 'vol-n' });
      var v0 = Hub.prefs.soundVol; if (typeof v0 === 'string') v0 = { low: 35, mid: 65, high: 100 }[v0]; vr.value = String(v0 >= 0 ? v0 : 65); vt.textContent = vr.value + '%';
      vr.addEventListener('input', function () { vt.textContent = vr.value + '%'; Hub.setPref('soundVol', +vr.value); });
      vr.addEventListener('change', function () { if (Hub.sfx) Hub.sfx('click'); });
      b.appendChild(kv('Volume', 'Quiet is usually enough.', h('div', { class: 'vol-wrap' }, [vr, vt])));
      b.appendChild(kv('Mute while a game is open', 'Keeps clicks and pings out of your game.', Hub.toggle('', '', Hub.prefs.soundMute !== false, function (on) { Hub.setPref('soundMute', on); })));
      b.appendChild(h('h4', { text: 'Fun' }));
      b.appendChild(kv('Cursor effects', 'A trail behind your cursor and a burst when you click.', Hub.seg([['off', 'Off'], ['stars', 'Stars'], ['pixels', 'Pixels'], ['ink', 'Ink'], ['embers', 'Embers']], Hub.prefs.trail || 'off', function (v) { Hub.setPref('trail', v); })));
      b.appendChild(h('h4', { text: 'Home page' }));
      b.appendChild(kv('Layout', 'Reorder or hide the rows on your home page.', h('button', { class: 'btn sm', type: 'button', text: 'Customize home', onclick: function () { if (Hub.homeLayout) Hub.homeLayout(); } })));
      b.appendChild(kv('Recent games in sidebar', 'Show the Most Recent list.', Hub.toggle('', '', Hub.prefs.recents, function (v) { Hub.setPref('recents', v); Hub.renderChrome(); })));
    },
    privacy: function (b, redo) {
      var S = window.ShStealth;
      b.appendChild(h('h3', { text: 'Panic key and hidden tab' }));
      b.appendChild(h('p', { class: 'hint', text: 'Two ways to get out of sight fast. Both work only in this browser.' }));
      b.appendChild(h('h4', { text: 'Panic key' }));
      b.appendChild(h('p', { class: 'hint', text: 'Press it anywhere in ScrollHub, including inside Bedwars, Racing, the casino and most games, and this tab jumps to the safe page below. Pressing it while typing in a box does nothing unless it uses Ctrl, Alt or Cmd. Games from other websites cannot pass key presses through, so click out of them first.' }));
      b.appendChild(kv('Panic key', 'Turn it off if you keep hitting it by accident.', Hub.toggle('', '', Hub.prefs.panicOn !== false, function (v) { Hub.setPref('panicOn', v); })));
      var keyBtn = h('button', { class: 'btn sm', type: 'button' });
      function keyText() { return S ? S.label(S.keyOf(Hub.prefs)) : '`'; }
      keyBtn.textContent = keyText();
      keyBtn.addEventListener('click', function () {
        keyBtn.textContent = 'Press a key...'; keyBtn.disabled = true;
        function onk(e) {
          if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].indexOf(e.key) >= 0) return;
          e.preventDefault(); e.stopPropagation(); document.removeEventListener('keydown', onk, true); keyBtn.disabled = false;
          if (e.key === 'Escape') { Hub.toast('Escape is used to close things. Pick another key.', { bad: true }); keyBtn.textContent = keyText(); return; }
          Hub.setPref('panicKey', { k: e.key, c: e.ctrlKey ? 1 : 0, a: e.altKey ? 1 : 0, s: e.shiftKey ? 1 : 0, m: e.metaKey ? 1 : 0 }); keyBtn.textContent = keyText(); Hub.toast('Panic key set to ' + keyText());
        }
        document.addEventListener('keydown', onk, true);
      });
      b.appendChild(kv('Key', 'Click, then press the key (or a combo like Alt + P) you want.', keyBtn));
      var url = h('input', { class: 'input', type: 'url', placeholder: 'https://www.google.com/', value: Hub.prefs.panicUrl || '', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Safe page address' });
      url.addEventListener('change', function () { var u = S ? S.safeUrl(url.value) : url.value; url.value = u; Hub.setPref('panicUrl', u); Hub.toast('Safe page saved'); });
      b.appendChild(h('div', { class: 'kv', style: 'display:block' }, [h('div', { class: 'l' }, [h('b', { text: 'Safe page' }), h('span', { text: 'Where the panic key takes you. A full address, for example a docs or search site.' })]), h('div', { style: 'margin-top:10px' }, url)]));
      b.appendChild(h('h4', { text: 'Hide in about:blank' }));
      b.appendChild(h('p', { class: 'hint', text: 'Opens ScrollHub inside a blank tab and sends this tab to your safe page. The tab list then shows a plain blank tab instead of the site name and address.' }));
      var framed = S && S.inFrame();
      var title = h('input', { class: 'input', type: 'text', maxlength: '60', placeholder: 'Untitled', value: Hub.prefs.cloakTitle || '', autocomplete: 'off', 'aria-label': 'Tab title in the hidden view' });
      title.addEventListener('change', function () { Hub.setPref('cloakTitle', title.value.replace(/[<>&"]/g, '').slice(0, 60)); Hub.toast('Saved'); });
      b.appendChild(kv(framed ? 'You are in the hidden view' : 'Hide this tab now', framed ? 'This is already the about:blank copy.' : 'Allow pop-ups for this site first if your browser asks.', framed ? null : h('button', { class: 'btn sm primary', type: 'button', text: 'Open hidden view', onclick: function () { if (S) S.cloak(); } })));
      b.appendChild(h('div', { class: 'kv', style: 'display:block' }, [h('div', { class: 'l' }, [h('b', { text: 'Tab title' }), h('span', { text: 'The words on the hidden tab. Leave empty for Untitled.' })]), h('div', { style: 'margin-top:10px' }, title)]));
      b.appendChild(kv('Hide automatically', 'On each visit, the first click opens the hidden view. Needs pop-ups allowed for this site.', Hub.toggle('', '', !!Hub.prefs.cloakAuto, function (v) { Hub.setPref('cloakAuto', v); try { sessionStorage.removeItem('sh_nocloak'); } catch (e) {} })));
    },
    notifications: function (b) {
      b.appendChild(h('h3', { text: 'Notifications' })); b.appendChild(h('p', { class: 'hint', text: 'Choose what shows up in the bell.' }));
      [['nUpd', 'Game updates', 'When an installed game has a new version.'], ['nDaily', 'Daily reward', 'When your reward is ready to claim.'], ['nFriends', 'Friend requests', 'When someone wants to be your friend.'], ['nDiscord', 'Discord pop-ups', 'Show a pop-up for direct messages and mentions while you are playing or browsing. Nothing pops up while Discord is open.'], ['nNews', 'Announcements', 'New versions pushed by ScrollHub.']].forEach(function (x) { b.appendChild(kv(x[1], x[2], Hub.toggle('', '', Hub.prefs[x[0]], function (v) { Hub.setPref(x[0], v); Hub.emit('notifs'); }))); });
      if (Hub.pushSettings) b.appendChild(Hub.pushSettings());
    },
    storage: function (b, redo) {
      b.appendChild(h('h3', { text: 'Storage and updates' }));
      b.appendChild(kv('Automatic updates', 'Download new versions of installed games as soon as they are published.', Hub.toggle('', '', Hub.prefs.auto, function (v) { Hub.setPref('auto', v); })));
      var used = Hub.storageUsed(), n = Object.keys(Hub.lib.inst).length, up = Hub.updatable().length;
      b.appendChild(kv('Installed games', n + (n === 1 ? ' game' : ' games') + ', ' + Hub.bytes(used) + ' on this device.', h('button', { class: 'btn sm', type: 'button', text: 'View', onclick: function () { location.hash = '#/library/queue'; } })));
      b.appendChild(kv('Check for updates', Hub.lib.checked ? 'Last checked ' + Hub.ago(Hub.lib.checked) + ' ago. ' + (up ? up + ' available.' : 'Everything is current.') : 'Not checked yet.', h('button', { class: 'btn sm primary', type: 'button', text: 'Check now', onclick: function (e) { e.currentTarget.disabled = true; Hub.checkUpdates(false).then(function () { redo && redo(); }); } })));
      if (up) b.appendChild(kv('Updates ready', up + (up === 1 ? ' game has' : ' games have') + ' a new version.', h('button', { class: 'btn sm primary', type: 'button', text: 'Update all', onclick: function () { Hub.updateAll(); } })));
      var est = h('span', { text: '' }); b.appendChild(kv('Browser storage', 'Space used by downloaded game files.', est));
      if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(function (e) { est.textContent = Hub.bytes(e.usage || 0) + ' of ' + Hub.bytes(e.quota || 0); }, function () {});
      b.appendChild(h('h4', { text: 'Remove downloads' })); b.appendChild(h('p', { class: 'hint', text: 'Removes every installed game from this device. Your account and progress are not affected.' }));
      b.appendChild(h('button', { class: 'btn danger', type: 'button', text: 'Uninstall all games', onclick: function () { if (!n) { Hub.toast('Nothing is installed'); return; } Hub.uninstallAll(); redo && redo(); } }));
    },
    access: function (b) {
      b.appendChild(h('h3', { text: 'Accessibility' }));
      b.appendChild(kv('Reduce motion', 'Turns off the background video and animations.', Hub.toggle('', '', Hub.prefs.motion === 'reduce', function (v) { Hub.setPref('motion', v ? 'reduce' : 'auto'); })));
      b.appendChild(kv('High contrast', 'Stronger borders and brighter secondary text.', Hub.toggle('', '', !!Hub.prefs.contrast, function (v) { Hub.setPref('contrast', v); })));
      b.appendChild(kv('Interface size', 'Larger text and buttons.', Hub.seg([['sm', 'Small'], ['md', 'Default'], ['lg', 'Large']], Hub.prefs.size, function (v) { Hub.setPref('size', v); })));
    },
    about: function (b) {
      b.appendChild(h('h3', { text: 'About' })); var ref = (Hub.manifest.originals[0] || {}).rev || '';
      b.appendChild(kv('ScrollHub Hub', 'Version ' + Hub.version, h('span', { style: 'color:var(--text3)', text: Hub.deviceName() })));
      b.appendChild(h('h4', { text: 'Credits' })); b.appendChild(h('p', { class: 'hint', text: 'The web game catalog and proxy plumbing come from PeteZah. Interface icons are from Lucide (ISC license). The Original background is a licensed stock loop. The other animated backgrounds are free clips from Mixkit (Mixkit Free License), streamed from their servers. ScrollHub Originals are built by ScrollHub.' }));
      b.appendChild(h('a', { class: 'btn sm', href: 'https://petezahgames.com', target: '_blank', rel: 'noopener', text: 'PeteZah' }));
      b.appendChild(h('h4', { text: 'Help' })); b.appendChild(h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, [h('button', { class: 'btn sm', type: 'button', text: 'Support', onclick: Hub.supportModal }), h('button', { class: 'btn sm', type: 'button', text: 'Send feedback', onclick: Hub.feedbackModal })]));
    },
    owner: function (b) {
      b.appendChild(h('h3', { text: 'Owner tools' })); b.appendChild(h('p', { class: 'hint', text: 'Open any game page to publish an update. Recent pushes and player feedback are listed here.' }));
      b.appendChild(h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap;margin-bottom:6px' }, [h('a', { class: 'btn sm', href: '#/admin', text: 'Admin tools' }), h('button', { class: 'btn sm', type: 'button', text: 'Refresh versions', onclick: function () { Hub.loadManifest().then(function () { Hub.toast('Versions refreshed'); }); } })]));
      b.appendChild(h('h4', { text: 'Recent update pushes' })); var feed = (Hub.manifest.feed || []).slice(0, 8);
      if (!feed.length) b.appendChild(h('p', { class: 'hint', text: 'Nothing pushed yet.' })); feed.forEach(function (f) { b.appendChild(h('div', { class: 'fb' }, [h('b', { text: f.title + ' v' + f.v }), '  ' + Hub.ago(f.ts) + ' ago. ' + (f.notes || '')])); });
      b.appendChild(h('h4', { text: 'Player feedback' })); var box = h('div', {}, h('p', { class: 'hint', text: 'Loading...' })); b.appendChild(box);
      Hub.api('/api/hub/feedback').then(function (r) { Hub.clear(box); var l = (r && r.items) || []; if (!l.length) box.appendChild(h('p', { class: 'hint', text: 'No feedback yet.' })); l.slice(0, 20).forEach(function (f) { box.appendChild(h('div', { class: 'fb' }, [h('b', { text: f.from + ' (' + f.kind + ')' }), '  ' + Hub.ago(f.ts) + ' ago. ' + f.text])); }); });
    },
  };

  // ---------- support + feedback ----------
  Hub.supportModal = function () {
    var faq = [['What does Install do?', 'Install downloads the game to this device and tracks its version. When a new version is published you get an Update prompt, or it updates itself if automatic updates are on.'], ['A game shows a black screen.', 'Press the refresh button in the game bar, or open it in a new tab. Some web games need a moment to load.'], ['How do I add this to my iPhone or iPad?', 'In Safari, tap the Share button and choose Add to Home Screen. ScrollHub then opens like an app.'], ['Why can I only see a few games?', 'School Mode limits ScrollHub to the Originals. Ask whoever runs your class if you need more.'], ['I lost my Scrolls or my account.', 'Use Feedback to tell us your username and what happened.']];
    var body = h('div', { class: 'mbody faq' }, [h('h3', { text: 'Support' })].concat(faq.map(function (f) { return h('details', {}, [h('summary', {}, [f[0], icon('chevron-down')]), h('p', { text: f[1] })]); })).concat([h('button', { class: 'btn primary', type: 'button', style: 'margin-top:18px', text: 'Send feedback', onclick: function () { m.close(); Hub.feedbackModal(); } })])); var m = Hub.modal(body, { small: true, label: 'Support' });
  };
  Hub.feedbackModal = function () {
    var kind = 'idea', ta = h('textarea', { class: 'input', placeholder: 'Tell us what happened or what you would like to see.', maxlength: '600', 'aria-label': 'Your feedback' }), send = h('button', { class: 'btn primary block', type: 'button', style: 'margin-top:12px', text: 'Send feedback' });
    var body = h('div', { class: 'mbody' }, [h('h3', { text: 'Feedback' }), h('div', { style: 'margin:6px 0 14px' }, Hub.seg([['idea', 'Idea'], ['bug', 'Problem'], ['other', 'Other']], 'idea', function (v) { kind = v; })), ta, send]); var m = Hub.modal(body, { small: true, label: 'Feedback' });
    send.addEventListener('click', function () { if (ta.value.trim().length < 4) { Hub.toast('Write a little more first', { bad: true }); return; } send.disabled = true; Hub.api('/api/hub/feedback', { body: { text: ta.value, kind: kind } }).then(function (r) { send.disabled = false; if (r && r.ok) { Hub.toast('Thanks, we got it', { icon: 'send' }); m.close(); } else Hub.toast((r && r.message) || 'Could not send right now', { bad: true }); }); });
  };


  // ---------- per-game loading screen ----------
  // Progress is driven from script (width, percent text, status text), so it still reads correctly on
  // devices or settings where CSS animation is off; the CSS motion on top is decoration only.
  function buildLoader(g) {
    var art = g.art && String(g.art);
    var cover = h('div', { class: 'pl-cover' });
    if (art) { var im = new Image(); im.alt = ''; im.decoding = 'async'; im.onerror = function () { cover.classList.add('noart'); cover.textContent = (g.title || '?').charAt(0).toUpperCase(); }; im.src = art; cover.appendChild(im); }
    else { cover.classList.add('noart'); cover.textContent = (g.title || '?').charAt(0).toUpperCase(); }
    var back = h('div', { class: 'pl-back' });
    if (art) back.style.backgroundImage = 'url("' + art.replace(/"/g, '%22') + '")';
    var pct = h('span', { class: 'pl-pct', text: '0%' }), fill = h('i'), status = h('span', { class: 'pl-status', text: 'Connecting' });
    var meta = [g.dev, g.players && (/^[0-9]/.test(g.players) ? g.players + ' players' : g.players)].filter(Boolean).join('  /  ');
    var tip = g.tagline || (g.cats && g.cats.length ? g.cats.slice(0, 3).join('  /  ') : '');
    var slow = h('div', { class: 'pl-slow', hidden: '' }, [h('p', { text: 'Taking longer than usual.' }), h('div', { class: 'pl-btns' }, [
      h('button', { type: 'button', class: 'btn primary', text: 'Show the game', onclick: function () { el.onSkip && el.onSkip(); } }),
      h('button', { type: 'button', class: 'btn', text: 'Back', onclick: function () { el.onExit && el.onExit(); } })])]);
    var el = h('div', { class: 'pload', role: 'status', 'aria-live': 'polite' }, [back, h('div', { class: 'pl-shade' }),
      h('div', { class: 'pl-main' }, [
        h('div', { class: 'pl-ringwrap' }, [cover, h('div', { class: 'pl-logo' }, [glossLogo(true)])]),
        h('div', { class: 'pl-text' }, [
          h('h2', { class: 'pl-title', text: g.title }),
          meta ? h('p', { class: 'pl-meta', text: meta }) : null,
          h('div', { class: 'pl-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100' }, [fill]),
          h('div', { class: 'pl-row' }, [status, pct]),
          tip ? h('p', { class: 'pl-tip', text: tip }) : null, slow])])]);
    var t0 = Date.now(), v = 0, done = false, steps = [[0, 'Connecting'], [22, 'Loading assets'], [55, 'Preparing the game'], [82, 'Almost ready']];
    function paint() { var r = Math.round(v); fill.style.width = v + '%'; pct.textContent = r + '%'; el.setAttribute('aria-valuenow', String(r)); var s = steps[0][1]; steps.forEach(function (x) { if (v >= x[0]) s = x[1]; }); if (!done && status.textContent !== s) status.textContent = s; }
    var iv = setInterval(function () { var e = Date.now() - t0; if (!done) { v += (93 - v) * 0.035; if (v > 93) v = 93; paint(); if (e > 12000) slow.hidden = false; } }, 90);
    el.finish = function (force) {
      if (done) return; done = true;
      var wait = force ? 0 : Math.max(0, 1500 - (Date.now() - t0));
      setTimeout(function () { fill.style.transition = 'width .35s cubic-bezier(.4,0,.2,1)'; v = 100; status.textContent = 'Ready'; paint(); clearInterval(iv); setTimeout(function () { el.classList.add("done"); setTimeout(function () { try { el.remove(); } catch (e) {} }, 750); }, 420); }, wait);
    };
    paint(); return el;
  }

  // ---------- player ----------
  // While a game is open the hub is fully covered, so stop it costing anything: pause the background
  // videos and stop painting the hub (html.playing hides it), then bring it all back on close.
  function gameMode(on) {
    document.documentElement.classList.toggle('playing', on);
    Hub.emit && Hub.emit('playing', on);
    ['bgv', 'bgweb'].forEach(function (id) { var v = document.getElementById(id); if (!v) return; if (on) { try { v.pause(); } catch (e) {} } });
    if (!on) { Hub.syncVideo(); Hub.applyTheme && Hub.applyTheme(); }
  }
  var player = null;
  Hub.play = function (g) {
    if (player) return; Hub.record(g); Hub.playing = true; document.title = 'Playing ' + g.title;
    gameMode(true);
    var frame = h('iframe', { allow: 'autoplay; fullscreen; gamepad; clipboard-write; microphone; accelerometer; gyroscope', allowfullscreen: '', title: g.title, referrerpolicy: 'no-referrer-when-downgrade' });
    var load = buildLoader(g);
    var bar = h('div', { class: 'pbar' }), tab = h('button', { class: 'ptab', type: 'button', 'aria-label': 'Show game bar' }, icon('chevron-down'));
    var el = h('div', { id: 'player', role: 'dialog', 'aria-label': 'Playing ' + g.title }, [frame, load, tab, bar]), timer;
    function showBar() { bar.classList.remove('hide'); tab.classList.remove('show'); clearTimeout(timer); timer = setTimeout(hideBar, 3200); }
    function hideBar() { if (bar.matches(':hover')) { timer = setTimeout(hideBar, 2000); return; } bar.classList.add('hide'); tab.classList.add('show'); }
    function close() { clearTimeout(timer); document.removeEventListener('keydown', onKey, true); try { frame.src = 'about:blank'; } catch (e) {} el.remove(); player = null; Hub.playing = false; gameMode(false); Hub.render(true); try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); } catch (e) {} }
    function onKey(e) { if (e.key === 'Escape' && !document.fullscreenElement) { e.stopPropagation(); close(); } }
    var fsOk = !!(el.requestFullscreen || el.webkitRequestFullscreen) && !/iPhone|iPod/.test(navigator.userAgent);
    bar.appendChild(h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Back to ScrollHub', title: 'Back to ScrollHub', onclick: close }, icon('arrow-left'))); bar.appendChild(h('span', { class: 'ttl', text: g.title }));
    bar.appendChild(h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Reload game', title: 'Reload', onclick: function () { frame.src = frame.src; } }, icon('rotate-ccw')));
    bar.appendChild(h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Open in a new tab', title: 'Open in a new tab', onclick: function () { window.open(Hub.launchUrl(g), '_blank', 'noopener'); } }, icon('external-link')));
    if (fsOk) bar.appendChild(h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Full screen', title: 'Full screen', onclick: function () { var f = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen(); if (f && f.catch) f.catch(function () {}); } }, icon('fullscreen')));
    bar.appendChild(h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Hide game bar', title: 'Hide bar', onclick: hideBar }, icon('chevron-up')));
    tab.addEventListener('click', showBar); document.addEventListener('keydown', onKey, true);
    var started = false;
    frame.addEventListener('load', function () { if (!started) return; load.finish(); });
    load.onSkip = function () { load.finish(true); };
    load.onExit = close;
    document.body.appendChild(el); frame.src = Hub.launchUrl(g); setTimeout(function () { started = true; }, 0); player = { close: close }; timer = setTimeout(hideBar, 3600);
    el.addEventListener('mousemove', function (e) { if (e.clientY < 60) showBar(); });
  };

  // ---------- startup ----------
  function startApp(fresh) {
    Hub.loadLib(Hub.me.id); Hub.ready = true; $('#login').hidden = true; Hub.emit('ready');
    setTimeout(function () { var intro = function () { if (window.SHBossIntro) SHBossIntro.maybe(); }; if (Hub.quickSetup) Hub.quickSetup(function () { setTimeout(intro, 400); }); else intro(); }, 900);   // first-time setup, then the NEW BOSSES trailer
    var app = $('#app'); app.classList.add('on'); Hub.renderChrome(); if (!location.hash || location.hash === '#') location.replace('#/home'); Hub.render(false);
    Hub.loadWallet().then(function () { Hub.renderChrome(); }); Hub.loadFriends();
    if (!Hub.lib.checked || Date.now() - Hub.lib.checked > 120000) Hub.checkUpdates(true);
    setInterval(function () { if (!document.hidden) { Hub.checkUpdates(true); Hub.loadSchool(); } }, 5 * 60000);
    setInterval(function () { if (!document.hidden && !Hub.playing && Hub.me.kind === 'user') Hub.loadFriends(); }, 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { Hub.loadSchool(); if (Date.now() - (Hub.lib.checked || 0) > 60000) Hub.checkUpdates(true); } });
    var schoolTick = 0; setInterval(function () { schoolTick++; if (!document.hidden && (!Hub.playing || schoolTick % 4 === 0)) Hub.loadSchool(); }, 15000); // every 60s during a game
  }
  function boot() {
    Hub.applyPrefs(); Hub.booting = true;
    var seen = false; try { seen = sessionStorage.getItem('sh_hub_booted') === '1'; } catch (e) {}
    var still = !!(Hub.prefs && (Hub.prefs.reduce || Hub.prefs.motion === 'reduce')) || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var seq = Hub.bootSeq ? Hub.bootSeq({ quick: seen, still: still }) : { done: Hub.sleep(seen ? 500 : 2900), skip: function () {}, waiting: function () {}, exit: function () { return Promise.resolve(); } };
    var ready = false;
    var load = Promise.all([Hub.loadSchool(), Hub.loadManifest().then(function () { return Hub.loadCatalog(); }), Hub.loadMe()]).catch(function (e) { if (window.console) console.error(e); });
    load.then(function () { ready = true; });
    seq.done.then(function () { if (!ready) seq.waiting(); });
    Promise.all([load, seq.done]).then(function () {
      try { sessionStorage.setItem('sh_hub_booted', '1'); } catch (e) {}
      return seq.exit();
    }).then(function () {
      var b = $('#boot'); b.classList.add('out'); setTimeout(function () { b.remove(); }, 800);
      Hub.booting = false; Hub.syncVideo();
      setTimeout(perfProbe, 1500);
      document.removeEventListener('keydown', onKey);
      if (!Hub.games.length) { showFatal(); return; }
      if (Hub.me.kind === 'none') showLogin(); else startApp(false);
    });
    function onKey(e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') seq.skip(); }
    $('#boot').addEventListener('click', function () { seq.skip(); });
    document.addEventListener('keydown', onKey);
  }
  // One quick look at real frame times right after the hub opens. Auto mode only, and only ever downgrades.
  function perfProbe() {
    if ((Hub.prefs.perf || 'auto') !== 'auto' || Hub.lite() || document.hidden || !window.requestAnimationFrame) return;
    var ft = [], last = 0;
    function f(t) {
      if (last) ft.push(t - last); last = t;
      if (ft.length < 90 && !document.hidden) return requestAnimationFrame(f);
      if (ft.length < 60) return;
      ft.sort(function (a, b) { return a - b; });
      if (ft[Math.floor(ft.length / 2)] > 26) { try { localStorage.setItem('sh_perf_slow', '1'); } catch (e) {} Hub.applyPrefs(); Hub.applyTheme && Hub.applyTheme(); }
    }
    requestAnimationFrame(f);
  }
  function showFatal() {
    var host = $('#login'); host.hidden = false; Hub.clear(host); spaceBg(host);
    host.appendChild(h('div', { class: 'login-card' }, [brandMark(), h('h1', { text: 'Cannot reach ScrollHub' }), h('p', { class: 'sub', text: 'Check your connection and try again.' }), h('button', { class: 'btn primary block', type: 'button', style: 'height:48px', text: 'Try again', onclick: function () { location.reload(); } })]));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
