// ScrollHub Browse: the service worker that runs the proxy.
// Scramjet (github.com/MercuryWorkshop/scramjet, AGPL-3.0) runs in the visitor's own browser and
// fetches pages through ScrollHub's wisp server. It only handles /browse/scramjet/ pages; everything
// else on ScrollHub goes straight to the network as usual.
importScripts('/browse/scram/scramjet.all.js?v=8');   // v2: sends the page address so embedded videos play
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
  // Google rate-limits the proxy server on youtube-nocookie.com (everyone shares one server), while the normal
  // youtube.com player still answers. Send privacy-mode embeds to the normal player.
  if (u.pathname.indexOf('/browse/scramjet/') === 0) {
    var real = ''; try { real = decodeURIComponent(u.pathname.slice('/browse/scramjet/'.length) + u.search); } catch (x) {}
    var m = /^https:\/\/(www\.)?youtube-nocookie\.com\/embed\/(.*)$/.exec(real);
    if (m) { e.respondWith(Response.redirect(location.origin + '/browse/scramjet/' + encodeURIComponent('https://www.youtube.com/embed/' + m[2]), 302)); return; }
  }
  e.respondWith((async function () {
    try {
      if (!scramjet) scramjet = new ScramjetServiceWorker();
      await scramjet.loadConfig();
      if (scramjet.config && scramjet.route(e)) return keepReferrer(await scramjet.fetch(e));
    } catch (err) {}
    return fetch(r);
  })());
});

// Every proxied page lives on ScrollHub's own address, so a site's "only share my domain" rule (like DuckDuckGo's)
// would cut the opener down to just ScrollHub, and embedded players (YouTube: Error 152) couldn't tell which site
// they're on. Between proxied pages the full address is kept; the proxy works out what the real site would share.
async function keepReferrer(res) {
  try {
    if (!res || res.type === 'opaqueredirect' || res.status === 0) return res;
    var h = new Headers(res.headers); h.set('Referrer-Policy', 'same-origin');
    var ct = h.get('content-type') || '';
    if (/text\/html/i.test(ct) && res.body) {
      var txt = (await res.text()).replace(/<meta\b[^>]*\bname\s*=\s*["']?referrer["']?[^>]*>/gi, '');
      return new Response(txt, { status: res.status, statusText: res.statusText, headers: h });
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch (err) { return res; }
}
