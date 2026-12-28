(function () {
  const D = window.TIP, B = document.body.dataset.base, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tile = s => D.tiles.find(t => t.slug === s), van = s => D.vanities.find(v => 'van-' + v.id === s), money = n => 'TT$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } } };
  const press = (els, on) => els.forEach(e => e.setAttribute('aria-pressed', e === on)), icon = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const many = (n, u = 'tile') => `${n.toLocaleString('en-US')} ${n === 1 ? u : u === 'box' ? 'boxes' : u + 's'}`;

  /* ---------- sums (kept pure so they can be tested) ---------- */
  const Calc = window.TIPCalc = {
    ft: (v, u) => u === 'm' ? v * 3.280839895 : v,
    tiles(sqft, w, h, waste) { return sqft <= 0 ? 0 : Math.ceil(sqft * (1 + waste / 100) / (w * h / 144) - 1e-9); },
    boxes: (n, per) => Math.ceil(n / per),
    combo(len, ht, t, bottom, border, waste) {
      const per = Math.ceil(len * 12 / t.w - 1e-9), rows = Math.ceil(ht * 12 / t.h - 1e-9), bt = Math.min(bottom, rows), bd = Math.min(border, rows - bt), top = rows - bt - bd, k = r => Math.ceil(per * r * (1 + waste / 100) - 1e-9);
      return { per, rows, bottom: k(bt), border: k(bd), top: k(top) };
    }
  };
  const f1 = n => n.toLocaleString('en-US', { maximumFractionDigits: 1 }), okft = (...a) => a.every(v => v > 0 && v <= 1000);

  /* ---------- list ---------- */
  const known = x => x && (tile(x.id) || van(x.id) || x.id === 'combo');
  const List = { all: () => (store.get('tip-list') || []).filter(known), save(l) { store.set('tip-list', l); paintCount(); }, add(id, qty, note) { const l = this.all(), i = l.find(x => x.id === id); if (i) { if (qty) i.qty = qty; if (note) i.note = note; } else l.push({ id, qty: qty || '', note: note || '' }); this.save(l); } };
  const paintCount = pop => $$('.cnt').forEach(c => { c.textContent = List.all().length; c.classList.remove('pop'); if (pop) { void c.offsetWidth; c.classList.add('pop'); } });
  let tt; const toast = (m, link) => { const t = $('.toast'); t.innerHTML = `<span>${esc(m)}</span>${link ? `<a class="btn" href="${B}list/">See my list</a>` : ''}`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 5000); };
  const mark = () => { const l = List.all(); $$('.card [data-add], .info [data-add]').forEach(b => { const on = l.some(x => x.id === b.dataset.add); b.classList.toggle('added', on); b.lastChild.textContent = on ? 'On your list' : 'Add to list'; }); };
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-add]'); if (a && a.dataset.add) { List.add(a.dataset.add, a.dataset.qty, a.dataset.note); paintCount(1); mark(); toast('Added to your list', true); }
    const w = e.target.closest('[data-wa]'); if (w) waDialog(w.dataset.wa);
  });
  window.addEventListener('storage', () => { paintCount(); mark(); }); window.addEventListener('pageshow', () => { paintCount(); mark(); });

  /* ---------- WhatsApp preview: a concept never writes to the shop ---------- */
  const dl = $('#wa');
  function waDialog(msg) { $('.msg', dl).textContent = msg; $('#wa-open').href = 'https://wa.me/?text=' + encodeURIComponent(msg); dl.showModal(); }
  const copy = async t => { try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; (dl.open ? dl : document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); } };
  $('#wa-copy').onclick = () => { copy($('.msg', dl).textContent); $('#wa-copy span').textContent = 'Copied'; setTimeout(() => $('#wa-copy span').textContent = 'Copy message', 1800); };
  dl.addEventListener('click', e => { if (e.target === dl || e.target.closest('[data-close]')) dl.close(); });

  /* ---------- chrome ---------- */
  const nav = $('.nav'), bg = $('.burger'); bg.onclick = () => bg.setAttribute('aria-expanded', nav.classList.toggle('open'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); bg.setAttribute('aria-expanded', false); bg.focus(); } });
  $$('.themeb').forEach(b => b.onclick = () => { const d = document.documentElement, n = d.dataset.theme === 'dark' ? '' : 'dark'; n ? d.dataset.theme = n : delete d.dataset.theme; store.set('tip-theme', n); });
  $$('[data-until]').forEach(e => { if (Date.now() > Date.parse(e.dataset.until)) e.hidden = true; });

  const page = document.body.dataset.page, F = {};
  const BAD = 'Type a length and a width, in numbers.';
  F.home = () => {
    const go = () => { const [w, h] = $('#q-t').value.split('x').map(Number), l = +$('#q-l').value, d = +$('#q-w').value; $('#q-o').innerHTML = okft(l, d) ? `<b class="num">${many(Calc.tiles(l * d, w, h, 10))}</b><span>for ${f1(l * d)} sq ft, with 10% extra for cuts</span>` : BAD; };
    ['#q-t', '#q-l', '#q-w'].forEach(i => $(i).addEventListener('input', go)); go();
  };
  F.tiles = () => {
    const q = new URLSearchParams(location.search), tabs = $$('.tabs .chip'), grid = $('#grid'), cards = $$('.card', grid), look = $('#look'), sort = $('#sort');
    let c = tabs.some(t => t.dataset.c === q.get('for')) ? q.get('for') || '' : ''; if ([...look.options].some(o => o.value === q.get('look'))) look.value = q.get('look');
    const run = () => {
      const pr = (x, none) => +x.dataset.price || none, l = cards.slice(); if (sort.value === 'low') l.sort((a, b) => pr(a, 1e9) - pr(b, 1e9)); if (sort.value === 'high') l.sort((a, b) => pr(b, 0) - pr(a, 0)); grid.append(...l);
      let n = 0; const inCat = x => !c || x.dataset.cats.split('|').includes(c); [...look.options].forEach(o => o.hidden = o.disabled = !!o.value && !cards.some(x => inCat(x) && x.dataset.look === o.value)); if (look.selectedOptions[0].disabled) look.value = '';
      cards.forEach(x => { const ok = inCat(x) && (!look.value || x.dataset.look === look.value); x.hidden = !ok; n += ok; });
      tabs.forEach(t => t.dataset.c === c ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')); $$('[data-nav]').forEach(a => a.dataset.nav === c ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
      $('#tt').textContent = { '': 'All tiles', floor: 'Floor tiles', wall: 'Wall tiles', bathroom: 'Bathroom tiles', kitchen: 'Kitchen tiles', outdoor: 'Porch and outdoor tiles' }[c]; $('#count').textContent = many(n); $('#empty').hidden = !!n;
      const p = new URLSearchParams(); if (c) p.set('for', c); if (look.value) p.set('look', look.value); history.replaceState(null, '', location.pathname + (p + '' ? '?' + p : ''));
    };
    tabs.forEach(t => t.onclick = e => { e.preventDefault(); c = t.dataset.c; run(); }); look.onchange = sort.onchange = run; $('#clear').onclick = () => { look.value = ''; run(); }; run();
    const cur = $('.tabs [aria-current]'); if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - 20;
  };
  F.product = () => {
    const t = tile(document.body.dataset.slug), im = $('.gm img'), th = $$('.gt button');
    th.forEach(b => b.onclick = () => { press(th, b); const c = b.dataset.g === 'c'; im.srcset = c ? `${B}assets/img/c-${t.slug}-800.webp 800w` : `${B}assets/img/t-${t.slug}-480.webp 480w, ${B}assets/img/t-${t.slug}-1200.webp 1200w`; });
    const go = () => { const l = +$('#p-l').value, w = +$('#p-w').value, ok = okft(l, w), n = ok ? Calc.tiles(l * w, t.w, t.h, 10) : 0; $('#p-o').innerHTML = ok ? `<b class="num">${many(n, t.unit)}</b><span>for ${f1(l * w)} sq ft, with 10% extra for cuts${t.price ? `. About ${money(n * t.price)} at the sample price` : ''}</span>` : BAD; $('#p-add').hidden = !ok; $('#p-add').dataset.qty = n || ''; };
    ['#p-l', '#p-w'].forEach(i => $(i).addEventListener('input', go)); go();
  };
  F.calculator = () => {
    const q = new URLSearchParams(location.search), sel = $('#c-t'), rooms = $('#rooms'); if (tile(q.get('tile'))) sel.value = q.get('tile'); let id = 0;
    $('#more').onclick = () => { const k = ++id, d = document.createElement('div'); d.className = 'qf room'; d.innerHTML = `<div class="f"><label for="l${k}">Length in <span class="un"></span></label><input class="bigin" id="l${k}" type="number" inputmode="decimal" min="0" step="any"></div><span class="by" aria-hidden="true">x</span><div class="f"><label for="w${k}">Width in <span class="un"></span></label><input class="bigin" id="w${k}" type="number" inputmode="decimal" min="0" step="any"></div><button type="button" class="x" aria-label="Remove this room">${icon('x')}</button>`; $('.x', d).onclick = () => { d.remove(); go(); }; rooms.append(d); go(); $('input', d).focus(); };
    function go() {
      const t = tile(sel.value), u = $('[name=u]:checked').value, x = +$('[name=x]:checked').value, per = Math.floor(+$('#c-b').value), rs = $$('.room', rooms).map(r => $$('input', r).map(i => +i.value)); $$('#calc .un').forEach(e => e.textContent = u === 'm' ? 'metres' : 'feet');
      const used = rs.filter(r => r[0] || r[1]), bad = !used.length || !used.every(r => okft(...r)), a = used.reduce((s, r) => s + r[0] * r[1], 0), sq = a * (u === 'm' ? 10.763910417 : 1), n = bad ? 0 : Calc.tiles(sq, t.w, t.h, x);
      $('#out').innerHTML = bad ? `<p>${BAD}</p>` : `<p>You need</p><p><b class="num">${many(n, t.unit)}</b></p><p>for ${f1(a)} sq ${u === 'm' ? 'm' : 'ft'}, with ${x}% extra for cuts.${per >= 1 ? ` That is <b>${many(Calc.boxes(n, per), 'box')}</b>.` : ''}${t.price ? ` About <b>${money(n * t.price)}</b> at the sample price.` : ''}</p>`;
      const b = $('#c-add'); b.hidden = bad; b.dataset.add = t.slug; b.dataset.qty = n || '';
    }
    $('#calc').addEventListener('input', go); go();
    const kb = $('#k-add'), k = () => { const [w, h] = $('#k-t').value.split('x').map(Number), l = +$('#k-l').value, ht = +$('#k-h').value; if (!okft(l) || !(ht > 0 && ht <= 60)) { $('#k-o').textContent = 'Type the wall length and the height, in numbers.'; kb.hidden = true; return; } const c = Calc.combo(l, ht, { w, h }, +$('#k-r').value, 1, 10); $('#k-o').innerHTML = `<b class="trio"><span>${c.top}<small>top</small></span><span>${c.border}<small>border</small></span><span>${c.bottom}<small>bottom</small></span></b><span>with 10% extra for cuts, and one row of border</span>`; kb.hidden = false; kb.dataset.add = 'combo'; kb.dataset.qty = c.top + c.border + c.bottom; kb.dataset.note = `${$('#k-t').selectedOptions[0].text}: ${c.top} top, ${c.border} border, ${c.bottom} bottom`; };
    $('#combo').addEventListener('input', k); k();
  };
  F.list = () => {
    const ids = ['#l-n', '#l-a', '#l-o'].map(i => $(i)), sv = store.get('tip-who') || {}; ids.forEach((e, i) => { e.value = sv['nao'[i]] || ''; e.addEventListener('input', () => store.set('tip-who', { n: ids[0].value, a: ids[1].value, o: ids[2].value })); });
    const info = x => { const t = tile(x.id), v = van(x.id); return t ? { name: t.name, sub: t.size + ', ' + (t.price ? money(t.price) + ' sample price' : 'ask for price'), unit: t.unit, img: `t-${t.slug}`, href: `tiles/${t.slug}/`, line: `${t.name}, ${t.size}` } : v ? { name: v.name, sub: `About ${v.w} inches wide, ask for price`, img: `v-${v.id}`, href: 'vanities/', line: `${v.name}, about ${v.w} inches wide` } : { name: 'Three-part wall tiles', sub: x.note, img: 's-bathroom', big: 640, href: 'calculator/', line: `Wall tiles with border, ${x.note}` }; };
    const text = () => { const a = ['Hello, I would like a price for these:', '']; List.all().forEach((x, i) => { const f = info(x); a.push(`${i + 1}. ${f.line}` + (f.unit && x.qty ? `: ${many(+x.qty, f.unit)}` : '')); }); a.push(''); [['Name', 0], ['Area', 1], ['Note', 2]].forEach(([n, i]) => ids[i].value.trim() && a.push(`${n}: ${ids[i].value.trim()}`)); return a.join('\n').trim(); };
    const draw = () => { const l = List.all(); $('#has').hidden = !l.length; $('#none').hidden = !!l.length; $('.items').innerHTML = l.map(x => { const f = info(x); return `<li class="t it" data-id="${x.id}"><img src="${B}assets/img/${f.img}-${f.big || 480}.webp" alt="" width="112" height="92"><div><a href="${B}${f.href}"><b>${esc(f.name)}</b></a><br><span class="mut sm">${esc(f.sub)}</span>${f.unit ? `<label class="ql">How many ${f.unit}s? <input type="number" inputmode="numeric" min="1" max="99999" value="${x.qty}" class="qn" placeholder="Not sure"></label>` : ''}</div><button type="button" class="x" aria-label="Remove ${esc(f.name)}">${icon('trash')}</button></li>`; }).join(''); };
    $('.items').addEventListener('click', e => { if (!e.target.closest('.x')) return; const id = e.target.closest('.it').dataset.id; List.save(List.all().filter(x => x.id !== id)); draw(); });
    $('.items').addEventListener('input', e => { const n = Math.floor(+e.target.value), l = List.all(); l.find(x => x.id === e.target.closest('.it').dataset.id).qty = n > 0 ? Math.min(n, 99999) : ''; List.save(l); });
    $('#send').onclick = () => waDialog(text()); draw();
  };
  F[page] && F[page](); paintCount(); mark();
})();
