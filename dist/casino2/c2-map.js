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
   Tiles are 48 px; the building is 72 x 62 tiles. Walls are a tile thick between rooms. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var C2 = root.C2 = root.C2 || {};
  var T = 48, COLS = 72, ROWS = 62;
  var G = [];
  for (var y = 0; y < ROWS; y++) { var r = []; for (var x = 0; x < COLS; x++) r.push('#'); G.push(r); }
  function fill(x0, y0, x1, y1, ch) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) if (y >= 0 && x >= 0 && y < ROWS && x < COLS) G[y][x] = ch; }
  function box(x0, y0, x1, y1, ch) { fill(x0, y0, x1, y1, '#'); fill(x0 + 1, y0 + 1, x1 - 1, y1 - 1, ch); }

  // ---- outdoors
  fill(0, 53, 71, 57, 'S');   // plaza / sidewalk
  fill(0, 58, 71, 61, 'R');   // the road (can't walk on it: cars)
  fill(55, 37, 70, 52, 'A');  // back alley
  // ---- rooms
  fill(1, 2, 16, 16, 'P');    // Poker Room
  fill(18, 2, 38, 16, 'T');   // The Theatre
  fill(40, 2, 70, 16, 'V');   // VIP Lounge
  fill(1, 18, 16, 41, 'H');   // Slot Hall
  fill(18, 18, 51, 41, 'M');  // Main Floor
  fill(53, 18, 70, 35, 'G');  // The Arcade
  fill(26, 43, 45, 51, 'L');  // Grand Lobby
  fill(16, 44, 24, 51, 'C');  // Changing Room
  fill(47, 44, 53, 50, 'Q');  // Security (staff only)
  box(17, 35, 25, 42, 'F');   // Manager's office, in the main floor's south-west corner
  box(61, 38, 70, 45, 'O');   // the loan shark's office, in the alley
  box(39, 1, 50, 9, 'X');     // high-limit room inside the VIP lounge
  fill(18, 42, 25, 42, '#');
  // ---- doors (opening in the wall between two rooms)
  var DOORS = [];
  function door(x0, y0, x1, y1, ch, kind) { fill(x0, y0, x1, y1, ch); DOORS.push({ x0: x0, y0: y0, x1: x1, y1: y1, kind: kind || 'open' }); }
  door(33, 52, 38, 52, 'L', 'front');      // front doors: plaza <-> lobby
  door(31, 42, 40, 42, 'M', 'arch');       // grand arch: lobby <-> main floor
  door(25, 47, 25, 48, 'C', 'open');       // lobby <-> changing room
  door(46, 47, 46, 48, 'Q', 'staff');      // lobby <-> security (staff only)
  door(17, 22, 17, 24, 'H', 'open');       // main <-> slots (north)
  door(17, 31, 17, 33, 'H', 'open');       // main <-> slots (south)
  door(52, 21, 52, 23, 'G', 'open');       // main <-> arcade (north)
  door(52, 29, 52, 31, 'G', 'open');       // main <-> arcade (south)
  door(6, 17, 10, 17, 'P', 'open');        // slots <-> poker
  door(24, 17, 32, 17, 'T', 'arch');       // main <-> theatre
  door(44, 17, 47, 17, 'V', 'velvet');     // main <-> VIP (bodyguards, needs a pass)
  door(25, 37, 25, 38, 'F', 'staff');      // main <-> manager's office
  door(44, 9, 45, 9, 'X', 'velvet');       // VIP <-> high-limit room
  door(54, 47, 54, 48, 'A', 'staff');      // security <-> alley (back door)
  door(64, 45, 66, 45, 'O', 'open');       // alley <-> shark office
  door(60, 36, 62, 36, 'A', 'open');       // arcade <-> alley (fire exit)

  // Walls that can be seen through (glass) or are decorative (planters) are drawn differently.
  var ZONES = {
    S: { name: 'The Strip', floor: 'pave', light: 0.82, out: true },
    R: { name: 'Road', floor: 'road', light: 0.72, out: true, solid: true },
    A: { name: 'Back Alley', floor: 'asphalt', light: 0.72, out: true },
    P: { name: 'Poker Room', floor: 'wood', light: 0.78, music: 'jazz' },
    T: { name: 'The Theatre', floor: 'darkcarpet', light: 0.76, music: 'show' },
    V: { name: 'VIP Lounge', floor: 'vipmarble', light: 0.8, music: 'lounge', vip: true },
    X: { name: 'High Limit Room', floor: 'goldcarpet', light: 0.8, vip: true },
    H: { name: 'Slot Hall', floor: 'bluecarpet', light: 0.8, music: 'slots' },
    M: { name: 'Main Floor', floor: 'redcarpet', light: 0.84, music: 'floor' },
    G: { name: 'The Arcade', floor: 'neon', light: 0.74, music: 'arcade' },
    L: { name: 'Grand Lobby', floor: 'marble', light: 0.88, music: 'lobby' },
    C: { name: 'Changing Room', floor: 'lightwood', light: 0.86 },
    Q: { name: 'Security', floor: 'concrete', light: 0.78, staff: true },
    F: { name: "Manager's Office", floor: 'office', light: 0.8, staff: true },
    O: { name: "Sal's Loans", floor: 'grime', light: 0.74 }
  };

  // ---- things in the world. kind -> how it's drawn and what walking up to it does.
  // { k: kind, x, y (pixels), g: game id to open, r: rotation/variant, label }
  var P = [];
  function at(tx, ty) { return [tx * T + T / 2, ty * T + T / 2]; }
  function put(k, tx, ty, o) { var p = at(tx, ty); var it = { k: k, x: p[0], y: p[1] }; for (var key in o || {}) it[key] = o[key]; P.push(it); return it; }

  // Plaza: fountains, palm trees, valet stand, lamp posts, the entrance canopy
  put('fountain', 18, 55); put('fountain', 53, 55);
  for (var px = 3; px < 70; px += 8) if (px < 27 || px > 44) put('palm', px, 53);
  put('lamp', 30, 54); put('lamp', 41, 54);
  put('valet', 45, 56, { label: 'Valet' });
  put('sign', 35.5, 52, { label: 'SCROLLS CASINO' });
  put('carpet_red', 35.5, 55);

  // Lobby: cashier cage, ATM, info desk, leaderboard, chandeliers, couches, statues
  put('cashier', 29, 45.5, { act: 'cashier', label: 'Cashier' });
  put('atm', 44, 44, { act: 'atm', label: 'ATM' });
  put('board', 40.5, 45, { act: 'board', label: 'Leaderboard' });
  put('infodesk', 35.5, 47, { act: 'info', label: 'Information' });
  put('chandelier', 31.5, 51); put('chandelier', 39.5, 51);
  put('couch', 29, 50); put('couch', 42, 50);
  put('plant', 27, 51); put('plant', 44, 51);
  put('trophy', 27.4, 48, { act: 'board', label: 'Trophy case' });

  // Changing room: mirrors, booths, racks
  [18, 21, 24].forEach(function (x) { put('mirror', x, 45, { act: 'wardrobe', label: 'Mirror: change outfit' }); put('booth', x, 50, { act: 'wardrobe', label: 'Changing booth' }); });
  put('rack', 17, 47.5, { act: 'shop', label: 'Clothing shop' }); put('rack', 21, 47.5, { act: 'shop', label: 'Clothing shop' });

  // Main floor: eleven tables around the centre bar, the Money Wheel, chandeliers
  put('bar', 35, 29, { act: 'bar', label: 'The Centre Bar' });
  var TABLES = [
    ['blackjack', 21, 21], ['baccarat', 27, 21], ['reddog', 40, 21], ['roulette', 48, 21],
    ['craps', 21, 27], ['war', 48, 27],
    ['blackjack', 21, 33], ['threecard', 48, 33],
    ['sicbo', 29, 38], ['dragontiger', 42, 38], ['andarbahar', 48, 38.5]
  ];
  TABLES.forEach(function (t) { put('table', t[1], t[2], { g: t[0], dealer: true }); });
  put('wheelbig', 29, 33, { g: 'moneywheel', label: 'Money Wheel' });
  put('chandelier', 27, 25); put('chandelier', 43, 25); put('chandelier', 27, 35); put('chandelier', 43, 35);
  put('pillar', 34, 23); put('pillar', 37, 23);

  // Manager's office: desk, monitors, safe
  put('desk', 21, 39, { act: 'manager', label: 'Talk to the manager' }); put('monitors', 19, 37); put('safe', 23, 37);

  // Slot hall: four banks of machines, keno board, scratch, bingo, pachinko
  var SLOTG = ['neon7s', 'pharaoh', 'fruitfrenzy', 'sharkbite'];
  for (var sy = 0; sy < 4; sy++) for (var sx = 0; sx < 7; sx++) put('slot', 2.5 + sx * 2, 21 + sy * 3.2, { g: SLOTG[(sx + sy) % 4], r: sy % 2 });
  put('kenoboard', 8.5, 36.5, { g: 'keno', label: 'Keno Board' });
  put('kenoseat', 5, 38.5, { g: 'keno' }); put('kenoseat', 8.5, 38.5, { g: 'keno' }); put('kenoseat', 12, 38.5, { g: 'keno' });
  put('kiosk', 2.5, 41, { g: 'scratch', label: 'Scratch Cards' }); put('pachinko', 6, 41, { g: 'pachinko', label: 'Pachinko' }); put('pachinko', 11, 41, { g: 'pachinko', label: 'Pachinko' }); put('kiosk', 14.5, 41, { g: 'bingo', label: 'Speed Bingo' });

  // Poker room: poker tables under their lamps, video poker
  put('pokertable', 5.5, 6, { act: 'poker', label: 'Poker Table' }); put('pokertable', 12.5, 6, { act: 'poker', label: 'Poker Table' }); put('pokertable', 5.5, 12.5, { act: 'poker', label: 'Poker Table' });
  put('vpoker', 11, 13, { g: 'videopoker', label: 'Video Poker' }); put('vpoker', 13, 13, { g: 'videopoker', label: 'Video Poker' }); put('vpoker', 15, 13, { g: 'videopoker', label: 'Video Poker' });
  put('lamp_shade', 5.5, 6); put('lamp_shade', 12.5, 6); put('lamp_shade', 5.5, 12.5);

  // Theatre: the Derby screen, the rocket, the penalty stage, seats
  put('screen', 28, 5, { g: 'derby', label: 'Derby: bet on the race' });
  put('rocketpad', 21, 11, { act: 'crash', label: 'Rocket (Crash)' });
  put('stage', 34.5, 11, { g: 'penalty', label: 'Penalty Shootout' });
  put('pinata', 37, 14.5, { g: 'pinata', label: 'Piñata Smash' }); put('popcorn', 19.5, 15, { act: 'popcorn', label: 'Popcorn' });
  for (var ry = 13; ry <= 15; ry += 2) for (var rx = 24; rx <= 32; rx += 2) put('seat', rx, ry, { g: 'derby' });

  // High-limit room: the vault and High Card
  put('vault', 42, 5, { g: 'vaultcrack', label: 'Crack the Vault', vip: true });
  put('table', 47, 5, { g: 'highcard', vip: true, dealer: true });
  // VIP lounge: bar, tables, gold slots, couches
  put('vipbar', 60, 5, { act: 'vipbar', label: 'VIP Bar' });
  put('table', 55, 11, { g: 'baccarat', vip: true, dealer: true }); put('table', 63, 11, { g: 'threecard', vip: true, dealer: true });
  put('slotgold', 68, 5, { g: 'goldrush', label: 'Gold Rush (VIP slot)' }); put('slotgold', 68, 8.5, { g: 'goldrush' }); put('slotgold', 68, 12, { g: 'goldrush' });
  put('couch', 53, 15.5); put('couch', 61, 15.5);
  put('chandelier', 55, 8); put('chandelier', 63, 8);
  put('aquarium', 52, 3.4, { label: 'Shark tank' });

  // Arcade: three rows of machines
  var ARC = [['claw', 55, 21.6], ['claw', 57.5, 21.6], ['coinpusher', 60.5, 21.6], ['coinpusher', 63.5, 21.6], ['darts', 66.5, 21.6], ['darts', 69, 21.6],
             ['balloon', 56, 27], ['chicken', 59, 27], ['cups', 62, 27], ['treasure', 65, 27], ['rps', 68, 27],
             ['diamonds', 56, 33], ['ladder', 59, 33], ['skeeball', 62, 33], ['lucky7', 65, 33], ['hotdice', 68, 33]];
  ARC.forEach(function (a) { put('cabinet', a[1], a[2], { g: a[0] }); });
  put('neonsign', 61.5, 19.2, { label: 'ARCADE' });
  put('jukebox', 54.2, 30, { act: 'jukebox', label: 'Jukebox' }); put('vending', 69.6, 30, { act: 'vending', label: 'Snack machine' });

  // Back alley: the loan shark, dumpsters, fire escape, puddles, a car
  put('shark', 65.5, 40.5, { act: 'loans', label: "Sal the Shark: loans" });
  put('dumpster', 57, 40); put('dumpster', 57, 44); put('puddle', 60, 49); put('puddle', 67, 50); put('crates', 69, 48); put('fireescape', 58, 38);
  put('car', 62, 51, { r: 1 }); put('barrel', 57, 50);

  // Security: monitors, lockers
  put('monitors', 49, 45); put('monitors', 52, 45); put('locker', 53, 49); put('locker', 48, 49.5);

  // ---- where NPCs stand or walk (the server runs them; the client uses these to place them first)
  var SPOTS = {
    guards: [[43, 18, 'vipdoor'], [48, 18, 'vipdoor'], [47, 10, 'hldoor'], [45, 49, 'secdoor'], [32, 50, 'front'], [39, 50, 'front']],
    managers: [[35, 35, 'floor'], [9, 33, 'slots'], [61, 30, 'arcade']],
    patrol: [[24, 24], [45, 24], [35, 40], [35, 20], [8, 30], [12, 34], [60, 24], [66, 30], [35, 45], [28, 14]],
    shark: [65.5, 41.5], goons: [[62, 48], [68, 48]],
    spawn: [[35.5, 56], [34, 56], [37, 56], [35.5, 49]]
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
    else if (p.k === 'aquarium') LIGHTS.push([tx, ty - 1, 4, '#5fd3ff']);
    else if (p.k === 'jukebox') LIGHTS.push([tx, ty, 3, '#ff4fa3']);
    else if (p.k === 'vending') LIGHTS.push([tx, ty, 2.6, '#9fd8ff']);
    else if (p.k === 'kenoboard') LIGHTS.push([tx, ty - 2, 4.5, '#7fc8ff']);
    else if (p.k === 'vault' || p.k === 'stage' || p.k === 'rocketpad') LIGHTS.push([tx, ty - 1, 4, '#ffe2a8']);
  });
  [[35, 47, 8], [8, 29, 7], [28, 10, 6], [61, 26, 6], [20, 47, 5], [50, 47, 4], [35, 29, 9], [55, 10, 7], [8, 9, 6], [62, 45, 6]].forEach(function (l) { LIGHTS.push([l[0], l[1], l[2], '#6a5844']); });

  function zoneAt(px, py) { var tx = Math.floor(px / T), ty = Math.floor(py / T); if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return '#'; return G[ty][tx]; }
  C2.map = { T: T, COLS: COLS, ROWS: ROWS, G: G, ZONES: ZONES, PROPS: P, DOORS: DOORS, SPOTS: SPOTS, LIGHTS: LIGHTS, zoneAt: zoneAt, W: COLS * T, H: ROWS * T };
  if (typeof module !== 'undefined') module.exports = C2.map;
})();
