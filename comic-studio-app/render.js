'use strict';
const marks = [
  'Зоряний пил',
  'Серце',
  'Блискавка',
  'Ідея',
  'Поспіх',
  'Крапля',
  'Увага',
  'Конфеті',
  'Хмарка',
  'Подив',
  'Питання',
  'Сон',
];
const forms = ['speech', 'think', 'burst', 'box', 'caption', 'fx', 'sound', 'title'],
  types = ['Репліка', 'Думка', 'Вигук', 'Повідомлення', 'Підпис', 'Спалах', 'Звук', 'Заголовок'];
function dims(o) {
  if (isText(o))
    return [o.size, o.size * [0.45, 0.5, 0.6, 0.41, 0.275, 0.73, 0.38, 0.36][forms.indexOf(o.kind)]];
  if (o.kind === 'person') return [o.size * 0.8, o.size];
  if (o.kind === 'sticker') return [o.size, o.size];
  let [, , w, h] = picture(o).src;
  return [(o.size * w) / h, o.size];
}
function star(g, n, r, inner, ratio = 1) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    let t = (i * Math.PI) / n - Math.PI / 2,
      d = i % 2 ? inner : r;
    g.lineTo(Math.cos(t) * d, Math.sin(t) * d * ratio);
  }
  g.closePath();
}
function effect(g, n) {
  const ink = '#231737';
  g.lineWidth = 4;
  g.lineCap = g.lineJoin = 'round';
  function fill(c) {
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = ink;
    g.stroke();
  }
  function svg(p, c) {
    let path = new Path2D(p);
    g.fillStyle = c;
    g.fill(path);
    g.strokeStyle = ink;
    g.stroke(path);
  }
  if (n === 0) {
    for (let [x, y, r] of [
      [-13, 4, 32],
      [28, -25, 16],
      [24, 30, 11],
    ]) {
      g.save();
      g.translate(x, y);
      star(g, 4, r, r * 0.32);
      fill('#ffe055');
      g.restore();
    }
  }
  if (n === 1) svg('M0 41C-112 -37 -12 -61 0 -19C12 -61 112 -37 0 41Z', '#ff4768');
  if (n === 2) svg('M-8 -47 31 -47 4 -9 33 -9 -25 47 -9 9 -35 9Z', '#ffdc33');
  if (n === 3) {
    svg('M-13 20C-13 5-29 5-29 -13A29 29 0 1 1 29 -13C29 4 13 6 13 20Z', '#ffdf48');
    svg('M-14 20H14L11 38H-10Z', '#9dafff');
    svg('M-5 20L-11 -8 0 -1 11 -8 5 20M-12 29H12', 'transparent');
  }
  if (n === 4)
    for (let i = -1; i <= 1; i++) {
      g.save();
      g.translate(0, i * 21);
      svg('M-44 -7 44 0 -44 7Z', '#fff');
      g.restore();
    }
  if (n === 5) svg('M0 -46Q-53 32 0 42Q52 34 0 -46Z', '#52d9ff');
  if (n === 6) {
    star(g, 10, 49, 28);
    fill('#fb5754');
    star(g, 8, 32, 15);
    fill('#ffdf41');
  }
  if (n === 7)
    for (let j = 0; j < 19; j++) {
      g.save();
      g.rotate(2.4 * j);
      g.translate(0, 9 + ((j * 17) % 36));
      g.fillStyle = ['#f94878', '#ffdf30', '#33ece2', '#b9f'][j % 4];
      g.fillRect(-4, -6, 8, 12);
      g.restore();
    }
  if (n === 8)
    svg(
      'M-25 24C-57 24-48 -13-32 -10C-38 -40 4 -42 10 -23C20 -37 47 -23 35 -9C55 -8 51 23 28 24Z',
      '#fffbec',
    );
  if (n > 8) {
    g.font = '900 76px Comic';
    g.textAlign = 'center';
    g.lineWidth = 8;
    g.strokeStyle = ink;
    g.fillStyle = ['#ffdb16', '#ffffff', '#b0ebff'][n - 9];
    g.strokeText(['!!', '?', 'Z'][n - 9], 0, 29);
    g.fillText(['!!', '?', 'Z'][n - 9], 0, 29);
  }
}
function lettering(g, o, w, h) {
  let k = o.kind,
    letters = o.lower ? o.text : o.text.toLocaleUpperCase('uk-UA'),
    loud = ['sound', 'title'].includes(k),
    s = Math.ceil(w * (['fx', 'sound', 'title'].includes(k) ? 0.34 : k === 'caption' ? 0.146 : 0.132)),
    lines = [],
    max = w * (loud ? 0.98 : k === 'caption' ? 0.9 : k === 'burst' ? 0.63 : 0.79),
    height = h * (k === 'speech' ? 0.684 : k === 'burst' ? 0.57 : 0.75);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (; s >= 4; s--) {
    g.font =
      (o.font === 1 ? 'italic 800 ' : o.font === 2 ? '680 ' : '800 ') +
      s +
      'px ' +
      (o.font === 2 ? 'Commissioner' : 'Comic') +
      ', sans-serif';
    lines = [];
    for (let para of letters.split('\n')) {
      let l = '';
      for (let word of para.trim().split(/\s+/)) {
        if (!letters.includes('\n') && l && g.measureText(l + ' ' + word).width > max) {
          lines.push(l);
          l = '';
        }
        l += (l ? ' ' : '') + word;
      }
      lines.push(l);
    }
    if (lines.length * 1.035 * s <= height && lines.every((l) => g.measureText(l).width <= max)) break;
  }
  lines.forEach((l, i) => {
    let y = (i - (lines.length - 1) / 2) * s * 1.025 + s * 0.044;
    if (loud) {
      g.lineWidth = s * 0.145;
      g.strokeStyle = o.ink || '#18152c';
      g.strokeText(l, 0, y, max);
    }
    g.fillStyle = loud ? o.fill || inks[o.color] : o.ink || '#151427';
    g.fillText(l, 0, y, max);
  });
}
function balloon(g, o, w, h) {
  let k = o.kind,
    t = o.tail;
  g.lineJoin = 'round';
  g.lineWidth = Math.min(4, w / 40);
  g.strokeStyle = '#151427';
  g.fillStyle = o.fill || inks[o.color];
  g.beginPath();
  if (k === 'speech') {
    let side = t !== 0 && o.size > 310,
      a = Math.PI / 2 - t * (side ? 1.11 : 0.62);
    g.ellipse(0, 0, w / 2, h / 2, 0, a + 0.188, a + Math.PI * 2 - 0.188);
    g.lineTo(t * w * (side ? 0.575 : 0.408), h * (side ? 0.312 : t ? 0.645 : 0.78));
    g.closePath();
  } else if (k === 'think') {
    for (let i = 0; i < 16; i++) {
      let u = ((i - 0.5) * Math.PI) / 8,
        v = ((i + 0.5) * Math.PI) / 8;
      if (!i) g.moveTo(0.46 * w * Math.cos(u), 0.46 * h * Math.sin(u));
      g.quadraticCurveTo(
        w * 0.557 * Math.cos((i * Math.PI) / 8),
        h * 0.562 * Math.sin((i * Math.PI) / 8),
        0.46 * w * Math.cos(v),
        0.46 * h * Math.sin(v),
      );
    }
    g.closePath();
    for (let i = 0; i < 2; i++) {
      let r = (0.075 - 0.03 * i) * h,
        x = t * w * (0.25 + 0.09 * i),
        y = h * (0.584 + i * 0.158);
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, Math.PI * 2);
    }
  } else if (k === 'box') g.roundRect(-w / 2, -h / 2, w, h, 21);
  else if (k === 'caption') {
    g.transform(1, 0, -0.074, 1, 0, 0);
    g.rect(-w / 2, -h / 2, w, h);
  } else if (k === 'burst' || k === 'fx') {
    if (k === 'fx') g.rotate(-0.19);
    star(g, k === 'fx' ? 12 : 19, w * 0.526, w * 0.403, h / w);
  } else if (k === 'sound') g.rotate(-0.145);
  if (!['sound', 'title'].includes(k)) {
    g.save();
    g.shadowColor = '#13132b99';
    g.shadowOffsetY = 4;
    g.fill();
    g.restore();
    g.stroke();
  }
  lettering(g, o, w, h);
}
function renderPart(g, o) {
  let [w, h] = dims(o);
  g.save();
  g.globalAlpha = o.opacity ?? 1;
  g.rotate(((o.angle || 0) * Math.PI) / 180);
  if (o.flip) g.scale(-1, 1);
  if (isText(o)) balloon(g, o, w, h);
  else if (o.kind === 'person') {
    g.scale(h / 360, h / 360);
    drawAvatar(g, o.look);
  } else if (o.kind === 'sticker') {
    g.scale(w / 100, h / 100);
    effect(g, o.n);
  } else {
    let a = picture(o);
    g.drawImage(a.img, ...a.src, -w / 2, -h / 2, w, h);
  }
  g.restore();
}
function outline(r, round) {
  const [, , w, h, cut] = r,
    path = new Path2D();
  if (!cut) path.roundRect(0, 0, w, h, round);
  else {
    path.moveTo(cut === 1 ? 0 : 226, 0);
    path.lineTo(w, 0);
    path.lineTo(cut === 1 ? w - 226 : w, h);
    path.lineTo(0, h);
    path.closePath();
  }
  return path;
}
function paint(target = page, show = mark, p = P()) {
  let g = target.getContext('2d');
  g.setTransform(target.width / 1000, 0, 0, target.height / 768, 0, 0);
  g.fillStyle = p.paper;
  g.fillRect(0, 0, 1000, 768);
  rects(p).forEach((r, i) => {
    let [x, y, w, h] = r,
      f = p.frames[i],
      path = outline(r, p.round);
    g.save();
    g.translate(x, y);
    g.save();
    g.clip(path);
    backdrop(g, f, w, h);
    for (let o of f.parts) {
      g.save();
      g.translate(o.x * w, o.y * h);
      renderPart(g, o);
      g.restore();
    }
    g.restore();
    g.lineJoin = 'round';
    if (p.border) {
      g.lineWidth = p.border;
      g.strokeStyle = p.ink;
      g.stroke(path);
    }
    if (i === frame && show) {
      let o = O();
      g.strokeStyle = '#7946ff';
      g.fillStyle = 'white';
      g.lineWidth = 2.8;
      if (!o) {
        g.lineWidth = 5;
        g.stroke(path);
      } else {
        let [a, b] = dims(o);
        g.translate(o.x * w, o.y * h);
        g.rotate(((o.angle || 0) * Math.PI) / 180);
        g.strokeRect(-a / 2, -b / 2, a, b);
        for (let k of [-1, 1])
          for (let j of [-1, 1]) {
            g.beginPath();
            g.arc((k * a) / 2, (j * b) / 2, 7, 0, Math.PI * 2);
            g.fill();
            g.stroke();
          }
      }
    }
    g.restore();
  });
}
