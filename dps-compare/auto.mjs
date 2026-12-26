// A deliberately bounded, deterministic action policy. Existing Andre's
// Bench simulation resolves the timing, resources and legality; no second formula.
import {actionsFor} from './engine/index.js';
export const AUTO_ID='auto:';
export const AUTO_ROUNDS=3;
export const ENDMIN='Endministrator (female)';
export const rosterKeys=b=>Object.keys(b.operators).filter(k=>k!=='Endministrator (male)');
export function validTeam(bundle,team){
 return Array.isArray(team)&&team.length===4&&new Set(team).size===4&&team.every(k=>rosterKeys(bundle).includes(k));
}
export function autoPreset(bundle,team){
 if(!validTeam(bundle,team))return null;
 const actions=Object.fromEntries(team.map(k=>[k,actionsFor(bundle.operators[k])]));
 const order=[...team.slice(1),team[0]];
 const lines=['title: Standard policy','team: '+team.join(', '),'controlled: '+team[0],'ultimates: charged','cycle 1:'];
 const offer=(key,kind)=>{for(const x of actions[key].filter(x=>x.kind===kind))lines.push(key+': '+x.token+'~')};
 // Supports first, then the controlled member. All skills are try-if-ready.
 // The engine drops optional presses when resource/trigger conditions fail.
 // There are exactly three attack chains, not an optimized or repeatable cycle.
 for(let i=0;i<AUTO_ROUNDS;i++){
  for(const k of order)offer(k,'BS');
  lines.push(team[0]+': BA > FS');
  for(const k of team)offer(k,'CS');
  for(const k of order)offer(k,'ULT');
 }
 return {id:AUTO_ID+team.join('|'),title:'自由編成（標準行動）',team:[...team],text:lines.join('\n'),variant:null,auto:true,archive:false,source:'https://github.com/andresbench/calculator'};
}
export function resolvePreset(bundle,presets,id){
 if(typeof id==='string'&&id.startsWith(AUTO_ID))return autoPreset(bundle,id.slice(AUTO_ID.length).split('|'));
 return presets.find(p=>p.id===id)||null;
}
