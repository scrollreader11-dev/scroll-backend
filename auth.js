// ============================================================
// ScrollHub Auth — username/password accounts with durable sessions.
// Accounts and sessions live in Upstash KV so they survive redeploys
// and move with the data if the site is ever rehosted.
// Identity for the rest of the app is derived from the signed session
// cookie (sh_sid), so sh_cid/sh_nick can no longer be forged.
// ============================================================
import { badName } from './chatguard.js';
import { realIp } from './ip.js';
import crypto from 'node:crypto';
import { kvMeter } from './kvguard.js';

const KV_URL = (process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const KV_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || '';
const kvEnabled = !!(KV_URL && KV_TOKEN);
const kvHealth = { ok: true, error: '', at: 0, lastOk: 0 };
async function kv(cmd) {
  if (!kvEnabled) return null;
  let r, j;
  try {
    r = await fetch(KV_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + KV_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
    j = await r.json().catch(() => null);
  } catch (e) { Object.assign(kvHealth, { ok: false, error: 'no answer: ' + e.message, at: Date.now() }); throw e; }
  if (!r.ok || (j && j.error)) { Object.assign(kvHealth, { ok: false, error: 'HTTP ' + r.status + ' ' + String((j && j.error) || '').slice(0, 200), at: Date.now() }); throw new Error('kv ' + r.status + ' ' + ((j && j.error) || '')); }
  kvHealth.ok = true; kvHealth.lastOk = Date.now();
  if (j && j.error) throw new Error('kv ' + j.error);   // e.g. a request limit: never read that as "no such account"
  return j ? j.result : null;
}
async function kvGet(k) { const v = await kv(['GET', k]); return typeof v === 'string' ? v : null; }
async function kvSet(k, v) { await kv(['SET', k, v]); }
async function kvDel(k) { await kv(['DEL', k]); }

// ---- in-memory caches (KV is the source of truth) ----
const sessions = new Map(); // token -> { id, username, exp }
const acctCache = new Map(); // usernameLower -> account

const SESSION_MS = 120 * 24 * 3600 * 1000; // ~4 months
const USER_RE = /^[a-zA-Z0-9_]{3,20}$/;

function normUser(u) { return String(u || '').trim(); }
function userKey(u) { return 'sh:acct:' + normUser(u).toLowerCase(); }
function sessKey(t) { return 'sh:sess:' + t; }

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}
function makeAccount(username, password) {
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    id: 'u_' + crypto.randomBytes(10).toString('hex'),
    username: normUser(username),
    salt,
    hash: hashPassword(password, salt),
    createdAt: Date.now(),
  };
}
function verifyPassword(acct, password) {
  try {
    const h = hashPassword(password, acct.salt);
    const a = Buffer.from(h, 'hex'), b = Buffer.from(acct.hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch (e) { return false; }
}

// ---- password recovery ----
// No email on file, so recovery works with a one-time-shown recovery code (kept by the player) or a short-lived
// code from staff. Either one lets the player pick a new password.
const RC_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(groups) {
  const b = crypto.randomBytes(groups * 4); let o = '';
  for (let i = 0; i < b.length; i++) { if (i && i % 4 === 0) o += '-'; o += RC_ALPHA[b[i] % RC_ALPHA.length]; }
  return o;
}
const normCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function hashCode(code, salt) { return crypto.scryptSync(normCode(code), salt, 32).toString('hex'); }
function codeMatches(rec, code) {
  try {
    if (!rec || !rec.hash || normCode(code).length < 8) return false;
    const a = Buffer.from(hashCode(code, rec.salt), 'hex'), b = Buffer.from(rec.hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch (e) { return false; }
}
function issueRecovery(acct) { const code = newCode(4), salt = crypto.randomBytes(12).toString('hex'); acct.rec = { salt, hash: hashCode(code, salt), ts: Date.now() }; return code; }
// Owner tool: a one-hour code the player can use on the "Forgot password" screen.
export async function staffResetCode(username) {
  const a = await accountByName(username); if (!a) return null;
  const code = newCode(3), salt = crypto.randomBytes(12).toString('hex');
  a.reset = { salt, hash: hashCode(code, salt), exp: Date.now() + 3600 * 1000 };
  await putAccount(a); return code;
}
const recoverTries = new Map(); // "u:name" / "ip:addr" -> { n, ts }
function recoverBlocked(keys) { const now = Date.now(); for (const k of keys) { const t = recoverTries.get(k); if (t && now - t.ts < 15 * 60 * 1000 && t.n >= 8) return true; } return false; }
function recoverFail(keys) { const now = Date.now(); for (const k of keys) { const t = recoverTries.get(k); if (!t || now - t.ts >= 15 * 60 * 1000) recoverTries.set(k, { n: 1, ts: now }); else t.n++; } if (recoverTries.size > 5000) recoverTries.clear(); }

async function getAccount(username) {
  const key = normUser(username).toLowerCase();
  if (acctCache.has(key)) return acctCache.get(key);
  try { const raw = await kvGet(userKey(username)); if (raw) { const a = JSON.parse(raw); acctCache.set(key, a); return a; } } catch (e) {}
  return null;
}
// Like getAccount, but throws when the database can't be reached, so a hiccup is never mistaken for a free username.
async function getAccountStrict(username) {
  const key = normUser(username).toLowerCase();
  if (acctCache.has(key)) return acctCache.get(key);
  if (!kvEnabled) return null;
  const raw = await kvGet(userKey(username));
  if (!raw) return null;
  const a = JSON.parse(raw); acctCache.set(key, a); return a;
}
// Only creates the account if nobody has that name yet (atomic in the database).
async function createAccountOnce(acct) {
  if (!kvEnabled) { if (acctCache.has(acct.username.toLowerCase())) return false; await putAccount(acct); return true; }
  const r = await kv(['SET', userKey(acct.username), JSON.stringify(acct), 'NX']);
  if (r !== 'OK') return false;
  acctCache.set(acct.username.toLowerCase(), acct); patchList(acct); return true;
}
// Owner tool: point an account back at an older profile id (its Scrolls, items and stats are keyed by id).
export async function relinkAccount(username, id) {
  const a = await getAccountStrict(username);
  if (!a) return { error: 'no-account', message: 'No account with that username.' };
  const old = a.id; a.id = String(id); a.revokedBefore = Date.now();
  await kvSet(userKey(a.username), JSON.stringify(a)); acctCache.set(a.username.toLowerCase(), a);
  for (const [tok, sess] of sessions) if (sess.username.toLowerCase() === a.username.toLowerCase()) sessions.delete(tok);
  return { ok: true, username: a.username, from: old, to: a.id };
}
let oldAccountHook = null;
const claimTries = new Map();
export function setOldAccountHook(h) { oldAccountHook = h; }
// Owner tool: merge one account into another without anyone's password.
// from = a username. which: 'auto' (a live account with that name, else the one set aside at the reset), 'live' or 'old'.
// Merging a name into itself brings back that name's pre-reset account.
export async function adminMergeAccounts(intoName, fromName, which) {
  const into = await getAccountStrict(normUser(intoName)).catch(() => null);
  if (!into) return { error: 'no-account', message: 'There is no account named ' + intoName + '.' };
  if (into.mergedInto) return { error: 'merged', message: into.username + ' was itself merged into ' + into.mergedInto + '. Pick that account instead.' };
  const name = normUser(fromName); if (!USER_RE.test(name)) return { error: 'bad', message: 'Type the username to merge.' };
  if (!oldAccountHook) return { error: 'busy', message: 'The casino is still starting. Try again in a moment.' };
  const oldKey = 'sh:oldacct:' + name.toLowerCase();
  let old = null; try { old = JSON.parse((await kvGet(oldKey)) || 'null'); } catch (e) { return { error: 'busy', message: 'The database did not answer. Try again.' }; }
  const oldFree = !!(old && old.acct && !old.claimed && old.acct.id !== into.id);
  const same = name.toLowerCase() === into.username.toLowerCase();
  const other = same ? null : await getAccountStrict(name).catch(() => null);
  const useOld = same || which === 'old' || (which !== 'live' && !(other && !other.mergedInto));
  if (useOld) {
    if (!oldFree) return { error: 'none', message: same ? 'There is no pre-reset account named ' + into.username + ' waiting to be merged.' : 'There is no pre-reset account named ' + name + ' waiting to be merged.' };
    if (same) {   // the same name: the old account's id becomes this account's id again, so friends and creations reconnect
      const fromId = into.id, toId = old.acct.id;
      oldAccountHook.combine(toId, fromId);
      into.id = toId; into.revokedBefore = Date.now(); into.claimedOld = { from: fromId, at: Date.now(), by: 'staff' };
      await kvSet(userKey(into.username), JSON.stringify(into)); acctCache.set(into.username.toLowerCase(), into);
      for (const [tok, ss] of sessions) if (ss.username.toLowerCase() === into.username.toLowerCase()) sessions.delete(tok);
    } else oldAccountHook.combine(into.id, old.acct.id);
    old.claimed = Date.now(); old.claimedBy = into.username; old.byStaff = true; await kvSet(oldKey, JSON.stringify(old));
    return { ok: true, merged: name + ' (before the reset)', into: into.username, signedOut: same };
  }
  if (!other) return { error: 'no-account', message: 'There is no account named ' + name + '.' };
  if (other.mergedInto) return { error: 'merged', message: other.username + ' was already merged into ' + other.mergedInto + '.' };
  if (other.id === into.id) return { error: 'same', message: 'Those are the same account.' };
  if (await roleForName(other.username)) return { error: 'staff', message: 'Take ' + other.username + '\'s staff role away first. Staff accounts can\'t be merged.' };
  oldAccountHook.combine(into.id, other.id);
  other.mergedInto = into.username; other.revokedBefore = Date.now();
  await kvSet(userKey(other.username), JSON.stringify(other)); acctCache.set(other.username.toLowerCase(), other);
  for (const [tok, ss] of sessions) if (ss.username.toLowerCase() === other.username.toLowerCase()) sessions.delete(tok);
  return { ok: true, merged: other.username, into: into.username };
}
// What a name could be merged from: a live account and/or a pre-reset account waiting to be claimed.
export async function adminMergeInfo(name) {
  const n = normUser(name); if (!USER_RE.test(n)) return { live: null, old: null };
  const live = await getAccountStrict(n).catch(() => null);
  let old = null; try { old = JSON.parse((await kvGet('sh:oldacct:' + n.toLowerCase())) || 'null'); } catch (e) {}
  const info = (id) => { try { return oldAccountHook && oldAccountHook.info(id); } catch (e) { return null; } };
  return { live: live ? { username: live.username, mergedInto: live.mergedInto || '', profile: info(live.id) } : null, old: old && old.acct && !old.claimed ? { username: old.acct.username, profile: info(old.acct.id) } : null };
}
export async function accountId(username) { const a = await getAccountStrict(username); return a ? a.id : null; }
function summarize(a) { return { username: a.username, id: a.id, createdAt: a.createdAt || 0, lastSeen: a.lastSeen || 0, role: isOwnerName(a.username) ? 'owner' : (a.role === 'coowner' ? 'coowner' : a.role === 'mod' ? 'mod' : null), ban: accountBan(a) }; }
function patchList(a) { // keep the cached all-accounts list fresh without rescanning
  if (!scanList) return;
  const i = scanList.findIndex((x) => x.username.toLowerCase() === a.username.toLowerCase());
  if (i >= 0) scanList[i] = summarize(a); else scanList.push(summarize(a));
}
async function putAccount(acct) {
  acctCache.set(acct.username.toLowerCase(), acct); patchList(acct);
  try { await kvSet(userKey(acct.username), JSON.stringify(acct)); } catch (e) {}
}

async function createSession(acct) {
  const token = crypto.randomBytes(24).toString('hex');
  const sess = { id: acct.id, username: acct.username, iat: Date.now(), exp: Date.now() + SESSION_MS };
  sessions.set(token, sess);
  try { await kv(['SET', sessKey(token), JSON.stringify(sess), 'PX', String(SESSION_MS)]); } catch (e) {}   // expires with the session
  return token;
}
async function loadSession(token) {
  if (!token) return null;
  let s = sessions.get(token);
  if (!s) {
    try { const raw = await kvGet(sessKey(token)); if (raw) { s = JSON.parse(raw); sessions.set(token, s); } } catch (e) {}
  }
  if (!s) return null;
  if (s.exp && Date.now() > s.exp) { sessions.delete(token); try { await kvDel(sessKey(token)); } catch (e) {} return null; }
  // A staff "reset token" stamps the account; sessions issued before that moment stop working.
  try {
    const a = await getAccount(s.username);
    const iat = s.iat || ((s.exp || 0) - SESSION_MS);
    if (a && a.revokedBefore && iat <= a.revokedBefore) { sessions.delete(token); try { await kvDel(sessKey(token)); } catch (e) {} return null; }
    if (a && banActive(a)) return null; // account banned by staff
    if (a && Date.now() - (a.lastSeen || 0) > 15 * 60 * 1000) { a.lastSeen = Date.now(); putAccount(a).catch(() => {}); }
  } catch (e) {}
  return s;
}

let banAppealFn = null;
export function setBanAppealFn(fn) { banAppealFn = fn; }
function banActive(a) { return !!(a && a.ban && (a.ban.until === 0 || a.ban.until > Date.now())); }
// Account-level ban (works on offline players). until: ms timestamp, 0 = permanent. Pass null to lift.
export async function setAccountBan(username, ban) {
  const a = await accountByName(username);
  if (!a) return null;
  if (ban) { a.ban = { until: ban.until || 0, reason: String(ban.reason || '').slice(0, 120), by: String(ban.by || ''), ts: Date.now() }; a.revokedBefore = Date.now(); for (const [tok, sess] of sessions) if (sess.username.toLowerCase() === a.username.toLowerCase()) sessions.delete(tok); }
  else delete a.ban;
  await putAccount(a);
  return a;
}
// ---- device bans: a permanent ban can also block the person's device (and, if asked, their internet address),
// so making an alt doesn't get them back in. Each browser keeps a device ID (cookie sh_dev + local storage).
// sh:bans = { dev: {id: {user, at}}, ip: {addr: {user, at}} }; sh:dev (hash) = device -> usernames seen on it.
const DEV_RE = /^d[a-f0-9]{20,40}$/;
let devBans = { dev: {}, ip: {} }, devBansLoaded = false, devBansLoading = null;
function loadDevBans() {
  if (devBansLoaded || !kvEnabled) { devBansLoaded = true; return Promise.resolve(); }
  if (!devBansLoading) devBansLoading = kvGet('sh:bans').then((v) => { const j = v ? JSON.parse(v) : null; if (j) devBans = { dev: j.dev || {}, ip: j.ip || {}, sig: j.sig || {} }; devBansLoaded = true; }).catch(() => {}).finally(() => { devBansLoading = null; });
  return devBansLoading;
}
setTimeout(() => { loadDevBans(); }, 1500);
async function saveDevBans() { await kvSet('sh:bans', JSON.stringify(devBans)); }
export function deviceOf(req) { const c = parseCookies(req), d = String(c.sh_dev || req.headers['x-sh-dev'] || ''); return DEV_RE.test(d) ? d : ''; }
export function ipOf(req) { return realIp(req); }   // see ip.js
// Is this request from a banned device or address? (Staff are never blocked.)
// A whole school shares one internet address, so an address ban only stops NEW accounts being made there,
// and only for 3 days. Players who already have accounts keep playing; device bans still block everything.
const IP_BAN_MS = 3 * 86400000;
export function deviceBanned(req, newAccount) {
  const d = deviceOf(req), ip = ipOf(req);
  if (d && devBans.dev[d]) return devBans.dev[d];
  const b = newAccount && ip && devBans.ip[ip];
  return b && Date.now() - (b.at || 0) < IP_BAN_MS ? b : null;
}
const devSeen = new Set();   // "user|device" pairs already written this run, so the database isn't asked again
function noteDevice(acct, req) {
  if (!acct) return; const d = deviceOf(req), ip = ipOf(req), user = acct.username.toLowerCase();
  let changed = false;
  if (d && !devSeen.has(user + '|' + d)) {
    devSeen.add(user + '|' + d); acct.devs = Array.isArray(acct.devs) ? acct.devs : [];
    if (!acct.devs.includes(d)) { acct.devs.push(d); acct.devs = acct.devs.slice(-12); changed = true; }
    kv(['HGET', 'sh:dev', d]).then((v) => { let l = []; try { l = JSON.parse(v || '[]'); } catch (e) {} if (!l.includes(user)) { l.push(user); return kv(['HSET', 'sh:dev', d, JSON.stringify(l.slice(-30))]); } }).catch(() => {});
  }
  const sig = sigOf(req);
  if (sig && !devSeen.has(user + '|sig|' + sig)) { devSeen.add(user + '|sig|' + sig); acct.sigs = Array.isArray(acct.sigs) ? acct.sigs : []; if (!acct.sigs.includes(sig)) { acct.sigs.push(sig); acct.sigs = acct.sigs.slice(-8); changed = true; } }
  if (ip && !devSeen.has(user + '|ip|' + ip)) { devSeen.add(user + '|ip|' + ip); acct.ips = Array.isArray(acct.ips) ? acct.ips : []; if (!acct.ips.includes(ip)) { acct.ips.push(ip); acct.ips = acct.ips.slice(-12); changed = true; } }
  if (changed) putAccount(acct).catch(() => {});
}
// ---- ban evasion: banned players making new accounts.
// A school's iPads all look alike and share one internet address, so look-alikes alone never ban
// anyone. A new account is only stopped when it matches a permanently banned player on several
// things at once (same kind of device AND same network AND a name like theirs, or the same device
// ID). Weaker matches go on the owner's "Possible ban evaders" list to decide with one click.
const SIG_RE = /^s[a-f0-9]{16,40}$/;
export function sigOf(req) { const v = String(req.headers['x-sh-sig'] || ''); return SIG_RE.test(v) ? v : ''; }
let evasion = { mode: 'smart', suspects: [] };   // mode: off | watch | smart | strict
let evasionLoaded = false;
async function loadEvasion() { if (evasionLoaded || !kvEnabled) { evasionLoaded = true; return; } try { const v = await kvGet('sh:evasion'); if (v) evasion = { ...evasion, ...JSON.parse(v) }; } catch (e) {} evasionLoaded = true; }
function saveEvasion() { if (kvEnabled) kvSet('sh:evasion', JSON.stringify(evasion)).catch(() => {}); }
function nameLike(a, b) {
  a = String(a).toLowerCase().replace(/[^a-z]/g, ''); b = String(b).toLowerCase().replace(/[^a-z]/g, '');
  if (a.length < 3 || b.length < 3) return false;
  if (a.includes(b) || b.includes(a)) return true;
  for (let i = 0; i + 4 <= a.length; i++) if (b.includes(a.slice(i, i + 4))) return true;
  return false;
}
// Who this new sign-up looks like among permanently banned players. Returns { score, match, why }.
async function evasionCheck(username, req) {
  await loadDevBans(); await loadEvasion();
  if (evasion.mode === 'off') return null;
  const sig = sigOf(req), ip = ipOf(req), fresh = req.headers['x-sh-fresh'] === '1';
  let best = null;
  for (const b of Object.values(devBans.sig || {})) {
    if (!sig || b.sig !== sig) continue;
    const why = ['same kind of device'];
    let sc = 2;
    if (ip && (b.ips || []).includes(ip)) { sc += 1; why.push('same network'); }
    if (nameLike(username, b.user)) { sc += 2; why.push('a name like ' + b.user); }
    if (fresh) { sc += 1; why.push('browser data was just cleared / private tab'); }
    if (!best || sc > best.score) best = { score: sc, match: b.user, why };
  }
  if (!best && ip) for (const b of Object.values(devBans.dev || {})) if (b.ip === ip && nameLike(username, b.user)) { best = { score: 2, match: b.user, why: ['same network', 'a name like ' + b.user] }; break; }
  return best;
}
function noteSuspect(username, ev, held) {
  evasion.suspects = (evasion.suspects || []).filter((x) => x.user !== username);
  evasion.suspects.unshift({ user: username, match: ev.match, score: ev.score, why: ev.why, at: Date.now(), held: !!held });
  if (evasion.suspects.length > 200) evasion.suspects.length = 200;
  saveEvasion();
  try { evasionAlert && evasionAlert({ user: username, ...ev, held }); } catch (e) {}
}
let evasionAlert = null;
export function setEvasionAlert(fn) { evasionAlert = fn; }
export async function evasionAdmin(action, body) {
  await loadEvasion();
  if (action === 'evade.state') return { ok: true, mode: evasion.mode, suspects: evasion.suspects || [], sigBans: Object.keys(devBans.sig || {}).length, devBans: Object.keys(devBans.dev || {}).length };
  if (action === 'evade.mode') { if (['off', 'watch', 'smart', 'strict'].includes(body.mode)) evasion.mode = body.mode; saveEvasion(); return { ok: true, mode: evasion.mode }; }
  if (action === 'evade.dismiss') { evasion.suspects = (evasion.suspects || []).filter((x) => x.user !== String(body.user)); saveEvasion(); return { ok: true }; }
  return { error: 'bad', message: 'Unknown action.' };
}
// Run on every new account: returns a ban message to stop it, or null.
async function evasionGate(username, req) {
  const ev = await evasionCheck(username, req).catch(() => null);
  if (!ev) return null;
  const hold = (evasion.mode === 'smart' && ev.score >= 5) || (evasion.mode === 'strict' && ev.score >= 3);
  if (ev.score >= 3 || hold) noteSuspect(username, ev, hold);
  return hold ? ev : null;
}
function bannedMsg(b) { return 'This device is banned from ScrollHub' + (b && b.reason ? ': ' + b.reason : '.'); }
// Owner tool. Bans the account for good, plus (options) its devices, its other accounts on those devices, and its addresses.
export async function permBan(username, o) {
  await loadDevBans();
  const a = await accountByName(username); if (!a) return { error: 'no-account', message: 'No account with that username.' };
  const by = String(o.by || ''), reason = String(o.reason || 'Banned by staff').slice(0, 120), at = Date.now(), banned = [a.username];
  await setAccountBan(a.username, { until: 0, reason, by });
  { const a2 = await accountByName(a.username); if (a2 && a2.ban) { a2.ban.device = !!o.device; a2.ban.ip = !!o.ip; await putAccount(a2); Object.assign(a, a2); } }
  const devs = o.device ? (a.devs || []) : [], ips = o.ip ? (a.ips || []) : [];
  for (const d of devs) devBans.dev[d] = { user: a.username, at, reason, ip: (a.ips || []).slice(-1)[0] || '' };
  devBans.sig = devBans.sig || {};
  for (const sg of (a.sigs || [])) devBans.sig[sg + '|' + a.username.toLowerCase()] = { sig: sg, user: a.username, at, ips: (a.ips || []).slice(-6) };
  for (const ip of ips) devBans.ip[ip] = { user: a.username, at, reason };
  if (o.alts && devs.length) {
    const names = new Set();
    for (const d of devs) { try { JSON.parse((await kv(['HGET', 'sh:dev', d])) || '[]').forEach((n) => names.add(n)); } catch (e) {} }
    for (const n of names) {
      if (n === a.username.toLowerCase() || (await roleForName(n))) continue;
      const alt = await accountByName(n); if (!alt || banActive(alt)) continue;
      await setAccountBan(alt.username, { until: 0, reason: reason + ' (alt of ' + a.username + ')', by }); banned.push(alt.username);
    }
  }
  await saveDevBans();
  return { ok: true, banned, devices: devs.length, ips: ips.length, noDevice: !!o.device && !devs.length };
}
// Lifting a ban also lifts that person's device and address bans.
export async function liftDeviceBans(username) {
  await loadDevBans(); const u = String(username).toLowerCase(); let n = 0;
  for (const k of ['dev', 'ip', 'sig']) for (const [id, b] of Object.entries(devBans[k] || {})) if (String(b.user).toLowerCase() === u) { delete devBans[k][id]; n++; }
  if (n) await saveDevBans(); return n;
}
function catchDevice(acct, req) {   // the right password for a device-banned account: ban this device too
  if (!acct.ban || !acct.ban.device || acct.ban.until !== 0) return;
  const d = deviceOf(req); if (d && !devBans.dev[d]) { devBans.dev[d] = { user: acct.username, at: Date.now(), reason: acct.ban.reason || '' }; saveDevBans().catch(() => {}); }
}
export function deviceBanCount() { return { devices: Object.keys(devBans.dev).length, ips: Object.keys(devBans.ip).length }; }
export function accountBan(a) { return banActive(a) ? { until: a.ban.until, reason: a.ban.reason || '', by: a.ban.by || '' } : null; }

// ---- staff roles ----
// Owners are fixed by username (plus anything listed in the OWNER_NAMES env var).
// Mods and co-owners are stored on the account and can only be granted or removed by the owner.
const OWNER_NAMES = new Set(['scrollreader11'].concat(String(process.env.OWNER_NAMES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)));
export function isOwnerName(username) { return OWNER_NAMES.has(String(username || '').toLowerCase()); }
export async function roleForName(username) {
  if (isOwnerName(username)) return 'owner';
  const a = await getAccount(username);
  return a && a.role === 'coowner' ? 'coowner' : a && a.role === 'mod' ? 'mod' : null;
}
export async function setRole(username, role) {
  const a = await accountByName(username);
  if (!a) return null;
  if (isOwnerName(a.username)) return a;
  if (role === 'mod' || role === 'coowner') a.role = role; else delete a.role;
  await putAccount(a);
  return a;
}
// Stops every existing login of this account from working (they will have to sign in again).
export async function revokeSessions(username) {
  const a = await accountByName(username);
  if (!a) return false;
  a.revokedBefore = Date.now();
  await putAccount(a);
  for (const [tok, sess] of sessions) if (sess.username.toLowerCase() === a.username.toLowerCase()) sessions.delete(tok);
  return true;
}
// Staff list + name search. Names are indexed as accounts sign up or log in.
const knownNames = new Map(); // lower -> username
let namesLoaded = false;
async function loadNames() {
  if (namesLoaded) return; namesLoaded = true;
  try { const raw = await kvGet('sh:acctnames'); if (raw) JSON.parse(raw).forEach((n) => knownNames.set(String(n).toLowerCase(), n)); } catch (e) {}
}
let namesTimer = null;
function indexName(username) {
  const k = String(username).toLowerCase();
  if (knownNames.has(k)) return;
  knownNames.set(k, username);
  clearTimeout(namesTimer);
  namesTimer = setTimeout(() => { kvSet('sh:acctnames', JSON.stringify([...knownNames.values()])).catch(() => {}); }, 3000);
}
export async function searchNames(q, limit) {
  await loadNames();
  q = String(q || '').toLowerCase().trim();
  const out = [];
  for (const [k, n] of knownNames) { if (!q || k.includes(q)) out.push(n); if (out.length >= (limit || 20)) break; }
  return out;
}
// Every account (online or not). The database is read in full only once (and again at most every 6 hours, or when
// staff press refresh, at most every 5 minutes); after that every account write already passes through acctCache,
// so the list stays current without re-downloading everything. (Re-reading every account every 2 minutes used up
// the database's monthly bandwidth in a few days.)
let scanAt = 0, scanList = null, scanning = null, baseMap = null, baseAt = 0, forcedAt = 0;
async function readAllAccounts() {
  const out = new Map();
  let cursor = '0', keys = [], guard = 0;
  do {
    const r = await kv(['SCAN', cursor, 'MATCH', 'sh:acct:*', 'COUNT', 1000]);
    if (!r) break; cursor = String(r[0]); keys = keys.concat(r[1] || []);
  } while (cursor !== '0' && ++guard < 400);
  for (let i = 0; i < keys.length; i += 200) {
    const vals = await kv(['MGET'].concat(keys.slice(i, i + 200)));
    (vals || []).forEach((raw) => { if (!raw) return; try { const a = JSON.parse(raw); if (a && a.username) out.set(a.username.toLowerCase(), a); } catch (e) {} });
  }
  return out;
}
async function scanAccounts(force) {
  if (kvEnabled) {
    const stale = !baseMap || Date.now() - baseAt > 6 * 3600 * 1000;
    const canForce = force && Date.now() - forcedAt > 5 * 60 * 1000;
    if (stale || canForce) {
      if (canForce) forcedAt = Date.now();
      try { baseMap = await readAllAccounts(); baseAt = Date.now(); } catch (e) { if (!baseMap) throw e; }
    }
  }
  const out = new Map(baseMap || []);
  for (const [k, a] of acctCache) out.set(k, a); // freshest copies win
  return out;
}
export async function allAccounts(force) {
  if (!force && scanList && Date.now() - scanAt < 45000) return scanList;
  if (!scanning) scanning = scanAccounts(force).then((m) => {
    scanList = [...m.values()].map(summarize);
    scanList.forEach((a) => indexName(a.username)); scanAt = Date.now(); return scanList;
  }).finally(() => { scanning = null; });
  return scanning;
}
export function invalidateAccounts() { scanAt = 0; }
// id -> username for every account (merged-away accounts keep their own name), for places that only stored ids
export async function namesById(force) {
  const list = await allAccounts(force); const m = new Map();
  for (const a of list) if (a && a.id && a.username) m.set(a.id, a.username);
  return m;
}
export async function listStaff() {
  await loadNames();
  const out = [];
  for (const n of OWNER_NAMES) out.push({ username: knownNames.get(n) || n, role: 'owner' });
  for (const n of knownNames.values()) { if (isOwnerName(n)) continue; const a = await getAccount(n); if (a && (a.role === 'mod' || a.role === 'coowner')) out.push({ username: a.username, role: a.role }); }
  return out;
}

// ---- cookies ----
function parseCookies(req) {
  const out = {}; const h = req.headers.cookie || '';
  h.split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  return out;
}
function cookieStr(name, value, maxAgeSec, httpOnly) {
  let s = name + '=' + value + ';Path=/;Max-Age=' + maxAgeSec + ';SameSite=Lax';
  if (httpOnly) s += ';HttpOnly';
  return s;
}
// Set sh_sid (HttpOnly, trusted) plus sh_cid/sh_nick mirrors that client
// scripts read for display. Only sh_sid is trusted on the server.
function authCookies(acct, token) {
  const age = Math.floor(SESSION_MS / 1000);
  return [
    cookieStr('sh_sid', token, age, true),
    cookieStr('sh_cid', acct.id, age, false),
    cookieStr('sh_nick', encodeURIComponent(acct.username), age, false),
  ];
}
function clearCookies() {
  return ['sh_sid', 'sh_cid', 'sh_nick'].map((n) => n + '=;Path=/;Max-Age=0;SameSite=Lax');
}

// Look up an account by username (for admin give/take by name). Returns the
// account object ({ id, username, ... }) or null.
export async function accountByName(username) {
  if (!USER_RE.test(normUser(username))) return null;
  return await getAccount(username);
}

// Pull the session token from (in order) an Authorization: Bearer header, an
// x-sh-token header, or the sh_sid cookie. The header forms let a ScrollHub
// frontend on ANY domain authenticate against this central backend, since
// cross-site cookies are unreliable/blocked by browsers.
function tokenFromReq(req) {
  const h = String(req.headers['authorization'] || '');
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  const x = req.headers['x-sh-token'];
  if (x) return String(x).trim();
  const c = parseCookies(req);
  return c.sh_sid || '';
}

// Trusted identity for the current request, or null if not logged in.
export async function resolveSession(req) {
  const s = await loadSession(tokenFromReq(req));
  if (!s) return null;
  indexName(s.username);
  const role = await roleForName(s.username);
  if (!role && deviceBanned(req)) return null;
  if (!devSeen.has(s.username.toLowerCase() + '|' + deviceOf(req)) || !devSeen.has(s.username.toLowerCase() + '|ip|' + ipOf(req))) getAccount(s.username).then((a) => noteDevice(a, req)).catch(() => {});
  return { id: s.id, username: s.username, role };
}

// Identity straight from a token string (used by the WebSocket upgrade, which
// passes the token as a ?t= query param).
export async function sessionFromToken(token) {
  const s = await loadSession(token);
  if (!s) return null;
  return { id: s.id, username: s.username, role: await roleForName(s.username) };
}

function sendJson(res, code, obj, cookies) {
  const headers = { 'Content-Type': 'application/json', 'cache-control': 'no-store' };
  if (cookies && cookies.length) headers['Set-Cookie'] = cookies;
  res.writeHead(code, headers);
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 1e4) req.destroy(); }); req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch (e) { resolve({}); } }); });
}

// ============================================================
// Router — returns true if it handled the request.
// ============================================================
export async function handleAuth(url, req, res) {
  const path = url.split('?')[0];
  if (!path.startsWith('/api/auth/')) return false;

  if (path === '/api/auth/me') {
    const s = await resolveSession(req);
    sendJson(res, 200, s ? { loggedIn: true, username: s.username, id: s.id, role: s.role || null } : { loggedIn: false });
    return true;
  }

  if (path === '/api/auth/signup' && req.method === 'POST') {
    const body = await readBody(req);
    const username = normUser(body.username);
    const password = String(body.password || '');
    if (!USER_RE.test(username)) { sendJson(res, 200, { error: 'bad-username', message: '3–20 letters, numbers or underscores.' }); return true; }
    if (badName(username)) { sendJson(res, 200, { error: 'bad-username', message: 'That username has a word that is not allowed. Pick another one.' }); return true; }
    if (password.length < 6 || password.length > 100) { sendJson(res, 200, { error: 'bad-password', message: 'Password must be at least 6 characters.' }); return true; }
    const existing = await getAccount(username);
    if (existing) { sendJson(res, 200, { error: 'taken', message: 'That username is taken.' }); return true; }
    await loadDevBans(); { const db = deviceBanned(req, true); if (db) { sendJson(res, 200, { error: 'banned', message: bannedMsg(db) }); return true; } }
    { const ev = await evasionGate(username, req); if (ev) { sendJson(res, 200, { error: 'banned', message: 'New accounts can\'t be made here right now: this looks like a banned player (' + ev.match + ') making a new account. If that\'s wrong, ask the owner.' }); return true; } }
    const acct = makeAccount(username, password);
    const recoveryCode = issueRecovery(acct);
    await putAccount(acct); indexName(acct.username);
    try { noteDevice(acct, req); } catch (e) {} const token = await createSession(acct);
    // token is returned so cross-domain frontends can store it (header auth).
    sendJson(res, 200, { ok: true, username: acct.username, id: acct.id, token, recoveryCode }, authCookies(acct, token));
    return true;
  }

  // Is this username taken? The sign-in screen asks as you type, so its button can say
  // "Sign in" for a name that exists and "Create account" for a new one.
  // Shows whether the database is answering, and its last error (no secrets).
  if (path === '/api/auth/dbstatus') {
    let live = 'skipped';
    if (kvEnabled) { try { await kv(['PING']); live = 'answering'; } catch (e) { live = 'refusing'; } }
    sendJson(res, 200, { ok: true, database: kvEnabled ? live : 'not set up', lastError: kvHealth.error, lastErrorAt: kvHealth.at ? new Date(kvHealth.at).toISOString() : null, lastOkAt: kvHealth.lastOk ? new Date(kvHealth.lastOk).toISOString() : null, traffic: (() => { const m = kvMeter(); return { todayMB: +(m.today / 1048576).toFixed(2), sinceStartMB: +((m.up + m.down) / 1048576).toFixed(2), calls: m.calls, skippedSameSaves: m.skipped, refusedOverwrites: m.refused, notLoaded: m.failedLoads }; })() });
    return true;
  }
  if (path === '/api/auth/exists' && req.method === 'GET') {
    const username = normUser(new URL(req.url || url, 'http://x').searchParams.get('u'));
    if (!USER_RE.test(username)) { sendJson(res, 200, { ok: true, valid: false, exists: false }); return true; }
    let ex; try { ex = !!(await getAccountStrict(username)); } catch (e) { sendJson(res, 200, { ok: false, error: 'busy', message: 'Sign-in is busy. Try again in a moment.' }); return true; }
    sendJson(res, 200, { ok: true, valid: true, exists: ex });
    return true;
  }

  // One step for everyone: signs in if the username exists, or makes a new account if it doesn't.
  if (path === '/api/auth/enter' && req.method === 'POST') {
    const body = await readBody(req);
    const username = normUser(body.username);
    const password = String(body.password || '');
    if (!USER_RE.test(username)) { sendJson(res, 200, { error: 'bad-username', message: 'Usernames are 3–20 letters, numbers or underscores.' }); return true; }
    let acct;
    await loadDevBans();
    { const db = deviceBanned(req); if (db && !(await roleForName(username))) { sendJson(res, 200, { error: 'banned', message: bannedMsg(db) }); return true; } }
    try { acct = await getAccountStrict(username); } catch (e) { console.log('auth: lookup failed, not creating', username, e.message); sendJson(res, 200, { error: 'busy', message: 'Sign-in is having trouble reaching the server. Your account is safe. Try again in a minute.' }); return true; }
    if (acct) {
      if (!verifyPassword(acct, password)) { sendJson(res, 200, { error: 'bad-login', message: 'That username is taken and the password is wrong. If it’s yours, try again or reset your password.' }); return true; }
      if (acct.mergedInto) { sendJson(res, 200, { error: 'merged', message: 'This account was merged into ' + acct.mergedInto + '. Sign in as ' + acct.mergedInto + '.' }); return true; }
      if (banActive(acct)) { catchDevice(acct, req); sendJson(res, 200, { error: 'banned', until: acct.ban.until || 0, reason: acct.ban.reason || '', username: acct.username, appeal: banAppealFn ? banAppealFn(acct.username, { until: acct.ban.until || 0, reason: acct.ban.reason || '', by: acct.ban.by || '', ts: acct.ban.ts || 0 }) : null, message: 'This account is banned' + (acct.ban.until ? ' until ' + new Date(acct.ban.until).toLocaleString('en-US') : '') + (acct.ban.reason ? ': ' + acct.ban.reason : '.') }); return true; }
      indexName(acct.username);
      acct.lastSeen = Date.now(); putAccount(acct).catch(() => {});
      try { noteDevice(acct, req); } catch (e) {} const token = await createSession(acct);
      sendJson(res, 200, { ok: true, created: false, username: acct.username, id: acct.id, token }, authCookies(acct, token));
      return true;
    }
    if (password.length < 6 || password.length > 100) { sendJson(res, 200, { error: 'bad-password', message: 'This is a new account. Pick a password with at least 6 characters.' }); return true; }
    if (badName(username)) { sendJson(res, 200, { error: 'bad-username', message: 'That username has a word that is not allowed. Pick another one.' }); return true; }
    { const db = deviceBanned(req, true); if (db && !(await roleForName(username))) { sendJson(res, 200, { error: 'banned', message: bannedMsg(db) }); return true; } }
    if (!(await roleForName(username))) { const ev = await evasionGate(username, req); if (ev) { sendJson(res, 200, { error: 'banned', message: 'New accounts can\'t be made here right now: this looks like a banned player (' + ev.match + ') making a new account. If that\'s wrong, ask the owner.' }); return true; } }
    const made = makeAccount(username, password);
    const recoveryCode = issueRecovery(made);
    let fresh = false; try { fresh = await createAccountOnce(made); } catch (e) { fresh = false; }
    if (!fresh) { sendJson(res, 200, { error: 'busy', message: 'Sign-in is having trouble reaching the server. Your account is safe. Try again in a minute.' }); return true; }
    indexName(made.username);
    try { noteDevice(made, req); } catch (e) {} const token = await createSession(made);
    sendJson(res, 200, { ok: true, created: true, username: made.username, id: made.id, token, recoveryCode }, authCookies(made, token));
    return true;
  }

  // ---- claim the account from before the reset (set aside when the old data was merged, because the
  // name had been taken again). Proven with the OLD password; the casino part is done by the hook.
  if (path === '/api/auth/oldaccount' && req.method === 'GET') {
    const s0 = await loadSession(tokenFromReq(req)); if (!s0) { sendJson(res, 200, { ok: true, found: false }); return true; }
    let old = null; try { old = JSON.parse((await kvGet('sh:oldacct:' + s0.username.toLowerCase())) || 'null'); } catch (e) {}
    if (!old || !old.acct || old.claimed || old.acct.id === s0.id) { sendJson(res, 200, { ok: true, found: false }); return true; }
    const info = oldAccountHook ? oldAccountHook.info(old.acct.id) : null;
    sendJson(res, 200, { ok: true, found: true, username: s0.username, since: old.acct.createdAt || 0, ...(info || {}) });
    return true;
  }
  // ---- Merge accounts: pull another account (a second account, or one from before the reset) into the
  // one you're signed in to, proven with that account's password. Scrolls: the higher balance is kept (so
  // new-account starting Scrolls can't be farmed); items, Poker Chips and stats are combined.
  if (path === '/api/auth/merge' && req.method === 'POST') {
    const s0 = await loadSession(tokenFromReq(req)); if (!s0) { sendJson(res, 200, { error: 'signed-out', message: 'Sign in first.' }); return true; }
    const body = await readBody(req);
    const name = normUser(body.username), pw = String(body.password || '');
    const tries = claimTries.get(s0.username) || { n: 0, at: Date.now() };
    if (Date.now() - tries.at > 15 * 60 * 1000) { tries.n = 0; tries.at = Date.now(); }
    if (tries.n >= 8) { sendJson(res, 200, { error: 'slow-down', message: 'Too many tries. Wait 15 minutes and try again.' }); return true; }
    const fail = (m) => { tries.n++; claimTries.set(s0.username, tries); sendJson(res, 200, { error: 'bad-login', message: m || 'Wrong username or password.' }); return true; };
    if (!USER_RE.test(name)) return fail('Type the username of the account to merge.');
    const me = await getAccountStrict(s0.username); if (!me) { sendJson(res, 200, { error: 'no-account', message: 'Sign in again and retry.' }); return true; }
    const oldKey = 'sh:oldacct:' + name.toLowerCase();
    let old = null; try { old = JSON.parse((await kvGet(oldKey)) || 'null'); } catch (e) {}
    const oldOk = !!(old && old.acct && !old.claimed && old.acct.id !== me.id && verifyPassword(old.acct, pw));
    // 1. Your own name: the account from before the reset. It becomes yours again (friends and creations reconnect).
    if (name.toLowerCase() === me.username.toLowerCase()) {
      if (!old || !old.acct || old.claimed || old.acct.id === me.id) { sendJson(res, 200, { error: 'none', message: 'There is no other account named ' + me.username + ' to merge.' }); return true; }
      if (!oldOk) return fail('That is not the password your old account used.');
      const fromId = me.id, toId = old.acct.id;
      if (oldAccountHook) oldAccountHook.combine(toId, fromId);
      me.id = toId; me.revokedBefore = Date.now(); me.claimedOld = { from: fromId, at: Date.now() };
      await kvSet(userKey(me.username), JSON.stringify(me)); acctCache.set(me.username.toLowerCase(), me);
      for (const [tok, ss] of sessions) if (ss.username.toLowerCase() === me.username.toLowerCase()) sessions.delete(tok);
      old.claimed = Date.now(); await kvSet(oldKey, JSON.stringify(old));
      try { noteDevice(me, req); } catch (e) {} const token = await createSession(me);
      sendJson(res, 200, { ok: true, merged: name, username: me.username, token }, authCookies(me, token));
      return true;
    }
    // 2. Another live account.
    const other = await getAccountStrict(name).catch(() => null);
    if (other && !other.mergedInto && verifyPassword(other, pw)) {
      if (other.id === me.id) return fail('That is the account you are signed in to.');
      if (await roleForName(other.username)) { sendJson(res, 200, { error: 'staff', message: 'Staff accounts can\'t be merged into another account.' }); return true; }
      if (banActive(other)) { sendJson(res, 200, { error: 'banned', message: 'That account is banned, so it can\'t be merged.' }); return true; }
      if (oldAccountHook) oldAccountHook.combine(me.id, other.id);
      other.mergedInto = me.username; other.revokedBefore = Date.now();
      await kvSet(userKey(other.username), JSON.stringify(other)); acctCache.set(other.username.toLowerCase(), other);
      for (const [tok, ss] of sessions) if (ss.username.toLowerCase() === other.username.toLowerCase()) sessions.delete(tok);
      sendJson(res, 200, { ok: true, merged: other.username, username: me.username });
      return true;
    }
    // 3. An old account (from before the reset) under a different name.
    if (oldOk) {
      if (oldAccountHook) oldAccountHook.combine(me.id, old.acct.id);
      old.claimed = Date.now(); old.claimedBy = me.username; await kvSet(oldKey, JSON.stringify(old));
      sendJson(res, 200, { ok: true, merged: name, username: me.username });
      return true;
    }
    if (other && other.mergedInto) { sendJson(res, 200, { error: 'merged', message: 'That account was already merged into ' + other.mergedInto + '.' }); return true; }
    return fail();
  }
  if (path === '/api/auth/oldaccount/claim' && req.method === 'POST') {
    const s0 = await loadSession(tokenFromReq(req)); if (!s0) { sendJson(res, 200, { error: 'signed-out', message: 'Sign in first.' }); return true; }
    const body = await readBody(req);
    const key = 'sh:oldacct:' + s0.username.toLowerCase();
    let old = null; try { old = JSON.parse((await kvGet(key)) || 'null'); } catch (e) { sendJson(res, 200, { error: 'busy', message: 'Try again in a moment.' }); return true; }
    if (!old || !old.acct || old.claimed) { sendJson(res, 200, { error: 'none', message: 'There is no old account to bring back.' }); return true; }
    const tries = claimTries.get(s0.username) || { n: 0, at: Date.now() };
    if (Date.now() - tries.at > 15 * 60 * 1000) { tries.n = 0; tries.at = Date.now(); }
    if (tries.n >= 8) { sendJson(res, 200, { error: 'slow-down', message: 'Too many tries. Wait 15 minutes and try again.' }); return true; }
    if (!verifyPassword(old.acct, String(body.password || ''))) { tries.n++; claimTries.set(s0.username, tries); sendJson(res, 200, { error: 'bad-password', message: 'That is not the password your old account used.' }); return true; }
    const a = await getAccountStrict(s0.username);
    if (!a) { sendJson(res, 200, { error: 'no-account', message: 'Sign in again and retry.' }); return true; }
    const fromId = a.id, toId = old.acct.id;
    if (oldAccountHook) oldAccountHook.combine(toId, fromId);           // old profile gets the new one's Scrolls/items too
    a.id = toId; a.revokedBefore = Date.now(); a.claimedOld = { from: fromId, at: Date.now() };
    await kvSet(userKey(a.username), JSON.stringify(a)); acctCache.set(a.username.toLowerCase(), a);
    for (const [tok, ss] of sessions) if (ss.username.toLowerCase() === a.username.toLowerCase()) sessions.delete(tok);
    old.claimed = Date.now(); await kvSet(key, JSON.stringify(old));
    try { noteDevice(a, req); } catch (e) {} const token = await createSession(a);
    sendJson(res, 200, { ok: true, username: a.username, id: a.id, token }, authCookies(a, token));
    return true;
  }
  if (path === '/api/auth/login' && req.method === 'POST') {
    const body = await readBody(req);
    const username = normUser(body.username);
    const password = String(body.password || '');
    const acct = await getAccount(username);
    if (!acct || !verifyPassword(acct, password)) { sendJson(res, 200, { error: 'bad-login', message: 'Wrong username or password.' }); return true; }
    await loadDevBans(); { const db = deviceBanned(req); if (db && !(await roleForName(acct.username))) { sendJson(res, 200, { error: 'banned', message: bannedMsg(db) }); return true; } }
    if (acct.mergedInto) { sendJson(res, 200, { error: 'merged', message: 'This account was merged into ' + acct.mergedInto + '. Sign in as ' + acct.mergedInto + '.' }); return true; }
    if (banActive(acct)) { catchDevice(acct, req); sendJson(res, 200, { error: 'banned', message: 'This account is banned' + (acct.ban.until ? ' until ' + new Date(acct.ban.until).toLocaleString('en-US') : '') + (acct.ban.reason ? ': ' + acct.ban.reason : '.') }); return true; }
    indexName(acct.username);
    acct.lastSeen = Date.now(); putAccount(acct).catch(() => {});
    try { noteDevice(acct, req); } catch (e) {} const token = await createSession(acct);
    sendJson(res, 200, { ok: true, username: acct.username, id: acct.id, token }, authCookies(acct, token));
    return true;
  }

  if (path === '/api/auth/change-password' && req.method === 'POST') {
    const s = await resolveSession(req);
    if (!s) return (sendJson(res, 200, { error: 'login', message: 'Log in first.' }), true);
    const body = await readBody(req);
    const cur = String(body.current || ''); const nw = String(body.new || '');
    const acct = await getAccount(s.username);
    if (!acct || !verifyPassword(acct, cur)) return (sendJson(res, 200, { error: 'bad-current', message: 'Your current password is wrong.' }), true);
    if (nw.length < 6 || nw.length > 100) return (sendJson(res, 200, { error: 'bad-password', message: 'New password must be at least 6 characters.' }), true);
    acct.salt = crypto.randomBytes(16).toString('hex');
    acct.hash = hashPassword(nw, acct.salt);
    await putAccount(acct);
    sendJson(res, 200, { ok: true });
    return true;
  }

  if (path === '/api/auth/recovery-status' && req.method === 'GET') {
    const s = await resolveSession(req);
    if (!s) return (sendJson(res, 200, { error: 'login', message: 'Log in first.' }), true);
    const acct = await getAccount(s.username);
    sendJson(res, 200, { ok: true, has: !!(acct && acct.rec) });
    return true;
  }

  // Make (or replace) the recovery code. Needs the current password, and the code is shown only in this reply.
  if (path === '/api/auth/recovery-code' && req.method === 'POST') {
    const s = await resolveSession(req);
    if (!s) return (sendJson(res, 200, { error: 'login', message: 'Log in first.' }), true);
    const body = await readBody(req);
    const acct = await getAccount(s.username);
    if (!acct || !verifyPassword(acct, String(body.current || ''))) return (sendJson(res, 200, { error: 'bad-current', message: 'Your password is wrong.' }), true);
    const code = issueRecovery(acct); await putAccount(acct);
    sendJson(res, 200, { ok: true, code });
    return true;
  }

  if (path === '/api/auth/recover' && req.method === 'POST') {
    const body = await readBody(req);
    const username = normUser(body.username), code = String(body.code || ''), pw = String(body.password || '');
    const ip = realIp(req);
    const keys = ['u:' + username.toLowerCase(), 'ip:' + ip];
    if (recoverBlocked(keys)) { sendJson(res, 200, { error: 'slow-down', message: 'Too many tries. Wait 15 minutes and try again.' }); return true; }
    if (pw.length < 6 || pw.length > 100) { sendJson(res, 200, { error: 'bad-password', message: 'Password must be at least 6 characters.' }); return true; }
    const acct = USER_RE.test(username) ? await getAccount(username) : null;
    const viaStaff = !!(acct && acct.reset && acct.reset.exp > Date.now() && codeMatches(acct.reset, code));
    const viaCode = !!(acct && acct.rec && codeMatches(acct.rec, code));
    if (!viaStaff && !viaCode) { recoverFail(keys); sendJson(res, 200, { error: 'bad-recovery', message: 'That username and recovery code do not match.' }); return true; }
    if (acct.mergedInto) { sendJson(res, 200, { error: 'merged', message: 'This account was merged into ' + acct.mergedInto + '. Sign in as ' + acct.mergedInto + '.' }); return true; }
    if (banActive(acct)) { catchDevice(acct, req); sendJson(res, 200, { error: 'banned', message: 'This account is banned.' }); return true; }
    acct.salt = crypto.randomBytes(16).toString('hex'); acct.hash = hashPassword(pw, acct.salt);
    acct.revokedBefore = Date.now(); delete acct.reset;
    const recoveryCode = issueRecovery(acct);   // the used code is gone; here is the next one
    await putAccount(acct);
    for (const [tok, sess] of sessions) if (sess.username.toLowerCase() === acct.username.toLowerCase()) sessions.delete(tok);
    await new Promise((r) => setTimeout(r, 5));
    try { noteDevice(acct, req); } catch (e) {} const token = await createSession(acct);
    sendJson(res, 200, { ok: true, username: acct.username, id: acct.id, token, recoveryCode }, authCookies(acct, token));
    return true;
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    const tok = tokenFromReq(req);
    if (tok) { sessions.delete(tok); try { await kvDel(sessKey(tok)); } catch (e) {} }
    sendJson(res, 200, { ok: true }, clearCookies());
    return true;
  }

  sendJson(res, 404, { error: 'unknown' });
  return true;
}
