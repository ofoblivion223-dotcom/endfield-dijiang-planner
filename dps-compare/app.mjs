import {assertBundle, jpOp, ATTR_JP, copy, weaponChoices, gearChoices, gearTierCount, SKILL_KEYS, LEVEL_CAP, LEVEL_MIN, SKILL_CAP, defaultBuilds, updateBuild, validateBuild, calculate, getStats} from './model.mjs';
import {autoPreset,resolvePreset,rosterKeys,validTeam} from './auto.mjs';
import {templateList,templateReason,applyGearTemplate} from './templates.mjs';
const $=id=>document.getElementById(id), fmt=v=>Number.isFinite(v)?Math.round(v).toLocaleString('ja-JP'):'—', pct=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const storage='endfield_dps_compare_v1';
let bundle,presets,names,icons,gearTemplates,preset,A,B,active='A', editingOp=null;
let editorTierMode='keep';
let history=[],editorSnapshot=null;
let draftTeam=[],draftIndex=0,searchMode="free",worker,calcId=0,calcTimer=null,busy=false,pending=null,lastCalc=null,desiredKey=null;
const skillLabels={basic:'通常攻撃',battle:'戦技',combo:'連携技',ultimate:'必殺技'};
const gearNames=['グローブ','防具','補助装備1','補助装備2'];
const componentLabels={...ATTR_JP,'ULT Efficiency':'必殺チャージ効率','Main Attribute':'主能力値','Arts Intensity':'アーツ強度','Treatment Efficiency':'治療効率','Cryo DMG':'寒冷ダメージ','Electric DMG':'電磁ダメージ','Heat DMG':'灼熱ダメージ','Nature DMG':'自然ダメージ'};
const portrait=op=>window.DijiangPortraits?.[op==='Mi Fu'?'Mifu':op.replace(/ \(female\)| \(male\)/g,'')];
const photo=op=>portrait(op)?'<img class="actorPic" src="../dijiang/'+esc(portrait(op))+'" alt="" loading="lazy">':'<span class="actorPic noImage" aria-hidden="true">'+esc(jpOp(op).slice(0,1))+'</span>';
function itemImage(type,key){const url=icons?.[type]?.[key];return url?'<img class="itemIcon" src="'+esc(url)+'" alt="" loading="lazy">':'<span class="itemIcon noImage" aria-hidden="true">'+(key?'画像なし':'—')+'</span>';}
const imagePicker=(op,field,val,opts,i='',type='weapon')=>'<div class="imageSelect">'+select(op,field,val,opts,i)+'<button class="imagePick" type="button" data-pick-field="'+field+'" data-pick-index="'+i+'" aria-label="画像から'+(type==='weapon'?'武器':'装備')+'を選ぶ">'+itemImage(type,val)+'<span>画像で選ぶ</span></button></div>';
const roman=['未昇進','昇進Ⅰ','昇進Ⅱ','昇進Ⅲ','昇進Ⅳ'];
const wpName=k=>names.weapon[k]||k||'なし',gName=k=>names.gear[k]||k||'なし';
const select=(op,field,val,opts,i='')=>'<select data-op="'+esc(op)+'" data-field="'+field+'" data-index="'+i+'">'+opts.map(([n,label])=>'<option value="'+esc(n)+'"'+(String(n)===String(val)?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select>';
const nopts=(min,max,fn=v=>String(v))=>Array.from({length:max-min+1},(_,i)=>[i+min,fn(i+min)]);
const field=(label,html,wide='')=>html.startsWith('<div class="imageSelect"')?'<div class="imageField '+wide+'"><span>'+esc(label)+'</span>'+html.replace('<select ','<select aria-label="'+esc(label)+'" ')+'</div>':'<label class="'+wide+'">'+esc(label)+html+'</label>';
function store(){try{localStorage.setItem(storage,JSON.stringify({id:preset.id,A,B,active}))}catch{}}
function choose(id,restore,retain=false){
 const oldA=A,oldB=B;
 preset=resolvePreset(bundle,presets,id)||autoPreset(bundle,presets[0].team);
 A=defaultBuilds(bundle,preset); B=copy(A);
 if(restore&&restore.id===preset.id&&preset.team.every(k=>validateBuild(bundle,k,restore.A?.[k])&&validateBuild(bundle,k,restore.B?.[k]))){A=copy(restore.A);B=copy(restore.B);active=restore.active==='B'?'B':'A';}
 else {active='A';if(retain&&oldA&&oldB)for(const k of preset.team){if(validateBuild(bundle,k,oldA[k])&&validateBuild(bundle,k,oldB[k])){A[k]=copy(oldA[k]);B[k]=copy(oldB[k]);}}}
 editingOp=null;renderTeam();renderCards();compute();syncUndo();store();
}
const normalize=v=>String(v??'').normalize('NFKC').toLocaleLowerCase('ja').trim();
function searchMatches(query,values){const hay=normalize(values.join(' '));return normalize(query).split(/\s+/).filter(Boolean).every(word=>hay.includes(word));}
function snapshot(){return {id:preset.id,A:copy(A),B:copy(B),active};}
function remember(){history.push(snapshot());if(history.length>40)history.shift();}
function syncUndo(){ $('undo').disabled=!history.length; }
function restore(snap){preset=resolvePreset(bundle,presets,snap.id);A=copy(snap.A);B=copy(snap.B);active=snap.active;renderTeam();renderCards();compute();syncUndo();}
function renderTeam(){
 $('bulkTemplateStatus').textContent='';
 $('presetCount').textContent=preset.auto?'自由編成':presets.length+' 登録編成';
 $('selectedTeam').innerHTML='<strong>'+esc(preset.title)+'</strong><div class="selectedRoster">'+preset.team.map((k,i)=>'<div>'+photo(k)+'<span>'+esc(jpOp(k))+(preset.auto&&i===0?' <small>操作</small>':'')+'</span></div>').join('')+'</div>';
 $('presetNote').textContent=preset.auto?'開始SP300・必殺満タン。操作キャラの通常攻撃3セット、戦技→重攻撃→連携→必殺を3周試行。発動不可の技は除外します。最適化や味方通常攻撃は含みません。':preset.archive?'旧版の参考行動表・実機未照合。固定の行動順のみ比較します。':'公開版の行動表（エンジン付属の実機測定を参照）。固定順・最適化なし。';
 $('presetSource').href=preset.source;
 $('presetSource').textContent=preset.auto?'計算エンジンの出典':'行動表の出典';$('autoControl').hidden=!preset.auto;$('autoTrace').hidden=!preset.auto;
}
function renderTeamOptions(){
 const q=$('teamSearch').value,filtered=presets.filter(p=>searchMatches(q,[p.title,...p.team,...p.team.map(jpOp)]));
 $('teamSearchStatus').textContent=filtered.length+' / '+presets.length+' 編成';
 $('teamOptions').innerHTML=filtered.length?filtered.map(p=>'<button type="button" class="teamOption" data-preset="'+esc(p.id)+'" aria-pressed="'+(preset.id===p.id)+'"><div class="teamOptionTitle"><strong>'+esc(p.title)+'</strong><span>'+(p.id===preset.id?'選択中':p.archive?'参考行動表':'公開版の行動表')+'</span></div><div class="selectedRoster">'+p.team.map(k=>'<div>'+photo(k)+'<span>'+esc(jpOp(k))+'</span></div>').join('')+'</div></button>').join(''):'<p class="emptyState">対応する編成がありません。現在の編成は変更されていません。</p>';
}
function renderFreeOptions(){
 const q=$('opSearch').value,keys=rosterKeys(bundle).filter(k=>searchMatches(q,[k,jpOp(k),ATTR_JP[bundle.operators[k].element]??'']));
 $('opSearchStatus').textContent=keys.length+' / '+rosterKeys(bundle).length+' 人';
 $('operatorOptions').innerHTML=keys.map(k=>{
   const chosen=draftTeam.indexOf(k);
   return '<button type="button" class="operatorOption" data-key="'+esc(k)+'" aria-pressed="'+(chosen!==-1)+'">'+photo(k)+'<b>'+esc(jpOp(k))+'</b><small>'+esc(chosen!==-1?'枠'+(chosen+1):ATTR_JP[bundle.operators[k].element]??'')+'</small></button>';
 }).join('')||'<p class="emptyState">一致するキャラがありません。</p>';
}
function renderDraft(){
 $('draftSlots').innerHTML=draftTeam.map((k,i)=>'<button type="button" class="draftSlot" data-slot="'+i+'" aria-pressed="'+(i===draftIndex)+'">'+(k?photo(k):'<span class="actorPic noImage">＋</span>')+'<span>'+esc(k?jpOp(k):'未選択')+'</span><small>'+(i===0?'操作キャラ':'枠 '+(i+1))+'</small></button>').join('');
 $('applyRoster').disabled=!validTeam(bundle,draftTeam);renderFreeOptions();
}
function setTeamMode(mode){
 searchMode=mode;$('freeMode').setAttribute('aria-pressed',String(mode==='free'));$('presetMode').setAttribute('aria-pressed',String(mode==='preset'));
 $('freeTeam').hidden=mode!=='free';$('presetTeam').hidden=mode!=='preset';
 if(mode==='free')renderDraft();else renderTeamOptions();
}
function fieldDiff(a,b){
 const p=[];
 const add=(key,label,x,y)=>{if(JSON.stringify(x)!==JSON.stringify(y))p.push({key,label,before:String(x??'なし'),after:String(y??'なし')})};
 add('level','キャラLv',a.level,b.level);add('elite','昇進',roman[a.elite],roman[b.elite]);add('potential','潜在',a.potential,b.potential);
 add('weaponKey','武器',wpName(a.weaponKey),wpName(b.weaponKey));add('weaponLevel','武器Lv',a.weaponLevel,b.weaponLevel);add('weaponBreakthrough','武器突破',a.weaponBreakthrough,b.weaponBreakthrough);add('weaponPotential','武器潜在',a.weaponPotential,b.weaponPotential);
 add('essence','基質',a.essence.join(''),b.essence.join(''));for(const k of SKILL_KEYS)add('skills-'+k,skillLabels[k],a.skills[k],b.skills[k]);
 for(let i=0;i<4;i++)add('gear-'+i,gearNames[i],gName(a.gear[i]?.key)+(a.gear[i]?' +'+a.gear[i].tier:''),gName(b.gear[i]?.key)+(b.gear[i]?' +'+b.gear[i].tier:''));
 add('talentNodes','属性能力ノード',a.talentNodes?.attribute??'全解放',b.talentNodes?.attribute??'全解放');return p;
}
function current(){return active==='A'?A:B}
function setupSummary(op,build,label,side,baseline){
 const skills=SKILL_KEYS.map(k=>build.skills[k]).join(' / '),changes=baseline?fieldDiff(baseline,build):[],diff=changes.length>0;
 const cls=(keys)=>changes.some(x=>keys.includes(x.key))?' changedField':'';
 return '<button class="setupSummary '+(diff?'modified':'')+'" aria-label="'+esc(jpOp(op)+' '+label+'の設定を編集')+'" data-edit-op="'+esc(op)+'" data-side="'+side+'" type="button"><div class="setupTitle"><b>'+label+'</b><span>'+(side==='B'?(diff?changes.length+'項目変更':'Aと同じ'):'編集')+'</span></div><div class="summaryWeapon'+cls(['weaponKey','weaponLevel','weaponPotential','weaponBreakthrough'])+'">'+itemImage('weapon',build.weaponKey)+'<div><strong>'+esc(wpName(build.weaponKey))+'</strong><small>武器Lv'+build.weaponLevel+' ／ '+build.weaponPotential+'凸</small></div></div><div class="summaryGear">'+build.gear.map((g,i)=>'<span class="gearSlot'+cls(['gear-'+i])+'" title="'+esc(gearNames[i]+'：'+gName(g?.key)+(g?' +'+g.tier:''))+'">'+itemImage('gear',g?.key)+(g?'<small>+'+g.tier+'</small>':'')+'</span>').join('')+'</div><div class="summaryLine'+cls(['level','elite','potential'])+'">Lv'+build.level+' / '+roman[build.elite]+' / '+build.potential+'凸</div><div class="summaryLine"><span class="'+cls(['essence'])+'">基質 '+esc(build.essence.join(''))+'</span><span class="'+cls(SKILL_KEYS.map(k=>'skills-'+k))+'">技 '+esc(skills)+'</span></div>'+(diff?'<div class="inlineChanges">'+changes.slice(0,3).map(x=>'<span>'+esc(x.label+' '+x.before+' → '+x.after)+'</span>').join('')+(changes.length>3?'<span class="muted">ほか'+(changes.length-3)+'項目（下の比較結果へ）</span>':'')+'</div>':'')+'</button>';
}
function renderCards(){
 $('editCards').innerHTML=preset.team.map(op=>'<article class="compareActor"><div class="compareActorHead">'+photo(op)+'<div><h3>'+esc(jpOp(op))+'</h3><p>'+esc(ATTR_JP[bundle.operators[op].element]||'')+'　★'+bundle.operators[op].rarity+'</p></div></div><div class="comparePair">'+setupSummary(op,A[op],'A　現在','A')+setupSummary(op,B[op],'B　変更後','B',A[op])+'</div><div class="actorResult" id="actor-'+esc(op)+'">—</div></article>').join('');
}
function openEditor(op,side){
 editorSnapshot=snapshot();editingOp=op;active=side;editorTierMode='keep';renderEditor();if(!$('buildDialog').open)$('buildDialog').showModal();compute();
}
function templatePanel(op,b){
 const ts=templateList(gearTemplates,op);
 if(!ts.length)return '';
 const opts=[['keep','現在の精錬段階を維持'],['max','最大精錬'],['zero','未精錬']];
 return '<section class="templatePanel" aria-label="テンプレ装備"><div class="templateHeading"><div><h3>テンプレ装備</h3><p class="small muted">Ver1.7 装備4枠のみ変更。武器・基質・育成はそのまま。</p></div><label>精錬<select id="templateTierMode">'+opts.map(([k,v])=>'<option value="'+k+'"'+(k===editorTierMode?' selected':'')+'>'+v+'</option>').join('')+'</select></label></div>'+ts.map(t=>{
   const reason=templateReason(bundle,t,b), matched=t.gear.every((k,i)=>b.gear[i]?.key===k);
   return '<div class="gearTemplate"><div class="templateName"><b>'+esc(t.label)+'</b>'+(t.provisional?'<span class="tag">予想</span>':'')+(matched?'<span class="small muted">装備一致</span>':'')+'</div><div class="templateItems">'+[1,0,2,3].map(i=>'<div>'+itemImage('gear',t.gear[i])+'<small>'+esc(gName(t.gear[i]))+'</small></div>').join('')+'</div><button type="button" class="primary applyTemplate" data-template="'+esc(t.id)+'"'+(reason?' disabled':'')+'>この装備を'+active+'に適用</button>'+(reason?'<p class="small muted">'+esc(reason)+'</p>':'')+'</div>';
 }).join('')+'</section>';
}
function renderEditor(){
 if(!editingOp)return;const op=editingOp;
 $('tabA').setAttribute('aria-pressed',String(active==='A'));$('tabB').setAttribute('aria-pressed',String(active==='B'));
 $('dialogIdentity').innerHTML=photo(op)+'<div><h2 id="dialogTitle">'+esc(jpOp(op))+'の育成・装備</h2><small>'+(active==='A'?'現在の設定':'変更後の設定')+'</small></div>';
 const b=current()[op],diffs=fieldDiff(A[op],B[op]),opts=weaponChoices(bundle,op),w=bundle.weapons[b.weaponKey],stats=getStats(bundle,b);
 const attrStats=stats?'<div class="statStrip">'+[['攻撃力',fmt(stats.attack)],['筋力',fmt(stats.attributes.STR)],['敏捷',fmt(stats.attributes.AGL)],['知性',fmt(stats.attributes.INT)],['意志',fmt(stats.attributes.WIL)],['会心率',(stats.critRate*100).toFixed(1)+'%'],['アーツ強度',fmt(stats.artsIntensity)],['必殺チャージ効率',(stats.ultGainEfficiency*100).toFixed(1)+'%']].map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('')+'</div>':'';
 $('dialogContent').innerHTML='<div class="cardBody"><div class="editorStatus">'+(active==='A'?(diffs.length?'このキャラの変更後は独立しています。':'このキャラの未変更のBにも反映します。'):(diffs.length?esc(diffs.map(x=>x.label+' '+x.before+' → '+x.after).join(' ／ ')):'Aと同じ設定です。'))+(active==='B'&&diffs.length?'<button type="button" id="revertActor">このキャラのBをAに戻す</button>':'')+'</div>'+templatePanel(op,b)+'<p class="subhead">キャラクター</p><div class="fields">'+
    field('キャラLv',select(op,'level',b.level,nopts(LEVEL_MIN[b.elite],LEVEL_CAP[b.elite],v=>'Lv'+v)))+
    field('昇進',select(op,'elite',b.elite,nopts(0,4,v=>roman[v])))+
    field('潜在',select(op,'potential',b.potential,nopts(0,5,v=>v+'凸')))+
    '</div><p class="subhead">武器・基質</p><div class="fields">'+
    field('武器',imagePicker(op,'weaponKey',b.weaponKey??'',[['','なし'],...opts.map(x=>[x.key,'★'+x.rarity+' '+wpName(x.key)])]),'wide')+
    field('武器Lv',select(op,'weaponLevel',b.weaponLevel,nopts(LEVEL_MIN[b.weaponBreakthrough],LEVEL_CAP[b.weaponBreakthrough],v=>'Lv'+v)))+
    field('武器突破',select(op,'weaponBreakthrough',b.weaponBreakthrough,nopts(0,4,v=>v===0?'未突破':'突破'+v)))+
    field('武器潜在',select(op,'weaponPotential',b.weaponPotential,nopts(0,5,v=>v+'凸')))+
    field('基質 1 / 属性',select(op,'essence',b.essence[0],nopts(0,6),0))+
    field('基質 2 / 攻撃等',select(op,'essence',b.essence[1],nopts(0,6),1))+
    field('基質 3 / 武器効果',select(op,'essence',b.essence[2],nopts(0,3),2))+
    (w?'<p class="small muted wide">'+w.components.map((c,i)=>esc(componentLabels[c.tag]||'武器効果 '+(i+1))+' Lv'+(b.weaponColumns?.[c.key]??'—')).join(' / ')+'</p>':'')+
    '</div><p class="subhead">スキル</p><div class="fields skills">'+SKILL_KEYS.map(k=>field(skillLabels[k],select(op,'skills',b.skills[k],nopts(1,SKILL_CAP[b.elite],v=>v>9?'特化'+['Ⅰ','Ⅱ','Ⅲ'][v-10]:'Lv'+v),k))).join('')+'</div><p class="subhead">装備</p><div class="gearGrid">'+b.gear.map((g,i)=>field(gearNames[i],imagePicker(op,'gearKey',g?.key??'',[['','なし'],...gearChoices(bundle,i,b.elite).map(x=>[x.key,'★'+x.rarity+' '+gName(x.key)])],i,'gear'))+field('精錬',select(op,'gearTier',g?.tier??0,nopts(0,g?gearTierCount(bundle.gear.pieces[g.key])-1:0,v=>v===0?'未精錬':'+'+v),i))).join('')+'</div><details data-op="'+esc(op)+'"><summary>能力ノード・ステータス</summary><div class="fields">'+field('属性能力ノード',select(op,'attributeNodes',b.talentNodes?b.talentNodes.attribute:'all',[['all','昇進に応じて全解放'],...nopts(0,4,v=>v+'段階')]),'wide')+'</div><p class="small muted">素質・装備適正は昇進に応じて解放。降格すると装備できないアイテムは外れます。精錬は装備ごとに同じ段階。</p>'+attrStats+ '</details></div>';
}
function openPicker(button){
 const f=button.dataset.pickField,i=button.dataset.pickIndex;
 const sel=[...$('dialogContent').querySelectorAll('select')].find(x=>x.dataset.field===f&&x.dataset.index===i);
 if(!sel)return;
 $('dialogContent').querySelector('.pickerPanel')?.remove();
 const panel=document.createElement('div');panel.className='pickerPanel';panel.innerHTML='<div class="pickerHeader"><strong>'+(f==='weaponKey'?'武器':'装備')+'を選ぶ</strong><button type="button" class="closePicker">閉じる</button></div><label>名前で検索<input type="search" placeholder="名前を入力"></label><p class="pickerCount" role="status"></p><div class="pickerList"></div>';
 button.closest('.imageSelect').after(panel);
 const list=panel.querySelector('.pickerList'),search=panel.querySelector('input'),type=f==='weaponKey'?'weapon':'gear';
 function draw(){const found=[...sel.options].filter(o=>searchMatches(search.value,[o.textContent,o.value]));panel.querySelector('.pickerCount').textContent=found.length+' 件';list.innerHTML=found.map(o=>'<button type="button" class="pickOption" data-value="'+esc(o.value)+'" aria-pressed="'+(o.value===sel.value)+'">'+itemImage(type,o.value)+'<span>'+esc(o.textContent)+'</span></button>').join('')||'<p>一致する候補がありません。</p>';}
 panel.querySelector('.closePicker').onclick=()=>{panel.remove();button.focus()};search.oninput=draw;list.onclick=e=>{const choice=e.target.closest('.pickOption');if(!choice)return;sel.value=choice.dataset.value;sel.dispatchEvent(new Event('change',{bubbles:true}));};draw();search.focus();
}
function problemText(problem){const m=String(problem).match(/ultimate not charged: needs ([\d.]+), has ([\d.]+)/i);return m?'必殺チャージ不足（必要 '+m[1]+'／現在 '+m[2]+'）':'行動条件を満たしていません。';}
function warnFor(result,label){
 if(!result.ok)return '<div class="warning"><b>'+label+'：算出不可</b><p>'+esc(result.reason)+'</p>'+(result.problems?.length?'<p>'+esc(result.problems.slice(0,3).map(x=>jpOp(x.op)+'：'+problemText(x.problem)).join(' / '))+'</p><details><summary>元の診断情報</summary><p>'+esc(result.problems.slice(0,3).map(x=>jpOp(x.op)+'：'+x.problem).join(' / '))+'</p></details>':'')+'</div>';
 let notes=[];
 if(result.fragile)notes.push('行動時間の仮定により '+result.fragile+' 件の判定が変化する可能性');
 if(result.optional)notes.push('任意行動 '+result.optional+' 件をスキップ');
 if(result.caveats.length)notes.push('未計上 '+result.caveats.length+' 項目');
 return notes.length?'<p class="small muted">'+label+'：'+esc(notes.join(' / '))+'</p>':'';
}
function describeChanges(){
 const lines=preset.team.map(key=>({key,changes:fieldDiff(A[key],B[key])})).filter(x=>x.changes.length);
 $('changes').innerHTML=lines.length?lines.map(({key,changes})=>'<div class="changeItem"><b>'+esc(jpOp(key))+'</b><ul>'+changes.map(x=>'<li>'+esc(x.label+' '+x.before+' → '+x.after)+'</li>').join('')+'</ul></div>').join(''):'<p class="small muted">まだ設定の差はありません。</p>';
}
function clearCalc(label='計算中'){
 $('dpsA').textContent=$('dpsB').textContent=$('delta').textContent='—';$('deltaAbs').textContent=label;
 $('timeA').textContent=$('timeB').textContent='—';$('calcStatus').textContent=label;$('warnings').innerHTML='';$('individual').innerHTML='';$('caveats').innerHTML='';$('actionTrace').innerHTML='';
 $('dialogDelta').textContent=label;$('calcPerf').textContent='';document.querySelectorAll('.actorResult').forEach(x=>x.textContent='—');describeChanges();
}
function requestWorker(){
 if(busy||!pending)return;busy=true;const job=pending;pending=null;worker.postMessage(job);
}
function compute(immediate=false){
 if(!worker||!preset)return;
 const key=JSON.stringify([preset.id,A,B]);
 if(lastCalc?.key===key&&!immediate){++calcId;desiredKey=key;pending=null;clearTimeout(calcTimer);renderCalculation(lastCalc.ra,lastCalc.rb,lastCalc.elapsed);return;}
 if(desiredKey===key&&busy&&!immediate){clearCalc('計算中');return;}
 desiredKey=key;const id=++calcId;clearCalc('計算中');
 clearTimeout(calcTimer);
 pending=null;const job={type:'calculate',id,preset:copy(preset),A:copy(A),B:copy(B)};
 calcTimer=setTimeout(()=>{if(id===calcId){pending=job;requestWorker()}},immediate?0:180);
}
function renderTrace(ra,rb){
 if(!preset.auto)return;
 const labels={BA:'通常',FS:'重攻撃',BS:'戦技',CS:'連携技',ULT:'必殺技',FIN:'処決',DIVE:'落下'};
 $('actionTrace').innerHTML=[['A 現在',ra],['B 変更後',rb]].map(([label,r])=>{
   if(!r.ok)return '<p>'+label+'：算出不可</p>';
   const rows=preset.team.map(k=>{const counts={};for(const a of r.actions??[])if(a.op===k)counts[a.kind]=(counts[a.kind]??0)+1;
     return '<li>'+esc(jpOp(k))+'：'+esc(Object.entries(counts).map(([kind,n])=>(labels[kind]||kind)+' '+n+'回').join(' / ')||'実行なし')+'</li>'}).join('');
   return '<div class="traceRow"><strong>'+label+'</strong><p>実行 '+(r.actions?.length??0)+' 行動・発動不可等の試行を除外 '+(r.skips?.length??0)+' 件</p><ul>'+rows+'</ul></div>'
 }).join('');
}
function renderCalculation(ra,rb,elapsed){
 $('dpsA').textContent=ra.ok?fmt(ra.dps):'—';$('dpsB').textContent=rb.ok?fmt(rb.dps):'—';
 $('timeA').textContent=ra.ok?ra.seconds.toFixed(1)+'秒 / '+fmt(ra.damage)+'ダメージ':'行動不成立';$('timeB').textContent=rb.ok?rb.seconds.toFixed(1)+'秒 / '+fmt(rb.damage)+'ダメージ':'行動不成立';
 const both=ra.ok&&rb.ok&&ra.dps>0,delta=both?(rb.dps/ra.dps-1)*100:null;
 $('delta').textContent=both?pct(delta):'—';$('delta').className=delta>0?'positive':delta<0?'negative':'';
 $('deltaAbs').textContent=both?(rb.dps>=ra.dps?'+':'')+fmt(rb.dps-ra.dps)+' DPS':'比較不可';
 $('calcStatus').textContent=ra.ok&&rb.ok?'参考値':'比較不可';
 $('confidence').textContent=preset.auto?'標準行動の参考値。操作キャラ以外の通常攻撃・最適なスキル回しは未再現。':preset.archive?'旧版の参考行動表・実機未照合。':'公開版の行動表による試算。';
 if((ra.ok&&ra.caveats.length)||(rb.ok&&rb.caveats.length))$('confidence').textContent+=' 未反映の効果があります。';
 $('warnings').innerHTML=warnFor(ra,'A')+warnFor(rb,'B');
 const max=Math.max(1,...(ra.ok?ra.per.map(x=>x.dps):[]),...(rb.ok?rb.per.map(x=>x.dps):[]));
 $('individual').innerHTML=preset.team.map(key=>{
  const a=ra.ok?ra.per.find(x=>x.key===key)?.dps??0:null,b=rb.ok?rb.per.find(x=>x.key===key)?.dps??0:null;
  const dp=a!=null&&b!=null&&a>0?pct((b/a-1)*100):'—';
  const tile=$('actor-'+key);if(tile)tile.innerHTML='<span>個人DPS</span><b>'+fmt(a)+' → '+fmt(b)+'</b><strong>'+dp+'</strong>';
  return '<div class="row"><div class="rowName"><span>'+esc(jpOp(key))+'</span><span>'+dp+'</span></div>'+[['chartA',a],['chartB',b]].map(([c,v])=>'<div class="barLine"><div class="barTrack"><i class="'+c+'" style="width:'+((v??0)/max*100).toFixed(1)+'%"></i></div><span>'+fmt(v)+'</span></div>').join('')+'</div>';
 }).join('');
 $('caveats').innerHTML=[['A',ra],['B',rb]].map(([n,r])=>'<p><b>'+n+'</b>：'+(r.caveats?.length??0)+' 項目</p>'+(r.caveats?.length?'<ul>'+r.caveats.map(c=>'<li>'+esc(c.op?jpOp(c.op)+'：':'')+esc(c.text)+'</li>').join('')+'</ul>':'')).join('');
 describeChanges();renderTrace(ra,rb);$('calcPerf').textContent=Number.isFinite(elapsed)?'端末内の計算 '+(elapsed/1000).toFixed(2)+' 秒':'';
 $('dialogDelta').textContent=both?'参考DPS '+fmt(ra.dps)+' → '+fmt(rb.dps)+'（'+pct(delta)+'）':'現在の条件では比較できません';
}
async function init(){
 try{
  [bundle,presets,names,window.weaponBreakthrough,icons,gearTemplates]=await Promise.all(['bundle.json','presets.json','jp-names.json','breakthrough.json','icons.json','gear-templates.json'].map(p=>fetch(p).then(r=>{if(!r.ok)throw Error(p+' の読込失敗');return r.json()})));assertBundle(bundle);bundle.weaponBreakthrough=window.weaponBreakthrough;
  worker=new Worker(new URL('./compare-worker.mjs',import.meta.url),{type:'module'});
  worker.onmessage=({data:m})=>{busy=false;if(m.id===calcId){if(m.error){clearCalc('計算エラー');$('warnings').textContent=m.error;}else {lastCalc={key:desiredKey,ra:m.ra,rb:m.rb,elapsed:m.elapsed};renderCalculation(m.ra,m.rb,m.elapsed);}}requestWorker()};
  worker.onerror=()=>{busy=false;pending=null;clearCalc('計算処理エラー');$('warnings').textContent='ページの再読み込みをお試しください。'};
  worker.postMessage({type:'init',bundle});
  // No filter side effects: selecting a candidate is explicit.
  let saved=null;try{saved=JSON.parse(localStorage.getItem(storage)||'null')}catch{}
  choose(saved?.id,saved);
  $('loading').hidden=true;$('workspace').hidden=false;
  const teamDialog=$('teamDialog');
  $('openTeam').onclick=()=>{draftTeam=[...preset.team].map(k=>k==='Endministrator (male)'?'Endministrator (female)':k);draftIndex=0;$('teamSearch').value='';$('opSearch').value='';setTeamMode('free');teamDialog.showModal();$('opSearch').focus()};
  $('freeMode').onclick=()=>setTeamMode('free');$('presetMode').onclick=()=>setTeamMode('preset');
  $('opSearch').oninput=renderFreeOptions;
  $('draftSlots').onclick=e=>{const button=e.target.closest('[data-slot]');if(!button)return;draftIndex=Number(button.dataset.slot);renderDraft()};
  $('operatorOptions').onclick=e=>{const button=e.target.closest('[data-key]');if(!button)return;const key=button.dataset.key;const old=draftTeam.indexOf(key);if(old!==draftIndex){if(old>=0)draftTeam[old]=draftTeam[draftIndex];draftTeam[draftIndex]=key}const empty=draftTeam.indexOf(null);draftIndex=empty>=0?empty:(draftIndex+1)%4;renderDraft()};
  $('clearRoster').onclick=()=>{draftTeam=[null,null,null,null];draftIndex=0;renderDraft()};
  $('applyRoster').onclick=()=>{if(!validTeam(bundle,draftTeam))return;const next=autoPreset(bundle,draftTeam);if(next.id!==preset.id){remember();choose(next.id,null,true)}teamDialog.close()};
  $('recalculate').onclick=()=>compute(true);

  $('closeTeam').onclick=()=>teamDialog.close();
  $('teamSearch').addEventListener('input',renderTeamOptions);
  $('teamOptions').onclick=e=>{const btn=e.target.closest('[data-preset]');if(!btn)return;if(btn.dataset.preset===preset.id){teamDialog.close();return;}if(!confirm('編成を変更しますか？ 現在と変更後は新しい編成の初期値になります。直前の操作を戻すこともできます。'))return;remember();choose(btn.dataset.preset);teamDialog.close();};
  $('editCards').addEventListener('click',e=>{const btn=e.target.closest('[data-edit-op]');if(btn)openEditor(btn.dataset.editOp,btn.dataset.side)});
  const close=(cancel=false)=>{const op=editingOp,side=active;if(cancel&&editorSnapshot)restore(editorSnapshot);
   else if(editorSnapshot&&JSON.stringify([A,B])!==JSON.stringify([editorSnapshot.A,editorSnapshot.B])){history.push(editorSnapshot);if(history.length>40)history.shift();}
   editorSnapshot=null;$('buildDialog').close();editingOp=null;renderCards();compute();syncUndo();store();[...$('editCards').querySelectorAll('[data-edit-op]')].find(x=>x.dataset.editOp===op&&x.dataset.side===side)?.focus({preventScroll:true})};
  $('closeDialog').onclick=()=>close();$('doneDialog').onclick=()=>close();$('cancelDialog').onclick=()=>close(true);
  $('buildDialog').addEventListener('cancel',e=>{e.preventDefault();close(true)});
  $('tabA').onclick=()=>{active='A';renderEditor()};
  $('tabB').onclick=()=>{active='B';renderEditor()};
  $('undo').onclick=()=>{if(!history.length)return;restore(history.pop());store()};
  $('clone').onclick=()=>{if(JSON.stringify(A)===JSON.stringify(B))return;if(!confirm('変更後だけを現在の設定に戻しますか？'))return;remember();B=copy(A);$('bulkTemplateStatus').textContent='';renderCards();compute();syncUndo();store()};
  $('reset').onclick=()=>{if(!confirm('現在と変更後の両方を初期値に戻しますか？'))return;remember();$('bulkTemplateStatus').textContent='';A=defaultBuilds(bundle,preset);B=copy(A);renderCards();compute();syncUndo();store()};
  $('bulkApplyTemplate').onclick=()=>{
  const side=$('bulkTemplateSide').value,mode=$('bulkTemplateTier').value,builds=side==='A'?A:B;
  const eligible=[],skipped=[];
  for(const op of preset.team){
   const ts=templateList(gearTemplates,op);
   if(ts.length!==1||ts[0].provisional){skipped.push(jpOp(op)+'（個別選択）');continue;}
   const n=applyGearTemplate(bundle,ts[0],builds[op],mode);
   if(!n){skipped.push(jpOp(op)+'（装備条件未達）');continue;}
   if(JSON.stringify(n)!==JSON.stringify(builds[op]))eligible.push([op,n]);
  }
  if(!eligible.length){$('bulkTemplateStatus').textContent='変更対象なし'+(skipped.length?'。未適用：'+skipped.join('、'):'');return;}
  remember();
  for(const [op,n] of eligible){const sync=side==='A'&&JSON.stringify(A[op])===JSON.stringify(B[op]);builds[op]=n;if(sync)B[op]=copy(n);}
  $('bulkTemplateStatus').textContent=side+'に'+eligible.length+'人分適用'+(skipped.length?'。未適用：'+skipped.join('、'):'');
  renderCards();compute();syncUndo();store();
 };
 $('dialogContent').addEventListener('click',e=>{
   const temp=e.target.closest('[data-template]');if(temp&&editingOp){
    const op=editingOp,t=templateList(gearTemplates,op).find(x=>x.id===temp.dataset.template);
    const n=applyGearTemplate(bundle,t,current()[op],editorTierMode);if(!n)return;
    const sync=active==='A'&&JSON.stringify(A[op])===JSON.stringify(B[op]);current()[op]=n;if(sync)B[op]=copy(n);
    renderEditor();renderCards();compute();return;
   }
   const button=e.target.closest('.imagePick');if(button){openPicker(button);return;}if(e.target.id==='revertActor'&&editingOp){B[editingOp]=copy(A[editingOp]);renderEditor();renderCards();compute();}});
  $('dialogContent').addEventListener('change',e=>{
   const el=e.target;if(!(el instanceof HTMLSelectElement))return;
   if(el.id==='templateTierMode'){editorTierMode=el.value;return;}
   const {op,field,index}=el.dataset;if(!op||!field||!current()[op])return;
   const synchronized=active==='A'&&JSON.stringify(A[op])===JSON.stringify(B[op]);
   const detail=$('dialogContent').querySelector('details');const detailOpen=detail?.open;
   const stringField=['weaponKey','gearKey','attributeNodes'].includes(field);
   const value=stringField?el.value:Number(el.value);
   updateBuild(current()[op],bundle,field,value,field==='skills'?index:Number(index));
   if(synchronized)B[op]=copy(A[op]);
   renderEditor();if(detailOpen){const d=$('dialogContent').querySelector('details');if(d)d.open=true;}
   const updated=[...$('dialogContent').querySelectorAll('select[data-op]')].find(x=>x.dataset.op===op&&x.dataset.field===field&&x.dataset.index===index);updated?.focus({preventScroll:true});renderCards();compute()
  });
 }catch(e){$('loading').textContent='計算データを読み込めませんでした。再読み込みしてください。 '+e.message;console.error(e);}
}
init();
