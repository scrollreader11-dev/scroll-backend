/* Scrolls Casino 2.0: owner events, run by the server so they reach everyone on the floor.
   The owner starts one (from the floor or the owner panel); the server picks a seed so every
   screen builds the same layout, tells late joiners how far in it is, pays what players grab
   (capped per player, so a modified client can't print Scrolls) and pays a prize at the end to
   everyone who was there. Golden Hour doubles real winnings server-side.
   casino2world.js owns the players and calls these hooks. */
import { grantCoins, worldProfile, setWinBoost } from './casino.js';

// dur in seconds; prize: paid at the end to everyone present for at least PRESENT_MS;
// grab: per-tier [value, cap per player]; spacing: least time between two grabs by one player
export const EV_DEFS = {
  uprising:  { name: 'Gim Uprising',      dur: 26, prize: 250000, grab: { a: [25000, 8] } },
  giant:     { name: 'The Big Gim',       dur: 18, prize: 500000 },
  scrollrain:{ name: 'Scroll Storm',      dur: 22, prize: 50000,  grab: { a: [50000, 12] } },
  disco:     { name: 'Disco Fever',       dur: 24, prize: 150000 },
  blackout:  { name: 'Blackout',          dur: 16, prize: 100000 },
  golden:    { name: 'Golden Hour',       dur: 30, prize: 300000 },
  meteor:    { name: 'Meteor Shower',     dur: 30, prize: 200000, grab: { a: [40000, 10], b: [150000, 2] } },
  treasure:  { name: 'Treasure Hunt',     dur: 36, prize: 100000, grab: { a: [60000, 6], b: [250000, 1] }, spacing: 1200 },
  balloons:  { name: 'Balloon Drop',      dur: 26, prize: 100000, grab: { a: [15000, 18], b: [100000, 3] } },
  tornado:   { name: 'Scroll Tornado',    dur: 28, prize: 120000, grab: { a: [20000, 20] }, spacing: 400 },
  dragon:    { name: 'Dragon Parade',     dur: 34, prize: 200000, grab: { a: [50000, 8], b: [200000, 1] } },
  winter:    { name: 'Winter Wonderland', dur: 36, prize: 250000, grab: { a: [75000, 5], b: [300000, 1] } },
  boss:      { name: 'Boss Raid',         dur: 50, prize: 300000 },
  wheel:     { name: 'Wheel of Fortune',  dur: 24, prize: 0 },
  spotlight: { name: 'Lucky Spotlight',   dur: 22, prize: 25000 },
  fireworks: { name: 'Fireworks Finale',  dur: 32, prize: 150000, grab: { a: [30000, 10] } }
};
export const WHEEL = [1, 2, 3, 2, 5, 1, 3, 10, 2, 5, 1, 25];   // x 50,000; the server picks the segment
const WHEEL_BASE = 50000, SPOT_PRIZE = 1000000, PRESENT_MS = 4000;
const BOSS_HIT_GAP = 150, BOSS_PER_HIT = 2500, BOSS_MIN_HITS = 5;

let api = null;            // { players, broadcast, send }
const live = new Map();    // id -> event
let seq = 1;
export function initEvents(a) { api = a; }

function pubEv(ev) { return { id: ev.id, kind: ev.kind, at: ev.at, dur: ev.dur, x: ev.x, y: ev.y, by: ev.by, look: ev.look, seed: ev.seed, data: ev.data }; }
export function eventsForWelcome() { const now = Date.now(); return [...live.values()].filter((e) => now < e.at + e.dur * 1000).map(pubEv); }
export function eventKinds() { return Object.keys(EV_DEFS).map((k) => ({ key: k, name: EV_DEFS[k].name, dur: EV_DEFS[k].dur })); }
export function activeEvents() { return [...live.values()].map((e) => ({ id: e.id, kind: e.kind, left: Math.max(0, Math.round((e.at + e.dur * 1000 - Date.now()) / 1000)) })); }

export function startEvent(kind, opt) {
  const d = EV_DEFS[kind]; if (!d || !api) return { error: 'unknown', message: 'No event called ' + kind + '.' };
  for (const e of live.values()) if (e.kind === kind) return { error: 'running', message: d.name + ' is already running.' };
  const now = Date.now(), players = [...api.players.values()];
  const ev = { id: seq++, kind, at: now + 600, dur: d.dur, x: Math.round(opt.x || 35.5 * 48), y: Math.round(opt.y || 37 * 48), by: String(opt.by || 'The owner').slice(0, 24), look: opt.look || null,
    seed: (Math.random() * 2 ** 31) >>> 0, data: {}, got: new Map(), lastGrab: new Map(), seen: new Map(), hits: new Map(), done: false };
  for (const p of players) ev.seen.set(p.cid, now);
  if (kind === 'wheel') { ev.data.seg = Math.floor(Math.random() * WHEEL.length); ev.data.wheel = WHEEL; ev.data.base = WHEEL_BASE; }
  if (kind === 'spotlight') {
    const pool = players.filter((p) => !p.own).sort(() => Math.random() - 0.5), pick = (pool.length ? pool : players).slice(0, 3);
    ev.data.winners = pick.map((p) => p.id); ev.data.prize = SPOT_PRIZE; ev.winCids = pick.map((p) => p.cid);
  }
  if (kind === 'boss') { ev.data.max = ev.data.hp = Math.max(150, 60 * players.length); ev.data.hpAt = 0; }
  live.set(ev.id, ev);
  api.broadcast({ t: 'ev', ev: pubEv(ev), now });
  setTimeout(() => finish(ev), ev.at - now + ev.dur * 1000);
  return { ok: true, id: ev.id, name: d.name, dur: d.dur };
}
export function stopEvents() {
  const n = live.size; for (const ev of live.values()) { ev.done = true; ev.stopped = true; }
  live.clear(); if (api) api.broadcast({ t: 'evstop' }); return { ok: true, stopped: n };
}

// someone joins mid-event: they count as present from now
export function eventJoin(p) { const now = Date.now(); for (const ev of live.values()) if (!ev.seen.has(p.cid)) ev.seen.set(p.cid, now); }

function pay(p, amt, why) { if (!(amt > 0)) return 0; const bal = grantCoins(p.cid, amt); api.send(p.ws, { t: 'evpay', amt, why, bal }); return amt; }

export function eventMsg(p, m, now) {
  if (m.t === 'evstart') {
    if (!p.own) return true;
    const r = startEvent(String(m.kind || ''), { x: Number(m.x) || p.x, y: Number(m.y) || p.y, by: p.nick, look: p.look });
    if (r.error) api.send(p.ws, { t: 'sayerr', msg: r.message });
    return true;
  }
  if (m.t === 'evstop') { if (p.own) stopEvents(); return true; }
  if (m.t === 'evgrab') {
    const ev = live.get(m.id | 0); if (!ev || ev.done || now < ev.at) return true;
    const d = EV_DEFS[ev.kind], tier = m.k === 'b' ? 'b' : 'a', g = d.grab && d.grab[tier]; if (!g) return true;
    const last = ev.lastGrab.get(p.cid) || 0; if (now - last < (d.spacing || 250)) return true;
    const key = p.cid + ':' + tier, n = ev.got.get(key) || 0; if (n >= g[1]) return true;
    ev.got.set(key, n + 1); ev.lastGrab.set(p.cid, now);
    ev.total = ev.total || new Map(); ev.total.set(p.cid, (ev.total.get(p.cid) || 0) + g[0]);
    pay(p, g[0], 'grab');
    return true;
  }
  if (m.t === 'evhit') {
    const ev = live.get(m.id | 0); if (!ev || ev.kind !== 'boss' || ev.done || now < ev.at + 4000 || ev.data.hp <= 0) return true;
    const h = ev.hits.get(p.cid) || { n: 0, last: 0 }; if (now - h.last < BOSS_HIT_GAP) return true;
    h.n++; h.last = now; ev.hits.set(p.cid, h);
    ev.data.hp = Math.max(0, ev.data.hp - 1);
    if (ev.data.hp === 0) { ev.data.downAt = now; api.broadcast({ t: 'evboss', id: ev.id, hp: 0, max: ev.data.max, down: now, by: p.nick }); setTimeout(() => finish(ev), 6000); }
    else if (now - ev.data.hpAt > 200) { ev.data.hpAt = now; api.broadcast({ t: 'evboss', id: ev.id, hp: ev.data.hp, max: ev.data.max }); }
    return true;
  }
  return false;
}

function finish(ev) {
  if (ev.done) return; ev.done = true; live.delete(ev.id);
  const d = EV_DEFS[ev.kind], now = Date.now();
  for (const p of api.players.values()) {
    const since = ev.seen.get(p.cid); if (!since || now - since < PRESENT_MS) continue;
    let amt = d.prize, label = d.name;
    if (ev.kind === 'wheel') amt = WHEEL[ev.data.seg] * WHEEL_BASE;
    if (ev.kind === 'spotlight' && ev.winCids.includes(p.cid)) amt = SPOT_PRIZE;
    if (ev.kind === 'boss') {
      const h = ev.hits.get(p.cid);
      if (ev.data.hp > 0) amt = 25000;                                  // the boss got away
      else amt = h && h.n >= BOSS_MIN_HITS ? d.prize + h.n * BOSS_PER_HIT : 25000;
    }
    const grabbed = (ev.total && ev.total.get(p.cid)) || 0;
    const bal = amt > 0 ? grantCoins(p.cid, amt) : null;
    api.send(p.ws, { t: 'evprize', id: ev.id, kind: ev.kind, name: label, amt, grabbed, bal, won: ev.kind === 'boss' ? ev.data.hp <= 0 : undefined });
  }
  api.broadcast({ t: 'evend', id: ev.id });
}

// Golden Hour: real winnings on the 2.0 floor pay double while it runs
setWinBoost((prof) => {
  if (!api) return 1;
  let on = false; const now = Date.now();
  for (const e of live.values()) if (e.kind === 'golden' && now >= e.at && now < e.at + e.dur * 1000) { on = true; break; }
  if (!on) return 1;
  for (const p of api.players.values()) if (worldProfile(p.cid) === prof) return 2;
  return 1;
});
