import {gradients, themes, filename} from './model.js';

const xml = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const roles = {
  keyword:'keyword', literal:'number', number:'number', string:'string', regexp:'string', symbol:'string',
  name:'variable', variable:'variable', params:'variable', property:'type', attr:'type', attribute:'type',
  'selector-tag':'keyword', 'selector-class':'fn', 'selector-id':'variable', type:'type', built_in:'type',
  title:'fn', function:'fn', comment:'muted', meta:'muted', doctag:'keyword', section:'fn', bullet:'number',
  subst:'fg', addition:'string', deletion:'variable', tag:'keyword', operator:'keyword', punctuation:'muted'
};

// Не вставляємо розмітку бібліотеки в документ. Залишаємо тільки текст і відомі ролі.
export function tokenize(code,html) {
  if (!html) return [{text:code,role:'fg'}];
  const tokens = [], stack = ['fg'];
  for (const part of html.split(/(<span class="[^"]*">|<\/span>)/g)) {
    if (!part) continue;
    if (part.startsWith('<span')) {
      const name = part.match(/hljs-([\w-]+)/)?.[1];
      stack.push(roles[name] || stack.at(-1));
    } else if (part==='</span>') stack.pop();
    else {
      const text = part.replace(/&(amp|lt|gt|quot|#x27);/g,(_,s)=>({amp:'&',lt:'<',gt:'>',quot:'"','#x27':"'"}[s]));
      tokens.push({text, role:stack.at(-1)});
    }
  }
  return tokens.map(t=>t.text).join('')===code ? tokens : [{text:code,role:'fg'}];
}

const segmenter = typeof Intl.Segmenter==='function' ? new Intl.Segmenter('uk',{granularity:'grapheme'}) : null;
function chars(text) {
  return segmenter && /[^\u0000-\u02ff\u0400-\u04ff]/.test(text)
    ? Array.from(segmenter.segment(text),s=>s.segment) : Array.from(text);
}
function cells(c) {
  return /[\p{Extended_Pictographic}\u3000-\u9fff\uac00-\ud7af\uff01-\uff60]/u.test(c) ? 2 : 1;
}

// Розбиваємо після токенізації, щоб зберегти багаторядкові коментарі та нумерацію.
// Замаскованих символів взагалі немає в рядках для рендера.
export function codeRows(doc,tokens) {
  const masked = new Uint8Array(doc.code.length);
  for (const [from,to] of doc.masks) masked.fill(1,from,to);
  let index=0, line=0, row, longest=0;
  const rows = [];
  const next = first => {
    row={line,first,runs:[],width:0,from:index,to:index,stops:[index]};
    rows.push(row);
  };
  next(true);
  for (const token of tokens) {
    for (const c of chars(token.text)) {
      if (c==='\n') {
        index++; line++; next(true);
        continue;
      }
      const hide = doc.hidden.includes(line) || (c.length===1 ? masked[index] : masked.subarray(index,index+c.length).includes(1));
      let n = c==='\t' ? doc.tab - row.width % doc.tab : cells(c);
      if (doc.wrap && row.width+n>doc.columns) {
        next(false);
        if (c==='\t') n=doc.tab;
      }
      const role = hide ? 'mask' : token.role;
      let run = row.runs.at(-1);
      if (!run || run.role!==role) {
        run = {role, text:'', x:row.width, width:0};
        row.runs.push(run);
      }
      if (!hide) run.text += c==='\t' ? ' '.repeat(n) : c;
      run.width += n;
      row.width += n;
      longest = Math.max(longest,row.width);
      // Координати курсора і виділень у клітинках шрифту, позиції textarea у UTF-16.
      for (let k=1;k<n;k++) row.stops.push(index);
      index += c.length;
      row.stops.push(index);
      row.to=index;
    }
  }
  return {rows,cols:Math.max(doc.columns,longest),count:line+1};
}

export function columnAt(row,offset) {
  if (offset<=row.from) return 0;
  if (offset>=row.to) return row.width;
  let lo=0, hi=row.width;
  while (lo<hi) {
    const mid=(lo+hi)>>1;
    if (row.stops[mid]<offset) lo=mid+1;
    else hi=mid;
  }
  return lo;
}

export function offsetAt(row,column) {
  const col=Math.max(0,Math.min(Math.floor(column),row.width));
  const value=row.stops[col];
  if (col===row.width) return value;
  let a=col,b=col+1;
  while (a && row.stops[a-1]===value) a--;
  while (row.stops[b]===value) b++;
  return column<(a+b)/2?value:row.stops[b];
}

export function backgroundColors(doc) {
  return doc.preset<0 ? [doc.color,doc.endColor] : gradients[doc.preset].slice(1);
}
function background(doc,w,h) {
  if (doc.background==='none') return '';
  if (doc.background==='photo') return `<image width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" href="${doc.photo}"/>`;
  if (doc.background==='solid') return `<rect width="100%" height="100%" fill="${doc.color}"/>`;
  const colors=backgroundColors(doc);
  const rad=doc.angle*Math.PI/180, dx=Math.sin(rad)*.5, dy=-Math.cos(rad)*.5;
  const stops=colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('');
  const paint = `<defs><linearGradient id="wash" x1="${.5-dx}" x2="${.5+dx}" y1="${.5-dy}" y2="${.5+dy}">${stops}</linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#wash)"/>`;
  if (doc.preset<0) return paint;
  return paint+`<defs><radialGradient id="light" cx=".92" cy=".04" r=".78">
    <stop stop-color="${colors.at(-1)}" stop-opacity=".85"/><stop offset="1" stop-color="${colors.at(-1)}" stop-opacity="0"/>
    </radialGradient><radialGradient id="glow" cx=".08" cy=".95" r=".82">
    <stop stop-color="${colors[0]}" stop-opacity=".82"/><stop offset="1" stop-color="${colors[0]}" stop-opacity="0"/>
    </radialGradient></defs><rect width="100%" height="100%" fill="url(#light)"/><rect width="100%" height="100%" fill="url(#glow)"/>`;
}

function windowBar(doc,palette,width,height,lang,write) {
  if (!height) return '';
  const {fg,muted,type} = palette;
  const mid = height/2, unit=Math.min(1,width/360);
  const limit = Math.max(5,Math.floor((width-158*unit)/8.5));
  const label = chars(filename(doc,lang));
  const name = label.length>limit ? label.slice(0,limit-1).join('')+'…' : label.join('');
  let bar = '';
  if (doc.frame==='mac') {
    bar = ['#ff605c','#ffbd44','#27c93f'].map((c,i)=>
      `<circle cx="${unit*(25+i*21)}" cy="${mid}" r="${6.3*unit}" fill="${c}"/>`).join('');
  } else if (doc.frame==='win') {
    bar = `<path transform="translate(${width-18*unit} ${mid}) scale(${unit})" stroke="${fg}" fill="none" stroke-width="1.4"
      d="M-6 -5l10 10m0-10L-6 5M-40-5h10V5h-10zM-74 0h11"/>`;
  } else if (doc.frame==='vscode') {
    bar = `<path fill="${fg}" opacity=".06" d="M0 ${height}v-1H${width}v1Z"/>
      <path fill="${type}" d="M16 0h${Math.min(width-32,Math.max(98,label.length*8.5+64))}v3H16z"/>
      <path stroke="${type}" stroke-width="2" fill="none" d="M30 ${mid-5}l-5 5 5 5m7-10 5 5-5 5"/> `;
  }
  const x=doc.frame==='vscode'?52:doc.frame==='win'?20:width/2;
  if (doc.title) write(x,mid+5,name,fg,14,x===width/2?'middle':'start',.76,500);
  return bar;
}

function splitNote(text,cols) {
  const parts=[];
  let row='', n=0;
  for (const ch of chars(text)) {
    if (n+cells(ch)>cols) { parts.push(row); row=''; n=0; }
    row+=ch; n+=cells(ch);
  }
  if (row) parts.push(row);
  return parts;
}

export function layout(doc,tokens,lang,step=null) {
  const p=themes[doc.theme], f=doc.fontSize, lh=Math.round(f*doc.spacing), cw=f*.6;
  const {rows,count,cols}=codeRows(doc,tokens);
  const side=Math.round(f*1.35), digits=String(doc.start+count-1).length;
  const gutter=doc.numbers ? (digits+1.75)*cw : 0;
  const x=side+gutter, width=Math.ceil(x+cols*cw+side), pad=doc.padding;
  const bar=doc.frame==='none' ? 0 : Math.max(46,Math.round(f*2.6));
  const active=step?.lines || doc.marks, dim=!!step||doc.dim;
  const notes=new Map(), noteSize=Math.max(13,Math.round(f*.86));
  for (const s of step ? [step] : doc.steps) {
    const i=s.lines.at(-1);
    if (!notes.has(i)) notes.set(i,[]);
    if (s.note || s.arrow) notes.get(i).push(s);
  }
  const words=[];
  function write(x,y,text,color,size=f,align='start',alpha=1,weight=doc.weight) {
    words.push({x:x+pad,y:y+pad,text,color,size,align,alpha,weight});
  }
  const body=[windowBar(doc,p,width,bar,lang,write)];
  let y=bar ? bar+Math.ceil(f*.37) : side;
  let activeY=0;
  const accent=doc.accent;
  let marker=0;
  for (let j=0;j<rows.length;j++) {
    const row=rows[j], i=row.line, on=active.includes(i);
    row.y=y+pad;
    if (on && !activeY) activeY=y+pad;
    const base=y+lh/2+f*.365, opacity=!on&&dim&&active.length ? .31 : 1;
    body.push(`<g data-line="${i}"${!on&&dim&&active.length?' opacity=".31"':''}>`);
    if (on) body.push(`<rect x="0" y="${y}" width="${width}" height="${lh}" fill="${accent}" opacity=".18"/>
      <rect y="${y}" width="4" height="${lh}" fill="${accent}"/>`);
    while (marker<doc.highlights.length && doc.highlights[marker][1]<=row.from) marker++;
    for (let m=marker;m<doc.highlights.length && doc.highlights[m][0]<row.to;m++) {
      const [from,to,color]=doc.highlights[m];
      const col=columnAt(row,from), len=columnAt(row,to)-col;
      if (len>0) body.push(`<rect data-marker="" x="${x+col*cw}" y="${y+lh*.05}" width="${len*cw}" height="${lh*.9}" rx="${f*.19}" fill="${color}" fill-opacity=".36" stroke="${color}" stroke-opacity=".68" stroke-width=".8"/>`);
    }
    if (doc.numbers && row.first) write(side+digits*cw,base,String(i+doc.start),on?p.fg:p.muted,f*.88,'end',opacity);
    for (const run of row.runs) {
      const rx=x+run.x*cw;
      if (run.role==='mask') {
        body.push(`<rect x="${rx}" y="${y+lh*.15}" width="${run.width*cw}" height="${lh*.7}" rx="4" fill="${p.muted}" opacity=".42"/>`);
      } else if (run.text.trim()) {
        const text=run.text.replace(/^ +/,'');
        write(rx+(run.text.length-text.length)*cw,base,text,p[run.role] || p.fg,f,'start',opacity);
      }
    }
    body.push(`<rect data-hit="${i}" width="${width}" height="${lh}" y="${y}" fill="transparent"/></g>`);
    y+=lh;
    if (rows[j+1]?.line===i) continue;
    for (const {note,arrow} of notes.get(i) || []) {
      const lines=splitNote(note,Math.floor((width-x-side-16)/(noteSize*.6)));
      const box=lines.length*(noteSize+6)+14;
      const top=arrow?18:4;
      body.push(`<g transform="translate(${x} ${y})">`);
      if (arrow) {
        const dx=(Math.min(arrow,cols)-.5)*cw;
        body.push(`<path d="M${dx} 18V1m-5 5 5-5 5 5" stroke="${accent}" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
      }
      if (lines.length) body.push(`<rect y="${top}" width="${width-x-side+8}" height="${box}" rx="7" fill="${accent}" opacity=".14"/>`);
      lines.forEach((l,n)=>write(x+10,y+top+noteSize+8+n*(noteSize+6),l,p.fg,noteSize));
      body.push('</g>');
      y+=top+(lines.length ? box : 0)+4;
    }
  }
  const height=y+side, w=width+pad*2, h=height+pad*2;
  const shadow=doc.shadow && pad>0 ? `<defs><filter id="shadow" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
    <feDropShadow dx="0" dy="${Math.min(14,pad*.24)}" stdDeviation="${Math.min(16,pad*.28)}" flood-color="#0a0b25" flood-opacity=".36"/></filter></defs>` : '';
  const content = `${background(doc,w,h)}${shadow}
    <g transform="translate(${pad} ${pad})">
    <rect width="${width}" height="${height}" rx="${doc.radius}" fill="${p.bg}" ${shadow?'filter="url(#shadow)"':''}/>
    ${body.join('')}</g>`;
  return {w,h,content,words,activeY,gutter:x+pad,pad,lang,rows,cw,lh,cols};
}

export function wordMarkup(words) {
  return words.map(t=>
    `<text x="${t.x}" y="${t.y}" fill="${t.color}" opacity="${t.alpha}" text-anchor="${t.align}" font-size="${t.size}" font-weight="${t.weight}" style="white-space:pre">${xml(t.text)}</text>`
  ).join('');
}

export function svg(scene,scale=1,style='',withText=true) {
  const {w,h,content,words}=scene;
  const text=withText ? wordMarkup(words) : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w*scale}" height="${h*scale}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Зображення коду">${style}${content}
    <g font-family="'JetBrains Mono',monospace" style="font-variant-ligatures:none;pointer-events:none">${text}</g></svg>`;
}
