// Global heuristic roster search; duration enumeration is exact for a fixed assignment under this model.
(function(global){
const HOUR_USE=3600/50000, HOUR_REST=3600/30000;
// The Endministrator cannot be assigned to the Dijiang. Keep the existing game
// data intact, but exclude this operator even from direct solver requests and
// custom records using the official Japanese/English name.
function isAssignable(op){
 const normalized=text=>String(text??'').normalize('NFKC').trim().toLowerCase();
 const name=normalized(typeof op==='string'?op:op?.name);
 return normalized(op?.id)!=='endministrator'&&!/^(管理人|endministrator)(?:\s*\((?:男|女|男性|女性|male|female|m|f)\))?$/.test(name);
}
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
 // Preserve the meaning of direct assignment indices while excluding the
 // ineligible record from the staffing threshold and every bonus calculation.
 const eligible=[],remap=ops.map(o=>isAssignable(o)?eligible.push(o)-1:-1);
 assignment=assignment.map(team=>team.map(i=>i<0?i:remap[i]));
 ops=eligible;
 const profiles=mixProfiles(rooms,ops),out=evaluatePrepared(assignment,rooms,ops,buffer,split,profiles);
 if(profiles.some(Boolean))out.rooms=out.rooms.map((r,i)=>addMixDetails(r,rooms[i+1],profiles[i+1],assignment[2*i+2],assignment[2*i+3],ops));
 return out;
}
function optimize(params,progress){
 const operators=params.operators.filter(isAssignable);
 if(!operators.length)throw new Error('配置可能なオペレーターがいません。');
 params={...params,operators};
 if(params.practical)return optimizePractical(params,progress);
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
// Practical collection model: daily repeating A/B schedule; all rates in base-work hours.
// Harvested amounts are long-run weekly averages (not a guaranteed first-week count).
const PRACTICAL_EPS=1e-9, MAX_STOP=10/60, MFG_CAP=[0,120,240,480];
const TYPE_LABEL={mineral:'鉱物',fungus:'菌類',plant:'晶植',clue:'手がかり'};
function practicalShift(v,h,rest,buffer,allowStop){
 if(!v.n)return {active:0,drain:0,stop:0};
 const perHour=HOUR_USE*(1-v.l/100),drain=perHour*h;
 if(drain<=1-buffer+PRACTICAL_EPS&&drain<=rest+PRACTICAL_EPS)return {active:h,drain,stop:0};
 // Buffer remains a constraint for ordinary work. The opt-in exception is ONLY
 // reaching zero at the very end of a production shift, and resting to full.
 if(allowStop&&perHour>0&&drain>=1-PRACTICAL_EPS&&rest>=1-PRACTICAL_EPS){
  const active=Math.min(h,1/perHour),stop=h-active;
  if(stop<=MAX_STOP+PRACTICAL_EPS)return {active,drain:Math.min(1,drain),stop};
 }
 return null;
}
function practicalGrowth(required,work1,work2,login){
 const total=work1+work2;
 if(total<=0)return {cycles:0,cycleHours:null};
 if(login===0){const cycles=7*total/required;return {cycles,cycleHours:168/cycles};}
 if(login===1){
  const days=Math.max(1,Math.ceil(required/total-PRACTICAL_EPS));
  return {cycles:7/days,cycleHours:days*24};
 }
 // Two 12h intervals repeat. A completion waits for the next login before a
 // new cycle is started. After each harvest only the next login phase matters.
 const work=[work1,work2],seen=new Map();let p=0,time=0,harvests=0;
 while(!seen.has(p)){
  seen.set(p,{time,harvests});
  const days=Math.max(0,Math.floor(required/total-PRACTICAL_EPS)),rem=required-days*total;
  const n=2*days+(rem<=work[p]+PRACTICAL_EPS?1:2);
  time+=n;harvests++;p=(p+n)%2;
 }
 const before=seen.get(p),intervals=time-before.time,count=harvests-before.harvests;
 return {cycles:14*count/intervals,cycleHours:12*intervals/count};
}
function practicalQueue(required,work1,work2,login,capacity){
 const x=(work1/required),y=(work2/required),total=x+y;
 if(total<=0)return 0;
 if(login===0)return 7*total;
 if(login===1){
  if(total>=capacity-PRACTICAL_EPS)return 7*capacity;
  if(total<=capacity-1+PRACTICAL_EPS)return 7*total;
  // At this throughput a completed queue periodically discards leftover
  // work. After a reset, the fraction accumulates to one before exactly cap.
  const n=Math.max(1,Math.ceil(1/(total-(capacity-1))-PRACTICAL_EPS));
  return 7*(capacity-1+1/n);
 }
 if(x>=capacity-PRACTICAL_EPS||y>=capacity-PRACTICAL_EPS)
  return 7*(Math.min(capacity,Math.floor(x+PRACTICAL_EPS))+Math.min(capacity,Math.floor(y+PRACTICAL_EPS)));
 if(Math.max(x,y)<=capacity-1+PRACTICAL_EPS)return 7*total;
 // Rare boundary: queue cap occurs periodically at one of two logins.
 // In between completions, unfinished fractional progress is carried.
 const vals=[x,y],seen=new Map();let phase=0,intervals=0,produced=0;
 while(!seen.has(phase)){
  seen.set(phase,{intervals,produced});let carry=0,hit=false;
  for(let i=0;i<256;i++){
   const work=carry+vals[phase],n=Math.min(capacity,Math.floor(work+PRACTICAL_EPS));
   produced+=n;intervals++;phase=1-phase;
   if(n===capacity){hit=true;break}carry=Math.max(0,work-n);
  }
  // No reset in 256 intervals: unconstrained long-run approximation, whose
  // lost fractional work at most once per 256 intervals is negligible (<1/256).
  if(!hit)return 7*total;
 }
 const before=seen.get(phase);
 return 14*(produced-before.produced)/(intervals-before.intervals);
}
function practicalConfig(rooms,practical){
 const login=practical.login;
 if(![0,1,2].includes(login))throw new Error('回収頻度は随時・1日1回・1日2回から選択してください。');
 const clues=[...new Set(practical.clues||[])];
 if(clues.some(k=>!Number.isInteger(k)||k<1||k>7))throw new Error('希望手がかりは1〜7から指定してください。');
 const configs=rooms.map((r,i)=>{
  if(i===0&&r.id==='control')return {kind:'control',items:[]};
  if(r.id==='growth'){
   let counts;
   if(r.key==='mix'){counts=r.mix;if(!counts||typeof counts!=='object'||GROWTH_TYPES.some(k=>!Number.isInteger(counts[k])||counts[k]<0||counts[k]>9))throw new Error('培養室の混合枠数は各0〜9の整数で指定してください。');}
   else {if(!GROWTH_TYPES.includes(r.key))throw new Error('培養対象が不正です。');counts={[r.key]:r.growthSlots??9};}
   const items=GROWTH_TYPES.filter(k=>counts[k]>0).map(k=>{
    const slots=counts[k],seconds=r.growthSeconds?.[k]??450000;
    if(!Number.isInteger(slots)||slots<1||slots>9||![62500,100000,220000,450000].includes(seconds))throw new Error('培養枠数・基礎培養時間を確認してください。');
    return {key:k,label:TYPE_LABEL[k],slots,hours:seconds/3600,yield:k==='plant'?3:1};
   });
   if(!items.length||items.reduce((s,x)=>s+x.slots,0)>9)throw new Error('培養室の合計枠数は1〜9枠です。');
   return {kind:'growth',items,total:items.reduce((s,x)=>s+x.slots,0)};
  }
  if(r.id==='reception')return {kind:'queue',items:[{key:'clue',label:'手がかり',hours:88000/3600,capacity:20}]};
  if(r.id==='mfg1'||r.id==='mfg2'){
   const {name,seconds,load}=r.recipe||{};
   if(typeof name!=='string'||!name||!Number.isFinite(seconds)||seconds<=0||!Number.isInteger(load)||load<1||load>MFG_CAP[r.slots])throw new Error('製造対象・基礎製造時間・必要容量を確認してください。');
   return {kind:'queue',items:[{key:r.key,label:name,hours:seconds/3600,capacity:Math.floor(MFG_CAP[r.slots]/load)}]};
  }
  throw new Error('未対応の船室です。');
 });
 return {login,clues,configs,allowStop:practical.allowStop===true};
}
function practicalRoom(room,config,a,b,t,shiftA,shiftB,login,clues){
 const hsA=shiftA.active,hsB=shiftB.active,firstA=Math.min(12,hsA),firstB=Math.max(0,Math.min(hsB,12-t));
 let normal=0,weekly=[],typeAverages={};
 for(const item of config.items){
  const sa=a.typeSpeeds?.[item.key]??a.speed,sb=b.typeSpeeds?.[item.key]??b.speed;
  const work1=firstA*sa+firstB*sb,work2=(hsA-firstA)*sa+(hsB-firstB)*sb;
  let perWeek,cycleHours;
  if(config.kind==='growth'){
   const q=practicalGrowth(item.hours,work1,work2,login);
   perWeek=q.cycles*item.slots*item.yield;cycleHours=q.cycleHours;
   normal+=item.slots/config.total*q.cycles*item.hours/168;
   typeAverages[item.key]=(work1+work2)/24;
  }else{
   perWeek=practicalQueue(item.hours,work1,work2,login,item.capacity);
   cycleHours=perWeek>0?168/perWeek:null;
   normal=perWeek*item.hours/168;
  }
  weekly.push({key:item.key,label:item.label,perWeek,cycleHours});
 }
 // Preference only, not a probability model. Same-type bonuses are never
 // added; one boosted type in a shift gets one vote.
 const clueCoverage=room.id==='reception'?{A:clues.filter(k=>a.clueMask&(1<<k)),B:clues.filter(k=>b.clueMask&(1<<k))}:null;
 const preference=clueCoverage?(clueCoverage.A.length*hsA+clueCoverage.B.length*hsB)/24:0;
 return {normal,weekly,typeAverages,clueCoverage,preference,average:(hsA*a.speed+hsB*b.speed)/24,active:hsA+hsB};
}
function practicalSearch(params,P,progress,referenceRooms=null){
 const ops=params.operators.map(o=>({...o,buff:buffs(o)})),rooms=params.rooms,buffer=params.buffer??.02,profiles=mixProfiles(rooms,ops);
 const slots=rooms.flatMap(r=>[r.slots,r.slots]),n=slots.reduce((a,b)=>a+b,0),size=n+ops.length,offsets=[];
 let p=0;const groupOf=[];for(let g=0;g<slots.length;g++){const s=slots[g];offsets.push(p);for(let j=0;j<s;j++)groupOf[p+j]=g;p+=s}
 let seed=2166136261;for(const o of ops)seed=(Math.imul(seed^o.name.charCodeAt(0)^o.stage,16777619))>>>0;
 function rand(){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
 const unpack=x=>slots.map((s,i)=>x.slice(offsets[i],offsets[i]+s))
 const teamCache=rooms.map(()=>new Map()),pairCache=rooms.map(()=>new Map());
 function stats(i,team,customOps=ops,cache=true){
  const ids=team.filter(j=>j>=0).sort((a,b)=>a-b),key=ids.join(',');
  const cached=cache&&teamCache[i].get(key);if(cached)return cached;
  const room=rooms[i],profile=profiles[i],kind=profile?.single||room.key;
  // Weighted arithmetic is exact for slots, but growth details retain each
  // category separately to evaluate the actual harvest rather than speed.
  let v=vals(ids,kind,room.loss,customOps,customOps===ops?profile?.bonus:null);
  if(room.id==='growth'){
   v.typeSpeeds={};
   const items=P.configs[i].items;
   for(const item of items)v.typeSpeeds[item.key]=vals(ids,item.key,room.loss,customOps).speed;
   v.speed=items.reduce((s,item)=>s+v.typeSpeeds[item.key]*item.slots,0)/P.configs[i].total;
  }
  v.clueMask=0;
  if(room.id==='reception')for(const id of ids)for(const k of P.clues)if(customOps[id].buff['clue'+k])v.clueMask|=1<<k;
  v.key=key;
  if(cache){if(teamCache[i].size>20000)teamCache[i].clear();teamCache[i].set(key,v);}
  return v;
 }
 function fixedRoom(i,a,b,t,ct,ra,rb){
  const room=rooms[i],restA=recharge(t,24,ct,ra,rb),restB=recharge(0,t,ct,ra,rb);
  const sa=practicalShift(a,t,restA,buffer,P.allowStop),sb=practicalShift(b,24-t,restB,buffer,P.allowStop);
  if(!sa||!sb)return null;
  const q=practicalRoom(room,P.configs[i],a,b,t,sa,sb,P.login,P.clues);
  const weight=Number.isFinite(room.weight)?room.weight:1;
  // Prefer the same yield with fewer people and less fatigue; no reward
  // for speed which is lost because the product waits for collection.
  const tie=-.0002*(a.n+b.n)-.00002*(a.n*sa.drain+b.n*sb.drain)+.00012*q.preference;
  const score=weight*q.normal+tie;
  return {...q,score,t,a,b,drainA:sa.drain,drainB:sb.drain,restA,restB,activeA:sa.active,activeB:sb.active,stopA:sa.stop,stopB:sb.stop};
 }
 function bestRoom(i,a,b,ct,ra,rb){
  const key=a.key+'|'+b.key+'|'+ct+'|'+ra+'|'+rb;
  const c=pairCache[i];if(c.has(key))return c.get(key);
  let best=null;
  for(let t=3;t<=21;t++){
   const cand=fixedRoom(i,a,b,t,ct,ra,rb);
   if(cand&&(!best||cand.score>best.score+1e-11))best=cand;
  }
  if(c.size>14000)c.clear();
  c.set(key,best);return best;
 }
 function evaluateList(x){
  const teams=unpack(x),vs=rooms.map((_,i)=>[stats(i,teams[2*i]),stats(i,teams[2*i+1])]),[ca,cb]=vs[0];
  let best=null;
  const missing=vs.reduce((s,[a,b])=>s+Number(!a.n)+Number(!b.n),0);
  for(const ct of [11,12,13]){
   const ra=ca.r,rb=cb.r,restA=recharge(ct,24,ct,ra,rb),restB=recharge(0,ct,ct,ra,rb);
   const sa=practicalShift(ca,ct,restA,buffer,false),sb=practicalShift(cb,24-ct,restB,buffer,false);
   if(!sa||!sb)continue;
   let score=-.0002*(ca.n+cb.n),coverage=0,out=[];
   // Keep all shifts staffed whenever sufficient roster exists. For smaller
   // rosters allow a partial assignment but prioritize coverage as a tie.
   score+=(ops.length>=rooms.length*2?-50:-.001)*missing;
   for(let i=1;i<rooms.length;i++){
    const z=bestRoom(i,vs[i][0],vs[i][1],ct,ra,rb);if(!z){score=-1e8;break}
    score+=z.score;coverage+=z.active;out.push(z);
   }
   if(out.length!==rooms.length-1)continue;
   const control={t:ct,a:ca,b:cb,drainA:sa.drain,drainB:sb.drain,restA,restB,activeA:sa.active,activeB:sb.active,stopA:0,stopB:0};
   if(!best||score>best.score+1e-11)best={score,coverage,control,rooms:out};
  }
  return best||{score:-1e9,rooms:[],coverage:0};
 }
 function initial(){
  const x=Array(size).fill(-1),used=new Set();
  const order=[...Array(slots.length).keys()].sort((a,b)=>a<2&&b<2?a-b:a<2?1:b<2?-1:(rooms[Math.floor(b/2)].weight||1)-(rooms[Math.floor(a/2)].weight||1));
  const pick=g=>{let i=Math.floor(g/2),room=rooms[i],best=-1,score=-Infinity;
   for(let j=0;j<ops.length;j++){if(used.has(j))continue;const v=ops[j].buff;let sc;
    if(i===0)sc=1.4*(v.recovery||0);
    else if(room.id==='growth')sc=P.configs[i].items.reduce((s,k)=>s+k.slots*(v[k.key]||0),0)/P.configs[i].total+.35*(v[room.loss]||0);
    else sc=(v[room.key]||0)+.35*(v[room.loss]||0)+(room.id==='reception'?.01*P.clues.filter(k=>v['clue'+k]).length:0);
    sc+=rand()*.001;if(sc>score){score=sc;best=j}
   }return best;
  };
  for(let k=0;k<Math.max(...slots);k++)for(const g of order){if(k>=slots[g])continue;let j=pick(g);if(j>=0){x[offsets[g]+k]=j;used.add(j)}}
  let k=n;for(let j=0;j<ops.length;j++)if(!used.has(j))x[k++]=j;return x;
 }
 function shuffled(){const x=Array.from({length:size},(_,i)=>i<ops.length?i:-1);for(let i=x.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x}
 const starts=params.starts||6,it=params.iterations||3600;
 let bestX=initial(),best=evaluateList(bestX),count=1;
 // The separately searched continuous-operation assignment is always a
 // practical search starting candidate, preventing a worse weighted score
 // merely because the two heuristic runs sampled different assignments.
 if(referenceRooms){
  const byId=new Map(ops.map((op,i)=>[op.id,i])),x=Array(size).fill(-1),used=new Set();
  for(let i=0;i<rooms.length;i++)for(const which of [0,1]){
   const group=2*i+which,team=referenceRooms[i][which===0?'teamA':'teamB'];
   team.forEach((o,j)=>{const k=byId.get(o.id);if(k!==undefined){x[offsets[group]+j]=k;used.add(k)}});
  }
  let k=n;for(let i=0;i<ops.length;i++)if(!used.has(i))x[k++]=i;
  const cand=evaluateList(x);count++;if(cand.score>best.score){best=cand;bestX=x}
 }
 for(let r=0;r<starts;r++){
  let x=r===0?bestX.slice():r%2?shuffled():bestX.slice(),cur=evaluateList(x);
  if(r>0&&r%2===0)for(let k=0;k<Math.min(n,10);k++){let i=Math.floor(rand()*n),j=Math.floor(rand()*size);[x[i],x[j]]=[x[j],x[i]]}
  cur=evaluateList(x);
  for(let k=0;k<it;k++){
   const i=Math.floor(rand()*n),j=Math.floor(rand()*size);
   if(i===j||x[i]===x[j]||(j<n&&groupOf[i]===groupOf[j]))continue;
   [x[i],x[j]]=[x[j],x[i]];const z=evaluateList(x);count++;
   const temp=.10*Math.pow(.0005/.10,k/it);
   if(z.score>=cur.score||rand()<Math.exp((z.score-cur.score)/temp)){cur=z;if(z.score>best.score){best=z;bestX=x.slice()}}else [x[i],x[j]]=[x[j],x[i]];
  }
  if(progress)progress((r+1)/starts);
 }
 // Finish with local greedy pruning: if an operator adds no recoverable
 // output and can be left unused, use the smaller staff instead.
 let changed=true,passes=0;
 while(changed&&passes++<3){changed=false;
  for(let i=0;i<n;i++){if(bestX[i]<0)continue;const j=bestX.findIndex((v,index)=>index>=n&&v<0);
   if(j<0)break;[bestX[i],bestX[j]]=[bestX[j],bestX[i]];const z=evaluateList(bestX);count++;
   if(z.score>best.score+1e-11){best=z;changed=true}else [bestX[i],bestX[j]]=[bestX[j],bestX[i]]
  }
 }
 let teams=unpack(bestX),used=new Set(teams.flat().filter(i=>i>=0)),unusedIndices=ops.map((_,i)=>i).filter(i=>!used.has(i));
 if(!best.control||best.rooms.length!==rooms.length-1||(ops.length>=rooms.length*2&&teams.some(t=>!t.some(j=>j>=0))))throw new Error('指定した条件で成立するシフトが見つかりませんでした。');
 const control=best.control;
 function sameOutput(z,candidate){
  return candidate&&candidate.weekly.length===z.weekly.length&&candidate.weekly.every((w,j)=>Math.abs(w.perWeek-z.weekly[j].perWeek)<1e-7)&&candidate.stopA<=z.stopA+PRACTICAL_EPS&&candidate.stopB<=z.stopB+PRACTICAL_EPS&&JSON.stringify(candidate.clueCoverage)===JSON.stringify(z.clueCoverage);
 }
 function annotate(i,which,j){
  const orig=ops[j],ids=teams[2*i+which],partner=teams[2*i+1-which],z=i===0?control:best.rooms[i-1];
  function equivalent(replacement,neutral){
   if(i===0)return (replacement.buff.recovery||0)===(orig.buff.recovery||0);
   const modified=neutral?ops.map((o,k)=>k===j?replacement:o):ops;
   const t=neutral?ids:ids.map(k=>k===j?replacement.index:k);
   const a=which===0?stats(i,t,modified,false):stats(i,partner,ops,false),b=which===0?stats(i,partner,ops,false):stats(i,t,modified,false);
   return sameOutput(z,fixedRoom(i,a,b,z.t,control.t,control.a.r,control.b.r));
  }
  if(!equivalent({...orig,buff:{}},true))return {...orig,freeSlot:false};
  const freeCandidates=unusedIndices.filter(k=>equivalent({...ops[k],index:k},false)).map(k=>ops[k].name);
  return {...orig,freeSlot:true,freeCandidates};
 }
 const out=rooms.map((room,i)=>{
  const z=i===0?control:best.rooms[i-1];
  const cleanV=({key,clueMask,...v})=>v;
  return {...room,...z,a:cleanV(z.a),b:cleanV(z.b),teamA:teams[2*i].filter(j=>j>=0).map(j=>annotate(i,0,j)),teamB:teams[2*i+1].filter(j=>j>=0).map(j=>annotate(i,1,j))};
 });
 return {score:best.score,rooms:out,unused:unusedIndices.map(k=>ops[k]),examined:count,coverage:best.coverage,scheme:'回収頻度を考慮した全体ヒューリスティック探索'};
}
function optimizePractical(params,progress){
 const P=practicalConfig(params.rooms,params.practical);
 // Separate exploration for the reference. Same roster, objective weights,
 // target clues, buffer; continuous operation (no fatigue-stop exception).
 const Ref={...P,login:0,allowStop:false},r=practicalSearch(params,Ref,p=>{if(progress)progress(p*.5)});
 const out=practicalSearch(params,P,p=>{if(progress)progress(.5+p*.5)},r.rooms);
 for(let i=1;i<out.rooms.length;i++){
  const room=out.rooms[i],base=r.rooms[i],sa={active:base.activeA,stop:base.stopA},sb={active:base.activeB,stop:base.stopB};
  const withMasks=(v,team)=>({...v,clueMask:P.clues.reduce((mask,k)=>team.some(o=>o.buff['clue'+k])?mask|(1<<k):mask,0)});
  const a=withMasks(base.a,base.teamA),b=withMasks(base.b,base.teamB);
  const same=practicalRoom(room,P.configs[i],a,b,base.t,sa,sb,P.login,P.clues);
  room.weekly=room.weekly.map((q,j)=>({...q,referencePerWeek:same.weekly[j].perWeek,referenceContinuousPerWeek:base.weekly[j].perWeek}));
 }
 out.referenceExamined=r.examined;out.examined+=r.examined;out.practical={login:P.login,allowStop:P.allowStop,clues:P.clues,weekly:'long-run-average',maxStopHours:MAX_STOP};
 return out;
}

const api={optimize,evaluate,isAssignable,buffs,mul,HOUR_USE,HOUR_REST,practicalGrowth,practicalQueue,practicalShift};if(typeof module!=='undefined')module.exports=api;else global.DijiangSolver=api;
})(typeof self==='undefined'?globalThis:self);
