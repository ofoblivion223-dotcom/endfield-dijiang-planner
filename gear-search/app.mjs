import {copy,jpOp,weaponChoices,gearChoices,gearTierCount,validateBuild,updateBuild,LEVEL_CAP,LEVEL_MIN,SKILL_KEYS,SKILL_CAP} from '../dps-compare/model.mjs';
import {makeSide,validSide,validConditions,defaultConditions,STORAGE as COMPARE_STORAGE,ELEMENTS} from '../dps-compare/compare-state.mjs';
import {templateList,applyGearTemplate,templateReason} from '../dps-compare/templates.mjs';
import {evaluateHits,compareHits} from '../dps-compare/hit-compare.mjs';
import {applyGearCandidate} from '../dps-compare/gear-search.mjs';
import {createRankingContext} from '../dps-compare/gear-ranking.mjs';
import {getPurposeOptions} from '../dps-compare/gear-purpose.mjs';
import {loadReleaseData} from '../dps-compare/release-data.mjs';
import {createSearchCache,searchKey,SEARCH_CACHE_VERSION} from './search-cache.mjs';
import {gearPiece,gearLoadout,gearComparison} from './loadout-view.mjs';

const $=id=>document.getElementById(id);
const STORE='endfield-tools.local-gear-search.v1',THEME='endfield_tools_theme_v1',LEGACY_THEME='endfield-tools.local-gear-search.theme';
const integrated=document.documentElement.dataset.siteIntegrated==='true';
const slots=['手装備','胴装備','補助装備1','補助装備2'];
const skillNames={basic:'通常攻撃',battle:'戦技',combo:'連携技',ultimate:'必殺技'};
const jpElement={Physical:'物理',Heat:'灼熱',Cryo:'寒冷',Electric:'電磁',Nature:'自然',Aether:'エーテル'};
const n=v=>Number.isFinite(v),fmt=v=>n(v)?new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1}).format(v):'—';
const pct=v=>n(v)?(v>0?'+':'')+v.toFixed(2)+'%':'—';
const txt=(tag,s,cls)=>{const x=document.createElement(tag);if(s!=null)x.textContent=humanReason(s);if(cls)x.className=cls;return x};
const note=(s)=>{$('notice').textContent=s;};
const clone=x=>copy(x);
const option=(v,s,disabled=false)=>{const o=txt('option',s);o.value=v;o.disabled=disabled;return o};
const select=(id,options,v,fn)=>{const s=txt('select');s.id=id;for(const o of options)s.append(option(...o));s.value=String(v??'');s.addEventListener('change',()=>fn(s.value));return s};
const label=(s,input)=>{const l=txt('label',s);l.append(input);return l};
const range=(min,max)=>Array.from({length:Math.max(0,max-min+1)},(_,i)=>[String(min+i),String(min+i)]);
const clear=x=>x.replaceChildren();
const safeRead=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}};
const safeSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
let bundle,templates,names,skillJP,releaseId,releaseBlocked=false,icons=null,baselineOrigin='テンプレ装備',loadingExample=false,planController;
const reverseCache=createSearchCache({maxEntries:2,maxBytes:8*1024*1024});
let target='Last Rite',side,conditions,baselineCmp,reference,selectedIds=null,worker=null,epoch=0,ranking=null,searchSnapshot=null,preview=null,tab='within',rankRevision=0,searchInFlight=false,rankPending=false,baselineConditionSnapshot=null;
let stored=safeRead(STORE);if(stored?.version!==1||!stored.saved||typeof stored.saved!=='object')stored={version:1,lastTarget:'Last Rite',saved:{}};
const validSaved=(k,s)=>s&&validSide(bundle,k,s.side)&&validConditions(s.conditions)&&validExtra(s.conditions);
function validExtra(c){
 if(c.sharedUnknownCounts!==undefined&&(!c.sharedUnknownCounts||typeof c.sharedUnknownCounts!=='object'||Array.isArray(c.sharedUnknownCounts)||Object.values(c.sharedUnknownCounts).some(v=>typeof v!=='boolean')))return false;
 return Object.values(c.assumed??{}).every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.values(x).every(v=>Number.isSafeInteger(v)&&v>=0));
}
function setTheme(t,{persist=true}={}){
 t=t==='dark'?'dark':'light';theme=t;document.documentElement.dataset.theme=t;
 const btn=$('theme-toggle');btn.textContent=t==='dark'?'ライト':'ダーク';btn.setAttribute('aria-label',t==='dark'?'ライトモードに切り替え':'ダークモードに切り替え');
 if(persist)try{localStorage.setItem(THEME,t)}catch{}
}
let theme='light';try{theme=localStorage.getItem(THEME)||localStorage.getItem(LEGACY_THEME)||'light'}catch{}
setTheme(theme);$('theme-toggle').onclick=()=>setTheme(theme==='light'?'dark':'light');
globalThis.window?.addEventListener('storage',e=>{if(e.key===THEME||e.key===null)setTheme(e.newValue??'light',{persist:false})});
globalThis.window?.addEventListener('pageshow',e=>{if(e.persisted)try{setTheme(localStorage.getItem(THEME),{persist:false})}catch{}});
function setWorkflow(reverse){
 $('forward-view').hidden=reverse;$('reverse-panel').hidden=!reverse;
 $('show-forward').setAttribute('aria-pressed',String(!reverse));$('show-reverse').setAttribute('aria-pressed',String(reverse));
 const imports=$('import-options');if(imports)imports.hidden=reverse;
}
$('show-forward').onclick=()=>setWorkflow(false);$('show-reverse').onclick=()=>setWorkflow(true);
setWorkflow(location.hash==='#reverse-panel');
function portraitPath(k){
 const special={'Endministrator (female)':'endministrator-a','Endministrator (male)':'endministrator-a',Typhoeus:'typhoeus'};
 return special[k]??String(k).toLowerCase().replaceAll(' ','-');
}
function visual(kind,key,fallback){
 const wrap=txt('span',fallback,'gear-visual');if(!integrated||!key)return wrap;
 const spec=kind==='operator'?'../dijiang/portraits/'+portraitPath(key)+'.webp':icons?.[kind]?.[key];
 if(!spec&&kind==='gear'){
  const slot=bundle.gear.pieces[key]?.type;
  wrap.classList.add('slot-drawing');wrap.setAttribute('aria-hidden','true');
  const path=/glove|hand|armguard/i.test(slot)?'M5 13V8h3v4V5h3v7V3h3v9V5h3v9l3-3 2 2-6 8H9Z':/body|armor|chest/i.test(slot)?'M3 6l6-3q3 6 6 0l6 3-2 5-3-1v11H8V10l-3 1Z':'M12 2l9 10-9 10-9-10Z M12 7l4 5-4 5-4-5Z';
  wrap.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.6"><path d="'+path+'"/></svg>';
  return wrap;
 }
 if(!spec||kind!=='operator'&&!/^icons\/[a-zA-Z0-9-]+\.webp$/.test(spec))return wrap;
 const image=txt('img');image.alt='';image.loading=kind==='operator'?'eager':'lazy';image.width=48;image.height=48;
 image.addEventListener('error',()=>{wrap.textContent=fallback},{once:true});image.src=new URL(kind==='operator'?spec:'../dps-compare/'+spec,import.meta.url).href;wrap.replaceChildren(image);return wrap;
}
function humanReason(value){return String(value??'').replaceAll('保証された改善なし','計算上の改善なし').replaceAll('保証された改善','計算上の改善').replaceAll('保証改善','計算上の改善').replaceAll('固定評価で2攻撃種以上改善','複数の攻撃が上昇').replaceAll('全固定行が非低下し2攻撃種以上で改善','複数の攻撃が上昇し比較対象に低下なし').replaceAll('全固定行非低下','比較対象に低下なし').replaceAll('維持条件外：','性能低下あり：').replaceAll('非低下','低下なし').replaceAll('確実な改善','計算上の改善')}
function gearJP(k){return names?.gear?.[k]??k??'なし'}function weaponJP(k){return names?.weapon?.[k]??k??'なし'}
let displayAliases;
function aliases(){
 if(displayAliases)return displayAliases;
 const table=new Map(Object.entries(skillJP??{}));
 for(const [source,jp] of Object.entries(skillJP??{})){
  for(const [en,ja] of [[' DMG Multiplier','ダメージ倍率'],[' DMG','ダメージ'],[' Stagger','ブレイク値']]){
   if(source.endsWith(en)&&jp.endsWith(ja)){
    const k=source.slice(0,-en.length),v=jp.slice(0,-ja.length);
    if(k&&v&&!table.has(k))table.set(k,v);
   }
  }
 }
 displayAliases=table;return table;
}
function translateLabel(raw){
 const value=String(raw??'');
 if(!value||!skillJP)return value;
 const table=aliases(),names=[...new Set(value.match(/[A-Za-z][A-Za-z0-9.'’ -]*/g)??[])];
 let out=value;
 // Longer, exact source chunks first. For technical sentences/IDs leave source
 // text unchanged rather than invent a Japanese skill or overwrite an ID.
 for(const chunk of names){
  const key=chunk.trim();
  if(table.has(key))out=out.replace(chunk,chunk.replace(key,table.get(key)));
 }
 return out;
}
function skillDisplay(row){
 const bits=(row?.id??row?.rowId??'').split('|'),table=aliases(),skill=table.get(bits[2]);
 let name=row?.name??'';
 const tokens=[bits[4],bits[5]?.startsWith('part:')?bits[5].slice(5):null].filter(Boolean);
 for(const raw of tokens)if(name.includes(raw)){const translated=table.get(raw);name=name.replace(raw,translated??(raw+'（原文）'))}
 const at=name.lastIndexOf('：');
 if(at>=0){const part=name.slice(at+1);const jp=table.get(part);if(jp)name=name.slice(0,at+1)+jp;else if(/^[A-Za-z]/.test(part)&&!part.includes('（原文）'))name+='（原文）';}
 name=translateLabel(name);
 return skill&&skill!==name&&!name.includes(skill)?name+' · '+skill:name;
}
function setJP(name){return skillJP?.[name]??(name?(name+'（原文）'):'なし')}

function build(){return side.builds[target]}
function fresh(k){const s=makeSide(bundle,[k]);const t=templateList(templates,k)[0];if(t){const b=applyGearTemplate(bundle,t,s.builds[k],'max');if(b)s.builds[k]=b}return {side:s,conditions:defaultConditions()}}
function loadTarget(k,{message=true}={}){
 if(loadingExample||releaseBlocked){$('operator').value=target;return;}
 invalidateReverseIfCopied();invalidate();target=k;const save=stored.saved[k],v=validSaved(k,save)?save:fresh(k);baselineOrigin=validSaved(k,save)?'保存済み装備':'テンプレ装備';side=clone(v.side);conditions=clone(v.conditions);baselineConditionSnapshot=clone(v.conditions);selectedIds=null;$('operator').value=k;
 renderAll();if(message)note(validSaved(k,save)?jpOp(k)+' の保存済み装備を読み込みました。':jpOp(k)+' のテンプレートを読み込みました（未保存）。');
}
function isSaved(){const v=stored.saved[target];return validSaved(target,v)&&JSON.stringify(v.side)===JSON.stringify(side)&&JSON.stringify(v.conditions)===JSON.stringify(conditions)}
function stateStatus(){const v=stored.saved[target];const gearSaved=validSaved(target,v)&&JSON.stringify(v.side)===JSON.stringify(side);$('saved-status').textContent=isSaved()?'保存済み装備':gearSaved?'装備保存済み・条件未保存':baselineOrigin+'・未保存';$('restore-baseline').disabled=!validSaved(target,stored.saved[target])}
function saveCurrent(message='現在の装備を保存しました。'){
 if(loadingExample||releaseBlocked||!bundle||!side)return false;
 const candidate={version:1,lastTarget:target,saved:{...stored.saved,[target]:{side:clone(side),conditions:clone(conditions)}}};
 if(!safeSet(STORE,candidate)){note('保存できませんでした。ブラウザの保存設定を確認してください。');return false;}
 stored=candidate;baselineConditionSnapshot=clone(conditions);stateStatus();note(message);return true;
}
function saveCandidateBuild(message){
 if(loadingExample||releaseBlocked||!bundle||!side)return false;
 const previous=stored.saved[target],keep=validSaved(target,previous)?previous.conditions:baselineConditionSnapshot??defaultConditions();
 const next={version:1,lastTarget:target,saved:{...stored.saved,[target]:{side:clone(side),conditions:clone(keep)}}};
 if(!safeSet(STORE,next)){note('保存できませんでした。ブラウザの保存設定を確認してください。');return false;}
 stored=next;stateStatus();note(message);return true;
}
function setRankPending(pending){
 rankPending=pending;
 // The tabs can otherwise call renderResults() and re-enable a stale list.
 // Inert guards keyboard and pointer operation throughout the entire result panel.
 $('results').inert=pending;
 $('candidate-list').inert=pending;
 if(pending)$('candidate-list').classList?.add('reaggregating');else $('candidate-list').classList?.remove('reaggregating');
 if(pending)$('commit-candidate').disabled=true;
}
function invalidate(message=''){
 epoch++;searchInFlight=false;nextRankTab=null;if(worker){worker.terminate();worker=null}
 ranking=null;preview=null;searchSnapshot=null;rankRevision++;setRankPending(false);
 $('results').hidden=true;$('preview-detail').hidden=true;$('progress-box').hidden=true;
 $('cancel-search').disabled=true;$('run-search').disabled=loadingExample||releaseBlocked||!bundle||!baselineCmp?.ok;
 $('criteria-status').textContent='検索後も目的を切り替えられます。';
 if(message)note(message);
}
function edit(fn,message='変更は未保存です。新しい条件で検索してください。'){
 if(loadingExample||releaseBlocked||!bundle||!side)return;
 const oldSide=clone(side),oldC=clone(conditions);try{fn();if(!validSide(bundle,target,side)||!validConditions(conditions)||!validExtra(conditions))throw Error('入力条件が範囲外です');}
 catch(e){side=oldSide;conditions=oldC;note(e.message);renderAll();return}
 if(JSON.stringify(oldC)!==JSON.stringify(conditions))invalidateReverseIfCopied();baselineOrigin='編集中の装備';invalidate(message);selectedIds=null;renderAll();
}
function renderCurrentLoadout(){
 const b=build(),root=$('current-loadout');clear(root);$('character-visual').replaceChildren(visual('operator',target,'キャラ'));
 $('character-summary').textContent='Lv '+b.level+'　昇進 '+b.elite+'　潜在 '+b.potential;
 const editFocus=(section,id)=>()=>{if(loadingExample||releaseBlocked)return;$(section).open=true;$(id)?.focus();$(id)?.scrollIntoView({block:'nearest'})};
 root.append(gearPiece({visual,kind:'weapon',key:b.weaponKey,name:weaponJP(b.weaponKey),slot:'武器',detail:'Lv '+b.weaponLevel+' ／ 潜在 '+b.weaponPotential,edit:editFocus('build-settings','weapon')}));
 root.append(gearLoadout({visual,gearJP,gear:b.gear,editSlot:i=>editFocus('equipment-settings','gear-'+i)()}));
}
function renderTemplate(){
 const s=$('template-select');clear(s);const ts=templateList(templates,target);
 for(const t of ts){const reason=templateReason(bundle,t,build());s.append(option(t.id,(t.label??'テンプレ')+(t.provisional?'（暫定）':'')+(reason?' / '+reason:''),!!reason))}
 if(!ts.length)s.append(option('','登録なし',true));$('apply-template').disabled=!ts.some(t=>!templateReason(bundle,t,build()));
}
function renderGear(){
 const root=$('gear-fields');clear(root);build().gear.forEach((g,i)=>{
 const field=txt('div',null,'gear-field');field.append(txt('span',slots[i],'gear-slot'));
 const choices=gearChoices(bundle,i,build().elite).map(x=>[x.key,gearJP(x.key)+' ★'+x.rarity]);
 field.append(label('装備',select('gear-'+i,[['','装備なし'],...choices],g?.key??'',v=>edit(()=>updateBuild(build(),bundle,'gearKey',v,i)))));
 const tier=select('tier-'+i,g?range(0,gearTierCount(bundle.gear.pieces[g.key])-1):[['0','—']],g?.tier??0,v=>edit(()=>updateBuild(build(),bundle,'gearTier',Number(v),i)));tier.disabled=!g;
 field.append(label('精錬',tier));root.append(field);
 });
}
function fieldSelect(root,name,id,opts,v,func){root.append(label(name,select(id,opts,v,func)))}
function numberField(root,name,id,v,min,max,step,fn){const x=txt('input');x.type='number';x.id=id;x.min=min;x.max=max;x.step=step;x.value=v;x.addEventListener('change',()=>{if(x.value===''){x.value=v;return}fn(Number(x.value))});root.append(label(name,x))}
function renderBuild(){
 const root=$('build-fields');clear(root);root.append(txt('h3','キャラクター育成・武器'));
 const grid=txt('div',null,'form-grid'),b=build();
 fieldSelect(grid,'昇進','elite',range(0,4),b.elite,v=>edit(()=>updateBuild(build(),bundle,'elite',Number(v))));
 fieldSelect(grid,'Lv','level',range(LEVEL_MIN[b.elite],LEVEL_CAP[b.elite]),b.level,v=>edit(()=>updateBuild(build(),bundle,'level',Number(v))));
 fieldSelect(grid,'潜在','potential',range(0,5),b.potential,v=>edit(()=>updateBuild(build(),bundle,'potential',Number(v))));
 for(const k of SKILL_KEYS)fieldSelect(grid,skillNames[k]+' Lv','skill-'+k,range(1,SKILL_CAP[b.elite]),b.skills[k],v=>edit(()=>updateBuild(build(),bundle,'skills',Number(v),k)));
 fieldSelect(grid,'武器','weapon',[['','武器なし'],...weaponChoices(bundle,target).map(w=>[w.key,weaponJP(w.key)+' ★'+w.rarity])],b.weaponKey??'',v=>edit(()=>updateBuild(build(),bundle,'weaponKey',v)));
 fieldSelect(grid,'武器突破','weapon-breakthrough',range(0,4),b.weaponBreakthrough,v=>edit(()=>updateBuild(build(),bundle,'weaponBreakthrough',Number(v))));
 fieldSelect(grid,'武器 Lv','weapon-level',range(LEVEL_MIN[b.weaponBreakthrough],LEVEL_CAP[b.weaponBreakthrough]),b.weaponLevel,v=>edit(()=>updateBuild(build(),bundle,'weaponLevel',Number(v))));
 fieldSelect(grid,'武器潜在','weapon-potential',range(0,5),b.weaponPotential,v=>edit(()=>updateBuild(build(),bundle,'weaponPotential',Number(v))));
 for(let i=0;i<3;i++)fieldSelect(grid,'基質 '+(i+1),'essence-'+i,range(0,i===2?3:6),b.essence[i],v=>edit(()=>updateBuild(build(),bundle,'essence',Number(v),i)));
 fieldSelect(grid,'能力ノード','attribute-nodes',[['all','全開放（昇進内）'],...range(0,4)],b.talentNodes?.attribute??'all',v=>edit(()=>updateBuild(build(),bundle,'attributeNodes',v)));
 root.append(grid);
}
function renderTeam(){
 const root=$('team-fields');clear(root);root.append(txt('h3','固定する味方（任意）'));
 const grid=txt('div',null,'form-grid');
 for(let i=1;i<4;i++){
 const current=side.team[i]??'',opts=[['','なし'],...ops().filter(k=>k!==target&&(!side.team.includes(k)||k===current)).map(k=>[k,jpOp(k)])];
 fieldSelect(grid,'味方 '+i,'teammate-'+i,opts,current,v=>edit(()=>{
  const team=side.team.slice();if(v){team[i]=v}else team.splice(i,1);
  side=makeSide(bundle,team.filter(Boolean),side.builds);if(current&&current!==v)delete conditions.assumed[current];
 }))
 }
 root.append(grid,txt('p','味方は既定育成で配置します。既存比較から読み込んだ味方の育成はそのまま維持します。探索では味方の育成・装備は変更しません。','subtle'));
}
function renderConditions(){
 const root=$('condition-fields');clear(root);root.append(txt('h3','敵・先行状態'));
 const grid=txt('div',null,'form-grid');
 numberField(grid,'敵防御','enemy-def',conditions.def,-100,1000,1,v=>edit(()=>conditions.def=v));
 fieldSelect(grid,'条件付き効果','condition-mode',[['none','なし'],['self','自己バフ'],['team','味方支援'],['custom','個別設定']],conditions.mode,v=>edit(()=>conditions.mode=v));
 fieldSelect(grid,'消費/付与段階（該当技）','made',[['','未指定'],...range(0,4)],conditions.made??'',v=>edit(()=>conditions.made=v===''?null:Number(v)));
 fieldSelect(grid,'クラッシュ段階','vulnerable',[['','未指定'],...range(0,4)],conditions.vulnerable??'',v=>edit(()=>conditions.vulnerable=v===''?null:Number(v)));
 fieldSelect(grid,'ブレイク状態','staggered',[['0','なし'],['1','あり']],conditions.staggered?'1':'0',v=>edit(()=>conditions.staggered=v==='1'));
 for(const el of ELEMENTS)numberField(grid,jpElement[el]+'耐性倍率','res-'+el,conditions.resistances[el],0,2,.01,v=>edit(()=>conditions.resistances[el]=v));
 root.append(grid);
}
function renderEffects(){
 const root=$('effect-fields');clear(root);
 const r=evaluateHits(bundle,target,side,conditions);if(!r.ok){root.append(txt('p',r.reason,'bad'));return;}
 const opts=r.available??[];if(conditions.mode!=='none'&&opts.length){
 root.append(txt('h3','既に発動している効果だけ選択'));
 for(const [i,o] of opts.entries()){
  const row=txt('div',null,'effect-row'),left=txt('div',jpOp(o.owner)+' / '+o.label);left.append(txt('small',o.disabled?o.reason:o.condition??'先行状態'));
  const val=conditions.assumed?.[o.owner]?.[o.id]??0,sel=select('effect-'+i,range(0,o.max??1),val,v=>edit(()=>{
   conditions.assumed[o.owner]??={};if(Number(v))conditions.assumed[o.owner][o.id]=Number(v);else delete conditions.assumed[o.owner][o.id]
  }));sel.disabled=o.disabled;row.append(left,sel);root.append(row);
 }
 }
 const rc=baselineCmp?.ratioConditions??[];
 if(rc.length){root.append(txt('h3','同一不明回数の比較（限定条件）'));
 for(const [i,g] of rc.entries()){
  const l=txt('label',null,'check-row'),x=txt('input');x.type='checkbox';x.id='ratio-'+i;x.checked=conditions.sharedUnknownCounts?.[g.id]===true;x.disabled=!g.available;
  x.addEventListener('change',()=>edit(()=>{conditions.sharedUnknownCounts??={};if(x.checked)conditions.sharedUnknownCounts[g.id]=true;else delete conditions.sharedUnknownCounts[g.id]}));
  const d=txt('span',g.label);d.append(txt('small',g.description+(g.available?'':' / '+g.reason)));l.append(x,d);root.append(l);
 }
 }
}
function ops(){return Object.keys(bundle.operators).filter(k=>k!=='Endministrator (male)').sort((a,b)=>jpOp(a).localeCompare(jpOp(b),'ja'))}
const purposeNames={recommend:'おすすめ',basic:'通常攻撃（1セット）',battle:'戦技',combo:'連携技',ultimate:'必殺技',charge:'必殺チャージ効率',recovery:'回復効率',attribute:'属性値'};
const metricNames={ultimateGainEfficiency:'必殺チャージ効率（加算）',treatmentBonus:'回復効率（加算）',STR:'筋力',AGL:'敏捷',INT:'知性',WIL:'意志'};
const maintenanceNames={set:'セット効果維持',charge:'必殺チャージ効率維持',recovery:'回復効率維持'};
const SKILL_PURPOSES=new Set(['basic','battle','combo','ultimate']);
function purposeSettings(){return {purpose:$('purpose-select').value,maintenance:{set:$('maintain-set').checked,charge:$('maintain-charge').checked,recovery:$('maintain-recovery').checked},rowId:$('purpose-row').value||undefined,attribute:$('attribute-select').value||'STR'}}
function renderSearchSummary(){
 const pair=$('search-mode').value==='accessories',slot=$('search-slot').value;
 $('search-config-summary').textContent=(purposeNames[$('purpose-select').value]??'おすすめ')+' ／ '+(pair?'装備品2枠同時':slot==='all'?'全4部位から1か所':'交換する部位：'+slots[Number(slot)]);
 const enabled=Object.entries(purposeSettings().maintenance).filter(([,v])=>v).map(([k])=>({set:'セット',charge:'必殺チャージ',recovery:'回復'}[k]));
 $('search-criteria-summary').textContent=enabled.length?'維持：'+enabled.join('・'):'性能維持条件：なし';
}
function updatePurposeOptions(){
 const purpose=$('purpose-select').value,old=$('purpose-row').value;
 $('purpose-row-label').hidden=!SKILL_PURPOSES.has(purpose);$('attribute-select-label').hidden=purpose!=='attribute';
 const sel=$('purpose-row');clear(sel);if(!SKILL_PURPOSES.has(purpose)||!baselineCmp?.ok)return;
 const opts=getPurposeOptions(reference,baselineCmp,purpose)??[];
 if(opts.length===1&&opts[0].whole){const q=opts[0];sel.append(option(q.rowId,skillDisplay(q)+' / '+(q.measure??'')));sel.value=q.rowId;}
 else {sel.append(option('',opts.length?'対象行を選択してください':'比較対象なし'));for(const q of opts)sel.append(option(q.rowId,skillDisplay(q)+' / '+(q.whole?'技全体':'部分・単位')+' / '+(q.measure??'')));if(opts.some(q=>q.rowId===old))sel.value=old;}
}
function failSearch(message){
 // Hide and remove any result for settings that are no longer selected.
 invalidate(message);
 clear($('candidate-list'));clear($('rank-tabs'));clear($('result-summary'));
 $('criteria-status').textContent='検索できませんでした。装備を確認して、もう一度検索してください。';
}
function rerank(message='目的・維持条件を変更しました。'){
 renderSearchSummary();
 const revision=++rankRevision;preview=null;$('preview-detail').hidden=true;
 if(searchInFlight){$('criteria-status').textContent=message+' 探索完了後に再集計します。';return}
 if(worker&&searchSnapshot){setRankPending(true);$('criteria-status').textContent='選んだ条件で並べ替えています…';try{worker.postMessage({type:'rank',id:epoch,revision,settings:purposeSettings(),cacheVersion:SEARCH_CACHE_VERSION});}catch(e){failSearch('再集計を開始できませんでした：'+e.message)}}
 else $('criteria-status').textContent=message+' 探索後も切り替え可能です。';
}
$('purpose-select').onchange=()=>{updatePurposeOptions();rerank()};
$('purpose-row').onchange=()=>rerank();$('attribute-select').onchange=()=>rerank();
for(const id of ['maintain-set','maintain-charge','maintain-recovery'])$(id).onchange=()=>rerank();
function renderRanking(){
 const root=$('ranking-choices');clear(root);baselineCmp=compareHits(bundle,{target,A:side,B:side,conditions});
 if(!baselineCmp.ok){root.append(txt('p',baselineCmp.reason,'bad'));$('run-search').disabled=true;return}
 reference=createRankingContext(baselineCmp);$('run-search').disabled=loadingExample||releaseBlocked||searchInFlight;updatePurposeOptions();
 const fixed=reference.selectedRows??[];root.append(txt('p','現在の計算条件：'+resultConditions(),'subtle'));
 root.append(txt('h3','複数攻撃の判定対象'));
 root.append(txt('p','比較対象の攻撃に低下がなく、異なる2種類以上の攻撃が上昇する候補だけをおすすめに表示します（通常・戦技・連携・必殺・独立落下・成立済み終撃の最大6種。重攻撃は通常と重複しません）。順位は改善攻撃種の数、固定行の最小下限増減率、変更部位数の順です。平均や合成火力は計算しません。','subtle'));
 const d=txt('details'),sm=txt('summary','固定行 '+fixed.length+' / 除外 '+(reference.excluded?.length??0)+'（詳細）');d.append(sm);
 for(const row of fixed)d.append(txt('div',(row.whole?'技全体：':'部分・単位：')+skillDisplay(row)+' / '+(row.measure??''),'change-row'));
 if(reference.excluded?.length){d.append(txt('h3','総合判定から除外される行'));for(const row of reference.excluded)d.append(txt('div',skillDisplay(row)+'：'+row.reason,'subtle'))}
 root.append(d);
 if(reference.reason)root.append(txt('p',humanReason(reference.reason)+'（技別順位は引き続き利用できます。）','subtle'));

}
function renderAll(){renderTemplate();renderGear();renderBuild();renderTeam();renderConditions();renderRanking();renderEffects();renderCurrentLoadout();stateStatus();renderSearchSummary();}
$('load-example').onclick=async()=>{
 if(loadingExample||releaseBlocked||!bundle)return;
 // An example load is an independent baseline transaction. Search preference
 // changes may invalidate result epochs, but cannot discard this baseline.
 // Prevent starting a calculation or changing the baseline until the read
 // succeeds or fails; search mode/purpose controls remain available.
 loadingExample=true;invalidate();$('baseline-panel').inert=true;$('baseline-controls').inert=true;$('load-example').disabled=true;$('baseline-panel').setAttribute('aria-busy','true');
 note('ラストライトの検証例を読み込んでいます…');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
 try{
  const r=await fetch(new URL('./phase5-last-rite.json',import.meta.url),{signal:controller.signal});
  if(!r.ok)throw Error('例データを取得できません');
  const ex=await r.json();
  if(releaseBlocked)return;
  if(ex.target!=='Last Rite'||!validSide(bundle,ex.target,ex.A))throw Error('例データが無効です');
  const next={...defaultConditions(),...ex.conditions,mode:'none',def:100,assumed:{},resistances:{...defaultConditions().resistances,...ex.conditions?.resistances}};
  if(!validConditions(next)||!validExtra(next))throw Error('例の条件が無効です');
  invalidateReverseIfCopied();invalidate();target=ex.target;side=clone(ex.A);conditions=clone(next);baselineConditionSnapshot=clone(next);baselineOrigin='ラストライト検証例';selectedIds=null;$('operator').value=target;renderAll();note('ラストライトの検証例を読み込みました（未保存、敵DEF100、クラヴェンガー装備）。');
 }catch(e){if(!releaseBlocked){renderAll();note('検証例を読み込めませんでした。以前の装備・条件を維持しています。'+e.message)}}
 finally{
  clearTimeout(timer);loadingExample=false;$('baseline-panel').inert=releaseBlocked;$('baseline-controls').inert=releaseBlocked;$('baseline-panel').removeAttribute('aria-busy');
  $('load-example').disabled=releaseBlocked;$('run-search').disabled=releaseBlocked||!bundle||!baselineCmp?.ok||searchInFlight;
 }
};
$('operator').onchange=e=>loadTarget(e.target.value);
$('apply-template').onclick=()=>{const t=templates.templates.find(x=>x.id===$('template-select').value);const b=t&&applyGearTemplate(bundle,t,build(),'max');if(!b){note('現在の育成段階ではこのテンプレートを適用できません。');return}edit(()=>side.builds[target]=b,'テンプレートをAに読み込みました（未保存）。');baselineOrigin='テンプレ装備';stateStatus()};
$('save-baseline').onclick=()=>saveCurrent();
$('restore-baseline').onclick=()=>loadTarget(target);
function renderSearchMode(){
 const pair=$('search-mode').value==='accessories';
 $('search-slot').disabled=pair;
 $('pair-warning').hidden=!pair;
 if(pair)$('search-slot').value='all';
 renderSearchSummary();
}
$('search-mode').onchange=()=>{renderSearchMode();invalidate(loadingExample?'検証例を読み込んでいます。探索方式の変更は完了後に反映します。':'交換する数を変更しました。もう一度検索してください。')};
$('search-slot').onchange=()=>{renderSearchSummary();invalidate(loadingExample?'検証例を読み込んでいます。探索部位の変更は完了後に反映します。':'交換する部位を変更しました。もう一度検索してください。')};
$('cancel-search').onclick=()=>invalidate('探索を中止しました。現装備は変わりません。');
$('run-search').onclick=()=>{
 if(loadingExample||releaseBlocked||!side||!baselineCmp?.ok||searchInFlight||rankPending)return;
 const mode=$('search-mode').value,slot=mode==='accessories'||$('search-slot').value==='all'?undefined:Number($('search-slot').value);
 const requested={target,side:clone(side),conditions:clone(conditions),mode,slot};
 if(worker&&ranking&&searchSnapshot&&searchKey('forward',releaseId,searchSnapshot)===searchKey('forward',releaseId,requested)){
  preview=null;$('preview-detail').hidden=true;tab='within';
  if(searchKey('forward-rank',releaseId,ranking.settings)===searchKey('forward-rank',releaseId,purposeSettings())){
   renderResults();$('results').focus({preventScroll:true});$('results').scrollIntoView({behavior:'instant',block:'start'});
   note('前回と同じ条件です。検索済みの候補を表示しました。現装備は変わりません。');
  }else{returnToResults=true;rerank('検索済みの候補を再集計します。');}
  return;
 }
 invalidate();const id=++epoch;
 const revision=++rankRevision;
 searchSnapshot={target,side:clone(side),conditions:clone(conditions),mode,slot};
 searchInFlight=true;
 $('run-search').disabled=true;$('cancel-search').disabled=false;$('progress-box').hidden=false;
 $('criteria-status').textContent='探索中です。目的・維持条件は完了時に反映します。';
 $('progress').value=0;$('progress').max=1;$('progress-status').textContent='探索の準備中…';
 note('比較中です。装備や育成を変更すると検索を中止します。');
 try{worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});}catch(e){failSearch('検索を開始できません。ページを開き直して再度お試しください。'+e.message);return}
 const requestLatestRank=()=>{
  $('progress-status').textContent='探索完了・最新の目的と維持条件を集計中…';
  try{worker?.postMessage({type:'rank',id,revision:rankRevision,settings:purposeSettings(),cacheVersion:SEARCH_CACHE_VERSION});}catch(e){failSearch('再集計を開始できませんでした：'+e.message)}
 };
 worker.onmessage=e=>{
  const m=e.data;if(id!==epoch||m.id!==id)return;
  if(m.type==='progress'){$('progress').max=Math.max(1,m.total??1);$('progress').value=Math.min(m.done??0,$('progress').max);$('progress-status').textContent='探索 '+(m.done??0).toLocaleString('ja-JP')+' / '+(m.total??0).toLocaleString('ja-JP')+'件を比較中'+(m.failed?'（比較できなかった候補 '+m.failed+'件）':'');return}
  if(m.type==='error'){
   if(m.stage==='release'){blockRelease(m.message);return}
   // A stale ranking error is irrelevant once newer settings have been requested.
   // Initial search errors cannot be ignored (there is no candidate cache).
   if(m.stage==='rank'&&m.revision!==rankRevision){
    if(searchInFlight)requestLatestRank();
    return;
   }
   failSearch('探索・再集計できませんでした：'+m.message);return;
  }
  if(m.type!=='result')return;
  if(m.revision!==rankRevision){
   // During the initial search new rank requests are deferred until the
   // worker has built its cache. Keep the initial lifecycle active, with
   // Cancel enabled, until the latest revision has actually been received.
   if(searchInFlight)requestLatestRank();
   return;
  }
  const initial=searchInFlight;
  searchInFlight=false;setRankPending(false);$('run-search').disabled=false;$('cancel-search').disabled=true;
  ranking=m.result;searchSnapshot=ranking.snapshot;tab=nextRankTab??'within';nextRankTab=null;
  $('criteria-status').textContent='比較した '+(ranking.processed??0)+'件は、目的を変えてすぐに見直せます。';
  $('progress-box').hidden=true;renderResults();
  if((initial||returnToResults)&&!$('forward-view').hidden){$('results').focus({preventScroll:true});$('results').scrollIntoView({behavior:'instant',block:'start'})}returnToResults=false;
  note((initial?'検索完了。':'条件を反映しました。')+' 条件に合う候補 '+(ranking.totals?.within??0)+'件。現装備は変わりません。');
 };
 worker.onerror=e=>{if(id!==epoch)return;failSearch('探索処理でエラー：'+(e.message??''))};
 worker.onmessageerror=()=>{if(id!==epoch)return;failSearch('探索結果を受信できませんでした。')};
 try{worker.postMessage({type:'search',id,revision,releaseId,cacheVersion:SEARCH_CACHE_VERSION,settings:purposeSettings(),...searchSnapshot});}catch(e){failSearch('探索を開始できませんでした：'+e.message)}
};
function rankValue(e){if(!e)return '—';const lo=e.minLower??e.lower,hi=e.minUpper??e.upper;return n(lo)?(n(hi)&&hi!==lo?pct(lo)+'〜'+pct(hi):pct(lo)):'順位保留'}
function exchangeLines(c){
 const d=txt('div',null,'exchange-lines');for(const ch of c.changes??[]){
  const row=txt('div',null,'exchange-line');
  row.append(gearPiece({visual,key:ch.after?.key,name:gearJP(ch.after?.key),slot:slots[ch.slot]+'　交換後',detail:'精錬 +'+(ch.after?.tier??0)}));
  row.append(txt('small','交換元：'+gearJP(ch.before?.key)+' +'+(ch.before?.tier??0),'before-item'));
  d.append(row);
 }return d;
}
function cardLosses(c,skill){
 const losses=[];
 for(const key of ['ultimateGainEfficiency','treatmentBonus']){const m=c.performance?.comparisons?.[key];if(m?.status==='known'&&n(m.delta)&&m.delta<0)losses.push(metricNames[key].replace('（加算）','')+' '+metricDelta(m))}
 const a=c.purposeEvaluation?.maintenance??c.decision?.maintenance??c.maintenance??[];
 for(const q of a)if(q.id==='set'&&q.status==='lost')losses.push('セット効果解除'+(q.losses?.length?'：'+q.losses.map(x=>setJP(x.name??x.set??x)).join('、'):''));
 for(const r of fixedLosses(c,skill??{rowId:null}))losses.push(skillDisplay(r)+(r.scope==='partial'?'（部分）':'')+' '+rateBounds(r));
 for(const r of (c.otherAttacks??[]).filter(x=>n(x.lower)&&x.lower<0))losses.push(skillDisplay(r)+' '+rateBounds(r));
 return [...new Set(losses)];
}
function changesLabel(c){return c.changes.map(ch=>slots[ch.slot]+'：'+gearJP(ch.before?.key)+' +'+(ch.before?.tier??0)+' → '+gearJP(ch.after?.key)+' +'+(ch.after?.tier??0)).join(' / ')}
function miniRate(r){return r?.comparisonKind==='total'?pct(r.percent):r?.comparisonKind==='ratio-only'?pct(r.ratioProof?.percent)+'（率のみ）':r?.comparisonKind==='range'?pct(r.ratioProof?.minPercent)+'〜'+pct(r.ratioProof?.maxPercent):'保留'}
function candidateSummary(c,skill){
 const cmp=c.comparison?.rows??[],evals=skill?[c.skillEvaluation].filter(Boolean):(c.evaluation?.perAttack??[]);const by=new Map();
 for(const q of evals){const k=skill?q.rowId:q.species??q.kind;const prev=by.get(k);if(!prev||!n(q.lower)||n(prev.lower)&&q.lower<prev.lower)by.set(k,q)}
 return [...by.values()].map(q=>{const r=cmp.find(x=>x.id===q.rowId);return skillDisplay(r??q).split(' · ')[0]+(q.scope==='partial'?'（部分）':'')+' '+miniRate(r)}).join('　／　');
}
function fixedLosses(c,skill){
 if(!skill)return [];
 const rows=(c.evaluation?.perAttack??[]).filter(r=>r.rowId!==skill.rowId&&n(r.lower)&&r.lower<0),by=new Map();
 // Show each affected attack species; prefer whole-move evidence over a
 // partial unit wherever both are available. Do not convert a partial
 // movement into a whole-move rate.
 for(const r of rows){const key=r.species??r.kind,prev=by.get(key),rWhole=r.scope==='whole',pWhole=prev?.scope==='whole';if(!prev||rWhole&&!pWhole||rWhole===pWhole&&r.lower<prev.lower)by.set(key,r)}
 return [...by.values()];
}
function rateBounds(q){return n(q?.lower)?n(q.upper)&&q.lower!==q.upper?pct(q.lower)+'〜'+pct(q.upper):pct(q.lower):'保留'}
function resultConditions(){
 const c=searchSnapshot?.conditions??conditions;
 const mode={none:'条件付き効果なし',self:'自己バフ',team:'味方支援',custom:'個別設定'}[c.mode]??c.mode;
 const active=Object.entries(c.assumed??{}).flatMap(([owner,rs])=>Object.entries(rs??{}).filter(([,v])=>v>0).map(([id,v])=>{const label=baselineCmp?.sideA?.available?.find(o=>o.owner===owner&&o.id===id)?.label??id;return jpOp(owner)+' '+label+' ×'+v}));
 const shared=Object.entries(c.sharedUnknownCounts??{}).filter(([,v])=>v===true).map(([id])=>baselineCmp?.ratioConditions?.find(x=>x.id===id)?.label??id);
 return 'データ版 1.7.2@12286495-6、'+jpOp(target)+' / '+weaponJP(searchSnapshot?.side?.builds?.[target]?.weaponKey??side?.builds?.[target]?.weaponKey)+'、敵DEF '+c.def+'、'+mode+'、ブレイク '+(c.staggered?'あり':'なし')+'、クラッシュ '+(c.vulnerable??'未指定')+'、消費段階 '+(c.made??'未指定')+'、耐性倍率 '+ELEMENTS.map(k=>jpElement[k]+' '+c.resistances[k]).join(' / ')+'。先行効果：'+(active.length?active.join('、'):'なし')+'。対象状態：'+((c.targetTerms??[]).join('、')||'未指定')+'。共通未知回数：'+(shared.join('、')||'未指定')+'。';
}
function metricValue(v,unit){if(!n(v))return '—';return unit==='fraction-bonus'?pct(v*100):fmt(v)}
function metricDelta(q){if(!q||q.status!=='known'||!n(q.delta))return '保留';return q.unit==='fraction-bonus'?(q.deltaPoints>0?'+':'')+fmt(q.deltaPoints)+'ポイント':(q.delta>0?'+':'')+fmt(q.delta)+'ポイント'}
function metricText(c,key){const q=c.performance?.comparisons?.[key];return metricNames[key]+'：'+metricValue(q?.a,q?.unit)+' → '+metricValue(q?.b,q?.unit)+' / '+metricDelta(q)+(q?.status==='known'?'':'（'+(q?.reason??'根拠未確定')+'）')}
function purposeEvaluationText(c){const q=c.purposeEvaluation;if(!q)return '保留';const blocked=q.status==='blocked'||q.reasonCode==='blocked'||q.status==='unrankable';const knownValue=n(q.lower)||n(q.delta);if(blocked&&!knownValue)return '比較保留';
 const suffix=blocked?'（維持等の判定保留）':'';
 if(n(q.improvedKindCount))return q.improvedKindCount+'種の攻撃が上昇 / 最小 '+rankValue(q)+suffix;
 if(q.unit==='points'||q.unit==='attribute-points'||q.unit==='fraction-bonus'||q.unit==='percentage-points')return (n(q.delta)?(q.delta>0?'+':'')+fmt(q.delta)+'ポイント':rateBounds(q))+suffix;
 if(q.unit==='damage'&&n(q.delta))return (q.delta>0?'+':'')+fmt(q.delta)+' ダメージ（絶対差）'+suffix;
 if(n(q.lower))return rateBounds(q)+suffix;
 if(n(q.delta))return (q.delta>0?'+':'')+fmt(q.delta)+(q.unit?' '+q.unit:'')+suffix;
 return '保留';
}
function renderPerformance(root,p){clear(root);if(!p)return;root.append(txt('h3','属性・効率の比較（ステータス）'),txt('p','効率は加算ボーナス（既知の0%はボーナスなし）、差はパーセントポイントです。実際の必殺発動頻度・回復量とは別の指標です。','subtle'));const h=txt('div',null,'comparison-row comparison-head');for(const v of ['項目','現在 A','変更 B','差'])h.append(txt('div',v,'n'));root.append(h);
 for(const key of Object.keys(metricNames)){const q=p.comparisons?.[key];const row=txt('div',null,'comparison-row');row.append(txt('span',metricNames[key],'name'),txt('span',metricValue(q?.a,q?.unit),'n'),txt('span',metricValue(q?.b,q?.unit),'n'),txt('span',metricDelta(q),'n '+(n(q?.delta)?q.delta<0?'bad':q.delta>0?'good':'':'')));if(q?.status!=='known'||q?.confidence==='inferred')row.append(txt('small',(q?.confidence==='inferred'?'推定を含む。':'')+(q?.reason??'未確認'),'reason'));root.append(row)}
}
function maintenanceText(c){const a=c.purposeEvaluation?.maintenance??c.maintenance??[];if(!Array.isArray(a))return '';return a.map(r=>(maintenanceNames[r.id]??r.label??r.id)+'：'+({kept:'維持',lost:'低下・解除',unknown:'保留'}[r.status]??r.status??'保留')+(r.enabled===false?'（条件OFF）':'')+(n(r.delta)&&r.id!=='set'?' 差 '+(r.delta>0?'+':'')+fmt(r.delta)+'ポイント':'')+(r.losses?.length?'（'+r.losses.map(x=>setJP(x.name??x.set??x)).join('、')+'）':'')+(r.reason?' '+humanReason(r.reason):'')).join(' / ')}
function setStageText(q){
 if(!q)return 'なし';
 if(q.effectStatus==='no-effect')return q.count+'部位（セット効果なし）';
 if(q.status!=='known'||!n(q.effectiveStage))return q.count+'部位（効果段階未確認）';
 if(q.effectiveStage===0)return q.count+'部位（未成立）';
 return q.count+'部位（'+q.effectiveStage+'部位効果段階'+(q.effectStatus==='modeled'?'':q.effectStatus==='partial'?'・効果一部未実装':'・効果未確認')+'）';
}
function setComparison(c,all=false){
 const A=c?.performance?.A?.sets,B=c?.performance?.B?.sets;
 if(c?.comparison?.ok&&Array.isArray(A)&&Array.isArray(B)){
  const a=new Map(A.map(x=>[x.name,x])),b=new Map(B.map(x=>[x.name,x])),res=[];
  for(const key of new Set([...a.keys(),...b.keys()])){
   const x=a.get(key),y=b.get(key);
   if(!all&&x?.count===y?.count&&x?.effectiveStage===y?.effectiveStage&&x?.effectStatus===y?.effectStatus)continue;
   const loss=n(x?.effectiveStage)&&x.effectiveStage>0&&(y===undefined||n(y.effectiveStage)&&y.effectiveStage<x.effectiveStage);
   const gained=n(y?.effectiveStage)&&y.effectiveStage>0&&(x===undefined||n(x.effectiveStage)&&x.effectiveStage<y.effectiveStage);
   res.push(setJP(key)+' '+setStageText(x)+' → '+setStageText(y)+(loss?'（効果段階解除）':gained?'（効果段階成立）':''));
  }return res.join('、');
 }
 const legacy=c?.setChanges??[];return legacy.length?legacy.map(x=>setJP(x.name)+' 装備数 '+x.before+'→'+x.after+'（効果段階未確認）').join('、'):'';
}
function inferredCandidate(c){return c?.purposeEvaluation?.confidence==='inferred'||c?.decision?.recommendation?.confidence==='inferred'||(c?.decision?.positivePurposes??[]).some(x=>x.confidence==='inferred')||Object.values(c?.performance?.comparisons??{}).some(q=>q.status==='known'&&q.confidence==='inferred')}
let returnToResults=false,nextRankTab=null;
function compactLosses(losses){
 const top=losses.slice(0,3);
 return '低下・解除：'+top.join(' ／ ')+(losses.length>3?'　ほか'+(losses.length-3)+'項目（詳細で確認）':'');
}
function guideNextStep(totals,container){
 const noteBox=$('empty-ranking');
 const actions=txt('div',null,'next-search');
 const action=(label,fn)=>{const button=txt('button',label,'secondary');button.type='button';button.onclick=fn;actions.append(button)};
 const canExpand=$('search-mode').value==='single'&&$('search-slot').value!=='all';
 if(totals.outside){
  noteBox.textContent='今の条件をすべて守る候補はありません。低下する性能も確認して選べます。';
  action('条件を緩めた '+totals.outside+'件を見る',()=>{tab='outside';renderResults();$('results').focus()});
 }else if(totals.blocked){
  noteBox.textContent='比較できない効果があります。改善の有無を判断できない候補を確認できます。';
  action('判定保留の理由を見る',()=>{tab='blocked';renderResults();$('results').focus()});
 }else{
  noteBox.textContent=ranking.settings?.purpose==='recommend'?'複数の攻撃が同時に伸びる候補は見つかりませんでした。重視する攻撃を選ぶと、ほかの性能が下がる候補も比較できます。':'この条件で今の装備を上回る候補はありません。ほかの目的でも比較できます。';
 }
 if(canExpand)action('全4部位から探す',()=>{$('search-slot').value='all';renderSearchMode();$('run-search').click();$('progress-box').scrollIntoView({block:'center'})});
 if(ranking.alternatives?.length){
  for(const x of ranking.alternatives.slice(0,8)){
   action((x.whole?purposeNames[x.purpose]:skillDisplay(x))+'：'+x.within+'件'+(x.outside?'（条件を緩めると '+x.outside+'件）':''),()=>{
     returnToResults=true;nextRankTab=x.within===0&&x.outside>0?'outside':'within';$('purpose-select').value=x.purpose;updatePurposeOptions();$('purpose-row').value=x.rowId;rerank();
   });
  }
 }else for(const [key,label] of [['ultimate','必殺技'],['basic','通常攻撃'],['battle','戦技'],['combo','連携技']]){
  if(ranking.settings?.purpose===key)continue;
  action(label+'で比較',()=>{returnToResults=true;$('purpose-select').value=key;$('purpose-select').onchange()});
 }
 container.after(noteBox);noteBox.replaceChildren(txt('span',noteBox.textContent),actions);
}
function renderResults(){
 if(!ranking||rankPending||searchInFlight)return;
 const root=$('results');root.hidden=false;const counts=ranking.counts??{},totals=ranking.totals??{};
 $('result-count').textContent='探索 '+(counts.processed??0).toLocaleString('ja-JP')+'件';
 $('result-summary').textContent=(totals.within?'指定条件で改善 '+totals.within+'件':'指定条件で改善候補なし')+' ／ 条件を緩めた場合 '+(totals.outside??0)+'件 ／ 判定保留 '+(totals.blocked??0)+'件';
 if(!totals.within&&!totals.outside&&totals.blocked)$('result-summary').textContent='判定保留：比較できない候補が '+totals.blocked+'件あります。';
 $('active-purpose').textContent='目的：'+(purposeNames[ranking.settings?.purpose]??ranking.purpose??'おすすめ')+' / 維持条件 '+(Object.entries(ranking.settings?.maintenance??{}).filter(([,v])=>v).map(([k])=>maintenanceNames[k]).join('・')||'なし');
 const meta=txt('details'),sum=txt('summary','探索範囲と固定条件');meta.append(sum,txt('p','探索候補 '+(counts.enumerated??0)+'件、比較処理成功 '+(counts.success??0)+'件、比較可能 '+(counts.comparable??0)+'件、改善なし '+(totals.nonImproving??0)+'件。','subtle'),txt('p',resultConditions(),'subtle'));
 if(ranking.summary?.maintenanceCounts)meta.append(txt('p','改善候補の維持状況（重複あり）：'+ranking.summary.maintenanceCounts.map(x=>x.label+(x.enabled?' ON':' OFF')+' 維持 '+x.kept+' / 低下 '+x.lost+' / 不明 '+x.unknown).join('、'),'subtle'));
 for(const sc of ranking.slotCounts??[]){const line=txt('div',slots[sc.slot]+'：合法 '+(sc.legal??0)+'件（基準装備を含む）、昇進制限 '+(sc.excludedElite??0)+'、レア度違い '+(sc.excludedRarity??0)+'、同精錬不可 '+(sc.excludedTier??0)+'件。'+(sc.reason?' '+sc.reason:''),'change-row');for(const q of sc.excludedTierItems??[])line.append(txt('small',gearJP(q.key??q.name)+'：'+(q.reason??'同精錬不可'),'subtle'));meta.append(line)}
 $('result-summary').append(meta);
 const tabs=$('rank-tabs');clear(tabs);
 for(const [id,title] of [['within','維持条件内'],['outside','条件を緩めた場合'],['blocked','判定保留'],['nonImproving','改善なし・低下']]){
 const b=txt('button',title+' '+(totals[id]??0),'secondary');b.type='button';b.disabled=!totals[id];b.setAttribute('aria-pressed',String(tab===id));b.onclick=()=>{tab=id;renderResults()};tabs.append(b)
 }
 const list=ranking.groups?.[tab]??[],container=$('candidate-list');clear(container);$('empty-ranking').hidden=!!list.length;
 $('empty-ranking').textContent=tab==='within'?'指定条件で改善候補なし。条件を緩めた場合、または判定保留を確認してください。':tab==='outside'?'維持条件を緩めて改善する候補は確認されていません。':'該当候補はありません。';
 if(!list.length&&tab==='within')guideNextStep(totals,container);
 const r=ranking.reference??{};if(list.length&&n(r.a))container.append(txt('div','現装備（基準） / 変更なし：'+(n(r.a)?metricValue(r.a,r.unit==='percentage-points'?'fraction-bonus':r.unit):ranking.settings?.purpose==='recommend'?'0%（比較の起点）':'—（絶対基準値未確定）'),'change-row'));if(r.reason||ranking.reason)container.append(txt('p',humanReason(r.reason??ranking.reason),'subtle'));
 for(const c of list){
 const q=c.purposeEvaluation??{},btn=txt('button',null,'candidate');btn.type='button';btn.dataset.candidateId=c.id;btn.setAttribute('aria-current',String(preview?.candidate?.id===c.id));
 const a=txt('div');a.append(exchangeLines(c));
 const selectedRow=q.rowId??ranking.selectedRowId??ranking.settings?.rowId;
 const skill=SKILL_PURPOSES.has(ranking.settings?.purpose)?{rowId:selectedRow}:null;
 if(skill&&selectedRow){const x=c.comparison?.rows?.find(z=>z.id===selectedRow);if(x)a.append(txt('small',skillDisplay(x)+' '+miniRate(x),'attack-gain'))}
 else if(ranking.settings?.purpose==='recommend'){const sm=candidateSummary(c,null);if(sm)a.append(txt('small',sm,'attack-gain'))}
 else if(ranking.settings?.purpose==='attribute')a.append(txt('small',metricText(c,ranking.settings.attribute)));
 else if(ranking.settings?.purpose==='charge'||ranking.settings?.purpose==='recovery')a.append(txt('small',metricText(c,ranking.settings.purpose==='charge'?'ultimateGainEfficiency':'treatmentBonus')));
 const losses=cardLosses(c,skill);if(losses.length)a.append(txt('small',compactLosses(losses),'bad'));
 const m=(c.purposeEvaluation?.maintenance??c.maintenance??[]).filter(x=>x.enabled!==false&&x.status==='unknown');if(m.length)a.append(txt('small','判定保留：'+m.map(x=>maintenanceNames[x.id]??x.label??x.id).join('・'),'muted'));
 if(!losses.length&&tab==='within')a.append(txt('small','維持条件：低下なし','muted'));
 if(tab==='blocked'||tab==='nonImproving')a.append(txt('small',humanReason(q.reason??'比較保留'),'muted'));
 const held=(c.evaluation?.perAttack??[]).filter(x=>x.status==='unrankable').length;if(held)a.append(txt('small','比較保留 '+held+'行','muted'));
 if(inferredCandidate(c))a.append(txt('small','推定を含む・実機未照合','muted'));
 a.append(txt('small','詳細を見る','card-action'));
 btn.append(a,txt('span',purposeEvaluationText(c),'candidate-rate'));btn.onclick=()=>previewCandidate(c);container.append(btn);
 }
 if(list.length)container.append(txt('p','先頭'+list.length+'件を表示。目的を変えれば同じ探索結果を再集計します。','subtle'));
}
function previewCandidate(c){
 if(rankPending||searchInFlight||!ranking||!ranking.groups?.[tab]?.includes(c))return;
 if(!searchSnapshot||JSON.stringify(searchSnapshot.side)!==JSON.stringify(side)||JSON.stringify(searchSnapshot.conditions)!==JSON.stringify(conditions)){invalidate('条件が変わっています。再探索してください。');return}
 try{
 const B=applyGearCandidate(bundle,side,target,c);
 if(!validSide(bundle,target,B))throw Error('候補の装備条件が一致しません');
 const comp=compareHits(bundle,{target,A:side,B,conditions});if(!comp.ok)throw Error(comp.reason);
 preview={candidate:c,B,comp};renderPreview();renderResults();
 $('preview-detail').scrollIntoView({behavior:'instant',block:'start'});
 }catch(e){note('候補を読み込めません：'+e.message)}
}
function renderPreview(){
 const p=preview;if(!p)return;$('preview-detail').hidden=false;$('preview-name').textContent=p.candidate.rank?'候補 #'+p.candidate.rank:'候補 B';
 const ex=$('preview-exchanges');clear(ex);ex.append(txt('p',changesLabel(p.candidate),'preview-exchange-summary'));
 const ch=$('preview-changes');clear(ch);
 ch.append(gearComparison({visual,gearJP,A:side.builds[target].gear,B:p.B.builds[target].gear,changedSlots:p.candidate.changes.map(c=>c.slot)}));
 const set=$('preview-sets');clear(set);
 const sets=setComparison(p.candidate,true);if(sets)set.append(txt('p','セット効果： '+sets,'subtle'));if(inferredCandidate(p.candidate))set.append(txt('p','推定を含む・実機未照合','subtle'));
 const ev=p.candidate.evaluation,score=$('preview-score');$('preview-numbers').open=false;clear(score);
 score.append(txt('p','選択した目的：'+purposeEvaluationText(p.candidate)+'。'+humanReason(p.candidate.purposeEvaluation?.reason??ev?.reason??''),'preview-decision'));
 const gains=candidateSummary(p.candidate,null);if(gains)score.append(txt('p',gains,'subtle'));
 const losses=cardLosses(p.candidate,ranking?.settings?.rowId?{rowId:ranking.settings.rowId}:null);if(losses.length){const box=txt('details');box.append(txt('summary','低下・解除の内訳（'+losses.length+'項目）'));for(const loss of losses)box.append(txt('p',loss,'bad'));score.append(box)}
 score.append(txt('p',metricText(p.candidate,'ultimateGainEfficiency')+' ／ '+metricText(p.candidate,'treatmentBonus'),'subtle'));
 const maintenanceDetail=txt('details');
 maintenanceDetail.append(txt('summary','維持条件の判定根拠'),txt('p',maintenanceText(p.candidate)+'。実戦DPSではありません。','subtle'));set.append(maintenanceDetail);
 renderPerformance($('preview-performance'),p.candidate.performance);
 const a=$('preview-attacks');clear(a);const h=txt('div',null,'comparison-row comparison-head');for(const v of ['攻撃名','現在 A','変更 B','増減率'])h.append(txt('div',v,'n'));a.append(h);
 for(const r of p.comp.rows){
  const k=r.comparisonKind??'none';const wrap=txt('div',null,'comparison-row');
  let rate=k==='total'?pct(r.percent):k==='ratio-only'?pct(r.ratioProof?.percent)+'（率のみ）':k==='range'?pct(r.ratioProof?.minPercent)+'〜'+pct(r.ratioProof?.maxPercent):'—';
  const valueClass=n(r.percent)?r.percent>0?'good':r.percent<0?'bad':'':n(r.ratioProof?.percent)?r.ratioProof.percent>0?'good':r.ratioProof.percent<0?'bad':'':'';
  wrap.append(txt('div',skillDisplay(r)+(r.isPart?'（内訳）':'')+(['total','ratio-only','range'].includes(k)&&r.comparisonConfidence==='inferred'?'［推定含む］':''),'name'),txt('div',fmt(r.a),'n'),txt('div',fmt(r.b),'n'),txt('div',rate,'n '+valueClass));
  if(k!=='total'||r.reason&&r.reason!=='設定が同じ')wrap.append(txt('div',k==='outside'?'対象外：'+r.reason:k==='partial'?'部分比較のみ：'+r.reason:k==='none'?'保留：'+r.reason:k==='ratio-only'||k==='range'?'絶対値不明、明示条件での証明：'+(r.ratioProof?.assumptions??r.reason):r.reason,'reason'));
  a.append(wrap);
 }
 const issuesA=p.comp.sideA?.issues??[],issuesB=p.comp.sideB?.issues??[];
 if(issuesA.length||issuesB.length){
  const details=txt('details');details.append(txt('summary','未反映・未確認効果 / 条件上の注意（'+issuesA.length+' / '+issuesB.length+'件）'));
  details.append(txt('p','第4段階の効果監査に基づく注意です。条件により対象外・未発動のものも含みます。該当攻撃の比較を阻害する場合は上の行を保留しています。','subtle'));
  for(const [label,items] of [['現在A',issuesA],['変更B',issuesB]]){details.append(txt('h3',label));const list=txt('ul');for(const item of items)list.append(txt('li',item));details.append(list);}
  a.append(details);
 }
 $('commit-candidate').disabled=false;
}
function showSets(s){if(!s)return 'なし';if(Array.isArray(s))return s.map(x=>typeof x==='string'?setJP(x):setJP(x.name??x.key??x.set??'')+(n(x.count)?' '+x.count+'部位':'')+(x.active?'（発動）':'')).join('、')||'なし';if(typeof s==='object')return Object.entries(s).map(([k,v])=>setJP(k)+' '+v).join('、')||'なし';return String(s)}
$('clear-preview').onclick=()=>{preview=null;$('preview-detail').hidden=true;if(ranking)renderResults()};
$('commit-candidate').onclick=()=>{
 if(rankPending||searchInFlight||!ranking)return;
 if(!preview||!searchSnapshot||JSON.stringify(searchSnapshot.side)!==JSON.stringify(side)||JSON.stringify(searchSnapshot.conditions)!==JSON.stringify(conditions)){invalidate('保存前に条件が変わりました。再探索してください。');return}
 const old=side;side=clone(preview.B);if(!saveCandidateBuild(jpOp(target)+' の候補BをAとして保存しました。比較条件は以前の保存内容を維持します。')){side=old;stateStatus();return}
 invalidate();renderAll();note(jpOp(target)+' の候補BをAとして保存しました。比較条件は以前の保存内容を維持します。');
};
function renderImport(){
 const original=safeRead(COMPARE_STORAGE);if(!original||!bundle.operators[original.target]||!validConditions(original.conditions)||!validExtra(original.conditions))return;
 const choices=['A','B'].filter(k=>validSide(bundle,original.target,original[k]));if(!choices.length)return;
 const box=txt('details',null,'import-options');box.id='import-options';box.hidden=$('forward-view').hidden;box.append(txt('summary','既存の技別比較から装備を読み込む'));
 for(const k of choices){const button=txt('button','既存比較の '+k+' をAに読み込む（未保存）','secondary');button.onclick=()=>{if(loadingExample||releaseBlocked)return;if(original.target==='Endministrator (male)'){note('管理人男性の設定はこの画面では読み込めません。管理人を選択してください。');return}invalidateReverseIfCopied();invalidate();target=original.target;baselineOrigin='既存比較の装備';side=clone(original[k]);conditions=clone(original.conditions);baselineConditionSnapshot=clone(original.conditions);selectedIds=null;$('operator').value=target;renderAll();note('既存比較の'+k+'を未保存のAに読み込みました。元の比較データは変更しません。')};box.append(button)}
 $('notice').after(box);
}
let reverseWorker=null,reverseEpoch=0,reverseData=null,reverseTab='update';
const reverseLabels={update:'更新候補','purpose-specific':'用途次第','attribute-only':'属性値のみ',maintain:'現状維持',undetermined:'判定保留',equipped:'装備済み',ineligible:'装備不可'};
const reverseConditions=()=>$('reverse-use-current').checked&&conditions?clone(conditions):({...defaultConditions(),mode:'none',def:140,assumed:{}});
function updateReverseConditionText(c=reverseConditions()){const copied=$('reverse-use-current').checked; $('reverse-conditions').textContent='基準：全キャラの登録テンプレ・最大精錬・既定育成、敵DEF '+c.def+'、効果モード '+c.mode+'、ブレイク '+(c.staggered?'あり':'なし')+'、消費段階 '+(c.made??'未指定')+'、クラッシュ '+(c.vulnerable??'未指定')+'、耐性倍率 '+ELEMENTS.map(k=>jpElement[k]+' '+c.resistances[k]).join(' / ')+'。'+(copied?'現在Aの条件を開始時にコピーします。オペレーター固有の先行効果IDは、該当するキャラ・有効条件の時だけ適用します。':'既定の条件付き効果なし。')+' 3維持条件ON。現装備は変わりません。';}
function reverseOperator(k){return k==='Endministrator (male)'?'管理人（男性）':k==='Endministrator (female)'?'管理人（女性）':jpOp(k)}
function renderReverseOptions(){
 const sel=$('reverse-gear-select'),previous=sel.value,q=$('reverse-filter').value.trim().toLocaleLowerCase('ja');clear(sel);
 const rs=Object.values(bundle.gear.pieces).filter(g=>!q||gearJP(g.key).toLocaleLowerCase('ja').includes(q)||g.key.toLowerCase().includes(q)).sort((a,b)=>gearJP(a.key).localeCompare(gearJP(b.key),'ja'));
 for(const g of rs)sel.append(option(g.key,gearJP(g.key)+' ★'+g.rarity));if(rs.some(g=>g.key===previous))sel.value=previous;
 let empty=$('reverse-empty');
 if(!empty){
  empty=txt('p','','calculation-warning');empty.id='reverse-empty';empty.setAttribute('role','status');
  $('reverse-filter').closest('label').after(empty);
 }
 empty.hidden=!!rs.length;empty.textContent=rs.length?'':'該当する装備がありません。装備名の一部を入力するか、検索欄を空にしてください。';
 sel.disabled=!rs.length||releaseBlocked;
 $('reverse-run').disabled=releaseBlocked||!rs.length||!!reverseWorker;
 const display=$('reverse-gear-visual'),g=bundle.gear.pieces[sel.value];display.hidden=!g;clear(display);
 if(g)display.append(txt('h3','選択中の新装備','gear-build-title'),gearPiece({visual,key:g.key,name:gearJP(g.key),slot:'登録済み装備',detail:'★'+g.rarity+' ／ 最大精錬で比較'}));
 updateReverseConditionText();
}
function invalidateReverseIfCopied(){if($('reverse-use-current')?.checked&&(reverseWorker||reverseData))resetReverse('現在Aの比較条件・対象が変わったため、逆引き結果をクリアしました。再実行してください。');}
function resetReverse(message=''){
 reverseEpoch++;if(reverseWorker){reverseWorker.terminate();reverseWorker=null}
 reverseData=null;$('reverse-results').hidden=true;$('reverse-preview').hidden=true;$('reverse-progress-box').hidden=true;$('reverse-cancel').disabled=true;
 if(bundle)$('reverse-run').disabled=releaseBlocked||!$('reverse-gear-select').value;if(message)$('reverse-conditions').textContent=message;
}
function blockRelease(message){
 releaseBlocked=true;reverseCache.clear();planController?.invalidateRelease('データの検証に失敗しました。ページを再読み込みしてください。');
 invalidate();
 resetReverse();
 clear($('candidate-list'));clear($('rank-tabs'));clear($('result-summary'));clear($('reverse-list'));clear($('reverse-tabs'));clear($('reverse-attribute-list'));$('reverse-attributes').hidden=true;
 const text='データの検証に失敗したため、探索を停止しました。ページを再読み込みしてください。'+message;
 note(text);$('criteria-status').textContent=text;$('reverse-conditions').textContent=text;
 $('baseline-panel').inert=true;$('baseline-controls').inert=true;$('build-settings').inert=true;$('gear-fields').inert=true;
 for(const id of ['run-search','reverse-run','operator','template-select','load-example','apply-template','save-baseline','restore-baseline','reverse-filter','reverse-gear-select','reverse-use-current'])$(id).disabled=true;
}
$('reverse-filter').oninput=()=>{resetReverse();renderReverseOptions()};
$('reverse-gear-select').onchange=()=>{resetReverse();renderReverseOptions()};$('reverse-use-current').onchange=()=>{resetReverse();updateReverseConditionText()};
$('reverse-cancel').onclick=()=>resetReverse('逆引きを中止しました。現装備は変わりません。');
$('reverse-run').onclick=()=>{
 const gearKey=$('reverse-gear-select').value;if(releaseBlocked||!bundle||!gearKey||!bundle.gear.pieces[gearKey])return;
 if(worker)invalidate('別の探索を始めるため、現装備検索の結果を解放しました。');
 resetReverse();const id=++reverseEpoch,c=reverseConditions();updateReverseConditionText(c);
 const maintenance={set:true,charge:true,recovery:true};
 const key=searchKey('reverse',releaseId,{gearKey,conditions:c,maintenance,purpose:'recommend'});
 function showReverse(result,cached=false){
  reverseData=result;const entries=reverseEntries();$('reverse-attributes').open=false;
  reverseTab=['update','purpose-specific','undetermined','maintain','equipped','ineligible'].find(k=>entries.some(e=>e.status===k))??'update';
  $('reverse-progress-box').hidden=false;$('reverse-progress').max=1;$('reverse-progress').value=1;
  $('reverse-progress-status').textContent=cached?'前回と同じ条件です。検索済みの候補を表示しました。':'逆引き完了（閲覧専用）';
  renderReverseResults();if(!$('reverse-panel').hidden)$('reverse-results').scrollIntoView({behavior:'instant',block:'start'});
 }
 const cached=reverseCache.get(key);
 if(cached){try{showReverse(cached,true);return}catch{reverseCache.clear();reverseData=null;$('reverse-results').hidden=true;}}
 $('reverse-run').disabled=true;$('reverse-cancel').disabled=false;$('reverse-progress-box').hidden=false;$('reverse-progress').max=1;$('reverse-progress').value=0;$('reverse-progress-status').textContent='全テンプレートを比較中…';
 const failReverse=message=>{
  resetReverse(message);
  $('reverse-progress-box').hidden=false;$('reverse-progress-status').textContent=message;
 };
 try{reverseWorker=new Worker(new URL('./reverse-worker.mjs',import.meta.url),{type:'module'});}catch(e){failReverse('逆引きWorkerを起動できませんでした：'+e.message);return}
 reverseWorker.onmessage=e=>{const m=e.data;if(m.id!==id||id!==reverseEpoch)return;if(m.type==='progress'){$('reverse-progress').max=Math.max(m.total??1,1);$('reverse-progress').value=Math.min(m.done??0,$('reverse-progress').max);$('reverse-progress-status').textContent=(m.done??0)+' / '+(m.total??0)+'候補、'+(m.groupsDone??0)+' / '+(m.groupsTotal??0)+'テンプレ';return}
 reverseWorker?.terminate();reverseWorker=null;$('reverse-run').disabled=false;$('reverse-cancel').disabled=true;
 if(m.type==='error'){if(m.stage==='release'){blockRelease(m.message);return}$('reverse-progress-status').textContent='逆引きエラー：'+m.message;return}
 try{showReverse(m.result);reverseCache.set(key,m.result)}catch(err){failReverse('逆引き結果を表示できませんでした。もう一度お試しください。')}
 };
 reverseWorker.onerror=e=>{if(id!==reverseEpoch)return;failReverse('逆引きエラー：'+e.message)};
 reverseWorker.onmessageerror=()=>{if(id!==reverseEpoch)return;failReverse('逆引き結果を受信できませんでした。')};
 try{reverseWorker.postMessage({id,gearKey,releaseId,conditions:c,maintenance,cacheVersion:SEARCH_CACHE_VERSION});}catch(e){failReverse('逆引きを開始できませんでした：'+e.message)}
};
function reverseEntries(){
 const out=[];for(const g of reverseData?.groups??[]){
  if(g.status==='ineligible'||!g.candidates?.length){out.push({g,c:null,status:'ineligible'});continue}
  for(const c of g.candidates)out.push({g,c,status:c.noChange||c.alreadyEquipped&&c.changes?.length===0?'equipped':c.decision?.status??'undetermined'});
 }
 return out;
}
function reversePurposeText(x){const name=x.purpose==='attribute'?(metricNames[x.attribute]??x.name):x.rowId?skillDisplay(x):x.name??purposeNames[x.purpose];let amount=x.unit==='percent'?rateBounds(x):n(x.delta)?(x.delta>0?'+':'')+fmt(x.delta)+(x.unit==='damage'?'':'ポイント'):'保留';return name+(x.scope==='partial'?'（部分・単位）':'')+' '+amount}
function reverseSummary(c,brief=false){
 const d=c?.decision;if(!d)return '';const pos=d.positivePurposes??[];
 const positive=(brief?pos.slice(0,2):pos).map(reversePurposeText).join('、')+(brief&&pos.length>2?' ほか'+(pos.length-2)+'項目':'');
 const downs=(d.purposes??[]).filter(q=>n(q.lower)&&q.lower<0||n(q.delta)&&q.delta<0);const negative=(brief?downs.slice(0,2):downs).map(reversePurposeText).join('、')+(brief&&downs.length>2?' ほか'+(downs.length-2)+'項目':'');
 const held=(d.blockedPurposes??[]).length;
 return (positive?'改善：'+positive+'。':'')+(negative?'低下：'+negative+'。':'')+(held?'保留 '+held+'項目。':'');
}
function renderReverseResults(){
 if(!reverseData)return;$('reverse-results').hidden=false;
 const counts=reverseData.counts??{},entries=reverseEntries();
 $('reverse-summary').textContent='登録 '+(counts.distinctOperators??0)+'人・'+(counts.groups??reverseData.groups?.length??0)+'構成 ／ 比較 '+(counts.distinctComparedOperators??'—')+'人・'+(counts.comparedGroups??'—')+'構成 ／ 交換 '+(counts.processed??0)+' / '+(counts.enumerated??0)+'候補。分類は交換候補の件数です。1部位のみの評価で、セット全体の最適化ではありません。';
 const tabs=$('reverse-tabs');clear(tabs);
 for(const k of Object.keys(reverseLabels).filter(x=>x!=='attribute-only')){const total=entries.filter(x=>x.status===k).length;const b=txt('button',reverseLabels[k]+' '+total,'secondary');b.type='button';b.disabled=!total;b.setAttribute('aria-pressed',String(reverseTab===k));b.onclick=()=>{reverseTab=k;renderReverseResults()};tabs.append(b)}
 const list=$('reverse-list');clear(list);const chosen=entries.filter(x=>x.status===reverseTab);
 if(!chosen.length)list.append(txt('p',entries.some(x=>x.status==='purpose-specific')?'維持条件を満たす更新候補はありません。「用途次第」で、特定の性能が伸びる交換を確認できます。':'この分類に候補はありません。別の装備を選んで比較してください。','subtle'));
 for(const x of chosen)list.append(reverseCard(x));
 const attrs=entries.filter(x=>x.status==='attribute-only'),attributeList=$('reverse-attribute-list');clear(attributeList);
 $('reverse-attributes').hidden=!attrs.length;$('reverse-attribute-title').textContent='属性値のみ '+attrs.length+'件';
 for(const x of attrs)attributeList.append(reverseCard(x));
}
function reverseCard({g,c,status}){
 const btn=txt('button',null,'reverse-card');btn.type='button';btn.dataset.reverseTarget=g.target;btn.dataset.reverseCandidateId=c?.id??g.id;
 const top=txt('div',null,'reverse-card-top');top.append(visual('operator',g.target,'キャラ'));const identity=txt('div');identity.append(txt('strong',reverseOperator(g.target)),txt('small',g.template?.label??g.template?.id??g.id));top.append(identity,txt('span',reverseLabels[status],'tag'));btn.append(top);
 if(c?.changes?.length)btn.append(exchangeLines(c));
 else btn.append(txt('small',status==='equipped'?'同じ装備・変更なし':g.reason??'この装備を適用できない'));
 if(c?.decision){
  const desc=reverseSummary(c,true);if(desc)btn.append(txt('small',desc,'attack-gain'));
  const losses=cardLosses(c);if(losses.length)btn.append(txt('small',compactLosses(losses),'bad'));
  if(status==='undetermined'||status==='maintain')btn.append(txt('small',humanReason(c.decision.reason??'')));
  if(inferredCandidate(c))btn.append(txt('small','推定を含む・実機未照合','muted'));
 }
 btn.append(txt('small','詳細を見る','card-action'));btn.onclick=()=>renderReversePreview(g,c,status);return btn;
}
function renderReversePreview(g,c,status){
 const e=$('reverse-preview');e.hidden=false;const body=$('reverse-preview-body');clear(body);
 body.append(txt('h3',reverseOperator(g.target)+' / '+reverseLabels[status]),txt('p','この画面は閲覧専用です。現装備と保存データは変わりません。','subtle'));
 if(c?.changes?.length)body.append(txt('p',changesLabel(c),'preview-exchange-summary'));
 if(c?.decision)body.append(txt('p',humanReason(c.decision.reason??''),'preview-decision'),txt('p',reverseSummary(c)));
 if(g.side?.builds?.[g.target]&&(c?.changes?.length||c?.noChange)){
  const A=g.side.builds[g.target].gear,B=A.map(x=>x);for(const change of c.changes??[])B[change.slot]=change.after;
  body.append(gearComparison({visual,gearJP,A,B,left:'テンプレ A',right:'変更後 B',changedSlots:(c.changes??[]).map(x=>x.slot)}));
 }
 if(c?.decision)body.append(txt('p',maintenanceText({maintenance:c.decision.maintenance}),'subtle'));
 const sets=setComparison(c,true);if(sets)body.append(txt('p','セット：'+sets));if(inferredCandidate(c))body.append(txt('p','推定を含む・実機未照合','subtle'));
 const numbers=txt('details');numbers.append(txt('summary','技別ダメージ・ステータスの詳細'));body.append(numbers);
 if(c?.performance){const perf=txt('div',null,'performance-grid');renderPerformance(perf,c.performance);numbers.append(perf)}
 if(c?.comparison?.rows?.length){const h=txt('div',null,'comparison-row comparison-head');for(const v of ['攻撃','テンプレA','変更B','増減率'])h.append(txt('span',v,'n'));numbers.append(h);
 for(const r of c.comparison.rows){const row=txt('div',null,'comparison-row');row.append(txt('span',skillDisplay(r)+(r.isPart?'（内訳）':''),'name'),txt('span',fmt(r.a),'n'),txt('span',fmt(r.b),'n'),txt('span',miniRate(r),'n '+(n(r.percent)&&r.percent<0?'bad':'')));if(r.comparisonKind!=='total'||r.reason&&r.reason!=='設定が同じ')row.append(txt('small',r.reason??'根拠未確認','reason'));numbers.append(row)}
 }else numbers.append(txt('p',status==='equipped'?'すでに装備済みの構成。変化はありません。':g.reason??'比較結果はありません。','subtle'));
 e.scrollIntoView({behavior:'instant',block:'start'});
}
$('reverse-close').onclick=()=>{$('reverse-preview').hidden=true};
(async()=>{try{
 const release=await loadReleaseData();
 ({bundle,templates,names,skillJP,releaseId}=release);
 if(integrated)try{const r=await fetch(new URL('../dps-compare/icons.json',import.meta.url));if(r.ok)icons=await r.json()}catch{/* Text fallback; artwork never gates calculation. */}

 for(const k of ops())$('operator').append(option(k,jpOp(k)));
 loadTarget(ops().includes(stored.lastTarget)?stored.lastTarget:'Last Rite');renderImport();renderReverseOptions();renderSearchMode();
 for(const id of ['operator','template-select','load-example','save-baseline','reverse-filter','reverse-gear-select','reverse-use-current'])$(id).disabled=false;
 try{const {install}=await import('./propose.mjs?v=93');
 planController=install({bundle,releaseId,ops,visual,gearJP,weaponJP,setJP,skillDisplay,translateLabel,onReleaseError:blockRelease,
  onTabChange(which){
   if(which!=='forward'&&searchSnapshot?.mode==='accessories'&&worker)invalidate('2枠探索のメモリを解放しました。必要なときに再検索してください。');
  },
  onSearchStart(){if(worker)invalidate('別の探索を始めるため、現装備検索の結果を解放しました。');if(reverseWorker)resetReverse('別の探索を始めるため逆引きを中止しました。');},
  getBaseline(k){
   if(k===target)return {side:clone(side),conditions:clone(conditions),origin:isSaved()?'保存済み装備':baselineOrigin};
   const save=stored.saved[k],valid=validSaved(k,save),source=valid?save:fresh(k);
   return {side:clone(source.side),conditions:clone(source.conditions),origin:valid?'保存済み装備':'テンプレ装備'};
  },
  saveGear(k,source,gear){
   if(loadingExample||releaseBlocked)return {ok:false,message:'データ読み込み中です。再試行してください。'};
   const saved=stored.saved[k],current=k===target?{side,conditions}:validSaved(k,saved)?saved:fresh(k);
   if(JSON.stringify(current.side)!==JSON.stringify(source.side)||JSON.stringify(current.conditions)!==JSON.stringify(source.conditions))return {ok:false,message:'現装備が変更されました。候補との比較を開き直してください。'};
   const nextSide=clone(source.side);nextSide.builds[k].gear=clone(gear);
   if(!validSide(bundle,k,nextSide))return {ok:false,message:'現在の育成段階ではこの装備を保存できません。'};
   const next={version:1,lastTarget:k,saved:{...stored.saved,[k]:{side:nextSide,conditions:clone(source.conditions)}}};
   if(!safeSet(STORE,next))return {ok:false,message:'保存できませんでした。ブラウザの保存設定を確認してください。'};
   stored=next;
   if(k===target){invalidate();side=clone(nextSide);baselineOrigin='保存済み装備';baselineConditionSnapshot=clone(conditions);renderAll();}
   return {ok:true,message:'候補Bの4部位を保存しました。武器・育成・計算条件は元の設定を維持しています。'};
  },
  onForward(k){
   if(loadingExample||releaseBlocked)return false;
   if(k!==target){
    const saved=stored.saved[target],base=validSaved(target,saved)?saved:fresh(target);
    if((JSON.stringify(side)!==JSON.stringify(base.side)||JSON.stringify(conditions)!==JSON.stringify(base.conditions))&&!confirm('別キャラクターの現装備へ移動しますか？ 今の未保存編集は破棄されます。保存済みデータは変更されません。'))return false;
    loadTarget(k);
   }
   return true;
  }
 });}catch(e){console.error(e);note('おすすめ装備の読み込みに失敗しました。再読み込みしてください。現装備の更新と逆引きは使えます。')}
}catch(e){
 note('データ検証・初期化に失敗しました。計算は停止しています。'+e.message);
 bundle=null;invalidate();resetReverse();
 $('baseline-panel').inert=true;$('baseline-controls').inert=true;$('build-settings').inert=true;$('gear-fields').inert=true;
 for(const id of ['run-search','reverse-run','operator','template-select','load-example','apply-template','save-baseline','restore-baseline','reverse-filter','reverse-gear-select','reverse-use-current'])$(id).disabled=true;
 console.error(e);
}})();

