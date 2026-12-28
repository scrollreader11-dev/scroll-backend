// ============================================================
// ScrollHub "Servers" — a Discord-style layer that lives ALONGSIDE the
// existing global chat. Any logged-in user can create servers (guilds) with
// text + voice channels, DM other users, and share images/files.
//
// - REST under /api/dc/* for data (create/join, channels, messages, upload).
// - A WebSocket at /dc-ws for live message push AND WebRTC voice signaling.
// - State is kept in memory and mirrored to Upstash (sh:discord) like chat.
// ============================================================
import { WebSocketServer } from 'ws';
import crypto from 'crypto';
import { resolveSession, accountByName, sessionFromToken, roleForName } from './auth.js';

let getCosmetics = () => ({ color: '', tag: '' });
let kvGet = async () => null;
let kvSet = async () => {};
let pushTo = () => {};

// ---- state ----
const dc = {
  guilds: {},        // gid -> {id,name,icon,ownerId,createdAt,channels:[{id,name,type}],memberIds:[],invites:{code:{by,ts}}}
  messages: {},      // channelId (or dm id) -> [msg]
  rev: {},           // channelId -> number
  channelIndex: {},  // channelId -> {guildId,type}
  dms: {},           // dmId -> {id,userIds:[a,b],ts}
  userGuilds: {},    // uid -> [gid]
  files: {},         // fileId -> {ct,b64}  (small; mirrored to KV too)
  settings: { defaultGuild: '' }, // staff-chosen server every account joins
  mutes: {},         // uid -> {all:bool, guilds:[gid], chans:[cid]} — what that person has muted, so push respects it too
};

let _dirty = false;
function markDirty() { _dirty = true; }
async function flush() {
  if (!_dirty) return;
  _dirty = false;
  try {
    // Each channel's messages are their own item: a new message resends only that channel (unchanged ones are skipped).
    const ids = Object.keys(dc.messages);
    for (const k of ids) await kvSet('sh:dcm:' + k, JSON.stringify((dc.messages[k] || []).slice(-400)));
    await kvSet('sh:discord', JSON.stringify({
      guilds: dc.guilds, msgCh: ids, rev: dc.rev,
      channelIndex: dc.channelIndex, dms: dc.dms, userGuilds: dc.userGuilds, settings: dc.settings, mutes: dc.mutes,
    }));
  } catch (e) { _dirty = true; }
}

// Names for ids Discord never stored (accounts that were merged or restored get a new id): looked up from the accounts.
let namesSrc = null, idNames = new Map();
async function refreshNames() {
  if (!namesSrc) return;
  try {
    idNames = await namesSrc();
    let fixed = 0;   // fill in missing member and DM names so they stay right
    for (const g of Object.values(dc.guilds || {})) { if (!g || !Array.isArray(g.memberIds)) continue; g.names = g.names || {}; for (const uid of g.memberIds) if (!g.names[uid] && idNames.get(uid)) { g.names[uid] = idNames.get(uid); fixed++; } }
    for (const d of Object.values(dc.dms || {})) { if (!d || !Array.isArray(d.userIds)) continue; d.otherName = d.otherName || {}; for (const uid of d.userIds) if (!d.otherName[uid] && idNames.get(uid)) { d.otherName[uid] = idNames.get(uid); fixed++; } }
    if (fixed) { console.log('discord: filled in ' + fixed + ' missing names'); markDirty(); }
  } catch (e) {}
}
function nameOf(uid, stored) { return stored || idNames.get(uid) || 'User'; }
import { badText, badLevel, reportFlag } from './chatguard.js';
import { spamCheck } from './antispam.js';
async function loadChannels(ids) {
  const out = {};
  await Promise.all((Array.isArray(ids) ? ids : []).map(async (k) => { const v = await kvGet('sh:dcm:' + k); if (v) { try { out[k] = JSON.parse(v); } catch (e) {} } }));
  return out;
}
export async function initDiscord(deps) {
  getCosmetics = deps.getCosmetics || getCosmetics;
  kvGet = deps.kvGet || kvGet;
  kvSet = deps.kvSet || kvSet;
  pushTo = deps.push || pushTo;
  if (deps.namesById) { namesSrc = deps.namesById; setTimeout(refreshNames, 8000); setInterval(refreshNames, 120000).unref?.(); }   // after the saved data has loaded
  try {
    const raw = await kvGet('sh:discord');
    if (raw) {
      const s = JSON.parse(raw);
      Object.assign(dc, {
        guilds: s.guilds || {}, messages: s.messages || await loadChannels(s.msgCh), rev: s.rev || {},
        channelIndex: s.channelIndex || {}, dms: s.dms || {}, userGuilds: s.userGuilds || {}, settings: s.settings || { defaultGuild: '' },
        mutes: s.mutes || {},
        files: {},
      });
    }
  } catch (e) { console.log('discord load failed:', e.message); }
  try { repairData(); } catch (e) { console.log('discord repair failed:', e.message); }
  ensureGlobal();
  ensureModHQ();
  ensureVoiceChannels();
  setInterval(flush, 60000);
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { flush().catch(() => {}); });
}
// Old data merged back after the reset could arrive in other shapes (DMs became empty lists, servers missing
// fields). Put everything back into the shape the rest of this file expects, so one bad record can't break Discord.
function repairData() {
  let fixed = 0;
  for (const [id, g] of Object.entries(dc.guilds)) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) { delete dc.guilds[id]; fixed++; continue; }
    g.id = g.id || id;
    if (!Array.isArray(g.memberIds)) { g.memberIds = (Array.isArray(g.members) ? g.members : []).map((m) => (typeof m === 'string' ? m : m && (m.id || m.uid))).filter(Boolean); fixed++; }
    g.memberIds = [...new Set(g.memberIds.filter((u) => typeof u === 'string'))];
    if (!Array.isArray(g.channels)) { g.channels = []; fixed++; }
    g.channels = g.channels.filter((c) => c && c.id);
    // Same name and kind twice in one server (an old copy came back next to the new one): keep the first and move the
    // other's messages into it, oldest first, without repeats.
    const seenCh = new Map();
    g.channels = g.channels.filter((c) => {
      const key = (c.type || 'text') + '|' + String(c.name || '').toLowerCase();
      const keep = seenCh.get(key); if (!keep) { seenCh.set(key, c); return true; }
      const a = Array.isArray(dc.messages[keep.id]) ? dc.messages[keep.id] : [], b = Array.isArray(dc.messages[c.id]) ? dc.messages[c.id] : [];
      if (b.length) { const ids = new Set(a.map((m) => m && m.id)); dc.messages[keep.id] = a.concat(b.filter((m) => m && !ids.has(m.id))).sort((x, y) => (x.ts || 0) - (y.ts || 0)).slice(-400); dc.rev[keep.id] = (dc.rev[keep.id] || 0) + 1; }
      if (!keep.topic && c.topic) keep.topic = c.topic;
      delete dc.messages[c.id]; delete dc.channelIndex[c.id]; delete dc.rev[c.id]; fixed++;
      return false;
    });
    if (!g.channels.some((c) => c.type === 'text')) { const cid = g.id + '_general'; g.channels.unshift({ id: cid, name: 'general', type: 'text', topic: '' }); fixed++; }
    for (const c of g.channels) { c.type = c.type || 'text'; c.name = c.name || 'channel'; if (!dc.channelIndex[c.id]) { dc.channelIndex[c.id] = { guildId: g.id, type: c.type }; fixed++; } if (c.type === 'text' && !Array.isArray(dc.messages[c.id])) dc.messages[c.id] = []; }
    if (!g.invites || typeof g.invites !== 'object') g.invites = {};
    if (!g.names || typeof g.names !== 'object') g.names = {};
    g.name = g.name || 'Server';
    for (const u of g.memberIds) { const l = dc.userGuilds[u] = Array.isArray(dc.userGuilds[u]) ? dc.userGuilds[u] : []; if (!l.includes(g.id)) { l.push(g.id); fixed++; } }
  }
  // The same server twice (an old copy came back with another id): same name and same owner, or a built-in
  // server's old copy. Keep one (the built-in id, else the one with more members) and move the other into it.
  const groups = new Map();
  for (const g of Object.values(dc.guilds)) {
    const nm = String(g.name || '').trim().toLowerCase();
    const key = g.id === GLOBAL_ID || (g.ownerId === 'system' && nm === 'scrollhub') ? 'builtin:global' : g.id === MODHQ_ID || (g.ownerId === 'system' && nm === 'mod hq') ? 'builtin:modhq' : (g.ownerId || '') + '|' + nm;
    (groups.get(key) || groups.set(key, []).get(key)).push(g);
  }
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const want = key === 'builtin:global' ? GLOBAL_ID : key === 'builtin:modhq' ? MODHQ_ID : null;
    list.sort((a, b) => (b.id === want) - (a.id === want) || b.memberIds.length - a.memberIds.length);
    const keep = list[0];
    for (const dup of list.slice(1)) { mergeGuildInto(keep, dup); fixed++; }
  }
  for (const u of Object.keys(dc.userGuilds)) { if (!Array.isArray(dc.userGuilds[u])) dc.userGuilds[u] = []; const before = dc.userGuilds[u].length; dc.userGuilds[u] = [...new Set(dc.userGuilds[u].filter((gid) => dc.guilds[gid]))]; if (dc.userGuilds[u].length !== before) fixed++; }
  // DMs: the id is 'dm:<user>:<user>', so the two people can always be rebuilt from it; names come from their messages.
  for (const [id, d] of Object.entries(dc.dms)) {
    if (d && typeof d === 'object' && !Array.isArray(d) && Array.isArray(d.userIds) && d.userIds.length === 2) continue;
    const ids = String(id).startsWith('dm:') ? String(id).slice(3).split(':') : [];
    if (ids.length !== 2) { delete dc.dms[id]; fixed++; continue; }
    const msgs = Array.isArray(dc.messages[id]) ? dc.messages[id] : [], otherName = {};
    for (const m of msgs) if (m && m.uid && m.name) otherName[m.uid] = m.name;
    const last = msgs.length ? msgs[msgs.length - 1].ts : Date.now();
    dc.dms[id] = { id, userIds: ids, ts: (d && d.ts) || last, otherName: Object.assign({}, d && d.otherName, otherName) };
    fixed++;
  }
  for (const k of Object.keys(dc.messages)) if (!Array.isArray(dc.messages[k])) { dc.messages[k] = []; fixed++; }
  if (!dc.settings || typeof dc.settings !== 'object') dc.settings = { defaultGuild: '' };
  if (fixed) { console.log('discord: repaired ' + fixed + ' records'); markDirty(); setTimeout(() => { flush().catch(() => {}); }, 3000); }
}
// Moves everything from `dup` into `keep`: channels (same name and kind become one), messages, members and invites.
function mergeGuildInto(keep, dup) {
  for (const c of dup.channels || []) {
    const same = keep.channels.find((k) => (k.type || 'text') === (c.type || 'text') && String(k.name).toLowerCase() === String(c.name).toLowerCase());
    if (same) {
      const a = Array.isArray(dc.messages[same.id]) ? dc.messages[same.id] : [], b = Array.isArray(dc.messages[c.id]) ? dc.messages[c.id] : [];
      if (b.length) { const ids = new Set(a.map((m) => m && m.id)); dc.messages[same.id] = a.concat(b.filter((m) => m && !ids.has(m.id))).sort((x, y) => (x.ts || 0) - (y.ts || 0)).slice(-400); dc.rev[same.id] = (dc.rev[same.id] || 0) + 1; }
      delete dc.messages[c.id]; delete dc.channelIndex[c.id]; delete dc.rev[c.id];
    } else { keep.channels.push(c); dc.channelIndex[c.id] = { guildId: keep.id, type: c.type || 'text' }; }
  }
  for (const u of dup.memberIds || []) if (!keep.memberIds.includes(u) && !(keep.left && keep.left.includes(u))) keep.memberIds.push(u);
  keep.invites = Object.assign({}, dup.invites, keep.invites); keep.names = Object.assign({}, dup.names, keep.names);
  for (const u of Object.keys(dc.userGuilds)) { const l = dc.userGuilds[u]; if (Array.isArray(l) && l.includes(dup.id)) dc.userGuilds[u] = [...new Set(l.map((x) => (x === dup.id ? keep.id : x)))]; }
  if (dc.settings && dc.settings.defaultGuild === dup.id) dc.settings.defaultGuild = keep.id;
  for (const m of Object.values(dc.mutes)) if (m && Array.isArray(m.guilds)) m.guilds = [...new Set(m.guilds.map((x) => (x === dup.id ? keep.id : x)))];
  delete dc.guilds[dup.id];
}
// Every server should have somewhere to talk. Servers that lost (or never had) a voice channel get one.
function ensureVoiceChannels() {
  let changed = false;
  for (const g of Object.values(dc.guilds)) {
    if (g.channels.some((c) => c.type === 'voice')) continue;
    const cid = g.id + '_voice_' + rid(4);
    g.channels.push({ id: cid, name: 'voice', type: 'voice' });
    dc.channelIndex[cid] = { guildId: g.id, type: 'voice' }; dc.messages[cid] = []; dc.rev[cid] = 0;
    changed = true;
  }
  if (changed) markDirty();
}
// A built-in server every account joins, so the Discord is never empty.
const GLOBAL_ID = 'g_global';
function ensureGlobal() {
  let g = dc.guilds[GLOBAL_ID];
  if (!g) {
    g = { id: GLOBAL_ID, name: 'ScrollHub', icon: 'S', ownerId: 'system', createdAt: Date.now(), channels: [], memberIds: [], invites: {}, names: { system: 'ScrollHub' } };
    const mk = (nm, type, topic) => { const cid = GLOBAL_ID + '_' + slug(nm); g.channels.push({ id: cid, name: slug(nm), type, topic: topic || '' }); dc.channelIndex[cid] = { guildId: GLOBAL_ID, type }; if (type === 'text') { dc.messages[cid] = dc.messages[cid] || []; dc.rev[cid] = dc.rev[cid] || 1; } };
    mk('welcome', 'text', 'Start here. Be kind and have fun.'); mk('general', 'text', 'Chat about anything.'); mk('games', 'text', 'Talk about games, tips and scores.'); mk('scroll-racing', 'text', 'Racing lobbies and lap times.'); mk('looking-for-group', 'text', 'Find people to play with.'); mk('Lounge', 'voice'); mk('Game night', 'voice');
    dc.guilds[GLOBAL_ID] = g;
    dc.messages[GLOBAL_ID + '_welcome'].push({ id: rid(14), uid: 'system', name: 'ScrollHub', color: '', title: '', titleFx: '', avatarFx: '', avatar: '', role: 'owner', content: 'Welcome to the ScrollHub Discord. Make your own server with the plus button, or hop into a voice channel to talk while you play.', attachments: [], ts: Date.now(), edited: false });
    markDirty();
  }
  return g;
}
// Mod HQ: a private server for owners and mods. Mod applications, player reports and browser errors post here by themselves.
const MODHQ_ID = 'g_modhq';
function ensureModHQ() {
  let g = dc.guilds[MODHQ_ID];
  if (!g) {
    g = { id: MODHQ_ID, name: 'Mod HQ', icon: '🛡️', ownerId: 'system', createdAt: Date.now(), channels: [], memberIds: [], invites: {}, names: { system: 'ScrollHub Bot' } };
    const mk = (nm, type, topic) => { const cid = MODHQ_ID + '_' + slug(nm); g.channels.push({ id: cid, name: slug(nm), type, topic: topic || '' }); dc.channelIndex[cid] = { guildId: MODHQ_ID, type }; if (type === 'text') { dc.messages[cid] = dc.messages[cid] || []; dc.rev[cid] = dc.rev[cid] || 1; } };
    mk('applications', 'text', 'New mod applications show up here.'); mk('reports', 'text', 'Player reports and problem reports.'); mk('errors', 'text', 'Pages that broke in someone\'s browser.'); mk('mod-chat', 'text', 'Talk with the rest of the team.'); mk('Mod voice', 'voice');
    dc.guilds[MODHQ_ID] = g;
    dc.messages[MODHQ_ID + '_mod-chat'].push({ id: rid(14), uid: 'system', name: 'ScrollHub Bot', color: '', title: '', titleFx: '', avatarFx: '', avatar: '', role: 'owner', content: 'Welcome to Mod HQ. Only owners and mods can see this server. Applications and reports will appear in their own channels.', attachments: [], ts: Date.now(), edited: false });
    markDirty();
  }
  return g;
}
// Staff are in Mod HQ; anyone who stops being staff is taken out.
function syncModHQ(me) {
  const g = ensureModHQ();
  if (me.role) { if (!g.memberIds.includes(me.id) && !(g.left && g.left.includes(me.id))) { addMember(g, me.id); (g.names = g.names || {})[me.id] = me.username; } }
  else if (g.memberIds.includes(me.id)) { g.memberIds = g.memberIds.filter((u) => u !== me.id); if (dc.userGuilds[me.id]) dc.userGuilds[me.id] = dc.userGuilds[me.id].filter((x) => x !== MODHQ_ID); markDirty(); }
}
export function modHQRemove(uid) { const g = dc.guilds[MODHQ_ID]; if (!g || !g.memberIds.includes(uid)) return; g.memberIds = g.memberIds.filter((u) => u !== uid); if (dc.userGuilds[uid]) dc.userGuilds[uid] = dc.userGuilds[uid].filter((x) => x !== MODHQ_ID); markDirty(); }
export function modHQAdd(uid, name) { const g = ensureModHQ(); if (!g.memberIds.includes(uid) && !(g.left && g.left.includes(uid))) { addMember(g, uid); (g.names = g.names || {})[uid] = name; } }
export function modHQPost(chanName, content) {
  try {
    const g = ensureModHQ(), ch = g.channels.find((c) => c.name === chanName && c.type === 'text'); if (!ch) return;
    const msg = { id: rid(14), uid: 'system', name: 'ScrollHub Bot', color: '', title: '', titleFx: '', avatarFx: '', avatar: '', role: 'owner', content: clean(content, 1500), attachments: [], ts: Date.now(), edited: false };
    (dc.messages[ch.id] = dc.messages[ch.id] || []).push(msg); if (dc.messages[ch.id].length > 500) dc.messages[ch.id] = dc.messages[ch.id].slice(-500);
    bumpRev(ch.id); markDirty(); wsBroadcastChannel(ch.id, { t: 'msg', channel: ch.id, message: msg });
    const out = JSON.stringify({ t: 'notify', channel: ch.id, from: 'ScrollHub Bot', avatar: '', where: 'Mod HQ · #' + ch.name, text: msg.content.slice(0, 140), dm: false, ts: msg.ts }), set = new Set(g.memberIds);
    for (const c of conns) if (set.has(c.uid) && c.readyState === 1) { try { c.send(out); } catch {} }
  } catch {}
}

// The server every account joins. Staff can pick it; until then, a server named like "ScrollHub Official" is used.
function defaultGuild() {
  const id = dc.settings && dc.settings.defaultGuild;
  if (id && dc.guilds[id]) return dc.guilds[id];
  const norm = (n) => String(n || '').toLowerCase().replace(/[^a-z]/g, '');
  const hit = Object.values(dc.guilds).filter((g) => g.id !== GLOBAL_ID && /^scrollhuboff[a-z]{0,6}$/.test(norm(g.name)));
  return hit.sort((a, b) => b.memberIds.length - a.memberIds.length)[0] || null;
}
function autoJoin(g, me) {
  if (!g || (g.left && g.left.includes(me.id))) return;
  if (!g.memberIds.includes(me.id)) { addMember(g, me.id); (g.names = g.names || {})[me.id] = me.username; }
}
export function discordGuildList() { const d = defaultGuild(); return { guilds: Object.values(dc.guilds).map((g) => ({ id: g.id, name: g.name, members: g.memberIds.length, builtin: g.id === GLOBAL_ID })), defaultId: d ? d.id : '' }; }
export function discordSetDefault(gid, everyone) {
  const g = dc.guilds[gid]; if (!g) return { error: 'no-such-server' };
  dc.settings.defaultGuild = gid; let added = 0;
  if (Array.isArray(everyone)) for (const a of everyone) { if (!g.memberIds.includes(a.id) && !(g.left && g.left.includes(a.id))) { addMember(g, a.id); (g.names = g.names || {})[a.id] = a.username; added++; } }
  markDirty(); return { ok: true, added, name: g.name };
}

// ---- Staff monitor: read-only view over every channel (DMs are owner-only) ----
function monMsg(m, cid) { return { id: m.id, channel: cid, uid: m.uid, name: m.name, role: m.role || null, content: String(m.content || '').slice(0, 2000), ts: m.ts, attachments: (m.attachments || []).map((a) => a.url), edited: !!m.edited }; }
function monChannelLabel(cid) {
  if (cid.startsWith('dm:')) { const d = dc.dms[cid]; return d ? 'DM: ' + Object.values(d.otherName || {}).join(' and ') : 'DM'; }
  const ix = dc.channelIndex[cid]; const g = ix && dc.guilds[ix.guildId]; const c = g && g.channels.find((x) => x.id === cid);
  return g && c ? g.name + ' / ' + c.name : cid;
}
export function monChannels(owner) {
  const guilds = Object.values(dc.guilds).map((g) => ({ id: g.id, name: g.name, members: g.memberIds.length, channels: g.channels.filter((c) => c.type === 'text').map((c) => { const a = dc.messages[c.id] || []; return { id: c.id, name: c.name, count: a.length, last: a.length ? a[a.length - 1].ts : 0, locked: !!c.locked, slow: c.slow || 0 }; }) }));
  const dms = owner ? Object.values(dc.dms).map((d) => { const a = dc.messages[d.id] || []; return { id: d.id, users: Object.values(d.otherName || {}), count: a.length, last: a.length ? a[a.length - 1].ts : d.ts || 0 }; }).filter((d) => d.count).sort((x, y) => y.last - x.last) : [];
  return { guilds, dms };
}
export function monMessages(cid, owner, limit) {
  if (cid.startsWith('dm:') && !owner) return { error: 'owner only' };
  if (!cid.startsWith('dm:') && !dc.channelIndex[cid]) return { error: 'no-such-channel' };
  const a = dc.messages[cid] || [];
  return { ok: true, label: monChannelLabel(cid), messages: a.slice(-Math.min(300, limit || 100)).map((m) => monMsg(m, cid)) };
}
export function monRecent(owner, limit, since) {
  const out = [];
  for (const cid in dc.messages) {
    if (cid.startsWith('dm:') && !owner) continue;
    if (!cid.startsWith('dm:') && !dc.channelIndex[cid]) continue;
    const a = dc.messages[cid]; for (let i = a.length - 1; i >= 0 && i >= a.length - 30; i--) { if (a[i].ts <= (since || 0)) break; out.push({ ...monMsg(a[i], cid), where: monChannelLabel(cid) }); }
  }
  out.sort((x, y) => y.ts - x.ts); return { ok: true, messages: out.slice(0, Math.min(200, limit || 60)) };
}
export function monSearch(q, owner, limit) {
  q = String(q || '').toLowerCase().trim(); if (q.length < 2) return { ok: true, messages: [] };
  const out = [];
  for (const cid in dc.messages) {
    if (cid.startsWith('dm:') && !owner) continue;
    if (!cid.startsWith('dm:') && !dc.channelIndex[cid]) continue;
    for (const m of dc.messages[cid]) { if (String(m.content || '').toLowerCase().includes(q) || String(m.name || '').toLowerCase() === q) out.push({ ...monMsg(m, cid), where: monChannelLabel(cid) }); }
  }
  out.sort((x, y) => y.ts - x.ts); return { ok: true, messages: out.slice(0, Math.min(200, limit || 80)) };
}
// Chat reports: one message and the messages around it.
export function msgContext(cid, mid) {
  const arr = dc.messages[cid]; if (!arr) return null;
  const i = arr.findIndex((x) => x.id === mid); if (i < 0) return null;
  const pick = (m) => ({ nick: m.name, text: m.content || (m.attachments && m.attachments.length ? '[attachment]' : ''), at: m.ts, cid: m.uid });
  return { msg: pick(arr[i]), context: arr.slice(Math.max(0, i - 8), i + 5).map(pick), where: 'Discord ' + monChannelLabel(cid), dm: cid.startsWith('dm:') };
}
export function monDelete(cid, mid, owner) {
  if (cid.startsWith('dm:') && !owner) return { error: 'owner only' };
  const arr = dc.messages[cid]; if (!arr) return { error: 'no-message' };
  const i = arr.findIndex((x) => x.id === mid); if (i < 0) return { error: 'no-message' };
  const m = arr[i]; arr.splice(i, 1); bumpRev(cid); markDirty();
  try { wsBroadcastChannel(cid, { t: 'del', channel: cid, id: mid }); } catch {}
  return { ok: true, who: m.name, where: monChannelLabel(cid) };
}

// ---- Staff controls: mutes, locks, slow mode, global switches ----
const lastSend = new Map();
function sendBlock(me, cid) {
  const staff = isStaffAuth(me);
  const mu = dc.settings.muted && dc.settings.muted[me.id];
  if (mu && mu > Date.now() && !staff) return { error: 'muted', until: mu, message: 'You are muted in the Discord for ' + Math.max(1, Math.ceil((mu - Date.now()) / 60000)) + ' more minutes.' };
  const ix = dc.channelIndex[cid], g = ix && dc.guilds[ix.guildId], ch = g && g.channels.find((c) => c.id === cid);
  if (ch && ch.locked && !staff && g.ownerId !== me.id) return { error: 'locked', message: 'This channel is locked.' };
  if (ch && !canTalk(g, ch, me)) return { error: 'no-talk', message: talkLabel(ch) };
  if (ch && ch.slow > 0 && !staff) { const k = me.id + cid, wait = ch.slow * 1000 - (Date.now() - (lastSend.get(k) || 0)); if (wait > 0) return { error: 'slow', message: 'Slow mode is on. Wait ' + Math.ceil(wait / 1000) + 's.' }; lastSend.set(k, Date.now()); }
  return null;
}
export function dcUnmute(uid) { if (dc.settings.muted && dc.settings.muted[uid]) { delete dc.settings.muted[uid]; markDirty(); } }
export function dcMutedUntil(uid) { const u = dc.settings.muted && dc.settings.muted[uid]; return u && u > Date.now() ? u : 0; }
export function dcAdminState() {
  const s = dc.settings, now = Date.now();
  return { flags: s.flags || {}, maxLen: s.maxLen || 0, muted: Object.keys(s.muted || {}).filter((u) => s.muted[u] > now).length, servers: Object.keys(dc.guilds).length, channels: Object.keys(dc.channelIndex).length, dms: Object.keys(dc.dms).length };
}
export function dcAdminOp(op, a) {
  const s = dc.settings; s.muted = s.muted || {}; s.flags = s.flags || {};
  const chan = (cid) => { const ix = dc.channelIndex[cid], g = ix && dc.guilds[ix.guildId]; return g && g.channels.find((c) => c.id === cid); };
  const clampN = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || d));
  let c;
  switch (op) {
    case 'mute': s.muted[a.uid] = Date.now() + clampN(a.minutes, 1, 43200, 10) * 60000; markDirty(); return { ok: true };
    case 'unmute': delete s.muted[a.uid]; markDirty(); return { ok: true };
    case 'purgeuser': { let n = 0; for (const cid in dc.messages) { const arr = dc.messages[cid], keep = arr.filter((m) => m.uid !== a.uid); if (keep.length !== arr.length) { n += arr.length - keep.length; dc.messages[cid] = keep; bumpRev(cid); } } markDirty(); return { ok: true, removed: n }; }
    case 'lock': case 'unlock': c = chan(a.channel); if (!c) return { error: 'no-channel' }; c.locked = op === 'lock'; markDirty(); return { ok: true };
    case 'slow': c = chan(a.channel); if (!c) return { error: 'no-channel' }; c.slow = clampN(a.seconds, 0, 3600, 0); markDirty(); return { ok: true };
    case 'clearchannel': c = chan(a.channel); if (!c) return { error: 'no-channel' }; { const n = (dc.messages[a.channel] || []).length; dc.messages[a.channel] = []; bumpRev(a.channel); markDirty(); return { ok: true, removed: n }; }
    case 'say': {
      c = chan(a.channel); if (!c) return { error: 'no-channel' }; const text = clean(a.text, 1000).trim(); if (!text) return { error: 'empty' };
      const msg = { id: rid(14), uid: 'system', name: 'ScrollHub', color: '', title: '', titleFx: '', avatarFx: '', avatar: '', role: 'owner', content: text, attachments: [], ts: Date.now(), edited: false };
      (dc.messages[a.channel] = dc.messages[a.channel] || []).push(msg); bumpRev(a.channel); markDirty(); wsBroadcastChannel(a.channel, { t: 'msg', channel: a.channel, message: msg }); return { ok: true };
    }
    case 'flag': if (!['dmsOff', 'voiceOff', 'uploadsOff'].includes(a.flag)) return { error: 'bad-flag' }; s.flags[a.flag] = !!a.on; markDirty(); return { ok: true };
    case 'maxlen': s.maxLen = a.value ? clampN(a.value, 50, 2000, 2000) : 0; markDirty(); return { ok: true };
    case 'kickuser': { const g = dc.guilds[a.guild]; if (!g || a.uid === g.ownerId) return { error: 'bad-target' }; g.memberIds = g.memberIds.filter((u) => u !== a.uid); if (dc.userGuilds[a.uid]) dc.userGuilds[a.uid] = dc.userGuilds[a.uid].filter((x) => x !== g.id); (g.left = g.left || []).push(a.uid); markDirty(); return { ok: true }; }
    case 'renameserver': { const g = dc.guilds[a.guild]; const nm = clean(a.name, 40).trim(); if (!g || !nm) return { error: 'bad-target' }; g.name = nm; markDirty(); return { ok: true }; }
    case 'clearicon': { const g = dc.guilds[a.guild]; if (!g) return { error: 'bad-target' }; g.iconUrl = ''; markDirty(); return { ok: true }; }
    case 'deleteserver': { const g = dc.guilds[a.guild]; if (!g || g.id === GLOBAL_ID) return { error: 'bad-target' }; for (const ch of g.channels) { delete dc.messages[ch.id]; delete dc.rev[ch.id]; delete dc.channelIndex[ch.id]; } for (const uid of g.memberIds) { if (dc.userGuilds[uid]) dc.userGuilds[uid] = dc.userGuilds[uid].filter((x) => x !== g.id); } delete dc.guilds[g.id]; if (dc.settings.defaultGuild === g.id) dc.settings.defaultGuild = ''; markDirty(); return { ok: true }; }
    default: return { error: 'bad-op' };
  }
}
function isStaffAuth(auth) { return !!(auth && auth.role); }
const isOwnerAuth = (auth) => !!(auth && (auth.role === 'owner' || auth.role === 'coowner'));
// Who may talk in a channel: 'all' (default), 'staff' (mods and up), 'owners' (owners, co-owners and the server's owner),
// or 'list' (only the usernames in ch.allow, plus whoever runs the server).
function canTalk(g, ch, me) {
  const t = ch.talk || 'all'; if (t === 'all') return true;
  if (isOwnerAuth(me) || (g && g.ownerId === me.id)) return true;
  if (t === 'staff') return isStaffAuth(me);
  if (t === 'list') return Array.isArray(ch.allow) && ch.allow.includes(String(me.username || '').toLowerCase()) || (g && g.id === GLOBAL_ID && isStaffAuth(me));
  return false;
}
function talkLabel(ch) { const t = ch.talk || 'all'; return t === 'staff' ? 'Only staff can talk in this channel.' : t === 'owners' ? 'Only owners can talk in this channel.' : t === 'list' ? 'Only invited people can talk in this channel.' : ''; }
function canManage(g, auth) { return !!g && (g.ownerId === auth.id || (g.id === GLOBAL_ID && isStaffAuth(auth))); }

// ---- helpers ----
function rid(n = 12) { const c = 'abcdefghijklmnopqrstuvwxyz0123456789'; let s = ''; for (let i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function sendJson(res, status, obj) { res.writeHead(status, { 'Content-Type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); }
async function readBody(req) { const ch = []; for await (const c of req) ch.push(c); if (!ch.length) return {}; try { return JSON.parse(Buffer.concat(ch).toString('utf8') || '{}'); } catch { return {}; } }
function slug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'channel'; }
function clean(s, n) { return String(s == null ? '' : s).slice(0, n); }

function viewerColor(uid) { try { const c = getCosmetics(uid); return c.color || ''; } catch { return ''; } }
// Full casino cosmetics for a user: name color + name/ring/title effects.
function cosFull(uid) {
  try { const c = getCosmetics(uid); return { color: c.color || '', title: c.tag || '', titleFx: c.titleFx || '', avatarFx: c.avatarFx || '', avatar: c.avatar || '' }; }
  catch { return { color: '', title: '', titleFx: '', avatarFx: '', avatar: '' }; }
}
function dmId(a, b) { return 'dm:' + [a, b].sort().join(':'); }

function bumpRev(cid) { dc.rev[cid] = (dc.rev[cid] || 0) + 1; }
// Has `uid` muted this channel/DM, its server, or Discord entirely? (So a phone push respects the same mute as the in-app one.)
function isMutedFor(uid, cid) {
  const m = dc.mutes[uid]; if (!m) return false;
  if (m.all) return true;
  if (Array.isArray(m.chans) && m.chans.includes(cid)) return true;
  const ix = dc.channelIndex[cid];
  if (ix && Array.isArray(m.guilds) && m.guilds.includes(ix.guildId)) return true;
  return false;
}

function guildPublic(g) {
  return { id: g.id, name: g.name, icon: g.icon || '', iconUrl: g.iconUrl || '', ownerId: g.ownerId, channels: g.channels, memberCount: g.memberIds.length, builtin: g.id === GLOBAL_ID };
}
function isMember(g, uid) { return g && g.memberIds.includes(uid); }

function addMember(g, uid) {
  if (!g.memberIds.includes(uid)) {
    g.memberIds.push(uid);
    (dc.userGuilds[uid] = dc.userGuilds[uid] || []).push(g.id);
    markDirty();
  }
}

function createGuild(ownerId, name, icon, ownerName) {
  const id = 'g_' + rid(10);
  const g = { id, name: clean(name, 40) || 'New Server', icon: clean(icon, 8), ownerId, createdAt: Date.now(), channels: [], memberIds: [], invites: {}, names: {} };
  if (ownerName) g.names[ownerId] = ownerName;
  const mk = (nm, type) => { const cid = id + '_' + slug(nm) + '_' + rid(4); g.channels.push({ id: cid, name: slug(nm), type }); dc.channelIndex[cid] = { guildId: id, type }; dc.messages[cid] = []; dc.rev[cid] = 1; return cid; };
  mk('general', 'text');
  mk('random', 'text');
  mk('General', 'voice');
  dc.guilds[id] = g;
  addMember(g, ownerId);
  markDirty();
  return g;
}

// ---- ICE servers for voice/video calls ----
// Calls between two different networks (home Wi-Fi, school, phone data) need a TURN relay.
// The client bundle used to hard-code the old public "openrelayproject" login, which no
// longer works, so calls connected but nobody could hear anyone. index.html now asks for
// this list and gives it to every RTCPeerConnection.
// Configure ONE of these on the host for the most reliable relay (all free tiers):
//   METERED_API_KEY + METERED_DOMAIN (yourapp.metered.live)      — metered.ca, 20 GB/mo free
//   CF_TURN_KEY_ID + CF_TURN_API_TOKEN                            — Cloudflare Realtime TURN
//   TURN_URLS (comma list) + TURN_USERNAME + TURN_CREDENTIAL      — any static TURN server
//   TURN_URLS + TURN_SECRET                                       — your own coturn (REST auth)
// Without any of them we fall back to Open Relay's documented shared-secret relay.
const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] };
let iceCache = { at: 0, list: null, source: '' };
function restCreds(secret, ttl) {
  const username = `${Math.floor(Date.now() / 1000) + ttl}:scrollhub`;
  const credential = crypto.createHmac('sha1', secret).update(username).digest('base64');
  return { username, credential };
}
export async function iceServers() {
  const now = Date.now();
  if (iceCache.list && now - iceCache.at < 30 * 60 * 1000) return iceCache;
  const env = process.env;
  let list = null, source = '';
  try {
    if (env.METERED_API_KEY && env.METERED_DOMAIN) {
      const r = await fetch(`https://${env.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(env.METERED_API_KEY)}`, { signal: AbortSignal.timeout(6000) });
      const j = await r.json(); if (Array.isArray(j) && j.length) { list = j; source = 'metered'; }
    } else if (env.CF_TURN_KEY_ID && env.CF_TURN_API_TOKEN) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.CF_TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.CF_TURN_API_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }), signal: AbortSignal.timeout(6000) });
      const j = await r.json(); if (j && j.iceServers) { list = [].concat(j.iceServers); source = 'cloudflare'; }
    } else if (env.TURN_URLS && (env.TURN_SECRET || env.TURN_USERNAME)) {
      const urls = env.TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean);
      const c = env.TURN_SECRET ? restCreds(env.TURN_SECRET, 86400) : { username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL || '' };
      list = [{ urls, ...c }]; source = 'custom';
    }
  } catch (e) { list = null; }
  if (!list) {
    const h = 'staticauth.openrelay.metered.ca';
    list = [{ urls: [`turn:${h}:80`, `turn:${h}:80?transport=tcp`, `turn:${h}:443`, `turns:${h}:443?transport=tcp`], ...restCreds('openrelayprojectsecret', 86400) }];
    source = 'openrelay';
  }
  iceCache = { at: now, list: [STUN, ...list], source };
  return iceCache;
}

// ---- REST ----
export async function handleDiscord(url, req, res) {
  const auth = req._auth || await resolveSession(req);
  if (!auth) return sendJson(res, 401, { error: 'login-required' });
  const me = auth; // {id, username, role}
  if (me.role) staffNames.add(String(me.username).toLowerCase());
  const path = url.split('?')[0];
  const q = new URL(req.url || url, 'http://x').searchParams;

  // Serve uploaded files (public once you have the URL).
  // (handled separately in server.js for /dcf/)

  if (path === '/api/dc/boot') {
    const gg = ensureGlobal();
    if (!gg.left || !gg.left.includes(me.id)) { if (!gg.memberIds.includes(me.id)) { addMember(gg, me.id); (gg.names = gg.names || {})[me.id] = me.username; } }
    autoJoin(defaultGuild(), me);
    syncModHQ(me);
    const gids = [...new Set(dc.userGuilds[me.id] || [])];
    const guilds = gids.map((id) => dc.guilds[id]).filter(Boolean).map(guildPublic);
    const dms = Object.values(dc.dms).filter((d) => d && Array.isArray(d.userIds) && d.userIds.includes(me.id)).map((d) => {
      const other = d.userIds.find((u) => u !== me.id) || me.id;
      const msgs = dc.messages[d.id] || [];
      const oc = cosFull(other);
      return { id: d.id, user: { id: other, username: nameOf(other, d.otherName && d.otherName[other]), color: oc.color, avatarFx: oc.avatarFx, avatar: oc.avatar }, lastTs: msgs.length ? msgs[msgs.length - 1].ts : d.ts };
    }).sort((a, b) => b.lastTs - a.lastTs);
    const mc = cosFull(me.id);
    return sendJson(res, 200, { me: { id: me.id, username: me.username, role: me.role || null, color: mc.color, title: mc.title, titleFx: mc.titleFx, avatarFx: mc.avatarFx, avatar: mc.avatar }, guilds, dms });
  }

  if (path === '/api/dc/mutes' && req.method === 'GET') {
    const m = dc.mutes[me.id] || { all: false, guilds: [], chans: [] };
    return sendJson(res, 200, { ok: true, mutes: { all: !!m.all, guilds: m.guilds || [], chans: m.chans || [] } });
  }
  if (path === '/api/dc/mutes' && req.method === 'POST') {
    const b = await readBody(req);
    dc.mutes[me.id] = {
      all: !!b.all,
      guilds: Array.isArray(b.guilds) ? b.guilds.slice(0, 200).map((x) => clean(x, 60)) : [],
      chans: Array.isArray(b.chans) ? b.chans.slice(0, 500).map((x) => clean(x, 80)) : [],
    };
    markDirty();
    return sendJson(res, 200, { ok: true });
  }

  if (path === '/api/dc/guild' && req.method === 'POST') {
    const b = await readBody(req);
    if (!clean(b.name, 40).trim()) return sendJson(res, 400, { error: 'name-required' });
    const g = createGuild(me.id, b.name, b.icon, me.username);
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }

  // /api/dc/guild/:id/channel  (create)   | /invite | /leave
  let m;
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/channel$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g) return sendJson(res, 404, { error: 'no-guild' });
    if (!isMember(g, me.id) || (g.id === GLOBAL_ID && !canManage(g, me))) return sendJson(res, 403, { error: 'not-member' });
    const b = await readBody(req);
    const type = b.type === 'voice' ? 'voice' : 'text';
    const cid = g.id + '_' + slug(b.name) + '_' + rid(4);
    g.channels.push({ id: cid, name: slug(b.name), type });
    dc.channelIndex[cid] = { guildId: g.id, type };
    if (type === 'text') { dc.messages[cid] = []; dc.rev[cid] = 1; }
    markDirty();
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/invite$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g || !isMember(g, me.id)) return sendJson(res, 403, { error: 'not-member' });
    const code = rid(8);
    g.invites[code] = { by: me.id, ts: Date.now() };
    markDirty();
    return sendJson(res, 200, { ok: true, code });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/leave$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (g) {
      if (g.id === GLOBAL_ID || (defaultGuild() && g.id === defaultGuild().id)) (g.left = g.left || []).push(me.id);
      g.memberIds = g.memberIds.filter((u) => u !== me.id);
      dc.userGuilds[me.id] = (dc.userGuilds[me.id] || []).filter((x) => x !== g.id);
      markDirty();
    }
    return sendJson(res, 200, { ok: true });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/delete$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g) return sendJson(res, 200, { ok: true });
    if (g.ownerId !== me.id || g.id === GLOBAL_ID) return sendJson(res, 403, { error: 'not-owner' });
    for (const ch of g.channels) { delete dc.messages[ch.id]; delete dc.rev[ch.id]; delete dc.channelIndex[ch.id]; }
    for (const uid of g.memberIds) {
      if (dc.userGuilds[uid]) dc.userGuilds[uid] = dc.userGuilds[uid].filter((x) => x !== g.id);
    }
    delete dc.guilds[g.id];
    markDirty();
    return sendJson(res, 200, { ok: true });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/kick$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g) return sendJson(res, 404, { error: 'no-guild' });
    if (!canManage(g, me)) return sendJson(res, 403, { error: 'not-owner' });
    const b = await readBody(req);
    const uid = clean(b.uid, 64);
    if (!uid || uid === g.ownerId) return sendJson(res, 400, { error: 'bad-target' });
    g.memberIds = g.memberIds.filter((u) => u !== uid);
    if (dc.userGuilds[uid]) dc.userGuilds[uid] = dc.userGuilds[uid].filter((x) => x !== g.id);
    if (g.names) delete g.names[uid];
    markDirty();
    return sendJson(res, 200, { ok: true });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/members$/))) {
    const g = dc.guilds[m[1]];
    if (!g || !isMember(g, me.id)) return sendJson(res, 403, { error: 'not-member' });
    const members = g.memberIds.map((uid) => { const c = cosFull(uid); return { id: uid, username: nameOf(uid, g.names && g.names[uid]), owner: uid === g.ownerId, staff: !!(g.names && g.names[uid] && staffNames.has(String(g.names[uid]).toLowerCase())), color: c.color, title: c.title, titleFx: c.titleFx, avatarFx: c.avatarFx, avatar: c.avatar }; });
    return sendJson(res, 200, { members });
  }

  if (path === '/api/dc/join' && req.method === 'POST') {
    const b = await readBody(req);
    const code = clean(b.code, 16).trim();
    const g = Object.values(dc.guilds).find((x) => x.invites && x.invites[code]);
    if (!g) return sendJson(res, 404, { error: 'bad-code' });
    addMember(g, me.id);
    (g.names = g.names || {})[me.id] = me.username;
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }

  if (path === '/api/dc/dm/open' && req.method === 'POST') {
    if (dc.settings.flags && dc.settings.flags.dmsOff && !isStaffAuth(me)) return sendJson(res, 403, { error: 'dms-off', message: 'Direct messages are switched off right now.' });
    const b = await readBody(req);
    const other = clean(b.username, 40).trim();
    const acct = await accountByName(other);
    if (!acct) return sendJson(res, 404, { error: 'no-user' });
    if (acct.id === me.id) return sendJson(res, 400, { error: 'self' });
    const id = dmId(me.id, acct.id);
    if (!dc.dms[id]) {
      dc.dms[id] = { id, userIds: [me.id, acct.id], ts: Date.now(), otherName: {} };
      dc.messages[id] = dc.messages[id] || [];
      dc.rev[id] = dc.rev[id] || 1;
    }
    dc.dms[id].otherName = dc.dms[id].otherName || {};
    dc.dms[id].otherName[me.id] = me.username;
    dc.dms[id].otherName[acct.id] = acct.username;
    markDirty();
    return sendJson(res, 200, { ok: true, dm: { id, user: { id: acct.id, username: acct.username } } });
  }

  if (path === '/api/dc/messages') {
    const cid = clean(q.get('channel'), 80);
    if (!canAccessChannel(cid, me.id)) return sendJson(res, 403, { error: 'no-access' });
    const after = +q.get('after') || 0;
    if (after && after === (dc.rev[cid] || 0)) return sendJson(res, 200, { unchanged: true, rev: after });
    // Show each sender's *current* picture/ring, not the one saved when the message was sent
    // (old saves can point at a link that no longer works, or a photo they've since changed).
    const live = {};
    const msgs = (dc.messages[cid] || []).slice(-80).map((m) => {
      if (!m || !m.uid) return m;
      const cc = live[m.uid] || (live[m.uid] = cosFull(m.uid));
      return { ...m, avatar: cc.avatar, avatarFx: cc.avatarFx };
    });
    return sendJson(res, 200, { messages: msgs, rev: dc.rev[cid] || 0, names: await namesForMessages(cid, msgs) });
  }

  if (path === '/api/dc/send' && req.method === 'POST') {
    const b = await readBody(req);
    const cid = clean(b.channel, 80);
    if (!canAccessChannel(cid, me.id)) return sendJson(res, 403, { error: 'no-access' });
    const blk = sendBlock(me, cid); if (blk) return sendJson(res, 403, blk);
    const content = clean(b.content, (dc.settings && dc.settings.maxLen) || 2000).trim();
    // A slur gets an automatic 25-minute mute (staff excepted). The person can appeal from the muted banner.
    if (content) { const sp = spamCheck(me.id, me.username, content, { staff: isStaffAuth(me) }); if (sp) return sendJson(res, sp.muted ? 403 : 429, sp.muted ? { error: 'muted', until: sp.muted, message: sp.err } : { error: 'spam', message: sp.err }); }
    if (content && !isStaffAuth(me) && badLevel(content) === 1) return sendJson(res, 400, { error: 'blocked-word', message: 'That message has a word that isn\'t allowed here. Try saying it another way.' });
    if (content && !isStaffAuth(me) && badLevel(content) === 2) {
      const until = Date.now() + 25 * 60000; dc.settings.muted = dc.settings.muted || {}; dc.settings.muted[me.id] = until; markDirty();
      reportFlag({ scope: 'discord', uid: me.id, user: me.username, text: content, until });
      return sendJson(res, 403, { error: 'muted', auto: true, until, message: 'That message had a blocked word, so you are muted for 25 minutes. You can appeal.' });
    }
    const atts = Array.isArray(b.attachments) ? b.attachments : [];
    if (!content && !atts.length) return sendJson(res, 400, { error: 'empty' });
    const pingAll = /(^|\s)@(all|everyone)\b/i.test(content);
    if (pingAll && !isOwnerAuth(me) && !cid.startsWith('dm:')) { const ix0 = dc.channelIndex[cid], g0 = ix0 && dc.guilds[ix0.guildId]; if (!(g0 && g0.id !== GLOBAL_ID && g0.ownerId === me.id)) return sendJson(res, 403, { error: 'no-all', message: 'Only owners and co-owners can use @all.' }); }
    const cc = cosFull(me.id);
    const msg = {
      id: rid(14), uid: me.id, name: me.username, role: me.role || null, color: cc.color, title: cc.title, titleFx: cc.titleFx, avatarFx: cc.avatarFx, avatar: cc.avatar, content, badge: (globalThis.SH_BADGE && globalThis.SH_BADGE.featured(me.id)) || undefined,
      attachments: atts.slice(0, 4).map((a) => ({ url: clean(a.url, 300), name: clean(a.name, 80), type: clean(a.type, 20), w: +a.w || 0, h: +a.h || 0 }))
        .filter((a) => a.url.startsWith('/dcf/') || /^https?:\/\//.test(a.url)),
      ts: Date.now(), edited: false, all: pingAll && !cid.startsWith('dm:') ? true : undefined,
    };
    (dc.messages[cid] = dc.messages[cid] || []).push(msg);
    if (dc.messages[cid].length > 500) dc.messages[cid] = dc.messages[cid].slice(-500);
    bumpRev(cid);
    markDirty();
    wsBroadcastChannel(cid, { t: 'msg', channel: cid, message: msg });
    try { // notifications: every other member's live sockets (the notifier script shows them)
      let ids = [], where = '';
      if (cid.startsWith('dm:')) { ids = (dc.dms[cid] || {}).userIds || []; where = 'DM'; }
      else { const ix = dc.channelIndex[cid]; const g = ix && dc.guilds[ix.guildId]; if (g) { ids = g.memberIds; const ch = (g.channels || []).find((x) => x.id === cid); where = g.name + (ch ? ' · #' + ch.name : ''); } }
      const set = new Set(ids.filter((u) => u !== me.id));
      const out = JSON.stringify({ t: 'notify', all: !!msg.all, channel: cid, from: me.username, avatar: cosFull(me.id).avatar, where, text: content.slice(0, 140) || '📎 sent a file', dm: cid.startsWith('dm:'), ts: msg.ts });
      if (set.size) for (const c of conns) if (set.has(c.uid) && c.readyState === 1) { try { c.send(out); } catch {} }
      // Pop-ups for people who are not on the site: every DM, and @mentions in servers.
      const txt = content.slice(0, 120) || 'Sent a file';
      if (cid.startsWith('dm:')) { for (const u of set) if (!isMutedFor(u, cid)) pushTo(u, 'dm', { title: me.username, body: txt, url: '/hub/#/discord/open/' + encodeURIComponent(cid), tag: 'dc-' + cid }); }
      else {
        const ix = dc.channelIndex[cid], g = ix && dc.guilds[ix.guildId], low = content.toLowerCase();
        if (msg.all) { for (const u of set) if (!isMutedFor(u, cid)) pushTo(u, 'mention', { title: '📣 ' + me.username + ' pinged everyone', body: txt, url: '/hub/#/discord/open/' + encodeURIComponent(cid), tag: 'dc-all-' + cid }); }
        else
        if (g && g.id !== GLOBAL_ID && low.includes('@')) for (const u of set) { const nm = String((g.names || {})[u] || '').toLowerCase(); if (nm && low.includes('@' + nm) && !isMutedFor(u, cid)) pushTo(u, 'mention', { title: me.username + ' mentioned you', body: where + ': ' + txt, url: '/hub/#/discord/open/' + encodeURIComponent(cid), tag: 'dcm-' + cid }); }
      }
    } catch {}
    return sendJson(res, 200, { ok: true, message: msg });
  }

  if (path === '/api/dc/delete' && req.method === 'POST') {
    const b = await readBody(req);
    const cid = clean(b.channel, 80), mid = clean(b.id, 40);
    if (!canAccessChannel(cid, me.id)) return sendJson(res, 403, { error: 'no-access' });
    const arr = dc.messages[cid] || [];
    const i = arr.findIndex((x) => x.id === mid);
    if (i < 0) return sendJson(res, 404, { error: 'no-message' });
    const ix = dc.channelIndex[cid]; const g = ix && dc.guilds[ix.guildId];
    if (arr[i].uid !== me.id && !canManage(g, me) && !(me.role === 'owner' || me.role === 'coowner')) return sendJson(res, 403, { error: 'not-allowed' });
    arr.splice(i, 1); bumpRev(cid); markDirty();
    wsBroadcastChannel(cid, { t: 'del', channel: cid, id: mid });
    return sendJson(res, 200, { ok: true });
  }
  if (path === '/api/dc/edit' && req.method === 'POST') {
    const b = await readBody(req);
    const cid = clean(b.channel, 80), mid = clean(b.id, 40), content = clean(b.content, 2000).trim();
    if (!canAccessChannel(cid, me.id)) return sendJson(res, 403, { error: 'no-access' });
    const m2 = (dc.messages[cid] || []).find((x) => x.id === mid);
    if (!m2 || m2.uid !== me.id) return sendJson(res, 403, { error: 'not-allowed' });
    if (!content) return sendJson(res, 400, { error: 'empty' });
    m2.content = content; m2.edited = true; bumpRev(cid); markDirty();
    wsBroadcastChannel(cid, { t: 'edit', channel: cid, message: m2 });
    return sendJson(res, 200, { ok: true, message: m2 });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/channel\/perm$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g) return sendJson(res, 404, { error: 'no-guild' });
    if (!canManage(g, me)) return sendJson(res, 403, { error: 'not-owner' });
    const b = await readBody(req); const ch = g.channels.find((c) => c.id === clean(b.channel, 80));
    if (!ch) return sendJson(res, 404, { error: 'no-channel' });
    const t = ['all', 'staff', 'owners', 'list'].includes(b.talk) ? b.talk : 'all';
    if (t === 'all') { delete ch.talk; delete ch.allow; } else { ch.talk = t; ch.allow = t === 'list' ? [...new Set((Array.isArray(b.allow) ? b.allow : String(b.allow || '').split(/[\s,]+/)).map((x) => clean(x, 20).trim().replace(/^@/, '').toLowerCase()).filter((x) => /^[a-z0-9_]{3,20}$/.test(x)))].slice(0, 200) : undefined; if (!ch.allow) delete ch.allow; }
    markDirty();
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/channel\/delete$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g) return sendJson(res, 404, { error: 'no-guild' });
    if (!canManage(g, me)) return sendJson(res, 403, { error: 'not-owner' });
    const b = await readBody(req); const cid = clean(b.channel, 80);
    if (g.channels.length <= 1) return sendJson(res, 400, { error: 'last-channel' });
    g.channels = g.channels.filter((c) => c.id !== cid);
    delete dc.messages[cid]; delete dc.rev[cid]; delete dc.channelIndex[cid];
    markDirty();
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/icon$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g || !canManage(g, me)) return sendJson(res, 403, { error: 'not-owner' });
    const b = await readBody(req); const u = String(b.url || '');
    if (!u) g.iconUrl = '';
    else {
      const mm = u.match(/\/dcf\/([A-Za-z0-9]+\.(?:png|jpg|webp|gif))$/);
      if (!mm) return sendJson(res, 400, { error: 'bad-url' });
      g.iconUrl = '/dcf/' + mm[1];
    }
    markDirty();
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }
  if ((m = path.match(/^\/api\/dc\/guild\/([^/]+)\/rename$/)) && req.method === 'POST') {
    const g = dc.guilds[m[1]];
    if (!g || !canManage(g, me)) return sendJson(res, 403, { error: 'not-owner' });
    const b = await readBody(req); const nm = clean(b.name, 40).trim();
    if (nm) g.name = nm; markDirty();
    return sendJson(res, 200, { ok: true, guild: guildPublic(g) });
  }
  if (path === '/api/dc/upload' && req.method === 'POST') {
    if (dc.settings.flags && dc.settings.flags.uploadsOff && !isStaffAuth(me)) return sendJson(res, 403, { error: 'uploads-off', message: 'Image uploads are switched off right now.' });
    const b = await readBody(req);
    const du = String(b.dataUrl || '');
    const mt = du.match(/^data:([\w/+.-]+);base64,(.+)$/);
    if (!mt) return sendJson(res, 400, { error: 'bad-data' });
    const ct = mt[1].toLowerCase();
    const okTypes = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
    const ext = okTypes[ct];
    if (!ext) return sendJson(res, 400, { error: 'type' });
    const b64 = mt[2];
    if (b64.length > 1.5 * 1024 * 1024) return sendJson(res, 413, { error: 'too-big' }); // ~1.1MB decoded
    const id = rid(16);
    dc.files[id] = { ct, b64 };
    try { await kvSet('sh:dcf:' + id, JSON.stringify({ ct, b64 })); } catch {}
    // Absolute URL to THIS (central) backend so the image loads from any mirror.
    const base = req.headers.host ? ('https://' + req.headers.host) : '';
    return sendJson(res, 200, { ok: true, url: base + '/dcf/' + id + '.' + ext, w: +b.w || 0, h: +b.h || 0, name: clean(b.name, 80), type: ct });
  }

  return sendJson(res, 404, { error: 'not-found' });
}

function canAccessChannel(cid, uid) {
  if (!cid) return false;
  if (cid.startsWith('dm:')) { const d = dc.dms[cid]; return !!(d && d.userIds.includes(uid)); }
  const idx = dc.channelIndex[cid];
  if (!idx) return false;
  const g = dc.guilds[idx.guildId];
  return !!(g && g.memberIds.includes(uid));
}
async function namesForMessages() { return {}; } // names are embedded on each message now

export async function serveDiscordFile(req, res, url) {
  const id = url.slice(5).split('.')[0].replace(/[^a-z0-9]/gi, '');
  let f = dc.files[id];
  if (!f) { try { const raw = await kvGet('sh:dcf:' + id); if (raw) { f = JSON.parse(raw); dc.files[id] = f; } } catch {} }
  if (!f) { res.writeHead(404); res.end('nf'); return; }
  const buf = Buffer.from(f.b64, 'base64');
  res.writeHead(200, { 'Content-Type': f.ct, 'Cache-Control': 'public, max-age=31536000, immutable' });
  res.end(buf);
}

// ============================================================
// WebSocket: live messages + WebRTC voice signaling.
// ============================================================
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
const conns = new Set();               // all live sockets
const staffNames = new Set();          // lowercased usernames seen with a staff role
const voiceRooms = new Map();          // channelId -> Set(conn)

function wsBroadcastChannel(cid, obj) {
  const s = JSON.stringify(obj);
  for (const c of conns) { if (c.readyState === 1 && c.subs && c.subs.has(cid)) { try { c.send(s); } catch {} } }
}
function voiceRoster(cid) {
  const set = voiceRooms.get(cid);
  if (!set) return [];
  return [...set].map((c) => { const cc = cosFull(c.uid); return { peer: c.peerId, uid: c.uid, name: c.uname, color: cc.color, avatarFx: cc.avatarFx, avatar: cc.avatar }; });
}
// ---- call relay through this server ----
// When two people's networks can't reach each other directly (school Wi-Fi, strict firewalls) and no
// TURN relay gets through, their browsers fall back to sending small audio packets and JPEG video
// frames over this same WebSocket. It works anywhere the site itself loads.
// Frames from the client: [kind][payload]. To the client: [kind][id length][sender peer id][payload].
const RELAY_MAX_FRAME = 96 * 1024, RELAY_BUDGET = 600 * 1024;   // bytes per second per sender
function relayWant(ws, d) {
  const set = ws.voiceCid && voiceRooms.get(ws.voiceCid); if (!set || typeof d.peer !== 'string') return;
  for (const c of set) {
    if (c.peerId !== d.peer || c === ws) continue;
    c.relayTo = c.relayTo || new Set();
    if (d.on) c.relayTo.add(ws.peerId); else c.relayTo.delete(ws.peerId);
    try { c.send(JSON.stringify({ t: 'voice-relay', peer: ws.peerId, on: !!d.on })); } catch {}
    break;
  }
}
function relayDrop(ws, cid) {
  const set = cid && voiceRooms.get(cid); if (!set) return;
  for (const c of set) if (c.relayTo) c.relayTo.delete(ws.peerId);
  ws.relayTo = null;
}
function relayMedia(ws, raw) {
  if (!ws.voiceCid || !ws.relayTo || !ws.relayTo.size) return;
  const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  if (buf.length < 2 || buf.length > RELAY_MAX_FRAME) return;
  const now = Date.now();
  if (!ws.rlAt || now - ws.rlAt > 1000) { ws.rlAt = now; ws.rlBytes = 0; }
  if ((ws.rlBytes += buf.length) > RELAY_BUDGET) return;
  const set = voiceRooms.get(ws.voiceCid); if (!set) return;
  const id = Buffer.from(ws.peerId);
  const out = Buffer.concat([buf.subarray(0, 1), Buffer.from([id.length]), id, buf.subarray(1)]);
  for (const c of set) {
    if (c === ws || c.readyState !== 1 || !ws.relayTo.has(c.peerId)) continue;
    if (c.bufferedAmount > 1024 * 1024) continue;   // live media: drop a frame rather than fall behind
    try { c.send(out, { binary: true }); } catch {}
  }
}
function voiceBroadcast(cid, obj, except) {
  const set = voiceRooms.get(cid); if (!set) return;
  const s = JSON.stringify(obj);
  for (const c of set) { if (c !== except && c.readyState === 1) { try { c.send(s); } catch {} } }
}
function roomUpdate() {} // (calls live in voice channels and DMs; nothing to announce in text channels)
// People added to a call get a pass for that call's room, even if they can't open the chat it lives in (a DM between two others).
const callPass = new Map(); // roomId -> Map(uid -> expiresAt)
function hasPass(cid, uid) { const m = callPass.get(cid); const t = m && m.get(uid); return !!(t && t > Date.now()); }
function canJoinCall(cid, uid) { return canAccessChannel(cid, uid) || hasPass(cid, uid); }
function leaveVoice(conn) {
  if (!conn.voiceCid) return;
  const cid = conn.voiceCid; relayDrop(conn, cid); conn.voiceCid = null;
  const set = voiceRooms.get(cid);
  if (set) { set.delete(conn); if (!set.size && !hasPending(cid)) voiceRooms.delete(cid); }
  voiceBroadcast(cid, { t: 'voice-leave', peer: conn.peerId });
  roomUpdate(cid); if (!voiceRooms.has(cid)) callPass.delete(cid);
}
// Pending-leave grace: when a socket just drops (reconnect/blip) we DON'T tell
// the room immediately. We wait a few seconds; if the same user rejoins the same
// channel we cancel it, so a quick reconnect doesn't flash them out of the call.
const pendingLeaves = new Map(); // peerId -> { timer, cid, uid }
function hasPending(cid) { for (const v of pendingLeaves.values()) if (v.cid === cid) return true; return false; }
function leaveVoiceGraceful(conn) {
  if (!conn.voiceCid) return;
  const cid = conn.voiceCid, pid = conn.peerId, uid = conn.uid; relayDrop(conn, cid); conn.voiceCid = null;
  const set = voiceRooms.get(cid);
  if (set) set.delete(conn);
  const timer = setTimeout(() => {
    pendingLeaves.delete(pid);
    voiceBroadcast(cid, { t: 'voice-leave', peer: pid });
    const s = voiceRooms.get(cid); if (s && !s.size && !hasPending(cid)) voiceRooms.delete(cid);
    roomUpdate(cid); if (!voiceRooms.has(cid)) callPass.delete(cid);
  }, 6000);
  pendingLeaves.set(pid, { timer, cid, uid });
}
// On (re)join, clear any ghost the same user left behind in this channel.
function clearGhosts(uid, cid) {
  for (const [pid, info] of pendingLeaves) {
    if (info.uid === uid && info.cid === cid) {
      clearTimeout(info.timer); pendingLeaves.delete(pid);
      voiceBroadcast(cid, { t: 'voice-leave', peer: pid });
    }
  }
}

export function handleDiscordUpgrade(req, socket, head) {
  // Cross-origin WebSockets can't send our auth header or cookie, so the token
  // rides in the ?t= query param; fall back to cookie for same-origin.
  let tok = '';
  try { tok = new URL(req.url, 'http://x').searchParams.get('t') || ''; } catch {}
  const idP = tok ? sessionFromToken(tok) : resolveSession(req);
  Promise.resolve(idP).then((auth) => {
    if (!auth) { try { socket.destroy(); } catch {} return; }
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.uid = auth.id; ws.uname = auth.username; ws.peerId = rid(10); ws.subs = new Set(); ws.voiceCid = null; ws.staff = !!auth.role;
      conns.add(ws);
      ws.send(JSON.stringify({ t: 'hello', peer: ws.peerId }));
      ws.on('message', (raw, isBinary) => {
        if (isBinary) { relayMedia(ws, raw); return; }
        let d; try { d = JSON.parse(raw.toString()); } catch { return; }
        if (d.t === 'sub' && typeof d.channel === 'string') {
          if (canAccessChannel(d.channel, ws.uid)) ws.subs.add(d.channel);
        } else if (d.t === 'unsub') { ws.subs.delete(d.channel); }
        else if (d.t === 'typing' && typeof d.channel === 'string') {
          if (canAccessChannel(d.channel, ws.uid)) { const o = JSON.stringify({ t: 'typing', channel: d.channel, uid: ws.uid, name: ws.uname }); for (const c of conns) if (c !== ws && c.readyState === 1 && c.subs && c.subs.has(d.channel)) { try { c.send(o); } catch {} } }
        }
        else if (d.t === 'voice-join' && typeof d.channel === 'string') {
          if (!canJoinCall(d.channel, ws.uid)) return;
          if (dc.settings.flags && dc.settings.flags.voiceOff && !ws.staff) { try { ws.send(JSON.stringify({ t: 'voice-off' })); } catch {} return; }
          leaveVoice(ws);
          clearGhosts(ws.uid, d.channel); // drop any stale copy of us from a dropped socket
          const set = voiceRooms.get(d.channel) || new Set();
          // Enforce ONE presence per user in a channel: evict any still-connected
          // older socket of the same user (a reconnect/refresh that left a ghost).
          for (const c of [...set]) {
            if (c !== ws && c.uid === ws.uid) {
              set.delete(c); c.voiceCid = null;
              voiceBroadcast(d.channel, { t: 'voice-leave', peer: c.peerId });
            }
          }
          ws.voiceCid = d.channel;
          set.add(ws); voiceRooms.set(d.channel, set);
          // tell the newcomer who's already here
          ws.send(JSON.stringify({ t: 'voice-peers', channel: d.channel, peers: voiceRoster(d.channel).filter((p) => p.peer !== ws.peerId) }));
          // tell everyone else a newcomer arrived (they will initiate the offer)
          { const cc = cosFull(ws.uid); voiceBroadcast(d.channel, { t: 'voice-join', peer: ws.peerId, uid: ws.uid, name: ws.uname, color: cc.color, avatarFx: cc.avatarFx, avatar: cc.avatar }, ws); }
          roomUpdate(d.channel);
        } else if (d.t === 'voice-leave') { leaveVoice(ws); }
        else if (d.t === 'voice-relay') { relayWant(ws, d); }
        else if (d.t === 'signal' && d.to) {
          // relay WebRTC offer/answer/ICE to the target peer in the same room
          const set = ws.voiceCid && voiceRooms.get(ws.voiceCid);
          if (!set) return;
          for (const c of set) { if (c.peerId === d.to && c.readyState === 1) { try { c.send(JSON.stringify({ t: 'signal', from: ws.peerId, data: d.data })); } catch {} break; } }
        } else if (d.t === 'voice-state') {
          // camera / screen share on or off, so the others show a shared screen whole instead of cropped
          if (ws.voiceCid) voiceBroadcast(ws.voiceCid, { t: 'voice-state', peer: ws.peerId, screen: !!d.screen }, ws);
        } else if (d.t === 'call-invite' && (typeof d.toUid === 'string' || typeof d.toName === 'string')) {
          // add someone to the call you're in (by id, or by typing their username): they get rung and may join this room
          const room = ws.voiceCid; if (!room) return;
          const now = Date.now(); ws.inv = (ws.inv || []).filter((t) => t > now - 60000); if (ws.inv.length >= 20) return; ws.inv.push(now);
          const reply = (o) => { try { ws.send(JSON.stringify(Object.assign({ t: 'call-invite-res' }, o))); } catch {} };
          Promise.resolve(typeof d.toUid === 'string' ? { id: d.toUid, username: '' } : accountByName(String(d.toName).trim().slice(0, 40))).then((acct) => {
            if (!acct || !acct.id) return reply({ ok: false, name: String(d.toName || '').slice(0, 40), error: 'no-user' });
            if (acct.id === ws.uid || ws.voiceCid !== room) return;
            const m = callPass.get(room) || new Map(); m.set(acct.id, Date.now() + 2 * 3600e3); callPass.set(room, m);
            const out = JSON.stringify({ t: 'call-invite', room, fromUid: ws.uid, fromName: ws.uname, where: String(d.where || '').slice(0, 60), video: !!d.video, avatar: cosFull(ws.uid).avatar });
            let live = 0; for (const c of conns) { if (c.uid === acct.id && c.readyState === 1) { live++; try { c.send(out); } catch {} } }
            reply({ ok: true, uid: acct.id, name: acct.username || '', online: live > 0 });
          }).catch(() => {});
        } else if (d.t === 'call-invite-decline' && typeof d.toUid === 'string') {
          const out = JSON.stringify({ t: 'call-invite-decline', fromUid: ws.uid, fromName: ws.uname });
          for (const c of conns) { if (c.uid === d.toUid && c.readyState === 1) { try { c.send(out); } catch {} } }
        } else if (d.t === 'voice-mute') {
          if (ws.voiceCid) voiceBroadcast(ws.voiceCid, { t: 'voice-mute', peer: ws.peerId, muted: !!d.muted }, ws);
        } else if ((d.t === 'call-ring' || d.t === 'call-accept' || d.t === 'call-decline' || d.t === 'call-cancel') && typeof d.toUid === 'string' && typeof d.dmId === 'string') {
          // 1:1 call signaling: relay to every live socket of the target user.
          if (!canAccessChannel(d.dmId, ws.uid)) return;
          const out = JSON.stringify({ t: d.t, dmId: d.dmId, fromUid: ws.uid, fromName: ws.uname, video: !!d.video });
          for (const c of conns) { if (c.uid === d.toUid && c.readyState === 1) { try { c.send(out); } catch {} } }
        } else if (d.t === 'ping') { try { ws.send('{"t":"pong"}'); } catch {} }
      });
      ws.on('close', () => { leaveVoiceGraceful(ws); conns.delete(ws); });
      ws.on('error', () => { try { leaveVoiceGraceful(ws); conns.delete(ws); } catch {} });
    });
  }).catch(() => { try { socket.destroy(); } catch {} });
}
