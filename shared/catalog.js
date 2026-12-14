(() => {
  const root = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const library = $('#library'), search = $('[data-q]');
  const key = 'edvault-catalog-' + root.dataset.catalog;
  function read(k, fallback) {
    try { return localStorage.getItem(k) ?? fallback; } catch { return fallback; }
  }
  function write(k, value) {
    try { localStorage.setItem(k, value); } catch { /* preferences stay in memory */ }
  }
  function loadStars() {
    try { return new Set(JSON.parse(read(key + '-stars', '[]'))); } catch { return new Set(); }
  }
  const media = matchMedia('(prefers-color-scheme: dark)');
  const paths = {
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
    star:'M12 2l3 6.5 7 1-5 5 1 7-6-3.4-6 3.4 1-7-5-5 7-1z',
    moon:'M21 13A9 9 0 1 1 11 3 8 8 0 0 0 21 13Z',
    sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
    go:'M5 19 19 5M6 5h13v13',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M16 16l5 5'
  };
  function icon(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>';
  }
  function theme(value) {
    const dark = value === 'dark' || (value === 'auto' && media.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    $('meta[name="theme-color"]').content = dark ? '#1e1e1e' : '#f7f8fc';
    $('#theme').innerHTML = icon(dark ? 'sun' : 'moon');
  }
  $('#theme').onclick = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    write('edvault-theme', next);
    theme(next);
  };
  const syncTheme = () => theme(read('edvault-theme', 'auto'));
  media.addEventListener('change', syncTheme);
  syncTheme();
  $('#glass').innerHTML = icon('search');
  const normalize = s => s.toLowerCase().replace(/[’'ʼ\s.-]/g, '');
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  let view = read(key + '-view', 'grid') === 'list' ? 'list' : 'grid';
  let favorites = loadStars(), section = '';
  const categories = [['', 'Усі'], ...CATS, ['favorites', 'Обране']];
  const filters = $('.filters');
  $('nav').innerHTML = [['grid','Картки'], ['list','Список']].map(([k,label]) =>
    '<button aria-label="'+label+'" title="'+label+'" data-view="'+k+'">'+icon(k)+label+'</button>').join('');
  filters.innerHTML = categories.map(([id,label]) =>
    '<button data-cat="'+id+'">'+(id==='favorites'?icon('star'):'')+label+'<span></span></button>').join('');
  const matches = (x,id) => !id || (id === 'favorites' ? favorites.has(x.id) : x.cat === id);
  function card(x) {
    const name = escape(x.name);
    const cat = CATS.findIndex(c => c[0] === x.cat);
    const image = '<img src="icons/'+x.icon+'.svg" alt="" width="56" height="56">';
    const description = '<div class="about"><b>'+name+'</b><span class="desc">'+escape(x.summary || x.desc)+'</span></div>';
    const star = '<button class="fav" data-id="'+x.id+'" aria-pressed="'+favorites.has(x.id)+'" aria-label="Обране · '+name+'" title="Обране">'+icon('star')+'</button>';
    const info = '<span class="kind" style="--dot:'+['#526eee','#0aa07e','#ad5ce6','#e28120'][cat]+'">'+CATS[cat][1]+'</span>';
    return '<article><a href="'+x.url+'"><div class="cover">'+image+'</div>'+description+'<footer>'+info+icon('go')+'</footer></a>'+star+'</article>';
  }
  function render() {
    const term = normalize(search.value.trim());
    const results = ITEMS.filter(x => normalize([x.name,x.id,x.desc,x.summary,x.aliases,CATS.find(c=>c[0]===x.cat)?.[1]].join(' ')).includes(term));
    for (const b of filters.children) {
      b.setAttribute('aria-pressed', b.dataset.cat === section);
      b.querySelector('span').textContent = results.filter(x=>matches(x,b.dataset.cat)).length;
    }
    for (const b of $('nav').children) b.setAttribute('aria-pressed', b.dataset.view === view);
    const rows = results.filter(x => matches(x,section));
    library.className = rows.length ? view : 'empty';
    $('#count').textContent = 'Знайдено ' + rows.length;
    if (rows.length) {
      library.innerHTML = rows.map(card).join('');

      return;
    }
    library.innerHTML = (section === 'favorites' && !favorites.size ?
      '<h2>В обраному поки нічого немає</h2><p>Натисни зірочку біля назви, щоб зберегти її тут.</p>' :
      '<h2>Збігів немає</h2><p>Спробуй інше слово або зміни розділ.</p>')+
      '<button data-reset>Показати всі</button>';
  }
  $('nav').onclick = e => {
    const b = e.target.closest('[data-view]');
    if (b) { view = b.dataset.view; write(key+'-view',view); render(); }
  };
  filters.onclick = e => {
    const b = e.target.closest('[data-cat]');
    if (b) { section = b.dataset.cat; render(); }
  };
  library.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;

    if (b.hasAttribute('data-reset')) { search.value=''; section=''; render(); search.focus(); return; }
    const id = b.dataset.id;
    if (!id) return;
    const index = Array.from(library.querySelectorAll('.fav')).indexOf(b);
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    write(key+'-stars', JSON.stringify([...favorites]));
    render();
    const stars = library.querySelectorAll('.fav');
    (stars[Math.min(index,stars.length-1)] || $('[data-reset]'))?.focus({preventScroll:true});
  };
  search.oninput = render;
  search.onkeydown = e => {
    if (e.key === 'Escape' && search.value) { e.preventDefault(); search.value = ''; render(); }
    if (e.key === 'Enter' && !e.isComposing) library.querySelector('a')?.click();
  };
  document.addEventListener('keydown',e=>{
    if (e.key==='/' && !$('dialog[open]') && e.target!==search && !e.ctrlKey && !e.metaKey) {
      e.preventDefault(); search.focus();
    }
  });
  window.addEventListener('storage',e=>{
    if (!e.key || e.key === 'edvault-theme') syncTheme();
    if (!e.key || e.key === key+'-stars') { favorites=loadStars(); render(); }

  });
  window.addEventListener('pageshow',e=>{
    if (e.persisted) { favorites=loadStars(); syncTheme(); render(); }
  });
  render();
})();
