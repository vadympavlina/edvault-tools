// Редактор фото · Edvault: service worker. Працює без мережі, оновлюється з повідомленням, приймає зображення зі «Поділитися».
// Керує лише сторінкою /snap-editor (область задає реєстрація), решту інструментів не чіпає.
// Список файлів і версію пише scripts/snap-sw-build.mjs (між мітками нижче), руками не редагуйте.
/* precache */
const VERSION = '25d5faaa5c92';
const PRECACHE = ["icons/snap-editor-180.png","icons/snap-editor-192.png","icons/snap-editor-512.png","icons/snap-editor-maskable-192.png","icons/snap-editor-maskable-512.png","icons/snap-editor.ico","icons/snap-editor.svg","shared/tool-ui.css","snap-adjust-ui.js","snap-adjust.js","snap-editor.html","snap-editor.webmanifest","snap-phone.js","snap-pwa.js","snap-ui.css","textcraft/fonts.css","textcraft/fonts/commissioner-cyrillic-wght-normal.woff2","textcraft/fonts/commissioner-latin-wght-normal.woff2","textcraft/fonts/ibm-plex-sans-cyrillic-400-normal.woff2","textcraft/fonts/ibm-plex-sans-cyrillic-500-normal.woff2","textcraft/fonts/ibm-plex-sans-cyrillic-600-normal.woff2","textcraft/fonts/ibm-plex-sans-cyrillic-700-normal.woff2","textcraft/fonts/ibm-plex-sans-latin-400-normal.woff2","textcraft/fonts/ibm-plex-sans-latin-500-normal.woff2","textcraft/fonts/ibm-plex-sans-latin-600-normal.woff2","textcraft/fonts/ibm-plex-sans-latin-700-normal.woff2","textcraft/fonts/jetbrains-mono-cyrillic-wght-normal.woff2","textcraft/fonts/jetbrains-mono-latin-wght-normal.woff2","textcraft/fonts/literata-cyrillic-wght-italic.woff2","textcraft/fonts/literata-cyrillic-wght-normal.woff2","textcraft/fonts/literata-latin-wght-italic.woff2","textcraft/fonts/literata-latin-wght-normal.woff2"];
/* /precache */
const CORE = 'snap-core-' + VERSION, SHARE = 'snap-share';
const BASE = new URL('./', self.location.href); // каталог, де лежить цей файл (корінь сайту)
const PAGE = new URL('snap-editor.html', BASE).href;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE);
    await Promise.all(PRECACHE.map(async u => { const r = await fetch(new Request(new URL(u, BASE).href, { cache: 'reload' })); if (!r.ok) throw new Error(u + ' ' + r.status); await c.put(new URL(u, BASE).href, r); }));
    // перше встановлення вмикаємо одразу, а оновлення чекає, поки користувач погодиться
    if (!self.registration.active) self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('snap-core-') && k !== CORE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data?.type === 'SKIP_WAITING') self.skipWaiting(); else if (e.data?.type === 'VERSION') e.source?.postMessage({ type: 'VERSION', version: VERSION }); });

// зображення зі «Поділитися» (Android): складаємо в окремий кеш і відкриваємо редактор, який їх забере
async function shareTarget(req) {
  const home = new URL('snap-editor', BASE).href;
  try {
    const fd = await req.formData(), files = fd.getAll('media').filter(f => typeof f === 'object' && 'name' in f);
    const c = await caches.open(SHARE);
    for (const k of await c.keys()) await c.delete(k);
    await Promise.all(files.map((f, i) => c.put(new URL('__snapshare/' + i, BASE).href, new Response(f, { headers: { 'content-type': f.type || 'image/png', 'x-name': encodeURIComponent(f.name || 'image' + i) } }))));
    return Response.redirect(home + '?share=' + files.length, 303);
  } catch { return Response.redirect(home, 303); }
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.method === 'POST' && url.pathname.endsWith('/snap-editor/share')) { e.respondWith(shareTarget(req)); return; }
  if (req.method !== 'GET' || req.headers.has('range')) return;
  e.respondWith((async () => {
    const c = await caches.open(CORE);
    // перехід по сторінці: оболонка з кешу (миттєво й без мережі)
    if (req.mode === 'navigate') return (await c.match(PAGE)) || fetch(req);
    return (await c.match(req, { ignoreSearch: false })) || fetch(req);
  })());
});
