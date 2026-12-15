// Перевірка шляху від першої сцени до власного мальованого та піксельного руху.
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';
const server = await startServer(),
  browser = await launch(),
  errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(10000);
  const click = (s) => p.click(s);
  const act = (name) => click('[data-act="' + name + '"]');
  const waitFrames = (n) => p.waitForFunction((n) => document.querySelectorAll('.fr canvas').length === n, n);
  const waitApply = async () => {
    await click('[data-apply]');
    await p.waitForSelector('.motion', { state: 'detached' });
  };
  const dimensions = () =>
    p.evaluate(() => {
      const { P, S } = window.Animator;
      return [P.frames.length, P.layers.length, S.li];
    });
  await p.goto(server.url + '/animator');
  await step('Готова сцена складається з фону і героя, які можна редагувати окремо', async () => {
    await click('[data-story="0"]');
    await waitFrames(20);
    assert.deepEqual(await dimensions(), [20, 2, 1]);
    await act('play');
    await p.waitForFunction(() => Animator.app.playIndex > 1);
    await act('play');
    await act('first');
    await act('addFrame');
    assert.ok(await p.evaluate(() => Animator.P.layers[0].cells.has(Animator.P.frames[1].id)));
    await act('undo');
    await waitFrames(20);
  });
  await step('Новий герой рухається над сценою, скасування і повтор не змінюють фон', async () => {
    await act('library');
    await click('[data-asset="bee"]');
    await p.selectOption('[data-path]', 'wave');
    await click('[data-point="end"]');
    await p.locator('.motion canvas').click({ position: { x: 421, y: 120 } });
    await click('[data-preview]');
    await p.waitForTimeout(200);
    await click('[data-preview]');
    await waitApply();
    assert.deepEqual(await dimensions(), [20, 3, 2]);
    assert.equal(await p.evaluate(() => Animator.P.layers[2].cells.size), 12);
    await act('undo');
    await p.waitForFunction(() => Animator.P.layers.length === 2);
    await act('redo');
    await p.waitForFunction(() => Animator.P.layers.length === 3);
  });
  await step('Рух поточного шару створює нові кадри, а наступні лишаються на місці', async () => {
    const next = await p.evaluate(() => Animator.P.frames[1].id);
    await act('motion');
    await p.fill('[data-length]', '5');
    await waitApply();
    await waitFrames(24);
    assert.equal(await p.evaluate(() => Animator.P.frames[5].id), next);
    await act('undo');
    await waitFrames(20);
  });
  await step('Спрайт v3 з двома позами, прихованим шаром і частковою прозорістю', async () => {
    await p.evaluate(() =>
      localStorage.setItem(
        'edvault-sprites',
        JSON.stringify([
          {
            v: 3,
            name: 'Гість',
            width: 2,
            height: 2,
            fps: 8,
            palette: ['#ff0000', '#0000ff'],
            layers: [
              { frames: ['1111', '2222'], opacity: 0.5 },
              { frames: ['2222', '1111'], visible: false },
            ],
          },
        ]),
      ),
    );
    await act('library');
    await click('[data-tab="sprites"]');
    await click('[data-asset="0"]');
    await waitApply();
    assert.deepEqual(await dimensions(), [20, 4, 3]);
    const colors = await p.evaluate(async () => {
      const { P } = Animator;
      return Promise.all(
        P.frames.slice(0, 2).map(async (f) => {
          const cv = await P.layers[3].cells.get(f.id).load();
          const data = cv.getContext('2d').getImageData(0, 0, P.w, P.h).data;
          const i = data.findIndex((n, i) => i % 4 === 3 && n);
          return Array.from(data.slice(i - 3, i + 1));
        }),
      );
    });
    assert.deepEqual(colors, [
      [255, 0, 0, 128],
      [0, 0, 255, 128],
    ]);
  });
  await step('Після заміни тла, збереження та скасування відновлюється попередній малюнок', async () => {
    const pixel = () =>
      p.evaluate(async () => {
        const { P } = Animator;
        const cv = await P.layers[0].cells.get(P.frames[0].id).load();
        return Array.from(cv.getContext('2d').getImageData(0, 0, 1, 1).data);
      });
    const first = await pixel();
    await p.waitForTimeout(1800);
    await act('library');
    await click('[data-tab="settings"]');
    await click('[data-asset="space"]');
    await p.waitForSelector('.library', { state: 'detached' });
    await p.waitForTimeout(1800);
    assert.notDeepEqual(await pixel(), first);
    await act('undo');
    await p.waitForTimeout(1800);
    await p.reload();
    await waitFrames(20);
    assert.deepEqual(await pixel(), first);
    assert.deepEqual(await dimensions(), [20, 4, 3]);
  });
  await ctx.close();
  const mobile = await browser.newContext({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  });
  const q = await newPage(mobile, errors);
  q.setDefaultTimeout(8000);
  await step('Телефон 320 px, рух пальцем і перенесення кадру', async () => {
    await q.goto(server.url + '/animator');
    await q.tap('[data-go]');
    await q.tap('[data-act=library]');
    await q.tap('[data-asset=bunny]');
    const cv = q.locator('.motion canvas');
    await cv.tap({ position: { x: 120, y: 90 } });
    await q.tap('[data-apply]');
    await q.waitForSelector('.fr[data-frame="11"] canvas');
    const bad = await q.evaluate(() =>
      ['.top', '.transport', '.studio-actions'].filter((s) => {
        const el = document.querySelector(s);
        return el.scrollWidth > el.clientWidth + 1;
      }),
    );
    assert.deepEqual(bad, []);
    const id = await q.evaluate(() => Animator.P.frames[0].id);
    const box = await q.locator('.fr[data-frame="0"] .grip').boundingBox();
    const session = await mobile.newCDPSession(q);
    for (const [type, dx] of [
      ['touchStart', 0],
      ['touchMove', 50],
      ['touchMove', 92],
      ['touchEnd', 92],
    ]) {
      await session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: box.x + 14 + dx, y: box.y + 16 }],
      });
    }
    await q.waitForFunction((id) => Animator.P.frames[1].id === id, id);
  });
  await mobile.close();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
