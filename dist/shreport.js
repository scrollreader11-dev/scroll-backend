/* Report a chat message: a small flag button on other people's chat lines (casino, Games, Starship Traitor,
   Discord). Tapping it asks why, then sends /api/chat/report. Staff see the message with the chat around it.
   SHReport.attach(row, { scope, mid, channel, nick, self }) adds the button to a chat line element.
   SHReport.open({ scope, mid, channel, nick, text }) opens the "why" box directly (for menus). */
(function () {
  if (window.SHReport) return;
  var REASONS = [['mean', 'Mean or bullying'], ['words', 'Bad words'], ['spam', 'Spam'], ['personal', 'Asking for or sharing personal info'], ['other', 'Something else']];
  function css() {
    if (document.getElementById('shrepCss')) return;
    var s = document.createElement('style'); s.id = 'shrepCss';
    s.textContent = [
      '.shrep-b{appearance:none;border:0;background:rgba(255,255,255,.12);color:#fff;width:22px;height:22px;border-radius:7px;margin-left:6px;padding:0;font-size:12px;line-height:22px;cursor:pointer;opacity:0;vertical-align:middle;transition:opacity .15s;pointer-events:auto}',
      '.shrep-row:hover .shrep-b,.shrep-row:focus-within .shrep-b,.shrep-row.shrep-on .shrep-b,.shrep-b:focus-visible{opacity:1}',
      '.shrep-b:hover{background:#e11d48}', '.shrep-b:focus-visible{outline:2px solid #fff;outline-offset:1px}',
      '@media (hover:none){.shrep-b{opacity:.55}}',
      '.shrep-scrim{position:fixed;inset:0;z-index:2147483000;background:rgba(3,6,13,.55);display:grid;place-items:center;padding:16px;font:15px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
      '.shrep-box{width:min(420px,100%);background:#0f1830;color:#f2f6ff;border-radius:18px;box-shadow:0 0 0 1px rgba(150,185,255,.2),0 24px 60px rgba(0,0,0,.6);padding:20px}',
      '.shrep-box h2{margin:0 0 4px;font-size:19px}.shrep-box .q{margin:0 0 12px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.06);color:#c9d6f2;font-size:14px;word-break:break-word}',
      '.shrep-box .q b{color:#fff}.shrep-box label{display:flex;gap:10px;align-items:center;padding:9px 10px;border-radius:10px;cursor:pointer}.shrep-box label:hover{background:rgba(255,255,255,.06)}',
      '.shrep-box input[type=radio]{accent-color:#e11d48;width:17px;height:17px;margin:0}',
      '.shrep-box .row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}',
      '.shrep-box button{border:0;border-radius:11px;padding:10px 16px;font:inherit;font-weight:700;cursor:pointer}.shrep-box .go{background:#e11d48;color:#fff}.shrep-box .go:disabled{opacity:.5;cursor:default}.shrep-box .no{background:rgba(255,255,255,.1);color:#fff}',
      '.shrep-box button:focus-visible,.shrep-box label:focus-within{outline:2px solid #60a5fa;outline-offset:2px}',
      '.shrep-box .msg{margin:10px 0 0;font-size:14px;color:#fca5a5;min-height:18px}.shrep-box .done{text-align:center;padding:8px 0}.shrep-box .done p{color:#b9c6e4;margin:6px 0 14px}',
    ].join('');
    document.head.appendChild(s);
  }
  function token() { try { return localStorage.getItem('sh_token') || ''; } catch (e) { return ''; } }
  function open(o) {
    css();
    var prev = document.activeElement, scrim = document.createElement('div'); scrim.className = 'shrep-scrim';
    var box = document.createElement('div'); box.className = 'shrep-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'shrepT');
    box.innerHTML = '<h2 id="shrepT">Report this message</h2><p class="q"></p><div role="radiogroup" aria-label="Why are you reporting it?"></div><p class="msg" role="status"></p><div class="row"><button type="button" class="no">Cancel</button><button type="button" class="go" disabled>Send report</button></div>';
    var q = box.querySelector('.q'), b = document.createElement('b'); b.textContent = (o.nick || 'Player') + ': '; q.appendChild(b); q.appendChild(document.createTextNode(o.text || ''));
    var grp = box.querySelector('[role=radiogroup]'), pick = '';
    REASONS.forEach(function (r) { var l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'shrepR'; i.value = r[0]; i.onchange = function () { pick = r[0]; go.disabled = false; }; l.appendChild(i); l.appendChild(document.createTextNode(r[1])); grp.appendChild(l); });
    var go = box.querySelector('.go'), no = box.querySelector('.no'), msg = box.querySelector('.msg');
    function close() { scrim.remove(); document.removeEventListener('keydown', key, true); try { prev && prev.focus && prev.focus(); } catch (e) {} }
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } else e.stopPropagation(); }
    no.onclick = close; scrim.addEventListener('click', function (e) { if (e.target === scrim) close(); });
    document.addEventListener('keydown', key, true);
    go.onclick = function () {
      go.disabled = true; msg.textContent = '';
      var hd = { 'content-type': 'application/json' }, t = token(); if (t) hd.authorization = 'Bearer ' + t;
      fetch('/api/chat/report', { method: 'POST', credentials: 'include', headers: hd, body: JSON.stringify({ scope: o.scope, mid: o.mid, channel: o.channel || '', reason: pick }) })
        .then(function (r) { return r.json(); }).then(function (j) {
          if (j && j.ok) { box.innerHTML = '<div class="done"><h2>Thanks for telling us</h2><p>' + (j.already ? 'You already reported this message. ' : '') + 'Staff will look at the message and what was said around it. If someone is being mean, you can also leave the chat.</p><button type="button" class="go">Done</button></div>'; var d = box.querySelector('.go'); d.onclick = close; d.focus(); }
          else { msg.textContent = (j && j.message) || 'That report couldn’t be sent. Try again.'; go.disabled = false; }
        }, function () { msg.textContent = 'You seem to be offline. Try again.'; go.disabled = false; });
    };
    scrim.appendChild(box); document.body.appendChild(scrim);
    var first = grp.querySelector('input'); if (first) first.focus();
  }
  function attach(row, o) {
    if (!row || !o || !o.mid || o.self) return;
    css(); row.classList.add('shrep-row'); row.dataset.mid = o.mid;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'shrep-b'; b.textContent = '⚑';
    b.setAttribute('aria-label', 'Report message from ' + (o.nick || 'player')); b.title = 'Report';
    b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); open({ scope: o.scope, mid: o.mid, channel: o.channel, nick: o.nick, text: o.text != null ? o.text : (row.textContent || '').replace(/⚑$/, '').trim() }); });
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    row.appendChild(b);
  }
  window.SHReport = { attach: attach, open: open };
})();
