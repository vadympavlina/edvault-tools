'use strict';
const title = () => $('#name').value.trim() || 'Мій комікс';
function download(blob, suffix) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = title().replace(/[\\/:*?"<>|]/g, '') + suffix;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const packageBook = () => ({
  edvaultComic: 1,
  title: title(),
  book,
  photos: photos.map(({ use, name, data }) => ({ use, name, data })),
});
function project() {
  try {
    let data = new Blob([JSON.stringify(packageBook())], { type: 'application/json' });
    download(data, '.edcomic');
    modal.close();
  } catch {
    msg('Не вдалося зберегти проєкт. Спробуйте ще раз.');
  }
}
function check(ok) {
  if (!ok) throw Error('Invalid comic');
}
const within = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
const index = (v, length) => Number.isInteger(v) && v >= 0 && v < length;
const list = (a, max) => Array.isArray(a) && a.length <= max;
const string = (s, len) => typeof s === 'string' && s.length <= len;
const color = (c) => typeof c === 'string' && /^#[\da-f]{6}$/i.test(c);
function checkLook(a) {
  check(string(a.name, 28));
  for (let k in shades) check(color(a[k]));
  for (let k in modes) check(index(a[k], modes[k].length));
}
function checkGradient(b) {
  check(color(b.start) && color(b.end) && index(b.pattern, patterns.length));
}
function validate(data) {
  const { book: b, photos: images } = data;
  check(
    data.edvaultComic === 1 &&
      string(data.title, 60) &&
      list(images, 60) &&
      list(b.pages, MAX_PAGES) &&
      b.pages.length &&
      list(b.people, 100) &&
      list(b.backgrounds, 100),
  );
  b.people.forEach(checkLook);
  b.backgrounds.forEach(checkGradient);
  let bytes = 0;
  for (let a of images) {
    check(
      ['scene', 'actor', 'thing'].includes(a.use) &&
        string(a.name, 40) &&
        string(a.data, 12e6) &&
        /^data:image\/(webp|png|jpeg);base64,[a-z0-9+/=]+$/i.test(a.data),
    );
    bytes += a.data.length;
  }
  check(bytes <= 48e6);
  for (let p of b.pages) {
    check(
      index(p.layout, layouts.length) &&
        color(p.ink) &&
        color(p.paper) &&
        within(p.round, 0, 100) &&
        within(p.border, 0, 12) &&
        list(p.frames, 6) &&
        p.frames.length >= rects(p).length,
    );
    for (let f of p.frames) {
      check(list(f.parts, MAX_PARTS));
      if (f.previous !== undefined)
        check(
          list(f.previous, 5) &&
            f.previous.length >= 4 &&
            f.previous.slice(0, 4).every((x) => within(x, 1, 1000)),
        );
      if (f.bg !== null && !index(f.bg, places.length)) {
        if ('photo' in f.bg) check(index(f.bg.photo, images.length));
        else checkGradient(f.bg);
      }
      for (let k of ['pan', 'tilt']) if (k in f) check(within(f[k], 0, 1));
      if ('scale' in f) check(within(f.scale, 1, 3));
      for (let o of f.parts) {
        check(
          within(o.size, 32, 1150) &&
            within(o.x, 0, 1) &&
            within(o.y, 0, 1) &&
            within(o.angle ?? 0, -180, 180) &&
            within(o.opacity ?? 1, 0.1, 1) &&
            (!('flip' in o) || typeof o.flip === 'boolean'),
        );
        if (o.base) check(list(o.base, 2) && within(o.base[0], 32, 1150) && within(o.base[1], 1, 1000));
        if (forms.includes(o.kind)) {
          check(
            string(o.text, 160) &&
              index(o.color, inks.length) &&
              [-1, 0, 1].includes(o.tail) &&
              index(o.font ?? 0, 3),
          );
          if ('fill' in o) check(color(o.fill));
          if ('ink' in o) check(color(o.ink));
        } else {
          check(!isText(o));
          if (o.kind === 'person') checkLook(o.look);
          else
            check(
              ['hero', 'photo', 'sticker', 'prop'].includes(o.kind) &&
                index(
                  o.n,
                  { hero: cast.length, photo: images.length, sticker: marks.length, prop: items.length }[
                    o.kind
                  ],
                ),
            );
        }
      }
    }
  }
}
async function decode(a) {
  let img = new Image();
  img.src = a.data;
  await img.decode();
  check(img.width * img.height <= 2100000);
  return { name: a.name, data: a.data, use: a.use, img, src: [0, 0, img.width, img.height] };
}
function install({ book: b, title: name }, images) {
  book = b;
  photos = images;
  $('#name').value = name;
  clipboard = null;
  historyList = [];
  future = [];
  propQuery = '';
  propScroll = 0;
  tab = 'heroes';
  category = '';
  modal.close();
  gotoPage(0);
  library();
}
async function unpack(data) {
  validate(data);
  await prepareProps(data.book);
  let images = [],
    pixels = 0;
  for (let a of data.photos) {
    let img = await decode(a);
    pixels += img.img.width * img.img.height;
    check(pixels <= 42000000);
    images.push(img);
  }
  install(data, images);
}
function confirmReplace(k) {
  showModal(
    'Замінити поточний комікс?',
    '<div class="menu"><p>Поточна чернетка в браузері буде замінена. Щоб повернутися до неї пізніше, спершу збережіть файл.</p>' +
      primary('save', 'Зберегти поточну роботу', 'down', 'border') +
      primary(k, k === 'newBook' ? 'Створити порожній комікс' : 'Вибрати файл .edcomic', 'folder') +
      '</div>',
  );
}
$('#open').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  try {
    check(file.size < 100e6);
    await unpack(JSON.parse(await file.text()));
    dirty();
    msg('Проєкт відкрито');
  } catch {
    modal.close();
    msg('Не вдалося відкрити .edcomic. Поточний комікс залишився без змін.');
  }
};
let uploading = 'actor';
function upload(use) {
  uploading = use;
  $('#file').click();
}
$('#file').onchange = async (e) => {
  let file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  const use = uploading,
    original = book,
    uri = URL.createObjectURL(file);
  try {
    check(
      ['image/png', 'image/webp', 'image/jpeg'].includes(file.type) && file.size < 16e6 && photos.length < 60,
    );
    let img = new Image();
    img.src = uri;
    await img.decode();
    check(img.width * img.height <= 30000000);
    let c = document.createElement('canvas'),
      s = Math.min(1, 1440 / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * s));
    c.height = Math.max(1, Math.round(img.height * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let a = await decode({
      name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Зображення',
      use,
      data: c.toDataURL('image/webp', 0.92),
    });
    check(
      a.data.length <= 12e6 &&
        photos.reduce((n, x) => n + x.data.length, a.data.length) <= 48e6 &&
        photos.reduce((n, x) => n + x.img.width * x.img.height, c.width * c.height) <= 42000000,
    );
    if (book !== original || (use !== 'scene' && F().parts.length >= MAX_PARTS))
      return msg('Оберіть інший кадр для фото.');
    let n = photos.push(a) - 1;
    if (use === 'scene') setBg({ photo: n });
    else put(actor(n, 0.5, 0.55, use === 'thing' ? 152 : 250, 'photo'));
    dirty();
    category = use === 'thing' ? 'Мої' : '';
    propQuery = '';
    propScroll = 0;
    library();
  } catch {
    msg('Виберіть менший PNG, JPG чи WebP або перевірте розмір бібліотеки.');
  } finally {
    URL.revokeObjectURL(uri);
  }
};
// One browser draft. Store photos once per write, outside the undo snapshots.
let db,
  pending = false,
  deadline,
  version = 0;
function database() {
  if (!db)
    db = new Promise((resolve, reject) => {
      let req = indexedDB.open('edvault-comic-studio', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('works');
      req.onsuccess = () => resolve(req.result);
      req.onerror = req.onblocked = () => reject();
    });
  return db;
}
async function draftIO(data) {
  let d = await database();
  return new Promise((resolve, reject) => {
    let tx = d.transaction('works', data ? 'readwrite' : 'readonly'),
      store = tx.objectStore('works');
    let req = data ? store.put(data, 'active') : store.get('active');
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () => reject();
  });
}
function dirty() {
  pending = true;
  version++;
  $('#saved').textContent = 'Збереження…';
  clearTimeout(deadline);
  deadline = setTimeout(flush, 450);
}
async function flush() {
  if (!pending) return;
  let v = version;
  pending = false;
  try {
    await draftIO(packageBook());
    if (v === version) $('#saved').textContent = 'Збережено в браузері';
  } catch {
    pending = true;
    db = null;
    $('#saved').textContent = 'Не збережено';
    msg('Браузер не зберіг зміни. Завантажте файл .edcomic.');
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush();
});
window.addEventListener('pagehide', flush);
function encoded(c, mime) {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject()), mime, 0.94));
}
// Each image is already fully typeset. Embed one JPEG per PDF page and reuse a single canvas.
async function makePDF(c, pages) {
  let chunks = [],
    offsets = [0],
    size = 0;
  function write(s) {
    chunks.push(s);
    size += typeof s === 'string' ? s.length : s.size;
  }
  function obj(id, s) {
    offsets[id] = size;
    write(id + ' 0 obj\n' + s + '\nendobj\n');
  }
  write('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(
    2,
    '<< /Type /Pages /Count ' +
      pages.length +
      ' /Kids [' +
      pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ') +
      '] >>',
  );
  for (let [i, p] of pages.entries()) {
    paint(c, false, p);
    let jpg = await encoded(c, 'image/jpeg'),
      id = 3 + i * 3,
      draw = 'q 750 0 0 576 0 0 cm /Pic Do Q\n';
    obj(
      id,
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 750 576] /Resources << /XObject << /Pic ' +
        (id + 2) +
        ' 0 R >> >> /Contents ' +
        (id + 1) +
        ' 0 R >>',
    );
    obj(id + 1, '<< /Length ' + draw.length + ' >>\nstream\n' + draw + 'endstream');
    offsets[id + 2] = size;
    write(
      id +
        2 +
        ' 0 obj\n<< /Type /XObject /Subtype /Image /Width 2000 /Height 1536 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
        jpg.size +
        ' >>\nstream\n',
    );
    write(jpg);
    write('\nendstream\nendobj\n');
  }
  const at = size;
  write('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (let o of offsets.slice(1)) write(String(o).padStart(10, '0') + ' 00000 n \n');
  write('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + at + '\n%%EOF\n');
  return new Blob(chunks, { type: 'application/pdf' });
}
async function output(k) {
  const c = document.createElement('canvas');
  c.width = 2000;
  c.height = 1536;
  const source = book;
  showModal('Готуємо файл', '<p class="menu">Зачекайте, будь ласка…</p>', 'busy');
  try {
    if (k === 'png') {
      paint(c, false);
      download(await encoded(c, 'image/png'), '-' + (idx + 1) + '.png');
    } else {
      let pdf = await makePDF(c, copy(book.pages));
      if (book === source) download(pdf, '.pdf');
    }
  } catch {
    msg('Не вдалося експортувати. Збережіть файл .edcomic та повторіть спробу.');
  } finally {
    c.width = 1;
    if (modal.classList.contains('busy')) modal.close();
  }
}
