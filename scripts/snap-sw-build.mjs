// Список файлів для офлайн-режиму редактора фото й версія service worker (хеш цих файлів: будь-яка правка дає оновлення).
//   node scripts/snap-sw-build.mjs          — оновити snap-sw.js
//   node scripts/snap-sw-build.mjs --check  — лише перевірити (код виходу 1, якщо застаріло)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const files = new Set(['snap-editor.html', 'snap-ui.css', 'snap-editor.webmanifest', 'snap-pwa.js', 'snap-phone.js', 'snap-adjust.js', 'snap-adjust-ui.js', 'textcraft/fonts.css', 'shared/tool-ui.css']);
for (const n of readdirSync(resolve(ROOT, 'icons'))) if (/^snap-editor.*\.(png|svg|ico)$/.test(n)) files.add('icons/' + n);
for (const m of readFileSync(resolve(ROOT, 'textcraft/fonts.css'), 'utf8').matchAll(/url\(\s*['"]?([^)'"]+)['"]?\s*\)/g)) files.add('textcraft/' + m[1].replace(/^\.\//, ''));
const list = [...files].filter(f => { try { statSync(resolve(ROOT, f)); return true; } catch { console.error('немає файлу з переліку:', f); process.exitCode = 1; return false; } }).sort();
// Git на Windows може розгорнути текст у CRLF. На GitHub Pages він зберігається з LF.
const h = createHash('sha256');
for (const f of list) {
  const data = readFileSync(resolve(ROOT, f));
  h.update(f);
  h.update(/\.(css|html|js|svg|webmanifest)$/.test(f) ? data.toString('utf8').replace(/\r\n/g, '\n') : data);
}
const version = h.digest('hex').slice(0, 12);
const block = `/* precache */\nconst VERSION = '${version}';\nconst PRECACHE = ${JSON.stringify(list)};\n/* /precache */`;
const src = readFileSync(resolve(ROOT, 'snap-sw.js'), 'utf8').replace(/\r\n/g, '\n'), next = src.replace(/\/\* precache \*\/[\s\S]*?\/\* \/precache \*\//, block);
if (process.argv.includes('--check')) { if (next !== src) { console.error('snap-sw.js: список файлів чи версія застаріли. Запустіть node scripts/snap-sw-build.mjs'); process.exit(1); } console.log(`snap-sw.js актуальний (${list.length} файлів, версія ${version})`); }
else { writeFileSync(resolve(ROOT, 'snap-sw.js'), next); console.log(`snap-sw.js: ${list.length} файлів, версія ${version}`); }
