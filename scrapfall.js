// ============================================================
// Scrapfall — a persistent 2D survival world (gather, craft, build, raid).
// One shared island; players can join any time. When you log off you stay in
// the world asleep, so your base and your body can be raided while you're away.
// Authoritative server: clients send input, the server simulates everything.
// ============================================================
import './dist/scrapfall/sfdata.js';
import { WebSocketServer } from 'ws';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { join as pathJoin } from 'node:path';
import { kvGet, kvSet, worldIdentity, worldLook } from './casino.js';
import { chatSay, ipOf } from './chatguard.js';

const SF = globalThis.SF;
const T = SF.TILE, N = SF.MAP, I = SF.ITEMS;
const OWNERS = new Set(['scrollreader11', 'pakajo', 'hihihi', 'supercooladmindude25', ...String(process.env.OWNER_NAMES || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)]);
const DATA_DIR = pathJoin(process.cwd(), '.data');
const FILE = pathJoin(DATA_DIR, 'scrapfall.json.gz');
const KV_KEY = 'sh:scrapfall';
const wss = new WebSocketServer({ noServer: true, maxPayload: 16384 });
const now = () => Date.now();
const rnd = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

// ---------------- world state ----------------
let W = null;            // persistent: { seed, t0, nextId, blocks:Map, deps:Map, nodes:Map, players:Map }
let map = null;          // generated ground
const conns = new Set();
const byPid = new Map(); // pid -> player (awake or asleep)
const npcs = new Map();
let projs = [];
let fxq = [];            // [x, y, ev...] events this tick
let dirty = false, lastSave = 0, lastKv = 0;

function newId() { return W.nextId++; }
function freshWorld(seed) {
  return { seed: seed || ((Math.random() * 1e9) | 0), t0: now() - SF.DAY_LEN * 0.08, nextId: 1, wipe: now(), blocks: new Map(), deps: new Map(), nodes: new Map(), players: new Map() };
}

// ---- chunk indexes for static things (blocks, deployables, nodes) ----
const CH = SF.CHUNK * T;
const chunkIdx = new Map(); // chunk -> { b:Set(cellKey), d:Set(id), n:Set(id) }
function chunk(k) { let c = chunkIdx.get(k); if (!c) { c = { b: new Set(), d: new Set(), n: new Set() }; chunkIdx.set(k, c); } return c; }
function cellChunk(tx, ty) { return SF.chunkOf(tx * T + 1, ty * T + 1); }
function indexAll() {
  chunkIdx.clear();
  for (const [k, b] of W.blocks) chunk(cellChunk(b.x, b.y)).b.add(k);
  for (const d of W.deps.values()) chunk(SF.chunkOf(d.x, d.y)).d.add(d.id);
  for (const n of W.nodes.values()) chunk(SF.chunkOf(n.x, n.y)).n.add(n.id);
}
const pending = new Map(); // chunk -> list of updates to send to subscribers this tick
function pushUpd(ck, u) { let l = pending.get(ck); if (!l) pending.set(ck, l = []); l.push(u); dirty = true; }

// ---- serialisers sent to clients ----
function blockOut(b) {
  const o = { x: b.x, y: b.y };
  if (b.f) o.f = [SF.TIERS.indexOf(b.f.tier), Math.ceil(b.f.hp)];
  if (b.s) o.s = [b.s.kind, SF.TIERS.indexOf(b.s.tier), Math.ceil(b.s.hp)];
  if (b.door) o.d = [b.door.type, Math.ceil(b.door.hp), b.door.open ? 1 : 0, b.door.lock ? 1 : 0, b.door.pw ? 1 : 0];
  if (b.c) o.c = [SF.TIERS.indexOf(b.c.tier), Math.ceil(b.c.hp)];
  if (b.u) o.u = [b.u.kind, SF.TIERS.indexOf(b.u.tier), Math.ceil(b.u.hp)];
  if (b.udoor) o.ud = [b.udoor.type, Math.ceil(b.udoor.hp), b.udoor.open ? 1 : 0, b.udoor.lock ? 1 : 0, b.udoor.pw ? 1 : 0];
  return o;
}
function depOut(d) {
  const o = { id: d.id, t: d.type, x: Math.round(d.x), y: Math.round(d.y), r: d.rot || 0 };
  if (d.on) o.on = 1;
  if (d.type === 'battery') o.ch = Math.round((d.ch || 0) / BATT_CAP * 100);
  if (d.type === 'bag') o.o = d.owner;
  if (d.lock) o.lk = d.lock.code ? 1 : 2;
  if (d.z) o.z = 1;
  if (SF.DEPLOY[d.type] && SF.DEPLOY[d.type].hp) o.hp = Math.ceil(d.hp);
  return o;
}
function nodeOut(n) { return { id: n.id, k: n.kind, x: Math.round(n.x), y: Math.round(n.y), v: n.v || 0, s: n.left / n.max }; }

function setBlock(b) { const k = SF.cellKey(b.x, b.y); W.blocks.set(k, b); chunk(cellChunk(b.x, b.y)).b.add(k); pushUpd(cellChunk(b.x, b.y), ['b', blockOut(b)]); }
function delBlock(b) { const k = SF.cellKey(b.x, b.y); W.blocks.delete(k); chunk(cellChunk(b.x, b.y)).b.delete(k); pushUpd(cellChunk(b.x, b.y), ['bx', b.x, b.y]); }
function updBlock(b) { pushUpd(cellChunk(b.x, b.y), ['b', blockOut(b)]); }
function addDep(d) { W.deps.set(d.id, d); chunk(SF.chunkOf(d.x, d.y)).d.add(d.id); pushUpd(SF.chunkOf(d.x, d.y), ['d', depOut(d)]); }
function depsNear(x, y, r) {
  const out = [], cx = Math.floor(x / CH), cy = Math.floor(y / CH), rc = Math.ceil(r / CH);
  for (let ox = -rc; ox <= rc; ox++) for (let oy = -rc; oy <= rc; oy++) { const ch = chunkIdx.get((cx + ox) * 64 + (cy + oy)); if (!ch) continue; for (const id of ch.d) { const d = W.deps.get(id); if (d && Math.abs(d.x - x) <= r && Math.abs(d.y - y) <= r) out.push(d); } }
  return out;
}
function updDep(d) { pushUpd(SF.chunkOf(d.x, d.y), ['d', depOut(d)]); }
function delDep(d) {
  W.deps.delete(d.id); chunk(SF.chunkOf(d.x, d.y)).d.delete(d.id); pushUpd(SF.chunkOf(d.x, d.y), ['dx', d.id]);
  for (const c of conns) if (c.open === d.id) closeContainer(c);
}
function addNode(n) { W.nodes.set(n.id, n); chunk(SF.chunkOf(n.x, n.y)).n.add(n.id); pushUpd(SF.chunkOf(n.x, n.y), ['n', nodeOut(n)]); }
function updNode(n) { pushUpd(SF.chunkOf(n.x, n.y), ['n', nodeOut(n)]); }
function delNode(n) {
  W.nodes.delete(n.id); chunk(SF.chunkOf(n.x, n.y)).n.delete(n.id); pushUpd(SF.chunkOf(n.x, n.y), ['nx', n.id]);
  for (const c of conns) if (c.open === 'n' + n.id) closeContainer(c);
}

// ---------------- world queries ----------------
const blockAt = (tx, ty) => W.blocks.get(SF.cellKey(tx, ty));
// Two floors: z = 0 is the ground, z = 1 is the upper floor (ceilings). Structure and door
// fields for each floor: ground uses b.s / b.door, upstairs uses b.u / b.udoor.
const SK = (z) => (z ? 'u' : 's'), DK = (z) => (z ? 'udoor' : 'door');
const upWalk = (b) => !!(b && (b.c || (b.s && b.s.kind === 'stairs')));
function solidAt(z, tx, ty) {
  const b = blockAt(tx, ty);
  if (z) { if (!upWalk(b)) return true; if (!b.u) return false; if (b.u.kind === 'doorway') return !!(b.udoor && !b.udoor.open); return true; }
  if (!b || !b.s || b.s.kind === 'stairs') return false;
  if (b.s.kind === 'doorway') return !!(b.door && !b.door.open);
  return true; // wall, window, low wall
}
function shotBlockAt(z, tx, ty) {
  const b = blockAt(tx, ty), st = b && b[SK(z)]; if (!st) return false;
  if (st.kind === 'window' || st.kind === 'low' || st.kind === 'stairs') return false;
  if (st.kind === 'doorway') return !!(b[DK(z)] && !b[DK(z)].open);
  return true;
}
const cellSolid = (tx, ty) => solidAt(0, tx, ty), cellBlocksShot = (tx, ty) => shotBlockAt(0, tx, ty);
const ceilingAt = (x, y) => { const b = blockAt(Math.floor(x / T), Math.floor(y / T)); return !!(b && b.c); };
const NODE_R = { tree: 13, stone: 24, metal: 24, sulfur: 24, barrel: 17, crate: 21, military: 22, elite: 24, airdrop: 26, helicrate: 24 };
function circlesNear(x, y, r, z) {
  const out = [], cx = Math.floor(x / CH), cy = Math.floor(y / CH); z = z || 0;
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
    const c = chunkIdx.get((cx + ox) * 64 + (cy + oy)); if (!c) continue;
    if (!z) for (const id of c.n) { const n = W.nodes.get(id); const nr = NODE_R[n.kind]; if (nr && dist2(n.x, n.y, x, y) < (r + nr) * (r + nr)) out.push({ x: n.x, y: n.y, r: nr, node: n }); }
    for (const id of c.d) { const d = W.deps.get(id); if ((d.z || 0) !== z) continue; const D = SF.DEPLOY[d.type]; if (D.solid && dist2(d.x, d.y, x, y) < (r + D.r) * (r + D.r)) out.push({ x: d.x, y: d.y, r: D.r, dep: d }); }
  }
  return out;
}
let cargo = null, bradley = null, nextCargo = 0, nextBradley = 0;
const groundAt = (tx, ty) => (cargo && SF.onDeck(cargo, tx * T + T / 2, ty * T + T / 2) ? SF.G.SAND : SF.ground(map, tx, ty));
const PHYS = { solid: cellSolid, circles: (x, y, r) => circlesNear(x, y, r, 0), ground: groundAt };
const PHYS1 = { solid: (tx, ty) => solidAt(1, tx, ty), circles: (x, y, r) => circlesNear(x, y, r, 1), ground: () => SF.G.GRASS };
const physOf = (z) => (z ? PHYS1 : PHYS);

// Tool cupboards covering a point (cells within SF.PRIV).
function tcsAt(x, y, extra) {
  const out = [], reach = (SF.PRIV + (extra || 0)) * T;
  for (const d of W.deps.values()) if (d.type === 'tc' && Math.abs(d.x - x) <= reach && Math.abs(d.y - y) <= reach) out.push(d);
  return out;
}
function privileged(cid, x, y) { const l = tcsAt(x, y); return l.every((d) => d.auth.includes(cid)); }
function blockedByPriv(cid, x, y) { const l = tcsAt(x, y); return l.length > 0 && !l.every((d) => d.auth.includes(cid)); }
function wbLevel(p) { let lv = 0; for (const d of W.deps.values()) { const D = SF.DEPLOY[d.type]; if (D.wb && D.wb > lv && dist2(d.x, d.y, p.x, p.y) < 200 * 200) lv = D.wb; } return lv; }

// Line of sight through cells (DDA). Returns the distance travelled before a blocking cell, or Infinity.
function rayCells(x0, y0, ang, maxD, test) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  let tx = Math.floor(x0 / T), ty = Math.floor(y0 / T);
  const stx = dx > 0 ? 1 : -1, sty = dy > 0 ? 1 : -1;
  const tdx = Math.abs(T / (dx || 1e-9)), tdy = Math.abs(T / (dy || 1e-9));
  let tmx = dx > 0 ? ((tx + 1) * T - x0) / dx : (x0 - tx * T) / (-dx || 1e-9);
  let tmy = dy > 0 ? ((ty + 1) * T - y0) / dy : (y0 - ty * T) / (-dy || 1e-9);
  let d = 0;
  if (test(tx, ty)) return 0;
  while (d < maxD) {
    if (tmx < tmy) { d = tmx; tmx += tdx; tx += stx; } else { d = tmy; tmy += tdy; ty += sty; }
    if (d > maxD) break;
    if (test(tx, ty)) return { d, tx, ty };
  }
  return Infinity;
}
function los(ax, ay, bx, by, z) {
  const d = Math.sqrt(dist2(ax, ay, bx, by)); if (d < 1) return true;
  const r = rayCells(ax, ay, Math.atan2(by - ay, bx - ax), d - 2, z ? (tx, ty) => shotBlockAt(1, tx, ty) : cellBlocksShot);
  return r === Infinity;
}
// Can someone at level za see / hit someone at level zb?
function canReach(a, za, b, zb) {
  za = za || 0; zb = zb || 0;
  if (za === zb) return los(a.x, a.y, b.x, b.y, za);
  const up = za ? a : b, down = za ? b : a;  // the person upstairs can see down to people out in the open, and the other way round
  if (ceilingAt(down.x, down.y)) return false;
  return los(up.x, up.y, down.x, down.y, 1);
}

// ---------------- inventory ----------------
function mkInv(n) { return new Array(n).fill(null); }
function newPlayer(cid, nick) {
  const sp = beachSpot();
  const p = { cid, nick, x: sp.x, y: sp.y, hp: 60, food: 70, bleed: 0, belt: mkInv(SF.BELT), main: mkInv(SF.MAIN), wear: mkInv(SF.WEAR), sel: 0, sleep: false, dead: false, team: 0, born: now(), kills: 0, deaths: 0, crafting: [], bps: [], safeUntil: now() + 4 * 60000 };
  p.belt[0] = { id: 'rock', q: 1 }; p.belt[1] = { id: 'torch', q: 1 }; p.main[0] = { id: 'bandage', q: 1 };
  return p;
}
function stackMax(id) { return (I[id] && I[id].st) || 1; }
function addTo(inv, id, q, order) {
  const mx = stackMax(id); order = order || inv.map((_, i) => i);
  for (const i of order) { const s = inv[i]; if (s && s.id === id && s.q < mx && q > 0) { const a = Math.min(q, mx - s.q); s.q += a; q -= a; } }
  for (const i of order) { if (q <= 0) break; if (!inv[i]) { const a = Math.min(q, mx); inv[i] = { id, q: a }; if (I[id].mag) inv[i].a = 0; q -= a; } }
  return q;
}
function give(p, id, q) {
  if (!I[id] || q <= 0) return 0;
  let left = q;
  // stack onto existing first (belt then main), then empty main, then empty belt
  for (const inv of [p.belt, p.main]) { const mx = stackMax(id); for (const s of inv) if (s && s.id === id && s.q < mx && left > 0) { const a = Math.min(left, mx - s.q); s.q += a; left -= a; } }
  if (left > 0) left = addTo(p.main, id, left);
  if (left > 0) left = addTo(p.belt, id, left);
  if (left > 0) dropStash(p.x, p.y, [{ id, q: left }]);
  p.invDirty = true;
  return q - left;
}
function count(p, id) { let n = 0; for (const inv of [p.belt, p.main]) for (const s of inv) if (s && s.id === id) n += s.q; return n; }
function has(p, cost, mult) { mult = mult || 1; for (const k in cost) if (count(p, k) < Math.ceil(cost[k] * mult)) return false; return true; }
function take(p, id, q) {
  for (const inv of [p.main, p.belt]) for (let i = 0; i < inv.length && q > 0; i++) { const s = inv[i]; if (s && s.id === id) { const a = Math.min(q, s.q); s.q -= a; q -= a; if (s.q <= 0) inv[i] = null; } }
  p.invDirty = true; return q <= 0;
}
function pay(p, cost, mult) { mult = mult || 1; if (!has(p, cost, mult)) return false; for (const k in cost) take(p, k, Math.ceil(cost[k] * mult)); return true; }
function held(p) { return p.belt[p.sel] || null; }
function armor(p) { let a = 0, heavy = 0; for (const s of p.wear) if (s && I[s.id].prot) { a += I[s.id].prot; if (I[s.id].heavy) heavy++; } return Math.min(0.7 + heavy * 0.05, a); }

// ---------------- spawning the island ----------------
function beachSpot() {
  for (let t = 0; t < 4000; t++) {
    const tx = 4 + Math.floor(rnd() * (N - 8)), ty = 4 + Math.floor(rnd() * (N - 8));
    if (SF.ground(map, tx, ty) !== SF.G.SAND) continue;
    const x = tx * T + T / 2, y = ty * T + T / 2;
    if (cellSolid(tx, ty) || circlesNear(x, y, 20).length) continue;
    return { x, y };
  }
  return { x: SF.WORLD / 2, y: SF.WORLD / 2 };
}
function inMonument(tx, ty, pad) {
  pad = pad || 0;
  return map.mons.some((m) => tx >= m.x - pad && tx < m.x + m.w + pad && ty >= m.y - pad && ty < m.y + m.h + pad);
}
const NODE_HP = 300, GATHER_X = 1.5; // trees and ore break in about a third of the hits, and each hit gives 50% more
const NODE_INFO = {
  tree: { amt: [NODE_HP, NODE_HP], res: 'wood' }, stone: { amt: [NODE_HP, NODE_HP], res: 'stone' }, metal: { amt: [NODE_HP, NODE_HP], res: 'metal_ore' }, sulfur: { amt: [NODE_HP, NODE_HP], res: 'sulfur_ore' }, mushroom: { amt: [1, 1] },
  hemp: { amt: [1, 1] }, berry: { amt: [1, 1] }, barrel: { amt: [50, 50] }, crate: { amt: [1, 1] }, military: { amt: [1, 1] }, elite: { amt: [1, 1] }
};
function spawnNode(kind, x, y) {
  const inf = NODE_INFO[kind], amt = inf.amt[0] + Math.floor(rnd() * (inf.amt[1] - inf.amt[0] + 1));
  const n = { id: newId(), kind, x, y, left: amt, max: amt, v: Math.floor(rnd() * 4) };
  if (kind === 'crate' || kind === 'military') n.inv = rollLoot(kind === 'crate' ? 'crate' : 'military', kind === 'crate' ? 3 : 5, 12);
  if (kind === 'elite') n.inv = rollLoot('elite', 5, 12);
  addNode(n); return n;
}
function freeSpot(x, y, r) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (blockAt(tx, ty)) return false;
  if (circlesNear(x, y, r).length) return false;
  const cx = Math.floor(x / CH), cy = Math.floor(y / CH), rr = (r + 30) * (r + 30);
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const ch = chunkIdx.get((cx + ox) * 64 + (cy + oy)); if (!ch) continue; for (const id of ch.n) { const n = W.nodes.get(id); if (n && dist2(n.x, n.y, x, y) < rr) return false; } }
  return true;
}
function wildSpot(kinds, avoidMon) {
  for (let t = 0; t < 60; t++) {
    const tx = 2 + Math.floor(rnd() * (N - 4)), ty = 2 + Math.floor(rnd() * (N - 4)), g = SF.ground(map, tx, ty);
    if (!kinds.includes(g)) continue;
    if (avoidMon && inMonument(tx, ty, 3)) continue;
    const x = tx * T + 8 + rnd() * (T - 16), y = ty * T + 8 + rnd() * (T - 16);
    if (!freeSpot(x, y, 30)) continue;
    return { x, y };
  }
  return null;
}
const QUOTA = Object.fromEntries(Object.entries({ tree: 16500, stone: 2800, metal: 2200, sulfur: 1800, hemp: 2600, berry: 1500, mushroom: 1000, barrel: 1600, crate: 300 }).map(([k, v]) => [k, Math.round(v * SF.SCALE)]));
function nodeKinds(kind) {
  const G = SF.G;
  return { tree: [G.FOREST, G.FOREST, G.FOREST, G.GRASS], stone: [G.ROCKY, G.ROCKY, G.GRASS, G.SAND], metal: [G.ROCKY, G.ROCKY, G.FOREST], sulfur: [G.ROCKY, G.GRASS], hemp: [G.GRASS, G.FOREST, G.GRASS], berry: [G.FOREST, G.GRASS], mushroom: [G.FOREST], barrel: [G.GRASS, G.SAND, G.ROCKY], crate: [G.GRASS, G.FOREST] }[kind];
}
function populate(full) {
  const counts = {}; for (const n of W.nodes.values()) counts[n.kind] = (counts[n.kind] || 0) + 1;
  let budget = full ? 1e9 : 40;
  for (const kind in QUOTA) {
    while ((counts[kind] || 0) < QUOTA[kind] && budget-- > 0) {
      const sp = wildSpot(nodeKinds(kind), true); if (!sp) break;
      spawnNode(kind, sp.x, sp.y); counts[kind] = (counts[kind] || 0) + 1;
    }
  }
  // monuments: crates, barrels, recyclers
  for (const m of map.mons) {
    const inside = (n) => n.x >= m.x * T && n.x < (m.x + m.w) * T && n.y >= m.y * T && n.y < (m.y + m.h) * T;
    const here = [...W.nodes.values()].filter(inside);
    const want = m.kind === 'scrapyard' ? { military: 6, crate: 8, barrel: 10 } : m.kind === 'yard2' ? { military: 3, crate: 6, barrel: 8 } : m.kind === 'market' ? { crate: 4, barrel: 5, military: 1 } : m.kind === 'launch' ? { elite: 4, military: 6, crate: 6, barrel: 10 } : m.kind === 'outpost' ? {} : { crate: 3, barrel: 5 };
    for (const k in want) {
      let have = here.filter((n) => n.kind === k).length;
      let tries = 0;
      while (have < want[k] && tries++ < 80) {
        const x = (m.x + 1 + rnd() * (m.w - 2)) * T, y = (m.y + 1 + rnd() * (m.h - 2)) * T;
        if (!freeSpot(x, y, 28)) continue;
        spawnNode(k, x, y); have++;
      }
    }
    if (![...W.deps.values()].some((d) => d.type === 'recycler' && d.x >= m.x * T && d.x < (m.x + m.w) * T && d.y >= m.y * T && d.y < (m.y + m.h) * T)) {
      addDep({ id: newId(), type: 'recycler', x: (m.x + m.w / 2) * T, y: (m.y + m.h / 2) * T, hp: 1, inv: mkInv(12), owner: '', fixed: true });
    }
  }
}
function rollLoot(table, nmin, nmax) {
  const L = SF.LOOT[table], tot = L.reduce((a, r) => a + r[3], 0), inv = mkInv(nmax);
  const n = nmin + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    let r = rnd() * tot, pick = L[0];
    for (const e of L) { r -= e[3]; if (r <= 0) { pick = e; break; } }
    const q = pick[1] + Math.floor(rnd() * (pick[2] - pick[1] + 1));
    addTo(inv, pick[0], q);
  }
  return inv;
}

// ---------------- monument structures (ruined walls) ----------------
function buildMonuments() {
  for (const m of map.mons) {
    const wall = (tx, ty, tier) => { if (!blockAt(tx, ty)) setBlock({ x: tx, y: ty, f: null, s: { kind: 'wall', tier, hp: 1e9 }, mon: true }); };
    if (m.kind === 'scrapyard' || m.kind === 'yard2') {
      for (let x = m.x; x < m.x + m.w; x++) { if (x % 5 !== 2) { wall(x, m.y, 'metal'); wall(x, m.y + m.h - 1, 'metal'); } }
      for (let y = m.y; y < m.y + m.h; y++) { if (y % 5 !== 2) { wall(m.x, y, 'metal'); wall(m.x + m.w - 1, y, 'metal'); } }
      // inner sheds
      const step = m.w > 15 ? 8 : 6; for (let k = 0; k < 4; k++) { const bx = m.x + 3 + (k % 2) * step, by = m.y + 3 + Math.floor(k / 2) * step; for (let i = 0; i < 4; i++) { wall(bx + i, by, 'stone'); if (i !== 1) wall(bx, by + i, 'stone'); wall(bx + 3, by + i, 'stone'); } }
    } else if (m.kind === 'outpost') {
      const low = (tx, ty) => { if (!blockAt(tx, ty)) setBlock({ x: tx, y: ty, f: null, s: { kind: 'low', tier: 'stone', hp: 1e9 }, mon: true }); };
      const mx = m.x + (m.w >> 1), my = m.y + (m.h >> 1);
      for (let x = m.x; x < m.x + m.w; x++) { if (Math.abs(x - mx) > 1) { low(x, m.y); low(x, m.y + m.h - 1); } }
      for (let y = m.y; y < m.y + m.h; y++) { if (Math.abs(y - my) > 1) { low(m.x, y); low(m.x + m.w - 1, y); } }
    } else if (m.kind === 'launch') {
      const mx = m.x + (m.w >> 1);
      for (let x = m.x; x < m.x + m.w; x++) { if (Math.abs(x - mx) > 1) wall(x, m.y, 'metal'); if (x % 8 !== 4) wall(x, m.y + m.h - 1, 'metal'); }
      for (let y = m.y; y < m.y + m.h; y++) { if (y % 9 !== 4) { wall(m.x, y, 'metal'); wall(m.x + m.w - 1, y, 'metal'); } }
      // the rocket factory and its sheds
      for (let x = m.x + 4; x < m.x + 18; x++) { wall(x, m.y + 4, 'metal'); if (x !== m.x + 10 && x !== m.x + 11) wall(x, m.y + 13, 'metal'); }
      for (let y = m.y + 4; y <= m.y + 13; y++) { wall(m.x + 4, y, 'metal'); if (y !== m.y + 8) wall(m.x + 17, y, 'metal'); }
      for (let k = 0; k < 3; k++) { const bx = m.x + 21 + (k % 2) * 6, by = m.y + 4 + Math.floor(k / 2) * 9 + (k === 2 ? 3 : 0); for (let i = 0; i < 5; i++) { wall(bx + i, by, 'stone'); if (i !== 2) wall(bx + i, by + 4, 'stone'); wall(bx, by + Math.min(i, 4), 'stone'); wall(bx + 4, by + Math.min(i, 4), 'stone'); } }
    } else {
      for (let x = m.x + 1; x < m.x + m.w - 1; x++) { wall(x, m.y + 1, 'stone'); if (x !== m.x + (m.w >> 1)) wall(x, m.y + m.h - 2, 'stone'); }
      for (let y = m.y + 1; y < m.y + m.h - 1; y++) { wall(m.x + 1, y, 'stone'); wall(m.x + m.w - 2, y, 'stone'); }
    }
  }
}

// ---------------- persistence ----------------
function serialize() {
  const o = { v: 1, lb: W.lb, lastLb: W.lastLb, tname: W.tname, monV: W.monV, vehs: (W.vehs || []).map((v) => ({ ...v, driver: 0 })), tlead: W.tlead, mapN: SF.MAP, nextWipe: W.nextWipe, bpKeep: W.bpKeep, seed: W.seed, t0: W.t0, nextId: W.nextId, wipe: W.wipe, blocks: [...W.blocks.values()], deps: [...W.deps.values()], nodes: [...W.nodes.values()], players: [...W.players.values()].map((p) => { const q = { ...p }; delete q.id; delete q.invDirty; delete q.crafting; return q; }) };
  return zlib.gzipSync(JSON.stringify(o));
}
function deserialize(buf) {
  const o = JSON.parse(zlib.gunzipSync(buf).toString('utf8'));
  const w = freshWorld(o.seed); w.monV = o.monV || 1; w.lb = o.lb || {}; w.lastLb = o.lastLb || null; w.tname = o.tname || {}; w.vehs = o.vehs || []; w.tlead = o.tlead || {}; w.t0 = o.t0; w.nextId = o.nextId; w.wipe = o.wipe || o.t0; w.mapN = o.mapN || 176; w.nextWipe = o.nextWipe; w.bpKeep = o.bpKeep || {};
  for (const b of o.blocks) w.blocks.set(SF.cellKey(b.x, b.y), b);
  for (const d of o.deps) w.deps.set(d.id, d);
  for (const n of o.nodes) w.nodes.set(n.id, n);
  for (const p of o.players) { p.crafting = []; w.players.set(p.cid, p); }
  return w;
}
function saveDisk() {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); const buf = serialize(); fs.writeFileSync(FILE + '.tmp', buf); fs.renameSync(FILE + '.tmp', FILE); return buf; } catch (e) { console.log('scrapfall save failed:', e.message); return null; }
}
async function saveKv(buf) { try { await kvSet(KV_KEY, buf.toString('base64')); } catch (e) { console.log('scrapfall kv save failed:', e.message); } }
let pidSeq = 1;
async function load() {
  let w = null;
  try { if (fs.existsSync(FILE)) w = deserialize(fs.readFileSync(FILE)); } catch (e) { console.log('scrapfall disk load failed:', e.message); }
  if (!w) { try { const s = await kvGet(KV_KEY); if (s) w = deserialize(Buffer.from(s, 'base64')); } catch (e) { console.log('scrapfall kv load failed:', e.message); } }
  startWorld(w);
}
function startWorld(w, seed) {
  if (w && w.mapN && w.mapN !== SF.MAP) { console.log('scrapfall: map size changed, starting a fresh island'); w = null; }
  W = w || freshWorld(seed);
  W.mapN = SF.MAP;
  map = SF.genMap(W.seed);
  computeInland();
  indexAll();
  byPid.clear(); npcs.clear(); projs = [];
  for (const p of W.players.values()) { p.id = pidSeq++; p.crafting = p.crafting || []; byPid.set(p.id, p); p.sleep = true; }
  if (w && (W.monV || 1) < 2) { // new monuments (Outpost, Launch Site) on an island made before them: clear anything built there
    for (const m of map.mons) if (m.kind === 'outpost' || m.kind === 'launch') {
      for (const b of [...W.blocks.values()]) if (!b.mon && b.x >= m.x - 2 && b.x < m.x + m.w + 2 && b.y >= m.y - 2 && b.y < m.y + m.h + 2) delBlock(b);
      for (const d of [...W.deps.values()]) { const tx = d.x / T, ty = d.y / T; if (!d.fixed && tx >= m.x - 2 && tx < m.x + m.w + 2 && ty >= m.y - 2 && ty < m.y + m.h + 2) delDep(d); }
      for (const n of [...W.nodes.values()]) { const tx = n.x / T, ty = n.y / T; if (tx >= m.x && tx < m.x + m.w && ty >= m.y && ty < m.y + m.h) delNode(n); }
    }
  }
  for (const n of W.nodes.values()) if (NODE_INFO[n.kind] && NODE_INFO[n.kind].res && n.max > NODE_HP) { n.left = Math.max(1, Math.round(n.left / n.max * NODE_HP)); n.max = NODE_HP; }
  if (!w || (W.monV || 1) < 2) buildMonuments();
  W.monV = 2;
  W.vehs = W.vehs || []; W.tlead = W.tlead || {};
  for (const v of W.vehs) v.driver = 0;
  for (const p of W.players.values()) p.veh = 0;
  setupOutpost();
  populate(true);
  pending.clear();
  console.log('scrapfall: world ready, seed', W.seed, 'blocks', W.blocks.size, 'nodes', W.nodes.size, 'players', W.players.size);
}
export function wipeScrapfall(seed) {
  // Blueprints survive a map wipe (like Rust's weekly wipes); bases, items and the map don't.
  const keep = {}; if (W) { Object.assign(keep, W.bpKeep || {}); for (const p of W.players.values()) if (p.bps && p.bps.length) keep[p.cid] = p.bps; }
  let lastLb = null; try { if (W) { measureBases(); const bd = scrapfallBoard(); lastLb = { wipe: W.wipe, end: now(), kills: bd.kills.slice(0, 3), raids: bd.raids.slice(0, 3), bases: bd.bases.slice(0, 3), clans: bd.clans.slice(0, 3) }; } } catch (e) {}
  for (const c of conns) { try { c.ws.send(JSON.stringify({ t: 'wipe' })); c.ws.close(4100); } catch (e) {} }
  conns.clear();
  startWorld(null, seed);
  W.bpKeep = keep; if (lastLb) W.lastLb = lastLb;
  const buf = saveDisk(); if (buf) saveKv(buf);
}
// ---------------- scheduled wipes: every Monday and Thursday at 5 pm US Central ----------------
const WIPE_DAYS = [1, 4], WIPE_HOUR = 17, WIPE_TZ = 'America/Chicago';
function tzParts(ts) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: WIPE_TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' });
  const o = {}; for (const x of f.formatToParts(new Date(ts))) o[x.type] = x.value;
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, mi: +o.minute, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday) };
}
function zonedToUtc(y, m, d, h) { // the UTC time when it's y-m-d h:00 in WIPE_TZ
  let guess = Date.UTC(y, m - 1, d, h);
  for (let i = 0; i < 3; i++) { const p = tzParts(guess); const diff = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Date.UTC(y, m - 1, d, h); guess -= diff; }
  return guess;
}
export function nextWipeAfter(ts) {
  for (let k = 0; k < 9; k++) {
    const p = tzParts(ts + k * 86400000); if (!WIPE_DAYS.includes(p.wd)) continue;
    const at = zonedToUtc(p.y, p.m, p.d, WIPE_HOUR); if (at > ts + 60000) return at;
  }
  return ts + 3.5 * 86400000;
}
let wipeWarned = 0;
function tickWipe(t) {
  if (!W.nextWipe) W.nextWipe = nextWipeAfter(t);
  const left = W.nextWipe - t;
  for (const [mins, msg] of [[60, 'The island wipes in 1 hour.'], [10, 'The island wipes in 10 minutes. Stash nothing you want to keep, everything resets!'], [1, 'Wipe in 1 minute!']]) {
    if (left <= mins * 60000 && wipeWarned > mins) { wipeWarned = mins; sysChat('⚠ ' + msg); }
  }
  if (left > 61 * 60000) wipeWarned = 999;
  if (left <= 0) { sysChat('Wiping the island now. Fresh start!'); const nx = nextWipeAfter(t + 120000); setTimeout(() => { wipeScrapfall(); W.nextWipe = nx; wipeWarned = 999; }, 1500); W.nextWipe = nx; }
}

// ---------------- connections ----------------
function send(c, o) { try { if (c.ws.readyState === 1) c.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) {} }
import { acMsg, acPendingKick, gameBanned } from './anticheat.js';
export function handleScrapfallUpgrade(req, socket, head) {
  wss.handleUpgrade(req, socket, head, (ws) => {
    try { onConnect(ws, req); } catch (e) { console.error('scrapfall connect', e && e.stack); try { ws.close(1011); } catch (_) {} }
  });
}
function onConnect(ws, req) {
  if (!W) { ws.send(JSON.stringify({ t: 'err', msg: 'The island is still loading. Try again in a few seconds.' })); ws.close(4000); return; }
  const id = worldIdentity(req);
  if (!id.cid) { ws.send(JSON.stringify({ t: 'err', code: 'login', msg: 'Sign in or pick a nickname in Game Hub first.' })); ws.close(4000); return; }
  const uname = req._auth && req._auth.username ? String(req._auth.username) : '';
  const staff = OWNERS.has(uname.toLowerCase()) || !!(req._auth && ['owner', 'coowner', 'mod'].includes(req._auth.role));
  const acw = { cid: id.cid, nick: String(id.nick || 'Survivor').slice(0, 20), ip: ipOf(req), game: 'Rust 2D', staff, maxRate: 140 };
  { const acb = !staff && gameBanned(acw); if (acb) { ws.send(JSON.stringify({ t: 'err', code: 'kicked', msg: acb.why })); ws.close(4003); return; } }
  for (const o of [...conns]) if (o.cid === id.cid) { send(o, { t: 'err', code: 'replaced', msg: 'You opened Rust 2D in another tab.' }); try { o.ws.terminate(); } catch (e) {} dropConn(o); }
  let p = W.players.get(id.cid);
  if (!p) { p = newPlayer(id.cid, id.nick); p.id = pidSeq++; if (W.bpKeep && W.bpKeep[id.cid]) p.bps = W.bpKeep[id.cid].slice(); W.players.set(id.cid, p); byPid.set(p.id, p); }
  p.nick = String(id.nick || p.nick || 'Survivor').slice(0, 20);
  p.sleep = false; p.invDirty = true; p.look = worldLook(id.cid);
  const c = { ws, acw, cid: id.cid, p, owner: OWNERS.has(uname.toLowerCase()), subs: new Set(), inputs: [], fire: false, latch: false, aimD: 200, open: null, chat: {}, lastSnap: 0, seenPlayers: new Set(), tok: 60, tokAt: now() };
  conns.add(c);
  if (gev) setTimeout(() => send(c, { t: 'gev', ev: evPublic() }), 1500);
  send(c, { t: 'hello', you: p.id, seed: W.seed, t0: W.t0, day: SF.DAY_LEN, wipe: W.wipe, nextWipe: W.nextWipe || nextWipeAfter(now()), owner: c.owner, mons: map.mons, x: p.x, y: p.y });
  sendMe(c, true);
  subscribe(c, true);
  sysChat(p.nick + ' woke up on the island.');
  ws.on('message', (buf, bin) => {
    if (bin) return;
    const t = now();
    { const am = acMsg(c.acw, c, t); const pk = (am && am.kick) || acPendingKick(c.acw); if (pk) { send(c, { t: 'err', code: 'kicked', msg: pk }); setTimeout(() => { try { ws.close(4003); } catch (e) {} }, 300); return; } if (am && am.drop) return; }
    c.tok = Math.min(80, c.tok + (t - c.tokAt) / 12); c.tokAt = t; if (c.tok < 1) return; c.tok--;
    let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    try { onMsg(c, m); } catch (e) { console.error('scrapfall msg', m.t, e && e.stack); }
  });
  const bye = () => dropConn(c);
  ws.on('close', bye); ws.on('error', bye);
}
function dropConn(c) {
  if (!conns.has(c)) return; conns.delete(c);
  const p = c.p; if (p && p.veh) dismount(p, true);
  if (p && !p.dead) { p.sleep = true; sysChat(p.nick + ' fell asleep.'); }
  dirty = true;
}
function subscribe(c, force) {
  const p = c.p, cx = Math.floor(p.x / CH), cy = Math.floor(p.y / CH), want = new Set();
  for (let ox = -2; ox <= 2; ox++) for (let oy = -2; oy <= 2; oy++) { const x = cx + ox, y = cy + oy; if (x >= 0 && y >= 0 && x * SF.CHUNK < N && y * SF.CHUNK < N) want.add(x * 64 + y); }
  for (const k of want) if (force || !c.subs.has(k)) {
    const ch = chunkIdx.get(k) || { b: new Set(), d: new Set(), n: new Set() };
    send(c, { t: 'ch', k, b: [...ch.b].map((key) => blockOut(W.blocks.get(key))), d: [...ch.d].map((id) => depOut(W.deps.get(id))), n: [...ch.n].map((id) => nodeOut(W.nodes.get(id))) });
  }
  for (const k of c.subs) if (!want.has(k)) send(c, { t: 'chx', k });
  c.subs = want;
}
function sendMe(c, full) {
  const p = c.p;
  const o = { t: 'me', hp: Math.ceil(p.hp), food: Math.round(p.food), bleed: p.bleed > 0 ? 1 : 0, sel: p.sel, dead: p.dead ? 1 : 0, sleep: p.sleep ? 1 : 0, wb: wbLevel(p), priv: privState(p), team: p.team || 0, safe: Math.max(0, Math.round(((p.safeUntil || 0) - now()) / 1000)), veh: p.veh ? (vehById(p.veh) || {}).kind || 0 : 0, rad: p.rad || 0, zone: inSafe(p) ? 1 : 0 };
  if (p.team) { o.tm = roster(p); o.lead = W.tlead[p.team] === p.cid ? 1 : 0; o.clan = (W.tname || {})[p.team] || ''; }
  if (full || p.invDirty) { o.belt = p.belt; o.main = p.main; o.wear = p.wear; o.craft = (p.crafting || []).map((q) => [q.id, q.n, Math.max(0, q.end - now())]); o.bps = p.bps || []; p.invDirty = false; }
  if (p.dead) o.bags = bagsOf(p.cid).map((b) => ({ id: b.id, x: Math.round(b.x), y: Math.round(b.y), cd: Math.max(0, (b.cd || 0) - now()) }));
  send(c, o);
}
function privState(p) { const l = tcsAt(p.x, p.y); if (!l.length) return 0; return l.every((d) => d.auth.includes(p.cid)) ? 1 : 2; }
function bagsOf(cid) { return [...W.deps.values()].filter((d) => d.type === 'bag' && d.owner === cid); }
function sysChat(text) { const s = JSON.stringify({ t: 'chat', sys: 1, text }); for (const c of conns) send(c, s); }
function toast(c, text) { send(c, { t: 'toast', text }); }
function fx(x, y, ...ev) { fxq.push([x, y, ev]); }

// ---------------- messages ----------------
function onMsg(c, m) {
  const p = c.p, t = m.t;
  if (t === 'ping') return send(c, { t: 'pong', c: m.c, n: now() });
  if (t === 'respawn') return respawn(c, m.bag);
  if (t === 'chat') return chat(c, m.text, !!m.team);
  if (p.dead) return;
  if (t === 'in') { // movement input
    if (c.inputs.length < 30) c.inputs.push({ s: m.s | 0, mx: clamp(+m.mx || 0, -1, 1), my: clamp(+m.my || 0, -1, 1), run: !!m.run, dt: clamp(+m.dt || 0.033, 0.005, 0.1) });
    p.aim = +m.a || 0; c.aimD = clamp(+m.ad || 200, 20, 600); c.fire = !!m.f; if (!c.fire) c.latch = false; c.alt = !!m.alt;
    return;
  }
  if (t === 'sel') { const i = m.i | 0; if (i >= 0 && i < SF.BELT) { if (p.sel !== i) { p.sel = i; p.reloadAt = 0; p.useAt = 0; } p.invDirty = true; } return; }
  if (t === 'reload') return startReload(p);
  if (t === 'craft') return craft(c, String(m.id), clamp(m.n | 0, 1, 50));
  if (t === 'cancel') return cancelCraft(c, m.i | 0);
  if (t === 'mv') return moveItem(c, m);
  if (t === 'drop') return dropItem(c, m);
  if (p.veh && (t === 'build' || t === 'hammer' || t === 'place' || t === 'drop')) return;
  if (t === 'build') return build(c, m);
  if (t === 'hammer') return hammer(c, m);
  if (t === 'place') return place(c, m);
  if (t === 'use') return use(c, m);
  if (t === 'close') return closeContainer(c);
  if (t === 'code') return codeLock(c, m);
  if (t === 'tc') return tcAction(c, m);
  if (t === 'toggle') return toggle(c, m);
  if (t === 'team') return team(c, m);
  if (t === 'eat') return eat(c, m);
  if (t === 'learn') return learn(c, String(m.id));
  if (t === 'buy') return buy(c, m);
  if (t === 'board') { measureBases(); return send(c, { t: 'board', b: scrapfallBoard() }); }
  if (t === 'vend') return vendEdit(c, m);
}
function chat(c, raw, toTeam) {
  const p = c.p, text = String(raw || '').slice(0, 200);
  if (toTeam && !p.team) return toast(c, 'You\'re not on a team. Open Team to make one.');
  if (c.owner && text.startsWith('/')) return ownerCmd(c, text);
  const r = chatSay({ scope: 'games', cid: c.cid, nick: p.nick, ip: '', st: c.chat, staff: !!(c.acw && c.acw.staff) }, text, now());
  if (r.err) return r.err && toast(c, r.err);
  const s = JSON.stringify({ t: 'chat', nick: p.nick, text: r.text, team: toTeam ? 1 : 0 });
  for (const o of conns) if (!toTeam || (o.p.team && o.p.team === p.team)) send(o, s);
}
// ---------------- owner events: /event <kind> [minutes] ----------------
// gather: double resources from trees and rocks · drops: a supply drop every 2 minutes · horde: waves of
// zombies near every player · koth: King of the Hill at the Launch Site (stand inside to score; the winner
// gets 1,000 scrap) · stop: end it early.
const EVENTS = {
  gather: { name: 'Double Gather', desc: 'Trees, rocks and ore give twice as much.' },
  drops: { name: 'Airdrop Rain', desc: 'A supply drop lands every 2 minutes.' },
  horde: { name: 'Zombie Horde', desc: 'Waves of zombies hunt every player.' },
  koth: { name: 'King of the Hill', desc: 'Stand inside the Launch Site to score. Most points wins 1,000 scrap.' },
};
let gev = null;   // { kind, name, desc, until, next, score: Map(pid -> pts), names }
function evPublic() { return gev ? { kind: gev.kind, name: gev.name, desc: gev.desc, until: gev.until } : null; }
function evSend() { const s = JSON.stringify({ t: 'gev', ev: evPublic() }); for (const o of conns) send(o, s); }
function startEvent(kind, mins) {
  if (gev) endEvent(true);
  const e = EVENTS[kind]; const t = now();
  gev = { kind, name: e.name, desc: e.desc, until: t + mins * 60000, next: t, score: new Map(), names: new Map() };
  sysChat('🎉 EVENT: ' + e.name + ' for ' + mins + ' minutes! ' + e.desc);
  evSend();
}
function endEvent(quiet) {
  if (!gev) return;
  if (gev.kind === 'koth') {
    let best = null; for (const [pid, pts] of gev.score) if (!best || pts > best[1]) best = [pid, pts];
    const wp = best && byPid.get(best[0]);
    if (wp) { give(wp, 'scrap', 1000); sysChat('👑 ' + (gev.names.get(best[0]) || 'Someone') + ' is King of the Hill with ' + best[1] + ' points and wins 1,000 scrap!'); }
    else if (!quiet) sysChat('👑 King of the Hill is over. Nobody held the hill.');
  } else if (!quiet) sysChat('The ' + gev.name + ' event is over.');
  gev = null; evSend();
}
function tickGameEvent(t) {
  if (!gev) return;
  if (t > gev.until) return endEvent(false);
  if (t < gev.next) return;
  if (gev.kind === 'drops') { if (!plane) startAirdrop(); gev.next = t + 120000; }
  else if (gev.kind === 'horde') {
    for (const c of conns) { const p = c.p; if (p.dead || p.sleep || (p.z || 0)) continue; for (let i = 0; i < 4; i++) { const an = rnd() * 6.28, r = 700 + rnd() * 300; addMob('feral', p.x + Math.cos(an) * r, p.y + Math.sin(an) * r); } }
    gev.next = t + 90000;
  } else if (gev.kind === 'koth') {
    const m = map.mons.find((q) => q.kind === 'launch');
    if (m) for (const c of conns) { const p = c.p; if (p.dead || p.sleep) continue; const tx = p.x / T, ty = p.y / T;
      if (tx >= m.x && tx <= m.x + m.w && ty >= m.y && ty <= m.y + m.h) { gev.score.set(p.id, (gev.score.get(p.id) || 0) + 1); gev.names.set(p.id, p.nick); give(p, 'scrap', 2); } }
    gev.next = t + 5000;
  } else gev.next = t + 60000;
}
function ownerCmd(c, text) {
  const [cmd, a, b] = text.split(/\s+/);
  if (cmd === '/event') {
    if (a === 'stop' || a === 'end') { if (!gev) return toast(c, 'No event is running.'); endEvent(false); return; }
    if (!EVENTS[a]) return toast(c, 'Events: /event gather, drops, horde or koth [minutes]. /event stop ends it.');
    return startEvent(a, clamp(parseInt(b || '20', 10) || 20, 1, 240));
  }
  if (cmd === '/give' && I[a]) { give(c.p, a, clamp(parseInt(b || '1', 10) || 1, 1, 10000)); return toast(c, 'Gave ' + a); }
  if (cmd === '/wipe' && a === 'yes') { sysChat('The island is being wiped. Fresh start!'); setTimeout(() => wipeScrapfall(), 1500); return; }
  if (cmd === '/nextwipe') return toast(c, 'Next wipe: ' + new Date(W.nextWipe).toUTCString());
  if (cmd === '/wipe') return toast(c, 'Type /wipe yes to wipe the whole island (all bases and inventories).');
  if (cmd === '/tp') { let x, y; const m = map.mons.find((q) => q.kind === (a === 'yard' ? 'scrapyard' : a)); if (m) { x = (m.x + m.w / 2) * T; y = (m.y - 2) * T; } else { x = ((parseInt(a, 10) || 0) + 0.5) * T; y = ((parseInt(b, 10) || 0) + 0.5) * T; } if (x > 0 && y > 0) { c.p.x = x; c.p.y = y; c.inputs = []; send(c, { t: 'tp', x, y }); subscribe(c, true); } return; }
  if (cmd === '/stats') { const k = {}; for (const n of npcs.values()) k[n.kind] = (k[n.kind] || 0) + 1; return toast(c, 'tick ' + scrapfallTickMs() + 'ms, nodes ' + W.nodes.size + ', mobs ' + JSON.stringify(k)); }
  if (cmd === '/cargo') { if (cargo) endCargo(); startCargo(); if (a === 'here') { cargo.x = c.p.x + 600; cargo.y = c.p.y; for (const id of cargo.guards) { const n = npcs.get(id); if (n) { const ps = cargoLocal(n.ship.dx, n.ship.dy); n.x = ps.x; n.y = ps.y; } } } return; }
  if (cmd === '/bradley') { bradley = null; spawnBradley(); return toast(c, 'Bradley spawned at the Launch Site.'); }
  if (cmd === '/veh' && SF.VEH[a]) { const sp = a === 'mini' || a === 'horse' ? { x: c.p.x + 110, y: c.p.y } : vehSpawnNear('boat', c.p.x, c.p.y); if (sp) { spawnVeh(a, sp.x, sp.y, true); toast(c, 'Spawned a ' + SF.VEH[a].n + (a === 'boat' ? ' on the nearest shore.' : '.')); } return; }
  if (cmd === '/spawn' && NPC[a]) { for (let i = 0; i < clamp(parseInt(b || '1', 10) || 1, 1, 10); i++) addMob(a, c.p.x + 120 + rnd() * 120, c.p.y + (rnd() - 0.5) * 200); return; }
  if (cmd === '/drop') { startAirdrop(a === 'here' ? { x: c.p.x + 200, y: c.p.y } : null); return; }
  if (cmd === '/heli') { startHeli(); if (a === 'here') { heli.x = c.p.x - 900; heli.y = c.p.y; } return; }
  if (cmd === '/god') { c.p.god = !c.p.god; return toast(c, c.p.god ? 'God mode on.' : 'God mode off.'); }
  if (cmd === '/day') { W.t0 = now() - SF.DAY_LEN * 0.25; for (const o of conns) send(o, { t: 'time', t0: W.t0 }); return; }
  if (cmd === '/night') { W.t0 = now() - SF.DAY_LEN * 0.8; for (const o of conns) send(o, { t: 'time', t0: W.t0 }); return; }
  toast(c, 'Owner commands: /give item amount, /god, /day, /night, /wipe');
}

// ---------------- crafting ----------------
function craft(c, id, n) {
  const p = c.p, r = SF.RECIPE[id]; if (!r) return; p.crafting = p.crafting || [];
  if (!SF.knows(p.bps, id)) return toast(c, 'You don\'t know how to make that yet. Learn it at a Workbench.');
  if (wbLevel(p) < r.wb) return toast(c, 'You need a Workbench Level ' + r.wb + ' nearby.');
  if ((p.crafting || []).length >= 8) return toast(c, 'Your crafting queue is full.');
  let can = 0; for (let i = 0; i < n; i++) { if (!pay(p, r.cost)) break; can++; }
  if (!can) return toast(c, 'Not enough resources.');
  const start = p.crafting.length ? p.crafting[p.crafting.length - 1].end : now();
  p.crafting.push({ id, n: can, each: r.time * 1000, end: start + r.time * 1000 });
  p.invDirty = true;
}
function learn(c, id) {
  const p = c.p, tech = SF.TECH_OF[id]; if (!tech) return;
  p.bps = p.bps || [];
  if (p.bps.includes(id)) return toast(c, 'You already know ' + I[id].n + '.');
  if (wbLevel(p) < tech.wb) return toast(c, 'Stand next to a Workbench Level ' + tech.wb + ' to learn this.');
  if (!pay(p, { scrap: tech.cost })) return toast(c, 'You need ' + tech.cost + ' scrap.');
  p.bps.push(id); p.invDirty = true; fx(p.x, p.y, 'learn'); toast(c, 'Learned ' + I[id].n + '!');
}
function cancelCraft(c, i) {
  const p = c.p, q = p.crafting[i]; if (!q) return; const r = SF.RECIPE[q.id];
  for (const k in r.cost) give(p, k, r.cost[k] * q.n);
  p.crafting.splice(i, 1); let t = now(); for (const e of p.crafting) { e.end = t + e.each; t = e.end; }
  p.invDirty = true;
}
function tickCraft(p, t) {
  const q = p.crafting && p.crafting[0]; if (!q || t < q.end) return;
  const r = SF.RECIPE[q.id]; give(p, q.id, r.qty); q.n--;
  if (q.n <= 0) p.crafting.shift(); else q.end = t + q.each;
  if (p.crafting[0] && p.crafting[0] !== q) { /* next item starts now */ }
  p.invDirty = true;
}

// ---------------- items: move, drop, eat ----------------
function invOf(c, where) {
  const p = c.p;
  if (where === 'b') return p.belt; if (where === 'm') return p.main; if (where === 'w') return p.wear;
  if (where === 'c' && c.open != null) { const o = openObj(c); return o ? o.inv : null; }
  return null;
}
function openObj(c) { if (c.open == null) return null; if (typeof c.open === 'string' && c.open.startsWith('cg')) { const k = cargo && cargo.crates[+c.open.slice(2)]; return k ? { kind: 'elite', inv: k.inv, cargo: true } : null; } if (typeof c.open === 'string' && c.open[0] === 'n') return W.nodes.get(+c.open.slice(1)) || null; return W.deps.get(c.open) || null; }
function moveItem(c, m) {
  const a = invOf(c, m.a), b = invOf(c, m.b); if (!a || !b) return;
  const i = m.i | 0, j = m.j | 0; if (i < 0 || i >= a.length) return;
  const s = a[i]; if (!s) return;
  if (m.b === 'c') { const o = openObj(c); if (o && (o.kind === 'crate' || o.kind === 'military' || o.kind === 'elite' || o.kind === 'airdrop' || o.kind === 'helicrate')) return; } // can't put into loot crates
  if ((m.a === 'c' || m.b === 'c') && !contWritable(c)) return;
  if (m.b === 'w') { const slot = I[s.id].slot; if (I[s.id].k !== 'wear') return; const tgt = slot; if (b[tgt]) { const sw = b[tgt]; b[tgt] = s; a[i] = sw && (m.a !== 'w') ? sw : null; if (sw && m.a === 'w') a[i] = sw; } else { b[tgt] = s; a[i] = null; } c.p.invDirty = true; afterContainerChange(c); return; }
  if (m.a === 'w' && b === a) return;
  if (j === -1) { // quick move: send to first fitting slot
    const q = s.q; const left = addTo(b, s.id, q); if (left === q) return; if (left > 0) s.q = left; else a[i] = null;
  } else {
    if (j < 0 || j >= b.length) return;
    const d = b[j], q = clamp(m.q | 0 || s.q, 1, s.q);
    if (m.b === 'w' && I[s.id].k !== 'wear') return;
    if (!d) { if (q === s.q) { b[j] = s; a[i] = null; } else { b[j] = { ...s, q }; s.q -= q; if (b[j].a) b[j].a = 0; } }
    else if (d.id === s.id && stackMax(s.id) > 1) { const mv = Math.min(q, stackMax(s.id) - d.q); d.q += mv; s.q -= mv; if (s.q <= 0) a[i] = null; }
    else if (q === s.q) { if (m.a === 'w' && I[d.id].slot !== i) return; b[j] = s; a[i] = d; }
  }
  c.p.invDirty = true; afterContainerChange(c);
}
function afterContainerChange(c) {
  const o = openObj(c); if (!o) return;
  for (const x of conns) if (x.open === c.open) sendOpen(x);
  if (o.kind && (o.kind === 'airdrop' || o.kind === 'helicrate' || o.kind === 'elite') && o.inv.every((s) => !s)) delNode(o);
  else if (o.kind && (o.kind === 'crate' || o.kind === 'military') && o.inv.every((s) => !s)) { delNode(o); o.respawn = now() + 6 * 60000; respawnQueue.push({ kind: o.kind, x: o.x, y: o.y, at: now() + (o.kind === 'military' ? 9 : 6) * 60000 }); }
  if (o.type === 'stash' && o.inv.every((s) => !s)) delDep(o);
  dirty = true;
}
const respawnQueue = [];
function dropItem(c, m) {
  const a = invOf(c, m.a); if (!a) return; const s = a[m.i | 0]; if (!s) return;
  a[m.i | 0] = null; c.p.invDirty = true;
  const ang = c.p.aim || 0; dropStash(c.p.x + Math.cos(ang) * 30, c.p.y + Math.sin(ang) * 30, [s]);
  afterContainerChange(c);
}
function dropStash(x, y, items) {
  items = items.filter(Boolean); if (!items.length) return null;
  // merge into a nearby backpack if there is one
  for (const d of W.deps.values()) if (d.type === 'stash' && dist2(d.x, d.y, x, y) < 40 * 40) { const rest = []; for (const s of items) { const l = addTo(d.inv, s.id, s.q); if (l) rest.push({ id: s.id, q: l }); } if (!rest.length) { dirty = true; return d; } items = rest; }
  const d = { id: newId(), type: 'stash', x, y, hp: 30, inv: mkInv(Math.max(12, Math.ceil(items.length / 6) * 6)), owner: '', expires: now() + 20 * 60000 };
  items.forEach((s, i) => { d.inv[i] = s; });
  addDep(d); return d;
}
function eat(c, m) {
  const p = c.p, a = invOf(c, m.a || 'b'); if (!a) return; const s = a[m.i | 0]; if (!s) return; const it = I[s.id];
  if (it.k === 'food') { p.food = Math.min(100, p.food + it.food); p.hp = Math.min(100, p.hp + (it.heal || 0)); s.q--; if (s.q <= 0) a[m.i | 0] = null; p.invDirty = true; fx(p.x, p.y, 'eat'); }
  else if (it.k === 'med') { useMed(p, a, m.i | 0); }
}
function useMed(p, inv, i) {
  const s = inv[i]; if (!s) return; const it = I[s.id];
  if (p.medUntil && p.medUntil > now()) return;
  s.q--; if (s.q <= 0) inv[i] = null; p.invDirty = true;
  if (it.stopBleed) p.bleed = 0;
  p.medHeal = it.heal; p.medUntil = now() + 4000; p.medFrom = now();
  fx(p.x, p.y, 'heal');
}

// ---------------- building ----------------
const PIECE_COST = { foundation: { wood: 50 }, wall: { wood: 50 }, doorway: { wood: 35 }, window: { wood: 35 }, low: { wood: 25 }, ceiling: { wood: 50 }, stairs: { wood: 50 } };
function reachOk(p, x, y, r) { return dist2(p.x, p.y, x, y) <= (r || 4.5 * T) * (r || 4.5 * T); }
function playerInCell(tx, ty, z) {
  for (const q of byPid.values()) { if (q.dead || (z != null && (q.z || 0) !== z)) continue; const cx = clamp(q.x, tx * T, tx * T + T), cy = clamp(q.y, ty * T, ty * T + T); if (dist2(cx, cy, q.x, q.y) < SF.PR * SF.PR) return true; }
  for (const n of npcs.values()) { const cx = clamp(n.x, tx * T, tx * T + T), cy = clamp(n.y, ty * T, ty * T + T); if (dist2(cx, cy, n.x, n.y) < SF.PR * SF.PR) return true; }
  return false;
}
function cellFree(tx, ty) {
  const x = tx * T + T / 2, y = ty * T + T / 2;
  for (const cc of circlesNear(x, y, 46)) { const nx = clamp(cc.x, tx * T, tx * T + T), ny = clamp(cc.y, ty * T, ty * T + T); if (dist2(nx, ny, cc.x, cc.y) < cc.r * cc.r) return false; }
  for (const n of W.nodes.values()) if ((n.kind === 'hemp' || n.kind === 'berry') && n.x >= tx * T && n.x < tx * T + T && n.y >= ty * T && n.y < ty * T + T) return false;
  return true;
}
function supportsCeiling(tx, ty) {
  const b = blockAt(tx, ty); if (!b || !b.f) return false;
  if (b.s && b.s.kind !== 'stairs') return true;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = blockAt(tx + dx, ty + dy); if (nb && (nb.c || (nb.s && nb.s.kind !== 'stairs' && nb.s.kind !== 'low'))) return true; }
  return false;
}
function build(c, m) {
  const p = c.p, h = held(p); if (!h || h.id !== 'plan') return;
  const piece = String(m.piece), tx = m.x | 0, ty = m.y | 0; if (!PIECE_COST[piece]) return;
  if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) return;
  const cx = tx * T + T / 2, cy = ty * T + T / 2, z = p.z || 0;
  if (!reachOk(p, cx, cy)) return toast(c, 'Too far away.');
  if (blockedByPriv(p.cid, cx, cy)) return toast(c, 'Building blocked: someone else\'s Tool Cupboard covers this area.');
  if (inMonument(tx, ty, 2)) return toast(c, 'You can\'t build at a monument.');
  const g = SF.ground(map, tx, ty); if (g <= SF.G.SHALLOW) return toast(c, 'You can\'t build on water.');
  let b = blockAt(tx, ty);
  const cost = PIECE_COST[piece], costTxt = 'You need ' + cost.wood + ' wood.';
  if (piece === 'foundation') {
    if (z) return toast(c, 'Foundations go on the ground.');
    if (b) return toast(c, 'There\'s already something built here.');
    if (!cellFree(tx, ty)) return toast(c, 'Something is in the way.');
    if (!pay(p, cost)) return toast(c, costTxt);
    setBlock({ x: tx, y: ty, f: { tier: 'twig', hp: SF.TIER.twig.hp, at: now() }, s: null, owner: p.cid, at: now() });
  } else if (piece === 'ceiling') {
    if (!b || !b.f) return toast(c, 'A ceiling needs a foundation under it.');
    if (b.c) return toast(c, 'There\'s already a ceiling here.');
    if (b.s && b.s.kind === 'stairs') return toast(c, 'Leave the stairs open so people can climb up.');
    if (!supportsCeiling(tx, ty)) return toast(c, 'A ceiling needs a wall under it or next to it.');
    if (!pay(p, cost)) return toast(c, costTxt);
    b.c = { tier: 'twig', hp: SF.TIER.twig.hp, at: now() }; updBlock(b);
  } else if (piece === 'stairs') {
    if (z) return toast(c, 'Build stairs on the ground floor.');
    if (!b || !b.f) return toast(c, 'Place a foundation first.');
    if (b.s) return toast(c, 'There\'s already a ' + b.s.kind + ' here.');
    if (b.c) return toast(c, 'Stairs need an open space above them (no ceiling).');
    if (!pay(p, cost)) return toast(c, costTxt);
    b.s = { kind: 'stairs', tier: 'twig', hp: SF.TIER.twig.hp, at: now() }; updBlock(b);
  } else if (z) { // upstairs walls
    if (!b || !b.c) return toast(c, 'Place a ceiling first.');
    if (b.u) return toast(c, 'There\'s already a ' + b.u.kind + ' here.');
    if (playerInCell(tx, ty, 1)) return toast(c, 'Someone is standing there.');
    if (!pay(p, cost)) return toast(c, costTxt);
    b.u = { kind: piece, tier: 'twig', hp: SF.TIER.twig.hp, at: now() }; updBlock(b);
  } else {
    if (!b || !b.f) return toast(c, 'Place a foundation first.');
    if (b.s) return toast(c, 'There\'s already a ' + b.s.kind + ' here.');
    if (playerInCell(tx, ty, 0)) return toast(c, 'Someone is standing there.');
    if (!pay(p, cost)) return toast(c, costTxt);
    b.s = { kind: piece, tier: 'twig', hp: SF.TIER.twig.hp, at: now() }; b.owner = b.owner || p.cid; updBlock(b);
  }
  fx(cx, cy, 'build');
}
function hammer(c, m) {
  const p = c.p, h = held(p); if (!h || h.id !== 'hammer') return;
  const tx = m.x | 0, ty = m.y | 0, b = blockAt(tx, ty); if (!b || b.mon) return;
  const cx = tx * T + T / 2, cy = ty * T + T / 2, z = p.z || 0; if (!reachOk(p, cx, cy, 3.5 * T)) return toast(c, 'Too far away.');
  if (!privileged(p.cid, cx, cy)) return toast(c, 'You need building privilege here.');
  // which piece: upstairs works on the upper wall then the ceiling; downstairs on the wall then the foundation
  const order = z ? ['u', 'c'] : ['s', 'f'], key = m.floor ? order.find((k) => k === order[1] && b[k]) || order.find((k) => b[k]) : order.find((k) => b[k]);
  const part = key && b[key]; if (!part) return;
  const op = String(m.op);
  if (op === 'demolish') {
    if (now() - (part.at || 0) > 10 * 60000 && part.tier !== 'twig') return toast(c, 'You can only demolish pieces within 10 minutes of building or upgrading them.');
    breakPart(b, key, p); fx(cx, cy, 'break', 'wood'); return;
  }
  if (op === 'repair') {
    const max = SF.TIER[part.tier].hp; if (part.hp >= max) return toast(c, 'Already at full health.');
    if (now() - (part.hitAt || 0) < 30000) return toast(c, 'Recently damaged. Wait 30 seconds to repair.');
    const frac = (max - part.hp) / max * 0.5;
    if (!pay(p, SF.TIER[part.tier].cost, frac)) return toast(c, 'Not enough resources to repair.');
    part.hp = max; updBlock(b); fx(cx, cy, 'build'); return;
  }
  const ti = SF.TIERS.indexOf(op); if (ti < 1) return;
  if (SF.TIERS.indexOf(part.tier) >= ti) return toast(c, 'Already ' + SF.TIER[part.tier].n + ' or better.');
  if (!pay(p, SF.TIER[op].cost)) { const k = Object.keys(SF.TIER[op].cost)[0]; return toast(c, 'You need ' + SF.TIER[op].cost[k] + ' ' + I[k].n + '.'); }
  part.tier = op; part.hp = SF.TIER[op].hp; part.at = now(); updBlock(b);
  fx(cx, cy, 'upgrade', op);
}
// Remove one piece and anything that depended on it.
function breakPart(b, key, refundTo) {
  const doorKey = key === 'u' ? 'udoor' : key === 's' ? 'door' : null;
  if (refundTo && doorKey && b[doorKey]) give(refundTo, Object.keys(I).find((k) => I[k].door === b[doorKey].type), 1);
  if (key === 's') { b.s = null; b.door = null; }
  else if (key === 'u') { b.u = null; b.udoor = null; }
  else if (key === 'c') { b.c = null; b.u = null; b.udoor = null; dropUpstairs(b); }
  else { dropUpstairs(b); delBlock(b); return; }
  updBlock(b);
}
// Things standing on a ceiling that's gone fall down.
function dropUpstairs(b) {
  const x0 = b.x * T, y0 = b.y * T;
  for (const d of [...W.deps.values()]) if (d.z && d.x >= x0 && d.x < x0 + T && d.y >= y0 && d.y < y0 + T) { if (d.inv) dropStash(d.x, d.y, d.inv.filter(Boolean)); delDep(d); }
  for (const q of byPid.values()) if ((q.z || 0) === 1 && q.x >= x0 && q.x < x0 + T && q.y >= y0 && q.y < y0 + T) fall(q);
}
function fall(q) { q.z = 0; q.invDirty = true; fx(q.x, q.y, 'fall'); damagePlayer(q, 12, null, 'fall'); for (const c of conns) if (c.p === q) { c.inputs = []; send(c, { t: 'tp', x: q.x, y: q.y, z: 0 }); } }
function place(c, m) {
  const p = c.p, h = held(p); if (!h) return; const it = I[h.id];
  const x = +m.x, y = +m.y; if (!isFinite(x) || !isFinite(y)) return;
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (it.k === 'lock') { // a code lock can also go on a box, large box or tool cupboard
    let best = null, bd = 50 * 50;
    for (const d of W.deps.values()) if ((d.type === 'box' || d.type === 'large_box' || d.type === 'tc') && dist2(d.x, d.y, x, y) < bd) { bd = dist2(d.x, d.y, x, y); best = d; }
    if (best) {
      if (!reachOk(p, best.x, best.y, 3 * T)) return toast(c, 'Too far away.');
      if (best.lock) return toast(c, 'That already has a lock.');
      if (best.type === 'tc' ? !best.auth.includes(p.cid) : blockedByPriv(p.cid, best.x, best.y)) return toast(c, 'You need building privilege here.');
      best.lock = { code: '', auth: [p.cid], owner: p.cid }; updDep(best);
      h.q--; if (h.q <= 0) p.belt[p.sel] = null; p.invDirty = true; send(c, { t: 'setcode', dep: best.id }); fx(best.x, best.y, 'build'); return;
    }
  }
  const z = p.z || 0, sk = SK(z), dk = DK(z);
  if (it.k === 'door' || it.k === 'lock') {
    const b = blockAt(tx, ty); if (!b || !b[sk] || b[sk].kind !== 'doorway') return toast(c, it.k === 'lock' ? 'Put it on a door, box or Tool Cupboard.' : 'Place it on a doorway.');
    if (!reachOk(p, tx * T + T / 2, ty * T + T / 2, 3.5 * T)) return toast(c, 'Too far away.');
    if (!privileged(p.cid, x, y)) return toast(c, 'You need building privilege here.');
    if (it.k === 'door') {
      if (b[dk]) return toast(c, 'There\'s already a door here.');
      if (playerInCell(tx, ty, z)) return toast(c, 'Someone is standing in the doorway.');
      b[dk] = { type: it.door, hp: SF.DOOR[it.door].hp, open: false, lock: null, owner: p.cid };
    } else {
      if (!b[dk]) return toast(c, 'Put a door in first.');
      if (b[dk].lock) return toast(c, 'This door already has a lock.');
      b[dk].lock = { code: '', auth: [p.cid], owner: p.cid };
      send(c, { t: 'setcode', x: tx, y: ty, z });
    }
    h.q--; if (h.q <= 0) p.belt[p.sel] = null; p.invDirty = true; updBlock(b); fx(x, y, 'build'); return;
  }
  if (it.k !== 'deploy') return;
  const D = SF.DEPLOY[it.dep];
  if (!reachOk(p, x, y, 3.5 * T)) return toast(c, 'Too far away.');
  const g = SF.ground(map, tx, ty); if (g <= SF.G.SHALLOW) return toast(c, 'Not on water.');
  if (solidAt(z, tx, ty) || (!z && blockAt(tx, ty) && blockAt(tx, ty).s && blockAt(tx, ty).s.kind === 'stairs')) return toast(c, 'Something is in the way.');
  if (circlesNear(x, y, D.r, z).length) return toast(c, 'Something is in the way.');
  if (inMonument(tx, ty, 1)) return toast(c, 'Not at a monument.');
  for (const q of byPid.values()) if (!q.dead && dist2(q.x, q.y, x, y) < (SF.PR + D.r) * (SF.PR + D.r) && D.solid) return toast(c, 'Someone is standing there.');
  if (it.dep === 'tc') {
    const b = blockAt(tx, ty); if (!b || !(z ? b.c : b.f)) return toast(c, 'A Tool Cupboard must go on a foundation or ceiling.');
    if (tcsAt(x, y, 2).some((d) => !d.auth.includes(p.cid))) return toast(c, 'Too close to someone else\'s Tool Cupboard.');
    if (tcsAt(x, y).length) return toast(c, 'There\'s already a Tool Cupboard covering this area.');
  } else if (blockedByPriv(p.cid, x, y)) return toast(c, 'Building blocked: someone else\'s Tool Cupboard covers this area.');
  const d = { id: newId(), type: it.dep, x, y, rot: Math.round((p.aim || 0) * 100) / 100, hp: D.hp, owner: p.cid, at: now() };
  if (z) d.z = 1;
  if (D.slots) d.inv = mkInv(D.slots);
  if (it.dep === 'tc') d.auth = [p.cid];
  if (it.dep === 'turret') d.on = true;
  if (it.dep === 'vend') d.offers = [];
  addDep(d);
  h.q--; if (h.q <= 0) p.belt[p.sel] = null; p.invDirty = true; fx(x, y, 'build');
}

// ---------------- interacting ----------------
function use(c, m) {
  const p = c.p;
  if (m.dismount) { if (p.veh) dismount(c); return; }
  if (m.veh != null) return mountVeh(c, m.veh);
  if (m.cargo != null) { const i = m.cargo | 0, off = CARGO_CRATES[i]; if (!cargo || !off) return; const pos = cargoLocal(off[0], off[1]); if (dist2(pos.x, pos.y, p.x, p.y) > 140 * 140) return; c.open = 'cg' + i; sendOpen(c); return; }
  if (p.veh) return;
  if (m.stairs) { // go up or down
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T), b = blockAt(tx, ty);
    if (!b || !b.s || b.s.kind !== 'stairs') return toast(c, 'Stand on the stairs.');
    p.z = p.z ? 0 : 1; p.invDirty = true; c.inputs = []; send(c, { t: 'tp', x: p.x, y: p.y, z: p.z }); fx(p.x, p.y, 'stairs'); return;
  }
  if (m.door) { // doors and code locks
    const z = p.z || 0, dk = DK(z);
    const tx = m.x | 0, ty = m.y | 0, b = blockAt(tx, ty); if (!b || !b[dk]) return;
    const door = b[dk];
    if (!reachOk(p, tx * T + T / 2, ty * T + T / 2, 2.4 * T)) return;
    const L = door.lock;
    if (L && L.code && !L.auth.includes(p.cid)) return send(c, { t: 'askcode', x: tx, y: ty, z });
    if (L && !L.code && L.owner === p.cid) return send(c, { t: 'setcode', x: tx, y: ty, z });
    if (door.open && playerInCell(tx, ty, z)) { return toast(c, 'Something is blocking the door.'); }
    door.open = !door.open; updBlock(b); fx(tx * T + T / 2, ty * T + T / 2, door.open ? 'dopen' : 'dclose'); return;
  }
  if (m.node != null) {
    const n = W.nodes.get(m.node | 0); if (!n || !reachOk(p, n.x, n.y, 100)) return;
    if (n.kind === 'hemp') { give(p, 'cloth', 10 + Math.floor(rnd() * 5)); delNode(n); respawnQueue.push({ kind: 'hemp', at: now() + 4 * 60000 }); fx(n.x, n.y, 'pick'); return; }
    if (n.kind === 'berry') { give(p, 'berries', 2 + Math.floor(rnd() * 3)); delNode(n); respawnQueue.push({ kind: 'berry', at: now() + 5 * 60000 }); fx(n.x, n.y, 'pick'); return; }
    if (n.kind === 'mushroom') { give(p, 'mushroom', 1 + Math.floor(rnd() * 2)); delNode(n); respawnQueue.push({ kind: 'mushroom', at: now() + 5 * 60000 }); fx(n.x, n.y, 'pick'); return; }
    if (n.kind === 'crate' || n.kind === 'military' || n.kind === 'elite' || n.kind === 'airdrop' || n.kind === 'helicrate') { c.open = 'n' + n.id; sendOpen(c); return; }
    return;
  }
  if (m.dep != null) {
    const d = W.deps.get(m.dep | 0); if (!d || !reachOk(p, d.x, d.y, 110) || (d.z || 0) !== (p.z || 0)) return;
    if (d.lock && d.lock.code && !d.lock.auth.includes(p.cid)) return send(c, { t: 'askcode', dep: d.id });
    if (d.lock && !d.lock.code && d.lock.owner === p.cid) return send(c, { t: 'setcode', dep: d.id });
    if (d.type === 'tc') { if (!d.auth.includes(p.cid)) return send(c, { t: 'tcask', id: d.id }); c.open = d.id; sendOpen(c); return; }
    if ((d.type === 'turret' || d.type === 'gtrap') && !friendly(d, p)) return toast(c, 'You\'re not authorized on this. Get on the Tool Cupboard first.');
    if (d.type === 'shop' || d.type === 'vend') { c.open = d.id; sendOpen(c); return; }
    if (d.type === 'battery') { const n = depsNear(d.x, d.y, WIRE).filter((q) => q.type === 'solar').length; return toast(c, 'Battery ' + Math.round((d.ch || 0) / BATT_CAP * 100) + '% charged · ' + n + ' solar panel' + (n === 1 ? '' : 's') + ' nearby. It powers lights and electric doors within 7 squares.'); }
    if (d.type === 'solar') { const bt = nearestBattery(d.x, d.y, false); return toast(c, bt ? 'Charging a battery ' + Math.round(Math.sqrt(dist2(bt.x, bt.y, d.x, d.y)) / T) + ' squares away (only in daylight).' : 'No battery within 7 squares. Place one nearby to store power.'); }
    if (d.type === 'bag') { if (d.owner === p.cid) toast(c, 'This is your sleeping bag. You can respawn here.'); else { d.owner = p.cid; toast(c, 'You now own this sleeping bag.'); updDep(d); } return; }
    if (SF.DEPLOY[d.type].slots) {
      if (d.type !== 'stash' && d.type !== 'recycler' && blockedByPriv(p.cid, d.x, d.y) && d.lockedBy && false) return;
      c.open = d.id; sendOpen(c); return;
    }
    return;
  }
  if (m.sleeper != null) { // loot a sleeping player? Only after they die (they drop a backpack).
    return;
  }
}
function sendOpen(c) {
  const o = openObj(c); if (!o) { c.open = null; return send(c, { t: 'open', id: null }); }
  const typ = o.kind || o.type;
  const out = { t: 'open', id: c.open, kind: typ, inv: o.inv, on: o.on ? 1 : 0 };
  if (o.type === 'shop' || o.type === 'vend') { out.offers = offersOf(o); out.own = o.type === 'vend' && vendOwner(o, c.p) ? 1 : 0; out.name = o.type === 'shop' ? SHOPS[o.shop].n : 'Vending Machine'; if (!out.own) delete out.inv; }
  if (o.type === 'tc') { out.auth = o.auth.length; out.upkeep = upkeepOf(o); out.hours = upkeepHours(o); }
  send(c, out);
}
function closeContainer(c) { c.open = null; send(c, { t: 'open', id: null }); }
function codeLock(c, m) {
  const p = c.p;
  if (m.dep != null) { // lock on a box / tool cupboard
    const d = W.deps.get(m.dep | 0); if (!d || !d.lock || !reachOk(p, d.x, d.y, 2.6 * T)) return;
    const L = d.lock, code = String(m.code || '').replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) return toast(c, 'Codes are 4 digits.');
    if (m.set) { if (L.owner !== p.cid && !L.auth.includes(p.cid)) return; L.code = code; L.auth = [p.cid]; updDep(d); return toast(c, 'Code set.'); }
    c.codeTries = (c.codeTries || 0) + 1; if (c.codeTries > 5 && now() - (c.codeAt || 0) < 30000) return toast(c, 'Too many wrong codes. Wait a bit.'); c.codeAt = now();
    if (code === L.code) { L.auth.push(p.cid); c.codeTries = 0; toast(c, 'Code accepted.'); fx(d.x, d.y, 'dopen'); use(c, { dep: d.id }); }
    else { toast(c, 'Wrong code.'); fx(d.x, d.y, 'denied'); if (c.codeTries >= 3) { p.hp -= 5; fx(p.x, p.y, 'zap'); } }
    dirty = true; return;
  }
  const dk = DK(p.z || 0), tx = m.x | 0, ty = m.y | 0, b = blockAt(tx, ty); if (!b || !b[dk] || !b[dk].lock) return;
  if (!reachOk(p, tx * T + T / 2, ty * T + T / 2, 2.6 * T)) return;
  const L = b[dk].lock, code = String(m.code || '').replace(/\D/g, '').slice(0, 4);
  if (code.length !== 4) return toast(c, 'Codes are 4 digits.');
  if (m.set) { if (L.owner !== p.cid && !L.auth.includes(p.cid)) return; L.code = code; L.auth = [p.cid]; toast(c, 'Code set. Only people who know it can open this door.'); updBlock(b); return; }
  c.codeTries = (c.codeTries || 0) + 1;
  if (c.codeTries > 5 && now() - (c.codeAt || 0) < 30000) return toast(c, 'Too many wrong codes. Wait a bit.');
  c.codeAt = now();
  if (code === L.code) { L.auth.push(p.cid); c.codeTries = 0; b[dk].open = true; updBlock(b); fx(tx * T + 32, ty * T + 32, 'dopen'); toast(c, 'Code accepted.'); }
  else { toast(c, 'Wrong code.'); fx(tx * T + 32, ty * T + 32, 'denied'); if (c.codeTries >= 3) { p.hp -= 5; fx(p.x, p.y, 'zap'); } }
}
function tcAction(c, m) {
  const p = c.p, d = W.deps.get(m.id | 0); if (!d || d.type !== 'tc' || !reachOk(p, d.x, d.y, 120)) return;
  if (m.op === 'auth') { if (!d.auth.includes(p.cid)) d.auth.push(p.cid); toast(c, 'You\'re authorized on this Tool Cupboard.'); c.open = d.id; sendOpen(c); }
  else if (m.op === 'clear' && d.auth.includes(p.cid)) { d.auth = [p.cid]; toast(c, 'Cleared everyone else from the list.'); sendOpen(c); }
  else if (m.op === 'deauth') { d.auth = d.auth.filter((x) => x !== p.cid); closeContainer(c); }
  p.invDirty = true; dirty = true;
}
function toggle(c, m) {
  const o = openObj(c); if (!o || o.type == null) return;
  if (o.type === 'turret') { if (!friendly(o, c.p)) return; o.on = !o.on; updDep(o); sendOpen(c); return; }
  if (o.type === 'furnace' || o.type === 'campfire' || o.type === 'recycler') {
    if (!o.on && o.type !== 'recycler' && !o.inv.some((s) => s && s.id === 'wood')) return toast(c, 'Add wood to burn.');
    o.on = !o.on; updDep(o); sendOpen(c);
  }
}
function team(c, m) {
  const p = c.p;
  if (m.op === 'invite') {
    let tc = null;
    if (m.name) { const nm = String(m.name).trim().toLowerCase(); tc = [...conns].find((x) => x.p !== p && x.p.nick && x.p.nick.toLowerCase() === nm); if (!tc) return toast(c, 'Nobody called "' + String(m.name).slice(0, 20) + '" is on the island right now.'); }
    else { const q = byPid.get(m.pid | 0); tc = q && [...conns].find((x) => x.p === q); if (!tc || tc.p === p) return; }
    const q = tc.p; if (q.team && q.team === p.team) return toast(c, q.nick + ' is already on your team.');
    if (!p.team) { p.team = 1e9 + newId(); W.tlead[p.team] = p.cid; teamChanged(p.team); }
    if (!W.tlead[p.team]) W.tlead[p.team] = p.cid;
    if (W.tlead[p.team] !== p.cid) return toast(c, 'Only the team leader can invite people.');
    if (teamOf(p.team).length >= TEAM_MAX) return toast(c, 'Teams can have up to ' + TEAM_MAX + ' people.');
    tc.invite = p.team; send(tc, { t: 'tinvite', from: p.nick, team: p.team }); toast(c, 'Invite sent to ' + q.nick + '.'); p.invDirty = true;
  } else if (m.op === 'accept' && c.invite) {
    if (teamOf(c.invite).length >= TEAM_MAX) { c.invite = 0; return toast(c, 'That team is full.'); }
    if (p.team) leaveTeam(p);
    p.team = c.invite; c.invite = 0; teamChanged(p.team); toast(c, 'You joined the team.');
    for (const x of conns) if (x.p.team === p.team && x !== c) toast(x, p.nick + ' joined your team.');
  } else if (m.op === 'decline') { c.invite = 0; }
  else if (m.op === 'leave') { if (!p.team) return; leaveTeam(p); toast(c, 'You left your team.'); }
  else if (m.op === 'kick') {
    if (!p.team || W.tlead[p.team] !== p.cid) return;
    const q = byPid.get(m.pid | 0); if (!q || q === p || q.team !== p.team) return;
    leaveTeam(q); toast(c, q.nick + ' was removed from the team.'); for (const x of conns) if (x.p === q) toast(x, 'You were removed from the team.');
  } else if (m.op === 'name') {
    if (!p.team || W.tlead[p.team] !== p.cid) return toast(c, 'Only the team leader can name the clan.');
    const raw = String(m.name || '').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 16);
    if (raw.length < 2) return toast(c, 'Clan names need 2 to 16 letters or numbers.');
    const r = chatSay({ scope: 'games', cid: c.cid, nick: p.nick, ip: '', st: { n: 0, t: [] } }, raw, now());
    if (r.err || r.text !== raw) return toast(c, 'Pick a different clan name.');
    W.tname = W.tname || {}; if (Object.entries(W.tname).some(([tm, nm]) => +tm !== p.team && nm.toLowerCase() === raw.toLowerCase() && teamOf(+tm).length)) return toast(c, 'Another clan already has that name.');
    W.tname[p.team] = raw; teamChanged(p.team); toast(c, 'Your clan is now called ' + raw + '.');
  } else if (m.op === 'lead') {
    if (!p.team || W.tlead[p.team] !== p.cid) return;
    const q = byPid.get(m.pid | 0); if (!q || q.team !== p.team) return; W.tlead[p.team] = q.cid; teamChanged(p.team);
  }
}
function leaveTeam(p) {
  const team = p.team; p.team = 0; p.invDirty = true;
  const rest = teamOf(team);
  if (!rest.length) delete W.tlead[team];
  else if (W.tlead[team] === p.cid) W.tlead[team] = rest[0].cid;
  if (rest.length === 1) { rest[0].team = 0; delete W.tlead[team]; rest[0].invDirty = true; }
  teamChanged(team);
}

// ---------------- electricity: solar panels charge batteries, batteries power lights and electric doors ----------------
const BATT_CAP = 6000, WIRE = 7 * T;
function nearestBattery(x, y, needCharge) { let best = null, bd = WIRE * WIRE; for (const d of depsNear(x, y, WIRE)) { if (d.type !== 'battery' || (needCharge && !(d.ch > 0))) continue; const q = dist2(d.x, d.y, x, y); if (q < bd) { bd = q; best = d; } } return best; }
function tickPower(t) {
  const sun = isNight(t) ? 0 : 1, night = !sun;
  for (const d of W.deps.values()) if (d.type === 'solar' && sun) { const b = nearestBattery(d.x, d.y, false); if (b) b.ch = Math.min(BATT_CAP, (b.ch || 0) + 12); }
  for (const d of W.deps.values()) if (d.type === 'lamp') {
    const b = nearestBattery(d.x, d.y, true), on = !!(b && night);
    if (on) b.ch = Math.max(0, b.ch - 0.2);
    if (!!d.on !== on) { d.on = on; updDep(d); }
  }
  edoors = [];
  for (const b of W.blocks.values()) for (const dk of ['door', 'udoor']) {
    const door = b[dk]; if (!door || door.type !== 'electric') continue;
    edoors.push([b, dk]);
    const bat = nearestBattery(b.x * T + T / 2, b.y * T + T / 2, true), pw = !!bat;
    if (bat) bat.ch = Math.max(0, bat.ch - 0.01);   // standby; each opening costs more (tickAutoDoors)
    if (!!door.pw !== pw) { door.pw = pw; updBlock(b); }
  }
  for (const d of W.deps.values()) if (d.type === 'battery') { const pct = Math.round((d.ch || 0) / BATT_CAP * 100); if (pct !== d.pctSent) { d.pctSent = pct; updDep(d); } }
}
// powered electric doors slide open for their owner, the owner's team, and anyone on the code lock or a covering Tool Cupboard
let edoors = [];
function tickAutoDoors() {
  for (const [b, dk] of edoors) {
    const door = b[dk]; if (!door || door.type !== 'electric' || !door.pw || W.blocks.get(SF.cellKey(b.x, b.y)) !== b) continue;
    const z = dk === 'udoor' ? 1 : 0, cx = b.x * T + T / 2, cy = b.y * T + T / 2;
    let want = false;
    for (const q of byPid.values()) {
      if (q.dead || q.sleep || (q.z || 0) !== z || Math.abs(q.x - cx) > 110 || Math.abs(q.y - cy) > 110) continue;
      if (door.lock ? door.lock.auth.includes(q.cid) : (sameSide(q, door.owner || b.owner) || tcsAt(cx, cy).some((tc) => tc.auth.includes(q.cid)))) { want = true; break; }
    }
    if (want && !door.open) { door.open = true; door.autoAt = now(); updBlock(b); fx(cx, cy, 'dopen'); const bt = nearestBattery(cx, cy, true); if (bt) bt.ch = Math.max(0, bt.ch - 3); }
    else if (!want && door.open && door.autoAt && now() - door.autoAt > 700 && !playerInCell(b.x, b.y, z)) { door.open = false; door.autoAt = 0; updBlock(b); fx(cx, cy, 'dclose'); }
  }
}

// ---------------- Bradley APC at the Launch Site ----------------
function bradleyPath() {
  const m = map.mons.find((q) => q.kind === 'launch'); if (!m) return null;
  const a = (m.x + 1.5) * T, b = (m.x + m.w - 1.5) * T, c = (m.y + 1.5) * T, d = (m.y + m.h - 1.5) * T;
  return [{ x: a, y: c }, { x: b, y: c }, { x: b, y: d }, { x: a, y: d }];
}
function spawnBradley() {
  const path = bradleyPath(); if (!path) return;
  bradley = { kind: 'bradley', nick: 'the Bradley APC', x: path[0].x, y: path[0].y, a: 0, tur: 0, hp: 2000, max: 2000, path, wp: 1, nextGun: 0, nextCannon: 0, target: null };
}
function damageBradley(dmg, by) {
  if (!bradley) return; bradley.hp -= dmg; fx(bradley.x, bradley.y, 'hitd', 'turret');
  if (by && by.cid) bradley.target = by;
  if (bradley.hp > 0) return;
  const bx = bradley.x, by2 = bradley.y; bradley = null; nextBradley = now() + 30 * 60000;
  fx(bx, by2, 'boom', 'c4'); fx(bx - 30, by2 + 20, 'boom', 'rocket');
  sysChat('💥 The Bradley APC at the Launch Site was destroyed' + (by && by.nick ? ' by ' + by.nick : '') + '!');
  for (let k = 0; k < 3; k++) { const ang = k * 2.1, x2 = bx + Math.cos(ang) * 80, y2 = by2 + Math.sin(ang) * 80; const n = { id: newId(), kind: 'helicrate', x: x2, y: y2, left: 1, max: 1, v: 0, inv: rollLoot('heli', 5, 12), born: now() }; addNode(n); }
}
function tickBradley(dt, t) {
  if (!bradley) { if (t > nextBradley) spawnBradley(); return; }
  const B = bradley;
  if (B.target && (protectedFrom(B.target, t) || dist2(B.x, B.y, B.target.x, B.target.y) > 1100 * 1100)) B.target = null;
  if (!B.target && t > (B.scanAt || 0)) { B.scanAt = t + 800; let bd = 900 * 900; for (const q of byPid.values()) { if (protectedFrom(q, t) || q.veh) continue; const d = dist2(q.x, q.y, B.x, B.y); if (d < bd && los(B.x, B.y, q.x, q.y)) { bd = d; B.target = q; } } }
  // drive the loop (slow down while fighting)
  const wp = B.path[B.wp], dx = wp.x - B.x, dy = wp.y - B.y, dd = Math.hypot(dx, dy);
  if (dd < 20) B.wp = (B.wp + 1) % B.path.length;
  else { const want = Math.atan2(dy, dx); let da = Math.atan2(Math.sin(want - B.a), Math.cos(want - B.a)); B.a += clamp(da, -1.4 * dt, 1.4 * dt); const sp = B.target ? 45 : 85; if (Math.abs(da) < 0.6) { B.x += Math.cos(B.a) * sp * dt; B.y += Math.sin(B.a) * sp * dt; } }
  if (B.target) {
    const q = B.target, aim = Math.atan2(q.y - B.y, q.x - B.x); let da = Math.atan2(Math.sin(aim - B.tur), Math.cos(aim - B.tur)); B.tur += clamp(da, -2.4 * dt, 2.4 * dt);
    if (Math.abs(da) < 0.15 && los(B.x, B.y, q.x, q.y)) {
      if (t > B.nextGun) { B.burst = (B.burst || 0) + 1; B.nextGun = t + (B.burst % 10 === 0 ? 2200 : 130); const a = B.tur + (rnd() - 0.5) * 0.1, ox = B.x + Math.cos(B.tur) * 50, oy = B.y + Math.sin(B.tur) * 50, tr = traceShot(B, ox, oy, a, 950, 0); if (tr.q) damagePlayer(tr.q, 7, B, 'bullet'); fx(ox, oy, 'shoot', 'rifle', 'brad', [[Math.round(tr.x), Math.round(tr.y)]]); }
      if (t > B.nextCannon) { B.nextCannon = t + 6000; const d = Math.sqrt(dist2(q.x, q.y, B.x, B.y)); projs.push({ kind: 'rocket', x: B.x + Math.cos(B.tur) * 60, y: B.y + Math.sin(B.tur) * 60, a: B.tur, sp: 900, life: (d + 40) / 900, by: B, boom: 'cannon', z: 0 }); fx(B.x, B.y, 'shoot', 'launcher', 'brad'); }
    }
  } else { let da = Math.atan2(Math.sin(B.a - B.tur), Math.cos(B.a - B.tur)); B.tur += clamp(da, -1 * dt, 1 * dt); }
}

// ---------------- Cargo Ship: sails around the island with crates and scientists on deck ----------------
function cargoRoute() {
  // a ring out in the ocean, about 60 tiles off the coast
  const pts = [], cx = SF.WORLD / 2, cy = SF.WORLD / 2, R0 = SF.WORLD / 2 - 40 * T;
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; pts.push({ x: cx + Math.cos(a) * R0, y: cy + Math.sin(a) * R0 }); }
  return pts;
}
const CARGO_CRATES = [[-200, -40], [-200, 40], [40, -45], [40, 45], [200, 0]];
const CARGO_GUARDS = [[-240, 0], [-110, -55], [-110, 55], [110, -55], [110, 55], [240, 30]];
function cargoLocal(lx, ly) { const c = Math.cos(cargo.a), s = Math.sin(cargo.a); return { x: cargo.x + lx * c - ly * s, y: cargo.y + lx * s + ly * c }; }
function startCargo() {
  const route = cargoRoute(), i0 = Math.floor(rnd() * route.length), from = route[i0], a = Math.atan2(SF.WORLD / 2 - from.y, SF.WORLD / 2 - from.x) + Math.PI / 2;
  const sx = SF.WORLD / 2 + Math.cos(Math.atan2(from.y - SF.WORLD / 2, from.x - SF.WORLD / 2)) * SF.WORLD * 0.75, sy = SF.WORLD / 2 + Math.sin(Math.atan2(from.y - SF.WORLD / 2, from.x - SF.WORLD / 2)) * SF.WORLD * 0.75;
  cargo = { x: sx, y: sy, a: Math.atan2(from.y - sy, from.x - sy * 0 - sy + sy) , vx: 0, vy: 0, route, wp: i0, until: now() + 30 * 60000, crates: CARGO_CRATES.map(() => ({ inv: rollLoot('elite', 5, 12) })), guards: [] };
  cargo.a = Math.atan2(from.y - sy, from.x - sx);
  void a;
  for (const g of CARGO_GUARDS) { const pos = cargoLocal(g[0], g[1]); const n = spawnNpcAt('scientist', pos.x, pos.y); if (n) { n.ship = { dx: g[0], dy: g[1] }; cargo.guards.push(n.id); } }
  sysChat('🚢 A Cargo Ship is sailing around the island. Its deck is full of locked-up loot and scientists. Use a boat or a minicopter to board it.');
}
function tickCargo(dt, t) {
  if (!cargo) return;
  const C = cargo;
  if (t > C.until && !C.leaving) { C.leaving = true; sysChat('The Cargo Ship is heading out to sea. Get off it now!'); C.leaveAt = t + 60000; }
  let gx, gy;
  if (C.leaving) { gx = C.x + Math.cos(C.a) * 2000; gy = C.y + Math.sin(C.a) * 2000; }
  else { const w = C.route[C.wp]; gx = w.x; gy = w.y; if (dist2(C.x, C.y, w.x, w.y) < 250 * 250) C.wp = (C.wp + 1) % C.route.length; }
  const want = Math.atan2(gy - C.y, gx - C.x); let da = Math.atan2(Math.sin(want - C.a), Math.cos(want - C.a));
  const turn = clamp(da, -0.12 * dt, 0.12 * dt), sp = 70;
  const ox = C.x, oy = C.y, oa = C.a;
  C.a += turn; C.x += Math.cos(C.a) * sp * dt; C.y += Math.sin(C.a) * sp * dt;
  // carry everything standing on the deck
  const carry = (q) => { const dx = q.x - ox, dy = q.y - oy, c0 = Math.cos(-oa), s0 = Math.sin(-oa), lx = dx * c0 - dy * s0, ly = dx * s0 + dy * c0; if (Math.abs(lx) >= SF.DECK.hx || Math.abs(ly) >= SF.DECK.hy) return false; const c1 = Math.cos(C.a), s1 = Math.sin(C.a); q.x = C.x + lx * c1 - ly * s1; q.y = C.y + lx * s1 + ly * c1; return true; };
  for (const q of byPid.values()) if (!q.dead && !(q.z) && (!q.veh || (vehById(q.veh) || {}).kind !== 'mini')) carry(q);
  for (const v of W.vehs) if (!v.driver && v.kind === 'mini') carry(v);
  for (const id of C.guards) { const n = npcs.get(id); if (n) { const pos = cargoLocal(n.ship.dx, n.ship.dy); n.x = pos.x; n.y = pos.y; } }
  if (C.leaving && t > C.leaveAt) endCargo();
}
function endCargo() {
  if (!cargo) return; const C = cargo;
  for (const id of C.guards) npcs.delete(id);
  // anyone still aboard gets washed up on the nearest beach
  for (const q of byPid.values()) if (!q.dead && SF.onDeck(C, q.x, q.y)) { const sp = vehSpawnNear('horse', q.x, q.y) || landSpot(); cargo = null; q.x = sp.x; q.y = sp.y; cargo = C; for (const x of conns) if (x.p === q) { x.inputs = []; send(x, { t: 'tp', x: q.x, y: q.y, z: 0 }); toast(x, 'You washed up on the shore.'); } }
  cargo = null;
}
const CARGO_OUT = () => cargo && ['cargo', Math.round(cargo.x), Math.round(cargo.y), Math.round(cargo.a * 1000) / 1000, cargo.crates.map((k) => (k.inv.some(Boolean) ? 1 : 0)).join('')];

// ---------------- Outpost, shops and vending machines ----------------
const inSafe = (q) => !!q && SF.safeAt(map, q.x, q.y) && !(q.z);
const SHOPS = [
  { n: 'Tools & Building', o: [['metal_hatchet', 1, 'scrap', 50], ['metal_pick', 1, 'scrap', 50], ['hammer', 1, 'scrap', 5], ['code_lock', 1, 'scrap', 40], ['metal_door', 1, 'scrap', 60], ['large_box', 1, 'scrap', 30], ['tc', 1, 'scrap', 40]] },
  { n: 'Weapons & Ammo', o: [['revolver', 1, 'scrap', 100], ['pistol_ammo', 20, 'scrap', 30], ['shell', 10, 'scrap', 30], ['rifle_ammo', 20, 'scrap', 60], ['bow', 1, 'scrap', 20], ['arrow', 20, 'scrap', 10]] },
  { n: 'Medical & Food', o: [['bandage', 3, 'scrap', 10], ['medkit', 1, 'scrap', 40], ['beans', 2, 'scrap', 10], ['cooked_meat', 3, 'scrap', 15], ['hazmat', 1, 'scrap', 150]] },
  { n: 'Vehicles & Fuel', o: [['v_boat', 1, 'scrap', 125], ['v_mini', 1, 'scrap', 750], ['lgf', 20, 'scrap', 15], ['lgf', 100, 'scrap', 60]] },
  { n: 'Resource Exchange', o: [['scrap', 10, 'wood', 1000], ['scrap', 10, 'stone', 1000], ['scrap', 15, 'metal', 500], ['scrap', 20, 'sulfur', 500], ['hqm', 5, 'scrap', 50], ['metal', 250, 'scrap', 25]] }
];
function setupOutpost() {
  for (const d of [...W.deps.values()]) if (d.type === 'shop' || (d.fixed && d.type === 'wb1')) delDep(d);
  for (const m of map.mons) {
    if (m.kind !== 'outpost') continue;
    const cx = (m.x + m.w / 2) * T, cy = (m.y + m.h / 2) * T, r = 5 * T;
    SHOPS.forEach((sh, i) => { const a = -Math.PI / 2 + i * (Math.PI * 2 / SHOPS.length); addDep({ id: newId(), type: 'shop', shop: i, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, hp: 1, owner: '', fixed: true }); });
    addDep({ id: newId(), type: 'wb1', x: cx - 2.5 * T, y: cy + 1.5 * T, hp: 1, owner: '', fixed: true });
  }
}
function vendOwner(d, p) { return d.owner === p.cid || (p.team && W.players.get(d.owner) && W.players.get(d.owner).team === p.team); }
function contWritable(c) { const o = openObj(c); if (!o) return false; if (o.type === 'shop') return false; if (o.type === 'vend') return vendOwner(o, c.p); return true; }
function offersOf(d) {
  if (d.type === 'shop') return SHOPS[d.shop].o.map((x) => ({ sell: x[0], sq: x[1], pay: x[2], pq: x[3], stock: -1 }));
  const cnt = {}; for (const s of d.inv) if (s) cnt[s.id] = (cnt[s.id] || 0) + s.q;
  return (d.offers || []).map((x) => ({ sell: x.sell, sq: x.sq, pay: x.pay, pq: x.pq, stock: Math.floor((cnt[x.sell] || 0) / x.sq) }));
}
function invRoom(inv, id, q) { const copy = inv.map((s) => s && { ...s }); return addTo(copy, id, q) === 0; }
function buy(c, m) {
  const p = c.p, d = W.deps.get(m.dep | 0); if (!d || (d.type !== 'shop' && d.type !== 'vend') || !reachOk(p, d.x, d.y, 130)) return;
  const offs = offersOf(d), i = m.i | 0, n = clamp(m.n | 0 || 1, 1, 20), of = offs[i]; if (!of) return;
  if (of.stock >= 0 && of.stock < n) return toast(c, 'Out of stock.');
  if (count(p, of.pay) < of.pq * n) return toast(c, 'You need ' + of.pq * n + ' ' + I[of.pay].n + '.');
  if (of.sell === 'v_mini' || of.sell === 'v_boat') {
    const kind = of.sell === 'v_mini' ? 'mini' : 'boat', sp = vehSpawnNear(kind, d.x, d.y); if (!sp) return toast(c, 'No room to put it right now.');
    take(p, of.pay, of.pq); spawnVeh(kind, sp.x, sp.y, true);
    toast(c, kind === 'mini' ? 'Your Minicopter is parked just outside the Outpost. Bring Low Grade Fuel.' : 'Your Rowboat is on the nearest shore (' + dirWord(sp.x - p.x, sp.y - p.y) + '). Bring Low Grade Fuel.');
    p.invDirty = true; fx(d.x, d.y, 'pick'); return;
  }
  if (d.type === 'vend' && !invRoom(d.inv, of.pay, of.pq * n)) return toast(c, 'This vending machine is full.');
  take(p, of.pay, of.pq * n);
  if (d.type === 'vend') { let left = of.sq * n; for (let k = 0; k < d.inv.length && left > 0; k++) { const s = d.inv[k]; if (s && s.id === of.sell) { const t2 = Math.min(left, s.q); s.q -= t2; left -= t2; if (s.q <= 0) d.inv[k] = null; } } addTo(d.inv, of.pay, of.pq * n); }
  give(p, of.sell, of.sq * n); p.invDirty = true; fx(d.x, d.y, 'pick');
  for (const x of conns) if (x.open === d.id) sendOpen(x);
  dirty = true;
}
function vendEdit(c, m) {
  const p = c.p, d = W.deps.get(m.dep | 0); if (!d || d.type !== 'vend' || !vendOwner(d, p) || !reachOk(p, d.x, d.y, 130)) return;
  d.offers = d.offers || [];
  if (m.op === 'del') d.offers.splice(m.i | 0, 1);
  else if (m.op === 'add') {
    const sell = String(m.sell), pay = String(m.pay), sq = clamp(m.sq | 0, 1, 1000), pq = clamp(m.pq | 0, 1, 10000);
    if (!I[sell] || !I[pay] || I[sell].k === 'veh' || I[pay].k === 'veh') return;
    if (d.offers.length >= 8) return toast(c, 'A vending machine holds up to 8 offers.');
    d.offers.push({ sell, sq, pay, pq });
  }
  sendOpen(c); dirty = true;
}
const dirWord = (dx, dy) => { const a = Math.atan2(dy, dx); return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; };

// ---------------- vehicles ----------------
const vehById = (id) => (W.vehs || []).find((v) => v.id === id);
function spawnVeh(kind, x, y, bought) { const V = SF.VEH[kind]; const v = { id: newId(), kind, x, y, a: rnd() * 6.28, hp: V.hp, driver: 0, burn: 0, bought: !!bought }; W.vehs.push(v); dirty = true; return v; }
function vehSpawnNear(kind, x, y) {
  const tx0 = Math.floor(x / T), ty0 = Math.floor(y / T);
  for (let r = kind === 'mini' ? 12 : 1; r < (kind === 'horse' ? 30 : 120); r++) for (let k = 0; k < 24; k++) {
    const a = k / 24 * 6.283, tx = Math.round(tx0 + Math.cos(a) * r), ty = Math.round(ty0 + Math.sin(a) * r), g = SF.ground(map, tx, ty);
    const ok = kind === 'horse' ? (g === SF.G.GRASS && !inMonument(tx, ty, 2) && !cellSolid(tx, ty) && !blockAt(tx, ty)) : kind === 'boat' ? (g === SF.G.SHALLOW && [[1, 0], [-1, 0], [0, 1], [0, -1]].some((o) => SF.ground(map, tx + o[0], ty + o[1]) >= SF.G.SAND)) : (g >= SF.G.SAND && !inMonument(tx, ty, 0) && !cellSolid(tx, ty) && !blockAt(tx, ty));
    if (!ok) continue; const px = (tx + 0.5) * T, py = (ty + 0.5) * T;
    if ((W.vehs || []).some((v) => dist2(v.x, v.y, px, py) < 90 * 90) || circlesNear(px, py, 40).length) continue;
    return { x: px, y: py };
  }
  return null;
}
function tickVehSpawns() {
  const want = { mini: Math.round(12 * SF.SCALE), boat: Math.round(18 * SF.SCALE), horse: Math.round(16 * SF.SCALE) }, have = { mini: 0, boat: 0, horse: 0 };
  for (const v of W.vehs) if (!v.bought) have[v.kind]++;
  for (const kind in want) if (have[kind] < want[kind]) {
    for (let k = 0; k < 20; k++) {
      const tx = 20 + Math.floor(rnd() * (N - 40)), ty = 20 + Math.floor(rnd() * (N - 40)), sp = vehSpawnNear(kind, tx * T, ty * T);
      if (sp && !inMonument(Math.floor(sp.x / T), Math.floor(sp.y / T), 4)) { spawnVeh(kind, sp.x, sp.y); break; }
    }
  }
  // parked vehicles slowly rust away if nobody uses them for 2 hours (bought ones too)
  const t = now(); for (const v of [...W.vehs]) { if (!v.driver && !v.used) v.used = t; if (v.driver) v.used = t; if (t - v.used > 2 * 3600000) W.vehs.splice(W.vehs.indexOf(v), 1); }
}
function mountVeh(c, id) {
  const p = c.p, v = vehById(id | 0); if (!v || p.veh || (p.z || 0)) return;
  if (dist2(p.x, p.y, v.x, v.y) > 150 * 150) return;
  if (v.driver) return toast(c, 'Someone is already driving that.');
  v.driver = p.id; p.veh = v.id; p.x = v.x; p.y = v.y; c.inputs = []; p.reloadAt = 0; p.invDirty = true;
  send(c, { t: 'tp', x: p.x, y: p.y, z: 0 }); fx(v.x, v.y, 'dopen');
  if (SF.VEH[v.kind].fuel && !count(p, 'lgf')) toast(c, SF.VEH[v.kind].n + ' runs on Low Grade Fuel. You don\'t have any.');
}
function dismount(c, force) {
  const p = c.p || c, v = vehById(p.veh); if (!v) { p.veh = 0; return true; }
  // step out on the nearest open ground (never into someone else's building)
  const tx0 = Math.floor(v.x / T), ty0 = Math.floor(v.y / T); let best = null;
  const okCell = (tx, ty) => { if (cellSolid(tx, ty)) return false; const b = blockAt(tx, ty); if (b && b.f && blockedByPriv(p.cid, (tx + 0.5) * T, (ty + 0.5) * T)) return false; return groundAt(tx, ty) >= (v.kind === 'boat' ? SF.G.SAND : SF.G.SHALLOW); };
  for (let r = 0; r < 6 && !best; r++) for (let oy = -r; oy <= r && !best; oy++) for (let ox = -r; ox <= r; ox++) { if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue; if (okCell(tx0 + ox, ty0 + oy)) { best = { x: (tx0 + ox + 0.5) * T, y: (ty0 + oy + 0.5) * T }; break; } }
  if (!best && v.kind === 'boat' && !force) best = { x: v.x, y: v.y }; // hop into the water and swim
  if (!best && !force) { if (c.ws) toast(c, 'Find somewhere open to land first.'); return false; }
  if (!best) best = { x: v.x, y: v.y };
  p.veh = 0; p.invDirty = true; v.driver = 0; v.used = now();
  if (v.kind === 'boat') { v.x += 0; }
  p.x = best.x; p.y = best.y; p.z = 0;
  for (const x of conns) if (x.p === p) { x.inputs = []; send(x, { t: 'tp', x: p.x, y: p.y, z: 0 }); }
  return true;
}
function damageVeh(v, dmg, by) {
  v.hp -= dmg; fx(v.x, v.y, 'hitd', 'turret');
  if (v.hp > 0) return;
  fx(v.x, v.y, 'boom', 'rocket');
  const q = v.driver && byPid.get(v.driver); if (q) { dismount(q, true); damagePlayer(q, 45, by, 'boom'); }
  W.vehs.splice(W.vehs.indexOf(v), 1); dirty = true;
}
const VEH_OUT = (v) => [v.kind, Math.round(v.x), Math.round(v.y), Math.round(v.a * 100) / 100, Math.round(v.hp / SF.VEH[v.kind].hp * 100), v.id, v.driver || 0];

// ---------------- leaderboards (per wipe) ----------------
function lbOf(p) { W.lb = W.lb || {}; const e = W.lb[p.cid] || (W.lb[p.cid] = { n: p.nick, k: 0, d: 0, r: 0, b: 0 }); e.n = p.nick; return e; }
const sameSide = (a, ownerCid) => { if (!a || !a.cid) return true; if (a.cid === ownerCid) return true; const o = W.players.get(ownerCid); return !!(o && a.team && o.team === a.team); };
function raidPoint(by, ownerCid) { if (by && by.cid && ownerCid && !sameSide(by, ownerCid)) lbOf(by).r++; }
function measureBases() {
  W.lb = W.lb || {}; const cnt = {};
  for (const b of W.blocks.values()) if (!b.mon && b.owner) { let n = 0; for (const k of ['f', 's', 'c', 'u']) if (b[k]) n += b[k].tier === 'twig' ? 0.5 : 1; cnt[b.owner] = (cnt[b.owner] || 0) + n; }
  for (const cid in W.lb) W.lb[cid].b = 0;
  for (const cid in cnt) { const p = W.players.get(cid); if (p) lbOf(p).b = Math.round(cnt[cid]); }
}
function clanOf(cid) { const p = W.players.get(cid); return p && p.team && W.tname && W.tname[p.team] || ''; }
export function scrapfallBoard() {
  if (!W) return null;
  const rows = Object.entries(W.lb || {}).map(([cid, e]) => ({ n: e.n, c: clanOf(cid), k: e.k, d: e.d, r: e.r, b: e.b }));
  const top = (key) => rows.filter((r) => r[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 10);
  const clans = {}; for (const [cid, e] of Object.entries(W.lb || {})) { const cn = clanOf(cid); if (!cn) continue; const k = clans[cn] || (clans[cn] = { n: cn, k: 0, r: 0, b: 0, m: 0 }); k.k += e.k; k.r += e.r; k.b += e.b; k.m++; }
  return { wipe: W.wipe, nextWipe: W.nextWipe || nextWipeAfter(now()), kills: top('k'), raids: top('r'), bases: top('b'), clans: Object.values(clans).sort((a, b) => (b.k + b.r * 2 + b.b / 10) - (a.k + a.r * 2 + a.b / 10)).slice(0, 10), last: W.lastLb || null };
}

// ---------------- teams ----------------
const TEAM_MAX = 8;
const teamOf = (team) => [...W.players.values()].filter((q) => q.team && q.team === team);
const onlinePlayer = (q) => [...conns].some((x) => x.p === q);
function roster(p) {
  if (!p.team) return null;
  const lead = W.tlead[p.team];
  return teamOf(p.team).map((q) => ({ id: q.id, nick: q.nick, x: Math.round(q.x), y: Math.round(q.y), on: onlinePlayer(q) ? 1 : 0, dead: q.dead ? 1 : 0, lead: q.cid === lead ? 1 : 0 }));
}
function teamChanged(team) { for (const q of teamOf(team)) q.invDirty = true; dirty = true; }

// ---------------- combat ----------------
const ammoTypes = (it) => [it.ammo, ...(it.alt || [])];
function startReload(p) {
  const h = held(p); if (!h) return; const it = I[h.id]; if (!it.mag || it.k === 'bow' || p.reloadAt) return;
  const types = ammoTypes(it), cur = h.at || it.ammo;
  if ((h.a || 0) >= it.mag) { // full: swap to the other ammo type if you have it
    const next = types.find((x) => x !== cur && count(p, x)); if (!next) return;
    give(p, cur, h.a); h.a = 0; h.at = next; p.invDirty = true;
  } else if (!count(p, cur)) { const other = types.find((x) => count(p, x)); if (!other) return; if (h.a) { give(p, cur, h.a); h.a = 0; } h.at = other; }
  p.reloadAt = now() + it.reload * 1000;
}
function finishReload(p) {
  const h = held(p); p.reloadAt = 0; if (!h) return; const it = I[h.id]; if (!it.mag) return;
  const am = h.at || it.ammo, need = it.mag - (h.a || 0), have = count(p, am), n = Math.min(need, have);
  if (n > 0) { take(p, am, n); h.a = (h.a || 0) + n; }
}
function damagePlayer(q, dmg, by, kind) {
  if (q.dead || dmg <= 0 || q.god) return;
  if (inSafe(q)) return; // nobody gets hurt inside the Outpost
  if (by && by.team && q.team === by.team && by !== q) return; // no team damage
  const hp0 = q.hp;
  q.hp -= dmg * (1 - (kind === 'boom' ? armor(q) * 0.5 : armor(q)));
  if (by && by.cid && by !== q) hitmark(by, q.x, q.y, hp0 - Math.max(0, q.hp), q.hp <= 0 ? 2 : 0, q.nick);
  q.hurtAt = now();
  if ((kind === 'bullet' || kind === 'melee' || kind === 'arrow') && rnd() < 0.3) q.bleed = Math.max(q.bleed || 0, now() + 25000);
  fx(q.x, q.y, 'hit', kind || 'melee');
  if (q.hp <= 0) killPlayer(q, by);
  q.invDirty = q.invDirty || false;
}
function killPlayer(q, by) {
  if (q.veh) dismount(q, true);
  lbOf(q).d++; if (by && by.cid && by !== q) lbOf(by).k++;
  q.hp = 0; q.dead = true; q.bleed = 0; q.crafting = []; q.deaths = (q.deaths || 0) + 1;
  const items = [...q.belt, ...q.main, ...q.wear].filter(Boolean);
  q.belt = mkInv(SF.BELT); q.main = mkInv(SF.MAIN); q.wear = mkInv(SF.WEAR);
  if (items.length) { const d = dropStash(q.x, q.y, items); if (d) { d.nick = q.nick; d.expires = now() + 25 * 60000; } }
  if (by && by.cid) by.kills = (by.kills || 0) + 1;
  const killer = by ? (by.nick || (by.kind ? 'a ' + by.kind : 'something')) : 'the island';
  sysChat(q.nick + (q.sleep ? ' was killed in their sleep by ' : ' was killed by ') + killer + '.');
  fx(q.x, q.y, 'die');
  q.invDirty = true;
  for (const c of conns) if (c.p === q) { c.open = null; sendMe(c, true); }
}
function respawn(c, bagId) {
  const p = c.p; if (!p.dead) return;
  let x, y;
  if (bagId) { const b = W.deps.get(bagId | 0); if (!b || b.type !== 'bag' || b.owner !== p.cid) return; if ((b.cd || 0) > now()) return toast(c, 'That bag is on cooldown.'); b.cd = now() + 5 * 60000; x = b.x; y = b.y; }
  else { const s = beachSpot(); x = s.x; y = s.y; }
  p.x = x; p.y = y; p.z = 0; p.hp = 60; p.food = Math.max(p.food, 50); p.dead = false; p.sel = 0; p.bleed = 0; p.safeUntil = now() + 3 * 60000;
  p.belt[0] = { id: 'rock', q: 1 }; p.belt[1] = { id: 'torch', q: 1 }; p.invDirty = true;
  c.inputs = []; send(c, { t: 'tp', x, y, z: 0 });
  subscribe(c, true); sendMe(c, true);
}
// melee & tools
function swing(p, it) {
  const r = it.reach + SF.PR, a = p.aim || 0;
  const hx = p.x + Math.cos(a) * it.reach * 0.6, hy = p.y + Math.sin(a) * it.reach * 0.6;
  fx(p.x, p.y, 'swing', p.id);
  // players / npcs first
  let best = null, bd = 1e9;
  const inArc = (x, y, rr) => { const d2 = dist2(p.x, p.y, x, y); if (d2 > (r + rr) * (r + rr)) return -1; let da = Math.atan2(y - p.y, x - p.x) - a; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) < 0.9 ? d2 : -1; };
  const pz = p.z || 0;
  for (const q of byPid.values()) { if (q === p || q.dead || (q.z || 0) !== pz) continue; const d = inArc(q.x, q.y, SF.PR); if (d >= 0 && d < bd && los(p.x, p.y, q.x, q.y, pz)) { best = { q }; bd = d; } }
  if (!pz) for (const n of npcs.values()) { if (n.kind === 'heli') continue; const d = inArc(n.x, n.y, SF.PR); if (d >= 0 && d < bd) { best = { n }; bd = d; } }
  if (best) { if (best.q) damagePlayer(best.q, it.dmg, p, 'melee'); else damageNpc(best.n, it.dmg, p); return; }
  // resource nodes
  for (const cc of circlesNear(hx, hy, 30, pz)) {
    if (cc.node) { const d = inArc(cc.x, cc.y, cc.r); if (d >= 0 && d < bd) { best = { node: cc.node }; bd = d; } }
    if (cc.dep && !cc.dep.fixed) { const d = inArc(cc.x, cc.y, cc.r); if (d >= 0 && d < bd) { best = { dep: cc.dep }; bd = d; } }
  }
  if (best && best.node) return gather(p, best.node, it);
  if (best && best.dep) return damageDep(best.dep, it.dmg * 0.5, p);
  // building pieces
  const tx = Math.floor((p.x + Math.cos(a) * (it.reach + 10)) / T), ty = Math.floor((p.y + Math.sin(a) * (it.reach + 10)) / T);
  const b = blockAt(tx, ty);
  if (b && !b.mon) {
    if (it.k === 'hammer') return; // hammers don't hurt buildings
    meleeBlock(b, it, p, pz);
  }
}
function meleeBlock(b, it, p, z) {
  const sk = SK(z), dk = DK(z), floorKey = z ? 'c' : 'f';
  const part = b[dk] && !b[dk].open ? 'door' : b[sk] && b[sk].kind !== 'stairs' ? sk : b[floorKey] && !z ? floorKey : null; if (!part) return;
  if (part === 'door') { const dmg = b[dk].type === 'wood' ? it.dmg * 0.12 : 0; if (!dmg) return fx(b.x * T + 32, b.y * T + 32, 'clank'); hitDoor(b, dmg, p, false, dk); return; }
  const pc = b[part], mult = { twig: 1, wood: 0.12, stone: it.soft ? 0.025 * it.soft : 0, metal: 0, armored: 0 }[pc.tier];
  if (!mult) return fx(b.x * T + 32, b.y * T + 32, 'clank');
  hitPiece(b, part, it.dmg * mult, p);
}
function gather(p, n, it) {
  const inf = NODE_INFO[n.kind];
  if (n.kind === 'barrel') { n.left -= it.dmg; fx(n.x, n.y, 'hitn', 'barrel'); if (n.left <= 0) { const inv = rollLoot('barrel', 1, 4); for (const s of inv) if (s) give(p, s.id, s.q); delNode(n); respawnQueue.push({ kind: 'barrel', at: now() + 5 * 60000 }); fx(n.x, n.y, 'breakn', 'barrel'); } else updNode(n); return; }
  if (!inf.res) return;
  // Rust-style: trees and ore nodes have 1000 health; each tool does its own damage and gives its own yield per hit.
  const isTree = n.kind === 'tree', g = isTree ? it.tr : it.or;
  fx(n.x, n.y, 'hitn', n.kind);
  if (!g || !g[0]) return;
  const mult = isTree ? 1 : n.kind === 'metal' ? 0.65 : n.kind === 'sulfur' ? 0.55 : 1;
  const evx = gev && gev.kind === 'gather' ? 2 : 1;
  const y = Math.max(g[1] > 0 ? 1 : 0, Math.round(g[1] * GATHER_X * mult * evx * (0.95 + rnd() * 0.1)));
  n.left -= g[0];
  if (y > 0) { give(p, inf.res, y); p.lastGather = { id: inf.res, q: y, at: now() }; }
  if (n.left <= 0) {
    // bonus for finishing it off, like Rust's final hit
    if (isTree) give(p, 'wood', Math.round(g[1] * GATHER_X * 2.5)); else if (n.kind === 'metal') { give(p, 'hqm_ore', 2); give(p, 'metal_ore', Math.round(g[1] * 2)); } else if (n.kind === 'sulfur') give(p, 'sulfur_ore', Math.round(g[1] * 2)); else give(p, 'stone', Math.round(g[1] * 3));
    delNode(n); respawnQueue.push({ kind: n.kind, at: now() + (isTree ? 6 : 8) * 60000 }); fx(n.x, n.y, 'breakn', n.kind);
  } else updNode(n);
}
function hitPiece(b, part, dmg, by, boom) {
  const pc = b[part]; if (!pc) return;
  pc.hp -= dmg; pc.hitAt = now();
  const cx = b.x * T + T / 2, cy = b.y * T + T / 2;
  fx(cx, cy, 'hitb', pc.tier);
  if (boom) raidAlert(cx, cy, by);
  if (pc.hp <= 0) {
    fx(cx, cy, 'break', pc.tier);
    if (boom) raidPoint(by, b.owner);
    breakPart(b, part, null);
  } else updBlock(b);
}
function hitDoor(b, dmg, by, boom, dk) {
  dk = dk || 'door'; const door = b[dk]; if (!door) return;
  door.hp -= dmg; const cx = b.x * T + T / 2, cy = b.y * T + T / 2;
  fx(cx, cy, 'hitb', 'door');
  if (boom) raidAlert(cx, cy, by);
  if (door.hp <= 0) { if (boom) raidPoint(by, door.owner || b.owner); b[dk] = null; fx(cx, cy, 'break', 'metal'); }
  updBlock(b);
}
const alerted = new Map();
function raidAlert(x, y, by) {
  for (const d of tcsAt(x, y)) {
    if (now() - (alerted.get(d.id) || 0) < 60000) continue; alerted.set(d.id, now());
    for (const c of conns) if (d.auth.includes(c.cid) && (!by || by.cid !== c.cid)) send(c, { t: 'raid', x: Math.round(d.x), y: Math.round(d.y) });
  }
}
function damageDep(d, dmg, by) {
  const D = SF.DEPLOY[d.type]; if (!D.hp || d.fixed) return;
  d.hp -= dmg; fx(d.x, d.y, 'hitd', d.type);
  if (d.hp <= 0) {
    if (d.inv) { const items = d.inv.filter(Boolean); if (items.length && d.type !== 'stash') dropStash(d.x, d.y, items); }
    delDep(d); fx(d.x, d.y, 'break', 'wood');
  } else updDep(d);
}
function fireGun(c, p, h, it) {
  if ((h.a || 0) <= 0) { if (ammoTypes(it).some((x) => count(p, x))) startReload(p); else fx(p.x, p.y, 'dry'); return false; }
  h.a--; p.invDirty = true;
  const mz = 30;
  const ox = p.x + Math.cos(p.aim) * mz, oy = p.y + Math.sin(p.aim) * mz;
  const z = p.z || 0;
  if (it.rocket) { const RA = I[h.at || 'rocket']; projs.push({ kind: 'rocket', x: ox, y: oy, a: p.aim, sp: RA.speed, life: it.range / RA.speed, by: p, boom: RA.boom, z }); fx(ox, oy, 'shoot', 'launcher', p.id); return true; }
  const moving = p.moving ? 1.6 : 1;
  const pellets = it.pellets || 1, hits = [];
  for (let k = 0; k < pellets; k++) {
    const a = p.aim + (rnd() - 0.5) * 2 * it.spread * moving;
    const tr = traceShot(p, ox, oy, a, it.range, z);
    hits.push([Math.round(tr.x), Math.round(tr.y)]);
    if (tr.q) damagePlayer(tr.q, it.dmg, p, 'bullet');
    else if (tr.heli) damageHeli(it.dmg, p, tr.x, tr.y);
    else if (tr.veh) damageVeh(tr.veh, it.dmg * 0.5, p);
    else if (tr.brad) damageBradley(it.dmg * 0.25, p);
    else if (tr.n) damageNpc(tr.n, it.dmg, p);
    else if (tr.node && tr.node.kind === 'barrel') gather(p, tr.node, { dmg: it.dmg, gather: {} });
    else if (tr.dep) damageDep(tr.dep, it.dmg * 0.25, p);
    else if (tr.b && tr.b[SK(z)] && tr.b[SK(z)].tier === 'twig') hitPiece(tr.b, SK(z), it.dmg * 0.5, p);
  }
  fx(ox, oy, 'shoot', h.id, p.id, hits);
  return true;
}
function traceShot(shooter, ox, oy, a, range, z) {
  z = z || 0;
  const wall = rayCells(ox, oy, a, range, (tx, ty) => shotBlockAt(z, tx, ty));
  let maxD = wall === Infinity ? range : wall.d;
  const dx = Math.cos(a), dy = Math.sin(a);
  let best = null, bd = maxD;
  const test = (x, y, r, obj) => {
    const fx_ = x - ox, fy = y - oy, t = fx_ * dx + fy * dy; if (t < 0 || t > bd) return;
    const px = fx_ - t * dx, py = fy - t * dy; if (px * px + py * py > r * r) return;
    bd = t; best = obj;
  };
  for (const q of byPid.values()) if (q !== shooter && !q.dead && Math.abs(q.x - ox) < range && Math.abs(q.y - oy) < range) { if ((q.z || 0) !== z && !canReach({ x: ox, y: oy }, z, q, q.z)) continue; test(q.x, q.y, SF.PR + 2, { q }); }
  if (!z || !ceilingAt(ox, oy)) for (const n of npcs.values()) if (n !== shooter && Math.abs(n.x - ox) < range && Math.abs(n.y - oy) < range) test(n.x, n.y, SF.PR + 2, { n });
  for (const v of W.vehs) if (v.driver !== shooter.id && Math.abs(v.x - ox) < range && Math.abs(v.y - oy) < range && (!z || v.kind === 'mini')) test(v.x, v.y, SF.VEH[v.kind].r, { veh: v });
  if (bradley && shooter !== bradley && Math.abs(bradley.x - ox) < range + 60 && Math.abs(bradley.y - oy) < range + 60 && !z) test(bradley.x, bradley.y, 44, { brad: true });
  // the helicopter flies above the walls, so only the open sky counts
  if (heli && shooter !== heli && !ceilingAt(ox, oy)) { const save = bd; bd = range; const before = best; test(heli.x, heli.y, 46, { heli: true }); if (best === before) bd = save; }
  // solid nodes and deployables along the path
  const steps = Math.ceil(bd / 120);
  const seen = new Set();
  for (let i = 0; i <= steps; i++) {
    const sx = ox + dx * i * 120, sy = oy + dy * i * 120;
    for (const cc of circlesNear(sx, sy, 80, z)) { const key = cc.node ? 'n' + cc.node.id : 'd' + cc.dep.id; if (seen.has(key)) continue; seen.add(key); if (cc.node && (cc.node.kind === 'tree' || NODE_R[cc.node.kind])) test(cc.x, cc.y, cc.r, { node: cc.node }); else if (cc.dep) test(cc.x, cc.y, cc.r, { dep: cc.dep }); }
  }
  const out = best || {};
  if (!best && wall !== Infinity) out.b = blockAt(wall.tx, wall.ty);
  out.x = ox + dx * bd; out.y = oy + dy * bd;
  return out;
}
function throwIt(p, h, it) {
  const d = Math.min(it.boom === 'c4' ? 260 : 360, p.aimD || 200);
  projs.push({ kind: 'throw', item: h.id, x: p.x + Math.cos(p.aim) * 20, y: p.y + Math.sin(p.aim) * 20, a: p.aim, sp: 520, life: d / 520, by: p, boom: it.boom, fuse: it.fuse, dud: it.dud || 0, stick: it.stick, z: p.z || 0 });
  h.q--; if (h.q <= 0) p.belt[p.sel] = null; p.invDirty = true;
  fx(p.x, p.y, 'throw', h.id);
}
function explode(x, y, boom, by, z) {
  z = z || 0;
  const R = SF.RAID[boom]; fx(x, y, 'boom', boom);
  const tx = Math.floor(x / T), ty = Math.floor(y / T), sk = SK(z), dk = DK(z), fk = z ? 'c' : 'f';
  // main target: the piece the charge is on, or the nearest one (on the same floor)
  let main = blockAt(tx, ty), mainD = 0;
  if (!main || (!main[sk] && !main[dk])) {
    main = null; mainD = 1e9;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const b = blockAt(tx + ox, ty + oy); if (!b || (!b[sk] && !b[fk]) || b.mon) continue; const d = dist2(x, y, (b.x + 0.5) * T, (b.y + 0.5) * T) - (b[sk] ? 2000 : 0); if (d < mainD) { mainD = d; main = b; } }
  }
  const hitB = (b, mult) => {
    if (b.mon) return;
    if (b[dk] && !b[dk].open) { hitDoor(b, SF.raidDamage(boom, 'd_' + b[dk].type, SF.DOOR[b[dk].type].hp) * mult, by, true, dk); return; }
    const part = b[sk] ? sk : b[fk] ? fk : null; if (!part) return;
    const pc = b[part]; hitPiece(b, part, SF.raidDamage(boom, pc.tier, SF.TIER[pc.tier].hp) * mult, by, true);
  };
  if (main && dist2(x, y, (main.x + 0.5) * T, (main.y + 0.5) * T) < (R.radius + 40) * (R.radius + 40)) hitB(main, 1);
  for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
    const b = blockAt(tx + ox, ty + oy); if (!b || b === main) continue;
    if (dist2(x, y, (b.x + 0.5) * T, (b.y + 0.5) * T) < R.radius * R.radius) hitB(b, 0.2);
  }
  for (const d of [...W.deps.values()]) if ((d.z || 0) === z && dist2(d.x, d.y, x, y) < R.radius * R.radius) damageDep(d, R.dep, by);
  for (const q of byPid.values()) { if (q.dead || (q.z || 0) !== z) continue; const d = Math.sqrt(dist2(q.x, q.y, x, y)); if (d < R.radius && los(x, y, q.x, q.y, z)) damagePlayer(q, R.player * Math.min(1, 1.15 - d / R.radius), by, 'boom'); }
  if (!z) for (const n of [...npcs.values()]) { const d = Math.sqrt(dist2(n.x, n.y, x, y)); if (d < R.radius) damageNpc(n, R.player * Math.min(1, 1.15 - d / R.radius), by); }
  if (heli && dist2(heli.x, heli.y, x, y) < (R.radius + 50) ** 2) damageHeli(R.player * 2, by, x, y);
  for (const v of [...W.vehs]) if (dist2(v.x, v.y, x, y) < (R.radius + 30) ** 2) damageVeh(v, R.player * 1.5, by);
  if (bradley && by !== bradley && dist2(bradley.x, bradley.y, x, y) < (R.radius + 50) ** 2) damageBradley(R.player * 3, by);
}
function tickProjs(dt, t) {
  const keep = [];
  for (const pr of projs) {
    if (pr.kind === 'throw' && pr.landed) {
      pr.fuse -= dt;
      if (pr.fuse <= 0) {
        if (pr.dud && rnd() < pr.dud && !pr.duded) { pr.duded = true; pr.fuse = 3.5; fx(pr.x, pr.y, 'dud'); keep.push(pr); continue; }
        explode(pr.x, pr.y, pr.boom, pr.by, pr.z); continue;
      }
      keep.push(pr); continue;
    }
    const sp = pr.sp * dt, nx = pr.x + Math.cos(pr.a) * sp, ny = pr.y + Math.sin(pr.a) * sp;
    pr.life -= dt;
    const hitWall = pr.air ? Infinity : rayCells(pr.x, pr.y, pr.a, sp, (tx, ty) => solidAt(pr.z || 0, tx, ty));
    let hit = hitWall !== Infinity ? hitWall : null;
    if (pr.kind === 'rocket' || pr.kind === 'arrow') {
      let victim = null;
      for (const q of byPid.values()) if (q !== pr.by && !q.dead && (q.z || 0) === (pr.z || 0) && dist2(q.x, q.y, nx, ny) < (SF.PR + 4) * (SF.PR + 4)) victim = { q };
      if (!pr.z) for (const n of npcs.values()) if (dist2(n.x, n.y, nx, ny) < (SF.PR + 4) * (SF.PR + 4)) victim = { n };
      if (heli && pr.by !== heli && dist2(heli.x, heli.y, nx, ny) < 46 * 46) victim = { heli: true };
      if (!victim && !pr.air) for (const cc of circlesNear(nx, ny, 4, pr.z || 0)) victim = cc.node ? { node: cc.node } : { dep: cc.dep };
      if (pr.air && pr.life > 0 && !victim) { pr.x = nx; pr.y = ny; keep.push(pr); continue; }
      if (hit || victim || pr.life <= 0 || SF.ground(map, Math.floor(nx / T), Math.floor(ny / T)) < 0) {
        const ex = hit ? pr.x + Math.cos(pr.a) * Math.max(0, hit.d - 4) : nx, ey = hit ? pr.y + Math.sin(pr.a) * Math.max(0, hit.d - 4) : ny;
        if (pr.kind === 'rocket') { if (victim && victim.heli) damageHeli(400, pr.by, ex, ey); explode(ex, ey, pr.boom || 'rocket', pr.by, pr.z); }
        else { if (victim && victim.q) damagePlayer(victim.q, pr.dmg, pr.by, 'arrow'); else if (victim && victim.heli) damageHeli(pr.dmg, pr.by, nx, ny); else if (victim && victim.n) damageNpc(victim.n, pr.dmg, pr.by); fx(ex, ey, 'arrowhit'); if (!victim && rnd() < 0.6) dropStash(ex, ey, [{ id: 'arrow', q: 1 }]); }
        continue;
      }
      pr.x = nx; pr.y = ny; keep.push(pr); continue;
    }
    // thrown explosives
    if (hit) { const d = Math.max(0, hit.d - 6); pr.x += Math.cos(pr.a) * d; pr.y += Math.sin(pr.a) * d; pr.landed = true; pr.stuck = !!pr.stick; keep.push(pr); continue; }
    pr.x = nx; pr.y = ny; if (pr.life <= 0) pr.landed = true;
    keep.push(pr);
  }
  projs = keep;
  void t;
}

// ---------------- NPCs: wildlife, ferals, scientists ----------------
const MOB_KINDS = ['feral', 'scientist', 'chicken', 'boar', 'wolf'];
const NPC = SF.MOBS;
let npcSeq = 1;
let inland = null; // distance (in tiles) from the nearest water, so beaches stay safe for new players
function computeInland() {
  inland = new Uint16Array(N * N).fill(9999); const q = [];
  for (let i = 0; i < N * N; i++) if (map.g[i] <= SF.G.SHALLOW) { inland[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N, y = (i / N) | 0, d = inland[i] + 1; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const j = ny * N + nx; if (inland[j] > d) { inland[j] = d; q.push(j); } } }
}
const inlandAt = (x, y) => inland ? inland[clamp(Math.floor(y / T), 0, N - 1) * N + clamp(Math.floor(x / T), 0, N - 1)] : 99;
function mobSpot(minInland) {
  for (let k = 0; k < 30; k++) {
    const sp = wildSpot([SF.G.FOREST, SF.G.GRASS, SF.G.FOREST], true); if (!sp) continue;
    if (inlandAt(sp.x, sp.y) < minInland) continue;
    if ([...byPid.values()].some((q) => !q.dead && !q.sleep && dist2(q.x, q.y, sp.x, sp.y) < 1000 * 1000)) continue;
    return sp;
  }
  return null;
}
function addMob(kind, x, y, extra) { const n = Object.assign({ id: -(npcSeq++), kind, x, y, hp: NPC[kind].hp, aim: rnd() * 6.28, home: { x, y }, next: 0 }, extra || {}); npcs.set(n.id, n); return n; }
function spawnNpcs(t) {
  const night = isNight(t), count = {};
  for (const n of npcs.values()) count[n.kind] = (count[n.kind] || 0) + 1;
  // ferals live deep inland; more come out at night
  const K = SF.SCALE, want = { feral: Math.round((night ? 150 : 70) * K), chicken: Math.round(150 * K), boar: Math.round(110 * K), wolf: Math.round((night ? 60 : 0) * K) };
  const minIn = { feral: 14, chicken: 3, boar: 5, wolf: 10 };
  for (const k in want) if ((count[k] || 0) < want[k]) { const sp = mobSpot(minIn[k]); if (sp) addMob(k, sp.x, sp.y); }
  // wolves go home at dawn
  if (!night) for (const [id, n] of npcs) if (n.kind === 'wolf' && !n.target && rnd() < 0.2) npcs.delete(id);
  for (const m of map.mons) {
    const want2 = m.kind === 'scrapyard' ? 6 : m.kind === 'yard2' ? 4 : m.kind === 'market' ? 2 : m.kind === 'launch' ? 9 : m.kind === 'outpost' ? 0 : 1;
    const have = [...npcs.values()].filter((n) => n.kind === 'scientist' && n.mon === m).length;
    if (have < want2 && (!m.nextSci || m.nextSci < t)) {
      m.nextSci = t + 60000;
      for (let k = 0; k < 20; k++) {
        const x = (m.x + 2 + rnd() * (m.w - 4)) * T, y = (m.y + 2 + rnd() * (m.h - 4)) * T;
        if (cellSolid(Math.floor(x / T), Math.floor(y / T)) || circlesNear(x, y, 20).length) continue;
        addMob('scientist', x, y, { mon: m }); break;
      }
    }
  }
}
function hitmark(by, x, y, d, kill, name) { if (d <= 0) return; for (const c of conns) if (c.p === by) { send(c, { t: 'hm', x: Math.round(x), y: Math.round(y), d: Math.max(1, Math.round(d)), k: kill || 0, n: kill ? name : undefined }); return; } }
function damageNpc(n, dmg, by) {
  if (by && by.cid) hitmark(by, n.x, n.y, Math.min(dmg, Math.max(0, n.hp)), n.hp - dmg <= 0 ? 1 : 0, n.kind === 'scientist' ? 'a scientist' : 'a ' + n.kind);
  n.hp -= dmg; n.hurtAt = now();
  if (by && by.cid) { n.target = by; n.angry = now() + 20000; }
  fx(n.x, n.y, 'hit', n.kind === 'chicken' || n.kind === 'boar' || n.kind === 'wolf' ? 'animal' : 'npc');
  if (n.hp <= 0) {
    npcs.delete(n.id);
    const inv = rollLoot(NPC[n.kind].loot, n.kind === 'chicken' ? 2 : 3, 6).filter(Boolean); if (inv.length) dropStash(n.x, n.y, inv);
    fx(n.x, n.y, 'die');
  }
}
const protectedFrom = (q, t) => q.dead || q.sleep || (q.safeUntil && q.safeUntil > t) || inSafe(q) || (q.veh && (vehById(q.veh) || {}).kind === 'mini');
function spawnNpcAt(kind, x, y) { const S = NPC[kind]; const n = { id: newId(), kind, x, y, hp: S.hp, aim: 0, home: { x, y }, next: 0 }; npcs.set(n.id, n); return n; }
function tickNpcs(dt, t) {
  const night = isNight(t);
  const awake = [...byPid.values()].filter((q) => !q.dead && !q.sleep);
  for (const n of npcs.values()) {
    if (!n.target && !awake.some((q) => Math.abs(q.x - n.x) < 2600 && Math.abs(q.y - n.y) < 2600)) { n.moving = false; continue; }
    const S = NPC[n.kind];
    let mx = 0, my = 0, speed = S.sp * 0.45;
    // who are we after?
    if (n.target && (protectedFrom(n.target, t) || dist2(n.x, n.y, n.target.x, n.target.y) > 1400 * 1400)) n.target = null;
    if (S.flee) { // chickens run from anyone close
      let near = null, bd = 220 * 220; for (const q of byPid.values()) { if (q.dead || q.sleep) continue; const d = dist2(n.x, n.y, q.x, q.y); if (d < bd) { bd = d; near = q; } }
      if (near || (n.angry && n.angry > t && n.target)) { const q = near || n.target; const a = Math.atan2(n.y - q.y, n.x - q.x); mx = Math.cos(a); my = Math.sin(a); speed = S.sp; n.aim = a; }
    } else {
      if (!n.target) {
        let aggro = S.aggro || 0; if (n.kind === 'feral' && night) aggro = S.nightAggro; if (n.kind === 'wolf' && !night) aggro = 0;
        if (aggro) { let bd = aggro * aggro; for (const q of byPid.values()) { if (protectedFrom(q, t)) continue; const d = dist2(n.x, n.y, q.x, q.y); if (d < bd && los(n.x, n.y, q.x, q.y)) { bd = d; n.target = q; } } }
      }
      if (S.defend && n.target && !(n.angry > t)) n.target = null; // boars only fight back
      if (n.target) {
        const q = n.target, d = Math.sqrt(dist2(n.x, n.y, q.x, q.y)); n.aim = Math.atan2(q.y - n.y, q.x - n.x);
        if (n.kind === 'scientist') {
          if (d > S.range * 0.7) { mx = Math.cos(n.aim); my = Math.sin(n.aim); speed = S.sp; }
          else if (d < 220) { mx = -Math.cos(n.aim); my = -Math.sin(n.aim); speed = S.sp; }
          if (t > n.next && d < S.range && los(n.x, n.y, q.x, q.y)) {
            n.burst = (n.burst || 0) + 1; n.next = t + (n.burst % 4 === 0 ? 1400 : 160);
            const a = n.aim + (rnd() - 0.5) * 0.16, tr = traceShot(n, n.x + Math.cos(n.aim) * 28, n.y + Math.sin(n.aim) * 28, a, S.range);
            if (tr.q) damagePlayer(tr.q, S.dmg, n, 'bullet');
            fx(n.x + Math.cos(n.aim) * 28, n.y + Math.sin(n.aim) * 28, 'shoot', 'rifle', n.id, [[Math.round(tr.x), Math.round(tr.y)]]);
          }
          if (n.mon && dist2(n.x, n.y, n.home.x, n.home.y) > (12 * T) ** 2) { const a2 = Math.atan2(n.home.y - n.y, n.home.x - n.x); mx = Math.cos(a2); my = Math.sin(a2); }
        } else {
          if (d > S.reach) { mx = Math.cos(n.aim); my = Math.sin(n.aim); speed = S.sp; }
          else if (t > n.next) { n.next = t + 1000; damagePlayer(q, S.dmg, n, 'melee'); fx(n.x, n.y, 'swing', n.id); }
          // ferals give up if you sprint away far enough, or wander out of their woods
          if (d > 700 || (n.kind === 'feral' && dist2(n.x, n.y, n.home.x, n.home.y) > 1500 * 1500)) n.target = null;
        }
      }
    }
    if (!mx && !my) { // wander
      if (!n.wp || t > n.wpT) { n.wp = { x: n.home.x + (rnd() - 0.5) * 600, y: n.home.y + (rnd() - 0.5) * 600 }; n.wpT = t + 4000 + rnd() * 7000; }
      const dx = n.wp.x - n.x, dy = n.wp.y - n.y; if (dx * dx + dy * dy > 400) { const l = Math.hypot(dx, dy); mx = dx / l; my = dy / l; n.aim = Math.atan2(dy, dx); speed = S.sp * 0.35; }
    }
    if (n.ship) { mx = my = 0; }
    if (mx || my) {
      const np = SF.move(PHYS, n.x, n.y, mx, my, false, dt * (speed / SF.WALK));
      const g = SF.ground(map, Math.floor(np.x / T), Math.floor(np.y / T));
      if (g > SF.G.SHALLOW && (n.kind === 'scientist' || g < SF.G.ROAD)) { n.x = np.x; n.y = np.y; n.moving = true; } else { n.wp = null; n.moving = false; }
    } else n.moving = false;
  }
}


// ---------------- base defence: auto turrets, shotgun traps, landmines ----------------
// A defence ignores its owner, their team, and anyone authorized on a Tool Cupboard that covers it.
function friendly(d, q) {
  if (!q || !q.cid) return false;
  if (q.cid === d.owner) return true;
  const o = W.players.get(d.owner); if (o && o.team && q.team === o.team) return true;
  return tcsAt(d.x, d.y).some((tc) => tc.auth.includes(q.cid));
}
function ammoIn(d, ids) { for (const id of ids) { const i = d.inv.findIndex((s) => s && s.id === id); if (i >= 0) return i; } return -1; }
function useAmmo(d, i) { const s = d.inv[i]; s.q--; if (s.q <= 0) d.inv[i] = null; for (const c of conns) if (c.open === d.id) sendOpen(c); }
function tickDefences(t) {
  for (const d of W.deps.values()) {
    if (d.type !== 'turret' && d.type !== 'gtrap' && d.type !== 'mine') continue;
    const z = d.z || 0;
    if (d.type === 'mine') {
      for (const q of byPid.values()) { if (q.dead || (q.z || 0) !== z || friendly(d, q)) continue; if (dist2(q.x, q.y, d.x, d.y) < 26 * 26) { fx(d.x, d.y, 'boom', 'beancan'); damagePlayer(q, 75, W.players.get(d.owner) || null, 'boom'); q.bleed = t + 30000; delDep(d); break; } }
      if (W.deps.has(d.id) && !z) for (const n of npcs.values()) if (dist2(n.x, n.y, d.x, d.y) < 26 * 26) { fx(d.x, d.y, 'boom', 'beancan'); damageNpc(n, 120, null); delDep(d); break; }
      continue;
    }
    if (d.type === 'turret' && !d.on) continue;
    if (t < (d.next || 0)) continue;
    const range = d.type === 'turret' ? 460 : 175, arc = d.type === 'turret' ? Math.PI : 0.9;
    // find a target: hostile players first, then aggressive animals and ferals
    let tgt = null, td = range * range;
    const look = (x, y, obj) => { const dd = dist2(d.x, d.y, x, y); if (dd > td) return; let da = Math.atan2(y - d.y, x - d.x) - d.rot; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > arc) return; if (!los(d.x, d.y, x, y, z)) return; td = dd; tgt = obj; };
    for (const q of byPid.values()) if (!q.dead && !q.sleep && (q.z || 0) === z && !friendly(d, q)) look(q.x, q.y, { q });
    if (!tgt && !z) for (const n of npcs.values()) if (n.kind === 'feral' || n.kind === 'wolf' || n.kind === 'scientist') look(n.x, n.y, { n });
    if (!tgt) { d.next = t + 250; continue; }
    const tx = tgt.q ? tgt.q.x : tgt.n.x, ty = tgt.q ? tgt.q.y : tgt.n.y, a = Math.atan2(ty - d.y, tx - d.x);
    if (d.type === 'turret') {
      const ai = ammoIn(d, ['rifle_ammo', 'pistol_ammo']); if (ai < 0) { d.next = t + 1000; continue; }
      const dmg = d.inv[ai].id === 'rifle_ammo' ? 16 : 12; useAmmo(d, ai);
      d.next = t + 130;
      const tr = traceShot(d, d.x + Math.cos(a) * 24, d.y + Math.sin(a) * 24, a + (rnd() - 0.5) * 0.07, range, z);
      if (tr.q) damagePlayer(tr.q, dmg, W.players.get(d.owner) || null, 'bullet'); else if (tr.n) damageNpc(tr.n, dmg, null);
      fx(d.x + Math.cos(a) * 24, d.y + Math.sin(a) * 24, 'shoot', 'rifle', 'd' + d.id, [[Math.round(tr.x), Math.round(tr.y)]]);
    } else {
      const ai = ammoIn(d, ['shell']); if (ai < 0) { d.next = t + 1000; continue; }
      useAmmo(d, ai); d.next = t + 1200;
      const hits = [];
      for (let k = 0; k < 8; k++) { const tr = traceShot(d, d.x + Math.cos(a) * 18, d.y + Math.sin(a) * 18, a + (rnd() - 0.5) * 0.35, range, z); hits.push([Math.round(tr.x), Math.round(tr.y)]); if (tr.q) damagePlayer(tr.q, 13, W.players.get(d.owner) || null, 'bullet'); else if (tr.n) damageNpc(tr.n, 13, null); }
      fx(d.x + Math.cos(a) * 18, d.y + Math.sin(a) * 18, 'shoot', 'shotgun', 'd' + d.id, hits);
    }
  }
}

// ---------------- events: cargo plane airdrops and the patrol helicopter ----------------
let plane = null, heli = null, nextDrop = 0, nextHeli = 0;
const VIS = () => [CARGO_OUT(), bradley && ['bradley', Math.round(bradley.x), Math.round(bradley.y), Math.round(bradley.a * 100) / 100, Math.round(bradley.hp / bradley.max * 100), Math.round(bradley.tur * 100) / 100], plane && ['plane', Math.round(plane.x), Math.round(plane.y), Math.round(plane.a * 100) / 100], heli && ['heli', Math.round(heli.x), Math.round(heli.y), Math.round(heli.a * 100) / 100, Math.round(heli.hp / heli.max * 100), Math.round(heli.rot * 100) / 100]].filter(Boolean);
function landSpot() { for (let k = 0; k < 400; k++) { const tx = 20 + Math.floor(rnd() * (N - 40)), ty = 20 + Math.floor(rnd() * (N - 40)), g = SF.ground(map, tx, ty); if (g >= SF.G.SAND && g <= SF.G.ROCKY && !blockAt(tx, ty)) return { x: tx * T + 32, y: ty * T + 32 }; } return { x: SF.WORLD / 2, y: SF.WORLD / 2 }; }
function startAirdrop(at) {
  const drop = at || landSpot(), a = rnd() * Math.PI * 2, L = SF.WORLD * 0.75;
  plane = { x: drop.x - Math.cos(a) * L, y: drop.y - Math.sin(a) * L, a, drop, dropped: false, sp: 900 };
  sysChat('✈ A cargo plane is flying in with a supply drop!');
  for (const c of conns) send(c, { t: 'evt', kind: 'drop', x: Math.round(drop.x), y: Math.round(drop.y) });
}
function tickPlane(dt) {
  if (!plane) return;
  plane.x += Math.cos(plane.a) * plane.sp * dt; plane.y += Math.sin(plane.a) * plane.sp * dt;
  if (!plane.dropped && dist2(plane.x, plane.y, plane.drop.x, plane.drop.y) < 120 * 120) {
    plane.dropped = true;
    const n = { id: newId(), kind: 'airdrop', x: plane.drop.x, y: plane.drop.y, left: 1, max: 1, v: 0, inv: rollLoot('airdrop', 6, 18), born: now() };
    addNode(n); respawnQueue.push({ kind: '_expire', id: n.id, at: now() + 20 * 60000 });
    fx(n.x, n.y, 'airdrop');
  }
  if (plane.x < -3000 || plane.y < -3000 || plane.x > SF.WORLD + 3000 || plane.y > SF.WORLD + 3000) plane = null;
}
function geared(q) { return [...q.belt, ...q.main, ...q.wear].some((s) => s && I[s.id] && ((I[s.id].k === 'gun') || (I[s.id].prot || 0) >= 0.16)); }
function startHeli() {
  const a = rnd() * Math.PI * 2;
  heli = { x: SF.WORLD / 2 - Math.cos(a) * SF.WORLD * 0.6, y: SF.WORLD / 2 - Math.sin(a) * SF.WORLD * 0.6, a, hp: 3000, max: 3000, rot: 0, target: null, wp: landSpot(), until: now() + 18 * 60000, nextGun: 0, nextRocket: 0, kind: 'heli', nick: 'the Patrol Helicopter' };
  sysChat('🚁 The Patrol Helicopter is in the air. It hunts anyone carrying guns or armor.');
}
function damageHeli(dmg, by, x, y) {
  if (!heli) return;
  heli.hp -= dmg; fx(x || heli.x, y || heli.y, 'hit', 'heli');
  if (by && by.cid && !heli.target) heli.target = by;
  if (heli.hp <= 0) {
    const hx = heli.x, hy = heli.y; heli = null;
    fx(hx, hy, 'boom', 'c4'); fx(hx + 40, hy - 30, 'boom', 'rocket');
    sysChat('🔥 The Patrol Helicopter was shot down' + (by && by.nick ? ' by ' + by.nick : '') + '! Its crates are up for grabs.');
    for (let k = 0; k < 3; k++) { const ang = k * 2.1, x2 = hx + Math.cos(ang) * 70, y2 = hy + Math.sin(ang) * 70; if (SF.ground(map, Math.floor(x2 / T), Math.floor(y2 / T)) <= SF.G.SHALLOW) continue; const n = { id: newId(), kind: 'helicrate', x: x2, y: y2, left: 1, max: 1, v: 0, inv: rollLoot('heli', 5, 12), born: now() }; addNode(n); respawnQueue.push({ kind: '_expire', id: n.id, at: now() + 20 * 60000 }); }
    for (const c of conns) send(c, { t: 'evt', kind: 'heli', x: Math.round(hx), y: Math.round(hy) });
  }
}
function tickHeli(dt, t) {
  if (!heli) return;
  const H = heli;
  if (t > H.until && !H.leaving) { H.leaving = true; H.target = null; H.wp = { x: H.x + Math.cos(H.a) * SF.WORLD, y: H.y + Math.sin(H.a) * SF.WORLD }; sysChat('The Patrol Helicopter is leaving the island.'); }
  if (H.leaving && (H.x < -2000 || H.y < -2000 || H.x > SF.WORLD + 2000 || H.y > SF.WORLD + 2000)) { heli = null; return; }
  if (!H.leaving) {
    if (H.target && (H.target.dead || H.target.sleep || dist2(H.x, H.y, H.target.x, H.target.y) > 2600 * 2600 || !geared(H.target))) H.target = null;
    if (!H.target && t > (H.scanAt || 0)) { H.scanAt = t + 2000; let bd = 2200 * 2200; for (const q of byPid.values()) { if (q.dead || q.sleep || !geared(q)) continue; const d = dist2(q.x, q.y, H.x, H.y); if (d < bd) { bd = d; H.target = q; } } }
  }
  let gx, gy;
  if (H.target) { // circle the target and shoot
    H.orbit = (H.orbit || 0) + dt * 0.5;
    gx = H.target.x + Math.cos(H.orbit) * 320; gy = H.target.y + Math.sin(H.orbit) * 320;
    const q = H.target, d = Math.sqrt(dist2(q.x, q.y, H.x, H.y)), aim = Math.atan2(q.y - H.y, q.x - H.x);
    H.rot = aim;
    const open = !ceilingAt(q.x, q.y);
    if (open && d < 700 && t > H.nextGun) {
      H.burst = (H.burst || 0) + 1; H.nextGun = t + (H.burst % 12 === 0 ? 2500 : 110);
      const a = aim + (rnd() - 0.5) * 0.12, tr = traceShot(H, H.x + Math.cos(aim) * 40, H.y + Math.sin(aim) * 40, a, 800, 0);
      if (tr.q) damagePlayer(tr.q, 6, H, 'bullet');
      fx(H.x + Math.cos(aim) * 40, H.y + Math.sin(aim) * 40, 'shoot', 'rifle', 'heli', [[Math.round(tr.x), Math.round(tr.y)]]);
    }
    if (d < 800 && t > H.nextRocket) { H.nextRocket = t + 7000; for (let k = 0; k < 3; k++) projs.push({ kind: 'rocket', x: H.x, y: H.y, a: aim + (k - 1) * 0.08, sp: 700, life: (d + 60) / 700, by: H, boom: 'beancan', air: true, z: 0 }); fx(H.x, H.y, 'shoot', 'launcher', 'heli'); }
  } else {
    if (!H.wp || dist2(H.x, H.y, H.wp.x, H.wp.y) < 200 * 200) H.wp = landSpot();
    gx = H.wp.x; gy = H.wp.y; H.rot = H.a;
  }
  const want = Math.atan2(gy - H.y, gx - H.x); let da = Math.atan2(Math.sin(want - H.a), Math.cos(want - H.a));
  H.a += clamp(da, -1.6 * dt, 1.6 * dt);
  const sp = H.target ? 260 : 420; H.x += Math.cos(H.a) * sp * dt; H.y += Math.sin(H.a) * sp * dt;
}
function tickEvents(t) {
  const online = [...conns].filter((c) => !c.p.dead).length;
  if (!nextDrop) nextDrop = t + 20 * 60000; if (!nextHeli) nextHeli = t + 50 * 60000;
  if (online && t > nextDrop && !plane) { startAirdrop(); nextDrop = t + (35 + rnd() * 20) * 60000; }
  if (online >= 1 && t > nextHeli && !heli) { startHeli(); nextHeli = t + (75 + rnd() * 30) * 60000; }
  if (!nextCargo) nextCargo = t + 40 * 60000;
  if (online >= 1 && t > nextCargo && !cargo) { startCargo(); nextCargo = t + (110 + rnd() * 40) * 60000; }
}

// ---------------- time, upkeep, decay ----------------
function dayFrac(t) { return (((t - W.t0) % SF.DAY_LEN) + SF.DAY_LEN) % SF.DAY_LEN / SF.DAY_LEN; }
function isNight(t) { return dayFrac(t) > SF.NIGHT_FROM; }
function blocksIn(d) { const out = []; const r = SF.PRIV; const cx = Math.floor(d.x / T), cy = Math.floor(d.y / T); for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) { const b = blockAt(x, y); if (b && !b.mon) out.push(b); } return out; }
function upkeepOf(d) {
  const cost = {};
  for (const b of blocksIn(d)) for (const pc of [b.f, b.s, b.c, b.u]) if (pc) { const u = SF.UPKEEP[pc.tier]; for (const k in u) cost[k] = (cost[k] || 0) + u[k]; }
  for (const k in cost) cost[k] = Math.ceil(cost[k]);
  return cost;
}
function upkeepHours(d) {
  const cost = upkeepOf(d); let h = Infinity;
  for (const k in cost) { if (!cost[k]) continue; const have = d.inv.reduce((a, s) => a + (s && s.id === k ? s.q : 0), 0); h = Math.min(h, have / cost[k]); }
  return h === Infinity ? 999 : Math.floor(h * 10) / 10;
}
function payUpkeep(d, frac) {
  const cost = upkeepOf(d); let ok = true;
  for (const k in cost) {
    let need = cost[k] * frac; d.upk = d.upk || {}; d.upk[k] = (d.upk[k] || 0) + need; need = Math.floor(d.upk[k]); d.upk[k] -= need;
    for (let i = 0; i < d.inv.length && need > 0; i++) { const s = d.inv[i]; if (s && s.id === k) { const a = Math.min(need, s.q); s.q -= a; need -= a; if (s.q <= 0) d.inv[i] = null; } }
    if (need > 0) ok = false;
  }
  return ok;
}
let lastUpkeep = Date.now();
function tickUpkeep(t) {
  if (t - lastUpkeep < 10 * 60000) return; lastUpkeep = t;
  const covered = new Set();
  for (const d of W.deps.values()) if (d.type === 'tc') { const ok = payUpkeep(d, 1 / 6); if (ok) for (const b of blocksIn(d)) covered.add(b); }
  for (const b of [...W.blocks.values()]) {
    if (b.mon || covered.has(b)) continue;
    for (const part of ['u', 'c', 's', 'f']) { const pc = b[part]; if (!pc) continue; const max = SF.TIER[pc.tier].hp; const hours = { twig: 1, wood: 3, stone: 5, metal: 8, armored: 12 }[pc.tier] || 4; pc.hp -= max / (hours * 6); if (pc.hp <= 0) { breakPart(b, part, null); if (part === 'f') break; } }
    if (W.blocks.has(SF.cellKey(b.x, b.y))) updBlock(b);
  }
}

// ---------------- the tick ----------------
let lastTick = now(), tickN = 0;
let tickCost = 0;
export function scrapfallTickMs() { return Math.round(tickCost * 10) / 10; }
function tick() {
  if (!W) return;
  const _t0 = performance.now(); try { tickInner(); } finally { tickCost = tickCost * 0.95 + (performance.now() - _t0) * 0.05; }
}
function tickInner() {
  const t = now(), dt = Math.min(0.1, (t - lastTick) / 1000); lastTick = t; tickN++;
  // players
  for (const c of conns) {
    const p = c.p;
    if (p.dead) { c.inputs = []; continue; }
    let budget = dt * 1.35 + 0.02; const ins = c.inputs; c.inputs = [];
    let moved = false;
    for (const inp of ins) {
      if (budget <= 0) break; const d = Math.min(inp.dt, budget); budget -= d;
      const run = inp.run && !c.fire;
      let mx = inp.mx, my = inp.my;
      const v = p.veh && vehById(p.veh);
      if (v && SF.VEH[v.kind].fuel && (mx || my) && !count(p, 'lgf')) { mx = my = 0; if (!c.fuelWarn || now() - c.fuelWarn > 4000) { c.fuelWarn = now(); toast(c, 'Out of Low Grade Fuel.'); } }
      const np = SF.move(physOf(p.z), p.x, p.y, mx, my, run, d, v ? { veh: v.kind } : { mul: SF.speedMul(p.wear) });
      if (v && v.kind === 'horse' && (mx || my)) v.gait = (v.gait || 0) + d; p.x = np.x; p.y = np.y; c.ack = inp.s; if (mx || my) moved = true;
      if (v) { v.x = p.x; v.y = p.y; if (mx || my) { v.a = Math.atan2(my, mx); v.burn += d * 1000; if (SF.VEH[v.kind].fuel && v.burn >= SF.VEH[v.kind].fuel) { v.burn -= SF.VEH[v.kind].fuel; take(p, 'lgf', 1); p.invDirty = true; } } }
    }
    p.moving = moved;
    if (p.veh && !vehById(p.veh)) p.veh = 0;
    if (p.z && !p.veh && !upWalk(blockAt(Math.floor(p.x / T), Math.floor(p.y / T)))) fall(p);
    // radiation at the Launch Site: a Hazmat Suit keeps it out
    const radM = !p.veh && SF.monAt(map, p.x, p.y, 'launch');
    p.rad = radM ? (p.wear.some((s2) => s2 && I[s2.id].rad) ? 1 : 2) : 0;
    if (p.rad === 2 && !p.god) { p.hp -= dt * 3; p.hurtAt = now(); }
    // actions
    const h = held(p), it = h ? I[h.id] : null;
    if (p.reloadAt && t >= p.reloadAt) finishReload(p);
    if (c.fire && it && (p.veh || (inSafe(p) && it.k !== 'med' && it.k !== 'food' && it.k !== 'tool' && it.k !== 'hammer'))) {
      if (!p.veh && (!c.safeWarn || t - c.safeWarn > 4000)) { c.safeWarn = t; toast(c, 'Weapons stay holstered inside the Outpost.'); }
    } else if (c.fire && it && t >= (p.nextAtk || 0) && !p.reloadAt) {
      const auto = it.auto || it.k === 'tool' || it.k === 'melee' || it.k === 'hammer';
      if (auto || !c.latch) {
        c.latch = true;
        if (it.k === 'tool' || it.k === 'melee' || it.k === 'hammer') { swing(p, it); p.nextAtk = t + it.rate * 1000; }
        else if (it.k === 'gun') { if (fireGun(c, p, h, it)) p.nextAtk = t + it.rate * 1000; else p.nextAtk = t + 300; }
        else if (it.k === 'bow') { if (count(p, 'arrow') > 0) { take(p, 'arrow', 1); projs.push({ kind: 'arrow', z: p.z || 0, x: p.x + Math.cos(p.aim) * 24, y: p.y + Math.sin(p.aim) * 24, a: p.aim + (rnd() - 0.5) * it.spread, sp: it.speed, life: it.range / it.speed, by: p, dmg: it.dmg }); fx(p.x, p.y, 'shoot', 'bow', p.id); p.nextAtk = t + it.rate * 1000; } else { fx(p.x, p.y, 'dry'); p.nextAtk = t + 500; } }
        else if (it.k === 'throw') { throwIt(p, h, it); p.nextAtk = t + 900; }
        else if (it.k === 'med') { useMed(p, p.belt, p.sel); p.nextAtk = t + 1200; }
        else if (it.k === 'food') { eat(c, { a: 'b', i: p.sel }); p.nextAtk = t + 700; }
      }
    }
    if (!c.fire) c.latch = false;
    // health, food, bleeding, healing over time
    p.food = Math.max(0, p.food - dt * (100 / (55 * 60)) * (p.moving ? 1.3 : 1));
    if (p.food <= 0) p.hp -= dt * 0.6;
    else if (p.food > 55 && p.hp < 100 && t - (p.hurtAt || 0) > 8000) p.hp = Math.min(100, p.hp + dt * 0.12);
    if (p.bleed && p.bleed > t) p.hp -= dt * 0.9; else p.bleed = 0;
    if (p.medUntil && t < p.medUntil) p.hp = Math.min(100, p.hp + (p.medHeal / 4) * dt); else p.medUntil = 0;
    if (p.hp <= 0 && !p.dead) killPlayer(p, null);
    tickCraft(p, t);
    if (tickN % 10 === 0) subscribe(c);
    if (c.open != null) { const o = openObj(c); if (!o || dist2(o.x, o.y, p.x, p.y) > 170 * 170) closeContainer(c); }
  }
  // sleepers keep bleeding/starving slowly? Keep them as they were.
  tickProjs(dt, t);
  tickPlane(dt); tickHeli(dt, t); tickBradley(dt, t); tickCargo(dt, t);
  if (tickN % 4 === 0) tickAutoDoors();
  if (tickN % 20 === 0) tickPower(t);
  if (tickN % 10 === 0) tickGameEvent(t);
  if (tickN % 1200 === 0) measureBases();
  if (tickN % 2 === 0) tickDefences(t);
  if (tickN % 2 === 0) tickNpcs(dt * 2, t);
  if (tickN % 40 === 0) spawnNpcs(t);
  // furnaces, campfires, recyclers (once a second)
  if (tickN % SF.TICK === 0) tickMachines(t);
  if (tickN % (SF.TICK * 5) === 0) {
    for (let i = respawnQueue.length - 1; i >= 0; i--) { const r = respawnQueue[i]; if (r.at > t) continue; respawnQueue.splice(i, 1); if (r.kind === '_expire') { const n = W.nodes.get(r.id); if (n) delNode(n); continue; } if (r.x != null) { if (freeSpot(r.x, r.y, 26)) spawnNode(r.kind, r.x, r.y); } }
    populate(false);
    for (const d of [...W.deps.values()]) if (d.type === 'stash' && d.expires && d.expires < t) delDep(d);
    tickUpkeep(t);
    tickWipe(t);
    tickEvents(t);
    tickVehSpawns();
  }
  sendSnaps(t);
  fxq = [];
  for (const [ck, list] of pending) { const s = JSON.stringify({ t: 'u', k: ck, u: list }); for (const c of conns) if (c.subs.has(ck)) send(c, s); }
  pending.clear();
  if (t - lastSave > 60000 && (dirty || t - lastSave > 300000)) {
    lastSave = t; dirty = false; const buf = saveDisk();
    if (buf && t - lastKv > 20 * 60000) { lastKv = t; saveKv(buf); }
  }
}
function tickMachines(t) {
  for (const d of W.deps.values()) {
    if (!d.on || !d.inv) continue;
    if (d.type === 'furnace' || d.type === 'campfire') {
      d.burn = (d.burn || 0) + 1;
      const woodI = d.inv.findIndex((s) => s && s.id === 'wood');
      if (woodI < 0) { d.on = false; updDep(d); continue; }
      if (d.burn % (d.type === 'furnace' ? 2 : 6) === 0) { const s = d.inv[woodI]; s.q--; if (s.q <= 0) d.inv[woodI] = null; if (d.type === 'furnace' && rnd() < 0.75) addTo(d.inv, 'charcoal', 1); }
      { const mi = d.inv.findIndex((s) => s && s.id === 'raw_meat'); if (mi >= 0 && d.burn % 3 === 0 && addTo(d.inv, 'cooked_meat', 1) === 0) { const s = d.inv[mi]; s.q--; if (s.q <= 0) d.inv[mi] = null; } }
      if (d.type === 'furnace') {
        for (let k = 0; k < 2; k++) {
          const oi = d.inv.findIndex((s) => s && SF.SMELT[s.id]); if (oi < 0) break;
          const s = d.inv[oi], out = SF.SMELT[s.id];
          if (addTo(d.inv, out, 1) > 0) break;
          s.q--; if (s.q <= 0) d.inv[oi] = null;
        }
      }
      for (const c of conns) if (c.open === d.id) sendOpen(c);
    } else if (d.type === 'recycler') {
      d.burn = (d.burn || 0) + 1; if (d.burn % 4) continue;
      const ii = d.inv.slice(0, 6).findIndex((s) => s && (SF.RECIPE[s.id] || s.id === 'scrap'));
      if (ii < 0) { d.on = false; updDep(d); for (const c of conns) if (c.open === d.id) sendOpen(c); continue; }
      const s = d.inv[ii], r = SF.RECIPE[s.id];
      if (!r) continue;
      const out = d.inv.slice(6);
      let okAll = true; const outs = {};
      for (const k in r.cost) outs[k] = Math.floor(r.cost[k] / r.qty * 0.5);
      outs.scrap = (outs.scrap || 0) + Math.max(1, Math.floor(Object.values(r.cost).reduce((a, v) => a + v, 0) / r.qty / 60));
      for (const k in outs) if (outs[k] > 0 && addTo(out, k, outs[k]) > 0) okAll = false;
      for (let i = 0; i < 6; i++) d.inv[6 + i] = out[i];
      s.q--; if (s.q <= 0) d.inv[ii] = null;
      if (!okAll) d.on = false;
      for (const c of conns) if (c.open === d.id) sendOpen(c);
    }
  }
}
function sendSnaps(t) {
  const players = [...byPid.values()].filter((q) => !q.dead);
  const fxOut = fxq;
  const evt = (plane && !plane.dropped) || heli || cargo ? { drop: plane && !plane.dropped ? [Math.round(plane.drop.x), Math.round(plane.drop.y)] : null, heli: heli ? [Math.round(heli.x), Math.round(heli.y)] : null, cargo: cargo ? [Math.round(cargo.x), Math.round(cargo.y)] : null } : null;
  for (const c of conns) {
    const p = c.p, hh = held(p), V = hh && I[hh.id].scope ? 2500 : SF.VIEW;
    const pl = [];
    for (const q of players) {
      if (Math.abs(q.x - p.x) > V || Math.abs(q.y - p.y) > V) continue;
      if (q !== p && !(q.team && q.team === p.team) && !canReach(p, p.z, q, q.z) && !((q.z || 0) !== (p.z || 0) && Math.abs(q.x - p.x) < V)) continue;
      const h = held(q);
      const fl = (q.sleep ? 1 : 0) | (q.moving ? 2 : 0) | (q.reloadAt ? 4 : 0) | (q.team && q.team === p.team && q !== p ? 8 : 0) | (q.z ? 16 : 0) | (q.veh ? 32 : 0);
      pl.push([q.id, Math.round(q.x), Math.round(q.y), Math.round((q.aim || 0) * 100) / 100, fl, h ? h.id : 0]);
      if (!c.seenPlayers.has(q.id)) { c.seenPlayers.add(q.id); send(c, { t: 'pi', id: q.id, nick: q.nick, look: q.look || worldLook(q.cid) }); }
    }
    const np = [];
    for (const n of npcs.values()) if (Math.abs(n.x - p.x) < V && Math.abs(n.y - p.y) < V) np.push([n.id, Math.round(n.x), Math.round(n.y), Math.round(n.aim * 100) / 100, MOB_KINDS.indexOf(n.kind), n.moving ? 1 : 0, Math.round(n.hp / NPC[n.kind].hp * 100)]);
    const pr = [];
    for (const q of projs) if (Math.abs(q.x - p.x) < V && Math.abs(q.y - p.y) < V) pr.push([q.kind === 'throw' ? q.item : q.kind, Math.round(q.x), Math.round(q.y), Math.round(q.a * 100) / 100, q.landed ? 1 : 0, q.z || 0]);
    const ev = [];
    for (const e of fxOut) if (Math.abs(e[0] - p.x) < V + 400 && Math.abs(e[1] - p.y) < V + 400) ev.push([Math.round(e[0]), Math.round(e[1]), ...e[2]]);
    const o = { t: 's', n: t, a: c.ack || 0, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, lv: p.z || 0, p: pl, z: np, j: pr }; const vv = VIS().filter((v) => Math.abs(v[1] - p.x) < 4000 && Math.abs(v[2] - p.y) < 4000); for (const v of W.vehs) if (Math.abs(v.x - p.x) < V + 300 && Math.abs(v.y - p.y) < V + 300) vv.push(VEH_OUT(v)); if (vv.length) o.v = vv;
    if (ev.length) o.e = ev;
    if (evt && tickN % 20 === 0) o.ev = evt;
    if (p.hpSent !== Math.ceil(p.hp) || p.invDirty || (t - (c.lastMe || 0) > 1000)) { c.lastMe = t; p.hpSent = Math.ceil(p.hp); sendMe(c); }
    if (p.reloadAt) o.rl = Math.max(0, p.reloadAt - t);
    send(c, o);
  }
}

// ---------------- boot ----------------
export function scrapfallOnline() { return conns.size; }
export function scrapfallStats() { return W ? { online: conns.size, players: W.players.size, blocks: W.blocks.size, seed: W.seed, wipe: W.wipe } : null; }
export async function initScrapfall() {
  await load();
  setInterval(() => { try { tick(); } catch (e) { console.error('scrapfall tick', e && e.stack); } }, 1000 / SF.TICK);
  const flush = () => { try { if (W) saveDisk(); } catch (e) {} };
  process.on('SIGTERM', flush); process.on('beforeExit', flush);
}
