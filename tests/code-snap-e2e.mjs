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
  await step('CodeSnap · Python, прихований фрагмент, історія та автовідновлення',async()=>{
    await visit();
    await p.click('#edit');
    await p.fill('#source','def greet():\n    print("secret42")\n\ngreet()');
    await p.locator('#source').evaluate(el=>{const n=el.value.indexOf('secret42');el.setSelectionRange(n,n+8);});
    await p.click('#mask');
    await p.click('#apply');
    await p.waitForFunction(()=>document.querySelector('#langName').textContent==='Python');
    assert.doesNotMatch(await text(),/secret42/);
    await p.click('#undo');
    await p.waitForSelector('#art :text("students")');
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
    await p.fill('#arrow','6');
    await p.fill('#note','Виклик функції');
    await p.click('#addStep');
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
        await press('#edit');
        await tab.fill('#source','print("Привіт!")');
        await press('#apply');
        await tab.waitForSelector('#art :text("Привіт")');
      }
      await tab.close();
    });
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close();server.close(); }
