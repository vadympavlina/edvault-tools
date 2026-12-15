import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const motion = runInNewContext(
  readFileSync(new URL('../pixel-editor-app/motion.js', import.meta.url), 'utf8') + ';SpriteMotion',
);

test('Кожен шаблон відкривається незалежною копією з вісьмома кадрами', () => {
  for (const { id } of motion.designs) {
    const a = motion.starter(id),
      b = motion.starter(id);
    assert.equal(a.frames.length, 8);
    assert.ok(new Set(a.frames.map((f) => f.pixels.join())).size > 1);
    assert.notEqual(a.frames[0].pixels, b.frames[0].pixels);
    for (const { pixels } of a.frames) {
      assert.equal(pixels.length, a.width * a.height);
      assert.ok(pixels.every((c) => c === null || /^#[a-f0-9]{6}$/i.test(c)));
    }
  }
});

test('Рух зберігає розміри, перший кадр і незалежність усіх поз на прямокутному полотні', () => {
  for (const kind of Object.keys(motion.names)) {
    const src = Array(15).fill(null);
    src[7] = '#ffffff';
    const frames = motion.poses(Object.freeze(src), 3, 5, kind, 20);
    assert.equal(new Set(frames).size, 8);
    assert.deepEqual(frames[0], src);
    assert.ok(frames.every((frame) => frame.length === 15 && frame.filter(Boolean).length === 1));
  }
});

test('Погойдування та політ не переносять крайні пікселі через межу', () => {
  const src = ['#ffffff', null, null, null, null, '#123456'];
  for (const kind of ['swing', 'float']) {
    const frames = motion.poses(src, 3, 2, kind, 3);
    for (const frame of frames) assert.equal(frame.join(), src.join());
  }
});

test('Порожній шар не створює порожню анімацію', () => {
  assert.equal(motion.poses(Array(16).fill(null), 4, 4, 'jump', 2).length, 0);
});
