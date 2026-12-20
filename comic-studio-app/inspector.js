'use strict';
function bgName(f) {
  return f.bg === null
    ? 'Білий'
    : Number.isInteger(f.bg)
      ? places[f.bg].name
      : f.bg.photo != null
        ? photos[f.bg.photo].name
        : patterns[f.bg.pattern];
}
function variantList(elements, key) {
  return (
    '<div class="swap">' +
    elements
      .map(
        (n, i) =>
          '<button data-' +
          key +
          '="' +
          n +
          '" aria-label="' +
          (key === 'variant' ? cast[n].pose || ['Вітається', 'Дивується', 'Біжить'][i] : modes[key][n]) +
          '" class="' +
          (n === (key === 'variant' ? O().n : O().look[key]) ? 'on' : '') +
          '"><canvas width="128" height="128"></canvas></button>',
      )
      .join('') +
    '</div>'
  );
}
function inspector() {
  const o = O(),
    p = P(),
    f = F(),
    words = o && isText(o);
  let title = o ? (words ? types[forms.indexOf(o.kind)] : byKind(o)) : 'Кадр ' + (frame + 1);
  let html =
    '<div class="bar"><h2>' +
    ico(
      o
        ? words
          ? 'speech'
          : o.kind === 'sticker'
            ? 'fx'
            : o.kind === 'prop'
              ? 'things'
              : 'heroes'
        : 'panels',
    ) +
    esc(title) +
    '</h2>' +
    closeBtn() +
    '</div>';
  if (!o) {
    html +=
      '<div class="field">Фон</div><div class="create">' +
      primary('background', 'Змінити фон', 'scenes', 'border') +
      btn('addScene', 'up', 'Власне зображення') +
      '</div>';
    if (Number.isInteger(f.bg) || f.bg?.photo != null)
      html +=
        field('scale', 'Масштаб фону', f.scale ?? 1, 1, 3, 0.05) +
        field('pan', 'По горизонталі', f.pan ?? places[f.bg]?.focus ?? 0.5, 0, 1, 0.01) +
        field('tilt', 'По вертикалі', f.tilt ?? 0.5, 0, 1, 0.01);
    if (f.bg?.pattern != null) html += primary('design', 'Оформити фон', 'pen', 'border');
    html +=
      '<hr><h3>Рамки сторінки</h3>' +
      field('border', 'Товщина', p.border, 0, 12) +
      field('round', 'Заокруглення', p.round, 0, 100) +
      picker('ink', 'Контур', p.ink) +
      picker('paper', 'Папір', p.paper);
    if (clipboard) html += primary('paste', 'Вставити копію', 'clone', 'border');
  } else {
    if (words)
      html +=
        '<label class="field">Текст<textarea id="words" rows="2" maxlength="160" spellcheck="false">' +
        esc(o.text) +
        '</textarea></label>';
    if (o.kind === 'person') {
      html +=
        '<div class="field">Емоція</div>' +
        variantList(
          modes.face.map((_, i) => i),
          'face',
        ) +
        options('pose', 'Поза', modes.pose, o.look.pose) +
        primary('editHero', 'Змінити вигляд', 'pen', 'border');
    }
    if (o.kind === 'hero' && cast[o.n].variants.length > 1)
      html += '<div class="field">Поза й емоція</div>' + variantList(cast[o.n].variants, 'variant');
    html += field('size', 'Розмір', o.size, 32, Math.max(680, o.size));
    if (words) {
      html +=
        '<div class="field">Колір</div><div class="colors">' +
        inks
          .map(
            (c, i) =>
              '<button class="' +
              (c === (o.fill || inks[o.color]) ? 'chosen' : '') +
              '" data-color="' +
              i +
              '" style="--c:' +
              c +
              '" aria-label="' +
              colors[i] +
              '"></button>',
          )
          .join('') +
        '</div>';
      if (['speech', 'think'].includes(o.kind))
        html +=
          '<div class="field">Напрямок хвостика</div><div class="seg">' +
          ['Ліворуч', 'Вниз', 'Праворуч']
            .map(
              (t, i) =>
                '<button data-tail="' +
                (i - 1) +
                '" class="' +
                (o.tail === i - 1 ? 'on' : '') +
                '">' +
                t +
                '</button>',
            )
            .join('') +
          '</div>';
      html +=
        options('kind', 'Форма', types, forms.indexOf(o.kind)) +
        options('font', 'Шрифт', ['Комікс', 'Курсив', 'Звичайний'], o.font ?? 0);
      html +=
        '<details><summary>Колір і регістр</summary>' +
        picker('fill', 'Заливка', o.fill || inks[o.color]) +
        picker('ink', 'Чорнило', o.ink || '#151427') +
        '<label class="row">Як у тексті<input type="checkbox" data-key="lower" ' +
        (o.lower ? 'checked' : '') +
        '></label></details>';
    } else html += primary('flip', 'Віддзеркалити', 'flip', 'border');
    html +=
      '<div class="acts">' +
      btn('clone', 'clone', 'Дублювати') +
      btn('raise', 'raise', 'На шар вище', sel === f.parts.length - 1 ? 'disabled' : '') +
      btn('lower', 'lower', 'На шар нижче', sel === 0 ? 'disabled' : '') +
      btn('delete', 'delete', 'Видалити') +
      '</div>';
    html +=
      '<details><summary>Поворот і прозорість</summary>' +
      field('angle', 'Поворот', o.angle || 0, -180, 180) +
      field('opacity', 'Непрозорість', o.opacity ?? 1, 0.1, 1, 0.05) +
      '</details>';
  }
  html +=
    '<hr><div class="bar"><h3>Шари кадру</h3><small>Кадр ' +
    (frame + 1) +
    '</small></div><div class="layers">';
  for (let i = f.parts.length - 1; i >= -1; i--) {
    let a = f.parts[i],
      tag =
        a && isText(a)
          ? '<i>' + ico(['speech', 'think'].includes(a.kind) ? 'speech' : 'fx') + '</i>'
          : '<canvas width="96" height="96"></canvas>';
    html +=
      '<button data-layer="' +
      i +
      '" class="layer ' +
      (i === sel ? 'on' : '') +
      '">' +
      tag +
      '<span>' +
      esc(a ? byKind(a) : bgName(f)) +
      '</span>' +
      (i === sel ? ico('tick') : '') +
      '</button>';
  }
  html += '</div>';
  if (o)
    html +=
      '<div class="transfer">' +
      primary('copy', 'Копіювати в інший кадр', 'clone', 'border') +
      (clipboard ? primary('paste', 'Вставити', 'plus', 'border') : '') +
      '</div>';
  props.innerHTML = html;
  $$('.layer canvas').forEach((c) => {
    let a = f.parts[c.parentNode.dataset.layer];
    if (a) thumb(c, a);
    else backdrop(c.getContext('2d'), f, c.width, c.height);
  });
  $$('.swap canvas').forEach((c) => {
    let d = c.parentNode.dataset;
    c.parentNode.title = c.parentNode.ariaLabel || c.parentNode.getAttribute('aria-label');
    let t = copy(o);
    if (d.variant) t.n = +d.variant;
    else t.look.face = +d.face;
    thumb(c, t, tints[+d.face % 6 || 0]);
  });
  for (let e of $$('#props [data-key],#words')) {
    let started = false;
    e.onchange = e.onblur = () => (started = false);
    e.oninput = () => {
      if (!started) {
        save();
        started = true;
      }
      let k = e.dataset.key;
      if (!k) {
        o.text = e.value;
        $('.layer.on span').textContent = byKind(o);
      } else {
        let v = e.type === 'color' ? e.value : e.type === 'checkbox' ? e.checked : +e.value;
        let obj = o ? (k === 'pose' ? o.look : o) : ['pan', 'tilt', 'scale'].includes(k) ? f : p;
        if (k === 'kind') v = forms[v];
        obj[k] = v;
        if (k === 'size') {
          delete o.base;
          bound(o);
        }
        if (e.type === 'range') e.closest('label').querySelector('output').textContent = v;
        if (['kind', 'pose'].includes(k)) inspector();
      }
      mark = false;
      paint();
    };
  }
}
function quickChange(d) {
  let o = O();
  if (!o) return;
  save();
  if (d.color !== undefined) {
    o.color = +d.color;
    delete o.fill;
  }
  if (d.tail !== undefined) o.tail = +d.tail;
  if (d.variant !== undefined) o.n = +d.variant;
  if (d.face !== undefined) o.look.face = +d.face;
  mark = false;
  refresh();
}
