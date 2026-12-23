// ============================================================
//  Database guard + meter + local copy. Imported first by server.js, it wraps fetch for
//  calls to the Upstash database so that:
//   • an item whose load failed can never be overwritten until it loads fine
//     (an empty copy must not replace real data),
//   • a SET with exactly the same value as last time is skipped,
//   • traffic is counted (the free plan has a monthly allowance),
//   • LOCAL COPY: everything read from or written to the database is also kept on this
//     server's disk (.data/kvmirror.json.gz, same format as an owner backup). If the database
//     stops answering (for example the free plan's bandwidth runs out), reads are answered from
//     the copy and writes are kept and sent later, so the site keeps running and nothing is lost.
//   • NEW DATABASE: when the server starts against a database holding far fewer keys than the
//     local copy (a brand-new, empty database), the copy is written into it first.
// ============================================================
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// A database chosen with tools/switch-database.bat (saved by dbswitch.js) wins over /etc/scrollhub.env.
// Set here, before any other file reads the settings.
try {
  const f = join(process.env.KV_MIRROR_DIR || join(dirname(fileURLToPath(import.meta.url)), '.data'), 'db.env');
  if (fs.existsSync(f)) {
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = line.match(/^(UPSTASH_REDIS_REST_URL|UPSTASH_REDIS_REST_TOKEN)=(.+)$/); if (m) process.env[m[1]] = m[2].trim(); }
    console.log('kvguard: using the database chosen with switch-database (.data/db.env)');
  }
} catch (e) { console.log('kvguard: could not read .data/db.env:', e.message); }
const URL0 = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const realFetch = globalThis.fetch.bind(globalThis);
const failedLoads = new Set();         // keys whose GET errored: writes to them are refused
const lastSet = new Map();             // key -> md5 of the value last written
const meter = { up: 0, down: 0, calls: 0, skipped: 0, refused: 0, since: Date.now(), day: new Date().toISOString().slice(0, 10), today: 0 };
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const ok = (result) => new Response(JSON.stringify({ result }), { status: 200, headers: { 'Content-Type': 'application/json' } });
const okPipe = (results) => new Response(JSON.stringify(results.map((result) => ({ result }))), { status: 200, headers: { 'Content-Type': 'application/json' } });

// ---------- this month's traffic (kept on disk, so a restart doesn't reset it) ----------
// Upstash's free plan stops the database when a month's traffic or commands run out. We count both here,
// close to how Upstash counts them (request + response bytes, one command per item in a pipeline).
const USAGE_DIR = process.env.KV_MIRROR_DIR || join(dirname(fileURLToPath(import.meta.url)), '.data');
const USAGE_FILE = join(USAGE_DIR, 'kvusage.json');
const monthKey = () => new Date().toISOString().slice(0, 7);
let usage = { month: monthKey(), bytes: 0, cmds: 0, days: {} }, usageDirty = false;
try { const u = JSON.parse(fs.readFileSync(USAGE_FILE, 'utf8')); if (u && u.month === usage.month) usage = { month: u.month, bytes: +u.bytes || 0, cmds: +u.cmds || 0, days: u.days || {} }; } catch (e) {}
function countUsage(bytes, cmds) {
  const mk = monthKey(); if (mk !== usage.month) usage = { month: mk, bytes: 0, cmds: 0, days: {} };
  const d = new Date().toISOString().slice(0, 10), dd = usage.days[d] || (usage.days[d] = [0, 0]);
  usage.bytes += bytes; usage.cmds += cmds; dd[0] += bytes; dd[1] += cmds; usageDirty = true;
}
function saveUsage() { if (!usageDirty) return; usageDirty = false; try { fs.mkdirSync(USAGE_DIR, { recursive: true }); fs.writeFileSync(USAGE_FILE + '.tmp', JSON.stringify(usage)); fs.renameSync(USAGE_FILE + '.tmp', USAGE_FILE); } catch (e) { usageDirty = true; } }
// limits: the free plan's monthly allowance unless set otherwise (owner panel or env)
let limits = { gb: +(process.env.KV_MONTHLY_LIMIT_GB || 10), cmds: +(process.env.KV_MONTHLY_LIMIT_CMDS || 500000) };
export function setKvLimits(o) { if (o && +o.gb > 0) limits.gb = +o.gb; if (o && +o.cmds > 0) limits.cmds = +o.cmds; }
export function kvUsage() {
  const now = new Date(), y = now.getUTCFullYear(), mo = now.getUTCMonth(), dim = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate(), day = now.getUTCDate() - 1 + (now.getUTCHours() * 60 + now.getUTCMinutes()) / 1440;
  const bpct = usage.bytes / (limits.gb * 1073741824) * 100, cpct = usage.cmds / limits.cmds * 100, pct = Math.max(bpct, cpct);
  const rate = day > 0.05 ? pct / day : 0;                     // % per day so far
  const runsOut = rate > 0 && pct < 100 ? Math.min(dim, day + (100 - pct) / rate) : null;
  return { month: usage.month, bytes: usage.bytes, cmds: usage.cmds, limitGB: limits.gb, limitCmds: limits.cmds, bytesPct: +bpct.toFixed(1), cmdsPct: +cpct.toFixed(1), pct: +pct.toFixed(1),
    projectedPct: +(rate * dim).toFixed(0), runsOutDay: runsOut ? Math.ceil(runsOut) : null, daysInMonth: dim, days: Object.entries(usage.days).sort().map(([d, v]) => ({ d, mb: +(v[0] / 1048576).toFixed(1), cmds: v[1] })) };
}

// ---------- the local copy ----------
const DIR = process.env.KV_MIRROR_DIR || join(dirname(fileURLToPath(import.meta.url)), '.data');
const FILE = join(DIR, 'kvmirror.json.gz');
const NOCOPY = (k) => /^sh:sess:/.test(k);          // logins stay in memory/database only
const mirror = new Map();                           // key -> { t: 'string'|'hash', v }
const pending = new Set();                          // keys changed while the database was not answering
let complete = false;                               // true once every key in the database is in the copy
let mDirty = false, dbDown = false, downSince = 0, lastFlushErr = '', seeded = '';
try {
  if (fs.existsSync(FILE)) {
    const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE)).toString('utf8'));
    for (const k in o.keys || {}) { const e = o.keys[k]; if (e && (e.t === 'string' || e.t === 'hash')) mirror.set(k, { t: e.t, v: e.v }); }
    for (const k of o.pending || []) pending.add(k);
    complete = !!o.complete;
    console.log('kvguard: local copy loaded,', mirror.size, 'keys' + (pending.size ? ', ' + pending.size + ' waiting to be sent' : ''));
  }
} catch (e) { console.log('kvguard: local copy unreadable:', e.message); }

function snapshot(withPending) {
  const out = { kind: 'scrollhub-full-backup', version: 1, source: 'local-copy', at: new Date().toISOString(), count: 0, keys: {} };
  for (const [k, e] of mirror) { if (/^sh:casino:(bak:|boot|before-restore)/.test(k)) continue; out.keys[k] = { t: e.t, v: e.v, ttl: 0 }; out.count++; }
  if (withPending) { out.pending = [...pending]; out.complete = complete; }
  return out;
}
function flushMirror() {
  if (!mDirty) return; mDirty = false;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, zlib.gzipSync(Buffer.from(JSON.stringify(snapshot(true)))));
    fs.renameSync(tmp, FILE); lastFlushErr = '';
  } catch (e) { mDirty = true; lastFlushErr = e.message; }
}
const hashToFlat = (o) => Object.entries(o).flat();
const flatToHash = (a) => { const o = {}; for (let i = 0; i + 1 < (a || []).length; i += 2) o[a[i]] = a[i + 1]; return o; };

function noteWrite(c) {                              // c: one command as an array
  const op = String(c[0] || '').toUpperCase(), k = String(c[1] || '');
  if (!k || NOCOPY(k)) return false;
  if (op === 'SET') { mirror.set(k, { t: 'string', v: String(c[2]) }); }
  else if (op === 'DEL') { for (const x of c.slice(1)) mirror.delete(String(x)); }
  else if (op === 'HSET' || op === 'HMSET') { const e = mirror.get(k); const h = e && e.t === 'hash' ? flatToHash(e.v) : {}; for (let i = 2; i + 1 < c.length; i += 2) h[c[i]] = String(c[i + 1]); mirror.set(k, { t: 'hash', v: hashToFlat(h) }); }
  else if (op === 'HDEL') { const e = mirror.get(k); if (e && e.t === 'hash') { const h = flatToHash(e.v); for (const f of c.slice(2)) delete h[f]; mirror.set(k, { t: 'hash', v: hashToFlat(h) }); } }
  else return false;
  mDirty = true; return true;
}
function noteRead(c, result) {
  const op = String(c[0] || '').toUpperCase(), k = String(c[1] || '');
  if (op === 'GET' && k && !NOCOPY(k)) { if (typeof result === 'string') { if (!pending.has(k)) { const e = mirror.get(k); if (!e || e.v !== result) { mirror.set(k, { t: 'string', v: result }); mDirty = true; } } } }
  else if (op === 'MGET' && Array.isArray(result)) c.slice(1).forEach((key, i) => { key = String(key); if (typeof result[i] === 'string' && !NOCOPY(key) && !pending.has(key)) { const e = mirror.get(key); if (!e || e.v !== result[i]) { mirror.set(key, { t: 'string', v: result[i] }); mDirty = true; } } });
  else if (op === 'HGETALL' && k && Array.isArray(result) && result.length && !pending.has(k)) { mirror.set(k, { t: 'hash', v: result }); mDirty = true; }
}
const READS = new Set(['GET', 'MGET', 'HGET', 'HGETALL', 'EXISTS', 'TYPE', 'SCAN', 'DBSIZE', 'HKEYS', 'HLEN']);
function answerFromCopy(c) {                         // -> { result } or null when the copy can't answer
  const op = String(c[0] || '').toUpperCase(), k = String(c[1] || '');
  const e = mirror.get(k);
  switch (op) {
    case 'GET': return e ? { result: e.t === 'string' ? e.v : null } : complete ? { result: null } : null;
    case 'MGET': if (!complete && c.slice(1).some((x) => !mirror.has(String(x)))) return null; return { result: c.slice(1).map((x) => { const m = mirror.get(String(x)); return m && m.t === 'string' ? m.v : null; }) };
    case 'HGETALL': return e ? { result: e.t === 'hash' ? e.v : [] } : complete ? { result: [] } : null;
    case 'HGET': return e ? { result: e.t === 'hash' ? (flatToHash(e.v)[c[2]] ?? null) : null } : complete ? { result: null } : null;
    case 'HKEYS': return e ? { result: e.t === 'hash' ? Object.keys(flatToHash(e.v)) : [] } : null;
    case 'HLEN': return e ? { result: e.t === 'hash' ? Object.keys(flatToHash(e.v)).length : 0 } : null;
    case 'EXISTS': if (!complete) return null; return { result: c.slice(1).filter((x) => mirror.has(String(x))).length };
    case 'TYPE': if (!e && !complete) return null; return { result: e ? e.t : 'none' };
    case 'DBSIZE': if (!complete) return null; return { result: mirror.size };
    case 'SCAN': {
      if (!complete) return null;
      const mi = c.findIndex((x) => String(x).toUpperCase() === 'MATCH'); const pat = mi > 0 ? String(c[mi + 1]) : '*';
      const re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      return { result: ['0', [...mirror.keys()].filter((x) => re.test(x))] };
    }
  }
  return null;
}
function markDown(why) { if (!dbDown) { dbDown = true; downSince = Date.now(); console.log('kvguard: database not answering (' + String(why).slice(0, 120) + ') - running from the local copy'); } }
function markUp() { if (dbDown) { dbDown = false; console.log('kvguard: database answering again'); } }

// Sends everything that changed while the database was not answering, in small batches.
let syncing = false;
async function sendPending() {
  if (syncing || !pending.size || !URL0) return; syncing = true;
  try {
    const keys = [...pending];
    for (let i = 0; i < keys.length; i += 25) {
      const part = keys.slice(i, i + 25), cmds = [];
      for (const k of part) { const e = mirror.get(k); if (!e) cmds.push(['DEL', k]); else if (e.t === 'string') cmds.push(['SET', k, e.v]); else { cmds.push(['DEL', k]); if (e.v.length) cmds.push(['HSET', k, ...e.v]); } }
      const r = await realFetch(URL0 + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !Array.isArray(j) || j.some((x) => x && x.error)) { markDown((j && j.error) || r.status); return; }
      meter.calls++; meter.up += JSON.stringify(cmds).length; countUsage(JSON.stringify(cmds).length + 50 * cmds.length, cmds.length);
      for (const k of part) { pending.delete(k); lastSet.delete(k); }
      mDirty = true; markUp();
    }
    console.log('kvguard: changes made while the database was down have been saved to it');
  } catch (e) { markDown(e.message); } finally { syncing = false; }
}


// Once after start: copy every key the local copy doesn't have yet (the first time that's everything,
// about the size of one backup; after that only what's new). Then the copy can answer "not there" too.
async function completeCopy() {
  if (complete || dbDown) return;
  const call = async (cmds) => {
    const r = await realFetch(URL0 + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmds) });
    const t = await r.text(); meter.calls++; meter.up += 200; meter.down += t.length; meter.today += t.length; countUsage(t.length + 200, cmds.length);
    const j = JSON.parse(t); if (!r.ok || !Array.isArray(j)) throw new Error('database ' + r.status); return j.map((x) => { if (x && x.error) throw new Error(x.error); return x.result; });
  };
  try {
    const missing = []; let cursor = '0';
    do { const [res] = await call([['SCAN', cursor, 'COUNT', '1000']]); cursor = String(res[0]); for (const k of res[1] || []) if (!NOCOPY(k) && !mirror.has(k)) missing.push(k); } while (cursor !== '0');
    for (let i = 0; i < missing.length; i += 50) {
      const part = missing.slice(i, i + 50);
      const types = await call(part.map((k) => ['TYPE', k]));
      const reads = part.map((k, n) => (types[n] === 'string' ? ['GET', k] : types[n] === 'hash' ? ['HGETALL', k] : null));
      const want = reads.map((c, n) => (c ? n : -1)).filter((n) => n >= 0);
      if (!want.length) continue;
      const vals = await call(want.map((n) => reads[n]));
      want.forEach((n, j) => { const k = part[n]; if (mirror.has(k) || pending.has(k)) return; if (types[n] === 'string' && typeof vals[j] === 'string') mirror.set(k, { t: 'string', v: vals[j] }); else if (types[n] === 'hash' && Array.isArray(vals[j])) mirror.set(k, { t: 'hash', v: vals[j] }); });
    }
    complete = true; mDirty = true; flushMirror();
    console.log('kvguard: local copy complete,', mirror.size, 'keys (' + missing.length + ' new)');
  } catch (e) { console.log('kvguard: could not complete the local copy yet:', e.message); setTimeout(completeCopy, 10 * 60000).unref(); }
}

export const kvMeter = () => ({ ...meter, failedLoads: [...failedLoads].slice(0, 20), copy: { keys: mirror.size, complete, waiting: pending.size, databaseDown: dbDown, downSince, file: FILE, lastSaveError: lastFlushErr, seeded } });
export const kvCopySnapshot = () => snapshot(false);
export const kvCopyGz = () => zlib.gzipSync(Buffer.from(JSON.stringify(snapshot(false))));

if (URL0) {
  // A brand-new database: fill it from the local copy before anything else loads.
  if (mirror.size) {
    try {
      const r = await realFetch(URL0, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(['DBSIZE']), signal: AbortSignal.timeout(8000) });
      const j = await r.json().catch(() => null);
      if (r.ok && j && typeof j.result === 'number' && j.result < mirror.size * 0.5) {
        console.log('kvguard: database has', j.result, 'keys, local copy has', mirror.size, '- writing the local copy into it');
        for (const k of mirror.keys()) pending.add(k);
        await sendPending();
        seeded = new Date().toISOString() + ' (' + mirror.size + ' keys)';
      }
    } catch (e) { console.log('kvguard: could not check the database size:', e.message); }
  }

  globalThis.fetch = async function (url, opts) {
    const u = String(url && url.url ? url.url : url);
    if (!u.startsWith(URL0)) return realFetch(url, opts);
    let cmd = null; const body = opts && typeof opts.body === 'string' ? opts.body : '';
    try { cmd = JSON.parse(body); } catch (e) {}
    const single = Array.isArray(cmd) && typeof cmd[0] === 'string';
    const pipe = Array.isArray(cmd) && Array.isArray(cmd[0]);
    const cmds = single ? [cmd] : pipe ? cmd : [];
    const op = single ? String(cmd[0]).toUpperCase() : '', key = single ? String(cmd[1] || '') : '';
    if (single && op === 'SET' && key) {
      if (failedLoads.has(key) && !mirror.has(key)) { meter.refused++; throw new Error('kv refused: ' + key + ' did not load, not overwriting it'); }
      const h = md5(String(cmd[2])); if (lastSet.get(key) === h && cmd.length === 3) { meter.skipped++; return ok('OK'); }
      cmd._h = h;
    }
    const writes = cmds.filter((c) => noteWrite(c));
    const allReads = cmds.length && cmds.every((c) => READS.has(String(c[0] || '').toUpperCase()));
    // While the database is down, don't wait on it: answer reads from the copy, keep writes for later.
    if (dbDown && Date.now() - downSince > 1000) {
      if (allReads) { const a = cmds.map(answerFromCopy); if (a.every(Boolean)) return single ? ok(a[0].result) : okPipe(a.map((x) => x.result)); }
      else if (writes.length === cmds.length) { for (const c of writes) for (const k of (String(c[0]).toUpperCase() === 'DEL' ? c.slice(1) : [c[1]])) pending.add(String(k)); mDirty = true; return single ? ok(op === 'DEL' ? 1 : 'OK') : okPipe(cmds.map(() => 'OK')); }
    }
    const d = new Date().toISOString().slice(0, 10); if (d !== meter.day) { meter.day = d; meter.today = 0; }
    meter.calls++; meter.up += body.length; meter.today += body.length; countUsage(body.length, Math.max(1, cmds.length));
    let r, text = '', j = null, netErr = null;
    try { r = await realFetch(url, opts); text = await r.text(); meter.down += text.length; meter.today += text.length; countUsage(text.length, 0); try { j = JSON.parse(text); } catch (e) {} } catch (e) { netErr = e; }
    const bad = netErr || !r.ok || (j && !Array.isArray(j) && j.error) || (Array.isArray(j) && j.some((x) => x && x.error));
    if (bad) {
      const why = netErr ? netErr.message : ((j && j.error) || r.status);
      const outage = netErr || (r && (r.status >= 500 || r.status === 403 || r.status === 429)) || /limit|suspend|quota|max/i.test(String(why));
      if (outage) {
        markDown(why);
        if (allReads) { const a = cmds.map(answerFromCopy); if (a.every(Boolean)) return single ? ok(a[0].result) : okPipe(a.map((x) => x.result)); }
        else if (writes.length === cmds.length) { for (const c of writes) for (const k of (String(c[0]).toUpperCase() === 'DEL' ? c.slice(1) : [c[1]])) pending.add(String(k)); mDirty = true; return single ? ok(op === 'DEL' ? 1 : 'OK') : okPipe(cmds.map(() => 'OK')); }
      }
      if (single && op === 'GET' && key && !mirror.has(key)) failedLoads.add(key);
      if (netErr) throw netErr;
      return new Response(text, { status: r.status, headers: { 'Content-Type': 'application/json' } });
    }
    markUp();
    if (single) { noteRead(cmd, j && j.result); if (op === 'GET' && key) failedLoads.delete(key); }
    else if (pipe && Array.isArray(j)) cmds.forEach((c, i) => noteRead(c, j[i] && j[i].result));
    if (single && op === 'SET' && key && cmd._h) lastSet.set(key, cmd._h);
    if (single && op === 'DEL' && key) lastSet.delete(key);
    if (pending.size) setTimeout(sendPending, 10);
    return new Response(text, { status: r.status, headers: { 'Content-Type': 'application/json' } });
  };
  setTimeout(completeCopy, 45000).unref();
  setInterval(flushMirror, 30000).unref();
  setInterval(saveUsage, 60000).unref();
  setInterval(() => { if (dbDown && pending.size) sendPending(); else if (dbDown) realFetch(URL0, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: '["PING"]' }).then((r) => { if (r.ok) markUp(); }).catch(() => {}); }, 60000).unref();
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { try { mDirty = true; flushMirror(); saveUsage(); } catch (e) {} });
  process.on('exit', () => { try { if (mDirty) flushMirror(); } catch (e) {} });
}
