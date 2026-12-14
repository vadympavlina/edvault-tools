'use strict';
// Only the onset is stored. Empty steps underneath a sustained note stay zero.
// Older single notes and percussion keep their numeric representation.
const MAX_PITCHES = 6;
function pitches(event) {
  return event ? event.notes || [event] : [];
}
function spanOf(event) {
  return event?.length || 1;
}
function makeEvent(notes, length = 1) {
  if (!notes.length) return 0;
  const ordered = [...new Set(notes)].sort((a, b) => a - b);
  return ordered.length === 1 && length === 1 ? ordered[0] : { notes: ordered, length };
}
function startAt(lane, step) {
  for (let i = step; i >= 0; i--) {
    if (lane[i]) return i + spanOf(lane[i]) > step ? i : step;
  }
  return step;
}
function roomFor(lane, start) {
  let end = start + 1;
  while (end < lane.length && !lane[end]) end++;
  return end - start;
}
function validLane(lane, melodic, version) {
  if (!Array.isArray(lane) || lane.length !== 16) return false;
  const note = (n) => Number.isInteger(n) && n >= 24 && n <= 108;
  return lane.every((value, i) => {
    if (value === 0) return true;
    if (!melodic) return value === 1;
    if (note(value)) return true;
    if (version !== 3 || !value || !Array.isArray(value.notes)) return false;
    const { notes, length } = value;
    return (
      notes.length > 0 &&
      notes.length <= MAX_PITCHES &&
      notes.every(note) &&
      new Set(notes).size === notes.length &&
      Number.isInteger(length) &&
      length >= 1 &&
      length <= roomFor(lane, i)
    );
  });
}
// Recording in the middle of a held note splits it at the new attack.
function recordEvent(lane, j, incoming) {
  const from = startAt(lane, j);
  if (from !== j) lane[from] = makeEvent(pitches(lane[from]), j - from);
  const merged = new Set([...pitches(lane[j]), ...incoming]);
  lane[j] = makeEvent([...merged].slice(0, MAX_PITCHES), spanOf(lane[j]));
}

// A move may overlap its own old span. A copy must fit entirely in free steps.
function fitsEvent(lane, start, event, source = null) {
  const end = start + spanOf(event);
  if (!event || start < 0 || end > lane.length) return false;
  for (let j = start; j < end; j++) {
    const owner = startAt(lane, j);
    if (lane[owner] && !(source?.lane === lane && source.start === owner)) return false;
  }
  return true;
}
