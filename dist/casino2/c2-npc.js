/* Scrolls Casino v2: the people who work and play here.
   Shared logic: the server runs it for everyone (so all players see the same staff), and the
   offline preview runs the same code in the browser.
     dealers   stand behind their table, deal when someone sits down
     guards    hold a door. They step in front of anyone who isn't allowed through and say why,
               and step aside for VIPs (or staff, for staff doors)
     managers  walk their floor, chat to players, and hurry over to congratulate big winners
     patrons   bots who wander between slots, tables and the bar, play, cheer and chat
     sal       the loan shark, behind his desk in the alley
     goons     Sal's collectors: they hunt down players whose loans are overdue */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var C2 = root.C2 = root.C2 || {};
  var M = C2.map, T = M.T;
  // ---------------------------------------------------------------- pathfinding (A* on tiles, 8-way, no corner cutting)
  function walkable(tx, ty, opt) {
    if (tx < 0 || ty < 0 || tx >= M.COLS || ty >= M.ROWS) return false;
    var ch = M.G[ty][tx]; if (ch === '#' || ch === 'R') return false;
    if (BLOCK[ty * M.COLS + tx] && !(opt && opt.ghost)) return false;
    return true;
  }
  var BLOCK = new Uint8Array(M.COLS * M.ROWS);   // tiles taken by big furniture
  var SOLID = { table: [2, 1], bar: [3, 2], pokertable: [2, 1], cashier: [2, 1], fountain: [1, 1], infodesk: [1, 0], vipbar: [3, 0], shark: [1, 0], car: [1, 0], dumpster: [0, 0], slot: [0, 0], slotgold: [0, 0], cabinet: [0, 0], kiosk: [0, 0], pachinko: [0, 0], vpoker: [0, 0], pillar: [0, 0], statue: [0, 0], vault: [1, 0], desk: [1, 0], couch: [1, 0], monitors: [0, 0], safe: [0, 0], locker: [0, 0], kenoseat: [0, 0], rack: [0, 0], booth: [0, 0], mirror: [0, 0], atm: [0, 0], palm: [0, 0], crates: [0, 0], barrel: [0, 0], stage: [2, 0], rocketpad: [1, 0], wheelbig: [0, 0], plant: [0, 0], seat: [0, 0], valet: [0, 0], bench: [0, 0], aquarium: [1, 0], jukebox: [0, 0], vending: [0, 0], popcorn: [0, 0], trophy: [0, 0], pinata: [0, 0] };
  M.PROPS.forEach(function (p) { var s = SOLID[p.k]; if (!s) return; var tx = Math.floor(p.x / T), ty = Math.floor(p.y / T); for (var y = ty - s[1]; y <= ty; y++) for (var x = tx - s[0]; x <= tx + s[0]; x++) if (x >= 0 && y >= 0 && x < M.COLS && y < M.ROWS) BLOCK[y * M.COLS + x] = 1; });
  M.BLOCK = BLOCK; M.walkable = walkable;
  // Collision boxes for players (pixels), from the same furniture list: [halfW, up, down]
  var BOX = { table: [100, 50, 44], bar: [158, 64, 76], pokertable: [130, 56, 56], cashier: [96, 40, 26], fountain: [64, 26, 34], infodesk: [70, 26, 30], vipbar: [150, 40, 24], shark: [70, 28, 22], car: [76, 34, 20], dumpster: [40, 34, 12], slot: [30, 24, 10], slotgold: [30, 24, 10], cabinet: [32, 24, 8], kiosk: [26, 18, 6], pachinko: [26, 18, 6], vpoker: [30, 24, 10], pillar: [18, 14, 8], statue: [18, 12, 8], vault: [50, 30, 10], desk: [60, 26, 14], couch: [56, 26, 14], monitors: [40, 14, 6], safe: [22, 14, 6], locker: [18, 14, 6], kenoseat: [28, 16, 6], rack: [30, 12, 8], booth: [40, 16, 18], mirror: [30, 10, 4], atm: [20, 14, 6], palm: [10, 8, 6], crates: [30, 34, 6], barrel: [16, 14, 6], stage: [110, 36, 28], rocketpad: [60, 16, 24], wheelbig: [12, 10, 16], plant: [14, 12, 6], seat: [14, 12, 6], valet: [24, 22, 10], bench: [40, 10, 6], fireescape: [0, 0, 0], aquarium: [76, 30, 10], jukebox: [26, 18, 8], vending: [28, 18, 8], popcorn: [26, 16, 8], trophy: [27, 16, 8], pinata: [34, 10, 8] };
  M.boxes = M.PROPS.filter(function (p) { return BOX[p.k] && BOX[p.k][0]; }).map(function (p) { var b = BOX[p.k]; return [p.x - b[0], p.y - b[1], p.x + b[0], p.y + b[2], p]; });
  M.PROPS.forEach(function (p) { if (p.k !== 'sign') return; [-162, 162].forEach(function (dx) { M.boxes.push([p.x + dx - 12, p.y + 124, p.x + dx + 12, p.y + 138, p]); var tx = Math.floor((p.x + dx) / T), ty = Math.floor((p.y + 132) / T); BLOCK[ty * M.COLS + tx] = 1; }); });
  M.hitsBox = function (x, y, r) { for (var i = 0; i < M.boxes.length; i++) { var b = M.boxes[i]; if (x + r > b[0] && x - r < b[2] && y + r * .5 > b[1] && y - r * .5 < b[3]) return b[4]; } return null; };

  function key(x, y) { return y * M.COLS + x; }
  var pathCache = {};
  function path(fx, fy, tx, ty, opt) {
    var sx = Math.floor(fx / T), sy = Math.floor(fy / T), ex = Math.floor(tx / T), ey = Math.floor(ty / T);
    if (!walkable(ex, ey, opt)) { var best = null, bd = 1e9; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) if (walkable(ex + dx, ey + dy, opt) && Math.abs(dx) + Math.abs(dy) < bd) { bd = Math.abs(dx) + Math.abs(dy); best = [ex + dx, ey + dy]; } if (!best) return null; ex = best[0]; ey = best[1]; }
    var ck = sx + ',' + sy + '>' + ex + ',' + ey; if (pathCache[ck]) return pathCache[ck].slice();
    var open = [[sx, sy, 0, 0]], came = {}, g = {}, seen = new Uint8Array(M.COLS * M.ROWS), n = 0;
    g[key(sx, sy)] = 0;
    while (open.length && n++ < 6000) {
      var bi = 0; for (var i = 1; i < open.length; i++) if (open[i][3] < open[bi][3]) bi = i;
      var cur = open.splice(bi, 1)[0], cx = cur[0], cy = cur[1];
      if (cx === ex && cy === ey) {
        var out = [], k = key(cx, cy); while (k != null) { out.push([(k % M.COLS) * T + T / 2, Math.floor(k / M.COLS) * T + T / 2]); k = came[k]; }
        out.reverse(); out.shift();
        if (Object.keys(pathCache).length > 400) pathCache = {}; pathCache[ck] = out; return out.slice();
      }
      if (seen[key(cx, cy)]) continue; seen[key(cx, cy)] = 1;
      for (var d = 0; d < 8; d++) {
        var ox = [1, -1, 0, 0, 1, 1, -1, -1][d], oy = [0, 0, 1, -1, 1, -1, 1, -1][d], nx = cx + ox, ny = cy + oy;
        if (!walkable(nx, ny, opt)) continue;
        if (ox && oy && (!walkable(cx + ox, cy, opt) || !walkable(cx, cy + oy, opt))) continue;
        var ng = g[key(cx, cy)] + (ox && oy ? 1.414 : 1), nk = key(nx, ny);
        if (g[nk] == null || ng < g[nk]) { g[nk] = ng; came[nk] = key(cx, cy); open.push([nx, ny, ng, ng + Math.hypot(ex - nx, ey - ny)]); }
      }
    }
    return null;
  }
  C2.path = path;

  // ---------------------------------------------------------------- looks
  var BODIES = ['#3fa9ff', '#ff5c6c', '#2bd576', '#ffd166', '#b185ff', '#ff6b3d', '#4fffe0', '#e64980', '#94d82d', '#f783ac'];
  var HATS = ['', '', 'cap', 'beanie', 'cowboy', 'party', 'beret', 'top', ''];
  var ACCS = ['', '', 'scarf', 'shades', 'phones', 'bowtie', ''];
  var SKINS = ['gim', 'gim', 'gim', 'cat', 'gim', 'gim'];
  var NAMES = ['Lucky Lou', 'Big Tony', 'Mama Rose', 'Vinnie', 'Dot', 'Ace', 'Penny', 'Slim', 'Bubbles', 'Duke', 'Ginger', 'Sully', 'Trixie', 'Moe', 'Pearl', 'Jojo', 'Rocco', 'Lola', 'Dash', 'Fizz'];
  C2.LOOKS = {
    dealer: { skin: 'gim', body: '#8a1022', acc: 'bowtie', hat: '' },
    guard: { skin: 'gim', body: '#3a3f4d', acc: 'shades', hat: '' },
    manager: { skin: 'gim', body: '#2b3242', acc: 'bowtie', hat: 'top' },
    sal: { skin: 'gim', body: '#2f6b3a', acc: 'chain', hat: 'top' },
    goon: { skin: 'gim', body: '#3b3f46', acc: 'shades', hat: 'beanie' },
    bartender: { skin: 'gim', body: '#f1f3f5', acc: 'bowtie', hat: '' }
  };
  var LINES = {
    dealer: ['Place your bets!', 'Good luck at the table.', 'No more bets!', 'Winner winner!', 'Shuffle up.'],
    guard: ['VIP pass only.', 'Keep it moving.', 'Not tonight, pal.', 'Staff only past here.'],
    guardOk: ['Welcome back, VIP.', 'Right this way.', 'Enjoy the lounge.'],
    manager: ['Having fun tonight?', 'The Money Wheel is hot right now.', 'Try the new slots in the Slot Hall!', 'Need anything? Just ask.', 'Keep it classy, folks.', 'Drinks are on the house… almost.'],
    managerWin: ['Now THAT is a win! Congratulations!', 'Somebody call the bank!', 'Big winner on the floor!'],
    patron: ['come on come on…', 'one more spin', 'I feel lucky', 'this machine hates me', 'JACKPOT! …no wait', 'anyone seen my chips?', 'drinks?', 'lets gooo', 'gg', 'so close!', 'double or nothing'],
    sal: ['Need a little help, friend?', 'Sal takes care of you.', 'Pay me back on time and we stay friends.'],
    goon: ['Sal wants his money.', 'Thought you could hide?', 'Pay up!', 'Nice day to pay a debt.']
  };
  C2.LINES = LINES;

  // ---------------------------------------------------------------- the crowd
  function Npcs(opts) {
    this.list = []; this.t = 0; this.opt = opts || {}; var self = this; var r = this.rand = mulberry(opts && opts.seed || 7);
    function add(o) { o.id = 'n' + self.list.length; o.vx = 0; o.vy = 0; o.dir = 0; o.walk = 0; o.say = ''; o.sayT = 0; o.path = null; o.wait = r() * 3; self.list.push(o); return o; }
    M.PROPS.forEach(function (p) { if (p.dealer) add({ role: 'dealer', x: p.x, y: p.y - 70, hx: p.x, hy: p.y - 70, nick: 'Dealer', look: C2.LOOKS.dealer, table: p }); });
    M.PROPS.forEach(function (p) { if (p.k === 'bar') add({ role: 'bartender', x: p.x, y: p.y - 4, hx: p.x, hy: p.y - 4, nick: 'Bartender', look: C2.LOOKS.bartender, roam: 60 }); if (p.k === 'vipbar') add({ role: 'bartender', x: p.x, y: p.y - 56, hx: p.x, hy: p.y - 56, nick: 'Bartender', look: C2.LOOKS.bartender, roam: 100 }); });
    M.SPOTS.guards.forEach(function (g, i) { add({ role: 'guard', x: g[0] * T + T / 2, y: g[1] * T + T / 2, hx: g[0] * T + T / 2, hy: g[1] * T + T / 2, nick: ['Bruno', 'Tank', 'Mags', 'Big Sam', 'Rhino', 'Knuckles'][i % 6], look: C2.LOOKS.guard, post: g[2] }); });
    M.SPOTS.managers.forEach(function (g, i) { add({ role: 'manager', x: g[0] * T + T / 2, y: g[1] * T + T / 2, hx: g[0] * T + T / 2, hy: g[1] * T + T / 2, nick: ['Mr. Vance', 'Ms. Belle', 'Mr. Kato'][i], look: C2.LOOKS.manager, area: g[2] }); });
    add({ role: 'sal', x: M.SPOTS.shark[0] * T + T / 2, y: M.SPOTS.shark[1] * T + T / 2 - 60, hx: M.SPOTS.shark[0] * T + T / 2, hy: M.SPOTS.shark[1] * T + T / 2 - 60, nick: 'Sal the Shark', look: C2.LOOKS.sal });
    M.SPOTS.goons.forEach(function (g, i) { add({ role: 'goon', x: g[0] * T + T / 2, y: g[1] * T + T / 2, hx: g[0] * T + T / 2, hy: g[1] * T + T / 2, nick: ['Knuckles', 'Fingers'][i], look: C2.LOOKS.goon }); });
    var n = (opts && opts.patrons) || 26;
    for (var i = 0; i < n; i++) { var sp = M.SPOTS.patrol[i % M.SPOTS.patrol.length]; add({ role: 'patron', x: sp[0] * T + T / 2 + (r() - .5) * 60, y: sp[1] * T + T / 2 + (r() - .5) * 60, nick: NAMES[i % NAMES.length], look: { skin: SKINS[i % SKINS.length], body: BODIES[i % BODIES.length], hat: HATS[(i * 3) % HATS.length], acc: ACCS[(i * 5) % ACCS.length] }, bot: true }); }
    this.spots = M.PROPS.filter(function (p) { return p.g || p.act === 'bar' || p.k === 'couch' || p.k === 'seat'; });
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function say(n, list, r, t) { n.say = list[Math.floor(r() * list.length)]; n.sayT = t + 3.5; }
  function goTo(n, x, y) { n.path = path(n.x, n.y, x, y); n.goal = [x, y]; }
  Npcs.prototype.step = function (dt, players) {
    // players: [{ id, x, y, vip, staff, debt (true when overdue), win (Scrolls won in the last few seconds) }]
    var self = this, r = this.rand; this.t += dt; var t = this.t; players = players || [];
    var events = [];
    this.list.forEach(function (n) {
      var speed = n.role === 'goon' ? 205 : n.role === 'patron' ? 95 : n.role === 'manager' ? 110 : 120;
      if (n.role === 'guard') {
        // stand on the post; step in front of a player who isn't allowed through
        var tx = n.hx, ty = n.hy, near = null, nd = 150;
        players.forEach(function (p) { var d = Math.hypot(p.x - n.hx, p.y - n.hy); if (d < nd) { nd = d; near = p; } });
        var allowed = near && (n.post === 'vipdoor' || n.post === 'hldoor' ? near.vip || near.staff : n.post === 'secdoor' ? near.staff : true);
        if (near && !allowed && n.post !== 'front') { tx = n.hx + (near.x - n.hx) * .45; ty = n.hy + (near.y - n.hy) * .45; if (t > (n.nextSay || 0)) { say(n, n.post === 'secdoor' ? ['Staff only past here.', 'Turn around, buddy.'] : LINES.guard, r, t); n.nextSay = t + 4; events.push({ type: 'block', npc: n.id, player: near.id }); } }
        else if (near && allowed && n.post !== 'front' && t > (n.nextSay || 0) && nd < 110) { say(n, LINES.guardOk, r, t); n.nextSay = t + 8; tx = n.hx + (n.hx < (M.SPOTS.guards[0][0] + M.SPOTS.guards[1][0]) / 2 * T ? -40 : 40); }
        else if (n.post === 'front' && near && nd < 120 && t > (n.nextSay || 0)) { n.say = 'Welcome to Scrolls Casino!'; n.sayT = t + 3; n.nextSay = t + 20; }
        moveToward(n, tx, ty, 160, dt);
        if (near) n.dir = near.y > n.y ? 0 : 3;
        return;
      }
      if (n.role === 'dealer') {
        var sitting = players.some(function (p) { return Math.hypot(p.x - n.table.x, p.y - n.table.y) < 150; });
        n.deal = sitting; if (sitting && t > (n.nextSay || 0)) { say(n, LINES.dealer, r, t); n.nextSay = t + 6 + r() * 6; }
        n.x = n.hx + Math.sin(t * .7 + n.hx) * 8; n.dir = 0; n.moving = false; return;
      }
      if (n.role === 'bartender') { n.x = n.hx + Math.sin(t * .5 + n.hy) * (n.roam || 60); n.dir = Math.cos(t * .5 + n.hy) > 0 ? 2 : 1; n.moving = true; n.walk += dt * 8; return; }
      if (n.role === 'sal') { n.dir = 0; n.moving = false; var pn = players.filter(function (p) { return Math.hypot(p.x - n.x, p.y - n.y) < 200; })[0]; if (pn && t > (n.nextSay || 0)) { say(n, LINES.sal, r, t); n.nextSay = t + 9; } return; }
      if (n.role === 'goon') {
        // hunt the nearest player with an overdue loan; go home otherwise. Security in the lobby protects you.
        var mark = null, md = 1e9;
        players.forEach(function (p) { if (!p.debt) return; var z = M.zoneAt(p.x, p.y); if (z === 'L' || z === 'Q' || z === 'V' || z === 'X') return; var d = Math.hypot(p.x - n.x, p.y - n.y); if (d < md) { md = d; mark = p; } });
        if (mark) {
          if (md < 46 && t > (n.hitAt || 0)) { n.hitAt = t + 4; say(n, ['Sal says hi.', 'Payment collected.', 'Pleasure doing business.'], r, t); events.push({ type: 'collect', npc: n.id, player: mark.id }); }
          if (t > (n.repath || 0) || !n.path) { n.repath = t + .6; goTo(n, mark.x, mark.y); }
          if (t > (n.nextSay || 0) && md < 400) { say(n, LINES.goon, r, t); n.nextSay = t + 5; }
        } else if (!n.path && Math.hypot(n.x - n.hx, n.y - n.hy) > 30) goTo(n, n.hx, n.hy);
        follow(n, speed, dt); return;
      }
      if (n.role === 'manager') {
        var winner = players.filter(function (p) { return p.win && p.win > 1000000; })[0];
        if (winner && t > (n.cheerAt || 0) && Math.hypot(winner.x - n.x, winner.y - n.y) < 1400) { n.cheerAt = t + 30; goTo(n, winner.x, winner.y + 40); say(n, LINES.managerWin, r, t); }
        if (!n.path || !n.path.length) {
          n.wait -= dt;
          if (n.wait <= 0) { n.wait = 2 + r() * 4; var pt = M.SPOTS.patrol[Math.floor(r() * M.SPOTS.patrol.length)], ax = pt[0] * T + T / 2, ay = pt[1] * T + T / 2; if (M.zoneAt(ax, ay) === M.zoneAt(n.hx, n.hy) || r() < .25) goTo(n, ax, ay); if (r() < .35) say(n, LINES.manager, r, t); }
        }
        follow(n, speed, dt); return;
      }
      if (n.role === 'patron') {
        if (!n.path || !n.path.length) {
          n.wait -= dt; n.playing = n.wait > 0 && n.atSpot;
          if (n.playing && r() < dt * .05) { say(n, LINES.patron, r, t); if (r() < .3) events.push({ type: 'cheer', npc: n.id }); }
          if (n.wait <= 0) { var s = self.spots[Math.floor(r() * self.spots.length)]; n.atSpot = false; n.target = s; goTo(n, s.x + (r() - .5) * 40, s.y + 40 + r() * 20); }
        }
        if (follow(n, speed, dt) && n.target) { n.atSpot = true; n.wait = 6 + r() * 20; n.dir = 3; n.target = null; }
        return;
      }
    });
    return events;
  };
  function moveToward(n, x, y, speed, dt) { var dx = x - n.x, dy = y - n.y, d = Math.hypot(dx, dy); if (d < 3) { n.moving = false; return; } var s = Math.min(d, speed * dt); n.x += dx / d * s; n.y += dy / d * s; n.moving = true; n.walk += dt * 10; n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); }
  function follow(n, speed, dt) {
    if (!n.path || !n.path.length) { n.moving = false; return false; }
    var p = n.path[0], dx = p[0] - n.x, dy = p[1] - n.y, d = Math.hypot(dx, dy);
    if (d < 8) { n.path.shift(); if (!n.path.length) { n.moving = false; return true; } return false; }
    var s = Math.min(d, speed * dt); n.x += dx / d * s; n.y += dy / d * s; n.moving = true; n.walk += dt * 10;
    n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0); return false;
  }
  Npcs.prototype.snapshot = function () { var t = this.t; return this.list.map(function (n) { return { id: n.id, role: n.role, x: Math.round(n.x), y: Math.round(n.y), dir: n.dir, mv: n.moving ? 1 : 0, nick: n.nick, say: n.sayT > t ? n.say : '', deal: n.deal ? 1 : 0, play: n.playing ? 1 : 0, look: n.look }; }); };
  C2.Npcs = Npcs;
  if (typeof module !== 'undefined') module.exports = Npcs;
})();
