(function(){
"use strict";
const $=id=>document.getElementById(id);
const key="endfield_balloon_v1",undoKey=key+"_undo";
const initial=()=>({board:Array(25).fill(-1),manual:Array(25).fill(0),stock:Array(6).fill(0),includesFixed:false,minLift:"",solveMode:"1"});
let state=initial(),mode="toggle",worker=null,answer=null,answerIndex=0,history=[],demoOriginal=null;
function decode(x){
 if(!x||!Array.isArray(x.board)||x.board.length!==25||!x.board.every(v=>Number.isInteger(v)&&v>=-1&&v<=6)||!Array.isArray(x.stock)||x.stock.length!==6||!x.stock.every(Number.isFinite))return null;
 return {...initial(),...x,manual:Array.isArray(x.manual)&&x.manual.length===25?x.manual.map(v=>Number.isInteger(v)&&v>=0&&v<=6?v:0):Array(25).fill(0),solveMode:["1","2","30"].includes(String(x.solveMode))?String(x.solveMode):"1"};
}
try{state=decode(JSON.parse(localStorage.getItem(key)))||initial();}catch(_){}
try{const x=JSON.parse(localStorage.getItem(undoKey));if(Array.isArray(x))history=x.map(h=>h&&decode(h.state)?{state:decode(h.state),mode:["toggle","fixed","manual"].includes(h.mode)?h.mode:"toggle",paintValue:String(h.paintValue||"1")}:null).filter(Boolean).slice(-20);}catch(_){}
function snapshot(){return {state:JSON.parse(JSON.stringify(state)),mode,paintValue:$("paintValue").value};}
function record(){history.push(snapshot());if(history.length>20)history.shift();updateUndo();}
function updateUndo(){$("undo").disabled=!history.length;}
function confirmReplace(message){return window.confirm(message+"（「元に戻す」で復元できます）");}
function config(){return {board:state.board.slice(),stock:state.stock.slice(),includesFixed:state.includesFixed,minLift:state.minLift};}
function save(){if(demoOriginal)return;try{localStorage.setItem(key,JSON.stringify(state));localStorage.setItem(undoKey,JSON.stringify(history));}catch(_){}}
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;}
function coordinate(i){return "ABCDE"[i%5]+(Math.floor(i/5)+1);}
function setStatus(text,error=false){for(const id of ["status","boardStatus"]){const s=$(id);s.textContent=text;s.classList.toggle("error",error);}}
function setBusy(busy){$("solve").disabled=busy;$("cancel").hidden=!busy;}
function stop(){if(worker){worker.terminate();worker=null;setBusy(false);}}
function clearAnswer(message="盤面を更新しました。答えを計算できます。"){stop();answer=null;answerIndex=0;$("answer").hidden=true;setStatus(message);}
function stats(){
  const fixed=Array(6).fill(0);let open=0;
  for(const v of state.board){if(v===0)open++;else if(v>0)fixed[v-1]++;}
  const left=state.stock.map((v,i)=>Number(v)-(state.includesFixed?fixed[i]:0));
  $("openCount").textContent=open;
  $("remainingCount").textContent=left.some(v=>v<0||!Number.isFinite(v))?"—":left.reduce((a,b)=>a+b,0);
  $("liftTotal").textContent=left.some(v=>v<0||!Number.isFinite(v))?"—":left.reduce((sum,v,i)=>sum+(v+fixed[i])*(i+1),0);
}
function drawBoard(host,layout,editable){
  host.replaceChildren();
  host.append(el("span","", "coord"));
  for(let x=0;x<5;x++)host.append(el("span","ABCDE"[x],"coord"));
  for(let y=0;y<5;y++){
    host.append(el("span",String(y+1),"coord"));
    for(let x=0;x<5;x++){
      const i=5*y+x,b=state.board[i],v=layout[i];
      let cls="cell",main="",small="",desc="";
      if(b===-1){cls+=" blocked";main="×";desc="配置不可";}
      else if(b>0){cls+=" fixed";main=String(b);small="固定";desc="固定風船 "+b;}
      else if(v>0){cls+=editable?" manual":" solution";main=String(v);small=editable?"手動":"配置";desc=(editable?"手動風船 ":"置く風船 ")+v;}
      else{cls+=" available";main="○";desc="配置可能";}
      if(i===12)cls+=" centerCell";
      const cell=el(editable?"button":"div",undefined,cls);
      if(editable){cell.type="button";cell.dataset.cell=String(i);cell.setAttribute("aria-label",coordinate(i)+" "+desc);cell.title=coordinate(i);cell.addEventListener("click",()=>paint(i));}
      else{cell.setAttribute("role","img");cell.setAttribute("aria-label",coordinate(i)+" "+desc);cell.title=coordinate(i)+" "+desc;}
      cell.append(el("span",main));if(small)cell.append(el("small",small));host.append(cell);
    }
  }
}
function manualLayout(){return state.board.map((v,i)=>v===0?(state.manual[i]||0):v);}
function render(){drawBoard($("inputBoard"),manualLayout(),true);stats();}
function paint(i){
  const b=state.board[i],v=Number($("paintValue").value);
  if(mode==="manual"&&b!==0){setStatus("手動配置は配置可能マスだけに入力できます。",true);return;}
  record();
  if(mode==="toggle"){state.board[i]=b===-1?0:-1;state.manual[i]=0;}
  else if(mode==="fixed"){state.board[i]=b===v?0:v;state.manual[i]=0;}
  else{state.manual[i]=state.manual[i]===v?0:v;}
  clearAnswer();save();render();
  const cell=$("inputBoard").querySelector('[data-cell="'+i+'"]');if(cell)cell.focus({preventScroll:true});
}
function buildStock(){
 $("stockGrid").replaceChildren();
 for(let i=0;i<6;i++){
   const label=el("label",undefined,"stockItem"),n=el("span",String(i+1),"stockNumber"),input=el("input");
   input.type="number";input.min="0";input.max="25";input.step="1";input.inputMode="numeric";input.value=state.stock[i];input.setAttribute("aria-label","浮力"+(i+1)+"の個数");
   input.addEventListener("input",()=>{const v=input.value===""?0:Number(input.value);if(state.stock[i]===v)return;record();state.stock[i]=v;clearAnswer();stats();save();});
   label.append(n,input);$("stockGrid").append(label);
 }
}
function modeUI(){
 for(const b of document.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mode===mode));
 $("valuePicker").hidden=mode==="toggle";
 const hints={
  toggle:"マスを押すたびに ×（配置不可）と ○（配置可）が切り替わります。固定・手動のマスも上書きされます。",
  fixed:"ゲームで最初から置かれている風船の数字を選んで、そのマスを押します。同じ数字でもう一度押すと配置可に戻ります。",
  manual:"自分の配置を試すモードです。数字を選び、○のマスを押して置く・消すを切り替えます。"
 };
 $("paintHint").textContent=hints[mode];
}
for(const b of document.querySelectorAll("[data-mode]"))b.addEventListener("click",()=>{mode=b.dataset.mode;modeUI();});
function syncInputs(){$("includesFixed").checked=state.includesFixed;$("minLift").value=state.minLift;$("solveMode").value=state.solveMode;buildStock();modeUI();render();}
$("includesFixed").onchange=()=>{record();state.includesFixed=$("includesFixed").checked;clearAnswer();stats();save();};
$("minLift").oninput=()=>{if(state.minLift===$("minLift").value)return;record();state.minLift=$("minLift").value;clearAnswer();save();};
$("solveMode").onchange=()=>{if(state.solveMode===$("solveMode").value)return;record();state.solveMode=$("solveMode").value;clearAnswer("探索方法を変更しました。新しい条件で答えを計算してください。");save();};
$("enableAll").onclick=()=>{if(!state.board.includes(-1))return;record();state.board=state.board.map(v=>v===-1?0:v);clearAnswer("全マスを配置可にしました。固定・手動配置はそのままです。");render();save();};
$("disableAll").onclick=()=>{if(!state.board.some(v=>v!==-1)&&!state.manual.some(Boolean))return;
 if(!confirmReplace("全マスを配置不可にします。固定風船・手動配置も消去します。よろしいですか？"))return;
 record();state.board=Array(25).fill(-1);state.manual=Array(25).fill(0);clearAnswer("全マスを配置不可にしました。");render();save();};
$("clearPaint").onclick=()=>{if(!state.manual.some(Boolean))return;
 if(!confirmReplace("手動配置をすべて消去します。よろしいですか？"))return;
 record();state.manual=Array(25).fill(0);clearAnswer("手動配置を消去しました。");render();save();};
function replaceInputs(next,message,prompt){
 const hasInput=JSON.stringify(state)!==JSON.stringify(initial());
 if(JSON.stringify(state)!==JSON.stringify(next)){
  if(hasInput&&!confirmReplace(prompt))return;
  record();
 }
 state=next;mode="toggle";$("paintValue").value="1";syncInputs();clearAnswer(message);save();
}
function exampleInputs(){const next=initial();for(const i of [2,10,12,14,22])next.board[i]=0;next.stock[1]=2;return next;}
$("example").onclick=()=>replaceInputs(exampleInputs(),"入力例です。浮力2の風船2個で、左右または上下を釣り合わせます。","現在の盤面・風船の個数・設定を入力例に置き換えます。よろしいですか？");
function demoUI(){
 $("restoreExample").hidden=$("restoreExampleResult").hidden=!demoOriginal;
 $("exampleState").textContent=demoOriginal?"例を試しています（入力は保存しません）。":"浮力2の風船を2個置く例です。";
}
$("tryExample").onclick=()=>{
 if(!demoOriginal)demoOriginal={...snapshot(),history};
 history=[];state=exampleInputs();mode="toggle";$("paintValue").value="1";
 syncInputs();updateUndo();demoUI();$("solve").click();
};
function restoreExample(){
 if(!demoOriginal)return;
 const previous=demoOriginal;demoOriginal=null;
 state=previous.state;history=previous.history;mode=previous.mode;$("paintValue").value=previous.paintValue;
 syncInputs();clearAnswer("元の入力に戻しました。答えを再計算できます。");updateUndo();demoUI();$("tryExample").focus();
}
$("restoreExample").onclick=$("restoreExampleResult").onclick=restoreExample;
$("reset").onclick=()=>replaceInputs(initial(),"すべての入力を初期化しました。","現在の盤面・風船の個数・設定をすべて初期化します。よろしいですか？");
$("undo").onclick=()=>{
 if(!history.length)return;const previous=history.pop();state=previous.state;mode=previous.mode;$("paintValue").value=previous.paintValue;
 syncInputs();clearAnswer("1つ前の入力に戻しました。答えを再計算できます。");updateUndo();save();
};
$("checkManual").onclick=()=>{
 const r=BalloonSolver.validate(config(),manualLayout());
 const suffix=Number.isFinite(r.x)?" 左右："+r.x+"／上下："+r.y+"／浮力："+r.total:"";
 setStatus(r.message+suffix,!r.valid);
};
function resultMessage(r){
 if(r.status==="timeout")return r.solutions.length?"時間上限までに "+r.solutions.length+" 解を発見（全探索未完了）。":"時間上限内に解が見つかりませんでした。解なしとは断定できません。";
 if(r.status==="none")return "指定した条件では解がありません。配置可能マス・固定値・個数を確認してください。";
 if(r.status==="invalid"||r.status==="error")return r.message||"入力内容を確認してください。";
 if(r.complete&&r.solutions.length===1)return "唯一の解が見つかりました。";
 if(r.complete)return "すべての "+r.solutions.length+" 解を確認しました。";
 if(state.solveMode==="2"&&r.solutions.length>=2)return "複数の解が存在します（2解を確認）。";
 if(state.solveMode==="30")return r.solutions.length+" 解を表示します（探索上限のため総数は未確定）。";
 return "条件を満たす解が見つかりました。";
}
function showAnswer(){
 if(!answer||!answer.solutions.length)return;
 const layout=answer.solutions[answerIndex],check=BalloonSolver.validate(config(),layout);
 $("answer").hidden=false;
 $("answerStatus").textContent=(demoOriginal?"表示例：":"")+resultMessage(answer)+" 探索："+(answer.elapsed/1000).toFixed(2)+"秒";
 $("answerNumber").textContent=(answerIndex+1)+" / "+answer.solutions.length;
 $("prev").disabled=answerIndex===0;$("next").disabled=answerIndex===answer.solutions.length-1;
 $("mx").textContent=check.x;$("my").textContent=check.y;$("answerLift").textContent=check.total;
 drawBoard($("answerBoard"),layout,false);$("copyStatus").textContent="";
 const placed=[],fixed=[];
 for(let i=0;i<25;i++){if(state.board[i]>0)fixed.push(coordinate(i)+"： "+state.board[i]);else if(state.board[i]===0&&layout[i]>0)placed.push(coordinate(i)+"： "+layout[i]);}
 $("placementText").textContent="新しく配置する風船： "+(placed.join("、")||"なし");
 $("fixedText").textContent="固定風船： "+(fixed.join("、")||"なし");
}
$("solve").onclick=()=>{
 clearAnswer("探索中（最大8秒）…");let cfg=config();
 try{BalloonSolver.normalize(cfg)}catch(e){setStatus(e.message,true);return;}
 setBusy(true);
 worker=new Worker("worker.js");const activeWorker=worker;
 worker.onmessage=({data:r})=>{
   if(worker!==activeWorker)return;stop();answer=r;answerIndex=0;setStatus(resultMessage(r),!r.solutions.length);
   if(r.solutions.length){showAnswer();$("answer").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});if(demoOriginal)$("answerHeading").focus({preventScroll:true});}
 };
 worker.onerror=()=>{if(worker!==activeWorker)return;stop();setStatus("計算に失敗しました。ページを再読み込みして再試行してください。",true);};
 worker.postMessage({config:cfg,limit:Number(state.solveMode),ms:8000});
};
$("cancel").onclick=()=>{stop();setStatus("計算を中止しました。");};
$("prev").onclick=()=>{if(answerIndex>0){answerIndex--;showAnswer();}};
$("next").onclick=()=>{if(answer&&answerIndex+1<answer.solutions.length){answerIndex++;showAnswer();}};
$("copy").onclick=async()=>{
 if(!answer)return;const a=answer.solutions[answerIndex],rows=[];
 for(let y=0;y<5;y++)rows.push(a.slice(y*5,y*5+5).map(v=>v<0?"×":v===0?"○":String(v)).join(" "));
 const text=rows.join("\n");
 try{await navigator.clipboard.writeText(text);$("copyStatus").textContent="コピーしました。";}
 catch(_){const t=el("textarea");t.value=text;document.body.append(t);t.select();try{$("copyStatus").textContent=document.execCommand("copy")?"コピーしました。":"コピーできませんでした。";}catch(e){$("copyStatus").textContent="コピーできませんでした。";}t.remove();}
};
syncInputs();updateUndo();
})();
