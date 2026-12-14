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
    await step(width + ' · вибір ноти в клітинці без гри на клавішах', async () => {
      const cell = '.pad[data-r="4"][data-j="1"]';
      const readNote = () => p.evaluate(() => song.bars[0][4][1]);
      await hit(cell);
      assert.equal(await p.locator('.notes [data-pitch]:visible').count(), 8);
      assert.equal(await readNote(), 0);
      await hit('[data-pitch="64"]');
      assert.equal(await readNote(), 64);
      assert.equal(await p.getAttribute(cell, 'data-letter'), 'E');
      await hit(cell);
      assert.equal(await p.getAttribute('[data-pitch="64"]', 'aria-pressed'), 'true');
      await hit('#octUp');
      await hit('#accidentals');
      await hit('[data-pitch="78"]');
      assert.equal(await readNote(), 78);
      await hit(cell);
      assert.equal(await p.getAttribute('[data-pitch="78"]', 'aria-pressed'), 'true');
      await p.keyboard.press('Escape');
      assert.equal(await readNote(), 78);
      await hit(cell);
      await hit('#removeNote');
      assert.equal(await readNote(), 0);
      await hit('#undo');
      assert.equal(await readNote(), 78);
      await hit('#redo');
      assert.equal(await readNote(), 0);
      await hit('[data-r="1"][data-j="2"]');
      assert.equal(await p.locator('dialog[open]').count(), 0);
      assert.equal(await p.evaluate(() => song.bars[0][1][2]), 1);
      await hit('[data-r="1"][data-j="2"]');
      assert.equal(await p.evaluate(() => song.bars[0][1][2]), 0);
    });
    await step(width + ' · нота лишається в обраному такті під час відтворення', async () => {
      await hit('#add');
      await hit('#stop');
      await hit('#play');
      await hit('.pad[data-r="3"][data-j="0"]');
      await p.waitForFunction(() => current >= 16);
      assert.equal(await p.evaluate(() => page), 0);
      await hit('[data-pitch="36"]');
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
      await hit('.pad[data-r="7"][data-j="2"]');
      await hit('[data-pitch="64"]');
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
      await step('Тестовий мікрофон, проєкти обох версій та експорт', async () => {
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
