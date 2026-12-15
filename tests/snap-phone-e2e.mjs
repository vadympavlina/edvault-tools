// Редактор фото на телефоні: розкладка (полотно, параметри, інструменти знизу), жести, меню шторкою, горизонтальне положення.
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';

// зображення відкриваємо перетягуванням файлу, як у основному тесті
const openImage = async p => {
  await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = c.getContext('2d');
    g.fillStyle = '#eef1f5'; g.fillRect(0, 0, 1280, 720); g.fillStyle = '#2563eb'; g.fillRect(300, 300, 400, 120);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'shot.png', { type: 'image/png' }));
    document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await p.waitForSelector('#empty.hidden', { state: 'attached' });
  await p.waitForTimeout(400);
};
const open = async vp => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true, userAgent: UA });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(10000);
  await p.goto(server.url + '/snap-editor');
  await p.waitForSelector('#empty');
  return { ctx, p };
};
const box = (p, sel) => p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; }, sel);
const objCount = p => p.evaluate(() => window.SnapEdit.S.objects.length);
// жест пальцями через CDP: на кожному кроці список точок
const touch = async (ctx, p, steps) => {
  const c = await ctx.newCDPSession(p);
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: steps[0] });
  for (const s of steps.slice(1)) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: s });
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(800); // після різкого жесту Chromium короткий час гасить дотик (зупинка «інерції»), як і в Playwright
};

// дотик «як пальцем» тим самим каналом, що й жести (Playwright tap після жесту CDP інколи губить клік)
const tapEl = h => h.tap();

let { ctx, p } = await open({ width: 390, height: 844 });

await step('телефон: режим увімкнено, стрічка прихована, сторінка не прокручується', async () => {
  assert.ok(await p.evaluate(() => document.body.classList.contains('phone')));
  assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('ribbon')).display), 'none');
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1));
});
await openImage(p);
await step('розкладка: зверху смуга, полотно, параметри, знизу інструменти', async () => {
  const t = await box(p, '.topbar'), v = await box(p, '#viewport'), pr = await box(p, '#propbar'), r = await box(p, '#rail');
  assert.ok(t.b <= v.y + 1 && v.b <= pr.y + 1 && pr.b <= r.y + 1, JSON.stringify({ t, v, pr, r }));
  assert.ok(v.h > 400, 'полотно має займати більшу частину екрана: ' + v.h);
  assert.ok(Math.abs(r.b - 844) < 2, 'інструменти притиснуті до низу');
});
await step('цілі дотику: інструменти, верхні кнопки й параметри не менші за 44 пікселі', async () => {
  const small = await p.evaluate(() => [...document.querySelectorAll('.rail .tool, .ph-top, .topbar .split .btn, #propbar .pb-btn')]
    .filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 43.5 || r.height < 43.5); })
    .map(b => (b.dataset.tool || b.className) + ':' + Math.round(b.getBoundingClientRect().width) + 'x' + Math.round(b.getBoundingClientRect().height)));
  assert.deepEqual(small, []);
});
await step('підписи під значками інструментів', async () => {
  const l = await p.$$eval('.rail .tool .ph-l', e => e.map(x => x.textContent));
  assert.ok(l.includes('Стрілка') && l.includes('Приховати') && l.includes('Текст'), l.join());
});
await step('один палець малює: стрілка з’являється на полотні', async () => {
  await p.tap('.rail [data-tool=arrow]');
  const v = await box(p, '#viewport'), n0 = await objCount(p), y = v.y + v.h / 2, x = v.x + v.w / 2;
  await touch(ctx, p, [[{ x: x - 60, y, id: 1 }], [{ x: x - 20, y: y + 10, id: 1 }], [{ x: x + 40, y: y + 30, id: 1 }]]);
  await p.waitForTimeout(300);
  assert.equal(await objCount(p), n0 + 1);
});
await step('верхні кнопки «Скасувати» й «Повторити» працюють', async () => {
  const n = await objCount(p);
  const tops = await p.$$('.topbar .ph-top');
  assert.equal(tops.length, 3, 'меню, скасувати, повторити');
  await p.waitForFunction(() => !document.querySelectorAll('.topbar .ph-top')[1].disabled);
  await tapEl(tops[1]);
  await p.waitForFunction(n0 => window.SnapEdit.S.objects.length === n0, n - 1);
  assert.equal(await objCount(p), n - 1, 'скасування');
  await p.waitForFunction(() => !document.querySelectorAll('.topbar .ph-top')[2].disabled);
  await tapEl(tops[2]);
  await p.waitForFunction(n0 => window.SnapEdit.S.objects.length === n0, n);
  assert.equal(await objCount(p), n, 'повторення');
});
await step('двома пальцями змінюється масштаб полотна', async () => {
  const z0 = await p.evaluate(() => window.SnapEdit.S.view.z), v = await box(p, '#viewport'), y = v.y + v.h / 2, cx = v.x + v.w / 2;
  const pts = d => [{ x: cx - d, y, id: 1 }, { x: cx + d, y, id: 2 }];
  await touch(ctx, p, [pts(30), pts(50), pts(80), pts(110)]);
  await p.waitForTimeout(250);
  const z1 = await p.evaluate(() => window.SnapEdit.S.view.z);
  assert.ok(z1 > z0 * 1.5, `масштаб ${z0} → ${z1}`);
});
await step('меню шторкою: файл, зображення, вигляд; пункт запускає дію, вікно виїжджає знизу', async () => {
  await p.tap('.ph-burger');
  await p.waitForSelector('#phSheet:not([hidden])');
  const items = await p.$$eval('#phSheet .ph-it', e => e.map(x => x.textContent));
  for (const k of ['Відкрити зображення', 'Нове полотно', 'Зберегти PNG', 'Копіювати в буфер', 'Поля й тінь', 'Світла чи темна тема']) assert.ok(items.includes(k), 'немає пункту ' + k);
  const sh = await box(p, '#phSheet');
  assert.ok(sh.x === 0 && sh.w === 390 && sh.b >= 843);
  await p.locator('#phSheet .ph-it', { hasText: 'Нове полотно' }).tap();
  await p.waitForSelector('#newModal.open');
  await p.waitForTimeout(450);
  const m = await box(p, '#newModal .modal');
  assert.ok(m.x === 0 && m.w === 390 && m.b >= 843, 'вікно знизу: ' + JSON.stringify(m));
  await p.locator('#newModal [data-close]').first().tap();
  await p.waitForFunction(() => !document.getElementById('newModal').classList.contains('open'));
});
await step('підказки для телефона', async () => {
  await p.tap('.ph-burger');
  await p.locator('#phSheet [data-tips]').tap();
  await p.waitForSelector('#phSheet .ph-tips li');
  assert.ok((await p.$$('#phSheet .ph-tips li')).length >= 4);
  await p.tap('#phSheet [data-close]');
  await p.waitForSelector('#phSheet', { state: 'hidden' });
});
const chooseTool = async label => {
  await p.tap('#railAll');
  await p.locator('#toolGrid button').filter({hasText:label}).first().tap();
};
await step('шість команд без гортання, розгорнута палітра й повернення до фото',async () => {
  assert.equal(await p.locator('#rail .tool:visible').count(),6);
  assert.ok(await p.locator('#rail').evaluate(r => r.scrollWidth <= r.clientWidth));
  await p.tap('.moreProps');
  assert.equal(await p.locator('#propbar .sw:visible').count(),10);
  await p.tap('.moreProps');
  await p.tap('#zoomFit');
});
await step('рух одним пальцем і подвійний дотик не додають позначок',async () => {
  await p.tap('#railPan');
  const before = await objCount(p);
  const view = () => p.evaluate(() => SnapEdit.S.view);
  const initial = await view();
  await p.touchscreen.tap(184,315); await p.touchscreen.tap(184,315);
  assert.ok((await view()).z > initial.z*2);
  const x = (await view()).x;
  await touch(ctx,p,[[{x:124,y:340,id:1}],[{x:194,y:328,id:1}]]);
  assert.ok((await view()).x > x+50);
  assert.equal(await objCount(p),before);
  await p.tap('#railPan'); await p.tap('#zoomFit');
});
await step('масштабування з інструментами тексту й нумерації не створює об’єкти',async () => {
  const before = await objCount(p);
  for (const name of ['Текст','Кроки']) {
    await chooseTool(name);
    const pair = d => [{x:195-d,y:340,id:1},{x:195+d,y:340,id:2}];
    await touch(ctx,p,[pair(25),pair(44)]);
    assert.equal(await objCount(p),before);
    assert.ok(await p.locator('#captionModal').isHidden());
    await p.tap('#zoomFit');
  }
});
await step('введення підпису, вибір зі списку, скасування змін',async () => {
  await chooseTool('Текст');
  await p.touchscreen.tap(120,344);
  await p.fill('#captionInput','Моє фото');
  await p.tap('#captionDone');
  await p.tap('#railAll');
  await p.locator('.markRow').filter({hasText:'Моє фото'}).tap();
  await p.tap('.moreProps');
  await p.tap('[data-p=editText]');
  await p.fill('#captionInput','Чернетка');
  await p.tap('#captionModal [data-close]');
  assert.equal(await p.evaluate(() => SnapEdit.S.objects.at(-1).text),'Моє фото');
});
await step('лупа під час руху й відновлення кадру після перерваного жесту',async () => {
  await p.tap('#rail [data-tool=crop]');
  await p.selectOption('#cropRatio','1:1');
  const crop = () => p.evaluate(() => SnapEdit.S.crop);
  const before = await crop();
  const c = await ctx.newCDPSession(p);
  const send = (type,touchPoints) => c.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',[{x:195,y:375,id:1}]);
  await send('touchMove',[{x:235,y:375,id:1}]);
  await p.waitForSelector('#fingerLens');
  assert.ok((await crop()).x > before.x);
  await send('touchStart',[{x:235,y:375,id:1},{x:145,y:375,id:2}]);
  await send('touchEnd',[]);
  assert.deepEqual(await crop(),before);
  assert.ok(await p.locator('#fingerLens').isHidden());
  await p.tap('[data-p=cropCancel]');
});
await step('фільтри з нижньої панелі і точний крок повзунка',async () => {
  await p.tap('#railFilters');
  await p.tap('.ap-filter[data-f=warm]');
  await p.tap('.ap-step >> nth=0');
  assert.equal(await p.evaluate(() => SnapEdit.S.adj.famt),.99);
  await p.tap('[data-ap=exit]');
});
await ctx.close();

({ ctx, p } = await open({ width: 844, height: 390 }));
await openImage(p);
await step('горизонтально: інструменти ліворуч, полотно праворуч, параметри внизу', async () => {
  assert.ok(await p.evaluate(() => document.body.classList.contains('land')));
  const r = await box(p, '#rail'), v = await box(p, '#viewport'), pr = await box(p, '#propbar');
  assert.ok(r.r <= v.x + 1, 'інструменти ліворуч: ' + JSON.stringify({ r, v }));
  assert.ok(v.w > 600 && v.h > 200, JSON.stringify(v));
  assert.ok(pr.y >= v.b - 1);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1));
});
await ctx.close();

await step('комп’ютер: бічні інструменти з’являються після відкриття фото', async () => {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const d = await newPage(c, errors);
  await d.goto(server.url + '/snap-editor');
  await d.waitForSelector('#empty');
  assert.ok(!(await d.evaluate(() => document.body.classList.contains('phone'))));
  assert.ok(await d.isHidden('#ribbon'));
  await openImage(d);
  assert.ok(await d.isVisible('#ribbon'));
  assert.ok((await box(d, '#ribbon')).r <= (await box(d, '#viewport')).x + 1);
  assert.equal(await d.evaluate(() => [...document.querySelectorAll('.ph-top')].every(b => getComputedStyle(b).display === 'none')), true);
  await c.close();
});
await step('без помилок у консолі', async () => assert.deepEqual(errors, []));
await browser.close();
server.close();
