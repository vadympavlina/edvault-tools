// TextCraft · керування розділами й ілюстраціями. У документі лишається звичайний HTML.
'use strict';

// На телефоні одночасно показуємо одну з двох панелей. Чернетка лишається в DOM.
function showLayoutPane(dialog, name) {
  dialog.dataset.pane = name;
  for (const b of $$('[data-pane]', dialog)) b.setAttribute('aria-pressed', String(b.dataset.pane === name));
  $('.layout-body', dialog).scrollTop = 0;
}
for (const b of $$('.layout-tabs button')) {
  b.onclick = () => showLayoutPane(b.closest('dialog'), b.dataset.pane);
}

const Layout = (() => {
  I.sections =
    '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h5M7 17.5h8"/>';
  I.zoomPhoto =
    '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5M7 16l4-5 3 3 2-2 2 4"/><circle cx="15" cy="8" r="1"/>';
  const photo = $('#photoDialog'),
    panel = $('#sectionDialog');
  const sample = $('#photoSample'),
    percent = $('#photoWidth'),
    number = $('#photoNumber');
  const handle = $('#figHandle'),
    badge = $('#figSizeBadge');
  const positions = [
    ['left', 'alignLeft', 'Ліворуч'],
    ['center', 'alignCenter', 'По центру'],
    ['right', 'alignRight', 'Праворуч'],
    ['wrapleft', 'wrapLeft', 'Текст справа'],
    ['wrapright', 'wrapRight', 'Текст зліва'],
  ];
  const layouts = [
    ['text', 'text', 'Текст', 'Новий розділ'],
    ['steps', 'checklist', 'Чекліст', 'План дій'],
    ['table', 'table', 'Таблиця', 'Результати'],
    ['note', 'bulb', 'Порада', 'Важливо'],
    ['qa', 'sections', 'Запитання', 'Перевірте себе'],
    ['quote', 'quote', 'Цитата', 'Цитата'],
  ];
  const sectionName = $('#sectionName'),
    destination = $('#sectionDestination'),
    list = $('#sectionList');
  let draft = null,
    drag = null,
    cursorBlock = null,
    kind = 'text';
  const setting = (el, name, value) => el.setAttribute('aria-' + name, String(value));
  const widthOf = (f) => parseInt(f.style.getPropertyValue('--w'), 10) || 0;
  const canEdit = (f) => !Tabs.readOnly && f && editor.contains(f);
  const sectionHeads = () => Array.from(editor.children).filter((el) => el.tagName === 'H2');
  const label = (el) => el.textContent.trim() || 'Без назви';
  function sectionNodes(head) {
    const nodes = [head];
    for (let n = head.nextElementSibling; n && !n.matches('h1,h2'); n = n.nextElementSibling) nodes.push(n);
    return nodes;
  }
  function open(dialog) {
    Tip.hide();
    Pop.close();
    Slash.close();
    closeDrawer();
    if (innerWidth < 1100) $('#toc').classList.remove('open');
    dialog.showModal();
    for (const node of $$('.layout-body,.photo-settings,.section-order,#sectionComposer', dialog))
      node.scrollTop = 0;
  }
  for (const dialog of [photo, panel]) {
    $$('[data-dismiss]', dialog).forEach((b) => (b.onclick = () => dialog.close()));
    dialog.addEventListener('keydown', (e) => e.stopPropagation());
  }

  // Панель зображення. Дії для сітки відокремлені від розміру окремого фото.
  function photoBar(fig) {
    const gal = fig.dataset.gal;
    const items = [
      {
        b: 'layout',
        icon: 'zoomPhoto',
        label: 'Фото',
        cls: 'primary',
        tip: 'Розмір, розташування та підпис',
      },
      ...(gal
        ? []
        : (fig.dataset.wrap ? [25, 35, 50, 65] : [0, 25, 50, 75, 100]).map((n) => ({
            b: 'w' + n,
            label: n ? n + '%' : 'Авто',
            tip: n ? 'Ширина ' + n + '%' : 'Оригінальний розмір',
            on: widthOf(fig) === n,
            cls: 'quick-width',
          }))),
      { b: 'up', icon: 'arrowUp', tip: 'Перемістити раніше' },
      { b: 'down', icon: 'down', tip: 'Перемістити далі' },
      '|',
      ...(gal
        ? [
            ...[2, 3, 4].map((n) => ({
              b: 'gal' + n,
              label: String(n),
              on: +gal === n,
              tip: 'Колонок у галереї — ' + n,
            })),
            { b: 'galoff', icon: 'image', tip: 'Розібрати галерею' },
          ]
        : [{ b: 'galon', icon: 'gallery', tip: 'Об’єднати сусідні фото в галерею' }]),
      { b: 'caption', icon: 'text', tip: 'Редагувати підпис' },
      { b: 'alt', label: 'Alt', tip: 'Опис для читача екрана' },
      { b: 'view', icon: 'expand', tip: 'Переглянути' },
      { b: 'delete', icon: 'trash', cls: 'danger', tip: 'Видалити фото' },
    ];
    return bar(Tabs.readOnly ? items.filter((b) => b.b === 'view') : items);
  }
  function refreshFigure(fig, reveal = false) {
    if (!editor.contains(fig)) return;
    UI.deselectFigure();
    if (reveal) fig.scrollIntoView({ block: 'nearest' });
    UI.selectFigure(fig);
  }
  editor.addEventListener(
    'load',
    (e) => {
      if (e.target.tagName === 'IMG') UI.refreshSoon();
    },
    true,
  );
  function movePhoto(fig, dir) {
    if (!canEdit(fig)) return;
    const sibling = dir < 0 ? fig.previousElementSibling : fig.nextElementSibling;
    if (!sibling || (dir < 0 && fig.parentElement.matches('.tc-toggle') && !sibling.previousElementSibling)) {
      toast('Фото вже на краю цього блоку');
      return;
    }
    mutate(() => {
      if (dir < 0) sibling.before(fig);
      else sibling.after(fig);
      if (fig.dataset.gal && fig.dataset.gal !== sibling.dataset.gal) delete fig.dataset.gal;
    });
    refreshFigure(fig, true);
  }

  // Розмір задається відносно поточного контейнера, зокрема всередині підказки.
  function availableWidth(fig) {
    if (!fig.dataset.wrap) return fig.getBoundingClientRect().width;
    const parent = fig.parentElement,
      css = getComputedStyle(parent);
    return parent.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
  }
  function limits(wrap) {
    return wrap ? [15, 70] : [10, 100];
  }
  function resize(fig, pct) {
    if (pct) fig.style.setProperty('--w', pct + '%');
    else fig.style.removeProperty('--w');
    if (!fig.style.length) fig.removeAttribute('style');
  }
  function quickWidth(fig, value) {
    if (!canEdit(fig) || fig.dataset.gal) return;
    mutate(() => resize(fig, value));
    refreshFigure(fig);
  }
  function placeHandle(fig, r) {
    const right = (fig.dataset.wrap || fig.dataset.align) === 'right';
    const area = scrollArea.getBoundingClientRect();
    const shown =
      !fig.dataset.gal && !Tabs.readOnly && r.bottom > area.top + 8 && r.bottom < area.bottom - 4 && r.width > 0;
    handle.classList.toggle('show', shown);
    if (!drag) {
      $$('#imgBar .quick-width').forEach((b) => b.classList.toggle('on', +b.dataset.b.slice(1) === widthOf(fig)));
    }
    if (!shown) return;
    handle.style.left = (right ? r.left : r.right) + 'px';
    handle.style.top = r.bottom + 'px';
    handle.classList.toggle('at-left', right);
    const [lo, hi] = limits(fig.dataset.wrap);
    setting(handle, 'valuemin', lo);
    setting(handle, 'valuemax', hi);
    setting(handle, 'valuenow', widthOf(fig) || clamp(Math.round((100 * r.width) / availableWidth(fig)), lo, hi));
  }
  handle.addEventListener('keydown', (e) => {
    const fig = UI.selectedFigure;
    if (!canEdit(fig) || fig.dataset.gal) return;
    const dir = { ArrowLeft: -1, ArrowDown: -1, ArrowUp: 1, ArrowRight: 1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    const [lo, hi] = limits(fig.dataset.wrap);
    mutate(() => resize(fig, clamp(+handle.getAttribute('aria-valuenow') + dir * (e.shiftKey ? 10 : 1), lo, hi)));
    UI.positionFigure();
  });
  handle.addEventListener('pointerdown', (e) => {
    const fig = UI.selectedFigure;
    if (drag || !canEdit(fig) || fig.dataset.gal || e.button !== 0) return;
    e.preventDefault();
    History.commit();
    const align = fig.dataset.wrap || fig.dataset.align || 'center';
    const base = availableWidth(fig);
    if (!base) return;
    drag = {
      fig,
      id: e.pointerId,
      x: e.clientX,
      base,
      width: fig.querySelector('img').getBoundingClientRect().width,
      old: widthOf(fig),
      factor: align === 'right' ? -1 : align === 'left' ? 1 : 2,
    };
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || !canEdit(drag.fig)) return;
    const { fig, x, width, factor, base } = drag;
    const pct = clamp(Math.round((100 * (width + factor * (e.clientX - x))) / base), ...limits(fig.dataset.wrap));
    resize(fig, pct);
    badge.textContent = pct + '%';
    badge.style.display = 'block';
    badge.style.left = clamp(e.clientX + 15, 5, innerWidth - 65) + 'px';
    badge.style.top = clamp(e.clientY - 42, 5, innerHeight - 50) + 'px';
    UI.positionFigure();
  });
  function endDrag(commit) {
    if (!drag) return;
    const { fig, old } = drag;
    drag = null;
    badge.style.display = 'none';
    if (!editor.contains(fig)) return;
    const next = widthOf(fig);
    resize(fig, old);
    if (commit && canEdit(fig) && next !== old) {
      mutate(() => resize(fig, next));
      refreshFigure(fig);
    }
    UI.positionFigure();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    handle.addEventListener(event, (e) => {
      if (e.pointerId === drag?.id) endDrag(event === 'pointerup');
    });
  }
  window.addEventListener('blur', () => endDrag(false));
  document.addEventListener(
    'keydown',
    (e) => {
      if (drag) {
        if (e.key === 'Escape') e.preventDefault();
        endDrag(false);
      }
    },
    true,
  );

  // Чернетка ізольована від документа. Скасування також відкидає вибраний файл.
  $('#photoPositions').innerHTML = positions
    .map(([key, ic, name]) => '<button data-pos="' + key + '">' + icon(ic) + '<span>' + name + '</span></button>')
    .join('');
  function updatePreview() {
    if (!draft) return;
    const { pos, grid } = draft,
      wrap = pos.startsWith('wrap');
    const [lo, hi] = limits(wrap);
    const value = draft.width ? clamp(draft.width, lo, hi) : 0;
    draft.width = value;
    const shown = value || clamp(Math.round((100 * sample.naturalWidth) / Math.max(1, draft.base)), lo, hi);
    for (const input of [number, percent]) {
      input.min = lo;
      input.max = hi;
      input.value = shown;
    }
    $('#photoPaper').dataset.pos = grid ? 'center' : pos;
    sample.style.width = (grid ? 42 : shown) + '%';
    sample.style.aspectRatio = grid ? '4/3' : 'auto';
    sample.style.objectFit = grid ? $('#photoFit').value : 'contain';
    $$('[data-pos]', $('#photoPositions')).forEach((b) => setting(b, 'pressed', b.dataset.pos === pos));
    const choices = wrap ? [25, 35, 50, 65] : [0, 25, 50, 75, 100];
    const presets = $('#photoPresets');
    if (presets.children.length === choices.length) {
      for (const button of presets.children) setting(button, 'pressed', +button.dataset.size === value);
    } else
      presets.innerHTML = choices
        .map(
          (n) =>
            '<button data-size="' +
            n +
            '" aria-pressed="' +
            (n === value) +
            '">' +
            (n ? n + '%' : 'Авто') +
            '</button>',
        )
        .join('');
    $('#photoDimensions').textContent = sample.naturalWidth
      ? sample.naturalWidth + ' × ' + sample.naturalHeight + ' px'
      : '';
  }
  sample.onload = updatePreview;
  $('#photoFit').onchange = updatePreview;
  function editPhoto(fig) {
    if (!canEdit(fig)) return;
    const img = fig.querySelector('img');
    draft = {
      fig,
      base: availableWidth(fig),
      width: widthOf(fig),
      grid: !!fig.dataset.gal,
      pos: fig.dataset.wrap ? 'wrap' + fig.dataset.wrap : fig.dataset.align || 'center',
      caption: fig.querySelector('figcaption').textContent,
      heads: sectionHeads(),
    };
    sample.src = img.src;
    $('#photoCaption').value = draft.caption;
    $('#photoAlt').value = img.alt;
    $('#photoOptions').hidden = draft.grid;
    $('#photoInGrid').hidden = !draft.grid;
    $('#photoFit').value = fig.dataset.fit === 'contain' ? 'contain' : 'cover';
    $('#applyPhoto').disabled = false;
    $('#photoNotice').textContent = '';
    const dest = $('#photoDestination');
    dest.replaceChildren(
      new Option('Залишити на місці', ''),
      new Option('На початок під назву', 'start'),
      new Option('У кінець документа', 'end'),
    );
    draft.heads.forEach((h, i) => dest.add(new Option('Під заголовок «' + label(h) + '»', String(i))));
    updatePreview();
    open(photo);
  }
  $('#photoPositions').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    draft.pos = b.dataset.pos;
    if (draft.pos.startsWith('wrap') && (!draft.width || draft.width > 70)) draft.width = 40;
    updatePreview();
  };
  $('#photoPresets').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) {
      draft.width = +b.dataset.size;
      updatePreview();
    }
  };
  percent.oninput = () => {
    draft.width = +percent.value;
    updatePreview();
  };
  number.onchange = () => {
    if (number.value) draft.width = clamp(Math.round(+number.value), +number.min, +number.max);
    updatePreview();
  };
  $('#replacePhoto').onclick = () => $('#newPhoto').click();
  $('#newPhoto').onchange = async (e) => {
    const file = e.target.files[0],
      current = draft;
    e.target.value = '';
    if (!file || !current) return;
    const ticket = Symbol();
    current.ticket = ticket;
    $('#applyPhoto').disabled = true;
    $('#photoNotice').textContent = 'Відкриваємо фото…';
    const data = await readImageFile(file);
    if (current !== draft || ticket !== current.ticket) return;
    $('#applyPhoto').disabled = false;
    $('#photoNotice').textContent = data ? '' : 'Не вдалося відкрити це фото. Оберіть інший файл.';
    if (data) {
      draft.data = data;
      sample.src = data;
    }
  };
  photo.onclose = () => {
    if (photo.open) return;
    draft = null;
    sample.removeAttribute('src');
    UI.refreshSoon();
  };
  $('#applyPhoto').onclick = () => {
    if (!draft || !canEdit(draft.fig)) {
      photo.close();
      return;
    }
    const { fig, grid, pos, width, data, caption, heads } = draft;
    const dest = $('#photoDestination').value;
    const img = fig.querySelector('img');
    mutate(() => {
      if (data) {
        const asset = Assets.add(data);
        img.dataset.asset = asset.id;
        img.src = asset.url;
      }
      img.alt = $('#photoAlt').value;
      if ($('#photoCaption').value !== caption)
        fig.querySelector('figcaption').textContent = $('#photoCaption').value;
      if (grid) {
        if ($('#photoFit').value === 'contain') fig.dataset.fit = 'contain';
        else delete fig.dataset.fit;
      } else {
        delete fig.dataset.align;
        delete fig.dataset.wrap;
        if (pos.startsWith('wrap')) fig.dataset.wrap = pos.slice(4);
        else if (pos !== 'center') fig.dataset.align = pos;
        resize(fig, width);
      }
      if (dest) {
        delete fig.dataset.gal;
        if (dest === 'start') {
          const h = editor.firstElementChild;
          if (h?.tagName === 'H1') h.after(fig);
          else editor.prepend(fig);
        } else if (dest === 'end') editor.append(fig);
        else if (editor.contains(heads[+dest])) heads[+dest].after(fig);
      }
    });
    photo.close();
    refreshFigure(fig, true);
  };

  // Структуру визначають самі заголовки H2. H1 позначає межу групи.
  $('#sectionTypes').innerHTML = layouts
    .map(([key, ic, name]) => '<button data-kind="' + key + '">' + icon(ic) + name + '</button>')
    .join('');
  function chooseType(key) {
    kind = key;
    sectionName.placeholder = layouts.find((t) => t[0] === key)[3];
    $$('[data-kind]', $('#sectionTypes')).forEach((b) => setting(b, 'pressed', b.dataset.kind === key));
  }
  $('#sectionTypes').onclick = (e) => {
    const b = e.target.closest('[data-kind]');
    if (b) chooseType(b.dataset.kind);
  };
  function sectionContent(type) {
    const el = (tag, value) => {
      const node = document.createElement(tag);
      node.textContent = value;
      return node;
    };
    switch (type) {
      case 'steps': {
        const ul = document.createElement('ul');
        ul.className = 'tc-checklist';
        ['Перше завдання', 'Друге завдання', 'Третє завдання'].forEach((t) => ul.append(el('li', t)));
        return ul;
      }
      case 'table': {
        const table = makeTable(3, 3);
        ['Назва', 'Опис', 'Результат'].forEach((v, i) => (table.rows[0].cells[i].textContent = v));
        return table;
      }
      case 'note': {
        const box = makeTcBlock('callout', 'tip');
        box.firstElementChild.textContent = 'Запишіть корисну пораду…';
        return box;
      }
      case 'qa': {
        const box = makeTcBlock('toggle');
        box.firstElementChild.textContent = 'Ваше запитання';
        box.lastElementChild.textContent = 'Пояснення або відповідь';
        return box;
      }
      case 'quote': {
        const q = document.createElement('blockquote');
        q.append(el('p', 'Текст цитати'));
        return q;
      }
      default:
        return emptyP();
    }
  }
  function drawSections(message = '') {
    const heads = sectionHeads();
    const prev = destination.value;
    destination.replaceChildren(
      new Option('У кінець документа', 'end'),
      new Option('На початок під назву', 'start'),
    );
    if (cursorBlock && editor.contains(cursorBlock))
      destination.add(new Option('Після поточного блоку', 'cursor'));
    heads.forEach((h, i) => destination.add(new Option('Після розділу «' + label(h) + '»', String(i))));
    if (prev === 'start' || (prev === 'cursor' && editor.contains(cursorBlock))) destination.value = prev;
    list.replaceChildren();
    $('#sectionCount').textContent = $('#orderCount').textContent = heads.length;
    $('#sectionNotice').textContent = message;
    if (!heads.length) {
      list.textContent = 'Додайте перший розділ або застосуйте стиль H2 до заголовка.';
      return;
    }
    heads.forEach((h, i) => {
      const row = document.createElement('div');
      row.className = 'section-row';
      const nodes = sectionNodes(h),
        next = nodes.at(-1).nextElementSibling;
      const action = (key, ic, title, disabled = false) =>
        '<button class="tb" data-section-action="' +
        key +
        '" title="' +
        title +
        '" aria-label="' +
        title +
        '" ' +
        (disabled ? 'disabled' : '') +
        '>' +
        icon(ic) +
        '</button>';
      row.innerHTML =
        '<span class="section-index">' +
        (i + 1) +
        '</span><button class="section-jump" data-section-action="jump"></button><div class="section-actions">' +
        action(
          'up',
          'arrowUp',
          'Підняти розділ',
          !i || sectionNodes(heads[i - 1]).at(-1).nextElementSibling !== h,
        ) +
        action('down', 'down', 'Опустити розділ', !next || next.tagName !== 'H2') +
        action('rename', 'edit', 'Перейменувати') +
        action('copy', 'duplicate', 'Дублювати') +
        action('remove', 'trash', 'Видалити розділ') +
        '</div>';
      $('.section-jump', row).textContent = label(h);
      row.onclick = (e) => {
        const b = e.target.closest('[data-section-action]');
        if (!b || !canEdit(h)) return;
        const op = b.dataset.sectionAction;
        if (op === 'jump') {
          panel.close();
          caretEnd(h);
          h.scrollIntoView({ block: 'center' });
          return;
        }
        if (op === 'rename' || op === 'remove') {
          if ($('.section-confirm', row)) return;
          $$('.section-confirm', list).forEach((x) => x.remove());
          const form = document.createElement('form');
          form.className = 'section-confirm';
          const remove = op === 'remove';
          form.innerHTML =
            (remove
              ? '<span>Видалити розділ разом з усім вмістом?</span>'
              : '<input class="layout-input" aria-label="Нова назва" required>') +
            '<button type="button" class="btn btn-outline">Скасувати</button><button type="submit" class="btn btn-primary">' +
            (remove ? 'Видалити' : 'Зберегти') +
            '</button>';
          form.classList.toggle('is-danger', remove);
          row.append(form);
          $('button', form).onclick = () => {
            form.remove();
            b.focus();
          };
          form.onkeydown = (event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              $('button', form).click();
            }
          };
          const input = $('input', form);
          if (input) {
            input.value = label(h);
            input.focus();
            input.select();
          }
          form.onsubmit = (event) => {
            event.preventDefault();
            if (!canEdit(h) || (!remove && !input.value.trim())) return;
            if (!remove && label(h) === input.value.trim()) {
              form.remove();
              return;
            }
            mutate(() => {
              if (remove) nodes.forEach((n) => n.remove());
              else h.textContent = input.value.trim();
            });
            drawSections(remove ? 'Видалено. Можна скасувати стрілкою вгорі.' : 'Назву змінено');
          };
          form.scrollIntoView({ block: 'nearest' });
          return;
        }
        let selected = h;
        mutate(() => {
          if (op === 'up') heads[i - 1].before(...nodes);
          if (op === 'down')
            sectionNodes(next)
              .at(-1)
              .after(...nodes);
          if (op === 'copy') {
            const copies = nodes.map((n) => n.cloneNode(true));
            selected = copies[0];
            selected.append(' (копія)');
            nodes.at(-1).after(...copies);
          }
        });
        drawSections(op === 'copy' ? 'Створено копію' : 'Порядок змінено');
        const active = list.children[sectionHeads().indexOf(selected)];
        active?.classList.add('just-moved');
        active?.scrollIntoView({ block: 'nearest' });
        active?.querySelector('[data-section-action="' + op + '"]')?.focus({ preventScroll: true });
      };
      list.append(row);
    });
  }
  $('#sectionAdd').onclick = () => {
    if (Tabs.readOnly) return;
    const dest = destination.value,
      head = document.createElement('h2'),
      body = sectionContent(kind);
    head.textContent = sectionName.value.trim() || sectionName.placeholder;
    const ok = mutate(() => {
      const first = editor.firstElementChild;
      if (dest === 'start') {
        if (first?.tagName === 'H1') first.after(head, body);
        else editor.prepend(head, body);
      } else if (dest === 'cursor' && editor.contains(cursorBlock)) {
        let after = cursorBlock;
        if (after.dataset.gal)
          while (after.nextElementSibling?.dataset.gal === after.dataset.gal) after = after.nextElementSibling;
        after.after(head, body);
      } else if (dest === 'end') {
        const last = editor.lastElementChild;
        if (last?.tagName === 'P' && isEmptyBlock(last)) last.replaceWith(head, body);
        else editor.append(head, body);
      } else sectionNodes(sectionHeads()[+dest]).at(-1).after(head, body);
      return true;
    });
    if (!ok) return;
    panel.close();
    if (kind === 'table') caretStart(body.rows[1].cells[0]);
    else placeCaretInBlock(body, 'start');
    head.scrollIntoView({ block: 'center' });
    UI.refreshSoon();
  };
  sectionName.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      $('#sectionAdd').click();
    }
  };
  $$('[data-sections]').forEach(
    (button) =>
      (button.onclick = () => {
        if (Tabs.readOnly) {
          toast('Редагування доступне в іншій вкладці');
          return;
        }
        const r = editorRange() || lastRange;
        cursorBlock = UI.selectedFigure ? topLevelOf(UI.selectedFigure) : r ? topLevelOf(r.startContainer) : null;
        UI.hideTransient();
        chooseType('text');
        sectionName.value = '';
        drawSections();
        destination.value = 'end';
        showLayoutPane(panel, 'new');
        open(panel);
      }),
  );
  return {
    quickWidth,
    photoBar,
    editPhoto,
    movePhoto,
    placeHandle,
    reset() {
      endDrag(false);
      draft = null;
      if (photo.open) photo.close();
      if (panel.open) panel.close();
    },
  };
})();
