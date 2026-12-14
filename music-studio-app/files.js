'use strict';
function download(blob, ext) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob);
  a.href = url;
  a.download =
    song.title
      .replace(/[^а-яіїєґa-z0-9 _-]/gi, '')
      .trim()
      .slice(0, 55) + ext;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function blobUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
async function saveProject() {
  try {
    const data = JSON.parse(snap()),
      audio = voices.get(data.sample);
    data.sample = audio ? await blobUrl(wav(audio)) : null;
    download(new Blob([JSON.stringify({ edvaultMusic: 3, ...data })], { type: 'application/json' }), '.edmusic');
    shut();
  } catch {
    say('Не вдалося зберегти файл.');
  }
}
async function decodeClip(bytes) {
  unlock();
  const decoded = await ctx.decodeAudioData(bytes);
  const length = Math.min(decoded.duration, 8);
  const context = new OfflineAudioContext(1, Math.ceil(length * 44100), 44100),
    src = context.createBufferSource(),
    fade = context.createGain();
  src.buffer = decoded;
  src.connect(fade);
  fade.connect(context.destination);
  fade.gain.setValueAtTime(1, Math.max(0, length - 0.018));
  fade.gain.linearRampToValueAtTime(0, length);
  src.start();
  return context.startRendering();
}
async function readProject(file) {
  if (!file) return;
  try {
    if (file.size > 1600000) throw Error();
    const data = JSON.parse(await file.text());
    const int = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
    const valid = (a, len, ok) => Array.isArray(a) && a.length === len && a.every(ok);
    const sounds = data.edvaultMusic === 1 ? originals.slice() : data.sounds;
    if (
      ![1, 2, 3].includes(data.edvaultMusic) ||
      typeof data.title !== 'string' ||
      !int(data.bpm, 55, 180) ||
      !Array.isArray(sounds) ||
      !int(sounds.length, 7, MAX_TRACKS) ||
      !sounds.every((id, r) =>
        r === 6 ? id === 'voice' : bank.has(id) && (r > 6 || bank.get(id).pitched === r >= 3),
      ) ||
      !Array.isArray(data.bars) ||
      !int(data.bars.length, 1, MAX_BARS) ||
      !data.bars.every((b) =>
        valid(b, sounds.length, (row, r) => validLane(row, bank.get(sounds[r])?.pitched, data.edvaultMusic)),
      ) ||
      !valid(data.levels, sounds.length, (n) => int(n, 0, 100)) ||
      !valid(data.muted, sounds.length, (n) => typeof n === 'boolean')
    )
      throw Error();
    let sample = null,
      clip;
    if (data.sample) {
      if (typeof data.sample !== 'string' || !data.sample.startsWith('data:audio/wav;base64,')) throw Error();
      const bytes = Uint8Array.from(atob(data.sample.split(',')[1]), (c) => c.charCodeAt(0));
      clip = await decodeClip(bytes.buffer);
      sample = ++sampleID;
    }
    const { title, bpm, bars, levels, muted } = data;
    replaceSong({ title: title.slice(0, 44) || 'Мій трек', bpm, bars, levels, muted, sample, sounds });
    if (clip) voices.set(sample, clip);
    say('Проєкт відкрито');
  } catch {
    shut();
    say('Не вдалося відкрити проєкт. Обери файл .edmusic зі студії.');
  }
}
$('load').onchange = (e) => {
  readProject(e.target.files[0]);
  e.target.value = '';
};
$('project').onclick = () => {
  popup(
    'Мій проєкт',
    '<div class="inline"><input id="name" aria-label="Назва треку" maxlength="44"><button id="rename" class="primary">Готово</button></div><button id="save">' +
      icon('save') +
      'Зберегти проєкт</button><button id="open">' +
      icon('folder') +
      'Відкрити проєкт</button><button id="new">' +
      icon('plus') +
      'Новий трек</button><button id="color">' +
      icon('moon') +
      'Змінити тему</button><p>Збережи файл .edmusic перед закриттям студії. Він містить ноти, налаштування й доданий голос.</p>',
  );
  $('name').value = song.title;
  function rename() {
    const name = $('name').value.trim();
    if (name && song.title !== name) {
      remember();
      song.title = name;
      $('title').textContent = name;
    }
  }
  $('name').onkeydown = (e) => {
    if (e.key === 'Enter') $('rename').click();
  };
  $('rename').onclick = () => {
    rename();
    shut();
  };
  $('save').onclick = () => {
    rename();
    saveProject();
  };
  $('open').onclick = () => $('load').click();
  $('new').onclick = () => replaceSong(preset(-1));
  $('color').onclick = () => {
    $('theme').click();
    shut();
  };
};
$('export').onclick = () => {
  halt(false);
  popup(
    'Експорт треку',
    '<p>Збережи готовий звук для відео, гри або презентації. Гучність та вимкнені доріжки враховуються.</p><label for="copies">Кількість повторів</label><select id="copies">' +
      [1, 2, 4, 8]
        .filter((n) => n * size() * step() <= 120)
        .map(
          (n) =>
            '<option value="' + n + '">' + n + ' × трек · ' + (step() * size() * n).toFixed(1) + ' с</option>',
        )
        .join('') +
      '</select><button id="wav" class="primary">' +
      icon('download') +
      'Завантажити WAV</button><button id="save">' +
      icon('save') +
      'Зберегти проєкт .edmusic</button><p id="report" role="status"></p>',
  );
  $('save').onclick = saveProject;
  $('wav').onclick = async () => {
    const report = $('report'),
      btn = $('wav');
    if (
      !volume ||
      !song.bars.some((b) =>
        b.some((l, r) => song.levels[r] && !song.muted[r] && l.some(Boolean) && (r !== 6 || song.sample)),
      )
    ) {
      report.textContent = 'Трек без звуку. Додай ноти й перевір гучність мікшера.';
      return;
    }
    btn.disabled = true;
    report.textContent = 'Готуємо аудіо…';
    try {
      const blob = await bounce(+$('copies').value);
      if (!modal.open || !btn.isConnected) return;
      download(blob, '.wav');
      report.textContent = 'WAV готовий. Перевір завантаження браузера.';
    } catch {
      report.textContent = 'Не вдалося створити WAV. Спробуй менше повторів.';
    } finally {
      btn.disabled = false;
    }
  };
};
let micSession = 0;
function attach(clip) {
  remember();
  song.sample = ++sampleID;
  voices.set(song.sample, clip);
  song.muted[6] = false;
  if (!song.bars.some((b) => b[6].some(Boolean))) song.bars[page][6][0] = 1;
  shut();
  draw();
  say('Голос додано. Обери клітинки, де він має звучати.');
}
function voiceMenu() {
  halt(false);
  const session = ++micSession;
  let stream, recorder, tick, timeout;
  function release() {
    clearInterval(tick);
    clearTimeout(timeout);
    if (recorder?.state === 'recording') recorder.stop();
    stream?.getTracks().forEach((t) => t.stop());
  }
  popup(
    'Голос і звуки',
    '<p>Запиши коротку фразу, плеск або інший звук. Додамо до 8 секунд як окрему доріжку. Запис залишається на цьому пристрої.</p><button id="capture" class="primary">' +
      icon('mic') +
      'Почати запис</button><button id="upload">' +
      icon('folder') +
      'Вибрати аудіофайл</button>' +
      (song.sample
        ? '<button id="hear">Послухати запис</button><button class="danger" id="remove">Прибрати запис</button>'
        : '') +
      '<p id="micTip" role="status">Для запису потрібен дозвіл на мікрофон.</p>',
    () => {
      micSession++;
      release();
    },
  );
  const btn = $('capture'),
    tip = $('micTip');
  async function process(blob) {
    if (!blob || session !== micSession) return;
    tip.textContent = 'Обробка звуку…';
    try {
      if (blob.size > 12 * 1024 * 1024) {
        tip.textContent = 'Вибери аудіофайл до 12 МБ.';
        return;
      }
      const clip = await decodeClip(await blob.arrayBuffer());
      if (session === micSession) attach(clip);
    } catch {
      if (session === micSession)
        tip.textContent = 'Не вдалося прочитати звук. Спробуй короткий файл WAV або MP3.';
    } finally {
      btn.disabled = false;
      $('upload')?.removeAttribute('disabled');
    }
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    btn.disabled = true;
    tip.textContent = 'Цей браузер не дозволяє запис. Можна вибрати аудіофайл.';
  }
  btn.onclick = async () => {
    if (recorder?.state === 'recording') {
      release();
      return;
    }
    btn.disabled = true;
    $('upload').disabled = true;
    tip.textContent = 'Очікуємо дозвіл на мікрофон…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== micSession) {
        release();
        return;
      }
      const chunks = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (session !== micSession) return;
        release();
        btn.disabled = true;
        btn.textContent = 'Почати запис';
        process(new Blob(chunks, { type: recorder.mimeType }));
      };
      recorder.start();
      btn.disabled = false;
      btn.textContent = 'Завершити запис';
      const since = Date.now();
      const update = () =>
        (tip.textContent = 'Триває запис · ' + ((Date.now() - since) / 1000).toFixed(1) + ' з 8 с');
      update();
      tick = setInterval(update, 100);
      timeout = setTimeout(release, 8000);
    } catch {
      release();
      if (session !== micSession) return;
      btn.disabled = false;
      $('upload').disabled = false;
      tip.textContent = 'Доступу до мікрофона немає. Перевір дозвіл браузера або вибери файл.';
    }
  };
  $('upload').onclick = () => $('audioFile').click();
  $('audioFile').onchange = (e) => {
    process(e.target.files[0]);
    e.target.value = '';
  };
  if (song.sample) {
    $('hear').onclick = () => {
      resetBus();
      preview(6, 1, true);
    };
    $('remove').onclick = () => {
      remember();
      song.sample = null;
      song.bars.forEach((b) => b[6].fill(0));
      draw();
      shut();
    };
  }
}
$('mic').onclick = voiceMenu;
$('help').onclick = $('guide').onclick = () => {
  popup(
    'Як створити свій трек',
    '<p><b>1. Послухай.</b> Натисни ▶ або пробіл. Кожен такт містить 16 кроків. Числа над сіткою показують, що звучить зараз.</p><p><b>2. Збери біт.</b> Торкнися клітинки або проведи пальцем по ряду. Почни з бочки на кроках 1, 5, 9 і 13. Додай барабан на 5 і 13.</p><p><b>3. Додай мелодію.</b> Обери клавішу, потім торкнися порожньої клітинки в рядку піаніно, баса чи іншого мелодичного інструмента. Торкнися готової ноти, щоб вибрати її. Гумка під сіткою стирає вибраний звук.</p><p><b>Довга нота.</b> Проведи вправо від порожньої клітинки. Потягни правий край готової ноти, щоб подовжити або скоротити її. Кнопки «−» і «+» під сіткою змінюють довжину на один крок. Нота триває до наступної ноти або кінця такту.</p><p><b>Акорд.</b> Натисни «Акорд», зіграй До, Мі та Соль по черзі або вибери готовий акорд. Торкнися клітинки, щоб ці ноти прозвучали разом. Торкнися початку акорду, щоб додати до нього вибрані клавіші або зняти частину нот.</p><p><b>Перенеси або скопіюй.</b> Перетягни середину ноти чи акорду на вільне місце. Або вибери звук, натисни «Перенести» чи «Копіювати» й торкнися підсвіченої клітинки. Можна перейти в інший такт. Для ще однієї копії натисни «Вставити».</p><p>Якщо в режимі «Акорд» уже вибрано клавіші, притримай ноту, щоб вибрати її без змін. На ПК можна скопіювати звук через Ctrl+C, навести на клітинку та натиснути Ctrl+V. На Mac використовуй ⌘. Esc скасовує перенесення.</p><p>На вузькому екрані ноти позначено літерами. До — C, Ре — D, Мі — E, Фа — F, Соль — G, Ля — A, Сі — B.</p><p><b>4. Розвивай трек.</b> Торкнися назви або іконки доріжки й прослухай звуки. Вибери потрібний звук або додай нову доріжку. Кнопка + біля номера такту створює його копію. Значок із зірочками відкриває стилі, а мікрофон додає власний звук.</p><p><b>5. Збережи.</b> Експорт створює WAV або файл проєкту для подальших змін. Автозбереження немає.</p><button class="primary" id="ready">Спробувати</button>',
  );
  $('ready').onclick = shut;
};
window.addEventListener('pagehide', () => {
  shut();
  halt(false);
});
draw();
