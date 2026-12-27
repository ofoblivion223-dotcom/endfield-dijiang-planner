const assert=require('node:assert/strict');
const S=require('../solver.js'),{ROSTER}=require('../data.js');
const manager={...ROSTER.find(o=>o.id==='Endministrator'),stage:4};
const eligible=ROSTER.filter(o=>o.id!=='Endministrator').map(o=>({...o,stage:4}));
const alias={id:'custom-manager',name:'Ｅｎｄｍｉｎｉｓｔｒａｔｏｒ',rarity:6,skills:[['exp',0,100,5,100]],stage:4};
assert.equal(eligible.length,35);
assert.equal(S.isAssignable(manager),false);
assert.equal(S.isAssignable(alias),false);
assert.equal(S.isAssignable({id:'custom-other',name:'管理人（女性）'}),false);
assert.equal(S.isAssignable('管理人'),false);
assert.equal(S.isAssignable('ペリカ'),true);
const rooms=[
 {id:'control',key:'recovery',slots:3},
 {id:'mfg1',key:'exp',loss:'lossMfg',slots:3,weight:1,recipe:{name:'初級作戦記録',seconds:920,load:1}},
 {id:'mfg2',key:'weapon',loss:'lossMfg',slots:3,weight:1,recipe:{name:'武器検査ボックス',seconds:35200,load:12}},
 {id:'growth',key:'mineral',loss:'lossGrowth',slots:3,weight:1,growthSlots:9,growthSeconds:{mineral:450000}},
 {id:'reception',key:'clue',loss:'lossReception',slots:3,weight:1}
];
function checkResult(result,allowed){
 const used=result.rooms.flatMap(r=>[...r.teamA,...r.teamB]);
 const records=[...used,...result.unused];
 assert.ok(records.every(S.isAssignable));
 assert.equal(records.length,allowed.length);
 assert.deepEqual(new Set(records.map(o=>o.id)),new Set(allowed.map(o=>o.id)));
 assert.equal(new Set(used.map(o=>o.id)).size,used.length);
 for(const o of used)assert.ok((o.freeCandidates??[]).every(S.isAssignable));
}
let scenarios=0;
for(const count of [1,2,9,10,25,35])for(const practical of [undefined,{login:1,allowStop:true,clues:[]},{login:2,allowStop:true,clues:[1,2]}]){
 const valid=eligible.slice(0,count);
 const params={operators:[manager,...valid,alias],rooms,starts:1,iterations:120,buffer:0,practical};
 const before=JSON.stringify(params);
 const actual=S.optimize(params),without=S.optimize({...params,operators:valid});
 assert.deepEqual(actual,without); // The illegal operator must not alter counts, search seed, duration, efficiency or staffing.
 assert.equal(JSON.stringify(params),before);
 checkResult(actual,valid);
 scenarios++;
}
for(const practical of [undefined,{login:1,allowStop:true,clues:[]}]){
 assert.throws(()=>S.optimize({operators:[manager],rooms,practical}),/配置可能なオペレーター/);
}
// The direct fixed-team evaluator treats an illegal forced assignment as an empty seat.
const ops=[{...manager,buff:{exp:100}},{...eligible[0],buff:{exp:30}}];
const small=rooms.slice(0,2).map(r=>({...r,slots:1}));
assert.deepEqual(S.evaluate([[0],[-1],[1],[-1]],small,ops,0,'12'),S.evaluate([[-1],[-1],[0],[-1]],small,ops.slice(1),0,'12'));
// If the manager pushed the input to the exact staffing threshold, it must
// not create a missing-shift score penalty either.
const thresholdOps=[...ops,{...eligible[1],buff:{}},{...eligible[2],buff:{}}];
assert.deepEqual(S.evaluate([[0],[2],[1],[-1]],small,thresholdOps,0,'12'),S.evaluate([[-1],[1],[0],[-1]],small,thresholdOps.slice(1),0,'12'));
console.log('PASS: '+scenarios+' direct-search scenarios, both manager aliases/empty roster/direct forced evaluation, unchanged valid results & input.');
