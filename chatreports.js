/* Chat reports: players report one chat message (casino, Games and Starship Traitor, Discord). The report keeps
   the exact message and what was said around it, so staff can judge it in one look and act with one click.
   Several different people reporting the same player in a short time mutes that player for 15 minutes
   on their own (staff can lift it), so a bully is stopped even when no staff member is online.
   Stored on disk in .data/chatreports.json. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findLine, lineContext } from './chatguard.js';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data'), FILE = path.join(DIR, 'chatreports.json');
export const REASONS = { mean: 'Mean or bullying', words: 'Bad words', spam: 'Spam', personal: 'Asking for or sharing personal info', other: 'Something else' };
const SCOPES = { casino: 'Casino', games: 'Games', discord: 'Discord', watch: 'Watch' };
const AUTO_N = 3, AUTO_WINDOW = 15 * 60000, AUTO_MUTE = 15 * 60;
let R = [];
try { if (fs.existsSync(FILE)) R = JSON.parse(fs.readFileSync(FILE, 'utf8')) || []; } catch (e) { R = []; }
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = null; try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(R.slice(-600))); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }, 1200); }

// server.js fills these in: Discord lookups, muting, alerts.
let H = { discordFind: null, mute: null, alert: null, mutedUntil: null };
export function setReportHooks(h) { H = Object.assign(H, h || {}); }

const rate = new Map();
const line = (x) => ({ nick: x.nick, text: x.text, at: x.at, cid: x.cid });

/* reporter: { id, name, key } (key is the account id, or "ip:..." for a guest). body: { scope, mid, channel, reason, note } */
export function reportMessage(reporter, body) {
  const scope = String(body.scope || ''), mid = String(body.mid || '').slice(0, 40), reason = REASONS[body.reason] ? body.reason : 'other';
  if (!SCOPES[scope] || !mid) return { error: 'bad', message: 'That message can’t be reported.' };
  const now = Date.now(), rl = (rate.get(reporter.key) || []).filter((t) => now - t < 10 * 60000);
  if (rl.length >= 10) return { error: 'slow', message: 'You’ve sent a lot of reports. Staff will get to them; try again in a few minutes.' };
  let msg = null, ctx = [], where = SCOPES[scope], ownerOnly = false;
  if (scope === 'discord') {
    const f = H.discordFind ? H.discordFind(String(body.channel || ''), mid) : null;
    if (!f) return { error: 'gone', message: 'That message is gone, so it can’t be reported.' };
    msg = f.msg; ctx = f.context; where = f.where; ownerOnly = !!f.dm;
  } else {
    const l = findLine(mid); if (!l || l.scope !== scope) return { error: 'gone', message: 'That message is too old to report. Report the player from their profile instead.' };
    msg = line(l); ctx = lineContext(l, 8, 4).map(line);
    if (l.place && l.place.startsWith('room:')) where += ' match'; else if (l.place === 'hub') where += ' hub';
  }
  if (msg.cid && msg.cid === reporter.key) return { error: 'self', message: 'That’s your own message.' };
  rl.push(now); rate.set(reporter.key, rl);
  let rep = R.find((x) => x.scope === scope && x.mid === mid);
  if (rep) {
    if (rep.reporters.some((p) => p.key === reporter.key)) return { ok: true, already: true };
    rep.reporters.push({ key: reporter.key, name: reporter.name, reason, at: now }); if (rep.status === 'dismissed') rep.status = 'open';
  } else {
    rep = { id: 'c' + now.toString(36) + Math.random().toString(36).slice(2, 5), scope, mid, channel: String(body.channel || ''), where, ownerOnly, target: { key: msg.cid, name: msg.nick }, text: msg.text, at: msg.at || now,
      context: ctx.slice(-14), reporters: [{ key: reporter.key, name: reporter.name, reason, at: now }], status: 'open', created: now };
    R.push(rep); if (R.length > 600) R.splice(0, R.length - 600);
  }
  // Several different people reporting the same player recently: mute them for a while, then let staff decide.
  if (rep.target.key && !rep.auto) {
    const who = new Set(); R.forEach((x) => { if (x.target.key === rep.target.key && x.status !== 'dismissed') x.reporters.forEach((p) => { if (now - p.at < AUTO_WINDOW) who.add(p.key); }); });
    if (who.size >= AUTO_N) { rep.auto = { at: now, secs: AUTO_MUTE }; try { H.mute && H.mute(rep.target.key, AUTO_MUTE, 'reported by ' + who.size + ' players', rep.target.name); } catch (e) {} }
  }
  save();
  try { H.alert && H.alert(rep, reporter, reason); } catch (e) {}
  return { ok: true };
}

export function reportList(owner) {
  const vis = R.filter((x) => owner || !x.ownerOnly);
  const open = vis.filter((x) => x.status === 'open').sort((a, b) => b.reporters.length - a.reporters.length || b.created - a.created);
  const done = vis.filter((x) => x.status !== 'open').sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 30);
  const withMute = (x) => Object.assign({}, x, { reasonText: REASONS[x.reporters[0].reason], mutedUntil: H.mutedUntil ? H.mutedUntil(x.target.key) : 0, priors: R.filter((y) => y !== x && y.target.key === x.target.key && y.status === 'actioned').length });
  return { ok: true, open: open.map(withMute), done: done.map(withMute), reasons: REASONS };
}
export function openCount(owner) { return R.filter((x) => x.status === 'open' && (owner || !x.ownerOnly)).length; }

/* act: dismiss | mute15 | mute60 | mute1d | delete (Discord only; also mutes nothing) | unmute */
export function reportAct(id, act, staff, owner) {
  const rep = R.find((x) => x.id === id); if (!rep || (rep.ownerOnly && !owner)) return { error: 'missing', message: 'That report is gone.' };
  const MUTES = { mute15: 900, mute60: 3600, mute1d: 86400 };
  let did = '';
  if (act === 'dismiss') { rep.status = 'dismissed'; did = 'Dismissed'; }
  else if (MUTES[act]) {
    if (!rep.target.key) return { error: 'who', message: 'We don’t know who sent that message.' };
    H.mute && H.mute(rep.target.key, MUTES[act], 'staff: ' + REASONS[rep.reporters[0].reason].toLowerCase(), rep.target.name);
    rep.status = 'actioned'; did = 'Muted for ' + (act === 'mute15' ? '15 minutes' : act === 'mute60' ? '1 hour' : '1 day');
  } else if (act === 'delete') {
    if (rep.scope !== 'discord') return { error: 'bad', message: 'Only Discord messages can be deleted after they’re sent.' };
    const r = H.discordDelete ? H.discordDelete(rep.channel, rep.mid, owner) : { error: 'no' };
    if (!r || !r.ok) return { error: 'gone', message: 'That message was already deleted.' };
    rep.status = 'actioned'; did = 'Message deleted';
  } else if (act === 'unmute') { H.mute && H.mute(rep.target.key, 0, 'unmuted by staff', rep.target.name); did = 'Unmuted'; }
  else return { error: 'bad', message: 'Unknown action.' };
  rep.doneBy = staff; rep.doneAt = Date.now(); rep.did = did; save();
  return { ok: true, did, report: rep };
}
