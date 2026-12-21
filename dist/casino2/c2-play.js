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

  // ---------------------------------------------------------------- sound: real recordings (Kenney Casino Audio, CC0)
  var AC = null, BUF = {}, VAR = { cardSlide: 4, cardPlace: 3, chipLay: 3, chipsStack: 3, chipsCollide: 2, chipsHandle: [1, 3], diceThrow: 2 };
  function ac() { if (!AC) { var A = window.AudioContext || window.webkitAudioContext; if (A) AC = new A(); } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function load(name) { if (BUF[name]) return BUF[name]; BUF[name] = fetch('/casino2/real/sfx/' + name + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (b) { return new Promise(function (res, rej) { ac().decodeAudioData(b, res, rej); }); }).catch(function () { return null; }); return BUF[name]; }
  function sfx(name, vol, rate) {
    var a = ac(); if (!a) return; var v = VAR[name], file = name;
    if (v) { var list = Array.isArray(v) ? v : Array.from({ length: v }, function (_, i) { return i + 1; }); file = name + list[Math.floor(Math.random() * list.length)]; }
    load(file).then(function (buf) { if (!buf) return; var src = a.createBufferSource(), g = a.createGain(); src.buffer = buf; src.playbackRate.value = (rate || 1) * (.96 + Math.random() * .08); g.gain.value = vol == null ? .8 : vol; src.connect(g); g.connect(a.destination); src.start(); });
  }
  ['cardSlide1', 'cardPlace1', 'chipLay1', 'chipsStack1', 'chipsCollide1', 'chipsHandle1', 'reelSpin', 'reelStop', 'lever', 'coinsPour', 'ballRoll', 'wheelTick'].forEach(function (n) { addEventListener('pointerdown', function once() { removeEventListener('pointerdown', once); load(n); }, { once: true }); });
  var REAL = '/casino2/real/';

  // ---------------------------------------------------------------- shared pieces
  var lastBet = 1000;
  function balance() { var b = document.getElementById('c2bal'); return +(b && b.dataset.v) || 0; }
  function btn(G, label, cls, fn, parent) { var b = h('button', 'btn ' + (cls || ''), label, parent || G.ctl); b.onclick = function () { if (!G.busy) fn(b); }; return b; }
  function say(G, html, kind) { G.msg.className = 'pmsg ' + (kind || ''); G.msg.innerHTML = html; }
  function profile(d) { if (d && d.profile && d.profile.coins != null && U()) U().setBalance(d.profile.coins); }
  function fail(G, d) { profile(d); say(G, esc(errText(d)), 'bad'); G.busy = false; }
  function play(G, path, body, then) {
    if (G.busy || G.lock) return; var bet = G.bet ? G.bet() : 0; if (G.bet && bet < 1) return say(G, 'Put some chips on the table first.', 'bad');
    G.busy = true; G.stake = bet; say(G, ''); body = body || {}; if (G.bet) body.bet = bet;
    return api(path, body).then(function (d) {
      // a round left open earlier (panel closed mid-hand): close it out on the server, then deal again
      if (d.error === 'in-progress' && G.finishOld && !body._retry) { body._retry = 1; return G.finishOld().then(function () { return api(path, body); }); }
      return d;
    }).then(function (d) { if (G.closed) return; if (d.error) return fail(G, d); return Promise.resolve(then(d)).then(function () { G.busy = false; }, function (e) { G.busy = false; console.error(e); }); });
  }
  function result(G, d, extra) {
    profile(d); if (d.bet == null) d.bet = G.stake || 0; var net = d.win != null ? d.win : (d.payout || 0) - (d.bet || 0);
    if (net > 0) { say(G, (extra ? extra + ' · ' : '') + 'You win <b>' + fmt(net) + '</b>', 'good'); U().win(d.payout || net, d.mult || (d.bet ? d.payout / d.bet : 0)); }
    else if (net === 0 && d.payout) say(G, (extra ? extra + ' · ' : '') + 'Push. Your bet stays.', '');
    else say(G, (extra ? extra + ' · ' : '') + 'The house wins <b>' + fmt(d.bet || 0) + '</b>', 'bad');
    return settle(G, net);
  }

  // ---------------------------------------------------------------- chips: a tray, a betting spot, a real stack
  var DEN = [[100000, 'c4'], [10000, 'c3'], [1000, 'c2'], [100, 'c1']];
  function chipsFor(amount) { var out = []; DEN.forEach(function (d) { var n = Math.floor(amount / d[0]); amount -= n * d[0]; for (var i = 0; i < n; i++) out.push(d[1]); }); return out.reverse(); }
  function stackHTML(amount, cls) {
    var list = chipsFor(amount), shown = list.slice(-14);
    return '<div class="stack ' + (cls || '') + '">' + shown.map(function (c, i) { return '<img src="' + REAL + 'chip-' + c + '.webp" alt="" style="bottom:' + (i * 5) + 'px">'; }).join('') + (amount ? '<span class="amt">' + fmt(amount) + '</span>' : '') + '</div>';
  }
  // fly an image from one element to another (used for chips and payouts)
  function fly(src, fromEl, toEl, ms, size) {
    var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect(), img = h('img', 'flychip', null, document.body); img.src = src; size = size || 42;
    img.style.cssText = 'left:' + (a.left + a.width / 2 - size / 2) + 'px;top:' + (a.top + a.height / 2 - size / 2) + 'px;width:' + size + 'px';
    var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    var an = img.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(' + dx * .5 + 'px,' + (dy * .5 - 40) + 'px) scale(1.08)', offset: .5 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)' }], { duration: ms || 300, easing: 'cubic-bezier(.3,.1,.3,1)' });
    return new Promise(function (r) { an.onfinish = function () { img.remove(); r(); }; });
  }
  function betBox(G, opt) {
    opt = opt || {};
    G.amt = Math.min(lastBet, Math.max(100, balance() || lastBet));
    var tray = h('div', 'tray', '<div class="betread"><small>Your bet</small><b class="betv"></b><input type="number" class="betin" min="1" step="1" inputmode="numeric" aria-label="Type a bet" hidden></div>' +
      '<div class="rack">' + DEN.slice().reverse().map(function (d) { return '<button class="rchip" data-a="' + d[0] + '" aria-label="Add ' + fmt(d[0]) + '"><img src="' + REAL + 'chip-' + d[1] + '.webp" alt=""></button>'; }).join('') +
      '<button class="rchip" data-k="max" aria-label="All in"><img src="' + REAL + 'chip-cmax.webp" alt=""></button><button class="rchip clr" data-k="clr" aria-label="Take chips back"><img src="' + REAL + 'chip-cclr.webp" alt=""></button></div>', G.ctl);
    var bv = tray.querySelector('.betv'), inp = tray.querySelector('.betin');
    G.spot = opt.spot || (opt.noSpot ? null : h('div', 'betspot', '<i>BET</i>', G.stage));
    G.render = function () { bv.textContent = fmt(G.amt); if (G.spot) { var old = G.spot.querySelector('.stack'); if (old) old.remove(); if (G.amt) G.spot.insertAdjacentHTML('beforeend', stackHTML(G.amt)); } if (G.onBet) G.onBet(G.amt); };
    G.moveSpot = function (el) { if (G.spot) { var st = G.spot.querySelector('.stack'); if (st) st.remove(); G.spot.classList.remove('hasbet'); } G.spot = el; G.spot.classList.add('hasbet'); G.render(); };
    tray.addEventListener('click', function (e) {
      var b = e.target.closest('.rchip'); if (!b || G.busy || G.lock) return; var bal = balance();
      if (b.dataset.k === 'clr') { if (!G.amt) return; sfx('chipsHandle', .7); G.amt = 0; G.render(); return; }
      var add = b.dataset.k === 'max' ? Math.max(0, bal - G.amt) : +b.dataset.a; if (G.amt + add > bal) add = Math.max(0, bal - G.amt); if (!add) return U().toast('That is everything you have on you.', 'bad');
      G.amt += add; lastBet = G.amt;
      var target = G.spot || bv; fly(b.querySelector('img').src, b, target, 280).then(function () { sfx(add >= 10000 ? 'chipsStack' : 'chipLay', .75); G.render(); });
    });
    bv.onclick = function () { if (G.busy || G.lock) return; inp.hidden = false; bv.hidden = true; inp.value = G.amt; inp.focus(); inp.select(); };
    function typed() { var v = Math.max(0, Math.floor(+inp.value || 0)); inp.hidden = true; bv.hidden = false; if (v !== G.amt) { G.amt = Math.min(v, balance() || v); lastBet = G.amt || lastBet; sfx('chipsStack', .6); G.render(); } }
    inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') typed(); }); inp.addEventListener('blur', typed);
    G.bet = function () { return G.amt; };
    G.render(); return tray;
  }
  // after a round: the dealer takes a losing bet, or slides the winnings next to it and pushes both back to you
  function settle(G, net) {
    if (!G.spot || !G.amt) return Promise.resolve(); var st = G.spot.querySelector('.stack'); if (!st) return Promise.resolve();
    G.lock = true; var keep = G.amt;
    function rebet() { return wait(250).then(function () { G.lock = false; G.amt = Math.min(keep, balance() || keep); G.render(); var s2 = G.spot && G.spot.querySelector('.stack'); if (s2) { s2.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); sfx('chipsStack', .5); } }); }
    if (net < 0) {
      return wait(500).then(function () { sfx('chipsCollide', .7); var an = st.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-160px) scale(.9)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }); return new Promise(function (r) { an.onfinish = r; }); }).then(function () { st.remove(); }).then(rebet);
    }
    if (net > 0) {
      var pay = h('div', 'paystack', stackHTML(Math.max(100, Math.round(net)), 'win'), G.spot);
      pay.animate([{ transform: 'translateY(-150px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }); sfx('chipsStack', .8);
      return wait(1300).then(function () { sfx('chipsHandle', .7); var a1 = st.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(140px)', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' }); pay.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(140px)', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' }); return new Promise(function (r) { a1.onfinish = r; }); })
        .then(function () { st.remove(); pay.remove(); }).then(rebet);
    }
    G.lock = false; return Promise.resolve();
  }

  // ---------------------------------------------------------------- cards: dealt from a shoe, sliding and turning over
  var RK = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }, SUL = { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' }, SUN = ['S', 'H', 'D', 'C'];
  function cardKey(c) { if (!c || c.hidden) return 'back'; var r = c.n != null ? c.n : c.r, s = typeof c.s === 'number' ? SUN[c.s] : SUL[c.s] || c.s; return (RK[r] || r) + s; }
  function cardEl(key) { var e = h('div', 'rcard'); e.innerHTML = '<div class="in"><img class="face" alt=""><img class="cback" src="' + REAL + 'cards/back.webp" alt=""></div>'; setFace(e, key); return e; }
  function setFace(e, key) { e.dataset.k = key; if (key !== 'back') { e.querySelector('.face').src = REAL + 'cards/' + key + '.webp'; e.querySelector('.face').alt = key; } }
  function shoe(G) { if (!G.shoe) G.shoe = h('div', 'shoe', '<img src="' + REAL + 'cards/back.webp" alt="">', G.stage); return G.shoe; }
  function Hand(G, row) { this.G = G; this.row = row; this.els = []; }
  // deal one card into the next slot: it slides from the shoe face down, then turns over
  Hand.prototype.deal = function (c) {
    var key = cardKey(c), e = cardEl(key); this.row.appendChild(e); this.els.push(e);
    var s = shoe(this.G).getBoundingClientRect(), r = e.getBoundingClientRect(), dx = s.left - r.left, dy = s.top - r.top; sfx('cardSlide', .7);
    var an = e.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(-70deg) scale(.7)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.75,.3,1)' });
    return new Promise(function (res) { an.onfinish = function () { sfx('cardPlace', .55); if (key !== 'back') setTimeout(function () { e.classList.add('up'); res(); }, 60); else res(); }; });
  };
  Hand.prototype.flip = function (i, c) { var e = this.els[i], key = cardKey(c); if (!e || e.dataset.k === key) return Promise.resolve(); setFace(e, key); sfx('cardPlace', .5); e.classList.add('up'); return wait(320); };
  Hand.prototype.replace = function (i, c) {
    var e = this.els[i], key = cardKey(c), self = this; if (!e) return this.deal(c);
    sfx('cardSlide', .6); var out = e.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60px) rotate(8deg)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
    return new Promise(function (res) { out.onfinish = function () { var n = cardEl(key); self.row.replaceChild(n, e); self.els[i] = n; var s = shoe(self.G).getBoundingClientRect(), r = n.getBoundingClientRect(); var an = n.animate([{ transform: 'translate(' + (s.left - r.left) + 'px,' + (s.top - r.top) + 'px) rotate(-70deg) scale(.7)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.75,.3,1)' }); an.onfinish = function () { sfx('cardPlace', .5); setTimeout(function () { n.classList.add('up'); res(); }, 60); }; }; });
  };
  Hand.prototype.clear = function () {
    var els = this.els; this.els = []; if (!els.length) return Promise.resolve(); sfx('cardShuffle', .35);
    return Promise.all(els.map(function (e, i) { var an = e.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-260px,-120px) rotate(-30deg)', opacity: 0 }], { duration: 320, delay: i * 40, easing: 'ease-in', fill: 'forwards' }); return new Promise(function (r) { an.onfinish = function () { e.remove(); r(); }; }); }));
  };
  // bring a hand up to date with what the server says: turn over hidden cards, then deal new ones
  Hand.prototype.sync = function (cards) {
    var self = this, p = Promise.resolve();
    (cards || []).forEach(function (c, i) { if (i < self.els.length) { if (self.els[i].dataset.k !== cardKey(c)) p = p.then(function () { return self.flip(i, c); }); } else p = p.then(function () { return self.deal(c); }).then(function () { return wait(120); }); });
    return p;
  };
  function seq(steps) { return steps.reduce(function (p, f) { return p.then(f).then(function () { return wait(110); }); }, Promise.resolve()); }

  // ---------------------------------------------------------------- the engines
  var ENG = {};
  // ---- slots: a real cabinet, reel strips that spin down and bounce, meters, a lever
  var SYMIMG = { '🍒': 'cherry', '🍋': 'lemon', '🔔': 'bell', '⭐': 'bar', '💎': 'bar2', '7️⃣': '7', '🎰': 'jackpot' };
  ENG.slots = function (G) {
    var POOL = ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣', '🎰'], PAY = [['🎰', 150], ['7️⃣', 50], ['💎', 20], ['⭐', 10], ['🔔', 6], ['🍋', 4], ['🍒', 3]], SH = 84;
    function img(e) { return '<img src="' + REAL + 'sym-' + SYMIMG[e] + '.webp" alt="' + e + '">'; }
    function rnd() { return POOL[Math.floor(Math.random() * POOL.length)]; }
    G.stage.classList.add('cabinet');
    var cab = h('div', 'cab', '<div class="topbox"><div class="led"><small>JACKPOT</small><b class="jpv">——</b></div></div>' +
      '<div class="reelwin"><div class="payline"></div></div>' +
      '<div class="meters"><div class="led"><small>CREDIT</small><b class="crv"></b></div><div class="led"><small>BET</small><b class="btv"></b></div><div class="led"><small>WIN</small><b class="wnv">0</b></div></div>' +
      '<div class="paytab">' + PAY.map(function (x) { return '<span>' + img(x[0]) + img(x[0]) + img(x[0]) + '<b>' + x[1] + '</b></span>'; }).join('') + '<span class="two">any two <b>1.5</b></span></div>', G.stage);
    var win = cab.querySelector('.reelwin'), reels = [];
    for (var i = 0; i < 3; i++) { var r = h('div', 'reel', '<div class="strip"></div>', win); var strip = r.firstChild; var syms = [rnd(), rnd(), rnd()]; strip.innerHTML = syms.map(function (e) { return '<div class="sy">' + img(e) + '</div>'; }).join(''); reels.push({ el: r, strip: strip, syms: syms }); }
    var lever = h('button', 'lever', '<i></i><b></b>', G.stage); lever.setAttribute('aria-label', 'Pull the lever');
    var crv = cab.querySelector('.crv'), btv = cab.querySelector('.btv'), wnv = cab.querySelector('.wnv');
    G.onBet = function (a) { btv.textContent = fmt(a); crv.textContent = fmt(balance()); };
    betBox(G, { noSpot: true }); var spinB = btn(G, 'SPIN', 'big spin', go); lever.onclick = function () { if (!G.busy) go(); };
    function go() {
      lever.classList.remove('pull'); void lever.offsetWidth; lever.classList.add('pull'); sfx('lever', .8); wnv.textContent = '0'; cab.classList.remove('won');
      play(G, 'slots', {}, function (d) {
        crv.textContent = fmt((d.profile && d.profile.coins) != null ? d.profile.coins - (d.payout || 0) : balance());
        sfx('reelSpin', .45);
        return Promise.all(reels.map(function (R, i) { return spinReel(R, d.reels[i], 900 + i * 420); })).then(function () {
          if (d.jackpotPool) cab.querySelector('.jpv').textContent = fmt(d.jackpotPool);
          if (d.payout > 0) { cab.classList.add('won'); sfx('coinsPour', .7); return countUp(wnv, d.payout, 900).then(function () { result(G, d, d.jackpot ? 'PROGRESSIVE JACKPOT ' + fmt(d.jackpot) : d.line); crv.textContent = fmt(balance()); }); }
          result(G, d, d.line); crv.textContent = fmt(balance());
        });
      });
    }
    // a reel: a long strip of symbols scrolls down fast, slows, overshoots a little and settles on the result
    function spinReel(R, final, ms) {
      var SH = (R.el.querySelector('.sy') || {}).offsetHeight || 84;
      var n = 24 + Math.round(ms / 70), list = [rnd(), final, rnd()];   // the first three: above, on the line, below
      for (var k = 0; k < n; k++) list.push(rnd());
      var all = list.concat(R.syms); R.strip.innerHTML = all.map(function (e) { return '<div class="sy">' + img(e) + '</div>'; }).join('');
      var start = -(all.length - 3) * SH; R.strip.style.transform = 'translateY(' + start + 'px)'; R.el.classList.add('spinning');
      return new Promise(function (res) {
        var t0 = performance.now();
        (function step(now) {
          var p = Math.min(1, (now - t0) / ms), e = p < 1 ? 1 - Math.pow(1 - p, 3) : 1, y = start * (1 - e);
          if (p > .82) R.el.classList.remove('spinning');
          R.strip.style.transform = 'translateY(' + y + 'px)';
          if (p < 1) requestAnimationFrame(step);
          else { sfx('reelStop', .7); R.strip.animate([{ transform: 'translateY(' + (y + 14) + 'px)' }, { transform: 'translateY(' + (y - 5) + 'px)' }, { transform: 'translateY(' + y + 'px)' }], { duration: 260, easing: 'ease-out' }); R.syms = [list[0], final, list[2]]; setTimeout(function () { R.strip.innerHTML = R.syms.map(function (e) { return '<div class="sy">' + img(e) + '</div>'; }).join(''); R.strip.style.transform = 'translateY(0)'; res(); }, 270); }
        })(t0);
      });
    }
    function countUp(el, to, ms) { var t0 = performance.now(); return new Promise(function (res) { (function s(now) { var p = Math.min(1, (now - t0) / ms); el.textContent = fmt(Math.round(to * p)); if (p < 1) requestAnimationFrame(s); else res(); })(t0); }); }
  };

  // ---- roulette: the rendered wheel turns, the ball rolls and drops; bets go on a real layout
  var EURO = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  function colorOf(n) { return n === 0 ? 'green' : REDS.indexOf(n) >= 0 ? 'red' : 'black'; }
  ENG.roulette = function (G) {
    G.stage.classList.add('felt', 'rtablewrap');
    var wheel = h('div', 'rwheel', '<img class="turn" src="' + REAL + 'roulette-wheel.webp" alt="Roulette wheel"><img class="bowl" src="' + REAL + 'roulette-bowl.webp" alt=""><img class="ball" src="' + REAL + 'roulette-ball.webp" alt="">', G.stage);
    var turn = wheel.querySelector('.turn'), ball = wheel.querySelector('.ball');
    var lay = h('div', 'rlayout', null, G.stage), cells = {};
    var zero = h('button', 'rc green z', '0', lay); zero.dataset.v = '0'; cells['0'] = zero;
    var grid = h('div', 'rgrid', null, lay);
    for (var col = 0; col < 12; col++) for (var row = 2; row >= 0; row--) { var n = col * 3 + row + 1, b = h('button', 'rc ' + colorOf(n), String(n), grid); b.dataset.v = String(n); b.style.gridColumn = col + 1; b.style.gridRow = 3 - row; cells[n] = b; }
    var outs = h('div', 'routs', null, lay);
    [['even', 'EVEN'], ['red', '<i class="dia red"></i>'], ['black', '<i class="dia black"></i>'], ['odd', 'ODD']].forEach(function (o) { var b = h('button', 'rc out', o[1], outs); b.dataset.v = o[0]; cells[o[0]] = b; });
    var pick = 'red'; lay.addEventListener('click', function (e) { var b = e.target.closest('.rc'); if (!b || G.busy || G.lock) return; pick = b.dataset.v; G.moveSpot(b); sfx('chipsHandle', .5); });
    betBox(G, { spot: cells.red }); G.moveSpot(cells.red);
    var ang = 0, ballA = 0, ballR = 1.06; function place() { turn.style.transform = 'rotate(' + ang + 'rad)'; var R = wheel.clientWidth / 2.444; ball.style.transform = 'translate(' + Math.cos(ballA) * R * ballR + 'px,' + Math.sin(ballA) * R * ballR + 'px)'; }
    // idle: the wheel always turns slowly, like a real table between spins
    var idle = setInterval(function () { if (!G.spinning) { ang += .004; place(); } }, 40); G.timers.push(idle); ball.style.opacity = 0;
    btn(G, 'SPIN', 'big spin', function () {
      play(G, 'roulette', { choice: pick === 'green' ? '0' : pick }, function (d) {
        var old = lay.querySelector('.dolly'); if (old) old.remove();
        G.spinning = true; ball.style.opacity = 1; sfx('ballRoll', .8);
        var seg = Math.PI * 2 / 37, idx = EURO.indexOf(d.number), a0 = ang, final = a0 + Math.PI * 4 + Math.random() * Math.PI * 2, pocket = final - Math.PI / 2 + idx * seg;   // where pocket idx sits once the wheel stops
        var b0 = ballA, bFinal = pocket; while (bFinal > b0 - Math.PI * 8) bFinal -= Math.PI * 2; var b0 = ballA, bFinal = pocket; while (bFinal > b0 - Math.PI * 8) bFinal -= Math.PI * 2;
        var t0 = performance.now(), ms = 4300;
        return new Promise(function (res) {
          (function step(now) {
            var p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3), be = 1 - Math.pow(1 - p, 2.3);
            ang = a0 + (final - a0) * e; ballA = b0 + (bFinal - b0) * be;
            ballR = p < .72 ? 1.06 : p < .9 ? 1.06 - (1.06 - .69) * ((p - .72) / .18) + Math.abs(Math.sin(p * 70)) * .05 * (1 - p) * 4 : .69;
            place(); if (p < 1) requestAnimationFrame(step); else res();
          })(t0);
        }).then(function () {
          G.spinning = false; ballA = ang - Math.PI / 2 + idx * seg; // the ball now rides in its pocket
          var follow = setInterval(function () { if (G.spinning) return clearInterval(follow); ballA = ang - Math.PI / 2 + idx * seg; place(); }, 40); G.timers.push(follow);
          var c = cells[d.number]; if (c) h('span', 'dolly', null, c);
          return result(G, d, d.number + ' ' + d.color);
        });
      });
    });
  };

  // ---- the Big Six wheel: a pegged wheel and a leather clapper that ticks over every peg
  ENG.wheel = function (G) {
    G.stage.classList.add('felt');
    var box = h('div', 'sixwrap', '<img class="six" src="' + REAL + 'bigsix-wheel.webp" alt="Big Six wheel"><i class="clap"></i>', G.stage), six = box.querySelector('.six'), clap = box.querySelector('.clap');
    var SEG = 20, seg = 360 / SEG, ang = 0; betBox(G);
    btn(G, 'SPIN', 'big spin', function () {
      play(G, 'wheel', {}, function (d) {
        var final = ang - (ang % 360) - 360 * 4 - (d.idx * seg), from = ang, t0 = performance.now(), ms = 4200, lastPeg = Math.floor((from + seg / 2) / seg);
        return new Promise(function (res) {
          (function step(now) {
            var p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3); ang = from + (final - from) * e; six.style.transform = 'rotate(' + ang + 'deg)';
            var peg = Math.floor((ang + seg / 2) / seg); if (peg !== lastPeg) { lastPeg = peg; clap.classList.remove('kick'); void clap.offsetWidth; clap.classList.add('kick'); sfx('wheelTick', .25, 1.6); }
            if (p < 1) requestAnimationFrame(step); else res();
          })(t0);
        }).then(function () { return result(G, d, d.mult ? d.mult + ' to 1' : ''); });
      });
    });
  };

  // ---- blackjack: dealt from the shoe in the real order; the hole card turns when the dealer plays
  ENG.bj = function (G) {
    G.finishOld = function () { return api('bj/stand', {}); };
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable', '<div class="who">Dealer <span class="dv"></span></div><div class="row dh"></div><div class="arc">BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17</div><div class="row ph"></div><div class="who">You <span class="pv"></span></div>', G.stage);
    var D = new Hand(G, tbl.querySelector('.dh')), Pl = new Hand(G, tbl.querySelector('.ph')); shoe(G);
    betBox(G);
    var deal = btn(G, 'DEAL', 'big spin', function () { Promise.all([D.clear(), Pl.clear()]).then(function () { tbl.querySelector('.dv').textContent = tbl.querySelector('.pv').textContent = ''; play(G, 'bj/start', {}, function (d) { return show(d, true); }); }); });
    var hit = btn(G, 'Hit', 'big', function () { G.busy = true; api('bj/hit', {}).then(function (d) { if (d.error) return fail(G, d); show(d).then(function () { G.busy = false; }); }); });
    var stand = btn(G, 'Stand', 'big ghost', function () { G.busy = true; api('bj/stand', {}).then(function (d) { if (d.error) return fail(G, d); show(d).then(function () { G.busy = false; }); }); });
    hit.hidden = stand.hidden = true;
    function show(d, first) {
      var s = d.state; profile(d); if (!s) return Promise.resolve(); hit.hidden = stand.hidden = true;
      var p = first ? seq([function () { return Pl.deal(s.player[0]); }, function () { return D.deal(s.dealer[0]); }, function () { return Pl.deal(s.player[1]); }, function () { return D.deal(s.dealer[1]); }]).then(function () { return Pl.sync(s.player); }).then(function () { return D.sync(s.dealer); })
                    : Pl.sync(s.player).then(function () { return D.sync(s.dealer); });
      return p.then(function () {
        tbl.querySelector('.dv').textContent = s.dealerValue; tbl.querySelector('.pv').textContent = s.playerValue;
        deal.hidden = !s.done; hit.hidden = stand.hidden = s.done;
        if (!s.done) { say(G, 'Hit or stand?'); return; }
        var r = s.result || '', pay = s.payout != null ? s.payout : (r === 'win' ? s.bet * 2 : r === 'blackjack' ? Math.floor(s.bet * 2.5) : r === 'push' ? s.bet : 0);
        return result(G, { bet: s.bet, payout: pay, win: pay - s.bet, profile: d.profile }, ({ bust: 'Bust', win: 'You beat the dealer', blackjack: 'Blackjack', push: 'Push', lose: 'Dealer wins', dealerbust: 'Dealer busts' })[r] || r);
      });
    }
  };
  ENG.baccarat = function (G) {
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable bac', '<div class="bside"><div class="who">Player <span class="pv"></span></div><div class="row ph"></div></div><div class="bside"><div class="who">Banker <span class="bv"></span></div><div class="row bh"></div></div>', G.stage), side = 'player';
    var spots = h('div', 'bspots', '<button class="bspot" data-v="player">PLAYER<small>1 to 1</small></button><button class="bspot" data-v="tie">TIE<small>8 to 1</small></button><button class="bspot" data-v="banker">BANKER<small>0.95 to 1</small></button>', G.stage);
    var Pl = new Hand(G, tbl.querySelector('.ph')), B = new Hand(G, tbl.querySelector('.bh')); shoe(G);
    betBox(G, { spot: spots.children[0] }); G.moveSpot(spots.children[0]);
    spots.onclick = function (e) { var b = e.target.closest('.bspot'); if (!b || G.busy || G.lock) return; side = b.dataset.v; G.moveSpot(b); sfx('chipsHandle', .5); };
    btn(G, 'DEAL', 'big spin', function () {
      Promise.all([Pl.clear(), B.clear()]).then(function () {
        tbl.querySelector('.pv').textContent = tbl.querySelector('.bv').textContent = '';
        play(G, 'g/baccarat', { side: side }, function (d) {
          return seq([function () { return Pl.deal(d.player[0]); }, function () { return B.deal(d.banker[0]); }, function () { return Pl.deal(d.player[1]); }, function () { return B.deal(d.banker[1]); }])
            .then(function () { return d.player[2] ? wait(300).then(function () { return Pl.deal(d.player[2]); }) : 0; }).then(function () { return d.banker[2] ? wait(300).then(function () { return B.deal(d.banker[2]); }) : 0; })
            .then(function () { tbl.querySelector('.pv').textContent = d.pt; tbl.querySelector('.bv').textContent = d.bt; return result(G, d, (d.winner || '').replace(/^./, function (x) { return x.toUpperCase(); }) + ' wins'); });
        });
      });
    });
  };
  ENG.war = function (G) {
    G.finishOld = function () { return api('g/war/surrender', {}); };
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable', '<div class="who">Dealer</div><div class="row dh"></div><div class="row ph"></div><div class="who">You</div>', G.stage); shoe(G);
    var D = new Hand(G, tbl.querySelector('.dh')), Pl = new Hand(G, tbl.querySelector('.ph')); betBox(G);
    var deal = btn(G, 'DEAL', 'big spin', function () { Promise.all([D.clear(), Pl.clear()]).then(function () { play(G, 'g/war/deal', {}, function (d) { return seq([function () { return Pl.deal(d.pc); }, function () { return D.deal(d.dc); }]).then(function () { return show(d); }); }); }); });
    var go = btn(G, 'Go to war', 'big red', function () { G.busy = true; api('g/war/go', {}).then(function (d) { if (d.error) return fail(G, d); seq([function () { return Pl.deal(d.pc2); }, function () { return D.deal(d.dc2); }]).then(function () { G.busy = false; return show(d); }); }); });
    var sur = btn(G, 'Surrender (half back)', 'ghost', function () { G.busy = true; api('g/war/surrender', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); show(d); }); });
    go.hidden = sur.hidden = true;
    function show(d) { profile(d); var tie = !!d.tie; deal.hidden = tie; go.hidden = sur.hidden = !tie; if (tie) { say(G, 'A tie. Go to war or surrender.'); return; } return result(G, d, d.surrendered ? 'Surrendered' : d.war ? 'War' : ''); }
  };
  ENG.hilo = function (G) {
    G.finishOld = function () { return api('g/hilo/cash', {}); };
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable hilo', '<div class="row used"></div><div class="row cc"></div><div class="hm">1.00×</div>', G.stage), C = new Hand(G, tbl.querySelector('.cc')), used = tbl.querySelector('.used'); shoe(G); betBox(G);
    function next(c) { var old = C.els[0]; if (old) { C.els = []; var r = old.getBoundingClientRect(); used.appendChild(old); var r2 = old.getBoundingClientRect(); old.animate([{ transform: 'translate(' + (r.left - r2.left) + 'px,' + (r.top - r2.top) + 'px)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); while (used.children.length > 6) used.firstChild.remove(); } return C.deal(c); }
    var start = btn(G, 'DEAL', 'big spin', function () { used.innerHTML = ''; C.clear().then(function () { play(G, 'g/hilo/start', {}, function (d) { return C.deal(d.card).then(function () { view(d); }); }); }); });
    var hi = btn(G, 'Higher', 'big', function () { guess('hi'); }), lo = btn(G, 'Lower', 'big', function () { guess('lo'); }), cash = btn(G, 'Cash out', 'big green', function () { G.busy = true; api('g/hilo/cash', {}).then(function (d) { G.busy = false; if (d.error) return fail(G, d); finish(); result(G, d, d.mult + '×'); }); });
    hi.hidden = lo.hidden = cash.hidden = true;
    function guess(dir) { G.busy = true; api('g/hilo/guess', { dir: dir }).then(function (d) { if (d.error) return fail(G, d); next(d.next || d.card).then(function () { G.busy = false; if (d.won === false) { finish(); return result(G, d, 'Wrong call'); } if (d.maxed) { finish(); return result(G, d, 'Maxed out'); } view(d); }); }); }
    function view(d) { profile(d); tbl.querySelector('.hm').textContent = (d.mult || 1).toFixed(2) + '×'; start.hidden = true; hi.hidden = lo.hidden = false; cash.hidden = !(d.steps > 0); hi.disabled = !d.hi; lo.disabled = !d.lo; hi.textContent = 'Higher' + (d.hi ? ' · ' + d.hi.toFixed(2) + '×' : ''); lo.textContent = 'Lower' + (d.lo ? ' · ' + d.lo.toFixed(2) + '×' : ''); say(G, d.steps ? d.steps + ' right so far' : 'Higher or lower?'); }
    function finish() { start.hidden = false; hi.hidden = lo.hidden = cash.hidden = true; }
  };
  ENG.poker = function (G) {
    G.finishOld = function () { return api('g/poker/draw', { holds: [true, true, true, true, true] }); };
    G.stage.classList.add('felt');
    var tbl = h('div', 'cardtable poker', '<div class="row ph"></div><div class="who hint">Tap the cards you want to keep</div>', G.stage), H = new Hand(G, tbl.querySelector('.ph')), held = [false, false, false, false, false], live = false; shoe(G); betBox(G);
    var deal = btn(G, 'DEAL', 'big spin', function () { H.clear().then(function () { play(G, 'g/poker/deal', {}, function (d) { held = [false, false, false, false, false]; return seq(d.hand.map(function (c) { return function () { return H.deal(c); }; })).then(function () { live = true; marks(); tbl.querySelector('.hint').textContent = d.hint && d.hint !== 'Nothing' ? 'You have ' + d.hint + '. Tap cards to hold them.' : 'Tap the cards you want to keep'; deal.hidden = true; draw.hidden = false; say(G, 'Hold, then draw.'); }); }); }); });
    var draw = btn(G, 'DRAW', 'big spin', function () { G.busy = true; live = false; api('g/poker/draw', { holds: held }).then(function (d) { if (d.error) return fail(G, d); seq(d.hand.map(function (c, i) { return function () { return held[i] ? 0 : H.replace(i, c); }; })).then(function () { G.busy = false; tbl.querySelector('.hint').textContent = d.name || 'No hand'; deal.hidden = false; draw.hidden = true; held = [false, false, false, false, false]; marks(); result(G, d, d.name || ''); }); }); }); draw.hidden = true;
    function marks() { H.els.forEach(function (e, i) { e.classList.toggle('held', held[i]); }); }
    tbl.querySelector('.ph').onclick = function (e) { var c = e.target.closest('.rcard'); if (!c || !live) return; var i = H.els.indexOf(c); if (i < 0) return; held[i] = !held[i]; sfx('cardPlace', .35); marks(); };
  };
  // ---- scratch cards: you scratch the silver off yourself
  ENG.scratch = function (G) {
    G.stage.classList.add('felt');
    var tick = h('div', 'ticket', '<div class="thead">INSTANT WIN · MATCH 3</div><div class="sgrid"></div><div class="tfoot">Scratch with your finger or mouse</div>', G.stage), grid = tick.querySelector('.sgrid'), cur2 = null;
    betBox(G); var buy = btn(G, 'BUY TICKET', 'big spin', function () {
      play(G, 'g/scratch', {}, function (d) {
        cur2 = { d: d, open: 0, done: false }; grid.innerHTML = ''; sfx('cardSlide', .6);
        d.cells.forEach(function (sym, i) { var c = h('div', 'scell', (sym ? '<img src="' + REAL + 'sym-' + sym + '.webp" alt="' + sym + '">' : '<span>·</span>') + '<canvas width="96" height="96"></canvas>', grid); latex(c.querySelector('canvas'), function () { c.classList.add('open'); cur2.open++; if (cur2.open >= 9) finish(); }); });
        reveal.hidden = false; buy.hidden = true; say(G, 'Scratch all nine.');
      });
    });
    var reveal = btn(G, 'Reveal all', 'ghost', function () { [].forEach.call(grid.querySelectorAll('canvas'), function (cv) { cv.remove(); }); [].forEach.call(grid.children, function (c) { c.classList.add('open'); }); finish(); }); reveal.hidden = true;
    function finish() { if (!cur2 || cur2.done) return; cur2.done = true; reveal.hidden = true; buy.hidden = false; var d = cur2.d; [].forEach.call(grid.children, function (c, i) { if (d.sym && d.cells[i] === d.sym) c.classList.add('win'); }); result(G, d, d.sym ? 'Three ' + d.sym + 's' : 'No match'); }
    function latex(cv, done) {
      var c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 96, 96); g.addColorStop(0, '#c9ccd2'); g.addColorStop(.5, '#eef0f3'); g.addColorStop(1, '#9a9da5'); c.fillStyle = g; c.fillRect(0, 0, 96, 96);
      for (var k = 0; k < 400; k++) { c.fillStyle = 'rgba(0,0,0,' + (Math.random() * .08) + ')'; c.fillRect(Math.random() * 96, Math.random() * 96, 2, 2); }
      c.globalCompositeOperation = 'destination-out'; var down = false, hits = 0, fin = false;
      function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 96 / r.width, (e.clientY - r.top) * 96 / r.height]; }
      function rub(e) { if (!down || fin) return; var p = at(e); c.beginPath(); c.arc(p[0], p[1], 13, 0, 7); c.fill(); if (++hits % 6 === 0) { var a = c.getImageData(0, 0, 96, 96).data, clear = 0; for (var i = 3; i < a.length; i += 16) if (a[i] < 40) clear++; if (clear / (a.length / 16) > .55) { fin = true; cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' }).onfinish = function () { cv.remove(); done(); }; } } }
      cv.addEventListener('pointerdown', function (e) { down = true; cv.setPointerCapture(e.pointerId); rub(e); }); cv.addEventListener('pointermove', rub); cv.addEventListener('pointerup', function () { down = false; });
    }
  };
  // ---- the shell game: the cups really shuffle before you choose
  ENG.shell = function (G) {
    G.stage.classList.add('felt');
    var row = h('div', 'cups', '<button class="cup" data-i="0"></button><button class="cup" data-i="1"></button><button class="cup" data-i="2"></button><i class="pea"></i>', G.stage), cups = [].slice.call(row.querySelectorAll('.cup')), pea = row.querySelector('.pea'), ready = false;
    betBox(G);
    var shuf = btn(G, 'SHUFFLE', 'big spin', function () {
      if (!G.amt) return say(G, 'Put some chips on the table first.', 'bad'); G.busy = true; ready = false; pea.style.opacity = 0; cups.forEach(function (c) { c.classList.remove('lift', 'picked'); });
      var order = [0, 1, 2], p = Promise.resolve();
      for (var k = 0; k < 7; k++) p = p.then(function () { var a = Math.floor(Math.random() * 3), b = (a + 1 + Math.floor(Math.random() * 2)) % 3, t = order[a]; order[a] = order[b]; order[b] = t; cups.forEach(function (c, i) { c.style.transform = 'translateX(' + (order.indexOf(i) - i) * 100 + '%)'; }); sfx('cardSlide', .35, 1.3); return wait(230); });
      p.then(function () { G.busy = false; ready = true; say(G, 'Which cup has the ball?'); });
    });
    row.onclick = function (e) {
      var b = e.target.closest('.cup'); if (!b || !ready) return; ready = false;
      var slots = cups.map(function (c) { return c.getBoundingClientRect().left; }), pos = slots.slice().sort(function (x, y) { return x - y; }).indexOf(b.getBoundingClientRect().left);
      play(G, 'g/shell', { pick: pos }, function (d) {
        b.classList.add('picked', 'lift'); var prizeCup = cups.filter(function (c) { return slots.slice().sort(function (x, y) { return x - y; }).indexOf(c.getBoundingClientRect().left) === d.prize; })[0];
        if (prizeCup) { prizeCup.classList.add('lift'); var r = prizeCup.getBoundingClientRect(), rr = row.getBoundingClientRect(); pea.style.left = (r.left - rr.left + r.width / 2) + 'px'; pea.style.opacity = 1; }
        sfx('chipLay', .4); return wait(500).then(function () { return result(G, d, d.won ? 'Found it' : 'It was under the other cup'); });
      });
    };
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
  };  ENG.dice = function (G) {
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
  };  ENG.coin = function (G) {
    var sides = G.opt.sides || ['Heads', 'Tails'], coin = h('div', 'pcoin', sides[0], G.stage), pick = 'heads', opts = h('div', 'opts', null, G.ctl);
    sides.forEach(function (s, i) { var b = h('button', 'opt' + (i ? '' : ' on'), s + ' 2×', opts); b.dataset.v = i ? 'tails' : 'heads'; });
    opts.onclick = function (e) { var b = e.target.closest('.opt'); if (!b) return; pick = b.dataset.v; [].forEach.call(opts.children, function (x) { x.classList.toggle('on', x === b); }); };
    betBox(G); btn(G, 'FLIP', 'big spin', function () {
      play(G, 'coinflip', { side: pick }, function (d) {
        coin.className = 'pcoin flip'; return wait(900).then(function () { var lab = sides[d.landed === 'tails' ? 1 : 0]; coin.textContent = lab; coin.className = 'pcoin ' + (d.won ? 'good' : 'bad'); result(G, d, lab + ' wins'); });
      });
    });
  };  ENG.crash = function (G) {
    G.finishOld = function () { return api('crash/cashout', { mult: 1 }); };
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
  };  ENG.mines = function (G) {
    G.finishOld = function () { return api('mines/cashout', {}); };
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
  };  ENG.keno = function (G) {
    var board = h('div', 'kgrid', null, G.stage), picks = [];
    for (var i = 1; i <= 40; i++) { var b = h('button', 'kcell', String(i), board); b.dataset.n = i; }
    board.onclick = function (e) { var b = e.target.closest('.kcell'); if (!b || G.busy) return; var n = +b.dataset.n, at = picks.indexOf(n); if (at >= 0) picks.splice(at, 1); else if (picks.length < 10) picks.push(n); paint([], []); say(G, picks.length + ' of 10 picked'); };
    function paint(drawn, hits) { [].forEach.call(board.children, function (b) { var n = +b.dataset.n; b.className = 'kcell' + (picks.indexOf(n) >= 0 ? ' pick' : '') + (drawn.indexOf(n) >= 0 ? ' drawn' : '') + (hits.indexOf(n) >= 0 ? ' hit' : ''); }); }
    btn(G, 'Quick pick', 'ghost', function () { picks = []; while (picks.length < 6) { var n = 1 + Math.floor(Math.random() * 40); if (picks.indexOf(n) < 0) picks.push(n); } paint([], []); });
    betBox(G); btn(G, 'DRAW', 'big spin', function () {
      if (!picks.length) return say(G, 'Pick at least one number.', 'bad');
      play(G, 'g/keno', { picks: picks }, function (d) { var shown = [], k = 0; return new Promise(function (res) { var iv = setInterval(function () { shown.push(d.drawn[k++]); paint(shown, d.hits.filter(function (x) { return shown.indexOf(x) >= 0; })); if (k >= d.drawn.length) { clearInterval(iv); res(); } }, 140); G.timers.push(iv); }).then(function () { result(G, d, d.hits.length + ' hits'); }); });
    });
  };  ENG.penalty = function (G) {
    G.stage.classList.add('pitch');
    var goal = h('div', 'goal', '<button data-i="0">↖</button><button data-i="1">⬆</button><button data-i="2">↗</button><div class="keeper">🧤</div>', G.stage); betBox(G); say(G, 'Place a bet, then pick a corner.');
    goal.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var kp = goal.querySelector('.keeper'); kp.style.left = '';
      play(G, 'g/penalty', { aim: +b.dataset.i }, function (d) { kp.style.left = (16 + d.keeper * 34) + '%'; b.classList.add('aim'); return wait(650).then(function () { b.classList.remove('aim'); result(G, d, d.outcome === 'goal' ? '⚽ GOAL!' : d.outcome === 'saved' ? '🧤 Saved' : 'Missed the net'); }); }); };
  };})();
