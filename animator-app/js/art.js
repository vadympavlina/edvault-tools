// Векторні декорації та герої. Мініатюри і кадри малюємо за тими самими контурами.
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function pens(g) {
  function path(d, color, stroke, width = 4) {
    const p = new Path2D(d);
    if (color) {
      g.fillStyle = color;
      g.fill(p);
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineJoin = g.lineCap = 'round';
      g.lineWidth = width;
      g.stroke(p);
    }
  }
  function dot(x, y, r, c, ry = r) {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  function grad(a, b, y = 0, h = 200) {
    const v = g.createLinearGradient(0, y, 0, y + h);
    v.addColorStop(0, a);
    v.addColorStop(1, b);
    return v;
  }
  function at(x, y, k, paint, angle = 0) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(k, k);
    paint();
    g.restore();
  }
  const ink = '#292342',
    white = '#fff9ee';
  function face(x, y, k = 1) {
    at(x, y, k, () => {
      for (const i of [-1, 1]) {
        dot(24 * i, 0, 5, ink, 7);
        dot(24 * i + 1, -2, 1.7, 'white');
        dot(33 * i, 11, 7, '#ff8e88', 4);
      }
      path('M-7 9Q0 18 7 9', null, ink, 3);
    });
  }
  return { path, dot, grad, at, face, ink, white };
}
export const characters = {
  fox: 'Лисеня',
  whale: 'Китеня',
  bunny: 'Зайчик',
  bee: 'Бджілка',
  ghost: 'Привидик',
  chick: 'Курча',
};
export const props = {
  rocket: 'Ракета',
  balloon: 'Повітряна куля',
  ball: 'М’яч',
  sun: 'Сонце',
  star: 'Зірка',
  cloud: 'Хмаринка',
};
export function art(id) {
  const c = canvas(640, 640),
    g = c.getContext('2d');
  g.scale(3.2, 3.2);
  const { path: p, dot: d, grad, at, face, ink, white } = pens(g);
  const orange = grad('#ffb532', '#ef5527', 20, 134);
  if (id === 'fox') {
    p('M86 148Q62 109 44 115Q17 118 7 88C-5 163 36 194 86 168Z', orange);
    p('M7 88Q15 112 35 115L24 123L36 129L24 137L11 144Q2 121 7 88', white);
    d(112, 144, 45, '#df4826', 36);
    for (const x of [88, 139]) d(x, 176, 15, ink, 11);
    d(114, 141, 40, orange, 37);
    d(116, 151, 23, white, 24);
    p('M77 141L59 151M149 139L162 149', null, '#e65728', 15);
    p('M55 74Q39 -9 64 13L99 38Q118 32 136 39L171 13Q193 0 176 76L193 100Q177 137 115 134Q53 134 36 100Z', orange);
    p('M60 56L58 25L85 44ZM146 45L174 25L169 57Z', '#783345');
    p('M36 100Q79 81 115 108Q151 80 193 100Q179 135 115 134Q54 135 36 100', white);
    face(115, 85, 1.37);
    p('M105 99Q115 93 125 99Q116 114 105 99', ink);
    p('M97 112Q107 121 115 107Q123 120 134 111', null, ink, 3);
  } else if (id === 'whale') {
    p(
      'M44 113Q11 114 6 81Q27 73 39 90Q39 67 65 62Q76 91 50 111C97 110 64 51 138 53C214 56 221 164 134 168Q63 171 44 113',
      grad('#61ebff', '#3e59d0', 56, 105),
    );
    p('M66 139Q132 159 192 125Q183 169 123 168Q88 166 66 139', white);
    p('M111 135Q87 164 77 137Q75 120 105 119', '#447be4');
    face(147, 106, 0.94);
    p('M126 43C91 23 115 8 122 28L130 42C129 -2 163 9 143 29L134 42', '#60eaff');
  } else if (id === 'bunny') {
    for (const x of [69, 131]) {
      d(x, 60, 24, '#c0bbef', 55);
      d(x, 57, 15, '#ffacbe', 40);
      d(x, 174, 21, '#c0bbef', 13);
    }
    d(100, 137, 47, '#ada4ea', 44);
    d(100, 143, 26, white, 31);
    d(100, 95, 74, grad('#fffaff', '#d8d3ff', 50, 80), 52);
    face(100, 95, 1.25);
    d(100, 102, 6, '#f07c9c', 4);
    p('M64 139Q99 158 136 139L130 157Q96 171 70 157', '#39b6ac');
  } else if (id === 'bee') {
    d(69, 71, 30, '#85e7ff', 43);
    d(111, 62, 27, '#cbfaff', 46);
    p('M34 106L5 121L34 128', ink);
    d(97, 115, 75, ink, 53);
    for (const x of [70, 111]) d(x, 115, 14, '#ffc128', 49);
    d(139, 111, 52, '#ffcd40');
    face(145, 110);
  } else if (id === 'ghost') {
    p(
      'M20 164Q21 97 34 65C54 -8 164 -7 174 80L188 168Q170 192 151 168Q130 197 105 167Q83 199 61 166Q28 192 20 164',
      grad('#ffdaff', '#907aff'),
    );
    face(108, 94, 1.6);
    d(68, 54, 10, '#ffffffaf');
  } else if (id === 'chick') {
    for (const x of [74, 128]) d(x, 173, 19, '#ff7732', 10);
    p('M115 52Q144 3 97 32Q59 -4 80 52', '#ff9f1e');
    d(100, 106, 76, grad('#fff480', '#ffad22', 65, 110), 70);
    face(104, 94, 1.38);
    d(104, 110, 17, '#ff812c', 9);
    d(37, 123, 23, '#ffa726', 26);
  } else if (id === 'rocket') {
    at(
      100,
      100,
      1,
      () => {
        p('M-14 47Q-34 68 0 104Q33 67 14 47', '#ff893e');
        d(0, 69, 8, '#ffe65a', 18);
        p('M-27 -7Q-76 17 -60 72L0 33L61 72Q75 16 28 -7', '#e9415a');
        p('M-31 54Q-62 -43 0 -101Q62 -43 31 54', grad('#fff', '#a2dcff', -65, 130));
        p('M-29 -59Q-20 -85 0 -101Q20 -85 29 -59', '#ff5d52');
        d(0, -15, 26, '#374594');
        d(0, -15, 19, '#49cfff');
        d(-6, -22, 6, '#fafbff');
        p('M-30 54H30', null, '#3e3d84', 12);
      },
      0.68,
    );
  } else if (id === 'balloon') {
    p('M70 126L85 178H115L130 126', null, ink, 4);
    p('M79 163H121L117 190H83', '#ac5536');
    d(100, 79, 73, '#fe665b', 70);
    d(100, 79, 47, '#ffdf71', 70);
    d(100, 79, 21, '#fa634a', 70);
  } else if (id === 'cloud') {
    d(94, 90, 54, '#d2efff');
    d(52, 112, 44, white);
    d(151, 113, 42, white);
    d(99, 122, 65, white, 35);
    face(102, 113);
  } else if (id === 'sun') {
    for (let i = 0; i < 12; i++) at(100, 100, 1, () => d(0, -84, 7, '#ff9d25', 13), (Math.PI * i) / 6);
    d(100, 100, 66, grad('#fff57b', '#ffaa19'));
    face(100, 101, 1.2);
  } else if (id === 'ball') {
    d(100, 100, 84, '#f4586d');
    for (let i = 0; i < 3; i++)
      at(100, 100, 1, () => p('M0 0Q34 -25 0 -84A84 84 0 0 1 73 -42Q41 -18 0 0', white), (2 * Math.PI * i) / 3);
    d(100, 100, 19, '#ffce32');
    d(62, 58, 14, '#ffffff80');
  } else {
    p(
      'M100 16L127 67L183 78L142 120L149 177L100 152L51 177L58 120L17 78L73 67Z',
      grad('#fff082', '#ffae24'),
      '#ffca34',
      14,
    );
    face(100, 102);
  }
  return c;
}
export const settings = { forest: 'Сонячний ліс', space: 'Космос', sea: 'Океан', sunset: 'Захід сонця' };
export function scene(id, w = 960, h = 540) {
  const c = canvas(w, h),
    g = c.getContext('2d'),
    { path: p, dot: d, grad, at } = pens(g);
  g.scale(w / 960, h / 540);
  const aspect = Math.min(1, ((w / h) * 540) / 960);
  const sky = {
    forest: ['#72d8fa', '#fcf6c3'],
    space: ['#191750', '#7144c9'],
    sea: ['#53e1ef', '#1262c7'],
    sunset: ['#8660c8', '#ffc391'],
  }[id];
  g.fillStyle = grad(...sky, 0, id === 'sea' ? 540 : 394);
  g.fillRect(0, 0, 960, 540);
  const decor = (x, y, k, paint) => {
    g.save();
    g.translate(x, y);
    g.scale(k, k * aspect);
    paint();
    g.restore();
  };
  function twinkle(x, y, k) {
    at(x, y, k, () => p('M0 -14Q2 -1 11 0Q2 2 0 14Q-2 2 -11 0Q-2 -1 0 -14', '#fffad3'));
  }
  if (id === 'space') {
    for (let i = 1; i < 143; i++) d((i * 137) % 960, (i * i * 53) % 540, 1 + (i % 4) * 0.5, '#ffffff9c');
    for (let i = 1; i < 20; i++) twinkle((i * 221) % 960, (i * 123) % 540, 0.5 + (i % 3) * 0.4);
    decor(770, 128, 1, () =>
      at(
        0,
        0,
        1,
        () => {
          d(0, 0, 86, grad('#ffe479', '#ff698b', -89, 152));
          p('M-83 -19Q12 0 81 -30Q18 26 -83 -19', '#fffbd475');
          p('M-86 -14C-307 23 298 33 86 -14', null, '#f6b7ff', 14);
        },
        -0.32,
      ),
    );
    decor(125, 114, 1, () => {
      d(0, 0, 44, grad('#98fffb', '#4a77ee', -40, 80));
      d(-19, -13, 11, '#ffffff45');
    });
    p('M0 452Q220 354 462 511Q752 389 960 428V540H0', '#9e72ea');
    p('M0 449Q261 528 489 501Q683 477 960 391V540H0', '#463192');
    for (let i = 0; i < 14; i++)
      d((i * 271) % 960, 515 - (i % 3) * 10, 9 + (i % 5) * 8, '#36297d', 6 + (i % 4) * 2);
  } else if (id === 'sea') {
    for (let x = 0; x < 1200; x += 198) p('M' + x + ' 0l-202 430 300 -430', '#ffffff16');
    for (let i = 1; i < 42; i++) {
      const x = (i * 113) % 960,
        y = (i * i * 71) % 434;
      d(x, y, (i % 10) + 2, '#ffffff40');
      d(x - 2, y - 2, 2, 'white');
    }
    p('M0 361Q178 281 482 412T960 316V540H0', '#157cbe');
    p('M0 424Q260 364 528 441T960 387V540H0', '#41bed4');
    p('M0 442Q284 506 533 450T960 458V540H0', '#ffcc87');
    for (const x of [15, 109, 811, 930])
      for (let i = 0; i < 5; i++)
        at(
          x,
          490,
          0.67 + (i % 3) * 0.2,
          () => p('M0 0Q-59 -96 2 -171Q-12 -98 16 -68Q37 -32 0 0', i % 2 ? '#136b99' : '#1ac1a2'),
          0.38 * (i - 2),
        );
    for (const x of [88, 881])
      at(x, 503, 0.94, () => p('M0 0V-110M0 -30Q43 -34 42 -76M0 -67Q-32 -64 -32 -95', null, '#ff726d', 16));
    for (let i = 1; i < 28; i++) d((i * 137) % 960, 469 + ((i * i) % 65), (i % 6) + 3, '#dc895b88', 3);
  } else {
    const dusk = id === 'sunset';
    decor(dusk ? 482 : 711, dusk ? 278 : 114, 1, () => {
      for (const r of [110, 88, 68]) d(0, 0, r, '#fff6af48');
      d(0, 0, 58, '#fff6ae');
    });
    for (const [x, y, k] of [
      [173, 103, 1],
      [410, 168, 0.6],
      [838, 161, 0.8],
    ])
      decor(x, y, k, () => {
        d(0, 0, 52, '#fff9f3');
        d(-49, 11, 34, '#fff9f3');
        d(48, 16, 29, '#fff9f3');
        p('M-111 32Q-67 13 97 31Q139 54 -111 45Z', '#fff9f3');
      });
    p('M0 305L178 155L328 293L546 114L771 313L891 214L960 284V540H0', dusk ? '#bc698c' : '#86cee1');
    p(
      'M457 187L546 114L634 192L566 166L539 188L514 168ZM128 197L178 155L231 203L182 185L171 198L159 186',
      '#fffaf4',
    );
    p('M0 254Q338 403 611 279T960 258V540H0', dusk ? '#995399' : '#57b7a2');
    for (let i = 0; i < 34; i++)
      at(i * 32, 367, 0.4 + (i % 5) * 0.12, () => p('M0 -109L-44 0H44Z', dusk ? '#714481' : '#2a998a'));
    p('M0 306Q270 263 626 339T960 309V540H0', dusk ? '#533974' : '#83d574');
    p('M0 427Q315 337 960 377V540H0', dusk ? '#92518b' : '#bee877');
    for (const [x, y, k] of [
      [168, 339, 0.78],
      [805, 345, 1],
      [51, 404, 1.63],
      [934, 402, 1.54],
    ])
      at(x, y, k, () => {
        p('M0 0V-72', null, '#68415a', 10);
        for (let i = 0; i < 3; i++)
          at(0, -i * 49, 1 - i * 0.16, () =>
            p(
              'M0 -144L-63 -45Q0 -22 63 -45Z',
              dusk ? ['#39275f', '#513779', '#694689'][i] : ['#116f71', '#1e967c', '#37b18a'][i],
            ),
          );
      });
    p('M0 480Q159 434 459 493T960 433V540H0', dusk ? '#41296a' : '#5fbe74');
    for (let i = 1; i < 40; i++) {
      let x = (i * 149) % 960,
        y = 388 + ((i * i) % 152);
      at(x, y, 0.35 + (i % 5) * 0.16, () => {
        p('M-8 -9L0 0L6 -13', null, dusk ? '#ffab97' : '#429a65', 4);
        if (i % 3 === 0) {
          d(0, -14, 8, 'white');
          d(0, -14, 4, '#ffac2e');
        }
      });
    }
  }
  return c;
}
export const stories = [
  ['forest', 'fox', 'Лісовий стрибок', 'jump'],
  ['space', 'rocket', 'Політ до зірок', 'line'],
  ['sea', 'whale', 'Морська мандрівка', 'wave'],
];
