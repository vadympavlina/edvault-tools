// node tests/snap-studio-e2e.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {startServer,launch,newPage,step} from './_harness.mjs';

const server = await startServer(), browser = await launch(), errors = [];
try {
  for (const [width,height] of [[1366,768],[320,640],[844,390]]) {
    const phone = width < 900;
    const ctx = await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone});
    const p = await newPage(ctx,errors);
    p.setDefaultTimeout(4500);
    await p.addInitScript(() => {
      localStorage.setItem('snap_phone_hint','1');
      // Перевіряємо корекцію без апаратного прискорення.
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        return type.includes('webgl') ? null : get.call(this,type,...args);
      };
    });
    await p.goto(server.url+'/snap-editor');
    await p.waitForFunction(() => window.SnapEdit);
    const tool = async (id,label) => {
      if (phone) {
        await p.tap('#railAll');
        await p.locator('#toolGrid button').filter({hasText:label}).tap();
      } else await p.click('.rb-panel[data-panel=marks] [data-tool="'+id+'"]');
    };
    await step(width+' · відкрити фото, змінити фільтр і зберегти його силу',async () => {
      const buffer = await p.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 800; c.height = 600;
        const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0,0,800,600);
        return c.toDataURL().split(',')[1];
      });
      const [chooser] = await Promise.all([p.waitForEvent('filechooser'),p.click('#empty [data-act=open]')]);
      await chooser.setFiles({name:'test.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')});
      await p.waitForSelector('#empty.hidden',{state:'attached'});
      if (phone) await tool('','Фільтри');
      else await p.click('[data-rtab=filters]');
      const prefix = phone ? '.ap-filter' : '.ad-f';
      await p.click(prefix+'[data-f=sunset]');
      await p.locator(phone ? '#apRange' : '#adAmt input').evaluate(el => {
        el.value=45;
        for (const name of ['input','change']) el.dispatchEvent(new Event(name,{bubbles:true}));
      });
      await p.click(prefix+'[data-f=alpine]');
      assert.equal(await p.evaluate(() => SnapEdit.S.adj.famt),.45);
      if (phone) await p.click('[data-ap=exit]');
      else await p.click('[data-rtab=marks]');
    });
    await step(width+' · маркер, овал, суцільне приховування, пропорції кадру',async () => {
      await tool('highlighter','Маркер');
      await p.click('[data-p=straight]');
      assert.ok(await p.evaluate(() => SnapEdit.S.styles.highlighter.straight));
      await tool('spot','Підсвітити');
      await p.click('[data-p=shape][data-v=oval]');
      await tool('blur','Приховати');
      await p.click('[data-v=cover]');
      await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const r = await p.locator('#canvas').boundingBox();
      await p.mouse.move(r.x+r.width*.4,r.y+r.height*.4);
      await p.mouse.down();
      await p.mouse.move(r.x+r.width*.6,r.y+r.height*.6,{steps:4});
      await p.mouse.up();
      assert.deepEqual(await p.evaluate(() => [...SnapEdit.exportCanvas().getContext('2d').getImageData(400,300,1,1).data]),[20,24,34,255]);
      await tool('crop','Обрізати');
      await p.selectOption('#cropRatio','4:5');
      await p.click('[data-p=cropApply]');
      assert.deepEqual(await p.evaluate(() => [SnapEdit.S.doc.w,SnapEdit.S.doc.h]),[480,600]);
    });
    await step(width+' · завантажити PNG, JPG і WebP, перевірити файл',async () => {
      for (const fmt of ['png','jpg','webp']) {
        await p.click('#exportBtn');
        await p.fill('#outName','Кадр');
        await p.click('[data-format='+fmt+']');
        await p.fill('#outW','240');
        assert.equal(await p.inputValue('#outH'),'300');
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('#exportModal .modal').scrollWidth <= innerWidth));
        const [d] = await Promise.all([p.waitForEvent('download'),p.click('#getFile')]);
        assert.equal(d.suggestedFilename(),'Кадр.'+fmt);
        const data = await readFile(await d.path());
        assert.equal(data.toString('hex',0,3),{png:'89504e',jpg:'ffd8ff',webp:'524946'}[fmt]);
        const dims = await p.evaluate(async ({b64,fmt}) => {
          const im = new Image(); im.src='data:image/'+(fmt==='jpg'?'jpeg':fmt)+';base64,'+b64;
          await im.decode(); return [im.width,im.height];
        },{b64:data.toString('base64'),fmt});
        assert.deepEqual(dims,[240,300]);
      }
    });
    await ctx.close();
  }
  await step('без помилок у консолі',async () => assert.deepEqual(errors,[]));
} finally { await browser.close(); server.close(); }
