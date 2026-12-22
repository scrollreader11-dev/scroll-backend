// ============================================================
//  Full-site backups: every account, Scroll, item, outfit, message and setting.
//   • dumpAll(): reads everything from the database into one object
//   • the owner downloads it as a .json.gz file (owner panel → Backups)
//   • restoreAll(): writes a backup file back into the database, then restarts
//   • optional: a daily copy to a PRIVATE GitHub repo
//       GITHUB_BACKUP_REPO  = owner/name of a private repo (e.g. scrollreader11-dev/scrollhub-backups)
//       GITHUB_BACKUP_TOKEN = a fine-grained token with Contents: read and write on that repo only
// ============================================================
import zlib from 'node:zlib';
import { kvCopyGz } from './kvguard.js';

const URL0 = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const GH_REPO = (process.env.GITHUB_BACKUP_REPO || '').trim();
const GH_TOKEN = (process.env.GITHUB_BACKUP_TOKEN || '').trim();
const SKIP = (k) => /^sh:sess:/.test(k) || /^sh:casino:(bak:|boot|before-restore)/.test(k);
const state = { lastGit: null, lastGitError: '', restoring: false, restoreMsg: '' };

async function db(cmds) {
  const r = await fetch(URL0 + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j)) throw new Error('database ' + r.status + ' ' + ((j && j.error) || ''));
  return j.map((x) => { if (x && x.error) throw new Error(x.error); return x.result; });
}

export async function dumpAll() {
  if (!URL0) throw new Error('No database set up.');
  const keys = []; let cursor = '0';
  do { const [res] = await db([['SCAN', cursor, 'COUNT', '500']]); cursor = String(res[0]); for (const k of res[1] || []) if (!SKIP(k)) keys.push(k); } while (cursor !== '0');
  const out = { kind: 'scrollhub-full-backup', version: 1, at: new Date().toISOString(), count: 0, keys: {} };
  for (let i = 0; i < keys.length; i += 100) {
    const part = keys.slice(i, i + 100);
    const meta = await db(part.flatMap((k) => [['TYPE', k], ['PTTL', k]]));
    const reads = part.map((k, n) => { const t = meta[n * 2]; return t === 'string' ? ['GET', k] : t === 'hash' ? ['HGETALL', k] : t === 'list' ? ['LRANGE', k, '0', '-1'] : t === 'set' ? ['SMEMBERS', k] : t === 'zset' ? ['ZRANGE', k, '0', '-1', 'WITHSCORES'] : ['TYPE', k]; });
    const vals = await db(reads);
    part.forEach((k, n) => { const t = meta[n * 2]; if (!['string', 'hash', 'list', 'set', 'zset'].includes(t)) return; out.keys[k] = { t, v: vals[n], ttl: meta[n * 2 + 1] > 0 ? meta[n * 2 + 1] : 0 }; out.count++; });
  }
  return out;
}
// If the database isn't answering (plan limit reached, outage), the download is the server's local copy instead.
export async function dumpGz() { try { return zlib.gzipSync(Buffer.from(JSON.stringify(await dumpAll()))); } catch (e) { const gz = kvCopyGz(); if (gz.length > 40) return gz; throw e; } }

export async function parseBackup(buf) {
  // The .rdb file Upstash exports (Backups > Backup & Export) works too: it's read into the same shape.
  let raw = buf; try { if (buf[0] === 0x1f && buf[1] === 0x8b) raw = zlib.gunzipSync(buf); } catch (e) {}
  if (raw.slice(0, 5).toString('latin1') === 'REDIS') {
    const { parseRdb } = await import('./rdb.js');
    const p = parseRdb(raw), o = { kind: 'scrollhub-full-backup', version: 1, source: 'upstash-rdb', at: new Date().toISOString(), count: 0, keys: {} };
    for (const [k, e] of p.keys) { if (SKIP(k)) continue; o.keys[k] = { t: e.t, v: e.v, ttl: 0 }; o.count++; }
    if (!o.count) throw new Error('That file has no saved data in it.');
    return o;
  }
  const o = JSON.parse(raw.toString('utf8'));
  if (!o || o.kind !== 'scrollhub-full-backup' || !o.keys) throw new Error('That is not a ScrollHub backup file.');
  return o;
}

// Writes a backup into the database (replacing what is there), then restarts so everything loads from it.
export async function restoreAll(o) {
  if (state.restoring) return { error: 'busy', message: 'A restore is already running.' };
  state.restoring = true; state.restoreMsg = 'Restoring…';
  // Nothing else may write while this runs (the old in-memory data must not overwrite the restore).
  const real = globalThis.fetch;
  const mine = (cmds) => real(URL0 + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) }).then((r) => r.json());
  globalThis.fetch = async (url, opts) => (String(url).startsWith(URL0) ? new Response(JSON.stringify({ result: null }), { status: 200, headers: { 'Content-Type': 'application/json' } }) : real(url, opts));
  let done = 0, failed = 0;
  const entries = Object.entries(o.keys);
  for (let i = 0; i < entries.length; i += 50) {
    const cmds = [];
    for (const [k, e] of entries.slice(i, i + 50)) {
      cmds.push(['DEL', k]);
      const v = e.v;
      if (e.t === 'string' && v != null) cmds.push(['SET', k, String(v)]);
      else if (e.t === 'hash' && v && v.length) cmds.push(['HSET', k, ...v.map(String)]);
      else if (e.t === 'list' && v && v.length) cmds.push(['RPUSH', k, ...v.map(String)]);
      else if (e.t === 'set' && v && v.length) cmds.push(['SADD', k, ...v.map(String)]);
      else if (e.t === 'zset' && v && v.length) { const a = []; for (let j = 0; j < v.length; j += 2) a.push(String(v[j + 1]), String(v[j])); cmds.push(['ZADD', k, ...a]); }
      if (e.ttl > 0) cmds.push(['PEXPIRE', k, String(e.ttl)]);
    }
    try { const r = await mine(cmds); if (!Array.isArray(r) || r.some((x) => x && x.error)) failed += 50; else done += Math.min(50, entries.length - i); } catch (err) { failed += 50; }
  }
  state.restoreMsg = 'Restored ' + done + ' items' + (failed ? ' (' + failed + ' failed)' : '') + '. Restarting…';
  console.log('backup:', state.restoreMsg);
  setTimeout(() => process.exit(0), 2000);   // straight exit: no shutdown saves over the restored data
  return { ok: true, restored: done, failed };
}

// ---- daily copy to a private GitHub repo
const gh = (path, opts = {}) => fetch('https://api.github.com/repos/' + GH_REPO + path, { ...opts, headers: { Authorization: 'Bearer ' + GH_TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'scrollhub-backup', ...(opts.headers || {}) } });
export function gitReady() { return !!(GH_REPO && GH_TOKEN); }
export async function gitBackupNow() {
  if (!gitReady()) return { error: 'not-set', message: 'Add GITHUB_BACKUP_REPO and GITHUB_BACKUP_TOKEN in Render first.' };
  try {
    const info = await (await gh('')).json();
    if (!info || info.private !== true) throw new Error(info && info.message ? info.message : 'That repo is public. Backups hold passwords and messages, so they only go to a PRIVATE repo.');
    const buf = await dumpGz(), name = 'backups/scrollhub-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json.gz';
    const put = await gh('/contents/' + name, { method: 'PUT', body: JSON.stringify({ message: 'Backup ' + new Date().toISOString(), content: buf.toString('base64') }) });
    if (!put.ok) throw new Error('GitHub said ' + put.status + ' ' + ((await put.json().catch(() => ({}))).message || ''));
    // keep the newest 30
    const list = await (await gh('/contents/backups')).json().catch(() => []);
    if (Array.isArray(list)) { const old = list.filter((f) => /\.json\.gz$/.test(f.name)).sort((a, b) => (a.name < b.name ? 1 : -1)).slice(30); for (const f of old) await gh('/contents/' + f.path, { method: 'DELETE', body: JSON.stringify({ message: 'Remove old backup', sha: f.sha }) }).catch(() => {}); }
    state.lastGit = { at: new Date().toISOString(), name, kb: Math.round(buf.length / 1024) }; state.lastGitError = '';
    return { ok: true, ...state.lastGit };
  } catch (e) { state.lastGitError = e.message; return { error: 'failed', message: e.message }; }
}
export async function gitList() {
  if (!gitReady()) return [];
  const list = await (await gh('/contents/backups')).json().catch(() => []);
  return Array.isArray(list) ? list.filter((f) => /\.json\.gz$/.test(f.name)).sort((a, b) => (a.name < b.name ? 1 : -1)).map((f) => ({ name: f.name, path: f.path, kb: Math.round(f.size / 1024) })) : [];
}
export async function gitFetch(path) {
  const r = await gh('/contents/' + path, { headers: { Accept: 'application/vnd.github.raw' } });
  if (!r.ok) throw new Error('GitHub said ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
export function backupState() { return { git: gitReady(), repo: GH_REPO, ...state }; }
// Once a day (checked hourly). The first run waits 10 minutes after a start so deploys don't each make one.
if (gitReady() && URL0) {
  let last = 0;
  setTimeout(function tick() { if (Date.now() - last > 23 * 3600 * 1000) { last = Date.now(); gitBackupNow().then((r) => console.log('backup: daily GitHub copy', r.ok ? r.name : r.message)); } setTimeout(tick, 3600 * 1000).unref(); }, 10 * 60 * 1000).unref();
}
