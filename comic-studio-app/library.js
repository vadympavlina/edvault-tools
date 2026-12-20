'use strict';
let choices = [];
const speechExamples = ['Привіт!', 'А якщо…', 'Ого!', 'На зв’язку', 'Згодом…', 'БАМ!', 'Вжух!', 'Розділ 1'];
function entries() {
  let list = [];
  const tile = (name, group, o) => list.push({ name, group, o });
  if (tab === 'heroes') {
    book.people.forEach((a) => tile(a.name, 'Мої', person(a)));
    cast.forEach((a, i) => {
      if (a.variants[0] === i) tile(a.name, a.group, actor(i));
    });
    presets.forEach((a) => tile(a.name, 'Студія', person(a)));
    photos.forEach((a, i) => {
      if (a.use === 'actor') tile(a.name, 'Мої', actor(i, 0.5, 0.5, 255, 'photo'));
    });
  } else if (tab === 'things') return propEntries();
  else if (tab === 'scenes') {
    book.backgrounds.forEach((bg, i) => list.push({ name: 'Мій фон ' + (i + 1), group: 'Мої', bg }));
    photos.forEach((a, i) => {
      if (a.use === 'scene') list.push({ name: a.name, group: 'Мої', bg: { photo: i } });
    });
    places.forEach((a, i) => list.push({ name: a.name, group: a.group, bg: i }));
    palettes.forEach((bg, i) => list.push({ name: patterns[i], group: 'Візерунки', bg }));
    list.push({ name: 'Білий', group: 'Візерунки', bg: null });
  } else if (tab === 'panels') layouts.forEach(([name], layout) => list.push({ name, layout }));
  else if (tab === 'speech')
    forms.forEach((k, i) =>
      tile(
        types[i],
        '',
        talk(
          speechExamples[i],
          0.5,
          0.33,
          [274, 288, 266, 270, 240, 175, 186, 316][i],
          k,
          [0, 0, 1, 3, 1, 1, 0, 1][i],
        ),
      ),
    );
  else if (tab === 'fx') {
    ['БУМ!', 'БАХ!', 'Ой!', 'Біп!', 'Ш-ш-ш…', 'Гуп!', 'Клац!', 'Вжух!'].forEach((s, i) =>
      tile(s, 'Звуки', talk(s, 0.5, 0.5, 170, i % 3 === 0 ? 'fx' : 'sound', [1, 2, 4, 3, 0, 2, 1, 0][i])),
    );
    marks.forEach((name, i) => tile(name, 'Знаки', sticker(i)));
  }
  return list;
}
function layoutThumb(c, i) {
  let g = c.getContext('2d');
  g.fillStyle = '#f5f4fc';
  g.fillRect(0, 0, c.width, c.height);
  g.scale(c.width / 1100, c.height / 868);
  g.translate(50, 50);
  layouts[i][1].forEach((r, j) => {
    g.save();
    g.translate(r[0], r[1]);
    let path = outline(r, 18);
    g.fillStyle = ['#e0d6ff', '#c2e7ff', '#ffdfb8', '#bcf2de', '#ffc3e2', '#c7cafd'][j];
    g.strokeStyle = '#7054d3';
    g.lineWidth = 13;
    g.fill(path);
    g.stroke(path);
    g.restore();
  });
}
function drawChoices() {
  let q = $('#search')?.value.trim().toLowerCase() || '',
    grid = $('#choices');
  let arr = choices
    .map((v, i) => ({ ...v, i }))
    .filter((v) => (!category || v.group === category) && v.name.toLowerCase().includes(q));
  grid.innerHTML =
    arr
      .map(
        ({ name, i, layout }) =>
          '<button class="tile ' +
          (layout === P().layout ? 'current' : '') +
          '" data-add="' +
          i +
          '" title="' +
          esc(name) +
          '"><canvas width="240" height="' +
          ({ scenes: 148, panels: 190, speech: 150 }[tab] || 240) +
          '"></canvas><span>' +
          esc(name) +
          '</span><em>' +
          ico(tab === 'scenes' || tab === 'panels' ? 'tick' : 'plus') +
          '</em></button>',
      )
      .join('') || '<p class="subtle">Нічого не знайдено</p>';
  grid.querySelectorAll('canvas').forEach((c, j) => {
    const { o, bg, layout, i } = arr[j];
    if (o) thumb(c, o, tints[i % 6]);
    else if (layout !== undefined) layoutThumb(c, layout);
    else backdrop(c.getContext('2d'), { bg }, c.width, c.height);
  });
}
function library() {
  releaseProps();
  choices = entries();
  if (tab === 'things') return propLibrary();
  let groups = [...new Set(choices.map((a) => a.group).filter(Boolean))];
  if (!groups.includes(category)) category = '';
  let html = '<div class="bar"><h2>' + tools[tab] + '</h2>' + closeBtn() + '</div>';
  if (tab === 'heroes' || tab === 'scenes') {
    let hero = tab === 'heroes';
    html +=
      '<div class="create">' +
      primary(hero ? 'makeHero' : 'makeBg', hero ? 'Створити героя' : 'Створити фон') +
      btn(
        hero ? 'addImage' : 'addScene',
        'up',
        hero ? 'Завантажити зображення героя' : 'Завантажити свій фон',
        'class="border"',
      ) +
      '</div>';
  }
  if (groups.length) {
    html +=
      '<div class="filter"><label class="search">' +
      ico('search') +
      '<input type="search" id="search" aria-label="Пошук" placeholder="Пошук"></label><select aria-label="Категорія" id="group">' +
      ['', ...groups]
        .map(
          (g) =>
            '<option ' +
            (g === category ? 'selected' : '') +
            ' value="' +
            g +
            '">' +
            (g || 'Усі') +
            '</option>',
        )
        .join('') +
      '</select></div>';
  }
  if (tab === 'panels')
    html +=
      '<button data-act="pages" class="border pages">' +
      ico('book') +
      'Сторінки (' +
      book.pages.length +
      ')</button><p class="subtle">Макет цієї сторінки</p>';
  lib.innerHTML = html + '<div class="grid ' + tab + '" id="choices"></div>';
  if (groups.length) {
    $('#group').onchange = (e) => {
      category = e.target.value;
      drawChoices();
    };
    $('#search').oninput = drawChoices;
  }
  drawChoices();
  lib.scrollTop = 0;
}
function chooseTab(k) {
  if (k === 'edit') {
    sheet('props');
    props.scrollTop = 0;
    return;
  }
  if (k !== tab) {
    category = '';
    propQuery = '';
    propScroll = 0;
  }
  tab = k;
  library();
  sheet('lib');
  if (k === 'panels') {
    sel = -1;
    mark = true;
    refresh();
  }
}
function insert(i) {
  const e = choices[i];
  if (tab === 'things') {
    const b = lib.querySelector('[data-add="' + i + '"]');
    if (!picture(e.o).img) {
      const target = F();
      b.disabled = true;
      loadTile(b).then(() => {
        b.disabled = false;
        if (!b.isConnected || F() !== target || (compact.matches && document.body.dataset.sheet !== 'lib'))
          return;
        if (picture(e.o).img) addProp(e.o);
        else msg('Не вдалося завантажити річ. Торкніться її ще раз.');
      });
      return;
    }
    return addProp(e.o);
  }
  if (e.o) put(copy(e.o));
  else if (e.layout !== undefined) {
    layout(e.layout);
    sheet();
  } else setBg(copy(e.bg));
}
