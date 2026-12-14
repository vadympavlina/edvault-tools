'use strict';
// Real-time playback and WAV rendering share the same synthesizers and mix.
let ctx,
  bus,
  playing = false,
  repeat = true,
  recording = false,
  current = 0,
  anchor = 0,
  next = 0,
  interval,
  frame,
  cycleStart = 0,
  volume = 0.78;
const step = () => 15 / song.bpm;
const size = () => song.bars.length * 16;
const noises = new WeakMap();
function mixer(c, amount, beat = step()) {
  const input = c.createGain(),
    lim = c.createDynamicsCompressor(),
    master = c.createGain();
  lim.threshold.value = -13;
  lim.knee.value = 14;
  lim.ratio.value = 5;
  lim.attack.value = 0.004;
  lim.release.value = 0.12;
  input.connect(lim);
  lim.connect(master);
  master.gain.value = amount;
  master.connect(c.destination);
  const echo = c.createDelay(),
    send = c.createGain(),
    filter = c.createBiquadFilter();
  echo.delayTime.value = beat * 3;
  filter.frequency.value = 2300;
  send.gain.value = 0.16;
  echo.connect(filter);
  filter.connect(send);
  send.connect(input);
  send.connect(echo);
  return { input, echo, master };
}
function unlock() {
  if (!ctx) {
    ctx = new AudioContext();
    bus = mixer(ctx, volume);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => say('Торкнися відтворення ще раз.'));
}
function resetBus() {
  const old = bus;
  bus = mixer(ctx, volume);
  old.master.gain.setTargetAtTime(0, ctx.currentTime, 0.004);
  setTimeout(() => {
    old.master.disconnect();
    old.echo.disconnect();
  }, 60);
}
function synth(c, m, id, n, t, g, clip, hold = 0) {
  const out = c.createGain();
  out.gain.value = g / 100;
  out.connect(m.input);
  if (bank.get(id)?.pitched && n >= 48) out.connect(m.echo);
  const hz = 440 * Math.pow(2, (n - 69) / 12);
  function env(src, end, strength, attack = 0.003, delay = 0, sustain = 0) {
    const v = c.createGain(),
      start = t + delay;
    v.gain.setValueAtTime(0, start);
    v.gain.linearRampToValueAtTime(strength, start + attack);
    if (sustain) {
      // Sustain the oscillator, not the attack noise, through the requested steps.
      const release = start + sustain;
      v.gain.exponentialRampToValueAtTime(strength * 0.53, release - 0.025);
      v.gain.exponentialRampToValueAtTime(0.00008, release + 0.012);
    } else v.gain.exponentialRampToValueAtTime(0.00008, start + end);
    src.connect(v);
    v.connect(out);
  }
  function osc(type, f, end, level, attack = 0.003, to = 0) {
    const src = c.createOscillator();
    src.type = type;
    src.frequency.setValueAtTime(f, t);
    if (to) src.frequency.exponentialRampToValueAtTime(to, t + 0.087);
    env(src, end, level, hold ? Math.min(attack, hold * 0.5) : attack, 0, hold);
    src.start(t);
    src.stop(t + (hold ? hold + 0.025 : end + 0.01));
  }
  function noise(type, hz, end, level, delay = 0) {
    if (!noises.has(c)) {
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * 1.8), c.sampleRate),
        a = buf.getChannelData(0);
      let seed = 535;
      for (let j = 0; j < a.length; j++) {
        seed = (seed * 16807) % 2147483647;
        a[j] = seed / 1073741824 - 1;
      }
      noises.set(c, buf);
    }
    const src = c.createBufferSource(),
      f = c.createBiquadFilter();
    src.buffer = noises.get(c);
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = 0.7;
    src.connect(f);
    env(f, end, level, 0.001, delay);
    src.start(t + delay);
    src.stop(t + end + delay);
  }
  // Harmonics, onset and decay are per instrument. All sources are local Web Audio nodes.
  function harmonics(type, partials, len, attack = 0.004) {
    for (const [ratio, amp, tail = 1] of partials) {
      if (hz * ratio < c.sampleRate * 0.45) osc(type, hz * ratio, len * tail, amp, attack);
    }
  }
  switch (id) {
    case 'kick':
      osc('sine', 160, 0.49, 1.22, 0.002, 44);
      noise('highpass', 1300, 0.026, 0.25);
      break;
    case 'deep':
      osc('sine', 104, 0.99, 1.05, 0.006, 39);
      osc('triangle', 118, 0.19, 0.23, 0.002, 48);
      break;
    case 'punch':
      osc('triangle', 196, 0.3, 1.18, 0.001, 50);
      noise('lowpass', 4900, 0.035, 0.52);
      break;
    case 'tom':
      osc('sine', 188, 0.61, 0.87, 0.004, 108);
      osc('sine', 256, 0.31, 0.22);
      noise('bandpass', 720, 0.1, 0.45);
      break;
    case 'snare':
      noise('highpass', 1350, 0.23, 0.84);
      osc('triangle', 196, 0.16, 0.45, 0.002, 131);
      break;
    case 'clap':
      noise('bandpass', 1480, 0.083, 0.96);
      noise('bandpass', 2200, 0.084, 0.94, 0.012);
      noise('highpass', 980, 0.295, 0.72, 0.025);
      break;
    case 'rim':
      osc('triangle', 463, 0.13, 0.64);
      osc('sine', 876, 0.115, 0.43);
      noise('bandpass', 2900, 0.055, 0.68);
      break;
    case 'sticks':
      noise('highpass', 3200, 0.081, 0.79);
      osc('sine', 1320, 0.072, 0.51);
      break;
    case 'hat':
      noise('highpass', 7300, 0.102, 0.55);
      noise('bandpass', 10300, 0.07, 0.19);
      break;
    case 'open':
      noise('highpass', 5800, 0.54, 0.51);
      noise('bandpass', 8100, 0.31, 0.27);
      break;
    case 'shaker':
      noise('highpass', 4300, 0.18, 0.37);
      noise('bandpass', 6000, 0.16, 0.41, 0.039);
      break;
    case 'crash':
      noise('highpass', 4100, 1.72, 0.43);
      noise('bandpass', 6800, 0.88, 0.32);
      osc('sine', 3214, 0.52, 0.056);
      break;
    case 'bongo':
      osc('sine', 339, 0.38, 0.7, 0.002, 272);
      osc('triangle', 641, 0.13, 0.29);
      break;
    case 'cowbell':
      osc('square', 554, 0.29, 0.24);
      osc('square', 831, 0.26, 0.18);
      break;
    case 'wood':
      osc('sine', 800, 0.16, 0.58);
      osc('sine', 1304, 0.08, 0.33);
      noise('bandpass', 440, 0.13, 0.5);
      break;
    case 'zap':
      osc('triangle', 1940, 0.35, 0.54, 0.003, 97);
      break;
    case 'bass':
      osc('triangle', hz, 0.55, 0.56, 0.008);
      osc('sine', hz, 0.63, 0.35);
      osc('sine', hz * 2, 0.22, 0.12);
      break;
    case 'sub':
      harmonics(
        'sine',
        [
          [1, 0.93],
          [2, 0.14, 0.66],
        ],
        1,
        0.018,
      );
      break;
    case 'funk':
      osc('sawtooth', hz * 1.5, 0.205, 0.3, 0.002, hz);
      osc('sine', hz, 0.4, 0.6);
      break;
    case 'pick':
      harmonics(
        'triangle',
        [
          [1, 0.57],
          [2, 0.31, 0.6],
          [3, 0.12, 0.35],
        ],
        0.8,
      );
      noise('lowpass', 1940, 0.048, 0.12);
      break;
    case 'piano':
      harmonics(
        'sine',
        [
          [1, 0.43],
          [2.002, 0.19, 0.54],
          [3.005, 0.075, 0.29],
        ],
        1.25,
        0.008,
      );
      osc('triangle', hz * 1.002, 0.81, 0.12);
      break;
    case 'epiano':
      harmonics(
        'sine',
        [
          [1, 0.48],
          [1.003, 0.17],
          [3, 0.125, 0.38],
          [5, 0.06, 0.16],
        ],
        1.6,
        0.011,
      );
      break;
    case 'organ':
      harmonics(
        'sine',
        [
          [0.5, 0.11],
          [1, 0.29],
          [2, 0.15],
          [3, 0.11],
          [4, 0.055],
        ],
        1.88,
        0.047,
      );
      break;
    case 'keys':
      harmonics(
        'sine',
        [
          [1, 0.33],
          [2.02, 0.13, 0.5],
          [4.18, 0.13, 0.36],
        ],
        1.53,
      );
      break;
    case 'guitar':
      harmonics(
        'triangle',
        [
          [1, 0.43],
          [2.001, 0.21, 0.49],
          [3, 0.15, 0.29],
          [4, 0.078, 0.2],
        ],
        1.08,
      );
      noise('bandpass', 1890, 0.062, 0.13);
      break;
    case 'uke':
      harmonics(
        'triangle',
        [
          [1, 0.4],
          [2, 0.23, 0.61],
          [3, 0.14, 0.32],
        ],
        0.53,
      );
      noise('highpass', 2400, 0.045, 0.11);
      break;
    case 'harp':
      harmonics(
        'sine',
        [
          [1, 0.39],
          [2, 0.17, 0.43],
          [3, 0.11, 0.33],
          [4, 0.055, 0.24],
        ],
        1.92,
      );
      break;
    case 'kalimba':
      harmonics(
        'sine',
        [
          [1, 0.51],
          [2.78, 0.14, 0.19],
          [5.14, 0.096, 0.12],
        ],
        0.88,
      );
      break;
    case 'brass':
      harmonics(
        'sawtooth',
        [
          [1, 0.27],
          [1.005, 0.12],
          [2, 0.07, 0.8],
        ],
        0.78,
        0.039,
      );
      break;
    case 'flute':
      harmonics(
        'sine',
        [
          [1, 0.42],
          [2, 0.075, 0.85],
          [3, 0.04, 0.7],
        ],
        1.02,
        0.063,
      );
      noise('bandpass', 1750, 0.29, 0.053);
      break;
    case 'strings':
      harmonics(
        'triangle',
        [
          [1, 0.31],
          [0.994, 0.18],
          [1.007, 0.17],
          [2, 0.08],
        ],
        2.22,
        0.16,
      );
      break;
    case 'bells':
      harmonics(
        'sine',
        [
          [1, 0.29],
          [2.01, 0.095, 0.7],
          [2.77, 0.09, 0.45],
          [4.1, 0.055, 0.18],
        ],
        2.62,
      );
      break;
    case 'synth':
      harmonics('triangle', [[1, 0.36]], 0.56, 0.015);
      harmonics(
        'sine',
        [
          [0.997, 0.19],
          [2.001, 0.12, 0.7],
        ],
        0.64,
        0.017,
      );
      break;
    case 'chip':
      osc('square', hz, 0.25, 0.2);
      osc('triangle', hz * 0.5, 0.23, 0.14);
      break;
    case 'pad':
      harmonics(
        'sine',
        [
          [1, 0.35],
          [0.996, 0.19],
          [2.008, 0.095],
          [0.5, 0.09],
        ],
        2.85,
        0.21,
      );
      break;
    case 'lead':
      osc('sawtooth', hz, 0.54, 0.18, 0.016);
      osc('triangle', hz * 1.009, 0.59, 0.22);
      break;
    case 'voice':
      if (clip) {
        // A second trigger retriggers the sample, avoiding a stack of loud voice copies.
        if (m.clipEnd > t) m.clipSource.stop(t);
        const src = c.createBufferSource();
        src.buffer = clip;
        src.connect(out);
        src.start(t);
        m.clipSource = src;
        m.clipEnd = t + clip.duration;
      }
      break;
  }
}
function soundEvent(c, mix, track, r, value, time, steps = spanOf(value)) {
  const voicesAtStep = pitches(value);
  const gain = track.levels[r] / Math.sqrt(voicesAtStep.length || 1);
  const hold = steps > 1 ? (steps * 15) / track.bpm : 0;
  for (const n of voicesAtStep) synth(c, mix, track.sounds[r], n, time, gain, voices.get(track.sample), hold);
}
function fire(c, m, pos, t, track = song, resume = false) {
  const data = track.bars[Math.floor(pos / 16)],
    j = pos % 16;
  data.forEach((lane, r) => {
    if (track.muted[r] || !track.levels[r]) return;
    const from = resume ? startAt(lane, j) : j;
    if (lane[from]) soundEvent(c, m, track, r, lane[from], t, spanOf(lane[from]) - (j - from));
  });
}
function preview(r, n = chosen[r], force = false) {
  unlock();
  if (!song.muted[r] || force) soundEvent(ctx, bus, song, r, n, ctx.currentTime + 0.005);
}
const stamp = (secs) => Math.floor(secs / 60) + ':' + String(Math.floor(secs % 60)).padStart(2, '0');
function clock(pos) {
  $('time').textContent = stamp(pos * step());
  $('cursor').style.left = (100 * pos) / size() + '%';
  $('seek').value = Math.floor(pos);
}
function wave() {
  const len = size();
  $('total').textContent = '/ ' + stamp(Math.ceil(len * step()));
  $('seek').max = len - 1;
  let svg =
    '<defs><linearGradient id="grad"><stop stop-color="#8660f6"/><stop offset=".46" stop-color="#9b79fc"/><stop offset="1" stop-color="#4abedb"/></linearGradient></defs>';
  let lines = '';
  for (let i = 0; i < 120; i++) {
    const pos = (i * len) / 120,
      bar = song.bars[Math.floor(pos / 16)];
    const weight = bar.reduce(
      (sum, l, r) => sum + (!song.muted[r] && l[startAt(l, Math.floor(pos) % 16)] ? song.levels[r] / 100 : 0),
      0,
    );
    const h = Math.min(
      24,
      1.5 + Math.sqrt(weight) * 12 * (1 - (pos % 1) * 0.58) * (0.55 + Math.abs(Math.cos(i * 7.12)) * 0.73),
    );
    lines += 'M' + (i * 4 + 2) + ' ' + (28 - h) + 'v' + h * 2;
  }
  $('wave').innerHTML =
    svg + '<path d="' + lines + '" stroke="url(#grad)" stroke-width="2.6" stroke-linecap="round" opacity=".85"/>';
  clock(current);
}
function scheduler() {
  const now = ctx.currentTime;
  if (anchor + next * step() < now - 0.09) next = Math.max(next, Math.floor((now - anchor) / step()));
  while (anchor + next * step() <= now + 0.085) {
    if (!repeat && next >= size()) break;
    fire(ctx, bus, next % size(), Math.max(now, anchor + next * step()), song, next === cycleStart);
    next++;
  }
}
let last = -1;
function animate() {
  if (!playing) return;
  const pos = Math.max(cycleStart, (ctx.currentTime - anchor) / step());
  if (!repeat && pos >= size()) {
    halt();
    return;
  }
  current = Math.floor(pos) % size();
  if (current !== last && !paint) {
    last = current;
    const bar = Math.floor(current / 16),
      side = Math.floor((current % 16) / 8);
    if (bar !== page) {
      page = bar;
      grid();
      pages();
    }
    if (compact.matches && side !== half) {
      half = side;
      showHalf();
    }
    highlight();
  }
  clock(pos % size());
  frame = requestAnimationFrame(animate);
}
function transport() {
  decorate($('play'), playing ? 'pause' : 'play', playing ? 'Пауза (Пробіл)' : 'Відтворити (Пробіл)');
  $('noteRec').setAttribute('aria-pressed', recording);
  refreshGuide();
}
function start(pos = current) {
  unlock();
  clearInterval(interval);
  cancelAnimationFrame(frame);
  playing = true;
  current = clamp(pos, 0, size() - 1);
  last = -1;
  cycleStart = next = current;
  anchor = ctx.currentTime + 0.04 - current * step();
  scheduler();
  interval = setInterval(scheduler, 24);
  transport();
  animate();
}
function halt(reset = true) {
  clearInterval(interval);
  cancelAnimationFrame(frame);
  playing = false;
  recording = false;
  if (ctx) resetBus();
  if (reset) {
    current = page = half = 0;
    pages();
    grid();
    showHalf();
  }
  clock(current);
  transport();
  highlight();
}
function jump(pos) {
  current = clamp(pos, 0, size() - 1);
  page = Math.floor(current / 16);
  half = Math.floor((current % 16) / 8);
  grid();
  pages();
  showHalf();
  clock(current);
  if (playing) {
    resetBus();
    start(current);
  }
}
function setBpm(b) {
  song.bpm = clamp(Math.round(+b || 100), 55, 180);
  $('bpm').textContent = song.bpm;
  if (playing) {
    resetBus();
    start(current);
  }
  if (bus) bus.echo.delayTime.value = step() * 3;
  wave();
}
$('play').onclick = () => (playing ? halt(false) : start());
$('stop').onclick = () => halt();
$('loop').onclick = () => {
  repeat = !repeat;
  $('loop').setAttribute('aria-pressed', repeat);
  if (playing) {
    resetBus();
    start(current);
  }
  say(repeat ? 'Повтор увімкнено' : 'Один раз до кінця треку');
};
$('minus').onclick = () => {
  remember();
  setBpm(song.bpm - 1);
};
$('plus').onclick = () => {
  remember();
  setBpm(song.bpm + 1);
};
$('seek').oninput = (e) => jump(+e.target.value);
let prevVol = 78;
function level(n) {
  volume = n / 100;
  if (n > 0) prevVol = n;
  if (bus) bus.master.gain.setTargetAtTime(volume, ctx.currentTime, 0.008);
  $('gain').value = n;
  decorate($('sound'), n ? 'volume' : 'mute');
  if ($('master')) $('master').value = n;
}
$('gain').oninput = (e) => level(+e.target.value);
$('sound').onclick = () => level(volume ? 0 : prevVol);
$('noteRec').onclick = () => {
  if (recording) {
    halt(false);
    say('Ноти додано до доріжки');
    return;
  }
  remember();
  recording = true;
  if (!playing) start();
  transport();
  say('Грай на клавішах. Щоб завершити, знову натисни «Запис нот».');
};
function wav(buffer) {
  const samples = buffer.getChannelData(0),
    len = samples.length,
    a = new ArrayBuffer(44 + len * 2),
    v = new DataView(a);
  const tag = (k, s) => [...s].forEach((x, i) => v.setUint8(k + i, x.charCodeAt(0)));
  const u16 = (k, n) => v.setUint16(k, n, true),
    u32 = (k, n) => v.setUint32(k, n, true);
  tag(0, 'RIFF');
  u32(4, 36 + len * 2);
  tag(8, 'WAVEfmt ');
  u32(16, 16);
  u16(20, 1);
  u16(22, 1);
  u32(24, buffer.sampleRate);
  u32(28, buffer.sampleRate * 2);
  u16(32, 2);
  u16(34, 16);
  tag(36, 'data');
  u32(40, len * 2);
  for (let i = 0; i < len; i++) v.setInt16(44 + i * 2, Math.round(clamp(samples[i], -1, 1) * 32767), true);
  return new Blob([a], { type: 'audio/wav' });
}
async function bounce(copies) {
  const rate = 44100,
    count = size() * copies,
    duration = count * step();
  const offline = new OfflineAudioContext(1, Math.ceil(rate * duration), rate);
  const m = mixer(offline, volume);
  for (let i = 0; i < count; i++) fire(offline, m, i % size(), i * step());
  m.master.gain.setValueAtTime(volume, duration - 0.015);
  m.master.gain.linearRampToValueAtTime(0, duration);
  return wav(await offline.startRendering());
}
