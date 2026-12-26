/* Site health: what the server is doing, minute by minute, for the last 24 hours.
   Every HTTP request is timed (route, status, milliseconds). Once a minute the server also writes down
   memory, CPU, event-loop delay (how long the server is too busy to answer), players online, open game
   connections, database traffic and errors logged. The history is kept in memory and saved to
   .data/health.json.gz every 5 minutes, so a restart keeps it. Owners read it in Owner panel > Site
   health or with the console's health / slow / errors commands. */
import { monitorEventLoopDelay } from 'node:perf_hooks';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data');
const FILE = path.join(DIR, 'health.json.gz');
const MIN = 60000, KEEP_MIN = 1440, KEEP_HR = 24;
// latency histogram edges in ms (the last bucket is "slower than 10 s")
const EDGES = [5, 10, 20, 35, 50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2500, 4000, 6000, 10000];

let cur = null;            // the minute being filled
const mins = [];           // finished minutes, oldest first
const hours = [];          // { t, routes: { key: { n, err, ms, max, h:[] } } }
const recent5xx = [], slowReqs = [], errs = [];
let gauges = () => ({});   // set by server.js: { online, sockets, db: { bytes, cmds } }
let lastDb = null, lastCpu = process.cpuUsage(), lastCpuAt = Date.now();
const loop = monitorEventLoopDelay({ resolution: 20 }); loop.enable();

function bucket(ms) { let i = 0; while (i < EDGES.length && ms > EDGES[i]) i++; return i; }
function newHist() { return new Array(EDGES.length + 1).fill(0); }
function pct(h, p) { const n = h.reduce((a, b) => a + b, 0); if (!n) return 0; let k = Math.ceil(n * p), s = 0; for (let i = 0; i < h.length; i++) { s += h[i]; if (s >= k) return i < EDGES.length ? EDGES[i] : 15000; } return 15000; }
function startMinute(t) { return { t, req: 0, e5: 0, e4: 0, h: newHist(), errs: 0 }; }
function hourOf(t) { const ht = Math.floor(t / 3600000) * 3600000; let h = hours[hours.length - 1]; if (!h || h.t !== ht) { h = { t: ht, routes: {} }; hours.push(h); while (hours.length > KEEP_HR) hours.shift(); } return h; }

// "/api/dc/guild/abc123/messages" -> "/api/dc/guild/:id/messages"; static files grouped by type
export function routeKey(method, url) {
  if (!url.startsWith('/api/') && /\.[a-z0-9]{1,6}$/i.test(url)) { const ext = url.split('.').pop().toLowerCase(); return 'static .' + ext; }
  let u = url.replace(/\/[0-9a-f]{8,}(?=\/|$)/gi, '/:id').replace(/\/\d+(?=\/|$)/g, '/:n').replace(/\/[A-Za-z0-9_-]{20,}(?=\/|$)/g, '/:id');
  if (u.length > 70) u = u.slice(0, 70) + '…';
  return (method === 'GET' ? '' : method + ' ') + u;
}

export function track(req, res, url) {
  const t0 = process.hrtime.bigint();
  res.once('finish', () => {
    try {
      const ms = Number(process.hrtime.bigint() - t0) / 1e6, st = res.statusCode, now = Date.now();
      if (url === '/api/version' || url.startsWith('/world') && st === 101) return;
      tick(now);
      cur.req++; cur.h[bucket(ms)]++; if (st >= 500) cur.e5++; else if (st >= 400 && st !== 404) cur.e4++;
      const key = routeKey(req.method, url), H = hourOf(now), r = H.routes[key] || (H.routes[key] = { n: 0, err: 0, ms: 0, max: 0, h: newHist() });
      if (Object.keys(H.routes).length > 400 && !H.routes[key].n) { delete H.routes[key]; return; }
      r.n++; r.ms += ms; if (ms > r.max) r.max = ms; r.h[bucket(ms)]++; if (st >= 500) r.err++;
      if (st >= 500) { recent5xx.push({ ts: now, route: key, status: st, ms: Math.round(ms) }); if (recent5xx.length > 60) recent5xx.shift(); }
      if (ms > 1500 && !key.startsWith('static')) { slowReqs.push({ ts: now, route: key, status: st, ms: Math.round(ms) }); if (slowReqs.length > 60) slowReqs.shift(); }
    } catch (e) {}
  });
}

// errors written with console.error, grouped by message
export function noteError(msg) {
  try {
    const now = Date.now(); tick(now); cur.errs++;
    const key = String(msg).replace(/\d{3,}/g, '#').slice(0, 160), e = errs.find((x) => x.key === key);
    if (e) { e.n++; e.last = now; e.msg = String(msg).slice(0, 400); } else { errs.push({ key, msg: String(msg).slice(0, 400), n: 1, first: now, last: now }); if (errs.length > 80) errs.sort((a, b) => b.last - a.last).splice(60); }
  } catch (e) {}
}

function tick(now) {
  const mt = Math.floor(now / MIN) * MIN;
  if (cur && cur.t === mt) return;
  if (cur) close(cur);
  cur = startMinute(mt);
}
function close(m) {
  const now = Date.now(), cpu = process.cpuUsage(lastCpu), dt = Math.max(1, now - lastCpuAt);
  m.cpu = Math.round((cpu.user + cpu.system) / 1000 / dt * 1000) / 10; lastCpu = process.cpuUsage(); lastCpuAt = now;
  const mem = process.memoryUsage(); m.rss = Math.round(mem.rss / 1048576); m.heap = Math.round(mem.heapUsed / 1048576);
  m.lag = Math.round(loop.percentile(99) / 1e6); m.lagMax = Math.round(loop.max / 1e6); loop.reset();
  m.p50 = pct(m.h, .5); m.p95 = pct(m.h, .95);
  let g = {}; try { g = gauges() || {}; } catch (e) {}
  m.online = g.online || 0; m.sockets = g.sockets || 0;
  if (g.db) { if (lastDb && g.db.cmds >= lastDb.cmds) { m.dbc = g.db.cmds - lastDb.cmds; m.dbb = Math.max(0, g.db.bytes - lastDb.bytes); } else { m.dbc = 0; m.dbb = 0; } lastDb = { cmds: g.db.cmds, bytes: g.db.bytes }; }
  mins.push(m); while (mins.length > KEEP_MIN) mins.shift();
  watch(m);
}

// ---------- verdict ----------
const LIMITS = { p95: [800, 2500], e5: [.02, .08], lag: [150, 600], cpu: [80, 95], rss: [700, 1200] };
function grade(v, [w, b]) { return v >= b ? 2 : v >= w ? 1 : 0; }
export function verdict(list) {
  const L = list.slice(-5); if (!L.length) return { level: 0, reasons: [] };
  const sum = (k) => L.reduce((a, m) => a + (m[k] || 0), 0), req = sum('req');
  const p95 = Math.max(...L.map((m) => m.p95 || 0)), e5 = req ? sum('e5') / req : 0, lag = Math.max(...L.map((m) => m.lag || 0)), cpu = sum('cpu') / L.length, rss = L[L.length - 1].rss || 0;
  const out = [], add = (lvl, text) => { if (lvl) out.push({ lvl, text }); };
  add(req >= 20 ? grade(p95, LIMITS.p95) : 0, 'Slow answers: 95% of requests take up to ' + p95 + ' ms');
  add(req >= 20 ? grade(e5, LIMITS.e5) : 0, Math.round(e5 * 1000) / 10 + '% of requests are failing with server errors');
  add(grade(lag, LIMITS.lag), 'The server is busy: it stalls for up to ' + lag + ' ms at a time');
  add(grade(cpu, LIMITS.cpu), 'CPU at ' + Math.round(cpu) + '%');
  add(grade(rss, LIMITS.rss), 'Memory at ' + rss + ' MB');
  return { level: out.reduce((a, r) => Math.max(a, r.lvl), 0), reasons: out };
}
let badRun = 0, onAlert = null, lastAlert = 0;
export function onBad(fn) { onAlert = fn; }
function watch() {
  const v = verdict(mins);
  badRun = v.level >= 2 ? badRun + 1 : 0;
  if (badRun === 3 && onAlert && Date.now() - lastAlert > 30 * MIN) { lastAlert = Date.now(); try { onAlert(v); } catch (e) {} }
}

// ---------- reading it back ----------
const RANGES = { '15m': 15, '1h': 60, '6h': 360, '24h': 1440 };
export function report(range) {
  tick(Date.now());
  const n = RANGES[range] || 60, now = Date.now();
  // the minute in progress counts too, so a fresh server isn't empty
  let live = null;
  if (cur && cur.req + cur.errs > 0) { const mem = process.memoryUsage(); let g = {}; try { g = gauges() || {}; } catch (e) {} live = Object.assign({}, cur, { p50: pct(cur.h, .5), p95: pct(cur.h, .95), rss: Math.round(mem.rss / 1048576), heap: Math.round(mem.heapUsed / 1048576), lag: Math.round(loop.percentile(99) / 1e6), cpu: (mins[mins.length - 1] || {}).cpu || 0, online: g.online || 0, sockets: g.sockets || 0, dbc: 0, dbb: 0 }); }
  const list = mins.slice(-(live ? n - 1 : n)).concat(live ? [live] : []);
  const step = Math.max(1, Math.ceil(list.length / 120)), series = [];
  for (let i = 0; i < list.length; i += step) {
    const g = list.slice(i, i + step), h = newHist(); g.forEach((m) => m.h.forEach((v, k) => { h[k] += v; }));
    const avg = (k) => Math.round(g.reduce((a, m) => a + (m[k] || 0), 0) / g.length * 10) / 10, mx = (k) => Math.max(...g.map((m) => m[k] || 0)), sm = (k) => g.reduce((a, m) => a + (m[k] || 0), 0);
    series.push({ t: g[0].t, req: Math.round(sm('req') / g.length), e5: sm('e5'), e4: sm('e4'), errs: sm('errs'), p50: pct(h, .5), p95: pct(h, .95), lag: mx('lag'), cpu: avg('cpu'), rss: mx('rss'), heap: mx('heap'), online: mx('online'), sockets: mx('sockets'), dbc: Math.round(sm('dbc') / g.length), dbb: Math.round(sm('dbb') / g.length) });
  }
  // slowest routes, from the hourly tables that overlap the range
  const since = now - n * MIN, agg = {};
  hours.filter((H) => H.t + 3600000 > since).forEach((H) => { for (const k in H.routes) { const r = H.routes[k], a = agg[k] || (agg[k] = { n: 0, err: 0, ms: 0, max: 0, h: newHist() }); a.n += r.n; a.err += r.err; a.ms += r.ms; a.max = Math.max(a.max, r.max); r.h.forEach((v, i) => { a.h[i] += v; }); } });
  const routes = Object.keys(agg).map((k) => { const a = agg[k]; return { route: k, n: a.n, err: a.err, avg: Math.round(a.ms / a.n), p95: pct(a.h, .95), max: Math.round(a.max) }; });
  const slow = routes.filter((r) => r.n >= 3 && !r.route.startsWith('static')).sort((a, b) => b.p95 - a.p95 || b.avg - a.avg).slice(0, 15);
  const busy = routes.slice().sort((a, b) => b.n - a.n).slice(0, 10);
  const tot = list.reduce((a, m) => { a.req += m.req; a.e5 += m.e5; a.e4 += m.e4; a.errs += m.errs; m.h.forEach((v, i) => { a.h[i] += v; }); return a; }, { req: 0, e5: 0, e4: 0, errs: 0, h: newHist() });
  const last = list[list.length - 1] || {};
  return {
    ok: true, range: RANGES[range] ? range : '1h', minutes: list.length, now, up: Math.round(process.uptime()), node: process.version,
    verdict: verdict(mins),
    totals: { req: tot.req, e5: tot.e5, e4: tot.e4, errs: tot.errs, p50: pct(tot.h, .5), p95: pct(tot.h, .95), p99: pct(tot.h, .99), dbc: list.reduce((a, m) => a + (m.dbc || 0), 0), dbb: list.reduce((a, m) => a + (m.dbb || 0), 0) },
    now_: { rss: last.rss, heap: last.heap, cpu: last.cpu, lag: last.lag, online: last.online, sockets: last.sockets },
    series, slow, busy,
    errors: errs.filter((e) => e.last > since).sort((a, b) => b.last - a.last).slice(0, 25).map((e) => ({ msg: e.msg, n: e.n, first: e.first, last: e.last })),
    fails: recent5xx.filter((x) => x.ts > since).slice(-25).reverse(),
    slowReqs: slowReqs.filter((x) => x.ts > since).slice(-25).reverse()
  };
}

// ---------- start / save ----------
export function initHealth(fn) {
  gauges = fn;
  try {
    if (fs.existsSync(FILE)) {
      const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE)).toString());
      const cut = Date.now() - KEEP_MIN * MIN;
      (j.mins || []).filter((m) => m.t > cut).forEach((m) => mins.push(m));
      (j.hours || []).filter((h) => h.t > Date.now() - KEEP_HR * 3600000).forEach((h) => hours.push(h));
      (j.errs || []).forEach((e) => errs.push(e));
    }
  } catch (e) { console.log('health history could not be read:', e.message); }
  tick(Date.now());
  setInterval(() => tick(Date.now()), 5000).unref();
  setInterval(save, 5 * MIN).unref();
}
function save() {
  try { fs.mkdirSync(DIR, { recursive: true }); const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, zlib.gzipSync(JSON.stringify({ mins, hours, errs }))); fs.renameSync(tmp, FILE); } catch (e) {}
}
export function saveHealthNow() { save(); }
