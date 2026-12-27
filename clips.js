/* Game clips: 15-second MP4s players record in a game (dist/shclip.js) and share as a link.
   Files live on disk in .data/clips (<id>.mp4 and <id>.jpg); the list is .data/clips.json.
   /clip/<id> is the share page (with a preview card for Discord, iMessage and so on),
   /clips/<id>.mp4 streams the video (with seeking), /clips/<id>.jpg is the thumbnail. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data');
const CD = path.join(DIR, 'clips'), FILE = path.join(DIR, 'clips.json');
const MAX_BYTES = 14 * 1048576, MAX_THUMB = 600 * 1024, PER_USER = 30, DISK_CAP = 4 * 1024 * 1048576;
const GAMES = { bw: 'Bedwars', bedwars: 'Bedwars', traitor: 'Starship Traitor', royale: 'Royale', race: 'Racing', spleef: 'Spleef', hide: 'Hide and Seek', duel: 'Duels', murder: 'Murder Mystery', build: 'Build Battle', hub: 'the Games hub', casino: 'Scrolls Casino' };
const PLAY = { traitor: '/arcade?play=traitor', casino: '/casino2/' };
let L = {};
try { if (fs.existsSync(FILE)) L = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) {}
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = null; try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(L)); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }, 1500); }
function used() { let n = 0; for (const id in L) n += L[id].bytes || 0; return n; }
function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }
function pub(c) { return { id: c.id, title: c.title, game: c.game, gameName: GAMES[c.game] || 'ScrollHub', by: c.by, secs: c.secs, created: c.created, views: c.views || 0, url: '/clip/' + c.id, video: '/clips/' + c.id + '.mp4', thumb: c.thumb ? '/clips/' + c.id + '.jpg' : null }; }
function readRaw(req, max) {
  return new Promise((resolve, reject) => { const bits = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > max) { reject(new Error('big')); req.destroy(); } else bits.push(d); }); req.on('end', () => resolve(Buffer.concat(bits))); req.on('error', reject); });
}
function json(res, code, o) { res.writeHead(code, { 'Content-Type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); }

export function clipsFor(uid) { return Object.values(L).filter((c) => c.uid === uid).sort((a, b) => b.created - a.created).map(pub); }
export function recentClips(n) { return Object.values(L).sort((a, b) => b.created - a.created).slice(0, n || 60).map(pub); }
export function deleteClip(id, user, staff) {
  const c = L[id]; if (!c) return { error: 'missing', message: 'No such clip.' };
  if (!staff && (!user || user.id !== c.uid)) return { error: 'mine', message: 'That clip isn’t yours.' };
  delete L[id]; for (const ext of ['mp4', 'jpg']) { try { fs.unlinkSync(path.join(CD, id + '.' + ext)); } catch (e) {} }
  save(); return { ok: true };
}
export function clipStats() { return { count: Object.keys(L).length, bytes: used(), cap: DISK_CAP }; }

// returns true when it handled the request
export async function handleClips(url, req, res, user, isStaff, origin) {
  const q = url.indexOf('?'), p = q < 0 ? url : url.slice(0, q), qs = new URLSearchParams(q < 0 ? '' : url.slice(q + 1));
  if (p === '/api/clips' && req.method === 'POST') {
    if (!user) return json(res, 401, { error: 'login', message: 'Sign in to share clips.' }), true;
    if (Object.values(L).filter((c) => c.uid === user.id).length >= PER_USER) return json(res, 400, { error: 'limit', message: 'You have ' + PER_USER + ' clips. Delete one in Settings > App to share more.' }), true;
    if (used() > DISK_CAP) return json(res, 503, { error: 'full', message: 'Clip storage is full right now. Try again later.' }), true;
    let buf; try { buf = await readRaw(req, MAX_BYTES); } catch (e) { return json(res, 413, { error: 'big', message: 'That clip is too big to upload.' }), true; }
    if (buf.length < 1000 || buf.toString('latin1', 4, 8) !== 'ftyp') return json(res, 400, { error: 'bad', message: 'That isn’t a video.' }), true;
    const id = crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x');
    fs.mkdirSync(CD, { recursive: true }); fs.writeFileSync(path.join(CD, id + '.mp4'), buf);
    const game = String(qs.get('game') || '').replace(/[^a-z0-9]/g, '').slice(0, 16);
    L[id] = { id, uid: user.id, by: user.username, game, title: String(qs.get('title') || '').replace(/[\u0000-\u001f]/g, '').slice(0, 60) || (GAMES[game] || 'ScrollHub') + ' clip', secs: Math.max(1, Math.min(60, Number(qs.get('secs')) || 15)), w: Number(qs.get('w')) || 0, h: Number(qs.get('h')) || 0, bytes: buf.length, created: Date.now(), views: 0, thumb: false };
    save(); return json(res, 200, { ok: true, id, clip: pub(L[id]) }), true;
  }
  let m = p.match(/^\/api\/clips\/([A-Za-z0-9]{6,12})\/(thumb|delete)$/);
  if (m && req.method === 'POST') {
    const c = L[m[1]]; if (!c) return json(res, 404, { error: 'missing' }), true;
    if (m[2] === 'delete') { const r = deleteClip(m[1], user, isStaff); return json(res, r.ok ? 200 : 403, r), true; }
    if (!user || user.id !== c.uid || c.thumb) return json(res, 403, { error: 'mine' }), true;
    let buf; try { buf = await readRaw(req, MAX_THUMB); } catch (e) { return json(res, 413, { error: 'big' }), true; }
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return json(res, 400, { error: 'bad' }), true;
    fs.writeFileSync(path.join(CD, c.id + '.jpg'), buf); c.thumb = true; c.bytes += buf.length; save();
    return json(res, 200, { ok: true }), true;
  }
  if (p === '/api/clips/mine' && req.method === 'GET') { if (!user) return json(res, 200, { ok: true, clips: [] }), true; return json(res, 200, { ok: true, clips: clipsFor(user.id) }), true; }
  m = p.match(/^\/clips\/([A-Za-z0-9]{6,12})\.(mp4|jpg)$/);
  if (m && (req.method === 'GET' || req.method === 'HEAD')) {
    const c = L[m[1]], f = path.join(CD, m[1] + '.' + m[2]);
    if (!c || !fs.existsSync(f)) { res.writeHead(404); res.end(); return true; }
    const size = fs.statSync(f).size, type = m[2] === 'mp4' ? 'video/mp4' : 'image/jpeg', range = req.headers.range;
    const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'cache-control': 'public, max-age=604800' };
    const rm = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    if (rm) {
      let a = rm[1] === '' ? size - Number(rm[2]) : Number(rm[1]), b = rm[1] !== '' && rm[2] !== '' ? Number(rm[2]) : size - 1;
      if (!(a >= 0 && a <= b && b < size)) { res.writeHead(416, { 'Content-Range': 'bytes */' + size }); res.end(); return true; }
      res.writeHead(206, Object.assign(base, { 'Content-Range': 'bytes ' + a + '-' + b + '/' + size, 'Content-Length': b - a + 1 }));
      if (req.method === 'HEAD') { res.end(); return true; }
      fs.createReadStream(f, { start: a, end: b }).pipe(res); return true;
    }
    res.writeHead(200, Object.assign(base, { 'Content-Length': size })); if (req.method === 'HEAD') { res.end(); return true; }
    fs.createReadStream(f).pipe(res); return true;
  }
  m = p.match(/^\/clip\/([A-Za-z0-9]{6,12})$/);
  if (m && req.method === 'GET') {
    const c = L[m[1]];
    if (!c) { res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(page('Clip not found', '<div class="none"><h1>This clip is gone</h1><p>It was deleted, or the link is wrong.</p><a class="go" href="/">Go to ScrollHub</a></div>', {})); return true; }
    c.views = (c.views || 0) + 1; save();
    const game = GAMES[c.game] || 'ScrollHub', play = PLAY[c.game] || '/arcade', full = (origin || '') + '/clip/' + c.id;
    const og = { title: c.title, desc: c.by + ' on ScrollHub · ' + game, image: c.thumb ? (origin || '') + '/clips/' + c.id + '.jpg' : '', video: (origin || '') + '/clips/' + c.id + '.mp4', url: full, w: c.w, h: c.h };
    const body = '<main><video src="/clips/' + c.id + '.mp4" ' + (c.thumb ? 'poster="/clips/' + c.id + '.jpg" ' : '') + 'controls autoplay muted loop playsinline></video>' +
      '<div class="meta"><div><h1>' + esc(c.title) + '</h1><p>' + esc(c.by) + ' · ' + esc(game) + ' · ' + new Date(c.created).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' + (c.views === 1 ? '1 view' : c.views + ' views') + '</p></div>' +
      '<a class="go" href="' + esc(play) + '">Play ' + esc(game) + ' on ScrollHub</a></div>' +
      '<div class="share"><input readonly value="' + esc(full) + '" aria-label="Link to this clip"><button type="button" id="cp">Copy link</button></div></main>';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(page(c.title + ' · ScrollHub', body, og)); return true;
  }
  return false;
}

function page(title, body, og) {
  const metas = og.title ? [
    ['og:type', og.video ? 'video.other' : 'website'], ['og:site_name', 'ScrollHub'], ['og:title', og.title], ['og:description', og.desc], ['og:url', og.url],
    og.image ? ['og:image', og.image] : null, og.video ? ['og:video', og.video] : null, og.video ? ['og:video:type', 'video/mp4'] : null,
    og.w ? ['og:video:width', og.w] : null, og.h ? ['og:video:height', og.h] : null, ['twitter:card', og.image ? 'summary_large_image' : 'summary']
  ].filter(Boolean).map(([k, v]) => '<meta property="' + k + '" content="' + esc(v) + '">').join('') : '';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title>' + metas +
    '<style>:root{color-scheme:dark}body{margin:0;min-height:100vh;background:radial-gradient(1200px 700px at 50% -10%,#2a1458,#0b0618 70%);color:#ece6ff;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:24px 16px;box-sizing:border-box}' +
    'main,.none{max-width:960px;margin:0 auto}video{width:100%;max-height:72vh;border-radius:18px;background:#000;display:block;box-shadow:0 20px 50px rgba(0,0,0,.5),0 0 0 3px #1b1636}' +
    '.meta{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin:16px 0}.meta h1{margin:0;font-size:24px;line-height:1.2}.meta p{margin:4px 0 0;color:#b9aee6;font-size:14px}' +
    '.go{display:inline-block;padding:12px 18px;border-radius:14px;background:#ffd166;color:#1b1636;font-weight:800;text-decoration:none;box-shadow:0 4px 0 #1b1636}.go:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '.share{display:flex;gap:8px}.share input{flex:1;min-width:0;border-radius:12px;border:2px solid #3e3180;background:#1d1640;color:#fff;padding:10px 12px;font:inherit}.share button{border:0;border-radius:12px;padding:10px 14px;background:#33286a;color:#fff;font-weight:700;cursor:pointer}' +
    '.none{text-align:center;padding-top:12vh}.none h1{font-size:30px}.brand{display:block;text-align:center;margin-top:28px;color:#8f84c4;font-size:13px;text-decoration:none}</style></head><body>' + body +
    '<a class="brand" href="/">ScrollHub</a><script>var b=document.getElementById("cp");if(b)b.onclick=function(){var i=document.querySelector(".share input");(navigator.clipboard?navigator.clipboard.writeText(i.value):Promise.reject()).then(function(){b.textContent="Copied"},function(){i.select()})}</script></body></html>';
}
