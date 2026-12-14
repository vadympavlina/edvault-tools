'use strict';
const $ = (id) => document.getElementById(id);
const paths = {
  soundbank: 'M3 10v4m4-7v10m5-14v18m5-13v8m4-6v4',
  play: 'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  pause: 'M5 4h5v16H5zM14 4h5v16h-5z',
  stop: 'M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1Z',
  loop: 'M17 2l4 4-4 4M21 6H7a4 4 0 0 0-4 4M7 22l-4-4 4-4M3 18h14a4 4 0 0 0 4-4',
  down: 'M6 9l6 6 6-6',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  volume: 'M3 9h4l5-4v14l-5-4H3z M16 8q3 4 0 8M19 5q6 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
  download: 'M12 3v12m-5-5 5 5 5-5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  undo: 'M8 4L3 9l5 5M3 9h11a6 6 0 0 1 0 12h-3',
  redo: 'M16 4l5 5-5 5m5-5H10a6 6 0 0 0 0 12h3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  more: 'M5 12h.5M12 12h.5M19 12h.5',
  moon: 'M20.7 14.2A9 9 0 0 1 9.8 3.3a9 9 0 1 0 10.9 10.9Z',
  sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M2 12h1M21 12h1M12 2v1M12 21v1M5 5l1 1M18 18l1 1M6 18l-1 1M19 5l-1 1',
  help: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.2',
  mix: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h6m4 0h8M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  mic: 'M9 6a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4m-3 0h6',
  close: 'M6 6l12 12M6 18 18 6',
  spark: 'M10 4l2.5 6.5L19 13l-6.5 2.5L10 22l-2.5-6.5L1 13l6.5-2.5zM19 2v6m-3-3h6',
  erase: 'M3 13l10-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3L11 21H8l-5-5a2 2 0 0 1 0-3M7 9l8 8M11 21h10',
  tap: 'M9 12V5a1.5 1.5 0 1 1 3 0v6-2a1.5 1.5 0 1 1 3 0v2-1a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v3q0 6-6 6h-2q-3 0-5-3l-4-5q0-3 3-1l2 2M5 6a5 5 0 0 1 10-3',
  piano: 'M3 4h18v16H3zM7 4v9h2V4m6 0v9h2V4M8 13v7m8-7v7',
  save: 'M4 3h12l5 5v13H3V3h1M7 3v6h9V3M7 21v-8h10v8',
  folder: 'M2 5h7l3 3h10v12H2z',
  move: 'M12 2v20m-4-4 4 4 4-4M8 6l4-4 4 4M2 12h20M6 8l-4 4 4 4m12-8 4 4-4 4',
  copy: 'M9 9h12v12H9zM15 5V3H3v12h2',
  paste: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h4',
  note: 'M9 17V5l12-2v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
};
const icon = (k) => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>';
function decorate(el, k, title) {
  el.innerHTML = icon(k);
  if (title) {
    el.title = title;
    el.setAttribute('aria-label', title);
  }
}
document.querySelectorAll('[data-i]').forEach((el) => decorate(el, el.dataset.i, el.title));
$('styles').setAttribute('aria-label', 'Стилі');
$('mic').setAttribute('aria-label', 'Голос');
$('mix').setAttribute('aria-label', 'Мікшер');
$('export').setAttribute('aria-label', 'Експорт');
const tiles = [
  '<g transform="rotate(-12 18 18)"><rect x="13" y="6" width="18" height="24" rx="7" fill="#bf3654"/><path d="M23 8v20m5-18v16" stroke="#ffd4d5" stroke-width="2"/><ellipse cx="14" cy="18" rx="11" ry="12" fill="#fb6276" stroke="#d7435d"/><ellipse cx="14" cy="18" rx="8" ry="9" fill="white"/><ellipse cx="14" cy="18" rx="4" ry="4.5" fill="#423951"/><path d="M6 27l-2 5m18-5 2 5" stroke="#43394a" stroke-width="2"/></g>',
  '<path fill="#f48634" d="M4 15h28v11q-14 8-28 0z"/><path d="M5 16l5 12 5-10 5 11 6-12 4 9" stroke="#fff4d8" stroke-width="2" fill="none"/><path d="M4 26q14 8 28 0" fill="none" stroke="#994432" stroke-width="2"/><ellipse cx="18" cy="15" rx="14" ry="5" fill="#fff7ec" stroke="#bb6635" stroke-width="2"/><path d="M4 4l15 11m12-13L15 15" stroke="#996143" stroke-width="2.6" stroke-linecap="round"/>',
  '<path d="M18 5v26m-7 2 7-6 7 6" stroke="#755043" stroke-width="2" fill="none"/><ellipse cx="18" cy="18" rx="15" ry="4" fill="#c9841e"/><ellipse cx="18" cy="14" rx="15" ry="4" fill="#f6b424"/><ellipse cx="18" cy="12" rx="14" ry="3.5" fill="#ffdc5e"/><ellipse cx="18" cy="9" rx="4" ry="2" fill="#d58f1f"/><path d="M18 5v4" stroke="#704938" stroke-width="2"/>',
  '<path fill="#129e7d" d="M24 14c-5 6-4 2-6 2-6 0-4-5-5-5-5 2-1 7-6 8C0 22 4 32 12 32c5 0 5-5 9-6 6 0 7-3 7-5-9 4-7-1-4-7"/><path d="M14 22L28 7" stroke="#25505c" stroke-width="5"/><path d="M26 6l4-4 4 3-4 6z" fill="#db9553"/><path d="M12 20l5 5m-9-2 5 5" stroke="white" stroke-width="2"/>',
  '<rect x="3" y="7" width="30" height="23" rx="4" fill="#356cd8"/><rect x="5" y="11" width="26" height="16" rx="1" fill="white"/><path stroke="#3b6ade" d="M11 12v15m7-15v15m7-15v15"/><path stroke="#182e64" stroke-width="3.7" d="M11 10v10m7-10v10m7-10v10"/>',
  '<rect x="2" y="7" width="32" height="22" rx="5" fill="#8051da"/><rect x="5" y="10" width="12" height="7" rx="2" fill="#312254"/><path d="M6 14h3l2-2 2 3 2-2h1" stroke="#88ffce" fill="none"/><circle cx="22" cy="13" r="2.3" fill="white"/><circle cx="28" cy="13" r="2.3" fill="#ffcb49"/><path d="M6 20h24v6H6z" fill="white"/><path d="M11 20v4m5-4v4m8-4v4" stroke="#2c2560" stroke-width="3"/>',
  '<path d="' + paths.mic + '" transform="scale(1.45)" stroke="#ed61ae" stroke-width="2" fill="none"/>',
];
// Track pictograms also identify the instrument when phones hide the text labels.
const art = {
  guitar:
    '<path fill="#d98a37" d="M5 18C1 23 6 34 14 32c6-1 4-5 8-6 7-2 4-10-1-13-6-4-10-2-11 2-1 2-3 1-5 3"/><path stroke="#704534" stroke-width="4" d="M15 21 30 5"/><path stroke="#d98530" stroke-width="6" d="m27 8 5-5"/><circle cx="14" cy="22" r="4" fill="#6c3527" stroke="#ffe3b7"/><path d="m7 24 5 5" stroke="#6c3527" stroke-width="2"/>',
  harp: '<path fill="none" stroke="#b1751f" stroke-width="3.5" stroke-linejoin="round" d="M5 7Q27 26 30 5L27 30H16Q13 19 5 7Z"/><path stroke="#e5a732" stroke-width="1.4" d="M16 14v12m4-11v14m4-14v14"/>',
  kalimba:
    '<rect x="6" y="8" width="24" height="24" rx="5" fill="#c57037"/><circle cx="18" cy="24" r="4" fill="#763a2b"/><path stroke="#f5f4fe" stroke-width="2.5" d="M10 6v9m4-11v14m4-13v16m4-17v14m4-12v9"/><path stroke="#613f37" stroke-width="2" d="M7 11h22"/>',
  flute:
    '<path d="M5 31 31 5" stroke="#288eae" stroke-width="7" stroke-linecap="round"/><path stroke="white" stroke-linecap="round" stroke-width="3" d="M7 29h.1M12 24h.1M17 19h.1M22 14h.1M29 7h.1"/>',
  brass:
    '<path fill="#e7ac26" d="M2 16h21l10-7v18l-10-6H2z"/><path fill="none" stroke="#b87915" stroke-width="3.4" d="M10 20q-6 10 3 10h4q7 0 4-10M11 10v6m5-6v6m5-6v6"/>',
  strings:
    '<g transform="rotate(34 18 18)"><path d="M14 12q-6 1-3 6 2 3-2 6-3 10 9 10t9-10q-4-3-2-6 3-5-3-6z" fill="#b95e29"/><path stroke="#562b2c" stroke-width="4" d="M18 3v23"/><path stroke="#fff3d8" stroke-width="2" d="M12 25h12"/><path stroke="#773d22" stroke-width="2" d="M1 25h31"/></g>',
  bells:
    '<path fill="#f2ab28" d="M5 26q5-5 4-10a9 9 0 0 1 18 0q-1 5 4 10z"/><path stroke="#a76217" d="M4 27h28M18 4v4" stroke-width="3" stroke-linecap="round"/><circle cx="18" cy="30" r="3" fill="#bf7b20"/>',
  chip: '<path fill="#7241c8" d="M7 6h22v24H7z"/><path stroke="#563c98" stroke-width="2.6" d="M3 10h4m-4 5h4m-4 5h4m-4 5h4m22-15h4m-4 5h4m-4 5h4m-4 5h4"/><path stroke="white" fill="none" stroke-width="2" d="M10 19h4v-6h5v9h4v-6h3"/>',
  zap: '<path fill="#ffae15" d="M18 2h10L19 15h9L9 35l5-15H6z"/>',
  shaker:
    '<g transform="rotate(32 18 18)"><rect x="15" y="15" width="6" height="19" rx="3" fill="#b7712f"/><ellipse cx="18" cy="12" rx="9" ry="11" fill="#f18b44"/><path stroke="white" stroke-width="2" fill="none" d="M9 11l4 3 5-4 5 4 4-3"/></g>',
};
art.uke = art.guitar;
art.cowbell = art.bells;
art.epiano = tiles[4].replaceAll('#356cd8', '#7653c5');
art.keys = tiles[4].replaceAll('#356cd8', '#d27b30');
art.organ = tiles[4].replaceAll('#356cd8', '#b03c68');
const tile = (i) => {
  const id = song.sounds[i];
  const svg = art[id] || tiles[i === 6 ? 6 : bank.get(id).art];
  return '<span class="tile" aria-hidden="true"><svg viewBox="0 0 36 36">' + svg + '</svg></span>';
};

const notes = ['До', 'До♯', 'Ре', 'Ре♯', 'Мі', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Сі'];
const pitch = (n) => notes[n % 12];
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
let song = preset(0),
  page = 0,
  half = 0,
  tone = 4,
  octave = 4,
  chosen = [1, 1, 1, 36, 60, 72, 1],
  voices = new Map(),
  sampleID = 0;
const compact = matchMedia('(max-width:760px)');
const back = [],
  forward = [];
function snap() {
  return JSON.stringify(song);
}
function checkpoint() {
  return {
    data: snap(),
    sample: song.sample,
    page,
    half,
    current,
    tone,
    chosen: chosen.slice(),
    chordMode,
    chord: chord.slice(),
    pickedByHand,
    octave,
  };
}
function remember() {
  const state = checkpoint();
  if (state.data !== back.at(-1)?.data) {
    back.push(state);
    if (back.length > 60) back.shift();
  }
  forward.length = 0;
  historyUI();
}
function historyUI() {
  $('undo').disabled = !back.length;
  $('redo').disabled = !forward.length;
  const samples = new Set([song.sample, ...back.concat(forward).map((s) => s.sample)]);
  for (const k of voices.keys()) if (!samples.has(k)) voices.delete(k);
}
function restore(from, to) {
  if (!from.length) return;
  to.push(checkpoint());
  halt(false);
  const saved = from.pop();
  song = JSON.parse(saved.data);
  ({ page, half, current, tone, chosen, chordMode, chord, pickedByHand, octave } = saved);
  if (bus) bus.echo.delayTime.value = step() * 3;
  draw();
}
$('undo').onclick = () => restore(back, forward);
$('redo').onclick = () => restore(forward, back);
let timer;
function say(s) {
  $('status').textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($('status').textContent = ''), 2800);
}
function theme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#1e1e1e' : '#f6f7fc';
  decorate($('theme'), dark ? 'sun' : 'moon');
}
const preference = matchMedia('(prefers-color-scheme: dark)');
function syncTheme() {
  let value = 'auto';
  try {
    value = localStorage.getItem('edvault-theme') || 'auto';
  } catch {}
  theme(value === 'dark' || (value === 'auto' && preference.matches));
}
syncTheme();
preference.addEventListener('change', syncTheme);
window.addEventListener('storage', syncTheme);
$('theme').onclick = () => {
  theme(document.documentElement.dataset.theme !== 'dark');
  try {
    localStorage.setItem('edvault-theme', document.documentElement.dataset.theme);
  } catch {}
};
