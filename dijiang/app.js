const $=id=>document.getElementById(id),storageKey='azuki_dijiang_v17_1';
const MIX_TYPES=['mineral','fungus','plant'];
const DEFAULT_MIX={mineral:3,fungus:3,plant:3};
const promotion=['未昇進','昇進Ⅰ','昇進Ⅱ','昇進Ⅲ','昇進Ⅳ'];
const RECIPES={
 exp:[{name:'上級認識媒体',seconds:88000,load:30,lv:3},{name:'上級作戦記録',seconds:35200,load:12,lv:3},{name:'初級認識媒体',seconds:10500,load:5,lv:2},{name:'中級作戦記録',seconds:4200,load:2,lv:2},{name:'初級作戦記録',seconds:920,load:1,lv:1}],
 weapon:[{name:'武器検査ボックス',seconds:35200,load:12,lv:3},{name:'武器検査セット',seconds:4200,load:2,lv:2},{name:'武器検査ユニット',seconds:920,load:1,lv:1}]
};
const GROWTH_TIMES=[62500,100000,220000,450000];
const GROWTH_NAMES={
 mineral:['軽闇石','中闇石','重闇石','燎石・武陵石・協約紋石'],
 fungus:['薄紅茸','紅色茸','深紅茸','血潮茸・星門茸・タロス茸'],
 plant:['結晶鋭葉','純晶鋭葉','至晶鋭葉','侵蝕玉化葉・岩アンゲロス葉・赤槍葉']
};
function availableGrowthTimes(r){return GROWTH_TIMES.slice(0,r.slots===1?1:r.slots===2?2:4)}
function growthNames(r,k){return GROWTH_NAMES[k]?.[GROWTH_TIMES.indexOf(r.growthSeconds?.[k])]??LABEL[k]}
const CAPACITY={1:120,2:240,3:480};
const specs=[
 {id:'control',label:'指揮中枢',key:'recovery',loss:'',slots:3,weight:0},
 {id:'mfg1',label:'製造室 1',key:'exp',loss:'lossMfg',slots:3,weight:1},
 {id:'mfg2',label:'製造室 2',key:'weapon',loss:'lossMfg',slots:3,weight:1},
 {id:'growth',label:'培養室',key:'mineral',loss:'lossGrowth',slots:3,weight:1,mix:{...DEFAULT_MIX},growthSlots:9,growthSeconds:Object.fromEntries(MIX_TYPES.map(k=>[k,450000]))},
 {id:'reception',label:'応接室',key:'clue',loss:'lossReception',slots:3,weight:1}
];
const isManufacturing=r=>r.id==='mfg1'||r.id==='mfg2';
function recipesAvailable(r){return (RECIPES[r.key]??RECIPES.exp).filter(x=>x.lv<=(r.slots||3))}
function setRecipe(r,preferred){
 const recipe=recipesAvailable(r).find(x=>x.name===preferred)??recipesAvailable(r)[0];
 r.recipe={name:recipe.name,seconds:recipe.seconds,load:recipe.load};
}
const DEPLOYABLE_ROSTER=ROSTER.filter(DijiangSolver.isAssignable);
let state={selected:Object.fromEntries(DEPLOYABLE_ROSTER.map(o=>[o.id,4])),rosterAssumed:true,rooms:specs.map(x=>({...x})),origin:21,buffer:0,split:'auto',depth:'normal',defaultStage:4,practical:{login:1,allowStop:true,clues:[]}};
try{let saved=JSON.parse(localStorage.getItem(storageKey));if(saved&&typeof saved==='object'&&!Array.isArray(saved))state={...state,...saved,rosterAssumed:saved.rosterAssumed===true,rooms:specs.map(x=>({...x,...saved.rooms?.find(r=>r.id===x.id)}))}}catch{}
state.split='auto';
if(!Number.isInteger(state.origin)||state.origin<0||state.origin>23)state.origin=21;
if(![0,.02,.05,.1].includes(state.buffer))state.buffer=0;
state.practical={login:[0,1,2].includes(state.practical?.login)?state.practical.login:1,allowStop:true,clues:[...new Set((Array.isArray(state.practical?.clues)?state.practical.clues:[]).filter(x=>Number.isInteger(x)&&x>=1&&x<=7))].sort((a,b)=>a-b)};
for(const r of state.rooms){
 if(!(r.id==='control'?[1,2,3]:[0,1,2,3]).includes(r.slots))r.slots=3;
 if(isManufacturing(r)){
  if(!Object.hasOwn(RECIPES,r.key))r.key=r.id==='mfg1'?'exp':'weapon';
  setRecipe(r,r.recipe?.name);
 }
}
const restoredCustom=DijiangCustom.restore(state.customOperators,ROSTER);
const excludedCustom=restoredCustom.custom.filter(o=>!DijiangSolver.isAssignable(o));
state.customOperators=restoredCustom.custom.filter(DijiangSolver.isAssignable);
if(!state.selected||typeof state.selected!=='object'||Array.isArray(state.selected))state.selected={};
for(const {custom,official} of restoredCustom.duplicates){
 if(Object.hasOwn(state.selected,custom)&&!Object.hasOwn(state.selected,official))state.selected[official]=state.selected[custom];
 delete state.selected[custom];
}
function allOperators(){return [...DEPLOYABLE_ROSTER,...state.customOperators]}
let rosterSource='owned';
const knownIds=new Set(allOperators().map(o=>o.id));
const removedManager=Object.hasOwn(state.selected,'Endministrator')||excludedCustom.length>0;
state.selected=Object.fromEntries(Object.entries(state.selected).filter(([id,stage])=>knownIds.has(id)&&DijiangCustom.validStage(stage)));
const growth=state.rooms.find(r=>r.id==='growth');
if(!growth.mix||typeof growth.mix!=='object')growth.mix={...DEFAULT_MIX};
if(![...MIX_TYPES,'mix'].includes(growth.key))growth.key='mineral';
if(!Number.isInteger(growth.growthSlots)||growth.growthSlots<1||growth.growthSlots>9)growth.growthSlots=9;
if(growth.slots>0)growth.growthSlots=Math.min(growth.growthSlots,growth.slots*3);
growth.growthSeconds=Object.fromEntries(MIX_TYPES.map(k=>[k,GROWTH_TIMES.includes(growth.growthSeconds?.[k])?growth.growthSeconds[k]:450000]));
function mixTotal(r){return MIX_TYPES.reduce((sum,k)=>sum+Number(r.mix?.[k]??0),0)}
function mixError(r){
 const cap=Math.max(1,r.slots)*3;
 if(MIX_TYPES.some(k=>!Number.isInteger(r.mix?.[k])||r.mix[k]<0||r.mix[k]>cap))return '各素材の培養枠数を0〜'+cap+'の整数で入力してください。';
 const total=mixTotal(r);
 return total<1||total>cap?'培養枠数の合計は1〜'+cap+'にしてください。':'';
}
function mixEnabled(r){return r?.id==='growth'&&r.key==='mix'}
function mixValidation(){const r=state.rooms.find(r=>r.slots>0&&mixEnabled(r));return r?mixError(r):'';}
function mixSummary(r){return MIX_TYPES.filter(k=>r.mix?.[k]>0).map(k=>LABEL[k]+r.mix[k]+'枠').join(' / ')}
function productionLabel(r){return isManufacturing(r)?r.recipe?.name||LABEL[r.key]:mixEnabled(r)?'混合培養（'+mixSummary(r)+'）':r.id==='growth'?LABEL[r.key]+'（'+(r.growthSlots??9)+'枠）':LABEL[r.key]}
function updateMixUI(r){
 const panel=$('mixFields'),status=$('mixStatus'),pure=$('singleGrowthFields');if(!panel||!status||!pure)return;
 const active=r.slots>0,cap=Math.max(1,r.slots)*3;panel.hidden=!mixEnabled(r);pure.hidden=mixEnabled(r);
 const mixedActive=active&&mixEnabled(r),error=mixedActive?mixError(r):'';
 const single=$('growthSlots');single.max=cap;if(active)r.growthSlots=Math.min(r.growthSlots,cap);
 if(single.children.length!==cap){single.replaceChildren();for(let n=1;n<=cap;n++)single.append(new Option(n+'枠',n));}
 single.disabled=!active||mixEnabled(r);single.value=r.growthSlots;
 for(const k of MIX_TYPES){
  const input=$('mix-'+k);input.max=cap;input.disabled=!mixedActive;
  const invalid=mixedActive&&(!Number.isInteger(r.mix?.[k])||r.mix[k]<0||r.mix[k]>cap);
  input.setAttribute('aria-invalid',String(invalid));
  const time=$('growthSeconds-'+k),available=availableGrowthTimes(r);
  if(active&&!available.includes(r.growthSeconds[k]))r.growthSeconds[k]=available.at(-1);
  if(time.children.length!==available.length){
   time.replaceChildren();
   for(const seconds of available)time.append(new Option(GROWTH_NAMES[k][GROWTH_TIMES.indexOf(seconds)]+'（'+formatDuration(seconds)+'）',seconds));
  }
  time.value=r.growthSeconds[k];time.disabled=!active||(mixEnabled(r)?!(r.mix[k]>0):r.key!==k);
  refreshMaterialPreview('growthMaterial-'+k,growthMaterialNames(r,k));
  $('growthTimeField-'+k).hidden=mixEnabled(r)?!(r.mix[k]>0):r.key!==k;
 }
 status.classList.toggle('warning',Boolean(error));
 status.textContent=!mixedActive?'':error||'合計 '+mixTotal(r)+' / '+cap+'枠（開放済みの枠数に合わせてください）';
}
if(!Number.isInteger(state.defaultStage)||state.defaultStage<0||state.defaultStage>4)state.defaultStage=4;
function save(calculationChanged=true){
 refreshFacilitySummaries();refreshGoalButtons();
 try{localStorage.setItem(storageKey,JSON.stringify(state))}catch{}
 if(calculationChanged){
  if(lastResult||worker)markStale();
  if(worker){finish();$('status').textContent='条件が変更されたため計算を中止しました。再計算してください';}
  else refreshRun();
 }else refreshRun();
}
function el(tag,text,cls){let x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function esc(s){return String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))}
function fmtH(h){return String((h+24)%24).padStart(2,'0')+':00'}
function displayTime(h){return fmtH(h+Number(state.origin))}
function skillLine(op,stage){return op.skills.map(([k,p1,v1,p2,v2])=>{let v=stage>=p2?v2:stage>=p1?v1:0;let t=LABEL[k];if(k.startsWith('clue')&&k!=='clue')return t+' '+(v?'上昇':'未解放');return t+' '+(v?(k.startsWith('loss')?'−':'+')+v+'%':'未解放')}).join(' ／ ')||'配属スキルなし'}
const SHORT_LABEL={exp:'経験値（オペレーター）',weapon:'経験値（武器）',fungus:'菌類',mineral:'鉱物',plant:'晶植',clue:'手がかり収集',recovery:'全員の回復',lossMfg:'製造 消耗',lossGrowth:'培養 消耗',lossReception:'応接 消耗',clue1:'手がかり1',clue2:'手がかり2',clue3:'手がかり3',clue4:'手がかり4',clue5:'手がかり5',clue6:'手がかり6',clue7:'手がかり7'};
const CATEGORY_MATERIALS={exp:['上級作戦記録'],weapon:['武器検査ボックス'],mineral:['重闇石'],fungus:['深紅茸'],plant:['至晶鋭葉'],mix:['重闇石','深紅茸','至晶鋭葉']};
function materialIcons(names){
 const container=el('span',undefined,'materialIcons');container.setAttribute('aria-hidden','true');
 for(const name of names){
  const url=typeof DijiangMaterials!=='undefined'&&DijiangMaterials[name];if(!url)continue;
  const img=el('img');img.alt='';img.title=name;img.width=36;img.height=36;img.loading='lazy';img.decoding='async';img.src=url;img.onerror=()=>img.remove();container.append(img);
 }
 return container;
}
function growthMaterialNames(r,k){return growthNames(r,k).split('・')}
function refreshMaterialPreview(id,names){const host=$(id);if(host)host.replaceChildren(materialIcons(names))}
function materialSelect(label,id,input,names=[]){
 const wrap=el('span',undefined,'materialSelect');const icons=el('span',undefined,'materialPreview');icons.id=id;icons.append(materialIcons(names));wrap.append(icons,input);label.append(wrap);
}
function resultMaterials(r){
 if(isManufacturing(r))return r.recipe?.name?[r.recipe.name]:[];
 if(r.id!=='growth')return [];
 return (mixEnabled(r)?MIX_TYPES.filter(k=>r.mix?.[k]>0):[r.key]).flatMap(k=>growthMaterialNames(r,k));
}
function portrait(op){
 const wrap=el('span',undefined,'portrait');wrap.dataset.rarity=op.rarity;
 const fallback=el('span',op.name.slice(0,2),'portraitFallback');wrap.append(fallback);
 const url=typeof DijiangPortraits!=='undefined'&&DijiangPortraits[op.id];
 if(typeof url==='string'&&url){let img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.onload=()=>{fallback.hidden=true};img.onerror=()=>{fallback.hidden=false;img.remove()};img.src=url;wrap.append(img)}
 return wrap;
}
function renderSkill(target,op,stage){
 target.replaceChildren();target.title=skillLine(op,stage);
 if(!op.skills.length){target.append(el('div','配属スキルなし','skillLocked'));return}
 for(let [k,p1,v1,p2,v2] of op.skills){
  const v=stage>=p2?v2:stage>=p1?v1:0;
  const label=SHORT_LABEL[k]||LABEL[k];
  target.append(el('div',label+' '+(v?(k.startsWith('clue')&&k!=='clue'?'上昇':(k.startsWith('loss')?'−':'+')+v+'%'):'未解放'),v?'':'skillLocked'))
 }
}
function buildRoster(){
 const grid=$('roster');grid.innerHTML='';
 for(let op of allOperators()){
  const stage=state.selected[op.id]??state.defaultStage,owned=Object.prototype.hasOwnProperty.call(state.selected,op.id);
  const row=el('div',undefined,'op'+(owned?' on':''));row.dataset.name=op.name+' '+op.id;row.dataset.rarity=op.rarity;row.dataset.id=op.id;
  const content=el('div',undefined,'opContent'),top=el('div',undefined,'opTop'),box=el('input');
  box.type='checkbox';box.checked=owned;box.id='op-'+op.id.replaceAll(' ','_');box.setAttribute('aria-label',op.name+'を所持');
  const lbl=el('label',op.name);lbl.htmlFor=box.id;top.append(lbl,box);
  let text=el('div',undefined,'skill');renderSkill(text,op,stage);
  let sel=el('select');sel.setAttribute('aria-label',op.name+'の昇進段階');promotion.forEach((s,i)=>sel.append(new Option(s,i)));sel.value=stage;sel.disabled=!owned;
  let meta=el('div',undefined,'opMeta');meta.append(el('span','★'+op.rarity,'rarity'),sel);if(op.custom)meta.append(el('span','カスタム','customBadge'));
  box.onchange=()=>{
   clearRosterUndo();state.rosterAssumed=false;
   if(box.checked){state.selected[op.id]=state.defaultStage;sel.value=state.defaultStage;}else{delete state.selected[op.id];sel.value=state.defaultStage;}
   renderSkill(text,op,Number(sel.value));sel.disabled=!box.checked;row.classList.toggle('on',box.checked);
   save();updateCount();filter();
   if(row.hidden)$('ownedOnly').focus();
  };
  sel.onchange=()=>{clearRosterUndo();state.rosterAssumed=false;state.selected[op.id]=Number(sel.value);renderSkill(text,op,Number(sel.value));save()};
  const pic=portrait(op);pic.onclick=()=>{box.click()};pic.style.cursor='pointer';
  content.append(top,meta,text);row.append(pic,content);grid.append(row);
 }
 filter();updateCount();
}
function activeOperators(){return rosterSource==='all'?DEPLOYABLE_ROSTER.map(o=>({...o,stage:4})):allOperators().filter(o=>Object.hasOwn(state.selected,o.id)).map(o=>({...o,stage:state.selected[o.id]}));}
function refreshSource(){
 const owned=Object.keys(state.selected).length;
 $('ownedSummary').textContent=owned+'人';$('ownedLabel').textContent=state.rosterAssumed?'全員（初期値）':'自分の手持ち';
 $('sourceOwned').setAttribute('aria-pressed',String(rosterSource==='owned'));
 $('sourceAll').setAttribute('aria-pressed',String(rosterSource==='all'));
 $('sourceHelp').textContent=rosterSource==='all'?'配置可能な全標準キャラを昇進Ⅳと仮定。手持ちの登録は変更しません。':owned?(state.rosterAssumed?'初期設定：配置可能な全キャラ・昇進Ⅳ。未所持や昇進が異なるキャラだけ編集してください。':'登録済みの手持ちを使用します。'):'所持キャラを登録するか、全キャラで試してください。';
}
function switchSource(mode){
 if(rosterSource===mode)return;
 rosterSource=mode;if(mode==='all')$('rosterPanel').open=false;
 if(worker||lastResult)markStale();
 const wasRunning=Boolean(worker);if(worker)finish();
 refreshRun();if(wasRunning)$('status').textContent='条件変更のため中止しました。再計算してください。';
}
$('sourceOwned').onclick=()=>{switchSource('owned');if(!Object.keys(state.selected).length)$('rosterPanel').open=true};
$('sourceAll').onclick=()=>switchSource('all');
$('closeRoster').onclick=()=>{$('rosterPanel').open=false;$('rosterPanel').querySelector('summary').focus();};
function refreshRun(){
 refreshSource();
 const n=activeOperators().length, enabled=state.rooms.filter(r=>r.slots>0),rooms=enabled.length,min=rooms*2,max=enabled.reduce((sum,r)=>sum+r.slots*2,0);
 $('runCount').textContent=(rosterSource==='all'?'全員（仮定） ':'手持ち ')+n+'人 / '+rooms+'船室 / '+loginLabel(state.practical.login);
 $('rosterRequirement').textContent=n>0&&n<min?'全船室の自動交替には最低'+min+'人（全枠'+max+'人）':'';
 $('rosterRequirement').classList.toggle('warning',n<min);
 $('applyBulk').disabled=!Object.keys(state.selected).length;
 if(worker)return;
 const mixProblem=mixValidation();
 $('run').disabled=!n||rooms<2||Boolean(mixProblem);
 $('status').textContent=mixProblem?'培養室の混合培養設定を確認してください':!n?'':rooms<2?'生産船室を1つ以上使用してください':stale?'条件が変更されました。再計算してください':n<min?'全船室の自動交替にはあと'+(min-n)+'人必要（部分編成は計算可）':'';
}
function updateCount(){$('count').textContent=Object.keys(state.selected).length+' / '+allOperators().length;refreshRun()}
function filter(){
 const q=$('search').value.trim().toLowerCase(), rarity=$('rarityFilter').value, only=$('ownedOnly').checked;let n=0;
 for(let x of $('roster').children){x.hidden=!x.dataset.name.toLowerCase().includes(q)||(rarity!=='all'&&x.dataset.rarity!==rarity)||(only&&!Object.hasOwn(state.selected,x.dataset.id));if(!x.hidden)n++}
 $('filterCount').textContent=n+' / '+allOperators().length+'人を表示';
 $('filterEmpty').hidden=n!==0;$('resetFilters').hidden=!q&&rarity==='all'&&!only;
}
function resetFilters(){$('search').value='';$('rarityFilter').value='all';$('ownedOnly').checked=false;filter()}
$('search').oninput=filter;$('rarityFilter').onchange=filter;$('ownedOnly').onchange=filter;
$('resetFilters').onclick=resetFilters;$('emptyReset').onclick=resetFilters;
$('showSkills').onchange=()=>{$('roster').classList.toggle('showSkills',$('showSkills').checked)};
let rosterUndo=null;
function clearRosterUndo(){rosterUndo=null;$('undoRoster').hidden=true;$('rosterStatus').textContent='';}
function replaceRoster(next,message){
 const keys=Object.keys(state.selected);
 if(keys.length===Object.keys(next).length&&keys.every(k=>state.selected[k]===next[k])){$('rosterStatus').textContent='変更はありません。';return;}
 rosterUndo={selected:{...state.selected},assumed:state.rosterAssumed};state.selected=next;state.rosterAssumed=false;
 $('undoRoster').hidden=false;$('rosterStatus').textContent=message+' 元に戻すことができます。';
 save();buildRoster();
}
function selectOperators(ops){return Object.fromEntries(ops.map(x=>[x.id,state.selected[x.id]??state.defaultStage]));}
$('all').onclick=()=>replaceRoster(selectOperators(allOperators()),'全員を選択しました。');
$('clear').onclick=()=>replaceRoster({},'すべての所持登録を解除しました。');
$('lower').onclick=()=>replaceRoster(selectOperators(allOperators().filter(x=>x.rarity<=5)),'★4・5のみ選択しました。');
$('defaultStage').value=state.defaultStage;
$('defaultStage').onchange=()=>{state.defaultStage=Number($('defaultStage').value);save(false);buildRoster();};
$('applyBulk').onclick=()=>replaceRoster(Object.fromEntries(Object.keys(state.selected).map(k=>[k,Number($('bulk').value)])),'所持キャラの昇進を一括変更しました。');
$('undoRoster').onclick=()=>{
 if(!rosterUndo)return;
 state.selected=rosterUndo.selected;state.rosterAssumed=rosterUndo.assumed;clearRosterUndo();$('rosterStatus').textContent='直前の一括操作を元に戻しました。';
 save();buildRoster();$('all').focus();
};
function formatDuration(seconds){
 const rounded=Math.round(seconds),h=Math.floor(rounded/3600),m=Math.floor(rounded%3600/60),sec=rounded%60;
 return (h?h+'時間':'')+(m?m+'分':'')+(sec?sec+'秒':'')||'0秒';
}
function loginLabel(login){return login===1?'1日1回':login===2?'1日2回':'随時回収'}
function updateLoginUI(){
 for(const n of [0,1,2])$('login'+n).checked=state.practical.login===n;
 $('originLabel').textContent=(state.practical.login===0?'シフト基準時刻':'回収・シフト基準時刻')+'（日本時間）';
 $('loginHelp').textContent=state.practical.login===1?'毎日 '+fmtH(state.origin)+'（ゲーム内 '+fmtH(state.origin-1)+'）に回収':state.practical.login===2?fmtH(state.origin)+'・'+fmtH(state.origin+12)+' に回収（日本時間）':'随時回収。指定時刻はシフト表の基準です。';
}
function updateRecipeUI(r){
 const select=$('recipe-'+r.id),note=$('recipeNote-'+r.id);if(!select)return;
 setRecipe(r,r.recipe?.name);
 select.replaceChildren();for(const x of recipesAvailable(r))select.append(new Option(x.name,x.name));
 select.value=r.recipe.name;select.disabled=r.slots===0;
 refreshMaterialPreview('recipeMaterial-'+r.id,[r.recipe.name]);
 const capacity=CAPACITY[r.slots];note.textContent=r.slots===0?'使用しない設定です。':'基礎時間 '+formatDuration(r.recipe.seconds)+'／1個・容量消費 '+r.recipe.load+'／保管容量 '+capacity+'（最大'+Math.floor(capacity/r.recipe.load)+'個相当）';
}
function buildFacilities(){
 $('facilities').innerHTML='';
 for(let r of state.rooms){
  let wrapper=el('details',undefined,'facility');wrapper.id='facility-'+r.id;
  const summary=el('summary',undefined,'facilitySummary');summary.id='facility-summary-'+r.id;wrapper.append(summary);
  const card=el('div',undefined,'facilityEditor');wrapper.append(card);
  let slot=el('select');slot.id='roomSlots-'+r.id;let opts=r.id==='control'?[1,2,3]:[0,1,2,3];
  opts.forEach(x=>slot.append(new Option(x===0?'使用しない':r.id==='control'&&x===3?'Lv3以上（3人 / 各班）':'Lv'+x+'（'+x+'人 / 各班）',x)));
  slot.value=r.slots;let label=el('label','船室Lv・配属枠');label.append(slot);card.append(label);
  let dependent=[],productChoices=[];
  const syncRoom=()=>{wrapper.classList.toggle('disabled',r.slots===0);for(const input of dependent)input.disabled=r.slots===0;for(const [k,b] of productChoices)b.setAttribute('aria-pressed',String(r.key===k));if(isManufacturing(r))updateRecipeUI(r);if(r.id==='growth')updateMixUI(r)};
  slot.onchange=()=>{r.slots=Number(slot.value);syncRoom();save()};
  if(isManufacturing(r)||r.id==='growth'){
   let sel=el('select');sel.id=r.id==='growth'?'growthProduct':r.id+'Product';dependent.push(sel);
   const options=r.id==='growth'?[...MIX_TYPES,'mix']:['exp','weapon'];options.forEach(k=>sel.append(new Option(LABEL[k],k)));sel.value=r.key;
   const group=el('fieldset',undefined,'materialChoices');group.append(el('legend','生産対象の種類'));
   const grid=el('div',undefined,'materialChoiceGrid');sel.hidden=true;group.append(sel);
   for(const k of options){
    const b=el('button',undefined,'materialChoice');b.type='button';b.setAttribute('aria-pressed',String(r.key===k));b.append(materialIcons(CATEGORY_MATERIALS[k]),el('span',LABEL[k]));dependent.push(b);productChoices.push([k,b]);
    b.onclick=()=>{sel.value=k;sel.onchange()};grid.append(b);
   }
   group.append(grid);card.append(group);
   if(isManufacturing(r)){
    const recipe=el('select');recipe.id='recipe-'+r.id;const recipeLabel=el('label','生産するアイテム');materialSelect(recipeLabel,'recipeMaterial-'+r.id,recipe,[r.recipe?.name]);card.append(recipeLabel);
    const note=el('p',undefined,'facilityNote');note.id='recipeNote-'+r.id;recipe.setAttribute('aria-describedby',note.id);card.append(note);
    recipe.onchange=()=>{setRecipe(r,recipe.value);updateRecipeUI(r);save()};
   }
   if(r.id==='growth'){
    const prefer=el('button','現在の培養素材を優先');prefer.type='button';prefer.onclick=()=>applyGoal('growth');dependent.push(prefer);card.append(prefer);
    const single=el('div',undefined,'singleGrowthFields');single.id='singleGrowthFields';
    const slots=el('select');slots.id='growthSlots';slots.onchange=()=>{r.growthSlots=Number(slots.value);save()};
    const count=el('label','開放済みの培養枠数');count.append(slots);single.append(count);
    card.append(single);
    const panel=el('div',undefined,'mixFields');panel.id='mixFields';
    panel.append(el('strong','素材ごとの培養枠数'),el('p','配属人数ではなく、開放済みの培養枠を入力してください。使わない素材は0にします。','tiny muted'));
    const inputs=el('div',undefined,'mixInputs');
    for(const k of MIX_TYPES){
     const label=el('label',undefined),input=el('input');const caption=el('span',undefined,'mixMaterialLabel');caption.append(materialIcons(CATEGORY_MATERIALS[k]),el('span',LABEL[k]));label.append(caption);input.id='mix-'+k;input.type='number';input.min=0;input.max=9;input.step=1;input.inputMode='numeric';input.value=r.mix[k]??'';
     input.setAttribute('aria-describedby','mixStatus');
     input.oninput=()=>{r.mix[k]=input.value===''?'':Number(input.value);updateMixUI(r);save()};
     label.append(input);inputs.append(label);
    }
    const status=el('p',undefined,'tiny muted mixStatus');status.id='mixStatus';status.setAttribute('role','status');
    panel.append(inputs,status,el('p','A・B班で培養する素材・枠数は共通です。','tiny muted'));card.append(panel);
    const timeFields=el('div',undefined,'growthTimes');
    timeFields.append(el('p','培養する素材を選択します。括弧内は配属スキル適用前の基礎時間です。船室Lvを下げたとき、選べなくなる素材はそのLvで基礎時間の最も長い素材へ変更します。','facilityNote'));
    for(const k of MIX_TYPES){
     const field=el('label',LABEL[k]+'の培養素材・基礎時間');field.id='growthTimeField-'+k;
     const time=el('select');time.id='growthSeconds-'+k;
     for(const seconds of availableGrowthTimes(r))time.append(new Option(GROWTH_NAMES[k][GROWTH_TIMES.indexOf(seconds)]+'（'+formatDuration(seconds)+'）',seconds));
     time.value=r.growthSeconds[k];time.onchange=()=>{if(availableGrowthTimes(r).includes(Number(time.value)))r.growthSeconds[k]=Number(time.value);updateMixUI(r);save()};materialSelect(field,'growthMaterial-'+k,time,growthMaterialNames(r,k));timeFields.append(field);
    }
    timeFields.append(el('p','1枠の収穫量：鉱物・菌類1個／晶植3個。','facilityNote'));card.append(timeFields);
   }
   sel.onchange=()=>{r.key=sel.value;state.goalMode='custom';if(isManufacturing(r))setRecipe(r);syncRoom();save()};
  }else card.append(el('div',r.id==='control'?'全員の体力回復':'手がかり収集','facilityNote'));
  if(r.id!=='control'){
   let w=el('select');w.id='weight-'+r.id;dependent.push(w);[[.25,'低'],[.5,'やや低'],[1,'標準'],[2,'高'],[4,'最優先']].forEach(([v,t])=>w.append(new Option(t,v)));w.value=r.weight;let wl=el('label','優先度');wl.append(w);card.append(wl);w.onchange=()=>{r.weight=Number(w.value);state.goalMode='custom';save()};
  }
  if(r.id==='reception'){
   const group=el('fieldset',undefined,'clueChoices');group.append(el('legend','優先して集めたい手がかり（任意・複数可）'));
   for(let n=1;n<=7;n++){
    const c=el('input');c.type='checkbox';c.id='clue-'+n;c.checked=state.practical.clues.includes(n);c.setAttribute('aria-label','手がかり'+n+'を優先');dependent.push(c);
    c.onchange=()=>{const set=new Set(state.practical.clues);c.checked?set.add(n):set.delete(n);state.practical.clues=[...set].sort((a,b)=>a-b);save()};
    const l=el('label');l.append(c,el('span',String(n)));group.append(l);
   }
   card.append(group,el('p','未選択なら手がかり全般を集めます。選択した番号は配属候補に反映しますが、出現は確率に左右されます。','facilityNote'));
  }
  $('facilities').append(wrapper);syncRoom();
 }
}
// Presets apply the selected production targets, not merely hidden weights.
const goals=[['balance','バランス',[]],['exp','キャラ経験値',CATEGORY_MATERIALS.exp],['weapon','武器経験値',CATEGORY_MATERIALS.weapon],['fungus','菌類',CATEGORY_MATERIALS.fungus],['plant','晶植',CATEGORY_MATERIALS.plant],['mineral','鉱物',CATEGORY_MATERIALS.mineral]];
function facilitySummary(r){
 const summary=$('facility-summary-'+r.id);if(!summary)return;
 const label=el('span',undefined,'facilitySummaryLabel');
 label.append(el('strong',r.label),el('small',r.slots?'Lv'+r.slots+(r.id==='control'&&r.slots===3?'以上（3人枠）':''):'使用しない'));
 const names=r.slots?resultMaterials(r):[];
 const product=el('span',undefined,'facilityProduct');
 product.append(materialIcons(names),el('span',r.slots?(r.id==='control'?'体力回復':productionLabel(r)):'停止中'));
 summary.replaceChildren(label,product,el('span','変更 ›','facilityEdit'));
}
function refreshFacilitySummaries(){
 for(const r of state.rooms)facilitySummary(r);
 const active=state.rooms.filter(r=>r.slots>0),labels=active.filter(r=>r.id!=='control'&&r.id!=='reception').map(r=>isManufacturing(r)?(r.key==='exp'?'キャラ経験':'武器経験'):LABEL[r.key]);
 $('facilityQuick').textContent=active.length+'船室 / '+labels.join('・');
}
function refreshGoalButtons(){
 if(state.goalMode==='custom')$('goalPresetStatus').textContent='個別に設定した生産目標を使用します。';
 else if(state.goalMode==='reception')$('goalPresetStatus').textContent='保存済みの応接室優先設定を使用しています。船室カードから変更できます。';
 for(const b of $('goalChoices').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.goal===state.goalMode));
}
if(![...goals.map(g=>g[0]),'growth','custom','reception'].includes(state.goalMode))state.goalMode=state.rooms.filter(r=>r.id!=='control').every(r=>r.weight===1)&&state.rooms.filter(isManufacturing).every(r=>r.key===(r.id==='mfg1'?'exp':'weapon'))?'balance':'custom';
for(const [key,label,names] of goals){
 const b=el('button',undefined,'goalChoice');b.type='button';b.dataset.goal=key;
 if(names.length)b.append(materialIcons(names));else b.append(el('span','＝','goalSymbol'));
 b.append(el('span',label));b.onclick=()=>applyGoal(key);$('goalChoices').append(b);
}
function applyGoal(mode){
 const mfg=state.rooms.filter(r=>isManufacturing(r)&&r.slots>0),g=state.rooms.find(r=>r.id==='growth'),rec=state.rooms.find(r=>r.id==='reception');
 const targets=mode==='exp'||mode==='weapon'?mfg:mode==='reception'?(rec.slots?[rec]:[]):MIX_TYPES.includes(mode)||mode==='growth'?(g.slots?[g]:[]):[];
 if(mode!=='balance'&&!targets.length){$('goalPresetStatus').textContent='対象船室が使用されていません。船室設定を確認してください。';return;}
 if(mode==='balance'){for(const r of mfg){const key=r.id==='mfg1'?'exp':'weapon';if(r.key!==key){r.key=key;setRecipe(r);}}}
 for(const r of targets){
  if(isManufacturing(r)&&r.key!==mode){r.key=mode;setRecipe(r);}
  if(r===g&&MIX_TYPES.includes(mode))r.key=mode;
 }
 for(const r of state.rooms.filter(r=>r.id!=='control'))r.weight=mode!=='balance'&&targets.includes(r)?4:1;
 state.goalMode=mode;
 buildFacilities();save();
 $('goalPresetStatus').textContent=mode==='balance'?'製造室1はキャラ経験値、2は武器経験値。全船室の優先度を標準に戻しました。':targets.map(r=>r.label).join('・')+'を優先します。素材は船室カードで変更できます。';
}
$('resetWeights').onclick=()=>{for(const r of state.rooms.filter(r=>r.id!=='control'))r.weight=1;state.goalMode='custom';buildFacilities();save();$('goalPresetStatus').textContent='素材はそのまま、全船室の優先度を標準に戻しました。';};
refreshGoalButtons();
for(let i=0;i<24;i++)$('origin').append(new Option(fmtH(i)+(i===1?' (サーバー00:00)':''),i));
for(let k of ['origin','buffer','depth']){$(k).value=state[k];$(k).onchange=()=>{state[k]=['origin','buffer'].includes(k)?Number($(k).value):$(k).value;if(k==='origin')updateLoginUI();save()}}
for(const n of [0,1,2])$('login'+n).onchange=()=>{if(!$('login'+n).checked)return;state.practical.login=n;updateLoginUI();save()};
updateLoginUI();
let worker=null,lastResult=null,lastParams=null,stale=false;
function setResultExports(disabled){
 for(const id of ['copyResult','saveResult']){const button=$(id);if(button)button.disabled=disabled;}
}
function markStale(){
 stale=true;
 const notice=$('staleNotice');if(notice)notice.hidden=false;
 setResultExports(true);
}
$('cancel').onclick=()=>{finish();$('status').textContent='計算を中止しました';};

$('run').onclick=()=>{
 let ops=activeOperators();
 if(!ops.length){$('status').textContent='1人以上の所持オペレーターを選択してください';return}
 if(mixValidation()){$('status').textContent='培養室の混合培養設定を確認してください';return;}
 let rooms=state.rooms.filter(r=>r.slots>0).map(r=>({...r,...(r.id==='growth'?{mix:{...r.mix},growthSeconds:{...r.growthSeconds}}:{}),...(isManufacturing(r)?{recipe:{...r.recipe}}:{})}));if(rooms.length<2){$('status').textContent='生産する船室を1つ以上選択してください';return}
 let params={operators:ops,rooms,buffer:state.buffer,split:'auto',practical:{...state.practical,clues:[...state.practical.clues]},origin:state.origin,starts:state.depth==='deep'?22:10,iterations:state.depth==='deep'?11000:5500};
 launchCalculation(params,{rosterSource,rosterAssumed:rosterSource==='owned'&&state.rosterAssumed===true});
};
$('runExample').onclick=()=>{
 if(worker)return;
 const rooms=specs.map(r=>({...r,...(r.id==='growth'?{mix:{...r.mix},growthSeconds:{...r.growthSeconds}}:{})}));
 for(const r of rooms)if(isManufacturing(r))setRecipe(r);
 const params={operators:DEPLOYABLE_ROSTER.map(o=>({...o,stage:4})),rooms,buffer:0,split:'auto',practical:{login:1,allowStop:true,clues:[]},origin:18,starts:10,iterations:5500};
 launchCalculation(params,{rosterSource:'example',rosterAssumed:true,example:true});
};
function launchCalculation(params,meta){
 if(worker)return;
 setResultExports(true);
 const requestParams={...params,...meta};$('run').disabled=true;$('runExample').disabled=true;if(meta.example){$('runExample').textContent='例を計算中…';$('runExample').setAttribute('aria-busy','true');}$('cancel').hidden=false;$('status').textContent='配属と勤務時間を探索中…';$('progress').hidden=false;$('progress').setAttribute('aria-valuenow','0');$('progress').querySelector('i').style.width='0%';
 const active=new Worker('worker.js');worker=active;
 active.onmessage=e=>{if(worker!==active)return;if(e.data.progress!==undefined){$('progress').querySelector('i').style.width=(e.data.progress*100)+'%';$('progress').setAttribute('aria-valuenow',Math.round(e.data.progress*100));return}if(e.data.error){finish();$('status').textContent='計算エラー: '+e.data.error;return}if(e.data.result){
  // Refuse an obsolete worker response containing an ineligible operator:
  // deleting only the name would leave inaccurate staffing/efficiency numbers.
  const result=e.data.result;
  const people=[...result.rooms.flatMap(r=>[...r.teamA,...r.teamB]),...result.unused];
  if(people.some(o=>!DijiangSolver.isAssignable(o)||(o.freeCandidates??[]).some(c=>!DijiangSolver.isAssignable(c)))){
   markStale();finish();$('status').textContent='配置できないキャラを含む結果を受け取ったため表示を中止しました。ページを再読み込みして再計算してください。';return;
  }
  lastParams=requestParams;lastResult=result;stale=false;render(lastResult,lastParams);finish();$('status').textContent='計算完了';
  $('resultTitle').focus({preventScroll:true});
  $('result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 }};
 active.onerror=()=>{if(worker!==active)return;finish();$('status').textContent='計算に失敗しました。再試行してください。'};
 active.postMessage(params);
};
function finish(){$('runExample').disabled=false;$('runExample').textContent='例を試す';$('runExample').removeAttribute('aria-busy');$('progress').hidden=true;$('cancel').hidden=true;if(worker){worker.terminate();worker=null}setResultExports(stale);refreshRun()}
function percent(x){return Math.round((x||0)*100)+'%'}
function amount(x){return Number.isFinite(x)?x.toLocaleString('ja-JP',{maximumFractionDigits:2}):'—'}
function amountWithUnit(x,r){return Number.isFinite(x)?amount(x)+(r.id==='reception'?'枚':'個'):'—'}
function cycleText(hours){return Number.isFinite(hours)&&hours>0?amount(hours)+'時間'+(hours>=24?'（約'+amount(hours/24)+'日）':''):''}
function stopHours(r,which){const n=r['stop'+which];return Number.isFinite(n)?Math.max(0,Math.min(n,which==='A'?r.t:24-r.t)):0}
function stopText(hours){return hours>0?formatDuration(hours*3600):'なし'}
function freeName(o){return o.freeSlot?'自由枠（1人必要・例：'+o.name+'）':o.name}
function freeCandidates(o){return (Array.isArray(o.freeCandidates)?o.freeCandidates:[]).filter(DijiangSolver.isAssignable).map(x=>typeof x==='string'?x:x?.name).filter(Boolean)}
function exportName(o){const c=freeCandidates(o);return freeName(o)+' '+promotion[o.stage]+(o.freeSlot&&c.length?'（未配置の代替候補：'+c.join('、')+'）':'')}
function receiveSummary(r,k,divisor=1){return (Array.isArray(r.weekly)?r.weekly:[]).map(x=>x.label+' '+amountWithUnit(Number.isFinite(x[k])?x[k]/divisor:NaN,r)).join(' / ')}
function makeWeekly(z,p){
 const products=z.rooms.flatMap(r=>(Array.isArray(r.weekly)?r.weekly:[]).map(x=>({r,...x})));
 if(!products.length)return null;
 const section=el('section',undefined,'weeklySection');section.append(el('h3','受取量の目安（長期平均）'),el('p','ログイン：'+loginLabel(p.practical?.login??0)+'。日平均は週平均÷7。実際の受取量は回収タイミングや端数により変動します。','fieldHelp'));
 const table=el('table',undefined,'weeklyTable'),head=el('thead'),tr=el('tr'),body=el('tbody');
 for(const text of ['船室・素材','日平均','週平均']){const th=el('th',text);th.scope='col';tr.append(th);}
 head.append(tr);table.append(head);
 for(const x of products){
  const row=el('tr'),label=el('th',undefined);label.scope='row';label.append(el('strong',x.label),el('small',x.r.label));
  const cycle=cycleText(x.cycleHours);if(x.r.id==='growth'){if(MIX_TYPES.includes(x.key))label.append(el('small',growthNames(x.r,x.key)));if(cycle)label.append(el('small','平均回収周期 '+cycle));}
  row.append(label,el('td',amountWithUnit(Number.isFinite(x.perWeek)?x.perWeek/7:NaN,x.r)),el('td',amountWithUnit(x.perWeek,x.r),'weeklyRecommended'));body.append(row);
 }
 table.append(body);section.append(table);
 return section;
}
function makeClueCoverage(r,p,shifts){
 if(r.id!=='reception'||!(p.practical?.clues?.length))return null;
 const section=el('div',undefined,'clueResult');section.append(el('h4','優先手がかりの対応'));
 const selected=p.practical.clues.map(x=>'手がかり'+x).join('、');
 section.append(el('p','指定：'+selected,'fieldHelp'));
 for(const {source:which,label} of shifts){
  const covered=r.clueCoverage?.[which];section.append(el('p',label+'班：'+(Array.isArray(covered)?covered.length?covered.map(x=>'手がかり'+x).join('、')+'の効果あり':'指定した番号の効果なし':'未集計'),'fieldHelp'));
 }
 section.append(el('p','出現は確率依存です。効果のある番号のみ表示し、各番号の獲得個数は保証しません。','fieldHelp'));
 return section;
}
const shiftTiming=DijiangShiftView.timing;
function makeTeam(room,shift){
 const {source:which,label,team,hours:h}=shift;
 const capacity=Number.isInteger(room.slots)?room.slots:Math.max(3,team.length);
 const free=team.filter(o=>o.freeSlot).length,div=el('div',undefined,'team shiftTeam');
 const head=el('h4',undefined,'shiftTeamHead');head.append(el('span',label+'班','shiftLetter '+label.toLowerCase()));div.append(head);
 const slots=el('div',undefined,'shiftSlots');
 for(let i=0;i<capacity;i++){
  const o=team[i],slot=el('div',undefined,'shiftSlot '+(!o?'slotEmpty':o.freeSlot?'slotFree':'slotAssigned'));
  if(!o){
   slot.append(el('span','—','slotPlaceholder'),el('strong',team.length?'空席':'未配置'),el('span',team.length?'配置不要':'自動交替不可','slotStatus'));
  }else{
   slot.append(portrait(o),el('span',o.freeSlot?'自由枠・1人必要':'','slotStatus'),el('strong',(o.freeSlot?'例：':'')+o.name,'slotName'),el('span',promotion[o.stage],'personStage'));
  }
  slots.append(slot);
 }
 div.append(slots);
 const meta=el('div',undefined,'shiftTeamMeta');meta.append(el('span',h+'時間','shiftHours'),el('span',team.length+' / '+capacity+'人'+(free?'（自由枠 '+free+'人）':''),'shiftStaffCount'));div.append(meta);
 for(const o of team.filter(o=>o.freeSlot)){
  const candidates=freeCandidates(o);
  if(candidates.length){
   const choices=el('details',undefined,'freeCandidates');
   choices.append(el('summary',o.name+'の代替候補 '+candidates.length+'人'),el('p',candidates.join('、')));
   div.append(choices);
  }
 }
 if(team.length){const stop=stopHours(room,which);if(stop)div.append(el('p','体力による停止：'+stopText(stop),'stopNote'));}
 return div;
}
function makeMixResults(r,shifts){
 const section=el('section',undefined,'mixResult');
 section.append(el('h4','素材別の培養効率'));
 const table=el('table'),head=el('thead'),header=el('tr'),body=el('tbody');
 table.setAttribute('aria-label','素材ごとの培養枠数と相対効率');
 for(const text of ['素材','枠数','A班','B班','日平均']){const th=el('th',text);th.scope='col';header.append(th)}
 head.append(header);
 for(const k of MIX_TYPES.filter(k=>r.mix[k]>0)){
  const row=el('tr'),th=el('th',LABEL[k]);th.scope='row';
  row.append(th,el('td',String(r.mix[k])),el('td',percent(shifts[0].v.typeSpeeds?.[k])),el('td',percent(shifts[1].v.typeSpeeds?.[k])),el('td',percent(r.typeAverages?.[k])));
  body.append(row);
 }
 table.append(head,body);section.append(table,el('p','枠数による加重平均：'+percent(r.average)+'（体力停止を含む24時間平均速度。収穫後の回収待ちは受取量の目安に反映）','tiny muted'));
 return section;
}
function makeShiftBar(shifts){
 const section=el('div',undefined,'shiftBar');
 const markers=DijiangShiftView.boundaryMarkers(shifts);
 const lane=el('div',undefined,'shiftBoundaryLane'+(markers.some(m=>m.secondRow)?' staggered':''));lane.setAttribute('aria-hidden','true');
 lane.setAttribute('data-gap',String(markers[1].hour-markers[0].hour));lane.setAttribute('data-inner',String(markers.every(m=>m.anchor==='center')));
 for(const m of markers){
  const marker=el('div',undefined,'shiftBoundary '+m.anchor+(m.secondRow?' secondRow':''));
  marker.style.left=(100*m.hour/24)+'%';marker.append(el('span',m.text,'shiftBoundaryTime'));lane.append(marker);
 }
 const track=el('div',undefined,'shiftTrack');track.setAttribute('role','img');
 track.setAttribute('aria-label',shifts.map(s=>s.label+'班 '+shiftTiming(s.gameStart,s.hours)+' '+s.hours+'時間').join('、'));
 for(const seg of DijiangShiftView.segments(shifts)){
  const b=el('span',seg.end-seg.start>=3?seg.label:'','shiftSegment '+seg.label.toLowerCase());b.style.flexBasis=((seg.end-seg.start)/24*100)+'%';b.setAttribute('aria-hidden','true');track.append(b);
 }
 const scale=el('div',undefined,'shiftScale');scale.setAttribute('aria-hidden','true');
 for(const h of [0,6,12,18,24]){const tick=el('span',String(h).padStart(2,'0')+':00');tick.style.left=(100*h/24)+'%';scale.append(tick);}
 section.append(scale,track,lane);
 return section;
}
function render(z,p){
 let host=$('result');host.innerHTML='';host.hidden=false;
 let title=el('div',undefined,'heading'),left=el('div');let h=el('h2',p.example?'使用例：おすすめシフト':'おすすめシフト');h.id='resultTitle';h.tabIndex=-1;
 left.append(h);title.append(left);
 let controls=el('div',undefined,'resultTools'),copy=el('button','編成をコピー'),csv=el('button','CSVを保存');
 copy.id='copyResult';csv.id='saveResult';copy.disabled=csv.disabled=stale;
 copy.onclick=async()=>{if(stale||worker)return;let t=copyShiftText(z,p);try{await navigator.clipboard.writeText(t);copy.textContent='コピー済み'}catch{if(stale||worker)return;let a=el('textarea');a.value=t;host.append(a);a.select();if(document.execCommand('copy'))copy.textContent='コピー済み';else copy.textContent='コピーできませんでした';a.remove()}};
 csv.onclick=()=>{if(!stale&&!worker)download(z,p)};controls.append(copy,csv);
 const valid=z.score>-1e8&&z.rooms?.length;
 const edit=el('a','条件を変更 ↑','editConditions');edit.href='#queryTitle';title.append(edit);host.append(title);
 const staleNotice=el('p','入力条件が変更されています。最新の設定で再計算してください。','warning');staleNotice.id='staleNotice';staleNotice.hidden=!stale;host.append(staleNotice);
 if(!valid){host.append(el('p','条件を満たす配置を発見できませんでした。所持オペレーターの人数、使用する船室や安全余裕を見直してください。','warning'));return}
 const incomplete=z.rooms.some(r=>!r.teamA.length||!r.teamB.length);
 if(incomplete)host.append(el('p','一部の班が無人です。自動交替は成立しません。船室の使用有無や所持人数を見直してください。','warning'));
 const roomsGrid=el('div',undefined,'roomsGrid shiftBoard');
 // Order only the visible result cards; keep the solver, saved settings and exports in their original order.
 const resultOrder=new Map(['control','reception','mfg1','mfg2','growth'].map((id,i)=>[id,i]));
 const displayedRooms=z.rooms.slice().sort((a,b)=>(resultOrder.get(a.id)??resultOrder.size)-(resultOrder.get(b.id)??resultOrder.size));
 for(const r of displayedRooms){
  const room=el('article',undefined,'room');room.id='room-'+r.id;
  const head=el('div',undefined,'roomHead'),roomLabel=el('div');
  roomLabel.append(el('h3',r.label));if(r.id!=='control'){
   const materialLine=el('div',undefined,'resultMaterialLine');const items=resultMaterials(r);
   if(items.length)materialLine.append(materialIcons(items));
   materialLine.append(el('p',productionLabel(r)));roomLabel.append(materialLine);if(r.id==='growth'&&items.length)roomLabel.append(el('p',items.join('・'),'selectedMaterialNote'));
  }
  const metrics=el('div',undefined,'roomMetrics');if(!stopHours(r,'A')&&!stopHours(r,'B')&&r.teamA.length&&r.teamB.length)metrics.append(el('span','体力停止なし','roomStatus'));
  if(r.weekly?.length===1&&Number.isFinite(r.weekly[0].perWeek))metrics.append(el('span','日平均 '+amountWithUnit(r.weekly[0].perWeek/7,r)+'（試算）','roomDaily'));
  head.append(roomLabel,metrics);room.append(head);
  const shifts=DijiangShiftView.shifts(r,Number(p.origin)),teams=el('div',undefined,'teams');
  teams.append(...shifts.map(shift=>makeTeam(r,shift)));room.append(makeShiftBar(shifts),teams);
  if(mixEnabled(r)){const d=el('details',undefined,'shiftDetails roomDetails');d.append(el('summary','素材別の培養効率'),makeMixResults(r,shifts));room.append(d)}
  const clues=makeClueCoverage(r,p,shifts);if(clues){const d=el('details',undefined,'shiftDetails roomDetails');d.append(el('summary','優先手がかりの対応'),clues);room.append(d)}
  if(!r.teamA.length||!r.teamB.length)room.append(el('p','自動交替不可：片方の班が未配置','warning'));
  roomsGrid.append(room);
 }
 host.append(roomsGrid);
 if(z.unused.length){const u=el('details',undefined,'shiftDetails unusedDetails');u.append(el('summary','未配置・予備 '+z.unused.length+'人'),el('p',z.unused.map(o=>o.name).join('、'),'muted'));host.append(u);}
 const weekly=makeWeekly(z,p);if(weekly){const d=el('details',undefined,'weeklyDisclosure');d.append(el('summary','日・週平均の受取量（試算）'),weekly);host.append(d);}
 const exportDetails=el('details',undefined,'exportDisclosure');exportDetails.append(el('summary','編成コピー・CSV保存'),controls);host.append(exportDetails);
 host.append(el('p','回収量・停止時間は計算上の目安です（実機未照合）。','resultNote tiny muted'));
}
function copyShiftText(z,p){
 const lines=['帝江号 推奨シフト'];
 for(const r of z.rooms){
  lines.push(r.label+(r.id==='control'?'':' / '+productionLabel(r)));
  for(const sh of DijiangShiftView.shifts(r,p.origin)){
   const {label,team,hours:h,gameStart}=sh;
   lines.push(label+'班 '+h+'時間 '+shiftTiming(gameStart,h)+'：'+(team.length?team.map(freeName).join('、'):'未配置（自動交替不可）')+' / '+team.length+'人配置・空席'+Math.max(0,r.slots-team.length)+'枠');
  }
 }
 return lines.join('\n');
}
function toRows(z,p){
 const mixed=z.rooms.some(mixEnabled);
 let header=['船室','生産対象','班','開始(JST)','終了(JST)','時間','オペレーター','効率','勤務後体力','日平均効率'];
 if(mixed)header.push('素材別培養枠数','素材別班効率（相対）','素材別日平均（相対）');
 header.push('回収頻度','体力停止（分）','船室の推奨日平均受取量','船室の推奨週平均受取量','培養素材の平均回収周期','優先手がかりの効果','配置人数','空席数','開始(UTC+8)','終了(UTC+8)');
 let rows=[header];
 for(const r of z.rooms){
  for(const sh of DijiangShiftView.shifts(r,p.origin)){
   const {source:which,label,team,v,start,hours:h,gameStart}=sh,drain=r['drain'+which];
   const row=[r.label,productionLabel(r),label,fmtH(start),fmtH(start+h),h,team.map(exportName).join(' / '),r.id==='control'?100+v.r:percent(v.speed),percent(1-drain),r.id==='control'?'':percent(r.average)];
   if(mixed){
    const cats=MIX_TYPES.filter(k=>mixEnabled(r)&&r.mix[k]>0);
    row.push(mixEnabled(r)?mixSummary(r):'',cats.map(k=>LABEL[k]+' '+percent(v.typeSpeeds?.[k])).join(' / '),cats.map(k=>LABEL[k]+' '+percent(r.typeAverages?.[k])).join(' / '));
   }
   const hours=stopHours(r,which);row.push(loginLabel(p.practical?.login??0),Math.round(hours*60*100)/100,receiveSummary(r,'perWeek',7),receiveSummary(r,'perWeek'),r.id==='growth'?(r.weekly??[]).filter(x=>cycleText(x.cycleHours)).map(x=>x.label+'（'+growthNames(r,x.key)+'） '+cycleText(x.cycleHours)).join(' / '):'',(r.clueCoverage?.[which]??[]).join('、'),team.length,Math.max(0,r.slots-team.length),fmtH(gameStart),fmtH(gameStart+h));
   rows.push(row);
  }
 }
 return rows;
}
function download(z,p){let csv='\ufeff'+toRows(z,p).map(row=>row.map(x=>'"'+String(x??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(',')).join('\r\n');let u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=u;a.download='帝江号_シフト編成.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
// Custom operator editor. Edits are staged until the user saves.
let customEditing=null,customSkillRows=[],customDeletePending=false;
function renderCustomList(){
 $('customCount').textContent='（'+state.customOperators.length+'人）';
 const list=$('customList');list.replaceChildren();
 for(const op of state.customOperators){
  const row=el('div'),label=el('span',op.name+' ★'+op.rarity+' / '+op.skills.length+'効果'),edit=el('button','編集');
  edit.type='button';edit.setAttribute('aria-label',op.name+'を編集');edit.onclick=()=>openCustom(op);row.append(label,edit);list.append(row);
 }
 $('customNew').disabled=state.customOperators.length>=100;
}
function customError(message=''){
 const e=$('customError');e.textContent=message;e.hidden=!message;
}
function readCustomRows(){
 return customSkillRows.map(({effect,firstStage,firstValue,nextStage,nextValue})=>{
  const p2=Number(nextStage.value),v1=firstValue.value===''?NaN:Number(firstValue.value);
  return [effect.value,Number(firstStage.value),v1,p2,p2===5?v1:nextValue.value===''?NaN:Number(nextValue.value)];
 });
}
function skillSelect(id,opts,value){
 const x=el('select');x.id=id;
 for(const [v,t] of opts)x.append(new Option(t,v));
 x.value=value;return x;
}
function renderCustomSkills(skills){
 const host=$('customSkills');host.replaceChildren();customSkillRows=[];
 skills.forEach(([key,p1,v1,p2,v2],i)=>{
  const row=el('div',undefined,'customSkillRow');
  const effect=skillSelect('custom-effect-'+i,[['','効果を選択'],...DijiangCustom.SKILL_KEYS.map(k=>[k,LABEL[k]])],key);
  const firstStage=skillSelect('custom-first-stage-'+i,promotion.map((x,j)=>[j,x]),p1);
  const nextStage=skillSelect('custom-next-stage-'+i,[[5,'なし'],...promotion.map((x,j)=>[j,x])],p2);
  const number=(id,value)=>{const x=el('input');x.id=id;x.type='number';x.min='0.1';x.step='any';x.max='100';x.inputMode='decimal';x.value=Number.isFinite(value)?String(value):'';return x;};
  const firstValue=number('custom-first-value-'+i,v1),nextValue=number('custom-next-value-'+i,p2===5?NaN:v2);
  const field=(label,control,cls)=>{const x=el('label',label,cls);x.append(control);return x;};
  const sync=()=>{nextValue.disabled=Number(nextStage.value)===5;const max=effect.value.startsWith('loss')?'33':'100';firstValue.max=max;nextValue.max=max;};
  nextStage.onchange=sync;effect.onchange=sync;sync();
  const remove=el('button','この効果を削除');remove.type='button';remove.onclick=()=>{const saved=readCustomRows();saved.splice(i,1);renderCustomSkills(saved);};
  row.append(field('配属スキルの効果',effect,'customEffect'),field('解放段階',firstStage),field('解放時の効果量（%）',firstValue),field('強化段階',nextStage),field('強化後の効果量（%）',nextValue),remove);
  host.append(row);customSkillRows.push({effect,firstStage,firstValue,nextStage,nextValue});
 });
 $('customAddSkill').disabled=skills.length>=DijiangCustom.SKILL_KEYS.length;
}
function openCustom(op=null){
 customEditing=op?.id??null;customDeletePending=false;
 $('customPanel').open=true;$('customEditor').hidden=false;$('customName').value=op?.name??'';$('customRarity').value=op?.rarity??6;
 $('customEditorTitle').textContent=op?'カスタムキャラクターを編集':'カスタムキャラクターを登録';
 $('customSave').textContent=op?'変更を保存':'登録して計算対象にする';
 $('customDelete').hidden=!op;$('customDelete').textContent='削除';customError();
 renderCustomSkills(op?op.skills:[['',1,NaN,5,NaN]]);
 $('customName').focus();
}
function closeCustom(){
 customEditing=null;customDeletePending=false;$('customEditor').hidden=true;customError();
}
function commitCustom(message){
 state.rosterAssumed=false;clearRosterUndo();closeCustom();renderCustomList();save();resetFilters();buildRoster();$('customStatus').textContent=message;
}
$('customNew').onclick=()=>openCustom();
$('customCancel').onclick=()=>{closeCustom();$('customNew').focus();};
$('customAddSkill').onclick=()=>renderCustomSkills([...readCustomRows(),['',1,NaN,5,NaN]]);
$('customSave').onclick=()=>{
 try{
  if(!customEditing&&state.customOperators.length>=100)throw Error('登録上限は100人です。');
  const id=customEditing||'custom-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
  const raw={id,name:$('customName').value,rarity:Number($('customRarity').value),skills:readCustomRows()};
  if(!DijiangSolver.isAssignable(raw))throw Error('管理人はシフトに配置できないため登録できません。');
  const op=DijiangCustom.validate(raw,allOperators());
  if(customEditing)state.customOperators=state.customOperators.map(x=>x.id===id?op:x);
  else {state.customOperators.push(op);state.selected[id]=state.defaultStage;}
  commitCustom(op.name+'を'+(customEditing?'更新':'登録')+'しました。');
 }catch(err){customError(err.message);}
};
$('customDelete').onclick=()=>{
 if(!customEditing)return;
 if(!customDeletePending){customDeletePending=true;$('customDelete').textContent='削除を確定';customError('このカスタムキャラクターを削除します。もう一度押すと確定します。');return;}
 state.customOperators=state.customOperators.filter(x=>x.id!==customEditing);delete state.selected[customEditing];
 commitCustom('カスタムキャラクターを削除しました。');
};
renderCustomList();
if(restoredCustom.duplicates.length||restoredCustom.invalid.length||removedManager){
 $('customStatus').textContent=removedManager?'旧設定の配置できないキャラを計算対象から除外しました。':'標準データに追加済みのキャラや無効な登録データを整理しました。';
 try{localStorage.setItem(storageKey,JSON.stringify(state))}catch{}
}
buildRoster();buildFacilities();
refreshFacilitySummaries();refreshGoalButtons();refreshRun();
if(matchMedia('(max-width:780px)').matches)$('facilityPanel').open=false;
