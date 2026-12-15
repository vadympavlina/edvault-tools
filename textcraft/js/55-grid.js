// TextCraft · Виділення прямокутника й зміна розмірів. У документі немає службових позначок.
'use strict';

const CELL_STYLES = ['bg', 'align', 'valign', 'strong'];
function columnName(c) {
  let name = '';
  for (let n = c + 1; n; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}
function gridRect(G, anchor, end) {
  let top = Infinity,
    left = Infinity,
    right = 0,
    bottom = 0;
  const include = (cell) => {
    const p = G.pos.get(cell);
    if (!p) return;
    top = Math.min(top, p.r);
    left = Math.min(left, p.c);
    bottom = Math.max(bottom, p.r + p.rs);
    right = Math.max(right, p.c + p.cs);
  };
  include(anchor);
  include(end);
  // Якщо межа перетинає об’єднану клітинку, розширити прямокутник до її країв.
  let before;
  do {
    before = (right - left) * (bottom - top);
    for (let r = top; r < bottom; r++) for (let c = left; c < right; c++) include(G.grid[r][c]);
  } while (before !== (right - left) * (bottom - top));
  const cells = new Set();
  for (let r = top; r < bottom; r++) for (let c = left; c < right; c++) cells.add(G.grid[r][c]);
  if (cells.has(undefined)) return null;
  const start = columnName(left) + (top + 1),
    last = columnName(right - 1) + bottom;
  return {
    top,
    bottom,
    left,
    right,
    cells: [...cells],
    topRight: G.grid[top][right - 1],
    address: start === last ? start : start + '–' + last,
    anchor,
    end,
  };
}

const GridTools = (() => {
  const mark = $('#cellMark'),
    guide = $('#sizeGuide');
  let range = null,
    pick = null,
    start = null,
    drag = null;
  function reset() {
    range = pick = start = drag = null;
    mark.hidden = guide.hidden = true;
    editor.classList.remove('col-resize', 'row-resize', 'tc-selecting');
    UI.refreshSoon();
  }
  function setRange(anchor, end, G = tableGrid(anchor.closest('table'))) {
    const rect = gridRect(G, anchor, end);
    if (!rect) {
      toast('У таблиці є пропуски. Виберіть меншу ділянку.');
      return;
    }
    pick = null;
    range = rect.cells.length > 1 ? rect : null;
    caretStart(anchor);
    UI.refreshSoon();
  }
  function paint() {
    if (!range && !pick) {
      mark.hidden = true;
      return;
    }
    const a = (pick || range.cells[0]).getBoundingClientRect();
    const b = pick ? a : range.anchor.closest('table').rows[range.bottom - 1].getBoundingClientRect();
    const right = pick ? a.right : range.topRight.getBoundingClientRect().right;
    const area = scrollArea.getBoundingClientRect();
    const x = Math.max(a.left, area.left),
      y = Math.max(a.top, area.top);
    const w = Math.min(right, area.right) - x,
      h = Math.min(Math.max(b.bottom, a.bottom), area.bottom) - y;
    mark.hidden = w <= 0 || h <= 0;
    Object.assign(mark.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
  }
  function sync(cell, tbar) {
    if (
      (Tabs.readOnly && (range || pick || drag || start)) ||
      (range && !start && range.anchor !== cell) ||
      (pick && pick !== cell)
    )
      reset();
    paint();
    if (!cell || Tabs.readOnly) return;
    const merged = cell.colSpan > 1 || cell.rowSpan > 1;
    const key = range?.address || (pick ? 'pick' : merged ? 'split' : 'single');
    if (tbar.dataset.mode === key) return;
    tbar.dataset.mode = key;
    const select = {
      b: 'm:select',
      icon: 'tCell',
      label: 'Виділити',
      tip: 'Виділити рядок, стовпець або ділянку · Shift + клік',
    };
    const format = {
      b: 'format',
      icon: 'tLook',
      label: 'Оформити',
      tip: 'Стиль, вирівнювання й розміри',
      cls: range ? '' : 'primary',
    };
    const cancel = { b: 'cancel', icon: 'close', tip: 'Скасувати виділення · Esc' };
    tbar.innerHTML = bar(
      pick
        ? [{ b: 'cancel', label: 'Виберіть останню клітинку', icon: 'close', tip: 'Скасувати вибір' }]
        : range
          ? [
              {
                b: 'merge',
                icon: 'merge',
                label: 'Об’єднати ' + range.address,
                tip: 'Об’єднати виділені клітинки',
                cls: 'primary',
              },
              format,
              select,
              cancel,
            ]
          : [
              format,
              select,
              merged
                ? { b: 'unmerge', icon: 'unmerge', label: 'Роз’єднати', tip: 'Роз’єднати клітинку' }
                : { b: 'm:cell', icon: 'merge', label: 'Клітинка', tip: 'Об’єднати або змінити колір' },
              '|',
              { b: 'm:rows', icon: 'tRows', label: 'Рядки', tip: 'Додати чи видалити рядок' },
              { b: 'm:cols', icon: 'tCols', label: 'Стовпці', tip: 'Додати, видалити, ширина' },
              { b: 'rowBelow', icon: 'rowBelow', tip: 'Додати рядок нижче' },
              { b: 'colRight', icon: 'colRight', tip: 'Додати стовпець праворуч' },
              { b: 'm:look', icon: 'more', tip: 'Вигляд або видалення таблиці' },
            ],
    );
  }
  function action(action, cell, G) {
    if (!cell || !G.pos.has(cell)) return true;
    const table = cell.closest('table'),
      p = G.pos.get(cell);
    if (action === 'format') {
      StudioFormat.table(table, G, range || gridRect(G, cell, cell));
      return true;
    }
    if (action === 'merge' && range) {
      const rect = gridRect(G, range.anchor, range.end);
      if (!rect) return true;
      reset();
      mutate(() => {
        const [first, ...others] = rect.cells;
        for (const other of others) {
          moveCellContent(other, first);
          other.remove();
        }
        first.rowSpan = rect.bottom - rect.top;
        first.colSpan = rect.right - rect.left;
        caretEnd(first);
      });
      return true;
    }
    reset();
    if (action === 'cancel') return true;
    if (action === 'pick') {
      pick = cell;
      caretStart(cell);
      return true;
    }
    const row = action === 'pickRow',
      col = action === 'pickCol';
    if (row || col || action === 'pickTable') {
      const a = G.grid[row ? p.r : 0][col ? p.c : 0],
        b = G.grid[row ? p.r + p.rs - 1 : G.rows - 1][col ? p.c + p.cs - 1 : G.cols - 1];
      if (a && b) setRange(a, b, G);
      return true;
    }
    return false;
  }

  function edgeAt(e, cell) {
    if (!cell || Tabs.readOnly || e.shiftKey || pick) return null;
    const box = cell.getBoundingClientRect();
    const x = e.clientX,
      y = e.clientY,
      near = (a, b) => Math.abs(a - b) <= 5;
    if (!near(x, box.left) && !near(x, box.right) && !near(y, box.top) && !near(y, box.bottom)) return null;
    const table = cell.closest('table'),
      G = tableGrid(table),
      p = G.pos.get(cell);
    if (!p) return null;
    if (near(x, box.right) && p.c + p.cs < G.cols) return { table, col: p.c + p.cs, edge: box.right };
    if (near(x, box.left) && p.c) return { table, col: p.c, edge: box.left };
    if (near(y, box.bottom)) return { table, row: table.rows[p.r + p.rs - 1], edge: box.bottom };
    if (near(y, box.top) && p.r) return { table, row: table.rows[p.r - 1], edge: box.top };
    return null;
  }
  editor.addEventListener('mousemove', (e) => {
    if (drag || e.buttons) return;
    const edge = edgeAt(e, e.target.closest('td,th'));
    editor.classList.toggle('col-resize', !!edge?.col);
    editor.classList.toggle('row-resize', !!edge?.row);
  });
  editor.addEventListener('mouseleave', () => {
    if (!drag) editor.classList.remove('col-resize', 'row-resize');
  });
  editor.addEventListener(
    'mousedown',
    (e) => {
      if (Tabs.readOnly || e.button !== 0) return;
      const cell = e.target.closest('td,th');
      if (!cell) {
        reset();
        return;
      }
      const r = editorRange();
      const a = pick || (e.shiftKey && (range?.anchor || (r && closestIn(r.startContainer, 'td,th'))));
      if (a && a.closest('table') === cell.closest('table')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setRange(a, cell);
        return;
      }
      const edge = edgeAt(e, cell);
      reset();
      if (!edge) {
        start = { cell };
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      const box = edge.table.getBoundingClientRect();
      drag = { ...edge, cell, x: e.clientX, y: e.clientY, box };
      if (edge.col) {
        drag.widths = colWidths(edge.table) || measuredWidths(edge.table);
        editor.classList.add('col-resize');
      } else {
        drag.height = edge.row.getBoundingClientRect().height;
        drag.scale = drag.height / Math.max(1, edge.row.offsetHeight);
        editor.classList.add('row-resize');
      }
    },
    true,
  );
  document.addEventListener('mousemove', (e) => {
    if (!start && !drag) return;
    if (!(e.buttons & 1) || Tabs.readOnly) {
      reset();
      return;
    }
    if (start) {
      const end = document.elementFromPoint(e.clientX, e.clientY)?.closest('td,th');
      if (!end || end.closest('table') !== start.cell.closest('table') || end === (start.end || start.cell))
        return;
      e.preventDefault();
      start.end = end;
      start.G ||= tableGrid(end.closest('table'));
      editor.classList.add('tc-selecting');
      setRange(start.cell, end, start.G);
      return;
    }
    const { box, col, widths, height, scale } = drag;
    const delta = col ? e.clientX - drag.x : e.clientY - drag.y;
    if (!drag.value && Math.abs(delta) < 2) return;
    let x = box.left,
      y = box.top,
      label;
    if (col) {
      const total = widths[col - 1] + widths[col],
        min = Math.min(total / 2, Math.max(3, 2800 / box.width));
      const w = clamp(widths[col - 1] + (delta / box.width) * 100, min, total - min);
      drag.value = widths.slice();
      drag.value[col - 1] = w;
      drag.value[col] = total - w;
      x = drag.edge + ((w - widths[col - 1]) * box.width) / 100;
      label = columnName(col - 1) + ' · ' + +w.toFixed(1) + '%';
    } else {
      const h = clamp(Math.round((height + delta) / scale), 24, 2000);
      drag.value = h + 'px';
      y = drag.edge + h * scale - height;
      label = h + ' пкс';
    }
    guide.hidden = false;
    Object.assign(guide.style, {
      top: y + 'px',
      left: x + 'px',
      height: (col ? box.height : 2) + 'px',
      width: (col ? 2 : box.width) + 'px',
    });
    guide.firstChild.textContent = label;
    Object.assign(guide.firstChild.style, {
      left: clamp(e.clientX + 12, 8, innerWidth - 120) - x + 'px',
      top: clamp(e.clientY - 40, 8, innerHeight - 42) - y + 'px',
    });
  });
  document.addEventListener('mouseup', () => {
    editor.classList.remove('tc-selecting');
    if (start?.end) caretStart(start.cell);
    start = null;
    if (!drag) return;
    const { table, cell, col, row, value } = drag;
    reset();
    if (!value || !editor.contains(cell)) return;
    mutate(() => {
      if (col) setColWidths(table, value);
      else row.style.height = value;
      caretStart(cell);
    });
  });
  editor.addEventListener('dblclick', (e) => {
    const edge = edgeAt(e, e.target.closest('td,th'));
    if (!edge) return;
    e.preventDefault();
    mutate(() => {
      if (edge.row) edge.row.style.height = '';
      else setColWidths(edge.table, Array(tableGrid(edge.table).cols).fill(1));
    });
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.target.closest('dialog[open]') || Tabs.readOnly) return;
      if (e.key === 'Escape' && !Pop.isOpen() && (range || drag || pick || start)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        reset();
        return;
      }
      if (drag || !editor.contains(e.target)) return;
      if ((e.metaKey || e.ctrlKey) && ['KeyC', 'KeyX', 'KeyV'].includes(e.code)) return;
      if (e.altKey && e.key === 'Enter') {
        const r = editorRange();
        if (r && closestIn(r.startContainer, 'td,th')) {
          e.preventDefault();
          e.stopImmediatePropagation();
          tableAction('format');
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.startsWith('Arrow')) {
        const r = editorRange(),
          a = range?.anchor || (r && closestIn(r.startContainer, 'td,th'));
        if (!a) return;
        const G = tableGrid(a.closest('table')),
          p = G.pos.get(range?.end || a);
        const next =
          G.grid[p.r + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? p.rs : 0)]?.[
            p.c + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? p.cs : 0)
          ];
        e.preventDefault();
        e.stopImmediatePropagation();
        if (next) {
          setRange(a, next, G);
          next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      } else if (range && ['Delete', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const { cells, anchor } = range;
        reset();
        mutate(() => {
          cells.forEach((c) => c.replaceChildren(document.createElement('br')));
          caretStart(anchor);
        });
      } else if ((range || pick) && !['Shift', 'Control', 'Meta', 'Alt'].includes(e.key)) reset();
    },
    true,
  );
  window.addEventListener('blur', () => {
    if (start || drag) reset();
  });
  // Копія зберігає оформлення у TextCraft і має текстову версію для електронних таблиць.
  function copyCells(e) {
    if (!range || !e.clipboardData || !editor.contains(range.anchor)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { anchor, top, bottom, left, right, cells } = range;
    const G = tableGrid(anchor.closest('table')),
      fragment = document.createElement('table'),
      text = [];
    const tbody = fragment.createTBody();
    for (let r = top; r < bottom; r++) {
      const line = [],
        row = tbody.insertRow();
      for (let c = left; c < right; c++) {
        const cell = G.grid[r][c],
          p = G.pos.get(cell);
        if (p.r === r && p.c === c) {
          line.push(plainText(cell).replace(/[\t\n]/g, ' '));
          row.append(cell.cloneNode(true));
        } else line.push('');
      }
      text.push(line.join('\t'));
    }
    e.clipboardData.setData('text/plain', text.join('\n'));
    e.clipboardData.setData('text/html', '<!--tc-own-->' + fragment.outerHTML);
    if (e.type === 'cut' && !Tabs.readOnly) {
      reset();
      mutate(() => {
        cells.forEach((c) => c.replaceChildren(document.createElement('br')));
        caretStart(anchor);
      });
    }
  }
  editor.addEventListener('copy', copyCells, true);
  editor.addEventListener('cut', copyCells, true);

  function pasteCells(cd, caret) {
    const cell = closestIn(caret.startContainer, 'td,th');
    if (!cell || Tabs.readOnly) return false;
    const html = cd.getData('text/html'),
      plain = cd.getData('text/plain');
    let data;
    if (/<table\b/i.test(html)) {
      const blocks = sanitizeHTML(html);
      if (blocks.length !== 1 || blocks[0].tagName !== 'TABLE') return false;
      data = blocks[0];
    } else if (plain.includes('\t')) {
      data = document.createElement('table');
      const body = data.createTBody();
      for (const line of plain.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')) {
        const row = body.insertRow();
        for (const v of line.split('\t')) row.insertCell().textContent = v;
      }
    } else return false;
    const G = tableGrid(cell.closest('table')),
      src = tableGrid(data);
    const base = G.pos.get(cell),
      top = range?.top ?? base.r,
      left = range?.left ?? base.c;
    if (top + src.rows > (range?.bottom ?? G.rows) || left + src.cols > (range?.right ?? G.cols)) {
      toast('Бракує місця для вставлення. Виберіть більшу ділянку або додайте рядки чи стовпці.');
      return true;
    }
    const changes = [];
    for (const [from, p] of src.pos) {
      const to = G.grid[top + p.r][left + p.c],
        dest = G.pos.get(to);
      if (!dest || dest.r !== top + p.r || dest.c !== left + p.c || dest.rs !== p.rs || dest.cs !== p.cs) {
        toast('Об’єднання клітинок не збігаються. Спочатку роз’єднайте їх.');
        return true;
      }
      changes.push([from, to]);
    }
    reset();
    mutate(() => {
      for (const [from, to] of changes) {
        to.replaceChildren(...from.childNodes);
        if (html.includes('tc-own'))
          for (const key of CELL_STYLES) {
            if (from.dataset[key]) to.dataset[key] = from.dataset[key];
            else delete to.dataset[key];
          }
      }
      caretEnd(G.grid[top][left]);
    });
    return true;
  }

  return { reset, sync, action, pasteCells };
})();
