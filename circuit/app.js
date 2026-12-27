(function(){
"use strict";
const $=id=>document.getElementById(id),key="endfield_circuit_v1",names=["緑","黄","青","赤"],letters="ABCDEFGHIJKL";
const zero=(n,k)=>Array.from({length:n},()=>Array(k).fill(0));
const initial=(rows=5,cols=5,colors=2)=>({rows,cols,colors,board:Array(rows*cols).fill(0),rowReq:zero(rows,colors),colReq:zero(cols,colors),pieces:[]});
let state=initial(),mode="obstacle",shape=new Set(),editing=-1,worker=null,result=null,shotUrl=null,demoOriginal=null;
try{const s=JSON.parse(localStorage.getItem(key));if(s&&s.rows>=2&&s.rows<=12&&s.cols>=2&&s.cols<=12&&s.colors>=1&&s.colors<=4&&s.board?.length===s.rows*s.cols&&s.rowReq?.length===s.rows&&s.colReq?.length===s.cols&&Array.isArray(s.pieces))state=s;}catch(_){}
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;}
const hasInput=()=>state.board.some(Boolean)||state.rowReq.some(r=>r.some(Boolean))||state.colReq.some(r=>r.some(Boolean))||state.pieces.length>0||shape.size>0||editing>=0;
function confirmReplace(action){return !hasInput()||window.confirm(action+"すると、現在の盤面・必要数・ピースの入力が置き換わります。続けますか？");}
function save(){if(demoOriginal)return;try{localStorage.setItem(key,JSON.stringify(state))}catch(_){}}
function stop(){if(worker){worker.terminate();worker=null;} $("solve").disabled=false;$("cancel").hidden=true;}
function report(t,error=false){$("status").textContent=t;$("status").classList.toggle("error",error);}
function invalidate(t="入力内容が変更されました。"){stop();result=null;$("answer").hidden=true;report(t);save();}
function colorName(k){return names[k-1]||"不明"}
function headerColor(k){const w=el("span",undefined,"colorHead"),i=el("i",undefined,"colorSwatch color"+k);w.append(i,el("span",colorName(k)));return w}
function fillColor(select){let v=Number(select.value)||1;select.replaceChildren();for(let k=1;k<=state.colors;k++)select.append(new Option(colorName(k),k));select.value=Math.min(v,state.colors);}
function controls(){for(const id of ["rows","cols"]){let sel=$(id);sel.replaceChildren();for(let n=2;n<=12;n++)sel.append(new Option(n,n));sel.value=state[id];}$("colors").value=state.colors;fillColor($("fixedColor"));fillColor($("pieceColor"));}
function coord(i){return letters[i%state.cols]+(Math.floor(i/state.cols)+1)}
function drawBoard(target,grid=null){
 target.replaceChildren();target.style.setProperty("--cols",state.cols);target.append(el("span","","coord"));
 for(let c=0;c<state.cols;c++)target.append(el("span",letters[c],"coord"));
 for(let r=0;r<state.rows;r++){
  target.append(el("span",String(r+1),"coord"));
  for(let c=0;c<state.cols;c++){
    const i=r*state.cols+c,b=state.board[i],v=grid?grid[i]:{kind:b<0?"obstacle":b>0?"fixed":"empty",color:Math.max(0,b),label:""};
    const kind=v.kind==="blocked"?"obstacle":v.kind,cls="circuitCell "+kind+(v.color?" color"+v.color:"");
    const cell=el(grid?"div":"button",kind==="obstacle"?"×":kind==="fixed"?"固"+colorName(v.color):v.label||"",cls);
    cell.setAttribute("aria-label",coord(i)+" "+(kind==="obstacle"?"障害物":kind==="fixed"?"固定 "+colorName(v.color):kind==="piece"?v.label+" "+colorName(v.color):"空きマス"));cell.title=coord(i);
    if(!grid){cell.type="button";cell.dataset.i=i;cell.addEventListener("click",()=>{
      if(mode==="obstacle")state.board[i]=b===-1?0:-1;else if(mode==="fixed"){const color=Number($("fixedColor").value);state.board[i]=b===color?0:color;}else state.board[i]=0;
      invalidate();drawBoard($("board"));summary();const next=$("board").querySelector('[data-i="'+i+'"]');next?.focus({preventScroll:true});
    });}target.append(cell);
  }
 }
}
function modeUI(){for(const b of document.querySelectorAll("[data-mode]"))b.setAttribute("aria-pressed",String(b.dataset.mode===mode));$("fixedPicker").hidden=mode!=="fixed";
 const hints={
  obstacle:"ピースを置けないマスを押して × を設定します。もう一度押すと空きマスに戻ります。",
  fixed:"最初から色が入っているブロックの色を選んでマスを押します。同じ色でもう一度押すと空きマスに戻ります。",
  erase:"マスを押して、障害物や固定ブロックを空きマスに戻します。"
 };
 $("paintHint").textContent=hints[mode];
}
for(const b of document.querySelectorAll("[data-mode]"))b.onclick=()=>{mode=b.dataset.mode;modeUI();};
function buildReq(id,rows,isRow){
 const table=$(id);table.replaceChildren();const h=el("tr");let corner=el("th",isRow?"行":"色");corner.scope="col";h.append(corner);
 const createInput=(i,k)=>{
  const td=el("td"),input=el("input");input.type="number";input.min="0";input.max=isRow?state.cols:state.rows;input.step="1";input.inputMode="numeric";input.value=rows[i][k];input.dataset.line=i;input.dataset.color=k;
  input.setAttribute("aria-label",(isRow?"行 "+(i+1):"列 "+letters[i])+" "+colorName(k+1));input.setAttribute("aria-describedby","boardStatus");
  input.oninput=()=>{if(!input.validity.badInput){rows[i][k]=input.value===""?0:Number(input.value);}invalidate();summary();};td.append(input);return td;
 };
 if(isRow){
  for(let k=1;k<=state.colors;k++){const th=el("th");th.scope="col";th.append(headerColor(k));h.append(th);}table.append(h);
  rows.forEach((row,i)=>{const tr=el("tr"),th=el("th",String(i+1));th.scope="row";tr.append(th);row.forEach((v,k)=>tr.append(createInput(i,k)));table.append(tr);});
 }else{
  for(let i=0;i<state.cols;i++){const th=el("th",letters[i]);th.scope="col";h.append(th);}table.append(h);
  for(let k=0;k<state.colors;k++){const tr=el("tr"),th=el("th");th.scope="row";th.append(headerColor(k+1));tr.append(th);for(let i=0;i<state.cols;i++)tr.append(createInput(i,k));table.append(tr);}
 }
}
function summary(){
 const table=$("summaryTable");table.replaceChildren();const tr=el("tr");for(const x of ["色","行合計","列合計","固定＋ピース","判定"]){const th=el("th",x);th.scope="col";tr.append(th);}table.append(tr);
 const boardErrors=[],totalErrors=[],pieceErrors=[];
 for(const [isRow,req,id] of [[true,state.rowReq,"rowTable"],[false,state.colReq,"colTable"]]){
  req.forEach((line,i)=>{
   const name=isRow?(i+1)+"行":letters[i]+"列",cells=state.board.filter((_,j)=>isRow?Math.floor(j/state.cols)===i:j%state.cols===i),capacity=cells.filter(v=>v!==-1).length;
   const exceeds=line.reduce((a,b)=>a+Number(b),0)>capacity;
   if(exceeds)boardErrors.push(name+"の必要数が使用可能マス数を超えています");
   line.forEach((v,k)=>{
    const input=$(id).querySelector('[data-line="'+i+'"][data-color="'+k+'"]'),bad=!Number.isInteger(v)||v<0||v>(isRow?state.cols:state.rows)||!input.validity.valid;
    const tooFixed=v<cells.filter(x=>x===k+1).length;
    if(bad)boardErrors.push(name+"・"+colorName(k+1)+"の必要数は0〜"+(isRow?state.cols:state.rows)+"の整数で指定してください");
    if(tooFixed)boardErrors.push(name+"・"+colorName(k+1)+"の固定数が必要数を超えています");
    input.setAttribute("aria-invalid",String(bad||tooFixed||exceeds));input.classList.toggle("reqInvalid",bad||tooFixed||exceeds);
   });
  });
 }
 for(let k=1;k<=state.colors;k++){
  let a=state.rowReq.reduce((s,r)=>s+Number(r[k-1]),0),b=state.colReq.reduce((s,r)=>s+Number(r[k-1]),0),c=state.board.filter(x=>x===k).length+state.pieces.filter(x=>x.color===k).reduce((s,p)=>s+p.quantity*p.shape.length,0);
  const rowsMatch=a===b, piecesMatch=a===c&&b===c;
  if(!rowsMatch)totalErrors.push(colorName(k)+"：行 "+a+" / 列 "+b+"（不一致）");
  if(!piecesMatch)pieceErrors.push(colorName(k)+"：必要数 "+a+(rowsMatch?"":" / "+b)+"、固定＋ピース "+c);
  let row=el("tr",undefined,rowsMatch&&piecesMatch?"":"summaryMismatch"),th=el("th");th.scope="row";th.append(headerColor(k));
  row.append(th,el("td",String(a),rowsMatch?"":"reqMismatch"),el("td",String(b),rowsMatch?"":"reqMismatch"),el("td",String(c),piecesMatch?"":"reqMismatch"),el("td",rowsMatch&&piecesMatch?"一致":"不一致",rowsMatch&&piecesMatch?"summaryMatch":""));table.append(row);
 }
 const notice=(id,items)=>{const host=$(id),text=items.join("。");if(host.textContent!==text)host.textContent=text;host.hidden=!items.length;};
 notice("boardStatus",[...boardErrors,...totalErrors]);notice("pieceCheck",pieceErrors);
 return boardErrors;
}
function resize(){
 const r=Number($("rows").value),c=Number($("cols").value),k=Number($("colors").value);
 if(k<state.colors&&(state.board.some(v=>v>k)||state.pieces.some(p=>p.color>k)||state.rowReq.some(row=>row.slice(k).some(Boolean))||state.colReq.some(row=>row.slice(k).some(Boolean)))){controls();const msg="使用中の色を減らす前に、該当するピース・固定色・必要数を消去してください。";report(msg,true);$("boardStatus").textContent=msg;$("boardStatus").hidden=false;return;}
 const drops=state.board.some((v,i)=>v!==0&&(Math.floor(i/state.cols)>=r||i%state.cols>=c))||state.rowReq.slice(r).some(line=>line.some(Boolean))||state.colReq.slice(c).some(line=>line.some(Boolean));
 if(drops&&!window.confirm("盤面を縮小すると、範囲外の障害物・固定色・必要数が失われます。続けますか？")){controls();return;}
 const next=initial(r,c,k);
 for(let y=0;y<Math.min(r,state.rows);y++){for(let x=0;x<Math.min(c,state.cols);x++)next.board[y*c+x]=state.board[y*state.cols+x];for(let z=0;z<Math.min(k,state.colors);z++)next.rowReq[y][z]=state.rowReq[y][z];}
 for(let x=0;x<Math.min(c,state.cols);x++)for(let z=0;z<Math.min(k,state.colors);z++)next.colReq[x][z]=state.colReq[x][z];
 next.pieces=state.pieces;state=next;invalidate();renderAll();
}
for(const id of ["rows","cols","colors"])$(id).onchange=resize;
const presets={one:[[0,0]],two:[[0,0],[0,1]],i3:[[0,0],[0,1],[0,2]],l3:[[0,0],[1,0],[1,1]],square:[[0,0],[0,1],[1,0],[1,1]],t:[[0,0],[0,1],[0,2],[1,1]],l4:[[0,0],[1,0],[2,0],[2,1]],s:[[0,1],[0,2],[1,0],[1,1]]};
function setShape(s){shape=new Set(s.map(([r,c])=>r*5+c));drawShape();}
function drawShape(){const host=$("pieceDesigner");host.replaceChildren();let color=Number($("pieceColor").value)||1;for(let i=0;i<25;i++){const on=shape.has(i),x=el("button",on?"■":"", "shapeCell color"+color+(on?" on":""));x.type="button";x.dataset.i=i;x.setAttribute("aria-label","形状 "+(Math.floor(i/5)+1)+"行 "+(i%5+1)+"列");x.setAttribute("aria-pressed",String(on));x.onclick=()=>{if(shape.has(i))shape.delete(i);else shape.add(i);drawShape();host.querySelector('[data-i="'+i+'"]')?.focus({preventScroll:true});};host.append(x);}}
for(const b of document.querySelectorAll("[data-preset]"))b.onclick=()=>setShape(presets[b.dataset.preset]);
$("pieceColor").onchange=drawShape;$("clearShape").onclick=()=>{shape.clear();drawShape();};
function miniShape(s,color){const sh=CircuitSolver.shapeNorm(s),h=Math.max(...sh.map(p=>p[0]))+1,w=Math.max(...sh.map(p=>p[1]))+1,m=el("div",undefined,"miniShape color"+color),set=new Set(sh.map(p=>p.join(",")));m.style.setProperty("--shapeCols",w);for(let r=0;r<h;r++)for(let c=0;c<w;c++)m.append(el("span","",set.has(r+","+c)?"miniOn":""));return m}
function pieceCard(piece,index){
 const card=el("div",undefined,"pieceCard"),info=el("div",undefined,"pieceInfo"),buttons=el("div",undefined,"smallActions");
 info.append(el("strong","P"+(index+1)+"・"+colorName(piece.color)),el("span",piece.shape.length+"マス × "+piece.quantity+"個"+(piece.rotate?" / 回転可":" / 回転なし")));
 const edit=el("button","編集"),remove=el("button","削除");edit.type=remove.type="button";edit.setAttribute("aria-label","P"+(index+1)+"を編集");remove.setAttribute("aria-label","P"+(index+1)+"を削除");remove.dataset.remove=index;edit.onclick=()=>{editing=index;$("pieceColor").value=piece.color;$("pieceQty").value=piece.quantity;$("rotatePiece").checked=piece.rotate;setShape(piece.shape);$("addPiece").textContent="ピースを更新";$("cancelEdit").hidden=false;$("pieceStatus").textContent="P"+(index+1)+" を編集中。";$("pieceStatus").classList.remove("error");$("pieceColor").focus();};remove.onclick=()=>{state.pieces.splice(index,1);resetEditor();invalidate();drawPieces();summary();const target=$("pieceList").querySelector('[data-remove="'+Math.min(index,state.pieces.length-1)+'"]')||$("addPiece");target.focus();};buttons.append(edit,remove);card.append(miniShape(piece.shape,piece.color),info,buttons);return card;
}
function drawPieces(){let host=$("pieceList");host.replaceChildren();if(!state.pieces.length)host.append(el("p","ピースはまだ登録されていません。","help"));state.pieces.forEach((p,i)=>host.append(pieceCard(p,i)));$("pieceCount").textContent=state.pieces.reduce((s,p)=>s+p.quantity,0)+"個";}
function resetEditor(){editing=-1;shape.clear();$("addPiece").textContent="ピースを追加";$("cancelEdit").hidden=true;$("pieceQty").value=1;$("rotatePiece").checked=true;drawShape();$("pieceStatus").textContent="";$("pieceStatus").classList.remove("error");}
$("cancelEdit").onclick=()=>{resetEditor();$("addPiece").focus();};
$("addPiece").onclick=()=>{
 try{const s=CircuitSolver.shapeNorm([...shape].map(i=>[Math.floor(i/5),i%5])),quantity=Number($("pieceQty").value);if(!Number.isInteger(quantity)||quantity<1||quantity>25)throw Error("個数は1〜25にしてください。");const p={color:Number($("pieceColor").value),quantity,shape:s,rotate:$("rotatePiece").checked};if(editing>=0)state.pieces[editing]=p;else state.pieces.push(p);resetEditor();invalidate();drawPieces();summary();$("pieceStatus").textContent="ピースを登録しました。";}
 catch(e){$("pieceStatus").textContent=e.message;$("pieceStatus").classList.add("error");}
};
function renderAll(){controls();modeUI();drawBoard($("board"));buildReq("rowTable",state.rowReq,true);buildReq("colTable",state.colReq,false);drawPieces();drawShape();summary();}
$("reset").onclick=()=>{if(!confirmReplace("初期化"))return;state=initial();mode="obstacle";resetEditor();invalidate("初期化しました。");renderAll();};
function exampleInputs(){const next=initial(4,4,2);next.board[0]=-1;next.board[3]=1;next.rowReq=[[1,0],[1,0],[2,2],[0,0]];next.colReq=[[2,0],[1,0],[0,1],[1,1]];next.pieces=[{color:1,quantity:1,shape:presets.l3,rotate:true},{color:2,quantity:1,shape:presets.two,rotate:true}];return next;}
function loadExample(){state=exampleInputs();mode="obstacle";resetEditor();invalidate("入力例を読み込みました。答えを計算してください。");renderAll();}
$("example").onclick=()=>{if(confirmReplace("入力例を表示"))loadExample();};
function demoUI(){
 $("restoreExample").hidden=$("restoreExampleResult").hidden=!demoOriginal;
 $("exampleState").textContent=demoOriginal?"例を試しています（入力は保存しません）。":"2色・4×4の回路を修理する例です。";
}
$("tryExample").onclick=()=>{
 if(!demoOriginal)demoOriginal={state:JSON.parse(JSON.stringify(state)),mode,shape:[...shape],editing,
  fixedColor:$("fixedColor").value,pieceColor:$("pieceColor").value,pieceQty:$("pieceQty").value,rotate:$("rotatePiece").checked,
  pieceStatus:$("pieceStatus").textContent,pieceError:$("pieceStatus").classList.contains("error")};
 loadExample();demoUI();$("solve").click();
};
function restoreExample(){
 if(!demoOriginal)return;
 const previous=demoOriginal;
 stop();state=previous.state;mode=previous.mode;editing=previous.editing;shape=new Set(previous.shape);
 result=null;$("answer").hidden=true;renderAll();
 $("fixedColor").value=previous.fixedColor;$("pieceColor").value=previous.pieceColor;$("pieceQty").value=previous.pieceQty;
 $("rotatePiece").checked=previous.rotate;
 $("addPiece").textContent=editing>=0?"ピースを更新":"ピースを追加";$("cancelEdit").hidden=editing<0;
 $("pieceStatus").textContent=previous.pieceStatus;$("pieceStatus").classList.toggle("error",previous.pieceError);drawShape();
 demoOriginal=null;report("元の入力に戻しました。答えを再計算できます。");demoUI();$("tryExample").focus();
}
$("restoreExample").onclick=$("restoreExampleResult").onclick=restoreExample;
function showResult(r){
 result=r;$("answer").hidden=false;drawBoard($("answerBoard"),r.grid);$("answerStatus").textContent=(demoOriginal?"表示例：":"")+"行・列の必要数とすべてのピースが一致しました。探索 "+(r.elapsed/1000).toFixed(2)+"秒";
 const coordinates=$("answerCoordinates");coordinates.replaceChildren();
 for(let i=0;i<r.grid.length;i++){const v=r.grid[i],description=v.kind==="blocked"?"障害物":v.kind==="fixed"?"固定 "+colorName(v.color):v.kind==="piece"?v.label+" "+colorName(v.color):"空きマス";coordinates.append(el("li",coord(i)+"： "+description));}
 const host=$("placementList");host.replaceChildren();for(const p of r.placements){const card=el("div",undefined,"pieceCard"),info=el("div",undefined,"pieceInfo");info.append(el("strong",p.label+"・"+colorName(p.color)),el("span","開始 "+letters[p.col]+(p.row+1)+" / 時計回り "+p.angle+"°"));card.append(miniShape(p.shape,p.color),info);host.append(card);}if(!r.placements.length)host.append(el("p","固定ブロックだけで条件を満たしています。","help"));
 $("copyStatus").textContent="";$("answer").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});if(demoOriginal)$("answerHeading").focus({preventScroll:true});
}
$("solve").onclick=()=>{invalidate("探索中（最大12秒）…");let config=JSON.parse(JSON.stringify(state));if(summary().length){report("盤面と必要数の赤枠・メッセージを確認してください。",true);const invalid=document.querySelector(".reqInvalid");invalid?.focus();return;}try{CircuitSolver.prepare(config)}catch(e){report(e.message,true);return;}$("solve").disabled=true;$("cancel").hidden=false;worker=new Worker("worker.js");const activeWorker=worker;worker.onmessage=({data:r})=>{if(worker!==activeWorker)return;stop();if(r.status==="found"){report("条件を満たす解が見つかりました。");showResult(r);}else if(r.status==="timeout")report("時間内に解が見つかりませんでした。解なしとは断定できません。",true);else if(r.status==="invalid")report("入力条件を確認してください。 "+(r.message||""),true);else if(r.status==="none")report((r.message||"指定した条件では解がありません。")+" 行・列の数字、障害物（×）、固定色、ピースの形と個数を確認してください。",true);else report("計算結果を取得できませんでした。再試行してください。",true);};worker.onerror=()=>{if(worker!==activeWorker)return;stop();report("計算に失敗しました。",true);};worker.postMessage({config,ms:12000});};
$("cancel").onclick=()=>{stop();report("計算を中止しました。");};
$("copy").onclick=async()=>{if(!result)return;const text=result.placements.map(p=>p.label+" "+colorName(p.color)+" "+letters[p.col]+(p.row+1)+" 時計回り"+p.angle+"°").join("\n");try{await navigator.clipboard.writeText(text);$("copyStatus").textContent="コピーしました。";}catch(e){const t=el("textarea");t.value=text;document.body.append(t);t.select();$("copyStatus").textContent=document.execCommand("copy")?"コピーしました。":"コピーできませんでした。";t.remove();}};
function showShot(file){if(!file||!file.type.startsWith("image/"))return;if(shotUrl)URL.revokeObjectURL(shotUrl);shotUrl=URL.createObjectURL(file);$("shotPreview").src=shotUrl;$("shotPreview").hidden=false;$("removeShot").hidden=false;$("shotPreview").closest("details").open=true;}
$("shotFile").onchange=()=>showShot($("shotFile").files[0]);$("removeShot").onclick=()=>{if(shotUrl)URL.revokeObjectURL(shotUrl);shotUrl=null;$("shotPreview").removeAttribute("src");$("shotPreview").hidden=true;$("removeShot").hidden=true;$("shotFile").value="";};
document.addEventListener("paste",e=>{const image=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith("image/"));if(image){e.preventDefault();showShot(image);}});
renderAll();
})();

// Keep keyboard focus and the final panel clear of the live-height compute bar.
if (typeof ResizeObserver !== 'undefined') {
  const bar = document.querySelector('.circuitRunBar');
  if (bar) {
    const syncBarHeight = () => document.documentElement.style.setProperty('--circuit-run-height', bar.offsetHeight + 'px');
    new ResizeObserver(syncBarHeight).observe(bar);
    syncBarHeight();
  }
}
