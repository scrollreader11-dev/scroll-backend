// ============================================================
// ScrollHub Casino — a coins game app (Blackjack, Slots, Coinflip,
// case opening) with a cosmetics store that shows up in chat.
// Self-contained: own persistence (tmp + Upstash KV) and HTTP API.
// Identity = sh_cid / sh_nick cookies (same as chat).
// ============================================================
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';
import { WebSocketServer } from 'ws';
import { handleMore, liveSnap, liveRestore } from './casinomore.js';
import { handleArcade } from './casinoarcade.js';
import { handleVip, goldPriceOf, GOLD_TO_CHIPS } from './casinovip.js';
import './dist/arcade/bannergen.js'; // sets globalThis.SHBanner (custom banners from the Sprite Studio)

const CASINO_FILE = pathJoin(tmpdir(), 'scrollhub-casino.json');
const START_COINS = 100000;   // every new account starts with 100,000 (was 20 million after the December 3 reset)
const DAILY_COINS = 750;
const DAILY_MS = 20 * 3600 * 1000; // claimable every 20h

const DEFAULT_MAX_BET = 5000000;  // 5M a bet unless the owner sets another limit (with the 25M win cap, a max bet can still win 5x)
const DEFAULT_MAX_WIN = 25000000;   // one round pays at most 25 million unless the owner sets another cap (progressive jackpots aside)

export function maxBetFor(game) {
  const cf = casino.cfg || {}, gc = (cf.games && game && cf.games[game]) || {};
  return gc.max || cf.maxBet || DEFAULT_MAX_BET;
}
export function maxWin() {
  return (casino.cfg && casino.cfg.maxPayout) || DEFAULT_MAX_WIN;
}
export function capWin(payout) {
  payout = Math.max(0, Math.floor(Number(payout) || 0));
  const cap = maxWin();
  return cap > 0 ? Math.min(payout, cap) : payout;
}

// ---- durable storage (mirrors server.js pattern) ----
const KV_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const KV_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const kvEnabled = !!(KV_URL && KV_TOKEN);
export async function kvGet(key) {
  if (!kvEnabled) return null;
  const r = await fetch(KV_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(['GET', key]) });
  if (!r.ok) throw new Error('kv get ' + r.status);
  const j = await r.json();
  if (j && j.error) throw new Error('kv get ' + j.error);   // an error answer is never "empty"
  return j && typeof j.result === 'string' ? j.result : null;
}
export async function kvSet(key, value) {
  if (!kvEnabled) return;
  const r = await fetch(KV_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(['SET', key, value]) });
  if (!r.ok) throw new Error('kv set ' + r.status);
  const j = await r.json().catch(() => null);
  if (j && j.error) throw new Error('kv set ' + j.error);
}

async function kvCmd(cmd, path = '') {
  if (!kvEnabled) return null;
  const r = await fetch(KV_URL + path, { method: 'POST', headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => null);
  if (!r.ok || (j && j.error)) throw new Error('kv ' + r.status + ' ' + ((j && j.error) || ''));
  if (path === '/pipeline') { const bad = (j || []).find((x) => x && x.error); if (bad) throw new Error('kv ' + bad.error); return j; }
  return j ? j.result : null;
}
const casino = { users: {}, gotd: null, codes: {}, tour: null, custom: [], subs: [], subBlock: {}, trusted: {}, survey: null, likes: {}, rigs: [], rigLog: [], cfg: { closed: false, maxBet: 0, minBet: 0, maxPayout: 0, games: {} } }; // cid -> profile; gotd override; event codes; weekly tournament
const TUT_PLAYS = 3, TUT_REWARD = 5000, TUT_VER = 2;   // was 1,000,000: every new account got a million, which flooded the economy
// Owner-adjustable tour settings (admin panel > Site controls): on/off, reward, and a version that replays it for everyone.
const tutOn = () => !(casino.cfg && casino.cfg.tutOn === false);
const tutReward = () => { const v = casino.cfg && casino.cfg.tutReward; return Number.isFinite(v) && v >= 0 ? Math.floor(v) : TUT_REWARD; };
const tutVer = () => Math.max(TUT_VER, (casino.cfg && casino.cfg.tutVer) | 0); // tutorial: casino rounds required, one-time Scroll reward
function blankProfile() {
  return { coins: (casino.cfg && casino.cfg.startCoins) || START_COINS, lastDaily: 0, streak: 0, gotdClaimed: '', weekNet: 0, weekKey: '', nick: '', inventory: [], tag: '', color: '', banner: '', avatarFx: '', titleFx: '', avatar: '', banner_url: '', profile_color: '', profile_public: true, look: { skin: 'skin_gim', body: 'body_sky', hat: '', acc: '', trail: '' }, stats: { wagered: 0, won: 0, biggest: 0, plays: 0, casesOpened: 0, peak: START_COINS, crashBest: 0, tipped: 0 } };
}
// Uploaded images live at /ci/<id>.<ext> on every server (shared KV). Old uploads were
// saved with the full address of whatever link they were uploaded on, which breaks when
// someone visits on a different link — so always store/serve the relative path.
export function relImg(u) {
  const s = String(u || '');
  const m = s.match(/^(?:https?:)?\/\/[^/]+(\/ci\/[A-Za-z0-9]+\.[A-Za-z0-9]+)(?:[?#].*)?$/);
  return m ? m[1] : s;
}
function fixImgs(p) { if (p) { if (p.avatar) p.avatar = relImg(p.avatar); if (p.banner_url) p.banner_url = relImg(p.banner_url); } }
function load(raw) { try { const d0 = JSON.parse(raw); if (d0 && Array.isArray(d0.custom)) { casino.custom = d0.custom; syncCustomStore(); } if (d0 && Array.isArray(d0.subs)) casino.subs = d0.subs; if (d0 && d0.subBlock && typeof d0.subBlock === 'object') casino.subBlock = d0.subBlock; if (d0 && d0.likes && typeof d0.likes === 'object') casino.likes = d0.likes; if (d0 && d0.trusted && typeof d0.trusted === 'object') casino.trusted = d0.trusted; if (d0 && d0.survey && typeof d0.survey === 'object') casino.survey = d0.survey; } catch (e) {} try { const d = JSON.parse(raw); if (d && d.users) { casino.users = d.users; for (const k in casino.users) fixImgs(casino.users[k]); } if (d && 'gotd' in d) casino.gotd = d.gotd; if (d && d.codes) casino.codes = d.codes; if (d && d.tour) casino.tour = d.tour; if (d && d.jackpot) casino.jackpot = d.jackpot; if (d && d.vipJp && typeof d.vipJp.pool === 'number') casino.vipJp = d.vipJp; if (d && Array.isArray(d.rigs)) casino.rigs = d.rigs; if (d && Array.isArray(d.rigLog)) casino.rigLog = d.rigLog; if (d && d.cfg) casino.cfg = { closed: false, maxBet: 0, minBet: 0, maxPayout: 0, games: {}, ...d.cfg, games: { ...(d.cfg.games || {}) } }; } catch (e) {} }
export async function initCasino() {
  try { if (fs.existsSync(CASINO_FILE)) load(fs.readFileSync(CASINO_FILE, 'utf8')); } catch (e) {}
  // Load the saved casino. If the database can't be read, NOTHING is saved back until it can: an empty
  // casino must never overwrite the real one. (The old "one-time reset" here is gone for good: a database
  // error could make it think it had never run, and it wiped everyone.)
  await loadFromKv();
  if (!kvLoaded) { const retry = setInterval(async () => { await loadFromKv(); if (kvLoaded) { clearInterval(retry); console.log('casino: database back, saves resume'); goldToChips(); reset15m().catch(() => {}); } }, 15000); }
  // Scrolls that were sitting on a poker table or a dealer's bank when the server restarted go back to their owners.
  try {
    let n = 0;
    for (const u of Object.values(casino.users)) { if (!u.escrow) continue; for (const k in u.escrow) { const a = Math.max(0, Math.floor(u.escrow[k] || 0)); if (a) { if (k.charAt(0) === 'c') u.chips = (u.chips || 0) + a; else u.coins += a; n++; } } delete u.escrow; }   // keys starting with c are Poker Chips
    if (n) { save(); flush(); console.log('casino: returned ' + n + ' table balances after restart'); }
  } catch (e) {}
  goldToChips();
  reset15m().catch((e) => console.log('casino: 15M reset failed:', e.message));
}
// December 6, 2026: everyone's Scrolls (staff too) set to 15 million, once. Runs only after the real data has loaded,
// and the full casino is saved to backup slot sh:casino:bak:7 first (Owner panel > Backup can bring it back).
// New accounts start with 100,000 from now on.
const RESET_TO = 15000000;
async function reset15m() {
  if (!kvLoaded || casino.cfg.reset15m || !Object.keys(casino.users).length) return;
  if (kvEnabled) await kvSet('sh:casino:bak:7', blob());   // throws (and skips the reset) if the backup can't be written
  let n = 0;
  for (const u of Object.values(casino.users)) { if (!u || typeof u !== 'object') continue; u.coins = RESET_TO; u.weekNet = 0; n++; }
  casino.cfg.reset15m = Date.now();
  if (casino.cfg.startCoins === 20000000) casino.cfg.startCoins = START_COINS;
  save(); await flush();
  console.log('casino: set ' + n + ' players to 15,000,000 Scrolls');
}
// Gold Chips are retired: everyone's Gold becomes Poker Chips at the same Scroll value (1 Gold = 20 chips),
// and the VIP jackpot is scaled the same way. Runs only once the real data has loaded.
function goldToChips() {
  if (!kvLoaded) return;
  let n = 0;
  for (const u of Object.values(casino.users)) { if (u && Number.isFinite(u.gold) && u.gold > 0) { u.chips = Math.floor((u.chips || 0) + u.gold * GOLD_TO_CHIPS); u.gold = 0; n++; } }
  if (casino.vipJp && !casino.cfg.jpChips) { casino.vipJp.pool = Math.round(casino.vipJp.pool * GOLD_TO_CHIPS); if (casino.vipJp.last) casino.vipJp.last.amount = Math.round((casino.vipJp.last.amount || 0) * GOLD_TO_CHIPS); }
  // Tip limit raised to 100M a day (once; the owner can still change it in Economy afterwards).
  if (!casino.cfg.tip100) { if (!(casino.cfg.tipCap >= TIP_CAP)) casino.cfg.tipCap = TIP_CAP; casino.cfg.tip100 = 1; save(); flush(); }
  if (n || !casino.cfg.jpChips) { casino.cfg.jpChips = 1; save(); flush(); if (n) console.log('casino: turned Gold into Poker Chips for ' + n + ' players'); }
}
// Table money (poker stacks, a dealer's bank, bets in a hand) is mirrored here so a restart can return it.
export function escrowSet(cid, key, amount) {
  const p = profileOf(cid); if (!p) return;
  if (!p.escrow) p.escrow = {};
  const a = Math.max(0, Math.floor(amount || 0));
  if (a) p.escrow[key] = a; else delete p.escrow[key];
  if (!Object.keys(p.escrow).length) delete p.escrow;
  save();
}
// Scrolls the tables delete (poker rake, dealer-table fees) are counted for the owner panel.
export function burnLog(kind, amount) {
  const a = Math.max(0, Math.floor(amount || 0)); if (!a) return;
  if (!casino.cfg.burn) casino.cfg.burn = {};
  casino.cfg.burn[kind] = (casino.cfg.burn[kind] || 0) + a; save();
}
// Takes Scrolls for a table buy-in or a dealer's bank (no per-bet limit: it isn't a bet yet).
export function walletTake(cid, amount) { const p = profileOf(cid); const a = Math.floor(Number(amount) || 0); if (a < 1) return { error: 'bad-amount' }; if (a > p.coins) return { error: 'broke' }; p.coins -= a; save(); return { ok: true, coins: p.coins }; }
// ---- VIP Lounge day pass (the room east of the Shop). 100,000 Scrolls for 24 hours unless the owner changes the fee.
const VIP_FEE = 100000, VIP_PASS_MS = 24 * 3600 * 1000;
// The casino floor tells us who is standing inside the VIP Lounge (set by casinoworld.js).
let vipRoomCheck = null;
export function setVipRoomCheck(fn) { vipRoomCheck = fn; }
export function inVipRoom(cid) { return !vipRoomCheck || vipRoomCheck(cid); }
export const vipFee = () => { const v = casino.cfg && casino.cfg.vipFee; return Number.isFinite(v) && v >= 0 ? Math.floor(v) : VIP_FEE; };
export function vipPassUntil(cid) { const p = casino.users[cid]; return p ? (p.vipUntil || 0) : 0; }
// ---- Poker Chips: the card-room currency. 500 Scrolls buy 1 chip at the VIP cashier; chips cash back at the same rate.
export const CHIP_PRICE = 500;
export function chipTake(cid, n) { const p = profileOf(cid); n = Math.floor(Number(n) || 0); if (n < 1) return { error: 'bad-amount' }; if ((p.chips || 0) < n) return { error: 'no-chips' }; p.chips -= n; save(); return { ok: true, chips: p.chips }; }
export function chipGive(cid, n) { const p = profileOf(cid); p.chips = Math.max(0, Math.floor((p.chips || 0) + Math.max(0, Math.floor(n)))); save(); return p.chips; }
export function walletChips(cid) { const p = casino.users[cid]; return p ? (p.chips || 0) : 0; }
export function walletName(cid) { const p = casino.users[cid]; return p ? (p.nick || 'player') : 'player'; }
let dirty = false;
let rigDry = false, rigPlays = null, rigPending = []; // owner rigging tool: see the Rigging section
// The big lists are saved as their own items, so a change to one doesn't resend the rest
// (an unchanged item is skipped by kvguard). Players are in the hash sh:cu.
const PARTS = ['custom', 'subs', 'codes', 'likes', 'survey'];
function blobMeta() { const o = JSON.parse(blob()); delete o.users; for (const p of PARTS) delete o[p]; o.parts = PARTS; return JSON.stringify(o); }
function blobPart(p) { return JSON.stringify(casino[p] === undefined ? null : casino[p]); }
function blob() { return JSON.stringify({ users: casino.users, gotd: casino.gotd, codes: casino.codes, tour: casino.tour, jackpot: casino.jackpot, vipJp: casino.vipJp, custom: casino.custom, cfg: casino.cfg, rigs: casino.rigs, rigLog: casino.rigLog.slice(-120), subBlock: casino.subBlock, trusted: casino.trusted, survey: casino.survey, likes: casino.likes, subs: casino.subs }); }
function save() { dirty = true; if (rigDry) return; try { fs.writeFileSync(CASINO_FILE, blob()); } catch (e) {} }
let kvLoaded = !kvEnabled;
// Every player is saved on their own (hash sh:cu, one field per player), and only when their profile changed.
// Sending everyone at once on every save is what used up the database's monthly allowance.
const savedHash = new Map();   // id -> md5 of what the database has for that player
const md5 = (x) => createHash('md5').update(x).digest('hex');
async function loadFromKv() {
  if (!kvEnabled) { kvLoaded = true; return; }
  try {
    const s = await kvGet('sh:casino');
    const h = await kvCmd(['HGETALL', 'sh:cu']);
    if (s) {                                           // settings, jackpot… (and, in older formats, the players and the big lists)
      const o = JSON.parse(s);
      if (Array.isArray(o.parts)) for (const p of o.parts) { const v = await kvGet('sh:casino:p:' + p); if (v != null && v !== '') { try { const pv = typeof v === 'string' ? JSON.parse(v) : v; if (pv != null) o[p] = pv; } catch (e) {} } }
      load(JSON.stringify(o));
    }
    if (Array.isArray(h) && h.length) {
      const users = {};
      for (let i = 0; i < h.length; i += 2) { try { users[h[i]] = JSON.parse(h[i + 1]); fixImgs(users[h[i]]); savedHash.set(h[i], md5(h[i + 1])); } catch (e) {} }
      casino.users = users;
    } else if (Object.keys(casino.users).length) { dirty = true; console.log('casino: moving ' + Object.keys(casino.users).length + ' players to per-player saves'); }
    kvLoaded = true;
  } catch (e) { console.log('casino: database read failed, holding saves:', e.message); }
}
let flushing = false;
async function flush() {
  if (!dirty || !kvLoaded || flushing || !kvEnabled) return;
  flushing = true; dirty = false;
  try {
    for (const p of PARTS) await kvSet('sh:casino:p:' + p, blobPart(p));   // each skipped when unchanged
    await kvSet('sh:casino', blobMeta());              // small: no players or big lists inside (skipped when unchanged)
    const sets = [], dels = [];
    for (const id in casino.users) { const j = JSON.stringify(casino.users[id]), hh = md5(j); if (savedHash.get(id) !== hh) sets.push([id, j, hh]); }
    for (const id of savedHash.keys()) if (!(id in casino.users)) dels.push(id);
    for (let i = 0; i < sets.length; i += 100) {
      const part = sets.slice(i, i + 100);
      await kvCmd([['HSET', 'sh:cu', ...part.flatMap((x) => [x[0], x[1]])]], '/pipeline');
      for (const x of part) savedHash.set(x[0], x[2]);
    }
    if (dels.length) { await kvCmd([['HDEL', 'sh:cu', ...dels]], '/pipeline'); dels.forEach((id) => savedHash.delete(id)); }
    // A full backup twice a day.
    const lb = (casino.cfg && casino.cfg.lastBackupAt) || 0;
    if (Date.now() - lb > 12 * 3600 * 1000 && Object.keys(casino.users).length) { casino.cfg.lastBackupAt = Date.now(); try { await kvSet('sh:casino:bak:' + Math.floor(Date.now() / (12 * 3600 * 1000)) % 4, blob()); } catch (e) {} dirty = true; }
  } catch (e) { dirty = true; console.log('casino: save failed:', e.message); }
  flushing = false;
}
// Owner tool: list the backups and bring one back.
export async function casinoBackups() {
  const out = [];
  for (const k of ['sh:casino:boot', ...Array.from({ length: 8 }, (_, i) => 'sh:casino:bak:' + i)]) {
    try { const v = await kvGet(k); if (!v) continue; const d = JSON.parse(v); const us = Object.values(d.users || {}); out.push({ key: k, users: us.length, scrolls: us.reduce((a, u) => a + Math.max(0, u.coins || 0), 0), top: us.sort((a, b) => (b.coins || 0) - (a.coins || 0)).slice(0, 3).map((u) => (u.nick || 'player') + ' ' + (u.coins || 0)) }); } catch (e) {}
  }
  return out;
}
export async function casinoRestore(key) {
  if (!/^sh:casino(:boot|:bak:[0-7])$/.test(key)) return { error: 'bad-key' };
  const v = await kvGet(key); if (!v) return { error: 'empty', message: 'That backup is empty.' };
  try { await kvSet('sh:casino:before-restore', blob()); } catch (e) {}
  casino.users = {}; load(v); const had = [...savedHash.keys()]; savedHash.clear(); had.forEach((id) => savedHash.set(id, 'stale')); kvLoaded = true; dirty = true; save(); await flush();
  return { ok: true, users: Object.keys(casino.users).length };
}
// Owner tool: casino profiles that carry a name, so an account that lost its link can be pointed back at its old one.
export function profilesByNick(name) {
  const n = String(name || '').toLowerCase();
  return Object.entries(casino.users).filter(([, u]) => (u.nick || '').toLowerCase() === n)
    .map(([id, u]) => ({ id, coins: u.coins || 0, gold: Math.floor(u.gold || 0), items: (u.inventory || []).length, plays: (u.stats && u.stats.plays) || 0, peak: (u.stats && u.stats.peak) || 0 }))
    .sort((a, b) => b.coins - a.coins);
}
setInterval(flush, 60000);   // once a minute (plus on shutdown): the free database plan has a request allowance
export { flush as flushCasino };
// Flush on shutdown so a redeploy doesn't drop the last few seconds.
for (const sig of ['SIGTERM', 'SIGINT']) {
  try { process.on(sig, async () => { try { await flush(); } catch (e) {} }); } catch (e) {}
}

// ---- identity ----
function parseCookies(req) {
  const out = {}; const h = req.headers.cookie || '';
  h.split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  return out;
}
function who(req) {
  if (req._auth) return { cid: req._auth.id, nick: String(req._auth.username).slice(0, 40) }; // trusted login
  const c = parseCookies(req);
  const cid = String(c.sh_cid || '').slice(0, 64);
  let nick = 'Guest'; try { nick = c.sh_nick ? decodeURIComponent(c.sh_nick) : 'Guest'; } catch (e) {}
  return { cid, nick: String(nick).slice(0, 40) };
}
const CID_OF = new WeakMap();
function profileOf(cid) {
  if (!cid) return null;
  if (!casino.users[cid]) { casino.users[cid] = blankProfile(); save(); }
  const p = casino.users[cid]; if (!CID_OF.has(p)) CID_OF.set(p, cid);
  return p;
}
// Cosmetics the chat system reads to decorate a player's name.
export function getCosmetics(cid) {
  const p = casino.users[cid];
  if (!p) return { tag: '', color: '', banner: '', avatarFx: '', titleFx: '', avatar: '' };
  return { tag: p.tag || '', color: p.color || '', banner: banOut(p.banner), avatarFx: p.avatarFx || '', titleFx: p.titleFx || '', avatar: relImg(p.avatar) };
}
// Profile picture / banner image + public-profile meta (set from the account page).
export function setProfileImage(cid, kind, url) {
  if (!cid) return null;
  const p = profileOf(cid);
  if (kind === 'avatar') p.avatar = relImg(url);
  else if (kind === 'banner') p.banner_url = relImg(url);
  save(); flush();
  return p;
}
export function setProfileMeta(cid, meta) {
  if (!cid) return null;
  const p = profileOf(cid);
  if (typeof meta.profile_color === 'string') p.profile_color = meta.profile_color.slice(0, 32);
  if (typeof meta.profile_public === 'boolean') p.profile_public = meta.profile_public;
  save(); flush();
  return p;
}
export function getProfileMeta(cid) {
  const p = casino.users[cid];
  if (!p) return { avatar_url: '', banner_url: '', profile_color: '', profile_public: true };
  return { avatar_url: relImg(p.avatar), banner_url: relImg(p.banner_url), profile_color: p.profile_color || '', profile_public: p.profile_public !== false };
}
// Admin: add (or remove, if negative) Scrolls for a player by client id.

// ---- Owner tools: casino limits, per-game switches, store item controls, player operations ----
export const GAME_LIST = [
  ['slots', 'Slots'], ['coinflip', 'Coinflip'], ['dice', 'Dice'], ['roulette', 'Roulette'], ['plinko', 'Plinko'], ['wheel', 'Big Wheel'], ['blackjack', 'Blackjack'], ['mines', 'Mines'], ['crash', 'Crash'], ['cases', 'Cases'],
  ['keno', 'Keno'], ['scratch', 'Scratch Cards'], ['baccarat', 'Baccarat'], ['shell', 'Shell Game'], ['penalty', 'Penalty Shootout'], ['war', 'Casino War'], ['hilo', 'Hi-Lo'], ['poker', 'Video Poker'], ['arcade', 'Arcade'],
];
function cfgNorm() { const c = casino.cfg; c.games = c.games || {}; c.items = c.items || {}; return c; }
export function casinoCfgGet() {
  const c = cfgNorm();
  return { cfg: { closed: !!c.closed, minBet: c.minBet || 0, maxBet: c.maxBet || 0, maxPayout: c.maxPayout || 0, dailyCoins: c.dailyCoins || 0, startCoins: c.startCoins || 0, games: c.games, items: c.items }, defaults: { dailyCoins: DAILY_COINS, startCoins: START_COINS, maxBet: DEFAULT_MAX_BET, maxPayout: DEFAULT_MAX_WIN }, games: GAME_LIST.map((g) => ({ id: g[0], name: g[1] })),
    items: STORE.filter((it) => !it.staff && !it.quest && it.price > 0).map((it) => ({ id: it.id, label: it.label, type: it.type, price: it.price, rarity: it.rarity || '' })) };
}
export function casinoCfgSet(a) {
  const c = cfgNorm(); const n = (v, hi) => Math.max(0, Math.min(hi, Math.floor(Number(v)) || 0));
  if (a.closed !== undefined) c.closed = !!a.closed;
  if (a.minBet !== undefined) c.minBet = n(a.minBet, 1e9);
  if (a.maxBet !== undefined) c.maxBet = n(a.maxBet, 1e12);
  if (a.maxPayout !== undefined) c.maxPayout = n(a.maxPayout, 1e12);
  if (a.dailyCoins !== undefined) c.dailyCoins = n(a.dailyCoins, 1e7);
  if (a.startCoins !== undefined) c.startCoins = n(a.startCoins, 1e9);
  if (a.game && a.game.id) {
    if (!GAME_LIST.some((g) => g[0] === a.game.id)) return { error: 'bad-game' };
    const g = (c.games[a.game.id] = c.games[a.game.id] || {});
    if (a.game.off !== undefined) g.off = !!a.game.off;
    if (a.game.min !== undefined) g.min = n(a.game.min, 1e9);
    if (a.game.max !== undefined) g.max = n(a.game.max, 1e12);
    if (!g.off && !g.min && !g.max) delete c.games[a.game.id];
  }
  if (a.item && a.item.id) {
    const it = STORE.find((x) => x.id === a.item.id); if (!it || it.staff || it.quest) return { error: 'bad-item' };
    const o = (c.items[it.id] = c.items[it.id] || {});
    if (a.item.off !== undefined) o.off = !!a.item.off;
    if (a.item.price !== undefined) { if (a.item.price === '' || a.item.price === null) delete o.price; else o.price = n(a.item.price, 1e9); }
    if (!o.off && o.price == null) delete c.items[it.id];
  }
  save(); flush(); return { ok: true };
}
// Player operations. `mod` ops are safe for moderators; the rest touch the economy and are owner only.
export const PLAYER_OPS = {
  'coins.set': { eco: 1, arg: 'number', run: (p, v) => { p.coins = Math.max(0, Math.min(1e12, Math.floor(v))); } },
  'coins.add': { eco: 1, arg: 'number', run: (p, v) => { p.coins = Math.max(0, Math.min(1e12, p.coins + Math.floor(v))); } },
  'coins.take': { eco: 1, arg: 'number', run: (p, v) => { p.coins = Math.max(0, p.coins - Math.floor(Math.abs(v))); } },
  'coins.reset': { eco: 1, run: (p) => { p.coins = (casino.cfg && casino.cfg.startCoins) || START_COINS; } },
  'coins.zero': { eco: 1, run: (p) => { p.coins = 0; } },
  'coins.double': { eco: 1, run: (p) => { p.coins = Math.min(1e12, p.coins * 2); } },
  'coins.halve': { eco: 1, run: (p) => { p.coins = Math.floor(p.coins / 2); } },
  'streak.set': { eco: 1, arg: 'number', run: (p, v) => { p.streak = Math.max(0, Math.min(1000, Math.floor(v))); } },
  'streak.clear': { eco: 1, run: (p) => { p.streak = 0; } },
  'stats.reset': { eco: 1, run: (p) => { p.stats = { plays: 0, won: 0, biggest: 0, wagered: 0, peak: p.coins }; } },
  'weekly.reset': { eco: 1, run: (p) => { p.weekNet = 0; } },
  'peak.reset': { eco: 1, run: (p) => { if (p.stats) p.stats.peak = p.coins; } },
  'tag.clear': { run: (p) => { p.tag = ''; p.titleFx = ''; } },
  'color.clear': { run: (p) => { p.color = ''; } },
  'banner.clear': { run: (p) => { p.banner = ''; } },
  'avatarfx.clear': { run: (p) => { p.avatarFx = ''; } },
  'titlefx.clear': { run: (p) => { p.titleFx = ''; } },
  'avatar.clear': { run: (p) => { p.avatar = ''; } },
  'bannerimage.clear': { run: (p) => { p.banner_url = ''; } },
  'look.reset': { run: (p) => { p.look = { ...LOOK_DEFAULT }; } },
  'cosmetics.clear': { run: (p) => { p.tag = ''; p.titleFx = ''; p.color = ''; p.banner = ''; p.avatarFx = ''; p.avatar = ''; p.banner_url = ''; p.look = { ...LOOK_DEFAULT }; } },
  'profile.private': { run: (p) => { p.profile_public = false; } },
  'profile.public': { run: (p) => { p.profile_public = true; } },
  'nick.clear': { run: (p) => { p.nick = ''; } },
};
export function adminPlayerOp(cid, op, val, owner) {
  const o = PLAYER_OPS[op]; if (!o) return { error: 'bad-op' };
  if (o.eco && !owner) return { error: 'owner only' };
  if (o.arg === 'number' && !Number.isFinite(Number(val))) return { error: 'bad-value', message: 'That needs a number.' };
  const p = profileOf(cid); o.run(p, Number(val)); save(); flush();
  return { ok: true, coins: p.coins };
}
export function hasProfile(cid) { return !!(cid && casino.users[cid]); }
// The pyramid boss in the games hub: beating it once gives the Pharaoh Crown (worn right away),
// the PYRAMID CONQUEROR title and 25,000 Scrolls. Only ever paid out once per player.
export function grantPyramid(cid) {
  if (!cid) return null;
  const p = profileOf(cid); if (!p) return null;
  p.quests = p.quests || {};
  if (p.quests.pyramid) return { ok: true, first: false, coins: p.coins };
  p.quests.pyramid = Date.now();
  for (const id of ['hat_pharaoh', 'tag_pyramid']) if (!p.inventory.includes(id)) p.inventory.push(id);
  ensureLook(p).hat = 'hat_pharaoh'; p.tag = 'PYRAMID CONQUEROR'; p.titleFx = 'gold';
  p.coins = Math.floor(p.coins + 25000); if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save(); flush();
  return { ok: true, first: true, coins: p.coins };
}
// The newer bosses: first win gives that boss's pet and title plus 50,000 Scrolls; later wins 10,000 (up to 10 a day).
const BOSS_PRIZE = { glacia: ['pet_frostling', 'tag_frost'], gearlord: ['pet_gearbot', 'tag_gear'], nulla: ['pet_voidling', 'tag_void'] };
export function grantBoss(cid, boss) {
  const prize = BOSS_PRIZE[boss]; if (!cid || !prize) return null;
  const p = profileOf(cid); if (!p) return null;
  p.quests = p.quests || {}; const key = 'boss_' + boss, first = !p.quests[key];
  let won = 0;
  if (first) { p.quests[key] = Date.now(); for (const id of prize) if (!p.inventory.includes(id)) p.inventory.push(id); won = 50000; }
  else { const day = new Date().toISOString().slice(0, 10); if (!p.bossDay || p.bossDay.d !== day) p.bossDay = { d: day, n: 0 }; if (p.bossDay.n < 10) { p.bossDay.n++; won = 10000; } }
  p.coins = Math.floor(p.coins + won); if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save(); flush();
  return { ok: true, first, won, coins: p.coins };
}
export function bossQuests(cid) { const p = cid && profileOf(cid); const q = (p && p.quests) || {}; return { pyramid: !!q.pyramid, glacia: !!q.boss_glacia, gearlord: !!q.boss_gearlord, nulla: !!q.boss_nulla }; }
// THE SWITCH grand opening prize: server.js tells us whether the claim window is open.
let revealClaimInfo = null;
export function setRevealClaim(fn) { revealClaimInfo = fn; }
export function grantCoins(cid, amount) {
  if (!cid) return null;
  const p = profileOf(cid);
  p.coins = Math.max(0, Math.floor(p.coins + (Number(amount) || 0)));
  if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save(); flush();
  return p.coins;
}

// ---- Economy limits and health (owner panel > Economy)
const TIP_MIN_PLAYS = 0, TIP_CAP = 100000000; // allow tipping immediately, up to 100M/day (or adjust in Owner panel > Economy)
const tipCap = () => { const v = casino.cfg && casino.cfg.tipCap; return Number.isFinite(v) && v >= 0 ? Math.floor(v) : TIP_CAP; };
// ---- claiming the account from before the reset
// What the old casino profile holds (shown to the player before they claim it).
export function oldProfileInfo(id) {
  const p = casino.users[id]; if (!p) return { coins: 0, items: 0, chips: 0 };
  return { coins: Math.floor(p.coins || 0), items: (p.inventory || []).length, chips: Math.floor((p.chips || 0) + (p.gold || 0) * GOLD_TO_CHIPS), nick: p.nick || '' };
}
// The old profile becomes the player's again, keeping everything the new one earned: the higher Scroll
// balance, every item from both, both Poker Chip piles. The new profile is emptied so nothing counts twice.
export function combineProfiles(intoId, fromId) {
  if (!intoId || intoId === fromId) return;
  const into = casino.users[intoId] || (casino.users[intoId] = blankProfile()), from = casino.users[fromId];
  if (Number.isFinite(into.gold) && into.gold > 0) { into.chips = (into.chips || 0) + into.gold * GOLD_TO_CHIPS; into.gold = 0; }
  if (from) {
    into.coins = Math.max(Math.floor(into.coins || 0), Math.floor(from.coins || 0));
    into.chips = Math.floor((into.chips || 0) + (from.chips || 0) + (from.gold || 0) * GOLD_TO_CHIPS);
    into.inventory = [...new Set([...(into.inventory || []), ...(from.inventory || [])])];
    for (const f of ['nick', 'tag', 'color', 'banner', 'avatar', 'banner_url', 'avatarFx', 'titleFx', 'profile_color']) if (!into[f] && from[f]) into[f] = from[f];
    into.stats = into.stats || {}; for (const [k, v] of Object.entries(from.stats || {})) if (typeof v === 'number') into.stats[k] = Math.max(into.stats[k] || 0, v);
    casino.users[fromId] = { ...from, coins: 0, chips: 0, gold: 0, inventory: [], mergedInto: intoId };
  }
  save(); flush();
}
export function grantGold(cid, amount) {
  if (!cid) return null; const p = profileOf(cid); if (!p) return null;
  // Gold is retired: this now gives Poker Chips.
  p.chips = Math.max(0, Math.floor((p.chips || 0) + (Number(amount) || 0))); save(); flush(); return p.chips;
}
export function ecoAdmin(op, v) {
  if (op === 'tipcap') { const n = Math.floor(Number(v)); if (!(n >= 0 && n <= 1e12)) return { error: 'bad-value', message: 'Enter 0 or more.' }; casino.cfg.tipCap = n; save(); flush(); }
  if (op === 'tut') { const n = Math.floor(Number(v)); if (!(n >= 0 && n <= 1e9)) return { error: 'bad-value', message: 'Enter 0 or more.' }; casino.cfg.tutReward = n; save(); flush(); }
  if (op === 'vipfee') { const n = Math.floor(Number(v)); if (!(n >= 0 && n <= 1e12)) return { error: 'bad-value', message: 'Enter 0 or more.' }; casino.cfg.vipFee = n; save(); flush(); }
  if (op === 'goldprice') { const n = Math.floor(Number(v)); if (!(n >= 100 && n <= 1e12)) return { error: 'bad-value', message: 'Pick a price of 100 Scrolls or more.' }; casino.cfg.goldPrice = n; save(); flush(); }
  const users = Object.values(casino.users);
  let scrolls = 0, n = 0, over1m = 0, gold = 0, burned = 0;
  for (const u of users) { const c = Math.max(0, u.coins || 0); scrolls += c; n++; if (c >= 1e6) over1m++; gold += Math.floor(u.chips || 0); burned += (u.vip && u.vip.spent) || 0; }
  const top = users.filter((u) => (u.coins || 0) > 0).sort((a, b) => b.coins - a.coins).slice(0, 8).map((u) => ({ nick: u.nick || 'player', coins: u.coins, gold: Math.floor(u.chips || 0) }));
  return { ok: true, scrolls, accounts: n, over1m, top, tutReward: tutReward(), tipCap: tipCap(), gold, burned, burn: { ...(casino.cfg.burn || {}) }, vipFee: vipFee(), passes: users.filter((u) => (u.vipUntil || 0) > Date.now()).length, goldPrice: goldPriceOf(casino.cfg), vipJackpot: casino.vipJp ? Math.floor(casino.vipJp.pool) : 20000 };
}

// ---- staff panel helpers (no HTTP here; server.js checks the caller's role first) ----
export function adminStoreList() { return STORE.map((it) => ({ id: it.id, type: it.type, label: it.label, price: it.price, rarity: it.rarity || 'common' })); }
export function adminProfile(cid) {
  if (!cid) return null;
  const p = profileOf(cid);
  return { coins: p.coins, streak: p.streak || 0, lastDaily: p.lastDaily || 0, inventory: p.inventory.slice(), tag: p.tag || '', color: p.color || '', look: { ...ensureLook(p) }, stats: { ...p.stats }, nick: p.nick || '' };
}
export function adminSetCoins(cid, amount) {
  const p = profileOf(cid); if (!p) return null;
  p.coins = Math.max(0, Math.min(1e12, Math.floor(Number(amount) || 0)));
  if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save(); flush(); return p.coins;
}
export function adminGiveItem(cid, itemId) {
  const it = STORE.find((x) => x.id === itemId); const p = profileOf(cid);
  if (!it || !p) return null;
  if (!p.inventory.includes(itemId)) p.inventory.push(itemId);
  save(); flush(); return p.inventory.slice();
}
export function adminGiveAllItems(cid) {
  const p = profileOf(cid); if (!p) return null;
  for (const it of STORE) if (!it.staff && !it.quest && !p.inventory.includes(it.id)) p.inventory.push(it.id);
  save(); flush(); return p.inventory.slice();
}
export function adminTakeItem(cid, itemId) {
  const p = profileOf(cid); if (!p) return null;
  p.inventory = p.inventory.filter((x) => x !== itemId);
  const gone = STORE.find((x) => x.id === itemId);
  if (gone && gone.type === 'tag' && p.tag === gone.label) { p.tag = ''; if (gone.staff) p.titleFx = ''; }
  save(); flush(); return p.inventory.slice();
}
export function adminClearInventory(cid) {
  const p = profileOf(cid); if (!p) return null;
  p.inventory = []; p.tag = ''; p.color = '';
  save(); flush(); return [];
}
export function adminSetField(cid, field, value) {
  const p = profileOf(cid); if (!p) return null;
  if (field === 'streak') p.streak = Math.max(0, Math.min(100000, Math.floor(Number(value) || 0)));
  else if (field === 'dailyReady') p.lastDaily = 0;
  else return null;
  save(); flush(); return true;
}
export function adminResetProfile(cid) {
  if (!cid || !casino.users[cid]) return null;
  casino.users[cid] = blankProfile(); save(); flush(); return true;
}

// Admin event: grant Scrolls to EVERY account (online or not). Returns count.
export function grantEveryone(amount) {
  const a = Math.floor(Number(amount) || 0); let n = 0;
  for (const cid in casino.users) {
    const p = casino.users[cid];
    p.coins = Math.max(0, p.coins + a);
    if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
    n++;
  }
  save(); flush();
  return n;
}

// ---- weekly tournament (ranked by net Scrolls won this week) ----
function currentWeekKey() {
  const d = new Date();
  const day = (d.getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10); // the week's Monday (UTC)
}
function weekEndsAt(weekKey) { return Date.parse(weekKey + 'T00:00:00Z') + 7 * 86400000; }
function ensureTour() { if (!casino.tour) casino.tour = { weekKey: currentWeekKey(), prizes: [50000, 25000, 10000], lastWinners: [] }; return casino.tour; }
function ensureWeek(p) { const cur = currentWeekKey(); if (p.weekKey !== cur) { p.weekKey = cur; p.weekNet = 0; } }
// At week rollover, pay the top 3 of the week that just ended.
function checkTournamentRollover() {
  const t = ensureTour();
  const cur = currentWeekKey();
  if (t.weekKey === cur) return;
  const ending = t.weekKey;
  const ranked = Object.values(casino.users)
    .filter((u) => u.weekKey === ending && (u.weekNet || 0) > 0)
    .sort((a, b) => (b.weekNet || 0) - (a.weekNet || 0))
    .slice(0, 3);
  const winners = [];
  ranked.forEach((u, i) => {
    const prize = t.prizes[i] || 0;
    if (prize > 0) { u.coins += prize; if (u.coins > (u.stats.peak || 0)) u.stats.peak = u.coins; }
    winners.push({ nick: u.nick || 'player', net: u.weekNet || 0, prize });
  });
  t.lastWinners = winners;
  t.weekKey = cur;
  save(); flush();
}
export function tournamentState(cid) {
  const t = ensureTour();
  const cur = currentWeekKey();
  const rows = Object.entries(casino.users)
    .filter(([id, u]) => u.weekKey === cur && (u.weekNet || 0) > 0)
    .map(([id, u]) => ({ id, nick: u.nick || 'player', net: u.weekNet || 0, mine: id === cid }))
    .sort((a, b) => b.net - a.net);
  const youIdx = rows.findIndex((r) => r.mine);
  const me = cid && casino.users[cid] && casino.users[cid].weekKey === cur ? (casino.users[cid].weekNet || 0) : 0;
  return {
    prizes: t.prizes, endsAt: weekEndsAt(cur), weekKey: cur,
    top: rows.slice(0, 15),
    you: { rank: youIdx >= 0 ? youIdx + 1 : null, net: me },
    lastWinners: t.lastWinners || [],
  };
}
// Public profile card data for /api/user/:username.
export function publicUserCard(cid) {
  const p = casino.users[cid];
  if (!p) return null;
  const cur = currentWeekKey();
  return {
    coins: p.coins,
    stats: {
      plays: p.stats.plays || 0, won: p.stats.won || 0, biggest: p.stats.biggest || 0,
      wagered: p.stats.wagered || 0, peak: p.stats.peak || p.coins,
      crashBest: p.stats.crashBest || 0, casesOpened: p.stats.casesOpened || 0, tipped: p.stats.tipped || 0,
    },
    cosmetics: { color: p.color || '', title: p.tag || '', titleFx: p.titleFx || '', banner: banOut(p.banner), avatarFx: p.avatarFx || '' },
    weekNet: p.weekKey === cur ? (p.weekNet || 0) : 0,
  };
}
// Rank (1-based) of a player on the richest-players board, or null.
export function coinRank(cid) {
  const u = casino.users[cid]; if (!u) return null;
  let rank = 1; for (const id in casino.users) { if (casino.users[id].coins > u.coins) rank++; }
  return rank;
}

export function setTourPrizes(p1, p2, p3) {
  const t = ensureTour();
  t.prizes = [Math.max(0, Math.floor(Number(p1) || 0)), Math.max(0, Math.floor(Number(p2) || 0)), Math.max(0, Math.floor(Number(p3) || 0))];
  save(); flush();
  return t.prizes;
}
// Admin: end the current week now (pay out and start a fresh week).
export function endTournamentNow() {
  const t = ensureTour();
  const ending = t.weekKey;
  const ranked = Object.values(casino.users).filter((u) => u.weekKey === ending && (u.weekNet || 0) > 0).sort((a, b) => (b.weekNet || 0) - (a.weekNet || 0)).slice(0, 3);
  const winners = [];
  ranked.forEach((u, i) => { const prize = t.prizes[i] || 0; if (prize > 0) { u.coins += prize; if (u.coins > (u.stats.peak || 0)) u.stats.peak = u.coins; } winners.push({ nick: u.nick || 'player', net: u.weekNet || 0, prize }); });
  t.lastWinners = winners;
  // Force a fresh week by clearing everyone's accumulator for the current key.
  for (const id in casino.users) { casino.users[id].weekNet = 0; casino.users[id].weekKey = currentWeekKey(); }
  t.weekKey = currentWeekKey();
  save(); flush();
  return winners;
}
setInterval(() => { try { checkTournamentRollover(); } catch (e) {} }, 60000);

// ---- admin: Game of the Day override ----
export function setGotdOverride(game) {
  casino.gotd = (game && game.label) ? {
    label: String(game.label).slice(0, 80),
    url: String(game.url || '').slice(0, 500),
    imageUrl: String(game.imageUrl || '').slice(0, 500),
  } : null;
  save(); flush();
  return casino.gotd;
}
export function getGotdOverride() { return casino.gotd; }

// ---- admin: redeemable event codes (Scroll giveaways) ----
function normCode(s) { return String(s || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24); }
export function createEventCode(opts) {
  const code = normCode(opts.code);
  const amount = Math.max(1, Math.min(100000000, Math.floor(Number(opts.amount) || 0)));
  const max = Math.max(0, Math.min(1000000, Math.floor(Number(opts.max) || 0))); // 0 = unlimited claims
  if (!code) return null;
  casino.codes[code] = { amount, max, claimedBy: {}, count: 0, createdAt: Date.now() };
  save(); flush();
  return { code, amount, max };
}
export function listEventCodes() {
  return Object.entries(casino.codes).map(([code, c]) => ({ code, amount: c.amount, max: c.max, count: c.count }));
}
export function deleteEventCode(code) {
  const k = normCode(code);
  if (casino.codes[k]) { delete casino.codes[k]; save(); flush(); return true; }
  return false;
}

// ---- store catalog ----
export const STORE = [
  // Staff name tags: never sold, never in cases; an owner hands them out from the admin panel.
  { id: 'tag_staff_owner', type: 'tag', label: 'OWNER MAN', price: 0, rarity: 'mythic', staff: true, fx: 'gold' },
  { id: 'tag_staff_coowner', type: 'tag', label: 'CO OWNER MAN', price: 0, rarity: 'mythic', staff: true, fx: 'shimmer' },
  { id: 'tag_staff_admin', type: 'tag', label: 'ADMIN DUDE', price: 0, rarity: 'legendary', staff: true, fx: 'pulse' },
  { id: 'tag_pyramid', type: 'tag', label: 'PYRAMID CONQUEROR', price: 0, rarity: 'mythic', quest: true, fx: 'gold' },
  { id: 'tag_fire', type: 'tag', label: '🔥 Fire', price: 2000, rarity: 'common' },
  { id: 'tag_cool', type: 'tag', label: '😎 Cool', price: 2000, rarity: 'common' },
  { id: 'tag_gamer', type: 'tag', label: '🎮 Gamer', price: 3500, rarity: 'uncommon' },
  { id: 'tag_star', type: 'tag', label: '⭐ Star', price: 3500, rarity: 'uncommon' },
  { id: 'tag_rocket', type: 'tag', label: '🚀 Rocket', price: 6000, rarity: 'rare' },
  { id: 'tag_ninja', type: 'tag', label: '🥷 Ninja', price: 6000, rarity: 'rare' },
  { id: 'tag_dj', type: 'tag', label: '🎧 DJ', price: 6000, rarity: 'rare' },
  { id: 'tag_ghost', type: 'tag', label: '👻 Ghost', price: 4500, rarity: 'uncommon' },
  { id: 'tag_shark', type: 'tag', label: '🦈 Shark', price: 7500, rarity: 'rare' },
  { id: 'tag_crown', type: 'tag', label: '👑 Royalty', price: 12000, rarity: 'epic' },
  { id: 'tag_alien', type: 'tag', label: '👽 Alien', price: 12000, rarity: 'epic' },
  { id: 'tag_dragon', type: 'tag', label: '🐉 Dragon', price: 18000, rarity: 'epic' },
  { id: 'tag_skull', type: 'tag', label: '☠️ Menace', price: 18000, rarity: 'epic' },
  { id: 'tag_diamond', type: 'tag', label: '💎 Diamond', price: 25000, rarity: 'legendary' },
  { id: 'tag_mystic', type: 'tag', label: '🔮 Mystic', price: 32000, rarity: 'legendary' },
  { id: 'tag_goat', type: 'tag', label: '🐐 GOAT', price: 50000, rarity: 'mythic' },
  { id: 'tag_king', type: 'tag', label: '♛ Overlord', price: 100000, rarity: 'mythic' },
  { id: 'tag_TruePlonker', type: 'tag', label: 'TRUE PLONKER', price: 9999, rarity: 'mythic' },
  { id: 'col_red', type: 'color', label: 'Red name', value: '#ff5252', price: 2500, rarity: 'common' },
  { id: 'col_green', type: 'color', label: 'Green name', value: '#2bd576', price: 2500, rarity: 'common' },
  { id: 'col_blue', type: 'color', label: 'Blue name', value: '#4cc9f0', price: 2500, rarity: 'common' },
  { id: 'col_orange', type: 'color', label: 'Orange name', value: '#ff922b', price: 2500, rarity: 'common' },
  { id: 'col_purple', type: 'color', label: 'Purple name', value: '#b185ff', price: 4000, rarity: 'uncommon' },
  { id: 'col_pink', type: 'color', label: 'Pink name', value: '#ff6ec7', price: 4000, rarity: 'uncommon' },
  { id: 'col_lime', type: 'color', label: 'Lime name', value: '#c0ff33', price: 4000, rarity: 'uncommon' },
  { id: 'col_cyan', type: 'color', label: 'Cyan name', value: '#22e0d6', price: 5500, rarity: 'rare' },
  { id: 'col_crimson', type: 'color', label: 'Crimson name', value: '#dc143c', price: 5500, rarity: 'rare' },
  { id: 'col_gold', type: 'color', label: 'Gold name', value: '#ffd166', price: 15000, rarity: 'epic' },
  { id: 'col_aqua', type: 'color', label: 'Aqua glow', value: '#00e5ff', price: 30000, rarity: 'legendary' },
  { id: 'col_hot', type: 'color', label: 'Hot magenta', value: '#ff2d95', price: 45000, rarity: 'legendary' },
  { id: 'col_white', type: 'color', label: 'Clean white', value: '#f5f7ff', price: 3000, rarity: 'common' },
  { id: 'col_teal', type: 'color', label: 'Teal name', value: '#14b8a6', price: 4000, rarity: 'uncommon' },
  { id: 'col_violet', type: 'color', label: 'Violet name', value: '#8b5cf6', price: 5500, rarity: 'rare' },
  { id: 'col_sun', type: 'color', label: 'Sunset', value: '#ff7849', price: 5500, rarity: 'rare' },
  { id: 'col_mint', type: 'color', label: 'Mint', value: '#5eead4', price: 6500, rarity: 'rare' },
  { id: 'col_rose', type: 'color', label: 'Rose gold', value: '#e8a0a0', price: 15000, rarity: 'epic' },
  { id: 'col_emer', type: 'color', label: 'Emerald', value: '#10d070', price: 18000, rarity: 'epic' },
  { id: 'col_ice', type: 'color', label: 'Ice', value: '#a5f3fc', price: 30000, rarity: 'legendary' },
  { id: 'col_blood', type: 'color', label: 'Blood', value: '#b00020', price: 40000, rarity: 'legendary' },
  { id: 'col_void', type: 'color', label: 'Void black', value: '#0b0b12', price: 60000, rarity: 'mythic' },
  { id: 'tag_heart', type: 'tag', label: '❤️ Loved', price: 2000, rarity: 'common' },
  { id: 'tag_lightning', type: 'tag', label: '⚡ Flash', price: 3500, rarity: 'uncommon' },
  { id: 'tag_wizard', type: 'tag', label: '🧙 Wizard', price: 6000, rarity: 'rare' },
  { id: 'tag_robot', type: 'tag', label: '🤖 Bot', price: 6000, rarity: 'rare' },
  { id: 'tag_money', type: 'tag', label: '💰 Rich', price: 9000, rarity: 'rare' },
  { id: 'tag_trophy', type: 'tag', label: '🏆 Champion', price: 15000, rarity: 'epic' },
  { id: 'tag_fox', type: 'tag', label: '🦊 Sly', price: 7500, rarity: 'rare' },
  { id: 'tag_wolf', type: 'tag', label: '🐺 Wolf', price: 12000, rarity: 'epic' },
  { id: 'tag_phoenix', type: 'tag', label: '🔥 Phoenix', price: 22000, rarity: 'epic' },
  { id: 'tag_devil', type: 'tag', label: '😈 Devil', price: 20000, rarity: 'epic' },
  { id: 'tag_angel', type: 'tag', label: '😇 Angel', price: 20000, rarity: 'epic' },
  { id: 'tag_galaxy', type: 'tag', label: '🌌 Cosmic', price: 35000, rarity: 'legendary' },
  { id: 'tag_infinity', type: 'tag', label: '♾️ Infinite', price: 75000, rarity: 'mythic' },
  // Animated name effects (equip in the color slot; rendered by the chat).
  { id: 'fx_pulse', type: 'color', label: '💫 Pulse Glow (animated)', value: 'fx:pulse', price: 40000, rarity: 'legendary' },
  { id: 'fx_shimmer', type: 'color', label: '✨ Gold Shimmer (animated)', value: 'fx:shimmer', price: 55000, rarity: 'legendary' },
  { id: 'fx_rainbow', type: 'color', label: '🌈 Rainbow (animated)', value: 'fx:rainbow', price: 90000, rarity: 'mythic' },
  // VIP Lounge name tags: bought with Gold Chips only (see casinovip.js)
  { id: 'gold_roller', type: 'tag', label: '🪙 High Roller', price: 0, gold: 500, rarity: 'legendary', fx: 'pulse' },
  { id: 'gold_vip', type: 'tag', label: '🎩 VIP', price: 0, gold: 1500, rarity: 'legendary', fx: 'shimmer' },
  { id: 'gold_whale', type: 'tag', label: '🐋 Whale', price: 0, gold: 4000, rarity: 'mythic', fx: 'gold' },
  { id: 'gold_tycoon', type: 'tag', label: '💼 Tycoon', price: 0, gold: 10000, rarity: 'mythic', fx: 'shimmer' },
  { id: 'gold_bank', type: 'tag', label: '🏦 The Bank', price: 0, gold: 30000, rarity: 'mythic', fx: 'rainbow' },
  { id: 'gold_king', type: 'tag', label: '👑 Chip King', price: 0, gold: 100000, rarity: 'mythic', fx: 'gold' },
  // Profile banners (shown behind your name on your profile card).
  { id: 'ban_sunset', type: 'banner', label: '🌅 Sunset Banner', value: 'linear-gradient(135deg,#ff6ec7,#ffa94d)', price: 8000, rarity: 'uncommon' },
  { id: 'ban_ocean', type: 'banner', label: '🌊 Ocean Banner', value: 'linear-gradient(135deg,#4cc9f0,#4361ee)', price: 8000, rarity: 'uncommon' },
  { id: 'ban_forest', type: 'banner', label: '🌲 Forest Banner', value: 'linear-gradient(135deg,#2bd576,#0b7a4b)', price: 8000, rarity: 'uncommon' },
  { id: 'ban_night', type: 'banner', label: '🌌 Midnight Banner', value: 'linear-gradient(135deg,#1a1a2e,#4a00e0)', price: 10000, rarity: 'rare' },
  { id: 'ban_lava', type: 'banner', label: '🌋 Lava Banner', value: 'linear-gradient(135deg,#f12711,#f5af19)', price: 12000, rarity: 'rare' },
  { id: 'ban_aurora', type: 'banner', label: '✦ Aurora Banner (animated)', value: 'anim:aurora', price: 40000, rarity: 'legendary' },
  { id: 'ban_rainbow', type: 'banner', label: '🌈 Rainbow Banner (animated)', value: 'anim:rainbow', price: 60000, rarity: 'legendary' },
  { id: 'ban_galaxy', type: 'banner', label: '🪐 Galaxy Banner (animated)', value: 'anim:galaxy', price: 85000, rarity: 'mythic' },
  // Animated avatar rings (glow around your profile picture).
  { id: 'av_pulse', type: 'avatar', label: '💠 Pulse Ring (animated)', value: 'ring:pulse', price: 15000, rarity: 'rare' },
  { id: 'av_gold', type: 'avatar', label: '🥇 Gold Ring (animated)', value: 'ring:gold', price: 25000, rarity: 'epic' },
  { id: 'av_fire', type: 'avatar', label: '🔥 Fire Ring (animated)', value: 'ring:fire', price: 35000, rarity: 'epic' },
  { id: 'av_rainbow', type: 'avatar', label: '🌈 Rainbow Ring (animated)', value: 'ring:rainbow', price: 70000, rarity: 'mythic' },
  // Animated title effects — animate your equipped title/tag badge.
  { id: 'tfx_pulse', type: 'titlefx', label: '💠 Pulse Title (animated)', value: 'pulse', price: 20000, rarity: 'rare' },
  { id: 'tfx_gold', type: 'titlefx', label: '🥇 Gold Title (animated)', value: 'gold', price: 30000, rarity: 'epic' },
  { id: 'tfx_shimmer', type: 'titlefx', label: '✨ Shimmer Title (animated)', value: 'shimmer', price: 45000, rarity: 'legendary' },
  { id: 'tfx_rainbow', type: 'titlefx', label: '🌈 Rainbow Title (animated)', value: 'rainbow', price: 80000, rarity: 'mythic' },

  // ===== 2D casino world: character cosmetics (price 0 = free for everyone) =====
  // Character shapes
  { id: 'skin_gim', type: 'skin', label: 'Classic Gim', value: 'gim', price: 0, rarity: 'common' },
  { id: 'skin_cat', type: 'skin', label: 'Cat', value: 'cat', price: 0, rarity: 'common' },
  { id: 'skin_bear', type: 'skin', label: 'Bear', value: 'bear', price: 3000, rarity: 'common' },
  { id: 'skin_bunny', type: 'skin', label: 'Bunny', value: 'bunny', price: 4500, rarity: 'uncommon' },
  { id: 'skin_frog', type: 'skin', label: 'Frog', value: 'frog', price: 4500, rarity: 'uncommon' },
  { id: 'skin_penguin', type: 'skin', label: 'Penguin', value: 'penguin', price: 7500, rarity: 'rare' },
  { id: 'skin_robot', type: 'skin', label: 'Robot', value: 'robot', price: 9000, rarity: 'rare' },
  { id: 'skin_ghost', type: 'skin', label: 'Ghost', value: 'ghost', price: 15000, rarity: 'epic' },
  { id: 'skin_alien', type: 'skin', label: 'Alien', value: 'alien', price: 18000, rarity: 'epic' },
  { id: 'skin_dino', type: 'skin', label: 'Dino', value: 'dino', price: 30000, rarity: 'legendary' },
  { id: 'skin_imp', type: 'skin', label: 'Imp', value: 'imp', price: 60000, rarity: 'mythic' },
  { id: 'skin_fox', type: 'skin', label: 'Fox', value: 'fox', price: 0, rarity: 'common' },
  { id: 'skin_pig', type: 'skin', label: 'Piggy', value: 'pig', price: 2500, rarity: 'common' },
  { id: 'skin_duck', type: 'skin', label: 'Duck', value: 'duck', price: 3500, rarity: 'common' },
  { id: 'skin_panda', type: 'skin', label: 'Panda', value: 'panda', price: 5000, rarity: 'uncommon' },
  { id: 'skin_mushroom', type: 'skin', label: 'Mushroom', value: 'mushroom', price: 6000, rarity: 'uncommon' },
  { id: 'skin_slime', type: 'skin', label: 'Slime', value: 'slime', price: 6500, rarity: 'uncommon' },
  { id: 'skin_snowman', type: 'skin', label: 'Snowman', value: 'snowman', price: 8000, rarity: 'rare' },
  { id: 'skin_pumpkin', type: 'skin', label: 'Pumpkin', value: 'pumpkin', price: 8000, rarity: 'rare' },
  { id: 'skin_shark', type: 'skin', label: 'Shark', value: 'shark', price: 12000, rarity: 'rare' },
  { id: 'skin_octopus', type: 'skin', label: 'Octopus', value: 'octopus', price: 14000, rarity: 'epic' },
  { id: 'skin_skeleton', type: 'skin', label: 'Skeleton', value: 'skeleton', price: 16000, rarity: 'epic' },
  { id: 'skin_ninja', type: 'skin', label: 'Ninja', value: 'ninja', price: 20000, rarity: 'epic' },
  { id: 'skin_astro', type: 'skin', label: 'Astronaut', value: 'astro', price: 28000, rarity: 'legendary' },
  { id: 'skin_knight', type: 'skin', label: 'Knight', value: 'knight', price: 32000, rarity: 'legendary' },
  { id: 'skin_unicorn', type: 'skin', label: 'Unicorn', value: 'unicorn', price: 55000, rarity: 'mythic' },
  { id: 'skin_dragon', type: 'skin', label: 'Dragon', value: 'dragon', price: 90000, rarity: 'mythic' },
  // Body colors (hex) and animated materials (m:*)
  { id: 'body_sky', type: 'body', label: 'Sky', value: '#3fa9ff', price: 0, rarity: 'common' },
  { id: 'body_grass', type: 'body', label: 'Grass', value: '#3fd27a', price: 0, rarity: 'common' },
  { id: 'body_sun', type: 'body', label: 'Sunny', value: '#ffcc33', price: 0, rarity: 'common' },
  { id: 'body_coral', type: 'body', label: 'Coral', value: '#ff6b6b', price: 0, rarity: 'common' },
  { id: 'body_grape', type: 'body', label: 'Grape', value: '#9b6bff', price: 0, rarity: 'common' },
  { id: 'body_bubble', type: 'body', label: 'Bubblegum', value: '#ff8ad8', price: 0, rarity: 'common' },
  { id: 'body_snow', type: 'body', label: 'Snow', value: '#eef2ff', price: 0, rarity: 'common' },
  { id: 'body_coal', type: 'body', label: 'Charcoal', value: '#4a4f6a', price: 0, rarity: 'common' },
  { id: 'body_mint', type: 'body', label: 'Mint', value: '#5eead4', price: 2000, rarity: 'common' },
  { id: 'body_tang', type: 'body', label: 'Tangerine', value: '#ff922b', price: 2000, rarity: 'common' },
  { id: 'body_lav', type: 'body', label: 'Lavender', value: '#c4b5fd', price: 3500, rarity: 'uncommon' },
  { id: 'body_crim', type: 'body', label: 'Crimson', value: '#dc143c', price: 5000, rarity: 'rare' },
  { id: 'body_mid', type: 'body', label: 'Midnight', value: '#2a3a9a', price: 5000, rarity: 'rare' },
  { id: 'body_gold', type: 'body', label: 'Solid Gold', value: 'm:gold', price: 25000, rarity: 'legendary' },
  { id: 'body_chrome', type: 'body', label: 'Chrome', value: 'm:chrome', price: 30000, rarity: 'legendary' },
  { id: 'body_lava', type: 'body', label: 'Lava (animated)', value: 'm:lava', price: 40000, rarity: 'legendary' },
  { id: 'body_galaxy', type: 'body', label: 'Galaxy (animated)', value: 'm:galaxy', price: 50000, rarity: 'mythic' },
  { id: 'body_rainbow', type: 'body', label: 'Rainbow (animated)', value: 'm:rainbow', price: 75000, rarity: 'mythic' },
  // Hats
  { id: 'hat_cap', type: 'hat', label: 'Ball Cap', value: 'cap', price: 1500, rarity: 'common' },
  { id: 'hat_beanie', type: 'hat', label: 'Beanie', value: 'beanie', price: 2000, rarity: 'common' },
  { id: 'hat_party', type: 'hat', label: 'Party Hat', value: 'party', price: 2500, rarity: 'common' },
  { id: 'hat_phones', type: 'hat', label: 'Headphones', value: 'phones', price: 4000, rarity: 'uncommon' },
  { id: 'hat_chef', type: 'hat', label: 'Chef Hat', value: 'chef', price: 4000, rarity: 'uncommon' },
  { id: 'hat_cowboy', type: 'hat', label: 'Cowboy Hat', value: 'cowboy', price: 6000, rarity: 'rare' },
  { id: 'hat_prop', type: 'hat', label: 'Propeller Cap', value: 'prop', price: 6000, rarity: 'rare' },
  { id: 'hat_top', type: 'hat', label: 'Top Hat', value: 'top', price: 9000, rarity: 'rare' },
  { id: 'hat_viking', type: 'hat', label: 'Viking Helm', value: 'viking', price: 12000, rarity: 'epic' },
  { id: 'hat_wizard', type: 'hat', label: 'Wizard Hat', value: 'wizard', price: 15000, rarity: 'epic' },
  { id: 'hat_halo', type: 'hat', label: 'Halo (animated)', value: 'halo', price: 22000, rarity: 'epic' },
  { id: 'hat_horns', type: 'hat', label: 'Devil Horns', value: 'horns', price: 22000, rarity: 'epic' },
  { id: 'hat_crown', type: 'hat', label: 'Royal Crown', value: 'crown', price: 50000, rarity: 'legendary' },
  { id: 'hat_beret', type: 'hat', label: 'Beret', value: 'beret', price: 3000, rarity: 'common' },
  { id: 'hat_flowers', type: 'hat', label: 'Flower Crown', value: 'flowers', price: 5000, rarity: 'uncommon' },
  { id: 'hat_santa', type: 'hat', label: 'Santa Hat', value: 'santa', price: 6000, rarity: 'rare' },
  { id: 'hat_grad', type: 'hat', label: 'Grad Cap', value: 'grad', price: 7000, rarity: 'rare' },
  { id: 'hat_pirate', type: 'hat', label: 'Pirate Hat', value: 'pirate', price: 14000, rarity: 'epic' },
  { id: 'hat_antlers', type: 'hat', label: 'Antlers', value: 'antlers', price: 18000, rarity: 'epic' },
  { id: 'hat_flame', type: 'hat', label: 'Flame Crown (animated)', value: 'flame', price: 30000, rarity: 'legendary' },
  { id: 'hat_storm', type: 'hat', label: 'Storm Cloud (animated)', value: 'storm', price: 26000, rarity: 'epic' },
  { id: 'hat_ufo', type: 'hat', label: 'Tiny UFO (animated)', value: 'ufo', price: 28000, rarity: 'legendary' },
  { id: 'hat_orbit', type: 'hat', label: 'Planet Orbit (animated)', value: 'orbit', price: 35000, rarity: 'legendary' },
  { id: 'hat_pharaoh', type: 'hat', label: 'Pharaoh Crown (animated)', value: 'pharaoh', price: 0, rarity: 'mythic', quest: true },
  { id: 'hat_neon', type: 'hat', label: 'Neon Halo (animated)', value: 'neon', price: 45000, rarity: 'mythic' },
  // Face / neck accessories
  { id: 'acc_shades', type: 'acc', label: 'Sunglasses', value: 'shades', price: 2000, rarity: 'common' },
  { id: 'acc_nerd', type: 'acc', label: 'Nerd Glasses', value: 'nerd', price: 2500, rarity: 'common' },
  { id: 'acc_stache', type: 'acc', label: 'Mustache', value: 'stache', price: 3000, rarity: 'uncommon' },
  { id: 'acc_bowtie', type: 'acc', label: 'Bow Tie', value: 'bowtie', price: 3500, rarity: 'uncommon' },
  { id: 'acc_monocle', type: 'acc', label: 'Monocle', value: 'monocle', price: 6000, rarity: 'rare' },
  { id: 'acc_patch', type: 'acc', label: 'Eye Patch', value: 'patch', price: 6000, rarity: 'rare' },
  { id: 'acc_scarf', type: 'acc', label: 'Cozy Scarf', value: 'scarf', price: 7000, rarity: 'rare' },
  { id: 'acc_chain', type: 'acc', label: 'Gold Chain', value: 'chain', price: 15000, rarity: 'epic' },
  { id: 'acc_pixel', type: 'acc', label: 'Deal-With-It Shades', value: 'pixel', price: 25000, rarity: 'legendary' },
  { id: 'acc_cape', type: 'acc', label: 'Royal Cape', value: 'cape', price: 30000, rarity: 'legendary' },
  { id: 'acc_hearts', type: 'acc', label: 'Heart Shades', value: 'hearts', price: 8000, rarity: 'rare' },
  { id: 'acc_medal', type: 'acc', label: 'Gold Medal', value: 'medal', price: 12000, rarity: 'epic' },
  { id: 'acc_wings', type: 'acc', label: 'Angel Wings', value: 'wings', price: 40000, rarity: 'legendary' },
  { id: 'acc_butterfly', type: 'acc', label: 'Butterfly Wings (animated)', value: 'butterfly', price: 24000, rarity: 'epic' },
  { id: 'acc_firewings', type: 'acc', label: 'Phoenix Wings (animated)', value: 'firewings', price: 55000, rarity: 'mythic' },
  { id: 'acc_aura', type: 'acc', label: 'Power Aura (animated)', value: 'aura', price: 32000, rarity: 'legendary' },
  { id: 'acc_pet', type: 'acc', label: 'Ghost Buddy (animated)', value: 'pet', price: 20000, rarity: 'epic' },
  { id: 'acc_orbs', type: 'acc', label: 'Spinning Orbs (animated)', value: 'orbs', price: 28000, rarity: 'legendary' },
  // Pets: follow your character around. Legendary and mythic pets only come from the Pet Case.
  { id: 'pet_pup', type: 'pet', label: 'Pup', value: 'pup', price: 25000, rarity: 'common' },
  { id: 'pet_kitty', type: 'pet', label: 'Kitty', value: 'kitty', price: 25000, rarity: 'common' },
  { id: 'pet_bunny', type: 'pet', label: 'Bunny', value: 'bunny', price: 30000, rarity: 'common' },
  { id: 'pet_ducky', type: 'pet', label: 'Ducky', value: 'ducky', price: 30000, rarity: 'common' },
  { id: 'pet_fox', type: 'pet', label: 'Fox', value: 'fox', price: 75000, rarity: 'uncommon' },
  { id: 'pet_frog', type: 'pet', label: 'Frog', value: 'frog', price: 70000, rarity: 'uncommon' },
  { id: 'pet_penguin', type: 'pet', label: 'Penguin', value: 'penguin', price: 80000, rarity: 'uncommon' },
  { id: 'pet_panda', type: 'pet', label: 'Panda', value: 'panda', price: 250000, rarity: 'rare' },
  { id: 'pet_owl', type: 'pet', label: 'Owl (flies)', value: 'owl', price: 250000, rarity: 'rare' },
  { id: 'pet_axolotl', type: 'pet', label: 'Axolotl', value: 'axolotl', price: 300000, rarity: 'rare' },
  { id: 'pet_slime', type: 'pet', label: 'Slime', value: 'slime', price: 600000, rarity: 'epic' },
  { id: 'pet_ghost', type: 'pet', label: 'Ghost (flies)', value: 'ghost', price: 700000, rarity: 'epic' },
  { id: 'pet_robot', type: 'pet', label: 'Robot', value: 'robot', price: 800000, rarity: 'epic' },
  { id: 'pet_dragon', type: 'pet', label: 'Dragon (flies)', value: 'dragon', price: 0, rarity: 'legendary', caseOnly: true },
  { id: 'pet_unicorn', type: 'pet', label: 'Unicorn', value: 'unicorn', price: 0, rarity: 'legendary', caseOnly: true },
  { id: 'pet_phoenix', type: 'pet', label: 'Phoenix (flies)', value: 'phoenix', price: 0, rarity: 'mythic', caseOnly: true },
  { id: 'pet_scarab', type: 'pet', label: 'Golden Scarab (flies)', value: 'scarab', price: 0, rarity: 'mythic', caseOnly: true },
  { id: 'pet_blackhole', type: 'pet', label: 'Black Hole (flies)', value: 'blackhole', price: 0, rarity: 'mythic', caseOnly: true },
  // Boss rewards (games hub Boss Gate): only for players who beat that boss
  { id: 'pet_frostling', type: 'pet', label: 'Frostling (flies)', value: 'frostling', price: 0, rarity: 'mythic', quest: true },
  { id: 'pet_gearbot', type: 'pet', label: 'Gearbot', value: 'gearbot', price: 0, rarity: 'mythic', quest: true },
  { id: 'pet_voidling', type: 'pet', label: 'Voidling (flies)', value: 'voidling', price: 0, rarity: 'mythic', quest: true },
  { id: 'tag_frost', type: 'tag', label: 'FROSTBREAKER', price: 0, rarity: 'mythic', quest: true, fx: 'shimmer' },
  { id: 'tag_gear', type: 'tag', label: 'GEARBREAKER', price: 0, rarity: 'mythic', quest: true, fx: 'gold' },
  { id: 'tag_void', type: 'tag', label: 'VOIDWALKER', price: 0, rarity: 'mythic', quest: true, fx: 'rainbow' },
  // Walking trails
  { id: 'trail_sparkle', type: 'trail', label: 'Sparkles', value: 'sparkle', price: 5000, rarity: 'uncommon' },
  { id: 'trail_hearts', type: 'trail', label: 'Hearts', value: 'hearts', price: 6000, rarity: 'uncommon' },
  { id: 'trail_bubbles', type: 'trail', label: 'Bubbles', value: 'bubbles', price: 6000, rarity: 'uncommon' },
  { id: 'trail_music', type: 'trail', label: 'Music Notes', value: 'music', price: 8000, rarity: 'rare' },
  { id: 'trail_snow', type: 'trail', label: 'Snowfall', value: 'snow', price: 9000, rarity: 'rare' },
  { id: 'trail_coins', type: 'trail', label: 'Coin Drop', value: 'coins', price: 15000, rarity: 'epic' },
  { id: 'trail_stars', type: 'trail', label: 'Shooting Stars', value: 'stars', price: 15000, rarity: 'epic' },
  { id: 'trail_fire', type: 'trail', label: 'Fire Walk', value: 'fire', price: 25000, rarity: 'legendary' },
  { id: 'trail_rainbow', type: 'trail', label: 'Rainbow Road', value: 'rainbow', price: 45000, rarity: 'mythic' },
  { id: 'trail_petals', type: 'trail', label: 'Cherry Petals', value: 'petals', price: 8000, rarity: 'rare' },
  { id: 'trail_ghosts', type: 'trail', label: 'Spooky Ghosts', value: 'ghosts', price: 12000, rarity: 'epic' },
  { id: 'trail_pixels', type: 'trail', label: 'Pixel Burst', value: 'pixels', price: 14000, rarity: 'epic' },
  { id: 'trail_lightning', type: 'trail', label: 'Lightning Steps', value: 'lightning', price: 30000, rarity: 'legendary' },
  { id: 'trail_galaxy', type: 'trail', label: 'Galaxy Dust', value: 'galaxy', price: 50000, rarity: 'mythic' },
  // Emotes (shown in a bubble over your character)
  { id: 'emo_wave', type: 'emote', label: 'Wave', value: '👋', price: 0, rarity: 'common' },
  { id: 'emo_laugh', type: 'emote', label: 'Laugh', value: '😂', price: 0, rarity: 'common' },
  { id: 'emo_wow', type: 'emote', label: 'Wow', value: '😮', price: 0, rarity: 'common' },
  { id: 'emo_thumbs', type: 'emote', label: 'Thumbs Up', value: '👍', price: 0, rarity: 'common' },
  { id: 'emo_heart', type: 'emote', label: 'Love', value: '❤️', price: 0, rarity: 'common' },
  { id: 'emo_cry', type: 'emote', label: 'Cry', value: '😭', price: 0, rarity: 'common' },
  { id: 'emo_gg', type: 'emote', label: 'GG', value: 'GG', price: 0, rarity: 'common' },
  { id: 'emo_fire', type: 'emote', label: 'On Fire', value: '🔥', price: 1500, rarity: 'common' },
  { id: 'emo_cool', type: 'emote', label: 'Cool', value: '😎', price: 1500, rarity: 'common' },
  { id: 'emo_party', type: 'emote', label: 'Party', value: '🎉', price: 2000, rarity: 'uncommon' },
  { id: 'emo_salute', type: 'emote', label: 'Salute', value: '🫡', price: 2500, rarity: 'uncommon' },
  { id: 'emo_skull', type: 'emote', label: 'Dead', value: '💀', price: 3000, rarity: 'uncommon' },
  { id: 'emo_clown', type: 'emote', label: 'Clown', value: '🤡', price: 3000, rarity: 'uncommon' },
  { id: 'emo_rich', type: 'emote', label: 'Money Face', value: '🤑', price: 4000, rarity: 'rare' },
  { id: 'emo_moai', type: 'emote', label: 'Stone Face', value: '🗿', price: 5000, rarity: 'rare' },
  { id: 'emo_crown', type: 'emote', label: 'King', value: '👑', price: 10000, rarity: 'epic' },
  { id: 'emo_rain', type: 'emote', label: 'Make It Rain', value: '💸', price: 15000, rarity: 'legendary' },
  { id: 'emo_sleep', type: 'emote', label: 'Sleepy', value: '😴', price: 1500, rarity: 'common' },
  { id: 'emo_pray', type: 'emote', label: 'Please', value: '🙏', price: 2000, rarity: 'uncommon' },
  { id: 'emo_mind', type: 'emote', label: 'Mind Blown', value: '🤯', price: 3500, rarity: 'uncommon' },
  { id: 'emo_100', type: 'emote', label: '100', value: '💯', price: 4000, rarity: 'rare' },
  { id: 'emo_party2', type: 'emote', label: 'Party Face', value: '🥳', price: 4500, rarity: 'rare' },
  { id: 'emo_dice', type: 'emote', label: 'Roll the Dice', value: '🎲', price: 6000, rarity: 'epic' },
];
function storeItem(id) { return STORE.find((s) => s.id === id) || null; }
// ---- Sprite Studio: custom gims / hats / accessories drawn by the owner ----
const SPRITE_OWNER = 'scrollreader11';
const SPR_CH = '0123456789abcdefghijklmnopqrstuv';
const SPR_FX = ['none', 'bounce', 'wiggle', 'spin', 'pulse', 'float', 'rainbow', 'glow', 'sparkle', 'shake'];
const TAG_FX = ['', 'pulse', 'gold', 'shimmer', 'rainbow'];
function syncCustomStore() {
  for (let i = STORE.length - 1; i >= 0; i--) if (STORE[i].custom) STORE.splice(i, 1);
  for (const it of casino.custom) if (!it.replaces) STORE.push({ id: it.id, type: it.type, label: it.label, value: it.value, price: it.price, rarity: it.rarity, custom: true, ...(it.fx ? { fx: it.fx } : {}), ...(it.ref ? { ref: it.ref } : {}) });
}
function cleanSprite(sp) {
  if (!sp || typeof sp !== 'object') return null;
  const w = 32, h = 32;
  const pal = Array.isArray(sp.pal) ? sp.pal.slice(0, 31).map((c) => String(c)).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)) : [];
  const okPx = (px) => typeof px === 'string' && px.length === w * h && [...px].every((ch) => { const i = SPR_CH.indexOf(ch); return i >= 0 && i <= pal.length; });
  if (!pal.length || !okPx(sp.px) || !/[1-9a-v]/.test(sp.px)) return null;
  const frames = Array.isArray(sp.frames) ? sp.frames.slice(0, 7).filter((f) => okPx(f) && /[1-9a-v]/.test(f)) : [];
  const fps = Math.max(1, Math.min(15, Math.round(Number(sp.fps) || 6)));
  const fx = SPR_FX.includes(sp.fx) ? sp.fx : 'none';
  const back = okPx(sp.back) && /[1-9a-v]/.test(sp.back) ? sp.back : '';
  const backFrames = back && Array.isArray(sp.backFrames) ? sp.backFrames.slice(0, 7).filter((f) => okPx(f) && /[1-9a-v]/.test(f)) : [];
  const out = { w, h, pal, px: sp.px, back, eyes: !!sp.eyes, feet: sp.feet !== false, frames, fps, fx };
  if (backFrames.length) out.backFrames = backFrames;   // the back can animate too
  if (sp.smooth) out.smooth = true;                     // drawn with soft, rounded edges instead of hard pixels
  return out;
}
// Custom banners are stored on profiles as a short 'cb:<key>' reference and expanded when sent out.
function banOut(v) { if (typeof v === 'string' && v.startsWith('cb:')) { const it = casino.custom.find((x) => x.ref === v); return it ? it.value : ''; } return v || ''; }
function overrideMap() { const o = { skin: {}, hat: {}, acc: {} }; for (const it of casino.custom) if (it.replaces && it.sprite && o[it.type]) o[it.type][it.replaces] = it.value; return o; }
function spriteMap() { const out = {}; for (const it of casino.custom) if (it.sprite) out[it.value] = it.sprite; return out; }
// Who made a shop creation (players' approved creations). Older items are matched through their approval record.
function makerOf(it) {
  if (!it) return '';
  if (it.maker) return it.maker;
  const sb = casino.subs.find((x) => x.kind === 'sprite' && x.status === 'approved' && x.itemId === it.id);
  return sb ? String(sb.by || '').toLowerCase() : '';
}
const MAKER_MAX_PRICE = 100000;   // makers can price their own items from free up to this
function authName(req) { const a = req._auth; return String((a && (a.username || (a.account && a.account.username) || a.name)) || ''); }
function isSpriteOwner(req) { const a = req._auth; const n = a && (a.username || (a.account && a.account.username) || a.name); return String(n || '').toLowerCase() === SPRITE_OWNER; }
// Checks and cleans what the Sprite Studio sends. Returns { err } or the cleaned creation.
function buildSprite(b, owner) {
  const type = ['skin', 'hat', 'acc', 'pet', 'banner', 'tag'].includes(b.type) ? b.type : null;
  if (!type) return { err: 'Pick what you are making first.' };
  let sprite = null, params = null, value = null, fx = '';
  let label = String(b.label || '').replace(/[<>]/g, '').trim().slice(0, 28) || 'My creation';
  if (type === 'banner') { params = globalThis.SHBanner.clean(b.banner); value = globalThis.SHBanner.css(params); }
  else if (type === 'tag') {
    label = Array.from(String((b.tag && b.tag.text) || '').replace(/[\u0000-\u001f<>&"`\\]/g, '')).slice(0, 18).join('').trim();
    if (!label) return { err: 'Type the name tag text first.' };
    fx = TAG_FX.includes(b.tag && b.tag.fx) ? b.tag.fx : '';
  } else { sprite = cleanSprite(b.sprite); if (!sprite) return { err: 'Draw something first!' }; }
  let replaces = '';
  if (owner && b.replaces && ['skin', 'hat', 'acc'].includes(type)) {
    const orig = STORE.find((x) => !x.custom && x.type === type && x.value === b.replaces);
    if (!orig) return { err: 'Could not find the item you want to replace.' };
    replaces = orig.value;
  }
  const price = Math.max(0, Math.min(1000000, Math.floor(Number(b.price) || 0)));
  const rarity = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].includes(b.rarity) ? b.rarity : 'rare';
  return { type, label, sprite, params, value, fx, replaces, price, rarity };
}
// Puts a cleaned creation into the shop (new item, or updates an existing one by id).
function commitSprite(built, id) {
  const { type, label, sprite, params, value, fx, replaces, price, rarity } = built;
  let it = id ? casino.custom.find((x) => x.id === id) : null;
  if (it) {
    if (it.type !== type) return { err: 'You can’t change the type of a saved item — save it as new instead.' };
    Object.assign(it, { label, price, rarity, sprite, params, fx, replaces, at: Date.now() }); if (value) it.value = value;
  } else {
    if (casino.custom.length >= 300) return { err: 'That’s a lot of creations! Delete some first.' };
    const key = Math.random().toString(36).slice(2, 9);
    it = { id: 'cu_' + type + '_' + key, type, label, value: value || (type === 'tag' ? label : 'c:' + key), price, rarity, sprite, params, fx, replaces, at: Date.now(), ...(type === 'banner' ? { ref: 'cb:' + key } : {}) };
    casino.custom.push(it);
  }
  if (replaces) for (const x of casino.custom) if (x !== it && x.type === type && x.replaces === replaces) x.replaces = '';
  syncCustomStore(); save(); flush();
  return it;
}

// ---- Submissions: what players make in the Sprite Studio and map builder waits here until the owner decides ----
const SUB_MAX_PENDING_EACH = 5, SUB_MAX_PENDING_ALL = 80, SUB_MAX_BYTES = 220000;
let subHook = null;   // server.js sets this to ping the owner
export function setSubHook(fn) { subHook = fn; }
let autoHook = null;  // server.js sets this: publishes a trusted maker's map right away, returns { mapId, meta } or null
export function setAutoHook(fn) { autoHook = fn; }
export function isTrusted(by) { return !!casino.trusted[String(by || '').toLowerCase()]; }
export function trustSet(user, on) {
  const k = String(user || '').toLowerCase().trim(); if (!k) return { err: 'No player named.' };
  if (on) { if (casino.subBlock[k]) return { err: 'Unblock this player first.' }; casino.trusted[k] = Date.now(); } else delete casino.trusted[k];
  save(); flush(); return { ok: true };
}
export function trustList() { return Object.keys(casino.trusted).map((u) => ({ user: u, at: casino.trusted[u] })).sort((a, b) => a.user.localeCompare(b.user)); }
const mineOf = (o, status) => casino.subs.filter((x) => x.status === status && x.by.toLowerCase() === o.by.toLowerCase());
export function subAdd(o) {
  const who = String(o.by || '').toLowerCase();
  if (casino.subBlock[who]) return { err: 'You can no longer send creations.' };
  const size = JSON.stringify(o.payload || {}).length;
  if (size > SUB_MAX_BYTES) return { err: 'That is too big to send. Try something smaller.' };
  const trusted = isTrusted(who);
  // Re-sending: the old waiting or turned-down copy is replaced by the new one.
  if (o.replaceId) { const k = casino.subs.findIndex((x) => x.id === o.replaceId && (x.status === 'pending' || x.status === 'rejected') && x.by.toLowerCase() === who && x.kind === o.kind); if (k >= 0) casino.subs.splice(k, 1); }
  if (!trusted) {
    if (mineOf(o, 'pending').length >= SUB_MAX_PENDING_EACH) return { err: 'You already have ' + SUB_MAX_PENDING_EACH + ' waiting for approval. Wait for an answer first.' };
    if (casino.subs.filter((x) => x.status === 'pending').length >= SUB_MAX_PENDING_ALL) return { err: 'The approval queue is full right now. Try again later.' };
  }
  const sub = { id: 's_' + Math.random().toString(36).slice(2, 10), kind: o.kind, by: o.by, byId: o.byId || '', title: String(o.title || 'Untitled').slice(0, 60), at: Date.now(), status: 'pending', note: '', payload: o.payload };
  casino.subs.push(sub);
  if (casino.subs.length > 400) { const dec = casino.subs.filter((x) => x.status !== 'pending'); if (dec.length) casino.subs.splice(casino.subs.indexOf(dec[0]), 1); }
  save(); flush();
  if (trusted) {   // trusted makers skip the queue; the owner can still see and remove what they made
    let ok = false;
    try {
      if (sub.kind === 'sprite') ok = !subDecide(sub.id, true, { note: 'Trusted maker', by: 'auto' }).err;
      else if (autoHook) { const h = autoHook(sub); if (h && h.mapId) ok = !subDecide(sub.id, true, { note: 'Trusted maker', by: 'auto', mapId: h.mapId, meta: h.meta || null }).err; }
    } catch (e) {}
    if (ok) { sub.auto = true; save(); flush(); try { subHook && subHook(sub, true); } catch (e) {} return { ok: true, sub, auto: true }; }
  }
  try { subHook && subHook(sub); } catch (e) {}
  return { ok: true, sub };
}
export function subPending() { return casino.subs.filter((x) => x.status === 'pending').length; }
export function subLatest() { const p = casino.subs.filter((x) => x.status === 'pending'); return p.length ? p[p.length - 1] : null; }
export function subList(status) { return casino.subs.filter((x) => !status || x.status === status).slice().sort((a, b) => b.at - a.at); }
export function subMine(by, kind) { return casino.subs.filter((x) => x.by.toLowerCase() === String(by || '').toLowerCase() && (!kind || x.kind === kind)).slice().sort((a, b) => b.at - a.at).slice(0, 30).map((x) => ({ id: x.id, kind: x.kind, title: x.title, at: x.at, status: x.status, note: x.note || '', canEdit: x.status === 'rejected' && !!x.payload && !x.payload.dropped, auto: !!x.auto })); }
export function subBlockSet(user, on, rejectPending) {
  const k = String(user || '').toLowerCase(); if (!k) return { err: 'No player named.' };
  if (on) { casino.subBlock[k] = Date.now(); delete casino.trusted[k]; } else delete casino.subBlock[k];
  let n = 0;
  if (on && rejectPending) for (const x of casino.subs) if (x.status === 'pending' && x.by.toLowerCase() === k) { x.status = 'rejected'; x.note = 'Blocked from sending creations.'; x.decidedAt = Date.now(); x.payload = { dropped: true }; n++; }
  save(); flush(); return { ok: true, rejected: n };
}
export function likeCount(key) { const l = casino.likes[key]; return l ? l.length : 0; }
export function likedBy(key, id) { const l = casino.likes[key]; return !!(id && l && l.includes(String(id))); }
export function likeToggle(key, id) {
  key = String(key || ''); if (!/^[sm]:[\w-]{1,40}$/.test(key) || !id) return { err: 'bad' };
  const l = casino.likes[key] || (casino.likes[key] = []), i = l.indexOf(String(id));
  if (i >= 0) l.splice(i, 1); else if (l.length < 5000) l.push(String(id));
  if (!l.length) delete casino.likes[key];
  save(); return { ok: true, liked: i < 0, n: likeCount(key) };
}
export function subBlockList() { return Object.keys(casino.subBlock).map((u) => ({ user: u, at: casino.subBlock[u] })); }
// What the public Hall of creations shows: approved things that are still live.
export function hallSprites() {
  const out = [];
  for (const x of casino.subs) {
    if (x.status !== 'approved' || x.kind !== 'sprite' || !x.itemId) continue;
    const it = casino.custom.find((c) => c.id === x.itemId); if (!it) continue;
    out.push({ id: it.id, type: it.type, label: it.label, by: x.by, at: x.decidedAt || x.at, rarity: it.rarity, price: it.price, value: it.type === 'banner' ? it.value : '', fx: it.fx || '', sprite: it.sprite || null });
  }
  return out.sort((a, b) => b.at - a.at);
}
export function hallMapSubs() { return casino.subs.filter((x) => x.status === 'approved' && x.kind === 'map' && x.mapId).map((x) => ({ mapId: x.mapId, by: x.by, at: x.decidedAt || x.at })); }
// Turned-down creations keep their data (so they can be edited and re-sent) for the newest 5 per maker, 30 days at most.
function trimRejected() {
  const seen = {}, cut = Date.now() - 30 * 86400000;
  for (const x of casino.subs.slice().sort((a, b) => (b.decidedAt || 0) - (a.decidedAt || 0))) {
    if (x.status !== 'rejected' || !x.payload || x.payload.dropped) continue;
    const k = x.by.toLowerCase(); seen[k] = (seen[k] || 0) + 1;
    if (seen[k] > 5 || (x.decidedAt || 0) < cut) x.payload = { dropped: true };
  }
}
export function subGet(id) { return casino.subs.find((x) => x.id === id) || null; }
export function subRemoveOwn(id, by) { const k = casino.subs.findIndex((x) => x.id === id && (x.status === 'pending' || x.status === 'rejected') && x.by.toLowerCase() === String(by || '').toLowerCase()); if (k < 0) return false; casino.subs.splice(k, 1); save(); flush(); return true; }
// Owner's decision. For a sprite, approving puts it in the shop (price and rarity can be set here). Maps are published by server.js.
export function subDecide(id, approve, o) {
  o = o || {};
  const sub = subGet(id); if (!sub) return { err: 'That submission is gone.' };
  if (sub.status !== 'pending') return { err: 'It was already ' + sub.status + '.' };
  let result = {};
  if (approve && sub.kind === 'sprite') {
    const pl = sub.payload || {}, built = { ...pl, replaces: '' };
    if (o.price != null) built.price = Math.max(0, Math.min(1000000, Math.floor(Number(o.price) || 0)));
    if (['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].includes(o.rarity)) built.rarity = o.rarity;
    const it = commitSprite(built, null); if (it.err) return { err: it.err };
    it.maker = String(sub.by || '').toLowerCase(); it.makerId = String(sub.byId || '');   // the maker can change its price and drawing later
    sub.itemId = it.id; result.itemId = it.id;
    // Pin it to the maker's profile: they own it and wear it right away.
    try {
      const mp = sub.byId ? profileOf(sub.byId) : null;
      if (mp) {
        if (!mp.inventory.includes(it.id)) mp.inventory.push(it.id);
        if (LOOK_SLOTS.includes(it.type)) ensureLook(mp)[it.type] = it.id;
        else if (it.type === 'tag') { mp.tag = it.label; mp.titleFx = it.fx || ''; }
        else if (it.type === 'banner') mp.banner = it.ref || it.value;
        result.pinned = true;
      }
    } catch (e) {}
  }
  sub.status = approve ? 'approved' : 'rejected'; sub.note = String(o.note || '').slice(0, 200); sub.decidedAt = Date.now(); sub.by2 = o.by || ''; if (approve && o.mapId) { sub.mapId = o.mapId; sub.meta = o.meta || null; }
  if (approve && sub.kind === 'map') sub.payload = { dropped: true };   // already published as a real map
  if (!approve) trimRejected();   // a turned-down creation stays editable for a while so its maker can fix it and send it again
  save(); flush();
  return { ok: true, sub, ...result };
}

// ---- Daily quests: three small goals a day, a streak for coming back, rewards in Scrolls ----
const DQ_POOLS = [
  ['e', [{ k: 'daily', goal: 1, text: 'Claim your daily Scrolls', r: 400 }, { k: 'hall', goal: 1, text: 'Open the Hall of creations', r: 400 }]],
  ['m', [{ k: 'play', goal: 5, text: 'Play 5 casino rounds', r: 800 }, { k: 'bw', goal: 1, text: 'Finish a Bedwars match', r: 900 }, { k: 'play', goal: 10, text: 'Play 10 casino rounds', r: 1100 }, { k: 'arcade', goal: 2, text: 'Score in the Arcade twice', r: 700 }]],
  ['h', [{ k: 'win', goal: 3, text: 'Win 3 casino rounds', r: 1500 }, { k: 'like', goal: 2, text: 'Like 2 creations in the Hall', r: 1200 }, { k: 'win', goal: 5, text: 'Win 5 casino rounds', r: 2000 }]],
];
const DQ_ALL_BONUS = 1000, DQ_MILESTONES = { 3: 2500, 7: 10000, 14: 25000, 30: 100000 };
const dayKey = (t) => new Date(t == null ? Date.now() : t).toISOString().slice(0, 10);
function dqDef(id) { const pool = DQ_POOLS.find((x) => x[0] === String(id).charAt(0)); return pool ? pool[1][+String(id).slice(1)] || null : null; }
function dqRoll(p) {
  const day = dayKey();
  let d = p.dq; if (!d || typeof d !== 'object') d = p.dq = { streak: 0, best: 0, last: '' };
  if (d.day !== day) {
    const n = Math.floor(Date.parse(day + 'T00:00:00Z') / 86400000);
    d.day = day; d.lk = []; d.bonus = false;
    d.q = DQ_POOLS.map(([t, a], j) => ({ id: t + ((n * 7 + j * 3) % a.length), prog: 0, claimed: false }));
  }
  return d;
}
function dqTick(p, k, n) {
  if (!p) return; const d = dqRoll(p);
  for (const q of d.q) { const def = dqDef(q.id); if (def && def.k === k && !q.claimed) q.prog = Math.min(def.goal, q.prog + (n || 1)); }
}
export function questEvent(cid, k, key) {
  const p = cid && casino.users[cid]; if (!p) return;
  if (k === 'like') { const d = dqRoll(p); key = String(key || ''); if (!key || d.lk.includes(key) || d.lk.length > 40) return; d.lk.push(key); }
  dqTick(p, k, 1); save();
}
export function questsView(cid) {
  const p = profileOf(cid); if (!p) return null;
  const d = dqRoll(p), today = dayKey(), yday = dayKey(Date.now() - 86400000);
  const live = d.last === today || d.last === yday, streak = live ? (d.streak | 0) : 0;
  const nextMs = Object.keys(DQ_MILESTONES).map(Number).sort((a, b) => a - b).find((m) => m > streak) || 0;
  const qs = d.q.map((q) => { const def = dqDef(q.id) || { text: '?', goal: 1, r: 0 }; return { id: q.id, text: def.text, goal: def.goal, prog: Math.min(q.prog, def.goal), reward: def.r, done: q.prog >= def.goal, claimed: !!q.claimed }; });
  return { day: today, resetsAt: Date.parse(today + 'T00:00:00Z') + 86400000, streak, best: d.best | 0, kept: d.last === today, atRisk: d.last === yday, quests: qs, allBonus: DQ_ALL_BONUS, allBonusTaken: !!d.bonus, nextMilestone: nextMs ? { days: nextMs, reward: DQ_MILESTONES[nextMs] } : null, coins: p.coins };
}
export function questClaim(cid, id) {
  const p = profileOf(cid); if (!p) return { err: 'No profile.' };
  const d = dqRoll(p), q = d.q.find((x) => x.id === String(id)); if (!q) return { err: 'That quest is gone.' };
  const def = dqDef(q.id); if (!def || q.prog < def.goal) return { err: 'Not finished yet.' };
  if (q.claimed) return { err: 'Already claimed.' };
  q.claimed = true; let gained = def.r, milestone = 0, bonus = 0;
  const today = dayKey(), yday = dayKey(Date.now() - 86400000);
  if (d.last !== today) { d.streak = d.last === yday ? (d.streak | 0) + 1 : 1; d.last = today; if (d.streak > (d.best | 0)) d.best = d.streak; milestone = DQ_MILESTONES[d.streak] || 0; }
  if (!d.bonus && d.q.every((x) => x.claimed)) { d.bonus = true; bonus = DQ_ALL_BONUS; }
  gained += milestone + bonus; p.coins += gained;
  if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save(); flush();
  return { ok: true, gained, milestone, bonus, view: questsView(cid) };
}

// ---- Feedback survey: a short questionnaire, answered once per round for a reward ----
const SURVEY_QS = [
  { id: 'rate', type: 'scale', q: 'How is ScrollHub so far?', min: 'Not great', max: 'Love it', req: true },
  { id: 'use', type: 'one', q: 'What do you do here the most?', opts: ['Arcade games', 'Casino', 'Bedwars and other multiplayer', 'Sprite Studio and the map builder', 'Just hanging out'], req: true },
  { id: 'next', type: 'many', q: 'What should be added next? Pick up to 3.', opts: ['New multiplayer games', 'More shop items', 'More events and tournaments', 'Better profiles', 'Friends and chat', 'Faster loading'], max: 3, req: true },
  { id: 'where', type: 'one', q: 'Where do you play?', opts: ['School computer', 'Home computer', 'Phone or tablet'], req: true },
  { id: 'bug', type: 'text', q: 'Anything broken or annoying?', req: false },
  { id: 'idea', type: 'text', q: 'One idea you want built', req: false },
];
function svy() { if (!casino.survey) casino.survey = { on: true, round: 1, reward: 2000000, answers: [] }; if (!Array.isArray(casino.survey.answers)) casino.survey.answers = []; return casino.survey; }
export function surveyState(cid) {
  const sv = svy(), p = cid ? casino.users[cid] : null;
  return { on: !!sv.on, round: sv.round, reward: sv.reward, answered: !!(p && (p.fbRound | 0) >= sv.round), questions: SURVEY_QS };
}
export function surveySubmit(cid, by, a) {
  const sv = svy(); if (!sv.on) return { err: 'The questionnaire is closed right now.' };
  const p = cid ? profileOf(cid) : null; if (!p) return { err: 'Sign in to answer.' };
  if ((p.fbRound | 0) >= sv.round) return { err: 'You already answered this one. Thank you!' };
  a = a && typeof a === 'object' ? a : {}; const out = {};
  for (const q of SURVEY_QS) {
    const v = a[q.id];
    if (q.type === 'scale') { const n = Math.floor(Number(v)); if (n >= 1 && n <= 5) out[q.id] = n; }
    else if (q.type === 'one') { if (q.opts.includes(v)) out[q.id] = v; }
    else if (q.type === 'many') { const l = (Array.isArray(v) ? v : []).filter((x, i, arr) => q.opts.includes(x) && arr.indexOf(x) === i).slice(0, q.max); if (l.length) out[q.id] = l; }
    else { const t = String(v || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300); if (t) out[q.id] = t; }
    if (q.req && out[q.id] == null) return { err: 'Please answer: ' + q.q };
  }
  sv.answers.push({ round: sv.round, id: String(cid), by: String(by || p.nick || 'player').slice(0, 40), at: Date.now(), a: out });
  if (sv.answers.length > 3000) sv.answers.splice(0, sv.answers.length - 3000);
  p.fbRound = sv.round; p.coins += sv.reward;
  if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save(); flush();
  return { ok: true, reward: sv.reward, coins: p.coins };
}
export function surveyAdmin() {
  const sv = svy(), rows = sv.answers.filter((x) => x.round === sv.round), tally = {};
  for (const q of SURVEY_QS) {
    if (q.type === 'text') continue;
    const t = tally[q.id] = q.type === 'scale' ? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } : Object.fromEntries(q.opts.map((o) => [o, 0]));
    for (const r of rows) { const v = r.a[q.id]; if (v == null) continue; for (const x of (Array.isArray(v) ? v : [v])) if (x in t) t[x]++; }
  }
  const avg = rows.length ? rows.reduce((n, r) => n + (r.a.rate || 0), 0) / rows.length : 0;
  const notes = rows.filter((r) => r.a.bug || r.a.idea).slice(-60).reverse().map((r) => ({ by: r.by, at: r.at, bug: r.a.bug || '', idea: r.a.idea || '' }));
  return { on: !!sv.on, round: sv.round, reward: sv.reward, count: rows.length, total: sv.answers.length, avg: +avg.toFixed(2), tally, questions: SURVEY_QS.filter((q) => q.type !== 'text').map((q) => ({ id: q.id, q: q.q, type: q.type, opts: q.opts || [1, 2, 3, 4, 5] })), notes };
}
export function surveySet(o) {
  const sv = svy();
  if (o.on != null) sv.on = !!o.on;
  if (o.reward != null) sv.reward = Math.max(0, Math.min(50000000, Math.floor(Number(o.reward) || 0)));
  if (o.newRound) sv.round++;
  save(); flush(); return { ok: true };
}
async function handleSprites(path, req, res) {
  if (path === '/api/casino/sprites') {
    const me = authName(req).toLowerCase(), owner = isSpriteOwner(req), hidden = owner ? Object.keys((casino.cfg && casino.cfg.items) || {}).filter((id) => casino.cfg.items[id] && casino.cfg.items[id].off) : [];
    sendJson(res, 200, { sprites: spriteMap(), overrides: overrideMap(), items: casino.custom.map((it) => ({ id: it.id, type: it.type, label: it.label, value: it.value, price: it.price, rarity: it.rarity, at: it.at, params: it.params, fx: it.fx || '', replaces: it.replaces || '', yours: !!me && makerOf(it) === me })), canEdit: owner, canSubmit: !!me, mine: me ? subMine(authName(req), 'sprite') : [], hidden, makerMax: MAKER_MAX_PRICE }); return true;
  }
  if (path === '/api/casino/sprites/sub') {   // a turned-down creation, handed back to its maker to fix and send again
    const name = authName(req), sb = subGet(String(new URL(req.url, 'http://x').searchParams.get('id') || ''));
    if (!name || !sb || sb.kind !== 'sprite' || sb.status !== 'rejected' || sb.by.toLowerCase() !== name.toLowerCase() || !sb.payload || sb.payload.dropped) { sendJson(res, 404, { error: 'That one can no longer be edited.' }); return true; }
    sendJson(res, 200, { ok: true, id: sb.id, p: sb.payload }); return true;
  }
  if (path === '/api/casino/sprites/save' && req.method === 'POST') {
    const b = await readBody(req), owner = isSpriteOwner(req);
    const built = buildSprite(b, owner);
    if (built.err) return (sendJson(res, 400, { error: built.err }), true);
    if (!owner && b.id) {   // a maker changing their own item that is already in the shop: price, name and drawing update right away
      const me = authName(req).toLowerCase(), it = casino.custom.find((x) => x.id === b.id);
      if (!me || !it || makerOf(it) !== me) return (sendJson(res, 403, { error: 'You can only change creations you made.' }), true);
      if (it.type !== built.type) return (sendJson(res, 400, { error: 'You can’t change what kind of item it is.' }), true);
      const upd = { ...built, rarity: it.rarity, replaces: '', price: Math.min(built.price, MAKER_MAX_PRICE) };
      const r = commitSprite(upd, it.id); if (r.err) return (sendJson(res, 400, { error: r.err }), true);
      r.maker = me; save(); flush();
      try { subHook && subHook({ kind: 'sprite', by: me, title: r.label, id: r.id, edited: true }, false); } catch (e) {}
      sendJson(res, 200, { ok: true, item: { id: r.id, value: r.value }, message: upd.price < built.price ? 'Updated! Prices top out at ' + MAKER_MAX_PRICE.toLocaleString() + ' Scrolls.' : 'Updated! The shop has your changes now.' }); return true;
    }
    if (!owner) {   // everyone else: goes to the owner's approval queue instead of the shop
      const a = req._auth, name = a && (a.username || (a.account && a.account.username) || a.name);
      if (!a || !name) return (sendJson(res, 403, { error: 'Sign in to send a creation for approval.' }), true);
      const r = subAdd({ kind: 'sprite', by: String(name), byId: String(a.id || ''), title: built.label, payload: { type: built.type, label: built.label, sprite: built.sprite, params: built.params, fx: built.fx, value: built.value, price: built.price, rarity: built.rarity }, replaceId: String(b.resubId || '') });
      if (r.err) return (sendJson(res, 429, { error: r.err }), true);
      if (r.auto) { sendJson(res, 200, { ok: true, approved: true, message: 'Live in the shop already. You are a trusted maker, so it did not need approval.' }); return true; }
      sendJson(res, 200, { ok: true, pending: true, message: 'Sent to Scrollreader11 for approval. You will see the answer under "Your submissions".' }); return true;
    }
    const it = commitSprite(built, b.id);
    if (it.err) return (sendJson(res, 400, { error: it.err }), true);
    sendJson(res, 200, { ok: true, item: { id: it.id, value: it.value } }); return true;
  }
  // Owner: take a built-in item out of the shop (or put it back). Players who already own it keep it.
  if (path === '/api/casino/sprites/hide' && req.method === 'POST') {
    if (!isSpriteOwner(req)) return (sendJson(res, 403, { error: 'Only Scrollreader11 can change the shop.' }), true);
    const b = await readBody(req), r = casinoCfgSet({ item: { id: String(b.id || ''), off: !!b.off } });
    if (r && r.error) return (sendJson(res, 400, { error: 'That item can’t be hidden.' }), true);
    save(); flush(); sendJson(res, 200, { ok: true }); return true;
  }
  if (path === '/api/casino/sprites/delete' && req.method === 'POST') {
    if (!isSpriteOwner(req)) return (sendJson(res, 403, { error: 'Only Scrollreader11 can delete sprites.' }), true);
    const b = await readBody(req); const i = casino.custom.findIndex((x) => x.id === b.id);
    if (i < 0) return (sendJson(res, 404, { error: 'Not found' }), true);
    const it = casino.custom[i]; casino.custom.splice(i, 1);
    for (const cid in casino.users) { const u = casino.users[cid]; if (u.look && u.look[it.type] === it.id) u.look[it.type] = it.type === 'skin' ? 'skin_gim' : ''; if (it.type === 'banner' && (u.banner === it.value || u.banner === it.ref)) u.banner = ''; if (it.type === 'tag' && u.tag === it.label) u.tag = ''; }
    syncCustomStore(); save(); flush();
    sendJson(res, 200, { ok: true }); return true;
  }
  return false;
}
// School Mode: every paid cosmetic costs 100 Scrolls; prices go back to normal when it's off
function schoolOn() { try { return !!(globalThis.SH_SCHOOL && globalThis.SH_SCHOOL()); } catch (e) { return false; } }
function itemCfg(it) { const m = casino.cfg && casino.cfg.items; return (m && it && m[it.id]) || null; }
export function priceOf(it) { if (!it) return 0; const o = itemCfg(it); const base = o && o.price != null && it.price > 0 ? o.price : it.price; return base > 0 && schoolOn() ? 100 : base; }
function storeList(p) {
  const base = STORE.filter((it) => (!(it.staff || it.quest) || (p && p.inventory.includes(it.id))) && !((itemCfg(it) || {}).off && !(p && p.inventory.includes(it.id))));
  return base.map((it) => { const pr = priceOf(it); return pr !== it.price ? { ...it, was: it.price, price: pr } : it; });
}
// Character look (2D casino world). Slots hold item ids.
const LOOK_SLOTS = ['skin', 'body', 'hat', 'acc', 'trail', 'pet'];
const LOOK_DEFAULT = { skin: 'skin_gim', body: 'body_sky', hat: '', acc: '', trail: '', pet: '' };
function ensureLook(p) {
  if (!p.look || typeof p.look !== 'object') p.look = { ...LOOK_DEFAULT };
  for (const k of LOOK_SLOTS) if (typeof p.look[k] !== 'string') p.look[k] = LOOK_DEFAULT[k];
  return p.look;
}
function ownsItem(p, it) { return !!it && ((it.price === 0 && !it.staff && !it.quest && !it.gold && !it.caseOnly) || p.inventory.includes(it.id)); }
// Resolved look values the renderer needs (ids -> draw keys).
function lookValues(p) {
  const l = ensureLook(p); const out = {};
  for (const k of LOOK_SLOTS) { const it = l[k] ? storeItem(l[k]) : null; out[k] = it ? it.value : (k === 'skin' ? 'gim' : k === 'body' ? '#3fa9ff' : ''); }
  return out;
}
export function worldIdentity(req) { return who(req); }
export function worldProfile(cid) { return cid ? profileOf(cid) : null; }
export function worldLook(cid) {
  const p = casino.users[cid];
  if (!p) return { skin: 'gim', body: '#3fa9ff', hat: '', acc: '', trail: '', pet: '' };
  return lookValues(p);
}
export function worldOwnsEmote(cid, emoteId) {
  const it = storeItem(String(emoteId || ''));
  if (!it || it.type !== 'emote') return null;
  const p = casino.users[cid];
  if (it.price !== 0 && !(p && p.inventory.includes(it.id))) return null;
  return it.value;
}
// ---- shared wallet for the 2D world's multiplayer tables (casinotables.js) ----
export function walletCoins(cid) { const p = casino.users[cid]; return p ? p.coins : 0; }
export function walletBet(cid, bet) {
  const p = profileOf(cid); bet = Math.floor(Number(bet) || 0);
  if (bet < 1) return { error: 'bad-bet' };
  const mx = maxBetFor(); if (mx && bet > mx) return { error: 'max-bet', max: mx };
  if (bet > p.coins) return { error: 'broke' };
  p.coins -= bet; save(); return { ok: true, coins: p.coins };
}
export function walletRefund(cid, amount) { const p = profileOf(cid); p.coins += Math.max(0, Math.floor(amount)); save(); return p.coins; }
// Finish a play: pay out and record it (stats, tournament, win pops) exactly like a solo game.
export function walletSettle(cid, bet, payout) { const p = profileOf(cid); payout = capWin(payout); p.coins += payout; recordPlay(p, bet, payout); save(); return p.coins; }
// The multiplier where a Crash round reaches the win cap.
function crashCapAt(g) { const cap = maxWin(); return cap > 0 ? Math.max(1.01, Math.floor((cap / g.bet) * 100) / 100) : Infinity; }
export function crashRoll() { return rollCrashPoint(); }
export function crashRate() { return CRASH_K; } // (function: CRASH_K is declared further down)
// Progressive slots jackpot.
const JACKPOT_SEED = 25000;
function ensureJackpot() { if (!casino.jackpot || typeof casino.jackpot.pool !== 'number') casino.jackpot = { pool: JACKPOT_SEED, last: null }; return casino.jackpot; }
export function jackpotInfo() { const j = ensureJackpot(); return { pool: Math.floor(j.pool), last: j.last }; }
let jackpotHook = null;
export function setJackpotHook(fn) { jackpotHook = fn; }
// ---- Bedwars 2D (bedwars.js): lifetime stats + Scroll rewards with a daily cap ----
const BW_DAILY_CAP = 1500;
function bwOf(p) {
  if (!p.bw || typeof p.bw !== 'object') p.bw = { games: 0, wins: 0, kills: 0, finals: 0, beds: 0, deaths: 0, day: '', earned: 0 };
  return p.bw;
}
export function bwStats(cid) { const p = casino.users[cid]; if (!p) return null; const b = bwOf(p); const day = new Date().toISOString().slice(0, 10); return { ...b, earnedToday: b.day === day ? b.earned : 0, cap: BW_DAILY_CAP, coins: p.coins }; }
// Top Bedwars players for the hub leaderboard (cached; it scans every profile).
let bwLbCache = null, bwLbAt = 0;
export function bwLeaderboard() {
  if (bwLbCache && Date.now() - bwLbAt < 30000) return bwLbCache;
  const rows = [];
  for (const id in casino.users) { const u = casino.users[id]; if (u && u.bw && (u.bw.wins || u.bw.finals)) rows.push({ nick: u.nick || 'Player', wins: u.bw.wins | 0, finals: u.bw.finals | 0, beds: u.bw.beds | 0 }); }
  rows.sort((a, b) => b.wins - a.wins || b.finals - a.finals);
  bwLbCache = rows.slice(0, 10); bwLbAt = Date.now();
  return bwLbCache;
}
export function bwReward(cid, amount, st) {
  const p = profileOf(cid); if (!p) return null;
  if (st.nick && st.nick !== 'Guest' && !p.nick) p.nick = String(st.nick).slice(0, 40);
  bwLbAt = 0;
  const b = bwOf(p), day = new Date().toISOString().slice(0, 10);
  if (b.day !== day) { b.day = day; b.earned = 0; }
  b.games++; if (st.win) b.wins++; dqTick(p, 'bw');
  b.kills += st.kills | 0; b.finals += st.finals | 0; b.beds += st.beds | 0; b.deaths += st.deaths | 0;
  if (globalThis.SH_BOOST) amount = Math.floor(amount * globalThis.SH_BOOST());
  const give = Math.max(0, Math.min(Math.floor(amount), BW_DAILY_CAP - b.earned));
  b.earned += give; p.coins += give;
  if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  save();
  return { give, coins: p.coins, capped: give < Math.floor(amount), stats: { ...b } };
}
// Lets the 2D world react to every finished play (win pops + big-win feed).
let playHook = null, tipHook = null, winBoost = null;
export function setWinBoost(fn) { winBoost = fn; }
export function setTipHook(fn) { tipHook = fn; }
export function setPlayHook(fn) { playHook = fn; }

// ---- cases (CS2-style loot, coin values with rarity) ----
export const CASES = {
  starter: { name: 'Starter Case', price: 1000, pool: [
    { v: 0, w: 6, r: 'common' }, { v: 300, w: 40, r: 'common' }, { v: 600, w: 26, r: 'common' },
    { v: 900, w: 15, r: 'uncommon' }, { v: 1700, w: 7, r: 'rare' }, { v: 3500, w: 4, r: 'epic' },
    { v: 9000, w: 1.6, r: 'legendary' }, { v: 25000, w: 0.4, r: 'mythic' },
  ] },
  highroller: { name: 'High Roller', price: 5000, pool: [
    { v: 0, w: 6, r: 'common' }, { v: 1500, w: 40, r: 'common' }, { v: 3000, w: 26, r: 'common' },
    { v: 4500, w: 15, r: 'uncommon' }, { v: 8500, w: 7, r: 'rare' }, { v: 18000, w: 4, r: 'epic' },
    { v: 20000, w: 3.6, r: 'legendary' }, { v: 25000, w: 2, r: 'mythic' },
  ] },
};
// Pet Case: always a pet. A pet you already have turns into Scrolls instead.
export const PET_CASE = { name: 'Pet Case', price: 100000, odds: [['common', 45], ['uncommon', 28], ['rare', 15], ['epic', 8], ['legendary', 3.2], ['mythic', 0.8]],
  dupe: { common: 10000, uncommon: 25000, rare: 60000, epic: 150000, legendary: 600000, mythic: 2000000 } };
function petCasePool() { return STORE.filter((it) => it.type === 'pet' && !it.custom && !it.staff && !it.quest); }
function openPetCase(p) {
  const total = PET_CASE.odds.reduce((a, x) => a + x[1], 0); let roll = Math.random() * total, r = 'common';
  for (const [rr, w] of PET_CASE.odds) { roll -= w; if (roll <= 0) { r = rr; break; } }
  const pool = petCasePool().filter((it) => it.rarity === r), it = pool[Math.floor(Math.random() * pool.length)];
  const dup = p.inventory.includes(it.id);
  return { it, r, dup };
}
function openCase(def) {
  const total = def.pool.reduce((s, i) => s + i.w, 0);
  let roll = Math.random() * total;
  for (const item of def.pool) { roll -= item.w; if (roll <= 0) return item; }
  return def.pool[0];
}
export { openCase };

// ---- helpers ----
function sendJson(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }
function readBody(req) {
  if (req._bodyP) return req._bodyP;
  return (req._bodyP = new Promise((resolve) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch (e) { resolve({}); } }); }));
}
function clampBet(bet, coins) { bet = Math.floor(Number(bet) || 0); return bet; }
function publicProfile(cid) {
  const p = profileOf(cid);
  const tday = new Date().toISOString().slice(0, 10), tipLeft = Math.max(0, tipCap() - (p.tipDay === tday ? (p.tipSent || 0) : 0));
  return { coins: p.coins, tipLeft, gold: 0, chips: Math.floor(p.chips || 0), chipPrice: CHIP_PRICE, vipUntil: p.vipUntil || 0, vipFee: vipFee(), lastDaily: p.lastDaily, streak: p.streak || 0, gotdClaimed: p.gotdClaimed || '', inventory: p.inventory, tag: p.tag, color: p.color, banner: banOut(p.banner), avatarFx: p.avatarFx || '', titleFx: p.titleFx || '', look: { ...ensureLook(p) }, lookValues: lookValues(p), stats: p.stats };
}
function recordPlay(p, bet, payout) {
  if (p.tut && p.tut.on && !p.tut.done && bet >= 1) p.tut.n = Math.min(99, (p.tut.n | 0) + 1); // tutorial progress
  p.stats.plays++; p.stats.wagered += bet;
  if (bet >= 1) { dqTick(p, 'play'); if (payout > bet) dqTick(p, 'win'); }
  // owner events (Golden Hour) can multiply a real win; the extra is credited here
  if (winBoost && payout > bet) { let m = 1; try { m = winBoost(p) || 1; } catch (e) {} if (m > 1) { const extra = Math.floor((payout - bet) * (m - 1)); p.coins += extra; payout += extra; } }
  const net = payout - bet;
  if (net > 0) p.stats.won += net;
  if (payout > p.stats.biggest) p.stats.biggest = payout;
  if (p.stats.casesOpened == null) p.stats.casesOpened = 0;
  if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
  // Weekly tournament: accumulate this week's net result.
  ensureWeek(p); p.weekNet = (p.weekNet || 0) + net;
  if (rigPlays) rigPlays.push({ bet, payout });
  if (playHook) { if (rigDry) rigPending.push(() => playHook(p, bet, payout)); else { try { playHook(p, bet, payout); } catch (e) {} } }
  // a winning play hits the site boss (bigger wins hit harder, capped per player in siteboss.js)
  if (payout > bet && globalThis.SH_BOSS_HIT) { const net = payout - bet, d = Math.max(1, Math.min(12, 1 + Math.floor(Math.log10(Math.max(1, net / 1000)) * 3))), cid = CID_OF.get(p), hit = () => { try { globalThis.SH_BOSS_HIT(cid, p.nick || 'Player', d, 'casino', 'won ' + net); } catch (e) {} }; if (rigDry) rigPending.push(hit); else hit(); }
}

const roundRate = new Map();   // cid -> { last, win, n }
setInterval(() => { const cut = Date.now() - 120000; for (const [k, v] of roundRate) if (v.last < cut) roundRate.delete(k); }, 60000).unref();
function isRoundStart(path) {
  return !!OLD_GAMES[path] || path === '/api/casino/petcase' || /^\/api\/casino\/vip\/(slots|dice|wheel|plinko|roulette|limbo|bj\/start|crash\/start|[a-z]+\/(start|play|spin|roll|drop|flip))$/.test(path);
}
const OLD_GAMES = { '/api/casino/slots': 'slots', '/api/casino/coinflip': 'coinflip', '/api/casino/dice': 'dice', '/api/casino/roulette': 'roulette', '/api/casino/plinko': 'plinko', '/api/casino/wheel': 'wheel', '/api/casino/bj/start': 'blackjack', '/api/casino/mines/start': 'mines', '/api/casino/crash/start': 'crash', '/api/casino/case': 'cases' };
// ---- blackjack (transient per-user hands) ----
const bj = {}; // cid -> {deck, player, dealer, bet, done}
const SUITS = ['♠', '♥', '♦', '♣'];
function freshDeck() {
  const d = [];
  for (const s of SUITS) for (let n = 1; n <= 13; n++) d.push({ n, s });
  for (let i = d.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) { let v = Math.min(c.n, 10); if (c.n === 1) { aces++; v = 11; } total += v; }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}
function bjState(cid, reveal) {
  const g = bj[cid];
  if (!g) return null;
  return {
    player: g.player, dealer: reveal ? g.dealer : [g.dealer[0], { hidden: true }],
    playerValue: handValue(g.player), dealerValue: reveal ? handValue(g.dealer) : handValue([g.dealer[0]]),
    bet: g.bet, done: g.done, result: g.result || '',
  };
}

// ---- crash (multiplier rises until it busts; cash out in time) ----
const crash = {}; // cid -> {bet, crashPoint, startTime, done}
const CRASH_K = 0.00014; // multiplier = e^(k * elapsedMs); ~2x at 5s, ~10x at ~16s
function crashMultAt(ms) { return Math.max(1, Math.floor(Math.exp(CRASH_K * Math.max(0, ms)) * 100) / 100); }
function rollCrashPoint() {
  const r = Math.random();
  // House edge 6%: the chance of reaching any multiplier m is 0.94 / m, so cashing out at any
  // target returns 94% on average (it used to be 99%, which let players win far too often).
  if (r < 0.06) return 1.00; // instant bust
  const pt = 0.94 / (1 - r); // heavy-tailed; most rounds 1.1x–5x, rare big ones
  return Math.min(100, Math.max(1.01, Math.floor(pt * 100) / 100));   // tops out at 100x
}

// ---- mines (reveal safe tiles, avoid bombs, cash out) ----
const mines = {}; // cid -> {mines, bet, positions:Set, picks:[], done}
function minesMult(m, picks) {
  // Fair multiplier: product of remaining/safe-remaining, minus ~3% house edge.
  let mult = 1; const total = 25;
  for (let i = 0; i < picks; i++) mult *= (total - i) / (total - m - i);
  return mult * 0.97;
}


// ============================================================
// Rigging (owner tool). A rule says: for this player (or everyone) in this game, make the next
// rounds win, lose, pay between A and B times the bet, or win a set share of the time.
// The round is played normally, then re-rolled in memory (wallet, stats, jackpot and the round in
// progress are put back each time) until it fits the rule. Only the round that fits is kept.
// ============================================================
const RIG_MODES = ['win', 'lose', 'payout', 'chance'];
const rigRound = new Map(); // "cid:game" -> 'win' | 'lose' (the coin for a win-chance rule, kept until the round ends)
function rigClean(o, by) {
  const mode = RIG_MODES.includes(o.mode) ? o.mode : 'win';
  const game = o.game === '*' || GAME_LIST.some((g) => g[0] === o.game) ? o.game : '*';
  const num = (v, d, lo, hi) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
  const min = num(o.min, 2, 0, 100000), max = o.max === '' || o.max == null ? 0 : num(o.max, 0, 0, 100000);
  const uses = Math.floor(num(o.uses, 1, 0, 100000));
  const mins = Math.floor(num(o.minutes, 0, 0, 525600));
  return { id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), game, cid: o.cid ? String(o.cid) : '*', name: o.cid ? String(o.name || '') : '*', mode, min: Math.min(min, max || min), max: max && max < min ? min : max, chance: num(o.chance, 50, 0, 100), uses, left: uses, expires: mins ? Date.now() + mins * 60000 : 0, staff: !!o.staff, note: String(o.note || '').slice(0, 80), by: String(by || ''), created: Date.now(), hits: 0, on: true };
}
export function rigList() { return { rules: casino.rigs.slice(), log: casino.rigLog.slice(-80).reverse(), games: GAME_LIST }; }
export function rigAdd(o, by) { const r = rigClean(o || {}, by); casino.rigs.push(r); if (casino.rigs.length > 60) casino.rigs.shift(); save(); flush(); return r; }
export function rigDelete(id) { const n = casino.rigs.length; casino.rigs = casino.rigs.filter((r) => r.id !== id); save(); flush(); return casino.rigs.length !== n; }
export function rigClear() { casino.rigs = []; rigRound.clear(); save(); flush(); }
export function rigToggle(id, on) { const r = casino.rigs.find((x) => x.id === id); if (!r) return null; r.on = on == null ? !r.on : !!on; if (r.on && r.uses && r.left <= 0) r.left = r.uses; save(); flush(); return r; }
function rigFind(cid, gid, isStaff) {
  const now = Date.now(); let best = null, bs = -1;
  for (const r of casino.rigs) {
    if (!r.on || (r.expires && now > r.expires) || (r.uses && r.left <= 0)) continue;
    if (r.game !== '*' && r.game !== gid) continue;
    if (r.cid !== '*' && r.cid !== cid) continue;
    if (r.cid === '*' && isStaff && !r.staff) continue;
    const sc = (r.cid !== '*' ? 2 : 0) + (r.game !== '*' ? 1 : 0) + r.created / 1e15;
    if (sc > bs) { bs = sc; best = r; }
  }
  return best;
}
function rigWant(rule, cid, gid) {
  if (rule.mode !== 'chance') return rule.mode;
  const k = cid + ':' + gid; let w = rigRound.get(k);
  if (!w) { w = Math.random() * 100 < rule.chance ? 'win' : 'lose'; rigRound.set(k, w); }
  return w;
}
function rigDone(rule, cid, gid, p, bet, payout, tries, ok) { // a round counted against a rule
  rigRound.delete(cid + ':' + gid);
  rule.hits++; if (rule.uses) { rule.left--; if (rule.left <= 0) rule.on = false; }
  casino.rigLog.push({ ts: Date.now(), name: p.nick || '', game: gid, mode: rule.mode, bet, payout, tries, ok: !!ok, rule: rule.id });
  if (casino.rigLog.length > 200) casino.rigLog.shift();
}
function rigSnap(cid) {
  const p = casino.users[cid], j = casino.jackpot;
  return { p: p && { coins: p.coins, stats: structuredClone(p.stats), weekNet: p.weekNet, weekKey: p.weekKey }, jp: j && { pool: j.pool, last: j.last ? { ...j.last } : j.last }, bj: structuredClone(bj[cid]), mines: structuredClone(mines[cid]), crash: structuredClone(crash[cid]), more: liveSnap(cid) };
}
function rigRestore(cid, s, reshuffle) {
  const p = casino.users[cid];
  if (p && s.p) { p.coins = s.p.coins; p.stats = structuredClone(s.p.stats); p.weekNet = s.p.weekNet; p.weekKey = s.p.weekKey; }
  if (casino.jackpot && s.jp) { casino.jackpot.pool = s.jp.pool; casino.jackpot.last = s.jp.last ? { ...s.jp.last } : s.jp.last; }
  for (const [store, key] of [[bj, 'bj'], [mines, 'mines'], [crash, 'crash']]) {
    if (s[key] === undefined) delete store[cid]; else { const c = structuredClone(s[key]); if (reshuffle && Array.isArray(c.deck)) for (let i = c.deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c.deck[i], c.deck[j]] = [c.deck[j], c.deck[i]]; } store[cid] = c; }
  }
  liveRestore(cid, s.more, reshuffle);
}
// How far a replayed round is from what the rule wants (0 = fits).
function rigScore(rule, want, kind, resp, plays, tries, bjDeal) {
  if (resp && resp.error) return { ok: true, dist: 0, resolved: false, err: true };
  const lo = rule.min || 0, hi = rule.max || Infinity;
  if (kind === 'crash') {
    const cp = Number(resp.crashPoint) || 1;
    if (want === 'win') return { ok: cp >= Math.max(2.5, lo), dist: Math.max(0, Math.max(2.5, lo) - cp), resolved: true, crash: cp };
    if (want === 'lose') return { ok: cp <= 1.15, dist: Math.max(0, cp - 1.15), resolved: true, crash: cp };
    const top = hi === Infinity ? lo * 2 + 1 : hi, d = cp < lo ? lo - cp : cp > top ? cp - top : 0;
    return { ok: d === 0, dist: d, resolved: true, crash: cp };
  }
  if (!plays.length && bjDeal) { // blackjack deal: the dealer's hidden card is already set, so pick a deal the rule can still work with
    if (want === 'win') return { ok: bjDeal <= 15, dist: Math.max(0, bjDeal - 15), resolved: false };
    if (want === 'lose') return { ok: bjDeal >= 17, dist: Math.max(0, 17 - bjDeal), resolved: false };
  }
  if (!plays.length) return want === 'lose' ? { ok: tries >= 40, dist: 1, resolved: false } : { ok: true, dist: 0, resolved: false };
  const last = plays[plays.length - 1], ratio = last.bet > 0 ? last.payout / last.bet : 0;
  if (want === 'win') return { ok: ratio > 1, dist: ratio > 1 ? 0 : 1 - ratio + 0.001, resolved: true, ratio };
  if (want === 'lose') return { ok: ratio < 1, dist: ratio < 1 ? 0 : ratio - 1 + 0.001, resolved: true, ratio };
  const d = ratio < lo ? lo - ratio : ratio > hi ? ratio - hi : 0;
  return { ok: d === 0, dist: d, resolved: true, ratio };
}
function rigKind(path, method) {
  if (method !== 'POST') return null;
  if (path === '/api/casino/crash/start') return { gid: 'crash', kind: 'crash' };
  if (path === '/api/casino/bj/start' || path === '/api/casino/bj/hit' || path === '/api/casino/bj/stand') return { gid: 'blackjack', kind: 'gen' };
  if (OLD_GAMES[path] && path !== '/api/casino/mines/start') return { gid: OLD_GAMES[path], kind: 'gen' };
  const m = path.match(/^\/api\/casino\/g\/([a-z]+)(?:\/([a-z]+))?$/);
  if (m && m[1] !== 'info' && m[1] !== 'arcade' && m[2] !== 'state' && GAME_LIST.some((g) => g[0] === m[1])) return { gid: m[1], kind: 'gen' };
  return null;
}
async function rigGate(url, req, res, cid, p, rk) {
  const rule = rigFind(cid, rk.gid, !!(req._auth && req._auth.role)); if (!rule) return false;
  await readBody(req);
  const want = rigWant(rule, cid, rk.gid), MAXT = want === 'payout' ? 4000 : 600;
  if (rk.gid === 'blackjack' && url.split('?')[0] === '/api/casino/bj/stand' && bj[cid] && !bj[cid].done) { // the dealer's hidden card is already dealt: swap it for one the rule can work with
    const g = bj[cid], pv = handValue(g.player), cards = [];
    for (const s0 of SUITS) for (let n = 1; n <= 13; n++) cards.push({ n, s: s0 });
    const withHole = (c) => handValue([g.dealer[0], c]);
    if (want === 'lose' && pv < 21) { const c = cards.filter((x) => withHole(x) > pv && withHole(x) <= 21).sort((a, b) => withHole(a) - withHole(b))[0]; if (c) g.dealer[1] = c; }
    else if (want === 'win' && withHole(g.dealer[1]) >= Math.min(pv, 17)) { const c = cards.filter((x) => withHole(x) <= 15).sort((a, b) => withHole(b) - withHole(a))[0]; if (c) g.dealer[1] = c; }
  }
  let best = null, ok = false, i = 0; const seen = new Set();
  for (; i < MAXT; i++) {
    const before = rigSnap(cid);
    rigDry = true; rigPlays = []; rigPending = []; req._rigSkip = true;
    const cap = { statusCode: 200, body: '', writeHead(c) { this.statusCode = c; }, end(b) { this.body = b || ''; } };
    try { await handleCasino(url, req, cap); } finally { rigDry = false; }
    const plays = rigPlays, pending = rigPending; rigPlays = null; rigPending = [];
    let resp = {}; try { resp = JSON.parse(cap.body); } catch (e) {}
    const ev = rigScore(rule, want, rk.kind, resp, plays, i, url.split('?')[0] === '/api/casino/bj/start' && bj[cid] && !bj[cid].done ? handValue(bj[cid].dealer) : 0);
    const att = { cap, plays, pending, ev, after: rigSnap(cid) };
    if (!best || ev.dist < best.ev.dist) best = att;
    if (ev.ok) { ok = true; best = att; break; }
    seen.add(ev.ratio != null ? ev.ratio : ev.crash != null ? ev.crash : 'x');
    rigRestore(cid, before, true);
    if (i >= 60 && seen.size === 1) break;               // nothing about this round is random, so stop trying
  }
  rigRestore(cid, best.after, false);
  rigDry = false;
  for (const f of best.pending) { try { f(); } catch (e) {} }
  save();
  const last = best.plays[best.plays.length - 1];
  if (best.ev.resolved && !best.ev.err) rigDone(rule, cid, rk.gid, p, last ? last.bet : Number((await readBody(req)).bet) || 0, last ? last.payout : 0, i + 1, ok);
  let outBody = best.cap.body; if (rk.kind === 'crash') { try { const o = JSON.parse(outBody); delete o.crashPoint; outBody = JSON.stringify(o); } catch (e) {} }
  res.writeHead(best.cap.statusCode, { 'Content-Type': 'application/json', 'cache-control': 'no-store' }); res.end(outBody);
  return true;
}
// Mines decides each tile as it is picked, so its rig moves the bombs instead of re-rolling.
function rigMinesIntent(cid, req, g) {
  const rule = rigFind(cid, 'mines', !!(req._auth && req._auth.role)); if (!rule) return null;
  const want = rigWant(rule, cid, 'mines');
  if (want === 'win') return { rule, act: 'safe' };
  if (want === 'lose') return { rule, act: 'boom' };
  const lo = rule.min || 2, cur = minesMult(g.mines, g.picks.length);
  return cur < lo ? { rule, act: 'safe' } : { rule, act: null };
}

// ============================================================
// Router — returns true if it handled the request.
// ============================================================
export async function handleCasino(url, req, res) {
  const path = url.split('?')[0];
  if (!path.startsWith('/api/casino/')) return false;
  if (path.startsWith('/api/casino/sprites')) { if (await handleSprites(path, req, res)) return true; }
  const { cid, nick } = who(req);
  if (!cid) { sendJson(res, 200, { error: 'no-id', message: 'Log in to ScrollHub first.' }); return true; }
  const p = profileOf(cid);
  if (nick && nick !== 'Guest' && p.nick !== nick) { p.nick = nick; save(); } // keep a name for the leaderboard/tips
  try { checkTournamentRollover(); } catch (e) {} // pay out last week if the week just rolled over
  ensureWeek(p);

  if (path === '/api/casino/reveal-claim') {
    if (req.method !== 'POST') { sendJson(res, 405, { error: 'method' }); return true; }
    if (!req._auth) { sendJson(res, 200, { error: 'login', message: 'Log in to ScrollHub to get the Grand Opening prize.' }); return true; }
    const r = revealClaimInfo ? revealClaimInfo() : null;
    if (!r || !r.open) { sendJson(res, 200, { error: 'closed', message: 'The Grand Opening prize is not open right now.' }); return true; }
    p.quests = p.quests || {}; const key = 'reveal_' + r.at;
    if (p.quests[key]) { sendJson(res, 200, { ok: true, already: true, won: 0, coins: p.coins }); return true; }
    p.quests[key] = Date.now(); p.coins = Math.floor(p.coins + r.amount); if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins; save(); flush();
    sendJson(res, 200, { ok: true, won: r.amount, coins: p.coins }); return true;
  }
  // Owner rigging (see the Rigging section): re-rolls this round until it fits an active rule.
  if (!req._rigSkip && casino.rigs.length) { const rk = rigKind(path, req.method); if (rk && await rigGate(url, req, res, cid, p, rk)) return true; }

  // No spamming: a new round at most every 0.7 seconds, and 60 rounds a minute, across every game (VIP too).
  if (req.method === 'POST' && !req._rigSkip && isRoundStart(path)) {
    const now = Date.now(), r = roundRate.get(cid) || { last: 0, win: now, n: 0 };
    if (now - r.win > 60000) { r.win = now; r.n = 0; }
    if (now - r.last < 700 || r.n >= 60) { roundRate.set(cid, r); sendJson(res, 200, { error: 'slow-down', message: r.n >= 60 ? 'You’ve played 60 rounds this minute. Take a short break.' : 'Slow down a little.' }); return true; }
    r.last = now; r.n++; roundRate.set(cid, r);
  }
  // Owner table limits apply to every game, old and new.
  if (req.method === 'POST' && OLD_GAMES[path]) {
    const gid = OLD_GAMES[path], cf = casino.cfg || {}, gc = (cf.games && cf.games[gid]) || {}, bb = await readBody(req), bet = Math.floor(Number(bb.bet || bb.price || 0)) || 0;
    const max = gid === 'cases' ? (gc.max || cf.maxBet || 0) : maxBetFor(gid), min = gc.min || cf.minBet || 0;
    if (cf.closed) { sendJson(res, 200, { error: 'closed', message: 'The casino is closed for now.' }); return true; }
    if (gc.off) { sendJson(res, 200, { error: 'disabled', message: 'That game is switched off right now.' }); return true; }
    if (max && bet > max) { sendJson(res, 200, { error: 'max-bet', max, message: 'The table limit is ' + max.toLocaleString('en-US') + ' Scrolls.' }); return true; }
    if (min && bet > 0 && bet < min) { sendJson(res, 200, { error: 'min-bet', min, message: 'The minimum bet is ' + min + ' Scrolls.' }); return true; }
  }
  if (path.startsWith('/api/casino/vip')) {
    const vb = req.method === 'POST' ? await readBody(req) : {};
    const r = handleVip(path, vb, { cid, p, cfg: () => casino.cfg, save, flush, inRoom: () => !vipRoomCheck || vipRoomCheck(cid), chipPrice: CHIP_PRICE, vipFee, passMs: VIP_PASS_MS, burn: burnLog, users: () => casino.users, publicProfile: () => publicProfile(cid), quest: (k) => dqTick(p, k),
      jp: () => { if (!casino.vipJp || typeof casino.vipJp.pool !== 'number') casino.vipJp = { pool: 20000, last: null }; return casino.vipJp; },
      goldItem: (id) => { const it = storeItem(id); return it && it.gold ? it : null; }, crashRoll: () => rollCrashPoint(), crashRate: () => CRASH_K, maxWinChips: () => Math.floor(maxWin() / CHIP_PRICE) });
    if (r) { sendJson(res, 200, r); return true; }
  }
  if (path.startsWith('/api/casino/g/')) {
    const mb = req.method === 'POST' ? await readBody(req) : {};
    const ar = handleArcade(path, mb, { cid, p, cfg: () => casino.cfg, save, publicProfile: () => publicProfile(cid), users: () => casino.users, quest: (k) => dqTick(p, k) });
    if (ar) { save(); sendJson(res, 200, ar); return true; }
    const r = handleMore(path, mb, { cid, p, cfg: () => casino.cfg, save, recordPlay, publicProfile: () => publicProfile(cid), maxBet: (g) => maxBetFor(g), maxWin });
    if (r) { sendJson(res, 200, r); return true; }
  }

  // First-visit tutorial: the casino step only counts real bets (recordPlay) made after it was started,
  // and the one-time reward is paid here on the server, once per identity.
  if (path === '/api/casino/tut') {
    if (!tutOn()) { sendJson(res, 200, { show: false, started: false, done: false, n: 0, need: TUT_PLAYS, reward: 0, coins: p.coins, off: true }); return true; }
    if (!p.tut || p.tut.legacy || (p.tut.ver | 0) < tutVer()) {   // everyone gets the tour on their next join; bump TUT_VER to replay it for all
      const prev = p.tut && !p.tut.legacy ? p.tut : null;
      p.tut = { done: false, on: false, n: 0, ver: tutVer(), paid: !!(prev && (prev.paid || prev.done)) };   // the reward is only ever paid once per player
      save();
    }
    const t = p.tut, tstat = () => ({ show: !t.done, started: !!t.on, done: !!t.done, n: t.n | 0, need: TUT_PLAYS, reward: t.paid ? 0 : tutReward(), coins: p.coins });
    if (req.method === 'POST') {
      const tb = await readBody(req), act = String(tb.action || '');
      if (act === 'start' && !t.done && !t.on) { t.on = true; t.n = 0; save(); }
      else if (act === 'finish') {
        if (t.done) { sendJson(res, 200, { ...tstat(), error: 'already', message: 'The tutorial reward was already claimed.' }); return true; }
        if (!t.on || (t.n | 0) < TUT_PLAYS) { sendJson(res, 200, { ...tstat(), error: 'not-yet', message: 'Play ' + TUT_PLAYS + ' casino rounds first.' }); return true; }
        const pay = t.paid ? 0 : tutReward(); t.done = true; t.paid = true; t.at = Date.now(); p.coins += pay;
        if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
        save(); flush();
        sendJson(res, 200, { ...tstat(), ok: true, paid: pay }); return true;
      }
    }
    sendJson(res, 200, tstat()); return true;
  }

  if (path === '/api/casino/me') { sendJson(res, 200, { profile: publicProfile(cid), store: storeList(p), school: schoolOn(), season: (globalThis.SH_SEASON ? globalThis.SH_SEASON() : 'xmas'), cases: CASES, petCase: { name: PET_CASE.name, price: PET_CASE.price, odds: PET_CASE.odds, dupe: PET_CASE.dupe }, nick, dailyMs: DAILY_MS, dailyCoins: DAILY_COINS }); return true; }

  if (path === '/api/casino/daily' && req.method === 'POST') {
    const now = Date.now();
    const gap = now - p.lastDaily;
    if (p.lastDaily && gap < DAILY_MS) { sendJson(res, 200, { error: 'cooldown', nextIn: DAILY_MS - gap, streak: p.streak || 0, profile: publicProfile(cid) }); return true; }
    // Streak continues if the last claim was within ~44h; otherwise it resets.
    const STREAK_GRACE = 44 * 3600 * 1000;
    const cont = p.lastDaily && gap <= STREAK_GRACE;
    p.streak = (cont ? (p.streak || 0) : 0) + 1;
    // Base reward grows with streak (capped), plus a milestone bonus every 7 days.
    const base = (casino.cfg.dailyCoins || DAILY_COINS) + Math.min(p.streak, 14) * 120;
    const milestone = p.streak % 7 === 0 ? 3000 : 0;
    const boost = globalThis.SH_BOOST ? globalThis.SH_BOOST() : 1;
    const gained = Math.round((base + milestone) * boost);
    p.lastDaily = now; p.coins += gained; dqTick(p, 'daily');
    if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
    save(); flush();
    sendJson(res, 200, { ok: true, gained, streak: p.streak, milestone: milestone > 0, profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/gotd' && req.method !== 'POST') {
    const today = new Date().toISOString().slice(0, 10);
    sendJson(res, 200, { bonus: GOTD_BONUS, claimed: p.gotdClaimed === today, dateKey: today, override: casino.gotd || null }); return true;
  }

  // Redeem an event code (Scroll giveaway) — once per account.
  if (path === '/api/casino/redeem' && req.method === 'POST') {
    const body = await readBody(req);
    const code = normCode(body.code);
    const c = casino.codes[code];
    if (!c) return (sendJson(res, 200, { error: 'bad-code' }), true);
    if (c.claimedBy[cid]) return (sendJson(res, 200, { error: 'already-redeemed', profile: publicProfile(cid) }), true);
    if (c.max > 0 && c.count >= c.max) return (sendJson(res, 200, { error: 'code-exhausted' }), true);
    c.claimedBy[cid] = Date.now(); c.count++;
    p.coins += c.amount; if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
    save(); flush();
    sendJson(res, 200, { ok: true, gained: c.amount, profile: publicProfile(cid) }); return true;
  }
  if (path === '/api/casino/gotd-claim' && req.method === 'POST') {
    const today = new Date().toISOString().slice(0, 10); // UTC day key
    if (p.gotdClaimed === today) { sendJson(res, 200, { already: true, profile: publicProfile(cid) }); return true; }
    p.gotdClaimed = today; p.coins += GOTD_BONUS;
    if (p.coins > (p.stats.peak || 0)) p.stats.peak = p.coins;
    save(); flush();
    sendJson(res, 200, { ok: true, gained: GOTD_BONUS, profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/slots' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet;
    // weighted reel symbols
    const SYM = [ { s: '🍒', w: 28, pay: 3 }, { s: '🍋', w: 24, pay: 4 }, { s: '🔔', w: 18, pay: 6 }, { s: '⭐', w: 14, pay: 10 }, { s: '💎', w: 9, pay: 20 }, { s: '7️⃣', w: 5, pay: 50 }, { s: '🎰', w: 2, pay: 150 } ];
    const spin = () => { const t = SYM.reduce((a, x) => a + x.w, 0); let r = Math.random() * t; for (const x of SYM) { r -= x.w; if (r <= 0) return x; } return SYM[0]; };
    const reels = [spin(), spin(), spin()];
    let payout = 0, line = '';
    if (reels[0].s === reels[1].s && reels[1].s === reels[2].s) { payout = bet * reels[0].pay; line = 'JACKPOT — three ' + reels[0].s; }
    else if (reels[0].s === reels[1].s || reels[1].s === reels[2].s || reels[0].s === reels[2].s) { payout = Math.floor(bet * 1.5); line = 'Two match'; }
    // Progressive jackpot shared by every slot machine: 1% of each bet feeds the pot,
    // and every spin has a small chance (bigger bets = better odds) to win all of it.
    const jp = ensureJackpot();
    jp.pool += Math.max(1, Math.floor(bet * 0.01));
    let jackpotWon = 0;
    if (Math.random() < Math.min(1 / 1500, bet / 3000000)) {
      jackpotWon = Math.floor(jp.pool); payout += jackpotWon; line = '💰 PROGRESSIVE JACKPOT!';
      jp.last = { nick: p.nick || 'Player', amount: jackpotWon, ts: Date.now() }; jp.pool = JACKPOT_SEED;
    }
    payout = capWin(payout - jackpotWon) + jackpotWon; p.coins += payout; recordPlay(p, bet, payout); save(); // the progressive jackpot is not capped
    if (jackpotWon && jackpotHook) { if (rigDry) rigPending.push(() => jackpotHook(p, jackpotWon)); else { try { jackpotHook(p, jackpotWon); } catch (e) {} } }
    sendJson(res, 200, { reels: reels.map((r) => r.s), payout, win: payout - bet, line, jackpot: jackpotWon, jackpotPool: Math.floor(jp.pool), profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/coinflip' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    const side = body.side === 'tails' ? 'tails' : 'heads';
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet;
    // slight house edge: 49% win
    const landed = Math.random() < 0.49 ? side : (side === 'heads' ? 'tails' : 'heads');
    const won = landed === side;
    let payout = won ? bet * 2 : 0;
    payout = capWin(payout); p.coins += payout; recordPlay(p, bet, payout); save();
    sendJson(res, 200, { landed, won, payout, profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/bj/start' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet; save();
    const deck = freshDeck();
    const g = { deck, player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()], bet, done: false, result: '' };
    bj[cid] = g;
    // natural blackjack
    if (handValue(g.player) === 21) { settleBj(cid); }
    sendJson(res, 200, { state: bjState(cid, g.done), profile: publicProfile(cid) }); return true;
  }
  if (path === '/api/casino/bj/hit' && req.method === 'POST') {
    const g = bj[cid]; if (!g || g.done) return (sendJson(res, 200, { error: 'no-game' }), true);
    g.player.push(g.deck.pop());
    if (handValue(g.player) > 21) { g.done = true; g.result = 'bust'; /* bet already taken */ recordPlay(p, g.bet, 0); save(); }
    sendJson(res, 200, { state: bjState(cid, g.done), profile: publicProfile(cid) }); return true;
  }
  if (path === '/api/casino/bj/stand' && req.method === 'POST') {
    const g = bj[cid]; if (!g || g.done) return (sendJson(res, 200, { error: 'no-game' }), true);
    settleBj(cid);
    sendJson(res, 200, { state: bjState(cid, true), profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/case' && req.method === 'POST') {
    const body = await readBody(req); const def = CASES[String(body.caseId || '')];
    if (!def) return (sendJson(res, 200, { error: 'bad-case' }), true);
    if (def.price > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= def.price;
    const item = { ...openCase(def) };
    item.v = capWin(item.v); p.coins += item.v; p.stats.casesOpened = (p.stats.casesOpened || 0) + 1; recordPlay(p, def.price, item.v); save();
    sendJson(res, 200, { item, caseName: def.name, net: item.v - def.price, profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/petcase' && req.method === 'POST') {
    if (PET_CASE.price > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= PET_CASE.price;
    const { it, r, dup } = openPetCase(p);
    const back = dup ? capWin(PET_CASE.dupe[r] || 0) : 0;
    if (dup) p.coins += back; else p.inventory.push(it.id);
    p.stats.casesOpened = (p.stats.casesOpened || 0) + 1; recordPlay(p, PET_CASE.price, back); save(); flush();
    sendJson(res, 200, { item: { id: it.id, label: it.label, value: it.value, r }, dup, back, profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/buy' && req.method === 'POST') {
    const body = await readBody(req); const it = storeItem(String(body.itemId || ''));
    if (!it) return (sendJson(res, 200, { error: 'bad-item' }), true);
    if (it.staff || it.quest) return (sendJson(res, 200, { error: 'not-for-sale', message: 'You can only earn that one.' }), true);
    if (it.caseOnly) return (sendJson(res, 200, { error: 'not-for-sale', message: 'That pet only comes from the Pet Case.' }), true);
    if ((itemCfg(it) || {}).off) return (sendJson(res, 200, { error: 'unavailable', message: 'That item is not for sale right now.' }), true);
    if (it.gold) return (sendJson(res, 200, { error: 'gold-only', message: 'That one is sold in the VIP Lounge for Poker Chips.' }), true);
    if (p.inventory.includes(it.id) || it.price === 0) return (sendJson(res, 200, { error: 'owned', profile: publicProfile(cid) }), true);
    const cost = priceOf(it);
    if (cost > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= cost; p.inventory.push(it.id); save(); flush();
    sendJson(res, 200, { ok: true, profile: publicProfile(cid) }); return true;
  }
  // ---- Sal's loans (casino 2.0). Borrow Scrolls now, pay back more before the timer runs out.
  // Late: every 10 minutes adds 10% (up to 10 times), and Sal's collectors take what you have when they catch you.
  if (path === '/api/casino/loan' && req.method === 'POST') {
    const body = await readBody(req), act = String(body.action || 'state'), now = Date.now();
    const OFFERS = [{ id: 'small', amount: 10000, rate: 0.2, mins: 20 }, { id: 'mid', amount: 50000, rate: 0.25, mins: 20 }, { id: 'big', amount: 250000, rate: 0.3, mins: 30 }];
    const day = new Date().toISOString().slice(0, 10);
    if (!p.loanDay || p.loanDay.d !== day) p.loanDay = { d: day, n: 0 };
    let L = p.loan && p.loan.owed > 0 ? p.loan : null;
    if (L && now > L.due) { const steps = Math.min(10, Math.floor((now - L.due) / 600000) + 1); while ((L.feeSteps | 0) < steps) { L.owed = Math.ceil(L.owed * 1.1); L.feeSteps = (L.feeSteps | 0) + 1; } }
    const view = (extra) => { const l = p.loan && p.loan.owed > 0 ? p.loan : null; return { ok: true, ...(extra || {}), loan: l ? { owed: l.owed, due: l.due, taken: l.taken, principal: l.principal, late: now > l.due } : null, offers: OFFERS, left: Math.max(0, 3 - p.loanDay.n), now, profile: publicProfile(cid) }; };
    if (act === 'state') return (sendJson(res, 200, view()), true);
    if (act === 'take') {
      if (L) return (sendJson(res, 200, { ...view(), error: 'have-loan', message: 'Pay back the loan you have first.' }), true);
      if (p.loanDay.n >= 3) return (sendJson(res, 200, { ...view(), error: 'limit', message: 'Sal only lends three times a day.' }), true);
      const o = OFFERS.find((x) => x.id === body.offer); if (!o) return (sendJson(res, 200, { error: 'bad-offer' }), true);
      p.coins += o.amount; p.loanDay.n++;
      p.loan = { principal: o.amount, owed: Math.ceil(o.amount * (1 + o.rate)), taken: now, due: now + o.mins * 60000, feeSteps: 0 };
      save(); return (sendJson(res, 200, view({ took: o.amount })), true);
    }
    if (act === 'repay') {
      if (!L) return (sendJson(res, 200, { ...view(), error: 'no-loan', message: 'You do not owe Sal anything.' }), true);
      let amt = Math.floor(Number(body.amount) || L.owed); amt = Math.min(amt, L.owed, p.coins);
      if (amt < 1) return (sendJson(res, 200, { ...view(), error: 'broke' }), true);
      p.coins -= amt; L.owed -= amt; if (L.owed <= 0) p.loan = null; save();
      return (sendJson(res, 200, view({ paid: amt })), true);
    }
    if (act === 'collect') {   // a collector caught you: only when the loan is late, at most once every 8 seconds
      if (!L || now <= L.due) return (sendJson(res, 200, view({ took: 0 })), true);
      if (now - (L.lastCollect || 0) < 8000) return (sendJson(res, 200, view({ took: 0 })), true);
      const take = Math.min(p.coins, L.owed); L.lastCollect = now;
      if (take > 0) { p.coins -= take; L.owed -= take; if (L.owed <= 0) p.loan = null; save(); }
      return (sendJson(res, 200, view({ took: take })), true);
    }
    return (sendJson(res, 200, { error: 'bad-action' }), true);
  }
  if (path === '/api/casino/equip' && req.method === 'POST') {
    const body = await readBody(req); const id = String(body.itemId || '');
    if (id === 'none-tag') { p.tag = ''; save(); return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); }
    if (id === 'none-color') { p.color = ''; save(); return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); }
    if (id === 'none-banner') { p.banner = ''; save(); return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); }
    if (id === 'none-avatarFx') { p.avatarFx = ''; save(); return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); }
    if (id === 'none-titlefx') { p.titleFx = ''; save(); return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); }
    if (id === 'none-hat' || id === 'none-acc' || id === 'none-trail' || id === 'none-pet') { ensureLook(p)[id.slice(5)] = ''; save(); flush(); return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); }
    const it = storeItem(id);
    if (!it || !ownsItem(p, it)) return (sendJson(res, 200, { error: 'not-owned' }), true);
    if (it.type === 'emote') return (sendJson(res, 200, { ok: true, profile: publicProfile(cid) }), true); // emotes are used, not equipped
    if (LOOK_SLOTS.includes(it.type)) ensureLook(p)[it.type] = it.id;
    else if (it.type === 'tag') { p.tag = it.label; if (it.custom || it.staff || it.quest || it.gold) p.titleFx = it.fx || ''; }
    else if (it.type === 'banner') p.banner = it.ref || it.value;
    else if (it.type === 'avatar') p.avatarFx = it.value;
    else if (it.type === 'titlefx') p.titleFx = it.value;
    else p.color = it.value;
    save(); flush();
    sendJson(res, 200, { ok: true, profile: publicProfile(cid) }); return true;
  }

  // ---- dice (roll over/under a target) ----
  if (path === '/api/casino/dice' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    const over = body.dir !== 'under';
    let target = Math.floor(Number(body.target)); if (!Number.isFinite(target)) target = 50;
    // Keep the win chance at 95% or less: above that the payout would be under 1× and a "win" would lose Scrolls.
    target = over ? Math.max(5, Math.min(98, target)) : Math.max(2, Math.min(95, target));
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet;
    const roll = Math.floor(Math.random() * 10001) / 100; // 0.00–100.00
    const winChance = over ? (100 - target) : target; // percent
    const won = over ? (roll > target) : (roll < target);
    const mult = won && winChance > 0 ? (96 / winChance) : 0; // ~4% house edge
    let payout = Math.floor(bet * mult);
    payout = capWin(payout); p.coins += payout; recordPlay(p, bet, payout); save();
    sendJson(res, 200, { roll, target, over, won, mult: +mult.toFixed(4), payout, win: payout - bet, profile: publicProfile(cid) }); return true;
  }

  // ---- roulette (red/black/green, even/odd, or an exact number 0-36) ----
  if (path === '/api/casino/roulette' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    const choice = String(body.choice || 'red');
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet;
    const REDS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
    const n = Math.floor(Math.random() * 37);
    const color = n === 0 ? 'green' : (REDS.has(n) ? 'red' : 'black');
    const numChoice = /^\d{1,2}$/.test(choice) ? parseInt(choice, 10) : null;
    let payout = 0;
    if (numChoice !== null && numChoice >= 0 && numChoice <= 36) { if (n === numChoice) payout = bet * 36; }
    else if (choice === 'red' && color === 'red') payout = bet * 2;
    else if (choice === 'black' && color === 'black') payout = bet * 2;
    else if (choice === 'green' && color === 'green') payout = bet * 14;
    else if (choice === 'even' && n !== 0 && n % 2 === 0) payout = bet * 2;
    else if (choice === 'odd' && n % 2 === 1) payout = bet * 2;
    payout = capWin(payout); p.coins += payout; recordPlay(p, bet, payout); save();
    sendJson(res, 200, { number: n, color, choice, payout, win: payout - bet, profile: publicProfile(cid) }); return true;
  }

  // ---- mines ----
  if (path === '/api/casino/mines/start' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    let m = Math.floor(Number(body.mines) || 3); m = Math.max(1, Math.min(24, m));
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet; save();
    const positions = new Set();
    while (positions.size < m) positions.add(Math.floor(Math.random() * 25));
    mines[cid] = { mines: m, bet, positions, picks: [], done: false };
    sendJson(res, 200, { ok: true, mines: m, picks: 0, mult: 1, profile: publicProfile(cid) }); return true;
  }
  if (path === '/api/casino/mines/pick' && req.method === 'POST') {
    const body = await readBody(req); const g = mines[cid];
    if (!g || g.done) return (sendJson(res, 200, { error: 'no-game' }), true);
    const tile = Math.floor(Number(body.tile));
    if (!(tile >= 0 && tile < 25) || g.picks.includes(tile)) return (sendJson(res, 200, { error: 'bad-tile' }), true);
    const ri = rigMinesIntent(cid, req, g);
    if (ri && ri.act === 'safe' && g.positions.has(tile)) { // rigged: move the bomb to a tile that is still hidden
      const free = []; for (let t = 0; t < 25; t++) if (t !== tile && !g.positions.has(t) && !g.picks.includes(t)) free.push(t);
      if (free.length) { g.positions.delete(tile); g.positions.add(free[Math.floor(Math.random() * free.length)]); }
    } else if (ri && ri.act === 'boom' && !g.positions.has(tile)) { // rigged: this tile is a bomb after all
      const old = [...g.positions].filter((t) => !g.picks.includes(t)); if (old.length) { g.positions.delete(old[Math.floor(Math.random() * old.length)]); g.positions.add(tile); }
    }
    if (g.positions.has(tile)) {
      g.done = true; recordPlay(p, g.bet, 0); save();
      if (ri) rigDone(ri.rule, cid, 'mines', p, g.bet, 0, 1, ri.act !== 'safe');
      return (sendJson(res, 200, { hit: true, tile, done: true, mineField: [...g.positions], profile: publicProfile(cid) }), true);
    }
    g.picks.push(tile);
    const mult = minesMult(g.mines, g.picks.length);
    sendJson(res, 200, { hit: false, tile, picks: g.picks.length, mult: +mult.toFixed(4), cashout: Math.floor(g.bet * mult), profile: publicProfile(cid) }); return true;
  }
  if (path === '/api/casino/mines/cashout' && req.method === 'POST') {
    const g = mines[cid];
    if (!g || g.done || g.picks.length === 0) return (sendJson(res, 200, { error: 'no-game' }), true);
    const mult = minesMult(g.mines, g.picks.length);
    let payout = Math.floor(g.bet * mult);
    g.done = true; payout = capWin(payout); p.coins += payout; recordPlay(p, g.bet, payout); save();
    { const rm = rigFind(cid, 'mines', !!(req._auth && req._auth.role)); if (rm) rigDone(rm, cid, 'mines', p, g.bet, payout, 1, true); }
    sendJson(res, 200, { ok: true, payout, mult: +mult.toFixed(4), win: payout - g.bet, mineField: [...g.positions], profile: publicProfile(cid) }); return true;
  }

  // ---- plinko (drop a ball through pegs into a multiplier slot) ----
  if (path === '/api/casino/plinko' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet;
    const ROWS = 16;
    const MULT = [110, 41, 10, 5, 3, 1.5, 0.9, 0.5, 0.3, 0.5, 0.9, 1.5, 3, 5, 10, 41, 110]; // 17 slots, ~96.5% back
    const pathArr = []; let slot = 0;
    for (let i = 0; i < ROWS; i++) { const right = Math.random() < 0.5 ? 1 : 0; pathArr.push(right); slot += right; }
    const mult = MULT[slot];
    let payout = Math.floor(bet * mult);
    payout = capWin(payout); p.coins += payout; recordPlay(p, bet, payout); save();
    sendJson(res, 200, { path: pathArr, slot, mult, mults: MULT, payout, win: payout - bet, profile: publicProfile(cid) }); return true;
  }

  // ---- wheel (spin for a multiplier) ----
  if (path === '/api/casino/wheel' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet;
    const SEG = [0, 1.5, 0, 2, 0, 1.2, 0, 1.5, 0, 3, 0, 1.2, 0, 1.5, 0, 2, 0, 1.2, 0, 4]; // ~4.5% edge
    const idx = Math.floor(Math.random() * SEG.length);
    const mult = SEG[idx];
    let payout = Math.floor(bet * mult);
    payout = capWin(payout); p.coins += payout; recordPlay(p, bet, payout); save();
    sendJson(res, 200, { idx, segments: SEG, mult, payout, win: payout - bet, profile: publicProfile(cid) }); return true;
  }

  // ---- crash ----
  if (path === '/api/casino/crash/start' && req.method === 'POST') {
    const body = await readBody(req); const bet = clampBet(body.bet, p.coins);
    if (bet < 1) return (sendJson(res, 200, { error: 'bad-bet' }), true);
    if (bet > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    p.coins -= bet; save();
    crash[cid] = { bet, crashPoint: rollCrashPoint(), startTime: Date.now(), done: false };
    // Client animates the rocket to crashPoint; the server still validates every
    // cashout against its own clock (min of claimed and server multiplier).
    sendJson(res, 200, { ok: true, startTime: crash[cid].startTime, k: CRASH_K, ...(rigDry ? { crashPoint: crash[cid].crashPoint } : {}), profile: publicProfile(cid) }); return true;   // never tell the player where it crashes
  }
  if (path === '/api/casino/crash/cashout' && req.method === 'POST') {
    const g = crash[cid];
    if (!g || g.done) return (sendJson(res, 200, { error: 'no-game' }), true);
    g.done = true;
    const serverMult = crashMultAt(Date.now() - g.startTime), capAt = crashCapAt(g);
    // Honor what the player saw, but never beyond the server clock. Past the win cap it pays the cap.
    let claimed = Number((await readBody(req)).mult) || serverMult;
    const effective = Math.max(1, Math.min(claimed, serverMult, capAt));
    if (effective >= g.crashPoint) { // busted before cashing out
      recordPlay(p, g.bet, 0); save();
      return (sendJson(res, 200, { busted: true, crashPoint: g.crashPoint, profile: publicProfile(cid) }), true);
    }
    const payout = capWin(g.bet * effective);
    p.coins += payout;
    if (effective > (p.stats.crashBest || 0)) p.stats.crashBest = effective;
    recordPlay(p, g.bet, payout); save();
    sendJson(res, 200, { busted: false, mult: effective, crashPoint: g.crashPoint, payout, win: payout - g.bet, profile: publicProfile(cid) }); return true;
  }
  // Reveal the bust point so the client can stop the rocket when a player sits idle.
  // The browser asks a few times a second whether the rocket has blown up yet (it is never told the crash point).
  if (path === '/api/casino/crash/state' && req.method === 'POST') {
    const g = crash[cid];
    if (!g) return (sendJson(res, 200, { error: 'no-game' }), true);
    if (g.done) return (sendJson(res, 200, { done: true, crashPoint: g.crashPoint, profile: publicProfile(cid) }), true);
    const m = crashMultAt(Date.now() - g.startTime), capAt = crashCapAt(g);
    if (capAt < g.crashPoint && m >= capAt) {   // passed the win cap before it crashed: paid at the cap
      g.done = true; const payout = capWin(g.bet * capAt); p.coins += payout; recordPlay(p, g.bet, payout); save();
      return (sendJson(res, 200, { done: true, busted: false, capped: true, mult: capAt, crashPoint: g.crashPoint, payout, win: payout - g.bet, profile: publicProfile(cid) }), true);
    }
    if (m >= g.crashPoint) { g.done = true; recordPlay(p, g.bet, 0); save(); return (sendJson(res, 200, { done: true, busted: true, crashPoint: g.crashPoint, profile: publicProfile(cid) }), true); }
    return (sendJson(res, 200, { done: false, mult: m }), true);
  }
  if (path === '/api/casino/crash/bust' && req.method === 'POST') {
    const g = crash[cid];
    if (!g) return (sendJson(res, 200, { error: 'no-game' }), true);
    if (!g.done) {
      g.done = true; const capAt = crashCapAt(g);
      // The rocket passed the win cap before it crashed: that round is paid at the cap, not lost.
      if (capAt < g.crashPoint && crashMultAt(Date.now() - g.startTime) >= capAt) {
        const payout = capWin(g.bet * capAt); p.coins += payout; recordPlay(p, g.bet, payout); save();
        return (sendJson(res, 200, { busted: false, capped: true, mult: capAt, crashPoint: g.crashPoint, payout, win: payout - g.bet, profile: publicProfile(cid) }), true);
      }
      recordPlay(p, g.bet, 0); save();
    }
    sendJson(res, 200, { busted: true, crashPoint: g.crashPoint, profile: publicProfile(cid) }); return true;
  }

  // ---- tip / gift coins to another player ----
  if (path === '/api/casino/tip' && req.method === 'POST') {
    const body = await readBody(req);
    let amount = Math.floor(Number(String(body.amount == null ? '' : body.amount).replace(/[,\s_]/g, '')) || 0);
    const toCid = String(body.toCid || '').slice(0, 64);
    const toNick = String(body.to || '').trim().toLowerCase();
    if (amount < 1) return (sendJson(res, 200, { error: 'bad-amount' }), true);
    if (amount > p.coins) return (sendJson(res, 200, { error: 'broke', profile: publicProfile(cid) }), true);
    // Resolve recipient: prefer exact cid, else first matching nick.
    let rid = toCid && casino.users[toCid] ? toCid : null;
    if (!rid && toNick) rid = Object.keys(casino.users).find((id) => (casino.users[id].nick || '').toLowerCase() === toNick) || null;
    if (!rid) return (sendJson(res, 200, { error: 'no-recipient' }), true);
    if (rid === cid) return (sendJson(res, 200, { error: 'self' }), true);
    // Stops brand-new accounts from farming free Scrolls and passing them to a main account.
    if ((p.stats.plays || 0) < TIP_MIN_PLAYS) return (sendJson(res, 200, { error: 'tip-new', message: 'Play ' + TIP_MIN_PLAYS + ' casino rounds before you can send Scrolls.' }), true);
    const tday = new Date().toISOString().slice(0, 10); if (p.tipDay !== tday) { p.tipDay = tday; p.tipSent = 0; }
    const tipLeft = Math.max(0, tipCap() - (p.tipSent || 0));
    if (amount > tipLeft) return (sendJson(res, 200, { error: 'tip-cap', message: tipLeft ? 'You can send ' + tipLeft.toLocaleString('en-US') + ' more Scrolls today.' : 'You hit today’s limit for sending Scrolls. It resets at midnight UTC.' }), true);
    p.tipSent = (p.tipSent || 0) + amount;
    p.coins -= amount; casino.users[rid].coins += amount;
    p.stats.tipped = (p.stats.tipped || 0) + amount;
    save(); flush();
    // Tell the person who got it, live (their balance and a pop-up).
    try { if (tipHook) tipHook(rid, p.nick || 'Someone', amount, casino.users[rid].coins); } catch (e) {}
    sendJson(res, 200, { ok: true, amount, toNick: casino.users[rid].nick || 'player', profile: publicProfile(cid) }); return true;
  }
  // ---- gift a cosmetic you own to another player (transfers ownership) ----
  if (path === '/api/casino/gift' && req.method === 'POST') {
    const body = await readBody(req);
    const itemId = String(body.itemId || '');
    const toCid = String(body.toCid || '').slice(0, 64);
    const it = storeItem(itemId);
    if (!it) return (sendJson(res, 200, { error: 'bad-item' }), true);
    if (it.staff || it.quest) return (sendJson(res, 200, { error: 'not-giftable' }), true);
    if (!p.inventory.includes(itemId)) return (sendJson(res, 200, { error: 'not-owned' }), true);
    const rid = toCid && casino.users[toCid] ? toCid : null;
    if (!rid) return (sendJson(res, 200, { error: 'no-recipient' }), true);
    if (rid === cid) return (sendJson(res, 200, { error: 'self' }), true);
    const rp = casino.users[rid];
    if (rp.inventory.includes(itemId)) return (sendJson(res, 200, { error: 'already-owns' }), true);
    p.inventory = p.inventory.filter((x) => x !== itemId);
    if (p.tag === it.label) p.tag = '';
    if (p.color === it.value) p.color = '';
    if (p.banner === it.value || (it.ref && p.banner === it.ref)) p.banner = '';
    if (p.avatarFx === it.value) p.avatarFx = '';
    if (LOOK_SLOTS.includes(it.type) && ensureLook(p)[it.type] === it.id) p.look[it.type] = LOOK_DEFAULT[it.type];
    rp.inventory.push(itemId);
    save(); flush();
    sendJson(res, 200, { ok: true, itemId, toNick: rp.nick || 'player', profile: publicProfile(cid) }); return true;
  }

  if (path === '/api/casino/tournament') {
    sendJson(res, 200, tournamentState(cid)); return true;
  }

  if (path === '/api/casino/leaderboard') {
    const top = Object.entries(casino.users).map(([id, u]) => ({ id, nick: u.nick || '', coins: u.coins, biggest: u.stats.biggest, mine: id === cid }))
      .sort((a, b) => b.coins - a.coins).slice(0, 20);
    sendJson(res, 200, { top, you: { nick: p.nick || nick, coins: p.coins } }); return true;
  }

  sendJson(res, 404, { error: 'unknown' }); return true;
}

// ============================================================
// ACHIEVEMENTS — computed from persisted casino stats + chat activity.
// Feeds the Achievements tab (/api/achievements).
// ============================================================
const ACH = [
  { id: 'first_bet', name: 'First Bet', desc: 'Play your first casino game', rarity: 'common', icon: 'Dice5', color: '#9aa7bd', target: 1, unit: 'games', stat: (p) => p.stats.plays },
  { id: 'warmup', name: 'Warming Up', desc: 'Play 25 casino games', rarity: 'common', icon: 'Gamepad2', color: '#9aa7bd', target: 25, unit: 'games', stat: (p) => p.stats.plays },
  { id: 'grinder', name: 'Grinder', desc: 'Play 200 casino games', rarity: 'uncommon', icon: 'Flame', color: '#4cc9f0', target: 200, unit: 'games', stat: (p) => p.stats.plays },
  { id: 'daily', name: 'Daily Ritual', desc: 'Claim your daily Scrolls', rarity: 'common', icon: 'Timer', color: '#9aa7bd', target: 1, unit: '', stat: (p) => (p.lastDaily > 0 ? 1 : 0) },
  { id: 'tenk', name: 'Ten-K Club', desc: 'Reach 10,000 Scrolls', rarity: 'uncommon', icon: 'Star', color: '#4cc9f0', target: 10000, unit: 'Scrolls', stat: (p) => p.stats.peak },
  { id: 'fiftyk', name: 'High Roller', desc: 'Reach 50,000 Scrolls', rarity: 'rare', icon: 'Medal', color: '#5c7cfa', target: 50000, unit: 'Scrolls', stat: (p) => p.stats.peak },
  { id: 'hundredk', name: 'Scroll Baron', desc: 'Reach 100,000 Scrolls', rarity: 'epic', icon: 'Crown', color: '#b185ff', target: 100000, unit: 'Scrolls', stat: (p) => p.stats.peak },
  { id: 'jackpot', name: 'Jackpot!', desc: 'Win 5,000+ in a single game', rarity: 'rare', icon: 'Sparkles', color: '#5c7cfa', target: 5000, unit: 'Scrolls', stat: (p) => p.stats.biggest },
  { id: 'legendluck', name: 'Legendary Luck', desc: 'Win 25,000+ in a single game', rarity: 'legendary', icon: 'Trophy', color: '#ffb14e', target: 25000, unit: 'Scrolls', stat: (p) => p.stats.biggest },
  { id: 'caseopener', name: 'Case Opener', desc: 'Open 10 cases', rarity: 'uncommon', icon: 'Rocket', color: '#4cc9f0', target: 10, unit: 'cases', stat: (p) => p.stats.casesOpened || 0 },
  { id: 'casehardened', name: 'Case Hardened', desc: 'Open 100 cases', rarity: 'epic', icon: 'FlaskConical', color: '#b185ff', target: 100, unit: 'cases', stat: (p) => p.stats.casesOpened || 0 },
  { id: 'collector', name: 'Fashionista', desc: 'Own 3 items from the store', rarity: 'uncommon', icon: 'Palette', color: '#4cc9f0', target: 3, unit: 'items', stat: (p) => p.inventory.length },
  { id: 'whale', name: 'Whale', desc: 'Wager 100,000 Scrolls total', rarity: 'epic', icon: 'Globe', color: '#b185ff', target: 100000, unit: 'Scrolls', stat: (p) => p.stats.wagered },
  { id: 'tothemoon', name: 'To The Moon', desc: 'Cash out a 10x on Crash', rarity: 'epic', icon: 'Rocket', color: '#b185ff', target: 10, unit: 'x', stat: (p) => Math.floor(p.stats.crashBest || 0) },
  { id: 'generous', name: 'Generous', desc: 'Tip 10,000 Scrolls to others', rarity: 'rare', icon: 'Gift', color: '#5c7cfa', target: 10000, unit: 'Scrolls', stat: (p) => p.stats.tipped || 0 },
  { id: 'sayhi', name: 'Say Hi', desc: 'Send your first chat message', rarity: 'common', icon: 'MessageCircle', color: '#9aa7bd', target: 1, unit: '', stat: (p, x) => x.chatMsgs },
  { id: 'chatterbox', name: 'Chatterbox', desc: 'Send 100 chat messages', rarity: 'uncommon', icon: 'Bot', color: '#4cc9f0', target: 100, unit: 'messages', stat: (p, x) => x.chatMsgs },
];
export function buildAchievements(cid, extra) {
  const p = (cid && casino.users[cid]) ? casino.users[cid] : blankProfile();
  if (!p.stats.casesOpened) p.stats.casesOpened = 0;
  if (!p.stats.peak) p.stats.peak = p.coins;
  const x = extra || { chatMsgs: 0 };
  const achievements = ACH.map((a) => {
    const cur = Math.max(0, Math.floor(a.stat(p, x) || 0));
    const unlocked = cur >= a.target;
    return {
      id: a.id, name: a.name, desc: a.desc, rarity: a.rarity, icon: a.icon, color: a.color,
      unlocked, unlockedAt: null,
      progress: unlocked ? null : { current: Math.min(cur, a.target), target: a.target, unit: a.unit },
    };
  });
  return {
    achievements,
    unlockedCount: achievements.filter((a) => a.unlocked).length,
    total: ACH.length,
    stats: { timeMs: 0, gamesPlayed: p.stats.plays, uniqueGames: 0, vmSessions: 0 },
  };
}

function settleBj(cid) {
  const g = bj[cid]; if (!g) return;
  const p = profileOf(cid);
  // dealer hits until 17, like a real casino
  while (handValue(g.dealer) < 17) g.dealer.push(g.deck.pop());
  const pv = handValue(g.player), dv = handValue(g.dealer);
  let payout = 0, result;
  const natural = g.player.length === 2 && pv === 21;
  if (pv > 21) { result = 'bust'; payout = 0; }
  else if (natural && !(g.dealer.length === 2 && dv === 21)) { result = 'blackjack'; payout = Math.floor(g.bet * 2.5); }
  else if (dv > 21 || pv > dv) { result = 'win'; payout = g.bet * 2; }
  else if (pv === dv) { result = 'push'; payout = g.bet; }
  else { result = 'lose'; payout = 0; }
  g.done = true; g.result = result;
  payout = capWin(payout); p.coins += payout; recordPlay(p, g.bet, payout); save();
}

// ============================================================
// CS2-style CASE BATTLES — real-time multiplayer over WebSocket.
// Everyone opens the same case each round; highest total value wins the
// whole pot. Empty seats can be filled by bots so nobody waits forever.
// ============================================================
const battleWss = new WebSocketServer({ noServer: true });
const battles = new Map(); // id -> battle
const lobbyClients = new Set(); // ws of players not in a battle (see the lobby)

function bid() { return 'b' + Math.random().toString(36).slice(2, 8); }
function bSend(ws, o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }
function battlePublic(b) {
  return {
    id: b.id, caseId: b.caseId, caseName: CASES[b.caseId].name, price: CASES[b.caseId].price,
    rounds: b.rounds, maxPlayers: b.maxPlayers, cost: CASES[b.caseId].price * b.rounds,
    state: b.state, round: b.round,
    players: b.players.map((p) => ({ cid: p.cid, nick: p.nick, bot: !!p.bot, total: p.total, pulls: p.pulls })),
    winner: b.winner || null, pot: b.pot,
  };
}
function lobbyList() {
  return [...battles.values()].filter((b) => b.state === 'waiting')
    .map((b) => ({ id: b.id, caseName: CASES[b.caseId].name, players: b.players.length, maxPlayers: b.maxPlayers, rounds: b.rounds, cost: CASES[b.caseId].price * b.rounds }));
}
function broadcastLobby() { const msg = { t: 'lobby', battles: lobbyList() }; for (const ws of lobbyClients) bSend(ws, msg); }
function broadcastBattle(b, msg) { for (const p of b.players) if (p.ws) bSend(p.ws, msg); }

function leaveBattle(ws) {
  const b = ws._battle; if (!b) return;
  ws._battle = null;
  const idx = b.players.findIndex((p) => p.ws === ws);
  if (idx < 0) return;
  const pl = b.players[idx];
  if (b.state === 'waiting') {
    // refund and remove
    const prof = profileOf(pl.cid); if (prof) { prof.coins += CASES[b.caseId].price * b.rounds; save(); bSend(ws, { t: 'coins', coins: prof.coins }); }
    b.players.splice(idx, 1);
    if (b.players.length === 0) battles.delete(b.id);
    else broadcastBattle(b, { t: 'state', battle: battlePublic(b) });
    broadcastLobby();
  } else {
    pl.ws = null; // keep seat; they already paid and rolls continue
  }
  lobbyClients.add(ws);
  bSend(ws, { t: 'lobby', battles: lobbyList() });
}

function startBattle(b) {
  if (b.state !== 'waiting') return;
  // fill empty seats with bots
  while (b.players.length < b.maxPlayers) b.players.push({ cid: 'bot-' + Math.random().toString(36).slice(2, 6), nick: 'Bot', bot: true, total: 0, pulls: [], ws: null });
  b.state = 'rolling'; b.round = 0; b.pot = 0;
  broadcastLobby();
  broadcastBattle(b, { t: 'state', battle: battlePublic(b) });
  const def = CASES[b.caseId];
  const doRound = () => {
    if (b.round >= b.rounds) return finishBattle(b);
    b.round++;
    const results = b.players.map((p) => {
      const item = openCase(def);
      p.pulls.push(item.v); p.total += item.v; b.pot += item.v;
      return { cid: p.cid, nick: p.nick, bot: !!p.bot, v: item.v, r: item.r, total: p.total };
    });
    broadcastBattle(b, { t: 'roll', round: b.round, rounds: b.rounds, results, pot: b.pot });
    setTimeout(doRound, 4800);
  };
  setTimeout(doRound, 1200);
}
function finishBattle(b) {
  b.state = 'done';
  const max = Math.max(...b.players.map((p) => p.total));
  const winners = b.players.filter((p) => p.total === max);
  const share = Math.floor(b.pot / winners.length);
  for (const w of winners) {
    if (!w.bot) { const prof = profileOf(w.cid); if (prof) { const won = capWin(share); prof.coins += won; prof.stats.biggest = Math.max(prof.stats.biggest, won); save(); if (w.ws) bSend(w.ws, { t: 'coins', coins: prof.coins }); } }
  }
  b.winner = { cids: winners.map((w) => w.cid), nicks: winners.map((w) => w.nick), share };
  broadcastBattle(b, { t: 'done', battle: battlePublic(b), winner: b.winner, pot: b.pot });
  // free clients back to lobby after a bit
  setTimeout(() => {
    for (const p of b.players) if (p.ws) { p.ws._battle = null; lobbyClients.add(p.ws); bSend(p.ws, { t: 'lobby', battles: lobbyList() }); }
    battles.delete(b.id); broadcastLobby();
  }, 9000);
}

export function handleBattleUpgrade(req, socket, head) {
  battleWss.handleUpgrade(req, socket, head, (ws) => {
    const { cid, nick } = who(req);
    ws._cid = cid; ws._nick = nick || 'Guest'; ws._battle = null;
    lobbyClients.add(ws);
    bSend(ws, { t: 'hello', cid, nick: ws._nick });
    bSend(ws, { t: 'lobby', battles: lobbyList() });

    ws.on('message', (buf) => {
      let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (!m || !m.t) return;
      if (!ws._cid) { bSend(ws, { t: 'error', msg: 'Log in to ScrollHub first.' }); return; }

      if (m.t === 'create') {
        if (ws._battle) return;
        const caseId = String(m.caseId || '');
        if (!CASES[caseId]) return bSend(ws, { t: 'error', msg: 'Unknown case' });
        const maxPlayers = Math.max(2, Math.min(4, Number(m.players) || 2));
        const rounds = Math.max(1, Math.min(6, Number(m.rounds) || 3));
        const cost = CASES[caseId].price * rounds;
        const prof = profileOf(ws._cid);
        if (prof.coins < cost) return bSend(ws, { t: 'error', msg: 'Not enough coins (need ' + cost + ')' });
        prof.coins -= cost; save(); bSend(ws, { t: 'coins', coins: prof.coins });
        const b = { id: bid(), caseId, maxPlayers, rounds, state: 'waiting', round: 0, pot: 0, players: [], winner: null };
        b.players.push({ cid: ws._cid, nick: ws._nick, total: 0, pulls: [], ws });
        battles.set(b.id, b);
        ws._battle = b; lobbyClients.delete(ws);
        bSend(ws, { t: 'state', battle: battlePublic(b) });
        broadcastLobby();
        return;
      }
      if (m.t === 'join') {
        if (ws._battle) return;
        const b = battles.get(String(m.id || ''));
        if (!b || b.state !== 'waiting') return bSend(ws, { t: 'error', msg: 'Battle not available' });
        if (b.players.length >= b.maxPlayers) return bSend(ws, { t: 'error', msg: 'Battle full' });
        const cost = CASES[b.caseId].price * b.rounds;
        const prof = profileOf(ws._cid);
        if (prof.coins < cost) return bSend(ws, { t: 'error', msg: 'Not enough coins (need ' + cost + ')' });
        prof.coins -= cost; save(); bSend(ws, { t: 'coins', coins: prof.coins });
        b.players.push({ cid: ws._cid, nick: ws._nick, total: 0, pulls: [], ws });
        ws._battle = b; lobbyClients.delete(ws);
        broadcastBattle(b, { t: 'state', battle: battlePublic(b) });
        broadcastLobby();
        if (b.players.length >= b.maxPlayers) startBattle(b);
        return;
      }
      if (m.t === 'start') { // creator starts early, bots fill the rest
        const b = ws._battle;
        if (b && b.state === 'waiting' && b.players[0] && b.players[0].ws === ws) startBattle(b);
        return;
      }
      if (m.t === 'leave') { leaveBattle(ws); return; }
      if (m.t === 'lobby') { lobbyClients.add(ws); bSend(ws, { t: 'lobby', battles: lobbyList() }); return; }
    });

    ws.on('close', () => { lobbyClients.delete(ws); leaveBattle(ws); });
    ws.on('error', () => {});
  });
}

// ---- admin: welcome tour controls (owner only; server.js checks the role) ----
export function tourAdmin(op, a) {
  a = a || {}; casino.cfg = casino.cfg || {};
  if (op === 'set') {
    if (typeof a.on === 'boolean') casino.cfg.tutOn = a.on;
    if (a.reward != null) { const r = Math.floor(Number(a.reward)); if (!Number.isFinite(r) || r < 0 || r > 1e12) return { error: 'bad-value', message: 'Reward must be a number from 0 to 1,000,000,000,000.' }; casino.cfg.tutReward = r; }
    save(); flush();
  } else if (op === 'replay') { casino.cfg.tutVer = tutVer() + 1; save(); flush(); }
  else if (op === 'reset') {
    if (!a.cid) return { error: 'no-id' };
    const p = profileOf(a.cid); p.tut = { done: false, on: false, n: 0, ver: tutVer(), paid: !a.payAgain }; save(); flush();
  }
  const ver = tutVer(); let done = 0, started = 0, pending = 0, total = 0;
  for (const p of Object.values(casino.users)) { total++; const t = p.tut; if (t && !t.legacy && (t.ver | 0) >= ver) { if (t.done) done++; else if (t.on) started++; else pending++; } else pending++; }
  return { ok: true, on: tutOn(), reward: tutReward(), version: ver, plays: TUT_PLAYS, counts: { total, done, started, pending } };
}
