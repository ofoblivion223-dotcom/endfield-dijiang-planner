/** Reverse gear suitability: compare one selected item against every pinned
 * template, using independent singleton builds; never rank across operators.
 * Templates are baselines, not assertions of optimal gear. */
import {copy,defaultBuilds,gearTierCount,SLOT_TYPES,validateBuild} from './model.mjs';
import {applyGearTemplate} from './templates.mjs';
import {gearSetCounts} from './gear-search.mjs';
import {createHitSearchSession} from './hit-compare.mjs';
import {compactComparison as compact} from './compact-comparison.mjs';
import {createRankingContext} from './gear-ranking.mjs';
const token=g=>g?JSON.stringify([g.key,g.tier]):'null';
const keyFor=gear=>JSON.stringify([token(gear[0]),token(gear[1]),...[token(gear[2]),token(gear[3])].sort()]);
const same=(a,b)=>token(a)===token(b);
function verifiedMaxTier(piece){
 if(!Array.isArray(piece?.stats)||!piece.stats.length)return null;
 const n=gearTierCount(piece);
 if(!Number.isInteger(n)||n<1||piece.stats.some(s=>!Array.isArray(s.values)||s.values.length!==n||!s.values.every(Number.isFinite)))return null;
 return n-1;
}
const yieldTurn=()=>new Promise(r=>setTimeout(r,0));
const countsInit=()=>({groups:0,groupsDone:0,ineligible:0,raw:0,duplicate:0,alreadyEquipped:0,noChange:0,enumerated:0,processed:0,failed:0,notCompared:0,update:0,'purpose-specific':0,'attribute-only':0,maintain:0,undetermined:0});
function setChanges(a,b){const aa=new Map(a.map(x=>[x.name,x])),bb=new Map(b.map(x=>[x.name,x]));return [...new Set([...aa.keys(),...bb.keys()])].sort().map(name=>({name,before:aa.get(name)?.count??0,after:bb.get(name)?.count??0,activated:!aa.get(name)?.active&&!!bb.get(name)?.active,deactivated:!!aa.get(name)?.active&&!bb.get(name)?.active})).filter(x=>x.before!==x.after||x.activated||x.deactivated);}
function normalizedTemplates(templates,bundle){
 const rows=Array.isArray(templates)?templates:templates?.templates;
 if(!Array.isArray(rows)||!rows.length)throw Error('装備テンプレートがありません');
 const seen=new Set(),out=[];
 for(const t of rows){if(!t?.id||!t.op||seen.has(t.id))throw Error('テンプレートIDが空または重複しています');seen.add(t.id);out.push({target:t.op,template:copy(t),id:t.id});}
 if(bundle.operators['Endministrator (male)']&&!rows.some(t=>t.op==='Endministrator (male)'))for(const t of rows.filter(t=>t.op==='Endministrator (female)')){const id=t.id+':male';if(seen.has(id))throw Error('管理人の別形態IDが重複しています');seen.add(id);out.push({target:'Endministrator (male)',template:copy(t),id});}
 return out;
}
export function enumerateReverseGearCandidates(bundle,{gearKey,templates}={}){
 const counts=countsInit(),groups=[];
 try{
  const piece=bundle.gear.pieces[gearKey];if(!piece||!SLOT_TYPES.includes(piece.type))throw Error('検索装備が無効です');
  const tier=verifiedMaxTier(piece);if(tier===null)throw Error('検索装備の最大精密加工データが不足しています');
  const rows=normalizedTemplates(templates,bundle);
  for(const x of rows){
   const {target,template,id}=x;const group={...x,side:null,status:'pending',reason:'',candidates:[],alreadyEquipped:false};groups.push(group);counts.groups++;
   try{
    if(!bundle.operators[target])throw Error('オペレーター定義がありません');
    const side={team:[target],builds:defaultBuilds(bundle,{team:[target]})};const base=applyGearTemplate(bundle,template,side.builds[target],'max');
    if(!base||!validateBuild(bundle,target,base))throw Error('テンプレ装備を基準育成に適用できません');
    if(base.gear.some(g=>!g||g.tier!==verifiedMaxTier(bundle.gear.pieces[g.key])))throw Error('基準装備の最大精密加工データが不足しています');
    side.builds[target]=base;group.side=side;
    if(piece.rarity>Math.min(5,base.elite+2))throw Error('基準昇進では選択装備を装備できません');
    const setA=gearSetCounts(bundle,base.gear),seen=new Map();
    group.alreadyEquipped=base.gear.some(g=>g?.key===gearKey);if(group.alreadyEquipped)counts.alreadyEquipped++;
    const selected={key:gearKey,tier};
    for(const slot of [0,1,2,3].filter(i=>SLOT_TYPES[i]===piece.type)){
     counts.raw++;const gear=copy(base.gear),before=gear[slot];gear[slot]=copy(selected);
     const afterBuild={...base,gear};if(!validateBuild(bundle,target,afterBuild))continue;
     const config=keyFor(gear),noChange=same(before,selected);
     if(noChange)counts.noChange++;
     if(seen.has(config)){seen.get(config).equivalentSlots.push(slot);counts.duplicate++;continue;}
     const setB=gearSetCounts(bundle,gear),record={id:id+':'+slot+':'+encodeURIComponent(gearKey),target,templateId:template.id,slot,equivalentSlots:[slot],changes:noChange?[]:[{slot,before,after:copy(selected)}],setsBefore:setA,setsAfter:setB,setChanges:setChanges(setA,setB),alreadyEquipped:group.alreadyEquipped,noChange,rarityBefore:before?bundle.gear.pieces[before.key]?.rarity:null,rarityAfter:piece.rarity,rarityChanged:!!before&&bundle.gear.pieces[before.key]?.rarity!==piece.rarity,status:noChange?'equipped':'pending'};
     if(noChange)record.decision={status:'equipped',label:'装備済み・変更なし',reason:'現在のテンプレートに同装備が既に装備されています'};
     seen.set(config,record);
    }
    group.candidates=[...seen.values()];counts.enumerated+=group.candidates.filter(c=>!c.noChange).length;
    if(!group.candidates.length)throw Error('選択装備の合法な装備枠がありません');
   }catch(e){group.status='ineligible';group.reason=e.message;counts.ineligible++;counts.groupsDone++;}
  }
  counts.notCompared=counts.enumerated;
  return {ok:true,status:'enumerated',gearKey,gear:copy(piece),tier,groups,counts,note:'各テンプレ単独編成・既定育成/武器 (A/B同一)・両装備を最大精密加工で比較します。レア度が異なる場合も別途明記し、所持個数は仮定します。既に装備済みと追加の補助装備は別判定です。'};
 }catch(e){return {ok:false,status:'invalid',reason:e.message,gearKey,groups,counts};}
}
/** Reconstruct exactly one legal replacement from the unchanged baseline. */
export function applyReverseGearCandidate(bundle,side,target,candidate){
 if(!side||side.team?.length!==1||side.team[0]!==target||candidate?.target!==target||!validateBuild(bundle,target,side.builds?.[target]))throw Error('基準編成が無効です');
 if(!Array.isArray(candidate.changes)||candidate.changes.length!==1)throw Error('変更のない候補は再計算不要です');
 const x=candidate.changes[0],p=bundle.gear.pieces[x.after?.key];
 if(![0,1,2,3].includes(x.slot)||x.slot!==candidate.slot||p?.type!==SLOT_TYPES[x.slot]||x.after.tier!==verifiedMaxTier(p)||!same(side.builds[target].gear[x.slot],x.before)||same(x.before,x.after))throw Error('基準装備または置換条件が一致しません');
 const out=copy(side);out.builds[target].gear[x.slot]=copy(x.after);
 if(!validateBuild(bundle,target,out.builds[target]))throw Error('置換後の装備が無効です');
 return out;
}
/** Runs the actual fixed-state engine once for each A/A template and each
 * distinct legal proposal. Counts are configuration counts; distinct people
 * exclude the duplicate admin form. No score or order across characters. */
export async function searchReverseGear(bundle,{gearKey,templates,conditions={},maintenance={set:true,charge:true,recovery:true},onProgress,signal,maxCandidates=null,batchSize=8}={}){
 const result=enumerateReverseGearCandidates(bundle,{gearKey,templates});if(!result.ok)return result;
 if(maxCandidates!==null&&(!Number.isInteger(maxCandidates)||maxCandidates<0)||!Number.isInteger(batchSize)||batchSize<1)return {...result,ok:false,status:'invalid',reason:'検索上限または進捗間隔が無効です'};
 const conditionsCopy=copy(conditions),maintenanceCopy=copy(maintenance),{counts,groups}=result;
 const session=createHitSearchSession(bundle);bundle=session.bundle;
 const {createPerformanceSnapshotSession}=await import('./performance-snapshot.mjs');
 const performanceSnapshot=createPerformanceSnapshotSession(bundle);
 const {classifyGearCandidate}=await import('./gear-purpose.mjs');
 const progress=()=>{if(typeof onProgress==='function')onProgress({done:counts.processed,total:counts.enumerated,groupsDone:counts.groupsDone,groupsTotal:counts.groups});};
 let status='complete';progress();
 for(const group of groups){
  if(group.status==='ineligible')continue;
  const {target,side}=group;
  if(group.candidates.every(c=>c.noChange)){group.status='complete';counts.groupsDone++;continue;}
  if(signal?.aborted||maxCandidates!==null&&counts.processed>=maxCandidates){status=signal?.aborted?'aborted':'limited';group.status=status;continue;}
  let baseline,context,baselinePerformance,compare;
  try{compare=session.fixedComparator({target,A:side,conditions:conditionsCopy});baseline=compare(side);context=createRankingContext(baseline);baselinePerformance=performanceSnapshot(baseline,{target,bundle,A:side,B:side,conditions:conditionsCopy});group.baseline=compact(baseline);group.baselinePerformance=baselinePerformance;}
  catch(e){group.baseline={ok:false,rows:[],reason:e.message};}
  for(const candidate of group.candidates){
   if(candidate.noChange)continue;
   if(signal?.aborted||maxCandidates!==null&&counts.processed>=maxCandidates){status=signal?.aborted?'aborted':'limited';group.status=status;continue;}
   try{
    if(!baseline?.ok)throw Error(group.baseline?.reason||'基準比較が成立しません');
    const B=applyReverseGearCandidate(bundle,side,target,candidate),comparison=compare(B);
    candidate.comparison=compact(comparison);candidate.performance=performanceSnapshot(comparison,{target,bundle,A:side,B,conditions:conditionsCopy,baselineA:baselinePerformance.A});
    if(!comparison.ok)throw Error(comparison.reason||'比較が成立しません');
    candidate.decision=classifyGearCandidate(context,candidate,{baselinePerformance,baselineComparison:baseline,maintenance:maintenanceCopy});
    if(!['update','purpose-specific','attribute-only','maintain','undetermined'].includes(candidate.decision?.status))throw Error('用途判定の結果が無効です');
    candidate.status='compared';
   }catch(e){candidate.status='failed';candidate.decision={status:'undetermined',label:'判定保留',reason:e.message};counts.failed++;}
   counts[candidate.decision.status]++;counts.processed++;
   if(counts.processed%batchSize===0){progress();await yieldTurn();}
  }
  if(group.status==='pending'){group.status='complete';counts.groupsDone++;}
 }
 counts.notCompared=counts.enumerated-counts.processed;
 if(counts.notCompared===0)status='complete';else if(signal?.aborted)status='aborted';
 const canonical=t=>t==='Endministrator (male)'?'Endministrator (female)':t;
 counts.distinctOperators=new Set(groups.map(g=>canonical(g.target))).size;
 const comparedGroups=groups.filter(g=>g.candidates.some(c=>c.status==='compared'));
 counts.attemptedGroups=groups.filter(g=>g.candidates.some(c=>c.status==='compared'||c.status==='failed')).length;counts.comparedGroups=comparedGroups.length;counts.distinctComparedOperators=new Set(comparedGroups.map(g=>canonical(g.target))).size;counts.ineligibleGroups=groups.filter(g=>g.status==='ineligible').length;
 counts.operatorKeys=new Set(groups.map(g=>g.target)).size;
 counts.uniqueNoChange=groups.reduce((n,g)=>n+g.candidates.filter(c=>c.noChange).length,0);
 counts.uniqueConfigurations=counts.enumerated+counts.uniqueNoChange;
 counts.distinctByDecision=Object.fromEntries(['update','purpose-specific','attribute-only','maintain','undetermined','equipped'].map(k=>[k,new Set(groups.filter(g=>g.candidates.some(c=>c.decision?.status===k)).map(g=>canonical(g.target))).size]));
 progress();return {...result,status,complete:status==='complete',conditions:conditionsCopy,maintenance:maintenanceCopy};
}
