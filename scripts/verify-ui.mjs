import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const staticDir=existsSync(resolve(root,'dist/index.html'))?resolve(root,'dist'):root;
const tokens=JSON.parse(readFileSync(resolve(root,'tokens/c2.json'),'utf8')).color;
const css=readFileSync(resolve(staticDir,'tokens.css'),'utf8');
const [light,dark]=css.split(':root[data-theme="dark"]');
const props=s=>Object.fromEntries([...s.matchAll(/--([a-z-]+)\s*:\s*([^;]+);/g)].map(([,k,v])=>[k,v.trim().toLowerCase()]));
const roles={'bg':'canvas','panel':'surface','surface':'inset','line':'line','control-line':'control-line','text':'ink','muted':'muted','shift-a':'shift-a','shift-b':'shift-b','warn':'danger','green':'success','section':'section','section-ink':'on-section'};
const hex=t=>t.$value.hex.toLowerCase();
for (const [mode,part] of [['light',light],['dark',dark]]) {
 const p=props(part);
 for(const [k,v] of Object.entries(roles))assert.equal(p[k],hex(tokens[mode][v]),mode+' '+k);
 for(const [k,v] of Object.entries({accent:'primary','accent-hover':'primary-hover','accent-ink':'on-primary'}))assert.equal(p[k],hex(tokens[v]),mode+' '+k);
}
for(const k of ['puzzle-green','puzzle-yellow','puzzle-blue','puzzle-red','puzzle-on-color'])assert.equal(props(light)[k],hex(tokens[k]),k);
console.log('PASS theme token parity');
for(const p of ['index.html','dijiang/index.html','balloon/index.html','circuit/index.html','dps-compare/index.html','dps-lab/index.html']) {
 const s=readFileSync(resolve(staticDir,p),'utf8');
 assert.match(s,/assets\/fonts\/noto-sans-jp\/font\.css/);
 assert.match(s,/assets\/fonts\/ibm-plex-mono\/font\.css/);
 assert.match(s,/tokens\.css/);
}
console.log('PASS shared fonts and tokens linked on all pages');
for(const test of ['dijiang/tests/verify.js','dijiang/tests/assignment-verify.js','dijiang/tests/interaction.js','dijiang/tests/mix-verify.js','dijiang/tests/schedule-view.js','balloon/tests/verify.js','balloon/tests/ui-regression.js','circuit/tests/verify.js','circuit/tests/ui-input.js'])execFileSync(process.execPath,[resolve(root,test)],{stdio:'inherit'});
