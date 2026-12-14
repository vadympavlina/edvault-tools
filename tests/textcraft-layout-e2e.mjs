// Змішані документи, розміщення зображень, секції та відновлення експорту.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(),
  browser = await launch(),
  errors = [];
const url = server.url + '/text-craft';
const svg = (width = 480, height = 220, fill = '#409876') => ({
  name: 'гори.svg',
  mimeType: 'image/svg+xml',
  buffer: Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '"><rect width="100%" height="100%" fill="' +
      fill +
      '"/></svg>',
  ),
});
const open = async (ctx) => {
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(4000);
  await p.goto(url);
  await p.waitForFunction(() => window.TextCraft?.state.docId);
  return p;
};
const setDoc = (p, html) =>
  p.evaluate((h) => {
    Layout.reset();
    UI.hideTransient();
    editor.innerHTML = h;
    normalize();
    History.reset();
    onContentChanged();
    scrollArea.scrollTop = 0;
    caretStart(editor.lastElementChild);
  }, html);
const headingTitles = (p) => p.locator('#editor > h2').allTextContents();
const opt = '[data-panel=insert] [data-sections]';
const image = '#editor figure.tc-figure img';
const ready = async (p) =>
  p.waitForFunction(() =>
    Array.from(editor.querySelectorAll('figure.tc-figure img')).every((n) => n.naturalWidth),
  );
const doc = (p) => p.locator('#editor').innerHTML();
const menu = async (p) => {
  await p.click('[data-rtab=insert]');
  await p.click(opt);
};
const takePhoto = async (p) => {
  await p.locator(image).first().click();
  await p.click('#imgBar [data-b=layout]');
};
const close = '#sectionDialog .layout-foot [data-dismiss]';
const saveHtml = async (p) => {
  const download = p.waitForEvent('download');
  await p.evaluate(() => exportHtml());
  return await readFile(await (await download).path(), 'utf8');
};
const importHtml = async (p, html) => {
  const old = await p.evaluate(() => state.docId);
  await p.setInputFiles('#importInput', { name: 'doc.html', mimeType: 'text/html', buffer: Buffer.from(html) });
  await p.waitForFunction((id) => state.docId !== id, old);
  await ready(p);
};
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 }, acceptDownloads: true });
  const p = await open(ctx);
  await step('Вставлення на початку, між блоками й посеред рядка зберігає обидва фрагменти', async () => {
    for (const offset of [0, 1, 2]) {
      await setDoc(p, '<p>Перший</p><p>Другий</p>');
      await p.evaluate((i) => caretAt(editor, i), offset);
      await p.setInputFiles('#imgInput', svg());
      await p.waitForSelector(image);
      const result = await p.evaluate(() =>
        [...editor.children].map((n) => (n.tagName === 'FIGURE' ? '*' : n.textContent)).filter(Boolean),
      );
      const target = ['Перший', 'Другий'];
      target.splice(offset, 0, '*');
      assert.deepEqual(result, target);
    }
    await setDoc(p, '<p>ліворучправоруч</p>');
    await p.evaluate(() => caretAt(editor.firstChild.firstChild, 7));
    await p.setInputFiles('#imgInput', svg());
    await p.waitForSelector(image);
    assert.deepEqual(await p.locator('#editor > p').allTextContents(), ['ліворуч', 'праворуч']);
  });
  await step('Галерея вставляється і скасовується за одну дію, пропускає пошкоджений файл', async () => {
    await setDoc(p, '<h1>Наш клас</h1><p><br></p>');
    const before = await doc(p);
    await p.setInputFiles('#imgInput', [
      svg(),
      { name: 'bad.gif', mimeType: 'image/gif', buffer: Buffer.from('broken') },
      svg(200, 320),
      svg(420, 180),
    ]);
    await p.waitForSelector('#editor figure[data-gal="3"]');
    assert.equal(await p.locator(image).count(), 3);
    assert.ok(await p.isHidden('#figHandle'));
    await p.click('#btnUndo');
    assert.equal(await doc(p), before);
    await p.click('#btnRedo');
    await ready(p);
    assert.equal(await p.locator('#editor figure[data-gal="3"]').count(), 3);
  });
  await step('HTML відновлює галерею, вкладення з українською назвою і вміст розділу', async () => {
    await p.evaluate(async () => {
      caretEnd(editor.lastElementChild);
      await insertFilesBlock([new File(['мій текст'], 'приклад.txt', { type: 'text/plain' })]);
    });
    const html = await saveHtml(p);
    assert.ok(!html.includes('id="photoDialog"'));
    await importHtml(p, html);
    assert.equal(await p.locator('#editor figure[data-gal="3"]').count(), 3);
    assert.equal(await p.locator('#editor .tf-item').count(), 1);
    const file = await p.evaluate(async () => {
      const f = Files.get(filesOf(editor.querySelector('.tc-files'))[0].id);
      return [f.name, await dataUrlToBlob(f.data).text()];
    });
    assert.deepEqual(file, ['приклад.txt', 'мій текст']);
  });
  await step('Заміна фото, підпис, опис і точна ширина зберігаються після HTML та перезавантаження', async () => {
    await setDoc(p, '<h1>Тема</h1><h2>Вступ</h2><p>До</p><h2>Гори</h2><p>Після</p>');
    await p.evaluate(() => caretEnd(editor.children[2]));
    await p.setInputFiles('#imgInput', svg());
    await p.waitForSelector(image);
    await takePhoto(p);
    await p.click('[data-pos=right]');
    await p.fill('#photoNumber', '47');
    await p.fill('#photoCaption', 'Світанок');
    await p.fill('#photoAlt', 'Гори');
    await p.selectOption('#photoDestination', '1');
    await p.setInputFiles('#newPhoto', svg(610, 230));
    await p.waitForFunction(() => document.querySelector('#photoSample').naturalWidth === 610);
    await p.click('#applyPhoto');
    const snapshot = () =>
      p.evaluate(() => {
        const f = editor.querySelector('figure.tc-figure'),
          img = f.querySelector('img');
        return [
          f.style.getPropertyValue('--w'),
          f.dataset.align,
          f.previousElementSibling.textContent,
          img.alt,
          f.querySelector('figcaption').textContent,
          img.naturalWidth,
        ];
      });
    const expected = ['47%', 'right', 'Гори', 'Гори', 'Світанок', 610];
    await ready(p);
    assert.deepEqual(await snapshot(), expected);
    await p.click('#btnUndo');
    assert.equal(await p.locator(image).getAttribute('alt'), '');
    await p.click('#btnRedo');
    await p.evaluate(() => TextCraft.flushSave());
    await p.reload();
    await p.waitForFunction(() => window.TextCraft?.state.docId);
    await ready(p);
    assert.deepEqual(await snapshot(), expected);
    await importHtml(p, await saveHtml(p));
    assert.deepEqual(await snapshot(), expected);
  });
  await step('Скасування не змінює фото, вирівнювання праворуч має лівий маркер', async () => {
    const before = await doc(p);
    await takePhoto(p);
    await p.fill('#photoAlt', 'Інший опис');
    await p.click('[data-pos=wrapleft]');
    await p.keyboard.press('Escape');
    assert.equal(await doc(p), before);
    const left = await p.locator(image).boundingBox();
    const h = await p.locator('#figHandle').boundingBox();
    assert.ok(h && Math.abs(h.x + h.width / 2 - left.x) < 2);
    await p.mouse.move(h.x + 10, h.y + 10);
    await p.mouse.down();
    await p.mouse.move(h.x - 55, h.y + 10, { steps: 5 });
    await p.mouse.up();
    assert.ok(await p.evaluate(() => parseInt(editor.querySelector('figure').style.getPropertyValue('--w')) > 47));
    await p.click('#btnUndo');
    assert.equal(await doc(p), before);
  });
  await step(
    'Розділ переміщається цілком із вкладеним фото, H3 і таблицею. Копію можна перейменувати й видалити',
    async () => {
      await setDoc(
        p,
        '<h1>Звіт</h1><h2>Вступ</h2><h3>Пункт</h3><div class="tc-block tc-callout" data-type="tip"><p>Приклад</p></div><table><tbody><tr><td>12</td></tr></tbody></table><h2>Кінець</h2><p>Висновок</p>',
      );
      await p.evaluate(() => caretEnd(editor.querySelector('.tc-block p')));
      await p.setInputFiles('#imgInput', svg());
      await p.waitForSelector('#editor .tc-block img');
      await menu(p);
      await p.click('.section-row:first-child [data-section-action=down]');
      assert.deepEqual(await headingTitles(p), ['Кінець', 'Вступ']);
      assert.equal(await p.locator('#editor h2 + h3 + .tc-block:has(img) + table').count(), 1);
      await p.click('.section-row:last-child [data-section-action=copy]');
      assert.equal(await p.locator(image).count(), 2);
      await p.click('.section-row:last-child [data-section-action=rename]');
      await p.fill('.section-confirm input', 'Додаток');
      await p.click('.section-confirm [type=submit]');
      assert.deepEqual(await headingTitles(p), ['Кінець', 'Вступ', 'Додаток']);
      await p.click('.section-row:last-child [data-section-action=remove]');
      await p.click('.section-confirm [type=submit]');
      await p.click(close);
      assert.equal(await p.locator(image).count(), 1);
      await p.click('#btnUndo');
      assert.equal(await p.locator(image).count(), 2);
      await importHtml(p, await saveHtml(p));
      assert.equal(await p.locator('#editor .tc-block img').count(), 2);
    },
  );
  await step('Шість типів розділів, вставка під назву, після розділу та в кінець', async () => {
    await setDoc(p, '<h1>Тема</h1><p>Зміст</p>');
    for (const type of ['text', 'table', 'steps', 'quote', 'note', 'qa']) {
      await menu(p);
      await p.click('[data-kind=' + type + ']');
      await p.fill('#sectionName', type);
      await p.selectOption('#sectionDestination', type === 'steps' ? 'start' : type === 'qa' ? '0' : 'end');
      await p.click('#sectionAdd');
      assert.ok(await p.isHidden('#sectionDialog'));
    }
    assert.deepEqual(await headingTitles(p), ['steps', 'qa', 'text', 'table', 'quote', 'note']);
    for (const q of ['.tc-checklist', '.tc-toggle', 'blockquote', '.tc-callout', 'table'])
      assert.equal(await p.locator('#editor ' + q).count(), 1);
  });
  await step('Перехід у новий документ під час читання фото не переносить туди зображення', async () => {
    const result = await p.evaluate(async () => {
      const prev = readImageFile;
      let proceed;
      try {
        readImageFile = () =>
          new Promise((r) => {
            proceed = r;
          });
        const pending = insertImages([new File(['x'], 'x.png', { type: 'image/png' })]);
        await newDoc();
        proceed('data:image/png;base64,eA==');
        await pending;
        return [editor.querySelectorAll('img').length, Assets.map.size];
      } finally {
        readImageFile = prev;
      }
    });
    assert.deepEqual(result, [0, 0]);
  });
  await step('Неправильно вставлений одиночний img відновлюється без втрати даних', async () => {
    await setDoc(p, '<p>Початок</p><img alt="мій малюнок"><p>Кінець</p>');
    assert.equal(await p.locator(image).getAttribute('alt'), 'мій малюнок');
    assert.deepEqual(await p.locator('#editor p').allTextContents(), ['Початок', 'Кінець']);
  });
  await step('Довгі підписи не зміщують рядки. Вибір показу цілого фото зберігається в HTML', async () => {
    await setDoc(p, '<h1>Краєвиди</h1><p><br></p>');
    await p.setInputFiles(
      '#imgInput',
      Array.from({ length: 6 }, (_, i) => svg(260 + i * 10, 170)),
    );
    await p.waitForSelector('#editor figure[data-gal="3"]');
    await ready(p);
    await takePhoto(p);
    await p.selectOption('#photoFit', 'contain');
    await p.fill('#photoCaption', 'Дуже довгий опис із поясненнями. '.repeat(5));
    await p.click('#applyPhoto');
    const check = async () => {
      const rows = await p.evaluate(() =>
        [...editor.querySelectorAll('figure')].map((n) => [n.offsetTop, n.offsetLeft]),
      );
      assert.equal(rows.length, 6);
      assert.equal(rows[3][0], rows[4][0]);
      assert.equal(rows[3][0], rows[5][0]);
      assert.equal(rows[0][1], rows[3][1]);
      assert.equal(
        await p
          .locator(image)
          .first()
          .evaluate((n) => getComputedStyle(n).objectFit),
        'contain',
      );
    };
    await check();
    await importHtml(p, await saveHtml(p));
    await check();
    await p.locator(image).nth(1).click();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('Delete');
    assert.equal(await p.locator('#editor figure[data-gal]').count(), 5);
    assert.equal(await p.locator('#editor figure + p + figure').count(), 0);
    await p.click('#btnUndo');
    await check();
  });
  await step(
    'Вирізання зі забороненим буфером, перетворення в код і зміна блоків не гублять ілюстрацію',
    async () => {
      await setDoc(p, '<h1>План</h1><p>Текст</p><p><br></p>');
      await p.setInputFiles('#imgInput', svg(340, 130));
      await p.waitForSelector(image);
      await p.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: {
            write: async () => {
              throw new Error('denied');
            },
          },
          configurable: true,
        });
      });
      await p.locator(image).first().click();
      await p.keyboard.press('Control+x');
      await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('не дозволив'));
      await p.evaluate(() => {
        delete navigator.clipboard;
        UI.deselectFigure();
        const r = document.createRange();
        r.selectNodeContents(editor);
        setSel(r);
        wrapSelectionAsBlock('code');
      });
      assert.equal(await p.locator(image).count(), 1);
      await p.locator(image).first().click();
      await p.click('#imgBar [data-b=up]');
      assert.equal(await p.locator('#editor h1 + figure').count(), 1);
      await p.click('#imgBar [data-b=down]');
      assert.equal(await p.locator('#editor p + figure').count(), 1);
      await p.click('#imgBar [data-b=w50]');
      assert.equal(await p.locator('#editor figure').evaluate((n) => n.style.getPropertyValue('--w')), '50%');
    },
  );
  await step('Таблиця, список, код та розгортальна секція залишаються валідними після вставлення', async () => {
    for (const [markup, selector] of [
      ['<table><tbody><tr><td>Клітинка</td></tr></tbody></table>', 'td'],
      ['<ul><li>Список</li></ul>', 'li'],
      ['<pre class="tc-code"><code>let a = 1;</code></pre>', 'code'],
      ['<div class="tc-block tc-toggle"><p>Питання</p><p>Відповідь</p></div>', '.tc-toggle p'],
    ]) {
      await setDoc(p, markup + '<p>Кінець</p>');
      await p.evaluate((sel) => caretStart(editor.querySelector(sel)), selector);
      await p.setInputFiles('#imgInput', svg(180, 90));
      await p.waitForSelector(image);
      assert.equal(await p.locator('#editor :is(ul,pre,table,figcaption) figure').count(), 0);
      assert.equal(await p.locator('#editor .tc-toggle > figure:first-child').count(), 0);
      assert.equal(await p.locator('#editor > p').last().textContent(), 'Кінець');
      assert.ok(
        (
          await p
            .locator('#editor ' + selector)
            .first()
            .textContent()
        ).trim(),
      );
    }
  });
  await step(
    'Перетягування можна скасувати або завершити всередині підказки, PDF містить тільки документ',
    async () => {
      await setDoc(
        p,
        '<h1>Проєкт</h1><p>Вступ</p><div class="tc-block tc-callout" data-type="tip"><p>Підказка</p></div><p>Кінець</p>',
      );
      await p.evaluate(() => caretEnd(editor.children[1]));
      await p.setInputFiles('#imgInput', svg(230, 105));
      await p.waitForSelector(image);
      const before = await doc(p);
      const drag = async () => {
        const a = await p.locator(image).boundingBox(),
          b = await p.locator('#editor .tc-block p').boundingBox();
        await p.mouse.move(a.x + 50, a.y + 40);
        await p.mouse.down();
        await p.mouse.move(b.x + 10, b.y + b.height * 0.7, { steps: 6 });
      };
      await drag();
      await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.equal(await doc(p), before);
      await drag();
      await p.mouse.up();
      assert.equal(await p.locator('#editor .tc-block figure').count(), 1);
      await p.emulateMedia({ media: 'print' });
      try {
        assert.ok(
          (await p.isHidden('#imgBar')) && (await p.isHidden('#toolbar')) && (await p.isHidden('#figHandle')),
        );
        assert.ok(await p.isVisible(image));
        const bytes = await p.pdf({ format: 'A4' });
        assert.equal(bytes.subarray(0, 5).toString(), '%PDF-');
      } finally {
        await p.emulateMedia({ media: 'screen' });
      }
      await p.click('#btnUndo');
      assert.equal(await doc(p), before);
    },
  );
  for (const scheme of ['light', 'dark'])
    await step('Керування дотиком, вузькі екрани й великі фото · ' + scheme, async () => {
      const mobile = await browser.newContext({
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
        colorScheme: scheme,
      });
      try {
        const page = await open(mobile);
        for (const width of [320, 390, 768, 1366]) {
          await page.setViewportSize({ width, height: width === 320 ? 570 : 800 });
          await setDoc(page, '<h1>Тест</h1><h2>Нотатки</h2><p><br></p>');
          await page.setInputFiles('#imgInput', svg(700, 1400));
          await page.waitForSelector(image);
          await ready(page);
          await page.locator(image).first().tap();
          const fits = () =>
            page.evaluate(() =>
              [
                ...document.querySelectorAll(
                  '#imgBar.show,.layout-dialog[open],dialog[open] .layout-body,.rb-panel:not([hidden]),#editor',
                ),
              ].every((n) => {
                const r = n.getBoundingClientRect();
                return r.left >= -1 && r.right <= innerWidth + 1 && n.scrollWidth <= n.clientWidth + 1;
              }),
            );
          assert.ok(await fits(), 'панель фото ' + width);
          await page.tap('#imgBar [data-b=layout]');
          assert.ok(await fits(), 'параметри ' + width);
          await page.tap('[data-pos=wrapleft]');
          await page.tap('[data-size="35"]');
          await page.tap('#applyPhoto');
          const ratio = await page.evaluate(() => editor.querySelector('img').offsetWidth / editor.clientWidth);
          assert.ok(Math.abs(ratio - 0.35) < 0.02, 'обтікання ' + width + ' ' + ratio);
          await page.tap('[data-rtab=insert]');
          await page.tap(opt);
          assert.ok(await fits(), 'розділи ' + width);
          await page.tap('[data-kind=steps]');
          await page.tap('#sectionAdd');
          assert.equal(await page.locator('#editor .tc-checklist').count(), 1);
        }
      } finally {
        await mobile.close();
      }
    });
  await step('Немає помилок у консолі', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
