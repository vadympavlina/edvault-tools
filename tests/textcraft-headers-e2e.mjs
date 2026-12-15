// Шапки на сторінці, у вікні оформлення та в автономному файлі.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(),
  browser = await launch(),
  errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 840 } });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(4200);
  await p.goto(server.url + '/text-craft');
  await p.waitForFunction(() => window.TextCraft?.state.docId);
  const fit = async (selector) => {
    const clipped = await p
      .locator(selector)
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
          .map((n) => n.id || n.className),
      );
    assert.deepEqual(clipped, [], 'Переповнення ' + p.viewportSize().width);
  };
  const headerParts =
    '.doc-header,.doc-header-bg,.doc-header-title,.doc-header-subtitle,.doc-header-tag,.doc-student,.ds-f';
  const open = () => p.evaluate(() => openHeaderModal());
  const logo = {
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="700" height="160"><rect width="700" height="160" fill="navy"/></svg>',
    ),
  };
  await step('Вісім шаблонів мають власні піктограми і зберігають назву', async () => {
    await p.click('#tab-header');
    await p.click('#quickHeaders button');
    await p.fill('#hdrTitle', 'Досліджуємо довкілля');
    const cards = p.locator('#hdrPresets button');
    assert.equal(await cards.count(), 8);
    const drawings = new Set();
    for (const card of await cards.all()) {
      await card.click();
      const key = await card.getAttribute('data-preset');
      assert.equal(await card.getAttribute('aria-pressed'), 'true');
      assert.equal(await p.locator('#hdrPreview .doc-header').getAttribute('data-preset'), key);
      assert.equal(await p.textContent('#hdrPreview .doc-header-title'), 'Досліджуємо довкілля');
      drawings.add(await p.locator('#hdrPreview svg').innerHTML());
      await fit(headerParts);
      await p.click('#hdrApply');
      const { width, display, ratio } = await p.locator('#docHeaderSlot .doc-header').evaluate((el) => ({
        width: el.clientWidth,
        display: getComputedStyle(el).display,
        ratio: el.querySelector('.doc-header-bg').clientWidth / el.clientWidth,
      }));
      assert.equal(display, 'flex');
      assert.ok(width > 550 && ratio > 0.5, key + ' ' + ratio);
      await open();
    }
    assert.equal(drawings.size, 8);
  });
  await step('Зміни в чернетці не зачіпають документ до збереження', async () => {
    await p.fill('#hdrTitle', 'Тимчасова назва');
    await p.keyboard.press('Escape');
    assert.equal(await p.isVisible('#headerModal'), false);
    assert.equal(await p.textContent('#docHeaderSlot .doc-header-title'), 'Досліджуємо довкілля');
    await open();
    await p.click('#hdrPresets [data-preset=practice]');
    await p.fill('#hdrTag', 'А'.repeat(60));
    await p.fill('#hdrTitle', 'Ш'.repeat(140));
    await p.fill('#hdrSubtitle', 'П'.repeat(200));
    await p.evaluate(() => {
      const color = document.querySelector('#hdrCustom');
      color.value = '#ffffdd';
      color.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.equal(
      await p.locator('#hdrPreview .doc-header-title').evaluate((el) => getComputedStyle(el).color),
      'rgb(8, 13, 21)',
    );
  });
  await step('Логотип замінює піктограму, розмір і помилкове завантаження', async () => {
    const filePicker = p.waitForEvent('filechooser');
    await p.click('#hdrLogoZone');
    await (await filePicker).setFiles(logo);
    await p.waitForSelector('#hdrPreview .doc-header-logo');
    assert.equal(await p.locator('#hdrPreview .doc-emblem').count(), 0);
    let prev = 0;
    for (const size of ['small', 'normal', 'large']) {
      await p.click('#hdrLogoSize [data-logo-size=' + size + ']');
      const w = await p.locator('#hdrPreview img').evaluate((el) => el.clientWidth);
      assert.ok(w > prev, size);
      prev = w;
    }
    await p.setInputFiles('#logoInput', {
      name: 'broken.png',
      mimeType: 'image/png',
      buffer: Buffer.from('broken'),
    });
    await p.waitForFunction(() => document.querySelector('#hdrNotice').textContent.includes('Не вдалося'));
    assert.equal(await p.locator('#hdrPreview .doc-header-logo').count(), 1);
    await p.click('#hdrLogoRemove');
    assert.equal(await p.locator('#hdrPreview .doc-emblem').count(), 1);
    await p.setInputFiles('#logoInput', logo);
    await p.waitForSelector('#hdrPreview .doc-header-logo');
    await p.click('#hdrStyle [data-style=soft]');
    await p.click('#hdrApply');
  });
  await step('Довгі рядки, логотип і поля учня у двох темах на різних екранах', async () => {
    for (const theme of ['light', 'dark']) {
      await p.evaluate((t) => applyTheme(t), theme);
      for (const width of [320, 390, 768, 900, 1024, 1366]) {
        await p.setViewportSize({ width, height: width === 320 ? 590 : 780 });
        await open();
        for (const align of ['center', 'left']) {
          await p.click('#hdrAlign [data-align=' + align + ']');
          await fit(
            headerParts +
              ',#headerModal,.hdr-body,.hdr-fields,.hdr-side,.hdr-choices,.hdr-preset,.layout-foot,#hdrPreview',
          );
        }
        if (width <= 390) {
          await p.click('#hdrLogoSize [data-logo-size=small]');
          await p.waitForFunction(() => document.querySelector('#hdrJump').textContent === 'Зразок');
          await p.click('#hdrJump');
          await p.waitForFunction(() => document.querySelector('.hdr-body').scrollTop === 0);
          await p.click('#hdrJump');
          await p.waitForFunction(() => document.querySelector('.hdr-body').scrollTop > 0);
        }
        await p.keyboard.press('Escape');
      }
    }
  });
  await step('Друк і повторне відкриття HTML з логотипом та вибраним оформленням', async () => {
    await open();
    await p.fill('#hdrTitle', 'Осінній проєкт');
    await p.fill('#hdrTag', 'Дослід');
    await p.fill('#hdrSubtitle', 'Виміряйте температуру води.');
    await p.click('#hdrApply');
    await p.emulateMedia({ media: 'print' });
    assert.equal(await p.isVisible('.doc-header-edit'), false);
    await fit(headerParts);
    assert.ok((await p.pdf({ format: 'A4', printBackground: true })).length > 1000);
    await p.emulateMedia({ media: 'screen' });
    for (const style of ['soft', 'paper']) {
      await open();
      await p.click('#hdrStyle [data-style=' + style + ']');
      await p.click('#hdrApply');
      const id = await p.evaluate(() => state.docId);
      const download = p.waitForEvent('download');
      await p.evaluate(() => exportHtml());
      const buffer = await readFile(await (await download).path());
      assert.ok(!buffer.toString().includes('doc-header-edit'));
      await p.setInputFiles('#importInput', { name: 'doc.html', mimeType: 'text/html', buffer });
      await p.waitForFunction((id) => state.docId !== id, id);
      const h = await p.evaluate(() => state.header);
      assert.equal(h.style, style);
      assert.equal(h.color, '#ffffdd');
      assert.equal(h.preset, 'practice');
      assert.equal(h.pattern, 'grid');
      assert.equal(h.logoSize, 'large');
      assert.match(h.logo, /^data:image/);
      assert.equal(h.student, true);
      assert.equal(h.title, 'Осінній проєкт');
    }
  });
  await step('Режим читання скасовує чернетку і блокує редагування шапки', async () => {
    await open();
    await p.fill('#hdrTitle', 'Чернетка');
    await p.evaluate(() => Tabs.setReadOnly(true, 'free'));
    assert.equal(await p.isVisible('#headerModal'), false);
    assert.equal(await p.locator('#docHeaderSlot [contenteditable=false]').count(), 3);
    await p.evaluate(() => Tabs.setReadOnly(false));
    assert.equal(await p.textContent('#docHeaderSlot .doc-header-title'), 'Осінній проєкт');
  });
  await step('Попередня версія HTML без атрибутів шаблону і розміру', async () => {
    const id = await p.evaluate(() => state.docId);
    const legacy =
      '<div class="doc-header style-soft pattern-grid" style="--hc:#2337a8"><div class="doc-header-bg"><h1 class="doc-header-title">Попередня версія</h1></div></div><div class="tc-content"><p>Текст</p></div>';
    await p.setInputFiles('#importInput', {
      name: 'legacy.html',
      mimeType: 'text/html',
      buffer: Buffer.from(legacy),
    });
    await p.waitForFunction((id) => state.docId !== id, id);
    assert.equal(await p.textContent('#docHeaderSlot .doc-header-title'), 'Попередня версія');
    await open();
    assert.equal(await p.locator('#hdrPresets .on').count(), 0);
    assert.equal(await p.locator('#hdrPreview .style-soft.pattern-grid').count(), 1);
    assert.equal(await p.inputValue('#hdrCustom'), '#2337a8');
    await p.keyboard.press('Escape');
  });
  await step('Без помилок у консолі', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
