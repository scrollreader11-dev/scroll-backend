// ============================================================
// Starship Traitor — server. A social-deduction round on the Bedwars engine (bedwars.js rooms,
// movement, bots, rewards, proximity voice). minigames.js hands every hook here while r.game === 'traitor'.
//  • Crew: do the tasks on your list (stand at the station, finish its little job). Every task fills the ship's bar.
//  • Traitors (1, or 2 with 7+ players): kill when nobody's looking, hide in vents, sabotage the lights or the reactor.
//  • A body or the emergency button calls a meeting: everyone talks, then votes. Most votes is thrown out of the airlock.
//  Crew win: all tasks done, or every traitor voted out. Traitors win: as many traitors as crew, or the reactor melts down.
// Private state (your role, your tasks, the other traitor) goes only to you in 'trme'; the room gets 'trs'.
// ============================================================
const BW = globalThis.BW, MG = globalThis.MG;
const { T } = BW;
let W = BW.W, H = BW.H;
BW.onDims((w, h) => { W = w; H = h; });
let A = null;
export function initTraitor(api) { A = api; }

const rnd = Math.random;
const pick = (a) => a[(rnd() * a.length) | 0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const GM = () => MG.GAMES.traitor;
// ---- host settings (private lobbies). Defaults are the public-match rules.
const DEFAULTS = { traitors: 0, killCd: 24, tasks: 5, discuss: 25, vote: 30, confirm: true, map: 'ship', engineer: false, sheriff: false, scientist: false };
const num = (v, a, b, d) => { v = Math.round(+v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
export function cleanCfg(m, old) {
  const o = { ...DEFAULTS, ...(old || {}) };
  if (m.traitors != null) o.traitors = num(m.traitors, 0, 3, o.traitors);
  if (m.killCd != null) o.killCd = num(m.killCd, 10, 60, o.killCd);
  if (m.tasks != null) o.tasks = num(m.tasks, 2, 10, o.tasks);
  if (m.discuss != null) o.discuss = num(m.discuss, 0, 120, o.discuss);
  if (m.vote != null) o.vote = num(m.vote, 15, 120, o.vote);
  if (typeof m.confirm === 'boolean') o.confirm = m.confirm;
  if (m.map === 'ship' || m.map === 'station') o.map = m.map;
  for (const k of ['engineer', 'sheriff', 'scientist']) if (typeof m[k] === 'boolean') o[k] = m[k];
  return o;
}
const cfg = (r) => (r.trCfg ? r.trCfg : DEFAULTS);
const BOT_PETS = ['pup', 'kitty', 'bunny', 'ducky', 'fox', 'frog', 'penguin', 'panda', 'owl', 'axolotl', 'robot', 'slime'];
const BOT_TRAILS = ['fire', 'galaxy', 'petals', 'pixels', 'rainbow', 'snow', 'lightning'];
const SHOOT_R = 2.4 * T, VITALS_CD = 8000;
const NEAR_ST = 1.5 * T, KILL_R = 1.9 * T, REPORT_R = 2.6 * T, TABLE_R = 3.6 * T, VENT_R = 1.4 * T;
const EJECT_MS = 6500, LIGHTS_MS = 60000, REACTOR_MS = 40000, MAX_MS = 20 * 60000;

const alive = (r) => [...r.ents.values()].filter((e) => !e.dead && !e.elim);
const crewAlive = (r) => alive(r).filter((e) => e.trole === 'c');
const traitorsAlive = (r) => alive(r).filter((e) => e.trole === 't');
const tileOf = (x, y) => Math.floor(y / T) * W + Math.floor(x / T);

// ============================================================ start
export function start(r, addBot) {
  const now = Date.now(), m = r.map;
  while (r.ents.size < (r.noBots ? 4 : GM().max)) addBot(r.ents.size);
  const all = shuffle([...r.ents.values()]);
  // tests only: TR_TEST_ROLE=t (or c) gives the first real player that role
  if (process.env.TR_TEST_ROLE) { const hi = all.findIndex((e) => !e.bot); if (hi >= 0) { const [h] = all.splice(hi, 1); if (process.env.TR_TEST_ROLE === 't') all.unshift(h); else all.push(h); } }
  const autoT = all.length >= 12 ? 3 : all.length >= 7 ? 2 : 1;
  const nT = cfg(r).traitors ? Math.max(1, Math.min(cfg(r).traitors, Math.floor((all.length - 1) / 2))) : autoT;
  r.tr = { nT, phase: 'play', bodies: new Map(), bseq: 1, sabo: null, saboCdAt: r.goAt + 25000, btnAt: r.goAt + 15000, meeting: null, dirty: true, out: [], win: null, reason: '' };
  all.forEach((e, k) => {
    e.trole = k < nT ? 't' : 'c';
    e.team = e.team % 8;
    const s = m.trSpawns[k % m.trSpawns.length];
    e.x = s.x; e.y = s.y; e.ang = Math.atan2(m.trTable.y - s.y, m.trTable.x - s.x);
    e.inv = A.emptyInv(); e.held = 'fists'; e.sword = 1; e.armor = 1; e.god = true;
    e.tasks = pickTasks(m, cfg(r).tasks); e.tdone = []; e.tdo = null;
    e.killAt = r.goAt + 12000; e.btn = 1; e.vent = -1; e.voted = false;
    e.stats = { kills: 0, finals: 0, beds: 0, deaths: 0, tasks: 0, role: e.trole };
    e.ai.trSeen = new Map(); e.ai.trGoal = null; e.ai.trDo = 0;
    // some bots show off shop items (pets and trails), so the ship looks like real players are aboard
    e.tsub = ''; e.shootAt = r.goAt + 15000; e.vitAt = 0;
    if (e.bot && !e.trDressed) { e.trDressed = true; e.look = { ...(e.look || {}) }; if (rnd() < 0.4) e.look.pet = pick(BOT_PETS); if (rnd() < 0.25) e.look.trail = pick(BOT_TRAILS); }
  });
  // filming only: TR_FILM=1 keeps the traitor bots from killing for the first 100s
  if (process.env.TR_FILM) for (const e of r.ents.values()) if (e.bot && e.trole === 't') e.killAt = r.goAt + 100000;
  // host-enabled extra crew roles: one crewmate each, never the same person twice
  const crewPool = shuffle(all.filter((e) => e.trole === 'c')), testSub = process.env.TR_TEST_SUB || '';
  if (testSub) { const hi = crewPool.findIndex((e) => !e.bot); if (hi > 0) crewPool.unshift(crewPool.splice(hi, 1)[0]); }
  for (const k of [...new Set([testSub, 'engineer', 'sheriff', 'scientist'].filter(Boolean))]) {
    if (!cfg(r)[k] && k !== testSub) continue;
    const who = crewPool.find((e) => !e.tsub); if (who) { who.tsub = k; who.stats.role = k; }
  }
  for (const e of r.ents.values()) sendMe(r, e);
  r.tr.dirty = true;
}

// ============================================================ helpers
function taskTotals(r) {
  let done = 0, total = 0;
  for (const e of r.ents.values()) {
    if (e.trole !== 'c') continue;
    done += e.tdone.length;
    total += (e.dead || e.elim) && !e.ejected ? e.tdone.length : e.tasks.length;   // a dead crewmate's unfinished jobs stop counting
  }
  return { done, total };
}
function meMsg(r, e) {
  const o = { t: 'trme', role: e.trole, sub: e.tsub || '', shootAt: e.shootAt || 0, vitAt: e.vitAt || 0, tasks: e.tasks, done: e.tdone, killAt: e.killAt, btn: e.btn, vent: e.vent, voted: e.voted };
  if (e.trole === 't') o.mates = [...r.ents.values()].filter((x) => x.trole === 't' && x !== e).map((x) => x.id);
  return o;
}
function sendMe(r, e) { if (e.conn) A.send(e.conn, meMsg(r, e)); }
function pubState(r, now) {
  const tr = r.tr, tt = taskTotals(r), mt = tr.meeting;
  return {
    t: 'trs', phase: tr.phase, done: tt.done, total: tt.total,
    bodies: [...tr.bodies.values()].map((b) => [b.id, b.v, Math.round(b.x), Math.round(b.y), b.team]),
    sabo: tr.sabo ? { k: tr.sabo.k, endAt: tr.sabo.endAt, held: tr.sabo.held ? tr.sabo.held.map((h) => (h ? 1 : 0)) : null } : null,
    saboCdAt: tr.saboCdAt, btnAt: tr.btnAt,
    meet: mt ? { by: mt.by, body: mt.body, kind: mt.kind, voteAt: mt.voteAt, endAt: mt.endAt, voted: [...mt.votes.keys()], res: mt.res || null, ejectAt: mt.ejectAt || 0 } : null,
    out: tr.out, now,
    cfg: { discuss: cfg(r).discuss, vote: cfg(r).vote, killCd: cfg(r).killCd, confirm: cfg(r).confirm, map: cfg(r).map, nT: tr.nT, engineer: cfg(r).engineer, sheriff: cfg(r).sheriff, scientist: cfg(r).scientist },
  };
}
// A task list: single jobs and two-step jobs (both steps always go to the same player), never more than n.
function pickTasks(m, n) {
  const groups = [], seen = new Set();
  m.trSt.forEach((q) => { if (seen.has(q.id) || q.prev != null) return; const g = [q.id]; seen.add(q.id); let c = q; while (c.next != null) { c = m.trSt[c.next]; g.push(c.id); seen.add(c.id); } groups.push(g); });
  const out = [];
  for (const g of shuffle(groups)) { if (out.length >= n) break; if (out.length + g.length <= n) out.push(...g); }
  return out;
}
// Step 2 of a two-step job opens once step 1 is done.
function taskOpen(r, e, id) { const st = station(r, id); return !!st && (st.prev == null || e.tdone.includes(st.prev)); }
function nearStation(r, e, st) { return st && dist(e, st) < NEAR_ST; }
function station(r, id) { return r.map.trSt[id | 0]; }
function canAct(r, e) { return r.tr.phase === 'play' && !e.dead && !e.elim; }

// ============================================================ actions
function completeTask(r, e, id, now) {
  if (e.tdone.includes(id) || !e.tasks.includes(id) || !taskOpen(r, e, id)) return;
  e.tdone.push(id); e.tdo = null; e.stats.tasks++;
  r.tr.dirty = true; sendMe(r, e);
  r.ev(['ttask', e.id, id]);
}
function kill(r, k, v, now, shot) {
  v.dead = true; v.elim = true; v.hp = 0; v.dirty = true; v.stats.deaths++; v.vx = v.vy = 0; v.tdo = null;
  k.stats.kills++; k.dirty = true;
  if (shot) k.shootAt = now + cfg(r).killCd * 1000;
  else { k.killAt = now + cfg(r).killCd * 1000; k.x = v.x; k.y = v.y; }   // the killer lands on the body, like a real lunge
  if (k.conn) A.send(k.conn, { t: 'pos', x: Math.round(k.x), y: Math.round(k.y) });
  const b = { id: r.tr.bseq++, v: v.id, x: v.x, y: v.y, team: v.team, at: now };
  r.tr.bodies.set(b.id, b);
  r.ev(['die', v.id, 'traitor', 0, 1, Math.round(v.x), Math.round(v.y)]);
  // only the killer and the victim learn who did it (the room just sees a body)
  for (const x of [k, v]) if (x.conn) A.send(x.conn, { t: 'trkill', k: k.id, v: v.id, shot: shot ? 1 : 0 });
  // bots that saw it remember who did it
  for (const o of r.ents.values()) {
    if (shot || !o.bot || o === k || o === v || o.dead || o.trole === 't') continue;
    if (dist(o, k) < 7 * T && A.clearLine(r, o, k) && lightsOk(r, o)) { o.ai.trWitness = { id: k.id, at: now }; }
  }
  r.teamsDirty = true; r.tr.dirty = true;
  sendMe(r, k); sendMe(r, v);
}
function misfire(r, e, now) {
  e.dead = true; e.elim = true; e.hp = 0; e.dirty = true; e.stats.deaths++; e.vx = e.vy = 0; e.tdo = null;
  const b = { id: r.tr.bseq++, v: e.id, x: e.x, y: e.y, team: e.team, at: now };
  r.tr.bodies.set(b.id, b);
  r.ev(['die', e.id, 'traitor', 0, 1, Math.round(e.x), Math.round(e.y)]);
  if (e.conn) A.send(e.conn, { t: 'trkill', k: e.id, v: e.id, shot: 2 });
  r.teamsDirty = true; r.tr.dirty = true; sendMe(r, e);
}
function vitals(r) {
  const ej = new Set(r.tr.out || []);
  return [...r.ents.values()].map((x) => [x.id, ej.has(x.id) ? 2 : x.dead ? 1 : 0]);
}
function lightsOk(r, e) { return !(r.tr.sabo && r.tr.sabo.k === 'lights') || e.trole === 't'; }
function startMeeting(r, by, bodyId, now) {
  const tr = r.tr, g = cfg(r);
  const b = bodyId ? tr.bodies.get(bodyId) : null;
  tr.phase = 'meeting'; tr.sabo = null;
  tr.meeting = { by: by.id, body: b ? b.v : 0, kind: b ? 'report' : 'button', at: now, voteAt: now + g.discuss * 1000, endAt: now + (g.discuss + g.vote) * 1000, votes: new Map(), res: null };
  tr.bodies.clear();
  const seats = r.map.trSpawns;
  alive(r).forEach((e, k) => {
    e.vent = -1; e.tdo = null; e.voted = false; e.mv = false; e.vx = e.vy = 0;
    const s = seats[k % seats.length]; e.x = s.x; e.y = s.y; e.ang = Math.atan2(r.map.trTable.y - s.y, r.map.trTable.x - s.x);
    if (e.conn) A.send(e.conn, { t: 'pos', x: Math.round(e.x), y: Math.round(e.y) });
    if (e.ai) { e.ai.path = null; e.ai.trGoal = null; e.ai.trDo = 0; e.ai.saidAt = 0; e.ai.voteAt = tr.meeting.voteAt + 2000 + rnd() * (g.vote * 600); }
    sendMe(r, e);
  });
  r.ev(['tmeet', by.id, b ? b.v : 0]);
  tr.dirty = true;
  botsTalk(r, now);
}
function tally(r, now) {
  const mt = r.tr.meeting, count = new Map(); let skip = 0;
  for (const [, tgt] of mt.votes) { if (!tgt) skip++; else count.set(tgt, (count.get(tgt) || 0) + 1); }
  let best = 0, top = 0, tie = false;
  for (const [id, n] of count) { if (n > top) { top = n; best = id; tie = false; } else if (n === top) tie = true; }
  const out = top > skip && !tie ? r.ents.get(best) : null;
  const votes = [...mt.votes.entries()];
  mt.res = { out: out ? out.id : 0, was: out ? out.trole === 't' : false, tie: !out && (tie || (top && top === skip)), votes, left: 0 };
  if (out) {
    out.dead = true; out.elim = true; out.ejected = true; out.dirty = true; out.stats.deaths++;
    r.tr.out.push(out.id);
    r.ev(['die', out.id, 'eject', 0, 1, Math.round(out.x), Math.round(out.y)]);
  }
  mt.res.left = traitorsAlive(r).length;
  if (!cfg(r).confirm) { mt.res.was = null; mt.res.left = null; }
  mt.ejectAt = now; r.tr.phase = 'eject';
  r.teamsDirty = true; r.tr.dirty = true;
  if (out) sendMe(r, out);
}
function endMeeting(r, now) {
  const tr = r.tr; tr.phase = 'play'; tr.meeting = null;
  tr.btnAt = now + 15000; tr.saboCdAt = now + 20000;
  for (const e of alive(r)) { e.voted = false; if (e.trole === 't') e.killAt = now + cfg(r).killCd * 1000; if (e.tsub === 'sheriff') e.shootAt = now + cfg(r).killCd * 1000; sendMe(r, e); }
  tr.dirty = true;
}
function startSabo(r, e, k, now) {
  const tr = r.tr;
  if (k === 'lights') tr.sabo = { k, endAt: now + LIGHTS_MS, by: e.id };
  else if (k === 'reactor') tr.sabo = { k, endAt: now + REACTOR_MS, held: [0, 0], both: 0, by: e.id };
  else return;
  tr.saboCdAt = now + 32000 + (k === 'reactor' ? 10000 : 0);
  r.ev(['tsabo', k]); tr.dirty = true;
}
function fixSabo(r, by) { const k = r.tr.sabo && r.tr.sabo.k; if (process.env.TR_TEST_SABO) console.log('TRTEST fixed ' + k + ' after ' + Math.round((Date.now() - (r.tr.sabo.endAt - (k === 'reactor' ? REACTOR_MS : LIGHTS_MS))) / 1000) + 's'); r.tr.sabo = null; r.ev(['tfix', k, by ? by.id : 0]); r.tr.dirty = true; }

// ============================================================ messages
export function onMsg(r, e, m, now) {
  const t = m.t, tr = r.tr; if (!tr) return false;
  if (t === 'mv') {
    if (tr.phase !== 'play' || e.vent >= 0 || now < r.goAt) { if (e.conn && now - (e.posAt || 0) > 400) { e.posAt = now; A.send(e.conn, { t: 'pos', x: Math.round(e.x), y: Math.round(e.y) }); } return true; }
    if (e.tdo && e.tdo.at && now - e.tdo.at > 300) { /* moving away cancels a task in progress */ const st = station(r, e.tdo.s); if (!nearStation(r, e, st)) e.tdo = null; }
    return false;
  }
  if (t === 'trtask') {
    if (!canAct(r, e)) return true;
    const id = m.s | 0, st = station(r, id); if (!st || !nearStation(r, e, st)) return true;
    if (!taskOpen(r, e, id)) return true;
    if (m.op === 'start') { e.tdo = { s: id, at: now }; return true; }
    if (m.op === 'done' && e.trole === 'c' && e.tdo && e.tdo.s === id) {
      const need = (MG.TR_KINDS[st.kind] || { sec: 3 }).sec * 1000 * 0.8;
      if (now - e.tdo.at >= need) completeTask(r, e, id, now);
    }
    return true;
  }
  if (t === 'trkill') {
    if (!canAct(r, e) || e.trole !== 't' || e.vent >= 0 || now < e.killAt) return true;
    const v = r.ents.get(m.id | 0);
    if (v && !v.dead && !v.elim && v.trole === 'c' && dist(v, e) < KILL_R) kill(r, e, v, now);
    return true;
  }
  if (t === 'trshoot') {
    if (!canAct(r, e) || e.tsub !== 'sheriff' || e.vent >= 0 || now < e.shootAt) return true;
    const v = r.ents.get(m.id | 0);
    if (!v || v === e || v.dead || v.elim || v.vent >= 0 || dist(v, e) > SHOOT_R) return true;
    r.ev(['tshot', e.id, v.id]);
    if (v.trole === 't') kill(r, e, v, now, true); else misfire(r, e, now);
    return true;
  }
  if (t === 'trvitals') {
    if (!canAct(r, e) || e.tsub !== 'scientist' || now < e.vitAt) return true;
    e.vitAt = now + VITALS_CD;
    if (e.conn) { A.send(e.conn, { t: 'trvit', list: vitals(r), at: now }); sendMe(r, e); }
    return true;
  }
  if (t === 'trreport') {
    if (!canAct(r, e) || e.vent >= 0) return true;
    const b = tr.bodies.get(m.b | 0); if (b && dist(b, e) < REPORT_R) startMeeting(r, e, b.id, now);
    return true;
  }
  if (t === 'trbutton') {
    if (!canAct(r, e) || e.vent >= 0 || e.btn <= 0 || now < tr.btnAt || (tr.sabo && tr.sabo.k === 'reactor')) return true;
    if (dist(e, r.map.trTable) > TABLE_R) return true;
    e.btn--; startMeeting(r, e, 0, now); return true;
  }
  if (t === 'trvent') {
    if (!canAct(r, e) || (e.trole !== 't' && e.tsub !== 'engineer')) return true;
    const vs = r.map.trVents;
    if (m.op === 'in' && e.vent < 0) { const v = vs.find((q) => dist(q, e) < VENT_R); if (v) { e.vent = v.id; e.x = v.x; e.y = v.y; e.tdo = null; r.ev(['tvent', 0, 1, v.id]); sendMe(r, e); } }
    else if (m.op === 'out' && e.vent >= 0) { const v = vs[e.vent]; e.vent = -1; r.ev(['tvent', 0, 0, v.id]); if (e.conn) A.send(e.conn, { t: 'pos', x: Math.round(e.x), y: Math.round(e.y) }); sendMe(r, e); }
    else if (m.op === 'go' && e.vent >= 0) { const cur = vs[e.vent], to = vs[m.to | 0]; if (to && to.g === cur.g && to !== cur) { e.vent = to.id; e.x = to.x; e.y = to.y; if (e.conn) A.send(e.conn, { t: 'pos', x: Math.round(e.x), y: Math.round(e.y) }); sendMe(r, e); } }
    return true;
  }
  if (t === 'trsabo') {
    if (!canAct(r, e) || e.trole !== 't' || tr.sabo || now < tr.saboCdAt) return true;
    startSabo(r, e, String(m.k), now); return true;
  }
  if (t === 'trfix') {
    if (!canAct(r, e) || !tr.sabo) return true;
    const f = r.map.trFix;
    if (tr.sabo.k === 'lights') {
      if (dist(e, f.lights) > NEAR_ST) return true;
      if (m.op === 'start') e.fixAt = now; else if (m.op === 'done' && e.fixAt && now - e.fixAt >= 1500) fixSabo(r, e);
    } else if (tr.sabo.k === 'reactor') {
      const p = m.p | 0; if (p !== 0 && p !== 1 || dist(e, f.reactor[p]) > NEAR_ST) return true;
      tr.sabo.held[p] = m.on ? e.id : (tr.sabo.held[p] === e.id ? 0 : tr.sabo.held[p]); tr.dirty = true;
    }
    return true;
  }
  if (t === 'trvote') {
    if (tr.phase !== 'meeting' || now < tr.meeting.voteAt || e.dead || e.elim || tr.meeting.votes.has(e.id)) return true;
    const id = m.id | 0, tgt = id ? r.ents.get(id) : null;
    if (id && (!tgt || tgt.dead || tgt.elim)) return true;
    tr.meeting.votes.set(e.id, id); e.voted = true; sendMe(r, e);
    r.ev(['tvote', e.id]); tr.dirty = true;
    return true;
  }
  if (t === 'mine' || t === 'pl' || t === 'use' || t === 'bow' || t === 'sw' || t === 'sel') return true;
  return false;
}
// Chat: only in meetings for the living. The dead talk among themselves at any time.
export function say(r, e, text, nick, mid, b) {
  const tr = r.tr; if (!tr || !e) return false;
  if (e.dead || e.elim) { for (const o of r.ents.values()) if ((o.dead || o.elim) && o.conn) A.send(o.conn, { t: 'trsay', id: e.id, nick, text, ghost: 1, mid, b }); return true; }
  if (tr.phase === 'play') { if (e.conn) A.send(e.conn, { t: 'sayerr', msg: 'Shh. You can only talk in a meeting. Find a body or press the button.' }); return true; }
  for (const o of r.ents.values()) if (o.conn) A.send(o.conn, { t: 'trsay', id: e.id, nick, text, mid, b });
  return true;
}

// ============================================================ tick
export function tick(r, now) {
  const tr = r.tr; if (!tr) return;
  if (process.env.TR_TEST_SABO && !tr.saboTest && tr.phase === 'play' && now > r.goAt + 15000 && traitorsAlive(r).length) { tr.saboTest = 1; tr.sabo = null; startSabo(r, traitorsAlive(r)[0], process.env.TR_TEST_SABO, now); }   // testing only
  const DT = A.DT;
  for (const e of r.ents.values()) {
    if (e.dead || e.elim) continue;
    if (e.ctl === 'ai') { if (tr.phase === 'play' && e.vent < 0) A.physics(r, e, DT); bot(r, e, now); }
    else e.kbBudget *= 0.86;
  }
  if (tr.phase === 'play' && tr.sabo) {
    const s = tr.sabo;
    if (s.k === 'reactor') {
      // both panels have to be held at the same moment, for a second
      const f = r.map.trFix;
      s.held = s.held.map((id, p) => { const h = id && r.ents.get(id); return h && !h.dead && !h.elim && dist(h, f.reactor[p]) < NEAR_ST + 10 ? id : 0; });
      if (s.held[0] && s.held[1]) { if (!s.both) s.both = now; else if (now - s.both >= 1000) fixSabo(r, r.ents.get(s.held[0])); }
      else s.both = 0;
      if (tr.sabo && now >= s.endAt) { tr.win = 1; tr.reason = 'reactor'; }
    } else if (s.k === 'lights' && now >= s.endAt) fixSabo(r, null);
  }
  if (tr.phase === 'meeting') {
    const mt = tr.meeting, voters = alive(r);
    if (now >= mt.endAt || (now >= mt.voteAt && voters.every((e) => mt.votes.has(e.id)))) tally(r, now);
  } else if (tr.phase === 'eject' && now >= tr.meeting.ejectAt + EJECT_MS) endMeeting(r, now);
  if (tr.dirty || now - (tr.sentAt || 0) > 2000) { tr.dirty = false; tr.sentAt = now; A.roomSend(r, pubState(r, now)); }
}

// ============================================================ end
export function checkEnd(r, now) {
  const tr = r.tr; if (!tr || now < r.goAt) return null;
  if (tr.win != null) return tr.win;
  if (tr.phase !== 'play') return null;          // never end in the middle of a meeting or an ejection
  const t = traitorsAlive(r).length, c = crewAlive(r).length, tt = taskTotals(r);
  if (!t) { tr.reason = 'voted'; return 0; }
  if (t >= c) { tr.reason = 'kills'; return 1; }
  if (tt.total && tt.done >= tt.total) { tr.reason = 'tasks'; return 0; }
  if (now >= r.goAt + MAX_MS) { tr.reason = 'time'; return 0; }
  return null;
}
export function isWinner(r, e, winner) { return winner === 1 ? e.trole === 't' : e.trole === 'c'; }
export function reward(r, e, win) { const s = e.stats; return 15 + (win ? 90 : 0) + Math.min(40, s.tasks * 6) + s.kills * 12 + (e.trole === 't' ? 10 : 0); }
export function endInfo(r) { return { subs: [...r.ents.values()].filter((e) => e.tsub).map((e) => [e.id, e.tsub]), traitors: [...r.ents.values()].filter((e) => e.trole === 't').map((e) => e.id), reason: r.tr ? r.tr.reason : '' }; }
export function adminInfo(r) { const tt = taskTotals(r); return (r.tr ? r.tr.phase : '') + ' · tasks ' + tt.done + '/' + tt.total + ' · ' + crewAlive(r).length + ' crew, ' + traitorsAlive(r).length + ' traitor(s) left'; }
export function state(r, e) { return { tr: pubState(r, Date.now()), me: e ? meMsg(r, e) : null }; }
export function extra(r, e) { return (e.vent >= 0 ? 1 : 0); }
export function die(r, v) { if (v.dead) return; v.dead = true; v.elim = true; v.dirty = true; r.teamsDirty = true; if (r.tr) r.tr.dirty = true; }
export function kit() {}
export function skip() {}
export function lateJoin() { return false; }

// ============================================================ bots
function botsTalk(r, now) {
  const mt = r.tr.meeting, lines = [];
  const name = (id) => { const x = r.ents.get(id); return x ? x.nick : 'someone'; };
  const where = (b) => { const q = b && MG.trRoomAt(r.map, b.x, b.y); return q ? q.n : 'the hallway'; };
  for (const e of alive(r)) {
    if (!e.bot) continue;
    const ai = e.ai; ai.accuse = 0;
    if (e.trole === 'c' && ai.trWitness && now - ai.trWitness.at < 120000) { const w = r.ents.get(ai.trWitness.id); if (w && !w.dead && !w.elim) { ai.accuse = w.id; lines.push([e, pick(['I SAW ' + w.nick + ' do it!', w.nick + ' killed them right in front of me', 'It was ' + w.nick + '. 100%.'])]); continue; } }
    if (e.trole === 'c' && mt.body) {
      // who did I see closest to where the body was?
      let best = 0, bd = 9 * T;
      const bodyEnt = r.ents.get(mt.body);
      for (const [id, s] of ai.trSeen) { const o = r.ents.get(id); if (!o || o.dead || o.elim || now - s.at > 25000 || !bodyEnt) continue; const d = Math.hypot(s.x - bodyEnt.x, s.y - bodyEnt.y); if (d < bd) { bd = d; best = id; } }
      if (best && rnd() < 0.75) { ai.accuse = best; lines.push([e, pick(['I saw ' + name(best) + ' near there', name(best) + ' was walking away from that room', 'kinda sus: ' + name(best)])]); continue; }
    }
    if (e.trole === 't' && rnd() < 0.5) { const c = pick(crewAlive(r)); if (c && c !== e) { ai.accuse = c.id; lines.push([e, pick(['I think it was ' + c.nick, c.nick + ' was acting weird', 'what was ' + c.nick + ' doing?'])]); continue; } }
    if (rnd() < 0.5) lines.push([e, pick(e.tdone.length ? ['I was doing tasks', 'I was in ' + ((r.map.trRooms || MG.TR_ROOMS).find((q) => q.k === (station(r, e.tdone[e.tdone.length - 1]) || {}).room) || { n: 'Storage' }).n, 'no idea, skip?', 'where was it?'] : ['skip?', 'I didn\'t see anything', 'where?'])]);
  }
  if (mt.kind === 'report' && mt.body) lines.unshift([r.ents.get(mt.by), 'Body in ' + where({ x: (r.ents.get(mt.body) || {}).x, y: (r.ents.get(mt.body) || {}).y })]);
  lines.forEach(([e, text], k) => {
    if (!e || !e.bot) return;
    setTimeout(() => { try { if (r.state === 'play' && r.tr && r.tr.phase === 'meeting' && !e.dead) for (const o of r.ents.values()) if (o.conn) A.send(o.conn, { t: 'trsay', id: e.id, nick: e.nick, text }); } catch (err) {} }, 2500 + k * 2200 + rnd() * 1500);
  });
}
function goTile(r, e, x, y) { const i = tileOf(x, y); e.ai.path = A.pathTo(r, e, i, { bridge: false, mine: false }); e.ai.pi = 0; return !!e.ai.path; }
function bot(r, e, now) {
  const ai = e.ai, tr = r.tr; e.mv = false;
  if (now < r.goAt) return;
  if (tr.phase === 'meeting') {
    if (now >= tr.meeting.voteAt && !tr.meeting.votes.has(e.id) && now >= (ai.voteAt || 0)) {
      let id = 0;
      if (process.env.TR_FILM) { for (const [vid, tgt] of tr.meeting.votes) { const v = r.ents.get(vid); if (v && !v.bot && tgt && tgt !== e.id) id = tgt; } if (!id) return; }   // filming only: follow the player's vote
      if (ai.accuse) { const x = r.ents.get(ai.accuse); if (x && !x.dead && !x.elim) id = x.id; }
      if (!id && e.trole === 't' && rnd() < 0.45) { const c = pick(crewAlive(r)); if (c) id = c.id; }
      if (!id && e.trole === 'c' && rnd() < 0.3) {   // go with the crowd
        const cnt = new Map(); for (const [, v] of tr.meeting.votes) if (v) cnt.set(v, (cnt.get(v) || 0) + 1);
        let top = 0; for (const [v, n] of cnt) if (n > top && v !== e.id) { top = n; id = v; }
      }
      tr.meeting.votes.set(e.id, id); e.voted = true; r.ev(['tvote', e.id]); tr.dirty = true;
    }
    return;
  }
  if (tr.phase !== 'play') return;
  // remember who I saw where (for meetings)
  if (now >= (ai.seeAt || 0)) {
    ai.seeAt = now + 700;
    const lightsOut = tr.sabo && tr.sabo.k === 'lights' && e.trole !== 't';
    for (const o of r.ents.values()) { if (o === e || o.dead || o.elim || o.vent >= 0) continue; if (dist(o, e) < (lightsOut ? 2.5 : 6.5) * T && A.clearLine(r, e, o)) ai.trSeen.set(o.id, { at: now, x: o.x, y: o.y }); }
  }
  if (e.tsub === 'sheriff' && now >= e.shootAt && e.ai.trWitness && now - e.ai.trWitness.at < 120000) {
    const w = r.ents.get(e.ai.trWitness.id);
    if (w && !w.dead && !w.elim && w.vent < 0 && dist(w, e) < SHOOT_R - 6 && A.clearLine(r, e, w)) { r.ev(['tshot', e.id, w.id]); if (w.trole === 't') kill(r, e, w, now, true); else misfire(r, e, now); return; }
    if (w && !w.dead && !w.elim && w.vent < 0 && dist(w, e) < 9 * T) { if (!e.ai.chaseAt || now - e.ai.chaseAt > 900) { e.ai.chaseAt = now; goTile(r, e, w.x, w.y); } walk(r, e, now); return; }
  }
  if (e.trole === 't') traitorBot(r, e, now); else crewBot(r, e, now);
}
function walk(r, e, now) { if (!e.ai.path) return 'none'; const s = A.stepPath(r, e, now); if (s !== 'go') e.ai.path = null; return s; }
function crewBot(r, e, now) {
  const ai = e.ai, tr = r.tr, m = r.map;
  // a body I can see: go and report it
  if (now >= (ai.lookAt || 0)) {
    ai.lookAt = now + 500;
    for (const b of tr.bodies.values()) {
      if (dist(b, e) < 6 * T && A.clearLine(r, e, b) && lightsOk(r, e)) { ai.trGoal = { k: 'report', b: b.id, x: b.x, y: b.y }; ai.path = null; break; }
    }
    // sabotage: the two closest crew go fix it
    if (tr.sabo && (!ai.trGoal || ai.trGoal.k !== 'report')) {
      const s = tr.sabo, f = m.trFix;
      const spots = s.k === 'lights' ? [f.lights] : f.reactor;
      let mine = null;
      if (s.k === 'reactor') {
        // the reactor needs both panels held at once: the nearest bots split up, one per panel nobody (human) is holding yet
        const need = [0, 1].filter((p) => { const h = s.held[p] && r.ents.get(s.held[p]); return !(h && !h.bot); });
        const mid = { x: (spots[0].x + spots[1].x) / 2, y: (spots[0].y + spots[1].y) / 2 };
        const bots = crewAlive(r).filter((o) => o.bot).sort((a, b) => dist(a, mid) - dist(b, mid)).slice(0, need.length);
        const i = bots.indexOf(e);
        if (i >= 0) {
          let pick = need[i];
          if (bots.length === 2) { const keep = dist(bots[0], spots[need[0]]) + dist(bots[1], spots[need[1]]), swap = dist(bots[0], spots[need[1]]) + dist(bots[1], spots[need[0]]); if (swap < keep) pick = need[1 - i]; }
          mine = [spots[pick], pick];
        }
      } else {
        const near = spots.map((p, k) => [p, k]).sort((a, b) => dist(a[0], e) - dist(b[0], e))[0];
        if (!crewAlive(r).some((o) => o !== e && dist(o, near[0]) < dist(e, near[0]))) mine = near;
      }
      if (mine && (!ai.trGoal || ai.trGoal.k !== 'fix' || ai.trGoal.p !== mine[1])) { ai.trGoal = { k: 'fix', p: mine[1], x: mine[0].x, y: mine[0].y }; ai.path = null; }
    }
    if (!tr.sabo && ai.trGoal && ai.trGoal.k === 'fix') { ai.trGoal = null; ai.path = null; }
  }
  if (ai.trGoal && ai.trGoal.k === 'report') {
    const b = tr.bodies.get(ai.trGoal.b); if (!b) { ai.trGoal = null; return; }
    if (dist(b, e) < REPORT_R - 10) { startMeeting(r, e, b.id, now); return; }
    if (!ai.path) goTile(r, e, b.x, b.y); walk(r, e, now); return;
  }
  if (ai.trGoal && ai.trGoal.k === 'fix') {
    const g = ai.trGoal;
    if (dist(g, e) < NEAR_ST - 8) {
      if (tr.sabo && tr.sabo.k === 'lights') { if (!ai.fixAt) ai.fixAt = now; if (now - ai.fixAt > 2200) { ai.fixAt = 0; fixSabo(r, e); } }
      else if (tr.sabo && tr.sabo.k === 'reactor') { tr.sabo.held[g.p] = e.id; }
      return;
    }
    if (!ai.path) goTile(r, e, g.x, g.y); walk(r, e, now); return;
  }
  doTasks(r, e, now, false);
}
function doTasks(r, e, now, fake) {
  const ai = e.ai;
  if (ai.trDo) { if (now >= ai.trDo) { ai.trDo = 0; const id = ai.trGoal && ai.trGoal.s; if (!fake && id != null) completeTask(r, e, id, now); else if (ai.fakeLeft) ai.fakeLeft--; ai.trGoal = null; } return; }
  if (!ai.trGoal || ai.trGoal.k !== 'task') {
    const left = e.tasks.filter((id) => !e.tdone.includes(id) && taskOpen(r, e, id));
    let id;
    if (!fake && left.length) id = left.sort((a, b) => dist(r.map.trSt[a], e) - dist(r.map.trSt[b], e))[rnd() < 0.7 ? 0 : Math.min(1, left.length - 1)];
    else id = pick(r.map.trSt).id;
    const st = r.map.trSt[id]; ai.trGoal = { k: 'task', s: id, x: st.x, y: st.y }; ai.path = null;
  }
  const g = ai.trGoal;
  if (dist(g, e) < NEAR_ST - 10) { const st = r.map.trSt[g.s]; ai.trDo = now + ((MG.TR_KINDS[st.kind] || { sec: 3 }).sec + 2 + rnd() * 5) * 1000; e.ang = Math.atan2(st.y - e.y, st.x - e.x); return; }
  if (!ai.path && !goTile(r, e, g.x, g.y)) { ai.trGoal = null; return; }
  if (walk(r, e, now) === 'fail') ai.trGoal = null;
}
function traitorBot(r, e, now) {
  const ai = e.ai, tr = r.tr, m = r.map;
  if (e.vent >= 0) {                                   // in a vent: hop once, then climb out
    if (now >= (ai.ventAt || 0)) {
      const vs = m.trVents, cur = vs[e.vent];
      if (!ai.hopped) { const opts = vs.filter((q) => q.g === cur.g && q !== cur); const to = pick(opts); e.vent = to.id; e.x = to.x; e.y = to.y; ai.hopped = true; ai.ventAt = now + 900; }
      else { e.vent = -1; r.ev(['tvent', 0, 0, cur.id]); ai.hopped = false; ai.path = null; ai.trGoal = null; }
    }
    return;
  }
  // sabotage now and then
  if (!tr.sabo && now >= tr.saboCdAt && rnd() < 0.002) startSabo(r, e, rnd() < 0.7 ? 'lights' : 'reactor', now);
  // hunting: someone alone, within reach, with nobody watching
  if (now >= e.killAt && now >= (ai.huntAt || 0)) {
    ai.huntAt = now + 400;
    let tgt = null, td = 9 * T;
    for (const v of crewAlive(r)) {
      const d = dist(v, e); if (d > td || !A.clearLine(r, e, v)) continue;
      const watchers = alive(r).filter((o) => o !== e && o !== v && o.trole === 'c' && (dist(o, e) < 6.5 * T || dist(o, v) < 6.5 * T) && (A.clearLine(r, o, e) || A.clearLine(r, o, v))).length;
      const dark = tr.sabo && tr.sabo.k === 'lights';
      if (watchers === 0 || (dark && watchers <= 1)) { tgt = v; td = d; }
    }
    ai.prey = tgt ? tgt.id : 0;
  }
  if (ai.prey && now >= e.killAt) {
    const v = r.ents.get(ai.prey);
    if (!v || v.dead || v.elim) ai.prey = 0;
    else {
      if (dist(v, e) < KILL_R - 8) {
        kill(r, e, v, now); ai.prey = 0; ai.path = null; ai.trGoal = null;
        // get away: vent if one is close, otherwise walk to a far station
        const vent = m.trVents.find((q) => dist(q, e) < 3 * T);
        if (vent && rnd() < 0.6) { ai.ventGo = vent; }
        return;
      }
      A.moveToward(r, e, v.x, v.y, A.DT, 1); return;
    }
  }
  if (ai.ventGo) {
    const v = ai.ventGo;
    if (dist(v, e) < VENT_R - 6) { ai.ventGo = null; e.vent = v.id; e.x = v.x; e.y = v.y; ai.ventAt = now + 1200; ai.hopped = false; r.ev(['tvent', 0, 1, v.id]); return; }
    A.moveToward(r, e, v.x, v.y, A.DT, 1); return;
  }
  // otherwise act like crew: walk between stations and "do tasks"
  doTasks(r, e, now, true);
  // sometimes report your own kill (bold)
  for (const b of tr.bodies.values()) if (dist(b, e) < REPORT_R - 10 && now - b.at > 6000 && rnd() < 0.004) { startMeeting(r, e, b.id, now); return; }
}
