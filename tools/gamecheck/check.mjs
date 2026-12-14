// Game photographer: opens every game on the live site in a real browser, waits for it
// rerun after the gadget.html shims (Google Sites games)
// to load, takes a small photo, and notes errors. Results go to out/<shard>.json + out/shots/.
// Run: SITE=http://your-site SHARD=0 SHARDS=8 node check.mjs
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import fs from 'node:fs';

const SITE = (process.env.SITE || '').replace(/\/$/, '');
const SHARD = Number(process.env.SHARD || 0), SHARDS = Number(process.env.SHARDS || 1);
const WAIT = Number(process.env.WAIT_MS || 10000);
const LIMIT = Number(process.env.LIMIT || 0);
if (!SITE) { console.error('set SITE'); process.exit(1); }
fs.mkdirSync('out/shots', { recursive: true });

// after a push, wait (up to 12 min) for the site to be running this commit, so we test the new code
if (process.env.EXPECT_COMMIT) {
  for (let k = 0; k < 72; k++) { try { const v = await (await fetch(SITE + '/api/version')).json(); if (v.commit && process.env.EXPECT_COMMIT.startsWith(v.commit)) { console.log('site is on', v.commit); break; } } catch (e) {} await new Promise((r) => setTimeout(r, 10000)); }
  await new Promise((r) => setTimeout(r, 20000)); // let it settle after the restart
}
let all = null;
try { const r = await fetch(SITE + '/api/games/all'); if (r.ok) all = await r.json(); } catch (e) { console.log('site list failed:', e.message); }
if (!Array.isArray(all) || !all.length) { // older server: use the catalog file in the repo
  const raw = JSON.parse(fs.readFileSync(new URL('../../dist/storage/data/collection.json', import.meta.url), 'utf8'));
  all = (Array.isArray(raw) ? raw : raw.games).filter((g) => g && g.url).map((g) => ({ url: g.url, title: g.label || g.name || '' }));
  console.log('using the repo catalog');
}
let games = all.map((g, i) => ({ ...g, i })).filter((g) => g.i % SHARDS === SHARD);
if (LIMIT) games = games.slice(0, LIMIT);
console.log(`shard ${SHARD}/${SHARDS}: ${games.length} of ${all.length} games`);

// never let one game hang the whole run
const within = (p, ms, fallback) => Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms))]);
function stats(buf) {
  const png = PNG.sync.read(buf); const d = png.data; let n = 0, sum = 0, sum2 = 0; const cols = new Set();
  for (let i = 0; i < d.length; i += 4 * 7) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; sum += l; sum2 += l * l; n++; cols.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4)); }
  const mean = sum / n; return { mean: Math.round(mean), std: Math.round(Math.sqrt(Math.max(0, sum2 / n - mean * mean))), colors: cols.size };
}

// full Chromium in the new headless mode, with software WebGL, so 3D/Unity games can actually draw
const browser = await chromium.launch({ channel: 'chromium', args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
{ const p0 = await browser.newPage(); console.log('webgl:', await p0.evaluate(() => { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); })); await p0.close(); }
const results = [];
async function checkGame(g) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 600 } });
  const page = await ctx.newPage();
  const errs = [], fails = [];
  const pageErrs = [];
  // The test browser has no AAC/MP4 audio, so "Unable to decode audio data" there is not a real problem for players.
  page.on('pageerror', (e) => { const m = String(e.message || e).slice(0, 160); errs.push(m); if (!/Unable to decode audio data|EncodingError/i.test(m)) pageErrs.push(m); });
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const NOISE = /wsrv\.nl|google-analytics|analytics\.google|googletagmanager|googlesyndication|doubleclick|imasdk|vntsm|\/api\/school|adsbygoogle|pagead|mochibot|cpmstar|ngfiles\.com|spilcloud|spilgames|kongregate|poki\.com|poki\.io|adinplay|arc\.io|google\.com\/measurement|cloudflareinsights|crazygames\.com\/sdk|gamedistribution|\/sitelock\.js/;
  page.on('response', (r) => { try { if (r.request().resourceType() === 'script' && r.status() < 400 && /text\/html/i.test(r.headers()['content-type'] || '')) fails.push('HTML-AS-SCRIPT ' + r.url().replace(SITE, '').slice(0, 140)); } catch (e) {} });
  page.on('response', (r) => { const s = r.status(); if (s >= 400 && !NOISE.test(r.url())) fails.push(s + ' ' + r.url().replace(SITE, '').slice(0, 140)); });
  page.on('requestfailed', (r) => { if (!NOISE.test(r.url())) fails.push('ERR ' + (r.failure() && r.failure().errorText) + ' ' + r.url().replace(SITE, '').slice(0, 120)); });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  const t0 = Date.now(); let status = 0, nav = '';
  try { const resp = await page.goto(SITE + g.url, { waitUntil: 'domcontentloaded', timeout: 30000 }); status = resp ? resp.status() : 0; }
  catch (e) { nav = String(e.message || e).split('\n')[0].slice(0, 120); }
  await page.waitForTimeout(WAIT);
  // many games wait for a click: click the middle once, then give it a moment
  try { await within(page.mouse.click(480, 300), 3000); } catch (e) {}
  await page.waitForTimeout(2500);
  // read the visible text of the page and its frames, to catch games showing an error message
  let text = '';
  for (const fr of page.frames().slice(0, 6)) { try { text += ' ' + (await within(fr.evaluate(() => (document.body && document.body.innerText || '').slice(0, 400)), 3000, '')); } catch (e) {} if (text.length > 1500) break; }
  text = text.replace(/\s+/g, ' ').trim().slice(0, 600);
  let st = { mean: 0, std: 0, colors: 0 }, shot = '';
  try {
    const png = await page.screenshot({ type: 'png', timeout: 15000 });
    st = stats(png);
    shot = `shots/${String(g.i).padStart(4, '0')}.jpg`;
    fs.writeFileSync('out/' + shot, await page.screenshot({ type: 'jpeg', quality: 45, scale: 'css', clip: { x: 0, y: 0, width: 960, height: 600 }, timeout: 15000 }));
  } catch (e) { nav = nav || 'screenshot failed'; }
  const ERRTXT = /could not start|something went wrong|ruffle failed|404 not found|^not found|page not found|failed to load|unexpected token|this game (?:is|has) (?:missing|a bad)|cannot (?:get|load)|application error|refused to connect|is blocked/i;
  const r = { i: g.i, title: g.title, url: g.url, status, nav, text: text.slice(0, 200), ms: Date.now() - t0, ...st, errs: errs.slice(0, 6), errCount: errs.length, fails: fails.slice(0, 8), failCount: fails.length, shot };
  r.pageErrors = pageErrs.slice(0, 4); r.gameFileFails = fails.filter((f) => !/ERR_ABORTED/.test(f)).filter((f) => /\.(js|mjs|wasm|data|unityweb|json|swf|pck|bin|br|gz)(\?|\s|$)|\.(?:js|wasm|data)\.part\d/i.test(f)).slice(0, 6);
  r.verdict = nav ? 'no-load' : ERRTXT.test(text) ? 'error-text' : st.colors < 6 || st.std < 4 ? 'blank' : r.gameFileFails.length ? 'missing-files' : pageErrs.length ? 'script-error' : /\bloading\b|\b\d{1,3}\s?%|please wait/i.test(text) ? 'stuck-loading' : 'ok';
  results.push(r);
  console.log(`${g.i} ${r.verdict} ${g.title} (${st.colors} colors, ${r.errCount} errors, ${r.failCount} failed files)`);
  await within(ctx.close().catch(() => {}), 8000);
}
for (const g of games) {
  const n0 = results.length;
  await within(checkGame(g).catch((e) => console.log('check error', g.i, e.message)), 75000);
  if (results.length === n0) { results.push({ i: g.i, title: g.title, url: g.url, status: 0, nav: 'stuck for 75s', text: '', errs: [], errCount: 0, fails: [], failCount: 0, shot: '', verdict: 'no-load' }); console.log(`${g.i} stuck ${g.title}`); }
  if (results.length % 20 === 0) fs.writeFileSync(`out/${SHARD}.json`, JSON.stringify(results));
}
fs.writeFileSync(`out/${SHARD}.json`, JSON.stringify(results));
await browser.close();
