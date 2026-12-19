import {startServer,launch,newPage,step} from './_harness.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const server=await startServer(), browser=await launch(), errors=[];
const url=server.url+'/code-snap';
const ctx=await browser.newContext({permissions:['clipboard-read','clipboard-write'],viewport:{width:1366,height:850}});
const p=await newPage(ctx,errors);
p.setDefaultTimeout(6500);
p.on('response',r=>{if (r.status()>=400) errors.push(r.url());});
async function download(button) {
  const [file]=await Promise.all([p.waitForEvent('download'),p.click(button)]);
  return readFile(await file.path());
}
const visit=async()=>{
  await p.goto(url);
  await p.waitForSelector('#art svg');
};
const file=(name,content)=>p.setInputFiles('#file',{name,mimeType:'text/plain',buffer:Buffer.from(content)});
const text=()=>p.textContent('#art');
try {
  await step('CodeSnap · пошук, обране та запуск із каталогу',async()=>{
    await p.goto(server.url+'/catalog');
    await p.fill('[data-q]','snapcode');
    assert.equal(await p.locator('article').count(),1);
    assert.equal(await p.getAttribute('article a','href'),'code-snap');
    await p.click('article .fav');
    await p.reload();
    await p.click('[data-cat=favorites]');
    await p.waitForSelector('article a[href="code-snap"]');
  });
  await step('CodeSnap · у файлі PNG 4× є і синтаксис, і текст коду',async()=>{
    await visit();
    assert.equal(await p.textContent('#langName'),'JavaScript');
    await p.click('#export');
    await p.click('[data-scale="4"]');
    const expected=(await p.textContent('#dimensions')).match(/\d+/g).map(Number);
    const png=await download('#download');
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],expected);
    const result=await p.evaluate(async base64=>{
      const image=new Image();
      image.src='data:image/png;base64,'+base64;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width; canvas.height=image.height;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0);
      // Внутрішня область першого рядка без фону, заголовка та нумерації.
      const bytes=ctx.getImageData(480,480,2200,120).data;
      let purple=0,green=0;
      for(let i=0;i<bytes.length;i+=4) {
        if (bytes[i]>160 && bytes[i+2]>220 && bytes[i+1]<175) purple++;
        if (bytes[i+1]>190 && bytes[i]<180) green++;
      }
      return {purple,green};
    },png.toString('base64'));
    assert.ok(result.purple>300 && result.green>300,JSON.stringify(result));
    await p.click('#copy');
    await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('скопійовано'));
    const size=await p.evaluate(async()=>{
      const [item]=await navigator.clipboard.read();
      const image=await createImageBitmap(await item.getType('image/png'));
      return [image.width,image.height];
    });
    assert.deepEqual(size,expected);
  });
  await step('CodeSnap · введення на полотні, виділення мишею й кольорові фрагменти в SVG',async()=>{
    await visit();
    const area=p.locator('#source');
    const box=await area.boundingBox(), cell=box.width/48.25, y=box.y+box.height/18;
    await p.mouse.move(box.x+6*cell,y);
    await p.mouse.down();
    await p.mouse.move(box.x+14*cell,y,{steps:10});
    await p.mouse.up();
    const selected=()=>area.evaluate(s=>s.value.slice(s.selectionStart,s.selectionEnd));
    assert.equal(await selected(),'students');
    await p.fill('#markerColor','#6df38a');
    await p.click('#highlight');
    assert.equal(await p.getAttribute('#paper [data-marker]','fill'),'#6df38a');
    await p.mouse.dblclick(box.x+cell*12,y+box.height*2/9);
    assert.equal(await selected(),'greet');
    await p.keyboard.press('Control+m');
    await p.waitForFunction(()=>document.querySelectorAll('#paper [data-marker]').length===2);
    await p.click('#export');
    await p.click('[data-format=svg]');
    const svg=(await download('#download')).toString();
    assert.equal(svg.match(/data-marker/g).length,2);
    assert.doesNotMatch(svg,/textarea|class="caret"|class="selected"/);
    await p.waitForFunction(()=>document.querySelector('#saved span').textContent==='Збережено');
    await visit();
    assert.equal(await p.locator('#paper [data-marker]').count(),2);
    await p.click('#edit');
    await p.keyboard.type('const price = 42;');
    await p.waitForSelector('#paper text[fill="#c995ff"]:text("const")');
    await p.waitForSelector('#paper text[fill="#ffb779"]:text("42")');
    assert.equal(await p.locator('#paper [data-marker]').count(),0);
    assert.ok(await area.evaluate(el=>document.activeElement===el));
    await p.keyboard.press('Enter');
    await p.keyboard.type('console.log(price);');
    await p.waitForSelector('#paper :text("log")');
    assert.equal(await area.inputValue(),'const price = 42;\nconsole.log(price);');
    await p.keyboard.press('Home');
    await p.keyboard.press('Shift+ArrowRight');
    await p.keyboard.press('Shift+ArrowRight');
    assert.equal(await selected(),'co');
    await p.click('#highlight');
    await p.click('#undo');
    assert.equal(await p.locator('#paper [data-marker]').count(),0);
    await p.click('#redo');
    assert.equal(await p.locator('#paper [data-marker]').count(),1);
    await p.click('#more');
    await p.click('#example');
    await p.waitForFunction(()=>document.querySelector('#saved span').textContent==='Збережено');
  });
  await step('CodeSnap · Python, прихований фрагмент, історія та автовідновлення',async()=>{
    await visit();
    await p.click('#source');
    assert.equal(await p.locator('dialog[open]').count(),0);
    await p.fill('#source','def greet():\n    print("secret42")\n\ngreet()');
    await p.locator('#source').evaluate(el=>{const n=el.value.indexOf('secret42');el.setSelectionRange(n,n+8);});
    await p.click('#mask');
    await p.waitForFunction(()=>document.querySelector('#langName').textContent==='Python');
    assert.doesNotMatch(await text(),/secret42/);
    await p.click('#undo');
    await p.waitForSelector('#art :text("secret42")');
    await p.click('#undo');
    await p.waitForSelector('#art :text("students")');
    await p.click('#redo');
    await p.click('#redo');
    await p.waitForFunction(()=>document.querySelector('#saved span').textContent==='Збережено');
    await visit();
    assert.match(await text(),/greet/);
    assert.doesNotMatch(await text(),/secret42/);
  });
  await step('CodeSnap · зміщення номерів, стрілка, підпис, приховані рядки й показ',async()=>{
    await p.click('[data-tab=text]');
    await p.fill('[data-key=start]','27');
    await p.press('[data-key=start]','Tab');
    await p.click('[data-tab=lesson]');
    await p.fill('#lines','27–28');
    await p.click('#mark');
    await p.click('[data-key=dim]');
    await p.click('#point');
    const box=await p.locator('#source').boundingBox();
    await p.mouse.click(box.x+5.5*box.width/48.25,box.y+1.5*box.height/4);
    assert.equal(await p.inputValue('#arrow'),'6');
    await p.fill('#note','Виклик функції');
    await p.click('#addStep');
    const last=await p.locator('#paper text:text-is("greet")').last().boundingBox();
    await p.mouse.dblclick(last.x+last.width/2,last.y+last.height/2);
    assert.equal(await p.locator('#source').evaluate(s=>s.value.slice(s.selectionStart,s.selectionEnd)),'greet');
    await p.click('#dismiss');
    await p.fill('#lines','30');
    await p.click('#hide');
    await p.click('#addStep');
    await p.click('#play');
    assert.equal(await p.textContent('#counter'),'1 / 2');
    assert.match(await p.textContent('#screen'),/Виклик функції/);
    await p.keyboard.press('ArrowRight');
    assert.equal(await p.textContent('#counter'),'2 / 2');
    assert.doesNotMatch(await p.textContent('#screen'),/Виклик функції|secret42/);
    await p.keyboard.press('Escape');
    await p.click('#export');
    await p.click('[data-format=svg]');
    const svg=(await download('#download')).toString();
    assert.match(svg,/Виклик функції/);
    assert.match(svg,/data:font\/woff2;base64/);
    assert.doesNotMatch(svg,/secret42|foreignObject|<script/);
    assert.ok(await p.evaluate(s=>!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'),svg));
  });
  await step('CodeSnap · проєкт, відновлення, неправильний файл і скидання масок',async()=>{
    await p.click('#more');
    const project=await download('#saveProject');
    await file('hello.cpp','#include <iostream>\r\nint main() {return 0;}');
    await p.waitForFunction(()=>document.querySelector('#langName').textContent==='C++');
    await file('bad.codesnap','{"version":1,"name":"bad"}');
    await p.waitForSelector('#toast.error');
    assert.match(await text(),/main/);
    await file('demo.codesnap',project);
    await p.waitForSelector('#art :text("Виклик функції")');
    assert.doesNotMatch(await text(),/secret42/);
    await p.click('#reveal');
    assert.match(await text(),/secret42/);
  });
  await step('CodeSnap · фото, прозорість, нумерація та довгі рядки',async()=>{
    await p.click('[data-tab=style]');
    await p.setInputFiles('#photo',{name:'photo.png',mimeType:'image/png',
      buffer:await readFile(new URL('../icons/code-snap-180.png',import.meta.url))});
    await p.waitForSelector('#art image');
    await p.click('#export');
    await p.click('[data-format=png]');
    await p.click('[data-scale="1"]');
    async function corner() {
      const png=await download('#download');
      return p.evaluate(async data=>{
        const img=new Image(); img.src='data:image/png;base64,'+data; await img.decode();
        const c=document.createElement('canvas').getContext('2d');
        c.drawImage(img,0,0);
        return c.getImageData(0,0,1,1).data[3];
      },png.toString('base64'));
    }
    assert.equal(await corner(),255);
    await p.click('[data-bg=none]');
    await p.click('#export');
    assert.equal(await corner(),0);
    await p.click('#style [data-key=numbers]');
    await file('nowrap.js','let array = ['+'10, '.repeat(24)+'0];');
    await p.waitForFunction(()=>document.querySelectorAll('#art [data-hit="0"]').length===3);
    assert.equal(await p.locator('#art [text-anchor=end]').count(),0);
    await p.click('[data-tab=text]');
    await p.click('[data-key=wrap]');
    assert.equal(await p.locator('#art [data-hit="0"]').count(),1);
  });
  await step('CodeSnap · швидкий набір у довгому файлі та експорт усіх рядків',async()=>{
    const code=Array.from({length:250},(_,i)=>'const item'+i+' = Math.floor(Math.random() * 10);').join('\n');
    await file('items.js',code);
    await p.waitForFunction(()=>document.querySelectorAll('#paper [data-hit]').length===250);
    await p.focus('#source');
    await p.keyboard.press('Control+End');
    await p.keyboard.press('Enter');
    await p.keyboard.type('const count = 9834;');
    await p.waitForSelector('#paper text:text-is("9834")');
    assert.equal(await p.inputValue('#source'),code+'\nconst count = 9834;');
    await p.click('#export');
    await p.click('[data-format=svg]');
    const svg=(await download('#download')).toString();
    assert.match(svg,/item0 /);
    assert.match(svg,/item125 /);
    assert.match(svg,/item249 /);
    assert.match(svg,/9834/);
  });
  for (const width of [320,390,768,1366]) {
    await step(width+' · світла і темна теми, сенсорне керування без переповнення',async()=>{
      const mobile=width<1000;
      const tab=await browser.newPage({viewport:{width,height:width===320?640:840},hasTouch:mobile,isMobile:mobile});
      tab.on('pageerror',err=>errors.push(err.message));
      tab.setDefaultTimeout(4500);
      const press=selector=>mobile?tab.tap(selector):tab.click(selector);
      for (const scheme of ['light','dark']) {
        await tab.emulateMedia({colorScheme:scheme});
        await tab.goto(url);
        await tab.waitForSelector('#art svg');
        assert.equal(await tab.getAttribute('html','data-theme'),scheme);
        for (const id of ['text','lesson','style']) {
          await press('[data-tab='+id+']');
          assert.deepEqual(await tab.evaluate(()=>Array.from(document.querySelectorAll('body,header,.toolbar,.settings:not([hidden]),.workspace')).filter(el=>el.scrollWidth>el.clientWidth+1).map(e=>e.id||e.tagName)),[]);
        }
        await press('[data-theme-id="2"]');
        const source=await tab.locator('#source').boundingBox();
        const target=[source.x+source.width*9/48.25,source.y+source.height/18];
        if (mobile) await tab.touchscreen.tap(...target);
        else await tab.mouse.click(...target);
        assert.equal(await tab.locator('#source').evaluate(el=>el.selectionStart),9);
        assert.equal(await tab.locator('dialog[open]').count(),0);
        await press('#edit');
        await tab.waitForSelector('#selectionTools');
        assert.ok(await tab.locator('#selectionTools').evaluate(bar=>bar.scrollWidth<=bar.clientWidth+1));
        await press('#highlight');
        await tab.waitForSelector('#art [data-marker]');
        const greeting=scheme==='dark'?'Вітаю':'Привіт';
        await tab.fill('#source','print("'+greeting+'!")');
        await tab.waitForSelector('#art :text("'+greeting+'")');
        assert.equal(await tab.locator('#art [data-marker]').count(),0);
      }
      await tab.close();
    });
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close();server.close(); }
