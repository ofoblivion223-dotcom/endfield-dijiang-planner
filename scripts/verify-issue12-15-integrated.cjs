/* Independent old/new comparison on real browser entry points. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const src=process.env.BASELINE_URL||'http://127.0.0.1:8120/', dst=process.env.BASE_URL||'http://127.0.0.1:8121/', out=process.env.QA_OUTPUT||'/tmp/ef-12-15-evidence/integrated';
fs.mkdirSync(out,{recursive:true});
const hash=o=>crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
const snap=async(p,file)=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:out+'/'+file+'.png'})};
const storage=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
async function runShift(p,base,tag){
 await p.goto(base+'dijiang/');await p.locator('#runExample').waitFor();
 const before=await storage(p);
 await p.locator('#runExample').click();await p.locator('#resultTitle').waitFor({timeout:120000});
 assert.equal(await storage(p),before);
 const result=await p.evaluate(()=>({params:lastParams,result:lastResult,markers:[...document.querySelectorAll('.shiftTrack')].map(x=>x.textContent)}));
 assert.equal(result.params.operators.length,35);
 assert.equal(result.result.rooms.length,5);
 await snap(p,'shift-'+tag);
 return result;
}
async function runGear(p,base,tag){
 await p.goto(base+'gear-search/');await p.locator('#p-example').waitFor({timeout:30000});
 const before=await storage(p);
 await p.locator('#p-example').click();await p.locator('#p-result .p-card').first().waitFor({timeout:120000});
 const recommend=await p.evaluate(()=>({heading:document.querySelector('#p-result .p-result-heading').textContent,ids:[...document.querySelectorAll('#p-result .p-card .p-use')].map(x=>x.dataset.gear),stat:document.querySelector('#p-status').textContent}));
 await snap(p,'recommend-'+tag);
 await p.locator('#show-forward').click();await p.locator('#save-settings summary').click();await p.locator('#load-example').click();
 await p.waitForFunction(()=>!document.getElementById('load-example').disabled&&document.getElementById('operator').value==='Last Rite',{timeout:30000});
 if(!(await p.locator('#search-settings').evaluate(e=>e.open)))await p.locator('#search-settings summary').click();
 await p.selectOption('#purpose-select','ultimate');
 for(const id of ['maintain-set','maintain-charge','maintain-recovery'])await p.locator('#'+id).setChecked(false);
 await p.locator('#run-search').click();await p.locator('#results .candidate').first().waitFor({timeout:90000});
 const forward=await p.evaluate(()=>({summary:document.querySelector('#result-summary').textContent,tag:document.querySelector('#result-count').textContent,rates:[...document.querySelectorAll('#candidate-list .candidate-rate')].map(x=>x.textContent),ids:[...document.querySelectorAll('#candidate-list .candidate')].map(x=>x.dataset.id??x.dataset.key??null)}));
 await p.locator('#results .candidate').first().click();await p.locator('#preview-detail').waitFor();
 forward.preview=await p.locator('#preview-score').evaluate(e=>[...e.querySelectorAll(':scope>p')].map(x=>x.textContent).filter(t=>!t.endsWith('実戦DPSではありません。')).join('\n'));
 forward.maintenance=await p.locator('#preview-detail').evaluate(e=>[...e.querySelectorAll('p')].find(x=>x.textContent.endsWith('実戦DPSではありません。'))?.textContent);
 assert.match(forward.preview,/15\.01%/);
 await snap(p,'forward-'+tag);
 await p.locator('#show-reverse').click();await p.locator('#reverse-filter').fill('生物補助プレート');await p.locator('#reverse-run').click();await p.locator('#reverse-list .reverse-card').first().waitFor({timeout:90000});
 const reverse=await p.evaluate(()=>({summary:document.querySelector('#reverse-summary').textContent,tabs:document.querySelector('#reverse-tabs').textContent,labels:[...document.querySelectorAll('#reverse-list .reverse-card')].map(x=>x.textContent)}));
 await p.locator('#reverse-list .reverse-card').first().click();await p.locator('#reverse-preview').waitFor();
 await snap(p,'reverse-'+tag);
 assert.equal(await storage(p),before);return {recommend,forward,reverse};
}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox']});let records=[];
try{for(const [w,mode] of [[1280,'dark'],[390,'light']]){
 const sides=[];
 for(const [base,label] of [[src,'before'],[dst,'after']]){
 const ctx=await b.newContext({viewport:{width:w,height:900},reducedMotion:'reduce'});
 await ctx.addInitScript(t=>localStorage.setItem('endfield_tools_theme_v1',t),mode);let p=await ctx.newPage(),err=[],http=[];
 p.on('pageerror',e=>err.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))http.push(r.url())});
 const s=await runShift(p,base,label+'-'+w+'-'+mode);
 const g=await runGear(p,base,label+'-'+w+'-'+mode);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w);
 assert.deepEqual(err,[]);assert.deepEqual(http,[]);sides.push({s,g});await ctx.close(); }
 const [a,z]=sides;
 assert.deepEqual(a.s,z.s);
 assert.deepEqual(a.g.recommend,z.g.recommend);
 assert.deepEqual(a.g.forward,z.g.forward);
 // New gear row structure changes display words; compare rank group summaries and tabs instead of the row markup.
 assert.deepEqual(a.g.reverse.summary,z.g.reverse.summary);
 assert.deepEqual(a.g.reverse.tabs,z.g.reverse.tabs);
 assert.equal(a.g.reverse.labels.length,z.g.reverse.labels.length);
 records.push({width:w,theme:mode,exactShift:hash(a.s),exactRecommended:hash(a.g.recommend),exactCurrent:hash(a.g.forward),reverseSummary:a.g.reverse.summary,reverseRows:a.g.reverse.labels.length,noErrors:true,saveUnchanged:true});
 console.log('PASS',JSON.stringify(records.at(-1)));fs.writeFileSync(out+'/before-after.json',JSON.stringify(records,null,2));
}}
finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
