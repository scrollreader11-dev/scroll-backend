// ============================================================
// ScrollHub Watch: videos that live on ScrollHub, plus watch parties.
//
// - Paste a YouTube link: the server downloads it with yt-dlp and stores the file.
//   If YouTube refuses (it often blocks servers), the person can upload the video file instead.
// - Files live in Cloudflare R2 when these are set in Render:
//     R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
//   or Backblaze B2 / any S3-style storage with S3_ENDPOINT, S3_KEY_ID, S3_SECRET, S3_BUCKET (S3_REGION optional).
//   Without them, files go on Render's own disk, which is wiped on every deploy or restart.
// - Videos go live right away. Mods, co-owners and owners can take them down, restore them,
//   delete them, ban the uploader from posting videos, or ban the uploader's account.
// - Watch parties: a WebSocket at /watch-ws keeps everyone's player in sync, with party chat.
// ============================================================
import crypto from 'node:crypto';
import https from 'node:https';
import http from 'node:http';
import * as fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { resolveSession, sessionFromToken, roleForName, setAccountBan } from './auth.js';
import { chatSay, badText, cleanLine } from './chatguard.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const MAX_BYTES = (Number(process.env.VIDEO_MAX_MB) || 300) * 1024 * 1024;   // per video
const CAP_BYTES = (Number(process.env.VIDEO_CAP_GB) || 9.5) * 1024 ** 3;      // all videos together (R2 free is 10 GB)
const PER_DAY = 20, MAX_RUNNING = 2;
const TMP = join(tmpdir(), 'sh-video-tmp');
const LOCAL = process.env.VIDEO_DIR || join(tmpdir(), 'sh-videos');
try { fs.mkdirSync(TMP, { recursive: true }); fs.mkdirSync(LOCAL, { recursive: true }); } catch (e) {}

let kvGet = async () => null, kvSet = async () => {}, logEvent = () => {}, durable = false;
let siteStore = null;
let siteDl = null;      // a cobalt download service the owner set up (sh:vdl): { url, key }   // storage details the owner typed on the Watch page (kept in the database as sh:vstore)

// ---------- state (mirrored to KV as sh:videos) ----------
const V = { list: [], vbans: {} };   // list: newest first. vbans: lowercased username -> { by, at, why }
let dirty = false;
function save() { dirty = true; }
setInterval(async () => {
  if (!dirty) return; dirty = false;
  try { await kvSet('sh:videos', JSON.stringify({ list: V.list.slice(0, 2000), vbans: V.vbans })); } catch (e) { dirty = true; }
}, 60000).unref();
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { if (dirty) { dirty = false; kvSet('sh:videos', JSON.stringify({ list: V.list.slice(0, 2000), vbans: V.vbans })).catch(() => {}); } });

export async function initVideos(deps) {
  kvGet = deps.kvGet || kvGet; kvSet = deps.kvSet || kvSet; logEvent = deps.logEvent || logEvent; durable = !!deps.durable;
  try { const raw = await kvGet('sh:vstore'); if (raw) siteStore = JSON.parse(raw); } catch (e) {}
  try { const raw = await kvGet('sh:vdl'); if (raw) siteDl = JSON.parse(raw); } catch (e) {}
  try { const raw = await kvGet('sh:videos'); if (raw) { const s = JSON.parse(raw); V.list = s.list || []; V.vbans = s.vbans || {}; } } catch (e) {}
  // a restart stops any download that was running
  for (const v of V.list) if (v.status === 'processing') { v.status = 'failed'; v.err = 'The server restarted while this was downloading. Try again.'; }
  console.log('Watch: storage is ' + (r2() ? r2().name + ' (' + r2().bucket + ')' : 'Render disk (wiped on every deploy: set the R2_ or S3_ settings to keep videos)') + ', YouTube downloads via ' + (ytdlpPath() ? 'yt-dlp, then youtubei.js' : 'youtubei.js'));
  import('youtubei.js').catch((e) => { ytjsOk = false; console.log('Watch: youtubei.js failed to load: ' + e.message); });
}

// ---------- storage: Cloudflare R2 (S3 API) or local disk ----------
function storeFrom(c) {
  const host = String(c.endpoint).replace(/^https?:\/\//, '').replace(/\/.*$/, ''); const m = host.match(/^s3\.([a-z0-9-]+)\./);
  return { host, proto: /^http:\/\//.test(c.endpoint) ? 'http' : 'https', region: c.region || (m ? m[1] : 'us-east-1'), bucket: c.bucket, key: c.keyId, secret: c.secret, name: /backblaze/.test(host) ? 'Backblaze B2' : /r2\.cloudflarestorage/.test(host) ? 'Cloudflare R2' : 'S3 storage', from: 'site' };
}
// Cloudflare R2 (R2_*) or any S3-style storage such as Backblaze B2 (S3_*: endpoint, region, bucket, key id, secret).
function r2() {
  const a = process.env.R2_ACCOUNT_ID, k = process.env.R2_ACCESS_KEY_ID, s = process.env.R2_SECRET_ACCESS_KEY, b = process.env.R2_BUCKET;
  if (a && k && s && b) return { host: a + '.r2.cloudflarestorage.com', region: 'auto', bucket: b, key: k, secret: s, name: 'Cloudflare R2' };
  const e = process.env.S3_ENDPOINT, k2 = process.env.S3_KEY_ID, s2 = process.env.S3_SECRET, b2 = process.env.S3_BUCKET;
  if (!(e && k2 && s2 && b2) && siteStore) return storeFrom(siteStore);
  if (e && k2 && s2 && b2) { const host = String(e).replace(/^https?:\/\//, '').replace(/\/.*$/, ''); const m = host.match(/^s3\.([a-z0-9-]+)\./); return { host, proto: /^http:\/\//.test(e) ? 'http' : 'https', region: process.env.S3_REGION || (m ? m[1] : 'us-east-1'), bucket: b2, key: k2, secret: s2, name: /backblaze/.test(host) ? 'Backblaze B2' : 'S3 storage' }; }
  return null;
}
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const hmac = (k, s) => crypto.createHmac('sha256', k).update(s).digest();
// A signed link to one file, good for `expires` seconds (Signature V4, query-string form).
function presign(method, key, expires, extra) {
  const R = r2(); const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''); const day = amz.slice(0, 8);
  const scope = day + '/' + R.region + '/s3/aws4_request', path = '/' + R.bucket + '/' + key.split('/').map(enc).join('/');
  const q = Object.assign({ 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': R.key + '/' + scope, 'X-Amz-Date': amz, 'X-Amz-Expires': String(expires || 3600), 'X-Amz-SignedHeaders': 'host' }, extra || {});
  const qs = Object.keys(q).sort().map((k) => enc(k) + '=' + enc(q[k])).join('&');
  const canon = [method, path, qs, 'host:' + R.host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amz, scope, crypto.createHash('sha256').update(canon).digest('hex')].join('\n');
  const kS = hmac(hmac(hmac(hmac('AWS4' + R.secret, day), R.region), 's3'), 'aws4_request');
  return (R.proto || 'https') + '://' + R.host + path + '?' + qs + '&X-Amz-Signature=' + crypto.createHmac('sha256', kS).update(sts).digest('hex');
}
// Storage errors come back as XML: keep the code and the plain-English message.
function storeErr(method, status, xml) {
  const code = (xml.match(/<Code>([^<]*)<\/Code>/) || [])[1] || '', msg = (xml.match(/<Message>([^<]*)<\/Message>/) || [])[1] || xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return 'storage ' + method + ' ' + status + ' ' + code + ': ' + msg.slice(0, 300);
}
function r2Request(method, url, body, headers) {
  return new Promise((ok, no) => {
    const rq = (url.startsWith('http:') ? http : https).request(url, { method, headers: headers || {} }, (rs) => { const bits = []; rs.on('data', (d) => bits.push(d)); rs.on('end', () => (rs.statusCode < 300 ? ok(Buffer.concat(bits)) : no(new Error(storeErr(method, rs.statusCode, Buffer.concat(bits).toString()))))); });
    rq.on('error', no);
    if (body && body.pipe) body.pipe(rq); else rq.end(body || undefined);
  });
}
async function storePut(key, file, type) {
  if (r2()) { const size = fs.statSync(file).size; await r2Request('PUT', presign('PUT', key, 900), fs.createReadStream(file), { 'content-type': type, 'content-length': String(size) }); return; }
  await fs.promises.copyFile(file, join(LOCAL, key));
}
async function storeDel(key) {
  try { if (r2()) await r2Request('DELETE', presign('DELETE', key, 300)); else await fs.promises.unlink(join(LOCAL, key)); } catch (e) {}
}

// ---------- yt-dlp ----------
function ytdlpPath() {
  for (const p of [process.env.YTDLP_PATH, join(HERE, 'bin', 'yt-dlp')]) { try { if (p && fs.existsSync(p)) return p; } catch (e) {} }
  return '';
}
function ytId(u) {
  const m = String(u || '').trim().match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
const running = new Set();
function runYtdlp(v) {
  return new Promise((ok, no) => {
    const out = join(TMP, v.id + '.%(ext)s'), args = [
      '--no-playlist', '--no-warnings', '--no-progress', '--restrict-filenames',
      '-f', 'b[ext=mp4][height<=720][vcodec^=avc1]/b[ext=mp4][height<=720]/b[ext=mp4]/b[height<=720]/b',
      '--max-filesize', String(Math.floor(MAX_BYTES / 1048576)) + 'M',
      '--print-json', '--no-simulate', '-o', out, 'https://www.youtube.com/watch?v=' + v.yt,
    ];
    if (process.env.YTDLP_COOKIES) { const cf = join(TMP, 'cookies.txt'); try { fs.writeFileSync(cf, process.env.YTDLP_COOKIES); args.unshift('--cookies', cf); } catch (e) {} }
    const p = spawn(ytdlpPath(), args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let so = '', se = ''; p.stdout.on('data', (d) => { so += d; }); p.stderr.on('data', (d) => { se += d; });
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) {} }, 10 * 60 * 1000);
    p.on('error', (e) => { clearTimeout(t); no(e); });
    p.on('close', (code) => {
      clearTimeout(t);
      let info = null; try { info = JSON.parse(so.trim().split('\n').pop()); } catch (e) {}
      const file = fs.readdirSync(TMP).filter((f) => f.startsWith(v.id + '.') && !f.endsWith('.part')).map((f) => join(TMP, f))[0];
      if (code === 0 && file) ok({ info: info || {}, file }); else no(new Error(se.trim().split('\n').filter(Boolean).pop() || 'yt-dlp stopped (' + code + ')'));
    });
  });
}
// Second way to download, needing nothing installed on the server: youtubei.js (github.com/LuanRT/YouTube.js),
// a normal code library. It tries a few of YouTube's apps in turn, because YouTube blocks some of them for servers.
let ytjs = null;
async function ytClient() {
  if (!ytjs) { const m = await import('youtubei.js'); ytjs = await m.Innertube.create({ retrieve_player: true, generate_session_locally: true }); }
  return ytjs;
}
async function runYtjs(v) {
  const it = await ytClient(); let last = null;
  for (const client of ['ANDROID_VR', 'TV', 'IOS', 'WEB', 'MWEB']) {
    try {
      const info = await it.getBasicInfo(v.yt, { client });
      const ps = info.playability_status; if (ps && ps.status && ps.status !== 'OK') throw new Error(ps.reason || ps.status);
      let fmt = null;
      for (const o of [{ type: 'video+audio', quality: 'best', format: 'mp4' }, { type: 'video+audio', quality: 'best', format: 'any' }]) { try { fmt = info.chooseFormat(o); if (fmt) { fmt.o = o; break; } } catch (e) {} }
      if (!fmt) throw new Error('no video+audio format for ' + client);
      if (fmt.content_length && Number(fmt.content_length) > MAX_BYTES) throw new Error('max-filesize');
      const ext = /webm/.test(fmt.mime_type || '') ? 'webm' : 'mp4', file = join(TMP, v.id + '.' + ext);
      const stream = await info.download(fmt.o);
      await new Promise((ok, no) => {
        const w = fs.createWriteStream(file), rd = stream.getReader(); let n = 0;
        (function pumpOne() { rd.read().then(({ done, value }) => { if (done) { w.end(ok); return; } n += value.length; if (n > MAX_BYTES) { rd.cancel().catch(() => {}); w.destroy(); return no(new Error('max-filesize')); } if (!w.write(value)) w.once('drain', pumpOne); else pumpOne(); }, no); })();
        w.on('error', no);
      });
      if (fs.statSync(file).size < 1000) { fs.promises.unlink(file).catch(() => {}); throw new Error('empty download from ' + client); }
      const b = info.basic_info || {};
      return { file, info: { title: b.title, duration: b.duration, channel: b.author || (b.channel && b.channel.name), thumbnail: (b.thumbnail && b.thumbnail[0] && b.thumbnail[0].url) || '' } };
    } catch (e) { last = e; if (/max-filesize/.test(e.message)) throw e; }
  }
  throw last || new Error('download failed');
}
function canYoutube() { return !!siteDl || !!ytdlpPath() || ytjsOk; }

// ---------- cobalt (github.com/imputnet/cobalt): a separate download service ----------
// ScrollHub sends it the link; cobalt's own server gets the video from YouTube, so YouTube never
// sees Render. Then ScrollHub fetches the finished file from cobalt and stores it.
async function cobaltAsk(dl, link) {
  const headers = { Accept: 'application/json', 'Content-Type': 'application/json' };
  if (dl.key) headers.Authorization = /^(Api-Key|Bearer) /.test(dl.key) ? dl.key : 'Api-Key ' + dl.key;
  const r = await fetch(dl.url.replace(/\/+$/, '') + '/', { method: 'POST', headers, body: JSON.stringify({ url: link, videoQuality: '720', youtubeVideoCodec: 'h264', youtubeVideoContainer: 'mp4', downloadMode: 'auto', filenameStyle: 'basic' }), signal: AbortSignal.timeout(60000) });
  let j = null; try { j = await r.json(); } catch (e) { throw new Error(r.status >= 500 ? 'offline ' + r.status : 'not a cobalt service (' + r.status + ')'); }
  if (r.status >= 500 || typeof j.status === 'number') throw new Error('offline ' + r.status);
  if (j.status === 'tunnel' || j.status === 'redirect') return j;
  if (j.status === 'error') throw new Error('cobalt: ' + ((j.error && j.error.code) || 'error'));
  throw new Error('cobalt: ' + (j.status || 'unknown') + ' answer, not a single file');
}
function cobaltWhy(m) {
  if (/auth\.(api-key|jwt|key)|auth\./.test(m)) return 'That download service needs an API key (or a different one). Ask its owner for a key, or try another service.';
  if (/^offline/.test(m)) return 'That download service is offline right now (' + m.replace('offline ', 'error ') + '). Try a different one.';
  if (/^not a cobalt/.test(m)) return 'That address isn’t a cobalt download service. Check you used its API address.';
  if (/rate|429/.test(m)) return 'That download service is busy (rate limited). Try again in a few minutes.';
  if (/youtube\.(login|token|decipher)|content\.video\.unavailable|fetch\.fail/.test(m)) return 'The download service couldn’t get this video from YouTube right now.';
  if (/ENOTFOUND|EAI_AGAIN|fetch failed|timeout|aborted/i.test(m)) return 'Couldn’t reach that download service. Check the address.';
  return 'The download service said: ' + m.slice(0, 120);
}
async function runCobalt(v) {
  const j = await cobaltAsk(siteDl, 'https://www.youtube.com/watch?v=' + v.yt);
  const r = await fetch(j.url, { signal: AbortSignal.timeout(10 * 60 * 1000) });
  if (!r.ok || !r.body) throw new Error('cobalt file ' + r.status);
  const ext = /\.webm$/i.test(j.filename || '') ? 'webm' : 'mp4', file = join(TMP, v.id + '.' + ext);
  await new Promise((ok, no) => {
    const w = fs.createWriteStream(file), rd = r.body.getReader(); let n = 0;
    (function one() { rd.read().then(({ done, value }) => { if (done) { w.end(ok); return; } n += value.length; if (n > MAX_BYTES) { rd.cancel().catch(() => {}); w.destroy(); return no(new Error('max-filesize')); } if (!w.write(value)) w.once('drain', one); else one(); }, no); })();
    w.on('error', no);
  });
  if (fs.statSync(file).size < 1000 || !/mp4|webm/.test(sniff(file))) { fs.promises.unlink(file).catch(() => {}); throw new Error('cobalt sent something that isn’t a video'); }
  const title = String(j.filename || '').replace(/\.[a-z0-9]+$/i, '').replace(/\s*\(\d{3,4}p[^)]*\)\s*$/i, '').replace(/_/g, ' ').trim();
  return { file, info: { title } };
}
let ytjsOk = true;   // the library ships with ScrollHub; turned off only if it can't load
function friendlyYtError(msg) {
  const m = String(msg || '');
  if (/not a bot|sign in to confirm|login_required|429|too many requests|403|fetch failed|ECONNRESET/i.test(m)) return 'YouTube blocked ScrollHub’s server from downloading this one. Upload the video file instead.';
  if (/max-filesize|larger than max|file is larger/i.test(m)) return 'That video is too big (over ' + Math.floor(MAX_BYTES / 1048576) + ' MB).';
  if (/private|members-only|age|unavailable|removed/i.test(m)) return 'YouTube says that video is private, age-restricted or gone.';
  return 'Could not download that video. Upload the file instead.';
}
async function processYoutube(v) {
  running.add(v.id);
  try {
    let got = null, firstErr = null, dlErr = '';
    if (siteDl) { try { got = await runCobalt(v); } catch (e) { firstErr = e; dlErr = cobaltWhy(e.message); console.log('Watch: cobalt could not download ' + v.yt + ': ' + e.message); } }
    if (!got && ytdlpPath()) { try { got = await runYtdlp(v); } catch (e) { firstErr = firstErr || e; } }
    if (!got) { try { got = await runYtjs(v); } catch (e) { console.log('Watch: youtubei.js could not download ' + v.yt + ': ' + e.message); const err = firstErr && /max-filesize/.test(firstErr.message) ? firstErr : e; if (dlErr && !/max-filesize/.test(err.message)) err.dlWhy = dlErr; throw err; } }
    const { info, file } = got;
    const size = fs.statSync(file).size;
    if (size > MAX_BYTES) throw new Error('max-filesize');
    if (usedBytes() + size > CAP_BYTES) throw new Error('ScrollHub’s video space is full. A mod needs to delete some videos first.');
    const ext = file.endsWith('.webm') ? 'webm' : 'mp4';
    await storePut(v.id + '.' + ext, file, ext === 'webm' ? 'video/webm' : 'video/mp4');
    fs.promises.unlink(file).catch(() => {});
    if (!v.title || v.title === 'YouTube video') v.title = cleanTitle(info.title) || 'YouTube video';
    v.dur = Math.round(Number(info.duration) || 0); v.size = size; v.ext = ext; v.chan = String(info.channel || info.uploader || '').slice(0, 60);
    // thumbnail: fetch it once and keep our own copy
    try {
      const turl = info.thumbnail || ('https://i.ytimg.com/vi/' + v.yt + '/hqdefault.jpg');
      const r = await fetch(turl); if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (b.length < 2e6) { const tf = join(TMP, v.id + '.jpg'); fs.writeFileSync(tf, b); await storePut(v.id + '.jpg', tf, r.headers.get('content-type') || 'image/jpeg'); fs.promises.unlink(tf).catch(() => {}); v.thumb = true; } }
    } catch (e) {}
    v.status = 'live'; v.err = ''; save();
    logEvent('watch', v.by, '🎬 added "' + v.title + '" from YouTube');
  } catch (e) {
    v.status = 'failed'; v.err = /full/.test(e.message) ? e.message : e.dlWhy || friendlyYtError(e.message); save();
    for (const f of fs.readdirSync(TMP)) if (f.startsWith(v.id + '.')) fs.promises.unlink(join(TMP, f)).catch(() => {});
  } finally { running.delete(v.id); pump(); }
}
const queue = [];
function pump() { while (running.size < MAX_RUNNING && queue.length) processYoutube(queue.shift()); }

// ---------- helpers ----------
const rid = (n) => crypto.randomBytes(n).toString('base64url').replace(/[-_]/g, '').slice(0, n);
function cleanTitle(t) { const s = cleanLine(t).slice(0, 100); return badText(s) ? 'Video' : s; }
function usedBytes() { return V.list.reduce((n, v) => n + (v.status !== 'failed' ? v.size || 0 : 0), 0); }
function byId(id) { return V.list.find((v) => v.id === id) || null; }
function isMod(who) { return !!(who && (who.role === 'mod' || who.role === 'coowner' || who.role === 'owner')); }
async function whoami(req) { let s = null; try { s = await resolveSession(req); } catch (e) {} if (!s) return null; let role = s.role || null; try { role = role || (await roleForName(s.username)); } catch (e) {} return { id: s.id, name: s.username, role }; }
function vbanned(name) { return !!V.vbans[String(name || '').toLowerCase()]; }
function pub(v, who) {
  const mine = who && who.id === v.byId;
  const o = { id: v.id, title: v.title, by: v.by, at: v.at, dur: v.dur || 0, views: v.views || 0, src: v.src, chan: v.chan || '', status: v.status, thumb: v.thumb ? '/v/' + v.id + '.jpg' : '', file: v.status === 'live' || isMod(who) ? '/v/' + v.id + '.' + (v.ext || 'mp4') : '', mine: !!mine };
  if (v.status === 'failed' && (mine || isMod(who))) o.err = v.err || '';
  if (mine && v.yt) o.yt = v.yt;
  if (isMod(who)) { o.reports = (v.reports || []).length; o.reportList = (v.reports || []).slice(-10); o.size = v.size || 0; o.yt = v.yt || ''; o.down = v.status === 'down' ? { by: v.downBy || '', why: v.downWhy || '' } : null; o.vbanned = vbanned(v.by); }
  return o;
}
function sendJson(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function readJson(req) { return new Promise((ok) => { let b = ''; req.on('data', (d) => { b += d; if (b.length > 1e5) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch (e) { ok({}); } }); req.on('error', () => ok({})); }); }
function todayCount(uid) { const since = Date.now() - 864e5; return V.list.filter((v) => v.byId === uid && v.at > since).length; }
function canPost(who) {
  if (!who) return 'Sign in to add videos.';
  if (vbanned(who.name)) return 'You are not allowed to post videos.';
  if (!isMod(who) && todayCount(who.id) >= PER_DAY) return 'You have added ' + PER_DAY + ' videos today. Try again tomorrow.';
  if (usedBytes() >= CAP_BYTES) return 'ScrollHub’s video space is full right now.';
  return '';
}
// Save an upload straight to a temp file, stopping if it gets too big.
function streamToFile(req, file) {
  return new Promise((ok, no) => {
    let n = 0, done = false; const w = fs.createWriteStream(file);
    req.on('data', (d) => { n += d.length; if (n > MAX_BYTES && !done) { done = true; req.unpipe(w); w.destroy(); fs.promises.unlink(file).catch(() => {}); no(new Error('big')); req.resume(); } });
    req.pipe(w); w.on('finish', () => { if (!done) { done = true; ok(n); } }); w.on('error', (e) => { if (!done) { done = true; no(e); } }); req.on('error', (e) => { if (!done) { done = true; no(e); } });
  });
}
function sniff(file) {
  const b = Buffer.alloc(16); const fd = fs.openSync(file, 'r'); fs.readSync(fd, b, 0, 16, 0); fs.closeSync(fd);
  if (b.slice(4, 8).toString() === 'ftyp') return 'mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b.slice(0, 4).toString('hex') === '89504e47') return 'png';
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return 'webp';
  return '';
}

// ---------- Google Drive: get a video from a shared Drive link ----------
// The file has to be shared as "Anyone with the link". Big files get a "can't scan for viruses" page
// first; confirm=t skips it, and if Drive still sends that page we read its form and ask again.
function driveId(u) {
  const s = String(u || '').trim();
  const m = s.match(/drive\.google\.com\/(?:file\/d\/|uc\?(?:.*&)?id=|open\?(?:.*&)?id=)([A-Za-z0-9_-]{20,})/) || s.match(/drive\.usercontent\.google\.com\/(?:download|u\/\d+\/uc)\?(?:.*&)?id=([A-Za-z0-9_-]{20,})/) || s.match(/docs\.google\.com\/[^?]*\/d\/([A-Za-z0-9_-]{20,})/);
  return m ? m[1] : (/^[A-Za-z0-9_-]{25,}$/.test(s) ? s : '');
}
async function driveFetch(id, file) {
  let url = 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(id) + '&export=download&confirm=t';
  for (let tries = 0; tries < 2; tries++) {
    const r = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 ScrollHub' }, signal: AbortSignal.timeout(10 * 60000) });
    if (r.status === 404) throw new Error('notfound');
    if (!r.ok) throw new Error('http ' + r.status);
    const type = r.headers.get('content-type') || '';
    if (/text\/html/i.test(type)) {
      const html = await r.text();
      if (/accounts\.google\.com|ServiceLogin|You need access|Request access/i.test(html)) throw new Error('private');
      const form = html.match(/<form[^>]+action="([^"]+)"[\s\S]*?<\/form>/i);
      if (!form) throw new Error(/quota|too many users/i.test(html) ? 'quota' : 'private');
      const qs = new URLSearchParams(); for (const x of form[0].matchAll(/<input[^>]+name="([^"]+)"[^>]+value="([^"]*)"/gi)) qs.set(x[1], x[2]);
      url = form[1].replace(/&amp;/g, '&') + (form[1].includes('?') ? '&' : '?') + qs.toString();
      continue;
    }
    const len = Number(r.headers.get('content-length') || 0); if (len > MAX_BYTES) { try { await r.body.cancel(); } catch (e) {} throw new Error('big'); }
    let name = ''; const cd = r.headers.get('content-disposition') || ''; const nm = cd.match(/filename\*=UTF-8''([^;]+)/i) || cd.match(/filename="([^"]+)"/i); if (nm) { try { name = decodeURIComponent(nm[1]); } catch (e) { name = nm[1]; } }
    const { Readable } = await import('node:stream');
    await streamToFile(Readable.fromWeb(r.body), file);
    return { name };
  }
  throw new Error('private');
}

// ---------- REST: /api/videos/* ----------
export async function handleVideos(url, req, res) {
  const path = url.split('?')[0], q = new URL(req.url || url, 'http://x').searchParams;
  const who = await whoami(req);

  if (path === '/api/videos' && req.method === 'GET') {
    const mod = isMod(who), want = q.get('show') || '';
    let l = V.list.filter((v) => v.status === 'live' || (who && v.byId === who.id && v.status !== 'deleted') || (mod && (want === 'mod')));
    if (want === 'mine') l = l.filter((v) => who && v.byId === who.id);
    if (want === 'mod') l = l.filter((v) => v.status !== 'processing').sort((a, b) => ((b.reports || []).length - (a.reports || []).length) || b.at - a.at);
    const s = (q.get('q') || '').toLowerCase().trim(); if (s) l = l.filter((v) => (v.title + ' ' + v.by + ' ' + (v.chan || '')).toLowerCase().includes(s));
    if (q.get('sort') === 'top') l = l.slice().sort((a, b) => (b.views || 0) - (a.views || 0));
    return sendJson(res, 200, { ok: true, videos: l.slice(0, 300).map((v) => pub(v, who)), me: who ? { name: who.name, mod: isMod(who), owner: who.role === 'owner', banned: vbanned(who.name) } : null, store: r2() ? 'r2' : 'disk', yt: canYoutube(), used: mod ? usedBytes() : undefined, cap: mod ? CAP_BYTES : undefined, parties: partyList() });
  }
  const one = path.match(/^\/api\/videos\/v\/([A-Za-z0-9]+)$/);
  if (one && req.method === 'GET') { const v = byId(one[1]); if (!v || v.status === 'deleted' || (v.status !== 'live' && !(who && (who.id === v.byId || isMod(who))))) return sendJson(res, 404, { error: 'gone', message: 'That video isn’t here anymore.' }); return sendJson(res, 200, { ok: true, video: pub(v, who), canMod: isMod(who) }); }

  if (path === '/api/videos/add' && req.method === 'POST') {
    const why = canPost(who); if (why) return sendJson(res, 200, { error: 'no', message: why });
    if (process.env.YOUTUBE_LINKS !== 'on') return sendJson(res, 200, { error: 'no-yt', message: 'YouTube links are down right now. Upload the video file or add it from Google Drive instead.' });
    const b = await readJson(req), id = ytId(b.url);
    if (!id) return sendJson(res, 200, { error: 'bad-link', message: 'That doesn’t look like a YouTube video link.' });
    if (!canYoutube()) return sendJson(res, 200, { error: 'no-yt', message: 'YouTube downloads aren’t working on the server right now. Upload the video file instead.' });
    const dup = V.list.find((v) => v.yt === id && (v.status === 'live' || v.status === 'processing')); if (dup) return sendJson(res, 200, { ok: true, video: pub(dup, who), dup: true });
    if (V.list.filter((v) => v.byId === who.id && v.status === 'processing').length >= 3) return sendJson(res, 200, { error: 'busy', message: 'Wait for your other videos to finish first.' });
    const v = { id: rid(10), title: cleanTitle(b.title) || 'YouTube video', by: who.name, byId: who.id, at: Date.now(), src: 'youtube', yt: id, status: 'processing', views: 0, reports: [] };
    V.list.unshift(v); save(); queue.push(v); pump();
    return sendJson(res, 200, { ok: true, video: pub(v, who) });
  }

  if (path === '/api/videos/upload' && req.method === 'POST') {
    const why = canPost(who); if (why) { req.resume(); return sendJson(res, 200, { error: 'no', message: why }); }
    const len = Number(req.headers['content-length'] || 0); if (len > MAX_BYTES) { req.resume(); return sendJson(res, 413, { error: 'big', message: 'That file is too big (over ' + Math.floor(MAX_BYTES / 1048576) + ' MB).' }); }
    const id = rid(10), tmp = join(TMP, id + '.up');
    try { await streamToFile(req, tmp); } catch (e) { return sendJson(res, e.message === 'big' ? 413 : 400, { error: 'big', message: e.message === 'big' ? 'That file is too big.' : 'The upload stopped. Try again.' }); }
    const kind = sniff(tmp); if (kind !== 'mp4' && kind !== 'webm') { fs.promises.unlink(tmp).catch(() => {}); return sendJson(res, 200, { error: 'type', message: 'Upload an MP4 or WebM video.' }); }
    const size = fs.statSync(tmp).size;
    if (usedBytes() + size > CAP_BYTES) { fs.promises.unlink(tmp).catch(() => {}); return sendJson(res, 200, { error: 'full', message: 'ScrollHub’s video space is full right now.' }); }
    try { await storePut(id + '.' + kind, tmp, kind === 'webm' ? 'video/webm' : 'video/mp4'); } catch (e) { fs.promises.unlink(tmp).catch(() => {}); console.log('video store failed', e.message); return sendJson(res, 200, { error: 'store', message: 'Could not save the video. Try again in a minute.' }); }
    fs.promises.unlink(tmp).catch(() => {});
    const v = { id, title: cleanTitle(q.get('title')) || 'Video', by: who.name, byId: who.id, at: Date.now(), src: 'upload', status: 'live', views: 0, reports: [], size, ext: kind, dur: Math.round(Number(q.get('dur')) || 0) };
    const yt = ytId(q.get('from')); if (yt) v.yt = yt;
    V.list.unshift(v); save(); logEvent('watch', who.name, '🎬 uploaded "' + v.title + '"');
    return sendJson(res, 200, { ok: true, video: pub(v, who) });
  }

  if (path === '/api/videos/drive' && req.method === 'POST') {
    const why = canPost(who); if (why) return sendJson(res, 200, { error: 'no', message: why });
    const b = await readJson(req), did = driveId(b.url);
    if (!did) return sendJson(res, 200, { error: 'bad-link', message: 'That doesn’t look like a Google Drive file link.' });
    const id = rid(10), tmp = join(TMP, id + '.up'); let got;
    try { got = await driveFetch(did, tmp); }
    catch (e) {
      fs.promises.unlink(tmp).catch(() => {});
      const m = e.message === 'big' ? 'That file is too big (over ' + Math.floor(MAX_BYTES / 1048576) + ' MB).'
        : e.message === 'private' || e.message === 'notfound' ? 'ScrollHub can’t open that file. In Google Drive, click Share and set General access to “Anyone with the link”, then try again.'
        : e.message === 'quota' ? 'Google Drive says that file has been downloaded too many times today. Try again later or upload the file instead.'
        : 'Couldn’t get that file from Google Drive. Try again, or download it and upload the file instead.';
      console.log('Watch: Drive download failed for ' + did + ': ' + e.message);
      return sendJson(res, 200, { error: 'drive', message: m });
    }
    const kind = sniff(tmp); if (kind !== 'mp4' && kind !== 'webm') { fs.promises.unlink(tmp).catch(() => {}); return sendJson(res, 200, { error: 'type', message: 'That Drive file isn’t an MP4 or WebM video.' }); }
    const size = fs.statSync(tmp).size;
    if (usedBytes() + size > CAP_BYTES) { fs.promises.unlink(tmp).catch(() => {}); return sendJson(res, 200, { error: 'full', message: 'ScrollHub’s video space is full right now.' }); }
    try { await storePut(id + '.' + kind, tmp, kind === 'webm' ? 'video/webm' : 'video/mp4'); } catch (e) { fs.promises.unlink(tmp).catch(() => {}); console.log('video store failed', e.message); return sendJson(res, 200, { error: 'store', message: 'Could not save the video. Try again in a minute.' }); }
    fs.promises.unlink(tmp).catch(() => {});
    const title = cleanTitle(b.title) || cleanTitle((got.name || '').replace(/\.[a-z0-9]+$/i, '')) || 'Video';
    const v = { id, title, by: who.name, byId: who.id, at: Date.now(), src: 'drive', status: 'live', views: 0, reports: [], size, ext: kind, dur: 0 };
    V.list.unshift(v); save(); logEvent('watch', who.name, '🎬 added "' + v.title + '" from Google Drive');
    return sendJson(res, 200, { ok: true, video: pub(v, who) });
  }

  // a cover picture for an uploaded video (the browser grabs a frame and sends it)
  const th = path.match(/^\/api\/videos\/thumb\/([A-Za-z0-9]+)$/);
  if (th && req.method === 'POST') {
    const v = byId(th[1]); if (!v || !who || (v.byId !== who.id && !isMod(who))) { req.resume(); return sendJson(res, 403, { error: 'no' }); }
    const tmp = join(TMP, v.id + '.th');
    try { await streamToFile(req, tmp); } catch (e) { return sendJson(res, 400, { error: 'bad' }); }
    if (fs.statSync(tmp).size > 600000 || !/jpg|png|webp/.test(sniff(tmp))) { fs.promises.unlink(tmp).catch(() => {}); return sendJson(res, 200, { error: 'type' }); }
    try { await storePut(v.id + '.jpg', tmp, 'image/jpeg'); v.thumb = true; save(); } catch (e) {}
    fs.promises.unlink(tmp).catch(() => {});
    return sendJson(res, 200, { ok: true });
  }

  if (path === '/api/videos/view' && req.method === 'POST') {
    const b = await readJson(req), v = byId(String(b.id || '')); if (!v || v.status !== 'live') return sendJson(res, 200, { ok: false });
    const k = (who ? who.id : 'x') + ':' + v.id; if (!viewSeen.has(k)) { viewSeen.set(k, Date.now()); v.views = (v.views || 0) + 1; save(); }
    return sendJson(res, 200, { ok: true, views: v.views });
  }
  if (path === '/api/videos/report' && req.method === 'POST') {
    if (!who) return sendJson(res, 200, { error: 'login', message: 'Sign in to report videos.' });
    const b = await readJson(req), v = byId(String(b.id || '')); if (!v) return sendJson(res, 200, { error: 'gone' });
    v.reports = v.reports || []; if (v.reports.some((r) => r.by === who.name)) return sendJson(res, 200, { ok: true, already: true });
    v.reports.push({ by: who.name, why: cleanLine(b.why).slice(0, 140), at: Date.now() }); save();
    logEvent('watch', who.name, '🚩 reported video "' + v.title + '"');
    return sendJson(res, 200, { ok: true });
  }
  if (path === '/api/videos/rename' && req.method === 'POST') {
    const b = await readJson(req), v = byId(String(b.id || '')); if (!v || !who || (v.byId !== who.id && !isMod(who))) return sendJson(res, 403, { error: 'no' });
    const t = cleanTitle(b.title); if (!t) return sendJson(res, 200, { error: 'bad', message: 'Give it a title.' });
    v.title = t; save(); return sendJson(res, 200, { ok: true, video: pub(v, who) });
  }
  if (path === '/api/videos/remove' && req.method === 'POST') {   // uploader deletes their own
    const b = await readJson(req), v = byId(String(b.id || '')); if (!v || !who || v.byId !== who.id) return sendJson(res, 403, { error: 'no' });
    await wipe(v); return sendJson(res, 200, { ok: true });
  }

  // ----- the owner sets up video storage here (no Render access needed) -----
  if (path === '/api/videos/storage') {
    if (!who || who.role !== 'owner') return sendJson(res, 403, { error: 'owner', message: 'Only the owner can change video storage.' });
    const cur = r2();
    if (req.method === 'GET') return sendJson(res, 200, { ok: true, durable, store: cur ? { name: cur.name, from: cur.from || 'render', endpoint: cur.host, bucket: cur.bucket, keyEnd: String(cur.key).slice(-4) } : null, used: usedBytes(), videos: V.list.length });
    const b = await readJson(req);
    if (b.clear) { siteStore = null; await kvSet('sh:vstore', ''); logEvent('watch', who.name, '🗄️ removed the video storage settings'); return sendJson(res, 200, { ok: true }); }
    const c = { endpoint: cleanLine(b.endpoint).replace(/\s/g, ''), bucket: cleanLine(b.bucket).replace(/\s/g, ''), keyId: cleanLine(b.keyId).replace(/\s/g, ''), secret: String(b.secret || '').trim(), region: cleanLine(b.region || '') };
    if (!c.endpoint || !c.bucket || !c.keyId || !c.secret) return sendJson(res, 200, { error: 'missing', message: 'Fill in all four boxes.' });
    if (/^K0/.test(c.keyId) || /[/+]/.test(c.keyId)) return sendJson(res, 200, { error: 'swapped', message: 'The Key ID box has the application key in it (it starts with K). Swap them: the Key ID starts with 005, the application key starts with K.' });
    if (/backblaze/.test(c.endpoint) && /^[0-9a-f]{12}$/i.test(c.keyId)) return sendJson(res, 200, { error: 'account', message: 'That’s your Backblaze account ID. Use the keyID of an application key (about 25 characters, starting with 005).' });
    // try it before saving: write a tiny file, read it back, delete it
    const was = siteStore; siteStore = c;
    const R = storeFrom(c), test = '_scrollhub-test-' + rid(6) + '.txt', tmp = join(TMP, test);
    try {
      if (process.env.S3_ENDPOINT || process.env.R2_ACCOUNT_ID) throw new Error('Render settings are in charge');
      fs.writeFileSync(tmp, 'ok');
      await r2Request('PUT', presign('PUT', test, 300), fs.createReadStream(tmp), { 'content-type': 'text/plain', 'content-length': '2' });
      const got = await r2Request('GET', presign('GET', test, 300));
      await r2Request('DELETE', presign('DELETE', test, 300));
      if (String(got) !== 'ok') throw new Error('read back wrong');
    } catch (e) {
      siteStore = was; fs.promises.unlink(tmp).catch(() => {});
      const m = String(e.message || '');
      return sendJson(res, 200, { error: 'test', message: /Render settings/.test(m) ? 'Storage is already set in Render, which takes priority.' : /403|SignatureDoesNotMatch|InvalidAccessKeyId|AccessDenied|401/.test(m) ? 'Backblaze said no: check the key ID and application key, and that the key can read and write this bucket.' : /404|NoSuchBucket/.test(m) ? 'That bucket wasn’t found. Check the bucket name and endpoint.' : /ENOTFOUND|EAI_AGAIN/.test(m) ? 'That endpoint address doesn’t exist. It looks like s3.us-east-005.backblazeb2.com' : 'The test didn’t work. Backblaze said: ' + m.replace(/^storage \w+ /, '').slice(0, 320) });
    }
    fs.promises.unlink(tmp).catch(() => {});
    await kvSet('sh:vstore', JSON.stringify(c));
    logEvent('watch', who.name, '🗄️ set up video storage: ' + R.name + ' (' + c.bucket + ')');
    return sendJson(res, 200, { ok: true, durable, store: { name: R.name, from: 'site', endpoint: R.host, bucket: c.bucket, keyEnd: c.keyId.slice(-4) } });
  }

  // ----- the owner sets up a cobalt download service here -----
  if (path === '/api/videos/downloader') {
    if (!who || who.role !== 'owner') return sendJson(res, 403, { error: 'owner', message: 'Only the owner can change this.' });
    if (req.method === 'GET') return sendJson(res, 200, { ok: true, dl: siteDl ? { url: siteDl.url, hasKey: !!siteDl.key } : null });
    const b = await readJson(req);
    if (b.clear) { siteDl = null; await kvSet('sh:vdl', ''); logEvent('watch', who.name, '⬇️ removed the YouTube download service'); return sendJson(res, 200, { ok: true }); }
    let url = cleanLine(b.url).replace(/\s/g, ''); if (url && !/^https?:\/\//.test(url)) url = 'https://' + url;
    const dl = { url, key: String(b.key || '').trim() || (siteDl && siteDl.url === url ? siteDl.key : '') };
    if (!/^https?:\/\/[^/]+/.test(dl.url)) return sendJson(res, 200, { error: 'bad', message: 'Enter the download service’s address, like https://cobalt.example.com' });
    try { await cobaltAsk(dl, 'https://www.youtube.com/watch?v=jNQXAC9IVRw'); }   // a 19-second test video
    catch (e) { return sendJson(res, 200, { error: 'test', message: cobaltWhy(e.message) }); }
    siteDl = dl; await kvSet('sh:vdl', JSON.stringify(dl));
    logEvent('watch', who.name, '⬇️ set up YouTube downloads through ' + dl.url);
    return sendJson(res, 200, { ok: true, dl: { url: dl.url, hasKey: !!dl.key } });
  }

  // ----- mods, co-owners and owners -----
  if (path === '/api/videos/mod' && req.method === 'POST') {
    if (!isMod(who)) return sendJson(res, 403, { error: 'staff', message: 'Only mods can do that.' });
    const b = await readJson(req), act = String(b.act || ''), why = cleanLine(b.why).slice(0, 140), v = byId(String(b.id || ''));
    const name = String(b.name || (v && v.by) || '');
    if (act === 'down' && v) { v.status = 'down'; v.downBy = who.name; v.downWhy = why; save(); closePartiesFor(v.id); logEvent('watch', who.name, '⛔ took down "' + v.title + '" by ' + v.by + (why ? ': ' + why : '')); }
    else if (act === 'restore' && v) { v.status = 'live'; v.downBy = ''; v.downWhy = ''; v.reports = []; save(); logEvent('watch', who.name, '✅ restored "' + v.title + '"'); }
    else if (act === 'clear' && v) { v.reports = []; save(); }
    else if (act === 'delete' && v) { if (who.role === 'mod') return sendJson(res, 403, { error: 'staff', message: 'Only owners and co-owners can delete videos for good. Take it down instead.' }); logEvent('watch', who.name, '🗑️ deleted "' + v.title + '"'); await wipe(v); }
    else if (act === 'vban' && name) {
      V.vbans[name.toLowerCase()] = { by: who.name, at: Date.now(), why };
      for (const x of V.list) if (x.by.toLowerCase() === name.toLowerCase() && x.status === 'live') { x.status = 'down'; x.downBy = who.name; x.downWhy = 'Uploader banned from videos' + (why ? ': ' + why : ''); closePartiesFor(x.id); }
      save(); logEvent('watch', who.name, '🚫 banned ' + name + ' from posting videos' + (why ? ': ' + why : ''));
    }
    else if (act === 'unvban' && name) { delete V.vbans[name.toLowerCase()]; save(); logEvent('watch', who.name, '↩️ let ' + name + ' post videos again'); }
    else if (act === 'ban' && name) {   // the whole account
      const days = Math.max(0, Math.min(365, Number(b.days) || 0));
      const target = await roleForName(name).catch(() => null);
      if (target) return sendJson(res, 403, { error: 'staff', message: 'You can’t ban a staff member.' });
      const a = await setAccountBan(name, { until: days ? Date.now() + days * 864e5 : 0, reason: why || 'Video rules', by: who.name });
      if (!a) return sendJson(res, 200, { error: 'gone', message: 'No account with that name.' });
      V.vbans[name.toLowerCase()] = { by: who.name, at: Date.now(), why };
      for (const x of V.list) if (x.by.toLowerCase() === name.toLowerCase() && x.status === 'live') { x.status = 'down'; x.downBy = who.name; x.downWhy = 'Uploader banned' + (why ? ': ' + why : ''); closePartiesFor(x.id); }
      save(); logEvent('watch', who.name, '🔨 banned ' + name + (days ? ' for ' + days + ' days' : ' for good') + (why ? ': ' + why : ''));
    }
    else return sendJson(res, 400, { error: 'bad', message: 'Unknown action.' });
    return sendJson(res, 200, { ok: true, video: v && v.status !== 'deleted' ? pub(v, who) : null, vbans: Object.keys(V.vbans) });
  }
  if (path === '/api/videos/vbans' && req.method === 'GET') {
    if (!isMod(who)) return sendJson(res, 403, { error: 'staff' });
    return sendJson(res, 200, { ok: true, vbans: Object.entries(V.vbans).map(([n, x]) => ({ name: n, by: x.by, at: x.at, why: x.why || '' })) });
  }
  sendJson(res, 404, { error: 'unknown' });
}
const viewSeen = new Map(); setInterval(() => { const cut = Date.now() - 36e5; for (const [k, t] of viewSeen) if (t < cut) viewSeen.delete(k); }, 6e5).unref();
async function wipe(v) {
  v.status = 'deleted'; save(); closePartiesFor(v.id);
  await storeDel(v.id + '.' + (v.ext || 'mp4')); if (v.thumb) await storeDel(v.id + '.jpg');
  const i = V.list.indexOf(v); if (i >= 0) V.list.splice(i, 1); save();
}

// ---------- the files: /v/<id>.mp4 and /v/<id>.jpg ----------
// With R2 the browser is sent straight to Cloudflare (free to stream). ?via=site streams it through
// ScrollHub instead, for networks that block Cloudflare's storage address.
export async function serveVideoFile(req, res, url) {
  const m = url.match(/^\/v\/([A-Za-z0-9]+)\.(mp4|webm|jpg)$/); if (!m) return false;
  const v = byId(m[1]); const who = m[2] === 'jpg' ? null : await whoami(req);
  if (!v || v.status === 'deleted' || (m[2] !== 'jpg' && v.status !== 'live' && !isMod(who) && !(who && who.id === v.byId))) { res.writeHead(404); res.end(); return true; }
  const key = v.id + '.' + m[2], type = m[2] === 'jpg' ? 'image/jpeg' : m[2] === 'webm' ? 'video/webm' : 'video/mp4';
  const via = new URL(req.url || url, 'http://x').searchParams.get('via') === 'site';
  if (r2() && !via) { res.writeHead(302, { Location: presign('GET', key, 6 * 3600, { 'response-content-type': type, 'response-cache-control': 'private, max-age=21600' }), 'Cache-Control': 'private, max-age=600' }); res.end(); return true; }
  if (r2()) {
    const h = {}; if (req.headers.range) h.Range = req.headers.range;
    const gu = presign('GET', key, 600); (gu.startsWith('http:') ? http : https).get(gu, { headers: h }, (up) => {
      const out = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600' };
      for (const k of ['content-length', 'content-range', 'etag', 'last-modified']) if (up.headers[k]) out[k] = up.headers[k];
      res.writeHead(up.statusCode, out); up.pipe(res);
    }).on('error', () => { try { res.writeHead(502); res.end(); } catch (e) {} });
    return true;
  }
  const file = join(LOCAL, key); let st; try { st = fs.statSync(file); } catch (e) { res.writeHead(404); res.end(); return true; }
  const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
  if (r) {
    const start = r[1] ? Number(r[1]) : Math.max(0, st.size - Number(r[2])), end = r[1] && r[2] ? Math.min(Number(r[2]), st.size - 1) : st.size - 1;
    if (start >= st.size) { res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }); res.end(); return true; }
    res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes ' + start + '-' + end + '/' + st.size, 'Content-Length': end - start + 1 });
    fs.createReadStream(file, { start, end }).pipe(res);
  } else { res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': st.size }); fs.createReadStream(file).pipe(res); }
  return true;
}

// ---------- watch parties: /watch-ws ----------
const wss = new WebSocketServer({ noServer: true });
const parties = new Map();   // code -> party
const CODE = 'BCDFGHJKLMNPQRSTVWXZ';
function newCode() { let c; do { c = ''; for (let i = 0; i < 5; i++) c += CODE[crypto.randomInt(CODE.length)]; } while (parties.has(c)); return c; }
function nowSt(p) { const s = p.st; return { playing: s.playing, t: s.playing ? s.t + (Date.now() - s.at) / 1000 : s.t }; }
function partyView(p) {
  const members = []; const seen = new Set();
  for (const ws of p.socks) if (!seen.has(ws.uid)) { seen.add(ws.uid); members.push({ uid: ws.uid, name: ws.uname, host: ws.uid === p.host }); }
  const v = p.video ? byId(p.video) : null;
  return { code: p.code, host: p.host, hostName: p.hostName, open: p.open, members, video: v && v.status === 'live' ? { id: v.id, title: v.title, file: '/v/' + v.id + '.' + (v.ext || 'mp4'), thumb: v.thumb ? '/v/' + v.id + '.jpg' : '', dur: v.dur || 0 } : null, st: Object.assign(nowSt(p), { now: Date.now() }) };
}
function partyList() {
  const out = [];
  for (const p of parties.values()) if (p.open && p.socks.size) { const pv = partyView(p); out.push({ code: p.code, hostName: p.hostName, count: pv.members.length, video: pv.video ? { title: pv.video.title, thumb: pv.video.thumb } : null }); }
  return out.slice(0, 30);
}
function cast(p, obj, except) { const s = JSON.stringify(obj); for (const ws of p.socks) if (ws !== except && ws.readyState === 1) { try { ws.send(s); } catch (e) {} } }
function castParty(p) { cast(p, { t: 'party', party: partyView(p) }); }
function sysMsg(p, text) { const m = { id: rid(8), sys: true, text, at: Date.now() }; p.chat.push(m); if (p.chat.length > 60) p.chat.shift(); cast(p, { t: 'chat', msg: m }); }
function leave(ws) {
  const p = ws.party && parties.get(ws.party); ws.party = null; if (!p) return;
  p.socks.delete(ws);
  const still = [...p.socks].some((s) => s.uid === ws.uid);
  if (!still) sysMsg(p, ws.uname + ' left the party');
  if (!p.socks.size) { parties.delete(p.code); return; }
  if (p.host === ws.uid && !still) { const next = [...p.socks][0]; p.host = next.uid; p.hostName = next.uname; sysMsg(p, next.uname + ' is the party leader now'); }
  castParty(p);
}
function closePartiesFor(videoId) {
  for (const p of parties.values()) if (p.video === videoId) { p.video = null; p.st = { playing: false, t: 0, at: Date.now() }; sysMsg(p, 'That video was taken down.'); castParty(p); }
}
export function handleWatchUpgrade(req, socket, head) {
  let tok = ''; try { tok = new URL(req.url, 'http://x').searchParams.get('t') || ''; } catch (e) {}
  Promise.resolve(tok ? sessionFromToken(tok) : resolveSession(req)).then((auth) => {
    if (!auth) { try { socket.destroy(); } catch (e) {} return; }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.uid = auth.id; ws.uname = auth.username; ws.party = null; ws.chatSt = {};
      ws.alive = true; ws.on('pong', () => { ws.alive = true; });
      const send = (o) => { try { ws.send(JSON.stringify(o)); } catch (e) {} };
      send({ t: 'hello', now: Date.now() });
      ws.on('message', (raw) => {
        let d; try { d = JSON.parse(String(raw)); } catch (e) { return; }
        const p = ws.party && parties.get(ws.party), host = p && p.host === ws.uid;
        if (d.t === 'time') return send({ t: 'time', now: Date.now(), c: d.c });
        if (d.t === 'create') {
          leave(ws); const code = newCode();
          const np = { code, host: ws.uid, hostName: ws.uname, open: d.open !== false, socks: new Set([ws]), video: null, st: { playing: false, t: 0, at: Date.now() }, chat: [] };
          const v = d.video && byId(String(d.video)); if (v && v.status === 'live') np.video = v.id;
          parties.set(code, np); ws.party = code; sysMsg(np, ws.uname + ' started the party'); castParty(np); send({ t: 'chatlog', chat: np.chat });
          return;
        }
        if (d.t === 'join') {
          const np = parties.get(String(d.code || '').toUpperCase().trim()); if (!np) return send({ t: 'err', message: 'No party with that code. It may have ended.' });
          if (np.socks.size >= 16 && ![...np.socks].some((s) => s.uid === ws.uid)) return send({ t: 'err', message: 'That party is full (16 people).' });
          if (ws.party !== np.code) leave(ws);
          const was = [...np.socks].some((s) => s.uid === ws.uid); np.socks.add(ws); ws.party = np.code;
          if (!was) sysMsg(np, ws.uname + ' joined the party');
          send({ t: 'chatlog', chat: np.chat }); castParty(np); return;
        }
        if (d.t === 'leave') { leave(ws); return send({ t: 'left' }); }
        if (!p) return;
        if (d.t === 'chat') {
          const r = chatSay({ scope: 'watch', place: 'watch', cid: ws.uid, nick: ws.uname, st: ws.chatSt }, d.text);
          if (!r.ok) { if (r.err) send({ t: 'err', message: r.err }); return; }
          const m = { id: rid(8), uid: ws.uid, name: ws.uname, text: r.text, at: Date.now() }; p.chat.push(m); if (p.chat.length > 60) p.chat.shift(); cast(p, { t: 'chat', msg: m }); return;
        }
        if (d.t === 'react' && typeof d.e === 'string' && ['😂', '🔥', '😮', '❤️', '👏', '💀'].includes(d.e)) { cast(p, { t: 'react', e: d.e, name: ws.uname }); return; }
        if (!host) return;   // everything below is for the party leader
        if (d.t === 'load') { const v = byId(String(d.id || '')); if (!v || v.status !== 'live') return send({ t: 'err', message: 'That video can’t be played.' }); p.video = v.id; p.st = { playing: false, t: 0, at: Date.now() }; sysMsg(p, ws.uname + ' put on “' + v.title + '”'); castParty(p); return; }
        if (d.t === 'play' || d.t === 'pause' || d.t === 'seek') {
          const t = Math.max(0, Number(d.time) || 0);
          p.st = { playing: d.t === 'play' ? true : d.t === 'pause' ? false : p.st.playing, t, at: Date.now() };
          cast(p, { t: 'sync', st: Object.assign(nowSt(p), { now: Date.now() }), by: ws.uname, kind: d.t }); return;
        }
        if (d.t === 'open') { p.open = !!d.open; castParty(p); return; }
        if (d.t === 'lead') { const target = [...p.socks].find((s) => s.uid === d.uid); if (target) { p.host = target.uid; p.hostName = target.uname; sysMsg(p, target.uname + ' is the party leader now'); castParty(p); } return; }
        if (d.t === 'kick') { for (const s of [...p.socks]) if (s.uid === d.uid && s.uid !== ws.uid) { p.socks.delete(s); s.party = null; try { s.send(JSON.stringify({ t: 'kicked' })); } catch (e) {} } sysMsg(p, 'Someone was removed from the party'); castParty(p); return; }
      });
      ws.on('close', () => leave(ws));
    });
  });
}
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { try { ws.terminate(); } catch (e) {} continue; } ws.alive = false; try { ws.ping(); } catch (e) {} } }, 30000).unref();
