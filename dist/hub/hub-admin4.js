/* Owner panel: Site health, Scheduler and Maintenance mode. */
(function () {
  'use strict';
  var Hub = window.Hub; if (!Hub || !Hub.adminKit) return;
  var K = Hub.adminKit, P = K.PANES, h = Hub.h, card = K.card, btn = K.btn, inp = K.inp, field = K.field, post = K.post, toastErr = K.toastErr, empty = K.empty, loading = K.loading;
  function addTab(t, after) { if (K.TABS.some(function (x) { return x[0] === t[0]; })) return; var i = K.TABS.findIndex(function (x) { return x[0] === after; }); if (i < 0) K.TABS.push(t); else K.TABS.splice(i + 1, 0, t); }
  addTab(['health', 'Site health', 'heart', 1, 'Monitor', 'errors slow pages speed latency memory cpu uptime status down crash health'], 'overview');
  addTab(['schedule', 'Scheduler', 'calendar', 1, 'Fun and events', 'schedule later timer automatic weekly daily new years countdown'], 'events');
  addTab(['emotes', 'Emote review', 'circle-check', 0, 'Review', 'emotes custom player made approve reject pictures drawings'], 'subs');
  addTab(['clips', 'Clips', 'video', 0, 'Review', 'clips videos recordings shared links delete'], 'emotes');
  addTab(['maint', 'Maintenance mode', 'life-buoy', 1, 'Site', 'maintenance downtime offline closed update be right back'], null);

  function fmtN(n) { n = +n || 0; return n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(0) + 'K' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : String(Math.round(n)); }
  function fmtB(b) { b = +b || 0; return b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : b > 1e3 ? Math.round(b / 1e3) + ' KB' : b + ' B'; }
  function fmtUp(s) { var d = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + 'd ' : '') + hh + 'h ' + m + 'm'; }
  function hm(t) { return new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function css() {
    if (document.getElementById('hlCss')) return;
    var s = document.createElement('style'); s.id = 'hlCss';
    s.textContent = [
      '.hl-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:14px}',
      '.hl-range{display:inline-flex;padding:3px;border-radius:12px;background:var(--surface2);border:1px solid var(--stroke)}.hl-range button{border:0;background:none;color:var(--text2);font:600 13px var(--font);padding:7px 12px;border-radius:9px;cursor:pointer}.hl-range button.on{background:var(--blue);color:#fff}',
      '.hl-verdict{display:flex;gap:14px;align-items:center;padding:16px 18px;border-radius:16px;border:1px solid var(--stroke);background:var(--surface2);margin-bottom:14px}',
      '.hl-dot{width:14px;height:14px;border-radius:50%;flex:none;box-shadow:0 0 0 5px color-mix(in srgb,currentColor 18%,transparent)}.hl-verdict b{font-size:18px;display:block}.hl-verdict ul{margin:4px 0 0;padding-left:18px;color:var(--text2);font-size:13px}',
      '.hl-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-bottom:14px}',
      '.hl-tile{padding:12px 14px;border-radius:14px;background:var(--surface2);border:1px solid var(--stroke);min-width:0}.hl-tile span{display:block;font-size:12px;color:var(--text3)}.hl-tile b{display:block;font-size:22px;font-variant-numeric:tabular-nums;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hl-tile small{color:var(--text3);font-size:12px}',
      '.hl-charts{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr));gap:12px;margin-bottom:14px}',
      '.hl-chart{position:relative;padding:12px 14px 8px;border-radius:14px;background:var(--surface2);border:1px solid var(--stroke);min-width:0}.hl-chart h4{margin:0;font-size:13px;font-weight:600;color:var(--text2);display:flex;gap:12px;flex-wrap:wrap;align-items:center}.hl-chart h4 i{display:inline-block;width:10px;height:3px;border-radius:2px;margin-right:5px;vertical-align:middle}.hl-chart h4 em{font-style:normal;font-weight:500;color:var(--text3)}',
      '.hl-chart canvas{display:block;width:100%;height:150px;margin-top:6px;cursor:crosshair}.hl-tip{position:absolute;pointer-events:none;padding:6px 9px;border-radius:9px;background:#0b1224;border:1px solid var(--stroke2);font-size:12px;white-space:nowrap;z-index:2;box-shadow:0 8px 20px rgba(0,0,0,.4)}',
      '.hl-tbl{width:100%;border-collapse:collapse;font-size:13px}.hl-tbl th{text-align:left;font-weight:600;color:var(--text3);padding:6px 8px;border-bottom:1px solid var(--stroke)}.hl-tbl td{padding:7px 8px;border-bottom:1px solid var(--stroke);font-variant-numeric:tabular-nums}.hl-tbl td.r,.hl-tbl th.r{text-align:right}.hl-tbl code{font-size:12px;color:var(--text);word-break:break-all}',
      '.hl-wrap{overflow-x:auto}.hl-bar{display:inline-block;height:6px;border-radius:3px;background:var(--warn);vertical-align:middle;margin-left:6px}',
      '.hl-err{padding:9px 0;border-bottom:1px solid var(--stroke);font-size:13px}.hl-err code{display:block;color:#fca5a5;white-space:pre-wrap;word-break:break-word;font-size:12px;margin-bottom:3px}.hl-err small{color:var(--text3)}',
      '.sc-list .sc{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--stroke)}.sc .when{min-width:150px;font-variant-numeric:tabular-nums}.sc .when b{display:block}.sc .when small,.sc .what small{color:var(--text3)}.sc .what{flex:1;min-width:0}.sc .what b{display:block;overflow:hidden;text-overflow:ellipsis}',
      '.sc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}',
      '.mt-state{display:flex;gap:14px;align-items:center;padding:16px;border-radius:14px;margin-bottom:14px;border:1px solid var(--stroke)}.mt-state.on{background:color-mix(in srgb,var(--warn) 14%,transparent);border-color:color-mix(in srgb,var(--warn) 45%,transparent)}.mt-state b{font-size:17px;display:block}'
    ].join('');
    document.head.appendChild(s);
  }

  // ---------- a small line chart (no library) ----------
  function chart(title, series, data, opts) {
    opts = opts || {};
    var box = h('div', { class: 'hl-chart' }), head = h('h4'), cv = document.createElement('canvas'), tip = h('div', { class: 'hl-tip', hidden: true });
    head.appendChild(document.createTextNode(title + ' '));
    series.forEach(function (s) { var l = h('span'); var sw = document.createElement('i'); sw.style.background = s.col; l.appendChild(sw); l.appendChild(document.createTextNode(s.name)); head.appendChild(l); });
    if (opts.note) head.appendChild(h('em', { text: opts.note }));
    box.appendChild(head); box.appendChild(cv); box.appendChild(tip);
    var hover = -1;
    function draw() {
      var dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 400, H = 150; cv.width = W * dpr; cv.height = H * dpr;
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
      var padL = 54, padB = 18, padT = 6, gw = W - padL - 6, gh = H - padB - padT, n = data.length;
      var max = opts.max || 0; series.forEach(function (s) { data.forEach(function (d) { max = Math.max(max, +d[s.key] || 0); }); });
      if (opts.limit) max = Math.max(max, opts.limit * 1.1); max = max || 1;
      var mag = Math.pow(10, Math.floor(Math.log10(max))), nice = [1, 2, 2.5, 5, 10].map(function (f) { return f * mag; }).find(function (v) { return v >= max; }) || max; max = nice; if (max <= 6 && !opts.fmt) max = max <= 3 ? 3 : 6;
      c.font = '11px ' + getComputedStyle(document.body).fontFamily; c.fillStyle = 'rgba(185,198,228,.6)'; c.strokeStyle = 'rgba(150,185,255,.10)'; c.lineWidth = 1; c.textAlign = 'right'; c.textBaseline = 'middle';
      for (var g = 0; g <= 3; g++) { var y = padT + gh - gh * g / 3; c.beginPath(); c.moveTo(padL, y + .5); c.lineTo(W - 6, y + .5); c.stroke(); c.fillText((opts.fmt || fmtN)(max * g / 3), padL - 6, y); }
      if (opts.limit) { var ly = padT + gh - gh * opts.limit / max; c.save(); c.setLineDash([4, 4]); c.strokeStyle = 'rgba(248,113,113,.55)'; c.beginPath(); c.moveTo(padL, ly); c.lineTo(W - 6, ly); c.stroke(); c.restore(); }
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      if (n) { [0, Math.floor(n / 2), n - 1].forEach(function (i) { c.fillText(hm(data[i].t), padL + (n === 1 ? gw / 2 : gw * i / (n - 1)), H - 3); }); }
      var X = function (i) { return padL + (n === 1 ? gw / 2 : gw * i / (n - 1)); }, Y = function (v) { return padT + gh - gh * Math.min(1, (+v || 0) / max); };
      series.forEach(function (s, si) {
        if (!n) return;
        if (si === 0 && !opts.noFill) { var gr = c.createLinearGradient(0, padT, 0, padT + gh); gr.addColorStop(0, s.col + '55'); gr.addColorStop(1, s.col + '00'); c.fillStyle = gr; c.beginPath(); c.moveTo(X(0), padT + gh); data.forEach(function (d, i) { c.lineTo(X(i), Y(d[s.key])); }); c.lineTo(X(n - 1), padT + gh); c.closePath(); c.fill(); }
        c.strokeStyle = s.col; c.lineWidth = s.bar ? 0 : 2; c.lineJoin = 'round';
        if (s.bar) { c.fillStyle = s.col; var bw = Math.max(1.5, gw / n * .6); data.forEach(function (d, i) { var v = +d[s.key] || 0; if (v > 0) c.fillRect(X(i) - bw / 2, Y(v), bw, padT + gh - Y(v)); }); }
        else { c.beginPath(); data.forEach(function (d, i) { if (i) c.lineTo(X(i), Y(d[s.key])); else c.moveTo(X(i), Y(d[s.key])); }); c.stroke(); }
      });
      if (hover >= 0 && hover < n) { c.strokeStyle = 'rgba(255,255,255,.3)'; c.beginPath(); c.moveTo(X(hover) + .5, padT); c.lineTo(X(hover) + .5, padT + gh); c.stroke(); series.forEach(function (s) { if (s.bar) return; c.fillStyle = s.col; c.beginPath(); c.arc(X(hover), Y(data[hover][s.key]), 3.5, 0, 7); c.fill(); }); }
      box._X = X; box._n = n;
    }
    cv.addEventListener('mousemove', function (e) {
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, n = data.length; if (!n) return;
      var i = Math.round((x - 54) / Math.max(1, (r.width - 60)) * (n - 1)); i = Math.max(0, Math.min(n - 1, i)); hover = i; draw();
      var d = data[i]; tip.hidden = false; tip.innerHTML = ''; tip.appendChild(h('b', { text: hm(d.t) }));
      series.forEach(function (s) { tip.appendChild(h('div', { text: s.name + ': ' + (opts.fmt || fmtN)(d[s.key] || 0) })); });
      var tx = Math.min(r.width - 140, Math.max(0, x + 12)); tip.style.left = (tx + 14) + 'px'; tip.style.top = '34px';
    });
    cv.addEventListener('mouseleave', function () { hover = -1; tip.hidden = true; draw(); });
    box._draw = draw; requestAnimationFrame(draw);
    return box;
  }

  // ---------- Site health ----------
  P.health = function (host) {
    css();
    var range = '1h', top = h('div', { class: 'hl-top' }), rg = h('div', { class: 'hl-range', role: 'tablist' }), body = h('div'), stamp = h('span', { class: 'hint' }), timer = null;
    ['15m', '1h', '6h', '24h'].forEach(function (r) { var b = h('button', { type: 'button', text: r === '15m' ? '15 min' : r === '1h' ? '1 hour' : r === '6h' ? '6 hours' : '24 hours', class: r === range ? 'on' : '' }); b.addEventListener('click', function () { range = r; [].forEach.call(rg.children, function (x) { x.classList.toggle('on', x === b); }); load(); }); rg.appendChild(b); });
    top.appendChild(rg); top.appendChild(h('div', { class: 'adm-row', style: 'gap:10px;align-items:center' }, [stamp, btn('Refresh', function () { load(); }, { ghost: true, icon: 'refresh-cw' })]));
    host.appendChild(top); host.appendChild(body); body.appendChild(loading());
    var charts = [];
    window.addEventListener('resize', function () { charts.forEach(function (c) { c._draw && c._draw(); }); });
    function load() {
      post({ action: 'health.get', range: range }).then(function (r) {
        if (!document.body.contains(host)) { clearInterval(timer); return; }
        if (!r || !r.ok) { Hub.clear(body); body.appendChild(empty((r && (r.message || r.error)) || 'Could not load site health.')); return; }
        paint(r); stamp.textContent = 'Updated ' + hm(Date.now()) + ' · refreshes every 30 s';
      });
    }
    function paint(r) {
      Hub.clear(body); charts = [];
      var v = r.verdict, col = v.level >= 2 ? 'var(--bad)' : v.level === 1 ? 'var(--warn)' : 'var(--ok)';
      var dot = h('span', { class: 'hl-dot' }); dot.style.background = col; dot.style.color = col;
      var vb = h('div', {}, [h('b', { text: v.level >= 2 ? 'The site is struggling' : v.level === 1 ? 'Mostly fine, with a few warnings' : 'Everything looks healthy' }), v.reasons.length ? h('ul', {}, v.reasons.map(function (x) { return h('li', { text: x.text }); })) : h('div', { class: 'hint', text: 'Answers are fast, nothing is failing and the server has room to spare. Based on the last 5 minutes.' })]);
      body.appendChild(h('div', { class: 'hl-verdict' }, [dot, vb]));
      var t = r.totals, nw = r.now_ || {}, fail = t.req ? (t.e5 / t.req * 100) : 0;
      function tile(label, value, sub) { return h('div', { class: 'hl-tile' }, [h('span', { text: label }), h('b', { text: value }), sub ? h('small', { text: sub }) : null]); }
      body.appendChild(h('div', { class: 'hl-tiles' }, [
        tile('Up for', fmtUp(r.up), 'node ' + r.node),
        tile('Requests', fmtN(t.req), Math.round(t.req / Math.max(1, r.minutes)) + ' a minute'),
        tile('Typical answer', t.p50 + ' ms', '95% under ' + t.p95 + ' ms'),
        tile('Server errors', fail.toFixed(fail < 1 ? 2 : 1) + '%', t.e5 + ' failed · ' + t.errs + ' logged'),
        tile('Players online', fmtN(nw.online), (nw.sockets || 0) + ' live connections'),
        tile('Memory', (nw.rss || 0) + ' MB', 'CPU ' + (nw.cpu || 0) + '%'),
        tile('Database traffic', fmtB(t.dbb), fmtN(t.dbc) + ' commands in this range')
      ]));
      var S = r.series, grid = h('div', { class: 'hl-charts' });
      [chart('Requests a minute', [{ key: 'req', name: 'requests', col: '#60a5fa' }, { key: 'e5', name: 'server errors', col: '#f87171', bar: true }], S),
       chart('Answer time', [{ key: 'p95', name: '95% under', col: '#fbbf24' }, { key: 'p50', name: 'typical', col: '#34d399' }], S, { fmt: function (v) { return Math.round(v) + ' ms'; }, limit: 800, note: 'red line: slow' }),
       chart('Server busy', [{ key: 'lag', name: 'longest stall', col: '#c084fc' }], S, { fmt: function (v) { return Math.round(v) + ' ms'; }, limit: 150, note: 'how long it was too busy to answer' }),
       chart('CPU and memory', [{ key: 'cpu', name: 'CPU %', col: '#38bdf8' }, { key: 'rss', name: 'memory MB', col: '#f472b6' }], S),
       chart('Players', [{ key: 'online', name: 'online', col: '#34d399' }, { key: 'sockets', name: 'live connections', col: '#818cf8' }], S),
       chart('Database traffic', [{ key: 'dbb', name: 'bytes a minute', col: '#fb923c' }], S, { fmt: fmtB })
      ].forEach(function (c) { charts.push(c); grid.appendChild(c); });
      body.appendChild(grid);
      // slow pages
      var maxP = Math.max.apply(null, r.slow.map(function (x) { return x.p95; }).concat([1]));
      body.appendChild(card('Slowest pages and requests', 'Ranked by how long the slowest 5% take. Anything over a second is worth a look.', r.slow.length ? h('div', { class: 'hl-wrap' }, h('table', { class: 'hl-tbl' }, [h('tr', {}, ['Route', 'Requests', 'Average', '95% under', 'Slowest', 'Failed'].map(function (x, i) { return h('th', { class: i ? 'r' : '', text: x }); }))].concat(r.slow.map(function (x) {
        var bar = h('span', { class: 'hl-bar' }); bar.style.width = Math.max(3, 60 * x.p95 / maxP) + 'px'; if (x.p95 >= 1000) bar.style.background = 'var(--bad)'; else if (x.p95 < 300) bar.style.background = 'var(--ok)';
        return h('tr', {}, [h('td', {}, h('code', { text: x.route })), h('td', { class: 'r', text: fmtN(x.n) }), h('td', { class: 'r', text: x.avg + ' ms' }), h('td', { class: 'r' }, [document.createTextNode(x.p95 + ' ms'), bar]), h('td', { class: 'r', text: x.max + ' ms' }), h('td', { class: 'r', text: x.err ? String(x.err) : '' })]);
      })))) : empty('Not enough traffic yet in this range.')));
      // errors
      var errBox = h('div');
      if (!r.errors.length && !r.fails.length) errBox.appendChild(empty('No errors in this range.'));
      r.errors.forEach(function (e) { errBox.appendChild(h('div', { class: 'hl-err' }, [h('code', { text: e.msg }), h('small', { text: (e.n > 1 ? e.n + ' times · ' : '') + 'last ' + K.agoTxt(e.last) + (e.n > 1 ? ' · first ' + K.agoTxt(e.first) : '') })])); });
      if (r.fails.length) { errBox.appendChild(h('h4', { text: 'Requests that failed', style: 'margin:14px 0 4px;font-size:13px;color:var(--text2)' })); r.fails.forEach(function (f) { errBox.appendChild(h('div', { class: 'hl-err' }, [h('code', { text: f.status + '  ' + f.route }), h('small', { text: f.ms + ' ms · ' + K.agoTxt(f.ts) })])); }); }
      body.appendChild(card('Errors', 'Errors the server wrote down, grouped by message, newest first.', errBox));
      if (r.slowReqs.length) body.appendChild(card('Single slow requests', 'Requests that took more than 1.5 seconds.', h('div', { class: 'hl-wrap' }, h('table', { class: 'hl-tbl' }, [h('tr', {}, ['When', 'Route', 'Status', 'Time'].map(function (x, i) { return h('th', { class: i > 1 ? 'r' : '', text: x }); }))].concat(r.slowReqs.map(function (x) { return h('tr', {}, [h('td', { text: hm(x.ts) }), h('td', {}, h('code', { text: x.route })), h('td', { class: 'r', text: String(x.status) }), h('td', { class: 'r', text: (x.ms / 1000).toFixed(1) + ' s' })]); }))))));
      body.appendChild(h('p', { class: 'hint', text: 'You get a phone notification if the site struggles for 3 minutes in a row (at most one every 30 minutes). History covers the last 24 hours and survives restarts.' }));
    }
    load(); timer = setInterval(function () { if (!document.body.contains(host)) return clearInterval(timer); load(); }, 30000);
  };

  // ---------- Emote review ----------
  P.emotes = function (host) {
    css(); var box = h('div');
    host.appendChild(card('Emotes waiting for review', 'Players draw or upload these. Nobody else sees one until it is approved. Turn down anything rude, scary, hateful, or a real person’s face.', box));
    var REASONS = ['Rude or not OK for ScrollHub', 'Has a real person’s face', 'Copyrighted character or logo', 'Too hard to see'];
    function load() {
      post({ action: 'emotes.pending' }).then(function (r) {
        Hub.clear(box); if (!r || !r.ok) return box.appendChild(empty((r && r.error) || 'Could not load emotes.'));
        if (!r.list.length) return box.appendChild(empty('Nothing waiting. All caught up.'));
        box.appendChild(h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px' }, r.list.map(function (e) {
          var why = h('select', { class: 'input', 'aria-label': 'Reason' }, REASONS.map(function (x) { return h('option', { value: x, text: x }); }));
          return h('div', { class: 'hl-tile', style: 'display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center' }, [
            h('img', { src: e.url, alt: e.name, width: 96, height: 96, style: 'image-rendering:auto;border-radius:12px;background:repeating-conic-gradient(#2c3b5c 0 25%,#22304c 0 50%) 0 0/16px 16px' }),
            h('b', { text: ':' + e.name + ':' }), h('small', { text: 'by ' + e.by + ' · ' + K.agoTxt(e.created) + (e.public ? ' · wants to share it' : ' · private') }),
            h('div', { class: 'adm-row', style: 'gap:6px;justify-content:center' }, [btn('Approve', function (b) { K.busy(b, post({ action: 'emotes.review', id: e.id, ok: true })).then(load); }, { primary: true }), btn('Turn down', function (b) { K.busy(b, post({ action: 'emotes.review', id: e.id, ok: false, note: why.value })).then(load); }, { danger: true })]),
            why
          ]);
        })));
      });
    }
    load();
  };

  // ---------- Clips ----------
  P.clips = function (host) {
    css(); var box = h('div'), note = h('p', { class: 'hint' });
    host.appendChild(card('Shared clips', 'The newest clips players shared. Hidden clips keep their link but leave Best of the week and the Clips page. Delete any that break the rules.', [note, box]));
    function load() {
      post({ action: 'clips.recent' }).then(function (r) {
        Hub.clear(box); if (!r || !r.ok) return box.appendChild(empty((r && r.error) || 'Could not load clips.'));
        note.textContent = r.count + ' clips · ' + (r.bytes / 1048576).toFixed(0) + ' MB of ' + Math.round(r.cap / 1048576) + ' MB used';
        if (!r.clips.length) return box.appendChild(empty('No clips yet.'));
        box.appendChild(h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px' }, r.clips.map(function (c) {
          return h('div', { class: 'hl-tile', style: 'display:flex;flex-direction:column;gap:6px' }, [
            c.thumb ? h('img', { src: c.thumb, alt: '', style: 'width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px' }) : h('div', { style: 'aspect-ratio:16/9;border-radius:10px;background:#0b1224' }),
            h('b', { text: c.title, style: 'font-size:14px' }), h('small', { text: c.by + ' · ' + c.gameName + ' · ' + K.agoTxt(c.created) + ' · ♥ ' + c.likes + ' · ' + c.views + ' plays' + (c.hidden ? ' · hidden from the feed' : '') }),
            h('div', { class: 'adm-row', style: 'gap:6px;flex-wrap:wrap' }, [h('a', { class: 'btn sm', href: c.url, target: '_blank', rel: 'noopener', text: 'Watch' }), btn(c.hidden ? 'Show in feed' : 'Hide from feed', function (b) { K.busy(b, post({ action: 'clips.hide', id: c.id, hidden: !c.hidden })).then(load); }), btn('Delete', function (b) { K.busy(b, post({ action: 'clips.delete', id: c.id })).then(load); }, { danger: true })])
          ]);
        })));
      });
    }
    load();
  };

  // ---------- Site boss (on Boosts and events) ----------
  var evPane = P.events;
  P.events = function (host) {
    css(); var box = h('div');
    host.insertBefore(card('Site boss: King Bust', 'He escapes the casino and attacks the whole site. Every win anywhere hits him: Games, Starship Traitor and the casino. Beat him before time runs out and everyone who fought is paid by damage (top 3 get big bonuses). Every page shows his health bar.', box), host.firstChild);
    function paint(r) {
      Hub.clear(box);
      if (r && r.on) {
        var p = Math.round(r.hp / r.max * 100);
        box.appendChild(h('div', { class: 'mt-state on' }, [h('div', { style: 'flex:1' }, [h('b', { text: 'King Bust is attacking: ' + r.hp.toLocaleString() + ' / ' + r.max.toLocaleString() + ' HP (' + p + '%)' }), h('div', { class: 'hint', text: r.fighters + ' players have hit him ' + r.hits + ' times · ends ' + new Date(r.endsAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + (r.top[0] ? ' · leading: ' + r.top[0].name + ' (' + r.top[0].dmg + ')' : '') })]),
          btn('Stop him', function (b) { K.confirmBox('Stop King Bust?', 'He disappears without anyone getting the reward.', 'Stop him').then(function (ok) { if (ok) K.busy(b, post({ action: 'boss.stop' })).then(load); }); }, { danger: true })]));
        return;
      }
      var hp = inp('HP', { type: 'number', inputmode: 'numeric', value: '5000' }), hrs = inp('Hours', { type: 'number', inputmode: 'numeric', value: '24' });
      if (r && r.result && !r.result.stopped) box.appendChild(h('p', { class: 'hint', text: 'Last time: ' + (r.result.won ? 'defeated by ' + r.result.fighters + ' players' : 'he got away') + '.' }));
      box.appendChild(h('div', { class: 'sc-grid' }, [field('Health', hp), field('Time limit (hours)', hrs)]));
      box.appendChild(h('p', { class: 'hint', text: 'Rough guide: a Bedwars win does 40 damage, so 5,000 HP is about 125 wins. Raise it if lots of people are on.' }));
      box.appendChild(h('div', { class: 'adm-row', style: 'margin-top:10px' }, [btn('Release King Bust', function (b) { K.busy(b, post({ action: 'boss.start', hp: +hp.value, hours: +hrs.value })).then(function (x) { if (!x || !x.ok) return toastErr(x); Hub.toast('King Bust escaped the casino!', {}); load(); if (window.SHBoss) SHBoss.refresh(); }); }, { primary: true })]));
    }
    function load() { post({ action: 'boss.get' }).then(paint); }
    load();
    if (evPane) evPane(host);
  };

  // ---------- Scheduler ----------
  var KIND_UI = [
    ['c2.event', 'Casino event', [['kind', 'Event', 'select', ['fireworks', 'boss', 'wheel', 'spotlight', 'meteor', 'treasure', 'balloons', 'tornado', 'dragon', 'winter', 'uprising', 'giant', 'scrollrain', 'disco', 'blackout', 'golden']]]],
    ['announce', 'Announcement', [['title', 'Title', 'text'], ['content', 'Message', 'text']]],
    ['broadcast', 'Banner', [['text', 'Banner text (empty removes it)', 'text']]],
    ['live.countdown', 'Countdown', [['label', 'What it counts down to', 'text'], ['mins', 'Minutes', 'number']]],
    ['boost.set', 'Scroll boost', [['mult', 'Multiplier', 'select', ['2', '1.5', '3', '5']], ['mins', 'Minutes', 'number']]],
    ['fun.rain', 'Scroll rain', [['amount', 'Scrolls each', 'number']]],
    ['fun.party', 'Party', []],
    ['boss.start', 'Release King Bust', [['hp', 'Health', 'number'], ['hours', 'Hours', 'number']]],
    ['tourney.create', 'Tournament (opens sign-ups)', [['game', 'Game (bw = Bedwars 1v1, traitor = Starship Traitor)', 'select', ['bw', 'traitor']], ['name', 'Name', 'text'], ['size', 'Players', 'select', ['16', '8', '4', '32']], ['signupMins', 'Minutes of sign-ups before it starts', 'number']]],
    ['maint.set', 'Maintenance', [['on', 'Turn it', 'select', ['on', 'off']], ['msg', 'Message for players', 'text'], ['mins', 'Minutes (0 = until you turn it off)', 'number']]]
  ];
  function toLocalInput(t) { var d = new Date(t), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  P.schedule = function (host) {
    css();
    var list = h('div', { class: 'sc-list' }), form = h('div');
    host.appendChild(card('Scheduled', 'Runs on its own at the time you set, even if nobody from staff is online. Times are in your time zone.', list));
    host.appendChild(card('Schedule something', 'Pick what should happen and when. Repeat it daily or weekly for regular events, like a Boss Raid every Friday night.', form));
    var kindSel = h('select', { class: 'input' }); KIND_UI.forEach(function (k) { kindSel.appendChild(h('option', { value: k[0], text: k[1] })); });
    var when = h('input', { class: 'input', type: 'datetime-local' }); when.value = toLocalInput(Date.now() + 3600000 - (Date.now() % 900000));
    var rep = h('select', { class: 'input' }); [['', 'Once'], ['day', 'Every day'], ['week', 'Every week']].forEach(function (o) { rep.appendChild(h('option', { value: o[0], text: o[1] })); });
    var lab = inp('Name (optional), e.g. New Year fireworks'), fields = h('div', { class: 'sc-grid' }), inputs = {};
    function paintFields() {
      Hub.clear(fields); inputs = {};
      var k = KIND_UI.find(function (x) { return x[0] === kindSel.value; });
      k[2].forEach(function (f) { var el; if (f[2] === 'select') { el = h('select', { class: 'input' }); f[3].forEach(function (o) { el.appendChild(h('option', { value: o, text: o })); }); } else { el = inp(f[1], { type: f[2] === 'number' ? 'number' : 'text', inputmode: f[2] === 'number' ? 'numeric' : null }); if (f[0] === 'mins') el.value = '30'; if (f[0] === 'amount') el.value = '25000'; } inputs[f[0]] = el; fields.appendChild(field(f[1], el)); });
    }
    kindSel.addEventListener('change', paintFields); paintFields();
    form.appendChild(h('div', { class: 'sc-grid' }, [field('What', kindSel), field('When', when), field('Repeat', rep), field('Name', lab)]));
    form.appendChild(h('div', { style: 'margin-top:10px' }, fields));
    form.appendChild(h('div', { class: 'adm-row', style: 'margin-top:14px' }, [btn('Add to the schedule', function (b) {
      var at = new Date(when.value).getTime(); if (!at) return Hub.toast('Pick a date and time.', { bad: true });
      var what = { action: kindSel.value }; Object.keys(inputs).forEach(function (k) { var v = inputs[k].value; what[k] = k === 'on' ? v === 'on' : v; });
      K.busy(b, post({ action: 'sched.add', at: at, every: rep.value, label: lab.value, what: what })).then(function (r) { if (!r || !r.ok) return toastErr(r); Hub.toast('Scheduled: ' + r.job.label, {}); lab.value = ''; load(); });
    }, { primary: true, icon: 'calendar' })]));
    function load() {
      post({ action: 'sched.list' }).then(function (r) {
        Hub.clear(list); if (!r || !r.ok) return list.appendChild(empty((r && (r.message || r.error)) || 'Could not load the schedule.'));
        if (!r.jobs.length) return list.appendChild(empty('Nothing scheduled yet.'));
        r.jobs.forEach(function (j) {
          var d = new Date(j.at);
          list.appendChild(h('div', { class: 'sc' }, [
            h('div', { class: 'when' }, [h('b', { text: d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' + hm(j.at) }), h('small', { text: (j.every === 'week' ? 'every week' : j.every === 'day' ? 'every day' : 'once') + (j.runs ? ' · ran ' + j.runs + '×' : '') })]),
            h('div', { class: 'what' }, [h('b', { text: j.label }), h('small', { text: 'by ' + j.by + (j.err ? ' · last run failed: ' + j.err : '') })]),
            btn('Cancel', function (b) { K.busy(b, post({ action: 'sched.cancel', id: j.id })).then(function (x) { if (!x || !x.ok) return toastErr(x); load(); }); }, { ghost: true })
          ]));
        });
      });
    }
    load();
  };

  // ---------- Maintenance mode ----------
  P.maint = function (host) {
    css();
    var state = h('div'), msg = inp('What players see, e.g. "Installing the New Year update."'), mins = inp('Minutes', { type: 'number', inputmode: 'numeric', value: '30' });
    host.appendChild(card('Maintenance mode', 'Shows players a "be right back" page and stops new game connections while you work on the site. Staff keep full access (sign in from the "Staff sign in" link on that page). Players already in a match keep playing until they leave or reload.', [state,
      h('div', { class: 'sc-grid' }, [field('Message', msg), field('Turn off by itself after (minutes, 0 = never)', mins)])]));
    function paint(m) {
      Hub.clear(state);
      var on = m && m.on;
      state.appendChild(h('div', { class: 'mt-state' + (on ? ' on' : '') }, [h('div', { style: 'flex:1' }, [h('b', { text: on ? 'Maintenance is ON' : 'The site is open' }), h('div', { class: 'hint', text: on ? 'Turned on by ' + m.by + ' ' + K.agoTxt(m.at) + (m.until ? ' · turns off at ' + hm(m.until) : ' · stays on until you turn it off') + (m.msg ? ' · "' + m.msg + '"' : '') : 'Players can use everything as normal.' })]),
        on ? btn('Turn it off', function (b) { K.busy(b, post({ action: 'maint.set', on: false })).then(function (r) { if (!r || !r.ok) return toastErr(r); Hub.toast('The site is open again.', {}); paint(r.maint); }); }, { primary: true })
           : btn('Turn maintenance on', function (b) { K.confirmBox('Turn on maintenance?', 'Players will see the maintenance page until it ends. Staff can still sign in.', 'Turn it on').then(function (ok) { if (!ok) return; K.busy(b, post({ action: 'maint.set', on: true, msg: msg.value, mins: +mins.value || 0 })).then(function (r) { if (!r || !r.ok) return toastErr(r); Hub.toast('Maintenance is on.', {}); paint(r.maint); }); }); }, { danger: true })]));
    }
    post({ action: 'maint.get' }).then(function (r) { paint(r && r.maint); });
  };
})();
