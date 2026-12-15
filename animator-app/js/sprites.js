import { canvas } from './art.js';

// Спрайт-редактор зберігає індекси палітри як символи, починаючи з «1».
export function spriteList(data) {
  const source = Array.isArray(data) ? data : (data?.sprites ?? [data]);
  if (!Array.isArray(source)) return [];
  return source.map(sprite).filter(Boolean);
}
function sprite(s) {
  if (!s || typeof s !== 'object') return;
  const w = s.width || s.gridSize || 16,
    h = s.height || s.gridSize || 16;
  if (![w, h].every((n) => Number.isInteger(n) && n >= 1 && n <= 256)) return;
  const layers = s.v === 3 ? s.layers : [{ frames: s.frames ?? [s.pixels] }];
  if (!Array.isArray(layers) || layers.length > 32 || !layers.every((l) => Array.isArray(l?.frames))) return;
  const count = Math.max(0, ...layers.map((l) => l.frames.length));
  if (!count || count > 600 || w * h * count * layers.length > 8e6) return;
  const visible = layers.filter((l) => l.visible !== false && l.opacity !== 0);
  const valid = (f) =>
    typeof f === 'string'
      ? Array.isArray(s.palette) && f.length === w * h
      : Array.isArray(f?.pixels ?? f) && (f.pixels ?? f).length === w * h;
  if (!visible.some((l) => l.frames.some(valid))) return;
  const fps = Math.max(1, Math.min(60, Number(s.fps) || 8));
  const seq = Array.from({ length: count }, (_, i) => i);
  if (s.anim?.dir === 'rev') seq.reverse();
  if (s.anim?.dir === 'pp') seq.push(...seq.slice(1, -1).reverse());
  let total = 0;
  const ends = seq.map((i) => (total += Math.min(10000, Math.max(10, Number(s.anim?.durs?.[i]) || 1000 / fps))));
  const cache = new Map();
  function frame(ms = 0) {
    const i = seq[ends.findIndex((t) => t > ms % total)];
    if (cache.has(i)) return cache.get(i);
    const c = canvas(w, h),
      g = c.getContext('2d');
    for (const l of visible) {
      let a = l.frames[i];
      if (!valid(a)) continue;
      a = a.pixels ?? a;
      g.globalAlpha = Number.isFinite(l.opacity) ? Math.max(0, Math.min(1, l.opacity)) : 1;
      for (let j = 0; j < w * h; j++) {
        const color = typeof a === 'string' ? s.palette[a.charCodeAt(j) - 49] : a[j];
        if (typeof color !== 'string' || !/^#(?:[a-f0-9]{3}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(color)) continue;
        g.fillStyle = color;
        g.fillRect(j % w, Math.floor(j / w), 1, 1);
      }
    }
    cache.set(i, c);
    return c;
  }
  return { name: String(s.name || 'Спрайт').slice(0, 30), pixel: true, frame, count, total };
}
