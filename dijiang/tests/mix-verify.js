const assert=require('node:assert/strict'),crypto=require('node:crypto'),S=require('../../dijiang/solver.js'),{ROSTER}=require('../../dijiang/data.js');
const TYPES=['mineral','fungus','plant'],close=(x,y)=>assert(Math.abs(x-y)<1e-10,String(x)+' != '+String(y));
const rooms=key=>[
 {id:'control',key:'recovery',slots:3},
 {id:'mfg1',key:'exp',loss:'lossMfg',slots:3,weight:1},
 {id:'mfg2',key:'weapon',loss:'lossMfg',slots:2,weight:.75},
 {id:'growth',key,loss:'lossGrowth',slots:3,weight:1.2},
 {id:'reception',key:'clue',loss:'lossReception',slots:2,weight:.6}
];
// Generated with the unchanged pre-fix solver (main 0da467c), manually excluding Endministrator.
const eligible=ROSTER.filter(S.isAssignable);
const baseline={
 'mineral/12':'596f36394117a6d27955745bcca351af7a0fa6015d117668953df2ece92800d3',
 'mineral/auto':'e2fd55013422323c7e7f236db7161e843dd3b54b5bceedc2d45d76f37095f892',
 'fungus/12':'347f23e09944b083f4411549a19f8b5b4e3e7e49d78a7ef2b24651b6160e7533',
 'fungus/auto':'1d5020d55b7f9142387e7885805aac4d6cec7eef956b1ecc4f16b09eb63cf476',
 'plant/12':'ddc498643c3215598e346678b4f5bde9eb63a31adf3166bd4d96c4d30ac53df1',
 'plant/auto':'103a7613b7d906c76427ef3dff2d3ea95cd92282ee9122a130ffb83a891027f2'
};
const options=(rooms,operators=eligible.map(o=>({...o,stage:4})),split='auto')=>({operators,rooms,buffer:.02,split,starts:2,iterations:800});
const mixRooms=mix=>rooms('mix').map(r=>r.id==='growth'?{...r,mix}:r);
function checkResult(r){
 const used=r.rooms.flatMap(room=>[...room.teamA,...room.teamB]).map(op=>op.id);
 assert.equal(new Set(used).size,used.length);
 for(const room of r.rooms){
  assert(room.teamA.length<=room.slots&&room.teamB.length<=room.slots);
  for(const k of ['A','B']){assert(room['drain'+k]<=.98+1e-10);assert(room['drain'+k]<=room['rest'+k]+1e-10);}
 }
 const g=r.rooms.find(x=>x.id==='growth'),total=TYPES.reduce((s,k)=>s+g.mix[k],0);
 for(const [label,team,v] of [['A',g.teamA,g.a],['B',g.teamB,g.b]]){
  for(const k of TYPES){
   const n=team.length,b=team.reduce((s,o)=>s+(o.buff[k]||0),0),expected=n?(1+.4*n)*(1+b/100):0;
   close(v.typeSpeeds[k],expected);
  }
  close(v.speed,TYPES.reduce((s,k)=>s+v.typeSpeeds[k]*g.mix[k],0)/total);
 }
 for(const k of TYPES)close(g.typeAverages[k],(g.t*g.a.typeSpeeds[k]+(24-g.t)*g.b.typeSpeeds[k])/24);
 close(g.average,TYPES.reduce((s,k)=>s+g.typeAverages[k]*g.mix[k],0)/total);
 close(g.average,(g.t*g.a.speed+(24-g.t)*g.b.speed)/24);
}
// Entire result is byte-identical for the six eligible-roster pre-fix baseline cases, including assignment and score.
for(const k of TYPES)for(const split of ['12','auto']){
 const o=options(rooms(k),undefined,split),single=S.optimize(o);
 assert.equal(crypto.createHash('sha256').update(JSON.stringify(single)).digest('hex'),baseline[k+'/'+split]);
 for(const slots of [1,9]){
  const mix=Object.fromEntries(TYPES.map(x=>[x,x===k?slots:0])),r=S.optimize({...o,rooms:mixRooms(mix)});
  checkResult(r);assert.deepEqual(r.rooms[3].mix,mix);
  const g=r.rooms[3];delete g.mix;delete g.typeAverages;delete g.a.typeSpeeds;delete g.b.typeSpeeds;g.key=k;
  assert.deepEqual(r,single);
 }
}
// Independently calculated fixed teams: skill bonuses only apply to their own categories.
const fixedRooms=mix=>[{id:'control',key:'recovery',slots:1},{id:'growth',key:'mix',mix,loss:'lossGrowth',weight:2,slots:1}];
const fixedOps=[{buff:{mineral:30,fungus:10,lossGrowth:18}},{buff:{fungus:40,plant:20}}];
const assignment=[[-1],[-1],[0],[1]],mix={mineral:4,fungus:3,plant:2};
const fixed=S.evaluate(assignment,fixedRooms(mix),fixedOps,.02,'12').rooms[0];
assert.deepEqual(fixed.mix,mix);assert.deepEqual(fixed.a.typeSpeeds,{mineral:1.4*1.3,fungus:1.4*1.1,plant:1.4});
assert.deepEqual(fixed.b.typeSpeeds,{mineral:1.4,fungus:1.4*1.4,plant:1.4*1.2});
close(fixed.average,(1.4*(1+(30*4+10*3)/900)+1.4*(1+(40*3+20*2)/900))/2);
close(fixed.drainA,12*3600/50000*.82);close(fixed.drainB,12*3600/50000);
const auto=S.evaluate(assignment,fixedRooms(mix),fixedOps,.02,'auto').rooms[0];
const candidates=[];for(let t=3;t<=21;t++){
 const da=t*3600/50000*.82,db=(24-t)*3600/50000;
 if(da<=.98&&db<=.98&&da<=(24-t)*3600/30000&&db<=t*3600/30000)candidates.push({t,average:(t*fixed.a.speed+(24-t)*fixed.b.speed)/24});
}
const best=candidates.reduce((a,b)=>b.average>a.average+1e-10?b:a);
assert.equal(auto.t,best.t);close(auto.average,best.average);
const idle=S.evaluate([[-1],[-1],[-1],[1]],fixedRooms(mix),fixedOps,.02,'12').rooms[0];
assert.deepEqual(idle.a.typeSpeeds,{mineral:0,fungus:0,plant:0});assert.equal(idle.a.speed,0);close(idle.average,idle.b.speed/2);
for(const counts of [{mineral:1,fungus:1,plant:1},{mineral:7,fungus:1,plant:1},{mineral:0,fungus:4,plant:5},{mineral:1,fungus:0,plant:1}]){
 const a=S.evaluate(assignment,fixedRooms(counts),fixedOps,.02,'12').rooms[0];
 const total=TYPES.reduce((s,k)=>s+counts[k],0);
 close(a.average,TYPES.reduce((s,k)=>s+fixed.typeAverages[k]*counts[k],0)/total);
}
for(const count of [1,5,10,16,35])for(const split of ['12','auto']){
 const input=options(mixRooms({mineral:4,fungus:3,plant:2}),eligible.slice(0,count).map(o=>({...o,stage:3})),split);
 const before=JSON.stringify(input),r=S.optimize(input);checkResult(r);assert.equal(JSON.stringify(input),before);
 if(split==='12')for(const room of r.rooms)assert.equal(room.t,12);
}
for(const bad of [null,{},[],{mineral:0,fungus:0,plant:0},{mineral:9,fungus:1,plant:0},{mineral:-1,fungus:1,plant:1},{mineral:1.5,fungus:1,plant:0},{mineral:'1',fungus:1,plant:0},{mineral:1,fungus:1},{mineral:1,fungus:1,plant:0,other:1}]){
 assert.throws(()=>S.optimize(options(mixRooms(bad))),/培養室/);
 assert.throws(()=>S.evaluate(assignment,fixedRooms(bad),fixedOps),/培養室/);
}
const misplaced=rooms('mineral');misplaced[1].key='mix';misplaced[1].mix=mix;assert.throws(()=>S.optimize(options(misplaced)),/培養室/);
console.log('PASS: exact six pre-fix outputs with eligible roster; 12 pure mix equivalence cases; weighted category speeds and time, empty shifts, 10 integrated scenarios, invalid mix rejection.');
