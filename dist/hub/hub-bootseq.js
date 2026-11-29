/* ScrollHub Hub: the launch sequence. A CRT tube powers on, boots ScrollHub OS, loads the proxy, games and scrolls,
   blows up, prints PROXY MOUNTED as ASCII art in the terminal, then a scan beam draws the emblem and the wordmark types in.
   Hub.bootSeq({ quick, still }) -> { done, skip(), waiting(), exit() }
     done      resolves once the emblem and wordmark are on screen (or right away when skipped)
     skip()    jumps to the end state
     waiting() shows a blinking LOADING line while the hub data is still arriving
     exit()    switches the tube off; resolves when the screen has collapsed */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub) return;

  // figlet "banner3"
  var ART = [
    "########  ########   #######  ##     ## ##    ##",
    "##     ## ##     ## ##     ##  ##   ##   ##  ##",
    "##     ## ##     ## ##     ##   ## ##     ####",
    "########  ########  ##     ##    ###       ##",
    "##        ##   ##   ##     ##   ## ##      ##",
    "##        ##    ##  ##     ##  ##   ##     ##",
    "##        ##     ##  #######  ##     ##    ##",
    "",
    "##     ##  #######  ##     ## ##    ## ######## ######## ########",
    "###   ### ##     ## ##     ## ###   ##    ##    ##       ##     ##",
    "#### #### ##     ## ##     ## ####  ##    ##    ##       ##     ##",
    "## ### ## ##     ## ##     ## ## ## ##    ##    ######   ##     ##",
    "##     ## ##     ## ##     ## ##  ####    ##    ##       ##     ##",
    "##     ## ##     ## ##     ## ##   ###    ##    ##       ##     ##",
    "##     ##  #######   #######  ##    ##    ##    ######## ########"
  ];
  var LINES = [['SCROLLHUB OS  v3.1', 'hd'], ['', ''], ['> loading proxy', 'ok'], ['> loading games', 'ok'], ['> loading scrolls', 'ok']];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function eOut(t) { return 1 - Math.pow(1 - t, 3); }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  Hub.bootSeq = function (opts) {
    opts = opts || {};
    var boot = document.getElementById('boot');
    var scr = boot.querySelector('.bs-screen'), term = boot.querySelector('.bs-term');
    var word = boot.querySelector('.bs-word'), rule = boot.querySelector('.bs-rule'), tag = boot.querySelector('.bs-start');
    var flash = boot.querySelector('.bs-flash'), dot = boot.querySelector('.bs-dot'), skipHint = boot.querySelector('.bs-skip'), cvs = boot.querySelector('.bs-cv');
    var alive = true, ended = false, timers = [], resolveDone, T = 0;
    var done = new Promise(function (r) { resolveDone = r; });
    function wait(ms) { return new Promise(function (r) { timers.push(setTimeout(r, ms)); }); }

    // ---- canvas: noise, the blast, and the emblem ----
    var w = scr.clientWidth || window.innerWidth, h = scr.clientHeight || window.innerHeight, dpr = Math.min(1.5, window.devicePixelRatio || 1);
    cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
    var ctx = cvs.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var SZ = Math.min(w * .5, h * .42), cx = w / 2, cy = h * .39, lx = cx - SZ / 2, ly = cy - SZ / 2;
    var L = null, RC = null, CC = null, GL = null, sd = 1;
    var logo = new Image();
    var logoReady = new Promise(function (res) { logo.onload = res; logo.onerror = res; });
    logo.src = '/hub/logo.png?v=4';
    logoReady.then(function () {
      if (!logo.naturalWidth) return;
      L = document.createElement('canvas'); L.width = L.height = Math.max(1, Math.round(SZ * dpr)); L.getContext('2d').drawImage(logo, 0, 0, L.width, L.height);
      RC = tintOf(L, '#ff3366'); CC = tintOf(L, '#22e5ff'); sd = L.width / SZ;
      // a soft halo: the emblem drawn tiny, then stretched back up
      var gl = document.createElement('canvas'), gn = Math.max(10, Math.round(SZ / 12)); gl.width = gl.height = gn; gl.getContext('2d').drawImage(logo, gn * .2, gn * .2, gn * .6, gn * .6); GL = tintOf(gl, '#2f7bff');
    });
    function tintOf(src, col) { var c = document.createElement('canvas'); c.width = src.width; c.height = src.height; var x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }

    var noiseUntil = -1, boomAt = -1, logoAt = -1, nextMicro = 0, t0 = null, REV = .8, dirty = false;
    function frame(now) {
      if (!alive) return;
      if (t0 === null) t0 = now;
      var t = T = (now - t0) / 1000;
      var busy = t < noiseUntil || (boomAt >= 0 && t - boomAt < 1.15) || (logoAt >= 0 && L);
      if (!busy) { if (dirty) { ctx.clearRect(0, 0, w, h); dirty = false; } requestAnimationFrame(frame); return; }
      dirty = true; ctx.clearRect(0, 0, w, h);
      if (t < noiseUntil) {
        for (var i = 0; i < 18; i++) { ctx.fillStyle = Math.random() < .5 ? 'rgba(56,189,248,.5)' : 'rgba(255,255,255,.35)'; ctx.fillRect(0, Math.random() * h, w, rand(1, 6)); }
      }
      if (boomAt >= 0 && t - boomAt < 1.15) {
        [[0, 9], [.12, 4]].forEach(function (rw) {
          var q = (t - boomAt - rw[0]) / 1.0; if (q <= 0 || q >= 1) return;
          ctx.strokeStyle = 'rgba(170,225,255,' + (1 - q) + ')'; ctx.lineWidth = rw[1] * (1 - q) + 1;
          ctx.beginPath(); ctx.arc(w / 2, h * .45, 10 + eOut(q) * Math.hypot(w, h) * .7, 0, Math.PI * 2); ctx.stroke();
        });
        var fl = 1 - (t - boomAt) / .28;
        if (fl > 0) { ctx.fillStyle = 'rgba(235,248,255,' + fl + ')'; ctx.fillRect(0, 0, w, h); }
      }
      if (logoAt >= 0 && L) drawLogo(t);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      requestAnimationFrame(frame);
    }

    function floorGlow(a) {
      if (a <= 0) return;
      ctx.save(); ctx.translate(cx, ly + SZ * 1.02); ctx.scale(1, .14);
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, SZ * .62);
      g.addColorStop(0, 'rgba(96,165,250,' + a + ')'); g.addColorStop(.5, 'rgba(37,99,235,' + (a * .4) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(-SZ, -SZ, SZ * 2, SZ * 2); ctx.restore();
    }

    // The emblem is drawn on by a scan beam, blooms once, then sits with a slow phosphor glow.
    function drawLogo(t) {
      var u = t - logoAt; if (u < 0) return;
      floorGlow(clamp((u - .35) / .6) * (.5 + .08 * Math.sin(t * 1.8)));
      if (u < REV) {
        var p = u / REV, by = SZ * (1 - Math.pow(1 - p, 2)), d = 8 * (1 - p);
        if (by > 1) {
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .55 * (1 - p);
          ctx.drawImage(RC, 0, 0, L.width, by * sd, lx - d, ly, SZ, by); ctx.drawImage(CC, 0, 0, L.width, by * sd, lx + d, ly, SZ, by);
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
          ctx.drawImage(L, 0, 0, L.width, by * sd, lx, ly, SZ, by);
          var hb = Math.min(by, SZ * .09);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .75;
          ctx.drawImage(L, 0, (by - hb) * sd, L.width, hb * sd, lx, ly + by - hb, SZ, hb);
        }
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
        var g = ctx.createLinearGradient(lx - SZ * .3, 0, lx + SZ * 1.3, 0);
        g.addColorStop(0, 'rgba(160,220,255,0)'); g.addColorStop(.5, 'rgba(225,245,255,.95)'); g.addColorStop(1, 'rgba(160,220,255,0)');
        ctx.fillStyle = g; ctx.fillRect(lx - SZ * .3, ly + by - 1.5, SZ * 1.6, 3);
        ctx.globalAlpha = .28; ctx.fillRect(lx - SZ * .3, ly + by - 9, SZ * 1.6, 18);
        return;
      }
      var v = u - REV, bloom = v < .7 ? Math.sin(clamp(v / .7) * Math.PI) : 0, sc = 1 + .03 * bloom, s2 = SZ * sc;
      var breathe = .08 * Math.sin(t * 1.8), rg = ctx.createRadialGradient(cx, cy, SZ * .1, cx, cy, SZ * .78 * sc);
      rg.addColorStop(0, 'rgba(47,123,255,' + (.26 + breathe + .3 * bloom) + ')'); rg.addColorStop(1, 'rgba(47,123,255,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; ctx.fillStyle = rg; ctx.fillRect(cx - SZ, cy - SZ, SZ * 2, SZ * 2);
      ctx.globalAlpha = .16 + breathe * .6 + .35 * bloom;
      ctx.drawImage(GL, cx - SZ * sc, cy - SZ * sc, SZ * 2 * sc, SZ * 2 * sc);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(L, cx - s2 / 2, cy - s2 / 2, s2, s2);
      if (bloom > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .4 * bloom; ctx.drawImage(L, cx - s2 / 2, cy - s2 / 2, s2, s2); }
      // a rare, tiny CRT hiccup keeps the glass feeling alive
      if (t > nextMicro + .07) nextMicro = t + rand(5, 9);
      else if (t > nextMicro) {
        var my = rand(0, SZ * .85), mh = rand(5, 16), mo = rand(-10, 10);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(lx - 14, ly + my, SZ + 28, mh);
        ctx.drawImage(L, 0, my * sd, L.width, mh * sd, lx + mo, ly + my, SZ, mh);
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .6;
        ctx.drawImage(RC, 0, my * sd, L.width, mh * sd, lx + mo - 4, ly + my, SZ, mh); ctx.drawImage(CC, 0, my * sd, L.width, mh * sd, lx + mo + 4, ly + my, SZ, mh);
      }
    }
    requestAnimationFrame(frame);

    // ---- terminal ----
    function render(lines, partial) { term.innerHTML = lines.join('\n') + (partial != null ? (lines.length ? '\n' : '') + partial : '') + '<span class="tc">\u2588</span>'; }
    function artSize() {
      var probe = document.createElement('span'); probe.className = 'art'; probe.style.fontSize = '20px'; probe.style.display = 'inline-block';
      probe.textContent = ART.reduce(function (a, b) { return b.length > a.length ? b : a; }, ''); term.appendChild(probe);
      var pw = probe.offsetWidth || 1; probe.remove();
      var base = parseFloat(getComputedStyle(term).fontSize) || 24;
      return Math.max(6, Math.min(base * 1.05, 20 * (term.clientWidth * .98) / pw));
    }
    function artBlock(n, fs, hot) {
      return '<span class="art' + (hot ? '' : ' lit') + '" style="font-size:' + fs.toFixed(2) + 'px">' + ART.slice(0, n).map(function (l, k) { return k === n - 1 && hot ? '<span class="hot">' + esc(l) + '</span>' : esc(l); }).join('\n') + '</span>';
    }

    // ---- wordmark: letters built once so each can land on its own ----
    word.textContent = '';
    var keys = 'SCROLLHUB'.split('').map(function (ch, i) { var s = document.createElement('span'); s.className = 'k' + (i >= 6 ? ' h' : ''); s.textContent = ch; word.appendChild(s); return s; });
    function typeWord(n, instant) { keys.forEach(function (k, i) { if (i < n && !k.classList.contains('in')) { k.classList.add('in'); if (instant) k.classList.add('now'); } k.classList.toggle('last', i === n - 1); }); }
    function finishBrand() { keys.forEach(function (k) { k.classList.remove('last'); }); rule.classList.add('show'); tag.textContent = 'SYSTEM READY'; tag.className = 'bs-start show'; }

    function endState() {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout); timers = [];
      try { [scr, flash, dot].forEach(function (el) { el.getAnimations().forEach(function (a) { a.finish(); }); }); } catch (e) {}
      scr.style.transform = 'none'; flash.style.opacity = '0'; dot.style.opacity = '0'; scr.classList.add('on');
      term.style.opacity = '0'; skipHint.classList.remove('show');
      noiseUntil = -1; boomAt = -1; logoAt = T - 5; nextMicro = T + 4;
      typeWord(9, true); finishBrand();
      resolveDone();
    }

    async function full() {
      dot.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)', offset: .6 }, { opacity: 0, transform: 'scale(3,.2)' }], { duration: 420, easing: 'ease-out', fill: 'both' });
      scr.animate([
        { transform: 'scale(0,.004)' },
        { transform: 'scale(1,.004)', offset: .4 },
        { transform: 'scale(1,1.03)', offset: .82 },
        { transform: 'scale(1,1)' }
      ], { duration: 820, delay: 300, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
      flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 700, fill: 'both' });
      timers.push(setTimeout(function () { if (!ended) skipHint.classList.add('show'); }, 1600));
      await wait(1150); scr.classList.add('on');

      var lines = [];
      for (var li = 0; li < LINES.length; li++) {
        var txt = LINES[li][0], kind = LINES[li][1], s = '';
        for (var c = 0; c < txt.length; c++) { s += txt[c]; render(lines, kind === 'hd' ? '<span class="hd">' + s + '</span>' : esc(s)); await wait(kind === 'hd' ? 26 : 15); }
        if (kind === 'ok') {
          var dots = '', nd = Math.max(2, 26 - txt.length);
          for (var q = 0; q < nd; q++) { dots += '.'; render(lines, esc(s) + '<span class="dim">' + dots + '</span>'); await wait(6); }
          await wait(110);
          lines.push(esc(s) + '<span class="dim">' + dots + '</span> <span class="ok">OK</span>'); render(lines, null); await wait(90);
        } else { lines.push(kind === 'hd' ? '<span class="hd">' + s + '</span>' : s); render(lines, null); await wait(110); }
      }
      await wait(260);

      // BOOM
      boomAt = T; noiseUntil = T + .45; term.classList.add('blast');
      scr.animate([
        { transform: 'translate(0,0) scale(1)' }, { transform: 'translate(-14px,9px) scale(1.035)', offset: .1 }, { transform: 'translate(12px,-10px) scale(1.02)', offset: .25 },
        { transform: 'translate(-8px,5px) scale(1.01)', offset: .45 }, { transform: 'translate(5px,-3px)', offset: .7 }, { transform: 'translate(0,0) scale(1)' }
      ], { duration: 520, easing: 'ease-out' });
      await wait(240); term.style.opacity = '0';
      await wait(420);

      // the terminal comes back and mounts the proxy
      term.classList.remove('blast'); lines = []; render(lines, ''); term.style.opacity = '1';
      var fs = artSize(), cmd = '> mount proxy', s2 = '';
      await wait(160);
      for (var c2 = 0; c2 < cmd.length; c2++) { s2 += cmd[c2]; render(lines, esc(s2)); await wait(30); }
      lines.push(esc(s2)); render(lines, null); await wait(200);
      for (var r = 1; r <= ART.length; r++) { render(lines.concat([artBlock(r, fs, true)]), null); await wait(ART[r - 1] ? 55 : 30); }
      lines.push(artBlock(ART.length, fs, false)); render(lines, null);
      await wait(800);
      var cmd2 = '> launch scrollhub', s3 = '';
      for (var c3 = 0; c3 < cmd2.length; c3++) { s3 += cmd2[c3]; render(lines, esc(s3)); await wait(28); }
      await wait(380);

      // emblem
      term.classList.add('blast'); noiseUntil = T + .22;
      await wait(220); term.style.opacity = '0';
      await logoReady; if (ended) return; logoAt = T; nextMicro = T + 6;
      await wait(900);
      for (var wi = 1; wi <= 9; wi++) { typeWord(wi); await wait(75); }
      skipHint.classList.remove('show');
      await wait(650); finishBrand();
      await wait(550);
      ended = true; resolveDone();
    }

    async function quick() {
      scr.animate([{ transform: 'scale(1,.004)' }, { transform: 'scale(1,1)' }], { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
      flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'both' });
      scr.classList.add('on'); term.style.opacity = '0';
      await wait(160); await logoReady; if (ended) return; logoAt = T; nextMicro = T + 6;
      await wait(450); typeWord(9, true); finishBrand();
      await wait(650);
      ended = true; resolveDone();
    }

    if (opts.still) { endState(); }
    else (opts.quick ? quick() : full()).catch(function () { endState(); });

    return {
      done: done,
      skip: function () { if (!ended) endState(); },
      waiting: function () { tag.textContent = 'LOADING'; tag.className = 'bs-start show wait'; },
      exit: function () {
        skipHint.classList.remove('show');
        if (opts.still) { alive = false; return Promise.resolve(); }
        flash.animate([{ opacity: 0 }, { opacity: 1, offset: .55 }, { opacity: 1 }], { duration: 440, fill: 'forwards' });
        var a = scr.animate([
          { transform: 'scale(1,1)' },
          { transform: 'scale(1,.004)', offset: .6 },
          { transform: 'scale(0,.004)' }
        ], { duration: 440, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' });
        return new Promise(function (res) { a.onfinish = function () { alive = false; res(); }; setTimeout(function () { alive = false; res(); }, 700); });
      }
    };
  };
})();
