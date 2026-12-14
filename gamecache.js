// Game file cache on disk + game doctor.
//
// Every game file the server fetches from another host is saved to disk the
// first time it loads, so after that the game is served as a plain static file
// from this server, even if the original host goes down, rate-limits us, or
// blocks our server. The game doctor walks the whole catalog in the background,
// loads each game's start page (and the first files it needs) through this
// server, which both fills the disk cache and finds games that are broken, so
// broken ones can be hidden from the Games tab until they work again.

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { join } from 'node:path';

const DIR = process.env.GAME_CACHE_DIR || join(process.cwd(), '.data', 'gcache');
let MAX_BYTES = (Number(process.env.GAME_CACHE_GB) || 6) * 1e9;
// Never fill the disk: always leave KEEP_FREE bytes for updates, logs and saves.
const KEEP_FREE = 2.5e9;
let lastDiskCheck = 0, diskLow = false;
async function checkDisk() {
  if (Date.now() - lastDiskCheck < 30000) return diskLow;
  lastDiskCheck = Date.now();
  try { const st = await fsp.statfs(DIR); const free = st.bavail * st.bsize;
    diskLow = free < KEEP_FREE;
    if (diskLow) { MAX_BYTES = Math.max(2e8, total - (KEEP_FREE - free) - 2e8); evict(); }
  } catch (e) {}
  return diskLow;
}
const MAX_ITEM = 90 * 1024 * 1024;
const index = new Map(); // name -> { size, at }
let total = 0, ready = false;

const nameOf = (key) => createHash('sha1').update(key).digest('hex');

export async function gcInit() {
  try {
    await fsp.mkdir(DIR, { recursive: true });
    for (const f of await fsp.readdir(DIR)) {
      if (!f.endsWith('.bin')) continue;
      try { const st = await fsp.stat(join(DIR, f)); index.set(f.slice(0, -4), { size: st.size, at: st.mtimeMs }); total += st.size; } catch (e) {}
    }
  } catch (e) { console.warn('game cache: disabled (' + (e && e.message) + ')'); return; }
  ready = true; lastDiskCheck = 0; await checkDisk();
  console.log('game cache: ' + index.size + ' files, ' + Math.round(total / 1e6) + ' MB in ' + DIR);
}

export async function gcGet(key) {
  if (!ready) return null;
  const n = nameOf(key), e = index.get(n); if (!e) return null;
  try {
    const meta = JSON.parse(await fsp.readFile(join(DIR, n + '.json'), 'utf8'));
    const body = await fsp.readFile(join(DIR, n + '.bin'));
    if (Date.now() - e.at > 6 * 3600e3) { e.at = Date.now(); fsp.utimes(join(DIR, n + '.bin'), new Date(), new Date()).catch(() => {}); }
    return { status: 200, ctype: meta.ctype || 'application/octet-stream', body };
  } catch (err) { index.delete(n); total -= e.size; return null; }
}

export function gcHas(key) { return ready && index.has(nameOf(key)); }

export async function gcPut(key, ctype, body) {
  if (!ready || !body || !body.length || body.length > MAX_ITEM) return;
  const n = nameOf(key);
  if (index.has(n)) return;
  if (await checkDisk()) return;
  try {
    const tmp = join(DIR, n + '.tmp' + process.pid);
    await fsp.writeFile(join(DIR, n + '.json'), JSON.stringify({ key, ctype, at: Date.now() }));
    await fsp.writeFile(tmp, body);
    await fsp.rename(tmp, join(DIR, n + '.bin'));
    index.set(n, { size: body.length, at: Date.now() }); total += body.length;
    if (total > MAX_BYTES) evict();
  } catch (e) {}
}

function evict() {
  const all = [...index.entries()].sort((a, b) => a[1].at - b[1].at);
  for (const [n, e] of all) {
    if (total <= MAX_BYTES * 0.9) break;
    index.delete(n); total -= e.size;
    fs.unlink(join(DIR, n + '.bin'), () => {}); fs.unlink(join(DIR, n + '.json'), () => {});
  }
}

export function gcStats() { return { files: index.size, mb: Math.round(total / 1e6), maxMb: Math.round(MAX_BYTES / 1e6) }; }

// Is this response really a game file, or a "checking your browser" wall / error page dressed as 200?
export function looksBlocked(status, ctype, bodyStart) {
  if (status !== 200) return true;
  if (/text\/html/i.test(ctype || '')) {
    const s = String(bodyStart || '').slice(0, 4000);
    // a real bot-check wall (not the small Cloudflare script some game pages just include)
    if (/<title>\s*Just a moment\.\.\.|_cf_chl_opt|cf-chl-widget|Attention Required! \| Cloudflare|DDoS protection by/i.test(s)) return true;
  }
  return false;
}

// ---------------- game doctor ----------------
const HEALTH_FILE = join(process.cwd(), '.data', 'gamehealth.json');
let health = {}; // entryUrl -> { ok, fails, why, at, ms }
try { health = JSON.parse(fs.readFileSync(HEALTH_FILE, 'utf8')) || {}; } catch (e) {}
let running = false, progress = { done: 0, total: 0, started: 0, finished: 0 };

export function entryOf(url) {
  const m = /^\/(?:iframe|gadget|extframe)\.html\?url=(.+)$/.exec(url || '');
  let u = m ? m[1] : url || '';
  try { if (m && /%2F|%3A/i.test(u)) u = decodeURIComponent(u); } catch (e) {}
  if (u.startsWith('/embed.html#')) u = u.slice(12);
  return u;
}

// Hidden only after failing twice in a row, so a hiccup doesn't hide a game.
export function isBroken(url) { const h = health[entryOf(url)]; return !!(h && !h.ok && h.fails >= 2); }

export function healthReport() {
  const rows = Object.entries(health);
  const bad = rows.filter(([, h]) => !h.ok && h.fails >= 2).map(([u, h]) => ({ url: u, why: h.why, at: h.at }));
  return { checked: rows.length, ok: rows.filter(([, h]) => h.ok).length, hidden: bad.length, running, progress, cache: gcStats(), broken: bad.slice(0, 400) };
}

function saveHealth() { fsp.writeFile(HEALTH_FILE, JSON.stringify(health)).catch(() => {}); }

// fetchVia(url) must load the URL the way a player's browser would get it from this server.
async function checkOne(entry, fetchVia) {
  const t0 = Date.now();
  let why = '';
  try {
    const r = await fetchVia(entry, 30000);
    if (!r) why = 'no answer';
    else if (r.status !== 200) why = 'HTTP ' + r.status;
    else {
      const ctype = r.ctype || '', txt = /html|javascript|json|text/.test(ctype) ? r.body.toString('utf8') : '';
      if (looksBlocked(r.status, ctype, txt)) why = 'blocked by the game host';
      else if (r.body.length < 120) why = 'empty page';
      else if (/html/.test(ctype)) {
        // load the first few files the page needs; most broken games fail here
        const refs = [], re = /(?:src|href)\s*=\s*["']([^"'#?]+\.(?:js|wasm|data|unityweb|json|swf|css)(?:\?[^"']*)?)["']/gi;
        let m; while ((m = re.exec(txt)) && refs.length < 5) refs.push(m[1]);
        // pages with <base href> load their files from there, so resolve against it
        const bm = /<base\s[^>]*href\s*=\s*["']([^"']+)["']/i.exec(txt);
        const baseUrl = bm ? new URL(bm[1], entry.startsWith('http') ? entry : 'http://local' + entry).href : null;
        let bad = 0, tried = 0;
        for (const ref of refs) {
          if (/^(?:https?:)?\/\/(?:www\.googletagmanager|pagead2|www\.google-analytics|cdn\.jsdelivr|fonts\.googleapis|cdnjs|unpkg)/i.test(ref)) continue;
          if (/storage\/ruffle\/|storage\/js\/cloak|^\/js\/main\.js|sitelock|gamepog|whatbrowser/i.test(ref)) continue; // extras from the site the game was copied from; games run without them
          let abs; try { const uu = new URL(ref, baseUrl || (entry.startsWith('http') ? entry : 'http://local' + entry)); abs = uu.origin === 'http://local' ? uu.pathname + uu.search : uu.href; } catch (e) { continue; }
          tried++;
          const a = await fetchVia(abs, 30000);
          if (!a || a.status !== 200 || looksBlocked(a.status, a.ctype, a.body && /html/.test(a.ctype || '') ? a.body.toString('utf8') : '')) bad++;
        }
        if (tried && bad / tried > 0.5) why = bad + ' of ' + tried + ' game files would not load';
      }
    }
  } catch (e) { why = (e && e.name === 'AbortError') ? 'timed out' : 'error: ' + (e && e.message || e); }
  const prev = health[entry] || {};
  health[entry] = why ? { ok: false, fails: (prev.ok === false ? prev.fails || 1 : 0) + 1, why, at: Date.now(), ms: Date.now() - t0 } : { ok: true, fails: 0, at: Date.now(), ms: Date.now() - t0 };
  return !why;
}

export async function runDoctor(games, fetchVia, opts = {}) {
  if (running) return;
  running = true;
  const list = [...new Set(games.map((g) => entryOf(g.url)).filter((u) => u && (u.startsWith('/') || /^https?:\/\//.test(u))))];
  progress = { done: 0, total: list.length, started: Date.now(), finished: 0 };
  const conc = opts.concurrency || 3;
  let i = 0;
  const worker = async () => {
    while (i < list.length) {
      const u = list[i++];
      await checkOne(u, fetchVia);
      progress.done++;
      if (progress.done % 50 === 0) saveHealth();
      await new Promise((r) => setTimeout(r, opts.gap || 150));
    }
  };
  try { await Promise.all(Array.from({ length: conc }, worker)); }
  finally {
    running = false; progress.finished = Date.now(); saveHealth();
    const rep = healthReport();
    console.log('game doctor: ' + rep.ok + ' ok, ' + rep.hidden + ' hidden of ' + rep.checked + ' checked; cache ' + rep.cache.files + ' files');
    if (opts.onDone) opts.onDone(rep);
  }
}

// If nearly every game fails at once, the problem is this server's network, not the games: hide nothing.
export function healthTrusted() {
  const rows = Object.values(health); if (rows.length < 50) return true;
  const bad = rows.filter((h) => !h.ok && h.fails >= 2).length;
  return bad / rows.length < 0.9;
}
