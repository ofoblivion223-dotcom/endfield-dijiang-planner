/* Local Chrome test. Serve repo root; set BASE_URL, QA_OUTPUT, CHROMIUM_EXECUTABLE. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=(process.env.BASE_URL||'http://127.0.0.1:8000/').replace(/\/?$/,'/'),out=path.resolve(process.env.QA_OUTPUT||'qa-issue6');
fs.mkdirSync(out,{recursive:true});
const logs=[],noManager=s=>assert.doesNotMatch(s,/管理人|Endministrator/i);
const oldState={selected:{Endministrator:4,Perlica:2,Ember:3,'custom-alias':4,'custom-real':1},customOperators:[{id:'custom-alias',name:'Endministrator',rarity:6,skills:[]},{id:'custom-real',name:'試験用オペレーター',rarity:5,skills:[]}],origin:18,defaultStage:3};
const validSelected={Perlica:2,Ember:3,'custom-real':1};
async function validateWorkerPage(p){
 const data=await p.evaluate(()=>({req:lastParams.operators,rooms:lastResult.rooms,unused:lastResult.unused,allResultText:document.getElementById('result').textContent}));
 assert.equal(data.req.length,35);
 assert.ok(data.req.every(o=>o.stage===4));
 noManager(JSON.stringify(data.req));noManager(JSON.stringify(data.rooms));noManager(JSON.stringify(data.unused));noManager(data.allResultText);
 assert.equal(data.rooms.length,5);
 const items=data.rooms.flatMap(r=>[...r.teamA,...r.teamB]);
 assert.equal(new Set(items.map(o=>o.id)).size,items.length);
 assert.ok(items.some(o=>o.freeSlot),'expected free slots to be covered');
 return {free:items.filter(o=>o.freeSlot).length,unused:data.unused.length};
}
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
 for(const width of [1280,390])for(const theme of ['light','dark']){
  const label=width+'-'+theme,ctx=await browser.newContext({viewport:{width,height:900},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],bad=[];
  p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});
  await p.goto(base+'dijiang/');
  if(await p.evaluate(()=>document.documentElement.dataset.theme)!==theme)await p.click('#themeToggle');
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
  assert.equal(await p.locator('#ownedSummary').innerText(),'35人');assert.equal(await p.locator('#count').innerText(),'35 / 35');
  assert.equal(await p.locator('#roster .op').count(),35);assert.equal(await p.locator('#roster input:checked').count(),35);
  assert.ok(await p.locator('#roster select').evaluateAll(els=>els.every(e=>e.value==='4')));
  assert.equal(await p.locator('#op-Endministrator').count(),0);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  await p.locator('#rosterGroup').scrollIntoViewIfNeeded();
  await p.locator('#rosterGroup').screenshot({path:out+'/issue6-roster-'+label+'.png'});
  await p.locator('#rosterPanel > summary').click();await p.fill('#search','管理人');
  assert.equal(await p.locator('#roster .op:visible').count(),0);
  assert.equal(await p.locator('#filterEmpty').isVisible(),true);
  await p.locator('#rosterGroup').screenshot({path:out+'/issue6-manager-search-'+label+'.png'});
  await p.click('#resetFilters');await p.locator('#rosterPanel > summary').click();
  // Actual older saved roster includes a manager entry, a custom alias and an unrelated custom operator.
  await p.evaluate(state=>localStorage.setItem('azuki_dijiang_v17_1',JSON.stringify(state)),oldState);
  await p.reload();
  assert.equal(await p.locator('#ownedSummary').innerText(),'3人');assert.equal(await p.locator('#count').innerText(),'3 / 36');
  const restored=await p.evaluate(()=>JSON.parse(localStorage.getItem('azuki_dijiang_v17_1')));
  assert.deepEqual(restored.selected,validSelected);assert.equal(restored.customOperators.length,1);
  assert.deepEqual(restored.customOperators[0],{...oldState.customOperators[1],custom:true});
  assert.equal(restored.origin,18);assert.equal(restored.defaultStage,3);
  // Try both exact name aliases via actual editor; neither may be registered.
  await p.locator('#rosterPanel > summary').click();await p.locator('#customPanel > summary').click();
  await p.click('#customNew');
  for(const name of ['管理人','Endministrator']){
   await p.fill('#customName',name);await p.click('#customSave');
   assert.match(await p.locator('#customError').innerText(),/配置できない/);
  }
  await p.click('#customCancel');
  await p.locator('#rosterPanel > summary').click();
  // Normal calculation from old roster must also be legal.
  await p.click('#run');await p.waitForSelector('#resultTitle',{timeout:90000});
  const owned=await p.evaluate(()=>({req:lastParams.operators,result:lastResult}));
  assert.deepEqual(Object.fromEntries(owned.req.map(o=>[o.id,o.stage])),validSelected);noManager(JSON.stringify(owned));
  // One-click example is isolated: it uses all eligible standard operators only.
  const before=await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1'));
  const start=Date.now();await p.click('#runExample');
  await p.waitForFunction(()=>document.getElementById('resultTitle')?.textContent==='使用例：おすすめシフト',null,{timeout:90000});
  const elapsed=Date.now()-start;
  const detail=await validateWorkerPage(p);
  assert.equal(await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1')),before);
  // Expand all relevant proof details, then ensure actual clipboard and downloaded CSV are clean.
  const disclosure=p.locator('.exportDisclosure > summary');await disclosure.click();
  await p.click('#copyResult');
  await p.waitForFunction(()=>document.getElementById('copyResult')?.textContent==='コピー済み');
  const copied=await p.evaluate(()=>navigator.clipboard.readText());assert.match(copied,/帝江号 推奨シフト/);noManager(copied);
  const event=p.waitForEvent('download');await p.click('#saveResult');const dl=await event;
  const file=await dl.path(),csv=fs.readFileSync(file,'utf8');
  assert.equal(csv.charCodeAt(0),0xfeff);assert.match(csv,/配置人数/);noManager(csv);
  // Save representative images with free-candidate details open (and result shown fully).
  await p.locator('.freeCandidates').evaluateAll(els=>els.forEach(e=>e.open=true));
  await p.locator('.unusedDetails').evaluateAll(els=>els.forEach(e=>e.open=true));
  await p.locator('#result').evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
  await p.screenshot({path:out+'/issue6-result-'+label+'.png'});
  await p.locator('#result').screenshot({path:out+'/issue6-result-full-'+label+'.png'});
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  if(process.env.AXE_PATH){
   await p.addScriptTag({path:process.env.AXE_PATH});
   const ax=await p.evaluate(async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
   assert.equal(ax.violations.length,0,JSON.stringify(ax.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));
  }
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  const rec={label,elapsedMs:elapsed,defaultCount:35,oldSavedCount:3,actualCsvDownload:true,actualClipboard:true,examplePreservesSettings:true,freeSlots:detail.free,unused:detail.unused,noPageOverflow:true,noErrors:true,axe:!!process.env.AXE_PATH};
  logs.push(rec);console.log('PASS',JSON.stringify(rec));await ctx.close();
 }
 }finally{await browser.close()}
 fs.writeFileSync(out+'/issue6-browser.json',JSON.stringify(logs,null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
