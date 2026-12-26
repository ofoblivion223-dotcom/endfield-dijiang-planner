/** Phase 5 gear search ranking, pure and independent of the enumeration.
 * This ranks direct damage under the baseline's exact fixed conditions;
 * neither a simulated rotation nor a DPS ranking. Comparison denominators
 * are fixed before examining any candidate. Unknown is not zero.
 */
const SPECIES=new Set(['BA','BS','CS','ULT','DIVE','FIN']);
const RECOGNIZED=new Set(['BA','FS','FIN','DIVE','BS','CS','ULT']);
const CONF=new Set(['confirmed','inferred']);
const OK_KINDS=new Set(['total','ratio-only','range']);
const arr=x=>Array.isArray(x)?x:[];
const num=x=>typeof x==='number'&&Number.isFinite(x);
const str=x=>typeof x==='string'?x:'';
const close=(a,b)=>num(a)&&num(b)&&Math.abs(a-b)<=32*Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b));
const percentClose=(a,b)=>num(a)&&num(b)&&Math.abs(a-b)<=64*Number.EPSILON*Math.max(100,Math.abs(a),Math.abs(b));
const confWorst=a=>a.some(x=>x==='unknown')?'unknown':a.some(x=>x==='inferred')?'inferred':'confirmed';
const clone=x=>JSON.parse(JSON.stringify(x));
const stableDetails=r=>[r.id,r.name,r.kind,r.detail??null,r.measure??null,r.element??null,r.variant??null,!!r.isPart];
const equivalent=(a,b)=>JSON.stringify(stableDetails(a))===JSON.stringify(stableDetails(b));
const why=(baseline,r)=>{
 if(!r)return '同じ技・条件の比較行がありません';
 if(!equivalent(baseline,r))return '技・形態・評価範囲が基準行と一致しません';
 if(!OK_KINDS.has(r.comparisonKind))return r.reason||'技の全体または証明済み比率を比較できません';
 if(!CONF.has(r.comparisonConfidence))return '比較の根拠が未確定です';
 return '';
};
function valueComparison(r,b){
 if(!r)return {ok:false,reason:'比較行がありません'};
 if(r.comparisonKind==='total'){
  if(!num(r.a)||r.a<=0||!num(r.b)||r.b<0)return {ok:false,reason:'Aが正、Bが非負の有限値である必要があります'};
  if(b&&(b.comparisonKind!=='total'||!close(b.a,r.a)))return {ok:false,reason:'基準Aの絶対値または評価単位が変更されています'};
  const p=(r.b-r.a)/r.a*100;
  if(!num(p)||p< -100||!num(r.percent)||!close(p,r.percent))return {ok:false,reason:'元ダメージと増減率が一致しません'};
  return {ok:true,lower:p,upper:p,exact:true,confidence:r.comparisonConfidence,reason:r.reason??''};
 }
 if(r.comparisonKind==='ratio-only'||r.comparisonKind==='range'){
  // Phase4 ratio proofs are admissible only under the same source-selected,
  // explicit count/state assumption; neither partial nor raw unit data.
  const proof=r.ratioProof;
  if(!proof||proof.absoluteUnknown!==true||!str(proof.conditionId)||!str(proof.assumptions)||!CONF.has(proof.confidence)||r.a!=null||r.b!=null||r.percent!=null)return {ok:false,reason:'絶対値未確定の証明メタデータが不足しています'};
  if(b&&(b.comparisonKind==='total'||b.ratioProof?.conditionId!==proof.conditionId||b.ratioProof?.assumptions!==proof.assumptions))
   return {ok:false,reason:'比率の前提が基準Aと一致しません'};
  const exact=r.comparisonKind==='ratio-only';
  if(proof.kind!==(exact?'exact':'range'))return {ok:false,reason:'証明種別が一致しません'};
  const lower=exact?proof.percent:proof.minPercent,upper=exact?proof.percent:proof.maxPercent;
  if(!num(lower)||!num(upper)||lower< -100||lower>upper||!exact&&lower===upper)return {ok:false,reason:'証明済み割合の範囲が不正です'};
  // Verify reported ratio agrees with percent within floating-point tolerance.
  const a=exact?proof.ratio:proof.minRatio,z=exact?proof.ratio:proof.maxRatio;
  if(!num(a)||!num(z)||a<0||a>z||!close(a,1+lower/100)||!close(z,1+upper/100))return {ok:false,reason:'証明比率と増減率が一致しません'};
  return {ok:true,lower,upper,exact,confidence:confWorst([r.comparisonConfidence,proof.confidence]),reason:proof.assumptions};
 }
 return {ok:false,reason:r.reason||'未計算の攻撃'};
}
function baselineRow(r){
 const reason=why(r,r);
 if(reason)return {ok:false,reason};
 const outcome=valueComparison(r);
 if(!outcome.ok)return outcome;
 if(!outcome.exact||!close(outcome.lower,0)||!close(outcome.upper,0))return {ok:false,reason:'基準は同一装備A/Aでなければなりません'};
 return outcome;
}
// A numeric unit may be ranked separately (labels preserve scope), but a
// partial stage or child must never be automatically treated as whole skill.
function isWhole(r){
 if(r.isPart||!SPECIES.has(r.kind))return false;
 if(r.kind==='BA')return r.measure==='通常攻撃の全段合計'||r.measure==='必殺形態中の強化通常攻撃1セット（必殺発動そのものではない）';
 if(/初撃のみ|持続部分のみ|単位|1スタック分|1ヒット分|1段合計|発動時の直接ダメージ/.test(str(r.measure)))return false;
 if(/(?:^|\|)[1-9]\d*\|/.test(str(r.id))&&!/形態別の固定ダメージ/.test(str(r.measure)))return false;
 return ['条件固定の技1回（直接ダメージ）','技1回','連携後の派生戦技1回（成立時）','形態別の固定ダメージ（通常時・必殺中は排他）'].includes(r.measure);
}
// FS is the last stage of a BA chain; never an independent vote.
const species=r=>r.kind==='FS'?'BA':r.kind;
function family(r){
 const parts=str(r.id).split('|');
 if(parts.length!==6)return str(r.id);
 if(parts[5]==='segment'&&['BA','FS'].includes(parts[0]))return ['BA',parts[1],parts[2],'',parts[4],''].join('|');
 if(parts[5].startsWith('part:'))parts[5]='';
 return parts.join('|');
}
const labelRow=r=>({rowId:r.id,name:r.name,kind:r.kind,species:species(r),measure:r.measure,detail:r.detail,element:r.element,variant:r.variant,isPart:!!r.isPart,comparisonKind:r.comparisonKind,comparisonConfidence:r.comparisonConfidence});
function indexed(rows){
 const result=new Map(),duplicates=new Set();
 for(const row of arr(rows))if(row&&str(row.id)){if(result.has(row.id))duplicates.add(row.id);else result.set(row.id,row);}
 return {result,duplicates};
}
const reject=(reason,selectedRows=[],excluded=[],perSkillRows=[])=>({ok:false,rankable:false,reason,selectedIds:selectedRows.map(x=>x.rowId),selectedRows,excluded,perSkillRows,weighting:'全固定行の非低下と2種以上の改善で判定。平均・DPSではありません。'});
/** Baseline must be compareHits(A,A) with exactly the search conditions. */
export function createRankingContext(baselineComparison,{selectedIds}={}){
 if(!baselineComparison?.ok)return reject(baselineComparison?.reason||'基準比較が成立しません');
 const {result:map,duplicates}=indexed(baselineComparison.rows);
 if(duplicates.size)return reject('基準比較の行IDが重複しています');
 // Do not turn a non-identical A/B comparison into a conveniently smaller
 // reference by dropping its changed attacks.
 for(const r of map.values()){
  if(num(r.a)&&num(r.b)&&!close(r.a,r.b))return reject('基準比較は同じ装備A/Aである必要があります');
  if(r.comparisonKind==='ratio-only'&&num(r.ratioProof?.percent)&&!percentClose(r.ratioProof.percent,0))return reject('基準の比率が0%ではありません');
  if(r.comparisonKind==='range')return reject('基準比較では増減率の範囲が成立していません');
 }
 const usable=[],excluded=[];
 for(const r of map.values()){
  const v=baselineRow(r);
  if(v.ok&&RECOGNIZED.has(r.kind))usable.push(r);
  else excluded.push({...labelRow(r),reason:v.reason||'未対応の攻撃種'});
 }
 const perSkillRows=usable.map(r=>({...labelRow(r),baseline:clone(r),whole:isWhole(r)}));
 const selectedSpecies=selectedIds===undefined?null:new Set();
 if(selectedSpecies!==null){
  if(!Array.isArray(selectedIds)||!selectedIds.length||new Set(selectedIds).size!==selectedIds.length)
   return reject('選択する行IDが正しくありません',[],excluded,perSkillRows);
  for(const id of selectedIds){
   const r=map.get(id);
   if(!r||!usable.includes(r)||!SPECIES.has(species(r)))return reject('選択した基準行が比較可能な攻撃種ではありません：'+id,[],excluded,perSkillRows);
   selectedSpecies.add(species(r));
  }
 }
 // Build evaluation groups from baseline alone. Prefer a numeric whole
 // action to every child of that same action. If whole is held, preserve
 // every available distinct component, not the best one. All alternate
 // forms are retained within the same attack species (one aggregate vote).
 const grouped=new Map();
 for(const r of map.values())if(SPECIES.has(species(r))&&(selectedSpecies===null||selectedSpecies.has(species(r)))){
  const key=family(r);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r);
 }
 const wholeKeys=new Set(),selection=[];
 for(const [key,items] of grouped){
  const valid=items.filter(r=>usable.includes(r));
  const wholes=valid.filter(r=>isWhole(r));
  if(wholes.length){wholeKeys.add(key);selection.push(...wholes);}
  else selection.push(...valid);
 }
 const selectedRows=selection.map(r=>({...labelRow(r),baseline:clone(r),whole:isWhole(r),scope:isWhole(r)?'whole':'partial'}));
 for(const r of usable)if(!selection.includes(r)&&!excluded.some(x=>x.rowId===r.id)){
  const overlap=wholeKeys.has(family(r))&&!isWhole(r);
  excluded.push({...labelRow(r),reason:overlap?'全体行に含まれるため総合の二重計上を除外':SPECIES.has(species(r))?'選択した攻撃種の対象外':'個別評価のみ（総合対象外）'});
 }
 if(new Set(selectedRows.map(r=>r.species)).size<2)return reject('総合評価には異なる比較可能な攻撃種が2種類以上必要です',selectedRows,excluded,perSkillRows);
 return {ok:true,rankable:true,reason:'',selectedIds:selectedRows.map(x=>x.rowId),selectedRows,excluded,perSkillRows,weighting:'全固定行の下限が0%以上かつ2種以上の改善が必要。改善種数、最小下限、変更枠数、IDの順。通常・戦技・連携・必殺・落下攻撃・ブレイク成立時フィニッシャーの比較可能行のみ。未確定全体の単位行は部分評価であり、全攻撃やDPSを評価していません。平均は取らない。'};
}
function one(reference,candidateRows,duplicates){
 const b=reference.baseline,r=candidateRows.get(reference.rowId);
 const invalid=duplicates.has(reference.rowId)?'候補の比較行IDが重複しています':why(b,r);
 const v=invalid?{ok:false,reason:invalid}:valueComparison(r,b);
 const common={rowId:reference.rowId,name:reference.name,kind:reference.kind,species:reference.species,measure:reference.measure,scope:reference.scope??(reference.whole?'whole':'partial')};
 if(!v.ok)return {...common,status:'unrankable',reasonCode:'blocked',lower:null,upper:null,exact:false,confidence:'unknown',reason:v.reason};
 return {...common,status:'rankable',reasonCode:v.lower<0?'tradeoff':v.lower>0&&!percentClose(v.lower,0)?'improvement':'no-improvement',lower:v.lower,upper:v.upper,exact:v.exact,confidence:v.confidence,reason:v.reason};
}
export function evaluateCandidate(context,candidateComparison){
 const {result:map,duplicates}=indexed(candidateComparison?.rows);
 const perAttack=arr(context?.selectedRows).map(ref=>one(ref,map,duplicates));
 if(!context?.ok||!candidateComparison?.ok||perAttack.some(p=>p.status!=='rankable')){
  const reason=!context?.ok?context?.reason:!candidateComparison?.ok?candidateComparison?.reason||'候補比較が成立しません':perAttack.filter(p=>p.status!=='rankable').map(p=>p.name+'：'+p.reason).join(' / ');
  return {status:'unrankable',reasonCode:'blocked',minLower:null,minUpper:null,exact:false,confidence:'unknown',perAttack,reason};
 }
 // Nondecrease is a hard gate on every fixed row, not an average.
 // The exact zero case is not a loss; do not silently round away negatives.
 const negative=perAttack.filter(x=>x.lower<0);
 if(negative.length)return {status:'unrankable',reasonCode:'tradeoff',minLower:Math.min(...perAttack.map(x=>x.lower)),minUpper:Math.min(...perAttack.map(x=>x.upper)),exact:false,confidence:confWorst(perAttack.map(x=>x.confidence)),perAttack,reason:'低下または低下の可能性がある固定行：'+negative.map(x=>x.name).join(' / ')};
 const bySpecies=new Map();
 for(const row of perAttack){
  if(!bySpecies.has(row.species))bySpecies.set(row.species,[]);bySpecies.get(row.species).push(row);
 }
 const perSpecies=[...bySpecies].map(([kind,rows])=>{
  return {kind,rows:rows.map(r=>r.rowId),partial:rows.some(r=>r.scope==='partial'),exact:rows.every(r=>r.exact),
   lower:Math.min(...rows.map(x=>x.lower)),upper:Math.min(...rows.map(x=>x.upper)),
   improved:rows.some(r=>r.lower>0&&!percentClose(r.lower,0))};
 });
 const improvedKinds=perSpecies.filter(x=>x.improved).map(x=>x.kind),improvedKindCount=improvedKinds.length;
 if(improvedKindCount<2)return {status:'unrankable',reasonCode:'no-improvement',minLower:Math.min(...perAttack.map(x=>x.lower)),minUpper:Math.min(...perAttack.map(x=>x.upper)),exact:perAttack.every(x=>x.exact),confidence:confWorst(perAttack.map(x=>x.confidence)),perAttack,perSpecies,improvedKinds,improvedKindCount,reason:'確実な改善がある攻撃種が2種類未満です（'+improvedKindCount+'種類）'};
 const exact=perAttack.every(x=>x.exact);
 const minLower=Math.min(...perAttack.map(x=>x.lower)),minUpper=Math.min(...perAttack.map(x=>x.upper));
 if(!num(minLower)||!num(minUpper)||minLower>minUpper)return {status:'unrankable',reasonCode:'blocked',minLower:null,minUpper:null,exact:false,confidence:'unknown',perAttack,perSpecies,improvedKinds,improvedKindCount,reason:'最小下限・上限が不正です'};
 return {status:'rankable',reasonCode:'improvement',minLower,minUpper,exact,confidence:confWorst(perAttack.map(x=>x.confidence)),perAttack,perSpecies,improvedKinds,improvedKindCount,reason:exact?'全固定行が非低下し2攻撃種以上で改善':'未確定範囲を含むため下限で順位付け（上限も表示）'};
}
// Deterministic order without a non-transitive epsilon comparator. Form
// near-equal groups first, anchored at the largest lower bound, then use
// fewer changed slots and ID as tie breakers. All scores are raw bounds.
const changeCount=x=>Array.isArray(x.changes)?x.changes.length:0;
function order(rows,score,kindCount=()=>1){
 rows.sort((a,b)=>kindCount(b)-kindCount(a)||score(b)-score(a)||changeCount(a)-changeCount(b)||String(a.id).localeCompare(String(b.id),'en'));
 for(let start=0;start<rows.length;){
  let end=start+1;
  while(end<rows.length&&kindCount(rows[end])===kindCount(rows[start])&&percentClose(score(rows[end]),score(rows[start])))end++;
  const group=rows.slice(start,end).sort((a,b)=>changeCount(a)-changeCount(b)||String(a.id).localeCompare(String(b.id),'en'));
  rows.splice(start,group.length,...group);start=end;
 }
 for(let i=0;i<rows.length;i++)rows[i]={...rows[i],rank:i+1};
 return rows;
}
export function rankCandidates(context,candidates){
 const ranked=[],unranked=[];
 const perSkill=arr(context?.perSkillRows).map(r=>({...labelRow(r.baseline),reference:{lower:0,upper:0,exact:true},ranked:[],nonImproving:[],unranked:[]}));
 const ids=new Set();
 for(const c of arr(candidates)){
  if(!c||!str(c.id)||ids.has(c.id))throw new TypeError('候補IDが空または重複しています');
  ids.add(c.id);
  const evaluation=evaluateCandidate(context,c.comparison);
  const candidateRows=indexed(c.comparison?.rows);
 // Not in the overall scope: report other known positive/negative and
 // unknown attacks individually. They cannot silently imply all attacks.
 const selected=new Set(arr(context?.selectedIds));
 const otherAttacks=arr(context?.perSkillRows).filter(x=>!selected.has(x.rowId)).map(ref=>({...one(ref,candidateRows.result,candidateRows.duplicates),excludedReason:arr(context?.excluded).find(x=>x.rowId===ref.rowId)?.reason??'個別評価のみ'}));
 const record={...c,evaluation,otherAttacks};
  (evaluation.status==='rankable'?ranked:unranked).push(record);
  const {result:map,duplicates}=indexed(c.comparison?.rows);
  for(let i=0;i<perSkill.length;i++){
   const ref=context.perSkillRows[i],skillEvaluation=c.comparison?.ok?one(ref,map,duplicates):{rowId:ref.rowId,name:ref.name,kind:ref.kind,measure:ref.measure,status:'unrankable',reasonCode:'blocked',lower:null,upper:null,exact:false,confidence:'unknown',reason:c.comparison?.reason||'候補比較が成立しません'};
   const {comparison,...meta}=c;const entry={...meta,skillEvaluation,...(comparison?.issueDelta!==undefined?{issueDelta:comparison.issueDelta}:{})};
   (skillEvaluation.status!=='rankable'?perSkill[i].unranked:skillEvaluation.reasonCode==='improvement'?perSkill[i].ranked:perSkill[i].nonImproving).push(entry);
  }
 }
 order(ranked,c=>c.evaluation.minLower,c=>c.evaluation.improvedKindCount);
 for(const p of perSkill){
  order(p.ranked,c=>c.skillEvaluation.lower);order(p.nonImproving,c=>c.skillEvaluation.lower);
  const knownCount=p.ranked.length+p.nonImproving.length,improvedCount=p.ranked.length,blockedCount=p.unranked.length;
  const possible=p.nonImproving.some(x=>x.skillEvaluation.upper>0&&!percentClose(x.skillEvaluation.upper,0));
  p.summary={knownCount,improvedCount,blockedCount,message:improvedCount?'保証された改善候補あり':knownCount?(possible?'確実な改善なし（範囲の上限では改善する可能性あり）':'計算できた範囲では改善なし'):'比較可能な候補なし'};
 }
 return {ranked,unranked,perSkill,reference:{minLower:0,minUpper:0,improvedKindCount:0,exact:true,rankable:!!context?.ok,reason:context?.reason??'',selectedIds:arr(context?.selectedIds),selectedRows:arr(context?.selectedRows).map(({baseline,...x})=>x),excluded:arr(context?.excluded),weighting:context?.weighting??''}};
}
