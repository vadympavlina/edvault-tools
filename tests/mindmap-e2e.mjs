import {startServer,launch,newPage,step} from './_harness.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const server=await startServer(), browser=await launch(), errors=[];
try{
 for(const [width,height] of [[1366,800],[390,844],[320,640],[844,390]]){
   const phone=width<900;
   const ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,colorScheme:width===320?'dark':'light'});
   const p=await newPage(ctx,errors);
   p.setDefaultTimeout(3500);
   const click=async selector=>{
     const item=p.locator(selector).first();
     if(phone)await item.tap();else await item.click();
   };
   const run=a=>click('[data-do="'+a+'"]:visible');
   const pick=(prop,value)=>click('[data-prop="'+prop+'"][data-value="'+value+'"]');
   const nodes=p.locator('#view [data-id]');
   const active=()=>p.evaluate(()=>{
     const {maps,active}=JSON.parse(localStorage.edvault_mindmap_v1);
     return maps.find(m=>m.id===active);
   });
   await step(width+' · головна, каталог та редактор',async()=>{
     await p.goto(server.url);
     assert.equal(await p.locator('[data-cloud] .ti').count(),15);
     assert.equal(await p.locator('[data-cat=lesson] li').count(),4);
     await p.goto(server.url+'/catalog');
     await p.fill('[data-q]','карта думок');
     await click('a[href=mindmap]');
     await nodes.first().waitFor();
     assert.equal(await nodes.count(),19);
     assert.equal(await p.locator('meta[property="og:image"]').getAttribute('content'),'https://tools.edvault.online/assets/og/tool-mindmap.png');
     assert.ok(await p.evaluate(()=>document.querySelector('.brand img').naturalWidth>0));
   });
   await step(width+' · додавання, історія, редагування',async()=>{
     await run('add');await p.fill('#idea','Супутник');await p.fill('#note','Тест');await click('form .primary');
     assert.equal(await nodes.count(),20);await run('undo');assert.equal(await nodes.count(),19);await run('redo');
     await run('style');await pick('shape','tag');await pick('fill','solid');
     if(phone)await run('close');
     else{
       assert.equal((await active()).nodes.at(-1).shape,'tag');
       await run('undo');await run('undo');await run('dismiss');
     }
     assert.ok(!(await active()).nodes.at(-1).shape);
   });
   await step(width+' · оформлення, фото й відновлення',async()=>{
     await run('style');await pick('shape','hex');await pick('fill','solid');await pick('size','large');
     await pick('tab','art');await pick('mark','star');
     await p.setInputFiles('.controls input[type=file]','icons/mindmap-180.png');
     await p.waitForSelector(phone?'.sample image':'#view image');
     await pick('tab','map');await pick('palette',3);await pick('line','dash');await pick('weight',3);await pick('paper','grid');
     if(phone)await click('form .primary');else await run('dismiss');
     await p.reload();await nodes.first().waitFor();
     const m=await active(),n=m.nodes.at(-1);
     assert.equal(m.paper,'grid');assert.equal(m.palette,3);assert.equal(m.weight,3);assert.equal(m.line,'dash');
     assert.equal(n.shape,'hex');assert.equal(n.size,'large');assert.equal(n.fill,'solid');assert.equal(n.mark,'star');
     assert.equal(await p.locator('#view image').count(),1);
     if(phone)await run('menu');
     await run('present');await run('next');await run('stop');
     assert.equal(await nodes.count(),20);
   });
   if(!phone)await step('Поворот гілки, експорт та імпорт',async()=>{
     await nodes.nth(1).click();await run('actions');await run('flip');
     await run('fold');assert.equal(await nodes.count(),18);await run('fold');
     const before=await active();
     for(const fmt of ['png','svg','txt','json']){
       await run('export');const pending=p.waitForEvent('download');await run(fmt);
       const file=await (await pending).path(),data=await readFile(file);
       if(fmt==='png')assert.ok(data.readUInt32BE(16)>800);
       if(fmt==='svg'){
         const text=data.toString();assert.match(text,/data:font\/woff2/);assert.match(text,/data:image\/jpeg/);
         assert.match(text,/stroke-dasharray/);assert.match(text,/<pattern/);
       }
       if(fmt==='txt')assert.match(data.toString(),/Супутник — Тест/);
       if(fmt==='json'){
         await p.setInputFiles('#file',file);
         await p.waitForFunction(()=>JSON.parse(localStorage.edvault_mindmap_v1).maps.length===2);
         const after=await active();assert.notEqual(after.id,before.id);
         assert.deepEqual(after.nodes,before.nodes);assert.equal(after.paper,before.paper);
       }
     }
   });
   await ctx.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
