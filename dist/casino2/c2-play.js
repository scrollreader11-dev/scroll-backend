/* Scrolls Casino 2.0: playing the games. Every machine on the floor runs on one of the casino's real
   server games, so every bet, roll and payout is decided on the server with real Scrolls. This file only
   draws them. Each machine keeps its own name, colours and look (Treasure Dig and Crack the Vault are both
   the mines game underneath, with different tiles). */
(function () {
  var C2 = window.C2 = window.C2 || {};
  function U() { return C2.ui; }
  function W() { return C2.world; }
  function fmt(n) { return U() ? U().fmt(n) : String(Math.floor(n)); }
  function esc(s) { return U() ? U().esc(s) : String(s); }
  function h(tag, cls, html, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function api(path, body) {
    return fetch('/api/casino/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json(); }).catch(function () { return { error: 'network' }; });
  }
  var ERR = { broke: 'Not enough Scrolls for that bet.', 'bad-bet': 'Enter a bet first.', 'slow-down': 'Slow down a little.', network: 'Could not reach the casino. Try again.', closed: 'The casino is closed right now.', 'no-game': 'That round already ended.', 'in-progress': 'Finish the round you already started.' };
  function errText(d) { return d.message || ERR[d.error] || 'That did not work. Try again.'; }

  // ---------------------------------------------------------------- which real game runs each machine, and how it looks
  var SKIN = {
    neon7s: ['slots'], pharaoh: ['slots'], fruitfrenzy: ['slots'], sharkbite: ['slots'], goldrush: ['slots'], diamonds: ['slots'],
    roulette: ['roulette'],
    moneywheel: ['wheel'], derby: ['wheel', { label: 'The race wheel decides who crosses the line first. Up to 4×.' }], darts: ['wheel', { label: 'Throw at the spinning board for a multiplier. Up to 4×.' }],
    pachinko: ['plinko'], skeeball: ['plinko'], coinpusher: ['plinko'], claw: ['plinko'],
    lucky7: ['dice'], craps: ['dice'], sicbo: ['dice'], hotdice: ['dice'],
    andarbahar: ['coin', { sides: ['Andar', 'Bahar'] }], dragontiger: ['coin', { sides: ['🐉 Dragon', '🐯 Tiger'] }], rps: ['coin', { sides: ['✊ Rock', '✌️ Scissors'], label: 'Call Rock or Scissors against the bot. The right call pays 2×.' }],
    rocket: ['crash', { icon: '🚀' }], balloon: ['crash', { icon: '🎈', word: 'Pump' }],
    treasure: ['mines', { safe: '🪙', bad: '🦀' }], vaultcrack: ['mines', { safe: '🔓', bad: '🚨' }], chicken: ['mines', { safe: '🐔', bad: '🚗' }], ladder: ['mines', { safe: '🪜', bad: '🐍' }], pinata: ['mines', { safe: '🍬', bad: '🐝' }],
    blackjack: ['bj'], keno: ['keno'], bingo: ['keno'], scratch: ['scratch'], baccarat: ['baccarat'], cups: ['shell'], penalty: ['penalty'],
    war: ['war'], threecard: ['war'], highcard: ['hilo'], reddog: ['hilo'], videopoker: ['poker']
  };

  // the rocket launch pad is a prop, not a listed machine
  if (C2.GAMES && !C2.GAMES.rocket) C2.GAMES.rocket = { name: 'Rocket', icon: '🚀', color: '#ff6b3d', kind: 'steps', where: 'The Arcade', desc: 'The multiplier climbs until the rocket blows up. Cash out before it does.' };
  // what each game really does, shown unless the machine's own description already says exactly that
  var NATIVE = { blackjack: 1, roulette: 1, keno: 1, scratch: 1, baccarat: 1, cups: 1, penalty: 1, war: 1, videopoker: 1, treasure: 1, balloon: 1, rocket: 1 };
  var EDESC = {
    slots: 'Three reels. Three of a kind pays up to 150×, any two pay 1.5×, and every spin can win the progressive jackpot.',
    wheel: 'Spin for a multiplier. Up to 4×.', plinko: 'Drop a ball through 16 rows of pins. The edges pay up to 110×.',
    dice: 'Pick a number, then roll over or under it. The riskier the call, the bigger the pay.', coin: 'Pick a side. The right call pays 2×.',
    crash: 'The multiplier climbs until it blows. Cash out before it does.', mines: 'A 5×5 grid hides traps. Every safe pick raises your payout. Cash out any time.',
    keno: 'Pick up to 10 numbers from 40. 10 balls are drawn.', war: 'One card each against the dealer. Higher card wins. On a tie, go to war.',
    hilo: 'Higher or lower than this card? Every right call grows your multiplier.'
  };
  var P = C2.play = {};
  var cur = null;   // the open game: { id, g, panel, stage, msg, busy, timers }
  P.open = function (id, prop) {
    var g = C2.GAMES[id], s = SKIN[id]; if (!g || !s) { U().toast('This one is being set up. Try another machine.'); return; }
    var pn = U().panel(g.icon + ' ' + g.name, 'playpanel', { sub: g.where + (g.vip ? ' · VIP' : '') });
    pn.el.style.setProperty('--acc', '#c9a45c');
    var body = pn.body; h('div', 'psign', '<span>' + esc(g.name) + '</span>', body); h('p', 'pdesc', esc((s[1] && s[1].label) || (NATIVE[id] ? g.desc : EDESC[s[0]] || g.desc)), body);
    var stage = h('div', 'pstage', null, body), ctl = h('div', 'pctl', null, body), msg = h('div', 'pmsg', '&nbsp;', body);
    cur = { id: id, g: g, opt: s[1] || {}, panel: pn, stage: stage, ctl: ctl, msg: msg, busy: false, timers: [] };
    var me = cur; pn.onclose = function () { me.closed = true; me.timers.forEach(clearInterval); if (cur === me) cur = null; if (C2.net) C2.net.busy(''); };
    if (C2.net) C2.net.busy(id);
    ENG[s[0]](cur);
  };

  // ---------------------------------------------------------------- shared pieces: the bet box, results, cards
  var lastBet = 1000;
  function betBox(G, label) {
    var row = h('div', 'deck', '<div class="betdisp"><small>BET</small><input type="number" min="1" step="1" inputmode="numeric" class="betin" value="' + lastBet + '" aria-label="Bet"><span class="betadj"><button data-k=".5" aria-label="Half">½</button><button data-k="2" aria-label="Double">2×</button></span></div>' +
      '<div class="chips"><button class="pchip c1" data-a="100">100</button><button class="pchip c2" data-a="1000">1K</button><button class="pchip c3" data-a="10000">10K</button><button class="pchip c4" data-a="100000">100K</button><button class="pchip cmax" data-k="max">MAX</button><button class="pchip cclr" data-k="clr" aria-label="Clear bet">✕</button></div>', G.ctl);
    var inp = row.querySelector('input');
    row.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var v = +inp.value || 0, bal = balance();
      if (b.dataset.a) inp.value = Math.min(bal || 1e15, (G.fresh ? 0 : v) + +b.dataset.a); else if (b.dataset.k === 'max') inp.value = bal; else if (b.dataset.k === 'clr') inp.value = ''; else inp.value = Math.max(1, Math.floor(v * +b.dataset.k));
      G.fresh = false; b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap');
    });
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); });
    G.bet = function () { var v = Math.floor(+inp.value || 0); lastBet = v || lastBet; return v; };
    return row;
  }
  function balance() { var b = document.getElementById('c2bal'); return +(b && b.dataset.v) || 0; }
  function btn(G, label, cls, fn, parent) { var b = h('button', 'btn ' + (cls || ''), label, parent || G.ctl); b.onclick = function () { if (!G.busy) fn(b); }; return b; }
  function say(G, html, kind) { G.msg.className = 'pmsg ' + (kind || ''); G.msg.innerHTML = html; }
  function profile(d) { if (d && d.profile && d.profile.coins != null && U()) U().setBalance(d.profile.coins); }
  function result(G, d, extra) {
    profile(d); if (d.bet == null) d.bet = G.stake || 0; var net = d.win != null ? d.win : (d.payout || 0) - (d.bet || 0);
    if (net > 0) { say(G, (extra ? extra + ' · ' : '') + 'You won <b>+' + fmt(net) + '</b> Scrolls', 'good'); U().win(d.payout || net, d.mult || (d.bet ? d.payout / d.bet : 0)); banner(G, net, d.bet ? (d.payout || 0) / d.bet : 1); }
    else if (net === 0 && d.payout) say(G, (extra ? extra + ' · ' : '') + 'Push. Your bet is back.', '');
    else say(G, (extra ? extra + ' · ' : '') + 'No win this time. <b>−' + fmt(d.bet || 0) + '</b>', 'bad');
  }
  // the win banner: WIN, BIG WIN at 5x, MEGA WIN at 20x, with a shower of coins
  function banner(G, net, mult) {
    var old = G.stage.querySelector('.pwin'); if (old) old.remove();
    var tier = mult >= 20 ? 'Jackpot' : mult >= 5 ? 'Big win' : 'You win', b = h('div', 'pwin ' + (mult >= 20 ? 'mega' : mult >= 5 ? 'big' : ''), '<b>' + tier + '</b><span>+' + fmt(net) + '</span>', G.stage), coins = mult >= 5 ? 26 : 12;
    
    setTimeout(function () { b.classList.add('out'); setTimeout(function () { b.remove(); }, 400); }, mult >= 5 ? 2600 : 1600);
  }
  function fail(G, d) { profile(d); say(G, esc(errText(d)), 'bad'); G.busy = false; }
  function play(G, path, body, then) {
    if (G.busy) return; var bet = G.bet ? G.bet() : 0; if (G.bet && bet < 1) return say(G, 'Enter a bet first.', 'bad');
    G.busy = true; G.stake = bet; say(G, '…'); body = body || {}; if (G.bet) body.bet = bet;
    return api(path, body).then(function (d) { if (G.closed) return; if (d.error) return fail(G, d); return Promise.resolve(then(d)).then(function () { G.busy = false; }); });
  }
  var RK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, SU = ['♠', '♥', '♦', '♣'];
  function card(c) {
    if (!c || c.hidden) return '<span class="pcard back"></span>';
    var r = c.n != null ? c.n : c.r, s = typeof c.s === 'number' ? SU[c.s] : c.s, red = s === '♥' || s === '♦';
    var rk = RK[r] || r; return '<span class="pcard' + (red ? ' red' : '') + '" data-r="' + rk + s + '"><b>' + rk + '<br>' + s + '</b><i>' + s + '</i></span>';
  }
  function hand(cards) { return (cards || []).map(card).join(''); }

  // ---------------------------------------------------------------- the engines
  var ENG = {};
  ENG.slots = function (G) {
    var POOL = ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣', '🎰'], PAY = [['🎰', 150], ['7️⃣', 50], ['💎', 20], ['⭐', 10], ['🔔', 6], ['🍋', 4], ['🍒', 3]];
    function rnd() { return POOL[Math.floor(Math.random() * POOL.length)]; }
    // the server's symbols drawn the way a real reel strip prints them
    function sym(e) { return e === '7️⃣' ? '<b class="sym7">7</b>' : e === '⭐' ? '<b class="symbar"><i>BAR</i></b>' : e === '💎' ? '<b class="symbar"><i>BAR</i><i>BAR</i></b>' : e === '🎰' ? '<b class="symjp">JACK<br>POT</b>' : e; }
    G.stage.classList.add('cabinet');
    var cab = h('div', 'cab', '<div class="jp"><small>PROGRESSIVE JACKPOT</small><b>— — —</b></div><div class="reelwin"><div class="payline"></div></div><div class="paytab">' + PAY.map(function (x) { return '<span>' + sym(x[0]) + sym(x[0]) + sym(x[0]) + ' <b>' + x[1] + '×</b></span>'; }).join('') + '<span>any two <b>1.5×</b></span></div>', G.stage);
    var win = cab.querySelector('.reelwin'), reels = [];
    for (var i = 0; i < 3; i++) { var r = h('div', 'reel', '<span>' + sym(rnd()) + '</span><span>' + sym(rnd()) + '</span><span>' + sym(rnd()) + '</span>', win); reels.push(r); }
    var lever = h('button', 'lever', '<i></i><b></b>', G.stage); lever.setAttribute('aria-label', 'Pull the lever');
    betBox(G); var spinB = btn(G, 'SPIN', 'big spin', go); lever.onclick = function () { if (!G.busy) go(); };
    function go() {
      lever.classList.remove('pull'); void lever.offsetWidth; lever.classList.add('pull'); cab.classList.remove('won');
      play(G, 'slots', {}, function (d) {
        var stop = [700, 1050, 1400], t0 = Date.now(), done = [false, false, false];
        reels.forEach(function (r) { r.classList.add('spinning'); });
        return new Promise(function (res) {
          var iv = setInterval(function () {
            var el = Date.now() - t0;
            for (var i = 0; i < 3; i++) {
              var cells = reels[i].children;
              if (el < stop[i]) { cells[0].innerHTML = sym(rnd()); cells[1].innerHTML = sym(rnd()); cells[2].innerHTML = sym(rnd()); }
              else if (!done[i]) { done[i] = true; cells[0].innerHTML = sym(rnd()); cells[1].innerHTML = sym(d.reels[i]); cells[2].innerHTML = sym(rnd()); reels[i].classList.remove('spinning'); reels[i].classList.add('land'); setTimeout(function (r) { r.classList.remove('land'); }.bind(null, reels[i]), 400); }
            }
            if (el > stop[2]) { clearInterval(iv); res(); }
          }, 55);
          G.timers.push(iv);
        }).then(function () {
          if (d.jackpotPool) cab.querySelector('.jp b').textContent = fmt(d.jackpotPool);
          if (d.payout > 0) cab.classList.add('won');
          result(G, d, d.jackpot ? '💰 PROGRESSIVE JACKPOT ' + fmt(d.jackpot) : d.line);
        });
      });
    }
  };
  var EURO = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  function colorOf(n) { return n === 0 ? 'green' : REDS.indexOf(n) >= 0 ? 'red' : 'black'; }
  // a spinning wheel on a canvas; segs = [{label, fill}], used by roulette and the money wheel
  function wheelCanvas(parent, segs, opt) {
    var cv = h('canvas', 'pwheel', null, parent), S = 640; cv.width = cv.height = S; var c = cv.getContext('2d'), n = segs.length, seg = Math.PI * 2 / n, R = S / 2 - 18;
    var W = { a: 0, ball: null, center: '' };
    W.draw = function () {
      c.clearRect(0, 0, S, S); c.save(); c.translate(S / 2, S / 2);
      // wooden bowl and rim
      var wood = c.createRadialGradient(0, 0, R * .9, 0, 0, R + 16); wood.addColorStop(0, '#3a2114'); wood.addColorStop(.55, '#7a4a28'); wood.addColorStop(.8, '#5b341b'); wood.addColorStop(1, '#2a160b');
      c.fillStyle = wood; c.beginPath(); c.arc(0, 0, R + 16, 0, 7); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, R + 1, 0, 7); c.stroke();
      if (opt.pegs) for (var p2 = 0; p2 < n; p2++) { var pa = p2 * seg + W.a; c.fillStyle = '#d8d9dd'; c.beginPath(); c.arc(Math.cos(pa) * (R + 8), Math.sin(pa) * (R + 8), 4.5, 0, 7); c.fill(); }
      c.rotate(W.a);
      for (var i = 0; i < n; i++) {
        c.fillStyle = segs[i].fill; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, i * seg, (i + 1) * seg); c.closePath(); c.fill();
        c.strokeStyle = opt.inner ? '#c9a45c' : 'rgba(0,0,0,.35)'; c.lineWidth = opt.inner ? 1.6 : 2; c.stroke();
        c.save(); c.rotate((i + .5) * seg); c.fillStyle = segs[i].ink || '#fff'; c.font = (opt.serif ? '700 ' : '600 ') + (opt.font || 26) + 'px ' + (opt.serif ? 'Georgia,serif' : 'Inter,system-ui'); c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(R * (opt.textR || .86), 0); c.rotate(Math.PI / 2); c.fillText(segs[i].label, 0, 0); c.restore();
      }
      // soft shading so it reads as a bowl, not a flat disc
      var sh = c.createRadialGradient(0, 0, R * .3, 0, 0, R); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = sh; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
      if (opt.inner) {
        var cone = c.createRadialGradient(-R * .12, -R * .12, 0, 0, 0, R * opt.inner); cone.addColorStop(0, '#8a5a34'); cone.addColorStop(1, '#4a2a16');
        c.fillStyle = cone; c.beginPath(); c.arc(0, 0, R * opt.inner, 0, 7); c.fill(); c.strokeStyle = '#c9a45c'; c.lineWidth = 3; c.stroke();
        for (var k = 0; k < 4; k++) { c.save(); c.rotate(k * Math.PI / 2); var g2 = c.createLinearGradient(-5, 0, 5, 0); g2.addColorStop(0, '#8d9096'); g2.addColorStop(.5, '#f2f3f5'); g2.addColorStop(1, '#7b7e85'); c.fillStyle = g2; c.fillRect(-4, 0, 8, R * opt.inner * .82); c.beginPath(); c.arc(0, R * opt.inner * .82, 7, 0, 7); c.fill(); c.restore(); }
        var hub = c.createRadialGradient(-6, -6, 0, 0, 0, R * .11); hub.addColorStop(0, '#ffffff'); hub.addColorStop(.6, '#b9bcc2'); hub.addColorStop(1, '#6d7078'); c.fillStyle = hub; c.beginPath(); c.arc(0, 0, R * .11, 0, 7); c.fill();
      } else { var hub2 = c.createRadialGradient(-8, -8, 0, 0, 0, R * .14); hub2.addColorStop(0, '#e6cb8b'); hub2.addColorStop(1, '#7a5a24'); c.fillStyle = hub2; c.beginPath(); c.arc(0, 0, R * .14, 0, 7); c.fill(); }
      c.restore();
      if (W.ball) { var bx = S / 2 + Math.cos(W.ball.a) * W.ball.r * R, by = S / 2 + Math.sin(W.ball.a) * W.ball.r * R, bg = c.createRadialGradient(bx - 3, by - 3, 1, bx, by, 11); bg.addColorStop(0, '#fff'); bg.addColorStop(1, '#c9c4b6'); c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(bx + 2, by + 3, 10, 0, 7); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(bx, by, 10, 0, 7); c.fill(); }
      if (opt.pointer) { c.fillStyle = '#3b2416'; c.strokeStyle = '#1a0f08'; c.lineWidth = 2; c.beginPath(); c.moveTo(S / 2 - 14, 0); c.lineTo(S / 2 + 14, 0); c.lineTo(S / 2 + 4, 44); c.lineTo(S / 2 - 4, 44); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#c9a45c'; c.beginPath(); c.arc(S / 2, 8, 5, 0, 7); c.fill(); }
      if (W.center) { c.fillStyle = 'rgba(12,8,5,.9)'; c.beginPath(); c.arc(S / 2, S / 2, 64, 0, 7); c.fill(); c.strokeStyle = W.centerCol || '#c9a45c'; c.lineWidth = 4; c.stroke(); c.fillStyle = '#f6efe0'; c.font = '700 50px Georgia,serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(W.center, S / 2, S / 2 + 2); }
    };
    // spin so that segment idx ends up under the pointer (top) or, with a ball, the ball rests in it
    W.spin = function (idx, ms, withBall) {
      var a0 = W.a, top = -Math.PI / 2, final = top - (idx + .5) * seg; while (final < a0 + Math.PI * 8) final += Math.PI * 2;
      var b0 = Math.random() * Math.PI * 2, bFinal = top, t0 = performance.now(); W.center = '';
      if (withBall) { final = a0 + Math.PI * 6 + Math.random() * Math.PI * 2; bFinal = final + (idx + .5) * seg; while (bFinal > b0 - Math.PI * 8) bFinal -= Math.PI * 2; }
      return new Promise(function (res) {
        (function step(now) {
          var p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
          W.a = a0 + (final - a0) * e;
          if (withBall) { var be = 1 - Math.pow(1 - p, 2.2); W.ball = { a: b0 + (bFinal - b0) * be, r: p < .7 ? .96 : .96 - (.96 - .74) * ((p - .7) / .3) + Math.sin(p * 60) * .02 * (1 - p) }; }
          W.draw(); if (p < 1) requestAnimationFrame(step); else res();
        })(t0);
      });
    };
    W.draw();
    return W;
  }
  ENG.roulette = function (G) {
    G.stage.classList.add('felt');
    var Wh = wheelCanvas(G.stage, EURO.map(function (n) { var col = colorOf(n); return { label: String(n), fill: col === 'red' ? '#9e1622' : col === 'green' ? '#0d6b38' : '#161616' }; }), { font: 21, textR: .9, inner: .62, serif: true });
    var pick = 'red', opts = h('div', 'opts rtable', null, G.ctl);
    [['red', 'Red', '2×'], ['black', 'Black', '2×'], ['green', '0', '14×'], ['even', 'Even', '2×'], ['odd', 'Odd', '2×']].forEach(function (o) { var b = h('button', 'opt b-' + o[0] + (o[0] === pick ? ' on' : ''), o[1] + '<small>' + o[2] + '</small>', opts); b.dataset.v = o[0]; });
    var num = h('label', 'optnum', 'Number <input type="number" min="0" max="36" placeholder="0–36"> <small>36×</small>', opts).querySelector('input');
    num.addEventListener('keydown', function (e) { e.stopPropagation(); });
    opts.addEventListener('click', function (e) { var b = e.target.closest('.opt'); if (!b) return; pick = b.dataset.v; num.value = ''; [].forEach.call(opts.querySelectorAll('.opt'), function (x) { x.classList.toggle('on', x === b); }); });
    betBox(G); btn(G, 'SPIN', 'big spin', function () {
      var choice = num.value !== '' ? String(Math.max(0, Math.min(36, Math.floor(+num.value)))) : pick;
      play(G, 'roulette', { choice: choice }, function (d) {
        return Wh.spin(EURO.indexOf(d.number), 4200, true).then(function () { Wh.center = String(d.number); Wh.centerCol = d.color === 'red' ? '#ff4d6d' : d.color === 'green' ? '#2bd576' : '#fff'; Wh.draw(); result(G, d, d.number + ' ' + d.color); });
      });
    });
  };
  ENG.wheel = function (G) {
    var SEG = [0, 1.5, 0, 2, 0, 1.2, 0, 1.5, 0, 3, 0, 1.2, 0, 1.5, 0, 2, 0, 1.2, 0, 4], COL = { 0: '#2b2b2b', 1.2: '#f1e7cf', 1.5: '#d9c48e', 2: '#3f7a52', 3: '#2f5b8a', 4: '#8e1b25' };
    var Wh = wheelCanvas(G.stage, SEG.map(function (m) { return { label: m ? m + '×' : '—', fill: COL[m], ink: m === 1.2 || m === 1.5 ? '#2a1d0d' : '#f6efe0' }; }), { font: 28, textR: .78, pointer: true, pegs: true, serif: true });
    betBox(G); btn(G, 'SPIN', 'big spin', function () {
      play(G, 'wheel', {}, function (d) { return Wh.spin(d.idx, 3600, false).then(function () { Wh.center = d.mult ? d.mult + '×' : '✖'; Wh.centerCol = COL[d.mult]; Wh.draw(); result(G, d, d.mult ? d.mult + '×' : ''); }); });
    });
  };
  ENG.plinko = function (G) {
    var cv = h('canvas', 'pcanvas', null, G.stage), MULT = [110, 41, 10, 5, 3, 1.5, 0.9, 0.5, 0.3, 0.5, 0.9, 1.5, 3, 5, 10, 41, 110], ROWS = 16;
    cv.width = 640; cv.height = 380; var c = cv.getContext('2d'), acc = G.g.color;
    function draw(ball, hit) {
      c.clearRect(0, 0, 640, 380);
      for (var r = 0; r < ROWS; r++) for (var k = 0; k <= r + 1; k++) { var x = 320 + (k - (r + 1) / 2) * 34, y = 20 + r * 19; c.fillStyle = '#d8d9dd'; c.beginPath(); c.arc(x, y, 3.4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - 1, y - 1, 1.2, 0, 7); c.fill(); }
      MULT.forEach(function (m, i) { var x = 320 + (i - 8) * 34; c.fillStyle = i === hit ? '#f6efe0' : m >= 10 ? '#8e1b25' : m >= 1.5 ? '#b48d47' : '#3a2a1e'; c.fillRect(x - 15, 338, 30, 30); c.fillStyle = i === hit ? '#1d140c' : '#f6efe0'; c.font = '600 11px Inter,system-ui'; c.textAlign = 'center'; c.fillText(m + '×', x, 357); });
      if (ball) { c.fillStyle = '#f6efe0'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 6; c.beginPath(); c.arc(ball[0], ball[1], 8, 0, 7); c.fill(); c.shadowBlur = 0; }
    }
    draw();
    betBox(G); btn(G, 'DROP', 'big spin', function () {
      play(G, 'plinko', {}, function (d) {
        var pts = [[320, 0]], pos = 0; d.path.forEach(function (rt, r) { pos += rt; pts.push([320 + (pos - (r + 1) / 2) * 34, 20 + r * 19 + 10]); }); pts.push([320 + (d.slot - 8) * 34, 350]);
        var t0 = Date.now(), dur = 130;
        return new Promise(function (res) { var iv = setInterval(function () { var f = (Date.now() - t0) / dur, i = Math.min(pts.length - 2, Math.floor(f)), q = Math.min(1, f - i), a = pts[i], b = pts[i + 1]; draw([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - Math.sin(q * Math.PI) * 6]); if (f >= pts.length - 1) { clearInterval(iv); draw(null, d.slot); res(); } }, 16); G.timers.push(iv); })
          .then(function () { result(G, d, d.mult + '×'); });
      });
    });
  };
  ENG.dice = function (G) {
    var big = h('div', 'dbig', '50.00', G.stage), trk = h('div', 'dtrack', '<i class="zone"></i><b class="mark"></b><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span>', G.stage), over = true, target = 50;
    var row = h('div', 'dctl', '<div class="opts"><button class="opt on" data-v="over">Roll over</button><button class="opt" data-v="under">Roll under</button></div><input type="range" min="5" max="95" value="50"><div class="dinfo"></div>', G.ctl);
    var range = row.querySelector('input'), info = row.querySelector('.dinfo');
    function upd() { target = +range.value; var ch = over ? 100 - target : target; var z = trk.querySelector('.zone'); z.style.left = (over ? target : 0) + '%'; z.style.width = ch + '%'; info.innerHTML = (over ? 'Over ' : 'Under ') + '<b>' + target + '</b> · ' + ch + '% chance · pays <b>' + (96 / ch).toFixed(2) + '×</b>'; }
    range.oninput = upd; row.querySelector('.opts').onclick = function (e) { var b = e.target.closest('.opt'); if (!b) return; over = b.dataset.v === 'over'; [].forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); }); upd(); }; upd();
    betBox(G); btn(G, 'ROLL', 'big spin', function () {
      play(G, 'dice', { target: target, dir: over ? 'over' : 'under' }, function (d) {
        var t0 = Date.now(); return new Promise(function (res) { var iv = setInterval(function () { big.textContent = (Math.random() * 100).toFixed(2); big.className = 'dbig'; if (Date.now() - t0 > 700) { clearInterval(iv); res(); } }, 50); G.timers.push(iv); })
          .then(function () { big.textContent = d.roll.toFixed(2); big.className = 'dbig ' + (d.won ? 'good' : 'bad'); var mk = trk.querySelector('.mark'); mk.style.left = d.roll + '%'; mk.className = 'mark show ' + (d.won ? 'good' : 'bad'); result(G, d, 'Rolled ' + d.roll.toFixed(2)); });
      });
    });
  };
  ENG.coin = function (G) {
    var sides = G.opt.sides || ['Heads', 'Tails'], coin = h('div', 'pcoin', sides[0], G.stage), pick = 'heads', opts = h('div', 'opts', null, G.ctl);
    sides.forEach(function (s, i) { var b = h('button', 'opt' + (i ? '' : ' on'), s + ' 2×', opts); b.dataset.v = i ? 'tails' : 'heads'; });
    opts.onclick = function (e) { var b = e.target.closest('.opt'); if (!b) return; pick = b.dataset.v; [].forEach.call(opts.children, function (x) { x.classList.toggle('on', x === b); }); };
    betBox(G); btn(G, 'FLIP', 'big spin', function () {
      play(G, 'coinflip', { side: pick }, function (d) {
        coin.className = 'pcoin flip'; return wait(900).then(function () { var lab = sides[d.landed === 'tails' ? 1 : 0]; coin.textContent = lab; coin.className = 'pcoin ' + (d.won ? 'good' : 'bad'); result(G, d, lab + ' wins'); });
      });
    });
  };
  ENG.crash = function (G) {
    var icon = G.opt.icon || '🚀', disp = h('div', 'crash', '<div class="ci">' + icon + '</div><div class="cm">1.00×</div>', G.stage), ci = disp.querySelector('.ci'), cm = disp.querySelector('.cm');
    var round = null; betBox(G);
    var go = btn(G, G.opt.word ? G.opt.word + '!' : 'LAUNCH', 'big spin', function () {
      play(G, 'crash/start', {}, function (d) {
        profile(d); round = { t0: Date.now(), k: d.k || 0.00014 }; go.hidden = true; cash.hidden = false; say(G, 'Cash out before it ' + (icon === '🎈' ? 'pops' : 'blows up') + '!');
        var poll = setInterval(function () { if (!round) return clearInterval(poll); api('crash/state', {}).then(function (s) { if (round && s.done) end(s); }); }, 300), anim = setInterval(function () { if (!round) return clearInterval(anim); var m = Math.max(1, Math.floor(Math.exp(round.k * (Date.now() - round.t0)) * 100) / 100); round.m = m; cm.textContent = m.toFixed(2) + '×'; ci.style.transform = icon === '🎈' ? 'scale(' + Math.min(3.2, .8 + (m - 1) * .45) + ')' : 'translateY(' + (-Math.min(110, (m - 1) * 28)) + 'px) rotate(-8deg)'; }, 50);
        G.timers.push(poll, anim);
      });
    });
    var cash = btn(G, 'Cash out', 'big green', function () { if (!round) return; cash.disabled = true; api('crash/cashout', { mult: round.m || 1 }).then(end); }); cash.hidden = true;
    function end(d) {
      if (!round) return; round = null; go.hidden = false; cash.hidden = true; cash.disabled = false; ci.style.transform = '';
      if (d.error) return fail(G, d);
      if (d.busted) { ci.textContent = icon === '🎈' ? '💥' : '💥'; cm.textContent = (d.crashPoint || 1).toFixed(2) + '×'; profile(d); say(G, (icon === '🎈' ? 'Popped' : 'Blew up') + ' at ' + (d.crashPoint || 1).toFixed(2) + '×. <b>−' + fmt(G.bet()) + '</b>', 'bad'); setTimeout(function () { ci.textContent = icon; }, 1400); }
      else { cm.textContent = d.mult.toFixed(2) + '×'; result(G, d, 'Cashed out at ' + d.mult.toFixed(2) + '×'); }
    }
  };
  ENG.mines = function (G) {
    var grid = h('div', 'mgrid', null, G.stage), cells = [], live = false, safe = G.opt.safe || '💎', bad = G.opt.bad || '💣';
    for (var i = 0; i < 25; i++) { var b = h('button', 'mcell', '', grid); b.dataset.i = i; cells.push(b); }
    var mr = h('label', 'mcount', 'Traps <select><option>1</option><option selected>3</option><option>5</option><option>10</option><option>20</option></select>', G.ctl).querySelector('select');
    betBox(G);
    var start = btn(G, 'Start', 'big', function () {
      play(G, 'mines/start', { mines: +mr.value }, function (d) { profile(d); live = true; cells.forEach(function (c) { c.textContent = ''; c.className = 'mcell'; }); start.hidden = true; cashb.hidden = false; cashb.disabled = true; say(G, 'Pick a tile. Avoid the ' + bad + '.'); });
    });
    var cashb = btn(G, 'Cash out', 'big green', function () { G.busy = true; api('mines/cashout', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); over(d.mineField, null); result(G, d, d.mult + '×'); }); }); cashb.hidden = true;
    grid.onclick = function (e) {
      var b = e.target.closest('.mcell'); if (!b || !live || G.busy || b.classList.contains('safe')) return; G.busy = true;
      api('mines/pick', { tile: +b.dataset.i }).then(function (d) {
        G.busy = false; if (d.error) return fail(G, d);
        if (d.hit) { over(d.mineField, d.tile); profile(d); say(G, bad + ' Got caught. <b>−' + fmt(G.bet()) + '</b>', 'bad'); return; }
        b.textContent = safe; b.className = 'mcell safe'; cashb.disabled = false; cashb.textContent = 'Cash out ' + fmt(d.cashout); say(G, d.mult + '× · ' + d.picks + ' safe');
      });
    };
    function over(field, boom) { live = false; start.hidden = false; cashb.hidden = true; (field || []).forEach(function (i) { cells[i].textContent = bad; cells[i].className = 'mcell bomb' + (i === boom ? ' boom' : ''); }); }
  };
  ENG.bj = function (G) {
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable', '<div class="who">Dealer <span class="dv"></span></div><div class="row dh"></div><div class="who">You <span class="pv"></span></div><div class="row ph"></div>', G.stage);
    betBox(G);
    var deal = btn(G, 'Deal', 'big', function () { play(G, 'bj/start', {}, show); });
    var hit = btn(G, 'Hit', 'big', function () { G.busy = true; api('bj/hit', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); show(d); }); });
    var stand = btn(G, 'Stand', 'big ghost', function () { G.busy = true; api('bj/stand', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); show(d); }); });
    hit.hidden = stand.hidden = true;
    function show(d) {
      var s = d.state; profile(d); if (!s) return;
      tbl.querySelector('.dh').innerHTML = hand(s.dealer); tbl.querySelector('.ph').innerHTML = hand(s.player); tbl.querySelector('.dv').textContent = s.dealerValue; tbl.querySelector('.pv').textContent = s.playerValue;
      deal.hidden = !s.done; hit.hidden = stand.hidden = s.done;
      if (!s.done) return say(G, 'Hit or stand?');
      var r = s.result || '', pay = s.payout != null ? s.payout : (r === 'win' ? s.bet * 2 : r === 'blackjack' ? Math.floor(s.bet * 2.5) : r === 'push' ? s.bet : 0);
      result(G, { bet: s.bet, payout: pay, win: pay - s.bet, profile: d.profile }, ({ bust: 'Bust', win: 'You beat the dealer', blackjack: 'Blackjack!', push: 'Push', lose: 'Dealer wins', dealerbust: 'Dealer bust' })[r] || r);
    }
  };
  ENG.keno = function (G) {
    var board = h('div', 'kgrid', null, G.stage), picks = [];
    for (var i = 1; i <= 40; i++) { var b = h('button', 'kcell', String(i), board); b.dataset.n = i; }
    board.onclick = function (e) { var b = e.target.closest('.kcell'); if (!b || G.busy) return; var n = +b.dataset.n, at = picks.indexOf(n); if (at >= 0) picks.splice(at, 1); else if (picks.length < 10) picks.push(n); paint([], []); say(G, picks.length + ' of 10 picked'); };
    function paint(drawn, hits) { [].forEach.call(board.children, function (b) { var n = +b.dataset.n; b.className = 'kcell' + (picks.indexOf(n) >= 0 ? ' pick' : '') + (drawn.indexOf(n) >= 0 ? ' drawn' : '') + (hits.indexOf(n) >= 0 ? ' hit' : ''); }); }
    btn(G, 'Quick pick', 'ghost', function () { picks = []; while (picks.length < 6) { var n = 1 + Math.floor(Math.random() * 40); if (picks.indexOf(n) < 0) picks.push(n); } paint([], []); });
    betBox(G); btn(G, 'DRAW', 'big spin', function () {
      if (!picks.length) return say(G, 'Pick at least one number.', 'bad');
      play(G, 'g/keno', { picks: picks }, function (d) { var shown = [], k = 0; return new Promise(function (res) { var iv = setInterval(function () { shown.push(d.drawn[k++]); paint(shown, d.hits.filter(function (x) { return shown.indexOf(x) >= 0; })); if (k >= d.drawn.length) { clearInterval(iv); res(); } }, 140); G.timers.push(iv); }).then(function () { result(G, d, d.hits.length + ' hits'); }); });
    });
  };
  ENG.scratch = function (G) {
    var grid = h('div', 'sgrid', null, G.stage); for (var i = 0; i < 9; i++) h('div', 'scell', '?', grid);
    betBox(G); btn(G, 'BUY CARD', 'big spin', function () {
      [].forEach.call(grid.children, function (c) { c.className = 'scell'; c.textContent = '?'; });
      play(G, 'g/scratch', {}, function (d) { var k = 0; return new Promise(function (res) { var iv = setInterval(function () { var c = grid.children[k]; c.textContent = d.cells[k] || '·'; c.className = 'scell open' + (d.sym && d.cells[k] === d.sym ? ' win' : ''); k++; if (k >= 9) { clearInterval(iv); res(); } }, 160); G.timers.push(iv); }).then(function () { result(G, d, d.sym ? 'Three ' + d.sym : ''); }); });
    });
  };
  ENG.baccarat = function (G) {
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable', '<div class="who">Player <span class="pv"></span></div><div class="row ph"></div><div class="who">Banker <span class="bv"></span></div><div class="row bh"></div>', G.stage), side = 'player', opts = h('div', 'opts', null, G.ctl);
    [['player', 'Player 2×'], ['banker', 'Banker 1.95×'], ['tie', 'Tie 8×']].forEach(function (o, i) { var b = h('button', 'opt' + (i ? '' : ' on'), o[1], opts); b.dataset.v = o[0]; });
    opts.onclick = function (e) { var b = e.target.closest('.opt'); if (!b) return; side = b.dataset.v; [].forEach.call(opts.children, function (x) { x.classList.toggle('on', x === b); }); };
    betBox(G); btn(G, 'Deal', 'big', function () {
      play(G, 'g/baccarat', { side: side }, function (d) { tbl.querySelector('.ph').innerHTML = hand(d.player); tbl.querySelector('.bh').innerHTML = hand(d.banker); tbl.querySelector('.pv').textContent = d.pt; tbl.querySelector('.bv').textContent = d.bt; result(G, d, (d.winner || '').replace(/^./, function (x) { return x.toUpperCase(); }) + ' wins'); });
    });
  };
  ENG.shell = function (G) {
    G.stage.classList.add('felt');
    var row = h('div', 'cups', '<button data-i="0">🥤</button><button data-i="1">🥤</button><button data-i="2">🥤</button>', G.stage); betBox(G); say(G, 'Place a bet, then pick a cup.');
    row.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; [].forEach.call(row.children, function (c) { c.textContent = '🥤'; c.className = ''; }); row.classList.add('shuffle');
      play(G, 'g/shell', { pick: +b.dataset.i }, function (d) { return wait(700).then(function () { row.classList.remove('shuffle'); row.children[d.prize].textContent = '🔴'; row.children[d.prize].className = 'ball'; b.className += ' picked'; result(G, d, d.won ? 'Found it' : 'It was the other cup'); }); }); };
  };
  ENG.penalty = function (G) {
    G.stage.classList.add('pitch');
    var goal = h('div', 'goal', '<button data-i="0">↖</button><button data-i="1">⬆</button><button data-i="2">↗</button><div class="keeper">🧤</div>', G.stage); betBox(G); say(G, 'Place a bet, then pick a corner.');
    goal.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var kp = goal.querySelector('.keeper'); kp.style.left = '';
      play(G, 'g/penalty', { aim: +b.dataset.i }, function (d) { kp.style.left = (16 + d.keeper * 34) + '%'; b.classList.add('aim'); return wait(650).then(function () { b.classList.remove('aim'); result(G, d, d.outcome === 'goal' ? '⚽ GOAL!' : d.outcome === 'saved' ? '🧤 Saved' : 'Missed the net'); }); }); };
  };
  ENG.war = function (G) {
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable', '<div class="who">Dealer</div><div class="row dh"></div><div class="who">You</div><div class="row ph"></div>', G.stage); betBox(G);
    var deal = btn(G, 'Deal', 'big', function () { play(G, 'g/war/deal', {}, show); });
    var go = btn(G, 'Go to war', 'big red', function () { G.busy = true; api('g/war/go', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); show(d); }); });
    var sur = btn(G, 'Surrender (half back)', 'ghost', function () { G.busy = true; api('g/war/surrender', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); show(d); }); });
    go.hidden = sur.hidden = true;
    function show(d) { profile(d); tbl.querySelector('.dh').innerHTML = card(d.dc) + (d.dc2 ? card(d.dc2) : ''); tbl.querySelector('.ph').innerHTML = card(d.pc) + (d.pc2 ? card(d.pc2) : ''); var tie = !!d.tie; deal.hidden = tie; go.hidden = sur.hidden = !tie; if (tie) return say(G, 'A tie! Go to war or surrender.'); result(G, d, d.surrendered ? 'Surrendered' : d.war ? 'War!' : ''); }
  };
  ENG.hilo = function (G) {
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable hilo', '<div class="row cc">' + card(null) + '</div><div class="hm">1.00×</div>', G.stage); betBox(G);
    var start = btn(G, 'Deal', 'big', function () { play(G, 'g/hilo/start', {}, view); });
    var hi = btn(G, 'Higher', 'big', function () { guess('hi'); }), lo = btn(G, 'Lower', 'big', function () { guess('lo'); }), cash = btn(G, 'Cash out', 'big green', function () { G.busy = true; api('g/hilo/cash', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); finish(); result(G, d, d.mult + '×'); }); });
    hi.hidden = lo.hidden = cash.hidden = true;
    function guess(dir) { G.busy = true; api('g/hilo/guess', { dir: dir }).then(function (d) { G.busy = false; if (d.error) return fail(G, d); if (d.next) tbl.querySelector('.cc').innerHTML = card(d.next); if (d.ok && d.card && d.won && !d.payout && d.payout !== 0) return view(d); if (d.won === false) { finish(); result(G, d, 'Wrong call'); return; } if (d.maxed) { finish(); result(G, d, 'Maxed out!'); return; } view(d); }); }
    function view(d) { profile(d); tbl.querySelector('.cc').innerHTML = card(d.card); tbl.querySelector('.hm').textContent = (d.mult || 1).toFixed(2) + '×'; start.hidden = true; hi.hidden = lo.hidden = false; cash.hidden = !(d.steps > 0); hi.disabled = !d.hi; lo.disabled = !d.lo; hi.textContent = 'Higher' + (d.hi ? ' → ' + d.hi.toFixed(2) + '×' : ''); lo.textContent = 'Lower' + (d.lo ? ' → ' + d.lo.toFixed(2) + '×' : ''); say(G, d.steps ? d.steps + ' right so far' : 'Higher or lower?'); }
    function finish() { start.hidden = false; hi.hidden = lo.hidden = cash.hidden = true; }
  };
  ENG.poker = function (G) {
    G.stage.classList.add('felt');
    var row = h('div', 'cardtable poker', '<div class="row ph"></div><div class="who hint"></div>', G.stage), held = [false, false, false, false, false], live = false; betBox(G);
    var deal = btn(G, 'Deal', 'big', function () { play(G, 'g/poker/deal', {}, function (d) { profile(d); live = true; held = [false, false, false, false, false]; paint(d.hand); row.querySelector('.hint').textContent = d.hint && d.hint !== 'Nothing' ? 'You have: ' + d.hint + ' · tap cards to hold' : 'Tap the cards to hold'; deal.hidden = true; draw.hidden = false; say(G, 'Hold the cards you want to keep, then draw.'); }); });
    var draw = btn(G, 'Draw', 'big', function () { G.busy = true; api('g/poker/draw', { holds: held }).then(function (d) { G.busy = false; if (d.error) return fail(G, d); live = false; paint(d.hand); row.querySelector('.hint').textContent = d.name || 'No hand'; deal.hidden = false; draw.hidden = true; result(G, d, d.name || ''); }); }); draw.hidden = true;
    function paint(cards) { row.querySelector('.ph').innerHTML = cards.map(function (c, i) { return '<button class="hold' + (held[i] ? ' on' : '') + '" data-i="' + i + '">' + card(c) + '<small>' + (held[i] ? 'HELD' : '') + '</small></button>'; }).join(''); row._cards = cards; }
    row.onclick = function (e) { var b = e.target.closest('.hold'); if (!b || !live) return; held[+b.dataset.i] = !held[+b.dataset.i]; paint(row._cards); };
  };
})();
