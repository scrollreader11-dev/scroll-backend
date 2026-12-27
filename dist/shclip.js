/* ScrollHub clips: keeps the last 15 seconds of a game's canvas, and turns them into an MP4 you can
   download or share as a link (/clip/<id>). Press F8 or the 🎬 button.
   Uses the browser's own video encoder (WebCodecs) with a keyframe every second, so the buffer can be
   cut anywhere, and mp4-muxer (MIT, vendor/mp4-muxer.js) to write the file. No sound: canvas only.
   SHClip.attach({ canvas: () => el, game: 'bedwars', label: () => 'Starship Traitor', canClip: () => true }) */
(function () {
  'use strict';
  if (window.SHClip) return;
  var C = window.SHClip = { supported: typeof window.VideoEncoder === 'function' && typeof window.VideoFrame === 'function' };
  var KEEP = 15, FPS = 30, opt = null, enc = null, cfg = null, chunks = [], meta = null, t0 = 0, n = 0, timer = 0, off = null, offG = null, W = 0, H = 0, busy = false, failed = false;
  function prefOff() { try { return localStorage.getItem('sh_clips') === 'off'; } catch (e) { return false; } }
  C.enabled = function () { return C.supported && !prefOff() && !failed; };
  C.setEnabled = function (v) { try { localStorage.setItem('sh_clips', v ? 'on' : 'off'); } catch (e) {} if (v) start(); else stop(); };

  function size(cv) {
    var w = cv.width, h = cv.height, s = Math.min(1, 1280 / w, 720 / h);
    return [Math.max(2, Math.round(w * s / 2) * 2), Math.max(2, Math.round(h * s / 2) * 2)];
  }
  function stop() { clearInterval(timer); timer = 0; if (enc) { try { enc.close(); } catch (e) {} } enc = null; chunks = []; meta = null; }
  function start() {
    if (!opt || !C.enabled() || timer) return;
    timer = setInterval(grab, 1000 / FPS);
  }
  function setup(w, h) {
    stop(); W = w; H = h; chunks = []; meta = null; n = 0; t0 = performance.now();
    cfg = { codec: 'avc1.42E01F', width: w, height: h, bitrate: Math.round(2.2e6 * (w * h) / (1280 * 720)) + 600000, framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' } };
    if (w * h > 1280 * 720) cfg.codec = 'avc1.4D0028';
    enc = new VideoEncoder({
      output: function (chunk, md) {
        if (md && md.decoderConfig) meta = md;
        var buf = new Uint8Array(chunk.byteLength); chunk.copyTo(buf);
        chunks.push({ type: chunk.type, ts: chunk.timestamp, dur: chunk.duration || Math.round(1e6 / FPS), data: buf });
        // keep about KEEP seconds, always starting from a keyframe
        var cut = chunk.timestamp - (KEEP + 1) * 1e6, i = 0; while (i < chunks.length && chunks[i].ts < cut) i++;
        while (i < chunks.length && chunks[i].type !== 'key') i++;
        if (i > 0 && i < chunks.length) chunks.splice(0, i);
      },
      error: function () { failed = true; stop(); }
    });
    enc.configure(cfg);
    timer = timer || setInterval(grab, 1000 / FPS);
  }
  function grab() {
    if (!opt || document.hidden || busy) return;
    var cv = opt.canvas && opt.canvas(); if (!cv || !cv.width || !cv.height) return;
    if (opt.recording && !opt.recording()) return;
    var sz = size(cv);
    if (!enc || sz[0] !== W || sz[1] !== H) { try { setup(sz[0], sz[1]); } catch (e) { failed = true; stop(); return; } }
    if (enc.encodeQueueSize > 4) return;   // the machine can't keep up: skip a frame rather than lag the game
    var src = cv;
    if (sz[0] !== cv.width || sz[1] !== cv.height) { if (!off) { off = document.createElement('canvas'); offG = off.getContext('2d'); } off.width = sz[0]; off.height = sz[1]; offG.drawImage(cv, 0, 0, sz[0], sz[1]); src = off; }
    var ts = Math.round((performance.now() - t0) * 1000);
    try { var f = new VideoFrame(src, { timestamp: ts }); enc.encode(f, { keyFrame: n % FPS === 0 }); f.close(); n++; } catch (e) {}
  }

  // ---------- make the file ----------
  function build() {
    if (!enc || !meta || chunks.length < FPS) return Promise.reject(new Error('Play for a few more seconds first, then clip it.'));
    return enc.flush().then(function () {
      var list = chunks.slice(), first = list.findIndex(function (c) { return c.type === 'key'; }); if (first < 0) throw new Error('Nothing to clip yet.');
      list = list.slice(first);
      var base = list[0].ts, mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: FPS }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
      list.forEach(function (c, i) { var ec = new EncodedVideoChunk({ type: c.type, timestamp: c.ts - base, duration: c.dur, data: c.data }); mux.addVideoChunk(ec, i === 0 ? meta : undefined); });
      mux.finalize();
      return { blob: new Blob([mux.target.buffer], { type: 'video/mp4' }), secs: (list[list.length - 1].ts - base) / 1e6 };
    });
  }
  function thumb() { var cv = opt.canvas(), t = document.createElement('canvas'), s = Math.min(1, 640 / cv.width); t.width = Math.round(cv.width * s); t.height = Math.round(cv.height * s); t.getContext('2d').drawImage(cv, 0, 0, t.width, t.height); return new Promise(function (r) { t.toBlob(r, 'image/jpeg', .8); }); }

  // ---------- UI ----------
  function css() {
    if (document.getElementById('shclipCss')) return;
    var s = document.createElement('style'); s.id = 'shclipCss';
    s.textContent = '.shclip-btn{position:fixed;z-index:2147482980;width:50px;height:50px;border-radius:50%;border:3px solid #1b1636;background:#ff5d8f;font-size:22px;display:grid;place-items:center;box-shadow:0 5px 0 #1b1636;cursor:pointer;touch-action:manipulation}.shclip-btn.rec::after{content:"";position:absolute;top:4px;right:4px;width:9px;height:9px;border-radius:50%;background:#ff1744;box-shadow:0 0 0 2px #1b1636;animation:shclipB 1.6s infinite}@keyframes shclipB{50%{opacity:.25}}' +
      '#shclipM{position:fixed;inset:0;z-index:2147483300;display:grid;place-items:center;background:rgba(6,4,16,.75);padding:16px;font-family:Fredoka,system-ui,sans-serif;color:#efe9ff}#shclipM .box{width:min(720px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:22px;background:linear-gradient(180deg,#241a4a,#150f2e);border:3px solid #1b1636;box-shadow:0 0 0 2px #5b3fa8 inset,0 24px 60px rgba(0,0,0,.6);padding:16px}' +
      '#shclipM h2{margin:0 0 10px;font-size:22px;display:flex;justify-content:space-between;align-items:center}#shclipM h2 button{border:0;width:36px;height:36px;border-radius:12px;background:#3a2c6e;color:#fff;font-size:18px;cursor:pointer}#shclipM video{width:100%;border-radius:14px;background:#000;display:block}' +
      '#shclipM input{width:100%;box-sizing:border-box;margin-top:12px;border-radius:12px;border:2px solid #3e3180;background:#1d1640;color:#fff;padding:10px 12px;font:600 15px Fredoka,system-ui,sans-serif}#shclipM .row{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;align-items:center}' +
      '#shclipM .row button,#shclipM .row a{border:0;border-radius:14px;padding:11px 16px;font:800 15px Fredoka,system-ui,sans-serif;cursor:pointer;text-decoration:none;display:inline-block}#shclipM .go{background:#ffd166;color:#1b1636;box-shadow:0 4px 0 #1b1636}#shclipM .alt{background:#33286a;color:#efe9ff}#shclipM .go[disabled]{opacity:.5}' +
      '#shclipM .link{display:flex;gap:8px;margin-top:12px}#shclipM .link input{margin:0}#shclipM .msg{margin-top:10px;font-size:14px;color:#b9aee6}#shclipM .msg.bad{color:#ff9fae}#shclipM .msg.good{color:#9ff0c0}' +
      '.shclip-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483301;padding:10px 16px;border-radius:14px;background:#1d1640;border:2px solid #5b3fa8;color:#fff;font:700 14px Fredoka,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4)}';
    document.head.appendChild(s);
  }
  function toast(t) { css(); var d = document.createElement('div'); d.className = 'shclip-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3200); }
  C.clip = function () {
    if (!C.supported) { toast('Clips need a newer browser (Chrome, Edge or Safari 17).'); return; }
    if (!C.enabled()) { toast('Clips are turned off in Settings.'); return; }
    if (busy || document.getElementById('shclipM')) return;
    busy = true;
    var game = (opt.label && opt.label()) || opt.game || 'ScrollHub';
    Promise.all([build(), thumb()]).then(function (r) { busy = false; show(r[0].blob, r[1], r[0].secs, game); }, function (e) { busy = false; toast(e.message || 'Could not make the clip.'); });
  };
  function show(blob, jpg, secs, game) {
    css();
    var url = URL.createObjectURL(blob), m = document.createElement('div'); m.id = 'shclipM'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Your clip');
    m.innerHTML = '<div class="box"><h2>Your clip · ' + Math.round(secs) + 's <button type="button" aria-label="Close">✕</button></h2><video controls autoplay loop muted playsinline></video><input type="text" maxlength="60" aria-label="Clip title"><div class="row"><button type="button" class="go">Get a share link</button><a class="alt" download>Download</a></div><div class="out"></div><div class="msg">Share links work for anyone you send them to. Only share clips you’re happy for people to see.</div></div>';
    m.querySelector('video').src = url; var ti = m.querySelector('input'); ti.value = game + ' clip';
    var dl = m.querySelector('a[download]'); dl.href = url; dl.download = 'scrollhub-' + String(game).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-clip.mp4';
    document.body.appendChild(m);
    function close() { m.remove(); URL.revokeObjectURL(url); removeEventListener('keydown', kd, true); }
    function kd(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    addEventListener('keydown', kd, true);
    m.querySelector('h2 button').addEventListener('click', close); m.addEventListener('click', function (e) { if (e.target === m) close(); });
    var go = m.querySelector('.go'), msg = m.querySelector('.msg'), outEl = m.querySelector('.out');
    go.addEventListener('click', function () {
      go.disabled = true; msg.className = 'msg'; msg.textContent = 'Uploading ' + (blob.size / 1048576).toFixed(1) + ' MB…';
      var gk = typeof opt.game === 'function' ? opt.game() : opt.game;
      fetch('/api/clips?game=' + encodeURIComponent(gk || '') + '&title=' + encodeURIComponent(ti.value.slice(0, 60)) + '&secs=' + Math.round(secs) + '&w=' + W + '&h=' + H, { method: 'POST', credentials: 'include', headers: { 'content-type': 'video/mp4' }, body: blob }).then(function (r) { return r.json(); }).then(function (r) {
        if (!r.ok) throw new Error(r.message || 'Upload failed.');
        return fetch('/api/clips/' + r.id + '/thumb', { method: 'POST', credentials: 'include', headers: { 'content-type': 'image/jpeg' }, body: jpg }).then(function () { return r; });
      }).then(function (r) {
        var link = location.origin + '/clip/' + r.id;
        outEl.innerHTML = '<div class="link"><input type="text" readonly aria-label="Share link"><button type="button" class="go">Copy</button></div>';
        var li = outEl.querySelector('input'); li.value = link; li.addEventListener('focus', function () { li.select(); });
        outEl.querySelector('button').addEventListener('click', function () { (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { msg.className = 'msg good'; msg.textContent = 'Link copied. Paste it anywhere.'; }, function () { li.select(); msg.textContent = 'Press Ctrl+C to copy it.'; }); });
        go.style.display = 'none'; msg.className = 'msg good'; msg.textContent = 'Your clip is up. Find all your clips in Settings > App.';
      }).catch(function (e) { go.disabled = false; msg.className = 'msg bad'; msg.textContent = e.message || 'Upload failed. Try again.'; });
    });
  }
  C.attach = function (o) {
    opt = o; css();
    if (!C.supported) return;
    start();
    addEventListener('keydown', function (e) { if (e.key === 'F8' && !e.repeat) { e.preventDefault(); if (!o.canClip || o.canClip()) C.clip(); } }, true);
    if (o.button !== false) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'shclip-btn rec'; b.textContent = '🎬'; b.title = 'Clip the last 15 seconds (F8)'; b.setAttribute('aria-label', 'Clip the last 15 seconds');
      var pos = o.button || { left: '14px', bottom: '230px' }; for (var k in pos) b.style[k] = pos[k];
      b.addEventListener('click', function () { if (!o.canClip || o.canClip()) C.clip(); });
      document.body.appendChild(b); C.button = b;
      setInterval(function () { b.style.display = C.enabled() && (!o.showButton || o.showButton()) ? '' : 'none'; }, 600);
    }
  };
})();
