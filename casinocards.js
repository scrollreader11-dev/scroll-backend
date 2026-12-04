// ============================================================
//  The Card Room: live multiplayer tables on the casino floor socket.
//   • Texas Hold'em (No Limit), 6 seats, three stakes. Players buy in with Poker Chips (500 Scrolls each)
//     and play each other. The house takes a small rake from pots that see a flop,
//     and the rake is deleted, so poker pulls money out of the economy.
//   • Be the Dealer: blackjack where a player puts up a bank and IS the house. Other
//     players bet against that bank. 5% of every win (player or dealer) is deleted.
//  Money on a table is mirrored with escrowSet() so a server restart returns it.
//  Wired in from casinotables.js (tick, snapshot, join/leave, messages).
// ============================================================
import { randomInt } from 'node:crypto';
import { chipTake as walletTake, chipGive as walletRefund, walletChips as walletCoins, escrowSet, burnLog } from './casino.js';   // the card tables run on Poker Chips

let io = null, emit = null, sendCoins = null, plByCid = null, fail = null, hasPass = () => true;
export function initCards(api) { ({ io, emit, sendCoins, plByCid, fail, hasPass } = api); }
const NEED_PASS = 'You need a VIP pass to play here. Buy one at the velvet rope east of the Shop.';
const now = () => Date.now();
const SUITS = ['♠', '♥', '♦', '♣'];
function freshDeck(n = 1) { const d = []; for (let k = 0; k < n; k++) for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push({ r, s }); for (let i = d.length - 1; i > 0; i--) { const j = randomInt(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d; }
const int = (v) => Math.floor(Number(v) || 0);

// ================================================================ hand evaluator (best 5 of 7)
const HAND_NAMES = ['High Card', 'Pair', 'Two Pair', 'Three of a Kind', 'Straight', 'Flush', 'Full House', 'Four of a Kind', 'Straight Flush', 'Royal Flush'];
function eval5(cs) {
  const rs = cs.map((c) => c.r).sort((a, b) => b - a), flush = cs.every((c) => c.s === cs[0].s);
  const cnt = {}; rs.forEach((r) => { cnt[r] = (cnt[r] || 0) + 1; });
  const groups = Object.entries(cnt).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const uniq = [...new Set(rs)];
  let straightHigh = 0;
  if (uniq.length === 5) { if (rs[0] - rs[4] === 4) straightHigh = rs[0]; else if (rs[0] === 14 && rs[1] === 5) straightHigh = 5; }
  if (straightHigh && flush) return [straightHigh === 14 ? 9 : 8, straightHigh];
  if (groups[0][0] === 4) return [7, groups[0][1], groups[1][1]];
  if (groups[0][0] === 3 && groups[1][0] === 2) return [6, groups[0][1], groups[1][1]];
  if (flush) return [5, ...rs];
  if (straightHigh) return [4, straightHigh];
  if (groups[0][0] === 3) return [3, groups[0][1], ...groups.slice(1).map((g) => g[1])];
  if (groups[0][0] === 2 && groups[1][0] === 2) return [2, groups[0][1], groups[1][1], groups[2][1]];
  if (groups[0][0] === 2) return [1, groups[0][1], ...groups.slice(1).map((g) => g[1])];
  return [0, ...rs];
}
function cmp(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; }
export function best7(cards) {
  let best = null, bestSet = null;
  for (let a = 0; a < cards.length; a++) for (let b = a + 1; b < cards.length; b++) {
    const five = cards.filter((_, i) => i !== a && i !== b);
    if (five.length !== 5) continue;
    const v = eval5(five); if (!best || cmp(v, best) > 0) { best = v; bestSet = five; }
  }
  if (cards.length === 5) { best = eval5(cards); bestSet = cards; }
  return { v: best, name: HAND_NAMES[best[0]], cards: bestSet };
}

// ================================================================ TEXAS HOLD'EM
const P_SEATS = 6, P_TURN = 20000, P_GAP = 3500, P_SHOW = 6500, P_FOLDWIN = 3200, RAKE = 0.05;
const STAKES = [
  { id: 'p1', name: 'Casual Table', sb: 1, bb: 2, min: 40, max: 400 },          // in Poker Chips (500 Scrolls each)
  { id: 'p2', name: 'Main Event', sb: 5, bb: 10, min: 200, max: 2000 },
  { id: 'p3', name: 'High Stakes', sb: 50, bb: 100, min: 2000, max: 20000 },
];
const ptables = {};
for (const st of STAKES) ptables[st.id] = { ...st, seats: Array(P_SEATS).fill(null), button: -1, phase: 'wait', board: [], deck: [], curBet: 0, minRaise: st.bb, turn: -1, until: 0, nextAt: 0, hand: 0, log: [], result: null, runout: false };

const inHand = (s) => s && s.cards.length > 0 && !s.folded;
const canAct = (s) => inHand(s) && !s.allin && !s.gone;
function pSeatOf(cid) { for (const id in ptables) { const T = ptables[id]; const i = T.seats.findIndex((s) => s && s.cid === cid && !s.gone); if (i >= 0) return { T, i, s: T.seats[i] }; } return null; }
function plog(T, text) { T.log.unshift({ t: now(), text }); T.log.length = Math.min(T.log.length, 8); }
function escrowSeat(T, s) { escrowSet(s.cid, 'cpoker', s.gone ? 0 : s.stack + s.put); }
function potTotal(T) { return T.seats.reduce((a, s) => a + (s ? s.put : 0), 0); }

function pPub(T) {
  const show = T.phase === 'show' && T.result ? T.result.shown || {} : {};
  return { id: T.id, name: T.name, sb: T.sb, bb: T.bb, min: T.min, max: T.max, phase: T.phase, board: T.board, pot: potTotal(T), curBet: T.curBet, minRaise: T.minRaise,
    turn: T.turn, until: T.until, button: T.button, hand: T.hand, log: T.log.slice(0, 6), result: T.phase === 'show' ? T.result : null,
    seats: T.seats.map((s, i) => s && { pid: s.pid, nick: s.nick, stack: s.stack, bet: s.bet, put: s.put, folded: s.folded, allin: s.allin, inHand: s.cards.length > 0, sitOut: s.sitOut, gone: !!s.gone, last: s.last || '', cards: show[i] || null }) };
}
function pEmit(T) {
  emit('poker', { ev: 'state', s: pPub(T) });
  for (const s of T.seats) if (s && !s.gone && s.cards.length) { const pl = plByCid(s.cid); if (pl) io.sendTo(pl, { t: 'g', g: 'poker', ev: 'hole', id: T.id, cards: s.cards, now: now() }); }
}
function post(s, amt) { const a = Math.max(0, Math.min(amt, s.stack)); s.stack -= a; s.bet += a; s.put += a; if (s.stack === 0) s.allin = true; return a; }
function nextIdx(T, from, test) { for (let k = 1; k <= P_SEATS; k++) { const i = (from + k + P_SEATS) % P_SEATS; if (test(T.seats[i], i)) return i; } return -1; }

function pStart(T) {
  for (const s of T.seats) if (s && !s.gone && s.stack < T.bb) s.sitOut = true;
  const ready = (s) => s && !s.gone && !s.sitOut && s.stack >= T.bb;
  if (T.seats.filter(ready).length < 2) { T.phase = 'wait'; T.turn = -1; T.nextAt = 0; return pEmit(T); }
  T.hand++; T.board = []; T.deck = freshDeck(); T.result = null; T.runout = false; T.log = [];
  for (const s of T.seats) if (s) Object.assign(s, { cards: [], bet: 0, put: 0, folded: false, allin: false, acted: false, last: '' });
  T.button = nextIdx(T, T.button, ready);
  const order = []; for (let k = 1; k <= P_SEATS; k++) { const i = (T.button + k) % P_SEATS; if (ready(T.seats[i])) order.push(i); }
  for (let r = 0; r < 2; r++) for (const i of order) T.seats[i].cards.push(T.deck.pop());
  for (const i of order) escrowSeat(T, T.seats[i]);
  const heads = order.length === 2;
  const sbI = heads ? T.button : order[0], bbI = heads ? order.find((i) => i !== T.button) : order[1];
  post(T.seats[sbI], T.sb); T.seats[sbI].last = 'Small blind'; post(T.seats[bbI], T.bb); T.seats[bbI].last = 'Big blind';
  T.curBet = T.bb; T.minRaise = T.bb; T.phase = 'pre';
  plog(T, 'Hand #' + T.hand + ' · blinds ' + T.sb + '/' + T.bb);
  T.turn = nextIdx(T, bbI, (s) => canAct(s));
  if (T.turn < 0 || T.seats.filter(canAct).length < 2 && T.seats.filter(inHand).every((s) => s.allin || s.bet >= T.curBet)) return pStreetEnd(T);
  T.until = now() + P_TURN; pEmit(T);
}
function pAfterAction(T, i) {
  const live = T.seats.filter(inHand);
  if (live.length === 1) return pFoldWin(T, T.seats.indexOf(live[0]));
  const nxt = nextIdx(T, i, (s) => canAct(s) && (!s.acted || s.bet < T.curBet));
  if (nxt < 0) return pStreetEnd(T);
  T.turn = nxt; const s = T.seats[nxt]; T.until = now() + (s.gone ? 300 : P_TURN); pEmit(T);
}
function pStreetEnd(T) {
  for (const s of T.seats) if (s) { s.bet = 0; s.acted = false; }
  T.curBet = 0; T.minRaise = T.bb; T.turn = -1;
  if (T.phase === 'river') return pShowdown(T);
  const deal = (n) => { T.deck.pop(); for (let k = 0; k < n; k++) T.board.push(T.deck.pop()); };
  if (T.phase === 'pre') { deal(3); T.phase = 'flop'; } else if (T.phase === 'flop') { deal(1); T.phase = 'turn'; } else if (T.phase === 'turn') { deal(1); T.phase = 'river'; }
  for (const s of T.seats) if (s && inHand(s)) s.last = s.allin ? 'All in' : '';
  // Fewer than two players can still bet: deal the rest one street at a time so everyone sees it land.
  if (T.seats.filter(canAct).length < 2) { T.runout = true; T.nextAt = now() + 1400; return pEmit(T); }
  T.turn = nextIdx(T, T.button, canAct); T.until = now() + P_TURN; pEmit(T);
}
function rakeOf(T, contested) { return T.board.length >= 3 ? Math.min(Math.floor(contested * RAKE), T.bb * 3) : 0; }
function pFoldWin(T, wi) {
  const w = T.seats[wi], total = potTotal(T);
  // Only the part somebody else matched counts as contested; an uncalled bet just goes back.
  const others = Math.max(0, ...T.seats.filter((s, i) => s && i !== wi).map((s) => s.put));
  const contested = Math.min(w.put, others) + T.seats.reduce((a, s, i) => a + (s && i !== wi ? s.put : 0), 0);
  const rake = rakeOf(T, contested);
  w.stack += total - rake; burnLog('poker', rake * 500);
  T.result = { foldWin: true, winners: [{ seat: wi, nick: w.nick, amount: total - rake, hand: '' }], rake, shown: {} };
  plog(T, w.nick + ' wins ' + (total - rake).toLocaleString('en-US') + (rake ? ' (rake ' + rake + ')' : ''));
  pEndHand(T, P_FOLDWIN);
}
function pShowdown(T) {
  const live = T.seats.map((s, i) => [s, i]).filter(([s]) => inHand(s));
  const ev = {}; for (const [s, i] of live) ev[i] = best7(s.cards.concat(T.board));
  // side pots by contribution level
  const levels = [...new Set(live.map(([s]) => s.put))].sort((a, b) => a - b);
  const pots = []; let prev = 0;
  for (const L of levels) {
    let amt = 0; for (const s of T.seats) if (s) amt += Math.max(0, Math.min(s.put, L) - prev);
    const elig = live.filter(([s]) => s.put >= L).map(([, i]) => i);
    if (amt > 0) pots.push({ amt, elig }); prev = L;
  }
  const tail = T.seats.reduce((a, s) => a + (s ? Math.max(0, s.put - prev) : 0), 0); // folded money above the top live level
  if (tail && pots.length) pots[pots.length - 1].amt += tail;
  const contested = pots.filter((p) => p.elig.length > 1).reduce((a, p) => a + p.amt, 0);
  let rake = rakeOf(T, contested); const rakeAll = rake;
  for (const p of pots) { if (p.elig.length < 2 || !rake) continue; const cut = Math.min(rake, p.amt); p.amt -= cut; rake -= cut; }
  burnLog('poker', rakeAll * 500);
  const won = {};
  for (const p of pots) {
    let bestV = null, ws = [];
    for (const i of p.elig) { const c = bestV ? cmp(ev[i].v, bestV) : 1; if (c > 0) { bestV = ev[i].v; ws = [i]; } else if (c === 0) ws.push(i); }
    ws.sort((a, b) => ((a - T.button + P_SEATS) % P_SEATS) - ((b - T.button + P_SEATS) % P_SEATS));
    const share = Math.floor(p.amt / ws.length); let odd = p.amt - share * ws.length;
    for (const i of ws) { const g = share + (odd > 0 ? 1 : 0); odd--; T.seats[i].stack += g; won[i] = (won[i] || 0) + g; }
  }
  const shown = {}; for (const [s, i] of live) shown[i] = s.cards;
  const winners = Object.keys(won).map((i) => ({ seat: +i, nick: T.seats[i].nick, amount: won[i], hand: ev[i].name, best: ev[i].cards }));
  T.result = { foldWin: false, winners, rake: rakeAll, shown, hands: Object.fromEntries(live.map(([, i]) => [i, ev[i].name])) };
  for (const w of winners) plog(T, w.nick + ' wins ' + w.amount.toLocaleString('en-US') + ' with ' + w.hand);
  pEndHand(T, P_SHOW);
}
function pEndHand(T, wait) {
  T.phase = 'show'; T.turn = -1; T.nextAt = now() + wait;
  for (const s of T.seats) if (s) { s.bet = 0; escrowSeat(T, s); }
  pEmit(T);
}
function pCleanup(T) {
  T.seats = T.seats.map((s) => {
    if (!s) return null;
    if (s.gone) { escrowSet(s.cid, 'cpoker', 0); return null; }
    s.cards = []; s.put = 0; s.folded = false; s.allin = false; s.last = '';
    if (s.leaveAfter) { cashOut(s); return null; }
    if (s.stack < T.bb) s.sitOut = true;
    return s;
  });
  T.board = []; T.result = null;
}
function cashOut(s) { if (s.stack > 0) { walletRefund(s.cid, s.stack); sendCoins(s.cid); } s.stack = 0; escrowSet(s.cid, 'cpoker', 0); }
function pAct(T, i, a, amount) {
  const s = T.seats[i]; if (!canAct(s) || T.turn !== i) return false;
  const toCall = T.curBet - s.bet;
  if (a === 'fold') { s.folded = true; s.last = 'Fold'; plog(T, s.nick + ' folds'); }
  else if (a === 'check') { if (toCall > 0) return false; s.last = 'Check'; }
  else if (a === 'call') { if (toCall <= 0) { s.last = 'Check'; } else { const c = post(s, toCall); s.last = s.allin ? 'All in' : 'Call ' + c.toLocaleString('en-US'); } }
  else if (a === 'raise' || a === 'allin') {
    let to = a === 'allin' ? s.bet + s.stack : int(amount);
    to = Math.min(to, s.bet + s.stack);
    if (to <= T.curBet) { if (a === 'allin') { post(s, s.stack); s.last = 'All in'; } else return false; }
    else {
      const raise = to - T.curBet, full = raise >= T.minRaise;
      if (!full && to < s.bet + s.stack) return false;           // under-raises only allowed when all in
      post(s, to - s.bet);
      if (full) { T.minRaise = raise; for (const o of T.seats) if (o && o !== s) o.acted = false; }
      T.curBet = Math.max(T.curBet, s.bet);
      s.last = s.allin ? 'All in ' + s.bet.toLocaleString('en-US') : (T.phase === 'pre' || toCall > 0 ? 'Raise to ' : 'Bet ') + s.bet.toLocaleString('en-US');
      plog(T, s.nick + ' ' + s.last.toLowerCase());
    }
  } else return false;
  s.acted = true; pAfterAction(T, i); return true;
}
function pTick(t) {
  for (const id in ptables) {
    const T = ptables[id];
    if (T.phase === 'wait') { if (!T.nextAt && T.seats.filter((s) => s && !s.gone && !s.sitOut && s.stack >= T.bb).length >= 2) { T.nextAt = t + P_GAP; pEmit(T); } else if (T.nextAt && t >= T.nextAt) { T.nextAt = 0; pStart(T); } continue; }
    if (T.phase === 'show') { if (t >= T.nextAt) { pCleanup(T); T.phase = 'wait'; T.nextAt = t + 1200; pEmit(T); } continue; }
    if (T.runout) { if (t >= T.nextAt) { if (T.phase === 'river') { T.runout = false; pShowdown(T); } else { T.phase = T.phase; pStreetEnd(T); } } continue; }
    if (T.turn >= 0 && t >= T.until) { const s = T.seats[T.turn]; if (s) { s.timeouts = (s.timeouts || 0) + 1; if (s.timeouts >= 2) s.sitOutNext = true; pAct(T, T.turn, T.curBet > s.bet ? 'fold' : 'check'); } }
  }
}
function pMsg(pl, m) {
  const mine = pSeatOf(pl.cid);
  if (m.a === 'sit') {
    const T = ptables[m.table], i = int(m.seat), buy = int(m.amt);
    if (!T || !(i >= 0 && i < P_SEATS)) return;
    if (!hasPass(pl)) return fail(pl, 'poker', NEED_PASS);
    if (mine) return fail(pl, 'poker', 'You already have a seat at ' + mine.T.name + '. Leave it first.');
    if (T.seats[i]) return fail(pl, 'poker', 'That seat is taken');
    if (buy < T.min || buy > T.max) return fail(pl, 'poker', 'Buy in for ' + T.min.toLocaleString('en-US') + ' to ' + T.max.toLocaleString('en-US') + ' chips');
    const r = walletTake(pl.cid, buy); if (r.error) return fail(pl, 'poker', 'Not enough chips. Buy them at the chip cashier.');
    sendCoins(pl.cid);
    T.seats[i] = { cid: pl.cid, pid: pl.id, nick: pl.nick, stack: buy, cards: [], bet: 0, put: 0, folded: false, allin: false, acted: false, sitOut: false, last: '' };
    escrowSet(pl.cid, 'cpoker', buy); plog(T, pl.nick + ' sits down with ' + buy.toLocaleString('en-US'));
    return pEmit(T);
  }
  if (!mine) return;
  const { T, i, s } = mine;
  if (m.a === 'leave') {
    if (!inHand(s) || T.phase === 'wait' || T.phase === 'show') {
      if (T.phase === 'show' && s.cards.length) { s.leaveAfter = true; cashOut(s); s.gone = true; return pEmit(T); }
      cashOut(s); T.seats[i] = null; plog(T, s.nick + ' leaves'); return pEmit(T);
    }
    // Leaving in the middle of a hand folds the hand; the rest of the stack goes home now.
    const wasTurn = T.turn === i; s.folded = true; s.last = 'Left'; s.gone = true; cashOut(s); plog(T, s.nick + ' leaves the table');
    if (wasTurn) { s.acted = true; return pAfterAction(T, i); }
    const live = T.seats.filter(inHand); if (live.length === 1) return pFoldWin(T, T.seats.indexOf(live[0]));
    return pEmit(T);
  }
  if (m.a === 'sitout') { s.sitOut = !s.sitOut; if (!s.sitOut) s.timeouts = 0; return pEmit(T); }
  if (m.a === 'topup') {
    if (inHand(s) && T.phase !== 'wait' && T.phase !== 'show') return fail(pl, 'poker', 'Top up between hands');
    const amt = int(m.amt), room = T.max - s.stack; if (amt < 1 || amt > room) return fail(pl, 'poker', 'You can add up to ' + Math.max(0, room).toLocaleString('en-US'));
    const r = walletTake(pl.cid, amt); if (r.error) return fail(pl, 'poker', 'Not enough chips. Buy them at the chip cashier.');
    s.stack += amt; s.sitOut = false; s.timeouts = 0; sendCoins(pl.cid); escrowSeat(T, s); return pEmit(T);
  }
  if (['fold', 'check', 'call', 'raise', 'allin'].includes(m.a)) { s.timeouts = 0; if (!pAct(T, i, m.a, m.amt)) fail(pl, 'poker', 'You can’t do that right now'); }
}

// ================================================================ BE THE DEALER (player-banked blackjack)
const D_SEATS = 4, D_BET = 15000, D_TURN = 15000, D_DONE = 5000, D_FEE = 0.05, D_MIN_BANK = 40;   // bank in Poker Chips
const dtables = {};
['d1', 'd2'].forEach((id, k) => { dtables[id] = { id, name: 'Dealer Table ' + (k + 1), banker: null, seats: Array(D_SEATS).fill(null), phase: 'closed', dealer: [], deck: [], turn: -1, until: 0, log: [], hand: 0 }; });
function hv(cards) { let t = 0, a = 0; for (const c of cards) { let v = c.r >= 11 && c.r <= 13 ? 10 : c.r === 14 ? 11 : c.r; if (c.r === 14) a++; t += v; } while (t > 21 && a) { t -= 10; a--; } return t; }
function dSeatOf(cid) { for (const id in dtables) { const T = dtables[id]; const i = T.seats.findIndex((s) => s && s.cid === cid); if (i >= 0) return { T, i, s: T.seats[i] }; } return null; }
function dBankOf(cid) { for (const id in dtables) if (dtables[id].banker && dtables[id].banker.cid === cid) return dtables[id]; return null; }
// What the bank could still have to pay if every player won double: bets can't go past it.
function dExposure(T) { return T.seats.reduce((a, s) => a + (s ? s.bet * 2 : 0), 0); }
function dRoom(T) { return T.banker ? Math.max(0, Math.floor((T.banker.bank - dExposure(T)) / 2)) : 0; }
function dlog(T, text) { T.log.unshift({ t: now(), text }); T.log.length = Math.min(T.log.length, 6); }
function dPub(T) {
  const hide = T.phase === 'play' || T.phase === 'bet';
  return { id: T.id, name: T.name, phase: T.phase, turn: T.turn, until: T.until, hand: T.hand, log: T.log.slice(0, 5), room: dRoom(T), minBank: D_MIN_BANK, fee: D_FEE,
    banker: T.banker && { pid: T.banker.pid, nick: T.banker.nick, bank: T.banker.bank, net: T.banker.net || 0, away: !!T.banker.away },
    dealer: hide && T.dealer.length ? [T.dealer[0], { hidden: true }] : T.dealer, dealerValue: T.dealer.length ? hv(hide ? [T.dealer[0]] : T.dealer) : 0,
    seats: T.seats.map((s) => s && { pid: s.pid, nick: s.nick, bet: s.bet, hand: s.hand, value: s.hand.length ? hv(s.hand) : 0, done: s.done, result: s.result, net: s.net || 0, dbl: s.dbl }) };
}
function dEmit(T) { emit('pdeal', { ev: 'state', s: dPub(T) }); }
function dDeal(T) {
  if (!T.seats.some((s) => s && s.bet > 0)) { T.phase = 'open'; return dEmit(T); }
  T.hand++; T.deck = freshDeck(4); T.dealer = [T.deck.pop(), T.deck.pop()];
  for (const s of T.seats) if (s && s.bet > 0) { s.hand = [T.deck.pop(), T.deck.pop()]; s.done = false; s.result = ''; s.net = 0; if (hv(s.hand) === 21) { s.done = true; s.result = 'bj'; } }
  T.phase = 'play';
  if (hv(T.dealer) === 21) return dSettle(T);
  dNext(T, -1);
}
function dNext(T, from) {
  for (let i = from + 1; i < D_SEATS; i++) { const s = T.seats[i]; if (s && s.bet > 0 && !s.done) { T.turn = i; T.until = now() + (s.away ? 300 : D_TURN); return dEmit(T); } }
  dSettle(T);
}
function dSettle(T) {
  T.phase = 'dealer'; T.turn = -1;
  const live = T.seats.some((s) => s && s.bet > 0 && hv(s.hand) <= 21);
  if (live) while (hv(T.dealer) < 17) T.dealer.push(T.deck.pop());
  const dv = hv(T.dealer), dBJ = T.dealer.length === 2 && dv === 21, B = T.banker;
  let bankNet = 0, burned = 0;
  for (const s of T.seats) {
    if (!s || s.bet <= 0) continue;
    const pv = hv(s.hand), pBJ = s.result === 'bj';
    let profit; // what the player wins (+) or loses (−) against the bank
    if (pv > 21) { profit = -s.bet; s.result = 'bust'; }
    else if (pBJ && !dBJ) { profit = Math.floor(s.bet * 1.5); s.result = 'bj'; }
    else if (dBJ && !pBJ) { profit = -s.bet; s.result = 'lose'; }
    else if (dv > 21 || pv > dv) { profit = s.bet; s.result = 'win'; }
    else if (pv === dv) { profit = 0; s.result = 'push'; }
    else { profit = -s.bet; s.result = 'lose'; }
    let back = s.bet + profit;
    if (profit > 0) { const fee = Math.ceil(profit * D_FEE); back -= fee; burned += fee; }
    bankNet -= profit; s.net = back - s.bet; s.done = true;
    if (back > 0) { walletRefund(s.cid, back); sendCoins(s.cid); }
    escrowSet(s.cid, 'cpdeal', 0);
  }
  if (bankNet > 0) { const fee = Math.ceil(bankNet * D_FEE); bankNet -= fee; burned += fee; }
  B.bank += bankNet; B.net = (B.net || 0) + bankNet; escrowSet(B.cid, 'cdbank', B.bank);
  burnLog('dealer', burned * 500);   // counted in Scrolls (500 per chip)
  dlog(T, 'Dealer ' + (dv > 21 ? 'busts' : 'has ' + dv) + ' · bank ' + (bankNet >= 0 ? '+' : '') + bankNet.toLocaleString('en-US'));
  T.phase = 'done'; T.until = now() + D_DONE; dEmit(T);
}
function dReset(T) {
  T.seats = T.seats.map((s) => (s && !s.away ? Object.assign(s, { bet: 0, hand: [], done: false, result: '', dbl: false, net: 0 }) : null));
  T.dealer = []; T.turn = -1; T.until = 0;
  const B = T.banker;
  if (B && (B.closing || B.away || B.bank < D_MIN_BANK / 4)) return dClose(T);
  T.phase = B ? 'open' : 'closed'; dEmit(T);
}
function dClose(T) {
  const B = T.banker; if (!B) return;
  if (B.bank > 0) { walletRefund(B.cid, B.bank); sendCoins(B.cid); }
  escrowSet(B.cid, 'cdbank', 0); dlog(T, B.nick + ' closed the bank (' + ((B.net || 0) >= 0 ? '+' : '') + (B.net || 0).toLocaleString('en-US') + ')');
  T.banker = null; T.phase = 'closed';
  for (const s of T.seats) if (s && s.bet > 0) { walletRefund(s.cid, s.bet); sendCoins(s.cid); escrowSet(s.cid, 'cpdeal', 0); s.bet = 0; }
  dEmit(T);
}
function dTick(t) {
  for (const id in dtables) {
    const T = dtables[id];
    if (T.phase === 'bet' && t >= T.until) dDeal(T);
    else if (T.phase === 'play' && T.turn >= 0 && t >= T.until) { const s = T.seats[T.turn]; if (s) s.done = true; dNext(T, T.turn); }
    else if (T.phase === 'done' && t >= T.until) dReset(T);
  }
}
function dMsg(pl, m) {
  if (m.a === 'bank') {
    const T = dtables[m.table], amt = int(m.amt); if (!T) return;
    if (!hasPass(pl)) return fail(pl, 'pdeal', NEED_PASS);
    if (T.banker) return fail(pl, 'pdeal', T.banker.nick + ' is already dealing here');
    if (dBankOf(pl.cid)) return fail(pl, 'pdeal', 'You are already dealing at another table');
    if (dSeatOf(pl.cid)) return fail(pl, 'pdeal', 'Leave your seat before you deal');
    if (amt < D_MIN_BANK) return fail(pl, 'pdeal', 'Put up at least ' + D_MIN_BANK.toLocaleString('en-US') + ' chips');
    const r = walletTake(pl.cid, amt); if (r.error) return fail(pl, 'pdeal', 'Not enough chips. Buy them at the chip cashier.');
    sendCoins(pl.cid); escrowSet(pl.cid, 'cdbank', amt);
    T.banker = { cid: pl.cid, pid: pl.id, nick: pl.nick, bank: amt, net: 0 }; T.phase = 'open'; T.hand = 0;
    dlog(T, pl.nick + ' is the dealer with a ' + amt.toLocaleString('en-US') + ' bank'); return dEmit(T);
  }
  const myBank = dBankOf(pl.cid);
  if (myBank && (m.a === 'deal' || m.a === 'close' || m.a === 'addbank')) {
    const T = myBank;
    if (m.a === 'deal') { if (T.phase === 'bet' || T.phase === 'open') { if (!T.seats.some((s) => s && s.bet > 0)) return fail(pl, 'pdeal', 'Nobody has bet yet'); return dDeal(T); } return; }
    if (m.a === 'close') { if (T.phase === 'open' || T.phase === 'closed') return dClose(T); T.banker.closing = true; return dEmit(T); }
    if (m.a === 'addbank') { const amt = int(m.amt); const r = walletTake(pl.cid, amt); if (amt < 1 || r.error) return fail(pl, 'pdeal', 'Not enough chips. Buy them at the chip cashier.'); T.banker.bank += amt; sendCoins(pl.cid); escrowSet(pl.cid, 'cdbank', T.banker.bank); return dEmit(T); }
  }
  const mine = dSeatOf(pl.cid);
  if (m.a === 'sit') {
    const T = dtables[m.table], i = int(m.seat); if (!T || !(i >= 0 && i < D_SEATS)) return;
    if (!hasPass(pl)) return fail(pl, 'pdeal', NEED_PASS);
    if (T.banker && T.banker.cid === pl.cid) return fail(pl, 'pdeal', 'You are the dealer here');
    if (mine) { if (mine.T === T && mine.i === i) return; return fail(pl, 'pdeal', 'Leave your current seat first'); }
    if (T.seats[i]) return fail(pl, 'pdeal', 'That seat is taken');
    T.seats[i] = { pid: pl.id, cid: pl.cid, nick: pl.nick, bet: 0, hand: [], done: false, result: '', dbl: false, away: false, net: 0 };
    return dEmit(T);
  }
  if (!mine) return;
  const { T, i, s } = mine;
  if (m.a === 'leave') {
    if (!s.bet || T.phase === 'open' || T.phase === 'closed' || T.phase === 'done') { if (s.bet && (T.phase === 'open' || T.phase === 'closed')) { walletRefund(s.cid, s.bet); sendCoins(s.cid); escrowSet(s.cid, 'cpdeal', 0); } T.seats[i] = null; return dEmit(T); }
    if (T.phase === 'bet') { walletRefund(s.cid, s.bet); sendCoins(s.cid); escrowSet(s.cid, 'cpdeal', 0); T.seats[i] = null; return dEmit(T); }
    s.away = true; if (T.turn === i) { s.done = true; dNext(T, i); } else dEmit(T); return;
  }
  if (m.a === 'bet') {
    if (!T.banker || T.banker.closing) return fail(pl, 'pdeal', 'There is no dealer at this table');
    if (!(T.phase === 'open' || T.phase === 'bet') || s.bet > 0) return;
    const amt = int(m.amt), room = dRoom(T);
    if (amt < 1) return fail(pl, 'pdeal', 'Enter a bet');
    if (amt > room) return fail(pl, 'pdeal', room ? 'The dealer’s bank can only cover ' + room.toLocaleString('en-US') + ' more' : 'The dealer’s bank is full for this hand');
    const r = walletTake(pl.cid, amt); if (r.error) return fail(pl, 'pdeal', 'Not enough chips. Buy them at the chip cashier.');
    s.bet = amt; sendCoins(pl.cid); escrowSet(pl.cid, 'cpdeal', amt);
    if (T.phase === 'open') { T.phase = 'bet'; T.until = now() + D_BET; }
    return dEmit(T);
  }
  if (T.phase !== 'play' || T.turn !== i) return;
  if (m.a === 'hit') { s.hand.push(T.deck.pop()); const v = hv(s.hand); if (v > 21) { s.done = true; s.result = 'bust'; } else if (v === 21) s.done = true; if (s.done) dNext(T, i); else { T.until = now() + D_TURN; dEmit(T); } }
  else if (m.a === 'stand') { s.done = true; dNext(T, i); }
  else if (m.a === 'double') {
    if (s.hand.length !== 2) return;
    if (T.banker.bank - dExposure(T) < s.bet * 2) return fail(pl, 'pdeal', 'The dealer’s bank can’t cover a double');
    const r = walletTake(pl.cid, s.bet); if (r.error) return fail(pl, 'pdeal', 'Not enough chips. Buy them at the chip cashier.');
    s.bet *= 2; s.dbl = true; sendCoins(pl.cid); escrowSet(pl.cid, 'cpdeal', s.bet);
    s.hand.push(T.deck.pop()); s.done = true; if (hv(s.hand) > 21) s.result = 'bust'; dNext(T, i);
  }
}

// ================================================================ wiring
export function cardsTick(t) {
  try { pTick(t); } catch (e) { console.error('poker tick', e.message); }
  try { dTick(t); } catch (e) { console.error('dealer tick', e.message); }
}
export function cardsSnapshot() {
  const poker = {}, pdeal = {}; for (const id in ptables) poker[id] = pPub(ptables[id]); for (const id in dtables) pdeal[id] = dPub(dtables[id]);
  return { poker, pdeal };
}
export function cardsJoin(pl) {
  const ps = pSeatOf(pl.cid); if (ps) { ps.s.pid = pl.id; ps.s.nick = pl.nick; pEmit(ps.T); }
  const ds = dSeatOf(pl.cid); if (ds) { ds.s.pid = pl.id; ds.s.away = false; dEmit(ds.T); }
  const db = dBankOf(pl.cid); if (db) { db.banker.pid = pl.id; db.banker.away = false; dEmit(db); }
}
export function cardsLeave(pl) {
  const ps = pSeatOf(pl.cid); if (ps) pMsg(Object.assign({}, pl, { id: ps.s.pid, nick: ps.s.nick }), { a: 'leave' });
  const ds = dSeatOf(pl.cid); if (ds) dMsg(Object.assign({}, pl, { id: ds.s.pid }), { a: 'leave' });
  const db = dBankOf(pl.cid); if (db) { db.banker.away = true; if (db.phase === 'open' || db.phase === 'closed') dClose(db); else db.banker.closing = true; }
}
export function cardsMsg(pl, m) {
  if (m.g === 'poker') { pMsg(pl, m); return true; }
  if (m.g === 'pdeal') { dMsg(pl, m); return true; }
  return false;
}
// The owner panel's view of the card room.
export function cardsAdmin() {
  return { poker: Object.values(ptables).map((T) => ({ id: T.id, name: T.name, players: T.seats.filter(Boolean).length, pot: potTotal(T) })),
    dealer: Object.values(dtables).map((T) => ({ id: T.id, banker: T.banker ? T.banker.nick : '', bank: T.banker ? T.banker.bank : 0 })) };
}
void walletCoins;
