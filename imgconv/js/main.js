// Конвертер зображень · Edvault — сторінка: файли, налаштування, черга, результати.
import { FORMATS, targetFormat, computeSize, orient, outName, uniqueNames, fmtBytes, fmtDelta, zipBlob, svgSize, minifySvg, normSettings, DEFAULTS, pngColors, changesPixels } from './core.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ═════════ Іконки ═════════ */
const P = {
  undo: '<path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12H9"/>',
  reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  adjust: '<path d="M3 6h5m4 0h9M3 17h9m4 0h5"/><circle cx="10" cy="6" r="2"/><circle cx="14" cy="17" r="2"/>',
  expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4"/>',
  convert: '<path d="M4 9h13l-4-4"/><path d="M20 15H7l4 4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  split: '<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  zoom: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/><path d="M11 8v6M8 11h6"/>',
  rotl: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  rotr: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  fliph: '<path d="M12 3v18"/><path d="m16 7 4 5-4 5z"/><path d="m8 7-4 5 4 5z"/>',
  flipv: '<path d="M3 12h18"/><path d="m7 8 5-4 5 4z"/><path d="m7 16 5 4 5-4z"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  gem: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
};
const icon = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
const fillIcons = (root = document) => root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); el.removeAttribute('data-icon'); });

/* ═════════ Повідомлення ═════════ */
function toast(msg, kind = '') {
  const t = $('toast'); t.textContent = msg; t.className = 'toast on ' + kind;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.className = 'toast'; }, kind === 'err' ? 4500 : 2200);
}

/* ═════════ Тема ═════════ */
function syncTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('themeBtn').innerHTML = icon(dark ? 'sun' : 'moon');
  const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = dark ? '#1e1e1e' : '#f5f6fb';
}
$('themeBtn').onclick = () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('edvault-theme', next); } catch (e) { /* приватний режим */ }
  syncTheme();
};

/* ═════════ Налаштування ═════════ */
const KEY = 'edvault-imgconv';
let S = normSettings((() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } })());
if (typeof CompressionStream === 'undefined') S.png8 = false;
const past = [], future = [];
let latest = JSON.stringify(S), editKey = '', lastChange = 0, storageWarned = false;
function saveSettings(key = '') {
  const value = JSON.stringify(S);
  if (latest === value) return;
  if (key !== 'history') {
    if (!key || editKey !== key || Date.now() - lastChange > 750) past.push(latest);
    if (past.length > 50) past.shift();
    future.length = 0;
  }
  latest = value; editKey = key; lastChange = Date.now();
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  try { localStorage.setItem(KEY, value); storageWarned = false; }
  catch {
    if (!storageWarned) toast('Налаштування діятимуть лише до закриття сторінки.', 'err');
    storageWarned = true;
  }
}
function travel(from, to) {
  if (!from.length) return;
  to.push(latest);
  S = JSON.parse(from.pop());
  saveSettings('history'); renderSettings(); schedule();
}
$('undo').onclick = () => travel(past, future);
$('redo').onclick = () => travel(future, past);

const PRESETS = [
  { id: 'mail', name: 'Для пошти', icon: 'mail', s: { format: 'jpeg', quality: 78, target: { on: false }, resize: { mode: 'fit', w: 1600, h: 1600 } } },
  { id: 'web', name: 'Для сайту', icon: 'globe', s: { format: 'webp', quality: 80, target: { on: false }, resize: { mode: 'fit', w: 1920, h: 0 } } },
  { id: 'avatar', name: 'Аватар', icon: 'user', s: { format: 'jpeg', quality: 85, target: { on: false }, resize: { mode: 'exact', w: 512, h: 512, x: 50, y: 50 } } },
  { id: 'favicon', name: 'Іконка сайту', icon: 'star', s: { format: 'ico', resize: { mode: 'none' } } },
  { id: 'lossless', name: 'Без втрат', icon: 'gem', s: { format: 'png', png8: false, target: { on: false }, resize: { mode: 'none' } } },
];
function presetOn(p) {
  const s = p.s;
  if (s.resize.mode === 'exact' && (S.resize.x !== 50 || S.resize.y !== 50)) return false;
  if (s.format !== S.format) return false;
  if (s.quality != null && S.format !== 'png' && S.format !== 'ico' && s.quality !== S.quality) return false;
  if (s.png8 != null && s.png8 !== S.png8) return false;
  if (s.target && s.target.on === false && S.target.on && S.format !== 'ico') return false;
  if (s.resize.mode !== S.resize.mode) return false;
  if (s.resize.mode === 'fit' || s.resize.mode === 'exact') return (+s.resize.w || 0) === (+S.resize.w || 0) && (+s.resize.h || 0) === (+S.resize.h || 0);
  return true;
}
function applyPreset(p) {
  const s = p.s;
  if (CAPS[s.format] === false) return toast('Браузер не підтримує запис у цьому форматі.', 'err');
  S = normSettings(Object.assign({}, S, s, { target: Object.assign({}, S.target, s.target || {}), resize: Object.assign({}, S.resize, s.resize || {}) }));
  changed();
}

/* ═════════ Можливості браузера ═════════ */
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let seq = 0;
const pending = new Map();
worker.onmessage = e => { const p = pending.get(e.data.id); if (!p) return; pending.delete(e.data.id); e.data.ok ? p.resolve(e.data.result) : p.reject(new Error(e.data.error)); };
let workerFailed = false;
worker.onerror = () => { workerFailed = true; for (const p of pending.values()) p.reject(new Error('Помилка фонової обробки')); pending.clear(); };
const call = (type, data = {}, transfer = []) => new Promise((resolve, reject) => {
  if (workerFailed) return reject(new Error('Оновіть сторінку, щоб відновити фонову обробку.'));
  const id = ++seq;
  pending.set(id, { resolve, reject });
  try { worker.postMessage({ id, type, ...data }, transfer); }
  catch (err) { pending.delete(id); reject(err); }
});
let CAPS = { jpeg: true, png: true, webp: true, avif: false };
const capsReady = call('caps').then(c => { CAPS = c; renderSettings(); }).catch(() => { /* лишаємо базові */ });

/* ═════════ Панель налаштувань ═════════ */
const FMT_KEYS = ['same', 'jpeg', 'png', 'webp', 'avif', 'ico'];
const FMT_SUB = { same: 'стиснути', jpeg: 'фото', png: 'прозорість', webp: 'для сайту', avif: 'стиснення', ico: 'іконка' };
const FMT_HINT = {
  same: 'Збережемо формат, якщо це можливо. Для GIF, HEIC і BMP створимо статичний PNG.',
  jpeg: 'Для фото. Прозорі ділянки отримають колір тла з додаткових налаштувань.',
  png: 'Для скриншотів і логотипів із прозорістю. Для точних кольорів вимкніть стиснення палітри.',
  webp: 'Для сайтів. Підтримує прозорість і регулювання якості.',
  avif: 'Для компактних фото. Обробка може тривати довше.',
  ico: 'Квадратна іконка для вкладки браузера. Містить доступні розміри до 256 px.',
};
const presetDetails = {mail:'JPG · до 1600 px', web:'WebP · до 1920 px', avatar:'JPG · 512×512', favicon:'ICO · до 256 px', lossless:'PNG · усі кольори'};
const RS_MODES = [['none', 'Без змін'], ['percent', 'У %'], ['fit', 'Вписати'], ['exact', 'Обрізати']];
const FIT_SIZES = [[3840, 0, '4K'], [1920, 0, '1920'], [1280, 0, '1280'], [800, 0, '800'], [0, 1080, 'висота 1080']];
const EXACT_SIZES = [[1080, 1080, '1080×1080'], [512, 512, '512×512'], [1280, 720, '1280×720'], [1920, 1080, '1920×1080'], [1200, 630, '1200×630']];
const BG_COLORS = ['#ffffff', '#000000', '#f0f2f5'];

function renderSettings() {
  const focused = document.activeElement;
  const focusKey = ['fmt','rs','preset','pct','wh','bg','anchor'].find(key => focused?.dataset[key] !== undefined);
  $('fastPreset').innerHTML = '<option value="">Швидкі налаштування</option>' +
    PRESETS.map(p => '<option value="' + p.id + '" ' + (CAPS[p.s.format] === false ? 'disabled' : '') + '>' + p.name + ' · ' + presetDetails[p.id] + '</option>').join('');
  $('fastPreset').value = PRESETS.find(presetOn)?.id || '';
  $('presets').innerHTML = PRESETS.map(p => `<button class="preset${presetOn(p) ? ' on' : ''}" data-preset="${p.id}" aria-pressed="${presetOn(p)}">${icon(p.icon)}<span>${p.name}<small>${presetDetails[p.id]}</small></span></button>`).join('');
  $('fmt').innerHTML = FMT_KEYS.map(k => {
    const off = CAPS[k] === false;
    return `<button data-fmt="${k}" aria-pressed="${S.format === k}" class="${S.format === k ? 'on' : ''}" ${off ? 'disabled title="Браузер не підтримує запис у цьому форматі"' : ''}>${FORMATS[k].label}<small>${FMT_SUB[k]}</small></button>`;
  }).join('');
  $('fmtHint').textContent = FMT_HINT[S.format] || '';
  // якість
  const lossy = S.format === 'same' || FORMATS[S.format].lossy;
  const pngLike = S.format === 'png' || S.format === 'same';
  $('qualSec').hidden = S.format === 'ico';
  $('quality').value = S.quality;
  $('quality').disabled = S.target.on;
  $('qVal').textContent = S.target.on && (lossy || S.png8) ? 'авто' : S.format === 'png' ? (S.png8 ? pngColors(S.quality) + ' кольорів' : 'без втрат') : S.quality + '%';
  $('png8Wrap').hidden = !pngLike || typeof CompressionStream === 'undefined';
  $('png8').checked = S.png8;
  $('quality').hidden = $('quality').nextElementSibling.hidden = S.format === 'png' && !S.png8;
  $('targetOn').checked = S.target.on; $('targetKb').value = S.target.kb;
  $('targetOn').closest('.check').hidden = !(lossy || (S.format === 'png' && S.png8));
  // розмір
  $('rsMode').innerHTML = RS_MODES.map(([k, n]) => `<button data-rs="${k}" class="${S.resize.mode === k ? 'on' : ''}">${n}</button>`).join('');
  const r = S.resize;
  let body = '';
  if (r.mode === 'percent') body = `<div class="pct-row"><input type="range" id="rsPct" aria-label="Масштаб" min="5" max="200" step="5" value="${r.percent}"><span class="val">${r.percent}%</span></div>
    <div class="sizes">${[25, 50, 75].map(v => `<button data-pct="${v}" class="${+r.percent === v ? 'on' : ''}">${v}%</button>`).join('')}</div>`;
  else if (r.mode === 'fit' || r.mode === 'exact') {
    const list = r.mode === 'fit' ? FIT_SIZES : EXACT_SIZES;
    body = `<div class="dims"><div><label for="rsW">Ширина</label><input class="inp" id="rsW" type="number" max="16384" min="1" inputmode="numeric" placeholder="${r.mode === 'fit' ? 'будь-яка' : ''}" value="${+r.w || ''}"></div><span class="x">×</span><div><label for="rsH">Висота</label><input class="inp" id="rsH" type="number" max="16384" min="1" inputmode="numeric" placeholder="${r.mode === 'fit' ? 'будь-яка' : ''}" value="${+r.h || ''}"></div></div>
      <div class="sizes">${list.map(([w, h, n]) => `<button data-wh="${w}x${h}" class="${(+r.w || 0) === w && (+r.h || 0) === h ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="hint">${r.mode === 'fit' ? 'Пропорції зберігаються: зображення вміщується в рамку. Порожнє поле — без обмеження.' : 'Зайве за межами рамки обрізається. Малі фото можуть зберегтися в меншому розмірі.'}</p>`;
  }
  if (r.mode === 'exact') {
    const anchors = ['Зліва вгорі','Вгорі','Справа вгорі','Зліва','По центру','Справа','Зліва внизу','Внизу','Справа внизу'];
    body += '<div class="anchor-row"><div class="anchors">' + anchors.map((title, i) => {
      const active = r.x === i % 3 * 50 && r.y === Math.floor(i/3) * 50;
      return '<button data-anchor="' + i + '" title="' + title + '" aria-pressed="' + active + '"></button>';
    }).join('') + '</div><div><b>Залишити в кадрі</b><p class="hint">Виберіть, до якого краю змістити рамку обрізання.</p></div></div>';
  }
  $('rsBody').innerHTML = body;
  $('noUpWrap').hidden = r.mode === 'none';
  $('noUp').checked = r.noUpscale;
  // поворот
  $('rotVal').textContent = S.rotate + '°' + (S.flipH ? ' · дзеркало ↔' : '') + (S.flipV ? ' · дзеркало ↕' : '');
  $('flipH').classList.toggle('on', S.flipH); $('flipV').classList.toggle('on', S.flipV);
  // інше
  if (document.activeElement !== $('namePat')) $('namePat').value = S.name;
  $('tokens').innerHTML = [['{name}', 'назва'], ['{n}', 'номер'], ['{w}', 'ширина'], ['{h}', 'висота']].map(([t, n]) => `<button data-token="${t}" title="${n}">${t}</button>`).join('');
  const customBg = !BG_COLORS.includes(S.bg.toLowerCase());
  $('bgRow').innerHTML = BG_COLORS.map(c => `<button data-bg="${c}" class="${S.bg.toLowerCase() === c ? 'on' : ''}" style="background:${c}" title="${c}"></button>`).join('') +
    `<label class="${customBg ? 'on' : ''}" title="Свій колір"${customBg ? ` style="background:${S.bg}"` : ''}><input type="color" id="bgCustom" aria-label="Свій колір тла" value="${S.bg}"></label>`;
  $('keepSmaller').checked = S.keepSmaller;
  $('optionInfo').textContent = FORMATS[S.format].label + ($('qualSec').hidden ? '' : ' · ' + $('qVal').textContent);
  $('side').querySelectorAll('[data-rs], [data-bg], #flipH, #flipV').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
  if (focusKey) document.querySelector('[data-' + focusKey + '="' + focused.dataset[focusKey] + '"]')?.focus({preventScroll:true});
}

$('fastPreset').onchange = e => {
  const preset = PRESETS.find(p => p.id === e.target.value);
  if (preset) applyPreset(preset);
};
$('presets').onclick = e => {
  const b = e.target.closest('[data-preset]');
  if (!b) return;
  applyPreset(PRESETS.find(p => p.id === b.dataset.preset));
  if (items.length) scrollToPreview();
  else toast('Вибрано ' + presetDetails[b.dataset.preset]);
};

function changed(reprocess = true) {
  if (typeof CompressionStream === 'undefined') S.png8 = false;
  saveSettings();
  renderSettings();
  if (reprocess) schedule();
}
$('side').addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.anchor != null) { S.resize.x = +d.anchor % 3 * 50; S.resize.y = Math.floor(+d.anchor / 3) * 50; changed(); }
  else if (d.fmt) { S.format = d.fmt; changed(); }
  else if (d.rs) { S.resize.mode = d.rs; changed(); }
  else if (d.pct) { S.resize.percent = +d.pct; changed(); }
  else if (d.wh) { const [w, h] = d.wh.split('x').map(Number); S.resize.w = w; S.resize.h = h; changed(); }
  else if (d.rot) { S.rotate = (S.rotate + +d.rot + 360) % 360; changed(); }
  else if (t.id === 'flipH') { S.flipH = !S.flipH; changed(); }
  else if (t.id === 'flipV') { S.flipV = !S.flipV; changed(); }
  else if (d.bg) { S.bg = d.bg; changed(); }
  else if (d.token) { const i = $('namePat'); const p = i.selectionStart ?? i.value.length; i.value = i.value.slice(0, p) + d.token + i.value.slice(i.selectionEnd ?? p); i.focus(); i.setSelectionRange(p + d.token.length, p + d.token.length); S.name = i.value; changed(false); renderList(); }
  else if (t.id === 'resetBtn') { S = normSettings(DEFAULTS); changed(); toast('Налаштування скинуто'); }
});
$('side').addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'quality') {
    S.quality = +t.value;
    $('qVal').textContent = S.format === 'png' ? pngColors(S.quality) + ' кольорів' : S.quality + '%';
    saveSettings(t.id); schedule();
  }
  else if (t.id === 'rsPct') { S.resize.percent = +t.value; t.nextElementSibling.textContent = t.value + '%'; saveSettings(t.id); schedule(); }
  else if (t.id === 'rsW' || t.id === 'rsH') { S.resize[t.id === 'rsW' ? 'w' : 'h'] = Math.min(16384, Math.max(0, Math.round(+t.value || 0))); saveSettings(t.id); schedule(); t.closest('.rs-body').querySelectorAll('.sizes .on').forEach(b => b.classList.remove('on')); }
  else if (t.id === 'targetKb') { S.target.kb = Math.min(999999, Math.max(1, Math.round(+t.value || 1))); S.target.on = $('targetOn').checked = true; $('quality').disabled = true; $('qVal').textContent = 'авто'; saveSettings(t.id); schedule(); }
  else if (t.id === 'namePat') { S.name = t.value; saveSettings(t.id); renderList(); }
  else if (t.id === 'bgCustom') { S.bg = t.value; saveSettings(t.id); schedule(); }
});
$('side').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'png8') { S.png8 = t.checked; changed(); }
  else if (t.id === 'targetOn') { S.target.on = t.checked; changed(); }
  else if (t.id === 'noUp') { S.resize.noUpscale = t.checked; changed(); }
  else if (t.id === 'keepSmaller') { S.keepSmaller = t.checked; changed(); }
  else if (t.id === 'rsW' || t.id === 'rsH' || t.id === 'rsPct') {
    if (t.id !== 'rsPct') t.value = S.resize[t.id === 'rsW' ? 'w' : 'h'] || '';
    for (const b of $('rsBody').querySelectorAll('.sizes button')) {
      b.classList.toggle('on', b.dataset.pct ? +b.dataset.pct === S.resize.percent : b.dataset.wh === S.resize.w + 'x' + S.resize.h);
    }
    for (const b of $('presets').children) {
      const active = presetOn(PRESETS.find(p => p.id === b.dataset.preset));
      b.classList.toggle('on', active); b.setAttribute('aria-pressed', active);
    }
    $('fastPreset').value = PRESETS.find(presetOn)?.id || '';
  }
  else if (t.id === 'quality' || t.id === 'targetKb' || t.id === 'bgCustom') renderSettings();
});

/* ═════════ Файли ═════════ */
let items = [], uid = 0, currentId = null, packing = false;
const isSvg = f => f.type === 'image/svg+xml' || /\.svg$/i.test(f.name);
const mimeOf = f => isSvg(f) ? 'image/svg+xml' : f.type || ({ jpg:'image/jpeg', jpeg:'image/jpeg', gif:'image/gif', png:'image/png', bmp:'image/bmp', heic: 'image/heic', heif: 'image/heif', ico: 'image/x-icon', avif: 'image/avif', webp: 'image/webp' }[(f.name.split('.').pop() || '').toLowerCase()] || '');
const FMT_NAME = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP', 'image/avif': 'AVIF', 'image/gif': 'GIF', 'image/svg+xml': 'SVG', 'image/bmp': 'BMP', 'image/x-icon': 'ICO', 'image/vnd.microsoft.icon': 'ICO', 'image/heic': 'HEIC', 'image/heif': 'HEIF', 'image/tiff': 'TIFF' };

function addFiles(list, pasted = false) {
  const files = [...list].filter(f => /^image\//.test(f.type) || /\.(svg|heic|heif|ico|avif|webp|jpe?g|png|bmp|gif|tiff?)$/i.test(f.name));
  if (!files.length) { if (list.length) toast('Це не зображення', 'err'); return; }
  for (const f of files) {
    const name = f.name && !(pasted && f.name === 'image.png') ? f.name : 'Вставлене зображення ' + (uid + 1) + '.png';
    items.push({ id: ++uid, file: f, name, mime: mimeOf(f), size: f.size, thumb: URL.createObjectURL(f), status: 'wait', selected: true });
  }
  schedule(0, false);
}
function removeItem(id) {
  const i = items.findIndex(x => x.id === id); if (i < 0) return;
  const it = items[i]; URL.revokeObjectURL(it.thumb); if (it.out) URL.revokeObjectURL(it.out.url);
  items.splice(i, 1);
  if (currentId === id) currentId = (items[i] || items[i-1])?.id ?? null;
  renderList();
}
$('fileInput').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
$('addBtn').onclick = () => $('fileInput').click();
$('clearBtn').onclick = () => {
  $('clearDialog').returnValue = '';
  $('clearDialog').showModal();
};
$('clearDialog').onclose = () => {
  if ($('clearDialog').returnValue !== 'clear') return;
  for (const it of items) {
    URL.revokeObjectURL(it.thumb);
    if (it.out) URL.revokeObjectURL(it.out.url);
  }
  items = []; currentId = null; runGen++; clearTimeout(timer); renderList();
  $('pick').focus();
};
$('drop').onclick = e => {
  if (!e.target.closest('#example')) $('fileInput').click();
};
$('example').onclick = async () => {
  const btn = $('example');
  btn.disabled = true;
  try {
    const art = $('drop').querySelector('img');
    await art.decode();
    const canvas = document.createElement('canvas');
    canvas.width = art.naturalWidth; canvas.height = art.naturalHeight;
    canvas.getContext('2d').drawImage(art, 0, 0);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    if (!blob) throw new Error();
    addFiles([new File([blob], 'Маяк.png', {type:'image/png'})]);
  } catch { toast('Не вдалося відкрити приклад. Виберіть власний файл.', 'err'); }
  finally { btn.disabled = false; }
};
if (/Mac/.test(navigator.platform)) $('pasteKey').textContent = '⌘';
document.addEventListener('paste', e => {
  if (!$('cmp').hidden || $('clearDialog').open || e.target.closest?.('input')) return;
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) { e.preventDefault(); addFiles(files, true); }
});
let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
document.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth++; $('dragover').classList.add('on'); });
document.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
document.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('dragover').classList.remove('on'); } });
document.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); dragDepth = 0; $('dragover').classList.remove('on'); if ($('cmp').hidden && !$('clearDialog').open) addFiles(e.dataTransfer.files); });

/* ═════════ Обробка ═════════ */
let runGen = 0, timer = 0, processing = false;
// Один декодер на чергу. Додавання файлів не перериває поточну конвертацію.
function schedule(delay = 300, all = true) {
  if (all) {
    runGen++;
    items.forEach(it => { it.status = 'wait'; });
  }
  renderList();
  clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; run(); }, delay);
}
async function run() {
  if (processing) return;
  processing = true;
  try {
    await capsReady;
    while (!timer) {
      const it = items.find(item => item.status === 'wait');
      if (!it) break;
      const gen = runGen;
      it.status = 'work'; renderItem(it);
      try {
        const out = await processItem(it);
        if (gen !== runGen || !items.includes(it)) {
          URL.revokeObjectURL(out.url);
          continue;
        }
        if (it.out) URL.revokeObjectURL(it.out.url);
        it.out = out; it.status = 'done'; it.err = '';
      } catch (err) {
        if (gen !== runGen || !items.includes(it)) continue;
        if (it.out) URL.revokeObjectURL(it.out.url);
        it.out = null; it.status = 'err'; it.err = err.message || 'Не вдалося обробити';
      }
      renderItem(it); renderSum();
    }
  } finally { processing = false; }
}

// зображення, яке браузер не відкрив у фоні (напр. HEIC у Safari) — пробуємо через <img>
async function decodeViaImg(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url;
    await img.decode();
    return await createImageBitmap(img);
  } finally { URL.revokeObjectURL(url); }
}
// SVG малюємо одразу в потрібному розмірі — тоді він чіткий
async function rasterSvg(text, s, fmt) {
  const { w, h } = svgSize(text);
  const [ow, oh] = orient(w, h, s.rotate);
  const sz = computeSize(ow, oh, s.resize);
  const cw = sz.crop ? sz.crop.sw : ow, ch = sz.crop ? sz.crop.sh : oh;
  let scale = Math.max(1, sz.w / cw, sz.h / ch, fmt === 'ico' ? 256 / Math.max(w, h) : 1);
  scale = Math.min(scale, 8192 / Math.max(w, h));
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale));
  const blob = new Blob([minifySvg(text, { w: W, h: H })], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(img, 0, 0, W, H);
    return { bmp: await createImageBitmap(c), scale: W / w };
  } finally { URL.revokeObjectURL(url); }
}

async function processItem(it) {
  const s = JSON.parse(JSON.stringify(S));
  if (it.mime === 'image/svg+xml') s.resize.noUpscale = false; // вектор збільшується без втрат
  let fmt = targetFormat(it.mime, s.format), note = '';
  if (CAPS[fmt] === false) {
    const unavailable = FORMATS[fmt].label;
    fmt = CAPS.webp ? 'webp' : 'png';
    note = unavailable + ' недоступний. Використано ' + FORMATS[fmt].label;
  }
  if (it.mime === 'image/gif') note = 'GIF перетворено на нерухоме зображення.';
  // SVG → SVG: лише очищення
  if (fmt === 'svg' && (s.rotate || s.flipH || s.flipV || s.resize.mode === 'exact')) fmt = 'png';
  if (fmt === 'svg') {
    const text = await it.file.text();
    const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (root.localName !== 'svg' || root.querySelector('parsererror')) throw new Error('Не вдалося прочитати SVG.');
    const o = svgSize(text);
    const size = s.resize.mode !== 'none' ? computeSize(o.w, o.h, s.resize) : null;
    let blob = new Blob([minifySvg(text, size)], { type: 'image/svg+xml' });
    if (s.keepSmaller && !size && blob.size >= it.size) { blob = it.file; note = 'Оригінал уже стиснутий — залишено як є'; }
    return finish(it, { blob, w: size ? size.w : o.w, h: size ? size.h : o.h, srcW: o.w, srcH: o.h, fmt: 'svg', note });
  }
  let src, scale = 1, transfer = [];
  if (it.mime === 'image/svg+xml') {
    const r = await rasterSvg(await it.file.text(), s, fmt); src = r.bmp; scale = r.scale; transfer = [src];
  } else src = it.file;
  let r;
  try { r = await call('convert', { src, scale, fmt, s }, transfer); }
  catch (err) {
    if (err.message !== 'decode' || !(src instanceof Blob)) throw err;
    let bmp;
    try { bmp = await decodeViaImg(it.file); } catch { throw new Error('Браузер не вміє відкривати цей формат' + (/hei[cf]/.test(it.mime) ? ' (HEIC відкривається в Safari)' : '')); }
    r = await call('convert', { src: bmp, scale: 1, fmt, s }, [bmp]);
  }
  let blob = r.blob;
  const sameFmt = FORMATS[fmt].mime === it.mime || (fmt === 'jpeg' && it.mime === 'image/jpg');
  if (s.keepSmaller && sameFmt && !changesPixels(s) && blob.size >= it.size) { blob = it.file; note = 'Залишено менший оригінал із метаданими'; }
  if (s.target.on && (FORMATS[fmt].lossy || (fmt === 'png' && s.png8)) && blob.size > s.target.kb * 1024)
    note += ' Ціль не досягнуто. Зменште розміри зображення.';
  note = note.trim();
  return finish(it, { blob, w: r.w, h: r.h, srcW: r.srcW, srcH: r.srcH, fmt, note });
}
function finish(it, o) {
  it.srcW = o.srcW; it.srcH = o.srcH;
  return { ...o, size: o.blob.size, url: URL.createObjectURL(o.blob), ext: o.fmt === 'jpeg' ? 'jpg' : o.fmt };
}

/* ═════════ Список ═════════ */
const outFileName = (it, i) => it.out ? outName(S.name, { name: it.name, n: i + 1, w: it.out.w, h: it.out.h, ext: it.out.ext }) : '';
function rowHtml(it, i) {
  const fmtIn = FMT_NAME[it.mime] || (it.mime.split('/')[1] || '?').toUpperCase();
  const dimsIn = it.srcW ? `${it.srcW}×${it.srcH}` : '';
  let right = '';
  if (it.status === 'work' || it.status === 'wait') right = `<span class="spin"></span><span class="note">${it.status === 'work' ? 'Обробка…' : 'У черзі'}</span>`;
  else if (it.status === 'err') right = `<span class="note err">${esc(it.err)}</span>`;
  else if (it.out) {
    // вектор → растр: відсоток нічого не каже, тож не показуємо
    const d = it.mime === 'image/svg+xml' && it.out.fmt !== 'svg' ? { text: '' } : fmtDelta(it.size, it.out.size);
    right = `${icon('arrow', 'arrow')}<span class="out">${it.out.fmt === 'jpeg' ? 'JPG' : it.out.fmt === 'svg' ? 'SVG' : FORMATS[it.out.fmt].label} · ${it.out.w}×${it.out.h} · ${fmtBytes(it.out.size)}</span>${d.text ? `<span class="chip ${d.cls}">${d.text}</span>` : ''}` +
      (it.out.note ? `<span class="note${/не досягнуто|недоступний/.test(it.out.note) ? ' warn' : ''}">${esc(it.out.note)}</span>` : '');
  }
  const done = it.status === 'done' && it.out;
  const copyOk = done && it.out.fmt !== 'ico' && it.out.fmt !== 'svg' && navigator.clipboard && window.ClipboardItem;
  return `<div class="row" data-id="${it.id}">
    <input class="choose" type="checkbox" aria-label="Вибрати ${esc(it.name)} для завантаження" ${it.selected ? 'checked' : ''}>
    <button class="thumb" data-act="preview" title="Переглянути ${esc(it.name)}"><img loading="lazy" decoding="async" src="${it.thumb}" alt=""></button>
    <div class="info">
      <button data-act="preview" class="fname" title="${esc(it.name)}${done ? ' → ' + esc(outFileName(it, i)) : ''}">${esc(it.name)}</button>
      <div class="meta"><span>${esc(fmtIn)}${dimsIn ? ' · ' + dimsIn : ''} · ${fmtBytes(it.size)}</span>${right}</div>
    </div>
    <div class="acts">
      ${it.status === 'err' ? `<button class="btn" data-act="retry">${icon('reset')}Повторити</button>` : ''}
      ${done ? `<button class="btn btn-icon" data-act="cmp" title="Порівняти до і після">${icon('split')}</button>` : ''}
      ${copyOk ? `<button class="btn btn-icon" data-act="copy" title="Скопіювати картинку">${icon('copy')}</button>` : ''}
      ${done ? `<button class="btn" data-act="dl" title="${esc(outFileName(it, i))}">${icon('download')}Завантажити</button>` : ''}
      <button class="btn btn-icon" data-act="rm" title="Прибрати зі списку">${icon('x')}</button>
    </div>
  </div>`;
}
function renderList() {
  const has = items.length > 0;
  $('list').classList.toggle('single', items.length === 1);
  if (items.length === 1) items[0].selected = true;
  $('drop').hidden = has; $('files').hidden = !has;
  document.body.classList.toggle('has-files', has);
  if (!currentId) currentId = items[0]?.id ?? null;
  $('list').innerHTML = items.map(rowHtml).join('');
  renderSum();
}
function renderItem(it) {
  const el = $('list').querySelector(`.row[data-id="${it.id}"]`);
  if (!el) return renderList();
  const t = document.createElement('div'); t.innerHTML = rowHtml(it, items.indexOf(it));
  el.replaceWith(t.firstElementChild);
}
function renderSum() {
  const done = items.filter(it => it.status === 'done' && it.out);
  const busy = items.some(it => it.status === 'work' || it.status === 'wait');
  const before = done.reduce((s, it) => s + it.size, 0), after = done.reduce((s, it) => s + it.out.size, 0);
  const d = fmtDelta(before, after);
  $('sum').innerHTML = `<b>${items.length}</b> ${plural(items.length, 'файл', 'файли', 'файлів')}` +
    (done.length ? ` · ${fmtBytes(before)} ${icon('arrow', 'arrow').replace('<svg', '<svg style="width:14px;height:14px;color:var(--muted)"')} <b>${fmtBytes(after)}</b>${d.text ? `<span class="chip ${d.cls}">${d.text}</span>` : ''}` : '') +
    (busy ? ' <span class="spin"></span>' : '');
  const chosen = done.filter(it => it.selected);
  const selected = items.filter(it => it.selected);
  $('progress').hidden = !busy;
  $('progress').max = items.length || 1;
  $('progress').value = items.filter(it => it.status === 'done' || it.status === 'err').length;
  $('selection').hidden = items.length < 2;
  $('selectAll').checked = selected.length === items.length;
  $('selectAll').indeterminate = selected.length > 0 && selected.length < items.length;
  $('selectionInfo').textContent = 'Вибрано ' + selected.length + ' з ' + items.length;
  const errors = selected.filter(it => it.status === 'err').length;
  if (errors) $('selectionInfo').textContent += ' · помилок ' + errors;
  const ready = chosen.length + ' з ' + selected.length;
  if (!packing) {
    $('zipBtn').disabled = busy || !chosen.length;
    $('zipLabel').textContent = busy ? 'Обробка…' : chosen.length > 1
      ? 'Завантажити ZIP (' + chosen.length + ')' : 'Завантажити';
    $('dockInfo').textContent = !selected.length ? 'Виберіть файл' : busy ? 'Готово ' + ready :
      errors ? 'Готово ' + ready + ' · з помилками ' + errors :
      chosen.length === 1 ? outFileName(chosen[0], items.indexOf(chosen[0])) :
      'Вибрано ' + chosen.length + ' · ' + fmtBytes(chosen.reduce((total,it) => total + it.out.size,0));
  }
  $('closeDone').textContent = busy ? 'Готово · обробка…' : done.length ? 'Готово · ' + fmtBytes(after) : 'Готово';
  updateViewer(done);
}
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };

$('selectAll').onchange = e => {
  for (const it of items) it.selected = e.target.checked;
  $('list').querySelectorAll('.choose').forEach(b => { b.checked = e.target.checked; });
  renderSum();
};
$('list').onchange = e => {
  if (!e.target.matches('.choose')) return;
  const it = items.find(item => item.id === +e.target.closest('.row').dataset.id);
  if (it) { it.selected = e.target.checked; renderSum(); }
};
$('list').addEventListener('error', e => {
  if (e.target.tagName === 'IMG') e.target.parentNode.innerHTML = icon('image');
}, true);
$('list').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const it = items.find(x => x.id === +b.closest('.row').dataset.id); if (!it) return;
  const a = b.dataset.act;
  if (a === 'rm') removeItem(it.id);
  else if (a === 'retry') { it.status = 'wait'; schedule(0, false); }
  else if (it.status !== 'done') toast(it.err || 'Зображення ще обробляється');
  else if (a === 'preview') { currentId = it.id; renderSum(); scrollToPreview(); }
  else if (a === 'dl' && it.out) download(it.out.url, outFileName(it, items.indexOf(it)));
  else if (a === 'cmp' && it.out) openCompare(it);
  else if (a === 'copy' && it.out) copyImage(it);
});
function download(url, name) {
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
async function copyImage(it) {
  try {
    let blob = it.out.blob;
    if (blob.type !== 'image/png') {
      const bmp = await createImageBitmap(blob); const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d').drawImage(bmp, 0, 0); bmp.close(); blob = await new Promise(r => c.toBlob(r, 'image/png'));
    }
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    toast('Скопійовано — можна вставити в документ чи чат');
  } catch (e) { toast('Не вдалося скопіювати', 'err'); }
}
$('zipBtn').onclick = async () => {
  const done = items.filter(it => it.selected && it.status === 'done' && it.out);
  if (!done.length || packing) return;
  if (done.length === 1) { download(done[0].out.url, outFileName(done[0], items.indexOf(done[0]))); return; }
  const names = uniqueNames(done.map(it => outFileName(it, items.indexOf(it))));
  const files = done.map((it, i) => ({ name: names[i], blob: it.out.blob }));
  packing = true; $('zipBtn').disabled = true;
  $('zipLabel').textContent = 'Створення ZIP…';
  try {
    const archive = await zipBlob(files, n => { $('zipLabel').textContent = 'ZIP · ' + n + '/' + files.length; });
    const url = URL.createObjectURL(archive);
    download(url, 'images.zip');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    toast(err.message || 'Не вдалося створити архів. Виберіть менше файлів.', 'err');
  } finally { packing = false; renderSum(); }
};

/* ═════════ Перегляд результату ═════════ */
function scrollToPreview() {
  if (mobile.matches) window.scrollTo(0, 0);
  else document.querySelector('.work').scrollTop = 0;
}
function moveDivider() {
  const x = +$('splitRange').value;
  $('original').style.clipPath = 'inset(0 ' + (100-x) + '% 0 0)';
  $('result').style.clipPath = 'inset(0 0 0 ' + x + '%)';
  $('divider').style.left = x + '%';
  $('divider').hidden = x === 0 || x === 100;
  $('before').hidden = x === 0;
  $('after').hidden = x === 100;
  const mode = x === 100 || x === 0 ? x : 50;
  for (const b of $('modes').children) {
    b.classList.toggle('on', +b.dataset.mode === mode);
    b.setAttribute('aria-pressed', +b.dataset.mode === mode);
  }
}
$('splitRange').oninput = moveDivider;
$('modes').onclick = e => {
  const option = e.target.closest('[data-mode]');
  if (option) { $('splitRange').value = option.dataset.mode; moveDivider(); }
};
function updateViewer(done) {
  let it = items.find(i => i.id === currentId);
  if (!it || it.status === 'err' || (!it.out && done.length)) it = done[0];
  if (it) currentId = it.id;
  const viewer = $('viewer');
  viewer.hidden = !it?.out;
  if (viewer.hidden) {
    $('original').removeAttribute('src'); $('result').removeAttribute('src');
    return;
  }
  const busy = it.status !== 'done';
  $('list').querySelector('.active')?.classList.remove('active');
  $('list').querySelector('[data-id="' + it.id + '"]')?.classList.add('active');
  $('prevFile').hidden = $('nextFile').hidden = done.length < 2;
  $('expand').disabled = busy;
  $('currentName').textContent = it.name;
  const switched = $('original').getAttribute('src') !== it.thumb;
  if (switched) $('original').src = it.thumb;
  const transform = JSON.stringify([S.rotate, S.flipH, S.flipV, S.resize.mode === 'exact', S.format === 'ico']);
  if (switched || viewer.dataset.transform !== transform) {
    viewer.dataset.transform = transform;
    $('splitRange').value = S.rotate || S.flipH || S.flipV || S.resize.mode === 'exact' || S.format === 'ico' ? 0 : 50;
    moveDivider();
  }
  if ($('result').getAttribute('src') !== it.out.url) $('result').src = it.out.url;
  $('before').textContent = 'До · ' + fmtBytes(it.size);
  $('after').textContent = busy ? 'Оновлення…' : 'Після · ' + fmtBytes(it.out.size);
  $('dimensions').textContent = it.srcW + '×' + it.srcH + ' → ' + it.out.w + '×' + it.out.h;
}
function stepFile(shift) {
  const ready = items.filter(it => it.status === 'done');
  if (!ready.length) return;
  currentId = ready[(ready.findIndex(it => it.id === currentId) + shift + ready.length) % ready.length].id;
  renderSum();
}
$('nextFile').onclick = () => stepFile(1);
$('prevFile').onclick = () => stepFile(-1);
$('expand').onclick = () => {
  const it = items.find(i => i.id === currentId);
  if (it?.status === 'done') openCompare(it);
};

/* ═════════ Мобільні налаштування й клавіатура ═════════ */
const mobile = matchMedia('(max-width: 900px)');
const side = $('side');
let focusReturn = null;
function setOverlay(el, open) {
  if (open) focusReturn = document.activeElement;
  document.querySelector('.topbar').inert = open;
  document.querySelector('.work').inert = open;
  side.inert = open && el !== side;
  document.body.classList.toggle('overlay', open);
  if (!open && focusReturn?.isConnected) focusReturn.focus({preventScroll:true});
}
function options(open) {
  side.classList.toggle('sheet', open);
  $('shade').hidden = !open;
  $('options').setAttribute('aria-expanded', open);
  if (open) {
    side.setAttribute('role','dialog');
    side.setAttribute('aria-modal','true');
    side.setAttribute('aria-labelledby','optionsTitle');
    setOverlay(side, true);
    $('closeOptions').focus({preventScroll:true});
  } else {
    side.removeAttribute('role'); side.removeAttribute('aria-modal');
    setOverlay(side, false);
  }
}
$('options').onclick = () => options(true);
$('closeOptions').onclick = $('closeDone').onclick = $('shade').onclick = () => options(false);
mobile.addEventListener('change', () => { if (side.classList.contains('sheet')) options(false); });
document.addEventListener('keydown', e => {
  if ($('clearDialog').open || !$('cmp').hidden) return;
  if (e.key === 'Escape' && side.classList.contains('sheet')) options(false);
  if ((e.ctrlKey || e.metaKey) && ['KeyZ','KeyY'].includes(e.code) && !e.target.closest('input,textarea')) {
    e.preventDefault();
    if (e.shiftKey || e.code === 'KeyY') travel(future, past);
    else travel(past, future);
  }
});


/* ═════════ Порівняння до / після ═════════ */
let cmpIt = null, cmpPos = 0.5, cmpFit = true;
function openCompare(it) {
  cmpIt = it; cmpPos = 0.5; cmpFit = true;
  $('cmpTitle').textContent = it.name;
  $('cmpA').src = it.thumb; $('cmpB').src = it.out.url;
  $('cmpTagA').textContent = 'До · ' + fmtBytes(it.size);
  $('cmpTagB').textContent = 'Після · ' + fmtBytes(it.out.size);
  $('cmp').hidden = false; setOverlay($('cmp'), true);
  $('cmpBox').focus();
  layoutCompare();
}
function layoutCompare() {
  if (!cmpIt) return;
  const w = cmpIt.out.w, h = cmpIt.out.h, st = $('cmpStage');
  st.classList.toggle('actual', !cmpFit);
  const k = cmpFit ? Math.min(1, (st.clientWidth - 40) / w, (st.clientHeight - 40) / h) : 1;
  $('cmpBox').style.width = Math.round(w * k) + 'px'; $('cmpBox').style.height = Math.round(h * k) + 'px';
  $('cmpZoomLbl').textContent = cmpFit ? '100%' : 'Вмістити';
  st.style.justifyContent = cmpFit ? 'center' : 'flex-start'; st.style.alignItems = cmpFit ? 'center' : 'flex-start';
  setCmp(cmpPos);
  if (!cmpFit) {
    st.scrollLeft = w * cmpPos - st.clientWidth / 2;
    st.scrollTop = (h - st.clientHeight) / 2;
  }
}
function setCmp(p) {
  cmpPos = Math.min(1, Math.max(0, p));
  $('fullRange').value = Math.round(cmpPos * 100);
  $('cmpBox').setAttribute('aria-valuenow', Math.round(cmpPos * 100));
  $('cmpA').style.clipPath = 'inset(0 ' + (100 - cmpPos * 100) + '% 0 0)';
  $('cmpB').style.clipPath = `inset(0 0 0 ${cmpPos * 100}%)`;
  $('cmpLine').style.left = cmpPos * 100 + '%';
}
function closeCompare() {
  $('cmp').hidden = true; cmpIt = null;
  $('cmpA').removeAttribute('src'); $('cmpB').removeAttribute('src');
  setOverlay($('cmp'), false);
}
$('fullRange').oninput = e => {
  setCmp(+e.target.value / 100);
  if (!cmpFit) {
    const st = $('cmpStage');
    st.scrollLeft = cmpIt.out.w * cmpPos - st.clientWidth / 2;
  }
};
$('cmpClose').onclick = closeCompare;
$('cmpZoom').onclick = () => { cmpFit = !cmpFit; layoutCompare(); };
$('cmpBox').addEventListener('pointerdown', e => {
  if (!cmpFit && e.pointerType === 'touch') return;
  const box = $('cmpBox'); box.setPointerCapture(e.pointerId);
  const move = ev => { const r = box.getBoundingClientRect(); setCmp((ev.clientX - r.left) / r.width); };
  move(e);
  box.onpointermove = move;
  box.onpointerup = box.onpointercancel = box.onlostpointercapture = () => { box.onpointermove = null; };
});
window.addEventListener('resize', () => { if (cmpIt) layoutCompare(); });
document.addEventListener('keydown', e => {
  if ($('cmp').hidden) return;
  if (e.target === $('fullRange') && e.key !== 'Escape') return;
  if (['ArrowLeft','ArrowRight'].includes(e.key)) e.preventDefault();
  if (e.key === 'Escape') closeCompare();
  else if (e.key === 'ArrowLeft') setCmp(cmpPos - 0.05);
  else if (e.key === 'ArrowRight') setCmp(cmpPos + 0.05);
});

/* ═════════ Старт ═════════ */
fillIcons();
syncTheme();
renderSettings();
renderList();
window.ImgConv = { get items() { return items; }, get settings() { return S; }, addFiles };
