/* Local actual-browser acceptance for #14/#15. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const base=process.env.BASE_URL||'http://127.0.0.1:8149/',out=process.env.QA_OUTPUT||'/tmp/ef-14-evidence';
const exe=process.env.CHROMIUM_EXECUTABLE,axe=process.env.AXE_JS;
fs.mkdirSync(out,{recursive:true});
const records=[],axerecs=[];
function rec(name,info={}){console.log('PASS',name,JSON.stringify(info));records.push({name,...info});fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(records,null,2))}
async function screenshot(p,name,selector){await p.evaluate(()=>document.fonts.ready);if(selector)await p.locator(selector).scrollIntoViewIfNeeded();else await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:path.join(out,name+'.png'),fullPage:false})}
async function layout(p,w,selector,kind){
 const l=await p.evaluate(({selector})=>{
 const panel=document.querySelector(selector),bounds=x=>{const {x:left,y:top,width,height}=x.getBoundingClientRect();return {left,top,width,height}};
 const input=panel.querySelector('.workflow-input'),output=panel.querySelector('.workflow-output');
 return {w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,input:bounds(input),output:bounds(output),mode:getComputedStyle(panel).display};
 },{selector});
 assert(l.scroll<=w+1,JSON.stringify(l));
 if(w>1024){assert(l.mode==='grid');assert(l.input.left+l.input.width<l.output.left+1);assert(Math.abs(l.input.top-l.output.top)<2)}
 else if(l.output.height)assert(l.output.top>=l.input.top+l.input.height-1,JSON.stringify(l));
 rec(kind+' '+w+' layout',l);
}
async function scan(p,label){if(!axe)return;await p.addScriptTag({path:axe});const r=await p.evaluate(async()=>{const z=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return z.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});axerecs.push({label,violations:r});fs.writeFileSync(path.join(out,'axe.json'),JSON.stringify(axerecs,null,2));if(r.length)console.warn('AXE',label,JSON.stringify(r));else console.log('AXE',label,'none')}
const storage=p=>p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
(async()=>{const b=await chromium.launch({headless:true,executablePath:exe,args:['--no-sandbox']});
try{
 for(const w of [1280,390,320,768,1024])for(const theme of w===1280||w===390?['light','dark']:['light']){
  const tag=w+'-'+theme,ctx=await b.newContext({viewport:{width:w,height:900},reducedMotion:'reduce'});await ctx.addInitScript(theme=>localStorage.setItem('endfield_tools_theme_v1',theme),theme);const p=await ctx.newPage(),errors=[],fail=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))fail.push(r.url()+' '+r.status())});
  await p.goto(base+'gear-search/');await p.locator('#p-example').waitFor({timeout:30000});
  const before=await storage(p);
  await layout(p,w,'#plan','recommended');
  assert.match(await p.locator('#workflow-help').innerText(),/キャラと武器/);
  await screenshot(p,'recommended-initial-'+tag);
  // All tested widths verify actual forward/reverse initial controls. Four main widths also run real calculations.
  await p.locator('#show-forward').click();await p.locator('#current-loadout .gear-piece').first().waitFor();
  assert.equal(await p.locator('#current-loadout .gear-piece').count(),5);
  assert.match(await p.locator('#workflow-help').innerText(),/今の武器・装備/);
  await layout(p,w,'#forward-view','current');
  if(w===390){const cards=await p.locator('#current-loadout>.gear-piece-list>.loadout-tile').evaluateAll(e=>e.map(x=>({x:x.getBoundingClientRect().x,y:x.getBoundingClientRect().y})));assert(cards.length===4&&Math.abs(cards[0].y-cards[1].y)<1&&Math.abs(cards[2].y-cards[3].y)<1&&cards[1].x>cards[0].x,'mobile equipment not 2x2');rec(tag+' mobile 2x2 gear layout',cards)}
  if(w===1280){const rect=await p.locator('#run-search').boundingBox();assert(rect.y+rect.height <= 800,'PC search CTA below fold '+JSON.stringify(rect));rec(tag+' search CTA in viewport',rect)}
  await screenshot(p,'current-initial-'+tag);await scan(p,'current-initial-'+tag);
  await p.locator('#current-loadout .gear-piece').last().click();assert(await p.locator('#equipment-settings').evaluate(e=>e.open));
  await p.locator('#equipment-settings summary').click();
  await p.locator('#show-reverse').click();await p.waitForFunction(()=>!document.getElementById('reverse-gear-visual').hidden);
  assert.match(await p.locator('#workflow-help').innerText(),/新しい装備/);
  await layout(p,w,'#reverse-panel','new');
  await screenshot(p,'reverse-initial-'+tag);await scan(p,'reverse-initial-'+tag);
  if(w===1280||w===390){
   await p.locator('#show-plan').click();
   await p.locator('#p-example').click();await p.locator('#p-result .p-card').first().waitFor({timeout:120000});
   assert.match(await p.locator('#p-result .p-result-heading').innerText(),/ミンホ/);assert.match(await p.locator('#p-result .p-result-heading').innerText(),/問月/);
   await layout(p,w,'#plan','recommend-result');await screenshot(p,'recommended-example-'+tag);await scan(p,'recommended-example-'+tag);
   await p.locator('#p-result .p-card .p-use').first().click();
   await p.locator('#p-comparison .gear-comparison').waitFor();assert.equal(await p.locator('#p-comparison .gear-piece').count(),8);
   await screenshot(p,'recommend-compare-'+tag,'#p-comparison .gear-comparison');await scan(p,'recommend-compare-'+tag);
   assert.equal(await storage(p),before);await p.locator('#p-back').click();
   rec(tag+' recommended example and A/B comparison, no save');
   await p.locator('#show-forward').click();await p.locator('#save-settings summary').click();await p.locator('#load-example').click();
   await p.waitForFunction(()=>!document.getElementById('load-example').disabled&&document.getElementById('operator').value==='Last Rite',{timeout:30000});
   if(!(await p.locator('#search-settings').evaluate(e=>e.open)))await p.locator('#search-settings summary').click();
   await p.selectOption('#purpose-select','ultimate');
   for(const id of ['maintain-set','maintain-charge','maintain-recovery'])await p.locator('#'+id).setChecked(false);
   await p.locator('#run-search').click();await p.locator('#results .candidate').first().waitFor({timeout:90000});
   await layout(p,w,'#forward-view','forward-result');await screenshot(p,'current-result-'+tag);
   await p.locator('#results .candidate').first().click();await p.locator('#preview-detail .gear-comparison').waitFor();
   assert.equal(await p.locator('#preview-detail .gear-piece').count(),8);assert.equal(await p.locator('#preview-sets details').evaluate(e=>e.open),false);assert.match(await p.locator('#preview-detail').innerText(),/パイオニア分析装置/);assert.match(await p.locator('#preview-score').innerText(),/\+15.01%/);
   await screenshot(p,'current-compare-'+tag,'#preview-detail .gear-comparison');await scan(p,'current-compare-'+tag);
   assert.equal(await storage(p),before);
   await p.locator('#clear-preview').click();assert(!(await p.locator('#preview-detail').isVisible()));
   await p.selectOption('#search-mode','accessories');await p.locator('#run-search').click();await p.locator('#cancel-search').click();
   assert(!(await p.locator('#results').isVisible()));
   await p.locator('#show-reverse').click();
   await p.locator('#reverse-filter').fill('生物補助プレート');await p.locator('#reverse-run').click();await p.locator('#reverse-list .reverse-card').first().waitFor({timeout:90000});
   await layout(p,w,'#reverse-panel','reverse-result');await screenshot(p,'reverse-result-'+tag);
   await p.locator('#reverse-list .reverse-card').first().click();await p.locator('#reverse-preview .gear-comparison').waitFor();
   assert.equal(await p.locator('#reverse-preview .gear-piece').count(),8);assert.match(await p.locator('#reverse-preview .gear-build-new').innerText(),/生物補助プレート/);assert.equal(await p.locator('#reverse-preview .gear-piece-changed').count(),1);
   await screenshot(p,'reverse-compare-'+tag,'#reverse-preview .gear-comparison');await scan(p,'reverse-compare-'+tag);
   assert.equal(await storage(p),before);
   await p.locator('#reverse-filter').fill('渡淵ハンドガード');assert.match(await p.locator('#reverse-gear-visual').innerText(),/渡淵ハンドガード/);assert(!(await p.locator('#reverse-preview').isVisible()));assert(!(await p.locator('#reverse-results').isVisible()));
   rec(tag+' current and new equipment actual search, full A/B preview, cancellation, stale invalidation, no save');
  }
  assert.equal(errors.length,0,errors.join('\n'));assert.equal(fail.length,0,fail.join('\n'));await ctx.close();rec(tag+' no page errors/HTTP errors');
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
