/**
 * Deterministic, bounded recall pass. Every legal gold layout is visited; final
 * ranks and effect applicability are assigned ONLY by evaluateBuilds.
 * This proxy is not a damage calculation or a proof of global optimality.
 */
import { gearChoices,gearTierCount } from './model.mjs';
import { evaluateHits } from './hit-compare.mjs';
import { defaultConditions } from './compare-state.mjs';
import { ELEMENTS,dmgBonusFor } from './engine/stats.js';
const attrNames=['Strength','Agility','Intellect','Will'];
const attrKeys=['STR','AGL','INT','WIL'];
const kinds=['Basic Attack','Battle Skill','Combo Skill','Ultimate'];
const metrics=['Critical Rate','Ultimate Gain Efficiency','Treatment Bonus','Arts Intensity','All Skill DMG',...kinds.map(k=>k+' DMG Bonus')];
const DIM=23; // 4 flat, 4 fractional, 9 metrics, 6 elements

// Keep a larger set of layouts for the combined objective than for marginal
// extrema. Charge bands avoid displacing a balanced layout by a specialist.
export const DEFAULT_RECALL=Object.freeze({axis:3,balance:8,band:3,conditional:4,bandWidth:.10});
const bounded=(value,max)=>Number.isInteger(value)&&value>=1&&value<=max;
function recallPolicy(overrides){
 const p={...DEFAULT_RECALL,...overrides};
 if(!bounded(p.axis,32)||!bounded(p.balance,64)||!bounded(p.band,32)||!bounded(p.conditional,32)||!(p.bandWidth>0&&p.bandWidth<=1))throw Error('不正な候補保持設定');
 return p;
}
function pack(piece,op,setIds){
 const tier=gearTierCount(piece)-1,v=new Float64Array(DIM);
 if(tier<0||!piece.stats.length)throw Error('精錬値を確認できません '+piece.key);
 for(const s of piece.stats){
  const value=s.values[tier];
  if(!Number.isFinite(value))throw Error('精錬値が欠けています '+piece.key);
  const stat=s.stat==='Main Attribute'?op.mainAttribute:s.stat==='Secondary Attribute'?op.subAttribute:s.stat;
  const ai=attrNames.indexOf(stat),mi=metrics.indexOf(stat);
  if(ai>=0)v[ai+(s.unit==='frac'?4:0)]+=value;
  else if(mi>=0)v[8+mi]+=value;
  else if(stat==='Arts DMG')for(let k=1;k<ELEMENTS.length;k++)v[17+k]+=value;
  else for(let k=0;k<ELEMENTS.length;k++)if(stat.includes('DMG')&&stat.includes(ELEMENTS[k]))v[17+k]+=value;
 }
 return {gear:{key:piece.key,tier},id:setIds.get(piece.set)??0,v};
}
function pairs(first,second){
 const result=[];
 for(let i=0;i<first.length;i++)for(let j=first===second?i:0;j<second.length;j++){
  const a=first[i],b=second[j],v=new Float64Array(DIM);
  for(let k=0;k<DIM;k++)v[k]=a.v[k]+b.v[k];
  result.push({v,i:a.id,j:b.id,shared:a.id===b.id?a.id:0,a:a.gear,b:b.gear});
 }
 return result;
}
function initialStats(bundle,build,op){
 const target=op.key,side={team:[target],builds:{[target]:{...structuredClone(build),gear:[null,null,null,null]}}};
 const sheet=evaluateHits(bundle,target,side,defaultConditions()).stats;
 return {base:attrKeys.map(k=>sheet?.attributes?.[k]??op.attributes[k]?.elite4_lv90??0),
  crit:sheet?.critRate??0.05,critDmg:sheet?.critDmg??0.5,charge:sheet?.ultGainEfficiency??0,
  heal:sheet?.treatmentBonus??0,arts:sheet?.artsIntensity??0,sheet};
}
function offsetsFor(op,sheet,variant){
 return kinds.map(kind=>{
  // Include every distinct attack element. A mixed-element skill is not
  // interchangeable with its majority element (e.g. physical + electric).
  const skills=op.skills.filter(s=>s.type===kind&&(!variant||!s.variant||s.variant===variant));
  const elements=[...new Set(skills.flatMap(s=>s.stats??[]).map(x=>x.element).filter(e=>ELEMENTS.includes(e)))];
  return elements.map(elem=>({elem,kind,index:17+ELEMENTS.indexOf(elem),
   base:1+(sheet?dmgBonusFor(sheet,{element:elem,skillType:kind,staggered:false}):0),
   critDmg:sheet?.critDmgBy?.bySkillType?.[kind]??0}));
 });
}
/**
 * Effect definitions are used only to increase recall. Each trigger gets a
 * separate prior-effect proxy, never a claim that the trigger is possible.
 * Unimplemented/unknown effects aren't invented. No combining distinct
 * triggers or pretending maximum uptime.
 */
function profileList(bundle,set,offsets){
 const applies=(bundle.effects?.entries??[]).filter(e=>e.source?.kind==='gear-set'&&e.source.name===set&&!e.stale&&e.confidence!=='unknown')
   .flatMap(e=>e.apply??[]).filter(a=>a.target==='self'||a.target==='team');
 const triggers=[...new Set(applies.filter(a=>a.trigger).map(a=>a.trigger))];
 return [null,...triggers].map(trigger=>{
  const effects=applies.filter(a=>!a.trigger||a.trigger===trigger);
  const num=stat=>effects.filter(a=>a.stat===stat&&Number.isFinite(a.value)&&!a.perAttribute).reduce((s,a)=>s+a.value,0);
  return {trigger,crit:num('crit_rate'),charge:num('ult_gain_eff'),heal:num('treatment'),arts:num('arts_intensity'),
   offsets:offsets.map(rows=>rows.map(p=>({...p,base:p.base+effects.filter(a=>a.stat==='dmg_bonus'&&Number.isFinite(a.value)&&!a.perAttribute&&
    (!a.skillType||a.skillType===p.kind)&&(!a.element||a.element===p.elem||a.element==='Arts'&&p.elem!=='Physical'))
    .reduce((s,a)=>s+a.value,0)})))};
 });
}
function makeTop(n){return {values:new Float64Array(n).fill(-Infinity),keys:new Int32Array(n).fill(-1),cutoff:-Infinity};}
function keep(top,score,key){
 // Enumeration is canonical ID order; exact ties retain earlier IDs.
 if(!(score>top.cutoff)||!Number.isFinite(score))return;
 let i=top.values.length-1;
 while(i>0&&score>top.values[i-1]){top.values[i]=top.values[i-1];top.keys[i]=top.keys[i-1];i--;}
 top.values[i]=score;top.keys[i]=key;top.cutoff=top.values[top.values.length-1];
}
function bandTop(bands,index,n){return bands[index]??(bands[index]=makeTop(n));}
// Compile the immutable skill/element shape once. The one- and two-element
// cases are the common paths, without building iterators in the hot loop.
function flatKind(rows,critDmg){
 const terms=rows.map(o=>({index:o.index,base:o.base,crit:critDmg+o.critDmg,leftBase:0}));
 return {terms,length:terms.length,t0:terms[0],t1:terms[1]};
}
function termDamage(o,atk,rate,power,critDmg,y,skills,xKind,yKind){
 const p=o.crit===critDmg?power:atk*(1+rate*o.crit);
 return p*(o.leftBase+y[o.index]+skills+xKind+yKind);
}
function kindDamage(kind,atk,rate,power,critDmg,y,skills,xKind,yKind){
 const n=kind.length;
 if(n===1)return termDamage(kind.t0,atk,rate,power,critDmg,y,skills,xKind,yKind);
 if(n===2)return Math.sqrt(termDamage(kind.t0,atk,rate,power,critDmg,y,skills,xKind,yKind)*
  termDamage(kind.t1,atk,rate,power,critDmg,y,skills,xKind,yKind));
 if(!n)return 0;
 let d=1;
 for(let i=0;i<n;i++)d*=termDamage(kind.terms[i],atk,rate,power,critDmg,y,skills,xKind,yKind);
 return Math.pow(d,1/n);
}
// Every axis has the same retention count. A flat typed buffer and a
// separate cutoff for each axis avoid following hundreds of millions of
// nested object/typed-array references on the hot rejected-candidate path.
function makeAxes(width,n){
 return {values:new Float64Array(width*n).fill(-Infinity),keys:new Int32Array(width*n).fill(-1),cutoffs:new Float64Array(width).fill(-Infinity)};
}
function keepAxes(axes,scores,key,n){
 const {values,keys,cutoffs}=axes;
 for(let k=0;k<scores.length;k++){
  const score=scores[k];
  if(!(score>cutoffs[k])||!Number.isFinite(score))continue;
  const first=k*n,last=first+n-1;
  let i=last;
  while(i>first&&score>values[i-1]){values[i]=values[i-1];keys[i]=keys[i-1];i--;}
  values[i]=score;keys[i]=key;cutoffs[k]=values[last];
 }
}
const validSet=piece=>piece.set||null;
/**
 * Candidate output shape preserved from Phase 8. `recall` exists for
 * deterministic validation sweeps, not as an end-user option.
 */
export function shortlist(bundle,build,{onProgress,recall}={}){
 const policy=recallPolicy(recall),op=bundle.operators[build.operatorKey];
 if(!op)throw Error('キャラクターを選んでください。');
 const gold=[0,1,2].map(slot=>gearChoices(bundle,slot,4).filter(p=>p.rarity===5)
   .sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0));
 const names=[null,...new Set(gold.flat().map(validSet).filter(Boolean))];
 const ids=new Map(names.map((n,i)=>[n,i]));
 const [gloves,armor,kits]=gold.map(gs=>gs.map(p=>pack(p,op,ids)));
 const left=pairs(gloves,armor),right=pairs(kits,kits),total=left.length*right.length;
 const {base,crit,critDmg,charge:baseCharge,heal:baseHeal,arts:baseArts,sheet}=initialStats(bundle,build,op);
 const main=attrNames.indexOf(op.mainAttribute),sub=attrNames.indexOf(op.subAttribute);
 if(main<0||sub<0)throw Error('参照能力値を確認できません');
 const forms=[...new Set(op.skills.map(s=>s.variant).filter(Boolean))];
 const intForm=forms.find(s=>s.includes('INT')),willForm=forms.find(s=>s.includes('WILL'));
 const formSplit=!!(intForm&&willForm);
 const formVariants=formSplit?[intForm,willForm]:[null];
 // Text only suggests additional attribute axes for recall. It cannot prove
 // that the operator supports teammates or that an effect activates.
 const descriptions=JSON.stringify([op.skills,op.talents]).replace(/Operator (Strength|Agility|Intellect|Will) \+/g,'');
 const support=attrNames.map((name,i)=>new RegExp('\\b('+name+'|'+attrKeys[i]+')\\b').test(descriptions));
 const attributes=[0,1,2,3].filter(k=>k===main||k===sub||support[k]);
 const hybrids=attributes.filter(k=>support[k]);
 const variantOffsets=formVariants.map(variant=>offsetsFor(op,sheet,variant));
 const relevantElements=ELEMENTS.map((e,k)=>k).filter(k=>variantOffsets.some(os=>os.some(rs=>rs.some(r=>r.index===17+k))));
 const width=11+attributes.length+2*hybrids.length+relevantElements.length;
 const buckets=variantOffsets.flatMap(offsets=>names.map(set=>{
   const profiles=profileList(bundle,set,offsets).map(p=>({...p,kinds:p.offsets.map(rows=>flatKind(rows,critDmg)),
    count:p.offsets.filter(rows=>rows.length).length}));
   return {
    // Marginal attack and utility axes, before activation.
    axes:makeAxes(width,policy.axis),
    profiles:profiles.map(profile=>({profile,balance:makeTop(profile.trigger?policy.conditional:policy.balance),
     focus:kinds.map(()=>makeTop(policy.axis)),bands:Object.create(null)}))
   };
 }));
 const a=new Float64Array(4),scores=new Float64Array(width);
 const attributeReads=[...new Set([...attributes,...(formSplit?[2,3]:[])])];
 const allProfiles=buckets.flatMap(b=>b.profiles.map(p=>p.profile));
 const allTerms=allProfiles.flatMap(p=>p.kinds.flatMap(k=>k.terms));
 const leftAttr=new Float64Array(8);
 // Charge has far fewer distinct right-pair values than physical pairs.
 // Precompute the exact power and band pointer once per left pair and
 // distinct charge value in the common no-set profile(s).
 const chargeValues=[],chargeIds=new Map();
 const rightCharge=new Int32Array(right.length);
 for(let r=0;r<right.length;r++){
  const value=right[r].v[9];
  if(!chargeIds.has(value)){chargeIds.set(value,chargeValues.length);chargeValues.push(value);}
  rightCharge[r]=chargeIds.get(value);
 }
 const freeProfiles=formVariants.map((_,i)=>buckets[i*names.length].profiles[0]);
 const chargeCaches=freeProfiles.map(()=>({factors:new Float64Array(chargeValues.length),bands:new Array(chargeValues.length)}));
 const kindScores=new Float64Array(4);
 let set=0;
 for(let l=0;l<left.length;l++){
  const row=left[l],x=row.v;
  // Retain the original left-to-right addition order, reusing only the
  // invariant prefix of each expression for this left pair.
  for(let k=0;k<4;k++){leftAttr[k]=base[k]+x[k];leftAttr[4+k]=1+x[4+k];}
  for(let k=0;k<allTerms.length;k++){const o=allTerms[k];o.leftBase=o.base+x[o.index];}
  const critLeft=crit+x[8],chargeLeft=1+baseCharge+x[9],healLeft=1+baseHeal+x[10],artsLeft=baseArts+x[11];
  for(let i=0;i<freeProfiles.length;i++){
   const p=freeProfiles[i],n=p.profile.count,cache=chargeCaches[i];
   if(!n)continue;
   for(let k=0;k<chargeValues.length;k++){
    const charge=chargeLeft+chargeValues[k]+p.profile.charge;
    cache.factors[k]=n===4?charge:Math.pow(charge,n/4);
    cache.bands[k]=bandTop(p.bands,Math.floor((charge-1+1e-9)/policy.bandWidth),policy.band);
   }
  }
  const prefix=l*right.length;
  for(let r=0;r<right.length;r++){
   const col=right[r],y=col.v,key=prefix+r;
   const id=row.shared&&(row.shared===col.i||row.shared===col.j)?row.shared:
    col.shared&&(col.shared===row.i||col.shared===row.j)?col.shared:0;
   if(id)set++;
   for(let i=0;i<attributeReads.length;i++){const k=attributeReads[i];a[k]=(leftAttr[k]+y[k])*(leftAttr[4+k]+y[4+k]);}
   const form=formSplit&&a[3]>a[2]?1:0;
   const bucket=buckets[id+form*names.length];
   const atk=1+.005*Math.floor(a[main])+.002*Math.floor(a[sub]);
   const charge0=chargeLeft+y[9],heal0=healLeft+y[10],skills=x[12]+y[12];
   let sum=0,rate=0,charge=0,heal=0,power=0;
   for(const p of bucket.profiles){
    const profile=p.profile;
    rate=Math.max(0,Math.min(1,critLeft+y[8]+profile.crit));
    power=atk*(1+rate*critDmg);
    charge=charge0+profile.charge;
    heal=heal0+profile.heal;
    let product=1,dmgSum=0;
    const n=profile.count,ks=profile.kinds;
    for(let k=0;k<4;k++){
     const kind=ks[k];
     if(!kind.length){kindScores[k]=0;continue;}
     const d=kindDamage(kind,atk,rate,power,critDmg,y,k?skills:0,x[13+k],y[13+k]);
     kindScores[k]=d;dmgSum+=d;product*=d;
     if(profile.trigger!==null)keep(p.focus[k],d,key);
    }
    // Rank-equivalent to geometric D^0.8*C^0.2, omitting constant
    // normalization factors; across n represented attack kinds.
    // Only the empty-set bucket has this prepared cache; any
    // other profile retains its original independent calculation.
    const cached=id===0&&profile.trigger===null?chargeCaches[form]:null;
    const balance=n?product*(cached?cached.factors[rightCharge[r]]:n===4?charge:Math.pow(charge,n/4)):0;
    keep(p.balance,balance,key);
    if(n){
     const top=cached?cached.bands[rightCharge[r]]:bandTop(p.bands,Math.floor((charge-1+1e-9)/policy.bandWidth),policy.band);
     keep(top,balance,key);
    }
    if(profile.trigger===null){
     sum=dmgSum;
     for(let k=0;k<4;k++)scores[k]=kindScores[k];
     scores[4]=dmgSum;
     scores[5]=dmgSum*(1+.40*(charge-1));
     scores[6]=dmgSum*charge;
     scores[7]=charge*100000+dmgSum;
     scores[8]=heal*100000+dmgSum;
     scores[9]=rate*100000+dmgSum;
     scores[10]=(artsLeft+y[11]+profile.arts)*100000+dmgSum;
     for(let k=0;k<attributes.length;k++)scores[11+k]=a[attributes[k]]*100000+sum;
     const offset=11+attributes.length;
     for(let k=0;k<hybrids.length;k++){
      scores[offset+k]=(1+a[hybrids[k]]/400)*charge*heal;
      scores[offset+hybrids.length+k]=charge*100000+a[hybrids[k]]+sum*.00001;
     }
     for(let k=0;k<relevantElements.length;k++){const e=relevantElements[k];scores[width-relevantElements.length+k]=power*(1+x[17+e]+y[17+e]+skills);}
     keepAxes(bucket.axes,scores,key,policy.axis);
    }
   }
  }
  if(onProgress&&(l%256===255||l===left.length-1))onProgress({done:(l+1)*right.length,total});
 }
 const candidates=[],countsBySet={};
 for(const [idx,bucket] of buckets.entries()){
  const kept=new Set(bucket.axes.keys);
  for(const p of bucket.profiles){for(const top of [p.balance,...p.focus,...Object.values(p.bands)])for(const key of top.keys)kept.add(key);}
  const name=names[idx%names.length],keys=[...kept].filter(key=>key>=0).sort((a,b)=>a-b);
  countsBySet[name??'none']=(countsBySet[name??'none']??0)+keys.length;
  for(const key of keys){
   const l=left[Math.floor(key/right.length)],r=right[key%right.length];
   candidates.push({gear:[l.a,l.b,r.a,r.b].map(g=>({...g})),set:name});
  }
 }
 return {candidates,counts:{set,free:total-set,kept:candidates.length,bySet:countsBySet}};
}
