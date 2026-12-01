/* ScrollHub Hub: the launch sequence ("Hyperjump"). One continuous shot: you jump to hyperspace, the light streaks
   slow and swirl into a spiral galaxy, the galaxy collapses onto the emblem pixel by pixel, and it locks in.
   Hub.bootSeq({ quick, still }) -> { done, skip(), waiting(), exit() }
     done      resolves once the emblem and wordmark are up (or right away when skipped)
     skip()    jumps to the end frame
     waiting() shows LOADING under the wordmark while hub data is still arriving
     exit()    resolves when the boot screen may fade out
   quick: a short version for reloads in the same tab (just the lock). still: reduced motion, end frame only. */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub) return;
  var TWO = Math.PI * 2;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function eOut(t) { return 1 - Math.pow(1 - t, 3); }
  function eInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smooth(t) { t = clamp(t); return t * t * (3 - 2 * t); }

  Hub.bootSeq = function (opts) {
    opts = opts || {};
    var boot = document.getElementById('boot'), cvs = boot.querySelector('.hj-cv'), wmEl = boot.querySelector('.hj-wm'), sub = boot.querySelector('.hj-sub'), skipHint = boot.querySelector('.hj-skip');
    var lite = !!(Hub.lite && Hub.lite()), alive = true, ended = false, resolveDone, timers = [];
    var done = new Promise(function (r) { resolveDone = r; });
    function finish() { if (ended) return; ended = true; timers.forEach(clearTimeout); skipHint.classList.remove('show'); resolveDone(); }

    var w = window.innerWidth, h = window.innerHeight, d = Math.min(lite ? 1.5 : 2, window.devicePixelRatio || 1); // full sharpness on retina screens (iPad/iPhone are 2x+)
    cvs.width = Math.round(w * d); cvs.height = Math.round(h * d);
    var ctx = cvs.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#03060d'; ctx.fillRect(0, 0, w, h);
    var cx0 = w / 2, cy0 = h * .44, S = Math.min(w * .6, h * .48), big = Math.max(w, h), fov = big * .33;

    function showWordmark(instant) { if (instant) wmEl.classList.add('now'); wmEl.classList.add('on'); }

    var logo = new Image();
    var ready = new Promise(function (res) { logo.onload = res; logo.onerror = res; });
    logo.src = '/hub/logo.png?v=4';

    if (opts.still) {
      ready.then(function () {
        if (logo.naturalWidth) { var s = S; ctx.drawImage(logo, cx0 - s / 2, cy0 - s / 2, s, s); }
        showWordmark(true); finish();
      });
      return api();
    }

    ready.then(function () { if (alive) start(); });
    if (!opts.quick) timers.push(setTimeout(function () { if (!ended) skipHint.classList.add('show'); }, 1400));

    var skipNow = false;
    function start() {
      if (!logo.naturalWidth) { showWordmark(true); finish(); return; }
      // timeline (seconds)
      var WP = 1.0, WE = 1.22, ME = 1.9, C0 = 1.82, DUR = 1.0, TILT = .48, Rmax = big * .5, ARMS = 3;
      function logoCanvas(size) {
        // shrink the big logo in halves: one big jump down looks jagged in Safari
        var n = Math.max(1, Math.round(size * d)), src = logo, sw = logo.naturalWidth, c, x;
        while (sw / 2 > n) { sw = Math.round(sw / 2); c = document.createElement('canvas'); c.width = c.height = sw; x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, sw, sw); src = c; }
        c = document.createElement('canvas'); c.width = c.height = n; x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, n, n); return c;
      }
      function tint(src, col) { var c = document.createElement('canvas'); c.width = src.width; c.height = src.height; var x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }
      var L = logoCanvas(S), RC = tint(L, '#ff2d6f'), CC = tint(L, '#1fe0ff');

      // emblem targets: every few pixels of the real logo becomes one particle
      var P = [], buckets = [], maxEnd = 0, N = 0, i;
      var PAL = ['#2f56c4', '#2f6ff0', '#3f8dff', '#5aaeff', '#86ccff', '#b4e1ff'];
      function sprite(col) {
        var n = Math.round(16 * d), c = document.createElement('canvas'); c.width = c.height = n;
        var x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
        g.addColorStop(0, col); g.addColorStop(.28, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); return c;
      }
      var SPR = PAL.map(sprite), WHITE = sprite('#ffffff');
      if (!opts.quick) {
        var res = Math.max(60, Math.round(S)), off = document.createElement('canvas'); off.width = off.height = res;
        var o = off.getContext('2d'); o.drawImage(logo, 0, 0, res, res);
        var px = o.getImageData(0, 0, res, res).data, opaque = 0;
        for (i = 3; i < px.length; i += 4) if (px[i] > 150) opaque++;
        var want = lite ? 700 : Math.round(Math.min(1700, Math.max(900, w * h / 520))), step = Math.max(1, Math.sqrt(opaque / want)), sc = S / res, targets = [];
        for (var y = 0; y < res; y += step) for (var x = 0; x < res; x += step) {
          var xi = x | 0, yi = y | 0, k = (yi * res + xi) * 4; if (px[k + 3] <= 150) continue;
          var lum = (px[k] * .3 + px[k + 1] * .59 + px[k + 2] * .11) / 255, tx = cx0 - S / 2 + xi * sc, ty = cy0 - S / 2 + yi * sc;
          targets.push({ tx: tx, ty: ty, r1: Math.hypot(tx - cx0, ty - cy0), a1: Math.atan2(ty - cy0, tx - cx0), b: Math.min(PAL.length - 1, Math.floor(lum * PAL.length * 1.15)) });
        }
        N = targets.length;
        var gal = [];
        for (i = 0; i < N; i++) {
          var rr = Rmax * (.03 + .97 * Math.pow(Math.random(), 1.35)), f01 = rr / Rmax, spread = (Math.random() + Math.random() + Math.random() - 1.5) * (.55 - .3 * f01);
          gal.push({ rg: rr * (1 + rand(-.05, .05)), th0: (i % ARMS) * TWO / ARMS + f01 * 4.6 + spread, om: .3 + 1.3 * Math.pow(1 - f01, 1.6) });
        }
        // inner galaxy stars land on inner emblem pixels, so nothing crosses on the way in
        gal.sort(function (a, b) { return a.rg - b.rg; }); targets.sort(function (a, b) { return a.r1 - b.r1; });
        buckets = PAL.map(function () { return []; });
        for (i = 0; i < N; i++) {
          var g0 = gal[i], T0 = targets[i], del = (T0.r1 / (S * .72)) * .42 + Math.random() * .14, ts = C0 + del, ths = g0.th0 + g0.om * (ts - WE);
          var p = { tx: T0.tx, ty: T0.ty, r1: T0.r1, rg: g0.rg, th0: g0.th0, om: g0.om, ts: ts, ths: ths, land: -1, b: T0.b, sx: 0, sy: 0, fresh: true,
            dA: (((T0.a1 - ths) % TWO) + TWO) % TWO + TWO * (g0.rg > Rmax * .4 ? 1 : 0),
            gsz: 1.1 + 2.2 * Math.random() * (1 - g0.rg / Rmax * .6), lsz: Math.max(1.5, step * sc * .78),
            x3: rand(-1, 1) * 1600, y3: rand(-1, 1) * 1600, z: rand(40, 1000) };
          maxEnd = Math.max(maxEnd, ts + DUR); P.push(p); buckets[p.b].push(p);
        }
      }
      function warpStar(p) { p.x3 = rand(-1, 1) * 1600; p.y3 = rand(-1, 1) * 1600; p.z = 1000; p.fresh = true; }
      var orb = []; for (i = 0; i < (lite ? 36 : 64); i++) orb.push({ th: rand(0, TWO), sp: rand(.35, .8), rx: S * rand(.62, .84), sz: rand(1.1, 2.2) });
      var sparks = [], stride = lite ? 2 : 1, ft1 = [], ft2 = [], landed = 0, G = 4, lines = [[], [], [], []], gl = PAL.map(function () { return []; });
      var XF = opts.quick ? 0 : null, LOCK = opts.quick ? .12 : null, wmShown = false, doneAt = -1;

      function orbiters(front, t, a) {
        if (a <= 0) return; ctx.fillStyle = '#c4e9ff';
        for (var i = 0; i < orb.length; i++) {
          var O = orb[i], th = O.th + t * O.sp, s = Math.sin(th), c = Math.cos(th); if ((s > 0) !== front) continue;
          var z = s > 0 ? 1.35 : .7; ctx.globalAlpha = a * (s > 0 ? .95 : .35);
          ctx.fillRect(cx0 + c * O.rx - O.sz * z / 2, cy0 + s * O.rx * .22 - c * O.rx * .16 - O.sz * z / 2, O.sz * z, O.sz * z);
        }
        ctx.globalAlpha = 1;
      }
      function flare(fi, cy) {
        if (fi < .01) return;
        var gr = ctx.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(205,235,255,' + (.9 * fi) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, cy - 1.3, w, 2.6); ctx.globalAlpha = .25; ctx.fillRect(0, cy - 18, w, 36); ctx.globalAlpha = 1;
      }

      var t0 = null, last = 0;
      function frame(now) {
        if (!alive) return;
        if (t0 === null) { t0 = last = now; }
        var dt = Math.min(.05, (now - last) / 1000), f = dt * 60; last = now;
        var t = (now - t0) / 1000;
        if (skipNow) { skipNow = false; XF = t - 1; LOCK = t - 5; P.length = 0; buckets = []; sparks = []; }
        var after = LOCK === null ? -1 : t - LOCK;

        // drop quality if the device is struggling (once during the jump, once with the galaxy on screen)
        if (!opts.quick) {
          if (t > .25 && t < 1.1) { ft1.push(dt); if (ft1.length === 30) { var m1 = ft1.slice().sort()[15]; if (m1 > .028) stride = Math.max(stride, 2); if (m1 > .045) stride = 3; } }
          if (t > ME && t < ME + .7) { ft2.push(dt); if (ft2.length === 20) { var m2 = ft2.slice().sort()[10]; if (m2 > .03) stride = Math.max(stride, 2); if (m2 > .045) stride = 3; } }
        }

        var v = t < WP ? 1.5 + Math.pow(t / WP, 2.6) * 110 : .3 + 110 * Math.exp(-(t - WP) * 13), k = clamp((v - 1.5) / 110);
        var mo = smooth((t - WE) / (ME - WE)), live = !opts.quick && P.length > 0;
        var shake = live && t < WE ? (k > .4 ? k * 2.2 : 0) : after > 0 && after < .35 ? 6 * (1 - after / .35) : 0;
        var sx = shake ? rand(-1, 1) * shake : 0, sy = shake ? rand(-1, 1) * shake : 0, cx = cx0 + sx, cy = cy0 + sy;

        ctx.globalCompositeOperation = 'source-over';
        var fa = !live ? .72 : t < WE ? .45 : after > 0 ? .72 : t < ME ? lerp(.45, .42, mo) : .42; fa = 1 - Math.pow(1 - fa, f); // same trail length at 60 or 120 fps
        ctx.fillStyle = 'rgba(3,6,13,' + fa + ')'; ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';

        if (live) {
          var gk = t < WP ? k : t < WE ? lerp(1, .9, (t - WP) / (WE - WP)) : (1 - mo) * .9;
          if (gk > .02) {
            var rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, big * .6);
            rg.addColorStop(0, 'rgba(190,225,255,' + (.03 + .26 * gk * gk) + ')'); rg.addColorStop(.1, 'rgba(96,165,250,' + (.09 * gk) + ')'); rg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
          }
          if (t > WP - .2 && t < WP + .9) flare(t < WP ? (t - (WP - .2)) / .2 * .8 : .8 * Math.exp(-(t - WP) * 4), cy0);
        }

        var la = XF === null ? 0 : clamp((t - XF) / (opts.quick ? .35 : .5));
        var pa = (1 - la * .85) * (after > 0 ? clamp(1 - after / .35) : 1);
        if (live && pa > 0) {
          for (var g = 0; g < G; g++) lines[g].length = 0; for (g = 0; g < gl.length; g++) gl[g].length = 0;
          for (var pass = 0; pass < 2; pass++) {
            ctx.globalCompositeOperation = pass ? 'source-over' : 'lighter';
            for (var bi = 0; bi < buckets.length; bi++) {
              var bk = buckets[bi], spr = SPR[bi], base = pa * (bi === 0 ? .75 : 1);
              for (var j = 0; j < bk.length; j += stride) {
                var q = bk[j], u = (t - q.ts) / DUR, X, Y, sz, al = base;
                if (pass === 0 && u >= 1) continue; if (pass === 1 && u < 1) continue;
                if (u <= 0) {
                  var th = q.th0 + q.om * (t - WE);
                  if (t < WE) {
                    q.z -= v * f;
                    if (t < WP && q.z < 1) warpStar(q); else if (q.z < 40) q.z = 40;
                    X = cx + q.x3 / q.z * fov; Y = cy + q.y3 / q.z * fov;
                    if (t < WP && (X < -80 || X > w + 80 || Y < -80 || Y > h + 80)) { warpStar(q); X = cx + q.x3 / q.z * fov; Y = cy + q.y3 / q.z * fov; }
                    sz = 0; al = 0;
                  } else {
                    if (q.wr0 == null) {
                      var ox = q.x3 / q.z * fov, oy = q.y3 / q.z * fov;
                      q.wr0 = Math.min(Math.hypot(ox, oy), big * .72);
                      q.off = (((th - Math.atan2(oy, ox)) % TWO) + TWO) % TWO;
                    }
                    var mo2 = smooth((t - WE) / (ME - WE)), an0 = th - q.off * (1 - mo2), r0 = lerp(q.wr0, q.rg, mo2);
                    X = cx + r0 * Math.cos(an0); Y = cy + r0 * Math.sin(an0) * lerp(1, TILT, mo2); sz = q.gsz * Math.min(1, .35 + mo2); al = base * Math.pow(mo2, .6);
                  }
                } else if (u < 1) {
                  var e = eInOut(u), ang = q.ths + q.om * u * DUR * (1 - e) + q.dA * e, r = lerp(q.rg, q.r1, e);
                  X = cx + r * Math.cos(ang); Y = cy + r * Math.sin(ang) * lerp(TILT, 1, e); sz = lerp(q.gsz, q.lsz, e); al = base * (1 - .4 * e);
                } else {
                  if (q.land < 0) { q.land = t; landed++; }
                  X = q.tx + sx; Y = q.ty + sy; sz = q.lsz; al = base * .9;
                }
                if (pass === 0 && u <= 0 && t >= WE && !q.fresh && al > .02) { var gb = gl[bi]; gb.push(q.sx, q.sy, X, Y); } // galaxy: a smooth streak from last frame, not a row of dots
                if (pass === 0 && mo < 1 && !q.fresh) lines[Math.min(G - 1, Math.floor(clamp(1 - q.z / 1000) * G))].push(q.sx, q.sy, X, Y);
                q.fresh = false; q.sx = X; q.sy = Y;
                if (al > .01 && sz > .3) { if (stride > 1) sz *= 1.3; ctx.globalAlpha = al; ctx.drawImage(spr, X - sz, Y - sz, sz * 2, sz * 2); }
              }
            }
          }
          if (t >= WE && t < C0 + 1.6) {
            ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
            for (g = 0; g < gl.length; g++) {
              var ga = gl[g]; if (!ga.length) continue;
              ctx.strokeStyle = PAL[g]; ctx.globalAlpha = pa * mo * (g === 0 ? .5 : .75); ctx.lineWidth = stride > 1 ? 2.4 : 1.8;
              ctx.beginPath(); for (var a1 = 0; a1 < ga.length; a1 += 4) { ctx.moveTo(ga[a1], ga[a1 + 1]); ctx.lineTo(ga[a1 + 2], ga[a1 + 3]); } ctx.stroke();
            }
          }
          if (mo < 1) {
            ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
            ctx.strokeStyle = 'rgb(' + Math.round(lerp(235, 120, k)) + ',' + Math.round(lerp(245, 200, k)) + ',255)';
            for (g = 0; g < G; g++) {
              var arr = lines[g]; if (!arr.length) continue; var nr = (g + .5) / G;
              ctx.globalAlpha = clamp(nr * 1.5) * (1 - mo); ctx.lineWidth = .5 + nr * 2.2 * (.4 + k);
              ctx.beginPath(); for (var a = 0; a < arr.length; a += 4) { ctx.moveTo(arr[a], arr[a + 1]); ctx.lineTo(arr[a + 2], arr[a + 3]); } ctx.stroke();
            }
          }
          ctx.globalCompositeOperation = 'lighter';
          for (var j2 = 0; j2 < P.length; j2 += stride) {
            var q3 = P[j2]; if (q3.land < 0 || t - q3.land >= .22) continue;
            ctx.globalAlpha = pa * (1 - (t - q3.land) / .22) * .32; var z3 = q3.lsz * 1.5;
            ctx.drawImage(WHITE, q3.tx + sx - z3, q3.ty + sy - z3, z3 * 2, z3 * 2);
          }
          ctx.globalAlpha = 1;
          if (XF === null && landed > N * .6 / stride) XF = t;
          if (XF !== null && LOCK === null && t - XF > .45) LOCK = t;
        }

        if (la > 0) {
          var bob = after > 1 ? Math.sin((after - 1) * 1.3) * 3 : 0, scl = after > 0 ? 1 + .1 * Math.exp(-after * 5) * Math.cos(after * 12) : 1, s2 = S * scl, fy = cy + bob;
          var hg = ctx.createRadialGradient(cx, fy, S * .1, cx, fy, S * .8 * scl);
          hg.addColorStop(0, 'rgba(47,123,255,' + (la * (.085 + .02 * Math.sin(t * 2))) + ')'); hg.addColorStop(1, 'rgba(47,123,255,0)');
          ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = hg; ctx.fillRect(cx - S, fy - S, S * 2, S * 2);
          if (after > 0) orbiters(false, t, clamp((after - .2) / .7));
          var dd = after > 0 ? 16 * Math.exp(-after * 4.5) : 0;
          if (dd > .5) { ctx.globalAlpha = la * .7; ctx.drawImage(RC, cx - s2 / 2 - dd, fy - s2 / 2, s2, s2); ctx.drawImage(CC, cx - s2 / 2 + dd, fy - s2 / 2, s2, s2); }
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = la; ctx.drawImage(L, cx - s2 / 2, fy - s2 / 2, s2, s2);
          if (la < 1) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - la) * la * .8; ctx.drawImage(L, cx - s2 / 2, fy - s2 / 2, s2, s2); }
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'lighter';
          if (after > 0) orbiters(true, t, clamp((after - .2) / .7));
        }
        if (after >= 0) {
          if (live && !sparks.length && after < .05) for (var n2 = 0; n2 < (stride > 1 ? 60 : 110); n2++) {
            var Q = P[(Math.random() * N) | 0], ang2 = Math.atan2(Q.ty - cy0, Q.tx - cx0) + rand(-.3, .3), spd = rand(2, 9);
            sparks.push({ x: Q.tx, y: Q.ty, vx: Math.cos(ang2) * spd, vy: Math.sin(ang2) * spd, life: rand(.5, 1.1), age: 0 });
          }
          [[0, 7], [.12, 3]].forEach(function (rw) {
            var q2 = clamp((after - rw[0]) / .95); if (q2 <= 0 || q2 >= 1) return;
            ctx.strokeStyle = 'rgba(150,210,255,' + ((1 - q2) * .45) + ')'; ctx.lineWidth = rw[1] * (1 - q2) + .6;
            ctx.beginPath(); ctx.arc(cx, cy, S * .32 + eOut(q2) * Math.hypot(w, h) * .7, 0, TWO); ctx.stroke();
          });
          ctx.lineWidth = 1.4;
          sparks = sparks.filter(function (sp) {
            sp.age += dt; if (sp.age > sp.life) return false;
            sp.vx *= Math.pow(.95, f); sp.vy *= Math.pow(.95, f); sp.x += sp.vx * f; sp.y += sp.vy * f;
            ctx.strokeStyle = 'rgba(190,230,255,' + (1 - sp.age / sp.life) + ')'; ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x - sp.vx * 2.2, sp.y - sp.vy * 2.2); ctx.stroke(); return true;
          });
          var fl2 = clamp(1 - after / .22);
          if (fl2 > 0) { var fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 1.1); fg.addColorStop(0, 'rgba(160,205,255,' + (.3 * fl2) + ')'); fg.addColorStop(1, 'rgba(120,180,255,0)'); ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h); }
          if (!wmShown && after > .2) { wmShown = true; showWordmark(after > 2); doneAt = t + (after > 2 ? 0 : .75); }
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (doneAt >= 0 && t >= doneAt) finish();
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    function api() {
      return {
        done: done,
        skip: function () { if (ended) return; skipNow = true; skipHint.classList.remove('show'); },
        waiting: function () { sub.textContent = 'Loading'; sub.classList.add('wait'); },
        exit: function () { skipHint.classList.remove('show'); setTimeout(function () { alive = false; }, 900); return Promise.resolve(); }
      };
    }
    return api();
  };
})();
