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
  await step('Пресети на ПК відкриваються з панелі фото',async () => {
    await p.click('[data-rtab=filters]');
    await p.click('#openLooks');
    assert.ok(await p.isVisible('#lookName'));
    await p.click('#looksModal [data-close]');
  });
  await step('Точні значення корекції, скасування та гістограма',async () => {
    await p.click('[data-rtab=adjust]');
    await p.click('#tones summary'); await settle(p);
    const plot = () => p.evaluate(()=>document.querySelector('#rgbPlot').toDataURL());
    const start = await plot();
    const row = '#photoDock .ad-row[data-k=brightness]';
    await p.click(row+' output');
    await p.fill('.fineValue','-28'); await p.keyboard.press('Enter'); await settle(p);
    assert.equal(await p.inputValue(row+' input'),'-28');
    assert.notEqual(await plot(),start);
    await p.click(row+' output');
    await p.fill('.fineValue','80'); await p.keyboard.press('Escape');
    assert.equal(await p.inputValue(row+' input'),'-28');
    await p.focus(row+' input');
    await p.keyboard.press('Control+z');
    assert.equal(await p.inputValue(row+' input'),'60');
  });
  await step('Більше місця для фото без випадкового малювання',async () => {
    const size = async ()=>(await p.locator('#viewport').boundingBox()).width;
    const initial = await size();
    await p.click('#roomBtn'); await settle(p);
    assert.ok(await size()>initial+60);
    await p.mouse.move(420,320); await p.mouse.down(); await p.mouse.move(490,390); await p.mouse.up();
    assert.equal(await p.evaluate(()=>SnapEdit.S.objects.length),0);
    await p.click('#closeDock');
    assert.ok(await p.isVisible('#btnUndo'));
  });
  await step('Координати, розміри, вирівнювання і порядок позначок',async () => {
    await p.setViewportSize({width:1024,height:680});
    await p.evaluate(()=>{
      const E=SnapEdit;
      E.S.objects.push({id:'frame',type:'rect',x:160,y:100,w:150,h:80,width:3,color:'#ff4422',fill:'none'});
      E.S.selId='frame'; E.setTool('select'); E.commit(); E.render();
    });
    for(const [axis,value] of [['x','77'],['w','120']]){
      await p.fill('[data-axis='+axis+']',value); await p.keyboard.press('Enter');
    }
    assert.equal(await p.evaluate(()=>SnapEdit.S.objects[0].x),77);
    await p.locator('.alignTools button').nth(1).click();
    assert.equal(await p.evaluate(()=>SnapEdit.S.objects[0].x),340);
    await p.click('#copyItem');
    await p.click('[data-order=back]');
    assert.equal(await p.evaluate(()=>SnapEdit.S.objects[1].id),'frame');
    await p.click('#dropItem');
    await p.click('[data-obj=frame]');
    await fits(p,'#inspector');
  });
  await step('Навігатор переміщає кадр без редагування',async () => {
    await p.click('#zoomItem'); await settle(p);
    const state = () => p.evaluate(()=>[SnapEdit.S.view.x,SnapEdit.S.view.z,SnapEdit.S.hidx]);
    const before = await state();
    await p.click('#mapArea',{position:{x:6,y:6}});
    const after = await state();
    assert.ok(after[0]>before[0]);
    assert.deepEqual(after.slice(1),before.slice(1));
    await p.click('#toggleMap'); assert.ok(await p.isHidden('#mapImage'));
    await p.click('#fitItem'); assert.ok(await p.isHidden('#overview'));
  });
  await step('У вузькому вікні можна відкрити й закрити список позначок',async () => {
    await p.setViewportSize({width:768,height:650});
    await p.click('#menuBtn');
    assert.ok(await p.isHidden('#objs'));
    await p.click('#objToggle');
    await fits(p,'#inspector');
    await p.click('#menuBtn');
    await p.click('#objToggle');
    assert.ok(await p.isHidden('#objs'));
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
  const phone = await open(390,844,true);
  await step('Власний пресет зберігає корекцію, застосовується і скасовується',async () => {
    await phone.tap('#railFilters');
    await phone.tap('.openLooks');
    const save = async () => { await phone.fill('#lookName','Літо'); await phone.tap('#saveLook button'); };
    await save();
    assert.equal(await phone.locator('.applyLook').count(),0);
    await phone.tap('#looksModal [data-close]');
    await phone.tap('.ap-filter[data-f=warm]');
    await phone.tap('.openLooks');
    await save();
    await save();
    assert.equal(await phone.locator('.applyLook').count(),1);
    await phone.tap('.applyLook');
    await phone.waitForSelector('#looksModal',{state:'hidden'});
    await phone.evaluate(()=>SnapEdit.undo());
    await phone.tap('.openLooks');
    await phone.tap('.applyLook');
    assert.equal(await phone.evaluate(()=>SnapEdit.S.adj.fid),'warm');
    await phone.evaluate(()=>SnapEdit.undo());
    assert.notEqual(await phone.evaluate(()=>SnapEdit.S.adj.fid),'warm');
    await phone.tap('[data-ap=exit]');
  });
  await step('Перегляд до і після на телефоні не змінює експорт',async () => {
    await phone.evaluate(()=>SnapEdit.setAdj({brightness:.5},{commit:true}));
    await phone.tap('#focusBtn');
    await phone.tap('#splitView');
    await settle(phone);
    assert.ok(await phone.isVisible('#compareLine'));
    const [before,after,file] = await phone.evaluate(()=>{
      const pixel = (c,x)=>c.getContext('2d').getImageData(x,250,1,1).data[0];
      const c = document.querySelector('#canvas');
      return [pixel(c,100),pixel(c,700),pixel(SnapEdit.exportCanvas(),100)];
    });
    assert.equal(before,112); assert.ok(after>132); assert.equal(after,file);
    await phone.tap('#exitView');
    assert.ok(await phone.isHidden('#compareLine'));
  });
  await step('Центрування та зсув на 1 і 10 пікселів',async () => {
    await phone.evaluate(()=>{
      const E=SnapEdit;
      E.setTool('select');
      E.S.objects.push({id:'a',type:'rect',x:100,y:100,w:100,h:60,color:'#ef4444',width:4,fill:'none'});
      E.S.selId='a'; E.commit(); E.render();
    });
    await phone.tap('[data-mark=position]');
    await phone.tap('[data-mark=center]');
    await phone.tap('[data-shift="1,0"]');
    await phone.tap('[data-mark=unit]');
    await phone.tap('[data-shift="0,-1"]');
    assert.deepEqual(await phone.evaluate(()=>{const {x,y}=SnapEdit.S.objects[0];return [x,y];}),[351,210]);
    await phone.tap('[data-mark=back]');
    await phone.tap('[data-mark=delete]');
    assert.equal(await phone.evaluate(()=>SnapEdit.S.objects.length),0);
  });
  await step('Овальна заливка приховує центр і залишає кути прозорими',async () => {
    await phone.evaluate(()=>{
      const E=SnapEdit;
      E.S.objects.push({id:'mask',type:'blur',mode:'cover',strength:16,x:200,y:100,w:300,h:300});
      E.S.selId='mask'; E.setTool('blur'); E.commit(); E.render();
    });
    await phone.tap('.moreProps');
    await phone.tap('[data-p=mask][data-v=oval]');
    const [corner,center] = await phone.evaluate(()=>{
      const c=SnapEdit.exportCanvas().getContext('2d');
      return [[201,101],[350,250]].map(([x,y])=>c.getImageData(x,y,1,1).data[0]);
    });
    assert.ok(corner>132); assert.equal(center,20);
  });
  await phone.context().close();
  for (const mobile of [false,true]) {
    const editor=await open(mobile?390:1280,mobile?844:800,mobile);
    const mode=mobile?'Телефон':'ПК';
    const click=selector=>mobile?editor.tap(selector):editor.click(selector);
    const point=(x,y)=>editor.evaluate(([x,y])=>{
      const r=document.querySelector('#canvas').getBoundingClientRect();
      return [r.left+r.width*x/800,r.top+r.height*y/500];
    },[x,y]);
    const objects=()=>editor.evaluate(()=>SnapEdit.S.objects);
    const tapAt=async(x,y)=> {
      const pt=await point(x,y);
      if (mobile) await editor.touchscreen.tap(...pt);
      else await editor.mouse.click(...pt);
    };
    const drag=async(x,y,u,v)=>{
      const a=await point(x,y), b=await point(u,v);
      if (mobile) {
        const session=await editor.context().newCDPSession(editor);
        for (const [type,pt] of [['touchStart',a],['touchMove',b],['touchEnd',null]]) {
          await session.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt[0],y:pt[1],id:1}]:[]});
        }
        await session.detach();
      } else {
        await editor.mouse.move(...a); await editor.mouse.down();
        await editor.mouse.move(...b,{steps:6}); await editor.mouse.up();
      }
      await settle(editor);
    };
    await step(mode+' · вибір двох об’єктів та вирівнювання без зміни третього',async()=>{
      await editor.evaluate(()=>{
        const E=SnapEdit;
        for (const [i,x] of [100,350,600].entries()) E.S.objects.push({
          type:'rect',id:'rect'+i,x,y:100+i*90,w:90,h:70,fill:'solid',color:'#ff4422',width:4
        });
        E.commit();E.render();
      });
      await click(mobile?'#rail [data-tool=select]':'#ribbon [data-tool=select]');
      if (mobile) await click('#propbar [data-pick=multi]');
      await tapAt(145,135);
      if (!mobile) await editor.keyboard.down('Shift');
      await tapAt(395,225);
      if (!mobile) await editor.keyboard.up('Shift');
      await click('#propbar [data-pick=align]');
      await editor.locator('#alignGrid button').nth(3).click();
      assert.deepEqual((await objects()).map(o=>o.y),[100,100,280]);
      await fits(editor,'#propbar');
    });
    await step(mode+' · групування, перетягування, скасування та незалежна копія',async()=>{
      const before=await editor.evaluate(()=>SnapEdit.exportCanvas().toDataURL());
      if (mobile) await click('#propbar [data-pick=group]');
      else await editor.keyboard.press('Control+g');
      const [a,b,c]=await objects();
      assert.ok(a.groupId && a.groupId===b.groupId && !c.groupId);
      assert.equal(await editor.evaluate(()=>SnapEdit.exportCanvas().toDataURL()),before);
      await drag(145,135,215,205);
      const [d,e,f]=await objects();
      assert.ok(d.x>a.x+50 && d.y>a.y+50);
      assert.ok(Math.abs(d.x-a.x-(e.x-b.x))<.001 && d.y===e.y);
      assert.deepEqual(f,c);
      await editor.evaluate(()=>SnapEdit.undo());
      assert.deepEqual(await objects(),[a,b,c]);
      await click(mobile?'#markPad [data-mark=copy]':'#copyItem');
      const copies=await objects();
      assert.equal(copies.length,5);
      assert.ok(copies[3].groupId!==a.groupId && copies[3].groupId===copies[4].groupId);
      await click(mobile?'#markPad [data-mark=delete]':'#dropItem');
      assert.deepEqual(await objects(),[a,b,c]);
    });
    await step(mode+' · відновлення групи, розгрупування і рамка вибору',async()=>{
      await editor.evaluate(()=>SnapEdit.saveSession());
      await editor.reload(); await editor.waitForFunction(()=>window.SnapEdit?.S.objects.length===3);
      await click(mobile?'#rail [data-tool=select]':'#ribbon [data-tool=select]');
      await tapAt(395,135);
      await click('#propbar [data-pick=split]');
      assert.ok((await objects()).every(o=>!o.groupId));
      await drag(45,45,500,240);
      await click('#propbar [data-pick=group]');
      const [a,b,c]=await objects();
      assert.ok(a.groupId && a.groupId===b.groupId && !c.groupId);
    });
    await step(mode+' · список виділяє всю групу та додає інші об’єкти',async()=>{
      if (mobile) {
        await click('[data-mark=done]');
        await click('#propbar [data-pick=list]');
        await editor.locator('#pickList button').last().tap();
        assert.equal(await editor.locator('#pickList [aria-pressed=true]').count(),2);
        await editor.locator('#pickList button').first().tap();
        await click('#pickModal .pickFoot [data-close]');
      } else {
        await editor.keyboard.press('Escape');
        await editor.click('[data-obj=rect0]');
        await editor.click('[data-obj=rect2]',{modifiers:['Shift']});
      }
      assert.match(await editor.innerText('#propbar [data-pick=multi]'),/3/);
      await click('#propbar [data-pick=align]');
      await editor.locator('#alignGrid button').nth(0).click();
      const [a,b,c]=await objects();
      assert.equal(a.x,c.x);
      assert.equal(b.x-a.x,250);
      if (mobile) {
        await click('#railAll');
        await click('#toolJump button:nth-child(2)');
        assert.ok(await editor.locator('#toolGrid').evaluate(el=>el.scrollTop>0));
      } else {
        for (const width of [768,990,1024,1200,1366]) {
          await editor.setViewportSize({width,height:730});
          await fits(editor,'.rb-tabs'); await fits(editor,'[data-panel=marks]');
          await editor.click('[data-rtab=adjust]');
          await fits(editor,'.rb-tabs');
          await editor.click('[data-rtab=marks]');
        }
      }
    });
    await editor.context().close();
  }
  await step('без помилок у консолі',async () => assert.deepEqual(errors,[]));
} finally { await browser.close(); server.close(); }
