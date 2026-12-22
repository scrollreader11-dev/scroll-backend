// ============================================================
//  Move the site to a new Upstash database from the owner's own computer (tools/switch-database.bat),
//  without opening the server terminal.
//   • Proof of ownership: the CURRENT database token, which only the Upstash account owner can see.
//   • Tokens and the backup file are encrypted on the owner's computer with a key made fresh every time the
//     server starts (RSA-OAEP for the tokens, AES-256 for the file), so they never cross the network readable.
//   • The new URL and token are saved in .data/db.env (only this server's user can read it), which wins over
//     /etc/scrollhub.env. setup/settings.sh deletes it, so the terminal setup always takes over again.
//  Routes: GET /api/setup/key   POST /api/setup/db   POST /api/setup/restore
// ============================================================
import crypto from 'node:crypto';
import fs from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseBackup, restoreAll } from './backup.js';

const DIR = process.env.KV_MIRROR_DIR || join(dirname(fileURLToPath(import.meta.url)), '.data');
const FILE = join(DIR, 'db.env');
const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = publicKey.export({ format: 'jwk' });
const b64 = (s) => Buffer.from(s, 'base64url').toString('base64');
const tries = new Map();   // ip -> [times]
let busy = false;

const curToken = () => process.env.UPSTASH_REDIS_REST_TOKEN || '';
const curHost = () => { try { return new URL(process.env.UPSTASH_REDIS_REST_URL || '').hostname; } catch (e) { return ''; } };
function unseal(s) { return crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha1' }, Buffer.from(String(s || ''), 'base64')); }
function sameSecret(a, b) { const x = crypto.createHash('sha256').update(a).digest(), y = crypto.createHash('sha256').update(b).digest(); return a.length > 0 && b.length > 0 && crypto.timingSafeEqual(x, y); }
function limited(ip) { const now = Date.now(), a = (tries.get(ip) || []).filter((t) => now - t < 10 * 60000); a.push(now); tries.set(ip, a); return a.length > 6; }

export async function handleDbSwitch(req, res, url, { sendJson, clientIp, logEvent }) {
  if (url === '/api/setup/key' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, n: b64(jwk.n), e: b64(jwk.e), db: curHost() }), true;
  }
  if (url === '/api/setup/db' && req.method === 'POST') {
    const ip = clientIp(req);
    if (limited(ip)) return sendJson(res, 429, { ok: false, message: 'Too many tries. Wait 10 minutes.' }), true;
    let body = ''; for await (const c of req) { body += c; if (body.length > 20000) break; }
    let b; try { b = JSON.parse(body); } catch (e) { return sendJson(res, 400, { ok: false, message: 'Bad request.' }), true; }
    let oldTok, newTok;
    try { oldTok = unseal(b.old).toString('utf8').trim(); newTok = unseal(b.tok).toString('utf8').trim(); }
    catch (e) { return sendJson(res, 400, { ok: false, message: 'Could not read the keys. The site may have restarted: run the file again.' }), true; }
    if (!curToken()) return sendJson(res, 400, { ok: false, message: 'This server has no database token set yet. Use the server terminal setup instead.' }), true;
    if (!sameSecret(oldTok, curToken())) { console.log('dbswitch: wrong current token from', ip); return sendJson(res, 403, { ok: false, message: 'That OLD token is not the one this site uses now. Copy it from the OLD database page in Upstash.' }), true; }
    const newUrl = String(b.url || '').trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');
    if (!/^https:\/\/[a-z0-9-]+\.upstash\.io$/i.test(newUrl) && process.env.DBSWITCH_TEST_ANY_URL !== '1') return sendJson(res, 400, { ok: false, message: 'The new URL should look like https://name-12345.upstash.io' }), true;
    if (!/^[A-Za-z0-9_=-]{20,400}$/.test(newTok)) return sendJson(res, 400, { ok: false, message: 'The new token does not look right. Copy the REST TOKEN (not the read-only one) again.' }), true;
    try {
      const r = await fetch(newUrl, { method: 'POST', headers: { Authorization: 'Bearer ' + newTok, 'Content-Type': 'application/json' }, body: '["PING"]', signal: AbortSignal.timeout(10000) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || String(j.result).toUpperCase() !== 'PONG') return sendJson(res, 400, { ok: false, message: 'The new database did not accept that token (' + ((j && j.error) || r.status) + ').' }), true;
    } catch (e) { return sendJson(res, 400, { ok: false, message: 'Could not reach the new database: ' + e.message }), true; }
    try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE, 'UPSTASH_REDIS_REST_URL=' + newUrl + '\nUPSTASH_REDIS_REST_TOKEN=' + newTok + '\n', { mode: 0o600 }); fs.chmodSync(FILE, 0o600); }
    catch (e) { return sendJson(res, 500, { ok: false, message: 'Could not save the settings: ' + e.message }), true; }
    console.log('dbswitch: moving to the database at', new URL(newUrl).hostname, '- restarting');
    try { logEvent && logEvent('coins', 'Owner', 'Moved the site to a new database'); } catch (e) {}
    sendJson(res, 200, { ok: true, db: new URL(newUrl).hostname, message: 'Saved. The site is restarting on the new database.' });
    setTimeout(() => process.exit(0), 1500);   // systemd starts it again with the new database
    return true;
  }
  if (url === '/api/setup/restore' && req.method === 'POST') {
    const ip = clientIp(req);
    if (limited(ip)) return sendJson(res, 429, { ok: false, message: 'Too many tries. Wait 10 minutes.' }), true;
    if (busy) return sendJson(res, 409, { ok: false, message: 'A restore is already running.' }), true;
    let tok, key;
    try { tok = unseal(req.headers['x-auth']).toString('utf8').trim(); key = unseal(req.headers['x-key']); }
    catch (e) { req.resume(); return sendJson(res, 400, { ok: false, message: 'Could not read the keys. The site may have restarted: run the file again.' }), true; }
    if (!curToken() || !sameSecret(tok, curToken())) { req.resume(); return sendJson(res, 403, { ok: false, message: 'That token is not the one this site uses now.' }), true; }
    if (key.length !== 48) { req.resume(); return sendJson(res, 400, { ok: false, message: 'Bad key.' }), true; }
    busy = true;
    try {
      const parts = []; let n = 0;
      for await (const c of req) { n += c.length; if (n > 400 * 1048576) throw new Error('That file is too big.'); parts.push(c); }
      const d = crypto.createDecipheriv('aes-256-cbc', key.subarray(0, 32), key.subarray(32, 48));
      const plain = Buffer.concat([d.update(Buffer.concat(parts)), d.final()]);
      const o = await parseBackup(plain);
      console.log('dbswitch: restoring', o.count, 'items from the owner\'s file');
      const r = await restoreAll(o);
      return sendJson(res, 200, { ok: !!r.ok, restored: r.restored, failed: r.failed, message: r.message || '' }), true;
    } catch (e) { busy = false; return sendJson(res, 400, { ok: false, message: e.message }), true; }
  }
  return false;
}
