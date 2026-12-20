'use strict';
const modes = {
  face: ['Радість', 'Подив', 'Сміх', 'Сум', 'Злість', 'Підморгує', 'Спить', 'Страх', 'Задума'],
  pose: ['Вітається', 'Стоїть', 'Біжить', 'Стрибає', 'Вказує', 'Думає', 'Знизує плечима'],
  hair: ['Чубчик', 'Каре', 'Кучері', 'Два пучки', 'Їжачок', 'Довге', 'Без волосся'],
  style: ['Худі', 'Футболка', 'Суперкостюм', 'Сукня', 'Куртка'],
  extra: ['Без аксесуарів', 'Окуляри', 'Навушники', 'Корона', 'Котячі вушка', 'Кепка', 'Маска'],
};
const shades = {
  skin: ['#ffce9e', '#ffdfc4', '#efaf79', '#c27a4f', '#945338', '#653930', '#a3edc5'],
  locks: ['#482638', '#282036', '#d66b39', '#ffbd47', '#7c51bb', '#327ad1', '#e95293'],
  shirt: ['#7552ed', '#159b9f', '#ffb727', '#e74667', '#2275c8', '#f37335', '#37405f'],
  detail: ['#ffcf4b', '#d33d61', '#6dcbee', '#5cda87', '#eae5ff', '#492787', '#253756'],
};
const fieldNames = {
  face: 'Емоція',
  pose: 'Поза',
  hair: 'Зачіска',
  style: 'Одяг',
  extra: 'Аксесуари',
  skin: 'Шкіра',
  locks: 'Волосся',
  shirt: 'Одяг',
  detail: 'Деталі',
};
const avatar = (
  name = 'Мій герой',
  hair = 0,
  extra = 2,
  style = 0,
  skin = 0,
  locks = 0,
  shirt = 0,
  detail = 0,
  face = 0,
  pose = 0,
) => ({
  name,
  hair,
  extra,
  style,
  skin: shades.skin[skin],
  locks: shades.locks[locks],
  shirt: shades.shirt[shirt],
  detail: shades.detail[detail],
  face,
  pose,
});
const presets = [
  avatar('Луна', 3, 0, 4, 2, 4, 1, 0, 5),
  avatar('Макс', 0, 2, 0, 0, 0, 0, 0),
  avatar('Скай', 4, 6, 2, 1, 5, 3, 2, 2, 3),
  avatar('Ріна', 5, 3, 3, 3, 1, 0, 0),
  avatar('Алекс', 2, 1, 1, 4, 1, 2, 1, 1, 6),
  avatar('Марта', 1, 4, 0, 1, 6, 3, 4, 0, 4),
  avatar('Кай', 0, 5, 4, 2, 2, 4, 1, 4, 2),
  avatar('М’ята', 3, 1, 3, 6, 5, 6, 3, 8, 5),
];
// Coordinates are local to the character, so every pose works with every outfit.
function drawAvatar(g, a) {
  const { face, pose, hair, style, extra, skin, locks, shirt, detail } = a,
    ink = '#201932',
    milk = '#fffaf3';
  g.save();
  g.lineJoin = g.lineCap = 'round';
  function shape(p, c, l = 4) {
    if (c) {
      g.fillStyle = c;
      g.fill(p);
    }
    if (l) {
      g.lineWidth = l;
      g.strokeStyle = ink;
      g.stroke(p);
    }
  }
  const path = (d, c, l) => shape(new Path2D(d), c, l);
  function oval(x, y, rx, ry, c, l) {
    let p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    shape(p, c, l);
  }
  function line(d, l, c) {
    g.lineWidth = l;
    g.strokeStyle = c;
    g.stroke(new Path2D(d));
  }
  const tube = (d, w, c) => {
    line(d, w + 7, ink);
    line(d, w, c);
  };
  function grad(color, x = -80, y = -90) {
    let b = g.createLinearGradient(x, y, -x, y + 90);
    b.addColorStop(0, color);
    b.addColorStop(0.6, color);
    let dark =
      '#' +
      color
        .slice(1)
        .match(/../g)
        .map((t) =>
          Math.round(parseInt(t, 16) * 0.72)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('');
    b.addColorStop(1, dark);
    return b;
  }
  const hands = [
    [
      [-53, 57, -53, 86],
      [79, 58, 108, 11],
    ],
    [
      [-51, 62, -49, 88],
      [51, 62, 49, 88],
    ],
    [
      [-76, 58, -92, 34],
      [65, 65, 83, 41],
    ],
    [
      [-85, 22, -110, -17],
      [85, 22, 110, -17],
    ],
    [
      [-53, 58, -31, 71],
      [76, 40, 117, 35],
    ],
    [
      [-47, 64, 12, 61],
      [48, 63, 13, 22],
    ],
    [
      [-72, 64, -100, 32],
      [72, 64, 100, 32],
    ],
  ][pose];
  const feet =
    pose === 2
      ? [
          [-39, 129, -81, 118],
          [43, 101, 74, 143],
        ]
      : pose === 3
        ? [
            [-43, 120, -70, 98],
            [36, 119, 54, 141],
          ]
        : [
            [-20, 125, -23, 150],
            [20, 125, 23, 150],
          ];
  if (style === 2) path('M-32 24Q-86 46-126 127Q-85 116-37 143L32 38Z', detail);
  if (hair === 5) path('M-78 -61Q-88 15 -77 63Q-39 92 74 60Q83 24 77 -63Z', grad(locks));
  for (let i = 0; i < 2; i++) {
    let [x, y, u, v] = feet[i],
      q = i ? 1 : -1;
    tube('M' + q * 17 + ' 88L' + x + ' ' + y + ' ' + u + ' ' + v, 27, '#404060');
    g.save();
    g.translate(u, v);
    g.scale(q, 1);
    g.rotate(pose === 2 ? -0.43 : 0);
    path('M-15 -5H10L28 5Q36 13 25 18H-14Q-19 11-15 -5', detail);
    path('M-16 11H30Q33 18 23 19H-15Z', milk, 2);
    line('M9 0L6 5M16 3L13 7', 3, milk);
    g.restore();
  }
  function arm(i) {
    let [x, y, u, v] = hands[i],
      d = 'M' + (i ? 30 : -30) + ' 35L' + x + ' ' + y + ' ' + u + ' ' + v;
    tube(d, 22, style === 1 ? skin : shirt);
    if (style === 1)
      tube('M' + (i ? 30 : -30) + ' 35L' + (x + (i ? 30 : -30)) / 2 + ' ' + (y + 35) / 2, 25, shirt);
    if (pose === 4 && i) tube('M111 32L136 29', 10, skin);
    if (pose === 0 && i)
      for (let j = -1; j < 2; j++) tube('M108 6L' + (110 + 12 * j) + ' ' + (-14 + 4 * Math.abs(j)), 9, skin);
    oval(u, v, 15, 14, skin, 3);
    oval(u + (i ? -9 : 9), v - 6, 6, 7, skin, 0);
  }
  if (pose !== 5) {
    arm(0);
    arm(1);
  }
  let dress = style === 3;
  path(
    dress ? 'M-31 24Q0 5 31 24L53 98Q5 114-53 98Z' : 'M-29 24Q0 1 30 24L40 90Q2 102-40 90Z',
    grad(shirt, -34, 18),
  );
  if (style === 0) {
    path('M-37 22Q0 58 37 22L34 13H-34Z', detail);
    path('M-18 66H18L26 82H-26Z', '#ffffff32', 2);
    line('M-9 33V51M9 33V46', 4, milk);
  } else if (style === 4) {
    path('M-22 18L0 77 22 18Z', milk, 3);
    line('M0 78V93', 4, ink);
    path('M-26 47H-10V58H-26Z', detail, 2);
  } else {
    path('M-5 33H17L2 51H16L-13 80 -6 59H-17Z', detail, 2);
    line('M-38 86Q0 96 38 86', 7, detail);
  }
  g.save();
  g.translate(0, -52);
  g.rotate([-0.052, 0, 0.13, -0.14, 0, 0.13, 0][pose]);
  if ([1, 2, 3, 5].includes(hair)) oval(0, -7, 88, 82, grad(locks));
  for (let d of [-1, 1]) {
    if (hair === 3) {
      oval(64 * d, -77, 33, 32, grad(locks, -30, -74));
      oval(68 * d, -87, 14, 6, '#ffffff35', 0);
    }
    oval(72 * d, 20, 15, 20, skin);
    oval(74 * d, 20, 6, 10, '#8f332455', 0);
  }
  path('M-74 -14C-76 -98 77 -98 74 -12L72 29Q66 72 0 73Q-68 72-73 30Z', grad(skin));
  if (hair !== 6) {
    let cut = [
      'M-73 12Q-104 -63-43 -76Q0 -102 45 -88L33 -77Q94 -66 73 12L57 -32Q26 -14-6 -20L4 -33Q-65 -5-46 -35Z',
      'M-76 50Q-109 -65-43 -80Q87 -119 79 47L61 30 54 -20H12L7 -34 0 -20H-56L-61 36Z',
      'M-72 -12Q-83 -94 0 -86Q76 -91 75 -9L51 -28H-53Z',
      'M-76 6Q-99 -92 1 -90Q87 -90 76 6L46 -34Q14 -9-18 -19L0 -41Q-23 -19-58 -15Z',
      'M-76 3L-94 -48 -62 -42 -69 -82 -38 -70 -23 -105 2 -79 38 -104 43 -73 81 -84 71 -49 93 -50 74 6 50 -25 28 -18 4 -32 -35 -16 -52 -33Z',
      'M-77 38Q-111 -91 0 -89Q104 -90 76 37Q72 -12 25 -49Q-15 -20-57 -21L-67 18Z',
    ][hair];
    path(cut, grad(locks));
    if (hair === 2) {
      for (let i = -3; i <= 3; i++) oval(i * 22, -47 + Math.abs(i) * 4, 23, 25, locks, 0);
      for (let i = -3; i <= 3; i++) oval(i * 22, -70 + Math.abs(i) * 5, 20, 20, locks, 0);
    }
    line('M-46 -57Q-30 -69-12 -67M-3 -69L4 -70', 6, '#ffffff40');
  }
  if (extra === 6) path('M-69 -4Q-40 -19 0 0Q36 -18 69 -4L57 33Q25 41 0 23Q-33 46-57 30Z', detail, 3);
  for (let d of [-1, 1]) {
    g.save();
    g.scale(d, 1);
    oval(50, 35, 12, 6, '#f2515b59', 0);
    if (face === 2 || face === 6 || (face === 5 && d === 1))
      path(face === 6 ? 'M13 12Q29 28 46 13' : 'M13 19Q30 -4 46 18', null, 5);
    else {
      let wide = face === 1 || face === 7;
      oval(30, 14, wide ? 19 : 17, wide ? 22 : 19, milk, 3);
      let x = face === 8 ? 34 : 28,
        y = face === 8 ? 9 : 16;
      oval(x, y, wide ? 8 : 12, wide ? 13 : 16, ink, 0);
      oval(x, y + 8, 7, 5, '#714e64', 0);
      oval(x - 3 * d, y - 6, 4, 5, milk, 0);
      oval(x + 4 * d, y + 3, 2, 2, milk, 0);
      if (face === 3) oval(42, 34, 4, 7, '#85daf9', 1);
    }
    path(
      face === 4
        ? 'M11 0L46 -11'
        : face === 3 || face === 7
          ? 'M12 -13Q31 -2 47 -4'
          : 'M15 -11Q30 -21 44 -12',
      null,
      4,
    );
    if (extra === 1) oval(31, 14, 25, 25, '#7ad5fa15', 4);
    if (extra === 2) oval(78, 9, 14, 29, detail, 4);
    g.restore();
  }
  if (extra === 1) path('M-6 12Q0 7 6 12', null, 4);
  if (extra === 2) path('M-83 1Q-84 -102 0 -97Q84 -102 83 1', null, 7);
  if (extra === 3) path('M-42 -69L-52 -106 -17 -90 -3 -119 17 -90 50 -107 39 -69Z', '#ffca31');
  if (extra === 4) path('M-75 -42 -62 -114 -18 -79M17 -78 60 -114 72 -44', detail);
  if (extra === 5) {
    path('M-84 -31Q-74 -106 0 -102Q70 -99 80 -34Z', shirt);
    path('M-72 -30Q28 -66 106 -36Q91 -18 27 -24Z', detail);
  }
  if (face === 1 || face === 7) oval(0, 47, face === 7 ? 16 : 10, 12, ink, 2);
  else if ([0, 2, 5].includes(face)) {
    path('M-19 40Q0 45 19 40Q17 61 0 60Q-15 60-19 40', ink, 2);
    oval(0, 54, 10, 4, '#ff7589', 0);
  } else
    path(
      ['', '', '', 'M-15 53Q0 39 15 53', 'M-13 51L11 47', '', 'M-8 47Q0 55 8 47', '', 'M-6 47L9 47'][face],
      null,
      4,
    );
  g.restore();
  if (pose === 5) {
    arm(0);
    arm(1);
  }
  g.restore();
}
