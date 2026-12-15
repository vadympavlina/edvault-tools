import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(),
  browser = await launch(),
  errors = [];
try {
  for (const width of [390, 1366]) {
    const mobile = width < 900;
    const ctx = await browser.newContext({ viewport: { width, height: 820 }, isMobile: mobile, hasTouch: mobile });
    const p = await newPage(ctx, errors);
    p.setDefaultTimeout(3600);
    const tap = (s) => (mobile ? p.tap(s) : p.click(s));
    const state = () => p.evaluate(() => window.__spriteEditor.state);
    const tab = (name) => tap(mobile ? '[data-panel=' + name + ']' : '#rp-tabs [data-tab=' + name + ']');
    const paint = async (x, y) => {
      const { view: v } = await state();
      const r = await p.locator('#pixel-canvas').boundingBox();
      const point = [r.x + v.ox + (x + 0.5) * v.zoom, r.y + v.oy + (y + 0.5) * v.zoom];
      if (mobile) await p.touchscreen.tap(...point);
      else await p.mouse.click(...point);
    };
    const download = async () => {
      const [dl] = await Promise.all([p.waitForEvent('download'), tap('#modal [data-ok]')]);
      return readFile(await dl.path());
    };
    await p.goto(server.url + '/pixel-editor');
    await step(width + ' · новий малюнок, палітра та мазок', async () => {
      assert.equal(await p.locator('[data-starter]').count(), 4);
      await tap('#add-tile');
      await tap('#modal [data-ok]');
      await tab('color');
      await tap('#palette-grid .swatch');
      await paint(4, 8);
      await paint(5, 8);
      assert.equal((await state()).frames[0].filter(Boolean).length, 2);
      await tab('layers');
      await tap('#layer-add');
      if (mobile) await tap('#close-panel');
      await paint(6, 8);
      assert.equal((await state()).layers.length, 2);
    });
    await step(width + ' · рух на одному шарі, повне скасування, повтор і пауза', async () => {
      const initial = await state();
      await tap('#motion');
      await tap('[data-motion=jump]');
      await tap('#modal [data-ok]');
      const animated = await state();
      assert.equal(animated.frames.length, 8);
      assert.notDeepEqual(animated.frames[4], initial.frames[0]);
      for (const cel of animated.layers[0].cels) assert.deepEqual(cel, initial.layers[0].cels[0]);
      assert.equal(await p.getAttribute('#play-btn', 'aria-pressed'), 'true');
      await tap('#play-btn');
      await tap('#undo-btn');
      assert.deepEqual((await state()).frames, initial.frames);
      await tap('#redo-btn');
      assert.deepEqual((await state()).frames, animated.frames);
    });
    await step(width + ' · копія, переміщення, швидкість і відновлення після перезавантаження', async () => {
      await tap('#copy-frame');
      const s = await state();
      assert.equal(s.frames.length, 9);
      assert.deepEqual(s.frames[1], s.frames[0]);
      await tap('#frame-more');
      await p.getByText('Перемістити праворуч', { exact: true }).click();
      assert.equal((await state()).cur, 2);
      await tap('#timing');
      await tap('[data-fps="4"]');
      await tap('#modal [data-ok]');
      await tap('#undo-btn');
      assert.match(await p.innerText('#timing'), /^8 /);
      await tap('#redo-btn');
      const saved = await state();
      await tap('#back-btn');
      await p.reload();
      await tap('.tool-card');
      assert.deepEqual((await state()).frames, saved.frames);
      assert.match(await p.innerText('#timing'), /^4 /);
    });
    await step(width + ' · декодування GIF і перевірка обох шарів PNG', async () => {
      await tap('#export-btn');
      await tap('#ex-scale [data-s="1"]');
      const gif = await download();
      const info = await p.evaluate(async (bytes) => {
        const decoder = new ImageDecoder({ data: new Uint8Array(bytes), type: 'image/gif' });
        await decoder.tracks.ready;
        const { image } = await decoder.decode({ frameIndex: 8 });
        const result = [decoder.tracks.selectedTrack.frameCount, image.duration];
        image.close();
        decoder.close();
        return result;
      }, Array.from(gif));
      assert.deepEqual(info, [9, 250000]);
      await tap('#ex-kind [data-k=png]');
      const png = await download();
      assert.equal(
        await p.evaluate(async (bytes) => {
          const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
          const ctx = new OffscreenCanvas(16, 16).getContext('2d');
          ctx.drawImage(image, 0, 0);
          return ctx.getImageData(0, 0, 16, 16).data.filter((v, i) => i % 4 === 3 && v > 0).length;
        }, Array.from(png)),
        3,
      );
      await tap('#modal [data-x]');
    });
    await step(width + ' · стара копія, пошкоджений імпорт та готове лисеня', async () => {
      await tap('#back-btn');
      await p.evaluate(async () => {
        const load = async (sprite) =>
          window.__spriteEditor.importBackup(new File([JSON.stringify(sprite)], 'a.json'));
        await load({ gridSize: 2, pixels: ['#112233', null, null, null], name: 'Давній' });
        await load({ v: 2, width: 2, height: 2, frames: ['1'], palette: ['#112233'] });
      });
      assert.equal(await p.locator('.tool-card').count(), 2);
      await p.getByText('Давній', { exact: true }).click();
      assert.equal((await state()).frames[0][0], '#112233');
      await tap('#back-btn');
      await tap('[data-starter=fox]');
      assert.equal((await state()).frames.length, 8);
    });
    await step(width + ' · перефарбування всіх кадрів та скасування', async () => {
      await tab('color');
      const initial = await state();
      await tap('#repaint');
      await tap('#paint-old [data-paint="#ff892e"]');
      await tap('#paint-new [data-paint="#4f6bf4"]');
      await tap('#modal [data-ok]');
      const painted = await state();
      assert.ok(painted.frames.every((f) => !f.includes('#ff892e') && f.includes('#4f6bf4')));
      await tap('#undo-btn');
      assert.deepEqual((await state()).frames, initial.frames);
    });
    await ctx.close();
  }
  await step('Спрайт · консоль без помилок', () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
