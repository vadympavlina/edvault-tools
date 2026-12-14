// Palettes keep a stable index so an entire branch can be recoloured at once.
export const palettes=[
 ['Веселка','#7450d5','#168575','#d95472','#3674dc','#be7107','#1785ac','#508b35','#dd5832'],
 ['Океан','#036b96','#07807c','#4551b2','#058caf','#1a5699','#15956d','#48699e','#205379'],
 ['Сад','#288766','#9c6f12','#66832c','#237080','#bb5174','#418539','#aa552c','#0d7676'],
 ['Захід сонця','#d44866','#b95218','#904fa4','#b1780c','#a83d60','#d35e40','#bf378a','#915432'],
 ['Лаванда','#7847c0','#5356ba','#b04494','#4d70b8','#854286','#6159ad','#903ead','#c3548c'],
 ['Графіт','#37445d','#486472','#56627b','#343e50','#58606b','#4f627d','#465068','#596473']
];
export const papers={
 dots:['Крапки','#f8f9fd'], plain:['Біле','#ffffff'], grid:['Клітинка','#f6faff'],
 sand:['Пісок','#fff7e7'],mint:['М’ята','#eaf8f2'],lilac:['Бузок','#f3eeff']
};
export const lines={curve:'Дуга',straight:'Пряма',step:'Кути',dash:'Штрихи'};
export const shapes={round:'М’яка',pill:'Овал',box:'Рамка',hex:'Кристал',tag:'Ярлик',cut:'Зріз'};
export const fills={auto:'Авто',tint:'Легка',solid:'Щільна',white:'Контур'};
export const sizes={small:'Малий',normal:'Звичайний',large:'Великий'};
export const validHex=value=>typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value);
export function scheme(data){
 return {
   palette:Number.isInteger(data.palette)&&palettes[data.palette]?data.palette:0,
   paper:Object.hasOwn(papers,data.paper)?String(data.paper):'dots',
   line:Object.hasOwn(lines,data.line)?String(data.line):'curve',
   weight:[1,2,3].includes(data.weight)?data.weight:2
 };
}
export function light(color){
 const rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16));
 return 'rgb('+rgb.map(c=>Math.round(255*.86+c*.14)).join(',')+')';
}
export function inkFor(color){
 const [r,g,b]=color.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b>.205?'#070d17':'#ffffff';
}
export function canvasFill(key,x,y,w,h){
 const grid=key==='grid';
 const mark=grid?'<path d="M0 20V0H20" stroke="#ccdff0" fill="none"/>':'<circle cx="10" cy="10" r="1" fill="#dbe0ed"/>';
 const rect='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"';
 return rect+' fill="'+papers[key][1]+'"/>'+(grid||key==='dots'?'<defs><pattern id="paper" width="20" height="20" patternUnits="userSpaceOnUse">'+mark+'</pattern></defs>'+rect+' fill="url(#paper)"/>':'');
}
export function outline(shape,w,h,r){
 const m=w-12,b=h-12;
 switch(shape){
   case 'hex':return 'path d="M12 0H'+m+'L'+w+' '+h/2+' '+m+' '+h+'H12L0 '+h/2+'Z"';
   case 'tag':return 'path d="M0 0H'+m+'L'+w+' '+h/2+' '+m+' '+h+'H0Z"';
   case 'cut':return 'path d="M12 0H'+w+'V'+b+'L'+m+' '+h+'H0V12Z"';
   default:return 'rect width="'+w+'" height="'+h+'" rx="'+r+'"';
 }
}
