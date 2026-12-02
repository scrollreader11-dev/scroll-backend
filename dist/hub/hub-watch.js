/* ScrollHub Hub: Watch. Videos that live on ScrollHub, and Xbox 360-style watch parties
   (a party leader picks the video and everyone's player stays in sync, with party chat). */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.views) return;
  var h = Hub.h, icon = Hub.icon;

  // ---------- styles ----------
  var css = document.createElement('style');
  css.textContent = [
    '.wt-page{max-width:1240px}',
    '.wt-top{display:flex;flex-wrap:wrap;align-items:flex-end;gap:12px;justify-content:space-between;margin-bottom:18px}',
    '.wt-top .acts{display:flex;flex-wrap:wrap;gap:10px}',
    '.wt-code{display:flex;gap:8px}.wt-code input{width:120px;text-transform:uppercase;letter-spacing:.12em;font-weight:700}',
    '.wt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 16px}.wt-tab{padding:8px 14px;border-radius:999px;background:rgba(255,255,255,.06);color:var(--text2);font-weight:600}.wt-tab.on{background:#fff;color:#04070e}',
    '.wt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:18px}',
    '.wt-card{display:block;text-decoration:none;color:inherit;border-radius:14px;overflow:hidden;background:rgba(255,255,255,.04);transition:transform .2s,background .2s}',
    '.wt-card:hover{transform:translateY(-3px);background:rgba(255,255,255,.08)}',
    '.wt-th{position:relative;aspect-ratio:16/9;background:linear-gradient(150deg,#14324f,#071224);display:grid;place-items:center;color:rgba(255,255,255,.5)}',
    '.wt-th img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.wt-th svg{width:34px;height:34px}',
    '.wt-dur{position:absolute;right:8px;bottom:8px;background:rgba(0,0,0,.78);color:#fff;font-size:12px;font-weight:700;padding:2px 6px;border-radius:5px}',
    '.wt-flag{position:absolute;left:8px;top:8px;font-size:12px;font-weight:700;padding:3px 8px;border-radius:999px;background:#ef4444;color:#fff}.wt-flag.proc{background:#f59e0b;color:#1a1200}.wt-flag.down{background:#6b7280}',
    '.wt-meta{padding:10px 12px 12px}.wt-meta b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:15px;line-height:1.3}.wt-meta span{display:block;color:var(--text2);font-size:13px;margin-top:4px}',
    '.wt-play{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:22px;align-items:start}@media(max-width:980px){.wt-play{grid-template-columns:1fr}}',
    '.wt-vid{position:relative;background:#000;border-radius:14px;overflow:hidden;aspect-ratio:16/9}.wt-vid video{width:100%;height:100%;display:block;background:#000}',
    '.wt-vid .tap{position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.55);color:#fff;font-weight:700;font-size:18px;cursor:pointer}',
    '.wt-h1{font-size:24px;font-weight:700;margin:14px 0 4px;letter-spacing:-.01em}.wt-sub{color:var(--text2);font-size:14px}',
    '.wt-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}',
    '.wt-mod{margin-top:18px;padding:14px;border-radius:14px;border:1px solid rgba(239,68,68,.35);background:rgba(239,68,68,.07)}.wt-mod h4{margin:0 0 8px;display:flex;align-items:center;gap:8px}.wt-mod p{margin:0 0 10px;color:var(--text2);font-size:13px}',
    /* the Xbox 360 party guide */
    '.x3{font-family:"Segoe UI",Roboto,system-ui,sans-serif;border-radius:12px;overflow:hidden;background:linear-gradient(180deg,#eef3f6,#cfd9de);color:#1b2730;box-shadow:0 18px 40px rgba(0,0,0,.45),inset 0 1px 0 #fff}',
    '.x3-h{position:relative;padding:12px 16px;background:linear-gradient(180deg,#8fd63a 0%,#5fb31a 48%,#3f9a0c 52%,#4ea914 100%);color:#fff;text-shadow:0 1px 1px rgba(0,0,0,.35);display:flex;align-items:center;gap:10px}',
    '.x3-h:after{content:"";position:absolute;left:0;right:0;top:0;height:50%;background:linear-gradient(180deg,rgba(255,255,255,.45),rgba(255,255,255,.08))}',
    '.x3-h b{font-size:19px;font-weight:600;position:relative}.x3-h span{position:relative;margin-left:auto;font-size:13px;opacity:.95}',
    '.x3-ring{position:relative;width:22px;height:22px;border-radius:50%;background:radial-gradient(circle at 50% 50%,#fff 0 32%,transparent 34%),conic-gradient(#d8ffb0 0 22%,#7ccb2b 0 25%,#d8ffb0 0 47%,#7ccb2b 0 50%,#d8ffb0 0 72%,#7ccb2b 0 75%,#d8ffb0 0 97%,#7ccb2b 0);box-shadow:0 0 8px rgba(255,255,255,.7)}',
    '.x3-sec{padding:6px 0;border-bottom:1px solid rgba(0,0,0,.08)}',
    '.x3-m{display:flex;align-items:center;gap:10px;padding:7px 14px;font-size:15px}.x3-m:nth-child(odd){background:rgba(255,255,255,.35)}',
    '.x3-av{width:30px;height:30px;border-radius:6px;display:grid;place-items:center;font-weight:700;color:#fff;background:linear-gradient(160deg,#69b5e8,#2f6fa6);box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}',
    '.x3-m .lead{margin-left:auto;font-size:12px;font-weight:700;color:#3f9a0c}.x3-m .mini{margin-left:auto;display:flex;gap:4px}.x3-m .mini button{font-size:11px;padding:3px 7px;border-radius:5px;background:rgba(0,0,0,.08);color:#1b2730}',
    '.x3-chat{height:230px;overflow:auto;padding:8px 14px;background:#f7fafb;font-size:14px}.x3-chat p{margin:0 0 6px;line-height:1.35;overflow-wrap:anywhere}.x3-chat b{color:#2f6fa6}.x3-chat .sys{color:#5b6b75;font-style:italic}',
    '.x3-in{display:flex;gap:6px;padding:8px;background:#e3eaee}.x3-in input{flex:1;min-width:0;border:1px solid #b9c6cc;border-radius:6px;padding:8px 10px;background:#fff;color:#1b2730;font:inherit}.x3-in button{border-radius:6px;padding:0 12px;background:linear-gradient(180deg,#8fd63a,#4ea914);color:#fff;font-weight:700}',
    '.x3-rx{display:flex;gap:4px;padding:6px 10px;background:#e3eaee}.x3-rx button{font-size:18px;padding:2px 6px;border-radius:6px}.x3-rx button:hover{background:rgba(0,0,0,.08)}',
    '.x3-legend{display:flex;flex-wrap:wrap;gap:12px;padding:9px 14px;background:linear-gradient(180deg,#dfe7eb,#c4cfd5);font-size:13px;color:#33434d}',
    '.x3-legend button{display:flex;align-items:center;gap:6px;color:#33434d;font:inherit}.x3-legend i{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:12px;color:#fff;box-shadow:inset 0 -2px 0 rgba(0,0,0,.25),0 1px 1px rgba(0,0,0,.3)}',
    '.x3 .A{background:#5fb31a}.x3 .B{background:#d9342b}.x3 .X{background:#2f7fd8}.x3 .Y{background:#e8b31a}',
    '.x3-code{font-family:ui-monospace,Menlo,monospace;font-weight:800;letter-spacing:.14em}',
    '.wt-parties{display:flex;gap:12px;overflow:auto;padding-bottom:6px;margin-bottom:22px}',
    '.wt-pt{flex:0 0 220px;border-radius:12px;overflow:hidden;text-align:left;background:linear-gradient(180deg,#eef3f6,#cfd9de);color:#1b2730;box-shadow:0 8px 20px rgba(0,0,0,.35)}',
    '.wt-pt .x3-h{padding:8px 12px}.wt-pt .x3-h b{font-size:15px}.wt-pt div.b{padding:8px 12px;font-size:13px}',
    '.wt-float{position:fixed;right:16px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;align-items:center;gap:10px;padding:8px 14px 8px 10px;border-radius:999px;background:linear-gradient(180deg,#8fd63a,#4ea914);color:#fff;font-weight:700;box-shadow:0 10px 24px rgba(0,0,0,.45);text-shadow:0 1px 1px rgba(0,0,0,.3)}',
    '@media(min-width:900px){.wt-float{bottom:20px}}',
    '.wt-react{position:absolute;bottom:14%;font-size:34px;pointer-events:none;animation:wtUp 2.4s ease-out forwards}@keyframes wtUp{0%{transform:translateY(0) scale(.6);opacity:0}15%{opacity:1;transform:translateY(-20px) scale(1.1)}100%{transform:translateY(-220px) scale(1);opacity:0}}',
    '.wt-bar{height:8px;border-radius:999px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:10px}.wt-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8fd63a,#4ea914);transition:width .2s}',
    '.wt-seg{display:flex;gap:6px;margin-bottom:14px}.wt-seg button{flex:1;padding:10px;border-radius:10px;background:rgba(255,255,255,.06);font-weight:700;color:var(--text2)}.wt-seg button.on{background:#fff;color:#04070e}',
  ].join('\n');
  document.head.appendChild(css);

  // ---------- helpers ----------
  function dur(s) { s = Math.round(s || 0); if (!s) return ''; var m = Math.floor(s / 60), x = s % 60, hh = Math.floor(m / 60); return (hh ? hh + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); }
  function views(n) { n = n || 0; return n === 1 ? '1 view' : (n >= 1000 ? (n / 1000).toFixed(n >= 1e4 ? 0 : 1) + 'K' : n) + ' views'; }
  function ago(t) { return Hub.ago ? Hub.ago(t) : new Date(t).toLocaleDateString(); }
  function thumbEl(v) {
    var t = h('div', { class: 'wt-th' }, [icon('tv')]);
    if (v.thumb) { var im = new Image(); im.alt = ''; im.loading = 'lazy'; im.src = v.thumb; im.onerror = function () { im.remove(); }; t.appendChild(im); }
    if (v.dur) t.appendChild(h('span', { class: 'wt-dur', text: dur(v.dur) }));
    if (v.status === 'processing') t.appendChild(h('span', { class: 'wt-flag proc', text: 'Downloading…' }));
    else if (v.status === 'failed') t.appendChild(h('span', { class: 'wt-flag', text: 'Failed' }));
    else if (v.status === 'down') t.appendChild(h('span', { class: 'wt-flag down', text: 'Taken down' }));
    else if (v.reports) t.appendChild(h('span', { class: 'wt-flag', text: v.reports + (v.reports === 1 ? ' report' : ' reports') }));
    return t;
  }
  function card(v) {
    return h('a', { class: 'wt-card', href: '#/watch/v/' + v.id }, [thumbEl(v), h('div', { class: 'wt-meta' }, [h('b', { text: Hub.clean(v.title) }), h('span', { text: Hub.clean(v.by) + ' · ' + views(v.views) + ' · ' + ago(v.at) })])]);
  }
  function btn(text, ic, fn, cls) { var b = h('button', { class: 'btn' + (cls ? ' ' + cls : ''), type: 'button' }, [ic ? icon(ic) : null, h('span', { text: text })]); b.addEventListener('click', fn); return b; }
  function initials(n) { return (Hub.clean(n || '?').charAt(0) || '?').toUpperCase(); }
  function videoEl(file) {
    var v = h('video', { playsinline: '', preload: 'metadata', controls: '' });
    // Cloudflare's address can be blocked on some networks: if the file won't load, stream it through ScrollHub instead.
    var tried = false; v.addEventListener('error', function () { if (tried || !v.src || /via=site/.test(v.src)) return; tried = true; var t = v.currentTime; v.src = file + '?via=site'; v.addEventListener('loadedmetadata', function () { try { v.currentTime = t; } catch (e) {} }, { once: true }); });
    v.src = file; return v;
  }

  // cobalt is often blocked at school, so by default it opens through PeteZah's proxy.
  // how: 'petezah' (default), 'scrollhub' (ScrollHub's own proxy) or 'direct' (the real site).
  function openCobalt(link, how) {
    var target = 'https://cobalt.tools/#' + link;
    var url = how === 'direct' || how === true ? target : how === 'scrollhub' ? '/embed.html#' + encodeURIComponent(target) : 'https://petezahgames.com/!!/' + target;
    window.open(url, '_blank', 'noopener');
  }
  // ---------- add a video ----------
  Hub.watchAdd = function (prefill) {
    var body = h('div', { class: 'mbody' }), mode = prefill && prefill.cobalt ? 'file' : 'link', m;
    body.appendChild(h('h3', { text: 'Add a video' }));
    body.appendChild(h('p', { class: 'hint', text: 'It goes live on ScrollHub right away. Mods can take down videos that break the rules and ban whoever posted them.' }));
    var seg = h('div', { class: 'wt-seg' }), pane = h('div'); body.appendChild(seg); body.appendChild(pane);
    function paintSeg() { Hub.clear(seg); [['link', 'YouTube link'], ['file', 'Upload a file']].forEach(function (s) { seg.appendChild(h('button', { type: 'button', class: mode === s[0] ? 'on' : '', text: s[1], onclick: function () { mode = s[0]; paint(); } })); }); }
    function paint() {
      paintSeg(); Hub.clear(pane);
      var err = h('div', { class: 'err', role: 'alert' });
      if (mode === 'link') {
        var link = h('input', { class: 'input', placeholder: 'https://www.youtube.com/watch?v=…', 'aria-label': 'YouTube link', value: (prefill && prefill.link) || '' });
        // YouTube blocks ScrollHub's server, so the main way is cobalt in this browser: it downloads the MP4,
        // then the file is uploaded here. "Try on ScrollHub" still works whenever a server downloader gets through.
        var cob = h('button', { class: 'btn primary block', type: 'button', style: 'height:46px;margin-top:10px' }, [icon('arrow-down-to-line'), h('span', { text: 'Get the MP4 with cobalt' })]);
        var go = h('button', { class: 'btn block', type: 'submit', style: 'height:42px;margin-top:8px', text: 'Try downloading on ScrollHub instead' });
        function alt(text, how) { return h('button', { type: 'button', class: 'link', text: text, onclick: function () { var u = link.value.trim(); if (!/youtu\.?be/.test(u)) { err.textContent = 'Paste a YouTube link first.'; return; } openCobalt(u, how); prefill = { link: u, cobalt: true }; mode = 'file'; paint(); } }); }
        cob.addEventListener('click', function () {
          err.textContent = ''; var u = link.value.trim();
          if (!/youtu\.?be/.test(u)) { err.textContent = 'Paste a YouTube link first.'; return; }
          try { if (navigator.clipboard) navigator.clipboard.writeText(u).catch(function () {}); } catch (e2) {}
          openCobalt(u);
          prefill = { link: u, cobalt: true }; mode = 'file'; paint();
        });
        var f = h('form', { novalidate: true }, [h('label', { class: 'field' }, [h('span', { text: 'YouTube link' }), link]), err, cob, go, h('p', { class: 'hint', style: 'margin-top:10px' }, ['cobalt opens through PeteZah’s proxy in a new tab, with your link filled in (it’s also copied). Press download there, then come back and pick the file. Not loading? Try ', alt('ScrollHub’s proxy', 'scrollhub'), ' or ', alt('cobalt directly', 'direct'), '.'])]);
        f.addEventListener('submit', function (e) {
          e.preventDefault(); err.textContent = ''; if (!link.value.trim()) { err.textContent = 'Paste a YouTube link.'; return; }
          go.disabled = true;
          Hub.api('/api/videos/add', { body: { url: link.value.trim() } }).then(function (r) {
            go.disabled = false;
            if (r && r.ok) { m.close(); Hub.toast(r.dup ? 'That video is already on ScrollHub.' : 'Downloading. It shows up in My videos when it’s ready.'); location.hash = '#/watch/v/' + r.video.id; return; }
            if (r && r.error === 'no-yt') { prefill = { link: link.value.trim() }; mode = 'file'; paint(); Hub.toast(r.message, { bad: true }); return; }
            err.textContent = (r && r.message) || 'Could not add that video.';
          });
        });
        pane.appendChild(f); setTimeout(function () { try { link.focus(); } catch (e) {} }, 60); return;
      }
      var file = h('input', { type: 'file', accept: 'video/mp4,video/webm,.mp4,.webm,.m4v', class: 'input', 'aria-label': 'Video file' });
      var title = h('input', { class: 'input', placeholder: 'Title', maxlength: '100', 'aria-label': 'Title' });
      var bar = h('div', { class: 'wt-bar', hidden: true }, [h('i')]), note = h('p', { class: 'hint', text: prefill && prefill.cobalt ? 'In the cobalt tab, press the download arrow. When the MP4 has downloaded, pick it here (it’s usually in Downloads). MP4 or WebM, up to 300 MB.' : 'MP4 or WebM, up to 300 MB.' + (prefill && prefill.link ? ' If YouTube blocked the download, get the MP4 with cobalt and upload it here.' : '') });
      if (prefill && prefill.link && !prefill.cobalt) note.appendChild(h('button', { type: 'button', class: 'link', style: 'margin-left:6px', text: 'Open cobalt', onclick: function () { openCobalt(prefill.link); } }));
      var go2 = h('button', { class: 'btn primary block', type: 'submit', style: 'height:46px;margin-top:10px', text: 'Upload' });
      file.addEventListener('change', function () { var x = file.files[0]; if (x && !title.value) title.value = x.name.replace(/\.[a-z0-9]+$/i, '').replace(/\s*\((?:\d{3,4}p|[^)]*h264|[^)]*vp9|[^)]*av1)[^)]*\)\s*$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 100); });
      var f2 = h('form', { novalidate: true }, [h('label', { class: 'field' }, [h('span', { text: 'Video file' }), file]), h('label', { class: 'field' }, [h('span', { text: 'Title' }), title]), note, bar, err, go2]);
      f2.addEventListener('submit', function (e) {
        e.preventDefault(); err.textContent = ''; var x = file.files[0];
        if (!x) { err.textContent = 'Pick a video file.'; return; }
        if (x.size > 300 * 1048576) { err.textContent = 'That file is over 300 MB.'; return; }
        go2.disabled = true; bar.hidden = false;
        probe(x).then(function (meta) {
          var xhr = new XMLHttpRequest(), q = '?title=' + encodeURIComponent(title.value.trim() || x.name) + '&dur=' + Math.round(meta.dur || 0) + (prefill && prefill.link ? '&from=' + encodeURIComponent(prefill.link) : '');
          xhr.open('POST', '/api/videos/upload' + q); var t = Hub.token(); if (t) xhr.setRequestHeader('Authorization', 'Bearer ' + t);
          xhr.setRequestHeader('Content-Type', x.type || 'video/mp4');
          xhr.upload.onprogress = function (ev) { if (ev.lengthComputable) bar.firstChild.style.width = Math.round(ev.loaded / ev.total * 100) + '%'; };
          xhr.onload = function () {
            var r = {}; try { r = JSON.parse(xhr.responseText); } catch (e2) {}
            go2.disabled = false;
            if (!r.ok) { err.textContent = r.message || 'The upload didn’t work. Try again.'; bar.hidden = true; return; }
            if (meta.thumb) Hub.api('/api/videos/thumb/' + r.video.id, { raw: meta.thumb });
            m.close(); Hub.toast('Uploaded. It’s live on ScrollHub.'); location.hash = '#/watch/v/' + r.video.id;
          };
          xhr.onerror = function () { go2.disabled = false; err.textContent = 'The upload stopped. Check your connection and try again.'; };
          xhr.send(x);
        });
      });
      pane.appendChild(f2);
    }
    paint(); m = Hub.modal(body, { small: true, label: 'Add a video' });
  };
  // Read the video's length and grab a frame for its cover picture, all in the browser.
  function probe(file) {
    return new Promise(function (ok) {
      var v = document.createElement('video'), url = URL.createObjectURL(file), done = false;
      function fin(o) { if (done) return; done = true; URL.revokeObjectURL(url); ok(o); }
      v.muted = true; v.preload = 'metadata'; v.playsInline = true; v.src = url;
      v.onloadedmetadata = function () { var d = v.duration || 0; try { v.currentTime = Math.min(5, d * 0.1); } catch (e) { fin({ dur: d }); } };
      v.onseeked = function () {
        try { var c = document.createElement('canvas'), w = 480, hh = Math.round(w * (v.videoHeight || 9) / (v.videoWidth || 16)); c.width = w; c.height = hh; c.getContext('2d').drawImage(v, 0, 0, w, hh); c.toBlob(function (b) { fin({ dur: v.duration, thumb: b && b.size < 600000 ? b : null }); }, 'image/jpeg', 0.8); } catch (e) { fin({ dur: v.duration }); }
      };
      v.onerror = function () { fin({}); }; setTimeout(function () { fin({}); }, 8000);
    });
  }

  // ---------- the library ----------
  var tabNow = 'new';
  function libraryView() {
    var v = h('div', { class: 'wt-page' }), grid = h('div', { class: 'wt-grid' }), partiesRow = h('div'), tabs = h('div', { class: 'wt-tabs' }), data = null, q = '';
    var code = h('input', { class: 'input', placeholder: 'Code', maxlength: '5', 'aria-label': 'Party code' });
    var codeForm = h('form', { class: 'wt-code', novalidate: true }, [code, h('button', { class: 'btn', type: 'submit', text: 'Join party' })]);
    codeForm.addEventListener('submit', function (e) { e.preventDefault(); var c = code.value.trim().toUpperCase(); if (c.length === 5) location.hash = '#/watch/party/' + c; else Hub.toast('Party codes are 5 letters.'); });
    var top = h('div', { class: 'wt-top' }, [
      h('div', {}, [h('h1', { class: 'page', text: 'Watch' }), h('p', { class: 'page-sub', text: 'Videos that live right here on ScrollHub. Start a party to watch together in sync.' })]),
      h('div', { class: 'acts' }, [btn('Add a video', 'plus', function () { Hub.watchAdd(); }, 'primary'), btn('Start a party', 'party-popper', function () { startParty(null); }), codeForm]),
    ]);
    var storeRow = h('div'); v.appendChild(top); v.appendChild(storeRow); v.appendChild(partiesRow);
    var search = h('input', { class: 'input', type: 'search', placeholder: 'Search videos', 'aria-label': 'Search videos', style: 'max-width:280px;margin-left:auto' });
    search.addEventListener('input', Hub.debounce(function () { q = search.value.trim(); load(); }, 300));
    v.appendChild(h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:10px' }, [tabs, search])); v.appendChild(grid);
    function paintTabs() {
      Hub.clear(tabs); var t = [['new', 'Newest'], ['top', 'Most watched'], ['mine', 'My videos']]; if (data && data.me && data.me.mod) t.push(['mod', 'Review']);
      t.forEach(function (x) { tabs.appendChild(h('button', { type: 'button', class: 'wt-tab' + (tabNow === x[0] ? ' on' : ''), text: x[1], onclick: function () { tabNow = x[0]; load(); } })); });
    }
    function paintParties() {
      Hub.clear(partiesRow); var l = (data && data.parties) || []; if (!l.length) return;
      partiesRow.appendChild(h('div', { class: 'sec-h' }, [h('h2', { style: 'font-size:20px', text: 'Parties happening now' })]));
      var row = h('div', { class: 'wt-parties' }); partiesRow.appendChild(row);
      l.forEach(function (p) {
        row.appendChild(h('button', { type: 'button', class: 'wt-pt', onclick: function () { location.hash = '#/watch/party/' + p.code; } }, [
          h('div', { class: 'x3-h' }, [h('i', { class: 'x3-ring' }), h('b', { text: Hub.clean(p.hostName) + '’s party' })]),
          h('div', { class: 'b' }, [h('div', { style: 'font-weight:700', text: p.video ? Hub.clean(p.video.title) : 'Picking a video…' }), h('div', { style: 'color:#5b6b75;margin-top:3px', text: p.count + (p.count === 1 ? ' person' : ' people') + ' · Code ' + p.code })]),
        ]));
      });
    }
    var storeAsked = false;
    function paint() {
      paintTabs(); paintParties(); Hub.clear(grid);
      if (data && data.me && data.me.owner && !storeAsked) { storeAsked = true; storageCard(storeRow); }
      if (!data) { for (var i = 0; i < 8; i++) grid.appendChild(h('div', { class: 'skel', style: 'aspect-ratio:16/12;border-radius:14px' })); return; }
      var l = data.videos || [];
      if (!l.length) { grid.appendChild(Hub.emptyState('tv', tabNow === 'mine' ? 'You haven’t added any videos' : q ? 'No videos match that' : 'No videos yet', 'Paste a YouTube link or upload a video and it’ll live here on ScrollHub.', btn('Add a video', 'plus', function () { Hub.watchAdd(); }, 'primary'))); return; }
      l.forEach(function (x) { grid.appendChild(card(x)); });
      if (l.some(function (x) { return x.status === 'processing'; })) setTimeout(function () { if (grid.isConnected) load(); }, 4000);
    }
    function load() { paint(); Hub.api('/api/videos?show=' + (tabNow === 'mine' || tabNow === 'mod' ? tabNow : '') + '&sort=' + (tabNow === 'top' ? 'top' : 'new') + (q ? '&q=' + encodeURIComponent(q) : '')).then(function (r) { data = r && r.ok ? r : { videos: [] }; paint(); }); }
    load(); return v;
  }

  // ---------- video storage (owner only) ----------
  function storageCard(host) {
    Hub.api('/api/videos/storage').then(function (r) {
      Hub.clear(host); if (!r || !r.ok) return;
      var s = r.store, box = h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;margin-bottom:18px;' + (s ? 'background:rgba(255,255,255,.05)' : 'background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.45)') });
      if (s) box.appendChild(h('div', { style: 'flex:1;min-width:220px;color:var(--text2);font-size:14px' }, [h('b', { style: 'color:var(--text)', text: 'Video storage: ' + s.name }), ' · ' + s.bucket + ' · key …' + s.keyEnd + (s.from === 'render' ? ' · set in Render' : '')]));
      else box.appendChild(h('div', { style: 'flex:1;min-width:220px;font-size:14px' }, [h('b', { text: 'Videos aren’t being kept yet. ' }), 'They’re on Render’s disk, which is wiped every time ScrollHub updates. Set up free storage to keep them. Only you can see this.']));
      if (!s || s.from !== 'render') box.appendChild(btn(s ? 'Change' : 'Set up storage', 'hard-drive', function () { storageModal(r, function () { storageCard(host); }); }, s ? '' : 'primary'));
      if (!r.durable) box.appendChild(h('div', { style: 'flex-basis:100%;color:#fca5a5;font-size:13px', text: 'ScrollHub’s database (Upstash) isn’t connected, so these settings and the video list are lost when the server restarts.' }));
      host.appendChild(box);
      Hub.api('/api/videos/downloader').then(function (d) {
        if (!d || !d.ok) return; var x = d.dl;
        var row = h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;margin:-8px 0 18px;background:rgba(255,255,255,.05)' });
        row.appendChild(h('div', { style: 'flex:1;min-width:220px;color:var(--text2);font-size:14px' }, x ? [h('b', { style: 'color:var(--text)', text: 'YouTube downloads: ' }), 'through ' + x.url.replace(/^https?:\/\//, '') + (x.hasKey ? ' (with API key)' : '')] : [h('b', { style: 'color:var(--text)', text: 'YouTube links: ' }), 'YouTube blocks ScrollHub’s server. Connect a cobalt download service so links work.']));
        row.appendChild(btn(x ? 'Change' : 'Connect downloader', 'arrow-down-to-line', function () { dlModal(x, function () { storageCard(host); }); }, x ? '' : 'primary'));
        host.appendChild(row);
      });
    });
  }
  function dlModal(x, done) {
    var u = h('input', { class: 'input', placeholder: 'https://cobalt.example.com', autocomplete: 'off', name: 'sh-dl-url', 'data-lpignore': 'true', 'aria-label': 'Download service address', value: x ? x.url : '' });
    var k = h('input', { class: 'input', type: 'password', placeholder: x && x.hasKey ? 'Saved (leave empty to keep it)' : 'Only if the service gave you one', autocomplete: 'new-password', name: 'sh-dl-key', 'data-lpignore': 'true', 'aria-label': 'API key' });
    var err = h('div', { class: 'err', role: 'alert' }), go = h('button', { class: 'btn primary block', type: 'submit', style: 'height:46px;margin-top:6px', text: 'Test and save' }), m;
    var form = h('form', { novalidate: true, autocomplete: 'off' }, [h('label', { class: 'field' }, [h('span', { text: 'Download service address' }), u]), h('label', { class: 'field' }, [h('span', { text: 'API key' }), k]), err, go]);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = ''; go.disabled = true; go.textContent = 'Testing…';
      Hub.api('/api/videos/downloader', { body: { url: u.value, key: k.value } }).then(function (r) { go.disabled = false; go.textContent = 'Test and save'; if (r && r.ok) { m.close(); Hub.toast('Downloader connected. Try a YouTube link.'); done(); } else err.textContent = (r && r.message) || 'That didn’t work.'; });
    });
    var body = h('div', { class: 'mbody' }, [h('h3', { text: 'YouTube downloader' }), h('p', { class: 'hint', text: 'cobalt is an open-source download service (github.com/imputnet/cobalt). Its server gets the video from YouTube, then ScrollHub saves it to your storage. Most public cobalt services need an API key from whoever runs them. ScrollHub tests with a 19-second video before saving.' }), form]);
    if (x) body.appendChild(h('p', { class: 'swap' }, [h('button', { class: 'link', type: 'button', text: 'Disconnect', onclick: function () { Hub.api('/api/videos/downloader', { body: { clear: true } }).then(function () { m.close(); done(); }); } })]));
    m = Hub.modal(body, { small: true, label: 'YouTube downloader' });
  }
  function storageModal(r, done) {
    var f = function (label, ph, type) { var i = h('input', { class: 'input', placeholder: ph, autocomplete: type === 'password' ? 'new-password' : 'off', name: 'sh-store-' + label.replace(/\W+/g, '').toLowerCase(), 'data-lpignore': 'true', 'data-1p-ignore': 'true', 'data-form-type': 'other', autocapitalize: 'off', spellcheck: 'false', 'aria-label': label, type: type || 'text' }); i.value = ''; return { i: i, row: h('label', { class: 'field' }, [h('span', { text: label }), i]) }; };
    var ep = f('Endpoint', 's3.us-east-005.backblazeb2.com'), bk = f('Bucket name', 'scrollhub-videos-yourname'), id = f('Key ID (keyID)', '005…'), sc = f('Application key', 'Paste it here, not in any chat', 'password');
    if (r.store && r.store.from === 'site') { ep.i.value = r.store.endpoint; bk.i.value = r.store.bucket; }
    var err = h('div', { class: 'err', role: 'alert' }), go = h('button', { class: 'btn primary block', type: 'submit', style: 'height:46px;margin-top:6px', text: 'Test and save' }), m;
    var form = h('form', { novalidate: true, autocomplete: 'off' }, [ep.row, bk.row, id.row, sc.row, err, go]);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = ''; go.disabled = true; go.textContent = 'Testing…';
      Hub.api('/api/videos/storage', { body: { endpoint: ep.i.value, bucket: bk.i.value, keyId: id.i.value, secret: sc.i.value } }).then(function (x) {
        go.disabled = false; go.textContent = 'Test and save';
        if (x && x.ok) { m.close(); Hub.toast('Storage works. Videos are kept from now on.'); done(); } else err.textContent = (x && x.message) || 'That didn’t work.';
      });
    });
    var body = h('div', { class: 'mbody' }, [h('h3', { text: 'Video storage' }), h('p', { class: 'hint', text: 'Free with Backblaze B2 (10 GB, no card). In Backblaze: copy the bucket’s Endpoint, then make an Application Key with Read and Write for that bucket. ScrollHub tests it, then saves it in its database. Your application key is never shown again, here or anywhere on the site.' }), form]);
    if (r.store && r.store.from === 'site') body.appendChild(h('p', { class: 'swap' }, [h('button', { class: 'link', type: 'button', text: 'Remove storage settings', onclick: function () { Hub.api('/api/videos/storage', { body: { clear: true } }).then(function () { m.close(); done(); }); } })]));
    m = Hub.modal(body, { small: true, label: 'Video storage' });
  }

  // ---------- one video ----------
  function videoView(id) {
    var v = h('div', { class: 'wt-page' });
    v.appendChild(h('a', { class: 'btn ghost sm', href: '#/watch', style: 'margin-bottom:12px' }, [icon('arrow-left'), h('span', { text: 'Watch' })]));
    var box = h('div'); v.appendChild(box);
    box.appendChild(h('div', { class: 'skel', style: 'aspect-ratio:16/9;border-radius:14px' }));
    function load() {
      Hub.api('/api/videos/v/' + encodeURIComponent(id)).then(function (r) {
        Hub.clear(box);
        if (!r || !r.ok) { box.appendChild(Hub.emptyState('tv', 'Video not found', (r && r.message) || 'It may have been taken down.', h('a', { class: 'btn primary', href: '#/watch', text: 'Back to Watch' }))); return; }
        var x = r.video, side = h('div');
        var main = h('div');
        if (x.status === 'processing') { main.appendChild(h('div', { class: 'wt-vid' }, [h('div', { class: 'tap', style: 'cursor:default', text: 'Downloading from YouTube… this page updates by itself.' })])); setTimeout(function () { if (box.isConnected) load(); }, 4000); }
        else if (x.status === 'failed') main.appendChild(h('div', { class: 'wt-vid' }, [h('div', { class: 'tap', style: 'cursor:default;padding:20px;text-align:center', text: x.err || 'This one didn’t work.' })]));
        else { var el = videoEl(x.file); if (x.thumb) el.poster = x.thumb; main.appendChild(h('div', { class: 'wt-vid' }, [el])); el.addEventListener('play', function () { Hub.api('/api/videos/view', { body: { id: x.id } }); }, { once: true }); }
        main.appendChild(h('h1', { class: 'wt-h1', text: Hub.clean(x.title) }));
        main.appendChild(h('div', { class: 'wt-sub', text: 'Added by ' + Hub.clean(x.by) + ' · ' + views(x.views) + ' · ' + ago(x.at) + (x.chan ? ' · From YouTube: ' + Hub.clean(x.chan) : '') }));
        var row = h('div', { class: 'wt-row' }); main.appendChild(row);
        if (x.status === 'live') row.appendChild(btn('Watch with friends', 'party-popper', function () { startParty(x.id); }, 'primary'));
        if (x.status === 'failed' && x.mine && x.yt) row.appendChild(btn('Get the MP4 with cobalt', 'arrow-down-to-line', function () { var u = 'https://www.youtube.com/watch?v=' + x.yt; openCobalt(u); Hub.watchAdd({ link: u, cobalt: true }); }, 'primary'));
        if (x.status === 'failed' && x.mine) row.appendChild(btn('Upload the file instead', 'monitor-up', function () { Hub.watchAdd({ link: x.yt ? 'https://youtu.be/' + x.yt : '' }); }));
        if (!x.mine && x.status === 'live') row.appendChild(btn('Report', 'flag', function () { report(x); }));
        if (x.mine || r.canMod) row.appendChild(btn('Rename', 'pencil', function () { rename(x, load); }));
        if (x.mine) row.appendChild(btn('Delete', 'trash-2', function () { confirmBox('Delete “' + x.title + '”?', 'It’s removed from ScrollHub for good.', 'Delete', function () { Hub.api('/api/videos/remove', { body: { id: x.id } }).then(function (rr) { if (rr && rr.ok) { Hub.toast('Deleted'); location.hash = '#/watch'; } }); }); }));
        if (r.canMod) main.appendChild(modBox(x, load));
        side.appendChild(partyPromo(x));
        box.appendChild(h('div', { class: 'wt-play' }, [main, side]));
      });
    }
    load(); return v;
  }
  function partyPromo(x) {
    var p = h('div', { class: 'x3' }, [
      h('div', { class: 'x3-h' }, [h('i', { class: 'x3-ring' }), h('b', { text: 'Party' })]),
      h('div', { style: 'padding:14px 16px;font-size:14px;line-height:1.45' }, [h('p', { style: 'margin:0 0 10px', text: 'Start a party and everyone watches this video at the same moment. The party leader controls play, pause and skipping, and there’s party chat.' })]),
      h('div', { class: 'x3-legend' }, [h('button', { type: 'button', onclick: function () { if (x.status === 'live') startParty(x.id); } }, [h('i', { class: 'A', text: 'A' }), 'Start party']), h('button', { type: 'button', onclick: function () { location.hash = '#/watch'; } }, [h('i', { class: 'B', text: 'B' }), 'Back'])]),
    ]);
    return p;
  }
  function confirmBox(title, text, yes, fn) {
    var b = h('div', { class: 'mbody' }, [h('h3', { text: title }), h('p', { class: 'hint', text: text })]), m;
    b.appendChild(h('div', { style: 'display:flex;gap:10px;justify-content:flex-end;margin-top:14px' }, [btn('Cancel', null, function () { m.close(); }), btn(yes, null, function () { m.close(); fn(); }, 'primary')]));
    m = Hub.modal(b, { small: true, label: title });
  }
  function askText(title, label, placeholder, yes, fn, extra) {
    var inp = h('input', { class: 'input', placeholder: placeholder, maxlength: '140', 'aria-label': label }), b = h('div', { class: 'mbody' }, [h('h3', { text: title }), h('label', { class: 'field' }, [h('span', { text: label }), inp])]), m;
    if (extra) b.appendChild(extra);
    b.appendChild(h('div', { style: 'display:flex;gap:10px;justify-content:flex-end;margin-top:14px' }, [btn('Cancel', null, function () { m.close(); }), btn(yes, null, function () { m.close(); fn(inp.value.trim()); }, 'primary')]));
    m = Hub.modal(b, { small: true, label: title }); setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
  }
  function report(x) { askText('Report this video', 'What’s wrong with it?', 'For example: inappropriate, scary, spam', 'Send report', function (why) { Hub.api('/api/videos/report', { body: { id: x.id, why: why } }).then(function (r) { Hub.toast(r && r.ok ? 'Thanks. A mod will look at it.' : (r && r.message) || 'Could not send that.'); }); }); }
  function rename(x, done) {
    var inp = h('input', { class: 'input', value: x.title, maxlength: '100', 'aria-label': 'Title' }), b = h('div', { class: 'mbody' }, [h('h3', { text: 'Rename video' }), inp]), m;
    b.appendChild(h('div', { style: 'display:flex;gap:10px;justify-content:flex-end;margin-top:14px' }, [btn('Cancel', null, function () { m.close(); }), btn('Save', null, function () { Hub.api('/api/videos/rename', { body: { id: x.id, title: inp.value } }).then(function (r) { if (r && r.ok) { m.close(); done(); } else Hub.toast((r && r.message) || 'Could not rename it.'); }); }, 'primary')]));
    m = Hub.modal(b, { small: true, label: 'Rename video' });
  }
  function mod(act, x, extra, done) { Hub.api('/api/videos/mod', { body: Object.assign({ act: act, id: x.id, name: x.by }, extra || {}) }).then(function (r) { if (r && r.ok) { Hub.toast('Done'); done && done(r); } else Hub.toast((r && r.message) || 'That didn’t work.', { bad: true }); }); }
  function modBox(x, reload) {
    var b = h('div', { class: 'wt-mod' }, [h('h4', {}, [icon('shield'), 'Mod tools'])]);
    var info = [];
    if (x.reports) info.push(x.reports + (x.reports === 1 ? ' report' : ' reports') + ': ' + (x.reportList || []).map(function (r) { return Hub.clean(r.by) + (r.why ? ' (“' + Hub.clean(r.why) + '”)' : ''); }).join(', '));
    if (x.down) info.push('Taken down by ' + Hub.clean(x.down.by) + (x.down.why ? ': ' + Hub.clean(x.down.why) : ''));
    if (x.vbanned) info.push(Hub.clean(x.by) + ' is banned from posting videos.');
    if (x.yt) info.push('YouTube: youtu.be/' + x.yt); if (x.size) info.push((x.size / 1048576).toFixed(1) + ' MB');
    b.appendChild(h('p', { text: info.join(' · ') || 'No reports.' }));
    var row = h('div', { class: 'wt-row', style: 'margin-top:0' }); b.appendChild(row);
    if (x.status === 'down') row.appendChild(btn('Restore', 'undo-2', function () { mod('restore', x, null, reload); }));
    else row.appendChild(btn('Take down', 'eye', function () { askText('Take down this video?', 'Reason (the uploader won’t see it)', 'Breaks the rules', 'Take down', function (why) { mod('down', x, { why: why }, reload); }); }));
    if (x.reports) row.appendChild(btn('Clear reports', 'check', function () { mod('clear', x, null, reload); }));
    row.appendChild(btn('Delete for good', 'trash-2', function () { confirmBox('Delete for good?', 'The file is removed from ScrollHub. Only owners and co-owners can do this.', 'Delete', function () { mod('delete', x, null, function () { location.hash = '#/watch'; }); }); }));
    if (x.vbanned) row.appendChild(btn('Let ' + x.by + ' post again', 'user-round', function () { mod('unvban', x, null, reload); }));
    else row.appendChild(btn('Ban from videos', 'flag', function () { askText('Ban ' + x.by + ' from posting videos?', 'Reason', 'Kept posting bad videos', 'Ban from videos', function (why) { mod('vban', x, { why: why }, reload); }); }));
    row.appendChild(btn('Ban account', 'hammer', function () {
      var days = h('select', { class: 'input', 'aria-label': 'How long' }, [['1', '1 day'], ['7', '7 days'], ['30', '30 days'], ['0', 'For good']].map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
      askText('Ban ' + x.by + '’s account?', 'Reason', 'Video rules', 'Ban account', function (why) { mod('ban', x, { why: why, days: Number(days.value) }, reload); }, h('label', { class: 'field' }, [h('span', { text: 'How long' }), days]));
    }, 'danger'));
    return b;
  }

  // ---------- watch parties (one connection that follows you around the hub) ----------
  var P = Hub.watchParty = { ws: null, code: '', party: null, chat: [], offset: 0, want: '', backoff: 1000, ui: null };
  function wsSend(o) { if (P.ws && P.ws.readyState === 1) P.ws.send(JSON.stringify(o)); }
  function connect(then) {
    if (P.ws && P.ws.readyState <= 1) { if (then) { if (P.ws.readyState === 1) then(); else P.ws.addEventListener('open', then, { once: true }); } return; }
    var ws; try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/watch-ws?t=' + encodeURIComponent(Hub.token())); } catch (e) { return; }
    P.ws = ws;
    ws.onopen = function () { P.backoff = 1000; wsSend({ t: 'time', c: Date.now() }); if (then) then(); else if (P.code) wsSend({ t: 'join', code: P.code }); };
    ws.onmessage = function (ev) {
      var d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (d.t === 'time' && d.c) { var rtt = Date.now() - d.c; P.offset = d.now + rtt / 2 - Date.now(); }
      else if (d.t === 'party') { P.party = d.party; P.code = d.party.code; P.lastSt = d.party.st; paintParty(); applySync(d.party.st); floatBar(); }
      else if (d.t === 'sync') { if (P.party) P.party.st = d.st; P.lastSt = d.st; applySync(d.st, d.by, d.kind); }
      else if (d.t === 'chatlog') { P.chat = d.chat || []; paintChat(); }
      else if (d.t === 'chat') { P.chat.push(d.msg); if (P.chat.length > 80) P.chat.shift(); paintChat(); }
      else if (d.t === 'react') floatReact(d.e);
      else if (d.t === 'err') Hub.toast(d.message, { bad: true });
      else if (d.t === 'kicked') { Hub.toast('The party leader removed you from the party.'); endLocal(); }
      else if (d.t === 'left') endLocal();
    };
    ws.onclose = function () { P.ws = null; if (P.code) { setTimeout(function () { if (P.code && !P.ws) connect(); }, P.backoff); P.backoff = Math.min(15000, P.backoff * 2); } };
  }
  function endLocal() { P.code = ''; P.party = null; P.chat = []; floatBar(); if (Hub.parse().name === 'watch' && Hub.parse().args[0] === 'party') location.hash = '#/watch'; }
  function startParty(videoId) { connect(function () { wsSend({ t: 'create', video: videoId || '', open: true }); }); P.want = 'new'; location.hash = '#/watch/party/new'; }
  function isLeader() { return !!(P.party && Hub.me && P.party.host === Hub.me.id); }
  function serverNow() { return Date.now() + P.offset; }
  var applying = 0;
  function applySync(st, by, kind) {
    var ui = P.ui; if (!ui || !ui.video || !st || !ui.video.src) return;
    var v = ui.video, target = st.t + (st.playing ? Math.max(0, serverNow() - st.now) / 1000 : 0);
    applying = Date.now();
    if (Math.abs((v.currentTime || 0) - target) > (isLeader() ? 3 : 1.2)) { try { v.currentTime = target; } catch (e) {} }
    if (st.playing && v.paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { ui.tap.hidden = false; }); }
    else if (!st.playing && !v.paused) v.pause();
    if (by && kind && by !== (Hub.me && Hub.me.name)) ui.status.textContent = by + (kind === 'play' ? ' pressed play' : kind === 'pause' ? ' paused' : ' skipped');
  }
  setInterval(function () { if (P.ui && P.ui.video && P.ui.video.isConnected && P.lastSt && !isLeader()) applySync(P.lastSt); }, 4000);
  function floatReact(e) { var ui = P.ui; if (!ui || !ui.stage.isConnected) return; var s = h('span', { class: 'wt-react', text: e, style: 'left:' + (10 + Math.random() * 75) + '%' }); ui.stage.appendChild(s); setTimeout(function () { s.remove(); }, 2500); }
  function floatBar() {
    var old = document.getElementById('wtFloat'); if (old) old.remove();
    if (!P.code || !P.party || (Hub.parse().name === 'watch' && Hub.parse().args[0] === 'party')) return;
    var b = h('button', { id: 'wtFloat', class: 'wt-float', type: 'button', onclick: function () { location.hash = '#/watch/party/' + P.code; } }, [h('i', { class: 'x3-ring' }), h('span', { text: 'Party · ' + P.party.members.length + ' · Back to party' })]);
    document.body.appendChild(b);
  }
  window.addEventListener('hashchange', function () { setTimeout(floatBar, 50); });

  function partyView(code) {
    var v = h('div', { class: 'wt-page' });
    if (code && code !== 'new' && code !== P.code) { P.code = code.toUpperCase(); connect(function () { wsSend({ t: 'join', code: P.code }); }); }
    else if (code === 'new' && !P.want && !P.code) { location.replace('#/watch'); return v; }
    P.want = '';
    var video = h('video', { playsinline: '', preload: 'auto', controls: '' }), tap = h('div', { class: 'tap', hidden: true, text: 'Tap to join the party’s video' });
    var empty = h('div', { class: 'tap', style: 'cursor:default;text-align:center;padding:20px' });
    var stage = h('div', { class: 'wt-vid' }, [video, empty, tap]);
    var title = h('h1', { class: 'wt-h1' }), status = h('div', { class: 'wt-sub' }), row = h('div', { class: 'wt-row' });
    var members = h('div', { class: 'x3-sec' }), chat = h('div', { class: 'x3-chat', 'aria-live': 'polite' });
    var say = h('input', { placeholder: 'Message the party', maxlength: '200', 'aria-label': 'Party chat' });
    var chatForm = h('form', { class: 'x3-in' }, [say, h('button', { type: 'submit', text: 'Send' })]);
    chatForm.addEventListener('submit', function (e) { e.preventDefault(); var t = say.value.trim(); if (!t) return; wsSend({ t: 'chat', text: t }); say.value = ''; });
    var rx = h('div', { class: 'x3-rx' }); ['😂', '🔥', '😮', '❤️', '👏', '💀'].forEach(function (e) { rx.appendChild(h('button', { type: 'button', text: e, 'aria-label': 'React ' + e, onclick: function () { wsSend({ t: 'react', e: e }); } })); });
    var head = h('div', { class: 'x3-h' }, [h('i', { class: 'x3-ring' }), h('b', { text: 'Party' }), h('span', { class: 'x3-count' })]);
    var codeLine = h('div', { style: 'padding:10px 14px;font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap' });
    var legend = h('div', { class: 'x3-legend' });
    var guide = h('div', { class: 'x3' }, [head, codeLine, members, chat, rx, chatForm, legend]);
    v.appendChild(h('div', { class: 'wt-play' }, [h('div', {}, [stage, title, status, row]), guide]));
    P.ui = { video: video, tap: tap, empty: empty, stage: stage, title: title, status: status, row: row, members: members, chat: chat, head: head, codeLine: codeLine, legend: legend };
    tap.addEventListener('click', function () { tap.hidden = true; if (P.lastSt) applySync(P.lastSt); });
    // the leader's player drives everyone else's
    function lead(kind) { if (!isLeader() || Date.now() - applying < 400) return; wsSend({ t: kind, time: video.currentTime }); }
    video.addEventListener('play', function () { lead('play'); }); video.addEventListener('pause', function () { if (!video.ended) lead('pause'); }); video.addEventListener('seeked', function () { lead('seek'); });
    video.addEventListener('play', function () { if (!isLeader() && P.lastSt && !P.lastSt.playing && Date.now() - applying > 400) { applySync(P.lastSt); status.textContent = 'Only the party leader can play and pause.'; } });
    video.addEventListener('pause', function () { if (!isLeader() && P.lastSt && P.lastSt.playing && !video.ended && Date.now() - applying > 400) { applySync(P.lastSt); status.textContent = 'Only the party leader can play and pause.'; } });
    video.addEventListener('error', function () { if (video.src && !/via=site/.test(video.src) && P.party && P.party.video) { var t = video.currentTime; video.src = P.party.video.file + '?via=site'; video.addEventListener('loadedmetadata', function () { try { video.currentTime = t; } catch (e) {} if (P.lastSt) applySync(P.lastSt); }, { once: true }); } });
    video.addEventListener('loadedmetadata', function () { if (P.lastSt) applySync(P.lastSt); });
    paintParty(); paintChat();
    if (!P.ws) connect();
    return v;
  }
  function paintParty() {
    var ui = P.ui; if (!ui || !ui.video.isConnected) return; var p = P.party;
    if (!p) { ui.title.textContent = 'Joining the party…'; return; }
    if (Hub.parse().args[1] !== p.code) history.replaceState(null, '', '#/watch/party/' + p.code);
    var lead = isLeader();
    ui.head.querySelector('.x3-count').textContent = p.members.length + ' of 16';
    Hub.clear(ui.codeLine); ui.codeLine.appendChild(h('span', { text: 'Party code' })); ui.codeLine.appendChild(h('span', { class: 'x3-code', text: p.code }));
    ui.codeLine.appendChild(h('button', { type: 'button', class: 'btn sm', style: 'margin-left:auto;background:#fff;color:#1b2730', text: 'Copy invite link', onclick: function () { var link = location.origin + location.pathname + '#/watch/party/' + p.code; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { Hub.toast('Invite link copied'); }, function () { Hub.toast('Party code: ' + p.code); }); } }));
    Hub.clear(ui.members);
    p.members.forEach(function (m) {
      var r = h('div', { class: 'x3-m' }, [h('span', { class: 'x3-av', text: initials(m.name) }), h('span', { text: Hub.clean(m.name) })]);
      if (m.host) r.appendChild(h('span', { class: 'lead', text: 'Party leader' }));
      else if (lead) r.appendChild(h('span', { class: 'mini' }, [h('button', { type: 'button', text: 'Make leader', onclick: function () { wsSend({ t: 'lead', uid: m.uid }); } }), h('button', { type: 'button', text: 'Remove', onclick: function () { wsSend({ t: 'kick', uid: m.uid }); } })]));
      ui.members.appendChild(r);
    });
    Hub.clear(ui.legend);
    if (lead) ui.legend.appendChild(h('button', { type: 'button', onclick: pickVideo }, [h('i', { class: 'A', text: 'A' }), 'Pick video']));
    ui.legend.appendChild(h('button', { type: 'button', onclick: function () { wsSend({ t: 'leave' }); } }, [h('i', { class: 'B', text: 'B' }), 'Leave party']));
    if (lead) ui.legend.appendChild(h('button', { type: 'button', onclick: function () { wsSend({ t: 'open', open: !p.open }); } }, [h('i', { class: 'X', text: 'X' }), p.open ? 'Make private' : 'Make public']));
    ui.legend.appendChild(h('button', { type: 'button', onclick: function () { location.hash = '#/watch'; } }, [h('i', { class: 'Y', text: 'Y' }), 'Browse (party stays on)']));
    var vid = p.video;
    if (!vid) {
      ui.video.removeAttribute('src'); ui.video.load(); ui.empty.hidden = false; ui.empty.textContent = lead ? 'You’re the party leader. Pick a video to start.' : 'Waiting for the party leader to pick a video…';
      ui.title.textContent = (p.hostName ? Hub.clean(p.hostName) + '’s party' : 'Party');
      Hub.clear(ui.row); if (lead) ui.row.appendChild(btn('Pick a video', 'tv', pickVideo, 'primary'));
      return;
    }
    ui.empty.hidden = true;
    if (ui.loaded !== vid.id) { ui.loaded = vid.id; ui.video.src = vid.file; if (vid.thumb) ui.video.poster = vid.thumb; }
    ui.title.textContent = Hub.clean(vid.title);
    if (!ui.status.textContent) ui.status.textContent = lead ? 'You’re the party leader: play, pause and skip for everyone.' : 'The party leader controls the video. You can change your own volume.';
    Hub.clear(ui.row); if (lead) ui.row.appendChild(btn('Change video', 'tv', pickVideo));
  }
  function paintChat() {
    var ui = P.ui; if (!ui || !ui.chat.isConnected) return; var c = ui.chat, atBottom = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
    Hub.clear(c); P.chat.forEach(function (m) { c.appendChild(m.sys ? h('p', { class: 'sys', text: m.text }) : h('p', {}, [h('b', { text: Hub.clean(m.name) + ': ' }), Hub.clean(m.text)])); });
    if (atBottom) c.scrollTop = c.scrollHeight;
  }
  function pickVideo() {
    var body = h('div', { class: 'mbody' }, [h('h3', { text: 'Pick a video for the party' })]), grid = h('div', { class: 'wt-grid', style: 'grid-template-columns:repeat(auto-fill,minmax(180px,1fr));max-height:60vh;overflow:auto' }), m;
    var s = h('input', { class: 'input', type: 'search', placeholder: 'Search videos', style: 'margin-bottom:12px' }); body.appendChild(s); body.appendChild(grid);
    function load() { Hub.api('/api/videos' + (s.value.trim() ? '?q=' + encodeURIComponent(s.value.trim()) : '')).then(function (r) { Hub.clear(grid); ((r && r.videos) || []).filter(function (x) { return x.status === 'live'; }).forEach(function (x) { var c = card(x); c.removeAttribute('href'); c.style.cursor = 'pointer'; c.addEventListener('click', function () { wsSend({ t: 'load', id: x.id }); m.close(); }); grid.appendChild(c); }); if (!grid.children.length) grid.appendChild(Hub.emptyState('tv', 'No videos yet', 'Add one first.', btn('Add a video', 'plus', function () { m.close(); Hub.watchAdd(); }, 'primary'))); }); }
    s.addEventListener('input', Hub.debounce(load, 300)); load(); m = Hub.modal(body, { label: 'Pick a video' });
  }

  // ---------- route: #/watch, #/watch/v/<id>, #/watch/party/<code> ----------
  Hub.views.watch = function (a) {
    a = a || [];
    if (Hub.me.kind !== 'user') return Hub.emptyState('tv', 'Sign in to watch', 'Watch needs a ScrollHub account.', h('button', { class: 'btn primary', type: 'button', text: 'Sign in', onclick: function () { Hub.showLogin(); } }));
    if (a[0] === 'v' && a[1]) return videoView(a[1]);
    if (a[0] === 'party' && a[1]) return partyView(a[1]);
    return libraryView();
  };
})();
