// ============================================================
//  Bring back old data: MERGES the OLD Upstash database (OLD_UPSTASH_URL /
//  OLD_UPSTASH_TOKEN) into the current one, then restarts so everything loads.
//  Creations (games, maps, videos, servers, messages, images) are combined; an old
//  account comes back only if its username is still free on the new site.
//  While it copies, the rest of the server is not allowed to write to the
//  database, so nothing half-new overwrites the old data being brought back.
// ============================================================
const OLD_URL = (process.env.OLD_UPSTASH_URL || '').replace(/\/+$/, '');
const OLD_TOKEN = process.env.OLD_UPSTASH_TOKEN || '';
const NEW_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const NEW_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const realFetch = globalThis.fetch.bind(globalThis);
const job = { running: false, done: false, copied: 0, failed: 0, total: 0, errors: [], startedAt: 0, finishedAt: 0, message: '' };

async function call(url, token, body, path = '') {
  const r = await realFetch(url + path, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok || (j && j.error)) throw new Error('HTTP ' + r.status + ' ' + String((j && j.error) || '').slice(0, 200));
  return j;
}
// The old data comes either from the old database (once it opens) or from an RDB file the owner uploaded
// (Upstash: Backups > Backup & Export > Download RDB). The file is read into memory and answers the same commands.
let fileSrc = null;
function fileCmd(c) {
  const [op, k] = c, e = fileSrc.get(k);
  switch (String(op).toUpperCase()) {
    case 'DBSIZE': return fileSrc.size;
    case 'SCAN': return ['0', [...fileSrc.keys()]];
    case 'TYPE': return e ? e.t : 'none';
    case 'GET': return e && e.t === 'string' ? e.v : null;
    case 'HGETALL': case 'LRANGE': case 'SMEMBERS': case 'ZRANGE': return e ? e.v : [];
    default: throw new Error('unsupported ' + op);
  }
}
const oldCmd = (c) => (fileSrc ? Promise.resolve(fileCmd(c)) : call(OLD_URL, OLD_TOKEN, c).then((j) => j.result));
const newPipe = (cmds) => call(NEW_URL, NEW_TOKEN, cmds, '/pipeline');

export function recoveryReady() { return !!(OLD_URL && OLD_TOKEN && NEW_URL && NEW_TOKEN && OLD_URL !== NEW_URL); }
export function recoveryStatus() { return { ready: recoveryReady(), sameDb: !!OLD_URL && OLD_URL === NEW_URL, ...job, errors: job.errors.slice(-8) }; }

// Can the old database be read yet? (It stays locked until its limit is lifted.)
export async function recoveryCheck() {
  if (!OLD_URL || !OLD_TOKEN) return { ok: false, message: 'Add OLD_UPSTASH_URL and OLD_UPSTASH_TOKEN in Render first.' };
  if (OLD_URL === NEW_URL) return { ok: false, message: 'The site is still using the old database. Point UPSTASH_REDIS_REST_URL and _TOKEN at the new one first.' };
  try { const n = await oldCmd(['DBSIZE']); return { ok: true, keys: n, message: 'The old database is open: ' + n + ' saved items are ready to bring back.' }; }
  catch (e) { return { ok: false, locked: true, message: 'The old database is still locked: ' + e.message }; }
}

// ---- merge rules -------------------------------------------------------------
// Nothing on the new site is lost: creations are combined, and an old account only comes
// back when its username is still free (a new account with the same name stays as it is).
const J = (x) => { try { return x ? JSON.parse(x) : null; } catch (e) { return null; } };
const addMissing = (to, from) => { let n = 0; if (from && typeof from === 'object') for (const k of Object.keys(from)) if (!(k in to)) { to[k] = from[k]; n++; } return n; };
const keyOf = (m) => (m && (m.id != null ? 'i' + m.id : 't' + (m.ts || m.at || m.t || '') + '|' + (m.text || m.body || m.msg || '') + '|' + (m.from || m.by || m.user || ''))) || JSON.stringify(m);
const whenOf = (m) => Number((m && (m.ts || m.at || m.t || m.time || m.createdAt)) || 0);
function unionList(nw, old, max, sort) {
  const a = Array.isArray(nw) ? nw.slice() : [], seen = new Set(a.map(keyOf)); let n = 0;
  for (const m of Array.isArray(old) ? old : []) { const k = keyOf(m); if (!seen.has(k)) { seen.add(k); a.push(m); n++; } }
  if (sort) a.sort((x, y) => whenOf(x) - whenOf(y));
  return { list: max ? (sort ? a.slice(-max) : a.slice(0, max)) : a, added: n };
}
function mergeMsgMap(nw, old, max) { let n = 0; for (const ch of Object.keys(old || {})) { const r = unionList(nw[ch], old[ch], max, true); nw[ch] = r.list; n += r.added; } return n; }

// Plans the merge of one key. Returns the commands that write the merged value (or none).
function planKey(k, type, oldV, newV, ctx) {
  const S = (v) => [['SET', k, typeof v === 'string' ? v : JSON.stringify(v)]];
  if (/^sh:sess:|^sh:selftest$|^sh:casino:(bak:|boot|before-restore)/.test(k)) return [];      // sessions and old snapshots stay behind
  if (/^sh:acct:/.test(k)) {                                                                     // accounts: only if the name is free
    const a = J(oldV); if (!a) return [];
    if (newV != null) {
      // The name was taken again on the new site: keep the new account, and set the old one aside so its
      // owner can claim it with their old password (old Scrolls, items, friends and creations come back then).
      const cur = J(newV);
      if (cur && cur.id === a.id) return [];                                                     // it already is this account
      ctx.stats.accountsKept++;
      return [['SET', 'sh:oldacct:' + String(a.username || k.slice(8)).toLowerCase(), JSON.stringify({ acct: a, at: Date.now() }), 'NX']];
    }
    ctx.restoredIds.add(a.id); ctx.stats.accountsBack++; return S(oldV);
  }
  if (k === 'sh:acctnames') { const n = J(newV) || [], o = J(oldV) || []; const lower = new Set(n.map((x) => String(x).toLowerCase())); for (const x of o) if (!lower.has(String(x).toLowerCase())) n.push(x); return S(n); }
  if (k === 'sh:cu' || k === 'sh:casino') return [];                                              // casino players are done separately
  if (k === 'sh:state') {
    const n = J(newV), o = J(oldV); if (!o) return []; if (!n) { ctx.stats.creations += (o.customGames || []).length; return S(oldV); }
    const r = unionList(n.customGames, o.customGames); n.customGames = r.list; ctx.stats.creations += r.added;
    n.bansByIp = n.bansByIp || {}; addMissing(n.bansByIp, o.bansByIp); n.chatOwners = n.chatOwners || {}; addMissing(n.chatOwners, o.chatOwners);
    n.notes = n.notes || {}; addMissing(n.notes, o.notes); n.audit = unionList(n.audit, o.audit, 400, true).list;
    return S(n);
  }
  if (k === 'sh:gamemaps') {
    const n = J(newV), o = J(oldV); if (!o) return []; if (!n) { ctx.stats.creations += Object.keys(o.maps || {}).length; return S(oldV); }
    { const a = (x) => Array.isArray(x) ? x : (x && typeof x === 'object' ? Object.values(x) : []); n.nameBans = [...new Set([...a(n.nameBans), ...a(o.nameBans)].filter((x) => typeof x === 'string'))]; }
    for (const f of ['maps', 'bans', 'elo', 'gstats', 'renames']) { n[f] = n[f] || {}; const c = addMissing(n[f], o[f]); if (f === 'maps') ctx.stats.creations += c; }
    n.logs = unionList(n.logs, o.logs, 150, true).list;
    return S(n);
  }
  if (k === 'sh:videos') {
    const n = J(newV) || { list: [], vbans: {} }, o = J(oldV); if (!o) return [];
    const r = unionList(n.list, o.list, 2000); n.list = r.list; ctx.stats.creations += r.added; n.vbans = n.vbans || {}; addMissing(n.vbans, o.vbans);
    return S(n);
  }
  if (k === 'sh:discord') {
    const n = J(newV), o = J(oldV); if (!o) return []; if (!n) { ctx.stats.creations += Object.keys(o.guilds || {}).length; return S(oldV); }
    n.guilds = n.guilds || {};
    for (const [id, og] of Object.entries(o.guilds || {})) {
      const ng = n.guilds[id];
      if (!ng) { n.guilds[id] = og; ctx.stats.creations++; continue; }
      ng.channels = unionList(ng.channels, og.channels).list;                                       // same server on both: add its old channels
      if (Array.isArray(ng.members) && Array.isArray(og.members)) ng.members = [...new Set([...ng.members, ...og.members].map((x) => (typeof x === 'string' ? x : JSON.stringify(x))))].map((x) => (x[0] === '{' ? J(x) : x));
    }
    n.messages = n.messages || {}; ctx.stats.messages += mergeMsgMap(n.messages, o.messages, 400);
    n.dms = n.dms || {}; for (const [id, d] of Object.entries(o.dms || {})) if (!n.dms[id] || Array.isArray(n.dms[id])) n.dms[id] = d;   // DM records (who is in it), not messages
    n.channelIndex = n.channelIndex || {}; addMissing(n.channelIndex, o.channelIndex);
    n.userGuilds = n.userGuilds || {}; for (const [u, ids] of Object.entries(o.userGuilds || {})) n.userGuilds[u] = [...new Set([...(n.userGuilds[u] || []), ...(ids || [])])];
    n.rev = n.rev || {}; addMissing(n.rev, o.rev); n.mutes = n.mutes || {}; addMissing(n.mutes, o.mutes);
    return S(n);
  }
  if (k === 'sh:chat') {
    const n = J(newV), o = J(oldV); if (!o) return []; if (!n) return S(oldV);
    n.channels = unionList(n.channels, o.channels).list; n.messages = n.messages || {}; ctx.stats.messages += mergeMsgMap(n.messages, o.messages, 300);
    n.announcements = unionList(n.announcements, o.announcements, 50, true).list;
    return S(n);
  }
  if (k === 'sh:dms') { const n = J(newV) || {}, o = J(oldV); if (!o) return []; ctx.stats.messages += mergeMsgMap(n, o, 0); return S(n); }
  if (k === 'sh:reports') { const o = J(oldV); if (!o) return []; return S(unionList(J(newV), o, 200, true).list); }
  if (k === 'sh:friends' || k === 'sh:blocked' || k === 'sh:dmreads' || k === 'sh:push') {
    const n = J(newV) || {}, o = J(oldV); if (!o || typeof o !== 'object' || Array.isArray(o)) return [];
    for (const id of Object.keys(o)) { if (!(id in n)) n[id] = o[id]; }
    return S(n);
  }
  // Uploaded images, server files and anything else: the old copy comes back only where the new site has nothing.
  if (newV != null) return [];
  if (/^sh:(img|dcf):/.test(k)) ctx.stats.files++;
  if (type === 'string') return S(oldV);
  if (type === 'hash' && oldV.length) return [['HSET', k, ...oldV]];
  if (type === 'list' && oldV.length) return [['RPUSH', k, ...oldV]];
  if (type === 'set' && oldV.length) return [['SADD', k, ...oldV]];
  if (type === 'zset' && oldV.length) { const a = []; for (let i = 0; i < oldV.length; i += 2) a.push(oldV[i + 1], oldV[i]); return [['ZADD', k, ...a]]; }
  return [];
}

async function readOld(k) {
  const type = await oldCmd(['TYPE', k]);
  const v = type === 'string' ? await oldCmd(['GET', k]) : type === 'hash' ? await oldCmd(['HGETALL', k]) : type === 'list' ? await oldCmd(['LRANGE', k, '0', '-1'])
    : type === 'set' ? await oldCmd(['SMEMBERS', k]) : type === 'zset' ? await oldCmd(['ZRANGE', k, '0', '-1', 'WITHSCORES']) : null;
  return { type, v };
}
async function readNew(k, type) {
  const op = type === 'string' ? ['GET', k] : type === 'hash' ? ['HGETALL', k] : type === 'list' ? ['LRANGE', k, '0', '-1'] : type === 'set' ? ['SMEMBERS', k] : type === 'zset' ? ['ZRANGE', k, '0', '-1'] : ['GET', k];
  const [x] = await newPipe([op]); if (x && x.error) throw new Error(x.error);
  const v = x ? x.result : null; return Array.isArray(v) && !v.length ? null : v;
}

// Merge from an uploaded RDB file instead of the old database.
export async function recoveryFromFile(buf) {
  if (job.running) return { ok: false, message: 'Already copying.' };
  if (!NEW_URL || !NEW_TOKEN) return { ok: false, message: 'The site has no database set up.' };
  const { parseRdb } = await import('./rdb.js');
  let parsed; try { parsed = parseRdb(buf); } catch (e) { return { ok: false, message: e.message }; }
  if (!parsed.keys.size) return { ok: false, message: 'That file has no saved data in it.' };
  fileSrc = parsed.keys;
  return recoveryRun({ fromFile: true });
}

export async function recoveryRun(opts = {}) {
  if (job.running) return { ok: false, message: 'Already copying.' };
  const chk = opts.fromFile ? { ok: true, keys: fileSrc.size } : await recoveryCheck(); if (!chk.ok) return chk;
  Object.assign(job, { running: true, done: false, copied: 0, failed: 0, total: chk.keys || 0, errors: [], startedAt: Date.now(), finishedAt: 0, message: 'Reading the old data…' });
  // Freeze every other write to the new database until the restart.
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith(NEW_URL)) return new Response(JSON.stringify({ result: null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    return realFetch(url, opts);
  };
  (async () => {
    const ctx = { clash: new Set(), restoredIds: new Set(), stats: { accountsBack: 0, accountsKept: 0, players: 0, creations: 0, messages: 0, files: 0 } };
    try {
      // 1. Read every old key. Accounts first, so we know whose casino profile comes back.
      const keys = []; let cursor = '0';
      do { const res = await oldCmd(['SCAN', cursor, 'COUNT', '500']); cursor = String(res[0]); keys.push(...(res[1] || [])); } while (cursor !== '0');
      keys.sort((a, b) => (/^sh:acct:/.test(b) ? 1 : 0) - (/^sh:acct:/.test(a) ? 1 : 0));
      job.total = keys.length; job.message = 'Merging ' + keys.length + ' saved items…';
      const oldCasino = { blob: null, cu: null };
      for (const k of keys) {
        try {
          const { type, v } = await readOld(k);
          if (k === 'sh:casino') { oldCasino.blob = v; job.copied++; continue; }
          if (k === 'sh:cu') { oldCasino.cu = v; job.copied++; continue; }
          const newV = await readNew(k, type);
          const cmds = planKey(k, type, v, newV, ctx);
          if (cmds.length) { const out = await newPipe(cmds); const bad = Array.isArray(out) ? out.find((x) => x && x.error) : null; if (bad) throw new Error(bad.error); }
          job.copied++;
        } catch (e) { job.failed++; job.errors.push(k + ': ' + e.message); }
      }
      // 2. Casino players: an old profile comes back when its account came back (or it was never an account),
      //    and only if the new site has no profile under that ID.
      const oldPlayers = {};
      const ob = J(oldCasino.blob); if (ob && ob.users) Object.assign(oldPlayers, ob.users);
      if (Array.isArray(oldCasino.cu)) for (let i = 0; i < oldCasino.cu.length; i += 2) { const u = J(oldCasino.cu[i + 1]); if (u) oldPlayers[oldCasino.cu[i]] = u; }
      const have = new Set(); const hk = await newPipe([['HKEYS', 'sh:cu']]); for (const id of (hk[0] && hk[0].result) || []) have.add(id);
      const put = [];
      // Every old profile comes back under its own (old) ID. Profiles whose account name was taken stay
      // unused until their owner claims the old account.
      for (const [id, u] of Object.entries(oldPlayers)) { if (have.has(id)) continue; put.push(id, JSON.stringify(u)); ctx.stats.players++; }
      for (let i = 0; i < put.length; i += 100) { const out = await newPipe([['HSET', 'sh:cu', ...put.slice(i, i + 100)]]); const bad = out.find((x) => x && x.error); if (bad) { job.errors.push('casino players: ' + bad.error); job.failed++; } }
      const st = ctx.stats;
      job.message = 'Done. ' + st.accountsBack + ' old accounts came back. ' + st.accountsKept + ' names were taken on the new site: those players can claim their old account with their old password when they sign in. Also ' +
        st.players + ' casino profiles, ' + st.creations + ' creations, ' + st.messages + ' messages and ' + st.files + ' files. Restarting to load them…' + (job.failed ? ' (' + job.failed + ' items failed)' : '');
      job.stats = st;
    } catch (e) { job.message = 'Stopped: ' + e.message; job.errors.push(e.message); }
    job.running = false; job.done = true; job.finishedAt = Date.now();
    console.log('recovery:', job.message);
    // Restart without the shutdown saves (they would write the in-memory data back over the merge).
    setTimeout(() => process.exit(0), 2500);
  })();
  return { ok: true, message: 'Merging started.' };
}
