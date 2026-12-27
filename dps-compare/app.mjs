import {loadReleaseData} from './release-data.mjs';
import {assertBundle,jpOp,ATTR_JP,copy,weaponChoices,gearChoices,gearTierCount,SKILL_KEYS,LEVEL_CAP,LEVEL_MIN,SKILL_CAP,updateBuild,validateBuild,getStats} from './model.mjs';
import {rosterKeys} from './auto.mjs';
import {templateList,templateReason,applyGearTemplate} from './templates.mjs';
import {compareHits} from './hit-compare.mjs';
import {STORAGE,OLD_STORAGE,TRANSFER,ELEMENTS,initialState,cloneA,replaceTeam,makeTransfer,validConditions,makeSide,defaultConditions} from './compare-state.mjs';
let bundle,presets,names,icons,gearTemplates,skillJP,state,active='A',editingOp=null,editorTierMode='keep',editorSnapshot=null,history=[],draftTeam=[],draftIndex=0,teamSide='A',calcTimer,lastResult=null,exampleRestore=null,exampleJumpPending=false;
const $=id=>document.getElementById(id), fmt=v=>Number.isFinite(v)?Math.round(v).toLocaleString('ja-JP'):'—', pct=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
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
const normalize=v=>String(v??'').normalize('NFKC').toLocaleLowerCase('ja').trim();
function searchMatches(query,values){const hay=normalize(values.join(' '));return normalize(query).split(/\s+/).filter(Boolean).every(word=>hay.includes(word));}
function fieldDiff(a,b){
 const p=[];
 const add=(key,label,x,y)=>{if(JSON.stringify(x)!==JSON.stringify(y))p.push({key,label,before:String(x??'なし'),after:String(y??'なし')})};
 add('level','キャラLv',a.level,b.level);add('elite','昇進',roman[a.elite],roman[b.elite]);add('potential','潜在',a.potential,b.potential);
 add('weaponKey','武器',wpName(a.weaponKey),wpName(b.weaponKey));add('weaponLevel','武器Lv',a.weaponLevel,b.weaponLevel);add('weaponBreakthrough','武器突破',a.weaponBreakthrough,b.weaponBreakthrough);add('weaponPotential','武器潜在',a.weaponPotential,b.weaponPotential);
 add('essence','基質',a.essence.join(''),b.essence.join(''));for(const k of SKILL_KEYS)add('skills-'+k,skillLabels[k],a.skills[k],b.skills[k]);
 for(let i=0;i<4;i++)add('gear-'+i,gearNames[i],gName(a.gear[i]?.key)+(a.gear[i]?' +'+a.gear[i].tier:''),gName(b.gear[i]?.key)+(b.gear[i]?' +'+b.gear[i].tier:''));
 add('talentNodes','属性能力ノード',a.talentNodes?.attribute??'全解放',b.talentNodes?.attribute??'全解放');return p;
}
function setupSummary(op,build,label,side,baseline){
 const skills=SKILL_KEYS.map(k=>build.skills[k]).join(' / '),changes=baseline?fieldDiff(baseline,build):[],diff=changes.length>0;
 const cls=(keys)=>changes.some(x=>keys.includes(x.key))?' changedField':'';
 return '<button class="setupSummary '+(diff?'modified':'')+'" aria-label="'+esc(jpOp(op)+' '+label+'の設定を編集')+'" data-edit-op="'+esc(op)+'" data-side="'+side+'" type="button"><div class="setupTitle"><b>'+label+'</b><span>'+(side==='B'?(diff?changes.length+'項目変更':(baseline?'Aと同じ':'追加キャラ')):'編集')+'</span></div><div class="summaryWeapon'+cls(['weaponKey','weaponLevel','weaponPotential','weaponBreakthrough'])+'">'+itemImage('weapon',build.weaponKey)+'<div><strong>'+esc(wpName(build.weaponKey))+'</strong><small>武器Lv'+build.weaponLevel+' ／ '+build.weaponPotential+'凸</small></div></div><div class="summaryGear">'+build.gear.map((g,i)=>'<span class="gearSlot'+cls(['gear-'+i])+'" title="'+esc(gearNames[i]+'：'+gName(g?.key)+(g?' +'+g.tier:''))+'">'+itemImage('gear',g?.key)+(g?'<small>+'+g.tier+'</small>':'')+'</span>').join('')+'</div><div class="summaryLine'+cls(['level','elite','potential'])+'">Lv'+build.level+' / '+roman[build.elite]+' / '+build.potential+'凸</div><div class="summaryLine"><span class="'+cls(['essence'])+'">基質 '+esc(build.essence.join(''))+'</span><span class="'+cls(SKILL_KEYS.map(k=>'skills-'+k))+'">技 '+esc(skills)+'</span></div>'+(diff?'<div class="inlineChanges">'+changes.slice(0,3).map(x=>'<span>'+esc(x.label+' '+x.before+' → '+x.after)+'</span>').join('')+(changes.length>3?'<span class="muted">ほか'+(changes.length-3)+'項目（下の比較結果へ）</span>':'')+'</div>':'')+'</button>';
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
 if(!state[active]?.builds[op])return;
 $('tabA').disabled=!state.A.builds[op];$('tabB').disabled=!state.B?.builds[op];
 $('tabA').setAttribute('aria-pressed',String(active==='A'));$('tabB').setAttribute('aria-pressed',String(active==='B'));
 $('dialogIdentity').innerHTML=photo(op)+'<div><h2 id="dialogTitle">'+esc(jpOp(op))+'の育成・装備</h2><small>'+(active==='A'?'現在の設定':'変更後の設定')+'</small></div>';
 const b=current()[op],diffs=state.A.builds[op]&&state.B?.builds[op]?fieldDiff(state.A.builds[op],state.B.builds[op]):[],opts=weaponChoices(bundle,op),w=bundle.weapons[b.weaponKey],stats=getStats(bundle,b);
 const attrStats=stats?'<div class="statStrip">'+[['攻撃力',fmt(stats.attack)],['筋力',fmt(stats.attributes.STR)],['敏捷',fmt(stats.attributes.AGL)],['知性',fmt(stats.attributes.INT)],['意志',fmt(stats.attributes.WIL)],['会心率',(stats.critRate*100).toFixed(1)+'%'],['アーツ強度',fmt(stats.artsIntensity)],['必殺チャージ効率',(stats.ultGainEfficiency*100).toFixed(1)+'%']].map(([k,v])=>'<div><span>'+k+'</span><strong>'+v+'</strong></div>').join('')+'</div>':'';
 $('dialogContent').innerHTML='<div class="cardBody"><div class="editorStatus">'+(active==='A'?'Aの変更はBに反映されません。':(diffs.length?esc(diffs.map(x=>x.label+' '+x.before+' → '+x.after).join(' ／ ')):'Aの変更とは独立しています。'))+(active==='B'&&state.A.builds[op]&&diffs.length?'<button type="button" id="revertActor">このキャラのBをAに戻す</button>':'')+'</div>'+templatePanel(op,b)+'<p class="subhead">キャラクター</p><div class="fields">'+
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
function readStorage(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
function save(){if(exampleRestore){$('storageStatus').textContent='使用例・保存しません';return}try{localStorage.setItem(STORAGE,JSON.stringify(state));$('storageStatus').textContent='端末に保存済み'}catch{$('storageStatus').textContent='保存できませんでした。画面を閉じると設定を失う可能性があります。'}}
function snapshot(){return copy(state)}
function remember(){history.push(snapshot());if(history.length>40)history.shift()}
function current(){return state[active].builds}
function updateAll(persist=true){renderCards();renderConditions();describeChanges();if(persist)save();$('undo').disabled=!history.length;compute()}
function renderCards(){
 $('targetName').textContent=jpOp(state.target);
 $('editCards').innerHTML=['A','B'].map(side=>{
  const s=state[side];return '<section class="sidePanel"><div class="sideHeader"><h3>'+side+'　'+(side==='A'?'現在':'変更後')+'</h3>'+(s?'<button type="button" data-roster="'+side+'">編成変更</button>':'')+'</div>'+
  (s?s.team.map((op,i)=>'<article class="compareActor"><div class="compareActorHead">'+photo(op)+'<div><h4>'+esc(jpOp(op))+'</h4><p>'+(i===0?'比較対象':'支援枠 '+i)+'　'+esc(ATTR_JP[bundle.operators[op].element]||'')+'</p></div></div>'+setupSummary(op,s.builds[op],side==='A'?'現在':'変更後',side,side==='B'?state.A.builds[op]:null)+'</article>').join(''):'<p class="emptyState">まずAの育成・装備を設定してからコピーしてください。</p><button type="button" class="primary" data-clone>比較を始める（AをBへコピー）</button>')+'</section>'
 }).join('');
 $('copyAB').textContent=state.B?'AをBへコピー':'比較を始める（AをBへコピー）';$('resetB').disabled=!state.B;$('transferA').disabled=!!exampleRestore;$('transferB').disabled=!state.B||!!exampleRestore;$('bulkTemplateSide').querySelector('option[value=B]').disabled=!state.B;if(!state.B&&$('bulkTemplateSide').value==='B')$('bulkTemplateSide').value='A';
}
function describeChanges(){
 if(!state.B){$('changes').textContent='Bは未設定です。';return}
 const a=state.A,b=state.B,lines=[];
 const added=b.team.filter(k=>!a.team.includes(k)),removed=a.team.filter(k=>!b.team.includes(k));
 if(added.length||removed.length)lines.push('<p><b>編成変更：</b>'+esc(removed.map(jpOp).join('、')||'なし')+' → '+esc(added.map(jpOp).join('、')||'なし')+'</p>');
 for(const key of b.team.filter(k=>a.team.includes(k))){const changes=fieldDiff(a.builds[key],b.builds[key]);if(changes.length)lines.push('<div class="changeItem"><b>'+esc(jpOp(key))+'</b><ul>'+changes.map(x=>'<li>'+esc(x.label+' '+x.before+' → '+x.after)+'</li>').join('')+'</ul></div>')}
 $('changes').innerHTML=lines.join('')||'<p class="small muted">A/Bに設定差はありません。</p>';
}
function openEditor(op,side){editorSnapshot=snapshot();editingOp=op;active=side;editorTierMode='keep';renderEditor();$('buildDialog').showModal()}
function closeEditor(cancel=false){
 const op=editingOp,side=active;if(cancel&&editorSnapshot)state=editorSnapshot;else if(editorSnapshot&&JSON.stringify(editorSnapshot)!==JSON.stringify(state))history.push(editorSnapshot);
 editorSnapshot=null;editingOp=null;$('buildDialog').close();updateAll();[...$('editCards').querySelectorAll('[data-edit-op]')].find(x=>x.dataset.editOp===op&&x.dataset.side===side)?.focus({preventScroll:true});
}
function showRoster(side){
 teamSide=side;draftTeam=[...state[side].team];while(draftTeam.length<4)draftTeam.push(null);
 draftIndex=side==='B'?1:0;$('teamDialogTitle').textContent=side+'の編成を選択';$('opSearch').value='';drawRoster();$('teamDialog').showModal();
}
function drawRoster(){
 $('draftSlots').innerHTML=draftTeam.map((k,i)=>'<div class="slotUnit"><button type="button" data-slot="'+i+'" class="draftSlot" aria-pressed="'+(i===draftIndex)+'" '+(teamSide==='B'&&i===0?'disabled':'')+'>'+(k?photo(k):'<span class="actorPic noImage">＋</span>')+'<span>'+esc(k?jpOp(k):'空き')+'</span><small>'+(i===0?'比較対象':'支援枠 '+i)+'</small></button>'+(i>0&&k?'<button data-remove="'+i+'" type="button" class="removeSlot" aria-label="'+esc(jpOp(k))+'を外す">外す</button>':'')+'</div>').join('');
 const keys=rosterKeys(bundle).filter(k=>searchMatches($('opSearch').value,[k,jpOp(k),ATTR_JP[bundle.operators[k].element]??'']));
 $('operatorOptions').innerHTML=keys.map(k=>'<button type="button" class="operatorOption" data-key="'+esc(k)+'" aria-pressed="'+draftTeam.includes(k)+'" '+(teamSide==='B'&&k===state.target?'disabled':'')+'>'+photo(k)+'<b>'+esc(jpOp(k))+'</b><small>'+esc(ATTR_JP[bundle.operators[k].element]||'')+'</small></button>').join('');$('opSearchStatus').textContent=keys.length+' 人';$('applyRoster').disabled=!draftTeam[0];
}
function renderConditions(){
 const c=state.conditions;$('effectMode').value=c.mode;$('modeDescription').textContent=({none:'常時効果のみ。事前発動した条件付きの効果は適用しません。',self:'対象本人の条件付き効果だけ選択できます。',team:'本人・味方の事前発動した効果を個別に選択できます。初期値はすべて無効です。',custom:'本人・味方の効果に加え、敵の状態・消費スタックなどの明示条件を確認できます。発動済みの効果だけを適用します。'})[c.mode];if(c.mode==='custom')$('individualConditions').open=true;$('defense').value=c.def;$('staggered').checked=c.staggered;
 for(const e of ELEMENTS)$('res-'+e).value=Math.round((1-c.resistances[e])*1000)/10;
 $('made').value=c.made??'';$('vulnerable').value=c.vulnerable??'';for(const e of document.querySelectorAll('[data-term]'))e.checked=(c.targetTerms??[]).includes(e.dataset.term);for(const e of document.querySelectorAll('[data-consumed]'))e.checked=(c.consumed??[]).includes(e.dataset.consumed);
}
function displayValue(x){return Number.isFinite(x)?Math.round(x).toLocaleString('ja-JP'):'保留'}
function formatParts(parts){if(!Array.isArray(parts)||!parts.length)return '詳細なし';return parts.map((p,i)=>'<li>'+esc(jpText(p.name??p.label??('ヒット '+(i+1))))+'：'+displayValue(p.value??p.damage??p.total??p.expected)+(p.count!=null?'（'+esc(p.count)+'ヒット）':'')+(Number.isFinite(p.unit)?' / 1ヒット '+fmt(p.unit):'')+(p.reason?' / '+esc(jpText(p.reason)):'')+'</li>').join('')}
const termsJP={'Vulnerable':'クラッシュ','Vulnerability':'クラッシュ','Lifted':'浮遊','Arts Infliction':'アーツ付着','Cryo Infliction':'寒冷付着','Heat Infliction':'灼熱付着','Nature Infliction':'自然付着','Electric Infliction':'電磁付着','Arts Burst':'アーツバースト','Cryo Amp':'寒冷増幅','Heat Amp':'灼熱増幅','Electric Amp':'電磁増幅','Nature Amp':'自然増幅','Arts Amp':'アーツ増幅','Cryo Susceptibility':'寒冷脆弱','Nature Susceptibility':'自然脆弱','Dmg Bonus':'ダメージ補正','Battle Skill':'戦技','Combo Skill':'連携技','Ultimate':'必殺技','Final Strike':'重攻撃','ATK Boost':'攻撃力増加','skill_hit:':'攻撃命中：','cast:':'発動：','consumes:':'消費：','applies:':'付与：','self-hp-above-80':'自身のHP80%超','preactive':'発動済み','target_has:':'敵の状態：'};
function jpText(v){
 if(typeof v!=='string')return String(v??'');
 if(skillJP?.[v])return skillJP[v];if(termsJP[v])return termsJP[v];
 let x=v;const maps={...skillJP,...termsJP};for(const k of Object.keys(maps).sort((a,b)=>b.length-a.length)){if(k.length>=4&&x.includes(k))x=x.split(k).join(maps[k])}
 return x;
}
function jpKind(k){return ({BA:'通常攻撃',FS:'重攻撃',BS:'戦技',CS:'連携技',ULT:'必殺技',FIN:'終撃',DIVE:'落下攻撃',basic:'通常攻撃',battle:'戦技',combo:'連携技',ultimate:'必殺技'})[k]||k||''}
function jpStance(v){return String(v??'').replace('Array Arcana: INT','知性形態').replace('Array Arcana: WILL','意志形態')}
function renderResult(result){
 lastResult=result;
 const sa=result.sideA?.stance,sb=result.sideB?.stance;$('resultStance').hidden=!(sa||sb);$('resultStance').textContent=sa||sb?'A：'+jpStance(sa)+(state.B?' ／ B：'+jpStance(sb):'')+(sa!==sb&&state.B?'（形態が異なる技は比較不可）':''):'';const allRows=result.rows||[];const rows=$('showParts').checked?allRows:allRows.filter(x=>!x.isPart);const realB=!!state.B;
 if(!result.ok&&rows.length===0){$('hitRows').innerHTML='<tr><td colspan="4">'+esc(result.reason||'計算を確認できませんでした')+'</td></tr>';$('calcStatus').textContent='計算保留';$('diagnostics').textContent=result.reason||'';return}
 $('calcStatus').textContent=rows.some(r=>Number.isFinite(r.a)&&(!realB||Number.isFinite(r.b)))?'条件付き試算':'計算保留';
 $('hitRows').innerHTML=rows.map(r=>{
  const hasA=result.sideA?.rows?.some(x=>x.id===r.id),hasB=result.sideB?.rows?.some(x=>x.id===r.id);const a=r.a,b=realB?r.b:null,comparable=realB&&Number.isFinite(a)&&Number.isFinite(b)&&Number.isFinite(r.percent);
  const same=realB&&JSON.stringify(state.A)===JSON.stringify(state.B);const zeroReason=realB&&Number.isFinite(a)&&Number.isFinite(b)&&!r.reason?(a===b?(same?'AとBの設定が同一です。':state.conditions.mode==='none'&&JSON.stringify(state.A.builds[state.target])===JSON.stringify(state.B.builds[state.target])?'対象の設定が同じで、条件付き支援は選択していません。':'選択した条件の攻撃ダメージに差がないことを確認。発動条件・対象・運用差は別途確認してください。'):Number.isFinite(r.percent)&&Math.abs(r.percent)<0.005?'増減率は表示桁未満です。':''):'';
  const reason=[r.reason,zeroReason,r.confidence==='inferred'?'推定を含む':''].filter(Boolean).join(' / ');
  return '<tr><th scope="row"><strong>'+esc(jpKind(r.kind)||'攻撃')+'</strong><small>'+esc(jpText(r.name||r.detail||r.id))+'</small>'+(r.variant?'<small class="rowMeasure">'+esc(jpStance(r.variant))+'</small>':'')+(r.measure?'<small class="rowMeasure">'+esc(r.measure)+'</small>':'')+(r.detail&&r.name?'<small>'+esc(jpText(r.detail))+'</small>':'')+'</th><td>'+(hasA?displayValue(a):'対象外')+'</td><td>'+(realB?(hasB?displayValue(b):'対象外'):'—')+'</td><td class="'+(comparable?(r.percent>0?'positive':r.percent<0?'negative':''):'')+'">'+(comparable?pct(r.percent):'—')+(realB&&Number.isFinite(r.delta)?'<small>差 '+(r.delta>0?'+':'')+fmt(r.delta)+'</small>':'')+'</td></tr>'+
   (reason||r.partsA?.length||r.partsB?.length?'<tr class="rowDetail"><td colspan="4">'+(reason?'<p>'+esc(reason)+'</p>':'')+(r.partsA?.length||r.partsB?.length?'<details><summary>ヒット内訳</summary><div class="partsGrid"><div><b>A</b><ul>'+formatParts(r.partsA)+'</ul></div>'+(realB?'<div><b>B</b><ul>'+formatParts(r.partsB)+'</ul></div>':'')+'</div></details>':'')+'</td></tr>':'')
 }).join('')||'<tr><td colspan="4">該当する攻撃の確定データがありません。</td></tr>';
 const sides=[['A',result.sideA],...(realB?[['B',result.sideB]]:[])];
 $('diagnostics').innerHTML=sides.map(([label,x])=>'<section class="sideDiagnostics"><b>'+label+(x?.stance?'　形態：'+esc(x.stance.replace('Array Arcana: INT','知性形態').replace('Array Arcana: WILL','意志形態')):'')+'</b>'+(x?.issues?.length?'<ul>'+x.issues.map(y=>'<li>'+esc(jpText(typeof y==='string'?y:y.reason||y.label||JSON.stringify(y)))+'</li>').join('')+'</ul>':'<p>追加診断なし</p>')+(x?.active?.length?'<p><b>適用済みの効果</b></p><ul>'+x.active.map(y=>'<li>'+esc(jpOp(y.owner)+'：'+jpText(y.label)+(y.skillType?'（'+jpText(y.skillType)+'のみ）':'')+(y.element?' ['+String(ATTR_JP[y.element]??jpText(y.element))+']':'')+' '+(Number.isFinite(y.value)?(y.stat==='hit_link'?y.value+'段階':(['attr','atk_flat','stagger_flat','ult_energy','sp_return','cooldown_flat'].includes(y.stat))?y.value:(y.value*100).toFixed(2)+'%'):''))+'</li>').join('')+'</ul>':'<p>選択された条件付きの適用効果なし</p>')+'</section>').join('');
 const availMap=new Map();for(const [,x] of sides)for(const y of x?.available||[]){const k=y.owner+'|'+y.id;if(!availMap.has(k)||availMap.get(k).disabled)availMap.set(k,y)}
 $('effectOptions').innerHTML=[...availMap.values()].map(y=>{const v=state.conditions.assumed[y.owner]?.[y.id]??0;return '<label class="effectChoice"><span><b>'+esc(jpOp(y.owner)+'：'+jpText(y.label))+'</b><small>'+esc(jpText([y.condition,y.reason].filter(Boolean).join(' / ')||y.source||'条件付き'))+'</small></span><select data-owner="'+esc(y.owner)+'" data-effect="'+esc(y.id)+'" '+(state.conditions.mode==='none'||state.conditions.mode==='self'&&y.owner!==state.target||y.disabled?'disabled':'')+'>'+nopts(0,Math.max(1,Math.min(20,y.max??1)),n=>n===0?'無効':n+'段階').map(([n,l])=>'<option value="'+n+'" '+(n===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>'}).join('')||'<p class="small muted">選択できる検証済み条件付き効果はありません。</p>';
 $('dialogDelta').textContent='技別ダメージは設定画面を閉じると更新されます。';
}
function compute(){
 clearTimeout(calcTimer);lastResult=null;$('calcStatus').textContent='更新中';$('hitRows').innerHTML='<tr><td colspan="4">計算中…</td></tr>';
 $('diagnostics').textContent='';calcTimer=setTimeout(()=>{try{const r=compareHits(bundle,{target:state.target,A:state.A,B:state.B||state.A,conditions:state.conditions});renderResult(r)}catch(e){$('calcStatus').textContent='計算保留';$('hitRows').innerHTML='<tr><td colspan="4">'+esc(e.message)+'</td></tr>'}finally{if(exampleJumpPending){exampleJumpPending=false;requestAnimationFrame(()=>{if(exampleRestore){$('resultPanel').focus({preventScroll:true});$('resultPanel').scrollIntoView({block:'start'});}})}}},100);
}
function copySide(){if(state.B&&!confirm('Bの編成・育成・装備をAの設定に戻しますか？'))return;remember();state=cloneA(state);updateAll()}
function enterExample(){
 if(exampleRestore){leaveExample();return}
 const target='Argent Flow',A=makeSide(bundle,[target]);
 updateBuild(A.builds[target],bundle,'weaponLevel',80);
 const B=copy(A);updateBuild(B.builds[target],bundle,'weaponLevel',90);
 if(!validateBuild(bundle,target,A.builds[target])||!validateBuild(bundle,target,B.builds[target]))return;
 exampleRestore={state,history,showParts:$('showParts').checked,individualOpen:$('individualConditions').open,bulkSide:$('bulkTemplateSide').value,bulkStatus:$('bulkTemplateStatus').textContent,storageStatus:$('storageStatus').textContent};
 state={target,A,B,conditions:defaultConditions()};history=[];
 $('showParts').checked=false;$('individualConditions').open=false;$('bulkTemplateStatus').textContent='';
 $('tryExample').textContent='例を終了';$('exampleResult').hidden=false;
 exampleJumpPending=true;updateAll();
}
function leaveExample(){
 if(!exampleRestore)return;
 const restore=exampleRestore;exampleRestore=null;exampleJumpPending=false;
 state=restore.state;history=restore.history;
 $('showParts').checked=restore.showParts;$('individualConditions').open=restore.individualOpen;
 $('bulkTemplateSide').value=restore.bulkSide;$('bulkTemplateStatus').textContent=restore.bulkStatus;
 $('tryExample').textContent='例を試す';$('exampleResult').hidden=true;
 updateAll(false);$('storageStatus').textContent=restore.storageStatus;$('tryExample').focus();$('teamPanel').scrollIntoView({block:'start'});
}
function sendToDetail(side){if(exampleRestore)return;try{save();localStorage.setItem(TRANSFER,JSON.stringify(makeTransfer(state,side)));location.href='../dps-lab/#track'}catch(e){$('transferStatus').textContent='設定を渡せませんでした：'+e.message}}
async function init(){
 try{
 const loaded=await loadReleaseData();({bundle,names,skillJP}=loaded);gearTemplates=loaded.templates;window.weaponBreakthrough=bundle.weaponBreakthrough;[presets,icons]=await Promise.all(['presets.json','icons.json'].map(async p=>{const r=await fetch(p);if(!r.ok)throw Error(p+' の読込失敗');return r.json()}));
 state=initialState(bundle,presets,readStorage(STORAGE),readStorage(OLD_STORAGE));$('loading').hidden=true;$('workspace').hidden=false;updateAll();
 $('editCards').onclick=e=>{const a=e.target.closest('[data-edit-op]'),b=e.target.closest('[data-roster]');if(a)openEditor(a.dataset.editOp,a.dataset.side);else if(b)showRoster(b.dataset.roster);else if(e.target.closest('[data-clone]'))copySide()};
 $('tryExample').onclick=enterExample;$('exitExample').onclick=leaveExample;$('openA').onclick=()=>showRoster('A');$('copyAB').onclick=copySide;$('resetB').onclick=copySide;
 $('undo').onclick=()=>{if(history.length){state=history.pop();updateAll()}};
 $('transferA').onclick=()=>sendToDetail('A');$('transferB').onclick=()=>sendToDetail('B');
 $('opSearch').oninput=drawRoster;
 $('draftSlots').onclick=e=>{const b=e.target.closest('[data-slot]'),r=e.target.closest('[data-remove]');if(r){draftTeam[Number(r.dataset.remove)]=null;draftIndex=Number(r.dataset.remove)}else if(b&&!b.disabled)draftIndex=Number(b.dataset.slot);drawRoster()};
 $('operatorOptions').onclick=e=>{const b=e.target.closest('[data-key]');if(!b||b.disabled)return;const k=b.dataset.key,old=draftTeam.indexOf(k);if(old!==draftIndex){if(old>=0)draftTeam[old]=draftTeam[draftIndex];draftTeam[draftIndex]=k}const empty=draftTeam.indexOf(null);draftIndex=empty>=1?empty:Math.max(1,(draftIndex+1)%4);drawRoster()};
 $('applyRoster').onclick=()=>{const t=draftTeam.filter(Boolean);if(teamSide==='A'&&state.target!==t[0]&&state.B&&!confirm('比較対象を変更します。Bも同じ比較対象に変更しますか？'))return;remember();state=replaceTeam(bundle,state,teamSide,t);$('teamDialog').close();updateAll()};
 $('closeTeam').onclick=()=>$('teamDialog').close();
 $('clearRoster').onclick=()=>{draftTeam=[draftTeam[0],null,null,null];draftIndex=1;drawRoster()};
 $('tabA').onclick=()=>{if(state.A.builds[editingOp]){active='A';renderEditor()}};
 $('tabB').onclick=()=>{if(state.B?.builds[editingOp]){active='B';renderEditor()}};
 $('closeDialog').onclick=$('doneDialog').onclick=()=>closeEditor();$('cancelDialog').onclick=()=>closeEditor(true);
 $('buildDialog').addEventListener('cancel',e=>{e.preventDefault();closeEditor(true)});
 $('dialogContent').onclick=e=>{const temp=e.target.closest('[data-template]');if(temp&&editingOp){const n=applyGearTemplate(bundle,templateList(gearTemplates,editingOp).find(x=>x.id===temp.dataset.template),current()[editingOp],editorTierMode);if(n){current()[editingOp]=n;renderEditor()}return}const b=e.target.closest('.imagePick');if(b){openPicker(b);return}if(e.target.id==='revertActor'&&editingOp&&state.A.builds[editingOp]){state.B.builds[editingOp]=copy(state.A.builds[editingOp]);renderEditor()}};
 $('dialogContent').onchange=e=>{const el=e.target;if(!(el instanceof HTMLSelectElement))return;if(el.id==='templateTierMode'){editorTierMode=el.value;return}const {op,field,index}=el.dataset;if(!op||!field||!current()[op])return;const detailOpen=$('dialogContent').querySelector('details')?.open;updateBuild(current()[op],bundle,field,['weaponKey','gearKey','attributeNodes'].includes(field)?el.value:Number(el.value),field==='skills'?index:Number(index));renderEditor();if(detailOpen)$('dialogContent').querySelector('details').open=true;[...$('dialogContent').querySelectorAll('select[data-op]')].find(x=>x.dataset.op===op&&x.dataset.field===field&&x.dataset.index===index)?.focus({preventScroll:true})};
 $('bulkApplyTemplate').onclick=()=>{const side=$('bulkTemplateSide').value,s=state[side];if(!s)return;let count=0,skip=[];remember();for(const op of s.team){const ts=templateList(gearTemplates,op);if(ts.length!==1||ts[0].provisional){skip.push(jpOp(op));continue}const n=applyGearTemplate(bundle,ts[0],s.builds[op],$('bulkTemplateTier').value);if(n){s.builds[op]=n;count++}else skip.push(jpOp(op))}$('bulkTemplateStatus').textContent=side+'に'+count+'人適用'+(skip.length?'。未適用：'+skip.join('、'):'');updateAll()};
 $('showParts').onchange=()=>{if(lastResult)renderResult(lastResult)};
 $('conditionsForm').onchange=e=>{const el=e.target,next=copy(state.conditions);if(el.id==='effectMode')next.mode=el.value;else if(el.id==='defense')next.def=Number(el.value);else if(el.id==='staggered')next.staggered=el.checked;else if(el.id.startsWith('res-'))next.resistances[el.id.slice(4)]=1-Number(el.value)/100;else if(el.id==='made'||el.id==='vulnerable')next[el.id]=el.value===''?null:Number(el.value);else if(el.dataset.term)next.targetTerms=[...document.querySelectorAll('[data-term]:checked')].map(x=>x.dataset.term);else if(el.dataset.consumed)next.consumed=[...document.querySelectorAll('[data-consumed]:checked')].map(x=>x.dataset.consumed);else if(el.dataset.effect){const a=next.assumed[el.dataset.owner]??={};a[el.dataset.effect]=Number(el.value)}else return;if(!validConditions(next)){renderConditions();return}remember();state.conditions=next;updateAll()};
 }catch(e){$('loading').hidden=false;$('loading').textContent='計算データの読込に失敗しました：'+e.message;console.error(e)}
}
init();
