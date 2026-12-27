/* ScrollHub command console. One owner account only (the server checks it on every request: console.hello
   and every action sent with via:'console'). Opening the tab boots the terminal; each command runs one of the
   normal staff actions, so every permission and the audit log still apply. */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.adminKit) return;
  var K = Hub.adminKit, P = K.PANES, h = Hub.h;
  var OWNER = 'scrollreader11';
  K.consoleOk = function () { return !!(Hub.me && Hub.me.role === 'owner' && String(Hub.me.name || '').toLowerCase() === OWNER); };

  // the tab: only exists for the owner account
  if (!K.TABS.some(function (t) { return t[0] === 'console'; })) K.TABS.push(['console', 'Command console', 'terminal', 2, 'Console', 'cmd terminal command line shell console run commands']);
  // a terminal icon for the tab (Lucide square-terminal, ISC)
  (function () {
    if (document.getElementById('i-terminal')) return;
    var sp = document.querySelector('svg symbol') && document.querySelector('svg symbol').parentNode; if (!sp) return;
    var NS = 'http://www.w3.org/2000/svg', sy = document.createElementNS(NS, 'symbol'); sy.setAttribute('id', 'i-terminal'); sy.setAttribute('viewBox', '0 0 24 24');
    sy.innerHTML = '<path d="m7 11 2-2-2-2"/><path d="M11 13h4"/><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>';
    sp.appendChild(sy);
  })();

  function post(body) { body.via = 'console'; return Hub.api('/api/staff/act', { body: body }); }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- sound (soft, optional) ----------
  var AC = null, soundOn = Hub.ls.raw('sh_cmd_sound') !== '0';
  function tone(f, d, vol, type) {
    if (!soundOn) return;
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
      o.type = type || 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.03, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) {}
  }

  // ---------- styles ----------
  function css() {
    if (document.getElementById('cmdCss')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600;700&family=VT323&display=swap'; document.head.appendChild(l);
    var s = document.createElement('style'); s.id = 'cmdCss';
    s.textContent = [
      '.cmd{--amb:#ffb43a;--amb2:#ffd58a;--dim:#a0682a;--bad:#ff6a4d;--ok:#c9f27a;--bg:#0c0804;position:relative;border-radius:18px;overflow:hidden;background:var(--bg);min-height:min(72vh,640px);height:min(72vh,640px);box-shadow:0 0 0 2px #2a1a08,0 0 0 9px #120c06,0 0 0 10px #3a2610,0 24px 60px rgba(0,0,0,.55);color:var(--amb);font:15px/1.45 "IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace;text-shadow:0 0 6px rgba(255,170,50,.45)}',
      '.cmd *{box-sizing:border-box}',
      '.cmd .scr{position:absolute;inset:0;padding:18px 20px 14px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#5a3a14 transparent;transform-origin:50% 50%}',
      '.cmd::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:3;background:repeating-linear-gradient(180deg,rgba(0,0,0,.28) 0 1px,transparent 1px 3px)}',
      '.cmd::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:4;background:radial-gradient(120% 90% at 50% 50%,transparent 60%,rgba(0,0,0,.55) 100%);box-shadow:inset 0 0 90px rgba(255,150,40,.06)}',
      '.cmd.on .scr{animation:cmdOn .55s cubic-bezier(.2,.8,.2,1) both}',
      '@keyframes cmdOn{0%,40%{transform:scale(1,.004);opacity:0}70%{transform:scale(1,1.02);opacity:1}100%{transform:none}}',
      '.cmd .beam{position:absolute;left:8%;right:8%;top:50%;height:2px;margin-top:-1px;z-index:2;background:#ffe3b0;box-shadow:0 0 18px 4px rgba(255,180,60,.8),0 0 60px 10px rgba(255,140,30,.35);border-radius:2px;animation:cmdBeam .75s ease-out both;pointer-events:none}',
      '@keyframes cmdBeam{0%{transform:scaleX(0);opacity:1}35%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1) scaleY(60);opacity:0}}',
      '.cmd.flick .scr{animation:cmdFlick 2.6s steps(1) infinite}@keyframes cmdFlick{0%,100%{opacity:1}48%{opacity:.94}50%{opacity:1}83%{opacity:.97}}',
      '.cmd .ln{white-space:pre-wrap;word-break:break-word;min-height:1.45em}',
      '.cmd .dim{color:var(--dim);text-shadow:none}.cmd .hi{color:var(--amb2)}.cmd .bad{color:var(--bad);text-shadow:0 0 8px rgba(255,90,60,.5)}.cmd .ok{color:var(--ok);text-shadow:0 0 8px rgba(190,240,110,.4)}',
      '.cmd .art{font:20px/1 VT323,"IBM Plex Mono",monospace;color:var(--amb2);text-shadow:0 0 10px rgba(255,180,60,.8),0 0 28px rgba(255,140,30,.35);white-space:pre;overflow:hidden;margin:6px 0 2px}',
      '@media (max-width:640px){.cmd .art{font-size:11px}.cmd{font-size:13px}}',
      '.cmd .bar{display:inline-block;width:min(360px,60vw);height:12px;border:1px solid var(--dim);vertical-align:-1px;margin:0 8px;position:relative}.cmd .bar i{position:absolute;inset:1px auto 1px 1px;background:var(--amb);box-shadow:0 0 8px var(--amb)}',
      '.cmd .stamp{display:inline-block;margin:10px 0 4px;padding:6px 16px;border:2px solid currentColor;font:700 22px/1 "IBM Plex Mono",monospace;letter-spacing:.32em;animation:cmdStamp .5s cubic-bezier(.2,1.6,.4,1) both}',
      '@keyframes cmdStamp{from{transform:scale(1.8);opacity:0}to{transform:none;opacity:1}}',
      '.cmd .pr{display:flex;align-items:baseline;gap:0;min-height:1.45em}.cmd .pr .ps{color:var(--ok);white-space:nowrap}.cmd .pr .ps b{color:var(--amb2);font-weight:600}',
      '.cmd .pr input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:var(--amb2);font:inherit;text-shadow:inherit;caret-color:var(--amb2);padding:0 0 0 8px}',
      '.cmd table{border-collapse:collapse;margin:2px 0 4px}.cmd td,.cmd th{padding:1px 14px 1px 0;text-align:left;vertical-align:top;white-space:nowrap}.cmd th{color:var(--dim);font-weight:600;text-shadow:none;border-bottom:1px solid #3a2610}',
      '.cmd .tbl{overflow-x:auto;max-width:100%}',
      '.cmd .cskip{position:absolute;right:14px;bottom:10px;z-index:5;font-size:12px;color:var(--dim);text-shadow:none;letter-spacing:.06em}',
      '.cmd .cur{display:inline-block;width:.6em;height:1.05em;background:var(--amb);vertical-align:-2px;box-shadow:0 0 8px var(--amb);animation:cmdBlink 1s steps(1) infinite}@keyframes cmdBlink{50%{opacity:0}}',
      '.cmd-wrap{max-width:1100px}'
    ].join('');
    document.head.appendChild(s);
  }

  var ART = [
    ' ____   ____ ____   ___  _     _     _   _ _   _ ____  ',
    '/ ___| / ___|  _ \\ / _ \\| |   | |   | | | | | | | __ ) ',
    '\\___ \\| |   | |_) | | | | |   | |   | |_| | | | |  _ \\ ',
    ' ___) | |___|  _ <| |_| | |___| |___|  _  | |_| | |_) |',
    '|____/ \\____|_| \\_\\\\___/|_____|_____|_| |_|\\___/|____/ '
  ].join('\n');

  // ---------- the pane ----------
  P.console = function (host) {
    css();
    if (!K.consoleOk()) { host.appendChild(K.empty('This console only opens for the site owner.')); return; }
    var wrap = h('div', { class: 'cmd-wrap' }), box = h('div', { class: 'cmd' }), scr = h('div', { class: 'scr', role: 'log', 'aria-live': 'polite' });
    box.appendChild(scr); wrap.appendChild(box); host.appendChild(wrap);
    var T = { box: box, scr: scr, hist: [], hi: -1, busy: false, confirm: null, tail: null, info: null, input: null, dead: false };
    try { T.hist = JSON.parse(Hub.ls.raw('sh_cmd_hist') || '[]').slice(-80); } catch (e) {}
    var gone = setInterval(function () { if (!document.body.contains(box)) { T.dead = true; clearInterval(gone); stopTail(T); } }, 1000);
    box.addEventListener('mousedown', function (e) { if (T.input && !window.getSelection().toString() && e.target.tagName !== 'INPUT') setTimeout(function () { if (T.input) try { T.input.focus({ preventScroll: true }); } catch (er) {} }, 0); });
    boot(T);
  };

  function el(cls, text) { var d = document.createElement('div'); d.className = 'ln' + (cls ? ' ' + cls : ''); if (text != null) d.textContent = text; return d; }
  function out(T, text, cls) { var d = el(cls, text); if (T.prompt) T.scr.insertBefore(d, T.prompt); else T.scr.appendChild(d); T.scr.scrollTop = T.scr.scrollHeight; return d; }
  function outNode(T, n) { if (T.prompt) T.scr.insertBefore(n, T.prompt); else T.scr.appendChild(n); T.scr.scrollTop = T.scr.scrollHeight; return n; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function fmtUp(s) { s = s | 0; var d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + 'd ' : '') + hh + 'h ' + m + 'm'; }
  function fmtB(b) { b = +b || 0; return b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : b > 1e3 ? (b / 1e3).toFixed(0) + ' KB' : b + ' B'; }
  function when(ts) { if (!ts) return '-'; var d = new Date(ts); return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
  function table(T, cols, rows) {
    var w = h('div', { class: 'tbl' }), t = document.createElement('table'), tr = document.createElement('tr');
    cols.forEach(function (c) { var th = document.createElement('th'); th.textContent = c; tr.appendChild(th); }); t.appendChild(tr);
    rows.forEach(function (r) { var x = document.createElement('tr'); r.forEach(function (v) { var td = document.createElement('td'); td.textContent = v == null ? '' : String(v); x.appendChild(td); }); t.appendChild(x); });
    w.appendChild(t); outNode(T, w);
  }
  // typewriter for boot lines
  function type(T, text, cls, cps) {
    var d = out(T, '', cls); if (reduce || T.skip) { d.textContent = text; return Promise.resolve(d); }
    var i = 0, step = Math.max(1, Math.round((cps || 90) / 30));
    return new Promise(function (res) { var iv = setInterval(function () { if (T.dead) { clearInterval(iv); return res(d); } if (T.skip) { d.textContent = text; clearInterval(iv); return res(d); } i += step; d.textContent = text.slice(0, i); T.scr.scrollTop = T.scr.scrollHeight; if (i % 6 === 0) tone(1400 + Math.random() * 300, 0.012, 0.008); if (i >= text.length) { clearInterval(iv); res(d); } }, 33); });
  }
  function wait(T, ms) { return T.skip || reduce ? Promise.resolve() : sleep(ms); }

  // ---------- boot ----------
  function boot(T) {
    T.skip = false; T.prompt = null; T.input = null; T.scr.innerHTML = '';
    T.box.classList.remove('on', 'flick'); void T.box.offsetWidth; T.box.classList.add('on');
    if (!reduce) { var beam = h('div', { class: 'beam' }); T.box.appendChild(beam); setTimeout(function () { if (beam.parentNode) beam.parentNode.removeChild(beam); }, 900); }
    var skipEl = h('div', { class: 'cskip', text: 'press any key to skip' }); T.box.appendChild(skipEl);
    function sk() { T.skip = true; }
    document.addEventListener('keydown', sk, true); T.box.addEventListener('click', sk);
    tone(60, 0.5, 0.05, 'sawtooth'); setTimeout(function () { tone(880, 0.06, 0.02); }, 420);
    var hello = post({ action: 'console.hello' }).catch(function () { return null; });
    var host = location.host;
    (async function () {
      await wait(T, 520);
      await type(T, 'SCROLLHUB OPERATOR CONSOLE  rev 1.0', 'hi', 140);
      await type(T, '(c) ScrollHub. Unauthorized access is logged.', 'dim', 160);
      out(T, '');
      var checks = [['Memory check', '640K OK'], ['Mounting /dev/scrollhub', 'OK'], ['Loading command table', '41 commands'], ['Opening secure channel to ' + host, 'OK']];
      for (var i = 0; i < checks.length; i++) {
        var d = await type(T, '[    ] ' + checks[i][0] + ' ', '', 220);
        await wait(T, 160 + Math.random() * 220);
        d.textContent = '[ OK ] ' + checks[i][0] + '  ' + checks[i][1]; d.className = 'ln';
        var tag = document.createElement('span'); tag.className = 'ok'; tag.textContent = '[ OK ]'; d.textContent = ' ' + checks[i][0] + '  '; d.insertBefore(tag, d.firstChild); var tail = document.createElement('span'); tail.className = 'dim'; tail.textContent = checks[i][1]; d.appendChild(tail);
        tone(1200, 0.03, 0.012);
      }
      // the real check, from the server
      var line = await type(T, 'Verifying operator identity ', '', 200);
      var bar = h('span', { class: 'bar' }), fill = h('i'); bar.appendChild(fill); line.appendChild(bar); var pct = document.createElement('span'); line.appendChild(pct);
      var r = null, done = false; hello.then(function (x) { r = x; done = true; });
      for (var p = 0; p <= 100; p += 4) { if (p > 80 && !done) { p = 80; await sleep(80); if (T.dead) return; continue; } fill.style.width = p + '%'; pct.textContent = ' ' + p + '%'; await wait(T, 26); }
      await hello; fill.style.width = '100%'; pct.textContent = ' 100%';
      document.removeEventListener('keydown', sk, true); T.box.removeEventListener('click', sk); if (skipEl.parentNode) skipEl.parentNode.removeChild(skipEl);
      if (!r || !r.ok) {
        var st = outNode(T, h('div', { class: 'stamp bad', text: 'ACCESS DENIED' })); tone(140, 0.5, 0.05, 'sawtooth');
        out(T, (r && r.message) || 'The server refused this console.', 'bad');
        return;
      }
      T.info = r;
      var art = outNode(T, h('div', { class: 'art', text: ART }));
      if (!reduce) { art.style.opacity = '0'; await sleep(40); art.style.transition = 'opacity .5s'; art.style.opacity = '1'; }
      outNode(T, h('div', { class: 'stamp ok', text: 'ACCESS GRANTED' })); tone(660, 0.09, 0.03); setTimeout(function () { tone(990, 0.16, 0.03); }, 110);
      out(T, 'Welcome back, ' + r.user + '.  node ' + r.node + '  ·  up ' + fmtUp(r.up) + '  ·  ' + r.mem + ' MB  ·  ' + r.online + ' online  ·  ' + r.rooms + ' live rooms', 'dim');
      out(T, 'Type help to see every command. Tab completes, ↑ ↓ go through history, Ctrl+C stops a running command.', 'dim');
      out(T, '');
      T.box.classList.add('flick');
      prompt(T);
    })();
  }

  function prompt(T) {
    var row = h('div', { class: 'pr' }), ps = h('span', { class: 'ps' }), inp = h('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Command' });
    ps.innerHTML = ''; var b = document.createElement('b'); b.textContent = (T.info && T.info.user) || OWNER; ps.appendChild(b); ps.appendChild(document.createTextNode('@scrollhub:~$'));
    row.appendChild(ps); row.appendChild(inp); T.scr.appendChild(row); T.prompt = row; T.input = inp;
    inp.addEventListener('keydown', function (e) { onKey(T, e); });
    setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }, 30); T.scr.scrollTop = T.scr.scrollHeight;
  }
  function echo(T, text) { var d = out(T, ''), s = document.createElement('span'); s.className = 'ok'; s.textContent = ((T.info && T.info.user) || OWNER) + '@scrollhub:~$ '; d.appendChild(s); d.appendChild(document.createTextNode(text)); }

  function onKey(T, e) {
    var inp = T.input;
    if (e.ctrlKey && (e.key === 'c' || e.key === 'C') && !window.getSelection().toString()) { e.preventDefault(); if (T.tail) { stopTail(T); out(T, '^C', 'dim'); } else if (T.confirm) { T.confirm = null; out(T, '^C  cancelled', 'dim'); } else { echo(T, inp.value + '^C'); inp.value = ''; } return; }
    if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); clearScr(T); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); if (!T.hist.length) return; T.hi = T.hi < 0 ? T.hist.length - 1 : Math.max(0, T.hi - 1); inp.value = T.hist[T.hi]; return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); if (T.hi < 0) return; T.hi++; if (T.hi >= T.hist.length) { T.hi = -1; inp.value = ''; } else inp.value = T.hist[T.hi]; return; }
    if (e.key === 'Tab') { e.preventDefault(); complete(T); return; }
    if (e.key !== 'Enter') { if (e.key.length === 1) tone(1800 + Math.random() * 400, 0.008, 0.006); return; }
    e.preventDefault();
    var raw = inp.value; inp.value = ''; T.hi = -1;
    if (T.confirm) { var c = T.confirm; T.confirm = null; echo(T, raw); if (/^y(es)?$/i.test(raw.trim())) run(T, c.fn); else out(T, 'Cancelled.', 'dim'); return; }
    echo(T, raw);
    if (!raw.trim()) return;
    if (T.hist[T.hist.length - 1] !== raw) T.hist.push(raw); T.hist = T.hist.slice(-80); try { localStorage.setItem('sh_cmd_hist', JSON.stringify(T.hist)); } catch (er) {}
    exec(T, raw);
  }
  function clearScr(T) { while (T.scr.firstChild && T.scr.firstChild !== T.prompt) T.scr.removeChild(T.scr.firstChild); }
  function complete(T) {
    var v = T.input.value, parts = v.split(' ');
    if (parts.length > 1) { if (parts[0] === 'cevent' && parts.length === 2) { var ek = T.evKeys || ['uprising', 'giant', 'scrollrain', 'disco', 'blackout', 'golden', 'meteor', 'treasure', 'balloons', 'tornado', 'dragon', 'winter', 'boss', 'wheel', 'spotlight', 'fireworks'], em = ek.filter(function (k) { return k.indexOf(parts[1]) === 0; }); if (em.length === 1) T.input.value = 'cevent ' + em[0]; else if (em.length) out(T, em.join('   '), 'dim'); return; }
    if (parts[0] === 'game' && parts.length === 2 && T.gameKeys) { var gm = T.gameKeys.filter(function (k) { return k.indexOf(parts[1]) === 0; }); if (gm.length === 1) T.input.value = 'game ' + gm[0] + ' '; else if (gm.length) out(T, gm.join('   '), 'dim'); } return; }
    var m = Object.keys(CMDS).filter(function (k) { return k.indexOf(v) === 0 && !CMDS[k].alias; });
    if (m.length === 1) T.input.value = m[0] + ' '; else if (m.length) out(T, m.join('   '), 'dim');
  }
  function tokens(s) { var r = [], re = /"([^"]*)"|'([^']*)'|(\S+)/g, m; while ((m = re.exec(s))) r.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]); return r; }
  function exec(T, raw) {
    var tk = tokens(raw), name = (tk.shift() || '').toLowerCase(), c = CMDS[name];
    if (c && c.alias) c = CMDS[c.alias];
    if (!c) { out(T, name + ': command not found. Type help.', 'bad'); tone(180, 0.12, 0.03, 'sawtooth'); return; }
    var rest = raw.trim().slice(raw.trim().indexOf(' ') + 1); if (raw.trim().indexOf(' ') < 0) rest = '';
    if (c.min && tk.length < c.min) { out(T, 'usage: ' + c.u, 'bad'); return; }
    run(T, function () { return c.run(T, tk, rest); });
  }
  function run(T, fn) {
    if (T.busy) { out(T, 'Still running the last command.', 'dim'); return; }
    T.busy = true; T.input.disabled = true;
    var spin = out(T, '', 'dim'), fr = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏', i = 0, iv = setInterval(function () { spin.textContent = fr[i++ % fr.length] + ' working'; }, 80);
    Promise.resolve().then(fn).catch(function (e) { out(T, 'error: ' + (e && e.message || e), 'bad'); }).then(function () {
      clearInterval(iv); if (spin.parentNode) spin.parentNode.removeChild(spin);
      T.busy = false; if (T.input) { T.input.disabled = false; try { T.input.focus({ preventScroll: true }); } catch (e) {} }
    });
  }
  function ask(T, question, fn) { out(T, question + '  [y/N]', 'hi'); T.confirm = { fn: fn }; tone(520, 0.06, 0.02); }
  function res(T, r, okText) {
    if (r && r.ok) { out(T, okText || 'done.', 'ok'); tone(990, 0.05, 0.015); return true; }
    out(T, (r && (r.message || r.error)) || 'The server did not answer.', 'bad'); tone(180, 0.12, 0.03, 'sawtooth'); return false;
  }
  function act(body) { return post(body); }
  function findLive(name) {
    return act({ action: 'players.live' }).then(function (r) {
      var l = (r && r.players) || r && r.list || [];
      var n = String(name).toLowerCase(), hit = l.filter(function (p) { return String(p.nickname || '').toLowerCase() === n; })[0] || l.filter(function (p) { return String(p.nickname || '').toLowerCase().indexOf(n) === 0; })[0];
      return hit || null;
    });
  }
  function stopTail(T) { if (T.tail) { clearInterval(T.tail); T.tail = null; } }

  // ---------- commands ----------
  // u: usage, d: what it does, g: group, min: least number of arguments
  var CMDS = {
    help: { g: 'Console', u: 'help [command]', d: 'List commands, or explain one.', run: function (T, a) {
      if (a[0]) { var c = CMDS[a[0]]; if (c && c.alias) c = CMDS[c.alias]; if (!c) return out(T, 'No command called ' + a[0], 'bad'); out(T, c.u, 'hi'); out(T, '  ' + c.d); return; }
      var gs = {}; Object.keys(CMDS).forEach(function (k) { var c = CMDS[k]; if (c.alias) return; (gs[c.g] = gs[c.g] || []).push([c.u, c.d]); });
      Object.keys(gs).forEach(function (g) { out(T, ''); out(T, '── ' + g.toUpperCase() + ' ' + '─'.repeat(Math.max(2, 40 - g.length)), 'dim'); table(T, ['command', 'what it does'], gs[g]); });
    } },
    clear: { g: 'Console', u: 'clear', d: 'Clear the screen (Ctrl+L).', run: function (T) { clearScr(T); } },
    cls: { alias: 'clear' },
    reboot: { g: 'Console', u: 'reboot', d: 'Run the boot sequence again.', run: function (T) { stopTail(T); boot(T); } },
    exit: { g: 'Console', u: 'exit', d: 'Close the console and go back to the overview.', run: function () { location.hash = '#/admin/overview'; } },
    open: { g: 'Console', u: 'open <panel>', min: 1, d: 'Jump to an owner panel, e.g. open players.', run: function (T, a) {
      var t = K.TABS.filter(function (x) { return x[0] === a[0] || x[1].toLowerCase().indexOf(a.join(' ').toLowerCase()) === 0; })[0];
      if (!t) return out(T, 'No panel called ' + a.join(' ') + '. Panels: ' + K.TABS.map(function (x) { return x[0]; }).join(', '), 'bad'); location.hash = '#/admin/' + t[0];
    } },
    sound: { g: 'Console', u: 'sound on|off', d: 'Turn the console beeps on or off.', run: function (T, a) { soundOn = a[0] !== 'off'; try { localStorage.setItem('sh_cmd_sound', soundOn ? '1' : '0'); } catch (e) {} out(T, 'Sound ' + (soundOn ? 'on.' : 'off.'), 'ok'); } },
    history: { g: 'Console', u: 'history', d: 'Show the commands you ran.', run: function (T) { T.hist.slice(-30).forEach(function (x, i) { out(T, String(i + 1).padStart(4) + '  ' + x, 'dim'); }); } },
    echo: { g: 'Console', u: 'echo <text>', d: 'Print text.', run: function (T, a, rest) { out(T, rest); } },
    date: { g: 'Console', u: 'date', d: 'Show the time here.', run: function (T) { out(T, new Date().toString()); } },
    whoami: { g: 'Console', u: 'whoami', d: 'Who the server says you are.', run: function (T) { return act({ action: 'console.hello' }).then(function (r) { if (!res(T, r, r && r.user + '  (owner, console access)')) return; T.info = r; }); } },

    status: { g: 'Server', u: 'status', d: 'Uptime, memory, players online and database use.', run: function (T) {
      return Promise.all([act({ action: 'syshealth' }), act({ action: 'db.usage' }), act({ action: 'rooms.list' })]).then(function (rs) {
        var s = rs[0] || {}, u = (rs[1] && rs[1].usage) || null, rm = rs[2] || {};
        table(T, ['', ''], [
          ['uptime', s.uptimeFormatted || '-'], ['memory', fmtB(s.memRss) + ' (heap ' + fmtB(s.memHeap) + ')'], ['online now', s.onlineNow != null ? s.onlineNow : '-'],
          ['game rooms', (rm.rooms || []).length + ' live · ' + (rm.online || 0) + ' players in Games'],
          ['database', u ? (u.pct != null ? Math.round(u.pct) + '% of the monthly limit' : '') + ' · ' + fmtB(u.bytes) + ' · ' + (u.cmds || 0).toLocaleString() + ' commands' : 'n/a'],
          ['errors', ((s.errorLog || []).length) + ' recent']
        ]);
        if (u && u.pct >= 75) out(T, 'Heads up: the database is past ' + Math.round(u.pct) + '% of this month’s limit.', 'bad');
      });
    } },
    uptime: { alias: 'status' },
    db: { g: 'Server', u: 'db', d: 'Database traffic this month and the forecast.', run: function (T) { return act({ action: 'db.usage' }).then(function (r) { if (!r || !r.ok) return res(T, r); var u = r.usage || {}; table(T, ['', ''], Object.keys(u).filter(function (k) { return typeof u[k] !== 'object'; }).map(function (k) { return [k, /bytes/i.test(k) ? fmtB(u[k]) : u[k]]; })); }); } },
    logs: { g: 'Server', u: 'logs [lines]', d: 'The last lines of the server log (default 25).', run: function (T, a) { var n = Math.max(1, Math.min(250, +a[0] || 25)); return act({ action: 'log.tail', since: 0 }).then(function (r) { if (!r || !r.ok) return res(T, r); (r.lines || []).slice(-n).forEach(function (x) { out(T, new Date(x.ts).toLocaleTimeString() + '  ' + x.t, x.lvl === 'error' ? 'bad' : x.lvl === 'warn' ? 'hi' : 'dim'); }); }); } },
    tail: { g: 'Server', u: 'tail', d: 'Follow the server log live. Ctrl+C stops.', run: function (T) {
      return act({ action: 'log.tail', since: 0 }).then(function (r) {
        if (!r || !r.ok) return res(T, r); var last = r.last || 0; (r.lines || []).slice(-8).forEach(function (x) { out(T, new Date(x.ts).toLocaleTimeString() + '  ' + x.t, 'dim'); });
        out(T, '— following the log. Ctrl+C to stop —', 'hi'); stopTail(T);
        T.tail = setInterval(function () { if (T.dead) return stopTail(T); act({ action: 'log.tail', since: last }).then(function (q) { if (!q || !q.ok) return; (q.lines || []).forEach(function (x) { out(T, new Date(x.ts).toLocaleTimeString() + '  ' + x.t, x.lvl === 'error' ? 'bad' : ''); }); if (q.last) last = q.last; }); }, 2000);
      });
    } },
    traffic: { g: 'Server', u: 'traffic', d: 'Site bandwidth this month.', run: function (T) { return act({ action: 'traffic' }).then(function (r) { if (!r || !r.ok) return res(T, r); table(T, ['', ''], Object.keys(r).filter(function (k) { return k !== 'ok' && typeof r[k] !== 'object'; }).map(function (k) { return [k, /bytes/i.test(k) ? fmtB(r[k]) : r[k]]; })); }); } },
    audit: { g: 'Server', u: 'audit [n]', d: 'Who did what, newest first (default 15).', run: function (T, a) { var n = Math.max(1, Math.min(200, +a[0] || 15)); return act({ action: 'audit.list' }).then(function (r) { if (!r || !r.ok) return res(T, r); table(T, ['when', 'who', 'action', 'target', 'detail'], (r.audit || []).slice(0, n).map(function (x) { return [when(x.ts), x.by, x.action, x.target, String(x.detail || '').slice(0, 50)]; })); }); } },

    online: { g: 'Players', u: 'online', d: 'Everyone on the site right now.', run: function (T) { return act({ action: 'players.live' }).then(function (r) { if (!r || !r.ok) return res(T, r); var l = r.players || r.list || []; out(T, l.length + ' online', 'hi'); table(T, ['name', 'account', 'doing', 'where'], l.slice(0, 80).map(function (p) { return [p.nickname, p.account ? 'yes' : 'guest', p.activity || '', p.location || '']; })); }); } },
    who: { alias: 'online' },
    find: { g: 'Players', u: 'find <name>', min: 1, d: 'Search accounts by name.', run: function (T, a) { return act({ action: 'players.search', q: a.join(' ') }).then(function (r) { if (!r || !r.ok) return res(T, r); if (!(r.players || []).length) return out(T, 'No accounts match.', 'dim'); table(T, ['username', 'online', 'role'], r.players.map(function (p) { return [p.username, p.online ? 'yes' : '', p.role || '']; })); }); } },
    info: { g: 'Players', u: 'info <username>', min: 1, d: 'Everything about one account.', run: function (T, a) {
      return act({ action: 'player.get', username: a[0] }).then(function (r) {
        if (!r || !r.ok) return res(T, r); var p = r.player, lv = p.live || {}, c = p.casino || {};
        table(T, ['', ''], [['username', p.username], ['role', p.role || 'player'], ['created', when(p.createdAt)], ['last seen', when(p.lastSeen)], ['online', lv.online ? 'yes, ' + (lv.activity || lv.location || '') : 'no'],
          ['banned', p.ban ? (p.ban.reason || 'yes') + (p.ban.until ? ' until ' + when(p.ban.until) : ' (permanent)') : 'no'], ['muted', lv.muted ? 'yes' : 'no'], ['frozen', lv.frozen ? 'yes' : 'no'],
          ['scrolls', c.coins != null ? Number(c.coins).toLocaleString() : c.balance != null ? Number(c.balance).toLocaleString() : '-'], ['note', p.note || '']]);
      });
    } },
    coins: { g: 'Players', u: 'coins <username> <amount> [set]', min: 2, d: 'Give scrolls (negative takes them). Add "set" to set the balance.', run: function (T, a) {
      var set = a[2] === 'set', n = Math.floor(+a[1]); if (!isFinite(n)) return out(T, 'The amount must be a number.', 'bad');
      var body = set ? { action: 'player.coins', username: a[0], mode: 'set', amount: Math.max(0, n) } : n < 0 ? { action: 'player.coins', username: a[0], mode: 'take', amount: -n } : { action: 'player.coins', username: a[0], mode: 'give', amount: n };
      return act(body).then(function (r) { res(T, r, (set ? 'Set ' : n < 0 ? 'Took ' : 'Gave ') + Math.abs(n).toLocaleString() + ' scrolls' + (set ? ' as the balance of ' : n < 0 ? ' from ' : ' to ') + a[0] + (r && r.balance != null ? '. Balance: ' + Number(r.balance).toLocaleString() : '.')); });
    } },
    ban: { g: 'Players', u: 'ban <username> [minutes|perm] [reason]', min: 1, d: 'Ban an account. Default is permanent.', run: function (T, a) {
      var mins = a[1] && /^\d+$/.test(a[1]) ? +a[1] : 0, reason = a.slice(a[1] && (/^\d+$/.test(a[1]) || a[1] === 'perm') ? 2 : 1).join(' ') || 'Banned by the owner';
      ask(T, 'Ban ' + a[0] + (mins ? ' for ' + mins + ' minutes' : ' permanently') + ' (' + reason + ')?', function () { return act({ action: 'player.ban', username: a[0], minutes: mins, reason: reason }).then(function (r) { res(T, r, a[0] + ' is banned.'); }); });
    } },
    unban: { g: 'Players', u: 'unban <username>', min: 1, d: 'Lift an account ban.', run: function (T, a) { return act({ action: 'player.unban', username: a[0] }).then(function (r) { res(T, r, a[0] + ' can sign in again.'); }); } },
    signout: { g: 'Players', u: 'signout <username>', min: 1, d: 'Sign an account out on every device.', run: function (T, a) { ask(T, 'Sign ' + a[0] + ' out everywhere?', function () { return act({ action: 'player.signout', username: a[0] }).then(function (r) { res(T, r, a[0] + ' was signed out everywhere.'); }); }); } },
    kick: { g: 'Players', u: 'kick <name> [message]', min: 1, d: 'Kick someone who is online.', run: function (T, a) { return findLive(a[0]).then(function (p) { if (!p) return out(T, 'Nobody called ' + a[0] + ' is online.', 'bad'); return act({ action: 'kick', id: p.id, message: a.slice(1).join(' ') || undefined }).then(function (r) { res(T, r, 'Kicked ' + p.nickname + '.'); }); }); } },
    mute: { g: 'Players', u: 'mute <name> [minutes]', min: 1, d: 'Mute someone in chat (0 = until unmuted).', run: function (T, a) { return findLive(a[0]).then(function (p) { if (!p) return out(T, 'Nobody called ' + a[0] + ' is online.', 'bad'); return act({ action: 'mute', id: p.id, minutes: +a[1] || 0 }).then(function (r) { res(T, r, 'Muted ' + p.nickname + (+a[1] ? ' for ' + a[1] + ' minutes.' : '.')); }); }); } },
    unmute: { g: 'Players', u: 'unmute <name>', min: 1, d: 'Unmute someone.', run: function (T, a) { return findLive(a[0]).then(function (p) { if (!p) return out(T, 'Nobody called ' + a[0] + ' is online.', 'bad'); return act({ action: 'unmute', id: p.id }).then(function (r) { res(T, r, 'Unmuted ' + p.nickname + '.'); }); }); } },
    freeze: { g: 'Players', u: 'freeze <name> [minutes]', min: 1, d: 'Freeze someone’s screen.', run: function (T, a) { return findLive(a[0]).then(function (p) { if (!p) return out(T, 'Nobody called ' + a[0] + ' is online.', 'bad'); return act({ action: 'freeze', id: p.id, on: true, minutes: +a[1] || 0 }).then(function (r) { res(T, r, 'Froze ' + p.nickname + '.'); }); }); } },
    unfreeze: { g: 'Players', u: 'unfreeze <name>', min: 1, d: 'Unfreeze someone.', run: function (T, a) { return findLive(a[0]).then(function (p) { if (!p) return out(T, 'Nobody called ' + a[0] + ' is online.', 'bad'); return act({ action: 'freeze', id: p.id, on: false }).then(function (r) { res(T, r, 'Unfroze ' + p.nickname + '.'); }); }); } },
    staff: { g: 'Players', u: 'staff', d: 'List owners, co-owners and mods.', run: function (T) { return act({ action: 'staff.list' }).then(function (r) { if (!r || !r.ok) return res(T, r); table(T, ['username', 'role'], (r.staff || []).map(function (s) { return [s.username || s.name, s.role]; })); }); } },

    announce: { g: 'Messages', u: 'announce <title> | <message>', min: 1, d: 'Post an announcement to the bell.', run: function (T, a, rest) { var p = rest.split('|'), title = p[0].trim(), body = (p[1] || '').trim(); return act({ action: 'announce', title: title, content: body }).then(function (r) { res(T, r, 'Announced: ' + title); }); } },
    banner: { g: 'Messages', u: 'banner <text> | banner off', min: 1, d: 'Show a banner across the top of the site.', run: function (T, a, rest) { var off = rest.trim() === 'off'; return act({ action: 'broadcast', text: off ? '' : rest }).then(function (r) { res(T, r, off ? 'Banner removed.' : 'Banner is up.'); }); } },
    popup: { g: 'Messages', u: 'popup <text>', min: 1, d: 'Pop a message up on every open screen.', run: function (T, a, rest) { return act({ action: 'sendall', cmd: { type: 'popup', text: rest } }).then(function (r) { res(T, r, 'Sent to ' + (r && r.sent != null ? r.sent : '?') + ' screens.'); }); } },
    countdown: { g: 'Messages', u: 'countdown <minutes> <label> | countdown off', min: 1, d: 'Put a countdown on the site.', run: function (T, a) { if (a[0] === 'off') return act({ action: 'live.countdown', label: '', at: 0 }).then(function (r) { res(T, r, 'Countdown cleared.'); }); var m = +a[0]; if (!(m > 0)) return out(T, 'usage: countdown <minutes> <label>', 'bad'); var label = a.slice(1).join(' ') || 'Something big'; return act({ action: 'live.countdown', label: label, at: Date.now() + m * 60000 }).then(function (r) { res(T, r, 'Counting down to "' + label + '" in ' + m + ' min.'); }); } },
    slow: { g: 'Messages', u: 'slow <channel> <seconds>', min: 2, d: 'Slow mode for a chat channel (0 turns it off).', run: function (T, a) { return act({ action: 'setslow', channel: a[0], seconds: +a[1] || 0 }).then(function (r) { res(T, r, +a[1] ? 'Slow mode ' + a[1] + 's in ' + a[0] + '.' : 'Slow mode off in ' + a[0] + '.'); }); } },

    cevents: { g: 'Casino events', u: 'cevents', d: 'List the new casino floor events and what is running.', run: function (T) { return act({ action: 'c2.events' }).then(function (r) { if (!r || !r.ok) return res(T, r); table(T, ['key', 'event', 'length'], r.kinds.map(function (k) { return [k.key, k.name, k.dur + 's']; })); out(T, r.live.length ? 'Running: ' + r.live.map(function (e) { return e.kind + ' (' + e.left + 's left)'; }).join(', ') : 'Nothing running.', 'dim'); T.evKeys = r.kinds.map(function (k) { return k.key; }); }); } },
    cevent: { g: 'Casino events', u: 'cevent <key>', min: 1, d: 'Start a show on the new casino floor for everyone there.', run: function (T, a) { return act({ action: 'c2.event', kind: a[0] }).then(function (r) { res(T, r, (r && r.name) + ' started on the casino floor (' + (r && r.dur) + 's).'); }); } },
    cstop: { g: 'Casino events', u: 'cstop', d: 'Stop every casino floor event.', run: function (T) { return act({ action: 'c2.stop' }).then(function (r) { res(T, r, 'Stopped ' + (r && r.stopped || 0) + ' event(s).'); }); } },
    health: { g: 'Server', u: 'health [15m|1h|6h|24h]', d: 'Is the site healthy? Speed, errors, load and players, with charts.', run: function (T, a) {
      return act({ action: 'health.get', range: a[0] || '1h' }).then(function (r) {
        if (!r || !r.ok) return res(T, r); var v = r.verdict, t = r.totals, n = r.now_ || {};
        out(T, v.level >= 2 ? '● STRUGGLING' : v.level ? '● WARNINGS' : '● HEALTHY', v.level >= 2 ? 'bad' : v.level ? 'hi' : 'ok');
        v.reasons.forEach(function (x) { out(T, '  ' + x.text, x.lvl >= 2 ? 'bad' : 'hi'); });
        table(T, ['', ''], [['range', r.range + ' (' + r.minutes + ' min)'], ['requests', t.req.toLocaleString() + '  (' + Math.round(t.req / Math.max(1, r.minutes)) + '/min)'], ['answer time', 'typical ' + t.p50 + ' ms · 95% under ' + t.p95 + ' ms · 99% under ' + t.p99 + ' ms'], ['server errors', t.e5 + ' failed requests · ' + t.errs + ' logged errors'], ['now', (n.online || 0) + ' online · ' + (n.sockets || 0) + ' connections · ' + (n.rss || 0) + ' MB · CPU ' + (n.cpu || 0) + '% · stall ' + (n.lag || 0) + ' ms'], ['database', fmtB(t.dbb) + ' · ' + t.dbc.toLocaleString() + ' commands']]);
        var S = r.series, bars = '▁▂▃▄▅▆▇█';
        function spark(k) { var v2 = S.map(function (x) { return +x[k] || 0; }), mx = Math.max.apply(null, v2.concat([1])); return v2.slice(-60).map(function (x) { return bars[Math.min(7, Math.floor(x / mx * 7.99))]; }).join('') + '  max ' + (k === 'dbb' ? fmtB(mx) : Math.round(mx) + ({ p95: ' ms', lag: ' ms', cpu: '%', rss: ' MB' }[k] || '')); }
        out(T, ''); [['requests  ', 'req'], ['95% time  ', 'p95'], ['stalls    ', 'lag'], ['cpu       ', 'cpu'], ['memory    ', 'rss'], ['online    ', 'online'], ['database  ', 'dbb']].forEach(function (q) { out(T, q[0] + spark(q[1]), q[1] === 'lag' || q[1] === 'p95' ? 'hi' : ''); });
        out(T, 'Full charts: open health  (Owner panel › Site health)', 'dim');
      });
    } },
    slow: { g: 'Server', u: 'slow [15m|1h|6h|24h]', d: 'The slowest pages and requests.', run: function (T, a) { return act({ action: 'health.get', range: a[0] || '1h' }).then(function (r) { if (!r || !r.ok) return res(T, r); if (!r.slow.length) return out(T, 'Not enough traffic yet.', 'dim'); table(T, ['route', 'requests', 'avg', '95% under', 'slowest', 'failed'], r.slow.map(function (x) { return [x.route, x.n, x.avg + ' ms', x.p95 + ' ms', x.max + ' ms', x.err || '']; })); }); } },
    errors: { g: 'Server', u: 'errors [15m|1h|6h|24h]', d: 'Errors grouped by message, and failed requests.', run: function (T, a) { return act({ action: 'health.get', range: a[0] || '6h' }).then(function (r) { if (!r || !r.ok) return res(T, r); if (!r.errors.length && !r.fails.length) return out(T, 'No errors in this range. Clean run.', 'ok'); r.errors.forEach(function (e) { out(T, (e.n > 1 ? '×' + e.n + '  ' : '') + e.msg, 'bad'); out(T, '      last ' + when(e.last), 'dim'); }); if (r.fails.length) { out(T, ''); table(T, ['when', 'status', 'route', 'time'], r.fails.map(function (f) { return [when(f.ts), f.status, f.route, f.ms + ' ms']; })); } }); } },
    maint: { g: 'Server', u: 'maint on [minutes] [message] | maint off | maint', d: 'Maintenance mode: players see a "be right back" page; staff keep access.', run: function (T, a) {
      if (!a[0]) return act({ action: 'maint.get' }).then(function (r) { var m = r && r.maint; out(T, m && m.on ? 'Maintenance is ON' + (m.until ? ' until ' + when(m.until) : '') + (m.msg ? ' · "' + m.msg + '"' : '') : 'The site is open.', m && m.on ? 'hi' : 'ok'); });
      if (a[0] === 'off') return act({ action: 'maint.set', on: false }).then(function (r) { res(T, r, 'The site is open again.'); });
      if (a[0] !== 'on') return out(T, 'usage: maint on [minutes] [message] | maint off', 'bad');
      var mins = /^\d+$/.test(a[1] || '') ? +a[1] : 0, msg = a.slice(mins ? 2 : 1).join(' ');
      ask(T, 'Turn on maintenance' + (mins ? ' for ' + mins + ' minutes' : '') + '? Players will see the maintenance page.', function () { return act({ action: 'maint.set', on: true, mins: mins, msg: msg }).then(function (r) { res(T, r, 'Maintenance is ON' + (mins ? ' for ' + mins + ' min.' : '. Type "maint off" to open the site.')); }); });
    } },
    schedule: { g: 'Casino events', u: 'schedule <when> <command> [daily|weekly] | schedule | schedule cancel <id>', d: 'Run a command later. when: "in 10m", "in 2h", "23:59", "2026-12-31 23:59". Commands: cevent, announce, banner, party, rain, countdown, boost, maint.', run: function (T, a, rest) {
      if (!a[0] || a[0] === 'list') return act({ action: 'sched.list' }).then(function (r) { if (!r || !r.ok) return res(T, r); if (!r.jobs.length) return out(T, 'Nothing scheduled.', 'dim'); table(T, ['id', 'when', 'repeat', 'what', 'by'], r.jobs.map(function (j) { return [j.id, when(j.at), j.every || 'once', j.label + (j.err ? '  (last run failed: ' + j.err + ')' : ''), j.by]; })); });
      if (a[0] === 'cancel') return act({ action: 'sched.cancel', id: a[1] }).then(function (r) { res(T, r, 'Cancelled: ' + (r && r.job && r.job.label)); });
      var tk = a.slice(), at = 0, now = new Date();
      if (tk[0] === 'in' && /^\d+(m|h|d)$/.test(tk[1] || '')) { var nn = parseInt(tk[1], 10), u = tk[1].slice(-1); at = Date.now() + nn * (u === 'm' ? 60000 : u === 'h' ? 3600000 : 86400000); tk.splice(0, 2); }
      else if (/^\d{4}-\d{2}-\d{2}$/.test(tk[0] || '') && /^\d{1,2}:\d{2}$/.test(tk[1] || '')) { at = new Date(tk[0] + 'T' + (tk[1].length === 4 ? '0' + tk[1] : tk[1])).getTime(); tk.splice(0, 2); }
      else if (/^\d{1,2}:\d{2}$/.test(tk[0] || '')) { var hh = tk[0].split(':'), d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), +hh[0], +hh[1]); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); at = d.getTime(); tk.splice(0, 1); }
      if (!at) return out(T, 'I couldn\'t read the time. Try "in 10m", "23:59" or "2026-12-31 23:59".', 'bad');
      var every = ''; if (tk[tk.length - 1] === 'daily' || tk[tk.length - 1] === 'weekly') every = tk.pop() === 'daily' ? 'day' : 'week';
      var cmd = (tk.shift() || '').toLowerCase(), txt = tk.join(' '), what = null;
      if (cmd === 'cevent') what = { action: 'c2.event', kind: tk[0] };
      else if (cmd === 'announce') { var pp = txt.split('|'); what = { action: 'announce', title: pp[0].trim(), content: (pp[1] || '').trim() }; }
      else if (cmd === 'banner') what = { action: 'broadcast', text: txt === 'off' ? '' : txt };
      else if (cmd === 'party') what = { action: 'fun.party' };
      else if (cmd === 'boss') what = { action: 'boss.start', hp: +tk[0] || 5000, hours: +tk[1] || 24 };
      else if (cmd === 'rain') what = { action: 'fun.rain', amount: +tk[0] };
      else if (cmd === 'countdown') what = { action: 'live.countdown', mins: +tk[0] || 10, label: tk.slice(1).join(' ') || 'Something big' };
      else if (cmd === 'boost') what = { action: 'boost.set', mult: +tk[0] || 2, mins: +tk[1] || 60 };
      else if (cmd === 'maint') what = tk[0] === 'off' ? { action: 'maint.set', on: false } : { action: 'maint.set', on: true, mins: /^\d+$/.test(tk[1] || '') ? +tk[1] : 0, msg: tk.slice(/^\d+$/.test(tk[1] || '') ? 2 : 1).join(' ') };
      if (!what) return out(T, 'Can\'t schedule "' + cmd + '". Use cevent, announce, banner, party, rain, countdown, boost or maint.', 'bad');
      return act({ action: 'sched.add', at: at, every: every, what: what }).then(function (r) { res(T, r, r && r.job ? 'Scheduled ' + r.job.label + ' for ' + when(r.job.at) + (every ? ', every ' + every : '') + '  (id ' + r.job.id + ')' : ''); });
    } },
    boss: { g: 'Fun', u: 'boss | boss start <hp> [hours] | boss stop', d: 'King Bust attacks the whole site; every win anywhere hits him.', run: function (T, a) {
      if (a[0] === 'start') { var hp = +a[1] || 5000, hr = +a[2] || 24; return act({ action: 'boss.start', hp: hp, hours: hr }).then(function (r) { res(T, r, 'King Bust escaped the casino with ' + hp.toLocaleString() + ' HP. ' + hr + 'h on the clock.'); if (r && r.ok && window.SHBoss) SHBoss.refresh(); }); }
      if (a[0] === 'stop') { return new Promise(function (done) { ask(T, 'Stop King Bust without paying anyone?', function () { return act({ action: 'boss.stop' }).then(function (r) { res(T, r, 'He is gone.'); done(); }); }); done(); }); }
      return act({ action: 'boss.get' }).then(function (r) {
        if (!r || !r.ok) return res(T, r);
        if (!r.on) return out(T, r.result ? 'No boss right now. Last time: ' + (r.result.won ? 'defeated by ' + r.result.fighters + ' players.' : r.result.stopped ? 'stopped.' : 'he got away.') : 'No boss right now. Try: boss start 5000 24', 'dim');
        var p = r.hp / r.max, n = 30, f = Math.round(p * n);
        out(T, 'KING BUST  [' + '█'.repeat(f) + '░'.repeat(n - f) + ']  ' + r.hp.toLocaleString() + ' / ' + r.max.toLocaleString() + ' HP', 'bad');
        out(T, r.fighters + ' fighters · ' + r.hits + ' hits · ends ' + when(r.endsAt), 'dim');
        if (r.top.length) table(T, ['#', 'fighter', 'damage'], r.top.map(function (t, i) { return [i + 1, t.name, t.dmg]; }));
        if (r.recent.length) r.recent.slice(0, 5).forEach(function (x) { out(T, '  ' + x.name + ' hit for ' + x.dmg + ' (' + x.src + ')', 'dim'); });
      });
    } },
    party: { g: 'Fun', u: 'party', d: 'Confetti for everyone on the site.', run: function (T) { return act({ action: 'fun.party' }).then(function (r) { res(T, r, (r && r.message) || 'Party started.'); }); } },
    rain: { g: 'Fun', u: 'rain <amount>', min: 1, d: 'Rain scrolls on everyone online.', run: function (T, a) { var n = Math.floor(+a[0]); ask(T, 'Rain ' + n.toLocaleString() + ' scrolls on everyone online?', function () { return act({ action: 'fun.rain', amount: n }).then(function (r) { res(T, r, (r && r.message) || 'It’s raining scrolls.'); }); }); } },
    raffle: { g: 'Fun', u: 'raffle <amount> [winners]', min: 1, d: 'Pick random online winners and pay them.', run: function (T, a) { return act({ action: 'fun.raffle', amount: Math.floor(+a[0]), count: +a[1] || 1 }).then(function (r) { res(T, r, (r && r.message) || ('Winners: ' + ((r && r.winners) || []).join(', '))); }); } },

    games: { g: 'Games', u: 'games', d: 'Every game and whether it’s on.', run: function (T) { return act({ action: 'games.get' }).then(function (r) { if (!r || !r.ok) return res(T, r); T.gameKeys = (r.games || []).map(function (g) { return g.key; }); table(T, ['key', 'game', 'state'], (r.games || []).map(function (g) { return [g.key, g.name, g.off ? 'OFF' : 'on']; })); }); } },
    game: { g: 'Games', u: 'game <key> on|off', min: 2, d: 'Switch a game on or off for everyone.', run: function (T, a) { var off = a[1] === 'off'; if (!off && a[1] !== 'on') return out(T, 'usage: game <key> on|off', 'bad'); return act({ action: 'games.set', key: a[0], off: off }).then(function (r) { res(T, r, a[0] + ' is ' + (off ? 'OFF' : 'on') + '.'); }); } },
    rooms: { g: 'Games', u: 'rooms', d: 'Live matches in Games.', run: function (T) { return act({ action: 'rooms.list' }).then(function (r) { if (!r || !r.ok) return res(T, r); var l = r.rooms || []; if (!l.length) return out(T, 'No live rooms.', 'dim'); table(T, ['id', 'game', 'kind', 'state', 'code', 'players'], l.map(function (x) { return [x.id, x.game, x.kind, x.state, x.code || '', (x.players || []).length || x.n || '']; })); }); } },
    endroom: { g: 'Games', u: 'endroom <id>', min: 1, d: 'End a running match.', run: function (T, a) { ask(T, 'End match #' + a[0] + '?', function () { return act({ action: 'rooms.end', id: a[0] }).then(function (r) { res(T, r, 'Match #' + a[0] + ' ended.'); }); }); } }
  };
  K.consoleCmds = CMDS;
})();
