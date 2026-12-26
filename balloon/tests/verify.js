const assert=require('node:assert/strict'),{solve,validate}=require('../solver.js');
function mk(cells,fixed,stock,includesFixed=false,minLift=""){const board=Array(25).fill(-1);for(const i of cells)board[i]=0;for(const [i,v] of fixed)board[i]=v;return{board,stock,includesFixed,minLift}}
const known=mk([2,10,12,14,22],[],[0,2,0,0,0,0]);
let out=solve(known,{limit:50});assert(out.complete);assert.equal(out.solutions.length,2);for(const ans of out.solutions)assert(validate(known,ans).valid);
const fixed=mk([14],[[10,3]],[0,0,1,0,0,0]);out=solve(fixed,{limit:2});assert(out.complete);assert.equal(out.solutions.length,1);assert.equal(out.solutions[0][14],3);
assert.equal(solve(mk([14],[[10,3]],[0,0,2,0,0,0],true),{limit:2}).solutions.length,1);
assert.equal(solve(mk([0,1],[],[2,0,0,0,0,0])).status,'none');
assert.equal(solve(mk([0],[],[2,0,0,0,0,0])).status,'invalid');
assert.equal(solve(mk([12],[],[1,0,0,0,0,0],false,2)).status,'invalid');
assert.equal(solve(mk([12],[],[1,0,0,0,0,0],false,1)).solutions.length,1);
function brute(config){const a=config.board.slice(),boxes=a.map((v,i)=>v===0?i:-1).filter(i=>i>=0);let cap=0;function go(i){if(i===boxes.length){if(validate(config,a).valid)cap++;return}for(let n=0;n<=3;n++){a[boxes[i]]=n;go(i+1)}a[boxes[i]]=0}go(0);return cap}
let seed=41;function rnd(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;}
for(let k=0;k<150;k++){const cells=[];while(cells.length<2+rnd(5)){const i=rnd(25);if(!cells.includes(i))cells.push(i)}const stock=[0,0,0,0,0,0];for(let n=0;n<Math.max(1,Math.floor(cells.length/2));n++)stock[rnd(3)]++;const c=mk(cells,[],stock),expected=brute(c),q=solve(c,{limit:100,ms:10000});assert(q.complete || q.solutions.length===100);assert.equal(q.solutions.length,Math.min(expected,100),JSON.stringify(c));for(const a of q.solutions)assert(validate(c,a).valid);}
console.log('PASS: 7 fixed/invalid/multiple cases and 150 independent brute-force comparisons.');
