import {jpOp,weaponChoices,updateBuild,SKILL_KEYS,SKILL_CAP,validateBuild} from '../dps-compare/model.mjs';
import {makeSide,defaultConditions} from '../dps-compare/compare-state.mjs';
import {compareHits,evaluateHits} from '../dps-compare/hit-compare.mjs';
import {reviewedScenario} from '../dps-compare/evaluate-builds.mjs';
import {performanceSnapshot} from '../dps-compare/performance-snapshot.mjs';
import {createSearchCache,searchKey,SEARCH_CACHE_VERSION} from './search-cache.mjs';

const $=id=>document.getElementById(id);
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn,cls='secondary')=>{const b=node('button',text,cls);b.type='button';b.onclick=fn;return b};
const slotNames=['手装備','胴装備','補助装備1','補助装備2'];
const finite=Number.isFinite;
const num=v=>finite(v)?v.toLocaleString('ja-JP',{maximumFractionDigits:1}):'—';
const pct=v=>finite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
const points=v=>finite(v)?(v>0?'+':'')+(v*100).toFixed(1)+'pt':'保留';
const bonus=v=>finite(v)?pct(v*100):'保留';
const idFor=e=>e.gear.map(g=>g?g.key+'@'+g.tier:'-').slice(0,2).concat(e.gear.slice(2).map(g=>g?g.key+'@'+g.tier:'-').sort()).join('|');
const phaseLabel=phase=>phase==='on'?'条件付き効果の発動後':'発動前（条件付き効果なし）';
const orderName={balance:'バランス順',fire:'火力順',support:'支援・運用順'};

function fullBuild(bundle,k,w){
 const s=makeSide(bundle,[k]),v=s.builds[k];
 updateBuild(v,bundle,'elite',4);updateBuild(v,bundle,'level',90);
 updateBuild(v,bundle,'potential',0);updateBuild(v,bundle,'attributeNodes','all');
 updateBuild(v,bundle,'weaponKey',w);updateBuild(v,bundle,'weaponBreakthrough',4);
 updateBuild(v,bundle,'weaponLevel',90);updateBuild(v,bundle,'weaponPotential',0);
 for(const [i,x] of [6,6,3].entries())updateBuild(v,bundle,'essence',x,i);
 for(const key of SKILL_KEYS)updateBuild(v,bundle,'skills',SKILL_CAP[v.elite],key);
 return s;
}

export function install({bundle,releaseId,ops,visual,gearJP,weaponJP,setJP,skillDisplay,translateLabel=x=>x,getBaseline,saveGear,onForward,onReleaseError,onTabChange,onSearchStart}){
 const nav=$('show-forward').parentNode;
 const start=button('おすすめ装備',()=>tab('plan'));
 start.id='show-plan';start.setAttribute('aria-controls','plan');nav.prepend(start);
 const section=node('section');section.id='plan';$('forward-view').before(section);
 section.innerHTML=`<div class="panel p-query" id="p-query"><h2>キャラに合うおすすめ装備</h2>
 <div class="p-input"><div id="face" aria-hidden="true"></div><label>キャラクターを変更<select id="pick-op"></select></label><label>武器を変更<select id="pick-w"></select></label></div>
 <p id="p-hint" class="subtle"></p>
 <div class="action-row"><button class="primary" id="p-go">おすすめ装備を探す</button><button type="button" class="secondary" id="p-example" aria-label="例を試す（ミンホ）">例を試す</button><button class="secondary" id="p-stop" hidden>中止</button></div>
 <progress hidden id="p-progress" aria-label="装備探索の進捗"></progress><div role="status" id="p-status" aria-live="polite"></div>
 <details><summary>育成・敵の条件を見る</summary><p>単体・Lv90・昇進Ⅳ・スキル最大・能力ノード全開放。武器Lv90・突破4・基質663、双方潜在0。金装備・最大精錬、所持数不問。敵防御140・耐性倍率1・ブレイクなし。</p></details></div>
 <div id="p-result"></div><section class="panel" id="p-comparison" hidden tabindex="-1" aria-labelledby="p-compare-title"></section>`;
 const op=$('pick-op'),weapon=$('pick-w'),go=$('p-go'),example=$('p-example'),stop=$('p-stop'),msg=$('p-status'),bar=$('p-progress'),out=$('p-result'),comparison=$('p-comparison'),query=$('p-query');
 let worker=null,activeRequest=null,requestSeq=0,slowTimer=null,delayed=false,releaseInvalid=false,activeTab='plan',state=null,viewIndex=0,order='balance',comparisonOpen=false,returnFocus=null,refreshCards=false,exampleMode=false;
 const opened=new Map();
 const resultsCache=createSearchCache({maxEntries:3,maxBytes:8*1024*1024});
 const cardCache=createSearchCache({maxEntries:24,maxBytes:512*1024});
 for(const k of ops())op.add(new Option(jpOp(k),k));
 op.value=$('operator').value;
 function finish(text='',terminate=false){
  if(terminate){worker?.terminate();worker=null;}
  ++requestSeq;activeRequest=null;clearTimeout(slowTimer);slowTimer=null;delayed=false;
  stop.hidden=true;bar.hidden=true;go.disabled=releaseInvalid;example.disabled=releaseInvalid;go.textContent='おすすめ装備を探す';go.removeAttribute('aria-busy');msg.textContent=text;
 }
 function invalidateRelease(text){
  releaseInvalid=true;resultsCache.clear();cardCache.clear();finish(text,true);closeComparison(false);state=null;out.replaceChildren();
  op.disabled=true;weapon.disabled=true;
 }
 function closeComparison(restore=true){
  comparisonOpen=false;comparison.hidden=true;comparison.replaceChildren();out.hidden=false;query.hidden=false;
  if(restore&&refreshCards&&state){const id=returnFocus?.dataset.gear;const parent=returnFocus?.closest('.p-set')?.dataset.set;drawView();const root=parent?[...out.querySelectorAll('.p-set')].find(x=>x.dataset.set===parent):out.querySelector('.p-picks');returnFocus=[...(root?.querySelectorAll('.p-use')??[])].find(x=>x.dataset.gear===id);refreshCards=false;}
  if(restore&&returnFocus?.isConnected){returnFocus.focus({preventScroll:true});returnFocus.scrollIntoView({block:'center'})}
  returnFocus=null;
 }
 function clear(){
  const wasRunning=!!activeRequest;
  finish(wasRunning?'条件を変更したため探索を中止しました。もう一度探してください。':'',wasRunning);
  closeComparison(false);out.replaceChildren();state=null;opened.clear();refreshCards=false;viewIndex=0;order='balance';
 }
 function choose(){
  exampleMode=false;clear();const k=op.value;
  $('face').replaceChildren(visual('operator',k,'キャラ'));
  weapon.replaceChildren();for(const w of weaponChoices(bundle,k))weapon.add(new Option(weaponJP(w.key)+' ★'+w.rarity,w.key));
  // The two user-confirmed defaults from Phase 8; all other defaults are explicitly provisional.
  const known={'Argent Flow':'Lunar Calling','Last Rite':Array.from(weapon.options).find(o=>o.text.startsWith('クラヴェンガー '))?.value}[k];
  weapon.value=known||makeSide(bundle,[k]).builds[k].weaponKey;
  if(!weapon.value)weapon.selectedIndex=0;
  $('p-hint').textContent=known?'初期武器：'+weaponJP(known)+'。使用中の武器に変更できます。':'仮の武器です。使用中の武器に変更できます。';
 }
 function tab(which){
  if(activeTab==='forward'&&which==='plan'&&$('operator').value!==op.value&&[...op.options].some(o=>o.value===$('operator').value)){
   op.value=$('operator').value;choose();
  }
  if(activeTab!==which)onTabChange?.(which);
  activeTab=which;const show=which==='plan';start.setAttribute('aria-pressed',String(show));section.hidden=!show;$('notice').hidden=which!=='forward';
  $('forward-view').hidden=which!=='forward';$('reverse-panel').hidden=which!=='reverse';
  const imports=$('import-options');if(imports)imports.hidden=which!=='forward';
  for(const id of ['forward','reverse'])$('show-'+id).setAttribute('aria-pressed',String(which===id));
  document.querySelector('.tool-intro .intro').textContent=({plan:'キャラを選んで、使い方に合う4部位を見つけましょう。',forward:'今の装備を入れ替えたときに伸びる技と、失う効果を比べます。',reverse:'装備を1つ選ぶと、交換候補をキャラ別に確認できます。'})[which];
  if(!show&&activeRequest)finish('画面を切り替えたため探索を中止しました。',true);
  else if(!show&&worker){worker.terminate();worker=null;} // keep only bounded result cache
  if(!show&&comparisonOpen)closeComparison(false);
  if(show&&state&&!comparisonOpen)drawView();
 }
 // Respect the user's unsaved edits when continuing with the selected operator.
 $('show-forward').addEventListener('click',ev=>{
  if(activeTab==='plan'&&op.value&&onForward?.(op.value)===false){
   ev.preventDefault();ev.stopImmediatePropagation();
  }
 },true);
 for(const k of ['forward','reverse'])$('show-'+k).addEventListener('click',()=>tab(k));
 op.onchange=choose;weapon.onchange=()=>{exampleMode=false;clear();$('p-hint').textContent='選択した武器を固定して比較します。'};
 choose();tab(location.hash==='#reverse-panel'?'reverse':location.hash==='#forward-view'?'forward':'plan');
 stop.onclick=()=>finish('探索を中止しました。もう一度探せます。',true);
 example.onclick=()=>{
  if(releaseInvalid||activeRequest)return;
  // A known signature weapon is already resolved by choose(). The sample
  // touches only the recommendation selectors, not the user's A baseline.
  op.value='Argent Flow';choose();exampleMode=true;go.click();
 };

 // Describe only the effect selected by the existing scenario, never a sibling trigger.
 function effectCaption(e){
  const c=e?.condition;
  if(!c)return '';
  const def=bundle.effects.entries.find(d=>d.id===c.definitionId&&d.item===e.set&&d.source.kind==='gear-set');
  const matches=def?.apply?.filter(a=>a.trigger===c.trigger&&a.stat===c.stat&&a.target===c.target&&a.value===c.amount)??[];
  if(matches.length!==1)return '';
  const a=matches[0],element={Electric:'電磁',Cryo:'寒冷',Physical:'物理',Nature:'自然',Heat:'灼熱',Arts:'アーツ'}[a.element];
  if(!element||a.stat!=='dmg_bonus'||a.unit!=='frac'||a.skillType||a.target!=='self')return '';
  return element+'ダメージ '+bonus(c.amount).replace('.00%','%')+(a.duration?'（'+a.duration+'秒）':'');
 }
 const setTitle=e=>e.set?setJP(e.set):'セット未成立';
 function loadout(e){
  const clothes=node('div',null,'p-clothes');
  for(const i of [1,0,2,3]){
   const g=e.gear[i],key=g?.key,row=node('div'),t=node('span');
   t.append(node('small',slotNames[i]),node('strong',key?gearJP(key):'未装備'),node('small',g?'精錬 +'+g.tier:''));
   row.append(visual('gear',key,'装備'),t);clothes.append(row);
  }
  return clothes;
 }
 function rowRate(r){
  if(r.comparisonKind==='total')return pct(r.percent);
  if(r.comparisonKind==='ratio-only')return pct(r.ratioProof?.percent)+'（率のみ）';
  if(r.comparisonKind==='range')return pct(r.ratioProof?.minPercent)+'〜'+pct(r.ratioProof?.maxPercent);
  if(r.comparisonKind==='outside')return '対象外';
  if(r.a===0&&finite(r.b))return '基準ゼロ';
  return '保留';
 }
 function candidateComparison(e,source=getBaseline(state.k)){
   const {k,side}=state,A=structuredClone(side),B=structuredClone(side);
   A.builds[k].gear=structuredClone(source.side.builds[k].gear);B.builds[k].gear=structuredClone(e.gear);
   // Accessory slots have no order-dependent effect. Present the minimum actual
   // exchanges, so an unchanged accessory is never visually counted twice.
   const ag=A.builds[k].gear,bg=B.builds[k].gear;
   const sameGear=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
   const before=Number(sameGear(ag[2],bg[2]))+Number(sameGear(ag[3],bg[3]));
   const swapped=Number(sameGear(ag[2],bg[3]))+Number(sameGear(ag[3],bg[2]));
   if(swapped>before)[bg[2],bg[3]]=[bg[3],bg[2]];
   if(!validateBuild(bundle,k,A.builds[k])||!validateBuild(bundle,k,B.builds[k]))throw Error('比較できない装備条件です。現装備をご確認ください。');
   const conditions=defaultConditions();
   let selectedA=null,aActivationHeld=false;
   if(e.condition?.id){
    const sameEvent=(a,b)=>a.id===b.id||(a.trigger&&a.trigger===b.trigger&&a.source===b.source);
    const scenarios=build=>{
     const off=evaluateHits(bundle,k,build,defaultConditions());if(!off.ok)return [];
     const setNames=build.builds[k].gear.map(g=>bundle.gear.pieces[g?.key]?.set).filter(Boolean);
     const set=setNames.find(x=>setNames.filter(y=>y===x).length>=3);
     return {set,off,reviewed:reviewedScenario(bundle,k,off.stance??'',off.available??[],set,off.stats)};
    };
    const bSource=scenarios(B);
    const matchesB=(bSource.reviewed??[]).filter(x=>x.id===e.condition.id);
    if(matchesB.length!==1)throw Error('候補の先行発動条件が再現できません。発動前を選択してください。');
    const aSource=scenarios(A);
    const possibleA=(aSource.reviewed??[]).filter(x=>sameEvent(x,matchesB[0]));
    if(possibleA.length===1)selectedA=possibleA[0];
    const eventPossible=aSource.off?.available?.some(x=>x.source==='gear-set'&&x.id.split('::')[1]===matchesB[0].trigger);
    aActivationHeld=possibleA.length>1||(!selectedA&&eventPossible);
    if(!selectedA&&aSource.set&&aSource.set!==bSource.set){
     const def=(bundle.effects?.entries??[]).find(e=>e.item===aSource.set&&e.source.kind==='gear-set');
     if(!def||def.unmodeled||def.stale||def.confidence==='unknown')aActivationHeld=true;
    }
    conditions.mode='self';
    // Same verified event on both sides, independently resolving each equipped
    // set's option ID. Ambiguous/untested events do not gain a bonus.
    conditions.assumed={[k]:{[e.condition.id]:1,...(selectedA?{[selectedA.id]:1}:{})}};
   }
   const result=compareHits(bundle,{target:k,A,B,conditions});
   if(!result.ok)throw Error(result.reason);
   if(e.condition?.id&&!(e.condition.target==='others'&&e.condition.stat==='dmg_bonus')&&!result.sideB.active?.some(x=>x.id===e.condition.id))throw Error('候補の先行発動条件が再現できません。発動前を選択してください。');
   const perf=performanceSnapshot(result,{bundle,target:k,A,B,conditions});
   return {source,A,B,result,perf,conditions,selectedA,aActivationHeld};
 }
 function readable(text){
  return translateLabel(String(text)).replace(/ダメージ倍率/g,'').replace(/gear-set\.[A-Za-z0-9_.-]+/g,'装備セット').replaceAll('（原表から算出・実機未照合）','');
 }
 function candidateAdvantage(e,container){
  const source=getBaseline(state.k);
  const key=searchKey('card-summary',releaseId,{target:state.k,side:state.side,source,gear:e.gear,condition:e.condition??null,stance:e.stance,phase:e.phase,conditions:defaultConditions()});
  let summary=cardCache.get(key);
  if(!summary){
   try{
    const {perf,result,aActivationHeld}=candidateComparison(e,source);
    if(aActivationHeld){summary={held:'A側の発動条件は確認待ち。発動前で比較できます。'};}
    else {
     const valid=result.rows.filter(r=>r.comparisonKind==='total'&&finite(r.percent)&&!r.isPart);
     const parts=result.rows.filter(r=>r.comparisonKind==='total'&&finite(r.percent)&&r.isPart&&!valid.some(v=>v.kind===r.kind));
     const rows=[...valid,...parts],gains=rows.filter(r=>r.percent>1e-8).sort((a,b)=>b.percent-a.percent),losses=rows.filter(r=>r.percent<-1e-8).sort((a,b)=>a.percent-b.percent);
     const gained=perf.B.sets.filter(x=>x.active&&!perf.A.sets.some(y=>y.active&&x.name===y.name));
     const lost=perf.A.sets.filter(x=>x.active&&!perf.B.sets.some(y=>y.active&&x.name===y.name));
     const charge=perf.comparisons.ultimateGainEfficiency,heal=perf.comparisons.treatmentBonus;
     const plus=[],minus=[],hold=[];
     if(gains.length)plus.push(readable(skillDisplay(gains[0]))+(gains[0].isPart?'（一部）':'')+' '+pct(gains[0].percent));
     if(losses.length)minus.push(readable(skillDisplay(losses[0]))+(losses[0].isPart?'（一部）':'')+' '+pct(losses[0].percent));
     if(gained.length)plus.push(gained.map(x=>setJP(x.name)).join('・')+'成立');
     if(lost.length)minus.push(lost.map(x=>setJP(x.name)).join('・')+'解除');
     for(const [title,metric] of [['チャージ効率',charge],['回復効率',heal]]){
      if(metric.status==='known'&&Math.abs(metric.delta)>1e-8)(metric.delta>0?plus:minus).push(title+' '+points(metric.delta));
      else if(metric.status!=='known')hold.push(title);
     }
     summary={origin:source.origin,plus,minus,hold,unchanged:!gains.length&&!losses.length?(rows.length?'比較できた攻撃の直接ダメージは変化なし':'攻撃差は評価保留'):null};
    }
    // Only a successfully evaluated summary is kept; base input is part of key.
    cardCache.set(key,summary);
   }catch(err){summary={held:'現装備との差は評価保留。詳細比較で理由を確認できます。'}}
  }
  if(summary.held){container.append(node('p',summary.held,'subtle'));return}
  container.append(node('small','現装備との比較（'+summary.origin+'）'));
  if(summary.plus.length)container.append(node('p','伸びる：'+summary.plus.join(' ／ '),'good'));
  if(summary.minus.length)container.append(node('p','下がる：'+summary.minus.join(' ／ '),'bad'));
  if(summary.hold.length)container.append(node('p',summary.hold.join('・')+'は保留','subtle'));
  if(summary.unchanged)container.append(node('p',summary.unchanged,'subtle'));
 }
 function compareCandidate(e,triggerButton){
  try{
   const {k,side}=state;
   const {source,A,B,result,perf,selectedA,aActivationHeld}=candidateComparison(e);
   comparison.replaceChildren();
   const back=button('← おすすめ装備の結果に戻る',()=>closeComparison());
   back.id='p-back';comparison.append(back,node('h2',jpOp(k)+'の装備比較'));comparison.lastChild.id='p-compare-title';
   const context=node('p','現在 A：'+source.origin+' ／ 候補 B：'+setTitle(e),'p-context');
   comparison.append(context);
   const assumptions=node('details',null,'p-assumptions');
   assumptions.append(node('summary','比較条件とセット効果の適用範囲'),node('p','武器・育成・敵は検索時の条件に統一しています。保存データは変わりません。'));
   const actual=source.side.builds[k],search=side.builds[k];
   const adjusted=source.side.team.length!==1||JSON.stringify(source.conditions)!==JSON.stringify(defaultConditions())||JSON.stringify({...actual,gear:null})!==JSON.stringify({...search,gear:null});
   comparison.append(node('p',weaponJP(search.weaponKey)+'で比較　'+(e.condition?.id?e.condition.label:'条件付き効果の発動前')+(adjusted?'（現装備とは異なる検索条件）':''),'p-context-note'));
   const aSelected=selectedA&&(selectedA.target==='others'&&selectedA.stat==='dmg_bonus'||result.sideA.active?.some(x=>x.id===selectedA.id));
   assumptions.append(node('p','計算条件：'+(e.condition?.id?e.condition.label+'（先行発動済みの仮定。A：'+(aSelected?'確認済み効果を適用':aActivationHeld?'発動条件の確認が必要':'同条件の確認済みセット効果なし')+'／B：'+(e.condition.target==='others'?'味方への支援・本人の与ダメージには未加算':'効果適用')+'）':phaseLabel('off')),'subtle'));
   if(aActivationHeld){
    const warning=node('div',null,'calculation-warning');warning.append(node('p','A側発動条件も確認が必要です。Aの値と増減率は保留します。発動前の条件では装備差を比較できます。'));
    warning.append(button('発動前の結果へ戻る',()=>{closeComparison(false);const i=state.views.findIndex(v=>v.phase==='off'&&v.stance===e.stance);if(i>=0){viewIndex=i;drawView();out.scrollIntoView({block:'start'})}}));
    comparison.append(warning);
   }
   const unchanged=node('div',null,'p-diff');
   const changed=node('div',null,'p-diff');
   for(const i of [1,0,2,3]){
    const a=A.builds[k].gear[i],b=B.builds[k].gear[i],same=JSON.stringify(a)===JSON.stringify(b);
    const row=node('div',null,'p-change-row');row.append(node('small',slotNames[i]+(same?'（変更なし）':'')));
    const gearPair=node('div',null,'p-gear-pair');
    const col=(g,cls)=>{const c=node('div',null,cls);c.append(visual('gear',g?.key,'装備'),node('strong',g?gearJP(g.key)+' +'+g.tier:'未装備'));return c};
    gearPair.append(col(a,'p-left'),node('span','→','p-arrow'),col(b,'p-right'));row.append(gearPair);(same?unchanged:changed).append(row);
   }
   const count=changed.childElementCount;
   comparison.append(node('h3',count?'交換する装備　'+count+'部位':'4部位とも同じ装備です'),changed);
   const sa=perf.A.sets.filter(x=>x.active),sb=perf.B.sets.filter(x=>x.active);
   const before=sa.map(x=>setJP(x.name)).join('・')||'未成立',after=sb.map(x=>setJP(x.name)).join('・')||'未成立';
   const setInfo=node('p',before===after?(before==='未成立'?'どちらもセット未成立':before+'のセットを維持'):'セット変更　'+before+' → '+after,'p-kept');
   const metrics=perf.comparisons;
   const charges=metrics.ultimateGainEfficiency,heals=metrics.treatmentBonus;
   const impact=node('div',null,'p-impact');
   const addLine=(label,value,tone='')=>{const row=node('div');row.append(node('span',label),node('strong',value,tone));impact.append(row)};
   const totals=new Set(result.rows.filter(r=>!r.isPart&&r.comparisonKind==='total'&&finite(r.percent)).map(r=>r.kind));
   if(!aActivationHeld){
    const shown=result.rows.filter(r=>r.comparisonKind==='total'&&finite(r.percent)&&(!r.isPart||!totals.has(r.kind)));
    for(const r of shown) addLine(readable(skillDisplay(r))+(r.isPart?'（一部）':''),rowRate(r),r.percent>0?'good':r.percent<0?'bad':'');
    if(!shown.length)addLine('攻撃の増減','技別の詳細を参照');
   }
   for(const [label,q] of [['必殺チャージ効率',charges],['回復効率',heals]]){
    const known=!aActivationHeld&&q?.status==='known';
    if(known&&q.delta===0&&label==='回復効率')assumptions.append(node('p',label+'加算 '+bonus(q.a)+' → '+bonus(q.b)));
    else addLine(label+'加算　'+(aActivationHeld?'保留':bonus(q?.a))+' → '+bonus(q?.b),known?points(q.b-q.a):'保留',known?q.delta>0?'good':q.delta<0?'bad':'':'');
   }
   comparison.append(node('h3','性能の変化'),impact,setInfo);
   if(unchanged.childElementCount){
    const more=node('details');more.append(node('summary','変更しない装備を見る（'+unchanged.childElementCount+'部位）'),unchanged);comparison.append(more)
   }
   comparison.append(assumptions);
   if(charges?.status!=='known'||heals?.status!=='known'){const detail=node('details');detail.append(node('summary','効率の保留理由'));for(const q of [charges,heals])if(q?.status!=='known')detail.append(node('p',q?.reason??'根拠がありません'));comparison.append(detail)}
   const numbers=node('details');numbers.append(node('summary','技別ダメージの詳細と保留理由（実機未照合）'));comparison.append(numbers);
   const rows=node('div',null,'p-compare-table'),header=node('div',null,'comparison-row comparison-head');
   ['攻撃名','現装備 A','候補 B','増減率'].forEach(x=>header.append(node('div',x,'n')));rows.append(header);
   const primaryRows=result.rows.filter(r=>!r.isPart);
   const mainKinds=new Set(primaryRows.filter(r=>['total','ratio-only','range'].includes(r.comparisonKind)).map(r=>r.kind));
   const secondaryRows=node('div',null,'p-compare-table');secondaryRows.append(header.cloneNode(true));
   let secondaryCount=0;
   for(const r of result.rows){
    const wrap=node('div',null,'comparison-row');
    wrap.append(node('div',skillDisplay(r)+(r.isPart?'（内訳）':''),'name'),node('div',aActivationHeld?'—':num(r.a),'n'),node('div',num(r.b),'n'),node('div',aActivationHeld?'保留':rowRate(r),'n '+(!aActivationHeld&&finite(r.percent)?r.percent>0?'good':r.percent<0?'bad':'':'')));
    if(aActivationHeld){}else if(r.a===0&&finite(r.b))wrap.append(node('small','基準ダメージ0のため割合なし。絶対差 '+num(r.b),'reason'));
    else if(r.comparisonKind!=='total')wrap.append(node('small',r.reason??'条件が未確認です','reason'));
    else if(r.percent===0)wrap.append(node('small','この攻撃の直接ダメージは変化なし','reason'));
    if(r.isPart&&mainKinds.has(r.kind)){secondaryRows.append(wrap);secondaryCount++}else rows.append(wrap);
   }
   numbers.append(rows);
   if(secondaryCount){const more=node('details');more.append(node('summary','多段攻撃・内訳の比較（'+secondaryCount+'行）'),secondaryRows);comparison.append(more)}
   const issues=[...(result.sideA.issues??[]),...(result.sideB.issues??[])];
   if(issues.length){const more=node('details');more.append(node('summary','未確認の効果と計算上の注意'));for(const issue of new Set(issues))more.append(node('p',readable(issue)));comparison.append(more)}
   const action=node('div',null,'action-row'),saveStatus=node('p','','subtle');saveStatus.setAttribute('role','status');
   const save=button('候補Bの装備を保存する',()=>{
    if(!confirm('候補Bの4部位だけを現装備として保存しますか？ 武器・育成・味方・計算条件は元の現装備の設定を維持します。'))return;
    const saved=saveGear(k,source,B.builds[k].gear);saveStatus.textContent=saved.message;if(saved.ok){save.disabled=true;refreshCards=true;}
   },'primary');
   save.id='p-save';
   const originalWithGear=structuredClone(actual);originalWithGear.gear=structuredClone(B.builds[k].gear);
   if(!validateBuild(bundle,k,originalWithGear)){save.disabled=true;saveStatus.textContent='現装備の育成段階では候補Bを装備できません。'}
   action.append(save,button('現装備の更新へ',()=>{$('show-forward').click();if(activeTab!=='forward')return;nav.scrollIntoView({block:'start'})}));comparison.append(action,saveStatus,node('small','保存ボタンを押すまでは候補を選んでも現装備を変更しません。'));
   returnFocus=triggerButton;comparisonOpen=true;out.hidden=true;query.hidden=true;comparison.hidden=false;
   comparison.focus({preventScroll:true});comparison.scrollIntoView({block:'start'});
  }catch(err){triggerButton.parentElement.querySelector('.p-error')?.remove();const status=node('p','比較できませんでした。'+err.message,'bad p-error');status.setAttribute('role','alert');triggerButton.after(status);}
 }
 function card(e,{rank=null,representative=false}={}){
  const article=node('article',null,'p-card');
  const titles=e.objectives?.length?e.objectives:[e.title??'候補'];
  if(representative)article.append(node('div',titles.join(' / '),'p-purpose'));
  if(rank!==null)article.append(node('div',rank+'位','p-rank'));
  article.append(node('h3',setTitle(e)));
  const overview=node('div',null,'p-card-lines');
  const lines=e.lines??[];
  
  if(representative){
   const purpose=titles.map(t=>t==='バランス'?'複数の技とチャージ効率で選びたい時':t==='火力'?readable(lines[0]).replace(/\s+[\d,.]+$/,'')+'の威力を優先':t==='チャージ重視'?'必殺技のゲージをためやすくしたい時':t.includes('味方')?'味方の与ダメージを伸ばしたい時':'支援に使う能力値を優先');
   article.append(node('p',purpose.join(' ／ '),'p-why'));
  }
  article.append(loadout(e));
  const scoreLine=lines.find(x=>x.startsWith('バランス評価'));

  for(const line of lines){
   if(/確認中|未確認|未実装|仕様があります/.test(line))continue;
   if((representative&&line===scoreLine)||line==='チャージ重視：必殺チャージ効率')continue;
   if(line.startsWith('発動条件：')&&effectCaption(e)){
    overview.append(node('p',e.condition.label+' → '+effectCaption(e),'p-line'));continue;
   }
   const text=readable(line).replace('（選抜候補内）','（候補内）');
   overview.append(node('p',text,'p-line'));
  }
  if(lines.some(x=>/確認中|未確認|未実装|仕様があります/.test(x)))overview.append(node('span',e.condition?'他の未確認効果は含みません':'未確認のセット効果は除外','tag p-held'));
  const partials=[...new Set((e.details??[]).filter(x=>x.includes('合計は対象外')).map(x=>readable(x).split('の合計')[0]))];
  if(partials.length)overview.append(node('p',partials.join('・')+'の合計は未評価です。','p-partial'));
  article.append(overview);
  const adv=node('div',null,'p-advantage');candidateAdvantage(e,adv);article.append(adv);
  const detail=node('details');detail.append(node('summary','技別数値・発動条件と注意点'));
  if(representative&&scoreLine)detail.append(node('p',scoreLine+'。火力の上昇率とは異なります。'));
  const notes=new Set([...lines.filter(x=>/確認中|未確認|未実装|仕様があります/.test(x)),...(e.details??[])].map(readable));
  for(const line of notes){
   if(line.startsWith('技の個別最高値'))continue;
   detail.append(node('p',line));
  }
  detail.append(node('small','ゲームデータからの試算です。実機未照合。'));
  article.append(detail);
  const use=button('この構成を現装備と比較',()=>compareCandidate(e,use),'primary p-use');
  use.dataset.gear=idFor(e);article.append(use);
  return article;
 }
 function tabs(container,options,current,fn){container.replaceChildren();for(const item of options){const b=button(item.label,()=>fn(item.value));b.setAttribute('aria-pressed',String(item.value===current));container.append(b)}}
 function drawView(){
  if(!state||!state.views.length)return;
  const v=state.views[viewIndex],available=['balance','fire','support'].filter(key=>v.sets?.some(s=>s.orders?.[key]?.length));
  if(!available.includes(order))order=available[0]??'balance';
  const phaseBar=node('div',null,'p-tabs'),heading=node('div',null,'p-result-heading');
  heading.append(node('h2',jpOp(state.k)+'のおすすめ装備'),node('p','固定武器：'+weaponJP(state.side.builds[state.k].weaponKey)+' ／ '+((v.stanceLabel?v.stanceLabel+'・':'')+phaseLabel(v.phase)),'subtle'));
  const jump=button('セット別の候補へ ↓',()=>{const t=out.querySelector('.p-set-panel h2');t.setAttribute('tabindex','-1');t.focus({preventScroll:true});t.scrollIntoView({block:'start'})});jump.classList.add('p-jump');heading.append(jump);
  const statePanel=node('section',null,'panel p-result-panel');statePanel.append(heading);
  if(exampleMode)statePanel.append(node('p','使用例：おすすめ構成を開くと、技別のダメージ差を確認できます。','subtle'));
  if(state.views.length>1){tabs(phaseBar,state.views.map((x,i)=>({value:i,label:(x.stanceLabel?x.stanceLabel+'・':'')+phaseLabel(x.phase)})),viewIndex,i=>{viewIndex=i;drawView();out.querySelector('.p-result-panel .p-tabs [aria-pressed=true]')?.focus({preventScroll:true})});phaseBar.setAttribute('aria-label','形態・発動条件');statePanel.append(phaseBar);}
  if(v.phase==='on')statePanel.append(node('p','各セットがそれぞれ発動した場合を比べます。発動条件を確認できないセットは「発動前」でご覧ください。','calculation-warning'));
  const picks=node('div',null,'p-picks'),seen=new Map();
  for(const e of v.picks??[]){
   const id=idFor(e);if(seen.has(id)){const old=seen.get(id);old.objectives=[...new Set([...old.objectives,...(e.objectives??[e.title])])]}
   else seen.set(id,{...e,objectives:[...(e.objectives??[e.title])]});
  }
  for(const e of [...seen.values()].slice(0,3))picks.append(card(e,{representative:true}));
  if(!seen.size)statePanel.append(node('p','この条件で評価できる代表案はありません。セット別の結果や発動前条件を確認してください。','calculation-warning'));
  else statePanel.append(picks);
  const missing=[];
  const objectives=[...seen.values()].flatMap(x=>x.objectives??[]);
  if(!objectives.includes('バランス'))missing.push('バランス：共通技・チャージ効率を評価できないため保留。');
  if(!objectives.includes('火力'))missing.push('火力：比較可能な攻撃の合計または内訳が不足しているため保留。');
  if(!objectives.some(x=>/支援|チャージ/.test(x)))missing.push('支援・運用：確認済みの共通指標で順位を付けられないため保留。');
  if(missing.length&&seen.size)statePanel.append(node('p',missing.join(' '),'calculation-warning'));
  if(v.notes?.length){const n=node('details');n.append(node('summary','おすすめの判定範囲'));for(const line of v.notes)n.append(node('p',line));statePanel.append(n)}
  const setPanel=node('section',null,'panel p-set-panel');setPanel.append(node('h2','セット別に見る'),node('p','セットを開くと、同じ目的で上位3構成を比較できます。','subtle'));
  const controls=node('div',null,'p-tabs');controls.setAttribute('aria-label','セット内の順位条件');
  const chargeOnly=v.sets?.flatMap(x=>x.orders?.support??[]).every(x=>x.supportLabel==='チャージ重視');
  tabs(controls,available.map(key=>({value:key,label:key==='support'&&chargeOnly?'チャージ順':orderName[key]})),order,key=>{order=key;drawView();$('p-set-'+key)?.focus()});
  [...controls.children].forEach((b,i)=>b.id='p-set-'+available[i]);setPanel.append(controls);
  const list=node('div',null,'p-set-list');
  const sets=[...(v.sets??[])];
  sets.sort((a,b)=>{
   if(a.set===null||b.set===null)return a.set===b.set?0:a.set===null?1:-1;
   // Within-set support dimensions may have different units, so keep set name
   // order for that objective rather than inventing a global scalar.
   const field=order==='balance'?'score':order==='fire'?'fire':null;
   if(!field)return 0;
   return (b.orders?.[order]?.[0]?.[field]??-Infinity)-(a.orders?.[order]?.[0]?.[field]??-Infinity)||0;
  });
  for(const s of sets){
   if(s.set===null)list.append(node('h3','セット未成立（別枠）','p-free-heading'));
   const e=s.orders?.[order]?.[0],title=setTitle(s),d=node('details',null,'p-set'),key=viewIndex+'/'+String(s.set),summary=node('summary');
   d.dataset.set=s.set??'none';if(e&&s.set){
    const item=e.gear.find(g=>g?.key&&bundle.gear.pieces[g.key]?.set===s.set);
    if(item){const icon=visual('gear',item.key,'');icon.classList.add('set-icon');summary.append(icon)}
   }
   summary.append(node('strong',title),node('span',s.set?'3部位以上で成立':'3部位効果なし','p-set-condition'));
   const fullEffect=translateLabel(s.effectText||'条件付き効果は詳細で確認');
   const segments=fullEffect.split(' ／ ');
   const conditional=segments.filter(s=>s.startsWith('条件付き'));
   const featured=v.phase==='on'&&e?.condition?(effectCaption(e)||(conditional.length===1?conditional[0]:e.condition.label)):segments[0];
   const description=node('span',featured ,'p-set-effect');
   if(e)summary.append(description,node('span',translateLabel((e.lines??[])[0]??'候補を確認'),'p-set-summary'),node('span','上位 '+Math.min(s.orders[order].length,3)+'構成を見る','p-open-label'));
   else summary.append(description,node('span','この目的では評価保留','p-open-label'));
   d.append(summary);
   const content=node('div',null,'p-set-body');
   const rows=s.orders?.[order]??[];
   function populate(){
    if(content.children.length)return;
    const effects=node('details');effects.append(node('summary','セット効果の詳細'),node('p',fullEffect));content.append(effects);
    if(rows.length){
     content.append(node('p',translateLabel(s.orderLabels?.[order]??orderName[order]),'subtle'));
     const cards=node('div',null,'p-set-cards');for(const [i,entry] of rows.slice(0,3).entries())cards.append(card(entry,{rank:i+1}));
     content.append(cards);
    }else content.append(node('p','この目的で順位付けできる構成はありません。別の目的または発動条件を確認してください。'));
   }
   d.append(content);d.open=opened.get(key)===true;if(d.open)populate();d.addEventListener('toggle',()=>{if(!d.isConnected)return;opened.set(key,d.open);const label=d.querySelector('.p-open-label');if(rows.length)label.textContent=d.open?'構成を閉じる':'上位 '+Math.min(rows.length,3)+'構成を見る';if(d.open)populate()});list.append(d);
  }
  if(!list.children.length)setPanel.append(node('p','計算できるセット別候補はありません。'));
  else setPanel.append(list);
  const scope=node('details');scope.append(node('summary','探索範囲と計算根拠'),node('p','一次評価：セット成立 '+state.counts.set.toLocaleString('ja-JP')+' 通り、セット未成立 '+state.counts.free.toLocaleString('ja-JP')+' 通り。 '+state.counts.kept.toLocaleString('ja-JP')+'件を精密評価候補として選抜。全組み合わせの最高値は保証しません。'));
  for(const line of state.notes??[])scope.append(node('p',line));setPanel.append(scope);
  out.replaceChildren(statePanel,setPanel);
  state.renderBaselineKey=searchKey('display-baseline',releaseId,getBaseline(state.k));
 }
 function draw(result,counts,k,side,cacheKey){
  const views=result.views??[];
  state={...result,views,counts,k,side,cacheKey};
  if(!views.length){msg.textContent='評価できる候補がありません。条件を変えて再試行してください。';return false}
  viewIndex=0;order='balance';drawView();
  if(activeTab==='plan'){out.querySelector('h2')?.setAttribute('tabindex','-1');out.querySelector('h2')?.focus({preventScroll:true});out.scrollIntoView({block:'start'})}
  return true;
 }
 go.onclick=()=>{
  if(releaseInvalid||activeRequest)return;
  onSearchStart?.();if(!weapon.value){clear();msg.textContent='武器を選んでください。';return}
  const target=op.value,side=fullBuild(bundle,target,weapon.value);
  const inputs={target,side,conditions:defaultConditions(),scope:'single-gold-max-refinement'};
  let key;try{key=searchKey('recommend',releaseId,inputs)}catch(err){clear();finish('検索条件が無効です。設定を確認してください。');return}
  // The visible answer itself is already the exact single-query cache. Keep
  // its DOM, selected phase and expanded set only when baseline also matches.
  if(state?.cacheKey===key&&state.renderBaselineKey===searchKey('display-baseline',releaseId,getBaseline(target))&&!comparisonOpen&&out.children.length){
   finish('前回と同じ条件です。検索済みの結果を表示しました。');
   out.querySelector('h2')?.setAttribute('tabindex','-1');out.querySelector('h2')?.focus({preventScroll:true});out.scrollIntoView({block:'start'});return;
  }
  clear();const cached=resultsCache.get(key);
  if(cached){
   finish('前回と同じ条件です。検索済みの結果を表示しました。');
   try{if(draw(cached.result,cached.counts,target,side,key))return;}catch{resultsCache.clear();}
   clear(); // no incomplete or corrupt cache output
  }
  if(!worker)try{worker=new Worker(new URL('./propose-worker.mjs',import.meta.url),{type:'module'})}catch(err){finish('探索を開始できませんでした。再試行してください。',true);return}
  const id=++requestSeq;
  activeRequest={id,key};go.disabled=true;example.disabled=true;go.setAttribute('aria-busy','true');go.textContent='探索中…';stop.hidden=false;bar.hidden=false;bar.removeAttribute('value');msg.textContent='探索中：組み合わせを選んでいます…';
  slowTimer=setTimeout(()=>{if(activeRequest?.id===id){delayed=true;msg.textContent+='　処理が続いています。中止できます。'}},5000);
  const current=worker;
  const currentRequest=()=>worker===current&&activeRequest?.id===id;
  worker.onerror=()=>{if(currentRequest())finish('探索を開始できませんでした。再試行してください。',true)};
  worker.onmessageerror=()=>{if(currentRequest())finish('探索結果を受信できませんでした。再試行してください。',true)};
  worker.onmessage=({data:d})=>{
   if(!currentRequest()||d.id!==id)return;
   if(d.error){
    if(d.stage==='release'){invalidateRelease('データ版を確認できません。ページを再読み込みしてください。');onReleaseError?.(d.error);}
    else finish('探索できませんでした。再度お試しください。 '+d.error,true);
    return;
   }
   if(d.result){
    finish('探索が完了しました。 '+d.counts.kept.toLocaleString('ja-JP')+'件を比較しました。');
    try{if(draw(d.result,d.counts,target,side,key))resultsCache.set(key,{result:d.result,counts:d.counts});}
    catch(err){clear();finish('検索結果を表示できませんでした。もう一度お試しください。',true);}
    return;
   }
   if(d.stage==='release'){bar.removeAttribute('value');msg.textContent='計算データを確認中…';return;}
   bar.max=d.total||1;bar.value=d.done||0;
   msg.textContent=(d.stage==='shortlist'?'組み合わせを選抜中　'+num(d.done)+' / '+num(d.total)+'通り':'候補を計算中　'+num(d.done)+' / '+num(d.total)+'件')+(delayed?'　処理が続いています。中止できます。':'');
  };
  try{worker.postMessage({id,...inputs,releaseId,cacheVersion:SEARCH_CACHE_VERSION})}
  catch(err){finish('探索条件を送信できませんでした。再試行してください。',true)}
 };
 return {invalidateRelease};
}
