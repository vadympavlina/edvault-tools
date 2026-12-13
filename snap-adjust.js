// Редактор фото · рушій корекції: світло, тони, колір, зерно (Grain), віньєтка, різкість, тонування й фільтри.
// Усе рахується за один прохід шейдера WebGL на повному розмірі зображення, тож перегляд, експорт і копіювання виглядають однаково.
// Корекція неруйнівна: вихідне фото не змінюється, у стані лежать лише числа (див. SnapAdjust.DEFAULT).
(function () {
  'use strict';

  // ── параметри: ключ, підпис, межі, типове значення, у якій групі ──
  // Більшість ходять від −1 до 1 (в інтерфейсі −100…100), «кількості» — від 0 до 1.
  const P = [
    { k: 'exposure', t: 'Експозиція', g: 'light', min: -1, max: 1, def: 0 },
    { k: 'brightness', t: 'Яскравість', g: 'light', min: -1, max: 1, def: 0 },
    { k: 'contrast', t: 'Контраст', g: 'light', min: -1, max: 1, def: 0 },
    { k: 'highlights', t: 'Світлі ділянки', g: 'tone', min: -1, max: 1, def: 0 },
    { k: 'shadows', t: 'Тіні', g: 'tone', min: -1, max: 1, def: 0 },
    { k: 'whites', t: 'Білі', g: 'tone', min: -1, max: 1, def: 0 },
    { k: 'blacks', t: 'Чорні', g: 'tone', min: -1, max: 1, def: 0 },
    { k: 'temp', t: 'Температура', g: 'color', min: -1, max: 1, def: 0 },
    { k: 'tint', t: 'Відтінок', g: 'color', min: -1, max: 1, def: 0 },
    { k: 'saturation', t: 'Насиченість', g: 'color', min: -1, max: 1, def: 0 },
    { k: 'vibrance', t: 'Соковитість', g: 'color', min: -1, max: 1, def: 0 },
    { k: 'hue', t: 'Тон', g: 'color', min: -1, max: 1, def: 0 },
    { k: 'grain', t: 'Зерно', g: 'grain', min: 0, max: 1, def: 0 },
    { k: 'grainSize', t: 'Розмір зерна', g: 'grain', min: 0, max: 1, def: 0.3, meta: true },
    { k: 'grainRough', t: 'Нерівність', g: 'grain', min: 0, max: 1, def: 0.7, meta: true },
    { k: 'vignette', t: 'Віньєтка', g: 'fx', min: -1, max: 1, def: 0 },
    { k: 'vignetteSize', t: 'Розмір віньєтки', g: 'fx', min: 0, max: 1, def: 0.5, meta: true },
    { k: 'fade', t: 'Вицвітання', g: 'fx', min: 0, max: 1, def: 0 },
    { k: 'mono', t: 'Чорно-біле', g: 'fx', min: 0, max: 1, def: 0 },
    { k: 'sharpen', t: 'Різкість', g: 'detail', min: 0, max: 1, def: 0 },
    { k: 'clarity', t: 'Чіткість', g: 'detail', min: -1, max: 1, def: 0 },
    { k: 'toneShAmt', t: 'Тіні: колір', g: 'split', min: 0, max: 1, def: 0 },
    { k: 'toneShHue', t: 'Тіні: відтінок', g: 'split', min: 0, max: 360, def: 215, meta: true, hue: true },
    { k: 'toneHiAmt', t: 'Світлі: колір', g: 'split', min: 0, max: 1, def: 0 },
    { k: 'toneHiHue', t: 'Світлі: відтінок', g: 'split', min: 0, max: 360, def: 38, meta: true, hue: true },
  ];
  const DEFAULT = Object.fromEntries(P.map(p => [p.k, p.def]));
  const BY = Object.fromEntries(P.map(p => [p.k, p]));
  const AMOUNTS = P.filter(p => !p.meta).map(p => p.k);

  // ── фільтри: набір значень, що додається до власних налаштувань; «сила» множить його ──
  const F = [
    { id: 'none', t: 'Оригінал', a: {} },
    { id: 'vivid', t: 'Яскравий', a: { contrast: 0.16, saturation: 0.22, vibrance: 0.25, clarity: 0.18 } },
    { id: 'warm', t: 'Тепло', a: { temp: 0.32, tint: 0.05, saturation: 0.08, fade: 0.04, highlights: -0.1 } },
    { id: 'cool', t: 'Холод', a: { temp: -0.34, tint: -0.04, saturation: 0.04, contrast: 0.06 } },
    { id: 'film', t: 'Плівка', a: { contrast: 0.12, saturation: -0.12, fade: 0.2, temp: 0.1, grain: 0.34, grainSize: 0.42, grainRough: 0.6, vignette: 0.22, toneShAmt: 0.16, toneShHue: 190, toneHiAmt: 0.14, toneHiHue: 40 } },
    { id: 'vintage', t: 'Вінтаж', a: { fade: 0.34, saturation: -0.26, temp: 0.28, contrast: -0.05, grain: 0.3, vignette: 0.34, toneShAmt: 0.2, toneShHue: 30, toneHiAmt: 0.22, toneHiHue: 52 } },
    { id: 'cine', t: 'Кіно', a: { contrast: 0.14, saturation: -0.06, shadows: -0.1, toneShAmt: 0.42, toneShHue: 192, toneHiAmt: 0.36, toneHiHue: 28, vignette: 0.18, clarity: 0.12 } },
    { id: 'drama', t: 'Драма', a: { contrast: 0.3, clarity: 0.5, saturation: -0.16, shadows: -0.22, highlights: -0.18, vignette: 0.3 } },
    { id: 'soft', t: 'М’який', a: { clarity: -0.42, fade: 0.1, brightness: 0.06, contrast: -0.08, saturation: -0.04 } },
    { id: 'sunset', t: 'Захід', a: { temp: 0.24, tint: 0.09, toneHiAmt: 0.28, toneHiHue: 34, toneShAmt: 0.16, toneShHue: 260, highlights: -0.18, vibrance: 0.16 } },
    { id: 'alpine', t: 'Гори', a: { temp: -0.14, contrast: 0.12, shadows: 0.22, highlights: -0.28, clarity: 0.28, vibrance: 0.25 } },
    { id: 'pastel', t: 'Пастель', a: { brightness: 0.08, fade: 0.18, saturation: -0.18, contrast: -0.1, tint: 0.07, highlights: -0.16 } },
    { id: 'bw', t: 'Ч/Б', a: { mono: 1, contrast: 0.16, clarity: 0.12 } },
    { id: 'noir', t: 'Нуар', a: { mono: 1, contrast: 0.38, blacks: -0.1, grain: 0.5, grainSize: 0.5, grainRough: 0.7, vignette: 0.4, clarity: 0.22 } },
    { id: 'sepia', t: 'Сепія', a: { mono: 0.85, toneShAmt: 0.45, toneShHue: 28, toneHiAmt: 0.5, toneHiHue: 42, fade: 0.12, contrast: 0.05 } },
  ];
  const FBY = Object.fromEntries(F.map(f => [f.id, f]));

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fresh = () => Object.assign({ fid: 'none', famt: 1 }, DEFAULT);
  // очистка збереженого (з файлу, з історії): тільки відомі ключі в межах
  function clean(o) {
    const r = fresh();
    if (o && typeof o === 'object') {
      for (const p of P) if (typeof o[p.k] === 'number' && isFinite(o[p.k])) r[p.k] = clamp(o[p.k], p.min, p.max);
      if (typeof o.fid === 'string' && FBY[o.fid]) r.fid = o.fid;
      if (typeof o.famt === 'number' && isFinite(o.famt)) r.famt = clamp(o.famt, 0, 1);
    }
    return r;
  }
  // дійсні значення: власні налаштування плюс фільтр × сила
  function eff(adj) {
    const a = adj || DEFAULT, f = FBY[a.fid] || FBY.none, k = a.famt == null ? 1 : a.famt, r = {};
    for (const p of P) r[p.k] = a[p.k] == null ? p.def : a[p.k];
    for (const key of Object.keys(f.a)) {
      const p = BY[key]; if (!p) continue;
      if (p.meta) continue;
      r[key] = clamp(r[key] + f.a[key] * k, p.min, p.max);
    }
    // «метадані» фільтра (розмір зерна, відтінки тонування…) діють, якщо власне значення «своєї» кількості нуль
    const own = { grainSize: 'grain', grainRough: 'grain', vignetteSize: 'vignette', toneShHue: 'toneShAmt', toneHiHue: 'toneHiAmt' };
    for (const key of Object.keys(own)) if (f.a[key] != null && k > 0 && !(a[own[key]] > 0 || a[own[key]] < 0)) r[key] = f.a[key];
    return r;
  }
  // чи змінює щось корекція (тоді малюємо через шейдер, інакше беремо оригінал)
  function isNeutral(adj) {
    const e = eff(adj);
    return AMOUNTS.every(k => Math.abs(e[k] - DEFAULT[k]) < 1e-4);
  }
  const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));

  // ── шейдер ──
  const VS = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}';
  const FS = `precision highp float;
varying vec2 vUv;uniform sampler2D uTex;uniform vec2 uSize;
uniform float uExp,uBri,uCon,uHi,uSh,uWh,uBl,uTemp,uTint,uSat,uVib,uHue,uGrain,uGSize,uGRough,uVig,uVSize,uFade,uMono,uSharp,uClar,uShA,uShH,uHiA,uHiH,uSeed;
float luma(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
vec3 hue2rgb(float h){h=mod(h,360.0)/60.0;return clamp(vec3(abs(h-3.0)-1.0,2.0-abs(h-2.0),2.0-abs(h-4.0)),0.0,1.0);}
float hash(vec2 p){p=mod(p,289.0);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}
vec3 tex(vec2 uv){return texture2D(uTex,uv).rgb;}
void main(){
  vec2 px=1.0/uSize;float md=max(uSize.x,uSize.y);
  vec3 c=tex(vUv);
  // деталі: різкість (нерізка маска) і чіткість (локальний контраст великим радіусом)
  if(uSharp>0.001){
    float r=max(1.0,md/2200.0);
    vec3 b=c*4.0+(tex(vUv+vec2(px.x,0.0)*r)+tex(vUv-vec2(px.x,0.0)*r)+tex(vUv+vec2(0.0,px.y)*r)+tex(vUv-vec2(0.0,px.y)*r))*2.0+(tex(vUv+px*r)+tex(vUv-px*r)+tex(vUv+vec2(px.x,-px.y)*r)+tex(vUv+vec2(-px.x,px.y)*r));
    b/=16.0;c+=(c-b)*uSharp*2.2;
  }
  if(abs(uClar)>0.001){
    float R=md/150.0;vec3 s=c;
    for(int i=0;i<12;i++){float a=float(i)*0.5236;float rr=R*(0.45+0.55*fract(float(i)*0.618));s+=tex(vUv+vec2(cos(a),sin(a))*px*rr);}
    s/=13.0;float L=luma(c);float mid=1.0-pow(abs(2.0*L-1.0),1.6);
    c+=(c-s)*uClar*1.3*mid;
  }
  // експозиція в лінійному світлі
  vec3 lin=pow(max(c,0.0),vec3(2.2));lin*=exp2(uExp*2.0);c=pow(max(lin,0.0),vec3(1.0/2.2));
  // баланс білого
  c*=vec3(1.0+uTemp*0.28,1.0-uTint*0.2,1.0-uTemp*0.28);
  // тони: чорні й білі точки, тіні, світлі, яскравість, контраст
  float L=luma(c);
  float bp=-uBl*0.14,wp=1.0-uWh*0.18;c=(c-bp)/(wp-bp);
  L=luma(c);
  c+=uSh*0.5*pow(1.0-clamp(L,0.0,1.0),2.0)*(1.0-c*0.5);
  c+=uHi*0.4*pow(clamp(L,0.0,1.0),2.0)*(c+0.2);
  c+=uBri*0.28;
  float k=1.0+uCon*1.15;vec3 sc=(c-0.5)*k+0.5;
  c=uCon>0.0?mix(sc,smoothstep(0.0,1.0,clamp(sc,0.0,1.0)),0.35*uCon):sc;
  // колір: насиченість, соковитість, тон
  float g=luma(c);float mx=max(max(c.r,c.g),c.b),mn=min(min(c.r,c.g),c.b);
  float satpix=mx-mn;
  c=mix(vec3(g),c,1.0+uSat);
  c=mix(vec3(g),c,1.0+uVib*(1.0-clamp(satpix*1.4,0.0,1.0)));
  if(abs(uHue)>0.001){float a=uHue*3.14159;float cs=cos(a),sn=sin(a);
    vec3 r0=vec3(0.299+0.701*cs+0.168*sn,0.587-0.587*cs+0.330*sn,0.114-0.114*cs-0.497*sn);
    vec3 r1=vec3(0.299-0.299*cs-0.328*sn,0.587+0.413*cs+0.035*sn,0.114-0.114*cs+0.292*sn);
    vec3 r2=vec3(0.299-0.300*cs+1.250*sn,0.587-0.588*cs-1.050*sn,0.114+0.886*cs-0.203*sn);
    c=clamp(vec3(dot(r0,c),dot(r1,c),dot(r2,c)),0.0,1.0);}
  // чорно-біле й тонування тіней і світлих
  L=luma(c);
  c=mix(c,vec3(L),uMono);
  if(uShA>0.001||uHiA>0.001){
    float w=smoothstep(0.0,1.0,L);
    vec3 st=hue2rgb(uShH),ht=hue2rgb(uHiH);
    c=mix(c,c*0.35+L*st*1.25,uShA*(1.0-w)*0.9);
    c=mix(c,c*0.35+L*ht*1.25,uHiA*w*0.9);
  }
  // вицвітання: підняті чорні й м’якші світлі
  c=mix(c,c*(1.0-uFade*0.28)+uFade*0.16,uFade);
  // віньєтка
  vec2 q=(vUv-0.5)*2.0;float d=length(q)/1.4142;
  float v=smoothstep(uVSize,uVSize+0.6,d);
  if(uVig>=0.0)c*=1.0-uVig*0.95*v;else c=mix(c,vec3(1.0),-uVig*0.85*v);
  // зерно: розмір у частках довшого боку, тому на будь-якому розширенні виглядає однаково; сильніше в півтонах
  if(uGrain>0.001){
    float gs=max(1.0,uGSize*md/1400.0);
    vec2 gp=vUv*uSize/gs+uSeed*91.0;
    float nw=hash(floor(gp)),ns=vnoise(gp*0.9);
    float n=(mix(ns,nw,uGRough)-0.5)*2.0;
    float n2=(hash(floor(gp)+17.0)-0.5)*0.5;
    float Lg=luma(clamp(c,0.0,1.0));float wgt=1.0-pow(abs(2.0*Lg-1.0),2.2)*0.85;
    c+=(vec3(n)+vec3(n2,-n2,n2*0.5)*0.35)*uGrain*0.24*wgt;
  }
  gl_FragColor=vec4(clamp(c,0.0,1.0),1.0);
}`;

  function makeEngine() {
    const cv = document.createElement('canvas');
    const opt = { alpha: false, antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: false, depth: false, stencil: false };
    let gl = cv.getContext('webgl2', opt) || cv.getContext('webgl', opt);
    if (!gl) return null;
    let prog, buf, tex, u = {}, srcRef = null, lost = false, maxTex = 0;
    function sh(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    function init() {
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['uTex', 'uSize', 'uExp', 'uBri', 'uCon', 'uHi', 'uSh', 'uWh', 'uBl', 'uTemp', 'uTint', 'uSat', 'uVib', 'uHue', 'uGrain', 'uGSize', 'uGRough', 'uVig', 'uVSize', 'uFade', 'uMono', 'uSharp', 'uClar', 'uShA', 'uShH', 'uHiA', 'uHiH', 'uSeed']) u[n] = gl.getUniformLocation(prog, n);
      tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      srcRef = null;
    }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    cv.addEventListener('webglcontextrestored', () => { lost = false; try { init(); } catch (er) { lost = true; } });
    try { init(); } catch (e) { console.warn('SnapAdjust: шейдер не зібрався', e); return null; }
    return {
      canvas: cv,
      // малює src із корекцією в canvas рушія; повертає canvas або null, якщо не вийшло
      draw(src, adj, w, h) {
        if (lost) return null;
        w = w || src.width; h = h || src.height;
        if (w > maxTex || h > maxTex || w < 1 || h < 1) return null;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        gl.viewport(0, 0, w, h);
        if (srcRef !== src || src.__ver !== srcVer.get(src)) {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
          srcRef = src; srcVer.set(src, src.__ver);
        }
        const e = eff(adj);
        gl.useProgram(prog);
        gl.uniform1i(u.uTex, 0); gl.uniform2f(u.uSize, src.width, src.height);
        gl.uniform1f(u.uExp, e.exposure); gl.uniform1f(u.uBri, e.brightness); gl.uniform1f(u.uCon, e.contrast);
        gl.uniform1f(u.uHi, e.highlights); gl.uniform1f(u.uSh, e.shadows); gl.uniform1f(u.uWh, e.whites); gl.uniform1f(u.uBl, e.blacks);
        gl.uniform1f(u.uTemp, e.temp); gl.uniform1f(u.uTint, e.tint); gl.uniform1f(u.uSat, e.saturation); gl.uniform1f(u.uVib, e.vibrance); gl.uniform1f(u.uHue, e.hue);
        gl.uniform1f(u.uGrain, e.grain); gl.uniform1f(u.uGSize, 0.6 + e.grainSize * 3.2); gl.uniform1f(u.uGRough, e.grainRough);
        gl.uniform1f(u.uVig, e.vignette); gl.uniform1f(u.uVSize, e.vignetteSize * 0.7); gl.uniform1f(u.uFade, e.fade); gl.uniform1f(u.uMono, e.mono);
        gl.uniform1f(u.uSharp, e.sharpen); gl.uniform1f(u.uClar, e.clarity);
        gl.uniform1f(u.uShA, e.toneShAmt); gl.uniform1f(u.uShH, e.toneShHue); gl.uniform1f(u.uHiA, e.toneHiAmt); gl.uniform1f(u.uHiH, e.toneHiHue);
        gl.uniform1f(u.uSeed, 0.37);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return cv;
      },
      dispose() { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch (er) { /* ignore */ } },
    };
  }
  const srcVer = new WeakMap();
  let main = null, mainTried = false, thumbEng = null;
  const supported = () => { if (!mainTried) { mainTried = true; main = makeEngine(); } return !!main; };

  // Резерв для браузерів без WebGL і знімків, більших за текстуру GPU.
  // Повторне малювання позначок використовує вже скориговане зображення.
  let cached = null;
  function software(src, adj, thumbnail = false) {
    if (!thumbnail && cached?.src === src && cached.ver === src.__ver && same(cached.adj, adj)) return cached.out;
    const e = eff(adj), w = src.width, h = src.height;
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const ctx = out.getContext('2d');
    ctx.drawImage(src,0,0);
    const image = ctx.getImageData(0,0,w,h), d = image.data;
    const original = e.sharpen || e.clarity ? d.slice() : null;
    const unit = n => clamp(n,0,1);
    const smooth = n => n*n*(3-2*n);
    const luminance = (r,g,b) => .2126*r + .7152*g + .0722*b;
    const hue = angle => [0,4,2].map(i => unit(Math.abs((angle/60+i)%6-3)-1));
    const low = hue(e.toneShHue), high = hue(e.toneHiHue);
    const exposure = 2**(e.exposure/1.1)/255;
    const gain = [1+.28*e.temp,1-.2*e.tint,1-.28*e.temp].map(v => exposure*v);
    const k = 1+1.15*e.contrast, black = .14*e.blacks, span = 1-.18*e.whites+black;
    const cs = Math.cos(e.hue*Math.PI), sn = Math.sin(e.hue*Math.PI);
    const side = Math.max(w,h), radius = Math.max(1,Math.round(side/190));
    const grain = Math.max(1,(.6+e.grainSize*3.2)*side/1400);
    const noise = (x,y) => {
      let a = Math.imul(x+59,374761393) + Math.imul(y+71,668265263);
      a = Math.imul(a ^ (a >>> 13),1274126177);
      return ((a ^ (a >>> 16)) >>> 0)/4294967296-.5;
    };
    const c = [0,0,0];
    for (let y=0,i=0; y<h; y++) for (let x=0; x<w; x++,i+=4) {
      for (let j=0; j<3; j++) {
        const p = i+j;
        let n = d[p];
        if (original) {
          for (let pass=0;pass<2;pass++) {
            const amount = pass ? e.clarity : e.sharpen;
            if (!amount) continue;
            const r = pass ? radius : 1;
            const avg = (original[p-4*Math.min(x,r)] + original[p+4*Math.min(w-x-1,r)] +
              original[p-4*w*Math.min(y,r)] + original[p+4*w*Math.min(h-y-1,r)])*.25;
            n += (original[p]-avg)*amount*1.3;
          }
        }
        c[j] = (Math.max(n,0)*gain[j]+black)/span;
      }
      let l = unit(luminance(c[0],c[1],c[2]));
      for (let j=0;j<3;j++) {
        let n = c[j];
        n += e.shadows*.5*(1-l)**2*(1-n*.5);
        n += e.highlights*.4*l*l*(n+.2);
        n = (n+e.brightness*.28-.5)*k+.5;
        c[j] = e.contrast>0 ? n+(smooth(unit(n))-n)*.35*e.contrast : n;
      }
      l = luminance(c[0],c[1],c[2]);
      const chroma = Math.max(c[0],c[1],c[2])-Math.min(c[0],c[1],c[2]);
      const sat = (1+e.saturation)*(1+e.vibrance*(1-unit(chroma*1.4)));
      for (let j=0;j<3;j++) c[j] = l+(c[j]-l)*sat;
      if (e.hue) {
        const r=c[0],g=c[1],b=c[2], gray=.299*r+.587*g+.114*b;
        c[0]=unit(gray+(r-gray)*cs+(.168*r+.330*g-.497*b)*sn);
        c[1]=unit(gray+(g-gray)*cs+(-.328*r+.035*g+.292*b)*sn);
        c[2]=unit(gray+(b-gray)*cs+(1.25*r-1.05*g-.203*b)*sn);
      }
      l = luminance(c[0],c[1],c[2]);
      const mix = smooth(unit(l));
      const edge = e.vignette ? smooth(unit((Math.sqrt(((2*x/w-1)**2+(2*y/h-1)**2)/2)-.7*e.vignetteSize)/.6))*e.vignette : 0;
      const grit = e.grain ? e.grain*.48*(noise(Math.floor(x/grain),Math.floor(y/grain))*(.6+.4*e.grainRough)+noise(x,y)*.4*(1-e.grainRough)) : 0;
      for (let j=0;j<3;j++) {
        let n = c[j]+(l-c[j])*e.mono;
        n += (1.25*l*low[j]-.65*n)*e.toneShAmt*(1-mix)*.9;
        n += (1.25*l*high[j]-.65*n)*e.toneHiAmt*mix*.9;
        n += (.16-.28*n)*e.fade**2;
        n -= edge*(edge>0 ? .95*n : .85*(1-n));
        d[i+j] = (n+grit)*255;
      }
    }
    ctx.putImageData(image,0,0);
    if (!thumbnail) cached = {src,ver:src.__ver,adj:clean(adj),out};
    return out;
  }
  function apply(src, adj) {
    if (!src || isNeutral(adj)) { cached = null; return null; }
    if (src.__ver == null) src.__ver = 0;
    return (supported() && main.draw(src, adj)) || software(src, adj);
  }
  // позначити, що вміст src змінився (рідко: основа фото незмінна, але про всяк випадок)
  function touch(src) { if (src) src.__ver = (src.__ver || 0) + 1; }

  // зменшена копія для мініатюр фільтрів і для аналізу
  function reduce(src, side) {
    const k = Math.min(1, side / Math.max(src.width, src.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(src.width * k)); c.height = Math.max(1, Math.round(src.height * k));
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
    c.__ver = 0; return c;
  }
  // Мініатюра вбудованого фільтра або власного пресета
  function thumb(small, filterId, out) {
    if (!thumbEng && supported()) thumbEng = makeEngine();
    const a = typeof filterId === 'string' ? Object.assign(fresh(),{fid:filterId,famt:1}) : clean(filterId);
    const g = out.getContext('2d');
    out.width = small.width; out.height = small.height;
    if (isNeutral(a)) { g.drawImage(small, 0, 0); return; }
    const r = thumbEng?.draw(small, a) || software(small,a,true);
    if (r) g.drawImage(r, 0, 0); else g.drawImage(small, 0, 0);
  }

  // автокорекція: розтягує гістограму, ставить середню яскравість і трохи підсилює колір
  function auto(src) {
    const s = reduce(src, 256), g = s.getContext('2d'), d = g.getImageData(0, 0, s.width, s.height).data, hist = new Float64Array(256);
    let sum = 0, n = 0, chroma = 0;
    for (let i = 0; i < d.length; i += 4) { const L = Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); hist[L]++; sum += L; n++; chroma += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); }
    const pct = q => { let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= n * q) return i / 255; } return 1; };
    const lo = pct(0.01), hi = pct(0.99), mean = sum / n / 255, ch = chroma / n / 255;
    const r = Object.assign({}, DEFAULT);
    r.blacks = clamp(-lo * 2.4, -1, 0.4); r.whites = clamp((0.97 - hi) * 3, -0.6, 0.8);
    r.exposure = clamp((0.46 - mean) * 1.3, -0.5, 0.5);
    r.contrast = clamp((0.7 - (hi - lo)) * 0.45, -0.1, 0.35);
    r.shadows = mean < 0.35 ? 0.25 : 0.08; r.highlights = hi > 0.97 ? -0.2 : 0;
    r.vibrance = ch < 0.22 ? 0.3 : 0.12; r.saturation = ch < 0.12 ? 0.12 : 0.03;
    for (const p of P) r[p.k] = Math.round(clamp(r[p.k], p.min, p.max) * 100) / 100;
    return r;
  }

  window.SnapAdjust = { PARAMS: P, BY, FILTERS: F, DEFAULT, fresh, clean, eff, isNeutral, same, supported, apply, touch, reduce, thumb, auto };
})();
