'use strict';
// The first twelve ids are stored in older .edcomic files. Append new sheets
// in order and sort only the presentation, never the items array.
const propSheets = [
  {
    key: 'school',
    group: 'Школа',
    sprites: [
      ['Блокнот', 'записник зошит щоденник книжка', [29, 55, 281, 254]],
      ['Олівець', 'жовтий олівець малювання', [357, 42, 243, 267]],
      ['Олівці', 'кольорові стаканчик фарби', [679, 23, 212, 288]],
      ['Гумка', 'ластик стирачка', [950, 60, 275, 224]],
      ['Ножиці', 'вирізання', [37, 342, 269, 269]],
      ['Косинець', 'лінійка трикутник геометрія', [327, 350, 278, 249]],
      ['Калькулятор', 'рахунок математика', [638, 346, 277, 272]],
      ['Глобус', 'земля географія світ', [974, 318, 239, 306]],
      ['Мікроскоп', 'наука біологія лабораторія', [53, 631, 221, 300]],
      ['Пробірки', 'хімія дослід лабораторія колби', [326, 669, 278, 236]],
      ['Дошка', 'крейда урок клас шкільна', [627, 670, 306, 225]],
      ['Дзвоник', 'дзвінок урок дзвін', [966, 641, 248, 290]],
      ['Підручники', 'книжки книги бібліотека', [21, 969, 290, 262]],
      ['Будильник', 'годинник час', [351, 946, 232, 286]],
      ['Пенал', 'канцелярія олівці', [626, 955, 297, 274]],
      ['Парта', 'стіл стілець клас', [945, 957, 287, 282]],
    ],
  },
  {
    key: 'food',
    group: 'Їжа',
    sprites: [
      ['Яблуко', 'фрукт', [35, 22, 245, 276]],
      ['Банани', 'банан фрукти', [331, 29, 280, 268]],
      ['Кавун', 'ягода фрукти', [643, 39, 278, 256]],
      ['Полуниця', 'ягода фрукти', [990, 20, 238, 280]],
      ['Бургер', 'гамбургер сендвіч їжа', [13, 347, 289, 255]],
      ['Піца', 'шматок сир', [337, 334, 273, 282]],
      ['Рамен', 'локшина суп', [646, 325, 271, 287]],
      ['Суші', 'риба лосось рис', [952, 374, 289, 209]],
      ['Печиво', 'солодощі шоколад', [21, 661, 270, 245]],
      ['Пончик', 'солодощі донат пампух', [332, 663, 279, 241]],
      ['Морозиво', 'ріжок десерт', [688, 634, 185, 297]],
      ['Круасан', 'випічка сніданок', [958, 674, 284, 225]],
      ['Чай', 'горнятко чашка кава напій', [18, 952, 274, 282]],
      ['Лимонад', 'лимон склянка напій', [347, 951, 217, 286]],
      ['Молоко', 'пляшка напій', [711, 954, 145, 285]],
      ['Сік', 'апельсин напій', [996, 946, 200, 294]],
    ],
  },
  {
    key: 'tech',
    group: 'Техніка',
    sprites: [
      ['Смартфон', 'телефон мобільний гаджет', [56, 38, 218, 272]],
      ['Навушники', 'звук музика гарнітура', [337, 33, 255, 275]],
      ['Фотоапарат', 'фотокамера камера фото', [638, 47, 289, 253]],
      ['Геймпад', 'джойстик ігри пульт контролер', [953, 69, 283, 225]],
      ['Планшет', 'екран малювання', [37, 347, 240, 268]],
      ['Комп’ютер', 'монітор пк клавіатура мишка', [326, 368, 290, 235]],
      ['Телевізор', 'телебачення тв кіно', [646, 332, 275, 284]],
      ['Магнітола', 'радіо музика звук колонка', [947, 360, 292, 246]],
      ['Дрон', 'квадрокоптер політ', [7, 685, 305, 217]],
      ['VR-окуляри', 'віртуальна реальність шолом вр', [326, 660, 291, 246]],
      ['Смартгодинник', 'годинник час', [657, 651, 245, 275]],
      ['Принтер', 'друк папір', [953, 660, 281, 252]],
      ['Рація', 'радіо зв’язок', [73, 948, 156, 288]],
      ['Ліхтарик', 'світло ліхтар', [322, 979, 282, 233]],
      ['Телефон', 'диск дзвінок ретро', [630, 983, 293, 229]],
      ['Антена', 'супутникова тарілка зв’язок', [986, 950, 241, 285]],
    ],
  },
  {
    key: 'home',
    group: 'Дім',
    sprites: [
      ['Крісло', 'меблі плед', [36, 45, 260, 255]],
      ['Диван', 'меблі софа подушки', [323, 74, 296, 200]],
      ['Столик', 'меблі стіл кава', [667, 54, 235, 244]],
      ['Стілець', 'меблі крісло', [986, 32, 210, 270]],
      ['Ліжко', 'сон спальня меблі', [20, 370, 288, 236]],
      ['Книжкова шафа', 'книги книжки полиця меблі', [355, 327, 237, 282]],
      ['Комод', 'шафа меблі шухляда', [656, 355, 255, 244]],
      ['Лампа', 'настільна світло', [978, 334, 242, 276]],
      ['Вазон', 'рослина квітка горщик', [37, 636, 247, 295]],
      ['Тюльпани', 'ваза букет квіти', [343, 639, 248, 288]],
      ['Вікно', 'штори', [636, 658, 293, 254]],
      ['Двері', 'вхід вихід', [990, 640, 217, 284]],
      ['Холодильник', 'кухня техніка', [56, 953, 204, 285]],
      ['Чайник', 'чай вода кухня', [354, 964, 235, 270]],
      ['Тостер', 'кухня хліб тост', [644, 966, 270, 271]],
      ['Годинник', 'настінний час', [963, 963, 259, 271]],
    ],
  },
  {
    key: 'nature',
    group: 'Природа',
    sprites: [
      ['Дуб', 'дерево ліс', [19, 29, 296, 271]],
      ['Ялина', 'ялиця ялинка дерево ліс сосна', [353, 20, 239, 284]],
      ['Кущ', 'ягоди зелень рослина', [639, 62, 280, 230]],
      ['Камінь', 'скеля валун', [950, 64, 285, 225]],
      ['Мухомор', 'гриб ліс', [36, 342, 256, 272]],
      ['Соняшник', 'квітка квіти', [337, 327, 252, 289]],
      ['Листок', 'клен листя осінь лист', [641, 342, 290, 270]],
      ['Кактус', 'рослина горщик пустеля', [999, 337, 187, 281]],
      ['Намет', 'похід кемпінг', [10, 676, 303, 227]],
      ['Вогнище', 'багаття вогонь полум’я', [347, 640, 252, 278]],
      ['Вказівник', 'знак стрілки дорога', [645, 637, 256, 284]],
      ['Лавка', 'лавочка парк', [944, 684, 299, 215]],
      ['Сонце', 'небо літо погода', [17, 951, 286, 281]],
      ['Хмара', 'дощ злива погода', [324, 968, 287, 255]],
      ['Веселка', 'райдуга погода', [627, 986, 307, 207]],
      ['Хвиля', 'море океан вода', [950, 974, 289, 240]],
    ],
  },
  {
    key: 'travel',
    group: 'Транспорт',
    sprites: [
      ['Авто', 'машина автомобіль легковик', [23, 84, 283, 203]],
      ['Автобус', 'шкільний школа', [325, 71, 289, 213]],
      ['Пожежна машина', 'пожежники вогонь', [636, 55, 295, 234]],
      ['Швидка', 'лікарня допомога машина', [952, 66, 283, 227]],
      ['Літак', 'політ небо', [13, 388, 298, 169]],
      ['Гелікоптер', 'вертоліт політ', [330, 363, 287, 224]],
      ['Паровоз', 'потяг поїзд залізниця', [639, 347, 290, 254]],
      ['Трамвай', 'рейки місто', [953, 342, 283, 266]],
      ['Вітрильник', 'яхта корабель човен море', [17, 637, 274, 284]],
      ['Субмарина', 'підводний човен море', [325, 653, 290, 244]],
      ['Повітряна куля', 'політ аеростат', [675, 640, 214, 280]],
      ['НЛО', 'літаюча тарілка космос інопланетяни', [941, 683, 300, 180]],
      ['Велосипед', 'вело ровер байк', [14, 975, 299, 245]],
      ['Самокат', 'колеса', [345, 954, 264, 279]],
      ['Мопед', 'скутер мотоцикл', [639, 956, 274, 274]],
      ['Монстр-трак', 'джип машина позашляховик', [935, 965, 314, 256]],
    ],
  },
  {
    key: 'party',
    group: 'Свято',
    sprites: [
      ['Кульки', 'повітряні кулька день народження', [51, 27, 235, 286]],
      ['Подарунок', 'коробка сюрприз бант', [336, 29, 271, 275]],
      ['Торт', 'свічки солодощі день народження', [645, 21, 276, 284]],
      ['Ковпак', 'святковий капелюх', [965, 21, 230, 287]],
      ['Нагорода', 'приз кубок зірка перемога', [55, 331, 213, 291]],
      ['Медаль', 'спорт золото перемога', [364, 324, 217, 298]],
      ['Хлопавка', 'конфеті салют', [648, 329, 272, 279]],
      ['Букет', 'троянди квіти', [948, 328, 286, 293]],
      ['Ліхтар', 'китайський паперовий', [47, 632, 229, 308]],
      ['Гарбуз', 'гелловін хелловін осінь', [322, 645, 288, 278]],
      ['Ялинка', 'різдво новий рік зима', [646, 629, 278, 306]],
      ['Сніговик', 'зима новий рік сніг', [961, 631, 255, 305]],
      ['Попкорн', 'кіно їжа', [30, 948, 257, 283]],
      ['Маски', 'театр карнавал', [319, 964, 292, 249]],
      ['Кінохлопавка', 'кіно фільм режисер', [643, 954, 272, 271]],
      ['Цирк', 'намет шатро', [940, 948, 290, 282]],
    ],
  },
  {
    key: 'hobby',
    group: 'Дозвілля',
    sprites: [
      ['Футбольний м’яч', 'футбол спорт', [32, 34, 254, 259]],
      ['Пінг-понг', 'теніс ракетка спорт', [340, 28, 252, 275]],
      ['Ракетка', 'теніс м’яч спорт', [654, 20, 257, 283]],
      ['Рукавиці', 'бокс спорт', [958, 23, 275, 276]],
      ['Ключка', 'хокей шайба спорт', [25, 329, 260, 282]],
      ['Шолом', 'велосипед спорт', [325, 341, 289, 273]],
      ['Ролики', 'ковзани спорт', [644, 351, 281, 256]],
      ['Пляжний м’яч', 'море пляж спорт', [966, 342, 263, 269]],
      ['Електрогітара', 'музика гітара концерт', [19, 636, 277, 298]],
      ['Синтезатор', 'клавіші піаніно музика', [318, 684, 303, 203]],
      ['Мікрофон', 'пісня спів музика концерт', [681, 647, 201, 276]],
      ['Барабан', 'музика ритм', [952, 660, 277, 248]],
      ['Палітра', 'фарби пензлі малювання', [13, 964, 279, 276]],
      ['Мольберт', 'картина художник малювання', [343, 952, 245, 284]],
      ['Повітряний змій', 'іграшка політ', [678, 954, 223, 284]],
      ['Ведмедик', 'іграшка плюшевий ведмідь', [967, 950, 261, 291]],
    ],
  },
  {
    key: 'adventure',
    group: 'Пригоди',
    sprites: [
      ['Підзорна труба', 'телескоп пірати', [16, 56, 282, 243]],
      ['Компас', 'напрямок мандрівка', [342, 24, 259, 282]],
      ['Гасова лампа', 'ліхтар світло', [685, 20, 198, 287]],
      ['Лупа', 'скло збільшення детектив', [965, 33, 269, 270]],
      ['Корона', 'король принцеса скарб', [15, 345, 289, 251]],
      ['Кристали', 'магія кристал', [353, 327, 236, 284]],
      ['Магічна куля', 'чари магія', [668, 330, 232, 278]],
      ['Перо', 'чорнило лист', [983, 327, 252, 290]],
      ['Сувій', 'лист печатка пергамент', [11, 662, 295, 239]],
      ['Трикутний капелюх', 'пірат пірати', [321, 688, 304, 219]],
      ['Пісковий годинник', 'час пісок', [678, 636, 207, 287]],
      ['Діамант', 'скарб алмаз коштовність', [954, 670, 287, 235]],
      ['Планета', 'космос сатурн кільця', [11, 986, 296, 221]],
      ['Супутник', 'космос зв’язок', [331, 982, 288, 236]],
      ['Скафандр', 'космос шолом космонавт', [638, 955, 275, 279]],
      ['Яйце дракона', 'магія дракон динозавр', [976, 950, 242, 290]],
    ],
  },
];

const originalProps = [
  ['Пригоди', 'скриня золото пірат монети'],
  ['Пригоди', 'замок двері'],
  ['Пригоди', 'мапа скарб острів'],
  ['Пригоди', 'магія еліксир магічне'],
  ['Пригоди', 'книга магія чари'],
  ['Пригоди', 'чарівна паличка магія'],
  ['Пригоди', 'лицар захист'],
  ['Пригоди', 'лицар дерев’яний'],
  ['Школа', 'ранець портфель сумка'],
  ['Дозвілля', 'баскетбол спорт'],
  ['Дозвілля', 'скейтборд спорт'],
  ['Техніка', 'комп’ютер лептоп пк'],
];
originalProps.forEach(([group, aliases], i) => Object.assign(items[i], { group, aliases }));
for (const sheet of propSheets) {
  for (const [name, aliases, src] of sheet.sprites)
    items.push({ name, aliases, src, group: sheet.group, sheet: sheet.key });
}

// Share a request across all thumbnails in a sheet. Failed requests are retryable.
const propLoads = new Map();
function loadProp(n) {
  const item = items[n];
  if (item.img) return Promise.resolve();
  const key = item.sheet;
  if (!propLoads.has(key)) {
    const image = new Image();
    image.src = 'comic-studio-app/art/props/' + key + '.webp';
    const pending = image
      .decode()
      .then(() => {
        for (const a of items) if (a.sheet === key) a.img = image;
      })
      .catch((error) => {
        propLoads.delete(key);
        throw error;
      });
    propLoads.set(key, pending);
  }
  return propLoads.get(key);
}
function prepareProps(b) {
  const ids = new Set();
  for (const p of b.pages)
    for (const f of p.frames) for (const o of f.parts) if (o.kind === 'prop') ids.add(o.n);
  return Promise.all([...ids].map(loadProp));
}
const propStar =
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.5 3 6.1 6.7 1-4.85 4.73 1.15 6.67-6-3.15L6 21l1.15-6.67L2.3 9.6l6.7-1Z"/></svg>';
const propStorage = 'edvault-comic-favorites';
const propFavorites = new Set();
try {
  const ids = JSON.parse(localStorage.getItem(propStorage) || '[]');
  if (Array.isArray(ids)) for (const id of ids) if (Number.isInteger(id) && items[id]) propFavorites.add(id);
} catch {}
let propQuery = '',
  propScroll = 0;
function propEntries() {
  const rows = items.map(({ name, group, aliases }, n) => ({
    name,
    group,
    aliases,
    o: actor(n, 0.5, 0.5, 152, 'prop'),
  }));
  photos.forEach((a, n) => {
    if (a.use === 'thing') rows.push({ name: a.name, group: 'Мої', o: actor(n, 0.5, 0.5, 152, 'photo') });
  });
  return rows;
}
function lookup(s) {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/['’ʼ`-]/g, '')
    .trim();
}
function isFavorite(o) {
  return o.kind === 'prop' && propFavorites.has(o.n);
}
function favoriteButton(b, o) {
  const active = isFavorite(o);
  b.setAttribute('aria-pressed', String(active));
  b.title = (active ? 'Вилучити з обраного — ' : 'Додати в обране — ') + byKind(o);
  b.setAttribute('aria-label', b.title);
}
function toggleFavorite(b, o) {
  if (isFavorite(o)) propFavorites.delete(o.n);
  else propFavorites.add(o.n);
  try {
    localStorage.setItem(propStorage, JSON.stringify([...propFavorites]));
  } catch {
    msg('Обране зберігається тільки до закриття вкладки.');
  }
  favoriteButton(b, o);
  $('#onlyFavorites').title = 'Обране (' + propFavorites.size + ')';
  if (category === 'Обране') renderProps();
}
let propObserver;
function releaseProps() {
  propObserver?.disconnect();
  propObserver = null;
  lib.classList.remove('prop-library');
}
function propLibrary() {
  lib.classList.add('prop-library');
  const groups = ['Обране', 'Мої', ...propSheets.map((s) => s.group)];
  if (!groups.includes(category)) category = '';
  lib.innerHTML =
    '<div class="prop-head"><div class="bar"><h2>Речі <small id="resultCount" aria-live="polite"></small></h2><div>' +
    btn('addThing', 'up', 'Завантажити свою річ') +
    closeBtn() +
    '</div></div>' +
    '<label class="search">' +
    ico('search') +
    '<input type="search" id="search" autocomplete="off" placeholder="Пошук" aria-label="Пошук речей"></label>' +
    '<div class="prop-controls"><select aria-label="Категорія речей" id="group"><option value="">Усі категорії</option>' +
    groups.map((g) => '<option value="' + g + '">' + g + '</option>').join('') +
    '</select>' +
    '<button id="onlyFavorites" aria-label="Обране" title="Обране (' +
    propFavorites.size +
    ')">' +
    propStar +
    '</button></div></div><div id="choices" class="prop-list"></div>';
  const input = $('#search'),
    select = $('#group'),
    favs = $('#onlyFavorites');
  input.value = propQuery;
  const resetView = () => {
    propScroll = 0;
    lib.scrollTop = 0;
    renderProps();
  };
  input.oninput = () => {
    propQuery = input.value;
    resetView();
  };
  select.onchange = () => {
    category = select.value;
    resetView();
  };
  favs.onclick = () => {
    category = category === 'Обране' ? '' : 'Обране';
    resetView();
  };
  renderProps();
  lib.scrollTop = propScroll;
}
function renderProps() {
  propObserver?.disconnect();
  const list = $('#choices'),
    query = lookup(propQuery).split(/\s+/),
    only = category === 'Обране';
  $('#group').value = category;
  $('#onlyFavorites').setAttribute('aria-pressed', String(only));
  const groups = only ? ['Обране'] : category ? [category] : ['Мої', ...propSheets.map((s) => s.group)];
  let count = 0,
    html = '';
  for (const group of groups) {
    let cards = '';
    choices.forEach(({ name, group: g, aliases = '', o }, i) => {
      if (only ? !isFavorite(o) : g !== group) return;
      const haystack = lookup([name, g, aliases].join(' '));
      if (!query.every((part) => haystack.includes(part))) return;
      cards +=
        '<div class="prop-card"><button class="tile" data-add="' +
        i +
        '" title="' +
        esc(name) +
        '" aria-label="' +
        esc(name) +
        '" style="--tile:' +
        tints[count % tints.length] +
        '"><canvas width="1" height="1"></canvas><span>' +
        esc(name) +
        '</span></button>' +
        (o.kind === 'prop' ? '<button class="star" data-star="' + i + '">' + propStar + '</button>' : '') +
        '</div>';
      count++;
    });
    if (cards) html += '<h3>' + group + '</h3><div class="grid">' + cards + '</div>';
  }
  $('#resultCount').textContent = count;
  list.innerHTML =
    html ||
    '<div class="prop-empty"><p class="subtle">' +
      (propQuery.trim()
        ? 'Нічого не знайдено.'
        : only
          ? 'Натисніть зірочку біля речі, щоб зберегти її тут.'
          : 'Завантажте власний малюнок у PNG, JPG або WebP.') +
      '</p><button class="border">Показати всі речі</button></div>';
  if (!count) {
    list.querySelector('button').onclick = () => {
      category = propQuery = '';
      propScroll = 0;
      propLibrary();
    };
    return;
  }
  for (let b of list.querySelectorAll('[data-star]')) {
    const o = choices[b.dataset.star].o;
    favoriteButton(b, o);
    b.onclick = () => toggleFavorite(b, o);
  }
  // Avoid allocating full-size canvases for 150+ off-screen tiles on phones.
  propObserver =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const entry of entries)
              if (entry.isIntersecting) {
                propObserver?.unobserve(entry.target);
                loadTile(entry.target);
              }
          },
          { root: lib, rootMargin: '150px 0px' },
        );
  for (let b of list.querySelectorAll('[data-add]')) {
    if (propObserver) propObserver.observe(b);
    else loadTile(b);
  }
}
async function loadTile(b) {
  if (!b.isConnected) return;
  const { o, name } = choices[b.dataset.add];
  try {
    if (o.kind === 'prop') await loadProp(o.n);
    if (!b.isConnected) return;
    let c = b.querySelector('canvas');
    c.width = c.height = 178;
    thumb(c, o, b.style.getPropertyValue('--tile'));
    b.classList.add('loaded');
    b.classList.remove('failed');
    b.title = name;
    b.draggable = true;
    b.ondragstart = (e) => {
      e.dataTransfer.setData('application/x-edvault-prop', JSON.stringify({ kind: o.kind, n: o.n }));
      e.dataTransfer.effectAllowed = 'copy';
    };
  } catch {
    if (b.isConnected) {
      b.classList.add('failed');
      b.title = 'Повторити завантаження';
    }
  }
}
// For taps, prefer the middle or a free area away from dialogue and characters.
function placeInFrame(o) {
  const [, , w, h] = rects()[frame];
  const [pw, ph] = dims(o),
    factor = Math.min(1, (w * 0.42) / pw, (h * 0.46) / ph);
  o.size = Math.max(32, Math.round(o.size * factor));
  const [a, b] = dims(o);
  const occupied = F().parts.map((part) => ({ part, box: dims(part) }));
  let best = Infinity,
    point = [0.5, 0.5];
  for (let x of [0.5, 0.25, 0.75, 0.12, 0.88])
    for (let y of [0.5, 0.75, 0.25, 0.85, 0.15]) {
      o.x = x;
      o.y = y;
      bound(o);
      const px = o.x * w,
        py = o.y * h;
      let score = (x - 0.5) ** 2 + (y - 0.5) ** 2;
      if (px - a / 2 < 4 || px + a / 2 > w - 4 || py - b / 2 < 4 || py + b / 2 > h - 4) score += 2;
      for (const {
        part,
        box: [cw, ch],
      } of occupied) {
        let dx = Math.max(0, (a + cw) / 2 + 6 - Math.abs(px - part.x * w));
        let dy = Math.max(0, (b + ch) / 2 + 6 - Math.abs(py - part.y * h));
        score += ((dx * dy) / (a * b)) * (isText(part) ? 32 : 8);
      }
      if (score < best) {
        best = score;
        point = [o.x, o.y];
      }
    }
  [o.x, o.y] = point;
}
function addProp(o, point) {
  let q = copy(o);
  if (point) {
    q.x = point[0];
    q.y = point[1];
  } else placeInFrame(q);
  if (!picture(q).img) return msg('Зачекайте, поки річ завантажиться.');
  propScroll = lib.scrollTop;
  put(q);
}
page.ondragover = (e) => {
  if (e.dataTransfer.types.includes('application/x-edvault-prop')) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }
};
page.ondrop = (e) => {
  const raw = e.dataTransfer.getData('application/x-edvault-prop');
  if (!raw || tab !== 'things') return;
  e.preventDefault();
  let ref;
  try {
    ref = JSON.parse(raw);
  } catch {
    return;
  }
  let o = choices.find((v) => v.o?.kind === ref?.kind && v.o.n === ref.n)?.o;
  let dest = hit(e);
  if (!o || !dest) return;
  let [x, y] = getPoint(e),
    [a, b, w, h] = rects()[dest.i];
  frame = dest.i;
  sel = -1;
  addProp(o, [(x - a) / w, (y - b) / h]);
};
