import {copy,defaultBuilds,validateBuild,jpOp} from './model.mjs';
import {resolvePreset} from './auto.mjs';
export const STORAGE='endfield_damage_compare_v2';
export const OLD_STORAGE='endfield_dps_compare_v1';
export const TRANSFER='endfield-tools.damage-compare.transfer.v1';
export const ELEMENTS=['Physical','Heat','Cryo','Electric','Nature','Aether'];
export const defaultConditions=()=>({mode:'none',def:140,staggered:false,resistances:Object.fromEntries(ELEMENTS.map(x=>[x,1])),assumed:{},made:null,vulnerable:null,targetTerms:[],consumed:[]});
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const keyOK=(bundle,k)=>typeof k==='string'&&Object.hasOwn(bundle.operators,k);
export function makeSide(bundle,team,old={}){
 if(!Array.isArray(team)||team.length<1||team.length>4||Array.from(team).some(k=>!keyOK(bundle,k))||new Set(team).size!==team.length)throw Error('編成が無効です');
 const starter=defaultBuilds(bundle,{team});
 return {team:[...team],builds:Object.fromEntries(team.map(k=>[k,validateBuild(bundle,k,old[k])?copy(old[k]):starter[k]]))};
}
export function validSide(bundle,target,s){
 return record(s)&&Array.isArray(s.team)&&s.team[0]===target&&s.team.length>=1&&s.team.length<=4
  &&new Set(s.team).size===s.team.length&&record(s.builds)
  &&Array.from(s.team).every(k=>keyOK(bundle,k)&&Object.hasOwn(s.builds,k)&&validateBuild(bundle,k,s.builds[k]));
}
const finiteBetween=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
const optionalCounter=value=>value==null||(Number.isSafeInteger(value)&&value>=0&&value<=4);
const optionalStrings=value=>value==null||(Array.isArray(value)&&Array.from(value).every(v=>typeof v==='string'));
// Persisted/CLI/worker inputs are validated instead of being silently coerced.
// Optional legacy fields may be omitted; partial effect tables are permitted
// because not every effect applies to every candidate/character. Legacy boolean
// activation flags keep their established true=1 / false=0 engine meaning.
export function validConditions(c){
 return record(c)&&['none','self','team','custom'].includes(c.mode)
  &&finiteBetween(c.def,-100,1000)&&typeof c.staggered==='boolean'
  &&record(c.resistances)&&ELEMENTS.every(e=>finiteBetween(c.resistances[e],0,2))
  &&optionalCounter(c.made)&&optionalCounter(c.vulnerable)
  &&optionalStrings(c.targetTerms)&&optionalStrings(c.consumed)
  &&record(c.assumed)&&Object.values(c.assumed).every(rows=>record(rows)
   &&Object.values(rows).every(n=>typeof n==='boolean'||(Number.isSafeInteger(n)&&n>=0)))
  &&(c.finisherMultiplier===undefined||(Number.isFinite(c.finisherMultiplier)&&c.finisherMultiplier>=0))
  &&(c.sharedUnknownCounts===undefined||(record(c.sharedUnknownCounts)
   &&Object.values(c.sharedUnknownCounts).every(v=>typeof v==='boolean')));
}
export function initialState(bundle,presets,saved,legacy){
 if(saved&&keyOK(bundle,saved.target)&&validSide(bundle,saved.target,saved.A)&&(!saved.B||validSide(bundle,saved.target,saved.B))&&validConditions(saved.conditions))return copy(saved);
 const p=legacy&&resolvePreset(bundle,presets,legacy.id);
 if(p&&p.team.length===4&&p.team.every(k=>validateBuild(bundle,k,legacy.A?.[k])&&validateBuild(bundle,k,legacy.B?.[k])))return {target:p.team[0],A:makeSide(bundle,p.team,legacy.A),B:makeSide(bundle,p.team,legacy.B),conditions:defaultConditions()};
 const team=['Last Rite','Si','Xaihi','Arcane'];return {target:team[0],A:makeSide(bundle,team),B:null,conditions:defaultConditions()};
}
export function cloneA(s){return {...s,B:copy(s.A)};}
export function replaceTeam(bundle,s,which,team){
 if(which==='B'&&(!s.B||team[0]!==s.target))throw Error('Bの比較対象はAと共通です');
 const side=makeSide(bundle,team,s[which]?.builds??{});
 const next={...s,[which]:side};
 if(which==='A'&&team[0]!==s.target){
  next.target=team[0];
  if(s.B){const other=[next.target,...s.B.team.slice(1).filter(k=>k!==next.target)].slice(0,4);next.B=makeSide(bundle,other,s.B.builds);}
 }
 return next;
}
export function makeTransfer(s,which){const t=s[which];if(!t)throw Error('比較側が未設定です');return {version:1,side:which,target:s.target,team:[...t.team],builds:copy(t.builds),createdAt:new Date().toISOString()};}
