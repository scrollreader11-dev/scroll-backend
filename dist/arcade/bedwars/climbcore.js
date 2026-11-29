/* Scroll Climb tower geometry + physics constants, shared by the Bedwars-engine climb server (Node) and the
   climb client. A tower is a tall column of platforms generated deterministically from a small integer seed,
   so the server only ever has to send the seed — both sides build the exact same tower from it.
   No drawing code here. */
(function (root) {
  'use strict';
  // Physics (px, px/s, px/s^2). y increases DOWNWARD; climbing = y decreasing.
  var GRAV = 1900, JUMP_V = 700, DJUMP_V = 620, MOVE_SPEED = 300, AIR_CTL = 0.82, MAX_FALL = 1500, GROUND_FR = 0.78;
  var PLAYER_W = 30, PLAYER_H = 46;
  var ROW_H = 92, HALF = 380, PW = 96, PH = 20;
  var ROWS = 240, CP_EVERY = 8;
  var FALL_MARGIN = ROW_H * 3.2; // how far below your checkpoint you can drop before being snapped back

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var cache = {};
  function build(seed) {
    seed = seed | 0;
    if (cache[seed]) return cache[seed];
    var rnd = mulberry32(seed);
    var rows = [], cx = 0;
    for (var i = 0; i < ROWS; i++) {
      var y = -i * ROW_H, checkpoint = (i % CP_EVERY === 0), plats = [];
      if (i === 0) {
        plats.push({ x: 0, y: y, w: 320, h: 24, t: 'cp' });
        cx = 0;
      } else if (checkpoint) {
        var ccx = clamp(cx + (rnd() - 0.5) * 140, -HALF + 170, HALF - 170);
        plats.push({ x: ccx, y: y, w: 260, h: 22, t: 'cp' });
        cx = ccx;
      } else {
        var n = 1 + (rnd() < 0.35 && i > 4 ? 1 : 0);
        for (var k = 0; k < n; k++) {
          var dx = (rnd() - 0.5) * (k ? 480 : 300), nx = clamp(cx + dx, -HALF + 70, HALF - 70);
          var w = PW * (0.75 + rnd() * 0.65);
          var moving = i > 18 && rnd() < 0.2;
          var crumble = !moving && i > 30 && rnd() < 0.12;
          plats.push({
            x: nx, y: y, w: w, h: PH,
            t: moving ? 'move' : crumble ? 'crumble' : 'solid',
            amp: moving ? 55 + rnd() * 95 : 0, spd: moving ? (0.55 + rnd() * 0.75) * (rnd() < 0.5 ? -1 : 1) : 0, ph: rnd() * Math.PI * 2
          });
          cx = nx;
        }
      }
      rows.push({ i: i, y: y, plats: plats, cp: checkpoint });
    }
    var cps = rows.filter(function (r) { return r.cp; });
    var T = { seed: seed, rows: rows, cps: cps, ROW_H: ROW_H, HALF: HALF, ROWS: ROWS, topY: -(ROWS - 1) * ROW_H, topX: cx };
    return (cache[seed] = T);
  }

  // The checkpoint row at/just-below a given row index (used for fall recovery and "last checkpoint" lookups).
  function cpFloor(T, rowIdx) {
    var ci = Math.floor(rowIdx / CP_EVERY) * CP_EVERY;
    return T.rows[clamp(ci, 0, T.ROWS - 1)];
  }
  function rowIndexAt(T, y) { return clamp(Math.round(-y / ROW_H), 0, T.ROWS - 1); }
  function heightOf(y) { return Math.max(0, -y); }

  // Position of a (possibly moving) platform at time t, in seconds since the match started moving.
  function platAt(p, t) {
    if (p.t !== 'move' || !p.amp) return p;
    return { x: p.x + Math.sin(t * p.spd + p.ph) * p.amp, y: p.y, w: p.w, h: p.h, t: p.t };
  }

  // Does an AABB centered at (x,y) with half-extents (hw,hh) land on platform p (feet at y+hh)? Used server-side
  // only for bot pacing and sanity checks, not full physics — the client owns real jump-by-jump collision.
  function onPlat(p, x, hw) { return x + hw > p.x - p.w / 2 && x - hw < p.x + p.w / 2; }

  root.ClimbCore = {
    GRAV: GRAV, JUMP_V: JUMP_V, DJUMP_V: DJUMP_V, MOVE_SPEED: MOVE_SPEED, AIR_CTL: AIR_CTL, MAX_FALL: MAX_FALL, GROUND_FR: GROUND_FR,
    PLAYER_W: PLAYER_W, PLAYER_H: PLAYER_H, ROW_H: ROW_H, HALF: HALF, ROWS: ROWS, CP_EVERY: CP_EVERY, FALL_MARGIN: FALL_MARGIN,
    build: build, cpFloor: cpFloor, rowIndexAt: rowIndexAt, heightOf: heightOf, platAt: platAt, onPlat: onPlat, clamp: clamp
  };
})(typeof window !== 'undefined' ? window : globalThis);
