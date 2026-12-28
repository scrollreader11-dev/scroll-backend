// Anti-spam for every chat on ScrollHub (casino, Game Hub, Rust 2D, Watch and Discord).
// One tracker per person (their account, or their address as a guest), shared by all chats, so
// spamming in one place and moving to another doesn't reset anything, and reconnecting doesn't either.
//
// What counts as spam:
//  * too many messages too fast (a burst, or too many in a minute)
//  * the same or nearly the same message over and over ("hi", "hii", "hiii", "HI!!")
//  * junk: walls of one letter, keyboard mashing, all capitals, emoji walls
//  * raids: the same message from several people at once
// What happens: the message is dropped with a short note. Repeating it earns a strike, and strikes
// give a chat mute that grows (1 min, 5 min, 15 min, 1 hour). Staff are never limited.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Active mutes survive a restart (updates restart the server).
const MFILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data', 'chatmutes.json');
function saveMutes() { try { const now = Date.now(), o = {}; for (const [k, p] of people) if (p.mutedUntil > now) o[k] = { u: p.mutedUntil, n: p.nick, w: p.why || '' }; fs.mkdirSync(path.dirname(MFILE), { recursive: true }); fs.writeFileSync(MFILE, JSON.stringify(o)); } catch (e) {} }
let S = { enabled: true, level: 'normal', slowAll: 0 };   // level: relaxed | normal | strict; slowAll: seconds between messages for everyone
const LV = {
  relaxed: { burst: 7, burstMs: 8000, perMin: 25, repeats: 3 },
  normal: { burst: 5, burstMs: 8000, perMin: 18, repeats: 2 },
  strict: { burst: 4, burstMs: 10000, perMin: 12, repeats: 2 }
};
const MUTES = [60, 300, 900, 3600];   // seconds, by strike number
const people = new Map();             // key -> { times, said, strikes, mutedUntil, nick, last }
const raid = new Map();               // normalized text -> { keys: Set, at }
try { const o = JSON.parse(fs.readFileSync(MFILE, 'utf8')); const now = Date.now(); for (const k in o) if (o[k].u > now) people.set(k, { key: k, times: [], said: [], strikes: [], mutedUntil: o[k].u, nick: o[k].n, why: o[k].w, last: now, soft: 0 }); } catch (e) {}
let onChange = null;
export function antiSpamInit(o) { if (o && o.settings) S = { ...S, ...o.settings }; onChange = o && o.save; setInterval(sweep, 60000).unref(); }
function sweep() { const now = Date.now(); for (const [k, p] of people) if (now - p.last > 2 * 3600000 && p.mutedUntil < now) people.delete(k); for (const [t, r] of raid) if (now - r.at > 60000) raid.delete(t); }
const norm = (t) => String(t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '').replace(/(.)\1+/g, '$1');
function similar(a, b) {   // Dice coefficient on letter pairs: 1 = same, 0 = nothing alike
  if (a === b) return 1; if (a.length < 2 || b.length < 2) return 0;
  const m = new Map(); for (let i = 0; i < a.length - 1; i++) { const g = a.substr(i, 2); m.set(g, (m.get(g) || 0) + 1); }
  let hit = 0; for (let i = 0; i < b.length - 1; i++) { const g = b.substr(i, 2), n = m.get(g); if (n) { hit++; m.set(g, n - 1); } }
  return (2 * hit) / (a.length + b.length - 2);
}
function strike(p, now, why) {
  p.strikes = p.strikes.filter((t) => now - t < 2 * 3600000); p.strikes.push(now);
  // The first strike is only a warning; mutes start at the second.
  if (p.strikes.length === 1) { p.times = []; return { err: 'Slow down. If you keep spamming you\'ll be muted.' }; }
  const secs = MUTES[Math.min(MUTES.length - 1, p.strikes.length - 2)];
  p.mutedUntil = now + secs * 1000; p.why = why; saveMutes();
  try { onChange && onChange({ type: 'mute', nick: p.nick, key: p.key, secs, why }); } catch (e) {}
  return { err: 'Muted for spam (' + why + ') for ' + (secs >= 60 ? Math.round(secs / 60) + ' min' : secs + ' s') + '.', muted: p.mutedUntil };
}
const left = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? Math.ceil(s / 60) + ' min' : s + ' s'; };
// key: who (account id, or "ip:" + address). Returns null to allow, or { err, muted? }.
export function spamCheck(key, nick, text, opts) {
  if (!S.enabled || !key) return null;
  if (opts && opts.staff) return null;
  const now = Date.now(), L = LV[S.level] || LV.normal;
  let p = people.get(key);
  if (!p) { p = { key, times: [], said: [], strikes: [], mutedUntil: 0, nick, last: now, soft: 0 }; people.set(key, p); }
  p.nick = nick || p.nick; p.last = now;
  if (p.mutedUntil > now) return { err: 'You can’t chat for ' + left(p.mutedUntil - now) + (p.why ? ' (' + (/^staff: /.test(p.why) ? 'muted by staff for ' + p.why.slice(7) : p.why) + ')' : '') + '.', muted: p.mutedUntil };
  // Slow mode for everyone (set by staff)
  if (S.slowAll > 0 && p.times.length && now - p.times[p.times.length - 1] < S.slowAll * 1000) return { err: 'Slow mode: one message every ' + S.slowAll + ' s.' };
  const raw = String(text), n = norm(raw);
  // Junk
  const letters = raw.replace(/[^A-Za-z]/g, ''), caps = raw.replace(/[^A-Z]/g, '').length;
  const emoji = (raw.match(/\p{Extended_Pictographic}/gu) || []).length;
  let junk = '';
  if (letters.length >= 12 && caps / letters.length > 0.75) junk = 'Please don\'t type in all capitals.';
  else if (emoji > 8) junk = 'That\'s a lot of emoji. Try fewer.';
  else if (raw.length >= 24 && new Set(raw.replace(/\s/g, '')).size <= 3) junk = 'That looks like spam.';
  else if (/[bcdfghjklmnpqrstvwxz]{9,}/i.test(raw.replace(/\s/g, '')) && !/https?:/.test(raw)) junk = 'That looks like keyboard mashing.';
  if (junk) { p.soft++; if (p.soft >= 4) { p.soft = 0; return strike(p, now, 'junk messages'); } return { err: junk }; }
  // Too fast
  p.times = p.times.filter((t) => now - t < 60000);
  const recent = p.times.filter((t) => now - t < L.burstMs).length;
  if (recent >= L.burst) return strike(p, now, 'too many messages too fast');
  if (p.times.length >= L.perMin) return strike(p, now, 'too many messages in a minute');
  // Same thing again
  p.said = p.said.filter((s) => now - s.at < 45000);
  if (n.length >= 2) {
    const same = p.said.filter((s) => similar(s.n, n) >= 0.8).length;
    if (same >= L.repeats + 1) return strike(p, now, 'repeating the same message');
    if (same >= L.repeats) { p.soft++; if (p.soft >= 4) { p.soft = 0; return strike(p, now, 'repeating the same message'); } return { err: 'You already said that.' }; }
  }
  // Raids: the same message from several people at once
  if (n.length >= 8) {
    let r = raid.get(n); if (!r || now - r.at > 30000) { r = { keys: new Set(), at: now }; raid.set(n, r); }
    r.keys.add(key);
    if (r.keys.size >= 4) return { err: 'Lots of people just sent that exact message. Say something else.' };
  }
  p.times.push(now); p.said.push({ n, at: now });
  if (p.soft > 0 && Math.random() < 0.2) p.soft--;
  return null;
}
// Mute someone in every chat (chat reports and staff use this). secs = 0 lifts it.
export function spamMute(key, secs, why, nick) {
  if (!key) return; const now = Date.now(); let p = people.get(key);
  if (!p) { p = { key, times: [], said: [], strikes: [], mutedUntil: 0, nick: nick || key, last: now, soft: 0 }; people.set(key, p); }
  p.mutedUntil = secs > 0 ? Math.max(p.mutedUntil, now + secs * 1000) : 0; p.why = why; p.last = now; if (nick) p.nick = nick; saveMutes();
  try { onChange && onChange({ type: secs > 0 ? 'mute' : 'unmute', nick: p.nick, key, secs, why }); } catch (e) {}
}
export function spamMutedUntil(key) { const p = people.get(key); return p && p.mutedUntil > Date.now() ? p.mutedUntil : 0; }
// Staff panel
export function spamAdmin(action, body) {
  const now = Date.now();
  if (action === 'spam.state') return { ok: true, settings: S, muted: [...people.values()].filter((p) => p.mutedUntil > now).map((p) => ({ key: p.key, nick: p.nick, until: p.mutedUntil, why: p.why, strikes: p.strikes.length })), watching: people.size };
  if (action === 'spam.settings') {
    const b = body.settings || {};
    if (typeof b.enabled === 'boolean') S.enabled = b.enabled;
    if (LV[b.level]) S.level = b.level;
    if (b.slowAll != null) S.slowAll = Math.max(0, Math.min(120, b.slowAll | 0));
    try { onChange && onChange({ type: 'settings', settings: S }); } catch (e) {}
    return { ok: true, settings: S };
  }
  if (action === 'spam.unmute') { const p = people.get(String(body.key || '')); if (p) { p.mutedUntil = 0; p.strikes = []; p.soft = 0; } saveMutes(); return { ok: true }; }
  if (action === 'spam.unmuteall') { for (const p of people.values()) { p.mutedUntil = 0; p.strikes = []; } saveMutes(); return { ok: true }; }
  return { error: 'bad', message: 'Unknown action.' };
}
