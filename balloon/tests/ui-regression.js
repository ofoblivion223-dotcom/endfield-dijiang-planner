const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const Solver=require('../../balloon/solver.js'),app=fs.readFileSync(path.join(__dirname,'../../balloon/app.js'),'utf8');
class Node {
 constructor(tag='div'){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';this.hidden=false;this.disabled=false;this.checked=false;this.events={};this.classList={toggle:(name,on)=>{this[name]=on;}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 addEventListener(type,fn){this.events[type]=fn;}
 setAttribute(name,val){this.attrs[name]=val;}
 querySelector(selector){const n=selector.match(/data-cell="(\d+)"/);return this.children.find(c=>c.dataset.cell===n[1]);}
 focus(){} scrollIntoView(){}
 click(){if(!this.disabled)(this.onclick||this.events.click)?.();}
}
const storage=new Map(),key='endfield_balloon_v1';
function boot(){
 const nodes={},get=id=>(nodes[id]??=new Node()),buttons=['toggle','fixed','manual'].map(mode=>{const b=new Node('button');b.dataset.mode=mode;return b;});
 get('paintValue').value='1';get('answer').hidden=true;
 const pending=[],prompts=[];let decision=true;
 class Worker {constructor(){pending.push(this);}postMessage(m){this.message=m;}terminate(){this.terminated=true;}complete(){this.onmessage({data:Solver.solve(this.message.config,{limit:this.message.limit})});}}
 vm.runInNewContext(app,{document:{getElementById:get,querySelectorAll:()=>buttons,createElement:tag=>new Node(tag)},BalloonSolver:Solver,Worker,matchMedia:()=>({matches:true}),window:{confirm:message=>{prompts.push(message);return decision;}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});
 return {get,buttons,pending,prompts,decline:()=>{decision=false;},accept:()=>{decision=true;}};
}
let x=boot(),{get,buttons,pending}=x;
const saved=()=>JSON.parse(storage.get(key));
get('example').click();const example=saved();assert.equal(x.prompts.length,0);
get('solve').click();pending.at(-1).complete();assert.equal(get('answer').hidden,false);
assert(get('placementText').textContent.includes('： 2'));
assert(get('answerBoard').children.some(c=>c.attrs.role==='img'&&/^A1 /.test(c.attrs['aria-label'])));
assert(get('answerBoard').children.some(c=>c.children[1]?.textContent==='配置'));
get('solveMode').value='2';get('solveMode').onchange();assert.equal(get('answer').hidden,true);assert.match(get('status').textContent,/探索方法/);
assert.equal(get('status').textContent,get('boardStatus').textContent);
get('undo').click();assert.deepEqual(saved(),example);
get('solve').click();const stale=pending.at(-1);
get('solveMode').value='30';get('solveMode').onchange();assert(stale.terminated);stale.complete();assert.equal(get('answer').hidden,true);
buttons[1].click();get('paintValue').value='3';get('inputBoard').querySelector('[data-cell="0"]').click();buttons[2].click();get('paintValue').value='2';get('inputBoard').querySelector('[data-cell="12"]').click();
const original=saved();
x.decline();for(const id of ['reset','example','disableAll','clearPaint']){get(id).click();assert.deepEqual(saved(),original);}
x.accept();get('enableAll').click();assert.equal(saved().board[0],3);assert.equal(saved().manual[12],2);assert.equal(saved().board.filter(v=>v===-1).length,0);get('undo').click();assert.deepEqual(saved(),original);
get('clearPaint').click();assert(saved().manual.every(v=>v===0));get('undo').click();assert.deepEqual(saved(),original);
get('disableAll').click();assert(saved().board.every(v=>v===-1));get('undo').click();assert.deepEqual(saved(),original);
get('example').click();assert.deepEqual(saved(),example);
x=boot();get=x.get;assert.equal(get('undo').disabled,false);get('undo').click();assert.deepEqual(saved(),original); // Undo survives reload using original storage key plus isolated history.
get('reset').click();assert(saved().board.every(v=>v===-1));assert(saved().stock.every(v=>v===0));get('undo').click();assert.deepEqual(saved(),original);
x.buttons[2].click();get('inputBoard').querySelector('[data-cell="1"]').click();assert.match(get('boardStatus').textContent,/手動配置は配置可能マス/);assert.equal(get('boardStatus').error,true);
console.log('PASS: legacy storage key, reloadable undo, bulk confirm/cancel, fixed/manual preservation, stale answer/worker, coordinate labels, board status.');

// The quick example is a nonpersistent demonstration, distinct from the legacy input-only example.
const y=boot(),prior=y.get('inputBoard').children.map(c=>c.attrs['aria-label']),storedBefore=storage.get(key),undoBefore=storage.get(key+'_undo');
y.get('tryExample').click();const demoWorker=y.pending.at(-1);demoWorker.complete();
assert.equal(y.get('answer').hidden,false);assert.match(y.get('answerStatus').textContent,/^表示例：/);
assert.equal(y.get('mx').textContent,0);assert.equal(y.get('my').textContent,0);assert.equal(storage.get(key),storedBefore);assert.equal(storage.get(key+'_undo'),undoBefore);
y.get('inputBoard').querySelector('[data-cell="1"]').click();assert.equal(storage.get(key),storedBefore);
y.get('restoreExample').click();assert.deepEqual(y.get('inputBoard').children.map(c=>c.attrs['aria-label']),prior);assert.equal(y.get('answer').hidden,true);
assert.equal(storage.get(key),storedBefore);assert.equal(storage.get(key+'_undo'),undoBefore);
y.get('tryExample').click();const abandoned=y.pending.at(-1);y.get('restoreExample').click();assert(abandoned.terminated);abandoned.complete();assert.equal(y.get('answer').hidden,true);
console.log('PASS: one-click temporary demo with real result, unchanged board/undo storage, restore and stale-worker protection.');
