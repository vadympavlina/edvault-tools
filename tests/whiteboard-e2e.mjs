// Браузерна перевірка вайтборда: сторінка вміщається в екран, олівець і Ctrl+Z, фігури, стікер і текст
// (клік поза ними лише завершує набір), нумерація, виділення й видалення, сторінки, збереження PNG,
// автозбереження після перезавантаження, презентація, телефон.
//   node tests/whiteboard-e2e.mjs
import assert from 'node:assert/strict';
import { startServer, launch, newPage, step } from './_harness.mjs';

const server = await startServer();
const browser = await launch();
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const p = await newPage(ctx, errors);
p.setDefaultTimeout(10000);
// pdf.js вантажиться з CDN: у тестовому середовищі мережі немає — такі помилки не про дошку
const ownErrors = () => errors.filter(e => !/cdnjs|pdf\.js|pdfjs|ERR_TUNNEL|Failed to load resource/i.test(e));
await p.goto(server.url + '/whiteboard');
await p.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('edvault-whiteboard'); });
await p.reload();
await p.waitForFunction(() => window.Whiteboard && window.Whiteboard.getActivePage());
const page = () => p.evaluate(() => { const g = window.Whiteboard.getActivePage(); return { strokes: g.strokes.length, objects: g.objects.map(o => ({ type: o.type, text: o.text, n: o.value })), tool: window.Whiteboard.state.tool, pages: window.Whiteboard.state.pages.length }; });
let box;
const P = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
const stroke = async (pts) => { await p.mouse.move(...P(...pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...P(...q), { steps: 6 }); await p.mouse.up(); };

await step('сторінка вміщається в екран одразу після відкриття', async () => {
  box = await p.locator('.page-stage').first().boundingBox();
  const vp = await p.locator('#canvasViewport').boundingBox();
  assert.ok(box.x >= vp.x && box.x + box.width <= vp.x + vp.width, 'сторінка видна повністю по ширині');
  assert.ok(box.y >= vp.y && box.y + box.height <= vp.y + vp.height, 'і по висоті');
});

await step('олівець малює, Ctrl+Z і Ctrl+Shift+Z', async () => {
  await p.keyboard.press('p');
  await stroke([[.1, .2], [.2, .3], [.3, .2]]);
  assert.equal((await page()).strokes, 1);
  await p.keyboard.press('Control+z');
  assert.equal((await page()).strokes, 0);
  await p.keyboard.press('Control+Shift+z');
  assert.equal((await page()).strokes, 1);
});

await step('прямокутник і стрілка', async () => {
  await p.keyboard.press('r'); await stroke([[.4, .15], [.6, .35]]);
  await p.keyboard.press('a'); await stroke([[.75, .5], [.62, .3]]);
  const t = (await page()).objects.map(o => o.type);
  assert.deepEqual(t, ['rect', 'arrow']);
});

await step('стікер: клік поза ним лише завершує набір, нового стікера не з’являється', async () => {
  await p.keyboard.press('s');
  await p.mouse.click(...P(.7, .6));
  await p.keyboard.type('Не забути домашнє!');
  await p.mouse.click(...P(.3, .8));
  let s = await page();
  assert.equal(s.objects.filter(o => o.type === 'sticky').length, 1);
  assert.equal(s.objects.find(o => o.type === 'sticky').text, 'Не забути домашнє!');
  assert.equal(await p.locator('.canvas-edit-box').count(), 0, 'жодного відкритого поля');
  await p.keyboard.press('t'); // літера йде в перемикання інструмента, а не в стікер
  assert.equal((await page()).tool, 'text');
});

await step('текст: Ctrl+Enter завершує', async () => {
  await p.mouse.click(...P(.1, .6));
  await p.keyboard.type('Площа = a × b');
  await p.keyboard.press('Control+Enter');
  const tx = (await page()).objects.find(o => o.type === 'text');
  assert.equal(tx.text, 'Площа = a × b');
});

await step('нумерація ставить 1, 2', async () => {
  await p.keyboard.press('n');
  await p.mouse.click(...P(.42, .5)); await p.mouse.click(...P(.5, .5));
  assert.deepEqual((await page()).objects.filter(o => o.type === 'number').map(o => o.n), [1, 2]);
});

await step('виділення рамкою й видалення', async () => {
  await p.keyboard.press('v');
  await stroke([[.38, .45], [.55, .56]]); // рамка навколо двох номерів
  const sel = await p.evaluate(() => window.Whiteboard.getActivePage().selectedIds.length);
  assert.equal(sel, 2);
  await p.keyboard.press('Delete');
  assert.equal((await page()).objects.filter(o => o.type === 'number').length, 0);
  await p.keyboard.press('Control+z');
  assert.equal((await page()).objects.filter(o => o.type === 'number').length, 2);
});

await step('нова сторінка й перемикання', async () => {
  await p.click('#stripAdd');
  assert.equal((await page()).pages, 2);
  assert.equal((await page()).objects.length, 0, 'нова сторінка порожня');
  await p.click('.page-pill >> nth=0');
  assert.ok((await page()).objects.length >= 5);
});

await step('збереження PNG сторінки', async () => {
  await p.click('#btnExport');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-export="png"]')]);
  assert.match(dl.suggestedFilename(), /^doshka-storinka-1-.*\.png$/);
});

await step('автозбереження: після перезавантаження все на місці', async () => {
  const before = await page();
  await p.evaluate(() => window.Whiteboard.Persist.save());
  await p.reload();
  await p.waitForFunction(() => window.Whiteboard && window.Whiteboard.getActivePage());
  const after = await page();
  assert.equal(after.pages, 2);
  assert.equal(after.strokes, before.strokes);
  assert.deepEqual(after.objects.map(o => o.type).sort(), before.objects.map(o => o.type).sort());
});

await step('презентація: вхід і вихід Esc', async () => {
  await p.click('#btnPresent');
  assert.ok(await p.evaluate(() => document.querySelector('.app').classList.contains('presentation-mode') || document.body.classList.contains('presentation-mode')));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  assert.ok(!(await p.evaluate(() => document.querySelector('.app').classList.contains('presentation-mode') || document.body.classList.contains('presentation-mode'))));
});

await step('телефон: без горизонтальної прокрутки сторінки, аркуш видно цілком', async () => {
  const q = await newPage(await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), errors);
  await q.goto(server.url + '/whiteboard');
  await q.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('edvault-whiteboard'); });
  await q.reload();
  await q.waitForFunction(() => window.Whiteboard && window.Whiteboard.getActivePage());
  assert.equal(await q.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  const b = await q.locator('.page-stage').first().boundingBox();
  assert.ok(b.x >= 0 && b.x + b.width <= 390, 'аркуш уміщається по ширині');
  await q.context().close();
});

await step('розмітка змінюється без втрати малюнків і входить в експорт та історію',async()=>{
  const before=await page();
  const paper=()=>p.evaluate(()=>Whiteboard.getActivePage().paper);
  await p.click('#boardPaper');
  assert.equal(await p.locator('#boardCards button').count(),8);
  await p.getByRole('button',{name:'Координати',exact:true}).click();
  assert.equal(await paper(),'axes');
  assert.deepEqual(await page(),before);
  assert.ok(await p.evaluate(()=>{
    const g=Whiteboard.getActivePage();
    return Whiteboard.composePage(g).getContext('2d').getImageData(g.w/2,20,1,1).data[0]<160;
  }));
  await p.click('#btnUndo');assert.equal(await paper(),'plain');
  await p.click('#btnRedo');assert.equal(await paper(),'axes');
});

await step('копію сторінки можна редагувати окремо, зміна порядку зберігається',async()=>{
  const before=await page();
  await p.click('#boardPages');
  await p.locator('#boardCards article:has([aria-current=true]) button').filter({hasText:'Копія'}).click();
  assert.equal((await page()).pages,3);
  await p.keyboard.press('v');await p.click('#pickAll');await p.keyboard.press('Delete');
  assert.equal((await page()).objects.length,0);
  await p.click('#boardPages');
  await p.locator('#boardCards article:has([aria-current=true]) button[aria-label="Перемістити раніше"]').click();
  await p.click('#studioClose');
  await p.evaluate(()=>Whiteboard.Persist.save());
  await p.reload();await p.waitForFunction(()=>window.Whiteboard);
  const pages=await p.evaluate(()=>Whiteboard.state.pages.map(g=>[g.paper,g.objects.length]));
  assert.deepEqual(pages.slice(0,2),[['axes',0],['axes',before.objects.length]]);
  await p.locator('.page-pill').nth(1).click();
});

await step('групування, вирівнювання, клавіші та незалежна копія групи',async()=>{
  await p.keyboard.press('v');await p.click('#pickAll');
  await p.click('#joinMarks');
  const list=()=>p.evaluate(()=>Whiteboard.getActivePage().objects.map(o=>({group:o.group,x:o.x??Math.min(o.x1,o.x2)})));
  const original=await list();
  assert.ok(original[0].group && original.every(o=>o.group===original[0].group));
  await p.click('#alignMarks');await p.locator('#boardCards button').first().click();
  const aligned=await list();
  assert.ok(aligned.every(o=>Math.abs(o.x-aligned[0].x)<.01));
  await p.keyboard.press('Shift+ArrowRight');
  assert.equal((await list())[0].x,aligned[0].x+10);
  await p.click('#copyMarks');
  const copies=await list();
  assert.equal(copies.length,2*aligned.length);
  assert.notEqual(copies[0].group,copies.at(-1).group);
  await p.keyboard.press('Control+Shift+g');
  assert.ok(!(await list()).at(-1).group);
});

await step('інструменти пам’ятають власну товщину, фото додається з файлу',async()=>{
  await p.keyboard.press('p');
  await p.locator('#sizeRange').evaluate(el=>{el.value=9;el.dispatchEvent(new Event('input'))});
  await p.keyboard.press('h');await p.keyboard.press('p');
  assert.equal(await p.inputValue('#sizeRange'),'9');
  const data=await p.evaluate(()=>Whiteboard.getActivePage().bgCanvas.toDataURL().split(',')[1]);
  await p.setInputFiles('#boardImage',{name:'picture.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await p.waitForFunction(()=>Whiteboard.getActivePage().objects.at(-1)?.type==='image');
});
for(const [width,height] of [[320,610],[390,844],[844,390],[768,700],[1024,680],[1366,800]]){
  await step(width+' · доступні кнопки дошки, палітра та вертикальний аркуш',async()=>{
    const q=await newPage(await browser.newContext({viewport:{width,height},isMobile:width<900,hasTouch:width<900}),errors);
    q.setDefaultTimeout(3500);
    await q.goto(server.url+'/whiteboard');await q.waitForFunction(()=>window.Whiteboard);
    const check=async()=>assert.deepEqual(await q.evaluate(()=>{
      const bad=[];
      for(const b of document.querySelectorAll('.isl button,.tools-panel button,#toolsOptionsPop button,#sizeRange')){
        const r=b.getBoundingClientRect();
        if(!r.width||!r.height||b.disabled)continue;
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||!b.contains(hit))bad.push(b.id||b.dataset.tool||b.className);
      }
      return bad;
    }),[]);
    await check();
    await q.click('#boardPages');await q.click('#portrait');
    const rect=await q.locator('.page-stage:visible').boundingBox();
    assert.ok(rect.height>rect.width && rect.y>=0 && rect.y+rect.height<=height);
    if(width<900){
      for(const label of ['Нумерація','Стікер','Виділення']){
        await q.tap('#moreTools');await q.locator('#boardCards button').filter({hasText:label}).tap();
        await check();
      }
    }
    await q.context().close();
  });
}
await step('жести на телефоні не ставлять випадковий номер, один дотик ставить один',async()=>{
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const q=await newPage(context,errors);
  q.setDefaultTimeout(4000);
  await q.goto(server.url+'/whiteboard');await q.waitForFunction(()=>window.Whiteboard);
  const choose=async label=>{
    await q.tap('#moreTools');
    await q.locator('#boardCards button').filter({hasText:label}).tap();
  };
  await choose('Нумерація');
  const client=await context.newCDPSession(q);
  const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((x,id)=>({id,x,y:390}))});
  const zoom=()=>q.evaluate(()=>Whiteboard.state.zoom);
  const before=await zoom();
  await touch('touchStart',[150,240]);await touch('touchMove',[105,285]);await touch('touchEnd',[]);
  assert.ok(await zoom()>before);
  const length=()=>q.evaluate(()=>Whiteboard.getActivePage().objects.length);
  assert.equal(await length(),0);
  await q.touchscreen.tap(180,390);assert.equal(await length(),1);
  await choose('Рух');
  const scroll=()=>q.evaluate(()=>document.querySelector('#canvasViewport').scrollLeft);
  const x=await scroll();
  await touch('touchStart',[140]);await touch('touchMove',[225]);await touch('touchEnd',[]);
  assert.ok(await scroll()<x-40);assert.equal(await length(),1);
  await q.tap('#toolGrid [data-tool=text]');
  await q.touchscreen.tap(180,390);await q.fill('.canvas-edit-box','Дошка');
  await q.keyboard.press('Control+Enter');assert.equal(await length(),2);
  await context.close();
});
await step('огляд сторінок дозволяє скасувати й підтвердити видалення',async()=>{
  await p.click('#boardPages');
  const remove=p.locator('.removeSheet').last();
  const n=(await page()).pages;
  await remove.click();await p.click('#confirmNo');await p.waitForSelector('#boardDialog[open]');
  assert.equal((await page()).pages,n);
  await remove.click();await p.click('#confirmYes');await p.waitForSelector('#boardDialog[open]');
  assert.equal((await page()).pages,n-1);
  await p.click('#studioClose');
});
await step('жодної помилки в консолі', async () => assert.deepEqual(ownErrors(), []));

await browser.close(); server.close();
