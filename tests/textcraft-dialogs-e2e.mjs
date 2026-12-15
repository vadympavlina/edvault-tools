// Перевірки спільних діалогів у звичайному і сенсорному режимі.
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(),
  browser = await launch(),
  errors = [];
async function open(mobile = false) {
  const ctx = await browser.newContext({
    viewport: { width: mobile ? 390 : 1366, height: 800 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(3500);
  await p.goto(server.url + '/text-craft');
  await p.waitForFunction(() => window.TextCraft?.state.docId);
  await p.evaluate(() => {
    editor.innerHTML =
      '<h2>Перший</h2><p>Приклад</p><h2>Другий</h2><table><tbody><tr><td>Зразок</td><td>Опис</td></tr><tr><td>А</td><td>Б</td></tr></tbody></table><div class="tc-block tc-callout" data-type="warn"><p>Головна думка</p></div><p>Наш сайт</p>';
    normalize();
    History.reset();
    onContentChanged();
    caretStart(editor.lastElementChild);
  });
  return p;
}
const fits = async (p) => {
  const issues = await p.locator('dialog[open]').evaluate((d) => {
    const bounds = d.getBoundingClientRect();
    const issues = [
      d,
      ...d.querySelectorAll(
        '.layout-body,.layout-head,.layout-foot,.layout-tabs,.fmt-row,.section-row,.tc-card,.command-row,.help-row,.photo-info,.photo-settings',
      ),
    ]
      .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
      .map((n) => n.id || n.className);
    if (bounds.left < -1 || bounds.right > innerWidth + 1 || bounds.top < -1 || bounds.bottom > innerHeight + 1)
      issues.push('viewport');
    if (!d.matches(':modal')) issues.push('focus');
    return issues;
  });
  assert.deepEqual(issues, [], String(p.viewportSize().width));
};
try {
  const p = await open();
  await step('Посилання з виділення, валідація, Enter та редагування', async () => {
    await p.evaluate(() => {
      const r = document.createRange();
      r.selectNodeContents(editor.lastElementChild);
      setSel(r);
      openLinkModal();
    });
    assert.equal(await p.inputValue('#linkText'), 'Наш сайт');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'linkUrl');
    for (const v of ['', 'https://', 'не адреса']) {
      await p.fill('#linkUrl', v);
      await p.press('#linkUrl', 'Enter');
      assert.equal(await p.getAttribute('#linkUrl', 'aria-invalid'), 'true');
      assert.ok(await p.isVisible('#linkError'));
    }
    await p.fill('#linkUrl', 'edvault.online');
    await p.press('#linkUrl', 'Enter');
    assert.equal(await p.textContent('#editor a'), 'Наш сайт');
    assert.equal(await p.getAttribute('#editor a', 'href'), 'https://edvault.online');
    await p.evaluate(() => {
      caretStart(editor.querySelector('a'));
      openLinkModal();
    });
    await p.fill('#linkText', 'Не зберігати');
    await p.keyboard.press('Escape');
    assert.equal(await p.textContent('#editor a'), 'Наш сайт');
    assert.ok(await p.evaluate(() => !linkCtx && !Modal.isOpen()));
  });
  await step('Видалення вимагає явного вибору, фокус повертається до кнопки', async () => {
    await p.evaluate(() => {
      document.querySelector('#tab-home').focus();
      window.result = confirmDialog('Видалити документ?', 'Перевірка', 'Видалити', true);
    });
    assert.equal(await p.evaluate(() => document.activeElement.id), 'confirmCancel');
    await p.keyboard.press('Enter');
    assert.equal(await p.evaluate(() => window.result), false);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'tab-home');
    await p.evaluate(() => {
      window.result = confirmDialog('Очистити?', 'Перевірка', 'Очистити', true);
    });
    await p.click('#confirmOk');
    assert.equal(await p.evaluate(() => window.result), true);
  });
  await step('Пошук підказок приховує порожні групи та скидається після закриття', async () => {
    await p.click('#tab-view');
    await p.click('[data-act=help]');
    await p.fill('#helpSearch', 'фото');
    assert.ok((await p.locator('#helpGrid .help-row:visible').count()) > 0);
    await p.fill('#helpSearch', 'xxxxxx');
    assert.equal(await p.locator('#helpGrid section:visible').count(), 0);
    await p.mouse.click(5, 5);
    assert.equal(await p.isVisible('#helpModal'), false);
    await p.click('[data-act=help]');
    assert.equal(await p.inputValue('#helpSearch'), '');
    assert.equal(await p.locator('#helpGrid section:visible').count(), 5);
    await p.keyboard.press('Escape');
  });
  const mobile = await open(true);
  await step('Пошук команд пальцем відкриває розділи, перемикання зберігає чернетку', async () => {
    await mobile.tap('#tab-view');
    await mobile.tap('[data-open-commands]');
    await mobile.fill('#commandQuery', 'розділи документа');
    await mobile.tap('#commandOptions [role=option]');
    await mobile.fill('#sectionName', 'Моя назва');
    await mobile.tap('button[data-pane=order]');
    await mobile.tap('[data-section-action=rename]');
    await mobile.fill('.section-confirm input', 'Інша назва');
    await mobile.keyboard.press('Escape');
    assert.ok(await mobile.isVisible('#sectionDialog'));
    assert.equal(await mobile.locator('.section-confirm').count(), 0);
    await mobile.tap('button[data-pane=new]');
    assert.equal(await mobile.inputValue('#sectionName'), 'Моя назва');
    await mobile.tap('#sectionDialog .layout-foot button');
  });
  await step('Клітинки й таблиця мають спільний зразок, помилка розміру відкриває потрібну панель', async () => {
    await mobile.tap('#editor td');
    await mobile.tap('#tableBar [data-b=format]');
    await mobile.tap('[data-field=palette][data-value=ocean]');
    await mobile.tap('button[data-pane=cells]');
    await mobile.tap('[data-field=align][data-value=right]');
    assert.equal(await mobile.getAttribute('#tableSample', 'data-palette'), 'ocean');
    await mobile.fill('#rowSize', '5');
    await mobile.tap('button[data-pane=table]');
    await mobile.tap('#applyFormat');
    assert.equal(await mobile.isVisible('#rowSize'), true);
    await mobile.fill('#rowSize', '56');
    await mobile.tap('#applyFormat');
    assert.equal(await mobile.getAttribute('#editor table', 'data-palette'), 'ocean');
    assert.equal(await mobile.getAttribute('#editor td', 'data-align'), 'right');
  });
  for (const theme of ['light', 'dark'])
    await step('Вікна в межах екрана, довгі написи і перемикання теми · ' + theme, async () => {
      await mobile.evaluate((theme) => applyTheme(theme), theme);
      for (const width of [320, 390, 768, 1366]) {
        await mobile.setViewportSize({ width, height: width === 320 ? 550 : 790 });
        for (const launch of [
          () => document.querySelector('[data-templates]').click(),
          () => document.querySelector('[data-act=help]').click(),
          () => document.querySelector('[data-sections]').click(),
          () => StudioFormat.callout(editor.querySelector('.tc-callout')),
          () => document.querySelector('#commandSearch').click(),
          () => {
            caretStart(editor.lastElementChild);
            openLinkModal();
          },
          () => openTextModal({ title: 'Назва блоку', label: 'Назва', value: 'А'.repeat(300) }),
          () => {
            confirmDialog('Видалити документ?', 'Б'.repeat(200), 'Видалити', true);
          },
        ]) {
          await mobile.evaluate(launch);
          await fits(mobile);
          await mobile.keyboard.press('Escape');
          await mobile.waitForSelector('dialog[open]', { state: 'detached' });
        }
      }
    });
  await step('Опис і посилання з відкритою екранною клавіатурою', async () => {
    await mobile.setViewportSize({ width: 320, height: 570 });
    await mobile.evaluate(() => {
      caretStart(editor.lastElementChild);
      openLinkModal();
      Object.defineProperty(visualViewport, 'height', { value: 296, configurable: true });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await mobile.waitForSelector('body.tc-keyboard');
    await mobile.tap('#linkOk');
    const bottom = await mobile.locator('#linkOk').boundingBox();
    assert.ok(bottom.y + bottom.height <= 296);
    await mobile.keyboard.press('Escape');
    await mobile.evaluate(() => openTextModal({ title: 'Назва блоку', label: 'Назва', value: 'Файли' }));
    await mobile.fill('#altText', 'Підручник');
    assert.equal(await mobile.textContent('#altCount'), '9 / 300');
    await mobile.tap('#altOk');
    await mobile.evaluate(() => {
      delete visualViewport.height;
      visualViewport.dispatchEvent(new Event('resize'));
    });
  });
  await step('Без помилок у консолі', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
