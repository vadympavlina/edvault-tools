import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer(), browser = await launch(), errors = [];
const url = server.url + '/image-convert';
const ready = p => p.waitForFunction(() => ImgConv.items.length && ImgConv.items.every(i => ['done','err'].includes(i.status)));
const fits = async (p,w) => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),w);
try {
  for(const width of [320,390,768,1366]){
    const phone = width < 900;
    const ctx = await browser.newContext({viewport:{width,height:width === 320 ? 640 : 844}, hasTouch:phone,isMobile:phone});
    const p = await newPage(ctx,errors);
    p.setDefaultTimeout(6500);
    p.on('response', res => { if(res.status() >= 400) errors.push(res.url()); });
    const press = s => phone ? p.tap(s) : p.click(s);
    await p.goto(url);
    await p.waitForFunction(() => window.ImgConv);
    await step(width+' · початковий екран, теми й приклад',async () => {
      await fits(p,width);
      await press('#themeBtn');
      await fits(p,width);
      await press('#example');
      await ready(p);
      await fits(p,width);
      assert.ok(await p.isVisible('#viewer'));
      await press('[data-mode="0"]');
      assert.equal(await p.inputValue('#splitRange'),'0');
      await press('[data-mode="50"]');
      await p.press('#splitRange','ArrowRight');
      assert.equal(await p.inputValue('#splitRange'),'51');
      await press('#expand');
      await press('#cmpZoom');
      await p.press('#fullRange','Home');
      assert.equal(await p.getAttribute('#cmpBox','aria-valuenow'),'0');
      await press('#cmpClose');
      await press('#themeBtn');
      await fits(p,width);
    });
    await step(width+' · вибір розміру та краю обрізання, історія і завантаження',async () => {
      if (phone) await press('#options');
      if (phone) await p.selectOption('#fastPreset','avatar');
      else await press('[data-preset=avatar]');
      await press('[data-anchor="5"]');
      await ready(p);
      await fits(p,width);
      assert.deepEqual(await p.evaluate(() => [ImgConv.settings.resize.x,ImgConv.items[0].out.w,ImgConv.items[0].out.h]),[100,512,512]);
      if (phone) await press('#closeDone');
      await press('#undo');
      assert.equal(await p.evaluate(() => ImgConv.settings.resize.x),50);
      await press('#redo'); await ready(p);
      assert.equal(await p.evaluate(() => ImgConv.settings.resize.x),100);
      const [download] = await Promise.all([p.waitForEvent('download'),press('#zipBtn')]);
      assert.match(download.suggestedFilename(),/Маяк\.jpg$/);
      assert.equal((await readFile(await download.path())).readUInt16BE(0),0xffd8);
    });
    await step(width+' · вибрати частину файлів для ZIP, відкрити інший, очистити список',async () => {
      await p.evaluate(() => ImgConv.addFiles([ImgConv.items[0].file,ImgConv.items[0].file]));
      await ready(p);
      await press('#nextFile');
      await press('.choose');
      assert.equal(await p.locator('.choose:checked').count(),2);
      const [download] = await Promise.all([p.waitForEvent('download'),press('#zipBtn')]);
      const bytes = await readFile(await download.path());
      assert.equal(bytes.readUInt16LE(bytes.length-12),2);
      assert.ok(bytes.toString().includes('Маяк (2).jpg'));
      await press('#selectAll');
      await press('#selectAll');
      assert.ok(await p.isDisabled('#zipBtn'));
      await press('#clearBtn');
      await press('#clearDialog [value=cancel]');
      assert.equal(await p.locator('.row').count(),3);
      await press('#clearBtn');
      await press('#clearDialog [value=clear]');
      await p.waitForSelector('#drop');
      assert.equal(await p.locator('.row').count(),0);
    });
    await ctx.close();
  }
  await step('Видалення активного файла та пошкоджений файл не зупиняють чергу',async () => {
    const ctx = await browser.newContext();
    const p = await newPage(ctx,errors);
    p.setDefaultTimeout(8000);
    await p.goto(url);
    await p.waitForFunction(() => window.ImgConv);
    await p.evaluate(async () => {
      const c = document.createElement('canvas');
      const blob = await new Promise(resolve => c.toBlob(resolve));
      const file = new File([blob],'correct.png',{type:'image/png'});
      const bad = new File(['no image'],'bad.png',{type:'image/png'});
      const observer = new MutationObserver(() => {
        if(ImgConv.items[0]?.status !== 'work') return;
        observer.disconnect();
        document.querySelector('[data-act=rm]').click();
      });
      observer.observe(document.querySelector('#list'),{childList:true});
      ImgConv.addFiles([file,bad,file]);
    });
    await ready(p);
    assert.deepEqual(await p.evaluate(() => ImgConv.items.map(i => i.status)),['err','done']);
    assert.ok(await p.isVisible('[data-act=retry]'));
    assert.ok(await p.isEnabled('#zipBtn'));
    await ctx.close();
  });
  await step('Консоль і ресурси без помилок',async () => assert.deepEqual(errors,[]));
} finally { await browser.close(); server.close(); }
