/* Actual results resized without re-running calculations; explicit save and restore. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=process.env.BASE_URL||'http://127.0.0.1:8156/',out=process.env.QA_OUTPUT||'/tmp/ef-14-evidence',exe=process.env.CHROMIUM_EXECUTABLE;
const store='endfield-tools.local-gear-search.v1';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:exe,args:['--no-sandbox']});
try{const context=await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'}),p=await context.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'gear-search/');await p.locator('#p-example').waitFor({timeout:30000});
 const initial=await p.evaluate(key=>localStorage.getItem(key),store);
 const resize=async(selector,name)=>{
  for(const width of [320,768,1024]){
   await p.setViewportSize({width,height:900});
   await p.locator(selector).scrollIntoViewIfNeeded();
   const measure=await p.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   assert(measure.scroll<=width+1,JSON.stringify(measure));
   await p.screenshot({path:path.join(out,name+'-resize-'+width+'-light.png')});console.log('PASS',name,width,measure);
  }await p.setViewportSize({width:1280,height:900});
 };
 if(!process.env.SKIP_RECOMMEND){await p.locator('#p-example').click();await p.locator('#p-result .p-card').first().waitFor({timeout:120000});await resize('#p-result .p-result-heading','recommend-result');
 await p.locator('#p-result .p-card .p-use').first().click();await p.locator('#p-comparison .gear-comparison').waitFor();await resize('#p-comparison .gear-comparison','recommend-compare');await p.locator('#p-back').click();}
 await p.locator('#show-forward').click();await p.locator('#save-settings summary').click();await p.locator('#load-example').click();
 await p.waitForFunction(()=>!document.getElementById('load-example').disabled&&document.getElementById('operator').value==='Last Rite',{timeout:30000});await p.locator('#search-settings summary').click();
 await p.selectOption('#purpose-select','ultimate');for(const id of ['maintain-set','maintain-charge','maintain-recovery'])await p.locator('#'+id).setChecked(false);
 await p.locator('#run-search').click();await p.locator('#results .candidate').first().waitFor({timeout:90000});await resize('#results .section-title','current-result');
 await p.locator('#results .candidate').first().click();await p.locator('#preview-detail .gear-comparison').waitFor();await resize('#preview-detail .gear-comparison','current-compare');
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),store),initial);
 // Save is the sole action that mutates the baseline. Verify exactly that gear replacement persists.
 await p.locator('#commit-candidate').click();const after=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),store);assert.equal(after.lastTarget,'Last Rite');assert(after.saved['Last Rite'].side.builds['Last Rite'].gear.some(g=>g?.key==='Frontiers Analyzer'));await p.reload();await p.locator('#show-forward').waitFor();await p.locator('#show-forward').click();assert.match(await p.locator('#current-loadout').innerText(),/パイオニア分析装置/);
 console.log('PASS explicit save and restore persisted gear');
 await p.locator('#show-reverse').click();await p.locator('#reverse-filter').fill('生物補助プレート');await p.locator('#reverse-run').click();await p.locator('#reverse-list .reverse-card').first().waitFor({timeout:90000});await resize('#reverse-results','reverse-result');
 await p.locator('#reverse-list .reverse-card').first().click();await p.locator('#reverse-preview .gear-comparison').waitFor();await resize('#reverse-preview .gear-comparison','reverse-compare');assert.deepEqual(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),store),after);
 assert.equal(errors.length,0,errors.join('\n'));console.log('PASS reverse remains read-only and no page errors');
 await context.close();
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
