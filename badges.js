/* Badges: earned across ScrollHub (Starship Traitor, Bedwars, every Games match, King Bust, clips).
   The list lives in dist/badges-defs.js (shared with the pages). Progress and unlock times per player are
   stored in .data/badges.json. A player can feature one earned badge; it shows next to their name in chat.
   server.js calls the record* functions and gets told about new unlocks through onUnlock. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './dist/badges-defs.js';

const DEFS = globalThis.SH_BADGE_DEFS || [];
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data'), FILE = path.join(DIR, 'badges.json');
let B = {};
try { if (fs.existsSync(FILE)) B = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) { B = {}; }
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = null; try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(B)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }, 2000); }
let onUnlock = null;
export function setUnlockHook(fn) { onUnlock = fn; }

function rec(cid, nick) {
  cid = String(cid || ''); if (!cid) return null;
  const r = B[cid] || (B[cid] = { st: {}, got: {}, feat: '', kinds: [] });
  if (nick) r.nick = String(nick).slice(0, 24);
  return r;
}
function val(r, stat) { return stat === 'gm_kinds' ? r.kinds.length : r.st[stat] || 0; }
function check(cid, r) {
  const fresh = [];
  for (const d of DEFS) if (!r.got[d.id] && val(r, d.stat) >= d.target) { r.got[d.id] = Date.now(); fresh.push(d); }
  if (fresh.length) { if (!r.feat) r.feat = fresh[fresh.length - 1].id; try { onUnlock && onUnlock(cid, fresh, r); } catch (e) {} }
  save(); return fresh;
}
function add(r, stat, n) { r.st[stat] = (r.st[stat] || 0) + (n || 1); }

// Every finished Games match (not practice against bots only? practice counts, like the match rewards do, but a
// match must last a minute so quitting straight away doesn't farm badges).
export function recordGame(cid, nick, o) {
  const r = rec(cid, nick); if (!r || !o || o.mins < 1) return [];
  add(r, 'gm_play');
  if (o.win && o.game && !r.kinds.includes(o.game)) r.kinds.push(o.game);
  const s = o.stats || {};
  if (o.game === 'traitor') {
    add(r, 'tr_play'); add(r, 'tr_tasks', s.tasks | 0);
    if (o.survived) add(r, 'tr_survive');
    if (o.win) add(r, s.role === 't' ? 'tr_twin' : 'tr_cwin');
  } else if (o.game === 'bw') {
    add(r, 'bw_beds', s.beds | 0); if (o.win) add(r, 'bw_win');
  }
  return check(cid, r);
}
export function recordBossHit(cid, nick) { const r = rec(cid, nick); if (!r) return []; add(r, 'boss_hits'); return check(cid, r); }
export function recordBossTop3(cid, nick) { const r = rec(cid, nick); if (!r) return []; add(r, 'boss_top3'); return check(cid, r); }
export function recordClipShared(cid, nick) { const r = rec(cid, nick); if (!r) return []; add(r, 'clip_shared'); return check(cid, r); }
export function recordClipStats(cid, maxViews, totalLikes) { const r = rec(cid); if (!r) return []; r.st.clip_maxviews = Math.max(r.st.clip_maxviews || 0, maxViews | 0); r.st.clip_likes = Math.max(r.st.clip_likes || 0, totalLikes | 0); return check(cid, r); }
export function recordClipWeek(cid, nick) { const r = rec(cid, nick); if (!r) return []; add(r, 'clip_weekwins'); return check(cid, r); }

export function featuredOf(cid) { const r = B[String(cid || '')]; return r && r.feat && r.got[r.feat] ? r.feat : ''; }
export function setFeatured(cid, id) {
  const r = B[String(cid || '')];
  if (!id) { if (r) { r.feat = 'none'; save(); } return { ok: true, featured: '' }; }
  if (!r || !r.got[id]) return { error: 'locked', message: 'Earn that badge first.' };
  r.feat = id; save(); return { ok: true, featured: id };
}
// mine = the player's own view (with progress on locked badges); otherwise only earned badges.
export function badgesView(cid, mine) {
  const r = B[String(cid || '')] || { st: {}, got: {}, feat: '', kinds: [] };
  const list = DEFS.map((d) => ({ id: d.id, got: r.got[d.id] || 0, cur: Math.min(d.target, val(r, d.stat)), target: d.target })).filter((x) => mine || x.got);
  return { ok: true, badges: list, featured: featuredOf(cid), earned: Object.keys(r.got).length, total: DEFS.length };
}
export function badgeLeaders(n) { return Object.entries(B).map(([cid, r]) => ({ cid, nick: r.nick || '', n: Object.keys(r.got).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, n || 10); }
