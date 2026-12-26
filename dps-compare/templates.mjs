import {copy,gearTierCount,SLOT_TYPES,validateBuild} from './model.mjs';
export function templateList(data,key){
 const canonical=key==='Endministrator (male)'?'Endministrator (female)':key;
 return data.templates.filter(t=>t.op===canonical);
}
export function templateReason(bundle,t,b){
 if(!t||!b||!Array.isArray(t.gear)||t.gear.length!==4)return 'テンプレ装備が未登録です。';
 if(!Number.isFinite(t.minLevel)||b.level<t.minLevel)return '必要キャラLv'+t.minLevel+'以上です。';
 if(t.gear.some((k,i)=>bundle.gear.pieces[k]?.type!==SLOT_TYPES[i]||bundle.gear.pieces[k]?.rarity>Math.min(5,b.elite+2)))return '現在の昇進段階では装備できません。';
 return '';
}
export function applyGearTemplate(bundle,t,b,mode='keep'){
 if(templateReason(bundle,t,b))return null;
 const next=copy(b);
 next.gear=t.gear.map((key,i)=>{
  const max=gearTierCount(bundle.gear.pieces[key])-1;
  const tier=mode==='max'?max:mode==='zero'?0:Math.max(0,Math.min(max,b.gear[i]?.tier??0));
  return {key,tier};
 });
 return validateBuild(bundle,b.operatorKey,next)?next:null;
}
