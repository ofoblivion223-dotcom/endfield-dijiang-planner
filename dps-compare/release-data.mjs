/** One validated runtime data set for the page and both search workers.
 * A source lock attests reviewed effect definitions. This separate release
 * lock guards the actual bytes served to the browser against mixed versions
 * and accidental corruption, including secondary JSON with no schema field.
 * It is not a security signature or a substitute for game/source verification.
 */
import {assertBundle,SLOT_TYPES} from './model.mjs';
import {RELEASE_DATA_LOCK} from './release-data-lock.mjs';

export const RUNTIME_DATA_FILES=Object.freeze([
 'bundle.json','breakthrough.json','hit-coverage.json','gear-templates.json',
 'jp-names.json','skill-jp.json'
]);
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=value=>typeof value==='string'&&value.length>0;
const assert=(ok,msg)=>{if(!ok)throw Error('計算データの整合性エラー：'+msg)};
const stringMap=value=>record(value)&&Object.values(value).every(text);
const isInteger=Number.isInteger;

export function validateReleaseStructure(data,lock=RELEASE_DATA_LOCK){
 const b=data['bundle.json'],br=data['breakthrough.json'],h=data['hit-coverage.json'];
 const templates=data['gear-templates.json'],names=data['jp-names.json'],skillJP=data['skill-jp.json'];
 assertBundle(b);
 assert(record(b.operators)&&record(b.weapons)&&record(b.enemies)&&record(b.gear)
  &&record(b.gear.pieces)&&record(b.gear.sets), 'bundle.json の構造');
 assert(b.schema===lock.bundleSchema&&b.game===lock.game&&b.generatedAt===lock.generatedAt,'bundle.json の版');
 assert(record(b.effects)&&Array.isArray(b.effects.entries)&&Array.isArray(b.effects.covered),'bundle.json の効果表');
 assert(record(h)&&h.schemaVersion===lock.hitSchema&&h.baseCommit===lock.baseCommit
  &&record(h.annotations)&&Array.isArray(h.entries)&&Array.isArray(h.covered),'hit-coverage.json の版または構造');
 for(const [label,entries] of [['bundle.json',b.effects.entries],['hit-coverage.json',h.entries]]){
  assert(entries.every(e=>record(e)&&text(e.id)&&Array.isArray(e.apply))&&new Set(entries.map(e=>e.id)).size===entries.length,label+' の効果ID');
 }
 const effectIds=new Set([...b.effects.entries,...h.entries].map(e=>e.id));
 assert(Object.keys(h.annotations).every(id=>effectIds.has(id)),'hit-coverage.json の効果参照');
 assert([...b.effects.covered,...h.covered].every(op=>Object.hasOwn(b.operators,op)),'効果表のオペレーター参照');
 assert(record(br)&&Object.entries(br).every(([key,stages])=>
  Object.hasOwn(b.weapons,key)&&Array.isArray(stages)&&stages.length===5&&stages.every(stage=>
   Array.isArray(stage)&&stage.length===3&&stage.every(limits=>
    Array.isArray(limits)&&limits.length===2&&limits.every(isInteger)&&limits[0]>=0&&limits[1]>=limits[0]))),'breakthrough.json の武器参照または範囲');
 assert(record(templates)&&text(templates.source)&&Array.isArray(templates.templates),'gear-templates.json の構造');
 assert(templates.templates.every(t=>record(t)&&text(t.id)&&text(t.op)&&text(t.label)
  &&Object.hasOwn(b.operators,t.op)&&isInteger(t.minLevel)&&t.minLevel>0
  &&Array.isArray(t.gear)&&t.gear.length===SLOT_TYPES.length
  &&t.gear.every((key,i)=>b.gear.pieces[key]?.type===SLOT_TYPES[i]))
  &&new Set(templates.templates.map(t=>t.id)).size===templates.templates.length,'gear-templates.json のテンプレID・装備参照');
 assert(record(names)&&stringMap(names.weapon)&&stringMap(names.gear)&&stringMap(skillJP),'日本語名データの構造');
 return {bundle:{...b,weaponBreakthrough:br,hitCoverage:h},templates,names,skillJP,releaseId:lock.releaseId};
}

async function digest(bytes){
 if(!globalThis.crypto?.subtle)throw Error('計算データを検証できません。HTTPS または localhost で開いてください。');
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function loadReleaseData({fetchImpl=globalThis.fetch}={}){
 const lock=RELEASE_DATA_LOCK;
 assert(lock.format===1&&RUNTIME_DATA_FILES.length===Object.keys(lock.files).length
  &&RUNTIME_DATA_FILES.every(name=>/^[0-9a-f]{64}$/.test(lock.files[name])),'配信データロックの形式');
 const entries=await Promise.all(RUNTIME_DATA_FILES.map(async name=>{
  // Validate decompressed HTTP response bytes (gzip is transparent to fetch).
  const res=await fetchImpl(new URL(name,import.meta.url));
  if(!res.ok)throw Error(name+' を取得できません');
  const bytes=await res.arrayBuffer();
  if(await digest(bytes)!==lock.files[name])throw Error(name+' の配信データ版が一致しません。ページを再読み込みしてください。');
  try{return [name,JSON.parse(new TextDecoder().decode(bytes))];}
  catch{throw Error(name+' のJSON形式が無効です');}
 }));
 return validateReleaseStructure(Object.fromEntries(entries),lock);
}
