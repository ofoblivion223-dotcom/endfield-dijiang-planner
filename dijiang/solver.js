// Global heuristic roster search; duration enumeration is exact for a fixed assignment under this model.
(function(global){
const HOUR_USE=3600/50000, HOUR_REST=3600/30000;
function buffs(op){let o={};for(let [k,p1,v1,p2,v2] of op.skills){o[k]=op.stage>=p2?v2:op.stage>=p1?v1:0}return o}
function mul(n,bonus){return n?(1+.4*n)*(1+bonus/100):0}
const GROWTH_TYPES=['mineral','fungus','plant'];
// Each occupied cultivation slot receives only its category bonus. Shared base production
// makes the slot-weighted bonus algebraically identical to the slot-weighted speed.
function mixProfiles(rooms,ops){
 return rooms.map(room=>{
  if(room.key!=='mix')return null;
  if(room.id!=='growth'||!room.mix||typeof room.mix!=='object'||Array.isArray(room.mix)||Object.keys(room.mix).some(k=>!GROWTH_TYPES.includes(k))||
     GROWTH_TYPES.some(k=>!Object.prototype.hasOwnProperty.call(room.mix,k)||!Number.isInteger(room.mix[k])||room.mix[k]<0||room.mix[k]>9))
   throw new Error('培養室の混合枠数は各0〜9の整数で指定してください。');
  const total=GROWTH_TYPES.reduce((sum,k)=>sum+room.mix[k],0);
  if(total<1||total>9)throw new Error('培養室の混合枠数の合計は1〜9枠にしてください。');
  const active=GROWTH_TYPES.filter(k=>room.mix[k]>0);
  const single=active.length===1?active[0]:null;
  // Pure allocations use the exact original arithmetic and deterministic search path.
  const bonus=single?null:ops.map(op=>GROWTH_TYPES.reduce((sum,k)=>sum+(op.buff[k]||0)*room.mix[k],0)/total);
  return {mix:{...room.mix},total,single,bonus};
 });
}
function vals(team,key,loss,ops,weighted=null){let n=0,b=0,l=0,r=0;for(let id of team){if(id<0)continue;let v=ops[id].buff;n++;b+=weighted?weighted[id]:(v[key]||0);l+=v[loss]||0;r+=v.recovery||0}return {n,b,l,r,speed:mul(n,b)}}
function addMixDetails(out,room,profile,teamA,teamB,ops){
 if(!profile||!out?.a||!out?.b)return out;
 const aSpeeds={},bSpeeds={},typeAverages={};
 for(const k of GROWTH_TYPES){
  aSpeeds[k]=vals(teamA,k,room.loss,ops).speed;bSpeeds[k]=vals(teamB,k,room.loss,ops).speed;
  typeAverages[k]=(out.t*aSpeeds[k]+(24-out.t)*bSpeeds[k])/24;
 }
 const weighted=values=>GROWTH_TYPES.reduce((sum,k)=>sum+values[k]*profile.mix[k],0)/profile.total;
 return {...out,mix:{...profile.mix},a:{...out.a,speed:profile.single?out.a.speed:weighted(aSpeeds),typeSpeeds:aSpeeds},b:{...out.b,speed:profile.single?out.b.speed:weighted(bSpeeds),typeSpeeds:bSpeeds},average:profile.single?out.average:weighted(typeAverages),typeAverages};
}
function work(v,h){return v.n?HOUR_USE*(1-v.l/100)*h:0}
function recharge(h1,h2,ct,ra,rb){let a=Math.max(0,Math.min(h2,ct)-h1),b=h2-h1-a;return HOUR_REST*(a*(1+ra/100)+b*(1+rb/100))}
function feasible(v,h,rest,margin){if(!v.n)return true;let drain=work(v,h);return drain<=1-margin+1e-10 && drain<=rest+1e-10}
function evaluatePrepared(assignment,rooms,ops,buffer,split,profiles){
 const ca=vals(assignment[0],null,null,ops),cb=vals(assignment[1],null,null,ops);
 let ctlTimes=split==='12'? [12]:[11,12,13],best=null;
 for(const ct of ctlTimes){
  let ra=ca.r,rb=cb.r;
  if(!feasible(ca,ct,recharge(ct,24,ct,ra,rb),buffer)||!feasible(cb,24-ct,recharge(0,ct,ct,ra,rb),buffer))continue;
  let score=0,out=[],coverage=0;
  for(let i=1;i<rooms.length;i++){
   const room=rooms[i],profile=profiles[i],key=profile?.single||room.key,a=vals(assignment[2*i],key,room.loss,ops,profile?.bonus),b=vals(assignment[2*i+1],key,room.loss,ops,profile?.bonus);
   let opt=null;
   for(let t=split==='12'?12:3;t<=(split==='12'?12:21);t++){
    let restA=recharge(t,24,ct,ra,rb),restB=recharge(0,t,ct,ra,rb);
    if(!feasible(a,t,restA,buffer)||!feasible(b,24-t,restB,buffer))continue;
    let average=(t*a.speed+(24-t)*b.speed)/24,active=(a.n?t:0)+(b.n?24-t:0);
    // Positive coverage bonus means avoiding completely idle shifts; weight output preference still decides filler placement.
    let s=room.weight*average+(room.weight>0?0.12*active/24:0);
    if(!opt||s>opt.score+1e-10)opt={score:s,average,active,t,a,b,drainA:work(a,t),drainB:work(b,24-t),restA,restB};
   }
   if(!opt){score=-1e6;break}
   score+=opt.score;coverage+=opt.active;out.push(opt);
  }
  // The control cabin supports recovery; give a tiny bonus for staffed auto-rotation, not a fictitious production output.
  score+=0.005*((ca.n?1:0)+(cb.n?1:0));
  if(ops.length>=rooms.length*2){const missing=(ca.n?0:1)+(cb.n?0:1)+out.reduce((a,r)=>a+(r.a.n?0:1)+(r.b.n?0:1),0);score-=50*missing;}
  if(!best||score>best.score)best={score,control:{t:ct,a:ca,b:cb,drainA:work(ca,ct),drainB:work(cb,24-ct),restA:recharge(ct,24,ct,ra,rb),restB:recharge(0,ct,ct,ra,rb)},rooms:out,coverage};
 }
 return best||{score:-1e9,rooms:[],coverage:0}
}
function evaluate(assignment,rooms,ops,buffer=.02,split='auto',allowInactive=true){
 const profiles=mixProfiles(rooms,ops),out=evaluatePrepared(assignment,rooms,ops,buffer,split,profiles);
 if(profiles.some(Boolean))out.rooms=out.rooms.map((r,i)=>addMixDetails(r,rooms[i+1],profiles[i+1],assignment[2*i+2],assignment[2*i+3],ops));
 return out;
}
function optimize(params,progress){
 const ops=params.operators.map(o=>({...o,buff:buffs(o)})),rooms=params.rooms,buffer=params.buffer??.02,split=params.split||'auto';
 const profiles=mixProfiles(rooms,ops);
 const slots=rooms.flatMap(r=>[r.slots,r.slots]),n=slots.reduce((a,b)=>a+b,0),size=Math.max(n,ops.length);
 let seed=2166136261;for(let o of ops)seed=(Math.imul(seed^o.name.charCodeAt(0)^o.stage,16777619))>>>0;
 function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
 const unpack=(list)=>{let o=0;return slots.map(k=>{let a=list.slice(o,o+k);o+=k;return a})};
 function shuffled(){let x=Array.from({length:size},(_,i)=>i<ops.length?i:-1);for(let i=x.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x}
 function initial(){let x=Array(size).fill(-1),used=new Set(),offset=0;let ends=[];for(let k of slots){ends.push(offset);offset+=k} 
  // allocate one worker to all shifts first when possible, then fill empty slots by matching skills.
  const order=[...Array(slots.length).keys()].sort((a,b)=>a<2&&b<2?a-b:a<2?1:b<2?-1:rooms[Math.floor(b/2)].weight-rooms[Math.floor(a/2)].weight);
  const pick=(slot)=>{let ri=Math.floor(slot/2),r=rooms[ri],profile=profiles[ri],key=profile?.single||r.key,best=-1,score=-Infinity;for(let i=0;i<ops.length;i++){if(used.has(i))continue;let v=ops[i].buff,sc=(key==='recovery'?1.4*(v.recovery||0):(profile?.bonus?profile.bonus[i]:(v[key]||0))+.35*(v[r.loss]||0)) + rand()*.001;if(sc>score){score=sc;best=i}}return best}
  for(let step=0;step<Math.max(...slots);step++)for(let g of order){if(step>=slots[g])continue;const k=pick(g);if(k>=0){x[ends[g]+step]=k;used.add(k)}} 
  let u=ops.map((_,i)=>i).filter(i=>!used.has(i));for(let i=n;i<size;i++)x[i]=u.shift()??-1;return x;
 }
 const evaluateList=x=>evaluatePrepared(unpack(x),rooms,ops,buffer,split,profiles);
 let bestX=initial(),best=evaluateList(bestX),count=1;
 let starts=params.starts||6,it=params.iterations||3600;
 for(let r=0;r<starts;r++){
  let x=r===0?bestX.slice():r%2?shuffled():bestX.slice(),cur=evaluateList(x);
  if(r%2===0&&r>0)for(let k=0;k<Math.min(size,10);k++){let i=Math.floor(rand()*size),j=Math.floor(rand()*size);[x[i],x[j]]=[x[j],x[i]]}cur=evaluateList(x);
  for(let k=0;k<it;k++){
   let i=Math.floor(rand()*size),j=Math.floor(rand()*size);if(i===j||x[i]===x[j])continue;
   [x[i],x[j]]=[x[j],x[i]];let z=evaluateList(x);count++;
   let temp=.12*Math.pow(.005/.12,k/it);
   if(z.score>=cur.score || rand()<Math.exp((z.score-cur.score)/temp)){cur=z;if(z.score>best.score){best=z;bestX=x.slice()}}else [x[i],x[j]]=[x[j],x[i]]
  }
  if(progress)progress((r+1)/starts);
 }
 let teams=unpack(bestX),used=new Set(teams.flat().filter(i=>i>=0)),unused=ops.filter((_,i)=>!used.has(i));
 const out=rooms.map((r,i)=>({...r,...addMixDetails(i===0?best.control:best.rooms[i-1],r,profiles[i],teams[2*i],teams[2*i+1],ops),teamA:teams[2*i].filter(j=>j>=0).map(j=>ops[j]),teamB:teams[2*i+1].filter(j=>j>=0).map(j=>ops[j])}));
 return {score:best.score,rooms:out,unused,examined:count,coverage:best.coverage,scheme:'全体ヒューリスティック探索'};
}
const api={optimize,evaluate,buffs,mul,HOUR_USE,HOUR_REST};if(typeof module!=='undefined')module.exports=api;else global.DijiangSolver=api;
})(typeof self==='undefined'?globalThis:self);
