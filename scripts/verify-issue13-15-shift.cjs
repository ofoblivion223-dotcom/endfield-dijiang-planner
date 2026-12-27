/* Browser QA of Issue 13 and the shift half of Issue 15.
   Serve repository root locally, never deploy. Set BASE_URL, QA_OUTPUT,
   CHROMIUM_EXECUTABLE and optional AXE_PATH. */
const {chromium}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), hash=require('node:crypto');
const base=(process.env.BASE_URL||'http://127.0.0.1:8113/').replace(/\/?$/,'/'),out=path.resolve(process.env.QA_OUTPUT||'qa-issue13-15-shift');
fs.mkdirSync(out,{recursive:true});
const results=[];
const checkOverflow=async(p,width)=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
const snapshot=async(p,file)=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(out,file)});};
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});
 try{
 for(const [width,theme] of [[1280,'light'],[1280,'dark'],[390,'light'],[390,'dark'],[320,'light'],[768,'light'],[1024,'light']]){
  const label=width+'-'+theme, ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
  await ctx.addInitScript(mode=>localStorage.setItem('endfield_tools_theme_v1',mode),theme);
  const p=await ctx.newPage(),errors=[],bad=[];p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))bad.push(r.status()+' '+r.url())});
  await p.goto(base+'dijiang/');await p.locator('#run').waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
  assert.equal(await p.locator('#goalChoices button').count(),6);assert.equal(await p.locator('#goalChoices button[data-goal="reception"]').count(),0);
  const frequency=await p.locator('.loginChoices label').allTextContents();
  assert.match(frequency[0],/手間が少ない.+待ち時間/);assert.match(frequency[1],/待ち時間を減らしやすい.+12時間おき/);assert.match(frequency[2],/回収待ちなし.+こまめな回収/);
  assert.ok(await p.locator('.loginChoices label').evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
  assert.equal(await p.locator('#ownedSummary').textContent(),'35人');
  await checkOverflow(p,width);
  {const run=await p.locator('#run').boundingBox();assert.ok(run.y>=0&&run.y+run.height<=900,'main action offscreen');}
  await snapshot(p,'initial-'+label+'.png');
  const methods=await p.locator('#methods>details').evaluateAll(els=>els.map(e=>{const s=e.querySelector('summary'),c=getComputedStyle(e),sc=getComputedStyle(s);return {border:c.border,padding:c.padding,margin:c.margin,lineHeight:sc.lineHeight,fontSize:sc.fontSize,summaryHeight:s.getBoundingClientRect().height,background:c.backgroundColor};}));
  assert.equal(methods.length,4);assert.ok(methods.every(m=>JSON.stringify(m)===JSON.stringify(methods[0])),'accordion presentation differs');
  assert.ok(methods[0].summaryHeight>=44);await p.locator('#methods').screenshot({path:path.join(out,'methods-'+label+'.png')});
  // Explicitly exercise all three radio controls, including timing labels.
  for(const [mode,expect] of [[2,/・/],[0,/随時回収/],[1,/毎日/]]){
   await p.locator('#login'+mode).check();assert.match(await p.locator('#loginHelp').textContent(),expect);
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('azuki_dijiang_v17_1')).practical.login),mode);
  }
  // Run a fresh example before the legacy restoration probe.
  const freshBefore=await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1'));
  await p.locator('#runExample').click();await p.waitForFunction(()=>document.getElementById('resultTitle')?.textContent==='使用例：おすすめシフト',null,{timeout:90000});
  assert.equal(await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1')),freshBefore);
  const model=await p.evaluate(()=>({rooms:lastResult.rooms,operatorCount:lastParams.operators.length}));
  assert.equal(model.operatorCount,35);assert.equal(model.rooms.length,5);
  const resultHash=hash.createHash('sha256').update(JSON.stringify(model)).digest('hex');
  const layout=await p.evaluate(()=>{
   const a=document.querySelector('.queryPanel').getBoundingClientRect(),b=document.querySelector('#result').getBoundingClientRect(),f=document.querySelector('#loginPanel').getBoundingClientRect(),g=document.querySelector('#goalPanel').getBoundingClientRect(),t=[...document.querySelector('#result .teams').children].map(e=>e.getBoundingClientRect());
   return {sideBySide:Math.abs(a.top-b.top)<2&&a.right<=b.left,vertical:b.top>=a.bottom,simultaneousPanels:Math.abs(f.top-g.top)<2&&f.right<=g.left,teamSideBySide:Math.abs(t[0].top-t[1].top)<2&&t[0].right<=t[1].left};
  });
  if(width>=1025){assert.equal(layout.sideBySide,true);assert.equal(layout.teamSideBySide,true)}
  else if(width>=600){assert.equal(layout.vertical,true);assert.equal(layout.simultaneousPanels,true)}
  else {assert.equal(layout.vertical,true);assert.equal(layout.simultaneousPanels,false);assert.equal(layout.teamSideBySide,false)}
  assert.equal(await p.locator('.resultPlaceholder').isVisible(),false);
  const result=p.locator('#result');
  assert.doesNotMatch(await result.innerText(),/管理人|Endministrator|日本時間|UTC\+8|配属スキル・体力の詳細/);
  const geometry=await p.evaluate(()=>Array.from(document.querySelectorAll('#result .shiftBar')).every(s=>{const bar=s.querySelector('.shiftTrack').getBoundingClientRect(),scale=s.querySelector('.shiftScale').getBoundingClientRect(),boundary=s.querySelector('.shiftBoundaryLane').getBoundingClientRect();return scale.bottom<=bar.top+1&&boundary.top>=bar.bottom-1}));
  assert.ok(geometry);
  await p.locator('#resultTitle').scrollIntoViewIfNeeded();await snapshot(p,'result-'+label+'.png');
  await result.screenshot({path:path.join(out,'full-result-'+label+'.png')});
  await p.locator('.exportDisclosure>summary').click();await p.locator('#copyResult').click();await p.waitForFunction(()=>document.getElementById('copyResult').textContent==='コピー済み');assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/帝江号 推奨シフト/);
  const event=p.waitForEvent('download');await p.locator('#saveResult').click();const dl=await event;assert.match(fs.readFileSync(await dl.path(),'utf8'),/開始\(UTC\+8\)/);
  await checkOverflow(p,width);
  if(process.env.AXE_PATH){await p.addScriptTag({path:process.env.AXE_PATH});const axe=await p.evaluate(async()=>{const r=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}));});assert.deepEqual(axe,[]);}
  // Change a real goal and check stale exports before reloading.
  await p.locator('#goalChoices button[data-goal="exp"]').click();assert.equal(await p.locator('#staleNotice').isVisible(),true);assert.equal(await p.locator('#copyResult').isDisabled(),true);
  // Seed an actual old reception preset independently of the fresh screenshots.
  const legacy=await p.evaluate(()=>{const v=JSON.parse(localStorage.getItem('azuki_dijiang_v17_1'));v.goalMode='reception';v.rooms.find(r=>r.id==='reception').weight=4;v.practical.clues=[1,6];localStorage.setItem('azuki_dijiang_v17_1',JSON.stringify(v));return JSON.stringify(v);});
  await p.reload();
  assert.match(await p.locator('#goalPresetStatus').textContent(),/保存済みの応接室優先設定/);
  assert.equal(await p.locator('#goalChoices [aria-pressed=true]').count(),0);
  if(!(await p.locator('#facilityPanel').evaluate(e=>e.open)))await p.locator('#facilityPanel>summary').click();
  const reception=p.locator('#facility-summary-reception');await reception.click();
  assert.equal(await p.locator('#weight-reception').inputValue(),'4');assert.equal(await p.locator('#clue-1').isChecked(),true);assert.equal(await p.locator('#clue-6').isChecked(),true);
  await checkOverflow(p,width);
  assert.equal(await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1')),legacy);
  if(width===1280&&theme==='light'){
   await p.locator('#goalPanel').screenshot({path:path.join(out,'legacy-reception-goal.png')});
   await p.locator('#run').click();await p.waitForFunction(()=>document.getElementById('resultTitle')?.textContent==='おすすめシフト',null,{timeout:90000});
   const used=await p.evaluate(()=>({weight:lastParams.rooms.find(r=>r.id==='reception').weight,clues:lastParams.practical.clues}));
   assert.deepEqual(used,{weight:4,clues:[1,6]});
   assert.equal(await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1')),legacy);
  }
  await p.locator('#goalChoices button[data-goal="balance"]').click();
  const changed=await p.evaluate(()=>JSON.parse(localStorage.getItem('azuki_dijiang_v17_1')));
  assert.equal(changed.goalMode,'balance');assert.equal(changed.rooms.find(r=>r.id==='reception').weight,1);assert.deepEqual(changed.practical.clues,[1,6]);
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  const row={label,layout,resultHash,frequencyOptions:3,goalChoices:6,accordionStylesEqual:true,legacyReceptionRetained:true,examplePreservesSettings:true,clipboard:true,csv:true,axe:!!process.env.AXE_PATH,pageOverflow:false};
  results.push(row);console.log('PASS',JSON.stringify(row));fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(results,null,2));await ctx.close();
 }
 assert.equal(new Set(results.map(r=>r.resultHash)).size,1,'example differed across widths/themes');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
