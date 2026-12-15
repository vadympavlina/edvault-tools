// TextCraft · стрічка ПК. Команди й діалоги спільні з компактною та мобільною панелями.
'use strict';

const Ribbon = (() => {
  const toolbar = $('#toolbar'),
    desktop = matchMedia('(min-width:1024px)');
  const mode = $('#ribbonMode'),
    font = $('#fontFamily'),
    size = $('#fontNumber'),
    spacing = $('#lineSpacing');
  const object = $('#objectEdit'),
    dialog = $('#commands'),
    query = $('#commandQuery'),
    list = $('#commandOptions');
  I.marker = '<path d="m5 13 9-10 6 6-10 9zM7 15l-4 4h6l1-1M13 5l5 5"/>';
  I.spacing = '<path d="M5 3v18M2 6l3-3 3 3M2 18l3 3 3-3M11 5h10m-10 7h10m-10 7h10"/>';
  I.collapseRibbon = '<path d="M4 5h16M6 17l6-6 6 6"/>';
  const wide = () => desktop.matches && !toolbar.classList.contains('compact');
  function density(compact) {
    toolbar.classList.toggle('compact', compact);
    mode.setAttribute('aria-pressed', String(compact));
    mode.dataset.tip = compact ? 'Розгорнути стрічку' : 'Компактна стрічка';
    mode.setAttribute('aria-label', mode.dataset.tip);
    UI.refreshSoon();
  }
  density(viewPrefs().compactRibbon ?? innerHeight < 680);
  mode.onclick = () => {
    const compact = wide();
    density(compact);
    setViewPref('compactRibbon', compact);
  };
  for (const tab of $$('.rb-tab')) {
    const panel = $('[data-panel="' + tab.dataset.rtab + '"]');
    tab.id = 'tab-' + tab.dataset.rtab;
    panel.id = 'panel-' + tab.dataset.rtab;
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('aria-labelledby', tab.id);
    for (const group of $$('.rg', panel)) {
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', $('.rg-cap', group).textContent);
    }
  }
  for (const [id, label, props] of HEADER_PRESETS) {
    const button = document.createElement('button');
    button.innerHTML = '<i style="--swatch:' + props.color + '"></i>' + esc(label);
    button.onclick = () => {
      openHeaderModal(id);
    };
    $('#quickHeaders').append(button);
  }
  const choiceButtons = [];
  function choices(root, options, apply, current) {
    for (const [key, label, symbol] of options) {
      const button = document.createElement('button');
      button.className = 'rb-big';
      button.innerHTML = icon(symbol) + '<span>' + label + '</span>';
      button.onclick = () => apply(key);
      root.append(button);
      choiceButtons.push({ button, key, current });
    }
  }
  choices(
    $('#quickWidths'),
    [
      ['narrow', 'Вузька', 'file'],
      ['normal', 'Звичайна', 'view'],
      ['wide', 'Широка', 'expand'],
    ],
    (v) => setViewPref('width', v),
    () => document.documentElement.dataset.width || 'normal',
  );
  choices(
    $('#quickThemes'),
    [
      ['light', 'Світла', 'sun'],
      ['dark', 'Темна', 'moon'],
      ['auto', 'Авто', 'monitor'],
    ],
    applyTheme,
    themePref,
  );
  function active(b, on) {
    b.classList.toggle('on', !!on);
    if (b.getAttribute('aria-pressed') !== String(!!on)) b.setAttribute('aria-pressed', String(!!on));
  }
  const alignButtons = $$('[data-cmd^=align]', toolbar);
  const toggles = $$(
    '#tb-bold,#tb-italic,#tb-underline,#tb-strike,#tb-code,#tb-check,#tb-ul,#tb-ol,.rb-style',
    toolbar,
  );
  function sync(r) {
    if (!desktop.matches) return;
    if (!$('#panel-view').hidden)
      for (const { button, key, current } of choiceButtons) active(button, current() === key);
    const node = r && elOf(r.startContainer);
    const fig = UI.selectedFigure;
    const target = fig
      ? fig.matches('.tc-figure')
        ? 'photo'
        : ''
      : node?.closest('td,th')
        ? 'table'
        : node?.closest('.tc-callout')
          ? 'block'
          : '';
    if (object.dataset.kind !== target) {
      object.dataset.kind = target;
      const def = {
        table: ['table', 'Оформити таблицю'],
        photo: ['image', 'Зображення'],
        block: ['bulb', 'Оформити блок'],
      }[target];
      object.innerHTML = def ? icon(def[0]) + def[1] : '';
    }
    object.hidden = !target || Tabs.readOnly;
    if (!wide()) return;
    if (!node) {
      if (!size.value && document.activeElement !== size) size.value = currentFontSize();
      return;
    }
    if (document.activeElement !== size && size.value !== $('#sizeVal').textContent)
      size.value = $('#sizeVal').textContent;
    const cursor = fontElement(r);
    const family = getComputedStyle(cursor).fontFamily.split(',')[0].replace(/["']/g, '');
    const label = $('#fontName');
    if (label.textContent !== family) label.textContent = family;
    const align = $('#tb-align').dataset.cur;
    for (const b of alignButtons) active(b, b.dataset.cmd === align);
    for (const b of toggles) active(b, b.classList.contains('on'));
    active($('[data-cmd=quote].rb-wide', toolbar), $('#tb-quote').classList.contains('on'));
    active(spacing, !!textBlockOf(node)?.dataset.spacing);
  }
  object.onclick = () => {
    if (Tabs.readOnly) return;
    if (object.dataset.kind === 'photo' && UI.selectedFigure) Layout.editPhoto(UI.selectedFigure);
    else if (object.dataset.kind === 'table') tableAction('format');
    else {
      const r = getRange(),
        b = r && closestIn(r.startContainer, '.tc-callout');
      if (b) StudioFormat.callout(b);
    }
  };
  font.onclick = () => {
    const cur = $('#fontName').textContent;
    Pop.open(
      font,
      '<div class="menu-label">Шрифт виділеного тексту</div>' +
        TC_FONTS.map((name) =>
          menuItem(name, name, {
            on: cur === name,
            labelHtml: '<span style="font:16px &quot;' + name + '&quot;">' + name + '</span>',
          }),
        ).join(''),
      (v) => setTextFont(v),
      { minWidth: 224 },
    );
  };
  $('#marker').onclick = (e) => openColorPop(e.currentTarget, 'back');
  spacing.onclick = () => {
    const r = getRange();
    const cur = (r && textBlockOf(r.startContainer)?.dataset.spacing) || '';
    Pop.open(
      spacing,
      '<div class="menu-label">Міжрядковий інтервал</div>' +
        ['', ...TC_SPACING]
          .map((v) => menuItem(v, v.replace('.', ',') || 'За стилем абзацу', { on: v === cur }))
          .join(''),
      (v) => setLineSpacing(v),
      { minWidth: 216 },
    );
  };
  // Повертаємо саме те виділення, з якого користувач перейшов до поля розміру.
  const capture = () => {
    const r = editorRange() || lastRange;
    return r && editor.contains(r.commonAncestorContainer) ? r.cloneRange() : null;
  };
  const restore = (r) => {
    if (!r || !editor.contains(r.commonAncestorContainer)) return;
    focusEditor();
    setSel(r);
  };
  let sizeRange = null,
    initial;
  size.onfocus = () => {
    sizeRange = capture();
    initial = size.value;
    size.select();
  };
  size.onblur = () => {
    const saved = sizeRange;
    sizeRange = null;
    if (
      !saved ||
      !size.value ||
      size.value === initial ||
      !size.validity.valid ||
      !editor.contains(saved.commonAncestorContainer)
    ) {
      size.value = initial;
      return;
    }
    const px = size.valueAsNumber;
    restore(saved);
    setFontSize(px);
  };
  size.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Enter' && !size.reportValidity()) return;
      const saved = sizeRange;
      if (e.key === 'Escape') size.value = initial;
      size.blur();
      if (document.activeElement !== editor) restore(saved);
    }
  };
  toolbar.addEventListener('mousedown', (e) => {
    if (document.activeElement === size && e.target.closest('button')) size.blur();
  });
  toolbar.addEventListener('click', (e) => {
    if (e.target.closest('.rb-tab')) UI.refreshSoon();
  });

  // Пошук використовує ті самі кнопки, що й стрічка, включно з меню вибору.
  const aliases = {
    image: 'фото малюнок картинка ілюстрація',
    table: 'таблиця сітка комірки',
    callout: 'увага блок порада помилка нотатка',
    link: 'гіперпосилання url',
    check: 'чекліст завдання прапорці',
    color: 'текст колір фарба',
    export: 'завантажити pdf html markdown зберегти',
    import: 'імпорт відкрити документ',
    fontSize: 'кегль розмір',
    bold: 'напівжирний грубий',
    toggle: 'відповідь приховати',
    hr: 'лінія риска',
  };
  const clean = (s) => s.toLowerCase().replace(/[’'ʼ]/g, '').trim();
  function commands() {
    const result = [],
      seen = new Set();
    const add = (key, label, group, symbol, run, words = '', kbd = '') => {
      if (seen.has(key)) return;
      seen.add(key);
      result.push({
        key,
        label,
        group,
        symbol,
        run,
        kbd,
        match: clean([label, group, key, words, aliases[key] || ''].join(' ')),
      });
    };
    for (const b of $$('#toolbar .rb-panel button,.topbar button')) {
      if (!desktop.matches && (b.closest('.rb-wide,.pc-only') || b.id === 'docsToggle')) continue;
      const key =
        b.dataset.cmd ||
        b.dataset.act ||
        b.id ||
        (b.hasAttribute('data-sections') ? 'sections' : b.hasAttribute('data-templates') ? 'templates' : '');
      if (!key || b.disabled || ['clearDoc', 'formatMore', 'align'].includes(key)) continue;
      if (key === 'fontSize' && (b.id === 'sizeList') !== wide()) continue;
      if (key === 'blockStyle' && wide()) continue;
      const cap = b.closest('.rg')?.getAttribute('aria-label') || 'Документ';
      const title = b.dataset.tip || b.textContent.trim();
      const label =
        key === 'sections'
          ? 'Розділи документа'
          : key === 'image'
            ? 'Зображення'
            : key === 'callout'
              ? 'Інформаційний блок'
              : key === 'color'
                ? 'Колір тексту'
                : title;
      add(
        key,
        label,
        cap,
        { fontSize: 'text', fontFamily: 'text', blockStyle: 'text' }[key] ||
          $('[data-icon]', b)?.dataset.icon ||
          'text',
        () => {
          if (!b.getClientRects().length && b.closest('.rb-panel')) {
            if (b.classList.contains('rb-wide') && !wide() && !b.dataset.cmd && !b.hasAttribute('data-sections'))
              density(false);
            const panel = b.closest('.rb-panel');
            if (panel.hidden) $('#tab-' + panel.dataset.panel).click();
          }
          b.click();
        },
        b.textContent,
        b.dataset.kbd,
      );
    }
    for (const [key, def] of Object.entries(CALLOUT_TYPES))
      add('callout:' + key, def.label, 'Вставлення', def.icon, () => run('callout:' + key));
    const first = ['image', 'table', 'sections', 'fontFamily', 'lineSpacing', 'callout', 'link', 'check'];
    const rank = (a) => {
      const i = first.indexOf(a.key);
      return i < 0 ? first.length : i;
    };
    return result.sort((a, b) => rank(a) - rank(b));
  }
  let snapshot,
    all = [],
    matches = [],
    index = -1;
  function select(i) {
    if (!matches.length) return;
    index = (i + matches.length) % matches.length;
    for (const item of list.children) item.setAttribute('aria-selected', String(+item.dataset.index === index));
    const row = list.children[index];
    row.scrollIntoView({ block: 'nearest' });
    query.setAttribute('aria-activedescendant', row.id);
  }
  function search() {
    const q = clean(query.value);
    matches = all.filter((a) => q.split(/\s+/).every((s) => a.match.includes(s)));
    if (q) matches.sort((a, b) => Number(clean(b.label).startsWith(q)) - Number(clean(a.label).startsWith(q)));
    index = -1;
    list.innerHTML =
      matches
        .map(
          (a, i) =>
            '<div class="command-row" role="option" id="option-' +
            i +
            '" data-index="' +
            i +
            '">' +
            icon(a.symbol) +
            '<span>' +
            esc(a.label) +
            '</span><small>' +
            esc(a.group) +
            '</small>' +
            (a.kbd ? '<kbd>' + esc(a.kbd) + '</kbd>' : '') +
            '</div>',
        )
        .join('') || '<p>Нічого не знайдено. Спробуйте коротшу назву.</p>';
    query.removeAttribute('aria-activedescendant');
    select(0);
  }
  function launch() {
    if (Tabs.readOnly || dialog.open || Modal.isOpen() || $('dialog[open]') || $('#lightbox.open')) return;
    snapshot = capture();
    Tip.hide();
    Pop.close();
    Slash.close();
    all = commands();
    query.value = '';
    dialog.showModal();
    query.focus();
    search();
  }
  function finish(i) {
    const cmd = matches[i];
    dialog.close();
    restore(snapshot);
    if (!Tabs.readOnly) cmd?.run();
    snapshot = null;
  }
  $('#commandSearch').onclick = launch;
  $('[data-open-commands]').onclick = launch;
  $('#commandClose').onclick = () => finish(-1);
  dialog.oncancel = (e) => {
    e.preventDefault();
    finish(-1);
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
        finish(-1);
    }
    const item = e.target.closest('[data-index]');
    if (item) finish(+item.dataset.index);
  };
  query.oninput = search;
  query.onkeydown = (e) => {
    if (e.isComposing || !['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Enter') {
      if (index >= 0) finish(index);
    } else select(index + (e.key === 'ArrowDown' ? 1 : -1));
  };
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        !desktop.matches ||
        e.isComposing ||
        $('dialog[open]') ||
        Modal.isOpen() ||
        document.body.classList.contains('tc-focus')
      )
        return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyQ') {
        e.preventDefault();
        launch();
        return;
      }
      if (!Pop.isOpen() || !Pop.anchor?.closest('#toolbar,.topbar')) return;
      const items = $$('#pop [data-v]:not(:disabled)');
      if (!items.length) return;
      let i = items.findIndex((b) => b.classList.contains('kb'));
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        Pop.close();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        items[Math.max(0, i)].click();
        return;
      }
      const grid = items[0].closest('.grid-cells,.size-list,.swatch-grid');
      const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1;
      const delta = { ArrowDown: cols, ArrowUp: -cols, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (delta === undefined) {
        if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) Pop.close();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (i !== -1) items[i].classList.remove('kb');
      i = i < 0 ? (delta > 0 ? 0 : items.length - 1) : (i + delta + items.length) % items.length;
      const item = items[i];
      item.classList.add('kb');
      item.scrollIntoView({ block: 'nearest' });
      if (item.dataset.r) item.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    },
    true,
  );
  desktop.addEventListener('change', () => {
    if (dialog.open) finish(-1);
    UI.refreshSoon();
  });
  return { sync, wide };
})();
