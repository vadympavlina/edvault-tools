import {defaults, ranges, themes, gradients, languages, extensions, filename, validate, checkCode, ordered,
  parseLines, formatLines, presentation} from './model.js';
import {layout, svg, wordMarkup} from './render.js';
import {renderImage, download, fits, photoData} from './export.js';
import {syntax, pendingTokens} from './syntax.js';
import {setupIcons,icon} from './icons.js';
import {createEditor} from './editor.js';

const $=id=>document.getElementById(id);
const all=sel=>document.querySelectorAll(sel);
const bind=(selector,fn)=>all(selector).forEach(b=>b.onclick=()=>fn(b));
const pressed=(button,state)=>button.setAttribute('aria-pressed',String(state));
const storageKey='edvault.codesnap.v1';
let doc=defaults, scene, lastSyntax, zoom=0, tab='style', anchor, saveTimer, toastTimer;
let blocked=false, format='png', exporting=false;
const past=[], future=[];
const activeDialog=()=>document.querySelector('dialog[open]');

function notify(text,error=false) {
  const el=$('toast');
  clearTimeout(toastTimer);
  (activeDialog() || document.body).append(el);
  el.textContent=text;
  el.classList.toggle('error',error);
  el.hidden=false;
  toastTimer=setTimeout(()=>el.hidden=true,error ? 5300 : 2400);
}
function report(error) {
  notify(error.name==='Error' ? error.message : 'Не вдалося виконати дію. Перевірте файл або спробуйте ще раз.',true);
}

setupIcons();
all('dialog').forEach(dialog=>{
  dialog.addEventListener('click',e=>{
    if (e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  });
  dialog.addEventListener('close',()=>{
    if (dialog.contains($('toast'))) $('toast').hidden=true;
  });
});
bind('[data-close]',b=>b.closest('dialog').close());
const dark=matchMedia('(prefers-color-scheme: dark)');
function setTheme() {
  const mode=$('site').value;
  document.documentElement.dataset.theme=mode==='dark'||(mode==='auto'&&dark.matches)?'dark':'light';
}
try {
  const mode=localStorage.getItem('edvault-theme');
  if (['auto','light','dark'].includes(mode)) $('site').value=mode;
  const saved=localStorage.getItem(storageKey);
  if (saved) doc=validate(JSON.parse(saved));
} catch {
  blocked=true;
  notify('Не вдалося відкрити чернетку. Збережіть роботу у файл через меню.',true);
}
dark.addEventListener('change',setTheme);
$('site').onchange=()=>{
  setTheme();
  try { localStorage.setItem('edvault-theme',$('site').value); }
  catch { notify('Не вдалося зберегти тему в браузері.',true); }
};

function status(label,failed=false) {
  $('saved').querySelector('span').textContent=label;
  $('saved').classList.toggle('error',failed);
  if (failed) $('storage').textContent='Запис недоступний. Збережіть проєкт у файл або повторіть запис у браузер.';
}
function save() {
  clearTimeout(saveTimer);
  saveTimer=null;
  try {
    localStorage.setItem(storageKey,JSON.stringify(doc));
    blocked=false;
    status('Збережено');
    return true;
  } catch {
    status('Не збережено',true);
    notify('Не вдалося зберегти у браузері. Збережіть проєкт у файл через меню.',true);
    return false;
  }
}
$('saved').onclick=()=>{
  if (blocked && !confirm('Замінити недоступну чернетку поточним проєктом?')) return;
  if (save()) notify('Збережено в цьому браузері.');
};
window.addEventListener('pagehide',()=>{ if (saveTimer) save(); });
if (blocked) status('Не збережено',true);

let group='', stamp=0;
function commit(next,key='') {
  if (next===doc) return;
  if (!key || group!==key || Date.now()-stamp>650) {
    past.push(doc);
    if (past.length>60) past.shift();
  }
  group=key;
  stamp=Date.now();
  future.length=0;
  change(next);
}
function change(next) {
  if (next.code!==doc.code) anchor=undefined;
  doc=next;
  editor.sync(doc);
  sync();
  repaint();
  if (!blocked) {
    status('Зберігаємо…');
    clearTimeout(saveTimer);
    saveTimer=setTimeout(save,300);
  }
}
function travel(from,to) {
  if (!from.length) return;
  group='';
  to.push(doc);
  change(from.pop());
}
function patch(fields,key) { commit({...doc,...fields},key); }
bind('#undo,[data-action=undo]',()=>travel(past,future));
bind('#redo,[data-action=redo]',()=>travel(future,past));

for (const el of all('[data-key=language]')) {
  for (const [key,name] of Object.entries(languages)) el.add(new Option(name,key));
}
for (const [i,t] of themes.entries()) {
  const b=document.createElement('button');
  b.dataset.themeId=i;
  const bar=(a,c,d)=>`<i style="--bars:linear-gradient(90deg,${a} 0 25%,transparent 25% 31%,${c} 31% 61%,transparent 61% 67%,${d} 67%)"></i>`;
  b.innerHTML=`<span class="sample" style="background:${t.bg}">${bar(t.keyword,t.fn,t.variable)}${bar(t.type,t.fg,t.string)}${bar(t.keyword,t.number,t.fn)}</span>${t.name}`;
  b.onclick=()=>patch({theme:i});
  $('themes').append(b);
}
for (const [i,[name,...colors]] of gradients.entries()) {
  const b=document.createElement('button');
  b.dataset.preset=i;
  b.title=name;
  b.setAttribute('aria-label',name);
  b.style.background='linear-gradient(125deg,'+colors.join(',')+')';
  b.onclick=()=>patch({preset:i});
  $('presets').append(b);
}
function setTab(id) {
  setPointing(false);
  tab=id;
  all('[data-tab]').forEach(b=>{
    pressed(b,b.dataset.tab===tab);
    $(b.dataset.tab).hidden=b.dataset.tab!==tab;
  });
}
bind('[data-tab]',b=>setTab(b.dataset.tab));
bind('[data-bg]',b=>{
  const background=b.dataset.bg;
  if (background==='photo' && !doc.photo) return $('photo').click();
  patch({background});
});
$('custom').onclick=()=>{
  if (doc.preset===-1) patch({preset:0});
  else {
    const colors=gradients[doc.preset];
    patch({preset:-1,color:colors[1],endColor:colors.at(-1)});
  }
};
$('removePhoto').onclick=()=>patch({background:'gradient',photo:''});
bind('[data-action=photo]',()=>$('photo').click());

const fields=all('[data-key]');
for (const el of fields) {
  const key=el.dataset.key;
  if (key in ranges) [el.min,el.max]=ranges[key];
  const update=()=>{
    let value=el.value;
    if (el.type==='checkbox') value=el.checked;
    if (key in ranges) {
      value=Number(value);
      if (!el.checkValidity() || !Number.isFinite(value) || value<+el.min || value>+el.max) {
        el.value=doc[key];
        return notify('Введіть значення від '+el.min+' до '+el.max+'.',true);
      }
    }
    if (value!==doc[key]) patch({[key]:value},el.type==='range'||el.type==='color'?key:'');
  };
  if (el.type==='range' || el.type==='color') el.oninput=update;
  else el.onchange=update;
}
function sync() {
  for (const el of fields) {
    const key=el.dataset.key, value=doc[key];
    if (el.type==='checkbox') el.checked=value;
    else el.value=value;
    if (el.type==='range') {
      el.style.setProperty('--fill',100*(value-el.min)/(el.max-el.min)+'%');
      el.nextElementSibling.value=value+(['padding','radius','fontSize'].includes(key)?' px':key==='angle'?'°':'');
    }
    el.disabled=key==='title' && doc.frame==='none' || key==='start' && !doc.numbers;
  }
  all('#undo,[data-action=undo]').forEach(b=>b.disabled=!past.length);
  all('#redo,[data-action=redo]').forEach(b=>b.disabled=!future.length);
  all('[data-theme-id]').forEach(b=>pressed(b,+b.dataset.themeId===doc.theme));
  all('[data-preset]').forEach(b=>pressed(b,+b.dataset.preset===doc.preset));
  all('[data-bg]').forEach(b=>pressed(b,b.dataset.bg===doc.background));
  for (const id of ['gradient','solid','photo']) $(id+'Options').hidden=doc.background!==id;
  $('presets').hidden=doc.preset<0;
  $('customOptions').hidden=doc.preset>=0;
  $('custom').lastChild.textContent=doc.preset<0?'Готові градієнти':'Власний градієнт';
  $('lines').value=formatLines(doc.marks,doc.start);
  $('unmark').disabled=!doc.marks.length;
  $('reveal').disabled=!doc.masks.length&&!doc.hidden.length;
  $('clearHighlights').disabled=!doc.highlights.length;
  renderSteps();
  if ($('exporter').open) syncExport();
}

let editingScale=0, textLayer, visibleTop=0, visibleBottom=0, viewScale=1;
// У довгому документі перерисовуємо текст поблизу видимої частини.
// Експорт і показ завжди використовують повний макет.
function paintVisible(force=false) {
  if (!textLayer) return;
  const board=$('board'), height=board.clientHeight/viewScale;
  const top=board.scrollTop/viewScale;
  if (!force && top>=visibleTop && top+height<=visibleBottom) return;
  const partial=scene.words.length>500 && height*2<scene.h;
  visibleTop=partial ? top-height*.5 : -Infinity;
  visibleBottom=partial ? top+height*1.5 : Infinity;
  const words=partial ? scene.words.filter(w=>w.y>=visibleTop && w.y<=visibleBottom) : scene.words;
  textLayer.innerHTML=wordMarkup(words);
}
$('board').addEventListener('scroll',()=>paintVisible());

function fit(target=zoom) {
  if (!scene) return;
  const board=$('board'), style=getComputedStyle(board);
  const available=Math.min((board.clientWidth-2*parseFloat(style.paddingLeft))/scene.w,
    (board.clientHeight-2*parseFloat(style.paddingTop))/scene.h,1.55);
  // Новий рядок не повинен зменшувати кегль під час набору.
  if (!editor.focused() && $('selectionTools').hidden) editingScale=0;
  else editingScale ||= Math.max(available,Math.min(.8,14/doc.fontSize));
  const factor=target || editingScale || Math.max(.0001,available);
  $('art').style.width=scene.w*factor+'px';
  $('art').style.height=scene.h*factor+'px';
  $('actual').textContent=Math.round(factor*100)+'%';
  $('out').disabled=factor<=.1;
  $('in').disabled=factor>=3;
  if (!target && !editingScale) { board.scrollLeft=0; board.scrollTop=0; }
  editor.place(scene,factor);
  viewScale=factor;
  paintVisible(true);
}
new ResizeObserver(()=>fit()).observe($('board'));
function adjustZoom(delta) {
  zoom=Math.min(3,Math.max(.1,$('art').getBoundingClientRect().width/scene.w+delta));
  fit();
}
$('out').onclick=()=>adjustZoom(-.1);
$('in').onclick=()=>adjustZoom(.1);
$('actual').onclick=()=>{zoom=1; fit();};
$('fit').onclick=()=>{zoom=0; fit();};

function describe(lang) {
  const [abbr,color]=({
    javascript:['JS','#f7df52'],python:['PY','#9bd1fb'],typescript:['TS','#89baff'],
    xml:['</>','#ffae87'],css:['CSS','#b6affc'],cpp:['C++','#9bd1fb']
  })[lang] || [lang.slice(0,2).toUpperCase(),'#ccc6fd'];
  $('badge').textContent=abbr;
  $('badge').style.cssText='color:#242239;background:'+color;
  $('langName').textContent=languages[lang];
  $('langName').parentElement.title=doc.language==='auto'?'Визначено автоматично. Змінити мову':'Змінити мову';
}
let renderId=0, drawn, pendingFrame;
async function repaint() {
  const id=++renderId;
  cancelAnimationFrame(pendingFrame);
  if (drawn && drawn.code!==doc.code) {
    pendingFrame=requestAnimationFrame(()=>{
      if (id===renderId) paint(pendingTokens(drawn.code,doc.code,lastSyntax.tokens),lastSyntax.lang);
    });
  }
  const result=await syntax(doc);
  if (!result || id!==renderId) return;
  cancelAnimationFrame(pendingFrame);
  if (result.failed && lastSyntax!==result) notify('Показуємо простий текст. Спробуйте вибрати мову вручну.',true);
  lastSyntax=result;
  drawn=doc;
  describe(result.lang);
  $('rename').querySelector('span').textContent=filename(doc,result.lang);
  paint(result.tokens,result.lang);
}
function paint(tokens,lang) {
  const next=layout(doc,tokens,lang);
  if (scene?.content!==next.content) {
    $('paper').innerHTML=svg(next,1,'',false);
    textLayer=$('paper').firstElementChild.lastElementChild;
  }
  scene=next;
  $('art').classList.toggle('checker',doc.background==='none');
  $('size').textContent=sizeLabel();
  fit();
}

const editor=createEditor({read:()=>doc,commit,notify,refit:fit});
function setPointing(value) {
  $('art').classList.toggle('pointing',value);
  pressed($('point'),value);
  $('point').lastChild.textContent=value?'Натисніть на символ':'Указати місце стрілки';
}
$('point').onclick=()=>setPointing(!$('art').classList.contains('pointing'));
$('clearHighlights').onclick=()=>patch({highlights:[]});
$('art').onclick=e=>{
  const hit=e.target.closest('[data-hit]');
  const line=hit ? +hit.dataset.hit : undefined;
  const x=(e.clientX-$('art').getBoundingClientRect().left)*scene.w/$('art').getBoundingClientRect().width;
  if (line===undefined) return;
  const marks=new Set(doc.marks);
  const point=$('art').classList.contains('pointing');
  if (point) {
    $('arrow').value=Math.max(1,Math.min(scene.cols,Math.floor((x-scene.gutter)/scene.cw)+1));
    setPointing(false);
  }
  if (e.shiftKey && anchor!=null) {
    for (let i=Math.min(anchor,line);i<=Math.max(anchor,line);i++) marks.add(i);
  } else if (point) marks.add(line);
  else if (marks.has(line)) marks.delete(line);
  else marks.add(line);
  anchor=line;
  patch({marks:ordered(marks)});
};

function selected(required=false) {
  const lines=parseLines($('lines').value,doc);
  if (required && !lines.length) throw Error('Спочатку виділіть рядки.');
  return lines;
}
$('mark').onclick=()=>{
  try { patch({marks:selected()}); }
  catch(e) { report(e); }
};
$('lines').onkeydown=e=>{ if (e.key==='Enter') $('mark').click(); };
$('unmark').onclick=()=>patch({marks:[]});
$('hide').onclick=()=>{
  try {
    const marks=selected(true);
    patch({marks,hidden:ordered([...doc.hidden,...marks])});
  } catch(e) { report(e); }
};
$('reveal').onclick=()=>patch({hidden:[],masks:[]});
$('addStep').onclick=()=>{
  try {
    if (doc.steps.length>=100) throw Error('Можна додати до 100 кроків.');
    if (!$('arrow').checkValidity()) throw Error('Введіть номер стовпця або 0.');
    const step={lines:selected(true),note:$('note').value.trim(),arrow:Number($('arrow').value)};
    patch({marks:[],steps:[...doc.steps,step]});
    $('note').value='';
    $('arrow').value=0;
  } catch(e) { report(e); }
};
function renderSteps() {
  $('steps').replaceChildren();
  doc.steps.forEach((step,i)=>{
    const row=document.createElement('div');
    function button(title,action,name) {
      const b=document.createElement('button');
      b.title=title;
      b.setAttribute('aria-label',title);
      if (name) { b.className='iconOnly'; b.innerHTML=icon(name); }
      else b.textContent=title;
      b.onclick=action;
      row.append(b);
      return b;
    }
    button((i+1)+'. Рядки '+formatLines(step.lines,doc.start)+' · '+(step.note||'Без підпису'),()=>{
      const note=prompt('Пояснення до кроку',step.note);
      if (note==null) return;
      if (note.length>160) return notify('Скоротіть пояснення до 160 символів.',true);
      patch({steps:doc.steps.map((s,n)=>n===i?{...s,note:note.trim()}:s)});
    });
    button('Перемістити вгору',()=>{
      const steps=doc.steps.slice();
      [steps[i-1],steps[i]]=[steps[i],steps[i-1]];
      patch({steps});
    },'up').disabled=i===0;
    button('Вилучити крок',()=>patch({steps:doc.steps.filter((_,n)=>n!==i)}),'trash');
    $('steps').append(row);
  });
}

let slides=[], slide=0;
function showStep(n) {
  slide=Math.min(slides.length-1,Math.max(0,n));
  const next=layout(doc,lastSyntax.tokens,lastSyntax.lang,slides[slide]);
  $('screen').innerHTML=svg(next);
  const image=$('screen').firstElementChild;
  if (next.h/next.w>1.4) {
    image.style.maxHeight='none';
    $('screen').scrollTop=next.activeY*image.clientWidth/next.w-$('screen').clientHeight*.35;
  }
  $('counter').textContent=(slide+1)+' / '+slides.length;
  const focused=document.activeElement;
  $('prev').disabled=slide===0;
  $('next').disabled=slide===slides.length-1;
  if (focused.disabled || !$('show').contains(focused)) $('screen').focus({preventScroll:true});
}
bind('#play,[data-action=play]',()=>{
  if (!ready()) return;
  slides=presentation(doc);
  $('show').showModal();
  $('screen').focus();
  showStep(0);
});
$('prev').onclick=()=>showStep(slide-1);
$('next').onclick=()=>showStep(slide+1);
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('Повноекранний режим недоступний.',true); }
};
$('show').onclose=()=>{ if (document.fullscreenElement) document.exitFullscreen(); };
$('show').onkeydown=e=>{
  if (['ArrowRight',' ','ArrowLeft','Home','End'].includes(e.key)) {
    e.preventDefault();
    showStep(e.key==='Home'?0:e.key==='End'?slides.length-1:e.key==='ArrowLeft'?slide-1:slide+1);
  }
};

function ready() {
  if (doc!==drawn) {
    notify('Триває підсвічування коду. Повторіть за мить.');
    return false;
  }
  return true;
}
const sizeLabel=()=>scene.w*doc.scale+' × '+scene.h*doc.scale+' px';
const baseName=()=>filename(doc,lastSyntax?.lang||'plaintext').replace(/[<>:"/\\|?*]/g,'-').trim() || 'CodeSnap';
function syncExport() {
  const vector=format==='svg', ok=fits(scene,doc.scale);
  $('pixels').hidden=vector;
  $('dimensions').textContent=sizeLabel();
  $('download').querySelector('span').textContent='Завантажити '+format.toUpperCase();
  $('download').disabled=!vector && !ok;
  $('quality').textContent=vector?'Векторне зображення з вбудованим шрифтом. Масштабується без втрати чіткості.':
    ok?'PNG без втрат. Для копіювання використовується цей самий масштаб.':'Перевищено ліміт PNG. Зменште масштаб, скоротіть фрагмент або виберіть SVG.';
  all('[data-scale]').forEach(b=>pressed(b,doc.scale===+b.dataset.scale));
  all('[data-format]').forEach(b=>pressed(b,format===b.dataset.format));
  $('exporter').querySelector('[data-action=copy]').disabled=!ok;
}
bind('#export,#size',()=>{
  if (!ready()) return;
  $('mini').innerHTML=svg(scene);
  syncExport();
  $('exporter').showModal();
});
bind('[data-format]',b=>{format=b.dataset.format; syncExport();});
bind('[data-scale]',b=>{patch({scale:+b.dataset.scale});});
async function exportImage(copy) {
  if (!ready() || exporting) return;
  exporting=true;
  const name=baseName(), vector=!copy && format==='svg', label=sizeLabel();
  const btn=copy ? $('copy') : $('download');
  btn.setAttribute('aria-busy','true');
  try {
    const blob=renderImage(scene,doc.scale,vector);
    if (copy) {
      try {
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
        notify('Зображення скопійовано · '+label);
      } catch {
        const png=await blob;
        download(png,name+'.png');
        notify('Браузер не дозволив копіювання. PNG завантажено у файл.');
      }
    } else {
      download(await blob,name+(vector?'.svg':'.png'));
      $('exporter').close();
      notify(vector?'SVG завантажено.':'PNG завантажено · '+label);
    }
  } catch(e) { report(e); }
  finally { exporting=false; btn.removeAttribute('aria-busy'); }
}
bind('#copy,[data-action=copy]',()=>exportImage(true));
$('download').onclick=()=>exportImage(false);

$('more').onclick=()=>$('menu').showModal();
bind('#rename,[data-action=rename]',()=>{
  $('menu').close();
  $('filename').value=filename(doc,lastSyntax?.lang||'plaintext');
  $('naming').showModal();
  $('filename').select();
});
$('naming').querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const name=$('filename').value.trim();
  if (!name) return notify('Введіть назву файлу.',true);
  patch({name});
  $('naming').close();
};
$('saveProject').onclick=()=>{
  download(new Blob([JSON.stringify(doc)],{type:'application/json'}),baseName()+'.codesnap');
  $('menu').close();
};
function replace(next) {
  $('menu').close();
  zoom=0;
  $('note').value='';
  $('arrow').value=0;
  commit(next);
}
function loadText(code,name='') {
  const text=checkCode(code.replace(/\r\n?/g,'\n'));
  const ext=name.split('.').at(-1)?.toLowerCase();
  const language=Object.hasOwn(extensions,ext)?extensions[ext]:Object.hasOwn(languages,ext)?ext:'auto';
  replace({...doc,code:text,language,name:name.slice(0,80),marks:[],hidden:[],masks:[],highlights:[],steps:[],dim:false});
}
$('new').onclick=()=>{loadText(''); editor.focus();};
$('example').onclick=()=>replace(defaults);
bind('[data-action=open]',()=>{ $('menu').close(); $('file').click(); });

async function openFile(file,photoOnly=false) {
  if (!file) return;
  try {
    if (photoOnly || file.type.startsWith('image/')) {
      const photo=await photoData(file);
      patch({background:'photo',photo});
      return;
    }
    if (file.size>5000000) throw Error('Файл завеликий. Виберіть проєкт або фрагмент коду до 5 МБ.');
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if (file.name.toLowerCase().endsWith('.codesnap')) {
      let project;
      try { project=validate(JSON.parse(text)); }
      catch { throw Error('Файл проєкту пошкоджено або його версію не підтримано.'); }
      if (project.photo) {
        const img=new Image();
        img.src=project.photo;
        await img.decode();
      }
      replace(project);
      notify('Проєкт відкрито.');
    } else loadText(text,file.name);
  } catch(e) { report(e); }
}
for (const id of ['file','photo']) $(id).onchange=e=>{
  openFile(e.target.files[0],id==='photo');
  e.target.value='';
};
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{
  e.preventDefault();
  if (!activeDialog()) openFile(e.dataTransfer.files[0]);
});
document.addEventListener('paste',e=>{
  if (activeDialog() || e.target.matches('input,textarea')) return;
  const file=e.clipboardData.files[0], text=e.clipboardData.getData('text/plain');
  if (!file && !text) return;
  e.preventDefault();
  try { if (file) openFile(file); else loadText(text); }
  catch(err) { report(err); }
});
$('paste').onclick=async()=>{
  try {
    if (navigator.clipboard.read) {
      const [item]=await navigator.clipboard.read();
      if (item.types.includes('text/plain')) loadText(await (await item.getType('text/plain')).text());
      else if (item.types.includes('image/png')) await openFile(await item.getType('image/png'),true);
      else notify('Скопіюйте код або зображення.',true);
    } else loadText(await navigator.clipboard.readText());
  } catch(e) {
    if (e.name==='Error') return report(e);
    editor.focus(true);
    notify('Вставте код у виділене поле (Ctrl + V).');
  }
};
document.addEventListener('keydown',e=>{
  if (activeDialog() || e.isComposing || e.target.matches('input,select')) return;
  if (e.key==='Escape') setPointing(false);
  const ctrl=e.ctrlKey||e.metaKey;
  if (ctrl && ['KeyZ','KeyY','KeyS'].includes(e.code)) {
    e.preventDefault();
    if (e.code==='KeyS') $('saveProject').click();
    else $(e.shiftKey||e.code==='KeyY'?'redo':'undo').click();
  }
  if (e.key==='Enter' && (e.target===document.body||e.target===$('board'))) {
    e.preventDefault();
    editor.focus();
  }
});
editor.sync(doc);
sync();
repaint();
