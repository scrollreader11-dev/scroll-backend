/* New Casino Reveal: the owner arms a timed switch in the admin panel. At that moment every
   player in the old casino watches it tear itself apart, the new casino falls into place around
   them, and from then on /casino serves the new one.
   State lives in the KV store so a restart keeps it:
     { armed: bool, at: ms when the reveal starts, live: true once it has finished } */
import { kvGet, kvSet } from './casino.js';

const KEY = 'sh:creveal';
const REVEAL_MS = 320000;  // THE SWITCH: 5 minutes in the old casino, then about 20 seconds landing in the new one
export const SWITCH_LEN = 300000;   // the part that plays in the old casino
export const GRAND_PRIZE = 1000000; // paid once per account by /api/casino/reveal-claim
let st = { armed: false, at: 0, live: false, by: '' };

export async function initReveal() { try { const v = await kvGet(KEY); if (v && typeof v === 'object') st = { ...st, ...v }; } catch (e) {} }
function save() { kvSet(KEY, st).catch(() => {}); }
function tickLive() { if (st.armed && !st.live && st.at && Date.now() >= st.at + REVEAL_MS) { st.live = true; save(); } }

// True while the switch event is playing in the old casino (a little either side).
export function revealRunning() { return !!(st.armed && !st.live && st.at && Date.now() >= st.at - 10000 && Date.now() <= st.at + REVEAL_MS + 5000); }
// The Grand Opening prize can be claimed from the end of the event until 30 minutes after it.
export function revealClaim() { tickLive(); const open = !!(st.armed && st.at && Date.now() >= st.at + SWITCH_LEN - 30000 && Date.now() <= st.at + REVEAL_MS + 1800000); return { open, at: st.at, amount: GRAND_PRIZE }; }
export function revealLive() { tickLive(); return !!st.live; }
// /casino2 is hidden until the reveal is about to start, so nobody finds the new casino early.
export function revealOpen() { tickLive(); return st.live || (st.armed && st.at && Date.now() >= st.at - 5000); }
export function revealPublic() { tickLive(); return { ok: true, armed: !!st.armed, at: st.armed ? st.at : 0, live: !!st.live, len: SWITCH_LEN, now: Date.now(), by: st.armed ? st.by : '', look: st.armed ? st.look || null : null }; }

export function revealAdmin(action, body, who, look) {
  tickLive();
  if (action === 'reveal.state') return { ok: true, ...st, now: Date.now() };
  if (action === 'reveal.arm') {
    let at = Number(body.at) || 0;
    if (!at || at < Date.now() + 3000) at = Date.now() + 3000;          // "now" means in 3 seconds, so every screen starts together
    if (at > Date.now() + 1000 * 3600 * 24 * 60) return { error: 'too-far', message: 'Pick a time in the next 60 days.' };
    st = { armed: true, at, live: false, by: who || '', look: look || null }; save();
    return { ok: true, ...st, now: Date.now() };
  }
  if (action === 'reveal.disarm') { if (st.live) return { error: 'live', message: 'The new casino is already live. Use Reset to bring the old one back.' }; st = { ...st, armed: false }; save(); return { ok: true, ...st, now: Date.now() }; }
  if (action === 'reveal.reset') { st = { armed: false, at: 0, live: false, by: '' }; save(); return { ok: true, ...st, now: Date.now() }; }
  return { error: 'unknown' };
}

// ---------------------------------------------------------------- site countdown
// A big "time till the event" countdown the owner can show across the whole site.
const CKEY = 'sh:countdown';
let cd = { on: false, title: 'The New Casino', sub: 'Something big is coming to the casino.', at: 0, useReveal: true };
export async function initCountdown() { try { const v = await kvGet(CKEY); if (v && typeof v === 'object') cd = { ...cd, ...v }; } catch (e) {} }
function cdAt() { return cd.useReveal && st.armed && st.at ? st.at : cd.at; }
export function countdownPublic() { tickLive(); const at = cdAt(); return { ok: true, on: !!(cd.on && at), title: cd.title, sub: cd.sub, at: at || 0, live: !!st.live, now: Date.now() }; }
export function countdownAdmin(action, body) {
  if (action === 'countdown.state') return { ...countdownPublic(), raw: cd };
  if (action === 'countdown.set') {
    const title = String(body.title || '').trim().slice(0, 60), sub = String(body.sub || '').trim().slice(0, 140);
    cd = { on: !!body.on, title: title || 'The New Casino', sub, at: Number(body.at) || 0, useReveal: !!body.useReveal };
    if (cd.on && !cdAt()) return { error: 'no-time', message: 'Pick a time, or arm the reveal and use its time.' };
    kvSet(CKEY, cd).catch(() => {}); return { ...countdownPublic(), raw: cd };
  }
  return { error: 'unknown' };
}
