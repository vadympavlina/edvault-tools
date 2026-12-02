// Редактор фото: застосунок (PWA). Реєстрація service worker, оновлення за згодою, встановлення на екран,
// прийом зображень зі «Поділитися» й «Відкрити через…», постійне сховище, стан мережі.
(function () {
  'use strict';
  var deferred = null, reloading = false, barEl = null;
  var api = (window.SnapPwa = { canInstall: canInstall, install: install, standalone: standalone, storage: storage });
  function standalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
  function isIos() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function canInstall() { return !standalone() && (!!deferred || isIos()); }
  function toast(m, k) { try { window.SnapEdit.toast(m, k); } catch (e) { /* редактор ще не готовий */ } }
  function bar(text, buttons, ms) {
    if (barEl) barEl.remove();
    var el = document.createElement('div'); el.className = 'pwa-bar'; el.setAttribute('role', 'status');
    var s = document.createElement('span'); s.textContent = text; el.appendChild(s);
    buttons.forEach(function (b) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'btn ' + (b[1] ? 'btn-primary' : 'btn-outline'); x.textContent = b[0];
      x.addEventListener('click', function () { el.remove(); if (barEl === el) barEl = null; if (b[1]) b[1](); }); el.appendChild(x);
    });
    document.body.appendChild(el); barEl = el;
    if (ms) setTimeout(function () { if (el.parentNode) el.remove(); }, ms);
  }
  function install() {
    if (deferred) { var d = deferred; deferred = null; d.prompt(); return d.userChoice.catch(function () {}); }
    if (isIos()) { bar('Щоб встановити: натисніть «Поділитися» у Safari, потім «На початковий екран».', [['Зрозуміло', null]], 9000); return Promise.resolve(); }
    toast('Браузер не пропонує встановлення. Відкрийте меню браузера й оберіть «Встановити застосунок».');
    return Promise.resolve();
  }
  function storage() {
    if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(null);
    return navigator.storage.persisted().then(function (p) { return p || navigator.storage.persist(); }).catch(function () { return null; });
  }
  function takeShared() {
    if (!window.caches) return Promise.resolve([]);
    return caches.open('snap-share').then(function (c) {
      return c.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return c.match(k).then(function (r) { return r.blob().then(function (b) { var f = new File([b], decodeURIComponent(r.headers.get('x-name') || 'image.png'), { type: b.type }); return c.delete(k).then(function () { return f; }); }); });
        }));
      });
    }).catch(function () { return []; });
  }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; document.dispatchEvent(new Event('snap-pwa')); });
  addEventListener('appinstalled', function () { deferred = null; toast('Редактор встановлено: його тепер можна відкривати з екрана телефона', 'ok'); document.dispatchEvent(new Event('snap-pwa')); });
  document.body.classList.toggle('standalone', standalone());
  var net = function () { document.body.classList.toggle('offline', !navigator.onLine); };
  addEventListener('offline', function () { net(); toast('Мережі немає. Редактор працює без неї.'); });
  addEventListener('online', function () { net(); });
  net();

  // файли, передані в застосунок: «Поділитися», «Відкрити через…», ярлики
  function intake() {
    var q = new URLSearchParams(location.search), clean = function () { history.replaceState(null, '', location.pathname); };
    if (q.has('share')) { clean(); takeShared().then(function (fs) { if (fs[0]) window.SnapEdit.openImage(fs[0], 'Отримано через «Поділитися»'); }); }
    else if (q.has('new')) { clean(); var n = document.querySelector('[data-act="new"]'); if (n) n.click(); }
    else if (q.has('pick')) { clean(); var o = document.querySelector('[data-act="open"]'); if (o) o.click(); }
    if ('launchQueue' in window) launchQueue.setConsumer(function (lp) { if (lp.files && lp.files[0]) lp.files[0].getFile().then(function (f) { window.SnapEdit.openImage(f); }).catch(function () {}); });
  }
  if (window.SnapEdit) intake(); else addEventListener('load', function () { setTimeout(intake, 0); });

  // service worker: не у браузерних тестах (webdriver), якщо його не просили через ?sw=1; лише https чи localhost
  var okHost = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!('serviceWorker' in navigator) || !okHost || (navigator.webdriver && !/[?&]sw=1/.test(location.search))) return;
  var had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('/snap-sw.js', { scope: '/snap-editor', updateViaCache: 'none' }).then(function (reg) {
    function offer(w) { bar('Є нова версія редактора.', [['Оновити', function () { w.postMessage({ type: 'SKIP_WAITING' }); }], ['Пізніше', null]]); }
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', function () { var w = reg.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    var last = Date.now();
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && Date.now() - last > 30 * 60e3) { last = Date.now(); reg.update().catch(function () {}); } });
  }).catch(function (e) { console.warn('service worker не запустився', e); });
  navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloading || !had) return; reloading = true; location.reload(); });
})();
