'use strict';
// Stable IDs are also used in .edmusic files. Row 6 is reserved for the local recording.
const groups = [
  ['Барабани', 0, '#ef5369', { kick: 'Бочка', deep: 'Глибока бочка', punch: 'Електробочка', tom: 'Том' }],
  ['Акценти', 1, '#ec7b37', { snare: 'Барабан', clap: 'Оплески', rim: 'Обід', sticks: 'Палички' }],
  ['Тарілки', 2, '#da941c', { hat: 'Хай-хет', open: 'Відкритий хет', shaker: 'Шейкер', crash: 'Креш' }],
  ['Перкусія', 1, '#cf5952', { bongo: 'Бонго', cowbell: 'Дзвіночок', wood: 'Блок', zap: 'Лазер' }],
  ['Бас', 3, '#129d81', { bass: 'Бас', sub: 'Саббас', pick: 'Бас-гітара', funk: 'Фанк-бас' }],
  ['Клавішні', 4, '#4286f1', { piano: 'Піаніно', epiano: 'Електропіано', organ: 'Орган', keys: 'Челеста' }],
  ['Струни', 3, '#d88331', { guitar: 'Гітара', uke: 'Укулеле', harp: 'Арфа', kalimba: 'Калімба' }],
  ['Оркестр', 4, '#288eae', { brass: 'Труба', flute: 'Флейта', strings: 'Скрипки', bells: 'Дзвони' }],
  ['Електроніка', 5, '#8855e4', { synth: 'Синтезатор', chip: '8-біт', pad: 'Атмосфера', lead: 'Соло-синт' }],
];
const bank = new Map();
groups.forEach(([group, art, color, items], index) => {
  for (const [id, name] of Object.entries(items))
    bank.set(id, { id, name, group, art, color, pitched: index >= 4 });
});
const originals = ['kick', 'snare', 'hat', 'bass', 'piano', 'synth', 'voice'];
const colors = [
  '#f45871',
  '#ff9045',
  '#f8c337',
  '#12b591',
  '#458bf5',
  '#9160ef',
  '#ed61ae',
  '#229eb4',
  '#d968be',
  '#74812f',
  '#5572d2',
];
const MAX_TRACKS = colors.length,
  MAX_BARS = 16;
const soundName = (r) => (r === 6 ? 'Голос' : bank.get(song.sounds[r]).name);
const pitched = (r) => bank.get(song.sounds[r])?.pitched === true;
const visibleRows = () => song.sounds.map((_, i) => i).filter((i) => i !== 6 || song.sample);
const melodicRows = () => visibleRows().filter(pitched);
const newBar = (count) => Array.from({ length: count ?? song.sounds.length }, () => Array(16).fill(0));

// Each style has a harmony, instrument set, three drum patterns and three melodic phrases.
// Hex digits address the sixteen steps, and scale indices select notes of each chord.
const styles = [
  [
    'Сонячний грув',
    108,
    'Поп',
    'kick snare hat bass piano synth',
    [48, 43, 45, 41],
    '037ae 4c 02468acef',
    '037ac 0469ce 28bf',
    '00203 012102 1201',
  ],
  [
    'Місячна ніч',
    82,
    'Lo-fi',
    'deep rim shaker sub epiano flute',
    [45, 41, 48, 43],
    '07a 4c 26ae',
    '06a 06ae 3c',
    '002 0121 10',
  ],
  [
    'Неонове місто',
    126,
    'Денс',
    'punch clap open pick synth lead',
    [41, 43, 45, 45],
    '048c 4c 26adef',
    '26ae 037bd 0248ace',
    '0023 01210 1201021',
  ],
  [
    'Піксельний світ',
    144,
    'Аркада',
    'kick snare hat funk chip bells',
    [48, 45, 41, 43],
    '068b 4c 014689ce',
    '0268be 02468ace 0489cdf',
    '002030 01210232 1201021',
  ],
  [
    'Острів мрій',
    94,
    'Реггі',
    'kick rim shaker bass organ uke',
    [48, 41, 48, 43],
    '08a 8 02468ace',
    '03ab 26ae 478df',
    '0203 1212 02102',
  ],
  [
    'Нічний експрес',
    154,
    'Драм-н-бейс',
    'punch snare hat sub pad keys',
    [45, 43, 41, 40],
    '06a 4c 023568abcdf',
    '017ab 08 356abef',
    '00212 02 2120123',
  ],
  [
    'Під пальмами',
    104,
    'Тропікал',
    'kick clap shaker pick kalimba flute',
    [41, 48, 43, 45],
    '048c 4c 2367abef',
    '0368c 0368be 16bde',
    '02032 120210 21012',
  ],
  [
    'Краплі дощу',
    72,
    'Ембієнт',
    'deep wood shaker sub harp pad',
    [38, 45, 41, 43],
    '0 c 3a',
    '08 0269ce 08',
    '02 012321 12',
  ],
  [
    'Срібний диск',
    118,
    'Фанк',
    'kick clap hat funk epiano brass',
    [40, 45, 38, 43],
    '0378b 4c 024679ace',
    '03578bdf 369de 47bc',
    '03021032 12012 0221',
  ],
  [
    'Разом на сцені',
    132,
    'Рок',
    'punch snare open pick guitar organ',
    [43, 38, 40, 48],
    '029a 4c 02468ace',
    '02468ace 0368ace 28c',
    '00020003 0202302 120',
  ],
  [
    'Зоряна подорож',
    96,
    'Кіно',
    'tom crash sticks bass strings harp',
    [38, 41, 45, 43],
    '07abc 0 4c',
    '08c 08a 024678ace',
    '023 021 012321012',
  ],
  [
    'Ранкова кава',
    89,
    'Джаз',
    'deep rim shaker bass piano brass',
    [38, 43, 48, 45],
    '08 4c 0478cf',
    '048c 37ac 2bdf',
    '0123 1021 0210',
  ],
  [
    'Літній карнавал',
    112,
    'Латина',
    'kick bongo cowbell pick guitar flute',
    [45, 40, 41, 43],
    '06a 0369ce 048bc',
    '036ab 0369cf 479bc',
    '02032 120312 21012',
  ],
  [
    'Лазерний дощ',
    138,
    'Електро',
    'punch zap hat funk lead chip',
    [40, 48, 43, 38],
    '048c 4ace 26ae',
    '2367abef 014589cd 37bef',
    '03020302 02120213 01232',
  ],
  [
    'Під зорями',
    76,
    'Акустика',
    'wood sticks shaker bass uke kalimba',
    [48, 45, 41, 43],
    '08 4c 269e',
    '08a 02478ac 36ac',
    '002 0123012 2101',
  ],
  [
    'Теплий вініл',
    91,
    'Хіп-хоп',
    'deep clap hat sub epiano bells',
    [45, 45, 41, 40],
    '037ab 4c 02468abcde',
    '037ab 06ab 38f',
    '03002 1201 210',
  ],
];
function preset(idx) {
  const blank = idx < 0;
  const [title, bpm, , kit, roots, drums, melody, degrees] = styles[blank ? 0 : idx];
  const sounds = kit.split(' ').concat('voice');
  const bars = blank
    ? [newBar(7)]
    : roots.map((root, b) => {
        const bar = newBar(7);
        drums.split(' ').forEach((pattern, r) => {
          for (const ch of pattern) bar[r][parseInt(ch, 16)] = 1;
        });
        if (b === 3 && bpm >= 100) bar[1][14] = bar[1][15] = 1;
        const chord = [0, [38, 40, 45].includes(root) ? 3 : 4, 7, 12];
        const phrases = degrees.split(' ');
        melody.split(' ').forEach((pattern, r) => {
          [...pattern].forEach((ch, j) => {
            const phrase = phrases[r];
            const degree =
              r === 2 && b === 3 && j === pattern.length - 1
                ? 0
                : +phrase[(j + (r === 2 && b % 2 ? 1 : 0)) % phrase.length];
            bar[r + 3][parseInt(ch, 16)] = root + [-12, 12, 24][r] + chord[degree];
          });
        });
        return bar;
      });
  return {
    title: blank ? 'Новий трек' : title,
    bpm: blank ? 110 : bpm,
    sounds,
    bars,
    muted: sounds.map(() => false),
    levels: [85, 60, 48, 70, 78, 50, 85],
    sample: null,
  };
}
