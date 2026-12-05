// ScrollHub Browse: the service worker that runs the proxy.
// Scramjet (github.com/MercuryWorkshop/scramjet, AGPL-3.0) runs in the visitor's own browser and
// fetches pages through ScrollHub's wisp server. It only handles /browse/scramjet/ pages; everything
// else on ScrollHub goes straight to the network as usual.
importScripts('/browse/scram/scramjet.all.js?v=11');   // v2: sends the page address so embedded videos play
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
    // DuckDuckGo's video preview: Google blocks the small embedded player for the shared proxy server, so it stays
    // black. Show the thumbnail with a play button that opens the full YouTube page (which plays) instead.
    var dv = /^https:\/\/duckduckgo\.com\/video_frame\?url=([^&]*)/.exec(real), inner = '';
    if (dv) { try { inner = decodeURIComponent(dv[1]); } catch (x) {} }
    var yid = /^https:\/\/(www\.)?youtube(-nocookie)?\.com\/embed\/([\w-]{11})/.exec(inner);
    if (yid) { e.respondWith(Response.redirect(location.origin + '/browse/scramjet/' + encodeURIComponent('https://www.youtube.com/watch?v=' + yid[3] + '&sh_embed=1'), 302)); return; }
  }
  e.respondWith((async function () {
    try {
      if (!scramjet) scramjet = new ScramjetServiceWorker();
      await scramjet.loadConfig();
      if (scramjet.config && scramjet.route(e)) return keepReferrer(await scramjet.fetch(e), /^https:\/\/www\.youtube\.com\/watch\?.*sh_embed=1/.test(realUrl(u)) ? PLAYER_ONLY : '');
    } catch (err) {}
    return fetch(r);
  })());
});

// Every proxied page lives on ScrollHub's own address, so a site's "only share my domain" rule (like DuckDuckGo's)
// would cut the opener down to just ScrollHub, and embedded players (YouTube: Error 152) couldn't tell which site
// they're on. Between proxied pages the full address is kept; the proxy works out what the real site would share.
async function keepReferrer(res, inject) {
  try {
    if (!res || res.type === 'opaqueredirect' || res.status === 0) return res;
    var h = new Headers(res.headers); h.set('Referrer-Policy', 'same-origin');
    var ct = h.get('content-type') || '';
    if (/text\/html/i.test(ct) && res.body) {
      var txt = (await res.text()).replace(/<meta\b[^>]*\bname\s*=\s*["']?referrer["']?[^>]*>/gi, '');
      if (inject) txt = /<head[^>]*>/i.test(txt) ? txt.replace(/<head[^>]*>/i, function (m) { return m + inject; }) : inject + txt;
      return new Response(txt, { status: res.status, statusText: res.statusText, headers: h });
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch (err) { return res; }
}

function ytCard(id) {
  var P = '/browse/scramjet/';
  var thumb = P + encodeURIComponent('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg');
  var watch = P + encodeURIComponent('https://www.youtube.com/watch?v=' + id);
  return '<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:system-ui,sans-serif}' +
    'a{position:absolute;inset:0;display:grid;place-items:center;background:#000 url(' + thumb + ') center/cover no-repeat;text-decoration:none}' +
    'a::after{content:"";position:absolute;inset:0;background:linear-gradient(transparent 55%,rgba(0,0,0,.7))}' +
    'b{position:relative;z-index:1;width:68px;height:48px;border-radius:14px;background:#f00;display:grid;place-items:center;transition:transform .15s}' +
    'b::before{content:"";border-style:solid;border-width:11px 0 11px 19px;border-color:transparent transparent transparent #fff;margin-left:4px}' +
    'a:hover b{transform:scale(1.1)}span{position:absolute;z-index:1;bottom:12px;left:0;right:0;text-align:center;color:#fff;font-size:14px;font-weight:600}</style>' +
    '<a href="' + watch + '" target="_parent" id="go"><b></b><span>Play on YouTube</span></a>' +
    '<script>document.getElementById("go").onclick=function(e){e.preventDefault();var w=window.parent;try{while(w.parent!==w&&w.parent.location.pathname.indexOf("/browse/scramjet/")===0)w=w.parent}catch(x){}w.location.href=this.getAttribute("href")};</script>';
}

function realUrl(u) { try { return decodeURIComponent(u.pathname.slice('/browse/scramjet/'.length)); } catch (x) { return ''; } }
// A YouTube video page shown inside another site's video box (DuckDuckGo previews): only the player, filling the box.
var PLAYER_ONLY = '<style id="sh-player-only">' +
  'ytd-masthead,#masthead-container,#secondary,#below,#related,ytd-comments,#chat,#guide,tp-yt-app-drawer,ytd-mini-guide-renderer,ytd-popup-container,#panels,ytd-watch-metadata,#ticket-shelf,#merch-shelf{display:none!important}' +
  'html,body,ytd-app{overflow:hidden!important;background:#000!important}' +
  '#movie_player,.html5-video-player{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483647!important;background:#000!important}' +
  '#movie_player .html5-video-container{position:absolute!important;inset:0!important;width:100%!important;height:100%!important}' +
  '#movie_player video{position:absolute!important;width:100%!important;height:100%!important;left:0!important;top:0!important;object-fit:contain!important}' +
  '</style><script>(function(){var n=0,t=setInterval(function(){try{window.dispatchEvent(new Event("resize"))}catch(e){}if(++n>20)clearInterval(t)},500)})();</script>';
