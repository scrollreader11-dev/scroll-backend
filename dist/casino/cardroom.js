/* ============================================================
   Scrolls Casino — Card Room tables in the VIP Lounge.
   • Texas Hold'em (No Limit, 6 seats) — real players, live.
   • Be the Dealer — a player banks a blackjack table and IS the house.
   State arrives over the casino floor socket (g: 'poker' / 'pdeal').
   Server: casinocards.js
   ============================================================ */
(function () {
  var SC = window.SC; if (!SC || !SC.mp) return;
  var fmt = SC.fmt, esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sfx = function (n) { try { SC.sfx && SC.sfx(n); } catch (e) {} }, toast = function (m) { SC.toast(m); };
  var send = function (o) { SC.netSend(Object.assign({ t: 'g' }, o)); };
  var meId = function () { return SC.myId ? SC.myId() : 0; };
  var now = function () { return SC.now ? SC.now() : Date.now(); };
  var CR = SC.cards = SC.cards || {}; CR.poker = CR.poker || {}; CR.pdeal = CR.pdeal || {}; CR.hole = {};
  var cur = { open: false, id: '', lastHand: {}, lastBoard: {}, lastTurn: '' };

  // ---------------------------------------------------------------- socket hooks
  var origSnap = SC.mp.snapshot, origGame = SC.mp.onGame;
  SC.mp.snapshot = function (g) { if (g && g.poker) CR.poker = g.poker; if (g && g.pdeal) CR.pdeal = g.pdeal; origSnap.call(SC.mp, g); if (cur.open) render(); };
  SC.mp.onGame = function (m) {
    if (m.g !== 'poker' && m.g !== 'pdeal') return origGame.call(SC.mp, m);
    if (m.ev === 'err') { toast(m.msg || 'That didn’t work'); return; }
    if (m.g === 'poker' && m.ev === 'hole') { CR.hole[m.id] = m.cards; if (cur.open && cur.id === m.id) render(); return; }
    if (m.ev === 'state') {
      var s = m.s, prev = (m.g === 'poker' ? CR.poker : CR.pdeal)[s.id];
      (m.g === 'poker' ? CR.poker : CR.pdeal)[s.id] = s;
      if (m.g === 'poker') pokerSounds(s, prev);
      if (cur.open && cur.id === s.id) render();
    }
  };

  // ---------------------------------------------------------------- styles
  var css = document.createElement('style');
  css.textContent = [
    '#cardr{--gold:#ffd166;--gold2:#ffe39a;--gold3:#b07b00;--ink:#120e2e;position:fixed;inset:max(12px,3vh) max(10px,3vw);z-index:2147483600;display:none;flex-direction:column;background:var(--panel,#231c55);border:4px solid var(--line,#120e2e);border-radius:24px;box-shadow:0 8px 0 #0a0820,0 0 0 100vmax rgba(10,6,30,.55);overflow:hidden;color:var(--txt,#f3f1ff);font-family:inherit;user-select:none}',
    '#cardr.open{display:flex;animation:crIn .28s cubic-bezier(.2,1.3,.4,1)}','@keyframes crIn{from{transform:scale(.94);opacity:0}}',
    '#cardr .ch{display:flex;align-items:center;gap:10px;padding:10px max(16px,env(safe-area-inset-right)) 10px max(16px,env(safe-area-inset-left));border-bottom:1px solid rgba(255,209,102,.25)}',
    '#cardr .ct{font-family:inherit;font-weight:700;letter-spacing:0;color:var(--gold2);font-size:20px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#cardr .ct small{display:block;font-family:Fredoka,sans-serif;letter-spacing:0;font-weight:500;color:var(--mut);font-size:12px}',
    '#cardr .cg{flex:1}',
    '#cardr .cpill{border:1px solid rgba(255,209,102,.35);background:rgba(0,0,0,.35);border-radius:999px;padding:6px 12px;font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '#cardr .cbt{height:38px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,209,102,.4);background:transparent;color:var(--gold2);font:600 14px Fredoka,sans-serif;cursor:pointer;white-space:nowrap}',
    '#cardr .cbt:hover{background:rgba(255,209,102,.1)}',
    '#cardr .cx{width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,209,102,.45);background:transparent;color:var(--gold2);font-size:18px;cursor:pointer;flex:none}',
    '#cardr .cstage{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;align-items:center;padding:24px 16px 16px}',
    // the felt
    '#cardr .kfelt{position:relative;width:min(1000px,100%);aspect-ratio:2.05/1;margin:70px auto 96px;border-radius:50%/50%;background:radial-gradient(ellipse at 50% 42%,#1d6e52,#0f3d2f 60%,#0a2b21);border:14px solid #120e2e;box-shadow:inset 0 0 0 2px rgba(255,209,102,.55),inset 0 0 80px rgba(0,0,0,.55),0 0 0 2px #120e2e,0 30px 60px rgba(0,0,0,.6)}',
    '#cardr .kfelt::before{content:"";position:absolute;inset:9%;border-radius:50%;border:1px solid rgba(255,209,102,.25)}',
    '#cardr .mid{position:absolute;left:50%;top:50%;transform:translate(-50%,-56%);display:flex;flex-direction:column;align-items:center;gap:10px;width:70%}',
    '#cardr .board{display:flex;gap:8px;justify-content:center;min-height:86px}',
    '#cardr .pot{font-weight:700;color:var(--gold2);background:rgba(0,0,0,.45);border-radius:999px;padding:4px 14px;font-variant-numeric:tabular-nums}',
    '#cardr .logl{font-size:13px;color:#d7efe4;opacity:.9;text-align:center;min-height:18px}',
    '#cardr .mark{font-family:inherit;letter-spacing:.3em;font-size:11px;color:rgba(251,227,161,.4)}',
    // cards
    '#cardr .pc{position:relative;width:58px;height:84px;border-radius:8px;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,1.3,.5,1)}',
    '#cardr .pc.in{animation:pcIn .45s cubic-bezier(.2,.9,.3,1.1) both}',
    '@keyframes pcIn{from{transform:translateY(-60px) rotate(-12deg) scale(.6);opacity:0}to{transform:none;opacity:1}}',
    '#cardr .pc .f,#cardr .pc .b{position:absolute;inset:0;border-radius:8px;backface-visibility:hidden;box-shadow:0 4px 10px rgba(0,0,0,.45)}',
    '#cardr .pc .f{background:#fffdf7;border:1px solid #d9d2bf;color:#151515;font:700 16px Fredoka,sans-serif}',
    '#cardr .pc .f.red{color:#c81e3a}',
    '#cardr .pc .f .a{position:absolute;left:5px;top:3px;line-height:1;text-align:center}',
    '#cardr .pc .f .m{position:absolute;inset:0;display:grid;place-items:center;font-size:28px;padding-top:8px}',
    '#cardr .pc .b{transform:rotateY(180deg);background:repeating-linear-gradient(45deg,#6b1426 0 5px,#561020 5px 10px);border:3px solid #fffdf7}',
    '#cardr .pc.down{transform:rotateY(180deg)}',
    '#cardr .pc.slot{background:rgba(0,0,0,.18);border:1px dashed rgba(255,209,102,.3);box-shadow:none}',
    '#cardr .pc.best .f{box-shadow:0 0 0 3px var(--gold2),0 0 18px rgba(251,227,161,.8)}',
    '#cardr .pc.sm{width:40px;height:58px}#cardr .pc.sm .f{font-size:12px}#cardr .pc.sm .f .m{font-size:18px}',
    // seats
    '#cardr .kseat{position:absolute;transform:translate(-50%,-50%);width:150px;display:flex;flex-direction:column;align-items:center;gap:4px;z-index:2}',
    '#cardr .kseat .hole{display:flex;gap:3px;height:58px;margin-bottom:-14px;z-index:1}',
    '#cardr .kseat .plate{position:relative;min-width:132px;padding:7px 12px 7px 46px;border-radius:14px;background:linear-gradient(180deg,#3b2f8f,#2c2468);border:1px solid rgba(255,209,102,.4);box-shadow:0 6px 16px rgba(0,0,0,.5);text-align:left}',
    '#cardr .kseat .av{position:absolute;left:6px;top:50%;transform:translateY(-50%);width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-weight:700;color:#2a1800;background:linear-gradient(180deg,var(--gold2),var(--gold))}',
    '#cardr .kseat .knm{font-weight:600;font-size:14px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#cardr .kseat .sk{font-size:13px;color:var(--gold2);font-variant-numeric:tabular-nums}',
    '#cardr .kseat.turn .plate{border-color:var(--gold2);box-shadow:0 0 0 2px var(--gold2),0 0 24px rgba(251,227,161,.5)}',
    '#cardr .kseat.fold{opacity:.45}',
    '#cardr .kseat.win .plate{border-color:#5fe39a;box-shadow:0 0 0 2px #5fe39a,0 0 30px rgba(95,227,154,.6);animation:winP 1s ease 3}',
    '@keyframes winP{50%{transform:scale(1.06)}}',
    '#cardr .kseat .ring{position:absolute;inset:-4px;border-radius:16px;pointer-events:none}',
    '#cardr .kseat .act{position:absolute;top:-12px;right:-8px;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#120e2e;border:1px solid var(--gold3);color:var(--gold2);white-space:nowrap}',
    '#cardr .kseat .won{font-size:12px;font-weight:700;color:#5fe39a;text-align:center;white-space:nowrap}',
    '#cardr .kseat .bet{position:absolute;display:flex;align-items:center;gap:5px;font-weight:700;font-size:13px;color:#fff;background:rgba(0,0,0,.5);padding:2px 9px 2px 3px;border-radius:999px;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '#cardr .chipi{width:18px;height:18px;border-radius:50%;background:radial-gradient(circle,#fff 0 25%,#c81e3a 26% 60%,#fff 61% 66%,#c81e3a 67%);box-shadow:0 2px 0 rgba(0,0,0,.4)}',
    '#cardr .btnD{position:absolute;width:24px;height:24px;border-radius:50%;background:#fffdf7;color:#111;font-weight:800;font-size:12px;display:grid;place-items:center;box-shadow:0 2px 6px rgba(0,0,0,.5)}',
    '#cardr .kseat.me{flex-direction:row;align-items:center;width:auto;gap:10px;transform:translate(-50%,-62%)}#cardr .kseat.me .hole{height:auto;margin:0;gap:4px}#cardr .kseat.me .won{position:absolute;top:100%;left:0;right:0;margin-top:4px}',
    '#cardr .kempty{position:absolute;transform:translate(-50%,-50%);width:120px;height:52px;border-radius:14px;border:1px dashed rgba(255,209,102,.5);background:rgba(0,0,0,.25);color:var(--gold2);font:600 14px Fredoka,sans-serif;cursor:pointer;z-index:2}',
    '#cardr div.kempty{display:grid;place-items:center}','#cardr .kempty:hover{background:rgba(255,209,102,.12)}',
    // controls
    '#cardr .bar{position:sticky;bottom:0;width:min(1000px,100%);display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:center;padding:14px;border-radius:18px;background:rgba(44,36,104,.97);border:1px solid rgba(255,209,102,.3);box-shadow:0 -10px 30px rgba(0,0,0,.5)}',
    '#cardr .bar .info{width:100%;text-align:center;color:var(--mut);font-size:14px}',
    '#cardr .bar .info b{color:var(--gold2)}',
    '#cardr .bb{height:50px;min-width:110px;padding:0 20px;border-radius:14px;border:1px solid var(--gold3);background:linear-gradient(180deg,var(--gold2),var(--gold) 60%,#c99a3a);color:#2a1a02;font:700 17px Fredoka,sans-serif;cursor:pointer;box-shadow:0 5px 0 #6e5216}',
    '#cardr .bb:active{transform:translateY(4px);box-shadow:0 1px 0 #6e5216}',
    '#cardr .bb:disabled{filter:grayscale(.6) brightness(.7);cursor:default;transform:none}',
    '#cardr .bb.red{background:linear-gradient(180deg,#ff8a8a,#d9364f);color:#fff;border-color:#8a1b2c;box-shadow:0 5px 0 #5c1220}',
    '#cardr .bb.green{background:linear-gradient(180deg,#8ff0b9,#3fcf83);color:#03230f;border-color:#2a8a57;box-shadow:0 5px 0 #1b5c3a}',
    '#cardr .bb.dark{background:#2c2468;color:var(--gold2);box-shadow:0 5px 0 #000}',
    '#cardr .rz{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center}',
    '#cardr input[type=range]{width:200px;accent-color:#e9c46a}',
    '#cardr input.cin{height:44px;width:120px;border-radius:12px;border:1px solid rgba(255,209,102,.4);background:#1b1545;color:var(--gold2);font:700 17px Fredoka,sans-serif;text-align:center}',
    '#cardr .mini{height:34px;padding:0 10px;border-radius:9px;border:1px solid rgba(255,209,102,.35);background:transparent;color:var(--gold2);font:600 13px Fredoka,sans-serif;cursor:pointer}',
    // modal
    '#cardr .cm{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(10,6,30,.6);padding:16px}',
    '#cardr .cmb{width:min(420px,100%);padding:24px;border-radius:20px;background:radial-gradient(500px 260px at 50% -20%,#3b2f8f,#231c55 70%);border:4px solid #120e2e;box-shadow:0 6px 0 #0a0820;text-align:center}',
    '#cardr .cmb h4{font-family:inherit;letter-spacing:0;color:var(--gold2);margin:0 0 8px;font-size:24px}',
    '#cardr .cmb p{color:var(--mut);font-size:14px;line-height:1.5;margin:0 0 14px}',
    '#cardr .cmb .ctray{margin:4px 0 26px;min-height:170px}','#cardr .cmb .need{background:rgba(0,0,0,.25);border:3px solid #120e2e;border-radius:14px;padding:12px;margin:10px 0}','#cardr .cmb .kbig{font:700 30px Fredoka,sans-serif;color:var(--gold2);margin:6px 0 10px;font-variant-numeric:tabular-nums}',
    // dealer table
    '#cardr .dfelt{position:relative;width:min(1000px,100%);min-height:440px;margin:10px auto 20px;border-radius:0 0 50% 50%/0 0 70% 70%;background:radial-gradient(ellipse at 50% 20%,#1d6e52,#0f3d2f 60%,#0a2b21);border:14px solid #120e2e;border-top-width:10px;box-shadow:inset 0 0 0 2px rgba(255,209,102,.5),inset 0 0 80px rgba(0,0,0,.55),0 30px 60px rgba(0,0,0,.6);padding:22px 16px 40px}',
    '#cardr .dtop{display:flex;flex-direction:column;align-items:center;gap:8px}',
    '#cardr .bank{display:flex;gap:10px;align-items:center;padding:8px 16px;border-radius:14px;background:rgba(0,0,0,.45);border:1px solid rgba(255,209,102,.45)}',
    '#cardr .bank b{color:var(--gold2);font-variant-numeric:tabular-nums}',
    '#cardr .dseats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:40px}',
    '#cardr .dseat{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;border-radius:16px;min-height:170px}',
    '#cardr .dseat.turn{background:rgba(251,227,161,.08);box-shadow:inset 0 0 0 2px var(--gold2)}',
    '#cardr .dhand{display:flex;justify-content:center;min-height:62px}#cardr .dhand .pc{margin:0 -8px}',
    '#cardr .dres{font-weight:700;font-size:14px;min-height:20px}#cardr .dres.w{color:#5fe39a}#cardr .dres.l{color:#ff8a8a}#cardr .dres.p{color:var(--gold2)}',
    '#cardr .note{color:var(--mut);font-size:13px;line-height:1.5;text-align:center;max-width:620px;margin:6px auto 0}',
    '@media (max-width:760px){#cardr .kfelt{aspect-ratio:auto;height:520px;border-radius:120px;margin:60px auto 90px}#cardr .kseat.me{flex-direction:column;transform:translate(-50%,-70%)}#cardr .ch{flex-wrap:wrap}#cardr .ct{flex:1;min-width:0}#cardr .cg{display:none}#cardr #crTools{order:5;width:100%;display:flex;gap:6px;justify-content:center}#cardr #crTools .cbt{margin:0!important;height:34px;font-size:13px;padding:0 10px}#cardr .kempty{width:84px;height:44px;font-size:12px}#cardr .kseat .act{right:-4px;font-size:10px}#cardr .kseat{width:112px}#cardr .kseat .plate{min-width:104px;padding:6px 8px 6px 38px}#cardr .kseat .av{width:26px;height:26px;font-size:12px}#cardr .kseat .knm{font-size:12px;max-width:70px}#cardr .pc{width:42px;height:60px}#cardr .pc .f .m{font-size:20px}#cardr .pc .f{font-size:12px}#cardr .board{gap:4px;min-height:62px}#cardr .mid{width:92%}#cardr .dseats{grid-template-columns:repeat(2,minmax(0,1fr))}#cardr .ct{font-size:14px}#cardr .cpill{display:none}#cardr .dfelt{border-radius:0 0 60px 60px}}',
    '@media (prefers-reduced-motion:reduce){#cardr *{animation:none!important;transition:none!important}}'
  ].join('\n');
  document.head.appendChild(css);

  var root = document.createElement('div'); root.id = 'cardr'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Card table');
  root.innerHTML = '<div class="ch"><div class="ct" id="crT">Table<small id="crSub"></small></div><div class="cg"></div><div class="cpill" id="crPill">♣ <span id="crBal">0</span></div><span id="crTools"></span><button class="cx" id="crX" aria-label="Stand up from the screen">✕</button></div><div class="cstage" id="crStage"></div>';
  document.body.appendChild(root);
  var $ = function (id) { return document.getElementById(id); };
  $('crX').onclick = close;
  window.addEventListener('keydown', function (e) { if (!cur.open) return; if (e.key === 'Escape') { var m = root.querySelector('.cm'); if (m) m.remove(); else close(); } e.stopPropagation(); }, true);
  var chipsNow = function () { return (SC.state.profile || {}).chips || 0; };
  SC.profileListeners.push(function (p) { var b = $('crBal'); if (b) b.textContent = fmt(p.chips || 0); });

  SC.openCards = function (id) {
    if (SC.vipOk && !SC.vipOk()) { SC.vipDoor && SC.vipDoor(); return; }
    if (SC.inVipRoom && !SC.inVipRoom()) { toast('🎩 Walk into the VIP Lounge to sit down.'); return; }
    if (SC.closePanel) try { SC.closePanel(); } catch (e) {}
    var oldM = root.querySelector('.cm'); if (oldM) oldM.remove();
    cur.open = true; cur.id = id; root.classList.add('open'); sfx('open'); $('crBal').textContent = fmt(chipsNow());
    render(); tickLoop();
  };
  function close() { cur.open = false; root.classList.remove('open'); var m = root.querySelector('.cm'); if (m) m.remove(); sfx('close'); }

  var raf = 0;
  function tickLoop() { cancelAnimationFrame(raf); (function f() { if (!cur.open) return; paintTimers(); raf = requestAnimationFrame(f); })(); }
  function paintTimers() {
    root.querySelectorAll('[data-until]').forEach(function (el) {
      var u = +el.dataset.until, tot = +el.dataset.tot || 20000, left = Math.max(0, u - now()), k = left / tot;
      el.style.background = 'conic-gradient(rgba(251,227,161,.9) ' + (k * 360) + 'deg, transparent 0)';
      el.style.webkitMask = el.style.mask = 'radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px))';
    });
  }

  function render() { if (!cur.open) return; if (cur.id.charAt(0) === 'p') renderPoker(); else renderDealer(); }

  // ---------------------------------------------------------------- cards
  var RN = { 14: 'A', 13: 'K', 12: 'Q', 11: 'J', 10: '10' };
  function cardH(c, opts) {
    opts = opts || {};
    var cls = 'pc' + (opts.sm ? ' sm' : '') + (opts.anim ? ' in' : '') + (opts.best ? ' best' : '');
    if (opts.back || (c && c.hidden)) return '<div class="' + cls + ' down" style="animation-delay:' + (opts.delay || 0) + 's"><div class="f"></div><div class="b"></div></div>';
    if (!c) return '<div class="' + cls + ' slot"></div>';
    var r = RN[c.r] || c.r, red = c.s === '♥' || c.s === '♦';
    return '<div class="' + cls + '" style="animation-delay:' + (opts.delay || 0) + 's"><div class="f' + (red ? ' red' : '') + '"><div class="a">' + r + '<br>' + c.s + '</div><div class="m">' + c.s + '</div></div><div class="b"></div></div>';
  }
  var same = function (a, b) { return a && b && a.r === b.r && a.s === b.s; };

  // ---------------------------------------------------------------- POKER
  var SPOT = [[50, 100], [4, 74], [10, 10], [50, -6], [90, 10], [96, 74]];       // around the felt, you at the bottom
  var SPOT_M = [[50, 100], [17, 78], [17, 22], [50, -3], [83, 22], [83, 78]], BETP_M = [[50, 74], [32, 64], [32, 36], [50, 20], [68, 36], [68, 64]];
  var BETP = [[50, 70], [24, 64], [26, 30], [50, 22], [74, 30], [76, 64]];
  function pokerSounds(s, prev) {
    var mi = mySeat(s);
    if (prev && s.board.length > prev.board.length) sfx('card');
    if (prev && s.hand !== prev.hand) sfx('card');
    if (mi >= 0 && s.turn === mi && (!prev || prev.turn !== mi)) { sfx('turn'); if (!cur.open || cur.id !== s.id) toast('♠ Your turn at ' + s.name); }
    if (s.phase === 'show' && prev && prev.phase !== 'show' && s.result) { var w = s.result.winners.some(function (x) { return x.seat === mi; }); if (w) sfx('bigwin'); }
  }
  function mySeat(s) { if (!s || !s.seats) return -1; for (var i = 0; i < s.seats.length; i++) if (s.seats[i] && s.seats[i].pid === meId() && !s.seats[i].gone) return i; return -1; }
  function renderPoker() {
    var s = CR.poker[cur.id]; if (!s) { $('crStage').innerHTML = '<div class="note">Connecting to the table…</div>'; return; }
    var mi = mySeat(s), me = mi >= 0 ? s.seats[mi] : null, hole = CR.hole[s.id] || [];
    $('crT').innerHTML = '♠ ' + esc(s.name) + '<small>No Limit Hold’em · blinds ' + fmt(s.sb) + '/' + fmt(s.bb) + ' · buy in ' + fmt(s.min) + '–' + fmt(s.max) + '</small>';
    var tools = $('crTools'); tools.innerHTML = '';
    if (me) {
      var tb = document.createElement('button'); tb.className = 'cbt'; tb.textContent = me.sitOut ? 'I’m back' : 'Sit out'; tb.onclick = function () { send({ g: 'poker', a: 'sitout' }); }; tools.appendChild(tb);
      var up = document.createElement('button'); up.className = 'cbt'; up.textContent = 'Top up'; up.style.marginLeft = '6px'; up.onclick = function () { topUp(s, me); }; tools.appendChild(up);
      var lv = document.createElement('button'); lv.className = 'cbt'; lv.textContent = 'Leave table'; lv.style.marginLeft = '6px'; lv.onclick = function () { send({ g: 'poker', a: 'leave' }); sfx('click'); }; tools.appendChild(lv);
    }
    var res = s.phase === 'show' && s.result ? s.result : null, winSeats = {}, bestCards = [];
    if (res) res.winners.forEach(function (w) { winSeats[w.seat] = w; if (w.best) bestCards = bestCards.concat(w.best); });
    var isBest = function (c) { return bestCards.some(function (b) { return same(b, c); }); };
    // board (animate only the new cards)
    var lastB = cur.lastBoard[s.id] || 0, html = '';
    for (var b = 0; b < 5; b++) html += s.board[b] ? cardH(s.board[b], { anim: b >= lastB, delay: (b - lastB) * 0.15, best: res && isBest(s.board[b]) }) : cardH(null);
    cur.lastBoard[s.id] = s.board.length;
    var lastLog = s.log && s.log[0] ? s.log[0].text : '';
    var felt = '<div class="kfelt"><div class="mid"><div class="mark">SCROLLS CASINO · VIP</div><div class="board">' + html + '</div>' +
      '<div class="pot">Pot ♣ ' + fmt(s.pot) + '</div><div class="logl">' + esc(s.phase === 'wait' ? (s.seats.filter(Boolean).length < 2 ? 'Waiting for one more player…' : 'Next hand is about to start') : lastLog) + '</div></div>';
    var rot = mi >= 0 ? mi : 0, newHand = cur.lastHand[s.id] !== s.hand; cur.lastHand[s.id] = s.hand;
    for (var i = 0; i < 6; i++) {
      var q = s.seats[i], k = (i - rot + 6) % 6, pos = (innerWidth < 760 ? SPOT_M : SPOT)[k];
      if (!q) { if (mi < 0) felt += '<button class="kempty" data-sit="' + i + '" style="left:' + pos[0] + '%;top:' + pos[1] + '%">Sit here</button>'; else felt += '<div class="kempty" style="left:' + pos[0] + '%;top:' + pos[1] + '%;cursor:default;opacity:.35">Empty</div>'; continue; }
      var mine = i === mi, turn = s.turn === i, w = winSeats[i];
      var cards = '';
      if (q.inHand && !q.folded) {
        var show = mine ? hole : q.cards;
        if (show && show.length) cards = show.map(function (c, n) { return cardH(c, { sm: !mine, anim: newHand, delay: n * 0.12, best: res && isBest(c) }); }).join('');
        else cards = cardH(null, { back: true, sm: true, anim: newHand }) + cardH(null, { back: true, sm: true, anim: newHand, delay: 0.12 });
      }
      felt += '<div class="kseat' + (mine ? ' me' : '') + (turn ? ' turn' : '') + (q.folded || q.sitOut ? ' fold' : '') + (w ? ' win' : '') + '" style="left:' + pos[0] + '%;top:' + pos[1] + '%">' +
        '<div class="hole">' + cards + '</div><div class="plate">' + (turn ? '<div class="ring" data-until="' + s.until + '" data-tot="20000"></div>' : '') +
        '<div class="av">' + esc((q.nick || '?').charAt(0).toUpperCase()) + '</div><div class="knm">' + esc(q.nick) + (mine ? ' (you)' : '') + '</div><div class="sk">♣ ' + fmt(q.stack) + '</div>' +
        (q.last ? '<div class="act">' + esc(q.last) + '</div>' : q.sitOut ? '<div class="act">Sitting out</div>' : '') + '</div>' +
        (w ? '<div class="won">+' + fmt(w.amount) + (w.hand ? ' · ' + esc(w.hand) : '') + '</div>' : res && res.hands && res.hands[i] ? '<div class="won" style="color:#b8a98a">' + esc(res.hands[i]) + '</div>' : '') + '</div>';
      if (q.bet > 0) { var bp = (innerWidth < 760 ? BETP_M : BETP)[k]; felt += '<div class="kseat" style="left:' + bp[0] + '%;top:' + bp[1] + '%;width:auto"><div class="bet" style="position:static"><span class="chipi"></span>' + fmt(q.bet) + '</div></div>'; }
      if (s.button === i) { var dp = (innerWidth < 760 ? BETP_M : BETP)[k]; felt += '<div class="btnD" style="left:calc(' + (dp[0] + (dp[0] < 50 ? -8 : 8)) + '% - 12px);top:calc(' + dp[1] + '% - 12px)">D</div>'; }
    }
    felt += '</div>';
    var bar = '';
    if (mi < 0) bar = '<div class="bar"><div class="info">Pick an empty seat to sit down. You buy in with Poker Chips (from the Chip Cashier by the door) and cash out what’s left when you leave. The house keeps a 5% rake (up to 3 big blinds) from pots that see a flop, and that rake is deleted.</div></div>';
    else if (s.turn === mi && ['pre', 'flop', 'turn', 'river'].indexOf(s.phase) >= 0) {
      var toCall = Math.max(0, s.curBet - me.bet), maxTo = me.bet + me.stack, minTo = Math.min(maxTo, Math.max(s.curBet + s.minRaise, s.bb));
      bar = '<div class="bar"><div class="info">Your turn · <b>' + (toCall ? fmt(toCall) + ' to call' : 'you can check') + '</b></div>' +
        '<button class="bb red" data-a="fold">Fold</button>' + (toCall ? '<button class="bb green" data-a="call">Call ' + fmt(Math.min(toCall, me.stack)) + '</button>' : '<button class="bb green" data-a="check">Check</button>') +
        (maxTo > s.curBet ? '<div class="rz"><input type="range" id="rzR" min="' + minTo + '" max="' + maxTo + '" step="' + Math.max(1, Math.floor(s.bb / 2)) + '" value="' + minTo + '"><input class="cin" id="rzN" type="number" value="' + minTo + '" min="' + minTo + '" max="' + maxTo + '"><button class="mini" data-p="half">½ pot</button><button class="mini" data-p="pot">Pot</button><button class="bb" data-a="raise" id="rzGo">' + (s.curBet ? 'Raise' : 'Bet') + '</button><button class="bb dark" data-a="allin">All in</button></div>' : '') + '</div>';
    } else if (me) bar = '<div class="bar"><div class="info">' + (me.sitOut ? 'You are sitting out. Press “I’m back” to play the next hand.' : s.phase === 'wait' ? 'Waiting for the next hand' : me.folded ? 'You folded this hand' : 'Waiting for ' + esc((s.seats[s.turn] || {}).nick || 'the next card') + '…') + ' · your stack <b>♣ ' + fmt(me.stack) + '</b></div></div>';
    $('crStage').innerHTML = felt + bar;
    $('crStage').querySelectorAll('[data-sit]').forEach(function (bt) { bt.onclick = function () { buyIn(s, +bt.dataset.sit); }; });
    $('crStage').querySelectorAll('[data-a]').forEach(function (bt) { bt.onclick = function () { var a = bt.dataset.a, amt = $('rzN') ? Math.floor(+$('rzN').value) : 0; send({ g: 'poker', a: a, amt: amt }); sfx(a === 'fold' ? 'click' : 'chip'); bt.disabled = true; }; });
    var R = $('rzR'), N = $('rzN');
    if (R && N) {
      R.oninput = function () { N.value = R.value; }; N.oninput = function () { R.value = N.value; };
      $('crStage').querySelectorAll('[data-p]').forEach(function (bt) { bt.onclick = function () { var pot = s.pot, v = Math.round(s.curBet + (bt.dataset.p === 'pot' ? pot + (s.curBet - me.bet) : (pot + (s.curBet - me.bet)) / 2)); v = Math.max(+R.min, Math.min(+R.max, v)); R.value = N.value = v; sfx('chip'); }; });
    }
    paintTimers();
  }
  function modal(html, wire) {
    var old = root.querySelector('.cm'); if (old) old.remove();
    var m = document.createElement('div'); m.className = 'cm'; m.innerHTML = '<div class="cmb">' + html + '</div>'; root.appendChild(m);
    m.addEventListener('mousedown', function (e) { if (e.target === m) m.remove(); });
    wire(m, function () { m.remove(); }); return m;
  }
  // Build-a-stack modal shared by the buy-in and top-up. Shows real chip stacks that grow as you slide,
  // and lets you buy missing Poker Chips with Scrolls without leaving the table.
  function stackModal(o) {
    var price = (SC.state.profile || {}).chipPrice || 500, shown = 0;
    modal('<h4>' + o.title + '</h4><p>' + o.text + '</p><div class="ctray" id="skT"></div><div class="kbig" id="skV"></div>' +
      '<input type="range" id="skR" style="width:100%"><div id="skNeed"></div><div class="rz" style="margin-top:14px"><button class="bb" id="skGo">' + o.go + '</button><button class="mini" id="skNo">Cancel</button></div>', function (m, done) {
      var R = m.querySelector('#skR'), T = m.querySelector('#skT');
      function paint(anim) {
        var have = chipsNow(), hi = Math.min(o.max, Math.max(have, o.min)), v = Math.max(o.min, Math.min(hi, +R.value || o.start));
        R.min = o.min; R.max = Math.max(o.min, Math.min(o.max, have)); R.step = o.step || 1; R.value = v; R.disabled = have < o.min;
        T.innerHTML = SC.chipStacksHtml ? SC.chipStacksHtml(v, anim ? shown : v) : ''; shown = v;
        m.querySelector('#skV').textContent = '♣ ' + fmt(v);
        var short = o.min - have, need = m.querySelector('#skNeed');
        if (short > 0) {
          var coins = (SC.state.profile || {}).coins || 0, buy = Math.max(short, Math.min(o.start, Math.floor(coins / price))) ;
          need.innerHTML = '<div class="need">You have ♣ ' + fmt(have) + '. You need at least ♣ ' + fmt(o.min) + '.<div style="margin-top:10px"><button class="bb green" id="skBuy"' + (coins < short * price ? ' disabled' : '') + '>Buy ♣ ' + fmt(buy) + ' for 📜 ' + fmt(buy * price) + '</button></div></div>';
          m.querySelector('#skGo').disabled = true;
          m.querySelector('#skBuy').onclick = function () {
            var b = this; b.disabled = true;
            SC.api('vip/chips/buy', { count: buy }).then(function (d) {
              if (!d || d.error) { toast((d && d.message) || 'That didn’t work'); b.disabled = false; return; }
              if (d.profile) SC.setProfile(d.profile); else { var p = SC.state.profile; if (p) { p.chips = d.chips; SC.setProfile(p); } }
              sfx('coins'); var fly = SC.chipFly || function (a, b2, n, f) { f(); };
              fly(b, $('crPill'), 10, function () { R.value = Math.min(o.max, Math.max(o.start, o.min)); paint(true); sfx('win'); });
            });
          };
        } else { need.innerHTML = ''; m.querySelector('#skGo').disabled = false; }
      }
      R.oninput = function () { sfx('chip'); paint(true); };
      R.value = o.start; paint(true);
      m.querySelector('#skNo').onclick = done;
      m.querySelector('#skGo').onclick = function () {
        var v = +R.value, b = this; b.disabled = true; sfx('coins');
        T.querySelectorAll('.pchip').forEach(function (c, i) { c.style.transition = 'transform .45s ease ' + (i * 0.012) + 's,opacity .45s'; c.style.transform = 'translateY(-50px) scale(.7)'; c.style.opacity = '0'; });
        var fly = SC.chipFly || function (a, b2, n, f) { f(); };
        fly(T, $('crPill'), 8, function () {}); setTimeout(function () { o.done(v); done(); }, 380);
      };
    });
  }
  function buyIn(s, seat) {
    stackModal({ title: 'Buy in', text: 'Stakes ♣ ' + fmt(s.sb) + ' / ♣ ' + fmt(s.bb) + '. Bring Poker Chips to the table. Whatever is left goes back to you when you leave.', go: 'Sit down',
      min: s.min, max: s.max, step: s.bb, start: Math.min(s.max, Math.max(s.min, s.bb * 100)),
      done: function (v) { send({ g: 'poker', a: 'sit', table: s.id, seat: seat, amt: v }); sfx('chip'); } });
  }
  function topUp(s, me) {
    var room = s.max - me.stack;
    if (room < 1) { toast('Your stack is already at the table maximum'); return; }
    stackModal({ title: 'Top up', text: 'Add Poker Chips to your stack between hands.', go: 'Add to my stack', min: 1, max: room, step: 1, start: room,
      done: function (v) { send({ g: 'poker', a: 'topup', amt: v }); } });
  }

  // ---------------------------------------------------------------- BE THE DEALER
  var RES = { win: ['WIN', 'w'], bj: ['BLACKJACK', 'w'], push: ['PUSH', 'p'], lose: ['LOSE', 'l'], bust: ['BUST', 'l'] };
  function renderDealer() {
    var s = CR.pdeal[cur.id]; if (!s) { $('crStage').innerHTML = '<div class="note">Connecting to the table…</div>'; return; }
    var B = s.banker, amBank = B && B.pid === meId(), mi = -1;
    s.seats.forEach(function (q, i) { if (q && q.pid === meId()) mi = i; });
    $('crT').innerHTML = '🃏 ' + esc(s.name) + '<small>' + (B ? esc(B.nick) + ' is the dealer · bank ♣ ' + fmt(B.bank) : 'No dealer yet. Put up a bank and be the house.') + '</small>';
    var tools = $('crTools'); tools.innerHTML = '';
    if (mi >= 0) { var lv = document.createElement('button'); lv.className = 'cbt'; lv.textContent = 'Leave seat'; lv.onclick = function () { send({ g: 'pdeal', a: 'leave' }); }; tools.appendChild(lv); }
    var dealerCards = (s.dealer || []).map(function (c, i) { return cardH(c.hidden ? c : { r: c.r, s: c.s }, { anim: true, delay: i * 0.12 }); }).join('');
    var html = '<div class="dfelt"><div class="dtop">' +
      (B ? '<div class="bank">🎩 <span>' + esc(B.nick) + (amBank ? ' (you)' : '') + '</span> · bank <b>♣ ' + fmt(B.bank) + '</b> · ' + ((B.net || 0) >= 0 ? '+' : '') + fmt(B.net || 0) + ' so far</div>' : '<div class="bank">No dealer</div>') +
      '<div class="dhand">' + (dealerCards || '<div class="mark">DEALER STANDS ON 17 · BLACKJACK PAYS 3 TO 2</div>') + '</div>' + (s.dealer && s.dealer.length ? '<div class="pot">Dealer ' + s.dealerValue + '</div>' : '') +
      '<div class="logl">' + esc(s.log && s.log[0] ? s.log[0].text : '') + '</div></div><div class="dseats">';
    for (var i = 0; i < 4; i++) {
      var q = s.seats[i];
      if (!q) { html += '<div class="dseat">' + (mi < 0 && !amBank && B ? '<button class="kempty" style="position:static;transform:none" data-dsit="' + i + '">Sit here</button>' : '<div class="note">Empty seat</div>') + '</div>'; continue; }
      var r = RES[q.result], turn = s.turn === i && s.phase === 'play';
      html += '<div class="dseat' + (turn ? ' turn' : '') + '"><div class="dhand">' + (q.hand || []).map(function (c, n) { return cardH(c, { sm: true, anim: true, delay: n * 0.1 }); }).join('') + '</div>' +
        '<div style="font-weight:600">' + esc(q.nick) + (q.pid === meId() ? ' (you)' : '') + '</div>' + (q.value ? '<div class="pot" style="padding:2px 10px">' + q.value + '</div>' : '') +
        (q.bet ? '<div class="bet" style="position:static;display:flex;align-items:center;gap:5px;font-weight:700"><span class="chipi"></span>' + fmt(q.bet) + (q.dbl ? ' ×2' : '') + '</div>' : '') +
        '<div class="dres ' + (r ? r[1] : '') + '">' + (r && s.phase === 'done' ? r[0] + (q.net ? ' ' + (q.net > 0 ? '+' : '') + fmt(q.net) : '') : '') + '</div></div>';
    }
    html += '</div></div>';
    // controls
    var bar = '';
    if (!B) bar = '<div class="bar"><div class="info"><b>Be the house.</b> Put up a bank of at least ♣ ' + fmt(s.minBank) + ' Poker Chips. Players bet against your bank: you keep what they lose and pay what they win. The dealer hand plays itself (stands on 17). 5% of every win, yours or theirs, goes to the casino and is deleted.</div><input class="cin" id="bkN" type="number" min="' + s.minBank + '" value="' + Math.max(s.minBank, 200) + '"><button class="bb" id="bkGo">Open my bank</button></div>';
    else if (amBank) bar = '<div class="bar"><div class="info">You are the dealer. ' + (s.phase === 'bet' ? 'Bets are in. The cards go out on their own soon, or deal now.' : s.phase === 'play' ? 'Players are playing their hands.' : s.phase === 'open' ? 'Waiting for players to bet.' : '') + (B.closing ? ' Your bank closes after this hand.' : '') + '</div>' +
      (s.phase === 'bet' ? '<button class="bb green" id="dkDeal">Deal now</button>' : '') + '<input class="cin" id="dkAdd" type="number" min="1" placeholder="Add"><button class="mini" id="dkAddGo">Add to bank</button><button class="bb dark" id="dkClose">Close bank</button></div>';
    else if (mi >= 0) {
      var q2 = s.seats[mi];
      if ((s.phase === 'open' || s.phase === 'bet') && !q2.bet) bar = '<div class="bar"><div class="info">Place your bet. The dealer’s bank can cover up to <b>♣ ' + fmt(s.room) + '</b> more this hand.</div><input class="cin" id="dbN" type="number" min="1" value="' + Math.min(20, s.room || 1) + '"><button class="bb" id="dbGo">Bet</button></div>';
      else if (s.phase === 'play' && s.turn === mi) bar = '<div class="bar"><div class="info">Your turn · you have <b>' + q2.value + '</b></div><button class="bb green" data-da="hit">Hit</button><button class="bb" data-da="stand">Stand</button>' + (q2.hand.length === 2 ? '<button class="bb dark" data-da="double">Double</button>' : '') + '</div>';
      else bar = '<div class="bar"><div class="info">' + (q2.bet ? 'Your bet: <b>♣ ' + fmt(q2.bet) + '</b>' : 'Waiting for the next hand') + '</div></div>';
    } else bar = '<div class="bar"><div class="info">Sit in an empty seat to bet against ' + esc(B.nick) + '’s bank.</div></div>';
    $('crStage').innerHTML = html + bar;
    var on = function (id, f) { var el = $(id); if (el) el.onclick = f; };
    $('crStage').querySelectorAll('[data-dsit]').forEach(function (bt) { bt.onclick = function () { send({ g: 'pdeal', a: 'sit', table: s.id, seat: +bt.dataset.dsit }); sfx('click'); }; });
    $('crStage').querySelectorAll('[data-da]').forEach(function (bt) { bt.onclick = function () { send({ g: 'pdeal', a: bt.dataset.da }); sfx('card'); }; });
    on('bkGo', function () { send({ g: 'pdeal', a: 'bank', table: s.id, amt: Math.floor(+$('bkN').value) }); sfx('coins'); });
    on('dkDeal', function () { send({ g: 'pdeal', a: 'deal' }); sfx('card'); });
    on('dkClose', function () { send({ g: 'pdeal', a: 'close' }); });
    on('dkAddGo', function () { var a = Math.floor(+$('dkAdd').value); if (a > 0) send({ g: 'pdeal', a: 'addbank', amt: a }); });
    on('dbGo', function () { send({ g: 'pdeal', a: 'bet', amt: Math.floor(+$('dbN').value) }); sfx('chip'); });
  }
})();
