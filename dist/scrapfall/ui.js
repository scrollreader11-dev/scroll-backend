/* Scrapfall interface: belt, inventory, crafting, containers, prompts, chat, map. */
(function () {
  'use strict';
  var SF = window.SF, I = SF.ITEMS, R = window.SFR;
  var U = window.SFU = {};
  var $ = function (id) { return document.getElementById(id); };
  var G = null; // the game (send, me, state)
  U.invOpen = false;
  U.typing = false;

  var CATS = [
    ['Common', ['rock', 'torch', 'plan', 'hammer', 'stone_hatchet', 'stone_pick', 'bandage', 'campfire', 'box', 'tc', 'bag', 'wood_door', 'code_lock', 'furnace', 'wb1']],
    ['Tools', ['rock', 'torch', 'plan', 'hammer', 'stone_hatchet', 'stone_pick', 'metal_hatchet', 'metal_pick', 'salvaged_axe', 'salvaged_icepick']],
    ['Build', ['tc', 'wood_door', 'metal_door', 'garage_door', 'armored_door', 'code_lock', 'box', 'large_box', 'furnace', 'campfire', 'bag', 'wb1', 'wb2', 'wb3']],
    ['Defence', ['shotgun_trap', 'landmine', 'auto_turret']],
    ['Weapons', ['spear', 'machete', 'bow', 'revolver', 'smg', 'shotgun', 'rifle', 'bolt', 'launcher']],
    ['Ammo', ['arrow', 'pistol_ammo', 'shell', 'rifle_ammo', 'rocket', 'gunpowder']],
    ['Explosives', ['beancan', 'satchel', 'c4', 'rocket']],
    ['Clothing', ['hood', 'burlap_shirt', 'burlap_pants', 'wood_armor', 'coffee_can', 'roadsign', 'rs_kilt', 'metal_mask', 'metal_chest']],
    ['Medical', ['bandage', 'medkit']],
    ['Resources', ['lgf', 'gunpowder']]
  ];
  var cat = 0;

  U.init = function (game) {
    G = game;
    // belt
    var belt = $('belt'); belt.innerHTML = '';
    for (var i = 0; i < SF.BELT; i++) belt.appendChild(slotEl('b', i, true));
    var bg = $('beltGrid'); bg.innerHTML = ''; for (i = 0; i < SF.BELT; i++) bg.appendChild(slotEl('b', i));
    var mg = $('mainGrid'); mg.innerHTML = ''; for (i = 0; i < SF.MAIN; i++) mg.appendChild(slotEl('m', i));
    var wr = $('wearRow'); wr.innerHTML = ''; ['Head', 'Body', 'Legs'].forEach(function (l, k) { var s = slotEl('w', k); s.dataset.l = l; wr.appendChild(s); });
    var tabs = $('craftTabs'); tabs.innerHTML = '';
    CATS.forEach(function (c, k) { var b = document.createElement('button'); b.textContent = c[0]; b.onclick = function () { cat = k; U.renderCraft(); }; tabs.appendChild(b); });
    $('invClose').onclick = function () { U.toggleInv(false); };
    [].forEach.call($('invTabs').children, function (b) { b.onclick = function () { U.setInvTab(b.dataset.tab); G.sfx('ui'); }; });
    $('inv').addEventListener('pointerdown', function (e) { if (e.target === $('inv')) U.toggleInv(false); });
    $('respawnBeach').onclick = function () { G.send({ t: 'respawn' }); };
    $('mapBtn').onclick = function () { U.toggleMap(); };
    $('bigmap').onclick = function () { U.toggleMap(false); };
    var ci = $('chatIn'), cf = $('chatForm');
    var sendChat = function () { var v = ci.value.trim(); if (v) G.send({ t: 'chat', text: v, team: U.chatTeam ? 1 : 0 }); ci.value = ''; U.closeChat(); };
    $('chatMode').addEventListener('pointerdown', function (e) { e.preventDefault(); });
    $('chatMode').onclick = function () { U.chatTeam = !U.chatTeam; $('chatMode').textContent = U.chatTeam ? 'Team' : 'All'; $('chatMode').classList.toggle('team', U.chatTeam); ci.focus(); };
    $('teamBtn').onclick = function () { U.teamPanel(); };
    $('lbBtn').onclick = function () { G.send({ t: 'board' }); };
    $('ownBtn').onclick = function () { U.ownerPanel(); };
    cf.addEventListener('submit', function (e) { e.preventDefault(); sendChat(); });
    ci.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') U.closeChat();
    });
    ci.addEventListener('keyup', function (e) { e.stopPropagation(); });
    // Tapping or clicking away closes chat, so movement and keys never stay stuck.
    ci.addEventListener('blur', function () { setTimeout(function () { var ae = document.activeElement; if (ae !== ci && ae !== $('chatSend') && ae !== $('chatMode')) U.closeChat(); }, 150); });
    $('chatSend').addEventListener('pointerdown', function (e) { e.preventDefault(); });
    $('chatBtn').onclick = function () { if (U.typing) U.closeChat(); else U.openChat(); };
    var tc = $('tChat'); if (tc) tc.addEventListener('touchend', function (e) { e.preventDefault(); if (U.typing) U.closeChat(); else U.openChat(); });
    document.addEventListener('pointermove', dragMove);
    document.addEventListener('pointerup', dragEnd);
  };
  U.openChat = function () { var ci = $('chatIn'); $('chatForm').classList.remove('hidden'); $('chat').classList.add('open'); ci.focus(); U.typing = true; };
  U.closeChat = function () { if (!U.typing) return; var ci = $('chatIn'); U.typing = false; ci.blur(); $('chatForm').classList.add('hidden'); $('chat').classList.remove('open'); U.typing = false; };

  // ---------- slots ----------
  function slotEl(where, i, isBelt) {
    var d = document.createElement('div'); d.className = 'slot'; d.dataset.w = where; d.dataset.i = i;
    if (isBelt) { var k = document.createElement('span'); k.className = 'k'; k.textContent = i + 1; d.appendChild(k); }
    d.addEventListener('pointerdown', function (e) { dragStart(e, d); });
    d.addEventListener('mouseenter', function (e) { showTip(d, e); });
    d.addEventListener('mouseleave', hideTip);
    d.addEventListener('contextmenu', function (e) { e.preventDefault(); quickUse(d); });
    return d;
  }
  function invArr(w) { var me = G.me; if (!me) return []; if (w === 'b') return me.belt || []; if (w === 'm') return me.main || []; if (w === 'w') return me.wear || []; if (w === 'c') return (G.open && G.open.inv) || []; return []; }
  function fill(el, s) {
    var img = el.querySelector('img'), q = el.querySelector('.q'), am = el.querySelector('.am');
    var key = s ? s.id + '|' + s.q + '|' + (s.a == null ? '' : s.a) : '';
    if (el._key === key) return; el._key = key;
    if (!s) { if (img) img.remove(); if (q) q.remove(); if (am) am.remove(); el.classList.add('empty'); return; }
    el.classList.remove('empty');
    if (!img) { img = document.createElement('img'); img.draggable = false; el.appendChild(img); }
    img.src = R.icon(s.id);
    var it = I[s.id] || {};
    if (s.q > 1 || it.st > 1) { if (!q) { q = document.createElement('span'); q.className = 'q'; el.appendChild(q); } q.textContent = s.q > 1 ? 'x' + s.q : ''; } else if (q) q.remove();
    if (it.mag && it.k !== 'bow') { if (!am) { am = document.createElement('span'); am.className = 'am'; el.appendChild(am); } am.textContent = (s.a || 0) + '/' + it.mag; } else if (am) am.remove();
  }
  U.renderBelt = function () {
    var me = G.me; if (!me) return;
    var els = $('belt').children;
    for (var i = 0; i < els.length; i++) { fill(els[i], (me.belt || [])[i]); els[i].classList.toggle('sel', i === me.sel); }
    U.renderToolbar();
  };
  U.renderInv = function () {
    if (!U.invOpen) return;
    var me = G.me;
    [].forEach.call($('mainGrid').children, function (el, i) { fill(el, (me.main || [])[i]); });
    [].forEach.call($('beltGrid').children, function (el, i) { fill(el, (me.belt || [])[i]); });
    [].forEach.call($('wearRow').children, function (el, i) { fill(el, (me.wear || [])[i]); });
    U.renderCraft(); U.renderCont();
  };
  // ---------- crafting ----------
  function countOf(id) { var me = G.me, n = 0; [me.belt, me.main].forEach(function (inv) { (inv || []).forEach(function (s) { if (s && s.id === id) n += s.q; }); }); return n; }
  U.countOf = countOf;
  U.renderCraft = function () {
    if (!U.invOpen) return;
    var me = G.me; [].forEach.call($('craftTabs').children, function (b, k) { b.classList.toggle('on', k === cat); });
    $('wbTag').textContent = me.wb ? 'Workbench ' + me.wb : '';
    var list = $('craftList'), ids = CATS[cat][1];
    var key = cat + '|' + me.wb + '|' + (me.bps || []).length + '|' + countOf('scrap') + '|' + ids.map(function (id) { var r = SF.RECIPE[id]; return r ? Object.keys(r.cost).map(function (k) { return countOf(k) >= r.cost[k] ? 1 : 0; }).join('') : ''; }).join(',');
    if (list._key !== key) {
      list._key = key; list.innerHTML = '';
      ids.forEach(function (id) {
        var r = SF.RECIPE[id]; if (!r) return;
        var ok = Object.keys(r.cost).every(function (k) { return countOf(k) >= r.cost[k]; }), lock = (me.wb || 0) < r.wb;
        var known = SF.knows(me.bps, id), tech = SF.TECH_OF[id];
        var d = document.createElement('div'); d.className = 'rec' + (lock ? ' lock' : '');
        var cs = Object.keys(r.cost).map(function (k) { return '<span class="' + (countOf(k) >= r.cost[k] ? '' : 'no') + '">' + r.cost[k] + ' ' + I[k].n + '</span>'; }).join(', ');
        d.innerHTML = '<img src="' + R.icon(id) + '"><div><div class="nm">' + I[id].n + (r.qty > 1 ? ' ×' + r.qty : '') + '</div><div class="cs">' + cs + '</div>' + (r.wb ? '<div class="wb">Needs Workbench ' + r.wb + '</div>' : '') + '</div>';
        var b = document.createElement('button');
        if (!known) {
          d.classList.add('lock'); d.style.opacity = 1;
          d.querySelector('.cs').innerHTML = 'Blueprint: <b style="color:#ffd27f">' + tech.cost + ' scrap</b> at Workbench ' + tech.wb;
          b.textContent = 'Learn'; b.style.background = '#2e6db4';
          b.disabled = (me.wb || 0) < tech.wb || countOf('scrap') < tech.cost;
          b.title = (me.wb || 0) < tech.wb ? 'Stand next to a Workbench Level ' + tech.wb : '';
          b.onclick = function () { G.send({ t: 'learn', id: id }); G.sfx('ui'); };
        } else {
          b.textContent = 'Craft'; b.disabled = !ok || lock;
          b.onclick = function (e) { G.send({ t: 'craft', id: id, n: e.shiftKey ? 5 : 1 }); G.sfx('ui'); };
        }
        d.appendChild(b); list.appendChild(d);
      });
    }
    var q = $('craftQ'), cq = me.craft || [];
    var qk = cq.map(function (x) { return x[0] + x[1]; }).join(',');
    if (q._key !== qk) {
      q._key = qk; q.innerHTML = '';
      cq.forEach(function (x, i) { var s = document.createElement('div'); s.className = 'slot'; s.title = 'Click to cancel'; s.innerHTML = '<img src="' + R.icon(x[0]) + '"><span class="q">' + (x[1] > 1 ? 'x' + x[1] : '') + '</span><span class="t"></span>'; s.onclick = function () { G.send({ t: 'cancel', i: i }); }; q.appendChild(s); });
    }
  };
  U.tickCraftTimers = function () {
    var me = G.me; if (!me || !U.invOpen) return;
    var els = $('craftQ').children, cq = me.craft || [];
    for (var i = 0; i < els.length && i < cq.length; i++) { var t = els[i].querySelector('.t'); if (t && i === 0) { var left = Math.max(0, cq[0][2] - (Date.now() - me._at)); t.textContent = Math.ceil(left / 1000) + 's'; } }
  };
  // ---------- containers ----------
  var CNAME = { elite: 'Elite Crate', vend: 'Vending Machine', shop: 'Outpost Shop', turret: 'Auto Turret (put ammo in)', gtrap: 'Shotgun Trap (put shells in)', airdrop: 'Supply Drop', helicrate: 'Helicopter Crate', box: 'Wooden Box', large_box: 'Large Wood Box', stash: 'Backpack', tc: 'Tool Cupboard', furnace: 'Furnace', campfire: 'Camp Fire', recycler: 'Recycler', crate: 'Crate', military: 'Military Crate' };
  U.renderCont = function () {
    var o = G.open, box = $('invCont');
    if (!o || o.id == null) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    $('contTitle').textContent = CNAME[o.kind] || 'Storage';
    var info = '';
    if (o.kind === 'tc') info = o.hours >= 999 ? 'No upkeep due' : 'Upkeep: ' + o.hours + ' h left';
    if (o.kind === 'furnace' || o.kind === 'campfire') info = o.on ? 'Burning' : 'Off';
    if (o.kind === 'recycler') info = o.on ? 'Recycling…' : 'Idle';
    $('contInfo').textContent = info;
    var g = $('contGrid'), inv = o.inv || [];
    g.style.display = o.inv ? '' : 'none';
    renderShop(o);
    if (g.children.length !== inv.length) { g.innerHTML = ''; for (var i = 0; i < inv.length; i++) g.appendChild(slotEl('c', i)); }
    [].forEach.call(g.children, function (el, i) { fill(el, inv[i]); el.style.outline = (o.kind === 'recycler' && i >= 6) ? '1px dashed rgba(123,211,106,.5)' : ''; });
    var acts = $('contActs'), ak = o.kind + '|' + o.on + '|' + o.auth;
    if (acts._key !== ak) {
      acts._key = ak; acts.innerHTML = '';
      var add = function (label, fn, alt) { var b = document.createElement('button'); b.className = 'btn' + (alt ? ' alt' : ''); b.textContent = label; b.onclick = fn; acts.appendChild(b); };
      if (o.kind === 'furnace' || o.kind === 'campfire') add(o.on ? 'Turn off' : 'Light it', function () { G.send({ t: 'toggle' }); });
      if (o.kind === 'turret') add(o.on ? 'Turn off' : 'Turn on', function () { G.send({ t: 'toggle' }); });
      if (o.kind === 'recycler') add(o.on ? 'Stop' : 'Recycle (put items in the left 6 slots)', function () { G.send({ t: 'toggle' }); });
      if (o.kind === 'tc') { add('Clear authorized list', function () { G.send({ t: 'tc', id: o.id, op: 'clear' }); }, true); add('Deauthorize me', function () { G.send({ t: 'tc', id: o.id, op: 'deauth' }); }, true); var p = document.createElement('div'); p.style.cssText = 'font-size:12px;color:var(--dim);width:100%'; p.textContent = o.auth + ' authorized. Put wood, stone and metal here to pay upkeep, or your base slowly decays.'; acts.appendChild(p); }
      if (o.kind === 'crate' || o.kind === 'military' || o.kind === 'airdrop' || o.kind === 'helicrate' || o.kind === 'stash' || o.kind === 'box' || o.kind === 'large_box') add('Take all', function () { (G.open.inv || []).forEach(function (s, i) { if (s) G.send({ t: 'mv', a: 'c', i: i, b: 'm', j: -1 }); }); });
    }
  };

  // ---------- shops and vending machines ----------
  var PAYS = ['scrap', 'metal', 'hqm', 'sulfur', 'wood', 'stone', 'cloth', 'gunpowder', 'lgf', 'rifle_ammo', 'pistol_ammo'];
  function esc(t) { return String(t).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  function renderShop(o) {
    var box = $('contShop');
    if (!o.offers) { box.innerHTML = ''; box._key = ''; return; }
    var key = JSON.stringify([o.id, o.offers, o.own, o.own ? (o.inv || []).map(function (s) { return s ? s.id : ''; }) : 0]);
    if (box._key === key) return; box._key = key;
    var h = '<div style="font-size:13px;color:var(--dim);margin-top:4px">' + esc(o.name || '') + (o.own ? ' · Put stock in the slots above, then add offers.' : '') + '</div>';
    if (!o.offers.length) h += '<div style="margin-top:8px;color:var(--dim)">' + (o.own ? 'No offers yet.' : 'Nothing for sale right now.') + '</div>';
    o.offers.forEach(function (f, i) {
      var out = f.stock === 0;
      h += '<div class="offer"><img src="' + R.icon(f.sell) + '" alt=""><div class="tx">' + f.sq + '× ' + esc(I[f.sell].n) + '<small>for ' + f.pq + ' ' + esc(I[f.pay].n) + (f.stock >= 0 ? ' · ' + f.stock + ' in stock' : '') + '</small></div>' +
        (o.own ? '<button class="btn alt" data-del="' + i + '">Remove</button>' : '<button class="btn" data-buy="' + i + '"' + (out ? ' disabled' : '') + '>' + (out ? 'Sold out' : 'Buy') + '</button>') + '</div>';
    });
    if (o.own) {
      var have = {}; (o.inv || []).forEach(function (s) { if (s) have[s.id] = 1; });
      var sells = Object.keys(have);
      h += '<div class="edit">Sell <input id="vSq" type="number" min="1" value="1"> <select id="vSell">' + (sells.length ? sells.map(function (id) { return '<option value="' + id + '">' + esc(I[id].n) + '</option>'; }).join('') : '<option value="">(put items in first)</option>') + '</select> for <input id="vPq" type="number" min="1" value="10"> <select id="vPay">' + PAYS.map(function (id) { return '<option value="' + id + '">' + esc(I[id].n) + '</option>'; }).join('') + '</select> <button class="btn" id="vAdd">Add offer</button></div>';
    }
    box.innerHTML = h;
    box.querySelectorAll('[data-buy]').forEach(function (b) { b.onclick = function () { G.send({ t: 'buy', dep: o.id, i: +b.dataset.buy, n: 1 }); G.sfx('ui'); }; });
    box.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { G.send({ t: 'vend', dep: o.id, op: 'del', i: +b.dataset.del }); }; });
    var add = $('vAdd'); if (add) add.onclick = function () { var sell = $('vSell').value; if (!sell) return U.toast('Put the items you want to sell in the machine first.'); G.send({ t: 'vend', dep: o.id, op: 'add', sell: sell, sq: +$('vSq').value || 1, pay: $('vPay').value, pq: +$('vPq').value || 1 }); };
    box.querySelectorAll('input,select').forEach(function (el) { el.addEventListener('keydown', function (e) { e.stopPropagation(); }); el.addEventListener('focus', function () { U.typing = true; }); el.addEventListener('blur', function () { U.typing = false; }); });
  }

  // ---------- team ----------
  U.teamOpen = false;
  U.teamPanel = function (refresh) {
    var me = G.me || {}, tm = me.tm || [];
    if (refresh && $('modal').classList.contains('hidden')) { U.teamOpen = false; return; }
    var key = JSON.stringify([tm.map(function (q) { return [q.id, q.on, q.dead, q.lead]; }), me.lead]);
    if (refresh && U.teamKey === key) return; U.teamKey = key;
    var h = '<h2>' + (me.clan ? esc(me.clan) : 'Team') + '</h2>';
    if (!tm.length) h += '<p>You\'re on your own. Invite someone by their name to start a team (up to 8). Teammates can\'t hurt each other, show on your map, and get team chat.</p>';
    else {
      h += '<p>' + tm.length + ' of 8 · tap Chat, then "All" to switch to team chat.</p>';
      tm.forEach(function (q) { h += '<div class="teamrow"><span class="dot' + (q.on ? ' on' : '') + '"></span><span class="nm">' + esc(q.nick) + (q.lead ? ' <small>(leader)</small>' : '') + '<br><small>' + (q.dead ? 'dead' : q.on ? 'online' : 'asleep') + '</small></span>' + (me.lead && q.id !== G.myId ? '<button class="btn alt" data-lead="' + q.id + '">Make leader</button><button class="btn alt" data-kick="' + q.id + '">Remove</button>' : '') + '</div>'; });
    }
    if (tm.length && me.lead) h += '<div class="row" style="margin-top:10px"><input id="tClan" placeholder="Clan name" maxlength="16" value="' + esc(me.clan || '') + '" style="flex:1;min-width:0;background:rgba(0,0,0,.5);color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:8px;font:inherit"><button class="btn alt" id="tClanGo">Name clan</button></div>';
    if (!tm.length || me.lead) h += '<div class="row" style="margin-top:10px"><input id="tName" placeholder="Player name" maxlength="24" style="flex:1;min-width:0;background:rgba(0,0,0,.5);color:var(--ink);border:1px solid var(--line);border-radius:4px;padding:8px;font:inherit"><button class="btn" id="tInvite">Invite</button></div>';
    h += '<div class="row" style="margin-top:12px">' + (tm.length ? '<button class="btn alt" id="tLeave">Leave team</button>' : '') + '<button class="btn alt" id="tClose">Close</button></div>';
    var m = $('modal'); $('modalBox').innerHTML = h; m.classList.remove('hidden'); U.typing = true; U.teamOpen = true;
    var bx = $('modalBox');
    var inv = bx.querySelector('#tInvite'); if (inv) { var ti = bx.querySelector('#tName'); var go = function () { var v = ti.value.trim(); if (v) { G.send({ t: 'team', op: 'invite', name: v }); ti.value = ''; } }; inv.onclick = go; ti.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') go(); if (e.key === 'Escape') U.closeModal(); }); }
    bx.querySelectorAll('[data-kick]').forEach(function (b) { b.onclick = function () { G.send({ t: 'team', op: 'kick', pid: +b.dataset.kick }); }; });
    bx.querySelectorAll('[data-lead]').forEach(function (b) { b.onclick = function () { G.send({ t: 'team', op: 'lead', pid: +b.dataset.lead }); }; });
    var cg = bx.querySelector('#tClanGo'); if (cg) { var tcn = bx.querySelector('#tClan'); tcn.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') cg.click(); }); cg.onclick = function () { G.send({ t: 'team', op: 'name', name: tcn.value }); }; }
    var lv = bx.querySelector('#tLeave'); if (lv) lv.onclick = function () { G.send({ t: 'team', op: 'leave' }); U.closeModal(); };
    bx.querySelector('#tClose').onclick = U.closeModal;
  };

  // ---------- owner command panel (owners only; every button just sends the chat command) ----------
  var OWN_TABS = [
    ['events', '🎉 Events'], ['world', '🌍 World'], ['me', '🧭 Teleport & me'], ['spawn', '🐺 Spawn'], ['items', '🎒 Give items'], ['danger', '⚠ Wipe']
  ];
  var OWN = {
    events: [
      ['🪓', 'Double Gather', 'Trees, rocks and ore give twice as much.', '/event gather', 'min'],
      ['📦', 'Airdrop Rain', 'A supply drop lands every 2 minutes.', '/event drops', 'min'],
      ['🧟', 'Zombie Horde', 'Waves of zombies hunt every player.', '/event horde', 'min'],
      ['👑', 'King of the Hill', 'Hold the Launch Site to score. Most points wins 1,000 scrap.', '/event koth', 'min'],
      ['⏹', 'End the event', 'Stops whatever event is running and announces the result.', '/event stop', '']
    ],
    world: [
      ['☀', 'Daytime', 'Jump the clock to morning.', '/day', ''], ['🌙', 'Night', 'Jump the clock to night. Zombies come out.', '/night', ''],
      ['✈', 'Airdrop (random)', 'A plane drops a crate somewhere on the island.', '/drop', ''], ['🎯', 'Airdrop on me', 'The crate lands right next to you.', '/drop here', ''],
      ['🚁', 'Patrol helicopter', 'Calls the heli onto its normal route.', '/heli', ''], ['🔥', 'Heli at me', 'The heli flies straight at you.', '/heli here', ''],
      ['🚢', 'Cargo Ship', 'Starts the Cargo Ship on its route.', '/cargo', ''], ['⚓', 'Cargo beside me', 'The ship appears next to you.', '/cargo here', ''],
      ['🛡', 'Bradley APC', 'A fresh Bradley at the Launch Site.', '/bradley', ''],
      ['⏳', 'Next wipe', 'Shows when the island resets.', '/nextwipe', ''], ['📊', 'Server stats', 'Tick speed and how many animals and enemies.', '/stats', '']
    ],
    me: [
      ['😇', 'God mode', 'You can\'t be hurt. Run again to turn it off.', '/god', ''],
      ['🏭', 'Scrap Yard', 'Teleport to the Scrap Yard.', '/tp yard', ''], ['🚀', 'Launch Site', 'Teleport to the Launch Site.', '/tp launch', ''],
      ['🏪', 'Outpost', 'Teleport to the safe zone.', '/tp outpost', ''], ['🛒', 'Supermarket', 'Teleport to a supermarket.', '/tp market', ''],
      ['⛽', 'Gas station', 'Teleport to a gas station.', '/tp station', ''], ['📍', 'Coordinates', 'Teleport to a tile on the map.', '/tp', 'xy']
    ],
    spawn: [
      ['🚁', 'Minicopter', 'Spawns next to you. Uses Low Grade Fuel.', '/veh mini', ''], ['🐎', 'Horse', 'Spawns next to you. No fuel needed.', '/veh horse', ''],
      ['🚣', 'Rowboat', 'Spawns at the nearest water.', '/veh boat', ''],
      ['🐔', 'Chickens', 'Up to 10 next to you.', '/spawn chicken', 'n'], ['🐗', 'Boars', 'Up to 10 next to you.', '/spawn boar', 'n'],
      ['🐺', 'Wolves', 'Up to 10 next to you.', '/spawn wolf', 'n'], ['🧟', 'Zombies', 'Up to 10 next to you.', '/spawn feral', 'n'],
      ['🔫', 'Scientists', 'Armed guards, up to 10.', '/spawn scientist', 'n']
    ],
    danger: [
      ['💣', 'Wipe the island', 'Deletes every base and inventory and makes a fresh island. Blueprints stay. Can\'t be undone.', '/wipe yes', 'confirm']
    ]
  };
  var ownTab = 'events', ownQty = 100, ownLast = '';
  function runCmd(cmd) { G.send({ t: 'chat', text: cmd }); ownLast = cmd; var f = $('own').querySelector('.ofoot span'); if (f) f.textContent = 'Sent: ' + cmd; }
  U.ownerPanel = function (tab) {
    if (!G || !G.owner) return;
    if (tab) ownTab = tab;
    var o = $('own'), h = '<div class="ob"><div class="oh"><div class="oc">👑</div><div><h2 id="ownT">Owner commands</h2><p>Every button runs a chat command. Only owners see this.</p></div><button class="ox" type="button" aria-label="Close">✕</button></div><div class="otabs">';
    OWN_TABS.forEach(function (t) { h += '<button type="button" data-t="' + t[0] + '" class="' + (t[0] === ownTab ? 'on' : '') + '">' + t[1] + '</button>'; });
    h += '</div><div class="obody">';
    if (ownTab === 'items') {
      h += '<div class="itopbar"><input class="osearch" placeholder="Search items… (wood, c4, rifle)" aria-label="Search items"><div class="qty">' + [1, 10, 100, 1000, 10000].map(function (q) { return '<button type="button" data-q="' + q + '" class="' + (q === ownQty ? 'on' : '') + '">' + (q >= 1000 ? q / 1000 + 'k' : q) + '</button>'; }).join('') + '</div></div>';
      var seen = {}; CATS.forEach(function (c) { c[1].forEach(function (id) { seen[id] = 1; }); });
      var GIVE = [['Resources and other', Object.keys(I).filter(function (id) { return !seen[id]; })]].concat(CATS);
      GIVE.forEach(function (c) { h += '<div class="osec" data-sec>' + c[0] + '</div><div class="igrid">' + c[1].filter(function (id) { return I[id]; }).map(function (id) { return '<button type="button" class="it" data-id="' + id + '" data-n="' + esc(I[id].n.toLowerCase()) + ' ' + id + '"><img alt="" src="' + R.icon(id) + '">' + esc(I[id].n) + '</button>'; }).join('') + '</div>'; });
    } else {
      h += '<div class="ogrid">';
      (OWN[ownTab] || []).forEach(function (c, i) {
        var extra = c[4] === 'min' ? '<input type="number" min="1" max="240" value="20" aria-label="Minutes" data-x="min"><small style="color:var(--dim)">min</small>' : c[4] === 'n' ? '<input type="number" min="1" max="10" value="3" aria-label="How many" data-x="n">' : c[4] === 'xy' ? '<input type="number" placeholder="x" aria-label="X" data-x="x"><input type="number" placeholder="y" aria-label="Y" data-x="y">' : c[4] === 'confirm' ? '<input placeholder="Type WIPE" aria-label="Type WIPE to confirm" data-x="c" style="flex:1">' : '';
        h += '<div class="ocard' + (ownTab === 'danger' ? ' danger' : '') + '"><div class="ot"><div class="oi">' + c[0] + '</div><b>' + esc(c[1]) + '</b></div><div class="od">' + esc(c[2]) + '</div><code>' + esc(c[3] + (c[4] === 'min' ? ' 20' : c[4] === 'n' ? ' 3' : c[4] === 'xy' ? ' x y' : '')) + '</code><div class="orow">' + extra + '<button type="button" class="go' + (ownTab === 'danger' ? ' red' : '') + '" data-i="' + i + '">' + (ownTab === 'danger' ? 'Wipe' : 'Run') + '</button></div></div>';
      });
      h += '</div>';
    }
    h += '</div><div class="ofoot">Tip: you can also type any of these in chat. Press O to open this, Esc to close.<span>' + (ownLast ? 'Sent: ' + esc(ownLast) : '') + '</span></div></div>';
    o.innerHTML = h; o.classList.remove('hidden'); U.typing = true; U.ownOpen = true;
    o.querySelector('.ox').onclick = U.closeOwner;
    o.onclick = function (e) { if (e.target === o) U.closeOwner(); };
    o.querySelectorAll('.otabs button').forEach(function (b) { b.onclick = function () { U.ownerPanel(b.dataset.t); }; });
    o.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') U.closeOwner(); }); });
    o.querySelectorAll('.go').forEach(function (b) {
      b.onclick = function () {
        var c = OWN[ownTab][+b.dataset.i], card = b.closest('.ocard'), v = function (k) { var x = card.querySelector('[data-x="' + k + '"]'); return x ? x.value.trim() : ''; };
        var cmd = c[3];
        if (c[4] === 'min') cmd += ' ' + Math.max(1, Math.min(240, parseInt(v('min'), 10) || 20));
        else if (c[4] === 'n') cmd += ' ' + Math.max(1, Math.min(10, parseInt(v('n'), 10) || 1));
        else if (c[4] === 'xy') { var x = parseInt(v('x'), 10), y = parseInt(v('y'), 10); if (!(x >= 0 && y >= 0)) { U.toast('Type the x and y tile numbers first.'); return; } cmd += ' ' + x + ' ' + y; }
        else if (c[4] === 'confirm') { if (v('c').toUpperCase() !== 'WIPE') { U.toast('Type WIPE in the box to confirm.'); return; } }
        runCmd(cmd); U.toast('Ran ' + cmd);
      };
    });
    var srch = o.querySelector('.osearch');
    if (srch) {
      srch.addEventListener('input', function () { var q = srch.value.trim().toLowerCase(); o.querySelectorAll('.it').forEach(function (b) { b.style.display = !q || b.dataset.n.indexOf(q) >= 0 ? '' : 'none'; }); o.querySelectorAll('[data-sec]').forEach(function (sec) { var g = sec.nextElementSibling; var any = [].some.call(g.children, function (b) { return b.style.display !== 'none'; }); sec.style.display = g.style.display = any ? '' : 'none'; }); });
      setTimeout(function () { srch.focus(); }, 30);
    }
    o.querySelectorAll('.qty button').forEach(function (b) { b.onclick = function () { ownQty = +b.dataset.q; o.querySelectorAll('.qty button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    o.querySelectorAll('.it').forEach(function (b) { b.onclick = function () { runCmd('/give ' + b.dataset.id + ' ' + ownQty); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }; });
  };
  U.closeOwner = function () { var o = $('own'); o.classList.add('hidden'); o.innerHTML = ''; U.typing = false; U.ownOpen = false; };

  // ---------- leaderboards ----------
  U.boardPanel = function (b) {
    if (!b) return;
    var tab = function (title, rows, key, unit) {
      var h = '<div class="lbcol"><h3>' + title + '</h3>';
      if (!rows || !rows.length) h += '<p class="lbnone">Nobody yet this wipe.</p>';
      else rows.forEach(function (r, i) { h += '<div class="lbrow"><span class="lbn">' + (i + 1) + '</span><span class="lbname">' + esc(r.n) + (r.c ? ' <small>[' + esc(r.c) + ']</small>' : '') + '</span><b>' + r[key] + '</b><small>' + unit + '</small></div>'; });
      return h + '</div>';
    };
    var h = '<h2>Leaderboards</h2><p>This wipe' + (b.nextWipe ? ' · resets ' + new Date(b.nextWipe).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '') + '</p><div class="lbgrid">' +
      tab('Most kills', b.kills, 'k', 'kills') + tab('Top raiders', b.raids, 'r', 'pieces') + tab('Biggest bases', b.bases, 'b', 'pieces') +
      '<div class="lbcol"><h3>Clans</h3>' + ((b.clans || []).length ? b.clans.map(function (k, i) { return '<div class="lbrow"><span class="lbn">' + (i + 1) + '</span><span class="lbname">' + esc(k.n) + ' <small>' + k.m + ' members</small></span><b>' + k.k + '</b><small>kills</small></div>'; }).join('') : '<p class="lbnone">Name your team in the Team panel to show up here.</p>') + '</div></div>';
    if (b.last) h += '<p style="margin-top:12px">Last wipe\'s winners: ' + ['kills', 'raids', 'bases'].map(function (k) { var w = b.last[k] && b.last[k][0]; return w ? ({ kills: 'kills', raids: 'raids', bases: 'base' }[k] + ' ' + esc(w.n)) : ''; }).filter(Boolean).join(' · ') + '</p>';
    h += '<div class="row" style="margin-top:12px"><button class="btn alt" id="lbClose">Close</button></div>';
    var mb = $('modalBox'); mb.innerHTML = h; mb.style.maxWidth = '860px'; mb.style.width = 'calc(100vw - 32px)'; $('modal').classList.remove('hidden'); U.typing = true; U.teamOpen = false; U.boardOpen = true;
    $('lbClose').onclick = U.closeModal;
  };

  // ---------- drag & drop ----------
  var drag = null;
  function dragStart(e, el) {
    var w = el.dataset.w, i = +el.dataset.i, s = invArr(w)[i];
    if (w === 'b' && !U.invOpen && el.parentNode.id === 'belt') { G.select(i); e.preventDefault(); return; }
    if (!s) return;
    e.preventDefault();
    drag = { w: w, i: i, s: s, el: el, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, split: e.button === 2 || e.ctrlKey };
    try { el.setPointerCapture(e.pointerId); } catch (er) {}
  }
  function dragMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 6) {
      drag.moved = true; var g = drag.ghost = document.createElement('img'); g.src = R.icon(drag.s.id); g.style.cssText = 'position:fixed;width:54px;height:54px;pointer-events:none;z-index:50;opacity:.9;'; document.body.appendChild(g); hideTip();
    }
    if (drag.ghost) { drag.ghost.style.left = (e.clientX - 27) + 'px'; drag.ghost.style.top = (e.clientY - 27) + 'px'; }
    var over = document.elementFromPoint(e.clientX, e.clientY); over = over && over.closest ? over.closest('.slot') : null;
    document.querySelectorAll('.slot.drag-over').forEach(function (x) { x.classList.remove('drag-over'); });
    if (over && drag.moved) over.classList.add('drag-over');
  }
  function dragEnd(e) {
    if (!drag) return; var d = drag; drag = null;
    if (d.ghost) d.ghost.remove();
    document.querySelectorAll('.slot.drag-over').forEach(function (x) { x.classList.remove('drag-over'); });
    if (!d.moved) { // a click: quick move (into the open container, or between inventory and belt)
      var now = Date.now();
      if (d.w === 'b' && !U.invOpen) return;
      var dest = G.open && G.open.id != null ? (d.w === 'c' ? 'm' : 'c') : (d.w === 'm' ? 'b' : d.w === 'w' ? 'm' : 'm');
      if (d.w !== 'c' && (I[d.s.id] || {}).k === 'wear' && !(G.open && G.open.id != null)) dest = 'w';
      if (e.shiftKey || (now - (d.el._tap || 0) < 350) || G.touch) { G.send({ t: 'mv', a: d.w, i: d.i, b: dest, j: dest === 'w' ? 0 : -1 }); G.sfx('ui'); }
      d.el._tap = now; return;
    }
    var over = document.elementFromPoint(e.clientX, e.clientY);
    var slot = over && over.closest ? over.closest('.slot') : null;
    if (!slot) { // dropped outside the panels: drop on the ground
      if (!over || over.id === 'inv' || over.id === 'cv') G.send({ t: 'drop', a: d.w, i: d.i });
      return;
    }
    var bw = slot.dataset.w, bi = +slot.dataset.i; if (bw == null || isNaN(bi)) return;
    if (bw === d.w && bi === d.i) return;
    var q = d.split ? Math.ceil(d.s.q / 2) : d.s.q;
    G.send({ t: 'mv', a: d.w, i: d.i, b: bw, j: bi, q: q }); G.sfx('ui');
  }
  function quickUse(el) { var w = el.dataset.w, i = +el.dataset.i, s = invArr(w)[i]; if (!s) return; var it = I[s.id]; if (it.k === 'food' || it.k === 'med') G.send({ t: 'eat', a: w, i: i }); }
  function showTip(el, e) {
    var s = invArr(el.dataset.w)[+el.dataset.i]; if (!s || drag) return;
    var it = I[s.id], tip = $('tip'), x = [];
    if (it.dmg) x.push('Damage ' + it.dmg + (it.pellets ? ' ×' + it.pellets : ''));
    if (it.mag && it.ammo) x.push('Uses ' + I[it.ammo].n);
    if (it.prot) x.push('Protection ' + Math.round(it.prot * 100) + '%');
    if (it.food) x.push('Food +' + it.food); if (it.heal) x.push('Heals ' + it.heal);
    if (it.boom) x.push('Breaks a stone wall in ' + SF.RAID[it.boom].stone + ', sheet metal in ' + SF.RAID[it.boom].metal);
    if (it.k === 'food' || it.k === 'med') x.push('Right-click to use');
    tip.innerHTML = '<b>' + it.n + '</b>' + x.join('<br>');
    var r = el.getBoundingClientRect(); tip.style.left = Math.min(innerWidth - 250, r.right + 6) + 'px'; tip.style.top = Math.max(6, r.top - 8) + 'px'; tip.classList.remove('hidden');
  }
  function hideTip() { $('tip').classList.add('hidden'); }

  U.invTab = 'items';
  U.setInvTab = function (tab) { U.invTab = tab; var inv = $('inv'); inv.classList.toggle('tab-items', tab === 'items'); inv.classList.toggle('tab-craft', tab === 'craft'); [].forEach.call($('invTabs').children, function (b) { b.classList.toggle('on', b.dataset.tab === tab); }); };
  U.toggleInv = function (on) {
    U.invOpen = on == null ? !U.invOpen : on;
    $('inv').classList.toggle('hidden', !U.invOpen); $('invClose').classList.toggle('hidden', !U.invOpen); $('invTabs').classList.toggle('hidden', !U.invOpen);
    if (U.invOpen && G.touch) U.setInvTab(G.open && G.open.id != null ? 'items' : U.invTab);
    if (!U.invOpen) { hideTip(); if (G.open && G.open.id != null) G.send({ t: 'close' }); }
    else { [$('mainGrid'), $('beltGrid'), $('wearRow')].forEach(function (g) { [].forEach.call(g.children, function (el) { el._key = null; }); }); $('craftList')._key = null; U.renderInv(); }
  };

  // ---------- tool bars (building plan / hammer) ----------
  U.piece = 'foundation'; U.htier = 'wood';
  var PIECES = [['foundation', 'Foundation', '50 wood'], ['wall', 'Wall', '50 wood'], ['doorway', 'Doorway', '35 wood'], ['window', 'Window', '35 wood'], ['low', 'Low Wall', '25 wood'], ['ceiling', 'Ceiling', '50 wood'], ['stairs', 'Stairs', '50 wood']];
  var HOPS = [['wood', 'Wood', '200 wood'], ['stone', 'Stone', '300 stones'], ['metal', 'Sheet Metal', '200 metal'], ['armored', 'Armored', '25 HQM'], ['repair', 'Repair', ''], ['demolish', 'Demolish', '']];
  U.renderToolbar = function () {
    var me = G.me, h = me && me.belt && me.belt[me.sel], bar = $('toolbar');
    var mode = h && h.id === 'plan' ? 'plan' : h && h.id === 'hammer' ? 'hammer' : '';
    var key = mode + '|' + U.piece + '|' + U.htier;
    if (bar._key === key) return; bar._key = key;
    if (!mode) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden'); bar.innerHTML = '';
    (mode === 'plan' ? PIECES : HOPS).forEach(function (p) {
      var b = document.createElement('button'), ic = G.pieceIcon ? (mode === 'plan' ? G.pieceIcon(p[0], 1) : ({ wood: 1, stone: 2, metal: 3, armored: 4 }[p[0]] ? G.pieceIcon('wall', { wood: 1, stone: 2, metal: 3, armored: 4 }[p[0]]) : p[0] === 'repair' ? R.icon('hammer') : '')) : '';
      b.innerHTML = (ic ? '<img src="' + ic + '" alt="">' : '') + p[1] + (p[2] ? '<small>' + p[2] + '</small>' : '');
      b.classList.toggle('on', mode === 'plan' ? U.piece === p[0] : U.htier === p[0]);
      b.onpointerdown = function (e) { e.stopPropagation(); if (mode === 'plan') U.piece = p[0]; else U.htier = p[0]; U.renderToolbar(); G.sfx('ui'); };
      bar.appendChild(b);
    });
  };
  U.cycleTool = function () {
    var me = G.me, h = me && me.belt && me.belt[me.sel]; if (!h) return false;
    if (h.id === 'plan') { var i = PIECES.findIndex(function (p) { return p[0] === U.piece; }); U.piece = PIECES[(i + 1) % PIECES.length][0]; U.renderToolbar(); return true; }
    if (h.id === 'hammer') { var j = HOPS.findIndex(function (p) { return p[0] === U.htier; }); U.htier = HOPS[(j + 1) % HOPS.length][0]; U.renderToolbar(); return true; }
    return false;
  };

  // ---------- status ----------
  U.renderStats = function () {
    var me = G.me; if (!me) return;
    $('hpTxt').textContent = me.hp; $('foodTxt').textContent = me.food;
    $('hpBar').querySelector('i').style.width = me.hp + '%'; $('foodBar').querySelector('i').style.width = me.food + '%';
    $('hpBar').classList.toggle('low', me.hp < 35); $('bleedTag').classList.toggle('on', !!me.bleed);
    var sf = $('safeTag'); if (sf) { if (me.safe > 0 && !me.dead) { sf.classList.remove('hidden'); sf.textContent = 'Animals leave you alone: ' + Math.floor(me.safe / 60) + ':' + String(me.safe % 60).padStart(2, '0'); } else sf.classList.add('hidden'); }
    $('zoneTag').classList.toggle('hidden', !me.zone || me.dead);
    var rt = $('radTag'); if (me.rad && !me.dead) { rt.classList.remove('hidden'); rt.textContent = me.rad === 2 ? '☢ RADIATION: you need a Hazmat Suit' : '☢ Radiation: Hazmat Suit protecting you'; rt.style.background = me.rad === 2 ? 'rgba(200,40,30,.9)' : 'rgba(170,140,20,.9)'; } else rt.classList.add('hidden');
    var vt = $('vehTag'); if (me.veh && !me.dead) { var fuel = 0; [me.belt, me.main].forEach(function (inv) { (inv || []).forEach(function (s) { if (s && s.id === 'lgf') fuel += s.q; }); }); vt.classList.remove('hidden'); vt.textContent = SF.VEH[me.veh].fuel ? SF.VEH[me.veh].n + ' · fuel ' + fuel + ' · E to get out' : 'Riding a horse · E to get off'; } else vt.classList.add('hidden');
    if (U.teamOpen) U.teamPanel(true);
    var pt = $('privTag');
    if (me.priv === 1) { pt.className = 'ok'; pt.textContent = 'Building allowed'; } else if (me.priv === 2) { pt.className = 'no'; pt.textContent = 'Building blocked'; } else pt.className = 'hidden';
  };
  U.toast = function (text, cls) {
    var d = document.createElement('div'); d.textContent = text; if (cls) d.className = cls; $('toasts').appendChild(d);
    setTimeout(function () { d.remove(); }, cls === 'raid' ? 6000 : 3500);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  };
  U.chatLine = function (m) {
    var d = document.createElement('div');
    if (m.sys) { d.className = 'sys'; d.textContent = m.text; }
    else { if (m.team) d.className = 'team'; var b = document.createElement('b'); b.textContent = (m.team ? '[Team] ' : '') + m.nick + ': '; d.appendChild(b); d.appendChild(document.createTextNode(m.text)); }
    var log = $('chatLog'); log.appendChild(d); while (log.children.length > 9) log.firstChild.remove();
  };
  U.gather = function (txt) { var d = document.createElement('div'); d.textContent = txt; $('gather').appendChild(d); setTimeout(function () { d.remove(); }, 1600); while ($('gather').children.length > 4) $('gather').firstChild.remove(); };

  // ---------- modals ----------
  function modal(html, wire) { var m = $('modal'); $('modalBox').innerHTML = html; m.classList.remove('hidden'); U.typing = true; wire($('modalBox')); }
  U.closeModal = function () { $('modal').classList.add('hidden'); U.typing = false; U.teamOpen = false; U.boardOpen = false; $('modalBox').style.maxWidth = ''; $('modalBox').style.width = ''; };
  U.codePad = function (title, sub, onOk) {
    modal('<h2>' + title + '</h2><p>' + sub + '</p><input id="codeIn" inputmode="numeric" maxlength="4" autocomplete="off"><div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '←'].map(function (k) { return '<button data-k="' + k + '">' + k + '</button>'; }).join('') + '</div><div class="row"><button class="btn" id="mOk">OK</button><button class="btn alt" id="mNo">Cancel</button></div>', function (box) {
      var inp = box.querySelector('#codeIn'); setTimeout(function () { inp.focus(); }, 30);
      box.querySelectorAll('.pad button').forEach(function (b) { b.onclick = function () { var k = b.dataset.k; if (k === 'C') inp.value = ''; else if (k === '←') inp.value = inp.value.slice(0, -1); else if (inp.value.length < 4) inp.value += k; }; });
      var ok = function () { var v = inp.value.replace(/\D/g, ''); if (v.length !== 4) { inp.style.borderColor = '#ff5a4f'; return; } U.closeModal(); onOk(v); };
      box.querySelector('#mOk').onclick = ok; box.querySelector('#mNo').onclick = U.closeModal;
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') ok(); if (e.key === 'Escape') U.closeModal(); });
    });
  };
  U.confirm = function (title, sub, yes, onYes) {
    modal('<h2>' + title + '</h2><p>' + sub + '</p><div class="row"><button class="btn" id="mOk">' + yes + '</button><button class="btn alt" id="mNo">Cancel</button></div>', function (box) { box.querySelector('#mOk').onclick = function () { U.closeModal(); onYes(); }; box.querySelector('#mNo').onclick = U.closeModal; });
  };

  // ---------- death ----------
  U.renderDeath = function () {
    var me = G.me, dd = $('death');
    if (!me || !me.dead) { dd.classList.add('hidden'); return; }
    dd.classList.remove('hidden');
    $('deathTxt').textContent = 'Your things are in a backpack where you fell. Go get them back.';
    var bags = me.bags || [], box = $('deathBags'), key = bags.map(function (b) { return b.id + ':' + Math.ceil(b.cd / 1000); }).join(',');
    if (box._key === key) return; box._key = key; box.innerHTML = '';
    bags.forEach(function (b, k) { var btn = document.createElement('button'); btn.className = 'btn alt'; btn.textContent = 'Sleeping bag ' + (k + 1) + (b.cd > 0 ? ' (ready in ' + Math.ceil(b.cd / 1000) + 's)' : ''); btn.disabled = b.cd > 0; btn.onclick = function () { G.send({ t: 'respawn', bag: b.id }); }; box.appendChild(btn); });
  };

  // ---------- map ----------
  U.mapOpen = false;
  U.toggleMap = function (on) { U.mapOpen = on == null ? !U.mapOpen : on; $('bigmap').classList.toggle('hidden', !U.mapOpen); };
  var mapBase = null;
  U.mapBase = function (map, mons) {
    var N = map.N, cv = document.createElement('canvas'); cv.width = cv.height = N; var c = cv.getContext('2d'), id = c.createImageData(N, N);
    var col = { 0: [31, 96, 160], 1: [62, 140, 200], 2: [228, 205, 146], 3: [80, 164, 78], 4: [48, 132, 66], 5: [150, 164, 166], 6: [74, 74, 74], 7: [217, 130, 74] };
    for (var i = 0; i < N * N; i++) { var cc = col[map.g[i]]; id.data[i * 4] = cc[0]; id.data[i * 4 + 1] = cc[1]; id.data[i * 4 + 2] = cc[2]; id.data[i * 4 + 3] = 255; }
    c.putImageData(id, 0, 0); mapBase = cv; mapBase.mons = mons;
  };
  var MON = { scrapyard: 'Scrap Yard', yard2: 'Junkyard', station: 'Gas Station', market: 'Supermarket', outpost: 'Outpost (safe)', launch: '☢ Launch Site' };
  U.drawMap = function (cv, me, center, zoomTiles, extras) {
    if (!mapBase) return; var c = cv.getContext('2d'), W = cv.width, N = mapBase.width;
    c.imageSmoothingEnabled = false; c.fillStyle = '#1f60a0'; c.fillRect(0, 0, W, W);
    var sx, sy, sw;
    if (center) { sw = zoomTiles; sx = center.x / SF.TILE - sw / 2; sy = center.y / SF.TILE - sw / 2; } else { sw = N; sx = 0; sy = 0; }
    c.drawImage(mapBase, sx, sy, sw, sw, 0, 0, W, W);
    var k = W / sw, P = function (x, y) { return [(x / SF.TILE - sx) * k, (y / SF.TILE - sy) * k]; };
    c.imageSmoothingEnabled = true;
    // bases (blocks) as dark squares
    if (extras && extras.blocks) { c.fillStyle = 'rgba(30,24,20,.8)'; extras.blocks.forEach(function (b) { var p = P(b.x * SF.TILE, b.y * SF.TILE); c.fillRect(p[0], p[1], Math.max(1.5, k), Math.max(1.5, k)); }); }
    if (!center) mapBase.mons.forEach(function (m) { var p = P((m.x + m.w / 2) * SF.TILE, (m.y + m.h / 2) * SF.TILE); var small = m.kind === 'station' || m.kind === 'market'; c.font = 'bold ' + Math.round(W / (small ? 80 : 50)) + 'px sans-serif'; c.globalAlpha = small ? 0.75 : 1; c.textAlign = 'center'; c.fillStyle = 'rgba(0,0,0,.6)'; c.fillText(MON[m.kind], p[0] + 1, p[1] + 1); c.fillStyle = '#ffe2b8'; c.fillText(MON[m.kind], p[0], p[1]); c.globalAlpha = 1; });
    (extras && extras.bags || []).forEach(function (b) { var p = P(b.x, b.y); c.fillStyle = '#3f7fbf'; c.fillRect(p[0] - 4, p[1] - 4, 8, 8); });
    (extras && extras.mates || []).forEach(function (b) { var p = P(b.x, b.y); c.fillStyle = b.on === 0 ? '#5d8a58' : '#8dff7a'; c.strokeStyle = '#0b2a0b'; c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.fill(); c.stroke(); if (!center && b.nick) { c.font = 'bold ' + Math.max(11, Math.round(W / 70)) + 'px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#0b2a0b'; c.fillText(b.nick, p[0] + 1, p[1] - 8); c.fillStyle = '#c9ffbf'; c.fillText(b.nick, p[0], p[1] - 9); } });
    var mark = function (pt, col, label, pulse) { if (!pt) return; var p2 = P(pt[0], pt[1]); c.save(); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(p2[0], p2[1], 7 + (pulse ? Math.sin(Date.now() / 160) * 3 : 0), 0, 7); c.stroke(); c.font = 'bold ' + Math.max(11, Math.round(W / 60)) + 'px sans-serif'; c.textAlign = 'center'; c.fillText(label, p2[0], p2[1] - 12); c.restore(); };
    if (extras) { mark(extras.drop, '#ff5a4f', '✈ Drop', true); mark(extras.heli, '#ffd27f', '🚁', true); mark(extras.cargo, '#7ec8ff', '🚢 Cargo', true); mark(extras.wreck, '#ff9248', 'Heli crates', false); }
    if (extras && extras.raid) { var rp = P(extras.raid.x, extras.raid.y); c.strokeStyle = '#ff3b30'; c.lineWidth = 3; c.beginPath(); c.arc(rp[0], rp[1], 12 + Math.sin(Date.now() / 150) * 4, 0, 7); c.stroke(); }
    if (me) { var mp = P(me.x, me.y); c.save(); c.translate(mp[0], mp[1]); c.rotate(me.aim || 0); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(9, 0); c.lineTo(-6, -6); c.lineTo(-3, 0); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  };
})();
