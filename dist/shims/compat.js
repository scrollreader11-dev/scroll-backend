/* ScrollHub compatibility shims, loaded first on the main pages.
   1. Plain http:// pages lose some browser features (randomUUID, clipboard); fill them in.
   2. iPads: detect touch properly (iPadOS reports itself as a Mac, and a trackpad case
      makes it say "fine pointer"), stop accidental zoom and text selection in games. */
(function () {
  var w = window, d = document, n = navigator;
  try {
    if (w.crypto && !w.crypto.randomUUID && w.crypto.getRandomValues) {
      w.crypto.randomUUID = function () {
        var b = w.crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
        var h = []; for (var i = 0; i < 16; i++) h.push((b[i] + 256).toString(16).slice(1));
        return h.slice(0, 4).join('') + '-' + h.slice(4, 6).join('') + '-' + h.slice(6, 8).join('') + '-' + h.slice(8, 10).join('') + '-' + h.slice(10).join('');
      };
    }
  } catch (e) {}
  function copyFallback(text) {
    return new Promise(function (res, rej) {
      try {
        var t = d.createElement('textarea'); t.value = String(text); t.setAttribute('readonly', '');
        t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
        d.body.appendChild(t); t.focus(); t.select(); t.setSelectionRange(0, t.value.length);
        var ok = d.execCommand('copy'); d.body.removeChild(t); ok ? res() : rej(new Error('copy failed'));
      } catch (e) { rej(e); }
    });
  }
  try {
    if (!n.clipboard) { try { Object.defineProperty(n, 'clipboard', { value: {}, configurable: true }); } catch (e) {} }
    if (n.clipboard && !n.clipboard.writeText) n.clipboard.writeText = copyFallback;
    else if (n.clipboard && !w.isSecureContext) { var orig = n.clipboard.writeText.bind(n.clipboard); n.clipboard.writeText = function (t) { return orig(t).catch(function () { return copyFallback(t); }); }; }
  } catch (e) {}
  var ua = n.userAgent || '';
  var ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && (n.maxTouchPoints || 0) > 1);
  var coarse = false; try { coarse = w.matchMedia('(pointer: coarse)').matches || w.matchMedia('(any-pointer: coarse)').matches; } catch (e) {}
  var primaryCoarse = false; try { primaryCoarse = w.matchMedia('(pointer: coarse)').matches && !w.matchMedia('(hover: hover)').matches; } catch (e) {}
  var touch = ipad || /iPhone|iPod|Android/.test(ua) || (primaryCoarse && (n.maxTouchPoints || 0) > 0);
  w.SH_IPAD = ipad; w.SH_TOUCH = touch;
  // Battery saver for the whole site: on by default on iPads and phones, off on
  // computers. Draws animations at most 30 times a second and at a lower
  // sharpness, which is most of the power a page uses. Turned off or on in
  // Settings (stored as sh_saver: '1' on, '0' off).
  var saver = touch; try { var sv = localStorage.getItem('sh_saver'); if (sv === '1' || sv === '0') saver = sv === '1'; } catch (e) {}
  w.SH_SAVER = saver;
  if (saver) {
    try { var realDpr = w.devicePixelRatio || 1; if (realDpr > 1.25) Object.defineProperty(w, 'devicePixelRatio', { get: function () { return 1.25; }, configurable: true }); } catch (e) {}
    try {
      var rr = w.requestAnimationFrame.bind(w), q = new Map(), nid = 0, pend = 0, lastT = 0;
      var tick = function (t) {
        pend = 0;
        if (t - lastT < 30) { pend = rr(tick); return; }
        lastT = t; var cbs = q; q = new Map();
        cbs.forEach(function (f) { try { f(t); } catch (e) { setTimeout(function () { throw e; }); } });
      };
      w.requestAnimationFrame = function (f) { var i = ++nid; q.set(i, f); if (!pend) pend = rr(tick); return i; };
      w.cancelAnimationFrame = function (i) { q.delete(i); };
      w.SH_SAVER_RAF = true;
    } catch (e) {}
  }
  var root = d.documentElement;
  if (touch) root.classList.add('sh-touch');
  if (ipad) root.classList.add('sh-ipad');
  var game = /^\/(arcade|casino)(\/|$)/.test(location.pathname);
  var css = game
    ? 'html.sh-touch,html.sh-touch body{-webkit-tap-highlight-color:transparent;touch-action:manipulation}' +
      'html.sh-touch canvas{touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
      'html.sh-touch button,html.sh-touch .btn{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}'
    : 'html.sh-touch a,html.sh-touch button,html.sh-touch [role=button]{touch-action:manipulation;-webkit-tap-highlight-color:transparent}';
  try { var s = d.createElement('style'); s.textContent = css; (d.head || root).appendChild(s); } catch (e) {}
  if (game && touch) { d.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false }); }
  try {
    var E = Element.prototype;
    if (!E.requestFullscreen && E.webkitRequestFullscreen) E.requestFullscreen = function () { var r = this.webkitRequestFullscreen(); return r && r.then ? r : Promise.resolve(); };
    if (!d.exitFullscreen && d.webkitExitFullscreen) d.exitFullscreen = function () { d.webkitExitFullscreen(); return Promise.resolve(); };
    if (!('fullscreenElement' in d) && 'webkitFullscreenElement' in d) Object.defineProperty(d, 'fullscreenElement', { get: function () { return d.webkitFullscreenElement; } });
  } catch (e) {}
})();
