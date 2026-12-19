import {tokenize} from './render.js';

let worker, current, last;
const keyOf = doc=>[doc.language,doc.syntax,doc.code].join('\n');

export function syntax(doc) {
  const {code,language,syntax}=doc, key=keyOf(doc);
  if (last?.key===key) return Promise.resolve(last);
  if (current?.key===key) return current.promise;
  if (current) current.cancel();
  const job = {key};
  current = job;
  job.promise = new Promise(resolve=>{
    const timer=setTimeout(()=>finish(null,true),3500);
    function finish(data,failed=false) {
      clearTimeout(timer);
      if (!data) {
        worker?.terminate();
        worker=null;
      }
      current=null;
      if (!data && !failed) return resolve(null);
      last={key, tokens:tokenize(code,data?.html),lang:data?.lang || 'plaintext',failed};
      resolve(last);
    }
    job.cancel=()=>finish(null);
    try {
      worker ||= new Worker(new URL('./highlight.js',import.meta.url),{type:'module'});
      worker.onerror=()=>finish(null,true);
      worker.onmessage=e=>finish(e.data);
      worker.postMessage({code,language,syntax});
    } catch { finish(null,true); }
  });
  return job.promise;
}
