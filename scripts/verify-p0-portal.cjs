const {chromium}=require('playwright'),assert=require('assert/strict'),fs=require('fs');
const base=(process.env.BASE_URL||'http://127.0.0.1:8000/').replace(/\/?$/,'/'),results=[];
const out=require('path').resolve(process.env.QA_OUTPUT||'qa-output');fs.mkdirSync(out,{recursive:true});
const pass=(label,info={})=>{console.log('PASS',label,JSON.stringify(info));results.push({label,...info})};
(async()=>{const b=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:['--no-sandbox']});try{
for(const width of [1280,390])for(const dark of [false,true]){
 const name=width+'-'+(dark?'dark':'light');const ctx=await b.newContext({viewport:{width,height:900}});const p=await ctx.newPage();const errs=[],fail=[];p.on('pageerror',e=>errs.push(String(e)));p.on('response',r=>{if(r.status()>=400)fail.push(r.url()+' '+r.status())});
 await p.goto(base);
 if(dark)await p.click('#themeToggle');
 const top=await p.evaluate(()=>[...document.querySelectorAll('[data-game-version],[data-data-version],[data-release-date]')].map(e=>e.textContent));
 assert.deepEqual(top,['Ver.1.7','1.7.2','2026/12/27']);assert.equal(await p.locator('[data-tool-count]').innerText(),'6件');
 assert.equal(await p.locator('.portalToolGrid > a').count(),6);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 assert.equal(await p.locator('.portalToolFeatured').getAttribute('href'),'gear-search/');
 assert((await p.locator('.portalTool[href="dps-lab/"]').innerText()).includes('PT全体のDPS'));
 assert.equal(await p.locator('main iframe,main video').count(),0);
 await p.screenshot({path:out+'/p0-top-'+name+'.png',fullPage:true});
 await p.locator('.portalRelease a').click();assert.equal(await p.url(),base+'updates/');
 const updates=await p.evaluate(()=>[...document.querySelectorAll('[data-game-version],[data-data-version],[data-release-date]')].map(e=>e.textContent));assert.deepEqual(updates,top);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),dark?'dark':'light');
 await p.screenshot({path:out+'/p0-updates-'+name+'.png',fullPage:true});pass(name+' TOP→更新履歴・版と日付一致・横はみ出しなし',{meta:top});
 await p.locator('.infoRelated a').first().click();await p.locator('.portalTool[href="dps-lab/"]').click();assert.equal(await p.url(),base+'dps-lab/');
 await p.waitForFunction(()=>{const r=document.getElementById('root');return r&&r.innerText.length>100&&!r.innerText.includes('読み込み中…')},{timeout:30000});assert.equal(await p.locator('#root').isVisible(),true);
 pass(name+' TOP→詳細DPSを1クリックで開きアプリ表示');
 await p.goto(base+'dijiang/');
 await p.evaluate(()=>{const id=DEPLOYABLE_ROSTER[0].id;localStorage.setItem(storageKey,JSON.stringify({selected:{[id]:2},defaultStage:3,origin:20}))});await p.reload();
 const before=await p.evaluate(()=>({saved:localStorage.getItem(storageKey),count:document.getElementById('ownedSummary').innerText,origin:document.getElementById('origin').value}));assert.equal(before.count,'1人');
 await p.click('#runExample');await p.waitForSelector('#resultTitle',{timeout:90000});
 assert.equal(await p.locator('#resultTitle').innerText(),'使用例：おすすめシフト');assert.equal(await p.locator('.shiftTrack').count(),5);
 const after=await p.evaluate(()=>({saved:localStorage.getItem(storageKey),count:document.getElementById('ownedSummary').innerText,origin:document.getElementById('origin').value}));
 assert.deepEqual(after,before);assert.equal(await p.evaluate(()=>lastParams.origin),18);assert.equal(await p.evaluate(()=>lastParams.operators.every(o=>o.stage===4)),true);assert.equal(await p.evaluate(()=>lastParams.operators.length),35);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 await p.locator('#resultTitle').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/p0-dijiang-'+name+'.png'});pass(name+' シフト使用例・実計算・保存入力非変更',{rooms:5});
 assert.equal(errs.length,0,errs.join('\n'));assert.equal(fail.length,0,fail.join('\n'));await ctx.close();
}
fs.writeFileSync(out+'/p0-root-browser.json',JSON.stringify(results,null,2));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
