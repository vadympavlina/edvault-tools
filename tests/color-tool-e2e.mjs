import {startServer, launch, newPage, step} from './_harness.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await launch(), server = await startServer(), errors = [];
const url = server.url + '/color-tool';
const tab = name => '.tab[data-tab="' + name + '"]';
const colors = p => p.evaluate(() => window.__colorTool.state.palette.map(c => c.hex));
async function checkPng(p, selector, width, height){
  const [download] = await Promise.all([p.waitForEvent('download'), p.click(selector)]);
  const data = await readFile(await download.path());
  assert.equal(data.toString('ascii', 1, 4), 'PNG');
  assert.equal(data.readUInt32BE(16), width);
  assert.equal(data.readUInt32BE(20), height);
}
try {
  for(const width of [320,390,768,1366]){
    const touch = width < 1000;
    const ctx = await browser.newContext({viewport:{width,height:844}, isMobile:touch, hasTouch:touch});
    const p = await newPage(ctx,errors);
    p.on('response', r => { if(r.status() >= 400) errors.push(r.url()); });
    p.setDefaultTimeout(3500);
    const press = selector => touch ? p.tap(selector) : p.click(selector);
    await p.goto(url);
    await step(width + ' · розділи у двох темах без горизонтальної прокрутки', async () => {
      for(let i=0;i<2;i++){
        for(const id of ['palette','contrast','gradient','image','picker']){
          await press(tab(id));
          assert.ok(await p.isVisible('section[data-tab="' + id + '"]'));
          assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),width,id);
        }
        await press('#theme-btn');
      }
      assert.equal(await p.locator('.picker-layout > .card').count(), 5);
    });
    await step(width + ' · колір, приклади та гармонія', async () => {
      const hex = '[data-f=hex]';
      await p.fill(hex,'#2ca');
      await p.press(hex,'Enter');
      assert.equal(await p.inputValue(hex),'#22CCAA');
      await p.selectOption('#format','rgb');
      assert.equal(await p.inputValue('[data-f=rgb]'),'rgb(34, 204, 170)');
      await p.selectOption('#format','hex');
      await p.press('#hue-bar','ArrowRight');
      assert.notEqual(await p.inputValue(hex),'#22CCAA');
      await p.press('#wheel','ArrowUp');
      await press('#top-save');
      assert.equal(await p.locator('.include-base input').isChecked(),true);
      await press('[data-x]');
      const pixels = new Set();
      for(const kind of ['site','poster','landscape']){
        await p.selectOption('#example-type',kind);
        pixels.add(await p.locator('#example').evaluate(c => c.toDataURL().slice(-2048)));
      }
      assert.equal(pixels.size,3);
      if(!touch) await checkPng(p,'#example-png',1600,800);
      await press('#harmony-seg [data-k=triadic]');
      await press('#harmony-to-palette');
      assert.equal((await colors(p)).length,3);
    });
    await step(width + ' · правки, історія, переміщення, блокування та генерація', async () => {
      await press('#pal-ideas button:nth-child(2)');
      const initial = await colors(p);
      await press('.edit-color');
      await p.fill('.edit-pair .input','#123456');
      await press('[data-ok]');
      assert.equal((await colors(p))[0],'#123456');
      await press('#pal-undo');
      assert.deepEqual(await colors(p),initial);
      await press('#pal-redo');
      await press('#gen-btn');
      assert.equal((await colors(p))[0],'#123456');
      await press('.edit-color');
      await press('#shift-next');
      assert.equal((await colors(p))[1],'#123456');
      await press('#pal-add');
      await p.fill('.edit-pair .input','#ff00ee');
      await press('[data-ok]');
      assert.equal((await colors(p)).at(-1),'#ff00ee');
      await press('.pal-col:last-child .edit-color');
      await press('#remove-color');
      assert.equal((await colors(p)).length,5);
    });
    await step(width + ' · збереження, градієнт і повторне відкриття', async () => {
      const saved = await colors(p);
      await press('#top-save');
      await p.fill('#lib-name','Море');
      await press('[data-ok]');
      await press(tab('gradient'));
      await press('#grad-palette');
      const css = await p.innerText('#grad-code');
      for(const hex of saved) assert.ok(css.includes(hex));
      if(!touch) await checkPng(p,'#grad-png',1920,1080);
      await p.reload();
      assert.equal(await p.innerText('#grad-code'),css);
      await press(tab('palette'));
      await press('#gen-btn');
      await press('.lib-item');
      assert.deepEqual(await colors(p),saved);
      await press('#pal-export');
      await press('[data-k=json]');
      assert.deepEqual(JSON.parse(await p.innerText('#ex-code')),saved);
      if(!touch) await checkPng(p,'#ex-png',1600,900);
      await p.keyboard.press('Escape');
      assert.ok(await p.isHidden('#modal'));
    });
    await step(width + ' · піпетка по зображенню та прозорі ділянки', async () => {
      await press(tab('image'));
      await press('#demo-photo');
      await p.waitForSelector('#extracted button');
      const canvas = p.locator('#img-canvas');
      const tap = x => canvas.tap({position:{x,y:12}});
      if(touch){ await tap(16); await tap(60); }
      else {
        await canvas.click({position:{x:24,y:20}});
        await canvas.click({position:{x:30,y:95}});
      }
      if(await p.isHidden('#picked-use')){
        const r = await canvas.boundingBox();
        await canvas.click({position:{x:r.width/2,y:r.height*.8}});
      }
      await press('#picked-use');
      const picked = await colors(p);
      assert.ok(picked.length >= 2 && picked.length <= 3);
      await press(tab('image'));
      const blank = await p.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
      await p.setInputFiles('#img-input',{name:'blank.png',mimeType:'image/png',buffer:Buffer.from(blank,'base64')});
      await p.waitForSelector('#img-to-palette:disabled');
      assert.deepEqual(await colors(p),picked);
    });
    await ctx.close();
  }
  await step('Сумісність зі старими палітрами, помилка запису, контраст', async () => {
    const ctx = await browser.newContext();
    const p = await newPage(ctx,errors);
    p.setDefaultTimeout(3000);
    await p.goto(url);
    await p.evaluate(() => {
      localStorage.setItem('edvault-saved-palettes', JSON.stringify([{id:'a',name:'Раніше',hex:'#aabbcc'}]));
    });
    await p.goto(url+'#palette=000000-ffffff');
    await p.waitForSelector('.lib-item');
    assert.equal(await p.innerText('.lib-name'),'Раніше');
    assert.deepEqual(await colors(p),['#000000','#ffffff']);
    await p.click('.lib-item');
    assert.equal((await colors(p)).length,5);
    await p.evaluate(() => { Storage.prototype.setItem = () => { throw Error('quota'); }; });
    await p.click('#top-save');
    await p.click('[data-ok]');
    assert.ok(await p.isVisible('#lib-name'));
    await p.keyboard.press('Escape');
    await p.click(tab('contrast'));
    await p.fill('#fg-hex','#000000');
    await p.fill('#bg-hex','#ffffff');
    assert.equal(await p.innerText('#ratio-num'),'21.00:1');
    await p.fill('#sample-text','Моя школа');
    assert.equal(await p.innerText('#preview-box h3'),'Моя школа');
    await ctx.close();
  });
  await step('Без помилок консолі й ресурсів', async () => assert.deepEqual(errors,[]));
} finally {
  await browser.close(); server.close();
}
