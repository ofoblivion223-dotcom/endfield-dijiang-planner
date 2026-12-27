/* Dependency-free DOM/event smoke test. Uses isolated in-memory storage and worker stub. */
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {ROSTER,LABEL}=require('../../dijiang/data.js'),DijiangSolver=require('../../dijiang/solver.js'),DijiangCustom=require('../../dijiang/custom.js'),DijiangShiftView=require('../../dijiang/schedule-view.js');
const html=fs.readFileSync(path.join(__dirname,'../../dijiang/index.html'),'utf8');
const ids=new Map();
let focused=null,scrolled=null;
class Node {
 constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.hidden=false;this.disabled=false;this.checked=false;this.value='';this.style={};this.textContent='';this.className='';this.classList={toggle:(cls,enable)=>{const names=new Set(this.className.split(' ').filter(Boolean));if(enable===undefined)enable=!names.has(cls);enable?names.add(cls):names.delete(cls);this.className=[...names].join(' ');}};}
 set id(val){this._id=val;ids.set(val,this);}get id(){return this._id}
 get innerHTML(){return ''}set innerHTML(_){const remove=n=>{if(n.id)ids.delete(n.id);n.children?.forEach(remove)};this.children.forEach(remove);this.children=[]}
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this.innerHTML='';this.children=els;}
 setAttribute(k,v){this.attributes[k]=String(v)}
 querySelector(sel){return this.children.find(c=>c.tag===sel)}
 querySelectorAll(sel){return this.children.filter(c=>c.tag===sel)}
 removeAttribute(k){delete this.attributes[k]}
 click(){if(this.disabled)return;if(this.type==='checkbox'){this.checked=!this.checked;this.onchange?.();}else this.onclick?.();}
 focus(){focused=this.id}scrollIntoView(opts){scrolled=opts}
}
for(const id of [...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1])){let node=new Node();node.id=id;}
const get=id=>ids.get(id);
get('rarityFilter').value='all';get('bulk').value='3';
get('progress').append(new Node('i'));
const dataKey='azuki_dijiang_v17_1';
const high=ROSTER.find(o=>o.id==='Ember'),low=ROSTER.find(o=>o.id==='Perlica'),another=ROSTER.find(o=>o.id==='Chen Qianyu');
const expectedSelected={[high.id]:2,[low.id]:4};
const seed={selected:{...expectedSelected,Endministrator:4,'custom-manager-en':3,'custom-manager-jp':2},customOperators:[
 {id:'custom-manager-en',name:'Endministrator',rarity:6,skills:[]},
 {id:'custom-manager-jp',name:'管理人',rarity:6,skills:[]}
],defaultStage:3};
const storage=new Map([[dataKey,JSON.stringify(seed)]]);
const workers=[];
class Worker {
 constructor(){workers.push(this)}
 postMessage(params){this.params=JSON.parse(JSON.stringify(params))}
 terminate(){this.dead=true}
 resolve(result){this.onmessage({data:{result}})}
}
const context=vm.createContext({document:{getElementById:get,createElement:tag=>new Node(tag),querySelector:()=>null},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},ROSTER,LABEL,DijiangSolver,DijiangCustom,DijiangShiftView,Worker,Option:class{constructor(text,value){this.textContent=text;this.value=value}},matchMedia:()=>({matches:true}),console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../../dijiang/app.js'),'utf8'),context);
const state=()=>JSON.parse(storage.get(dataKey)),select=(id,val)=>{get(id).value=String(val);get(id).onchange()};
const op=id=>get('op-'+id.replaceAll(' ','_'));
assert.equal(get('defaultStage').value,3);
assert.equal(get('ownedSummary').textContent,'2人');
assert.equal(get('count').textContent,'2 / 35');
assert.equal(op('Endministrator'),undefined);
assert.deepEqual(state().selected,expectedSelected);
assert.deepEqual(state().customOperators,[]);
assert.match(get('rosterRequirement').textContent,/10人.*30人/);
select('defaultStage',4);
assert.deepEqual(state().selected,expectedSelected);
assert.equal(state().defaultStage,4);
op(another.id).click();
assert.equal(state().selected[another.id],4);
const moderate={...state().selected};
get('all').click();
assert.equal(Object.keys(state().selected).length,35);
assert.ok(!Object.hasOwn(state().selected,'Endministrator'));
assert.equal(state().selected[high.id],2);
get('undoRoster').click();
assert.deepEqual(state().selected,moderate);
get('lower').click();
assert.ok(!Object.hasOwn(state().selected,high.id));
assert.equal(state().selected[low.id],4);
get('undoRoster').click();
assert.deepEqual(state().selected,moderate);
get('bulk').value='1';get('applyBulk').click();
assert.ok(Object.values(state().selected).every(s=>s===1));
get('undoRoster').click();
assert.deepEqual(state().selected,moderate);
get('clear').click();assert.deepEqual(state().selected,{});
get('undoRoster').click();assert.deepEqual(state().selected,moderate);
get('run').click();
const first=workers[0],r=DijiangSolver.optimize({...first.params,starts:1,iterations:100});
first.resolve(r);assert.equal(get('copyResult').disabled,false);
assert.equal(get('saveResult').disabled,false);
assert.equal(focused,'resultTitle');assert.equal(scrolled.behavior,'auto');
// Setting a default controls future registration only; the computed result stays valid.
select('defaultStage',3);assert.equal(get('copyResult').disabled,false);
// Change a real condition -> old result remains visible but exports are disabled.
select('buffer',0.05);assert.equal(get('copyResult').disabled,true);assert.equal(get('saveResult').disabled,true);assert.equal(get('staleNotice').hidden,false);
get('run').click();const second=workers[1];
select('origin',2);assert.equal(second.dead,true);
second.resolve(r);assert.equal(get('copyResult').disabled,true);
assert.equal(get('saveResult').disabled,true);
get('run').click();const third=workers[2];
third.resolve(DijiangSolver.optimize({...third.params,starts:1,iterations:100}));
assert.equal(get('copyResult').disabled,false);
assert.equal(get('saveResult').disabled,false);
// Canceling an identical-condition recalculation restores valid previous export controls.
get('run').click();assert.equal(get('copyResult').disabled,true);get('cancel').click();assert.equal(get('copyResult').disabled,false);
console.log('PASS: persisted stages/default, all/lower/bulk/clear undo, staffing, stale export guards, canceled worker race, reduced-motion focus.');

// Mixed cultivation: old stored settings remain single category; default 3/3/3 becomes available only when selected.
const grow=()=>state().rooms.find(r=>r.id==='growth');
assert.equal(grow().key,'mineral');
assert.equal(get('mixFields').hidden,true);
assert.equal(get('mix-mineral').value,3);
select('growthProduct','mix');
assert.equal(get('mixFields').hidden,false);
assert.equal(get('copyResult').disabled,true);
assert.equal(get('saveResult').disabled,true);
assert.deepEqual(grow().mix,{mineral:3,fungus:3,plant:3});
assert.match(get('mixStatus').textContent,/合計 9/);
const inputMix=(k,val)=>{const input=get('mix-'+k);input.value=String(val);input.oninput()};
inputMix('mineral','');
assert.equal(get('run').disabled,true);
assert.equal(get('mix-mineral').attributes['aria-invalid'],'true');
assert.match(get('mixStatus').textContent,/整数/);
inputMix('mineral',1.5);assert.equal(get('run').disabled,true);
inputMix('mineral',-1);assert.equal(get('run').disabled,true);
inputMix('mineral',4);assert.equal(get('run').disabled,true);assert.match(get('mixStatus').textContent,/合計/);
inputMix('mineral',0);inputMix('fungus',0);inputMix('plant',0);assert.equal(get('run').disabled,true);
inputMix('mineral',5);inputMix('fungus',2);inputMix('plant',1);
assert.equal(get('run').disabled,false);assert.match(get('mixStatus').textContent,/合計 8/);
assert.deepEqual(grow().mix,{mineral:5,fungus:2,plant:1});
get('run').click();const mixWorker=workers.at(-1);
assert.deepEqual(mixWorker.params.rooms.find(r=>r.id==='growth').mix,{mineral:5,fungus:2,plant:1});
const mixResult=DijiangSolver.optimize({...mixWorker.params,starts:1,iterations:100});
mixWorker.resolve(mixResult);
const screenText=node=>node.textContent+' '+node.children.map(screenText).join(' ');
assert.match(screenText(get('result')),/素材別の培養効率/);
assert.match(screenText(get('result')),/鉱物5枠 \/ 菌類2枠 \/ 晶植1枠/);
assert.match(screenText(get('result')),/枠数による加重平均/);
// The skill listing is intentionally removed from the result UI. Keep the
// underlying mixed-category effects and weighted results covered instead.
const arcaneBuff=vm.runInContext("DijiangSolver.buffs({...ROSTER.find(o=>o.id==='Arcane'),stage:4})",context);
assert.equal(arcaneBuff.mineral,30);assert.equal(arcaneBuff.plant,30);
assert.doesNotMatch(screenText(get('result')),/配属スキル・体力の詳細/);
const exportRows=vm.runInContext('toRows(lastResult,lastParams)',context);
assert.equal(exportRows[0].length,23);
assert.deepEqual(Array.from(exportRows[0].slice(-2)),['開始(UTC+8)','終了(UTC+8)']);
assert.match(exportRows[0][10],/培養枠数/);
const mixedExport=exportRows.find(row=>row[0]==='培養室');
assert.match(mixedExport[10],/鉱物5枠/);
assert.match(mixedExport[11],/鉱物 \d+%/);
assert.match(mixedExport[12],/晶植 \d+%/);
const pureExport=vm.runInContext('toRows({rooms:lastResult.rooms.filter(r=>r.key!==\'mix\')},lastParams)',context);
assert.equal(pureExport[0].length,20);
select('growthProduct','fungus');assert.equal(get('mixFields').hidden,true);
assert.deepEqual(grow().mix,{mineral:5,fungus:2,plant:1});
select('growthProduct','mix');assert.deepEqual(grow().mix,{mineral:5,fungus:2,plant:1});
// Invalid mixed input no longer affects the calculation when the cultivation room is disabled.
inputMix('mineral',10);
assert.equal(get('run').disabled,true);
const slotSelect=get('roomSlots-growth');
slotSelect.value='0';slotSelect.onchange();
assert.equal(get('run').disabled,false);
assert.equal(get('mix-mineral').disabled,true);
slotSelect.value='3';slotSelect.onchange();
assert.equal(get('run').disabled,true);
console.log('PASS: mixed cultivation defaults, legacy selection, error validation, inactive facility, worker request, result table and CSV compatibility.');

// The one-click demonstration runs isolated fixture parameters; the user's
// existing settings and persisted roster are not overwritten.
const savedBeforeExample=storage.get(dataKey);
get('runExample').click();
const example=workers.at(-1);
assert.equal(example.params.operators.length,35);
assert.ok(example.params.operators.every(DijiangSolver.isAssignable));
assert.ok(example.params.operators.every(o=>o.stage===4));
assert.equal(example.params.origin,18);
assert.equal(example.params.practical.login,1);
example.resolve(DijiangSolver.optimize({...example.params,starts:1,iterations:100}));
assert.equal(storage.get(dataKey),savedBeforeExample);
assert.match(screenText(get('result')),/使用例：おすすめシフト/);
assert.doesNotMatch(screenText(get('result')),/普段の入力・所持キャラ登録は変更していません|ゲーム内での設定方法|ゲーム内時刻（UTC\+8）|日本時間/);
console.log('PASS: example runs a real fixture and leaves personal input unchanged.');

// Actual example payload, display and export data must not contain the unassignable operator.
const exampleRows=vm.runInContext('toRows(lastResult,lastParams)',context);
const exampleCopy=vm.runInContext('copyShiftText(lastResult,lastParams)',context);
assert.doesNotMatch(JSON.stringify(exampleRows),/管理人|Endministrator/);
assert.doesNotMatch(exampleCopy,/管理人|Endministrator|UTC\+8|日本時間/);
assert.doesNotMatch(screenText(get('result')),/管理人|Endministrator/);
get('sourceAll').click();
select('growthProduct','mineral');
get('run').click();
assert.equal(workers.at(-1).params.operators.length,35);
assert.ok(workers.at(-1).params.operators.every(DijiangSolver.isAssignable));
get('cancel').click();
console.log('PASS: manager excluded from saved roster, example, all-source, display/copy/CSV.');
// An obsolete cached worker must not display inaccurate staffing or re-enable export.
get('runExample').click();const obsolete=workers.at(-1);
const badResult=DijiangSolver.optimize({...obsolete.params,starts:1,iterations:100});
badResult.unused.push({...ROSTER.find(o=>o.id==='Endministrator'),stage:4});
obsolete.resolve(badResult);
assert.match(get('status').textContent,/配置できないキャラ/);
assert.ok(get('copyResult').disabled&&get('saveResult').disabled);
console.log('PASS: obsolete worker response is rejected before render or export.');
