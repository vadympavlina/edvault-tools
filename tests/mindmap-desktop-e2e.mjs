import {startServer,launch,newPage,step} from './_harness.mjs';
import assert from 'node:assert/strict';

const server=await startServer(),browser=await launch(),errors=[];
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:900},hasTouch:true});
 const p=await newPage(ctx,errors);
 p.setDefaultTimeout(3000);
 const cdp=await ctx.newCDPSession(p);
 const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points});
 const center=async name=>{
   const r=await p.locator('#view [aria-label="'+name+'"]').boundingBox();
   return {x:r.x+r.width/2,y:r.y+r.height/2};
 };
 const tap=a=>p.tap('[data-do="'+a+'"]:visible');
 const node=name=>p.evaluate(name=>JSON.parse(localStorage.edvault_mindmap_v1).maps[0].nodes.find(n=>n.text===name),name);
 const camera=()=>p.locator('#view').getAttribute('transform');
 const ready=async()=>{
   await p.goto(server.url+'/mindmap');
   await p.waitForSelector('#view [data-id]');
 };
 await ready();
 await step('Дві нові гілки з одного вікна',async()=>{
   await p.tap('#view [aria-label="Екіпаж"]');
   await p.tap('#sprout');await p.fill('#quickName','Медик');await p.tap('[value=again]');
   await p.fill('#quickName','Біолог');await p.tap('#sheet form .primary');
   for(const title of ['Медик','Біолог'])assert.equal((await node(title)).parent,(await node('Екіпаж')).id);
   await tap('undo');await tap('undo');
 });
 await step('Стиль застосовується одразу, копіюється без тексту і скасовується',async()=>{
   await p.tap('#view [aria-label="Екіпаж"]');await tap('style');
   await p.tap('#inspector [data-value=hex]');await tap('pickStyle');
   await p.tap('#view [aria-label="Досліди"]');await tap('pasteStyle');
   assert.equal((await node('Досліди')).shape,'hex');
   assert.equal((await node('Досліди')).mark,'flask');
   await tap('undo');assert.notEqual((await node('Досліди')).shape,'hex');await tap('dismiss');
 });
 await step('Переміщення батьківської ідеї разом із дітьми й скасування',async()=>{
   await tap('fit');
   const a=await center('Планета'),child=await center('Марс');
   await touch('Start',a);await touch('Move',{x:a.x+40,y:a.y-56});
   await p.waitForTimeout(80);
   assert.ok(Math.abs((await center('Марс')).y-child.y+56)<3);
   await touch('End');await p.waitForTimeout(60);
   assert.ok((await node('Планета')).dy<0);
   await tap('undo');assert.ok(!(await node('Планета')).dy);
 });
 await step('Повільне приєднання і захист від випадкового накладання',async()=>{
   const source=await center('Марс'),target=await center('Екіпаж');
   const original=await node('Марс');
   await touch('Start',source);await touch('Move',target);await touch('End');await p.waitForTimeout(70);
   assert.equal((await node('Марс')).parent,original.parent);
   assert.ok(!(await node('Марс')).dy);
   await touch('Start',source);await touch('Move',target);
   await p.waitForSelector('#view .dropTarget');await touch('End');await p.waitForTimeout(60);
   assert.equal((await node('Марс')).parent,(await node('Екіпаж')).id);
   await tap('undo');
 });
 await step('Два пальці скасовують незавершений рух та збільшують масштаб',async()=>{
   const a=await center('Планета'),cam=await camera(),m={x:a.x+20,y:a.y-20};
   await touch('Start',a);await touch('Move',m);
   await touch('Start',m,{x:m.x+110,y:m.y});
   await touch('Move',m,{x:m.x+200,y:m.y});await touch('End');await p.waitForTimeout(80);
   assert.notEqual(await camera(),cam);assert.ok(!(await node('Планета')).dy);
   assert.equal(await p.locator('.moving').count(),0);
   await tap('fit');
 });
 await step('Режим долоні та перетягування мишею з Escape',async()=>{
   const a=await center('Планета'),cam=await camera();
   await tap('pan');await touch('Start',a);await touch('Move',{x:a.x+55,y:a.y});await touch('End');
   assert.notEqual(await camera(),cam);assert.ok(!(await node('Планета')).dx);
   await tap('pan');await tap('fit');
   await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(a.x+70,a.y-20,{steps:6});
   await p.keyboard.press('Escape');await p.mouse.up();
   assert.ok(!(await node('Планета')).dx);
 });
 await step('Сенсорна панель на невеликому ПК й перехід на мобільну версію',async()=>{
   await p.setViewportSize({width:1024,height:680});await p.waitForTimeout(200);
   await tap('style');
   assert.ok(parseInt(await p.innerText('[data-do=actual]'))>=82);
   await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);
   assert.equal(await p.isVisible('#stylebar'),false);
   await tap('style');assert.equal(await p.isVisible('#sheet[data-kind=style]'),true);
 });
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
