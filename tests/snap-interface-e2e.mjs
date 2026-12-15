import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];

try {
  for (const mobile of [false, true]) {
    const device = mobile ? 'Телефон' : 'ПК';
    const viewport = mobile ? { width: 320, height: 568 } : { width: 1366, height: 768 };
    const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    const p = await newPage(ctx, errors);
    p.setDefaultTimeout(4500);
    await p.addInitScript(() => localStorage.setItem('snap_phone_hint', '1'));
    await p.goto(server.url + '/snap-editor');
    await p.waitForFunction(() => window.SnapEdit);
    const click = (sel) => (mobile ? p.tap(sel) : p.click(sel));
    const inside = async (sel, height = viewport.height) => {
      const r = await p.locator(sel).boundingBox();
      assert.ok(
        r && r.x >= -1 && r.x + r.width <= viewport.width + 1 && r.y >= -1 && r.y + r.height <= height + 1,
        sel + ' ' + JSON.stringify(r),
      );
    };

    await step(device + ' · формат, зміна орієнтації та розміри полотна', async () => {
      await inside('.empty-actions [data-act=new]');
      await click('.empty-actions [data-act=new]');
      assert.equal(await p.locator('#newModal:modal').count(), 1);
      await click('#presets [data-w="1240"]');
      await click('#swapPaper');
      assert.equal(await p.inputValue('#customW'), '1754');
      assert.equal(await p.textContent('#newDimensions'), '1754 × 1240 px');
      for (const invalid of ['15', '', '400.1', '8001']) {
        await p.fill('#customW', invalid);
        assert.ok(await p.isDisabled('#newOk'));
        assert.ok(await p.isVisible('#paperError'));
      }
      await p.fill('#customW', '640');
      await p.fill('#customH', '480');
      assert.ok(await p.isHidden('#paperError'));
      await inside('#newOk');
      await click('#newOk');
      await p.waitForSelector('#empty.hidden', { state: 'attached' });
      assert.deepEqual(await p.evaluate(() => [SnapEdit.S.doc.w, SnapEdit.S.doc.h]), [640, 480]);
    });

    await step(device + ' · пошук за синонімом, порожній результат і вибір інструмента', async () => {
      if (mobile) await click('#railAll');
      else await p.keyboard.press('Alt+q');
      await p.fill('#toolQuery', 'абвгдє');
      assert.ok(await p.isVisible('#toolEmpty'));
      await p.fill('#toolQuery', 'БЛЮР');
      assert.equal(await p.locator('#toolGrid button:visible').count(), 1);
      if (mobile) {
        await p.evaluate(() => {
          Object.defineProperty(visualViewport, 'height', { value: 296, configurable: true });
          visualViewport.dispatchEvent(new Event('resize'));
        });
        await inside('#toolQuery', 296);
        await inside('#toolGrid button:visible', 296);
        await click('#toolGrid button:visible');
        await p.evaluate(() => {
          delete visualViewport.height;
          visualViewport.dispatchEvent(new Event('resize'));
        });
      } else {
        await p.keyboard.press('ArrowDown');
        assert.ok(await p.isVisible('#toolGrid button:focus'));
        await p.keyboard.press('Enter');
      }
      assert.equal(await p.locator('dialog:modal').count(), 0);
      assert.equal(await p.evaluate(() => SnapEdit.S.tool), 'blur');
    });

    await step(device + ' · перехід до параметра фото без зміни його значення', async () => {
      await click(mobile ? '#railAll' : '#searchTools');
      await p.fill('#toolQuery', 'яскравість');
      await p.press('#toolQuery', 'Enter');
      await inside(mobile ? '#apChips .on[data-k=brightness]' : '#photoDock input[data-k=brightness]:focus');
      assert.equal(await p.evaluate(() => SnapEdit.S.adj.brightness), 0);
      if (mobile) await click('[data-ap=exit]');
    });

    if (!mobile)
      await step('ПК · пошук у довідці та повернення фокуса', async () => {
        await click('#searchTools');
        await p.fill('#toolQuery', 'гарячі клавіші');
        await p.press('#toolQuery', 'Enter');
        await p.fill('#keyQuery', 'Alt+Q');
        assert.ok(await p.isVisible('#helpGrid .key-row'));
        await p.keyboard.press('Escape');
        assert.ok(await p.isVisible('#searchTools:focus'));
      });
    if (!mobile) {
      await step('ПК · меню з клавіатури, фокус і повернення до вкладок', async () => {
        await click('#menuBtn');
        assert.equal(await p.getAttribute('#menuBtn', 'aria-expanded'), 'true');
        await p.keyboard.press('End');
        assert.ok(await p.isVisible('#pcMenu [data-act=help]:focus'));
        await p.keyboard.press('Escape');
        assert.ok(await p.isVisible('#menuBtn:focus'));
        await click('#focusBtn');
        assert.ok(await p.isHidden('#ribbon'));
        await click('[data-rtab=filters]');
        assert.ok(await p.isVisible('#photoDock .ad-filters'));
        await p.keyboard.press('ArrowRight');
        assert.ok(await p.isVisible('[data-rtab=adjust][aria-selected=true]'));
        await click('[data-rtab=marks]');
      });
      await step('ПК · один рядок навігації, доступні параметри й масштаб після зміни ширини', async () => {
        for (const width of [701, 768, 1024, 1366]) {
          await p.setViewportSize({ width, height: 680 });
          for (const tool of ['arrow', 'rect', 'text', 'spot', 'blur', 'crop', 'select']) {
            await click('#ribbon [data-tool=' + tool + ']');
            const issues = await p.evaluate(() => {
              const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
              const header = bounds('.topbar'),
                canvas = bounds('#viewport');
              const errors = [];
              if (header.height > 64 || Math.abs(canvas.top - header.bottom) > 1) errors.push('header');
              for (const sel of ['.topbar', '.rb-tabs', '#propbar', '.workspaceFoot']) {
                const el = document.querySelector(sel);
                if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) errors.push(sel);
              }
              if (bounds('#propbar').y < canvas.bottom - 1 || bounds('#viewControls').right > innerWidth + 1)
                errors.push('footer');
              return errors;
            });
            assert.deepEqual(issues, [], width + ' ' + tool + ': ' + issues.join(', '));
          }
        }
        await p.setViewportSize(viewport);
      });
    }
    await step(device + ' · експорт та закриття вікна', async () => {
      await click('#exportBtn');
      await click('[data-format=jpg]');
      await inside('#getFile');
      const cancel = mobile ? '#exportModal .modal-head [data-close]' : '#cancelExport';
      await inside(cancel);
      await click(cancel);
      assert.equal(await p.locator('dialog:modal').count(), 0);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), viewport.width);
    });
    await ctx.close();
  }
  await step('Немає помилок у консолі', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
