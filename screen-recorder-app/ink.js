// Інструменти пояснення. Координати малюнка завжди відповідають кадру запису.
(() => {
  const $ = (id) => document.getElementById(id);
  const icons = {
    display: '<rect x="2" y="3" width="20" height="14" rx="2.5"/><path d="M12 17v4m-5 0h10"/>',
    camera: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-4v12l-6-4"/>',
    board: '<rect x="3" y="3" width="18" height="16" rx="2"/><path d="m6 22 2-3m10 3-2-3M7 14l4-5 2 3 4-4"/>',
    image:
      '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m4 17 6-6 4 4 3-3 4 4"/><circle cx="15" cy="8" r="1"/>',
    shield: '<path d="M12 2 3.5 6v5Q4 18 12 22q8-4 8.5-11V6Z"/><path d="m8 12 3 3 5-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
    mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0m-7 7v4"/>',
    sound: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14"/>',
    pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
    play: '<path d="m6 3 14 9-14 9Z" fill="currentColor"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
    pointer: '<path d="M4 3l16 7-7 3-3 7ZM14 14l7 7"/>',
    spot: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
    pen: '<path d="m15 5 4 4M3 21l5-1L21 7q1-1-1-3t-3-1L4 16Z"/>',
    marker: '<path d="M4 17l3 3 4-3-5-5ZM6 12 16 2l6 6-11 9M2 22h12"/>',
    arrow: '<path d="M4 20 20 4M8 4h12v12"/>',
    rect: '<rect x="3" y="5" width="18" height="14" rx="2"/>',
    undo: '<path d="M9 4 3 10l6 6M3 10h12a6 6 0 0 1 0 12"/>',
    redo: '<path d="m15 4 6 6-6 6m6-6H9a6 6 0 0 0 0 12"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7"/>',
  };
  const glyph = (name) =>
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">' +
    icons[name] +
    '</svg>';
  document.querySelectorAll('[data-glyph]').forEach((b) => (b.innerHTML = glyph(b.dataset.glyph)));
  document.querySelectorAll('button[title],.switch[title] input').forEach((b) => {
    if (!b.textContent.trim()) b.setAttribute('aria-label', b.title || b.parentElement.title);
  });
  const cv = $('ink'),
    ctx = cv.getContext('2d');
  let current = null,
    dot = null,
    tool = 'pointer',
    color = '#ef4247',
    saved = [],
    future = [],
    camera = null;
  const groups = document.querySelectorAll('[data-tool]'),
    palette = document.querySelectorAll('[data-ink]');
  function line({ tool, color, points }) {
    const [ax, ay] = points[0],
      [bx, by] = points.at(-1),
      k = Math.min(cv.width, cv.height) / 720;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = (tool === 'marker' ? 28 : 5) * k;
    ctx.globalAlpha = tool === 'marker' ? 0.42 : 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    if (tool === 'rect') ctx.rect(ax, ay, bx - ax, by - ay);
    else if (tool === 'arrow') {
      const a = Math.atan2(by - ay, bx - ax),
        len = Math.min(27 * k, Math.hypot(bx - ax, by - ay) * 0.45);
      ctx.lineTo(bx, by);
      for (const ang of [a - 0.55, a + 0.55]) {
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - len * Math.cos(ang), by - len * Math.sin(ang));
      }
    } else {
      for (const [x, y] of points) ctx.lineTo(x, y);
    }
    if (points.length === 1) ctx.lineTo(ax + 0.01, ay);
    ctx.stroke();
    ctx.restore();
  }
  function render() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    saved.forEach(line);
    if (current) line(current);
    if (dot) {
      const [x, y] = dot,
        r = Math.min(cv.width, cv.height) * 0.035;
      ctx.save();
      ctx.fillStyle = color + '4d';
      ctx.strokeStyle = color;
      ctx.lineWidth = r * 0.09;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.restore();
    }
    $('clearInk').disabled = $('undoInk').disabled = !saved.length;
    $('redoInk').disabled = !future.length;
  }
  function select(next) {
    tool = next;
    dot = current = null;
    groups.forEach((b) => b.setAttribute('aria-pressed', b.dataset.tool === tool));
    palette.forEach((b) => b.setAttribute('aria-pressed', b.dataset.ink === color));
    cv.dataset.tool = tool;
    render();
  }
  function reset(w, h, initial = 'pointer') {
    cv.width = w;
    cv.height = h;
    saved = [];
    future = [];
    select(initial);
  }
  groups.forEach((b) => (b.onclick = () => select(b.dataset.tool)));
  palette.forEach((b) => {
    b.style.setProperty('--ink', b.dataset.ink);
    b.onclick = () => {
      color = b.dataset.ink;
      select(tool === 'pointer' ? 'pen' : tool);
    };
  });
  $('undoInk').onclick = () => {
    if (saved.length) future.push(saved.pop());
    render();
  };
  $('redoInk').onclick = () => {
    if (future.length) saved.push(future.pop());
    render();
  };
  $('clearInk').onclick = () => {
    saved = [];
    future = [];
    dot = current = null;
    render();
  };
  function coords(e) {
    const r = cv.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * cv.width,
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * cv.height,
    ];
  }
  cv.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || tool === 'pointer') return;
    cv.setPointerCapture(e.pointerId);
    if (tool === 'spot') dot = coords(e);
    else current = { tool, color, points: [coords(e)] };
    render();
  };
  cv.onpointermove = (e) => {
    if (!e.isPrimary) return;
    if (tool === 'spot') dot = coords(e);
    else if (current && cv.hasPointerCapture(e.pointerId)) {
      const p = coords(e);
      if (['arrow', 'rect'].includes(tool)) current.points[1] = p;
      else if (Math.hypot(...p.map((v, i) => v - current.points.at(-1)[i])) > 0.8) current.points.push(p);
    } else return;
    render();
  };
  cv.onpointerup = (e) => {
    if (!e.isPrimary) return;
    if (current) {
      saved.push(current);
      current = null;
      future = [];
    }
    if (e.pointerType !== 'mouse') dot = null;
    render();
  };
  cv.onpointerleave = () => {
    if (dot) {
      dot = null;
      render();
    }
  };
  cv.onpointercancel = () => {
    current = dot = null;
    render();
  };
  window.addEventListener('blur', () => {
    current = dot = null;
    render();
  });
  const bubble = $('camBubble');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  function geometry(w, h, cfg) {
    const size = Math.min(h * ({ s: 0.18, m: 0.25, l: 0.33 }[cfg.size] || 0.25), w * 0.38);
    const bw = cfg.shape === 'circle' ? size : (size * 4) / 3,
      m = Math.min(w, h) * 0.035;
    const pos = camera || [Number(cfg.pos[1] === 'r'), Number(cfg.pos[0] === 'b')];
    return { x: m + (w - 2 * m - bw) * pos[0], y: m + (h - 2 * m - size) * pos[1], bw, bh: size, m };
  }
  let options;
  function place(cfg, corner = false) {
    if (corner) camera = null;
    options = cfg;
    const w = cv.width,
      h = cv.height;
    const { x, y, bw, bh } = geometry(w, h, cfg);
    Object.assign(bubble.style, {
      left: (100 * x) / w + '%',
      top: (100 * y) / h + '%',
      width: (100 * bw) / w + '%',
      height: (100 * bh) / h + '%',
    });
  }
  let offset;
  bubble.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return;
    bubble.setPointerCapture(e.pointerId);
    const { x, y } = geometry(cv.width, cv.height, options),
      [cx, cy] = coords(e);
    offset = [cx - x, cy - y];
  };
  bubble.onpointermove = (e) => {
    if (!bubble.hasPointerCapture(e.pointerId)) return;
    const [x, y] = coords(e),
      { bw, bh, m } = geometry(cv.width, cv.height, options);
    camera = [
      clamp((x - m - offset[0]) / (cv.width - bw - 2 * m)),
      clamp((y - m - offset[1]) / (cv.height - bh - 2 * m)),
    ];
    place(options);
  };
  bubble.onkeydown = (e) => {
    const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    camera = (camera || [Number(options.pos[1] === 'r'), Number(options.pos[0] === 'b')]).map((v, i) =>
      clamp(v + step[i]),
    );
    place(options);
  };
  window.RecorderInk = {
    select,
    reset,
    place,
    geometry,
    glyph,
    draw(g) {
      if (current || dot || saved.length) g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height);
    },
  };
})();
