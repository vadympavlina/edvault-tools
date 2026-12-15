// Таблиці з об'єднаними клітинками, форматування, імпорт і керування дотиком.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';
const server = await startServer(),
  browser = await launch(),
  errors = [];
const html =
  '<h1>План</h1><p>Проєкт</p><table><tbody>' +
  [1, 2, 3].map((r) => '<tr>' + ['A', 'B', 'C'].map((c) => '<td>' + c + r + '</td>').join('') + '</tr>').join('') +
  '</tbody></table><div class="tc-block tc-callout" data-type="warn"><p>Контроль</p></div><p>Висновки</p>';
const prepare = async (width = 1366) => {
  const ctx = await browser.newContext({
    viewport: { width, height: 840 },
    acceptDownloads: true,
    hasTouch: width <= 390,
    isMobile: width <= 390,
  });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(3400);
  await p.goto(server.url + '/text-craft');
  await p.waitForFunction(() => window.TextCraft?.state.docId);
  return p;
};
const setDoc = (p, h = html) =>
  p.evaluate((value) => {
    UI.hideTransient();
    editor.innerHTML = value;
    normalize();
    History.reset();
    onContentChanged();
    scrollArea.scrollTop = 0;
    caretStart(editor.lastElementChild);
  }, h);
const bar = (v) => '#tableBar [data-b="' + v + '"]';
const choice = (k, v) => '#formatDialog [data-field="' + k + '"][data-value="' + v + '"]';
try {
  const p = await prepare();
  const cell = (i) => p.locator('#editor td').nth(i);
  const draw = async (i, j) => {
    const a = await cell(i).boundingBox(),
      b = await cell(j).boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
    await p.mouse.up();
  };
  const doc = () => p.locator('#editor').innerHTML();
  const shift = async (i, j) => {
    await cell(i).click();
    await cell(j).click({ modifiers: ['Shift'] });
  };
  await step('Виділення мишею у зворотному напрямку, об’єднання, скасування й повтор', async () => {
    await setDoc(p);
    const before = await doc();
    await draw(0, 4);
    await p.waitForSelector('#cellMark:visible');
    await p.keyboard.press('Escape');
    await draw(4, 0);
    await p.waitForSelector('#cellMark:visible');
    assert.equal(await doc(), before);
    assert.match(await p.textContent(bar('merge')), /A1–B2/);
    await p.click(bar('merge'));
    assert.equal(await cell(0).innerText(), 'A1\nB1\nA2\nB2');
    assert.equal(await cell(0).getAttribute('rowspan'), '2');
    assert.equal(await cell(0).getAttribute('colspan'), '2');
    await p.evaluate(() => History.undo());
    assert.equal(await doc(), before);
    await p.evaluate(() => History.redo());
    await p.click(bar('unmerge'));
    assert.equal(await p.locator('#editor td').count(), 9);
    assert.equal(await cell(5).textContent(), 'C2');
  });
  await step('Shift і клік розширюють діапазон до меж уже об’єднаної клітинки', async () => {
    await setDoc(p);
    await shift(0, 4);
    await p.click(bar('merge'));
    await shift(2, 0);
    assert.match(await p.textContent(bar('merge')), /A1–C2/);
    await p.click(bar('merge'));
    assert.equal(await p.locator('#editor tr').count(), 3);
    assert.equal(await p.locator('#editor tr').nth(1).locator('td').count(), 0);
    await p.click(bar('unmerge'));
    assert.equal(await p.locator('#editor td').count(), 9);
  });
  await step('Ctrl + Shift + стрілки, оформлення групи та точні розміри однією дією', async () => {
    await setDoc(p);
    const before = await doc();
    await cell(0).click();
    await p.keyboard.press('Control+Shift+ArrowRight');
    await p.keyboard.press('Control+Shift+ArrowDown');
    await p.click(bar('format'));
    assert.equal(await p.textContent('#formatDialog h3 span'), 'A1–B2');
    for (const [k, v] of Object.entries({
      bg: 'blue',
      align: 'center',
      valign: 'bottom',
      strong: 'yes',
      density: 'compact',
      grid: 'lines',
      palette: 'mint',
      stripe: 'yes',
      header: 'yes',
    }))
      await p.click(choice(k, v));
    await p.fill('#colSize', '30');
    await p.fill('#rowSize', '72');
    await p.click('#applyFormat');
    assert.equal(
      await p.locator('#editor td[data-bg=blue][data-strong=yes][data-align=center][data-valign=bottom]').count(),
      4,
    );
    assert.deepEqual(await p.evaluate(() => colWidths(editor.querySelector('table'))), [30, 30, 40]);
    assert.equal(
      await p
        .locator('#editor tr')
        .nth(1)
        .evaluate((t) => t.style.height),
      '72px',
    );
    await p.evaluate(() => History.undo());
    assert.equal(await doc(), before);
  });
  await step('Потягування меж, скасування Esc та зміна висоти рядка', async () => {
    await setDoc(p);
    const before = await doc();
    const drag = async (horizontal, cancel) => {
      const a = await cell(0).boundingBox(),
        x = a.x + a.width * (horizontal ? 1 : 0.5) - 1,
        y = a.y + a.height * (horizontal ? 0.5 : 1) - 1;
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + (horizontal ? 44 : 0), y + (horizontal ? 0 : 37), { steps: 4 });
      const visible = await p.isVisible('#sizeGuide');
      if (cancel) await p.keyboard.press('Escape');
      await p.mouse.up();
      assert.ok(visible);
    };
    await drag(true, true);
    assert.equal(await doc(), before);
    await drag(true, false);
    assert.ok(await p.evaluate(() => colWidths(editor.querySelector('table'))?.[0] > 35));
    await drag(false, false);
    assert.ok((await cell(0).boundingBox()).height > 65);
  });
  await step('Копіювання ділянки, вставлення в іншу клітинку й відмова при нестачі місця', async () => {
    await setDoc(p);
    await shift(0, 4);
    const plain = await p.evaluate(() => {
      const data = new DataTransfer();
      editor.dispatchEvent(new ClipboardEvent('copy', { clipboardData: data, cancelable: true }));
      window.testPaste = () =>
        editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, cancelable: true }));
      return data.getData('text/plain');
    });
    assert.equal(plain, 'A1\tB1\nA2\tB2');
    await cell(8).click();
    const before = await doc();
    await p.evaluate(() => window.testPaste());
    assert.equal(await doc(), before);
    await cell(4).click();
    await p.evaluate(() => window.testPaste());
    assert.equal(await cell(8).textContent(), 'B2');
    await p.evaluate(() => History.undo());
    assert.equal(await doc(), before);
  });
  await step(
    'Після видалення стовпця лишається місце для об’єднаної клітинки, Markdown має рівні рядки',
    async () => {
      await setDoc(p);
      await shift(0, 4);
      await p.click(bar('merge'));
      await cell(1).click();
      await p.click(bar('m:cols'));
      await p.click('#pop [data-v=delCol]');
      assert.equal(await p.locator('#editor tr').count(), 3);
      assert.equal(await p.locator('#editor tr').nth(1).locator('td').count(), 0);
      const md = await p.evaluate(() => blockMd(editor.querySelector('table'), {}));
      assert.deepEqual(
        md.split('\n').map((line) => line.split('|').length),
        [4, 4, 4, 4],
      );
      await cell(0).click();
      await p.click(bar('unmerge'));
      assert.deepEqual(
        await p.locator('#editor tr').evaluateAll((rows) => rows.map((r) => r.cells.length)),
        [2, 2, 2],
      );
    },
  );
  await step(
    'Зміни в попередньому перегляді можна відхилити, а в режимі читання редагування заблоковане',
    async () => {
      await setDoc(p);
      await cell(1).click();
      const before = await doc();
      await p.keyboard.press('Alt+Enter');
      await p.click(choice('palette', 'ocean'));
      await p.keyboard.press('Escape');
      assert.equal(await doc(), before);
      await p.evaluate(() => Tabs.setReadOnly(true, 'taken'));
      await p.evaluate(() => tableAction('delTable'));
      assert.equal(await doc(), before);
      await p.evaluate(() => Tabs.setReadOnly(false));
    },
  );
  await step('Tab після останньої об’єднаної клітинки додає повний рядок', async () => {
    await setDoc(p);
    await shift(0, 8);
    await p.click(bar('merge'));
    await p.keyboard.press('Tab');
    assert.equal(await p.locator('#editor tr').count(), 4);
    assert.equal(await p.locator('#editor tr:last-child td').count(), 3);
  });
  await step('Блок з власним заголовком, прихованою піктограмою, дублювання й переміщення', async () => {
    await setDoc(p);
    await p.click('#editor .tc-callout p');
    await p.click('#blockBar [data-b=format]');
    await p.fill('#customTitle', 'Мій <план>');
    await p.click(choice('symbol', 'yes'));
    await p.click(choice('variant', 'outline'));
    await p.click('#applyFormat');
    assert.equal(await p.getAttribute('#editor .tc-callout', 'data-title'), 'Мій <план>');
    await p.click('#blockBar [data-b=arrange]');
    await p.click('#pop [data-v=copy]');
    assert.equal(await p.locator('#editor .tc-callout').count(), 2);
    await p.locator('#editor .tc-callout p').last().click();
    await p.click('#blockBar [data-b=arrange]');
    await p.click('#pop [data-v=down]');
    assert.equal(await p.locator('#editor p + .tc-callout').count(), 1);
  });
  await step('Експорт HTML і повторне відкриття зберігають навіть повністю перекритий рядок', async () => {
    await setDoc(p);
    await shift(0, 5);
    await p.click(bar('merge'));
    await p.click(bar('format'));
    for (const [k, v] of Object.entries({
      align: 'right',
      valign: 'bottom',
      strong: 'yes',
      density: 'airy',
      grid: 'none',
      palette: 'ocean',
      stripe: 'yes',
    }))
      await p.click(choice(k, v));
    await p.fill('#rowSize', '80');
    await p.click('#equalCols');
    await p.click('#applyFormat');
    await p.click('#editor .tc-callout p');
    await p.click('#blockBar [data-b=format]');
    await p.fill('#customTitle', 'Тема & "тест"');
    await p.click(choice('variant', 'line'));
    await p.click(choice('type', 'note'));
    await p.click('#applyFormat');
    const download = p.waitForEvent('download');
    await p.evaluate(() => exportHtml());
    const buffer = await readFile(await (await download).path());
    assert.doesNotMatch(buffer.toString(), /cellMark|formatDialog|sizeGuide/);
    const id = await p.evaluate(() => state.docId);
    await p.setInputFiles('#importInput', { name: 'doc.html', mimeType: 'text/html', buffer });
    await p.waitForFunction((old) => state.docId !== old, id);
    assert.equal(
      await p
        .locator('#editor table.tc-striped.tc-fixed[data-palette=ocean][data-density=airy][data-grid=none] tr')
        .count(),
      3,
    );
    assert.equal(
      await p
        .locator('#editor td[data-align=right][data-valign=bottom][data-strong=yes][colspan="3"][rowspan="2"]')
        .count(),
      1,
    );
    assert.equal(
      await p.getAttribute('#editor .tc-callout[data-type=note][data-variant=line]', 'data-title'),
      'Тема & "тест"',
    );
    assert.equal(
      await p
        .locator('#editor tr')
        .nth(1)
        .evaluate((t) => t.style.height),
      '80px',
    );
    await cell(0).click();
    await p.click(bar('unmerge'));
    assert.equal(await p.locator('#editor td').count(), 9);
  });
  for (const w of [320, 390, 768])
    await step('Вибір через меню і вікно оформлення на ширині ' + w, async () => {
      const q = await prepare(w);
      await setDoc(q);
      const tap = (s) => (w < 400 ? q.tap(s) : q.click(s));
      await tap('#editor td');
      await tap(bar('m:select'));
      await tap('#pop [data-v=pick]');
      await tap('#editor tr:nth-child(2) td:nth-child(2)');
      await tap(bar('merge'));
      await tap(bar('format'));
      assert.ok(
        await q.evaluate(() =>
          ['#tableBar', '#formatDialog', '#formatDialog .layout-body'].every((s) => {
            const el = $(s);
            return el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth + 1;
          }),
        ),
      );
      await q.keyboard.press('Escape');
      assert.equal(await q.isVisible('#formatDialog'), false);
      await q.context().close();
    });
  await step('Без помилок у браузері', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
