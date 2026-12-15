// ScrollHub anti-cheat. One place that every multiplayer game (Game Hub, its matches, the casino
// world, Rust 2D) reports movement and traffic to.
//
// How it avoids false bans:
//  * Movement is never trusted, but one odd packet is never punished. A speed budget refills with
//    real (server) time, so a lag spike can't be mistaken for speed, and a burst after a lag spike
//    is only rubber-banded back, not scored, unless it keeps happening.
//  * A player is only scored when they keep moving faster than the game allows over whole
//    seconds, many times, inside a short window. Points also wear off over time.
//  * Staff and anyone on the exempt list are never punished (they are still logged).
//  * Every action keeps its evidence (how fast, how often, which game) for the owner to review,
//    and bans from AutoMod can be lifted in one click.
let ctx = { kvGet: null, kvSet: null, alert: () => {}, banAccount: null, isStaff: () => false };
const KEY = 'sh:anticheat';
const DEF = {
  enabled: true,
  logOnly: false,            // record everything, never kick or ban (a safe "test" mode)
  sensitivity: 'normal',     // relaxed | normal | strict
  action: 'kick',            // flag | kick | gameban | ban  (what happens when someone crosses the line)
  banMins: 60,               // length of a game ban or account ban
  repeatBan: true,           // three kicks in a day turns into a game ban
  checks: { speed: true, teleport: true, lag: true, flood: true, invalid: true },
  exempt: []                 // usernames that are never punished
};
const SENS = { relaxed: { act: 160, warn: 50, ratio: 1.45 }, normal: { act: 100, warn: 30, ratio: 1.3 }, strict: { act: 60, warn: 20, ratio: 1.2 } };
let S = JSON.parse(JSON.stringify(DEF));
let bans = {};               // key -> { until, nick, why, by, at }
let log = [];                // { at, key, nick, game, kind, detail, score, act }
const live = new Map();      // key -> tracker for anyone seen recently
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(async () => { saveT = null; try { ctx.kvSet && await ctx.kvSet(KEY, JSON.stringify({ S, bans, log: log.slice(0, 300) })); } catch (e) {} }, 3000); }
export async function initAntiCheat(o) {
  ctx = { ...ctx, ...o };
  try { const raw = ctx.kvGet && await ctx.kvGet(KEY); if (raw) { const d = JSON.parse(raw); if (d.S) S = { ...DEF, ...d.S, checks: { ...DEF.checks, ...(d.S.checks || {}) } }; if (d.bans) bans = d.bans; if (Array.isArray(d.log)) log = d.log; } } catch (e) {}
  setInterval(() => { const now = Date.now(); for (const [k, t] of live) if (now - t.seen > 15 * 60000) live.delete(k); for (const k in bans) if (bans[k].until && bans[k].until < now) delete bans[k]; }, 60000).unref();
}
const sens = () => SENS[S.sensitivity] || SENS.normal;
const keyOf = (w) => (w.cid ? 'u:' + w.cid : 'ip:' + (w.ip || '?'));

function tracker(w, now) {
  const k = keyOf(w);
  let t = live.get(k);
  if (!t) { t = { key: k, nick: w.nick, cid: w.cid || '', ip: w.ip || '', game: w.game, score: 0, peak: 0, scoreAt: now, seen: now, flags: {}, ev: [], kicks: [], warned: 0, acted: 0 }; live.set(k, t); }
  t.nick = w.nick || t.nick; t.game = w.game || t.game; t.seen = now; t.staff = !!w.staff;
  // points wear off: 1 per second
  t.score = Math.max(0, t.score - (now - t.scoreAt) / 1000); t.scoreAt = now;
  return t;
}
function exempt(w) { return !!w.staff || (w.nick && S.exempt.some((n) => n.toLowerCase() === String(w.nick).toLowerCase())); }

// A ban from the games (Game Hub, casino world, Rust 2D). The site itself still works.
export function gameBanned(w) {
  const now = Date.now();
  for (const k of [w.cid ? 'u:' + w.cid : '', w.ip ? 'ip:' + w.ip : '']) { const b = k && bans[k]; if (b && (!b.until || b.until > now)) return b; }
  return null;
}
function addLog(t, kind, detail, act) {
  log.unshift({ at: Date.now(), key: t.key, nick: t.nick, game: t.game, kind, detail: String(detail).slice(0, 160), score: Math.round(t.score), act: act || '' });
  if (log.length > 400) log.length = 400;
  save();
}

// Points for something suspicious. Acts once the score crosses the line for the chosen sensitivity.
function hit(w, t, kind, pts, detail, now) {
  if (!S.enabled || !S.checks[kind]) return null;
  t.flags[kind] = (t.flags[kind] || 0) + 1;
  t.ev.unshift({ at: now, kind, detail: String(detail).slice(0, 120) }); if (t.ev.length > 30) t.ev.length = 30;
  t.score += pts; t.peak = Math.max(t.peak, t.score);
  const L = sens();
  if (t.score >= L.warn && now - t.warned > 120000) { t.warned = now; addLog(t, kind, 'Suspicious: ' + detail, 'flagged'); try { ctx.alert({ channel: 'reports', text: '🛡 Anti-cheat: ' + (t.nick || 'a guest') + ' looks suspicious in ' + (t.game || 'a game') + ' (' + kind + ': ' + detail + '). Score ' + Math.round(t.score) + '. Admin tools > Anti-cheat.' }); } catch (e) {} }
  if (t.score < L.act || now - t.acted < 30000) return null;
  t.acted = now;
  if (S.logOnly || exempt(w)) { addLog(t, kind, detail, exempt(w) ? 'exempt (staff)' : 'test mode: no action'); t.score = L.warn; return null; }
  let act = S.action;
  t.kicks = t.kicks.filter((x) => now - x < 86400000);
  if (act === 'kick' && S.repeatBan && t.kicks.length >= 2) act = 'gameban';
  t.score = 0;
  return punish(t, act, kind, detail, 'Anti-cheat');
}
function punish(t, act, kind, detail, by) {
  const now = Date.now(), mins = Math.max(5, Math.min(10080, S.banMins | 0 || 60));
  const why = kind === 'speed' ? 'moving faster than the game allows' : kind === 'teleport' ? 'teleporting' : kind === 'lag' ? 'lag switching' : kind === 'flood' ? 'flooding the game server' : kind === 'invalid' ? 'sending broken game data' : kind;
  if (act === 'flag') { addLog(t, kind, detail, 'flagged'); return null; }
  if (act === 'kick') { t.kicks.push(now); addLog(t, kind, detail, 'kicked'); bans[t.key] = { until: now + 2 * 60000, nick: t.nick, why: 'Kicked by anti-cheat for ' + why, by, at: now, kind, short: true }; save(); return { kick: 'Anti-cheat kicked you for ' + why + '. You can come back in 2 minutes.' }; }
  bans[t.key] = { until: now + mins * 60000, nick: t.nick, why: 'Anti-cheat: ' + why, by, at: now, kind };
  if (act === 'ban' && t.cid && ctx.banAccount) { try { ctx.banAccount(t.cid, t.nick, mins, 'Anti-cheat: ' + why, detail); } catch (e) {} }
  addLog(t, kind, detail, act === 'ban' ? 'banned ' + mins + ' min' : 'game ban ' + mins + ' min');
  try { ctx.alert({ channel: 'reports', text: '🛡 Anti-cheat ' + (act === 'ban' ? 'banned' : 'game-banned') + ' ' + (t.nick || 'a guest') + ' for ' + mins + ' min (' + why + ': ' + detail + '). Lift it in Admin tools > Anti-cheat.', push: true, topOnly: true, title: 'Anti-cheat ban', body: (t.nick || 'A guest') + ': ' + why }); } catch (e) {}
  save();
  return { kick: 'Anti-cheat removed you for ' + why + '. You are blocked from the games for ' + mins + ' minutes. If this is a mistake, appeal to the owner.' };
}

// ---------------------------------------------------------------- movement
// st: an object kept per player by the game (we store the budget on it). (fx, fy) where they are
// now on the server, (x, y) where they say they moved. speed: their top speed in px/s right now
// (sprint, potions and boosts included). extra: allowed knockback/dash distance on top.
// Returns the position to accept and whether to snap them back.
export function acMove(w, st, fx, fy, x, y, now, speed, extra) {
  const a = st.__ac || (st.__ac = { b: 0, t: now, win: [], last: now, burst: 0 });
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e7 || Math.abs(y) > 1e7) { const t = tracker(w, now); const r = hit(w, t, 'invalid', 6, 'impossible position', now); return { x: fx, y: fy, bad: true, kick: r && r.kick }; }
  const gap = Math.min(5, Math.max(0, (now - a.t) / 1000)); a.t = now;
  const cap = speed * 0.8 + 40;                                         // most you can bank: under a second of walking
  a.b = Math.min(cap, a.b + speed * 1.2 * gap);                         // refills with real (server) time
  const dx = x - fx, dy = y - fy, d = Math.hypot(dx, dy);
  let ox = x, oy = y, bad = false, kick = null;
  const allowed = a.b + (extra || 0);
  if (d > allowed) { const k = allowed / d; ox = fx + dx * k; oy = fy + dy * k; bad = true; }
  a.b = Math.max(0, a.b - Math.max(0, Math.min(d, allowed) - (extra || 0)));
  // Measure real speed over whole windows (1.5 s), ignoring single packets: one packet can't
  // count for more than a bank-full, and knockback/boost distance is taken off.
  a.win.push([now, Math.min(Math.max(0, d - (extra || 0)), cap)]); while (a.win.length && now - a.win[0][0] > 1500) a.win.shift();
  const t = tracker(w, now);
  if (d > Math.max(400, speed * 2.5) + (extra || 0) && S.checks.teleport) {
    // a jump of several seconds of walking in one message
    if (gap < 0.6) { const r = hit(w, t, 'teleport', 12, 'jumped ' + Math.round(d) + ' px in ' + Math.round(gap * 1000) + ' ms', now); kick = r && r.kick; }
    else if (S.checks.lag) { a.burst++; if (a.burst >= 3) { a.burst = 0; const r = hit(w, t, 'lag', 10, 'froze then jumped ' + Math.round(d) + ' px, 3 times', now); kick = r && r.kick; } }
  }
  if (a.win.length >= 6) {
    const span = (now - a.win[0][0]) / 1000;
    if (span > 1) {
      let dist = 0; for (const s of a.win) dist += s[1];
      const ratio = dist / span / Math.max(1, speed);
      if (ratio > sens().ratio && S.checks.speed) {
        // count at most one bad window every 1.5 s; four in a row (about 6 s of speeding) scores
        if (now - (a.overAt || 0) >= 1500) { a.overAt = now; a.over = (a.over || 0) + 1; }
        if (a.over >= 4) { a.over = 0; a.win = []; const r = hit(w, t, 'speed', Math.min(30, 8 + (ratio - 1) * 20), (Math.round(ratio * 10) / 10) + 'x normal speed for ' + span.toFixed(1) + ' s', now); kick = kick || (r && r.kick); }
      } else if (ratio < 1.05 && now - (a.okAt || 0) >= 1500) { a.okAt = now; a.over = Math.max(0, (a.over || 0) - 1); }
    }
  }
  return { x: ox, y: oy, bad, kick };
}
// Call when the server moves the player itself (respawn, teleport, knockback), so the jump isn't counted.
export function acReset(st) { if (st && st.__ac) { st.__ac.win = []; st.__ac.b = 0; st.__ac.t = Date.now(); } }

// ---------------------------------------------------------------- traffic
// Every message from a game socket. Far more than any real client sends = flood / lag tool.
export function acMsg(w, st, now) {
  const a = st.__acm || (st.__acm = { n: 0, t: now, over: 0 });
  if (now - a.t >= 1000) {
    if (a.n > (w.maxRate || 120)) { a.over++; if (a.over >= 3) { a.over = 0; const t = tracker(w, now); const r = hit(w, t, 'flood', 15, a.n + ' messages a second (normal is under ' + Math.round((w.maxRate || 120) / 2) + ')', now); if (r && r.kick) { a.n = 0; a.t = now; return r; } } }
    else a.over = Math.max(0, a.over - 1);
    a.n = 0; a.t = now;
  }
  a.n++;
  if (a.n > (w.maxRate || 120) * 3) return { drop: true };   // way over: ignore the rest of this second
  return null;
}
export function acInvalid(w, detail) { const now = Date.now(); const t = tracker(w, now); return hit(w, t, 'invalid', 6, detail, now); }

// ---------------------------------------------------------------- staff panel
export function acAdmin(action, body, who) {
  const now = Date.now();
  if (action === 'ac.state') {
    const players = [...live.values()].filter((t) => now - t.seen < 10 * 60000).map((t) => ({ key: t.key, nick: t.nick, game: t.game, score: Math.round(Math.max(0, t.score - (now - t.scoreAt) / 1000)), peak: Math.round(t.peak), flags: t.flags, ev: t.ev.slice(0, 12), seen: t.seen, staff: t.staff, kicks: t.kicks.length })).sort((a, b) => b.peak - a.peak || b.score - a.score);
    const bl = Object.entries(bans).filter(([, b]) => !b.until || b.until > now).map(([key, b]) => ({ key, ...b })).sort((a, b) => b.at - a.at);
    const day = log.filter((x) => now - x.at < 86400000);
    return { ok: true, settings: S, sens: SENS, players, bans: bl, log: log.slice(0, 150), stats: { flagged: day.filter((x) => x.act === 'flagged').length, kicked: day.filter((x) => x.act === 'kicked').length, banned: day.filter((x) => /ban/.test(x.act)).length, watching: players.length } };
  }
  if (action === 'ac.settings') {
    const b = body.settings || {};
    if (typeof b.enabled === 'boolean') S.enabled = b.enabled;
    if (typeof b.logOnly === 'boolean') S.logOnly = b.logOnly;
    if (SENS[b.sensitivity]) S.sensitivity = b.sensitivity;
    if (['flag', 'kick', 'gameban', 'ban'].includes(b.action)) S.action = b.action;
    if (b.banMins != null) S.banMins = Math.max(5, Math.min(10080, b.banMins | 0));
    if (typeof b.repeatBan === 'boolean') S.repeatBan = b.repeatBan;
    if (b.checks) for (const k of Object.keys(DEF.checks)) if (typeof b.checks[k] === 'boolean') S.checks[k] = b.checks[k];
    if (Array.isArray(b.exempt)) S.exempt = b.exempt.map((x) => String(x).trim().slice(0, 24)).filter(Boolean).slice(0, 100);
    addLog({ key: '-', nick: who.username, game: 'settings', score: 0 }, 'settings', 'changed settings', 'by ' + who.username);
    save(); return { ok: true, settings: S };
  }
  const t = live.get(String(body.key || ''));
  if (action === 'ac.kick' || action === 'ac.gameban' || action === 'ac.ban') {
    if (!t) return { error: 'gone', message: 'That player isn\'t online any more.' };
    if (t.staff) return { error: 'staff', message: 'Staff can\'t be punished by anti-cheat.' };
    const old = S.banMins; if (body.mins) S.banMins = Math.max(5, Math.min(10080, body.mins | 0));
    const r = punish(t, action === 'ac.kick' ? 'kick' : action === 'ac.ban' ? 'ban' : 'gameban', 'manual', 'by ' + who.username + (body.note ? ': ' + String(body.note).slice(0, 80) : ''), who.username);
    S.banMins = old;
    t.pendingKick = r && r.kick; save(); return { ok: true };
  }
  if (action === 'ac.clear') { if (t) { t.score = 0; t.peak = 0; t.flags = {}; t.ev = []; t.kicks = []; } return { ok: true }; }
  if (action === 'ac.exempt') { const n = String(body.nick || (t && t.nick) || '').trim(); if (n && !S.exempt.some((x) => x.toLowerCase() === n.toLowerCase())) S.exempt.push(n); if (t) { t.score = 0; } save(); return { ok: true, settings: S }; }
  if (action === 'ac.unban') { delete bans[String(body.key || '')]; addLog({ key: String(body.key), nick: String(body.nick || ''), game: '', score: 0 }, 'unban', 'lifted', 'by ' + who.username); save(); return { ok: true }; }
  if (action === 'ac.unbanall') { bans = {}; save(); return { ok: true }; }
  if (action === 'ac.clearlog') { log = []; save(); return { ok: true }; }
  return { error: 'bad', message: 'Unknown anti-cheat action.' };
}
// A kick the owner pressed in the panel: games check this on the player's next message.
export function acPendingKick(w) { const t = live.get(keyOf(w)); if (t && t.pendingKick) { const k = t.pendingKick; t.pendingKick = null; return k; } return null; }
