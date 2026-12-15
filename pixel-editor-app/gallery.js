// Мініатюри на сторінці проєктів складаються з тих самих кадрів, що й шаблон.
function spriteStrip(cels, w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w * cels.length;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  cels.forEach((f, i) => ctx.drawImage(draw(f, w, h), i * w, 0));
  const box = document.createElement('span');
  box.className = 'pixel-strip';
  box.setAttribute('aria-hidden', 'true');
  box.style.aspectRatio = w + '/' + h;
  canvas.style.width = cels.length * 100 + '%';
  canvas.style.animationTimingFunction = 'steps(' + cels.length + ')';
  box.append(canvas);
  return box;
}
function setupSpriteGallery(draw, open) {
  const shelf = document.getElementById('starter-shelf');
  for (const def of SpriteMotion.designs) {
    const project = SpriteMotion.starter(def.id);
    const card = document.createElement('button');
    card.dataset.starter = def.id;
    card.innerHTML =
      '<span class="cover"></span><strong>' +
      def.name +
      '</strong><small>' +
      SpriteMotion.names[def.motion] +
      ' · 8 кадрів</small>';
    card.firstChild.append(
      spriteStrip(
        project.frames.map((f) => f.pixels),
        24,
        24,
        draw,
      ),
    );
    card.onclick = () => open(SpriteMotion.starter(def.id));
    shelf.append(card);
  }
  const canvas = document.getElementById('meadow'),
    g = canvas.getContext('2d');
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const circle = (x, y, r, c) => {
    for (let i = -r; i <= r; i++) {
      const j = Math.round(Math.sqrt(r * r - i * i));
      rect(x - j, y + i, 2 * j + 1, 1, c);
    }
  };
  const sky = g.createLinearGradient(0, 0, 0, 66);
  sky.addColorStop(0, '#94dbf8');
  sky.addColorStop(1, '#fff7cb');
  rect(0, 0, 180, 96, sky);
  circle(127, 24, 15, '#fff4ba');
  circle(127, 24, 12, '#ffdb72');
  function cloud(x, y, n) {
    rect(x, y, 17 * n, 2 * n, '#ffffff');
    rect(x + 2 * n, y - 2 * n, 11 * n, 2 * n, '#ffffff');
    rect(x + 5 * n, y - 4 * n, 5 * n, 2 * n, '#ffffff');
    rect(x + 7 * n, y + 2 * n, 13 * n, n, '#e6fbff');
  }
  cloud(6, 26, 2);
  cloud(55, 14, 1);
  cloud(87, 30, 2);
  cloud(151, 10, 1);
  for (let x = 0; x < 180; x++) {
    const y = 46 + Math.round(6 * Math.sin(x / 10) + 4 * Math.cos(x / 21));
    rect(x, y, 1, 40, '#95c9be');
    const m = 58 + Math.round(5 * Math.sin(x / 14) - 7 * Math.cos(x / 23));
    rect(x, m, 1, 25, '#5faf99');
    rect(x, m, 1, 2, '#75c998');
  }
  function tree(x, y, size) {
    rect(x - 2, y, 5, 25, '#82455a');
    rect(x - 2, y, 2, 24, '#af6145');
    for (const [dx, dy, r] of [
      [-6, 3, 8],
      [6, 4, 8],
      [0, -6, 10],
    ]) {
      const cx = x + dx,
        cy = y + dy;
      circle(cx, cy, r + size, '#347966');
      circle(cx - 1, cy - 2, r + size - 1, '#69b857');
      circle(cx - 3, cy - 4, r + size - 3, '#aadb52');
      rect(cx - 4, cy - 7, 4, 2, '#e1f477');
    }
  }
  tree(20, 50, 2);
  tree(152, 49, 4);
  tree(177, 56, 1);
  for (let i = 0; i < 19; i++) {
    const x = (i * 37) % 180;
    if (x < 58 || x > 112) circle(x, 75 - (i % 4), 5 + (i % 5), i % 2 ? '#3d9468' : '#61b55a');
  }
  rect(0, 76, 180, 20, '#77c650');
  rect(0, 76, 180, 3, '#cbea65');
  rect(0, 88, 180, 8, '#50ac63');
  for (let i = 0; i < 79; i++)
    rect((i * 31) % 180, 77 + ((i * 7) % 18), 2 + (i % 4), 1, i % 2 ? '#b3df62' : '#358e59');
  for (let i = 0; i < 14; i++) {
    const x = (i * 37) % 180,
      y = 83 + ((i * 19) % 11);
    if (x > 55 && x < 115) continue;
    rect(x, y - 4, 1, 5, '#37835b');
    rect(x - 1, y - 5, 3, 3, i % 2 ? '#fff3bf' : '#fd9da0');
    rect(x, y - 4, 1, 1, '#ffb737');
  }
  rect(68, 80, 39, 2, '#3e9959');
  rect(74, 82, 27, 1, '#3e9959');
  const fox = SpriteMotion.starter('fox');
  canvas.parentElement.append(
    spriteStrip(
      fox.frames.map((f) => f.pixels),
      24,
      24,
      draw,
    ),
  );
}
