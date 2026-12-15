// Жодних дозволів на реальну камеру або робочий стіл. Джерела тестові,
// компонування, кодування, завантаження та декодування виконує Chromium.
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';
const server = await startServer(),
  b = await launch(),
  errors = [];
try {
  const ctx = await b.newContext({ viewport: { width: 1340, height: 840 } });
  const p = await newPage(ctx, errors);
  p.setDefaultTimeout(7500);
  await p.addInitScript(() => {
    const devices = navigator.mediaDevices;
    const tracks = (window.tracks = []);
    function tone(freq) {
      const ac = new AudioContext(),
        osc = ac.createOscillator(),
        dst = ac.createMediaStreamDestination();
      osc.frequency.value = freq;
      osc.connect(dst);
      osc.start();
      const t = dst.stream.getAudioTracks()[0];
      tracks.push(t);
      return t;
    }
    function video(color) {
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 540;
      const g = c.getContext('2d');
      const stream = c.captureStream(25),
        v = stream.getVideoTracks()[0];
      let i = 0;
      const paint = () => {
        g.fillStyle = color;
        g.fillRect(0, 0, 960, 540);
        g.fillStyle = '#fff';
        g.fillRect(i++ % 940, 8, 20, 20);
        if (v.readyState === 'live') requestAnimationFrame(paint);
      };
      paint();
      tracks.push(v);
      return v;
    }
    devices.getDisplayMedia = async (opts) => {
      if (window.deny) throw new DOMException('cancel', 'NotAllowedError');
      window.screenTrack = video('#14489e');
      return new MediaStream([screenTrack, ...(opts.audio ? [tone(180)] : [])]);
    };
    devices.getUserMedia = async (opts) => new MediaStream([opts.video ? video('#02ca47') : tone(330)]);
  });
  await p.goto(server.url + '/screen-recorder');
  const click = (s) => p.click(s);
  const wait = (s) => p.waitForSelector(s);
  const shot = async (name) => {
    if (process.env.REC_SHOTS)
      await p.screenshot({ path: process.env.REC_SHOTS + '/' + name + '.png', fullPage: true });
  };
  const draw = async (id, x, y, x1, y1) => {
    const r = await p.locator(id).boundingBox();
    await p.mouse.move(r.x + r.width * x, r.y + r.height * y);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width * x1, r.y + r.height * y1, { steps: 8 });
    await p.mouse.up();
  };
  await step('Відмова від вибору і попередній перегляд без старту запису', async () => {
    await p.evaluate(() => (window.deny = true));
    await click('#chooseSource');
    await wait('#toast.show');
    await p.evaluate(() => (window.deny = false));
    await click('#chooseSource');
    await wait('#tools');
    assert.ok(await p.isVisible('#scrSetup'));
    await click('#optMic');
    await click('#optCam');
    await wait('#camBubble');
    await click('[data-pop=popCam]');
    await click('#segShape [data-v=rect]');
    await click('[data-pop=popCam]');
    await p.waitForTimeout(200);
    await draw('#camBubble', 0.5, 0.5, 0.5, 0.5);
    const bounds = await p.locator('#stage').boundingBox(),
      cam = await p.locator('#camBubble').boundingBox();
    await p.mouse.move(cam.x + cam.width / 2, cam.y + cam.height / 2);
    await p.mouse.down();
    await p.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.22, { steps: 8 });
    await p.mouse.up();
    assert.ok((await p.locator('#camBubble').boundingBox()).x < cam.x - 100);
    await shot('sources');
  });
  await step('Відлік можна скасувати, мікрофон і камеру можна вимикати під час запису', async () => {
    await click('#btnStart');
    await wait('#cancelCount');
    await click('#cancelCount');
    await wait('#scrSetup.on');
    await click('#segDelay [data-v="0"]');
    await click('#btnStart');
    await wait('#scrRec.on');
    await p.waitForFunction(() => window.ScreenRec.comp?.stats.frames >= 5);
    for (const id of ['liveMic', 'liveAudio', 'liveCam']) {
      await click('#' + id);
      assert.equal(await p.getAttribute('#' + id, 'aria-pressed'), 'false');
      await click('#' + id);
    }
  });
  await step('Малюнок можна скасувати і повторити, пауза зупиняє таймер', async () => {
    await click('[data-tool=pen]');
    await draw('#ink', 0.2, 0.5, 0.8, 0.5);
    await click('#undoInk');
    await click('#redoInk');
    await click('[data-tool=spot]');
    await p.locator('#ink').hover({ position: { x: 400, y: 130 } });
    await shot('recording');
    await click('#btnPause');
    const time = await p.textContent('#timer');
    await p.waitForTimeout(1200);
    assert.equal(await p.textContent('#timer'), time);
    await p.keyboard.press('p');
    await p.waitForTimeout(950);
    await p.evaluate(() => {
      screenTrack.stop();
      screenTrack.dispatchEvent(new Event('ended'));
    });
    await wait('#scrReview.on');
    await p.waitForFunction(() => document.getElementById('player').readyState >= 2);
    await shot('review');
    assert.ok(await p.evaluate(() => tracks.every((t) => t.readyState === 'ended')));
  });
  await step('У самому відео видно екран, зміщену камеру та позначку', async () => {
    const pixels = await p.evaluate(async () => {
      const v = document.getElementById('player');
      v.muted = true;
      await v.play();
      v.playbackRate = 3;
      await new Promise((resolve) => {
        v.onended = resolve;
        setTimeout(resolve, 3500);
      });
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 540;
      const g = c.getContext('2d');
      g.drawImage(v, 0, 0);
      return [
        [90, 390],
        [192, 118],
        [480, 270],
      ].map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]);
    });
    assert.ok(pixels[0][2] > 110, JSON.stringify(pixels));
    assert.ok(pixels[1][1] > 145, JSON.stringify(pixels));
    assert.ok(pixels[2][0] > 130, JSON.stringify(pixels));
    await click('#btnNew');
    await p.keyboard.press('Escape');
    assert.ok(await p.isVisible('#scrReview'));
    await p.fill('#fileName', 'Урок');
    const [dl] = await Promise.all([p.waitForEvent('download'), click('#btnDownload')]);
    assert.match(dl.suggestedFilename(), /^Урок\.(mp4|webm)$/);
    await click('#btnNew');
    await wait('#scrSetup.on');
  });
  await step('Камера на весь кадр та WebM', async () => {
    await click('[data-mode=camera]');
    await click('#chooseSource');
    await wait('#tools');
    await click('[data-pop=popQ]');
    await click('#segFormat [data-v=webm]');
    await click('#btnStart');
    await wait('#scrRec.on');
    await p.waitForTimeout(1050);
    await click('#btnStop');
    await wait('#scrReview.on');
    assert.equal(await p.textContent('#fileExt'), '.webm');
    assert.ok(
      await p.evaluate(
        () => ScreenRec.result.blob.size > 1000 && tracks.every((t) => t.readyState === 'ended'),
      ),
    );
  });
  await ctx.close();
  await step('Мобільна дошка, сенсорне малювання і збереження без доступу до екрана', async () => {
    const mobile = await b.newContext({
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
    });
    const q = await newPage(mobile, errors);
    q.setDefaultTimeout(6000);
    await q.addInitScript(() => {
      navigator.mediaDevices.getDisplayMedia = undefined;
    });
    await q.goto(server.url + '/screen-recorder');
    assert.equal(await q.getAttribute('body', 'data-mode'), 'board');
    assert.ok(await q.isDisabled('[data-mode=screen]'));
    await q.tap('#segDelay [data-v="0"]');
    await q.tap('#btnStart');
    await q.waitForSelector('#scrRec.on');
    await q.tap('#ink');
    await q.tap('#undoInk');
    await q.tap('#redoInk');
    assert.ok(await q.evaluate(() => document.body.scrollWidth === innerWidth));
    await q.waitForTimeout(520);
    await q.tap('#btnStop');
    await q.waitForSelector('#scrReview.on');
    await q.waitForFunction(() => document.getElementById('player').videoWidth > 0);
    await mobile.close();
  });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  server.close();
}
