// ============================================================
//  Bring back old data: copies every key from the OLD Upstash database
//  (OLD_UPSTASH_URL / OLD_UPSTASH_TOKEN) into the current one, then restarts
//  the server so everything loads from the copied data.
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
const oldCmd = (c) => call(OLD_URL, OLD_TOKEN, c).then((j) => j.result);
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

export async function recoveryRun() {
  if (job.running) return { ok: false, message: 'Already copying.' };
  const chk = await recoveryCheck(); if (!chk.ok) return chk;
  Object.assign(job, { running: true, done: false, copied: 0, failed: 0, total: chk.keys || 0, errors: [], startedAt: Date.now(), finishedAt: 0, message: 'Copying…' });
  // Freeze every other write to the new database until the restart.
  globalThis.fetch = async (url, opts) => {
    if (String(url).startsWith(NEW_URL)) return new Response(JSON.stringify({ result: null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    return realFetch(url, opts);
  };
  (async () => {
    try {
      let cursor = '0';
      do {
        const res = await oldCmd(['SCAN', cursor, 'COUNT', '200']);
        cursor = String(res[0]); const keys = res[1] || [];
        for (const k of keys) {
          try {
            const type = await oldCmd(['TYPE', k]), ttl = await oldCmd(['PTTL', k]);
            let cmds = [['DEL', k]];
            if (type === 'string') cmds.push(['SET', k, await oldCmd(['GET', k])]);
            else if (type === 'hash') { const v = await oldCmd(['HGETALL', k]); if (v && v.length) cmds.push(['HSET', k, ...v]); }
            else if (type === 'list') { const v = await oldCmd(['LRANGE', k, '0', '-1']); if (v && v.length) cmds.push(['RPUSH', k, ...v]); }
            else if (type === 'set') { const v = await oldCmd(['SMEMBERS', k]); if (v && v.length) cmds.push(['SADD', k, ...v]); }
            else if (type === 'zset') { const v = await oldCmd(['ZRANGE', k, '0', '-1', 'WITHSCORES']); const a = []; for (let i = 0; i < (v || []).length; i += 2) a.push(v[i + 1], v[i]); if (a.length) cmds.push(['ZADD', k, ...a]); }
            else continue;
            if (ttl > 0) cmds.push(['PEXPIRE', k, String(ttl)]);
            const out = await newPipe(cmds);
            const bad = Array.isArray(out) ? out.find((x) => x && x.error) : null;
            if (bad) throw new Error(bad.error);
            job.copied++;
          } catch (e) { job.failed++; job.errors.push(k + ': ' + e.message); }
        }
      } while (cursor !== '0');
      job.message = 'Copied ' + job.copied + ' items' + (job.failed ? ', ' + job.failed + ' failed' : '') + '. Restarting to load them…';
    } catch (e) { job.message = 'Stopped: ' + e.message; job.errors.push(e.message); }
    job.running = false; job.done = true; job.finishedAt = Date.now();
    console.log('recovery:', job.message);
    // Restart without the shutdown saves (they would write the empty in-memory data back over the copy).
    setTimeout(() => process.exit(0), 2500);
  })();
  return { ok: true, message: 'Copying started.' };
}
