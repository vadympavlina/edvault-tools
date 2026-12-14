import {studio} from './studio.js';
import {canvasFill,papers} from './design.js';
import {icon} from './icons.js';
import {layout,graphic,bounds,esc,uid,readMap,templates,make,descendants,colors} from './map.js';
const $=q=>document.querySelector(q), $$=q=>Array.from(document.querySelectorAll(q));
const board=$('#board'),stage=$('#stage'),view=$('#view'),sheet=$('#sheet'),content=$('#content');
const action=a=>document.querySelector('[data-do="'+a+'"]');
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const portrait=()=>board.clientWidth<640&&board.clientHeight>board.clientWidth;
let key='edvault_mindmap_v1';
let maps=[],map,sel='root',scene,cam={x:0,y:0,z:1},past=[],future=[],show=null,timer,theme='auto',fitted=true;
const current=()=>map.nodes.find(n=>n.id===sel)||map.nodes[0];
const children=id=>map.nodes.filter(n=>n.parent===id);
const title=m=>m.nodes[0].text;
const selected=()=>scene.items.find(i=>i.n.id===sel);
const copy=m=>({...m,nodes:m.nodes.map(n=>({...n}))});
const button=(a,name,ico,extra='')=>'<button class="action" data-do="'+a+'">'+icon(ico)+'<span>'+name+(extra?'<small>'+extra+'</small>':'')+'</span></button>';
const renderIcons=()=>$$('[data-icon]').forEach(b=>{
 if(!b.textContent.trim())b.classList.add('icon-only');
 b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon));
 if(b.title)b.setAttribute('aria-label',b.title);
 delete b.dataset.icon;
});
renderIcons();
function setTheme(value){
 theme=value;
 const dark=value==='dark'||(value==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches);
 document.documentElement.dataset.theme=dark?'dark':'light';
 $('meta[name=theme-color]').content=dark?'#1e1e1e':'#f8f9fe';
}
try{setTheme(localStorage.getItem('edvault-theme')||'auto')}catch{setTheme('auto')}
matchMedia('(prefers-color-scheme:dark)').onchange=()=>setTheme(theme);
function notify(text){
 clearTimeout(timer);$('#notice').textContent=text;$('#notice').hidden=false;
 timer=setTimeout(()=>$('#notice').hidden=true,3300);
}
function warnUnsaved(event){
 event.preventDefault();event.returnValue=true;
}
function save(){
 try{
   localStorage.setItem(key,JSON.stringify({maps,active:map.id}));
   window.removeEventListener('beforeunload',warnUnsaved);
   $('#saved').textContent='Збережено';
 }catch{
   window.addEventListener('beforeunload',warnUnsaved);
   $('#saved').textContent='Не збережено';
   notify('Браузер не зберіг карту. Завантажте файл проєкту через «Експорт».');
 }
}
function openMap(next){
 if(!maps.includes(next))maps.push(next);
 map=next;sel='root';past=[];future=[];sheet.close();paint(true);save();
}
function remember(){
 past.push({map:copy(map),sel});if(past.length>70)past.shift();future=[];
}
function historyStep(from,to){
 if(!from.length)return;
 to.push({map:copy(map),sel});
 const item=from.pop();Object.assign(map,item.map);sel=item.sel;save();paint(fitted);reveal();
}
function change(fn,fit=false){
 remember();fn();save();paint(fit);reveal();
}
function frame(){
 const w=board.clientWidth,h=board.clientHeight;
 if(show)return {x:18,y:14,w:w-36,h:h-106};
 if(innerHeight<=510&&innerWidth>innerHeight)return{x:70,y:12,w:w-158,h:h-24};
 if(w<=875)return{x:14,y:72,w:w-28,h:h-175};
 return{x:83,y:36,w:w-166,h:h-178};
}
function transform(){
 view.setAttribute('transform','translate('+cam.x+' '+cam.y+') scale('+cam.z+')');
 action('actual').textContent=Math.round(cam.z*100)+'%';
 board.style.backgroundPosition=cam.x+'px '+cam.y+'px';
}
function fit(items=scene.items){
 const b=bounds(items),f=frame();
 cam.z=clamp(Math.min(f.w/(b.w+20),f.h/(b.h+24)),.01,show?2.3:1.28);
 cam.x=f.x+f.w/2-(b.x+b.w/2)*cam.z;cam.y=f.y+f.h/2-(b.y+b.h/2)*cam.z;
 fitted=true;transform();
}
function reveal(){
 const i=selected(); if(!i)return;
 const f=frame(),x=cam.x+i.x*cam.z,y=cam.y+i.y*cam.z;
 const px=Math.min(f.w/2,i.w*cam.z/2+12),py=Math.min(f.h/2,i.h*cam.z/2+12);
 cam.x+=clamp(x,f.x+px,f.x+f.w-px)-x;
 cam.y+=clamp(y,f.y+py,f.y+f.h-py)-y;
 transform();
}
function zoom(z,x=board.clientWidth/2,y=board.clientHeight/2){
 z=clamp(z,.01,4);
 cam.x=x-(x-cam.x)*z/cam.z;cam.y=y-(y-cam.y)*z/cam.z;
 cam.z=z;fitted=false;transform();
}
function paint(auto=false){
 board.dataset.paper=map.paper;
 board.style.backgroundColor=papers[map.paper][1];
 scene=layout(map,portrait());
 if(!selected())sel='root';
 draw();
 if(auto)fit();
 const n=current();
 $('#title span').textContent=title(map);
 document.title=title(map)+' · MindMap';
 action('undo').disabled=!past.length;action('redo').disabled=!future.length;
 action('fold').disabled=!children(sel).length;
 action('fold').querySelector('span').textContent=n.fold?'Розкрити':'Згорнути';
 $('#hint').textContent=n.note||'Двічі натисніть на ідею, щоб змінити її';
}
function draw(drop){
 view.innerHTML=graphic(scene,sel,drop);
}
function panel(kind,name,html){
 sheet.dataset.kind=kind;$('#heading').textContent=name;content.innerHTML=html;
 if(!sheet.open)sheet.showModal();
 content.scrollTop=0;
}
function ok(label='Готово'){
 return '<footer><button type="button" data-do="close">Скасувати</button><button class="primary" type="submit">'+label+'</button></footer>';
}
function form(kind,heading,fields,apply,label){
 panel(kind,heading,'<form>'+fields+ok(label)+'</form>');
 const f=content.querySelector('form');
 f.onsubmit=e=>{
   e.preventDefault();const data=new FormData(f);
   if(data.has('text')&&!data.get('text').trim()){f.elements.text.focus();return}
   sheet.close();apply(data);
 };
 const input=f.querySelector('input');
 if(input){input.focus();input.select()}
}
const nameField=(value='')=>'<label for="idea">Назва</label><input id="idea" name="text" required maxlength="120" placeholder="Введіть тему" autocomplete="off" value="'+esc(value)+'">';
function editor(mode){
 const n=current(),edit=mode==='edit';
 const parent=mode==='peer'&&n.parent?n.parent:sel;
 const heading=edit?'Редагувати ідею':mode==='peer'&&n.parent?'Ідея поруч':'Нова гілка';
 form('editor',heading,nameField(edit?n.text:'')+'<label for="note">Нотатка · необов’язково</label><textarea id="note" name="note" maxlength="1500" placeholder="Приклад, пояснення або запитання">'+esc(edit?n.note||'':'')+'</textarea>',data=>{
   const text=data.get('text').trim(),note=data.get('note').trim();
   if(!edit&&map.nodes.length>=1000)return notify('У карті вже 1000 ідей.');
   if(!edit&&depth(parent)>=100)return notify('Виберіть гілку ближче до центру.');
   change(()=>{
     if(edit){Object.assign(n,{text,note});return}
     const peers=children(parent);
     const item={id:uid(),text,note,parent};
     map.nodes.find(o=>o.id===parent).fold=false;
     if(parent==='root'){
       item.side=(mode==='peer'&&n.parent)?n.side:peers.filter(o=>o.side===1).length<=peers.length/2?1:-1;
       item.color=peers.length%colors.length;
     }
     const index=mode==='peer'&&n.parent?map.nodes.indexOf(n)+1:map.nodes.length;
     map.nodes.splice(index,0,item);sel=item.id;
   },fitted);
 },edit?'Зберегти':'Додати');
}
function depth(id){
 let d=0;
 while(id!=='root'){id=map.nodes.find(n=>n.id===id).parent;d++}
 return d;
}
function toggle(){
 if(!children(sel).length)return;
 change(()=>current().fold=!current().fold,fitted);
}
function style(){
 panel('style','Оформлення','<form><div class="tabs"></div><div class="sample"></div><div class="controls"></div>'+ok('Застосувати')+'</form>');
 studio(content,map,selected(),(item,design)=>{
   sheet.close();
   change(()=>{
     map.nodes[map.nodes.indexOf(current())]=item;
     Object.assign(map,design);
   },fitted);
 });
}
function confirmation(text,fn){
 panel('confirm','Підтвердження','<p>'+esc(text)+'</p><footer><button data-do="close">Скасувати</button><button class="primary" id="confirm">Видалити</button></footer>');
 $('#confirm').onclick=()=>{sheet.close();fn()};
}
function library(){
 panel('library','Мої карти',button('new','Нова карта','plus')+button('templates','Вибрати шаблон','grid')+button('open','Відкрити файл','upload')+'<hr><p>Збережено в цьому браузері. Щоб перенести карту, експортуйте проєкт.</p><div id="maps"></div>');
 for(const m of maps){
   const row=document.createElement('div');row.className='row';
   row.innerHTML='<button class="action" aria-pressed="'+(m===map)+'">'+icon('layout')+'<span class="trim">'+esc(title(m))+'</span></button><button title="Видалити карту" class="danger">'+icon('trash')+'</button>';
   row.firstChild.onclick=()=>openMap(m);
   row.lastChild.onclick=()=>confirmation('Видалити карту «'+title(m)+'» із цього браузера?',()=>{
     maps=maps.filter(o=>o!==m);if(m===map)openMap(maps[0]||make());else save();
   });
   $('#maps').append(row);
 }
}
function chooseTemplate(){
 panel('templates','Нова карта',button('new','Почати з чистої карти','plus')+'<div class="cards"></div>');
 templates.forEach(([name],i)=>{
   const example=layout(make(i),false),b=bounds(example.items);
   const el=document.createElement('button');
   el.innerHTML='<svg viewBox="'+[b.x-18,b.y-18,b.w+36,b.h+36].join(' ')+'">'+graphic(example,null,null,false)+'</svg>'+esc(name);
   el.onclick=()=>openMap(make(i));$('.cards').append(el);
 });
}
function find(move=false){
 const excluded=move?descendants(map.nodes,sel):new Set();
 panel('find',move?'Перенести під ідею':'Структура карти','<input id="search" type="search" placeholder="Пошук за назвою або нотаткою" aria-label="Пошук"><div id="outline"></div>');
 const list=layout({...map,nodes:map.nodes.map(n=>({...n,fold:false}))},false).items;
 const update=()=>{
   const q=$('#search').value.toLowerCase().trim();
   const box=$('#outline'); box.replaceChildren();
   for(const {n,color,depth:d} of list){
     if(excluded.has(n.id)||!(n.text+' '+(n.note||'')).toLowerCase().includes(q))continue;
     const b=document.createElement('button');b.className='action';b.style.paddingLeft=8+Math.min(6,d)*14+'px';
     b.innerHTML='<b class="point" style="background:'+color+'"></b><span>'+esc(n.text)+'</span>';
     b.onclick=()=>{
       sheet.close();if(move)return reparent(n.id);
       let it=n;
       while(it.parent){it=map.nodes.find(x=>x.id===it.parent);it.fold=false}
       sel=n.id;paint();save();
       cam.z=Math.max(.88,cam.z);
       const frameBox=frame();
       cam.x=frameBox.x+frameBox.w/2-selected().x*cam.z;
       cam.y=frameBox.y+frameBox.h/2-selected().y*cam.z;
       fitted=false;transform();
     };
     box.append(b);
   }
   if(!box.children.length)box.textContent='Нічого не знайдено';
 };
 $('#search').oninput=update;update();
}
function resetPos(n){delete n.dx;delete n.dy;delete n.tx;delete n.ty}
function reparent(id){
 const ids=descendants(map.nodes,sel);
 if(ids.has(id))return;
 if(depth(id)+1+Math.max(...map.nodes.filter(n=>ids.has(n.id)).map(n=>depth(n.id)))-depth(sel)>100)return notify('Забагато рівнів у цій гілці.');
 change(()=>{
   const n=current();
   n.parent=id;resetPos(n);
   if(id==='root'){n.side=selected().x<0?-1:1;n.color??=selected().col}
   map.nodes.find(o=>o.id===id).fold=false;
 },true);
}
function duplicate(){
 const set=descendants(map.nodes,sel);
 if(sel==='root'){
   const m=copy(map);m.id=uid();m.nodes[0].text=(title(m)+' · копія').slice(0,120);openMap(m);return;
 }
 if(map.nodes.length+set.size>1000)return notify('Забагато ідей для копії.');
 change(()=>{
   const ids=new Map([...set].map(k=>[k,uid()]));
   const nodes=map.nodes.filter(n=>set.has(n.id)).map(n=>({...n,id:ids.get(n.id),parent:ids.get(n.parent)||n.parent}));
   nodes.forEach(resetPos);map.nodes.push(...nodes);sel=ids.get(sel);
 },true);
}
function expanded(id){
 const keep=id&&descendants(map.nodes,id);
 return layout({...map,nodes:map.nodes.filter(n=>!keep||!n.parent||keep.has(n.id)).map(n=>({...n,fold:false}))},portrait());
}
function slide(i){
 const steps=[null,...children('root').map(n=>n.id)];
 show=clamp(i,0,steps.length-1)+1;
 document.body.classList.add('showing');$('#showbar').hidden=false;
 scene=expanded(steps[show-1]);view.innerHTML=graphic(scene,null,null,false);
 $('#step').textContent=show+' / '+steps.length;
 action('prev').disabled=show===1;action('next').disabled=show===steps.length;
 fit();
}
function stop(){
 show=null;document.body.classList.remove('showing');$('#showbar').hidden=true;paint(true);
}
function download(blob,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download=title(map).replace(/[\\/:*?"<>|]/g,'-')+'.'+ext;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
async function exportFonts(){
 if($('#embedded'))return $('#embedded').textContent;
 const css=$('link[href="textcraft/fonts.css"]').sheet;
 const rules=Array.from(css.cssRules).filter(r=>r.style?.fontFamily?.includes('Commissioner'));
 const embedded=await Promise.all(rules.map(async r=>{
   const url=r.style.src.match(/url\(["']?([^"')]+)/)[1];
   const response=await fetch(new URL(url,css.href));
   if(!response.ok)throw Error();
   const bytes=new Uint8Array(await response.arrayBuffer());
   return r.cssText.replace(url,'data:font/woff2;base64,'+btoa(String.fromCharCode(...bytes)));
 }));
 return embedded.join('\n');
}
async function output(ext){
 if(ext==='json')return download(new Blob([JSON.stringify(map,null,2)],{type:'application/json'}),'mindmap.json');
 const sc=expanded(),b=bounds(sc.items);
 if(ext==='txt')return download(new Blob([sc.items.map(({n,depth})=>'  '.repeat(depth)+'• '+n.text+(n.note?' — '+n.note:'')).join('\n')],{type:'text/plain'}),'txt');
 const w=Math.ceil(b.w+88),h=Math.ceil(b.h+88);
 const fonts=await exportFonts().catch(()=>'');
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+[b.x-44,b.y-44,w,h].join(' ')+'"><style>'+fonts+'</style>'+canvasFill(sc.design.paper,b.x-44,b.y-44,w,h)+graphic(sc,null,null,false)+'</svg>';
 const blob=new Blob([svg],{type:'image/svg+xml'});
 if(ext==='svg')return download(blob,ext);
 const img=new Image();img.src=URL.createObjectURL(blob);
 try{
   await img.decode();
   const canvas=document.createElement('canvas'),scale=Math.min(2,8192/w,8192/h,Math.sqrt(16000000/(w*h)));
   canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   const png=await new Promise(resolve=>canvas.toBlob(resolve));
   if(!png)throw Error();
   download(png,'png');
 }catch{notify('Не вдалося створити PNG. Спробуйте SVG.')}
 finally{URL.revokeObjectURL(img.src)}
}
$('#file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
   if(file.size>180000000)throw Error();
   openMap(readMap(JSON.parse(await file.text())));
 }catch{notify('Не вдалося відкрити проєкт. Виберіть файл MindMap у форматі JSON.')}
};
function removeBranch(){
 if(!current().parent)return;
 const ids=descendants(map.nodes,sel),p=current().parent;
 confirmation('Видалити «'+current().text+'» разом із підгілками? Усього ідей — '+ids.size+'.',()=>change(()=>{
   map.nodes=map.nodes.filter(n=>!ids.has(n.id));sel=p;
 },true));
}
const layouts={auto:'За розміром екрана',both:'В обидва боки',right:'Праворуч',tree:'Списком під темою'};
function command(a){
 if(sheet.open)sheet.close();
 const n=current();
 if(a.startsWith('layout-'))return change(()=>map.layout=a.slice(7),true);
 if(['png','svg','txt','json'].includes(a))return output(a);
 if(['edit','peer','add'].includes(a))return editor(a);
 switch(a){
 case 'menu':return panel(a,'MindMap',button('library','Мої карти','home')+button('templates','Шаблони','grid')+button('open','Відкрити файл','upload')+button('find','Структура й пошук','list')+button('arrange','Розташування','layout')+button('present','Показати класу','play')+button('theme','Тема · '+({light:'світла',dark:'темна',auto:'системна'}[theme]),'moon')+button('help','Як працювати','help'));
 case 'theme':setTheme(({auto:'dark',dark:'light',light:'auto'})[theme]||'auto');try{localStorage.setItem('edvault-theme',theme)}catch{}return;
 case 'library':return library();
 case 'new':return form('new','Нова карта',nameField('Моя ідея'),d=>openMap(make(-1,d.get('text').trim())),'Створити');
 case 'templates':return chooseTemplate();
 case 'open':return $('#file').click();
 case 'undo':return historyStep(past,future);
 case 'redo':return historyStep(future,past);
 case 'find':return find();
 case 'move':return find(true);
 case 'arrange':return panel(a,'Розташування',Object.entries(layouts).map(([k,v])=>button('layout-'+k,v,k===map.layout?'check':'layout')).join('')+'<hr>'+button('reset','Вирівняти гілки','fit','Скинути ручні переміщення')+button('expand','Розгорнути все','list')+button('collapse','Лише головні гілки','fold'));
 case 'reset':return change(()=>map.nodes.forEach(resetPos),true);
 case 'expand':case 'collapse':return change(()=>map.nodes.forEach(x=>x.fold=a==='collapse'&&x.parent==='root'&&children(x.id).length>0),true);
 case 'fit':return fit();
 case 'minus':return zoom(cam.z/1.25);
 case 'plus':return zoom(cam.z*1.25);
 case 'actual':return zoom(1);
 case 'style':return style();
 case 'fold':return toggle();
 case 'actions':return panel(a,n.text,button('copy',n.parent?'Дублювати гілку':'Копіювати карту','copy')+(n.parent?button('move','Перенести під іншу ідею','layout')+(n.parent==='root'&&!scene.tree&&map.layout!=='right'?button('flip','На інший бік','peer'):'')+button('delete','Видалити гілку','trash'):''));
 case 'flip':return change(()=>{n.side*=-1;resetPos(n)},true);
 case 'copy':return duplicate();
 case 'delete':return removeBranch();
 case 'export':return panel(a,'Експорт',button('json','Проєкт MindMap','download','JSON · для подальшого редагування')+button('png','Зображення PNG','grid','Для презентацій і друку')+button('svg','Векторна карта SVG','layout','Для збільшення без втрати якості')+button('txt','Текстовий план','note','Усі ідеї з нотатками')+'<p>На зображеннях усі гілки розгорнуті. Текст нотаток є у файлах JSON і TXT.</p>');
 case 'present':return slide(0);
 case 'prev':return slide(show-2);
 case 'next':return slide(show);
 case 'stop':return stop();
 case 'help':return panel(a,'Як створити карту','<h3>1. Назвіть тему</h3><p>Двічі натисніть на центральну ідею. Додайте назву та за бажанням нотатку.</p><h3>2. Розвивайте ідеї</h3><p>Виберіть ідею й натисніть «Гілка» (Tab), щоб її доповнити, або «Поруч» (Enter) для ідеї того ж рівня.</p><h3>3. Упорядкуйте карту</h3><p>Перетягніть гілку на іншу ідею, щоб їх об’єднати. У меню «Стиль» можна додати значок або фото, а на вкладці «Уся карта» змінити палітру, лінії й тло. Для переміщення карти тягніть за тло. Масштабуйте двома пальцями або коліщатком.</p><p>Ctrl / ⌘ + Z скасовує дію, + F відкриває пошук, + S завантажує проєкт. Стрілки перемикають ідеї, F2 відкриває редактор.</p>');
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');
 if(b&&!b.disabled)command(b.dataset.do);

});
sheet.onpointerdown=e=>{if(e.target===sheet)sheet.close()};
const pointers=new Map();
let drag,pinch,tap;
function point(e){
 const r=stage.getBoundingClientRect();
 return {x:e.clientX-r.left,y:e.clientY-r.top};
}
function pair(){
 const [a,b]=pointers.values();
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
stage.onpointerdown=e=>{
 if(e.button!==0)return;
 e.preventDefault();document.activeElement.blur();
 stage.setPointerCapture(e.pointerId);
 const p=point(e);pointers.set(e.pointerId,p);
 if(pointers.size>1){
   if(drag?.offset)paint();
   drag=tap=null;pinch={...pair(),cam:{...cam}};return;
 }
 const id=!show&&e.target.closest('[data-id]')?.dataset.id;
 drag={...p,id,base:{...cam},expand:e.target.closest('[data-expand]')};
};
stage.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return;
 const p=point(e);pointers.set(e.pointerId,p);
 if(pinch){
   const mid=pair(),c=pinch.cam,z=clamp(c.z*mid.d/pinch.d,.01,4);
   cam={x:mid.x-(pinch.x-c.x)*z/c.z,y:mid.y-(pinch.y-c.y)*z/c.z,z};
   fitted=false;transform();return;
 }
 if(!drag)return;
 const dx=p.x-drag.x,dy=p.y-drag.y;
 if(!drag.moved&&Math.hypot(dx,dy)<5)return;
 drag.moved=true;tap=null;
 if(!drag.id||drag.id==='root'){
   cam.x=drag.base.x+dx;cam.y=drag.base.y+dy;fitted=false;transform();return;
 }
 sel=drag.id;
 const n=current(),kx=scene.tree?'tx':'dx',ky=scene.tree?'ty':'dy';
 drag.offset={[kx]:clamp((n[kx]||0)+dx/cam.z,-1e5,1e5),[ky]:clamp((n[ky]||0)+dy/cam.z,-1e5,1e5)};
 drag.skip??=descendants(map.nodes,sel);
 scene=layout({...map,nodes:map.nodes.map(o=>o===n?{...o,...drag.offset}:o)},portrait());
 drag.drop=scene.items.find(i=>!drag.skip.has(i.n.id)&&Math.abs((p.x-cam.x)/cam.z-i.x)<i.w/2&&Math.abs((p.y-cam.y)/cam.z-i.y)<i.h/2)?.n.id;
 draw(drag.drop);
};
stage.onpointerup=stage.onpointercancel=stage.onlostpointercapture=e=>{
 if(!pointers.delete(e.pointerId))return;
 if(pointers.size<2)pinch=null;
 const d=drag;drag=null;
 if(!d||show)return;
 if(e.type!=='pointerup'){paint();return}
 if(d.offset){
   if(d.drop)return reparent(d.drop);
   fitted=false;return change(()=>Object.assign(current(),d.offset));
 }
 if(d.moved||!d.id)return;
 sel=d.id;paint();
 if(d.expand)return toggle();
 if(tap?.id===sel&&performance.now()-tap.time<390){tap=null;setTimeout(()=>editor('edit'),40)}
 else tap={id:sel,time:performance.now()};
};
stage.onwheel=e=>{
 e.preventDefault();if(pointers.size)return;
 const p=point(e);zoom(cam.z*Math.exp(-clamp(e.deltaY,-240,240)*.002),p.x,p.y);
};
document.onkeydown=e=>{
 if(!map||sheet.open||pointers.size)return;
 const mod=e.ctrlKey||e.metaKey;
 let a;
 if(show)a={Escape:'stop',ArrowLeft:'prev',ArrowRight:'next',' ':'next'}[e.key];
 else if(mod)a={KeyS:'json',KeyZ:e.shiftKey?'redo':'undo',KeyY:'redo',KeyF:'find',KeyD:'copy'}[e.code];
 else if(e.key.startsWith('Arrow')){
   e.preventDefault();
   const i=selected(),dir=['ArrowUp','ArrowLeft'].includes(e.key)?-1:1;
   const [u,v]=['ArrowLeft','ArrowRight'].includes(e.key)?['x','y']:['y','x'];
   const score=o=>Math.abs(o[u]-i[u])+2*Math.abs(o[v]-i[v]);
   const next=scene.items.filter(o=>(o[u]-i[u])*dir>1).sort((a,b)=>score(a)-score(b))[0];
   if(next){sel=next.n.id;paint();reveal()}
   return;
 }else if(e.key==='Enter'&&e.target.closest('button'))return;
 else if(!e.shiftKey&&!(e.key==='Tab'&&e.target.closest('button')))a={Tab:'add',Enter:'peer',F2:'edit',Delete:'delete',Escape:'fit'}[e.key];
 if(a){e.preventDefault();command(a)}
};
let resizeTimer;
window.onresize=()=>{
 clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{
   if(!map)return;
   if(sheet.open){sheet.addEventListener('close',()=>paint(true),{once:true});return}
   if(show)slide(show-1);else paint(true);
 },100);
};
await document.fonts.load('600 16px Commissioner','Карта').catch(()=>{});
let active;
try{
 if(localStorage.getItem(key+'_recovered'))key+='_recovered';
 const saved=JSON.parse(localStorage.getItem(key));
 if(saved){
   maps=saved.maps.map(m=>({...readMap(m),id:m.id}));
   active=saved.active;
 }
}catch{key+='_recovered';notify('Не вдалося відновити бібліотеку. Відкрийте резервний файл проєкту.')}
openMap(maps.find(m=>m.id===active)||maps[0]||make(0));
