// ============================================================
//  VIP Lounge — Gold Chips, the high-stakes currency.
//  Players buy Gold Chips with Scrolls (those Scrolls are deleted), then gamble them here:
//  Gold Slots (with its own progressive jackpot), Blackjack, Crash and Roulette.
//  Gold can't be sent to other players and can't be turned back into Scrolls, so every
//  chip bought pulls Scrolls out of the economy, and the house edge slowly drains Gold too.
//  Routes: /api/casino/vip/*  (see handleVip). State lives on each profile as p.gold / p.vip.
// ============================================================
import { randomInt } from 'node:crypto';

const rnd = (n) => randomInt(n);
const rf = () => randomInt(1_000_000_000) / 1_000_000_000;

export const GOLD_PRICE = 10000;
// Gold Wheel spaces (multipliers). 30 blanks, 12 ×1.2, 6 ×2, 3 ×3, one ×5 and one ×7: about 89% back.
export const VWHEEL = (() => { const w = []; const add = (m, n) => { for (let i = 0; i < n; i++) w.push(m); }; add(0, 30); add(1.2, 12); add(2, 6); add(3, 3); add(5, 1); add(7, 1);
  const order = []; let a = w.filter((x) => x === 0), b = w.filter((x) => x !== 0); while (a.length || b.length) { if (b.length) order.push(b.shift()); if (a.length) order.push(a.shift()); if (a.length && order.length % 3 === 2) order.push(a.shift()); } return order; })();
// Gold Plinko payouts by landing slot (0..12).
export const VPLINKO = [70, 16, 5, 2, 0.8, 0.35, 0.2, 0.35, 0.8, 2, 5, 16, 70];       // Scrolls per Gold Chip unless the owner changes it
const JP_SEED = 20000, JP_CUT = 0.02;   // the VIP jackpot starts at 20,000 Poker Chips and takes 2% of every slots bet
const MAX_BET = 10_000;   // 10,000 chips = 5M Scrolls (it was 20 million chips, worth 10 billion Scrolls)
// Gold Chips are retired: every VIP game uses Poker Chips. Old Gold turns into chips at the same Scroll value.
export const GOLD_TO_CHIPS = 20;

// ---------------------------------------------------------------- Gold slots
// Weights out of 100. Three 👑 wins the whole Gold jackpot. Pays below are "times your bet", paid back with the bet.
export const VSLOT = [['🍒', 30, 5], ['🍋', 25, 10], ['🔔', 18, 20], ['🍀', 12, 40], ['7️⃣', 8, 100], ['💎', 4, 300], ['👑', 3, 0]];
const VSLOT_TOTAL = VSLOT.reduce((a, s) => a + s[1], 0);
const TWO_CHERRY = 1.5;   // VIP odds are tougher than the floor: about 83% back, plus the jackpot                  // exactly two 🍒 anywhere
function spinReel() { let r = rnd(VSLOT_TOTAL); for (const s of VSLOT) { if (r < s[1]) return s[0]; r -= s[1]; } return VSLOT[0][0]; }
// Fixed-pay return, without the jackpot (used by the audit script and the owner panel).
export function vslotRtp() {
  let ev = 0; const p = (w) => w / VSLOT_TOTAL;
  for (const s of VSLOT) ev += Math.pow(p(s[1]), 3) * s[2];
  const pc = p(VSLOT[0][1]); ev += 3 * pc * pc * (1 - pc) * TWO_CHERRY;
  return ev;
}

// ---------------------------------------------------------------- cards
const SUITS = ['♠', '♥', '♦', '♣'];
function deck() { const d = []; for (const s of SUITS) for (let n = 1; n <= 13; n++) d.push({ n, s }); for (let i = d.length - 1; i > 0; i--) { const j = rnd(i + 1); [d[i], d[j]] = [d[j], d[i]]; } return d; }
function isSoft(h) { let v = 0, aces = 0; for (const c of h) { if (c.n === 1) { aces++; v += 11; } else v += Math.min(10, c.n); } while (v > 21 && aces) { v -= 10; aces--; } return aces > 0 && v <= 21; }
function handValue(h) { let v = 0, aces = 0; for (const c of h) { if (c.n === 1) { aces++; v += 11; } else v += Math.min(10, c.n); } while (v > 21 && aces) { v -= 10; aces--; } return v; }

// ---------------------------------------------------------------- roulette (European, one zero)
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
// VIP roulette has 0 AND 00 (38 pockets): numbers pay 36x, outside bets 2x/3x, about 94.7% back.
function roulPay(choice, n) {
  if (choice === 'n00') return n === 37 ? 36 : 0;
  if (/^n\d+$/.test(choice)) return Number(choice.slice(1)) === n ? 36 : 0;
  if (n === 0 || n === 37) return 0;
  switch (choice) {
    case 'red': return REDS.has(n) ? 2 : 0;
    case 'black': return REDS.has(n) ? 0 : 2;
    case 'even': return n % 2 === 0 ? 2 : 0;
    case 'odd': return n % 2 === 1 ? 2 : 0;
    case 'low': return n <= 18 ? 2 : 0;
    case 'high': return n >= 19 ? 2 : 0;
    case 'd1': return n <= 12 ? 3 : 0;
    case 'd2': return n >= 13 && n <= 24 ? 3 : 0;
    case 'd3': return n >= 25 ? 3 : 0;
  }
  return -1;
}
const ROUL_OK = (c) => c === 'n00' || ['red', 'black', 'even', 'odd', 'low', 'high', 'd1', 'd2', 'd3'].includes(c) || (/^n\d+$/.test(c) && Number(c.slice(1)) <= 36);

// ---------------------------------------------------------------- per-player rounds in progress
const bj = {}, crash = {}, hilo = {}, tower = {};
// Tower: doors per floor and traps per floor for each difficulty. Each safe floor multiplies by 0.96 / chance.
export const TOWER = { easy: [4, 1], medium: [3, 1], hard: [3, 2] };
const TOWER_FLOORS = 8;
const towerStep = (mode) => { const [d, tr] = TOWER[mode]; return 0.96 / ((d - tr) / d); };
const cardOf = () => 1 + rnd(13);   // 1 = Ace (low) ... 13 = King

function vipOf(p) {
  if (Number.isFinite(p.gold) && p.gold > 0) { p.chips = Math.floor((p.chips || 0) + p.gold * GOLD_TO_CHIPS); }
  p.gold = 0; if (!Number.isFinite(p.chips)) p.chips = 0;
  if (!p.vip || typeof p.vip !== 'object') p.vip = { bought: 0, spent: 0, wagered: 0, won: 0, biggest: 0, plays: 0 };
  return p.vip;
}
function takeBet(p, raw) {
  const bet = Math.floor(Number(raw) || 0);
  if (!(bet >= 1)) return { error: 'bad-bet', message: 'Bet at least 1 chip.' };
  if (bet > MAX_BET) return { error: 'max-bet', message: 'The VIP limit is ' + MAX_BET.toLocaleString('en-US') + ' chips a bet.' };
  if (bet > p.chips) return { error: 'no-chips', message: 'You don’t have that many chips. Buy more at the Chip Cashier by the door.' };
  p.chips -= bet;
  return { bet };
}
function settle(env, p, bet, payout) {
  // Same per-round cap as the rest of the casino (the owner's "max win", turned into chips). VIP wins had no cap,
  // so a big VIP bet on Crash or Hi-Lo could pay billions.
  const v = vipOf(p), cap = env.maxWinChips ? env.maxWinChips() : 0;
  payout = Math.max(0, Math.floor(payout)); if (cap > 0) payout = Math.min(payout, cap);
  p.chips += payout; v.wagered += bet; v.plays++;
  if (payout > bet) v.won += payout - bet;
  if (payout > v.biggest) v.biggest = payout;
  try { env.quest && env.quest('play'); if (payout > bet) env.quest && env.quest('win'); } catch (e) {}
  env.save();
  return payout;
}

// env: { cid, p, cfg(), save(), flush(), jp(), users(), publicProfile(), quest(k), store(), goldItem(id) }
export function goldPriceOf(cfg) { const v = cfg && cfg.goldPrice; return Number.isFinite(v) && v >= 100 ? Math.floor(v) : GOLD_PRICE; }

export function handleVip(path, body, env) {
  if (!path.startsWith('/api/casino/vip')) return null;
  const act = path.slice('/api/casino/vip'.length).replace(/^\//, '');
  const { p, cid } = env, cfg = env.cfg() || {}, jp = env.jp(), price = goldPriceOf(cfg);
  vipOf(p);
  const out = (o) => ({ ok: true, ...o, gold: 0, chips: p.chips, jackpot: jp.pool, profile: env.publicProfile() });

  if (act === '' || act === 'state') {
    return out({ price, inRoom: env.inRoom(), chipPrice: env.chipPrice, wheel: VWHEEL, plinko: VPLINKO, vipUntil: p.vipUntil || 0, vipFee: env.vipFee(), jpLast: jp.last || null, stats: { ...p.vip }, slots: VSLOT.map((s) => ({ sym: s[0], pay: s[2] })), twoCherry: TWO_CHERRY, bj: bj[cid] ? bjView(bj[cid], bj[cid].done) : null, crash: crash[cid] && !crash[cid].done ? { startTime: crash[cid].startTime, k: crash[cid].k, bet: crash[cid].bet } : null, closed: !!cfg.closed });
  }
  if (act === 'top') {
    const rows = Object.values(env.users()).filter((u) => (u.chips || 0) > 0).sort((a, b) => b.chips - a.chips).slice(0, 25)
      .map((u) => ({ nick: u.nick || 'player', chips: u.chips, biggest: (u.vip && u.vip.biggest) || 0, color: u.color || '', tag: u.tag || '' }));
    return { ok: true, rows, jackpot: jp.pool, jpLast: jp.last || null };
  }
  if (cfg.closed) return { error: 'closed', message: 'The casino is closed for now.' };

  // ---- the day pass that opens the VIP Lounge door. The fee is deleted.
  if (act === 'pass') {
    const t = Date.now();
    if ((p.vipUntil || 0) > t) return out({ vipUntil: p.vipUntil, already: true });
    const fee = env.vipFee();
    if (fee > p.coins) return { error: 'broke', message: 'The VIP pass costs ' + fee.toLocaleString('en-US') + ' Scrolls.' };
    p.coins -= fee; p.vipUntil = t + env.passMs; p.vip.passes = (p.vip.passes || 0) + 1; env.burn('vippass', fee);
    env.save(); env.flush();
    return out({ vipUntil: p.vipUntil, paid: fee });
  }
  if ((p.vipUntil || 0) <= Date.now()) return { error: 'no-pass', message: 'You need a VIP pass. Buy one at the velvet rope east of the Shop.' };
  if (!env.inRoom()) return { error: 'not-in-room', message: 'Walk into the VIP Lounge to play. It\'s east of the Shop.' };

  // ---- Poker Chips: 500 Scrolls each, cash back at the same rate (card tables use only chips)
  if (act === 'chips/buy' || act === 'chips/sell') {
    const n = Math.floor(Number(body.count) || 0), price = env.chipPrice;
    if (!(n >= 1 && n <= 1000000)) return { error: 'bad-amount', message: 'Pick how many chips.' };
    if (act === 'chips/buy') { if (n * price > p.coins) return { error: 'broke', message: n.toLocaleString('en-US') + ' chips cost ' + (n * price).toLocaleString('en-US') + ' Scrolls.' }; p.coins -= n * price; p.chips = (p.chips || 0) + n; }
    else { if ((p.chips || 0) < n) return { error: 'no-chips', message: 'You only have ' + (p.chips || 0).toLocaleString('en-US') + ' chips.' }; p.chips -= n; p.coins += n * price; }
    env.save(); env.flush();
    return out({ chips: p.chips, n });
  }

  // ---- Gold Dice: pick your chance to win; payout is 90% of fair odds
  if (act === 'dice') {
    const chance = Math.max(2, Math.min(90, Math.floor(Number(body.chance) || 50)));
    const t = takeBet(p, body.bet); if (t.error) return t;
    const roll = rnd(10000) / 100, mult = Math.floor((90 / chance) * 100) / 100, win = roll < chance;
    const payout = settle(env, p, t.bet, win ? t.bet * mult : 0);
    return out({ roll, chance, mult, won: win, win: payout, bet: t.bet });
  }
  // ---- Gold Wheel: 53 spaces, about 89% back
  if (act === 'wheel') {
    const t = takeBet(p, body.bet); if (t.error) return t;
    const i = rnd(VWHEEL.length), mult = VWHEEL[i];
    const payout = settle(env, p, t.bet, t.bet * mult);
    return out({ i, mult, win: payout, bet: t.bet });
  }
  // ---- Gold Plinko: 12 rows, big edges, about 88% back
  if (act === 'plinko') {
    const t = takeBet(p, body.bet); if (t.error) return t;
    const path = []; let slot = 0; for (let r = 0; r < 12; r++) { const right = rnd(2); path.push(right); slot += right; }
    const mult = VPLINKO[slot], payout = settle(env, p, t.bet, t.bet * mult);
    return out({ path, slot, mult, win: payout, bet: t.bet });
  }

  // ---- the old Gold exchange is retired (Poker Chips are bought at the Chip Cashier)
  if (act === 'buy') return { error: 'retired', message: 'Gold is gone. Buy Poker Chips at the Chip Cashier instead.' };

  // ---- Gold-only items
  if (act === 'item') {
    const it = env.goldItem(String(body.itemId || ''));
    if (!it) return { error: 'bad-item' };
    if (p.inventory.includes(it.id)) return { error: 'owned', message: 'You already own that.' };
    if (p.chips < it.gold) return { error: 'no-chips', message: 'That costs ' + it.gold.toLocaleString('en-US') + ' chips.' };
    p.chips -= it.gold; p.inventory.push(it.id); env.save(); env.flush();
    return out({ item: it.id });
  }

  // ---- Gold slots
  if (act === 'slots') {
    const t = takeBet(p, body.bet); if (t.error) return t;
    const cut = Math.floor(t.bet * JP_CUT * 100) / 100; jp.pool = Math.round((jp.pool + cut) * 100) / 100;
    const reels = [spinReel(), spinReel(), spinReel()];
    let mult = 0, jackpot = 0;
    if (reels[0] === reels[1] && reels[1] === reels[2]) {
      const s = VSLOT.find((x) => x[0] === reels[0]);
      if (s[0] === '👑') { jackpot = Math.floor(jp.pool); jp.last = { nick: p.nick || 'player', amount: jackpot, at: Date.now() }; jp.pool = JP_SEED; }
      else mult = s[2];
    } else if (reels.filter((r) => r === '🍒').length === 2) mult = TWO_CHERRY;
    let payout = settle(env, p, t.bet, t.bet * mult);   // the jackpot is paid in full on top (it comes from players' own bets)
    if (jackpot) { p.chips += jackpot; payout += jackpot; if (payout > p.vip.biggest) p.vip.biggest = payout; env.save(); env.flush(); }
    return out({ reels, mult, win: payout, jackpotWon: jackpot, bet: t.bet });
  }

  // ---- Gold roulette
  if (act === 'roulette') {
    const choice = String(body.choice || '');
    if (!ROUL_OK(choice)) return { error: 'bad-pick', message: 'Pick a color, a dozen or a number.' };
    const t = takeBet(p, body.bet); if (t.error) return t;
    const n = rnd(38), mult = roulPay(choice, n);
    const payout = settle(env, p, t.bet, t.bet * mult);
    return out({ n: n === 37 ? '00' : n, color: n === 0 || n === 37 ? 'green' : REDS.has(n) ? 'red' : 'black', choice, mult, win: payout, bet: t.bet });
  }

  // ---- Gold blackjack (dealer stands on 17, blackjack pays 3 to 2, double on any first two cards)
  if (act.startsWith('bj/')) {
    const op = act.slice(3); let g = bj[cid];
    if (op === 'start') {
      if (g && !g.done) return { error: 'in-progress', message: 'Finish your hand first.', bj: bjView(g, false) };
      const t = takeBet(p, body.bet); if (t.error) return t;
      const d = deck(); g = bj[cid] = { deck: d, player: [d.pop(), d.pop()], dealer: [d.pop(), d.pop()], bet: t.bet, done: false, result: '', win: 0 };
      if (handValue(g.player) === 21 || handValue(g.dealer) === 21) bjSettle(env, p, g);
      env.save(); return out({ bj: bjView(g, g.done) });
    }
    if (!g || g.done) return { error: 'no-game', message: 'Deal a new hand.' };
    if (op === 'hit') {
      g.player.push(g.deck.pop());
      if (handValue(g.player) > 21) { g.done = true; g.result = 'bust'; settle(env, p, g.bet, 0); }
      else if (handValue(g.player) === 21) bjSettle(env, p, g);
      env.save(); return out({ bj: bjView(g, g.done) });
    }
    if (op === 'double') {
      if (g.player.length !== 2) return { error: 'bad-action', message: 'You can only double on your first two cards.' };
      if (p.chips < g.bet) return { error: 'no-chips', message: 'You need ' + g.bet + ' more chips to double.' };
      p.chips -= g.bet; g.bet *= 2; g.player.push(g.deck.pop());
      if (handValue(g.player) > 21) { g.done = true; g.result = 'bust'; settle(env, p, g.bet, 0); } else bjSettle(env, p, g);
      env.save(); return out({ bj: bjView(g, true) });
    }
    if (op === 'stand') { bjSettle(env, p, g); env.save(); return out({ bj: bjView(g, true) }); }
    return { error: 'bad-action' };
  }

  // ---- Limbo: pick a target; one roll. Land on or above it and win bet × target. About 96% back.
  if (act === 'limbo') {
    const target = Math.max(1.01, Math.min(1000, Math.floor((Number(body.target) || 2) * 100) / 100));
    const t = takeBet(p, body.bet); if (t.error) return t;
    const u = rnd(1e9) / 1e9, result = Math.max(1, Math.min(10000, Math.floor((0.96 / (1 - u)) * 100) / 100)), won = result >= target;
    const payout = settle(env, p, t.bet, won ? t.bet * target : 0);
    return out({ result, target, won, win: payout, bet: t.bet });
  }
  // ---- Hi-Lo: guess if the next card is higher or lower (a tie counts for you). Each right guess grows the pot.
  if (act.startsWith('hilo/')) {
    const op = act.slice(5), g = hilo[cid];
    if (op === 'start') {
      if (g && !g.done) return out({ resume: true, card: g.card, mult: g.mult, n: g.n, bet: g.bet, odds: hiloOdds(g.card), cards: g.cards });   // pick up where they left off
      const t = takeBet(p, body.bet); if (t.error) return t;
      hilo[cid] = { bet: t.bet, card: cardOf(), mult: 1, n: 0, done: false, cards: [] }; hilo[cid].cards.push(hilo[cid].card);
      env.save(); return out({ card: hilo[cid].card, mult: 1, n: 0, bet: t.bet, odds: hiloOdds(hilo[cid].card) });
    }
    if (!g || g.done) return { error: 'no-game', message: 'Start a round first.' };
    if (op === 'guess') {
      const hi = body.pick === 'hi', chance = hi ? (14 - g.card) / 13 : g.card / 13, next = cardOf(), right = hi ? next >= g.card : next <= g.card;
      g.cards.push(next); g.card = next;
      if (!right) { g.done = true; settle(env, p, g.bet, 0); return out({ card: next, right: false, done: true, win: 0, bet: g.bet, cards: g.cards }); }
      g.n++; g.mult = Math.min(1000, Math.floor(g.mult * (0.96 / chance) * 100) / 100);
      const capC = env.maxWinChips ? env.maxWinChips() : 0;   // at the win cap: cash out now
      if (g.mult >= 1000 || g.n >= 20 || (capC > 0 && g.bet * g.mult >= capC)) { g.done = true; const w = settle(env, p, g.bet, g.bet * g.mult); return out({ card: next, right: true, done: true, mult: g.mult, win: w, bet: g.bet, cards: g.cards }); }
      return out({ card: next, right: true, done: false, mult: g.mult, n: g.n, bet: g.bet, odds: hiloOdds(next) });
    }
    if (op === 'cashout') {
      g.done = true; if (g.n < 1) { p.chips += g.bet; env.save(); return out({ done: true, refunded: true, mult: 1, win: g.bet, bet: g.bet, cards: g.cards }); }   // no guesses yet: bet back
      const w = settle(env, p, g.bet, g.bet * g.mult); return out({ done: true, mult: g.mult, win: w, bet: g.bet, cards: g.cards });
    }
    return { error: 'bad-action' };
  }
  // ---- Tower: 8 floors. Pick a door on each floor; a trap ends it. Cash out any time.
  if (act.startsWith('tower/')) {
    const op = act.slice(6), g = tower[cid];
    if (op === 'start') {
      if (g && !g.done) return out({ resume: true, mode: g.mode, doors: TOWER[g.mode][0], floor: g.floor, mult: g.mult, picks: g.picks, step: towerStep(g.mode), floorsN: TOWER_FLOORS, bet: g.bet });
      const mode = TOWER[body.mode] ? body.mode : 'medium';
      const t = takeBet(p, body.bet); if (t.error) return t;
      const [doors, traps] = TOWER[mode], floors = [];
      for (let f = 0; f < TOWER_FLOORS; f++) { const set = new Set(); while (set.size < traps) set.add(rnd(doors)); floors.push([...set]); }
      tower[cid] = { bet: t.bet, mode, floors, floor: 0, mult: 1, done: false, picks: [] };
      env.save(); return out({ mode, doors, floor: 0, mult: 1, step: towerStep(mode), floorsN: TOWER_FLOORS, bet: t.bet });
    }
    if (!g || g.done) return { error: 'no-game', message: 'Start a climb first.' };
    if (op === 'pick') {
      const door = Math.floor(Number(body.door)), doors = TOWER[g.mode][0];
      if (!(door >= 0 && door < doors)) return { error: 'bad-door' };
      const traps = g.floors[g.floor]; g.picks.push(door);
      if (traps.includes(door)) { g.done = true; settle(env, p, g.bet, 0); return out({ trap: true, done: true, floor: g.floor, traps, all: g.floors, win: 0, bet: g.bet }); }
      g.floor++; g.mult = Math.floor(g.mult * towerStep(g.mode) * 100) / 100;
      const capC = env.maxWinChips ? env.maxWinChips() : 0;
      if (g.floor >= TOWER_FLOORS || (capC > 0 && g.bet * g.mult >= capC)) { g.done = true; const w = settle(env, p, g.bet, g.bet * g.mult); return out({ trap: false, done: true, top: true, floor: g.floor, traps, all: g.floors, mult: g.mult, win: w, bet: g.bet }); }
      return out({ trap: false, done: false, floor: g.floor, traps, mult: g.mult, bet: g.bet });
    }
    if (op === 'cashout') {
      g.done = true; if (g.floor < 1) { p.chips += g.bet; env.save(); return out({ done: true, refunded: true, floor: 0, mult: 1, all: g.floors, win: g.bet, bet: g.bet }); }
      const w = settle(env, p, g.bet, g.bet * g.mult); return out({ done: true, floor: g.floor, mult: g.mult, all: g.floors, win: w, bet: g.bet });
    }
    return { error: 'bad-action' };
  }
  // ---- Gold crash (the crash point never leaves the server)
  if (act.startsWith('crash/')) {
    const op = act.slice(6), g = crash[cid], k = env.crashRate(), mAt = (ms) => Math.max(1, Math.floor(Math.exp(k * Math.max(0, ms)) * 100) / 100);
    if (op === 'start') {
      if (g && !g.done) return { error: 'in-progress', message: 'You already have a rocket in the air.' };
      const t = takeBet(p, body.bet); if (t.error) return t;
      const capC = env.maxWinChips ? env.maxWinChips() : 0, capAt = capC > 0 ? Math.max(1.01, Math.floor((capC / t.bet) * 100) / 100) : 1000;
      let auto = Math.max(0, Math.min(1000, Math.floor((Number(body.auto) || 0) * 100) / 100));
      if (!(auto >= 1.01) || auto > capAt) auto = capAt;   // past the win cap it cashes out by itself
      crash[cid] = { bet: t.bet, point: rnd(12) === 0 ? 1 : env.crashRoll(), startTime: Date.now(), k, auto: auto >= 1.01 ? auto : 0, done: false };
      env.save(); return out({ startTime: crash[cid].startTime, k, bet: t.bet, auto: crash[cid].auto });
    }
    if (!g) return { error: 'no-game' };
    const now = mAt(Date.now() - g.startTime);
    // Auto cash-out and busts are worked out from the server clock whenever the player checks in.
    const finish = () => {
      if (g.done) return;
      if (g.auto && g.auto < g.point && now >= g.auto) { g.done = true; g.cashed = g.auto; g.win = settle(env, p, g.bet, g.bet * g.auto); return; }
      if (now >= g.point) { g.done = true; g.win = 0; settle(env, p, g.bet, 0); }
    };
    if (op === 'state') {
      finish();
      return out(g.done ? { done: true, point: g.point, cashed: g.cashed || 0, win: g.win || 0 } : { done: false, mult: now });
    }
    if (op === 'cashout') {
      finish();
      if (g.done) return out({ done: true, point: g.point, cashed: g.cashed || 0, win: g.win || 0, late: !g.cashed });
      const claimed = Number(body.mult) || now, m = Math.max(1, Math.min(claimed, now));
      g.done = true; g.cashed = m; g.win = settle(env, p, g.bet, g.bet * m);
      return out({ done: true, point: g.point, cashed: m, win: g.win });
    }
    return { error: 'bad-action' };
  }
  return { error: 'bad-action' };
}

function hiloOdds(card) { return { hi: Math.floor(0.96 / ((14 - card) / 13) * 100) / 100, lo: Math.floor(0.96 / (card / 13) * 100) / 100 }; }
function bjSettle(env, p, g) {
  if (g.done) return;
  const pv = handValue(g.player), natural = g.player.length === 2 && pv === 21, dNatural = g.dealer.length === 2 && handValue(g.dealer) === 21;
  // VIP table: the dealer hits soft 17, and blackjack pays 6 to 5.
  if (!natural && !dNatural) while (handValue(g.dealer) < 17 || (handValue(g.dealer) === 17 && isSoft(g.dealer))) g.dealer.push(g.deck.pop());
  const dv = handValue(g.dealer); let pay = 0;
  if (pv > 21) g.result = 'bust';
  else if (natural && !dNatural) { g.result = 'blackjack'; pay = Math.floor(g.bet * 2.2); }
  else if (dNatural && !natural) g.result = 'lose';
  else if (dv > 21 || pv > dv) { g.result = 'win'; pay = g.bet * 2; }
  else if (pv === dv) { g.result = 'push'; pay = g.bet; }
  else g.result = 'lose';
  g.done = true; g.win = settle(env, p, g.bet, pay);
}
function bjView(g, reveal) {
  return { player: g.player, dealer: reveal ? g.dealer : [g.dealer[0], { hidden: true }], pv: handValue(g.player), dv: reveal ? handValue(g.dealer) : handValue([g.dealer[0]]), bet: g.bet, done: g.done, result: g.result, win: g.win || 0, canDouble: !g.done && g.player.length === 2 };
}
