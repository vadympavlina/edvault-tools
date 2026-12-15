// TextCraft · керування робочим простором, шаблони, пошук і заміна.
'use strict';

const Studio = (() => {
  Object.assign(I, {
    focus: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3"/>',
    templates:
      '<rect x="3" y="3" width="7" height="8" rx="1"/><rect x="14" y="3" width="7" height="4" rx="1"/><rect x="3" y="15" width="7" height="6" rx="1"/><rect x="14" y="11" width="7" height="10" rx="1"/>',
    findExpand: '<path d="m9 6 6 6-6 6"/>',
    down: '<path d="M12 5v14m-7-7 7 7 7-7"/>',
    panel: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="M9 4v16"/>',
    flask: '<path d="M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/>',
    rocket:
      '<path d="M8 14C9 8 14 3 21 3c0 7-5 12-11 13L8 14ZM9 10H5l-3 4h6m6 1v4l-4 3v-6m-4 2-3 3"/><circle cx="16" cy="8" r="1.5"/>',
    notes: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M3 7h4m-4 5h4m-4 5h4m4-9h5m-5 4h4"/>',
  });

  const templates = [
    {
      title: 'Конспект уроку',
      icon: 'notes',
      color: 'var(--ink-light)',
      detail: 'Тема, головні думки й підсумок',
      html: '<h1>Тема уроку</h1><h2>Головне</h2><ul><li>Перша важлива думка</li><li>Друга важлива думка</li></ul><h2>Нові поняття</h2><p><strong>Поняття</strong> — пояснення своїми словами.</p><h2>Що я запам’ятав або запам’ятала</h2><p>Тепер я можу пояснити…</p>',
    },
    {
      title: 'Мій проєкт',
      icon: 'rocket',
      color: '#51758c',
      detail: 'Ідея, план дій і результат',
      html: '<h1>Назва проєкту</h1><h2>Ідея</h2><p>Я хочу допомогти…</p><h2>План роботи</h2><ul class="tc-checklist"><li>Дослідити проблему</li><li>Створити першу версію</li><li>Перевірити її разом із друзями</li></ul><h2>Результат</h2><p>Ось що вдалося зробити…</p>',
    },
    {
      title: 'План на тиждень',
      icon: 'checklist',
      color: '#46766f',
      detail: 'Справи з позначками виконання',
      html:
        '<h1>Мій тиждень</h1><p><strong>Мета тижня</strong> — …</p><h2>Справи</h2><ul class="tc-checklist">' +
        ['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Вихідні']
          .map((day) => '<li>' + day + ' — …</li>')
          .join('') +
        '</ul><h2>Моя маленька перемога</h2><p>Цього тижня мені вдалося…</p>',
    },
    {
      title: 'Лабораторна робота',
      icon: 'flask',
      color: '#b75426',
      detail: 'Гіпотеза й таблиця спостережень',
      html: '<h1>Назва досліду</h1><p><strong>Мета</strong> — …</p><p><strong>Моє припущення</strong> — …</p><h2>Хід роботи</h2><ol><li>Підготовка матеріалів</li><li>Проведення досліду</li></ol><h2>Спостереження</h2><table><tbody><tr><th>Етап</th><th>Очікування</th><th>Результат</th></tr><tr><td>1</td><td><br></td><td><br></td></tr><tr><td>2</td><td><br></td><td><br></td></tr></tbody></table><h2>Висновок</h2><p>Результат показав, що…</p>',
    },
    {
      title: 'Есе',
      icon: 'quote',
      color: '#b33572',
      detail: 'Теза, аргументи та висновок',
      html: '<h1>Тема есе</h1><p>Я вважаю, що…</p><p>По-перше, …</p><p>Це добре видно на прикладі…</p><p>По-друге, …</p><p>Отже, …</p>',
    },
    {
      title: 'Огляд книги',
      icon: 'file',
      color: '#4d60bf',
      detail: 'Герої, улюблена цитата й відгук',
      html: '<h1>Назва книги</h1><p><strong>Автор або авторка</strong> — …</p><h2>Головні герої</h2><p>Мені найбільше запам’ятався персонаж…</p><h2>Улюблена цитата</h2><blockquote><p>Рядки з книги…</p></blockquote><h2>Мій відгук</h2><p>Я раджу цю книгу тим, хто…</p>',
    },
  ];
  const gallery = $('#templates');
  function card(t, i) {
    return (
      '<button class="tc-card" data-template="' +
      i +
      '" style="--tone:' +
      t.color +
      '">' +
      '<span class="tc-art" aria-hidden="true"><span class="tc-paper"><i></i><i></i><i></i></span><span class="tc-badge">' +
      icon(t.icon) +
      '</span></span>' +
      '<span class="tc-caption"><b>' +
      t.title +
      '</b><small>' +
      t.detail +
      '</small></span></button>'
    );
  }
  $('#quickTemplates').innerHTML = templates.slice(0, 3).map(card).join('');
  $('#allTemplates').innerHTML = templates.map(card).join('');
  $('#closeTemplates').onclick = () => gallery.close();
  gallery.onclick = (e) => {
    if (e.target === gallery) {
      const r = gallery.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) gallery.close();
    }
  };
  let creating = false;
  document.addEventListener('click', async (e) => {
    if (e.target.closest('[data-templates]')) {
      UI.hideTransient();
      closeDrawer();
      gallery.showModal();
      $('.layout-body', gallery).scrollTop = 0;
    }
    const choice = e.target.closest('[data-template]');
    if (!choice || creating) return;
    const t = templates[choice.dataset.template];
    gallery.close();
    creating = true;
    const tmp = document.createElement('div');
    tmp.innerHTML = t.html;
    const words = countWords(Array.from(tmp.children, (el) => el.textContent).join(' '));
    try {
      await newDoc({ html: t.html, words, title: t.title });
    } finally {
      creating = false;
    }
  });

  $('#page').addEventListener('click', (e) => {
    if (e.target !== $('#page') || Tabs.readOnly || !editor.lastElementChild) return;
    if (e.clientY > editor.getBoundingClientRect().bottom) caretEnd(editor.lastElementChild);
    else if (e.clientY < editor.getBoundingClientRect().top) caretStart(editor.firstElementChild);
  });

  // Коли відкривається екранна клавіатура, утримуємо рядок введення у видимій частині.
  const viewport = window.visualViewport;
  if (viewport && coarse.matches) {
    let frame;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const clipped = viewport.scale === 1 && innerHeight - viewport.height > 100;
        document.body.classList.toggle('tc-keyboard', clipped);
        if (clipped) {
          document.body.style.setProperty('--visible-height', viewport.height + 'px');
          document.body.style.setProperty('--viewport-top', viewport.offsetTop + 'px');
          if (document.activeElement?.closest('dialog[open]')) document.activeElement.scrollIntoView({block:'nearest'});
          else if (document.activeElement === editor) ensureCaretVisible();
          else if (!panel.hidden) paint(true);
        } else document.body.style.removeProperty('--visible-height');
      });
    };
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', () => {
      if ($('dialog[open]')) document.body.style.setProperty('--viewport-top', viewport.offsetTop + 'px');
    });
    window.addEventListener('resize', resize);
  }
  const home = $('[data-panel="home"]');
  function expand(yes) {
    home.classList.toggle('expanded', yes);
    $('#formatMore').setAttribute('aria-expanded', yes);
    UI.refreshSoon();
  }
  const tabs = $$('.rb-tab');
  tabs.forEach((tab, i) =>
    tab.addEventListener('keydown', (e) => {
      const target = {
        ArrowRight: (i + 1) % tabs.length,
        ArrowLeft: (i + tabs.length - 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }[e.key];
      if (target === undefined) return;
      e.preventDefault();
      tabs[target].click();
      tabs[target].focus();
    }),
  );
  $('#formatMore').onclick = () => expand(!home.classList.contains('expanded'));
  tabs.forEach((btn) => btn.addEventListener('click', () => expand(false)));

  const focus = $('#focusToggle');
  function toggleFocus() {
    const active = document.body.classList.toggle('tc-focus');
    if (active && coarse.matches && document.activeElement !== editor) document.activeElement?.blur();
    focus.setAttribute('aria-pressed', active);
    focus.dataset.tip = active ? 'Вийти з режиму зосередження' : 'Режим зосередження';
    focus.setAttribute('aria-label', focus.dataset.tip);
    focus.lastElementChild.textContent = active ? 'Вийти' : 'Фокус';
    UI.hideTransient();
    closeDrawer();
    $('#toc').classList.remove('open');
    expand(false);
    UI.refreshSoon();
  }
  focus.onclick = toggleFocus;
  $('[data-focus]').onclick = toggleFocus;
  $$('button[data-tip]').forEach((b) => {
    if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', b.dataset.tip);
  });

  // Шукаємо крізь форматування, але розділяємо абзаци, клітинки й переноси рядка.
  function matches(query, exact) {
    const hits = [];
    if (!query) return hits;
    const literal = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(literal, exact ? 'gu' : 'giu');
    let parts = [],
      text = '';
    function flush() {
      let k = 0;
      for (const match of text.matchAll(pattern)) {
        const start = match.index,
          end = start + match[0].length;
        while (parts[k].end <= start) k++;
        const a = parts[k];
        while (parts[k].end < end) k++;
        const b = parts[k];
        hits.push({ a: a.node, from: start - a.start, b: b.node, to: end - b.start });
      }
      parts = [];
      text = '';
    }
    function visit(node) {
      if (node.nodeType === 3) {
        if (!node.length) return;
        parts.push({ node, start: text.length, end: text.length + node.length });
        text += node.data;
        return;
      }
      if (node.nodeType !== 1) return;
      if (
        node !== editor &&
        node.matches('br,img,hr,figure.tc-files,[contenteditable="false"],button,script,style,[hidden]')
      ) {
        flush();
        return;
      }
      const block = node.matches(
        'p,h1,h2,h3,h4,h5,h6,li,div,pre,td,th,blockquote,figcaption,section,aside,figure',
      );
      if (block && text) flush();
      for (const child of node.childNodes) visit(child);
      if (block && text) flush();
    }
    visit(editor);
    return hits;
  }
  function rangeFor(hit) {
    const r = document.createRange();
    r.setStart(hit.a, hit.from);
    r.setEnd(hit.b, hit.to);
    return r;
  }
  const panel = $('#findPanel'),
    query = $('#findText'),
    replacement = $('#replaceText'),
    matchCase = $('#findCase');
  const supportsHighlight = !!(window.CSS?.highlights && window.Highlight);
  let hits = [],
    index = 0,
    timer;
  function clearMarks() {
    if (supportsHighlight) {
      CSS.highlights.delete('tc-match');
      CSS.highlights.delete('tc-current');
    }
  }
  function paint(scroll) {
    const n = hits.length;
    $('#findCount').textContent = !query.value ? '' : n ? index + 1 + ' / ' + n : '0 / 0';
    $('#findNext').disabled = $('#findPrev').disabled = n < 2;
    $('#replaceOne').disabled = $('#replaceAll').disabled = !n || Tabs.readOnly;
    $('#showReplace').disabled = Tabs.readOnly;
    if (Tabs.readOnly) showReplace(false);
    if (!n) return;
    const range = rangeFor(hits[index]);
    if (supportsHighlight) CSS.highlights.set('tc-current', new Highlight(range));
    else if (scroll && document.activeElement !== editor) {
      const input = document.activeElement;
      setSel(range);
      input.focus({ preventScroll: true });
    }
    if (!scroll) return;
    const rect = range.getBoundingClientRect(),
      view = scrollArea.getBoundingClientRect();
    const top = view.top + panel.offsetHeight + 8;
    const bottom = Math.min(view.bottom, window.visualViewport?.height || innerHeight);
    if (rect.top < top || rect.bottom > bottom - 10) scrollArea.scrollTop += rect.top - (top + bottom) / 2;
  }
  function scan(scroll = true, next = 0) {
    clearTimeout(timer);
    timer = null;
    clearMarks();
    if (panel.hidden) return;
    hits = matches(query.value, matchCase.getAttribute('aria-pressed') === 'true');
    index = next >= hits.length ? 0 : next;
    // Кількість живих діапазонів обмежена. Навігація і заміна працюють з усіма збігами.
    if (supportsHighlight && hits.length)
      CSS.highlights.set('tc-match', new Highlight(...hits.slice(0, 1000).map(rangeFor)));
    paint(scroll);
  }
  function move(delta) {
    if (timer) scan(false, index);
    if (!hits.length) return;
    index = (index + delta + hits.length) % hits.length;
    paint(true);
  }
  function replace(all) {
    if (Tabs.readOnly) return;
    scan(false, index);
    if (!hits.length) return;
    const chosen = all ? hits : [hits[index]],
      value = replacement.value;
    clearMarks();
    const ok = mutate(() => {
      // З кінця, щоб не зсувати наступні індекси. Одна правка на текстовий вузол.
      for (let i = chosen.length - 1; i >= 0; i--) {
        const h = chosen[i];
        if (h.a === h.b) {
          const chunks = [value];
          let start = h.from;
          while (i > 0 && chosen[i - 1].a === h.a) {
            const prev = chosen[--i];
            chunks.push(h.a.data.slice(prev.to, start), value);
            start = prev.from;
          }
          h.a.replaceData(start, h.to - start, chunks.reverse().join(''));
        } else {
          rangeFor(h).deleteContents();
          h.a.insertData(h.from, value);
        }
      }
      return true;
    });
    observer.takeRecords();
    scan(true, all ? 0 : index + countInserted(value));
    if (ok && all) {
      const doc = state.docId,
        version = state.version;
      toast('Замінено збігів — ' + chosen.length, 'ok', {
        action: 'Скасувати',
        onAction: () => {
          if (state.docId === doc && state.version === version) History.undo();
          else toast('Документ змінився. Скористайтеся історією змін угорі.');
        },
      });
    }
  }
  function countInserted(value) {
    const exact = matchCase.getAttribute('aria-pressed') === 'true';
    return (exact ? value : value.toLowerCase()).split(exact ? query.value : query.value.toLowerCase()).length - 1;
  }
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => scan(false, index), 140);
  });
  function showReplace(visible) {
    $('#replaceRow').hidden = !visible;
    $('#showReplace').setAttribute('aria-expanded', visible);
  }
  function openFind(withReplace) {
    const range = editorRange();
    const selection = range?.toString();
    if (selection && selection.length < 200 && !selection.includes('\n')) query.value = selection;
    UI.hideTransient();
    expand(false);
    panel.hidden = false;
    $('#findToggle').setAttribute('aria-expanded', 'true');
    if (withReplace && !Tabs.readOnly) showReplace(true);
    observer.observe(editor, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['contenteditable'],
    });
    query.focus({ preventScroll: true });
    query.select();
    scan();
  }
  function closeFind(restore) {
    if (panel.hidden) return;
    observer.disconnect();
    clearTimeout(timer);
    timer = null;
    clearMarks();
    panel.hidden = true;
    $('#findToggle').setAttribute('aria-expanded', 'false');
    if (restore && !Tabs.readOnly) {
      focusEditor();
      getRange();
    }
    hits = [];
  }
  $('#findToggle').onclick = () => (panel.hidden ? openFind(false) : closeFind(true));
  $('#findClose').onclick = () => closeFind(true);
  $('#showReplace').onclick = () => {
    showReplace($('#replaceRow').hidden);
    paint(true);
  };
  matchCase.onclick = () => {
    matchCase.setAttribute('aria-pressed', matchCase.getAttribute('aria-pressed') !== 'true');
    scan();
  };
  query.oninput = () => scan();
  $('#findNext').onclick = () => move(1);
  $('#findPrev').onclick = () => move(-1);
  $('#replaceOne').onclick = () => replace(false);
  $('#replaceAll').onclick = () => replace(true);
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('input') && !e.isComposing) {
      e.preventDefault();
      if (e.target === replacement) replace(false);
      else move(e.shiftKey ? -1 : 1);
    }
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if ($('dialog[open]') || Modal.isOpen() || $('#lightbox.open, #drawer.open, #toc.open') || e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.code === 'KeyF' || e.code === 'KeyH')) {
        e.preventDefault();
        openFind(e.code === 'KeyH');
      } else if (e.key === 'Escape' && !Pop.isOpen() && !Slash.open) {
        if (!panel.hidden) closeFind(true);
        else if (home.classList.contains('expanded')) expand(false);
        else if (document.body.classList.contains('tc-focus')) toggleFocus();
      }
    },
    true,
  );
  function updateStarter() {
    const first = editor.firstElementChild;
    $('#starter').hidden = !(
      editor.childElementCount === 2 &&
      first.matches('h1') &&
      first.nextElementSibling.matches('p') &&
      !editor.textContent.trim() &&
      !editor.querySelector('img,hr,table') &&
      !state.header?.enabled
    );
  }
  editor.addEventListener('input', () => {
    if (!$('#starter').hidden) updateStarter();
  });
  return {
    updateStarter,
    reset() {
      closeFind(false);
      query.value = replacement.value = '';
      showReplace(false);
      expand(false);
    },
  };
})();
