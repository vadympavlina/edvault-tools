// TextCraft · Налаштування таблиць і блоків з попереднім переглядом.
'use strict';
const StudioFormat = (() => {
  const dialog = $('#formatDialog'),
    body = $('.layout-body', dialog),
    apply = $('#applyFormat');
  for (const b of $$('[data-dismiss]', dialog)) b.onclick = () => dialog.close();
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.onclose = () => {
    if (dialog.open) return;
    body.replaceChildren();
    apply.onclick = body.onclick = body.oninput = null;
    UI.refreshSoon();
  };
  function open(target, title, html, state, update, save) {
    if (Tabs.readOnly || !editor.contains(target)) return;
    $('#formatTitle .format-icon').innerHTML = icon(target.matches('table') ? 'table' : 'bulb');
    $('#formatTitle span:last-child').textContent = title;
    body.innerHTML = html;
    showLayoutPane(dialog, target.matches('table') ? 'table' : 'callout');
    function refresh() {
      for (const b of $$('[data-field]', body))
        b.setAttribute('aria-pressed', String(state[b.dataset.field] === b.dataset.value));
      update();
    }
    body.onclick = (e) => {
      const b = e.target.closest('[data-field]');
      if (!b) return;
      const { field, value } = b.dataset;
      state[field] = b.hasAttribute('data-toggle') && state[field] === value ? '' : value;
      refresh();
    };
    body.oninput = refresh;
    apply.onclick = () => {
      const invalid = $('input:invalid', body);
      if (invalid) {
        if (target.matches('table')) showLayoutPane(dialog, 'cells');
        invalid.reportValidity();
        return;
      }
      dialog.close();
      if (!editor.contains(target) || Tabs.readOnly) return;
      mutate(save);
    };
    Tip.hide();
    Pop.close();
    Slash.close();
    closeDrawer();
    refresh();
    dialog.showModal();
    body.scrollTop = 0;
  }
  function option(key, value, label, content = esc(label), toggle = false) {
    return (
      '<button type="button" data-field="' +
      key +
      '" data-value="' +
      value +
      '" aria-label="' +
      esc(label) +
      '" title="' +
      esc(label) +
      '" ' +
      (toggle ? 'data-toggle' : '') +
      '>' +
      content +
      '</button>'
    );
  }
  function options(key, items) {
    return (
      '<div class="fmt-row">' +
      items.map(([val, label, symbol]) => option(key, val, label, symbol ? icon(symbol) : esc(label))).join('') +
      '</div>'
    );
  }
  function toggle(key, label) {
    return option(key, 'yes', label, '<i>' + icon('check') + '</i>' + label, true);
  }
  function writeData(el, state, keys) {
    for (const k of keys) {
      if (state[k] === undefined) continue; // Не змінювати різне оформлення в межах одного виділення.
      if (state[k]) el.dataset[k] = state[k];
      else delete el.dataset[k];
    }
  }
  function table(t, G, rect) {
    if (!rect) return;
    const { cells, top, bottom, left, right, anchor, address } = rect;
    const state = {
      palette: t.dataset.palette || '',
      density: t.dataset.density || '',
      grid: t.dataset.grid || '',
      header: t.classList.contains('tc-has-header') ? 'yes' : '',
      stripe: t.classList.contains('tc-striped') ? 'yes' : '',
    };
    for (const k of CELL_STYLES) {
      const values = new Set(cells.map((c) => c.dataset[k] || ''));
      if (values.size === 1) state[k] = values.values().next().value;
    }
    const palettes = [
      ['', 'Світла', '#94a3b8'],
      ['iris', 'Ірис', '#7054c7'],
      ['ocean', 'Океан', '#23659b'],
      ['mint', 'М’ята', '#14836e'],
      ['ink', 'Графіт', '#38455e'],
    ];
    const ws = colWidths(t) || measuredWidths(t);
    const rows = Array.from(t.rows).slice(top, bottom);
    const widths = ws.slice(left, right),
      n = widths.length;
    const same = (arr) => (arr.every((v) => v === arr[0]) ? arr[0] : '');
    const w = same(widths.map((x) => +x.toFixed(1)));
    const h = same(rows.map((r) => parseInt(r.style.height) || ''));
    const fixed = n === G.cols;
    const min = Math.min(4, Math.floor(80 / G.cols) || 0.1);
    const max = Math.floor((10 * (100 - min * (G.cols - n))) / n) / 10;
    const mixed = CELL_STYLES.some((k) => state[k] === undefined);
    $('#selectionAddress').textContent = address;
    const html = `<div class="fmt-columns">
    <section><h3>Уся таблиця</h3>
    <div class="fmt-preview tc-content"><table id="tableSample"><tbody></tbody></table></div>
    <div class="fmt-table-settings">
    <div class="fmt-row palettes">${palettes.map(([v, l, c]) => option('palette', v, l, '<i style="--ink:' + c + '"></i>' + l)).join('')}</div>
    <div class="fmt-flags">${toggle('header', 'Заголовок')}${toggle('stripe', 'Смуги')}</div>
    <h4>Межі</h4>${options('grid', [
      ['', 'Сітка'],
      ['lines', 'Рядки'],
      ['none', 'Без меж'],
    ])}
    <h4>Відступи</h4>${options('density', [
      ['compact', 'Малі'],
      ['', 'Звичайні'],
      ['airy', 'Великі'],
    ])}
    </div></section>
    <section><h3>Виділення <span>${esc(address)}</span></h3>
    <h4>Заливка</h4><div class="fmt-row fills">${CELL_BG.map(([v, l, c]) => option('bg', v, l, '<i style="background:' + c + '"></i>')).join('')}</div>
    <div class="fmt-alignment">${options('align', [
      ['', 'Ліворуч', 'alignLeft'],
      ['center', 'По центру', 'alignCenter'],
      ['right', 'Праворуч', 'alignRight'],
    ])}${option('strong', 'yes', 'Жирний шрифт', icon('bold'), true)}</div>
    ${options('valign', [
      ['', 'Угорі'],
      ['middle', 'Посередині'],
      ['bottom', 'Унизу'],
    ])}
    ${mixed ? '<p>Різне оформлення збережеться, доки ви його не зміните.</p>' : ''}
    <h4>Розміри</h4>
    <div class="fmt-size">
    <label>Ширина, %<input id="colSize" type="number" step="0.1" min="${min}" max="${max}" class="layout-input" value="${fixed || w < min || w > max ? '' : w}" placeholder="${fixed ? 'Усі' : 'Різна'}" ${fixed ? 'disabled' : ''}></label>
    <label>Висота, пікс.<input id="rowSize" type="number" min="20" max="2000" class="layout-input" value="${h}" placeholder="${rows.some((r) => r.style.height) ? 'Різна' : 'Авто'}"></label>
    </div>
    <div class="fmt-row sizing"><button id="equalCols">Порівну</button><button id="autoCols">Автоширина</button><button id="autoRows">Автовисота</button></div>
    <p>Ширина кожного вибраного стовпця та мінімальна висота кожного рядка. «Порівну» й «Автоширина» діють на всю таблицю.</p>
    </section></div>`;
    let colMode = '',
      rowChanged = false;
    function decorate(el) {
      writeData(el, state, ['palette', 'density', 'grid']);
      el.classList.toggle('tc-has-header', !!state.header);
      el.classList.toggle('tc-striped', !!state.stripe);
    }
    function preview() {
      const sample = $('#tableSample');
      if (!sample.rows.length) {
        // Показуємо маленьку ділянку з виділенням, не дублюючи об’єднані клітинки.
        const r0 = top < 3 ? 0 : Math.max(0, Math.min(top - 1, G.rows - 3));
        const c0 = Math.max(0, Math.min(left - 1, G.cols - 3));
        const seen = new Set();
        const demo = [
          ['Етап', 'Команда', 'Статус'],
          ['Ідея', 'Анна', 'Готово'],
          ['Макет', 'Данило', 'У роботі'],
        ];
        for (let i = 0; i < Math.min(G.rows, 3); i++) {
          const tr = sample.tBodies[0].insertRow();
          const r = r0 + i;
          for (let j = 0; j < Math.min(G.cols, 3); j++) {
            const c = c0 + j,
              source = G.grid[r][c];
            if (source && seen.has(source)) continue;
            const cell = tr.insertCell();
            if (source) {
              seen.add(source);
              const p = G.pos.get(source);
              cell.colSpan = Math.min(p.c + p.cs, c0 + 3) - c;
              cell.rowSpan = Math.min(p.r + p.rs, r0 + 3) - r;
              writeData(cell, source.dataset, CELL_STYLES);
            }
            cell.textContent = source?.textContent.trim().slice(0, 24) || demo[i][j];
            if (r >= top && r < bottom && c >= left && c < right) cell.className = 'sample-cell';
          }
        }
      }
      decorate(sample);
      if (top >= 3 && G.rows > 3) sample.classList.remove('tc-has-header');
      for (const cell of $$('.sample-cell', sample)) writeData(cell, state, CELL_STYLES);
    }
    open(t, 'Оформлення таблиці', html, state, preview, () => {
      decorate(t);
      cells.forEach((c) => writeData(c, state, CELL_STYLES));
      if (rowChanged) for (const r of rows) r.style.height = $('#rowSize').value ? $('#rowSize').value + 'px' : '';
      if (colMode === 'auto') setColWidths(t, null);
      if (colMode === 'equal') setColWidths(t, Array(G.cols).fill(1));
      if (colMode === 'manual' && $('#colSize').value) {
        const wanted = Number($('#colSize').value);
        const rest = ws.reduce((sum, v, c) => sum + (c < left || c >= right ? v : 0), 0);
        const ratio = (100 - n * wanted) / rest;
        setColWidths(
          t,
          ws.map((v, c) => (c < left || c >= right ? v * ratio : wanted)),
        );
      }
      caretStart(anchor);
    });
    const width = $('#colSize'),
      height = $('#rowSize');
    function sizing(mode) {
      colMode = mode;
      $('#autoCols').setAttribute('aria-pressed', mode === 'auto');
      $('#equalCols').setAttribute('aria-pressed', mode === 'equal');
    }
    width.oninput = () => sizing('manual');
    height.oninput = () => {
      rowChanged = true;
      $('#autoRows').setAttribute('aria-pressed', 'false');
    };
    $('#autoRows').onclick = () => {
      height.value = '';
      height.placeholder = 'Авто';
      rowChanged = true;
      $('#autoRows').setAttribute('aria-pressed', 'true');
    };
    $('#autoCols').onclick = () => {
      width.value = '';
      width.placeholder = 'Авто';
      sizing('auto');
    };
    $('#equalCols').onclick = () => {
      width.value = '';
      width.placeholder = (100 / G.cols).toFixed(1);
      sizing('equal');
    };
  }

  function callout(b) {
    const state = {
      type: b.dataset.type,
      variant: b.dataset.variant || '',
      show: b.dataset.heading === 'off' ? '' : 'yes',
      symbol: b.dataset.symbol === 'off' ? '' : 'yes',
    };
    const labels = { tip: 'Порада', success: 'Готово', warn: 'Увага', error: 'Помилка', note: 'Нотатка' };
    const html = `<div class="callout-stage"><h3>Попередній перегляд</h3><div class="fmt-preview tc-content"><div id="calloutSample" class="tc-block tc-callout"><p></p></div></div></div>
    <div class="callout-controls">
    <h4>Тип блоку</h4>
    <div class="fmt-row types">${Object.entries(labels)
      .map(([v, l]) =>
        option('type', v, l, '<span class="mi-ico c-' + v + '">' + icon(CALLOUT_TYPES[v].icon) + '</span>' + l),
      )
      .join('')}</div>
    <label class="layout-label" for="customTitle">Власний заголовок</label>
    <input class="layout-input" id="customTitle" maxlength="90" value="${esc(b.dataset.title || '')}">
    <div class="fmt-flags">${toggle('show', 'Заголовок')}${toggle('symbol', 'Піктограма')}</div>
    <h4>Оформлення</h4>${options('variant', [
      ['', 'Заливка'],
      ['outline', 'Контур'],
      ['line', 'Смуга'],
    ])}</div>`;
    function decorate(el) {
      state.heading = state.show ? '' : 'off';
      state.title = $('#customTitle').value.trim();
      writeData(el, { ...state, symbol: state.symbol ? '' : 'off' }, [
        'type',
        'heading',
        'title',
        'symbol',
        'variant',
      ]);
    }
    open(
      b,
      'Інформаційний блок',
      html,
      state,
      () => {
        $('#customTitle').placeholder = labels[state.type];
        $('#customTitle').disabled = !state.show;
        $('[data-field=symbol]', body).disabled = !state.show;
        $('#calloutSample p').textContent =
          b.textContent.trim().slice(0, 145) || 'Додайте тут пояснення або приклад.';
        decorate($('#calloutSample'));
      },
      () => {
        decorate(b);
        caretStart(b);
        UI.blockBarKey = '';
      },
    );
  }

  function arrange(b, anchor) {
    const prev = b.previousElementSibling,
      next = b.nextElementSibling;
    const html =
      menuItem('copy', 'Дублювати блок', { icon: 'duplicate' }) +
      (prev ? menuItem('up', 'Перемістити вище', { icon: 'arrowUp' }) : '') +
      (next ? menuItem('down', 'Перемістити нижче', { icon: 'chevron' }) : '');
    Pop.open(anchor, html, (v) => {
      if (!editor.contains(b)) return;
      mutate(() => {
        let target = b;
        if (v === 'copy') {
          target = b.cloneNode(true);
          b.after(target);
        }
        if (v === 'up') prev.before(b);
        if (v === 'down') next.after(b);
        UI.hoverBlock = null;
        placeCaretInBlock(target, 'start');
        target.scrollIntoView({ block: 'nearest' });
      });
    });
  }
  return { table, callout, arrange };
})();
