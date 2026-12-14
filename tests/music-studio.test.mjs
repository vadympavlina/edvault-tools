import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url));
const { bank, styles, preset } = runInNewContext(read('music-studio-app/bank.js') + '\n({bank,styles,preset})');

test('Кожен стиль має власний біт, мелодію та коректний набір звуків', () => {
  assert.equal(bank.size, 36);
  assert.equal(styles.length, 16);
  const beats = new Set();
  for (const i of styles.keys()) {
    const s = preset(i);
    assert.equal(s.bars.length, 4);
    assert.equal(s.sounds[6], 'voice');
    assert.equal(s.muted.length, s.sounds.length);
    assert.equal(s.levels.length, s.sounds.length);
    assert.ok(s.bpm >= 55 && s.bpm <= 180);
    beats.add(JSON.stringify(s.bars[0].slice(0, 3)));
    for (const bar of s.bars) {
      assert.equal(bar.length, 7);
      for (let r = 0; r < 6; r++) {
        assert.equal(bank.get(s.sounds[r]).pitched, r >= 3);
        assert.equal(bar[r].length, 16);
        assert.ok(bar[r].some(Boolean));
        assert.ok(
          bar[r].every((n) => n === 0 || (Number.isInteger(n) && (r < 3 ? n === 1 : n >= 24 && n <= 108))),
        );
      }
      assert.deepEqual([...bar[6]], Array(16).fill(0));
    }
  }
  assert.equal(beats.size, 16);
});
test('Порожній проєкт і шаблони незалежні', () => {
  const s = preset(-1);
  assert.ok(s.bars.flat(2).every((x) => x === 0));
  s.bars[0][0][0] = 1;
  assert.equal(s.bars[0][1][0], 0);
  assert.equal(preset(-1).bars[0][0][0], 0);
});
test('Окремі іконки та зображення посилання', () => {
  const html = read('music-studio.html').toString();
  for (const path of [
    'icons/music-studio.ico',
    'icons/music-studio.svg',
    'icons/music-studio-180.png',
    'assets/og/tool-music-studio.png',
  ]) {
    assert.ok(html.includes(path));
    assert.ok(read(path).length > 200);
  }
  const png = read('assets/og/tool-music-studio.png');
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

const { makeEvent, startAt, roomFor, recordEvent, validLane } = runInNewContext(
  read('music-studio-app/score.js') + '\n({makeEvent,startAt,roomFor,recordEvent,validLane})',
);
test('Акорд займає кілька кроків без повторних атак і не перекриває наступну ноту', () => {
  const lane = Array(16).fill(0);
  lane[1] = makeEvent([67, 60, 64, 60], 5);
  lane[6] = 72;
  assert.deepEqual([...lane[1].notes], [60, 64, 67]);
  assert.equal(startAt(lane, 5), 1);
  assert.equal(startAt(lane, 6), 6);
  assert.equal(roomFor(lane, 1), 5);
  assert.equal(validLane(lane, true, 3), true);
  assert.equal(validLane(lane, true, 2), false);
  assert.equal(validLane(lane, false, 3), false);
  lane[1].length = 6;
  assert.equal(validLane(lane, true, 3), false);
});
test('Одночасні натискання записуються в акорд, наступна атака завершує довгу ноту', () => {
  const lane = Array(16).fill(0);
  lane[0] = makeEvent([36], 9);
  recordEvent(lane, 5, [60, 64]);
  recordEvent(lane, 5, [67]);
  assert.equal(lane[0].length, 5);
  assert.deepEqual([...lane[5].notes], [60, 64, 67]);
  assert.equal(validLane(lane, true, 3), true);
  assert.equal(makeEvent([67]), 67);
  assert.equal(makeEvent([]), 0);
});
test('Імпорт не приймає недопустимі ноти, дублікати й вихід за межі такту', () => {
  const lane = Array(16).fill(0);
  for (const notes of [[], [60, 60], [61.5], [null], [109], [23], [60, 61, 62, 63, 64, 65, 66]]) {
    lane[15] = { notes, length: 1 };
    assert.equal(validLane(lane, true, 3), false);
  }
  for (const length of [0, 2, 1.5, '1']) {
    lane[15] = { notes: [60], length };
    assert.equal(validLane(lane, true, 3), false);
  }
});
test('Рух може перетинати власну тривалість, вставка не може займати ноти чи їхні хвости', () => {
  const fits = runInNewContext(read('music-studio-app/score.js') + '\nfitsEvent');
  const lane = Array(16).fill(0);
  const event = makeEvent([60, 64, 67], 3);
  lane[3] = event;
  lane[9] = makeEvent([71], 2);
  const source = { lane, start: 3 };
  assert.ok(fits(lane, 4, event, source));
  assert.ok(fits(lane, 2, event, source));
  assert.ok(!fits(lane, 4, event));
  assert.ok(!fits(lane.slice(), 4, event, source));
  assert.ok(!fits(lane, 7, event, source));
  assert.ok(!fits(lane, 10, 60));
  assert.ok(fits(lane, 13, event));
  assert.ok(!fits(lane, 14, event));
  assert.ok(!fits(lane, -1, event));
});
