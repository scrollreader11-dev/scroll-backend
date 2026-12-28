/* Typed chat for the casino and for Games (Bedwars and its lobbies).
   Every typed line goes through chatSay(): clean it up, rate limit it, refuse links / contact details / bad words,
   then ask server.js (ban, timeout, mute, the admin word list, the on/off switches). Nothing reaches other
   players unless it passes. Refusals go back to the sender only, with a plain reason. */

const MAX_LEN = 100;
const RECENT_MAX = 1500;   // also what chat reports show around a reported line
let midN = Math.floor(Date.now() / 1000) % 100000;
export const recent = [];                 // newest last, for the admin "Game chat" page

let ext = null;                           // server.js: (ctx, text) => reason string, or '' when fine
export function setChatCheck(fn) { ext = fn; }
// Auto-moderation: server.js records each blocked slur and punishes for it (casino: 15 min ban).
let flagFn = null;
export function setFlagHook(fn) { flagFn = fn; }
export function reportFlag(rec) { try { return flagFn ? flagFn(rec) : null; } catch (e) { return null; } }
let ipFn = null;
export function setIpFn(fn) { ipFn = fn; }
export const ipOf = (req) => { try { return ipFn ? ipFn(req) : ''; } catch (e) { return ''; } };

// Whole-word matches (so "class" and "cockpit" are fine) plus a squashed check for the worst words, which catches "n i g g a" and "f@ggot".
const WORDS = new Set(['nig', 'nigs', 'niba', 'nibba', 'nibbas', 'nigg', 'niggs', 'fk', 'fkn', 'fkin', 'fking', 'fck', 'fcking', 'fcked', 'mf', 'mfer', 'stfu', 'wtf', 'nigger', 'nigga', 'niggers', 'niggas', 'faggot', 'faggots', 'fag', 'fags', 'retard', 'retards', 'retarded', 'kike', 'kikes', 'spic', 'chink', 'chinks', 'coon', 'coons', 'tranny', 'cunt', 'cunts', 'fuck', 'fucks', 'fucker', 'fucking', 'fucked', 'shit', 'shits', 'shitty', 'bitch', 'bitches', 'dick', 'dicks', 'pussy', 'cock', 'cocks', 'whore', 'whores', 'slut', 'sluts', 'rape', 'raped', 'rapist', 'nazi', 'nazis', 'hitler', 'kys', 'pedo', 'pedophile', 'porn', 'nude', 'nudes', 'sex', 'sexy', 'horny', 'asshole', 'bastard', 'cum', 'dumbass', 'jackass']);
// Look-alike letters people use to sneak words past a filter: leetspeak, symbols, and
// Cyrillic/Greek letters that look Latin. Accents are stripped first (ñ -> n).
const LEET = { '@': 'a', '4': 'a', '^': 'a', '3': 'e', '€': 'e', '1': 'i', '!': 'i', '|': 'i', 'í': 'i', '0': 'o', '$': 's', '5': 's', '7': 't', '+': 't', '9': 'g', '6': 'g', '8': 'b', '(': 'c', '<': 'c', '¢': 'c', '©': 'c', 'κ': 'k',
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'к': 'k', 'і': 'i', 'ї': 'i', 'ԁ': 'd', 'ɡ': 'g', 'ս': 'u', 'υ': 'u', 'ο': 'o', 'α': 'a', 'ν': 'v', 'ι': 'i', 'ɴ': 'n', 'ɪ': 'i', 'ɢ': 'g', 'ᴜ': 'u', 'ᴄ': 'c', 'ᴋ': 'k' };
function norm(text) {
  let t = String(text).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[​-‏⁠﻿­]/g, '');
  t = t.replace(/[@4^3€1!|í0$57+968(<¢©κаеорсухкіїԁɡսυοανιɴɪɢᴜᴄᴋ]/g, (c) => LEET[c] || c).replace(/ph/g, 'f');
  return t;
}
const collapse = (t) => t.replace(/(.)\1+/g, '$1');
// How bad a message is: 0 fine, 1 rude (the message is blocked), 2 a slur or the f-word (blocked,
// and AutoMod can punish). Each whitespace-separated word is checked on its own, with symbols inside
// it removed ("f.u.c.k", "n!gga"), plus runs of 1-2 letter pieces ("f u c k", "fu ck"). Words are
// never glued to their neighbours, so "can i get a scroll" can't turn into a slur.
const SEVERE = [
  /f+[uv]+c+k|f+[uv]+k+(?!u)|f+c+u+k|f+u+q|^f+c+k|^f+k+(?:n|in|ing|ed|er)?$|^mf+(?:er|ing)?$|motherf/,
  /n+i+g+(?:a+h?|u+h|u+r|e+r+|r+|a+z|a+s|le+t+)|n+i+b+a+s?$|^n+i+g+s?$|n+y+g+a|kneegrow/,
  /^f+a+g+(?:s|z)?$|f+a+g+o+t|f+a+g+i+t/,
  /^kikes?$|^chinks?$|^spics?$|^trann(?:y|ies)$|^wetbacks?$|^beaners?$|retard|^kys$/
];
const RUDE = [/shit|bitch|biatch|cunt|whore|slut|asshole|pussy|bastard|wanker|twat|^dicks?$|^cocks?$|^cum$|porn|^rape[sd]?$|^raping$|pedo|molest|^nazis?$|hitler|^kkk$|^stfu$|^wtf$|^damn$|^prick$/];
// Real words that look like the ones above.
const SAFE = new Set(['niger', 'nigeria', 'nigerian', 'nigerians', 'snigger', 'sniggers', 'sniggering', 'scunthorpe', 'shiitake', 'shitake', 'therapist', 'grape', 'grapes', 'drape', 'scrape', 'dickens', 'cocktail', 'cockpit', 'peacock', 'hancock', 'retardant', 'retardation', 'spicy', 'spice', 'document', 'cucumber', 'cockroach', 'cockatoo', 'pedometer', 'pedometers', 'pedal', 'pedals', 'pedestrian', 'pedestal', 'encyclopedia', 'torpedo', 'torpedoes', 'speedo', 'tornado']);
const WORDLIST = () => WORDLIST.l || (WORDLIST.l = [...WORDS].filter((w) => w.length >= 4));
// The owner's own lists (Admin tools > Word filter): extra slurs (punished), extra rude words
// (blocked only) and allowed words (never flagged, for false positives like a name or a game).
let CUSTOM = { severe: [], rude: [], allow: [] };
const normWord = (w) => collapse(norm(String(w)).replace(/[^a-z]/g, ''));
export function setCustomWords(c) {
  const clean = (a) => (Array.isArray(a) ? a : []).map((w) => String(w).trim().toLowerCase().slice(0, 40)).filter((w) => w.length >= 2).slice(0, 500);
  CUSTOM = { severe: clean(c && c.severe), rude: clean(c && c.rude), allow: clean(c && c.allow) };
  CUSTOM.n = { severe: CUSTOM.severe.map(normWord).filter(Boolean), rude: CUSTOM.rude.map(normWord).filter(Boolean), allow: new Set(CUSTOM.allow.map((w) => norm(w).replace(/[^a-z]/g, ''))) };
  return getCustomWords();
}
export function getCustomWords() { return { severe: CUSTOM.severe, rude: CUSTOM.rude, allow: CUSTOM.allow }; }
// Why a message was flagged (for the owner's "test a message" box).
export function explain(text) {
  for (const w0 of pieces(text)) for (const w of [w0, collapse(w0)]) {
    if (SAFE.has(w) || (CUSTOM.n && CUSTOM.n.allow.has(w0))) continue;
    const sv = SEVERE.find((r) => r.test(w)); if (sv) return { level: 2, word: w0, rule: 'built-in slur / f-word list' };
    if (CUSTOM.n && CUSTOM.n.severe.some((c) => w.includes(c))) return { level: 2, word: w0, rule: 'your punished words' };
    if (WORDS.has(w)) return { level: SEVERE.some((r) => r.test(w)) ? 2 : 1, word: w0, rule: 'built-in word list' };
    if (CUSTOM.n && CUSTOM.n.rude.some((c) => w === c || (c.length >= 5 && w.includes(c)))) return { level: 1, word: w0, rule: 'your blocked words' };
    if (RUDE.some((r) => r.test(w))) return { level: 1, word: w0, rule: 'built-in rude words' };
  }
  return { level: badLevel(text), word: '', rule: '' };
}
function pieces(text) {
  const words = norm(text).split(/\s+/).map((w) => w.replace(/[^a-z]/g, '')).filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    out.push(words[i]);
    if (words[i].length <= 2) { let j = i, run = ''; while (j < words.length && words[j].length <= 2) run += words[j++]; if (j - i >= 2) out.push(run); }
  }
  return out;
}
export function badLevel(text) {
  let lvl = 0;
  // Starred-out words: "f*ck", "n*gga", "sh*t" (each * stands for one or two letters).
  for (const tok of String(text).toLowerCase().split(/\s+/)) {
    if (!/[a-z]\*+[a-z]/.test(tok)) continue;
    const re = new RegExp('^' + tok.replace(/[^a-z*]/g, '').replace(/\*+/g, '[a-z]{1,2}') + '$');
    for (const w of WORDLIST()) if (re.test(w)) { const l = SEVERE.some((r) => r.test(w)) ? 2 : 1; if (l > lvl) lvl = l; }
  }
  for (const w0 of pieces(text)) {
    if (CUSTOM.n && CUSTOM.n.allow.has(w0)) continue;
    for (const w of [w0, collapse(w0)]) {
      if (SAFE.has(w) || SAFE.has(w0)) continue;
      if (SEVERE.some((r) => r.test(w))) return 2;
      if (CUSTOM.n && CUSTOM.n.severe.some((c) => w.includes(c))) return 2;
      if (CUSTOM.n && CUSTOM.n.rude.some((c) => w === c || (c.length >= 5 && w.includes(c)))) lvl = Math.max(lvl, 1);
      if (WORDS.has(w)) lvl = Math.max(lvl, SEVERE.some((r) => r.test(w)) ? 2 : 1);
      if (RUDE.some((r) => r.test(w))) lvl = Math.max(lvl, 1);
    }
  }
  return lvl;
}
export function badText(text) { return badLevel(text) > 0; }
// For usernames and nicknames: also check the name with _ - . removed, since names have no spaces.
export function badName(name) { const n = String(name); return badText(n) || badText(n.replace(/[_\-.]+/g, '')) || badText(n.replace(/[_\-.]+/g, ' ')); }
const LINK = /(https?:\/\/|www\.|discord\.gg|\b[a-z0-9-]{2,}\.(com|net|org|gg|io|xyz|ly|me|co|app|dev|tv|ru|cn|info|link|site|club|shop)\b)/i;
const EMAIL = /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i;

export function cleanLine(raw) {
  return String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠﻿<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
}

/* ctx: { scope: 'casino' | 'games', cid, nick, ip, st } where st is a small object kept on the connection (rate limit state).
   Returns { ok: true, text } or { err: 'why' }. */
import { spamCheck } from './antispam.js';
export function chatSay(ctx, raw, now) {
  now = now || Date.now();
  const text = cleanLine(raw);
  if (!text) return { err: '' };
  const st = ctx.st || (ctx.st = {});
  { const sp = spamCheck(ctx.cid ? String(ctx.cid) : (ctx.ip ? 'ip:' + ctx.ip : ''), ctx.nick, text, { staff: !!ctx.staff }); if (sp) return { err: sp.err, muted: sp.muted || 0 }; }
  st.tok = Math.min(3, (st.tok == null ? 3 : st.tok) + (now - (st.at || now)) / 2500); st.at = now;
  if (st.tok < 1) return { err: 'Slow down a little.' };
  if (st.last === text && now - (st.lastAt || 0) < 12000) return { err: 'You just said that.' };
  if (LINK.test(text) || EMAIL.test(text)) return { err: 'Links and emails are not allowed in chat.' };
  if (/\d[\d\s().-]{6,}\d/.test(text)) return { err: 'Do not share phone numbers or other personal details.' };
  const lvl = badLevel(text);
  if (lvl) { if (lvl === 2 && ctx.scope === 'casino') { reportFlag({ scope: 'casino', cid: ctx.cid, user: ctx.nick, ip: ctx.ip, text }); return { err: 'That message had a blocked word. You are banned for 15 minutes. You can appeal on the ban screen.' }; } return { err: 'That message has words that are not allowed here.' }; }
  if (/(.)\1{9,}/.test(text)) return { err: 'Try fewer repeated letters.' };
  let why = ''; try { why = ext ? ext(ctx, text) || '' : ''; } catch (e) {}
  if (why) return { err: why };
  st.tok -= 1; st.last = text; st.lastAt = now;
  const mid = (++midN).toString(36) + Math.random().toString(36).slice(2, 5);
  recent.push({ at: now, scope: ctx.scope, place: String(ctx.place || ''), cid: String(ctx.cid || ''), nick: String(ctx.nick || ''), text, mid });
  if (recent.length > RECENT_MAX) recent.splice(0, recent.length - RECENT_MAX);
  return { ok: true, text, mid };
}

// Chat reports: the reported line and what was said around it in the same place.
export function findLine(mid) { mid = String(mid || ''); for (let i = recent.length - 1; i >= 0; i--) if (recent[i].mid === mid) return recent[i]; return null; }
export function lineContext(line, before, after) {
  const i = recent.indexOf(line); if (i < 0) return [line];
  const same = (x) => x.scope === line.scope && x.place === line.place;
  const out = []; for (let k = i - 1; k >= 0 && out.length < (before || 8); k--) if (same(recent[k])) out.unshift(recent[k]);
  out.push(line); let n = 0; for (let k = i + 1; k < recent.length && n < (after || 4); k++) if (same(recent[k])) { out.push(recent[k]); n++; }
  return out;
}
