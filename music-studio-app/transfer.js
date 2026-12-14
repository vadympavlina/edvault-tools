'use strict';

// The clipboard is local to the project. A pending move still owns its original
// cells until a valid destination is committed, including across page changes.
let noteClip = null,
  placement = null;
function currentSource(source) {
  return (
    source && song.bars.some((bar) => bar.includes(source.lane)) && source.lane[source.start] === source.event
  );
}
function transferFrom(source, copy) {
  const event = source.lane[source.start];
  return { event, source: copy ? null : { ...source, event } };
}
function canPlace(item, r, j) {
  return pitched(r) && fitsEvent(song.bars[page][r], j, item.event, item.source);
}
function clearPreview() {
  $('dragNote').hidden = true;
  matrix.querySelectorAll('.landing,.blocked').forEach((el) => el.classList.remove('landing', 'blocked'));
}
function cancelTransfer() {
  if (placement) paint = null;
  placement = null;
  clearPreview();
  matrix.querySelectorAll('.available,.origin').forEach((el) => el.classList.remove('available', 'origin'));
}
function updateActions(editing) {
  if (recording || (placement?.source && !currentSource(placement.source))) cancelTransfer();
  const choosing = !!placement;
  $('placing').hidden = !choosing;
  $('noteActions').hidden = recording || choosing || (!editing && !noteClip);
  $('moveEvent').hidden = $('copyEvent').hidden = !editing;
  $('pasteEvent').hidden = !noteClip;
  if (!choosing) return;
  $('tipLine').hidden = $('lengthTools').hidden = true;
  $('placeHint').textContent =
    (placement.source ? 'Перенести' : 'Вставити') +
    ' · ' +
    stepsText(spanOf(placement.event)) +
    ' — обери підсвічену клітинку';
  const source = placement.source;
  for (const cell of matrix.querySelectorAll('.melody .pad')) {
    const r = +cell.dataset.r,
      j = +cell.dataset.j;
    const origin = source?.lane === song.bars[page][r] && startAt(source.lane, j) === source.start;
    cell.classList.toggle('origin', origin);
    cell.classList.toggle('available', canPlace(placement, r, j) && !(origin && j === source.start));
  }
}
function beginPlacement(item) {
  if (!item || recording || paint) return;
  cancelTransfer();
  placement = item;
  $('status').textContent = '';
  refreshGuide();
}
function copySelection() {
  if (!selection || recording || paint) return;
  const event = selection.lane[selection.start];
  noteClip = makeEvent(pitches(event), spanOf(event));
  beginPlacement({ event: noteClip });
}
$('moveEvent').onclick = () => {
  if (selection) beginPlacement(transferFrom(selection, false));
};
$('copyEvent').onclick = copySelection;
$('pasteEvent').onclick = () => {
  if (noteClip) beginPlacement({ event: noteClip });
};
$('cancelPlace').onclick = () => {
  cancelTransfer();
  refreshGuide();
};

function placeAt(item, r, j) {
  clearPreview();
  const { source, event } = item;
  if (recording || (source && !currentSource(source))) {
    cancelTransfer();
    refreshGuide();
    return;
  }
  if (!canPlace(item, r, j)) {
    say(
      !pitched(r)
        ? 'Обери рядок мелодичного інструмента.'
        : 'Потрібно вільне місце на ' + stepsText(spanOf(event)) + '.',
    );
    return;
  }
  const lane = song.bars[page][r];
  $('status').textContent = '';
  cancelTransfer();
  if (source?.lane === lane && source.start === j) {
    focusEvent(r, j);
    return;
  }
  remember();
  if (source) source.lane[source.start] = 0;
  lane[j] = makeEvent(pitches(event), spanOf(event));
  if (source && song.bars[page][source.r] === source.lane && source.r !== r) renderLane(source.r);
  focusEvent(r, j);
  if (!playing) preview(r, event);
}

function dropTarget(e, offset = 0) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  let cell = el?.closest('.pad');
  // Small gaps between steps belong to the nearer of their two neighbours.
  if (!cell && el?.matches('.group,.row')) {
    let distance = Infinity;
    for (const pad of el.querySelectorAll('.pad')) {
      const rect = pad.getBoundingClientRect();
      if (!rect.width) continue;
      const dx = Math.abs(e.clientX - rect.left - rect.width / 2);
      if (dx < distance && dx < rect.width / 2 + 8) {
        distance = dx;
        cell = pad;
      }
    }
  }
  if (!cell) return null;
  return { r: +cell.dataset.r, j: +cell.dataset.j - offset };
}
function showDestination(e, item, dragging = false) {
  const offset = dragging ? paint.j - paint.start : 0;
  const dest = dropTarget(e, offset);
  const allowed = dest && canPlace(item, dest.r, dest.j);
  const len = spanOf(item.event);
  matrix.querySelectorAll('.landing,.blocked').forEach((el) => el.classList.remove('landing', 'blocked'));
  if (dest) {
    for (const cell of matrix.querySelectorAll('.pad[data-r="' + dest.r + '"]')) {
      const index = +cell.dataset.j;
      if (index >= dest.j && index < dest.j + len) cell.classList.add(allowed ? 'landing' : 'blocked');
    }
  }
  if (!dragging) return;
  const tag = $('dragNote');
  tag.hidden = false;
  tag.classList.toggle('invalid', !allowed);
  tag.textContent = !dest
    ? 'Відпусти, щоб скасувати'
    : !allowed
      ? 'Тут не вміститься'
      : (item.source ? 'Перенести' : 'Копія') +
        ' · ' +
        soundName(dest.r) +
        ' · ' +
        (dest.j + 1) +
        (len > 1 ? '–' + (dest.j + len) : '');
  tag.style.left = clamp(e.clientX, tag.offsetWidth / 2 + 6, innerWidth - tag.offsetWidth / 2 - 6) + 'px';
  tag.style.top = (e.clientY < 85 ? e.clientY + 37 : e.clientY - 65) + 'px';
}
function transferShortcut(e) {
  if (e.code === 'Escape' && (placement || paint?.transfer)) {
    paint = null;
    cancelTransfer();
    refreshGuide();
    return true;
  }
  if (recording || paint) return false;
  if (e.ctrlKey || e.metaKey) {
    if (e.code === 'KeyC' && selection) {
      copySelection();
      return true;
    }
    if (e.code === 'KeyV' && noteClip) {
      const target = matrix.querySelector('.pad:hover') || e.target.closest('.pad');
      const item = { event: noteClip };
      if (target) placeAt(item, +target.dataset.r, +target.dataset.j);
      else beginPlacement(item);
      return true;
    }
  } else if (selection && !placement && (e.code === 'Delete' || e.code === 'Backspace')) {
    $('eraseEvent').click();
    return true;
  }
  return false;
}
