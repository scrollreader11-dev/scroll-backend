/* Plays the "NEW BOSSES" trailer (intro.html) once per browser, in a full-screen frame over the page.
   SHBossIntro.maybe(onFight) plays it if this browser hasn't seen it; SHBossIntro.play(onFight) always plays it.
   onFight runs when the player presses "Fight them now"; without it, the player is sent to the Boss Gate. */
(function () {
  'use strict';
  var KEY = 'sh_bossintro_1', open = null;
  function seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return true; } }
  function mark() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }
  function close() {
    if (!open) return; var f = open; open = null;
    f.style.opacity = '0'; setTimeout(function () { f.remove(); }, 450);
    removeEventListener('message', onMsg); document.documentElement.style.overflow = '';
  }
  var fightCb = null;
  function onMsg(e) {
    if (e.origin !== location.origin || !e.data || !e.data.shBossIntro || !open || e.source !== open.contentWindow) return;
    var what = e.data.shBossIntro; close();
    if (what === 'fight') { if (fightCb) fightCb(); else location.href = '/arcade?boss=1'; }
  }
  function play(onFight) {
    if (open) return; mark(); fightCb = onFight || null;
    var f = document.createElement('iframe');
    f.src = '/arcade/bedwars/intro.html?v=1'; f.title = 'New bosses trailer'; f.setAttribute('allow', 'autoplay');
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#000;opacity:0;transition:opacity .4s';
    document.body.appendChild(f); open = f; document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(function () { f.style.opacity = '1'; });
    addEventListener('message', onMsg);
    setTimeout(function () { try { f.focus(); } catch (e) {} }, 300);
  }
  window.SHBossIntro = { maybe: function (cb) { if (!seen()) play(cb); }, play: play, seen: seen };
})();
