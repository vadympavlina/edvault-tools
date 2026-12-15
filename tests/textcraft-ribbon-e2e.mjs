// Стрічка TextCraft. Перевіряємо взаємодію кнопок зі справжнім виділенням.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(),
  browser = await launch(),
  errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 840 } });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(3200);
  await p.goto(server.url + '/text-craft');
  const ready = () => p.waitForFunction(() => window.TextCraft?.state.docId);
  await ready();
  const reset = async () =>
    p.evaluate(() => {
      UI.hideTransient();
      editor.innerHTML = '<h1>Проєкт</h1><p>Завдання на урок</p><p>Наступний абзац</p>';
      normalize();
      History.reset();
      onContentChanged();
      scrollArea.scrollTop = 0;
      const r = document.createRange();
      r.selectNodeContents(editor.querySelector('p'));
      focusEditor();
      setSel(r);
      UI.sync();
    });
  const selected = () => p.evaluate(() => getSelection().toString());
  const doc = () => p.locator('#editor').innerHTML();
  await step('Зміна шрифту і точного розміру зі збереженням виділення', async () => {
    await reset();
    await p.click('#fontFamily');
    await p.click('#pop [data-v="JetBrains Mono"]');
    assert.match(await doc(), /font-family: .*JetBrains Mono/);
    assert.equal(await selected(), 'Завдання на урок');
    await p.fill('#fontNumber', '29');
    await p.press('#fontNumber', 'Enter');
    assert.match(await doc(), /font-size: 29px/);
    assert.match(await doc(), /font-family: .*JetBrains Mono/);
    assert.equal(await selected(), 'Завдання на урок');
    await p.waitForFunction(() => $('#fontNumber').value === '29');
    await p.click('[data-cmd=fontUp]');
    assert.match(await doc(), /font-size: 32px/);
    await p.click('#btnUndo');
    assert.match(await doc(), /font-size: 29px/);
    await p.click('#btnRedo');
    assert.match(await doc(), /font-size: 32px/);
    assert.ok(await p.evaluate(() => History.stack.every((s) => !s.html.includes('<font '))));
  });
  await step('Esc скасовує введення, неприпустимий розмір не змінює текст', async () => {
    await reset();
    const original = await doc();
    await p.fill('#fontNumber', '455');
    await p.press('#fontNumber', 'Enter');
    assert.equal(await doc(), original);
    await p.press('#fontNumber', 'Escape');
    assert.equal(await selected(), 'Завдання на урок');
    assert.equal(await doc(), original);
  });
  await step('Окремий маркер і палітра кольорів, закриття через Esc', async () => {
    await reset();
    await p.click('#marker');
    assert.equal(await p.locator('#pop .swatch-grid').count(), 1);
    await p.click('#pop .swatch-grid button:nth-child(2)');
    assert.match(await doc(), /background-color:/);
    await p.click('#toolbar [data-act=color]');
    assert.equal(await p.locator('#pop .swatch-grid').count(), 1);
    await p.keyboard.press('Escape');
    assert.ok(await p.isHidden('#pop'));
  });
  await step('Пошук за клавішами Alt+Q застосовує команду до попереднього виділення', async () => {
    await reset();
    await p.keyboard.press('Alt+q');
    await p.fill('#commandQuery', 'Жирний');
    await p.keyboard.press('Enter');
    assert.match(await doc(), /<(b|strong)>Завдання на урок/);
    await p.click('#commandSearch');
    await p.fill('#commandQuery', 'фото');
    assert.match(await p.textContent('#commandOptions'), /Зображення/);
    await p.keyboard.press('Escape');
    assert.equal(await selected(), 'Завдання на урок');
  });
  await step('Вирівнювання, міжрядковий інтервал і стиль абзацу після експорту й імпорту HTML', async () => {
    await reset();
    await p.click('#toolbar [data-cmd=alignCenter]');
    await p.click('#lineSpacing');
    await p.click('#pop [data-v="1.5"]');
    await p.click('#fontFamily');
    await p.click('#pop [data-v=Georgia]');
    await p.click('#toolbar [data-cmd=h2]');
    const verify = async () => {
      assert.equal(await p.locator('#editor h2[data-spacing="1.5"]').count(), 1);
      assert.equal(await p.locator('#editor h2').evaluate((el) => getComputedStyle(el).textAlign), 'center');
      assert.match(await p.locator('#editor h2').innerHTML(), /font-family: Georgia/);
    };
    await verify();
    const download = p.waitForEvent('download');
    await p.evaluate(() => exportHtml());
    const buffer = await readFile(await (await download).path());
    const old = await p.evaluate(() => state.docId);
    await p.setInputFiles('#importInput', { name: 'test.html', mimeType: 'text/html', buffer });
    await p.waitForFunction((id) => state.docId !== id, old);
    await verify();
  });
  await step('Вибір розміру таблиці з клавіатури та контекстне оформлення на стрічці', async () => {
    await reset();
    await p.evaluate(() => caretEnd(editor.lastElementChild));
    await p.click('#commandSearch');
    await p.fill('#commandQuery', 'таблиця');
    await p.keyboard.press('Enter');
    await p.waitForSelector('#pop .grid-cell');
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'Enter']) await p.keyboard.press(k);
    assert.equal(await p.locator('#editor tr').count(), 2);
    assert.equal(await p.locator('#editor td').count(), 6);
    await p.click('#objectEdit');
    assert.ok(await p.isVisible('#formatDialog'));
    await p.keyboard.press('Escape');
  });
  await step('Перехід між вкладками, шаблон шапки, ширина сторінки й тема', async () => {
    await reset();
    await p.focus('#tab-home');
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.getAttribute('#tab-insert', 'aria-selected'), 'true');
    await p.click('#tab-header');
    await p.click('#quickHeaders button:nth-child(2)');
    assert.equal(await p.inputValue('#hdrTag'), 'Домашнє завдання');
    await p.keyboard.press('Escape');
    await p.click('#tab-view');
    await p.click('#quickWidths button:last-child');
    await p.click('#quickThemes button:nth-child(2)');
    assert.equal(await p.getAttribute('html', 'data-width'), 'wide');
    assert.equal(await p.getAttribute('html', 'data-theme'), 'dark');
  });
  await step('Оформлення частини рядка та перехід до налаштувань блоку', async () => {
    await p.click('#tab-home');
    await reset();
    await p.evaluate(() => {
      const r = editorRange();
      r.setEnd(editor.querySelector('p').firstChild, 8);
    });
    await p.click('#fontFamily');
    await p.click('#pop [data-v=Verdana]');
    assert.equal(await p.locator('#editor p span').first().textContent(), 'Завдання');
    await p.click('#commandSearch');
    await p.fill('#commandQuery', 'Увага');
    await p.press('#commandQuery', 'Enter');
    await p.click('#editor .tc-callout p');
    await p.click('#objectEdit');
    assert.ok(await p.isVisible('#customTitle'));
    await p.keyboard.press('Escape');
  });
  await step('Компактний режим зберігається після перезавантаження', async () => {
    await p.click('#tab-home');
    await p.click('#ribbonMode');
    assert.ok(await p.isHidden('#fontFamily'));
    await p.reload();
    await ready();
    assert.equal(await p.getAttribute('#ribbonMode', 'aria-pressed'), 'true');
    await p.click('#ribbonMode');
    assert.ok(await p.isVisible('#fontFamily'));
  });
  await step('Вкладки без прокручування й обрізаних кнопок на екранах ПК', async () => {
    for (const width of [1024, 1100, 1200, 1260, 1366, 1440, 1920]) {
      await p.setViewportSize({ width, height: 768 });
      for (const tab of ['home', 'insert', 'view', 'file', 'header']) {
        await p.click('#tab-' + tab);
        const clipped = await p.evaluate(() =>
          $$('.topbar,.rb-head,.rb-panel:not([hidden]),.rg-body,.rb-style,.rb-big')
            .filter(
              (e) => e.clientWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1),
            )
            .map((e) => e.className),
        );
        assert.deepEqual(clipped, [], width + ' ' + tab);
      }
    }
  });
  await step('Без помилок у консолі', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
