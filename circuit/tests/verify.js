const assert=require('node:assert/strict'),S=require('../solver.js');
function config(rows,cols,colors,obstacles,fixed,pieces,placed){
 let board=Array(rows*cols).fill(0);for(const [r,c] of obstacles)board[r*cols+c]=-1;for(const [r,c,k] of fixed)board[r*cols+c]=k;
 let rowReq=Array.from({length:rows},()=>Array(colors).fill(0)),colReq=Array.from({length:cols},()=>Array(colors).fill(0));
 const ref=board.slice();for(const p of placed){for(const [r,c] of p.cells){assert.equal(ref[r*cols+c],0);ref[r*cols+c]=p.color;}}
 ref.forEach((v,i)=>{if(v>0){rowReq[Math.floor(i/cols)][v-1]++;colReq[i%cols][v-1]++;}});return{rows,cols,colors,board,rowReq,colReq,pieces};
}
const ex=config(4,4,2,[[0,0]],[[0,3,1]], [{color:1,quantity:1,shape:[[0,0],[1,0],[1,1]],rotate:true},{color:2,quantity:1,shape:[[0,0],[0,1]],rotate:true}],[{color:1,cells:[[1,0],[2,0],[2,1]]},{color:2,cells:[[2,2],[2,3]]}]);
assert(S.verify(ex,S.solve(ex)));
const bad=JSON.parse(JSON.stringify(ex));bad.rowReq[0][0]++;assert.equal(S.solve(bad).status,'invalid');
const rotate=config(3,3,1,[],[],[{color:1,quantity:1,shape:[[0,0],[0,1]],rotate:true}],[{color:1,cells:[[0,0],[1,0]]}]);assert(S.verify(rotate,S.solve(rotate)));rotate.pieces[0].rotate=false;assert.equal(S.solve(rotate).status,'none');
assert.equal(S.rotations([[0,0],[0,1],[1,0],[1,1]],true).length,1);
const dup=config(3,3,1,[],[],[{color:1,quantity:2,shape:[[0,0],[0,1]],rotate:true}],[{color:1,cells:[[0,0],[0,1]]},{color:1,cells:[[2,1],[2,2]]}]);assert(S.verify(dup,S.solve(dup)));
let seed=49;function rnd(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>16)%n;}
for(let k=0;k<200;k++){const R=4,C=4,K=2,occ=new Set(),pieces=[],placed=[];for(let n=0;n<4;n++){let r=rnd(R),c=rnd(C),i=r*C+c;while(occ.has(i)){r=rnd(R);c=rnd(C);i=r*C+c;}const color=1+rnd(K);let cells=[[r,c]],shape=[[0,0]];for(const [dr,dc] of [[0,1],[1,0],[0,-1],[-1,0]]){let rr=r+dr,cl=c+dc;if(rr>=0&&cl>=0&&rr<R&&cl<C&&!occ.has(rr*C+cl)&&rnd(2)){cells.push([rr,cl]);shape.push([dr,dc]);break;}}for(const [a,b]of cells)occ.add(a*C+b);pieces.push({color,quantity:1,shape,rotate:true});placed.push({color,cells})}let cfg=config(R,C,K,[],[],pieces,placed),a=S.solve(cfg,{ms:3000});assert.equal(a.status,'found',JSON.stringify(cfg));assert(S.verify(cfg,a));}
console.log("PASS: fixed/obstacle, exact counts, rotations, duplicate pieces, 200 generated solvable configurations with independent verification.");
