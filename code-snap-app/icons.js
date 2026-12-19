const icons = {
  lines:'M3 5h18M3 12h18M3 19h13',
  pen:'M13 6l5 5m-15 10 5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16z',
  cloud:'M6 18a5 5 0 1 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1 0 8H6m3-5 2 2 4-4',
  play:'M6 4Q6 2 8 3l13 8q1.5 1 0 2L8 21q-2 1-2-1Z',
  copy:'M11 8h8q2 0 2 2v9q0 2-2 2h-8q-2 0-2-2v-9q0-2 2-2ZM5 16q-2 0-2-2V5q0-2 2-2h9q2 0 2 2',
  undo:'M9 4 3 10l6 6m-6-6h12q6 0 6 5t-6 5h-2',redo:'m15 4 6 6-6 6m6-6H9q-6 0-6 5t6 5h2',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  more:'M5 12h.1M12 12h.1M19 12h.1',code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  down:'m6 9 6 6 6-6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
  paste:'M8 5H5q-1 0-1 2v12q0 2 2 2h12q2 0 2-2V7q0-2-2-2h-2M8 3h8v4H8zM8 12h8m-8 4h5',
  folder:'M2 19V6q0-2 2-2h5l3 3h8q2 0 2 2v2M2 19l3-8h18l-3 9H3z',
  pointer:'M9 9l12 5-5 2-2 5zM4 4l2 2m4-4v3M2 10h3m10-5-2 2M5 15l2-2',
  minus:'M5 12h14',plus:'M5 12h14m-7-7v14',fit:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  palette:'M12 2a10 10 0 1 0 0 20q4 0 2-4t3-4q6 0 5-5T12 2zM6 11h.5M10 7h.5M16 8h.5M8 16h.5',
  text:'M4 8V4h16v4m-8-4v16m-4 0h8',cap:'m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6m4-2v7',
  sliders:'M3 7h6m4 0h8M9 5h4v4H9zm-6 12h10m4 0h4m-8-2h4v4h-4z',
  photo:'M3 3h18v18H3zm1 16 6-6 3 3 4-6 4 6M9 8a1 1 0 1 0 0 .1',
  x:'M6 6l12 12M6 18 18 6',clear:'m4 16 9-12q1-1 2 0l6 5q1 1 0 2l-8 10H9zm5-6 8 7m-7 4h11',
  eye:'M2 12Q12-4 22 12 12 28 2 12ZM12 9a3 3 0 1 0 .1 0',
  hide:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 7l-3 5q7 11 15 6m-8-8q-1 6 5 5',
  save:'M3 3h14l4 4v14H3zM8 3v6h8V3M7 21v-8h10v8',trash:'M4 6h16m-11 0V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  up:'M12 20V4m-7 7 7-7 7 7'
};
export function icon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor"
    stroke-width="${key==='more'?4:1.85}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
}
export function setupIcons() {
  for (const el of document.querySelectorAll('[data-icon]')) {
    if (el.matches('button:empty')) el.classList.add('iconOnly');
    el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
    if (el.title) el.setAttribute('aria-label',el.title);
  }
  for (const el of document.querySelectorAll('button[title]:empty,button[data-bg="none"]')) {
    el.setAttribute('aria-label',el.title);
  }
}
