/* Independent implementation of 5×5 moment balancing. Board: -1=blocked, 0=candidate, 1..6=fixed. */
(function(root){
"use strict";
const N=5, CENTER=2;
const projections=[(x,y)=>x,(x,y)=>y,(x,y)=>x+y,(x,y)=>x-y];
function normalize(raw) {
  if(!raw||!Array.isArray(raw.board)||raw.board.length!==25||!Array.isArray(raw.stock)||raw.stock.length!==6)throw Error("5×5の盤面と6種類の個数を入力してください。");
  const board=raw.board.map(Number),stock=raw.stock.map(Number);
  if(board.some(v=>!Number.isInteger(v)||v< -1||v>6)||stock.some(v=>!Number.isInteger(v)||v<0||v>25))throw Error("盤面または個数が不正です。");
  const fixed=[0,0,0,0,0,0],candidate=[];let sx=0,sy=0,actualFixed=0;
  for(let i=0;i<25;i++){const v=board[i],x=i%5-CENTER,y=Math.floor(i/5)-CENTER;if(v===0)candidate.push({i,x,y});if(v>0){fixed[v-1]++;actualFixed+=v;sx+=v*x;sy+=v*y;}}
  const remaining=stock.map((v,i)=>raw.includesFixed?v-fixed[i]:v);
  if(remaining.some(v=>v<0))throw Error("固定済みの風船が全体個数を超えています。");
  const n=remaining.reduce((a,b)=>a+b,0);
  if(n>candidate.length)throw Error("残りの風船が、配置できるマスより多くなっています。");
  if(n+fixed.reduce((a,b)=>a+b,0)===0)throw Error("風船の個数を入力してください。");
  const total=actualFixed+remaining.reduce((sum,v,i)=>sum+v*(i+1),0);
  if(raw.minLift!==""&&raw.minLift!=null){const v=Number(raw.minLift);if(!Number.isFinite(v)||!Number.isInteger(v)||v<0)throw Error("必要浮力は0以上の整数にしてください。");
    if(total<v)throw Error("浮力の合計が必要浮力に届いていません。");}
  return {board,remaining,candidate,sx,sy,total,fixed};
}
function solve(raw,options={}){
  const start=Date.now(),limit=Math.max(1,Math.min(100,Number(options.limit)||1)),deadline=start+Math.min(30000,Math.max(50,Number(options.ms)||8000));
  let p;try{p=normalize(raw);}catch(e){return {status:"invalid",message:e.message,solutions:[],complete:false,nodes:0,elapsed:Date.now()-start};}
  const {board,remaining,candidate,sx,sy,total}=p;
  const ordered=candidate.slice().sort((a,b)=>(Math.abs(b.x)+Math.abs(b.y))-(Math.abs(a.x)+Math.abs(a.y))||a.i-b.i);
  const size=ordered.length,counts=[size-remaining.reduce((a,b)=>a+b,0),...remaining],layout=board.slice(),solutions=[],dead=new Set();
  const suffix=Array.from({length:size+1},(_,i)=>projections.map(fn=>ordered.slice(i).map(pos=>fn(pos.x,pos.y)).sort((a,b)=>a-b)));
  let nodes=0,timeout=false,cap=false;
  function bounds(i,x,y){
    // Rearrangement inequality: any remaining placement lies between matched and reverse-matched projected sums.
    const weights=[];for(let v=0;v<7;v++)for(let j=0;j<counts[v];j++)weights.push(v);
    const target=[-x,-y,-(x+y),-(x-y)];
    for(let k=0;k<4;k++){
      const coords=suffix[i][k];let min=0,max=0;
      for(let j=0;j<weights.length;j++){max+=weights[j]*coords[j];min+=weights[j]*coords[coords.length-1-j];}
      if(target[k]<min||target[k]>max)return false;
    }
    return true;
  }
  function dfs(i,x,y){
    if(timeout||cap)return;
    if((++nodes&255)===0&&Date.now()>=deadline){timeout=true;return;}
    if(i===size){if(x===0&&y===0){solutions.push(layout.slice());if(solutions.length>=limit)cap=true;}return;}
    const key=i+"|"+counts.join(",")+"|"+x+"|"+y;
    if(dead.has(key))return;
    if(!bounds(i,x,y)){if(dead.size<250000)dead.add(key);return;}
    const pos=ordered[i],before=solutions.length;
    const values=[];for(let v=0;v<7;v++)if(counts[v])values.push(v);
    values.sort((a,b)=>{const q=v=>Math.abs(x+pos.x*v)+Math.abs(y+pos.y*v);return q(a)-q(b)||b-a;});
    for(const v of values){counts[v]--;layout[pos.i]=v;dfs(i+1,x+pos.x*v,y+pos.y*v);counts[v]++;layout[pos.i]=0;if(timeout||cap)break;}
    if(!timeout&&!cap&&solutions.length===before&&dead.size<250000)dead.add(key);
  }
  dfs(0,sx,sy);
  return {status:timeout?"timeout":solutions.length?"found":"none",solutions,complete:!timeout&&!cap,nodes,elapsed:Date.now()-start,total};
}
function validate(raw,layout){
  let p;try{p=normalize(raw);}catch(e){return {valid:false,message:e.message};}
  if(!Array.isArray(layout)||layout.length!==25)return {valid:false,message:"盤面の入力が不正です。"};
  const used=[0,0,0,0,0,0];let x=0,y=0,total=0;
  for(let i=0;i<25;i++){
    const v=Number(layout[i]),b=p.board[i];
    if(!Number.isInteger(v)||v< -1||v>6||(b!==0&&v!==b)||(b===0&&v<0))return {valid:false,message:"固定マスまたは配置不可マスが変更されています。"};
    if(b===0&&v>0)used[v-1]++;
    if(v>0){x+=(i%5-2)*v;y+=(Math.floor(i/5)-2)*v;total+=v;}
  }
  const remaining=p.remaining.map((v,i)=>v-used[i]);
  const valid=remaining.every(x=>x===0)&&x===0&&y===0;
  return {valid,x,y,total,remaining,message:valid?"すべての風船を使用し、上下左右のバランスが取れています。":remaining.some(x=>x<0)?"風船の使用数が在庫を超えています。":remaining.some(x=>x>0)?"まだ使用していない風船があります。":"上下左右のバランスが取れていません。"};
}
const api={normalize,solve,validate};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.BalloonSolver=api;
})(typeof self!=="undefined"?self:globalThis);
