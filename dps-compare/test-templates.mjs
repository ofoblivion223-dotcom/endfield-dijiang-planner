import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assertBundle,defaultBuilds,copy,gearTierCount,validateBuild,updateBuild} from './model.mjs';
import {templateList,templateReason,applyGearTemplate} from './templates.mjs';
const load=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url)));
const bundle=load('bundle.json');assertBundle(bundle);bundle.weaponBreakthrough=load('breakthrough.json');
const data=load('gear-templates.json');
assert.equal(data.templates.length,37);assert.equal(new Set(data.templates.map(t=>t.op)).size,36);
for(const key of Object.keys(bundle.operators)){
 const one=defaultBuilds(bundle,{team:[key]})[key],templates=templateList(data,key);
 assert.equal(templates.length,key==='Arcane'?2:1);
 for(const t of templates){
  for(const mode of ['keep','zero','max']){
   const result=applyGearTemplate(bundle,t,one,mode);
   assert(validateBuild(bundle,key,result));assert.deepEqual(result.gear.map(x=>x.key),t.gear);
   const p=copy(result);p.gear=one.gear;assert.deepEqual(p,one);
   result.gear.forEach((g,i)=>assert.equal(g.tier,mode==='zero'?0:mode==='max'?gearTierCount(bundle.gear.pieces[g.key])-1:Math.min(gearTierCount(bundle.gear.pieces[g.key])-1,one.gear[i]?.tier??0)));
  }
  const low=copy(one);updateBuild(low,bundle,'elite',0);assert(templateReason(bundle,t,low));assert.equal(applyGearTemplate(bundle,t,low),null);
 }
}
assert(templateList(data,'Mimino')[0].provisional);
console.log('PASS 37 user templates, 36 characters + male alias, 4 slots, 3 refinement modes, non-gear fields unchanged, low-level rejection');
