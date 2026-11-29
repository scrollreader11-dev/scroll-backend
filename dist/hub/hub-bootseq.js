/* ScrollHub Hub: the launch sequence. A CRT tube powers on, boots ScrollHub OS, loads the proxy, games and scrolls,
   blows up, prints PROXY MOUNTED in block letters and glitches the emblem onto the glass.
   Hub.bootSeq({ quick, still }) -> { done, skip(), waiting(), exit() }
     done      resolves once the emblem and wordmark are on screen (or right away when skipped)
     skip()    jumps to the end state
     waiting() shows a blinking LOADING line while the hub data is still arriving
     exit()    switches the tube off; resolves when the screen has collapsed */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub) return;

  var GLYPH = {
    P: ['██████╗ ', '██╔══██╗', '██████╔╝', '██╔═══╝ ', '██║     ', '╚═╝     '],
    R: ['██████╗ ', '██╔══██╗', '██████╔╝', '██╔══██╗', '██║  ██║', '╚═╝  ╚═╝'],
    O: [' ██████╗ ', '██╔═══██╗', '██║   ██║', '██║   ██║', '╚██████╔╝', ' ╚═════╝ '],
    X: ['██╗  ██╗', '╚██╗██╔╝', ' ╚███╔╝ ', ' ██╔██╗ ', '██╔╝ ██╗', '╚═╝  ╚═╝'],
    Y: ['██╗   ██╗', '╚██╗ ██╔╝', ' ╚████╔╝ ', '  ╚██╔╝  ', '   ██║   ', '   ╚═╝   '],
    M: ['███╗   ███╗', '████╗ ████║', '██╔████╔██║', '██║╚██╔╝██║', '██║ ╚═╝ ██║', '╚═╝     ╚═╝'],
    U: ['██╗   ██╗', '██║   ██║', '██║   ██║', '██║   ██║', '╚██████╔╝', ' ╚═════╝ '],
    N: ['███╗   ██╗', '████╗  ██║', '██╔██╗ ██║', '██║╚██╗██║', '██║ ╚████║', '╚═╝  ╚═══╝'],
    T: ['████████╗', '╚══██╔══╝', '   ██║   ', '   ██║   ', '   ██║   ', '   ╚═╝   '],
    E: ['███████╗', '██╔════╝', '█████╗  ', '██╔══╝  ', '███████╗', '╚══════╝'],
    D: ['██████╗ ', '██╔══██╗', '██║  ██║', '██║  ██║', '██████╔╝', '╚═════╝ ']
  };
  function banner(word) { var rows = []; for (var r = 0; r < 6; r++) rows.push(word.split('').map(function (c) { return GLYPH[c][r]; }).join('')); return rows; }
  function bannerLines() {
    var top = banner('PROXY'), bot = banner('MOUNTED'), pad = new Array(Math.floor((bot[0].length - top[0].length) / 2) + 1).join(' ');
    return top.map(function (l) { return pad + l; }).concat([''], bot);
  }
  var LINES = [['SCROLLHUB OS  v3.1', 'hd'], ['', ''], ['> loading proxy', 'ok'], ['> loading games', 'ok'], ['> loading scrolls', 'ok']];

  function rand(a, b) { return a + Math.random() * (b - a); }
  function eOut(t) { return 1 - Math.pow(1 - t, 3); }

  Hub.bootSeq = function (opts) {
    opts = opts || {};
    var boot = document.getElementById('boot');
    var scr = boot.querySelector('.bs-screen'), term = boot.querySelector('.bs-term'), art = boot.querySelector('.bs-art'), pre = art.querySelector('pre');
    var word = boot.querySelector('.bs-word'), start = boot.querySelector('.bs-start'), flash = boot.querySelector('.bs-flash'), dot = boot.querySelector('.bs-dot');
    var skipHint = boot.querySelector('.bs-skip'), cvs = boot.querySelector('.bs-cv');
    var alive = true, ended = false, timers = [], resolveDone, T = 0;
    var done = new Promise(function (r) { resolveDone = r; });
    function wait(ms) { return new Promise(function (r) { timers.push(setTimeout(r, ms)); }); }

    // ---- canvas: noise, the blast, and the emblem glitching in ----
    var w = scr.clientWidth || window.innerWidth, h = scr.clientHeight || window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    cvs.width = Math.round(w * dpr); cvs.height = Math.round(h * dpr);
    var ctx = cvs.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var SZ = Math.min(w * .52, h * .46), lx = w / 2 - SZ / 2, ly = h * .41 - SZ / 2;
    var L = null, RC = null, CC = null, sd = 1;
    var logo = new Image();
    var logoReady = new Promise(function (res) { logo.onload = res; logo.onerror = res; });
    logo.src = '/hub/logo.png?v=4';
    logoReady.then(function () {
      if (!logo.naturalWidth) return;
      L = document.createElement('canvas'); L.width = L.height = Math.max(1, Math.round(SZ * dpr)); L.getContext('2d').drawImage(logo, 0, 0, L.width, L.height);
      RC = tintOf(L, '#ff3366'); CC = tintOf(L, '#22e5ff'); sd = L.width / SZ;
    });
    function tintOf(src, col) { var c = document.createElement('canvas'); c.width = src.width; c.height = src.height; var x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); return c; }

    var noiseUntil = -1, boomAt = -1, logoAt = -1, nextMicro = 0, t0 = null;
    function frame(now) {
      if (!alive) return;
      if (t0 === null) t0 = now;
      var t = T = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      if (t < noiseUntil) {
        for (var i = 0; i < 18; i++) { ctx.fillStyle = Math.random() < .5 ? 'rgba(56,189,248,.5)' : 'rgba(255,255,255,.35)'; ctx.fillRect(0, Math.random() * h, w, rand(1, 6)); }
      }
      if (boomAt >= 0) {
        var bu = (t - boomAt) / 1.1;
        if (bu < 1) {
          [[0, 9], [.12, 4]].forEach(function (rw) {
            var q = (t - boomAt - rw[0]) / 1.0; if (q <= 0 || q >= 1) return;
            ctx.strokeStyle = 'rgba(170,225,255,' + (1 - q) + ')'; ctx.lineWidth = rw[1] * (1 - q) + 1;
            ctx.beginPath(); ctx.arc(w / 2, h * .45, 10 + eOut(q) * Math.hypot(w, h) * .7, 0, Math.PI * 2); ctx.stroke();
          });
          var fl = Math.max(0, 1 - (t - boomAt) / .28);
          if (fl > 0) { ctx.fillStyle = 'rgba(235,248,255,' + fl + ')'; ctx.fillRect(0, 0, w, h); }
        }
      }
      if (logoAt >= 0 && L) drawLogo(t);
      requestAnimationFrame(frame);
    }
    function drawLogo(t) {
      var u = (t - logoAt) / .95, I = Math.max(0, 1 - u);
      if (u < 1) {
        if (Math.random() < .15 * I) return;
        var nb = 16, bh = SZ / nb, dd = 12 * I + 1.2;
        for (var b = 0; b < nb; b++) {
          var off = Math.random() < .55 * I ? rand(-1, 1) * SZ * .45 * I : 0, sy = b * bh;
          ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
          ctx.drawImage(L, 0, sy * sd, L.width, bh * sd, lx + off, ly + sy, SZ, bh);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .75;
          ctx.drawImage(RC, 0, sy * sd, L.width, bh * sd, lx + off - dd, ly + sy, SZ, bh);
          ctx.drawImage(CC, 0, sy * sd, L.width, bh * sd, lx + off + dd, ly + sy, SZ, bh);
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        if (I > .3) for (var n = 0; n < 4; n++) { ctx.fillStyle = 'rgba(120,220,255,.35)'; ctx.fillRect(rand(0, w * .6), rand(0, h), rand(40, w * .5), rand(1, 3)); }
        return;
      }
      var micro = t > nextMicro && t < nextMicro + .09;
      if (t > nextMicro + .09) nextMicro = t + rand(1.8, 3.6);
      var md = micro ? 8 : 2.2;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = micro ? .8 : .55;
      ctx.drawImage(RC, lx - md, ly, SZ, SZ); ctx.drawImage(CC, lx + md, ly, SZ, SZ);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(L, lx, ly, SZ, SZ);
      if (micro) {
        var my = rand(0, SZ * .8), mh = rand(6, 22);
        ctx.clearRect(lx - 30, ly + my, SZ + 60, mh);
        ctx.drawImage(L, 0, my * sd, L.width, mh * sd, lx + rand(-30, 30), ly + my, SZ, mh);
      }
    }
    requestAnimationFrame(frame);

    // ---- the PROXY MOUNTED banner, sized so its widest row fits the glass ----
    var rows = bannerLines();
    function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
    pre.textContent = rows.join('\n'); pre.style.fontSize = '20px'; pre.style.width = 'auto';
    var fullW = pre.scrollWidth || 1, fit = Math.min(1, (w * (w < 600 ? .95 : .9)) / fullW), fs = Math.max(5, 20 * fit);
    pre.style.fontSize = fs.toFixed(2) + 'px'; pre.style.width = Math.ceil(fullW * fs / 20) + 'px'; pre.textContent = '';

    function render(done2, partial) { term.innerHTML = done2.join('\n') + (partial != null ? (done2.length ? '\n' : '') + partial : '') + '<span class="tc">█</span>'; }
    function typeWord(n) { word.innerHTML = 'SCROLLHUB'.slice(0, n) + '<span class="cur"></span>'; }

    function endState() {
      if (ended) return; ended = true;
      timers.forEach(clearTimeout); timers = [];
      try { scr.getAnimations().forEach(function (a) { a.finish(); }); flash.getAnimations().forEach(function (a) { a.finish(); }); dot.getAnimations().forEach(function (a) { a.finish(); }); } catch (e) {}
      scr.style.transform = 'none'; flash.style.opacity = '0'; dot.style.opacity = '0'; scr.classList.add('on');
      term.style.opacity = '0'; art.classList.add('gone'); art.style.opacity = '0'; skipHint.classList.remove('show');
      noiseUntil = -1; boomAt = -1; logoAt = T - 5; nextMicro = T + 2.5;
      typeWord(9);
      resolveDone();
    }

    async function full() {
      dot.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)', offset: .6 }, { opacity: 0, transform: 'scale(3,.2)' }], { duration: 420, easing: 'ease-out', fill: 'both' });
      scr.animate([
        { transform: 'scale(0,.004)', filter: 'brightness(6)' },
        { transform: 'scale(1,.004)', filter: 'brightness(6)', offset: .4 },
        { transform: 'scale(1,1.03)', filter: 'brightness(1.8)', offset: .82 },
        { transform: 'scale(1,1)', filter: 'brightness(1)' }
      ], { duration: 820, delay: 300, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
      flash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 700, fill: 'both' });
      timers.push(setTimeout(function () { if (!ended) skipHint.classList.add('show'); }, 1600));
      await wait(1150); scr.classList.add('on');

      var lines = [];
      for (var li = 0; li < LINES.length; li++) {
        var txt = LINES[li][0], kind = LINES[li][1], s = '';
        for (var c = 0; c < txt.length; c++) { s += txt[c]; render(lines, kind === 'hd' ? '<span class="hd">' + s + '</span>' : s); await wait(kind === 'hd' ? 26 : 15); }
        if (kind === 'ok') {
          var dots = '', nd = Math.max(2, 26 - txt.length);
          for (var q = 0; q < nd; q++) { dots += '.'; render(lines, s + '<span class="dim">' + dots + '</span>'); await wait(6); }
          await wait(110);
          lines.push(s + '<span class="dim">' + dots + '</span> <span class="ok">OK</span>'); render(lines, null); await wait(90);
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
      await wait(360);

      // PROXY MOUNTED
      art.style.opacity = '1';
      for (var r = 0; r < rows.length; r++) {
        pre.innerHTML = rows.slice(0, r + 1).map(function (l, k) { return k === r ? '<span class="hot">' + esc(l) + '</span>' : esc(l); }).join('\n');
        await wait(rows[r] ? 38 : 20);
      }
      pre.textContent = rows.join('\n'); art.classList.add('pulse');
      await wait(1250);

      // emblem
      art.classList.add('gone'); noiseUntil = T + .2;
      await wait(220); art.style.opacity = '0';
      await logoReady; if (ended) return; logoAt = T; nextMicro = T + 3.2;
      await wait(1050);
      for (var wi = 1; wi <= 9; wi++) { typeWord(wi); await wait(70); }
      skipHint.classList.remove('show');
      await wait(250);
      ended = true; resolveDone();
    }

    async function quick() {
      scr.animate([{ transform: 'scale(1,.004)', filter: 'brightness(5)' }, { transform: 'scale(1,1)', filter: 'brightness(1)' }], { duration: 320, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
      scr.classList.add('on'); term.style.opacity = '0';
      await wait(180); await logoReady; if (ended) return; logoAt = T + .55 - .95; nextMicro = T + 2.5;
      typeWord(9);
      await wait(520);
      ended = true; resolveDone();
    }

    if (opts.still) { endState(); }
    else (opts.quick ? quick() : full()).catch(function () { endState(); });

    return {
      done: done,
      skip: function () { if (!ended) endState(); },
      waiting: function () { start.textContent = 'LOADING'; start.classList.add('show'); },
      exit: function () {
        start.classList.remove('show'); skipHint.classList.remove('show');
        if (opts.still) { alive = false; return Promise.resolve(); }
        var a = scr.animate([
          { transform: 'scale(1,1)', filter: 'brightness(1)' },
          { transform: 'scale(1,.004)', filter: 'brightness(4)', offset: .6 },
          { transform: 'scale(0,.004)', filter: 'brightness(6)' }
        ], { duration: 440, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' });
        return new Promise(function (res) { a.onfinish = function () { alive = false; res(); }; setTimeout(function () { alive = false; res(); }, 700); });
      }
    };
  };
})();
