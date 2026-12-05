// ScrollHub Browse: the service worker that runs the proxy.
// Scramjet (github.com/MercuryWorkshop/scramjet, AGPL-3.0) runs in the visitor's own browser and
// fetches pages through ScrollHub's wisp server. It only handles /browse/scramjet/ pages; everything
// else on ScrollHub goes straight to the network as usual.
importScripts('/browse/scram/scramjet.all.js?v=5');   // v2: sends the page address so embedded videos play
var ScramjetServiceWorker = $scramjetLoadWorker().ScramjetServiceWorker;
// Made the first time a proxied page needs it. Scramjet reads its saved settings as soon as it's made,
// and reading them before the Browse page has set them up leaves them empty and broken.
var scramjet = null;

// A new version takes over right away (otherwise it waits until every Browse tab is closed).
self.addEventListener('install', function (e) { e.waitUntil(self.skipWaiting()); });
self.addEventListener('message', function (e) { if (e.data === 'sh-skip-waiting') self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (u.origin !== location.origin) return;
  var mine = u.pathname.indexOf('/browse/scramjet/') === 0 || u.pathname === '/browse/scram/scramjet.wasm.wasm';
  if (!mine) return;   // the Browse page itself and its files load normally
  e.respondWith((async function () {
    try {
      if (!scramjet) scramjet = new ScramjetServiceWorker();
      await scramjet.loadConfig();
      if (scramjet.config && scramjet.route(e)) return await scramjet.fetch(e);
    } catch (err) {}
    return fetch(r);
  })());
});
