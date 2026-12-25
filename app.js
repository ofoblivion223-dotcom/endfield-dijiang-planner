const $=id=>document.getElementById(id),storageKey='azuki_dijiang_v17_1';
const promotion=['未昇進','昇進Ⅰ','昇進Ⅱ','昇進Ⅲ','昇進Ⅳ'];
const specs=[
 {id:'control',label:'指揮中枢',key:'recovery',loss:'',slots:3,weight:0},
 {id:'mfg1',label:'製造室 1',key:'exp',loss:'lossMfg',slots:3,weight:1},
 {id:'mfg2',label:'製造室 2',key:'weapon',loss:'lossMfg',slots:3,weight:1},
 {id:'growth',label:'培養室',key:'mineral',loss:'lossGrowth',slots:3,weight:1},
 {id:'reception',label:'応接室',key:'clue',loss:'lossReception',slots:3,weight:1}
];
let state={selected:{},rooms:specs.map(x=>({...x})),origin:1,buffer:.02,split:'auto',depth:'normal'};
try{let saved=JSON.parse(localStorage.getItem(storageKey));if(saved)state={...state,...saved,rooms:specs.map(x=>({...x,...saved.rooms?.find(r=>r.id===x.id)}))}}catch{}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state))}catch{}}
function el(tag,text,cls){let x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function esc(s){return String(s??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]))}
function fmtH(h){return String((h+24)%24).padStart(2,'0')+':00'}
function displayTime(h){return fmtH(h+Number(state.origin))}
function skillLine(op,stage){return op.skills.map(([k,p1,v1,p2,v2])=>{let v=stage>=p2?v2:stage>=p1?v1:0;let t=LABEL[k];if(k.startsWith('clue')&&k!=='clue')return t+' '+(v?'上昇':'未解放');return t+' '+(v?(k.startsWith('loss')?'−':'+')+v+'%':'未解放')}).join(' ／ ')||'配属スキルなし'}
function buildRoster(){
 const grid=$('roster');grid.innerHTML='';
 for(let op of ROSTER){
  const stage=state.selected[op.id]??3,owned=Object.prototype.hasOwnProperty.call(state.selected,op.id);
  const row=el('div',undefined,'op'+(owned?' on':''));row.dataset.name=op.name+' '+op.id;
  const top=el('div',undefined,'opTop'),box=el('input');box.type='checkbox';box.checked=owned;box.id='op-'+op.id.replaceAll(' ','_');box.setAttribute('aria-label',op.name+'を所持');
  const lbl=el('label',op.name);lbl.htmlFor=box.id;top.append(box,lbl,el('span','★'+op.rarity,'rarity'));
  let text=el('div',skillLine(op,stage),'skill');let sel=el('select');sel.setAttribute('aria-label',op.name+'の昇進段階');promotion.forEach((s,i)=>sel.append(new Option(s,i)));sel.value=stage;sel.disabled=!owned;
  box.onchange=()=>{if(box.checked)state.selected[op.id]=Number(sel.value);else delete state.selected[op.id];sel.disabled=!box.checked;row.classList.toggle('on',box.checked);save();updateCount()};
  sel.onchange=()=>{state.selected[op.id]=Number(sel.value);text.textContent=skillLine(op,Number(sel.value));save();};
  row.append(top,text,sel);grid.append(row)
 }
 filter();updateCount();
}
function updateCount(){$('count').textContent=Object.keys(state.selected).length+' / '+ROSTER.length;$('status').textContent=Object.keys(state.selected).length?'設定した手持ちで計算できます':'所持キャラを選択してください'}
function filter(){const q=$('search').value.trim().toLowerCase();for(let x of $('roster').children)x.hidden=!x.dataset.name.toLowerCase().includes(q)}
$('search').oninput=filter;
$('all').onclick=()=>{state.selected=Object.fromEntries(ROSTER.map(x=>[x.id,Number($('bulk').value)]));save();buildRoster()};
$('clear').onclick=()=>{state.selected={};save();buildRoster();$('result').hidden=true};
$('lower').onclick=()=>{state.selected=Object.fromEntries(ROSTER.filter(x=>x.rarity<=5).map(x=>[x.id,Number($('bulk').value)]));save();buildRoster()};
$('bulk').onchange=()=>{for(let k of Object.keys(state.selected))state.selected[k]=Number($('bulk').value);save();buildRoster()};
function buildFacilities(){
 $('facilities').innerHTML='';
 for(let r of state.rooms){let card=el('div',undefined,'facility');card.append(el('strong',r.label));let slot=el('select');let opts=r.id==='control'?[1,2,3]:[0,1,2,3];opts.forEach(x=>slot.append(new Option(x===0?'使用しない':x+'人 / 各班',x)));slot.value=r.slots;let label=el('label','配置枠');label.append(slot);card.append(label);slot.onchange=()=>{r.slots=Number(slot.value);save()};
 if(r.id==='mfg1'||r.id==='mfg2'||r.id==='growth'){let sel=el('select');const options=r.id==='growth'?['mineral','fungus','plant']:['exp','weapon'];options.forEach(k=>sel.append(new Option(LABEL[k],k)));sel.value=r.key;let div=el('label','生産対象');div.append(sel);card.append(div);sel.onchange=()=>{r.key=sel.value;save()}}
 else card.append(el('div',r.id==='control'?'全員の体力回復':'手がかり収集','muted tiny'));
 if(r.id!=='control'){let w=el('select');[[.25,'低 (0.25)'],[.5,'やや低 (0.5)'],[1,'標準 (1)'],[2,'高 (2)'],[4,'最優先 (4)']].forEach(([v,t])=>w.append(new Option(t,v)));w.value=r.weight;let wl=el('label','優先度');wl.append(w);card.append(wl);w.onchange=()=>{r.weight=Number(w.value);save()}}
 $('facilities').append(card)}
}
for(let i=0;i<24;i++)$('origin').append(new Option(fmtH(i)+(i===1?' (サーバー00:00)':''),i));
for(let k of ['origin','buffer','split','depth']){$(k).value=state[k];$(k).onchange=()=>{state[k]=['origin','buffer'].includes(k)?Number($(k).value):$(k).value;save()}}
let worker=null,lastResult=null,lastParams=null;
$('run').onclick=()=>{
 let ops=ROSTER.filter(o=>Object.hasOwn(state.selected,o.id)).map(o=>({...o,stage:state.selected[o.id]}));
 if(!ops.length){$('status').textContent='1人以上の所持オペレーターを選択してください';return}
 let rooms=state.rooms.filter(r=>r.slots>0);if(rooms.length<2){$('status').textContent='生産する船室を1つ以上選択してください';return}
 let params={operators:ops,rooms,buffer:state.buffer,split:state.split,starts:state.depth==='deep'?22:10,iterations:state.depth==='deep'?11000:5500};
 lastParams={...params,origin:state.origin};$('run').disabled=true;$('status').textContent='配属と勤務時間を探索中…';$('progress').hidden=false;$('progress').querySelector('i').style.width='0%';
 worker=new Worker('worker.js');worker.onmessage=e=>{if(e.data.progress!==undefined){$('progress').querySelector('i').style.width=(e.data.progress*100)+'%';return}if(e.data.error){$('status').textContent='計算エラー: '+e.data.error;finish();return}if(e.data.result){lastResult=e.data.result;render(lastResult,lastParams);finish();$('status').textContent='計算完了';$('result').scrollIntoView({behavior:'smooth',block:'start'})}};
 worker.onerror=()=>{$('status').textContent='計算に失敗しました。再試行してください。';finish()};
 worker.postMessage(params);
};
function finish(){$('run').disabled=false;$('progress').hidden=true;if(worker){worker.terminate();worker=null}}
function percent(x){return Math.round((x||0)*100)+'%'}
function personSkills(o,r){let b=DijiangSolver.buffs(o),arr=[];if(r.id==='control'){if(b.recovery)arr.push('回復 +'+b.recovery+'%')}else {if(b[r.key])arr.push('速度 +'+b[r.key]+'%');if(b[r.loss])arr.push('消耗 −'+b[r.loss]+'%');if(r.id==='reception')for(let k=1;k<=7;k++)if(b['clue'+k])arr.push('手がかり'+k+'↑')}return arr.join(' / ')||'対象スキルなし'}
function makeTeam(room,which,timing){
 let team=which==='A'?room.teamA:room.teamB,v=which==='A'?room.a:room.b,drain=which==='A'?room.drainA:room.drainB,rest=which==='A'?room.restA:room.restB,h=which==='A'?room.t:24-room.t;
 let div=el('div',undefined,'team');div.append(el('h4','シフト '+which+'　'+timing+'（'+h+'時間）'));
 if(!team.length)div.append(el('div','未配置','empty'));else{
  for(let o of team){let p=el('div',undefined,'person');p.append(el('b',o.name+'・'+promotion[o.stage]),el('span',personSkills(o,room)));div.append(p)}
  div.append(el('div',room.id==='control'?'回復速度 '+(100+v.r)+'%':'生産効率 '+percent(v.speed),'mood'));
  div.append(el('div','勤務後の体力 '+percent(1-drain)+' ｜ 休憩回復 '+percent(Math.min(1,rest)),'tiny muted'));
 }
 return div;
}
function render(z,p){
 let host=$('result');host.innerHTML='';host.hidden=false;
 let title=el('div',undefined,'heading');let left=el('div');left.append(el('div','RESULT / DAILY ROTATION','eyebrow'),el('h2','推奨シフト編成'),el('p','設定した優先度に基づく探索範囲内の最良案。フレンド支援なし・24時間周期。'));title.append(left,el('span','Ver1.7','badge'));host.append(title);
 if(z.score<=-1e8||!z.rooms?.length){host.append(el('p','条件を満たす配置を発見できませんでした。安全余裕や船室の人数枠を見直してください。','warning'));return}
 const prod=z.rooms.filter(r=>r.id!=='control'),fully=prod.filter(r=>r.teamA.length&&r.teamB.length).length,totalA=z.rooms.reduce((a,r)=>a+r.teamA.length+r.teamB.length,0),weight=prod.reduce((a,r)=>a+r.weight,0);
 const stat=el('div',undefined,'kpis');for(let [v,t] of [[weight?percent(prod.reduce((a,r)=>a+r.average*r.weight,0)/weight):'–','重み付き平均生産効率'],[fully+' / '+prod.length,'自動交替が成立する生産船室'],[totalA+'人','配属 / 未配置 '+z.unused.length+'人']]){let k=el('div',undefined,'kpi');k.append(el('span',t),el('b',v));stat.append(k)}host.append(stat);
 if(fully<prod.length||z.rooms[0].teamA.length===0||z.rooms[0].teamB.length===0)host.append(el('p','一部のシフトが無人です。両班が必要な自動交替は成立しません。船室を「使用しない」にするか、人数枠や優先度を変更して再計算してください。無人区間は0%として表示します。','warning'));
 for(let r of z.rooms){
  let room=el('article',undefined,'room'),head=el('div',undefined,'roomHead');head.append(el('h3',r.label+(r.id==='control'?'':' ｜ '+LABEL[r.key])),el('span',r.id==='control'?'回復支援':percent(r.average),'eff'));room.append(head);
  const start=fmtH(p.origin),change=fmtH(p.origin+r.t);let timeline=el('div',undefined,'timeline');for(let [cl,h,n] of [['a',r.t,r.teamA.length],['b',24-r.t,r.teamB.length]]){let s=el('div',(n?cl.toUpperCase():'無人')+' '+h+'h','segment '+(n?cl:'idle'));s.style.width=h/24*100+'%';timeline.append(s)}room.append(timeline);
  let teams=el('div',undefined,'teams');teams.append(makeTeam(r,'A',start+'～'+change),makeTeam(r,'B',change+'～'+start));room.append(teams);
  if(!r.teamA.length||!r.teamB.length)room.append(el('div','自動交替不可：片方の班が未配置','warning'));
  if(r.id!=='control'&&r.teamA.length&&r.teamB.length)room.append(el('div','24時間平均 '+percent(r.average)+' ｜ 勤務中に体力切れなし（モデル内）','tiny muted'));
  host.append(room)
 }
 if(z.unused.length){let u=el('div',undefined,'room');u.append(el('h3','未配置・予備'),el('p',z.unused.map(o=>o.name).join('、'),'muted'));host.append(u)}
 let controls=el('div',undefined,'resultTools'),copy=el('button','編成をコピー'),csv=el('button','CSVを保存');copy.onclick=async()=>{let t=toRows(z,p).map(x=>x.join('  ')).join('\n');try{await navigator.clipboard.writeText(t);copy.textContent='コピー済み'}catch{let a=el('textarea');a.value=t;host.append(a);a.select();document.execCommand('copy');a.remove();copy.textContent='コピー済み'}};csv.onclick=()=>download(z,p);controls.append(copy,csv);host.append(controls,el('p','探索評価 '+z.examined.toLocaleString()+' 回。時刻は日本時間。ゲーム内の表示がサーバー時間の場合は1時間引いて入力してください。保証はモデル条件内に限ります。','tiny muted'));
}
function toRows(z,p){let rows=[['船室','生産対象','班','開始(JST)','終了(JST)','時間','オペレーター','効率','勤務後体力','日平均効率']];for(let r of z.rooms){let a=fmtH(p.origin),b=fmtH(p.origin+r.t);rows.push([r.label,LABEL[r.key],'A',a,b,r.t,r.teamA.map(x=>x.name+' '+promotion[x.stage]).join(' / '),r.id==='control'?100+r.a.r:percent(r.a.speed),percent(1-r.drainA),r.id==='control'?'':percent(r.average)]);rows.push([r.label,LABEL[r.key],'B',b,a,24-r.t,r.teamB.map(x=>x.name+' '+promotion[x.stage]).join(' / '),r.id==='control'?100+r.b.r:percent(r.b.speed),percent(1-r.drainB),r.id==='control'?'':percent(r.average)])}return rows}
function download(z,p){let csv='\ufeff'+toRows(z,p).map(row=>row.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');let u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=el('a');a.href=u;a.download='帝江号_シフト編成.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
buildRoster();buildFacilities();
