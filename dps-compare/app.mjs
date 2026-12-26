import {assertBundle, jpOp, ATTR_JP, copy, weaponChoices, gearChoices, gearTierCount, SKILL_KEYS, LEVEL_CAP, LEVEL_MIN, SKILL_CAP, defaultBuilds, updateBuild, validateBuild, calculate, getStats} from './model.mjs';
const $=id=>document.getElementById(id), fmt=v=>Number.isFinite(v)?Math.round(v).toLocaleString('ja-JP'):'—', pct=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const storage='endfield_dps_compare_v1';
let bundle,presets,names,preset,A,B,active='A',opened=new Set(),timer,memberFilter='';
const skillLabels={basic:'通常攻撃',battle:'戦技',combo:'連携技',ultimate:'必殺技'};
const gearNames=['グローブ','防具','補助装備1','補助装備2'];
const roman=['未昇進','昇進Ⅰ','昇進Ⅱ','昇進Ⅲ','昇進Ⅳ'];
const wpName=k=>names.weapon[k]||k||'なし',gName=k=>names.gear[k]||k||'なし';
const select=(op,field,val,opts,i='')=>'<select data-op="'+esc(op)+'" data-field="'+field+'" data-index="'+i+'">'+opts.map(([n,label])=>'<option value="'+esc(n)+'"'+(String(n)===String(val)?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
const nopts=(min,max,fn=v=>String(v))=>Array.from({length:max-min+1},(_,i)=>[i+min,fn(i+min)]);
const field=(label,html,wide='')=>'<label class="'+wide+'">'+esc(label)+html+'</label>';
function store(){try{localStorage.setItem(storage,JSON.stringify({id:preset.id,A,B,active}))}catch{}}
function choose(id,restore){
 preset=presets.find(x=>x.id===id)||presets[0];
 A=defaultBuilds(bundle,preset); B=copy(A);
 if(restore&&restore.id===preset.id&&preset.team.every(k=>validateBuild(bundle,k,restore.A?.[k])&&validateBuild(bundle,k,restore.B?.[k]))){A=copy(restore.A);B=copy(restore.B);active=restore.active==='B'?'B':'A';}else active='A';
 opened.clear();renderTeam();renderEditor();compute();store();
}
function renderTeam(){
 const filtered=presets.filter(x=>!memberFilter||x.team.includes(memberFilter));
 $('preset').innerHTML=filtered.length?filtered.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===preset.id?' selected':'')+'>'+esc(x.title)+'｜'+x.team.map(k=>jpOp(k)).join('・')+'</option>').join(''):'<option value="">対象編成なし</option>';
 $('preset').disabled=!filtered.length;
 $('presetCount').textContent=filtered.length+' / '+presets.length+' 編成';
 $('teamMembers').innerHTML=preset.team.map(k=>'<div class="member">'+esc(jpOp(k))+'<small>'+esc(ATTR_JP[bundle.operators[k].element]||bundle.operators[k].element)+'　★'+bundle.operators[k].rarity+'</small></div>').join('');
 $('presetNote').textContent=preset.archive?'参考行動表（旧版の試算用・実機未照合）。固定の行動順のみ比較します。':'公開版の行動表（エンジン付属の実機測定を参照）。固定順・最適化なし。';
 $('presetSource').href=preset.source;
}
function current(){return active==='A'?A:B}
function renderEditor(){
 $('tabA').setAttribute('aria-pressed',String(active==='A'));$('tabB').setAttribute('aria-pressed',String(active==='B'));
 $('editModeNote').textContent=active==='A'?'Aを編集中：現在の育成状態を入力してください。':'Bを編集中：変更したい項目だけ操作してください。';
 const old=Array.from(document.querySelectorAll('.editCard details[open]')).map(x=>x.dataset.op);
 old.forEach(k=>opened.add(k));
 $('editCards').innerHTML=preset.team.map((op)=>{
  const b=current()[op], opts=weaponChoices(bundle,op), w=bundle.weapons[b.weaponKey], stats=getStats(bundle,b);
  const attrStats=stats?'<div class="statStrip">'+[['攻撃力',fmt(stats.attack)],['筋力',fmt(stats.attributes.STR)],['敏捷',fmt(stats.attributes.AGL)],['知性',fmt(stats.attributes.INT)],['意志',fmt(stats.attributes.WIL)],['会心率',(stats.critRate*100).toFixed(1)+'%'],['アーツ強度',fmt(stats.artsIntensity)],['必殺チャージ効率',(stats.ultGainEfficiency*100).toFixed(1)+'%']].map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('')+'</div>':'';
  return '<article class="editCard" data-op="'+esc(op)+'"><div class="cardHead"><h3>'+esc(jpOp(op))+'</h3><p>'+esc(ATTR_JP[bundle.operators[op].element]||bundle.operators[op].element)+'</p></div><div class="cardBody"><div class="fields">'+
    field('キャラLv',select(op,'level',b.level,nopts(LEVEL_MIN[b.elite],LEVEL_CAP[b.elite],v=>'Lv'+v)))+
    field('昇進',select(op,'elite',b.elite,nopts(0,4,v=>roman[v])))+
    field('潜在',select(op,'potential',b.potential,nopts(0,5,v=>v+'凸')))+
    '</div><p class="subhead">武器・基質</p><div class="fields">'+
    field('武器',select(op,'weaponKey',b.weaponKey??'',[['','なし'],...opts.map(x=>[x.key,'★'+x.rarity+' '+wpName(x.key)])]),'wide')+
    field('武器Lv',select(op,'weaponLevel',b.weaponLevel,nopts(LEVEL_MIN[b.weaponBreakthrough],LEVEL_CAP[b.weaponBreakthrough],v=>'Lv'+v)))+
    field('武器突破',select(op,'weaponBreakthrough',b.weaponBreakthrough,nopts(0,4,v=>v===0?'未突破':'突破'+v)))+
    field('武器潜在',select(op,'weaponPotential',b.weaponPotential,nopts(0,5,v=>v+'凸')))+
    field('基質 1 / 属性',select(op,'essence',b.essence[0],nopts(0,6),0))+
    field('基質 2 / 攻撃等',select(op,'essence',b.essence[1],nopts(0,6),1))+
    field('基質 3 / 武器効果',select(op,'essence',b.essence[2],nopts(0,3),2))+
    (w?'<p class="small muted wide">'+w.components.map(c=>esc(ATTR_JP[c.tag]||c.tag||c.key)+' Lv'+(b.weaponColumns?.[c.key]??'—')).join(' / ')+'</p>':'')+
    '</div><p class="subhead">スキル</p><div class="fields skills">'+SKILL_KEYS.map(k=>field(skillLabels[k],select(op,'skills',b.skills[k],nopts(1,SKILL_CAP[b.elite],v=>v>9?'特化'+['Ⅰ','Ⅱ','Ⅲ'][v-10]:'Lv'+v),k))).join('')+'</div><details data-op="'+esc(op)+'" '+(opened.has(op)?'open':'')+'><summary>装備・能力ノード・ステータス</summary><div class="gearGrid">'+b.gear.map((g,i)=>field(gearNames[i],select(op,'gearKey',g?.key??'',[['','なし'],...gearChoices(bundle,i,b.elite).map(x=>[x.key,'★'+x.rarity+' '+gName(x.key)])],i))+field('精錬',select(op,'gearTier',g?.tier??0,nopts(0,g?gearTierCount(bundle.gear.pieces[g.key])-1:0,v=>v===0?'未精錬':'+'+v),i))).join('')+'</div><div class="fields">'+field('属性能力ノード',select(op,'attributeNodes',b.talentNodes?b.talentNodes.attribute:'all',[['all','昇進に応じて全解放'],...nopts(0,4,v=>v+'段階')]),'wide')+'</div><p class="small muted">素質・装備適正は昇進に応じて解放。降格すると装備できないアイテムは外れます。精錬は装備ごとに同じ段階。</p>'+attrStats+'</details></div></article>';
 }).join('');
 document.querySelectorAll('.editCard details').forEach(d=>d.addEventListener('toggle',()=>{d.open?opened.add(d.dataset.op):opened.delete(d.dataset.op)}));
}
function warnFor(result,label){
 if(!result.ok)return '<div class="warning"><b>'+label+'：算出不可</b><p>'+esc(result.reason)+'</p>'+(result.problems?.length?'<p>'+esc(result.problems.slice(0,3).map(x=>jpOp(x.op)+': '+x.problem).join(' / '))+'</p>':'')+'</div>';
 let notes=[];
 if(result.fragile)notes.push('行動時間の仮定により '+result.fragile+' 件の判定が変化する可能性');
 if(result.optional)notes.push('任意行動 '+result.optional+' 件をスキップ');
 if(result.caveats.length)notes.push('未計上 '+result.caveats.length+' 項目');
 return notes.length?'<p class="small muted">'+label+'：'+esc(notes.join(' / '))+'</p>':'';
}
function describeChanges(){
 const lines=[];
 for(const key of preset.team){
  const a=A[key],b=B[key],p=[];
  if(a.level!==b.level)p.push('キャラLv '+a.level+' → '+b.level);
  if(a.elite!==b.elite)p.push(roman[a.elite]+' → '+roman[b.elite]);
  if(a.potential!==b.potential)p.push('潜在 '+a.potential+' → '+b.potential);
  if(a.weaponKey!==b.weaponKey)p.push(wpName(a.weaponKey)+' → '+wpName(b.weaponKey));
  if(a.weaponLevel!==b.weaponLevel)p.push('武器Lv '+a.weaponLevel+' → '+b.weaponLevel);
  if(a.weaponBreakthrough!==b.weaponBreakthrough)p.push('武器突破 '+a.weaponBreakthrough+' → '+b.weaponBreakthrough);
  if(a.weaponPotential!==b.weaponPotential)p.push('武器潜在 '+a.weaponPotential+' → '+b.weaponPotential);
  if(a.essence.join('')!==b.essence.join(''))p.push('基質 '+a.essence.join('')+' → '+b.essence.join(''));
  for(const k of SKILL_KEYS)if(a.skills[k]!==b.skills[k])p.push(skillLabels[k]+' '+a.skills[k]+' → '+b.skills[k]);
  for(let i=0;i<4;i++)if(JSON.stringify(a.gear[i])!==JSON.stringify(b.gear[i]))p.push(gearNames[i]+' '+gName(a.gear[i]?.key)+' +'+(a.gear[i]?.tier??0)+' → '+gName(b.gear[i]?.key)+' +'+(b.gear[i]?.tier??0));
  if(JSON.stringify(a.talentNodes)!==JSON.stringify(b.talentNodes))p.push('属性能力ノード変更');
  if(p.length)lines.push('<div class="changeItem"><b>'+esc(jpOp(key))+'</b>'+esc(p.join(' ／ '))+'</div>');
 }
 $('changes').innerHTML=lines.length?lines.join(''):'<p class="small muted">まだ設定の差はありません。</p>';
}
function compute(){
 clearTimeout(timer);
 const ra=calculate(bundle,preset,A),rb=calculate(bundle,preset,B);
 $('dpsA').textContent=ra.ok?fmt(ra.dps):'—';$('dpsB').textContent=rb.ok?fmt(rb.dps):'—';
 $('timeA').textContent=ra.ok?ra.seconds.toFixed(1)+'秒 / '+fmt(ra.damage)+'ダメージ':'行動不成立';$('timeB').textContent=rb.ok?rb.seconds.toFixed(1)+'秒 / '+fmt(rb.damage)+'ダメージ':'行動不成立';
 const both=ra.ok&&rb.ok&&ra.dps>0,delta=both?(rb.dps/ra.dps-1)*100:null;
 $('delta').textContent=both?pct(delta):'—';$('delta').className=delta>0?'positive':delta<0?'negative':'';
 $('deltaAbs').textContent=both?(rb.dps>=ra.dps?'+':'')+fmt(rb.dps-ra.dps)+' DPS':'比較不可';
 $('calcStatus').textContent=ra.ok&&rb.ok?'試算結果':'要確認';
 $('warnings').innerHTML=warnFor(ra,'A')+warnFor(rb,'B');
 const max=Math.max(1,...(ra.ok?ra.per.map(x=>x.dps):[]),...(rb.ok?rb.per.map(x=>x.dps):[]));
 $('individual').innerHTML=preset.team.map(key=>{
  const a=ra.ok?ra.per.find(x=>x.key===key)?.dps??0:null,b=rb.ok?rb.per.find(x=>x.key===key)?.dps??0:null;
  const dp=a!=null&&b!=null&&a>0?pct((b/a-1)*100):'—';
  return '<div class="row"><div class="rowName"><span>'+esc(jpOp(key))+'</span><span>'+dp+'</span></div>'+[['chartA',a],['chartB',b]].map(([c,v])=>'<div class="barLine"><div class="barTrack"><i class="'+c+'" style="width:'+((v??0)/max*100).toFixed(1)+'%"></i></div><span>'+fmt(v)+'</span></div>').join('')+'</div>';
 }).join('');
 $('caveats').innerHTML=[['A',ra],['B',rb]].map(([n,r])=>'<p><b>'+n+'</b>：'+(r.caveats?.length??0)+' 項目</p>'+(r.caveats?.length?'<ul>'+r.caveats.map(c=>'<li>'+esc(c.op?jpOp(c.op)+'：':'')+esc(c.text)+'</li>').join('')+'</ul>':'')).join('');
 describeChanges();
}
function schedule(){clearTimeout(timer);$('calcStatus').textContent='更新中';timer=setTimeout(compute,80);}
async function init(){
 try{
  [bundle,presets,names,window.weaponBreakthrough]=await Promise.all(['bundle.json','presets.json','jp-names.json','breakthrough.json'].map(p=>fetch(p).then(r=>{if(!r.ok)throw Error(p+' の読込失敗');return r.json()})));assertBundle(bundle);bundle.weaponBreakthrough=window.weaponBreakthrough;
  $('memberFilter').innerHTML='<option value="">すべて</option>'+[...new Set(presets.flatMap(p=>p.team))].sort((a,b)=>jpOp(a).localeCompare(jpOp(b),'ja')).map(k=>'<option value="'+esc(k)+'">'+esc(jpOp(k))+'</option>').join('');
  let saved=null;try{saved=JSON.parse(localStorage.getItem(storage)||'null')}catch{}
  choose(saved?.id,saved);
  $('loading').hidden=true;$('workspace').hidden=false;
  $('preset').addEventListener('change',e=>{if(e.target.value!==preset.id&&(!confirm('編成を変更するとA・Bの設定は初期値に戻ります。よろしいですか？'))){renderTeam();return;}choose(e.target.value)});
  $('memberFilter').addEventListener('change',e=>{memberFilter=e.target.value;const next=presets.find(p=>!memberFilter||p.team.includes(memberFilter));if(next&&!preset.team.includes(memberFilter)&&memberFilter){if(confirm('絞り込み条件に合う編成へ切り替えますか？ A・Bは初期値に戻ります。'))choose(next.id);else {memberFilter='';$('memberFilter').value='';renderTeam();}}else renderTeam();});
  $('tabA').onclick=()=>{active='A';renderEditor();store()};
  $('tabB').onclick=()=>{active='B';renderEditor();store()};
  $('clone').onclick=()=>{if(JSON.stringify(A)!==JSON.stringify(B)&&!confirm('Bの変更を現在のAで上書きしますか？'))return;B=copy(A);active='B';renderEditor();compute();store()};
  $('reset').onclick=()=>{if(!confirm('編集中の設定を初期値へ戻しますか？'))return;if(active==='A')A=defaultBuilds(bundle,preset);else B=defaultBuilds(bundle,preset);renderEditor();compute();store()};
  $('editCards').addEventListener('change',e=>{const el=e.target;if(!(el instanceof HTMLSelectElement))return;const {op,field,index}=el.dataset;if(!op||!field||!current()[op])return;const stringField=['weaponKey','gearKey','attributeNodes'].includes(field);const value=stringField?el.value:Number(el.value);updateBuild(current()[op],bundle,field,value,field==='skills'?index:Number(index));renderEditor();const updated=[...document.querySelectorAll('select[data-op]')].find(x=>x.dataset.op===op&&x.dataset.field===field&&x.dataset.index===index);updated?.focus({preventScroll:true});store();schedule()});
 }catch(e){$('loading').textContent='計算データを読み込めませんでした。再読み込みしてください。 '+e.message;console.error(e);}
}
init();
