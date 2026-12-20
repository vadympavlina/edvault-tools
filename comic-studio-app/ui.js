'use strict';
const $ = (s) => document.querySelector(s),
  $$ = (s) => Array.from(document.querySelectorAll(s)),
  page = $('#page'),
  lib = $('#lib'),
  props = $('#props'),
  well = $('#well'),
  compact = matchMedia('(max-width:980px)'),
  phone = matchMedia('(max-width:720px)'),
  clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const glyphs = {
  folder: 'M3 7v12q0 2 2 2h14q2 0 2-2V9q0-2-2-2h-8l-2-3H5q-2 0-2 2v1Zm0 3h18',
  things: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
  book: 'M12 6Q7 2 2 5v14q5-3 10 0 5-3 10 0V5Q17 2 12 6v13',

  pen: 'M15 5l4 4M4 20l4.5-1L21 6.5a2.85 2.85 0 0 0-4-4L4 15.5z',
  undo: 'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  redo: 'M15 5l6 6-6 6M21 11H10a6 6 0 0 0-6 6v2',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  down: 'M4 15v4q0 2 2 2h12q2 0 2-2v-4M12 3v12m-5-5 5 5 5-5',
  up: 'M4 15v4q0 2 2 2h12q2 0 2-2v-4M12 15V3M7 8l5-5 5 5',
  panels: 'M3 5Q3 3 5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19ZM3 11h18M11 11v10',
  heroes: 'M4 10 3 3l6 3a11 11 0 0 1 6 0l6-3-1 7c5 15-21 15-16 0ZM9 12v1m6-1v1m-4 3h2',
  scenes:
    'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5Q3 3 5 3ZM3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  speech:
    'M21.5 10.7c0 5-4.3 8.2-9.5 8.2a10 10 0 0 1-3.2-.5L3 21l1.5-5.5a7.6 7.6 0 0 1-2-4.8C2.5 6 6.7 3 12 3s9.5 3 9.5 7.7ZM8 11h.1m3.9 0h.1m3.9 0h.1',
  fx: 'M10 3Q11 12 19 13Q11 14 10 22Q9 14 2 13Q9 12 10 3ZM19 2v6m-3-3h6',
  edit: 'M4 7h5m4 0h7M4 17h10m4 0h2M11 5v4m5 6v4',
  x: 'M5 5l14 14M5 19 19 5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  left: 'M14 6l-6 6 6 6',
  right: 'M10 6l6 6-6 6',
  minus: 'M5 12h14',
  plus: 'M5 12h14m-7-7v14',
  fit: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  clone: 'M8 10q0-2 2-2h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2ZM5 16q-2 0-2-2V5q0-2 2-2h9q2 0 2 2',
  raise: 'M12 19V5m-6 6 6-6 6 6',
  lower: 'M12 5v14m-6-6 6 6 6-6',
  delete: 'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7',
  tick: 'M4 12l5 5L20 6',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  flip: 'M12 3v18M8 5 2 19h6zM16 5l6 14h-6Z',
};
const ico = (k) =>
    '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + glyphs[k] + '"/></svg>',
  btn = (act, k, t, extra = '') =>
    '<button data-act="' +
    act +
    '" title="' +
    t +
    '" aria-label="' +
    t +
    '" ' +
    extra +
    '>' +
    ico(k) +
    '</button>',
  esc = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
$$('[data-icon]').forEach((e) => {
  e.title = e.getAttribute('aria-label');
  e.insertAdjacentHTML('afterbegin', ico(e.dataset.icon));
});
function sizePage() {
  let base = Math.min(
    well.clientWidth - (phone.matches ? 20 : innerWidth <= 1230 ? 40 : 62),
    (well.clientHeight - (phone.matches ? 22 : 42)) / 0.768,
    1320,
  );
  page.style.width = Math.max(80, Math.floor(base * zoom)) + 'px';
  $('#zoom').textContent = Math.round(zoom * 100) + '%';
}
function setZoom(z) {
  zoom = clamp(z, 0.5, 2.5);
  sizePage();
  well.scrollLeft = (well.scrollWidth - well.clientWidth) / 2;
  well.scrollTop = (well.scrollHeight - well.clientHeight) / 2;
}
function sheet(t) {
  if (t && compact.matches) document.body.dataset.sheet = t;
  else delete document.body.dataset.sheet;
  sync();
  offsetSheet();
  sizePage();
}
function msg(text) {
  let e = $('#msg');
  e.textContent = text;
  e.hidden = false;
  clearTimeout(msg.id);
  msg.id = setTimeout(() => (e.hidden = true), 2400);
}
const modal = $('#modal'),
  closeBtn = () => btn('dismiss', 'x', 'Закрити панель', 'class="mobile"');
const tools = {
  panels: 'Кадри',
  heroes: 'Герої',
  scenes: 'Фони',
  speech: 'Репліки',
  things: 'Речі',
  fx: 'Ефекти',
  edit: 'Зміни',
};
$('nav').innerHTML = Object.keys(tools)
  .map((k) => '<button data-tool="' + k + '">' + ico(k) + tools[k] + '</button>')
  .join('');
function sync() {
  $('#which').innerHTML =
    ico('book') +
    '<span class="word">Сторінка</span><span>' +
    (idx + 1) +
    ' / ' +
    book.pages.length +
    '</span>';
  $('[data-act=prev]').disabled = !idx;
  $('[data-act=next]').disabled = idx === book.pages.length - 1;
  $('[data-act=undo]').disabled = !historyList.length;
  $('[data-act=redo]').disabled = !future.length;
  $$('[data-tool]').forEach((b) =>
    b.classList.toggle(
      'on',
      compact.matches
        ? document.body.dataset.sheet === 'props'
          ? b.dataset.tool === 'edit'
          : document.body.dataset.sheet === 'lib' && b.dataset.tool === tab
        : b.dataset.tool === tab,
    ),
  );
}
function showModal(name, content, cls = '') {
  modal.className = cls;
  modal.innerHTML =
    '<div class="bar"><h2 id="modalTitle">' +
    esc(name) +
    '</h2>' +
    btn('close', 'x', 'Закрити') +
    '</div>' +
    content;
  if (!modal.open) modal.showModal();
}
function primary(act, title, icon = 'plus', css = 'main') {
  return '<button class="' + css + '" data-act="' + act + '">' + ico(icon) + esc(title) + '</button>';
}
function field(key, title, value, min, max, step = 1) {
  return (
    '<label class="field"><span class="row">' +
    esc(title) +
    '<output>' +
    Math.round(value * 100) / 100 +
    '</output></span><input type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" data-key="' +
    key +
    '" value="' +
    value +
    '"></label>'
  );
}
function picker(key, title, value) {
  return (
    '<label class="pick">' +
    esc(title) +
    '<input type="color" data-key="' +
    key +
    '" value="' +
    value +
    '"></label>'
  );
}
function options(key, title, values, value) {
  return (
    '<label class="select">' +
    title +
    '<select data-key="' +
    key +
    '">' +
    values
      .map(
        (s, i) => '<option value="' + i + '" ' + (i === value ? 'selected' : '') + '>' + esc(s) + '</option>',
      )
      .join('') +
    '</select></label>'
  );
}
function thumb(c, o, tint = '#eef0fc') {
  let g = c.getContext('2d'),
    w = c.width,
    h = c.height;
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);
  let [a, b] = dims(o),
    s = Math.min((w * 0.878) / a, (h * 0.866) / b);
  g.save();
  g.translate(w / 2, h * (o.kind === 'speech' ? 0.43 : 0.5));
  g.scale(s, s);
  renderPart(g, o);
  g.restore();
}
function refresh() {
  paint();
  sync();
  inspector();
}
