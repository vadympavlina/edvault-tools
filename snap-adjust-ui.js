// Редактор фото · інтерфейс корекції.
// Комп'ютер: три вкладки верхнього меню (стрічки) «Фільтри», «Корекція», «Ефекти».
// Телефон: режим «Корекція» знизу: категорії внизу, над ними рядок параметрів, над ним один великий повзунок.
(function () {
  'use strict';
  const A = window.SnapAdjust, E = () => window.SnapEdit;
  if (!A) return;
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const svg = d => '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const IC = {
    filters: svg('<circle cx="9" cy="9" r="6"/><circle cx="15" cy="9" r="6"/><circle cx="12" cy="15" r="6"/>'),
    adjust: svg('<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'),
    light: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    color: svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3.6 7.5l16.8 9M3.6 16.5l16.8-9" opacity=".5"/>'),
    grain: svg('<path d="M5 5h.01M12 4h.01M19 6h.01M8 10h.01M15 9h.01M4 14h.01M11 15h.01M18 13h.01M7 19h.01M14 20h.01M20 18h.01" stroke-width="3"/>'),
    fx: svg('<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/><path d="M19 17l.7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7Z"/>'),
    detail: svg('<path d="M12 3 3 20h18Z"/><path d="M12 10v5" opacity=".6"/>'),
    auto: svg('<path d="m15 4 1 2 2 1-2 1-1 2-1-2-2-1 2-1Z"/><path d="m4 20 11-11"/><path d="m18 14 .7 1.3L20 16l-1.3.7L18 18l-.7-1.3L16 16l1.3-.7Z"/>'),
    compare: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/><path d="M3 12h9" opacity=".4"/>'),
    reset: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    copy: svg('<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11"/>'),
    paste: svg('<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>'),
    back: svg('<path d="M15 18 9 12l6-6"/>'),
  };
  const GROUPS = {
    light: ['Світло', ['exposure', 'brightness', 'contrast']],
    tone: ['Тони', ['highlights', 'shadows', 'whites', 'blacks']],
    color: ['Колір', ['temp', 'tint', 'saturation', 'vibrance', 'hue']],
    grain: ['Зерно (Grain)', ['grain', 'grainSize', 'grainRough']],
    fx: ['Віньєтка й вицвітання', ['vignette', 'vignetteSize', 'fade', 'mono']],
    split: ['Тонування', ['toneShAmt', 'toneShHue', 'toneHiAmt', 'toneHiHue']],
    detail: ['Деталі', ['sharpen', 'clarity']],
  };
  const P = A.BY;
  // значення в інтерфейсі: −100…100 для двобічних, 0…100 для «кількостей», 0…360 для відтінку
  const toUi = (k, v) => P[k].hue ? Math.round(v) : Math.round(P[k].max === 1 && P[k].min === -1 ? v * 100 : v * 100);
  const fromUi = (k, u) => P[k].hue ? u : u / 100;
  const uiMin = k => P[k].hue ? 0 : P[k].min * 100, uiMax = k => P[k].hue ? 360 : P[k].max * 100;
  const hasDoc = () => !!(E() && E().S.doc);
  const cur = () => E().S.adj;

  /* ── загальні рядки повзунків ── */
  const rowHtml = k => `<label class="ad-row" data-k="${k}" title="Двічі клацніть, щоб скинути"><span class="ad-l">${esc(P[k].t)}</span>` +
    `<input type="range" min="${uiMin(k)}" max="${uiMax(k)}" step="1" value="${toUi(k, P[k].def)}" data-k="${k}" aria-label="${esc(P[k].t)}"${P[k].hue ? ' class="hue"' : ''}><output>${toUi(k, P[k].def)}</output></label>`;
  const groupHtml = g => `<div class="rg"><div class="rg-body"><div class="ad-grid">${GROUPS[g][1].map(rowHtml).join('')}</div></div><div class="rg-cap">${GROUPS[g][0]}</div></div>`;
  const btn = (act, ic, label, tip) => `<button class="rb-big" data-adj="${act}" data-tip="${esc(tip || label)}">${IC[ic]}<span>${label}</span></button>`;
  const actionsHtml = `<div class="rg"><div class="rg-body">${btn('auto', 'auto', 'Авто', 'Автоматично вирівняти світло й колір')}${btn('compare', 'compare', 'Оригінал', 'Тримайте, щоб побачити оригінал')}${btn('reset', 'reset', 'Скинути', 'Скинути всю корекцію')}${btn('copy', 'copy', 'Копіювати', 'Запам’ятати налаштування')}${btn('paste', 'paste', 'Вставити', 'Застосувати запам’ятані налаштування')}</div><div class="rg-cap">Дії</div></div>`;
  const filtersHtml = `<div class="rg ad-filters-g"><div class="rg-body"><div class="ad-filters" id="adFilters" role="listbox" aria-label="Фільтри">${A.FILTERS.map(f => `<button class="ad-f" role="option" data-f="${f.id}" aria-selected="false"><canvas width="1" height="1"></canvas><span>${esc(f.t)}</span></button>`).join('')}</div></div><div class="rg-cap">Фільтри</div></div>` +
    `<div class="rg"><div class="rg-body"><label class="ad-row ad-amt" id="adAmt"><span class="ad-l">Сила фільтра</span><input type="range" min="0" max="100" step="1" value="100" aria-label="Сила фільтра"><output>100</output></label></div><div class="rg-cap">Сила</div></div>`;

  /* ── комп'ютер: вкладки стрічки ── */
  function buildDesktop() {
    const tabs = $('.rb-tabs'), after = $('.rb-tab[data-rtab="marks"]');
    const mk = (id, label, html) => {
      const t = document.createElement('button'); t.className = 'rb-tab'; t.setAttribute('role', 'tab'); t.dataset.rtab = id; t.textContent = label;
      after.parentNode.insertBefore(t, ($('.rb-tab[data-rtab="image"]'))); // нові вкладки йдуть одразу після «Позначки»
      const p = document.createElement('div'); p.className = 'rb-panel ad-panel'; p.dataset.panel = id; p.setAttribute('role', 'tabpanel'); p.hidden = true; p.innerHTML = html;
      const scroll = document.createElement('div'); scroll.className = 'dockBody';
      while (p.children.length > 1) scroll.append(p.firstElementChild);
      if (id === 'filters') {
        const amount = scroll.lastElementChild;
        amount.classList.add('dose');
        p.prepend(amount);
      } else {
        const nav = document.createElement('div');
        nav.className = 'dockNav';
        const titles = id === 'adjust' ? ['Світло','Тони','Колір'] : ['Зерно','Віньєтка','Тон','Деталі'];
        [...scroll.children].forEach((group,i) => {
          const button = document.createElement('button');
          button.textContent = titles[i];
          button.onclick = () => {
            scroll.scrollTop += group.getBoundingClientRect().top - scroll.getBoundingClientRect().top;
            $('input',group).focus({preventScroll:true});
          };
          nav.append(button);
        });
        const highlight = group => {
          for (const [i,btn] of [...nav.children].entries()) btn.classList.toggle('current', scroll.children[i] === group);
        };
        scroll.onfocusin = e => highlight(e.target.closest('.rg'));
        scroll.onscroll = () => {
          const edge = scroll.getBoundingClientRect().top + 20;
          const atEnd = scroll.scrollTop > 0 && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2;
          highlight(atEnd ? scroll.lastElementChild : [...scroll.children].filter(g => g.getBoundingClientRect().top <= edge).at(-1));
        };
        highlight(scroll.firstElementChild);
        p.prepend(nav);
      }
      if (id === 'filters') p.prepend(scroll);
      else p.lastElementChild.before(scroll);
      $('#photoDock').appendChild(p);
      t.addEventListener('click', () => { selectTab(id); try { localStorage.setItem('snapedit_tab', id); } catch (e) { /* ignore */ } onTab(id); });
    };
    mk('filters', 'Фільтри', filtersHtml + actionsHtml);
    mk('adjust', 'Корекція', groupHtml('light') + groupHtml('tone') + groupHtml('color') + actionsHtml);
    mk('effects', 'Ефекти', groupHtml('grain') + groupHtml('fx') + groupHtml('split') + groupHtml('detail') + actionsHtml);
    // переходимо до збереженої вкладки, якщо це одна з нових
    try { const s = localStorage.getItem('snapedit_tab'); if (['filters', 'adjust', 'effects'].includes(s)) { $$('.rb-tab').forEach(t => { const on = t.dataset.rtab === s; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); }); $$('.rb-panel').forEach(p => { p.hidden = p.dataset.panel !== s; }); } } catch (e) { /* ignore */ }
  }
  // те саме, що робить стрічка для своїх вкладок (її функція всередині головного скрипта недоступна)
  function selectTab(id) {
    $$('.rb-tab').forEach(t => { const on = t.dataset.rtab === id; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
    $$('.rb-panel').forEach(p => { p.hidden = p.dataset.panel !== id; });
  }
  function onTab(id) {
    $('#photoDock strong').textContent = $('.rb-tab[data-rtab="'+id+'"]').textContent;
    if (id === 'filters') thumbs();
    sync();
  }

  /* ── мініатюри фільтрів із поточного фото ── */
  let thumbKey = '', small = null;
  function thumbs(force) {
    if (!hasDoc()) return;
    const base = E().getBaseCanvas(); if (!base) return;
    const key = E().S.doc.baseId + ':' + base.width + 'x' + base.height;
    if (!force && key === thumbKey) return;
    thumbKey = key; small = A.reduce(base, 120);
    $$('.ad-f canvas').forEach(c => A.thumb(small, c.closest('.ad-f').dataset.f, c));
  }

  /* ── синхронізація з станом ── */
  // На двобічній шкалі виділяємо лише відхилення від початкового значення.
  function paintRange(input, value) {
    if (input.classList.contains('hue')) return;
    const min = +input.min, span = +input.max - min;
    if (!span) return;
    const zero = Math.max(min, 0);
    input.style.setProperty('--lo', ((Math.min(value,zero)-min)*100/span)+'%');
    input.style.setProperty('--hi', ((Math.max(value,zero)-min)*100/span)+'%');
  }
  function sync() {
    const a = hasDoc() ? cur() : A.fresh(), doc = hasDoc();
    $$('.ad-row[data-k]').forEach(r => {
      const k = r.dataset.k, inp = $('input', r), out = $('output', r), v = toUi(k, a[k]);
      if (document.activeElement !== inp) inp.value = v;
      out.textContent = v; inp.disabled = !doc;
      paintRange(inp,v);
      r.classList.toggle('mod', Math.abs(a[k] - P[k].def) > 1e-4);
    });
    $$('.ad-f').forEach(b => { const on = a.fid === b.dataset.f; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.disabled = !doc; });
    $$('.ad-amt').forEach(r => { const inp = $('input', r), v = Math.round((a.famt == null ? 1 : a.famt) * 100); if (document.activeElement !== inp) inp.value = v; $('output', r).textContent = v; inp.disabled = !doc || a.fid === 'none'; });
    $$('[data-adj]').forEach(b => { if (b.dataset.adj !== 'paste') b.disabled = !doc; else b.disabled = !doc || !clip; });
    phoneSync();
  }

  /* ── дії ── */
  let clip = null;
  try { const s = localStorage.getItem('snap_adj_clip'); if (s) clip = A.clean(JSON.parse(s)); } catch (e) { /* ignore */ }
  function doAction(a) {
    if (!hasDoc()) return;
    const ed = E();
    if (a === 'auto') {
      const base = ed.getBaseCanvas(), r = A.auto(base);
      const keep = { fid: cur().fid, famt: cur().famt }, patch = Object.assign({}, r, keep);
      // не чіпаємо те, що користувач не просив: зерно, віньєтку, тонування лишаються
      for (const k of ['grain', 'grainSize', 'grainRough', 'vignette', 'vignetteSize', 'fade', 'mono', 'sharpen', 'clarity', 'toneShAmt', 'toneShHue', 'toneHiAmt', 'toneHiHue', 'temp', 'tint', 'hue']) patch[k] = cur()[k];
      ed.setAdj(patch, { commit: true }); ed.toast('Світло й колір вирівняно автоматично', 'ok');
    } else if (a === 'reset') {
      if (A.same(cur(), A.fresh())) { ed.toast('Корекції ще немає'); return; }
      ed.setAdj(A.fresh(), { commit: true }); ed.toast('Корекцію скинуто');
    } else if (a === 'copy') {
      clip = A.clean(cur()); try { localStorage.setItem('snap_adj_clip', JSON.stringify(clip)); } catch (e) { /* ignore */ }
      ed.toast('Налаштування запам’ятано: їх можна вставити в інше фото', 'ok'); sync();
    } else if (a === 'paste') {
      if (!clip) { ed.toast('Спершу скопіюйте налаштування'); return; }
      ed.setAdj(clip, { commit: true }); ed.toast('Налаштування застосовано', 'ok');
    }
  }

  /* ── події повзунків і кнопок (комп'ютер і телефон спільні) ── */
  function onInput(e, final) {
    const inp = e.target; if (!(inp instanceof HTMLInputElement) || inp.type !== 'range') return;
    if (inp.closest('.ad-amt') || inp.id === 'apRange') {
      const k = inp.id === 'apRange' ? apKey : null;
      if (k === 'famt' || inp.closest('.ad-amt')) { E().setAdj({ famt: +inp.value / 100 }, { commit: final }); return; }
    }
    const k = inp.dataset.k || (inp.id === 'apRange' ? apKey : null); if (!k || !P[k]) return;
    E().setAdj({ [k]: fromUi(k, +inp.value) }, { commit: final });
  }
  document.addEventListener('input', e => onInput(e, false));
  document.addEventListener('change', e => onInput(e, true));
  document.addEventListener('dblclick', e => {
    if (e.target.closest('.fineValue,output')) return;
    const r = e.target.closest('.ad-row[data-k]'); if (!r || !hasDoc()) return;
    const k = r.dataset.k; E().setAdj({ [k]: P[k].def }, { commit: true });
  });
  document.addEventListener('click', e => {
    const f = e.target.closest('.ad-f, .ap-filter');
    if (f && hasDoc()) { f.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'}); const id = f.dataset.f; E().setAdj({ fid: id, famt: id === 'none' ? 1 : (cur().fid !== 'none' ? cur().famt : 1) }, { commit: true }); return; }
    const b = e.target.closest('[data-adj]'); if (!b) return;
    if (b.dataset.adj === 'compare') return; // «до/після» працює на натискання
    doAction(b.dataset.adj);
  });
  // «До / Після»: поки кнопка натиснута, видно оригінал (також клавіша «\»)
  function holdCompare(el) {
    const on = e => { if (!hasDoc()) return; e.preventDefault(); el.setPointerCapture?.(e.pointerId); E().setCompare(true); el.classList.add('on'); };
    const off = () => { E().setCompare(false); el.classList.remove('on'); };
    el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  }
  document.addEventListener('keydown', e => { if (e.key === '\\' && !e.repeat && hasDoc() && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { E().setCompare(true); } });
  document.addEventListener('keyup', e => { if (e.key === '\\') E().setCompare(false); });

  /* ── телефон: режим «Корекція» ── */
  const CATS = [
    ['filters', 'Фільтри', 'filters', null],
    ['light', 'Світло', 'light', ['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks']],
    ['color', 'Колір', 'color', ['temp', 'tint', 'saturation', 'vibrance', 'hue']],
    ['grain', 'Зерно', 'grain', ['grain', 'grainSize', 'grainRough']],
    ['fx', 'Ефекти', 'fx', ['vignette', 'vignetteSize', 'fade', 'mono', 'toneShAmt', 'toneShHue', 'toneHiAmt', 'toneHiHue']],
    ['detail', 'Деталі', 'detail', ['sharpen', 'clarity']],
  ];
  let apCat = 'light', apKey = 'exposure', cats = null, panel = null;
  const SHORT = { highlights: 'Світлі', shadows: 'Тіні', toneShAmt: 'Тіні: колір', toneHiAmt: 'Світлі: колір', toneShHue: 'Тіні: тон', toneHiHue: 'Світлі: тон', vignetteSize: 'Розмір', grainSize: 'Розмір', grainRough: 'Нерівність', vibrance: 'Соковитість', saturation: 'Насиченість', temp: 'Температура' };
  const short = k => SHORT[k] || P[k].t;
  function buildPhone() {
    if (cats) return;
    cats = document.createElement('nav'); cats.id = 'adjCats'; cats.setAttribute('aria-label', 'Категорії корекції');
    panel = document.createElement('div'); panel.id = 'adjPanel';
    panel.innerHTML = `<div class="ap-slider"><span class="ap-name" id="apName"></span><input type="range" id="apRange" min="-100" max="100" step="1" value="0" aria-label="Значення"><output id="apOut">0</output>` +
      `<button type="button" class="ap-b" data-ap="reset" aria-label="Скинути параметр">${IC.reset}</button><button type="button" class="ap-b" id="apCompare" aria-label="До і після (тримайте)">${IC.compare}</button></div><div class="ap-chips" id="apChips"></div>`;
    $('#apCompare',panel).innerHTML = svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
    const split = document.createElement('button');
    split.className = 'ap-b'; split.id = 'apSplit';
    split.setAttribute('aria-label','Пересувна межа до і після');
    split.setAttribute('aria-pressed','false');
    split.innerHTML = IC.compare;
    split.onclick = () => E().toggleWipe(split.getAttribute('aria-pressed') !== 'true');
    $('.ap-slider',panel).append(split);
    const slider = $('#apRange',panel);
    for (const dir of [-1,1]) {
      const b = document.createElement('button');
      b.className = 'ap-b ap-step'; b.textContent = dir < 0 ? '−' : '+';
      b.setAttribute('aria-label',dir < 0 ? 'Зменшити на один крок' : 'Збільшити на один крок');
      b.onclick = () => {
        if (slider.disabled) return;
        const old = slider.value;
        slider.stepUp(dir);
        if (old !== slider.value) slider.dispatchEvent(new Event('change',{bubbles:true}));
      };
      slider.parentNode.append(b);
    }
    document.body.append(panel, cats);
    cats.innerHTML = `<button type="button" class="ap-cat ap-exit" data-ap="exit">${IC.back}<i>Готово</i></button>` + CATS.map(c => `<button type="button" class="ap-cat" data-cat="${c[0]}">${IC[c[2]]}<i>${c[1]}</i></button>`).join('') +
      `<button type="button" class="ap-cat" data-adj="auto">${IC.auto}<i>Авто</i></button><button type="button" class="ap-cat" data-adj="reset">${IC.reset}<i>Скинути</i></button><button type="button" class="ap-cat" data-adj="copy">${IC.copy}<i>Копіювати</i></button><button type="button" class="ap-cat" data-adj="paste">${IC.paste}<i>Вставити</i></button>`;
    holdCompare($('#apCompare'));
    cats.addEventListener('click', e => {
      const c = e.target.closest('[data-cat]'); if (c) { setCat(c.dataset.cat); c.scrollIntoView({block:'nearest',inline:'nearest'}); return; }
      if (e.target.closest('[data-ap="exit"]')) setMode(false);
    });
    panel.addEventListener('click', e => {
      const ch = e.target.closest('.ap-chip'); if (ch) { apKey = ch.dataset.k; phoneSync(); ch.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); return; }
      if (e.target.closest('[data-ap="reset"]') && hasDoc()) { if (apCat === 'filters') E().setAdj({ fid: 'none', famt: 1 }, { commit: true }); else E().setAdj({ [apKey]: P[apKey].def }, { commit: true }); }
    });
  }
  function setCat(c) {
    apCat = c;
    const cat = CATS.find(x => x[0] === c);
    if (cat[3] && !cat[3].includes(apKey)) apKey = cat[3][0];
    if (c === 'filters') apKey = 'famt';
    phoneRenderChips(); phoneSync();
    $('#apChips').scrollLeft = 0;
    $('#apChips .on')?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function phoneRenderChips() {
    const box = $('#apChips'), cat = CATS.find(x => x[0] === apCat);
    if (apCat === 'filters') {
      box.className = 'ap-chips ap-filters';
      box.innerHTML = A.FILTERS.map(f => `<button type="button" class="ap-filter" data-f="${f.id}"><canvas width="1" height="1"></canvas><span>${esc(f.t)}</span></button>`).join('');
      const saved = document.createElement('button');
      saved.className = 'openLooks';
      saved.append($('#openLooks svg').cloneNode(true),'Пресети');
      saved.onclick = () => $('#openLooks').click();
      box.prepend(saved);
      thumbs();
      $$('.ap-filter canvas').forEach(c => {
        const src = $('.ad-f[data-f="'+c.closest('.ap-filter').dataset.f+'"] canvas');
        c.width = src.width; c.height = src.height;
        c.getContext('2d').drawImage(src,0,0);
      });
    } else {
      box.className = 'ap-chips';
      box.innerHTML = cat[3].map(k => `<button type="button" class="ap-chip" data-k="${k}"><span>${esc(short(k))}</span><b></b></button>`).join('');
    }
  }
  function phoneSync() {
    if (!panel || !document.body.classList.contains('adj-mode')) return;
    const doc = hasDoc(), a = doc ? cur() : A.fresh(), rng = $('#apRange');
    $$('.ap-cat[data-cat]').forEach(b => b.classList.toggle('on', b.dataset.cat === apCat));
    $$('.ap-cat[data-adj="paste"]').forEach(b => { b.disabled = !doc || !clip; });
    $$('.ap-cat[data-adj]').forEach(b => { if (b.dataset.adj !== 'paste') b.disabled = !doc; });
    $$('.ap-step').forEach(b => { b.disabled = !doc || (apCat === 'filters' && a.fid === 'none'); });
    if (apCat === 'filters') {
      $('#apName').textContent = a.fid === 'none' ? 'Виберіть фільтр' : 'Сила фільтра'; rng.min = 0; rng.max = 100; rng.className = '';
      if (document.activeElement !== rng) rng.value = Math.round((a.famt == null ? 1 : a.famt) * 100);
      paintRange(rng,+rng.value);
      $('#apOut').textContent = rng.value + '%'; rng.disabled = !doc || a.fid === 'none';
      $$('.ap-filter').forEach(b => b.classList.toggle('on', b.dataset.f === a.fid));
      return;
    }
    rng.disabled = !doc; rng.min = uiMin(apKey); rng.max = uiMax(apKey); rng.className = P[apKey].hue ? 'hue' : '';
    $('#apName').textContent = P[apKey].t;
    if (document.activeElement !== rng) rng.value = toUi(apKey, a[apKey]);
    paintRange(rng,+rng.value);
    $('#apOut').textContent = toUi(apKey, a[apKey]);
    $$('.ap-chip').forEach(ch => { const k = ch.dataset.k, v = toUi(k, a[k]); $('b', ch).textContent = v; ch.classList.toggle('on', k === apKey); ch.classList.toggle('mod', Math.abs(a[k] - P[k].def) > 1e-4); });
  }
  let returnTool = 'select';
  function setMode(on, category) {
    if (on && !document.body.classList.contains('phone')) return;
    if (on && !hasDoc()) { E() && E().toast('Спочатку відкрийте зображення', 'err'); return; }
    buildPhone();
    if (on && !document.body.classList.contains('adj-mode')) returnTool = E().S.tool === 'crop' ? 'select' : E().S.tool;
    document.body.classList.toggle('adj-mode', on);
    if (!on && hasDoc()) { E().toggleWipe(false); E().setTool(returnTool); }
    if (on) {
      E().setTool('select'); place();
      setCat(category || (apCat === 'filters' ? 'light' : apCat));
      $('.ap-cat.on')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    phoneSync();
    window.dispatchEvent(new Event('resize'));
  }
  // горизонтально категорії стоять ліворуч, у колонці інструментів; вертикально — внизу
  function place() {
    if (!cats) return;
    const land = document.body.classList.contains('land'), main = $('.main'), vp = $('#viewport');
    if (land) { if (cats.parentNode !== main) main.insertBefore(cats, main.firstChild); }
    else if (cats.parentNode !== document.body) document.body.appendChild(cats);
  }
  function addRailButton() {
    const rail = $('#rail'); if (!rail || $('#railAdj')) return;
    const b = document.createElement('button'); b.className = 'tool ph-only'; b.id = 'railAdj'; b.type = 'button'; b.setAttribute('aria-label', 'Корекція фото');
    b.innerHTML = IC.adjust + '<i class="ph-l">Корекція</i>';
    rail.insertBefore(b, rail.firstChild);
    b.addEventListener('click', () => setMode(true));
  }
  new MutationObserver(() => { place(); if (!document.body.classList.contains('phone') && document.body.classList.contains('adj-mode')) document.body.classList.remove('adj-mode'); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* ── запуск ── */
  buildDesktop(); addRailButton();
  const quick = $('.quickEdit');
  quick.innerHTML = ['brightness','contrast','saturation'].map(rowHtml).join('') +
    btn('auto','auto','Авто','Автоматична корекція') + btn('reset','reset','Скинути','Скинути корекцію та фільтри');
  $('#closeDock').onclick = () => $('.rb-tab[data-rtab="marks"]').click();
  $('#allAdjust').onclick = () => $('.rb-tab[data-rtab="adjust"]').click();
  const active = $('.rb-tab.on');
  if (active) $('#photoDock strong').textContent = active.textContent;
  // Клавіші зі стрілками перемикають розділи без миші.
  $('.rb-tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const tabs = $$('.rb-tab'), i = tabs.indexOf(e.target);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length-1 :
      (i+tabs.length+(e.key==='ArrowRight'?1:-1))%tabs.length;
    tabs[next].focus(); tabs[next].click();
  });
  $$('[data-adj="compare"]').forEach(holdCompare);
  // Ручне введення використовує той самий діапазон і перетворення, що й повзунок.
  function editNumber(out) {
    const slider = out.parentElement.querySelector('input[type=range]');
    if (slider.disabled || out.hidden) return;
    const field = document.createElement('input');
    field.type = 'number'; field.className = 'fineValue';
    field.min = slider.min; field.max = slider.max; field.step = slider.step;
    field.value = slider.value;
    field.setAttribute('aria-label',slider.getAttribute('aria-label')+' — точне значення');
    out.hidden = true; out.after(field);
    let cancel = false;
    field.onkeydown = e => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault(); e.stopPropagation();
        cancel = e.key === 'Escape'; field.blur();
      }
    };
    field.onblur = () => {
      const value = field.valueAsNumber;
      field.remove(); out.hidden = false;
      if (cancel || !Number.isFinite(value)) return;
      slider.value = String(Math.round(value));
      slider.dispatchEvent(new Event('change',{bubbles:true}));
    };
    field.focus(); field.select();
  }
  $$('.ad-row output').forEach(out=>{
    out.tabIndex = 0; out.setAttribute('role','button');
    out.title = 'Ввести точне значення';
    out.onclick = e => { e.preventDefault(); editNumber(out); };
    out.onkeydown = e => {
      if (e.key==='Enter'||e.key===' ') { e.stopPropagation(); e.preventDefault(); editNumber(out); }
    };
  });
  document.addEventListener('snap-adj', sync);
  // нове фото або обрізання змінюють основу: мініатюри оновлюємо
  document.addEventListener('snap-adj', () => { const t = $('.rb-tab[data-rtab="filters"]'); if ((t && t.classList.contains('on')) || document.body.classList.contains('adj-mode')) { const old = thumbKey; thumbs(); if (old !== thumbKey && document.body.classList.contains('adj-mode') && apCat === 'filters') phoneRenderChips(); } });
  sync();
  function revealSetting(k) {
    if (!hasDoc() || !P[k]) return;
    if (document.body.classList.contains('phone')) {
      const cat = CATS.find(c => c[3]?.includes(k));
      if (!cat) return;
      setMode(true, cat[0]);
      const chip = $('#apChips [data-k="' + k + '"]');
      chip.click();
      chip.scrollIntoView({block:'nearest',inline:'center'});
    } else {
      const slider = $('#photoDock input[data-k="' + k + '"]');
      const id = slider.closest('[data-panel]').dataset.panel;
      $('.rb-tab[data-rtab="' + id + '"]').click();
      slider.scrollIntoView({block:'nearest'});
      slider.focus({preventScroll:true});
    }
  }
  window.SnapAdjustUI = { setMode, sync, thumbs, revealSetting };
})();
