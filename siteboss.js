/* Site-wide boss: King Bust escapes the casino and attacks all of ScrollHub.
   An owner starts him with a health total and a time limit. Every win anywhere hurts him:
   a Bedwars or Starship Traitor round, any other Games match, or a winning casino play.
   His health is shared by the whole site; every page shows the bar (dist/siteboss.js polls /api/boss).
   Beat him before time runs out and everyone who hit him is paid by how much damage they did;
   if he gets away, everyone who tried gets a small consolation. One boss at a time. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grantCoins } from './casino.js';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data', 'siteboss.json');
const HOUR = 3600000;
// damage per win, by where it happened
export const DMG = { bw: 40, traitor: 32, mini: 24, lose: 3, casinoMin: 1, casinoMax: 12 };
const CAP_HOUR = 400, CASINO_CAP_HOUR = 80;   // per player, so one person can't solo him in the casino
const PAY_BASE = 50000, PAY_PER_DMG = 1500, PAY_TOP = [500000, 250000, 125000], PAY_ESCAPE = 15000;

let B = null;            // the current (or last) boss
let onChange = null;     // server.js: notify owners, push to phones
function save() { try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); const o = B && Object.assign({}, B, { dmg: [...(B.dmg || new Map())], hour: undefined }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(o)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }
let saveT = null; function saveSoon() { if (saveT) return; saveT = setTimeout(() => { saveT = null; save(); }, 5000); }
export function initBoss(cb) {
  onChange = cb;
  try { if (fs.existsSync(FILE)) { const o = JSON.parse(fs.readFileSync(FILE, 'utf8')); if (o) { o.dmg = new Map(o.dmg || []); o.hour = new Map(); B = o; } } } catch (e) {}
  setInterval(tick, 5000).unref();
}
function tick() { if (B && B.on && Date.now() >= B.endsAt) finish(false); }

export function startBoss(o) {
  if (B && B.on) return { error: 'running', message: 'King Bust is already attacking. Stop him first.' };
  const hp = Math.max(100, Math.min(10000000, Math.floor(Number(o.hp) || 5000))), hours = Math.max(.1, Math.min(168, Number(o.hours) || 24));
  B = { id: Date.now(), on: true, hp, max: hp, startedAt: Date.now(), endsAt: Date.now() + hours * HOUR, by: String(o.by || 'The owner'), name: String(o.name || 'King Bust').slice(0, 30), dmg: new Map(), hour: new Map(), recent: [], result: null, hits: 0 };
  save(); onChange && onChange('start', B);
  return { ok: true, boss: pub() };
}
export function stopBoss() { if (!B || !B.on) return { error: 'idle', message: 'No boss is attacking right now.' }; B.on = false; B.result = { stopped: true, at: Date.now() }; save(); return { ok: true }; }

// key: the casino/world cid (what grantCoins pays); name: shown on the board; src: where the win happened
export function hitBoss(key, name, dmg, src, detail) {
  if (!B || !B.on || !key || !(dmg > 0)) return 0;
  const now = Date.now();
  let h = B.hour.get(key); if (!h || now - h.at > HOUR) { h = { at: now, all: 0, casino: 0 }; B.hour.set(key, h); }
  let d = Math.floor(dmg);
  d = Math.min(d, CAP_HOUR - h.all); if (src === 'casino') d = Math.min(d, CASINO_CAP_HOUR - h.casino);
  if (d <= 0) return 0;
  h.all += d; if (src === 'casino') h.casino += d;
  if (!B.dmg.has(key)) { try { globalThis.SH_BADGE && globalThis.SH_BADGE.bossHit(key, name); } catch (e) {} }
  const row = B.dmg.get(key) || { name: name || 'Player', dmg: 0, hits: 0 }; row.name = name || row.name; row.dmg += d; row.hits++; B.dmg.set(key, row);
  B.hp = Math.max(0, B.hp - d); B.hits++;
  B.recent.unshift({ name: row.name, dmg: d, src, detail: detail || '', ts: now }); if (B.recent.length > 20) B.recent.length = 20;
  if (B.hp <= 0) finish(true); else saveSoon();
  return d;
}

function finish(won) {
  if (!B || !B.on) return;
  B.on = false; const rows = [...B.dmg.entries()].sort((a, b) => b[1].dmg - a[1].dmg), paid = [];
  rows.forEach(([key, r], i) => {
    const amt = won ? PAY_BASE + r.dmg * PAY_PER_DMG + (PAY_TOP[i] || 0) : PAY_ESCAPE;
    try { grantCoins(key, amt); } catch (e) {}
    r.paid = amt; paid.push({ key, name: r.name, dmg: r.dmg, amt, place: i + 1 });
    if (won && i < 3) { try { globalThis.SH_BADGE && globalThis.SH_BADGE.bossTop3(key, r.name); } catch (e) {} }
  });
  B.result = { won, at: Date.now(), fighters: rows.length, top: paid.slice(0, 10).map(({ name, dmg, amt, place }) => ({ name, dmg, amt, place })) };
  save(); onChange && onChange(won ? 'down' : 'escaped', B);
}

function pub(key) {
  if (!B) return { on: false };
  const rows = [...B.dmg.entries()].sort((a, b) => b[1].dmg - a[1].dmg), me = key ? B.dmg.get(key) : null, rank = key ? rows.findIndex(([k]) => k === key) + 1 : 0;
  return {
    on: B.on, id: B.id, name: B.name, hp: B.hp, max: B.max, startedAt: B.startedAt, endsAt: B.endsAt, now: Date.now(), hits: B.hits, fighters: rows.length,
    top: rows.slice(0, 10).map(([k, r]) => ({ name: r.name, dmg: r.dmg })), recent: B.recent.slice(0, 8),
    you: me ? { dmg: me.dmg, hits: me.hits, rank, paid: me.paid || 0 } : null,
    result: B.result, dmgTable: DMG
  };
}
export function bossState(key) {
  // a finished boss stays on the board for a day so people see how it ended
  if (B && !B.on && B.result && Date.now() - B.result.at > 24 * HOUR) return { on: false };
  return pub(key);
}
export function bossRunning() { return !!(B && B.on); }
