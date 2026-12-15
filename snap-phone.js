// Редактор фото на телефоні: полотно на весь екран, знизу рядок інструментів і параметри, головне меню — шторкою знизу.
// Двома пальцями змінюють масштаб і пересувають полотно (це вже вміє редактор), одним малюють обраним інструментом.
(function () {
  'use strict';
  var Q = '(max-width:700px), (pointer:coarse) and (max-width:900px), (pointer:coarse) and (max-height:500px)';
  var sheet = null, built = false;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var iconOf = function (sel) { var e = $(sel + ' [data-icon]'); return e ? e.innerHTML : ''; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  window.SnapPhone = { isPhone: function () { return document.body.classList.contains('phone'); }, openMenu: openMenu, closeMenu: closeMenu };

  // пункти меню: [підпис, селектор справжньої кнопки у стрічці, піктограма (необов'язково)]
  var GROUPS = [
    ['Файл', [['Відкрити зображення', '.ribbon [data-act="open"]'], ['Нове полотно', '.ribbon [data-act="new"]'], ['Зберегти PNG', '.ribbon [data-act="download"]'], ['Експорт (PNG, JPG, WebP)', '.ribbon [data-act="saveMenu"]'], ['Копіювати в буфер', '.ribbon [data-act="copy"]']]],
    ['Зображення', [['Обрізати', '.ribbon [data-panel="image"] [data-tool="crop"]'], ['Поля й тінь', '.ribbon [data-panel="image"] [data-act="frame"]'], ['Повернути ліворуч', '.ribbon [data-act="rotL"]'], ['Повернути праворуч', '.ribbon [data-act="rotR"]'], ['Віддзеркалити', '.ribbon [data-act="flipH"]'], ['Перевернути', '.ribbon [data-act="flipV"]']]],
    ['Вигляд', [['Зменшити', '.ribbon [data-act="zoomOut"]'], ['Збільшити', '.ribbon [data-act="zoomIn"]'], ['Масштаб…', '.ribbon [data-act="zoomMenu"]'], ['Світла чи темна тема', '.ribbon [data-act="theme"]']]]
  ];

  function build() {
    if (built) return; built = true;
    var top = $('.topbar'), grow = $('.topbar .grow');
    // меню й дії з історією — у верхній смузі
    var burger = document.createElement('button'); burger.type = 'button'; burger.className = 'btn btn-icon ph-top ph-burger'; burger.setAttribute('aria-label', 'Меню'); burger.innerHTML = iconOf('.ribbon [data-act="open"]') || '';
    burger.innerHTML = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    top.insertBefore(burger, top.firstChild);
    burger.addEventListener('click', openMenu);
    var ref = grow.nextSibling;
    ['btnUndo', 'btnRedo'].forEach(function (id) {
      var src = document.getElementById(id), b = document.createElement('button'); b.type = 'button'; b.className = 'btn btn-icon ph-top'; b.setAttribute('aria-label', src.getAttribute('data-tip') || id);
      b.innerHTML = iconOf('#' + id); b.disabled = src.disabled; top.insertBefore(b, ref);
      b.addEventListener('click', function () { src.click(); });
      new MutationObserver(function () { b.disabled = src.disabled; }).observe(src, { attributes: true, attributeFilter: ['disabled'] });
    });
    // підписи під значками інструментів у нижньому рядку
    document.querySelectorAll('.rail .tool').forEach(function (t) {
      var big = $('.ribbon .rb-big[data-tool="' + t.dataset.tool + '"] span:last-child'); if (!big || t.querySelector('.ph-l')) return;
      var l = document.createElement('i'); l.className = 'ph-l'; l.textContent = big.textContent; t.appendChild(l);
    });
    // вибраний інструмент завжди видно в рядку
    document.addEventListener('click', function (e) { var t = e.target.closest('.rail .tool'); if (t) t.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
    // шторка меню
    var back = document.createElement('div'); back.id = 'phBack'; back.hidden = true; back.addEventListener('pointerdown', closeMenu);
    sheet = document.createElement('div'); sheet.id = 'phSheet'; sheet.hidden = true; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-label', 'Меню');
    document.body.append(back, sheet);
    sheet.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var buttons = sheet.querySelectorAll('button:not(:disabled)');
      var first = buttons[0], last = buttons[buttons.length - 1];
      if (e.target === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
    sheet.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sel]'); if (b) { var t = $(b.dataset.sel); closeMenu(); if (t) setTimeout(function () { t.click(); }, 60); return; }
      if (e.target.closest('[data-pwa]')) { closeMenu(); window.SnapPwa && window.SnapPwa.install(); return; }
      if (e.target.closest('[data-tips]')) { closeMenu(); setTimeout(showTips, 60); return; }
      if (e.target.closest('[data-close]')) closeMenu();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet && !sheet.hidden) closeMenu(); });
    // перша підказка про жести
    try { if (!localStorage.getItem('snap_phone_hint')) { localStorage.setItem('snap_phone_hint', '1'); setTimeout(function () { try { window.SnapEdit.toast('Двома пальцями — масштаб і переміщення полотна', '', { duration: 4200 }); } catch (e) { /* редактор не готовий */ } }, 1200); } } catch (e) { /* немає сховища */ }
  }

  function showTips() {
    var s = sheet; s.hidden = false; $('#phBack').hidden = false; document.body.classList.add('ph-sheet');
    s.innerHTML = '<div class="ph-grab"><b>Підказки для телефона</b><button type="button" class="btn btn-primary" data-close>Готово</button></div><ul class="ph-tips">' +
      ['<b>«Рух»</b> дозволяє пересувати фото одним пальцем. Двічі торкніться фото для збільшення або повернення до початкового масштабу.', '<b>«Усі»</b> відкриває інструменти й список позначок на фото.', '<b>Один палець</b> малює обраним інструментом або пересуває вибрану позначку.', '<b>Два пальці</b> змінюють масштаб і пересувають полотно.', '<b>Дотик до позначки</b> у режимі «Вибрати» виділяє її. Тягніть кути, щоб змінити розмір.', '<b>«Приховати»</b> розмиває ділянки фото. Для паролів вибирайте суцільну заливку «Закрити».', '<b>Меню зліва вгорі</b> містить відкриття, збереження, копіювання, поля й тінь, масштаб і тему.'].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    s.setAttribute('aria-label','Підказки для телефона');
    s.querySelector('[data-close]').focus({preventScroll:true});
  }
  function openMenu() {
    build(); var s = sheet; s.hidden = false; $('#phBack').hidden = false; document.body.classList.add('ph-sheet');
    var html = '<div class="ph-grab"><b>Меню</b><button type="button" class="btn btn-primary" data-close>Готово</button></div><div class="ph-body">';
    GROUPS.forEach(function (g) {
      var items = g[1].filter(function (i) { var t = $(i[1]); return t && !t.disabled; });
      if (!items.length) return;
      html += '<div class="ph-h">' + esc(g[0]) + '</div>' + items.map(function (i) { return '<button type="button" class="ph-it" data-sel="' + esc(i[1]) + '">' + (iconOf(i[1]) || iconOf('#focusBtn')) + '<span>' + esc(i[0]) + '</span></button>'; }).join('');
    });
    html += '<div class="ph-h">Застосунок</div>';
    if (window.SnapPwa && window.SnapPwa.canInstall()) html += '<button type="button" class="ph-it" data-pwa>' + iconOf('#btnDownload') + '<span>Встановити на екран</span></button>';
    html += '<button type="button" class="ph-it" data-tips>' + iconOf('[data-act="help"]') + '<span>Підказки для телефона</span></button></div>';
    s.innerHTML = html;
    s.setAttribute('aria-label','Меню Snap Editor');
    s.querySelector('[data-close]').focus({preventScroll:true});
  }
  function closeMenu() { if (!sheet || sheet.hidden) return; if (sheet.contains(document.activeElement)) $('.ph-burger').focus({preventScroll:true}); sheet.hidden = true; $('#phBack').hidden = true; document.body.classList.remove('ph-sheet'); }

  function apply() {
    var mq = matchMedia(Q), land = matchMedia('(orientation:landscape)');
    var ph = mq.matches || /[?&]phone=1/.test(location.search);
    document.body.classList.toggle('phone', ph);
    document.body.classList.toggle('land', ph && land.matches);
    var view = $('#viewControls');
    if (ph) {
      build();
      if (!$('#pcMenu').hidden) $('#menuBtn').click();
      $('.topbar').insertBefore(view, $('#btnCopy'));
    } else {
      closeMenu();
      $('.workspaceFoot').append(view);
    }
    dispatchEvent(new Event('resize')); // полотно перераховує розмір і підгонку
  }
  var mq = matchMedia(Q), ls = matchMedia('(orientation:landscape)');
  if (mq.addEventListener) { mq.addEventListener('change', apply); ls.addEventListener('change', apply); }
  apply();
})();
