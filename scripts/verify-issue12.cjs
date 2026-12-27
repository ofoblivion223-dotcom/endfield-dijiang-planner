/* #12: Keep video directory reachable exclusively through TOP's bottom creator block.
   Run from a local static preview. BASE_URL, QA_OUTPUT, CHROMIUM_EXECUTABLE optional. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const base=(process.env.BASE_URL||'http://127.0.0.1:8078/').replace(/\/?$/,'/');
const out=path.resolve(process.env.QA_OUTPUT||'qa-issue12');
const pages=['','about','beginner','updates','privacy','terms','editorial-policy','contact',
  'gear-search','dps-compare','dps-lab','dijiang','circuit','balloon','videos'];
const catalog=JSON.parse(fs.readFileSync(path.join(root,'videos/catalog.json'),'utf8'));
const results=[];fs.mkdirSync(out,{recursive:true});
const route=key=>base+(key?key+'/':'');
const record=(name,detail={})=>{results.push({name,...detail});console.log('PASS',name,JSON.stringify(detail));
  fs.writeFileSync(path.join(out,'issue12-browser.json'),JSON.stringify(results,null,2));};
const target=u=>new URL(u).pathname.replace(/index\.html$/,'')===new URL(route('videos')).pathname;
(async()=>{
 const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
 for(const width of [1280,390])for(const theme of ['light','dark']){
  const tag=width+'-'+theme,ctx=await b.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await ctx.addInitScript(theme=>localStorage.setItem('endfield_tools_theme_v1',theme),theme);
  const p=await ctx.newPage(),errors=[],bad=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))bad.push(r.url()+' '+r.status())});
  for(const page of pages){
   const url=route(page);const r=await p.goto(url);assert(r.ok(),page+' HTTP '+r.status());
   await p.waitForLoadState('domcontentloaded');
   assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
   // All anchors, even within closed navigation/details, count as potential navigation.
   const a=await p.locator('a[href]').evaluateAll(es=>es.map(x=>({href:x.href,
     rail:!!x.closest('.portalRail .railCreator'),class:x.className,header:!!x.closest('header'),
     guide:!!x.closest('#tool-guide'),footer:!!x.closest('footer')})));
   const v=a.filter(x=>target(x.href));
   assert.equal(v.length,page===''?1:0,page+' video links '+JSON.stringify(v));
   if(page===''){
    assert(v[0].rail&&v[0].class==='railVideoLink'&&!v[0].header&&!v[0].footer);
    assert.equal(await p.locator('.railCreator img').count(),1);
    // Creator route remains a functional, visible link on both layouts.
    if(width===1280){
     const coords=await p.evaluate(()=>({rail:document.querySelector('.portalRail').getBoundingClientRect().toJSON(),
       block:document.querySelector('.railCreator').getBoundingClientRect().toJSON()}));
     assert(coords.block.left>=coords.rail.left&&coords.block.right<=coords.rail.right);
     assert(coords.block.bottom>=coords.rail.bottom-24,'creator remains at rail bottom');
    }
    await p.screenshot({path:path.join(out,'top-full-'+tag+'.png'),fullPage:true});
    await p.locator('.railVideoLink').scrollIntoViewIfNeeded();
    await p.screenshot({path:path.join(out,'top-creator-'+tag+'.png')});
    await p.locator('.railVideoLink').click();
    assert.equal(p.url(),route('videos'));
    await p.locator('#videoGrid .videoCard').first().waitFor();
    assert.equal(await p.locator('#videoGrid .videoCard').count(),catalog.videos.length);
    assert.equal(await p.locator('.videoChannel').count(),1);
   }else{
    assert.equal(await p.locator('.railCreator').count(),0,page+' redundant creator block');
   }
   // No promotional YouTube links outside TOP or the actual directory (informational text can remain).
   if(page!==''&&page!=='videos')assert.equal(a.filter(x=>/https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//.test(x.href)).length,0,page+' direct video promo');
   if(page!=='')await p.screenshot({path:path.join(out,(page||'top')+'-initial-'+tag+'.png')});
   if(page==='videos'){
    assert.equal(await p.locator('#videoGrid .videoCard').count(),catalog.videos.length);
    assert.equal(await p.locator('.videoToolLinks li').count(),6);
    assert.equal(await p.locator('.videoChannel').count(),1);
   }
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width,page+' horizontal overflow');
   record(tag+' '+(page||'TOP'),{videoLinks:v.length,routeExists:true});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  await ctx.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
