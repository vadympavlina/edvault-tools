'use strict';
// Auditions use an isolated channel and never replace the edited track.
let auditionBus, auditionTimer, auditionButton;
function stopAudition() {
  clearTimeout(auditionTimer);
  if (auditionButton) {
    auditionButton.setAttribute('aria-pressed', 'false');
    auditionButton.innerHTML = icon('play');
    auditionButton = null;
  }
  if (auditionBus) {
    const old = auditionBus;
    old.master.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
    setTimeout(() => {
      old.master.disconnect();
      old.echo.disconnect();
    }, 50);
    auditionBus = null;
  }
}
function listen(id) {
  unlock();
  stopAudition();
  auditionBus = mixer(ctx, volume);
  const n = defaultNote(id);
  synth(ctx, auditionBus, id, n, ctx.currentTime + 0.01, 80);
  if (bank.get(id).pitched) synth(ctx, auditionBus, id, n + 7, ctx.currentTime + 0.27, 64);
}
function auditionStyle(i, b) {
  const same = auditionButton === b;
  stopAudition();
  if (same) return;
  unlock();
  const demo = preset(i),
    beat = 15 / demo.bpm;
  auditionBus = mixer(ctx, volume, beat);
  const when = ctx.currentTime + 0.02;
  for (let j = 0; j < 32; j++) fire(ctx, auditionBus, j, when + j * beat, demo);
  auditionButton = b;
  b.setAttribute('aria-pressed', 'true');
  b.innerHTML = icon('stop');
  auditionTimer = setTimeout(stopAudition, 32 * beat * 1000 + 130);
}
function openLibrary(title, top, footer) {
  if (playing) halt(false);
  popup(
    title,
    '<div class="libTop">' + top + '</div><div id="choices"></div><div class="libBottom">' + footer + '</div>',
    stopAudition,
  );
  modal.className = 'library';
}
function openSounds(target) {
  const add = target === -1;
  let row = target,
    selected = add ? null : song.sounds[row];
  const chooser = visibleRows()
    .filter((r) => r !== 6)
    .map(
      (r) =>
        '<option value="' +
        r +
        '" ' +
        (r === row ? 'selected' : '') +
        '>' +
        (r > 6 ? r : r + 1) +
        ' · ' +
        soundName(r) +
        '</option>',
    )
    .join('');
  openLibrary(
    add ? 'Нова доріжка' : 'Бібліотека звуків',
    (add ? '' : '<label for="target">Доріжка</label><select id="target">' + chooser + '</select>') +
      '<p>Натисни на звук, щоб послухати.</p>',
    '<button id="drop" class="danger" hidden>Видалити</button><button id="apply" class="primary grow"></button>',
  );
  const apply = $('apply');
  function update() {
    $('drop').hidden = row < 7;
    apply.disabled = !selected;
    apply.textContent = (add ? 'Додати' : 'Вибрати') + (selected ? ' · ' + bank.get(selected).name : ' звук');
    body
      .querySelectorAll('[data-sound]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.sound === selected));
  }
  function options() {
    $('choices').innerHTML = groups
      .map(([group, art, color, items]) => {
        if (!add && bank.get(Object.keys(items)[0]).pitched !== pitched(row)) return '';
        return (
          '<section><h3>' +
          group +
          '</h3><div class="soundSet">' +
          Object.entries(items)
            .map(
              ([id, name]) =>
                '<button data-sound="' +
                id +
                '" style="--swatch:' +
                color +
                '"><i>' +
                icon('play') +
                '</i>' +
                name +
                '</button>',
            )
            .join('') +
          '</div></section>'
        );
      })
      .join('');
    $('choices').scrollTop = 0;
    update();
    if (selected) {
      const active = $('choices').querySelector('[aria-pressed=true]');
      if (active) active.scrollIntoView({ block: 'nearest' });
    }
  }
  options();
  if (!add)
    $('target').onchange = (e) => {
      stopAudition();
      row = +e.target.value;
      selected = song.sounds[row];
      options();
    };
  $('choices').onclick = (e) => {
    const b = e.target.closest('[data-sound]');
    if (!b) return;
    selected = b.dataset.sound;
    listen(selected);
    update();
  };
  apply.onclick = () => {
    if (!selected) return;
    if (add) {
      if (song.sounds.length >= MAX_TRACKS) return;
      remember();
      row = song.sounds.length;
      song.sounds.push(selected);
      song.levels.push(70);
      song.muted.push(false);
      song.bars.forEach((b) => b.push(Array(16).fill(0)));
    } else if (song.sounds[row] !== selected) {
      remember();
      song.sounds[row] = selected;
    }
    chosen[row] = pitched(row) ? defaultNote(selected) : 1;
    if (pitched(row)) tone = row;
    shut();
    draw();
    if (add) {
      matrix.querySelector('[data-track="' + row + '"]').scrollIntoView({ block: 'nearest' });
      say(soundName(row) + ' · торкнися порожніх клітинок у новому рядку');
    }
  };
  $('drop').onclick = () => {
    if (row < 7) return;
    remember();
    for (const list of [song.sounds, song.levels, song.muted, chosen, ...song.bars]) list.splice(row, 1);
    tone = tone === row ? 4 : tone > row ? tone - 1 : tone;
    shut();
    draw();
    say('Доріжку видалено. Можна скасувати стрілкою вгорі.');
  };
}
$('sounds').onclick = () => openSounds(tone);
$('extra').onclick = () => openSounds(-1);
$('styles').onclick = () => {
  openLibrary(
    'Готові стилі',
    '<p>Послухай два такти кнопкою ▶. Натисни назву, щоб відкрити стиль замість поточного треку.</p>',
    '<button id="blank" class="grow">' + icon('plus') + 'Почати з нуля</button>',
  );
  $('choices').className = 'styles';
  $('choices').innerHTML = styles
    .map(([title, bpm, genre], i) => {
      const c = colors[[5, 4, 3, 0, 7, 8, 1, 10][i % 8]];
      return (
        '<div class="styleCard" style="--swatch:' +
        c +
        '"><button data-listen="' +
        i +
        '" aria-pressed="false" aria-label="Послухати · ' +
        title +
        '">' +
        icon('play') +
        '</button>' +
        '<button data-style="' +
        i +
        '"><span>' +
        title +
        '<small>' +
        genre +
        ' · ' +
        bpm +
        ' BPM</small></span>' +
        icon('right') +
        '</button></div>'
      );
    })
    .join('');
  $('choices').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-listen')) auditionStyle(+b.dataset.listen, b);
    if (b.hasAttribute('data-style')) {
      replaceSong(preset(+b.dataset.style));
      start();
    }
  };
  $('blank').onclick = () => replaceSong(preset(-1));
};
