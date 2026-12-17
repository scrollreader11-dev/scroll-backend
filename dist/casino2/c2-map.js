/* Scrolls Casino v2: the map.
   One building on a street, laid out like a real casino:

     y 0                                                                          x 95
       +-- Poker Room --+-- The Theatre ----------+-- VIP Lounge (velvet rope) -------+
       |  (wood)        |  race screen, rocket    |  high-limit tables, bar, guards   |
       +---[door]-------+-------[wide arch]-------+--------[guarded door]-------------+
       |                |                                     |                       |
       |  Slot Hall     |           MAIN FLOOR                |      The Arcade       |
       |  (blue carpet) |   table games around a centre bar   |  (neon, skill games)  |
       |  keno lounge   |                                     |                       |
       |                | [Manager]                           +-----------------------+
       +----------------+------------[grand arch]-------------+   Back Alley          |
                 | Changing |      GRAND LOBBY      | Security |   Loan Shark office  |
                 |   Room   |  cashier, ATM, info   |  (staff) |   dumpsters, goons   |
                 +----------+-------[front doors]---+----------+                      |
       ==================== street, valet, fountain ==================================
   Tiles are 48 px. Walls are a tile thick between rooms. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var C2 = root.C2 = root.C2 || {};
  var T = 48, COLS = 96, ROWS = 80;
  var G = [];
  for (var y = 0; y < ROWS; y++) { var r = []; for (var x = 0; x < COLS; x++) r.push('#'); G.push(r); }
  function fill(x0, y0, x1, y1, ch) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (y >= 0 && x >= 0 && y < ROWS && x < COLS) G[y][x] = ch; }
  function box(x0, y0, x1, y1, ch) { fill(x0, y0, x1, y1, '#'); fill(x0 + 1, y0 + 1, x1 - 1, y1 - 1, ch); }

  // ---- outdoors
  fill(0, 70, 95, 75, 'S');   // plaza / sidewalk
  fill(0, 76, 95, 79, 'R');   // the road (can't walk on it: cars)
  fill(74, 49, 95, 69, 'A');  // back alley
  // ---- rooms
  fill(2, 4, 24, 22, 'P');    // Poker Room
  fill(26, 4, 52, 22, 'T');   // The Theatre
  fill(54, 4, 93, 22, 'V');   // VIP Lounge
  fill(2, 24, 24, 54, 'H');   // Slot Hall
  fill(26, 24, 69, 54, 'M');  // Main Floor
  fill(71, 24, 93, 47, 'G');  // The Arcade
  fill(34, 56, 61, 68, 'L');  // Grand Lobby
  fill(20, 58, 32, 68, 'C');  // Changing Room
  fill(63, 57, 72, 66, 'Q');  // Security (staff only)
  box(25, 47, 34, 54, 'F');   // Manager's office, in the main floor's south-west corner
  box(81, 51, 93, 60, 'O');   // the loan shark's office, in the alley
  box(55, 4, 66, 12, 'X');    // high-limit room inside the VIP lounge
  // ---- doors (opening in the wall between two rooms)
  var DOORS = [];
  function door(x0, y0, x1, y1, ch, kind) { fill(x0, y0, x1, y1, ch); DOORS.push({ x0: x0, y0: y0, x1: x1, y1: y1, kind: kind || 'open' }); }
  door(44, 69, 51, 69, 'L', 'front');      // front doors: plaza <-> lobby
  door(42, 55, 53, 55, 'M', 'arch');       // grand arch: lobby <-> main floor
  door(33, 61, 33, 63, 'C', 'open');       // lobby <-> changing room
  door(62, 60, 62, 61, 'Q', 'staff');      // lobby <-> security (staff only)
  door(25, 29, 25, 32, 'H', 'open');       // main <-> slots (north)
  door(25, 41, 25, 44, 'H', 'open');       // main <-> slots (south)
  door(70, 29, 70, 32, 'G', 'open');       // main <-> arcade (north)
  door(70, 39, 70, 42, 'G', 'open');       // main <-> arcade (south)
  door(10, 23, 14, 23, 'P', 'open');       // slots <-> poker
  door(34, 23, 44, 23, 'T', 'arch');       // main <-> theatre
  door(62, 23, 65, 23, 'V', 'velvet');     // main <-> VIP (bodyguards, needs a pass)
  door(34, 50, 34, 51, 'F', 'staff');      // main <-> manager's office
  door(60, 12, 61, 12, 'X', 'velvet');     // VIP <-> high-limit room
  door(73, 60, 73, 61, 'A', 'staff');      // security <-> alley (back door)
  door(86, 60, 88, 60, 'O', 'open');       // alley <-> shark office
  door(80, 48, 82, 48, 'A', 'open');       // arcade <-> alley (fire exit)

  // Walls that can be seen through (glass) or are decorative (planters) are drawn differently.
  var ZONES = {
    S: { name: 'The Strip', floor: 'pave', light: 0.34, out: true },
    R: { name: 'Road', floor: 'road', light: 0.26, out: true, solid: true },
    A: { name: 'Back Alley', floor: 'asphalt', light: 0.18, out: true },
    P: { name: 'Poker Room', floor: 'wood', light: 0.14, music: 'jazz' },
    T: { name: 'The Theatre', floor: 'darkcarpet', light: 0.2, music: 'show' },
    V: { name: 'VIP Lounge', floor: 'vipmarble', light: 0.16, music: 'lounge', vip: true },
    X: { name: 'High Limit Room', floor: 'goldcarpet', light: 0.16, vip: true },
    H: { name: 'Slot Hall', floor: 'bluecarpet', light: 0.16, music: 'slots' },
    M: { name: 'Main Floor', floor: 'redcarpet', light: 0.2, music: 'floor' },
    G: { name: 'The Arcade', floor: 'neon', light: 0.19, music: 'arcade' },
    L: { name: 'Grand Lobby', floor: 'marble', light: 0.3, music: 'lobby' },
    C: { name: 'Changing Room', floor: 'lightwood', light: 0.26 },
    Q: { name: 'Security', floor: 'concrete', light: 0.22, staff: true },
    F: { name: "Manager's Office", floor: 'office', light: 0.22, staff: true },
    O: { name: "Sal's Loans", floor: 'grime', light: 0.14 }
  };

  // ---- things in the world. kind -> how it's drawn and what walking up to it does.
  // { k: kind, x, y (pixels), g: game id to open, r: rotation/variant, label }
  var P = [];
  function at(tx, ty) { return [tx * T + T / 2, ty * T + T / 2]; }
  function put(k, tx, ty, o) { var p = at(tx, ty); var it = { k: k, x: p[0], y: p[1] }; for (var key in o || {}) it[key] = o[key]; P.push(it); return it; }

  // Plaza: fountain, palm trees, valet stand, cars on the road, lamp posts, the big sign
  put('fountain', 26, 72); put('fountain', 70, 72);
  for (var px = 4; px < 92; px += 10) if (px < 40 || px > 56) put('palm', px, 70);
  put('lamp', 41, 71); put('lamp', 54, 71);
  put('valet', 58, 73, { label: 'Valet' });
  put('sign', 47, 69, { label: 'SCROLLS CASINO' });
  put('carpet_red', 47, 72);

  // Lobby: cashier cage, ATM, info desk, chandeliers, couches, statues
  put('cashier', 38, 58, { act: 'cashier', label: 'Cashier' });
  put('atm', 59, 58, { act: 'atm', label: 'ATM' });
  put('infodesk', 47, 63, { act: 'info', label: 'Information' });
  put('chandelier', 41, 61); put('chandelier', 54, 61);
  put('couch', 37, 66); put('couch', 58, 66);
  put('statue', 36, 63); put('statue', 59, 63);
  put('plant', 35, 57); put('plant', 60, 57); put('plant', 35, 68); put('plant', 60, 68);
  put('board', 47, 57, { act: 'board', label: 'Leaderboard' });

  // Changing room: mirrors, booths, racks
  put('mirror', 22, 59, { act: 'wardrobe', label: 'Mirror: change outfit' });
  put('mirror', 26, 59, { act: 'wardrobe', label: 'Mirror: change outfit' });
  put('mirror', 30, 59, { act: 'wardrobe', label: 'Mirror: change outfit' });
  put('booth', 22, 66, { act: 'wardrobe', label: 'Changing booth' }); put('booth', 26, 66, { act: 'wardrobe', label: 'Changing booth' }); put('booth', 30, 66, { act: 'wardrobe', label: 'Changing booth' });
  put('rack', 21, 63, { act: 'shop', label: 'Clothing shop' }); put('rack', 31, 63, { act: 'shop', label: 'Clothing shop' });
  put('bench', 26, 63);

  // Main floor: table games ring a centre bar; big chandeliers; pillars
  put('bar', 47, 38, { act: 'bar', label: 'The Centre Bar' });
  var TABLES = [
    ['blackjack', 31, 28], ['blackjack', 31, 34], ['baccarat', 39, 28], ['roulette', 55, 28], ['roulette', 63, 28],
    ['craps', 31, 41], ['sicbo', 39, 46], ['dragontiger', 55, 46], ['war', 63, 34], ['threecard', 63, 41], ['reddog', 47, 29], ['andarbahar', 47, 47]
  ];
  TABLES.forEach(function (t) { put('table', t[1], t[2], { g: t[0], dealer: true }); });
  put('pillar', 37, 37); put('pillar', 57, 37); put('pillar', 37, 25); put('pillar', 57, 25); put('pillar', 29, 52); put('pillar', 66, 52);
  put('chandelier', 40, 33); put('chandelier', 54, 33); put('chandelier', 40, 44); put('chandelier', 54, 44);
  put('wheelbig', 66, 46, { g: 'moneywheel', label: 'Money Wheel' });
  put('plant', 27, 25); put('plant', 68, 25); put('plant', 68, 53);

  // Manager's office: desk, monitors, safe
  put('desk', 29, 50, { act: 'manager', label: 'Talk to the manager' }); put('monitors', 27, 48); put('safe', 32, 48);

  // Slot hall: banks of machines, keno lounge, scratch kiosk
  var SLOTG = ['neon7s', 'pharaoh', 'fruitfrenzy', 'sharkbite', 'neon7s', 'pharaoh', 'fruitfrenzy', 'sharkbite'];
  for (var sy = 0; sy < 4; sy++) for (var sx = 0; sx < 8; sx++) put('slot', 4 + sx * 2 + (sx > 3 ? 2 : 0), 26 + sy * 4, { g: SLOTG[(sx + sy) % SLOTG.length], r: sy % 2 });
  put('kenoboard', 13, 43, { g: 'keno', label: 'Keno Board' });
  put('kenoseat', 8, 47, { g: 'keno' }); put('kenoseat', 12, 47, { g: 'keno' }); put('kenoseat', 16, 47, { g: 'keno' });
  put('kiosk', 4, 51, { g: 'scratch', label: 'Scratch Cards' }); put('kiosk', 22, 51, { g: 'bingo', label: 'Speed Bingo' });
  put('pachinko', 9, 52, { g: 'pachinko', label: 'Pachinko' }); put('pachinko', 17, 52, { g: 'pachinko', label: 'Pachinko' });

  // Poker room: the poker tables (the old multiplayer poker) and a lottery machine
  put('pokertable', 8, 9, { act: 'poker', label: 'Poker Table' }); put('pokertable', 18, 9, { act: 'poker', label: 'Poker Table' });
  put('pokertable', 8, 17, { act: 'poker', label: 'Poker Table' }); put('vpoker', 18, 17, { g: 'videopoker', label: 'Video Poker' });
  put('lamp_shade', 8, 9); put('lamp_shade', 18, 9); put('lamp_shade', 8, 17);

  // Theatre: the race screen, the rocket stage, seats
  put('screen', 39, 6, { g: 'derby', label: 'Derby: bet on the race' });
  put('rocketpad', 30, 12, { act: 'crash', label: 'Rocket (Crash)' });
  put('stage', 48, 12, { g: 'penalty', label: 'Penalty Shootout' });
  for (var ry = 15; ry <= 20; ry += 2) for (var rx = 29; rx <= 49; rx += 3) put('seat', rx, ry, { g: 'derby' });

  // VIP lounge: bodyguards at the door, bar, couches, VIP games
  put('vipbar', 82, 7, { act: 'vipbar', label: 'VIP Bar' });
  put('couch', 72, 18); put('couch', 80, 18); put('couch', 88, 18);
  put('table', 72, 9, { g: 'baccarat', vip: true, dealer: true }); put('table', 72, 14, { g: 'threecard', vip: true, dealer: true });
  put('slotgold', 89, 12, { g: 'goldrush', label: 'Gold Rush (VIP slot)' }); put('slotgold', 91, 12, { g: 'goldrush' });
  put('vault', 60, 7, { g: 'vaultcrack', label: 'Crack the Vault', vip: true });
  put('table', 64, 9, { g: 'highcard', vip: true, dealer: true });
  put('chandelier', 74, 11); put('chandelier', 86, 15);
  put('rope', 61, 24); put('rope', 66, 24);

  // Arcade: claw machines, coin pushers, darts, balloon, chicken, cups, dig, rps, diamonds
  var ARC = [['claw', 73, 26], ['claw', 75, 26], ['coinpusher', 78, 26], ['coinpusher', 81, 26], ['darts', 85, 26], ['darts', 88, 26], ['balloon', 91, 27],
             ['chicken', 74, 33], ['cups', 78, 33], ['treasure', 82, 33], ['rps', 86, 33], ['diamonds', 90, 33],
             ['ladder', 76, 40], ['lucky7', 81, 40], ['hotdice', 86, 40]];
  ARC.forEach(function (a) { put('cabinet', a[1], a[2], { g: a[0] }); });
  put('neonsign', 82, 24, { label: 'ARCADE' }); put('dancefloor', 82, 44);

  // Back alley: the loan shark, dumpsters, fire escape, puddles, a car
  put('shark', 87, 54, { act: 'loans', label: "Sal the Shark: loans" });
  put('dumpster', 76, 51); put('dumpster', 76, 55); put('puddle', 80, 64); put('puddle', 90, 66); put('crates', 93, 63); put('fireescape', 77, 49);
  put('car', 84, 67, { r: 1 }); put('barrel', 91, 62);

  // Security: monitors, lockers
  put('monitors', 65, 58); put('monitors', 68, 58); put('locker', 71, 63); put('locker', 71, 65);

  // ---- where NPCs stand or walk (the server runs them; the client uses these to place them first)
  var SPOTS = {
    guards: [[61, 24, 'vipdoor'], [66, 24, 'vipdoor'], [62, 13, 'hldoor'], [61, 61, 'secdoor'], [43, 67, 'front'], [52, 67, 'front']],
    managers: [[47, 41, 'floor'], [14, 38, 'slots'], [80, 36, 'arcade']],
    patrol: [[30, 37], [64, 37], [47, 52], [47, 26], [12, 30], [12, 48], [80, 30], [88, 44], [47, 64], [40, 15]],
    shark: [87, 55], goons: [[84, 58], [90, 58]],
    spawn: [[47, 73], [45, 73], [49, 73], [47, 65]]
  };

  // ---- lights: [tx, ty, radius in tiles, colour]
  var LIGHTS = [];
  P.forEach(function (p) {
    var tx = p.x / T, ty = p.y / T;
    if (p.k === 'chandelier') LIGHTS.push([tx, ty, 7, '#ffe2a8']);
    else if (p.k === 'lamp') LIGHTS.push([tx, ty, 6, '#ffd890']);
    else if (p.k === 'slot' || p.k === 'slotgold') LIGHTS.push([tx, ty, 2.2, p.k === 'slotgold' ? '#ffd166' : '#6ec8ff']);
    else if (p.k === 'cabinet') LIGHTS.push([tx, ty, 2.6, ['#ff4fd8', '#4fffe0', '#ffe14f', '#7b5cff'][(Math.round(tx + ty)) % 4]]);
    else if (p.k === 'table') LIGHTS.push([tx, ty, 3.4, '#fff1cf']);
    else if (p.k === 'screen') LIGHTS.push([tx, ty + 2, 9, '#8fd3ff']);
    else if (p.k === 'neonsign' || p.k === 'sign') LIGHTS.push([tx, ty, 6, '#ff4fd8']);
    else if (p.k === 'bar' || p.k === 'vipbar') LIGHTS.push([tx, ty, 6, '#ffb35c']);
    else if (p.k === 'fountain') LIGHTS.push([tx, ty, 4, '#7fd8ff']);
    else if (p.k === 'shark') LIGHTS.push([tx, ty - 1, 3.5, '#9bff7a']);
    else if (p.k === 'lamp_shade') LIGHTS.push([tx, ty, 5, '#ffcf87']);
    else if (p.k === 'pokertable') LIGHTS.push([tx, ty, 4, '#fff1cf']);
    else if (p.k === 'kenoboard') LIGHTS.push([tx, ty - 2, 4.5, '#7fc8ff']);
    else if (p.k === 'vault' || p.k === 'stage' || p.k === 'rocketpad') LIGHTS.push([tx, ty - 1, 4, '#ffe2a8']);
  });
  [[47, 61, 9], [12, 39, 8], [47, 13, 6], [73, 33, 6], [26, 63, 6], [67, 61, 5]].forEach(function (l) { LIGHTS.push([l[0], l[1], l[2] * .8, '#4a3e30']); });

  function zoneAt(px, py) { var tx = Math.floor(px / T), ty = Math.floor(py / T); if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return '#'; return G[ty][tx]; }
  C2.map = { T: T, COLS: COLS, ROWS: ROWS, G: G, ZONES: ZONES, PROPS: P, DOORS: DOORS, SPOTS: SPOTS, LIGHTS: LIGHTS, zoneAt: zoneAt, W: COLS * T, H: ROWS * T };
  if (typeof module !== 'undefined') module.exports = C2.map;
})();
