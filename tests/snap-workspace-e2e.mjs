// node tests/snap-workspace-e2e.mjs
import assert from 'node:assert/strict';
import {startServer,launch,newPage,step} from './_harness.mjs';
const server = await startServer(), browser = await launch(), errors = [];
async function open(width,height,phone) {
  const ctx = await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone});
  const p = await newPage(ctx,errors);
  p.setDefaultTimeout(4000);
  await p.addInitScript(() => localStorage.setItem('snap_phone_hint','1'));
  await p.goto(server.url+'/snap-editor');
  await p.waitForFunction(() => window.SnapEdit);
  const buffer = await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 500;
    const g = c.getContext('2d'); g.fillStyle = '#707070'; g.fillRect(0,0,800,500);
    return c.toDataURL().split(',')[1];
  });
  await p.setInputFiles('#fileInput',{name:'test.png',mimeType:'image/png',buffer:Buffer.from(buffer,'base64')});
  await p.waitForSelector('#empty.hidden',{state:'attached'});
  return p;
}
const fits = async (p,sel) => assert.ok(await p.locator(sel).evaluate(e => e.clientWidth>0 && e.scrollWidth<=e.clientWidth+1),sel);
const settle = p => p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
try {
  const p = await open(1366,808,false);
  await step('швидкі налаштування відображаються в повній панелі',async () => {
    await p.locator('.quickEdit input[data-k=brightness]').evaluate(el => {
      el.value = '60'; el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await p.click('#allAdjust');
    assert.equal(await p.inputValue('#photoDock input[data-k=brightness]'),'60');
    await p.click('#btnUndo');
    assert.equal(await p.inputValue('#photoDock input[data-k=brightness]'),'0');
    await p.click('#btnRedo');
    assert.equal(await p.inputValue('.quickEdit input[data-k=brightness]'),'60');
  });
  await step('межа порівняння змінює перегляд, без позначок і без змін експорту',async () => {
    await p.click('#wipeBtn'); await settle(p);
    const values = () => p.evaluate(() => {
      const sample = c => [100,460,720].map(x=>c.getContext('2d').getImageData(x,250,1,1).data[0]);
      return [sample(document.querySelector('#canvas')),sample(SnapEdit.exportCanvas()),SnapEdit.S.objects.length];
    });
    const [preview,file] = await values();
    assert.equal(preview[0],112);
    assert.ok(preview[1]>132);
    assert.ok(file.every(x=>x===preview[1]));
    const r = await p.locator('#compareLine').boundingBox();
    await p.mouse.move(r.x+r.width/2,r.y+r.height/2);
    await p.mouse.down(); await p.mouse.move(r.x+155,r.y+r.height/2,{steps:4}); await p.mouse.up(); await settle(p);
    const [moved,saved,n] = await values();
    assert.equal(moved[1],112); assert.equal(n,0); assert.deepEqual(saved,file);
    await p.click('#wipeBtn');
  });
  await step('вузький ноутбук і великий екран без горизонтального гортання',async () => {
    for (const width of [768,1024,1280,1440]) {
      await p.setViewportSize({width,height:720});
      for (const tab of ['filters','adjust','effects']) {
        await p.click('[data-rtab='+tab+']');
        await fits(p,'[data-panel=marks]');
        await fits(p,'.ad-panel:not([hidden]) .dockBody');
        await fits(p,'.topbar');
        assert.ok(await p.isVisible('#btnUndo'));
      }
    }
    await p.click('[data-panel=effects] .dockNav button:last-child');
    assert.equal(await p.evaluate(() => document.activeElement.dataset.k),'sharpen');
    await p.click('#closeDock');
    assert.ok(await p.isVisible('#objs'));
  });
  await p.context().close();
  for (const [width,height] of [[320,640],[390,844],[844,390]]) {
    const m = await open(width,height,true);
    await step(width+' · нижні меню не зміщують фото й не виходять за екран',async () => {
      await settle(m);
      const rect = () => m.locator('#viewport').boundingBox();
      const before = await rect();
      for (const t of ['arrow','rect','text','step','blur','spot','highlighter','crop','select','line','ellipse','pen','eraser']) {
        await m.evaluate(t => SnapEdit.setTool(t),t);
        await fits(m,'#rail'); await fits(m,'#propbar');
        assert.deepEqual(await rect(),before,t);
        if (await m.isVisible('.moreProps')) {
          await m.tap('.moreProps'); await settle(m);
          await fits(m,'#propbar');
          assert.deepEqual(await rect(),before,t);
          await m.tap('#sheetShade',{position:{x:6,y:6}});
          assert.ok(await m.isHidden('#sheetShade'));
        }
      }
    });
    await step(width+' · поля й тінь відкриваються з видимою кнопкою закриття',async () => {
      await m.tap('#railAll'); await fits(m,'#toolGrid');
      await m.locator('#toolGrid button').filter({hasText:'Поля й тінь'}).tap();
      await m.waitForSelector('#pop.open');
      await fits(m,'#pop');
      await m.tap('#pop [data-f=pad] >> nth=1');
      await m.tap('#pop [data-dismiss]');
      assert.ok(await m.isHidden('#sheetShade'));
      assert.equal(await m.evaluate(()=>SnapEdit.S.objects.length),0);
    });
    await step(width+' · свайп закриває параметри, корекція і фільтри відкривають свої інструменти', async () => {
      await m.evaluate(() => SnapEdit.setTool('arrow'));
      await m.tap('.moreProps');
      await m.waitForTimeout(220);
      const r = await m.locator('.moreProps').boundingBox();
      const session = await m.context().newCDPSession(m);
      for (const [type,dy] of [['touchStart',0],['touchMove',35],['touchMove',70],['touchEnd',0]]) {
        await session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{id:1,x:r.x+40,y:r.y+20+dy}]});
      }
      await m.waitForSelector('#sheetShade',{state:'hidden'});
      await m.tap('#railFilters');
      await m.waitForSelector('.ap-filter');
      await m.tap('.ap-filter[data-f=warm]');
      const rect = await m.locator('#viewport').boundingBox();
      await m.tap('[data-ap=exit]');
      await m.tap('#railAdj');
      await m.waitForSelector('.ap-chip');
      assert.deepEqual(await m.locator('#viewport').boundingBox(),rect);
      await m.tap('[data-ap=exit]');
    });
    await m.context().close();
  }
  await step('без помилок у консолі',async () => assert.deepEqual(errors,[]));
} finally { await browser.close(); server.close(); }
