/* Browser acceptance checks for P1 #7–9, revised by #12 (TOP-only video navigation). Run against local static preview only. */
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.BASE_URL||'http://127.0.0.1:8077/').replace(/\/?$/,'/');
const out=path.resolve(process.env.QA_OUTPUT||'qa-p1');
const exe=process.env.CHROMIUM_EXECUTABLE, axe=process.env.AXE_JS;
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../videos/catalog.json'),'utf8'));
const tools=['gear-search','dps-compare','dijiang','balloon','circuit','dps-lab'];
const links=new Set(),results=[],axeresults=[];
fs.mkdirSync(out,{recursive:true});
function record(name,detail={}){results.push({name,...detail});console.log('PASS',name,JSON.stringify(detail));fs.writeFileSync(path.join(out,'p1-browser.json'),JSON.stringify(results,null,2));}
async function layout(p,w,label){
 const size=await p.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert(size.scroll<=size.w+1,label+'横はみ出し '+JSON.stringify(size));assert.equal(size.w,w);
}
async function scan(p,label){
 if(!axe)return;
 await p.addScriptTag({path:axe});
 const data=await p.evaluate(async()=>{const r=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}));});
 axeresults.push({label,violations:data});fs.writeFileSync(path.join(out,'axe.json'),JSON.stringify(axeresults,null,2));
 console.log('AXE',label,data.map(v=>v.id).join(',')||'none');
}
async function screenshot(p,file){await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(out,file+'.png'),fullPage:false});}
async function gather(p){for(const u of await p.locator('a[href]').evaluateAll(a=>a.map(x=>x.href)))if(u.startsWith(base)&&!u.includes('#'))links.add(u);}
async function ready(p,key){
 if(key==='gear-search')await p.locator('#p-example').waitFor({state:'visible',timeout:30000});
 if(key==='dps-compare')await p.locator('#workspace').waitFor({state:'visible',timeout:30000});
 if(key==='dps-lab')await p.waitForFunction(()=>{const r=document.getElementById('root');return r&&r.innerText.length>100&&!r.innerText.includes('読み込み中…')},{timeout:30000});
}
async function example(p,key,tag){
 const before=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 if(key==='gear-search'){
  await p.locator('#p-example').click();
  await p.locator('#p-result .p-card').first().waitFor({state:'visible',timeout:90000});
  assert.match(await p.locator('#p-result .p-result-heading').innerText(),/ミンホ/);
  assert.match(await p.locator('#p-result .p-result-heading').innerText(),/問月/);
  await p.locator('#p-result .p-result-heading').scrollIntoViewIfNeeded();
 }else if(key==='dps-compare'){
  await p.locator('#tryExample').click();
  await p.waitForFunction(()=>document.querySelector('#hitRows')?.innerText.includes('+5.44%'),{timeout:15000});
  assert.equal(await p.locator('#targetName').textContent(),'ミンホ');
  await p.locator('#resultPanel').scrollIntoViewIfNeeded();
 }else if(key==='dijiang'){
  await p.locator('#runExample').click();
  await p.waitForSelector('#resultTitle',{timeout:90000});
  assert.equal(await p.locator('#resultTitle').innerText(),'使用例：おすすめシフト');
  assert.equal(await p.locator('.shiftTrack').count(),5);
  await p.locator('#resultTitle').scrollIntoViewIfNeeded();
 }else if(key==='balloon'||key==='circuit'){
  await p.locator('#tryExample').click();
  await p.waitForFunction(()=>document.getElementById('answer')&&!document.getElementById('answer').hidden&&document.getElementById('answerStatus').innerText.includes('表示例：'),{timeout:20000});
  assert.match(await p.locator('#answerStatus').innerText(),/表示例/);
  await p.locator('#answer').scrollIntoViewIfNeeded();
 }else{
  const text=await p.locator('#root').innerText();assert(text.includes('行動表・PT DPS')&&text.includes('キャラクター'));
  await p.evaluate(()=>scrollTo(0,0));
  await screenshot(p,'lab-loaded-'+tag);
  return '詳細DPSには1クリックの使用例がないためアプリの表示まで確認';
 }
 await p.waitForTimeout(350);
 await screenshot(p,key+'-example-'+tag);
 // Existing example controller protects saved inputs. Read only the original keys;
 // new initial storage creation is allowed for legacy applications, no example may alter prior settings.
 assert.equal(await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),before,key+' example localStorage changed');
 return '実際の使用例で計算結果を確認・保存内容不変';
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(exe?{executablePath:exe}:{}),args:['--no-sandbox']});
 try{
 for(const width of [1280,390])for(const mode of ['light','dark']){
  const tag=width+'-'+mode;const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  await ctx.addInitScript(theme=>{localStorage.setItem('endfield_tools_theme_v1',theme)},mode);
  const p=await ctx.newPage();const errors=[],http=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))http.push(r.url()+' '+r.status())});
  await p.goto(base);await layout(p,width,'TOP');assert.equal(await p.locator('.portalToolGrid>a').count(),6);
  assert.equal(await p.locator('main iframe,main video,.homeVideoPreview,.videoCard').count(),0);
  assert.equal(await p.locator('.railCreator .railChannel img').count(),1);
  assert.equal(await p.locator('.railCreator .railVideoLink').getAttribute('href'),'videos/');
  assert.equal(await p.locator('.portalRail h2').filter({hasText:'サイト案内'}).count(),0);
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),mode);
  await screenshot(p,'top-'+tag);await scan(p,'TOP '+tag);await gather(p);
  await p.locator('.portalStartLink').click();assert.equal(p.url(),base+'beginner/');
  await layout(p,width,'beginner');assert.equal(await p.locator('.beginnerChoices>a').count(),6);
  for(const name of tools)assert.equal(await p.locator('.beginnerChoices>a[href="../'+name+'/"]').count(),1);
  await screenshot(p,'beginner-'+tag);await scan(p,'guide '+tag);await gather(p);
  assert.equal(await p.locator('a[href*="../videos/"]').count(),0);
  await p.locator('.infoBreadcrumb a').click();assert.equal(p.url(),base);
  await p.locator('.railCreator .railVideoLink').click();assert.equal(p.url(),base+'videos/');
  assert.equal(await p.locator('#videoGrid .videoCard').count(),catalog.videos.length);
  await p.locator('#videoCategories button').filter({hasText:'育成・装備'}).click();
  assert.equal(await p.locator('#videoGrid .videoCard').count(),catalog.videos.filter(v=>v.categories.includes('growth')).length);
  assert((await p.locator('#videoCategories button[aria-pressed=true]').innerText()).includes('育成・装備'));
  const shown=await p.locator('#videoGrid .videoCard').evaluateAll(a=>a.map(e=>new URL(e.href).searchParams.get('v')));
  assert(shown.every(id=>catalog.videos.some(v=>v.id===id&&v.categories.includes('growth'))));
  await p.goto(base+'videos/?category=growth');
  assert.equal(await p.locator('#videoGrid .videoCard').count(),catalog.videos.filter(v=>v.categories.includes('growth')).length);
  assert((await p.locator('#videoCategories button[aria-pressed=true]').innerText()).includes('育成・装備'));
  await p.locator('.videoToolLinks summary').click();assert.equal(await p.locator('.videoToolLinks li').count(),6);
  await layout(p,width,'videos');await screenshot(p,'video-links-'+tag);await scan(p,'videos '+tag);await gather(p);
  record(tag+' TOP→初心者・復帰ガイド／TOP左下→動画一覧→育成動画／公開URL表示');
  for(const key of tools){
   await p.goto(base+key+'/');await ready(p,key);await layout(p,width,key);assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),mode);
   const g=p.locator('#tool-guide');assert.equal(await g.count(),1);assert.equal(await g.evaluate(el=>el.open),false);
   await g.locator('summary').click();
   assert.equal(await g.evaluate(el=>el.open),true);assert.deepEqual(await g.locator('dt').allTextContents(),['何を計算する？','前提','結果の読み方','注意点']);
   await layout(p,width,key+' explanation');
   await g.locator('summary').scrollIntoViewIfNeeded();await screenshot(p,key+'-guide-'+tag);
   await scan(p,key+' explanation '+tag);await gather(p);
   assert.equal(await g.locator('a[href*="videos/"]').count(),0);
   const target=await g.locator('.guideLinks a').first().getAttribute('href');
   assert(target&&target!=='../videos/','根拠リンクを維持');
   await g.locator('.guideLinks a').first().click();assert.equal(p.url(),new URL(target,base+key+'/').href);
   await p.goto(base+key+'/');await ready(p,key);
   const msg=await example(p,key,tag);await layout(p,width,key+' example');
   record(tag+' '+key,{guide:true,sourceLink:target,noVideoLink:true,example:msg});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(http,[]);await ctx.close();
 }
 // All new and encountered local destination URLs resolve on the static host.
 const ctx=await browser.newContext();const bad=[];
 for(const url of links){const r=await ctx.request.get(url);if(!r.ok())bad.push(url+' '+r.status());await r.dispose();}
 assert.deepEqual(bad,[]);await ctx.close();record('ローカルリンク到達性',{count:links.size});
 fs.writeFileSync(path.join(out,'p1-links.json'),JSON.stringify([...links].sort(),null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
