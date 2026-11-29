// ============================================================
// Scroll Climb on the Bedwars engine. Rooms, queue, bots, rewards and the end screen come from
// bedwars.js / minigames.js, same as every other mode. Climb is the first side-view (vertical) mode: an
// "Only Up"-style race to the top of a procedurally generated tower. Each human client owns its own jump
// physics (gravity, platform collision) and reports position; the server validates it's not teleporting or
// climbing faster than physically possible, and snaps a player back to their last checkpoint if they've
// fallen too far below it. Tower geometry is shared with the client in dist/arcade/bedwars/climbcore.js —
// only the tiny integer seed is ever sent over the wire, both sides build the identical tower from it.
// ============================================================
const CC = globalThis.ClimbCore;
let A = null;
export function initClimb(api) { A = api; }

const rnd = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const CLIMBERS = 8, COUNT_MS = 6200, AFTER_MS = 30000, MAX_MS = 7 * 60000;
const PAY = [150, 105, 75, 50, 32, 20, 12, 10];
const BOT_PACE = { easy: 46, normal: 62, hard: 80 }; // px/s of steady height gain

export function start(r, addBot) {
  const now = Date.now();
  const target = r.noBots ? Math.max(2, r.ents.size) : CLIMBERS;
  while (r.ents.size < target) addBot(r.ents.size);
  let ti = 0; for (const e of r.ents.values()) e.team = ti++;
  r.teams = []; for (let t = 0; t < ti + 4; t++) r.teams.push({ bed: false, elim: false, up: { sharp: 0, prot: 0, forge: 0, haste: 0, heal: 0, trap: 0 } });
  r.goAt = now + COUNT_MS; r.endAt = r.goAt + MAX_MS;
  const seed = (rnd() * 1e9) | 0;
  const T = CC.build(seed);
  const cc = r.cc = { T, seed, k: new Map(), finished: 0, firstAt: 0, ev: [], dirty: true, over: false };
  const pace = BOT_PACE[r.diff] || BOT_PACE.normal;
  for (const e of r.ents.values()) {
    e.stats = { kills: 0, finals: 0, beds: 0, deaths: 0, place: 0, ft: 0, height: 0, falls: 0 };
    const start0 = T.rows[0].plats[0];
    cc.k.set(e.id, {
      id: e.id, x: start0.x + (rnd() - 0.5) * 140, y: 0, vx: 0, vy: 0, onGround: true,
      cpRow: 0, cpX: start0.x, cpY: 0, height: 0, place: 0, fin: false, ft: 0,
      lastAt: 0, fixAt: 0, ok: true, falls: 0,
      top: pace * (0.95 + rnd() * 0.12), botRow: 0, botAt: 0,
    });
  }
}

function human(r, e) { return !!e.conn && !e.bot; }

// Bots don't run real jump physics — they pace steadily up the spine of the tower, like Racing's
// centerline-driven cars, occasionally slipping back a little so they don't feel inhumanly consistent.
function driveBot(r, k, now, dt) {
  const T = r.cc.T;
  k.height += k.top * dt;
  if (rnd() < dt * 0.05) k.height = Math.max(k.cpY ? -k.cpY : 0, k.height - 70 - rnd() * 140); // the odd stumble
  k.y = -k.height;
  const row = CC.rowIndexAt(T, k.y), rowData = T.rows[row];
  const targetX = rowData.plats[(Math.random() * rowData.plats.length) | 0].x;
  k.x += clamp(targetX - k.x, -k.top * 1.4 * dt, k.top * 1.4 * dt);
  if (rowData.cp) { k.cpRow = row; k.cpX = k.x; k.cpY = k.y; }
  k.onGround = true;
}

export function tick(r, now) {
  const cc = r.cc; if (!cc || cc.over) return;
  const dt = A.DT, T = cc.T;
  if (now < r.goAt) return;
  for (const e of r.ents.values()) {
    const k = cc.k.get(e.id); if (!k || k.fin) continue;
    if (!human(r, e)) driveBot(r, k, now, dt);
    e.stats.height = Math.round(k.height);
    if (k.y <= T.topY && !k.fin) finish(r, e, k, now);
  }
}
function finish(r, e, k, now) {
  const cc = r.cc;
  k.fin = true; k.ft = Math.max(1, now - r.goAt); k.place = ++cc.finished; e.stats.place = k.place; e.stats.ft = k.ft;
  if (human(r, e) && !cc.firstAt) cc.firstAt = now;
  if (human(r, e)) A.send(e.conn, { t: 'clf', place: k.place, ft: k.ft });
}

export function checkEnd(r, now) {
  const cc = r.cc; if (!cc || cc.over) return null;
  if (now < r.goAt) return null;
  const hs = [...r.ents.values()].filter((e) => human(r, e)), hk = hs.map((e) => cc.k.get(e.id));
  const allDone = hk.length > 0 && hk.every((k) => k.fin);
  const timeUp = cc.firstAt && now - cc.firstAt > AFTER_MS;
  if (!(allDone || timeUp || now > r.endAt || !hs.length)) return null;
  cc.over = true;
  const rows = [...r.ents.values()].map((e) => ({ e, k: cc.k.get(e.id) }));
  rows.sort((a, b) => (a.k.fin && b.k.fin ? a.k.ft - b.k.ft : a.k.fin ? -1 : b.k.fin ? 1 : b.k.height - a.k.height));
  rows.forEach((x, i) => { x.k.place = i + 1; x.e.stats.place = i + 1; if (!x.k.fin) x.e.stats.ft = 0; });
  return rows[0].e.team;
}

export function reward(r, e, win) {
  const s = e.stats, p = s.place || CLIMBERS, base = PAY[p - 1] || 10;
  if (s.ft) return base;
  const T = r.cc.T, frac = clamp(s.height / -T.topY, 0, 1);
  return Math.round(10 + frac * 55);
}
export function endInfo(r) { const cc = r.cc; return { seed: cc ? cc.seed : 0, finished: cc ? cc.finished : 0 }; }
export function adminInfo(r) {
  const cc = r.cc; if (!cc) return '';
  const top = [...r.ents.values()].reduce((m, e) => Math.max(m, e.stats.height || 0), 0);
  return 'Highest: ' + Math.round(top / CC.ROW_H) + ' rows · ' + cc.finished + ' / ' + r.ents.size + ' at the top';
}
export function kit() {}
export function skip(r, ms) { r.goAt -= 0; }

export function state(r, e) {
  const cc = r.cc;
  return { seed: cc.seed, goAt: r.goAt, endAt: r.endAt, climbers: [...r.ents.values()].map((x) => ({ id: x.id, bot: !!x.bot })) };
}
export function extra() { return 0; }

// one compact row per climber, every tick: id, x, y, vy-ish flags, cpRow, height
export function snapExtra(r, msg, now) {
  const cc = r.cc; if (!cc) return;
  const rows = [];
  for (const e of r.ents.values()) {
    const k = cc.k.get(e.id); if (!k) continue;
    rows.push([e.id, Math.round(k.x), Math.round(k.y), (k.onGround ? 1 : 0) | (human(r, e) ? 0 : 64), k.cpRow | 0, k.place | 0]);
  }
  msg.cl = rows;
  if (cc.ev.length) { msg.cle = cc.ev; cc.ev = []; }
}

export function onMsg(r, e, m, now) {
  const cc = r.cc, t = m.t; if (!cc || cc.over) return true;
  const k = cc.k.get(e.id); if (!k) return true;
  if (t !== 'cl') return true; // every walking/combat message is ignored while climbing
  if (now < r.goAt || k.fin) return true;
  const T = cc.T;
  let x = Number(m.x), y = Number(m.y); if (!Number.isFinite(x) || !Number.isFinite(y)) return true;
  const dt = clamp((now - (k.lastAt || now - 50)) / 1000, 0.01, 0.6); k.lastAt = now;
  // generous per-tick cap: fastest plausible fall/jump speed plus some network slack
  const cap = (CC.MAX_FALL + CC.MOVE_SPEED) * dt + 140, d = Math.hypot(x - k.x, y - k.y);
  if (d > cap && !k.ok) {
    if (now - k.fixAt > 500) { k.fixAt = now; A.send(e.conn, { t: 'clfix', x: Math.round(k.x), y: Math.round(k.y) }); }
    return true;
  }
  k.ok = false;
  if (Math.abs(x) > CC.HALF + 60) x = clamp(x, -CC.HALF - 60, CC.HALF + 60); // off the sides: nothing to stand on
  k.x = x; k.y = y; k.onGround = !!m.g;
  k.vx = clamp(Number(m.vx) || 0, -900, 900); k.vy = clamp(Number(m.vy) || 0, -2000, 2000);
  k.height = Math.max(k.height, CC.heightOf(y));
  const row = CC.rowIndexAt(T, y);
  if (m.cp && row > k.cpRow && (row % CC.CP_EVERY === 0)) {
    k.cpRow = row; k.cpX = x; k.cpY = y;
    cc.ev.push(['cp', e.id, row / CC.CP_EVERY]);
  }
  // fallen too far below your own checkpoint: snap back rather than trust the client to ask
  if (y > k.cpY + CC.FALL_MARGIN) {
    e.stats.falls++; k.falls++;
    k.x = k.cpX; k.y = k.cpY; k.vx = 0; k.vy = 0; k.ok = true; k.onGround = true;
    A.send(e.conn, { t: 'clfix', x: Math.round(k.cpX), y: Math.round(k.cpY), fell: 1 });
    cc.ev.push(['fall', e.id]);
  }
  return true;
}

export function die() {}
