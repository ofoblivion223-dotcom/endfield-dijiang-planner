/* Isolated view/controller regression test. Minimal DOM double; not a browser or axe test. */
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path"),Solver=require("../../circuit/solver.js");
const dir=path.resolve(__dirname,"../../circuit"),html=fs.readFileSync(path.join(dir,"index.html"),"utf8"),app=fs.readFileSync(path.join(dir,"app.js"),"utf8");
function boot(seed){
 let active,confirmations=[],accept=false,stored=seed?JSON.stringify(seed):null;
 class Element{
  constructor(tag,text=""){this.tagName=tag;this.textContent=text;this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.value="";this.className="";this.style={setProperty(){}};this.events={};this.classList={contains:k=>this.className.split(/\s+/).includes(k),toggle:(k,on)=>{let list=new Set(this.className.split(/\s+/).filter(Boolean));if(on===undefined)on=!list.has(k);on?list.add(k):list.delete(k);this.className=[...list].join(" ");},add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false)};}
  append(...xs){this.children.push(...xs);}
  replaceChildren(...xs){this.children=xs;this.textContent="";}
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  addEventListener(k,fn){this.events[k]=fn;}
  click(){(this.onclick||this.events.click)?.();}
  focus(){active=this;}
  scrollIntoView(){}
  matches(q){if(q.startsWith("."))return this.classList.contains(q.slice(1));const data=[...q.matchAll(/\[data-([\w]+)(?:="([^"]*)")?\]/g)];return data.length>0&&data.every(([,k,v])=>k in this.dataset&&(v===undefined||String(this.dataset[k])===v));}
  querySelectorAll(q){return this.children.flatMap(e=>[...(e.matches(q)?[e]:[]),...e.querySelectorAll(q)]);}
  querySelector(q){return this.querySelectorAll(q)[0]||null;}
  get validity(){const n=Number(this.value);return {badInput:!!this.badInput,valid:!this.badInput&&(this.value===""||(Number.isInteger(n)&&n>=Number(this.min)&&n<=Number(this.max)))};}
 }
 const elements={};for(const m of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g))elements[m[2]]=new Element(m[1]);
 elements.pieceQty.value="1";elements.rotatePiece.checked=true;
 let buttons=[];for(const m of html.matchAll(/data-(mode|preset)="([^"]+)"/g)){const b=new Element("button");b.dataset[m[1]]=m[2];buttons.push(b);}
 const all=()=>[...Object.values(elements),...buttons];
 const document={getElementById:id=>elements[id],createElement:t=>new Element(t),addEventListener(){},querySelectorAll:q=>all().flatMap(e=>[...(e.matches(q)?[e]:[]),...e.querySelectorAll(q)]),querySelector(q){return this.querySelectorAll(q)[0]||null;}};
 const localStorage={getItem:k=>{assert.equal(k,"endfield_circuit_v1");return stored;},setItem:(k,v)=>{assert.equal(k,"endfield_circuit_v1");stored=v;}};
 class Worker{terminate(){}postMessage({config,ms}){this.onmessage({data:Solver.solve(config,{ms})});}}
 const context={document,localStorage,window:{confirm:m=>{confirmations.push(m);return accept;}},Option:class extends Element{constructor(t,v){super("option",t);this.value=String(v);}},CircuitSolver:Solver,Worker,matchMedia:()=>({matches:true}),console};
 vm.runInNewContext(app,context,{filename:"app.js"});
 return {elements,document,confirmations,accept:v=>accept=v,state:()=>stored?JSON.parse(stored):null,active:()=>active,mode:m=>buttons.find(b=>b.dataset.mode===m).click(),preset:m=>buttons.find(b=>b.dataset.preset===m).click()};
}
const seed={rows:5,cols:5,colors:2,board:Array(25).fill(0),rowReq:Array.from({length:5},()=>[0,0]),colReq:Array.from({length:5},()=>[0,0]),pieces:[]};seed.board[24]=1;seed.rowReq[4][0]=1;seed.colReq[4][0]=1;
const f=boot(seed),e=f.elements;
e.example.click();assert.equal(f.confirmations.length,1);assert.deepEqual(f.state(),seed);
e.reset.click();assert.equal(f.confirmations.length,2);assert.deepEqual(f.state(),seed);
e.rows.value="4";e.rows.onchange();assert.equal(f.confirmations.length,3);assert.deepEqual(f.state(),seed);assert.equal(Number(e.rows.value),5);
f.accept(true);e.rows.value="4";e.rows.onchange();assert.equal(f.state().rows,4);assert.equal(f.state().board.length,20);assert.equal(f.state().colReq[4][0],1);
e.example.click();assert.equal(f.state().rows,4);assert.equal(f.state().pieces.length,2);assert(e.boardStatus.hidden);assert(e.pieceCheck.hidden);
const input=e.rowTable.querySelector('[data-line="0"][data-color="0"]');assert.equal(input.getAttribute("aria-label"),"行 1 緑");
input.value="0";input.oninput();assert.equal(input.getAttribute("aria-invalid"),"true");assert.match(e.boardStatus.textContent,/固定数が必要数を超え/);
e.solve.click();assert.equal(f.active(),input);assert(e.answer.hidden);
input.value="1";input.oninput();assert.equal(input.getAttribute("aria-invalid"),"false");assert(e.boardStatus.hidden);
const col=e.colTable.querySelector('[data-line="2"][data-color="1"]');assert.equal(col.getAttribute("aria-label"),"列 C 黄");
col.value="2";col.oninput();assert.match(e.boardStatus.textContent,/黄：行 2 \/ 列 3/);col.value="1";col.oninput();
e.solve.click();assert.equal(e.answer.hidden,false);assert.equal(e.answerCoordinates.children.length,16);assert(e.answerCoordinates.children.some(x=>x.textContent==="D1： 固定 緑"));
const remove=e.pieceList.querySelector('[data-remove="0"]');assert.equal(remove.getAttribute("aria-label"),"P1を削除");remove.click();assert.equal(f.state().pieces.length,1);assert.equal(f.active().getAttribute("aria-label"),"P1を削除");assert.match(e.pieceCheck.textContent,/緑/);
e.pieceList.querySelector('[data-remove="0"]').click();assert.equal(f.active(),e.addPiece);assert.equal(f.state().pieces.length,0);
e.reset.click();assert.equal(f.state().rows,5);assert.equal(f.state().board.every(x=>x===0),true);
const empty=boot(null);empty.elements.example.click();assert.equal(empty.confirmations.length,0);assert.equal(empty.state().pieces.length,2);
console.log("PASS: cancel replace/reset/shrink, confirm shrink, unchanged localStorage key, example, near-input validation, solver handoff/coordinates, deletion focus, reset and empty example.");

// One click runs the existing fixture through the solver without persisting demo edits.
const demo=boot(seed),de=demo.elements;demo.preset('l3');de.pieceQty.value='2';de.rotatePiece.checked=false;
de.tryExample.click();assert.equal(demo.confirmations.length,0);assert.equal(de.answer.hidden,false);assert.match(de.answerStatus.textContent,/^表示例：/);
assert.deepEqual(demo.state(),seed);
de.board.querySelector('[data-i="1"]').click();assert.deepEqual(demo.state(),seed);assert.equal(de.answer.hidden,true);
de.restoreExample.click();assert.deepEqual(demo.state(),seed);assert.equal(Number(de.rows.value),5);
assert.equal(de.pieceQty.value,'2');assert.equal(de.rotatePiece.checked,false);
assert.equal(de.pieceDesigner.querySelectorAll('[data-i]').filter(e=>e.attrs['aria-pressed']==='true').length,3);
de.tryExample.click();de.restoreExampleResult.click();assert.equal(de.answer.hidden,true);assert.deepEqual(demo.state(),seed);
console.log('PASS: one-click temporary demo with real result, uncommitted editor and saved inputs preserved.');
