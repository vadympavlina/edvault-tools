import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,parseLines,formatLines,validate,presentation,updateCode,highlightRange} from '../code-snap-app/model.js';
import {tokenize,layout,svg,codeRows,columnAt,offsetAt} from '../code-snap-app/render.js';
import {pendingTokens} from '../code-snap-app/syntax.js';
import {fits} from '../code-snap-app/export.js';

test('CodeSnap · діапазони, зміщення номерів та неправильні значення',()=>{
  const doc={...defaults,start:35};
  const lines=parseLines('36-38, 35, 42, 36',doc);
  assert.deepEqual(lines,[0,1,2,3,7]);
  assert.equal(formatLines(lines,35),'35–38, 42');
  for (const input of ['1','35-34','35,45','a','36-99999999999']) assert.throws(()=>parseLines(input,doc));
});

test('CodeSnap · валідація збереженого проєкту',()=>{
  assert.deepEqual(validate(JSON.parse(JSON.stringify(defaults))),defaults);
  for (const bad of [{theme:12},{language:'__proto__'},{color:'url(photo)'},{version:2},{marks:[-1]},
    {photo:'data:image/svg+xml;base64,PHN2Zz4='},{masks:[[0,Infinity]]},{steps:[{lines:[0],note:'x',arrow:'1'}]},
    {start:1.1},{code:'a\n'.repeat(500)}]) assert.throws(()=>validate({...defaults,...bad}));
});

test('CodeSnap · табуляція, коментарі та нумерація перенесених рядків',()=>{
  const code='\t/* abc\nxyz */\n';
  const tokens=tokenize(code,'\t<span class="hljs-comment">/* abc\nxyz */</span>\n');
  const doc={...defaults,code,columns:5};
  const {rows,count}=codeRows(doc,tokens);
  assert.equal(count,3);
  assert.deepEqual(rows.map(r=>r.line),[0,0,1,1,2]);
  assert.equal(rows[2].runs[0].role,'muted');
  assert.equal(rows[0].runs[1].x,2);
  assert.equal(layout(doc,tokens,'javascript').words.filter(w=>w.align==='end').length,3);
});

test('CodeSnap · прихованих відповідей немає у SVG, навіть після правки коду',()=>{
  const code='abcSECRET\nanswer123\n</text><script>\n';
  const doc=updateCode({...defaults,code,hidden:[1],marks:[1],masks:[[3,9]],
    steps:[{lines:[2],note:'<пояснення>',arrow:3}]},'// початок\n'+code);
  assert.deepEqual(doc.marks,[2]);
  assert.deepEqual(doc.steps[0].lines,[3]);
  const content=svg(layout(doc,tokenize(doc.code),'xml'));
  assert.doesNotMatch(content,/SECRET|answer123|<script>/);
  assert.match(content,/&lt;пояснення&gt;/);
  assert.match(content,/&lt;script&gt;/);
  assert.match(content,/abc/);
});

test('CodeSnap · кроки за рядками та обмеження розміру PNG',()=>{
  const doc={...defaults,code:'a\n\nb'};
  assert.deepEqual(presentation(doc).map(s=>s.lines),[[0],[2]]);
  assert.deepEqual(presentation({...doc,marks:[1]}).map(s=>s.lines),[[1]]);
  assert.ok(fits({w:1200,h:630},4));
  assert.ok(!fits({w:16000,h:9000},1));
  assert.ok(!fits({w:5000,h:50},4));
});

test('CodeSnap · часткове стирання, перекриття та переміщення маркерів',()=>{
  const amber='#ffaa00',blue='#0000ff';
  const mark=[[2,9,amber]];
  const two=highlightRange(mark,4,7,blue);
  assert.deepEqual(two,[[2,4,amber],[4,7,blue],[7,9,amber]]);
  assert.deepEqual(highlightRange(two,4,7,amber),mark);
  assert.deepEqual(highlightRange(mark,3,5,null),[[2,3,amber],[5,9,amber]]);
  const doc={...defaults,code:'a greeting()',highlights:mark};
  assert.deepEqual(updateCode(doc,'// a greeting()').highlights,[[5,12,amber]]);
  assert.deepEqual(updateCode(doc,'a greating()').highlights,mark);
  assert.deepEqual(updateCode(doc,'a ()').highlights,[]);
  const {highlights,...old}=doc;
  assert.deepEqual(validate(old).highlights,[]);
  assert.deepEqual(validate(doc).highlights,mark);
  for (const spans of [[[1,2,'url(x)']],[[4,9,amber],[8,12,blue]],[[0,14,amber]],[[2,2,blue]]])
    assert.throws(()=>validate({...doc,highlights:spans}));
});

test('CodeSnap · позиції курсора і часткове виділення через перенесення та примітки',()=>{
  const code='\tA😀bc\nabc';
  const doc={...defaults,code,tab:4,columns:7,highlights:[[1,6,'#fbd631']],steps:[{lines:[0],note:'Тест',arrow:1}]};
  const scene=layout(doc,tokenize(code),'plaintext'), [first,second,third]=scene.rows;
  assert.equal(offsetAt(first,.8),0);
  assert.equal(offsetAt(first,3.8),1);
  assert.equal(columnAt(first,1),4);
  assert.equal(columnAt(first,4),7);
  assert.equal(offsetAt(first,6.8),4);
  assert.equal(second.from,4);
  assert.equal(third.from,7);
  assert.ok(third.y>second.y+scene.lh);
  assert.equal(svg(scene).match(/data-marker/g).length,2);
  assert.equal(svg(scene).includes('textarea'),false);
});

test('CodeSnap · швидкий набір зберігає кольори незмінених токенів',()=>{
  const prev='const a = 1;', next='const amount = 1;';
  const tokens=[{text:'const',role:'keyword'},{text:' a = ',role:'fg'},{text:'1;',role:'number'}];
  const result=pendingTokens(prev,next,tokens);
  assert.equal(result.map(t=>t.text).join(''),next);
  assert.equal(result[0].role,'keyword');
  assert.equal(result.at(-1).role,'number');
});
