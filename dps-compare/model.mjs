import {assertBundle, parseRot, buildAliases, playRotation, starterBuild, analyse, isStatComponent, gearTierCount, SLOT_TYPES, formatMessage} from './engine/index.js';

export {assertBundle, gearTierCount, SLOT_TYPES, formatMessage};
export const SKILL_KEYS=['basic','battle','combo','ultimate'];
export const LEVEL_CAP=[20,40,60,80,90];
export const SKILL_CAP=[1,3,6,9,12]; // 1.7.2 CharBreakStageTable
export const LEVEL_MIN=[1,20,40,60,80];
export const copy=x=>JSON.parse(JSON.stringify(x));
const OP_JP={'Akekuri':'アケクリ','Alesh':'アレッシュ','Antal':'アンタル','Arcane':'オクギ','Arclight':'アークライト','Ardelia':'アルデリア','Argent Flow':'ミンホ','Avywenna':'アイビーエナ','Camille':'カミーユ','Catcher':'キャッチャー','Chen Qianyu':'チェン・センユー','Da Pan':'ダパン','Ember':'エンバー','Endministrator (female)':'管理人','Endministrator (male)':'管理人','Estella':'エステーラ','Fluorite':'フローライト','Gilberta':'ギルベルタ','Kay':'ケーちゃん','Laevatain':'レーヴァテイン','Last Rite':'ラストライト','Lifeng':'リーフォン','Liino':'リーノ','Mi Fu':'ミ・フ','Mimino':'ミミノ','Perlica':'ペリカ','Pogranichnik':'ポグラニチニク','Purrchena':'プチエナ','Rossi':'ロッシ','Si':'スー','Snowshine':'スノーシャイン','Tangtang':'タンタン','Typhoeus':'ティフォロス','Wulfgard':'ウルフガード','Xaihi':'ザイヒ','Yvonne':'イヴォンヌ','Zhuang Fangyi':'ゾアン・ファンイ'};
export const jpOp=k=>OP_JP[k]||k;
export const ATTR_JP={Physical:'物理',Heat:'灼熱',Cryo:'寒冷',Electric:'電磁',Nature:'自然',Aether:'エーテル',Strength:'筋力',Agility:'敏捷',Intellect:'知性',Will:'意志',STR:'筋力',AGL:'敏捷',INT:'知性',WIL:'意志',ATK:'攻撃力',HP:'HP', 'Arts DMG':'アーツダメージ','Physical DMG':'物理ダメージ','Ultimate Gain':'必殺チャージ効率','Critical Rate':'会心率','Critical DMG':'会心ダメージ'};
export function weaponChoices(bundle,key){
 const t=bundle.operators[key]?.weaponType;
 return Object.values(bundle.weapons).filter(w=>w.type===t&&bundle.weaponBreakthrough?.[w.key]).sort((a,b)=>b.rarity-a.rarity||a.name.localeCompare(b.name));
}
export function gearChoices(bundle,slot,elite=4){
 return Object.values(bundle.gear.pieces).filter(g=>g.type===SLOT_TYPES[slot]&&g.rarity<=Math.min(5,elite+2)).sort((a,b)=>b.rarity-a.rarity||a.name.localeCompare(b.name));
}
export function refreshColumns(build,bundle){
 const w=bundle.weapons[build.weaponKey];
 if(!w){build.weaponColumns={};return}
 let stat=0;const bounds=bundle.weaponBreakthrough?.[build.weaponKey]?.[build.weaponBreakthrough];
 build.weaponColumns=Object.fromEntries(w.components.filter(c=>c.valuesByRank?.[0]?.length).map(c=>{
   const isStat=isStatComponent(c.key);const i=isStat?stat++:2;const offset=bounds?.[i]?.[0]??(isStat?3:1);const cap=bounds?.[i]?.[1]??(isStat?9:4);const dup=isStat?0:build.weaponPotential;const rank=Math.min(cap+dup,offset+dup+(build.essence[i]??0));
   return [c.key,Math.max(1,Math.min(rank,c.valuesByRank[0].length))]
 }));
}
export function defaultBuilds(bundle,preset){
 return Object.fromEntries(preset.team.map(key=>{
  const b=starterBuild(key,bundle); b.essence=[6,6,3];b.weaponPotential=0;b.weaponBreakthrough=4;refreshColumns(b,bundle);return [key,b];
 }));
}
export function updateBuild(b,bundle,field,value,index){
 if(field==='level'){b.level=Math.max(LEVEL_MIN[b.elite],Math.min(LEVEL_CAP[b.elite],Math.trunc(value)));return}
 if(field==='elite'){b.elite=value;b.level=Math.max(LEVEL_MIN[b.elite],Math.min(b.level,LEVEL_CAP[b.elite]));for(const k of SKILL_KEYS)b.skills[k]=Math.min(b.skills[k],SKILL_CAP[b.elite]);b.gear=b.gear.map(g=>g&&bundle.gear.pieces[g.key]?.rarity<=Math.min(5,b.elite+2)?g:null);return}
 if(field==='skills'){b.skills[index]=Math.max(1,Math.min(SKILL_CAP[b.elite],value));return}
 if(field==='weaponKey'){b.weaponKey=value||null;refreshColumns(b,bundle);return}
 if(field==='weaponLevel'){b.weaponLevel=Math.max(LEVEL_MIN[b.weaponBreakthrough],Math.min(LEVEL_CAP[b.weaponBreakthrough],Math.trunc(value)));return}
 if(field==='weaponBreakthrough'){b.weaponBreakthrough=value;b.weaponLevel=Math.max(LEVEL_MIN[value],Math.min(LEVEL_CAP[value],b.weaponLevel));refreshColumns(b,bundle);return}
 if(field==='weaponPotential'){b.weaponPotential=value;refreshColumns(b,bundle);return}
 if(field==='essence'){b.essence[index]=value;refreshColumns(b,bundle);return}
 if(field==='gearKey'){b.gear[index]=value?{key:value,tier:gearTierCount(bundle.gear.pieces[value])-1}:null;return}
 if(field==='gearTier'){if(b.gear[index])b.gear[index].tier=value;return}
 if(field==='attributeNodes'){
   if(value==='all'){delete b.talentNodes;}
   else {b.talentNodes={attribute:Number(value),passive:[]};}
   return;
 }
 if(field==='potential')b.potential=value;
}
function validInt(x,min,max){return Number.isSafeInteger(x)&&x>=min&&x<=max}
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
// 0..4 is the supported number of open tiers. A lower elite already gates
// effects in the existing engine. An omitted/null selection keeps the legacy
// all-open-within-elite behavior; short/empty passive arrays preserve it too.
export function validTalentNodes(value){
 return value==null||(record(value)&&validInt(value.attribute,0,4)
  &&Array.isArray(value.passive)&&value.passive.length<=4
  &&Array.from(value.passive).every(count=>validInt(count,0,4)));
}
export function validateBuild(bundle,key,b){
 if(!record(b)||typeof key!=='string'||!Object.hasOwn(bundle.operators,key)||b.operatorKey!==key
  ||!validInt(b.elite,0,4)||!validInt(b.level,LEVEL_MIN[b.elite],LEVEL_CAP[b.elite])||!validInt(b.potential,0,5))return false;
 if(!record(b.skills)||SKILL_KEYS.some(k=>!validInt(b.skills[k],1,SKILL_CAP[b.elite]))||!validTalentNodes(b.talentNodes))return false;
 if(!validInt(b.weaponBreakthrough,0,4)||!validInt(b.weaponLevel,LEVEL_MIN[b.weaponBreakthrough],LEVEL_CAP[b.weaponBreakthrough])
  ||!validInt(b.weaponPotential,0,5)||!Array.isArray(b.essence)||b.essence.length!==3
  ||!Array.from(b.essence).every((n,i)=>validInt(n,0,i===2?3:6)))return false;
 if(b.weaponKey!==null&&(typeof b.weaponKey!=='string'||!Object.hasOwn(bundle.weapons,b.weaponKey)
  ||bundle.weapons[b.weaponKey].type!==bundle.operators[key].weaponType||!bundle.weaponBreakthrough?.[b.weaponKey]))return false;
 if(!Array.isArray(b.gear)||b.gear.length!==4)return false;
 if(Array.from(b.gear).some((g,i)=>g!==null&&(!record(g)||typeof g.key!=='string'
  ||!Object.hasOwn(bundle.gear.pieces,g.key)||bundle.gear.pieces[g.key].type!==SLOT_TYPES[i]
  ||bundle.gear.pieces[g.key].rarity>Math.min(5,b.elite+2)||!validInt(g.tier,0,gearTierCount(bundle.gear.pieces[g.key])-1))))return false;
 return true;
}
export function calculate(bundle,preset,rawBuilds){
 try{
  if(!preset||preset.team.length!==4||new Set(preset.team).size!==4)return {ok:false,reason:'対応済みの編成を選択してください。'};
  const builds=copy(rawBuilds);
  for(const k of preset.team){
   if(!validateBuild(bundle,k,builds[k]))return {ok:false,reason:jpOp(k)+' の設定が無効です。'};
   refreshColumns(builds[k],bundle);
  }
  const r=parseRot(preset.text,buildAliases(bundle));
  const p=playRotation(bundle,r,{builds,strict:true,dummyClass:'Boss'}).variants.find(v=>v.variant===preset.variant);
  if(!p||r.warnings.length||p.team.size!==4)return {ok:false,reason:'行動表の読込に失敗しました。'};
  const fail=p.timeline.flatMap(t=>t.problems.map(q=>({op:t.step.actor,problem:formatMessage(q)})));
  const invalid=p.run.result.notPlayed.length||fail.length;
  const caveats=p.damage.notCounted.map(x=>({op:x.operator||'',text:formatMessage(x.message)}));
  const common={caveats,fragile:p.fragile.length,optional:p.skipped.length,seconds:p.run.result.real};
  if(preset.auto){
   common.actions=p.run.result.frames.map(f=>({op:f.step.actor,kind:f.step.kind,sequence:f.step.sequence??null,time:f.real,sp:f.sp}));
   common.skips=p.run.result.skipped.map(x=>({op:x.step.actor,kind:x.step.kind,reason:x.reason.code}));
  }
  if(invalid)return {ok:false,reason:preset.auto?'この条件では標準行動を有効に試算できません。':'この育成条件では登録済みの行動表が成立しません。',problems:fail,...common};
  if(!(p.run.result.real>0)||!Number.isFinite(p.damage.dps)||!(p.damage.dps>=0))return {ok:false,reason:'DPSを算出できません。'};
  return {ok:true,dps:p.damage.dps,damage:p.damage.total,per:p.damage.byOperator.map(x=>({key:x.key,dps:x.damage/p.run.result.real,damage:x.damage})),...common};
 }catch(e){return {ok:false,reason:'計算エラー：'+(e instanceof Error?e.message:String(e))}};
}
export function getStats(bundle,build){
 try {return analyse(build,bundle,{enemyKey:null,tier:5,staggered:false,crit:false,assume:{}}).sheet;}catch(_){return null;}
}
