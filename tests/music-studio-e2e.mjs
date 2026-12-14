import { startServer, newPage, step } from './_harness.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
});
const server = await startServer(),
  errors = [];
try {
  for (const width of [1366, 390, 320]) {
    const mobile = width < 800;
    const ctx = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 800 },
      isMobile: mobile,
      hasTouch: mobile,
      acceptDownloads: true,
    });
    const p = await newPage(ctx, errors);
    p.setDefaultTimeout(6000);
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const hit = (s) => (mobile ? p.tap(s) : p.click(s));
    const load = () => p.goto(server.url + '/music-studio');
    const save = async (selector) => {
      const [file] = await Promise.all([p.waitForEvent('download'), hit(selector)]);
      return readFile(await file.path());
    };
    await step(width + ' · пошук у каталозі й відкриття', async () => {
      await p.goto(server.url + '/catalog');
      await p.fill('[data-q]', 'музична студія');
      await hit('a[href="music-studio"]');
      await p.waitForSelector('.pad');
      assert.equal(await p.locator('.pad:visible').count(), mobile ? 48 : 96);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    });
    await step(width + ' · прослуховування без заміни, новий стиль і такти', async () => {
      const before = await p.evaluate(() => snap());
      await hit('#styles');
      assert.equal(await p.locator('[data-style]').count(), 16);
      await hit('[data-listen="6"]');
      await hit('[data-listen="10"]');
      await hit('#close');
      assert.equal(await p.evaluate(() => snap()), before);
      await hit('#styles');
      await hit('[data-style="12"]');
      await p.waitForFunction(() => current >= 2);
      await hit('#stop');
      await hit('#add');
      assert.equal(await p.locator('[data-page]').count(), 5);
      if (mobile) {
        await hit('#quick');
        await hit('[data-index="2"]');
      }
      await hit('#more');
      await hit('#deleteBar');
      assert.equal(await p.locator('[data-page]').count(), 4);
      await hit('#styles');
      await hit('#blank');
      assert.equal(await p.locator('.pad[aria-pressed=true]').count(), 0);
    });
    const cell = (j) => '.pad[data-r="4"][data-j="' + j + '"]';
    const key = (n) => '.key[data-note="' + n + '"]';
    const readNote = (j) => p.evaluate((i) => song.bars[0][4][i], j);
    const drag = async (from, to, dy = 0, edge = false, row = 4) => {
      await p.locator(cell(from)).scrollIntoViewIfNeeded();
      const a = await p.locator(cell(from)).boundingBox(),
        b = await p.locator(pad(row, to)).boundingBox();
      dy += b.y - a.y;
      const x = a.x + a.width * (edge ? 0.9 : 0.5),
        y = a.y + a.height / 2,
        end = b.x + b.width / 2;
      if (mobile) {
        const cdp = await ctx.newCDPSession(p);
        const move = (type, t) =>
          cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: type === 'touchEnd' ? [] : [{ x: x + (end - x) * t, y: y + dy * t }],
          });
        await move('touchStart', 0);
        for (let i = 1; i <= 6; i++) await move('touchMove', i / 6);
        await move('touchEnd', 1);
        await cdp.detach();
      } else {
        await p.mouse.move(x, y);
        await p.mouse.down();
        await p.mouse.move(end, y + dy, { steps: 8 });
        await p.mouse.up();
      }
    };
    const pad = (r, j) => '.pad[data-r="' + r + '"][data-j="' + j + '"]';
    await step(width + ' · клавіша, клітинка, тривалість і сусідні ноти', async () => {
      if (mobile) {
        await drag(1, 1, -100);
        assert.equal(await readNote(1), 0);
        await p.evaluate(() => window.scrollTo(0, 0));
      }
      await hit(key(64));
      await hit(cell(1));
      assert.equal(await p.locator('dialog[open]').count(), 0);
      assert.equal(await readNote(1), 64);
      assert.equal(await p.getAttribute(cell(1), 'data-letter'), 'E');
      await hit(cell(1));
      assert.equal(await readNote(1), 64);
      await hit('#eraseEvent');
      assert.equal(await readNote(1), 0);
      await hit(cell(6));
      await drag(1, 7);
      assert.deepEqual(await readNote(1), { notes: [64], length: 5 });
      assert.equal(await readNote(6), 64);
      assert.ok(await p.isDisabled('#longer'));
      await drag(5, 3, 0, true);
      assert.deepEqual(await readNote(1), { notes: [64], length: 3 });
      await hit('#undo');
      assert.deepEqual(await readNote(1), { notes: [64], length: 5 });
      await hit('#redo');
      await hit(cell(2));
      await hit('#shorter');
      await hit('#shorter');
      assert.equal(await readNote(1), 64);
      await hit('#eraseEvent');
      assert.equal(await readNote(1), 0);
      await hit(cell(6));
      await hit('#eraseEvent');
      await hit('[data-r="1"][data-j="2"]');
      assert.equal(await p.evaluate(() => song.bars[0][1][2]), 1);
      await hit('[data-r="1"][data-j="2"]');
    });
    await step(width + ' · власні та готові акорди, перехід через крок 8, файл проєкту', async () => {
      await hit('#chordMode');
      for (const n of [60, 64, 67]) await hit(key(n));
      assert.equal(await p.locator('.key.picked').count(), 3);
      await hit('#listenKeys');
      await hit(cell(1));
      assert.deepEqual(await readNote(1), { notes: [60, 64, 67], length: 1 });
      await hit('#resetKeys');
      await hit(key(71));
      await hit(cell(1));
      assert.deepEqual(await readNote(1), { notes: [60, 64, 67, 71], length: 1 });
      await hit(cell(1));
      await drag(1, 4, 0, true);
      const triad = { notes: [60, 64, 67], length: 4 };
      assert.deepEqual(await readNote(1), triad);
      await hit('[data-triad="2,5,9"]');
      await hit(cell(7));
      await hit('#longer');
      if (mobile) await hit('#right');
      assert.ok(await p.locator(cell(8) + '.held').isVisible());
      assert.deepEqual(await readNote(7), { notes: [62, 65, 69], length: 2 });
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
      await hit('#project');
      const buffer = await save('#save');
      assert.equal(JSON.parse(buffer).edvaultMusic, 3);
      await hit('#clear');
      await hit('#project');
      await p.setInputFiles('#load', { name: 'chords.edmusic', mimeType: 'application/json', buffer });
      await p.waitForSelector('.stacked');
      assert.deepEqual(await readNote(1), triad);
      await hit('#styles');
      await hit('#blank');
    });
    const noteAt = (r, j, bar = 0) => p.evaluate(([r, j, b]) => song.bars[b][r][j], [r, j, bar]);
    await step(width + ' · переміщення без втрат, зайняті місця і скасування', async () => {
      await hit(key(64));
      await hit(cell(1));
      await drag(1, 3);
      assert.equal(await readNote(1), 0);
      assert.equal(await readNote(3), 64);
      await drag(3, 5, 0, true);
      const held = { notes: [64], length: 3 };
      assert.deepEqual(await readNote(3), held);
      await drag(3, 4);
      assert.deepEqual(await readNote(4), held);
      await hit('#undo');
      assert.deepEqual(await readNote(3), held);
      await hit('#redo');
      await hit(cell(2));
      const before = await p.evaluate(() => snap());
      await drag(4, 1);
      assert.equal(await p.evaluate(() => snap()), before);
      await drag(4, 0, 0, false, 2);
      assert.equal(await p.evaluate(() => snap()), before);
      await drag(5, 2, 0, false, 5);
      assert.equal(await readNote(4), 0);
      assert.deepEqual(await noteAt(5, 1), held);
      await hit('#undo');
      assert.equal(await p.evaluate(() => snap()), before);
      await hit('#clear');
    });
    await step(width + ' · акорди між тактами, незалежні копії та повторна вставка', async () => {
      await hit('#add');
      await hit('#stop');
      await hit('#chordMode');
      await hit('[data-triad="0,4,7"]');
      await drag(0, 2);
      const triad = { notes: [60, 64, 67], length: 3 };
      await drag(0, 2, 0, false, 5);
      assert.equal(await readNote(0), 0);
      assert.deepEqual(await noteAt(5, 2), triad);
      await hit('#copyEvent');
      assert.ok(await p.isVisible('#placeHint'));
      await hit(pad(5, 1));
      assert.deepEqual(await noteAt(5, 2), triad);
      assert.ok(await p.isVisible('#placeHint'));
      await hit(cell(3));
      assert.deepEqual(await readNote(3), triad);
      await hit('#shorter');
      assert.equal((await readNote(3)).length, 2);
      assert.deepEqual(await noteAt(5, 2), triad);
      await hit('#pasteEvent');
      if (mobile) await hit('#right');
      await hit(cell(15));
      assert.equal(await readNote(15), 0);
      await hit(cell(10));
      assert.deepEqual(await readNote(10), triad);
      await hit('#moveEvent');
      if (mobile) {
        await hit('#quick');
        await hit('[data-index="1"]');
      } else await hit('[data-page="1"]');
      await hit(pad(3, 1));
      assert.equal(await readNote(10), 0);
      assert.deepEqual(await noteAt(3, 1, 1), triad);
      await hit('#undo');
      assert.deepEqual(await readNote(10), triad);
      assert.equal(await noteAt(3, 1, 1), 0);
      await hit('#pasteEvent');
      await hit('#cancelPlace');
      assert.ok(await p.isHidden('#placeHint'));
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
      await hit('#styles');
      await hit('#blank');
      assert.ok(await p.isHidden('#pasteEvent'));
    });
    if (!mobile)
      await step('Ctrl+C/V, ⌘C/V, скасування перетягування і видалення', async () => {
        await hit(key(64));
        await hit(cell(1));
        for (const [i, modifier] of ['Control', 'Meta'].entries()) {
          await p.keyboard.press(modifier + '+c');
          await p.hover(cell(4 + i));
          await p.keyboard.press(modifier + '+v');
          assert.equal(await readNote(4 + i), 64);
        }
        await p.hover(cell(5));
        await p.mouse.down();
        await p.hover(cell(7));
        assert.ok(await p.isVisible('#dragNote'));
        await p.keyboard.press('Escape');
        await p.mouse.up();
        assert.equal(await readNote(5), 64);
        assert.equal(await readNote(7), 0);
        await p.keyboard.press('Delete');
        assert.equal(await readNote(5), 0);
        await hit('#styles');
        await hit('#blank');
      });
    await step(width + ' · нота лишається в обраному такті під час відтворення', async () => {
      await hit('#add');
      await hit('#stop');
      await hit('#play');
      await hit('.pad[data-r="3"][data-j="0"]');
      await p.waitForFunction(() => page === 1);
      await hit('#stop');
      assert.deepEqual(await p.evaluate(() => song.bars.map((bar) => bar[3][0])), [36, 0]);
      await hit('#styles');
      await hit('#blank');
    });
    await step(width + ' · доріжки, гучність, запис мелодії та скасування', async () => {
      await hit('[data-track="0"]');
      await hit('[data-sound="bongo"]');
      await hit('#apply');
      await hit('.pad[data-r="0"][data-j="1"]');
      await hit('#sounds');
      await hit('[data-sound="guitar"]');
      await hit('#apply');
      await hit('#extra');
      assert.equal(await p.locator('[data-sound]').count(), 36);
      await hit('[data-sound="kalimba"]');
      await hit('#apply');
      await hit(key(64));
      await hit('.pad[data-r="7"][data-j="2"]');
      assert.equal(await p.evaluate(() => song.bars[0][7][2]), 64);
      await hit('#undo');
      await hit('#redo');
      await hit('#instrument');
      await hit('[data-sel="7"]');
      await hit('#noteRec');
      await hit('.key[data-note="67"]');
      await hit('#noteRec');
      assert.ok(await p.evaluate(() => song.bars[0][7].includes(67)));
      await hit('#mix');
      await hit('[data-solo="7"]');
      await hit('[data-solo="7"]');
      await hit('#mixDone');
      if (mobile) {
        await hit('#right');
        await hit('.pad[data-r="0"][data-j="11"]');
        await hit('#left');
      }
      await hit('[data-track="7"]');
      await hit('#drop');
      await hit('#undo');
      assert.equal(await p.evaluate(() => song.sounds[7]), 'kalimba');
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
    });
    if (!mobile) {
      await step('Тестовий мікрофон, проєкти трьох версій та експорт', async () => {
        await hit('#mic');
        await hit('#capture');
        await p.waitForFunction(() => document.getElementById('capture').textContent.includes('Завершити'));
        await p.waitForTimeout(700);
        await hit('#capture');
        await p.waitForSelector('[data-r="6"]');
        const before = await p.evaluate(() => JSON.stringify({ ...song, sample: true }));
        await hit('#project');
        const file = await save('#save');
        const reload = async (buffer) => {
          await hit('#styles');
          await hit('#blank');
          await hit('#project');
          await p.setInputFiles('#load', { name: 'demo.edmusic', mimeType: 'application/json', buffer });
          await p.waitForSelector('[data-r="6"]');
        };
        await reload(file);
        assert.equal(
          await p.evaluate(() =>
            JSON.stringify({ ...song, sample: true }, [
              'title',
              'bpm',
              'bars',
              'levels',
              'sounds',
              'muted',
              'sample',
            ]),
          ),
          await p.evaluate(
            (s) => JSON.stringify(JSON.parse(s), ['title', 'bpm', 'bars', 'levels', 'sounds', 'muted', 'sample']),
            before,
          ),
        );
        assert.ok(await p.evaluate(() => voices.get(song.sample).duration > 0.25));
        const old = JSON.parse(file);
        old.edvaultMusic = 2;
        await reload(Buffer.from(JSON.stringify(old)));
        assert.equal(await p.evaluate(() => song.sounds[7]), 'kalimba');
        old.edvaultMusic = 1;
        delete old.sounds;
        for (const list of [old.muted, old.levels, ...old.bars]) list.length = 7;
        await reload(Buffer.from(JSON.stringify(old)));
        assert.equal(await p.evaluate(() => song.sounds[4]), 'piano');
        await hit('#export');
        const audio = await save('#wav');
        assert.equal(audio.toString('ascii', 0, 4), 'RIFF');
        assert.equal(audio.readUInt32LE(24), 44100);
        assert.ok(audio.length > 44100);
        await hit('#close');
        await hit('#mic');
        await p.setInputFiles('#audioFile', { name: 'wave.wav', mimeType: 'audio/wav', buffer: audio });
        await p.waitForSelector('#modal', { state: 'hidden' });
      });
      await step('WAV зберігає три висоти акорду до кінця довгої ноти', async () => {
        await load();
        const levels = await p.evaluate(async () => {
          song = preset(-1);
          song.bpm = 120;
          const notes = [60, 64, 67];
          song.bars[0][4][0] = makeEvent(notes, 12);
          const pcm = new Int16Array(await (await bounce(1)).arrayBuffer(), 44);
          // Measure each fundamental near the end of the hold and after release.
          function amplitude(n, start) {
            const delta = (2 * Math.PI * 440 * 2 ** ((n - 69) / 12)) / 44100;
            let real = 0,
              imag = 0;
            for (let i = start; i < start + 8820; i++) {
              real += pcm[i] * Math.cos(delta * i);
              imag += pcm[i] * Math.sin(delta * i);
            }
            return Math.hypot(real, imag) / 8820;
          }
          return notes.map((n) => [amplitude(n, 52920), amplitude(n, 79380)]);
        });
        assert.ok(
          levels.every(([held, tail]) => held > 100 && held > tail * 2),
          JSON.stringify(levels),
        );
      });
      await step('Усі 36 звуків і 16 треків дають ненульовий сигнал', async () => {
        await load();
        const bad = await p.evaluate(async () => {
          const bad = [];
          for (const id of bank.keys()) {
            const ac = new OfflineAudioContext(1, 44100, 44100);
            synth(ac, mixer(ac, 0.78), id, defaultNote(id), 0, 80);
            const signal = (await ac.startRendering()).getChannelData(0);
            if (!signal.every(Number.isFinite) || !signal.some((v) => Math.abs(v) > 0.015)) bad.push(id);
          }
          for (let i = 0; i < styles.length; i++) {
            song = preset(i);
            const wav = await bounce(1);
            const data = new Int16Array(await wav.arrayBuffer(), 44);
            if (data.length !== Math.ceil(44100 * size() * step()) || !data.some((v) => Math.abs(v) > 1500))
              bad.push(i);
          }
          return bad;
        });
        assert.deepEqual(bad, []);
      });
    }
    await ctx.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
