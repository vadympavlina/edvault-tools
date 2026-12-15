// Аніматор · Edvault — покадрова анімація в браузері.
// Плівка кадрів, шари, калька, пензлі з натиском, звук, уроки, експорт у GIF, відео, PNG і спрайт-лист.
import { studio, storyCards, makeStory } from './studio.js';
import { stories } from './art.js';
import { Project, History, SIZES } from './model.js';
import { store, setSize, trim, forgetAll, isBlank, Cell } from './cells.js';
import { Stage, stabRadius } from './stage.js';
import { BRUSHES, sampleStroke } from './paint.js';
import { LESSONS } from './lessons.js';
import { packProject, unpackProject, fileName, FILE_EXT, autosave, restore, clearAutosave, Audio, recordMic } from './io.js';
import { exportGif, exportVideo, exportPng, exportPngZip, exportSprite, videoType } from './export.js';
import { makeZip } from '../../shared/zip.js';
import { download, pickFile } from '../../shared/savefile.js';
import { $, $$, esc, icon, fillIcons, toast, modal, confirmBox, tips } from './ui.js';

const PALETTE = ['#1d2236', '#ffffff', '#e5484d', '#f97316', '#facc15', '#22c55e', '#0ea5e9', '#2337a8', '#8b5cf6', '#ec4899', '#8b5a2b', '#94a3b8'];
const COLOR_NAMES = { '#1d2236': 'Чорний', '#ffffff': 'Білий', '#e5484d': 'Червоний', '#f97316': 'Помаранчевий', '#facc15': 'Жовтий', '#22c55e': 'Зелений', '#0ea5e9': 'Блакитний', '#2337a8': 'Синій', '#8b5cf6': 'Фіолетовий', '#ec4899': 'Рожевий', '#8b5a2b': 'Коричневий', '#94a3b8': 'Сірий' };
const BGS = [['#ffffff', 'Білий'], ['#f4efe4', 'Папір'], ['#dff1ff', 'Небо'], ['#e3f6dc', 'Трава'], ['#fff1c2', 'Сонце'], ['#1c2869', 'Ніч'], ['#111111', 'Чорний']];
const TOOLS = [
  ['brush', 'Пензель', 'brush', 'B'], ['eraser', 'Гумка', 'eraser', 'E'], ['fill', 'Заливка', 'fill', 'G'], null,
  ['line', 'Лінія', 'line', 'L'], ['rect', 'Прямокутник', 'rect', 'R'], ['ellipse', 'Еліпс', 'ellipse', 'O'], ['lasso', 'Ласо-заливка — обведіть, і область заллється кольором', 'lasso', 'A'], null,
  ['select', 'Виділення — вирізати й перемістити частину малюнка', 'select', 'S'], ['picker', 'Піпетка — взяти колір з малюнка', 'picker', 'I'], ['hand', 'Рука — рухати аркуш', 'hand', 'H'],
];
const TOOL_NAMES = Object.fromEntries(TOOLS.filter(Boolean).map(t => [t[0], t[1].split(' — ')[0]]));
const UI_KEY = 'edvault-animator-ui';

/* ═════════ стан ═════════ */
const S = Object.assign({
  tool: 'brush', brush: 'pen', size: 6, opacity: 1, color: '#1d2236', recent: [], stabilizer: 0.3, symmetry: false,
  shapeFill: 'stroke', fillAll: true, fillTol: 40, fillGap: 0, eraserSoft: false, alphaLock: false, selMode: 'rect',
  onion: true, onionN: 1, onionScope: 'active', onionAlpha: 0.3, loop: true,
}, loadUi(), { fi: 0, li: 1, playing: false, guides: true, refShow: true, refOpacity: 0.4 });
if (!BRUSHES[S.brush]) S.brush = 'pen';
function loadUi() { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch { return {}; } }
const UI_KEYS = ['tool', 'brush', 'size', 'sizes', 'opacity', 'color', 'recent', 'stabilizer', 'stabCatch', 'symmetry', 'shapeFill', 'fillAll', 'fillTol', 'fillGap', 'eraserSoft', 'selMode', 'onion', 'onionN', 'onionScope', 'onionAlpha', 'loop'];
function saveUi() { try { localStorage.setItem(UI_KEY, JSON.stringify(Object.fromEntries(UI_KEYS.map(k => [k, S[k]])))); } catch { /* приватний режим */ } }

let P = null;
const hist = new History(80);
const audio = new Audio();
const app = {
  get P() { return P; }, S,
  refImg: null, refBlob: null, guides: null, playFrame: null,
  toast, pushPixels, changed, pickColor,
  undo: () => undo(), redo: () => redo(),
};
const stage = new Stage($('#view'), app);
window.Animator = { get P() { return P; }, S, stage, hist, app, audio };

/* ═════════ проєкт ═════════ */
function begin(project, extras = {}) {
  stop();
  playList?.forEach(b => b.close?.()); playList = null;
  P = project; forgetAll();
  setSize(P.w, P.h);
  hist.clear(); thumbs.clear(); stale.clear();
  S.fi = Math.min(extras.ui?.fi ?? 0, P.frames.length - 1);
  S.li = Math.min(extras.ui?.li ?? Math.min(1, P.layers.length - 1), P.layers.length - 1);
  app.guides = P.lesson && LESSONS[P.lesson] ? LESSONS[P.lesson].guides(P.w, P.h) : null;
  setRef(extras.ref || null);
  if (extras.refMeta) { S.refShow = extras.refMeta.show !== false; S.refOpacity = extras.refMeta.opacity ?? 0.4; }
  audio.replace(null, null);
  audio.set(extras.audio || null).then(() => { renderSide(); renderFilm(); });
  stage.resetBuffers();
  stage.resize(); stage.fit();
  P.frames.forEach(f => stale.add(f.id));
  $('#lessonCard').classList.toggle('mini', !!P.lesson && innerWidth < 860); delete $('#lessonCard').dataset.user;
  goFrame(S.fi, true);
  renderAll();
  scheduleThumbs();
  saveSoon();
}
async function setRef(blob) {
  app.refBlob = blob; app.refImg = null;
  if (blob) try { app.refImg = await createImageBitmap(blob); } catch { app.refBlob = null; }
  stage.render(); renderSide();
}
function newProject(o) {
  const p = new Project(store, o);
  if (o.lesson) {
    const L = LESSONS[o.lesson];
    p.fps = L.fps; p.lesson = o.lesson; p.title = o.title || L.title;
    while (p.frames.length < L.frames) p.addFrame();
    p.layers[0].name = 'Фон'; p.layers[1].name = 'Малюнок';
  }
  return p;
}

/* ═════════ історія ═════════ */
function pushPixels(step) {
  step.fi = S.fi; step.li = S.li;
  hist.push(step);
  stale.add(step.frameId);
  if (S.tool !== 'eraser' && S.tool !== 'select' && !S.recent.includes(S.color)) { S.recent = [S.color, ...S.recent].slice(0, 6); renderProp(); }
  touched();
}
function struct(fn) {
  stop();
  stage.commitFloat();
  const before = P.structSnapshot(), fi0 = S.fi, li0 = S.li;
  const r = fn();
  if (r === false) return false;
  hist.push({ kind: 'struct', before, after: P.structSnapshot(), fi0, li0, fi1: S.fi, li1: S.li });
  afterStruct();
  return r;
}
function afterStruct() {
  S.fi = Math.max(0, Math.min(S.fi, P.frames.length - 1));
  S.li = Math.max(0, Math.min(S.li, P.layers.length - 1));
  P.frames.forEach(f => { if (!thumbs.has(f.id)) stale.add(f.id); });
  stage.rebuild(); stage.prepare().then(renderLayerThumbs);
  renderAll(); touched();
}
let busy = Promise.resolve();
function applyStep(step, dir) {
  busy = busy.then(async () => {
    if (step.kind === 'px') {
      const c = step.cell;
      if (c.blob && !c.canvas) await c.load();
      const g = c.draw().getContext('2d', { willReadFrequently: true });
      g.putImageData(dir === 'undo' ? step.before : step.after, step.x, step.y);
      c.empty = isBlank(c.canvas);
      stale.add(step.frameId);
      const fi = P.frameIndex(step.frameId), li = P.layers.findIndex(l => l.id === step.layerId);
      if (fi >= 0 && fi !== S.fi) await goFrame(fi);
      if (li >= 0 && li !== S.li) { S.li = li; renderSide(); }
      stage.rebuild();
    } else {
      P.restoreStruct(dir === 'undo' ? step.before : step.after);
      S.fi = dir === 'undo' ? step.fi0 : step.fi1; S.li = dir === 'undo' ? step.li0 : step.li1;
      P.frames.forEach(f => stale.add(f.id));
      afterStruct();
    }
    touched(); renderTop();
  });
  return busy;
}
function undo() { if (S.playing || preparing) stop(); if (stage.float) { stage.commitFloat(); } hist.undo(applyStep); renderTop(); }
function redo() { if (S.playing || preparing) stop(); hist.redo(applyStep); renderTop(); }

/* ═════════ зміни й автозбереження ═════════ */
let saveT = 0;
function touched() { $('#saveDot').classList.add('dirty'); saveSoon(); scheduleThumbs(); renderTop(); }
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 1200); }
let saving = null, saveAgain = false, saveWarned = false;
async function saveNow() {
  if (!P || $('.an-start') && !hasWork()) return;
  // одне збереження за раз; зміни під час запису — ще одне коло
  if (saving) { saveAgain = true; return saving; }
  saving = (async () => {
    try {
      const ok = await autosave(P, { audio: audio.blob, ref: app.refBlob, ui: { fi: S.fi, li: S.li } });
      if (ok) { $('#saveDot').classList.remove('dirty'); saveWarned = false; }
      else if (!saveWarned) { saveWarned = true; toast('Браузер не дає зберігати тут (приватне вікно?). Збережіть мультфільм у файл: Файл → Зберегти', 'bad', { ms: 7000 }); }
    } catch (e) {
      console.warn('Аніматор: автозбереження не вдалося', e);
      if (!saveWarned) { saveWarned = true; toast('Не вдалося зберегти в браузері — забракло місця. Збережіть мультфільм у файл (Ctrl+S)', 'bad', { ms: 8000, action: 'Зберегти', onAction: saveFile }); }
    }
  })();
  await saving; saving = null;
  if (saveAgain) { saveAgain = false; saveNow(); }
}
function changed(kind) {
  if (kind === 'zoom') $('#zoomVal').textContent = Math.round(stage.view.z * 100) + '%';
  if (kind === 'float' || kind === 'tool') { renderProp(); renderRail(); }
}
function pickColor(c) { S.color = c; saveUi(); renderProp(); toast('Колір узято з малюнка', ''); if (S.tool === 'picker') setTool('brush'); }

/* ═════════ мініатюри кадрів ═════════ */
const thumbs = new Map(), stale = new Set();
let thumbT = 0;
function scheduleThumbs() { clearTimeout(thumbT); thumbT = setTimeout(updateThumbs, 160); }
async function updateThumbs() {
  if (!P) return;
  const project = P;
  let n = 0;
  for (const id of [...stale]) {
    if (++n % 12 === 0) await trim(stage.keepCells()); // довгий мультфільм не повинен розгорнутися в пам'ять цілком
    const fi = P.frameIndex(id); stale.delete(id);
    if (fi < 0) { thumbs.delete(id); continue; }
    const f = P.frames[fi];
    await Promise.all(P.layers.map(l => { const c = l.cells.get(f.id); return c && c.blob && !c.canvas ? c.load() : null; }));
    if (P !== project) return;
    if (P.frames[fi] !== f) { stale.add(id); scheduleThumbs(); continue; }
    let t = thumbs.get(id);
    if (!t) { t = document.createElement('canvas'); thumbs.set(id, t); }
    const tw = 264, th = Math.round(264 * P.h / P.w);
    if (t.width !== tw || t.height !== th) { t.width = tw; t.height = th; }
    stage.composeFrame(fi, t, { withBg: true });
  }
  if (n > 12) await trim(stage.keepCells());
  renderFilm(); renderLayerThumbs();
}

/* ═════════ кадри й шари ═════════ */
async function goFrame(i, force) {
  if (S.playing || preparing) stop();
  if (!P) return;
  i = Math.max(0, Math.min(P.frames.length - 1, i));
  if (i === S.fi && !force) return;
  stage.commitFloat();
  S.fi = i;
  stage.rebuild();
  renderTransport(); markFilm(); renderLayerThumbs(); renderLesson();
  await stage.prepare(); stage.rebuild(); renderLayerThumbs();
  trim(stage.keepCells());
}
function selectLayer(i) { stage.commitFloat(); S.li = i; stage.rebuild(); renderSide(); markLayers(); }
const addFrame = (empty = true) => struct(() => {
  const bg = P.layers[0], prior = bg.cells.get(P.frames[S.fi].id);
  const f = empty ? P.addFrame(S.fi + 1) : P.duplicateFrame(S.fi);
  if (f && empty && bg.locked && bg.backdrop && prior) bg.cells.set(f.id, store.clone(prior));
  if (!f) { toast('Досягнуто ліміту кадрів', 'bad'); return false; } S.fi += 1; stale.add(f.id); });
const delFrame = i => struct(() => { if (!P.deleteFrame(i)) { toast('Останній кадр видалити не можна', 'bad'); return false; } if (S.fi >= i && S.fi > 0) S.fi--; });

/* ═════════ програвання ═════════ */
let playToken = 0, preparing = false;
let playT = 0, playList = null, playSig = '';
const cellIds = new WeakMap(); let cellSeq = 0;
const cid = c => { if (!cellIds.has(c)) cellIds.set(c, ++cellSeq); return cellIds.get(c); };
function signature() { return P.bg + '|' + P.w + 'x' + P.h + '|' + P.frames.map(f => f.id + ':' + P.layers.map(l => { const c = l.cells.get(f.id); return (l.visible ? 1 : 0) + ',' + l.opacity + ',' + (c ? cid(c) + '.' + c.rev : '-'); }).join(';')).join('/'); }
async function play() {
  if (S.playing || preparing || !P) return;
  stage.commitFloat();
  const token = ++playToken;
  preparing = true;
  try { await runPreview(token); }
  catch { if (token === playToken) { stop(); toast('Не вдалося відтворити мультфільм', 'bad'); } }
  finally { if (token === playToken) preparing = false; }
}
async function runPreview(token) {
  const sig = signature();
  if (sig !== playSig || !playList) {
    const busyToast = P.frames.length > 24; if (busyToast) toast('Готуємо перегляд…', '');
    const scale = Math.min(1, Math.sqrt(160e6 / (P.frames.length * P.w * P.h * 4)));
    playList?.forEach(b => b.close?.()); playList = null;
    const out = [];
    try {
      for (let i = 0; i < P.frames.length; i++) {
        if (token !== playToken) return;
        const f = P.frames[i];
        await Promise.all(P.layers.map(l => { const c = l.cells.get(f.id); return c && c.blob && !c.canvas ? c.load() : null; }));
        if (token !== playToken) return;
        const cv = document.createElement('canvas'); cv.width = Math.round(P.w * scale); cv.height = Math.round(P.h * scale);
        stage.composeFrame(i, cv);
        out.push(await createImageBitmap(cv));
        if (i % 10 === 9) await trim(stage.keepCells());
        if (busyToast && i % 15 === 14) toast(`Готуємо перегляд… ${Math.round((i + 1) / P.frames.length * 100)}%`, '');
      }
      if (token !== playToken || sig !== signature()) return;
      playList = out; playSig = sig;
    } finally {
      if (playList !== out) out.forEach(b => b.close?.());
    }
  }
  if (audio.buf) await audio.ac.resume();
  if (token !== playToken) return;
  S.playing = true; renderTransport(); stage.rebuild();
  const start = S.fi >= P.frames.length - 1 ? 0 : S.fi;
  let unit0 = P.startUnit(start), t0 = performance.now();
  if (audio.buf) audio.play(unit0 / P.fps);
  const total = P.totalUnits;
  const tick = () => {
    if (!S.playing) return;
    let u = unit0 + (performance.now() - t0) / 1000 * P.fps;
    if (u >= total) {
      if (!S.loop) { stop(); goFrame(P.frames.length - 1, true); return; }
      unit0 = 0; t0 = performance.now(); u = 0;
      if (audio.buf) audio.play(0);
    }
    const fi = P.frameAt(Math.floor(u));
    if (fi !== app.playIndex) { app.playIndex = fi; app.playFrame = playList[fi]; stage.render(); markFilm(fi); $('#count').innerHTML = countText(fi); }
    playT = requestAnimationFrame(tick);
  };
  app.playIndex = -1; tick();
}
function stop() {
  playToken++; preparing = false;
  if (!S.playing) return;
  S.playing = false; cancelAnimationFrame(playT); audio.stop();
  const at = app.playIndex >= 0 ? app.playIndex : S.fi;
  app.playFrame = null;
  goFrame(at, true); renderTransport();
}
const togglePlay = () => S.playing || preparing ? stop() : play();

/* ═════════ малювання верхньої панелі ═════════ */
function renderTop() {
  if (!P) return;
  const t = $('#title'); if (document.activeElement !== t) t.value = P.title;
  $('#bUndo').disabled = !hist.canUndo; $('#bRedo').disabled = !hist.canRedo;
  $('#themeIco').innerHTML = icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
  const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = document.documentElement.dataset.theme === 'dark' ? '#1e1e1e' : '#f5f6fb';
}
function renderRail() {
  $('#rail').innerHTML = TOOLS.map(t => t ? `<button class="tool ${S.tool === t[0] ? 'on' : ''}" data-tool="${t[0]}" data-tip="${esc(t[1])}" data-kbd="${t[3]}" aria-label="${esc(t[1])}" aria-pressed="${S.tool === t[0]}">${icon(t[2], 20)}<span class="key">${t[3]}</span></button>` : '<span class="rail-sep"></span>').join('');
}
const seg = (k, items, cur) => `<span class="seg" role="group">${items.map(([v, t, tip]) => `<button data-set="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}" ${tip ? `data-tip="${esc(tip)}"` : ''}>${t}</button>`).join('')}</span>`;
const range = (k, min, max, step, val, fmt = v => v) => `<span class="rng"><input type="range" data-range="${k}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${k}"><b data-out="${k}">${fmt(val)}</b></span>`;
function colors() {
  const custom = !PALETTE.includes(S.color);
  return `<span class="pg"><span class="sws">${PALETTE.map(c => `<button class="sw ${S.color === c ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="${COLOR_NAMES[c]}" data-tip="${COLOR_NAMES[c]}"></button>`).join('')}<button class="sw sw-custom ${custom ? 'on' : ''}" ${custom ? `style="background:${S.color}"` : ''} data-act="colorPick" data-tip="Свій колір" aria-label="Свій колір"></button></span>${S.recent.filter(c => !PALETTE.includes(c)).length ? `<span class="sws" aria-label="Нещодавні кольори">${S.recent.filter(c => !PALETTE.includes(c)).slice(0, 4).map(c => `<button class="sw ${S.color === c ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="Нещодавній колір ${c}"></button>`).join('')}</span>` : ''}</span>`;
}
// підказка про прокрутку налаштувань інструмента, якщо вони не вміщаються (затухання з боків)
function updatePropOvf() {
  const e = document.getElementById('prop'); if (!e) return;
  const ovf = e.scrollWidth > e.clientWidth + 2;
  e.classList.toggle('ovf', ovf);
  e.classList.toggle('at-start', e.scrollLeft <= 1);
  e.classList.toggle('at-end', e.scrollLeft + e.clientWidth >= e.scrollWidth - 1);
}
{ const pe = document.getElementById('prop'); if (pe) { pe.addEventListener('scroll', updatePropOvf, { passive: true }); window.addEventListener('resize', updatePropOvf); } }
function renderProp() {
  const t = S.tool, el = $('#prop'), toolIco = (TOOLS.find(x => x && x[0] === t) || [])[2];
  let h = `<span class="ttl">${icon(toolIco || 'brush', 16)}<span>${esc(TOOL_NAMES[t] || '')}</span></span>`;
  const pct = v => Math.round(v * 100) + '%';
  const lockBtn = `<button class="tg ${S.alphaLock ? 'on' : ''}" data-toggle="alphaLock" data-tip="Фарба лягає лише там, де на шарі вже намальовано, — для тіней, відблисків і візерунків">${icon('drop', 15)}Лише по малюнку</button>`;
  if (t === 'brush') {
    const B = BRUSHES[S.brush];
    h += `<span class="pg"><button class="brush-btn" id="brushBtn" data-act="brushPick" aria-haspopup="menu" data-tip="${esc(B.desc)}"><canvas width="112" height="36" aria-hidden="true"></canvas><b>${esc(B.t)}</b>${icon('down', 14)}</button></span>`;
    h += `<span class="pg"><span class="pl">Розмір</span>${range('size', 1, 80, 1, S.size)}</span>`;
    h += `<span class="pg"><span class="pl">Прозорість</span>${range('opacity', 0.1, 1, 0.05, S.opacity, pct)}</span>`;
    h += colors();
    h += `<span class="pg"><button class="tg stab-btn ${S.stabilizer > 0 ? 'on' : ''}" data-act="stabPick" aria-haspopup="dialog" data-tip="Згладжування тремтіння руки — налаштувати">${icon('wave', 15)}Плавність <b>${S.stabilizer > 0 ? Math.round(S.stabilizer * 100) + '%' : 'вимк.'}</b></button><button class="tg ${S.symmetry ? 'on' : ''}" data-toggle="symmetry" data-tip="Дзеркальне малювання: ліва половина повторює праву">${icon('sym', 15)}Дзеркало</button>${lockBtn}</span>`;
  } else if (t === 'eraser') {
    h += `<span class="pg"><span class="pl">Розмір</span>${range('size', 2, 120, 1, S.size)}</span>`;
    h += `<span class="pg">${seg('eraserSoft', [[false, 'Тверда'], [true, 'М’яка', 'Стирає м’яко, з розмитим краєм']], S.eraserSoft)}</span>`;
    h += `<span class="hint">Стирає лише на вибраному шарі</span>`;
  } else if (t === 'fill') {
    h += colors();
    h += `<span class="pg"><span class="pl">Межі</span>${seg('fillAll', [[true, 'Усі шари', 'Заливає область, обведену на будь-якому видимому шарі'], [false, 'Цей шар']], S.fillAll)}</span>`;
    h += `<span class="pg"><span class="pl">Щілини</span>${seg('fillGap', [[0, 'Ні'], [3, 'Малі', 'Не витікає крізь маленькі щілини в контурі'], [7, 'Великі', 'Не витікає навіть крізь помітні розриви в контурі']], S.fillGap)}</span>`;
    h += `<span class="pg"><span class="pl">Точність</span>${seg('fillTol', [[16, 'Точно'], [40, 'Звичайно'], [90, 'Широко']], S.fillTol)}</span>`;
    h += `<span class="pg">${lockBtn}</span>`;
  } else if (['line', 'rect', 'ellipse'].includes(t)) {
    if (t !== 'line') h += `<span class="pg">${seg('shapeFill', [['stroke', 'Контур'], ['fill', 'Заливка']], S.shapeFill)}</span>`;
    h += `<span class="pg"><span class="pl">Товщина</span>${range('size', 1, 60, 1, S.size)}</span>`;
    h += `<span class="pg"><span class="pl">Прозорість</span>${range('opacity', 0.1, 1, 0.05, S.opacity, pct)}</span>`;
    h += colors();
    h += `<span class="hint">Shift — ${t === 'line' ? 'кут кратний 15°' : t === 'rect' ? 'квадрат' : 'коло'}</span>`;
  } else if (t === 'lasso') {
    h += `<span class="pg"><span class="pl">Прозорість</span>${range('opacity', 0.1, 1, 0.05, S.opacity, pct)}</span>`;
    h += colors();
    h += `<span class="pg">${lockBtn}</span>`;
    h += `<span class="hint">Обведіть область — вона заллється кольором</span>`;
  } else if (t === 'select') {
    if (stage.float) {
      h += `<span class="pg"><button class="tg" data-float="flip" data-tip="Віддзеркалити зліва направо">${icon('flip', 15)}Дзеркально</button><button class="tg" data-float="flipV" data-tip="Перевернути догори дриґом">${icon('flipV', 15)}Догори</button><button class="tg" data-float="rot90" data-tip="Повернути на 90°">${icon('rotate', 15)}90°</button></span>`;
      h += `<span class="pg"><button class="tg" data-float="copy">${icon('copy', 15)}Копіювати</button><button class="tg" data-float="del">${icon('trash', 15)}Видалити</button><button class="tg on" data-float="done">${icon('check', 15)}Готово</button></span>`;
      h += `<span class="hint">Кружечок угорі — повернути (Shift — по 15°), квадратик — розмір</span>`;
    } else {
      h += `<span class="pg">${seg('selMode', [['rect', 'Рамка'], ['lasso', 'Ласо', 'Обвести довільну форму — наприклад, лише руку героя']], S.selMode)}</span>`;
      h += `<span class="hint">Обведіть частину малюнка, щоб перемістити, повернути чи скопіювати її на інший кадр. Ctrl+V — вставити</span>`;
    }
  } else if (t === 'picker') h += colors() + `<span class="hint">Клацніть на малюнку — колір стане поточним. З пензлем: Alt+клік</span>`;
  else if (t === 'hand') h += `<span class="hint">Тягніть аркуш. Коліщатко — масштаб, F — вписати в екран</span>`;
  const lastTool = el.dataset.toolName;
  el.dataset.toolName = t;
  el.innerHTML = (t === 'brush' ? '<button class="an-color" aria-label="Палітра" data-act="quickPalette" style="--paint:' + esc(S.color) + '"></button>' : '') + h;
  if (lastTool !== t) el.scrollLeft = 0;
  // кнопки-перемикачі: підпис винесено в окремий елемент (на вужчих вікнах лишається значок), доступна назва й стан задані явно
  el.querySelectorAll('.tg').forEach(b => {
    [...b.childNodes].forEach(n => { if (n.nodeType === 3 && n.textContent.trim()) { const sp = document.createElement('span'); sp.className = 'tgl'; sp.textContent = n.textContent.trim() + ' '; b.replaceChild(sp, n); } });
    if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.textContent.replace(/\s+/g, ' ').trim());
    if (b.dataset.toggle) b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false');
  });
  updatePropOvf();
  const bb = $('#brushBtn canvas'); if (bb) { bb.width = 224; bb.height = 72; sampleStroke(bb, BRUSHES[S.brush], S.color, 26); }
}

/* ═════════ бокова панель ═════════ */
// розділи бокової панелі згортаються; які розгорнуті — пам'ятаємо між перемальовуваннями
const openSecs = new Set(['layers']);
const sec = (id, title, ico, extra, body) => `<details class="sec" data-sec="${id}" ${openSecs.has(id) ? 'open' : ''}><summary><h3>${icon(ico, 16)}${title}<span class="grow"></span>${extra}</h3></summary>${body}</details>`;
function renderSide() {
  if (!P) return;
  const lay = P.layers.map((l, i) => ({ l, i })).reverse();
  const L = P.layers[S.li];
  $('#side').innerHTML = `
  ${sec('layers', 'Шари', 'layers', `<span class="muted" style="font-size:12px;font-weight:500">${P.layers.length} з 8</span>`, `
    <div class="layers">${lay.map(({ l, i }) => `<div class="lr ${i === S.li ? 'on' : ''} ${l.visible ? '' : 'hidden-l'}" data-layer="${i}">
      <button class="ib ${l.visible ? '' : 'off'}" data-lvis="${i}" aria-label="${l.visible ? 'Сховати' : 'Показати'} шар" data-tip="${l.visible ? 'Сховати шар' : 'Показати шар'}">${icon(l.visible ? 'eye' : 'eyeOff', 16)}</button>
      <canvas class="lt" data-lthumb="${i}" width="112" height="64"></canvas>
      <span class="ln" data-lname="${i}" title="Двічі клацніть, щоб перейменувати">${esc(l.name)}</span>
      <button class="ib ${l.locked ? 'off' : ''}" data-llock="${i}" aria-label="${l.locked ? 'Розблокувати' : 'Заблокувати'} шар" data-tip="${l.locked ? 'Розблокувати' : 'Заблокувати, щоб випадково не змінити'}">${icon(l.locked ? 'lock' : 'unlock', 15)}</button></div>`).join('')}</div>
    <div class="lbar">
      <button class="ib" data-act="layerAdd" data-tip="Новий шар" aria-label="Новий шар">${icon('plus', 16)}</button>
      <button class="ib" data-act="layerDup" data-tip="Дублювати шар з усіма кадрами" aria-label="Дублювати шар">${icon('dup', 16)}</button>
      <button class="ib" data-act="layerUp" data-tip="Вище" aria-label="Шар вище">${icon('up', 16)}</button>
      <button class="ib" data-act="layerDown" data-tip="Нижче" aria-label="Шар нижче">${icon('down', 16)}</button>
      <button class="ib" data-act="layerRename" data-tip="Перейменувати" aria-label="Перейменувати шар">${icon('rename', 16)}</button>
      <span class="grow"></span>
      <button class="ib" data-act="layerDel" data-tip="Видалити шар" aria-label="Видалити шар">${icon('trash', 16)}</button>
    </div>
    ${L ? `<label class="field"><span>Прозорість шару «${esc(L.name)}»</span>${range('layerOpacity', 0.1, 1, 0.05, L.opacity, v => Math.round(v * 100) + '%')}</label>` : ''}`)}
  ${sec('onion', 'Калька', 'onion', `<button class="tg ${S.onion ? 'on' : ''}" data-toggle="onion" data-kbd="K">${S.onion ? 'Увімкнено' : 'Вимкнено'}</button>`, `
    <div class="field"><span>Які шари показувати</span>${seg('onionScope', [['active','Вибраний'],['all','Усі']], S.onionScope)}</div>

    <div class="field"><span>Скільки кадрів показувати</span>${seg('onionN', [[1, '1'], [2, '2'], [3, '3']], S.onionN)}</div>
    <label class="field"><span>Яскравість</span>${range('onionAlpha', 0.15, 0.8, 0.05, S.onionAlpha, v => Math.round(v * 100) + '%')}</label>
    <p class="sm">Попередній кадр — червонуватий, наступний — зеленуватий. Так видно, куди рухається малюнок.</p>`)}
  ${sec('sheet', 'Аркуш', 'image', '', `
    <div class="field"><span>Колір тла</span><div class="bgs">${BGS.map(([c, n]) => `<button class="${P.bg === c ? 'on' : ''}" data-bg="${c}" style="background:${c}" aria-label="${n}" data-tip="${n}"></button>`).join('')}<label class="sw sw-custom" style="border-radius:5px" data-tip="Свій колір тла"><input type="color" data-bgcustom value="${P.bg}" aria-label="Свій колір тла"></label></div></div>
    <div class="field"><span>Картинка-зразок</span>${app.refImg ? `<div class="row"><button class="tg ${S.refShow ? 'on' : ''}" data-toggle="refShow">${S.refShow ? 'Видно' : 'Сховано'}</button>${range('refOpacity', 0.1, 1, 0.05, S.refOpacity, v => Math.round(v * 100) + '%')}<button class="ib" data-act="refDel" aria-label="Прибрати зразок" data-tip="Прибрати зразок">${icon('trash', 15)}</button></div>` : `<button class="btn outline" data-act="refAdd" style="width:100%">${icon('image', 16)}Додати картинку</button>`}
      <p class="sm">Зразок видно лише під час малювання — у мультфільм він не потрапляє. Зручно обводити фото чи ескіз.</p></div>`)}
  ${sec('sound', 'Звук', 'music', '', `
    ${audio.blob ? `<div class="audio-box">${icon('music', 16)}<b>${esc(P.audio?.name || 'Звук')}</b><span>${fmtTime(audio.duration)}</span><button class="ib" data-act="audioDel" aria-label="Прибрати звук" data-tip="Прибрати звук">${icon('trash', 15)}</button></div>
      ${audio.duration > P.duration + 0.05 ? `<p class="sm">Звук довший за мультфільм (${fmtTime(P.duration)}). У відео потрапить лише частина — або додайте кадрів.</p>` : ''}`
    : `<div class="btns"><button class="btn outline" data-act="audioAdd">${icon('music', 16)}Музика з файлу</button><button class="btn outline" data-act="audioRec">${icon('mic', 16)}Записати голос</button></div>
       <p class="sm">Звук грає під час перегляду й потрапляє у відео.</p>`}`)}
  ${sec('about', 'Про мультфільм', 'film', '', `
    <p class="sm">Аркуш ${P.w} × ${P.h}. ${P.frames.length} ${plural(P.frames.length, 'кадр', 'кадри', 'кадрів')}, тривалість ${fmtTime(P.duration)}.</p>`)}`;
  renderLayerThumbs(); markLayers();
  // рядки шарів доступні з клавіатури: Enter / Пробіл — вибрати, F2 — перейменувати, стрілки — ходити списком
  document.querySelectorAll('#side .lr').forEach(r => {
    const l = P.layers[+r.dataset.layer]; if (!l) return;
    r.tabIndex = 0; r.setAttribute('role', 'button'); r.setAttribute('aria-pressed', +r.dataset.layer === S.li ? 'true' : 'false');
    r.setAttribute('aria-label', `${l.name}${l.visible ? '' : ', сховано'}${l.locked ? ', заблоковано' : ''}`);
    r.onkeydown = e => {
      if (e.target !== r) return;
      const i = +r.dataset.layer;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.click(); setTimeout(() => document.querySelector(`#side .lr[data-layer="${i}"]`)?.focus(), 0); }
      else if (e.key === 'F2') { e.preventDefault(); r.click(); setTimeout(() => document.querySelector('[data-act="layerRename"]')?.click(), 0); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); document.querySelector(`#side .lr[data-layer="${i + (e.key === 'ArrowDown' ? -1 : 1)}"]`)?.focus(); }
    };
  });
}
function renderLayerThumbs() {
  if (!P) return;
  const f = P.frames[S.fi];
  $$('[data-lthumb]').forEach(cv => {
    const l = P.layers[+cv.dataset.lthumb], c = l && l.cells.get(f.id), v = c && c.view(), g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    if (v) g.drawImage(v, 0, 0, cv.width, cv.height);
  });
}

/* ═════════ керування програванням і плівка ═════════ */
const fmtTime = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return (m ? m + ':' + String(Math.floor(r)).padStart(2, '0') : r.toFixed(1).replace('.', ',')) + (m ? '' : ' с'); };
const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k >= 2 && k <= 4 ? b : c; };
const countText = fi => `<span class="hide-sm">Кадр </span>${fi + 1} з ${P.frames.length}<span class="muted"> · ${fmtTime(P.startUnit(fi) / P.fps).replace(' с', '')} / ${fmtTime(P.duration)}</span>`;
function renderTransport() {
  if (!P) return;
  $('#transport').innerHTML = `
    <button class="ib" data-act="first" aria-label="На початок" data-tip="На початок" data-kbd="Home">${icon('first', 18)}</button>
    <button class="ib" data-act="prev" aria-label="Попередній кадр" data-tip="Попередній кадр" data-kbd=",">${icon('prev', 18)}</button>
    <button class="play" data-act="play" aria-label="${S.playing ? 'Зупинити' : 'Грати'}" data-tip="${S.playing ? 'Зупинити' : 'Грати'}" data-kbd="Пробіл">${icon(S.playing ? 'pause' : 'play', 18)}</button>
    <button class="ib" data-act="next" aria-label="Наступний кадр" data-tip="Наступний кадр" data-kbd=".">${icon('next', 18)}</button>
    <button class="ib" data-act="last" aria-label="У кінець" data-tip="У кінець" data-kbd="End">${icon('last', 18)}</button>
    <span class="count" id="count">${countText(S.fi)}</span>
    <span class="grow"></span>
    <label class="row" style="gap:6px;font-size:12.5px" data-tip="Скільки кадрів показується за секунду"><span class="hide-sm">Швидкість</span><select data-fps aria-label="Кадрів на секунду">${[2, 4, 6, 8, 10, 12, 15, 24].map(v => `<option value="${v}" ${P.fps === v ? 'selected' : ''}>${v} кадр/с</option>`).join('')}</select></label>
    <button aria-label="По колу" class="tg ${S.loop ? 'on' : ''}" data-toggle="loop" data-tip="Грати по колу">${icon('loop', 15)}<span class="hide-sm">По колу</span></button>
    <button aria-label="Калька" class="tg ${S.onion ? 'on' : ''}" data-toggle="onion" data-tip="Калька: бачити сусідні кадри" data-kbd="K">${icon('onion', 15)}<span class="hide-sm">Калька</span></button>
    ${app.guides ? `<button class="tg ${S.guides ? 'on' : ''}" data-toggle="guides" data-tip="Напрямні уроку">${icon('lesson', 15)}<span class="hide-sm">Напрямні</span></button>` : ''}`;
}
// часова шкала: угорі мініатюри кадрів, під ними — рядок на кожен шар (верхній шар зверху),
// заповнена клітинка означає, що на цьому шарі в цьому кадрі щось намальовано
const CELL_W = 84, CELL_GAP = 4;
function renderFilm() {
  if (!P) return;
  if (fdrag) { scheduleThumbs(); return; }
  const film = $('#film');
  const left = film.scrollLeft, top = film.scrollTop;
  const lay = P.layers.map((l, i) => ({ l, i })).reverse();
  film.innerHTML = `<div class="tl">
    <div class="tl-names">
      <div class="tl-hd"><button class="btn" data-act="addFrame" aria-label="Новий кадр" data-kbd="N" data-tip="Новий кадр">${icon('plus',17)}<span>Кадр</span></button>
        <button class="btn" data-act="dupFrame" aria-label="Копія кадру" data-kbd="D" data-tip="Копія кадру">${icon('dup',17)}<span>Копія</span></button></div>
      ${lay.map(({ l, i }) => `<div class="tl-name ${i === S.li ? 'on' : ''} ${l.visible ? '' : 'hidden-l'}" data-layer="${i}">
        <button class="ib" data-lvis="${i}" aria-label="${l.visible ? 'Сховати' : 'Показати'} шар" data-tip="${l.visible ? 'Сховати шар' : 'Показати шар'}">${icon(l.visible ? 'eye' : 'eyeOff', 15)}</button>
        <span data-lname="${i}" title="Двічі клацніть, щоб перейменувати">${esc(l.name)}</span>${l.locked ? icon('lock', 13) : ''}</div>`).join('')}
      <button class="tl-add" data-act="layerAdd" data-tip="Новий шар над вибраним">${icon('plus', 14)}Шар</button>
    </div>
    <div class="tl-body">
      <div class="frames">${P.frames.map((f, i) => `<div class="fr ${i === S.fi ? 'on' : ''}" data-frame="${i}" role="button" tabindex="0" aria-label="Кадр ${i + 1}${f.hold > 1 ? ', триває ×' + f.hold : ''}"><span class="no">${i + 1}</span><span class="grip" data-tip="Перетягніть кадр або натисніть для меню">${icon('grip',17)}</span>${f.hold > 1 ? `<span class="hold">×${f.hold}</span>` : ''}</div>`).join('')}
        </div>
      ${lay.map(({ l, i }) => `<div class="tl-row ${i === S.li ? 'on' : ''}" data-row="${i}">${P.frames.map((f, fi) => {
        const full = !store.isEmpty(l.cells.get(f.id));
        return `<button class="tl-c ${full ? 'full' : ''} ${fi === S.fi ? 'cur' : ''}" data-cell="${i}:${fi}" aria-label="${esc(l.name)}, кадр ${fi + 1}${full ? '' : ' — порожньо'}"></button>`;
      }).join('')}</div>`).join('')}
    </div>
  </div>
  ${audio.buf ? '<canvas class="wave" id="wave"></canvas>' : ''}`;
  $$('.fr', film).forEach(el => { const f = P.frames[+el.dataset.frame], t = thumbs.get(f.id); if (t) el.prepend(t); });
  film.scrollLeft = left; film.scrollTop = top;
  drawWave();
  markFilm();
  syncTimelineSize();
}
// висота нижньої панелі — для бокових острівців і для вписування аркуша
function syncTimelineSize() {
  const fh = $('#film').offsetHeight, h = $('#transport').offsetHeight + fh;
  document.documentElement.style.setProperty('--film-h', fh + 'px');
  document.documentElement.style.setProperty('--tl-h', h + 'px');
  if (P) fitInset();
}
function markLayers() {
  $$('#film [data-layer]').forEach(el => el.classList.toggle('on', +el.dataset.layer === S.li));
  $$('#film [data-row]').forEach(el => el.classList.toggle('on', +el.dataset.row === S.li));
}
function drawWave() {
  const cv = $('#wave'); if (!cv || !audio.buf) return;
  const frames = $('.frames'), w = frames.scrollWidth, unitW = CELL_W + CELL_GAP, pxPerSec = unitW * P.fps;
  const width = Math.min(w, Math.round(audio.duration * pxPerSec)); cv.width = Math.max(1, width); cv.height = 12; cv.style.width = width + 'px';
  const g = cv.getContext('2d'), pk = audio.peaks(Math.max(1, Math.floor(width / 3)));
  cv.style.left = ($('.tl-names').offsetWidth + 8) + 'px';
  g.fillStyle = getComputedStyle(cv).getPropertyValue('--accent').trim();
  pk.forEach((v, i) => { const hh = Math.max(1, v * 12); g.fillRect(i * 3, 12 - hh, 2, hh); });
}
function markFilm(playing) {
  $$('.fr').forEach(el => { const i = +el.dataset.frame; el.classList.toggle('on', playing == null && i === S.fi); el.classList.toggle('play', playing != null && i === playing); });
  const at = playing ?? S.fi;
  $$('.tl-c').forEach(el => el.classList.toggle('cur', +el.dataset.cell.split(':')[1] === at));
  const cur = $(`.fr[data-frame="${playing ?? S.fi}"]`), film = $('#film');
  // ліворуч у шкалі — закріплений стовпчик назв шарів, тож рахуємо видиму частину без нього
  const names = $('.tl-names', film), nw = names ? names.offsetWidth : 0;
  if (cur) { const r = cur.offsetLeft + nw, w = cur.offsetWidth; if (r < film.scrollLeft + nw + 20 || r + w > film.scrollLeft + film.clientWidth - 20) film.scrollLeft = r - nw - (film.clientWidth - nw) / 2 + w / 2; }
}
function renderLesson() {
  const card = $('#lessonCard'), L = P && P.lesson && LESSONS[P.lesson];
  if (!L) { card.hidden = true; fitInset(); return; }
  card.hidden = false;
  renderLessonInner();
  fitInset();
}
function renderLessonInner() {
  const card = $('#lessonCard'), L = P && P.lesson && LESSONS[P.lesson]; if (!L) return;
  const step = Math.min(L.steps.length - 1, S.fi === 0 ? 0 : S.fi < 2 ? 1 : S.fi < P.frames.length / 2 ? 2 : 3);
  card.innerHTML = `<h3>${esc(L.title)}</h3><p class="goal">${esc(L.goal)}</p><ol>${L.steps.map((s, i) => `<li class="${i === step ? 'now' : ''}">${esc(s)}</li>`).join('')}</ol>
    <div class="row"><button class="tg" data-act="lessonMin">${card.classList.contains('mini') ? 'Показати кроки' : 'Згорнути'}</button><button class="tg" data-act="lessonEnd" data-tip="Сховати напрямні й картку уроку">Завершити урок</button></div>`;
}
// місце, яке займають плаваючі панелі поверх аркуша (на вузькому екрані панелі не накладаються)
function chromeInset() {
  if (innerWidth <= 980) return { l: 0, r: 0, t: 0, b: 0 };
  const w = $('#stageWrap').getBoundingClientRect();
  const box = el => el && el.offsetParent !== null ? el.getBoundingClientRect() : null;
  const rail = box($('#rail')), prop = box($('#prop')), side = box($('#side')), tr = box($('#transport'));
  return { l: rail ? Math.max(0, rail.right - w.left) : 0, t: prop ? Math.max(0, prop.bottom - w.top) : 0,
    r: side ? Math.max(0, w.right - side.left) : 0, b: tr ? Math.max(0, w.bottom - tr.top) : 0 };
}
// картка уроку не повинна затуляти аркуш: на широкому екрані — місце ліворуч, на вузькому — знизу
function fitInset() {
  const card = $('#lessonCard'), base = chromeInset();
  let inset = { ...base };
  const wide = innerWidth > 980;
  card.style.left = wide ? (base.l + 12) + 'px' : ''; card.style.top = wide ? (base.t + 12) + 'px' : '';
  card.style.maxHeight = wide ? `calc(100% - ${base.t + base.b + 24}px)` : '';
  if (!card.hidden) {
    const bottom = innerWidth <= 640; // на телефоні картка внизу
    // збоку — лише якщо аркушу лишається досить місця; інакше картка згортається над аркушем
    if (!bottom && !card.dataset.user && !card.classList.contains('mini') && stage.W - base.l - base.r - card.offsetWidth - 14 < 460) { card.classList.add('mini'); renderLessonInner(); }
    const mini = card.classList.contains('mini');
    if (bottom) inset.b = card.offsetHeight + 10;
    else if (mini) inset.t = base.t + 12 + card.offsetHeight + 14;
    else inset.l = base.l + 12 + card.offsetWidth + 14;
  }
  const old = stage.inset || { l: 0, b: 0, t: 0, r: 0 };
  if (old.l === inset.l && old.b === inset.b && old.t === inset.t && (old.r || 0) === inset.r) return;
  stage.inset = inset; stage.fit();
}
function renderAll() { renderTop(); renderRail(); renderProp(); renderSide(); renderTransport(); renderFilm(); renderLesson(); }

/* ═════════ меню ═════════ */
const pop = $('#pop'); let popAnchor = null, popPick = null;
function openPop(anchor, html, pick, at) {
  if (popAnchor === anchor && pop.classList.contains('on')) { closePop(); return; }
  if (pop.classList.contains('on')) closePop();
  popAnchor = anchor; popPick = pick;
  pop.innerHTML = html; pop.classList.add('on');
  const r = at || anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  let y = (r.bottom ?? r.y) + 6; if (y + h > innerHeight - 8) y = (r.top ?? r.y) - h - 6;
  pop.style.top = Math.max(8, y) + 'px'; pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left ?? r.x)) + 'px';
  pop.querySelector('button')?.focus();
}
let popClose = null;
function closePop() {
  const a = popAnchor, had = pop.contains(document.activeElement);
  pop.classList.remove('on'); popAnchor = null; const f = popClose; popClose = null; if (f) f();
  if (had && a && a.focus && document.contains(a)) { try { a.focus({ preventScroll: true }); } catch (e) { /* елемент зник */ } }  // фокус повертається на кнопку, що відкрила меню
}
// стрілки, Home і End ходять по пунктах меню; Tab закриває його
pop.addEventListener('keydown', e => {
  const items = [...pop.querySelectorAll('button:not([disabled])')]; if (!items.length) return;
  const i = items.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); }
  else if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
  else if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  else if (e.key === 'Tab') closePop();
});
pop.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b && popPick) { const f = popPick; closePop(); f(b.dataset.v); } });
document.addEventListener('mousedown', e => { if (pop.classList.contains('on') && !pop.contains(e.target) && !(popAnchor && popAnchor.contains && popAnchor.contains(e.target))) closePop(); });
const mi = (v, ic, t, sub, k, cls = '') => `<button class="mi ${cls}" data-v="${v}" role="menuitem">${icon(ic, 16)}<span>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${k ? `<span class="k">${k}</span>` : ''}</button>`;
function fileMenu(el) {
  openPop(el, mi('new', 'plus', 'Новий мультфільм…', 'Розмір аркуша й назва') + mi('open', 'open', 'Відкрити файл…', 'Файл ' + FILE_EXT + ' з комп’ютера', 'Ctrl+O') + mi('save', 'save', 'Зберегти у файл', 'Кадри, шари та звук', 'Ctrl+S') +
    (innerWidth <= 640 ? mi('help', 'help', 'Як зробити мультфільм') + mi('theme', 'moon', 'Змінити тему') : ''), v => {
    if (v === 'help') helpDialog();
    if (v === 'theme') ACTS.theme();
    if (v === 'new') startDialog(); if (v === 'open') openFile(); if (v === 'save') saveFile();
  });
}
function frameMenu(i, at) {
  stop();
  goFrame(i);
  const f = P.frames[i];
  openPop({ getBoundingClientRect: () => at, contains: () => false }, mi('dup', 'dup', 'Дублювати кадр', '', 'D') + mi('empty', 'plus', 'Новий порожній після', '', 'N') +
    '<div class="msep"></div>' + [1, 2, 3, 4].map(n => mi('hold' + n, f.hold === n ? 'check' : 'clock', n === 1 ? 'Звичайна тривалість' : `Довше в ${n} рази`, '', '', f.hold === n ? 'on' : '')).join('') +
    '<div class="msep"></div>' + mi('left', 'prev', 'Посунути ліворуч') + mi('right', 'next', 'Посунути праворуч') + '<div class="msep"></div>' + mi('del', 'trash', 'Видалити кадр', '', '', 'danger'), v => {
    if (v === 'dup') addFrame(false);
    else if (v === 'empty') addFrame(true);
    else if (v.startsWith('hold')) struct(() => P.setHold(i, +v.slice(4)));
    else if (v === 'left' && i > 0) struct(() => { P.moveFrame(i, i - 1); S.fi = i - 1; });
    else if (v === 'right' && i < P.frames.length - 1) struct(() => { P.moveFrame(i, i + 1); S.fi = i + 1; });
    else if (v === 'del') delFrame(i);
  }, at);
}

function brushMenu(el) {
  openPop(el, `<div class="brush-list">${Object.entries(BRUSHES).map(([k, B]) => `<button class="mi brush-mi ${S.brush === k ? 'on' : ''}" data-v="${k}" role="menuitem"><canvas data-bs="${k}" width="240" height="64" aria-hidden="true"></canvas><span>${esc(B.t)}<small>${esc(B.desc)}</small></span></button>`).join('')}</div>`, v => { S.brush = v; saveUi(); renderProp(); stage.render(); });
  $$('[data-bs]', pop).forEach(cv => sampleStroke(cv, BRUSHES[cv.dataset.bs], S.color === '#ffffff' ? '#1d2236' : S.color, 22));
}
// Плавність: сила стабілізатора з живим прикладом
const STAB_PRESETS = [[0, 'Без'], [0.25, 'Трохи'], [0.5, 'Середньо'], [0.85, 'Сильно']];
function stabMenu(el) {
  openPop(el, `<div class="stab"><h4>Плавність лінії</h4>
    <canvas class="demo" width="576" height="192" aria-hidden="true"></canvas>
    <div class="legend"><span><i style="background:#c3c8d4"></i>рух руки</span><span><i style="background:#2337a8"></i>лінія пензля</span></div>
    <span class="seg" role="group">${STAB_PRESETS.map(([v, t]) => `<button data-stab="${v}">${t}</button>`).join('')}</span>
    <label class="rng"><input type="range" min="0" max="1" step="0.05" aria-label="Сила згладжування"><b></b></label>
    <label class="chk"><input type="checkbox" data-catch><span>Дотягувати кінець лінії туди, де відпустили кнопку</span></label>
    <p class="sm muted" style="margin:0">Пензель іде за курсором «на нитці»: чим сильніше, тим довша нитка й рівніша лінія, але вона трохи відстає від руки.</p></div>`, () => {});
  const box = $('.stab', pop), rng = $('input[type=range]', box), out = $('.rng b', box), cv = $('.demo', box), chk = $('[data-catch]', box);
  const sync = () => {
    rng.value = S.stabilizer; out.textContent = S.stabilizer > 0 ? Math.round(S.stabilizer * 100) + '%' : 'вимк.';
    chk.checked = S.stabCatch !== false;
    box.querySelectorAll('[data-stab]').forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.stab - S.stabilizer) < 0.01));
    drawStabDemo(cv, S.stabilizer, S.stabCatch !== false);
    const btn = $('.stab-btn'); if (btn) { btn.classList.toggle('on', S.stabilizer > 0); btn.querySelector('b').textContent = out.textContent; }
  };
  rng.addEventListener('input', () => { S.stabilizer = +rng.value; sync(); });
  chk.addEventListener('change', () => { S.stabCatch = chk.checked; sync(); });
  box.addEventListener('click', e => { const b = e.target.closest('[data-stab]'); if (b) { S.stabilizer = +b.dataset.stab; sync(); } });
  sync();
  popClose = () => { saveUi(); renderProp(); };
}
// приклад: тремтлива «рука» і та сама лінія після стабілізатора (той самий алгоритм, що й на полотні)
function drawStabDemo(cv, s, catchUp) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = W / 288;
  g.clearRect(0, 0, W, H);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  const raw = [];
  for (let i = 0; i <= 140; i++) { const t = i / 140; raw.push({ x: (14 + t * 260) * k, y: (48 + Math.sin(t * Math.PI * 2) * 22 + rnd() * 9) * k }); }
  const line = (pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q.x, q.y)); g.stroke(); };
  line(raw, '#c3c8d4', 2 * k);
  const R = stabRadius(s) * k * 0.6, lz = { ...raw[0] }, out = [{ ...lz }];
  for (const q of raw) { const d = Math.hypot(q.x - lz.x, q.y - lz.y); if (d > R) { const f = (d - R) / d; lz.x += (q.x - lz.x) * f; lz.y += (q.y - lz.y) * f; out.push({ ...lz }); } }
  if (catchUp && R > 0) out.push(raw[raw.length - 1]);
  line(out, '#2337a8', 3.5 * k);
}

// Свій колір: квадрат насиченості й яскравості, смуга відтінку, HEX
const hex2hsv = hex => { const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; };
const hsv2hex = (h, s, v) => { const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return '#' + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
function colorMenu(el) {
  let [h, sat, val] = hex2hsv(S.color);
  if (el.closest('.an-palette')) el = $('.an-color');
  openPop(el, `<div class="hsv"><div class="sv-wrap"><canvas class="sv" width="232" height="150" aria-label="Насиченість і яскравість"></canvas><i class="sv-dot"></i></div>
    <input type="range" class="hue" min="0" max="359" step="1" aria-label="Відтінок">
    <div class="row"><span class="hsv-prev"></span><input class="inp hex" maxlength="7" aria-label="Колір HEX" spellcheck="false"><button class="btn primary" data-v="ok">Готово</button></div></div>`, () => {});
  const cv = $('.sv', pop), dot = $('.sv-dot', pop), hue = $('.hue', pop), hex = $('.hex', pop), prev = $('.hsv-prev', pop), g = cv.getContext('2d');
  const paint = () => {
    g.fillStyle = hsv2hex(h, 1, 1); g.fillRect(0, 0, cv.width, cv.height);
    const wg = g.createLinearGradient(0, 0, cv.width, 0); wg.addColorStop(0, '#fff'); wg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = wg; g.fillRect(0, 0, cv.width, cv.height);
    const bg = g.createLinearGradient(0, 0, 0, cv.height); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, '#000'); g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
  };
  const sync = (fromHex) => {
    S.color = hsv2hex(h, sat, val);
    dot.style.left = sat * 100 + '%'; dot.style.top = (1 - val) * 100 + '%'; dot.style.background = S.color;
    prev.style.background = S.color; if (!fromHex) hex.value = S.color; hue.value = Math.round(h);
    const sw = $('.sw-custom'); if (sw) sw.style.background = PALETTE.includes(S.color) ? '' : S.color;
  };
  paint(); sync();
  const at = e => { const r = cv.getBoundingClientRect(); sat = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); val = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height)); sync(); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); at(e); cv.onpointermove = at; });
  cv.addEventListener('pointerup', () => { cv.onpointermove = null; });
  hue.addEventListener('input', () => { h = +hue.value; paint(); sync(); });
  hex.addEventListener('input', () => { const v = hex.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { [h, sat, val] = hex2hsv('#' + v.replace('#', '').toLowerCase()); paint(); sync(true); } });
  popClose = () => { saveUi(); if (!S.recent.includes(S.color)) S.recent = [S.color, ...S.recent].slice(0, 6); renderProp(); stage.render(); };
}

/* ═════════ файл ═════════ */
async function saveFile() {
  if (!P) return;
  stage.commitFloat();
  toast('Зберігаємо…', '');
  const blob = await packProject(P, { audio: audio.blob, ref: app.refBlob, refShow: S.refShow, refOpacity: S.refOpacity });
  const name = fileName(P) + FILE_EXT;
  download(blob, name);
  toast(`Збережено у файл ${name}`, 'good');
}
async function openFile() { const f = await pickFile(FILE_EXT + ',application/zip'); if (f) loadFile(f); }
async function loadFile(f) {
  toast('Відкриваємо…', '');
  const r = await unpackProject(f);
  if (!r.ok) { toast(r.error, 'bad', { ms: 5000 }); return; }
  const go = () => { begin(r.P, { audio: r.audio, ref: r.ref, refMeta: r.refMeta }); toast(`Відкрито «${r.P.title}»`, 'good'); };
  modal({ title: 'Відкрити мультфільм', html: `<table class="tbl"><tr><td>Назва</td><td><b>${esc(r.P.title)}</b></td></tr><tr><td>Кадрів</td><td><b>${r.P.frames.length}</b></td></tr><tr><td>Тривалість</td><td><b>${fmtTime(r.P.duration)}</b></td></tr>${r.savedAt ? `<tr><td>Збережено</td><td><b>${esc(new Date(r.savedAt).toLocaleString('uk-UA'))}</b></td></tr>` : ''}</table>
    ${r.edited ? '<p class="note bad">Файл змінювали вручну після збереження.</p>' : ''}
    ${hasWork() ? '<p class="muted">Поточний мультфільм у браузері буде замінено. Якщо він потрібен — спершу збережіть його у файл.</p>' : ''}
    <div class="row end"><button class="btn" data-close>Скасувати</button><button class="btn primary" data-go>Відкрити</button></div>`,
    onOpen: api => api.el.addEventListener('click', e => { if (e.target.closest('[data-go]')) { api.close(); go(); } }) });
}
const hasWork = () => P && (P.audio || app.refBlob || P.frames.length > 1 || P.layers.some(l => [...l.cells.values()].some(c => !c.empty)));

/* ═════════ експорт ═════════ */
function exportDialog() {
  if (!P) return;
  stop(); stage.commitFloat();
  const vt = videoType();
  const api = modal({ title: 'Експорт мультфільму', wide: false, html: `<div class="ex-list">
    <button class="ex" data-ex="gif">${icon('gif', 22)}<span><b>GIF-анімація</b><small>Відкривається будь-де: у месенджері, презентації, на сайті. Без звуку.</small></span></button>
    <button class="ex" data-ex="video" ${vt ? '' : 'disabled'}>${icon('film', 22)}<span><b>Відео ${vt ? vt.ext.toUpperCase() : ''}${audio.blob ? ' зі звуком' : ''}</b><small>${vt ? 'Для YouTube, соцмереж і відеоредактора. Записується стільки, скільки триває мультфільм.' : 'Цей браузер не вміє записувати відео.'}</small></span></button>
    <button class="ex" data-ex="png">${icon('image', 22)}<span><b>Кадр ${S.fi + 1} як PNG</b><small>Картинка поточного кадру.</small></span></button>
    <button class="ex" data-ex="zip">${icon('grid', 22)}<span><b>Усі кадри PNG (ZIP)</b><small>Окремі картинки — для монтажу деінде.</small></span></button>
    <button class="ex" data-ex="sprite">${icon('grid', 22)}<span><b>Спрайт-лист для гри</b><small>Усі кадри на одній картинці з прозорим тлом + опис для ігрового рушія.</small></span></button>
  </div>
  <div class="field" style="margin-top:12px"><span>Розмір GIF</span>${seg('gifScale', [[1, `Повний (${P.w}×${P.h})`], [0.5, 'Половина — легший файл']], S.gifScale ?? 1)}</div>
  <div class="bar" hidden><i></i></div><p class="muted" id="exState" style="margin:8px 0 0;font-size:12.5px"></p>` });
  const bar = api.el.querySelector('.bar'), fillBar = api.el.querySelector('.bar i'), state = api.el.querySelector('#exState');
  const prog = p => { bar.hidden = false; fillBar.style.width = Math.round(p * 100) + '%'; };
  api.el.addEventListener('click', async e => {
    const sg = e.target.closest('[data-set="gifScale"]'); if (sg) { S.gifScale = +sg.dataset.v; api.el.querySelectorAll('[data-set="gifScale"]').forEach(b => b.classList.toggle('on', b === sg)); return; }
    const b = e.target.closest('[data-ex]'); if (!b || api.el.dataset.busy) return;
    api.el.dataset.busy = 1; api.el.querySelectorAll('.ex').forEach(x => x.disabled = true);
    const base = fileName(P);
    try {
      if (b.dataset.ex === 'gif') { state.textContent = 'Складаємо GIF…'; const blob = await exportGif(stage, { scale: S.gifScale ?? 1, onProgress: prog }); download(blob, base + '.gif'); state.textContent = `Готово: ${base}.gif, ${(blob.size / 1024 / 1024).toFixed(1).replace('.', ',')} МБ`; }
      if (b.dataset.ex === 'video') { state.textContent = `Записуємо відео (${fmtTime(P.duration)})… Не закривайте вкладку.`; const r = await exportVideo(stage, audio.blob ? audio : null, { onProgress: prog }); download(r.blob, base + '.' + r.ext); state.textContent = `Готово: ${base}.${r.ext}`; }
      if (b.dataset.ex === 'png') { const blob = await exportPng(stage, S.fi); download(blob, `${base}_kadr-${S.fi + 1}.png`); prog(1); state.textContent = 'Готово'; }
      if (b.dataset.ex === 'zip') { state.textContent = 'Збираємо кадри…'; const blob = await exportPngZip(stage, prog); download(blob, base + '_kadry.zip'); state.textContent = 'Готово'; }
      if (b.dataset.ex === 'sprite') { state.textContent = 'Складаємо спрайт-лист…'; const r = await exportSprite(stage, { onProgress: prog }); const zip = await makeZip([{ name: 'sprite.png', data: r.png }, { name: 'sprite.json', data: JSON.stringify(r.json, null, 1) }]); download(new Blob([zip], { type: 'application/zip' }), base + '_sprite.zip'); state.textContent = `Готово: ${r.cols}×${r.rows} кадрів по ${r.fw}×${r.fh} px`; }
      toast('Експорт готовий', 'good');
    } catch (err) { state.textContent = 'Не вдалося: ' + (err.message || err); toast('Експорт не вдався', 'bad'); }
    delete api.el.dataset.busy; api.el.querySelectorAll('.ex').forEach(x => x.disabled = x.dataset.ex === 'video' && !vt);
    await stage.prepare(); stage.rebuild();
  });
}

/* ═════════ новий мультфільм і уроки ═════════ */
function startDialog(first = false) {
  const st = { size: 'wide', fps: 8, title: '' };
  const api = modal({ title: 'Новий мультфільм', cls: 'an-start', wide: true, html: `
    <p class="an-hint">Відкрийте готову сцену й натисніть «Грати» або намалюйте власну історію.</p>
    <div class="an-stories">${stories.map(([, , title], i) => `<button data-story="${i}"><span>${title}${icon('play', 15)}</span></button>`).join('')}</div>
    <div class="an-divider">Чистий аркуш</div>
    <div class="field"><div class="cards" aria-label="Розмір аркуша">${Object.entries(SIZES).map(([k, [w, h, t]]) => `<button class="card ${st.size === k ? 'on' : ''}" data-size="${k}"><span class="shape"><i style="width:${Math.round(w / 20)}px;height:${Math.round(h / 20)}px"></i></span><b>${t}</b><small>${w} × ${h}</small></button>`).join('')}</div></div>
    <div class="row" style="gap:12px;flex-wrap:wrap">
      <label class="field" style="flex:2;min-width:200px"><span>Назва</span><input class="inp" aria-label="Назва мультфільму" data-st="title" maxlength="60" placeholder="Мій мультфільм"></label>
    </div>
    <div class="row end" style="flex-wrap:wrap">${first ? `<button class="btn outline" data-open>${icon('open', 16)}Відкрити файл</button>` : ''}<button class="btn outline" data-lessons>${icon('lesson', 16)}Уроки</button><span class="grow"></span>${first ? '' : '<button class="btn" data-close>Скасувати</button>'}<button class="btn primary" data-go>Почати малювати</button></div>` });
  storyCards(api.el);
  api.el.addEventListener('input', e => { const k = e.target.dataset.st; if (k) st[k] = e.target.value; });
  api.el.addEventListener('click', async e => {
    const s = e.target.closest('[data-size]'); if (s) { st.size = s.dataset.size; api.el.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('on', b === s)); return; }
    if (e.target.closest('[data-open]')) { api.close(); openFile(); if (!P) startDialog(true); return; }
    if (e.target.closest('[data-lessons]')) { api.close(); lessonsDialog(first); return; }
    const story = e.target.closest('[data-story]');
    if (story || e.target.closest('[data-go]')) {
      if (!first && hasWork() && !(await confirmBox('Почати новий мультфільм?', 'Поточний буде замінено. Якщо він потрібен — спершу збережіть його у файл.', 'Почати новий', true))) return;
      if (story) {
        story.querySelector('span').textContent = 'Готуємо…';
        api.el.querySelector('.md-body').inert = true;
        try {
          const project = await makeStory(+story.dataset.story, newProject({}));
          if (!api.el.isConnected) return;
          api.close(); S.onion = false; begin(project); setTool('brush');
        } catch { api.el.querySelector('.md-body').inert = false; toast('Не вдалося відкрити сцену', 'bad'); }
        return;
      }
      api.close();
      const [w, h] = SIZES[st.size];
      begin(newProject({ w, h, fps: st.fps, title: st.title.trim() || 'Мій мультфільм' }));
      setTool('brush');
    }
  });
}
function lessonsDialog(first = false) {
  const api = modal({ title: 'Уроки анімації', wide: true, html: `<p class="muted" style="margin-top:0">У кожному уроці на кадрах уже стоять напрямні — обводьте їх, і побачите, як працює рух.</p>
    <div class="cards">${Object.entries(LESSONS).map(([k, L]) => `<button class="card" data-lesson="${k}"><b>${esc(L.title)}</b><small>${esc(L.goal)}</small><small>${L.frames} ${plural(L.frames, 'кадр', 'кадри', 'кадрів')}, ${L.level.toLowerCase()}</small></button>`).join('')}</div>
    <div class="row end">${first ? '<button class="btn" data-back>Назад</button>' : '<button class="btn" data-close>Закрити</button>'}</div>` });
  api.el.addEventListener('click', async e => {
    if (e.target.closest('[data-back]')) { api.close(); startDialog(true); return; }
    const b = e.target.closest('[data-lesson]'); if (!b) return;
    if (!first && hasWork() && !(await confirmBox('Почати урок?', 'Поточний мультфільм буде замінено. Якщо він потрібен — спершу збережіть його у файл.', 'Почати урок', true))) return;
    api.close();
    begin(newProject({ lesson: b.dataset.lesson }));
    S.guides = true; S.onion = true; setTool('brush'); renderAll();
  });
}
function helpDialog() {
  const k = s => s.split(' ').map(x => `<span class="kbd">${esc(x)}</span>`).join('');
  modal({ title: 'Як зробити мультфільм', wide: true, html: `<ol class="steps">
    <li>У «Бібліотеці» виберіть фон, потім героя. На вкладці «Мої спрайти» є ваші роботи зі Спрайт-редактора.</li>
    <li>Поставте на сцені точки 1 і 2. Виберіть рух і натисніть «Перегляд». Подобається? Натисніть «Оживити».</li>
    <li>Власного героя намалюйте на окремому шарі. Кнопка «Оживити» пересуває весь малюнок цього шару.</li>
    <li>Для руху по кадрах натисніть «Копія» й трохи змініть малюнок. Калька покаже сусідні кадри.</li>
    <li>Потягніть за смужки в куті кадру, щоб змінити порядок. Натисніть на них, щоб змінити тривалість або видалити кадр.</li>
    <li>Кнопка «Голос» відкриває запис. Збережіть відео зі звуком через «Експорт». Щоб продовжити роботу пізніше, виберіть «Файл → Зберегти у файл».</li></ol>
    <div class="kgrid">
      <div class="grp">Інструменти</div>
      <span>Пензель, гумка, заливка</span><span>${k('B E G')}</span>
      <span>Лінія, прямокутник, еліпс, ласо-заливка</span><span>${k('L R O A')}</span>
      <span>Виділення, піпетка, рука</span><span>${k('S I H')}</span>
      <span>Менший або більший пензель</span><span>${k('[ ]')}</span>
      <span>Узяти колір з малюнка, не міняючи інструмент</span><span>${k('Alt+клік')}</span>
      <span>Пряма лінія від кінця попередньої</span><span>${k('Shift+клік')}</span>
      <span>Вирівняти лінію чи коло: затримайте пензель у кінці</span><span>утримати</span>
      <div class="grp">Планшет і телефон</div>
      <span>Скасувати й повторити</span><span>дотик двома / трьома пальцями</span>
      <span>Масштаб і рух аркуша</span><span>два пальці</span>
      <span>Долоня, коли малюєте стилусом</span><span>не малює, лише рухає аркуш</span>
      <div class="grp">Кадри</div>
      <span>Попередній і наступний кадр</span><span>${k(', .')}</span>
      <span>Новий порожній кадр, копія кадру</span><span>${k('N D')}</span>
      <span>Грати або зупинити</span><span>${k('Пробіл')}</span>
      <span>Калька</span><span>${k('K')}</span>
      <div class="grp">Дії</div>
      <span>Скасувати, повторити</span><span>${k('Ctrl+Z Ctrl+Shift+Z')}</span>
      <span>Копіювати, вирізати, вставити виділене</span><span>${k('Ctrl+C Ctrl+X Ctrl+V')}</span>
      <span>Виділити весь шар</span><span>${k('Ctrl+A')}</span>
      <span>Зберегти у файл, відкрити</span><span>${k('Ctrl+S Ctrl+O')}</span>
      <span>Вписати в екран, 100%</span><span>${k('F 0')}</span>
      <span>Рухати аркуш</span><span>середня або права кнопка миші, два пальці</span>
    </div>` });
}

/* ═════════ звук ═════════ */
async function addAudio() {
  const f = await pickFile('audio/*'); if (!f) return;
  if (!(await audio.set(f))) { toast('Цей звуковий файл не вдалося прочитати', 'bad'); return; }
  P.audio = { name: f.name, type: f.type }; renderSide(); renderFilm(); touched();
  toast(`Звук «${f.name}» додано`, 'good');
}
function recAudio() {
  stop();
  $('#side').classList.remove('open');
  const project = P;
  let ctl, url, blob, buf, raf;
  const api = modal({ title: 'Озвучення мультфільму', cls: 'an-voice', html: `
    <canvas aria-label="Перегляд мультфільму" width="480" height="${Math.round(480*P.h/P.w)}"></canvas>
    <div class="row"><b id="recT">0,0 с</b><progress max="60" value="0"></progress></div>
    <p class="an-hint" role="status">Після натискання «Записати» почніть говорити. Мультфільм триває ${fmtTime(P.duration)}. Можна записати до 60 с.</p>
    <audio controls hidden></audio>
    ${audio.blob ? '<p class="muted">Попередню доріжку буде замінено лише після додавання запису.</p>' : ''}
    <div class="an-footer"><button class="btn outline" data-start>${icon('mic', 16)}Записати</button>
    <button class="btn primary" data-stop hidden>Зупинити</button>
    <button class="btn primary" data-add hidden>Додати голос</button>
    <button class="btn" data-music>${icon('music', 16)}З файлу</button></div>`,
    onClose() {
      ctl?.stop(); cancelAnimationFrame(raf);
      player.pause(); if (url) URL.revokeObjectURL(url);
    },
  });
  const q = s => $(s, api.el), player = q('audio'), start = q('[data-start]'), end = q('[data-stop]'), add = q('[data-add]');
  const cv = q('canvas'), g = cv.getContext('2d'), hint = q('.an-hint');
  const alive = () => api.el.isConnected && P === project;
  function tick(sec) {
    q('#recT').textContent = fmtTime(sec);
    q('progress').value = sec;
    const frame = P.frames[P.frameAt(sec * P.fps)];
    const image = thumbs.get(frame.id);
    if (image) g.drawImage(image, 0, 0, cv.width, cv.height);
  }
  stage.composeFrame(0, cv, { withBg: true }); tick(0);
  player.onplay = () => {
    const next = () => { if (alive() && !player.paused) { tick(player.currentTime); raf = requestAnimationFrame(next); } };
    next();
  };
  player.onpause = () => cancelAnimationFrame(raf);
  q('[data-music]').onclick = () => { api.close(); addAudio(); };
  end.onclick = () => ctl?.stop();
  start.onclick = async () => {
    player.pause(); start.disabled = true;
    hint.textContent = 'Дозвольте доступ до мікрофона у браузері.';
    try {
      ctl = await recordMic(60, tick);
      if (!alive()) { ctl.stop(); await ctl.result; return; }
      player.hidden = add.hidden = start.hidden = q('[data-music]').hidden = true;
      end.hidden = false; end.focus();
      hint.textContent = 'Триває запис. Натисніть «Зупинити», коли закінчите.';
      const take = await ctl.result;
      if (!alive()) return;
      hint.textContent = 'Готуємо запис…';
      const decoded = await audio.ac.decodeAudioData(await take.arrayBuffer());
      if (!alive()) return;
      blob = take; buf = decoded;
      if (url) URL.revokeObjectURL(url);
      player.src = url = URL.createObjectURL(blob);
      hint.textContent = buf.duration > P.duration + 0.1 ? 'Запис довший за мультфільм. У відео буде чути перші ' + fmtTime(P.duration) + '.' : 'Послухайте запис. Його можна записати ще раз або додати до відео.';
    } catch {
      hint.textContent = 'Не вдалося записати голос. Перевірте дозвіл на мікрофон або відкрийте аудіофайл.';
    } finally {
      end.hidden = true; start.disabled = false; start.hidden = false;
      player.hidden = add.hidden = !blob; q('[data-music]').hidden = !!blob;
      if (blob) start.textContent = 'Ще раз';
    }
  };
  add.onclick = () => {
    if (!alive() || !buf) return;
    audio.replace(blob, buf);
    P.audio = { name: 'Мій голос', type: blob.type };
    api.close(); renderSide(); renderFilm(); touched();
    toast('Голос додано до мультфільму', 'good');
  };
}


/* ═════════ інструменти й налаштування ═════════ */
function setTool(t) {
  if (t !== 'select') stage.commitFloat();
  if (t === S.tool) return;
  // свій розмір у пензля, гумки й фігур
  const grp = x => x === 'eraser' ? 'eraser' : ['line', 'rect', 'ellipse'].includes(x) ? 'shape' : x === 'brush' ? 'brush' : null;
  const g0 = grp(S.tool), g1 = grp(t);
  S.sizes = S.sizes || { brush: 6, eraser: 24, shape: 6 };
  if (g0) S.sizes[g0] = S.size;
  if (g1) S.size = S.sizes[g1];
  S.tool = t;
  saveUi(); renderRail(); renderProp(); stage.cursor(); stage.render();
}
const creative = studio({ getProject: () => P, S, stage, stop, struct, stale, thumbs });
const ACTS = {
  ...creative, voice: recAudio,
  quickPalette: el => openPop(el, '<div class="an-palette">' + colors() + '</div>', () => {}),
  undo, redo, fileMenu: el => fileMenu(el), brushPick: el => brushMenu(el), stabPick: el => stabMenu(el), colorPick: el => colorMenu(el), lessons: () => lessonsDialog(), help: helpDialog, export: exportDialog,
  theme: () => { const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = d; try { localStorage.setItem('edvault-theme', d); } catch { /* */ } renderTop(); },
  side: () => $('#side').classList.toggle('open'),
  zoomIn: () => stage.zoomAt(1.25), zoomOut: () => stage.zoomAt(0.8), fit: () => stage.fit(),
  play: togglePlay, first: () => goFrame(0), last: () => goFrame(P.frames.length - 1), prev: () => goFrame(S.fi - 1), next: () => goFrame(S.fi + 1),
  addFrame: () => addFrame(true), dupFrame: () => addFrame(false),
  layerAdd: () => struct(() => { const l = P.addLayer(null, S.li + 1); if (!l) { toast('Найбільше 8 шарів', 'bad'); return false; } S.li += 1; }),
  layerDup: () => struct(() => { const l = P.duplicateLayer(S.li); if (!l) { toast('Найбільше 8 шарів', 'bad'); return false; } S.li += 1; P.frames.forEach(f => stale.add(f.id)); }),
  layerDel: async () => { if (P.layers.length <= 1) { toast('Останній шар видалити не можна', 'bad'); return; } if (await confirmBox(`Видалити шар «${P.layers[S.li].name}»?`, 'Зникне малюнок цього шару на всіх кадрах. Можна скасувати через Ctrl+Z.', 'Видалити', true)) struct(() => { P.deleteLayer(S.li); S.li = Math.max(0, S.li - 1); P.frames.forEach(f => stale.add(f.id)); }); },
  layerUp: () => S.li < P.layers.length - 1 && struct(() => { P.moveLayer(S.li, S.li + 1); S.li += 1; P.frames.forEach(f => stale.add(f.id)); }),
  layerDown: () => S.li > 0 && struct(() => { P.moveLayer(S.li, S.li - 1); S.li -= 1; P.frames.forEach(f => stale.add(f.id)); }),
  layerRename: () => renameLayer(S.li),
  refAdd: async () => { const f = await pickFile('image/*'); if (!f) return; await setRef(f); S.refShow = true; renderSide(); touched(); toast('Зразок додано під малюнок. У мультфільм він не потрапить', 'good'); },
  refDel: () => { setRef(null); touched(); },
  audioAdd: addAudio, audioRec: recAudio,
  audioDel: () => { audio.set(null); P.audio = null; renderSide(); renderFilm(); touched(); },
  lessonMin: () => { const c = $('#lessonCard'); c.classList.toggle('mini'); c.dataset.user = 1; renderLesson(); },
  lessonEnd: () => { P.lesson = null; app.guides = null; renderLesson(); renderTransport(); stage.render(); touched(); },
};
function renameLayer(i) {
  const l = P.layers[i];
  modal({ title: 'Назва шару', html: `<label class="field"><span>Назва</span><input class="inp" id="ln" value="${esc(l.name)}" maxlength="30" autofocus></label><div class="row end"><button class="btn" data-close>Скасувати</button><button class="btn primary" data-ok>Зберегти</button></div>`,
    onOpen: api => {
      const ok = () => { const v = api.el.querySelector('#ln').value.trim(); if (v) struct(() => { l.name = v; }); api.close(); };
      api.el.addEventListener('click', e => { if (e.target.closest('[data-ok]')) ok(); });
      api.el.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    } });
}

/* ═════════ події ═════════ */
document.addEventListener('click', e => {
  const side = $('#side');
  if (side.classList.contains('open') && !side.contains(e.target) && !e.target.closest('[data-act="side"], .md-wrap, .pop')) side.classList.remove('open');
  const a = e.target.closest('[data-act]'); if (a && !a.disabled) { ACTS[a.dataset.act]?.(a); return; }
  const t = e.target.closest('[data-tool]'); if (t) { setTool(t.dataset.tool); return; }
  const sw = e.target.closest('[data-color]'); if (sw) { if (sw.closest('.an-palette')) closePop(); S.color = sw.dataset.color; saveUi(); renderProp(); return; }
  const st = e.target.closest('[data-set]');
  if (st && !st.closest('.md')) {
    const k = st.dataset.set, raw = st.dataset.v, v = raw === 'true' ? true : raw === 'false' ? false : isNaN(+raw) ? raw : +raw;
    S[k] = v; saveUi();
    if (k === 'onionN' || k === 'onionScope') { stage.rebuild(); stage.prepare(); renderSide(); } else renderProp();
    return;
  }
  const tg = e.target.closest('[data-toggle]');
  if (tg) {
    const k = tg.dataset.toggle; S[k] = k === 'stabilizer' ? (S[k] > 0 ? 0 : 0.4) : !S[k]; saveUi();
    if (k === 'onion' || k === 'guides' || k === 'refShow') { stage.rebuild(); stage.prepare(); }
    renderProp(); renderTransport(); if (k === 'onion' || k === 'refShow') renderSide(); stage.render();
    return;
  }
  const fl = e.target.closest('[data-float]');
  if (fl) {
    const k = fl.dataset.float;
    if (k === 'flip' && stage.float) { stage.float.flip = !stage.float.flip; stage.render(); }
    if (k === 'flipV' && stage.float) { stage.float.flipV = !stage.float.flipV; stage.render(); }
    if (k === 'rot90' && stage.float) { stage.float.angle = ((stage.float.angle || 0) + Math.PI / 2) % (Math.PI * 2); stage.render(); }
    if (k === 'copy') { clip = stage.floatCanvas(); toast('Скопійовано. Перейдіть на інший кадр і натисніть Ctrl+V', 'good'); }
    if (k === 'del') stage.deleteFloat();
    if (k === 'done') stage.commitFloat();
    renderProp();
    return;
  }
  const bg = e.target.closest('[data-bg]'); if (bg) { struct(() => { P.bg = bg.dataset.bg; P.frames.forEach(f => stale.add(f.id)); }); return; }
  const lv = e.target.closest('[data-lvis]'); if (lv) { const i = +lv.dataset.lvis; struct(() => { P.layers[i].visible = !P.layers[i].visible; P.frames.forEach(f => stale.add(f.id)); }); return; }
  const lk = e.target.closest('[data-llock]'); if (lk) { const i = +lk.dataset.llock; struct(() => { P.layers[i].locked = !P.layers[i].locked; if (!P.layers[i].locked) delete P.layers[i].backdrop; }); return; }
  const lr = e.target.closest('[data-layer]'); if (lr) { selectLayer(+lr.dataset.layer); return; }
});
document.addEventListener('dblclick', e => { const n = e.target.closest('[data-lname]'); if (n) renameLayer(+n.dataset.lname); });
document.addEventListener('input', e => {
  const r = e.target.dataset.range;
  if (r) {
    const v = +e.target.value, out = e.target.parentElement.querySelector(`[data-out="${r}"]`);
    if (r === 'layerOpacity') { e.target.dataset.prev ??= P.layers[S.li].opacity; P.layers[S.li].opacity = v; stage.rebuild(); if (out) out.textContent = Math.round(v * 100) + '%'; return; }
    S[r] = v; if (out) out.textContent = ['opacity', 'onionAlpha', 'refOpacity'].includes(r) ? Math.round(v * 100) + '%' : v;
    if (r === 'size') stage.flashSize();
    if (r === 'onionAlpha') { stage.buildOnion(); stage.render(); }
    if (r === 'refOpacity') stage.render();
    return;
  }
  if (e.target.matches('[data-bgcustom]')) { e.target.dataset.prev ??= P.bg; P.bg = e.target.value; stage.render(); return; }
  const m = e.target.dataset.meta; if (m) { P[m] = e.target.value; touched(); }
});
document.addEventListener('change', e => {
  if (e.target.dataset.range === 'layerOpacity') { const v = +e.target.value; const L = P.layers[S.li]; L.opacity = +(e.target.dataset.prev ?? L.opacity); struct(() => { L.opacity = v; P.frames.forEach(f => stale.add(f.id)); }); return; }
  if (e.target.dataset.range) { saveUi(); return; }
  if (e.target.matches('[data-bgcustom]')) { const v = e.target.value; P.bg = e.target.dataset.prev || P.bg; struct(() => { P.bg = v; P.frames.forEach(f => stale.add(f.id)); }); }
  if (e.target.matches('[data-fps]')) { const v = +e.target.value; struct(() => { P.fps = v; }); }
});
$('#title').addEventListener('input', e => { if (P) { P.title = e.target.value; touched(); } });
$('#title').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });

/* плівка: клік, перетягування, меню кадру */
let fdrag = null;
function endDrag() {
  if (!fdrag) return;
  const d = fdrag;
  fdrag = null;
  clearTimeout(d.timer);
  cancelAnimationFrame(d.raf);
  d.el.classList.remove('drag');
  d.over?.classList.remove('over-l', 'over-r');
  if (d.el.hasPointerCapture(d.id)) d.el.releasePointerCapture(d.id);
  return d;
}
function placeDrag() {
  const d = fdrag;
  if (!d?.moved) return;
  const film = $('#film'), r = film.getBoundingClientRect();
  const left = r.left + $('.tl-names', film).offsetWidth;
  const x = Math.max(left + 10, Math.min(d.x, r.right - 10));
  const y = d.el.getBoundingClientRect().top + 28;
  d.over?.classList.remove('over-l', 'over-r');
  d.to = null;
  d.over = document.elementFromPoint(x, y)?.closest('.fr');
  if (d.over && d.over !== d.el && d.y >= r.top - 30 && d.y <= r.bottom + 30) {
    const box = d.over.getBoundingClientRect();
    const after = x > box.left + box.width / 2;
    d.over.classList.add(after ? 'over-r' : 'over-l');
    d.to = +d.over.dataset.frame + Number(after);
  }
  const step = x < left + 30 ? -9 : x > r.right - 30 ? 9 : 0;
  if (step && d.y >= r.top && d.y <= r.bottom) {
    const old = film.scrollLeft;
    film.scrollLeft += step;
    if (film.scrollLeft !== old) d.raf = requestAnimationFrame(placeDrag);
  }
}
$('#film').addEventListener('pointerdown', e => {
  const fr = e.target.closest('.fr');
  if (!fr || e.button !== 0 || fdrag) return;
  stop();
  fr.setPointerCapture(e.pointerId);
  const i = +fr.dataset.frame;
  fdrag = { i, start: e.clientX, el: fr, grip: !!e.target.closest('.grip'), id: e.pointerId, canMove: e.pointerType !== 'touch' || !!e.target.closest('.grip') };
  fdrag.timer = setTimeout(() => {
    if (fdrag && !fdrag.moved) { endDrag(); frameMenu(i, fr.getBoundingClientRect()); }
  }, 600);
});
$('#film').addEventListener('pointermove', e => {
  const d = fdrag; if (!d || d.id !== e.pointerId) return;
  if (!d.moved && Math.abs(e.clientX - d.start) > 6) {
    clearTimeout(d.timer);
    if (!d.canMove) { endDrag(); return; }
    d.moved = true; d.el.classList.add('drag');
  }
  if (!d.moved) return;
  d.x = e.clientX; d.y = e.clientY;
  cancelAnimationFrame(d.raf); placeDrag();
});
$('#film').addEventListener('pointerup', e => {
  if (e.pointerId !== fdrag?.id) return;
  const d = endDrag();
  if (!d.moved) {
    if (d.grip) frameMenu(d.i, d.el.getBoundingClientRect());
    else goFrame(d.i);
    return;
  }
  if (d.to == null) return;
  const to = d.to > d.i ? d.to - 1 : d.to;
  if (to !== d.i) struct(() => { P.moveFrame(d.i, to); S.fi = to; });
});
for (const event of ['pointercancel','lostpointercapture']) {
  $('#film').addEventListener(event, e => { if (e.pointerId === fdrag?.id) endDrag(); });
}
$('#film').addEventListener('contextmenu', e => {
  const fr = e.target.closest('.fr'); if (!fr) return;
  e.preventDefault(); endDrag();
  frameMenu(+fr.dataset.frame, { left: e.clientX, top: e.clientY, bottom: e.clientY });
});

// розгорнуті розділи бокової панелі лишаються розгорнутими після перемальовування
$('#side').addEventListener('toggle', e => { const d = e.target.closest('[data-sec]'); if (d) { if (d.open) openSecs.add(d.dataset.sec); else openSecs.delete(d.dataset.sec); } }, true);
$('#film').addEventListener('click', e => {
  const c = e.target.closest('[data-cell]'); if (!c) return;
  const [li, fi] = c.dataset.cell.split(':').map(Number);
  if (S.playing) stop();
  if (li !== S.li) selectLayer(li);
  goFrame(fi);
});
$('#film').addEventListener('keydown', e => { const fr = e.target.closest('.fr'); if (fr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); goFrame(+fr.dataset.frame); } });

/* клавіатура */
let clip = null;
const KEYS = { KeyB: 'brush', KeyE: 'eraser', KeyG: 'fill', KeyL: 'line', KeyR: 'rect', KeyO: 'ellipse', KeyA: 'lasso', KeyS: 'select', KeyI: 'picker', KeyH: 'hand' };
document.addEventListener('keydown', e => {
  if (!P || document.querySelector('.md-wrap')) return;
  if (e.target.closest('input, textarea, select')) return;
  const mod = e.ctrlKey || e.metaKey, c = e.code;
  if (e.key === 'Escape') { if (S.playing || preparing) { stop(); return; } if (pop.classList.contains('on')) { closePop(); return; } if (stage.float) { stage.commitFloat(); renderProp(); return; } if (stage.op) stage.cancel(); return; }
  if (mod) {
    if (c === 'KeyZ') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (c === 'KeyY') { e.preventDefault(); redo(); return; }
    if (c === 'KeyS') { e.preventDefault(); saveFile(); return; }
    if (c === 'KeyO') { e.preventDefault(); openFile(); return; }
    if (c === 'KeyC' && stage.float) { e.preventDefault(); clip = stage.floatCanvas(); toast('Скопійовано. Перейдіть на інший кадр і натисніть Ctrl+V', 'good'); return; }
    if (c === 'KeyX' && stage.float) { e.preventDefault(); clip = stage.floatCanvas(); stage.deleteFloat(); renderProp(); return; }
    if (c === 'KeyV' && clip) { e.preventDefault(); stage.pasteFloat(clip, null); renderRail(); renderProp(); return; }
    if (c === 'KeyA') { e.preventDefault(); setTool('select'); stage.lift({ x: 0, y: 0, w: P.w, h: P.h }).then(renderProp); return; }
    return;
  }
  // Пробіл на кнопці, кадрі чи заголовку розділу працює як звичайне натискання, а не запускає перегляд
  if (c === 'Space' && e.target.closest && e.target.closest('button, [role="button"], summary, a, [role="menuitem"]')) return;
  if (c === 'Space') { e.preventDefault(); togglePlay(); return; }
  if (stage.float && e.key.startsWith('Arrow')) { e.preventDefault(); const d = e.shiftKey ? 10 : 1; stage.nudge(e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && stage.float) { e.preventDefault(); stage.deleteFloat(); renderProp(); return; }
  if (e.key === ',' || e.key === 'ArrowLeft') { e.preventDefault(); goFrame(S.fi - 1); return; }
  if (e.key === '.' || e.key === 'ArrowRight') { e.preventDefault(); goFrame(S.fi + 1); return; }
  if (e.key === 'Home') { goFrame(0); return; }
  if (e.key === 'End') { goFrame(P.frames.length - 1); return; }
  if (e.key === '[') { S.size = Math.max(1, Math.round(S.size / 1.25)); renderProp(); stage.flashSize(); return; }
  if (e.key === ']') { S.size = Math.min(120, Math.round(S.size * 1.25) + 1); renderProp(); stage.flashSize(); return; }
  if (c === 'KeyN') { addFrame(true); return; }
  if (c === 'KeyD') { addFrame(false); return; }
  if (c === 'KeyK') { S.onion = !S.onion; saveUi(); stage.rebuild(); stage.prepare(); renderTransport(); renderSide(); return; }
  if (c === 'KeyF') { stage.fit(); return; }
  if (c === 'Digit0') { stage.view.z = 1; stage.zoomAt(1); stage.fit(); stage.zoomAt(1 / stage.view.z); return; }
  if (KEYS[c]) setTool(KEYS[c]);
});
addEventListener('resize', () => { stage.resize(); });
$('#view').addEventListener('pointerdown', () => $('#side').classList.remove('open'));
new ResizeObserver(() => { stage.resize(); if (P) { stage.inset = null; renderLesson(); } }).observe($('#stageWrap'));
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
addEventListener('pagehide', saveNow);
// перетягнути файл проєкту чи картинку на сторінку
document.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
document.addEventListener('drop', async e => {
  const f = e.dataTransfer?.files?.[0]; if (!f) return; e.preventDefault();
  if (/\.edanim$|zip/i.test(f.name + f.type)) loadFile(f);
  else if (f.type.startsWith('image/')) {
    // картинка — вставити на поточний шар як виділення
    const bmp = await createImageBitmap(f), k = Math.min(1, P.w * 0.8 / bmp.width, P.h * 0.8 / bmp.height);
    const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    stage.pasteFloat(cv, null); renderRail(); renderProp(); toast('Картинку вставлено: перемістіть і натисніть «Готово»', 'good');
  } else if (f.type.startsWith('audio/')) { if (await audio.set(f)) { P.audio = { name: f.name, type: f.type }; renderSide(); renderFilm(); touched(); toast(`Звук «${f.name}» додано`, 'good'); } }
});
document.addEventListener('paste', async e => {
  if (!P || e.target.closest('input, textarea')) return;
  const it = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/')); if (!it) return;
  e.preventDefault();
  const bmp = await createImageBitmap(it.getAsFile()), k = Math.min(1, P.w * 0.8 / bmp.width, P.h * 0.8 / bmp.height);
  const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k); cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  stage.pasteFloat(cv, null); renderRail(); renderProp();
});

/* ═════════ старт ═════════ */
(async () => {
  fillIcons(); tips(); renderRail(); renderProp();
  if (document.fonts) document.fonts.ready.then(() => stage.render());
  const r = await restore();
  if (r) { begin(r.P, { audio: r.audio, ref: r.ref, ui: r.ui }); toast('Мультфільм відновлено з цього браузера', 'good', { action: 'Новий', onAction: () => startDialog() }); }
  else { begin(newProject({})); startDialog(true); }
})();
export { begin, newProject, clearAutosave, Cell };
