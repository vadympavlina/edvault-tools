// Виконується лише у воркері. Highlight.js 11.11.1, @highlightjs/cdn-assets (vendor/LICENSE).
import hljs from './vendor/highlight.min.js';
import { languages } from './model.js';

function guess(src) {
  const s = src.slice(0,6000).trim();
  if (!s) return 'plaintext';
  if (/^[{[]/.test(s)) try { JSON.parse(s); return 'json'; } catch {}
  if (/^<!doctype|^<\??[\w:-]+[\s/>]/i.test(s)) return 'xml';
  if (/^(?:from [\w.]+ import |import \w+\s*$|\s*(?:async )?def \w+\(|\s*print\s*\(|\s*(?:if|for|while) .+:\s*$)/m.test(s)) return 'python';
  if (/^<\?php/.test(s)) return 'php';
  if (/^#include/m.test(s)) return /std::|iostream|using namespace|<vector>/.test(s)?'cpp':'c';
  if (/\b(?:Console\.Write|using System|namespace \w+\s*\{)/.test(s)) return 'csharp';
  if (/\b(?:System\.out\.|public (?:static )?(?:class|void) |import java\.)/.test(s)) return 'java';
  if (/\b(?:interface\s+\w+|type \w+ *=|\w+\??:\s*(?:string|number|boolean|unknown|any)\b)/.test(s)) return 'typescript';
  if (/\b(?:const |let |var |function\s*\w*\(|console\.\w+\(|document\.)|=>/.test(s)) return 'javascript';
  if (/^(?:SELECT\s+.*\s+FROM\b|CREATE TABLE|INSERT INTO|UPDATE .* SET\b)/im.test(s)) return 'sql';
  if (/^#!.*\b(?:bash|sh)\b|^echo /m.test(s)) return 'bash';
  if (/^[.#:@\w-][^{}]*\{\s*[\w-]+\s*:/.test(s)) return 'css';
  return hljs.highlightAuto(s,Object.keys(languages).filter(l=>l!=='auto')).language || 'plaintext';
}

self.onmessage = ({data:{code,language,syntax}}) => {
  const lang = language==='auto' ? guess(code) : language;
  const html = syntax ? hljs.highlight(code,{language:lang,ignoreIllegals:true}).value : '';
  self.postMessage({lang,html});
};
