/* Tag-only H1 repair: verify rendered dimensions and unchanged app entry at both widths/themes. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const old=process.env.BASELINE_URL||'http://127.0.0.1:8172/',current=process.env.BASE_URL||'http://127.0.0.1:8173/';
const out=path.resolve(process.env.QA_OUTPUT||'qa-seo-lab-layout');fs.mkdirSync(out,{recursive:true});
(async()=>{let b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});try{
 const results=[];
 for(const w of [1280,390])for(const theme of ['light','dark']){
 const sides=[];
 for(const [base,label] of [[old,'before'],[current,'after']]){
  const c=await b.newContext({viewport:{width:w,height:900},reducedMotion:'reduce'});
  await c.addInitScript(t=>localStorage.setItem('endfield_tools_theme_v1',t),theme);
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('dps-lab/',base).href);await p.waitForFunction(()=>document.getElementById('root')?.innerText.length>100&&!document.getElementById('root')?.innerText.includes('読み込み中…'));
  await p.evaluate(()=>document.fonts.ready);
  const snap=await p.evaluate(()=>{let title=document.querySelector('.site__name'),b=title.getBoundingClientRect(),s=getComputedStyle(title);return {tag:title.tagName,name:title.textContent,rect:[b.x,b.y,b.width,b.height],font:s.fontSize,weight:s.fontWeight,lineHeight:s.lineHeight,scroll:document.documentElement.scrollWidth,body:document.querySelector('#root').innerText,theme:document.documentElement.dataset.theme}});
  assert.deepEqual(errors,[]);assert.equal(snap.theme,theme);assert.equal(snap.scroll,w);
  await p.screenshot({path:path.join(out,label+'-'+w+'-'+theme+'.png')});sides.push(snap);await c.close();
 }
 const [a,z]=sides;assert.equal(a.tag,'SPAN');assert.equal(z.tag,'H1');
 delete a.tag;delete z.tag;assert.deepEqual(a,z,theme+' '+w+' UI changed');
 results.push({width:w,theme,tag:'SPAN→H1',dimensions:z.rect,font:z.font,contentUnchanged:true});console.log('PASS',w,theme,'heading tag only',z.rect);
 }
 fs.writeFileSync(path.join(out,'layout.json'),JSON.stringify(results,null,2));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
