/** Performance sheet projection, not a second calculator.
 * All metric values are read from the final compareHits side sheets.
 * Source metadata exists to disclose uncertainty, never to add a guessed
 * bonus or to estimate actual healing amounts / ultimate cast frequency. */
import {talentGate} from './engine/talents.js';

export const PERFORMANCE_METRICS=['ultimateGainEfficiency','treatmentBonus','STR','AGL','INT','WIL'];
const ATTR=['STR','AGL','INT','WIL'];
const ATTR_KEY={Strength:'STR',Agility:'AGL',Intellect:'INT',Will:'WIL',STR:'STR',AGL:'AGL',INT:'INT',WIL:'WIL'};
const ATTR_NAME={STR:'Strength',AGL:'Agility',INT:'Intellect',WIL:'Will'};
const cfg={ultimateGainEfficiency:{unit:'fraction-bonus',field:'ultGainEfficiency',gear:'Ultimate Gain Efficiency',stat:'ult_gain_eff'},treatmentBonus:{unit:'fraction-bonus',field:'treatmentBonus',gear:'Treatment Bonus',stat:'treatment'},...Object.fromEntries(ATTR.map(k=>[k,{unit:'points',field:k,stat:'attr',gear:ATTR_NAME[k]}]))};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const passive=a=>a.trigger==null&&a.stacks==null;
const unique=xs=>[...new Set(xs)];
const sorted=(a,b)=>a<b?-1:a>b?1:0;
function sourceRecords(bundle){
 if(!bundle||typeof bundle!=='object')return new Map();
 const map=new Map([...(bundle.effects?.entries??[]),...(bundle.hitCoverage?.entries??[])].map(e=>[e.id,e]));
 return map;
}
function metricAttrKeys(attribute,op){
 if(attribute==='MAIN'||attribute==='Main Attribute')return [ATTR_KEY[op?.mainAttribute]].filter(Boolean);
 if(attribute==='SUB'||attribute==='Secondary Attribute')return [ATTR_KEY[op?.subAttribute]].filter(Boolean);
 if(attribute==='ALL'||attribute==='All Attributes')return [...ATTR];
 return [ATTR_KEY[attribute]].filter(Boolean);
}
function appliesMetric(a,key,op){
 if(key==='ultimateGainEfficiency')return a.stat==='ult_gain_eff';
 if(key==='treatmentBonus')return a.stat==='treatment';
 return ['attr','attr_pct'].includes(a.stat)&&metricAttrKeys(a.attribute,op).includes(key);
}
// Explicit sheet-stat labels only. A skill's HP healing amount, treatment
// received, energy gained, SP return or cooldown is NOT a sheet-efficiency
// contribution. The source evidence below must also be active/relevant.
function explicitMetrics(text,op){
 if(typeof text!=='string')return [];
 const out=[];
 if(/\bUltimate (?:Energy )?(?:Gain|Charge) Efficiency\b|必殺チャージ(?:回復)?効率/i.test(text))out.push('ultimateGainEfficiency');
 if(/\b(?:HP )?Treatment Efficiency\b|\bTreatment Bonus\b|(?:治療|回復)効率/i.test(text)&&!/\bTreatment (?:received|taken)\b|被回復効率|被治療効率/i.test(text))out.push('treatmentBonus');
 if(/\b(?:Main|Primary) Attribute\s*\+|メイン能力値\s*\+/i.test(text))out.push(...metricAttrKeys('MAIN',op));
 if(/\bSecondary Attribute\s*\+|サブ能力値\s*\+/i.test(text))out.push(...metricAttrKeys('SUB',op));
 if(/\bAll Attributes\s*\+|全(?:属性|能力値)\s*\+/i.test(text))out.push(...ATTR);
 for(const [key,name]of Object.entries(ATTR_NAME))if(new RegExp('\\b'+name+'\\s*\\+','i').test(text))out.push(key);
 return unique(out);
}
// A performance-search session owns a frozen bundle. Reuse only the raw
// source text classifications and the unlock-dependent missing-source facts;
// all gear, effective stats, active effect and condition checks still run for
// each evaluated side. No module-global cache of mutable game data.
function metricsForText(text,op,cache){
 if(!cache||typeof text!=='string')return explicitMetrics(text,op);
 let rows=cache.text.get(op);
 if(!rows){rows=new Map();cache.text.set(op,rows);}
 if(!rows.has(text))rows.set(text,explicitMetrics(text,op));
 return rows.get(text);
}
function activeCondition(side,e,a,target){
 if(passive(a))return true;
 const actual=(side.active??[]).some(x=>x.owner===target&&x.stat===a.stat&&(x.id===e.group||x.id?.startsWith(e.group+'::'))&&(x.condition??null)===(a.trigger??null));
 return actual;
}
function selectedEffect(target,e,a,side,conditions){
 if(conditions?.mode==='none')return {selected:false};
 const owner=target,key=`${a.hitOptionGroup??e.group}::${a.trigger??'stack'}::${a.name??''}`;
 const selected=Number(conditions?.assumed?.[owner]?.[key]??0)>0;
 const option=(side.available??[]).find(o=>o.owner===owner&&o.id===key);
 return {selected,option};
}
function gearSource(bundle,build,key,op){
 const rows=[];
 for(const [i,g]of (build?.gear??[]).entries())if(g){const piece=bundle.gear?.pieces?.[g.key];if(!piece)continue;
  for(const s of piece.stats??[]){const matches=ATTR.includes(key)?metricAttrKeys(s.stat,op).includes(key):s.stat===cfg[key].gear;if(!matches)continue;
   // Exact selected row used by buildStats (no contribution filled here).
   const v=Array.isArray(s.values)&&s.values.length?s.values[Math.min(g.tier,s.values.length-1)]:null;
   rows.push({kind:'gear',key:g.key,name:piece.name??g.key,slot:i,stat:s.stat,tier:g.tier,value:finite(v)?v:null,unit:s.unit,confidence:finite(v)?'inferred':'unknown'});
  }
 }
 return rows;
}
function activeGilbertaTalent(build,bundle){
 const op=bundle.operators?.Gilberta;if(!build||!op)return false;
 if(build.elite<1)return false;
 const name='Messenger\'s Song';
 if(!(op.talents??[]).some(t=>t.name===name&&t.levels?.some(l=>/all allied guards, casters, and supporters gain Ultimate Gain Efficiency/i.test(l.text??''))))return false;
 try{return !build.talentNodes||talentGate(op,build.talentNodes)(name,1);}catch(_){return null;}
}
function missingMetricSources(op,build,maps,key,cache){
 const reasons=[];if(!op||!build)return reasons;
 const memoKey=cache?JSON.stringify([op.key,build.elite,build.potential,build.talentNodes??null,key]):null;
 if(cache?.missing.has(memoKey))return cache.missing.get(memoKey);
 const definitions=cache?cache.byOperator.get(op.key)??[]:[...maps.values()].filter(e=>e.operator===op.key);
 const gate=build.talentNodes?talentGate(op,build.talentNodes):()=>true;
 for(const talent of op.talents??[])for(const level of talent.levels??[]){
  const n=Number(/Elite (\d+)/.exec(level.condition??'')?.[1]??0);
  if(n>build.elite||!gate(talent.name,n)||!metricsForText(level.text,op,cache).includes(key))continue;
  if(!definitions.some(e=>e.source?.kind==='talent'&&e.source.name===talent.name&&e.source.condition===level.condition&&(e.requires?.elite??0)===n))reasons.push('解放済みのステータス関連素質に定義がありません：'+talent.name+'（'+level.condition+'）');
 }
 for(const p of op.potentials??[]){if(p.rank>build.potential||!metricsForText(p.text,op,cache).includes(key))continue;
  if(!definitions.some(e=>e.source?.kind==='potential'&&e.source.name===p.title&&e.requires?.potential===p.rank))reasons.push('解放済みのステータス関連潜在に定義がありません：'+p.title+'（'+p.rank+'）');
 }
 if(cache)cache.missing.set(memoKey,reasons);
 return reasons;
}
function uncertaintyFor(side,bundle,target,build,teamBuild,conditions,key,maps,cache,counts){
 const reasons=[],known=[],op=bundle.operators?.[target],active=side?.ratioEvidence?.activeEffects;
 if(!Array.isArray(active)){return {reasons:['最終ステータスの有効効果一覧が取得できません'],sources:known};}
 reasons.push(...missingMetricSources(op,build,maps,key,cache));
 // Stat-sheet warnings are typed; a missing weapon attack is not a missing
 // treatment/charge modifier, and absent gear is an explicit zero input.
 for(const w of side.stats?.warnings??[])if(w.code==='statsGearStatUnparsed'){
  const matching=ATTR.includes(key)?metricAttrKeys(w.stat,op).includes(key):w.stat===cfg[key].gear;
  if(matching||!['statsNoGear','statsNoWeapon','statsNoWeaponAtk'].includes(w.code)&&!metricsForText(w.stat,op,cache).length&&!Object.values(cfg).some(x=>x.gear===w.stat)&&!ATTR_KEY[w.stat]){
   // Unknown gear-stat category is genuinely ambiguous; known unrelated
   // damage/HP/defense categories do not make efficiency unavailable.
   if(matching||! /DMG|Damage|Attack|HP|Intensity|Stagger|Critical|Cooldown|DEF|Resistance|Reduction/i.test(w.stat??''))reasons.push('装備ステータスを解釈できません：'+(w.stat??'不明'));
  }
 }
 for(const e of active){
  const source=maps.get(e.id)??e,layout=source.apply??[],applies=(e.apply??[]).filter(a=>appliesMetric(a,key,op));
  const sourceMetrics=metricsForText(source.text??e.text,op,cache);
  // Exact source exception: ambiguous MAIN vs all attributes must not be
  // represented by either one silently. The other HP effect is separate.
  if(e.id==='weapon.freedom-to-proselytize.medicant-redemption-of-faith'&&e.unmodeled&&ATTR.includes(key)){reasons.push('常時能力値のメイン／全属性区分が未検証：'+e.id);continue;}
  const potentialMetric=layout.some(a=>appliesMetric(a,key,op))||sourceMetrics.includes(key);
  if(e.stale&&potentialMetric){reasons.push('ステータス関連の効果がデータ更新に未追従：'+e.id);continue;}
  for(const a of applies){
   const on=activeCondition(side,e,a,target),selection=selectedEffect(target,e,a,side,conditions);
   if(on){
    known.push({kind:'effect',id:e.id,name:e.source?.name??e.id,stat:a.stat,attribute:a.attribute??null,trigger:a.trigger??null,value:finite(a.value)?a.value:null,unit:a.unit,confidence:e.hitAnnotation?.passiveConfidence??e.confidence??'unknown'});
    if(!finite(a.value)||e.confidence==='unknown'&&e.hitAnnotation?.passiveConfidence!=='inferred')reasons.push('有効なステータス効果の倍率が未確定：'+e.id);
   }else if(selection.selected&&(!selection.option||selection.option.disabled&&!selection.option.reason?.includes('満たさない')))reasons.push('選択済みのステータス効果を確定できません：'+e.id);
  }
  // Missing sheet-stat term in a partial record is NOT zero. Distinguish
  // missing runtime trigger from an independent already implemented static
  // stat (e.g., Catastrophe SP and LYNX protection are not missing bonuses).
  if(potentialMetric&&!applies.length&&(e.unmodeled||e.stale||e.confidence==='unknown')){
   if(e.id==='weapon.golden-age.pursuit-great-hero'&&key==='treatmentBonus'){
    const selected=conditions?.mode!=='none'&&Object.entries(conditions?.assumed?.[target]??{}).some(([k,v])=>Number(v)>0&&/Combo Skill|treatment:other@Combo/i.test(k));
    if(selected)reasons.push('連携命中後の回復効率は未実装・先行発動状態未確定：'+e.id);
   }else if(e.id.startsWith('gilberta.talent.messenger-s-song.')||e.id==='gilberta.potential.quick-gentle-steps.p3'){
    if(key==='ultimateGainEfficiency'&&['Guard','Caster','Supporter'].includes(op?.class))reasons.push('対象クラスの必殺チャージ効率支援が未実装：'+e.id);
   }else reasons.push('原文のステータス効果が最終シートに未反映：'+e.id);
  }
  if((e.unmodeled||e.stale)&&!potentialMetric&&!e.scope?.impact&&(!source.text||/^\s*\?+\s*$/.test(source.text)))reasons.push('未定義効果のステータス影響を限定できません：'+e.id);
 }
 // Gilberta's unconditional class-limited charge buff is described in the
 // source but absent from the direct-hit sheet, including when she is the
 // target. Never silently add +7 / +5 or conflate it with SP energy gains.
 if(key==='ultimateGainEfficiency'&&['Guard','Caster','Supporter'].includes(op?.class)&&teamBuild?.team?.includes('Gilberta')&&target!=='Gilberta'){
  const open=activeGilbertaTalent(teamBuild.builds?.Gilberta,bundle);
  if(open!==false)reasons.push('味方ギルベルタの対象クラス限定・必殺チャージ効率効果が最終シートに未実装です');
 }
 // Missing layout is rare in the reviewed version. Identify relevant raw
 // component/active set descriptions wherever possible instead of blocking
 // every metric on an unrelated damage-only residual.
 const weapon=bundle.weapons?.[build?.weaponKey];
 if(weapon)for(const c of weapon.components??[]){
  if(!metricsForText(c.textTemplate,op,cache).includes(key))continue;
  if(!active.some(e=>e.source?.kind==='weapon'&&e.item===weapon.key&&e.component===c.key))reasons.push('ステータス関連の武器効果定義がありません：'+c.key);
 }
 for(const [name,count]of counts)if(count>=3){const info=bundle.gear?.sets?.[name];
  if(info&&metricsForText(info.text,op,cache).includes(key)&&!active.some(e=>e.source?.kind==='gear-set'&&e.item===name))reasons.push('ステータス関連のセット効果定義がありません：'+name);
 }
 return {reasons:unique(reasons),sources:known};
}
function gearCounts(bundle,build){const map=new Map();for(const g of build?.gear??[]){const name=g&&bundle.gear?.pieces?.[g.key]?.set;if(name)map.set(name,(map.get(name)??0)+1);}return [...map].sort(([a],[b])=>sorted(a,b));}
function setSnapshot(bundle,side,build,counts){
 return counts.map(([name,count])=>{
  const info=bundle.gear?.sets?.[name],noEffect=info?.text?.trim()==='No Set Effects',known=!!info&&info.effectKnown===true;
  const active=count>=3&&known&&!noEffect,effectiveStage=known?(active?3:0):null;
  const defs=(side?.ratioEvidence?.activeEffects??[]).filter(e=>e.source?.kind==='gear-set'&&e.item===name);
  const effectStatus=noEffect?'no-effect':!known?'unavailable':!active?'inactive':!defs.length?'unavailable':defs.some(e=>e.stale||e.unmodeled||e.confidence==='unknown')?'partial':'modeled';
  return {name,count,required:3,active,effectiveStage,status:known?'known':'unavailable',effectStatus,
   reason:noEffect?'原文にセット効果なし':!known?'セット効果の段階定義を確認できません':effectStatus==='partial'||effectStatus==='unavailable'?'装備数に基づく発動段階。効果処理には未実装部分があります':'装備数に基づく発動段階',
   sources:defs.map(e=>({id:e.id,confidence:e.confidence??'unknown',unmodeled:e.unmodeled??null}))};
 });
}
function oneSide(resultSide,bundle,target,side,conditions,maps,cache){
 const stats=resultSide?.stats,build=side?.builds?.[target],op=bundle?.operators?.[target],metrics={};
 const counts=bundle&&build?gearCounts(bundle,build):[];
 for(const key of PERFORMANCE_METRICS){
  const v=ATTR.includes(key)?stats?.attributes?.[key]:stats?.[cfg[key].field];
  const m={unit:cfg[key].unit,source:'compareHits.final-stat-sheet',observedValue:finite(v)?v:null};
  if(!resultSide?.ok||!bundle||!build||!op||!finite(v)){metrics[key]={...m,value:null,status:'unavailable',confidence:'unknown',reason:'最終ステータスまたは編成情報が取得できません',sources:[]};continue;}
  const uncertain=uncertaintyFor(resultSide,bundle,target,build,side,conditions,key,maps,cache,counts),sources=[...gearSource(bundle,build,key,op),...uncertain.sources];
  for(const q of sources)if(q.kind==='gear'&&q.value==null)uncertain.reasons.push('選択装備の該当ステータス段階データがありません：'+q.key);
  if(ATTR.includes(key))for(const row of stats.breakdown?.['attribute '+key]??[])sources.push({kind:'sheet-breakdown',name:row.source,value:row.value,confidence:'inferred'});
  metrics[key]={...m,value:uncertain.reasons.length?null:v,status:uncertain.reasons.length?'unavailable':'known',confidence:uncertain.reasons.length?'unknown':'inferred',reason:uncertain.reasons.join(' / ')||'最終ステータスシートの集計値（実機測定値ではありません）',sources};
 }
 return {metrics,sets:bundle&&build?setSnapshot(bundle,resultSide,build,counts):[],issues:resultSide?.issues??[],scope:'fixed-stat-sheet-only'};
}
/** Reusable projection of A/B comparison output. Options carry the actual
 * immutable comparison inputs, including explicit condition choices. */
export function performanceSnapshot(comparison,options={}){
 return projectSnapshot(comparison,options);
}
function projectSnapshot(comparison,{target,bundle,A,B,conditions,baselineA=null}={},cache=null){
 const unavailable=reason=>({metrics:Object.fromEntries(PERFORMANCE_METRICS.map(key=>[key,{value:null,observedValue:null,status:'unavailable',confidence:'unknown',reason,unit:cfg[key].unit,sources:[]}])),sets:[],issues:[reason],scope:'fixed-stat-sheet-only'});
 let maps;try{maps=cache?cache.maps:sourceRecords(bundle);}catch(e){maps=null;}
 const project=(result,side)=>{try{if(!maps)throw Error('効果定義一覧を取得できません');return oneSide(result,bundle,target,side,conditions,maps,cache);}catch(e){return unavailable('最終ステータスの検証情報を取得できません：'+e.message);}};
 const left=baselineA??project(comparison?.sideA,A),right=project(comparison?.sideB,B);
 const comparisons=Object.fromEntries(PERFORMANCE_METRICS.map(key=>{
  const a=left.metrics[key],b=right.metrics[key],known=a.status==='known'&&b.status==='known',x=a.value,y=b.value,delta=known?y-x:null;
  return [key,{a:x,b:y,delta,deltaPoints:known&&cfg[key].unit==='fraction-bonus'?delta*100:null,percent:known&&ATTR.includes(key)&&x!==0?delta/x*100:null,status:known?'known':'unavailable',confidence:known?'inferred':'unknown',unit:cfg[key].unit,reason:known?(cfg[key].unit==='fraction-bonus'?'加算ボーナス率の差（実際の回復量・必殺発動頻度ではない）':'最終能力値の差'):[a.status!=='known'?'A：'+a.reason:'',b.status!=='known'?'B：'+b.reason:''].filter(Boolean).join(' / ')}];
 }));
 return {A:left,B:right,comparisons,scope:'fixed-stat-sheet-only'};
}


/** Exact projection using a search-local source index. The engine session
 * supplies a recursively frozen bundle; reject mutable source input rather
 * than silently using stale source records. */
export function createPerformanceSnapshotSession(bundle){
 const visited=new Set(),stack=[bundle];
 while(stack.length){const x=stack.pop();if(!x||typeof x!=='object'||visited.has(x))continue;visited.add(x);
  if(!Object.isFrozen(x))throw Error('不変の検索データが必要です');
  stack.push(...Object.values(x));
 }
 const maps=sourceRecords(bundle),byOperator=new Map();
 for(const e of maps.values()){
  if(!byOperator.has(e.operator))byOperator.set(e.operator,[]);
  byOperator.get(e.operator).push(e);
 }
 const cache={maps,byOperator,text:new Map(),missing:new Map()};
 return (comparison,options={})=>projectSnapshot(comparison,{...options,bundle},cache);
}
