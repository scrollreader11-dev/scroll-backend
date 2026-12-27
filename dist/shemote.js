/* ScrollHub emotes, shared by every page: the emote wheel (hold B, or tap the 😀 button), drawing emotes
   above players in a canvas game, chat :name: emotes, and the emote maker where players draw or upload
   their own. Custom emotes show for everyone only after staff approve them.
   SHEmote.attach({ send(ref), canOpen() }) adds the wheel to a game. Refs: "u:<emoji>" or "c:<id>". */
(function () {
  'use strict';
  if (window.SHEmote) return;
  var E = window.SHEmote = {}, data = null, loading = null, imgs = {}, listeners = [];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function api(path, body) { return fetch(path, body ? { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { credentials: 'include', cache: 'no-store' }).then(function (r) { return r.json(); }); }
  E.load = function (force) { if (data && !force) return Promise.resolve(data); if (loading && !force) return loading; loading = api('/api/emotes').then(function (d) { data = d; loading = null; listeners.forEach(function (f) { try { f(d); } catch (e) {} }); return d; }).catch(function () { loading = null; return data || { builtin: [], wheel: [], mine: [], shared: [], names: {} }; }); return loading; };
  E.onChange = function (f) { listeners.push(f); };
  E.isText = function (ref) { var v = String(ref || '').slice(2); return ref && ref[0] === 'u' && /^[A-Za-z?!]{1,3}$/.test(v); };
  function img(id) { var im = imgs[id]; if (!im) { im = imgs[id] = new Image(); im.decoding = 'async'; im.src = '/emotes/' + id + '.png'; } return im; }
  E.url = function (ref) { return ref && ref[0] === 'c' ? '/emotes/' + ref.slice(2) + '.png' : null; };
  // a small DOM chip for a ref (wheel slots, lists, chat)
  E.html = function (ref, size) {
    size = size || 28; ref = String(ref || '');
    if (ref[0] === 'c') return '<img class="shemo-i" alt="" width="' + size + '" height="' + size + '" src="' + E.url(ref) + '">';
    var v = ref.slice(2); if (E.isText(ref)) return '<span class="shemo-t" style="font-size:' + Math.round(size * .55) + 'px">' + esc(v) + '</span>';
    return '<span class="shemo-u" style="font-size:' + Math.round(size * .86) + 'px">' + esc(v) + '</span>';
  };
  // draw a ref above someone in a canvas game: a white bubble that pops in, then fades
  E.draw = function (c, ref, x, y, age, life) {
    life = life || 2600; if (age > life) return;
    var pop = age < 180 ? .5 + .7 * (age / 180) : age < 300 ? 1.2 - .2 * ((age - 180) / 120) : 1, a = Math.min(1, (life - age) / 350), bob = Math.sin(age / 160) * 2;
    c.save(); c.globalAlpha *= a; c.translate(x, y - 6 + bob); c.scale(pop, pop);
    c.fillStyle = 'rgba(255,255,255,.97)'; c.strokeStyle = '#1b1636'; c.lineWidth = 3;
    c.beginPath(); if (c.roundRect) c.roundRect(-24, -50, 48, 44, 14); else c.rect(-24, -50, 48, 44); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-7, -7); c.lineTo(0, 2); c.lineTo(7, -7); c.closePath(); c.fill(); c.stroke(); c.fillRect(-8, -9.5, 16, 4);
    ref = String(ref || '');
    if (ref[0] === 'c') { var im = img(ref.slice(2)); if (im.complete && im.naturalWidth) c.drawImage(im, -18, -46, 36, 36); else { c.fillStyle = '#c9c3e6'; c.fillRect(-14, -42, 28, 28); } }
    else { var v = ref.slice(2); c.textAlign = 'center'; c.textBaseline = 'middle'; if (E.isText(ref)) { c.font = '900 17px Fredoka, system-ui, sans-serif'; c.fillStyle = '#7b2cbf'; c.fillText(v, 0, -27); } else { c.font = '28px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; c.fillStyle = '#000'; c.fillText(v, 0, -26); } }
    c.restore();
  };
  // :name: in chat text (already escaped HTML) -> emote images
  E.chatHtml = function (html) {
    if (!data || !data.names || html.indexOf(':') < 0) return html;
    return html.replace(/:([a-z0-9_]{2,20}):/g, function (m, n) { var id = data.names[n]; return id ? '<img class="shemo-chat" alt=":' + n + ':" title=":' + n + ':" src="/emotes/' + id + '.png">' : m; });
  };

  // ---------------------------------------------------------------- styles
  function css() {
    if (document.getElementById('shemoCss')) return;
    var s = document.createElement('style'); s.id = 'shemoCss';
    s.textContent = [
      '.shemo-i{display:inline-block;vertical-align:middle;image-rendering:auto}.shemo-u{line-height:1;font-family:system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif}.shemo-t{font-weight:900;color:#c77dff;letter-spacing:.02em;font-family:Fredoka,system-ui,sans-serif}',
      '.shemo-chat{width:28px;height:28px;vertical-align:-8px;margin:0 1px}',
      '#shemoWheel{position:fixed;inset:0;z-index:2147483200;display:grid;place-items:center;background:radial-gradient(circle,rgba(10,6,24,.35),rgba(10,6,24,.6));touch-action:none;animation:shemoIn .14s ease-out both;font-family:Fredoka,system-ui,sans-serif}',
      '@keyframes shemoIn{from{opacity:0}}#shemoWheel .ring{position:relative;width:320px;height:320px;border-radius:50%;background:radial-gradient(circle,rgba(27,22,54,.0) 70px,rgba(27,22,54,.92) 71px,rgba(40,30,80,.92) 160px);box-shadow:0 0 0 4px #1b1636,0 20px 60px rgba(0,0,0,.5);animation:shemoPop .2s cubic-bezier(.2,1.6,.4,1) both}',
      '@keyframes shemoPop{from{transform:scale(.6)}}',
      '#shemoWheel .slot{position:absolute;width:66px;height:66px;margin:-33px 0 0 -33px;border-radius:50%;border:0;background:rgba(255,255,255,.06);display:grid;place-items:center;cursor:pointer;transition:transform .1s,background .1s}',
      '#shemoWheel .slot.on,#shemoWheel .slot:hover{background:#ffd166;transform:scale(1.18);box-shadow:0 0 0 3px #1b1636}#shemoWheel .slot:focus-visible{outline:3px solid #fff}',
      '#shemoWheel .mid{position:absolute;left:50%;top:50%;width:120px;margin-left:-60px;margin-top:-36px;text-align:center;color:#e9ddff;font-size:12px;pointer-events:none}#shemoWheel .mid b{display:block;font-size:15px;color:#fff;margin-bottom:6px}',
      '#shemoWheel .edit{pointer-events:auto;border:0;border-radius:10px;padding:6px 10px;background:#7b2cbf;color:#fff;font:700 12px Fredoka,system-ui,sans-serif;cursor:pointer}',
      '.shemo-btn{position:fixed;z-index:2147482980;width:50px;height:50px;border-radius:50%;border:3px solid #1b1636;background:#ffd166;font-size:24px;display:grid;place-items:center;box-shadow:0 5px 0 #1b1636;cursor:pointer;touch-action:manipulation}',
      '#shemoMgr{position:fixed;inset:0;z-index:2147483300;display:grid;place-items:center;background:rgba(6,4,16,.72);padding:16px;font-family:Fredoka,system-ui,sans-serif;color:#efe9ff}',
      '#shemoMgr .box{width:min(760px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:22px;background:linear-gradient(180deg,#241a4a,#150f2e);border:3px solid #1b1636;box-shadow:0 0 0 2px #5b3fa8 inset,0 24px 60px rgba(0,0,0,.6);padding:18px}',
      '#shemoMgr h2{margin:0;font-size:24px;display:flex;justify-content:space-between;align-items:center}#shemoMgr h2 button{border:0;width:38px;height:38px;border-radius:12px;background:#3a2c6e;color:#fff;font-size:18px;cursor:pointer}',
      '#shemoMgr .tabs{display:flex;gap:6px;margin:12px 0 14px;flex-wrap:wrap}#shemoMgr .tabs button{border:0;border-radius:12px;padding:9px 14px;background:#33286a;color:#d9d0ff;font:600 14px Fredoka,system-ui,sans-serif;cursor:pointer}#shemoMgr .tabs button.on{background:#ffd166;color:#1b1636}',
      '#shemoMgr .sub{color:#b9aee6;font-size:13px;margin:0 0 12px;font-family:system-ui,sans-serif}',
      '#shemoMgr .slots{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;margin-bottom:14px}#shemoMgr .slots button{aspect-ratio:1;border-radius:14px;border:3px solid #3e3180;background:#1d1640;display:grid;place-items:center;cursor:pointer;position:relative;min-width:0}#shemoMgr .slots button.on{border-color:#ffd166;box-shadow:0 0 0 3px rgba(255,209,102,.3)}#shemoMgr .slots small{position:absolute;top:2px;left:5px;font-size:10px;color:#8f84c4}',
      '#shemoMgr .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px}#shemoMgr .grid button{aspect-ratio:1;border-radius:12px;border:2px solid transparent;background:#2a2058;display:grid;place-items:center;cursor:pointer;min-width:0}#shemoMgr .grid button:hover{border-color:#ffd166}#shemoMgr h4{margin:14px 0 8px;font-size:13px;letter-spacing:.08em;color:#c9bdfc}',
      '#shemoMgr .mk{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:start}@media (max-width:620px){#shemoMgr .mk{grid-template-columns:1fr}}',
      '#shemoMgr canvas.paint{width:288px;height:288px;max-width:100%;border-radius:16px;border:3px solid #1b1636;background:repeating-conic-gradient(#3a3166 0 25%,#2c2552 0 50%) 0 0/24px 24px;cursor:crosshair;touch-action:none;display:block}',
      '#shemoMgr .tools{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}#shemoMgr .tools button,#shemoMgr .tools label{border:0;border-radius:10px;padding:7px 10px;background:#33286a;color:#efe9ff;font:600 13px Fredoka,system-ui,sans-serif;cursor:pointer}#shemoMgr .tools button.on{background:#ffd166;color:#1b1636}',
      '#shemoMgr .pal{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:10px}#shemoMgr .pal button{width:26px;height:26px;border-radius:8px;border:2px solid #1b1636;cursor:pointer}#shemoMgr .pal button.on{outline:3px solid #fff}#shemoMgr .pal input{width:30px;height:28px;border:0;background:none;padding:0}',
      '#shemoMgr .stamps{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px}#shemoMgr .stamps button{width:34px;height:34px;border-radius:9px;border:0;background:#2a2058;font-size:20px;cursor:pointer}#shemoMgr .stamps button.on{background:#ffd166}',
      '#shemoMgr input[type=text]{width:100%;box-sizing:border-box;border-radius:12px;border:2px solid #3e3180;background:#1d1640;color:#fff;padding:10px 12px;font:600 15px Fredoka,system-ui,sans-serif}#shemoMgr .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px}',
      '#shemoMgr .go{border:0;border-radius:14px;padding:11px 18px;background:#ffd166;color:#1b1636;font:800 15px Fredoka,system-ui,sans-serif;box-shadow:0 4px 0 #1b1636;cursor:pointer}#shemoMgr .go[disabled]{opacity:.5;cursor:default}',
      '#shemoMgr .mine{display:grid;gap:8px}#shemoMgr .mine .it{display:flex;gap:12px;align-items:center;padding:8px;border-radius:14px;background:#1d1640}#shemoMgr .mine .it div{flex:1;min-width:0}#shemoMgr .mine .it b{display:block}#shemoMgr .mine .it small{color:#b9aee6;font-family:system-ui,sans-serif}',
      '#shemoMgr .pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;margin-left:6px}.pill.ok{background:#1f6f43;color:#c8f7d8}.pill.pending{background:#6b5a12;color:#fff3c4}.pill.rejected{background:#6f1f2a;color:#ffd0d6}',
      '#shemoMgr .mine .it button{border:0;border-radius:10px;padding:7px 10px;background:#33286a;color:#efe9ff;font:600 12px Fredoka,system-ui,sans-serif;cursor:pointer}',
      '#shemoMgr .msg{margin-top:10px;font-size:14px}#shemoMgr .msg.bad{color:#ff9fae}#shemoMgr .msg.good{color:#9ff0c0}'
    ].join('');
    document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- the wheel
  var wheelEl = null, wheelOpts = null, hot = -1;
  function closeWheel(send) {
    if (!wheelEl) return; var ref = send && hot >= 0 && data && data.wheel[hot];
    wheelEl.remove(); wheelEl = null; if (ref && wheelOpts && wheelOpts.send) wheelOpts.send(ref); hot = -1;
  }
  E.openWheel = function (opts) {
    css(); wheelOpts = opts || wheelOpts || {};
    if (wheelEl) return;
    E.load().then(function (d) {
      if (wheelEl) return;
      var w = document.createElement('div'); w.id = 'shemoWheel'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Emote wheel');
      var ring = document.createElement('div'); ring.className = 'ring'; w.appendChild(ring);
      (d.wheel || []).forEach(function (ref, i) {
        var a = -Math.PI / 2 + i / 8 * Math.PI * 2, b = document.createElement('button'); b.className = 'slot'; b.type = 'button';
        b.style.left = (160 + Math.cos(a) * 116) + 'px'; b.style.top = (160 + Math.sin(a) * 116) + 'px'; b.innerHTML = E.html(ref, 44); b.setAttribute('aria-label', 'Emote ' + (i + 1));
        b.addEventListener('pointerenter', function () { setHot(i); }); b.addEventListener('click', function (e) { e.stopPropagation(); hot = i; closeWheel(true); });
        ring.appendChild(b);
      });
      var mid = document.createElement('div'); mid.className = 'mid'; mid.innerHTML = '<b>Emotes</b>' + (d.signedIn ? '<button type="button" class="edit">Edit wheel</button>' : 'Sign in to make your own');
      ring.appendChild(mid);
      var ed = mid.querySelector('.edit'); if (ed) ed.addEventListener('click', function (e) { e.stopPropagation(); closeWheel(false); E.manager(); });
      w.addEventListener('pointermove', function (e) { var r = ring.getBoundingClientRect(), dx = e.clientX - (r.left + 160), dy = e.clientY - (r.top + 160); if (Math.hypot(dx, dy) < 60) return setHot(-1); var a = Math.atan2(dy, dx) + Math.PI / 2; a = (a + Math.PI * 2) % (Math.PI * 2); setHot(Math.round(a / (Math.PI * 2) * 8) % 8); });
      w.addEventListener('click', function (e) { if (e.target === w) closeWheel(false); });
      document.body.appendChild(w); wheelEl = w;
    });
  };
  function setHot(i) { hot = i; if (!wheelEl) return; [].forEach.call(wheelEl.querySelectorAll('.slot'), function (b, k) { b.classList.toggle('on', k === i); }); }
  // a game calls this once; B opens the wheel (hold and release, or press and click), a button does on phones
  E.attach = function (opts) {
    wheelOpts = opts; css(); E.load();
    var downAt = 0;
    addEventListener('keydown', function (e) {
      if (e.repeat) return; var tag = (document.activeElement && document.activeElement.tagName) || '';
      if (/input|textarea|select/i.test(tag) || (document.activeElement && document.activeElement.isContentEditable)) return;
      if (e.key === 'Escape' && wheelEl) { closeWheel(false); return; }
      if (wheelEl && /^[1-8]$/.test(e.key)) { hot = +e.key - 1; closeWheel(true); e.preventDefault(); return; }
      if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey) { if (opts.canOpen && !opts.canOpen()) return; e.preventDefault(); e.stopPropagation(); if (wheelEl) closeWheel(false); else { downAt = Date.now(); E.openWheel(opts); } }
    }, true);
    addEventListener('keyup', function (e) { if ((e.key === 'b' || e.key === 'B') && wheelEl && Date.now() - downAt > 260) closeWheel(true); }, true);
    if (opts.button !== false) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'shemo-btn'; b.textContent = '😀'; b.setAttribute('aria-label', 'Emotes (B)');
      var pos = opts.button || { right: '16px', bottom: '230px' }; for (var k in pos) b.style[k] = pos[k];
      b.addEventListener('click', function () { if (opts.canOpen && !opts.canOpen()) return; if (wheelEl) closeWheel(false); else E.openWheel(opts); });
      (opts.parent || document.body).appendChild(b); E.button = b;
      if (opts.showButton) setInterval(function () { b.style.display = opts.showButton() ? '' : 'none'; }, 500);
    }
  };

  E.names = function () { if (!data) { E.load(); return null; } return data.names || null; };
  // a small picker for chat: built-ins insert the emoji, custom ones insert :name:
  E.picker = function (anchor, onPick) {
    css(); var old = document.getElementById('shemoPick'); if (old) { old.remove(); return; }
    E.load().then(function (d) {
      var p = document.createElement('div'); p.id = 'shemoPick';
      p.setAttribute('style', 'position:fixed;z-index:2147483250;width:300px;max-height:320px;overflow:auto;padding:10px;border-radius:16px;background:#1d1640;border:2px solid #3e3180;box-shadow:0 16px 40px rgba(0,0,0,.5);font-family:Fredoka,system-ui,sans-serif;color:#efe9ff');
      var r = anchor.getBoundingClientRect(); p.style.left = Math.max(8, Math.min(innerWidth - 308, r.right - 300)) + 'px'; p.style.bottom = (innerHeight - r.top + 8) + 'px';
      var custom = d.mine.filter(function (e) { return e.status === 'ok'; }).concat(d.shared.filter(function (e) { return !d.mine.some(function (m) { return m.id === e.id; }); }));
      p.innerHTML = '<div class="g" style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px"></div>' + (custom.length ? '<div style="font-size:11px;letter-spacing:.08em;color:#c9bdfc;margin:10px 0 6px">PLAYER EMOTES</div><div class="g2" style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px"></div>' : '') + '<button type="button" class="mk" style="margin-top:10px;width:100%;border:0;border-radius:10px;padding:8px;background:#33286a;color:#fff;font:600 13px Fredoka,system-ui,sans-serif;cursor:pointer">Make your own emote</button>';
      function add(g, html, ins, title) { var b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; if (title) b.title = title; b.setAttribute('style', 'aspect-ratio:1;border:0;border-radius:9px;background:#2a2058;display:grid;place-items:center;cursor:pointer;min-width:0'); b.addEventListener('click', function () { onPick(ins); p.remove(); }); g.appendChild(b); }
      var g = p.querySelector('.g'); d.builtin.forEach(function (ref) { add(g, E.html(ref, 30), ref.slice(2), ''); });
      var g2 = p.querySelector('.g2'); if (g2) custom.forEach(function (e) { add(g2, '<img class="shemo-i" alt="" width="30" height="30" src="' + esc(e.url) + '">', ':' + e.name + ':', ':' + e.name + ':'); });
      p.querySelector('.mk').addEventListener('click', function () { p.remove(); E.manager('make'); });
      document.body.appendChild(p);
      setTimeout(function () { function off(e) { if (!p.contains(e.target) && e.target !== anchor) { p.remove(); removeEventListener('pointerdown', off, true); } } addEventListener('pointerdown', off, true); }, 0);
    });
  };

  // ---------------------------------------------------------------- the manager and the maker
  E.manager = function (tab) {
    css();
    var m = document.createElement('div'); m.id = 'shemoMgr'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Emotes');
    m.innerHTML = '<div class="box"><h2>Emotes <button type="button" aria-label="Close">✕</button></h2><div class="tabs"><button data-t="wheel">My wheel</button><button data-t="make">Make an emote</button><button data-t="mine">My emotes</button></div><div class="body"></div></div>';
    document.body.appendChild(m);
    var body = m.querySelector('.body');
    function close() { m.remove(); removeEventListener('keydown', kd, true); }
    function kd(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    addEventListener('keydown', kd, true);
    m.querySelector('h2 button').addEventListener('click', close); m.addEventListener('click', function (e) { if (e.target === m) close(); });
    [].forEach.call(m.querySelectorAll('.tabs button'), function (b) { b.addEventListener('click', function () { show(b.dataset.t); }); });
    function show(t) { [].forEach.call(m.querySelectorAll('.tabs button'), function (b) { b.classList.toggle('on', b.dataset.t === t); }); body.innerHTML = '<p class="sub">Loading…</p>'; E.load(true).then(function (d) { if (!d.signedIn && t !== 'wheel') { body.innerHTML = '<p class="sub">Sign in to make your own emotes.</p>'; return; } (t === 'make' ? paintMaker : t === 'mine' ? paintMine : paintWheel)(d); }); }
    function paintWheel(d) {
      var slots = d.wheel.slice(), sel = 0;
      function draw() {
        body.innerHTML = '<p class="sub">Pick a slot, then pick the emote for it. In any game, hold <b>B</b> and point at an emote, then let go (or tap the 😀 button).</p><div class="slots"></div><h4>BUILT IN</h4><div class="grid g1"></div>' + (d.mine.some(function (e) { return e.status === 'ok'; }) ? '<h4>YOURS</h4><div class="grid g2"></div>' : '') + (d.shared.length ? '<h4>MADE BY PLAYERS</h4><div class="grid g3"></div>' : '') + '<div class="row"><button type="button" class="go">Save my wheel</button><span class="msg"></span></div>';
        var sl = body.querySelector('.slots'); slots.forEach(function (ref, i) { var b = document.createElement('button'); b.type = 'button'; b.className = i === sel ? 'on' : ''; b.innerHTML = '<small>' + (i + 1) + '</small>' + E.html(ref, 36); b.addEventListener('click', function () { sel = i; draw(); }); sl.appendChild(b); });
        function grid(cls, refs) { var g = body.querySelector(cls); if (!g) return; refs.forEach(function (o) { var ref = o.ref || o, b = document.createElement('button'); b.type = 'button'; b.innerHTML = E.html(ref, 34); if (o.name) b.title = ':' + o.name + ': by ' + o.by; b.addEventListener('click', function () { slots[sel] = ref; sel = (sel + 1) % 8; draw(); }); g.appendChild(b); }); }
        grid('.g1', d.builtin); grid('.g2', d.mine.filter(function (e) { return e.status === 'ok'; }).map(function (e) { return { ref: 'c:' + e.id, name: e.name, by: e.by }; })); grid('.g3', d.shared.map(function (e) { return { ref: 'c:' + e.id, name: e.name, by: e.by }; }));
        var go = body.querySelector('.go'), msg = body.querySelector('.msg');
        go.addEventListener('click', function () { if (!d.signedIn) { msg.className = 'msg bad'; msg.textContent = 'Sign in to save your wheel.'; return; } go.disabled = true; api('/api/emotes/wheel', { slots: slots }).then(function (r) { go.disabled = false; msg.className = 'msg ' + (r.ok ? 'good' : 'bad'); msg.textContent = r.ok ? 'Saved. Your wheel is the same in every game.' : r.message || 'That didn’t save.'; if (r.ok) { data.wheel = r.wheel; } }); });
      }
      draw();
    }
    function paintMine(d) {
      if (!d.mine.length) { body.innerHTML = '<p class="sub">You haven’t made any emotes yet.</p><button type="button" class="go">Make one</button>'; body.querySelector('.go').addEventListener('click', function () { show('make'); }); return; }
      body.innerHTML = '<p class="sub">New emotes wait for staff to approve them, usually within a day. Approved ones you share can be used by anyone; private ones only by you. Type <b>:name:</b> in chat to use one.</p><div class="mine"></div>';
      var L = body.querySelector('.mine');
      d.mine.forEach(function (e) {
        var it = document.createElement('div'); it.className = 'it';
        it.innerHTML = '<img class="shemo-i" alt="" width="48" height="48" src="' + esc(e.url) + '"><div><b>:' + esc(e.name) + ':<span class="pill ' + e.status + '">' + (e.status === 'ok' ? 'Approved' : e.status === 'pending' ? 'Waiting for review' : 'Not approved') + '</span></b><small>' + (e.status === 'rejected' ? (e.note ? 'Reason: ' + esc(e.note) : 'Staff turned this one down.') : e.public ? 'Shared with everyone' + (e.status === 'ok' ? '' : ' once approved') : 'Only you') + '</small></div>' +
          (e.status !== 'rejected' ? '<button type="button" data-a="pub">' + (e.public ? 'Make private' : 'Share it') + '</button>' : '') + '<button type="button" data-a="del">Delete</button>';
        it.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; if (b.dataset.a === 'del') { if (b.dataset.sure) api('/api/emotes/delete', { id: e.id }).then(function () { show('mine'); }); else { b.dataset.sure = 1; b.textContent = 'Sure? Delete'; } } else api('/api/emotes/public', { id: e.id, public: !e.public }).then(function () { show('mine'); }); });
        L.appendChild(it);
      });
    }
    function paintMaker() {
      body.innerHTML = '<div class="mk"><div><canvas class="paint" width="128" height="128" aria-label="Drawing area"></canvas></div><div>' +
        '<div class="tools"><button type="button" data-t="brush" class="on">Brush</button><button type="button" data-t="eraser">Eraser</button><button type="button" data-t="fill">Fill</button><button type="button" data-t="stamp">Stamp</button><button type="button" data-s="3">S</button><button type="button" data-s="7" class="on">M</button><button type="button" data-s="14">L</button><button type="button" data-a="undo">Undo</button><button type="button" data-a="clear">Clear</button><label>Upload picture<input type="file" accept="image/*" hidden></label></div>' +
        '<div class="pal"></div><div class="stamps"></div>' +
        '<input type="text" maxlength="20" placeholder="Name it (letters, numbers, _)" aria-label="Emote name"><div class="row"><label style="font-family:system-ui,sans-serif;font-size:14px"><input type="checkbox" checked> Let everyone use it</label></div>' +
        '<div class="row"><button type="button" class="go">Send for review</button></div><div class="msg"></div><p class="sub" style="margin-top:10px">Keep it friendly: no rude pictures, words or real people’s faces. Staff check every emote before anyone else sees it.</p></div></div>';
      var cv = body.querySelector('canvas.paint'), g = cv.getContext('2d', { willReadFrequently: true }), tool = 'brush', size = 7, color = '#1b1636', stamp = '😀', undo = [], drawing = false, lx = 0, ly = 0;
      var COLS = ['#1b1636', '#ffffff', '#ff4d6d', '#ff9f1c', '#ffd166', '#80ed99', '#2a9d8f', '#4cc9f0', '#4361ee', '#7b2cbf', '#c77dff', '#f72585', '#8d5a3b', '#f4c7a1', '#6c757d', '#000000'];
      var pal = body.querySelector('.pal'); COLS.forEach(function (c0, i) { var b = document.createElement('button'); b.type = 'button'; b.style.background = c0; b.className = i === 0 ? 'on' : ''; b.setAttribute('aria-label', 'Colour ' + c0); b.addEventListener('click', function () { color = c0; [].forEach.call(pal.children, function (x) { x.classList.toggle('on', x === b); }); if (tool === 'eraser') setTool('brush'); }); pal.appendChild(b); });
      var pk = document.createElement('input'); pk.type = 'color'; pk.value = '#ff4d6d'; pk.setAttribute('aria-label', 'Pick any colour'); pk.addEventListener('input', function () { color = pk.value; [].forEach.call(pal.children, function (x) { if (x.tagName === 'BUTTON') x.classList.remove('on'); }); }); pal.appendChild(pk);
      var st = body.querySelector('.stamps'); ['😀', '😂', '😎', '🔥', '❤️', '⭐', '👑', '💀', '👀', '💯', '🎉', '🍕', '⚡', '💎', '🌈', '👍'].forEach(function (em, i) { var b = document.createElement('button'); b.type = 'button'; b.textContent = em; b.className = i === 0 ? '' : ''; b.addEventListener('click', function () { stamp = em; setTool('stamp'); [].forEach.call(st.children, function (x) { x.classList.toggle('on', x === b); }); }); st.appendChild(b); });
      function setTool(t) { tool = t; [].forEach.call(body.querySelectorAll('.tools [data-t]'), function (x) { x.classList.toggle('on', x.dataset.t === t); }); }
      function snap() { undo.push(g.getImageData(0, 0, 128, 128)); if (undo.length > 30) undo.shift(); }
      function pos(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128]; }
      function line(x0, y0, x1, y1) { g.save(); g.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'; g.strokeStyle = color; g.lineWidth = size; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + .01, y1); g.stroke(); g.restore(); }
      function fill(x, y) {
        var im = g.getImageData(0, 0, 128, 128), d = im.data, i0 = (Math.floor(y) * 128 + Math.floor(x)) * 4, t = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
        var hx = color.replace('#', ''), c = [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16), 255];
        if (t.every(function (v, k) { return Math.abs(v - c[k]) < 3; })) return;
        var q = [[Math.floor(x), Math.floor(y)]], seen = new Uint8Array(128 * 128);
        function same(i) { return Math.abs(d[i] - t[0]) < 40 && Math.abs(d[i + 1] - t[1]) < 40 && Math.abs(d[i + 2] - t[2]) < 40 && Math.abs(d[i + 3] - t[3]) < 40; }
        while (q.length) { var p = q.pop(), px = p[0], py = p[1]; if (px < 0 || py < 0 || px > 127 || py > 127) continue; var k = py * 128 + px; if (seen[k]) continue; seen[k] = 1; var i = k * 4; if (!same(i)) continue; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; q.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]); }
        g.putImageData(im, 0, 0);
      }
      cv.addEventListener('pointerdown', function (e) {
        e.preventDefault(); cv.setPointerCapture(e.pointerId); var p = pos(e); snap();
        if (tool === 'fill') { fill(p[0], p[1]); return; }
        if (tool === 'stamp') { g.font = Math.round(size * 4 + 14) + 'px system-ui,"Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(stamp, p[0], p[1]); return; }
        drawing = true; lx = p[0]; ly = p[1]; line(lx, ly, lx, ly);
      });
      cv.addEventListener('pointermove', function (e) { if (!drawing) return; var p = pos(e); line(lx, ly, p[0], p[1]); lx = p[0]; ly = p[1]; });
      cv.addEventListener('pointerup', function () { drawing = false; }); cv.addEventListener('pointercancel', function () { drawing = false; });
      body.querySelector('.tools').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.t) setTool(b.dataset.t);
        if (b.dataset.s) { size = +b.dataset.s; [].forEach.call(body.querySelectorAll('.tools [data-s]'), function (x) { x.classList.toggle('on', x === b); }); }
        if (b.dataset.a === 'undo' && undo.length) g.putImageData(undo.pop(), 0, 0);
        if (b.dataset.a === 'clear') { snap(); g.clearRect(0, 0, 128, 128); }
      });
      body.querySelector('input[type=file]').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0]; if (!f) return; var u = URL.createObjectURL(f), im = new Image();
        im.onload = function () { snap(); g.clearRect(0, 0, 128, 128); var s = Math.max(128 / im.width, 128 / im.height), w = im.width * s, h = im.height * s; g.imageSmoothingQuality = 'high'; g.drawImage(im, (128 - w) / 2, (128 - h) / 2, w, h); URL.revokeObjectURL(u); };
        im.src = u;
      });
      var go = body.querySelector('.go'), msg = body.querySelector('.msg'), nm = body.querySelector('input[type=text]');
      go.addEventListener('click', function () {
        var name = nm.value.toLowerCase().replace(/[^a-z0-9_]/g, ''); nm.value = name;
        var px = g.getImageData(0, 0, 128, 128).data, any = false; for (var i = 3; i < px.length; i += 16) if (px[i] > 10) { any = true; break; }
        if (!any) { msg.className = 'msg bad'; msg.textContent = 'Draw something first.'; return; }
        if (name.length < 2) { msg.className = 'msg bad'; msg.textContent = 'Give it a name: 2 to 20 letters, numbers or _.'; nm.focus(); return; }
        go.disabled = true; msg.className = 'msg'; msg.textContent = 'Sending…';
        api('/api/emotes/create', { name: name, png: cv.toDataURL('image/png'), public: body.querySelector('input[type=checkbox]').checked }).then(function (r) {
          go.disabled = false;
          if (!r.ok) { msg.className = 'msg bad'; msg.textContent = r.message || 'That didn’t work.'; return; }
          msg.className = 'msg good'; msg.textContent = ':' + r.emote.name + ': is waiting for staff to approve it. You’ll find it under My emotes.';
          g.clearRect(0, 0, 128, 128); nm.value = ''; undo = []; E.load(true);
        }).catch(function () { go.disabled = false; msg.className = 'msg bad'; msg.textContent = 'Could not reach ScrollHub. Try again.'; });
      });
    }
    show(tab || 'wheel');
  };
})();
