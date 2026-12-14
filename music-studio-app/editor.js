'use strict';
const matrix = $('matrix'),
  modal = $('modal'),
  body = $('body');
let onClose = null;
function shut() {
  if (!modal.open) return;
  const cb = onClose;
  onClose = null;
  modal.close();
  modal.className = '';
  if (cb) cb();
}
function popup(title, content, cleanup) {
  shut();
  $('caption').textContent = title;
  body.innerHTML = content;
  onClose = cleanup;
  modal.showModal();
}
$('close').onclick = shut;
modal.oncancel = (e) => {
  e.preventDefault();
  shut();
};
modal.onclick = (e) => {
  const box = modal.getBoundingClientRect();
  if (
    e.target === modal &&
    (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
  )
    shut();
};
function highlight() {
  matrix.querySelectorAll('.now').forEach((el) => el.classList.remove('now'));
  if (playing && page === Math.floor(current / 16))
    matrix.querySelectorAll('[data-j="' + (current % 16) + '"]').forEach((el) => el.classList.add('now'));
}
function showHalf() {
  matrix.classList.toggle('half', half === 1);
  $('left').setAttribute('aria-pressed', half === 0);
  $('right').setAttribute('aria-pressed', half === 1);
}
$('left').onclick = () => jump(page * 16);
$('right').onclick = () => jump(page * 16 + 8);
$('quick').onclick = () => {
  popup(
    'Обери такт',
    '<div class="picker">' +
      song.bars
        .map(
          (_, i) => '<button data-index="' + i + '" aria-pressed="' + (i === page) + '">' + (i + 1) + '</button>',
        )
        .join('') +
      '</div>',
  );
  body.querySelectorAll('[data-index]').forEach(
    (el) =>
      (el.onclick = () => {
        shut();
        jump(+el.dataset.index * 16);
      }),
  );
};
function pages() {
  $('pages').parentElement.classList.toggle('many', song.bars.length > 4);
  $('quick').innerHTML = 'Такт ' + (page + 1) + '/' + song.bars.length + icon('down');
  $('pages').innerHTML = song.bars
    .map(
      (_, i) =>
        '<button aria-label="Такт ' +
        (i + 1) +
        '" data-page="' +
        i +
        '" aria-pressed="' +
        (i === page) +
        '">' +
        (i + 1) +
        '</button>',
    )
    .join('');
  const tab = $('pages').children[page];
  if (tab) {
    const rect = tab.getBoundingClientRect(),
      box = $('pages').getBoundingClientRect();
    if (rect.right > box.right || rect.left < box.left)
      $('pages').scrollLeft += rect.left - box.left - (box.width - rect.width) / 2;
  }
  $('add').disabled = song.bars.length >= MAX_BARS;
}
$('pages').onclick = (e) => {
  const b = e.target.closest('button');
  if (b) jump(+b.dataset.page * 16);
};
function add(copy) {
  if (song.bars.length >= MAX_BARS) return;
  remember();
  song.bars.splice(page + 1, 0, copy ? song.bars[page].map((l) => l.slice()) : newBar());
  jump((page + 1) * 16);
  wave();
}
$('add').onclick = () => {
  add(true);
  say('Копію такту додано поруч');
};
function padLabel(r, j, n) {
  return soundName(r) + ', крок ' + (j + 1) + (n && pitched(r) ? ', ' + pitch(n) + (Math.floor(n / 12) - 1) : '');
}
const letter = (n) => ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][n % 12];
function padText(r, n) {
  return n && pitched(r) ? pitch(n) : '';
}
function grid() {
  paint = null;
  const groups = (r) =>
    Array.from(
      { length: 4 },
      (_, g) =>
        '<div class="group">' +
        Array.from({ length: 4 }, (_, k) => {
          const j = g * 4 + k;
          if (r < 0) return '<span data-j="' + j + '">' + (j + 1) + '</span>';
          const n = song.bars[page][r][j];
          return (
            '<button class="pad" data-r="' +
            r +
            '" data-j="' +
            j +
            '" aria-pressed="' +
            !!n +
            '" aria-label="' +
            padLabel(r, j, n) +
            '"' +
            (padText(r, n) ? ' data-letter="' + letter(n) + '"' : '') +
            '>' +
            padText(r, n) +
            '</button>'
          );
        }).join('') +
        '</div>',
    ).join('');
  matrix.innerHTML =
    '<div class="row count"><span>Інструмент</span>' +
    groups(-1) +
    '</div>' +
    visibleRows()
      .map((r) => {
        const name = soundName(r),
          color = colors[r];
        return (
          '<div class="row' +
          (song.muted[r] ? ' off' : '') +
          '" style="--color:' +
          color +
          (r === 1 || r === 2 ? ';--ink:#552d0f' : '') +
          '"><div class="channel"><button class="track" aria-label="' +
          name +
          ' · змінити звук" title="' +
          name +
          ' · змінити звук" data-track="' +
          r +
          '">' +
          tile(r) +
          '<span>' +
          name +
          '</span></button><button data-i class="mute" data-mute="' +
          r +
          '" aria-label="Вимкнути доріжку ' +
          name +
          '" aria-pressed="' +
          song.muted[r] +
          '">' +
          icon(song.muted[r] ? 'mute' : 'volume') +
          '</button></div>' +
          groups(r) +
          '</div>'
        );
      })
      .join('');
  showHalf();
  highlight();
}
function updatePad(el, n) {
  const r = +el.dataset.r,
    j = +el.dataset.j;
  song.bars[page][r][j] = n;
  el.textContent = padText(r, n);
  if (el.textContent) el.dataset.letter = letter(n);
  else delete el.dataset.letter;
  el.setAttribute('aria-pressed', !!n);
  el.setAttribute('aria-label', padLabel(r, j, n));
}
function defaultNote(id) {
  return bank.get(id)?.group === 'Бас' ? 36 : 60;
}
function chooseTone(r) {
  tone = r;
  octave = clamp(Math.floor(chosen[r] / 12) - 1, 2, 5);
  keyboard();
}
function setStep(el, add) {
  const r = +el.dataset.r;
  if (pitched(r) && tone !== r) chooseTone(r);
  updatePad(el, add ? chosen[r] : 0);
  if (add && !playing) preview(r);
  wave();
}
// A vertical swipe scrolls the page. A tap or horizontal stroke paints the beat.
let paint = null;
function beginStroke() {
  if (!paint.pending) return;
  paint.pending = false;
  remember();
  setStep(paint.last, paint.add);
}
matrix.onpointerdown = (e) => {
  const el = e.target.closest('.pad');
  if (!el || e.button !== 0 || paint) return;
  e.preventDefault();
  paint = {
    pointer: e.pointerId,
    add: el.getAttribute('aria-pressed') !== 'true',
    last: el,
    pending: true,
    x: e.clientX,
    y: e.clientY,
  };
  matrix.setPointerCapture(e.pointerId);
  if (e.pointerType !== 'touch') beginStroke();
};
matrix.onpointermove = (e) => {
  if (!paint || paint.pointer !== e.pointerId) return;
  if (paint.pending) {
    const dx = Math.abs(e.clientX - paint.x),
      dy = Math.abs(e.clientY - paint.y);
    if (dy > dx && dy > 7) {
      paint = null;
      return;
    }
    if (dx < 7) return;
    beginStroke();
  }
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pad');
  if (el && el !== paint.last) {
    const first = +paint.last.dataset.j,
      last = +el.dataset.j;
    if (paint.last.dataset.r === el.dataset.r && first !== last) {
      const dir = Math.sign(last - first);
      for (let j = first + dir; j !== last; j += dir)
        setStep(matrix.querySelector('[data-r="' + el.dataset.r + '"][data-j="' + j + '"]'), paint.add);
    }
    paint.last = el;
    setStep(el, paint.add);
  }
};
matrix.onpointerup = (e) => {
  if (paint?.pointer !== e.pointerId) return;
  beginStroke();
  paint = null;
};
matrix.onpointercancel = matrix.onlostpointercapture = () => {
  paint = null;
};
matrix.onclick = (e) => {
  const el = e.target.closest('button');
  if (!el) return;
  if (el.hasAttribute('data-track')) {
    const r = +el.dataset.track;
    if (r === 6) voiceMenu();
    else openSounds(r);
  } else if (el.hasAttribute('data-mute')) {
    const r = +el.dataset.mute;
    remember();
    song.muted[r] = !song.muted[r];
    grid();
    wave();
    if (!e.detail) matrix.querySelector('[data-mute="' + r + '"]').focus();
  } else if (!e.detail && el.classList.contains('pad')) {
    remember();
    setStep(el, el.getAttribute('aria-pressed') !== 'true');
  }
};
const piano = $('keyboard'),
  white = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23],
  letters = 'AWSEDFTGYHUJKOLP;',
  hotkeys = [
    'KeyA',
    'KeyW',
    'KeyS',
    'KeyE',
    'KeyD',
    'KeyF',
    'KeyT',
    'KeyG',
    'KeyY',
    'KeyH',
    'KeyU',
    'KeyJ',
    'KeyK',
    'KeyO',
    'KeyL',
    'KeyP',
    'Semicolon',
  ];
function keyboard() {
  $('tone').textContent = soundName(tone);
  $('tone').style.setProperty('--color', colors[tone]);
  piano.style.setProperty('--color', colors[tone]);
  $('oct').textContent = octave + ' окт.';
  $('lower').disabled = octave <= 2;
  $('higher').disabled = octave >= 5;
  const len = compact.matches ? 8 : 14,
    base = (octave + 1) * 12;
  const key = (s, pos) =>
    '<button class="key' +
    (pos ? ' black' : '') +
    '" data-note="' +
    (base + s) +
    '" aria-label="' +
    pitch(s) +
    (octave + Math.floor(s / 12)) +
    '"' +
    (pos ? ' style="left:' + pos + '%"' : '') +
    '><span>' +
    (letters[s] || '') +
    '</span>' +
    (pos ? '' : pitch(s)) +
    '</button>';
  piano.innerHTML = white
    .slice(0, len)
    .map((s, i) => key(s, 0) + (i < len - 1 && white[i + 1] - s === 2 ? key(s + 1, (100 * (i + 1)) / len) : ''))
    .join('');
}
compact.addEventListener('change', () => {
  keyboard();
  pages();
  showHalf();
});
function changeOct(d) {
  octave = clamp(octave + d, 2, 5);
  chosen[tone] = 12 * (octave + 1) + (chosen[tone] % 12);
  keyboard();
}
$('higher').onclick = () => changeOct(1);
$('lower').onclick = () => changeOct(-1);
function playNote(n) {
  chosen[tone] = n;
  preview(tone, n);
  if (!recording)
    $('tip').textContent =
      soundName(tone) +
      ' · ' +
      pitch(n) +
      ' (' +
      letter(n) +
      (Math.floor(n / 12) - 1) +
      '). Торкнися порожньої клітинки цієї доріжки.';
  const el = piano.querySelector('[data-note="' + n + '"]');
  if (el) {
    el.classList.add('lit');
    clearTimeout(el.fade);
    el.fade = setTimeout(() => el.classList.remove('lit'), 220);
  }
  if (recording && playing) {
    const pos = clamp(Math.round((ctx.currentTime - anchor) / step()), 0, 100000000) % size();
    song.bars[Math.floor(pos / 16)][tone][pos % 16] = n;
    if (Math.floor(pos / 16) === page)
      updatePad(matrix.querySelector('[data-r="' + tone + '"][data-j="' + (pos % 16) + '"]'), n);
    wave();
  }
}
const touches = new Map();
piano.onpointerdown = (e) => {
  const el = e.target.closest('.key');
  if (!el || e.button !== 0) return;
  e.preventDefault();
  piano.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, el);
  playNote(+el.dataset.note);
};
piano.onpointermove = (e) => {
  if (!touches.has(e.pointerId)) return;
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.key');
  if (el && touches.get(e.pointerId) !== el) {
    touches.set(e.pointerId, el);
    playNote(+el.dataset.note);
  }
};
piano.onlostpointercapture = (e) => touches.delete(e.pointerId);
piano.onclick = (e) => {
  const el = e.target.closest('.key');
  if (el && !e.detail) playNote(+el.dataset.note);
};
document.addEventListener('keydown', (e) => {
  if (modal.open || e.target.matches('input,select') || e.altKey) return;
  if (e.ctrlKey || e.metaKey) {
    if (e.code === 'KeyZ') {
      e.preventDefault();
      $(e.shiftKey ? 'redo' : 'undo').click();
    }
    if (e.code === 'KeyS') {
      e.preventDefault();
      saveProject();
    }
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Space' && !(e.target.matches('button:focus-visible') && e.target.id !== 'play')) {
    e.preventDefault();
    $('play').click();
  }
  const n = hotkeys.indexOf(e.code);
  if (n >= 0) {
    e.preventDefault();
    playNote((octave + 1) * 12 + n);
  }
});
function draw() {
  if (!pitched(tone)) tone = 4;
  chosen = song.sounds.map((id, r) => (!pitched(r) ? 1 : chosen[r] > 1 ? chosen[r] : defaultNote(id)));
  octave = clamp(Math.floor(chosen[tone] / 12) - 1, 2, 5);
  $('extra').disabled = song.sounds.length >= MAX_TRACKS;
  $('title').textContent = song.title;
  $('bpm').textContent = song.bpm;
  pages();
  grid();
  wave();
  keyboard();
  historyUI();
  transport();
}
$('instrument').onclick = () => {
  popup(
    'Звук клавіш',
    melodicRows()
      .map(
        (r) =>
          '<button class="item ' +
          (r === tone ? 'active' : '') +
          '" style="--color:' +
          colors[r] +
          '" data-sel="' +
          r +
          '">' +
          tile(r) +
          soundName(r) +
          '</button>',
      )
      .join('') +
      '<p>Зіграй ноту, а потім торкнися порожньої клітинки на цій доріжці. Або увімкни запис нот і грай під біт.</p>',
  );
  body.querySelectorAll('[data-sel]').forEach(
    (b) =>
      (b.onclick = () => {
        chooseTone(+b.dataset.sel);
        preview(tone);
        shut();
      }),
  );
};
$('tempo').onclick = () => {
  const old = song.bpm;
  popup(
    'Темп',
    '<p>Скільки ударів звучить за хвилину. Посунь повзунок, щоб прискорити або сповільнити трек.</p><div class="inline"><input id="speed" type="range" min="55" max="180" value="' +
      old +
      '" aria-label="Темп"><b id="speedLabel">' +
      old +
      ' BPM</b></div><button id="tempoOk" class="primary">Готово</button>',
  );
  let changed = false;
  $('speed').oninput = (e) => {
    if (!changed) remember();
    changed = true;
    setBpm(e.target.value);
    $('speedLabel').textContent = song.bpm + ' BPM';
  };
  $('tempoOk').onclick = shut;
};
$('mix').onclick = () => {
  popup(
    'Мікшер',
    visibleRows()
      .map((i) => {
        const name = soundName(i),
          c = colors[i];
        return (
          '<div class="fader" style="--color:' +
          c +
          '"><label for="v' +
          i +
          '">' +
          name +
          '</label><input id="v' +
          i +
          '" data-vol="' +
          i +
          '" type="range" min="0" max="100" value="' +
          song.levels[i] +
          '"><span>' +
          song.levels[i] +
          '</span><button title="Тільки ' +
          name +
          '" aria-label="Тільки ' +
          name +
          '" data-solo="' +
          i +
          '">S</button></div>'
        );
      })
      .join('') +
      '<p>Натисни S, щоб послухати лише одну доріжку. Натисни ще раз, щоб повернути весь мікс.</p><div class="inline"><label for="master">Загальна гучність</label><input type="range" id="master" min="0" max="100" value="' +
      Math.round(volume * 100) +
      '"></div><button class="primary" id="mixDone">Готово</button>',
  );
  const saved = song.muted.slice();
  let solo = -1,
    touched = false;
  body.querySelectorAll('[data-vol]').forEach(
    (el) =>
      (el.oninput = () => {
        if (!touched) remember();
        touched = true;
        song.levels[+el.dataset.vol] = +el.value;
        el.nextElementSibling.textContent = el.value;
        wave();
      }),
  );
  body.querySelectorAll('[data-solo]').forEach(
    (el) =>
      (el.onclick = () => {
        if (!touched) remember();
        touched = true;
        solo = solo === +el.dataset.solo ? -1 : +el.dataset.solo;
        song.muted = solo < 0 ? saved.slice() : saved.map((_, j) => j !== solo);
        body
          .querySelectorAll('[data-solo]')
          .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.solo === solo));
        grid();
        wave();
        if (solo >= 0 && !playing) preview(solo);
      }),
  );
  $('master').oninput = (e) => level(+e.target.value);
  $('mixDone').onclick = shut;
};
function wipe() {
  remember();
  song.bars[page] = newBar();
  grid();
  wave();
  say('Такт очищено. Можна скасувати стрілкою вгорі.');
}
$('clear').onclick = wipe;
$('more').onclick = () => {
  popup(
    'Такт ' + (page + 1) + ' з ' + song.bars.length,
    '<button id="duplicate">Дублювати такт</button><button id="empty">Додати порожній такт</button><button id="wipe">Очистити такт</button><button id="deleteBar" class="danger">Видалити такт</button><p>У треку може бути від 1 до 16 тактів. Під час експорту можна повторити їх кілька разів.</p>',
  );
  $('duplicate').disabled = $('empty').disabled = song.bars.length >= MAX_BARS;
  $('deleteBar').disabled = song.bars.length === 1;
  $('duplicate').onclick = () => {
    shut();
    add(true);
  };
  $('empty').onclick = () => {
    shut();
    add(false);
  };
  $('wipe').onclick = () => {
    shut();
    wipe();
  };
  $('deleteBar').onclick = () => {
    remember();
    song.bars.splice(page, 1);
    jump(16 * Math.min(page, song.bars.length - 1));
    wave();
    shut();
  };
};
function replaceSong(next) {
  halt();
  remember();
  song = next;
  if (bus) bus.echo.delayTime.value = step() * 3;
  half = page = current = 0;
  tone = 4;
  chosen = [1, 1, 1, 36, 60, 72, 1];
  octave = 4;
  draw();
  shut();
}
