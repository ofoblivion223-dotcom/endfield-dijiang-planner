// Custom operators use the same existing base-skill model as the built-in roster.
(function(global){
 const SKILL_KEYS=['exp','weapon','mineral','fungus','plant','clue','recovery','lossMfg','lossGrowth','lossReception','clue1','clue2','clue3','clue4','clue5','clue6','clue7'];
 const normalize=name=>String(name).normalize('NFKC').trim().toLowerCase();
 const validStage=n=>Number.isInteger(n)&&n>=0&&n<=4;
 const validId=id=>typeof id==='string'&&/^custom-[a-z0-9-]{1,80}$/.test(id);
 function validate(raw,others=[]){
  if(!raw||typeof raw!=='object'||!validId(raw.id))throw Error('登録データのIDが不正です。');
  const name=typeof raw.name==='string'?raw.name.trim():'';
  if(!name||name.length>40||/[\u0000-\u001f\u007f]/.test(name))throw Error('名前は1〜40文字で入力してください。');
  if(others.some(o=>o.id!==raw.id&&normalize(o.name)===normalize(name)))throw Error('同じ名前のオペレーターが登録されています。');
  if(![4,5,6].includes(raw.rarity))throw Error('レア度を選択してください。');
  if(!Array.isArray(raw.skills)||raw.skills.length>SKILL_KEYS.length)throw Error('配属スキルの設定が不正です。');
  const keys=new Set(),skills=raw.skills.map(row=>{
   if(!Array.isArray(row)||row.length!==5)throw Error('配属スキルの設定が不正です。');
   const [k,p1,v1,p2,v2]=row;
   if(!SKILL_KEYS.includes(k)||keys.has(k))throw Error('同じ効果は1つの行にまとめてください。');
   keys.add(k);
   if(!validStage(p1)||!(p2===5||validStage(p2)&&p2>p1))throw Error('スキルの強化段階は解放段階より後にしてください。');
   const max=k.startsWith('loss')?33:100;
   if(!Number.isFinite(v1)||v1<=0||v1>max||!Number.isFinite(v2)||v2<=0||v2>max||v2<v1)throw Error('効果量は0より大きい数値（最大'+max+'%）で、強化後は解放時以上にしてください。');
   return [k,p1,v1,p2,p2===5?v1:v2];
  });
  return {id:raw.id,name,rarity:raw.rarity,skills,custom:true};
 }
 function restore(records,built){
  const custom=[],duplicates=[],invalid=[];
  if(!Array.isArray(records))return {custom,duplicates,invalid};
  for(const raw of records.slice(0,100)){
   try{
    const op=validate(raw,custom);
    if(custom.some(x=>x.id===op.id)||built.some(x=>x.id===op.id))throw Error('ID重複');
    const official=built.find(x=>normalize(x.name)===normalize(op.name));
    if(official){duplicates.push({custom:op.id,official:official.id});continue}
    custom.push(op);
   }catch{invalid.push(raw?.id??'不明')}
  }
  return {custom,duplicates,invalid};
 }
 const api={SKILL_KEYS,validate,restore,normalize,validStage};
 if(typeof module!=='undefined')module.exports=api;else global.DijiangCustom=api;
})(typeof self==='undefined'?globalThis:self);
