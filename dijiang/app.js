const $=id=>document.getElementById(id),storageKey='azuki_dijiang_v17_1';
const MIX_TYPES=['mineral','fungus','plant'];
const DEFAULT_MIX={mineral:3,fungus:3,plant:3};
const promotion=['未昇進','昇進Ⅰ','昇進Ⅱ','昇進Ⅲ','昇進Ⅳ'];
const specs=[
 {id:'control',label:'指揮中枢',key:'recovery',loss:'',slots:3,weight:0},
 {id:'mfg1',label:'製造室 1',key:'exp',loss:'lossMfg',slots:3,weight:1},
 {id:'mfg2',label:'製造室 2',key:'weapon',loss:'lossMfg',slots:3,weight:1},
 {id:'growth',label:'培養室',key:'mineral',loss:'lossGrowth',slots:3,weight:1,mix:{...DEFAULT_MIX}},
 {id:'reception',label:'応接室',key:'clue',loss:'lossReception',slots:3,weight:1}
];
let state={selected:{},rooms:specs.map(x=>({...x})),origin:1,buffer:.02,split:'auto',depth:'normal',defaultStage:3};
try{let saved=JSON.parse(localStorage.getItem(storageKey));if(saved)state={...state,...saved,rooms:specs.map(x=>({...x,...saved.rooms?.find(r=>r.id===x.id)}))}}catch{}
const growth=state.rooms.find(r=>r.id==='growth');
if(!growth.mix||typeof growth.mix!=='object')growth.mix={...DEFAULT_MIX};
function mixTotal(r){return MIX_TYPES.reduce((sum,k)=>sum+Number(r.mix?.[k]??0),0)}
function mixError(r){
 if(MIX_TYPES.some(k=>!Number.isInteger(r.mix?.[k])||r.mix[k]<0||r.mix[k]>9))return '各素材の培養枠数を0〜9の整数で入力してください。';
 const total=mixTotal(r);
 return total<1||total>9?'培養枠数の合計は1〜9にしてください。':'';
}
function mixEnabled(r){return r?.id==='growth'&&r.key==='mix'}
function mixValidation(){const r=state.rooms.find(r=>r.slots>0&&mixEnabled(r));return r?mixError(r):'';}
function mixSummary(r){return MIX_TYPES.filter(k=>r.mix?.[k]>0).map(k=>LABEL[k]+r.mix[k]+'枠').join(' / ')}
function productionLabel(r){return mixEnabled(r)?'混合培養（'+mixSummary(r)+'）':LABEL[r.key]}
function updateMixUI(r){
 const panel=$('mixFields'),status=$('mixStatus');if(!panel||!status)return;
 panel.hidden=!mixEnabled(r);const active=mixEnabled(r)&&r.slots>0;
 const error=active?mixError(r):'';
 for(const k of MIX_TYPES){
  const input=$('mix-'+k);
  input.disabled=!active;
  const invalid=active&&(!Number.isInteger(r.mix?.[k])||r.mix[k]<0||r.mix[k]>9);
  input.setAttribute('aria-invalid',String(invalid));
 }
 status.classList.toggle('warning',Boolean(error));
 status.textContent=!active?'':error||'合計 '+mixTotal(r)+' / 9枠（開放枠数に合わせてください）';
}
if(!Number.isInteger(state.defaultStage)||state.defaultStage<0||state.defaultStage>4)state.defaultStage=3;
function save(calculationChanged=true){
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
 for(let op of ROSTER){
  const stage=state.selected[op.id]??state.defaultStage,owned=Object.prototype.hasOwnProperty.call(state.selected,op.id);
  const row=el('div',undefined,'op'+(owned?' on':''));row.dataset.name=op.name+' '+op.id;row.dataset.rarity=op.rarity;row.dataset.id=op.id;
  const content=el('div',undefined,'opContent'),top=el('div',undefined,'opTop'),box=el('input');
  box.type='checkbox';box.checked=owned;box.id='op-'+op.id.replaceAll(' ','_');box.setAttribute('aria-label',op.name+'を所持');
  const lbl=el('label',op.name);lbl.htmlFor=box.id;top.append(lbl,box);
  let text=el('div',undefined,'skill');renderSkill(text,op,stage);
  let sel=el('select');sel.setAttribute('aria-label',op.name+'の昇進段階');promotion.forEach((s,i)=>sel.append(new Option(s,i)));sel.value=stage;sel.disabled=!owned;
  let meta=el('div',undefined,'opMeta');meta.append(el('span','★'+op.rarity,'rarity'),sel);
  box.onchange=()=>{
   clearRosterUndo();
   if(box.checked){state.selected[op.id]=state.defaultStage;sel.value=state.defaultStage;}else{delete state.selected[op.id];sel.value=state.defaultStage;}
   renderSkill(text,op,Number(sel.value));sel.disabled=!box.checked;row.classList.toggle('on',box.checked);
   save();updateCount();filter();
   if(row.hidden)$('ownedOnly').focus();
  };
  sel.onchange=()=>{clearRosterUndo();state.selected[op.id]=Number(sel.value);renderSkill(text,op,Number(sel.value));save()};
  const pic=portrait(op);pic.onclick=()=>{box.click()};pic.style.cursor='pointer';
  content.append(top,meta,text);row.append(pic,content);grid.append(row);
 }
 filter();updateCount();
}
function refreshRun(){
 const n=Object.keys(state.selected).length, enabled=state.rooms.filter(r=>r.slots>0),rooms=enabled.length,min=rooms*2,max=enabled.reduce((sum,r)=>sum+r.slots*2,0);
 $('runCount').textContent=n+'人選択中 / '+rooms+'船室';
 $('rosterRequirement').textContent='自動交替の最低人数：'+min+'人（各船室 A・B班に1人ずつ）／ 全枠配置：'+max+'人。人数を満たしても、体力などの条件次第で成立しない場合があります。';
 $('rosterRequirement').classList.toggle('warning',n<min);
 $('applyBulk').disabled=!n;
 if(worker)return;
 const mixProblem=mixValidation();
 $('run').disabled=!n||rooms<2||Boolean(mixProblem);
 $('status').textContent=mixProblem?'培養室の混合培養設定を確認してください':!n?'所持オペレーターを選択してください':rooms<2?'生産船室を1つ以上使用してください':stale?'条件が変更されました。再計算してください':n<min?'全船室の自動交替にはあと'+(min-n)+'人必要（部分編成は計算可）':'自動交替の最低人数を満たしています';
}
function updateCount(){$('count').textContent=Object.keys(state.selected).length+' / '+ROSTER.length;refreshRun()}
function filter(){
 const q=$('search').value.trim().toLowerCase(), rarity=$('rarityFilter').value, only=$('ownedOnly').checked;let n=0;
 for(let x of $('roster').children){x.hidden=!x.dataset.name.toLowerCase().includes(q)||(rarity!=='all'&&x.dataset.rarity!==rarity)||(only&&!Object.hasOwn(state.selected,x.dataset.id));if(!x.hidden)n++}
 $('filterCount').textContent=n+' / '+ROSTER.length+'人を表示';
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
 rosterUndo={...state.selected};state.selected=next;
 $('undoRoster').hidden=false;$('rosterStatus').textContent=message+' 元に戻すことができます。';
 save();buildRoster();
}
function selectOperators(ops){return Object.fromEntries(ops.map(x=>[x.id,state.selected[x.id]??state.defaultStage]));}
$('all').onclick=()=>replaceRoster(selectOperators(ROSTER),'全員を選択しました。');
$('clear').onclick=()=>replaceRoster({},'すべての所持登録を解除しました。');
$('lower').onclick=()=>replaceRoster(selectOperators(ROSTER.filter(x=>x.rarity<=5)),'★4・5のみ選択しました。');
$('defaultStage').value=state.defaultStage;
$('defaultStage').onchange=()=>{state.defaultStage=Number($('defaultStage').value);save(false);buildRoster();};
$('applyBulk').onclick=()=>replaceRoster(Object.fromEntries(Object.keys(state.selected).map(k=>[k,Number($('bulk').value)])),'所持キャラの昇進を一括変更しました。');
$('undoRoster').onclick=()=>{
 if(!rosterUndo)return;
 state.selected=rosterUndo;clearRosterUndo();$('rosterStatus').textContent='直前の一括操作を元に戻しました。';
 save();buildRoster();$('all').focus();
};
function buildFacilities(){
 $('facilities').innerHTML='';
 for(let r of state.rooms){let card=el('div',undefined,'facility');card.append(el('strong',r.label));let slot=el('select');let opts=r.id==='control'?[1,2,3]:[0,1,2,3];opts.forEach(x=>slot.append(new Option(x===0?'使用しない':x+'人 / 各班',x)));slot.value=r.slots;let label=el('label','配置枠');label.append(slot);card.append(label);slot.onchange=()=>{r.slots=Number(slot.value);if(r.id==='growth')updateMixUI(r);save()};
 if(r.id==='mfg1'||r.id==='mfg2'||r.id==='growth'){
  let sel=el('select');const options=r.id==='growth'?[...MIX_TYPES,'mix']:['exp','weapon'];
  options.forEach(k=>sel.append(new Option(LABEL[k],k)));sel.value=r.key;
  let div=el('label','生産対象','production');div.append(sel);card.append(div);
  if(r.id==='growth'){
   sel.id='growthProduct';
   const panel=el('div',undefined,'mixFields');panel.id='mixFields';
   panel.append(el('strong','素材ごとの培養枠数'),el('p','配属人数ではなく、実際に開放している培養枠数を入力してください。合計1〜9枠で、使わない素材は0にします。','tiny muted'));
   const inputs=el('div',undefined,'mixInputs');
   for(const k of MIX_TYPES){
    const label=el('label',LABEL[k]),input=el('input');input.id='mix-'+k;input.type='number';input.min=0;input.max=9;input.step=1;input.inputMode='numeric';input.value=r.mix[k]??'';
    input.setAttribute('aria-describedby','mixStatus');
    input.oninput=()=>{r.mix[k]=input.value===''?'':Number(input.value);updateMixUI(r);save();};
    label.append(input);inputs.append(label);
   }
   const status=el('p',undefined,'tiny muted mixStatus');status.id='mixStatus';status.setAttribute('role','status');
   panel.append(inputs,status,el('p','A・B班の培養枠割合は共通です。相対培養効率を枠数で加重平均し、最適化します（素材の生産個数ではありません）。','tiny muted'));
   card.append(panel);
  }
  sel.onchange=()=>{r.key=sel.value;if(r.id==='growth')updateMixUI(r);save()};
 }
 else card.append(el('div',r.id==='control'?'全員の体力回復':'手がかり収集','facilityNote'));
 if(r.id!=='control'){let w=el('select');[[.25,'低 (0.25)'],[.5,'やや低 (0.5)'],[1,'標準 (1)'],[2,'高 (2)'],[4,'最優先 (4)']].forEach(([v,t])=>w.append(new Option(t,v)));w.value=r.weight;let wl=el('label','優先度');wl.append(w);card.append(wl);w.onchange=()=>{r.weight=Number(w.value);save()}}
 $('facilities').append(card);if(r.id==='growth')updateMixUI(r)}
}
for(let i=0;i<24;i++)$('origin').append(new Option(fmtH(i)+(i===1?' (サーバー00:00)':''),i));
for(let k of ['origin','buffer','split','depth']){$(k).value=state[k];$(k).onchange=()=>{state[k]=['origin','buffer'].includes(k)?Number($(k).value):$(k).value;save()}}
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
 let ops=ROSTER.filter(o=>Object.hasOwn(state.selected,o.id)).map(o=>({...o,stage:state.selected[o.id]}));
 if(!ops.length){$('status').textContent='1人以上の所持オペレーターを選択してください';return}
 if(mixValidation()){$('status').textContent='培養室の混合培養設定を確認してください';return;}
 let rooms=state.rooms.filter(r=>r.slots>0).map(r=>({...r,...(mixEnabled(r)?{mix:{...r.mix}}:{})}));if(rooms.length<2){$('status').textContent='生産する船室を1つ以上選択してください';return}
 let params={operators:ops,rooms,buffer:state.buffer,split:state.split,starts:state.depth==='deep'?22:10,iterations:state.depth==='deep'?11000:5500};
 setResultExports(true);
 lastParams={...params,origin:state.origin};$('run').disabled=true;$('cancel').hidden=false;$('status').textContent='配属と勤務時間を探索中…';$('progress').hidden=false;$('progress').setAttribute('aria-valuenow','0');$('progress').querySelector('i').style.width='0%';
 const active=new Worker('worker.js');worker=active;
 active.onmessage=e=>{if(worker!==active)return;if(e.data.progress!==undefined){$('progress').querySelector('i').style.width=(e.data.progress*100)+'%';$('progress').setAttribute('aria-valuenow',Math.round(e.data.progress*100));return}if(e.data.error){finish();$('status').textContent='計算エラー: '+e.data.error;return}if(e.data.result){
  lastResult=e.data.result;stale=false;render(lastResult,lastParams);finish();$('status').textContent='計算完了';
  $('resultTitle').focus({preventScroll:true});
  $('result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 }};
 active.onerror=()=>{if(worker!==active)return;finish();$('status').textContent='計算に失敗しました。再試行してください。'};
 active.postMessage(params);
};
function finish(){$('progress').hidden=true;$('cancel').hidden=true;if(worker){worker.terminate();worker=null}setResultExports(stale);refreshRun()}
function percent(x){return Math.round((x||0)*100)+'%'}
function personSkills(o,r){let b=DijiangSolver.buffs(o),arr=[];if(r.id==='control'){if(b.recovery)arr.push('回復 +'+b.recovery+'%')}else {if(mixEnabled(r)){for(const k of MIX_TYPES)if(r.mix[k]>0&&b[k])arr.push(LABEL[k]+'速度 +'+b[k]+'%');}else if(b[r.key])arr.push('速度 +'+b[r.key]+'%');if(b[r.loss])arr.push('消耗 −'+b[r.loss]+'%');if(r.id==='reception')for(let k=1;k<=7;k++)if(b['clue'+k])arr.push('手がかり'+k+'↑')}return arr.join(' / ')||'対象スキルなし'}
function makeTeam(room,which,timing){
 let team=which==='A'?room.teamA:room.teamB,v=which==='A'?room.a:room.b,drain=which==='A'?room.drainA:room.drainB,rest=which==='A'?room.restA:room.restB,h=which==='A'?room.t:24-room.t;
 let div=el('div',undefined,'team');
 let head=el('h4'),time=el('span',timing+'（'+h+'時間）','shiftTime');head.append(el('span',which,'shiftLetter '+which.toLowerCase()),time);div.append(head);
 if(!team.length)div.append(el('div','未配置','empty'));else{
  for(let o of team){
   let p=el('div',undefined,'person'),info=el('div',undefined,'personInfo');
   info.append(el('b',o.name),el('span',promotion[o.stage],'personStage'),el('span',personSkills(o,room),'personSkill'));
   p.append(portrait(o),info);div.append(p);
  }
  div.append(el('div',room.id==='control'?'回復速度 '+(100+v.r)+'%':(mixEnabled(room)?'培養効率（枠数加重） ':'生産効率 ')+percent(v.speed),'mood'));
  div.append(el('div','勤務後体力 '+percent(1-drain)+' / 休憩回復 '+percent(Math.min(1,rest)),'moodDetails'));
 }
 return div;
}
function makeMixResults(r){
 const section=el('section',undefined,'mixResult');
 section.append(el('h4','素材別の培養効率'));
 const table=el('table'),head=el('thead'),header=el('tr'),body=el('tbody');
 table.setAttribute('aria-label','素材ごとの培養枠数と相対効率');
 for(const text of ['素材','枠数','A班','B班','日平均']){const th=el('th',text);th.scope='col';header.append(th)}
 head.append(header);
 for(const k of MIX_TYPES.filter(k=>r.mix[k]>0)){
  const row=el('tr'),th=el('th',LABEL[k]);th.scope='row';
  row.append(th,el('td',String(r.mix[k])),el('td',percent(r.a.typeSpeeds?.[k])),el('td',percent(r.b.typeSpeeds?.[k])),el('td',percent(r.typeAverages?.[k])));
  body.append(row);
 }
 table.append(head,body);section.append(table,el('p','枠数による加重平均：'+percent(r.average)+'（相対効率・24時間平均）','tiny muted'));
 return section;
}
function makeSchedule(z,p){
 const board=el('section',undefined,'scheduleBoard');
 const head=el('div',undefined,'scheduleHead');head.append(el('h3','24時間の交替表'),el('p','全船室の交替時刻を同じ時間軸で比較（日本時間）'));board.append(head);
 const scale=el('div',undefined,'scheduleScale'),ticks=el('div',undefined,'scheduleTicks');
 scale.append(el('span','船室','scaleRoom'));
 for(let h of [0,6,12,18,24]){const t=el('span',fmtH(Number(p.origin)+h)+(h===24?' 翌':'') );ticks.append(t)}
 scale.append(ticks,el('span','交替時刻','scaleChange'),el('span','日平均','scaleEff'));board.append(scale);
 for(let r of z.rooms){
  const row=el('div',undefined,'scheduleRow');
  const roomLabel=el('div',undefined,'scheduleRoom');
  const link=el('a',r.label);link.href='#room-'+r.id;roomLabel.append(link);
  if(r.id!=='control')roomLabel.append(el('small',productionLabel(r)));
  const track=el('div',undefined,'scheduleTrack');
  track.setAttribute('aria-label',r.label+' A班 '+fmtH(Number(p.origin))+'〜'+fmtH(Number(p.origin)+r.t)+'、B班 '+fmtH(Number(p.origin)+r.t)+'〜'+fmtH(Number(p.origin)));
  for(const [cl,h,team] of [['a',r.t,r.teamA],['b',24-r.t,r.teamB]]){
   const seg=el('span',(team.length?cl.toUpperCase():'無人')+' '+h+'h','scheduleSeg '+(team.length?cl:'idle'));
   seg.style.width=h/24*100+'%';seg.title=team.map(o=>o.name).join('、')||'未配置';track.append(seg)
  }
  const average=el('strong',r.id==='control'?'回復':percent(r.average),'scheduleAverage');
  const change=el('span',fmtH(Number(p.origin)+r.t),'scheduleChange');row.append(roomLabel,track,change,average);board.append(row);
 }
 const desc=el('p','A班は設定した開始時刻から、B班は各船室の交替時刻から勤務。船室名を押すと配属詳細へ移動します。','scheduleLegend');board.append(desc);
 return board;
}
function render(z,p){
 let host=$('result');host.innerHTML='';host.hidden=false;$('resultNav').hidden=false;
 let title=el('div',undefined,'heading'),left=el('div');let h=el('h2','推奨シフト編成');h.id='resultTitle';h.tabIndex=-1;
 left.append(h,el('p','探索範囲内の最良案。設定した優先度に基づく24時間周期です。'));title.append(left);
 let controls=el('div',undefined,'resultTools'),copy=el('button','編成をコピー'),csv=el('button','CSVを保存');
 copy.id='copyResult';csv.id='saveResult';copy.disabled=csv.disabled=stale;
 copy.onclick=async()=>{if(stale||worker)return;let t=toRows(z,p).map(x=>x.join('  ')).join('\n');try{await navigator.clipboard.writeText(t);copy.textContent='コピー済み'}catch{if(stale||worker)return;let a=el('textarea');a.value=t;host.append(a);a.select();if(document.execCommand('copy'))copy.textContent='コピー済み';else copy.textContent='コピーできませんでした';a.remove()}};
 csv.onclick=()=>{if(!stale&&!worker)download(z,p)};controls.append(copy,csv);
 const valid=z.score>-1e8&&z.rooms?.length;
 if(valid)title.append(controls);host.append(title);
 const staleNotice=el('p','入力条件が変更されています。最新の設定で再計算してください。','warning');staleNotice.id='staleNotice';staleNotice.hidden=!stale;host.append(staleNotice);
 if(!valid){host.append(el('p','条件を満たす配置を発見できませんでした。安全余裕や船室の人数枠を見直してください。','warning'));return}
 const prod=z.rooms.filter(r=>r.id!=='control'),fully=prod.filter(r=>r.teamA.length&&r.teamB.length).length,totalA=z.rooms.reduce((a,r)=>a+r.teamA.length+r.teamB.length,0),weight=prod.reduce((a,r)=>a+r.weight,0);
 const stat=el('div',undefined,'kpis');
 for(let [v,t] of [[weight?percent(prod.reduce((a,r)=>a+r.average*r.weight,0)/weight):'–','重み付き平均生産効率'],[fully+' / '+prod.length,'自動交替成立する生産船室'],[totalA+'人','配属人数（未配置 '+z.unused.length+'人）']]){
  let k=el('div',undefined,'kpi');k.append(el('span',t),el('b',v));stat.append(k)
 }
 host.append(stat,makeSchedule(z,p));
 if(fully<prod.length||z.rooms[0].teamA.length===0||z.rooms[0].teamB.length===0)host.append(el('p','一部のシフトが無人です。自動交替は成立しません。船室の使用有無、人数枠や優先度を変更して再計算してください。無人区間は0%として表示します。','warning'));
 let roomsGrid=el('div',undefined,'roomsGrid');
 for(let r of z.rooms){
  let room=el('article',undefined,'room');room.id='room-'+r.id;let head=el('div',undefined,'roomHead'),roomLabel=el('div');
  roomLabel.append(el('h3',r.label));if(r.id!=='control')roomLabel.append(el('p',productionLabel(r)));
  head.append(roomLabel,el('span',r.id==='control'?'回復支援':percent(r.average),r.id==='control'?'eff controlEff':'eff'));room.append(head);
  const start=fmtH(p.origin),change=fmtH(p.origin+r.t);let timeline=el('div',undefined,'timeline');timeline.setAttribute('aria-label','A班 '+r.t+'時間、B班 '+(24-r.t)+'時間');
  for(let [cl,h,n] of [['a',r.t,r.teamA.length],['b',24-r.t,r.teamB.length]]){let seg=el('div',(n?cl.toUpperCase():'無人')+' '+h+'h','segment '+(n?cl:'idle'));seg.style.width=h/24*100+'%';timeline.append(seg)}room.append(timeline);
  let teams=el('div',undefined,'teams');teams.append(makeTeam(r,'A',start+'～'+change),makeTeam(r,'B',change+'～'+start));room.append(teams);
  if(mixEnabled(r))room.append(makeMixResults(r));
  if(!r.teamA.length||!r.teamB.length)room.append(el('div','自動交替不可：片方の班が未配置','warning'));
  else if(r.id!=='control')room.append(el('div','24時間平均 '+percent(r.average)+' / 勤務中に体力切れなし（モデル内）','roomFoot'));
  roomsGrid.append(room);
 }
 if(z.unused.length){let u=el('div',undefined,'room');u.append(el('h3','未配置・予備'),el('p',z.unused.map(o=>o.name).join('、'),'muted'));roomsGrid.append(u)}
 host.append(roomsGrid);
 host.append(el('p','探索評価 '+z.examined.toLocaleString()+' 回。時刻は日本時間。ゲーム内の表示がサーバー時間の場合は1時間引いて入力してください。保証はモデル条件内に限ります。','resultNote tiny muted'));
}
function toRows(z,p){
 const mixed=z.rooms.some(mixEnabled);
 let header=['船室','生産対象','班','開始(JST)','終了(JST)','時間','オペレーター','効率','勤務後体力','日平均効率'];
 if(mixed)header.push('素材別培養枠数','素材別班効率（相対）','素材別日平均（相対）');
 let rows=[header];
 for(const r of z.rooms){
  const a=fmtH(p.origin),b=fmtH(p.origin+r.t);
  for(const [which,team,v,drain,start,end,h] of [['A',r.teamA,r.a,r.drainA,a,b,r.t],['B',r.teamB,r.b,r.drainB,b,a,24-r.t]]){
   const row=[r.label,productionLabel(r),which,start,end,h,team.map(x=>x.name+' '+promotion[x.stage]).join(' / '),r.id==='control'?100+v.r:percent(v.speed),percent(1-drain),r.id==='control'?'':percent(r.average)];
   if(mixed){
    const cats=MIX_TYPES.filter(k=>mixEnabled(r)&&r.mix[k]>0);
    row.push(mixEnabled(r)?mixSummary(r):'',cats.map(k=>LABEL[k]+' '+percent(v.typeSpeeds?.[k])).join(' / '),cats.map(k=>LABEL[k]+' '+percent(r.typeAverages?.[k])).join(' / '));
   }
   rows.push(row);
  }
 }
 return rows;
}
function download(z,p){let csv='\ufeff'+toRows(z,p).map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');let u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=u;a.download='帝江号_シフト編成.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
buildRoster();buildFacilities();
const runBar=document.querySelector('.runBar');
if(runBar&&typeof ResizeObserver!=='undefined'){
 const syncBar=()=>document.documentElement.style.setProperty('--actual-run-height',runBar.offsetHeight+'px');
 new ResizeObserver(syncBar).observe(runBar);syncBar();
}
