// TextCraft · Edvault — шапка документа: кольоровий банер на початку (видно і в редакторі, і в експорті).
// Файли підключаються звичайними <script> по черзі й мають спільну глобальну область видимості.
'use strict';

/* ═══════════════════════════ ШАПКА ДОКУМЕНТА ═══════════════════════════ */
const HEADER_COLORS = [
  ['#405d78', 'Чорнильний'],
  ['#26736f', 'Бірюзовий'],
  ['#446b52', 'Хвойний'],
  ['#975b31', 'Мідний'],
  ['#a34944', 'Теракотовий'],
  ['#62558a', 'Сливовий'],
  ['#934d69', 'Ягідний'],
  ['#404c60', 'Графітовий'],
];
const HEADER_STYLES = [
  ['solid', 'Заливка'],
  ['soft', 'Світлий'],
  ['paper', 'На папері'],
];
const HEADER_PATTERNS = [
  ['none', 'Без'],
  ['dots', 'Крапки'],
  ['diagonal', 'Лінії'],
  ['grid', 'Сітка'],
];
const HEADER_PRESETS = [
  [
    'practice',
    'Практична робота',
    {
      subtitle: 'Виконайте завдання по черзі й збережіть результат.',
      color: '#405d78',
      style: 'solid',
      pattern: 'grid',
      student: true,
    },
  ],
  [
    'homework',
    'Домашнє завдання',
    {
      subtitle: 'Здайте роботу до наступного уроку.',
      color: '#975b31',
      style: 'soft',
      pattern: 'dots',
      student: true,
    },
  ],
  [
    'guide',
    'Інструкція',
    { subtitle: 'Виконуйте кроки по порядку.', color: '#26736f', style: 'paper', pattern: 'diagonal' },
  ],
  [
    'program',
    'Програма навчання',
    { subtitle: schoolYear, color: '#446b52', style: 'solid', pattern: 'diagonal', size: 'tall', align: 'center' },
  ],
  [
    'lab',
    'Лабораторна робота',
    {
      subtitle: 'Мета, обладнання, хід роботи та висновки',
      color: '#62558a',
      style: 'solid',
      pattern: 'grid',
      student: true,
    },
  ],
  [
    'test',
    'Контрольна робота',
    {
      subtitle: 'Варіант 1 · Час виконання 45 хвилин',
      color: '#a34944',
      style: 'paper',
      pattern: 'none',
      student: true,
    },
  ],
  [
    'lesson',
    'Конспект уроку',
    { subtitle: '', color: '#404c60', style: 'soft', pattern: 'grid', size: 'compact' },
  ],
  ['notice', 'Оголошення', { subtitle: '', color: '#934d69', style: 'solid', pattern: 'dots', align: 'center' }],
];
function schoolYear() {
  const d = new Date(),
    y = d.getFullYear() - (d.getMonth() < 7 ? 1 : 0);
  return 'Навчальний рік ' + y + '/' + (y + 1);
}
// Піктограми є частиною шапки, тому в HTML їм не потрібні зовнішні ресурси.
const HEADER_ART = {
  practice: '<path d="M13 5H5v14h14v-8M10 11l9-9 3 3-9 9-4 1zM16 5l3 3"/>',
  homework: '<path d="M2 11l10-8 10 8M5 9v11h14V9M10 20v-7h4v7"/>',
  guide: '<path d="M3 6l2 2 3-4M12 6h9M3 13l2 2 3-4M12 13h9M12 20h9M4 20h2"/>',
  program: '<path d="M2 8l10-5 10 5-10 5zM2 8v7M6 10v6c4 4 8 4 12 0v-6"/>',
  lab: '<path d="M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/><circle cx="11" cy="17.5" r=".6" fill="currentColor"/>',
  test: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 13l2 2 4-5"/>',
  lesson: '<path d="M12 6Q7 3 2 5v14q5-2 10 0 5-2 10 0V5q-5-2-10 1v13"/>',
  notice: '<path d="M4 9h5l11-5v15L9 14H4a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2ZM9 9v5M5 14l2 6h3l-2-6"/>',
};
function headerArt(id) {
  return (
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    HEADER_ART[id] +
    '</svg>'
  );
}
function headerColor(value) {
  if (/^#[a-f0-9]{3}$/i.test(value))
    return (
      '#' +
      [...value.slice(1)]
        .map((x) => x + x)
        .join('')
        .toLowerCase()
    );
  return /^#[a-f0-9]{6}$/i.test(value) ? value.toLowerCase() : '#405d78';
}
function lightBackground(hex) {
  const lum = hex
    .slice(1)
    .match(/../g)
    .reduce((sum, c, i) => {
      const v = parseInt(c, 16) / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);
  return lum > 0.18;
}
function headerMarkup(h, title, extra, editable) {
  const preset = HEADER_PRESETS.find(([id]) => id === h.preset)?.[0];
  const color = headerColor(h.color);
  const style = HEADER_STYLES.some(([id]) => id === h.style) ? h.style : 'solid';
  const pattern = HEADER_PATTERNS.some(([id]) => id === h.pattern) ? h.pattern : 'none';
  const classes = ['doc-header', 'style-' + style, 'pattern-' + pattern];
  if (['compact', 'tall'].includes(h.size)) classes.push('size-' + h.size);
  if (h.align === 'center') classes.push('align-center');
  if (lightBackground(color)) classes.push('light-ink-bg');
  const logoSize = ['small', 'large'].includes(h.logoSize) ? h.logoSize : 'normal';
  const field = (tag, key, cls, text, ph) => {
    const value = esc(text);
    if (!editable)
      return text
        ? '<' +
            tag +
            ' class="' +
            cls +
            '"' +
            (key === 'title' ? ' id="doc-title"' : '') +
            '>' +
            value +
            '</' +
            tag +
            '>'
        : '';
    return (
      '<' +
      tag +
      ' class="' +
      cls +
      (text ? '' : ' is-empty') +
      '" data-hf="' +
      key +
      '" data-ph="' +
      ph +
      '" contenteditable="' +
      (Tabs.readOnly ? 'false' : 'plaintext-only') +
      '" spellcheck="true" role="textbox" aria-label="' +
      ph +
      '">' +
      value +
      '</' +
      tag +
      '>'
    );
  };
  const art = h.logo
    ? '<img class="doc-header-logo" src="' + esc(h.logo) + '" alt="">'
    : preset
      ? '<div class="doc-emblem" aria-hidden="true">' + headerArt(preset) + '</div>'
      : '';
  return (
    '<div class="' +
    classes.join(' ') +
    '" style="--hc:' +
    color +
    '" data-logo-size="' +
    logoSize +
    '"' +
    (preset ? ' data-preset="' + preset + '"' : '') +
    '>' +
    art +
    '<div class="doc-header-bg">' +
    field('div', 'tag', 'doc-header-tag', h.tag, 'Мітка') +
    field('h1', 'title', 'doc-header-title', title, 'Заголовок') +
    field('p', 'subtitle', 'doc-header-subtitle', h.subtitle, 'Підзаголовок') +
    '</div>' +
    (extra || '') +
    '</div>' +
    (h.student ? studentLine() : '')
  );
}
// рядок для учня під шапкою: на роздруківці учень вписує ім’я, клас і дату
function studentLine() {
  return '<div class="doc-student" aria-label="Поля для учня"><span class="ds-f ds-name">Прізвище та ім’я<i></i></span><span class="ds-f">Клас<i></i></span><span class="ds-f">Дата<i></i></span></div>';
}
function headerFallback() {
  return $('#docTitle').value.trim() || autoLabel(false) || 'Без назви';
}
function headerTitle(h) {
  return String(h.title || '').trim() || headerFallback();
}
function renderHeader() {
  Studio.updateStarter();
  const slot = $('#docHeaderSlot');
  const h = state.header || defaultHeader();
  if (!h.enabled) {
    slot.innerHTML = '';
    Toc.schedule();
    return;
  }
  slot.innerHTML = headerMarkup(
    h,
    headerTitle(h),
    '<button type="button" class="doc-header-edit" aria-label="Оформлення шапки" data-tip="Оформлення шапки" data-hdr-act="style">' +
      icon('edit') +
      '</button>',
    true,
  );
  Toc.schedule();
}
/* ── правка шапки просто на сторінці ── */
const hdrSlot = $('#docHeaderSlot');
hdrSlot.addEventListener('click', (e) => {
  if (Tabs.readOnly) return;
  if (e.target.closest('[data-hdr-act="style"]')) {
    openHeaderModal();
    return;
  }
  if (e.target.closest('[data-hf]')) return;
  // клік по тлу шапки — курсор у заголовок
  const t = hdrSlot.querySelector('[data-hf="title"]');
  if (t && e.target.closest('.doc-header')) placeCaretEnd(t);
});
function placeCaretEnd(el) {
  el.focus();
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  setSel(r);
}
hdrSlot.addEventListener('input', (e) => {
  const f = e.target.closest('[data-hf]');
  if (Tabs.readOnly || !f || !state.header) return;
  const v = f.textContent.replace(/\s+/g, ' ');
  state.header[f.dataset.hf] = v.trim();
  f.classList.toggle('is-empty', !v.trim());
  state.version++;
  markDirty();
  updateDocTitle();
  Toc.schedule();
});
hdrSlot.addEventListener('keydown', (e) => {
  const f = e.target.closest('[data-hf]');
  if (!f) return;
  e.stopPropagation();
  if (e.key === 'Enter') {
    e.preventDefault();
    const order = ['tag', 'title', 'subtitle'],
      next = hdrSlot.querySelector('[data-hf="' + order[order.indexOf(f.dataset.hf) + 1] + '"]');
    if (next) {
      next.classList.remove('is-empty');
      placeCaretEnd(next);
    } else {
      f.blur();
      placeCaretInBlock(editor.firstElementChild, 'start');
    }
  } else if (e.key === 'Escape') {
    e.preventDefault();
    f.blur();
  }
});
hdrSlot.addEventListener('paste', (e) => {
  if (Tabs.readOnly || !e.target.closest('[data-hf]')) return;
  e.preventDefault();
  const t = (e.clipboardData.getData('text/plain') || '').replace(/\s+/g, ' ');
  document.execCommand('insertText', false, t);
});
hdrSlot.addEventListener('focusout', (e) => {
  const f = e.target.closest && e.target.closest('[data-hf]');
  if (!f) return;
  // порожній заголовок знову показує назву документа
  if (!f.textContent.trim()) {
    if (f.dataset.hf === 'title') f.textContent = headerTitle(state.header);
    f.classList.toggle('is-empty', !f.textContent.trim());
  }
});

// перший заголовок документа, якщо він збігається з назвою в шапці (щоб не було двох однакових заголовків)
function duplicateH1(title) {
  const first = editor.firstElementChild;
  if (!first || first.tagName !== 'H1') return null;
  const norm = (t) =>
    String(t || '')
      .replace(ZW, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  return norm(first.textContent) && norm(first.textContent) === norm(title) ? first : null;
}

// Вікно працює з чернеткою. Поки його відкрито, документ не змінюється.
const headerDialog = $('#headerModal');
let hdrDraft = null,
  headerDoc = null,
  logoRevision = 0;
const hdrFields = { hdrTag: 'tag', hdrTitle: 'title', hdrSubtitle: 'subtitle' };
const hdrControls = [
  ['hdrStyle', 'style', HEADER_STYLES],
  ['hdrPatterns', 'pattern', HEADER_PATTERNS],
  [
    'hdrSize',
    'size',
    [
      ['compact', 'Низька'],
      ['normal', 'Звичайна'],
      ['tall', 'Висока'],
    ],
  ],
  [
    'hdrAlign',
    'align',
    [
      ['left', 'Ліворуч'],
      ['center', 'По центру'],
    ],
  ],
  [
    'hdrLogoSize',
    'logoSize',
    [
      ['small', 'Малий'],
      ['normal', 'Середній'],
      ['large', 'Великий'],
    ],
  ],
];
const hdrChoiceKeys = ['color', ...hdrControls.map(([, key]) => key)];
function initHeaderControls() {
  $('#hdrPresets').innerHTML = HEADER_PRESETS.map(
    ([id, name, v]) =>
      '<button type="button" class="hdr-preset" data-preset="' +
      id +
      '"><span class="hdr-art style-' +
      v.style +
      ' pattern-' +
      v.pattern +
      '" style="--hc:' +
      v.color +
      '">' +
      headerArt(id) +
      '<i></i></span><span>' +
      esc(name) +
      '</span></button>',
  ).join('');
  $('#hdrColors').innerHTML =
    HEADER_COLORS.map(
      ([value, name]) =>
        '<button type="button" aria-label="' +
        name +
        '" title="' +
        name +
        '" data-color="' +
        value +
        '" style="--chip:' +
        value +
        '">' +
        icon('check') +
        '</button>',
    ).join('') +
    '<label class="hdr-custom" title="Свій колір"><input type="color" id="hdrCustom" aria-label="Свій колір">' +
    icon('plus') +
    '</label>';
  for (const [id, key, values] of hdrControls) {
    $('#' + id).innerHTML = values
      .map(([v, label]) => {
        const symbol =
          key === 'align'
            ? icon(v === 'center' ? 'alignCenter' : 'alignLeft')
            : key === 'pattern' || key === 'style'
              ? '<i aria-hidden="true"></i>'
              : '';
        return (
          '<button type="button" data-' +
          (key === 'logoSize' ? 'logo-size' : key) +
          '="' +
          v +
          '" aria-label="' +
          label +
          '" title="' +
          label +
          '">' +
          symbol +
          '<span>' +
          label +
          '</span></button>'
        );
      })
      .join('');
  }
}
initHeaderControls();

function applyPreset(id) {
  const p = HEADER_PRESETS.find((x) => x[0] === id);
  if (!p || !hdrDraft) return;
  const v = p[2];
  Object.assign(hdrDraft, {
    preset: id,
    tag: p[1],
    subtitle: typeof v.subtitle === 'function' ? v.subtitle() : v.subtitle,
    color: v.color,
    style: v.style,
    pattern: v.pattern,
    size: v.size || 'normal',
    align: v.align || 'left',
    student: !!v.student,
  });
  renderHdrModal();
  $('#hdrPreview').scrollTop = 0;
}

// На вузьких екранах повертаємося зі зразка до тих самих налаштувань.
const hdrBody = $('.hdr-body', headerDialog);
const hdrJump = $('#hdrJump');
let hdrReturn = 0;
function previewInView() {
  return $('#hdrPreview').getBoundingClientRect().bottom > hdrBody.getBoundingClientRect().top + 36;
}
function updateHdrJump() {
  const label = previewInView() ? 'До полів' : 'Зразок';
  if (hdrJump.textContent !== label) hdrJump.textContent = label;
}
hdrBody.addEventListener('scroll', updateHdrJump);
hdrJump.onclick = () => {
  if (previewInView()) {
    hdrBody.scrollTop = hdrReturn || $('.hdr-side', headerDialog).offsetHeight;
    hdrReturn = 0;
  } else {
    hdrReturn = hdrBody.scrollTop;
    hdrBody.scrollTop = $('#hdrPreview').scrollTop = 0;
  }
};
function openHeaderModal(preset) {
  if (Tabs.readOnly || headerDialog.open) return;
  UI.hideTransient();
  Tip.hide();
  headerDoc = state.docId;
  hdrDraft = Object.assign(defaultHeader(), state.header || {}, { enabled: true });
  hdrDraft.color = headerColor(hdrDraft.color);
  for (const [, key, values] of hdrControls)
    if (!values.some(([v]) => v === hdrDraft[key])) hdrDraft[key] = defaultHeader()[key];
  const had = state.header?.enabled;
  $('#hdrTitle').placeholder = headerFallback();
  $('#hdrRemove').hidden = !had;
  $('#hdrApply').textContent = had ? 'Зберегти' : 'Додати шапку';
  $('#hdrApply').disabled = false;
  $('#hdrDup').checked = true;
  $('#hdrNotice').textContent = '';
  if (HEADER_PRESETS.some(([id]) => id === preset)) applyPreset(preset);
  else renderHdrModal();
  hdrReturn = 0;
  headerDialog.showModal();
  headerDialog.classList.add('open');
  for (const el of $$('.hdr-body,.hdr-fields,.hdr-side,#hdrPreview', headerDialog)) el.scrollTop = 0;
  updateHdrJump();
}
function closeHeaderModal() {
  if (!headerDialog.open) return;
  headerDialog.close();
  $('#hdrLogoZone').classList.remove('drag');
  headerDialog.classList.remove('open');
  hdrDraft = null;
  headerDoc = null;
  logoRevision++;
  $('#hdrPreview').replaceChildren();
  $('#hdrLogoZone').replaceChildren();
}
headerDialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeHeaderModal();
});
for (const b of $$('[data-dismiss]', headerDialog)) b.onclick = closeHeaderModal;
headerDialog.addEventListener('click', (e) => {
  if (e.target !== headerDialog) return;
  const box = headerDialog.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    closeHeaderModal();
});
function renderHdrPreview() {
  const d = hdrDraft;
  const title = headerTitle(d);
  $('#hdrPreview').innerHTML = headerMarkup(d, title);
  if (headerDialog.open && hdrJump.offsetWidth) updateHdrJump();
  $('#hdrDupWrap').hidden = !duplicateH1(title);
}
function updateHdrChoices() {
  const d = hdrDraft;
  headerDialog.style.setProperty('--sample', d.color);
  for (const b of $$('button[data-preset],button[data-color],.hdr-choices button', headerDialog)) {
    const key = b.dataset.preset ? 'preset' : hdrChoiceKeys.find((k) => k in b.dataset);
    const on = d[key] === b.dataset[key];
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }
  const custom = $('#hdrCustom');
  if (custom.value !== d.color) custom.value = d.color;
  custom.parentElement.classList.toggle('on', !HEADER_COLORS.some(([v]) => v === d.color));
}
function renderLogo() {
  const d = hdrDraft;
  $('#hdrLogoZone').innerHTML = d.logo
    ? '<img src="' + esc(d.logo) + '" alt=""><span><b>Замінити логотип</b>Зображення замінює піктограму</span>'
    : icon('upload') + '<span><b>Додати логотип</b>Виберіть або перетягніть зображення</span>';
  $('#hdrLogoRemove').hidden = $('#hdrLogoSize').hidden = !d.logo;
}
function renderHdrModal() {
  for (const [id, k] of Object.entries(hdrFields)) $('#' + id).value = hdrDraft[k];
  $('#hdrStudent').checked = hdrDraft.student;
  updateHdrChoices();
  renderLogo();
  renderHdrPreview();
}
headerDialog.addEventListener('input', (e) => {
  if (!hdrDraft) return;
  const input = e.target;
  if (input.id === 'hdrCustom') {
    hdrDraft.color = input.value;
    updateHdrChoices();
  } else if (input.id === 'hdrStudent') hdrDraft.student = input.checked;
  else if (Object.hasOwn(hdrFields, input.id))
    hdrDraft[hdrFields[input.id]] = input.value.replace(/\s+/g, ' ').trim();
  else return;
  renderHdrPreview();
});
headerDialog.addEventListener('click', (e) => {
  if (!hdrDraft) return;
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.preset) {
    applyPreset(b.dataset.preset);
    return;
  }
  if (b.id === 'hdrLogoRemove') {
    logoRevision++;
    hdrDraft.logo = '';
    $('#hdrApply').disabled = false;
    $('#hdrNotice').textContent = '';
    renderLogo();
    renderHdrPreview();
    $('#hdrLogoZone').focus();
    return;
  }
  if (b.id === 'hdrLogoZone') {
    $('#logoInput').click();
    return;
  }
  for (const key of hdrChoiceKeys) {
    if (b.dataset[key] === undefined) continue;
    hdrDraft[key] = b.dataset[key];
    updateHdrChoices();
    renderHdrPreview();
    return;
  }
});
async function setHdrLogo(file) {
  if (!hdrDraft || Tabs.readOnly || !file) return;
  const revision = ++logoRevision;
  $('#hdrApply').disabled = true;
  $('#hdrNotice').textContent = 'Завантаження…';
  const data = file.type.startsWith('image/') ? await readImageFile(file, 640).catch(() => null) : null;
  if (revision !== logoRevision || !hdrDraft) return;
  $('#hdrApply').disabled = false;
  $('#hdrNotice').textContent = data ? '' : 'Не вдалося прочитати зображення. Виберіть інший файл.';
  if (data) {
    hdrDraft.logo = data;
    renderLogo();
    renderHdrPreview();
  }
}
const logoZone = $('#hdrLogoZone');
logoZone.ondragover = (e) => {
  e.preventDefault();
  e.stopPropagation();
  logoZone.classList.add('drag');
};
logoZone.ondragleave = () => logoZone.classList.remove('drag');
logoZone.ondrop = (e) => {
  e.preventDefault();
  e.stopPropagation();
  logoZone.classList.remove('drag');
  setHdrLogo(e.dataTransfer.files[0]);
};
$('#logoInput').onchange = (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  setHdrLogo(f);
};

function applyHeader(h) {
  state.header = { ...h };
  renderHeader();
  state.version++;
  markDirty();
  updateDocTitle();
}
$('#hdrApply').onclick = () => {
  if (!hdrDraft || Tabs.readOnly || headerDoc !== state.docId) return;
  const was = state.header?.enabled;
  const dup = $('#hdrDup').checked ? duplicateH1(headerTitle(hdrDraft)) : null;
  if (dup && !hdrDraft.title) hdrDraft.title = dup.textContent.replace(ZW, '').trim();
  const updated = hdrDraft;
  closeHeaderModal();
  applyHeader(updated);
  if (dup)
    mutate(() => {
      dup.remove();
      if (!editor.firstElementChild) editor.appendChild(emptyP());
      placeCaretInBlock(editor.firstElementChild, 'start');
    });
  if (!was) scrollArea.scrollTo({ top: 0, behavior: 'smooth' });
};
$('#hdrRemove').onclick = () => {
  if (!hdrDraft || Tabs.readOnly || headerDoc !== state.docId) return;
  const prev = state.header,
    doc = state.docId;
  closeHeaderModal();
  applyHeader({ ...prev, enabled: false });
  toast('Шапку прибрано', '', {
    action: 'Повернути',
    onAction: () => {
      if (doc === state.docId && !Tabs.readOnly && !state.header.enabled) applyHeader(prev);
    },
  });
};
headerDialog.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.isComposing && e.target.matches('#hdrTag,#hdrTitle,#hdrSubtitle')) {
    e.preventDefault();
    $('#hdrApply').click();
  }
});
