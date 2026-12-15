import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';
const server = await startServer(),
  browser = await launch(),
  errors = [];
const editorUrl = server.url + '/web-editor';
try {
  for (const mobile of [false, true]) {
    const device = mobile ? 'Телефон' : 'ПК';
    const ctx = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 800 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const p = await newPage(ctx, errors);
    p.setDefaultTimeout(5000);
    const click = (s) => (mobile ? p.tap(s) : p.click(s));
    const tool = async (k) => {
      if (k === 'snippets') return click('#code-tools [data-tool=snippets]');
      await click('#tools-more');
      await click('#tool-menu [data-tool=' + k + ']');
      assert.ok(await p.isHidden('#tool-menu'));
    };
    const save = async () => {
      await click('#file-btn');
      await click('#save-btn');
    };
    const tab = (k) => click('.lang-tab-btn[data-lang=' + k + ']');
    const value = () => p.evaluate(() => document.querySelector('.CodeMirror').CodeMirror.getValue());
    const put = (text) =>
      p.evaluate((text) => document.querySelector('.CodeMirror').CodeMirror.setValue(text), text);
    const frame = p.frameLocator('#preview-frame');
    await p.goto(editorUrl, { timeout: 45000 });
    await step(device + ' · стартова сторінка і шаблони', async () => {
      assert.equal(await p.locator('#starters .tpl-card').count(), 3);
      await click('#add-tile');
      await p.waitForSelector('[data-tpl=counter]');
      await click('.modal-close');
      assert.ok(await p.isVisible('#catalog-import-btn'));
    });
    await step(device + ' · порожній проєкт і фрагмент HTML', async () => {
      await click('[data-start=blank]');
      await p.waitForSelector('.CodeMirror');
      await tool('snippets');
      await click('#insert-code');
      assert.equal(await value(), '<h1>Моя сторінка</h1>');
      await frame.locator('h1').waitFor();
      await p.keyboard.press('Escape');
    });
    await step(device + ' · компактні меню і фокус', async () => {
      assert.equal(await p.locator('#code-tools button:visible').count(), 2);
      await click('#tools-more');
      assert.equal(await p.getAttribute('#tools-more', 'aria-expanded'), 'true');
      await p.keyboard.press('Escape');
      assert.equal(await p.evaluate(() => document.activeElement.id), 'tools-more');
      await click('#file-btn');
      assert.ok(await p.isVisible('#share-btn'));
      await click('#settings-btn');
      assert.ok(await p.isHidden('#file-menu'));
      await click('#settings-close');
      await click('#tools-more');
      assert.ok(await p.isHidden('#file-menu'));
      assert.equal(await p.textContent('[data-tool=download] span'), 'Завантажити index.html');
      await click('#settings-btn');
      assert.ok(await p.isHidden('#tool-menu'));
      await click('#settings-close');
    });
    await step(device + ' · довідка для тега і приклади CSS в іншому файлі', async () => {
      await p.evaluate(() => document.querySelector('.CodeMirror').CodeMirror.setCursor(0, 2));
      if (mobile) await tool('help');
      else await p.keyboard.press('F1');
      assert.equal(await p.textContent('.definition strong'), 'h1');
      await click('#more-examples');
      await click('[data-example=css]');
      await click('#insert-code');
      assert.match(await value(), /\.card/);
      await put('');
      await tab('html');
      assert.equal(await value(), '<h1>Моя сторінка</h1>');
    });
    await step(device + ' · зміна режимів, живий результат і повний екран', async () => {
      await click('#mode-switch [data-mode=code]');
      assert.ok(await p.isHidden('.preview-zone'));
      await click('#mode-switch [data-mode=preview]');
      assert.ok(await p.isHidden('.code-zone'));
      await click('#fullscreen-btn');
      assert.ok(await p.isHidden('#mode-switch'));
      await click('#fullscreen-btn');
      await click('#mode-switch [data-mode=split]');
      assert.ok(await p.isVisible('.code-zone'));
      assert.equal(await frame.locator('h1').innerText(), 'Моя сторінка');
    });
    await step(device + ' · класи HTML у CSS, скасування і повторення', async () => {
      await put('<h1 class="hero">Весна</h1>');
      await tab('css');
      await p.click('.CodeMirror-lines');
      await p.keyboard.type('.he');
      await p.waitForSelector('.CodeMirror-hint');
      await click('.CodeMirror-hint');
      assert.equal(await value(), '.hero');
      await put('.hero {color: red;}');
      await tool('undo');
      assert.equal(await value(), '.hero');
      await tool('redo');
      assert.equal(await value(), '.hero {color: red;}');
    });
    await step(device + ' · пошук у проєкті й перехід до збігу', async () => {
      await tab('js');
      await tool('find');
      await p.fill('#project-find', 'Весна');
      await click('#matches button');
      assert.equal(
        await p.evaluate(() => document.querySelector('.CodeMirror').CodeMirror.getSelection()),
        'Весна',
      );
      await save();
      await click('#back-btn');
      await p.reload({ timeout: 45000 });
      await click('#grid .tool-card');
      assert.equal(await value(), '<h1 class="hero">Весна</h1>');
      await tab('css');
      assert.equal(await value(), '.hero {color: red;}');
    });
    if (!mobile) {
      await step('ПК · повідомлення про помилку та відкриття точного рядка JavaScript', async () => {
        await tab('js');
        await put('// test\nmissingVariable();');
        await p.waitForSelector('#code-errors');
        await click('#code-errors');
        await p.waitForSelector('.console-text small');
        assert.equal(await p.textContent('.console-loc'), 'JS:2');
        await tab('html');
        await click('.console-loc');
        await p.waitForFunction(
          () => document.querySelector('.pane-js .CodeMirror')?.CodeMirror.getCursor().line === 1,
        );
        await put('console.log("ok")');
        await p.waitForSelector('#code-errors', { state: 'hidden' });
        await click('#console-close');
        errors.splice(0, errors.length, ...errors.filter((e) => !/^missingVariable is not defined$/.test(e)));
      });
      await step('ПК · кнопка запуску, розкладка та розмір пристрою', async () => {
        await click('#settings-btn');
        await click('label:has(#autorun-toggle)');
        await click('#settings-close');
        await put('console.log("ручний")');
        await p.waitForSelector('#run-btn.pending');
        await click('#run-btn');
        await click('#console-toggle-btn');
        await p.getByText('ручний', { exact: true }).waitFor();
        await click('#console-close');
        await p.selectOption('#device-seg', 'phone');
        assert.equal(await frame.locator('body').evaluate((el) => el.ownerDocument.defaultView.innerWidth), 375);
        await click('#settings-btn');
        await click('#opt-grid');
        await click('#settings-close');
        assert.equal(await p.locator('.CodeMirror:visible').count(), 3);
        await p.setViewportSize({ width: 768, height: 800 });
        await p.waitForSelector('[data-layout=split]');
        await p.setViewportSize({ width: 1366, height: 800 });
        await p.waitForSelector('[data-layout=grid]');
        await click('#settings-btn');
        await click('#opt-right');
        await click('#settings-close');
      });
      await step('ПК · розміри панелей при зміні ширини', async () => {
        await p.locator('#resizer').press('ArrowRight');
        await p.setViewportSize({ width: 930, height: 730 });
        for (const dir of ['ArrowRight', 'ArrowLeft']) {
          for (let i = 0; i < 20; i++) await p.keyboard.press(dir);
          for (const sel of ['.code-zone', '.preview-zone'])
            assert.ok((await p.locator(sel).boundingBox()).width >= 280);
        }
        await p.dblclick('#resizer');
        await p.setViewportSize({ width: 1366, height: 800 });
      });
      await step('ПК · перевірка збереження під час форматування та нестачі місця', async () => {
        await tab('js');
        await put('let x=2');
        await p.evaluate(async () => {
          const real = loadPrettier;
          let resume;
          loadPrettier = () => new Promise((r) => (resume = r));
          const old = window.prettier;
          window.prettier = { format: () => 'let x = 2;' };
          try {
            const task = formatCode('js');
            cmJs.setValue('let x=9');
            resume();
            await task;
          } finally {
            loadPrettier = real;
            window.prettier = old;
          }
        });
        assert.equal(await value(), 'let x=9');
        await p.evaluate(() => {
          const original = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw new Error('Quota');
          };
          try {
            document.querySelector('#back-btn').click();
          } finally {
            Storage.prototype.setItem = original;
          }
        });
        assert.ok(await p.isVisible('#save-status.error'));
        assert.equal(await value(), 'let x=9');
        await save();
      });
      await step('ПК · експорт HTML і ZIP та повторний імпорт', async () => {
        await click('#file-btn');
        const downloads = [];
        for (const fmt of ['html', 'zip']) {
          if (await p.isHidden('#file-menu')) await click('#file-btn');
          const [file] = await Promise.all([p.waitForEvent('download'), click('#download-' + fmt + '-btn')]);
          const bytes = await readFile(await file.path());
          if (fmt === 'html') assert.match(bytes.toString(), /Весна/);
          else assert.equal(bytes.subarray(0, 2).toString(), 'PK');
          downloads.push({
            name: file.suggestedFilename(),
            mimeType: fmt === 'html' ? 'text/html' : 'application/zip',
            buffer: bytes,
          });
        }
        await click('#back-btn');
        for (const file of downloads) {
          await p.setInputFiles('#catalog-import-input', file);
          await p.waitForSelector('.CodeMirror');
          assert.match(await value(), /Весна/);
          await tab('js');
          assert.equal(await value(), 'let x=9');
          await click('#back-btn');
        }
      });
    } else {
      await step('Телефон · символи й компактна навігація', async () => {
        await tab('js');
        await click('#mode-switch [data-mode=code]');
        assert.ok(await p.isHidden('#symbol-row'));
        await click('.CodeMirror-lines');
        await p.keyboard.type('console.log');
        await p.locator('#symbol-row button').filter({ hasText: '()' }).tap();
        assert.equal(await value(), 'console.log()');
        await click('#mode-switch [data-mode=split]');
        await click('.CodeMirror-lines');
        await p.evaluate(() => {
          Object.defineProperty(visualViewport, 'height', { value: 328, configurable: true });
          visualViewport.dispatchEvent(new Event('resize'));
        });
        assert.ok(await p.isHidden('.preview-zone'));
        assert.ok(await p.isVisible('#symbol-row'));
        const dock = await p.locator('#mobile-dock').boundingBox();
        assert.ok(dock.y + dock.height <= 329);
        await p.evaluate(() => {
          delete visualViewport.height;
          visualViewport.dispatchEvent(new Event('resize'));
        });
        assert.ok(await p.isVisible('.preview-zone'));
        for (const width of [320, 390]) {
          await p.setViewportSize({ width, height: 568 });
          assert.deepEqual(
            await p.evaluate(() =>
              [...document.querySelectorAll('.topbar,#mobile-dock,.lang-tabs,#mode-switch,.code-toolbar')]
                .filter((n) => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
                .map((n) => n.id || n.className),
            ),
            [],
          );
        }
      });
    }
    if (!mobile)
      await step('ПК · старий проєкт доступний після невдалого імпорту ZIP', async () => {
        const old = { id: 'legacy', name: 'Моя чернетка', code: '<h1>Старий проєкт</h1>' };
        await p.evaluate((old) => localStorage.setItem('edvault-projects', JSON.stringify([old])), old);
        await p.reload({ timeout: 45000 });
        await p.setInputFiles('#catalog-import-input', {
          name: 'broken.zip',
          mimeType: 'application/zip',
          buffer: Buffer.from('broken'),
        });
        await p.getByText(/Не вдалося відкрити файл/).waitFor();
        assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('edvault-projects'))), [old]);
        await click('.tool-card');
        assert.equal(await value(), old.code);
        await frame.getByText('Старий проєкт').waitFor();
        const expected = errors.findIndex((e) => e.includes('end of central directory'));
        if (expected >= 0) errors.splice(expected, 1);
      });
    await ctx.close();
  }
  if (errors.length) console.error(errors);
  await step('Без неочікуваних помилок', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
