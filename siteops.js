// Site operations: sitewide news, public status, browser error reports, rate limits, and mod applications.
// server.js hands this module the pieces it needs (settings, saving, sessions); nothing here touches game state.

const DAY = 86400000;
const TAGS = ['new', 'fix', 'event', 'info'];

const DEFAULT_NEWS = [
  { id: 'n-news', ts: Date.UTC(2026, 10, 26, 18), tag: 'new', title: 'One What\'s New page for the whole site', body: 'News from ScrollHub and the casino now lives in one place. The little board in the casino lobby shows the same list.' },
  { id: 'n-apply', ts: Date.UTC(2026, 10, 26, 18), tag: 'new', title: 'Apply to be a moderator', body: 'Want to help run ScrollHub? Tell us how you plan to contribute. Every application gets read.', link: { label: 'Become a mod', url: '#/apply' } },
  { id: 'n-report', ts: Date.UTC(2026, 10, 26, 18), tag: 'new', title: 'Report button and status page', body: 'Report a player or a problem from the profile menu. The Status page shows whether games are up.', link: { label: 'See site status', url: '#/status' } },
  { id: 'n-app', ts: Date.UTC(2026, 10, 26, 18), tag: 'new', title: 'Install ScrollHub as an app', body: 'Use Install app in the profile menu. The hub opens like an app and shows a friendly page when you are offline.' },
  { id: 'n-hs', ts: Date.UTC(2026, 10, 24, 18), tag: 'new', title: 'Arcade high scores', body: 'A board in the casino Arcade shows the best round per game. Press E on it for every top ten.' },
  { id: 'n-duel', ts: Date.UTC(2026, 10, 24, 18), tag: 'new', title: 'Duel board', body: 'See every open duel on the casino floor from one board.' },
  { id: 'n-bar', ts: Date.UTC(2026, 10, 22, 18), tag: 'fix', title: 'Bartender serves drinks', body: 'Order at the casino bar and the bartender really pours it.' },
  { id: 'n-phone', ts: Date.UTC(2026, 10, 22, 18), tag: 'fix', title: 'Casino phone layout', body: 'The casino buttons no longer run off the edge of small screens.' },
  { id: 'n-world', ts: Date.UTC(2026, 10, 20, 18), tag: 'new', title: 'Games hub world', body: 'A much bigger world with eight regions, signposts and a minimap (M).' },
];

const GAME_NAMES = [['bw', 'Bedwars'], ['race', 'Scroll Racing'], ['royale', 'Scroll Royale'], ['ctf', 'Capture the Flag'], ['spleef', 'TNT Spleef'], ['hide', 'Prop Hunt'], ['duel', 'Duels'], ['murder', 'Murder Mystery'], ['build', 'Build Battle'], ['casino', 'Casino']];

export const APP_QUESTIONS = [
  { id: 'discord', label: 'Your Discord username', hint: 'So we can reach you if you are accepted.', min: 2, max: 40, kind: 'line' },
  { id: 'online', label: 'When are you usually online?', hint: 'Days, hours and your time zone.', min: 5, max: 160, kind: 'line' },
  { id: 'why', label: 'Why do you want to be a mod?', hint: '', min: 30, max: 700, kind: 'text' },
  { id: 'plan', label: 'How do you plan to contribute?', hint: 'Be specific: what will you do each week to help ScrollHub?', min: 30, max: 700, kind: 'text' },
  { id: 'exp', label: 'Have you moderated or helped run a server or community before?', hint: 'Optional. Say where and what you did.', min: 0, max: 500, kind: 'text' },
  { id: 'spam', label: 'A player keeps spamming chat after being asked to stop. What do you do?', hint: '', min: 20, max: 500, kind: 'text' },
  { id: 'friend', label: 'A friend of yours breaks a rule. What do you do?', hint: '', min: 20, max: 500, kind: 'text' },
  { id: 'extra', label: 'Anything else we should know?', hint: 'Optional.', min: 0, max: 500, kind: 'text' },
];

const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r/g, '').trim().slice(0, n);

export function createSiteOps(ctx) {
  const { admin, saveState, resolveSession, sendJson, readBody, clientIp, audit, logEvent } = ctx;
  const alert = (o) => { try { ctx.staffAlert && ctx.staffAlert(o); } catch (e) {} };
  let lastErrAlert = 0;
  const st = () => admin.settings;

  // ------------------------------------------------------------ rate limits
  const hits = new Map();
  function tooMany(key, max, windowMs) {
    const now = Date.now(); let a = hits.get(key);
    if (!a) { a = []; hits.set(key, a); }
    while (a.length && a[0] <= now - windowMs) a.shift();
    if (a.length >= max) return Math.max(1, Math.ceil((a[0] + windowMs - now) / 1000));
    a.push(now); return 0;
  }
  setInterval(() => { const cut = Date.now() - 3600000; for (const [k, a] of hits) { if (!a.length || a[a.length - 1] < cut) hits.delete(k); } }, 300000).unref();
  const who = (req) => clientIp(req) + '|' + String(req.headers['authorization'] || req.headers['x-sh-token'] || '').slice(-20);
  const RULES = [
    ['POST', '/api/auth/signup', 'signup', 30, 3600000, 'ip', 'Too many accounts were made from this network. Try again in a little while.'],
    ['POST', '/api/auth/login', 'login', 60, 600000, 'ip', 'Too many sign-in tries. Wait a bit and try again.'],
    ['POST', '/api/chat/send', 'chat', 45, 60000, 'who', 'You are sending messages too fast. Slow down for a moment.'],
    ['POST', '/api/dm/send', 'dm', 45, 60000, 'who', 'You are sending messages too fast. Slow down for a moment.'],
    ['POST', '/api/social/report', 'report', 8, 600000, 'who', 'You have sent a lot of reports. Give us a little while to read them.'],
    ['POST', '/api/friends/add', 'friend', 30, 600000, 'who', 'Too many friend requests. Try again in a few minutes.'],
    ['POST', '/api/apply', 'apply', 4, 3600000, 'who', 'You already sent an application a moment ago.'],
    ['POST', '/api/appeal', 'appeal', 6, 3600000, 'ip', 'You have sent a lot of appeals. Wait a little.'],
    ['POST', '/api/client-error', 'cerr', 20, 60000, 'ip', 'Slow down.'],
    ['POST', '/api/push/subscribe', 'psub', 20, 3600000, 'who', 'Too many tries. Wait a little.'],
    ['POST', '/api/auth/recover', 'recover', 30, 600000, 'ip', 'Too many recovery tries. Wait a bit and try again.'],
    ['POST', '/api/auth/recovery-code', 'rcode', 10, 600000, 'who', 'Wait a little before making another code.'],
    ['POST', '/api/push/test', 'ptest', 5, 600000, 'who', 'Wait a moment before sending another test.'],
  ];
  // Returns true (and answers 429) when this request is over its limit.
  function guard(req, res, url) {
    for (const r of RULES) {
      if (req.method !== r[0] || url !== r[1]) continue;
      const wait = tooMany(r[2] + '|' + (r[5] === 'ip' ? clientIp(req) : who(req)), r[3], r[4]);
      if (!wait) return false;
      res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': String(wait), 'cache-control': 'no-store' });
      res.end(JSON.stringify({ error: 'rate', message: r[6], retryAfter: wait }));
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ news
  function newsList() {
    if (!Array.isArray(st().news)) st().news = DEFAULT_NEWS.map((n) => ({ ...n, by: 'ScrollHub' }));
    for (const n of st().news) { const d = DEFAULT_NEWS.find((x) => x.id === n.id); if (d && d.link && !n.link && !n.linkEdited) { n.link = d.link; n.body = d.body; } }
    return st().news;
  }

  // ------------------------------------------------------------ browser errors (memory only)
  const errs = new Map();
  function noteError(b, ip) {
    const msg = clean(b.msg, 240); if (!msg || /^script error\.?$/i.test(msg)) return false;
    const src = clean(b.src, 160).replace(/^https?:\/\/[^/]+/, ''), line = parseInt(b.line, 10) || 0;
    const key = msg.slice(0, 120) + '|' + src + '|' + line, now = Date.now();
    let e = errs.get(key);
    if (!e) { if (errs.size >= 150) { const old = [...errs.entries()].sort((a, c) => a[1].last - c[1].last)[0]; if (old) errs.delete(old[0]); } e = { key, msg, src, line, col: parseInt(b.col, 10) || 0, stack: clean(b.stack, 900), page: clean(b.page, 120), count: 0, first: now, last: now, ips: new Set() }; errs.set(key, e); }
    if (e.count === 0 && now - lastErrAlert > 300000) { lastErrAlert = now; alert({ channel: 'errors', text: '⚠️ New browser error: ' + msg.slice(0, 160) + (src ? ' (' + src + (line ? ':' + line : '') + ')' : '') + (e.page ? ' on ' + e.page : '') }); }
    e.count++; e.last = now; e.page = clean(b.page, 120) || e.page; if (e.ips.size < 200) e.ips.add(ip);
    return true;
  }

  // ------------------------------------------------------------ mod applications
  const apps = () => { if (!Array.isArray(st().modApps)) st().modApps = []; return st().modApps; };
  const appsOpen = () => st().appsOpen !== false;
  function ping(text) {
    const url = process.env.APPLICATIONS_WEBHOOK_URL || process.env.SUBMISSIONS_WEBHOOK_URL;
    if (!url || !/^https:\/\//.test(url)) return;
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: String(text).replace(/[@`]/g, '').slice(0, 400) }), signal: ctl.signal }).catch(() => {}).finally(() => clearTimeout(t));
  }

  // ------------------------------------------------------------ public routes
  async function handle(url, req, res) {
    if (url === '/api/news' && req.method === 'GET') {
      const l = newsList().slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.ts - a.ts).slice(0, 40);
      res.writeHead(200, { 'Content-Type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, news: l.map((n) => ({ id: n.id, ts: n.ts, tag: n.tag, title: n.title, body: n.body, pin: !!n.pin, link: n.link || null })) }));
      return true;
    }
    if (url === '/api/status' && req.method === 'GET') {
      const off = st().gamesOff || {}, now = Date.now();
      const maint = !!st().maintenance;
      const services = [{ id: 'site', name: 'ScrollHub website', state: maint ? 'maint' : 'up' }];
      for (const [k, n] of GAME_NAMES) services.push({ id: k, name: n, state: maint ? 'maint' : off[k] ? 'off' : 'up' });
      const hourAgo = now - 3600000; let recent = 0; for (const e of errs.values()) if (e.last > hourAgo) recent += e.count;
      const online = ctx.onlineCount ? ctx.onlineCount() : 0;
      res.writeHead(200, { 'Content-Type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, now, uptimeSec: Math.round(process.uptime()), maintenance: maint, online, durable: !!ctx.durable, errorsLastHour: recent, services, announcement: st().announcement || '' }));
      return true;
    }
    if (url === '/api/client-error' && req.method === 'POST') {
      const b = await readBody(req); noteError(b, clientIp(req));
      res.writeHead(204); res.end(); return true;
    }
    if (url === '/api/appeal') { await handleAppeal(req, res); return true; }
    if (url === '/api/apply' && req.method === 'GET') {
      let me = null; try { me = await resolveSession(req); } catch (e) {}
      const mine = me ? apps().filter((a) => a.user.toLowerCase() === me.username.toLowerCase()).sort((a, b) => b.ts - a.ts)[0] : null;
      sendJson(res, 200, { ok: true, open: appsOpen(), signedIn: !!me, isStaff: !!(me && me.role), questions: APP_QUESTIONS, mine: mine ? { status: mine.status, ts: mine.ts, decidedAt: mine.decidedAt || 0, note: mine.status === 'pending' ? '' : (mine.note || '') } : null });
      return true;
    }
    if (url === '/api/apply' && req.method === 'POST') {
      let me = null; try { me = await resolveSession(req); } catch (e) {}
      if (!me) { sendJson(res, 401, { error: 'signin', message: 'Sign in to your ScrollHub account to apply.' }); return true; }
      if (me.role) { sendJson(res, 200, { error: 'staff', message: 'You are already on the team.' }); return true; }
      if (!appsOpen()) { sendJson(res, 200, { error: 'closed', message: 'Applications are closed right now. Check back soon.' }); return true; }
      const body = await readBody(req), a = (body && body.answers) || {}, list = apps(), now = Date.now();
      const mine = list.filter((x) => x.user.toLowerCase() === me.username.toLowerCase()).sort((x, y) => y.ts - x.ts)[0];
      if (mine && mine.status === 'pending') { sendJson(res, 200, { error: 'pending', message: 'You already have an application waiting. We will get to it.' }); return true; }
      if (mine && mine.status === 'denied' && now - (mine.decidedAt || mine.ts) < 7 * DAY) { sendJson(res, 200, { error: 'wait', message: 'You can apply again 7 days after your last answer.' }); return true; }
      const answers = {};
      for (const q of APP_QUESTIONS) {
        const v = clean(a[q.id], q.max);
        if (v.length < q.min) { sendJson(res, 200, { error: 'short', field: q.id, message: q.min <= 5 ? 'Please answer: ' + q.label : 'Write a bit more for "' + q.label + '" (at least ' + q.min + ' characters).' }); return true; }
        if (v) answers[q.id] = v;
      }
      const rec = { id: 'a' + now.toString(36) + Math.floor(Math.random() * 1296).toString(36), user: me.username, ts: now, answers, status: 'pending', note: '', by: '', decidedAt: 0 };
      list.unshift(rec);
      if (list.length > 300) { for (let i = list.length - 1; i >= 0 && list.length > 300; i--) if (list[i].status !== 'pending') list.splice(i, 1); }
      try { logEvent('apply', me.username, 'mod application'); } catch (e) {}
      ping('New mod application from ' + me.username + '. Read it in Admin tools > Mod applications.');
      alert({ channel: 'applications', text: '📝 New mod application from ' + me.username + '. Review it in Admin tools, People, Mod applications.', push: true, topOnly: true, title: 'New mod application', body: me.username + ' wants to be a mod', url: '/hub/#/admin/apps' });
      await saveState().catch(() => {});
      sendJson(res, 200, { ok: true });
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ auto-moderation flags and appeals
  // Every automatic punishment (and every staff ban someone appeals) is a "flag": what they said,
  // where, the punishment, and their appeal. The owner reads them in Admin tools > Appeals.
  const flags = () => (st().flags = Array.isArray(st().flags) ? st().flags : []);
  const fid = () => 'f' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  const tok = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
  function keepFlags() { const l = flags(); if (l.length > 400) l.splice(400); }
  async function flag(rec) {
    try {
      const now = Date.now(), scope = rec.scope === 'discord' ? 'discord' : 'casino';
      let user = String(rec.user || '').slice(0, 40), guest = true;
      if (user && ctx.accountByName) { const a = await ctx.accountByName(user).catch(() => null); if (a && (!rec.cid || !a.id || a.id === rec.cid || scope === 'discord')) { user = a.username; guest = false; } }
      if (!guest && ctx.roleForName && await ctx.roleForName(user)) return;          // staff are never auto-punished
      const mins = scope === 'discord' ? 25 : 15, until = rec.until || now + mins * 60000;
      const f = { id: fid(), token: tok(), scope, kind: scope === 'discord' ? 'mute' : 'ban', user, uid: String(rec.uid || rec.cid || ''), ip: String(rec.ip || ''), guest, text: clean(rec.text, 300), at: now, until, mins, status: 'active', appeal: null, note: '', by: 'AutoMod' };
      if (scope === 'casino') {
        const reason = 'Blocked word in the casino chat (' + mins + ' min)';
        if (!guest && ctx.setAccountBan) await ctx.setAccountBan(user, { until, reason, by: 'AutoMod' });
        if (rec.cid && ctx.worldKick) { try { ctx.worldKick(rec.cid, mins * 60000); } catch (e) {} }
        else if (f.ip) { admin.bansByIp[f.ip] = { nickname: user || 'Guest', reason, ts: now, until, flag: f.id }; }
      }
      flags().unshift(f); keepFlags();
      try { logEvent('automod', user || 'Guest', scope + ': ' + f.text.slice(0, 80)); } catch (e) {}
      alert({ channel: 'reports', text: '🚫 AutoMod: ' + (user || 'a guest') + ' ' + (scope === 'discord' ? 'muted 25 min in Discord' : 'banned 15 min from the casino') + ' for: "' + f.text.slice(0, 120) + '"', topOnly: true });
      await saveState().catch(() => {});
    } catch (e) {}
  }
  // The appeal handle for someone who is banned right now (the login screen and the guest ban screen use it).
  function appealFor(match, ban) {
    const now = Date.now();
    let f = flags().find((x) => match(x) && (x.status === 'active' || x.status === 'appealed') && (!x.until || x.until > now));
    if (!f && ban) {   // a staff ban with no flag yet: make one so it can be appealed
      f = { id: fid(), token: tok(), scope: 'ban', kind: 'ban', user: ban.user || '', uid: '', ip: ban.ip || '', guest: !ban.user, text: clean(ban.reason || 'Banned by staff', 300), at: ban.ts || now, until: ban.until || 0, mins: 0, status: 'active', appeal: null, note: '', by: ban.by || 'staff' };
      flags().unshift(f); keepFlags(); saveState().catch(() => {});
    }
    return f ? { id: f.id, token: f.token, scope: f.scope, text: f.text, until: f.until, appealed: !!f.appeal, status: f.status, note: f.note || '' } : null;
  }
  const appealForUser = (username, ban) => appealFor((x) => !x.guest && x.kind === 'ban' && x.user.toLowerCase() === String(username).toLowerCase(), ban && { ...ban, user: username });
  const appealForIp = (ip, ban) => appealFor((x) => x.guest && x.kind === 'ban' && x.ip === ip, ban && { ...ban, ip });
  async function lift(f) {
    if (f.kind === 'mute') { try { ctx.dcUnmute && ctx.dcUnmute(f.uid); } catch (e) {} }
    else if (f.guest) { if (f.ip && admin.bansByIp[f.ip]) delete admin.bansByIp[f.ip]; }
    else if (ctx.setAccountBan) await ctx.setAccountBan(f.user, null);
  }
  async function handleAppeal(req, res) {
    const body = req.method === 'POST' ? await readBody(req) : {};
    let me = null; try { me = await resolveSession(req); } catch (e) {}
    if (req.method === 'GET') {
      if (!me) { sendJson(res, 200, { ok: true, items: [] }); return; }
      const mine = flags().filter((x) => !x.guest && x.user.toLowerCase() === me.username.toLowerCase()).slice(0, 8);
      sendJson(res, 200, { ok: true, items: mine.map((x) => ({ id: x.id, scope: x.scope, kind: x.kind, text: x.text, at: x.at, until: x.until, status: x.status, appealed: !!x.appeal, note: x.note || '' })) });
      return;
    }
    const f = flags().find((x) => x.id === String(body.id || ''));
    const okWho = f && ((body.token && body.token === f.token) || (me && !f.guest && f.user.toLowerCase() === me.username.toLowerCase()));
    if (!okWho) { sendJson(res, 200, { error: 'gone', message: 'That appeal link has expired. Sign in again to see your ban.' }); return; }
    if (f.appeal) { sendJson(res, 200, { error: 'done', message: 'You already sent an appeal for this. The owner will read it.' }); return; }
    const text = clean(body.text, 600);
    if (text.length < 10) { sendJson(res, 200, { error: 'short', message: 'Tell us a bit more (at least 10 characters).' }); return; }
    f.appeal = { text, at: Date.now() }; f.status = 'appealed';
    alert({ channel: 'reports', text: '📨 Appeal from ' + (f.user || 'a guest') + ': "' + text.slice(0, 160) + '" (flagged for: "' + f.text.slice(0, 80) + '"). Admin tools > Appeals.', push: true, topOnly: true, title: 'New appeal', body: (f.user || 'A guest') + ' appealed' });
    await saveState().catch(() => {});
    sendJson(res, 200, { ok: true });
  }

  // ------------------------------------------------------------ staff actions (called from handleStaff)
  async function staff(action, body, w) {
    const top = w.role === 'owner' || w.role === 'coowner';
    const no = { error: 'owner only', message: 'Only the owner or a co-owner can do that.' };
    if (action === 'errors.list') {
      return { ok: true, items: [...errs.values()].sort((a, b) => b.last - a.last).slice(0, 80).map((e) => ({ msg: e.msg, src: e.src, line: e.line, col: e.col, stack: e.stack, page: e.page, count: e.count, first: e.first, last: e.last, people: e.ips.size })) };
    }
    if (action === 'errors.clear') { if (!top) return no; errs.clear(); audit(w, 'errors.clear', '', 'cleared browser error reports'); return { ok: true }; }
    if (action === 'news.save') {
      if (!top) return no;
      const title = clean(body.title, 80), text = clean(body.body, 600), tag = TAGS.includes(body.tag) ? body.tag : 'info';
      if (title.length < 3) return { error: 'short', message: 'Give it a title.' };
      const lu = clean(body.linkUrl, 200), ll = clean(body.linkLabel, 30) || 'Open';
      if (lu && !/^#\/[a-z0-9\/_-]{1,40}$/i.test(lu) && !/^https:\/\/[^\s]{4,190}$/i.test(lu)) return { error: 'badlink', message: 'The link must be a page like #/apply or a full https:// address.' };
      const link = lu ? { label: ll, url: lu } : null;
      const l = newsList(); let n = body.id ? l.find((x) => x.id === String(body.id)) : null;
      if (n) { n.title = title; n.body = text; n.tag = tag; n.pin = !!body.pin; n.link = link; n.linkEdited = true; audit(w, 'news.save', n.id, 'edited: ' + title); }
      else { n = { id: 'n' + Date.now().toString(36), ts: Date.now(), tag, title, body: text, pin: !!body.pin, link, by: w.username }; l.unshift(n); if (l.length > 80) l.length = 80; audit(w, 'news.save', n.id, 'posted: ' + title); }
      await saveState().catch(() => {}); return { ok: true, id: n.id };
    }
    if (action === 'news.delete') {
      if (!top) return no; const l = newsList(), i = l.findIndex((x) => x.id === String(body.id));
      if (i < 0) return { error: 'gone', message: 'That post is already gone.' };
      audit(w, 'news.delete', l[i].id, l[i].title); l.splice(i, 1); await saveState().catch(() => {}); return { ok: true };
    }
    if (action === 'flags.list') {
      if (w.role !== 'owner' && w.role !== 'coowner') return no;
      return { ok: true, items: flags().slice(0, 200).map((x) => ({ id: x.id, scope: x.scope, kind: x.kind, user: x.user, guest: x.guest, text: x.text, at: x.at, until: x.until, mins: x.mins, status: x.status, appeal: x.appeal, note: x.note, by: x.by, decidedBy: x.decidedBy || '' })) };
    }
    if (action === 'flags.decide') {
      if (w.role !== 'owner' && w.role !== 'coowner') return no;
      const f = flags().find((x) => x.id === String(body.id));
      if (!f) return { error: 'gone', message: 'That flag is gone.' };
      const s2 = body.status === 'accepted' ? 'lifted' : body.status === 'denied' ? 'denied' : null;
      if (!s2) return { error: 'bad', message: 'Pick accept or deny.' };
      if (s2 === 'lifted') await lift(f);
      f.status = s2; f.note = clean(body.note, 300); f.decidedBy = w.username; f.decidedAt = Date.now();
      audit(w, 'appeal.' + s2, f.user || 'guest', f.text.slice(0, 80)); await saveState().catch(() => {}); return { ok: true };
    }
    if (action === 'flags.delete') {
      if (w.role !== 'owner' && w.role !== 'coowner') return no;
      const l = flags(), i = l.findIndex((x) => x.id === String(body.id)); if (i >= 0) l.splice(i, 1); await saveState().catch(() => {}); return { ok: true };
    }
    if (action === 'apps.list') {
      if (!top) return no;
      return { ok: true, open: appsOpen(), questions: APP_QUESTIONS, items: apps().slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || b.ts - a.ts).slice(0, 120) };
    }
    if (action === 'apps.open') { if (!top) return no; st().appsOpen = !!body.open; audit(w, 'apps.open', '', st().appsOpen ? 'applications opened' : 'applications closed'); await saveState().catch(() => {}); return { ok: true, open: st().appsOpen }; }
    if (action === 'apps.decide') {
      if (!top) return no; const a = apps().find((x) => x.id === String(body.id));
      if (!a) return { error: 'gone', message: 'That application is gone.' };
      const s = ['accepted', 'denied', 'waitlist', 'pending'].includes(body.status) ? body.status : null; if (!s) return { error: 'bad', message: 'Pick a decision.' };
      a.status = s; a.note = clean(body.note, 300); a.by = w.username; a.decidedAt = s === 'pending' ? 0 : Date.now();
      // Accepting makes them a moderator straight away (never lowers a co-owner or the owner).
      if (s === 'accepted' && ctx.setRole) { try { const cur = ctx.roleForName ? await ctx.roleForName(a.user) : null; if (!cur) { await ctx.setRole(a.user, 'mod'); a.modded = true; } } catch (e) {} }
      audit(w, 'apps.decide', a.user, s + (a.note ? ': ' + a.note : '')); await saveState().catch(() => {}); return { ok: true };
    }
    if (action === 'apps.delete') {
      if (!top) return no; const l = apps(), i = l.findIndex((x) => x.id === String(body.id));
      if (i < 0) return { ok: true }; audit(w, 'apps.delete', l[i].user, 'deleted application'); l.splice(i, 1); await saveState().catch(() => {}); return { ok: true };
    }
    return { error: 'unknown', message: 'Unknown action.' };
  }

  return { guard, handle, staff, newsList, appsOpen, flag, appealForUser, appealForIp };
}
