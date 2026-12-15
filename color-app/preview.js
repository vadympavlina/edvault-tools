// Малюємо на одному полотні для попереднього перегляду та PNG.
function drawColorExample(canvas, kind, colors, textOn) {
  const g = canvas.getContext('2d');
  const [sky, light, accent, mid, dark] = colors;
  g.save();
  g.scale(canvas.width / 1000, canvas.height / 500);
  function rect(x, y, w, h, fill, radius = 0) {
    g.fillStyle = fill;
    if (!radius) return g.fillRect(x, y, w, h);
    g.beginPath(); g.roundRect(x, y, w, h, radius); g.fill();
  }
  function circle(x, y, r, fill) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
  }
  function path(d, fill) {
    g.fillStyle = fill; g.fill(new Path2D(d));
  }
  function label(str, x, y, size, fill, weight = 680) {
    g.font = weight + ' ' + size + 'px Commissioner, sans-serif';
    g.fillStyle = fill; g.fillText(str, x, y);
  }
  function gradient(y0, y1, ...stops) {
    const gr = g.createLinearGradient(0, y0, 0, y1);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    return gr;
  }
  function flower(x, y, scale, fill, center, count) {
    g.save(); g.translate(x, y); g.scale(scale, scale);
    for(let i = 0; i < count; i++){
      g.rotate(Math.PI * 2 / count);
      g.beginPath(); g.ellipse(0, 66, 36, 70, 0, 0, 2 * Math.PI);
      g.fillStyle = fill; g.fill();
    }
    circle(0, 0, 45, center); g.restore();
  }
  if(kind === 'poster'){
    rect(0, 0, 1000, 500, dark);
    flower(876, 44, 1.7, mid, sky, 10);
    flower(638, 372, 1.85, accent, light, 9);
    flower(982, 430, 1, sky, dark, 7);
    const ink = textOn(dark);
    label('ВИСТАВКА  /  01—15 ЧЕРВНЯ', 50, 78, 22, ink);
    label('Фестиваль', 44, 216, 87, ink);
    label('барв', 44, 308, 104, ink);
    rect(50, 388, 290, 62, light, 31);
    label('Вхід вільний   ↗', 90, 429, 28, textOn(light));
  } else if(kind === 'site'){
    const ink = textOn(sky);
    rect(0, 0, 1000, 500, sky);
    flower(66, 62, .21, accent, dark, 8);
    label('flora', 102, 75, 39, ink);
    label('Крамниця      Про нас      Кошик', 595, 70, 22, ink, 550);
    rect(42, 108, 916, 2, ink + '26');
    label('Сад удома', 46, 239, 82, ink);
    label('Підберіть рослину для своєї кімнати', 50, 294, 23, ink, 450);
    rect(50, 351, 258, 76, accent, 38);
    label('До каталогу   →', 83, 398, 25, textOn(accent));
    rect(555, 134, 401, 334, light, 40);
    path('M746 391Q744 202 566 209Q588 340 746 391M734 371Q776 149 941 188Q910 326 734 371', mid);
    path('M749 397Q612 195 773 125Q859 225 749 397M755 359Q847 268 944 337Q868 398 755 359', dark);
    path('M738 375Q616 270 574 333Q635 408 738 375', accent);
    path('M652 344H853L838 435Q833 455 810 455H695Q670 455 667 435Z', accent);
    rect(639, 338, 226, 38, mid, 13);
  } else {
    // Шари гір, води й силуетів мають різні ролі в палітрі.
    rect(0, 0, 1000, 340, gradient(0, 318, sky, light, '#fff0c9'));
    circle(686, 169, 102, '#fffce931');
    circle(686, 169, 76, '#fffbe3');
    path('M0 76Q112 68 148 93Q201 98 243 110H0M747 135Q778 117 806 118Q858 84 928 112L1000 103V135', '#ffffff55');
    path('M0 226L114 181L169 202L300 99L354 148L393 143L466 201L542 173L603 214L736 163L789 200L910 123L1000 159V355H0', accent);
    path('M114 181L169 202L300 99L239 193L218 184L107 267L0 270V226M393 143L373 180L338 167L300 99L354 148M910 123L858 211L789 200', '#fff0da66');
    path('M0 244L124 208L180 237L308 186L505 271L610 229L669 250L847 175L1000 257V335H0', mid);
    path('M0 210L180 302L347 245L531 317L729 267L875 286L1000 225V345H0', accent);
    rect(0, 319, 1000, 181, gradient(319, 500, light, sky, accent));
    for(let i = 0; i < 27; i++) {
      const x = 690 + Math.sin(i * 9.4) * i * 2;
      const w = (1.25 + Math.cos(i * 13)) * (52 - i);
      rect(x - w / 2, 320 + i * 5, w, 3, '#fff8d891', 2);
    }
    for(let i = 1; i <= 65; i++) rect((i * 163) % 966, 321 + i * 31 % 178, 12 + i % 5 * 11, 2, '#ffffff50');
    function tree(x, y, h, fill) {
      g.save(); g.translate(x, y); g.scale(h / 100, h / 100);
      path('M-2 0V-14L-23 -11L-12 -32L-20 -29L-9 -53L-15 -50L0 -100L15 -50L9 -53L20 -29L12 -32L23 -11L2 -14V0', fill);
      g.restore();
    }
    for(let i = 0; i < 80; i++){
      const x = i * 6;
      tree(x, 335 - (480 - x) ** 2 / 1960, (1 + Math.sin(i * 43) * .45) * (490 - x) * .135, mid);
      tree(1000 - x * .55, 353 - (480 - x) * .15, (1 + Math.sin(i * 33) * .5) * (490 - x) * .18, dark);
    }
    path('M0 202Q195 286 336 306L482 337L0 345', mid);
    path('M1000 262L865 310L725 354L1000 365', dark);
    // Вітрильник і птахи
    path('M532 375L567 302V375M574 315L606 375H574', '#fff9e5');
    path('M521 380H613L598 392H536Z M569 295H572V381H569', dark);
    path('M572 296L593 302L572 308', light);
    for(const [x,y,s] of [[498,99,1],[540,70,.65],[554,113,.55]]){
      g.save(); g.translate(x,y); g.scale(s,s);
      path('M-27 -10Q-4 -8 0 0Q9 -12 29 -15Q7 -6 0 8Q-5 -1 -27 -10', dark); g.restore();
    }
    path('M0 352L104 386L226 396L320 430L408 446L488 500H0M1000 379L910 418L810 427L637 500H1000', dark);
    for(const [x,y,h] of [[4,396,264],[63,406,185],[112,414,250],[166,423,146],[196,412,102],[264,426,90],[341,462,72],[895,444,141],[961,433,249],[824,451,76]]) tree(x,y,h,dark);
  }
  g.restore();
}
