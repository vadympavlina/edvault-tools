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
const letter = (n) => ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'][n % 12];
let chordMode = false,
  chord = [],
  pickedByHand = false;
let selection = null,
  paint = null;
const selectedNotes = (r = tone) => (chordMode ? chord : [chosen[pickedByHand ? tone : r]]);
const labelNotes = (ns) => ns.map((n) => pitch(n) + (Math.floor(n / 12) - 1)).join(' · ');
const shortNotes = (ns) => ns.map(letter).join(' ');
const displayNotes = (ns) => (ns.length <= 3 ? ns.map(pitch).join(' ') : shortNotes(ns));
function stepsText(n) {
  return n + ' ' + (n === 1 ? 'крок' : n <= 4 ? 'кроки' : 'кроків');
}

function renderLane(r) {
  const lane = song.bars[page][r];
  const melody = pitched(r);
  matrix.querySelectorAll('.pad[data-r="' + r + '"]').forEach((el, j) => {
    const start = startAt(lane, j),
      event = lane[start];
    const notes = melody ? pitches(event) : [];
    const held = start !== j,
      more = start + spanOf(event) > j + 1;
    const multiple = notes.length > 1;
    const label =
      soundName(r) +
      ', крок ' +
      (j + 1) +
      (notes.length ? ', ' + labelNotes(notes) + ', ' + stepsText(spanOf(event)) : '');
    el.setAttribute('aria-pressed', !!event);
    el.setAttribute('aria-label', label);
    el.classList.toggle('held', held);
    el.classList.toggle('more', more);
    el.classList.toggle('stacked', multiple && !held);
    el.classList.toggle('editing', !!event && selection?.lane === lane && selection.start === start);
    el.textContent = '';
    delete el.dataset.letter;
    delete el.dataset.mini;
    if (!melody) return;
    el.title = event
      ? label + ' · Потягни середину, щоб перенести, або правий край, щоб змінити довжину'
      : 'Торкнися, щоб додати звук. Потягни вправо, щоб подовжити.';
    if (!event) return;
    if (held) {
      el.innerHTML = '<i aria-hidden="true" class="tie"></i>';
    } else if (multiple) {
      const summary =
        notes.length <= 3 && shortNotes(notes).length <= 6
          ? shortNotes(notes)
          : letter(notes[0]) + ' +' + (notes.length - 1);
      el.innerHTML =
        '<span>' + summary + '</span><i aria-hidden="true">' + '<b></b>'.repeat(notes.length) + '</i>';
      el.dataset.mini = letter(notes[0]) + '⁺';
    } else {
      el.textContent = pitch(notes[0]);
      el.dataset.letter = letter(notes[0]);
    }
  });
}
function grid() {
  clearPreview();
  paint = null;
  selection = null;
  const groups = (r) =>
    Array.from(
      { length: 4 },
      (_, g) =>
        '<div class="group">' +
        Array.from({ length: 4 }, (_, k) => {
          const j = g * 4 + k;
          return r < 0
            ? '<span data-j="' + j + '">' + (j + 1) + '</span>'
            : '<button class="pad" data-r="' + r + '" data-j="' + j + '"></button>';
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
        return `<div class="row${pitched(r) ? ' melody' : ''}${song.muted[r] ? ' off' : ''}" style="--color:${color}${r === 1 || r === 2 ? ';--ink:#552d0f' : ''}">
    <div class="channel">
     <button class="track" aria-label="${name} · змінити звук" title="${name} · змінити звук" data-track="${r}">${tile(r)}<span>${name}</span></button>
     <button data-i class="mute" data-mute="${r}" aria-label="Вимкнути доріжку ${name}" aria-pressed="${song.muted[r]}">${icon(song.muted[r] ? 'mute' : 'volume')}</button>
    </div>${groups(r)}</div>`;
      })
      .join('');
  visibleRows().forEach(renderLane);
  showHalf();
  highlight();
  refreshGuide();
}
function defaultNote(id) {
  return bank.get(id)?.group === 'Бас' ? 36 : 60;
}
function chooseTone(r, keepOctave = false) {
  tone = r;
  if ((!keepOctave || !pickedByHand) && (!chordMode || !chord.length))
    octave = clamp(Math.floor(chosen[r] / 12) - 1, 2, 5);
  keyboard();
}
function refreshGuide() {
  const event = selection?.lane[selection.start];
  const editing = !!event && !recording;
  $('tipLine').hidden = editing;
  $('lengthTools').hidden = !editing;
  if (editing) {
    const { lane, start } = selection;
    const ns = pitches(event),
      len = spanOf(event);
    $('eventName').textContent = displayNotes(ns);
    $('hearEvent').title = labelNotes(ns);
    $('duration').textContent = stepsText(len);
    $('shorter').disabled = len === 1;
    $('longer').disabled = len >= roomFor(lane, start);
    $('longer').title = $('longer').disabled ? 'Далі є інша нота або кінець такту' : 'Подовжити на крок';
  } else {
    $('tip').textContent = recording
      ? 'Грай на клавішах під біт.'
      : chordMode
        ? chord.length
          ? 'Торкнися клітинки, щоб додати вибрані ноти.'
          : 'Обери кілька клавіш або готовий акорд.'
        : 'Клавіша → клітинка. Тягни ноту за середину, щоб пересунути, за край — щоб подовжити.';
  }
  updateActions(editing);
}
function deselect() {
  if (placement) cancelTransfer();
  if (selection) {
    selection = null;
    matrix.querySelectorAll('.editing').forEach((el) => el.classList.remove('editing'));
  }
  refreshGuide();
}
function focusEvent(r, start) {
  const lane = song.bars[page][r];
  if (selection && selection.lane !== lane) deselect();
  selection = lane[start] ? { r, lane, start } : null;
  renderLane(r);
  refreshGuide();
  wave();
}
function resizeSelected(delta) {
  if (!selection) return;
  const { r, lane, start } = selection,
    old = lane[start];
  const length = clamp(spanOf(old) + delta, 1, roomFor(lane, start));
  if (length === spanOf(old)) return;
  remember();
  lane[start] = makeEvent(pitches(old), length);
  focusEvent(r, start);
}
$('shorter').onclick = () => resizeSelected(-1);
$('longer').onclick = () => resizeSelected(1);
$('hearEvent').onclick = () => {
  if (selection) preview(selection.r, selection.lane[selection.start], true);
};
$('eraseEvent').onclick = () => {
  if (!selection) return;
  const { r, lane, start } = selection;
  remember();
  lane[start] = 0;
  focusEvent(r, start);
};
function tapPad(r, j, selectOnly = false) {
  if (placement) {
    placeAt(placement, r, j);
    return;
  }
  $('status').textContent = '';
  const lane = song.bars[page][r];
  if (!pitched(r)) {
    remember();
    lane[j] = lane[j] ? 0 : 1;
    if (lane[j] && !playing) preview(r);
    deselect();
    renderLane(r);
    wave();
    return;
  }
  const start = startAt(lane, j),
    old = lane[start];
  if (
    old &&
    (start !== j ||
      selectOnly ||
      !chordMode ||
      !chord.length ||
      (chord.length === pitches(old).length && chord.every((n) => pitches(old).includes(n))))
  ) {
    focusEvent(r, start);
    if (!playing) preview(r, old);
    return;
  }
  const incoming = selectedNotes(r);
  if (chordMode && !incoming.length) {
    say('Обери кілька клавіш або готовий акорд.');
    return;
  }
  let next = incoming;
  if (chordMode && old) {
    const notes = pitches(old);
    next = incoming.every((n) => notes.includes(n))
      ? notes.filter((n) => !incoming.includes(n))
      : [...new Set([...notes, ...incoming])];
    if (next.length > MAX_PITCHES) {
      say('В одному акорді може бути до ' + MAX_PITCHES + ' нот.');
      return;
    }
  }
  remember();
  lane[start] = makeEvent(next, spanOf(old));
  if (next.length) {
    chosen[r] = incoming[0];
    if (r !== tone) chooseTone(r, true);
    if (!playing) preview(r, lane[start]);
  }
  focusEvent(r, start);
}
function slideTo(j) {
  const { r, start, lane, event, add } = paint;
  if (pitched(r)) {
    const length = clamp(j - start + 1, 1, roomFor(lane, start));
    lane[start] = makeEvent(pitches(event), length);
    focusEvent(r, start);
  } else {
    for (let k = Math.min(j, paint.previous); k <= Math.max(j, paint.previous); k++) lane[k] = add ? 1 : 0;
    paint.previous = j;
    renderLane(r);
    wave();
  }
}
// Defer edits until a tap or a horizontal drag is established so scrolling is safe.
matrix.onpointerdown = (e) => {
  const cell = e.target.closest('.pad');
  if (!cell || e.button !== 0 || paint) return;
  e.preventDefault();
  const r = +cell.dataset.r,
    j = +cell.dataset.j,
    lane = song.bars[page][r],
    start = startAt(lane, j);
  const event = lane[start];
  const edge = cell.getBoundingClientRect().right - e.clientX;
  const resize = event && j === start + spanOf(event) - 1 && edge <= Math.min(14, cell.offsetWidth * 0.3);
  const transfer =
    !placement && !recording && pitched(r) && event && !resize
      ? transferFrom({ r, lane, start }, e.altKey || e.ctrlKey || e.metaKey)
      : null;
  const pads = [...matrix.querySelectorAll('.pad[data-r="' + r + '"]')].filter((el) => el.offsetWidth);
  paint = {
    r,
    j,
    lane,
    start,
    transfer,
    pressedAt: e.timeStamp,
    previous: j,
    add: !lane[j],
    pointer: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    positions: pads.map((el) => ({
      index: +el.dataset.j,
      center: el.getBoundingClientRect().left + el.offsetWidth / 2,
    })),
  };
  cell.setPointerCapture(e.pointerId);
};
matrix.onpointerleave = () => {
  if (!paint) clearPreview();
};
matrix.onpointermove = (e) => {
  if (placement && !paint && e.pointerType === 'mouse') {
    showDestination(e, placement);
    return;
  }
  if (paint?.pointer !== e.pointerId) return;
  const { r, start, lane, positions } = paint;
  const dx = Math.abs(e.clientX - paint.x),
    dy = Math.abs(e.clientY - paint.y);
  if (paint.transfer || placement) {
    if (!paint.moved && Math.hypot(dx, dy) < 7) return;
    paint.moved = true;
    showDestination(e, paint.transfer || placement, !!paint.transfer);
    return;
  }
  if (!paint.moved && dy > dx && dy > 8) {
    paint = null;
    return;
  }
  if (dx < 7 && !paint.moved) return;
  const j = positions.reduce((a, b) =>
    Math.abs(b.center - e.clientX) < Math.abs(a.center - e.clientX) ? b : a,
  ).index;
  if (j === (paint.target ?? paint.j)) return;
  if (!paint.moved) {
    const ns = selectedNotes(r);
    if (pitched(r) && !lane[start] && !ns.length) {
      say('Спочатку обери клавіші акорду.');
      paint = null;
      return;
    }
    remember();
    deselect();
    paint.moved = true;
    paint.event = lane[start] || makeEvent(ns);
    if (pitched(r) && !lane[start]) {
      chosen[r] = ns[0];
      if (r !== tone) chooseTone(r, true);
    }
  }
  paint.target = j;
  slideTo(j);
};
matrix.onpointerup = (e) => {
  if (paint?.pointer !== e.pointerId) return;
  const { r, j, start, lane, moved, transfer, pressedAt } = paint;
  paint = null;
  if (moved && (transfer || placement)) {
    const destination = dropTarget(e, transfer ? j - start : 0);
    clearPreview();
    if (destination) placeAt(transfer || placement, destination.r, destination.j);
    return;
  }
  if (!moved) tapPad(r, j, e.timeStamp - pressedAt >= 350);
  else if (pitched(r) && !playing) preview(r, lane[start]);
};
matrix.onpointercancel = matrix.onlostpointercapture = (e) => {
  if (paint?.pointer === e.pointerId) {
    paint = null;
    clearPreview();
  }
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
  } else if (el.classList.contains('pad') && !e.detail) tapPad(+el.dataset.r, +el.dataset.j);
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
  syncKeys();
}
compact.addEventListener('change', () => {
  keyboard();
  pages();
  showHalf();
});
function syncKeys() {
  const notes = selectedNotes();
  $('chordMode').setAttribute('aria-pressed', chordMode);
  $('singleMode').setAttribute('aria-pressed', !chordMode);
  $('chordShelf').hidden = !chordMode;
  $('listenKeys').disabled = !notes.length;
  $('picked').textContent = !notes.length
    ? 'Обери клавіші'
    : notes.length === 1
      ? labelNotes(notes)
      : displayNotes(notes);
  $('listenKeys').title = notes.length ? 'Послухати ' + labelNotes(notes) : 'Обери клавіші';
  for (const key of piano.querySelectorAll('.key')) {
    const active = notes.includes(+key.dataset.note);
    key.classList.toggle('picked', active);
    key.setAttribute('aria-pressed', active);
  }
  for (const b of document.querySelectorAll('[data-triad]'))
    b.setAttribute('aria-pressed', triad(b).join() === chord.join());
  refreshGuide();
}
function setChordMode(on) {
  $('status').textContent = '';
  if (chordMode === on) return;
  chordMode = on;
  chord = [];
  deselect();
  syncKeys();
}
$('singleMode').onclick = () => setChordMode(false);
$('chordMode').onclick = () => setChordMode(true);
$('resetKeys').onclick = () => {
  chord = [];
  deselect();
  syncKeys();
};
function triad(button) {
  return button.dataset.triad.split(',').map((x) => (octave + 1) * 12 + Number(x));
}
function audition(notes) {
  if (!notes.length) return;
  preview(tone, makeEvent(notes), true);
  notes.forEach(lightKey);
  if (recording && playing) {
    const pos = clamp(Math.round((ctx.currentTime - anchor) / step()), 0, 100000000) % size();
    const bar = Math.floor(pos / 16);
    recordEvent(song.bars[bar][tone], pos % 16, notes);
    if (bar === page) renderLane(tone);
    wave();
  }
}
$('listenKeys').onclick = () => audition(selectedNotes());
for (const b of document.querySelectorAll('[data-triad]'))
  b.onclick = () => {
    chord = triad(b);
    deselect();
    syncKeys();
    audition(chord);
  };
function changeOct(d) {
  octave = clamp(octave + d, 2, 5);
  chosen[tone] = 12 * (octave + 1) + (chosen[tone] % 12);
  chord = chord.map((n) => n + 12 * d);
  pickedByHand = true;
  deselect();
  keyboard();
}
$('higher').onclick = () => changeOct(1);
$('lower').onclick = () => changeOct(-1);
function lightKey(n) {
  const el = piano.querySelector('[data-note="' + n + '"]');
  if (el) {
    el.classList.add('lit');
    clearTimeout(el.fade);
    el.fade = setTimeout(() => el.classList.remove('lit'), 220);
  }
}
function playNote(n) {
  $('status').textContent = '';
  if (chordMode) {
    if (chord.includes(n)) chord = chord.filter((v) => v !== n);
    else if (chord.length === MAX_PITCHES) {
      say('Акорд містить до ' + MAX_PITCHES + ' нот. Торкнися вибраної клавіші, щоб зняти її.');
      return;
    } else chord = [...chord, n].sort((a, b) => a - b);
  } else {
    chosen[tone] = n;
    pickedByHand = true;
  }
  deselect();
  syncKeys();
  audition([n]);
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
  if (transferShortcut(e)) {
    e.preventDefault();
    return;
  }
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
  cancelTransfer();
  if (!pitched(tone)) tone = 4;
  chosen = song.sounds.map((id, r) => (!pitched(r) ? 1 : chosen[r] > 1 ? chosen[r] : defaultNote(id)));
  if (!chordMode || !chord.length) octave = clamp(Math.floor(chosen[tone] / 12) - 1, 2, 5);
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
      '<p>Обери клавішу й торкнися клітинки у рядку інструмента. Щоб зіграти мелодію наживо, увімкни «Запис нот».</p>',
  );
  body.querySelectorAll('[data-sel]').forEach(
    (b) =>
      (b.onclick = () => {
        deselect();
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
  cancelTransfer();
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
  noteClip = null;
  song = next;
  chordMode = false;
  chord = [];
  pickedByHand = false;
  if (bus) bus.echo.delayTime.value = step() * 3;
  half = page = current = 0;
  tone = 4;
  chosen = [1, 1, 1, 36, 60, 72, 1];
  octave = 4;
  draw();
  shut();
}
