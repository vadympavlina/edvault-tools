// node tests/textcraft-studio-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(),
  browser = await launch(),
  errors = [];
const url = server.url + '/text-craft';
const ready = (p) => p.waitForFunction(() => window.TextCraft?.state.docId);
const text = (p) => p.locator('#editor').textContent();
const id = (p) => p.evaluate(() => TextCraft.state.docId);
async function open(ctx) {
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(4600);
  await p.goto(url);
  await ready(p);
  return p;
}
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 850 } });
  const p = await open(ctx);
  const original = await id(p);
  await step('Шаблони завжди створюють окремий документ і не потрапляють в експорт', async () => {
    assert.equal(await p.locator('#quickTemplates button').count(), 3);
    assert.ok(await p.locator('#starter').isVisible());
    assert.ok(!(await p.evaluate(() => TextCraft.exportClone().innerHTML.includes('data-template'))));
    await p.fill('#docTitle', 'Мій перший документ');
    await p.locator('#editor h1').click();
    await p.keyboard.insertText('Важливий текст');
    assert.ok(await p.locator('#starter').isHidden());
    await p.click('.tc-gallery-btn');
    assert.equal(await p.locator('#allTemplates button').count(), 6);
    await p.click('#allTemplates [data-template="3"]');
    await p.waitForSelector('#editor table');
    assert.notEqual(await id(p), original);
    assert.match((await p.evaluate((id) => TextCraft.Store.get(id), original)).html, /Важливий текст/);
    await p.click('[data-id="' + original + '"] .di-txt');
    await p.waitForFunction((id) => TextCraft.state.docId === id, original);
    assert.equal(await text(p), 'Важливий текст');
  });
  await step('Пошук крізь жирний текст і курсив, регістр, навігація та заміна одним кроком', async () => {
    await p.evaluate(() => {
      document.querySelector('#editor').innerHTML =
        '<h1>Карта</h1><p><b>кар</b><i>та</i> і карта. <a href="https://example.org/">C++</a></p><p>кар<br>та</p>';
      TextCraft.History.commit();
      document.querySelector('#editor').focus();
    });
    const before = await p.locator('#editor').innerHTML();
    await p.keyboard.press('Control+f');
    await p.fill('#findText', 'карта');
    assert.equal(await p.textContent('#findCount'), '1 / 3');
    await p.press('#findText', 'Shift+Enter');
    assert.equal(await p.textContent('#findCount'), '3 / 3');
    await p.click('#findCase');
    assert.equal(await p.textContent('#findCount'), '1 / 2');
    assert.equal(await p.locator('#editor').innerHTML(), before);
    await p.click('#showReplace');
    await p.fill('#replaceText', 'мапа');
    await p.click('#replaceAll');
    assert.equal(await text(p), 'Картамапа і мапа. C++карта');
    assert.equal(await p.locator('#editor b').textContent(), 'мапа');
    assert.equal(await p.textContent('#findCount'), '0 / 0');
    await p.click('#btnUndo');
    assert.equal(await p.locator('#editor').innerHTML(), before);
    await p.click('#btnRedo');
    assert.match(await text(p), /мапа і мапа/);
    await p.fill('#findText', 'C++');
    assert.equal(await p.textContent('#findCount'), '1 / 1');
    await p.fill('#replaceText', '<img>');
    await p.click('#replaceOne');
    assert.equal(await p.locator('#editor img').count(), 0);
    assert.equal(await p.locator('#editor a').textContent(), '<img>');
    await p.keyboard.press('Escape');
    assert.ok(await p.locator('#findPanel').isHidden());
    assert.equal(
      await p.evaluate(() => CSS.highlights.has('tc-match') || CSS.highlights.has('tc-current')),
      false,
    );
  });
  await step('Автозбереження, повторне відкриття і режим зосередження', async () => {
    await p.waitForFunction(() => TextCraft.state.version === TextCraft.state.savedVersion);
    const html = await p.locator('#editor').innerHTML();
    await p.reload();
    await ready(p);
    assert.equal(await p.locator('#editor').innerHTML(), html);
    await p.click('#focusToggle');
    assert.ok((await p.isHidden('#drawer')) && (await p.isHidden('#toolbar')));
    await p.keyboard.press('Escape');
    assert.ok((await p.isVisible('#drawer')) && (await p.isVisible('#toolbar')));
  });
  await step('У вкладці перегляду заміна заблокована', async () => {
    const other = await open(ctx);
    try {
      await other.waitForSelector('body.tc-readonly');
      await other.click('#findToggle');
      await other.fill('#findText', 'мапа');
      assert.equal(await other.textContent('#findCount'), '1 / 2');
      assert.ok(await other.isDisabled('#replaceAll'));
      assert.ok(await other.isDisabled('#showReplace'));
    } finally {
      await other.close();
    }
  });
  await step('Після помилки запису документ лишається відкритим, збереження можна повторити', async () => {
    const result = await p.evaluate(async () => {
      const { Store, state } = TextCraft;
      const saved = Store.put,
        log = console.error;
      const input = document.querySelector('#docTitle');
      try {
        console.error = () => {};
        Store.put = async () => {
          throw new Error('test storage full');
        };
        input.value = 'Незбережена назва';
        input.dispatchEvent(new Event('input'));
        await newDoc();
        return [state.docId, document.querySelector('#saveText').textContent, input.value];
      } finally {
        Store.put = saved;
        console.error = log;
      }
    });
    assert.deepEqual(result, [original, 'Не збережено', 'Незбережена назва']);
    await p.keyboard.press('Control+s');
    await p.waitForSelector('#saveState:not(.error):not(.dirty)');
    assert.equal((await p.evaluate((id) => TextCraft.Store.get(id), original)).title, 'Незбережена назва');
  });
  await step('Правка під час запису потрапляє у сховище перед переходом', async () => {
    const title = await p.evaluate(async () => {
      const { Store, state } = TextCraft,
        saved = Store.put,
        old = state.docId;
      const input = document.querySelector('#docTitle');
      const change = (value) => {
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      try {
        Store.put = async function (rec) {
          Store.put = saved;
          change('Остаточна назва');
          return saved.call(this, rec);
        };
        change('Чернетка');
        await newDoc();
        return (await Store.get(old)).title;
      } finally {
        Store.put = saved;
      }
    });
    assert.equal(title, 'Остаточна назва');
  });
  await step('Великий документ — навігація і заміна всіх збігів, включно з кінцем тексту', async () => {
    await p.evaluate(() => {
      document.querySelector('#editor').innerHTML = '<h1>Тест</h1><p>' + 'сонце '.repeat(1250) + '</p>';
      TextCraft.History.commit();
    });
    await p.keyboard.press('Control+h');
    await p.fill('#findText', 'сонце');
    await p.click('#findPrev');
    assert.equal(await p.textContent('#findCount'), '1250 / 1250');
    await p.fill('#replaceText', 'зоря');
    await p.click('#replaceAll');
    assert.equal(await text(p), 'Тест' + 'зоря '.repeat(1250));
    await p.click('#toast .t-act');
    assert.equal(await text(p), 'Тест' + 'сонце '.repeat(1250));
    await p.click('#findClose');
  });
  await step('Без IndexedDB немає хибної позначки про збереження', async () => {
    const tmp = await browser.newContext();
    try {
      await tmp.addInitScript(() => Object.defineProperty(window, 'indexedDB', { value: undefined }));
      const page = await open(tmp);
      assert.equal(await page.textContent('#saveText'), 'Лише у вкладці');
    } finally {
      await tmp.close();
    }
  });
  await step('Телефон і планшет у темній темі, вкладки та інструменти без горизонтальної прокрутки', async () => {
    const phone = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      colorScheme: 'dark',
    });
    try {
      const page = await open(phone);
      for (const width of [320, 390, 768, 1024, 1200]) {
        await page.setViewportSize({ width, height: 790 });
        for (const tab of ['file', 'insert', 'header', 'view', 'home']) {
          await page.tap('[data-rtab="' + tab + '"]');
          const overflow = await page.evaluate(() =>
            [...document.querySelectorAll('.topbar,.rb-tabs,.rb-panel:not([hidden]),.app-body')].some(
              (n) => n.scrollWidth > n.clientWidth + 1,
            ),
          );
          assert.ok(!overflow, width + ' ' + tab);
        }
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.tap('#quickTemplates [data-template="2"]');
      await page.waitForSelector('#editor .tc-checklist');
      await page.tap('#formatMore');
      assert.ok(await page.isVisible('#tb-ol'));
      await page.tap('#formatMore');
      assert.ok(await page.isHidden('#tb-ol'));
      await page.tap('#findToggle');
      await page.fill('#findText', 'Справи');
      await page.tap('#showReplace');
      await page.fill('#replaceText', 'Мої справи');
      await page.tap('#replaceOne');
      assert.match(await text(page), /Мої справи/);
      await page.tap('#findClose');
      await page.tap('#btnUndo');
      assert.doesNotMatch(await text(page), /Мої справи/);
      await page.tap('[data-rtab=view]');
      await page.tap('[data-focus]');
      await page.tap('#focusToggle');
      assert.ok(await page.isVisible('#toolbar'));
    } finally {
      await phone.close();
    }
  });
  await step('Жодної неочікуваної помилки у консолі', async () => assert.deepEqual(errors, []));
} finally {
  await browser.close();
  server.close();
}
