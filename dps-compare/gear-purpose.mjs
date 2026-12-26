/** Phase6 purpose-only gear ranking. Reuses Phase5 fixed semantic rows and
 * comparison outcomes, never invents weighted scores or a rotation. Each
 * purpose is sorted separately and every maintenance condition is explicit. */
import {rankCandidates} from './gear-ranking.mjs';
export const PURPOSES=Object.freeze([
 {id:'recommend',label:'おすすめ装備',type:'recommend'},
 {id:'basic',label:'通常攻撃',type:'skill',kind:'BA'},
 {id:'battle',label:'戦技',type:'skill',kind:'BS'},
 {id:'combo',label:'連携技',type:'skill',kind:'CS'},
 {id:'ultimate',label:'必殺技',type:'skill',kind:'ULT'},
 {id:'charge',label:'必殺チャージ効率',type:'metric',metric:'ultimateGainEfficiency'},
 {id:'recovery',label:'回復効率',type:'metric',metric:'treatmentBonus'},
 {id:'attribute',label:'属性値',type:'metric'}
]);
export const ATTRIBUTES=Object.freeze(['STR','AGL','INT','WIL']);
export const DEFAULT_MAINTENANCE=Object.freeze({set:true,charge:true,recovery:true});
const MAINT_LABEL={set:'発動中のセット効果を維持',charge:'必殺チャージ効率を維持',recovery:'回復効率を維持'};
const arr=x=>Array.isArray(x)?x:[];
const num=x=>typeof x==='number'&&Number.isFinite(x);
const str=x=>typeof x==='string'?x:'';
const conf=new Set(['confirmed','inferred']);
const worst=xs=>xs.includes('unknown')?'unknown':xs.includes('inferred')?'inferred':'confirmed';
const close=(a,b)=>num(a)&&num(b)&&Math.abs(a-b)<=64*Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b));
const positive=x=>num(x)&&x>0&&x>64*Number.EPSILON*Math.max(100,Math.abs(x));
const reasonBlocked=reason=>({status:'blocked',reasonCode:'blocked',lower:null,upper:null,delta:null,unit:null,exact:false,confidence:'unknown',reason});
const resultValue=({lower,upper=lower,delta=null,unit,confidence,exact=true,reason='',a=null,b=null})=>{
 if(!num(lower)||!num(upper)||lower>upper||!conf.has(confidence))return reasonBlocked('目的値の根拠または範囲が未確定です');
 const improvement=positive(lower);
 return {status:improvement?'improvement':'non-improvement',reasonCode:improvement?'improvement':lower<0?'tradeoff':'no-improvement',a,b,lower,upper,delta,unit,confidence,exact,reason:reason||(!improvement&&positive(upper)?'上限では改善する可能性がありますが保証できません':!improvement?'保証された改善なし':'保証された改善')};
};
function family(r){
 const p=str(r.rowId??r.id).split('|');if(p.length!==6)return str(r.rowId??r.id);
 if(p[5].startsWith('part:'))p[5]='';
 return p.join('|');
}
function rowKey(r){return [r.id??r.rowId,r.name,r.kind,r.detail??null,r.measure??null,r.element??null,r.variant??null,!!r.isPart];}
const sameRow=(a,b)=>JSON.stringify(rowKey(a))===JSON.stringify(rowKey(b));
function isWholeRaw(r){
 if(r.isPart)return false;
 if(r.kind==='BA')return r.measure==='通常攻撃の全段合計'||r.measure==='必殺形態中の強化通常攻撃1セット（必殺発動そのものではない）';
 return !/初撃のみ|持続部分のみ|単位|1スタック分|1ヒット分|1段合計|発動時の直接ダメージ/.test(str(r.measure))&&(!/(?:^|\|)[1-9]\d*\|/.test(str(r.id))||/形態別の固定ダメージ/.test(str(r.measure)))&&['条件固定の技1回（直接ダメージ）','技1回','連携後の派生戦技1回（成立時）','形態別の固定ダメージ（通常時・必殺中は排他）'].includes(r.measure);
}
/** Fixed row selection for purpose: only same skill semantic group; whole
 * available supersedes its own components. Unknown whole allows explicitly
 * chosen known component, never arbitrary best part. A=0 is a known absolute
 * baseline if runtime supplies both zero values; unavailable is not zero. */
export function getPurposeOptions(context,baselineComparison,purpose){
 const p=PURPOSES.find(x=>x.id===purpose);
 if(p?.type!=='skill')return [];
 const options=arr(context?.perSkillRows).filter(r=>r.kind===p.kind).map(x=>({...x,baseline:x.baseline,scope:x.whole?'whole':'partial',zeroBase:false}));
 for(const r of arr(baselineComparison?.rows)){
  if(r.kind!==p.kind||options.some(x=>x.rowId===r.id)||r.a!==0||r.b!==0||!conf.has(r.comparisonConfidence)||r.comparisonKind!=='partial'&&r.comparisonKind!=='total')continue;
  // Phase4 A=0 is partial to the rate calculator. A finite zero and
  // same semantic direct component still supports an absolute difference.
  const whole=isWholeRaw(r);
  options.push({rowId:r.id,name:r.name,kind:r.kind,species:r.kind,measure:r.measure,detail:r.detail,element:r.element,variant:r.variant,isPart:!!r.isPart,baseline:r,whole,scope:whole?'whole':'partial',zeroBase:true});
 }
 const families=new Set(options.filter(x=>x.whole).map(family));
 return options.filter(x=>p.kind==='BA'?x.whole:x.whole||!families.has(family(x))).map(x=>({...x,requiresExplicitPart:!x.whole}));
}
function selectRow(context,baselineComparison,purpose,rowId){
 const options=getPurposeOptions(context,baselineComparison,purpose);
 if(rowId!=null){
  const chosen=options.find(x=>x.rowId===rowId);
  return chosen?{options,chosen}:{options,chosen:null,reason:'選択した技・形態・評価単位は基準の選択肢にありません'};
 }
 // A single known whole can be chosen automatically. A partial row is
 // always explicit even if unique; the user must consent to that unit.
 if(options.length===1&&options[0].whole)return {options,chosen:options[0]};
 return {options,chosen:null,reason:options.length?'評価する技・形態・部分を選択してください':'比較可能な基準技がありません'};
}
function metricRecord(performance,key){
 return performance?.comparisons?.[key]??null;
}
function metricKnown(r){
 return r&&r.status==='known'&&conf.has(r.confidence)&&num(r.a)&&num(r.b);
}
function metricValue(candidate,baselinePerformance,key){
 const r=metricRecord(candidate?.performance,key),base=metricRecord(baselinePerformance,key);
 if(!metricKnown(r)||!metricKnown(base)||!close(base.a,base.b)||!close(base.a,r.a))return reasonBlocked(r?.reason||base?.reason||'同じ基準の最終ステータスを確認できません');
 const points=key==='ultimateGainEfficiency'||key==='treatmentBonus';
 if(r.a<(points?-1:0)||r.b<(points?-1:0))return reasonBlocked('最終効率・属性値が不正です');
 // Raw final efficiency fractions: difference ×100 percentage points.
 const delta=(r.b-r.a)*(points?100:1);
 if(r.delta!=null&&(!num(r.delta)||!close(r.delta,r.b-r.a)))return reasonBlocked('最終値の差が不正です');
 return resultValue({lower:delta,delta,unit:points?'percentage-points':'attribute-points',confidence:worst([r.confidence,base.confidence]),a:r.a,b:r.b,reason:r.reason});
}
function setsMap(list){
 if(!Array.isArray(list))return null;
 const map=new Map();
 for(const s of list){
  if(!str(s?.name)||s.status!=null&&s.status!=='known'||map.has(s.name)||typeof s.active!=='boolean'||!Number.isSafeInteger(s.count)||s.count<0)return null;
  const stage=s.effectiveStage;
  if(!Number.isSafeInteger(stage)||stage<0||s.active&&(stage<=0||stage>s.count)||!s.active&&stage!==0)return null;
  map.set(s.name,{...s,stage});
 }
 return map;
}
function sameSetMap(a,b){
 if(!a||!b||a.size!==b.size)return false;
 return [...a].every(([k,v])=>b.get(k)?.stage===v.stage&&b.get(k)?.count===v.count);
}
function setMaintenance(candidate,baselinePerformance){
 const before=setsMap(candidate.performance?.A?.sets),after=setsMap(candidate.performance?.B?.sets);
 const baselineSets=baselinePerformance?.A?.sets;
 const reference=setsMap(baselineSets),referenceB=setsMap(baselinePerformance?.B?.sets);
 if(!before||!after||!reference||!referenceB||!sameSetMap(reference,referenceB)||!sameSetMap(before,reference))return {status:'unknown',reason:'基準装備と発動セット段階を確認できません',losses:[]};
 const losses=[];
 for(const [name,s] of before){
  if(!s.active)continue;
  const next=after.get(name);
  if(!next||next.stage<s.stage)losses.push({name,beforeStage:s.stage,afterStage:next?.stage??0,beforeCount:s.count,afterCount:next?.count??0});
 }
 return {status:losses.length?'lost':'kept',losses,reason:losses.length?losses.map(x=>x.name+' '+x.beforeStage+'→'+x.afterStage+'点効果').join(' / '):'発動中の既存セット効果段階を維持'};
}
export function maintenanceEvaluation(candidate,baselinePerformance,toggles={}){
 const flags={...DEFAULT_MAINTENANCE,...toggles};
 const out=[];
 for(const id of Object.keys(DEFAULT_MAINTENANCE)){
  const enabled=flags[id]===true;
  let r;
  if(id==='set')r=setMaintenance(candidate,baselinePerformance);
  else {
   const key=id==='charge'?'ultimateGainEfficiency':'treatmentBonus',v=metricValue(candidate,baselinePerformance,key);
   r=v.status==='blocked'?{status:'unknown',reason:v.reason,delta:null,confidence:'unknown'}:{status:v.lower<0?'lost':'kept',reason:v.lower<0?MAINT_LABEL[id]+'できません':MAINT_LABEL[id]+'できています',delta:v.delta,a:v.a,b:v.b,unit:v.unit,confidence:v.confidence};
  }
  out.push({id,label:MAINT_LABEL[id],enabled,...r});
 }
 return out;
}
function proofFromRank(entry,chosen,candidate){
 if(!entry)return reasonBlocked('候補の技比較結果がありません');
 const e=entry.skillEvaluation;
 if(e?.status!=='rankable')return reasonBlocked(e?.reason||'技比較が保留されています');
 const r=arr(candidate.comparison?.rows).find(x=>x.id===chosen.rowId);
 return resultValue({lower:e.lower,upper:e.upper,exact:e.exact,confidence:e.confidence,delta:r?.delta??null,unit:'percent',a:r?.a,b:r?.b,reason:e.reason});
}
function zeroSkill(chosen,candidate){
 const rows=arr(candidate.comparison?.rows).filter(r=>r.id===chosen.rowId),r=rows[0];
 if(!candidate.comparison?.ok||rows.length!==1||!sameRow(chosen.baseline,r)||r.a!==0||!num(r.b)||r.b<0||!conf.has(r.comparisonConfidence)||!['partial','total'].includes(r.comparisonKind))return reasonBlocked('基準0の同一技・同一条件の絶対値を確認できません');
 return resultValue({lower:r.b,delta:r.b,unit:'damage',a:0,b:r.b,confidence:r.comparisonConfidence,reason:'基準ダメージが0のため増加率ではなく絶対差'});
}
function recommendValue(entry){
 const e=entry?.evaluation;
 if(!e)return reasonBlocked('Phase5の比較結果がありません');
 if(e.status!=='rankable')return {status:e.reasonCode==='blocked'?'blocked':'non-improvement',reasonCode:e.reasonCode??'blocked',lower:e.minLower??null,upper:e.minUpper??null,delta:null,unit:'percent',confidence:e.confidence,exact:e.exact,reason:e.reason,improvedKinds:e.improvedKinds??[],improvedKindCount:e.improvedKindCount??0,perAttack:e.perAttack,perSpecies:e.perSpecies};
 return {...resultValue({lower:e.minLower,upper:e.minUpper,exact:e.exact,confidence:e.confidence,unit:'percent',reason:e.reason}),status:'improvement',reasonCode:'improvement',improvedKinds:e.improvedKinds,improvedKindCount:e.improvedKindCount,perAttack:e.perAttack,perSpecies:e.perSpecies};
}
function makeLookups(context,candidates,ranking){
 const r=ranking??rankCandidates(context,candidates);
 const all=new Map([...arr(r.ranked),...arr(r.unranked)].map(x=>[x.id,x]));
 const skill=new Map(arr(r.perSkill).map(p=>[p.rowId,new Map([...arr(p.ranked),...arr(p.nonImproving),...arr(p.unranked)].map(x=>[x.id,x]))]));
 return {ranking:r,all,skill};
}
function classifyResult(value,maintenance){
 const lost=maintenance.filter(x=>x.enabled&&x.status==='lost'),unknown=maintenance.filter(x=>x.enabled&&x.status==='unknown');
 if(value.status==='blocked')return {bucket:'blocked',reasonCode:'blocked',reason:value.reason,losses:lost,unknown};
 if(value.status!=='improvement')return {bucket:'nonImproving',reasonCode:value.reasonCode,reason:value.reason,losses:lost,unknown};
 if(unknown.length)return {bucket:'blocked',reasonCode:'blocked',reason:'有効な維持条件を確認できません：'+unknown.map(x=>x.label).join(' / '),losses:lost,unknown};
 if(lost.length)return {bucket:'outside',reasonCode:'maintenance-loss',reason:'維持条件外：'+lost.map(x=>x.label).join(' / '),losses:lost,unknown};
 return {bucket:'within',reasonCode:'improvement',reason:value.reason,losses:lost,unknown};
}
function compareCandidates(a,b,recommend){
 const x=a.purposeEvaluation,y=b.purposeEvaluation;
 return (recommend?(y.improvedKindCount??0)-(x.improvedKindCount??0):0)||(y.lower??-Infinity)-(x.lower??-Infinity)||arr(a.changes).length-arr(b.changes).length||String(a.id).localeCompare(String(b.id),'en');
}
function rankGroup(group,recommend){
 group.sort((a,b)=>compareCandidates(a,b,recommend));
 for(let start=0;start<group.length;){
  const first=group[start].purposeEvaluation;let end=start+1;
  while(end<group.length&&(!recommend||group[end].purposeEvaluation.improvedKindCount===first.improvedKindCount)&&close(group[end].purposeEvaluation.lower,first.lower))end++;
  const tied=group.slice(start,end).sort((a,b)=>arr(a.changes).length-arr(b.changes).length||String(a.id).localeCompare(String(b.id),'en'));
  group.splice(start,tied.length,...tied);start=end;
 }
 for(let i=0;i<group.length;i++)group[i]={...group[i],rank:i+1};
}
export function rankGearPurpose(context,candidates,{purpose='recommend',maintenance={},rowId,attribute='STR',baselinePerformance,baselineComparison,ranking}={}){
 const def=PURPOSES.find(p=>p.id===purpose),flags={...DEFAULT_MAINTENANCE,...maintenance};
 const group={within:[],outside:[],blocked:[],nonImproving:[]};
 const selected=def?.type==='skill'?selectRow(context,baselineComparison,purpose,rowId):{options:[],chosen:null};
 const invalid=!def?'未知の用途です':def.id==='attribute'&&!ATTRIBUTES.includes(attribute)?'属性を選択してください':selected.reason;
 const look=makeLookups(context,candidates,ranking);
 for(const c of arr(candidates)){
  const m=maintenanceEvaluation(c,baselinePerformance,flags);
  let value;
  if(invalid)value=reasonBlocked(invalid);
  else if(!c.comparison?.ok)value=reasonBlocked(c.comparison?.reason||'候補の比較が成立しません');
  else if(def.type==='recommend')value=recommendValue(look.all.get(c.id));
  else if(def.type==='metric')value=metricValue(c,baselinePerformance,def.metric??attribute);
  else if(selected.chosen.zeroBase)value=zeroSkill(selected.chosen,c);
  else value=proofFromRank(look.skill.get(selected.chosen.rowId)?.get(c.id),selected.chosen,c);
  const classification=classifyResult(value,m);
  const p={...value,valueStatus:value.status,status:classification.bucket,reasonCode:classification.reasonCode,reason:classification.reason,maintenance:m,losses:classification.losses,unknownMaintenance:classification.unknown};
  group[classification.bucket].push({...c,purposeEvaluation:p,evaluation:look.all.get(c.id)?.evaluation,otherAttacks:look.all.get(c.id)?.otherAttacks??[]});
 }
 rankGroup(group.within,purpose==='recommend');rankGroup(group.outside,purpose==='recommend');
 const improved=[...group.within,...group.outside,...group.blocked].filter(c=>c.purposeEvaluation.valueStatus==='improvement');
 const maintenanceCounts=Object.keys(DEFAULT_MAINTENANCE).map(id=>({id,label:MAINT_LABEL[id],enabled:flags[id]===true,
  kept:improved.filter(c=>c.purposeEvaluation.maintenance.some(x=>x.id===id&&x.status==='kept')).length,
  lost:improved.filter(c=>c.purposeEvaluation.maintenance.some(x=>x.id===id&&x.status==='lost')).length,
  unknown:improved.filter(c=>c.purposeEvaluation.maintenance.some(x=>x.id===id&&x.status==='unknown')).length}));
 return {...group,purpose,maintenance:flags,attribute:purpose==='attribute'?attribute:null,selectedRowId:selected.chosen?.rowId??null,options:selected.options.map(({baseline,...x})=>x),requiresSelection:!!selected.reason,reason:invalid??'',
  reference:{a:def?.type==='metric'?metricRecord(baselinePerformance,def.metric??attribute)?.a??null:selected.chosen?.baseline?.a??null,lower:0,upper:0,exact:true,unit:def?.type==='metric'?(purpose==='attribute'?'attribute-points':'percentage-points'):selected.chosen?.zeroBase?'damage':'percent',rankingReference:look.ranking.reference},
  summary:{total:arr(candidates).length,within:group.within.length,outside:group.outside.length,blocked:group.blocked.length,nonImproving:group.nonImproving.length,improvementCandidates:improved.length,maintenanceCounts,maintenanceCountNote:'改善候補に対する各維持条件の件数。複数条件の損失・不明は重複します。'}};
}

/** Independent reverse-search decision for one legal template/candidate.
 * Keep proven individual improvements even if overall status is withheld.
 * A missing baseline-unknown skill is not itself evidence of decline.
 * A candidate that has newly lost a fixed comparison is a blocker.
 */
export function classifyGearCandidate(context,candidate,{baselinePerformance,baselineComparison,maintenance={},ranking}={}){
 const look=makeLookups(context,[candidate],ranking);
 const m=maintenanceEvaluation(candidate,baselinePerformance,maintenance);
 const recommendation=recommendValue(look.all.get(candidate.id));
 const recommendationClass=classifyResult(recommendation,m);
 const purposes=[];
 if(candidate.comparison?.ok){
  for(const p of PURPOSES.filter(p=>p.type==='skill')){
   for(const opt of getPurposeOptions(context,baselineComparison,p.id)){
    const v=opt.zeroBase?zeroSkill(opt,candidate):proofFromRank(look.skill.get(opt.rowId)?.get(candidate.id),opt,candidate);
    purposes.push({purpose:p.id,rowId:opt.rowId,name:opt.name,scope:opt.scope,...v});
   }
  }
  for(const p of PURPOSES.filter(p=>p.metric)){
   const v=metricValue(candidate,baselinePerformance,p.metric);
   purposes.push({purpose:p.id,name:p.label,...v});
  }
  for(const attribute of ATTRIBUTES)purposes.push({purpose:'attribute',attribute,name:attribute,...metricValue(candidate,baselinePerformance,attribute)});
 }
 const positivePurposes=purposes.filter(x=>x.status==='improvement');
 const blockedPurposes=purposes.filter(x=>x.status==='blocked');
 const unknownMaintenance=m.filter(x=>x.enabled&&x.status==='unknown');
 const candidateFixedUnknown=arr(recommendation.perAttack).filter(x=>x.status!=='rankable');
 const newIssueReasons=arr(candidate.comparison?.issueDelta?.added); // caveat only; not itself a blocker
 let status,reason;
 if(!candidate.comparison?.ok){status='undetermined';reason=candidate.comparison?.reason||'候補比較が成立しません';}
 else if(recommendationClass.bucket==='within'){status='update';reason='固定評価で2攻撃種以上改善、全固定行非低下かつ有効な維持条件を満たす';}
 else if(unknownMaintenance.length||candidateFixedUnknown.length){status='undetermined';reason='有効な維持条件または基準で比較できていた攻撃の影響が未確定';}
 else if(positivePurposes.length){
  // Attribute-only means only that our known, comparable evaluated purposes
  // show no other gain; it must not erase baseline exclusions, unknown newly
  // affected effects or possible improvements where a ratio range spans zero.
  const fixedAttacks=arr(recommendation.perAttack);
  const practicalGain=positivePurposes.some(p=>p.purpose!=='attribute')||fixedAttacks.some(p=>p.status==='rankable'&&positive(p.lower));
  const nonAttributeUnknown=recommendation.status==='blocked'||blockedPurposes.some(p=>p.purpose!=='attribute')||
   purposes.some(p=>p.purpose!=='attribute'&&p.status==='non-improvement'&&positive(p.upper))||
   fixedAttacks.some(p=>p.status==='rankable'&&!positive(p.lower)&&positive(p.upper))||
   newIssueReasons.length>0;
  if(practicalGain){status='purpose-specific';reason='特定の用途で保証された改善があります。全体の更新条件は満たしていません。';}
  else if(nonAttributeUnknown){status='undetermined';reason='属性値の上昇を確認しましたが、他の性能への影響が未確定です。';}
  else {status='attribute-only';reason='比較できた範囲では属性値のみ上昇します。未対応の効果・未計算の技や支援全体は評価していません。';}
 }
 else if(blockedPurposes.length||recommendation.status==='blocked'||arr(context?.excluded).some(x=>!x.reason.includes('二重計上')&&!x.reason.includes('対象外')&&!x.reason.includes('ブレイク状態でのみ使用可能')&&x.comparisonKind!=='outside')){status='undetermined';reason='保証改善は確認できませんが、未確定の項目があり現状維持とは断定できません。';}
 else {status='maintain';reason='確認可能な目的・維持条件では改善候補を確認できません';}
 return {status,label:{update:'更新候補','purpose-specific':'用途次第','attribute-only':'属性値のみ',maintain:'現状維持',undetermined:'判定保留'}[status],reason,maintenance:m,recommendation,recommendationClass,positivePurposes,blockedPurposes,purposes,reference:{excluded:arr(context?.excluded),newIssueReasons}};
}
