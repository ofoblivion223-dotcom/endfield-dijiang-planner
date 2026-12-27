/* Run against a local preview; never deploy. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base=(process.env.BASE_URL||'http://127.0.0.1:8101/').replace(/\/?$/,'/'), out=path.resolve(process.env.QA_OUTPUT||'qa-shift-boundaries');fs.mkdirSync(out,{recursive:true});
const results=[];
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});try{
 for(const width of [1280,390,320])for(const theme of ['light','dark']){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
 await ctx.addInitScript(mode=>localStorage.setItem('endfield_tools_theme_v1',mode),theme);
 const p=await ctx.newPage(),errors=[],http=[];p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))http.push(r.url()+' '+r.status())});
 await p.goto(base+'dijiang/');await p.locator('#runExample').waitFor();
 const stored=await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1'));
 await p.locator('#runExample').click();await p.waitForFunction(()=>document.getElementById('resultTitle')?.textContent==='使用例：おすすめシフト',{timeout:90000});
 const model=await p.evaluate(()=>({rooms:lastResult.rooms.map(r=>({id:r.id,shifts:DijiangShiftView.shifts(r,lastParams.origin).map(({label,hours,gameStart})=>({label,hours,gameStart}))})),operatorCount:lastParams.operators.length}));assert.equal(model.operatorCount,35);assert.equal(model.rooms.length,5);
 const result=p.locator('#result');assert.doesNotMatch(await result.innerText(),/日本時間|日本 [0-9]|UTC\+8|ゲーム内での設定方法|配属スキル・体力の詳細|普段の入力・所持キャラ登録は変更していません/);
 assert.equal(await result.locator('.shiftLocalTime,.shiftTeam .shiftTime,.gameGuide,.shiftGuide,.shiftTeam .shiftDetails').count(),0);
 const actual=await p.evaluate(()=>Array.from(document.querySelectorAll('#result .room')).map(r=>({id:r.id.replace('room-',''),marks:[...r.querySelectorAll('.shiftBoundary')].map(m=>({time:m.textContent,percent:parseFloat(m.style.left)})),metas:[...r.querySelectorAll('.shiftTeam')].map(t=>({hours:t.querySelector('.shiftHours').textContent,order:Boolean(t.querySelector('.shiftSlots').compareDocumentPosition(t.querySelector('.shiftTeamMeta'))&Node.DOCUMENT_POSITION_FOLLOWING)}))})));
 for(const r of model.rooms){const a=actual.find(x=>x.id===r.id);assert.deepEqual(a.marks.map(m=>m.time),r.shifts.map(x=>String(x.gameStart).padStart(2,'0')+':00').sort());for(const s of r.shifts){const m=a.marks.find(m=>m.time===String(s.gameStart).padStart(2,'0')+':00');assert(Math.abs(m.percent-100*s.gameStart/24)<.001)}assert(a.metas.every(m=>m.order));assert.deepEqual(a.metas.map(m=>m.hours),r.shifts.map(s=>s.hours+'時間'));}
 const geometry=await p.evaluate(()=>{
  const example=document.querySelector('#result .room'),w=example.getBoundingClientRect().width;
  const host=document.createElement('div');host.className='room';host.style.cssText=`position:absolute;left:0;top:-10000px;visibility:hidden;box-sizing:border-box;width:${w}px`;document.body.append(host);
  let n=0;const failures=[];const fail=(origin,t,msg)=>failures.push({origin,t,msg});
  for(let origin=0;origin<24;origin++)for(let t=3;t<=21;t++){
    const room={id:'mfg1',t,teamA:[{freeSlot:false}],teamB:[{freeSlot:true}],a:{speed:4},b:{speed:1}};
    const shifts=DijiangShiftView.shifts(room,origin),source=DijiangShiftView.boundaryMarkers(shifts);host.replaceChildren(makeShiftBar(shifts));
    const bar=host.querySelector('.shiftTrack').getBoundingClientRect(),lane=host.querySelector('.shiftBoundaryLane').getBoundingClientRect(),marks=[...host.querySelectorAll('.shiftBoundary')];
    const rects=marks.map(m=>m.firstElementChild.getBoundingClientRect());const scale=host.querySelector('.shiftScale').getBoundingClientRect();
    if(scale.bottom>bar.top+1||lane.top<bar.bottom-1||rects.some(r=>r.top<bar.bottom))fail(origin,t,'reference scale or boundary label vertical order');
    for(let i=0;i<marks.length;i++){
      const marker=marks[i].getBoundingClientRect();const expectedX=bar.left+1+(bar.width-2)*source[i].hour/24;
      if(Math.abs(marker.left-expectedX)>1)fail(origin,t,'incorrect boundary position');
      if(rects[i].left<lane.left-1||rects[i].right>lane.right+1)fail(origin,t,'clipped boundary label');
    }
    if(rects[0].left<rects[1].right&&rects[1].left<rects[0].right&&rects[0].top<rects[1].bottom&&rects[1].top<rects[0].bottom)fail(origin,t,'overlapping boundary labels');
    n++;
  }host.remove();return {n,failures};
 });assert.equal(geometry.n,456);assert.deepEqual(geometry.failures,[]);
 const before=stored;assert.equal(await p.evaluate(()=>localStorage.getItem('azuki_dijiang_v17_1')),before);
 await p.locator('#resultTitle').scrollIntoViewIfNeeded();await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:path.join(out,`result-${width}-${theme}.png`)});await result.screenshot({path:path.join(out,`full-result-${width}-${theme}.png`)});
 await p.locator('.exportDisclosure>summary').click();await p.locator('#copyResult').click();await p.waitForFunction(()=>document.getElementById('copyResult')?.innerText==='コピー済み');const copy=await p.evaluate(()=>navigator.clipboard.readText());assert.doesNotMatch(copy,/日本時間|UTC\+8|管理人|Endministrator/);assert.match(copy,/04:00〜17:00/);
 const pending=p.waitForEvent('download');await p.locator('#saveResult').click();const dl=await pending;const csv=fs.readFileSync(await dl.path(),'utf8');assert.match(csv,/開始\(JST\)/);assert.match(csv,/開始\(UTC\+8\)/);assert.doesNotMatch(csv,/管理人|Endministrator/);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);assert.deepEqual(errors,[]);assert.deepEqual(http,[]);
 let axe=null;if(process.env.AXE_PATH){await p.addScriptTag({path:process.env.AXE_PATH});axe=await p.evaluate(async()=>{const x=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return x.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))});assert.deepEqual(axe,[])}
 results.push({width,theme,rooms:model.rooms,synthetic456:geometry.n,noOverlap:true,clipboard:true,csvCompatible:true,oldSettingsUnchanged:true,axe});console.log('PASS',width,theme,geometry.n);fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(results,null,2));await ctx.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
