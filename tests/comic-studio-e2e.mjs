import { startServer, launch, newPage, step, ROOT } from './_harness.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const browser = await launch(),
  server = await startServer(),
  errors = [];
try {
  const p = await newPage(browser, errors);
  p.setDefaultTimeout(4500);
  const act = (k) =>
    p
      .locator('[data-act="' + k + '"]')
      .first()
      .click();
  const tool = (k) => p.locator('[data-tool="' + k + '"]').click();
  const wait = () => p.waitForSelector('[data-ready=yes]');
  const file = async (k) => {
    if (k === 'save') await act('files');
    else await act('export');
    const task = p.waitForEvent('download', { timeout: 30000 });
    await act(k);
    const f = await task;
    return readFile(await f.path());
  };
  await step('Comic Studio у каталозі й обраному', async () => {
    await p.goto(server.url + '/catalog');
    await p.fill('[data-q]', 'комікс');
    assert.equal(await p.locator('article').count(), 1);
    await p.click('article .fav');
    await p.click('[data-cat=favorites]');
    assert.ok(await p.locator('a[href="comic-studio"]').count());
    await p.click('a[href="comic-studio"]');
    await wait();
  });
  await step('Репліки, перетягування, скасування та повторення', async () => {
    await p.goto(server.url + '/comic-studio');
    await wait();
    await p.fill('#words', 'Нова пригода!');
    await p.click('[data-color="3"]');
    let r = await p.locator('#page').boundingBox(),
      x = r.x + r.width * 0.28,
      y = r.y + r.height * 0.27;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - 40, y + 20, { steps: 4 });
    await p.mouse.up();
    assert.ok(await p.evaluate(() => O().kind === 'hero' && O().x < 0.26));
    await act('undo');
    assert.equal(await p.evaluate(() => O().x), 0.275);
    await act('redo');
    await p.click('[data-variant="3"]');
    assert.equal(await p.evaluate(() => O().n), 3);
  });
  await step('Сторінки, власний герой, поза і фон', async () => {
    await act('newPage');
    await p.click('[data-add="8"]');
    await tool('heroes');
    await act('makeHero');
    await p.fill('#heroName', 'Іскра');
    await p.selectOption('.maker [data-key=pose]', '3');
    await p.selectOption('.maker [data-key=face]', '2');
    await act('apply');
    assert.equal(await p.evaluate(() => O().look.pose), 3);
    await p.click('[data-face="1"]');
    assert.equal(await p.evaluate(() => book.people[0].face), 2);
    await tool('scenes');
    await act('makeBg');
    await p.selectOption('.maker [data-key=pattern]', '4');
    await act('apply');
    await act('pages');
    await act('duplicate');
    await act('backPage');
    await p.click('[data-page="1"]');
    assert.deepEqual(await p.evaluate(() => [book.pages.length, F().bg.pattern, F().parts[0].look.name]), [
      4,
      4,
      'Іскра',
    ]);
    await p.setInputFiles('#file', ROOT + '/icons/comic-studio-180.png');
    await p.waitForFunction(() => photos.length === 1);
    await p.evaluate(() => validate(packageBook()));
  });
  let saved;
  await step('Автозбереження, повторне відкриття, неправильний файл', async () => {
    saved = await file('save');
    let data = JSON.parse(saved);
    assert.equal(data.edvaultComic, 1);
    assert.equal(data.photos.length, 1);
    await p.waitForFunction(() => document.querySelector('#saved').textContent.includes('Збережено'));
    await p.reload();
    await wait();
    assert.equal(await p.evaluate(() => book.pages.length), 4);
    await act('files');
    await act('start');
    await act('newBook');
    assert.equal(await p.evaluate(() => book.pages.length), 1);
    await p.setInputFiles('#open', { name: 'saved.edcomic', mimeType: 'application/json', buffer: saved });
    await p.waitForFunction(() => book.pages.length === 4);
    assert.deepEqual(await p.evaluate(() => packageBook()), data);
    data.book.pages[0].frames[0].parts[0].n = 999;
    await p.setInputFiles('#open', {
      name: 'bad.edcomic',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
    await p.waitForFunction(() => document.getElementById('msg').textContent.includes('Не вдалося'));
    assert.deepEqual(await p.evaluate(() => packageBook()), JSON.parse(saved));
  });
  await step('Бібліотека речей, пошук, обране й перенесення між кадрами', async () => {
    await tool('things');
    assert.equal(await p.locator('[data-star]').count(), 156);
    assert.equal(await p.evaluate(() => items[0].name + ' ' + items[11].name), 'Скарб Ноутбук');
    await p.selectOption('#group', 'Транспорт');
    assert.equal(await p.locator('[data-star]').count(), 16);
    await p.fill('#search', 'машина');
    const car = p.locator('.prop-card:has([title="Авто"])');
    await car.locator('.loaded').waitFor();
    await car.locator('.star').click();
    await p.click('#onlyFavorites');
    assert.equal(await p.locator('[data-star]').count(), 1);
    const r = await p.locator('#page').boundingBox();
    await car
      .locator('.loaded')
      .dragTo(p.locator('#page'), { targetPosition: { x: r.width * 0.76, y: r.height * 0.73 } });
    assert.deepEqual(await p.evaluate(() => [frame, byKind(O())]), [2, 'Авто']);
    await act('undo');
    await act('redo');
    await p.click('#onlyFavorites');
    await p.fill('#search', 'компютер');
    await p.click('.prop-card .loaded[title="Комп’ютер"]');
    assert.equal(await p.evaluate(() => byKind(O())), 'Комп’ютер');
    const upload = p.waitForEvent('filechooser');
    await act('addThing');
    await (await upload).setFiles(ROOT + '/icons/comic-studio-180.png');
    await p.waitForFunction(() => photos.at(-1)?.use === 'thing');
    const exported = await file('save');
    await p.reload();
    await wait();
    await p.setInputFiles('#open', { name: 'props.edcomic', mimeType: 'application/json', buffer: exported });
    await p.waitForFunction(() => photos.at(-1)?.use === 'thing' && F().parts.length > 0);
    assert.deepEqual(await p.evaluate(() => packageBook()), JSON.parse(exported));
    await tool('things');
    await p.click('#onlyFavorites');
    assert.equal(await p.locator('[data-star]').count(), 1);
    await p.selectOption('#group', 'Мої');
    await p.locator('.prop-card .loaded').first().waitFor();
  });

  await step('PNG та всі сторінки PDF', async () => {
    const png = await file('png');
    assert.equal(png.readUInt32BE(16), 2000);
    assert.equal(png.readUInt32BE(20), 1536);
    const pdf = await file('pdf');
    assert.ok(pdf.toString('ascii', 0, 5) === '%PDF-');
    assert.match(pdf.toString('ascii', 0, 200), /Count 4/);
  });
  await step('Макети, усі герої та ефекти', async () => {
    assert.ok(
      await p.evaluate(async () => {
        const original = copy(P());
        for (let i = 0; i < layouts.length; i++) {
          layout(i);
          validate(packageBook());
        }
        layout(original.layout);
        if (P().frames[0].parts[0].size !== original.frames[0].parts[0].size) return false;
        for (let variant = 0; variant < cast.length; variant++) {
          put(actor(variant));
          validate(packageBook());
          editPart('delete');
        }
        for (let pose in modes.pose) {
          for (let face in modes.face) {
            let hero = person({ ...presets[0], pose: +pose, face: +face });
            let c = document.createElement('canvas');
            c.width = c.height = 120;
            thumb(c, hero);
          }
        }
        for (let k of ['heroes', 'scenes', 'things', 'fx', 'speech']) {
          chooseTab(k);
          for (let item of choices) {
            if (item.o) {
              if (item.o.kind === 'prop') await loadProp(item.o.n);
              put(copy(item.o));
              validate(packageBook());
              editPart('delete');
            } else setBg(item.bg);
          }
        }
        return true;
      }),
    );
  });
  await step('Вузькі екрани та темна тема', async () => {
    for (let width of [320, 390, 768, 1366]) {
      const ctx = await browser.newContext({
        viewport: { width, height: width === 320 ? 640 : 844 },
        isMobile: width < 900,
        hasTouch: true,
        colorScheme: 'dark',
      });
      const m = await newPage(ctx, errors);
      m.setDefaultTimeout(4000);
      await m.goto(server.url + '/comic-studio');
      await m.waitForSelector('[data-ready=yes]');
      if (width < 900) await m.tap('[data-tool=heroes]');
      await m.tap('[data-act=makeHero]');
      await m.tap('[data-act=shuffle]');
      assert.ok(
        await m.evaluate(
          () =>
            document.documentElement.scrollWidth === innerWidth &&
            document.querySelector('dialog').scrollWidth <= document.querySelector('dialog').clientWidth + 1,
        ),
      );
      await m.tap('[data-act=apply]');
      assert.ok(await m.evaluate(() => O().kind === 'person'));
      await ctx.close();
    }
  });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
