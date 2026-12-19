import {themes, checkCode, updateCode} from './model.js';
import {layout,svg} from './render.js';
import {syntax} from './syntax.js';

const $ = id=>document.getElementById(id);
export function createEditor(commit,notify) {
  const dialog=$('editor'), input=$('source'), pre=$('mirror').firstElementChild;
  let draft, timer, revision=0, previous;

  function scroll() {
    pre.style.transform='translate('+-input.scrollLeft+'px,'+-input.scrollTop+'px)';
    $('numbering').style.transform='translateY('+-input.scrollTop+'px)';
  }

  function paint(tokens) {
    const p=themes[draft.theme], box=$('inputBox');
    const lines=draft.code.split('\n').length;
    box.style.background=p.bg;
    box.style.color=p.muted;
    box.style.setProperty('--tab',draft.tab);
    box.style.setProperty('--gutter',(String(lines+draft.start-1).length*10+28)+'px');
    input.style.caretColor=p.fg;
    $('numbering').textContent=Array.from({length:lines},(_,i)=>i+draft.start).join('\n');
    const fragment=document.createDocumentFragment();
    for (const t of tokens) {
      const span=document.createElement('span');
      span.style.color=p[t.role] || p.fg;
      span.textContent=t.text;
      fragment.append(span);
    }
    pre.replaceChildren(fragment);
    scroll();
  }

  function refresh(delay=0) {
    const seq=++revision;
    clearTimeout(timer);
    // Поки воркер рахує нові токени, не знебарвлюємо весь код після кожної клавіші.
    if (!previous || !delay) paint([{text:draft.code,role:'fg'}]);
    else {
      const {code,tokens}=previous;
      let left=0,right=0;
      while (left<code.length && code[left]===draft.code[left]) left++;
      while (right<Math.min(code.length,draft.code.length)-left && code.at(-1-right)===draft.code.at(-1-right)) right++;
      const before=[],after=[];
      let pos=0;
      for (const {text,role} of tokens) {
        if (pos<left) before.push({text:text.slice(0,left-pos),role});
        if (pos+text.length>code.length-right) after.push({text:text.slice(Math.max(0,code.length-right-pos)),role});
        pos+=text.length;
      }
      paint([...before,{text:draft.code.slice(left,draft.code.length-right),role:'fg'},...after]);
    }
    timer=setTimeout(async()=>{
      const result=await syntax(draft);
      if (!result || seq!==revision || !dialog.open) return;
      previous={code:draft.code,tokens:result.tokens};
      paint(result.tokens);
      if ($('live').clientWidth) $('live').innerHTML=svg(layout(draft,result.tokens,result.lang));
      if (result.failed) notify('Цей фрагмент показано без підсвічування. Спробуйте вибрати мову.',true);
    },delay);
  }

  function change() {
    try {
      draft=updateCode(draft,input.value);
      refresh(45);
    } catch(e) {
      input.value=draft.code;
      notify(e.message,true);
    }
  }
  input.oninput=change;
  input.onscroll=scroll;
  input.onkeydown=e=>{
    if (e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key==='Tab' || e.key==='Enter') {
      const prefix=input.value.slice(0,input.selectionStart);
      const line=prefix.slice(prefix.lastIndexOf('\n')+1);
      const indent=line.match(/^\s*/)[0]+(/[{:[]\s*$/.test(line)?'\t':'');
      if (e.key==='Enter' && !indent) return;
      e.preventDefault();
      const text=e.key==='Tab'?'\t':'\n'+indent;
      // insertText зберігає нативну історію textarea, якщо браузер його підтримує.
      if (!document.execCommand?.('insertText',false,text)) {
        input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');
        change();
      }
    }
  };
  dialog.onkeydown=e=>{
    if ((e.ctrlKey||e.metaKey) && e.key==='Enter') $('apply').click();
  };
  $('draftLang').onchange=e=>{
    draft={...draft,language:e.target.value};
    refresh();
  };
  $('clear').onclick=()=>{
    input.value='';
    change();
    input.focus();
  };
  $('markText').onclick=()=>{
    const a=input.selectionStart,b=input.selectionEnd;
    const first=input.value.slice(0,a).split('\n').length-1;
    const count=input.value.slice(a,b).replace(/\n$/,'').split('\n').length;
    draft={...draft,marks:Array.from({length:count},(_,i)=>first+i)};
    refresh();
    notify('Рядки виділено на зображенні.');
  };
  $('mask').onclick=()=>{
    const a=input.selectionStart,b=input.selectionEnd;
    if (a===b || !input.value.slice(a,b).trim()) return notify('Спочатку виділіть текст коду.',true);
    if (draft.masks.length>=500) return notify('Досягнуто межі у 500 фрагментів.',true);
    draft={...draft,masks:[...draft.masks,[a,b]]};
    refresh();
    notify('Фрагмент приховано на зображенні.');
  };
  $('copyText').onclick=async()=>{
    try {
      await navigator.clipboard.writeText(input.value);
      notify('Скопійовано вихідний код.');
    } catch {
      input.select();
      notify('Скопіюйте виділений код вручну.',true);
    }
  };
  $('apply').onclick=()=>{
    dialog.close();
    commit(draft);
  };
  dialog.onclose=()=>{ clearTimeout(timer); revision++; previous=null; };
  return (doc,line)=>{
    draft=doc;
    input.value=checkCode(doc.code);
    $('draftLang').value=doc.language;
    dialog.showModal();
    input.focus();
    if (line==null) input.select();
    else {
      const at=draft.code.split('\n').slice(0,line).reduce((n,s)=>n+s.length+1,0);
      input.setSelectionRange(at,at);
      input.scrollTop=Math.max(0,line*26-input.clientHeight/2);
    }
    refresh();
  };
}
