export const languages = {
  auto:'Автоматично', javascript:'JavaScript', python:'Python', typescript:'TypeScript',
  xml:'HTML / XML', css:'CSS', json:'JSON', cpp:'C++', csharp:'C#', c:'C', java:'Java',
  php:'PHP', sql:'SQL', bash:'Bash', go:'Go', rust:'Rust', kotlin:'Kotlin', swift:'Swift',
  lua:'Lua', ruby:'Ruby', r:'R', scss:'SCSS', less:'Less', markdown:'Markdown', yaml:'YAML',
  graphql:'GraphQL', diff:'Diff', ini:'INI', perl:'Perl', plaintext:'Простий текст'
};
export const extensions = {
  js:'javascript', mjs:'javascript', jsx:'javascript', ts:'typescript', tsx:'typescript', html:'xml',
  htm:'xml', py:'python', sh:'bash', cs:'csharp', rb:'ruby', kt:'kotlin', hpp:'cpp', h:'c', yml:'yaml',
  md:'markdown', rs:'rust', pl:'perl', txt:'plaintext'
};

export const gradients = [
  ['Ірис', '#5766f6','#af86fc','#ffaaca'], ['Лагуна','#14b8b1','#60ebcd','#baffcd'],
  ['Персик','#ff9672','#ffb377','#ffe6a1'], ['Захід','#f0548c','#ff897c','#ffd18f'],
  ['Океан','#3154dc','#35a8ff','#62e8f6'], ['Бузок','#8143e5','#d688fc','#f5cbff'],
  ['Полярне сяйво','#2646ad','#339ada','#75ffbf'], ['Цукрова вата','#72bcff','#d5cbff','#ffafe2'],
  ['Весна','#20a481','#8ad77e','#e2f799'], ['Вишня','#9d267a','#f44685','#ff886e'],
  ['Срібло','#929fbc','#d7deec','#f9faff'], ['Графіт','#101426','#303752','#657292']
];

// Ті самі ролі кольорів у редакторі та на зображенні.
export const themes = [
  ['Midnight','#191b2e','#e5e8ff','#8992b4','#c995ff','#9de5bf','#ffb779','#78bfff','#ff91a6','#84deef'],
  ['Dracula','#282a36','#f8f8f2','#939bc3','#ff79c6','#f1fa8c','#bd93f9','#50fa7b','#ffb86c','#8be9fd'],
  ['GitHub','#ffffff','#24292f','#656d76','#cf222e','#0a3069','#0550ae','#6639ba','#953800','#116329'],
  ['Monokai','#272822','#f8f8f2','#a4a59a','#f92672','#e6db74','#ae81ff','#a6e22e','#fd971f','#66d9ef'],
  ['Nord','#2e3440','#eceff4','#a3b2c9','#81a1c1','#a3be8c','#b48ead','#88c0d0','#ebcb8b','#8fbcbb'],
  ['Latte','#eff1f5','#4c4f69','#6c6f85','#8839ef','#267420','#b94d00','#1e56dc','#bb184a','#006c76']
].map(([name,bg,fg,muted,keyword,string,number,fn,variable,type]) =>
  ({name,bg,fg,muted,keyword,string,number,fn,variable,type}));

export const sample = [
  'const students = ["Анна", "Максим", "Софія"];', '',
  'function greet(name) {', '  return `Привіт, ${name}!`;', '}', '',
  'students.forEach(name => {', '  console.log(greet(name));', '});'
].join('\n');

export function filename(doc,lang) {
  if (doc.name) return doc.name;
  if (doc.code===sample && lang==='javascript') return 'greeting.js';
  const ext=Object.keys(extensions).find(key=>extensions[key]===lang);
  return 'snippet.'+(ext||lang);
}

export const defaults = {
  version:1, code:sample, name:'', language:'auto', syntax:true,
  theme:0, background:'gradient', preset:0, color:'#695cf2', endColor:'#ffbad9',
  angle:125, photo:'', frame:'mac', title:true, shadow:true, padding:60, radius:16,
  fontSize:20, weight:500, spacing:1.6, tab:2, numbers:true, start:1, columns:48,
  wrap:true, marks:[], hidden:[], masks:[], highlights:[], steps:[], dim:false, accent:'#7496ff', scale:3
};

export const ranges = {
  theme:[0,themes.length-1], preset:[-1,gradients.length-1], angle:[0,360], padding:[0,120],
  radius:[0,36], fontSize:[12,40], weight:[300,800], spacing:[1.2,2.2], tab:[1,8],
  start:[1,99999], columns:[24,140], scale:[1,4]
};
export const maxCode = 50000, maxLines = 500;

export function checkCode(text) {
  if (typeof text !== 'string' || /[\u0000-\u0008\u000b-\u001f\ufffe\uffff]/.test(text))
    throw Error('Виберіть текстовий файл з кодуванням UTF-8.');
  if (text.length > maxCode || text.split('\n').length > maxLines)
    throw Error('Вставте фрагмент до 500 рядків і 50 000 символів.');
  return text;
}
export function validate(obj) {
  const invalid = () => { throw Error('Не вдалося прочитати проєкт CodeSnap. Перевірте файл.'); };
  if (obj?.version !== 1) invalid();
  const doc = {};
  for (const [k,value] of Object.entries(defaults)) {
    // Перші проєкти версії 1 містили лише виділення цілих рядків.
    const v = k==='highlights' && obj[k]===undefined ? [] : obj[k];
    if (typeof v !== typeof value) invalid();
    if (k in ranges) {
      const [min,max] = ranges[k];
      if (!(v >= min && v <= max) || (k !== 'spacing' && !Number.isInteger(v))) invalid();
    }
    doc[k] = v;
  }
  checkCode(doc.code);
  if (!Object.hasOwn(languages,doc.language) || !['mac','win','vscode','none'].includes(doc.frame)
    || !['gradient','solid','photo','none'].includes(doc.background) || doc.name.length > 80
    || /[\x00-\x1f]/.test(doc.name) || ![doc.color,doc.endColor,doc.accent].every(c=>/^#[\da-f]{6}$/i.test(c))
    || (doc.photo && !/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(doc.photo))
    || (doc.background === 'photo' && !doc.photo)) invalid();
  const count = doc.code.split('\n').length;
  const lines = list => {
    if (!Array.isArray(list) || list.length > count || list.some(n=>!Number.isInteger(n)||n<0||n>=count)) invalid();
    return ordered(list);
  };
  doc.marks = lines(doc.marks);
  doc.hidden = lines(doc.hidden);
  if (!Array.isArray(doc.steps) || doc.steps.length > 100 || !Array.isArray(doc.masks) || doc.masks.length > 500) invalid();
  doc.steps = doc.steps.map(step=>{
    if (!step || typeof step.note !== 'string' || step.note.length > 160 || !step.lines?.length || /[\x00-\x1f]/.test(step.note)) invalid();
    const arrow=step.arrow ?? 0;
    if (!Number.isInteger(arrow) || arrow<0 || arrow>maxCode) invalid();
    return {lines:lines(step.lines),note:step.note,arrow};
  });
  doc.masks = doc.masks.map(pair=>{
    if (!Array.isArray(pair) || pair.length!==2 || !pair.every(Number.isInteger) || pair[0]<0 || pair[1]<=pair[0] || pair[1]>doc.code.length) invalid();
    return pair;
  });
  if (!Array.isArray(doc.highlights) || doc.highlights.length>500) invalid();
  let end=0;
  for (const span of doc.highlights) {
    if (!Array.isArray(span) || span.length!==3) invalid();
    const [a,b,color]=span;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a<end || b<=a || b>doc.code.length
      || typeof color!=='string' || !/^#[0-9a-f]{6}$/i.test(color)) invalid();
    end=b;
  }
  return doc;
}

export const ordered = list => [...new Set(list)].sort((a,b)=>a-b);
export function parseLines(value,doc) {
  const result = new Set(), size = doc.code.split('\n').length;
  if (!value.trim()) return [];
  for (const part of value.split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    const a = Number(m?.[1])-doc.start, b = Number(m?.[2] || m?.[1])-doc.start;
    if (!m || a<0 || b>=size || b<a) throw Error('Укажіть номери від '+doc.start+' до '+(doc.start+size-1)+'.');
    for (let i=a; i<=b; i++) result.add(i);
  }
  return ordered(result);
}

export function formatLines(lines,start) {
  const parts = [];
  for (let i=0; i<lines.length; i++) {
    const a = lines[i];
    while (lines[i+1]===lines[i]+1) i++;
    parts.push(a===lines[i] ? String(start+a) : (start+a)+'–'+(start+lines[i]));
  }
  return parts.join(', ');
}

// Виділення не перекриваються. Новий маркер замінює лише вибрану частину попереднього.
export function highlightRange(spans,from,to,color) {
  const parts=[];
  for (const [a,b,c] of spans) {
    if (a<from) parts.push([a,Math.min(b,from),c]);
    if (b>to) parts.push([Math.max(a,to),b,c]);
  }
  if (color && from<to) parts.push([from,to,color]);
  const result=[];
  for (const part of parts.sort((a,b)=>a[0]-b[0])) {
    const last=result.at(-1);
    if (last && last[1]===part[0] && last[2]===part[2]) last[1]=part[1];
    else result.push(part);
  }
  if (result.length>500) throw Error('Досягнуто межі у 500 виділень.');
  return result;
}

// Підказка від beforeinput розрізняє однакові символи обабіч курсора.
export function changedPart(prev,code,selection) {
  let left = 0, right = 0;
  const stop=selection?.start ?? prev.length;
  while (left < stop && prev[left] === code[left]) left++;
  const limit=Math.min(prev.length-(selection?.end??left),code.length-left);
  while (right < limit && prev[prev.length-1-right]===code[code.length-1-right]) right++;
  return {left,right};
}

export function updateCode(doc,code,selection) {
  checkCode(code);
  const prev = doc.code;
  if (code===prev) return doc;
  const {left,right}=changedPart(prev,code,selection);
  if (prev && !left && !right)
    return {...doc,code,marks:[],hidden:[],masks:[],highlights:[],steps:[]};
  const delta = code.length-prev.length;
  function move([a,b,...rest]) {
    if (b<=left) return [[a,b,...rest]];
    if (a>=prev.length-right) return [[a+delta,b+delta,...rest]];
    const x = Math.min(left,a), y = Math.max(code.length-right,b+delta);
    return y>x ? [[x,y,...rest]] : [];
  }
  const masks=doc.masks.flatMap(move);
  const highlights=doc.highlights.flatMap(span=>{
    const [a,b,color]=span;
    // Якщо заміна охопила кілька кольорів, не фарбуємо новий текст двічі.
    if (left<a || prev.length-right>b) {
      if (left<b && prev.length-right>a) {
        if (a<left) return [[a,left,color]];
        if (b>prev.length-right) return [[code.length-right,b+delta,color]];
        return [];
      }
    }
    return move(span);
  });
  const before = prev.split('\n'), after = code.split('\n');
  let first = 0, tail = 0;
  while (first<before.length && before[first]===after[first]) first++;
  while (tail<Math.min(before.length,after.length)-first && before.at(-1-tail)===after.at(-1-tail)) tail++;
  const map = list=>list.map(i=>i>=before.length-tail ? i+after.length-before.length : i<after.length-tail ? i : -1).filter(i=>i>=0);
  return {...doc,code,marks:map(doc.marks),hidden:map(doc.hidden),masks,highlights,
    steps:doc.steps.map(s=>({...s,lines:map(s.lines)})).filter(s=>s.lines.length)};
}

export function presentation(doc) {
  if (doc.steps.length) return doc.steps;
  const lines = doc.marks.length ? doc.marks : doc.code.split('\n').map((l,i)=>l.trim()?i:-1).filter(i=>i>=0);
  return (lines.length ? lines : [0]).map(i=>({lines:[i],note:''}));
}
