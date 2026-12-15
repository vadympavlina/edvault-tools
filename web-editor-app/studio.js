// Спільні дії для панелі коду, меню й клавіатури.
const studio = (() => {
  const el = (id) => document.getElementById(id);
  const compact = matchMedia('(max-width:900px)');
  const phone = matchMedia('(max-width:700px)');
  const icons = {
    ...ICONS,
    download: '<path d="M3 16v4h18v-4M12 3v12m-5-5 5 5 5-5"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M11 4v16"/>',
    preview: '<path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    snippets: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 12h10M12 7v10"/>',
    find: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    undo: '<path d="M9 5 3 11l6 6M3 11h11q7 0 7 8"/>',
    redo: '<path d="m15 5 6 6-6 6M21 11H10q-7 0-7 8"/>',
    comment: '<path d="m9 4-6 16M21 4l-6 16"/>',
    format: '<path d="M3 5h18M7 10h10M7 15h8M3 20h18"/>',
    help: '<path d="M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
    play: '<path d="M6 4v16l14-8Z" fill="currentColor"/>',
  };
  const icon = (name) => svg(icons[name], 'aria-hidden="true"');
  const button = (name, label, attr) =>
    '<button type="button" ' +
    attr +
    ' aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    icon(name) +
    '<span>' +
    label +
    '</span></button>';
  const names = { html: 'HTML', css: 'CSS', js: 'JavaScript' };
  const tools = el('code-tools'),
    menu = el('tool-menu'),
    dock = el('mobile-dock'),
    modes = el('mode-switch');
  const actions = {
    snippets: 'Вставити',
    find: 'Пошук',
    undo: 'Скасувати',
    redo: 'Повторити',
    format: 'Упорядкувати код',
    comment: 'Додати або зняти коментар',
    download: 'Завантажити файл',
  };
  const control = (key) => button(key, actions[key], 'data-tool="' + key + '"');
  modes.innerHTML = [
    ['code', 'Код'],
    ['split', 'Разом'],
    ['preview', 'Результат'],
  ]
    .map(([k, v]) => button(k, v, 'data-mode="' + k + '"'))
    .join('');
  tools.innerHTML =
    control('snippets') +
    button('more', 'Дії з кодом', 'id="tools-more" aria-controls="tool-menu" aria-expanded="false"');
  menu.querySelector('.history-actions').innerHTML = control('undo') + control('redo');
  el('edit-actions').innerHTML = ['find', 'format', 'comment', 'download'].map(control).join('');
  const trigger = el('tools-more');
  const fileTrigger = el('file-btn');
  let expanded;
  function closeActions(restoreFocus = false) {
    if (!expanded) return;
    const { panel, anchor } = expanded;
    expanded = null;
    panel.hidden = true;
    anchor.setAttribute('aria-expanded', 'false');
    if (restoreFocus) anchor.focus({ preventScroll: true });
  }
  function positionMenu() {
    if (!expanded) return;
    const { panel, anchor } = expanded;
    const rect = anchor.getBoundingClientRect();
    const height = window.visualViewport?.height || innerHeight;
    const top = Math.min(rect.bottom + 6, Math.max(8, height - 240));
    panel.style.top = top + 'px';
    panel.style.maxHeight = height - top - 8 + 'px';
    const x = anchor === trigger ? rect.right - panel.offsetWidth : rect.left;
    panel.style.left = Math.max(8, Math.min(innerWidth - panel.offsetWidth - 8, x)) + 'px';
  }
  for (const anchor of [trigger, fileTrigger]) {
    const panel = el(anchor.getAttribute('aria-controls'));
    anchor.onclick = () => {
      if (expanded?.anchor === anchor) return closeActions();
      closeSettings();
      closeActions();
      expanded = { panel, anchor };
      status();
      anchor.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      panel.scrollTop = 0;
      positionMenu();
      panel.querySelector('button:enabled').focus({ preventScroll: true });
    };
    panel.addEventListener(
      'click',
      (e) => {
        const item = e.target.closest('button');
        if (!item) return;
        closeActions(true);
        if (item.dataset.tool) action(item.dataset.tool);
      },
      true,
    );
  }
  for (const event of ['pointerdown', 'focusin']) {
    document.addEventListener(
      event,
      (e) => {
        if (expanded && !expanded.panel.contains(e.target) && !expanded.anchor.contains(e.target)) closeActions();
      },
      true,
    );
  }
  window.addEventListener('blur', () => closeActions());
  window.addEventListener('resize', positionMenu);
  tools.querySelector('[data-tool=snippets]').onclick = library;
  runBtn.innerHTML = icon('play') + '<span>Запустити</span>';
  el('console-toggle-btn').insertAdjacentHTML('beforeend', '<span class="console-label">Консоль</span>');
  const starters = [
    ['hello', '<b>Привіт, світ!</b>', 'Зміни текст і колір заголовка.'],
    ['counter', '<i>−</i><b>42</b><i>+</i>', 'Додавай по два за один клік.'],
    ['game', '<i></i><i></i><i></i>', 'Налаштуй таймер і розмір кульки.'],
  ];
  el('starters').innerHTML = starters
    .map(([id, art, task]) => {
      const template = TEMPLATES.find((t) => t.id === id);
      return `<button class="tpl-card" data-start="${id}">
      <span class="mini-demo" aria-hidden="true">${art}</span>
      <span class="tpl-name">${escapeHtml(template.name)}</span>
      <span class="tpl-desc">${task}</span>
    </button>`;
    })
    .join('');
  el('empty-state').onclick = (e) => {
    const b = e.target.closest('[data-start]');
    if (b) startTemplate(b.dataset.start);
  };
  for (const b of document.querySelectorAll('button[title]'))
    if (!b.hasAttribute('aria-label')) b.setAttribute('aria-label', b.title);
  el('settings-close').onclick = () => {
    closeSettings();
    settingsBtn.focus();
  };
  el('console-close').onclick = () => setConsoleOpen(false);
  let mode = 'split';
  function show(next) {
    mode = next;
    viewEditor.dataset.mode = mode;
    modes
      .querySelectorAll('button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    if (!cmByLang) return;
    if (mode === 'preview') document.activeElement?.blur();
    requestAnimationFrame(() => {
      if (mode === 'split' && codeZone.style.flexBasis) resizeCodeZone(parseFloat(codeZone.style.flexBasis));
      refreshAll();
      applyDevice();
    });
  }
  function showCode() {
    if (mode === 'preview') show(phone.matches ? 'code' : 'split');
  }
  function run() {
    if (mode === 'code') show(phone.matches ? 'preview' : 'split');
    updatePreview();
  }
  modes.onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    show(btn.dataset.mode);
    if (mode !== 'code' && previewStale && autorun) updatePreview();
  };
  function moveModes() {
    if (phone.matches) dock.prepend(modes);
    else viewEditor.querySelector('.topbar-actions').before(modes);
  }
  moveModes();
  phone.addEventListener('change', moveModes);
  compact.addEventListener('change', () => {
    if (!cmByLang) return;
    paneFlexBasis = { html: null, css: null, js: null };
    setLayout(editorBody.dataset.preference || 'split');
  });
  function start() {
    show('split');
    status();
    consoleHistory.length = 0;
    historyPos = 0;
  }
  function status() {
    const cm = cmByLang?.[activeTab];
    if (!cm) return;
    if (el('symbol-row').dataset.lang !== activeTab) symbols();
    if (expanded?.panel !== menu) return;
    const pos = cm.getCursor(),
      history = cm.historySize();
    const term = termAtCursor();
    const label = term ? 'Про ' + term : 'Підказки';
    const info = el('file-help');
    if (info.textContent !== label) {
      info.innerHTML = icon('help');
      info.append(label);
    }
    el('file-position').textContent = 'Рядок ' + (pos.line + 1) + ' · Стовпець ' + (pos.ch + 1);
    const download = menu.querySelector('[data-tool=download]');
    const filename = 'Завантажити ' + FILE_NAMES[activeTab];
    download.querySelector('span').textContent = filename;
    download.title = filename;
    download.setAttribute('aria-label', filename);
    for (const action of ['undo', 'redo'])
      menu.querySelector('[data-tool=' + action + ']').disabled = !history[action];
  }
  function connect(lang, cm) {
    cm.getInputField().setAttribute('aria-label', 'Код ' + FILE_NAMES[lang]);
    cm.on('focus', () => {
      activeTab = lang;
      status();
    });
    cm.on('cursorActivity', () => {
      if (!loading && lang === activeTab) status();
    });
    cm.on('changes', () => {
      if (!loading && lang === activeTab) status();
    });
  }
  // Підказки класів та id беруться з тексту HTML без запуску сторінки.
  let cachedHtml = null,
    selectorList = [];
  function selectors(line, cur) {
    const token = line.match(/(?:^|[\s,>+~])([.#][\w-]*)$/);
    if (!token || !cmHtml) return;
    const version = cmHtml.getDoc().changeGeneration();
    if (version !== cachedHtml) {
      const values = new Set();
      for (const m of cmHtml.getValue().matchAll(/\s(class|id)\s*=\s*["']([^"']+)["']/gi)) {
        for (const v of m[2].split(/\s+/))
          if (/^[a-z_][\w-]*$/i.test(v)) values.add((m[1].toLowerCase() === 'id' ? '#' : '.') + v);
      }
      selectorList = [...values].sort();
      cachedHtml = version;
    }
    const list = selectorList.filter((s) => s.startsWith(token[1]));
    return { list, from: CodeMirror.Pos(cur.line, cur.ch - token[1].length), to: cur };
  }

  function jump(lang, line, ch = 0, length = 0) {
    showCode();
    revealLang(lang);
    const cm = cmByLang[lang];
    cm.focus();
    cm.setSelection({ line, ch }, { line, ch: ch + length });
    cm.scrollIntoView({ line, ch }, 60);
  }
  function find(goTo = false) {
    const box = openModal(
      '<h3 class="modal-title">Пошук у проєкті</h3><p class="modal-sub">Введи текст або :номер для переходу до рядка у ' +
        FILE_NAMES[activeTab] +
        '.</p><input class="modal-input" id="project-find" type="search" placeholder="Наприклад, button або :12" aria-label="Текст чи номер рядка"><div id="matches"></div>',
      'modal-md finder',
    );
    const input = el('project-find'),
      results = el('matches');
    input.value = goTo ? ':' : cmByLang[activeTab].getSelection().split('\n')[0].slice(0, 120);
    function search() {
      const q = input.value.toLowerCase();
      results.replaceChildren();
      const hit = (lang, i, ch, len) => {
        const b = document.createElement('button');
        b.innerHTML = '<b>' + FILE_NAMES[lang] + ' · ' + (i + 1) + '</b><code></code>';
        const line = cmByLang[lang].getLine(i);
        const mark = document.createElement('mark');
        mark.textContent = line.slice(ch, ch + len);
        b.lastChild.append(line.slice(Math.max(0, ch - 32), ch), mark, line.slice(ch + len, ch + len + 75));
        b.onclick = () => {
          closeModal();
          jump(lang, i, ch, len);
        };
        results.append(b);
      };
      if (/^:\d*$/.test(q)) {
        const n = Number(q.slice(1)),
          max = cmByLang[activeTab].lineCount();
        if (n > 0 && n <= max) hit(activeTab, n - 1, 0, 0);
        else results.textContent = 'Вкажи рядок від 1 до ' + max;
      } else if (q) {
        outer: for (const lang of Object.keys(names)) {
          const cm = cmByLang[lang];
          for (let i = 0; i < cm.lineCount(); i++) {
            const line = cm.getLine(i).toLowerCase();
            for (let ch = line.indexOf(q); ch >= 0; ch = line.indexOf(q, ch + q.length)) {
              hit(lang, i, ch, q.length);
              if (results.children.length === 100) {
                results.append('Показано перші 100 збігів. Уточни пошук.');
                break outer;
              }
            }
          }
        }
        if (!results.childElementCount) results.textContent = 'Збігів немає. Спробуй інше слово.';
      } else for (const lang of Object.keys(names)) hit(lang, 0, 0, 0);
      results.scrollTop = 0;
    }
    input.oninput = search;
    box.onkeydown = (e) => {
      if (e.key === 'Enter' && e.target === input && !e.isComposing) {
        e.preventDefault();
        results.firstElementChild?.click();
      }
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        (e.key === 'ArrowDown'
          ? e.target === input
            ? results.firstElementChild
            : e.target.nextElementSibling
          : e.target.previousElementSibling || input
        )?.focus();
      }
    };
    modalOnClose = () => {
      box.onkeydown = null;
    };
    search();
    input.focus();
  }

  const examples = [
    ['html', 'Заголовок', 'Познач головну тему сторінки. Зміни текст між тегами.', '<h1>Моя сторінка</h1>'],
    ['html', 'Абзац', 'Окремий абзац для опису або розповіді.', '<p>Тут буде моя історія.</p>'],
    [
      'html',
      'Кнопка',
      'Підключи до цієї кнопки приклад «Натискання» у JavaScript.',
      '<button id="hello">Привіт!</button>',
    ],
    [
      'html',
      'Посилання',
      'Заміни адресу й текст, який побачить читач.',
      '<a href="https://edvault.online/">Edvault</a>',
    ],
    [
      'html',
      'Список',
      'Кожен li додає окремий пункт. Для нумерації заміни ul на ol.',
      '<ul>\n  <li>Перша ідея</li>\n  <li>Друга ідея</li>\n</ul>',
    ],
    [
      'html',
      'Картка',
      'Створи блок із класом card і додай до нього приклад «Стиль картки» у CSS.',
      '<article class="card">\n  <h2>Моє хобі</h2>\n  <p>Розкажи про улюблену справу.</p>\n</article>',
    ],
    [
      'html',
      'Поле введення',
      'Підпис допомагає зрозуміти, що потрібно ввести.',
      '<label>Ім’я <input type="text" placeholder="Введи ім’я"></label>',
    ],
    [
      'css',
      'Стиль картки',
      'Крапка перед card означає клас. Для перевірки додай приклад «Картка» у HTML.',
      '.card {\n  padding: 24px;\n  border-radius: 20px;\n  background: #e3f6ee;\n  color: #184d46;\n}',
    ],
    [
      'css',
      'Фон сторінки',
      'Задай кольори й шрифт для всієї сторінки.',
      'body {\n  background: #f4f6ff;\n  color: #202844;\n  font-family: system-ui, sans-serif;\n}',
    ],
    [
      'css',
      'Кнопка',
      'Задай колір і плавну зміну фону, коли на кнопку наведуть мишу.',
      'button {\n  background: #006e68;\n  color: white;\n  border: none;\n  padding: 12px 20px;\n  border-radius: 12px;\n  transition: background .2s;\n}\nbutton:hover { background: #154644; }',
    ],
    [
      'css',
      'Вирівнювання',
      'Flexbox розміщує елементи в ряд і центрує їх у блоці. Додай class="row" контейнеру.',
      '.row {\n  display: flex;\n  justify-content: center;\n  align-items: center;\n  gap: 12px;\n}',
    ],
    [
      'css',
      'Сітка',
      'Додай class="grid" контейнеру з картками. Кількість колонок залежатиме від ширини.',
      '.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));\n  gap: 16px;\n}',
    ],
    [
      'css',
      'Мобільний вигляд',
      'Зміни стиль заголовка, коли ширина сторінки не перевищує 600 px.',
      '@media (max-width: 600px) {\n  h1 { font-size: 24px; }\n}',
    ],
    [
      'js',
      'Повідомлення',
      'Виведи текст у консоль. Відкрий її кнопкою біля результату.',
      'console.log("Привіт, світ!");',
    ],
    [
      'js',
      'Натискання',
      'Спочатку встав приклад «Кнопка» у HTML. Після натискання зміниться напис.',
      'document.querySelector("#hello")?.addEventListener("click", (event) => {\n  event.currentTarget.textContent = "Привіт, друже!";\n});',
    ],
    [
      'js',
      'Умова',
      'Перевір значення змінної й обери одне з двох повідомлень. Спробуй змінити число.',
      'const points = 8;\nif (points >= 5) {\n  console.log("Вийшло!");\n} else {\n  console.log("Спробуй ще раз");\n}',
    ],
    [
      'js',
      'Повторення',
      'Цикл for виведе числа від 1 до 5 у консоль.',
      'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
    ],
    [
      'js',
      'Функція',
      'Функція отримує ім’я та повертає привітання. Результат побачиш у консолі.',
      'function greet(name) {\n  return "Вітаю, " + name + "!";\n}\nconsole.log(greet("Світ"));',
    ],
    [
      'js',
      'Таймер',
      'Виведи повідомлення через дві секунди. Час задається у мілісекундах.',
      'setTimeout(() => {\n  console.log("Минуло дві секунди");\n}, 2000);',
    ],
  ];

  // Короткий словник для позиції курсора. Незнайомі слова не отримують вигаданих описів.
  const glossary = {
    html: {
      h1: 'Головний заголовок сторінки. Менші розділи можна позначати тегами h2 та h3.',
      h2: 'Заголовок розділу всередині сторінки.',
      p: 'Абзац тексту. Браузер починає його з нового рядка.',
      div: 'Контейнер для кількох елементів. Дай йому клас, щоб змінювати оформлення всього блоку.',
      span: 'Частина рядка. Так можна, наприклад, виділити кольором одне слово в абзаці.',
      main: 'Основний вміст сторінки.',
      article: 'Самостійний блок вмісту, наприклад новина або картка.',
      section: 'Тематичний розділ сторінки, зазвичай із заголовком.',
      button: 'Кнопка. У JavaScript додай обробник події click, щоб визначити дію після натискання.',
      a: 'Посилання. Атрибут href задає адресу переходу.',
      img: 'Зображення. src задає адресу, а alt описує зміст.',
      input: 'Поле введення. Атрибут type визначає, які дані можна ввести.',
      class: 'Клас поєднує елементи зі спільним стилем. Наприклад, class="card" у CSS позначають як .card.',
      id: 'Унікальне ім’я елемента. Для id="count" у CSS використовуй #count, а в JavaScript — document.getElementById("count").',
      ul: 'Список із маркерами. Додай li для кожного пункту.',
      li: 'Один пункт списку ul або ol.',
      canvas: 'Область, на якій JavaScript може малювати графіку.',
    },
    css: {
      color: 'Колір тексту. Спробуй color: teal; або вибери відтінок біля коду кольору.',
      background: 'Фон елемента. Може бути кольором, градієнтом або зображенням.',
      padding: 'Внутрішній відступ від краю елемента до вмісту.',
      margin: 'Зовнішній відступ між цим елементом і сусідами.',
      display: 'Визначає, як розташовувати елемент і його вміст. Спробуй flex або grid.',
      'border-radius': 'Заокруглює кути. Значення 50% зробить квадрат круглим.',
      'font-size': 'Розмір тексту. Спробуй 18px для абзацу.',
      'font-family': 'Шрифт для тексту та запасні шрифти.',
      width: 'Ширина елемента. Значення 100% зазвичай займає всю доступну ширину контейнера.',
      height: 'Висота елемента. Значення 100vh відповідає висоті області перегляду.',
      gap: 'Відстань між елементами в сітці або гнучкому контейнері.',
      'justify-content': 'Розподіл вільного простору вздовж головної осі у flex-контейнері.',
      'align-items': 'Вирівнювання елементів уздовж поперечної осі у flex-контейнері.',
      'text-align': 'Горизонтальне вирівнювання тексту. Спробуй center.',
    },
    js: {
      const: 'Оголошує змінну, якій не можна повторно присвоїти інше значення.',
      let: 'Оголошує змінну, значення якої можна змінювати. Зручно для лічильника.',
      function: 'Описує функцію. Щоб запустити її, напиши ім’я та круглі дужки.',
      return: 'Завершує функцію й повертає результат у місце виклику.',
      if: 'Перевіряє умову. Код у фігурних дужках виконується, якщо умова істинна.',
      for: 'Повторює блок коду. Перевір, як змінюється лічильник і коли цикл зупиниться.',
      document: 'Об’єкт вебсторінки. Через нього можна знайти або створити HTML-елементи.',
      getElementById: 'Шукає один елемент за його id без символу #. Якщо збігу немає, повертає null.',
      querySelector: 'Повертає перший елемент за CSS-селектором або null, якщо збігів немає.',
      addEventListener: 'Викликає вказану функцію, коли відбувається подія, наприклад click.',
      textContent: 'Дозволяє прочитати або замінити текст усередині елемента.',
      log: 'console.log() показує значення у консолі. Спробуй вивести поточний рахунок.',
      setTimeout: 'Викликає функцію один раз після затримки. 1000 мілісекунд — одна секунда.',
    },
  };
  function termAtCursor() {
    const cm = cmByLang[activeTab],
      pos = cm.getCursor(),
      line = cm.getLine(pos.line);
    if (line.length > 2000) return;
    const words = [...line.matchAll(/[\w$-]+/g)];
    const word = words.find((m) => m.index <= pos.ch && pos.ch <= m.index + m[0].length)?.[0];
    const dict = glossary[activeTab];
    const first = words.find((m) => Object.hasOwn(dict, m[0]))?.[0];
    return Object.hasOwn(dict, word) ? word : first;
  }
  function help() {
    const term = termAtCursor(),
      dict = glossary[activeTab];
    const box = openModal(
      '<h3 class="modal-title">Підказки · ' +
        names[activeTab] +
        '</h3><p class="modal-sub">Постав курсор на команду й натисни F1 або обери слово зі списку.</p><div class="definition"><strong></strong><p></p></div><div id="terms"></div><div class="example-actions"><button class="ghost-btn" id="keys-help">Гарячі клавіші</button><button class="retry-btn" id="more-examples">Приклади коду</button></div>',
      'modal-md',
    );
    const select = (k) => {
      box.querySelector('.definition strong').textContent = k;
      box.querySelector('.definition p').textContent = dict[k];
      for (const btn of el('terms').children) btn.setAttribute('aria-pressed', btn.textContent === k);
    };
    for (const key of Object.keys(dict)) {
      const b = document.createElement('button');
      b.textContent = key;
      b.onclick = () => select(key);
      el('terms').append(b);
    }
    select(term || Object.keys(dict)[0]);
    el('keys-help').onclick = () => {
      closeModal();
      el('shortcuts-btn').click();
    };
    el('more-examples').onclick = () => {
      closeModal();
      library();
    };
  }

  function library() {
    const box = openModal(
      '<h3 class="modal-title">Вставити фрагмент</h3><div class="example-tabs"></div><div class="example-body"><div id="example-list"></div><div class="example-detail"><h4></h4><p></p><pre dir="ltr"></pre></div></div><div class="example-actions"><button class="ghost-btn" id="guide">Гарячі клавіші</button><button class="retry-btn" id="insert-code"></button></div>',
      'examples',
    );
    const tabs = box.querySelector('.example-tabs'),
      list = el('example-list'),
      detail = box.querySelector('.example-detail');
    function select(lang) {
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.example === lang));
      list.replaceChildren();
      for (const [k, label, hint, code] of examples) {
        if (k !== lang) continue;
        const item = document.createElement('button');
        item.textContent = label;
        item.onclick = () => {
          for (const b of list.children) b.setAttribute('aria-pressed', b === item);
          detail.querySelector('h4').textContent = label;
          detail.querySelector('p').textContent = hint;
          detail.querySelector('pre').textContent = code;
          detail.scrollTop = 0;
          const cm = cmByLang[lang],
            insert = el('insert-code');
          insert.textContent = lang === activeTab ? 'Вставити біля курсора' : 'Додати в ' + FILE_NAMES[lang];
          insert.onclick = () => {
            closeModal();
            showCode();
            // За межами активного файлу дописуємо в кінець. Виділений текст зберігаємо.
            const at =
              lang === activeTab
                ? cm.getCursor('to')
                : { line: cm.lastLine(), ch: cm.getLine(cm.lastLine()).length };
            revealLang(lang);
            const line = cm.getLine(at.line);
            const indent = line.match(/^\s*/)[0];
            const before = line.slice(0, at.ch).trim() ? '\n' + indent : '';
            const after = line.slice(at.ch).trim() ? '\n' + indent : '';
            const text = before + code.split('\n').join('\n' + indent);
            const end = cm.indexFromPos(at) + text.length;
            cm.operation(() => {
              cm.replaceRange(text + after, at, at, 'example');
              cm.setCursor(cm.posFromIndex(end));
            });
            cm.focus();
            cm.scrollIntoView(null, 40);
            status();
          };
        };
        list.append(item);
      }
      list.firstChild.click();
      list.scrollLeft = list.scrollTop = 0;
    }
    for (const [lang, name] of Object.entries(names)) {
      const b = document.createElement('button');
      b.dataset.example = lang;
      b.textContent = name;
      b.onclick = () => select(lang);
      tabs.append(b);
    }
    select(activeTab);
    el('guide').onclick = () => {
      closeModal();
      el('shortcuts-btn').click();
    };
  }

  function explain(line, text, count) {
    let hint = '';
    if (/is not defined/.test(text))
      hint = 'Такого імені немає. Перевір великі й малі літери та чи оголошено змінну.';
    else if (/Cannot (read|set) propert/.test(text))
      hint = 'Значення порожнє. Якщо шукаєш елемент сторінки, звір його id або клас із HTML.';
    else if (/not a function/.test(text))
      hint = 'Це значення не можна викликати як функцію. Перевір назву перед дужками.';
    else if (/already been declared/.test(text))
      hint =
        'Змінну з таким ім’ям уже оголошено. Вибери інше ім’я або онови значення без повторного let чи const.';
    else if (/SyntaxError|Unexpected token/.test(text))
      hint = 'Перевір, чи закриті дужки й лапки, а також попередній рядок.';
    if (hint) {
      const tip = document.createElement('small');
      tip.textContent = hint;
      line.querySelector('.console-text').append(tip);
    }
    const badge = el('code-errors');
    badge.hidden = false;
    badge.textContent = count + ' ' + plural(count, 'помилка', 'помилки', 'помилок');
  }
  el('code-errors').onclick = () => {
    if (mode === 'code') show('split');
    setConsoleOpen(true);
  };

  function symbols() {
    const row = el('symbol-row');
    row.dataset.lang = activeTab;
    row.replaceChildren();
    const keys = {
      html: ['<>', '</', '=""', 'class=""', 'id=""', '/', '!', '-'],
      css: ['{}', ';', ':', '.', '#', '()', '%', 'px', '-'],
      js: ['()', '{}', '[]', '""', ';', '=', '=>', '.', ',', '!', '+'],
    }[activeTab];
    for (const key of ['Tab', '←', '→', ...keys]) {
      const b = document.createElement('button');
      b.textContent = key;
      b.onpointerdown = (e) => {
        e.preventDefault();
      };
      b.onmousedown = (e) => e.preventDefault();
      b.onclick = () => {
        const cm = cmByLang[activeTab];
        cm.focus();
        if (key === 'Tab') return smartTab(cm);
        if (key === '←' || key === '→') return cm.execCommand(key === '←' ? 'goCharLeft' : 'goCharRight');
        const at = cm.indexFromPos(cm.getCursor('from')),
          selected = cm.getSelection();
        const pair = ['<>', '=""', 'id=""', 'class=""', '{}', '()', '[]', '""'].includes(key);
        const text = pair ? key.slice(0, -1) + selected + key.slice(-1) : key;
        cm.replaceSelection(text, 'end', 'symbol');
        if (pair) cm.setCursor(cm.posFromIndex(at + text.length - 1));
      };
      row.append(b);
    }
  }

  function action(key) {
    if (key === 'position') return find(true);
    if (key === 'download') return downloadSingle(activeTab);
    if (key === 'find') return find();
    if (key === 'help') return help();
    showCode();
    const cm = cmByLang[activeTab];
    cm.focus();
    if (key === 'format') formatCode(activeTab);
    else cm.execCommand(key === 'comment' ? 'toggleComment' : key);
    status();
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (expanded && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        return closeActions(true);
      }
      if (isModalOpen()) {
        if (e.key === 'Tab') {
          const controls = [...modalBox.querySelectorAll('button:enabled,input:enabled,a[href]')].filter(
            (b) => b.offsetWidth,
          );
          const first = controls[0],
            last = controls.at(-1);
          if (e.target === (e.shiftKey ? first : last)) {
            e.preventDefault();
            (e.shiftKey ? last : first)?.focus();
          }
        }
        return;
      }
      if (viewEditor.classList.contains('hidden')) return;
      if (e.key === 'F1') {
        e.preventDefault();
        e.stopPropagation();
        help();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === 'KeyF') {
        e.preventDefault();
        e.stopPropagation();
        find();
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyG') {
        e.preventDefault();
        e.stopPropagation();
        find(true);
      } else if (e.altKey && e.code === 'KeyI') {
        e.preventDefault();
        e.stopPropagation();
        library();
      }
    },
    true,
  );
  resizer.addEventListener('keydown', (e) => {
    const vertical = compact.matches || editorBody.dataset.layout === 'grid';
    const keys = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const delta = (e.key === keys[0] ? -24 : 24) * (editorBody.dataset.layout === 'split-rev' ? -1 : 1);
    const size = vertical ? codeZone.clientHeight : codeZone.clientWidth;
    resizeCodeZone(size + delta);
    requestAnimationFrame(refreshAll);
  });
  resizer.ondblclick = () => {
    codeZone.style.flexBasis = '';
    refreshAll();
  };
  function resize() {
    positionMenu();
    if (window.visualViewport && visualViewport.scale === 1) {
      viewEditor.classList.toggle('short-viewport', visualViewport.height < 510);
      viewEditor.style.setProperty('--available', visualViewport.height + 'px');
      modalEl.style.setProperty('--available', visualViewport.height + 'px');
      modalEl.style.top = visualViewport.offsetTop + 'px';
    }
  }
  window.visualViewport?.addEventListener('resize', resize);
  resize();
  return { connect, start, status, showCode, run, explain, selectors };
})();
