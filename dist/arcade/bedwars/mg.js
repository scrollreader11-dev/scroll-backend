/* ============================================================
   ScrollHub Games — shared rules for the minigames that run on the Bedwars
   engine: Capture the Flag, TNT Spleef and Prop Hunt. Loaded after shared.js
   by the browser (window.MG) and by the server (globalThis.MG).
   ============================================================ */
(function (root) {
  var B = root.BW, T = B.T, W = B.W, H = B.H, N = W * H, G = B.G;
  B.onDims(function (w, h) { W = w; H = h; N = w * h; });
  var M = {};

  // Extra colors for free-for-all games (Bedwars only ever uses the first 4).
  if (B.TEAMS.length < 8) B.TEAMS.push(
    { key: 'orange', name: 'Orange', color: '#ff922b', dark: '#b4580a', light: '#ffd3a8' },
    { key: 'purple', name: 'Purple', color: '#9b6bff', dark: '#5b34b8', light: '#d9c9ff' },
    { key: 'pink', name: 'Pink', color: '#ff6ec7', dark: '#b42d82', light: '#ffc9ea' },
    { key: 'cyan', name: 'Cyan', color: '#2ee6d6', dark: '#11968b', light: '#b5fff8' });
  // new ground types
  G.COBBLE = 7; G.FLOOR = 8; G.SNOW = 9; G.ICE = 10; G.CANDY = 11; G.SAND = 12; G.BRICK = 13; G.WATER = 14; G.FARM = 15; G.CHERRY = 16; G.SWAMP = 17; G.MESA = 18;
  // new hand items (appended so Bedwars' held-item indexes don't change)
  ['shovel', 'snow', 'mask', 'taunt', 'radar', 'fists', 'knife'].forEach(function (k) { if (B.HOTBAR_ORDER.indexOf(k) < 0) B.HOTBAR_ORDER.push(k); });
  B.ITEM_NAMES.shovel = 'Spleef Shovel'; B.ITEM_NAMES.snow = 'Snowball'; B.ITEM_NAMES.mask = 'Disguise'; B.ITEM_NAMES.taunt = 'Taunt'; B.ITEM_NAMES.radar = 'Hider Radar';
  B.ITEM_NAMES.fists = 'Fists'; B.ITEM_NAMES.knife = 'Knife';

  M.GAMES = {
    bw: { key: 'bw', name: 'Bedwars', icon: '' },
    ctf: { key: 'ctf', name: 'Capture the Flag', short: 'CTF', icon: '', teams: 2, per: 4, max: 8, caps: 3, mins: 8, respawn: 4,
      desc: 'Grab the enemy flag and bring it home', tag: 'Team 4v4' },
    spleef: { key: 'spleef', name: 'TNT Spleef', short: 'SPLEEF', icon: '', teams: 8, per: 1, max: 8, mins: 4,
      desc: 'The floor falls away — be the last one standing', tag: 'Free for all' },
    hide: { key: 'hide', name: 'Prop Hunt', short: 'PROP HUNT', icon: '', teams: 2, per: 8, max: 8, hideSec: 30, seekSec: 180,
      desc: 'Hide as a prop — or hunt the ones who did', tag: 'Hide & seek' },
    duel: { key: 'duel', name: 'Duels', short: 'DUELS', icon: '', teams: 2, per: 1, max: 2, wins: 5, mins: 5, respawn: 3,
      desc: '1v1 sword fight — first to 5 kills', tag: '1v1 ranked' },
    murder: { key: 'murder', name: 'Murder Mystery', short: 'MYSTERY', icon: '', teams: 8, per: 1, max: 8, mins: 5,
      desc: 'Someone here is the murderer…', tag: '8-player mystery' },
    build: { key: 'build', name: 'Build Battle', short: 'BUILD', icon: '', teams: 8, per: 1, max: 4, buildSec: 150, voteSec: 9,
      desc: 'Build the theme, then everyone votes', tag: 'Creative' },
    royale: { key: 'royale', name: 'Scroll Royale', short: 'ROYALE', icon: '', teams: 100, per: 1, max: 24, mins: 15,
      desc: 'Drop from the bus, loot, outlast the storm', tag: 'Battle royale' },
    race: { key: 'race', name: 'Scroll Racing', short: 'RACING', icon: '', teams: 8, per: 1, max: 8, mins: 9,
      desc: 'Kart race with up to 8 racers. Drift, grab items, cross the line first', tag: 'Kart racing' },
    traitor: { key: 'traitor', name: 'Starship Traitor', short: 'TRAITOR', icon: '', teams: 8, per: 1, max: 8, killCd: 24, discuss: 25, vote: 30, tasks: 5,
      desc: 'Fix the ship, find the traitor, vote them out', tag: 'Social deduction' },
  };
  // ================================================================ SCROLL ROYALE data (shared by server + client)
  // Health and shield are 0–100. dmg = per bullet, rate = ms between shots, mag = clip, rl = reload ms, sp = spread (rad),
  // rg = range px, am = ammo type, pel = pellets, auto = hold to fire, proj = projectile speed (rockets), blast = splash radius px.
  M.RRAR = [
    { n: 'Common', c: '#b6bcc4', dm: 1, rl: 1 }, { n: 'Uncommon', c: '#52d273', dm: 1.07, rl: 0.95 }, { n: 'Rare', c: '#3fa9ff', dm: 1.14, rl: 0.9 },
    { n: 'Epic', c: '#b06bff', dm: 1.22, rl: 0.85 }, { n: 'Legendary', c: '#ffb02e', dm: 1.32, rl: 0.8 }];
  M.RW = {
    pistol: { n: 'Pistol', cls: 'gun', dmg: 23, rate: 230, mag: 12, rl: 1100, sp: 0.035, rg: 680, am: 'L', ico: 'gun' },
    smg: { n: 'SMG', cls: 'gun', dmg: 13, rate: 80, mag: 30, rl: 1500, sp: 0.095, rg: 540, am: 'L', auto: 1, ico: 'gun' },
    ar: { n: 'Assault Rifle', cls: 'gun', dmg: 22, rate: 135, mag: 30, rl: 1900, sp: 0.045, rg: 920, am: 'M', auto: 1, ico: 'gun' },
    burst: { n: 'Burst Rifle', cls: 'gun', dmg: 25, rate: 380, mag: 24, rl: 2000, sp: 0.03, rg: 950, am: 'M', burst: 3, ico: 'gun' },
    shotgun: { n: 'Pump Shotgun', cls: 'gun', dmg: 11, pel: 9, rate: 850, mag: 5, rl: 2400, sp: 0.22, rg: 400, am: 'S', ico: 'gun' },
    tac: { n: 'Tactical Shotgun', cls: 'gun', dmg: 8, pel: 8, rate: 420, mag: 8, rl: 2600, sp: 0.25, rg: 360, am: 'S', ico: 'gun' },
    sniper: { n: 'Sniper Rifle', cls: 'gun', dmg: 92, rate: 1400, mag: 5, rl: 2600, sp: 0.004, rg: 1700, am: 'H', scope: 1, ico: 'scope' },
    minigun: { n: 'Minigun', cls: 'gun', dmg: 9, rate: 55, mag: 120, rl: 4000, sp: 0.13, rg: 640, am: 'M', auto: 1, minR: 3, ico: 'gun' },
    rocket: { n: 'Rocket Launcher', cls: 'gun', dmg: 90, rate: 1300, mag: 1, rl: 2400, sp: 0.01, rg: 1100, am: 'R', proj: 640, blast: 115, minR: 3, ico: 'rocket' },
    grenade: { n: 'Grenade', cls: 'throw', dmg: 85, blast: 120, fuse: 2000, max: 6, ico: 'grenade' },
    bandage: { n: 'Bandages', cls: 'heal', hp: 15, cap: 75, use: 2400, max: 15, ico: 'bandage' },
    medkit: { n: 'Med Kit', cls: 'heal', hp: 100, cap: 100, use: 5000, max: 3, ico: 'medkit' },
    minishield: { n: 'Small Shield', cls: 'heal', sh: 25, cap: 50, use: 1400, max: 6, ico: 'potion' },
    shieldpot: { n: 'Shield Potion', cls: 'heal', sh: 50, cap: 100, use: 3200, max: 3, ico: 'shield' },
  };

  // ---- vector icons (24x24, fill) used by HUD (inline svg) and canvas (Path2D); no emoji anywhere
  M.RICO = {
    gun: 'M2 8h14l2 2h4v4h-6l-1 5H8l1-5H2z',
    scope: 'M2 9h16v3H9l-1 4H5l1-4H2zM18 8l4-1v6l-4-1z',
    rocket: 'M3 10h12l5-3v10l-5-3H3zM6 17l2 4h3l-1-4z',
    grenade: 'M12 8a7 7 0 1 0 .01 0zM10 3h5v2h-2v2h-2V5h-1zM15 3l4-1 1 2-4 2z',
    bandage: 'M4.2 15.6 15.6 4.2a3.4 3.4 0 0 1 4.8 4.8L9 20.4a3.4 3.4 0 0 1-4.8-4.8zM10 12.5l1.5 1.5-1.5 1.5-1.5-1.5zM14 8.5l1.5 1.5-1.5 1.5-1.5-1.5z',
    medkit: 'M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM9 3h6v4h-2V5h-2v2H9zM11 10h2v3h3v2h-3v3h-2v-3H8v-2h3z',
    potion: 'M9 2h6v2h-1v4.2l4.7 8.3A3 3 0 0 1 16.1 21H7.9a3 3 0 0 1-2.6-4.5L10 8.2V4H9z',
    shield: 'M12 2l8 3v6c0 5-3.4 9.3-8 11-4.6-1.7-8-6-8-11V5z',
    heart: 'M12 21s-8-5.3-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.7-8 11-8 11z',
    jeep: 'M2 14l2-5h10l3 3h4a1 1 0 0 1 1 1v3h-2.2a2.8 2.8 0 0 0-5.6 0H9.8a2.8 2.8 0 0 0-5.6 0H2zM4.2 17.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0zM14.2 17.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0z',
    car: 'M2 15l1-3 5-1 3-3h6l3 4h2v3h-2.2a2.8 2.8 0 0 0-5.6 0H9.8a2.8 2.8 0 0 0-5.6 0H2zM4.2 17.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0zM14.2 17.5a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0z',
    tank: 'M3 15h18l-2 4H5zM6 10h9l1 5H5zM12 7h4v3h-4zM16 8h6v2h-6z',
    pickaxe: 'M3 9c3-4 10-5 16-2l-3 2c-3-1-7-1-10 2zM11 10l3 3-7 9-3-3z',
    users: 'M9 11a4 4 0 1 0 .01 0zM1 21c0-4 3-6 8-6s8 2 8 6zM17 4a3.5 3.5 0 0 1 0 7zM19 15c3 .6 5 2.4 5 6h-4c0-2-.4-4-1-6z',
    skull: 'M12 2a9 9 0 0 0-9 9c0 3 1.5 5 3.5 6.2V21h3v-2h1v2h3v-2h1v2h3v-3.8C19.500 16 21 14 21 11a9 9 0 0 0-9-9zM8 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM16 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  };
  M.ico = function (k, cls) { var d = M.RICO[k] || M.RICO.gun; return '<svg class="' + (cls || 'ico') + '" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' + d + '"/></svg>'; };
  M.RW_KEYS = Object.keys(M.RW);
  M.RAMMO = { L: { n: 'Light ammo', c: '#ffd36b', max: 360, box: 36 }, M: { n: 'Medium ammo', c: '#7ee081', max: 360, box: 30 }, S: { n: 'Shells', c: '#ff7a5c', max: 60, box: 10 }, H: { n: 'Heavy ammo', c: '#7fc8ff', max: 40, box: 6 }, R: { n: 'Rockets', c: '#c78bff', max: 12, box: 3 } };
  M.RSLOTS = 5;
  M.R_STORM = [ // wait s, shrink s, radius (tiles) after shrinking, damage per second outside
    { w: 70, s: 45, r: 46, d: 1 }, { w: 50, s: 35, r: 30, d: 2 }, { w: 40, s: 30, r: 18, d: 4 }, { w: 30, s: 25, r: 9, d: 7 }, { w: 25, s: 20, r: 3, d: 10 }, { w: 15, s: 15, r: 0, d: 14 }];
  M.R_BUS_MS = 26000;
  // vehicles: hp, speed multiplier, ram damage, hit radius; tanks have a cannon the driver fires by clicking
  M.RVEH = {
    jeep: { n: 'Jeep', hp: 380, sp: 2.3, ram: 35, r: 48, ico: 'jeep' },
    car: { n: 'Sports Car', hp: 240, sp: 2.9, ram: 28, r: 44, ico: 'car' },
    tank: { n: 'Tank', hp: 1100, sp: 1.3, ram: 60, r: 66, ico: 'tank', gun: { dmg: 75, blast: 115, cd: 1400, sp: 900 } },
  };
  M.RVEH_KEYS = ['jeep', 'car', 'tank'];
  // older code paths still look these up
  M.RARITY = M.RRAR.map(function (r) { return { n: r.n, c: r.c, m: r.dm }; });
  M.GUNS = {}; M.GUN_ORDER = [];
  M.RW_KEYS.forEach(function (k) { var w = M.RW[k]; M.GUNS[k] = { n: w.n, a: w.am, r: w.rate || 500, d: w.dmg || 0, p: w.pel || 1 }; M.GUN_ORDER.push(k); if (B.HOTBAR_ORDER.indexOf(k) < 0) B.HOTBAR_ORDER.push(k); B.ITEM_NAMES[k] = w.n; });
  if (B.HOTBAR_ORDER.indexOf('pickaxe') < 0) B.HOTBAR_ORDER.push('pickaxe'); B.ITEM_NAMES.pickaxe = 'Pickaxe';
  M.isMini = function (g) { return g === 'ctf' || g === 'spleef' || g === 'hide' || g === 'duel' || g === 'murder' || g === 'build' || g === 'royale' || g === 'race' || g === 'traitor'; };
  M.RANKS = [
    { key: 'bronze', name: 'Bronze', at: 0, color: '#c67b4e' },
    { key: 'silver', name: 'Silver', at: 1100, color: '#c5cfe2' },
    { key: 'gold', name: 'Gold', at: 1250, color: '#ffd166' },
    { key: 'diamond', name: 'Diamond', at: 1400, color: '#5ff0e6' },
  ];
  M.rankOf = function (elo) { var r = M.RANKS[0]; M.RANKS.forEach(function (q) { if (elo >= q.at) r = q; }); return r; };

  // Seeded random (same map on every client).
  function rng(seed) { var s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  M.rng = rng;
  function blank() { return { W: W, H: H, g: new Uint8Array(N), f: new Uint8Array(N), fc: new Uint8Array(N), w: new Uint8Array(N), wc: new Uint8Array(N), obj: new Uint8Array(N), noBuild: new Uint8Array(N), noMine: new Uint8Array(N), beds: [], gens: [], npcs: [], bases: [], objs: [] }; }
  function fill(m, x0, y0, x1, y1, v, round) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { if (round && (x === x0 || x === x1) && (y === y0 || y === y1)) continue; m.g[y * W + x] = v; } }
  function disc(m, cx, cy, r, v) { for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) m.g[(cy + y) * W + cx + x] = v; }
  function wall(m, x, y, id, team) { var i = y * W + x; m.w[i] = id; m.wc[i] = team || 0; }
  function tcx(x) { return x * T + T / 2; }

  // ================================================================ CAPTURE THE FLAG
  // Two bases (west/east), a big middle island with cover, a fast 1-wide bridge
  // through the middle and longer, safer lanes north and south.
  M.genCTF = function () {
    var m = blank(); m.game = 'ctf';
    var bases = [{ x0: 4, x1: 17, fx: 7, sx: 13, dir: 1 }, { x0: 54, x1: 67, fx: 64, sx: 58, dir: -1 }];
    bases.forEach(function (b, t) {
      fill(m, b.x0, 28, b.x1, 44, G.GRASS, true);
      fill(m, b.x0 + 1, 27, b.x1 - 1, 45, G.GRASS, true);
      // flag plaza
      fill(m, b.fx - 2, 34, b.fx + 2, 38, G.STONE);
      fill(m, b.sx - 1, 33, b.sx + 1, 39, G.PAD);
      var base = { team: t, cx: b.sx, cy: 36, inward: [b.dir, 0], right: [0, 1], spawn: { x: tcx(b.sx), y: tcx(36) }, flagTile: 36 * W + b.fx, fx: tcx(b.fx), fy: tcx(36),
        rect: [b.x0, 27, b.x1, 45] };
      m.bases.push(base);
      for (var y = 33; y <= 39; y++) for (var x = b.sx - 1; x <= b.sx + 1; x++) m.noBuild[y * W + x] = 1;
      for (y = 35; y <= 37; y++) for (x = b.fx - 1; x <= b.fx + 1; x++) m.noBuild[y * W + x] = 1;
      // little team wool walls in front of the flag (breakable)
      var wx = b.fx + 3 * b.dir;
      [32, 33, 39, 40].forEach(function (yy) { wall(m, wx, yy, 1, t); });
      // corner rocks
      [[b.x0 + 2, 30], [b.x0 + 2, 42], [b.x1 - 2, 30], [b.x1 - 2, 42]].forEach(function (p) { m.g[p[1] * W + p[0]] = G.ROCK; });
    });
    // middle island
    disc(m, 36, 36, 8, G.MID);
    [[33, 33], [39, 33], [33, 39], [39, 39]].forEach(function (p) { m.g[p[1] * W + p[0]] = G.ROCK; });
    // wooden cover walls in mid
    [[36, 31], [35, 31], [37, 31], [36, 41], [35, 41], [37, 41], [31, 36], [41, 36]].forEach(function (p) { wall(m, p[0], p[1], 2, 0); });
    // the fast lane: 1-wide bridges straight to mid
    fill(m, 18, 36, 28, 36, G.PATH); fill(m, 44, 36, 53, 36, G.PATH);
    // north + south lanes
    [[19, 46], [52, 46]].forEach(function () {});
    [-1, 1].forEach(function (sd) {
      var yy = 36 + sd * 15;
      fill(m, 10, sd < 0 ? yy : 46, 12, sd < 0 ? 26 : yy, G.PATH);      // up/down out of red base
      fill(m, 59, sd < 0 ? yy : 46, 61, sd < 0 ? 26 : yy, G.PATH);      // blue base
      fill(m, 8, yy - 3, 15, yy + 3, G.GRASS, true);                   // corner islands
      fill(m, 56, yy - 3, 63, yy + 3, G.GRASS, true);
      fill(m, 16, yy - 1, 55, yy + 1, G.PATH);                          // the long lane (3 wide)
      disc(m, 36, yy, 4, G.STONE);                                      // lane outpost
      m.g[yy * W + 36] = G.ROCK;
      fill(m, 36, sd < 0 ? yy + 4 : 45, 36, sd < 0 ? 27 : yy - 4, G.PATH); // outpost -> mid
      wall(m, 33, yy, 2, 0); wall(m, 39, yy, 2, 0);
      m.pickSpots = m.pickSpots || []; m.pickSpots.push({ x: tcx(36), y: tcx(yy - sd * 2) });
    });
    m.pickSpots.push({ x: tcx(36), y: tcx(36) });
    for (var i = 0; i < N; i++) { var tx = i % W, ty = (i / W) | 0; if (tx < 2 || ty < 2 || tx >= W - 2 || ty >= H - 2) m.noBuild[i] = 1; }
    return m;
  };
  M.CTF_KIT = { sword: 2, armor: 2, inv: { wool: 24, bow: 1, arrows: 12, gapple: 1 } };
  M.PICKUPS = ['gapple', 'speed', 'pearl', 'arrows', 'fireball', 'wool'];

  // ================================================================ TNT SPLEEF
  // Three stacked floors over the void. Floors crumble right after you step on
  // them. Fall through a hole and you land on the next floor down; fall off the
  // last one and you're out.
  M.SP_LAYERS = 4;
  M.SP = { C: 36, R: [17, 16, 15, 14], kinds: ['snow', 'sand', 'clay', 'tnt'] };
  M.genSpleef = function (seed) {
    var m = blank(); m.game = 'spleef'; m.L = [];
    var r = rng(seed || 7);
    for (var z = 0; z < M.SP_LAYERS; z++) {
      var L = new Uint8Array(N), R = M.SP.R[z];
      for (var y = -R; y <= R; y++) for (var x = -R; x <= R; x++) {
        var d = Math.sqrt(x * x + y * y);
        if (d > R + 0.4) continue;
        if (z === 1 && d < 2.5) continue;                       // a hole in the middle of floor 2
        if (z === 2 && ((x === 0 && Math.abs(y) > 3) || (y === 0 && Math.abs(x) > 3))) continue; // cross gaps on floor 3
        if (z === 3 && d > 5 && d < 6.2) continue;                // a moat ring on the last floor
        L[(M.SP.C + y) * W + M.SP.C + x] = 1;
      }
      // a few random holes so every round plays differently
      for (var k = 0; k < 6 + z * 3; k++) { var a = r() * Math.PI * 2, rr = 3 + r() * (R - 4); var hx = Math.round(M.SP.C + Math.cos(a) * rr), hy = Math.round(M.SP.C + Math.sin(a) * rr); if (z > 0) L[hy * W + hx] = 0; }
      m.L.push(L);
    }
    m.spawns = [];
    for (k = 0; k < 8; k++) { var aa = k / 8 * Math.PI * 2; m.spawns.push({ x: tcx(Math.round(M.SP.C + Math.cos(aa) * 11)), y: tcx(Math.round(M.SP.C + Math.sin(aa) * 11)) }); }
    m.spawns.forEach(function (s, k) { m.L[0][Math.floor(s.y / T) * W + Math.floor(s.x / T)] = 1; m.bases.push({ team: k, cx: Math.floor(s.x / T), cy: Math.floor(s.y / T), spawn: s, inward: [Math.sign(M.SP.C - s.x / T) || 0, Math.sign(M.SP.C - s.y / T) || 0], right: [0, 1], rect: [0, 0, 0, 0] }); });
    return m;
  };
  M.spFloor = function (m, z, x, y) { if (z < 0 || z >= M.SP_LAYERS) return false; var tx = Math.floor(x / T), ty = Math.floor(y / T); if (!B.inb(tx, ty)) return false; return m.L[z][ty * W + tx] > 0; };
  M.HOP_MS = 460;

  // ================================================================ PROP HUNT
  M.PROPS = {
    barrel: { name: 'Barrel', r: 14 }, crate: { name: 'Crate', r: 15 }, bush: { name: 'Bush', r: 15 }, pot: { name: 'Flower Pot', r: 11 },
    hay: { name: 'Hay Bale', r: 16 }, pumpkin: { name: 'Pumpkin', r: 13 }, trash: { name: 'Trash Can', r: 12 }, mailbox: { name: 'Mailbox', r: 10 },
    stool: { name: 'Stool', r: 11 }, lamp: { name: 'Street Lamp', r: 9 },
    xtree: { name: 'Christmas Tree', r: 18 }, present: { name: 'Present', r: 12 }, presents: { name: 'Gift Pile', r: 17 }, snowman: { name: 'Snowman', r: 13 },
    candycane: { name: 'Candy Cane', r: 8 }, gingerbread: { name: 'Gingerbread Man', r: 11 }, reindeer: { name: 'Reindeer', r: 17 }, sleigh: { name: 'Sleigh', r: 22 },
    ornament: { name: 'Giant Ornament', r: 13 }, toysoldier: { name: 'Toy Soldier', r: 9 }, wreath: { name: 'Wreath Post', r: 10 }, snowpile: { name: 'Snow Pile', r: 16 },
    bannerred: { name: 'Red Banner', r: 9 }, bannerblue: { name: 'Blue Banner', r: 9 }, bannergold: { name: 'Gold Banner', r: 9 }, lanternpost: { name: 'Light String Post', r: 9 },
    icecrystal: { name: 'Ice Crystal', r: 11 },
    // other holidays
    deadtree: { name: 'Spooky Tree', r: 16 }, gravestone: { name: 'Gravestone', r: 11 }, cauldron: { name: 'Cauldron', r: 13 }, ghostprop: { name: 'Ghost', r: 11 },
    jacklantern: { name: "Jack-o'-Lantern", r: 12 }, spiderweb: { name: 'Spider Web', r: 12 }, scarecrow: { name: 'Scarecrow', r: 12 }, leafpile: { name: 'Leaf Pile', r: 14 },
    heartballoon: { name: 'Heart Balloon', r: 10 }, rosebush: { name: 'Rose Bush', r: 14 }, loveletter: { name: 'Love Letter', r: 11 }, egg: { name: 'Easter Egg', r: 11 },
    flowerbed: { name: 'Tulips', r: 14 }, bunnyprop: { name: 'Bunny Statue', r: 12 }, firework: { name: 'Firework', r: 10 }, balloons: { name: 'Balloons', r: 11 },
    potofgold: { name: 'Pot of Gold', r: 13 }, clover: { name: 'Clover', r: 12 }, beachball: { name: 'Beach Ball', r: 10 }, umbrella: { name: 'Beach Umbrella', r: 14 },
    sandcastle: { name: 'Sandcastle', r: 15 }, turkey: { name: 'Turkey', r: 13 }, cornstalk: { name: 'Corn Stalks', r: 12 },
    bannerorange: { name: 'Orange Banner', r: 10 }, bannerpurple: { name: 'Purple Banner', r: 10 }, bannergreen: { name: 'Green Banner', r: 10 }, bannerpink: { name: 'Pink Banner', r: 10 },
  };
  M.CLASSIC_PROPS = ['barrel', 'crate', 'bush', 'pot', 'hay', 'pumpkin', 'trash', 'mailbox', 'stool', 'lamp'];
  M.PROP_KINDS = Object.keys(M.PROPS);
  M.HIDE_HP = 20;
  // A little village: houses with doors, a market, a farm and a park.
  M.genHide = function (seed) {
    var m = blank(); m.game = 'hide'; m.props = [];
    var r = rng(seed || 11);
    fill(m, 8, 8, 63, 63, G.GRASS, true);
    fill(m, 9, 7, 62, 64, G.GRASS, true);
    fill(m, 7, 9, 64, 62, G.GRASS, true);
    // roads
    fill(m, 9, 34, 62, 37, G.PATH); fill(m, 34, 9, 37, 62, G.PATH);
    // town square
    fill(m, 29, 29, 42, 42, G.COBBLE);
    function house(x0, y0, x1, y1, doors) {
      fill(m, x0, y0, x1, y1, G.FLOOR);
      for (var x = x0; x <= x1; x++) { wall(m, x, y0, 2, 0); wall(m, x, y1, 2, 0); }
      for (var y = y0; y <= y1; y++) { wall(m, x0, y, 2, 0); wall(m, x1, y, 2, 0); }
      doors.forEach(function (d) { var i = d[1] * W + d[0]; m.w[i] = 0; i = (d[1] + (d[2] || 0)) * W + d[0] + (d[3] || 0); m.w[i] = 0; });
    }
    house(12, 12, 24, 22, [[18, 22], [19, 22], [24, 16], [24, 17]]);          // NW house
    for (var y = 13; y <= 21; y++) if (y !== 17 && y !== 18) wall(m, 18, y, 2, 0);   // inner wall with a gap
    house(46, 12, 59, 21, [[52, 21], [53, 21], [46, 16], [46, 17]]);          // NE house (barn)
    house(12, 47, 23, 59, [[17, 47], [18, 47], [23, 53], [23, 54]]);          // SW house
    for (var x = 13; x <= 22; x++) if (x !== 15 && x !== 16 && x !== 20) wall(m, x, 53, 2, 0);
    house(48, 48, 58, 58, [[48, 52], [48, 53], [53, 48], [54, 48]]);          // SE shop
    for (var i = 0; i < N; i++) { m.noBuild[i] = 1; m.noMine[i] = 1; }
    // fences around the farm (NE outside) and park (SW outside) using wood walls with gaps
    for (x = 40; x <= 60; x++) if (x % 5) wall(m, x, 27, 2, 0);
    for (x = 10; x <= 30; x++) if (x % 6) wall(m, x, 44, 2, 0);
    // spawns: seekers start in the town square cage, hiders spread out
    m.seekSpawn = { x: tcx(35.5), y: tcx(35.5) };
    m.hideSpawns = [[20, 30], [50, 30], [25, 42], [46, 42], [30, 25], [41, 47], [15, 36], [56, 36]].map(function (p) { return { x: tcx(p[0]), y: tcx(p[1]) }; });
    // props: themed clusters + random scatter
    var used = {};
    m.hideSpawns.forEach(function (s) { used[Math.floor(s.y / T) * W + Math.floor(s.x / T)] = 1; });
    m.bases = [{ team: 0, cx: 20, cy: 30, spawn: m.hideSpawns[0], inward: [0, 1], right: [1, 0], rect: [0, 0, 0, 0] }, { team: 1, cx: 35, cy: 35, spawn: m.seekSpawn, inward: [0, 1], right: [1, 0], rect: [32, 32, 39, 39] }];
    function prop(kind, tx, ty) {
      var i = ty * W + tx; if (used[i] || !m.g[i] || m.w[i] || m.g[i] === G.ROCK) return false;
      if (Math.abs(tx - 35.5) < 4 && Math.abs(ty - 35.5) < 4) return false; // keep the cage clear
      used[i] = 1; m.obj[i] = 3;
      m.props.push({ id: m.props.length, kind: kind, tile: i, x: tcx(tx), y: tcx(ty) }); return true;
    }
    function cluster(kinds, x0, y0, x1, y1, n) { for (var k = 0, tries = 0; k < n && tries < n * 30; tries++) { var tx = x0 + Math.floor(r() * (x1 - x0 + 1)), ty = y0 + Math.floor(r() * (y1 - y0 + 1)); if (prop(kinds[Math.floor(r() * kinds.length)], tx, ty)) k++; } }
    cluster(['barrel', 'crate', 'stool', 'pot'], 13, 13, 23, 21, 14);         // NW house
    cluster(['hay', 'hay', 'barrel', 'crate', 'pumpkin'], 47, 13, 58, 20, 16);  // barn
    cluster(['pumpkin', 'hay', 'pumpkin', 'bush'], 40, 9, 61, 26, 16);          // farm
    cluster(['stool', 'pot', 'crate', 'barrel'], 13, 48, 22, 58, 14);         // SW house
    cluster(['crate', 'barrel', 'trash', 'stool'], 49, 49, 57, 57, 12);       // shop
    cluster(['bush', 'pot', 'bush', 'lamp'], 10, 45, 30, 62, 14);             // park
    cluster(['trash', 'mailbox', 'lamp', 'pot', 'barrel'], 27, 27, 44, 44, 12); // square
    cluster(['bush', 'mailbox', 'trash', 'lamp', 'crate', 'pumpkin'], 9, 9, 62, 62, 34); // everywhere
    // the seeker cage
    m.cage = [32, 32, 39, 39];
    return m;
  };
  M.propAt = function (m, x, y, rad) { var best = null, bd = rad || 40; if (!m.props) return null; for (var k = 0; k < m.props.length; k++) { var p = m.props[k], d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; };

  // ================================================================ CUSTOM MAPS (map builder)
  // A custom map is plain JSON: ground (run-length), walls, props, spleef floors and
  // markers (tile indexes). buildCustom() turns it into the same shape the
  // generators above produce, so every game, bot and renderer just works.
  M.DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  M.rle = function (arr) { var out = [], v = arr[0], n = 0; for (var i = 0; i < arr.length; i++) { if (arr[i] === v) n++; else { out.push(v.toString(36) + '.' + n.toString(36)); v = arr[i]; n = 1; } } out.push(v.toString(36) + '.' + n.toString(36)); return out.join(','); };
  M.unrle = function (str) { var a = new Uint8Array(N); if (!str) return a; var k = 0; str.split(',').forEach(function (tok) { var p = tok.split('.'), v = parseInt(p[0], 36) || 0, n = parseInt(p[1], 36) || 0; for (var j = 0; j < n && k < N; j++) a[k++] = v; }); return a; };
  function ctr(i) { return { x: (i % W) * T + T / 2, y: ((i / W) | 0) * T + T / 2 }; }
  function byTeam(list, t) { if (!list) return null; for (var k = 0; k < list.length; k++) if (list[k][0] === t) return list[k]; return null; }
  M.buildCustom = function (cm) { B.setDims(72, 72);
    var m = blank(), mk = cm.mk || {}, game = cm.game;
    m.game = game; m.custom = true; m.name = cm.name;
    m.g = M.unrle(cm.g);
    (cm.w || []).forEach(function (q) { m.w[q[0]] = q[1]; m.wc[q[0]] = q[2] || 0; });
    (cm.f || []).forEach(function (q) { m.f[q[0]] = q[1]; m.fc[q[0]] = q[2] || 0; });
    m.props = [];
    (cm.props || []).forEach(function (q) { if (!M.PROPS[q[1]]) return; m.obj[q[0]] = 3; var c = ctr(q[0]); m.props.push({ id: m.props.length, kind: q[1], tile: q[0], x: c.x, y: c.y }); });
    for (var i = 0; i < N; i++) { var tx = i % W, ty = (i / W) | 0; if (tx < 2 || ty < 2 || tx >= W - 2 || ty >= H - 2) m.noBuild[i] = 1; }
    function noB(i, r) { var tx = i % W, ty = (i / W) | 0; for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) if (B.inb(tx + x, ty + y)) m.noBuild[(ty + y) * W + tx + x] = 1; }
    var mid = { x: W * T / 2, y: H * T / 2 };
    if (game === 'bw') {
      for (var t = 0; t < 4; t++) {
        var bed = byTeam(mk.bed, t), sp = byTeam(mk.sp, t), tg = byTeam(mk.tg, t), sh = byTeam(mk.shop, t), up = byTeam(mk.up, t);
        var d = M.DIRS[bed ? bed[2] & 3 : 0], foot = bed ? bed[1] : (sp ? sp[1] : 0), fx = foot % W, fy = (foot / W) | 0, hx = fx + d[0], hy = fy + d[1];
        var spc = sp ? ctr(sp[1]) : { x: (fx - d[0] * 3) * T + T / 2, y: (fy - d[1] * 3) * T + T / 2 };
        var gc = tg ? ctr(tg[1]) : spc, sx = Math.floor(spc.x / T), sy = Math.floor(spc.y / T);
        m.bases.push({ team: t, cx: fx - 2 * d[0], cy: fy - 2 * d[1], out: [-d[0], -d[1]], inward: d, right: [-d[1], d[0]], spawn: spc, gen: gc,
          rect: [Math.min(sx, fx) - 5, Math.min(sy, fy) - 5, Math.max(sx, fx) + 5, Math.max(sy, fy) + 5] });
        if (bed) { var head = hy * W + hx; m.beds.push({ team: t, foot: foot, head: head, x: (fx + hx + 1) * T / 2, y: (fy + hy + 1) * T / 2, dir: d, alive: true }); m.obj[foot] = 1; m.obj[head] = 1; }
        else m.beds.push({ team: t, foot: -1, head: -1, x: spc.x, y: spc.y, dir: d, alive: false });
        var gt = tg ? tg[1] : Math.floor(gc.y / T) * W + Math.floor(gc.x / T);
        m.gens.push({ kind: 'iron', team: t, x: gc.x - 9, y: gc.y, tile: gt }, { kind: 'gold', team: t, x: gc.x + 9, y: gc.y, tile: gt }, { kind: 'em', team: t, base: true, x: gc.x, y: gc.y - 2, tile: gt });
        [[sh, 'shop'], [up, 'up']].forEach(function (q) { if (!q[0]) return; var c = ctr(q[0][1]); m.obj[q[0][1]] = 2; m.npcs.push({ kind: q[1], team: t, tile: q[0][1], x: c.x, y: c.y + 10 }); });
        if (sp) noB(sp[1], 1); noB(gt, 0);
      }
      (mk.dia || []).forEach(function (i2) { var c = ctr(i2); m.gens.push({ kind: 'dia', x: c.x, y: c.y, tile: i2 }); m.noBuild[i2] = 1; });
      (mk.em || []).forEach(function (i2) { var c = ctr(i2); m.gens.push({ kind: 'em', x: c.x, y: c.y, tile: i2 }); m.noBuild[i2] = 1; });
    } else if (game === 'ctf') {
      for (t = 0; t < 2; t++) {
        var s2 = byTeam(mk.sp, t), fl = byTeam(mk.flag, t);
        var fc = fl ? ctr(fl[1]) : s2 ? ctr(s2[1]) : mid, sc2 = s2 ? ctr(s2[1]) : fc, dir = Math.sign(mid.x - fc.x) || (t ? -1 : 1);
        m.bases.push({ team: t, cx: Math.floor(sc2.x / T), cy: Math.floor(sc2.y / T), inward: [dir, 0], right: [0, 1], spawn: sc2, flagTile: fl ? fl[1] : -1, fx: fc.x, fy: fc.y,
          rect: [Math.floor(fc.x / T) - 6, Math.floor(fc.y / T) - 6, Math.floor(fc.x / T) + 6, Math.floor(fc.y / T) + 6] });
        if (s2) noB(s2[1], 1); if (fl) noB(fl[1], 1);
      }
      m.pickSpots = (mk.pick || []).map(ctr);
    } else if (game === 'spleef') {
      m.L = [];
      for (var z = 0; z < M.SP_LAYERS; z++) m.L.push(M.unrle((cm.L || [])[z]));
      var sps = (mk.sp || []).map(function (q) { return ctr(q[1]); });
      if (!sps.length) sps = [{ x: 36 * T, y: 36 * T }];
      m.spawns = []; for (var k2 = 0; k2 < 8; k2++) m.spawns.push(sps[k2 % sps.length]);
      m.spawns.forEach(function (s3, k) { m.bases.push({ team: k, cx: Math.floor(s3.x / T), cy: Math.floor(s3.y / T), spawn: s3, inward: [0, 0], right: [0, 1], rect: [0, 0, 0, 0] }); });
    } else if (game === 'hide') {
      var hs = (mk.hs || []).map(ctr), sk = mk.seek && mk.seek.length ? ctr(mk.seek[0]) : mid;
      m.hideSpawns = hs.length ? hs : [mid]; m.seekSpawn = sk;
      var cx2 = Math.floor(sk.x / T), cy2 = Math.floor(sk.y / T);
      m.cage = [cx2 - 3, cy2 - 3, cx2 + 3, cy2 + 3];
      m.bases = [{ team: 0, cx: 0, cy: 0, spawn: m.hideSpawns[0], inward: [0, 1], right: [1, 0], rect: [0, 0, 0, 0] }, { team: 1, cx: cx2, cy: cy2, spawn: sk, inward: [0, 1], right: [1, 0], rect: m.cage }];
      for (i = 0; i < N; i++) { m.noBuild[i] = 1; m.noMine[i] = 1; }
    }
    return m;
  };
  // What's missing before a map can be played? -> list of problems (empty = good to go)
  M.validateCustom = function (cm) {
    var p = [], mk = cm.mk || {}, g = M.unrle(cm.g), stand = function (i) { return i >= 0 && i < N && (g[i] > 0 && g[i] !== B.G.ROCK); };
    var tn = function (t) { return (B.TEAMS[t] || {}).name; };
    if (!cm.name || !String(cm.name).trim()) p.push('Give your map a name');
    if (cm.game === 'bw') {
      for (var t = 0; t < 4; t++) {
        var sp = byTeam(mk.sp, t), bed = byTeam(mk.bed, t);
        if (!sp) p.push(tn(t) + ' team needs a spawn point'); else if (!stand(sp[1])) p.push(tn(t) + ' spawn must be on solid ground');
        if (!bed) p.push(tn(t) + ' team needs a bed'); else { var d = M.DIRS[bed[2] & 3], hd = bed[1] + d[1] * W + d[0]; if (!stand(bed[1]) || !stand(hd)) p.push(tn(t) + ' bed must sit on ground (both halves)'); }
        if (!byTeam(mk.tg, t)) p.push(tn(t) + ' team needs a generator');
        if (!byTeam(mk.shop, t)) p.push(tn(t) + ' team needs an Item Shop NPC');
        if (!byTeam(mk.up, t)) p.push(tn(t) + ' team needs an Upgrades NPC');
      }
    } else if (cm.game === 'ctf') {
      for (t = 0; t < 2; t++) { var s2 = byTeam(mk.sp, t), f = byTeam(mk.flag, t); if (!s2) p.push(tn(t) + ' team needs a spawn point'); else if (!stand(s2[1])) p.push(tn(t) + ' spawn must be on solid ground'); if (!f) p.push(tn(t) + ' team needs a flag'); else if (!stand(f[1])) p.push(tn(t) + ' flag must be on solid ground'); }
    } else if (cm.game === 'spleef') {
      var L0 = M.unrle((cm.L || [])[0]), cnt = 0; for (var i = 0; i < N; i++) if (L0[i]) cnt++;
      if (cnt < 40) p.push('Paint at least 40 tiles on floor 1 (the top floor)');
      var sps = mk.sp || []; if (sps.length < 2) p.push('Place at least 2 spawn points');
      sps.forEach(function (q, k) { if (!L0[q[1]]) p.push('Spawn #' + (k + 1) + ' must be on a floor-1 tile'); });
    } else if (cm.game === 'hide') {
      if (!mk.seek || !mk.seek.length) p.push('Place the seeker spawn (their cage)'); else if (!stand(mk.seek[0])) p.push('Seeker spawn must be on ground');
      if (!mk.hs || !mk.hs.length) p.push('Place at least one hider spawn');
      if ((cm.props || []).length < 8) p.push('Place at least 8 props for hiders to copy');
    } else p.push('Pick a game');
    return p;
  };
  // Turn a built-in map into an editable custom map (builder templates).
  M.toCustom = function (game, seed) { // the Studio edits 72x72 maps, so copies of the big maps are made at that size
    var keepR = M.R_SIZE; M.R_SIZE = 72;
    var m; try { m = game === 'bw' ? B.genMap(72) : M.genMap(game, seed || 7); } finally { M.R_SIZE = keepR; }
    B.setDims(72, 72);
    var mk = {}, i, cm = { v: 1, game: game, name: '', g: M.rle(m.g), w: [], props: [], mk: mk };
    for (i = 0; i < N; i++) if (m.w[i]) cm.w.push([i, m.w[i], m.wc[i]]);
    var ti = function (x, y) { return Math.floor(y / T) * W + Math.floor(x / T); };
    if (game === 'bw') {
      mk.sp = []; mk.bed = []; mk.tg = []; mk.shop = []; mk.up = []; mk.dia = []; mk.em = [];
      m.bases.forEach(function (b, t) { mk.sp.push([t, ti(b.spawn.x, b.spawn.y)]); });
      m.beds.forEach(function (b) { var dir = 0; M.DIRS.forEach(function (d, k) { if (d[0] === b.dir[0] && d[1] === b.dir[1]) dir = k; }); mk.bed.push([b.team, b.foot, dir]); });
      m.gens.forEach(function (gn) { if (gn.team != null) { if (gn.kind === 'iron') mk.tg.push([gn.team, gn.tile]); } else mk[gn.kind].push(gn.tile); });
      m.npcs.forEach(function (n) { mk[n.kind].push([n.team, n.tile]); });
    } else if (game === 'ctf') {
      mk.sp = m.bases.map(function (b, t) { return [t, ti(b.spawn.x, b.spawn.y)]; });
      mk.flag = m.bases.map(function (b, t) { return [t, b.flagTile]; });
      mk.pick = (m.pickSpots || []).map(function (s) { return ti(s.x, s.y); });
    } else if (game === 'spleef') {
      cm.L = m.L.map(function (L) { var a = new Uint8Array(N); for (var k = 0; k < N; k++) a[k] = L[k] ? 1 : 0; return M.rle(a); });
      mk.sp = m.spawns.map(function (s, k) { return [k, ti(s.x, s.y)]; });
    } else if (game === 'hide') {
      cm.props = m.props.map(function (p) { return [p.tile, p.kind]; });
      mk.hs = m.hideSpawns.map(function (s) { return ti(s.x, s.y); });
      mk.seek = [ti(m.seekSpawn.x, m.seekSpawn.y)];
    }
    return cm;
  };
  M.blankCustom = function (game) {
    var g = new Uint8Array(N), cm = { v: 1, game: game, name: '', w: [], props: [], mk: {} };
    var r = game === 'spleef' ? 0 : 10;
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) g[(36 + y) * W + 36 + x] = B.G.GRASS;
    cm.g = M.rle(g);
    if (game === 'spleef') { cm.L = []; for (var z = 0; z < M.SP_LAYERS; z++) { var a = new Uint8Array(N); var R = 12 - z; for (y = -R; y <= R; y++) for (x = -R; x <= R; x++) if (x * x + y * y <= R * R) a[(36 + y) * W + 36 + x] = 1; cm.L.push(M.rle(a)); } }
    return cm;
  };

  // ================================================================ DUELS
  // A tight arena over the void: knockback matters.
  M.genDuel = function (seed) {
    var m = blank(); m.game = 'duel';
    var r = rng(seed || 3);
    fill(m, 27, 30, 45, 42, G.COBBLE, true);
    fill(m, 28, 29, 44, 43, G.COBBLE, true);
    disc(m, 36, 36, 3, G.MID);
    [[31, 33], [41, 33], [31, 39], [41, 39]].forEach(function (p) { m.g[p[1] * W + p[0]] = G.ROCK; });
    // a couple of random bite marks so arenas differ a little
    for (var k = 0; k < 3; k++) { var ex = 28 + Math.floor(r() * 17), ey = r() < 0.5 ? 29 : 43; if (Math.abs(ex - 36) > 3) m.g[ey * W + ex] = 0; }
    fill(m, 28, 35, 29, 37, G.PAD); fill(m, 43, 35, 44, 37, G.PAD);
    m.bases = [
      { team: 0, cx: 28, cy: 36, inward: [1, 0], right: [0, 1], spawn: { x: tcx(28) + 10, y: tcx(36) }, rect: [27, 29, 30, 43] },
      { team: 1, cx: 44, cy: 36, inward: [-1, 0], right: [0, 1], spawn: { x: tcx(44) - 10, y: tcx(36) }, rect: [42, 29, 45, 43] },
    ];
    for (var i = 0; i < N; i++) m.noBuild[i] = 1;
    return m;
  };
  // ================================================================ MURDER MYSTERY
  // The Prop Hunt village, but the props are just furniture: everyone looks innocent.
  M.genMurder = function (seed) {
    var m = M.genHide(seed); m.game = 'murder'; m.cage = null;
    var spots = m.hideSpawns.concat([m.seekSpawn]);
    m.bases = [];
    for (var t = 0; t < 8; t++) { var s = spots[t % spots.length]; m.bases.push({ team: t, cx: Math.floor(s.x / T), cy: Math.floor(s.y / T), spawn: s, inward: [0, 1], right: [1, 0], rect: [0, 0, 0, 0] }); }
    return m;
  };

  // ================================================================ STARSHIP TRAITOR
  // A spaceship: rooms joined by corridors, walls wherever floor meets space. Shared by server and client.
  // m.trRoom[i] = room index (or 255 in a corridor). m.trSt = task stations, m.trVents, m.trTable, m.trSpawns.
  M.TR_ROOMS = [
    { k: 'mess', n: 'Mess Hall', r: [27, 9, 44, 23], c: '#5c6f86' },
    { k: 'med', n: 'Med Bay', r: [16, 11, 25, 21], c: '#4f8a83' },
    { k: 'comms', n: 'Comms', r: [46, 11, 55, 21], c: '#6a6390' },
    { k: 'engine', n: 'Engine Room', r: [4, 27, 15, 40], c: '#8a6a4f' },
    { k: 'bridge', n: 'Bridge', r: [56, 27, 67, 40], c: '#4f6e9a' },
    { k: 'reactor', n: 'Reactor', r: [4, 45, 14, 58], c: '#8a4f5c' },
    { k: 'elec', n: 'Electrical', r: [19, 46, 28, 57], c: '#857a3f' },
    { k: 'storage', n: 'Storage', r: [31, 44, 41, 60], c: '#6b6b6b' },
    { k: 'oxygen', n: 'Oxygen', r: [44, 46, 53, 56], c: '#3f8564' },
    { k: 'shields', n: 'Shields', r: [57, 45, 67, 57], c: '#5a5f99' },
  ];
  // task kinds: hold = keep the button held, wires = join matching colours, dial = stop the needle in the zone,
  // code = type the number shown, taps = press every glowing cell, and (traitor-tasks.js) swipe, simon, steer,
  // pump, rocks, sliders, sort, order, valve, scrub. sec = the shortest time it can honestly take.
  M.TR_KINDS = {
    hold: { sec: 4 }, wires: { sec: 3 }, dial: { sec: 3 }, code: { sec: 3 }, taps: { sec: 3 },
    swipe: { sec: 2 }, simon: { sec: 6 }, steer: { sec: 3 }, pump: { sec: 3 }, rocks: { sec: 5 },
    sliders: { sec: 3 }, sort: { sec: 4 }, order: { sec: 3 }, valve: { sec: 3 }, scrub: { sec: 3 },
  };
  // [room, kind, name, tx, ty, chain]. A chain tag 'name:1', 'name:2' makes a two-step job: step 2 opens once step 1 is done,
  // and both always go to the same player.
  M.TR_TASKS = [
    ['mess', 'hold', 'Empty the garbage', 30, 10], ['mess', 'wires', 'Fix wiring', 42, 10], ['mess', 'swipe', 'Swipe your ID card', 44, 21], ['mess', 'valve', 'Fix the water cooler', 27, 21],
    ['med', 'hold', 'Run a body scan', 20, 12], ['med', 'code', 'Log medicine stock', 24, 20], ['med', 'simon', 'Repeat the scan pattern', 16, 20],
    ['comms', 'hold', 'Download the star map', 50, 12, 'map:1'], ['comms', 'dial', 'Tune the antenna', 54, 18], ['comms', 'order', 'Reboot the router', 55, 13],
    ['engine', 'pump', 'Refuel the engine', 6, 29, 'fuel:2'], ['engine', 'dial', 'Align engine output', 6, 38], ['engine', 'valve', 'Vent the steam', 15, 38],
    ['bridge', 'steer', 'Steer the ship', 65, 30], ['bridge', 'hold', 'Upload the star map', 65, 38, 'map:2'], ['bridge', 'rocks', 'Clear the asteroids', 57, 39], ['bridge', 'dial', 'Chart the course', 57, 28],
    ['reactor', 'simon', 'Start the reactor', 9, 46], ['reactor', 'order', 'Unlock the cooling rods', 4, 57], ['reactor', 'valve', 'Open the coolant valve', 14, 47],
    ['elec', 'wires', 'Fix wiring', 20, 47], ['elec', 'dial', 'Calibrate the power', 27, 47], ['elec', 'sliders', 'Divert power to shields', 19, 56, 'power:1'],
    ['storage', 'pump', 'Fill fuel cans', 32, 59, 'fuel:1'], ['storage', 'sort', 'Sort the cargo', 40, 59], ['storage', 'code', 'Log the cargo', 41, 47],
    ['oxygen', 'scrub', 'Clean the air filter', 45, 55], ['oxygen', 'code', 'Check O2 levels', 52, 47], ['oxygen', 'taps', 'Water the plants', 49, 56],
    ['shields', 'taps', 'Prime the shields', 62, 56], ['shields', 'wires', 'Fix wiring', 66, 46], ['shields', 'hold', 'Accept diverted power', 66, 52, 'power:2'],
  ];
  M.TR_VENTS = [ // groups: a traitor in a vent can hop to the other vents of the same group
    [[12, 29], [12, 55], [22, 19]],        // engine, reactor, med bay
    [[25, 55], [38, 46], [50, 53]],        // electrical, storage, oxygen
    [[53, 19], [59, 29], [64, 49]],        // comms, bridge, shields
  ];
  // furniture: [kind, tx, ty, w, h, solid, label]. Solid pieces block walking (bots path around them too).
  // Kinds starting with 'w' hang on the front face of a north wall (ty is the wall row); they never block anything.
  M.TR_DECO = [
    // mess hall
    ['table', 30, 19, 2, 2, 1], ['table', 41, 19, 2, 2, 1], ['bench', 30, 21, 2, 1, 1], ['bench', 41, 21, 2, 1, 1],
    ['vend', 28, 9, 1, 1, 1], ['vend', 29, 9, 1, 1, 1], ['counter', 38, 9, 3, 1, 1], ['pot', 27, 23, 1, 1, 1], ['pot', 44, 9, 1, 1, 1], ['pot', 44, 23, 1, 1, 1],
    ['wwin', 33, 8, 6, 1, 0], ['wscreen', 27, 8, 2, 1, 0, 'MENU'], ['wchute', 30, 8, 1, 1, 0], ['wposter', 42, 8, 1, 1, 0], ['wscreen', 43, 8, 2, 1, 0, 'NEWS'],
    // med bay
    ['bed', 17, 14, 1, 2, 1], ['bed', 17, 17, 1, 2, 1], ['scanpad', 20, 15, 2, 2, 0], ['cabinet', 22, 11, 2, 1, 1], ['ivstand', 16, 16, 1, 1, 1],
    ['desk', 23, 17, 2, 1, 1], ['pot', 25, 11, 1, 1, 1], ['rug', 19, 18, 3, 2, 0], ['wecg', 18, 10, 2, 1, 0], ['wcross', 21, 10, 1, 1, 0], ['wscreen', 23, 10, 2, 1, 0, 'VITALS'],
    // comms
    ['rack', 46, 12, 1, 2, 1], ['rack', 46, 19, 1, 2, 1], ['dish', 51, 15, 2, 2, 0], ['console', 52, 11, 2, 1, 1], ['rack', 55, 20, 1, 2, 1],
    ['cables', 47, 14, 3, 3, 0], ['wradar', 48, 10, 2, 1, 0], ['wscreen', 51, 10, 2, 1, 0, 'SIGNAL'], ['wwin', 54, 10, 2, 1, 0],
    // engine room
    ['engine', 9, 32, 3, 3, 1], ['engine', 9, 36, 3, 3, 1], ['barrel', 14, 28, 1, 1, 1], ['barrel', 15, 28, 1, 1, 1], ['fuelpump', 4, 33, 1, 2, 1],
    ['toolbox', 13, 39, 1, 1, 0], ['pipes', 4, 27, 12, 1, 0], ['wpipe', 4, 26, 12, 1, 0], ['wwarn', 8, 26, 1, 1, 0], ['wwarn', 13, 26, 1, 1, 0],
    // bridge
    ['navdesk', 62, 33, 2, 2, 1], ['window', 67, 30, 1, 8, 0], ['helm', 60, 34, 1, 1, 1], ['holomap', 58, 31, 2, 2, 0], ['console', 57, 36, 2, 1, 1], ['console', 62, 28, 2, 1, 1],
    ['wwin', 57, 26, 10, 1, 0], ['wsign', 66, 26, 1, 1, 0, 'BRIDGE'],
    // reactor
    ['core', 8, 50, 3, 3, 1], ['hazbox', 7, 49, 5, 5, 0], ['coolant', 5, 47, 1, 2, 1], ['coolant', 12, 47, 1, 2, 1], ['barrel', 6, 57, 1, 1, 1], ['barrel', 7, 57, 1, 1, 1],
    ['wwarn', 5, 44, 1, 1, 0], ['wrad', 11, 44, 1, 1, 0], ['wwarn', 13, 44, 1, 1, 0], ['wpipe', 4, 44, 4, 1, 0],
    // electrical
    ['generator', 26, 51, 2, 2, 1], ['hazard', 21, 54, 3, 1, 0], ['battery', 28, 53, 1, 2, 1], ['switchbox', 28, 49, 1, 1, 1], ['cables', 21, 49, 4, 2, 0],
    ['wbreaker', 19, 45, 3, 1, 0], ['wwarn', 26, 45, 1, 1, 0], ['wscreen', 27, 45, 2, 1, 0, 'POWER'],
    // storage
    ['crate', 32, 48, 2, 2, 1], ['crate', 39, 50, 2, 2, 1], ['crate', 35, 54, 2, 2, 1], ['crate', 33, 53, 1, 1, 1], ['container', 38, 55, 2, 3, 1],
    ['shelf', 31, 45, 1, 2, 1], ['barrel', 41, 52, 1, 1, 1], ['barrel', 41, 53, 1, 1, 1], ['conveyor', 32, 57, 5, 1, 0], ['wposter', 32, 43, 1, 1, 0], ['wsign', 39, 43, 2, 1, 0, 'CARGO'],
    // oxygen
    ['tank', 45, 48, 1, 2, 1], ['tank', 44, 51, 1, 2, 1], ['plants', 49, 49, 3, 2, 0], ['fanfloor', 46, 52, 2, 2, 0], ['planter', 52, 55, 2, 1, 1],
    ['wfan', 44, 45, 2, 1, 0], ['wwin', 51, 45, 3, 1, 0],
    // shields
    ['emitter', 61, 50, 3, 3, 0], ['console', 58, 46, 2, 1, 1], ['battery', 67, 55, 1, 2, 1], ['battery', 57, 55, 1, 2, 1],
    ['wscreen', 64, 44, 2, 1, 0, 'SHIELDS'], ['wposter', 58, 44, 1, 1, 0], ['wwin', 66, 44, 2, 1, 0],
    // corridors: windows to space and signs at the junctions
    ['wwin', 24, 32, 3, 1, 0], ['wwin', 29, 32, 3, 1, 0], ['wwin', 39, 32, 3, 1, 0], ['wwin', 43, 32, 4, 1, 0], ['wwin', 53, 32, 3, 1, 0],
    ['wsign', 16, 32, 2, 1, 0, 'ENGINE'], ['wsign', 32, 32, 2, 1, 0, 'MESS'], ['wsign', 47, 32, 2, 1, 0, 'COMMS'], ['wsign', 18, 32, 2, 1, 0, 'MED BAY'],
    ['arrows', 26, 34, 2, 1, 0], ['arrows', 44, 34, 2, 1, 0],
    // extra pieces for the roomier rooms
    ['console', 64, 55, 2, 1, 1], ['pot', 57, 47, 1, 1, 1], ['cables', 58, 53, 3, 2, 0], ['barrel', 67, 50, 1, 1, 1],
    ['console', 65, 33, 2, 1, 1], ['pot', 56, 27, 1, 1, 1], ['pot', 67, 40, 1, 1, 1],
    ['shelf', 31, 51, 1, 2, 1], ['crate', 39, 45, 1, 1, 1], ['crate', 40, 45, 1, 1, 1],
    ['shelf', 4, 36, 1, 2, 1], ['barrel', 4, 39, 1, 1, 1], ['barrel', 5, 39, 1, 1, 1], ['console', 4, 28, 1, 1, 1],
    ['pot', 16, 11, 1, 1, 1], ['pot', 55, 11, 1, 1, 1], ['console', 47, 20, 2, 1, 1],
  ];
  // The Ship's corridors and fixed spots (Orbital Station has its own below).
  M.TR_MAPS = {
    ship: { name: 'The Ship', rooms: M.TR_ROOMS, tasks: M.TR_TASKS, deco: M.TR_DECO, vents: M.TR_VENTS,
      halls: [[15, 33, 56, 35], [34, 23, 37, 33], [34, 35, 37, 44], [25, 15, 27, 17], [44, 15, 46, 17], [20, 21, 22, 33], [49, 21, 51, 33], [8, 40, 10, 45], [22, 35, 24, 46], [47, 35, 49, 46], [60, 40, 62, 45], [53, 50, 57, 52], [14, 50, 19, 52]],
      table: [34, 15, 37, 17], lights: [24, 56], reactor: [[5, 51], [13, 51]] },
    // ORBITAL STATION: a round Command Hub with the meeting table, a ring corridor around it, and eight modules outside the ring.
    station: { name: 'Orbital Station',
      rooms: [
        { k: 'hub', n: 'Command Hub', r: [29, 29, 43, 43], c: '#4f6e9a', circle: [36, 36, 7.4] },
        { k: 'obs', n: 'Observatory', r: [28, 2, 44, 11], c: '#3f4f86' },
        { k: 'lab', n: 'Science Lab', r: [48, 6, 61, 16], c: '#4f8a83' },
        { k: 'dock', n: 'Docking Bay', r: [56, 29, 69, 43], c: '#6b6b6b' },
        { k: 'hydro', n: 'Hydroponics', r: [48, 56, 61, 66], c: '#3f8564' },
        { k: 'core', n: 'Fusion Core', r: [28, 61, 44, 69], c: '#8a4f5c' },
        { k: 'cargo', n: 'Cargo Hold', r: [11, 56, 24, 66], c: '#8a6a4f' },
        { k: 'quarters', n: 'Crew Quarters', r: [2, 29, 15, 43], c: '#6a6390' },
        { k: 'comms', n: 'Comms Array', r: [11, 6, 24, 16], c: '#857a3f' },
      ],
      ring: [36, 36, 14, 17.2],
      halls: [[35, 20, 37, 29], [35, 43, 37, 52], [20, 35, 29, 37], [43, 35, 52, 37],          // spokes: hub <-> ring
        [35, 11, 37, 20], [35, 52, 37, 61], [15, 35, 20, 37], [52, 35, 56, 37],                 // ring <-> N, S, W, E modules
        [49, 16, 51, 28], [49, 44, 51, 56], [21, 16, 23, 28], [21, 44, 23, 56]],                 // ring <-> the corner modules
      tasks: [
        ['hub', 'swipe', 'Swipe your ID card', 31, 40], ['hub', 'code', 'Log the shift report', 41, 32],
        ['obs', 'steer', 'Aim the telescope', 30, 3], ['obs', 'rocks', 'Clear space debris', 42, 3], ['obs', 'hold', 'Upload telemetry', 30, 10, 'data:2'],
        ['lab', 'simon', 'Run the experiment', 50, 7], ['lab', 'sort', 'Sort the samples', 59, 7], ['lab', 'pump', 'Prepare seed pods', 60, 15, 'seed:1'],
        ['dock', 'pump', 'Refuel the shuttle', 68, 30, 'fuel:2'], ['dock', 'valve', 'Seal the airlock', 68, 42], ['dock', 'order', 'Unlock the docking clamps', 58, 42],
        ['hydro', 'taps', 'Plant the seed pods', 50, 65, 'seed:2'], ['hydro', 'scrub', 'Clean the grow lights', 59, 65], ['hydro', 'dial', 'Set the humidity', 60, 57],
        ['core', 'simon', 'Start the fusion core', 36, 68], ['core', 'sliders', 'Balance the plasma', 30, 68], ['core', 'valve', 'Vent the coolant', 42, 68],
        ['cargo', 'pump', 'Fill fuel cells', 12, 65, 'fuel:1'], ['cargo', 'sort', 'Sort the cargo', 22, 65], ['cargo', 'code', 'Scan the manifest', 12, 57],
        ['quarters', 'scrub', 'Tidy the bunks', 3, 30], ['quarters', 'wires', 'Fix the lights', 3, 42], ['quarters', 'dial', 'Set the alarm clock', 14, 42],
        ['comms', 'hold', 'Download telemetry', 12, 7, 'data:1'], ['comms', 'dial', 'Tune the dish', 22, 7], ['comms', 'wires', 'Fix wiring', 23, 15],
      ],
      vents: [[[3, 33], [12, 10], [12, 62]], [[60, 10], [60, 62], [68, 35]], [[43, 10], [32, 67], [26, 46]]],
      table: [34, 35, 37, 37], lights: [15, 16], reactor: [[31, 62], [41, 62]],
      deco: [
        // command hub
        ['pot', 30, 33, 1, 1, 1], ['pot', 42, 39, 1, 1, 1], ['console', 32, 31, 2, 1, 1], ['wscreen', 32, 29, 2, 1, 0, 'STATUS'], ['wscreen', 39, 29, 2, 1, 0, 'ORBIT'],
        // observatory: a wall of windows, telescopes and a star map
        ['wwin', 28, 1, 17, 1, 0], ['holomap', 35, 5, 2, 2, 0], ['navdesk', 32, 6, 2, 2, 1], ['navdesk', 39, 6, 2, 2, 1], ['console', 28, 6, 2, 1, 1], ['console', 43, 6, 2, 1, 1], ['rug', 34, 8, 4, 2, 0],
        // science lab
        ['cabinet', 52, 6, 2, 1, 1], ['coolant', 55, 6, 1, 2, 1], ['coolant', 56, 6, 1, 2, 1], ['desk', 52, 11, 2, 1, 1], ['desk', 56, 11, 2, 1, 1], ['scanpad', 59, 10, 2, 2, 0], ['wecg', 52, 5, 2, 1, 0], ['wscreen', 56, 5, 2, 1, 0, 'SAMPLES'], ['pot', 48, 6, 1, 1, 1],
        // docking bay
        ['hazbox', 61, 33, 6, 6, 0], ['container', 57, 30, 2, 3, 1], ['crate', 66, 30, 1, 1, 1], ['crate', 67, 30, 1, 1, 0], ['barrel', 57, 40, 1, 1, 1], ['barrel', 57, 41, 1, 1, 1], ['fuelpump', 69, 36, 1, 2, 1], ['conveyor', 60, 42, 5, 1, 0], ['wwin', 60, 28, 6, 1, 0], ['wsign', 56, 28, 3, 1, 0, 'DOCK 2'],
        // hydroponics
        ['plants', 51, 59, 3, 2, 0], ['plants', 55, 59, 3, 2, 0], ['planter', 52, 62, 3, 1, 1], ['planter', 56, 62, 3, 1, 1], ['tank', 48, 57, 1, 2, 1], ['fanfloor', 54, 64, 2, 2, 0], ['wfan', 59, 55, 2, 1, 0], ['wwin', 54, 55, 4, 1, 0],
        // fusion core
        ['core', 35, 63, 3, 3, 1], ['hazbox', 34, 62, 5, 5, 0], ['coolant', 29, 62, 1, 2, 1], ['coolant', 43, 62, 1, 2, 1], ['battery', 28, 66, 1, 2, 1], ['battery', 44, 66, 1, 2, 1], ['wwarn', 30, 60, 1, 1, 0], ['wrad', 33, 60, 1, 1, 0], ['wwarn', 42, 60, 1, 1, 0], ['wpipe', 38, 60, 3, 1, 0],
        // cargo hold
        ['crate', 14, 58, 2, 2, 1], ['crate', 18, 60, 2, 2, 1], ['container', 22, 57, 2, 3, 1], ['shelf', 11, 59, 1, 2, 1], ['barrel', 16, 64, 1, 1, 1], ['barrel', 17, 64, 1, 1, 1], ['conveyor', 13, 62, 4, 1, 0], ['wposter', 13, 55, 1, 1, 0], ['wsign', 16, 55, 3, 1, 0, 'CARGO'],
        // crew quarters
        ['bed', 5, 31, 1, 2, 1], ['bed', 8, 31, 1, 2, 1], ['bed', 11, 31, 1, 2, 1], ['bed', 5, 39, 1, 2, 1], ['bed', 8, 39, 1, 2, 1], ['bed', 11, 39, 1, 2, 1], ['rug', 6, 35, 5, 2, 0], ['vend', 2, 36, 1, 1, 1], ['pot', 15, 30, 1, 1, 1], ['wposter', 4, 28, 1, 1, 0], ['wposter', 10, 28, 1, 1, 0], ['wscreen', 6, 28, 3, 1, 0, 'MORNING NEWS'],
        // comms array
        ['dish', 16, 9, 2, 2, 0], ['rack', 11, 11, 1, 2, 1], ['rack', 24, 10, 1, 2, 1], ['console', 18, 13, 2, 1, 1], ['switchbox', 14, 15, 1, 1, 1], ['cables', 12, 13, 4, 2, 0], ['wradar', 13, 5, 2, 1, 0], ['wscreen', 19, 5, 3, 1, 0, 'UPLINK'],
        // the ring corridor: windows to space on the north walls, and floor lights
        ['arrows', 27, 22, 2, 1, 0], ['arrows', 43, 50, 2, 1, 0],
        ['wwin', 30, 19, 4, 1, 0], ['wwin', 39, 19, 4, 1, 0], ['wwin', 28, 20, 2, 1, 0], ['wwin', 43, 20, 2, 1, 0],
        ['wsign', 23, 34, 3, 1, 0, 'QUARTERS'], ['wsign', 46, 34, 3, 1, 0, 'DOCK'], ['wsign', 31, 49, 4, 1, 0, 'COMMAND HUB'], ['wsign', 38, 49, 4, 1, 0, 'FUSION CORE'],
      ] },
  };
  M.genTraitor = function (key) {
    var L = M.TR_MAPS[key] || M.TR_MAPS.ship;
    var m = blank(); m.game = 'traitor'; m.trMap = M.TR_MAPS[key] ? key : 'ship'; m.trRooms = L.rooms;
    var room = new Uint8Array(N); for (var i = 0; i < N; i++) room[i] = 254;
    function fl(x0, y0, x1, y1, rk) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var j = y * W + x; m.g[j] = G.FLOOR; if (rk != null) room[j] = rk; else if (room[j] === 254) room[j] = 255; } }
    L.rooms.forEach(function (q, k) {
      if (q.circle) { for (var y = q.r[1]; y <= q.r[3]; y++) for (var x = q.r[0]; x <= q.r[2]; x++) if (Math.hypot(x - q.circle[0], y - q.circle[1]) <= q.circle[2]) { var j = y * W + x; m.g[j] = G.FLOOR; room[j] = k; } }
      else fl(q.r[0], q.r[1], q.r[2], q.r[3], k);
    });
    if (L.ring) { var rg = L.ring; for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) { var d = Math.hypot(xx - rg[0], yy - rg[1]); if (d >= rg[2] && d <= rg[3]) { var jj = yy * W + xx; m.g[jj] = G.FLOOR; if (room[jj] === 254) room[jj] = 255; } } }
    L.halls.forEach(function (c) { fl(c[0], c[1], c[2], c[3]); });
    // walls: every empty tile touching a floor tile
    var walls = [];
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
      var j = y * W + x; if (m.g[j]) continue;
      var touch = false; for (var dy = -1; dy <= 1 && !touch; dy++) for (var dx = -1; dx <= 1; dx++) if (m.g[(y + dy) * W + x + dx] === G.FLOOR) { touch = true; break; }
      if (touch) walls.push(j);
    }
    walls.forEach(function (j) { m.g[j] = G.FLOOR; m.w[j] = 4; room[j] = 253; });
    for (i = 0; i < N; i++) { m.noBuild[i] = 1; m.noMine[i] = 1; }
    m.trRoom = room;
    // the meeting table (solid); the emergency button sits on it
    var tb = L.table; m.trTable = { x: 0, y: 0, tiles: [] };
    for (y = tb[1]; y <= tb[3]; y++) for (x = tb[0]; x <= tb[2]; x++) { m.obj[y * W + x] = 9; m.trTable.tiles.push(y * W + x); }
    m.trTable.x = (tb[0] + tb[2] + 1) / 2 * T; m.trTable.y = (tb[1] + tb[3] + 1) / 2 * T;
    m.trDeco = L.deco.map(function (d) { for (var yy = d[2]; yy < d[2] + d[4]; yy++) for (var xx = d[1]; xx < d[1] + d[3]; xx++) if (d[5]) m.obj[yy * W + xx] = 9; return { k: d[0], tx: d[1], ty: d[2], w: d[3], h: d[4], solid: !!d[5], wall: d[0].charAt(0) === 'w' && d[0] !== 'window', label: d[6] || '', x: d[1] * T, y: d[2] * T }; });
    // stations: stand next to them (they're against a wall, so the tile itself stays walkable)
    m.trSt = L.tasks.map(function (t, k) { return { id: k, room: t[0], kind: t[1], name: t[2], tx: t[3], ty: t[4], x: tcx(t[3]), y: tcx(t[4]), chain: t[5] || '' }; });
    m.trSt.forEach(function (q) { if (!q.chain) return; var p = q.chain.split(':'), step = +p[1]; m.trSt.forEach(function (o) { if (o.chain === p[0] + ':' + (step + 1)) q.next = o.id; if (o.chain === p[0] + ':' + (step - 1)) q.prev = o.id; }); q.step = step; q.steps = m.trSt.filter(function (o) { return o.chain.split(':')[0] === p[0]; }).length; });
    m.trFix = { lights: { x: tcx(L.lights[0]), y: tcx(L.lights[1]), tx: L.lights[0], ty: L.lights[1] }, reactor: L.reactor.map(function (p) { return { x: tcx(p[0]), y: tcx(p[1]), tx: p[0], ty: p[1] }; }) };
    m.trVents = []; L.vents.forEach(function (g, gi) { g.forEach(function (v) { m.trVents.push({ id: m.trVents.length, g: gi, tx: v[0], ty: v[1], x: tcx(v[0]), y: tcx(v[1]) }); }); });
    // spawns around the table
    m.trSpawns = []; for (var a = 0; a < 16; a++) { var an = (a % 2 ? a + 8 : a) / 16 * Math.PI * 2; m.trSpawns.push({ x: m.trTable.x + Math.cos(an) * 3.5 * T, y: m.trTable.y + Math.sin(an) * 2.9 * T }); }
    m.bases = []; for (var t2 = 0; t2 < 8; t2++) { var s2 = m.trSpawns[t2]; m.bases.push({ team: t2, cx: Math.floor(s2.x / T), cy: Math.floor(s2.y / T), spawn: s2, inward: [0, 1], right: [1, 0], rect: [0, 0, 0, 0] }); }
    return m;
  };
  M.trRoomAt = function (m, x, y) { var tx = Math.floor(x / T), ty = Math.floor(y / T); if (tx < 0 || ty < 0 || tx >= W || ty >= H) return null; var R = m.trRooms || M.TR_ROOMS, k = m.trRoom[ty * W + tx]; return k < R.length ? R[k] : null; };
  // ================================================================ SCROLL ROYALE MAP
  // An island with towns (houses with roofs), a farm, a quarry, a park, roads, forests and destructible stuff.
  // Destructibles: m.rgObjs [{id, i, kind}] (tile is solid via m.obj = 9). Houses: m.houses [{x0,y0,x1,y1}] (roofs drawn by the client).
  M.R_OBJ = { tree: { hp: 170, r: 17 }, pine: { hp: 170, r: 15 }, bush: { hp: 40, r: 14, soft: 1 }, crate: { hp: 70, r: 15, loot: 1 }, barrel: { hp: 45, r: 13, boom: 1 }, rock: { hp: 320, r: 17 }, hay: { hp: 60, r: 16 } };
  M.R_WALL_HP = 220;
  M.R_SIZE = 144;
  M.genRoyale = function (seed) {
    var S2 = M.R_SIZE; B.setDims(S2, S2);
    var m = blank(); m.game = 'royale'; m.props = []; m.rgObjs = []; m.houses = []; m.chestSpots = []; m.lootSpots = []; m.vehSpots = []; m.pois = [];
    var r = rng(seed || 7), C = (S2 - 1) / 2, RAD = C - 3;
    function ri(a, b) { return a + ((r() * (b - a + 1)) | 0); }
    function inb(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
    function setG(x, y, v) { if (inb(x, y) && m.g[y * W + x] && m.g[y * W + x] !== G.ROCK) m.g[y * W + x] = v; }
    function okG(x, y) { var i = y * W + x; return inb(x, y) && m.g[i] && m.g[i] !== G.ROCK; }
    function rect(x0, y0, x1, y1, v) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) setG(x, y, v); }
    function blob(cx, cy, rr, v, rough) { for (var y = -rr - 2; y <= rr + 2; y++) for (var x = -rr - 2; x <= rr + 2; x++) { var a = Math.atan2(y, x), d = Math.hypot(x, y), lim = rr * (1 + (rough || 0.18) * Math.sin(a * 3 + cx) * Math.cos(a * 2 + cy)); if (d <= lim) setG(cx + x, cy + y, v); } }
    // ---- island: big wobbly coast with a couple of bays
    var ph = [r() * 6, r() * 6, r() * 6];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var dx = (x - C) / RAD, dy = (y - C) / RAD, a = Math.atan2(dy, dx);
      var wob = 0.05 * Math.sin(a * 3 + ph[0]) + 0.035 * Math.sin(a * 7 + ph[1]) + 0.02 * Math.sin(a * 13 + ph[2]);
      var d = Math.pow(Math.pow(Math.abs(dx), 2.6) + Math.pow(Math.abs(dy), 2.6), 1 / 2.6);
      if (d < 0.97 - wob) m.g[y * W + x] = d > 0.9 - wob ? G.SAND : G.GRASS;
    }
    for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { var i = y * W + x; if (!m.g[i]) continue; if (!m.g[i - 1] || !m.g[i + 1] || !m.g[i - W] || !m.g[i + W]) m.g[i] = G.ROCK; }
    // ---- towns on a ring + the middle
    var NAMES = ['Scroll City', 'Gim Farms', 'Bedrock Quarry', 'Pixel Park', 'Lazy Lagoon', 'Dusty Diner', 'Pleasant Pines', 'Snack Shack', 'Crater Camp', 'Frosty Peaks', 'Sunny Shores', 'Neon Market'];
    var KIND = { 'Gim Farms': 'farm', 'Bedrock Quarry': 'quarry', 'Pixel Park': 'park', 'Lazy Lagoon': 'beach', 'Sunny Shores': 'beach', 'Pleasant Pines': 'forest', 'Frosty Peaks': 'snow', 'Crater Camp': 'quarry', 'Dusty Diner': 'desert' };
    var towns = [{ name: 'Storm Tower', x: Math.round(C), y: Math.round(C), big: 1, kind: 'city' }];
    var ring = NAMES.length, a0 = r() * 6.28;
    for (var k = 0; k < ring; k++) { var aa = a0 + k / ring * 6.283 + (r() - 0.5) * 0.25, rr2 = RAD * (k % 2 ? 0.7 : 0.4) * (0.95 + r() * 0.08); towns.push({ name: NAMES[k], x: Math.round(C + Math.cos(aa) * rr2), y: Math.round(C + Math.sin(aa) * rr2), big: k === 0 ? 1 : 0, kind: KIND[NAMES[k]] || 'town' }); }
    // ---- biomes under the towns
    towns.forEach(function (t) {
      if (t.kind === 'beach') blob(t.x, t.y, 11, G.SAND, 0.3);
      else if (t.kind === 'desert') blob(t.x, t.y, 12, G.SAND, 0.35);
      else if (t.kind === 'snow') { blob(t.x, t.y, 13, G.SNOW, 0.3); blob(t.x + 3, t.y - 2, 3, G.ICE, 0.2); }
      else if (t.kind === 'quarry') { for (var q = 0; q < 70; q++) { var qa = r() * 6.28, qd = r() * 11; setG(Math.round(t.x + Math.cos(qa) * qd), Math.round(t.y + Math.sin(qa) * qd), G.STONE); } }
      else if (t.kind === 'park') { blob(t.x - 5, t.y - 4, 4, G.ICE, 0.15); }
    });
    // ---- roads: ring road + spokes + neighbours
    function road(x0, y0, x1, y1) { var steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), lx = -1, ly = -1; for (var s2 = 0; s2 <= steps; s2++) { var t2 = steps ? s2 / steps : 0, xx = Math.round(x0 + (x1 - x0) * t2), yy = Math.round(y0 + (y1 - y0) * t2); if (xx === lx && yy === ly) continue; lx = xx; ly = yy; for (var oy = 0; oy <= 1; oy++) for (var ox = 0; ox <= 1; ox++) setG(xx + ox, yy + oy, G.PATH); } }
    function lroad(x0, y0, x1, y1) { if (r() < 0.5) { road(x0, y0, x1, y0); road(x1, y0, x1, y1); } else { road(x0, y0, x0, y1); road(x0, y1, x1, y1); } }
    var ringT = towns.slice(1).sort(function (p, q) { return Math.atan2(p.y - C, p.x - C) - Math.atan2(q.y - C, q.x - C); });
    for (k = 0; k < ringT.length; k++) { var A1 = ringT[k], B1 = ringT[(k + 1) % ringT.length]; lroad(A1.x, A1.y, B1.x, B1.y); if (k % 3 === 0) lroad(towns[0].x, towns[0].y, A1.x, A1.y); }
    // ---- buildings
    var occ = new Uint8Array(N);
    function free(x0, y0, x1, y1) { for (var yy = y0 - 3; yy <= y1 + 3; yy++) for (var xx = x0 - 3; xx <= x1 + 3; xx++) { if (!okG(xx, yy) || occ[yy * W + xx]) return false; } for (yy = y0; yy <= y1; yy++) for (xx = x0; xx <= x1; xx++) if (m.g[yy * W + xx] === G.PATH) return false; return true; }
    function house(x0, y0, w, h, name) {
      var x1 = x0 + w - 1, y1 = y0 + h - 1; if (!free(x0, y0, x1, y1)) return false;
      for (var yy = y0 - 1; yy <= y1 + 1; yy++) for (var xx = x0 - 1; xx <= x1 + 1; xx++) occ[yy * W + xx] = 1;
      for (yy = y0; yy <= y1; yy++) for (xx = x0; xx <= x1; xx++) m.g[yy * W + xx] = G.FLOOR;
      for (xx = x0; xx <= x1; xx++) { wall(m, xx, y0, 2, 0); wall(m, xx, y1, 2, 0); }
      for (yy = y0; yy <= y1; yy++) { wall(m, x0, yy, 2, 0); wall(m, x1, yy, 2, 0); }
      // doors (2 tiles wide on the long sides, 1 on the short), at least two of them
      var sides = [0, 1, 2, 3], nd = 2 + (w * h > 70 ? 1 : 0); for (var q4 = 3; q4 > 0; q4--) { var j4 = (r() * (q4 + 1)) | 0, t4 = sides[q4]; sides[q4] = sides[j4]; sides[j4] = t4; }
      for (var s3 = 0; s3 < nd; s3++) { var sd = sides[s3];
        if (sd < 2) { var dx2 = ri(x0 + 1, x1 - 2), yy2 = sd ? y1 : y0; m.w[yy2 * W + dx2] = 0; m.w[yy2 * W + dx2 + 1] = 0; }
        else { var dy2 = ri(y0 + 1, y1 - 1), xx2 = sd === 2 ? x0 : x1; m.w[dy2 * W + xx2] = 0; } }
      // big buildings get an inner wall with a doorway (rooms!)
      if (w >= 9 && h >= 6) { var mx = ri(x0 + 3, x1 - 3), gap = ri(y0 + 1, y1 - 2); for (yy = y0 + 1; yy < y1; yy++) if (yy !== gap && yy !== gap + 1) wall(m, mx, yy, 2, 0); }
      else if (h >= 8 && w >= 6) { var my = ri(y0 + 3, y1 - 3), gx = ri(x0 + 1, x1 - 2); for (xx = x0 + 1; xx < x1; xx++) if (xx !== gx && xx !== gx + 1) wall(m, xx, my, 2, 0); }
      m.houses.push({ x0: x0, y0: y0, x1: x1, y1: y1, name: name || '' });
      var cx2 = (x0 + x1) >> 1, cy2 = (y0 + y1) >> 1;
      var spot = function () { for (var t3 = 0; t3 < 20; t3++) { var sx = ri(x0 + 1, x1 - 1), sy = ri(y0 + 1, y1 - 1), si = sy * W + sx; if (!m.w[si]) return si; } return cy2 * W + cx2; };
      m.chestSpots.push(spot()); if (w * h > 48 || r() < 0.4) m.chestSpots.push(spot());
      m.lootSpots.push(spot(), spot()); if (w * h > 60) m.lootSpots.push(spot(), spot());
      return true;
    }
    towns.forEach(function (t) {
      m.pois.push({ name: t.name, x: t.x, y: t.y });
      var n = t.big ? 7 : t.kind === 'farm' || t.kind === 'quarry' ? 2 : t.kind === 'forest' ? 2 : 4 + ri(0, 1), placed = 0;
      if (t.kind === 'city' || t.big) rect(t.x - 4, t.y - 4, t.x + 4, t.y + 4, G.COBBLE);
      if (t.kind === 'farm') { for (var fy = -9; fy <= 9; fy++) for (var fx = -12; fx <= 12; fx++) if ((fx + 40) % 3 === 0 && Math.abs(fy) > 3) setG(t.x + fx, t.y + fy, G.PATH); }
      for (var tries = 0; placed < n && tries < 200; tries++) {
        var big = (t.big && placed < 3) || (t.kind === 'farm' && placed === 0) || (t.kind === 'quarry' && placed === 0);
        var w = big ? ri(10, 13) : ri(7, 9), h = big ? ri(7, 10) : ri(6, 8), sp2 = t.big ? 22 : 16;
        var hx = t.x + ri(-sp2, sp2) - (w >> 1), hy = t.y + ri(-sp2, sp2) - (h >> 1);
        if (Math.abs(hx + w / 2 - t.x) < 5 && Math.abs(hy + h / 2 - t.y) < 5) continue;
        if (house(hx, hy, w, h, placed === 0 ? t.name : '')) placed++;
      }
    });
    // a few lonely cabins in the wild
    for (k = 0; k < 8; k++) { var cxp = ri(12, W - 13), cyp = ri(12, H - 13); house(cxp, cyp, ri(6, 7), ri(5, 6), ''); }
    // ---- destructibles
    var used = {};
    function obj(kind, x2, y2) {
      var i2 = y2 * W + x2; if (!okG(x2, y2) || used[i2] || occ[i2] || m.w[i2] || m.g[i2] === G.PATH || m.g[i2] === G.FLOOR || m.obj[i2]) return false;
      if (used[i2 - 1] || used[i2 + 1] || used[i2 - W] || used[i2 + W]) return false;
      used[i2] = 1; m.obj[i2] = 9; m.rgObjs.push({ id: m.rgObjs.length + 1, i: i2, kind: kind }); return true;
    }
    function cluster(kinds, cx, cy, rad, n) { for (var k2 = 0, tr = 0; k2 < n && tr < n * 30; tr++) { var ca = r() * 6.28, cd = Math.sqrt(r()) * rad; if (obj(kinds[(r() * kinds.length) | 0], Math.round(cx + Math.cos(ca) * cd), Math.round(cy + Math.sin(ca) * cd))) k2++; } }
    towns.forEach(function (t) {
      if (t.kind === 'farm') cluster(['hay', 'hay', 'crate', 'barrel'], t.x, t.y, 15, 16);
      else if (t.kind === 'quarry') cluster(['rock', 'rock', 'rock', 'crate', 'barrel'], t.x, t.y, 15, 20);
      else if (t.kind === 'forest') cluster(['pine', 'pine', 'tree', 'bush'], t.x, t.y, 17, 36);
      else if (t.kind === 'snow') cluster(['pine', 'pine', 'rock'], t.x, t.y, 16, 20);
      else if (t.kind === 'beach') cluster(['bush', 'barrel', 'crate', 'rock'], t.x, t.y, 14, 9);
      else if (t.kind === 'desert') cluster(['rock', 'barrel', 'bush'], t.x, t.y, 14, 10);
      else if (t.kind === 'park') cluster(['tree', 'tree', 'bush', 'bush'], t.x, t.y, 15, 18);
      else cluster(['crate', 'barrel', 'crate', 'bush', 'tree'], t.x, t.y, 20, 12);
    });
    // big forests between towns
    for (k = 0; k < 7; k++) { var fa = r() * 6.28, fd = RAD * (0.25 + r() * 0.6); cluster(['tree', 'pine', 'tree', 'bush', 'rock'], C + Math.cos(fa) * fd, C + Math.sin(fa) * fd, 10 + ri(0, 5), 26); }
    // everywhere else
    for (var e2 = 0, tr2 = 0; e2 < 200 && tr2 < 9000; tr2++) { var ex = ri(4, W - 5), ey = ri(4, H - 5), gk = m.g[ey * W + ex]; var kinds = gk === G.SAND ? ['bush', 'rock', 'barrel'] : gk === G.SNOW ? ['pine', 'rock'] : ['tree', 'pine', 'bush', 'rock', 'bush']; if (obj(kinds[(r() * kinds.length) | 0], ex, ey)) e2++; }
    // loot in the open
    for (var lk = 0; lk < 140; lk++) { var lx = ri(6, W - 7), ly = ri(6, H - 7), li = ly * W + lx; if (okG(lx, ly) && !m.obj[li] && !m.w[li]) m.lootSpots.push(li); }
    // vehicles parked on roads
    function roomy(i3) { var x3 = i3 % W, y3 = (i3 / W) | 0; for (var oy = -2; oy <= 2; oy++) for (var ox = -2; ox <= 2; ox++) { var j3 = (y3 + oy) * W + x3 + ox; if (!inb(x3 + ox, y3 + oy) || !m.g[j3] || m.g[j3] === G.ROCK || m.w[j3] || m.obj[j3] || occ[j3]) return false; } return true; }
    var roadT = []; for (i = 0; i < N; i++) if (m.g[i] === G.PATH && roomy(i)) roadT.push(i);
    for (k = 0; k < 60 && roadT.length && m.vehSpots.length < 14; k++) { var vi = roadT[(r() * roadT.length) | 0]; if (m.vehSpots.every(function (o) { return Math.abs(o % W - vi % W) + Math.abs(((o / W) | 0) - ((vi / W) | 0)) > 9; })) m.vehSpots.push(vi); }
    for (i = 0; i < N; i++) { m.noBuild[i] = 1; m.noMine[i] = 1; }
    var c0 = { x: tcx(C), y: tcx(C) };
    m.bases = []; for (var t2 = 0; t2 < 8; t2++) m.bases.push({ team: t2, cx: Math.round(C), cy: Math.round(C), spawn: c0, inward: [0, 1], right: [1, 0], rect: [0, 0, 0, 0] });
    return m;
  };
  M.rObjAt = function (m, i) { if (!m.rgIdx) { m.rgIdx = {}; (m.rgObjs || []).forEach(function (o) { m.rgIdx[o.i] = o; }); } return m.rgIdx[i] || null; };
  // ================================================================ BUILD BATTLE
  M.BB_THEMES = ['Castle', 'Garden', 'Farm', 'Snowy Day', 'Spooky Night', 'Cozy House', 'Market Stall', 'Campsite', 'Pirate Island', 'Birthday Party', 'Zoo', 'Robot'];
  M.BB_GROUNDS = [G.GRASS, G.STONE, G.PATH, G.COBBLE, G.FLOOR, G.SNOW, G.MID, G.ICE, G.CANDY, G.SAND, G.BRICK, 0];
  M.BB_WALLS = [1, 2, 3, 4];
  M.PLOT = 13;
  M.genBuild = function () {
    var m = blank(); m.game = 'build'; m.plots = []; m.props = [];
    fill(m, 12, 13, 60, 55, G.GRASS, true);
    fill(m, 13, 12, 59, 56, G.GRASS, true);
    disc(m, 36, 34, 4, G.MID);
    var P = M.PLOT;
    [[16, 16], [43, 16], [16, 39], [43, 39]].forEach(function (q, k) {
      var x0 = q[0], y0 = q[1], x1 = x0 + P - 1, y1 = y0 + P - 1;
      fill(m, x0 - 1, y0 - 1, x1 + 1, y1 + 1, G.COBBLE);
      fill(m, x0, y0, x1, y1, G.FLOOR);
      m.plots.push({ x0: x0, y0: y0, x1: x1, y1: y1 });
      m.bases.push({ team: k, cx: (x0 + x1) >> 1, cy: y1 + 2, inward: [0, -1], right: [1, 0], spawn: { x: tcx((x0 + x1) >> 1), y: tcx(y1 + 2) }, rect: [x0, y0, x1, y1] });
    });
    for (var t = 4; t < 8; t++) m.bases.push(m.bases[t - 4]);
    for (var i = 0; i < N; i++) { m.noBuild[i] = 1; m.noMine[i] = 1; }
    return m;
  };
  M.inPlot = function (m, plot, i) { var p = m.plots[plot]; if (!p) return false; var x = i % W, y = (i / W) | 0; return x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1; };

  M.genMap = function (game, seed, custom) { if (game !== 'royale' && game !== 'bw') B.setDims(72, 72); if (custom) return M.buildCustom(custom); return game === 'ctf' ? M.genCTF(seed) : game === 'spleef' ? M.genSpleef(seed) : game === 'hide' ? M.genHide(seed) : game === 'duel' ? M.genDuel(seed) : game === 'murder' ? M.genMurder(seed) : game === 'build' ? M.genBuild(seed) : game === 'royale' ? M.genRoyale(seed) : game === 'race' ? M.genDuel(seed) : game === 'traitor' ? M.genTraitor(seed) : B.genMap(); };

  // Hotbar per game.
  M.hotbar = function (game, inv, role) {
    if (game === 'spleef') { var o = ['shovel']; if (inv.snow > 0) o.push('snow'); return o; }
    if (game === 'hide') return role === 1 ? ['sword', 'radar'] : ['mask', 'taunt'];
    if (game === 'duel') return ['sword'];
    if (game === 'murder') { var o2 = ['fists']; if (role === 'm') o2.push('knife'); if (inv.bow > 0) o2.push('bow'); return o2; }
    if (game === 'build') return ['fists'];
    if (game === 'royale') return ['pickaxe'];
    if (game === 'race') return ['fists'];
    if (game === 'traitor') return ['fists'];
    return B.hotbar(inv);
  };
  root.MG = M;
})(typeof window !== 'undefined' ? window : globalThis);
