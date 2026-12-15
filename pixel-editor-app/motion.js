// Кожна поза є звичайним масивом пікселів, придатним для подальшого малювання.
const SpriteMotion = (() => {
  const palette = {
    k: '#362740',
    o: '#ff892e',
    r: '#d6502b',
    y: '#ffcf54',
    w: '#fff7dc',
    p: '#ff96ac',
    g: '#59d995',
    l: '#abf692',
    t: '#179787',
    b: '#5e78d9',
    a: '#a2e9ff',
    v: '#a18aff',
    d: '#62449d',
    h: '#f95c76',
    c: '#fffefe',
    s: '#d5c5ff',
  };
  const designs = [
    {
      id: 'fox',
      name: 'Лисеня',
      motion: 'jump',
      art: [
        '....kk......kk....',
        '....krk....krk....',
        '....korkkkkrok....',
        '....koooyyoook....',
        '...kooooooooook...',
        '...kwokooookowk...',
        '...kwwkwwwwkwwk...',
        'kk..kwwwkkwwwk....',
        'kwk..kkwwwwkk.....',
        'kwwkkrookwoork....',
        '.kooorkwwwwkrk....',
        '..krrkkowwokkk....',
        '...kkkrokkork.....',
        '.....kkk..kkk.....',
      ],
    },
    {
      id: 'ghost',
      name: 'Привид',
      motion: 'float',
      art: [
        '....kkkkkk....',
        '..kkcccccckk..',
        '.kcccccccccck.',
        '.kcccccccccck.',
        'kccckcccckccck',
        'kccckcccckccck',
        'kcppcckkccppck',
        'kcccccccccccsk',
        'kcsccccccccssk',
        'kcssccccccsssk',
        'kssskcsssksssk',
        'kskk.ksssk.ksk',
        'kk....kkk...kk',
      ],
    },
    {
      id: 'rocket',
      name: 'Ракета',
      motion: 'swing',
      art: [
        '......kk.....',
        '.....khhk....',
        '....khhhhk...',
        '....krhhhk...',
        '...kwwwwwwk..',
        '...kwkkkkwk..',
        '...kwkackwk..',
        '...kwkbakwk..',
        '..khwkkkkwhk.',
        '.khhwccccwhhk',
        '.krhkwccwkhhk',
        '.khkkbbbbkkhk',
        '.kk..kkkk..kk',
        '....koyyok...',
        '.....oyyo....',
        '......oo.....',
      ],
    },
    {
      id: 'sprout',
      name: 'Паросток',
      motion: 'pulse',
      art: [
        '...kkkk..kkkk...',
        '...kllgkkgllk...',
        '....ktggggtk....',
        '.....kkggkk.....',
        '.......kk.......',
        '....kkkggkkk....',
        '..kkllggggggkk..',
        '.klclgggggggggk.',
        '.kllggggggggggk.',
        'kgggkggggggkgggk',
        'kgggkggggggkgggk',
        'kgppgggkkgggppgk',
        '.ktggggggggggtk.',
        '..kkttttttttkk..',
        '....kkkkkkkk....',
      ],
    },
  ];
  function pixels(art, size = 24) {
    const out = Array(size * size).fill(null);
    const x = Math.floor((size - art[0].length) / 2),
      y = size - art.length - 3;
    art.forEach((row, j) =>
      [...row].forEach((c, i) => {
        out[(j + y) * size + x + i] = palette[c] || null;
      }),
    );
    return out;
  }
  const names = { jump: 'Стрибок', float: 'Політ', swing: 'Погойдування', pulse: 'Пульс' };
  function bounds(src, w, h) {
    let left = w,
      top = h,
      right = -1,
      bottom = -1;
    src.forEach((pixel, i) => {
      if (!pixel) return;
      const x = i % w,
        y = Math.floor(i / w);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    });
    return right < 0 ? null : { left, top, right, bottom };
  }
  // Перший кадр — оригінал. Обмежуємо зсув за крайніми пікселями, щоб жоден не зник.
  function poses(src, w, h, kind, distance) {
    const box = bounds(src, w, h);
    if (!box) return [];
    const { left, top, right, bottom } = box;
    const rw = right - left + 1,
      rh = bottom - top + 1;
    const amp = Math.max(1, Math.round(distance));
    const phases = {
      jump: [0, -0.2, 0.55, 0.92, 1, 0.8, 0.4, -0.2],
      float: [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7],
      swing: [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7],
      pulse: [0, 0.35, 0.7, 1, 1, 0.7, 0.35, 0],
    };
    const cap = (v, a, b) => Math.min(b, Math.max(a, v));
    return phases[kind].map((f) => {
      if (!f) return src.slice();
      const scale = kind === 'pulse' || (kind === 'jump' && f < 0);
      let dx = 0,
        dy = 0;
      if (kind === 'jump' && f > 0) dy = -Math.round(f * Math.min(amp, top));
      if (kind === 'float') dy = -Math.round(f * Math.min(amp, f > 0 ? top : h - 1 - bottom));
      if (kind === 'swing') dx = Math.round(f * Math.min(amp, f > 0 ? w - 1 - right : left));
      if (!scale) {
        const out = Array(w * h).fill(null);
        src.forEach((c, i) => {
          if (c) out[i + dy * w + dx] = c;
        });
        return out;
      }
      const shrink = kind === 'jump' ? 1 : Math.round(f * amp);
      const nw = kind === 'jump' ? rw : cap(rw - shrink, 1, w),
        nh = cap(rh - shrink, 1, h);
      const x0 = left + Math.floor((rw - nw) / 2),
        y0 = bottom - nh + 1;
      const out = Array(w * h).fill(null);
      for (let j = 0; j < nh; j++)
        for (let i = 0; i < nw; i++) {
          const x = left + Math.floor(((i + 0.5) * rw) / nw),
            y = top + Math.floor(((j + 0.5) * rh) / nh);
          out[(y0 + j) * w + x0 + i] = src[y * w + x];
        }
      return out;
    });
  }
  function starter(id) {
    const def = designs.find((d) => d.id === id);
    const src = pixels(def.art);
    const frames = poses(src, 24, 24, def.motion, def.motion === 'jump' ? 4 : 2);
    // Моргання та зміна довжини полум’я лишаються редагованими пікселями.
    for (const index of [2, 3, 5, 6]) {
      const cel = frames[index];
      const { left, top } = bounds(cel, 24, 24);
      if (id === 'rocket' && index % 2) {
        cel[(top + 16) * 24 + left + 5] = palette.o;
        cel[(top + 16) * 24 + left + 6] = palette.y;
      }
      if (id === 'fox' && index === 5) for (const x of [6, 11]) cel[(top + 5) * 24 + left + x] = palette.o;
      if (id === 'ghost' && index === 5) for (const x of [4, 9]) cel[(top + 4) * 24 + left + x] = palette.c;
    }
    return { name: def.name, width: 24, height: 24, fps: 8, frames: frames.map((pixels) => ({ pixels })) };
  }
  return { starter, names, poses, bounds, designs };
})();
