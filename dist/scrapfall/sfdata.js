/* Scrapfall shared data: items, recipes, building, raiding, loot and the map generator.
   Loaded by the server (import) and the browser (<script>), so both agree exactly. */
(function (G) {
  'use strict';
  var SF = {};
  SF.TILE = 64;                 // world units per tile / building cell
  SF.MAP = 1008;                // tiles per side: a giant island (63 chunks across)
  SF.SCALE = (SF.MAP / 640) * (SF.MAP / 640); // how much more of everything than the 640 island
  SF.CHUNK = 16;                // tiles per chunk
  SF.WORLD = SF.TILE * SF.MAP;
  SF.TICK = 20;
  SF.PR = 17;                   // player radius
  SF.WALK = 150; SF.RUN = 228; SF.SWIM = 80;
  SF.BELT = 6; SF.MAIN = 24; SF.WEAR = 3;
  SF.DAY_LEN = 40 * 60 * 1000;  // one full day/night
  SF.NIGHT_FROM = 0.72;         // fraction of the day when night starts
  SF.PRIV = 9;                  // tool cupboard reach, in cells
  SF.VIEW = 1700;               // how far a player can see (units)

  // Character sheet: 9 characters x 6 poses, 180px cells (3x art).
  SF.CHARS = ['brown', 'blue', 'green', 'hitman', 'zombie', 'soldier', 'old', 'robot', 'survivor'];
  SF.POSE = { stand: 0, hold: 1, long: 2, gun: 3, reload: 4, rifle: 5 };
  SF.PLAYER_CHARS = [0, 1, 2, 3, 6, 8];

  // ---------- items ----------
  // k: res, tool, melee, gun, bow, throw, ammo, med, food, wear, deploy, plan, hammer, door, lock
  var I = SF.ITEMS = {
    wood: { n: 'Wood', k: 'res', st: 1000 },
    stone: { n: 'Stones', k: 'res', st: 1000 },
    metal_ore: { n: 'Metal Ore', k: 'res', st: 1000 },
    sulfur_ore: { n: 'Sulfur Ore', k: 'res', st: 1000 },
    hqm_ore: { n: 'High Quality Ore', k: 'res', st: 100 },
    metal: { n: 'Metal Fragments', k: 'res', st: 1000 },
    hqm: { n: 'High Quality Metal', k: 'res', st: 100 },
    sulfur: { n: 'Sulfur', k: 'res', st: 1000 },
    charcoal: { n: 'Charcoal', k: 'res', st: 1000 },
    cloth: { n: 'Cloth', k: 'res', st: 1000 },
    scrap: { n: 'Scrap', k: 'res', st: 1000 },
    gunpowder: { n: 'Gunpowder', k: 'res', st: 1000 },
    berries: { n: 'Berries', k: 'food', st: 20, food: 12, heal: 2 },
    mushroom: { n: 'Mushroom', k: 'food', st: 10, food: 15, heal: 3 },
    raw_meat: { n: 'Raw Meat', k: 'food', st: 20, food: 5, heal: -5, cook: 'cooked_meat' },
    cooked_meat: { n: 'Cooked Meat', k: 'food', st: 20, food: 40, heal: 8 },
    animal_fat: { n: 'Animal Fat', k: 'res', st: 1000 },
    bone: { n: 'Bone Fragments', k: 'res', st: 1000 },
    lgf: { n: 'Low Grade Fuel', k: 'res', st: 500 },
    beans: { n: 'Can of Beans', k: 'food', st: 10, food: 45, heal: 5 },
    bandage: { n: 'Bandage', k: 'med', st: 3, heal: 15, stopBleed: true, use: 1.6 },
    medkit: { n: 'Medkit', k: 'med', st: 2, heal: 60, stopBleed: true, use: 3.2 },

    rock: { n: 'Rock', k: 'tool', st: 1, dmg: 10, rate: 0.85, reach: 54, tr: [20, 10], or: [16, 6], keep: true },
    torch: { n: 'Torch', k: 'tool', st: 1, dmg: 8, rate: 0.7, reach: 50, light: 260, tr: [5, 2], or: [3, 1] },
    stone_hatchet: { n: 'Stone Hatchet', k: 'tool', st: 1, dmg: 13, rate: 0.85, reach: 56, tr: [25, 20], or: [6, 2] },
    stone_pick: { n: 'Stone Pickaxe', k: 'tool', st: 1, dmg: 13, rate: 0.95, reach: 56, tr: [6, 2], or: [22, 13], soft: 1 },
    metal_hatchet: { n: 'Hatchet', k: 'tool', st: 1, dmg: 18, rate: 0.75, reach: 58, tr: [34, 30], or: [8, 3] },
    metal_pick: { n: 'Pickaxe', k: 'tool', st: 1, dmg: 18, rate: 0.9, reach: 58, tr: [8, 3], or: [33, 20], soft: 2 },
    salvaged_axe: { n: 'Salvaged Axe', k: 'tool', st: 1, dmg: 30, rate: 0.85, reach: 60, tr: [50, 50], or: [10, 4] },
    salvaged_icepick: { n: 'Salvaged Icepick', k: 'tool', st: 1, dmg: 28, rate: 0.95, reach: 60, tr: [10, 4], or: [45, 28], soft: 3 },
    chainsaw: { n: 'Chainsaw', k: 'tool', st: 1, dmg: 12, rate: 0.16, reach: 58, tr: [9, 9], or: [1, 0] },
    jackhammer: { n: 'Jackhammer', k: 'tool', st: 1, dmg: 10, rate: 0.16, reach: 58, tr: [1, 0], or: [9, 5.5], soft: 3 },
    spear: { n: 'Wooden Spear', k: 'melee', st: 1, dmg: 35, rate: 1.0, reach: 74, tr: [5, 2], or: [2, 1] },
    machete: { n: 'Machete', k: 'melee', st: 1, dmg: 42, rate: 0.75, reach: 62, tr: [12, 6], or: [3, 1] },
    plan: { n: 'Building Plan', k: 'plan', st: 1 },
    hammer: { n: 'Hammer', k: 'hammer', st: 1, dmg: 6, rate: 0.6, reach: 54, gather: {} },

    bow: { n: 'Hunting Bow', k: 'bow', st: 1, ammo: 'arrow', dmg: 50, rate: 1.1, speed: 900, range: 900, mag: 1, reload: 0.2, spread: 0.02 },
    revolver: { n: 'Revolver', k: 'gun', st: 1, ammo: 'pistol_ammo', dmg: 34, rate: 0.28, range: 900, mag: 8, reload: 2.4, spread: 0.035, pose: 'gun' },
    smg: { n: 'Custom SMG', k: 'gun', st: 1, ammo: 'pistol_ammo', dmg: 22, rate: 0.1, range: 800, mag: 24, reload: 3.0, spread: 0.07, auto: true, pose: 'gun' },
    shotgun: { n: 'Pump Shotgun', k: 'gun', st: 1, ammo: 'shell', dmg: 14, pellets: 8, rate: 1.0, range: 420, mag: 6, reload: 4.2, spread: 0.16, pose: 'rifle' },
    rifle: { n: 'Assault Rifle', k: 'gun', st: 1, ammo: 'rifle_ammo', dmg: 40, rate: 0.12, range: 1300, mag: 30, reload: 3.8, spread: 0.05, auto: true, pose: 'rifle' },
    bolt: { n: 'Bolt Action Rifle', k: 'gun', st: 1, ammo: 'rifle_ammo', dmg: 85, rate: 1.6, range: 1700, mag: 4, reload: 4.0, spread: 0.004, pose: 'rifle' },
    l96: { n: 'L96 Sniper Rifle', k: 'gun', st: 1, ammo: 'rifle_ammo', dmg: 110, rate: 1.9, range: 2600, mag: 5, reload: 4.5, spread: 0.0015, pose: 'rifle', scope: true },
    launcher: { n: 'Rocket Launcher', k: 'gun', st: 1, ammo: 'rocket', alt: ['hv_rocket'], dmg: 0, rate: 1.0, range: 1200, mag: 1, reload: 5.5, spread: 0.01, pose: 'rifle', rocket: true },

    arrow: { n: 'Arrow', k: 'ammo', st: 64 },
    pistol_ammo: { n: 'Pistol Bullet', k: 'ammo', st: 128 },
    shell: { n: 'Shotgun Shell', k: 'ammo', st: 64 },
    rifle_ammo: { n: '5.56 Rifle Ammo', k: 'ammo', st: 128 },
    rocket: { n: 'Rocket', k: 'ammo', st: 3, boom: 'rocket', speed: 620 },
    hv_rocket: { n: 'High Velocity Rocket', k: 'ammo', st: 3, boom: 'hv', speed: 1150 },

    beancan: { n: 'Beancan Grenade', k: 'throw', st: 10, boom: 'beancan', fuse: 2.2, dud: 0.15 },
    satchel: { n: 'Satchel Charge', k: 'throw', st: 10, boom: 'satchel', fuse: 5, dud: 0.15, stick: true },
    c4: { n: 'Timed Explosive', k: 'throw', st: 10, boom: 'c4', fuse: 10, stick: true },

    burlap_shirt: { n: 'Burlap Shirt', k: 'wear', st: 1, slot: 1, prot: 0.08 },
    burlap_pants: { n: 'Burlap Trousers', k: 'wear', st: 1, slot: 2, prot: 0.06 },
    hood: { n: 'Hide Hood', k: 'wear', st: 1, slot: 0, prot: 0.06 },
    wood_armor: { n: 'Wood Chestplate', k: 'wear', st: 1, slot: 1, prot: 0.18 },
    roadsign: { n: 'Road Sign Jacket', k: 'wear', st: 1, slot: 1, prot: 0.28 },
    coffee_can: { n: 'Coffee Can Helmet', k: 'wear', st: 1, slot: 0, prot: 0.16 },
    metal_mask: { n: 'Metal Facemask', k: 'wear', st: 1, slot: 0, prot: 0.3 },
    metal_chest: { n: 'Metal Chest Plate', k: 'wear', st: 1, slot: 1, prot: 0.36 },
    rs_kilt: { n: 'Road Sign Kilt', k: 'wear', st: 1, slot: 2, prot: 0.16 },
    hazmat: { n: 'Hazmat Suit', k: 'wear', st: 1, slot: 1, prot: 0.14, rad: true },
    heavy_helmet: { n: 'Heavy Plate Helmet', k: 'wear', st: 1, slot: 0, prot: 0.38, heavy: true },
    heavy_jacket: { n: 'Heavy Plate Jacket', k: 'wear', st: 1, slot: 1, prot: 0.45, heavy: true },
    heavy_pants: { n: 'Heavy Plate Pants', k: 'wear', st: 1, slot: 2, prot: 0.3, heavy: true },

    tc: { n: 'Tool Cupboard', k: 'deploy', st: 1, dep: 'tc' },
    auto_turret: { n: 'Auto Turret', k: 'deploy', st: 1, dep: 'turret' },
    shotgun_trap: { n: 'Shotgun Trap', k: 'deploy', st: 1, dep: 'gtrap' },
    landmine: { n: 'Landmine', k: 'deploy', st: 5, dep: 'mine' },
    box: { n: 'Wooden Box', k: 'deploy', st: 1, dep: 'box' },
    large_box: { n: 'Large Wood Box', k: 'deploy', st: 1, dep: 'large_box' },
    furnace: { n: 'Furnace', k: 'deploy', st: 1, dep: 'furnace' },
    campfire: { n: 'Camp Fire', k: 'deploy', st: 1, dep: 'campfire' },
    wb1: { n: 'Workbench Level 1', k: 'deploy', st: 1, dep: 'wb1' },
    wb2: { n: 'Workbench Level 2', k: 'deploy', st: 1, dep: 'wb2' },
    wb3: { n: 'Workbench Level 3', k: 'deploy', st: 1, dep: 'wb3' },
    bag: { n: 'Sleeping Bag', k: 'deploy', st: 1, dep: 'bag' },
    vending_machine: { n: 'Vending Machine', k: 'deploy', st: 1, dep: 'vend' },
    v_mini: { n: 'Minicopter', k: 'veh', st: 1 },
    v_boat: { n: 'Rowboat', k: 'veh', st: 1 },
    wood_door: { n: 'Wooden Door', k: 'door', st: 1, door: 'wood' },
    metal_door: { n: 'Sheet Metal Door', k: 'door', st: 1, door: 'metal' },
    garage_door: { n: 'Garage Door', k: 'door', st: 1, door: 'garage' },
    armored_door: { n: 'Armored Door', k: 'door', st: 1, door: 'armored' },
    electric_door: { n: 'Electric Door', k: 'door', st: 1, door: 'electric' },
    solar_panel: { n: 'Solar Panel', k: 'deploy', st: 1, dep: 'solar' },
    battery: { n: 'Battery', k: 'deploy', st: 1, dep: 'battery' },
    lamp: { n: 'Ceiling Light', k: 'deploy', st: 1, dep: 'lamp' },
    code_lock: { n: 'Code Lock', k: 'lock', st: 1 }
  };
  for (var id in I) I[id].id = id;

  // ---------- crafting ----------
  // [result, qty, ingredients, seconds, workbench level]
  SF.RECIPES = [
    ['rock', 1, { stone: 10 }, 1, 0], ['torch', 1, { wood: 30, lgf: 1 }, 2, 0], ['lgf', 4, { animal_fat: 3, cloth: 1 }, 2, 0],
    ['plan', 1, { wood: 20 }, 2, 0], ['hammer', 1, { wood: 100 }, 3, 0],
    ['stone_hatchet', 1, { wood: 200, stone: 100 }, 8, 0], ['stone_pick', 1, { wood: 200, stone: 100 }, 8, 0],
    ['spear', 1, { wood: 300 }, 6, 0], ['bow', 1, { wood: 200, cloth: 50 }, 10, 0], ['arrow', 2, { wood: 25, stone: 10 }, 2, 0],
    ['bandage', 1, { cloth: 4 }, 2, 0], ['burlap_shirt', 1, { cloth: 20 }, 5, 0], ['burlap_pants', 1, { cloth: 20 }, 5, 0], ['hood', 1, { cloth: 15 }, 4, 0],
    ['wood_armor', 1, { wood: 300, cloth: 20 }, 8, 0],
    ['campfire', 1, { wood: 100 }, 3, 0], ['furnace', 1, { stone: 200, wood: 50 }, 8, 0],
    ['box', 1, { wood: 100 }, 4, 0], ['tc', 1, { wood: 1000 }, 10, 0], ['bag', 1, { cloth: 30 }, 5, 0],
    ['wood_door', 1, { wood: 300 }, 6, 0], ['code_lock', 1, { metal: 100 }, 6, 0],
    ['wb1', 1, { wood: 500, metal: 100, scrap: 50 }, 15, 0],
    ['large_box', 1, { wood: 250, metal: 50 }, 8, 1], ['metal_hatchet', 1, { wood: 100, metal: 75 }, 8, 1], ['metal_pick', 1, { wood: 100, metal: 125 }, 8, 1],
    ['salvaged_axe', 1, { metal: 150, hqm: 4, scrap: 25 }, 15, 2], ['salvaged_icepick', 1, { metal: 150, hqm: 5, scrap: 25 }, 15, 2],
    ['machete', 1, { metal: 100, wood: 50 }, 8, 1], ['metal_door', 1, { metal: 150 }, 10, 1], ['medkit', 1, { bandage: 2, cloth: 20 }, 6, 1],
    ['gunpowder', 10, { charcoal: 30, sulfur: 20 }, 3, 1], ['beancan', 1, { gunpowder: 60, metal: 20 }, 6, 1], ['satchel', 1, { beancan: 4, cloth: 10 }, 8, 1],
    ['revolver', 1, { metal: 125, cloth: 10 }, 15, 1], ['pistol_ammo', 4, { metal: 10, gunpowder: 5 }, 3, 1], ['shell', 2, { metal: 10, gunpowder: 10 }, 3, 1],
    ['coffee_can', 1, { metal: 100 }, 8, 1], ['roadsign', 1, { metal: 150, cloth: 10 }, 10, 1], ['rs_kilt', 1, { metal: 100 }, 8, 1],
    ['wb2', 1, { metal: 500, hqm: 20, scrap: 500 }, 25, 1],
    ['smg', 1, { metal: 250, hqm: 8, scrap: 30 }, 25, 2], ['shotgun', 1, { metal: 250, hqm: 15, wood: 100 }, 25, 2],
    ['rifle_ammo', 3, { metal: 10, gunpowder: 5 }, 3, 2], ['garage_door', 1, { metal: 300 }, 15, 2],
    ['metal_mask', 1, { hqm: 15, metal: 50 }, 15, 2], ['metal_chest', 1, { hqm: 25, metal: 100 }, 20, 2],
    ['rocket', 1, { gunpowder: 650, sulfur: 100, metal: 50 }, 10, 2], ['launcher', 1, { hqm: 40, metal: 200 }, 30, 2],
    ['wb3', 1, { metal: 1000, hqm: 100, scrap: 1250 }, 40, 2], ['auto_turret', 1, { hqm: 40, metal: 250, scrap: 100 }, 30, 2],
    ['shotgun_trap', 1, { wood: 300, metal: 150 }, 15, 1], ['landmine', 1, { metal: 50, gunpowder: 30 }, 6, 1],
    ['rifle', 1, { hqm: 50, wood: 200, metal: 150 }, 40, 3], ['bolt', 1, { hqm: 40, wood: 150, metal: 150 }, 40, 3],
    ['c4', 1, { gunpowder: 1000, sulfur: 200, metal: 100, cloth: 10 }, 30, 3], ['armored_door', 1, { hqm: 20, metal: 100 }, 20, 3],
    ['vending_machine', 1, { metal: 150, hqm: 10 }, 12, 0], ['hazmat', 1, { cloth: 80, hqm: 8, scrap: 10 }, 15, 1], ['hv_rocket', 1, { gunpowder: 150, metal: 100 }, 10, 2],
    ['heavy_helmet', 1, { hqm: 30, metal: 100, cloth: 20 }, 25, 3], ['heavy_jacket', 1, { hqm: 40, metal: 150, cloth: 30 }, 30, 3], ['heavy_pants', 1, { hqm: 30, metal: 120, cloth: 20 }, 25, 3],
    ['l96', 1, { hqm: 50, metal: 200, wood: 150 }, 40, 3],
    ['solar_panel', 1, { metal: 150, hqm: 3 }, 15, 1], ['battery', 1, { metal: 100, scrap: 30, lgf: 20 }, 15, 1], ['lamp', 1, { metal: 25, lgf: 5 }, 6, 1], ['electric_door', 1, { metal: 200, hqm: 5, scrap: 20 }, 20, 2]
  ];
  SF.RECIPE = {}; SF.RECIPES.forEach(function (r) { SF.RECIPE[r[0]] = { id: r[0], qty: r[1], cost: r[2], time: r[3], wb: r[4] }; });
  // Blueprints: like Rust, you start knowing the basics and learn the rest at a Workbench with scrap.
  SF.DEFAULT_BP = ['rock', 'torch', 'lgf', 'plan', 'hammer', 'stone_hatchet', 'stone_pick', 'spear', 'bow', 'arrow', 'bandage', 'burlap_shirt', 'burlap_pants', 'hood',
    'campfire', 'furnace', 'box', 'tc', 'bag', 'wood_door', 'code_lock', 'wb1', 'wood_armor', 'vending_machine'];
  // [item, scrap cost, workbench level needed to learn]
  SF.TECH = [
    ['metal_hatchet', 75, 1], ['metal_pick', 75, 1], ['large_box', 40, 1], ['metal_door', 75, 1], ['machete', 60, 1], ['medkit', 75, 1],
    ['gunpowder', 100, 1], ['beancan', 125, 1], ['revolver', 125, 1], ['pistol_ammo', 75, 1], ['shell', 75, 1], ['coffee_can', 75, 1], ['roadsign', 125, 1], ['rs_kilt', 75, 1], ['satchel', 125, 1], ['wb2', 150, 1], ['shotgun_trap', 125, 1], ['landmine', 100, 1],
    ['salvaged_axe', 200, 2], ['salvaged_icepick', 200, 2], ['smg', 250, 2], ['shotgun', 250, 2], ['rifle_ammo', 150, 2], ['garage_door', 125, 2], ['metal_mask', 250, 2], ['metal_chest', 300, 2], ['rocket', 500, 2], ['launcher', 500, 2], ['wb3', 300, 2], ['auto_turret', 400, 2],
    ['rifle', 500, 3], ['bolt', 500, 3], ['c4', 750, 3], ['armored_door', 300, 3], ['hazmat', 75, 1], ['hv_rocket', 300, 2], ['heavy_helmet', 400, 3], ['heavy_jacket', 500, 3], ['heavy_pants', 400, 3], ['l96', 600, 3], ['solar_panel', 75, 1], ['battery', 75, 1], ['lamp', 50, 1], ['electric_door', 150, 2]
  ];
  SF.TECH_OF = {}; SF.TECH.forEach(function (t) { SF.TECH_OF[t[0]] = { cost: t[1], wb: t[2] }; });
  SF.knows = function (bps, id) { return SF.DEFAULT_BP.indexOf(id) >= 0 || (bps && bps.indexOf(id) >= 0) || !SF.TECH_OF[id]; };
  // Animals and ferals. sp = run speed (players sprint at SF.RUN so they can get away from everything early on).
  SF.MOBS = {
    chicken: { hp: 25, sp: 150, dmg: 0, flee: true, r: 12, loot: 'chicken' },
    boar: { hp: 120, sp: 175, dmg: 9, reach: 38, aggro: 0, defend: true, r: 18, loot: 'boar' },
    wolf: { hp: 110, sp: 205, dmg: 10, reach: 38, aggro: 260, night: true, r: 17, loot: 'wolf' },
    feral: { hp: 70, sp: 180, dmg: 9, reach: 40, aggro: 170, nightAggro: 300, r: 17, loot: 'feral' },
    scientist: { hp: 150, sp: 110, dmg: 8, range: 650, aggro: 700, r: 17, loot: 'scientist' }
  };

  // ---------- building ----------
  SF.PIECES = { foundation: { n: 'Foundation' }, wall: { n: 'Wall' }, doorway: { n: 'Doorway' }, window: { n: 'Window' }, low: { n: 'Low Wall' }, ceiling: { n: 'Ceiling' }, stairs: { n: 'Stairs' } };
  SF.TIERS = ['twig', 'wood', 'stone', 'metal', 'armored'];
  SF.TIER = {
    twig: { n: 'Twig', hp: 10, cost: { wood: 50 } },
    wood: { n: 'Wood', hp: 250, cost: { wood: 200 } },
    stone: { n: 'Stone', hp: 500, cost: { stone: 300 } },
    metal: { n: 'Sheet Metal', hp: 1000, cost: { metal: 200 } },
    armored: { n: 'Armored', hp: 2000, cost: { hqm: 25 } }
  };
  SF.DOOR = { wood: { hp: 200 }, metal: { hp: 250 }, garage: { hp: 600 }, armored: { hp: 1000 }, electric: { hp: 350 } };
  // Explosives needed to break one piece (from the Rust raid chart). Damage per explosive = hp / count.
  SF.RAID = {
    c4: { twig: 1, wood: 1, stone: 2, metal: 4, armored: 8, d_wood: 1, d_metal: 1, d_garage: 2, d_armored: 3, player: 220, radius: 130, dep: 600 },
    rocket: { twig: 1, wood: 2, stone: 4, metal: 8, armored: 15, d_wood: 1, d_metal: 2, d_garage: 3, d_armored: 5, player: 160, radius: 110, dep: 400 },
    satchel: { twig: 1, wood: 3, stone: 10, metal: 23, armored: 46, d_wood: 2, d_metal: 4, d_garage: 9, d_armored: 15, player: 90, radius: 100, dep: 160 },
    cannon: { twig: 1, wood: 6, stone: 12, metal: 20, armored: 40, d_wood: 3, d_metal: 5, d_garage: 8, d_armored: 14, player: 55, radius: 90, dep: 120 },
    hv: { twig: 1, wood: 4, stone: 8, metal: 16, armored: 30, d_wood: 2, d_metal: 4, d_garage: 6, d_armored: 10, player: 125, radius: 80, dep: 200 },
    beancan: { twig: 1, wood: 18, stone: 64, metal: 131, armored: 262, d_wood: 7, d_metal: 21, d_garage: 49, d_armored: 82, player: 55, radius: 90, dep: 40 }
  };
  SF.SULFUR = { c4: 2200, rocket: 1400, hv: 200, satchel: 480, beancan: 120 };
  SF.raidDamage = function (boom, tierOrDoor, maxHp) {
    var r = SF.RAID[boom]; if (!r) return 0; var c = r[tierOrDoor]; if (!c) return 0;
    return Math.ceil(maxHp / c) + 0.01;
  };
  // Upkeep per piece per hour, paid from the cupboard.
  SF.UPKEEP = { twig: { wood: 1 }, wood: { wood: 3 }, stone: { stone: 4 }, metal: { metal: 3 }, armored: { hqm: 0.3 } };

  SF.DEPLOY = {
    tc: { n: 'Tool Cupboard', hp: 250, r: 22, slots: 12, solid: true },
    turret: { n: 'Auto Turret', hp: 1000, r: 20, slots: 6, solid: true },
    gtrap: { n: 'Shotgun Trap', hp: 300, r: 16, slots: 3, solid: true },
    mine: { n: 'Landmine', hp: 20, r: 12 },
    box: { n: 'Wooden Box', hp: 150, r: 20, slots: 12, solid: true },
    large_box: { n: 'Large Wood Box', hp: 300, r: 26, slots: 30, solid: true },
    furnace: { n: 'Furnace', hp: 500, r: 24, slots: 6, solid: true, light: 150 },
    campfire: { n: 'Camp Fire', hp: 100, r: 18, slots: 4, light: 300 },
    wb1: { n: 'Workbench 1', hp: 500, r: 28, solid: true, wb: 1 },
    wb2: { n: 'Workbench 2', hp: 750, r: 28, solid: true, wb: 2 },
    wb3: { n: 'Workbench 3', hp: 1000, r: 28, solid: true, wb: 3 },
    bag: { n: 'Sleeping Bag', hp: 50, r: 18 },
    solar: { n: 'Solar Panel', hp: 200, r: 24, solid: true },
    battery: { n: 'Battery', hp: 250, r: 18, solid: true },
    lamp: { n: 'Ceiling Light', hp: 60, r: 12 },
    vend: { n: 'Vending Machine', hp: 600, r: 22, slots: 30, solid: true },
    shop: { n: 'Outpost Shop', hp: 0, r: 24, solid: true, fixed: true },
    recycler: { n: 'Recycler', hp: 0, r: 30, slots: 12, solid: true, fixed: true },
    stash: { n: 'Backpack', hp: 30, r: 16, slots: 36 }
  };
  SF.SMELT = { metal_ore: 'metal', sulfur_ore: 'sulfur', hqm_ore: 'hqm' };

  // ---------- loot ----------
  // [item, min, max, weight]
  SF.LOOT = {
    barrel: [['scrap', 2, 6, 10], ['metal', 15, 40, 5], ['cloth', 5, 15, 4], ['pistol_ammo', 4, 10, 2], ['beans', 1, 1, 3], ['gunpowder', 5, 15, 1], ['bandage', 1, 1, 2]],
    crate: [['scrap', 6, 14, 10], ['metal', 50, 120, 6], ['revolver', 1, 1, 2], ['pistol_ammo', 10, 24, 5], ['shell', 6, 12, 3], ['bandage', 1, 2, 4], ['metal_hatchet', 1, 1, 2],
      ['metal_pick', 1, 1, 2], ['coffee_can', 1, 1, 2], ['roadsign', 1, 1, 1], ['beancan', 1, 2, 2], ['hqm', 2, 6, 2], ['medkit', 1, 1, 2], ['code_lock', 1, 1, 2], ['smg', 1, 1, 1]],
    military: [['scrap', 18, 30, 8], ['hqm', 10, 25, 6], ['chainsaw', 1, 1, 1], ['jackhammer', 1, 1, 1], ['salvaged_axe', 1, 1, 1.5], ['salvaged_icepick', 1, 1, 1.5], ['rifle_ammo', 20, 60, 6], ['rifle', 1, 1, 2], ['bolt', 1, 1, 1], ['shotgun', 1, 1, 2], ['smg', 1, 1, 3], ['metal_mask', 1, 1, 2],
      ['metal_chest', 1, 1, 2], ['rocket', 1, 2, 1], ['launcher', 1, 1, 0.6], ['c4', 1, 1, 0.5], ['satchel', 1, 3, 2], ['medkit', 1, 2, 4]],
    feral: [['cloth', 8, 20, 6], ['beans', 1, 1, 3], ['scrap', 2, 6, 5], ['bandage', 1, 1, 2]],
    airdrop: [['hqm', 15, 40, 6], ['rifle', 1, 1, 3], ['bolt', 1, 1, 2], ['smg', 1, 1, 3], ['shotgun', 1, 1, 3], ['rifle_ammo', 40, 90, 6], ['metal_mask', 1, 1, 3], ['metal_chest', 1, 1, 3], ['medkit', 1, 3, 5], ['satchel', 2, 4, 3], ['c4', 1, 1, 1.2], ['rocket', 1, 2, 1.2], ['scrap', 40, 80, 6], ['auto_turret', 1, 1, 1], ['landmine', 2, 4, 2]],
    heli: [['hqm', 30, 60, 6], ['rifle', 1, 1, 4], ['bolt', 1, 1, 3], ['launcher', 1, 1, 2], ['rocket', 2, 4, 3], ['c4', 1, 2, 3], ['rifle_ammo', 60, 128, 6], ['metal_mask', 1, 1, 3], ['metal_chest', 1, 1, 3], ['scrap', 80, 150, 6], ['auto_turret', 1, 1, 2], ['salvaged_icepick', 1, 1, 2], ['l96', 1, 1, 1.5], ['heavy_jacket', 1, 1, 1], ['hv_rocket', 2, 3, 2]],
    elite: [['hqm', 30, 60, 6], ['rifle', 1, 1, 3], ['l96', 1, 1, 1.2], ['launcher', 1, 1, 1.5], ['rocket', 2, 3, 2], ['hv_rocket', 2, 4, 2], ['c4', 1, 2, 2], ['heavy_helmet', 1, 1, 1.2], ['heavy_jacket', 1, 1, 1.2], ['heavy_pants', 1, 1, 1.2], ['metal_chest', 1, 1, 2], ['rifle_ammo', 60, 128, 6], ['scrap', 60, 120, 6], ['medkit', 2, 3, 4], ['auto_turret', 1, 1, 1]],
    chicken: [['raw_meat', 2, 3, 10], ['animal_fat', 3, 6, 6], ['bone', 4, 8, 4], ['cloth', 3, 6, 3]],
    boar: [['raw_meat', 5, 8, 10], ['animal_fat', 10, 16, 8], ['bone', 10, 18, 5], ['cloth', 8, 14, 6]],
    wolf: [['raw_meat', 4, 6, 10], ['animal_fat', 8, 12, 6], ['bone', 8, 14, 5], ['cloth', 6, 12, 6]],
    scientist: [['rifle_ammo', 10, 30, 6], ['smg', 1, 1, 2], ['rifle', 1, 1, 0.8], ['medkit', 1, 1, 4], ['hqm', 2, 8, 3], ['scrap', 6, 14, 6], ['pistol_ammo', 12, 30, 4]]
  };

  // ---------- deterministic map ----------
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  SF.rng = mulberry;
  function hash2(x, y, s) { var h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function vnoise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    var u = smooth(xf), v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s) { var t = 0, amp = 0.5, f = 1; for (var o = 0; o < 4; o++) { t += vnoise(x * f, y * f, s + o * 17) * amp; f *= 2; amp *= 0.5; } return t / 0.9375; }
  // Ground: 0 deep water, 1 shallow, 2 sand, 3 grass, 4 forest grass, 5 rocky, 6 asphalt (monument), 7 orange concrete
  SF.G = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, ROCKY: 5, ROAD: 6, PAD: 7 };
  SF.genMap = function (seed) {
    var N = SF.MAP, g = new Uint8Array(N * N), c = N / 2;
    var rnd = mulberry(seed * 7 + 3);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var dx = (x - c) / c, dy = (y - c) / c, d = Math.sqrt(dx * dx + dy * dy);
      var e = fbm(x / 26, y / 26, seed) * 0.55 + 0.62 - d * 0.78;
      var m = fbm(x / 18 + 50, y / 18 + 50, seed + 99);
      var v;
      if (e < 0.18) v = 0; else if (e < 0.24) v = 1; else if (e < 0.29) v = 2;
      else if (e > 0.62) v = 5; else v = m > 0.53 ? 4 : 3;
      g[y * N + x] = v;
    }
    // monuments
    var mons = [];
    var wants = [{ kind: 'scrapyard', w: 18, h: 18 }];
    for (var y2k = 0; y2k < Math.round(5 * SF.SCALE * 0.7); y2k++) wants.push({ kind: 'yard2', w: 14, h: 14 });
    for (var mk = 0; mk < Math.round(9 * SF.SCALE * 0.7); mk++) wants.push({ kind: 'station', w: 9, h: 8 }, { kind: 'market', w: 11, h: 9 });
    wants.push({ kind: 'outpost', w: 20, h: 20 }, { kind: 'launch', w: 34, h: 26 });
    if (SF.SCALE > 2) wants.push({ kind: 'outpost', w: 20, h: 20 });
    var tries = 0;
    wants.forEach(function (wnt) {
      for (var t = 0; t < 400; t++) {
        tries++;
        var mx = 10 + Math.floor(rnd() * (N - 20 - wnt.w)), my = 10 + Math.floor(rnd() * (N - 20 - wnt.h));
        if (wnt.kind === 'scrapyard') { mx = Math.floor(c - wnt.w / 2 + (rnd() - 0.5) * 20); my = Math.floor(c - wnt.h / 2 + (rnd() - 0.5) * 20); }
        var ok = true;
        for (var yy = my - 2; yy < my + wnt.h + 2 && ok; yy++) for (var xx = mx - 2; xx < mx + wnt.w + 2; xx++) { var gv = g[yy * N + xx]; if (gv < 3) { ok = false; break; } }
        for (var k = 0; k < mons.length && ok; k++) { var o = mons[k]; if (mx < o.x + o.w + 12 && mx + wnt.w + 12 > o.x && my < o.y + o.h + 12 && my + wnt.h + 12 > o.y) ok = false; }
        if (!ok) continue;
        mons.push({ kind: wnt.kind, x: mx, y: my, w: wnt.w, h: wnt.h });
        for (var y2 = my; y2 < my + wnt.h; y2++) for (var x2 = mx; x2 < mx + wnt.w; x2++) g[y2 * N + x2] = (wnt.kind === 'scrapyard' || wnt.kind === 'yard2' || wnt.kind === 'launch' ? ((x2 + y2) % 7 === 0 ? 7 : 6) : wnt.kind === 'outpost' ? ((x2 % 4 === 0 || y2 % 4 === 0) ? 7 : 6) : 7);
        break;
      }
    });
    return { g: g, mons: mons, N: N };
  };
  SF.ground = function (map, tx, ty) { if (tx < 0 || ty < 0 || tx >= map.N || ty >= map.N) return 0; return map.g[ty * map.N + tx]; };
  // gathering tools swing a bit faster than Rust's, so farming doesn't drag
  for (var tk in I) if (I[tk].k === 'tool' && (I[tk].tr || I[tk].or) && I[tk].rate > 0.3) I[tk].rate = Math.round(I[tk].rate * 0.82 * 100) / 100;
  SF.walkable = function (gv) { return gv !== 0; };
  SF.monAt = function (map, x, y, kind, pad) { var tx = x / SF.TILE, ty = y / SF.TILE; pad = pad || 0; for (var i = 0; i < map.mons.length; i++) { var m = map.mons[i]; if ((!kind || m.kind === kind) && tx >= m.x - pad && tx < m.x + m.w + pad && ty >= m.y - pad && ty < m.y + m.h + pad) return m; } return null; };
  SF.safeAt = function (map, x, y) { return !!SF.monAt(map, x, y, 'outpost'); };
  // heavy plate is strong but slow
  SF.speedMul = function (wear) { for (var i = 0; i < (wear || []).length; i++) { var s = wear[i]; if (s && I[s.id] && I[s.id].heavy) return 0.88; } return 1; };
  // vehicles: sp speed, r radius, hp, fuel = milliseconds of driving per Low Grade Fuel
  SF.VEH = { mini: { n: 'Minicopter', sp: 560, r: 30, hp: 400, fuel: 5000 }, boat: { n: 'Rowboat', sp: 330, r: 30, hp: 300, fuel: 10000 }, horse: { n: 'Horse', sp: 0, mul: 1.8, r: 24, hp: 300, fuel: 0 } };
  for (var rk in SF.RAID) if (SF.RAID[rk].d_metal) SF.RAID[rk].d_electric = Math.ceil(SF.RAID[rk].d_metal * 1.4);
  // the cargo ship's deck, in ship-local units (x along the hull)
  SF.DECK = { hx: 300, hy: 82 };
  SF.onDeck = function (ship, x, y) { if (!ship) return false; var dx = x - ship.x, dy = y - ship.y, c = Math.cos(-ship.a), s = Math.sin(-ship.a), lx = dx * c - dy * s, ly = dx * s + dy * c; return Math.abs(lx) < SF.DECK.hx && Math.abs(ly) < SF.DECK.hy; };

  // ---------- shared movement (server simulates, client predicts with the same code) ----------
  // W: { solid(tx,ty) -> bool, circles(x,y,r) -> [{x,y,r}], ground(tx,ty) -> ground type }
  SF.speedAt = function (W, x, y, run) {
    var gv = W.ground(Math.floor(x / SF.TILE), Math.floor(y / SF.TILE));
    var s = run ? SF.RUN : SF.WALK;
    if (gv === 0) return SF.SWIM; if (gv === 1) return s * 0.7;
    return s;
  };
  function pushCells(W, p, r) {
    var T = SF.TILE, x0 = Math.floor((p.x - r) / T), x1 = Math.floor((p.x + r) / T), y0 = Math.floor((p.y - r) / T), y1 = Math.floor((p.y + r) / T);
    for (var ty = y0; ty <= y1; ty++) for (var tx = x0; tx <= x1; tx++) {
      if (!W.solid(tx, ty)) continue;
      var bx = tx * T, by = ty * T, cx = Math.max(bx, Math.min(p.x, bx + T)), cy = Math.max(by, Math.min(p.y, by + T));
      var dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 1e-6) { var d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.y += dy * k; }
      else { // centre inside the block: push out the shortest way
        var l = p.x - bx, rr = bx + T - p.x, u = p.y - by, dd = by + T - p.y, m = Math.min(l, rr, u, dd);
        if (m === l) p.x = bx - r; else if (m === rr) p.x = bx + T + r; else if (m === u) p.y = by - r; else p.y = by + T + r;
      }
    }
  }
  function pushCircles(W, p, r) {
    var cs = W.circles(p.x, p.y, r + 40);
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i], dx = p.x - c.x, dy = p.y - c.y, rr = r + c.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      var d = Math.sqrt(d2) || 0.001; p.x = c.x + dx / d * rr; p.y = c.y + dy / d * rr;
    }
  }
  var BOAT_W = null;
  SF.move = function (W, x, y, mx, my, run, dt, opt) {
    var l = Math.sqrt(mx * mx + my * my); if (l > 1) { mx /= l; my /= l; }
    var veh = opt && opt.veh;
    if (veh === 'horse') { veh = null; run = true; opt = { mul: SF.VEH.horse.mul }; }
    if (veh === 'mini') { // flies over everything
      var V = SF.VEH.mini, nx = x + mx * V.sp * dt, ny = y + my * V.sp * dt;
      return { x: Math.max(40, Math.min(SF.WORLD - 40, nx)), y: Math.max(40, Math.min(SF.WORLD - 40, ny)) };
    }
    if (veh === 'boat') { // water only
      var BW = { solid: function (tx, ty) { return W.ground(tx, ty) >= 2; }, circles: function () { return []; } };
      var bp = { x: x, y: y }, bsp = SF.VEH.boat.sp, bst = Math.max(1, Math.ceil(bsp * dt / 12)), bdt = dt / bst;
      for (var bi = 0; bi < bst; bi++) { bp.x += mx * bsp * bdt; pushCells(BW, bp, 24); bp.y += my * bsp * bdt; pushCells(BW, bp, 24); }
      bp.x = Math.max(24, Math.min(SF.WORLD - 24, bp.x)); bp.y = Math.max(24, Math.min(SF.WORLD - 24, bp.y));
      return bp;
    }
    var sp = SF.speedAt(W, x, y, run) * (opt && opt.mul || 1), p = { x: x, y: y }, r = SF.PR;
    var steps = Math.max(1, Math.ceil(sp * dt / 12)), sdt = dt / steps;
    for (var i = 0; i < steps; i++) {
      p.x += mx * sp * sdt; pushCells(W, p, r); pushCircles(W, p, r);
      p.y += my * sp * sdt; pushCells(W, p, r); pushCircles(W, p, r);
    }
    p.x = Math.max(r, Math.min(SF.WORLD - r, p.x)); p.y = Math.max(r, Math.min(SF.WORLD - r, p.y));
    return p;
  };
  SF.cellKey = function (tx, ty) { return tx * 4096 + ty; };
  SF.chunkOf = function (x, y) { var C = SF.CHUNK * SF.TILE; return Math.floor(x / C) * 64 + Math.floor(y / C); };

  if (typeof module !== 'undefined' && module.exports) module.exports = SF;
  G.SF = SF;
})(typeof globalThis !== 'undefined' ? globalThis : this);
