/* Scroll Climb inside the Bedwars lobby. When a climb match starts, the real climbing game opens full screen
   on top of the engine (an iframe of /climb/?mp=1). This file is the bridge: it hands the iframe the match
   setup, feeds it each server snapshot, and sends back whatever the player's climber reports. The engine
   keeps the rooms, bots, rewards and end screen — same pattern as racemp.js for Scroll Racing. */
(function () {
  'use strict';
  var ctx = null, frame = null, ready = false, init = null, pend = [], listening = false;
  function attach(c) { ctx = c; }
  function post(d) { if (frame && ready) { try { frame.contentWindow.postMessage(d, location.origin); } catch (e) {} } else pend.push(d); }
  function onMessage(e) {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
    var d = e.data || {};
    if (d.sr === 'ready') { ready = true; if (init) post({ sr: 'init', init: init }); pend.splice(0).forEach(post); }
    else if (d.sr === 'send' && d.msg && ctx && typeof d.msg.t === 'string' && /^cl[a-z]?$/.test(d.msg.t)) ctx.send(d.msg);
    else if (d.sr === 'leave' && ctx) ctx.send({ t: 'leave' });
  }
  function open(m) {
    close();
    var byId = {}; (m.ents || []).forEach(function (e) { byId[e.id] = e; });
    init = {
      seed: m.seed, goAt: m.goAt, endAt: m.endAt, you: m.you, serverNow: m.now, localNow: Date.now(),
      climbers: (m.climbers || []).map(function (c) { var e = byId[c.id] || {}; return { id: c.id, bot: c.bot, nick: e.nick || 'Climber', look: e.look || null }; }),
    };
    ready = false; pend = [];
    if (!listening) { listening = true; window.addEventListener('message', onMessage); }
    frame = document.createElement('iframe'); frame.id = 'climbFrame'; frame.title = 'Scroll Climb'; frame.allow = 'autoplay';
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:9000;background:#0b1328';
    frame.src = '/climb/?mp=1';
    document.body.appendChild(frame);
    frame.addEventListener('load', function () { try { frame.contentWindow.focus(); } catch (e) {} });
  }
  function close() { if (frame) { try { frame.remove(); } catch (e) {} } frame = null; ready = false; init = null; pend = []; }
  function snap(m) { post({ sr: 'snap', cl: m.cl, cle: m.cle }); }
  function msg(m) { post({ sr: 'msg', m: m }); }
  window.CLMP = { attach: attach, open: open, close: close, snap: snap, msg: msg };
})();
