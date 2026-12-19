import {svg} from './render.js';

const readURL = blob=>new Promise((resolve,reject)=>{
  const reader = new FileReader();
  reader.onload=()=>resolve(reader.result);
  reader.onerror=()=>reject(Error('Не вдалося прочитати файл.'));
  reader.readAsDataURL(blob);
});

let fonts;
async function embeddedFonts() {
  if (!fonts) {
    const css = await Promise.all(['latin','cyrillic'].map(async subset=>{
      const file = new URL('../textcraft/fonts/jetbrains-mono-'+subset+'-wght-normal.woff2',import.meta.url);
      const response = await fetch(file);
      if (!response.ok) throw Error('Не вдалося завантажити шрифт. Перевірте з’єднання і повторіть.');
      const data = await readURL(new Blob([await response.arrayBuffer()],{type:'font/woff2'}));
      const range = subset==='cyrillic' ? 'U+0400-052F,U+2116' : 'U+0000-03FF,U+2000-2115,U+2117-FFFF';
      return `@font-face{font-family:'JetBrains Mono';font-weight:100 800;font-display:swap;src:url(${data}) format('woff2');unicode-range:${range}}`;
    }));
    const license=await fetch(new URL('./vendor/jetbrains-mono-OFL.txt',import.meta.url));
    if (!license.ok) throw Error('Не вдалося отримати ліцензію шрифту. Перевірте з’єднання.');
    fonts = '<metadata><![CDATA['+await license.text()+']]></metadata><style>'+css.join('')+'</style>';
  }
  return fonts;
}

export const fits = ({w,h},scale)=>Math.max(w,h)*scale<=16384 && w*h*scale*scale<=32000000;
export async function renderImage(scene,scale,vector=false) {
  if (!vector && !fits(scene,scale)) throw Error('Зображення завелике для PNG. Зменште масштаб, скоротіть код або виберіть SVG.');
  const markup = svg(scene,vector ? 1 : scale,vector ? await embeddedFonts() : '',vector);
  const file = new Blob([markup],{type:'image/svg+xml;charset=utf-8'});
  if (vector) return file;
  const url=URL.createObjectURL(file);
  const canvas=document.createElement('canvas');
  try {
    const image=new Image();
    image.src=url;
    // Декодування SVG у <img> не чекає вбудованих шрифтів у всіх браузерах.
    // Малюємо текст окремо у фізичній роздільності за координатами того самого макета.
    const fonts = new Set(scene.words.map(t=>t.weight+' '+t.size+'px "JetBrains Mono"'));
    await Promise.all([image.decode(), ...Array.from(fonts,font=>document.fonts.load(font,'AaЯї'))]);
    canvas.width=scene.w*scale;
    canvas.height=scene.h*scale;
    const ctx=canvas.getContext('2d');
    if (!ctx) throw Error('Недостатньо пам’яті. Зменште масштаб PNG.');
    ctx.drawImage(image,0,0);
    ctx.scale(scale,scale);
    ctx.direction='ltr';
    ctx.fontKerning='none';
    for (const t of scene.words) {
      ctx.globalAlpha=t.alpha;
      ctx.font=t.weight+' '+t.size+'px "JetBrains Mono",monospace';
      ctx.textAlign=t.align==='middle'?'center':t.align;
      ctx.fillStyle=t.color;
      // Моноширинні лігатури на кшталт => не повинні перетворюватися на стрілку.
      if (/^[\x20-\x7E]+$/.test(t.text) && /[=<>!&|:.+*/-]{2}/.test(t.text) && t.align==='start') {
        for (let i=0;i<t.text.length;i++) ctx.fillText(t.text[i],t.x+i*t.size*.6,t.y);
      } else ctx.fillText(t.text,t.x,t.y);
    }
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if (!png) throw Error('Не вдалося створити PNG. Зменште масштаб або виберіть SVG.');
    return png;
  } finally {
    URL.revokeObjectURL(url);
    canvas.width=canvas.height=0;
  }
}

export function download(blob,name) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}

// Декодуємо лише растрові зображення. В SVG потрапляє локальна копія без метаданих.
export async function photoData(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>20000000)
    throw Error('Виберіть JPEG, PNG або WebP до 20 МБ.');
  const bitmap=await createImageBitmap(file);
  const k=Math.min(1,3200/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*k));
  canvas.height=Math.max(1,Math.round(bitmap.height*k));
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const data=canvas.toDataURL('image/webp',.94);
  if (data.length>3800000) throw Error('Виберіть менше фото, щоб зберегти проєкт у браузері.');
  return data;
}
