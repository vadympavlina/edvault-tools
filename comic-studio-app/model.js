'use strict';
const copy = (o) => JSON.parse(JSON.stringify(o)),
  MAX_PAGES = 40,
  MAX_PARTS = 60;
const layouts = [
  [
    'Класика',
    [
      [20, 20, 960, 340],
      [20, 374, 440, 374],
      [474, 374, 506, 374],
    ],
  ],
  ['Обкладинка', [[20, 20, 960, 728]]],
  [
    'Діалог',
    [
      [20, 20, 473, 728],
      [507, 20, 473, 728],
    ],
  ],
  [
    'Дві сцени',
    [
      [20, 20, 960, 357],
      [20, 391, 960, 357],
    ],
  ],
  [
    'Динаміка',
    [
      [20, 20, 586, 728, 1],
      [394, 20, 586, 728, -1],
    ],
  ],
  [
    'Триптих',
    [
      [20, 20, 310, 728],
      [344, 20, 312, 728],
      [670, 20, 310, 728],
    ],
  ],
  [
    'Фінал',
    [
      [20, 20, 473, 340],
      [507, 20, 473, 340],
      [20, 374, 960, 374],
    ],
  ],
  [
    'Портрет',
    [
      [20, 20, 548, 728],
      [582, 20, 398, 357],
      [582, 391, 398, 357],
    ],
  ],
  [
    'Квартет',
    [
      [20, 20, 473, 357],
      [507, 20, 473, 357],
      [20, 391, 473, 357],
      [507, 391, 473, 357],
    ],
  ],
  [
    'Погоня',
    [
      [20, 20, 586, 345, 1],
      [394, 20, 586, 345, -1],
      [20, 379, 410, 369],
      [444, 379, 536, 369],
    ],
  ],
  [
    'П’ять сцен',
    [
      [20, 20, 310, 315],
      [344, 20, 312, 315],
      [670, 20, 310, 315],
      [20, 349, 473, 399],
      [507, 349, 473, 399],
    ],
  ],
  [
    'Шість сцен',
    Array.from({ length: 6 }, (_, i) => [20 + (i % 3) * 325, 20 + Math.floor(i / 3) * 371, 310, 357]),
  ],
];
const inks = ['#ffffff', '#ffdf58', '#ffafb9', '#a5ecff', '#aef0ca', '#cfbaff'],
  colors = ['Білий', 'Жовтий', 'Рожевий', 'Блакитний', 'М’ятний', 'Бузковий'];
const actor = (n, x = 0.5, y = 0.55, size = 254, kind = 'hero') => ({ kind, n, x, y, size, flip: false });
const person = (look) => ({ kind: 'person', look: copy(look), size: 260, x: 0.5, y: 0.54, flip: false });
const talk = (text, x = 0.5, y = 0.34, size = 269, kind = 'speech', color = 0, tail = -1) => ({
  kind,
  text,
  x,
  y,
  size,
  color,
  tail,
});
const sticker = (n, x = 0.5, y = 0.5, size = 135) => ({ kind: 'sticker', n, x, y, size });
const empty = () => ({ bg: null, parts: [] });
function blank(layout = 0) {
  return {
    layout,
    border: 5,
    ink: '#17162c',
    paper: '#ffffff',
    round: 0,
    frames: layouts[layout][1].map(empty),
  };
}
function example() {
  let first = blank();
  first.frames = [
    {
      bg: 0,
      parts: [
        actor(0, 0.275, 0.526, 309),
        talk('Опівночі…', 0.101, 0.098, 174, 'caption', 1),
        talk('Біпе, куди\nзник Місяць?', 0.648, 0.343, 365),
      ],
    },
    {
      bg: 1,
      parts: [
        actor(1, 0.347, 0.624, 268),
        talk('БІП!', 0.788, 0.716, 142, 'fx', 1),
        talk('Чую якесь\nхропіння!', 0.655, 0.209, 276),
      ],
    },
    {
      bg: 2,
      parts: [
        actor(2, 0.687, 0.61, 260),
        actor(3, 0.19, 0.745, 176),
        talk('Хр-р-р…', 0.775, 0.147, 156, 'sound', 0),
        talk('Тс-с-с…\nВін спить!', 0.29, 0.212, 249, 'speech', 0, 0),
      ],
    },
  ];
  let next = blank(6);
  next.frames = [
    { bg: 15, parts: [actor(1, 0.26, 0.62, 219), talk('Як же тепер\nбез світла?', 0.666, 0.233, 274)] },
    {
      bg: 14,
      parts: [actor(3, 0.32, 0.617, 244), talk('Маю ідею!', 0.688, 0.235, 242), sticker(3, 0.78, 0.64, 115)],
    },
    {
      bg: 0,
      parts: [
        actor(4, 0.151, 0.606, 253),
        actor(5, 0.8, 0.473, 279),
        sticker(0, 0.635, 0.62, 154),
        sticker(0, 0.917, 0.22, 98),
        talk('Запалимо\nще більше зірок!', 0.414, 0.37, 350),
      ],
    },
  ];
  return { pages: [first, next], people: [], backgrounds: [] };
}
let book = example(),
  idx = 0,
  frame = 0,
  sel = 2,
  tab = 'heroes',
  category = '',
  zoom = 1,
  mark = false,
  historyList = [],
  future = [],
  drag = null,
  clipboard = null;
const P = () => book.pages[idx],
  F = () => P().frames[frame],
  O = () => F().parts[sel],
  rects = (p = P()) => layouts[p.layout][1];
const isText = (o) => 'text' in o,
  byKind = (o) =>
    isText(o)
      ? o.text.replaceAll('\n', ' ') || 'Без тексту'
      : o.kind === 'person'
        ? o.look.name
        : o.kind === 'sticker'
          ? marks[o.n]
          : picture(o).name;
const snapshot = () => JSON.stringify({ book, idx, frame, sel });
function save(s = snapshot()) {
  if (historyList.at(-1) !== s) {
    historyList.push(s);
    if (historyList.length > 55) historyList.shift();
  }
  future = [];
  sync();
  dirty();
}
function restore(src, dst) {
  if (!src.length) return;
  dst.push(snapshot());
  ({ book, idx, frame, sel } = JSON.parse(src.pop()));
  mark = false;
  dirty();
  library();
  refresh();
}
function gotoPage(i) {
  idx = clamp(i, 0, book.pages.length - 1);
  frame = 0;
  sel = -1;
  mark = false;
  setZoom(1);
  sheet();
  refresh();
  if (tab === 'panels') library();
}
function pageAction(k) {
  let pages = book.pages;
  if ((k === 'newPage' || k === 'duplicate') && pages.length >= MAX_PAGES)
    return msg('В одному коміксі може бути до ' + MAX_PAGES + ' сторінок.');
  if (k === 'deletePage' && pages.length === 1) return;
  let j = idx + (k === 'backPage' ? -1 : 1);
  if (['backPage', 'forwardPage'].includes(k) && (j < 0 || j >= pages.length)) return;
  save();
  if (k === 'newPage' || k === 'duplicate') {
    let p = copy(P());
    if (k === 'newPage') p.frames = rects().map(empty);
    pages.splice(j, 0, p);
  } else if (k === 'deletePage') {
    pages.splice(idx, 1);
    j = idx;
  } else [pages[idx], pages[j]] = [pages[j], pages[idx]];
  gotoPage(j);
  if (k === 'newPage') {
    chooseTab('panels');
    msg('Оберіть макет нової сторінки');
  } else if (modal.open) pageManager();
}
function bound(o, i = frame) {
  let [, , w, h, cut] = rects()[i],
    [a, b] = dims(o),
    u = Math.min(0.46, (a * 0.245) / w),
    v = Math.min(0.46, (b * 0.245) / h);
  o.y = clamp(o.y, v, 1 - v);
  let slope = (226 * o.y) / w;
  o.x = clamp(
    o.x,
    cut === -1 ? Math.max(u, 226 / w - slope + 0.02) : u,
    cut === 1 ? Math.min(1 - u, 0.98 - slope) : 1 - u,
  );
}
function layout(i) {
  let p = P(),
    before = rects(),
    after = layouts[i][1];
  if (i === p.layout) return;
  save();
  p.layout = i;
  // Keep unused frames intact so a shorter layout never deletes artwork.
  after.forEach((r, j) => {
    let f = (p.frames[j] ??= empty()),
      old = before[j] || f.previous || r;
    f.parts.forEach((o) => {
      // Keep a reference size so returning to the initial layout restores the scale.
      if (!o.base) o.base = [o.size, Math.min(old[2], old[3])];
      o.size = clamp(Math.round((o.base[0] * Math.min(r[2], r[3])) / o.base[1]), 32, 1150);
      bound(o, j);
    });
    delete f.previous;
  });
  before.forEach((r, j) => {
    if (j >= after.length) p.frames[j].previous = r;
  });
  frame = Math.min(frame, after.length - 1);
  sel = -1;
  mark = false;
  sheet();
  refresh();
  library();
}
function put(o) {
  if (F().parts.length >= MAX_PARTS) return msg('У цьому кадрі вже 60 елементів.');
  save();
  delete o.base;
  let [, , w, h] = rects()[frame],
    [a, b] = dims(o);
  o.size = Math.max(32, Math.round(o.size * Math.min(1, (w * 0.87) / a, (h * 0.86) / b)));
  bound(o);
  sel = F().parts.push(o) - 1;
  mark = true;
  sheet();
  refresh();
  props.scrollTop = 0;
}
function setBg(bg) {
  save();
  Object.assign(F(), { bg, scale: 1, tilt: 0.5 });
  delete F().pan;
  sel = -1;
  mark = false;
  sheet();
  refresh();
}
function editPart(k) {
  let o = O(),
    a = F().parts;
  if (!o) return;
  if (k === 'clone') {
    let q = copy(o);
    q.x += 0.064;
    q.y += 0.067;
    return put(q);
  }
  save();
  if (k === 'delete') {
    a.splice(sel, 1);
    sel = -1;
  }
  if (k === 'flip') o.flip = !o.flip;
  if (k === 'raise' || k === 'lower') {
    let j = clamp(sel + (k === 'raise' ? 1 : -1), 0, a.length - 1);
    [a[j], a[sel]] = [a[sel], a[j]];
    sel = j;
  }
  mark = sel >= 0;
  refresh();
}
