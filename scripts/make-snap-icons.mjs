// Іконки редактора фото (PWA): 192/512, «маскувальні» 192/512 із безпечною зоною, 180 для iOS і .ico — з icons/snap-editor.svg.
//   node scripts/make-snap-icons.mjs        (потрібні Playwright і Chromium)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname;
const svg = readFileSync(resolve(ROOT, 'icons/snap-editor.svg'), 'utf8');
// маскувальна версія: фон на весь квадрат без закруглень, знак зменшений, щоб його не обрізала маска (безпечна зона 80%)
const maskable = svg.replace(/<rect x="\.8"[^>]*\/>/, '').replace(/rx="(15|14\.2)"/g, 'rx="0"').replace('translate(32 33) scale(1.08)', 'translate(32 33) scale(.9)');
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const p = await b.newPage();
async function shot(markup, size, transparent, view = size) {
  await p.setViewportSize({ width: Math.max(256, size), height: Math.max(256, size) });
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`);
  return p.screenshot({ omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
}
const out = async (markup, size, file, transparent) => { writeFileSync(resolve(ROOT, file), await shot(markup, size, transparent)); console.log('записано', file); };
await out(svg, 192, 'icons/snap-editor-192.png', true); await out(svg, 512, 'icons/snap-editor-512.png', true);
await out(maskable, 192, 'icons/snap-editor-maskable-192.png', false); await out(maskable, 512, 'icons/snap-editor-maskable-512.png', false);
await out(maskable, 180, 'icons/snap-editor-180.png', false); // iOS сам заокруглює кути: потрібен суцільний квадрат
const ico = [];
for (const n of [16, 32, 48]) ico.push({ n, png: await shot(svg, n, true) });
const head = Buffer.alloc(6); head.writeUInt16LE(1, 2); head.writeUInt16LE(ico.length, 4);
let off = 6 + 16 * ico.length; const dirs = [];
for (const { n, png } of ico) { const d = Buffer.alloc(16); d[0] = n; d[1] = n; d.writeUInt16LE(1, 4); d.writeUInt16LE(32, 6); d.writeUInt32LE(png.length, 8); d.writeUInt32LE(off, 12); off += png.length; dirs.push(d); }
writeFileSync(resolve(ROOT, 'icons/snap-editor.ico'), Buffer.concat([head, ...dirs, ...ico.map(i => i.png)]));
console.log('записано icons/snap-editor.ico');
await b.close();
