const assert = require('node:assert/strict');
const { ROSTER } = require('../../dijiang/data.js');
const S = require('../../dijiang/solver.js');
const rooms = [
  { id: 'control', key: 'recovery', slots: 3 },
  { id: 'mfg1', key: 'exp', loss: 'lossMfg', slots: 3, weight: 1 },
  { id: 'mfg2', key: 'weapon', loss: 'lossMfg', slots: 3, weight: 1 },
  { id: 'growth', key: 'mineral', loss: 'lossGrowth', slots: 3, weight: 1 },
  { id: 'reception', key: 'clue', loss: 'lossReception', slots: 3, weight: 1 }
];
assert.equal(ROSTER.length, 36);
const eligible=ROSTER.filter(S.isAssignable);
assert.equal(eligible.length,35);
assert.equal(S.mul(3, 90), 4.18);
assert(Math.abs(50000/0.82/3600 - 16.9376693767) < 1e-9);
let n = 0;
for(const count of [1,5,10,16,25,35]) for(const stage of [0,3,4]) for(const split of ['auto','12']){
  const result = S.optimize({operators:eligible.slice(0,count).map(o=>({...o,stage})),rooms,buffer:.02,split,starts:2,iterations:800});
  assert.equal(result.rooms.length, 5);
  const ids = result.rooms.flatMap(r=>[...r.teamA,...r.teamB]).map(x=>x.id);
  assert.equal(new Set(ids).size, ids.length);
  for(const room of result.rooms){
    assert(room.drainA<=.98+1e-10 && room.drainB<=.98+1e-10);
    assert(room.drainA<=room.restA+1e-10 && room.drainB<=room.restB+1e-10);
    assert(room.teamA.length<=room.slots && room.teamB.length<=room.slots);
    if(count>=10)assert(room.teamA.length>=1 && room.teamB.length>=1);
    if(split==='12')assert.equal(room.t,12);
  }
  n++;
}
console.log('PASS: '+n+' scenarios; 35 assignable operators; no duplicate or modeled exhaustion.');
