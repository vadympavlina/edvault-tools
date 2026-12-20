'use strict';
function getPoint(e) {
  let r = page.getBoundingClientRect();
  return [((e.clientX - r.left) * 1000) / r.width, ((e.clientY - r.top) * 768) / r.height];
}
function localPoint(o, x, y, w, h) {
  let a = (-(o.angle || 0) * Math.PI) / 180,
    dx = x - o.x * w,
    dy = y - o.y * h;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}
function hit(e) {
  let [u, v] = getPoint(e);
  for (let [i, r] of rects().entries()) {
    let [x, y, w, h] = r,
      a = u - x,
      b = v - y;
    if (!page.getContext('2d').isPointInPath(outline(r, P().round), a * 2, b * 2)) continue;
    if (mark && i === frame && O()) {
      let o = O(),
        [cw, ch] = dims(o),
        t = Math.min(
          ((e.pointerType === 'touch' ? 16 : 9) * 1000) / page.offsetWidth,
          Math.min(cw, ch) * 0.26,
        );
      let [dx, dy] = localPoint(o, a, b, w, h);
      if (Math.abs(Math.abs(dx) - cw / 2) < t && Math.abs(Math.abs(dy) - ch / 2) < t)
        return { i, j: sel, scale: true };
    }
    let j = P().frames[i].parts.findLastIndex((o) => {
      let [cw, ch] = dims(o),
        [dx, dy] = localPoint(o, a, b, w, h);
      if (o.kind === 'speech') return (dx / cw) ** 2 + (dy / ch) ** 2 <= 0.25;
      return Math.abs(dx) <= cw * 0.5 && Math.abs(dy) <= ch * 0.5;
    });
    return { i, j };
  }
}
page.onpointerdown = (e) => {
  if (e.button !== 0 || drag || !document.body.dataset.ready) return;
  let q = hit(e);
  if (!q && zoom === 1) {
    mark = false;
    sheet();
    paint();
    return;
  }
  let { i, j, scale } = q || { i: frame, j: -1 };
  frame = i;
  sel = j;
  mark = true;
  let [x, y] = getPoint(e),
    [rx, ry, w, h] = rects()[frame],
    o = O();
  let pan = !o && zoom > 1;
  page.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    x,
    y,
    w,
    h,
    ox: o?.x,
    oy: o?.y,
    sz: o?.size,
    scale,
    pan,
    moved: false,
    l: well.scrollLeft,
    t: well.scrollTop,
    cx: e.clientX,
    cy: e.clientY,
    rad: o ? Math.max(1, Math.hypot(x - rx - o.x * w, y - ry - o.y * h)) : 1,
  };
  refresh();
};
page.onpointermove = (e) => {
  let d = drag;
  if (!d) {
    let q = hit(e);
    page.style.cursor = q?.scale ? 'nwse-resize' : q && q.j >= 0 ? 'grab' : zoom > 1 ? 'move' : 'pointer';
    return;
  }
  if (e.pointerId !== d.id) return;
  let [x, y] = getPoint(e),
    o = O();
  if (!d.moved && Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 3) return;
  if (!d.moved && o) save();
  d.moved = true;
  if (d.pan) {
    well.scrollLeft = d.l - (e.clientX - d.cx);
    well.scrollTop = d.t - (e.clientY - d.cy);
    return;
  }
  if (!o) return;
  if (d.scale) {
    delete o.base;
    let [rx, ry] = rects()[frame];
    o.size = clamp(
      Math.round((d.sz * Math.hypot(x - rx - d.ox * d.w, y - ry - d.oy * d.h)) / d.rad),
      32,
      1150,
    );
  } else {
    o.x = d.ox + (x - d.x) / d.w;
    o.y = d.oy + (y - d.y) / d.h;
  }
  bound(o);
  page.style.cursor = d.scale ? 'nwse-resize' : 'grabbing';
  paint();
};
page.onpointercancel =
  page.onpointerup =
  page.onlostpointercapture =
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      let tap = !drag.moved;
      if (!tap && O()) dirty();
      drag = null;
      page.style.cursor = 'grab';
      inspector();
      props.scrollTop = 0;
      if (compact.matches && e.type === 'pointerup') sheet(tap && O() ? 'props' : null);
    };
page.ondblclick = () => {
  sheet('props');
  if ($('#words')) {
    $('#words').focus();
    $('#words').select();
  }
};
function act(k) {
  switch (k) {
    case 'dismiss':
      sheet();
      break;
    case 'rename':
      $('#name').focus();
      $('#name').select();
      break;
    case 'undo':
      restore(historyList, future);
      break;
    case 'redo':
      restore(future, historyList);
      break;
    case 'preview':
      preview();
      break;
    case 'readPrev':
      preview(reading - 1);
      break;
    case 'readNext':
      preview(reading + 1);
      break;
    case 'close':
      modal.close();
      break;
    case 'files':
      fileMenu();
      break;
    case 'help':
      help();
      break;
    case 'load':
      confirmReplace('chooseFile');
      break;
    case 'chooseFile':
      $('#open').click();
      break;
    case 'save':
      project();
      break;
    case 'start':
      confirmReplace('newBook');
      break;
    case 'newBook':
      install({ book: { pages: [blank()], people: [], backgrounds: [] }, title: 'Мій комікс' }, []);
      dirty();
      chooseTab('panels');
      break;
    case 'theme': {
      let r = document.documentElement;
      r.dataset.theme = r.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('edvault-theme', r.dataset.theme);
      } catch {}
      fileMenu();
      break;
    }
    case 'export':
      downloadMenu();
      break;
    case 'pdf':
    case 'png':
      output(k);
      break;
    case 'fit':
      setZoom(1);
      break;
    case 'plus':
      setZoom(zoom + 0.25);
      break;
    case 'minus':
      setZoom(zoom - 0.25);
      break;
    case 'prev':
      gotoPage(idx - 1);
      break;
    case 'next':
      gotoPage(idx + 1);
      break;
    case 'pages':
      pageManager();
      break;
    case 'newPage':
      modal.close();
      pageAction(k);
      break;
    case 'duplicate':
    case 'deletePage':
    case 'backPage':
    case 'forwardPage':
      pageAction(k);
      break;
    case 'background':
      chooseTab('scenes');
      break;
    case 'makeHero':
    case 'editHero':
      studio('person', k === 'editHero');
      break;
    case 'makeBg':
    case 'design':
      studio('background', k === 'design');
      break;
    case 'apply':
    case 'newCopy':
      finishStudio(k === 'newCopy');
      break;
    case 'shuffle':
      shuffle();
      break;
    case 'addThing':
      upload('thing');
      break;
    case 'addScene':
    case 'addImage':
      upload(k === 'addScene' ? 'scene' : 'actor');
      break;
    case 'copy':
      if (O()) {
        clipboard = copy(O());
        inspector();
        msg('Копію створено. Виберіть кадр і натисніть «Вставити».');
      }
      break;
    case 'paste':
      if (clipboard) put(copy(clipboard));
      break;
    default:
      editPart(k);
  }
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('button');
  if (!b || drag || b.disabled || !document.body.dataset.ready) return;
  let d = b.dataset;
  if (d.act) return act(d.act);
  if (d.tool) {
    let tabOpen = document.body.dataset.sheet;
    if (tabOpen && d.tool === (tabOpen === 'lib' ? tab : 'edit')) sheet();
    else chooseTab(d.tool);
    return;
  }
  if (d.add !== undefined) return insert(+d.add);
  if (d.layer !== undefined) {
    sel = +d.layer;
    mark = true;
    refresh();
    props.scrollTop = 0;
    return;
  }
  if (d.page !== undefined) {
    gotoPage(+d.page);
    modal.close();
    return;
  }
  if (d.shade) return shade(d.shade, d.value);
  if (['variant', 'face', 'color', 'tail'].some((k) => k in d)) quickChange(d);
});
document.addEventListener('keydown', (e) => {
  if (modal.open) {
    if (modal.classList.contains('reader') && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      preview(reading + (e.key === 'ArrowRight' ? 1 : -1));
    }
    return;
  }
  if (e.key === 'Escape') {
    sheet();
    mark = false;
    paint();
  }
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || drag || !document.body.dataset.ready)
    return;
  if (e.ctrlKey || e.metaKey) {
    let a = {
      KeyZ: e.shiftKey ? 'redo' : 'undo',
      KeyY: 'redo',
      KeyC: O() ? 'copy' : null,
      KeyV: clipboard ? 'paste' : null,
      KeyD: O() ? 'clone' : null,
      KeyS: 'save',
    }[e.code];
    if (a) {
      e.preventDefault();
      act(a);
    }
    return;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && O()) {
    e.preventDefault();
    act('delete');
  }
  if (e.key.startsWith('Arrow') && O()) {
    e.preventDefault();
    let o = O(),
      n = e.shiftKey ? 10 : 2,
      [, , w, h] = rects()[frame];
    save();
    o.x += (((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')) * n) / w;
    o.y += (((e.key === 'ArrowDown') - (e.key === 'ArrowUp')) * n) / h;
    bound(o);
    mark = true;
    paint();
  }
});
$('#name').oninput = (e) => {
  e.target.style.width = Math.min(390, Math.max(90, e.target.value.length * 8.25 + 14)) + 'px';
  dirty();
};
compact.addEventListener('change', () => sheet());

function offsetSheet() {
  let t = document.body.dataset.sheet;
  $('#desk').style.paddingBottom = phone.matches && t ? $('#' + t).offsetHeight + 'px' : '';
}
// Wait until both the sheet and canvas finish their current layout pass.
let resizeRequest;
let observer = new ResizeObserver(() => {
  cancelAnimationFrame(resizeRequest);
  resizeRequest = requestAnimationFrame(() => {
    offsetSheet();
    sizePage();
  });
});
observer.observe(well);
observer.observe(lib);
observer.observe(props);
phone.addEventListener('change', offsetSheet);
async function init() {
  try {
    await Promise.all([
      ...Object.values(packs).map((a) => a.decode()),
      document.fonts.load('800 28px Comic', 'БІП!…'),
      document.fonts.load('600 15px Commissioner', 'Кадр 1'),
    ]);
  } catch {
    msg('Не вдалося завантажити бібліотеку. Оновіть сторінку.');
    return;
  }
  $('#saved').textContent = 'Приклад';
  try {
    let data = await draftIO();
    if (data) {
      await unpack(data);
      $('#saved').textContent = 'Збережено в браузері';
    }
  } catch {
    $('#saved').textContent = 'Чернетка недоступна';
    msg('Чернетка недоступна. Збережіть роботу у файл .edcomic.');
  }
  library();
  refresh();
  sizePage();
  document.body.dataset.ready = 'yes';
}
init();
