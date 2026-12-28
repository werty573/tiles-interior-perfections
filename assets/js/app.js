(function () {
  const D = window.TIP, B = document.body.dataset.base, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tile = s => D.tiles.find(t => t.slug === s), money = n => 'TT$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
  const face = t => `${B}assets/img/f-${t.slug}.webp`, press = (els, on) => els.forEach(e => e.setAttribute('aria-pressed', e === on));
  const icon = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  /* ---------- sums (kept pure so they can be tested) ---------- */
  const Calc = window.TIPCalc = {
    ft: (v, u) => u === 'm' ? v * 3.280839895 : v,
    tiles(sqft, w, h, waste) { return sqft <= 0 ? 0 : Math.ceil(sqft * (1 + waste / 100) / (w * h / 144) - 1e-9); },
    boxes: (n, per) => Math.ceil(n / per),
    combo(len, ht, t, bottom, border, waste) {
      const per = Math.ceil(len * 12 / t.w - 1e-9), rows = Math.ceil(ht * 12 / t.h - 1e-9), bt = Math.min(bottom, rows), bd = Math.min(border, rows - bt), top = rows - bt - bd, k = r => Math.ceil(per * r * (1 + waste / 100) - 1e-9);
      return { per, rows, bottomRows: bt, borderRows: bd, topRows: top, bottom: k(bt), border: k(bd), top: k(top) };
    }
  };

  /* ---------- list ---------- */
  const List = { all: () => store.get('tip-list') || [], save(l) { store.set('tip-list', l); paintCount(); }, add(id, qty, note) { const l = this.all(), i = l.find(x => x.id === id); if (i) { if (qty) { i.qty = qty; i.want = 'quote'; i.note = note || ''; } } else l.push({ id, qty: qty || '', want: qty ? 'quote' : 'sample', note: note || '' }); this.save(l); } };
  const paintCount = pop => $$('.cnt').forEach(c => { c.textContent = List.all().length; c.classList.remove('pop'); if (pop) { void c.offsetWidth; c.classList.add('pop'); } });
  let tt; const toast = (m, link) => { const t = $('.toast'); t.innerHTML = `<span>${esc(m)}</span>${link ? `<a class="btn" href="${B}list/">View my list</a>` : ''}`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4200); };
  const add = (id, qty, note) => { List.add(id, qty, note); paintCount(1); const t = tile(id) || D.vanities.find(v => 'van-' + v.id === id); toast(t.name + ' is on your list', true); };
  document.addEventListener('click', e => { const a = e.target.closest('[data-add]'); if (a) add(a.dataset.add, a.dataset.qty, a.dataset.note); const w = e.target.closest('[data-wa]'); if (w) waDialog(w.dataset.wa || 'Hello, I would like some help choosing tiles.'); });
  window.addEventListener('storage', () => paintCount()); paintCount();

  /* ---------- WhatsApp preview: a concept never writes to the shop ---------- */
  const dl = $('#wa');
  function waDialog(msg) { $('.msg', dl).textContent = msg; $('#wa-open').href = 'https://wa.me/?text=' + encodeURIComponent(msg); dl.showModal(); }
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch { const a = document.createElement('textarea'); a.value = t; (dl.open ? dl : document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); toast('Copied'); } };
  $('#wa-copy').onclick = () => { copy($('.msg', dl).textContent); $('#wa-copy span').textContent = 'Copied'; setTimeout(() => $('#wa-copy span').textContent = 'Copy message', 1800); };
  dl.addEventListener('click', e => { if (e.target === dl || e.target.closest('[data-close]')) dl.close(); });

  /* ---------- chrome ---------- */
  const nav = $('.nav'), bg = $('.burger'); bg.onclick = () => { const o = nav.classList.toggle('open'); bg.setAttribute('aria-expanded', o); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); bg.setAttribute('aria-expanded', false); bg.focus(); } });
  $$('.themeb').forEach(b => b.onclick = () => { const d = document.documentElement, n = d.dataset.theme === 'dark' ? '' : 'dark'; n ? d.dataset.theme = n : delete d.dataset.theme; store.set('tip-theme', n); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 }); $$('.wheel').forEach(w => io.observe(w));
  $$('.swt').forEach(s => s.onclick = () => { const on = s.getAttribute('aria-checked') !== 'true'; s.setAttribute('aria-checked', on); $(s.dataset.t).classList.toggle('dim', !on); $('span', s).textContent = on ? 'Mirror lights on' : 'Mirror lights off'; });
  $$('[data-until]').forEach(e => { if (Date.now() > Date.parse(e.dataset.until)) e.hidden = true; });

  /* ---------- live rooms ---------- */
  const look = (room, o = {}) => { const s = D.start[room], mk = (sl, x) => ({ tile: sl, pattern: tile(sl).pattern, ...x }); return { room, floor: mk(s.floor, o.floor), ...(s.wall ? { wall: mk(s.wall, o.wall) } : {}) }; };
  function live(box, st) {
    const cv = $('canvas', box); let v; const api = { ok: false, st, async set(n, an) { this.st = n; if (!v) return false; try { const r = await v.set(n, an); if (r) box.classList.add('live'); return r; } catch (e) { box.classList.remove('live'); return false; } }, canvas: cv };
    try { v = new TIPRoom.View(cv, { base: B, focus: box.dataset.focus ? box.dataset.focus.split(',').map(Number) : null }); api.ok = true; } catch (e) { return api; }
    cv.addEventListener('roomfail', () => { box.classList.remove('live'); v = null; api.ok = false; });
    const go = () => api.set(api.st); 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 900 }) : setTimeout(go, 200); return api;
  }
  /* no WebGL: swap the still picture instead */
  const fallback = (box, slug) => { if (!box.classList.contains('live')) { const i = $('img', box), t = tile(slug); if (i && t) i.src = `${B}assets/img/r-${slug}.webp`; } };
  const patterns = t => ({ straight: true, brick: !t.set && t.w !== t.h || t.slug.includes('white-bevel'), diagonal: t.w === t.h, herringbone: !t.set && Math.abs(t.w / t.h - Math.round(t.w / t.h)) < .02 && t.w / t.h >= 2 });
  const PN = { straight: 'Straight', brick: 'Staggered', herringbone: 'Herringbone', diagonal: 'Diagonal' };
  const GR = [['Match', ''], ['White', '#e6e6e4'], ['Light grey', '#b4b6b8'], ['Mid grey', '#7b7f84'], ['Charcoal', '#37393d'], ['Sand', '#b5a07d']];

  const page = document.body.dataset.page, F = {};
  F.home = () => {
    const box = $('.hero .roomv'), v = live(box, look('living', { floor: { tile: $('.sw').dataset.t, pattern: tile($('.sw').dataset.t).pattern } })), sw = $$('.sw');
    sw.forEach(b => b.onclick = async () => { const t = tile(b.dataset.t); press(sw, b); $('#n-name').textContent = t.name; $('#n-size').textContent = t.size + ', ' + t.finish.toLowerCase(); $('#n-pr').textContent = t.price ? money(t.price) : 'Sample'; $('#n-add').dataset.add = t.slug; if (!await v.set(look('living', { floor: { tile: t.slug, pattern: t.pattern } }), true) && !v.ok) fallback(box, t.slug); });
    const go = () => { const t = tile($('#q-t').value), l = +$('#q-l').value, w = +$('#q-w').value, ok = l > 0 && w > 0 && l <= 500 && w <= 500, n = ok ? Calc.tiles(l * w, t.w, t.h, 10) : 0; $('#q-n').textContent = ok ? n.toLocaleString() : '0'; $('#q-b').textContent = ok ? Calc.boxes(n, t.box).toLocaleString() : '0'; $('#q-s').textContent = ok ? `${(l * w).toLocaleString()} sq ft plus 10% for cuts. Uses a sample box of ${t.box} tiles.` : 'Enter a length and width in feet.'; $('#q-add').dataset.add = t.slug; $('#q-add').dataset.qty = n || ''; };
    ['#q-t', '#q-l', '#q-w'].forEach(i => $(i).addEventListener('input', go)); go();
    const cb = $('.combo .roomv'); if (cb) { let c; const st = s => look('bath', { wall: { tile: s, pattern: 'straight' } }), o = new IntersectionObserver(e => { if (e[0].isIntersecting) { o.disconnect(); c = live(cb, st('oriente-gris')); } }, { rootMargin: '300px' }); o.observe(cb); const bs = $$('[data-combo]'); bs.forEach(b => b.onclick = async () => { press(bs, b); $('.bands').innerHTML = tile(b.dataset.combo).set.map((f, i) => `<img src="${B}assets/img/s-${f}.webp" alt="${esc(tile(b.dataset.combo).setn[i])}" width="480" height="290">`).join(''); if (!c || !await c.set(st(b.dataset.combo), true)) fallback(cb, b.dataset.combo); }); }
  };
  F.tiles = () => {
    const K = ['room', 'size', 'look', 'finish'], cards = $$('#grid .card'), chips = $$('.fil .chip'), q = new URLSearchParams(location.search), S = Object.fromEntries(K.map(k => [k, new Set((q.get(k) || '').split(',').filter(v => chips.some(c => c.dataset.k === k && c.dataset.v === v)))]));
    const grid = $('#grid'), sort = $('#sort'), order = cards.slice(); if ([...sort.options].some(o => o.value === q.get('sort'))) sort.value = q.get('sort');
    const ask = $('.ask'), fill = n => { ask.hidden = !n; const c = getComputedStyle(grid).gridTemplateColumns.split(' ').length; ask.style.gridColumn = `span ${c - n % c}`; }; addEventListener('resize', () => fill(cards.filter(c => !c.hidden).length));
    const hit = (c, skip) => K.every(k => k === skip || !S[k].size || c.dataset[k].split('|').some(v => S[k].has(v)));
    const run = () => {
      let n = 0; cards.forEach(c => { const h = hit(c); c.hidden = !h; n += h; });
      chips.forEach(c => { const k = c.dataset.k, on = S[k].has(c.dataset.v); c.setAttribute('aria-pressed', on); c.disabled = !on && !cards.some(x => hit(x, k) && x.dataset[k].split('|').includes(c.dataset.v)); });
      const so = sort.value, pr = c => +c.dataset.price || 1e9, l = order.slice(); if (so === 'low') l.sort((a, b) => pr(a) - pr(b)); if (so === 'high') l.sort((a, b) => (+b.dataset.price || 0) - (+a.dataset.price || 0)); if (so === 'big') l.sort((a, b) => b.dataset.area - a.dataset.area); grid.append(...l, ask); fill(n);
      const act = K.reduce((a, k) => a + S[k].size, 0); $('#count').textContent = n === 1 ? '1 tile' : n + ' tiles'; $('#empty').hidden = !!n; $('#clear').hidden = !act; $('#fn').textContent = act ? ` (${act})` : '';
      const p = new URLSearchParams(); K.forEach(k => S[k].size && p.set(k, [...S[k]].join(','))); if (so !== 'new') p.set('sort', so); history.replaceState(null, '', location.pathname + (p + '' ? '?' + p : ''));
    };
    chips.forEach(c => c.onclick = () => { const s = S[c.dataset.k]; s.has(c.dataset.v) ? s.delete(c.dataset.v) : s.add(c.dataset.v); run(); }); sort.onchange = run;
    $$('#clear,#clear2').forEach(b => b.onclick = () => { K.forEach(k => S[k].clear()); run(); });
    const fb = $('.bar .fbtn'); fb.onclick = () => fb.setAttribute('aria-expanded', $('.fil').classList.toggle('open')); $('#done').onclick = () => { $('.fil').classList.remove('open'); fb.setAttribute('aria-expanded', false); $('.bar').scrollIntoView({ block: 'start' }); };
    const vb = $$('[data-view]'); vb.forEach(b => b.onclick = () => { press(vb, b); grid.classList.toggle('faces', b.dataset.view === 'face'); }); run();
  };
  const ctrl = (root, get, set) => { /* pattern + grout controls */
    const draw = () => { const [t, s] = get(), P = patterns(t); $('.c-pat', root).innerHTML = Object.keys(PN).filter(k => P[k]).map(k => `<button type="button" class="chip" data-p="${k}" aria-pressed="${s.pattern === k}">${PN[k]}</button>`).join(''); $('.c-gr', root).innerHTML = GR.map(([n, h]) => `<button type="button" class="dot" data-g="${h}" title="${n}" aria-label="${n} grout" aria-pressed="${(s.grout || '') === h}" style="background:${h || t.grout}"></button>`).join(''); };
    root.addEventListener('click', e => { const p = e.target.closest('[data-p]'), g = e.target.closest('[data-g]'); if (p) { set({ pattern: p.dataset.p }); press($$('.c-pat .chip', root), p); } if (g) { set({ grout: g.dataset.g }); press($$('.c-gr .dot', root), g); } }); draw(); return draw;
  };
  F.product = () => {
    const t = tile(document.body.dataset.slug), box = $('.prod .roomv'), s = { tile: t.slug, pattern: t.pattern, grout: '' }, st = () => look(t.room, { [t.surface]: { ...s, grout: s.grout || undefined } }), v = live(box, st());
    ctrl($('.info'), () => [t, s], o => { Object.assign(s, o); v.set(st(), true); });
    const go = () => { const l = +$('#p-l').value, w = +$('#p-w').value, wa = +$('#p-x').value, ok = l > 0 && w > 0 && l <= 1000 && w <= 1000, n = ok ? Calc.tiles(l * w, t.w, t.h, wa) : 0, b = ok ? Calc.boxes(n, t.box) : 0; $('#p-n').textContent = n.toLocaleString(); $('#p-o').innerHTML = ok ? `${b.toLocaleString()} ${b === 1 ? 'box' : 'boxes'} at a sample ${t.box} tiles a box.${t.price ? ` About ${money(n * t.price)} at the posted price for each tile.` : ''}` : 'Enter a length and a width in feet.'; $('#p-add').dataset.qty = n || ''; };
    ['#p-l', '#p-w', '#p-x'].forEach(i => $(i).addEventListener('input', go)); go();
  };
  F.room = () => {
    const q = new URLSearchParams(location.search), box = $('.studio .roomv'), S = { room: D.rooms[q.get('room')] ? q.get('room') : 'living' }; let sf = 'floor';
    const fit = (t, s) => s === 'wall' ? true : t.surface === 'floor', valid = (s, d) => tile(s) && fit(tile(s), d);
    const load = room => { const b = D.start[room]; S.room = room; S.floor = { tile: b.floor, pattern: tile(b.floor).pattern, grout: '' }; S.wall = b.wall ? { tile: b.wall, pattern: 'straight', grout: '', rows: [3, 1] } : null; if (S.wall) S.wall.pattern = tile(b.wall).pattern; };
    load(S.room); ['floor', 'wall'].forEach(k => { const v = (q.get(k) || '').split('.'); if (S[k] && valid(v[0], k)) { S[k].tile = v[0]; const P = patterns(tile(v[0])); S[k].pattern = P[v[1]] ? v[1] : tile(v[0]).pattern; if (GR.some(g => g[1] === '#' + v[2])) S[k].grout = '#' + v[2]; if (k === 'wall' && +v[3] >= 1 && +v[3] <= 5) S.wall.rows = [+v[3], 1]; sf = k; } });
    const out = () => { const c = o => o && { ...o, grout: o.grout || undefined }; return { room: S.room, floor: c(S.floor), ...(S.wall ? { wall: c(S.wall) } : {}) }; };
    const v = live(box, out()); if (!v.ok) $('#nogl').hidden = false;
    let draw; const url = () => { const e = (k, o) => `${k}=${o.tile}.${o.pattern}.${o.grout.slice(1)}${k === 'wall' ? '.' + o.rows[0] : ''}`; return `?room=${S.room}&${e('floor', S.floor)}${S.wall ? '&' + e('wall', S.wall) : ''}`; };
    const push = an => { v.set(out(), an); if (!v.ok) fallback(box, S[sf].tile); history.replaceState(null, '', location.pathname + url()); const f = tile(S.floor.tile), w = S.wall && tile(S.wall.tile); $('#u-n').innerHTML = `<b>Floor:</b> <a href="${B}tiles/${f.slug}/">${esc(f.name)}</a>${w ? `<br><b>Wall:</b> <a href="${B}tiles/${w.slug}/">${esc(w.name)}</a>` : ''}`; };
    const ui = () => {
      $$('[data-room]').forEach(b => b.setAttribute('aria-pressed', b.dataset.room === S.room)); $('#sfs').hidden = !S.wall; if (!S.wall) sf = 'floor'; $$('[data-sf]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sf === sf));
      $('.pick').innerHTML = D.tiles.filter(t => fit(t, sf) && (sf === 'floor' || t.w < 40)).map(t => `<button type="button" data-t="${t.slug}" title="${esc(t.name)}" aria-label="${esc(t.name)}, ${esc(t.size.replace(/"/g, ' inch'))}" aria-pressed="${t.slug === S[sf].tile}" style="background-image:url(${face(t)})"></button>`).join('');
      names(); draw && draw(); $('#rows').hidden = !(sf === 'wall' && tile(S.wall.tile).set); if (S.wall) { $('#rw').value = S.wall.rows[0]; $('#rwv').textContent = S.wall.rows[0]; }
    };
    const names = () => { const t = tile(S[sf].tile); $('#tn').innerHTML = `<b>${esc(t.name)}</b><br><span class="mut sm">${esc(t.size)}, ${t.price ? money(t.price) + ' as posted' : 'sample product'}</span>`; };
    $$('[data-room]').forEach(b => b.onclick = () => { load(b.dataset.room); ui(); push(false); }); $$('[data-sf]').forEach(b => b.onclick = () => { sf = b.dataset.sf; ui(); });
    $('.pick').onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = tile(b.dataset.t); S[sf].tile = t.slug; S[sf].pattern = t.pattern; press($$('.pick button'), b); names(); draw(); $('#rows').hidden = !(sf === 'wall' && t.set); push(true); };
    $('#rw').oninput = e => { S.wall.rows = [+e.target.value, 1]; $('#rwv').textContent = e.target.value; push(false); };
    draw = ctrl($('.panel'), () => [tile(S[sf].tile), S[sf]], o => { Object.assign(S[sf], o); push(true); }); ui(); push(false);
    $('#both').onclick = () => { List.add(S.floor.tile); if (S.wall) List.add(S.wall.tile); paintCount(1); toast(S.wall ? 'Floor and wall tiles are on your list' : 'The floor tile is on your list', true); };
    $('#link').onclick = () => copy(location.origin + location.pathname + url());
    $('#save').onclick = () => { if (!box.classList.contains('live')) return toast('The picture is still loading'); const a = document.createElement('a'); a.download = `room-${S.room}-${S.floor.tile}.jpg`; a.href = v.canvas.toDataURL('image/jpeg', .9); a.click(); toast('Picture saved'); };
  };
  F.calculator = () => {
    const q = new URLSearchParams(location.search), sel = $('#c-t'), rows = $('#areas'); let mode = 'area';
    if (tile(q.get('tile'))) { const t = tile(q.get('tile')); if (t.set) { mode = 'combo'; $('#k-t').value = t.slug; } else sel.value = t.slug; } if (q.get('mode') === 'combo') mode = 'combo';
    let id = 0; const addRow = (n = '', l = '', w = '') => { const k = ++id, d = document.createElement('div'); d.className = 'area'; d.innerHTML = `<div class="f"><label for="an${k}">Area name</label><input id="an${k}" class="an" value="${esc(n)}" maxlength="40" placeholder="Bedroom"></div><div class="f"><label for="al${k}">Length</label><input id="al${k}" class="al" inputmode="decimal" type="number" min="0" step="any" value="${l}"></div><div class="f"><label for="aw${k}">Width</label><input id="aw${k}" class="aw" inputmode="decimal" type="number" min="0" step="any" value="${w}"></div><button type="button" class="x" aria-label="Remove this area">${icon('x')}</button>`; $('.x', d).onclick = () => { d.remove(); if (!rows.children.length) addRow(); go(); }; rows.append(d); };
    addRow('Living room', 14, 12); $('#more').onclick = () => { addRow(); $('.area:last-child .an').focus(); go(); };
    const box = () => { $('#c-b').value = tile(sel.value).box; }; box();
    const unit = () => $('[name=u]:checked').value, waste = () => +$('[name=x]:checked').value;
    const line = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`, f1 = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
    function go() {
      $('#m-area').hidden = mode !== 'area'; $('#m-combo').hidden = mode !== 'combo'; $$('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode)); const o = $('#out'), u = unit(), sq = u === 'm' ? 10.763910417 : 1; $$('.un').forEach(e => e.textContent = u === 'm' ? 'metres' : 'feet');
      const bt = $('#c-add'); let msg = '';
      if (mode === 'area') {
        const t = tile(sel.value); let a = 0, bad = false; $$('.area', rows).forEach(r => { const l = +$('.al', r).value, w = +$('.aw', r).value; if (l < 0 || w < 0) bad = true; a += Math.max(0, l) * Math.max(0, w); }); const cut = Math.max(0, +$('#c-cut').value || 0), net = a - cut; let per = Math.floor(+$('#c-b').value);
        if (bad) msg = 'Measurements cannot be below zero.'; else if (!a) msg = 'Enter a length and a width to start.'; else if (net <= 0) msg = 'The part you are leaving out is bigger than the area.'; else if (!(per >= 1)) msg = 'Tiles per box has to be 1 or more.'; else if (net * sq > 1e6) msg = 'That area looks too big. Check the measurements.';
        if (msg) { o.innerHTML = `<p>${msg}</p>`; bt.hidden = true; return; }
        const n = Calc.tiles(net * sq, t.w, t.h, waste()), b = Calc.boxes(n, per); o.innerHTML = `<p><b class="num">${n.toLocaleString()}</b> tiles of ${esc(t.name)}</p><dl>${line('Area to cover', f1(net) + (u === 'm' ? ' sq m' : ' sq ft'))}${line('Extra for cuts', waste() + '%')}${line('One tile covers', (t.w * t.h / 144).toFixed(2) + ' sq ft')}${line('Boxes, at ' + per + ' a box', b.toLocaleString())}${line('Spare tiles if you buy full boxes', (b * per - n).toLocaleString())}${t.price ? line('Tiles at the posted ' + money(t.price), money(n * t.price)) : ''}</dl>`; bt.hidden = false; bt.dataset.add = t.slug; bt.dataset.qty = n; bt.dataset.note = '';
      } else {
        const t = tile($('#k-t').value), l = Calc.ft(+$('#k-l').value, u), h = Calc.ft(+$('#k-h').value, u), r = +$('#k-r').value; $('#k-rv').textContent = r;
        if (!(l > 0 && h > 0) || l > 1000 || h > 60) { o.innerHTML = '<p>Enter the total wall length and the height to tile.</p>'; bt.hidden = true; return; }
        const c = Calc.combo(l, h, t, r, 1, waste()), same = t.set[0] === t.set[2], tot = c.top + c.border + c.bottom, nm = t.setn; o.innerHTML = `<p><b class="num">${tot.toLocaleString()}</b> tiles in the set</p><dl>${same ? line(esc(nm[0]), (c.top + c.bottom).toLocaleString()) + line(esc(nm[1]), c.border) : line(esc(nm[0]), c.top) + line(esc(nm[1]), c.border) + line(esc(nm[2]), c.bottom)}${line('Rows up the wall', `${c.rows} (${c.bottomRows} low, ${c.borderRows} border, ${c.topRows} high)`)}${line('Tiles in each row', c.per)}${line('Extra for cuts', waste() + '%')}${line('All tiles at the posted ' + money(t.price), money(tot * t.price))}</dl>`; bt.hidden = false; bt.dataset.add = t.slug; bt.dataset.qty = tot; bt.dataset.note = same ? `${c.top + c.bottom} plain, ${c.border} border` : `${c.top} top, ${c.border} border, ${c.bottom} bottom`;
      }
    }
    sel.onchange = () => { box(); go(); }; $$('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; go(); }); $('#calc').addEventListener('input', go); go();
  };
  F.list = () => {
    const name = $('#l-n'), where = $('#l-a'), note = $('#l-o'), sv = store.get('tip-who') || {}; name.value = sv.n || ''; where.value = sv.a || ''; note.value = sv.o || '';
    const info = id => { const t = tile(id); if (t) return { name: t.name, sub: t.size + (t.price ? ', ' + money(t.price) + ' as posted' : ', sample product'), line: `${t.name}, ${t.size}`, img: `r-${t.slug}`, href: `tiles/${t.slug}/`, t }; const v = D.vanities.find(x => 'van-' + x.id === id); return v && { name: v.name, sub: `${v.w} inch vanity, sample product`, line: `Vanity: ${v.name}, ${v.w} inch`, img: `van-${v.id}-on`, href: 'vanities/' }; };
    const text = () => { const l = List.all().filter(x => info(x.id)), a = ['Hello Tiles & Interior Perfections. Could you help me with this list?', '']; l.forEach((x, i) => { const f = info(x.id); a.push(`${i + 1}. ${f.line}` + (f.t ? (x.want === 'sample' ? ' (I would like to see a sample)' : x.qty ? ` (quote for ${x.qty} ${x.qty == 1 ? 'tile' : 'tiles'}${x.note ? ': ' + x.note : ''})` : ' (please quote)') : ' (price and availability)')); }); a.push(''); if (name.value.trim()) a.push('Name: ' + name.value.trim()); if (where.value.trim()) a.push('Area: ' + where.value.trim()); if (note.value.trim()) a.push('Note: ' + note.value.trim()); return a.join('\n').trim(); };
    const prev = () => { $('#prev').textContent = text(); store.set('tip-who', { n: name.value, a: where.value, o: note.value }); };
    const draw = () => { const l = List.all().filter(x => info(x.id)); $('#has').hidden = !l.length; $('#none').hidden = !!l.length; $('.items').innerHTML = l.map(x => { const f = info(x.id); return `<li class="t it" data-id="${x.id}"><img src="${B}assets/img/${f.img}.webp" alt="" width="112" height="92"><div><a href="${B}${f.href}"><b>${esc(f.name)}</b></a><br><span class="mut sm">${esc(f.sub)}</span>${f.t ? `<div class="qt"><button type="button" class="chip" data-w="sample" aria-pressed="${x.want === 'sample'}">See a sample</button><button type="button" class="chip" data-w="quote" aria-pressed="${x.want === 'quote'}">Get a quote</button>${x.want === 'quote' ? `<label class="sm">Tiles <input type="number" inputmode="numeric" min="1" max="99999" value="${x.qty}" class="qn"></label>` : ''}</div>` : ''}</div><button type="button" class="x" aria-label="Remove ${esc(f.name)}">${icon('trash')}</button></li>`; }).join(''); prev(); };
    const upd = (id, f) => { const l = List.all(), i = l.find(x => x.id === id); f(i); List.save(l); };
    $('.items').addEventListener('click', e => { const li = e.target.closest('.it'); if (!li) return; const w = e.target.closest('[data-w]'); if (w) { upd(li.dataset.id, i => i.want = w.dataset.w); draw(); $(`[data-id="${li.dataset.id}"] [data-w="${w.dataset.w}"]`).focus(); } if (e.target.closest('.x')) { List.save(List.all().filter(x => x.id !== li.dataset.id)); draw(); } });
    $('.items').addEventListener('input', e => { if (e.target.classList.contains('qn')) { const n = Math.floor(+e.target.value); upd(e.target.closest('.it').dataset.id, i => { i.qty = n > 0 ? Math.min(n, 99999) : ''; i.note = ''; }); prev(); } });
    [name, where, note].forEach(i => i.addEventListener('input', prev)); $('#send').onclick = () => waDialog(text()); $('#cp').onclick = () => copy(text()); draw();
  };
  F[page] && F[page]();
})();
