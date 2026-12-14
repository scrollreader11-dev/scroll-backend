/* Typed chat for the casino and for Games (Bedwars and its lobbies).
   Every typed line goes through chatSay(): clean it up, rate limit it, refuse links / contact details / bad words,
   then ask server.js (ban, timeout, mute, the admin word list, the on/off switches). Nothing reaches other
   players unless it passes. Refusals go back to the sender only, with a plain reason. */

const MAX_LEN = 100;
const RECENT_MAX = 300;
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
const SQUASH = ['nigger', 'nigga', 'faggot', 'retard', 'chink', 'cunt', 'whore', 'kikes', 'pedophile', 'fuck', 'bitch', 'shit'];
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
// The worst words, checked on the text with every space, dot and symbol removed and repeated
// letters squeezed (so "f.u.u.c.k", "f u c k", "fuuuuck" and "fvck" all match).
const HARD = [
  /f[uvo]+c?k|f[uv]q|fcuk|fuk|mothaf|motherf/,          // the f-word and its spellings
  /nig(?:a|ah|uh|ur|r|er?s?|let)|niga|nibba|nigl|nyga|neeg|kneegr|negr[oa]?s?\b/,     // the n-word and its spellings
  /fag(?!ott?ino)|f[a4]gg|faggot|dyke/, /retard|tard\b/, /kike|chink|spic(?!e|y|k)|coon(?!ey|s?k)|wetback|beaner|tranny/,
  /cunt|whore|slut|bitch|biatch|b[i1]tch|pussy|dick(?!ens|ie|y|ory)|cock(?!pit|roach|tail|atoo|er|le)|penis|vagina|cum(?!ul|b|m|in)|porn|rape(?!s?eed)|pedo|molest|nazi|hitler|kkk|kys/,
  /shit|sh[i1]t|azz?hole|asshole|bastard|wanker|twat|prick/
];
// Real words that would otherwise trip the squeezed check.
const SAFE = /\b(niger|nigeria|nigerian|nigerians|snigger|sniggers|scunthorpe|cocktail|cockpit|peacock|hancock|dickens|shitake|shiitake|therapist|grape|grapes|drape|scrape|cumulative|cucumber|document|circumstance|spice|spicy|raccoon|cocoon|tycoon|scraped|analysis|class|bass|pass|mass|grass)\b/g;
const WORDLIST = () => WORDLIST.l || (WORDLIST.l = [...WORDS].filter((w) => w.length >= 4));
export function badText(text) {
  // Starred-out words: "f*ck", "n*gga", "sh*t" (each * stands for one or two letters).
  for (const tok of String(text).toLowerCase().split(/\s+/)) {
    if (!/[a-z]\*+[a-z]/.test(tok)) continue;
    const re = new RegExp('^' + tok.replace(/[^a-z*]/g, '').replace(/\*+/g, '[a-z]{1,2}') + '$');
    if (WORDLIST().some((w) => re.test(w))) return true;
  }
  const n = norm(text);
  const tokens = n.split(/[^a-z]+/).filter(Boolean);
  if (tokens.some((w) => WORDS.has(w) || WORDS.has(collapse(w)))) return true;
  const squashed = collapse(n.replace(/[^a-z]+/g, ' ').replace(SAFE, ' ').replace(/[^a-z]/g, ''));
  return HARD.some((re) => re.test(squashed)) || SQUASH.some((w) => squashed.includes(collapse(w)));
}
// For usernames and nicknames: same rules, and names are always squashed (no spaces in them anyway).
export function badName(name) { return badText(name); }
const LINK = /(https?:\/\/|www\.|discord\.gg|\b[a-z0-9-]{2,}\.(com|net|org|gg|io|xyz|ly|me|co|app|dev|tv|ru|cn|info|link|site|club|shop)\b)/i;
const EMAIL = /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i;

export function cleanLine(raw) {
  return String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f​-‏‪-‮⁠﻿<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_LEN);
}

/* ctx: { scope: 'casino' | 'games', cid, nick, ip, st } where st is a small object kept on the connection (rate limit state).
   Returns { ok: true, text } or { err: 'why' }. */
export function chatSay(ctx, raw, now) {
  now = now || Date.now();
  const text = cleanLine(raw);
  if (!text) return { err: '' };
  const st = ctx.st || (ctx.st = {});
  st.tok = Math.min(3, (st.tok == null ? 3 : st.tok) + (now - (st.at || now)) / 2500); st.at = now;
  if (st.tok < 1) return { err: 'Slow down a little.' };
  if (st.last === text && now - (st.lastAt || 0) < 12000) return { err: 'You just said that.' };
  if (LINK.test(text) || EMAIL.test(text)) return { err: 'Links and emails are not allowed in chat.' };
  if (/\d[\d\s().-]{6,}\d/.test(text)) return { err: 'Do not share phone numbers or other personal details.' };
  if (badText(text)) { if (ctx.scope === 'casino') { reportFlag({ scope: 'casino', cid: ctx.cid, user: ctx.nick, ip: ctx.ip, text }); return { err: 'That message had a blocked word. You are banned for 15 minutes. You can appeal on the ban screen.' }; } return { err: 'That message has words that are not allowed here.' }; }
  if (/(.)\1{9,}/.test(text)) return { err: 'Try fewer repeated letters.' };
  let why = ''; try { why = ext ? ext(ctx, text) || '' : ''; } catch (e) {}
  if (why) return { err: why };
  st.tok -= 1; st.last = text; st.lastAt = now;
  recent.push({ at: now, scope: ctx.scope, cid: String(ctx.cid || ''), nick: String(ctx.nick || ''), text });
  if (recent.length > RECENT_MAX) recent.splice(0, recent.length - RECENT_MAX);
  return { ok: true, text };
}
