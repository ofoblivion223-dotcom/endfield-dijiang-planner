import fs from 'node:fs';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {assertBundle,defaultBuilds,calculate,copy,updateBuild,jpOp,validateBuild} from './model.mjs';
import {autoPreset,rosterKeys,resolvePreset} from './auto.mjs';
const load=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url)));
const bundle=load('bundle.json');assertBundle(bundle);bundle.weaponBreakthrough=load('breakthrough.json');const presets=load('presets.json');
const roster=rosterKeys(bundle);
assert.equal(roster.length,36);assert.equal(jpOp('Endministrator (female)'),jpOp('Endministrator (male)'));assert(!roster.includes('Endministrator (male)'));
assert.equal(autoPreset(bundle,['Alesh','Alesh','Perlica','Si']),null);assert.equal(autoPreset(bundle,['Alesh','Perlica','Si','Endministrator (male)']),null);
const teams=[['Yvonne','Tangtang','Xaihi','Alesh'],['Argent Flow','Liino','Arcane','Gilberta'],['Endministrator (female)','Chen Qianyu','Perlica','Akekuri'],['Mi Fu','Rossi','Pogranichnik','Lifeng'],['Laevatain','Si','Camille','Wulfgard'],['Typhoeus','Liino','Arcane','Kay']];
for(let i=0;i<roster.length;i+=4)teams.push(roster.slice(i,i+4));
let timings=[],results=[],fail=0,valid=0;
for(const team of teams){
 const p=autoPreset(bundle,team);assert(p);assert.deepEqual(resolvePreset(bundle,presets,p.id),p);
 const a=defaultBuilds(bundle,p);for(const k of team)assert(validateBuild(bundle,k,a[k]));
 const start=performance.now(),r=calculate(bundle,p,a),ms=performance.now()-start;
 timings.push(ms);
 if(r.ok){valid++;assert(r.actions.length<=72);assert(r.actions.every(x=>team.includes(x.op)));assert.equal(r.actions.filter(x=>x.kind==='FS').length,3);assert(Number.isFinite(r.dps));assert(Math.abs(r.per.reduce((s,x)=>s+x.dps,0)-r.dps)<1e-7);assert(r.skips.length>0);assert.deepEqual(calculate(bundle,p,copy(a)),r)}
 else{fail++;assert(!('dps'in r))}
 results.push({team,valid:r.ok,dps:r.dps,seconds:r.seconds,skipped:r.optional,reason:r.reason,ms:Math.round(ms)});
}
const p=autoPreset(bundle,teams[0]),a=defaultBuilds(bundle,p),b=copy(a);
updateBuild(b[p.team[0]],bundle,'weaponLevel',80);const ra=calculate(bundle,p,a),rb=calculate(bundle,p,b);assert(ra.ok&&rb.ok);assert.notEqual(ra.dps,rb.dps);
for(const k of p.team)updateBuild(b[k],bundle,'elite',0);const low=calculate(bundle,p,b);assert(low.ok||!('dps'in low));
const bytes=fs.readFileSync(new URL('bundle.json',import.meta.url)); 
console.log(JSON.stringify({tested:teams.length,valid,refused:fail,covered:new Set(teams.flat()).size,bundleBytes:bytes.length,gzipBytes:gzipSync(bytes).length,ms:{min:Math.round(Math.min(...timings)),median:Math.round([...timings].sort((a,b)=>a-b)[Math.floor(timings.length/2)]),max:Math.round(Math.max(...timings))},oneChange:{a:ra.dps,b:rb.dps},low:{ok:low.ok,dps:low.dps},results},null,2));
