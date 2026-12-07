/* ============================================================
   Scrolls Casino — VIP Lounge games + the Chip Cashier. Everything here is played with Poker Chips.
   Each machine in the VIP room (east of the Shop) opens its game in a normal
   casino popup. A day pass opens the velvet rope; games only work while you
   stand inside the room. Server: /api/casino/vip/* (casinovip.js).
   ============================================================ */
(function () {
  var SC = window.SC; if (!SC) return;
  var fmt = SC.fmt, api = SC.api, sfx = function (n) { try { SC.sfx && SC.sfx(n); } catch (e) {} };
  var toast = function (m) { SC.toast(m); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var V = { open: false, tab: '', gold: 0, chips: 0, jackpot: 0, price: 10000, chipPrice: 500, bet: 100, state: null, busy: false };

  // ---------------------------------------------------------------- styles (casino look: purple panels, thick outlines, gold)
  var css = document.createElement('style');
  css.textContent = [
    '#vip{position:fixed;inset:0;z-index:2147483600;display:none;align-items:center;justify-content:center;background:rgba(10,6,30,.55);padding:14px;font-family:inherit;color:var(--txt)}',
    '#vip.open{display:flex}',
    '#vip .pcard-wrap{width:min(760px,100%)}',
    '#vip .pbody{user-select:none}','#vip .phead .grow{min-width:0}','#vip #vTitle{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#vip .vrow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px}',
    '#vip .vbet{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;margin-top:14px}',
    '#vip .vchip{width:44px;height:44px;border-radius:50%;border:3px dashed rgba(255,255,255,.6);color:#fff;font-weight:700;font-size:12px;cursor:pointer;box-shadow:0 4px 0 #0a0820;font-family:inherit}',
    '#vip .vchip:active{transform:translateY(3px);box-shadow:0 1px 0 #0a0820}',
    '#vip .vmsg{min-height:28px;text-align:center;font-weight:700;font-size:18px;margin-top:10px}',
    '#vip .vmsg.win{color:var(--green)} #vip .vmsg.lose{color:var(--red)} #vip .vmsg.push{color:var(--gold)}',
    '#vip .hint{color:var(--mut);font-size:13px;text-align:center;line-height:1.45}',
    '#vip .vbox{background:rgba(0,0,0,.22);border:3px solid var(--line);border-radius:18px;padding:14px}',
    '#vip .vjp{text-align:center;padding:10px;border-radius:16px;border:3px solid var(--line);background:linear-gradient(180deg,#3b2f8f,#2a2270);margin-bottom:12px}',
    '#vip .vjp .l{font-size:12px;font-weight:700;color:var(--mut)}',
    '#vip .vjp .n{font-size:34px;font-weight:700;color:var(--gold);font-variant-numeric:tabular-nums;text-shadow:0 3px 0 #0a0820}',
    '#vip .vjp .w{font-size:12px;color:var(--mut)}',
    '#vip .vmachine{margin:0 auto;width:min(460px,100%);padding:14px;border-radius:22px;background:linear-gradient(180deg,#4a3aa8,#2c2468);border:4px solid var(--line);box-shadow:0 6px 0 #0a0820}',
    '#vip .vreels{position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:8px;border-radius:14px;background:var(--line)}',
    '#vip .vreel{position:relative;height:240px;overflow:hidden;border-radius:10px;background:#fff}',
    '#vip .vstrip{position:absolute;left:0;right:0;top:0;will-change:transform}',
    '#vip .vsym{height:80px;display:grid;place-items:center;font-size:48px;line-height:1}',
    '#vip .vreel::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,rgba(18,14,46,.45),transparent 30%,transparent 70%,rgba(18,14,46,.45))}',
    '#vip .vpay{position:absolute;left:4px;right:4px;top:50%;height:84px;transform:translateY(-50%);border:3px solid var(--gold);border-radius:12px;pointer-events:none}',
    '#vip .vpay.hit{animation:payHit .8s ease-in-out 3}',
    '@keyframes payHit{50%{box-shadow:0 0 22px 4px rgba(255,209,102,.85)}}',
    '#vip .vptable{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px;margin-top:14px}',
    '#vip .vptable div{display:flex;justify-content:space-between;align-items:center;padding:5px 9px;border-radius:10px;background:rgba(0,0,0,.25);font-size:13px}',
    '#vip .vptable b{color:var(--gold)}',
    '#vip .vtable{position:relative;border-radius:22px;padding:16px 10px;background:radial-gradient(ellipse at 50% 30%,#1f8a5a,#14603f 70%);border:4px solid var(--line);box-shadow:inset 0 0 40px rgba(0,0,0,.35),0 6px 0 #0a0820;min-height:330px}',
    '#vip .vhand{display:flex;justify-content:center;min-height:96px;perspective:800px}',
    '#vip .vhlab{text-align:center;font-weight:700;margin:6px 0;font-size:15px}',
    '#vip .vhlab b{display:inline-block;min-width:32px;padding:1px 9px;border-radius:999px;background:rgba(0,0,0,.35);color:var(--gold)}',
    '#vip .arc{text-align:center;font-size:12px;font-weight:700;color:rgba(255,255,255,.55);margin:6px 0}',
    '#vip .vcard{position:relative;width:64px;height:90px;margin:0 -10px;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.3,1.3,.5,1)}',
    '#vip .vcard.in{animation:vDeal .45s cubic-bezier(.2,.9,.3,1.1) both}',
    '@keyframes vDeal{from{transform:translate(220px,-120px) rotate(25deg);opacity:0}to{transform:none;opacity:1}}',
    '#vip .vcard .f,#vip .vcard .b{position:absolute;inset:0;border-radius:10px;backface-visibility:hidden;border:3px solid var(--line);box-shadow:0 4px 0 rgba(0,0,0,.35)}',
    '#vip .vcard .f{background:#fff;color:#151515;font-weight:700;font-size:17px}',
    '#vip .vcard .f.red{color:#d81b3f}',
    '#vip .vcard .f .c1{position:absolute;left:5px;top:3px;line-height:1;text-align:center}',
    '#vip .vcard .f .pip{position:absolute;inset:0;display:grid;place-items:center;font-size:30px;padding-top:6px}',
    '#vip .vcard .b{transform:rotateY(180deg);background:repeating-linear-gradient(45deg,#7b5cff 0 6px,#5f44d6 6px 12px)}',
    '#vip .vcard.down{transform:rotateY(180deg)}',
    '#vip .vbanner{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.6);opacity:0;pointer-events:none;font-weight:700;font-size:28px;padding:8px 22px;border-radius:14px;background:var(--panel);border:3px solid var(--line);color:var(--gold);white-space:nowrap;box-shadow:0 5px 0 #0a0820;transition:all .3s cubic-bezier(.2,1.4,.4,1)}',
    '#vip .vbanner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}',
    '#vip .vbanner.lose{color:var(--red)}',
    '#vip .vcrash{position:relative;border-radius:18px;overflow:hidden;border:4px solid var(--line);background:#191347}',
    '#vip .vcrash canvas{display:block;width:100%;height:280px}',
    '#vip .vcm{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:56px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--gold);text-shadow:0 4px 0 #0a0820;pointer-events:none}',
    '#vip .vcm.bust{color:var(--red)}',
    '#vip .vcm small{display:block;font-size:14px;color:var(--mut);text-shadow:none;font-weight:600}',
    '#vip .vhist{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:10px;min-height:26px}',
    '#vip .vhist span{padding:2px 9px;border-radius:999px;font-size:13px;font-weight:700;background:#4a1630;color:#ffb3c0;border:2px solid var(--line)}',
    '#vip .vhist span.g{background:#123a26;color:#9ff0c2}',
    '#vip .vroul{display:grid;grid-template-columns:minmax(0,260px) minmax(0,1fr);gap:16px;align-items:center}',
    '#vip .vwheel{position:relative;width:100%;aspect-ratio:1;max-width:260px;margin:0 auto}',
    '#vip .vwheel canvas{width:100%;height:100%;display:block}',
    '#vip .vboard{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px}',
    '#vip .vboard button{height:34px;border:2px solid var(--line);border-radius:6px;color:#fff;font-weight:700;font-size:12px;cursor:pointer;padding:0;font-family:inherit}',
    '#vip .vboard button.r{background:#d81b3f} #vip .vboard button.k{background:#1b1636} #vip .vboard button.z{background:#14803f;grid-column:span 6}',
    '#vip .vboard button.o{background:#3b2f8f;grid-column:span 4} #vip .vboard button.o2{background:#3b2f8f;grid-column:span 2}',
    '#vip .vboard button.sel{outline:3px solid var(--gold);outline-offset:-3px;box-shadow:0 0 12px rgba(255,209,102,.8)}',
    '#vip .vboard button.hit{animation:bHit 1s ease 2}',
    '@keyframes bHit{50%{filter:brightness(1.9)}}',
    '#vip .vpick{text-align:center;margin-top:8px;color:var(--mut);font-size:14px}',
    '#vip .vpick b{color:var(--gold)}',
    '#vip .lnum{font-size:72px;font-weight:700;text-align:center;font-variant-numeric:tabular-nums;color:var(--txt);text-shadow:0 4px 0 #0a0820;transition:color .2s}',
    '#vip .lnum.w{color:#2bd576}#vip .lnum.l{color:#ff5470}',
    '#vip .lgo{display:flex;gap:8px;align-items:center;justify-content:center;margin-top:10px;flex-wrap:wrap}',
    '#vip .lgo input{width:120px;font:700 20px Fredoka,sans-serif;text-align:center;border-radius:12px;border:3px solid var(--line);background:#120e2e;color:var(--txt);padding:8px}',
    '#vip .lhist{display:flex;gap:6px;justify-content:center;margin-top:12px;flex-wrap:wrap}#vip .lhist i{font-style:normal;font-size:13px;font-weight:700;padding:4px 9px;border-radius:9px;background:rgba(0,0,0,.3)}',
    '#vip .hcards{display:flex;gap:10px;justify-content:center;align-items:center;min-height:150px;flex-wrap:wrap}',
    '#vip .hcard{width:92px;height:132px;border-radius:12px;background:linear-gradient(160deg,#fff,#e8e4ff);border:3px solid #1b1636;display:grid;place-items:center;font:700 40px Fredoka,sans-serif;color:#1b1636;box-shadow:0 6px 0 #0a0820;animation:hcIn .35s cubic-bezier(.2,1.4,.4,1)}',
    '#vip .hcard.small{width:46px;height:66px;font-size:20px;border-width:2px;box-shadow:0 3px 0 #0a0820;opacity:.75}',
    '#vip .hcard.red{color:#d81b3f}#vip .hcard.bad{background:linear-gradient(160deg,#ffd0d8,#ff8fa3)}',
    '@keyframes hcIn{from{transform:rotateY(90deg) scale(.7)}to{transform:none}}',
    '#vip .tower{display:flex;flex-direction:column-reverse;gap:6px;max-width:420px;margin:0 auto}',
    '#vip .tfl{display:flex;gap:6px;align-items:center}#vip .tfl em{font-style:normal;width:62px;font-size:12px;color:var(--mut);text-align:right}',
    '#vip .tfl button{flex:1;height:40px;border-radius:11px;border:3px solid #1b1636;background:#2c2468;color:#fff;font:700 15px Fredoka,sans-serif;cursor:pointer;transition:transform .1s,background .2s}',
    '#vip .tfl.now button{background:linear-gradient(180deg,#ffd166,#e0a400);color:#1b1636;animation:tPulse 1s infinite}#vip .tfl button:disabled{cursor:default;animation:none}',
    '#vip .tfl button.safe{background:#2bd576;color:#0b2b18}#vip .tfl button.trap{background:#ff5470}#vip .tfl button.ghost{opacity:.45}',
    '@keyframes tPulse{50%{transform:translateY(-2px)}}',
    '#vip .dnum{font-size:64px;font-weight:700;text-align:center;font-variant-numeric:tabular-nums;color:var(--txt);text-shadow:0 4px 0 #0a0820}',
    '#vip .dnum.w{color:var(--green)} #vip .dnum.l{color:var(--red)}',
    '#vip .dbar{position:relative;height:22px;border-radius:999px;border:3px solid var(--line);overflow:hidden;background:var(--red);margin:10px 0}',
    '#vip .dbar i{position:absolute;left:0;top:0;bottom:0;background:var(--green)}',
    '#vip .dbar em{position:absolute;top:-6px;width:4px;height:28px;background:#fff;border:2px solid var(--line);border-radius:3px;transform:translateX(-50%);transition:left .6s cubic-bezier(.2,.9,.3,1)}',
    '#vip .dstats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}',
    '#vip .dstats div{background:rgba(0,0,0,.25);border-radius:12px;padding:8px}',
    '#vip .dstats b{display:block;font-size:20px;color:var(--gold)}',
    '#vip .dstats span{font-size:12px;color:var(--mut)}',
    '#vip input[type=range]{width:100%;accent-color:var(--gold)}',
    '#vip .vcv{display:block;margin:0 auto;max-width:100%}',
    '#vip .vlr{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:10px;align-items:center;padding:9px 12px;border-radius:12px;background:rgba(0,0,0,.22);margin-bottom:6px}',
    '#vip .vlr .rk{font-weight:700;color:var(--mut);text-align:center}',
    '#vip .vlr.t1{background:rgba(255,209,102,.16)} #vip .vlr.t1 .rk{color:var(--gold)}',
    '#vip .vlr .nm{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#vip .vlr .nm small{color:var(--mut);font-weight:400}',
    '#vip .vlr .gv{font-weight:700;color:var(--gold);font-variant-numeric:tabular-nums}',
    '#vip .vshop{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}',
    '#vip .vitem{border:3px solid var(--line);border-radius:16px;padding:14px;text-align:center;background:rgba(0,0,0,.22)}',
    '#vip .vitem .tg{display:inline-block;padding:5px 12px;border-radius:999px;background:var(--line);font-weight:700;margin:4px 0 8px}',
    '#vip .vitem .pr{color:var(--gold);font-weight:700;margin-bottom:8px}',
    '#vip .vitem .btn{width:100%}',
    '#vip .vx2{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;text-align:center}',
    '#vip .vx2 .big{font-size:28px;font-weight:700;font-variant-numeric:tabular-nums}',
    '#vip .vx2 .big.g{color:var(--gold)}',
    // ---- chip cashier: a felt tray with real-looking chip stacks
    '.ctray{position:relative;display:flex;align-items:flex-end;justify-content:center;gap:10px;min-height:190px;padding:18px 12px 16px;border-radius:20px;border:4px solid var(--line);background:radial-gradient(ellipse at 50% 120%,#1f8a5a,#14603f 55%,#0e4a31);box-shadow:inset 0 -10px 30px rgba(0,0,0,.35),0 6px 0 #0a0820;overflow:hidden}',
    '.ctray::before{content:"";position:absolute;left:8%;right:8%;bottom:10px;height:14px;border-radius:50%;background:rgba(0,0,0,.28);filter:blur(4px)}',
    '.cstack{position:relative;display:flex;flex-direction:column-reverse;align-items:center;width:56px}',
    '.cstack .lbl{position:absolute;bottom:-2px;left:50%;transform:translate(-50%,100%);font-size:11px;font-weight:700;color:rgba(255,255,255,.8);white-space:nowrap}',
    '.pchip{width:56px;height:9px;margin-top:-1px;border-radius:50%/60%;border:2px solid var(--line);background:var(--c);box-shadow:inset 0 -3px 0 rgba(0,0,0,.25);position:relative}',
    '.pchip:last-child{height:22px;margin-top:-8px;background:radial-gradient(circle at 50% 50%,#fff 0 22%,var(--c) 23% 62%,#fff 63% 70%,var(--c) 71%);box-shadow:inset 0 -3px 0 rgba(0,0,0,.25),0 0 0 1px rgba(255,255,255,.1)}',
    '.pchip.pop{animation:chipPop .35s cubic-bezier(.2,1.6,.4,1) both}',
    '@keyframes chipPop{from{transform:translateY(-40px) scale(.6);opacity:0}to{transform:none;opacity:1}}',
    '.cbig{font-size:46px;font-weight:700;text-align:center;font-variant-numeric:tabular-nums;color:var(--gold);text-shadow:0 4px 0 #0a0820;line-height:1}',
    '.cbig small{display:block;font-size:14px;color:var(--mut);text-shadow:none;font-weight:600;margin-top:4px}',
    '.cquick{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:14px 0 4px}',
    '.cquick button{width:64px;height:64px;border-radius:50%;border:4px dashed rgba(255,255,255,.7);color:#fff;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit;box-shadow:0 0 0 3px var(--line),0 5px 0 3px #0a0820;transition:transform .12s}',
    '.cquick button:hover{transform:translateY(-3px) rotate(-8deg)}',
    '.cquick button:active{transform:translateY(3px)}',
    '.cfly{position:fixed;z-index:2147483605;width:34px;height:34px;border-radius:50%;border:3px solid #120e2e;pointer-events:none;background:radial-gradient(circle,#fff 0 22%,var(--c) 23% 62%,#fff 63% 70%,var(--c) 71%)}',
    '.pill.bump{animation:pillBump .5s cubic-bezier(.2,1.6,.4,1)}',
    '@keyframes pillBump{40%{transform:scale(1.25)}}',
    '#vip canvas.vfx{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}',
    '@media (max-width:640px){#vip .phead{flex-wrap:wrap}#vip #vBal{order:9;flex-basis:100%;text-align:center}#vip #vSub{display:none}#vip .vroul{grid-template-columns:1fr}#vip .vreel{height:195px}#vip .vsym{height:65px;font-size:38px}#vip .vpay{height:68px}#vip .vcard{width:52px;height:74px;margin:0 -8px}#vip .vcard .f .pip{font-size:22px}#vip .vcm{font-size:42px}#vip .vcrash canvas{height:220px}#vip .vboard button{height:28px;font-size:10px}#vip .dnum{font-size:48px}.cstack{width:44px}.pchip{width:44px}.cquick button{width:54px;height:54px;font-size:12px}}',
    '@media (prefers-reduced-motion:reduce){#vip *,.pchip,.cfly{animation:none!important;transition:none!important}}'
  ].join('\n');
  document.head.appendChild(css);

  // ---------------------------------------------------------------- chip stacks + flying chips (also used by the card tables)
  var DENOM = [[1000, '#ffb703', '1K'], [500, '#7b2cbf', '500'], [100, '#1b1636', '100'], [25, '#14803f', '25'], [5, '#d81b3f', '5'], [1, '#e9ecef', '1']];
  // Splits an amount into colored chip stacks (at most 6 stacks, 12 chips tall each), like a real rack.
  // Breaks an amount into a rack that looks full: greedy first, then big chips are "broken" into
  // smaller ones until there are ~30 chips (no stack taller than 12).
  function breakdown(n) {
    var left = Math.max(0, Math.floor(n)), c = {};
    DENOM.forEach(function (d) { c[d[0]] = Math.floor(left / d[0]); left -= c[d[0]] * d[0]; });
    for (var guard = 0; guard < 80; guard++) {
      var tot = 0; DENOM.forEach(function (d) { tot += c[d[0]]; }); if (tot >= 30) break;
      var moved = false;
      for (var i = 0; i < DENOM.length - 1 && !moved; i++) {
        var d = DENOM[i][0], dn = DENOM[i + 1][0], r = d / dn;
        if (c[d] > 0 && c[dn] + r <= 12 && tot - 1 + r <= 34) { c[d]--; c[dn] += r; moved = true; }
      }
      if (!moved) break;
    }
    return c;
  }
  function chipStacksHtml(n, prevN) {
    var c = breakdown(n), prev = prevN != null ? breakdown(prevN) : {};
    var stacks = DENOM.filter(function (d) { return c[d[0]] > 0; });
    if (!stacks.length) return '<div class="hint" style="align-self:center">Pick an amount</div>';
    return stacks.map(function (d) {
      var cnt = c[d[0]], shown = Math.min(12, cnt), had = Math.min(12, prev[d[0]] || 0), h = '';
      for (var i = 0; i < shown; i++) h += '<div class="pchip' + (i >= had ? ' pop' : '') + '" style="--c:' + d[1] + ';animation-delay:' + Math.max(0, i - had) * 0.04 + 's"></div>';
      return '<div class="cstack">' + h + '<div class="lbl">' + (cnt > 1 ? cnt + ' × ' : '') + d[2] + '</div></div>';
    }).join('');
  }
  // Chips fly in an arc from one element to another (buying: tray → your chip counter).
  function chipFly(fromEl, toEl, count, done) {
    if (reduce || !fromEl || !toEl) { if (done) done(); return; }
    var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect(), n = Math.max(4, Math.min(16, count)), landed = 0;
    for (var i = 0; i < n; i++) (function (i) {
      var el = document.createElement('div'); el.className = 'cfly'; el.style.setProperty('--c', DENOM[i % DENOM.length][1]); document.body.appendChild(el);
      var sx = a.left + a.width * (.25 + Math.random() * .5) - 17, sy = a.top + a.height * (.35 + Math.random() * .4) - 17, ex = b.left + b.width / 2 - 17, ey = b.top + b.height / 2 - 17;
      var lift = 120 + Math.random() * 90, dur = 650 + Math.random() * 250, t0 = performance.now() + i * 45, spin = (Math.random() - .5) * 900;
      (function f(now) {
        var k = Math.max(0, Math.min(1, (now - t0) / dur)), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        el.style.transform = 'translate(' + (sx + (ex - sx) * e) + 'px,' + (sy + (ey - sy) * e - Math.sin(k * Math.PI) * lift) + 'px) rotate(' + spin * k + 'deg) scale(' + (1 - .45 * k) + ')';
        if (k < 1) return requestAnimationFrame(f);
        el.remove(); sfx('chip'); if (++landed === n) { toEl.classList.remove('bump'); void toEl.offsetWidth; toEl.classList.add('bump'); if (done) done(); }
      })(performance.now());
    })(i);
  }
  SC.chipStacksHtml = chipStacksHtml; SC.chipFly = chipFly;

  // ---------------------------------------------------------------- shell: a normal casino popup
  var root = document.createElement('div'); root.id = 'vip'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.innerHTML = '<div class="pcard-wrap"><div class="phead"><div class="pico" id="vIco">🎰</div><div class="grow"><h2 id="vTitle">VIP</h2><div class="sub" id="vSub"></div></div>' +
    '<div class="pbal" id="vBal">♣ 0</div><button class="pclose" id="vClose" aria-label="Close">✕</button></div><div class="pbody" id="vStage"></div></div>';
  document.body.appendChild(root);
  var fx = document.createElement('canvas'); fx.className = 'vfx'; root.appendChild(fx);
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('vStage');
  $('vClose').onclick = close;
  root.addEventListener('mousedown', function (e) { if (e.target === root) close(); });
  window.addEventListener('keydown', function (e) { if (!V.open) return; if (e.key === 'Escape') { e.preventDefault(); close(); } e.stopPropagation(); }, true);

  var VIEWS = {
    slots: ['🎰', 'VIP Slots', 'Three crowns win the chip jackpot'], bj: ['🃏', 'VIP Blackjack', 'Dealer hits soft 17 · blackjack pays 6 to 5'],
    crash: ['🚀', 'VIP Crash', 'Cash out before it blows'], roulette: ['🎡', 'VIP Roulette', 'Double zero wheel'],
    dice: ['🎲', 'VIP Dice', 'Pick your odds'], limbo: ['🎯', 'VIP Limbo', 'Pick a target, then roll'], hilo: ['🃏', 'VIP Hi-Lo', 'Higher or lower? Climb and cash out'], tower: ['🗼', 'VIP Tower', 'Pick safe doors to climb 8 floors'], wheel: ['🎯', 'VIP Wheel', 'One spin, up to ×7'], plinko: ['🔻', 'VIP Plinko', 'Up to ×70 on the edges'],
    chips: ['♣', 'Chip Cashier', 'Poker Chips for the card tables'],
    rich: ['👑', 'Chip Rich List', 'Who holds the most Poker Chips'], shop: ['🎩', 'VIP Tags', 'Name tags you can only buy with chips']
  };
  function inRoom() { try { return !!(SC.inVipRoom && SC.inVipRoom()); } catch (e) { return false; } }
  function open(tab) {
    if (SC.vipOk && !SC.vipOk()) { passModal(); return; }
    if (!inRoom()) { toast('🎩 Walk into the VIP Lounge to play. It’s east of the Shop.'); return; }
    if (SC.closePanel) try { SC.closePanel(); } catch (e) {}
    V.open = true; V.tab = tab || 'slots'; root.classList.add('open'); sfx('open');
    stage.innerHTML = '<div class="hint">Loading…</div>';
    refresh().then(function () { show(V.tab); });
  }
  function close() { V.open = false; root.classList.remove('open'); stopCrashLoop(); sfx('close'); }
  SC.openVip = open;

  function refresh() {
    return api('vip/state').then(function (d) {
      if (!d || d.error) { if (d && d.message) toast(d.message); return; }
      V.state = d; V.price = d.price; V.chipPrice = d.chipPrice || 500; setBal(d);
    });
  }
  function setBal(d) {
    if (d.jackpot != null) V.jackpot = d.jackpot; if (d.chips != null) V.chips = d.chips;
    if (d.profile) SC.setProfile(d.profile);
    paintBal();
    var jp = $('vJpN'); if (jp) tweenNum(jp, V.jackpot);
  }
  function paintBal() {
    var p = SC.state.profile || {};
    $('vBal').textContent = V.tab === 'chips' ? '♣ ' + fmt(V.chips) + ' · 📜 ' + fmt(p.coins || 0) : '♣ ' + fmt(V.chips);
    var ch = $('chipHud'); if (ch) ch.textContent = fmt(V.chips);
  }
  function tweenNum(el, to, fmtFn) {
    var from = Number(el.dataset.v || to); el.dataset.v = to; fmtFn = fmtFn || function (x) { return fmt(Math.floor(x)); };
    if (reduce || from === to) { el.textContent = fmtFn(to); return; }
    var t0 = performance.now();
    (function tk() { var k = Math.min(1, (performance.now() - t0) / 700), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtFn(from + (to - from) * e); if (k < 1) requestAnimationFrame(tk); })();
  }
  function show(tab) {
    stopCrashLoop(); V.tab = tab; var v = VIEWS[tab] || VIEWS.slots;
    $('vIco').textContent = v[0]; $('vTitle').textContent = v[1]; $('vSub').textContent = v[2]; paintBal();
    stage.innerHTML = ''; stage.scrollTop = 0;
    ({ slots: viewSlots, bj: viewBj, crash: viewCrash, roulette: viewRoul, dice: viewDice, limbo: viewLimbo, hilo: viewHilo, tower: viewTower, wheel: viewWheel, plinko: viewPlinko, exchange: viewChips, chips: viewChips, rich: viewRich, shop: viewShop })[tab]();
  }
  function add(html) { var d = document.createElement('div'); d.innerHTML = html; stage.appendChild(d); return d; }
  function fail(d) { toast(d.message || (SC.errMsg ? SC.errMsg(d.error) : d.error)); }

  var CHIPS = [[1, '#5c7cfa'], [5, '#d81b3f'], [25, '#14803f'], [100, '#1b1636'], [500, '#7b2cbf']];
  function betBar(host, extra) {
    var w = document.createElement('div'); w.className = 'vbet';
    w.innerHTML = '<label for="vBetIn" style="color:var(--mut);font-size:13px">Bet (chips)</label><input id="vBetIn" type="number" min="1" inputmode="numeric" value="' + V.bet + '">' +
      CHIPS.map(function (c) { return '<button class="vchip" style="background:' + c[1] + '" data-c="' + c[0] + '" aria-label="Add ' + c[0] + '">+' + c[0] + '</button>'; }).join('') +
      '<button class="btn small dark" data-m="half">½</button><button class="btn small dark" data-m="x2">×2</button><button class="btn small dark" data-m="max">Max</button>' + (extra || '');
    host.appendChild(w);
    var inp = w.querySelector('#vBetIn');
    inp.oninput = function () { V.bet = Math.max(1, Math.floor(+inp.value || 1)); };
    w.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { V.bet = Math.max(1, (+inp.value || 0) + +b.dataset.c); inp.value = V.bet; sfx('chip'); }; });
    w.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { var m = b.dataset.m, v = +inp.value || 1; V.bet = Math.max(1, m === 'half' ? Math.floor(v / 2) : m === 'x2' ? v * 2 : V.chips); inp.value = V.bet; sfx('chip'); }; });
    return w;
  }
  function betVal() { var i = $('vBetIn'); return Math.max(1, Math.floor(+(i && i.value) || V.bet || 1)); }
  function msg(el, text, cls) { if (!el) return; el.className = 'vmsg ' + (cls || ''); el.textContent = text; }
  function winMsg(el, d, label) {
    if (d.win > 0 && d.win > d.bet) { msg(el, (label ? label + ' · ' : '') + '+' + fmt(d.win - d.bet) + ' chips', 'win'); sfx(d.win >= d.bet * 10 ? 'bigwin' : 'win'); burst(d.win >= d.bet * 10 ? 140 : 40); }
    else if (d.win > 0) msg(el, (label ? label + ' · ' : '') + 'Got ' + fmt(d.win) + ' back', 'push');
    else { msg(el, (label ? label + ' · ' : '') + '−' + fmt(d.bet) + ' chips', 'lose'); sfx('lose'); }
  }

  var parts = [], fxRun = false;
  function burst(n) {
    if (reduce) return; var dpr = devicePixelRatio || 1; fx.width = innerWidth * dpr; fx.height = innerHeight * dpr;
    var x = innerWidth / 2 * dpr, y = innerHeight / 2 * dpr;
    for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, s = (4 + Math.random() * 10) * dpr; parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 8 * dpr, r: (6 + Math.random() * 7) * dpr, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, life: 1 }); }
    if (!fxRun) { fxRun = true; requestAnimationFrame(fxTick); }
  }
  function fxTick() {
    var c = fx.getContext('2d'), dpr = devicePixelRatio || 1; c.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(function (p) { return p.life > 0 && p.y < fx.height + 40; });
    parts.forEach(function (p) { p.vy += .45 * dpr; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .008; c.save(); c.translate(p.x, p.y); c.scale(Math.abs(Math.cos(p.rot)) + .15, 1); c.globalAlpha = Math.min(1, p.life * 2); c.fillStyle = '#ffd166'; c.strokeStyle = '#b07b00'; c.lineWidth = 2 * dpr; c.beginPath(); c.arc(0, 0, p.r, 0, 7); c.fill(); c.stroke(); c.restore(); });
    if (parts.length) requestAnimationFrame(fxTick); else { fxRun = false; c.clearRect(0, 0, fx.width, fx.height); }
  }

  // ---------------------------------------------------------------- VIP Slots
  var SYMS = ['🍒', '🍋', '🔔', '🍀', '7️⃣', '💎', '👑'];
  function viewSlots() {
    var st = V.state || {}, last = st.jpLast;
    add('<div class="vjp"><div class="l">♣ CHIP JACKPOT</div><div class="n" id="vJpN" data-v="' + V.jackpot + '">' + fmt(Math.floor(V.jackpot)) + '</div><div class="w">' + (last ? 'Last won by ' + esc(last.nick) + ' for ' + fmt(last.amount) + ' chips' : 'Nobody has hit it yet') + '</div></div>' +
      '<div class="vmachine"><div class="vreels">' + [0, 1, 2].map(function (i) { return '<div class="vreel"><div class="vstrip" id="vStrip' + i + '"></div></div>'; }).join('') + '<div class="vpay" id="vPay"></div></div></div>');
    betBar(stage);
    add('<div class="vrow"><button class="btn gold" id="vSpin">Spin</button></div><div class="vmsg" id="vSlMsg"></div>');
    add('<div class="vptable">' + (st.slots || []).map(function (s) { return '<div><span>' + s.sym + s.sym + s.sym + '</span><b>' + (s.pay ? s.pay + '×' : 'JACKPOT') + '</b></div>'; }).join('') + '<div><span>🍒🍒 any</span><b>' + (st.twoCherry || 1.5) + '×</b></div></div>');
    for (var i = 0; i < 3; i++) fillStrip(i, [rs(), SYMS[i + 2], rs()]);
    $('vSpin').onclick = spinSlots;
  }
  function rs() { return SYMS[Math.floor(Math.random() * SYMS.length)]; }
  function fillStrip(i, list) { var strip = $('vStrip' + i); strip.style.transition = 'none'; strip.style.transform = 'translateY(0)'; strip.innerHTML = list.map(function (s) { return '<div class="vsym">' + s + '</div>'; }).join(''); }
  function spinSlots() {
    if (V.busy) return; var bet = betVal(); V.busy = true; $('vSpin').disabled = true; $('vPay').classList.remove('hit'); msg($('vSlMsg'), '');
    api('vip/slots', { bet: bet }).then(function (d) {
      if (d.error) { V.busy = false; $('vSpin').disabled = false; fail(d); return; }
      var sym = stage.querySelector('.vsym'), h = sym ? sym.getBoundingClientRect().height : 80, done = 0;
      for (var i = 0; i < 3; i++) (function (i) {
        var strip = $('vStrip' + i), vis = Array.prototype.map.call(strip.children, function (e) { return e.textContent; }).slice(-3);
        strip.innerHTML = vis.concat(Array.apply(null, Array(18 + i * 7)).map(rs), [rs(), d.reels[i], rs()]).map(function (s) { return '<div class="vsym">' + s + '</div>'; }).join('');
        var n = strip.children.length; strip.style.transition = 'none'; strip.style.transform = 'translateY(0)'; void strip.offsetHeight;
        var dur = reduce ? 0 : 1.1 + i * 0.45;
        strip.style.transition = 'transform ' + dur + 's cubic-bezier(.12,.75,.25,1.04)'; strip.style.transform = 'translateY(' + (-(n - 3) * h) + 'px)';
        if (!reduce) { var tick = setInterval(function () { sfx('tick'); }, 95); setTimeout(function () { clearInterval(tick); }, dur * 1000 - 150); }
        setTimeout(function () { sfx('reel'); if (++done === 3) slotsDone(d); }, dur * 1000);
      })(i);
    });
  }
  function slotsDone(d) {
    V.busy = false; $('vSpin').disabled = false; setBal(d);
    if (d.jackpotWon) { $('vPay').classList.add('hit'); msg($('vSlMsg'), '👑 JACKPOT! +' + fmt(d.win) + ' chips', 'win'); sfx('jackpot'); burst(220); return; }
    if (d.win > 0) $('vPay').classList.add('hit');
    winMsg($('vSlMsg'), d, d.mult ? d.mult + '×' : '');
  }

  // ---------------------------------------------------------------- cards
  var RANK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
  function cardHtml(c, i, isNew) {
    if (c.hidden) return '<div class="vcard down' + (isNew ? ' in' : '') + '" style="animation-delay:' + i * 0.18 + 's"><div class="f"></div><div class="b"></div></div>';
    var r = RANK[c.n] || c.n, red = c.s === '♥' || c.s === '♦';
    return '<div class="vcard' + (isNew ? ' in' : '') + '" style="animation-delay:' + i * 0.18 + 's"><div class="f' + (red ? ' red' : '') + '"><div class="c1">' + r + '<br>' + c.s + '</div><div class="pip">' + c.s + '</div></div><div class="b"></div></div>';
  }
  function paintHand(el, cards, prev) {
    prev = prev || []; var had = el.children.length;
    if (had && had <= cards.length && prev.length === had) {
      for (var i = 0; i < had; i++) if (prev[i] && prev[i].hidden && !cards[i].hidden) { var f = document.createElement('div'); f.innerHTML = cardHtml(cards[i], 0, false); var nc = f.firstChild; nc.classList.add('down'); el.replaceChild(nc, el.children[i]); void nc.offsetWidth; nc.classList.remove('down'); sfx('card'); }
      for (var j = had; j < cards.length; j++) { var t = document.createElement('div'); t.innerHTML = cardHtml(cards[j], j - had, true); el.appendChild(t.firstChild); }
    } else el.innerHTML = cards.map(function (c, i) { return cardHtml(c, i, true); }).join('');
    for (var k = had; k < cards.length; k++) (function (k) { setTimeout(function () { sfx('card'); }, (k - had) * 180); })(k);
  }

  // ---------------------------------------------------------------- VIP Blackjack
  var bjPrev = null;
  function viewBj() {
    add('<div class="vtable"><div class="vhlab">Dealer <b id="vDv">–</b></div><div class="vhand" id="vDh"></div><div class="arc">BLACKJACK PAYS 6 TO 5 · DEALER HITS SOFT 17</div><div class="vhand" id="vPh"></div><div class="vhlab">You <b id="vPv">–</b></div><div class="vbanner" id="vBjB"></div></div>');
    V.bjCtl = add(''); bjPrev = null;
    var g = V.state && V.state.bj; if (g && !g.done) bjPaint(g, true); else bjIdle();
  }
  function bjIdle() {
    var ctl = V.bjCtl; ctl.innerHTML = ''; betBar(ctl);
    var row = document.createElement('div'); row.className = 'vrow'; row.innerHTML = '<button class="btn gold" id="vDeal">Deal</button>'; ctl.appendChild(row);
    $('vDeal').onclick = function () {
      this.disabled = true; $('vBjB').className = 'vbanner'; $('vDh').innerHTML = ''; $('vPh').innerHTML = ''; bjPrev = null;
      api('vip/bj/start', { bet: betVal() }).then(function (d) { if (d.error) { $('vDeal').disabled = false; fail(d); if (d.bj) bjPaint(d.bj); return; } setBal(d); bjPaint(d.bj); });
    };
  }
  function bjPaint(g, fresh) {
    paintHand($('vDh'), g.dealer, fresh ? null : bjPrev && bjPrev.dealer); paintHand($('vPh'), g.player, fresh ? null : bjPrev && bjPrev.player);
    bjPrev = g; $('vDv').textContent = g.dv; $('vPv').textContent = g.pv;
    var ctl = V.bjCtl;
    if (!g.done) {
      ctl.innerHTML = '<div class="vrow"><button class="btn green" data-a="hit">Hit</button><button class="btn gold" data-a="stand">Stand</button>' + (g.canDouble ? '<button class="btn dark" data-a="double">Double (' + fmt(g.bet) + ')</button>' : '') + '</div><div class="vpick">Bet: <b>' + fmt(g.bet) + ' chips</b></div>';
      ctl.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { ctl.querySelectorAll('button').forEach(function (x) { x.disabled = true; }); api('vip/bj/' + b.dataset.a, {}).then(function (d) { if (d.error) { fail(d); bjPaint(bjPrev); return; } setBal(d); bjPaint(d.bj); }); }; });
      return;
    }
    var T = { blackjack: ['BLACKJACK!', 'win'], win: ['YOU WIN', 'win'], push: ['PUSH', 'push'], lose: ['DEALER WINS', 'lose'], bust: ['BUST', 'lose'] }[g.result] || ['', ''];
    setTimeout(function () {
      var b = $('vBjB'); if (!b) return; b.textContent = T[0] + (g.win > g.bet ? '  +' + fmt(g.win - g.bet) : ''); b.className = 'vbanner show' + (T[1] === 'lose' ? ' lose' : '');
      if (T[1] === 'win') { sfx(g.result === 'blackjack' ? 'bigwin' : 'win'); burst(g.result === 'blackjack' ? 110 : 45); } else if (T[1] === 'lose') sfx('lose');
      bjIdle();
    }, reduce ? 0 : 700);
  }

  // ---------------------------------------------------------------- VIP Crash
  var CR = { loop: 0, poll: 0, g: null, hist: [] };
  function viewCrash() {
    add('<div class="vcrash"><canvas id="vCrC"></canvas><div class="vcm" id="vCrM">1.00×<small>Place a bet to launch</small></div></div><div class="vhist" id="vCrH"></div>');
    CR.ctl = add(''); paintHist(); drawCrash(1, 0, false);
    var st = V.state && V.state.crash;
    if (st) { CR.g = { bet: st.bet, k: st.k, t0: performance.now() - (Date.now() - st.startTime) }; crashFlying(); } else crashIdle();
  }
  function crashIdle() {
    var ctl = CR.ctl; ctl.innerHTML = '';
    betBar(ctl, '<label for="vAuto" style="color:var(--mut);font-size:13px;margin-left:6px">Auto cash out</label><input id="vAuto" type="number" step="0.1" min="0" placeholder="off" style="width:90px">');
    var row = document.createElement('div'); row.className = 'vrow'; row.innerHTML = '<button class="btn gold" id="vLaunch">Launch 🚀</button>'; ctl.appendChild(row);
    $('vLaunch').onclick = function () {
      this.disabled = true;
      api('vip/crash/start', { bet: betVal(), auto: +$('vAuto').value || 0 }).then(function (d) {
        if (d.error) { $('vLaunch').disabled = false; fail(d); return; }
        setBal(d); sfx('launch'); CR.g = { bet: d.bet, k: d.k, t0: performance.now(), auto: d.auto }; crashFlying();
      });
    };
  }
  function crashFlying() {
    var g = CR.g;
    CR.ctl.innerHTML = '<div class="vrow"><button class="btn green" id="vCash">Cash out</button></div><div class="vpick">Bet: <b>' + fmt(g.bet) + ' chips</b>' + (g.auto ? ' · auto cash out at <b>' + g.auto + '×</b>' : '') + '</div>';
    $('vCash').onclick = function () { this.disabled = true; api('vip/crash/cashout', { mult: mult() }).then(crashEnd); };
    stopCrashLoop();
    (function frame() { if (!CR.g || CR.g.over) return; var m = mult(); drawCrash(m, performance.now() - g.t0, false); var b = $('vCash'); if (b && !b.disabled) b.textContent = 'Cash out ' + fmt(Math.floor(g.bet * m)); CR.loop = requestAnimationFrame(frame); })();
    CR.poll = setInterval(function () { api('vip/crash/state').then(function (d) { if (d && d.done) crashEnd(d); }); }, 300);
  }
  function mult() { var g = CR.g; return Math.max(1, Math.floor(Math.exp(g.k * (performance.now() - g.t0)) * 100) / 100); }
  function crashEnd(d) {
    var g = CR.g; if (!g || g.over) return; if (d.error) { fail(d); return; }
    g.over = true; stopCrashLoop(); setBal(d);
    var el = $('vCrM'); if (!el) return;
    if (d.cashed) { drawCrash(d.cashed, Math.log(d.cashed) / g.k, false, d.cashed); el.className = 'vcm'; el.innerHTML = '+' + fmt(d.win - g.bet) + '<small>Cashed out at ' + d.cashed.toFixed(2) + '× · it crashed at ' + d.point.toFixed(2) + '×</small>'; sfx('cash'); burst(d.cashed >= 5 ? 110 : 40); }
    else { drawCrash(d.point, Math.log(d.point) / g.k, true); el.className = 'vcm bust'; el.innerHTML = 'CRASHED ' + d.point.toFixed(2) + '×<small>' + (d.late ? 'Too late! ' : '') + '−' + fmt(g.bet) + ' chips</small>'; sfx('boom'); }
    CR.hist.unshift(d.point); CR.hist.length = Math.min(CR.hist.length, 14); paintHist();
    CR.g = null; setTimeout(function () { if (V.tab === 'crash' && !CR.g) crashIdle(); }, 600);
  }
  function stopCrashLoop() { cancelAnimationFrame(CR.loop); clearInterval(CR.poll); CR.poll = 0; }
  function paintHist() { var h = $('vCrH'); if (h) h.innerHTML = CR.hist.map(function (p) { return '<span class="' + (p >= 2 ? 'g' : '') + '">' + p.toFixed(2) + '×</span>'; }).join(''); }
  function drawCrash(m, el, bust, cashAt) {
    var cv = $('vCrC'); if (!cv) return; var r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    var c = cv.getContext('2d'), W = cv.width, H = cv.height, k = (CR.g && CR.g.k) || 0.00014; c.clearRect(0, 0, W, H);
    var tMax = Math.max(el, 7000), top = Math.max(2, m * 1.2), pad = 28 * dpr;
    var X = function (t) { return pad + (t / tMax) * (W - pad * 2); }, Y = function (v) { return H - pad - ((v - 1) / (top - 1)) * (H - pad * 2.2); };
    c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1; c.fillStyle = 'rgba(243,241,255,.45)'; c.font = (11 * dpr) + 'px Fredoka,sans-serif';
    var step = top > 20 ? 5 : top > 6 ? 1 : top > 3 ? .5 : .25;
    for (var v = 1; v <= top; v += step) { var y = Y(v); c.beginPath(); c.moveTo(pad, y); c.lineTo(W - pad / 2, y); c.stroke(); c.fillText(v.toFixed(v % 1 ? 2 : 0) + '×', 4 * dpr, y + 4 * dpr); }
    var col = bust ? '#ff5c6c' : '#ffd166';
    c.beginPath(); c.moveTo(X(0), Y(1)); for (var i = 1; i <= 80; i++) { var tt = el * i / 80; c.lineTo(X(tt), Y(Math.exp(k * tt))); }
    c.lineWidth = 5 * dpr; c.strokeStyle = col; c.stroke();
    c.lineTo(X(el), H - pad); c.lineTo(X(0), H - pad); c.closePath(); c.fillStyle = bust ? 'rgba(255,92,108,.22)' : 'rgba(255,209,102,.2)'; c.fill();
    if (cashAt) { var ct = Math.log(cashAt) / k; c.fillStyle = '#2bd576'; c.beginPath(); c.arc(X(ct), Y(cashAt), 7 * dpr, 0, 7); c.fill(); }
    c.font = (28 * dpr) + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(bust ? '💥' : '🚀', X(el), Y(m) - 6 * dpr); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    var big = $('vCrM'); if (big && !bust && !cashAt && CR.g && !CR.g.over) { big.className = 'vcm'; big.innerHTML = m.toFixed(2) + '×<small>' + fmt(Math.floor(CR.g.bet * m)) + ' chips if you cash out now</small>'; }
  }

  // ---------------------------------------------------------------- VIP Roulette (0 and 00)
  var ORDER = [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2];
  var REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  var RL = { ang: 0, ball: 0, choice: 'red', spinning: false, last: [] };
  var CHOICE_NAME = { red: 'Red (2×)', black: 'Black (2×)', even: 'Even (2×)', odd: 'Odd (2×)', low: '1 to 18 (2×)', high: '19 to 36 (2×)', d1: '1st 12 (3×)', d2: '2nd 12 (3×)', d3: '3rd 12 (3×)', n00: 'Double zero (36×)' };
  var pcol = function (n) { return n === 0 || n === '00' ? '#14803f' : REDS.indexOf(n) >= 0 ? '#d81b3f' : '#1b1636'; };
  function viewRoul() {
    var cells = '<button class="z" data-c="n0">0</button><button class="z" data-c="n00">00</button>';
    for (var row = 0; row < 3; row++) for (var cI = 0; cI < 12; cI++) { var n = cI * 3 + (3 - row); cells += '<button class="' + (REDS.indexOf(n) >= 0 ? 'r' : 'k') + '" data-c="n' + n + '">' + n + '</button>'; }
    cells += '<button class="o" data-c="d1">1st 12</button><button class="o" data-c="d2">2nd 12</button><button class="o" data-c="d3">3rd 12</button>';
    cells += '<button class="o2" data-c="low">1–18</button><button class="o2" data-c="even">Even</button><button class="o2" data-c="red" style="background:#d81b3f">Red</button><button class="o2" data-c="black" style="background:#1b1636">Black</button><button class="o2" data-c="odd">Odd</button><button class="o2" data-c="high">19–36</button>';
    add('<div class="vroul"><div class="vwheel"><canvas id="vWh" width="560" height="560"></canvas></div><div><div class="vboard" id="vBoard">' + cells + '</div><div class="vpick" id="vPick"></div><div class="vhist" id="vRlH"></div></div></div>');
    betBar(stage);
    add('<div class="vrow"><button class="btn gold" id="vRSpin">Spin the wheel</button></div><div class="vmsg" id="vRlMsg"></div>');
    stage.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { if (RL.spinning) return; RL.choice = b.dataset.c; sfx('chip'); markPick(); }; });
    markPick(); drawWheel(); paintRlHist();
    $('vRSpin').onclick = spinRoul;
  }
  function markPick() {
    stage.querySelectorAll('#vBoard [data-c]').forEach(function (b) { b.classList.toggle('sel', b.dataset.c === RL.choice); });
    var p = $('vPick'); if (p) p.innerHTML = 'Your bet: <b>' + (CHOICE_NAME[RL.choice] || ('Number ' + RL.choice.slice(1) + ' (36×)')) + '</b>';
  }
  function paintRlHist() { var h = $('vRlH'); if (h) h.innerHTML = RL.last.map(function (n) { return '<span style="background:' + pcol(n) + ';color:#fff">' + n + '</span>'; }).join(''); }
  function drawWheel() {
    var cv = $('vWh'); if (!cv) return; var c = cv.getContext('2d'), W = cv.width, R = W / 2, seg = Math.PI * 2 / 38;
    c.clearRect(0, 0, W, W); c.save(); c.translate(R, R);
    c.fillStyle = '#120e2e'; c.beginPath(); c.arc(0, 0, R - 2, 0, 7); c.fill();
    c.fillStyle = '#4a3aa8'; c.beginPath(); c.arc(0, 0, R - 10, 0, 7); c.fill();
    c.save(); c.rotate(RL.ang);
    for (var i = 0; i < 38; i++) {
      var n = ORDER[i], a0 = i * seg - Math.PI / 2 - seg / 2;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * .86, a0, a0 + seg); c.closePath(); c.fillStyle = pcol(n); c.fill(); c.strokeStyle = '#120e2e'; c.lineWidth = 2; c.stroke();
      c.save(); c.rotate(a0 + seg / 2); c.translate(R * .76, 0); c.rotate(Math.PI / 2); c.fillStyle = '#fff'; c.font = '700 19px Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 0, 0); c.restore();
    }
    c.fillStyle = '#2c2468'; c.beginPath(); c.arc(0, 0, R * .6, 0, 7); c.fill(); c.strokeStyle = '#120e2e'; c.lineWidth = 4; c.stroke();
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(0, 0, R * .2, 0, 7); c.fill(); c.stroke();
    for (var s = 0; s < 4; s++) { c.save(); c.rotate(s * Math.PI / 2); c.fillStyle = '#ffd166'; c.fillRect(-5, -R * .42, 10, R * .84); c.restore(); }
    c.restore();
    var br = RL.ballR || R * .67;
    c.save(); c.rotate(RL.ball); c.translate(0, -br); c.fillStyle = '#fff'; c.strokeStyle = '#120e2e'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill(); c.stroke(); c.restore();
    c.restore();
  }
  function spinRoul() {
    if (RL.spinning) return; RL.spinning = true; $('vRSpin').disabled = true; msg($('vRlMsg'), '');
    stage.querySelectorAll('#vBoard .hit').forEach(function (b) { b.classList.remove('hit'); });
    api('vip/roulette', { bet: betVal(), choice: RL.choice }).then(function (d) {
      if (d.error) { RL.spinning = false; $('vRSpin').disabled = false; fail(d); return; }
      sfx('reel');
      var seg = Math.PI * 2 / 38, idx = ORDER.indexOf(d.n === '00' ? '00' : +d.n), R = 280;
      var a0 = RL.ang, b0 = RL.ball, dur = reduce ? 10 : 5000, t0 = performance.now(), wheelEnd = a0 + Math.PI * 4.4 + Math.random() * 2;
      var ballEnd = wheelEnd + idx * seg; while (ballEnd > b0 - Math.PI * 8) ballEnd -= Math.PI * 2;
      var lastTick = 0;
      (function frame(now) {
        var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3.2);
        RL.ang = a0 + (wheelEnd - a0) * e; RL.ball = b0 + (ballEnd - b0) * (1 - Math.pow(1 - k, 2.6));
        RL.ballR = R * (k < .6 ? .9 : .9 - .23 * Math.min(1, (k - .6) / .3));
        drawWheel(); if (k > .55 && now - lastTick > 70 + k * 220) { lastTick = now; sfx('tick'); }
        if (k < 1) return requestAnimationFrame(frame);
        RL.ang = wheelEnd % (Math.PI * 2); RL.ball = (wheelEnd + idx * seg) % (Math.PI * 2); drawWheel();
        RL.spinning = false; $('vRSpin').disabled = false; setBal(d);
        RL.last.unshift(d.n); RL.last.length = Math.min(RL.last.length, 12); paintRlHist();
        var cell = stage.querySelector('#vBoard [data-c="n' + d.n + '"]'); if (cell) cell.classList.add('hit');
        winMsg($('vRlMsg'), d, d.n + ' ' + d.color.toUpperCase());
      })(t0);
    });
  }

  // ---------------------------------------------------------------- VIP Dice
  function viewDice() {
    var ch = V.diceChance || 50;
    add('<div class="vbox"><div class="dnum" id="dNum">00.00</div><div class="dbar"><i id="dFill" style="width:' + ch + '%"></i><em id="dMark" style="left:50%"></em></div>' +
      '<input type="range" id="dRange" min="2" max="90" value="' + ch + '" aria-label="Chance to win">' +
      '<div class="dstats" style="margin-top:10px"><div><b id="dCh">' + ch + '%</b><span>chance to win</span></div><div><b id="dMu">×' + (Math.floor(90 / ch * 100) / 100) + '</b><span>payout</span></div><div><b id="dUn">under ' + ch + '</b><span>roll needed</span></div></div></div>');
    betBar(stage);
    add('<div class="vrow"><button class="btn gold" id="dGo">Roll</button></div><div class="vmsg" id="dMsg"></div><div class="hint">Roll a number from 0 to 99.99. Land under your number to win. Riskier odds pay more.</div>');
    var R = $('dRange');
    R.oninput = function () { var c = +R.value; V.diceChance = c; $('dFill').style.width = c + '%'; $('dCh').textContent = c + '%'; $('dMu').textContent = '×' + (Math.floor(90 / c * 100) / 100); $('dUn').textContent = 'under ' + c; };
    $('dGo').onclick = function () {
      var b = this; b.disabled = true; msg($('dMsg'), '');
      api('vip/dice', { bet: betVal(), chance: +R.value }).then(function (d) {
        if (d.error) { b.disabled = false; fail(d); return; }
        var el = $('dNum'), t0 = performance.now(), dur = reduce ? 0 : 700; el.className = 'dnum'; sfx('reel');
        (function tk() { var k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1; el.textContent = (k < 1 ? Math.random() * 100 : d.roll).toFixed(2); if (k < 1) return requestAnimationFrame(tk);
          $('dMark').style.left = Math.min(99.5, d.roll) + '%'; el.className = 'dnum ' + (d.won ? 'w' : 'l'); b.disabled = false; setBal(d); winMsg($('dMsg'), d, 'Rolled ' + d.roll.toFixed(2)); })();
      });
    };
  }

  // ---------------------------------------------------------------- VIP Limbo
  function viewLimbo() {
    var tg = V.limboT || 2;
    add('<div class="vbox"><div class="lnum" id="lNum">1.00×</div><div class="lgo"><span style="color:var(--mut)">Target</span><input id="lT" type="number" min="1.01" max="1000" step="0.01" value="' + tg + '" aria-label="Target multiplier"><span style="color:var(--mut)" id="lCh"></span></div><div class="lhist" id="lHist"></div></div>');
    betBar(stage);
    add('<div class="vrow"><button class="btn gold" id="lGo">Roll</button></div><div class="vmsg" id="lMsg"></div><div class="hint">The roll lands somewhere from 1.00× up. Land on or above your target and you win your bet times the target. Higher targets are rarer.</div>');
    var T = $('lT'), hist = V.limboHist || (V.limboHist = []);
    function paintCh() { var t = Math.max(1.01, Math.min(1000, +T.value || 2)); V.limboT = t; $('lCh').textContent = (96 / t).toFixed(2) + '% chance'; }
    function paintHist() { $('lHist').innerHTML = hist.map(function (h) { return '<i style="color:' + (h.w ? '#2bd576' : '#ff5470') + '">' + h.r.toFixed(2) + '×</i>'; }).join(''); }
    T.oninput = paintCh; paintCh(); paintHist();
    $('lGo').onclick = function () {
      var b = this; b.disabled = true; msg($('lMsg'), '');
      api('vip/limbo', { bet: betVal(), target: +T.value }).then(function (d) {
        if (d.error) { b.disabled = false; fail(d); return; }
        var el = $('lNum'), t0 = performance.now(), dur = reduce ? 0 : 900, end = d.result; el.className = 'lnum'; sfx('reel');
        (function tk() { var k = dur ? Math.min(1, (performance.now() - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3), v = 1 + (Math.min(end, d.won ? end : Math.max(end, d.target * 0.98)) - 1) * e;
          el.textContent = (k < 1 ? Math.min(v, end) : end).toFixed(2) + '×'; if (k < 1) return requestAnimationFrame(tk);
          el.className = 'lnum ' + (d.won ? 'w' : 'l'); b.disabled = false; setBal(d); hist.unshift({ r: end, w: d.won }); hist.length = Math.min(hist.length, 10); paintHist(); winMsg($('lMsg'), d, 'Rolled ' + end.toFixed(2) + '×'); })();
      });
    };
  }
  // ---------------------------------------------------------------- VIP Hi-Lo
  var CARDN = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITC = ['♠', '♥', '♦', '♣'];
  function cardHtml(n, cls) { var su = SUITC[(n * 7 + (V.hiloSeed = (V.hiloSeed || 0) + 1)) % 4]; return '<div class="hcard ' + (cls || '') + (su === '♥' || su === '♦' ? ' red' : '') + '">' + CARDN[n] + su + '</div>'; }
  function viewHilo() {
    add('<div class="vbox"><div class="hcards" id="hNow"><div class="hint">Place a bet and start to draw your first card.</div></div><div class="lhist" id="hTrail"></div><div class="dstats" style="margin-top:10px"><div><b id="hMult">×1.00</b><span>your pot</span></div><div><b id="hWin">0</b><span>cash out now</span></div></div></div>');
    betBar(stage);
    add('<div class="vrow" id="hBtns"><button class="btn gold" id="hStart">Start</button></div><div class="vmsg" id="hMsg"></div><div class="hint">Guess if the next card is higher or lower. A tie counts as right. Each right guess grows the pot; one wrong guess loses it. Cash out whenever you like.</div>');
    $('hStart').onclick = startHilo;
  }
  function hiloButtons(d) {
    var o = d.odds || { hi: 1, lo: 1 };
    $('hBtns').innerHTML = '<button class="btn" id="hHi">⬆ Higher ×' + o.hi + '</button><button class="btn" id="hLo">⬇ Lower ×' + o.lo + '</button><button class="btn gold" id="hCash">' + (d.n ? 'Cash out' : 'Take bet back') + '</button>';
    $('hHi').onclick = function () { guessHilo('hi'); }; $('hLo').onclick = function () { guessHilo('lo'); }; $('hCash').onclick = cashHilo;
  }
  function hiloPaint(d) { $('hMult').textContent = '×' + (d.mult || 1).toFixed(2); $('hWin').textContent = fmt(Math.floor((d.bet || 0) * (d.mult || 1))); }
  function startHilo() {
    msg($('hMsg'), ''); api('vip/hilo/start', { bet: betVal() }).then(function (d) {
      if (d.error) { fail(d); return; } setBal(d); V.hiloTrail = (d.cards && d.cards.slice()) || [d.card]; sfx('card');
      if (d.resume) msg($('hMsg'), 'Your last round is still going. Pick up where you left off.');
      $('hNow').innerHTML = cardHtml(d.card); $('hTrail').innerHTML = V.hiloTrail.slice(0, -1).slice(-8).map(function (n) { return cardHtml(n, 'small'); }).join(''); hiloPaint(d); hiloButtons(d);
    });
  }
  function guessHilo(pick) {
    [].forEach.call($('hBtns').querySelectorAll('button'), function (b) { b.disabled = true; });
    api('vip/hilo/guess', { pick: pick }).then(function (d) {
      if (d.error) { fail(d); hiloButtons({ odds: { hi: 1, lo: 1 }, n: 1 }); return; }
      var prev = V.hiloTrail[V.hiloTrail.length - 1]; V.hiloTrail.push(d.card); sfx('card');
      $('hTrail').innerHTML = V.hiloTrail.slice(0, -1).slice(-8).map(function (n) { return cardHtml(n, 'small'); }).join('');
      $('hNow').innerHTML = cardHtml(d.card, d.right ? '' : 'bad');
      if (!d.right) { setBal(d); hiloPaint({ mult: 0, bet: 0 }); winMsg($('hMsg'), d, (pick === 'hi' ? 'Lower' : 'Higher') + ' than ' + CARDN[prev]); $('hBtns').innerHTML = '<button class="btn gold" id="hStart">Play again</button>'; $('hStart').onclick = startHilo; return; }
      hiloPaint(d);
      if (d.done) { setBal(d); winMsg($('hMsg'), d, 'Top of the ladder'); $('hBtns').innerHTML = '<button class="btn gold" id="hStart">Play again</button>'; $('hStart').onclick = startHilo; return; }
      sfx('win'); hiloButtons(d);
    });
  }
  function cashHilo() {
    api('vip/hilo/cashout', {}).then(function (d) {
      if (d.error) { fail(d); return; } setBal(d); if (d.refunded) msg($('hMsg'), 'Bet returned', 'push'); else winMsg($('hMsg'), d, 'Cashed out at ×' + d.mult.toFixed(2));
      $('hBtns').innerHTML = '<button class="btn gold" id="hStart">Play again</button>'; $('hStart').onclick = startHilo;
    });
  }
  // ---------------------------------------------------------------- VIP Tower
  var TMODE = { easy: [4, 1, 'Easy: 4 doors, 1 trap'], medium: [3, 1, 'Medium: 3 doors, 1 trap'], hard: [3, 2, 'Hard: 3 doors, 2 traps'] };
  function viewTower() {
    var mode = V.towerMode || 'medium';
    add('<div class="vrow" id="tModes" style="margin:0 0 10px">' + Object.keys(TMODE).map(function (k) { return '<button class="btn' + (k === mode ? ' gold' : '') + '" data-tm="' + k + '">' + k[0].toUpperCase() + k.slice(1) + '</button>'; }).join('') + '</div>');
    add('<div class="vbox"><div class="tower" id="tw"></div><div class="dstats" style="margin-top:12px"><div><b id="tMult">×1.00</b><span>your pot</span></div><div><b id="tWin">0</b><span>cash out now</span></div></div></div>');
    betBar(stage);
    add('<div class="vrow" id="tBtns"><button class="btn gold" id="tStart">Start climbing</button></div><div class="vmsg" id="tMsg"></div><div class="hint" id="tHint"></div>');
    function setMode(k) { mode = V.towerMode = k; [].forEach.call($('tModes').querySelectorAll('button'), function (b) { b.className = 'btn' + (b.dataset.tm === k ? ' gold' : ''); }); $('tHint').textContent = TMODE[k][2] + '. Each safe floor multiplies your pot by ×' + (Math.floor(0.96 / ((TMODE[k][0] - TMODE[k][1]) / TMODE[k][0]) * 100) / 100) + '. Reach the top or cash out any time.'; paintTower(null); }
    [].forEach.call($('tModes').querySelectorAll('button'), function (b) { b.onclick = function () { if (V.tw && !V.tw.done) return; setMode(b.dataset.tm); }; });
    $('tStart').onclick = startTower; setMode(mode);
  }
  function paintTower(st) {
    var mode = st ? st.mode : V.towerMode || 'medium', doors = TMODE[mode][0], step = Math.floor(0.96 / ((doors - TMODE[mode][1]) / doors) * 100) / 100, html = '';
    for (var f = 0; f < 8; f++) {
      var now = st && !st.done && st.floor === f, row = '<div class="tfl' + (now ? ' now' : '') + '"><em>×' + (Math.floor(Math.pow(step, f + 1) * 100) / 100) + '</em>';
      for (var d = 0; d < doors; d++) {
        var cls = '', lab = '🚪';
        if (st && st.picks && st.picks[f] === d) { cls = st.trapAt === f ? 'trap' : 'safe'; lab = st.trapAt === f ? '💀' : '💎'; }
        else if (st && st.all && st.all[f]) { if (st.all[f].indexOf(d) >= 0) { cls = 'ghost'; lab = '💀'; } else if (f >= (st.floor || 0)) { cls = 'ghost'; lab = '💎'; } }
        row += '<button data-f="' + f + '" data-d="' + d + '" class="' + cls + '"' + (now ? '' : ' disabled') + '>' + lab + '</button>';
      }
      html += row + '</div>';
    }
    $('tw').innerHTML = html;
    [].forEach.call($('tw').querySelectorAll('.tfl.now button'), function (b) { b.onclick = function () { pickTower(+b.dataset.d); }; });
  }
  function towerPot(st) { $('tMult').textContent = '×' + (st.mult || 1).toFixed(2); $('tWin').textContent = fmt(Math.floor((st.bet || 0) * (st.floor ? st.mult : 0))); }
  function startTower() {
    msg($('tMsg'), ''); api('vip/tower/start', { bet: betVal(), mode: V.towerMode || 'medium' }).then(function (d) {
      if (d.error) { fail(d); return; } setBal(d); sfx('card');
      V.tw = { mode: d.mode, floor: d.floor || 0, mult: d.mult || 1, bet: d.bet, picks: (d.picks || []).slice(), done: false }; if (d.resume) { V.towerMode = d.mode; msg($('tMsg'), 'Your last climb is still going. Pick up where you left off.'); }
      paintTower(V.tw); towerPot(V.tw);
      $('tBtns').innerHTML = '<button class="btn gold" id="tCash">' + (V.tw.floor ? 'Cash out' : 'Take bet back') + '</button>'; $('tCash').onclick = cashTower;
    });
  }
  function pickTower(door) {
    var st = V.tw; if (!st || st.done) return; [].forEach.call($('tw').querySelectorAll('button'), function (b) { b.disabled = true; });
    api('vip/tower/pick', { door: door }).then(function (d) {
      if (d.error) { fail(d); paintTower(st); return; }
      st.picks[st.floor] = door;
      if (d.trap) { st.trapAt = st.floor; st.done = true; st.all = d.all; sfx('lose'); setBal(d); paintTower(st); towerPot({ mult: 0, bet: 0 }); winMsg($('tMsg'), d, 'A trap on floor ' + (st.floor + 1)); towerAgain(); return; }
      st.floor = d.floor; st.mult = d.mult; sfx('win');
      if (d.done) { st.done = true; st.all = d.all; setBal(d); paintTower(st); towerPot(st); winMsg($('tMsg'), d, 'Top of the tower!'); burst(160); towerAgain(); return; }
      paintTower(st); towerPot(st); $('tCash').textContent = 'Cash out';
    });
  }
  function cashTower() {
    api('vip/tower/cashout', {}).then(function (d) { if (d.error) { fail(d); return; } var st = V.tw; st.done = true; st.all = d.all; setBal(d); paintTower(st); if (d.refunded) msg($('tMsg'), 'Bet returned', 'push'); else winMsg($('tMsg'), d, 'Cashed out on floor ' + d.floor); towerAgain(); });
  }
  function towerAgain() { $('tBtns').innerHTML = '<button class="btn gold" id="tStart">Climb again</button>'; $('tStart').onclick = startTower; }

  // ---------------------------------------------------------------- VIP Wheel
  var WCOL = { 0: '#2c2468', 1.2: '#5c7cfa', 2: '#14803f', 3: '#b185ff', 5: '#ff9f1c', 7: '#d81b3f' };
  var WH = { ang: 0, spinning: false };
  function viewWheel() {
    add('<div style="position:relative;width:min(340px,100%);margin:0 auto"><canvas class="vcv" id="gW" width="680" height="680" style="width:100%"></canvas><div style="position:absolute;left:50%;top:-6px;transform:translateX(-50%);font-size:30px;filter:drop-shadow(0 3px 0 #0a0820)">🔻</div></div>');
    betBar(stage);
    add('<div class="vrow"><button class="btn gold" id="gWGo">Spin</button></div><div class="vmsg" id="gWMsg"></div><div class="vptable" id="gWPay"></div>');
    var w = (V.state && V.state.wheel) || [], counts = {}; w.forEach(function (m) { counts[m] = (counts[m] || 0) + 1; });
    $('gWPay').innerHTML = Object.keys(counts).sort(function (a, b) { return a - b; }).map(function (m) { return '<div><span style="color:' + (WCOL[m] || '#fff') + '">● ×' + m + '</span><b>' + counts[m] + ' of ' + w.length + '</b></div>'; }).join('');
    drawGW(); $('gWGo').onclick = spinGW;
  }
  function drawGW() {
    var cv = $('gW'); if (!cv) return; var w = (V.state && V.state.wheel) || [], n = w.length || 1, c = cv.getContext('2d'), R = cv.width / 2, seg = Math.PI * 2 / n;
    c.clearRect(0, 0, cv.width, cv.height); c.save(); c.translate(R, R);
    c.fillStyle = '#120e2e'; c.beginPath(); c.arc(0, 0, R - 2, 0, 7); c.fill();
    c.rotate(WH.ang);
    for (var i = 0; i < n; i++) { var a0 = i * seg - Math.PI / 2 - seg / 2; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R - 12, a0, a0 + seg); c.closePath(); c.fillStyle = WCOL[w[i]] || '#444'; c.fill(); c.strokeStyle = '#120e2e'; c.lineWidth = 2; c.stroke();
      if (w[i]) { c.save(); c.rotate(a0 + seg / 2); c.translate(R * .78, 0); c.rotate(Math.PI / 2); c.fillStyle = '#fff'; c.font = '700 18px Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×' + w[i], 0, 0); c.restore(); } }
    c.rotate(-WH.ang); c.fillStyle = '#ffd166'; c.strokeStyle = '#120e2e'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, R * .16, 0, 7); c.fill(); c.stroke();
    c.restore();
  }
  function spinGW() {
    if (WH.spinning) return; WH.spinning = true; $('gWGo').disabled = true; msg($('gWMsg'), '');
    api('vip/wheel', { bet: betVal() }).then(function (d) {
      if (d.error) { WH.spinning = false; $('gWGo').disabled = false; fail(d); return; }
      var n = (V.state.wheel || []).length, seg = Math.PI * 2 / n, a0 = WH.ang, target = -d.i * seg + (Math.random() - .5) * seg * .6;
      var end = a0 - (a0 % (Math.PI * 2)) + Math.PI * 2 * 5 + target; if (end < a0 + Math.PI * 8) end += Math.PI * 2;
      var t0 = performance.now(), dur = reduce ? 10 : 4200, last = 0;
      (function f(now) { var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3.4); WH.ang = a0 + (end - a0) * e; drawGW(); if (now - last > 60 + k * 260) { last = now; sfx('tick'); }
        if (k < 1) return requestAnimationFrame(f); WH.spinning = false; $('gWGo').disabled = false; setBal(d); winMsg($('gWMsg'), d, d.mult ? '×' + d.mult : 'Blank'); })(t0);
    });
  }

  // ---------------------------------------------------------------- VIP Plinko
  var PL = { balls: [] };
  function viewPlinko() {
    add('<canvas class="vcv" id="gP" width="680" height="560" style="width:min(480px,100%);border-radius:18px;border:4px solid var(--line);background:#191347"></canvas>');
    betBar(stage);
    add('<div class="vrow"><button class="btn gold" id="gPGo">Drop</button></div><div class="vmsg" id="gPMsg"></div>');
    drawPl(); $('gPGo').onclick = dropPl;
  }
  function plGeo() { var cv = $('gP'), W = cv.width, rows = 12, gap = W / (rows + 3); return { cv: cv, W: W, H: cv.height, rows: rows, gap: gap, top: 40 }; }
  function drawPl() {
    var g = plGeo(), c = g.cv.getContext('2d'), P = (V.state && V.state.plinko) || [];
    c.clearRect(0, 0, g.W, g.H);
    for (var r = 0; r < g.rows; r++) for (var i = 0; i <= r + 2; i++) { var x = g.W / 2 + (i - (r + 2) / 2) * g.gap, y = g.top + r * g.gap * .82; c.fillStyle = '#e8e4ff'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); }
    var by = g.top + g.rows * g.gap * .82 + 6;
    for (var s = 0; s <= g.rows; s++) { var sx = g.W / 2 + (s - g.rows / 2) * g.gap, m = P[s], hot = m >= 5 ? '#d81b3f' : m >= 2 ? '#ff9f1c' : m >= 1 ? '#14803f' : '#3b2f8f';
      c.fillStyle = hot; c.strokeStyle = '#120e2e'; c.lineWidth = 3; c.beginPath(); if (c.roundRect) c.roundRect(sx - g.gap / 2 + 2, by, g.gap - 4, 34, 7); else c.rect(sx - g.gap / 2 + 2, by, g.gap - 4, 34); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '700 14px Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m != null ? m + '×' : '', sx, by + 17); }
    PL.balls.forEach(function (b) { c.fillStyle = '#ffd166'; c.strokeStyle = '#120e2e'; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, 10, 0, 7); c.fill(); c.stroke(); });
  }
  function dropPl() {
    var bt = $('gPGo'); bt.disabled = true; msg($('gPMsg'), '');
    api('vip/plinko', { bet: betVal() }).then(function (d) {
      if (d.error) { bt.disabled = false; fail(d); return; }
      var g = plGeo(), pts = [{ x: g.W / 2, y: 6 }], pos = 0;
      for (var r = 0; r < g.rows; r++) { pos += d.path[r]; pts.push({ x: g.W / 2 + (pos - (r + 1) / 2) * g.gap, y: g.top + r * g.gap * .82 + g.gap * .45 }); }
      pts.push({ x: g.W / 2 + (d.slot - g.rows / 2) * g.gap, y: g.top + g.rows * g.gap * .82 + 22 });
      var ball = { x: pts[0].x, y: pts[0].y }; PL.balls.push(ball);
      var t0 = performance.now(), per = reduce ? 1 : 110;
      (function f(now) { var k = (now - t0) / per, seg = Math.floor(k), u = k - seg;
        if (seg >= pts.length - 1) { ball.x = pts[pts.length - 1].x; ball.y = pts[pts.length - 1].y; drawPl(); PL.balls.splice(PL.balls.indexOf(ball), 1); setTimeout(drawPl, 600); bt.disabled = false; setBal(d); winMsg($('gPMsg'), d, d.mult + '×'); return; }
        var a = pts[seg], b = pts[seg + 1]; ball.x = a.x + (b.x - a.x) * u; ball.y = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 12; if (u < .1 && seg > 0) sfx('tick'); drawPl(); requestAnimationFrame(f); })(t0);
    });
  }

  // ---------------------------------------------------------------- Chip Cashier (Scrolls ⇄ Poker Chips): stacks build as you pick, chips fly into your rack
  function viewChips() {
    var p = SC.state.profile || {}, price = V.chipPrice, can = Math.floor((p.coins || 0) / price), amt = Math.min(Math.max(can, 1), V.lastChipBuy || 200), mode = 'buy', shownN = 0;
    add('<div class="ctray" id="cTray"></div>' +
      '<div style="display:flex;justify-content:center;gap:8px;margin:14px 0 6px"><button class="btn small" id="cModeBuy">Buy chips</button><button class="btn small dark" id="cModeSell">Cash out</button></div>' +
      '<div class="cbig" id="cBig">♣ 0<small></small></div>' +
      '<div class="cquick" id="cQuick"></div>' +
      '<input type="range" id="cRange" min="1" value="1" aria-label="How many chips">' +
      '<div class="vrow"><button class="btn gold" id="cGo" style="min-width:220px;height:56px;font-size:20px">Rack ’em up</button></div><div class="vmsg" id="cMsg"></div>' +
      '<div class="hint">1 Poker Chip = 📜 ' + fmt(price) + '. Chips are what you play with at the Hold’em and Be the Dealer tables, and they cash back at the same rate. You have <b style="color:var(--gold)">♣ ' + fmt(V.chips) + '</b>.</div>');
    var R = $('cRange'), Q = $('cQuick');
    var QV = [[40, '#e9ecef', '#333'], [200, '#d81b3f'], [1000, '#14803f'], [5000, '#7b2cbf'], [20000, '#ffb703', '#2a1800']];
    function maxNow() { return mode === 'buy' ? Math.max(1, can) : Math.max(1, V.chips); }
    function paint(anim) {
      var mx = maxNow(); R.max = mx; amt = Math.max(1, Math.min(amt, mx)); R.value = amt;
      $('cTray').innerHTML = chipStacksHtml(amt, anim ? shownN : amt); shownN = amt;
      var big = $('cBig'); big.firstChild.textContent = '♣ ' + fmt(amt);
      big.querySelector('small').textContent = mode === 'buy' ? 'costs 📜 ' + fmt(amt * price) : 'pays 📜 ' + fmt(amt * price);
      $('cModeBuy').className = 'btn small' + (mode === 'buy' ? ' gold' : ' dark'); $('cModeSell').className = 'btn small' + (mode === 'sell' ? ' gold' : ' dark');
      $('cGo').textContent = mode === 'buy' ? 'Rack ’em up' : 'Cash out'; $('cGo').disabled = mode === 'buy' ? can < 1 || amt > can : V.chips < 1 || amt > V.chips;
      Q.innerHTML = QV.map(function (q) { return '<button data-q="' + q[0] + '" style="background:' + q[1] + ';color:' + (q[2] || '#fff') + '"' + (q[0] > mx ? ' disabled style="opacity:.4"' : '') + '>' + (q[0] >= 1000 ? q[0] / 1000 + 'K' : q[0]) + '</button>'; }).join('') + '<button data-q="max" style="background:#2c2468">MAX</button>';
      Q.querySelectorAll('[data-q]').forEach(function (b) { b.onclick = function () { amt = b.dataset.q === 'max' ? maxNow() : +b.dataset.q; sfx('chip'); paint(true); }; });
    }
    R.oninput = function () { amt = +R.value; paint(true); };
    $('cModeBuy').onclick = function () { mode = 'buy'; amt = Math.min(amt, maxNow()); paint(true); };
    $('cModeSell').onclick = function () { mode = 'sell'; amt = Math.min(amt, maxNow()); paint(true); };
    $('cGo').onclick = function () {
      var b = this, k = amt; b.disabled = true;
      api('vip/chips/' + mode, { count: k }).then(function (d) {
        if (d.error) { fail(d); b.disabled = false; return; }
        V.lastChipBuy = k;
        var tray = $('cTray'), pill = $('goldPill');
        if (mode === 'buy') {
          sfx('coins'); msg($('cMsg'), '');
          chipFly(tray, pill, Math.ceil(Math.log2(k + 1)) + 4, function () { setBal(d); msg($('cMsg'), '♣ +' + fmt(k) + ' chips racked!', 'win'); burst(Math.min(120, 30 + Math.ceil(Math.log2(k + 1)) * 8)); sfx('win'); setTimeout(function () { if (V.tab === 'chips') show('chips'); }, 1300); });
          tray.querySelectorAll('.pchip').forEach(function (c, i) { c.style.transition = 'transform .5s ease ' + (i * 0.01) + 's, opacity .5s'; c.style.transform = 'translateY(-60px) scale(.6)'; c.style.opacity = '0'; });
        } else {
          chipFly(pill, tray, Math.ceil(Math.log2(k + 1)) + 4, function () { setBal(d); msg($('cMsg'), 'Cashed out for 📜 ' + fmt(k * price), 'win'); sfx('coins'); setTimeout(function () { if (V.tab === 'chips') show('chips'); }, 1300); });
        }
      });
    };
    paint(true);
  }

  // ---------------------------------------------------------------- Rich list + VIP tags
  function viewRich() {
    var c = add('<div class="hint">Loading…</div>');
    api('vip/top').then(function (d) {
      if (!d || !d.rows || !d.rows.length) { c.innerHTML = '<div class="hint">Nobody has chips yet. Be the first.</div>'; return; }
      c.innerHTML = d.rows.map(function (r, i) { return '<div class="vlr' + (i === 0 ? ' t1' : '') + '"><div class="rk">' + (i === 0 ? '👑' : i + 1) + '</div><div class="nm">' + esc(r.nick) + (r.tag ? ' <small>' + esc(r.tag) + '</small>' : '') + '<br><small>Biggest win ' + fmt(r.biggest) + '</small></div><div class="gv">♣ ' + fmt(r.chips) + '</div></div>'; }).join('');
    });
  }
  function viewShop() {
    var items = (SC.state.store || []).filter(function (it) { return it.gold; }).sort(function (a, b) { return a.gold - b.gold; });
    var p = SC.state.profile || {}, inv = p.inventory || [];
    var g = add('<div class="vshop"></div>').firstChild;
    g.innerHTML = items.map(function (it) {
      var own = inv.indexOf(it.id) >= 0, wearing = p.tag === it.label;
      return '<div class="vitem"><div class="tg">' + esc(it.label) + '</div><div class="pr">♣ ' + fmt(it.gold) + ' chips</div>' +
        (wearing ? '<button class="btn dark" disabled>Wearing</button>' : own ? '<button class="btn dark" data-eq="' + it.id + '">Wear it</button>' : '<button class="btn gold" data-buy="' + it.id + '"' + (V.chips < it.gold ? ' disabled' : '') + '>Buy</button>') + '</div>';
    }).join('') || '<div class="hint">No VIP tags yet.</div>';
    g.querySelectorAll('[data-buy]').forEach(function (b) { b.onclick = function () { b.disabled = true; api('vip/item', { itemId: b.dataset.buy }).then(function (d) { if (d.error) { fail(d); b.disabled = false; return; } setBal(d); sfx('coins'); burst(70); wear(b.dataset.buy); }); }; });
    g.querySelectorAll('[data-eq]').forEach(function (b) { b.onclick = function () { wear(b.dataset.eq); }; });
  }
  function wear(id) { api('equip', { itemId: id }).then(function (d) { if (d.error) { fail(d); return; } SC.setProfile(d.profile); try { SC.netSend && SC.netSend({ t: 'look' }); } catch (e) {} toast('Wearing your new tag'); if (V.tab === 'shop') show('shop'); }); }

  // ---------------------------------------------------------------- the day pass (velvet rope)
  var pm = document.createElement('div'); pm.id = 'vipPass';
  pm.innerHTML = '<div class="pcard-wrap" style="width:min(440px,100%)"><div class="phead"><div class="pico">🎩</div><div class="grow"><h2>VIP Lounge</h2><div class="sub">Day pass</div></div><button class="pclose" id="vpNo" aria-label="Close">✕</button></div>' +
    '<div class="pbody" style="text-align:center"><p style="color:var(--mut);margin:0 0 14px;line-height:1.5">VIP Slots with a chip jackpot, VIP Blackjack, Crash, Roulette, VIP Dice, Wheel and Plinko, all played with Poker Chips, live Texas Hold’em, and tables where you can be the dealer.</p>' +
    '<div style="background:rgba(0,0,0,.25);border:3px solid var(--line);border-radius:16px;padding:12px;margin-bottom:14px"><div style="color:var(--mut);font-size:13px">Day pass</div><div id="vpFee" style="font-size:30px;font-weight:700;color:var(--gold)">📜 100,000</div><div style="color:var(--mut);font-size:13px">Good for 24 hours. Not refunded.</div></div>' +
    '<button class="btn gold" id="vpBuy">Pay and walk in</button><div id="vpMsg" style="min-height:22px;margin-top:10px;color:var(--red);font-weight:700"></div></div></div>';
  document.body.appendChild(pm);
  var pcss = document.createElement('style');
  pcss.textContent = '#vipPass{position:fixed;inset:0;z-index:2147483601;display:none;align-items:center;justify-content:center;background:rgba(10,6,30,.55);padding:14px;color:var(--txt)}#vipPass.open{display:flex}';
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
      if (d.error) { $('vpMsg').textContent = d.message || 'That didn’t work.'; b.disabled = false; return; }
      setBal(d); sfx('coins'); burst(90); pm.classList.remove('open');
      toast('🎩 Pass bought! The rope is open for 24 hours. Walk on in.');
    });
  };
  var lastDoor = 0;
  SC.vipDoor = function (bumped) {
    var p = SC.state.profile || {};
    if (SC.vipOk && SC.vipOk()) { if (bumped) return; var left = Math.max(0, (p.vipUntil || 0) - Date.now()); toast('🎩 Your VIP pass has ' + Math.floor(left / 3600000) + 'h ' + Math.floor(left / 60000) % 60 + 'm left. Walk right in.'); return; }
    if (bumped && Date.now() - lastDoor < 6000) return; lastDoor = Date.now();
    if (!pm.classList.contains('open')) passModal();
  };
  window.addEventListener('keydown', function (e) { if (pm.classList.contains('open')) { if (e.key === 'Escape') pm.classList.remove('open'); e.stopPropagation(); } }, true);

  SC.cards = SC.cards || {};
  function pollRich() { api('vip/top').then(function (d) { if (d && d.rows) SC.cards.rich = d.rows.length ? d.rows.slice(0, 5).map(function (r) { return { n: r.nick, v: '♣ ' + fmt(r.chips) }; }) : [{ n: 'Nobody yet', v: '' }]; }); }
  setTimeout(pollRich, 4000); setInterval(pollRich, 60000);

  // ---------------------------------------------------------------- HUD: just shows your Poker Chips (no shortcut into the lounge)
  function hud() {
    var tl = document.querySelector('.hud.tl'); if (!tl || $('goldPill')) return;
    var pill = document.createElement('div'); pill.className = 'pill'; pill.id = 'goldPill'; pill.title = 'Poker Chips. Buy them and play in the VIP Lounge, east of the Shop.';
    pill.innerHTML = '♣ <span class="coin" id="chipHud" style="color:#ffd166">0</span>';
    var coins = tl.querySelector('#coins'), after = coins ? coins.closest('.pill') : null;
    if (after && after.nextSibling) tl.insertBefore(pill, after.nextSibling); else tl.appendChild(pill);
  }
  hud();
  SC.profileListeners.push(function (p) { if (!p) return; if (p.chips != null) V.chips = p.chips; var c = $('chipHud'); if (c) c.textContent = fmt(V.chips); if (V.open) paintBal(); });
})();
