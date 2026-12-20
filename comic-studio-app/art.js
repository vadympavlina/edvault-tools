'use strict';
const packs = {};
for (const key of ['cast', 'crew', 'friends', 'things', 'world', 'scenes', 'town', 'life', 'space']) {
  const img = new Image();
  img.src = 'comic-studio-app/art/' + key + '.webp';
  packs[key] = img;
}
const cast = [],
  places = [],
  items = [],
  tints = ['#fff0e1', '#e1f7fa', '#efe9ff', '#ffebe9', '#e2f6ef', '#e5efff'];
const add = (name, key, src) => ({ name, img: packs[key], src });
const first = [
  [32, 32, 446, 460],
  [586, 60, 367, 370],
  [1048, 40, 453, 437],
  [36, 536, 429, 433],
  [592, 534, 358, 450],
  [1080, 555, 393, 425],
];
first.forEach((box, n) =>
  cast.push({
    ...add(['Марсик', 'Біп', 'Місяць', 'Марсик', 'Пікс', 'Ракета'][n], 'cast', box),
    group: 'Космос',
    variants: n === 0 || n === 3 ? [0, 3] : [n],
  }),
);
const teams = [
  ['Мія', 'Тім', 'Лицар', 'Чарівниця'],
  ['Лиско', 'Кнопа', 'Дракоша', 'Ведмедик'],
];
for (let i = 0; i < 2; i++)
  for (let row = 0; row < 3; row++)
    for (let c = 0; c < 4; c++) {
      const x = c * 362,
        y = [
          [0, 365, 727, 1086],
          [0, 360, 729, 1086],
        ][i],
        v = 6 + 12 * i + c;
      cast.push({
        ...add(teams[i][c], i ? 'friends' : 'crew', [x, y[row], 362, y[row + 1] - y[row]]),
        group: i ? 'Звірята' : 'Пригоди',
        variants: [v, v + 4, v + 8],
      });
    }
const propBounds = [
  [13, 5, 332, 360],
  [390, 0, 319, 360],
  [714, 20, 373, 330],
  [1120, 5, 290, 355],
  [0, 387, 374, 314],
  [385, 355, 320, 358],
  [727, 368, 343, 338],
  [1100, 367, 344, 341],
  [0, 713, 360, 373],
  [370, 733, 338, 345],
  [748, 711, 289, 375],
  [1048, 748, 400, 331],
];
[
  'Скарб',
  'Ключ',
  'Карта',
  'Зілля',
  'Закляття',
  'Паличка',
  'Щит',
  'Меч',
  'Рюкзак',
  'М’яч',
  'Скейт',
  'Ноутбук',
].forEach((name, i) => items.push(add(name, 'things', propBounds[i])));
['Обсерваторія', 'Сигнал', 'Хмари', 'Далека планета'].forEach((name, i) =>
  places.push({
    ...add(name, 'scenes', [0, 350 * i + 3, 1122, 344]),
    group: 'Космос',
    focus: [0.56, 0.5, 0.805, 0.88][i],
  }),
);
[
  'Замок',
  'Чарівний ліс',
  'Острів',
  'Під водою',
  'Зима',
  'Летючі острови',
  'Клас',
  'Парк',
  'Вулиця',
  'Майстерня',
  'На даху',
  'Зореліт',
].forEach((name, i) =>
  places.push({
    ...add(name, i < 6 ? 'world' : 'town', [(i % 2) * 627 + 3, Math.floor((i % 6) / 2) * 418 + 4, 621, 410]),
    group: i < 6 ? 'Казка' : 'Місто',
  }),
);
let photos = [];
function picture(o) {
  return o.kind === 'hero' ? cast[o.n] : o.kind === 'prop' ? items[o.n] : photos[o.n];
}
function crop(g, a, w, h, f) {
  const [x, y, sw, sh] = a.src,
    s = Math.max(w / sw, h / sh) * (f.scale ?? 1),
    cw = w / s,
    ch = h / s;
  g.drawImage(
    a.img,
    x + (sw - cw) * (f.pan ?? a.focus ?? 0.5),
    y + (sh - ch) * (f.tilt ?? 0.5),
    cw,
    ch,
    0,
    0,
    w,
    h,
  );
}
const patterns = ['Градієнт', 'Промені', 'Півтони', 'Смужки', 'Зорі', 'Сітка'];
const makeBg = (start = '#7152ed', end = '#f99de2', pattern = 1) => ({ start, end, pattern });
const palettes = [
  makeBg('#91e2ff', '#ffd4f2', 0),
  makeBg('#ffe169', '#ff7846'),
  makeBg('#86f4d9', '#46acff', 2),
  makeBg('#610bd0', '#df78ff', 3),
  makeBg('#111653', '#4e4896', 4),
  makeBg('#fff4b9', '#ffdbe2', 5),
];
function backdrop(g, f, w, h) {
  const b = f.bg;
  if (b === null) {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    return;
  }
  if (Number.isInteger(b)) return crop(g, places[b], w, h, f);
  if ('photo' in b) return crop(g, photos[b.photo], w, h, f);
  let grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, b.start);
  grad.addColorStop(1, b.end);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.save();
  g.fillStyle = '#ffffff55';
  g.strokeStyle = '#fff8';
  let step = Math.max(w, h) / 26;
  if (b.pattern === 1) {
    g.translate(w * 0.5, h * 0.51);
    for (let i = 0; i < 24; i++) {
      g.rotate(Math.PI / 12);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w + h, 0);
      g.lineTo(w + h, (w + h) * 0.12);
      g.fill();
    }
  }
  if (b.pattern === 2 || b.pattern === 4) {
    for (let x = 0, i = 0; x < w + step; x += step, i++)
      for (let y = 0, j = 0; y < h + step; y += step, j++) {
        let r = Math.sin(i * 37 + j * 18.37) * 0.5 + 0.5;
        g.beginPath();
        if (b.pattern === 2)
          g.arc(x, y + ((i % 2) * step) / 2, ((y / h) * 0.37 + 0.04) * step, 0, Math.PI * 2);
        else if (r > 0.74) {
          let cx = x + step * r,
            cy = y + step * (Math.sin(i * 2 + j) * 0.42),
            s = step * (r - 0.71) * 1.3;
          g.moveTo(cx, cy - s);
          g.quadraticCurveTo(cx, cy, cx + s, cy);
          g.quadraticCurveTo(cx, cy, cx, cy + s);
          g.quadraticCurveTo(cx, cy, cx - s, cy);
          g.quadraticCurveTo(cx, cy, cx, cy - s);
        }
        g.fill();
      }
  }
  if (b.pattern === 3)
    for (let x = -h; x < w; x += step) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + h, h);
      g.lineWidth = step * 0.4;
      g.stroke();
    }
  if (b.pattern === 5)
    for (let i = 0; i <= 26; i++) {
      g.fillRect(i * step, 0, 2, h);
      g.fillRect(0, i * step, w, 2);
    }
  g.restore();
}

// Append-only indices keep saved comics compatible as the library grows.
const spacePoses = [
  [0, ['Шукає', 'Радіє', 'Вітається', 'Плаче', 'Летить', 'Спить']],
  [1, ['Вказує', 'Дивується', 'Сумує', 'Радіє', 'Спить']],
  [4, ['Вітається', 'Дивується', 'Сміється', 'Біжить', 'Думає']],
];
spacePoses.forEach(([n, names], row) => {
  let group = cast[n];
  let variants = group.variants;
  for (let x = 0; x < 4; x++) {
    variants.push(cast.length);
    cast.push({
      ...add(group.name, 'space', [x * 362, [0, 357, 716][row], 362, [357, 359, 370][row]]),
      group: 'Космос',
      variants,
    });
  }
  variants.forEach((id, i) => Object.assign(cast[id], { variants, pose: names[i] }));
});
['Лабораторія', 'Бібліотека', 'Скейтпарк', 'Стадіон', 'Намет біля озера', 'Вулкан'].forEach((name, i) =>
  places.push({
    ...add(name, 'life', [(i % 2) * 627 + 3, Math.floor(i / 2) * 418 + 4, 621, 410]),
    group: 'Відкриття',
  }),
);
