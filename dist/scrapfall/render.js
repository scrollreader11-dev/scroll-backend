/* Scrapfall renderer: loads the art, draws terrain, buildings, things, people and effects. */
(function () {
  'use strict';
  var SF = window.SF, T = SF.TILE, I = SF.ITEMS;
  var R = window.SFR = {};
  var IMG = R.img = {};
  var NAMES = ['chars', 'tree_big', 'tree', 'tree_big_o', 'tree_o', 'rock1', 'rock2', 'rock3', 'rock1_metal', 'rock2_metal', 'rock3_metal', 'rock1_sulfur', 'rock2_sulfur', 'rock3_sulfur',
    'crate_big', 'crate', 'crate_rot', 'barrel_o', 'barrel_g', 'barrel_og', 'oil1', 'oil2', 'floor_wood', 'floor_wood2', 'floor_wood3', 'floor_stone', 'g_grass', 'g_dirt', 'g_stone', 'g_green', 'g_water', 'g_asphalt', 'g_orange',
    'lamp', 'plant', 'debris_wood', 'debris_brick', 'debris_metal', 'bolts', 'dec_g0', 'dec_g1', 'dec_g2', 'dec_g3', 'dec_p0', 'dec_p1'];
  var ICONS = ['pistol', 'uzi', 'shotgun', 'machinegun', 'sniper', 'rocketlauncher', 'grenadeVintage', 'grenade', 'knife_sharp', 'ammo_pistol', 'ammo_shotgun', 'ammo_machinegun', 'ammo_rocket', 'pick', 'hatchet', 'sledge', 'hammer', 'bandage', 'medkit', 'backpack', 'key', 'thermos', 'bottle', 'shovel'];
  R.load = function (done) {
    var list = NAMES.map(function (n) { return [n, '/scrapfall/img/' + n + '.png']; })
      .concat(ICONS.map(function (n) { return ['ic_' + n, '/scrapfall/img/ic/' + n + '.png']; }))
      .concat([0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return ['ex' + i, '/scrapfall/img/fx/ex' + i + '.png']; }))
      .concat([0, 1, 2, 3, 4, 5].map(function (i) { return ['bs' + i, '/scrapfall/img/fx/bs' + i + '.png']; }))
      .concat([0, 1, 2, 3, 4, 5].map(function (i) { return ['wp' + i, '/scrapfall/img/fx/wp' + i + '.png']; }));
    var left = list.length;
    list.forEach(function (e) { var im = new Image(); im.onload = im.onerror = function () { if (--left === 0) done(); }; im.src = e[1] + '?v=1'; IMG[e[0]] = im; });
  };

  // ---------- helpers ----------
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  R.rr = rr;
  function hash(a, b) { var h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  R.hash = hash;
  function draw(c, im, x, y, w, h, rot) { if (!im || !im.complete || !im.naturalWidth) return; if (rot) { c.save(); c.translate(x, y); c.rotate(rot); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); } else c.drawImage(im, x - w / 2, y - h / 2, w, h); }
  R.draw = draw;

  // ---------- item icons ----------
  var iconCache = {}, iconURL = {};
  var ICON_IMG = { salvaged_axe: 'hatchet', salvaged_icepick: 'pick', revolver: 'pistol', smg: 'uzi', shotgun: 'shotgun', rifle: 'machinegun', bolt: 'sniper', launcher: 'rocketlauncher', beancan: 'grenadeVintage', machete: 'knife_sharp',
    pistol_ammo: 'ammo_pistol', shell: 'ammo_shotgun', rifle_ammo: 'ammo_machinegun', rocket: 'ammo_rocket', stone_pick: 'pick', metal_pick: 'pick', stone_hatchet: 'hatchet', metal_hatchet: 'hatchet',
    hammer: 'sledge', bandage: 'bandage', medkit: 'medkit', code_lock: 'key' };
  function iconCanvas(id) {
    if (iconCache[id]) return iconCache[id];
    var cv = document.createElement('canvas'); cv.width = cv.height = 96; var c = cv.getContext('2d');
    c.lineJoin = 'round'; c.lineCap = 'round';
    var im = ICON_IMG[id] && IMG['ic_' + ICON_IMG[id]];
    if (im && im.naturalWidth) {
      c.drawImage(im, 4, 4, 88, 88);
      if (id === 'salvaged_axe' || id === 'salvaged_icepick') { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(200,90,30,.45)'; c.fillRect(0, 0, 96, 50); c.globalCompositeOperation = 'source-over'; }
      if (id === 'stone_pick' || id === 'stone_hatchet') { c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(140,140,130,.55)'; c.fillRect(0, 0, 96, 50); c.globalCompositeOperation = 'source-over'; }
    } else drawIconProc(c, id);
    iconCache[id] = cv; return cv;
  }
  R.iconCanvas = iconCanvas;
  R.icon = function (id) { if (!iconURL[id]) iconURL[id] = iconCanvas(id).toDataURL(); return iconURL[id]; };
  function ol(c, w) { c.lineWidth = w || 4; c.strokeStyle = '#1d1f22'; c.stroke(); }
  function rock(c, col, hi) { c.beginPath(); c.moveTo(18, 62); c.lineTo(26, 32); c.lineTo(50, 22); c.lineTo(74, 34); c.lineTo(80, 62); c.lineTo(56, 76); c.lineTo(30, 74); c.closePath(); c.fillStyle = col; c.fill(); ol(c); c.beginPath(); c.moveTo(30, 36); c.lineTo(50, 28); c.lineTo(62, 40); c.fillStyle = hi; c.fill(); }
  function drawIconProc(c, id) {
    var it = I[id] || {};
    switch (id) {
      case 'wood': [[22, 56], [30, 36], [52, 46]].forEach(function (p) { c.save(); c.translate(p[0] + 14, p[1]); c.rotate(-0.35); rr(c, -26, -10, 56, 20, 9); c.fillStyle = '#a8703a'; c.fill(); ol(c, 3); c.beginPath(); c.arc(26, 0, 8, 0, 7); c.fillStyle = '#e2b47a'; c.fill(); ol(c, 2.5); c.restore(); }); break;
      case 'stone': rock(c, '#9aa3a8', '#c4ccd0'); break;
      case 'metal_ore': rock(c, '#8b6a4f', '#c08a5b'); break;
      case 'sulfur_ore': rock(c, '#b4a33b', '#e8d55a'); break;
      case 'hqm_ore': rock(c, '#5b6f80', '#9ec2dd'); break;
      case 'metal': [[30, 52], [52, 40], [44, 62]].forEach(function (p, i) { c.save(); c.translate(p[0], p[1]); c.rotate(i * 0.7); c.beginPath(); c.moveTo(-14, -10); c.lineTo(12, -14); c.lineTo(16, 8); c.lineTo(-10, 14); c.closePath(); c.fillStyle = '#9da6ad'; c.fill(); ol(c, 3); c.restore(); }); break;
      case 'hqm': c.save(); c.translate(48, 50); c.rotate(-0.3); rr(c, -30, -14, 60, 28, 4); c.fillStyle = '#7fa6c4'; c.fill(); ol(c); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-24, -9, 48, 6); c.restore(); break;
      case 'sulfur': c.beginPath(); c.ellipse(48, 58, 32, 18, 0, 0, 7); c.fillStyle = '#e8d24a'; c.fill(); ol(c); c.beginPath(); c.ellipse(44, 52, 16, 7, 0, 0, 7); c.fillStyle = '#fff2a0'; c.fill(); break;
      case 'charcoal': [[34, 52], [56, 46], [46, 64]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 14, 0, 7); c.fillStyle = '#2d2d2f'; c.fill(); ol(c, 3); }); break;
      case 'gunpowder': c.beginPath(); c.ellipse(48, 60, 34, 16, 0, 0, 7); c.fillStyle = '#3a3a3e'; c.fill(); ol(c); c.fillStyle = '#5c5c62'; for (var k = 0; k < 9; k++) c.fillRect(24 + hash(k, 3) * 46, 50 + hash(k, 9) * 16, 3, 3); break;
      case 'cloth': c.save(); c.translate(48, 50); c.rotate(-0.15); rr(c, -30, -22, 60, 44, 6); c.fillStyle = '#c9b38a'; c.fill(); ol(c); c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; for (var j = -14; j < 20; j += 9) { c.beginPath(); c.moveTo(-26, j); c.lineTo(26, j); c.stroke(); } c.restore(); break;
      case 'scrap': [[30, 56, 0.3], [54, 46, -0.4], [52, 66, 1]].forEach(function (p) { c.save(); c.translate(p[0], p[1]); c.rotate(p[2]); c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fillStyle = '#c47a3a'; c.fill(); ol(c, 3); c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fillStyle = '#5a3a20'; c.fill(); c.restore(); }); break;
      case 'berries': [[38, 50], [54, 46], [46, 62], [60, 60], [32, 64]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 10, 0, 7); c.fillStyle = '#c8243c'; c.fill(); ol(c, 2.5); c.beginPath(); c.arc(p[0] - 3, p[1] - 3, 3, 0, 7); c.fillStyle = '#ff8a9a'; c.fill(); }); c.fillStyle = '#3d9a3a'; c.beginPath(); c.ellipse(46, 34, 14, 6, 0.4, 0, 7); c.fill(); break;
      case 'beans': rr(c, 26, 22, 44, 56, 6); c.fillStyle = '#c0c6cc'; c.fill(); ol(c); c.fillStyle = '#d8402a'; c.fillRect(27, 36, 42, 26); c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('BEANS', 48, 54); break;
      case 'rock': rock(c, '#8f979c', '#bcc4c8'); break;
      case 'auto_turret': c.beginPath(); c.arc(42, 56, 26, 0, 7); c.fillStyle = '#3d444b'; c.fill(); ol(c); rr(c, 30, 40, 30, 26, 5); c.fillStyle = '#6b7680'; c.fill(); ol(c, 3); c.fillStyle = '#23272b'; c.fillRect(58, 48, 30, 9); c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(44, 53, 4, 0, 7); c.fill(); break;
      case 'shotgun_trap': rr(c, 18, 28, 46, 46, 6); c.fillStyle = '#8a6a44'; c.fill(); ol(c); c.fillStyle = '#2b2f33'; c.fillRect(56, 38, 30, 9); c.fillRect(56, 54, 30, 9); break;
      case 'landmine': c.beginPath(); c.ellipse(48, 56, 32, 16, 0, 0, 7); c.fillStyle = '#4a4e4a'; c.fill(); ol(c); c.beginPath(); c.ellipse(48, 50, 12, 7, 0, 0, 7); c.fillStyle = '#ff3b30'; c.fill(); break;
      case 'chainsaw': c.save(); c.translate(48, 50); c.rotate(-0.5); rr(c, -34, -12, 40, 24, 5); c.fillStyle = '#e07a1f'; c.fill(); ol(c); rr(c, 4, -7, 36, 14, 7); c.fillStyle = '#9aa3a8'; c.fill(); ol(c, 3); c.strokeStyle = '#333'; c.setLineDash([3, 3]); c.lineWidth = 2; c.strokeRect(6, -5, 32, 10); c.setLineDash([]); c.restore(); break;
      case 'jackhammer': c.save(); c.translate(48, 48); c.rotate(-0.6); rr(c, -10, -34, 20, 44, 4); c.fillStyle = '#e8c838'; c.fill(); ol(c); c.fillStyle = '#9aa3a8'; c.fillRect(-3, 10, 6, 26); c.fillStyle = '#333'; c.fillRect(-18, -36, 36, 6); c.restore(); break;
      case 'raw_meat': case 'cooked_meat': c.beginPath(); c.ellipse(46, 50, 28, 20, -0.3, 0, 7); c.fillStyle = id === 'raw_meat' ? '#d9505a' : '#8a4a2a'; c.fill(); ol(c); c.beginPath(); c.ellipse(40, 46, 10, 6, -0.3, 0, 7); c.fillStyle = id === 'raw_meat' ? '#f3c0c0' : '#c98a5a'; c.fill(); c.fillStyle = '#f2ece0'; c.fillRect(68, 54, 16, 7); break;
      case 'mushroom': c.fillStyle = '#efe6d2'; c.fillRect(42, 46, 12, 28); c.beginPath(); c.arc(48, 48, 26, Math.PI, 0); c.fillStyle = '#c0392b'; c.fill(); ol(c); c.fillStyle = '#fff'; c.beginPath(); c.arc(38, 38, 4, 0, 7); c.arc(56, 34, 4, 0, 7); c.fill(); break;
      case 'animal_fat': c.beginPath(); c.ellipse(48, 54, 30, 18, 0, 0, 7); c.fillStyle = '#f0e2b6'; c.fill(); ol(c); break;
      case 'bone': c.save(); c.translate(48, 48); c.rotate(-0.7); c.fillStyle = '#efe8d8'; c.fillRect(-24, -5, 48, 10); [[-24, -6], [-24, 6], [24, -6], [24, 6]].forEach(function (b) { c.beginPath(); c.arc(b[0], b[1], 7, 0, 7); c.fill(); }); c.restore(); break;
      case 'lgf': rr(c, 28, 22, 40, 56, 6); c.fillStyle = '#c0392b'; c.fill(); ol(c); c.fillStyle = '#333'; c.fillRect(40, 14, 16, 10); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('FUEL', 48, 56); break;
      case 'torch': c.save(); c.translate(48, 50); c.rotate(0.6); rr(c, -5, -6, 10, 46, 4); c.fillStyle = '#8a5a2b'; c.fill(); ol(c, 3); c.beginPath(); c.moveTo(0, -36); c.quadraticCurveTo(14, -16, 0, -6); c.quadraticCurveTo(-14, -16, 0, -36); c.fillStyle = '#ff9b2f'; c.fill(); c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(7, -14, 0, -8); c.quadraticCurveTo(-7, -14, 0, -26); c.fillStyle = '#ffe28a'; c.fill(); c.restore(); break;
      case 'plan': c.save(); c.translate(48, 48); c.rotate(-0.1); rr(c, -30, -24, 60, 48, 3); c.fillStyle = '#2e6db4'; c.fill(); ol(c); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2; c.strokeRect(-20, -14, 22, 18); c.strokeRect(2, -14, 16, 28); c.beginPath(); c.moveTo(-20, 12); c.lineTo(2, 12); c.stroke(); c.restore(); break;
      case 'spear': c.save(); c.translate(48, 48); c.rotate(-0.78); rr(c, -4, -38, 8, 76, 3); c.fillStyle = '#9a6b38'; c.fill(); ol(c, 3); c.beginPath(); c.moveTo(0, -46); c.lineTo(8, -32); c.lineTo(-8, -32); c.closePath(); c.fillStyle = '#d9c9a8'; c.fill(); ol(c, 3); c.restore(); break;
      case 'bow': c.save(); c.translate(52, 48); c.beginPath(); c.arc(-18, 0, 36, -1.1, 1.1); c.strokeStyle = '#1d1f22'; c.lineWidth = 9; c.stroke(); c.strokeStyle = '#a8703a'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.moveTo(-18 + 36 * Math.cos(-1.1), 36 * Math.sin(-1.1)); c.lineTo(-18 + 36 * Math.cos(1.1), 36 * Math.sin(1.1)); c.strokeStyle = '#eee'; c.lineWidth = 1.5; c.stroke(); c.restore(); break;
      case 'arrow': c.save(); c.translate(48, 48); c.rotate(-0.78); c.fillStyle = '#9a6b38'; c.fillRect(-2, -34, 4, 66); c.beginPath(); c.moveTo(0, -42); c.lineTo(6, -30); c.lineTo(-6, -30); c.fillStyle = '#ccc'; c.fill(); c.fillStyle = '#e25b3a'; c.beginPath(); c.moveTo(0, 22); c.lineTo(8, 34); c.lineTo(0, 30); c.lineTo(-8, 34); c.fill(); c.restore(); break;
      case 'satchel': rr(c, 22, 30, 52, 44, 8); c.fillStyle = '#8a6a3c'; c.fill(); ol(c); c.fillStyle = '#6a4e2a'; c.fillRect(22, 30, 52, 12); c.beginPath(); c.moveTo(48, 30); c.quadraticCurveTo(50, 12, 66, 16); c.strokeStyle = '#ddd'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.arc(67, 15, 4, 0, 7); c.fillStyle = '#ffb02e'; c.fill(); break;
      case 'c4': rr(c, 18, 28, 60, 42, 5); c.fillStyle = '#c9c07a'; c.fill(); ol(c); c.fillStyle = '#232528'; rr(c, 34, 36, 28, 18, 3); c.fill(); c.fillStyle = '#ff3b30'; c.font = 'bold 12px monospace'; c.textAlign = 'center'; c.fillText('0:10', 48, 50); c.strokeStyle = '#d03'; c.lineWidth = 3; c.beginPath(); c.moveTo(20, 62); c.lineTo(76, 62); c.stroke(); break;
      case 'tc': rr(c, 28, 16, 40, 66, 4); c.fillStyle = '#9c6a3a'; c.fill(); ol(c); c.fillStyle = '#6b4523'; c.fillRect(32, 22, 32, 24); c.fillRect(32, 50, 32, 26); c.fillStyle = '#7ce06a'; c.beginPath(); c.arc(48, 34, 5, 0, 7); c.fill(); break;
      case 'box': draw(c, IMG.crate, 48, 48, 80, 80); break;
      case 'large_box': draw(c, IMG.crate_big, 48, 48, 88, 88); break;
      case 'furnace': c.beginPath(); c.arc(48, 50, 32, 0, 7); c.fillStyle = '#8c9196'; c.fill(); ol(c); c.beginPath(); c.arc(48, 50, 16, 0, 7); c.fillStyle = '#2a2a2c'; c.fill(); c.beginPath(); c.arc(48, 52, 9, 0, 7); c.fillStyle = '#ff8a2a'; c.fill(); break;
      case 'campfire': for (var a = 0; a < 8; a++) { c.beginPath(); c.arc(48 + Math.cos(a / 8 * 6.28) * 28, 52 + Math.sin(a / 8 * 6.28) * 28, 8, 0, 7); c.fillStyle = '#8f979c'; c.fill(); ol(c, 2.5); } c.save(); c.translate(48, 52); [0.5, -0.5].forEach(function (r) { c.save(); c.rotate(r); rr(c, -22, -5, 44, 10, 4); c.fillStyle = '#8a5a2b'; c.fill(); ol(c, 2.5); c.restore(); }); c.restore(); break;
      case 'wb1': case 'wb2': case 'wb3': rr(c, 12, 30, 72, 40, 4); c.fillStyle = id === 'wb1' ? '#a87a46' : id === 'wb2' ? '#7c8a96' : '#4f5c68'; c.fill(); ol(c); c.fillStyle = '#ffd27f'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText(id.slice(2), 48, 58); break;
      case 'bag': rr(c, 26, 14, 44, 70, 14); c.fillStyle = '#3f7fbf'; c.fill(); ol(c); rr(c, 32, 20, 32, 16, 7); c.fillStyle = '#e8e2d4'; c.fill(); break;
      case 'wood_door': case 'metal_door': case 'garage_door': case 'armored_door': rr(c, 26, 12, 44, 72, 3); c.fillStyle = { wood_door: '#a8703a', metal_door: '#c86a2a', garage_door: '#8f979c', armored_door: '#4b5560' }[id]; c.fill(); ol(c); c.beginPath(); c.arc(60, 50, 4, 0, 7); c.fillStyle = '#ffd27f'; c.fill(); if (id === 'garage_door') { c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; for (var gy = 22; gy < 80; gy += 10) { c.beginPath(); c.moveTo(28, gy); c.lineTo(68, gy); c.stroke(); } } break;
      case 'burlap_shirt': case 'wood_armor': case 'roadsign': case 'metal_chest':
        c.beginPath(); c.moveTo(30, 22); c.lineTo(66, 22); c.lineTo(82, 36); c.lineTo(72, 46); c.lineTo(68, 42); c.lineTo(68, 78); c.lineTo(28, 78); c.lineTo(28, 42); c.lineTo(24, 46); c.lineTo(14, 36); c.closePath();
        c.fillStyle = { burlap_shirt: '#b89a6a', wood_armor: '#9a6b38', roadsign: '#9aa3a8', metal_chest: '#6b7680' }[id]; c.fill(); ol(c);
        if (id === 'roadsign') { c.fillStyle = '#e8c838'; c.fillRect(34, 40, 28, 10); } if (id === 'wood_armor') { c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2; for (var wy = 34; wy < 76; wy += 10) { c.beginPath(); c.moveTo(30, wy); c.lineTo(66, wy); c.stroke(); } } break;
      case 'burlap_pants': case 'rs_kilt': c.beginPath(); c.moveTo(28, 18); c.lineTo(68, 18); c.lineTo(72, 80); c.lineTo(54, 80); c.lineTo(48, 42); c.lineTo(42, 80); c.lineTo(24, 80); c.closePath(); c.fillStyle = id === 'rs_kilt' ? '#9aa3a8' : '#a88a5a'; c.fill(); ol(c); break;
      case 'hazmat': c.beginPath(); c.moveTo(30, 18); c.lineTo(66, 18); c.lineTo(80, 34); c.lineTo(70, 44); c.lineTo(66, 40); c.lineTo(68, 84); c.lineTo(28, 84); c.lineTo(30, 40); c.lineTo(26, 44); c.lineTo(16, 34); c.closePath(); c.fillStyle = '#e8c838'; c.fill(); ol(c); c.fillStyle = '#1d1f22'; c.beginPath(); c.arc(48, 50, 9, 0, 7); c.fill(); c.fillStyle = '#e8c838'; c.beginPath(); c.arc(48, 50, 3, 0, 7); c.fill(); break;
      case 'heavy_jacket': rr(c, 20, 18, 56, 64, 8); c.fillStyle = '#4f5c68'; c.fill(); ol(c); c.fillStyle = '#6b7680'; c.fillRect(26, 26, 44, 12); c.fillRect(26, 44, 44, 12); c.fillRect(26, 62, 44, 12); break;
      case 'heavy_pants': c.beginPath(); c.moveTo(26, 16); c.lineTo(70, 16); c.lineTo(74, 82); c.lineTo(54, 82); c.lineTo(48, 44); c.lineTo(42, 82); c.lineTo(22, 82); c.closePath(); c.fillStyle = '#4f5c68'; c.fill(); ol(c); c.fillStyle = '#6b7680'; c.fillRect(28, 52, 12, 14); c.fillRect(56, 52, 12, 14); break;
      case 'heavy_helmet': rr(c, 22, 22, 52, 56, 10); c.fillStyle = '#4f5c68'; c.fill(); ol(c); c.fillStyle = '#1d1f22'; c.fillRect(30, 44, 36, 6); c.fillStyle = '#6b7680'; c.fillRect(44, 24, 8, 18); break;
      case 'l96': c.save(); c.translate(48, 48); c.rotate(-0.6); c.fillStyle = '#556b2f'; rr(c, -42, -6, 60, 12, 3); c.fill(); ol(c, 3); c.fillStyle = '#2b2f33'; c.fillRect(16, -3, 32, 6); rr(c, -10, -16, 26, 8, 3); c.fill(); c.restore(); break;
      case 'hv_rocket': c.save(); c.translate(48, 48); c.rotate(-0.78); rr(c, -7, -34, 14, 60, 6); c.fillStyle = '#4f86c6'; c.fill(); ol(c, 3); c.fillStyle = '#ff3b30'; c.beginPath(); c.moveTo(0, -46); c.lineTo(7, -32); c.lineTo(-7, -32); c.fill(); c.restore(); break;
      case 'vending_machine': rr(c, 26, 12, 44, 72, 5); c.fillStyle = '#7c3aa8'; c.fill(); ol(c); rr(c, 32, 20, 32, 30, 3); c.fillStyle = 'rgba(200,230,255,.9)'; c.fill(); c.fillStyle = '#1d1f22'; c.fillRect(34, 60, 28, 10); break;
      case 'solar_panel': c.save(); c.translate(48, 48); c.rotate(-0.3); rr(c, -34, -24, 68, 48, 4); c.fillStyle = '#1e3a5f'; c.fill(); ol(c); c.strokeStyle = 'rgba(150,200,255,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-11, -24); c.lineTo(-11, 24); c.moveTo(11, -24); c.lineTo(11, 24); c.moveTo(-34, 0); c.lineTo(34, 0); c.stroke(); c.restore(); break;
      case 'battery': rr(c, 28, 18, 40, 66, 6); c.fillStyle = '#2b2f33'; c.fill(); ol(c); c.fillStyle = '#e8c838'; c.fillRect(40, 10, 16, 9); c.fillStyle = '#7ce06a'; c.fillRect(36, 44, 24, 32); break;
      case 'lamp': c.beginPath(); c.arc(48, 52, 22, 0, 7); c.fillStyle = '#fff6d0'; c.fill(); ol(c); c.fillStyle = '#2b2f33'; c.fillRect(40, 14, 16, 18); break;
      case 'electric_door': rr(c, 26, 12, 44, 74, 4); c.fillStyle = '#4f86c6'; c.fill(); ol(c); c.fillStyle = '#24476e'; c.fillRect(32, 20, 32, 58); c.fillStyle = '#7ce06a'; c.beginPath(); c.arc(60, 50, 4, 0, 7); c.fill(); break;
      case 'v_mini': c.beginPath(); c.ellipse(48, 52, 26, 17, 0, 0, 7); c.fillStyle = '#e8a628'; c.fill(); ol(c); c.fillStyle = '#e8c838'; c.fillRect(8, 49, 18, 6); c.fillStyle = '#2a2f33'; c.fillRect(10, 30, 76, 4); c.beginPath(); c.ellipse(56, 52, 12, 10, 0, 0, 7); c.fillStyle = '#8fc6e6'; c.fill(); break;
      case 'v_boat': c.beginPath(); c.moveTo(88, 50); c.quadraticCurveTo(66, 28, 12, 34); c.lineTo(8, 50); c.lineTo(12, 66); c.quadraticCurveTo(66, 72, 88, 50); c.closePath(); c.fillStyle = '#9a6b38'; c.fill(); ol(c); break;
      case 'hood': case 'coffee_can': case 'metal_mask':
        if (id === 'coffee_can') { rr(c, 24, 24, 48, 52, 6); c.fillStyle = '#c2493a'; c.fill(); ol(c); c.fillStyle = '#ddd'; c.fillRect(25, 40, 46, 10); }
        else if (id === 'metal_mask') { c.beginPath(); c.ellipse(48, 50, 26, 32, 0, 0, 7); c.fillStyle = '#7d8790'; c.fill(); ol(c); c.fillStyle = '#1d1f22'; c.fillRect(32, 40, 32, 7); c.fillRect(40, 58, 16, 4); }
        else { c.beginPath(); c.ellipse(48, 52, 28, 32, 0, 0, 7); c.fillStyle = '#9a7a52'; c.fill(); ol(c); c.beginPath(); c.ellipse(48, 58, 16, 18, 0, 0, 7); c.fillStyle = '#3a2a1a'; c.fill(); }
        break;
      default: c.beginPath(); c.arc(48, 48, 26, 0, 7); c.fillStyle = '#777'; c.fill(); ol(c); c.fillStyle = '#fff'; c.font = 'bold 20px sans-serif'; c.textAlign = 'center'; c.fillText((it.n || id).slice(0, 2), 48, 55);
    }
  }

  // ---------- terrain ----------
  var GTEX = { 0: 'g_water', 1: 'g_water', 2: 'g_dirt', 3: 'g_grass', 4: 'g_green', 5: 'g_stone', 6: 'g_asphalt', 7: 'g_orange' };
  var GCOL = { 0: '#1f6aa8', 1: '#3d93cf', 2: '#e3c88c', 3: '#43a64e', 4: '#2f8a44', 5: '#9fb3b6', 6: '#4a4a4a', 7: '#d9824a' };
  var EDGE = { 0: '#164f80', 1: '#2a73a8', 2: '#b7955a', 3: '#2c7a36', 4: '#20683a', 5: '#7a8c90', 6: '#2e2e2e', 7: '#a85a2a' };
  var chunkCv = {}, CS = 0.5;
  // Smooth, rounded ground: each ground level is painted as overlapping circles over the levels below it,
  // with a darker outline ring, so coasts and forest edges come out organic instead of square.
  var LEVELS = [
    { min: 1, col: '#3b8fcc', edge: '#2d77ad', test: function (g) { return g >= 1 && g <= 5; } },
    { min: 2, col: '#e6cd92', edge: '#c9a964', test: function (g) { return g >= 2 && g <= 5; } },
    { min: 3, col: '#49ab52', edge: '#2f8a3a', test: function (g) { return g >= 3 && g <= 5; } },
    { min: 4, col: '#33914a', edge: '#257338', test: function (g) { return g === 4; } },
    { min: 5, col: '#a3b5b7', edge: '#7c9093', test: function (g) { return g === 5; } }
  ];
  R.terrainChunk = function (map, cx, cy) {
    var key = cx * 64 + cy; if (chunkCv[key]) return chunkCv[key];
    var n = SF.CHUNK, px = n * T * CS, cv = document.createElement('canvas'); cv.width = cv.height = px; var c = cv.getContext('2d');
    var ts = T * CS, r = ts * 0.74;
    c.fillStyle = '#1f68a8'; c.fillRect(0, 0, px, px);
    var circ = function (tx, ty, rad) { var x = (tx + 0.5) * ts, y = (ty + 0.5) * ts; c.moveTo(x + rad, y); c.arc(x, y, rad, 0, 6.2832); };
    LEVELS.forEach(function (L) {
      var on = [];
      for (var ty = -2; ty < n + 2; ty++) for (var tx = -2; tx < n + 2; tx++) { var g = SF.ground(map, cx * n + tx, cy * n + ty); if (L.test(g)) on.push(tx, ty); }
      if (!on.length) return;
      c.beginPath(); for (var i = 0; i < on.length; i += 2) circ(on[i], on[i + 1], r + ts * 0.09); c.fillStyle = L.edge; c.fill();
      c.beginPath(); for (i = 0; i < on.length; i += 2) circ(on[i], on[i + 1], r); c.fillStyle = L.col; c.fill();
    });
    // monuments: crisp squares of asphalt / concrete
    for (var ty2 = 0; ty2 < n; ty2++) for (var tx2 = 0; tx2 < n; tx2++) {
      var gx = cx * n + tx2, gy = cy * n + ty2, g2 = SF.ground(map, gx, gy);
      if (g2 === 6) { c.fillStyle = '#55585b'; c.fillRect(tx2 * ts, ty2 * ts, ts + 0.5, ts + 0.5); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(tx2 * ts, ty2 * ts, ts, 1); c.fillRect(tx2 * ts, ty2 * ts, 1, ts); if (hash(gx, gy) < 0.25) { c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(tx2 * ts + 4, ty2 * ts + 6, ts * 0.5, ts * 0.3); } }
      else if (g2 === 7) { var im = IMG.g_orange; if (im && im.naturalWidth) c.drawImage(im, tx2 * ts, ty2 * ts, ts + 0.5, ts + 0.5); else { c.fillStyle = '#d9824a'; c.fillRect(tx2 * ts, ty2 * ts, ts, ts); } }
    }
    // little details: grass blades, sand speckles, pebbles, ripples in shallow water
    for (ty2 = 0; ty2 < n; ty2++) for (tx2 = 0; tx2 < n; tx2++) {
      gx = cx * n + tx2; gy = cy * n + ty2; g2 = SF.ground(map, gx, gy);
      var h = hash(gx, gy), bx = tx2 * ts, by = ty2 * ts;
      if (g2 === 3 || g2 === 4) {
        c.fillStyle = g2 === 3 ? 'rgba(30,110,45,.55)' : 'rgba(20,85,35,.55)';
        for (var k = 0; k < 3; k++) { if (hash(gx * 3 + k, gy) > 0.55) continue; var x = bx + hash(gx, gy * 3 + k) * ts, y = by + hash(gy + k, gx) * ts; c.beginPath(); c.moveTo(x - 3, y + 3); c.lineTo(x - 1, y - 3); c.lineTo(x, y + 3); c.moveTo(x, y + 3); c.lineTo(x + 2, y - 4); c.lineTo(x + 3, y + 3); c.fill(); }
        if (h < 0.05) { c.fillStyle = ['#f4d35e', '#ffffff', '#e9724c'][Math.floor(hash(gy, gx) * 3)]; c.beginPath(); c.arc(bx + h * 400 % ts, by + hash(gx + 1, gy) * ts, 1.8, 0, 7); c.fill(); }
      } else if (g2 === 2) {
        c.fillStyle = 'rgba(170,135,80,.45)'; for (k = 0; k < 4; k++) { c.fillRect(bx + hash(gx + k, gy * 2) * ts, by + hash(gx * 2, gy + k) * ts, 1.6, 1.6); }
        if (h < 0.06) { var pi = IMG['dec_p' + Math.floor(hash(gy, gx) * 2)]; if (pi && pi.naturalWidth) c.drawImage(pi, bx, by, ts * 0.6, ts * 0.6); }
      } else if (g2 === 5) {
        c.fillStyle = 'rgba(90,105,108,.45)'; for (k = 0; k < 3; k++) { var rx = bx + hash(gx + k, gy * 5) * ts, ry = by + hash(gx * 5, gy + k) * ts; c.beginPath(); c.ellipse(rx, ry, 3, 2, h * 3, 0, 7); c.fill(); }
      } else if (g2 === 6 && h < 0.08) { var oi = IMG[h < 0.04 ? 'oil1' : 'debris_metal']; if (oi && oi.naturalWidth) c.drawImage(oi, bx, by, ts, ts); }
    }
    chunkCv[key] = cv; return cv;
  };
  R.dropTerrain = function () { chunkCv = {}; };
  R.drawTerrain = function (c, map, cam, t) {
    var C = SF.CHUNK * T, x0 = Math.max(0, Math.floor(cam.x0 / C)), y0 = Math.max(0, Math.floor(cam.y0 / C)), x1 = Math.floor(cam.x1 / C), y1 = Math.floor(cam.y1 / C);
    var maxC = Math.ceil(SF.MAP / SF.CHUNK) - 1;
    c.fillStyle = '#1a5d97'; c.fillRect(cam.x0 - 10, cam.y0 - 10, cam.x1 - cam.x0 + 20, cam.y1 - cam.y0 + 20);
    for (var cy = y0; cy <= Math.min(y1, maxC); cy++) for (var cx = x0; cx <= Math.min(x1, maxC); cx++) c.drawImage(R.terrainChunk(map, cx, cy), cx * C, cy * C, C + 1, C + 1);
    // moving water glints
    c.save(); c.globalAlpha = 0.18; c.strokeStyle = '#bfe6ff'; c.lineWidth = 2;
    var tx0 = Math.floor(cam.x0 / T), ty0 = Math.floor(cam.y0 / T), tx1 = Math.ceil(cam.x1 / T), ty1 = Math.ceil(cam.y1 / T);
    for (var ty = ty0; ty <= ty1; ty += 1) for (var tx = tx0; tx <= tx1; tx += 1) {
      var g = SF.ground(map, tx, ty); if (g > 1) continue; var h = hash(tx, ty); if (h > 0.35) continue;
      var ph = (t * 0.6 + h * 10) % 4; if (ph > 1.6) continue;
      var x = tx * T + h * 40, y = ty * T + hash(ty, tx) * 50, w = 16 + ph * 10;
      c.globalAlpha = 0.22 * Math.sin(ph / 1.6 * Math.PI);
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 4, x + w, y); c.stroke();
    }
    c.restore();
  };

  // ---------- buildings ----------
  var TIERC = {
    twig: { edge: '#b88b55', core: 'rgba(120,85,45,.25)' }, wood: { edge: '#c8873f', core: '#5a4334' }, stone: { edge: '#a9c3c7', core: '#4a4f53' },
    metal: { edge: '#e07428', core: '#42403f' }, armored: { edge: '#8d9aa6', core: '#2b3036' }
  };
  var FLOOR = { twig: 'floor_wood3', wood: 'floor_wood', stone: 'floor_stone', metal: 'floor_stone', armored: 'floor_stone' };
  R.drawFoundation = function (c, b, has, ceil) {
    var x = b.x * T, y = b.y * T, tier = SF.TIERS[b.f[0]], im = IMG[FLOOR[tier]];
    c.save();
    if (ceil) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 7, y + 10, T, T); }
    if (tier === 'twig') c.globalAlpha = 0.75;
    if (im && im.naturalWidth) c.drawImage(im, x, y, T + 0.5, T + 0.5);
    if (tier === 'metal') { c.fillStyle = 'rgba(224,116,40,.35)'; c.fillRect(x, y, T, T); }
    if (tier === 'armored') { c.fillStyle = 'rgba(30,36,42,.55)'; c.fillRect(x, y, T, T); }
    if (tier === 'twig') { c.strokeStyle = '#8a6438'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + T - 4, y + T - 4); c.moveTo(x + T - 4, y + 4); c.lineTo(x + 4, y + T - 4); c.stroke(); }
    c.globalAlpha = 1;
    // outline the edge of the base
    c.fillStyle = 'rgba(20,18,16,.55)';
    if (!has(b.x, b.y - 1)) c.fillRect(x, y, T, 3); if (!has(b.x, b.y + 1)) c.fillRect(x, y + T - 3, T, 3);
    if (!has(b.x - 1, b.y)) c.fillRect(x, y, 3, T); if (!has(b.x + 1, b.y)) c.fillRect(x + T - 3, y, 3, T);
    if (b.f[1] < SF.TIER[tier].hp * 0.5) cracks(c, x, y, b.x * 7 + b.y, 1 - b.f[1] / SF.TIER[tier].hp);
    c.restore();
  };
  function cracks(c, x, y, seed, amt) {
    c.save(); c.strokeStyle = 'rgba(15,12,10,' + (0.35 + amt * 0.4) + ')'; c.lineWidth = 1.6;
    var n = 2 + Math.floor(amt * 4);
    for (var i = 0; i < n; i++) { var sx = x + 10 + hash(seed, i) * (T - 20), sy = y + 10 + hash(i, seed) * (T - 20); c.beginPath(); c.moveTo(sx, sy); for (var j = 0; j < 3; j++) { sx += (hash(seed + j, i * 3) - 0.5) * 22; sy += (hash(i * 3, seed + j) - 0.5) * 22; c.lineTo(sx, sy); } c.stroke(); }
    c.restore();
  }
  // structure: wall / doorway / window. wallN(tx,ty) says whether a neighbour joins up.
  R.drawStructure = function (c, b, wallN, t) {
    var x = b.x * T, y = b.y * T, kind = b.s[0], tier = SF.TIERS[b.s[1]], C = TIERC[tier], E = 9;
    var n = { u: wallN(b.x, b.y - 1), d: wallN(b.x, b.y + 1), l: wallN(b.x - 1, b.y), r: wallN(b.x + 1, b.y) };
    c.save();
    // drop shadow
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + 4, y + 6, T, T);
    if (tier === 'twig') {
      c.strokeStyle = C.edge; c.lineWidth = 5; c.lineCap = 'round';
      if (kind !== 'doorway') { c.beginPath(); c.moveTo(x + 6, y + 6); c.lineTo(x + T - 6, y + T - 6); c.moveTo(x + T - 6, y + 6); c.lineTo(x + 6, y + T - 6); c.stroke(); }
      c.strokeStyle = '#7a5a32'; c.lineWidth = 4; c.strokeRect(x + 4, y + 4, T - 8, T - 8);
    } else if (kind === 'stairs') {
      c.fillStyle = '#2b2622'; c.fillRect(x + 4, y + 4, T - 8, T - 8);
      for (var st = 0; st < 5; st++) { var sh = 0.55 + st * 0.09; c.fillStyle = 'rgb(' + Math.round(150 * sh + 40) + ',' + Math.round(110 * sh + 30) + ',' + Math.round(70 * sh + 20) + ')'; c.fillRect(x + 8, y + 8 + st * 10, T - 16, 8); }
      c.strokeStyle = C.edge; c.lineWidth = 3; c.strokeRect(x + 4, y + 4, T - 8, T - 8);
      c.fillStyle = '#fff'; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(x + T / 2, y + 12); c.lineTo(x + T / 2 + 7, y + 22); c.lineTo(x + T / 2 - 7, y + 22); c.fill(); c.globalAlpha = 1;
    } else if (kind === 'low') {
      c.fillStyle = C.edge; c.fillRect(x + 6, y + 20, T - 12, T - 40); c.fillStyle = C.core; c.fillRect(x + 11, y + 25, T - 22, T - 50);
      if (n.u || n.d) { /* vertical run */ }
    } else if (kind === 'doorway') {
      // two posts; the gap runs along whichever axis isn't joined to walls
      var horiz = n.l || n.r || !(n.u || n.d);
      c.fillStyle = C.edge;
      if (horiz) { c.fillRect(x, y + 14, 14, T - 28); c.fillRect(x + T - 14, y + 14, 14, T - 28); c.fillStyle = C.core; c.fillRect(x + 4, y + 18, 6, T - 36); c.fillRect(x + T - 10, y + 18, 6, T - 36); }
      else { c.fillRect(x + 14, y, T - 28, 14); c.fillRect(x + 14, y + T - 14, T - 28, 14); c.fillStyle = C.core; c.fillRect(x + 18, y + 4, T - 36, 6); c.fillRect(x + 18, y + T - 10, T - 36, 6); }
      b._horiz = horiz;
    } else {
      c.fillStyle = C.edge; c.fillRect(x, y, T, T);
      c.fillStyle = C.core;
      var ix = x + (n.l ? 0 : E), iy = y + (n.u ? 0 : E), iw = T - (n.l ? 0 : E) - (n.r ? 0 : E), ih = T - (n.u ? 0 : E) - (n.d ? 0 : E);
      c.fillRect(ix, iy, iw, ih);
      // studs and texture per tier
      c.fillStyle = C.edge;
      if (tier === 'wood') { c.globalAlpha = 0.35; for (var k = 0; k < 4; k++) c.fillRect(ix, iy + 6 + k * 13, iw, 2); c.globalAlpha = 1; }
      if (tier === 'stone') { c.globalAlpha = 0.25; c.fillRect(x + 20, y + 20, 10, 8); c.fillRect(x + 36, y + 34, 12, 8); c.globalAlpha = 1; }
      if (tier === 'metal') { c.fillStyle = '#ffa060'; [[14, 14], [T - 18, 14], [14, T - 18], [T - 18, T - 18]].forEach(function (p) { c.beginPath(); c.arc(x + p[0] + 2, y + p[1] + 2, 2.5, 0, 7); c.fill(); }); }
      if (tier === 'armored') { c.fillStyle = '#e8c838'; c.globalAlpha = 0.65; for (var s = -T; s < T; s += 16) { c.beginPath(); c.moveTo(x + s + 20, y + 22); c.lineTo(x + s + 28, y + 22); c.lineTo(x + s + 16, y + 42); c.lineTo(x + s + 8, y + 42); c.fill(); } c.globalAlpha = 1; }
      if (kind === 'window') {
        var hz = n.l || n.r || !(n.u || n.d);
        c.fillStyle = '#9fd8f0'; c.globalAlpha = 0.85;
        if (hz) c.fillRect(x + 8, y + T / 2 - 4, T - 16, 8); else c.fillRect(x + T / 2 - 4, y + 8, 8, T - 16);
        c.globalAlpha = 1; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; c.beginPath(); if (hz) { c.moveTo(x + 12, y + T / 2 - 2); c.lineTo(x + 26, y + T / 2 - 2); } else { c.moveTo(x + T / 2 - 2, y + 12); c.lineTo(x + T / 2 - 2, y + 26); } c.stroke();
      }
    }
    var hpFrac = b.s[2] / SF.TIER[tier].hp; if (hpFrac < 0.6 && tier !== 'twig') cracks(c, x, y, b.x * 13 + b.y, 1 - hpFrac);
    c.restore();
  };
  var DOORC = { wood: ['#b47a40', '#7a5028'], metal: ['#d26a2a', '#8a3e12'], garage: ['#98a1a8', '#5d666d'], armored: ['#56616c', '#2e353c'], electric: ['#4f86c6', '#24476e'] };
  R.drawDoor = function (c, b, t) {
    var x = b.x * T, y = b.y * T, d = b.d, col = DOORC[d[0]], horiz = b._horiz !== false, open = d[2];
    c.save();
    if (horiz) {
      if (!open) { c.fillStyle = col[1]; c.fillRect(x + 12, y + T / 2 - 9, T - 24, 18); c.fillStyle = col[0]; c.fillRect(x + 14, y + T / 2 - 7, T - 28, 14); }
      else { c.fillStyle = col[1]; c.fillRect(x + 12, y + 14, 14, T - 28); c.fillStyle = col[0]; c.fillRect(x + 14, y + 16, 10, T - 32); }
    } else {
      if (!open) { c.fillStyle = col[1]; c.fillRect(x + T / 2 - 9, y + 12, 18, T - 24); c.fillStyle = col[0]; c.fillRect(x + T / 2 - 7, y + 14, 14, T - 28); }
      else { c.fillStyle = col[1]; c.fillRect(x + 14, y + 12, T - 28, 14); c.fillStyle = col[0]; c.fillRect(x + 16, y + 14, T - 32, 10); }
    }
    if (d[0] === 'garage' && !open) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.5; for (var k = 0; k < 5; k++) { c.beginPath(); if (horiz) { c.moveTo(x + 16 + k * 7, y + T / 2 - 6); c.lineTo(x + 16 + k * 7, y + T / 2 + 6); } else { c.moveTo(x + T / 2 - 6, y + 16 + k * 7); c.lineTo(x + T / 2 + 6, y + 16 + k * 7); } c.stroke(); } }
    if (d[3]) { // code lock light
      var lx = horiz ? x + T / 2 + 8 : x + T / 2, ly = horiz ? y + T / 2 : y + T / 2 + 8;
      if (open) { lx = horiz ? x + 19 : x + T / 2; ly = horiz ? y + T / 2 : y + 19; }
      c.fillStyle = '#1d1f22'; c.fillRect(lx - 5, ly - 5, 10, 10); c.fillStyle = open ? '#7ce06a' : '#ff4b3a'; c.beginPath(); c.arc(lx, ly, 2.6, 0, 7); c.fill();
    }
    if (d[0] === 'electric') { var ex = horiz ? x + 8 : x + T / 2, ey = horiz ? y + T / 2 : y + 8; c.fillStyle = '#1d1f22'; c.beginPath(); c.arc(ex, ey, 5, 0, 7); c.fill(); c.fillStyle = d[4] ? '#7ce06a' : '#555'; if (d[4]) { c.shadowColor = '#7ce06a'; c.shadowBlur = 8; } c.beginPath(); c.arc(ex, ey, 3, 0, 7); c.fill(); c.shadowBlur = 0; }
    if (d[1] < SF.DOOR[d[0]].hp * 0.5) cracks(c, x + 10, y + 10, b.x + b.y * 3, 0.6);
    c.restore();
  };

  R.drawRoof = function (c, cells, t, tierOf) {
    c.save();
    cells.forEach(function (b) {
      var x = b.x * T, y = b.y * T;
      c.fillStyle = '#3c3a38'; c.fillRect(x - 0.5, y - 0.5, T + 1, T + 1);
      c.fillStyle = 'rgba(255,255,255,.05)'; for (var k = 0; k < 4; k++) c.fillRect(x, y + k * 16 + 2, T, 7);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x, y + T - 3, T, 3);
    });
    c.restore();
  };
  // ---------- deployables & nodes ----------
  R.drawDep = function (c, d, t, light) {
    var x = d.x, y = d.y;
    c.save();
    switch (d.t) {
      case 'box': shadow(c, x, y + 4, 22); draw(c, IMG.crate, x, y, 46, 46, (d.id % 7) * 0.05); break;
      case 'large_box': shadow(c, x, y + 4, 28); draw(c, IMG.crate_big, x, y, 60, 60); break;
      case 'stash': draw(c, IMG.ic_backpack, x, y, 38, 38, 0.2); break;
      case '_lock': break;
      case 'turret': {
        shadow(c, x, y + 5, 22); c.translate(x, y);
        c.fillStyle = '#3d444b'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#1f2327'; c.stroke();
        c.rotate(d.aim != null ? d.aim : d.r || 0);
        rr(c, -10, -9, 22, 18, 4); c.fillStyle = '#6b7680'; c.fill(); c.stroke();
        c.fillStyle = '#23272b'; c.fillRect(10, -3, 22, 6); c.fillStyle = d.on ? '#ff3b30' : '#555'; c.beginPath(); c.arc(0, 0, 3.2, 0, 7); c.fill();
        break; }
      case 'gtrap': shadow(c, x, y + 4, 16); c.translate(x, y); c.rotate(d.r || 0); rr(c, -14, -12, 22, 24, 4); c.fillStyle = '#8a6a44'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#3a2a1a'; c.stroke(); c.fillStyle = '#2b2f33'; c.fillRect(6, -7, 16, 5); c.fillRect(6, 2, 16, 5); break;
      case 'mine': c.translate(x, y); c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fillStyle = 'rgba(70,74,70,.9)'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#2a2d2a'; c.stroke(); c.fillStyle = Math.sin(t * 5 + d.id) > 0.6 ? '#ff3b30' : '#6a1a14'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); break;
      case 'tc': shadow(c, x, y + 4, 22); c.translate(x, y); rr(c, -20, -24, 40, 48, 4); c.fillStyle = '#9c6a3a'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#4a3018'; c.stroke(); c.fillStyle = '#6b4523'; c.fillRect(-15, -19, 30, 17); c.fillRect(-15, 2, 30, 17); c.fillStyle = '#7ce06a'; c.beginPath(); c.arc(0, -10, 3.5, 0, 7); c.fill(); break;
      case 'furnace': shadow(c, x, y + 4, 24); c.translate(x, y); c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fillStyle = '#8c9196'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#4a4e52'; c.stroke(); c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fillStyle = '#222'; c.fill();
        if (d.on) { var f = 0.7 + Math.sin(t * 13 + d.id) * 0.15; c.beginPath(); c.arc(0, 0, 10 * f, 0, 7); c.fillStyle = '#ff8a2a'; c.fill(); c.beginPath(); c.arc(0, 0, 5 * f, 0, 7); c.fillStyle = '#ffe08a'; c.fill(); } break;
      case 'campfire': c.translate(x, y); for (var a = 0; a < 8; a++) { c.beginPath(); c.arc(Math.cos(a * 0.785) * 18, Math.sin(a * 0.785) * 18, 5.5, 0, 7); c.fillStyle = '#8f979c'; c.fill(); }
        [0.5, -0.5].forEach(function (r) { c.save(); c.rotate(r); c.fillStyle = '#7a4f26'; c.fillRect(-14, -3.5, 28, 7); c.restore(); });
        if (d.on) { for (var k = 0; k < 3; k++) { var ph = (t * 3 + k / 3) % 1; c.beginPath(); c.arc(Math.sin(t * 9 + k) * 3, -ph * 14, (1 - ph) * 9 + 2, 0, 7); c.fillStyle = 'rgba(255,' + Math.round(150 + ph * 90) + ',60,' + (1 - ph) + ')'; c.fill(); } } break;
      case 'wb1': case 'wb2': case 'wb3': shadow(c, x, y + 5, 30); c.translate(x, y); rr(c, -32, -18, 64, 36, 4); c.fillStyle = d.t === 'wb1' ? '#a87a46' : d.t === 'wb2' ? '#7c8a96' : '#4f5c68'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a2420'; c.stroke();
        draw(c, IMG.ic_sledge, -14, -2, 22, 22, 0.6); draw(c, IMG.ic_pick, 12, 0, 22, 22, -0.4); c.fillStyle = '#ffd27f'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.fillText('T' + d.t.slice(2), 22, -6); break;
      case 'bag': c.translate(x, y); c.rotate((d.id % 4) * 0.4); rr(c, -14, -24, 28, 48, 10); c.fillStyle = '#3f7fbf'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#1e3f60'; c.stroke(); rr(c, -10, -20, 20, 11, 5); c.fillStyle = '#e8e2d4'; c.fill(); break;
      case 'solar': shadow(c, x, y + 6, 28); c.translate(x, y); c.rotate(d.r || 0); rr(c, -26, -20, 52, 40, 3); c.fillStyle = '#1e3a5f'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#9aa3aa'; c.stroke(); c.strokeStyle = 'rgba(150,200,255,.5)'; c.lineWidth = 1; for (var sx2 = -17; sx2 < 26; sx2 += 13) { c.beginPath(); c.moveTo(sx2, -20); c.lineTo(sx2, 20); c.stroke(); } c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke(); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(-20, -16); c.lineTo(-6, -16); c.lineTo(-14, 16); c.lineTo(-24, 16); c.fill(); break;
      case 'battery': shadow(c, x, y + 5, 20); c.translate(x, y); rr(c, -16, -20, 32, 40, 4); c.fillStyle = '#2b2f33'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#111'; c.stroke(); c.fillStyle = '#e8c838'; c.fillRect(-6, -25, 12, 6); c.fillStyle = '#111'; c.fillRect(-11, -13, 22, 28); var chp = Math.max(0, Math.min(100, d.ch || 0)); c.fillStyle = chp > 50 ? '#7ce06a' : chp > 15 ? '#ffd27f' : '#ff5a4f'; c.fillRect(-9, 13 - 24 * chp / 100, 18, 24 * chp / 100); break;
      case 'lamp': c.translate(x, y); if (d.on) { var gl = c.createRadialGradient(0, 0, 2, 0, 0, 40); gl.addColorStop(0, 'rgba(255,240,190,.9)'); gl.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fillStyle = d.on ? '#fff6d0' : '#8a8f94'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2b2f33'; c.stroke(); break;
      case 'shop': case 'vend': shadow(c, x, y + 5, 26); c.translate(x, y); rr(c, -22, -26, 44, 52, 5); c.fillStyle = d.t === 'shop' ? '#2e6db4' : '#7c3aa8'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1d1f22'; c.stroke();
        rr(c, -16, -20, 32, 24, 3); c.fillStyle = 'rgba(200,230,255,.85)'; c.fill(); c.fillStyle = '#ffd27f'; for (var vk = 0; vk < 3; vk++) c.fillRect(-12 + vk * 9, -14, 6, 12); c.fillStyle = '#1d1f22'; c.fillRect(-14, 10, 28, 8); c.fillStyle = '#7bd36a'; c.fillRect(10, 8, 5, 5);
        if (d.t === 'shop') { c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.textAlign = 'center'; c.fillText('SHOP', 0, 40); } break;
      case 'recycler': shadow(c, x, y + 6, 34); c.translate(x, y); rr(c, -32, -28, 64, 56, 6); c.fillStyle = '#4f6a5a'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#26332b'; c.stroke(); c.fillStyle = '#26332b'; c.fillRect(-22, -18, 44, 18);
        c.strokeStyle = d.on ? '#9dff7a' : '#7bd36a'; c.lineWidth = 3; c.save(); if (d.on) c.rotate(t * 3); for (var q = 0; q < 3; q++) { c.rotate(2.094); c.beginPath(); c.arc(0, 12, 7, 0.3, 2.4); c.stroke(); } c.restore(); break;
    }
    c.restore();
    if (d.lk) { c.fillStyle = '#1d1f22'; c.fillRect(d.x + 8, d.y - 4, 10, 10); c.fillStyle = d.lk === 1 ? '#ff4b3a' : '#ffd27f'; c.beginPath(); c.arc(d.x + 13, d.y + 1, 2.6, 0, 7); c.fill(); }
  };
  function shadow(c, x, y, r) { c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(x, y, r, r * 0.55, 0, 0, 7); c.fill(); }
  R.shadow = shadow;
  R.drawNodeLow = function (c, n, t) {
    var x = n.x, y = n.y, s;
    switch (n.k) {
      case 'tree': c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x + 10, y + 10, 50, 34, 0.3, 0, 7); c.fill(); c.fillStyle = '#6b4523'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#3d2712'; c.stroke(); break;
      case 'stone': case 'metal': case 'sulfur': s = 46 + 22 * Math.max(0.3, n.s); shadow(c, x + 3, y + 8, s * 0.42); draw(c, IMG['rock' + (1 + n.v % 3) + (n.k === 'stone' ? '' : '_' + n.k)], x, y, s, s, (n.id % 9) * 0.6); break;
      case 'hemp': draw(c, IMG.plant, x, y, 46, 46, (n.id % 5) * 1.2); break;
      case 'mushroom': for (var mk = 0; mk < 3; mk++) { var mx = x + (hash(n.id, mk) - 0.5) * 18, my = y + (hash(mk, n.id) - 0.5) * 18; c.fillStyle = '#efe6d2'; c.fillRect(mx - 2, my, 4, 6); c.beginPath(); c.arc(mx, my, 6, Math.PI, 0); c.fillStyle = '#c0392b'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#5a1a12'; c.stroke(); c.fillStyle = '#fff'; c.fillRect(mx - 3, my - 4, 2, 2); c.fillRect(mx + 1, my - 3, 2, 2); } break;
      case 'berry': draw(c, IMG.tree, x, y, 40, 40, n.id * 0.7); c.fillStyle = '#d0263f'; for (var k = 0; k < 6; k++) { c.beginPath(); c.arc(x + (hash(n.id, k) - 0.5) * 24, y + (hash(k, n.id) - 0.5) * 24, 3.4, 0, 7); c.fill(); } break;
      case 'barrel': shadow(c, x + 2, y + 6, 16); draw(c, IMG[n.v % 2 ? 'barrel_o' : 'barrel_g'], x, y, 38, 38); if (n.s < 1) { c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - 15, y - 26, 30, 4); c.fillStyle = '#ffd27f'; c.fillRect(x - 15, y - 26, 30 * n.s, 4); } break;
      case 'crate': shadow(c, x + 2, y + 6, 22); draw(c, IMG.crate, x, y, 48, 48, (n.id % 6) * 0.25); break;
      case 'airdrop': case 'helicrate': {
        var born = (window.SFG && SFG.dropAnim && SFG.dropAnim[Math.round(x) + ',' + Math.round(y)]) || 0, fall = born ? Math.max(0, 1 - (performance.now() - born) / 5000) : 0;
        var cy = y - fall * 220;
        if (n.k === 'airdrop' && !fall) { for (var sm = 0; sm < 3; sm++) { var ph = (t * 0.6 + sm / 3) % 1; c.fillStyle = 'rgba(220,40,40,' + (0.35 * (1 - ph)) + ')'; c.beginPath(); c.arc(x + 14 + ph * 30, y - 10 - ph * 70, 10 + ph * 22, 0, 7); c.fill(); } }
        shadow(c, x + 2, y + 6, 28 * (1 - fall * 0.6));
        if (fall) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 22, cy - 40); c.lineTo(x - 12, cy - 10); c.moveTo(x + 22, cy - 40); c.lineTo(x + 12, cy - 10); c.stroke(); c.beginPath(); c.ellipse(x, cy - 46, 44, 18, 0, Math.PI, 0); c.fillStyle = '#e8e2d4'; c.fill(); c.fillStyle = '#d9443a'; c.beginPath(); c.ellipse(x, cy - 46, 15, 18, 0, Math.PI, 0); c.fill(); }
        rr(c, x - 26, cy - 22, 52, 44, 4); c.fillStyle = n.k === 'airdrop' ? '#3f6fb4' : '#4b5a3c'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1d2a3c'; c.stroke();
        c.fillStyle = n.k === 'airdrop' ? '#e8e2d4' : '#e8c838'; c.fillRect(x - 26, cy - 4, 52, 8); c.fillRect(x - 4, cy - 22, 8, 44);
        break; }
      case 'elite': shadow(c, x + 2, y + 6, 28); rr(c, x - 28, y - 22, 56, 44, 4); c.fillStyle = '#2f3a2c'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#141a12'; c.stroke(); c.fillStyle = '#e8c838'; c.fillRect(x - 28, y - 4, 56, 8); c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(x + 18, y - 12, 4, 0, 7); c.fill(); c.fillStyle = '#e8c838'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('ELITE', x - 6, y + 17); break;
      case 'military': shadow(c, x + 2, y + 6, 26); c.save(); draw(c, IMG.crate_big, x, y, 54, 54); c.globalCompositeOperation = 'source-atop'; c.restore(); c.fillStyle = 'rgba(60,90,50,.55)'; c.fillRect(x - 24, y - 24, 48, 48); c.fillStyle = '#e8c838'; c.fillRect(x - 24, y - 4, 48, 8); break;
    }
  };
  R.drawNodeHigh = function (c, n, t, fade) {
    if (n.k !== 'tree') return;
    var big = n.v % 4 !== 3, im = IMG[n.v === 2 ? 'tree_big_o' : big ? 'tree_big' : 'tree'], s = big ? 150 : 110;
    s *= 0.85 + hash(n.id, 1) * 0.3;
    var sway = Math.sin(t * 0.8 + n.id) * 0.03;
    c.save(); if (fade) c.globalAlpha = 0.45; draw(c, im, n.x, n.y - 6, s, s, hash(n.id, 2) * 6 + sway); c.restore();
  };

  // ---------- aircraft ----------
  R.drawCargo = function (c, sh, t) {
    var L = SF.DECK.hx, Wd = SF.DECK.hy;
    c.save(); c.translate(sh.x, sh.y); c.rotate(sh.a);
    // wake
    c.fillStyle = 'rgba(255,255,255,.22)'; for (var w = 0; w < 4; w++) { var ph = (t * 0.4 + w / 4) % 1; c.beginPath(); c.ellipse(-L - 20 - ph * 120, 0, 20 + ph * 60, Wd + ph * 50, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(L + 70 + 14, 12); c.lineTo(L + 14, Wd + 22); c.lineTo(-L - 6, Wd + 22); c.lineTo(-L - 6, -Wd + 22); c.lineTo(L + 14, -Wd + 22); c.closePath(); c.fill();
    // hull
    c.beginPath(); c.moveTo(L + 70, 0); c.lineTo(L, Wd + 10); c.lineTo(-L - 20, Wd + 10); c.lineTo(-L - 20, -Wd - 10); c.lineTo(L, -Wd - 10); c.closePath(); c.fillStyle = '#7a2a22'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#3a1410'; c.stroke();
    c.fillStyle = '#5b6168'; c.fillRect(-L, -Wd, 2 * L, 2 * Wd); c.strokeStyle = '#3d4248'; c.lineWidth = 2; c.strokeRect(-L, -Wd, 2 * L, 2 * Wd);
    c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1; for (var px = -L + 40; px < L; px += 40) { c.beginPath(); c.moveTo(px, -Wd); c.lineTo(px, Wd); c.stroke(); }
    // containers (decoration) and the bridge at the back
    var cols = ['#2e6db4', '#c0392b', '#e8a628', '#2f8f5b', '#8e44ad'];
    [[-150, -62], [-150, 62], [-60, 0], [120, -62], [120, 62]].forEach(function (k, i) { c.fillStyle = cols[i]; c.fillRect(k[0] - 34, k[1] - 14, 68, 28); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.strokeRect(k[0] - 34, k[1] - 14, 68, 28); for (var r2 = -26; r2 < 34; r2 += 8) { c.beginPath(); c.moveTo(k[0] + r2, k[1] - 14); c.lineTo(k[0] + r2, k[1] + 14); c.stroke(); } });
    c.fillStyle = '#e8e2d4'; c.fillRect(-L + 6, -46, 40, 92); c.strokeStyle = '#6b6355'; c.lineWidth = 3; c.strokeRect(-L + 6, -46, 40, 92); c.fillStyle = '#2b3a46'; c.fillRect(-L + 36, -40, 8, 80);
    // locked crates
    var cr = [[-200, -40], [-200, 40], [40, -45], [40, 45], [200, 0]];
    cr.forEach(function (k, i) { var full = (sh.crates || '').charAt(i) === '1'; c.fillStyle = full ? '#2f3a2c' : '#4a4f46'; rr(c, k[0] - 22, k[1] - 16, 44, 32, 3); c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#141a12'; c.stroke(); c.fillStyle = full ? '#e8c838' : '#777'; c.fillRect(k[0] - 22, k[1] - 3, 44, 6); });
    c.restore();
  };
  R.drawVehicle = function (c, v, t, driver) {
    var x = v[1], y = v[2], a = v[3];
    if (v[0] === 'horse') {
      var mv = !!v[6], ph = t * (mv ? 9 : 1.2);
      shadow(c, x, y + 4, 38);
      c.save(); c.translate(x, y); c.rotate(a); c.scale(1.5, 1.5);
      c.strokeStyle = '#3d2a1a'; c.lineWidth = 6; c.lineCap = 'round';
      [[14, -10, 0], [14, 10, Math.PI], [-16, -10, Math.PI], [-16, 10, 0]].forEach(function (lg) { var sw = mv ? Math.sin(ph + lg[2]) * 7 : 0; c.beginPath(); c.moveTo(lg[0], lg[1]); c.lineTo(lg[0] + sw + (lg[1] < 0 ? 0 : 0), lg[1] * 1.55); c.stroke(); });
      c.beginPath(); c.ellipse(0, 0, 28, 13, 0, 0, 7); c.fillStyle = '#8a5a34'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#3d2a1a'; c.stroke();
      c.beginPath(); c.ellipse(32, 0, 13, 7, 0, 0, 7); c.fillStyle = '#7a4e2c'; c.fill(); c.stroke();
      c.fillStyle = '#2b1c10'; c.fillRect(14, -3, 14, 6); c.beginPath(); c.moveTo(-28, 0); c.quadraticCurveTo(-40, Math.sin(ph * 0.5) * 6, -44, 2); c.lineWidth = 5; c.strokeStyle = '#2b1c10'; c.stroke();
      c.fillStyle = '#5a3a20'; c.beginPath(); c.ellipse(-2, 0, 9, 11, 0, 0, 7); c.fill();
      c.restore();
      if (driver) R.drawAvatar(c, { x: x, y: y - 4, aim: a, look: driver.look, id: v[6], walk: 0, nick: '' }, t);
      if (v[4] < 100) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 26, y - 64, 52, 5); c.fillStyle = '#7bd36a'; c.fillRect(x - 26, y - 64, v[4] * 0.52, 5); }
      return;
    }
    if (v[0] === 'bradley') {
      shadow(c, x + 6, y + 10, 52);
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = '#2a2f24'; c.fillRect(-46, -34, 92, 14); c.fillRect(-46, 20, 92, 14);
      c.fillStyle = '#3a4030'; for (var tk = -42; tk < 46; tk += 10) { c.fillRect(tk + ((t * 40) % 10), -33, 4, 12); c.fillRect(tk + ((t * 40) % 10), 21, 4, 12); }
      rr(c, -42, -24, 84, 48, 6); c.fillStyle = '#5c6a3e'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a301c'; c.stroke();
      c.fillStyle = '#4c5833'; c.fillRect(20, -18, 16, 36);
      c.restore();
      c.save(); c.translate(x, y); c.rotate(v[5] || a);
      c.fillStyle = '#2a301c'; c.fillRect(10, -4, 54, 8);
      c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fillStyle = '#6b7a48'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a301c'; c.stroke();
      c.fillStyle = '#ffd27f'; c.beginPath(); c.arc(-6, -8, 3, 0, 7); c.fill();
      c.restore();
      c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 40, y - 56, 80, 6); c.fillStyle = '#ff5a4f'; c.fillRect(x - 40, y - 56, v[4] * 0.8, 6);
      return;
    }
    if (v[0] === 'boat') {
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = 'rgba(255,255,255,.25)'; for (var w = 0; w < 3; w++) { var ph = (t * 1.2 + w / 3) % 1; c.beginPath(); c.ellipse(-30 - ph * 30, 0, 6 + ph * 16, 20 + ph * 14, 0, 0, 7); c.fill(); }
      c.beginPath(); c.moveTo(48, 0); c.quadraticCurveTo(30, -22, -38, -20); c.lineTo(-44, 0); c.lineTo(-38, 20); c.quadraticCurveTo(30, 22, 48, 0); c.closePath();
      c.fillStyle = '#9a6b38'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#4a3018'; c.stroke();
      c.beginPath(); c.moveTo(38, 0); c.quadraticCurveTo(24, -14, -32, -13); c.lineTo(-36, 0); c.lineTo(-32, 13); c.quadraticCurveTo(24, 14, 38, 0); c.closePath(); c.fillStyle = '#c89a5a'; c.fill();
      c.fillStyle = '#6b4523'; c.fillRect(-6, -14, 8, 28); c.fillRect(18, -11, 6, 22);
      c.fillStyle = '#3a3f44'; rr(c, -48, -6, 10, 12, 2); c.fill();
      if (v[6]) { c.fillStyle = '#2e4a6b'; c.beginPath(); c.arc(-14, 0, 11, 0, 7); c.fill(); c.fillStyle = '#f1c27d'; c.beginPath(); c.arc(-12, 0, 7, 0, 7); c.fill(); c.lineWidth = 2; c.strokeStyle = '#1d1f22'; c.stroke(); }
      c.restore();
      if (v[4] < 100) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 30, y - 40, 60, 5); c.fillStyle = '#ffd27f'; c.fillRect(x - 30, y - 40, v[4] * 0.6, 5); }
      return;
    }
    if (v[0] === 'mini') {
      var fly = !!v[6], lift = fly ? 30 : 0;
      c.save(); c.globalAlpha = fly ? 0.22 : 0.3; c.fillStyle = '#000'; c.translate(x + lift, y + lift * 1.4 + 8); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 30, 18, 0, 0, 7); c.fill(); c.fillRect(-62, -3, 40, 6); c.restore();
      c.save(); c.translate(x, y); c.rotate(a); c.lineWidth = 3; c.strokeStyle = '#2a2420';
      if (!fly) { c.fillStyle = '#3a3f44'; c.fillRect(-18, -24, 36, 4); c.fillRect(-18, 20, 36, 4); }
      c.fillStyle = '#e8c838'; c.fillRect(-62, -4, 40, 8); c.strokeRect(-62, -4, 40, 8);
      c.fillStyle = '#e8c838'; c.fillRect(-66, -12, 8, 24); c.strokeRect(-66, -12, 8, 24);
      c.beginPath(); c.ellipse(0, 0, 30, 19, 0, 0, 7); c.fillStyle = '#e8a628'; c.fill(); c.stroke();
      c.beginPath(); c.ellipse(10, 0, 17, 14, 0, 0, 7); c.fillStyle = 'rgba(143,198,230,.85)'; c.fill(); c.stroke();
      if (fly) { c.fillStyle = '#f1c27d'; c.beginPath(); c.arc(6, 0, 6, 0, 7); c.fill(); }
      c.save(); c.rotate(fly ? t * 26 : 0.3); c.fillStyle = fly ? 'rgba(25,25,25,.35)' : '#2a2f33'; for (var k = 0; k < 2; k++) { c.rotate(Math.PI / 2); c.fillRect(-3, -70, 6, 140); } c.restore();
      c.fillStyle = '#2a2f33'; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill();
      c.restore();
      if (v[4] < 100) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 30, y - 46, 60, 5); c.fillStyle = '#ffd27f'; c.fillRect(x - 30, y - 46, v[4] * 0.6, 5); }
      return;
    }
    if (v[0] === 'plane') {
      c.save(); c.globalAlpha = 0.25; c.fillStyle = '#000'; c.translate(x + 160, y + 220); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 150, 26, 0, 0, 7); c.fill(); c.fillRect(-30, -150, 60, 300); c.restore();
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = '#9aa3a8'; c.strokeStyle = '#3a3f44'; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-40, -150); c.lineTo(30, -150); c.lineTo(10, 150); c.lineTo(-40, 150); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(0, 0, 160, 28, 0, 0, 7); c.fill(); c.stroke();
      c.fillRect(-150, -60, 30, 120); c.strokeRect(-150, -60, 30, 120);
      c.fillStyle = '#2e6db4'; c.fillRect(120, -12, 26, 24);
      [-90, 90].forEach(function (oy) { c.fillStyle = '#5d666d'; c.fillRect(-10, oy - 12, 34, 24); c.save(); c.translate(26, oy); c.rotate(t * 40); c.fillStyle = 'rgba(40,40,40,.6)'; c.fillRect(-2, -26, 4, 52); c.restore(); });
      c.restore(); return;
    }
    // patrol helicopter
    c.save(); c.globalAlpha = 0.25; c.fillStyle = '#000'; c.translate(x + 70, y + 110); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 44, 22, 0, 0, 7); c.fill(); c.fillRect(-90, -5, 60, 10); c.restore();
    c.save(); c.translate(x, y); c.rotate(a); c.lineWidth = 3; c.strokeStyle = '#1d2226';
    c.fillStyle = '#3b4a3a'; c.fillRect(-92, -5, 60, 10); c.strokeRect(-92, -5, 60, 10);
    c.beginPath(); c.ellipse(0, 0, 44, 22, 0, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#8fc6e6'; c.beginPath(); c.ellipse(26, 0, 14, 14, 0, -1.2, 1.2); c.fill();
    c.fillStyle = '#2a2f2a'; c.fillRect(-10, -30, 26, 8); c.fillRect(-10, 22, 26, 8);
    c.save(); c.translate(-90, 0); c.rotate(t * 30); c.fillStyle = 'rgba(30,30,30,.6)'; c.fillRect(-2, -16, 4, 32); c.restore();
    c.save(); c.rotate(t * 22); c.fillStyle = 'rgba(25,25,25,.45)'; for (var k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fillRect(-4, 0, 8, 78); } c.restore();
    c.restore();
    if (v[4] < 100) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 50, y - 70, 100, 7); c.fillStyle = '#ff5a4f'; c.fillRect(x - 50, y - 70, v[4], 7); }
  };
  // ---------- people ----------
  var HELD_IMG = { salvaged_axe: 'hatchet', salvaged_icepick: 'pick', revolver: 'pistol', smg: 'uzi', shotgun: 'shotgun', rifle: 'machinegun', bolt: 'sniper', launcher: 'rocketlauncher', machete: 'knife_sharp', stone_pick: 'pick', metal_pick: 'pick', stone_hatchet: 'hatchet', metal_hatchet: 'hatchet', hammer: 'sledge', bandage: 'bandage', medkit: 'medkit', beancan: 'grenadeVintage' };
  function drawHeld(c, id, x, y, aim, swing, t) {
    if (!id) return;
    var it = I[id] || {}, len = it.k === 'gun' ? (id === 'revolver' || id === 'smg' ? 30 : 46) : 30;
    c.save(); c.translate(x, y);
    var a = aim;
    if (swing > 0 && (it.k === 'tool' || it.k === 'melee' || it.k === 'hammer')) a += Math.sin((1 - swing) * Math.PI) * 1.4 - 0.7;
    c.rotate(a);
    var flip = Math.cos(aim) < 0; if (flip) c.scale(1, -1);
    if (id === 'torch') { c.fillStyle = '#7a4f26'; c.fillRect(8, -3, 24, 6); var f = 0.8 + Math.sin(t * 20) * 0.2; c.beginPath(); c.arc(34, 0, 8 * f, 0, 7); c.fillStyle = '#ff9b2f'; c.fill(); c.beginPath(); c.arc(34, 0, 4 * f, 0, 7); c.fillStyle = '#ffe28a'; c.fill(); }
    else if (id === 'bow') { c.beginPath(); c.arc(4, 0, 22, -1.1, 1.1); c.strokeStyle = '#1d1f22'; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#a8703a'; c.lineWidth = 3.5; c.stroke(); }
    else if (id === 'spear') { c.fillStyle = '#9a6b38'; c.fillRect(-6, -2.5, 60, 5); c.beginPath(); c.moveTo(62, 0); c.lineTo(50, -6); c.lineTo(50, 6); c.fillStyle = '#d9c9a8'; c.fill(); }
    else if (id === 'rock') { c.beginPath(); c.arc(16, 0, 8, 0, 7); c.fillStyle = '#9aa3a8'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#3a3f44'; c.stroke(); }
    else if (id === 'plan') { c.fillStyle = '#2e6db4'; c.fillRect(8, -9, 18, 18); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(11, -6, 12, 12); }
    else {
      var im = IMG['ic_' + (HELD_IMG[id] || '')] || null;
      if (im && im.naturalWidth) { if (it.k === 'gun') { c.drawImage(im, 6, -len * 0.32, len, len * 0.64); } else { c.rotate(Math.PI / 4); c.drawImage(im, 4, -16, 32, 32); } }
      else { var cv = iconCanvas(id); c.drawImage(cv, 6, -12, 24, 24); }
    }
    c.restore();
  }
  R.drawHeld = drawHeld;
  // A player is drawn as their ScrollHub avatar (the same art as the casino and Game Hub).
  R.drawAvatar = function (c, e, t) {
    var A = window.SC && window.SC.art;
    var aim = e.aim || 0, ax = Math.cos(aim), ay = Math.sin(aim);
    var dir = Math.abs(ax) > Math.abs(ay) * 0.8 ? (ax < 0 ? 1 : 2) : (ay < 0 ? 3 : 0);
    var sc = 0.9, handY = e.y - 30;
    if (e.sleep) {
      c.save(); c.translate(e.x, e.y); c.rotate(Math.PI / 2 * (e.id % 2 ? 1 : -1)); c.globalAlpha = 0.95;
      try { if (A && A.drawGim) A.drawGim(c, 0, 18, e.look || {}, { t: 0, dir: 0, scale: sc }); else fallbackGuy(c, 0, 18, e); } catch (er) { fallbackGuy(c, 0, 18, e); }
      c.restore();
      c.fillStyle = '#cfe3ff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; var z = (t * 0.7 + e.id) % 1; c.globalAlpha = 1 - z; c.fillText('z', e.x + 16 + z * 10, e.y - 20 - z * 18); c.globalAlpha = 1;
      return;
    }
    shadow(c, e.x, e.y + 4, 20);
    var behind = dir === 3;
    if (behind) drawHeld(c, e.held, e.x + ax * 6, handY + ay * 4, aim, e.swing || 0, t);
    try { if (A && A.drawGim) A.drawGim(c, e.x, e.y + 6, e.look || {}, { t: t + (e.id % 10), dir: dir, scale: sc, moving: e.moving, walk: e.walk || 0, side: ax }); else fallbackGuy(c, e.x, e.y, e); } catch (er) { fallbackGuy(c, e.x, e.y, e); }
    if (!behind) drawHeld(c, e.held, e.x + ax * 8, handY + ay * 6, aim, e.swing || 0, t);
    if (e.wet) { // wading: water laps over the legs, with a ripple ring
      c.save(); c.beginPath(); c.ellipse(e.x, e.y + 2, 26, 9, 0, 0, 7); c.clip(); c.restore();
      c.fillStyle = e.wet === 2 ? 'rgba(31,104,168,.85)' : 'rgba(59,143,204,.7)'; c.beginPath(); c.ellipse(e.x, e.y + 4, 24, 10, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(220,240,255,' + (0.5 + Math.sin(t * 4 + e.id) * 0.25) + ')'; c.lineWidth = 2; c.beginPath(); c.ellipse(e.x, e.y + 2, 22 + Math.sin(t * 3) * 3, 8, 0, 0, 7); c.stroke();
    }
    if (e.flash > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,220,120,' + e.flash * 4 + ')'; c.beginPath(); c.arc(e.x + ax * 52, handY + ay * 52, 10 + Math.random() * 6, 0, 7); c.fill(); c.restore(); }
  };
  function fallbackGuy(c, x, y, e) { c.beginPath(); c.arc(x, y - 16, 16, 0, 7); c.fillStyle = (e.look && e.look.body) || '#3fa9ff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#1d1f22'; c.stroke(); }
  // Kenney characters for NPCs (zombie ferals, soldier scientists).
  function drawAnimal(c, n, t) {
    var k = n.kind, step = n.moving ? Math.sin(t * 16 + n.id) : 0;
    shadow(c, n.x, n.y + 4, k === 2 ? 10 : 18);
    c.save(); c.translate(n.x, n.y); c.rotate(n.aim || 0); c.scale(k === 2 ? 1.25 : 1.4, k === 2 ? 1.25 : 1.4); c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = '#2a211c';
    if (k === 2) { // chicken
      c.fillStyle = '#f2ece0'; c.beginPath(); c.ellipse(0, 0, 11, 8, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#e6dccb'; c.beginPath(); c.ellipse(-3, -7 + step, 6, 3, -0.3, 0, 7); c.fill(); c.beginPath(); c.ellipse(-3, 7 - step, 6, 3, 0.3, 0, 7); c.fill();
      c.fillStyle = '#f2ece0'; c.beginPath(); c.arc(11, 0, 5.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#e8b33a'; c.beginPath(); c.moveTo(16, -2); c.lineTo(21, 0); c.lineTo(16, 2); c.fill();
      c.fillStyle = '#d8323a'; c.beginPath(); c.arc(10, -4, 2.4, 0, 7); c.fill();
    } else { // boar and wolf
      var body = k === 3 ? '#7a5a42' : '#7d8288', dark = k === 3 ? '#5a4030' : '#565b61';
      c.fillStyle = dark; [[-10, -9], [-10, 9], [9, -9], [9, 9]].forEach(function (l, i) { c.beginPath(); c.ellipse(l[0] + (i % 2 ? step : -step) * 3, l[1], 5, 3.5, 0, 0, 7); c.fill(); });
      c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, k === 3 ? 19 : 18, k === 3 ? 12 : 9, 0, 0, 7); c.fill(); c.stroke();
      if (k === 4) { c.beginPath(); c.moveTo(-17, 0); c.quadraticCurveTo(-28, step * 4, -30, 2); c.lineWidth = 5; c.strokeStyle = body; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#2a211c'; }
      c.fillStyle = body; c.beginPath(); c.ellipse(18, 0, k === 3 ? 9 : 9, k === 3 ? 8 : 6.5, 0, 0, 7); c.fill(); c.stroke();
      if (k === 3) { c.fillStyle = '#d9b8a6'; c.beginPath(); c.ellipse(26, 0, 4, 5, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#f2ece0'; c.fillRect(23, -6, 4, 2); c.fillRect(23, 4, 4, 2); }
      else { c.fillStyle = '#3a3e42'; c.beginPath(); c.moveTo(14, -6); c.lineTo(12, -12); c.lineTo(18, -7); c.fill(); c.beginPath(); c.moveTo(14, 6); c.lineTo(12, 12); c.lineTo(18, 7); c.fill(); c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(22, -3, 1.6, 0, 7); c.arc(22, 3, 1.6, 0, 7); c.fill(); }
    }
    c.restore();
  }
  R.drawNpc = function (c, n, t) {
    if (n.kind >= 2) { drawAnimal(c, n, t); if (n.hp < 100) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(n.x - 16, n.y - 28, 32, 4); c.fillStyle = '#ff5a4f'; c.fillRect(n.x - 16, n.y - 28, 32 * n.hp / 100, 4); } return; }
    var im = IMG.chars; if (!im || !im.naturalWidth) return;
    var row = n.kind === 0 ? 4 : 5, col = n.kind === 0 ? 1 : 5, cell = 180;
    shadow(c, n.x, n.y + 4, 18);
    c.save(); c.translate(n.x, n.y); c.rotate(n.aim || 0);
    var bob = n.moving ? Math.sin(t * 12 + n.id) * 1.5 : 0;
    c.drawImage(im, col * cell, row * cell, cell, cell, -30 + bob, -30, 60, 60);
    c.restore();
    if (n.hp < 100) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(n.x - 18, n.y - 40, 36, 5); c.fillStyle = '#ff5a4f'; c.fillRect(n.x - 18, n.y - 40, 36 * n.hp / 100, 5); }
    if (n.flash > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,220,120,.8)'; c.beginPath(); c.arc(n.x + Math.cos(n.aim) * 40, n.y + Math.sin(n.aim) * 40, 9, 0, 7); c.fill(); c.restore(); }
  };
  R.drawName = function (c, e, me, team) {
    if (e.sleep) return;
    c.font = '700 12px Barlow, "Segoe UI", sans-serif'; c.textAlign = 'center';
    var y = e.y - 78, w = c.measureText(e.nick || '').width + 10;
    c.fillStyle = 'rgba(0,0,0,.45)'; rr(c, e.x - w / 2, y - 12, w, 16, 4); c.fill();
    c.fillStyle = team ? '#8dff7a' : '#fff'; c.fillText(e.nick || '', e.x, y);
  };

  // ---------- projectiles ----------
  R.drawProj = function (c, p, t) {
    var x = p[1], y = p[2], a = p[3];
    c.save(); c.translate(x, y); c.rotate(a);
    if (p[0] === 'arrow') { c.fillStyle = '#9a6b38'; c.fillRect(-16, -1.5, 30, 3); c.fillStyle = '#ccc'; c.beginPath(); c.moveTo(18, 0); c.lineTo(11, -4); c.lineTo(11, 4); c.fill(); }
    else if (p[0] === 'rocket') { c.fillStyle = '#5d666d'; c.fillRect(-14, -4, 24, 8); c.fillStyle = '#d03b2a'; c.beginPath(); c.moveTo(16, 0); c.lineTo(9, -5); c.lineTo(9, 5); c.fill(); c.fillStyle = 'rgba(255,200,80,.9)'; c.beginPath(); c.arc(-18, 0, 5 + Math.random() * 3, 0, 7); c.fill(); }
    else {
      c.rotate(-a + (p[4] ? 0 : t * 12));
      var cv = iconCanvas(p[0]); c.drawImage(cv, -15, -15, 30, 30);
      if (p[4] && (p[0] === 'c4' || p[0] === 'satchel' || p[0] === 'beancan')) { if (Math.sin(t * (p[0] === 'c4' ? 8 : 14)) > 0) { c.fillStyle = '#ff3b30'; c.beginPath(); c.arc(0, -10, 3.5, 0, 7); c.fill(); } }
      if (p[0] === 'satchel' || p[0] === 'beancan') { c.fillStyle = 'rgba(255,190,80,.9)'; c.beginPath(); c.arc(9 + Math.random() * 2, -12, 2 + Math.random() * 2, 0, 7); c.fill(); }
    }
    c.restore();
  };

  // ---------- particles ----------
  var parts = R.parts = [];
  R.burst = function (kind, x, y, n, o) {
    o = o || {};
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, sp = (o.sp || 120) * (0.4 + Math.random());
      var p = { kind: kind, x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: (o.life || 0.6) * (0.6 + Math.random() * 0.8), size: (o.size || 4) * (0.6 + Math.random() * 0.8), col: o.col || '#fff', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, img: o.img };
      parts.push(p);
    }
  };
  R.explosion = function (x, y, big) {
    parts.push({ kind: 'ex', x: x, y: y, life: 0, max: 0.75, size: big ? 260 : 170 });
    parts.push({ kind: 'ring', x: x, y: y, life: 0, max: 0.45, size: big ? 220 : 150 });
    for (var i = 0; i < (big ? 10 : 6); i++) parts.push({ kind: 'smoke', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 30, life: 0, max: 1.6 + Math.random() * 1.2, size: (big ? 90 : 60) * (0.7 + Math.random() * 0.6), img: 'bs' + Math.floor(Math.random() * 6), rot: Math.random() * 6 });
    R.burst('spark', x, y, big ? 40 : 24, { sp: 420, life: 0.5, size: 3, col: '#ffcf6a' });
    R.burst('chunk', x, y, big ? 18 : 10, { sp: 300, life: 0.9, size: 6, col: '#4a4038' });
    parts.push({ kind: 'scorch', x: x, y: y, life: 0, max: 40, size: big ? 90 : 60 });
  };
  R.tracer = function (x0, y0, x1, y1) { parts.push({ kind: 'tracer', x: x0, y: y0, x1: x1, y1: y1, life: 0, max: 0.09 }); };
  R.drawParts = function (c, dt, layer) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      if (layer === 'ground' ? p.kind !== 'scorch' : p.kind === 'scorch') continue;
      p.life += dt; if (p.life >= p.max) { parts.splice(i, 1); continue; }
      var k = p.life / p.max;
      if (p.vx != null) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
      if (p.vr) p.rot += p.vr * dt;
      c.save();
      switch (p.kind) {
        case 'ex': var fr = Math.min(8, Math.floor(k * 9)), im = IMG['ex' + fr]; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 1 - k * 0.5; draw(c, im, p.x, p.y, p.size, p.size); break;
        case 'ring': c.strokeStyle = 'rgba(255,240,210,' + (1 - k) * 0.6 + ')'; c.lineWidth = 6 * (1 - k); c.beginPath(); c.arc(p.x, p.y, p.size * k, 0, 7); c.stroke(); break;
        case 'smoke': c.globalAlpha = (1 - k) * 0.6; draw(c, IMG[p.img], p.x, p.y, p.size * (0.6 + k), p.size * (0.6 + k), p.rot); break;
        case 'puff': c.globalAlpha = (1 - k) * 0.7; draw(c, IMG['wp' + (p.f || 0)], p.x, p.y, p.size * (0.5 + k), p.size * (0.5 + k), p.rot); break;
        case 'scorch': c.globalAlpha = Math.min(0.5, (1 - k) * 2); c.fillStyle = '#1a1612'; c.beginPath(); c.ellipse(p.x, p.y, p.size, p.size * 0.8, 0, 0, 7); c.fill(); break;
        case 'tracer': c.globalCompositeOperation = 'lighter'; var g = c.createLinearGradient(p.x, p.y, p.x1, p.y1); g.addColorStop(0, 'rgba(255,230,160,0)'); g.addColorStop(1, 'rgba(255,240,190,' + (1 - k) + ')'); c.strokeStyle = g; c.lineWidth = 2.2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x1, p.y1); c.stroke(); break;
        case 'spark': c.globalCompositeOperation = 'lighter'; c.fillStyle = p.col; c.globalAlpha = 1 - k; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); break;
        case 'blood': c.fillStyle = '#b3141c'; c.globalAlpha = 1 - k; c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill(); break;
        case 'chunk': c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.globalAlpha = 1 - k * k; c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7); break;
        case 'leaf': c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.globalAlpha = 1 - k; c.beginPath(); c.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, 7); c.fill(); break;
        case 'text': c.globalAlpha = 1 - k; c.fillStyle = p.col; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText(p.text, p.x, p.y - k * 20); break;
      }
      c.restore();
    }
  };

  // ---------- night lighting ----------
  var lcv = document.createElement('canvas'), lc = lcv.getContext('2d');
  R.lighting = function (c, W, H, cam, dark, lights, tint) {
    if (dark <= 0.01 && !tint) return;
    var s = 0.5, w = Math.ceil(W * s), h = Math.ceil(H * s);
    if (lcv.width !== w || lcv.height !== h) { lcv.width = w; lcv.height = h; }
    lc.globalCompositeOperation = 'source-over'; lc.clearRect(0, 0, w, h);
    lc.fillStyle = 'rgba(6,10,28,' + dark + ')'; lc.fillRect(0, 0, w, h);
    lc.globalCompositeOperation = 'destination-out';
    for (var i = 0; i < lights.length; i++) {
      var L = lights[i], zz = cam.z * (cam.dpr || 1) * s, x = (L.x - cam.x0) * zz, y = (L.y - cam.y0) * zz, r = L.r * zz;
      if (x < -r || y < -r || x > w + r || y > h + r) continue;
      var g = lc.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + (L.a || 1) + ')'); g.addColorStop(0.55, 'rgba(0,0,0,' + (L.a || 1) * 0.7 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(x, y, r, 0, 7); lc.fill();
    }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    if (tint) { c.fillStyle = tint; c.fillRect(0, 0, c.canvas.width, c.canvas.height); }
    c.drawImage(lcv, 0, 0, c.canvas.width, c.canvas.height);
    // warm glow on lights
    c.globalCompositeOperation = 'lighter';
    for (var j = 0; j < lights.length; j++) { var M = lights[j]; if (!M.warm) continue; var mx = (M.x - cam.x0) * cam.z * cam.dpr, my = (M.y - cam.y0) * cam.z * cam.dpr, mr = M.r * 0.6 * cam.z * cam.dpr; var gg = c.createRadialGradient(mx, my, 0, mx, my, mr); gg.addColorStop(0, 'rgba(255,150,60,' + 0.1 * dark + ')'); gg.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = gg; c.fillRect(mx - mr, my - mr, mr * 2, mr * 2); }
    c.restore();
  };
})();
