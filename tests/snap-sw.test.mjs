// Список файлів і версія service worker редактора фото мають збігатися з вмістом (інакше офлайн-кеш застарілий).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
test('snap-sw.js актуальний (node scripts/snap-sw-build.mjs --check)', () => {
  const r = spawnSync(process.execPath, [new URL('../scripts/snap-sw-build.mjs', import.meta.url).pathname, '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, (r.stderr || '') + (r.stdout || ''));
});
