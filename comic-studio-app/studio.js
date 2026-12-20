'use strict';
let draft,
  editing = false,
  reading = 0;
function studio(kind, edit = false) {
  editing = edit;
  let hero = kind === 'person';
  draft = hero
    ? edit
      ? copy(O().look)
      : avatar('Новий герой', 3, 0, 4, 2, 0, 0, 0)
    : edit
      ? copy(F().bg)
      : makeBg();
  let settings = '';
  if (hero) {
    settings +=
      '<label class="nameBox">Ім’я<input id="heroName" value="' +
      esc(draft.name) +
      '" maxlength="28"></label>';
    settings +=
      '<div class="pairs">' +
      ['face', 'pose', 'hair', 'style', 'extra']
        .map((k) => options(k, fieldNames[k], modes[k], draft[k]))
        .join('') +
      '</div>';
    for (let [key, palette] of Object.entries(shades))
      settings +=
        '<div class="dress"><b>' +
        fieldNames[key] +
        '</b>' +
        palette
          .map(
            (c, i) =>
              '<button aria-label="' +
              fieldNames[key] +
              ', відтінок ' +
              (i + 1) +
              '" style="--c:' +
              c +
              '" data-shade="' +
              key +
              '" data-value="' +
              c +
              '"></button>',
          )
          .join('') +
        '<input type="color" aria-label="Власний колір" data-key="' +
        key +
        '" value="' +
        draft[key] +
        '"></div>';
  } else {
    settings +=
      options('pattern', 'Візерунок', patterns, draft.pattern) +
      picker('start', 'Зверху', draft.start) +
      picker('end', 'Знизу', draft.end);
  }
  showModal(
    hero ? 'Конструктор персонажа' : 'Мій фон',
    '<div class="maker"><div><canvas id="sample" width="600" height="' +
      (hero ? 690 : 420) +
      '"></canvas>' +
      primary('shuffle', 'Випадковий вигляд', 'fx', 'border') +
      '</div><div class="settings">' +
      settings +
      '</div></div><div class="actions">' +
      (editing ? primary('newCopy', 'У бібліотеку', 'clone', 'border') : '') +
      primary('apply', editing ? 'Застосувати' : hero ? 'Додати героя' : 'Додати фон', 'tick') +
      '</div>',
    'builder',
  );
  for (let e of $$('.maker input,.maker select'))
    e.oninput = () => {
      draft[e.dataset.key || 'name'] = e.tagName === 'SELECT' ? +e.value : e.value;
      sample();
    };
  sample();
}
function sample() {
  let c = $('#sample');
  if (!c) return;
  if (draft.name !== undefined) thumb(c, person(draft), '#f1eeff');
  else backdrop(c.getContext('2d'), { bg: draft }, c.width, c.height);
  $$('.dress button').forEach((b) =>
    b.classList.toggle('active', draft[b.dataset.shade] === b.dataset.value),
  );
}
function shade(key, value) {
  draft[key] = value;
  $('.maker [data-key="' + key + '"]').value = value;
  sample();
}
function shuffle() {
  let rand = (n) => Math.floor(Math.random() * n);
  if (draft.name !== undefined) {
    for (let k in modes) shade(k, rand(modes[k].length));
    for (let k in shades) shade(k, shades[k][rand(shades[k].length)]);
  } else for (let [k, v] of Object.entries(palettes[rand(palettes.length)])) shade(k, v);
}
function finishStudio(addOnly) {
  let hero = draft.name !== undefined;
  if (hero) draft.name = draft.name.trim() || 'Мій герой';
  if (!editing && hero && F().parts.length >= MAX_PARTS) return msg('У кадрі забагато елементів.');
  let list = hero ? book.people : book.backgrounds;
  if ((!editing || addOnly) && list.length >= 100) return msg('У бібліотеці вже 100 власних варіантів.');
  save();
  if (!editing || addOnly) list.unshift(copy(draft));
  if (!addOnly) {
    if (hero) {
      if (editing) O().look = copy(draft);
      else {
        let o = person(draft);
        o.size = Math.round(Math.min(o.size, rects()[frame][3] * 0.8));
        sel = F().parts.push(o) - 1;
      }
    } else {
      F().bg = copy(draft);
      sel = -1;
    }
  }
  modal.close();
  mark = false;
  tab = hero ? 'heroes' : 'scenes';
  category = '';
  library();
  sheet();
  refresh();
  msg(addOnly ? 'Копію додано в бібліотеку' : editing ? 'Зміни застосовано' : 'Додано до кадру й бібліотеки');
}
function pageManager() {
  showModal(
    'Сторінки коміксу',
    '<div class="mini">' +
      book.pages
        .map(
          (p, i) =>
            '<button data-page="' +
            i +
            '" class="' +
            (idx === i ? 'on' : '') +
            '"><canvas width="330" height="253"></canvas>Сторінка ' +
            (i + 1) +
            '</button>',
        )
        .join('') +
      '</div><div class="actions pagesActions">' +
      btn('backPage', 'left', 'Перемістити ліворуч', idx === 0 ? 'disabled' : '') +
      btn('forwardPage', 'right', 'Перемістити праворуч', idx === book.pages.length - 1 ? 'disabled' : '') +
      btn('deletePage', 'delete', 'Видалити сторінку', book.pages.length === 1 ? 'disabled' : '') +
      primary('duplicate', 'Копія', 'clone', 'border') +
      primary('newPage', 'Додати') +
      '</div>',
    'manager',
  );
  $$('.mini canvas').forEach((c, i) => paint(c, false, book.pages[i]));
  $('.mini .on').scrollIntoView({ block: 'nearest' });
}
function preview(i = idx) {
  reading = clamp(i, 0, book.pages.length - 1);
  showModal(
    title(),
    '<canvas id="clean" width="2000" height="1536"></canvas><div class="actions">' +
      btn('readPrev', 'left', 'Попередня сторінка', reading === 0 ? 'disabled' : '') +
      '<span>' +
      (reading + 1) +
      ' з ' +
      book.pages.length +
      '</span>' +
      btn('readNext', 'right', 'Наступна сторінка', reading === book.pages.length - 1 ? 'disabled' : '') +
      '</div>',
    'reader',
  );
  paint($('#clean'), false, book.pages[reading]);
}
function fileMenu() {
  showModal(
    'Файл',
    '<div class="menu">' +
      primary('start', 'Новий комікс', 'plus', 'border') +
      primary('load', 'Відкрити .edcomic', 'folder', 'border') +
      primary('save', 'Зберегти проєкт .edcomic', 'down', 'border') +
      primary('pages', 'Переглянути сторінки', 'book', 'border') +
      primary('help', 'Як створити комікс', 'speech', 'border') +
      primary(
        'theme',
        document.documentElement.dataset.theme === 'dark' ? 'Світла тема' : 'Темна тема',
        'eye',
        'border',
      ) +
      '<p class="subtle">' +
      esc($('#saved').textContent) +
      ' · Щоб перенести роботу на інший пристрій, збережіть файл проєкту.</p></div>',
  );
}
function downloadMenu() {
  showModal(
    'Завантажити',
    '<div class="menu">' +
      primary('pdf', 'Увесь комікс у PDF', 'book', 'border') +
      primary('png', 'Сторінка ' + (idx + 1) + ' у PNG', 'scenes', 'border') +
      primary('save', 'Проєкт .edcomic', 'folder', 'border') +
      '<p class="subtle">Файл .edcomic містить усі сторінки, ваші зображення та героїв. Його можна відкрити для подальшого редагування.</p></div>',
  );
}
function help() {
  showModal(
    'Як створити комікс',
    '<ol class="guide"><li>Виберіть кадр на аркуші. У «Кадрах» можна змінити макет, товщину ліній і колір паперу.</li><li>Додайте фон. Кнопка зі стрілкою завантажує власне фото.</li><li>Виберіть героя або створіть свого. Перетягніть героя в кадрі. За кутик рамки можна змінити розмір.</li><li>Натисніть на репліку, щоб переписати її. На телефоні панель змін відкриється внизу.</li><li>Плюс біля номера сторінки додає наступну. Натисніть номер для копіювання та зміни порядку.</li><li>У меню «Файл» збережіть проєкт для наступного уроку.</li></ol>',
  );
}
