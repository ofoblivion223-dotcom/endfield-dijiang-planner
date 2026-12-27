import {createHitSearchSession} from './hit-compare.mjs';
import {defaultConditions} from './compare-state.mjs';
import {createPerformanceSnapshotSession} from './performance-snapshot.mjs';
import {activationEvidence} from './activation-evidence.mjs';

const roles={ULT:'必殺技',CS:'連携技',BS:'戦技',BA:'通常攻撃'};
const fmt=n=>Number.isFinite(n)?Math.round(n).toLocaleString('ja-JP'):'保留';
const pct=n=>Number.isFinite(n)?(n*100).toFixed(1)+'%':'保留';
const signed=n=>Number.isFinite(n)?(n>=0?'+':'')+pct(n):'保留';
const avg=xs=>xs.length?Math.exp(xs.reduce((s,x)=>s+Math.log(x),0)/xs.length):0;
const valid=r=>roles[r.kind]&&Number.isFinite(r.value)&&r.value>0;
const compareId=(a,b)=>a<b?-1:a>b?1:0;
const known=n=>Number.isFinite(n);
const stanceName=s=>s.endsWith('INT')?'知性型':s.endsWith('WILL')?'意志型':s;
const rowMap=h=>new Map(h.rows.filter(valid).map(({id,kind,name,isPart,value,confidence})=>[id,{id,kind,name,isPart,value,confidence}]));
const rowReasons=h=>[...new Set(h.rows.filter(r=>roles[r.kind]&&!known(r.value)&&r.reason).map(r=>r.name+'：'+r.reason))];
const metricNames={INT:'知性',WIL:'意志',AGL:'敏捷',STR:'筋力',treatmentBonus:'回復効率',ultimateGainEfficiency:'必殺チャージ効率'};
const statNames={dmg_bonus:'与ダメージ',atk_pct:'攻撃力',attr:'能力値',arts_intensity:'アーツ強度',crit_rate:'会心率',hp_flat:'HP',treatment:'回復効率',ult_gain_eff:'必殺チャージ効率',cooldown_pct:'再使用時間',stagger_eff:'崩し効率',dmg_reduction:'被ダメージ軽減',extra_hit:'追加攻撃'};
const elemNames={Arts:'アーツ',Physical:'物理',Heat:'灼熱',Nature:'自然',Electric:'電磁',Cryo:'寒冷'};
const skillTypes={'Battle Skill':'戦技','Combo Skill':'連携技',Ultimate:'必殺技'};

// Canonical ID – only identical two-accessory multisets are collapsed.
export function canonicalGear(gear){
 const g=gear.map(x=>x&&{key:x.key,tier:x.tier});
 if(g.length===4)g.splice(2,2,...g.slice(2).sort((a,b)=>compareId(JSON.stringify(a),JSON.stringify(b))));
 return g;
}
export const gearId=gear=>JSON.stringify(canonicalGear(gear));
function actualSet(bundle,gear){
 const counts=new Map();
 for(const x of gear){const s=x&&bundle.gear.pieces[x.key]?.set;if(s)counts.set(s,(counts.get(s)||0)+1)}
 return [...counts].find(([s,n])=>n>=3&&bundle.gear.sets[s]?.effectKnown&&bundle.gear.sets[s].text?.trim()!=='No Set Effects')?.[0]??null;
}
function setDef(bundle,set){
 return bundle.effects.entries.find(e=>e.item===set&&e.source.kind==='gear-set');
}
const isPinned=e=>!!e&&activationEvidence.effectPins[e.group]===JSON.stringify([e.text,e.apply,e.stale,e.unmodeled,e.confidence])&&!e.stale;
function effectKey(e,a){return (a.hitOptionGroup??e.group)+'::'+(a.trigger??'stack')+'::'+(a.name??'')}
function skillFor(op,stance,slot){return op.skills.find(s=>s.slot===slot&&(!s.variant||s.variant===stance))}

// Reviewed action source, not substring matching. Each rule identifies the exact
// full locked skill text and the exact effect definition. A changed source or a
// disabled engine option fails closed. A generic cast/crit/HP state uses an
// explicit skill schema/player condition instead of an English keyword search.
export function reviewedScenario(bundle,target,stance,opts,set,stats){
 const def=setDef(bundle,set);
 if(!isPinned(def))return [];
 const op=bundle.operators[target];
 const results=[];
 for(const opt of opts){
  if(opt.disabled||opt.source!=='gear-set')continue;
  const a=def.apply.find(a=>a.trigger&&effectKey(def,a)===opt.id);
  if(!a||a.stat==='extra_hit'||!known(a.value))continue;
  const trigger=a.trigger;
  const source=activationEvidence.entries.find(x=>x.op===target&&x.trigger===trigger&&(!x.variant||x.variant===stance)&&op.skills.some(s=>s.name===x.name&&s.slot===x.slot&&(s.variant??null)===x.variant&&s.text===x.sourceText));
  let proof=source&&{label:source.reason,source:source.name,sourceText:source.sourceText};
  if(!proof&&trigger==='cast:Combo Skill'&&skillFor(op,stance,3))proof={label:'先行する連携技使用後（1回）',source:skillFor(op,stance,3).name};
  if(!proof&&trigger==='team_cast:Battle Skill'&&skillFor(op,stance,2))proof={label:'先行する自分の戦技使用後（1回）',source:skillFor(op,stance,2).name};
  if(!proof&&trigger==='cast:Battle Skill'&&skillFor(op,stance,2))proof={label:'先行する戦技使用後（1回）',source:skillFor(op,stance,2).name};
  if(!proof&&trigger==='cast:Ultimate'&&skillFor(op,stance,4))proof={label:'先行する必殺技使用後（1回）',source:skillFor(op,stance,4).name};
  if(!proof&&trigger==='crit'&&op.skills.some(s=>s.stats?.some(r=>r.hit)))proof={label:'先行する会心発生後（1段階）',source:'会心が発生した後と仮定'};
  if(!proof&&trigger==='hp_above:80')proof={label:'HPが80%を超えている時',source:'明示的なHP条件'};
  // Avoid ambiguous stacked/exclusive triggers and effects with unresolved
  // damage at the selected conditions (Tide Surge has a separately reviewed
  // engine annotation for the >=2 condition; MI Security only at max stack).
  if(!proof||a.stacks?.from||trigger==='consumes:Electrification|consumes:Corrosion')continue;
  results.push({id:opt.id,label:proof.label,source:proof.source,sourceText:proof.sourceText??null,definitionId:def.id,definitionText:def.text,trigger,evidence:def.evidence??'版固定原表の効果定義（実機未照合）',duration:a.duration??null,value:1,target:a.target,stat:a.stat,amount:a.value});
 }
 return results.sort((a,b)=>compareId(a.id,b.id));
}

function supportAxes(op,stance){
 const stats=op.skills.filter(s=>!s.variant||s.variant===stance).flatMap(x=>x.stats.map(y=>y.label));
 const axes=[];
 // This is a reference attribute only; SP amount is not simulated. Cap at
 // 500 as the pinned talent wording specifies +1.5% per 10 INT, max +75%.
 if(op.key==='Akekuri'&&op.talents.some(t=>t.name==='Cheer of Victory'&&t.levels.some(l=>l.text==='Combo skill Flash and Dash improved: For every 10 points of Intellect, SP Recovery +1.5% (max: 75%).')))axes.push(['INT','SP回復の参照知性',500]);
 for(const [label,key] of [['Amp Increase per Will','WIL'],['Amp Increase per Intellect','INT'],['Susceptibility Increase per Will','WIL']])if(stats.includes(label)&&!axes.some(([k])=>k===key))axes.push([key,metricNames[key]]);
 if(stats.some(x=>x.startsWith('Base Treatment')))axes.push(['treatmentBonus','回復効率']);
 return axes;
}
function keyLabel(r,dict){const rest=r.name.split('：').slice(1).join('：');return (rest?r.name.split('：')[0]+'・'+(dict[rest]||rest):r.name)+(r.isPart?'（部分）':'')}
function effectText(bundle,set){
 if(!set)return '3部位セット効果は発動しません。';
 const d=setDef(bundle,set);
 if(!d)return 'セット効果の定義を確認中。';
 const lines=[];
 for(const a of d.apply??[]){
  const target=a.target==='others'?'味方（本人以外）':a.target==='team'?'チーム':'本人';
  const stat=statNames[a.stat]??a.stat;
  const text=(a.trigger?'条件付き：':'常時：')+target+' '+(elemNames[a.element]??'')+(skillTypes[a.skillType]??'')+stat+' '+(a.unit==='frac'?signed(a.value):('+'+fmt(a.value)))+(a.duration?'（'+a.duration+'秒）':'')+(a.stacks?.max?'・最大'+a.stacks.max+'段階':'');
  if(!lines.includes(text))lines.push(text);
 }
 if(d.unmodeled)lines.push('追加の仕様に未確認部分があります。');
 return lines.join(' ／ ')||'定量評価できるセット効果がありません。';
}
function measure(performanceSnapshot,target,side,h,conditions){
 const p=performanceSnapshot({sideB:h},{B:side,target,conditions}).B;
 const metric=k=>p.metrics[k]?.value??null;
 return {rows:rowMap(h),reasons:rowReasons(h),issues:h.issues??[],metrics:Object.fromEntries(Object.entries(p.metrics).map(([k,m])=>[k,{value:m.value,reason:m.reason}])),ch:metric('ultimateGainEfficiency'),heal:metric('treatmentBonus'),partial:p.sets.some(s=>s.active&&['partial','unavailable'].includes(s.effectStatus))};
}
function fixedRows(xs){
 const rows=[...new Map(xs.flatMap(x=>[...x.eval.rows])).values()];
 return Object.keys(roles).map(kind=>{
  const all=rows.filter(r=>r.kind===kind).sort((a,b)=>compareId(a.id,b.id));
  const full=all.filter(r=>!r.isPart);
  return full.length?full:all;
 }).filter(rs=>rs.length);
}
function normalization(xs){
 const kinds=fixedRows(xs),rated=kinds.flat();
 return {kinds:kinds.map(rs=>rs.map(r=>r.id)),rows:rated,maxima:Object.fromEntries(rated.map(r=>[r.id,Math.max(...xs.map(x=>x.eval.rows.get(r.id)?.value??0))])),maxCharge:Math.max(1,...xs.filter(x=>known(x.eval.ch)).map(x=>1+x.eval.ch))};
}
function rankPool(xs,norm,axes,focus){
 for(const x of xs){
  const e=x.eval,complete=norm.kinds.length>0&&norm.rows.every(r=>e.rows.has(r.id));
  x.power=complete?avg(norm.kinds.map(rs=>avg(rs.map(id=>e.rows.get(id).value/norm.maxima[id])))):null;
  x.score=known(e.ch)&&e.ch>-1&&x.power>0?Math.pow(x.power,0.8)*Math.pow((1+e.ch)/norm.maxCharge,0.2):null;
  x.fire=focus?e.rows.get(focus.id)?.value??null:null;
  // Independent dimensions sorted lexicographically, never summed. If a
  // confirmed party buff is available, prefer its known strength, then the
  // declared reference attribute(s), then charge. Unknown values do not rank.
  const team=x.team??0;
  let vector=[team,...axes.map(([k,_,cap])=>known(e.metrics[k]?.value)?Math.min(cap??Infinity,e.metrics[k].value):null),e.ch];
  if(!known(e.ch)&&(axes.length||team>0))vector=vector.slice(0,-1);
  x.supportVector=vector.every(known)&&vector.length>0?vector:null;
  const primaryIndex=team>0?0:axes.length?1:vector.length-1;
  x.support=x.supportVector?.[primaryIndex]??null;
 }
}
function orderList(xs,field){
 const sortCmp=(a,b)=>field==='support'?
  compareVector(a.supportVector,b.supportVector)||compareId(a.id,b.id)||compareId(a.condition?.id??'',b.condition?.id??''):
  b[field]-a[field]||compareId(a.id,b.id)||compareId(a.condition?.id??'',b.condition?.id??'');
 const sorted=xs.filter(x=>field==='support'?x.supportVector&&known(x.support):known(x[field])).sort(sortCmp);
 // Different legal activation scenarios of one four-piece gear must not appear as three distinct builds.
 return [...new Map(sorted.map(x=>[x.id,x]).reverse()).values()].sort(sortCmp);
}
function compareVector(a,b){for(let i=0;i<Math.max(a.length,b.length);i++){const delta=(b[i]??-Infinity)-(a[i]??-Infinity);if(delta&&Number.isFinite(delta))return delta;if(a[i]==null&&b[i]!=null)return 1;if(b[i]==null&&a[i]!=null)return -1}return 0}
const focusRow=norm=>norm.rows.find(r=>!r.isPart)??norm.rows[0]??null;
const rankDiagnostic=(xs,field)=>xs.map(x=>({id:x.id,conditionId:x.condition?.id??null,score:field==='support'?x.support:x[field],...(field==='support'?{vector:x.supportVector}:{})}));

export async function evaluateBuilds(bundle,{target,side,candidates,onProgress,dict={},includeDiagnostics=false}){
 const session=createHitSearchSession(bundle);
 bundle=session.bundle;
 const performanceSnapshot=createPerformanceSnapshotSession(bundle);
 const op=bundle.operators[target],base=defaultConditions(),groups=new Map(),diagnostics={candidates:[],duplicate:0,skipped:0,held:0};
 let done=0;
 const unique=new Set(),scenarioMemo=new Map();
 for(const candidate of candidates){
  const gear=canonicalGear(candidate.gear),id=gearId(gear),set=actualSet(bundle,gear);
  if(unique.has(id)){diagnostics.duplicate++;done++;continue}
  unique.add(id);
  const B={team:[target],builds:{[target]:{...side.builds[target],gear}}};
  const evaluate=session.forSide(target,B);
  const off=evaluate(base);
  if(off.ok){
   const stance=off.stance??'',x={gear,id,set,stance,eval:measure(performanceSnapshot,target,B,off,base),phase:'off',condition:null,team:0,held:false};
   if(!groups.has(stance))groups.set(stance,{off:[],on:[]});
   const group=groups.get(stance);
   const opts=off.available.filter(x=>x.source==='gear-set');
   const scenarioKey=JSON.stringify([stance,set,opts.map(o=>[o.id,o.source,o.disabled])]);
   if(!scenarioMemo.has(scenarioKey))scenarioMemo.set(scenarioKey,reviewedScenario(bundle,target,stance,opts,set,off.stats));
   const scenarios=scenarioMemo.get(scenarioKey);
   const active=[];
   // A fixed, source-based condition is selected per set (not per damage).
   // Alternate valid/possibly exclusive triggers are never maximized together.
   for(const condition of scenarios.slice(0,1)){
    const conditions={...base,mode:'self',assumed:{[target]:{[condition.id]:1}}};
    const h=evaluate(conditions);
    if(!h.ok||(h.stance??'')!==stance)continue;
    const effect=h.active.filter(e=>e.id===condition.id&&e.owner===target);
    // Others-only effect cannot alter the single hero's personal damage. It
    // is an independent support term whose exact definition has been checked.
    const others=condition.target==='others'&&condition.stat==='dmg_bonus';
    if(!effect.length&&!others)continue;
    const team=effect.filter(e=>['team','others'].includes(e.target)&&e.stat==='dmg_bonus').reduce((m,e)=>Math.max(m,e.value),others?condition.amount:0);
    const y={...x,eval:measure(performanceSnapshot,target,B,h,conditions),phase:'on',condition,team,held:false};
    active.push(y);
   }
   x.held=opts.length>0&&active.length===0;
   x.unreviewed=opts.filter(o=>!scenarios.some(y=>y.id===o.id)).length;
   x.alternatives=scenarios.slice(1).map(y=>y.label);
   for(const y of active){y.unreviewed=x.unreviewed;y.alternatives=x.alternatives;}
   group.off.push(x);group.on.push(...active);
   if(x.held)diagnostics.held++;
   if(includeDiagnostics)diagnostics.candidates.push({id,gear,set,stance,off:true,on:active.length>0,conditions:active.map(y=>y.condition.id),held:x.held,charge:x.eval.ch,offRows:[...x.eval.rows.values()].map(r=>({id:r.id,value:r.value})),onRows:active.map(y=>({conditionId:y.condition.id,rows:[...y.eval.rows.values()].map(r=>({id:r.id,value:r.value}))}))});
  }else{
   diagnostics.skipped++;
   if(includeDiagnostics)diagnostics.candidates.push({id,gear,set,off:false,on:false,skipReason:off.reason});
  }
  done++;
  if(done%48===0||done===candidates.length){onProgress?.(done,candidates.length);await new Promise(r=>setTimeout(r,0));}
 }
 onProgress?.(done,candidates.length);
 const views=[],notes=['同形態・同評価条件の候補内で、技種ごとの到達率Dと基本分込みチャージ効率Cを D^0.8 × C^0.2 で比較します。スコアはダメージ増減率ではありません。','条件付き効果はセットごとに根拠を確認した先行発動例のみ。別の効果や全スタック、稼働率、敵状態遷移、実戦DPSは含みません。','支援はチーム効果、参照能力値、効率を記載順に比較し、異なる単位を加算しません。ゲーム内の回復量・SP供給・必殺発動回数は未評価です。'];
 for(const [stance,group] of [...groups].sort(([a],[b])=>compareId(a,b))){
  const label=stanceName(stance),axes=supportAxes(op,stance);
  for(const phase of ['off','on']){
   const all=group[phase];if(!all.length)continue;
   const formed=all.filter(x=>x.set!==null),free=all.filter(x=>x.set===null);
   const normal=normalization(formed),freeNorm=normalization(free);
   const focus=focusRow(normal),freeFocus=focusRow(freeNorm);
   rankPool(formed,normal,axes,focus);rankPool(free,freeNorm,axes,freeFocus);
   const entry=(x,title,objectives=[],rank=null,order=null)=>{
    const e=x.eval,n=x.set===null?freeNorm:normal,f=x.set===null?freeFocus:focus;
    const supportLabel=x.team>0?'味方への与ダメージ支援':axes.length?'支援ステータス重視':'チャージ重視';
    const lines=[];
    if(order==='fire'||objectives.includes('火力'))lines.push(f?keyLabel(f,dict)+' '+fmt(x.fire):'火力比較は保留');
    if(order==='balance'||objectives.includes('バランス'))lines.push('バランス評価 '+(known(x.score)?(x.score*100).toFixed(2):'保留')+'（選抜候補内）');
    if(order==='support'||objectives.includes(supportLabel))lines.push(supportLabel+'：'+[!x.team&&!axes.length?'必殺チャージ効率': '',x.team>0?'味方の与ダメージ '+signed(x.team):'',...axes.map(([k,l,cap])=>l+' '+(k==='treatmentBonus'?signed(e.metrics[k]?.value):fmt(e.metrics[k]?.value))+(cap?'（評価上限'+cap+'）':'') )].filter(Boolean).join(' ／ '));
    lines.push('必殺チャージ効率加算 '+signed(e.ch)+(e.heal===0?'':' ／ 回復効率加算 '+signed(e.heal)));
    if(x.condition)lines.push('発動条件：'+x.condition.label+(x.condition.duration?'・'+x.condition.duration+'秒の効果中':''));
    if(x.held||x.unreviewed)lines.push('一部の発動条件を確認中。未確認の効果は表示値に含めていません。');
    if(x.alternatives?.length)lines.push('他の発動条件は今回の比較に含めていません。');
    if(e.partial)lines.push('セット効果に未確認の仕様があります。');
    const details=n.rows.map(r=>keyLabel(r,dict)+'　'+fmt(e.rows.get(r.id)?.value)+(e.rows.get(r.id)?.confidence==='inferred'?'（原表から算出・実機未照合）':''));
    if(known(x.power))details.unshift('技の個別最高値に対する到達率D '+pct(x.power)+'。'+(x.set===null?'セット未成立候補内':'セット成立候補内')+'で正規化。');
    for(const [kind,role] of Object.entries(roles))if(!n.rows.some(r=>r.kind===kind&&!r.isPart))details.push(role+'の合計は対象外・保留');
    if(!known(e.ch))details.push('チャージ保留：'+e.metrics.ultimateGainEfficiency?.reason);
    if(x.condition)details.push('根拠：'+x.condition.source+'／'+x.condition.definitionId+'（発動済みを仮定。発動させたヒットへの遡及なし）');
    details.push(...e.reasons.slice(0,6),...e.issues.slice(0,4));
    return {id:x.id,title:(label?label+'・':'')+title,gear:x.gear,set:x.set,lines,details,objectives,score:x.score,fire:x.fire,support:x.support,condition:x.condition,stance,phase,rank,order,supportLabel,held:x.held,metrics:e.metrics,rows:[...e.rows.values()]};
   };
   const picksById=new Map(),globalLists={balance:orderList(formed,'score'),fire:orderList(formed,'fire'),support:orderList(formed,'support')};
   for(const [order,arr] of Object.entries(globalLists)){
    const x=arr[0];if(!x)continue;
    const objective=order==='balance'?'バランス':order==='fire'?'火力':x.team>0?'味方への与ダメージ支援':axes.length?'支援ステータス重視':'チャージ重視';
    // A proposed gear can serve several purposes; retain its exact selected
    // condition. If a different activation of the same gear wins, keep the
    // first displayed and tell the reader the other condition separately.
    if(picksById.has(x.id)){const q=picksById.get(x.id);if(q.x.condition?.id===x.condition?.id)q.objectives.push(objective);else q.alternatives.push(objective+'：'+x.condition?.label);}
    else picksById.set(x.id,{x,objectives:[objective],alternatives:[]});
   }
   const picks=[...picksById.values()].map(({x,objectives,alternatives})=>{const e=entry(x,objectives.join('・'),objectives);if(alternatives.length)e.details.push(...alternatives);return e;});
   const sets=[],ordersDiag=[];
   for(const set of [...new Set(all.map(x=>x.set))].sort((a,b)=>a===null?1:b===null?-1:compareId(a,b))){
    const xs=all.filter(x=>x.set===set),f=set===null?freeFocus:focus;
    const lists={balance:orderList(xs,'score'),fire:orderList(xs,'fire'),support:orderList(xs,'support')};
    const orders=Object.fromEntries(Object.entries(lists).map(([o,l])=>[o,l.slice(0,3).map((x,i)=>entry(x,(o==='balance'?'バランス':o==='fire'?'火力':x.team>0?'味方への与ダメージ支援':axes.length?'支援ステータス重視':'チャージ重視')+' '+(i+1)+'位',[],i+1,o))]));
    const orderLabels={balance:'バランス順',fire:f?'火力順：'+keyLabel(f,dict):'火力順（保留）',support:'支援・運用順：'+[phase==='on'?'確認済みチーム効果':'',...axes.map(([,n])=>n),'必殺チャージ効率'].filter(Boolean).join(' → ')};
    sets.push({set,title:set??'セット未成立',effectText:effectText(bundle,set),orders,orderLabels,held:!Object.values(orders).some(x=>x.length),count:xs.length});
    if(includeDiagnostics)ordersDiag.push({set,balance:rankDiagnostic(lists.balance,'score'),fire:rankDiagnostic(lists.fire,'fire'),support:rankDiagnostic(lists.support,'support')});
   }
   let viewNotes=[...notes];
   if(phase==='on')viewNotes.push('発動後の条件はセットごとに異なります。別セットとの比較は各発動済み状態の相対評価であり、同じ戦闘時点・同時成立・発動頻度を保証しません。未確認のセットは発動前のみ表示します。');
   if(!globalLists.balance.length)viewNotes.push('共通の技・必殺チャージ効率が揃わないためバランス評価は保留です。評価可能な火力・支援項目のみ表示します。');
   if(!normal.rows.length)viewNotes.push('共通に比較できる直接攻撃がありません。');
   views.push({stance,stanceLabel:label,phase,label:[label,phase==='off'?'発動前':'確認済みの発動後'].filter(Boolean).join('・'),picks,sets,notes:viewNotes,...(includeDiagnostics?{diagnostics:{orders:ordersDiag,normalization:normal,freeNormalization:freeNorm}}:{})});
  }
 }
 if(diagnostics.skipped)notes.push('計算できない構成 '+diagnostics.skipped+'件を除外しました。');
 // Compatibility projection for old test/report consumers: use all stances
 // but never blend phases or fabricate a rank. The new UI reads views.
 const offViews=views.filter(v=>v.phase==='off');
 return {views,picks:offViews.flatMap(v=>v.picks),sets:offViews.flatMap(v=>v.sets.map(s=>s.orders.balance[0]??s.orders.fire[0]??s.orders.support[0]).filter(Boolean)),notes,diagnostics:includeDiagnostics?diagnostics:{duplicate:diagnostics.duplicate,skipped:diagnostics.skipped,held:diagnostics.held}};
}
