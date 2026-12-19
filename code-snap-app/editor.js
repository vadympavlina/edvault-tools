import {themes, updateCode, highlightRange, ordered} from './model.js';
import {columnAt, offsetAt} from './render.js';

const $=id=>document.getElementById(id);
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));

// Нативне поле зберігає виділення, клавіатурний ввід, вставку та IME.
// Геометрія курсора та маркера походить з того самого макета, що й PNG/SVG.
export function createEditor({read,commit,notify,refit}) {
  const input=$('source'), tools=$('selectionTools'), layer=$('selection');
  const board=$('board'), art=$('art');
  let scene, factor=1, before, drag, composing=false, desiredColumn, preferredRow;
  let frame=0, follow=false, startTouch, touchTime=0;
  const positions=new WeakMap();
  const focused=()=>document.activeElement===input;
  const selection=()=>({start:input.selectionStart,end:input.selectionEnd,direction:input.selectionDirection});
  const head=()=>input.selectionDirection==='backward'?input.selectionStart:input.selectionEnd;

  function sync(doc) {
    if (input.value===doc.code) return;
    const saved=positions.get(doc);
    input.value=doc.code;
    input.setSelectionRange(saved?.start??0,saved?.end??0,saved?.direction);
    preferredRow=desiredColumn=undefined;
    follow=focused();
  }

  function place(next,scale) {
    scene=next;
    factor=scale;
    const doc=read(), first=scene.rows[0], last=scene.rows.at(-1);
    input.disabled=false;
    const wrap=doc.wrap?'soft':'off';
    if (input.wrap!==wrap) input.wrap=wrap;
    Object.assign(input.style,{
      left:scene.gutter*scale+'px', top:first.y*scale+'px',
      width:(scene.cols+.25)*scene.cw+'px', height:last.y-first.y+scene.lh+'px',
      fontSize:doc.fontSize+'px', fontWeight:doc.weight, lineHeight:scene.lh+'px',
      tabSize:doc.tab, transform:'scale('+scale+')'
    });
    layer.style.setProperty('--caret',themes[doc.theme].fg);
    layer.style.setProperty('--muted',themes[doc.theme].muted);
    draw();
  }

  function rowIndex(pos) {
    const prev=scene.rows[preferredRow];
    if (prev && pos>=prev.from && pos<=prev.to) return preferredRow;
    let lo=0,hi=scene.rows.length-1;
    while (lo<hi) {
      const mid=(lo+hi+1)>>1;
      if (scene.rows[mid].from<=pos) lo=mid;
      else hi=mid-1;
    }
    return lo;
  }

  function hit(x,y) {
    const bounds=art.getBoundingClientRect();
    const top=(y-bounds.top)/factor;
    let lo=0,hi=scene.rows.length-1;
    while (lo<hi) {
      const mid=(lo+hi)>>1;
      const border=(scene.rows[mid].y+scene.lh+scene.rows[mid+1].y)/2;
      if (top<border) hi=mid;
      else lo=mid+1;
    }
    const column=((x-bounds.left)/factor-scene.gutter)/scene.cw;
    return {row:lo,pos:offsetAt(scene.rows[lo],column)};
  }

  function scrollToCursor(x,y) {
    const box=board.getBoundingClientRect(), bounds=art.getBoundingClientRect();
    const left=bounds.left+x, top=bounds.top+y, bottom=top+scene.lh*factor;
    const dx=left<box.left+18?left-box.left-18:left>box.right-18?left-box.right+18:0;
    const dy=top<box.top+8?top-box.top-8:bottom>box.bottom-8?bottom-box.bottom+8:0;
    if (dx || dy) board.scrollBy(dx,dy);
  }

  function draw() {
    if (!scene) return;
    const active=focused() || tools.contains(document.activeElement);
    const {start,end}=selection();
    const range=active && start!==end;
    tools.hidden=!range;
    $('tools').hidden=range;
    layer.replaceChildren();
    if (!input.value && !active) {
      const hint=document.createElement('span');
      hint.textContent='Вставте або напишіть код';
      Object.assign(hint.style,{left:scene.gutter*factor+'px',top:scene.rows[0].y*factor+'px',
        fontSize:read().fontSize*factor+'px',lineHeight:scene.lh*factor+'px'});
      layer.append(hint);
    }
    if (!active || input.value!==read().code) return;
    const pos=head(), current=scene.rows[rowIndex(pos)];
    const x=(scene.gutter+columnAt(current,pos)*scene.cw)*factor, y=current.y*factor;
    function rect(left,top,width,kind) {
      const block=document.createElement('i');
      block.className=kind;
      Object.assign(block.style,{left:left+'px',top:top+'px',width:width+'px',height:scene.lh*factor+'px'});
      layer.append(block);
    }
    if (range) {
      for (const row of scene.rows) {
        if (row.from>=end) break;
        if (row.to<start) continue;
        const a=columnAt(row,start), b=columnAt(row,end);
        const newline=end>row.to && input.value[row.to]==='\n';
        if (a===b && !newline) continue;
        rect((scene.gutter+a*scene.cw)*factor,row.y*factor,(b-a+(newline ? .48 : 0))*scene.cw*factor,'selected');
      }
      $('erase').disabled=!read().highlights.some(([a,b])=>a<end && b>start);
    } else if (focused()) {
      rect(x,y,Math.max(1.5,1.6*factor),'caret');
    }
    if (follow && !drag) scrollToCursor(x,y);
    follow=false;
  }

  function choose(anchor,pos,row) {
    preferredRow=row;
    input.setSelectionRange(Math.min(anchor,pos),Math.max(anchor,pos),anchor>pos?'backward':'forward');
    draw();
  }

  function focus(selectAll=false) {
    input.focus({preventScroll:true});
    if (selectAll) input.select();
    follow=!selectAll;
    draw();
  }
  function dismiss() {
    const pos=head();
    input.setSelectionRange(pos,pos);
    focus();
  }

  function remember() {
    before=selection();
    positions.set(read(),before);
  }
  function change(key='typing') {
    const doc=read();
    try {
      const next=updateCode(doc,input.value,before);
      if (next===doc) return;
      positions.set(next,selection());
      preferredRow=desiredColumn=undefined;
      follow=true;
      commit(next,key);
    } catch(e) {
      sync(doc);
      notify(e.message,true);
    } finally { before=null; }
  }

  input.onbeforeinput=e=>{
    if (e.inputType==='historyUndo' || e.inputType==='historyRedo') {
      e.preventDefault();
      $(e.inputType==='historyUndo'?'undo':'redo').click();
      focus();
      return;
    }
    remember();
  };
  input.oninput=e=>{
    // Backspace у повторюваному тексті видаляє символ перед кареткою.
    if (before && before.start===before.end && e.inputType?.startsWith('delete'))
      before.start=Math.min(before.start,input.selectionStart);
    change(['insertFromPaste','insertFromDrop','deleteByCut'].includes(e.inputType)?'':'typing');
  };
  input.oncompositionstart=()=>{ composing=true; };
  input.oncompositionend=()=>{ composing=false; change(); };
  input.onfocus=()=>{ refit(); draw(); };
  input.onblur=()=>requestAnimationFrame(()=>{
    if (!focused() && !tools.contains(document.activeElement)) {
      draw();
      refit();
    }
  });
  document.addEventListener('focusin',draw);
  document.addEventListener('selectionchange',()=>{ if (focused()) draw(); });
  input.addEventListener('select',draw);

  function replaceSelection(text) {
    remember();
    input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');
    change();
  }
  function indentLines(remove) {
    const {start,end}=selection(), code=input.value;
    const a=code.slice(0,start).lastIndexOf('\n')+1;
    const lines=code.slice(a,end).split('\n');
    if (lines.at(-1)==='' && end>start) lines.pop();
    const changed=lines.map(line=>remove?line.replace(new RegExp('^(\\t| {1,'+read().tab+'})'),''):'\t'+line);
    const text=changed.join('\n'), size=lines.join('\n').length;
    remember();
    input.setRangeText(text,a,a+size,'end');
    input.setSelectionRange(Math.max(a,start+changed[0].length-lines[0].length),end+text.length-size);
    change('');
  }
  input.onkeydown=e=>{
    if (e.isComposing || composing) return;
    const ctrl=e.ctrlKey||e.metaKey;
    if (ctrl && e.code==='KeyM') { e.preventDefault(); if (!tools.hidden) $('highlight').click(); return; }
    if (e.key==='Escape' || (ctrl && e.key==='Enter')) {
      e.preventDefault();
      if (!tools.hidden) dismiss();
      else input.blur();
      return;
    }
    if (ctrl || e.altKey) return;
    const {start,end,direction}=selection();
    follow=true;
    if (['ArrowUp','ArrowDown','Home','End'].includes(e.key)) {
      e.preventDefault();
      const pos=head(), i=rowIndex(pos), row=scene.rows[i];
      const anchor=e.shiftKey?(direction==='backward'?end:start):null;
      if (e.key==='Home' || e.key==='End') {
        const to=e.key==='Home'?row.from:row.to;
        desiredColumn=undefined;
        choose(anchor??to,to,i);
      } else {
        desiredColumn??=columnAt(row,pos);
        const index=i+(e.key==='ArrowUp'?-1:1);
        const target=scene.rows[index];
        const to=target?offsetAt(target,desiredColumn):index<0?0:input.value.length;
        choose(anchor??to,to,index);
      }
      return;
    }
    preferredRow=desiredColumn=undefined;
    if (e.key==='Tab') {
      if (e.shiftKey && start===end && !input.value.slice(0,start).split('\n').at(-1)?.match(/^\s/)) return;
      e.preventDefault();
      if (e.shiftKey || input.value.slice(start,end).includes('\n')) indentLines(e.shiftKey);
      else replaceSelection('\t');
    } else if (e.key==='Enter' && !e.shiftKey) {
      const prefix=input.value.slice(0,start);
      const line=prefix.slice(prefix.lastIndexOf('\n')+1);
      const indent=line.match(/^\s*/)[0]+(/[{:[]\s*$/.test(line)?'\t':'');
      if (indent) {
        e.preventDefault();
        replaceSelection('\n'+indent);
      }
    }
  };

  function word(pos) {
    const code=input.value;
    let a=pos,b=pos;
    const isWord=ch=>ch && /[\p{L}\p{N}_$]/u.test(ch);
    if (!isWord(code[a]) && isWord(code[a-1])) a--;
    while (a>0 && isWord(code[a-1])) a--;
    while (b<code.length && isWord(code[b])) b++;
    return [a,a===b?Math.min(a+1,code.length):b];
  }
  function extend() {
    const {pos,row}=hit(drag.x,drag.y);
    choose(drag.anchor,pos,row);
  }
  function autoScroll() {
    frame=0;
    if (!drag) return;
    const box=board.getBoundingClientRect();
    const dx=drag.x-clamp(drag.x,box.left+10,box.right-10);
    const dy=drag.y-clamp(drag.y,box.top+10,box.bottom-10);
    if (dx || dy) {
      board.scrollBy(clamp(dx,-24,24),clamp(dy,-24,24));
      extend();
      frame=requestAnimationFrame(autoScroll);
    }
  }

  input.onpointerdown=e=>{
    if (e.pointerType==='touch') {
      // Перший дотик може збільшити полотно. Фіксуємо позицію до зміни масштабу.
      startTouch=hit(e.clientX,e.clientY);
      touchTime=performance.now();
      return;
    }
    startTouch=null;
    if (e.button!==0 || !scene || composing) return;
    e.preventDefault();
    const {pos,row}=hit(e.clientX,e.clientY);
    const anchor=e.shiftKey?(input.selectionDirection==='backward'?input.selectionEnd:input.selectionStart):pos;
    drag={id:e.pointerId,anchor,x:e.clientX,y:e.clientY};
    desiredColumn=undefined;
    input.setPointerCapture(e.pointerId);
    input.focus({preventScroll:true});
    choose(anchor,pos,row);
  };
  input.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    drag.x=e.clientX;
    drag.y=e.clientY;
    extend();
    if (!frame) frame=requestAnimationFrame(autoScroll);
  };
  input.onlostpointercapture=()=>{
    if (!drag) return;
    drag=null;
    cancelAnimationFrame(frame);
    frame=0;
    follow=true;
    draw();
  };
  input.onpointercancel=()=>{startTouch=null;};
  input.onclick=e=>{
    if (e.detail===2) choose(...word(startTouch?.pos ?? hit(e.clientX,e.clientY).pos));
    else if (e.detail===3) {
      const {pos}=hit(e.clientX,e.clientY);
      const end=input.value.indexOf('\n',pos);
      choose(input.value.slice(0,pos).lastIndexOf('\n')+1,end===-1?input.value.length:end);
    } else if (startTouch && performance.now()-touchTime<500 && input.selectionStart===input.selectionEnd) {
      const {pos,row}=startTouch;
      follow=true;
      choose(pos,pos,row);
    }
    startTouch=null;
  };

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      notify('Код скопійовано.');
    } catch {
      focus(!text || text===input.value);
      notify('Скопіюйте виділений текст вручну.',true);
    }
  }
  $('copyText').onclick=()=>copy(input.value);
  $('copyPart').onclick=()=>copy(input.value.slice(input.selectionStart,input.selectionEnd));
  $('dismiss').onclick=dismiss;
  $('edit').onclick=()=>focus(true);
  $('clear').onclick=()=>{focus(true); replaceSelection('');};
  tools.onmousedown=e=>{if (e.target.closest('button')) e.preventDefault();};
  $('markerColor').oninput=e=>$('ink').style.setProperty('--marker',e.target.value);
  function action(apply) {
    const {start,end}=selection();
    if (start===end) return;
    try {
      const next=apply(read(),start,end);
      commit(next);
      dismiss();
    } catch(e) { notify(e.message,true); }
  }
  $('highlight').onclick=()=>action((doc,a,b)=>({...doc,highlights:highlightRange(doc.highlights,a,b,$('markerColor').value)}));
  $('erase').onclick=()=>action((doc,a,b)=>({...doc,highlights:highlightRange(doc.highlights,a,b,null)}));
  $('markText').onclick=()=>action((doc,a,b)=>{
    const first=doc.code.slice(0,a).split('\n').length-1;
    const n=doc.code.slice(a,b).replace(/\n$/,'').split('\n').length;
    return {...doc,marks:ordered([...doc.marks,...Array.from({length:n},(_,i)=>first+i)])};
  });
  $('mask').onclick=()=>action((doc,a,b)=>{
    if (!doc.code.slice(a,b).trim()) throw Error('Спочатку виділіть текст коду.');
    if (doc.masks.length>=500) throw Error('Досягнуто межі у 500 фрагментів.');
    return {...doc,masks:[...doc.masks,[a,b]]};
  });
  return {sync,place,focus,focused};
}
