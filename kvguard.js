// ============================================================
//  Database guard + meter. Imported first by server.js, it wraps fetch for
//  calls to the Upstash database so that:
//   • an item whose load failed can never be overwritten until it loads fine
//     (an empty copy must not replace real data),
//   • a SET with exactly the same value as last time is skipped,
//   • traffic is counted (the free plan has a monthly allowance).
// ============================================================
import crypto from 'node:crypto';

const URL0 = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const realFetch = globalThis.fetch.bind(globalThis);
const failedLoads = new Set();         // keys whose GET errored: writes to them are refused
const lastSet = new Map();             // key -> md5 of the value last written
const meter = { up: 0, down: 0, calls: 0, skipped: 0, refused: 0, since: Date.now(), day: new Date().toISOString().slice(0, 10), today: 0 };
export const kvMeter = () => ({ ...meter, failedLoads: [...failedLoads].slice(0, 20) });
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const ok = (result) => new Response(JSON.stringify({ result }), { status: 200, headers: { 'Content-Type': 'application/json' } });

if (URL0) {
  globalThis.fetch = async function (url, opts) {
    const u = String(url && url.url ? url.url : url);
    if (!u.startsWith(URL0)) return realFetch(url, opts);
    let cmd = null; const body = opts && typeof opts.body === 'string' ? opts.body : '';
    try { cmd = JSON.parse(body); } catch (e) {}
    const single = Array.isArray(cmd) && typeof cmd[0] === 'string';
    const op = single ? String(cmd[0]).toUpperCase() : '', key = single ? String(cmd[1] || '') : '';
    if (single && op === 'SET' && key) {
      if (failedLoads.has(key)) { meter.refused++; throw new Error('kv refused: ' + key + ' did not load, not overwriting it'); }
      const h = md5(String(cmd[2])); if (lastSet.get(key) === h && cmd.length === 3) { meter.skipped++; return ok('OK'); }
      cmd._h = h;
    }
    const d = new Date().toISOString().slice(0, 10); if (d !== meter.day) { meter.day = d; meter.today = 0; }
    meter.calls++; meter.up += body.length; meter.today += body.length;
    let r;
    try { r = await realFetch(url, opts); } catch (e) { if (single && op === 'GET' && key) failedLoads.add(key); throw e; }
    const text = await r.text(); meter.down += text.length; meter.today += text.length;
    let j = null; try { j = JSON.parse(text); } catch (e) {}
    const bad = !r.ok || (j && j.error);
    if (single && op === 'GET' && key) { if (bad) failedLoads.add(key); else failedLoads.delete(key); }
    if (single && op === 'SET' && key && !bad && cmd._h) lastSet.set(key, cmd._h);
    if (single && op === 'DEL' && key) lastSet.delete(key);
    return new Response(text, { status: r.status, headers: { 'Content-Type': 'application/json' } });
  };
}
