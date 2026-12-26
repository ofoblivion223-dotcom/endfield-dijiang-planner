(function(root){
"use strict";
function shapeNorm(s){
  if(!Array.isArray(s)||s.length<1||s.length>25)throw Error("ピースのマスを1〜25個指定してください。");
  const points=s.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isInteger))throw Error("ピース形状が不正です。");return p.slice();});
  if(new Set(points.map(x=>x.join(","))).size!==points.length)throw Error("ピース内のマスが重複しています。");
  let minR=Math.min(...points.map(x=>x[0])),minC=Math.min(...points.map(x=>x[1]));
  return points.map(([r,c])=>[r-minR,c-minC]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
}
function rotations(shape,allowed){
  let s=shapeNorm(shape),seen=new Set(),out=[];
  for(let i=0;i<(allowed?4:1);i++){
    let k=JSON.stringify(s);if(!seen.has(k)){seen.add(k);out.push({shape:s,angle:90*i});}
    s=shapeNorm(s.map(([r,c])=>[c,-r]));
  }return out;
}
function prepare(raw){
 const R=Number(raw.rows),C=Number(raw.cols),K=Number(raw.colors);
 if(!Number.isInteger(R)||!Number.isInteger(C)||R<2||R>12||C<2||C>12||!Number.isInteger(K)||K<1||K>4)throw Error("盤面は2〜12行・列、色数は1〜4色にしてください。");
 if(!Array.isArray(raw.board)||raw.board.length!==R*C||raw.board.some(v=>!Number.isInteger(v)||v< -1||v>K))throw Error("盤面の入力が不正です。");
 const check=(a,n,max)=>{if(!Array.isArray(a)||a.length!==n||a.some(x=>!Array.isArray(x)||x.length!==K||x.some(v=>!Number.isInteger(v)||v<0||v>max)))throw Error("行・列の必要数を整数で指定してください。");return a.flat();};
 const row=check(raw.rowReq,R,C),col=check(raw.colReq,C,R),board=raw.board.slice(),rowCount=Array(R).fill(0),colCount=Array(C).fill(0),totalsR=Array(K).fill(0),totalsC=Array(K).fill(0),supplied=Array(K).fill(0);
 let occupied=0n;
 for(let r=0;r<R;r++)for(let k=0;k<K;k++)totalsR[k]+=row[r*K+k];
 for(let c=0;c<C;c++)for(let k=0;k<K;k++)totalsC[k]+=col[c*K+k];
 if(totalsR.some((v,k)=>v!==totalsC[k]))throw Error("色ごとの行合計と列合計が一致していません。");
 for(let i=0;i<board.length;i++){const v=board[i],r=Math.floor(i/C),c=i%C;
  if(v!==-1){rowCount[r]++;colCount[c]++;}
  if(v!==0)occupied|=1n<<BigInt(i);
  if(v>0){row[r*K+v-1]--;col[c*K+v-1]--;supplied[v-1]++;}
 }
 if(row.some(v=>v<0)||col.some(v=>v<0))throw Error("固定ブロックの色数が行または列の必要数を超えています。");
 for(let r=0;r<R;r++){let v=raw.rowReq[r].reduce((a,b)=>a+b,0);if(v>rowCount[r])throw Error((r+1)+"行目の必要数が使用可能なマス数を超えています。");}
 for(let c=0;c<C;c++){let v=raw.colReq[c].reduce((a,b)=>a+b,0);if(v>colCount[c])throw Error((c+1)+"列目の必要数が使用可能なマス数を超えています。");}
 if(!Array.isArray(raw.pieces)||raw.pieces.length>100)throw Error("ピースの入力が不正です。");
 const groups=raw.pieces.map((p,index)=>{
  const color=Number(p.color),quantity=Number(p.quantity);
  if(!Number.isInteger(color)||color<1||color>K||!Number.isInteger(quantity)||quantity<1||quantity>100)throw Error("ピースの色と数量を確認してください。");
  const shape=shapeNorm(p.shape);supplied[color-1]+=shape.length*quantity;
  return {id:index+1,color,quantity,shape,rotations:rotations(shape,p.rotate!==false),placements:[]};
 });
 if(totalsR.every(x=>x===0))throw Error("行列の必要数とピースを入力してください。");
 if(supplied.some((v,k)=>v!==totalsR[k]))throw Error("色ごとのピース＋固定ブロックの合計が必要数と一致していません。");
 return {R,C,K,board,row,col,occupied,groups,totalsR};
}
function solve(raw,options={}){
 const start=Date.now(),deadline=start+Math.min(30000,Math.max(50,Number(options.ms)||12000));
 let p;try{p=prepare(raw)}catch(e){return {status:"invalid",message:e.message,elapsed:Date.now()-start,nodes:0};}
 const {R,C,K,board,row,col,groups,occupied}=p;
 const bits=board.map((_,i)=>1n<<BigInt(i));
 for(const g of groups){
  for(const {shape,angle} of g.rotations){
   const h=1+Math.max(...shape.map(x=>x[0])),w=1+Math.max(...shape.map(x=>x[1]));
   for(let r=0;r<=R-h;r++)for(let c=0;c<=C-w;c++){
    let mask=0n,rc=new Map(),cc=new Map(),cells=[];
    for(const [dr,dc] of shape){let rr=r+dr,cl=c+dc,i=rr*C+cl;mask|=bits[i];cells.push(i);let ri=rr*K+g.color-1,ci=cl*K+g.color-1;rc.set(ri,(rc.get(ri)||0)+1);cc.set(ci,(cc.get(ci)||0)+1);}
    if((mask&occupied)!==0n||[...rc].some(([i,v])=>row[i]<v)||[...cc].some(([i,v])=>col[i]<v))continue;
    g.placements.push({mask,rc:[...rc],cc:[...cc],cells,r,c,angle,shape});
   }
  }
  if(g.placements.length<g.quantity)return {status:"none",message:"指定した盤面に置けないピースがあります。",elapsed:Date.now()-start,nodes:0};
 }
 const counts=groups.map(g=>g.quantity),lower=groups.map(()=>0),path=[];
 let nodes=0,timeout=false,solution=null;
 function fits(a,occ){return (a.mask&occ)===0n&&a.rc.every(([i,v])=>row[i]>=v)&&a.cc.every(([i,v])=>col[i]>=v);}
 function capacity(occ){
  for(let r=0;r<R;r++){let demand=0,free=0;for(let k=0;k<K;k++)demand+=row[r*K+k];for(let c=0;c<C;c++)if((occ&bits[r*C+c])===0n)free++;if(demand>free)return false;}
  for(let c=0;c<C;c++){let demand=0,free=0;for(let k=0;k<K;k++)demand+=col[c*K+k];for(let r=0;r<R;r++)if((occ&bits[r*C+c])===0n)free++;if(demand>free)return false;}
  return true;
 }
 function dfs(occ,left){
  if(solution||timeout)return;
  if((++nodes&63)===0&&Date.now()>=deadline){timeout=true;return;}
  if(left===0){if(row.every(x=>x===0)&&col.every(x=>x===0))solution=path.slice();return;}
  if(!capacity(occ))return;
  let gi=-1,options=null,best=Infinity;
  for(let j=0;j<groups.length;j++){
   if(!counts[j])continue;const g=groups[j],list=[];
   for(let i=lower[j];i<g.placements.length;i++){if(fits(g.placements[i],occ))list.push(i);}
   if(list.length<counts[j])return;
   let score=list.length-counts[j];
   if(score<best||(score===best&&gi>=0&&g.shape.length>groups[gi].shape.length)){best=score;gi=j;options=list;}
  }
  const g=groups[gi],old=lower[gi];counts[gi]--;
  for(const i of options){const a=g.placements[i];lower[gi]=i+1;for(const [idx,v] of a.rc)row[idx]-=v;for(const [idx,v] of a.cc)col[idx]-=v;
   path.push({group:g.id,color:g.color,row:a.r,col:a.c,angle:a.angle,shape:a.shape,cells:a.cells});
   dfs(occ|a.mask,left-1);
   path.pop();for(const [idx,v] of a.rc)row[idx]+=v;for(const [idx,v] of a.cc)col[idx]+=v;
   if(solution||timeout)break;
  }
  counts[gi]++;lower[gi]=old;
 }
 dfs(occupied,counts.reduce((a,b)=>a+b,0));
 if(!solution)return {status:timeout?"timeout":"none",nodes,elapsed:Date.now()-start};
 const serial=new Map();solution.sort((a,b)=>a.group-b.group||a.row-b.row||a.col-b.col);const resultGrid=board.map(v=>({color:Math.max(0,v),kind:v===-1?"blocked":v>0?"fixed":"empty",label:""}));
 for(const a of solution){const n=(serial.get(a.group)||0)+1;serial.set(a.group,n);a.label="P"+a.group+(groups[a.group-1].quantity>1?"-"+n:"");for(const i of a.cells)resultGrid[i]={color:a.color,kind:"piece",label:a.label};}
 return {status:"found",placements:solution,grid:resultGrid,nodes,elapsed:Date.now()-start};
}
function verify(raw,answer){
 let p;try{p=prepare(raw);}catch(e){return false;}
 if(answer.status!=="found")return false;
 const counts=p.groups.map(g=>g.quantity),b=p.board.slice(),row=p.row.slice(),col=p.col.slice();
 for(const a of answer.placements){const g=p.groups[a.group-1];if(!g||!counts[a.group-1]||a.color!==g.color)return false;counts[a.group-1]--;
  const rot=g.rotations.find(z=>z.angle===a.angle);if(!rot)return false;
  for(const [dr,dc] of rot.shape){let r=a.row+dr,c=a.col+dc;if(r<0||c<0||r>=p.R||c>=p.C)return false;let i=r*p.C+c;if(b[i]!==0)return false;b[i]=g.color;row[r*p.K+g.color-1]--;col[c*p.K+g.color-1]--;}
 }
 return counts.every(v=>v===0)&&row.every(x=>x===0)&&col.every(x=>x===0);
}
const api={shapeNorm,rotations,prepare,solve,verify};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CircuitSolver=api;
})(typeof self!=="undefined"?self:globalThis);
