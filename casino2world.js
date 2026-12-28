/* Scrolls Casino 2.0: the shared floor. Everyone in the new casino walks the same map, sees each other,
   chats and emotes. Same login, look, chat filter, anti-cheat and bans as the classic casino world
   (casinoworld.js); the staff and patrons are still run by each browser, so the server only carries
   real players. server.js routes /world2-ws here. */
import { WebSocketServer } from 'ws';
import { worldIdentity, worldProfile, worldLook, getCosmetics, vipPassUntil } from './casino.js';
import { chatSay, ipOf } from './chatguard.js';
import { acMove, acMsg, acPendingKick, gameBanned } from './anticheat.js';
import { initEvents, eventMsg, eventJoin, eventsForWelcome } from './casino2events.js';
import * as EMO from './emotes.js';

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const T = 48, WORLD_W = 72 * T, WORLD_H = 62 * T;
const SPAWN = { x: 35.5 * T, y: 56 * T };
const SPEED = 230;                     // the client walks at 230, 1.35x when sprinting
const MAX_PLAYERS = 150;
const IDLE_MS = Number(process.env.WORLD_IDLE_MS) || 180000;
const HEARTBEAT_MS = 15000;
const RESUME_MS = 10 * 60 * 1000;
export const C2_EMOTES = ['👋', '😂', '😎', '🔥', '❤️', '🎉', '😮', '👏', '💀', '🤑'];

const players = new Map();   // id -> player
const lastPos = new Map();   // cid -> { x, y, ts }: a reconnect puts you back where you stood
const kickBlock = new Map(); // cid -> until
let nextId = 1, dirty = new Set();
initEvents({ players, broadcast, send });

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function send(ws, o) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }
function broadcast(o, except) { const s = JSON.stringify(o); for (const p of players.values()) if (p.ws !== except && p.ws.readyState === 1) { try { p.ws.send(s); } catch (e) {} } }
function cosOf(cid) { const c = getCosmetics(cid) || {}; return { tag: c.tag || '', color: c.color || '' }; }
function pub(p) { return { id: p.id, nick: p.nick, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir, mv: p.mv ? 1 : 0, look: p.look, cos: p.cos, vip: p.vip ? 1 : 0, staff: p.role ? 1 : 0, own: p.own ? 1 : 0, busy: p.busy || '' }; }

export function world2Online() { return players.size; }
export function world2Kick(cid, ms) {
  if (!cid) return; kickBlock.set(cid, Date.now() + (ms || 60000));
  for (const p of [...players.values()]) if (p.cid === cid) { send(p.ws, { t: 'error', code: 'kicked', msg: 'You were removed from the casino.' }); try { p.ws.close(4003); } catch (e) {} removePlayer(p); }
}
// every finished casino play (from casino.js through casinoworld.js): if that player is on the 2.0 floor, everyone there sees it
export function world2PlayHook(prof, bet, payout) {
  for (const p of players.values()) if (worldProfile(p.cid) === prof) { world2Pop(p.cid, payout - bet, p.busy); return; }
}
// a finished game in the new casino: show the result over the player for everyone nearby
export function world2Pop(cid, net, game) {
  for (const p of players.values()) if (p.cid === cid) {
    broadcast({ t: 'pop', id: p.id, v: Math.round(net) });
    if (net >= 10000) broadcast({ t: 'feed', nick: p.nick, game: game || '', amount: Math.round(net) });
  }
}

// 10 Hz movement: only the players that moved
setInterval(() => {
  if (!dirty.size) return; const ps = [];
  for (const id of dirty) { const p = players.get(id); if (p) ps.push([p.id, Math.round(p.x), Math.round(p.y), p.dir, p.mv ? 1 : 0]); }
  dirty = new Set(); if (ps.length) broadcast({ t: 'snap', ps });
}, 100).unref();
// dead sockets (a closed laptop) are dropped so nobody stands there as a ghost
setInterval(() => {
  for (const p of [...players.values()]) { if (p.alive === false) { try { p.ws.terminate(); } catch (e) {} removePlayer(p); continue; } p.alive = false; try { p.ws.ping(); } catch (e) {} }
  const cut = Date.now() - RESUME_MS; for (const [cid, v] of lastPos) if (v.ts < cut) lastPos.delete(cid);
}, HEARTBEAT_MS).unref();
setInterval(() => {
  const now = Date.now();
  for (const p of [...players.values()]) {
    if (p.own || now - p.lastAct < IDLE_MS) continue;
    send(p.ws, { t: 'error', code: 'idle', msg: 'You were away for a few minutes, so you were taken off the floor. Refresh to walk back in.' });
    try { p.ws.close(4003, 'idle'); } catch (e) {} removePlayer(p);
  }
}, 10000).unref();

function removePlayer(p) {
  if (players.get(p.id) !== p) return;
  players.delete(p.id); dirty.delete(p.id); lastPos.set(p.cid, { x: p.x, y: p.y, ts: Date.now() });
  broadcast({ t: 'leave', id: p.id });
}

export function handleWorld2Upgrade(req, socket, head) {
  wss.handleUpgrade(req, socket, head, (ws) => {
    const { cid, nick } = worldIdentity(req);
    if (!cid) { send(ws, { t: 'error', code: 'login', msg: 'Log in to ScrollHub to walk the casino with everyone.' }); try { ws.close(4000); } catch (e) {} return; }
    let resume = null;
    for (const p of [...players.values()]) if (p.cid === cid) { resume = { x: p.x, y: p.y }; send(p.ws, { t: 'error', code: 'replaced', msg: 'You opened the casino somewhere else.' }); removePlayer(p); try { p.ws.terminate(); } catch (e) {} }
    const staff = !!(req._auth && req._auth.role);
    { const kb = kickBlock.get(cid); if (kb && kb > Date.now() && !staff) { send(ws, { t: 'error', code: 'kicked', msg: 'You were removed from the casino. Try again in a minute.' }); try { ws.close(4003); } catch (e) {} return; } }
    if (players.size >= MAX_PLAYERS) { send(ws, { t: 'error', code: 'full', msg: 'The casino floor is full right now. Try again in a minute.' }); try { ws.close(4002); } catch (e) {} return; }
    worldProfile(cid);
    if (!resume) { const lp = lastPos.get(cid); if (lp && Date.now() - lp.ts < RESUME_MS) resume = lp; }
    const me = {
      id: nextId++, cid, nick: String(nick || 'Guest').slice(0, 24), ws, alive: true,
      x: resume ? clamp(resume.x, 0, WORLD_W) : SPAWN.x + (Math.random() * 200 - 100), y: resume ? clamp(resume.y, 0, WORLD_H) : SPAWN.y + (Math.random() * 40 - 20),
      dir: 3, mv: false, look: worldLook(cid), cos: cosOf(cid), vip: vipPassUntil(cid) > Date.now(), role: (req._auth && req._auth.role) || null,
      own: !!(req._auth && (req._auth.role === 'owner' || req._auth.role === 'coowner')), ip: ipOf(req), lastAct: Date.now(), cst: {},
      lastMove: Date.now(), moveTokens: 30, lastEmote: 0, busy: ''
    };
    me.acw = { cid, nick: me.nick, ip: me.ip, game: 'Casino 2.0', staff, maxRate: 90 };
    { const ban = !staff && gameBanned(me.acw); if (ban) { send(ws, { t: 'error', code: 'kicked', msg: ban.why }); try { ws.close(4003); } catch (e) {} return; } }
    players.set(me.id, me);
    ws.on('pong', () => { me.alive = true; });
    eventJoin(me);
    send(ws, { t: 'welcome', now: Date.now(), you: pub(me), emotes: C2_EMOTES, players: [...players.values()].filter((p) => p !== me).map(pub), events: eventsForWelcome() });
    broadcast({ t: 'join', p: pub(me) }, ws);

    ws.on('message', (buf, isBinary) => {
      me.alive = true; if (isBinary) return;
      let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (!m || typeof m.t !== 'string') return;
      { const am = acMsg(me.acw, me, Date.now()), pk = (am && am.kick) || acPendingKick(me.acw); if (pk) { send(ws, { t: 'error', code: 'kicked', msg: pk }); setTimeout(() => { try { ws.close(4003); } catch (e) {} }, 300); return; } }
      const now = Date.now();
      if (m.t !== 'ping') me.lastAct = now;
      if (m.t === 'mv') {
        me.moveTokens = Math.min(30, me.moveTokens + (now - me.lastMove) / 33); me.lastMove = now;
        if (me.moveTokens < 1) return; me.moveTokens--;
        let x = Number(m.x), y = Number(m.y); if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        x = clamp(x, 0, WORLD_W); y = clamp(y, 0, WORLD_H);
        const ac = acMove(me.acw, me, me.x, me.y, x, y, now, SPEED * 1.35 * 1.15, 0);
        if (ac.kick) { send(ws, { t: 'error', code: 'kicked', msg: ac.kick }); setTimeout(() => { try { ws.close(4003); } catch (e) {} }, 300); return; }
        me.x = ac.x; me.y = ac.y; me.dir = [0, 1, 2, 3].includes(m.d) ? m.d : me.dir; me.mv = !!m.m; dirty.add(me.id);
        if (ac.bad) send(ws, { t: 'pos', x: Math.round(me.x), y: Math.round(me.y) });
        return;
      }
      if (m.t === 'ping') { send(ws, { t: 'pong', now, n: players.size }); return; }
      if (m.t.startsWith('ev') && eventMsg(me, m, now)) return;
      if (m.t === 'say') {
        const r = chatSay({ scope: 'casino', place: 'casino2', cid, nick: me.nick, ip: me.ip, st: me.cst, staff: !!me.role }, m.text, now);
        if (r.err !== undefined && !r.ok) { if (r.err) send(ws, { t: 'sayerr', msg: r.err }); return; }
        broadcast({ t: 'say', id: me.id, nick: me.nick, text: r.text, mid: r.mid, b: (globalThis.SH_BADGE && globalThis.SH_BADGE.featured(cid)) || '' });
        return;
      }
      if (m.t === 'emote') {
        if (now - me.lastEmote < 1100) return;
        let e = null; if (m.r) { const ref = EMO.cleanRef(String(m.r), me.cid); if (ref) { e = ref.startsWith('u:') ? ref.slice(2) : ref; EMO.noteUse(ref); } } else { const i = m.i | 0; if (i >= 0 && i < C2_EMOTES.length) e = C2_EMOTES[i]; }
        if (!e) return; me.lastEmote = now; broadcast({ t: 'emote', id: me.id, e }); return;
      }
      if (m.t === 'busy') { const b = String(m.g || '').replace(/[^a-z0-9]/g, '').slice(0, 16); if (b !== me.busy) { me.busy = b; broadcast({ t: 'busy', id: me.id, g: b }); } return; }
      if (m.t === 'look') { me.look = worldLook(cid); me.cos = cosOf(cid); me.vip = vipPassUntil(cid) > now; broadcast({ t: 'look', id: me.id, look: me.look, cos: me.cos, vip: me.vip ? 1 : 0 }); return; }
    });
    ws.on('close', () => removePlayer(me));
    ws.on('error', () => removePlayer(me));
  });
}
