import { canvas, art, scene, stories, characters, props, settings } from './art.js';
import { spriteList } from './sprites.js';
import { Cell, isBlank, store } from './cells.js';
import { MAX_FRAMES, MAX_LAYERS } from './model.js';
import { modal, icon, toast, esc, $, $$ } from './ui.js';
import { pickFile } from '../../shared/savefile.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const asset = (id) => {
  const img = art(id);
  return { id, name: characters[id] || props[id], frame: () => img };
};
const paths = { line: 'Прямо', jump: 'Стрибок', wave: 'Хвилею', still: 'Без руху' };
const png = (c) =>
  c.convertToBlob
    ? c.convertToBlob()
    : new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(Error('PNG')))));
// Невеликі партії обмежують пікову пам’ять під час кодування кадрів.
async function bake(p, n, draw, progress) {
  const out = [];
  const c =
    typeof OffscreenCanvas === 'function' && OffscreenCanvas.prototype.convertToBlob
      ? new OffscreenCanvas(p.w, p.h)
      : canvas(p.w, p.h);
  const g = c.getContext('2d', { willReadFrequently: true });
  const batch = p.w * p.h > 1e6 ? 1 : 4;
  for (let j = 0; j < n; j += batch) {
    const group = [];
    for (let i = j; i < Math.min(n, j + batch); i++) {
      g.clearRect(0, 0, p.w, p.h);
      group.push(draw(g, i, c) === false ? null : png(c));
    }
    out.push(...(await Promise.all(group)));
    if (progress && !progress(out.length)) return [];
  }
  return out;
}
function plan(p, actor, path) {
  const img = actor.frame(),
    length = Math.min(p.w, p.h);
  const size = actor.crop ? 1 : (0.34 * length) / Math.max(img.width, img.height);
  const start = actor.crop || {
    x: p.w * 0.2,
    y: p.h * (path === 'jump' ? 0.7 : actor.id === 'bee' ? 0.32 : 0.56),
  };
  return {
    path,
    start,
    end: { x: start.x < p.w * 0.55 ? p.w * 0.8 : p.w * 0.2, y: p.h * (path === 'jump' ? 0.7 : 0.4) },
    size,
    scale: 100,
    n: Math.min(32, Math.max(4, Math.round(p.fps * (actor.count > 1 ? actor.total / 1000 : 1.5)))),
    flip: false,
  };
}
export function position(p, m, t, w, h) {
  const u = t * t * (3 - 2 * t);
  const y = m.start.y + (m.end.y - m.start.y) * u;
  const offset =
    m.path === 'jump' ? -0.36 * Math.sin(t * Math.PI) : m.path === 'wave' ? 0.14 * Math.sin(t * 2 * Math.PI) : 0;
  return {
    x: clamp(m.start.x + (m.end.x - m.start.x) * u, w / 2, p.w - w / 2),
    y: clamp(y + offset * p.h, h / 2, p.h - h / 2),
  };
}
function geometry(p, m, img) {
  const k = Math.min((m.size * m.scale) / 100, p.w / img.width, p.h / img.height);
  return [Math.round(img.width * k) || 1, Math.round(img.height * k) || 1];
}
function paint(g, p, actor, m, t, ms = 0) {
  const img = actor.frame(ms),
    [w, h] = geometry(p, m, img),
    a = position(p, m, t, w, h);
  g.save();
  g.imageSmoothingEnabled = !actor.pixel;
  g.translate(Math.round(a.x - w / 2), Math.round(a.y - h / 2));
  if (m.flip) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }
  g.drawImage(img, 0, 0, w, h);
  g.restore();
}
function story(i, p) {
  const [bg, id, title, path] = stories[i],
    actor = asset(id),
    m = plan(p, actor, path);
  m.n = 20;
  m.scale = 108;
  if (i === 1) {
    m.start.y = 0.72 * p.h;
    m.end.y = 0.25 * p.h;
    m.end.x = 0.66 * p.w;
  }
  return { bg: scene(bg, p.w, p.h), actor, m, title };
}
export function storyCards(el) {
  $$('[data-story]', el).forEach((btn, i) => {
    const p = { w: 480, h: 270 },
      { bg, actor, m } = story(i, p);
    bg.getContext('2d').resetTransform();
    m.scale = 157;
    paint(bg.getContext('2d'), p, actor, m, 0.45);
    btn.prepend(bg);
  });
}
function background(p, blob, id) {
  let layer = p.layers[0];
  if (!(layer.locked && layer.backdrop) && (layer.cells.size || layer.locked || layer.name !== 'Фон'))
    layer = p.addLayer('Тло', 0);
  layer.visible = true;
  layer.opacity = 1;
  layer.locked = true;
  layer.backdrop = true;
  layer.name = settings[id];
  for (const f of p.frames) layer.cells.set(f.id, Cell.fromBlob(blob));
}
export async function makeStory(i, p) {
  const { actor, bg, m, title } = story(i, p);
  p.title = title;
  p.layers[1].name = actor.name;
  while (p.frames.length < m.n) p.addFrame();
  background(p, await png(bg), stories[i][0]);
  const images = await bake(p, m.n, (g, j) => {
    const t = j / (m.n - 1);
    const [w, h] = geometry(p, m, actor.frame()),
      { x, y } = position(p, m, t, w, h);
    if (!i) {
      // Стиснення при відштовхуванні та приземленні, нахил під час стрибка.
      const squash =
        0.14 * Math.exp(-Math.pow((t - 0.06) * 19, 2)) + 0.16 * Math.exp(-Math.pow((t - 0.94) * 19, 2));
      g.save();
      g.translate(x, y + squash * h * 0.42);
      g.rotate(0.11 * Math.sin(2 * Math.PI * t));
      g.scale(1 + squash, 1 - squash);
      g.translate(-x, -y);
    } else if (i === 1) {
      for (let n = 0; n < 7; n++) {
        const k = (n + j * 0.5) % 7;
        g.fillStyle = 'rgba(255,231,164,' + (1 - k / 7) + ')';
        g.beginPath();
        g.arc(x - 55 - k * 14, y + 66 + k * 10, 10 - k, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      for (let n = 0; n < 3; n++) {
        const k = (j + n * 6) % 20;
        g.strokeStyle = '#ffffffaa';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x + 18 + k * 3, y - 50 - k * 7, 5 + k * 0.4, 0, Math.PI * 2);
        g.stroke();
      }
    }
    paint(g, p, actor, m, t);
    if (!i) g.restore();
  });
  images.forEach((img, j) => p.layers[1].cells.set(p.frames[j].id, Cell.fromBlob(img)));
  return p;
}

function crop(c) {
  const { width: w, height: h } = c;
  const data = c.getContext('2d').getImageData(0, 0, w, h).data;
  let x = w,
    y = h,
    r = 0,
    b = 0;
  for (let i = 3; i < data.length; i += 4)
    if (data[i]) {
      const a = (i >> 2) % w,
        v = Math.floor((i >> 2) / w);
      x = Math.min(x, a);
      y = Math.min(y, v);
      r = Math.max(r, a + 1);
      b = Math.max(b, v + 1);
    }
  if (r <= x) return;
  const img = canvas(r - x, b - y);
  img.getContext('2d').drawImage(c, -x, -y);
  return { crop: { x: (r + x) / 2, y: (b + y) / 2 }, frame: () => img };
}

export function studio({ getProject, S, stage, stop, struct, stale, thumbs }) {
  let imported = [];
  function prepare() {
    stop();
    stage.commitFloat();
    $('#side').classList.remove('open');
    return getProject();
  }
  function library(tab = 'characters', hint = '') {
    const p = prepare();
    const types = { characters: 'Герої', props: 'Предмети', settings: 'Фони', sprites: 'Мої спрайти' };
    const api = modal({
      cls: 'library',
      wide: true,
      title: 'Бібліотека',
      html: `
 <div class="an-tabs">${Object.entries(types)
   .map(([key, name]) => `<button data-tab="${key}">${name}</button>`)
   .join('')}</div>
 <p class="an-hint"></p><div class="an-assets"></div>
 <div class="sprite-load"><button class="btn outline" data-import>${icon('open', 17)}Відкрити JSON</button><a href="pixel-editor" target="_blank" rel="noopener">Спрайт-редактор ↗</a></div>`,
    });
    const el = api.el,
      grid = $('.an-assets', el);
    let sprites = [];
    function populate() {
      $$('[data-tab]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
      $('.sprite-load', el).hidden = tab !== 'sprites';
      grid.classList.toggle('scenes', tab === 'settings');
      grid.replaceChildren();
      let help = hint || 'Виберіть, кого додати. Далі можна налаштувати розмір і рух.';
      let items;
      if (tab === 'sprites') {
        let saved = [];
        try {
          saved = spriteList(JSON.parse(localStorage.getItem('edvault-sprites')));
        } catch {}
        sprites = [...imported, ...saved];
        help = sprites.length
          ? 'Виберіть спрайт. Його кадри відтворюватимуться під час руху.'
          : 'Збережіть героя у Спрайт-редакторі на цьому пристрої або відкрийте файл JSON із героями.';
        items = sprites.map((s, i) => [i, s.name]);
      } else {
        if (tab === 'settings') help = 'Фон з’явиться на всіх кадрах. Його можна замінити або скасувати зміну.';
        if (tab === 'props') help = 'Виберіть предмет і розмістіть його на сцені.';
        items = Object.entries({ characters, props, settings }[tab]);
      }
      $('.an-hint', el).textContent = help;
      hint = '';
      let page = 0;
      function more() {
        for (const [id, name] of items.slice(page, page + 18)) {
          const b = document.createElement('button');
          b.dataset.asset = id;
          b.innerHTML = '<span>' + esc(name) + '</span>';
          const img = tab === 'settings' ? scene(id, 400, 225) : tab === 'sprites' ? sprites[id].frame() : art(id);
          if (tab === 'sprites') img.style.imageRendering = 'pixelated';
          b.prepend(img);
          grid.append(b);
        }
        page += 18;
        if (page < items.length) {
          const next = document.createElement('button');
          next.textContent = 'Показати ще';
          next.onclick = () => {
            next.remove();
            more();
          };
          grid.append(next);
        }
      }
      more();
    }
    populate();
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.tab) {
        tab = b.dataset.tab;
        populate();
        return;
      }
      if (b.hasAttribute('data-import')) {
        const f = await pickFile('.json,application/json');
        if (!f) return;
        try {
          if (f.size > 16e6) throw Error();
          const next = spriteList(JSON.parse(await f.text()));
          if (!next.length) throw Error();
          imported = next;
          populate();
        } catch {
          toast('Не вдалося відкрити спрайти. Виберіть файл JSON зі Спрайт-редактора до 16 МБ.', 'bad');
        }
        return;
      }
      const id = b.dataset.asset;
      if (id == null || el.ariaBusy === 'true') return;
      if (tab === 'settings') {
        const l = p.layers[0],
          selected = p.layers[S.li];
        if (
          p.layers.length >= MAX_LAYERS &&
          !(l.locked && l.backdrop) &&
          (l.cells.size || l.name !== 'Фон' || l.locked)
        )
          return limit();
        el.ariaBusy = 'true';
        try {
          const blob = await png(scene(id, p.w, p.h));
          if (!el.isConnected || p !== getProject()) return;
          struct(() => {
            background(p, blob, id);
            S.li = p.layers.indexOf(selected);
            if (!S.li && p.layers.length > 1) S.li = 1;
            p.frames.forEach((f) => stale.add(f.id));
          });
          api.close();
        } catch {
          el.ariaBusy = 'false';
          toast('Не вдалося додати фон', 'bad');
        }
        return;
      }
      const actor = tab === 'sprites' ? sprites[id] : asset(id);
      api.close();
      motion(actor, tab);
    });
  }
  function limit() {
    toast('Уже є 8 шарів. Звільніть один, щоб додати новий.', 'bad');
  }
  async function motion(actor, tab) {
    const p = prepare(),
      fi = S.fi,
      li = S.li,
      layer = p.layers[li],
      source = p.frames[fi];
    await stage.prepare();
    if (p !== getProject() || fi !== S.fi || li !== S.li) return;
    if (!actor) {
      if (layer.locked || !layer.visible || !layer.opacity)
        return toast('Для руху виберіть видимий незаблокований шар.', 'bad');
      const c = layer.cells.get(source.id)?.view(),
        drawing = c && crop(c);
      if (!drawing)
        return library(
          'characters',
          'На шарі поки порожньо. Виберіть героя або закрийте бібліотеку й намалюйте свого.',
        );
      actor = { ...drawing, name: layer.name };
    }
    const reuse =
      !actor.crop &&
      li === p.layers.length - 1 &&
      layer.name === 'Персонаж' &&
      !layer.cells.size &&
      !layer.locked &&
      layer.visible &&
      layer.opacity === 1;
    if (!actor.crop && !reuse && p.layers.length >= MAX_LAYERS) return limit();
    const m = plan(p, actor, 'line');
    const base = canvas(p.w, p.h),
      front = canvas(p.w, p.h);
    stage.composeFrame(fi, base, { withBg: true, to: actor.crop ? li - 1 : Infinity });
    if (actor.crop) stage.composeFrame(fi, front, { from: li + 1 });
    let raf = 0,
      point = 'start',
      playing = false;
    const api = modal({
      title: 'Рух · ' + actor.name,
      wide: true,
      cls: 'motion',
      onClose: () => cancelAnimationFrame(raf),
      html: `
 <div class="an-move">
 <div class="an-picture"><canvas tabindex="0" aria-label="Місце героя. Використовуйте стрілки для переміщення."></canvas></div>
 <div class="an-points"><div class="an-tabs"><button data-point="start">1. Старт</button><button data-point="end">2. Фініш</button></div><button class="btn outline" data-preview></button></div>
 <div class="an-options">
 <label>Траєкторія<select data-path>${Object.entries(paths)
   .map(([id, name]) => `<option value="${id}">${name}</option>`)
   .join('')}</select></label>
 <label>Розмір <output></output><input type="range" data-scale min="10" max="220" step="5" value="100"></label>
 <label class="an-length">Кадри <output></output><input type="range" data-length min="2" max="48" value="${m.n}"></label>
 <button class="btn outline" data-mirror>${icon('sym', 16)}Віддзеркалити</button>
 </div></div>
 <p class="an-hint"></p>
 <div class="an-footer">${tab ? '<button class="btn" data-library>До бібліотеки</button>' : ''}<button class="btn primary" data-apply></button></div>`,
    });
    const el = api.el,
      q = (s) => $(s, el),
      cv = q('canvas');
    cv.width = p.w;
    cv.height = p.h;
    const g = cv.getContext('2d');
    const steps = () => (m.path === 'still' ? 1 : m.n);
    function timing() {
      let total = 0;
      const times = Array.from({ length: steps() }, (_, i) => {
        const ms = total;
        total += (1000 * (actor.crop && i ? 1 : p.frames[fi + i]?.hold || 1)) / p.fps;
        return ms;
      });
      return { times, total };
    }
    function at(t) {
      return position(p, m, t, ...geometry(p, m, actor.frame()));
    }
    function draw(i) {
      const behind =
        playing && !actor.crop && i > 0 ? thumbs.get(p.frames[Math.min(fi + i, p.frames.length - 1)].id) : null;
      g.drawImage(behind || base, 0, 0, p.w, p.h);
      g.globalAlpha = actor.crop ? layer.opacity : 1;
      if (playing) paint(g, p, actor, m, i / (steps() - 1), timing().times[i]);
      else {
        const moving = steps() > 1;
        if (moving) {
          g.globalAlpha *= 0.38;
          paint(g, p, actor, m, point === 'start' ? 1 : 0);
          g.globalAlpha = actor.crop ? layer.opacity : 1;
        }
        paint(g, p, actor, m, point === 'start' ? 0 : 1);
        if (moving) {
          const r = Math.max(
            Math.min(p.w, p.h) * 0.032,
            (12 * p.w) / Math.max(250, cv.getBoundingClientRect().width),
          );
          g.save();
          g.globalAlpha = 1;
          g.beginPath();
          for (let k = 0; k <= 40; k++) {
            const { x, y } = at(k / 40);
            g.lineTo(x, y);
          }
          g.strokeStyle = 'white';
          g.lineWidth = r * 0.42;
          g.stroke();
          g.setLineDash([r * 0.6, r * 0.6]);
          g.strokeStyle = '#3c43af';
          g.lineWidth = r * 0.23;
          g.stroke();
          g.setLineDash([]);
          for (const [j, key] of ['start', 'end'].entries()) {
            const { x, y } = at(j);
            g.fillStyle = key === point ? '#384ab7' : '#23284a';
            g.lineWidth = r * 0.16;
            g.strokeStyle = '#fff';
            g.beginPath();
            g.arc(x, y, r, 0, Math.PI * 2);
            g.fill();
            g.stroke();
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillStyle = 'white';
            g.font = 'bold ' + r * 1.28 + 'px sans-serif';
            g.fillText(j + 1, x, y);
          }
          g.restore();
        }
      }
      g.globalAlpha = 1;
      g.drawImage(front, 0, 0);
    }
    function refresh() {
      playing = false;
      cancelAnimationFrame(raf);
      const fixed = steps() === 1;
      if (fixed) point = 'start';
      $$('.an-points,.an-length', el).forEach((b) => (b.hidden = fixed));
      $$('[data-point]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.point === point));
      q('[data-preview]').innerHTML = icon('play', 16) + 'Перегляд';
      q('[data-mirror]').setAttribute('aria-pressed', m.flip);
      q('output').value = m.scale + '%';
      q('.an-length output').value = m.n + ' · ' + (timing().total / 1000).toFixed(1).replace('.', ',') + ' с';
      q('.an-hint').textContent = fixed
        ? 'Торкніться сцени, щоб поставити героя на цей кадр.'
        : 'Перетягніть точки 1 і 2 на сцені. ' +
          (actor.crop
            ? 'Додамо нові кадри після поточного.'
            : 'Рух почнеться з кадру ' + (fi + 1) + ' на окремому шарі.');
      q('[data-apply]').textContent = fixed ? 'Застосувати' : 'Оживити';
      draw();
    }
    function preview() {
      if (playing) return refresh();
      playing = true;
      q('[data-preview]').innerHTML = icon('pause', 16) + 'Зупинити';
      const start = performance.now(),
        { times, total } = timing();
      let last = -1;
      function tick(now) {
        const i = times.findLastIndex((t) => t <= (now - start) % total);
        if (i >= 0 && i !== last) {
          draw(i);
          last = i;
        }
        raf = requestAnimationFrame(tick);
      }
      tick(start);
    }
    const coords = (e) => {
      const b = cv.getBoundingClientRect();
      return { x: ((e.clientX - b.left) * p.w) / b.width, y: ((e.clientY - b.top) * p.h) / b.height };
    };
    function move({ x, y }) {
      const [w, h] = geometry(p, m, actor.frame());
      m[point] = { x: clamp(x, w / 2, p.w - w / 2), y: clamp(y, h / 2, p.h - h / 2) };
      refresh();
    }
    cv.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      cv.setPointerCapture(e.pointerId);
      const a = coords(e),
        dist = (i) => Math.hypot(a.x - at(i).x, a.y - at(i).y);
      if (steps() > 1 && Math.min(dist(0), dist(1)) < 0.16 * Math.min(p.w, p.h))
        point = dist(0) < dist(1) ? 'start' : 'end';
      move(a);
    };
    cv.onpointermove = (e) => {
      if (cv.hasPointerCapture(e.pointerId)) move(coords(e));
    };
    cv.onkeydown = (e) => {
      const delta = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!delta) return;
      e.preventDefault();
      const k = e.shiftKey ? 20 : 4;
      move({ x: m[point].x + delta[0] * k, y: m[point].y + delta[1] * k });
    };
    q('[data-path]').onchange = (e) => {
      m.path = e.target.value;
      refresh();
    };
    q('[data-scale]').oninput = (e) => {
      m.scale = +e.target.value;
      refresh();
    };
    q('[data-length]').oninput = (e) => {
      m.n = +e.target.value;
      refresh();
    };
    q('[data-mirror]').onclick = () => {
      m.flip = !m.flip;
      refresh();
    };
    q('[data-preview]').onclick = preview;
    $$('[data-point]', el).forEach(
      (b) =>
        (b.onclick = () => {
          point = b.dataset.point;
          refresh();
        }),
    );
    if (tab)
      q('[data-library]').onclick = () => {
        api.close();
        library(tab);
      };
    refresh();
    q('[data-apply]').onclick = async () => {
      const n = steps(),
        extra = actor.crop ? n - 1 : Math.max(0, fi + n - p.frames.length);
      if (p.frames.length + extra > MAX_FRAMES)
        return toast('Зменште кількість кадрів. Межа мультфільму — 600.', 'bad');
      refresh();
      const { times } = timing();
      el.ariaBusy = 'true';
      q('.md-body').inert = true;
      try {
        // Готуємо растрові кадри до зміни моделі. Скасування вікна не лишає частини руху.
        const apply = q('[data-apply]');
        apply.textContent = 'Створюємо…';
        const frames = await bake(
          p,
          n,
          (ctx, i, c) => {
            paint(ctx, p, actor, m, n === 1 ? 0 : i / (n - 1), times[i]);
            return !actor.pixel || !isBlank(c);
          },
          (done) => {
            apply.textContent = done + ' / ' + n;
            return el.isConnected && getProject() === p;
          },
        );
        if (!el.isConnected || p !== getProject() || p.frames[fi] !== source) {
          api.close();
          return;
        }
        if (!frames.some(Boolean)) throw Error();
        struct(() => {
          const target = actor.crop || reuse ? layer : p.addLayer(actor.name);
          target.name = actor.name;
          S.li = p.layers.indexOf(target);
          // На нових кадрах повторюємо решту сцени без зайвих копій полотна героя.
          for (let j = 0; j < extra; j++) {
            const orig = actor.crop ? source : p.frames.at(-1);
            const f = p.addFrame(actor.crop ? fi + j + 1 : p.frames.length);
            for (const l of p.layers) {
              const prev = l.cells.get(orig.id);
              if (l !== target && !store.isEmpty(prev)) l.cells.set(f.id, store.clone(prev));
            }
          }
          frames.forEach((blob, i) => {
            const id = p.frames[fi + i].id;
            if (blob) target.cells.set(id, Cell.fromBlob(blob));
            stale.add(id);
          });
        });
        api.close();
        toast(n === 1 ? 'Готово' : 'Натисніть «Грати», щоб побачити рух.', 'good', { ms: 1900 });
      } catch {
        el.ariaBusy = 'false';
        q('.md-body').inert = false;
        refresh();
        toast('Не вдалося створити кадри. Перевірте, чи видно героя.', 'bad');
      }
    };
  }
  return { library: () => library(), motion: () => motion() };
}
