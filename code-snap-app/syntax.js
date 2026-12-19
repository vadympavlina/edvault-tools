import {tokenize} from './render.js';
import {changedPart} from './model.js';

let worker, current, queued, last;
const keyOf = doc=>[doc.language,doc.syntax,doc.code].join('\n');

// До наступної відповіді воркера показуємо зміни, зберігаючи кольори сусідніх токенів.
export function pendingTokens(prev,code,tokens) {
  const {left,right}=changedPart(prev,code);
  const before=[], after=[];
  let pos=0;
  for (const {text,role} of tokens) {
    if (pos<left) before.push({text:text.slice(0,left-pos),role});
    if (pos+text.length>prev.length-right) after.push({text:text.slice(Math.max(0,prev.length-right-pos)),role});
    pos+=text.length;
  }
  return [...before,{text:code.slice(left,code.length-right),role:'fg'},...after];
}

// Один активний запит і лише остання зміна в черзі. Швидкий набір
// не перезапускає завантаження бібліотеки та не накопичує запитів.
function run(job) {
  current=job;
  const {key,code,language,syntax}=job;
  const timer=setTimeout(()=>finish(null),3500);
  function finish(data) {
    if (current!==job) return;
    clearTimeout(timer);
    if (!data) {
      worker?.terminate();
      worker=null;
    }
    current=null;
    if (!queued) {
      last={key,tokens:tokenize(code,data?.html),lang:data?.lang || 'plaintext',failed:!data};
      job.resolve(last);
    } else {
      job.resolve(null);
      const next=queued;
      queued=null;
      run(next);
    }
  }
  try {
    worker ||= new Worker(new URL('./highlight.js',import.meta.url),{type:'module'});
    worker.onerror=()=>finish(null);
    worker.onmessage=e=>finish(e.data);
    worker.postMessage({code,language,syntax});
  } catch { finish(null); }
}

export function syntax(doc) {
  const key=keyOf(doc);
  if (queued?.key===key) return queued.promise;
  queued?.resolve(null);
  queued=null;
  if (last?.key===key) return Promise.resolve(last);
  if (current?.key===key) return current.promise;
  const job={key,code:doc.code,language:doc.language,syntax:doc.syntax};
  job.promise=new Promise(resolve=>{ job.resolve=resolve; });
  if (current) queued=job;
  else run(job);
  return job.promise;
}
