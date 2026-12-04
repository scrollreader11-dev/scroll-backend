/* ============================================================
   Scrolls Casino — The VIP Lounge (Gold Chips).
   A full-screen black-and-gold room with its own games:
   Gold Slots (progressive jackpot), Blackjack, Crash, Roulette,
   plus the Gold exchange, the Gold rich list and Gold-only tags.
   Server: /api/casino/vip/* (casinovip.js).
   ============================================================ */
(function () {
  var SC = window.SC; if (!SC) return;
  var fmt = SC.fmt, api = SC.api, sfx = function (n) { try { SC.sfx && SC.sfx(n); } catch (e) {} };
  var toast = function (m) { SC.toast(m); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var V = { open: false, tab: 'slots', gold: 0, jackpot: 0, price: 10000, bet: 10, state: null, busy: false };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- styles
  var font = document.createElement('link'); font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&display=swap'; document.head.appendChild(font);
  var css = document.createElement('style');
  css.textContent = [
    '#vip{--ink:#0b0907;--ink2:#15110b;--ink3:#211a10;--gold:#e9c46a;--gold2:#fbe3a1;--gold3:#a8822d;--txt:#f6eedb;--mut:#b8a98a;--felt:#0f3d2f;--felt2:#0a2b21;--wine:#6b1426;--win:#5fe39a;--lose:#ff6b6b;',
    'position:fixed;inset:0;z-index:2147483600;display:none;flex-direction:column;background:radial-gradient(1200px 700px at 50% -10%,#2a2010 0%,var(--ink) 60%);color:var(--txt);font-family:Fredoka,system-ui,sans-serif;user-select:none}',
    '#vip.open{display:flex;animation:vipIn .35s cubic-bezier(.2,.9,.3,1)}',
    '@keyframes vipIn{from{opacity:0;transform:scale(1.03)}to{opacity:1;transform:none}}',
    '#vip .vh{display:flex;align-items:center;gap:12px;padding:12px max(16px,env(safe-area-inset-right)) 12px max(16px,env(safe-area-inset-left));border-bottom:1px solid rgba(233,196,106,.25);background:linear-gradient(180deg,rgba(233,196,106,.08),transparent)}',
    '#vip .vlogo{font-family:Cinzel,serif;font-weight:800;letter-spacing:.18em;font-size:20px;background:linear-gradient(180deg,var(--gold2),var(--gold) 55%,var(--gold3));-webkit-background-clip:text;background-clip:text;color:transparent;white-space:nowrap}',
    '#vip .vlogo small{display:block;font-family:Fredoka,sans-serif;letter-spacing:.02em;font-size:11px;font-weight:500;color:var(--mut);-webkit-text-fill-color:var(--mut)}',
    '#vip .vgrow{flex:1}',
    '#vip .vbal{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}',
    '#vip .vpill{border:1px solid rgba(233,196,106,.35);background:rgba(0,0,0,.35);border-radius:999px;padding:6px 12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '#vip .vpill b{color:var(--gold2)}',
    '#vip .vx{width:40px;height:40px;border-radius:50%;border:1px solid rgba(233,196,106,.45);background:transparent;color:var(--gold2);font-size:18px;cursor:pointer;flex:none}',
    '#vip .vx:hover{background:rgba(233,196,106,.12)}',
    '#vip .vmain{flex:1;display:flex;min-height:0}',
    '#vip .vnav{width:190px;padding:14px 10px;display:flex;flex-direction:column;gap:4px;border-right:1px solid rgba(233,196,106,.15);overflow:auto;flex:none}',
    '#vip .vnav button{display:flex;align-items:center;gap:10px;text-align:left;padding:11px 12px;border-radius:12px;border:1px solid transparent;background:transparent;color:var(--mut);font:600 15px Fredoka,sans-serif;cursor:pointer}',
    '#vip .vnav button span{font-size:18px;width:22px;text-align:center}',
    '#vip .vnav button:hover{color:var(--txt);background:rgba(255,255,255,.04)}',
    '#vip .vnav button.on{color:var(--ink);background:linear-gradient(180deg,var(--gold2),var(--gold));border-color:var(--gold3)}',
    '#vip .vnav hr{border:0;border-top:1px solid rgba(233,196,106,.15);margin:8px 4px;width:auto}',
    '#vip .vstage{flex:1;min-width:0;overflow:auto;padding:20px max(16px,env(safe-area-inset-right)) 24px 20px;display:flex;flex-direction:column;align-items:center}',
    '#vip .vcol{width:min(860px,100%)}',
    '#vip h3.vt{font-family:Cinzel,serif;font-weight:800;letter-spacing:.12em;color:var(--gold2);margin:0 0 4px;font-size:22px;text-align:center}',
    '#vip p.vs{color:var(--mut);text-align:center;margin:0 0 16px;font-size:14px}',
    // bet bar
    '#vip .vbet{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;margin:14px 0 4px}',
    '#vip .vbet label{color:var(--mut);font-size:13px}',
    '#vip input.vin{height:44px;width:120px;border-radius:12px;border:1px solid rgba(233,196,106,.4);background:var(--ink2);color:var(--gold2);font:700 18px Fredoka,sans-serif;text-align:center;font-variant-numeric:tabular-nums}',
    '#vip input.vin:focus{outline:2px solid var(--gold);outline-offset:1px}',
    '#vip .vchip{width:44px;height:44px;border-radius:50%;border:3px dashed rgba(255,255,255,.55);color:#fff;font:700 12px Fredoka,sans-serif;cursor:pointer;box-shadow:0 3px 0 rgba(0,0,0,.5),inset 0 0 0 4px rgba(0,0,0,.18);transition:transform .12s}',
    '#vip .vchip:hover{transform:translateY(-3px)}',
    '#vip .vmini{height:36px;padding:0 12px;border-radius:10px;border:1px solid rgba(233,196,106,.35);background:transparent;color:var(--gold2);font:600 13px Fredoka,sans-serif;cursor:pointer}',
    '#vip .vbtn{height:52px;min-width:160px;padding:0 26px;border-radius:14px;border:1px solid var(--gold3);background:linear-gradient(180deg,var(--gold2),var(--gold) 60%,#c99a3a);color:#2a1a02;font:700 18px Fredoka,sans-serif;cursor:pointer;box-shadow:0 5px 0 #6e5216,0 10px 30px rgba(233,196,106,.25);letter-spacing:.02em}',
    '#vip .vbtn:active{transform:translateY(4px);box-shadow:0 1px 0 #6e5216}',
    '#vip .vbtn:disabled{filter:grayscale(.6) brightness(.7);cursor:default;transform:none}',
    '#vip .vbtn.dark{background:var(--ink3);color:var(--gold2);box-shadow:0 5px 0 #000}',
    '#vip .vbtn.green{background:linear-gradient(180deg,#8ff0b9,#3fcf83);color:#03230f;border-color:#2a8a57;box-shadow:0 5px 0 #1b5c3a}',
    '#vip .vrow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px}',
    '#vip .vmsg{min-height:30px;text-align:center;font-weight:700;font-size:18px;margin-top:12px}',
    '#vip .vmsg.win{color:var(--win)} #vip .vmsg.lose{color:var(--lose)} #vip .vmsg.push{color:var(--gold2)}',
    // jackpot
    '#vip .vjp{margin:0 auto 18px;width:min(520px,100%);text-align:center;padding:12px;border-radius:16px;border:1px solid rgba(233,196,106,.5);background:linear-gradient(180deg,#2b2010,#120d06);box-shadow:inset 0 0 30px rgba(233,196,106,.12)}',
    '#vip .vjp .l{font-family:Cinzel,serif;letter-spacing:.3em;font-size:12px;color:var(--mut)}',
    '#vip .vjp .n{font:700 38px Fredoka,sans-serif;font-variant-numeric:tabular-nums;color:var(--gold2);text-shadow:0 0 18px rgba(233,196,106,.55)}',
    '#vip .vjp .w{font-size:12px;color:var(--mut)}',
    // slots
    '#vip .vmachine{margin:0 auto;width:min(520px,100%);padding:18px;border-radius:26px;background:linear-gradient(180deg,#3a2c12,#1a1308);border:2px solid var(--gold3);box-shadow:0 0 0 6px #0b0907,0 0 0 7px rgba(233,196,106,.35),0 30px 60px rgba(0,0,0,.6)}',
    '#vip .vreels{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding:10px;border-radius:16px;background:#050403}',
    '#vip .vreel{position:relative;height:270px;overflow:hidden;border-radius:12px;background:linear-gradient(180deg,#cfc6b0,#fffaf0 30%,#fffaf0 70%,#cfc6b0)}',
    '#vip .vstrip{position:absolute;left:0;right:0;top:0;will-change:transform}',
    '#vip .vsym{height:90px;display:grid;place-items:center;font-size:54px;line-height:1}',
    '#vip .vreel::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(0,0,0,.55),transparent 28%,transparent 72%,rgba(0,0,0,.55))}',
    '#vip .vpay{position:absolute;left:4px;right:4px;top:50%;height:94px;transform:translateY(-50%);border:2px solid rgba(233,196,106,.85);border-radius:14px;pointer-events:none}',
    '#vip .vpay.hit{animation:payHit .9s ease-in-out 3;border-color:var(--gold2)}',
    '@keyframes payHit{50%{box-shadow:0 0 22px 2px rgba(251,227,161,.75),inset 0 0 18px rgba(251,227,161,.35)}}',
    '#vip .vptable{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:6px;margin:18px auto 0;width:min(560px,100%)}',
    '#vip .vptable div{display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(233,196,106,.15);font-size:14px}',
    '#vip .vptable b{color:var(--gold2);font-variant-numeric:tabular-nums}',
    // cards + table
    '#vip .vtable{position:relative;width:100%;min-height:380px;border-radius:200px/120px;padding:28px 20px;background:radial-gradient(ellipse at 50% 40%,#16523f,var(--felt) 55%,var(--felt2));border:10px solid #3b2a12;box-shadow:inset 0 0 0 2px rgba(233,196,106,.5),inset 0 0 60px rgba(0,0,0,.6),0 20px 50px rgba(0,0,0,.6)}',
    '#vip .vtable .arc{text-align:center;font-family:Cinzel,serif;letter-spacing:.25em;font-size:12px;color:rgba(251,227,161,.55);margin:8px 0}',
    '#vip .vhand{display:flex;justify-content:center;gap:0;min-height:128px;perspective:900px}',
    '#vip .vhlab{text-align:center;font-weight:600;color:#d7efe4;margin:6px 0;font-size:15px}',
    '#vip .vhlab b{display:inline-block;min-width:34px;padding:1px 8px;border-radius:999px;background:rgba(0,0,0,.45);color:var(--gold2)}',
    '#vip .vcard{position:relative;width:84px;height:120px;margin:0 -14px;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,1.3,.5,1)}',
    '#vip .vcard.in{animation:dealIn .45s cubic-bezier(.2,.9,.3,1.1) both}',
    '@keyframes dealIn{from{transform:translate(260px,-160px) rotate(25deg);opacity:0}to{transform:none;opacity:1}}',
    '#vip .vcard .f,#vip .vcard .b{position:absolute;inset:0;border-radius:10px;backface-visibility:hidden;box-shadow:0 6px 14px rgba(0,0,0,.45)}',
    '#vip .vcard .f{background:#fffdf7;border:1px solid #d9d2bf;color:#1a1a1a;font:700 20px Fredoka,sans-serif}',
    '#vip .vcard .f.red{color:#c81e3a}',
    '#vip .vcard .f .c1{position:absolute;left:7px;top:5px;line-height:1;text-align:center}',
    '#vip .vcard .f .c2{position:absolute;right:7px;bottom:5px;line-height:1;text-align:center;transform:rotate(180deg)}',
    '#vip .vcard .f .pip{position:absolute;inset:0;display:grid;place-items:center;font-size:40px}',
    '#vip .vcard .b{transform:rotateY(180deg);background:repeating-linear-gradient(45deg,#6b1426 0 6px,#561020 6px 12px);border:4px solid #fffdf7;outline:1px solid #c9a24c;outline-offset:-8px}',
    '#vip .vcard.down{transform:rotateY(180deg)}',
    '#vip .vbanner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.6);opacity:0;pointer-events:none;font-family:Cinzel,serif;font-weight:800;letter-spacing:.12em;font-size:34px;padding:10px 26px;border-radius:14px;background:rgba(0,0,0,.75);border:1px solid var(--gold);color:var(--gold2);white-space:nowrap;transition:all .35s cubic-bezier(.2,1.4,.4,1)}',
    '#vip .vbanner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '#vip .vbanner.lose{color:#ffb3b3;border-color:#a33}',
    // crash
    '#vip .vcrash{position:relative;border-radius:18px;overflow:hidden;border:1px solid rgba(233,196,106,.35);background:radial-gradient(800px 380px at 30% 110%,#2b1f0b,#090705 70%)}',
    '#vip .vcrash canvas{display:block;width:100%;height:320px}',
    '#vip .vcm{position:absolute;left:0;right:0;top:34%;text-align:center;font:700 64px Fredoka,sans-serif;font-variant-numeric:tabular-nums;color:var(--gold2);text-shadow:0 0 30px rgba(233,196,106,.5);pointer-events:none}',
    '#vip .vcm.bust{color:#ff6b6b;text-shadow:0 0 30px rgba(255,80,80,.6)}',
    '#vip .vcm small{display:block;font-size:15px;color:var(--mut);text-shadow:none;font-weight:500}',
    '#vip .vhist{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:10px;min-height:28px}',
    '#vip .vhist span{padding:3px 9px;border-radius:999px;font-size:13px;font-weight:700;background:#3a1418;color:#ffb3b3}',
    '#vip .vhist span.g{background:#123a26;color:#9ff0c2}',
    // roulette
    '#vip .vroul{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:20px;align-items:center}',
    '#vip .vwheel{position:relative;width:100%;aspect-ratio:1;max-width:320px;margin:0 auto}',
    '#vip .vwheel canvas{width:100%;height:100%;display:block}',
    '#vip .vboard{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px}',
    '#vip .vboard button{height:38px;border:1px solid rgba(255,255,255,.15);border-radius:6px;color:#fff;font:700 13px Fredoka,sans-serif;cursor:pointer;padding:0;position:relative}',
    '#vip .vboard button.r{background:#a3182f} #vip .vboard button.k{background:#17130f} #vip .vboard button.z{background:#11663f;grid-column:span 12}',
    '#vip .vboard button.o{background:#2a2215;grid-column:span 4;color:var(--gold2)} #vip .vboard button.o2{background:#2a2215;grid-column:span 2;color:var(--gold2)}',
    '#vip .vboard button.sel{outline:3px solid var(--gold2);outline-offset:-3px;z-index:1;box-shadow:0 0 14px rgba(251,227,161,.7)}',
    '#vip .vboard button.hit{animation:boardHit 1.2s ease 2}',
    '@keyframes boardHit{50%{filter:brightness(2);box-shadow:0 0 18px #fff}}',
    '#vip .vpick{text-align:center;margin-top:10px;color:var(--mut);font-size:14px}',
    '#vip .vpick b{color:var(--gold2)}',
    // exchange / lists
    '#vip .vcard2{border:1px solid rgba(233,196,106,.3);border-radius:18px;background:linear-gradient(180deg,rgba(233,196,106,.07),rgba(0,0,0,.2));padding:20px}',
    '#vip .vx2{display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:center;text-align:center}',
    '#vip .vx2 .big{font:700 30px Fredoka,sans-serif;font-variant-numeric:tabular-nums}',
    '#vip .vx2 .big.g{color:var(--gold2)}',
    '#vip .vx2 .arrow{font-size:28px;color:var(--gold)}',
    '#vip .vnote{color:var(--mut);font-size:13px;line-height:1.5;margin-top:14px;text-align:center}',
    '#vip .vlist{display:flex;flex-direction:column;gap:6px}',
    '#vip .vlr{display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 14px;border-radius:12px;background:rgba(255,255,255,.03);border:1px solid rgba(233,196,106,.12)}',
    '#vip .vlr .rk{font-family:Cinzel,serif;font-weight:800;color:var(--mut);text-align:center}',
    '#vip .vlr.t1{background:linear-gradient(90deg,rgba(233,196,106,.22),rgba(233,196,106,.04));border-color:var(--gold)} #vip .vlr.t1 .rk{color:var(--gold2)}',
    '#vip .vlr .nm{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#vip .vlr .nm small{color:var(--mut);font-weight:400;margin-left:6px}',
    '#vip .vlr .gv{font-weight:700;color:var(--gold2);font-variant-numeric:tabular-nums}',
    '#vip .vshop{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}',
    '#vip .vitem{border:1px solid rgba(233,196,106,.3);border-radius:16px;padding:16px;text-align:center;background:rgba(0,0,0,.25)}',
    '#vip .vitem .tg{display:inline-block;padding:6px 14px;border-radius:999px;background:#120d06;border:1px solid var(--gold);font-weight:700;margin:6px 0 10px}',
    '#vip .vitem .pr{color:var(--gold2);font-weight:700;margin-bottom:10px}',
    '#vip .vitem .vbtn{height:42px;min-width:0;width:100%;font-size:15px}',
    // coin burst
    '#vip canvas.vfx{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}',
    // phones
    '@media (max-width:760px){#vip .vmain{flex-direction:column}#vip .vnav{width:auto;flex-direction:row;border-right:0;border-bottom:1px solid rgba(233,196,106,.15);padding:8px 10px;overflow-x:auto}#vip .vnav button{white-space:nowrap;padding:8px 10px}#vip .vnav hr{display:none}#vip .vroul{grid-template-columns:1fr}#vip .vreel{height:210px}#vip .vsym{height:70px;font-size:42px}#vip .vpay{height:74px}#vip .vcard{width:64px;height:92px;margin:0 -10px}#vip .vcard .f .pip{font-size:30px}#vip .vcard .f{font-size:16px}#vip .vlogo{font-size:15px;letter-spacing:.1em}#vip .vlogo small{display:none}#vip .vbal .vpill:last-child{display:none}#vip .vh{gap:8px;padding-top:max(10px,env(safe-area-inset-top))}#vip .vcm{font-size:46px}#vip .vcrash canvas{height:240px}#vip .vboard button{height:32px;font-size:11px}#vip .vtable{border-radius:60px;padding:18px 8px}}',
    '@media (prefers-reduced-motion:reduce){#vip *{animation:none!important;transition:none!important}}'
  ].join('\n');
  document.head.appendChild(css);

  // ---------------------------------------------------------------- shell
  var root = document.createElement('div'); root.id = 'vip'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'VIP Lounge');
  var NAV = [['slots', '🎰', 'Gold Slots'], ['bj', '🃏', 'Blackjack'], ['crash', '🚀', 'Crash'], ['roulette', '🎡', 'Roulette'], ['-'], ['exchange', '🪙', 'Get Gold'], ['rich', '👑', 'Gold Rich List'], ['shop', '🎩', 'Gold Tags']];
  root.innerHTML = '<div class="vh"><div class="vlogo">THE VIP LOUNGE<small>High stakes. Gold Chips only.</small></div><div class="vgrow"></div>' +
    '<div class="vbal"><div class="vpill">🪙 <b id="vGold">0</b> Gold</div><div class="vpill">📜 <span id="vScr">0</span></div></div>' +
    '<button class="vx" id="vClose" aria-label="Leave the VIP Lounge">✕</button></div>' +
    '<div class="vmain"><nav class="vnav" id="vNav">' + NAV.map(function (n) { return n[0] === '-' ? '<hr>' : '<button data-t="' + n[0] + '"><span>' + n[1] + '</span>' + n[2] + '</button>'; }).join('') + '</nav>' +
    '<div class="vstage" id="vStage"></div></div>';
  document.body.appendChild(root);
  var fx = document.createElement('canvas'); fx.className = 'vfx'; root.appendChild(fx);
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('vStage');

  root.querySelector('#vClose').onclick = close;
  root.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { sfx('click'); show(b.dataset.t); }; });
  // While the lounge is open it owns the keyboard: the casino floor behind it doesn't move.
  window.addEventListener('keydown', function (e) {
    if (!V.open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    e.stopPropagation();
  }, true);

  function open(tab) {
    if (SC.vipOk && !SC.vipOk()) { passModal(); return; }
    if (SC.closePanel) try { SC.closePanel(); } catch (e) {}
    V.open = true; root.classList.add('open'); sfx('open');
    refresh().then(function () { show(tab || V.tab); });
  }
  function close() { V.open = false; root.classList.remove('open'); stopCrashLoop(); sfx('close'); }
  SC.openVip = open;

  // ---------------------------------------------------------------- the day pass (velvet rope)
  var pm = document.createElement('div'); pm.id = 'vipPass';
  pm.innerHTML = '<div class="vp-card" role="dialog" aria-labelledby="vpT"><div class="vp-rope"></div><h3 id="vpT">THE VIP LOUNGE</h3><p class="vp-s">Gold Slots with a progressive jackpot, VIP Blackjack, Crash and Roulette, live Texas Hold\'em, and tables where you can be the dealer.</p>' +
    '<div class="vp-fee"><span>Day pass</span><b id="vpFee">📜 100,000</b><small>Good for 24 hours. The fee is not refunded.</small></div>' +
    '<div class="vp-row"><button class="vp-btn" id="vpBuy">Pay and walk in</button><button class="vp-no" id="vpNo">Not now</button></div><div class="vp-msg" id="vpMsg"></div></div>';
  document.body.appendChild(pm);
  var pcss = document.createElement('style');
  pcss.textContent = '#vipPass{position:fixed;inset:0;z-index:2147483601;display:none;align-items:center;justify-content:center;background:rgba(5,3,1,.72);padding:16px;font-family:Fredoka,sans-serif}#vipPass.open{display:flex;animation:vipIn .3s}' +
    '#vipPass .vp-card{position:relative;width:min(440px,100%);padding:30px 26px 24px;border-radius:22px;background:radial-gradient(500px 260px at 50% -20%,#3a2c12,#0b0907 70%);border:1px solid #a8822d;box-shadow:0 0 0 6px #0b0907,0 0 0 7px rgba(233,196,106,.35),0 40px 80px rgba(0,0,0,.7);text-align:center;color:#f6eedb}' +
    '#vipPass .vp-rope{position:absolute;left:20px;right:20px;top:-10px;height:22px;border-bottom:6px solid #a3182f;border-radius:0 0 50% 50%}' +
    '#vipPass h3{font-family:Cinzel,serif;font-weight:800;letter-spacing:.2em;font-size:22px;margin:4px 0 8px;color:#fbe3a1}' +
    '#vipPass .vp-s{color:#b8a98a;font-size:14px;line-height:1.5;margin:0 0 18px}' +
    '#vipPass .vp-fee{border:1px solid rgba(233,196,106,.35);border-radius:16px;padding:14px;margin-bottom:18px;background:rgba(0,0,0,.3)}#vipPass .vp-fee span{display:block;color:#b8a98a;font-size:13px}#vipPass .vp-fee b{display:block;font-size:30px;color:#fbe3a1;font-variant-numeric:tabular-nums}#vipPass .vp-fee small{color:#b8a98a}' +
    '#vipPass .vp-row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}#vipPass .vp-btn{height:50px;padding:0 24px;border-radius:14px;border:1px solid #a8822d;background:linear-gradient(180deg,#fbe3a1,#e9c46a 60%,#c99a3a);color:#2a1a02;font:700 17px Fredoka,sans-serif;cursor:pointer;box-shadow:0 5px 0 #6e5216}#vipPass .vp-btn:disabled{filter:grayscale(.6) brightness(.7)}' +
    '#vipPass .vp-no{height:50px;padding:0 20px;border-radius:14px;border:1px solid rgba(233,196,106,.4);background:transparent;color:#fbe3a1;font:600 15px Fredoka,sans-serif;cursor:pointer}#vipPass .vp-msg{min-height:22px;margin-top:12px;color:#ff8a8a;font-weight:600}';
  document.head.appendChild(pcss);
  function passModal() {
    var p = SC.state.profile || {}, fee = p.vipFee != null ? p.vipFee : 100000;
    $('vpFee').textContent = '📜 ' + fmt(fee); $('vpMsg').textContent = '';
    $('vpBuy').disabled = (p.coins || 0) < fee; if ((p.coins || 0) < fee) $('vpMsg').textContent = 'You need ' + fmt(fee - (p.coins || 0)) + ' more Scrolls.';
    pm.classList.add('open'); sfx('open');
  }
  pm.addEventListener('mousedown', function (e) { if (e.target === pm) pm.classList.remove('open'); });
  $('vpNo').onclick = function () { pm.classList.remove('open'); };
  $('vpBuy').onclick = function () {
    var b = this; b.disabled = true;
    api('vip/pass', {}).then(function (d) {
      if (d.error) { $('vpMsg').textContent = d.message || 'That didn\'t work.'; b.disabled = false; return; }
      setBal(d); sfx('coins'); burst(90); pm.classList.remove('open');
      toast('🎩 Welcome to the VIP Lounge. Your pass lasts 24 hours.');
    });
  };
  SC.vipDoor = function () {
    var p = SC.state.profile || {};
    if (SC.vipOk && SC.vipOk()) { var left = Math.max(0, (p.vipUntil || 0) - Date.now()); toast(p.vipUntil ? '🎩 Your VIP pass has ' + Math.floor(left / 3600000) + 'h ' + Math.floor(left / 60000) % 60 + 'm left. Walk right in.' : '🎩 Walk right in.'); return; }
    passModal();
  };
  window.addEventListener('keydown', function (e) { if (pm.classList.contains('open')) { if (e.key === 'Escape') pm.classList.remove('open'); e.stopPropagation(); } }, true);
  // Gold rich list board inside the lounge
  SC.cards = SC.cards || {};
  function pollRich() { api('vip/top').then(function (d) { if (d && d.rows) SC.cards.rich = d.rows.slice(0, 5).map(function (r) { return { n: r.nick, v: '🪙 ' + fmt(r.gold) }; }); if (SC.cards.rich && !SC.cards.rich.length) SC.cards.rich = [{ n: 'Nobody yet', v: '' }]; }); }
  setTimeout(pollRich, 4000); setInterval(pollRich, 60000);

  function refresh() {
    return api('vip/state').then(function (d) {
      if (!d || d.error) { if (d && d.error === 'closed') toast('The casino is closed for now.'); return; }
      V.state = d; V.price = d.price; setBal(d);
    });
  }
  function setBal(d) {
    if (d.gold != null) V.gold = d.gold; if (d.jackpot != null) V.jackpot = d.jackpot;
    if (d.profile) SC.setProfile(d.profile);
    $('vGold').textContent = fmt(V.gold); $('vScr').textContent = fmt((SC.state.profile || {}).coins || 0);
    var jp = $('vJpN'); if (jp) tweenNum(jp, V.jackpot);
    var hud = $('goldHud'); if (hud) hud.textContent = fmt(V.gold);
  }
  function tweenNum(el, to) {
    var from = Number(el.dataset.v || to); el.dataset.v = to; if (reduce || from === to) { el.textContent = fmt(Math.floor(to)); return; }
    var t0 = performance.now(), dur = 700;
    (function tk() { var k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.floor(from + (to - from) * e)); if (k < 1) requestAnimationFrame(tk); })();
  }
  function show(tab) {
    if (V.tab === 'crash' && tab !== 'crash') stopCrashLoop();
    V.tab = tab; root.querySelectorAll('[data-t]').forEach(function (b) { b.classList.toggle('on', b.dataset.t === tab); });
    stage.innerHTML = ''; stage.scrollTop = 0;
    ({ slots: viewSlots, bj: viewBj, crash: viewCrash, roulette: viewRoul, exchange: viewExchange, rich: viewRich, shop: viewShop })[tab]();
  }
  function col(html) { var d = document.createElement('div'); d.className = 'vcol'; d.innerHTML = html; stage.appendChild(d); return d; }
  function fail(d) { toast(d.message || (SC.errMsg ? SC.errMsg(d.error) : d.error)); if (d.error === 'no-gold') setTimeout(function () { if (V.gold < 1) show('exchange'); }, 900); }

  // shared bet bar
  var CHIPS = [[1, '#5c7cfa'], [5, '#c81e3a'], [25, '#1f9d55'], [100, '#17130f'], [500, '#7b2cbf']];
  function betBar(host, extra) {
    var wrap = document.createElement('div'); wrap.className = 'vbet';
    wrap.innerHTML = '<label for="vBetIn">Bet</label><input class="vin" id="vBetIn" type="number" min="1" inputmode="numeric" value="' + V.bet + '" aria-label="Bet in Gold Chips">' +
      CHIPS.map(function (c) { return '<button class="vchip" style="background:' + c[1] + '" data-c="' + c[0] + '" aria-label="Add ' + c[0] + '">+' + c[0] + '</button>'; }).join('') +
      '<button class="vmini" data-m="half">½</button><button class="vmini" data-m="x2">×2</button><button class="vmini" data-m="max">Max</button>' + (extra || '');
    host.appendChild(wrap);
    var inp = wrap.querySelector('#vBetIn');
    inp.oninput = function () { V.bet = Math.max(1, Math.floor(+inp.value || 1)); };
    wrap.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { V.bet = Math.max(1, (+inp.value || 0) + +b.dataset.c); inp.value = V.bet; sfx('chip'); }; });
    wrap.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { var m = b.dataset.m, v = +inp.value || 1; V.bet = Math.max(1, m === 'half' ? Math.floor(v / 2) : m === 'x2' ? v * 2 : V.gold); inp.value = V.bet; sfx('chip'); }; });
    return wrap;
  }
  function betVal() { var i = $('vBetIn'); return Math.max(1, Math.floor(+(i && i.value) || V.bet || 1)); }
  function msg(el, text, cls) { el.className = 'vmsg ' + (cls || ''); el.textContent = text; }

  // ---------------------------------------------------------------- coin burst
  var parts = [], fxRun = false;
  function burst(n, x, y) {
    if (reduce) return; var W = fx.width = innerWidth * devicePixelRatio, H = fx.height = innerHeight * devicePixelRatio;
    x = (x == null ? innerWidth / 2 : x) * devicePixelRatio; y = (y == null ? innerHeight / 2 : y) * devicePixelRatio;
    for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, s = (4 + Math.random() * 10) * devicePixelRatio; parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 8 * devicePixelRatio, r: (6 + Math.random() * 8) * devicePixelRatio, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, life: 1 }); }
    if (!fxRun) { fxRun = true; requestAnimationFrame(fxTick); }
    void W; void H;
  }
  function fxTick() {
    var c = fx.getContext('2d'); c.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(function (p) { return p.life > 0 && p.y < fx.height + 40; });
    parts.forEach(function (p) {
      p.vy += .45 * devicePixelRatio; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .008;
      c.save(); c.translate(p.x, p.y); c.scale(Math.abs(Math.cos(p.rot)) + .15, 1); c.globalAlpha = Math.min(1, p.life * 2);
      var g = c.createRadialGradient(-p.r * .3, -p.r * .3, 1, 0, 0, p.r); g.addColorStop(0, '#fff4c4'); g.addColorStop(.5, '#e9c46a'); g.addColorStop(1, '#8a6519');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, p.r, 0, 7); c.fill(); c.restore();
    });
    if (parts.length) requestAnimationFrame(fxTick); else { fxRun = false; c.clearRect(0, 0, fx.width, fx.height); }
  }

  // ---------------------------------------------------------------- Gold Slots
  var SYMS = ['🍒', '🍋', '🔔', '🍀', '7️⃣', '💎', '👑'];
  function viewSlots() {
    var st = V.state || {}, last = st.jpLast;
    var c = col('<h3 class="vt">Gold Slots</h3><p class="vs">Three crowns win the whole Gold jackpot. Every spin adds to it.</p>' +
      '<div class="vjp"><div class="l">GOLD JACKPOT</div><div class="n" id="vJpN" data-v="' + V.jackpot + '">' + fmt(Math.floor(V.jackpot)) + '</div><div class="w">' + (last ? 'Last won by ' + esc(last.nick) + ' for ' + fmt(last.amount) + ' Gold' : 'Nobody has hit it yet') + '</div></div>' +
      '<div class="vmachine"><div class="vreels">' + [0, 1, 2].map(function (i) { return '<div class="vreel"><div class="vstrip" id="vStrip' + i + '"></div></div>'; }).join('') + '<div class="vpay" id="vPay"></div></div></div>');
    betBar(c);
    var row = document.createElement('div'); row.className = 'vrow'; row.innerHTML = '<button class="vbtn" id="vSpin">Spin</button>'; c.appendChild(row);
    var m = document.createElement('div'); m.className = 'vmsg'; m.id = 'vSlMsg'; c.appendChild(m);
    var pays = (st.slots || []).map(function (s) { return '<div><span>' + s.sym + s.sym + s.sym + '</span><b>' + (s.pay ? s.pay + '×' : 'JACKPOT') + '</b></div>'; }).join('') + '<div><span>🍒🍒 any</span><b>' + (st.twoCherry || 2) + '×</b></div>';
    var pt = document.createElement('div'); pt.className = 'vptable'; pt.innerHTML = pays; c.appendChild(pt);
    for (var i = 0; i < 3; i++) fillStrip(i, [rs(), SYMS[i + 2], rs()], 0);
    $('vSpin').onclick = spinSlots;
  }
  function rs() { return SYMS[Math.floor(Math.random() * SYMS.length)]; }
  function symH() { var s = stage.querySelector('.vsym'); return s ? s.getBoundingClientRect().height : 90; }
  function fillStrip(i, endThree, extra) {
    var strip = $('vStrip' + i), list = [];
    for (var k = 0; k < extra; k++) list.push(rs());
    list = list.concat(endThree);
    strip.style.transition = 'none'; strip.style.transform = 'translateY(0)';
    strip.innerHTML = list.map(function (s) { return '<div class="vsym">' + s + '</div>'; }).join('');
    return list.length;
  }
  function spinSlots() {
    if (V.busy) return; var bet = betVal(); V.busy = true; $('vSpin').disabled = true; $('vPay').classList.remove('hit'); msg($('vSlMsg'), '');
    api('vip/slots', { bet: bet }).then(function (d) {
      if (d.error) { V.busy = false; $('vSpin').disabled = false; fail(d); return; }
      var h = symH(), done = 0;
      for (var i = 0; i < 3; i++) (function (i) {
        var cur = Array.prototype.map.call($('vStrip' + i).children, function (e) { return e.textContent; });
        var vis = cur.slice(-3), extra = 18 + i * 7;
        var strip = $('vStrip' + i);
        strip.innerHTML = vis.concat(Array.apply(null, Array(extra)).map(rs), [rs(), d.reels[i], rs()]).map(function (s) { return '<div class="vsym">' + s + '</div>'; }).join('');
        var n = strip.children.length; strip.style.transition = 'none'; strip.style.transform = 'translateY(0)'; void strip.offsetHeight;
        var dur = reduce ? 0 : 1.1 + i * 0.45;
        strip.style.transition = 'transform ' + dur + 's cubic-bezier(.12,.75,.25,1.04)';
        strip.style.transform = 'translateY(' + (-(n - 3) * h) + 'px)';
        if (!reduce) { var tick = setInterval(function () { sfx('tick'); }, 95); setTimeout(function () { clearInterval(tick); }, dur * 1000 - 150); }
        setTimeout(function () { sfx('reel'); if (++done === 3) slotsDone(d, bet); }, dur * 1000);
      })(i);
      sfx('reel');
    });
  }
  function slotsDone(d, bet) {
    V.busy = false; $('vSpin').disabled = false; setBal(d);
    var m = $('vSlMsg');
    if (d.jackpotWon) { $('vPay').classList.add('hit'); msg(m, '👑 JACKPOT! +' + fmt(d.win) + ' Gold', 'win'); sfx('jackpot'); burst(220); return; }
    if (d.win > 0) { $('vPay').classList.add('hit'); msg(m, (d.mult >= 10 ? 'BIG WIN! ' : 'Win! ') + '+' + fmt(d.win) + ' Gold (' + d.mult + '×)', 'win'); sfx(d.mult >= 10 ? 'bigwin' : 'win'); burst(d.mult >= 10 ? 140 : 40); }
    else { msg(m, 'No luck this time. −' + fmt(bet) + ' Gold', 'lose'); }
  }

  // ---------------------------------------------------------------- cards
  var RANK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  function cardHtml(c, i, isNew) {
    if (c.hidden) return '<div class="vcard down' + (isNew ? ' in' : '') + '" style="animation-delay:' + i * 0.18 + 's"><div class="f"></div><div class="b"></div></div>';
    var r = RANK[c.n] || c.n, red = c.s === '♥' || c.s === '♦';
    return '<div class="vcard' + (isNew ? ' in' : '') + '" style="animation-delay:' + i * 0.18 + 's"><div class="f' + (red ? ' red' : '') + '"><div class="c1">' + r + '<br>' + c.s + '</div><div class="pip">' + c.s + '</div><div class="c2">' + r + '<br>' + c.s + '</div></div><div class="b"></div></div>';
  }
  // Draws a hand, animating only the cards that are new since last time, and flipping a card that was face down.
  function paintHand(el, cards, prev) {
    prev = prev || [];
    var had = el.children.length;
    if (had && had <= cards.length && prev.length === had) {
      for (var i = 0; i < had; i++) {
        if (prev[i] && prev[i].hidden && !cards[i].hidden) {
          var old = el.children[i], fresh = document.createElement('div'); fresh.innerHTML = cardHtml(cards[i], 0, false); var nc = fresh.firstChild;
          nc.classList.add('down'); el.replaceChild(nc, old); void nc.offsetWidth; nc.classList.remove('down'); sfx('card');
        }
      }
      for (var j = had; j < cards.length; j++) { var t = document.createElement('div'); t.innerHTML = cardHtml(cards[j], j - had, true); el.appendChild(t.firstChild); }
    } else el.innerHTML = cards.map(function (c, i) { return cardHtml(c, i, true); }).join('');
    for (var k = had; k < cards.length; k++) (function (k) { setTimeout(function () { sfx('card'); }, (k - had) * 180); })(k);
  }

  // ---------------------------------------------------------------- Blackjack
  var bjPrev = null;
  function viewBj() {
    var c = col('<h3 class="vt">Blackjack</h3><p class="vs">Dealer stands on 17. Blackjack pays 3 to 2. Double on your first two cards.</p>' +
      '<div class="vtable" id="vBjT"><div class="vhlab">Dealer <b id="vDv">–</b></div><div class="vhand" id="vDh"></div><div class="arc">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17</div><div class="vhand" id="vPh"></div><div class="vhlab">You <b id="vPv">–</b></div><div class="vbanner" id="vBjB"></div></div>');
    var ctl = document.createElement('div'); c.appendChild(ctl);
    var g = V.state && V.state.bj; bjPrev = null;
    if (g && !g.done) bjPaint(g, true); else bjIdle(ctl);
    V.bjCtl = ctl;
  }
  function bjIdle(ctl) {
    ctl = ctl || V.bjCtl; ctl.innerHTML = ''; betBar(ctl);
    var row = document.createElement('div'); row.className = 'vrow'; row.innerHTML = '<button class="vbtn" id="vDeal">Deal</button>'; ctl.appendChild(row);
    $('vDeal').onclick = function () {
      var bet = betVal(); this.disabled = true; $('vBjB').className = 'vbanner';
      $('vDh').innerHTML = ''; $('vPh').innerHTML = ''; bjPrev = null;
      api('vip/bj/start', { bet: bet }).then(function (d) { if (d.error) { $('vDeal').disabled = false; fail(d); if (d.bj) bjPaint(d.bj); return; } setBal(d); bjPaint(d.bj); });
    };
  }
  function bjPaint(g, fresh) {
    paintHand($('vDh'), g.dealer, fresh ? null : bjPrev && bjPrev.dealer);
    paintHand($('vPh'), g.player, fresh ? null : bjPrev && bjPrev.player);
    bjPrev = g; $('vDv').textContent = g.dv; $('vPv').textContent = g.pv;
    var ctl = V.bjCtl;
    if (!g.done) {
      ctl.innerHTML = '<div class="vrow"><button class="vbtn green" data-a="hit">Hit</button><button class="vbtn" data-a="stand">Stand</button>' + (g.canDouble ? '<button class="vbtn dark" data-a="double">Double (' + fmt(g.bet) + ')</button>' : '') + '</div><div class="vpick">Bet: <b>' + fmt(g.bet) + ' Gold</b></div>';
      ctl.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { ctl.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); api('vip/bj/' + b.dataset.a, {}).then(function (d) { if (d.error) { fail(d); bjPaint(bjPrev); return; } setBal(d); bjPaint(d.bj); }); }; });
      return;
    }
    var T = { blackjack: ['BLACKJACK!', 'win'], win: ['YOU WIN', 'win'], push: ['PUSH', 'push'], lose: ['DEALER WINS', 'lose'], bust: ['BUST', 'lose'] }[g.result] || ['', ''];
    var delay = reduce ? 0 : 700;
    setTimeout(function () {
      var b = $('vBjB'); if (!b) return; b.textContent = T[0] + (g.win > 0 && g.result !== 'push' ? '  +' + fmt(g.win - g.bet) : ''); b.className = 'vbanner show' + (T[1] === 'lose' ? ' lose' : '');
      if (T[1] === 'win') { sfx(g.result === 'blackjack' ? 'bigwin' : 'win'); burst(g.result === 'blackjack' ? 120 : 50); } else if (T[1] === 'lose') sfx('lose');
      bjIdle();
    }, delay);
  }

  // ---------------------------------------------------------------- Crash
  var CR = { loop: 0, poll: 0, g: null, hist: [] };
  function viewCrash() {
    var c = col('<h3 class="vt">Crash</h3><p class="vs">The rocket climbs until it crashes. Cash out before it does. Nobody knows where it stops, not even your browser.</p>' +
      '<div class="vcrash"><canvas id="vCrC"></canvas><div class="vcm" id="vCrM">1.00×<small>Place a bet to launch</small></div></div><div class="vhist" id="vCrH"></div>');
    var ctl = document.createElement('div'); c.appendChild(ctl); CR.ctl = ctl;
    var st = V.state && V.state.crash;
    paintHist(); drawCrash(1, 0, false);
    if (st) { CR.g = { bet: st.bet, k: st.k, t0: performance.now() - (Date.now() - st.startTime) }; crashFlying(); } else crashIdle();
  }
  function crashIdle() {
    var ctl = CR.ctl; ctl.innerHTML = '';
    betBar(ctl, '<label for="vAuto" style="margin-left:8px">Auto cash out at</label><input class="vin" id="vAuto" type="number" step="0.1" min="0" placeholder="off" style="width:90px">');
    var row = document.createElement('div'); row.className = 'vrow'; row.innerHTML = '<button class="vbtn" id="vLaunch">Launch 🚀</button>'; ctl.appendChild(row);
    $('vLaunch').onclick = function () {
      this.disabled = true; var auto = +$('vAuto').value || 0;
      api('vip/crash/start', { bet: betVal(), auto: auto }).then(function (d) {
        if (d.error) { $('vLaunch').disabled = false; fail(d); return; }
        setBal(d); sfx('launch'); CR.g = { bet: d.bet, k: d.k, t0: performance.now(), auto: d.auto }; crashFlying();
      });
    };
  }
  function crashFlying() {
    var g = CR.g, ctl = CR.ctl;
    ctl.innerHTML = '<div class="vrow"><button class="vbtn green" id="vCash">Cash out</button></div><div class="vpick">Bet: <b>' + fmt(g.bet) + ' Gold</b>' + (g.auto ? ' · auto cash out at <b>' + g.auto + '×</b>' : '') + '</div>';
    $('vCash').onclick = function () { this.disabled = true; var m = mult(); api('vip/crash/cashout', { mult: m }).then(crashEnd); };
    stopCrashLoop();
    (function frame() { if (!CR.g || CR.g.over) return; var m = mult(); drawCrash(m, performance.now() - g.t0, false); var b = $('vCash'); if (b && !b.disabled) b.textContent = 'Cash out  ' + fmt(Math.floor(g.bet * m)); CR.loop = requestAnimationFrame(frame); })();
    CR.poll = setInterval(function () { api('vip/crash/state').then(function (d) { if (d && d.done) crashEnd(d); }); }, 300);
  }
  function mult() { var g = CR.g; return Math.max(1, Math.floor(Math.exp(g.k * (performance.now() - g.t0)) * 100) / 100); }
  function crashEnd(d) {
    var g = CR.g; if (!g || g.over) return; if (d.error) { fail(d); return; }
    g.over = true; stopCrashLoop(); setBal(d);
    var el = $('vCrM'); if (!el) return;
    var t = Math.log(d.point) / g.k;
    if (d.cashed) {
      drawCrash(d.cashed, Math.log(d.cashed) / g.k, false, d.cashed);
      el.className = 'vcm'; el.innerHTML = '+' + fmt(d.win) + '<small>Cashed out at ' + d.cashed.toFixed(2) + '× · it crashed at ' + d.point.toFixed(2) + '×</small>';
      sfx('cash'); burst(d.cashed >= 5 ? 120 : 45);
    } else {
      drawCrash(d.point, t, true); el.className = 'vcm bust'; el.innerHTML = 'CRASHED ' + d.point.toFixed(2) + '×<small>' + (d.late ? 'Too late! ' : '') + '−' + fmt(g.bet) + ' Gold</small>'; sfx('boom');
    }
    CR.hist.unshift(d.point); CR.hist.length = Math.min(CR.hist.length, 14); paintHist();
    CR.g = null; setTimeout(function () { if (V.tab === 'crash' && !CR.g) crashIdle(); }, 600);
  }
  function stopCrashLoop() { cancelAnimationFrame(CR.loop); clearInterval(CR.poll); CR.poll = 0; }
  function paintHist() { var h = $('vCrH'); if (h) h.innerHTML = CR.hist.map(function (p) { return '<span class="' + (p >= 2 ? 'g' : '') + '">' + p.toFixed(2) + '×</span>'; }).join(''); }
  function drawCrash(m, el, bust, cashAt) {
    var cv = $('vCrC'); if (!cv) return; var r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    var c = cv.getContext('2d'), W = cv.width, H = cv.height, k = (CR.g && CR.g.k) || 0.00014;
    c.clearRect(0, 0, W, H);
    var tMax = Math.max(el, 7000), top = Math.max(2, m * 1.2), pad = 30 * dpr;
    var X = function (t) { return pad + (t / tMax) * (W - pad * 2); }, Y = function (v) { return H - pad - ((v - 1) / (top - 1)) * (H - pad * 2.2); };
    c.strokeStyle = 'rgba(233,196,106,.08)'; c.lineWidth = 1; c.fillStyle = 'rgba(246,238,219,.35)'; c.font = (11 * dpr) + 'px Fredoka,sans-serif';
    var step = top > 20 ? 5 : top > 6 ? 1 : top > 3 ? .5 : .25;
    for (var v = 1; v <= top; v += step) { var y = Y(v); c.beginPath(); c.moveTo(pad, y); c.lineTo(W - pad / 2, y); c.stroke(); c.fillText(v.toFixed(v % 1 ? 2 : 0) + '×', 4 * dpr, y + 4 * dpr); }
    var col = bust ? '#ff6b6b' : '#e9c46a';
    c.beginPath(); c.moveTo(X(0), Y(1)); for (var i = 1; i <= 80; i++) { var tt = el * i / 80; c.lineTo(X(tt), Y(Math.exp(k * tt))); }
    c.lineWidth = 4 * dpr; c.strokeStyle = col; c.shadowColor = col; c.shadowBlur = 16 * dpr; c.stroke(); c.shadowBlur = 0;
    c.lineTo(X(el), H - pad); c.lineTo(X(0), H - pad); c.closePath();
    var gd = c.createLinearGradient(0, 0, 0, H); gd.addColorStop(0, bust ? 'rgba(255,107,107,.3)' : 'rgba(233,196,106,.32)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gd; c.fill();
    if (cashAt) { var ct = Math.log(cashAt) / k; c.fillStyle = '#5fe39a'; c.beginPath(); c.arc(X(ct), Y(cashAt), 6 * dpr, 0, 7); c.fill(); }
    c.font = (30 * dpr) + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(bust ? '💥' : '🚀', X(el), Y(m) - 6 * dpr); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    var big = $('vCrM'); if (big && !bust && !cashAt && CR.g && !CR.g.over) { big.className = 'vcm'; big.innerHTML = m.toFixed(2) + '×<small>' + fmt(Math.floor(CR.g.bet * m)) + ' Gold if you cash out now</small>'; }
  }

  // ---------------------------------------------------------------- Roulette
  var ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  var REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  var RL = { ang: 0, ball: 0, choice: 'red', spinning: false, last: [] };
  var CHOICE_NAME = { red: 'Red (2×)', black: 'Black (2×)', even: 'Even (2×)', odd: 'Odd (2×)', low: '1 to 18 (2×)', high: '19 to 36 (2×)', d1: '1st 12 (3×)', d2: '2nd 12 (3×)', d3: '3rd 12 (3×)' };
  function viewRoul() {
    var cells = '<button class="z" data-c="n0">0</button>';
    for (var row = 0; row < 3; row++) for (var cI = 0; cI < 12; cI++) { var n = cI * 3 + (3 - row); cells += '<button class="' + (REDS.indexOf(n) >= 0 ? 'r' : 'k') + '" data-c="n' + n + '">' + n + '</button>'; }
    cells += '<button class="o" data-c="d1">1st 12</button><button class="o" data-c="d2">2nd 12</button><button class="o" data-c="d3">3rd 12</button>';
    cells += '<button class="o2" data-c="low">1–18</button><button class="o2" data-c="even">Even</button><button class="o2 r" data-c="red" style="background:#a3182f">Red</button><button class="o2" data-c="black" style="background:#17130f;color:#fff">Black</button><button class="o2" data-c="odd">Odd</button><button class="o2" data-c="high">19–36</button>';
    var c = col('<h3 class="vt">Roulette</h3><p class="vs">European wheel with a single zero. Pick one spot on the board, then spin.</p>' +
      '<div class="vroul"><div class="vwheel"><canvas id="vWh" width="640" height="640"></canvas></div><div><div class="vboard" id="vBoard">' + cells + '</div><div class="vpick" id="vPick"></div><div class="vhist" id="vRlH"></div></div></div>');
    betBar(c);
    var row2 = document.createElement('div'); row2.className = 'vrow'; row2.innerHTML = '<button class="vbtn" id="vRSpin">Spin the wheel</button>'; c.appendChild(row2);
    var m = document.createElement('div'); m.className = 'vmsg'; m.id = 'vRlMsg'; c.appendChild(m);
    c.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { if (RL.spinning) return; RL.choice = b.dataset.c; sfx('chip'); markPick(); }; });
    markPick(); drawWheel(); paintRlHist();
    $('vRSpin').onclick = spinRoul;
  }
  function markPick() {
    document.querySelectorAll('#vBoard [data-c]').forEach(function (b) { b.classList.toggle('sel', b.dataset.c === RL.choice); });
    var p = $('vPick'); if (p) p.innerHTML = 'Your bet: <b>' + (CHOICE_NAME[RL.choice] || ('Number ' + RL.choice.slice(1) + ' (36×)')) + '</b>';
  }
  function paintRlHist() { var h = $('vRlH'); if (h) h.innerHTML = RL.last.map(function (n) { var col = n === 0 ? '#11663f' : REDS.indexOf(n) >= 0 ? '#a3182f' : '#17130f'; return '<span style="background:' + col + ';color:#fff">' + n + '</span>'; }).join(''); }
  function drawWheel() {
    var cv = $('vWh'); if (!cv) return; var c = cv.getContext('2d'), W = cv.width, R = W / 2, seg = Math.PI * 2 / 37;
    c.clearRect(0, 0, W, W); c.save(); c.translate(R, R);
    // outer wood rim
    var rim = c.createRadialGradient(0, 0, R * .8, 0, 0, R); rim.addColorStop(0, '#5a3d15'); rim.addColorStop(.6, '#3b260b'); rim.addColorStop(1, '#1d1205');
    c.fillStyle = rim; c.beginPath(); c.arc(0, 0, R - 2, 0, 7); c.fill();
    c.strokeStyle = '#e9c46a'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, R * .86, 0, 7); c.stroke();
    c.save(); c.rotate(RL.ang);
    for (var i = 0; i < 37; i++) {
      var n = ORDER[i], a0 = i * seg - Math.PI / 2 - seg / 2;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * .84, a0, a0 + seg); c.closePath();
      c.fillStyle = n === 0 ? '#11663f' : REDS.indexOf(n) >= 0 ? '#a3182f' : '#17130f'; c.fill();
      c.strokeStyle = 'rgba(233,196,106,.7)'; c.lineWidth = 1.5; c.stroke();
      c.save(); c.rotate(a0 + seg / 2); c.translate(R * .74, 0); c.rotate(Math.PI / 2); c.fillStyle = '#fff'; c.font = '700 22px Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 0, 0); c.restore();
    }
    // ball track + cone
    c.fillStyle = '#2a1b08'; c.beginPath(); c.arc(0, 0, R * .6, 0, 7); c.fill();
    var cone = c.createRadialGradient(-R * .1, -R * .1, 4, 0, 0, R * .55); cone.addColorStop(0, '#f6d98a'); cone.addColorStop(.5, '#a8822d'); cone.addColorStop(1, '#4a3510');
    c.fillStyle = cone; c.beginPath(); c.arc(0, 0, R * .42, 0, 7); c.fill();
    for (var s = 0; s < 4; s++) { c.save(); c.rotate(s * Math.PI / 2); c.fillStyle = '#e9c46a'; c.fillRect(-4, -R * .4, 8, R * .8); c.restore(); }
    c.fillStyle = '#fbe3a1'; c.beginPath(); c.arc(0, 0, R * .07, 0, 7); c.fill();
    c.restore();
    // ball
    var br = RL.ballR || R * .79;
    c.save(); c.rotate(RL.ball); var bg = c.createRadialGradient(-4, -R * .0 - 4, 1, 0, 0, 12); c.translate(0, -br);
    bg = c.createRadialGradient(-4, -4, 1, 0, 0, 12); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#bbb');
    c.fillStyle = bg; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 8; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.restore();
    c.restore();
  }
  function spinRoul() {
    if (RL.spinning) return; RL.spinning = true; $('vRSpin').disabled = true; msg($('vRlMsg'), '');
    document.querySelectorAll('#vBoard .hit').forEach(function (b) { b.classList.remove('hit'); });
    api('vip/roulette', { bet: betVal(), choice: RL.choice }).then(function (d) {
      if (d.error) { RL.spinning = false; $('vRSpin').disabled = false; fail(d); return; }
      sfx('reel');
      var seg = Math.PI * 2 / 37, idx = ORDER.indexOf(d.n), R = 320;
      // Wheel turns one way, ball the other; the ball lands on the winning pocket of the moving wheel.
      var a0 = RL.ang, b0 = RL.ball, dur = reduce ? 10 : 5200, t0 = performance.now();
      var wheelEnd = a0 + Math.PI * 2 * 2.2 + Math.random() * 2;
      var ballEnd = wheelEnd + idx * seg; while (ballEnd > b0 - Math.PI * 2 * 4) ballEnd -= Math.PI * 2;
      var lastTick = 0;
      (function frame(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3.2);
        RL.ang = a0 + (wheelEnd - a0) * e; RL.ball = b0 + (ballEnd - b0) * (1 - Math.pow(1 - k, 2.6));
        RL.ballR = R * (k < .6 ? .79 : .79 - (.79 - .66) * Math.min(1, (k - .6) / .3)) + (k > .6 && k < .95 ? Math.sin(k * 60) * 6 * (1 - k) : 0);
        drawWheel();
        if (k > .55 && now - lastTick > 70 + k * 220) { lastTick = now; sfx('tick'); }
        if (k < 1) requestAnimationFrame(frame);
        else {
          RL.ang = wheelEnd % (Math.PI * 2); RL.ball = (wheelEnd + idx * seg) % (Math.PI * 2); drawWheel();
          RL.spinning = false; $('vRSpin').disabled = false; setBal(d);
          RL.last.unshift(d.n); RL.last.length = Math.min(RL.last.length, 12); paintRlHist();
          var cell = document.querySelector('#vBoard [data-c="n' + d.n + '"]'); if (cell) cell.classList.add('hit');
          var label = d.n + ' ' + d.color.toUpperCase();
          if (d.win > 0) { msg($('vRlMsg'), label + ' · +' + fmt(d.win) + ' Gold', 'win'); sfx(d.mult >= 36 ? 'bigwin' : 'win'); burst(d.mult >= 36 ? 160 : 40); }
          else msg($('vRlMsg'), label + ' · −' + fmt(d.bet) + ' Gold', 'lose');
        }
      })(t0);
    });
  }

  // ---------------------------------------------------------------- Exchange
  function viewExchange() {
    var p = SC.state.profile || {}, price = V.price, can = Math.floor((p.coins || 0) / price);
    var c = col('<h3 class="vt">Get Gold Chips</h3><p class="vs">Trade Scrolls for Gold Chips. The Scrolls you trade are gone for good.</p>' +
      '<div class="vcard2"><div class="vx2"><div><div class="big" id="vXs">📜 ' + fmt(price) + '</div><div class="vnote" style="margin:4px 0 0">Scrolls</div></div><div class="arrow">➜</div><div><div class="big g" id="vXg">🪙 1</div><div class="vnote" style="margin:4px 0 0">Gold Chip</div></div></div>' +
      '<div class="vbet"><label for="vXn">How many</label><input class="vin" id="vXn" type="number" min="1" value="1" inputmode="numeric"><button class="vmini" data-x="10">10</button><button class="vmini" data-x="100">100</button><button class="vmini" data-x="1000">1,000</button><button class="vmini" data-x="max">All I can</button></div>' +
      '<div class="vrow"><button class="vbtn" id="vXgo">Buy Gold Chips</button></div><div class="vmsg" id="vXmsg"></div>' +
      '<div class="vnote">You can afford ' + fmt(can) + ' Gold Chips right now. Gold Chips can’t be sent to other players or turned back into Scrolls. Use them on the VIP games, the Gold jackpot and the Gold-only tags.</div></div>');
    var n = $('vXn');
    function upd() { var k = Math.max(1, Math.floor(+n.value || 1)); $('vXs').textContent = '📜 ' + fmt(k * price); $('vXg').textContent = '🪙 ' + fmt(k); $('vXgo').disabled = k > can; }
    n.oninput = upd; c.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = function () { n.value = b.dataset.x === 'max' ? Math.max(1, can) : b.dataset.x; upd(); sfx('chip'); }; }); upd();
    $('vXgo').onclick = function () {
      var k = Math.max(1, Math.floor(+n.value || 1)); this.disabled = true;
      api('vip/buy', { count: k }).then(function (d) { if (d.error) { fail(d); upd(); return; } setBal(d); sfx('coins'); burst(Math.min(160, 30 + k)); msg($('vXmsg'), '+' + fmt(d.bought) + ' Gold Chips', 'win'); setTimeout(function () { if (V.tab === 'exchange') show('exchange'); }, 1200); });
    };
  }

  // ---------------------------------------------------------------- Rich list
  function viewRich() {
    var c = col('<h3 class="vt">Gold Rich List</h3><p class="vs">Who holds the most Gold Chips. This is the real rich list.</p><div class="vlist" id="vRich"><div class="vnote">Loading…</div></div>');
    api('vip/top').then(function (d) {
      var el = $('vRich'); if (!el) return;
      if (!d || !d.rows || !d.rows.length) { el.innerHTML = '<div class="vnote">Nobody has Gold yet. Be the first.</div>'; return; }
      el.innerHTML = d.rows.map(function (r, i) { return '<div class="vlr' + (i === 0 ? ' t1' : '') + '"><div class="rk">' + (i === 0 ? '👑' : i + 1) + '</div><div class="nm">' + esc(r.nick) + (r.tag ? '<small>' + esc(r.tag) + '</small>' : '') + '<br><small style="margin:0">Biggest win ' + fmt(r.biggest) + '</small></div><div class="gv">🪙 ' + fmt(r.gold) + '</div></div>'; }).join('');
    });
    void c;
  }

  // ---------------------------------------------------------------- Gold tags
  function viewShop() {
    var items = (SC.state.store || []).filter(function (it) { return it.gold; }).sort(function (a, b) { return a.gold - b.gold; });
    var p = SC.state.profile || {}, inv = p.inventory || [];
    var c = col('<h3 class="vt">Gold Tags</h3><p class="vs">Name tags you can only get with Gold Chips. Everyone on the floor sees them above your name.</p><div class="vshop" id="vShop"></div>');
    var g = $('vShop');
    g.innerHTML = items.map(function (it) {
      var own = inv.indexOf(it.id) >= 0, wearing = p.tag === it.label;
      return '<div class="vitem"><div class="tg">' + esc(it.label) + '</div><div class="pr">🪙 ' + fmt(it.gold) + ' Gold</div>' +
        (wearing ? '<button class="vbtn dark" disabled>Wearing</button>' : own ? '<button class="vbtn dark" data-eq="' + it.id + '">Wear it</button>' : '<button class="vbtn" data-buy="' + it.id + '"' + (V.gold < it.gold ? ' disabled' : '') + '>Buy</button>') + '</div>';
    }).join('') || '<div class="vnote">No Gold tags yet.</div>';
    g.querySelectorAll('[data-buy]').forEach(function (b) { b.onclick = function () { b.disabled = true; api('vip/item', { itemId: b.dataset.buy }).then(function (d) { if (d.error) { fail(d); b.disabled = false; return; } setBal(d); sfx('coins'); burst(80); wear(b.dataset.buy); }); }; });
    g.querySelectorAll('[data-eq]').forEach(function (b) { b.onclick = function () { wear(b.dataset.eq); }; });
    void c;
  }
  function wear(id) { api('equip', { itemId: id }).then(function (d) { if (d.error) { fail(d); return; } SC.setProfile(d.profile); try { SC.netSend && SC.netSend({ t: 'look' }); } catch (e) {} toast('Wearing your new tag'); if (V.tab === 'shop') show('shop'); }); }

  // ---------------------------------------------------------------- HUD entry points
  function hud() {
    var tl = document.querySelector('.hud.tl'); if (!tl || $('goldPill')) return;
    var pill = document.createElement('button'); pill.className = 'pill'; pill.id = 'goldPill'; pill.title = 'VIP Lounge: Gold Chips';
    pill.style.cssText = 'cursor:pointer;font-family:inherit;color:inherit;background:linear-gradient(180deg,#3a2c12,#1a1308);border-color:#120e2e';
    pill.innerHTML = '🪙 <span class="coin" id="goldHud" style="color:#fbe3a1">0</span><span style="font-size:13px;color:#e9c46a;margin-left:2px">VIP</span>';
    pill.onclick = function () { if (SC.vipOk && !SC.vipOk()) passModal(); else open('exchange'); };
    var coins = tl.querySelector('#coins'); var after = coins ? coins.closest('.pill') : null;
    if (after && after.nextSibling) tl.insertBefore(pill, after.nextSibling); else tl.appendChild(pill);
  }
  hud();
  SC.profileListeners.push(function (p) { if (p && p.gold != null) { V.gold = p.gold; var h = $('goldHud'); if (h) h.textContent = fmt(p.gold); var g = $('vGold'); if (g) g.textContent = fmt(p.gold); var s = $('vScr'); if (s) s.textContent = fmt(p.coins || 0); } });
})();
