import {icon} from './icons.js';
import {layout,graphic,bounds,marks} from './map.js';
import {palettes,papers,lines,shapes,fills,sizes,scheme,outline} from './design.js';

const names=['Без значка','Ідея','Зірка','Мета','Команда','Книга','Серце','Ракета','Планета','Механізм','Будинок','Листок','Час','Виконано','Досліди','Компас','Питання','Палітра','Нотатка','Схема'];
const tabs={idea:'Ідея',art:'Значки й фото',map:'Уся карта'};
const row=(title,buttons,cols=3)=>'<h3>'+title+'</h3><div class="choices" style="--cols:'+cols+'">'+buttons+'</div>';
const option=(key,v,title,html=title)=>'<button type="button" data-prop="'+key+'" data-value="'+v+'" title="'+title+'" aria-label="'+title+'">'+html+'</button>';
const group=(title,key,values,cols,draw)=>row(title,Object.entries(values).map(([v,name])=>option(key,v,name,draw?draw(v,name):name)).join(''),cols);
const chip=color=>'<i class="sw" style="background:'+color+'"></i>';
const shapesIcon=(v,name)=>'<svg width="30" height="20" viewBox="-2 -2 50 30"><'+outline(v,46,26,v==='pill'?13:v==='box'?1:7)+' stroke="currentColor" stroke-width="2.4" fill="none"/></svg>'+name;
const linePaths={curve:'M2 2C20 2 12 15 30 15',straight:'M2 2L30 15',dash:'M2 2C20 2 12 15 30 15',step:'M2 2H16V15H30'};
const lineIcon=(v,name)=>'<svg width="32" height="17"><path d="'+linePaths[v]+'" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="'+(v==='dash'?'4 4':'none')+'"/></svg>'+name;

async function resizePhoto(file){
 if(file.size>16000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error();
 const image=await createImageBitmap(file);
 try{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   const ratio=Math.min(1,480/image.width,300/image.height);
   canvas.width=Math.max(1,Math.round(image.width*ratio));
   canvas.height=Math.max(1,Math.round(image.height*ratio));
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(image,0,0,canvas.width,canvas.height);
   const data=canvas.toDataURL('image/jpeg',.8);
   if(!data.startsWith('data:image/jpeg;base64,')||data.length>150000)throw Error();
   return data;
 }finally{image.close()}
}

export function studio(content,map,it,commit,live){
 const item={...it.n},design=scheme(map);
 let tab=live?.tab||'idea';
 const f=content.querySelector('form');
 const preview=f.querySelector('.sample'),controls=f.querySelector('.controls');
 const submit=f.querySelector('[type=submit]');
 const inherited=()=>item.custom||(!item.parent&&item.color==null&&!design.palette?'#283b9f':item.color==null&&it.parent?it.parent.color:palettes[design.palette][(item.color??0)+1]);
 f.querySelector('.tabs').innerHTML=Object.entries(tabs).map(([k,v])=>option('tab',k,v)).join('');
 function render(){
   if(tab==='idea'){
     controls.innerHTML=row('Колір гілки',palettes[design.palette].slice(1).map((c,i)=>option('color',i,c,chip(c))).join(''),8)+
     '<div class="custom"><label><input type="color" aria-label="Власний колір" value="'+inherited()+'">Свій колір</label>'+option('resetColor','','Автоматично')+'</div>'+
     group('Заповнення','fill',fills,4)+group('Форма','shape',shapes,3,shapesIcon)+
     group('Розмір тексту','size',sizes,3)+option('bold','','Жирний текст','<b>Жирний текст</b>');
   }else if(tab==='art'){
     controls.innerHTML='<h3>Зображення над назвою</h3><div class="upload"><button type="button" data-upload>'+icon('upload')+(item.photo?'Замінити фото':'Додати фото')+'</button><input type="file" hidden accept="image/png,image/jpeg,image/webp">'+(item.photo?option('remove','','Прибрати фото',icon('trash')):'')+'</div><p role="status">JPG, PNG або WebP до 16 МБ</p>'+
       row('Значок',marks.map((m,i)=>option('mark',m,names[i],icon(m||'close'))).join(''),6);
   }else{
     controls.innerHTML=row('Палітра карти',palettes.map(([name,...colors],i)=>option('palette',i,name,'<span class="strip">'+colors.slice(0,5).map(chip).join('')+'</span>'+name)).join(''),3)+
       group('З’єднання','line',lines,4,lineIcon)+group('Товщина ліній','weight',{1:'Тонкі',2:'Звичайні',3:'Товсті'},3)+
       row('Тло',Object.entries(papers).map(([key,[name,c]])=>option('paper',key,name,'<i data-paper="'+key+'" style="background-color:'+c+'"></i>'+name)).join(''));
   }
   controls.scrollTop=0;
   update();
 }
 function update(){
   const state={shape:'round',fill:'auto',size:'normal',mark:'',...item,...design,tab};
   for(const btn of f.querySelectorAll('[data-prop]')){
     const {prop,value}=btn.dataset;
     const active=prop==='bold'?!!item.bold:prop==='color'?(!item.custom&&item.color===+value):String(state[prop])===value;
     btn.setAttribute('aria-pressed',active);
   }
   if(live)return;
   const example={...map,...design,nodes:map.nodes.map(n=>n.id===item.id?item:n)};
   const sc=layout(example,false);
   if(tab!=='map'){
     const node=sc.items.find(i=>i.n.id===item.id);
     sc.root={...node,x:0,y:0,parent:null,kids:[]};
     sc.items=[sc.root];
   }
   const b=bounds(sc.items);
   preview.dataset.paper=design.paper;preview.style.backgroundColor=papers[design.paper][1];
   const w=Math.max(b.w+30,260),h=Math.max(b.h+26,98);
   preview.innerHTML='<svg viewBox="'+[b.x+(b.w-w)/2,b.y+(b.h-h)/2,w,h].join(' ')+'">'+graphic(sc,null,null,false)+'</svg>';
 }
 f.onclick=e=>{
   const btn=e.target.closest('button');if(!btn)return;
   if(btn.hasAttribute('data-upload'))return controls.querySelector('[type=file]').click();
   const {prop,value}=btn.dataset;
   if(!prop)return;
   if(prop==='tab'){tab=value;if(live)live.tab=tab;render();return}
   if(prop==='remove'){delete item.photo;render();if(live)commit(item,design);return}
   if(prop==='color'||prop==='resetColor'){
     delete item.custom;delete item.color;
     if(prop==='color')item.color=+value;
     controls.querySelector('[type=color]').value=inherited();
   }else if(prop==='bold')item.bold=!item.bold;
   else if(prop in design)design[prop]=['palette','weight'].includes(prop)?+value:value;
   else item[prop]=value;
   update();
   if(live)commit(item,design);
 };
 f.oninput=e=>{
   if(e.target.type==='color'){item.custom=e.target.value;update()}
 };
 f.onchange=async e=>{
   if(e.target.type==='color'&&live){item.custom=e.target.value;commit(item,design)}
   if(e.target.type!=='file'||!e.target.files.length)return;
   submit.disabled=true;
   try{item.photo=await resizePhoto(e.target.files[0]);if(!f.isConnected)return;render();if(live)commit(item,design)}
   catch{if(tab==='art')controls.querySelector('p').textContent='Не вдалося додати фото. Виберіть JPG, PNG або WebP до 16 МБ.'}
   finally{submit.disabled=false}
 };
 f.onsubmit=e=>{e.preventDefault();if(!submit.disabled)commit(item,design)};
 render();
}
