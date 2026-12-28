/* Tournaments. Staff create one (or the Scheduler does, every weekend); players sign up on the Tournaments page;
   at the start time it runs by itself and pays the prizes at the end.
   - Bedwars: a knockout bracket of 1v1 matches (no bots). A missing player loses their match after 4 minutes.
   - Starship Traitor: 3 rounds with everyone in the same game (bots fill up to 8). Points per round:
     win 3, survive 1, and 1 for every 3 tasks. Most points wins.
   Matches are private rooms made by bedwars.js (bwTourneyRoom); results come back through matchEnd().
   Stored in .data/tournaments.json. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data'), FILE = path.join(DIR, 'tournaments.json');
const SHOW_MS = Number(process.env.TOURNEY_SHOW_MS) || 4 * 60000, ROUNDS_TR = 3, MAX = { bw: 32, traitor: 8 }, MIN_PLAYERS = 2;
export const GAMES = { bw: 'Bedwars 1v1', traitor: 'Starship Traitor' };
let T = [];
try { if (fs.existsSync(FILE)) T = JSON.parse(fs.readFileSync(FILE, 'utf8')) || []; } catch (e) { T = []; }
let saveT = null;
function save() { if (saveT) return; saveT = setTimeout(() => { saveT = null; try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(T.slice(-40))); fs.renameSync(FILE + '.tmp', FILE); } catch (e) {} }, 800); }

// server.js: createRoom, roomState, startRoom, killRoom, pay, notify (phone + Games toast), alert (staff)
let H = {};
export function setTourneyHooks(h) { H = Object.assign(H, h || {}); }
const call = (k, ...a) => { try { return H[k] ? H[k](...a) : null; } catch (e) { console.error('tourney hook ' + k, e && e.message); return null; } };

function find(id) { return T.find((t) => t.id === id); }
function name(t, cid) { const p = t.players.find((x) => x.cid === cid); return p ? p.name : 'Player'; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function createTourney(o, by) {
  const game = GAMES[o.game] ? o.game : 'bw';
  const startAt = Number(o.startAt) || 0; if (startAt < Date.now() + 60000) return { error: 'bad', message: 'Pick a start time at least a minute from now.' };
  const size = Math.max(2, Math.min(MAX[game], Number(o.size) || MAX[game]));
  const prizes = (Array.isArray(o.prizes) ? o.prizes : [250000, 100000, 50000]).slice(0, 3).map((n) => Math.max(0, Math.min(5e7, Math.floor(Number(n) || 0))));
  const t = { id: 't' + Date.now().toString(36), name: String(o.name || '').trim().slice(0, 50) || (GAMES[game] + ' Tournament'), game, format: game === 'traitor' ? 'points' : 'bracket', startAt, size, prizes, status: 'signup', players: [], rounds: [], created: Date.now(), by: by || '' };
  T.push(t); save(); return { ok: true, tourney: t };
}
export function cancelTourney(id) { const t = find(id); if (!t || t.status === 'done') return { error: 'missing', message: 'That tournament isn’t running.' }; closeRooms(t); t.status = 'cancelled'; t.ended = Date.now(); save(); t.players.forEach((p) => call('notify', p.cid, { title: t.name + ' was cancelled', body: 'Staff cancelled it. Watch the Tournaments page for the next one.' })); return { ok: true }; }
export function startNow(id) { const t = find(id); if (!t || t.status !== 'signup') return { error: 'bad', message: 'It already started.' }; t.startAt = Date.now(); tick(Date.now()); return { ok: true }; }

export function signUp(id, cid, nm) {
  const t = find(id); if (!t) return { error: 'missing', message: 'That tournament is gone.' };
  if (t.status !== 'signup') return { error: 'closed', message: 'Sign-ups are closed.' };
  if (t.players.some((p) => p.cid === cid)) return { ok: true, already: true };
  if (t.players.length >= t.size) return { error: 'full', message: 'It’s full. Watch it live instead!' };
  t.players.push({ cid, name: String(nm || 'Player').slice(0, 24), at: Date.now() }); save(); return { ok: true };
}
export function leave(id, cid) { const t = find(id); if (!t || t.status !== 'signup') return { error: 'closed', message: 'You can only leave before it starts.' }; t.players = t.players.filter((p) => p.cid !== cid); save(); return { ok: true }; }

// ---- running
function closeRooms(t) { t.rounds.forEach((rd) => rd.forEach((m) => { if (m.room && m.state !== 'done') call('killRoom', m.room); })); }
function openMatch(t, m, ri, mi) {
  const cids = t.format === 'bracket' ? [m.a, m.b] : t.players.map((p) => p.cid);
  const room = call('createRoom', { game: t.game, cids, tid: t.id, key: ri + ':' + mi, noBots: t.format === 'bracket', label: t.name });
  if (!room) { m.state = 'done'; m.w = m.a || null; return; }
  m.room = room.id; m.code = room.code; m.state = 'ready'; m.deadline = Date.now() + SHOW_MS;
  cids.forEach((cid) => {
    const vs = t.format === 'bracket' ? ' vs ' + name(t, cid === m.a ? m.b : m.a) : '';
    call('notify', cid, { title: t.name + ': your match is ready', body: (t.format === 'bracket' ? 'Round ' + (ri + 1) + vs : 'Round ' + (ri + 1) + ' of ' + ROUNDS_TR) + '. Join within 4 minutes or you lose it.', code: room.code });
  });
}
function size2(t, ri) { return t.rounds[ri] ? t.rounds[ri].length * 2 : 0; }
function begin(t) {
  if (t.players.length < MIN_PLAYERS) { t.status = 'cancelled'; t.ended = Date.now(); t.note = 'Not enough players signed up.'; t.players.forEach((p) => call('notify', p.cid, { title: t.name + ' didn’t start', body: 'Not enough players signed up. Try the next one!' })); save(); return; }
  t.status = 'live'; t.began = Date.now();
  if (t.format === 'bracket') {
    const ps = shuffle(t.players.map((p) => p.cid)); let P = 1; while (P < ps.length) P *= 2; const M = P / 2;
    const r0 = []; for (let i = 0; i < M; i++) r0.push({ a: ps[i], b: M + i < ps.length ? ps[M + i] : null, state: 'wait' });
    t.rounds = [r0]; for (let k = M / 2; k >= 1; k /= 2) t.rounds.push(new Array(k).fill(0).map(() => ({ a: undefined, b: undefined, state: 'wait' })));
    advance(t);
  } else {
    t.rounds = new Array(ROUNDS_TR).fill(0).map(() => [{ state: 'wait' }]); t.points = {}; t.players.forEach((p) => { t.points[p.cid] = { pts: 0, wins: 0, surv: 0, tasks: 0 }; });
    openMatch(t, t.rounds[0][0], 0, 0);
  }
  call('alert', '🏆 ' + t.name + ' started with ' + t.players.length + ' players.');
  save();
}
// bracket: settle byes, fill the next round from winners, open matches that have both players
function advance(t) {
  for (let ri = 0; ri < t.rounds.length; ri++) {
    const rd = t.rounds[ri];
    rd.forEach((m, mi) => {
      if (ri > 0 && (m.a === undefined || m.b === undefined)) {
        const prev = t.rounds[ri - 1], x = prev[mi * 2], y = prev[mi * 2 + 1];
        if (x.state === 'done' && m.a === undefined) m.a = x.w || null;
        if (y.state === 'done' && m.b === undefined) m.b = y.w || null;
      }
      if (m.state !== 'wait' || m.a === undefined || m.b === undefined) return;
      if (!m.a || !m.b) { m.state = 'done'; m.w = m.a || m.b || null; m.bye = true; return; }
      openMatch(t, m, ri, mi);
    });
  }
  const fin = t.rounds[t.rounds.length - 1][0];
  if (fin.state === 'done') finish(t);
}
function finish(t) {
  t.status = 'done'; t.ended = Date.now();
  let places = [[], [], []];   // 1st, 2nd, 3rd (3rd can be shared by both semifinal losers)
  if (t.format === 'bracket') {
    const fin = t.rounds[t.rounds.length - 1][0], semis = t.rounds.length > 1 ? t.rounds[t.rounds.length - 2] : [];
    if (fin.w) { places[0] = [fin.w]; const second = fin.a === fin.w ? fin.b : fin.a; if (second && !fin.forfeit) places[1] = [second]; }   // a no-show wins nothing
    else places[1] = [fin.a, fin.b].filter(Boolean);   // nobody played the final: both finalists share 2nd
    places[2] = semis.map((m) => (m.w && !m.forfeit ? (m.a === m.w ? m.b : m.a) : null)).filter(Boolean);
  } else {
    const order = Object.entries(t.points).sort((a, b) => b[1].pts - a[1].pts || b[1].wins - a[1].wins || b[1].tasks - a[1].tasks).filter((x) => x[1].pts > 0);
    places = [0, 1, 2].map((k) => (order[k] ? [order[k][0]] : []));
  }
  t.results = places.map((group, k) => group.map((cid) => ({ cid, name: name(t, cid), place: k + 1, prize: Math.floor((t.prizes[k] || 0) / group.length) }))).flat();
  t.results.forEach((r) => { if (r.prize) call('pay', r.cid, r.prize); call('notify', r.cid, { title: r.place === 1 ? 'You won ' + t.name + '!' : 'You placed ' + ['1st', '2nd', '3rd'][r.place - 1] + ' in ' + t.name, body: r.prize ? 'You earned ' + r.prize.toLocaleString('en-US') + ' Scrolls.' : 'Well played!' }); });
  call('alert', '🏆 ' + t.name + ' is over. ' + (t.results[0] ? 'Winner: ' + t.results[0].name + '.' : 'Nobody won.'));
  save();
}
export function matchEnd(info, res, winnerTeam) {
  const t = find(info.tid); if (!t || t.status !== 'live') return;
  const [ri, mi] = String(info.key).split(':').map(Number), m = t.rounds[ri] && t.rounds[ri][mi]; if (!m || m.state === 'done') return;
  if (t.format === 'bracket') {
    const w = res.find((x) => x.win), lose = res.find((x) => !x.win);
    if (w) { m.w = w.cid; }
    else if (res.length) { // a draw: more beds then kills, then a coin flip
      const s = res.slice().sort((x, y) => y.beds - x.beds || y.kills - x.kills || Math.random() - 0.5); m.w = s[0].cid; m.note = 'Decided on beds and kills';
    } else m.w = null;
    void lose; m.state = 'done'; m.room = null; advance(t);
  } else {
    res.forEach((x) => { const p = t.points[x.cid]; if (!p) return; const add = (x.win ? 3 : 0) + (x.survived ? 1 : 0) + Math.floor(x.tasks / 3); p.pts += add; if (x.win) p.wins++; if (x.survived) p.surv++; p.tasks += x.tasks; });
    m.state = 'done'; m.room = null; m.res = res.map((x) => ({ cid: x.cid, win: x.win, survived: x.survived, tasks: x.tasks }));
    if (ri + 1 < t.rounds.length) openMatch(t, t.rounds[ri + 1][0], ri + 1, 0); else finish(t);
  }
  save();
}
export function tick(now) {
  for (const t of T) {
    if (t.status === 'signup' && now >= t.startAt) begin(t);
    if (t.status !== 'live') continue;
    t.rounds.forEach((rd, ri) => rd.forEach((m, mi) => {
      if (m.state !== 'ready' || now < m.deadline) return;
      const st = call('roomState', m.room);
      if (st && st.state === 'play') { m.state = 'live'; save(); return; }
      if (t.format === 'bracket') {
        const here = st ? st.present : [];
        if (here.length >= 2) { call('startRoom', m.room); return; }
        call('killRoom', m.room); m.state = 'done'; m.w = here[0] || null; m.forfeit = true; m.room = null; save(); advance(t);
      } else {
        const here = st ? st.present : [];
        if (here.length >= 1) { call('startRoom', m.room); m.deadline = now + 60000; return; }
        call('killRoom', m.room); m.state = 'done'; m.skipped = true; m.room = null;
        if (ri + 1 < t.rounds.length) openMatch(t, t.rounds[ri + 1][0], ri + 1, 0); else finish(t);
        save();
      }
    }));
    // a match that started shows as live
    t.rounds.forEach((rd) => rd.forEach((m) => { if (m.state === 'ready' && m.room) { const st = call('roomState', m.room); if (st && st.state === 'play') { m.state = 'live'; save(); } } }));
  }
}

// ---- what the page shows
export function tourneyList(cid) {
  const vis = T.filter((t) => t.status !== 'cancelled' || Date.now() - (t.ended || 0) < 86400000).slice(-12).reverse();
  return { ok: true, tourneys: vis.map((t) => view(t, cid)) };
}
function view(t, cid) {
  const o = { id: t.id, name: t.name, game: t.game, gameName: GAMES[t.game], format: t.format, startAt: t.startAt, size: t.size, prizes: t.prizes, status: t.status, note: t.note || '', players: t.players.map((p) => ({ name: p.name, me: p.cid === cid })), signedUp: t.players.some((p) => p.cid === cid), results: t.results || null };
  o.rounds = t.rounds.map((rd) => rd.map((m) => ({ a: m.a ? name(t, m.a) : m.a === null ? null : '', b: m.b ? name(t, m.b) : m.b === null ? null : '', w: m.w ? name(t, m.w) : '', state: m.state, room: m.state === 'live' ? m.room : null, bye: !!m.bye, forfeit: !!m.forfeit, skipped: !!m.skipped, note: m.note || '', mine: !!cid && (m.a === cid || m.b === cid || (t.format === 'points' && t.players.some((p) => p.cid === cid))), code: m.state === 'ready' && cid && (t.format === 'points' ? t.players.some((p) => p.cid === cid) : m.a === cid || m.b === cid) ? m.code : '', deadline: m.state === 'ready' ? m.deadline : 0 })));
  if (t.points) o.standings = Object.entries(t.points).map(([k, p]) => ({ name: name(t, k), me: k === cid, ...p })).sort((a, b) => b.pts - a.pts || b.wins - a.wins);
  return o;
}
export function adminList() { return { ok: true, tourneys: T.slice(-20).reverse().map((t) => ({ id: t.id, name: t.name, game: t.game, status: t.status, startAt: t.startAt, players: t.players.length, size: t.size, prizes: t.prizes, by: t.by })) }; }
