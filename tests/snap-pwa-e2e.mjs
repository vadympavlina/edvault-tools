// Редактор фото як застосунок: маніфест і значки, повнота кешу, робота без мережі, прийом зображень зі «Поділитися», межі області service worker.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, launch, newPage, step, ROOT } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];

await step('маніфест: поля, значки, ярлики, обмін файлами', async () => {
  const m = JSON.parse(readFileSync(join(ROOT, 'snap-editor.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.ok(m.name && m.short_name && m.lang === 'uk' && m.theme_color && m.background_color);
  assert.equal(m.scope, '/snap-editor');
  assert.ok(m.start_url.startsWith('/snap-editor'));
  const sizes = new Set(m.icons.map(i => `${i.sizes}:${i.purpose || 'any'}`));
  for (const k of ['192x192:any', '512x512:any', '192x192:maskable', '512x512:maskable']) assert.ok(sizes.has(k), 'немає значка ' + k);
  for (const i of m.icons) assert.ok(statSync(join(ROOT, i.src)).size > 400, i.src);
  assert.ok(m.shortcuts.length >= 2);
  assert.equal(m.share_target.method, 'POST');
  assert.equal(m.share_target.enctype, 'multipart/form-data');
  assert.ok(m.share_target.action.startsWith('/snap-editor'), 'дія «Поділитися» має бути в області застосунку');
});

await step('кеш service worker охоплює сторінку, скрипти, значки й шрифти', async () => {
  const sw = readFileSync(join(ROOT, 'snap-sw.js'), 'utf8');
  const list = JSON.parse(sw.match(/const PRECACHE = (\[.*?\]);/s)[1]);
  for (const f of ['snap-editor.html', 'snap-editor.webmanifest', 'snap-pwa.js', 'snap-phone.js', 'textcraft/fonts.css']) assert.ok(list.includes(f), 'не в кеші: ' + f);
  for (const n of readdirSync(join(ROOT, 'icons'))) if (/^snap-editor.*\.(png|svg|ico)$/.test(n)) assert.ok(list.includes('icons/' + n), 'не в кеші: ' + n);
  const fonts = [...readFileSync(join(ROOT, 'textcraft/fonts.css'), 'utf8').matchAll(/url\(([^)]+)\)/g)].map(m => 'textcraft/' + m[1]);
  for (const f of fonts) assert.ok(list.includes(f), 'шрифт не в кеші: ' + f);
});

const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, bypassCSP: true });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(15000);
await p.goto(server.url + '/snap-editor?sw=1');
await p.waitForSelector('#empty');

await step('service worker запускається в області /snap-editor й кешує оболонку', async () => {
  const scope = await p.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  assert.ok(scope.endsWith('/snap-editor'), scope);
  const n = await p.evaluate(async () => { const k = (await caches.keys()).find(x => x.startsWith('snap-core-')); return (await (await caches.open(k)).keys()).length; });
  assert.ok(n >= 25, 'у кеші лише ' + n);
});

await step('без мережі редактор відкривається з кешу', async () => {
  await p.reload();
  await p.evaluate(() => navigator.serviceWorker.controller || new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r)));
  await ctx.setOffline(true);
  await p.reload();
  await p.waitForSelector('#empty');
  assert.ok(await p.evaluate(() => document.body.classList.contains('offline')));
  assert.ok(await p.evaluate(() => document.fonts.size >= 0 && !!window.SnapEdit));
  await ctx.setOffline(false);
});

await step('«Поділитися»: зображення потрапляє в редактор', async () => {
  const status = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 360; c.getContext('2d').fillRect(0, 0, 640, 360);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const fd = new FormData(); fd.append('media', new File([blob], 'знімок.png', { type: 'image/png' }));
    const r = await fetch('/snap-editor/share', { method: 'POST', body: fd });
    return r.url + ' ' + r.status;
  });
  assert.match(status, /share=1/);
  assert.equal(await p.evaluate(async () => (await (await caches.open('snap-share')).keys()).length), 1);
  await p.goto(server.url + '/snap-editor?sw=1&share=1');
  await p.waitForSelector('#empty.hidden', { state: 'attached' });
  assert.deepEqual(await p.evaluate(() => [window.SnapEdit.S.doc.w, window.SnapEdit.S.doc.h]), [640, 360]);
  assert.equal(await p.evaluate(async () => (await (await caches.open('snap-share')).keys()).length), 0);
  assert.ok(!p.url().includes('share='));
});

await step('service worker не чіпає інші інструменти сайту', async () => {
  const q = await newPage(ctx, errors);
  await q.goto(server.url + '/image-convert');
  assert.equal(await q.evaluate(() => !!navigator.serviceWorker.controller), false);
  await q.close();
});

await step('без помилок у консолі', async () => assert.deepEqual(errors, []));
await browser.close();
server.close();
