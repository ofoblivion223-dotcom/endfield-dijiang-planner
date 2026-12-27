/** Exhaustive same-rarity/refinement equipment comparisons, using the
 * existing fixed-state compareHits entry point. This deliberately does not
 * choose a rotation, add DPS weights, infer an optimal timing, or alter the
 * source bundle. Candidate selection and ranking are separate layers. */
import {createHitSearchSession} from './hit-compare.mjs';
import {compactComparison as compact} from './compact-comparison.mjs';
import {createPerformanceSnapshotSession} from './performance-snapshot.mjs';
import {copy,gearTierCount,gearChoices,SLOT_TYPES,validateBuild} from './model.mjs';

const slots=[0,1,2,3];
const compareString=(a,b)=>a<b?-1:a>b?1:0;
const sameGear=(a,b)=>a===null&&b===null||!!a&&!!b&&a.key===b.key&&a.tier===b.tier;
const plainGear=g=>g===null?null:{key:g.key,tier:g.tier};
const gearToken=g=>g===null?'':JSON.stringify([g.key,g.tier]);
function emptyCounts(){return {raw:0,rawNoOp:0,unique:0,duplicate:0,baselineExcluded:0,enumerated:0,processed:0,success:0,failed:0,comparable:0,mainComparable:0,partialOnly:0,uncomparable:0,notCompared:0,skipped:0};}
function validateSide(bundle,target,side){
 if(!bundle?.operators?.[target]||!Array.isArray(side?.team)||side.team.length<1||side.team.length>4||new Set(side.team).size!==side.team.length||side.team[0]!==target||!side.builds)throw Error('比較対象を含む1〜4人の編成が必要です');
 for(const key of side.team)if(!bundle.operators[key]||!validateBuild(bundle,key,side.builds[key]))throw Error('編成または育成設定が無効です：'+key);
}
/** The game uses three worn pieces to activate each existing set bonus.
 * Return all set counts, including incomplete ones; not a claim that every
 * activated bonus is implemented in the calculator. */
export function gearSetCounts(bundle,gear){
 const counts=new Map();
 for(const g of gear){const set=g&&bundle.gear.pieces[g.key]?.set;if(set)counts.set(set,(counts.get(set)??0)+1);}
 return [...counts].sort(([a],[b])=>compareString(a,b)).map(([name,count])=>({name,count,required:3,active:count>=3}));
}
function setChanges(before,after){
 const a=new Map(before.map(x=>[x.name,x])),b=new Map(after.map(x=>[x.name,x]));
 return [...new Set([...a.keys(),...b.keys()])].sort(compareString).map(name=>({name,before:a.get(name)?.count??0,after:b.get(name)?.count??0,activated:!(a.get(name)?.active)&&!!b.get(name)?.active,deactivated:!!a.get(name)?.active&&!(b.get(name)?.active)})).filter(x=>x.before!==x.after||x.activated||x.deactivated);
}
function stateKey(bundle,gear,interchangeable){
 const row=gear.map(gearToken);
 if(interchangeable){const p=row.slice(2).sort(compareString);row[2]=p[0];row[3]=p[1];}
 return JSON.stringify(row);
}
function interchangeableKits(bundle,base){
 const a=base[2],b=base[3];
 return !!a&&!!b&&SLOT_TYPES[2]===SLOT_TYPES[3]&&a.tier===b.tier&&bundle.gear.pieces[a.key]?.rarity===bundle.gear.pieces[b.key]?.rarity;
}
function candidateOptions(bundle,build,i){
 const source=build.gear[i],typeCount=Object.values(bundle.gear.pieces).filter(g=>g.type===SLOT_TYPES[i]).length,eligible=gearChoices(bundle,i,build.elite),eligibleCount=eligible.length,excludedElite=typeCount-eligibleCount;
 if(!source)return {options:[],typeCount,eligibleCount,excludedElite,rarityCount:null,excludedRarity:null,excludedTier:null,excludedTierItems:[],reason:'基準装備が未設定のため、同レア度・同精密加工の条件を定義できません'};
 const piece=bundle.gear.pieces[source.key],rarity=eligible.filter(g=>g.rarity===piece?.rarity),rarityCount=rarity.length,excludedRarity=eligibleCount-rarityCount;
 const supportsTier=g=>Number.isInteger(source.tier)&&source.tier>=0&&source.tier<gearTierCount(g);
 const excludedTierItems=rarity.filter(g=>!supportsTier(g)).sort((a,b)=>compareString(a.key,b.key)).map(g=>({key:g.key,name:g.name??g.key,requestedTier:source.tier,availableTiers:gearTierCount(g),reason:'基準装備と同じ精密加工段階に対応するデータがありません'}));
 const options=rarity.filter(supportsTier).sort((a,b)=>compareString(a.key,b.key)).map(g=>({key:g.key,tier:source.tier}));
 const excludedTier=rarityCount-options.length;
 if(!options.some(g=>sameGear(g,source)))return {options:[],typeCount,eligibleCount,excludedElite,rarityCount,excludedRarity,excludedTier,excludedTierItems,reason:'基準装備が合法候補に含まれません'};
 return {options,typeCount,eligibleCount,excludedElite,rarityCount,excludedRarity,excludedTier,excludedTierItems,reason:null};
}
function proposal(bundle,base,gear,key,setsBefore){
 const changes=slots.filter(i=>!sameGear(base[i],gear[i])).map(slot=>({slot,before:plainGear(base[slot]),after:plainGear(gear[slot])}));
 const after=gearSetCounts(bundle,gear);
 return {id:'gear:'+encodeURIComponent(key),changes,setsBefore,setsAfter:after,setChanges:setChanges(setsBefore,after)};
}
/** Enumerate unique stat-equivalent slot configurations, not distinct item
 * inventory copies. If the two kit slots use the exact same rarity and
 * tier constraints, (X,Y) and (Y,X) are interchangeable for this engine.
 * Report the ordered search-space size and all excluded combinations. */
export function enumerateGearCandidates(bundle,{target,side,mode='single',slot=null}={}){
 const counts=emptyCounts(),issues=[],slotCounts=[];
 try{
  validateSide(bundle,target,side);
  if(!['single','accessories'].includes(mode))throw Error('検索方式が無効です');
  if(mode==='single'&&slot!==null&&!slots.includes(slot))throw Error('装備枠は0〜3で指定してください');
  if(mode==='accessories'&&slot!==null)throw Error('アクセサリー2枠検索では個別枠指定はできません');
  const build=side.builds[target],base=build.gear.map(plainGear),interchangeable=interchangeableKits(bundle,base);
  const setsBefore=gearSetCounts(bundle,base),baseKey=stateKey(bundle,base,interchangeable),unique=new Map();
  const requested=mode==='accessories'?[2,3]:slot===null?slots:[slot];
  const allowed=new Map();
  for(const i of requested){const r=candidateOptions(bundle,build,i);allowed.set(i,r.options);slotCounts.push({slot:i,type:SLOT_TYPES[i],rarity:base[i]?bundle.gear.pieces[base[i].key].rarity:null,tier:base[i]?.tier??null,legal:r.options.length,typeCount:r.typeCount,eligibleCount:r.eligibleCount,excludedElite:r.excludedElite,rarityCount:r.rarityCount,excludedRarity:r.excludedRarity,excludedTier:r.excludedTier,excludedTierItems:r.excludedTierItems,reason:r.reason});if(r.reason)issues.push({code:'slot-skipped',slot:i,reason:r.reason});}
  function add(gear){
   counts.raw++;
   if(gear.every((g,i)=>sameGear(g,base[i])))counts.rawNoOp++;
   const key=stateKey(bundle,gear,interchangeable),prior=unique.get(key);
   const changed=gear.reduce((n,g,i)=>n+(!sameGear(g,base[i])?1:0),0);
   if(prior){counts.duplicate++;if(changed>=prior.changed)return;}
   // Keep the representative requiring the fewest changes from the user's
   // current assignment rather than swapping two identical kit slots.
   unique.set(key,{gear:gear.map(plainGear),changed});
  }
  if(mode==='single'){
   for(const i of requested)for(const g of allowed.get(i)){const next=base.map(plainGear);next[i]=g;add(next);}
  }else if(allowed.get(2).length&&allowed.get(3).length){
   for(const a of allowed.get(2))for(const b of allowed.get(3))add([base[0],base[1],a,b]);
  }else issues.push({code:'pair-incomplete',reason:'両アクセサリー枠の基準装備を設定してください'});
  counts.unique=unique.size;
  if(unique.delete(baseKey))counts.baselineExcluded=1;
  const candidates=[...unique].sort(([a],[b])=>compareString(a,b)).map(([key,r])=>proposal(bundle,base,r.gear,key,setsBefore));
  counts.enumerated=candidates.length;counts.notCompared=candidates.length;counts.skipped=slotCounts.filter(r=>r.reason).length;
  return {ok:true,status:'enumerated',target,mode,slot,interchangeableKits:interchangeable,setsBefore,slotCounts,counts,issues,candidates,
   note:'同じレア度・同じ精密加工段階で比較。同じ装備を必要数所持していると仮定し、所持数／素材費用は制約に含めません。アクセサリー枠の入れ替えが同じ構成なら重複を除外します。'};
 }catch(e){return {ok:false,status:'invalid',target,mode,slot,counts,issues:[...issues,{code:'invalid-input',reason:e.message}],slotCounts,candidates:[],reason:e.message};}
}
/** Reconstruct B from the candidate and the exact original baseline. This
 * checks the public change descriptions again instead of trusting UI state. */
export function applyGearCandidate(bundle,side,target,candidate){
 validateSide(bundle,target,side);
 return reconstruct(bundle,side,target,candidate,(build,slot,after)=>candidateOptions(bundle,build,slot).options.some(g=>sameGear(g,after)));
}
function reconstruct(bundle,side,target,candidate,legal){
 if(!Array.isArray(candidate?.changes)||candidate.changes.length<1||candidate.changes.length>2||new Set(candidate.changes.map(x=>x.slot)).size!==candidate.changes.length)throw Error('装備変更候補が無効です');
 if(candidate.changes.length===2&&!candidate.changes.every(x=>x.slot===2||x.slot===3))throw Error('同時変更はアクセサリー2枠のみです');
 const next=copy(side),build=next.builds[target];
 for(const x of candidate.changes){
  if(!slots.includes(x.slot)||!x.before||!x.after||!sameGear(build.gear[x.slot],x.before)||sameGear(x.before,x.after))throw Error('比較元の装備が候補作成時と一致しません');
  if(!legal(build,x.slot,x.after))throw Error('同レア度・同精密加工の合法候補ではありません');
  build.gear[x.slot]=plainGear(x.after);
 }
 if(!validateBuild(bundle,target,build))throw Error('変更後の育成設定が無効です');
 return next;
}
const yieldTurn=()=>new Promise(resolve=>setTimeout(resolve,0));
const quantitative=r=>r.comparisonKind==='total'&&Number.isFinite(r.percent)||r.comparisonKind==='ratio-only'&&r.ratioProof?.kind==='exact'||r.comparisonKind==='range'&&r.ratioProof?.kind==='range';
function comparability(result){
 const main=result.rows.some(r=>!r.isPart&&quantitative(r));
 const any=main||result.rows.some(r=>r.comparisonKind==='partial'||r.isPart&&quantitative(r));
 return {main,any};
}
/** Compare each enumerated build via compareHits, without copying huge
 * internal stat-sheet/effect tables into thousands of retained results.
 * The selected candidate can always be reconstructed and compared again.
 * `maxCandidates` is optional, never silently applied, and produces a
 * visibly incomplete result. AbortSignal returns completed partial work. */
export async function searchGear(bundle,{target,side,conditions={},mode='single',slot=null,onProgress,signal,maxCandidates=null,batchSize=16,includePerformance=true}={}){
 const enumeration=enumerateGearCandidates(bundle,{target,side,mode,slot});
 if(!enumeration.ok)return enumeration;
 const {candidates:proposals,...meta}=enumeration,counts={...meta.counts};
 if(maxCandidates!==null&&(!Number.isInteger(maxCandidates)||maxCandidates<0)||!Number.isInteger(batchSize)||batchSize<1)return {...meta,ok:false,status:'invalid',reason:'検索上限または進捗間隔が無効です',candidates:[]};
 const snapshot=copy(side),shared=copy(conditions),candidates=[];
 const session=createHitSearchSession(bundle);bundle=session.bundle;
 const performanceSnapshot=includePerformance?createPerformanceSnapshotSession(bundle):null;
 // The enumeration and this immutable snapshot share the same fixed slot
 // rarity/tier/elite inputs. Every reconstructed change still validates the
 // original before/after slot and final build; the public API still validates
 // fresh candidates using candidateOptions again.
 const legalBySlot=new Map();
 const legalForSearch=(_build,slot,after)=>{
  if(!legalBySlot.has(slot))legalBySlot.set(slot,new Set(candidateOptions(bundle,snapshot.builds[target],slot).options.map(gearToken)));
  return legalBySlot.get(slot).has(gearToken(after));
 };
 const compare=session.fixedComparator({target,A:snapshot,conditions:shared});
 const baseline=compare(snapshot);
 if(!baseline.ok)return {...meta,ok:false,status:'invalid',reason:baseline.reason,baseline,candidates:[],counts};
 const baselinePerformance=includePerformance?performanceSnapshot(baseline,{target,bundle,A:snapshot,B:snapshot,conditions:shared}):undefined;
 const total=proposals.length,limit=maxCandidates===null?total:Math.min(total,maxCandidates);
 const progress=()=>{if(typeof onProgress==='function')onProgress({done:counts.processed,total,success:counts.success,failed:counts.failed,comparable:counts.comparable,mainComparable:counts.mainComparable,partialOnly:counts.partialOnly,limit});};
 let status='complete';progress();
 for(let i=0;i<limit;i++){
  if(signal?.aborted){status='aborted';break;}
  const proposal=proposals[i];let comparison,performance;
  try{const B=reconstruct(bundle,snapshot,target,proposal,legalForSearch);const full=compare(B);if(includePerformance)performance=performanceSnapshot(full,{target,bundle,A:snapshot,B,conditions:shared,baselineA:baselinePerformance.A});comparison=compact(full);}
  catch(e){comparison={ok:false,rows:[],reason:e.message,issuesA:[],issuesB:[],issueDelta:{common:[],added:[],removed:[]},ratioConditions:[]};}
  candidates.push({...proposal,comparison,...(includePerformance?{performance:performance??performanceSnapshot(null,{target,bundle,A:snapshot,B:null,conditions:shared,baselineA:baselinePerformance.A})}:{})});counts.processed++;
  if(comparison.ok){counts.success++;const c=comparability(comparison);if(c.any)counts.comparable++;else counts.uncomparable++;if(c.main)counts.mainComparable++;else if(c.any)counts.partialOnly++;}else counts.failed++;
  if(counts.processed%batchSize===0){progress();await yieldTurn();}
 }
 if(signal?.aborted&&counts.processed<total)status='aborted';else if(status==='complete'&&limit<total)status='limited';
 counts.notCompared=total-counts.processed;progress();
 return {...meta,ok:true,status,complete:status==='complete'&&counts.processed===total,baseline,...(includePerformance?{baselinePerformance}:{}),candidates,counts,conditions:shared};
}
