/* Emotes for every game: one emote wheel across the casino, Games (Bedwars, Starship Traitor and the
   other minigames) and chat. Players can draw or upload their own emote; staff approve it before anyone
   else can see it. Images live on disk in .data/emotes (128x128 PNG, at most 60 KB), the list in
   .data/emotes.json, so they don't use database traffic.
   An emote is sent around as a "ref": "u:<emoji>" for a built-in, "c:<id>" for a custom one. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data');
const IMG = path.join(DIR, 'emotes'), FILE = path.join(DIR, 'emotes.json');
export const BUILTIN = ['👋', '😂', '😎', '🔥', '❤️', '🎉', '😮', '👏', '💀', '🤑', '😭', '😡', '🤔', '👀', '💯', '🙏', '🥳', '😴', '🤡', '👑', '🎯', '⚔️', '🛡️', '🍀', 'GG', 'EZ', '?!', '❄️'];
const DEFAULT_WHEEL = ['u:👋', 'u:😂', 'u:🔥', 'u:GG', 'u:😮', 'u:❤️', 'u:💀', 'u:😎'];
const MAX_PER_USER = 12, MAX_PENDING = 3, MAX_BYTES = 60 * 1024;
let D = { emotes: {}, wheels: {}, byName: {} };
try { if (fs.existsSync(FILE)) D = Object.assign(D, JSON.parse(fs.readFileSync(FILE, 'utf8'))); } catch (e) {}
D.byName = {}; for (const id in D.emotes) D.byName[D.emotes[id].name] = id;
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = null; try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify({ emotes: D.emotes, wheels: D.wheels })); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }, 1500); }

function pubE(e) { return { id: e.id, name: e.name, by: e.by, status: e.status, public: !!e.public, url: '/emotes/' + e.id + '.png?v=' + (e.v || 1), created: e.created, note: e.note || '' }; }
// can this player use this emote? (built-ins always; custom ones once approved and public, or their own)
export function usable(ref, uid) {
  if (typeof ref !== 'string') return false;
  if (ref.startsWith('u:')) return BUILTIN.includes(ref.slice(2));
  if (ref.startsWith('c:')) { const e = D.emotes[ref.slice(2)]; return !!(e && e.status === 'ok' && (e.public || (uid && e.uid === uid))); }
  return false;
}
export function cleanRef(ref, uid) { return usable(ref, uid) ? ref : null; }
export function wheelOf(uid) { const w = (uid && D.wheels[uid]) || DEFAULT_WHEEL; return w.map((r) => (usable(r, uid) ? r : null)).map((r, i) => r || DEFAULT_WHEEL[i]); }
export function listFor(uid) {
  const all = Object.values(D.emotes);
  return {
    builtin: BUILTIN.map((e) => 'u:' + e),
    mine: all.filter((e) => uid && e.uid === uid).sort((a, b) => b.created - a.created).map(pubE),
    shared: all.filter((e) => e.status === 'ok' && e.public).sort((a, b) => (b.uses || 0) - (a.uses || 0) || b.created - a.created).slice(0, 200).map(pubE),
    wheel: wheelOf(uid), limits: { max: MAX_PER_USER, pending: MAX_PENDING }
  };
}
// name -> url, for chat (:name:) and for drawing custom refs
export function catalog() { const o = {}; for (const e of Object.values(D.emotes)) if (e.status === 'ok') o[e.id] = { name: e.name, url: '/emotes/' + e.id + '.png?v=' + (e.v || 1), public: !!e.public, uid: e.uid, by: e.by }; return o; }
export function noteUse(ref) { if (ref && ref.startsWith('c:')) { const e = D.emotes[ref.slice(2)]; if (e) { e.uses = (e.uses || 0) + 1; save(); } } }

const lastMake = new Map();
export function createEmote(user, body) {
  if (!user) return { error: 'login', message: 'Sign in to make emotes.' };
  const name = String(body.name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  if (name.length < 2) return { error: 'bad', message: 'Give it a name: 2 to 20 letters, numbers or _.' };
  if (D.byName[name]) return { error: 'taken', message: 'That name is taken. Try another.' };
  const mine = Object.values(D.emotes).filter((e) => e.uid === user.id);
  if (mine.length >= MAX_PER_USER) return { error: 'limit', message: 'You have ' + MAX_PER_USER + ' emotes. Delete one to make another.' };
  if (mine.filter((e) => e.status === 'pending').length >= MAX_PENDING) return { error: 'limit', message: 'You already have ' + MAX_PENDING + ' emotes waiting for review.' };
  const now = Date.now(); if (now - (lastMake.get(user.id) || 0) < 20000) return { error: 'slow', message: 'Wait a few seconds before making another one.' };
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.png || '')); if (!m) return { error: 'bad', message: 'The image did not come through. Try again.' };
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > MAX_BYTES || buf.length < 60) return { error: 'big', message: 'That image is too big. Keep it simple, or try a smaller picture.' };
  if (buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(16) !== 128 || buf.readUInt32BE(20) !== 128) return { error: 'bad', message: 'Emotes have to be 128 by 128 pixels.' };
  const id = crypto.randomBytes(5).toString('hex');
  try { fs.mkdirSync(IMG, { recursive: true }); fs.writeFileSync(path.join(IMG, id + '.png'), buf); } catch (e) { return { error: 'disk', message: 'Could not save it. Try again later.' }; }
  const e = { id, name, uid: user.id, by: user.username, status: 'pending', public: body.public !== false, created: now, uses: 0, v: 1 };
  D.emotes[id] = e; D.byName[name] = id; lastMake.set(user.id, now); save();
  return { ok: true, emote: pubE(e) };
}
export function deleteEmote(user, id, staff) {
  const e = D.emotes[id]; if (!e) return { error: 'missing', message: 'No such emote.' };
  if (!staff && (!user || e.uid !== user.id)) return { error: 'mine', message: 'That isn’t yours.' };
  delete D.emotes[id]; delete D.byName[e.name]; try { fs.unlinkSync(path.join(IMG, id + '.png')); } catch (er) {}
  for (const k in D.wheels) D.wheels[k] = D.wheels[k].map((r) => (r === 'c:' + id ? null : r));
  save(); return { ok: true };
}
export function setWheel(user, slots) {
  if (!user) return { error: 'login', message: 'Sign in to set your emote wheel.' };
  if (!Array.isArray(slots) || slots.length !== 8) return { error: 'bad', message: 'The wheel has 8 slots.' };
  D.wheels[user.id] = slots.map((r, i) => (usable(r, user.id) ? r : DEFAULT_WHEEL[i])); save();
  return { ok: true, wheel: wheelOf(user.id) };
}
export function setPublic(user, id, pub) { const e = D.emotes[id]; if (!e || !user || e.uid !== user.id) return { error: 'mine', message: 'That isn’t yours.' }; e.public = !!pub; save(); return { ok: true, emote: pubE(e) }; }
// staff
export function pendingEmotes() { return Object.values(D.emotes).filter((e) => e.status === 'pending').sort((a, b) => a.created - b.created).map(pubE); }
export function reviewEmote(id, ok, note) { const e = D.emotes[id]; if (!e) return { error: 'missing', message: 'No such emote.' }; e.status = ok ? 'ok' : 'rejected'; e.note = ok ? '' : String(note || '').slice(0, 120); e.reviewed = Date.now(); save(); return { ok: true, emote: pubE(e) }; }
export function emoteImagePath(id) { if (!/^[0-9a-f]{10}$/.test(id)) return null; const p = path.join(IMG, id + '.png'); return fs.existsSync(p) ? p : null; }
export function pendingCount() { let n = 0; for (const id in D.emotes) if (D.emotes[id].status === 'pending') n++; return n; }
