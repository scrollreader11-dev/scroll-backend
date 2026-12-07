// ============================================================
//  Browse history: what each player searched for and which pages they opened in
//  ScrollHub's Browse (the proxy). Only owners and co-owners can see it.
//   • the Browse page sends each search / page visit (batched)
//   • kept in memory, last 400 per player, at most 14 days old
//   • saved to the database in batches every 10 minutes (one command per player
//     who browsed), so it barely touches the monthly allowance
//   • entries matching the flag list (adult sites, self-harm, weapons, drugs…)
//     are marked so they're easy to find
// ============================================================
const URL0 = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const KEY = (name) => 'sh:bh:' + String(name).toLowerCase();
const INDEX = 'sh:bh:index';
const MAX = 400, MAX_AGE = 14 * 24 * 3600 * 1000;

const logs = new Map();          // name -> [{ at, k: 'search'|'visit', u, t, q, f }]
const dirty = new Set();
let loadedAll = false;

// Words that get an entry flagged. Kept broad on purpose: a flag is only a hint to look closer.
const FLAG_WORDS = [
  'porn', 'xxx', 'nsfw', 'hentai', 'onlyfans', 'nude', 'nudes', 'naked', 'sex', 'xvideos', 'xnxx', 'pornhub', 'xhamster', 'redtube', 'brazzers', 'rule34', 'chaturbate', 'stripchat', 'camgirl', 'erotic', 'fetish', 'boobs', 'milf',
  'suicide', 'kill myself', 'self harm', 'self-harm', 'cutting myself', 'how to die', 'want to die', 'end my life', 'overdose',
  'how to make a bomb', 'pipe bomb', 'school shooting', 'buy a gun', 'ghost gun', '3d printed gun', 'shoot up',
  'buy weed', 'buy vape', 'vape shop', 'thc cart', 'how to get drunk', 'fentanyl', 'cocaine', 'meth', 'xanax',
  'gore', 'liveleak', 'bestgore', 'beheading',
];
const FLAG_HOSTS = /(^|\.)(pornhub|xvideos|xnxx|xhamster|redtube|youporn|brazzers|onlyfans|chaturbate|stripchat|rule34|e621|nhentai|hanime|motherless|spankbang|eporner|bestgore|kiwifarms)\./i;
function flagged(u, t, q) {
  let host = ''; try { host = new URL(u).hostname + '.'; } catch (e) {}
  if (FLAG_HOSTS.test(host)) return true;
  const s = (' ' + [q, t, decodeSafe(u)].join(' ').toLowerCase() + ' ').replace(/[^a-z0-9]+/g, ' ');
  return FLAG_WORDS.some((w) => s.includes(' ' + w.replace(/[^a-z0-9]+/g, ' ') + ' '));
}
function decodeSafe(u) { try { return decodeURIComponent(u); } catch (e) { return u; } }

// The search words, when the page is a search results page.
function searchOf(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^www\./, '');
    const p = /(^|\.)google\./.test(h) || /duckduckgo\.com$/.test(h) || /bing\.com$/.test(h) || /search\.brave\.com$/.test(h) || /startpage\.com$/.test(h) ? 'q'
      : /youtube\.com$/.test(h) ? 'search_query' : /search\.yahoo\.com$/.test(h) ? 'p' : /reddit\.com$/.test(h) && /\/search/.test(x.pathname) ? 'q' : /tiktok\.com$/.test(h) ? 'q' : null;
    return p ? (x.searchParams.get(p) || '').slice(0, 200) : '';
  } catch (e) { return ''; }
}

async function db(cmds) {
  if (!URL0) return [];
  const r = await fetch(URL0 + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json(); if (!Array.isArray(j)) throw new Error('database'); return j.map((x) => (x && x.error ? null : x.result));
}
function trim(list) { const cut = Date.now() - MAX_AGE; while (list.length && list[0].at < cut) list.shift(); if (list.length > MAX) list.splice(0, list.length - MAX); return list; }
async function getList(name) {
  const n = String(name).toLowerCase();
  if (logs.has(n)) return logs.get(n);
  let list = [];
  try { const [v] = await db([['GET', KEY(n)]]); if (v) list = JSON.parse(v); } catch (e) {}
  logs.set(n, trim(Array.isArray(list) ? list : [])); return logs.get(n);
}
async function loadAll() {
  if (loadedAll) return; loadedAll = true;
  try {
    const [names] = await db([['SMEMBERS', INDEX]]);
    const todo = (names || []).filter((n) => !logs.has(n));
    for (let i = 0; i < todo.length; i += 50) {
      const part = todo.slice(i, i + 50), vals = await db(part.map((n) => ['GET', KEY(n)]));
      part.forEach((n, k) => { if (!logs.has(n)) { let l = []; try { l = JSON.parse(vals[k] || '[]'); } catch (e) {} logs.set(n, trim(Array.isArray(l) ? l : [])); } });
    }
  } catch (e) { loadedAll = false; }
}
export async function flushBrowseLog() {
  if (!dirty.size || !URL0) return;
  const names = [...dirty]; dirty.clear();
  const cmds = [];
  for (const n of names) { const l = logs.get(n); if (l) cmds.push(['SET', KEY(n), JSON.stringify(trim(l)), 'PX', String(MAX_AGE)]); }
  cmds.push(['SADD', INDEX, ...names]);
  try { await db(cmds); } catch (e) { names.forEach((n) => dirty.add(n)); }
}
setInterval(() => { flushBrowseLog().catch(() => {}); }, 10 * 60 * 1000).unref();

// From the Browse page: { items: [{ u, t, at }] } for the signed-in player (or a guest id).
export async function logBrowse(name, items) {
  if (!name || !Array.isArray(items) || !items.length) return;
  const list = await getList(name);
  for (const it of items.slice(0, 40)) {
    const u = String(it.u || '').slice(0, 600); if (!/^https?:\/\//.test(u)) continue;
    const t = String(it.t || '').slice(0, 140), q = searchOf(u);
    const last = list[list.length - 1];
    if (last && last.u === u) { if (t && !last.t) last.t = t; continue; }               // same page again (reload / title arrived)
    const at = Math.min(Date.now(), Math.max(Date.now() - 3600 * 1000, Number(it.at) || Date.now()));
    list.push({ at, k: q ? 'search' : 'visit', u, t, q, f: flagged(u, t, q) ? 1 : 0 });
  }
  trim(list); dirty.add(String(name).toLowerCase());
}

// For the owner panel.
export async function browseOverview(filter) {
  await loadAll();
  const f = String(filter || '').toLowerCase().trim(), rows = [];
  for (const [name, list] of logs) {
    if (!list.length) continue;
    const hits = f ? list.filter((e) => (e.u + ' ' + e.t + ' ' + e.q).toLowerCase().includes(f)).length : 0;
    if (f && !hits && !name.includes(f)) continue;
    rows.push({ name, count: list.length, last: list[list.length - 1].at, flagged: list.filter((e) => e.f).length, searches: list.filter((e) => e.k === 'search').length, hits });
  }
  rows.sort((a, b) => (f ? b.hits - a.hits : 0) || b.flagged - a.flagged || b.last - a.last);
  return rows.slice(0, 300);
}
export async function browseOf(name) { const l = await getList(name); return l.slice().reverse(); }
export async function browseFlagged() {
  await loadAll();
  const out = [];
  for (const [name, list] of logs) for (const e of list) if (e.f) out.push({ name, ...e });
  return out.sort((a, b) => b.at - a.at).slice(0, 300);
}
