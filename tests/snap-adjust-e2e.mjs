// Редактор фото: корекція (світло, колір, зерно, фільтри), порівняння «до/після», історія, експорт, збереження сесії, поворот.
// Комп'ютер: вкладки верхнього меню. Телефон: режим «Корекція» знизу.
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];

// тестове фото: градієнт, смуги й сіра пляма
const openPhoto = async p => {
  await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 600; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 900, 600); gr.addColorStop(0, '#2a5bd7'); gr.addColorStop(0.5, '#99aaaa'); gr.addColorStop(1, '#e8923a');
    g.fillStyle = gr; g.fillRect(0, 0, 900, 600); g.fillStyle = '#888888'; g.fillRect(300, 200, 300, 200); g.fillStyle = '#d33'; g.fillRect(20, 20, 100, 60);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer(); dt.items.add(new File([blob], 'photo.png', { type: 'image/png' }));
    document.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await p.waitForSelector('#empty.hidden', { state: 'attached' });
  await p.waitForTimeout(300);
};
// знімок готового зображення (як піде у файл): значення пікселя й розкид у квадраті
const shot = (p, pts = [[450, 300]]) => p.evaluate(pts => {
  const cv = window.SnapEdit.exportCanvas(), g = cv.getContext('2d');
  const px = pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3));
  const d = g.getImageData(350, 250, 100, 100).data; let m = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { m += d[i]; n++; } m /= n; let v = 0; for (let i = 0; i < d.length; i += 4) v += (d[i] - m) ** 2;
  return { px, sd: Math.sqrt(v / n), w: cv.width, h: cv.height };
}, pts);
const adj = p => p.evaluate(() => JSON.parse(JSON.stringify(window.SnapEdit.S.adj)));

const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
await p.goto(server.url + '/snap-editor');
await p.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('edvault-snapedit'); });
await p.reload();
await p.waitForSelector('#empty');

await step('вкладки «Фільтри», «Корекція», «Ефекти» у верхньому меню; без фото повзунки вимкнені', async () => {
  for (const t of ['filters', 'adjust', 'effects']) assert.equal(await p.locator(`.rb-tab[data-rtab="${t}"]`).count(), 1, t);
  await p.click('.rb-tab[data-rtab="adjust"]');
  assert.ok(await p.locator('.ad-panel[data-panel="adjust"]').isVisible());
  assert.ok(await p.locator('.ad-panel[data-panel="adjust"] input[data-k="exposure"]').isDisabled());
});
await openPhoto(p);
const base = await shot(p, [[450, 300], [60, 50]]);

await step('повзунок експозиції змінює фото, у файл теж потрапляє; крок в історії з’являється після відпускання', async () => {
  const hist0 = await p.evaluate(() => window.SnapEdit.S.hist.length);
  await p.locator('.ad-panel[data-panel="adjust"] input[data-k="exposure"]').evaluate(el => { el.value = 50; el.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.equal((await adj(p)).exposure, 0.5);
  assert.equal(await p.evaluate(() => window.SnapEdit.S.hist.length), hist0, 'під час перетягування крок ще не записано');
  await p.locator('.ad-panel[data-panel="adjust"] input[data-k="exposure"]').evaluate(el => el.dispatchEvent(new Event('change', { bubbles: true })));
  assert.equal(await p.evaluate(() => window.SnapEdit.S.hist.length), hist0 + 1);
  const s = await shot(p, [[450, 300]]);
  assert.ok(s.px[0][0] > base.px[0][0] + 25, `світліше: ${base.px[0]} → ${s.px[0]}`);
  assert.equal(await p.locator('.ad-panel[data-panel="adjust"] .ad-row[data-k="exposure"] output').innerText(), '50');
});
await step('скасування повертає значення й повзунок, повторення вертає знову', async () => {
  await p.keyboard.press('Control+z');
  assert.equal((await adj(p)).exposure, 0);
  assert.equal(await p.locator('.ad-panel[data-panel="adjust"] input[data-k="exposure"]').inputValue(), '0');
  assert.deepEqual((await shot(p, [[450, 300]])).px[0], base.px[0]);
  await p.keyboard.press('Control+Shift+z');
  assert.equal((await adj(p)).exposure, 0.5);
});
await step('подвійне клацання по назві скидає параметр', async () => {
  await p.locator('.ad-panel[data-panel="adjust"] .ad-row[data-k="exposure"] .ad-l').dblclick();
  assert.equal((await adj(p)).exposure, 0);
});
await step('насиченість −100 робить кольорові ділянки сірими; Ч/Б теж', async () => {
  await p.evaluate(() => window.SnapEdit.setAdj({ saturation: -1 }, { commit: true }));
  const s = await shot(p, [[60, 50]]); const [r, g, b] = s.px[0];
  assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 6, 'червона пляма стала сірою: ' + s.px[0]);
  await p.evaluate(() => window.SnapEdit.setAdj({ saturation: 0, mono: 1 }, { commit: true }));
  const m = (await shot(p, [[60, 50]])).px[0]; assert.ok(Math.max(...m) - Math.min(...m) < 6, 'Ч/Б: ' + m);
  await p.evaluate(() => window.SnapEdit.setAdj({ mono: 0 }, { commit: true }));
});
await step('зерно: розкид пікселів росте, розмір зерна змінює візерунок, результат повторюваний', async () => {
  const flat = await shot(p);
  await p.click('.rb-tab[data-rtab="effects"]');
  await p.locator('.ad-panel[data-panel="effects"] input[data-k="grain"]').evaluate(el => { el.value = 70; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  const g1 = await shot(p);
  assert.ok(g1.sd > flat.sd + 8, `зерно має додати розкид: ${flat.sd.toFixed(1)} → ${g1.sd.toFixed(1)}`);
  assert.deepEqual((await shot(p)).px, g1.px, 'без зміни налаштувань зерно однакове (експорт = перегляд)');
  await p.evaluate(() => window.SnapEdit.setAdj({ grainSize: 1 }, { commit: true }));
  const g2 = await shot(p); assert.notDeepEqual(g2.px, g1.px, 'інший розмір зерна дає інший візерунок');
  await p.evaluate(() => window.SnapEdit.setAdj({ grain: 0 }, { commit: true }));
  assert.ok(Math.abs((await shot(p)).sd - flat.sd) < 1.5, 'зерно вимкнено');
});
await step('віньєтка затемнює краї, центр лишається', async () => {
  const sum = v => v[0] + v[1] + v[2], plain = await shot(p, [[450, 300], [3, 598]]);
  await p.evaluate(() => window.SnapEdit.setAdj({ vignette: 0.8 }, { commit: true }));
  const s = await shot(p, [[450, 300], [3, 598]]);
  assert.ok(sum(s.px[1]) < sum(plain.px[1]) * 0.45, `кут темнішає: ${plain.px[1]} → ${s.px[1]}`);
  assert.ok(Math.abs(sum(s.px[0]) - sum(plain.px[0])) < 30, 'центр майже не змінився');
  await p.evaluate(() => window.SnapEdit.setAdj({ vignette: 0 }, { commit: true }));
});
await step('фільтр «Плівка»: мініатюри намальовано, вибір застосовується, сила його послаблює', async () => {
  await p.click('.rb-tab[data-rtab="filters"]');
  await p.waitForFunction(() => document.querySelectorAll('.ad-f canvas').length === 15 && [...document.querySelectorAll('.ad-f canvas')].every(c => c.width > 10));
  await p.click('.ad-f[data-f="film"]');
  assert.equal((await adj(p)).fid, 'film');
  assert.equal(await p.locator('.ad-f[data-f="film"]').getAttribute('aria-selected'), 'true');
  const full = await shot(p);
  assert.ok(full.sd > base.sd + 3, 'у плівки є зерно');
  await p.locator('#adAmt input').evaluate(el => { el.value = 0; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  const none = await shot(p);
  assert.ok(none.sd < full.sd - 3, 'сила 0 прибирає дію фільтра');
  await p.locator('#adAmt input').evaluate(el => { el.value = 100; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
});
await step('«До / Після»: поки тримаємо кнопку, видно оригінал', async () => {
  const withFx = await shot(p);
  await p.evaluate(() => window.SnapEdit.setCompare(true));
  const live = await p.evaluate(() => { const g = document.getElementById('canvas').getContext('2d'); return [...g.getImageData(450, 300, 1, 1).data].slice(0, 3); });
  await p.evaluate(() => window.SnapEdit.setCompare(false));
  assert.deepEqual(live, base.px[0], 'на полотні оригінал');
  assert.notDeepEqual(withFx.px[0], base.px[0]);
});
await step('«Авто» вирівнює світло, «Скинути» повертає все, «Копіювати» і «Вставити» переносять налаштування', async () => {
  await p.click('.ad-panel[data-panel="filters"] [data-adj="reset"]');
  assert.deepEqual((await adj(p)).fid, 'none');
  await p.click('.ad-panel[data-panel="filters"] [data-adj="auto"]');
  const a = await adj(p);
  assert.ok(Object.entries(a).some(([k, v]) => ['exposure', 'contrast', 'whites', 'blacks', 'vibrance'].includes(k) && Math.abs(v) > 0.01), 'авто щось виставило');
  await p.click('.ad-panel[data-panel="filters"] [data-adj="copy"]');
  await p.click('.ad-panel[data-panel="filters"] [data-adj="reset"]');
  assert.ok(await p.locator('.ad-panel[data-panel="filters"] [data-adj="paste"]').isEnabled());
  await p.click('.ad-panel[data-panel="filters"] [data-adj="paste"]');
  assert.deepEqual(await adj(p), a);
});
await step('корекція лишається після перезавантаження сторінки (автозбереження сесії)', async () => {
  await p.evaluate(() => window.SnapEdit.setAdj({ grain: 0.4, temp: 0.3 }, { commit: true }));
  const want = await adj(p);
  await p.waitForTimeout(1200);
  await p.reload();
  await p.waitForFunction(() => window.SnapEdit && window.SnapEdit.S.doc, null, { timeout: 15000 });
  assert.deepEqual(await adj(p), want);
  await p.click('.rb-tab[data-rtab="adjust"]');
  assert.equal(await p.locator('.ad-panel[data-panel="adjust"] input[data-k="temp"]').inputValue(), '30');
});
await step('позначки малюються поверх фото й не зазнають корекції', async () => {
  await p.evaluate(() => { const E = window.SnapEdit; E.setAdj({ saturation: -1, mono: 1 }, { commit: true }); E.S.objects.push({ id: 'r1', type: 'rect', x: 600, y: 100, w: 100, h: 100, color: '#ff0000', width: 8, fill: 'solid' }); E.commit(); });
  const s = await shot(p, [[650, 150]]); const [r, g, b] = s.px[0];
  assert.ok(r > 200 && g < 60 && b < 60, 'червона позначка лишилась червоною: ' + s.px[0]);
  await p.evaluate(() => { const E = window.SnapEdit; E.S.objects.length = 0; E.setAdj({ saturation: 0, mono: 0 }, { commit: true }); });
});
await step('поворот і віддзеркалення: розмір, позначки й корекція переносяться; скасування працює', async () => {
  await p.evaluate(() => { const E = window.SnapEdit; E.S.objects.push({ id: 'r2', type: 'rect', x: 40, y: 40, w: 120, h: 60, color: '#00f', width: 4, fill: 'none' }); E.setAdj({ contrast: 0.2 }, { commit: true }); });
  await p.click('#menuBtn');
  await p.click('[data-act="rotR"]');
  const r = await p.evaluate(() => { const E = window.SnapEdit, o = E.S.objects[0]; return { w: E.S.doc.w, h: E.S.doc.h, rect: [o.x, o.y, o.w, o.h], contrast: E.S.adj.contrast }; });
  assert.deepEqual([r.w, r.h], [600, 900]); assert.deepEqual(r.rect, [560, 40, -60, 120]); assert.equal(r.contrast, 0.2);
  await p.click('#menuBtn');
  await p.click('[data-act="flipH"]');
  assert.deepEqual(await p.evaluate(() => window.SnapEdit.S.objects[0].x), 40, 'віддзеркалення по горизонталі');
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z');
  assert.deepEqual(await p.evaluate(() => [window.SnapEdit.S.doc.w, window.SnapEdit.S.doc.h]), [900, 600]);
});
await ctx.close();

// ── телефон ──
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true });
const m = await newPage(mctx, errors);
m.setDefaultTimeout(10000);
await m.goto(server.url + '/snap-editor');
await m.waitForSelector('#empty');
await openPhoto(m);
const box = (sel) => m.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom }; }, sel);

await step('телефон: у нижньому рядку є «Корекція»; вона відкриває режим із категоріями, рядком параметрів і повзунком', async () => {
  await m.tap('#railAdj');
  await m.waitForSelector('body.adj-mode');
  for (const s of ['#adjPanel', '#adjCats']) assert.ok(await m.locator(s).isVisible(), s);
  assert.equal(await m.locator('#propbar').isVisible(), false);
  const v = await box('#viewport'), pn = await box('#adjPanel'), ct = await box('#adjCats');
  assert.ok(v.b <= pn.y + 1 && pn.b <= ct.y + 1, 'порядок: полотно, повзунок, категорії');
  assert.ok(v.h > 380, 'полотно лишається великим: ' + v.h);
  assert.ok(Math.abs(ct.b - 844) < 2);
  const small = await m.evaluate(() => [...document.querySelectorAll('#adjCats .ap-cat, #adjPanel .ap-b, #adjPanel .ap-chip')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 43.5 || r.height < 43.5); }).length);
  assert.equal(small, 0, 'цілі дотику не менші за 44 px');
});
await step('телефон: параметр обирається в рядку, повзунок змінює фото й показує значення', async () => {
  const b0 = await shot(m);
  await m.tap('.ap-chip[data-k="brightness"]');
  assert.equal(await m.locator('#apName').innerText(), 'Яскравість');
  await m.locator('#apRange').evaluate(el => { el.value = 60; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.equal((await adj(m)).brightness, 0.6);
  assert.equal(await m.locator('#apOut').innerText(), '60');
  assert.ok((await shot(m)).px[0][0] > b0.px[0][0] + 20);
  assert.equal(await m.locator('.ap-chip[data-k="brightness"] b').innerText(), '60');
  await m.tap('#adjPanel [data-ap="reset"]');
  assert.equal((await adj(m)).brightness, 0);
});
await step('телефон: категорія «Зерно» і її повзунки', async () => {
  await m.tap('.ap-cat[data-cat="grain"]');
  assert.deepEqual(await m.$$eval('#apChips .ap-chip', e => e.map(x => x.dataset.k)), ['grain', 'grainSize', 'grainRough']);
  const flat = await shot(m);
  await m.locator('#apRange').evaluate(el => { el.value = 80; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.ok((await shot(m)).sd > flat.sd + 8, 'зерно додало розкид');
});
await step('телефон: фільтри з мініатюрами; сила фільтра повзунком', async () => {
  await m.tap('.ap-cat[data-cat="filters"]');
  await m.waitForFunction(() => document.querySelectorAll('.ap-filter canvas').length === 15 && [...document.querySelectorAll('.ap-filter canvas')].every(c => c.width > 10));
  await m.tap('.ap-filter[data-f="cine"]');
  assert.equal((await adj(m)).fid, 'cine');
  assert.equal(await m.locator('#apName').innerText(), 'Сила фільтра');
  await m.locator('#apRange').evaluate(el => { el.value = 40; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  assert.equal((await adj(m)).famt, 0.4);
});
await step('телефон: «Скинути» у категоріях, «Готово» повертає звичайні інструменти', async () => {
  await m.tap('#adjCats [data-adj="reset"]');
  assert.equal((await adj(m)).fid, 'none');
  await m.tap('#adjCats [data-ap="exit"]');
  await m.waitForFunction(() => !document.body.classList.contains('adj-mode'));
  assert.ok(await m.locator('#rail').isVisible());
  assert.ok(await m.locator('#propbar').isVisible());
});
await step('телефон: у меню є поворот і віддзеркалення', async () => {
  await m.tap('.ph-burger');
  const items = await m.$$eval('#phSheet .ph-it', e => e.map(x => x.textContent));
  for (const k of ['Повернути ліворуч', 'Повернути праворуч', 'Віддзеркалити', 'Перевернути']) assert.ok(items.includes(k), k);
  await m.locator('#phSheet .ph-it', { hasText: 'Повернути праворуч' }).tap();
  await m.waitForFunction(() => window.SnapEdit.S.doc.w === 600);
});
await mctx.close();

await step('горизонтально на телефоні: категорії в колонці ліворуч, повзунок унизу', async () => {
  const c = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true });
  const l = await newPage(c, errors); l.setDefaultTimeout(10000);
  await l.goto(server.url + '/snap-editor'); await l.waitForSelector('#empty'); await openPhoto(l);
  await l.tap('#railAdj'); await l.waitForSelector('body.adj-mode');
  const r = await l.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); const c = q('#adjCats'), v = q('#viewport'), p = q('#adjPanel'); return { cr: c.right, vx: v.x, py: p.y, vb: v.bottom, ox: document.documentElement.scrollWidth <= innerWidth + 1, oy: document.documentElement.scrollHeight <= innerHeight + 1, vh: v.height }; });
  assert.ok(r.cr <= r.vx + 1, 'категорії ліворуч'); assert.ok(r.py >= r.vb - 1, 'повзунок під полотном'); assert.ok(r.ox && r.oy); assert.ok(r.vh > 150, 'полотно ' + r.vh);
  await c.close();
});

await step('без помилок у консолі', async () => assert.deepEqual(errors, []));
await browser.close();
server.close();
