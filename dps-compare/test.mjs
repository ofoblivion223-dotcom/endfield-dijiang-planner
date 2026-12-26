import assert from 'node:assert/strict';
import fs from 'node:fs';
import {assertBundle,defaultBuilds,calculate,copy,updateBuild,validateBuild,refreshColumns} from './model.mjs';
const bundle=JSON.parse(fs.readFileSync(new URL('bundle.json',import.meta.url),'utf8'));assertBundle(bundle);bundle.weaponBreakthrough=JSON.parse(fs.readFileSync(new URL('breakthrough.json',import.meta.url),'utf8'));
const presets=JSON.parse(fs.readFileSync(new URL('presets.json',import.meta.url),'utf8'));
for(const p of presets){const a=defaultBuilds(bundle,p);const r=calculate(bundle,p,a);assert.equal(r.ok,true,p.id+': '+r.reason);assert(Math.abs(r.dps-p.ref.dps)<1e-8,p.id);assert.equal(r.per.length,4);assert(Math.abs(r.per.reduce((s,x)=>s+x.dps,0)-r.dps)<1e-7);const r2=calculate(bundle,p,copy(a));assert.deepEqual(r,r2);}
const p=presets[0],a=defaultBuilds(bundle,p),base=calculate(bundle,p,a);const b=copy(a),k=p.team[3];updateBuild(b[k],bundle,'weaponLevel',80);const r=calculate(bundle,p,b);assert(r.ok);assert(r.dps<base.dps);assert.equal(a[k].weaponLevel,90);updateBuild(b[k],bundle,'weaponBreakthrough',3);assert.equal(b[k].weaponLevel,80);assert(validateBuild(bundle,k,b[k]));assert(Math.max(...Object.values(b[k].weaponColumns))<=8);
const invalid=copy(a);invalid[k].weaponKey='Aggeloslayer';assert(!calculate(bundle,p,invalid).ok);
const bad=copy(a);bad[k].level=999;assert(!calculate(bundle,p,bad).ok);
let fail=0;for(const p of presets){const b=defaultBuilds(bundle,p);for(const k of p.team)updateBuild(b[k],bundle,'elite',0);const r=calculate(bundle,p,b);if(!r.ok)fail++;}
assert(fail>0);
console.log('PASS:',presets.length,'preset exact reference tests, A/B identity, 4-op DPS sum, level & breakthrough change, incompatible weapon/invalid level rejection; low-grade rotation refusal:',fail,'presets; baseline',base.dps,'changed',r.dps);
