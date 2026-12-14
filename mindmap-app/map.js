import {palettes,scheme,shapes,fills,sizes,validHex,light,inkFor,outline} from './design.js';
import {paths} from './icons.js';
export const colors=[
 ['#7450d5','#eee9ff','Фіолетовий'],['#168575','#d8f6ed','М’ятний'],
 ['#d95472','#ffe6ee','Рожевий'],['#3674dc','#e2eeff','Синій'],
 ['#be7107','#fff1cf','Бурштиновий'],['#1785ac','#daf4ff','Блакитний'],
 ['#508b35','#e6f6d6','Зелений'],['#dd5832','#ffe6db','Кораловий']
];
export const templates=[
 ['Космічна місія','rocket',[
 ['Планета','planet','Марс','Умови життя'],['Екіпаж','team','Пілот','Дослідники'],['Маршрут','compass','Старт із Землі','Посадка'],
 ['Обладнання','gear','Скафандри','Робот'],['Досліди','flask','Зразки ґрунту','Пошук води'],['База','home','Сонячні панелі','Теплиця']]],
 ['Мій проєкт','bulb',[['Ідея','star','Яку проблему вирішуємо?','Для кого?'],['Команда','team','Ролі','Обов’язки'],['Ресурси','gear','Інструменти','Бюджет'],['План','clock','Етапи','Дедлайни'],['Результат','flag','Демонстрація','Відгуки']]],
 ['Конспект уроку','book',[['Поняття','bulb','Терміни','Визначення'],['Приклади','note','З уроку','З життя'],['Запитання','help','Що уточнити?'],['Практика','check','Завдання','Висновок']]],
 ['Ідея гри','star',[['Світ','planet','Локації','Атмосфера'],['Герої','team','Гравець','Помічники'],['Правила','book','Ціль','Перешкоди'],['Стиль','palette','Музика','Графіка']]],
 ['Екосистема','leaf',[['Живі організми','leaf','Рослини','Тварини'],['Середовище','planet','Вода','Повітря'],['Зв’язки','layout','Ланцюги живлення'],['Охорона','heart','Як ми допоможемо?']]],
 ['Мої цілі','flag',[['Хочу','heart','Мрія','Мотивація'],['Вмію','star','Сильні сторони'],['Навчуся','book','Нові навички'],['Зроблю','check','Перший крок','Цього місяця']]]
];
export const marks=['','bulb','star','flag','team','book','heart','rocket','planet','gear','home','leaf','clock','check','flask','compass','help','palette','note','layout'];
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
export function make(index=-1,title='Моя ідея'){
 const [name,mark,branches]=templates[index]||[title,'bulb',[]];
 const nodes=[{id:'root',text:name,parent:null,mark}];
 branches.forEach(([text,mark,...sub],i)=>{
   const id=uid();
   nodes.push({text,id,mark,parent:'root',side:i<Math.ceil(branches.length/2)?-1:1,color:i});
   for(const text of sub) nodes.push({text,id:uid(),parent:id});
 });
 return {id:uid(),nodes,layout:'auto',...scheme({})};
}
export function readMap(data){
 const bad=()=>{throw Error('Перевірте файл. Потрібна карта MindMap у форматі JSON.')};
 if(!data || !Array.isArray(data.nodes) || !data.nodes.length || data.nodes.length>1000)bad();
 const ids=new Set();
 const nodes=data.nodes.map(n=>{
   if(!n || typeof n.id!=='string'|| !/^[a-z0-9_-]{1,64}$/i.test(n.id)||ids.has(n.id)||typeof n.text!=='string'||!n.text.trim()||n.text.length>120)bad();
   ids.add(n.id);
   const obj={id:n.id,parent:n.parent,text:n.text,side:n.side===-1?-1:1,
    note:typeof n.note==='string'?n.note.slice(0,1500):'',mark:marks.includes(n.mark)?n.mark:'',
    shape:Object.hasOwn(shapes,n.shape)?String(n.shape):'round',fold:!!n.fold};
   if(Object.hasOwn(fills,n.fill))obj.fill=String(n.fill);
   if(Object.hasOwn(sizes,n.size))obj.size=String(n.size);
   if(validHex(n.custom))obj.custom=n.custom;
   if(n.bold===true)obj.bold=true;
   if(n.photo){
     if(typeof n.photo!=='string'||n.photo.length>150000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(n.photo))bad();
     obj.photo=n.photo;
   }
   if(Number.isInteger(n.color)&&colors[n.color])obj.color=n.color;
   for(const key of ['dx','dy','tx','ty'])if(Number.isFinite(n[key])&&Math.abs(n[key])<=1e5)obj[key]=n[key];
   return obj;
 });
 const byId=new Map(nodes.map(n=>[n.id,n]));
 if(nodes[0].id!=='root'||nodes[0].parent!==null)bad();
 for(let n of nodes){
   let depth=0;
   while(n.id!=='root'){
     n=byId.get(n.parent);
     if(!n||++depth>100)bad();
   }
 }
 return {nodes,id:uid(),...scheme(data),layout:['auto','right','tree','both'].includes(data.layout)?data.layout:'auto'};
}
export function descendants(nodes,id){
 const ids=new Set([id]);
 const kids=new Map();
 for(const n of nodes){
   if(!kids.has(n.parent))kids.set(n.parent,[]);
   kids.get(n.parent).push(n.id);
 }
 for(const key of ids)for(const child of kids.get(key)||[])ids.add(child);
 return ids;
}
const font='Commissioner,Arial,sans-serif';
const ctx=document.createElement('canvas').getContext('2d');
function measure(text,fs,weight,width){
 ctx.font=weight+' '+fs+'px '+font;
 const lines=[];
 let line='';
 for(const word of text.trim().split(/\s+/)){
   if(line&&ctx.measureText(line+' '+word).width>width){lines.push(line);line=''}
   if(line)line+=' ';
   for(const ch of word){
     if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line=''}
     line+=ch;
   }
 }
 lines.push(line);
 return {lines,width:Math.ceil(Math.max(...lines.map(l=>ctx.measureText(l).width)))};
}
export function layout(map,portrait){
 const tree=map.layout==='tree'||(map.layout==='auto'&&portrait);
 const byId=new Map(map.nodes.map(n=>[n.id,{n,kids:[]}]));
 for(const item of byId.values())if(item.n.parent)byId.get(item.n.parent).kids.push(item);
 const root=byId.get('root'),items=[];
 const gap=tree?10:18;
 function size(it,depth,parent){
   const n=it.n;
   it.depth=depth; it.parent=parent;
   it.col=n.color??parent?.col??0;
   it.color=n.custom??(n.color==null&&parent?parent.color:palettes[map.palette][it.col+1]);
   const fs=({large:4,small:-2}[n.size]||0)+(tree?[19,15,14]:[24,19,16])[Math.min(depth,2)];
   const wt=n.bold?820:depth===0?700:depth===1?650:500;
   const label=measure(n.text,fs,wt,tree?(depth?110:205):depth?178:240);
   const badge=n.mark?(tree?23:depth?33:42):0;
   const photo=n.photo?(tree?68:102):0;
   const pad=['hex','tag','cut'].includes(n.shape)?12:0;
   Object.assign(it,{fs,wt,badge,photo,pad,lines:label.lines,
     w:Math.max(photo?photo*1.45:54,pad*2+label.width+badge+(tree?24:depth>1?32:42)+(n.note?18:0)),
     h:photo+Math.ceil(label.lines.length*fs*1.28)+(tree?(depth?16:22):depth===0?38:depth===1?28:21)});
   it.open=n.fold?[]:it.kids;
   items.push(it);
   it.open.forEach(c=>size(c,depth+1,it));
   it.span=Math.max(it.h,sum(it.open,gap));
 }
 const sum=(list,g)=>list.reduce((a,b)=>a+b.span,0)+Math.max(0,list.length-1)*g;
 size(root,0,null);
 root.x=0;root.y=0;
 function place(parent,list,sign,g,from){
   let y=from??parent.y-sum(list,g)/2;
   for(const it of list){
     const n=it.n;
     const dx=tree?n.tx:n.dx,dy=tree?n.ty:n.dy;
     it.sign=sign;
     it.x=(tree&&parent===root ? 40+it.w/2 :
       parent.x+sign*(parent.w/2+it.w/2+(tree?38:parent===root?104:68)))+(dx||0);
     it.y=y+it.span/2+(dy||0);
     place(it,it.open,sign,gap);
     y+=it.span+g;
   }
 }
 if(tree){
   root.x=root.w/2;
   place(root,root.open,1,17,root.h/2+22);
 }else{
   for(const sign of [-1,1])place(root,root.open.filter(it=>(map.layout==='right'?1:it.n.side)===sign),sign,55);
 }
 return {items,root,tree,design:map};
}
export function bounds(items){
 const x=Math.min(...items.map(i=>i.x-i.w/2)),y=Math.min(...items.map(i=>i.y-i.h/2));
 return {x,y,w:Math.max(...items.map(i=>i.x+i.w/2))-x,h:Math.max(...items.map(i=>i.y+i.h/2))-y};
}
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function connector({x,y,w,parent:p},{tree,root,design}){
 const sign=x>=p.x?1:-1;
 const x1=p.x+sign*(p.w/2-4),x2=x-sign*(w/2-4),mid=(x1+x2)/2;
 const start='M'+x1+' '+p.y, end=x2+' '+y;
 const path=tree&&p===root?
   'M17 '+p.y+(design.line==='step'?'V'+y:design.line==='straight'?'V'+(y-13)+'L30 '+y:'V'+(y-14)+'Q17 '+y+' 31 '+y)+'H'+x2:
   design.line==='straight'?start+'L'+end:
   design.line==='step'?start+'H'+mid+'V'+y+'H'+x2:
   start+' C'+mid+' '+p.y+' '+mid+' '+y+' '+end;
 return path;
}
export function graphic(scene,selected,drop,ui=true){
 const {items,root,tree,design}=scene;
 const links=[],nodes=[];
 for(const it of items){
   const {n,x,y,w,h,depth:d,fs,wt,badge,lines,parent:p}=it;
   const {color,photo,pad}=it;
   const fill=n.fill||'auto',solid=fill==='solid'||(!d&&fill==='auto');
   const tint=(!design.palette&&!n.custom&&color===colors[it.col][0])?colors[it.col][1]:light(color);
   const central=!d;
   if(p){
     const path=connector(it,scene);
     const dash=design.line==='dash'?' stroke-dasharray="7 7"':'';
     links.push('<path '+(ui?'data-link="'+n.id+'" ':'')+'fill="none" stroke="'+color+'" stroke-linecap="round" stroke-width="'+((d===1&&!tree?5:2.6)*design.weight/2)+'"'+dash+' opacity="'+(d===1?.88:.67)+'" d="'+path+'"/>');
   }
   const r=n.shape==='box'?5:n.shape==='pill'?Math.min(h/2,photo?22:34):tree?11:central?23:d===1?17:13;
   const primary=central&&!design.palette&&n.color==null&&!n.custom?'#283b9f':color;
   const tinted=fill==='tint'||(fill==='auto'&&d===1);
   const bg=solid?primary:tinted?tint:'#fff';
   const ink=solid?inkFor(bg):'#202841';
   const accent=solid?ink:(inkFor(color)==='#ffffff'?color:'#27304c');
   const offset=badge/2-(n.note?9:0);
   const frame=outline(n.shape,w,h,r);
   let body='<'+frame+' transform="translate(0 3)" fill="#202851" opacity=".07"/>';
   if(ui&&(selected===n.id||drop===n.id)){
     body+='<rect x="-4" y="-4" width="'+(w+8)+'" height="'+(h+8)+'" rx="'+(r+4)+'" fill="none" stroke="'+(drop===n.id?'#12ac78':'#5065ed')+'" stroke-width="2" vector-effect="non-scaling-stroke"/>';
   }
   body+='<'+frame+' fill="'+bg+'" stroke="'+(solid?bg:color)+'" stroke-opacity="'+(fill==='white'?1:d===1?.55:.34)+'" stroke-width="1.5"/>';
   if(photo)body+='<image x="'+(pad+9)+'" y="9" width="'+(w-18-2*pad)+'" height="'+(photo-6)+'" preserveAspectRatio="xMidYMid meet" href="'+n.photo+'"/>';
   const cy=(h+photo)/2;
   if(n.mark){
     const s=tree?18:central?31:24;
     body+='<g transform="translate('+(pad+(tree?12:central?19:17))+' '+(cy-s/2)+') scale('+s/24+')" stroke="'+accent+'" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+paths[n.mark]+'"/></g>';
   }
   if(n.note)body+='<path transform="translate('+(w-pad-25)+' '+(cy-7)+') scale(.6)" stroke="'+accent+'" fill="none" stroke-width="2" d="'+paths.note+'"/>';
   lines.forEach((line,k)=>{
     body+='<text x="'+(w/2+offset)+'" y="'+(cy+fs*.34+(k-(lines.length-1)/2)*fs*1.28)+'" fill="'+ink+'" text-anchor="middle" font-size="'+fs+'" font-weight="'+wt+'">'+esc(line)+'</text>';
   });
   if(n.fold&&it.kids.length){
     body+='<g data-expand="true" transform="translate('+(it.sign<0?0:w)+' 0)"><circle r="13" fill="'+color+'"/><text y="4" font-weight="700" font-size="12" text-anchor="middle" fill="'+inkFor(color)+'">+'+it.kids.length+'</text></g>';
   }
   nodes.push('<g transform="translate('+(x-w/2)+' '+(y-h/2)+')" '+(ui?'data-id="'+n.id+'" role="button" aria-label="'+esc(n.text)+'"':'')+'>'+body+'</g>');
 }
 return '<g font-family="'+font+'">'+links.join('')+nodes.join('')+'</g>';
}
