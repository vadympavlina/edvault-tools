import { startServer, launch, newPage, step } from './_harness.mjs';
import assert from 'node:assert/strict';
const browser = await launch(), server = await startServer(), errors = [];
const count = 13;
try {
  for (const width of [1366,390,320,360,430,768,844]) {
    const touch = width < 1000;
    const height = width===1366 ? 910 : width===844 ? 390 : width===320 ? 640 : 844;
    const ctx = await browser.newContext({ viewport:{width,height}, hasTouch:touch, isMobile:touch, colorScheme:width===320?'dark':'light' });
    const p = await newPage(ctx,errors);
    p.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    p.setDefaultTimeout(3300);
    const press = async selector => {
      const el = p.locator(selector).first();
      if(touch)await el.tap();else await el.click();
    };
    const shot = async name => {
      if(!process.env.CATALOG_SHOTS)return;
      await p.waitForTimeout(200);
      await p.screenshot({path:process.env.CATALOG_SHOTS+'/tools-'+name+'-'+width+'.png',clip:{x:0,y:0,width,height},animations:'disabled'});
    };
    await p.goto(server.url+'/catalog');
    await step(width+' · картки, обране, фільтри та тема',async()=>{
      await p.waitForSelector('article');
      assert.equal(await p.locator('article').count(),count);
      assert.ok(await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth)));
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
      await shot('cards');
      await press('.fav');
      await press('[data-cat=favorites]');
      assert.equal(await p.locator('article').count(),1);
      await press('[data-view=list]');
      await press('#theme');
      await p.reload();
      await p.waitForSelector('.list article');
      assert.equal(await p.getAttribute('html','data-theme'),width===320?'light':'dark');
      assert.equal(await p.locator('.fav[aria-pressed=true]').count(),1);
      await shot('list');
      await p.fill('[data-q]','zzzzzzzz');
      assert.equal(await p.locator('article').count(),0);
      await press('[data-reset]');
      await press('[data-view=grid]');
      await press('#theme');
      assert.equal(await p.locator('article').count(),count);
    });
    await step(width+' · пошук та переходи',async()=>{
      if(touch)await press('#browse');
      await press('[data-cat=lesson]');
      assert.equal(await p.locator('article').count(),4);
      await p.fill('[data-q]','карта думок');
      assert.equal(await p.locator('article a').getAttribute('href'),'mindmap');
      await p.press('[data-q]','Escape');
      if(touch)await press('#browse');
      await press('[data-cat=media]');
      assert.equal(await p.locator('a[href="https://videocut.edvault.online/"]').count(),1);
    });
    if (touch) await step(width+' · мобільна навігація і пошук',async()=>{
      await p.goto(server.url+'/catalog');
      await p.waitForSelector('article');
      await p.evaluate(()=>document.fonts.ready);
      await press('[data-view=grid]');
      await p.fill('[data-q]','немає такого');
      await press('#clear');
      assert.equal(await p.inputValue('[data-q]'),'');
      assert.ok(await p.locator('[data-q]').evaluate(el=>el===document.activeElement));
      assert.equal(await p.locator('article').count(),count);
      await p.locator('[data-q]').blur();
      assert.ok(await p.locator('nav button,.fav,.filters button:visible,#theme').evaluateAll(nodes=>
        nodes.every(n=>n.offsetHeight>=44 && n.offsetWidth>=44)));
      for (const mode of ['list','grid']) {
        await press('[data-view='+mode+']');
        assert.ok(await p.locator('article,article a,article b,.filters button:visible,body').evaluateAll(nodes=>
          nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
      }
      await press('#browse');
      await p.keyboard.press('Escape');
      await p.waitForSelector('#sections',{state:'hidden'});
      await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      await p.waitForSelector('.pinned #find');
      await press('#find');
      assert.ok(await p.locator('[data-q]').evaluate(el=>el===document.activeElement && el.getBoundingClientRect().top>=0));
      await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));
      await p.waitForSelector('.pinned #find');
      await press('#browse');
      await press('.options button');
      await p.waitForSelector('#sections',{state:'hidden'});
      assert.ok(await p.locator('article').first().evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.filters').getBoundingClientRect().bottom-1));
      await press('#browse');
      assert.equal(await p.locator('.options [aria-pressed=true]').count(),1);
      await press('#close');
      await press('[data-cat=""]');
      assert.equal(await p.locator('article').count(),count);
    });
    await ctx.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); server.close(); }
